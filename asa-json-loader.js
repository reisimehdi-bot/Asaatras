/* ASA 7-JSON Loader v2 — products+dedupe+ship */
(function () {
  'use strict';
  if (window.__ASA_7JSON_LOADER__) return;
  window.__ASA_7JSON_LOADER__ = 1;

  var REPOS = [
    './',
    'https://cdn.jsdelivr.net/gh/reisimehdi-bot/Asaatras@main/',
    'https://raw.githubusercontent.com/reisimehdi-bot/Asaatras/main/'
  ];
  var FILES = {
    inventory: { file: 'inventory.json', large: true, event: 'asa-inventory-updated' },
    inventoryMeta: { file: 'inventory-meta.json', event: 'asa-inventory-meta-updated' },
    products: { file: 'products.json', large: true, event: 'asa-products-updated' },
    productsMeta: { file: 'products-meta.json', event: 'asa-products-meta-updated' },
    equipment: { file: 'equipment.json', large: true, event: 'asa-equipment-updated' },
    equipmentMeta: { file: 'equipment-meta.json', event: 'asa-equipment-meta-updated' },
    remaining: { file: 'app-remaining.json', large: true, event: 'asa-remaining-updated' }
  };
  window.ASA7 = window.ASA7 || { data: {}, ready: false, loaded: {} };

  function stripBOM(t) { return (t && t.charCodeAt(0) === 0xFEFF) ? t.slice(1) : t; }

  function urlsFor(name) {
    var out = [];
    REPOS.forEach(function (b) {
      out.push(b + name);
      try { out.push(b + encodeURIComponent(name)); } catch (e) {}
    });
    return out;
  }

  function fetchText(url, ms) {
    var ctl = null, timer = null;
    try {
      if (typeof AbortController !== 'undefined') {
        ctl = new AbortController();
        timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, ms || 45000);
      }
    } catch (e) {}
    var u = url + (url.indexOf('?') > -1 ? '&' : '?') + '_t=' + Date.now();
    return fetch(u, { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        if (timer) clearTimeout(timer);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.text();
      })
      .catch(function (e) {
        if (timer) clearTimeout(timer);
        throw e;
      });
  }

  function raceOk(urls, ms) {
    return new Promise(function (resolve, reject) {
      var left = urls.length, errs = [], done = false;
      if (!left) return reject(new Error('no urls'));
      urls.forEach(function (u) {
        fetchText(u, ms).then(function (t) {
          if (done) return;
          done = true;
          resolve({ url: u, text: t });
        }, function (e) {
          errs.push(String(e && e.message || e));
          if (--left <= 0 && !done) reject(new Error(errs[0] || 'fail'));
        });
      });
    });
  }

  function loadScriptOnce(src) {
    return new Promise(function (resolve) {
      try {
        if (document.querySelector('script[data-asa-src="' + src + '"]')) return resolve();
        var s = document.createElement('script');
        s.src = src + (src.indexOf('?') > -1 ? '&' : '?') + '_t=' + Date.now();
        s.async = true;
        s.setAttribute('data-asa-src', src);
        s.onload = function () { resolve(); };
        s.onerror = function () { resolve(); };
        document.head.appendChild(s);
      } catch (e) { resolve(); }
    });
  }

  function applyProductsSafe(data) {
    window.ASA_PRODUCTS = data;
    window.__ASA_REMOTE_PRODUCTS = data;
    var n = 0;
    try {
      if (typeof applyProducts === 'function') {
        var r = applyProducts(data, true);
        n = (r && r.n) || 0;
      } else if (typeof window.applyProducts === 'function') {
        var r2 = window.applyProducts(data, true);
        n = (r2 && r2.n) || 0;
      }
    } catch (e) {
      console.warn('[ASA7] applyProducts error', e);
    }
    try {
      if (typeof window.ASA_DEDUPE_SHIP === 'function') window.ASA_DEDUPE_SHIP();
      else if (typeof window.ASA_APPLY_SHIP_PATCH === 'function') window.ASA_APPLY_SHIP_PATCH();
    } catch (e) {}
    try { if (typeof renderTracking === 'function') renderTracking(); } catch (e) {}
    console.log('[ASA7] products applied n=', n, 'items=', (data.items || []).length);
    return n;
  }

  function applyData(name, data, cfg) {
    window.ASA7.data[name] = data;
    window.ASA7.loaded[name] = true;
    try {
      if (name === 'inventory' && data.items) {
        window.ITEMS = data.items;
        window.ASA_INVENTORY = data;
      }
      if (name === 'products') applyProductsSafe(data);
      if (name === 'equipment') {
        window.ASA_EQUIPMENT = data;
        try { localStorage.setItem('rsfl_equipment_inventory_v2', JSON.stringify(data.items || data)); } catch (e) {}
      }
      if (name === 'remaining' && data.data) {
        var d = data.data;
        if (d.costs) {
          window.ASA_COSTS = d.costs;
          try { localStorage.setItem('asa_remote_costs_v1', JSON.stringify(d.costs)); } catch (e) {}
        }
      }
    } catch (e) {}
    try { window.dispatchEvent(new CustomEvent(cfg.event, { detail: data })); } catch (e) {}
  }

  function loadOne(name, cfg, attempt) {
    attempt = attempt || 0;
    var ms = cfg.large ? 70000 : 40000;
    return raceOk(urlsFor(cfg.file), ms).then(function (res) {
      var data = JSON.parse(stripBOM(res.text));
      if (!data || typeof data !== 'object') throw new Error('bad json');
      applyData(name, data, cfg);
      return data;
    }).catch(function (err) {
      if (attempt < 10) {
        return new Promise(function (resolve) {
          setTimeout(function () { resolve(loadOne(name, cfg, attempt + 1)); }, Math.min(500 * Math.pow(1.4, attempt), 8000));
        });
      }
      console.warn('[ASA7] FAIL', name, err);
      window.ASA7.loaded[name] = false;
      return null;
    });
  }

  function loadAll() {
    return loadScriptOnce('./asa-dedupe-ship.js')
      .then(function () {
        return loadScriptOnce(REPOS[1] + 'asa-dedupe-ship.js');
      })
      .then(function () {
        return Promise.all(Object.keys(FILES).map(function (n) { return loadOne(n, FILES[n]); }));
      })
      .then(function () {
        window.ASA7.ready = true;
        if (window.ASA7.data.products) {
          applyProductsSafe(window.ASA7.data.products);
          [1000, 3000, 7000].forEach(function (ms) {
            setTimeout(function () {
              if (window.ASA7.data.products) applyProductsSafe(window.ASA7.data.products);
            }, ms);
          });
        }
        try { window.dispatchEvent(new CustomEvent('asa7-ready', { detail: window.ASA7.data })); } catch (e) {}
        console.log('[ASA7] ready', window.ASA7.loaded);
      });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', loadAll);
  else loadAll();

  try {
    if (!document.getElementById('asa-vazir-cdn')) {
      var l = document.createElement('link');
      l.id = 'asa-vazir-cdn';
      l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700&display=swap';
      document.head.appendChild(l);
    }
  } catch (e) {}
})();
