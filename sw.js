/* ASA PWA Service Worker v19 */
const CACHE_NAME = 'asa-cache-v19-dedupe-ship';
const CORE = [
  './', './index.html', './manifest.webmanifest',
  './products.json', './inventory.json', './equipment.json',
  './products-meta.json', './inventory-meta.json', './equipment-meta.json',
  './app-remaining.json',
  './asa-json-loader.js', './asa-dedupe-ship.js', './asa-ui-fix.js',
  './asa-ship-patch.js', './pako.min.js',
  './icon-192.svg', './icon-512.svg'
];

function injectFix(html) {
  if (!html) return html;
  var tags = '';
  if (html.indexOf('asa-json-loader.js') === -1)
    tags += '<script src="./asa-json-loader.js" defer><\/script>\n';
  if (html.indexOf('asa-dedupe-ship.js') === -1)
    tags += '<script src="./asa-dedupe-ship.js" defer><\/script>\n';
  if (html.indexOf('asa-ui-fix.js') === -1)
    tags += '<script src="./asa-ui-fix.js" defer><\/script>\n';
  if (!tags) return html;
  if (html.indexOf('</body>') !== -1) return html.replace('</body>', tags + '</body>');
  return html + tags;
}

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async function (cache) {
      for (var i = 0; i < CORE.length; i++) {
        try {
          var res = await fetch(CORE[i], { cache: 'no-cache' });
          if (res && res.ok) await cache.put(CORE[i], res);
        } catch (e) {}
      }
      return self.skipWaiting();
    }).catch(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return k !== CACHE_NAME && k.indexOf('asa-cache') === 0;
      }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = req.url || '';

  if (url.endsWith('/') || url.endsWith('/index.html') ||
      (url.indexOf('/Asaatras') !== -1 && !url.split('/').pop().includes('.'))) {
    event.respondWith(
      fetch(req).then(function (res) {
        if (!res || !res.ok) {
          return caches.match(req).then(function (c) { return c || caches.match('./index.html') || res; });
        }
        var ct = res.headers.get('content-type') || '';
        if (ct.indexOf('text/html') === -1) return res;
        return res.text().then(function (html) {
          var fixed = injectFix(html);
          return new Response(fixed, {
            status: res.status,
            statusText: res.statusText,
            headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }
          });
        });
      }).catch(function () {
        return caches.match('./index.html').then(function (c) {
          if (!c) return new Response('offline', { status: 503 });
          return c.text().then(function (html) {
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
    caches.match(req).then(function (cached) {
      var net = fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var clone = res.clone();
          caches.open(CACHE_NAME).then(function (c) { c.put(req, clone); }).catch(function () {});
        }
        return res;
      }).catch(function () { return cached; });
      return cached || net;
    })
  );
});

self.addEventListener('message', function (event) {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});
