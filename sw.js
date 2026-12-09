const CACHE_NAME = 'sigef-studio-br-v3';
const ASSETS = [
  './',
  './index.html',
  './assets/css/style.css',
  './assets/js/sigef-app.js',
  './assets/js/civil3d-viewer.js',
  './manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
