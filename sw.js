self.addEventListener('push', event => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch {}
  const scopeUrl = self.registration.scope;
  const destination = new URL(payload.url || './', scopeUrl).href;
  event.waitUntil(self.registration.showNotification(payload.title || 'Daylight reminder', {
    body: payload.body || 'You have a task due.',
    tag: payload.tag || undefined,
    icon: '/icons/daylight.svg',
    badge: '/icons/daylight.svg',
    data: { url: destination },
    renotify: false
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const target = event.notification.data?.url || self.registration.scope;
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if ('focus' in client) {
        if ('navigate' in client && client.url !== target) await client.navigate(target);
        return client.focus();
      }
    }
    if (self.clients.openWindow) return self.clients.openWindow(target);
  })());
});
