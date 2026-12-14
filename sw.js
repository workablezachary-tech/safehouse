// Offline support: cache the app's own files. Your data is never here; it lives encrypted in IndexedDB.
const CACHE = 'safehouse-v3';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'vendor/preact.module.js', 'vendor/hooks.module.js', 'vendor/htm.module.js',
  'js/main.js', 'js/ui.js', 'js/store.js', 'js/data.js', 'js/art.js', 'js/detector.js', 'js/envelope-worklet.js',
  'js/views/onboarding.js', 'js/views/lock.js', 'js/views/vault.js', 'js/views/gun.js', 'js/views/transfer.js', 'js/views/training.js', 'js/views/live.js',
  'js/views/dry.js', 'js/views/timer.js', 'js/views/drills.js', 'js/views/ammo.js', 'js/views/files.js', 'js/views/intel.js', 'js/views/settings.js', 'js/views/print.js',
  'fonts/bodoni-moda-latin-700-normal.woff2', 'fonts/ibm-plex-mono-latin-400-normal.woff2', 'fonts/ibm-plex-mono-latin-500-normal.woff2', 'fonts/inter-latin-400-normal.woff2', 'fonts/inter-latin-500-normal.woff2', 'fonts/inter-latin-600-normal.woff2',
  'icons/icon-192.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// Network first so updates show up right away; fall back to the cache when offline (like at the range).
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok && new URL(e.request.url).origin === location.origin) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request).then(m => m || caches.match('index.html'))));
});
