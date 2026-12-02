/* ASA PWA Service Worker */
const CACHE_NAME = 'asa-atras-v2026.12.02.1';
const CORE = ['./', './index.html', 'gz-00.b64', 'gz-01.b64', 'gz-02.b64', 'gz-03.b64', 'gz-04.b64', 'gz-05.b64', 'gz-06.b64', 'gz-07.b64', 'gz-08.b64', 'gz-09.b64', 'gz-10.b64', 'gz-11.b64', 'gz-12.b64', 'gz-13.b64', 'gz-14.b64', 'gz-15.b64', 'gz-16.b64', './manifest.webmanifest', './version.json', './icon-192.svg', './icon-512.svg', './sw.js'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(CORE).catch(()=>{})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.url.includes('version.json')) {
    e.respondWith(fetch(req).then(res => { const c=res.clone(); caches.open(CACHE_NAME).then(cache => cache.put(req,c)); return res; }).catch(() => caches.match(req)));
    return;
  }
  e.respondWith(caches.match(req).then(cached => {
    const net = fetch(req).then(res => { if(res && res.ok && res.type==='basic'){ const c=res.clone(); caches.open(CACHE_NAME).then(cache => cache.put(req,c)); } return res; }).catch(() => cached);
    return cached || net;
  }));
});
self.addEventListener('message', (e) => { if(e.data && e.data.type==='SKIP_WAITING') self.skipWaiting(); });
