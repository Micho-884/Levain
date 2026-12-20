// Service worker : met toute l'app en cache pour qu'elle fonctionne sans réseau.
// À chaque nouvelle version, changez VERSION : l'app se met à jour à l'ouverture suivante.
const VERSION = 'levain-v1.8.0';
const FILES = [
  './', './index.html', './manifest.webmanifest', './css/app.css',
  './js/app.js', './js/ui.js', './js/engine.js', './js/seed.js', './js/state.js', './js/store.js', './js/tasks.js',
  './js/services.js', './js/sheets.js', './js/components.js', './js/calendar.js',
  './js/views/production.js', './js/views/bake.js', './js/views/levain.js', './js/views/recipes.js', './js/views/other.js', './js/views/photo.js', './js/views/calendar.js', './js/views/newprod.js', './js/views/method.js', './js/views/fournil.js',
  './vendor/preact.js', './vendor/hooks.js', './vendor/htm.js',
  './fonts/fraunces-latin-500-normal.woff2', './fonts/fraunces-latin-700-normal.woff2',
  './fonts/inter-latin-400-normal.woff2', './fonts/inter-latin-500-normal.woff2', './fonts/inter-latin-600-normal.woff2', './fonts/inter-latin-700-normal.woff2',
  './icons/icon-32.png', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))),
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((cs) => (cs[0] ? cs[0].focus() : self.clients.openWindow('./#/production'))));
});
