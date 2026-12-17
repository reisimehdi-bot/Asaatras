/* ASA PWA Service Worker — aligned 2026-12-17
 * - cache bust for search/mobile/perf fixes
 * - precache core JSON + loaders (skip missing)
 * - network-first for index.html + version.json so updates apply
 * - does NOT rewrite search logic
 */
const CACHE_NAME = 'asa-cache-v23-equipment-duplicate-search-fix-20261217';
const CORE = [
  './',
  './index.html',
  './asa_data_manager-16.html',
  './manifest.webmanifest',
  './version.json',
  './inventory.json',
  './products.json',
  './equipment.json',
  './equipment-templates.json',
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
  './bom-flame.json',
  './bom-torch.json',
  './pako.min.js'
];

function injectFix(html) {
  if (!html) return html;
  if (html.indexOf('asa-bootstrap-loaders') !== -1) return html;
  if (html.indexOf('asa-data-loader.js') !== -1 && html.indexOf('asa-config-loader.js') !== -1) return html;
  var tag = '<script src="./inventory-loader.js" defer></script>\n' +
            '<script src="./asa-fix.js" defer></script>\n' +
            '<script src="./asa-data-loader.js" defer></script>\n' +
            '<script src="./asa-config-loader.js" defer></script>\n';
  if (html.indexOf('</body>') !== -1) return html.replace('</body>', tag + '</body>');
  return html + tag;
}

self.addEventListener('install', function(event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async function(cache) {
      var results = [];
      for (var i = 0; i < CORE.length; i++) {
        var url = CORE[i];
        try {
          var res = await fetch(url, { cache: 'no-cache' });
          if (res && res.ok) {
            await cache.put(url, res);
            results.push({ url: url, ok: true });
          } else {
            console.warn('[SW] precache skip:', url, res && res.status);
            results.push({ url: url, ok: false });
          }
        } catch (err) {
          console.warn('[SW] precache fail:', url, err && err.message);
          results.push({ url: url, ok: false });
        }
      }
      var failed = results.filter(function(r){ return !r.ok; });
      if (failed.length) console.warn('[SW] precache incomplete:', failed.length, 'of', CORE.length);
      else console.log('[SW] precache complete', CORE.length);
    }).then(function(){ return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(keys.map(function(k) {
        if (k !== CACHE_NAME) {
          console.log('[SW] delete old cache', k);
          return caches.delete(k);
        }
      }));
    }).then(function(){ return self.clients.claim(); })
  );
});

function isHTMLNav(req, url) {
  if (req.mode === 'navigate') return true;
  if (url.pathname.endsWith('/') || url.pathname.endsWith('/Asaatras') || url.pathname.endsWith('/Asaatras/')) return true;
  var last = url.pathname.split('/').pop() || '';
  if (!last.includes('.') && last !== '') return true;
  return false;
}

self.addEventListener('fetch', function(event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }

  // version.json always network-first (force update check)
  if (url.pathname.endsWith('/version.json') || url.pathname.endsWith('version.json')) {
    event.respondWith(
      fetch(req, { cache: 'no-store' }).then(function(res) {
        if (res && res.ok) {
          var clone = res.clone();
          caches.open(CACHE_NAME).then(function(c){ c.put('./version.json', clone); }).catch(function(){});
        }
        return res;
      }).catch(function() {
        return caches.match('./version.json');
      })
    );
    return;
  }

  // HTML / index: network-first so today's fixes apply; offline falls back to cache
  if (isHTMLNav(req, url) || url.pathname.endsWith('/index.html') || url.pathname.endsWith('index.html')) {
    event.respondWith(
      fetch(req, { cache: 'no-cache' }).then(function(res) {
        if (!res || !res.ok) {
          return caches.match('./index.html').then(function(c){ return c || res; });
        }
        var ct = res.headers.get('content-type') || '';
        if (ct.indexOf('text/html') === -1) return res;
        return res.text().then(function(html) {
          var fixed = injectFix(html);
          var response = new Response(fixed, {
            status: res.status,
            statusText: res.statusText,
            headers: {
              'Content-Type': 'text/html; charset=utf-8',
              'Cache-Control': 'no-cache'
            }
          });
          caches.open(CACHE_NAME).then(function(c) {
            c.put('./index.html', response.clone());
          }).catch(function(){});
          return response;
        });
      }).catch(function() {
        return caches.match('./index.html').then(function(cached) {
          if (!cached) {
            return new Response('آفلاین — برنامه در کش موجود نیست', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' }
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

  // other assets: cache-first, update in background
  event.respondWith(
    caches.match(req).then(function(cached) {
      var network = fetch(req).then(function(res) {
        if (res && res.ok && res.type === 'basic') {
          var clone = res.clone();
          caches.open(CACHE_NAME).then(function(c){ c.put(req, clone); }).catch(function(){});
        }
        return res;
      }).catch(function(){ return cached; });
      return cached || network;
    })
  );
});

self.addEventListener('message', function(event) {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
