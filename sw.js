// Offline support: cache the app shell on install, serve cache-first, refresh in the background.
const CACHE = 'hueflow-v1.4'; // 'hueflow-v' + VERSION in js/version.js
const FILES = ['./', './index.html', './css/styles.css', './manifest.webmanifest', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png',
  './js/app.js', './js/engine.js', './js/solver.js', './js/generator.js', './js/render.js', './js/themes.js', './js/store.js', './js/score.js', './js/audio.js', './js/rng.js', './js/worker.js', './js/version.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
// Every BG Studios app shares the brijeshgor-cpu.github.io origin and so one Cache Storage: delete only HueFlow's own
// older caches, and read only from HueFlow's named cache (never caches.match(), which searches every app's caches).
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('hueflow-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(async () => hit || (e.request.mode === 'navigate' && await c.match('./index.html')) || Response.error());
    if (hit) { e.waitUntil(net); return hit; }
    return net;
  }));
});
