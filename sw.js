/* ASA PWA Service Worker — offline + auto-update + inject fix */
const CACHE_NAME = 'asa-atras-v2026.12.06.v8-repo-fixed';
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './version.json',
  './inventory.json',
  './anbar.json',
  './products.json',
  './equipment.json',
  './passports.json',
  './costs.json',
  './branch-transfers.json',
  './consignment-sends.json',
  './product-dispatch.json',
  './equipment-transfers.json',
  './inventory-loader.js',
  './asa-fix.js',
  './asa-data-loader.js',
  './icon-192.svg',
  './icon-512.svg',
  './toolbox-contents/omidi.json',
  './toolbox-contents/afrokh.json',
  './equipment-passports.json'
];

const FIX_TAG = '<script src="./asa-fix.js" defer></script><script src="./asa-data-loader.js" defer></script>';

function injectFix(html) {
  if (!html || html.indexOf('asa-fix.js') !== -1) return html;
  if (html.indexOf('</body>') !== -1) {
    return html.replace('</body>', FIX_TAG + '\n</body>');
  }
  return html + FIX_TAG;
}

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

  const url = req.url;

  if (url.includes('version.json') || url.includes('inventory.json') || url.includes('asa-fix.js') || url.includes('inventory-loader.js') || url.includes('asa-data-loader.js') || url.includes('انبار') || decodeURIComponent(url||'').includes('انبار') || decodeURIComponent(url||'').includes('نسخه') || url.includes('تجهیزات.json') || decodeURIComponent(url).includes('تجهیزات.json') || url.includes('شناسنامه') || url.includes('equipment') || url.includes('products.json') || url.includes('costs.json') || url.includes('محصولات') || url.includes('هزینه') || url.includes('branch-transfers') || url.includes('consignment-sends') || url.includes('product-dispatch') || url.includes('equipment-transfers') || decodeURIComponent(url||'').includes('جابجایی') || decodeURIComponent(url||'').includes('امانی') || decodeURIComponent(url||'').includes('ارسال') || decodeURIComponent(url||'').includes('انتقال')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  if (url.endsWith('/') || url.endsWith('/index.html') || (url.includes('/Asaatras') && !url.split('/').pop().includes('.'))) {
    event.respondWith(
      fetch(req)
        .then(function(res) {
          if (!res || !res.ok) return caches.match(req).then(function(c){ return c || res; });
          const ct = res.headers.get('content-type') || '';
          if (ct.indexOf('text/html') === -1) return res;
          return res.text().then(function(html) {
            const fixed = injectFix(html);
            return new Response(fixed, {
              status: res.status,
              statusText: res.statusText,
              headers: {
                'Content-Type': 'text/html; charset=utf-8',
                'Cache-Control': 'no-cache'
              }
            });
          });
        })
        .catch(function() {
          return caches.match(req).then(function(cached) {
            if (!cached) return new Response('آفلاین', { status: 503 });
            return cached.text().then(function(html) {
              return new Response(injectFix(html), {
                status: 200,
                headers: { 'Content-Type': 'text/html; charset=utf-8' }
              });
            });
          });
        })
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === 'basic') {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone)).catch(() => {});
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
