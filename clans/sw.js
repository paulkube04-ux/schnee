/* Schneetreiben Clankrieg: nimmt die Handy-Nachrichten an und zeigt sie. Kein Cache: die Seite lädt wie immer aus dem Netz. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { }
  const title = typeof d.t === 'string' && d.t ? d.t.slice(0, 80) : 'Schneetreiben', body = typeof d.b === 'string' && d.b ? d.b.slice(0, 240) : 'In deinem Revier tut sich was.';
  e.waitUntil(self.registration.showNotification(title, { body, icon: '../icon-192.png', badge: '../icon-192.png', tag: 'ck-' + (typeof d.e === 'string' ? d.e.slice(0, 20) : ''), renotify: true, data: { url: self.registration.scope } }));
});
/* antippen: das Spiel nach vorn holen oder öffnen */
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) if (c.url.startsWith(self.registration.scope) && 'focus' in c) return c.focus();
    return self.clients.openWindow(self.registration.scope);
  }));
});
