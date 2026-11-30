const { timingSafeEqual } = require('node:crypto');

function reply(res, status, message) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.status(status).json({ message });
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

module.exports = async function adminRecover(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return reply(res, 405, 'Method not allowed.');
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseSecret =
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const recoveryToken = process.env.ADMIN_RECOVERY_TOKEN;
  const expiresAt = Number(process.env.ADMIN_RECOVERY_EXPIRES_AT || 0);

  // Fail closed when the temporary recovery configuration is absent or expired.
  if (!supabaseUrl || !supabaseSecret || !recoveryToken || !expiresAt ||
      Date.now() >= expiresAt) {
    return reply(res, 404, 'Admin recovery is unavailable.');
  }

  const origin = req.headers.origin;
  const forwardedHost = req.headers['x-forwarded-host'] || req.headers.host;
  if (!origin || !forwardedHost) return reply(res, 403, 'Request not allowed.');
  try {
    if (new URL(origin).host !== forwardedHost) {
      return reply(res, 403, 'Request not allowed.');
    }
  } catch {
    return reply(res, 403, 'Request not allowed.');
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  if (!safeEqual(body.token, recoveryToken)) {
    return reply(res, 401, 'Recovery token is not valid.');
  }

  const password = body.password;
  if (typeof password !== 'string' || password.length < 10 || password.length > 128) {
    return reply(res, 400, 'Choose a password between 10 and 128 characters.');
  }

  const root = supabaseUrl.replace(/\/+$/, '');
  const headers = {
    apikey: supabaseSecret,
    Authorization: 'Bearer ' + supabaseSecret,
    'Content-Type': 'application/json',
  };

  let stage = 'Admin profile lookup';
  try {
    const profileResponse = await fetch(
      root + '/rest/v1/profiles?select=id&username=eq.Admin&role=eq.admin&limit=1',
      { headers, signal: AbortSignal.timeout(10000) },
    );
    if (!profileResponse.ok) {
      console.error('[admin recovery] profile lookup failed with HTTP ' + profileResponse.status);
      return reply(res, 502, 'Could not locate the Admin profile.');
    }
    const profiles = await profileResponse.json();
    if (!Array.isArray(profiles) || profiles.length !== 1 || !profiles[0].id) {
      console.error('[admin recovery] profile lookup returned an unexpected result count');
      return reply(res, 409, 'There must be exactly one Admin profile to reset.');
    }

    if (body.check === true) {
      return reply(res, 200, 'Supabase connection is working and the Admin profile was found.');
    }

    stage = 'Admin password update';
    const updateResponse = await fetch(
      root + '/auth/v1/admin/users/' + encodeURIComponent(profiles[0].id),
      {
        method: 'PUT',
        headers,
        body: JSON.stringify({ password }),
        signal: AbortSignal.timeout(10000),
      },
    );
    if (!updateResponse.ok) {
      console.error('[admin recovery] password update failed with HTTP ' + updateResponse.status);
      return reply(res, 502, 'Supabase could not update the Admin password.');
    }
    return reply(res, 200, 'Admin password updated. You can sign in to Daylight now.');
  } catch (error) {
    const cause = error && typeof error === 'object' && error.cause
      ? error.cause
      : error;
    const detail = cause && typeof cause === 'object'
      ? [cause.name, cause.code, cause.message].filter(Boolean).join(' ')
      : 'unknown error';
    console.error('[admin recovery] ' + stage + ' failed: ' + detail);
    if (body.check === true) {
      return reply(res, 502, 'Read-only check failed during ' + stage + ': ' + detail);
    }
    return reply(res, 502, 'Could not reach Supabase. Try again shortly.');
  }
};

