// Network first, so events and app updates are always fresh; the cache is only for being offline.
const CACHE = 'hackathon-alert-v1', FILES = ['./', 'app.js', 'match.js', 'topics.js', 'style.css', 'icon-192.png', 'manifest.webmanifest', 'data/events.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(x => x.put(e.request, c))); } return r; }).catch(async () => (await caches.match(e.request)) || Response.error()));
});
