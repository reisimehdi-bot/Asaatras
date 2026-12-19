/* ASA PWA Service Worker — offline + auto-update
 * Fixed: precache only existing files, robust install, index.html canonical
 */
const CACHE_NAME = 'asa-cache-v16-loader-sw-sync';
const CORE = [
  './',
  './index.html',
  './asa_data_manager-16.html',
  './manifest.webmanifest',
  './version.json',
  './inventory.json',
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
  './asa-repair-stats-fix.js',
  './branches.json',
  './sub-branches.json',
  './headers.json',
  './repo-sources.json',
  './icon-192.svg',
  './icon-512.svg',
  './equipment-passports.json',
  './product-returns.json',
  './product-passports.json',
  './equipment-photos.json',
  './equipment-warehouse-photos.json',
  './inventory-media.json',
  './inventory-links.json',
  './product-types.json',
  './equipment-templates.json',
  './equipment-templates-seven-boxes.json',
  './product-history-media.json',
  './inventory-live.json',
  './pako.min.js'
];

function injectFix(html) {
  if (!html) return html;
  if (html.indexOf('asa-bootstrap-loaders') !== -1) return html;
  if (html.indexOf('asa-data-loader.js') !== -1 && html.indexOf('asa-config-loader.js') !== -1) return html;
  var tag = '<script src="./inventory-loader.js" defer></script><script src="./asa-fix.js" defer></script><script src="./asa-data-loader.js" defer></script><script src="./asa-config-loader.js" defer></script>\n';
  if (html.indexOf('</body>') !== -1) return html.replace('</body>', tag + '</body>');
  return html + tag;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async (cache) => {
        const results = [];
        for (const url of CORE) {
          try {
            const res = await fetch(url, { cache: 'no-cache' });
            if (res && res.ok) {
              await cache.put(url, res);
              results.push({ url, ok: true });
            } else {
              console.warn('[SW] precache skip (not ok):', url, res && res.status);
              results.push({ url, ok: false, status: res && res.status });
            }
          } catch (err) {
            console.warn('[SW] precache fail:', url, err && err.message);
            results.push({ url, ok: false, error: String(err && err.message) });
          }
        }
        const failed = results.filter(r => !r.ok);
        if (failed.length) {
          console.warn('[SW] precache incomplete:', failed.length, 'of', CORE.length, failed);
        } else {
          console.log('[SW] precache complete:', CORE.length, 'files');
        }
        return self.skipWaiting();
      })
      .catch((err) => {
        console.error('[SW] install failed:', err);
        return self.skipWaiting();
      })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k.indexOf('asa-cache') === 0)
          .map((k) => {
            console.log('[SW] deleting old cache:', k);
            return caches.delete(k);
          })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = req.url || '';

  if (url.endsWith('/') || url.endsWith('/index.html') ||
      (url.includes('/Asaatras') && !url.split('/').pop().includes('.'))) {
    event.respondWith(
      fetch(req)
        .then(function(res) {
          if (!res || !res.ok) {
            return caches.match(req).then(function(c) { return c || caches.match('./index.html') || res; });
          }
          const ct = res.headers.get('content-type') || '';
          if (ct.indexOf('text/html') === -1) return res;
          return res.text().then(function(html) {
            const fixed = injectFix(html);
            const response = new Response(fixed, {
              status: res.status,
              statusText: res.statusText,
              headers: {
                'Content-Type': 'text/html; charset=utf-8',
                'Cache-Control': 'no-cache'
              }
            });
            caches.open(CACHE_NAME).then(function(c) {
              return c.put('./index.html', response.clone());
            }).catch(function() {});
            return response;
          });
        })
        .catch(function() {
          return caches.match(req).then(function(cached) {
            if (!cached) {
              return caches.match('./index.html').then(function(c2) {
                if (!c2) return new Response('آفلاین — برنامه در کش موجود نیست', {
                  status: 503,
                  headers: { 'Content-Type': 'text/plain; charset=utf-8' }
                });
                return c2.text().then(function(html) {
                  return new Response(injectFix(html), {
                    status: 200,
                    headers: { 'Content-Type': 'text/html; charset=utf-8' }
                  });
                });
              });
            }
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
