// reseau d'abord (toujours a jour), cache en secours hors ligne
const C = "courses-v1";
self.oninstall = e => { e.waitUntil(caches.open(C).then(c => c.addAll(["./", "index.html", "app.js", "emoji.js", "manifest.json"]))); self.skipWaiting(); };
self.onactivate = e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => clients.claim()));
self.onfetch = e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => { const c = r.clone(); caches.open(C).then(x => x.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
};
