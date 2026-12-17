// Keeps Fonira working without internet. Change V whenever the app's files change.
const V = 'fonira-app-1', FILES = ['./', 'index.html', 'app.css', 'app.js', 'logic.js', 'worker.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-180.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('fonira-app-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  const keep = r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(V).then(x => x.put(e.request, c))); } return r; };
  if (u.origin === location.origin && u.href.startsWith(self.registration.scope)) e.respondWith(fetch(e.request).then(keep).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./'))));
  else if (u.hostname === 'cdn.jsdelivr.net') e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(keep)));      // the exact same version forever
});