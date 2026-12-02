/* ASA PWA Service Worker — offline + auto-update */
const CACHE_NAME = 'asa-atras-v2026.12.02.1';
const CORE = ['./', './index.html', './chunk-00.txt', './chunk-01.txt', './chunk-02.txt', './chunk-03.txt', './chunk-04.txt', './chunk-05.txt', './chunk-06.txt', './chunk-07.txt', './chunk-08.txt', './chunk-09.txt', './chunk-10.txt', './chunk-11.txt', './chunk-12.txt', './chunk-13.txt', './chunk-14.txt', './chunk-15.txt', './chunk-16.txt', './chunk-17.txt', './chunk-18.txt', './chunk-19.txt', './manifest.webmanifest', './version.json', './icon-192.svg', './icon-512.svg', './sw.js'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  if (req.url.includes('version.json')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone));
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === 'basic') {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
