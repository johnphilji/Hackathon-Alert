// Network first, so events and app updates are always fresh; the cache is only for being offline.
const CACHE = 'hackathon-alert-v4', FILES = ['./', 'app.js', 'match.js', 'picks.js', 'filters.js', 'geo.js', 'cities.js', 'cloud.js', 'config.js', 'theme.js', 'art.js', 'fonts/display.woff2', 'fonts/text.woff2', 'topics.js', 'style.css', 'icon-192.png', 'manifest.webmanifest', 'data/events.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE && x.startsWith('hackathon-alert')).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(x => x.put(e.request, c))); } return r; }).catch(async () => (await caches.match(e.request)) || Response.error()));
});
