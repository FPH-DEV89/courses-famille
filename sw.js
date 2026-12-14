// reseau d'abord (toujours a jour), cache en secours hors ligne
const C = "courses-v2";
self.oninstall = e => { e.waitUntil(caches.open(C).then(c => c.addAll(["./", "index.html", "app.js", "emoji.js", "manifest.json"]))); self.skipWaiting(); };
self.onactivate = e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => clients.claim()));
self.onfetch = e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => { const c = r.clone(); caches.open(C).then(x => x.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
};
self.onpush = e => {
  const d = e.data ? e.data.json() : {};
  e.waitUntil(self.registration.showNotification(d.title || "Courses", { body: d.body, icon: "icons/icon-192.png", tag: "courses" }));
};
self.onnotificationclick = e => { e.notification.close(); e.waitUntil(clients.openWindow("./")); };
