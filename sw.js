/* ASA SW v28 — unified loader */
const CACHE_NAME = 'asa-cache-v31-data';
const CORE = [
  './inventory.json','./products.json','./equipment.json','./app-remaining.json',
  './inventory-meta.json','./products-meta.json','./equipment-meta.json',
  './', './index.html',
  './asa-boot.js', './asa-json-loader.js',
  './asa-force-hub.js', './asa-support-logic.js', './asa-ship-safe.js',
  './pako.min.js'
];

function injectFix(html) {
  if (!html) return html;
  var tags = '';
  if (html.indexOf('asa-boot.js') === -1) tags += '<script src="./asa-boot.js"><\/script>\n';
  if (html.indexOf('asa-json-loader.js') === -1) tags += '<script src="./asa-json-loader.js" defer><\/script>\n';
  if (html.indexOf('asa-support-logic.js') === -1) tags += '<script src="./asa-support-logic.js" defer><\/script>\n';
  if (html.indexOf('asa-ship-safe.js') === -1) tags += '<script src="./asa-ship-safe.js" defer><\/script>\n';
  if (html.indexOf('asa-force-hub.js') === -1) tags += '<script src="./asa-force-hub.js" defer><\/script>\n';
  if (!tags) return html;
  if (html.indexOf('</body>') !== -1) return html.replace('</body>', tags + '</body>');
  return html + tags;
}

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE_NAME).then(async function (c) {
      for (var i = 0; i < CORE.length; i++) {
        try {
          var r = await fetch(CORE[i], { cache: 'no-cache' });
          if (r && r.ok) await c.put(CORE[i], r);
        } catch (err) {}
      }
      return self.skipWaiting();
    }).catch(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return k !== CACHE_NAME && k.indexOf('asa-cache') === 0;
      }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = req.url || '';

  // JSON and critical loaders: always network first (no stale cache)
  if (/\.json(\?|$)/i.test(url) || /asa-(json-loader|force-hub|support-logic|ship-safe|boot)\.js/i.test(url)) {
    e.respondWith(
      fetch(new Request(url, { cache: 'no-store' })).catch(function () {
        return caches.match(req);
      })
    );
    return;
  }

  if (url.endsWith('/') || url.endsWith('/index.html') ||
      (url.indexOf('/Asaatras') !== -1 && (url.endsWith('.html') || url.indexOf('index') !== -1))) {
    e.respondWith(
      fetch(req).then(function (r) {
        if (!r || !r.ok) return caches.match(req);
        return r.text().then(function (html) {
          var fixed = injectFix(html);
          return new Response(fixed, {
            status: r.status,
            statusText: r.statusText,
            headers: r.headers
          });
        });
      }).catch(function () { return caches.match(req); })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(function (cached) {
      return cached || fetch(req).then(function (r) {
        return r;
      }).catch(function () { return cached; });
    })
  );
});

self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});
