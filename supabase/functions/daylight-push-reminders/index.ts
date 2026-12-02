import webpush from "npm:web-push@3.6.7";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
const secretKey = secretKeys.default;
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, apikey, x-cron-secret",
};

async function rest(path: string, init: RequestInit = {}) {
  const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: secretKey,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const body = await response.text();
  if (!response.ok) {
    console.error("Supabase request failed", response.status, path.split("?")[0]);
    throw new Error(`Supabase request failed with ${response.status}`);
  }
  return body ? JSON.parse(body) : null;
}

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return response({ error: "Method not allowed" }, 405);
  if (!supabaseUrl || !secretKey) return response({ error: "Server configuration is missing" }, 500);

  try {
    const candidate = request.headers.get("x-cron-secret") ?? "";
    if (!candidate) return response({ error: "Not authorized" }, 401);
    const authorized = await rest("rpc/verify_daylight_push_cron_secret", {
      method: "POST",
      body: JSON.stringify({ candidate }),
    });
    if (authorized !== true) return response({ error: "Not authorized" }, 401);

    const configRows = await rest("rpc/get_daylight_push_config", { method: "POST", body: "{}" });
    const config = Array.isArray(configRows) ? configRows[0] : null;
    if (!config?.vapid_public_key || !config?.vapid_private_key || !config?.vapid_subject) {
      return response({ error: "Push configuration is incomplete" }, 500);
    }
    webpush.setVapidDetails(config.vapid_subject, config.vapid_public_key, config.vapid_private_key);

    const now = new Date();
    const cutoff = new Date(now.getTime() - 5 * 60_000);
    const params = new URLSearchParams({
      select: "id,user_id,title,scheduled_at,reminder_snoozed_until",
      reminder: "eq.true",
      done: "eq.false",
      reminder_sent_at: "is.null",
      or: `(and(reminder_snoozed_until.is.null,scheduled_at.gte.${cutoff.toISOString()},scheduled_at.lte.${now.toISOString()}),and(reminder_snoozed_until.gte.${cutoff.toISOString()},reminder_snoozed_until.lte.${now.toISOString()}))`,
    });
    const dueTasks = await rest(`tasks?${params.toString()}`) as Array<{
      id: string; user_id: string; title: string; scheduled_at: string; reminder_snoozed_until: string | null;
    }>;

    let sent = 0;
    let expired = 0;
    for (const task of dueTasks) {
      const subParams = new URLSearchParams({
        select: "id,endpoint,subscription",
        user_id: `eq.${task.user_id}`,
      });
      const subscriptions = await rest(`push_subscriptions?${subParams.toString()}`) as Array<{
        id: string; endpoint: string; subscription: webpush.PushSubscription;
      }>;
      if (!subscriptions.length) continue;

      let delivered = false;
      for (const item of subscriptions) {
        try {
          await webpush.sendNotification(
            item.subscription,
            JSON.stringify({
              title: task.title,
              body: "",
              tag: `sunshine-${task.id}`,
              url: "/",
              taskId: task.id,
              userId: task.user_id,
            }),
            { TTL: 3600, urgency: "high" },
          );
          delivered = true;
          sent += 1;
        } catch (error) {
          const statusCode = (error as { statusCode?: number }).statusCode;
          if (statusCode === 404 || statusCode === 410) {
            const deleteParams = new URLSearchParams({ id: `eq.${item.id}` });
            await rest(`push_subscriptions?${deleteParams.toString()}`, { method: "DELETE" });
            expired += 1;
          } else {
            console.error("Push delivery failed", statusCode ?? "unknown");
          }
        }
      }

      if (delivered) {
        const taskParams = new URLSearchParams({
          id: `eq.${task.id}`,
          reminder_sent_at: "is.null",
        });
        await rest(`tasks?${taskParams.toString()}`, {
          method: "PATCH",
          headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ reminder_sent_at: new Date().toISOString(), reminder_snoozed_until: null }),
        });
      }
    }

    return response({ ok: true, checked: dueTasks.length, sent, expired });
  } catch (error) {
    console.error("Reminder job failed", error instanceof Error ? error.message : "unknown error");
    return response({ error: "Reminder delivery failed" }, 500);
  }
});
