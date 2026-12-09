// Night Sky Habits service worker: keeps the whole app (music included) on the device so it
// opens offline. Bump VERSION on every release (and APP_VERSION in js/config.js to match):
// the app then shows "Updated. Tap to refresh."
const VERSION = '1.0.0';
const CACHE = `night-sky-${VERSION}`;

const ASSETS = [
  './',
  'index.html',
  'styles.css',
  'manifest.webmanifest',
  'js/app.js', 'js/backdrop.js', 'js/backup.js', 'js/config.js', 'js/dialog.js', 'js/habits.js',
  'js/music.js', 'js/parallax.js', 'js/platform.js', 'js/pwa.js', 'js/sky.js', 'js/store.js',
  'js/toast.js', 'js/tonight.js', 'js/week.js', 'js/welcome.js',
  'fonts/manrope-latin-400-normal.woff2', 'fonts/manrope-latin-600-normal.woff2',
  'fonts/manrope-latin-700-normal.woff2', 'fonts/space-grotesk-latin-500-normal.woff2',
  'fonts/space-grotesk-latin-700-normal.woff2',
  'audio/moonrise.mp3',
  'icons/favicon.svg', 'icons/favicon-32.png', 'icons/apple-touch-icon.png',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
];

self.addEventListener('install', e => {
  // Fetch fresh copies (not the browser's HTTP cache) so a release never mixes old and new files.
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('night-sky-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

// The page asks for this when you tap "Refresh" on the update note.
self.addEventListener('message', e => { if (e.data === 'skip-waiting') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (req.mode === 'navigate') {
      return (await cache.match('index.html')) || fetch(req);
    }
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      return await fetch(req);
    } catch {
      return new Response('', { status: 504, statusText: 'Offline' });
    }
  })());
});
