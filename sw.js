/* ASA PWA Service Worker — offline + auto-update + inject fix */
const CACHE_NAME = 'asa-cache-v14-syncfix';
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
  './asa-config-loader.js',
  './branches.json',
  './sub-branches.json',
  './headers.json',
  './repo-sources.json',
  './icon-192.svg',
  './icon-512.svg',
  './toolbox-contents/omidi.json',
  './toolbox-contents/afrokh.json',
  './equipment-passports.json',
  './product-returns.json',
  './product-passports.json',
  './asa-repair-stats-fix.js'
];

const FIX_TAG = '<script id="asa-bootstrap-loaders-fallback">/* inject only if bootstrap missing */</script>';

function injectFix(html) {
  if (!html) return html;
  // اگر bootstrap یا لودرها از قبل هستند دخالت نکن
  if (html.indexOf('asa-bootstrap-loaders') !== -1) return html;
  if (html.indexOf('asa-data-loader.js') !== -1 && html.indexOf('asa-config-loader.js') !== -1) return html;
  var tag = '<script src="./inventory-loader.js" defer></script><script src="./asa-fix.js" defer></script><script src="./asa-data-loader.js" defer></script><script src="./asa-config-loader.js" defer></script>\n';
  if (html.indexOf('</body>') !== -1) return html.replace('</body>', tag + '</body>');
  return html + tag;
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

  if (url.includes('version.json') || url.includes('inventory.json') || url.includes('asa-fix.js') || url.includes('inventory-loader.js') || url.includes('asa-data-loader.js') || url.includes('انبار') || decodeURIComponent(url||'').includes('انبار') || decodeURIComponent(url||'').includes('نسخه') || url.includes('تجهیزات.json') || decodeURIComponent(url).includes('تجهیزات.json') || url.includes('شناسنامه') || url.includes('equipment') || url.includes('products.json') || url.includes('costs.json') || url.includes('محصولات') || url.includes('هزینه') || url.includes('branch-transfers') || url.includes('consignment-sends') || url.includes('product-dispatch') || url.includes('branches.json') || url.includes('sub-branches.json') || url.includes('headers.json') || url.includes('columns.json') || url.includes('repo-sources.json') || url.includes('asa-config-loader.js') || url.includes('equipment-transfers') || decodeURIComponent(url||'').includes('جابجایی') || decodeURIComponent(url||'').includes('امانی') || decodeURIComponent(url||'').includes('ارسال') || decodeURIComponent(url||'').includes('انتقال')) {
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
