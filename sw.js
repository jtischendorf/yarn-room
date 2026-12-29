// Keeps a copy of the app on the phone so it opens with no signal. Online, the newest version always wins.
const C = 'yarn-room', FILES = ['./', 'index.html', 'app.css', 'art.js', 'store.js', 'cloud.js', 'app.js', 'scan.js', 'barcode.js', 'soft.js', 'tools.js', 'config.js', 'firebase.js', 'privacy.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'fraunces-latin-wght-normal.woff2', 'nunito-sans-latin-wght-normal.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(C);
    try { const r = await fetch(e.request, {cache: 'no-cache', signal: AbortSignal.timeout(6000)}); if (r.ok && !u.search) e.waitUntil(c.put(e.request, r.clone())); return r }
    catch (x) { const r = await c.match(e.request, {ignoreSearch: true}); if (r) return r; throw x }
  })());
});
