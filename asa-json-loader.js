/* ASA 7-JSON Unified Loader v1b — applyProducts fix */
(function () {
  'use strict';
  if (window.__ASA_7JSON_LOADER__) return;
  window.__ASA_7JSON_LOADER__ = 1;

  var REPOS = [
    'https://cdn.jsdelivr.net/gh/reisimehdi-bot/Asaatras@main/',
    'https://raw.githubusercontent.com/reisimehdi-bot/Asaatras/main/',
    'https://raw.githack.com/reisimehdi-bot/Asaatras/main/'
  ];
  var FILES = {
    inventory: { file: 'inventory.json', key: 'asa7_inventory', event: 'asa-inventory-updated', large: true },
    inventoryMeta: { file: 'inventory-meta.json', key: 'asa7_inventory_meta', event: 'asa-inventory-meta-updated' },
    products: { file: 'products.json', key: 'asa7_products', event: 'asa-products-updated', large: true },
    productsMeta: { file: 'products-meta.json', key: 'asa7_products_meta', event: 'asa-products-meta-updated' },
    equipment: { file: 'equipment.json', key: 'asa7_equipment', event: 'asa-equipment-updated', large: true },
    equipmentMeta: { file: 'equipment-meta.json', key: 'asa7_equipment_meta', event: 'asa-equipment-meta-updated' },
    remaining: { file: 'app-remaining.json', key: 'asa7_remaining', event: 'asa-remaining-updated', large: true }
  };
  var MAX_RETRY = 12, TIMEOUT_MS = 45000, LARGE_TIMEOUT_MS = 75000, POLL_MS = 60000;
  window.ASA7 = window.ASA7 || { data: {}, ready: false, loaded: {} };

  function stripBOM(t) { return (t && t.charCodeAt(0) === 0xFEFF) ? t.slice(1) : t; }
  function localUrls(name) { return ['./' + name, './' + encodeURIComponent(name)]; }
  function remoteUrls(name) {
    var out = [];
    REPOS.forEach(function (b) { out.push(b + name); out.push(b + encodeURIComponent(name)); });
    return out;
  }
  function fetchText(url, timeout) {
    var ctl = null, timer = null;
    try {
      if (typeof AbortController !== 'undefined') {
        ctl = new AbortController();
        timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, timeout || TIMEOUT_MS);
      }
    } catch (e) {}
    var isFile = (typeof location !== 'undefined' && location.protocol === 'file:');
    var u = isFile ? url : url + (url.indexOf('?') > -1 ? '&' : '?') + '_t=' + Date.now();
    return fetch(u, { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (timer) clearTimeout(timer); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .catch(function (e) { if (timer) clearTimeout(timer); throw e; });
  }
  function raceOk(urls, timeout) {
    return new Promise(function (resolve, reject) {
      var pending = urls.length, errs = [], settled = false;
      if (!pending) return reject(new Error('empty'));
      urls.forEach(function (u) {
        fetchText(u, timeout).then(function (t) {
          if (settled) return; settled = true; resolve({ url: u, text: t });
        }, function (e) {
          errs.push(String(e && e.message || e));
          if (--pending <= 0 && !settled) reject(new Error(errs[0] || 'fail'));
        });
      });
    });
  }
  function validate(data) {
    return data && typeof data === 'object' && (Array.isArray(data.items) || data.version || data.columns || data.data);
  }
  function bridgeProducts(data) {
    window.ASA_PRODUCTS = data;
    window.__ASA_REMOTE_PRODUCTS = data;
    try {
      if (typeof applyProducts === 'function') applyProducts(data, true);
      else if (typeof window.applyProducts === 'function') window.applyProducts(data, true);
    } catch (e) { console.warn('[ASA7] applyProducts', e); }
    try { if (typeof window.ASA_APPLY_SHIP_PATCH === 'function') window.ASA_APPLY_SHIP_PATCH(); } catch (e) {}
    try { if (typeof renderTracking === 'function') renderTracking(); } catch (e) {}
    try {
      window.dispatchEvent(new CustomEvent('asa-products-updated', { detail: data }));
    } catch (e) {}
  }
  function applyData(name, data, cfg) {
    window.ASA7.data[name] = data;
    window.ASA7.loaded[name] = true;
    try {
      if (name === 'inventory' && data.items) {
        window.ITEMS = data.items;
        window.__ASA_EMBEDDED_DATA = data.items;
        window.ASA_INVENTORY = data;
      }
      if (name === 'products') bridgeProducts(data);
      if (name === 'equipment') {
        window.ASA_EQUIPMENT = data;
        try { localStorage.setItem('rsfl_equipment_inventory_v2', JSON.stringify(data.items || data)); } catch (e) {}
      }
      if (name === 'remaining' && data.data) {
        var d = data.data;
        if (d.costs) { window.ASA_COSTS = d.costs; try { localStorage.setItem('asa_remote_costs_v1', JSON.stringify(d.costs)); } catch (e) {} }
        if (d.consignmentSends) { try { localStorage.setItem('asa_remote_consignment_sends_v1', JSON.stringify(d.consignmentSends)); } catch (e) {} }
        if (d.productDispatch) { try { localStorage.setItem('asa_remote_product_dispatch_v1', JSON.stringify(d.productDispatch)); } catch (e) {} }
      }
    } catch (e) {}
    try { window.dispatchEvent(new CustomEvent(cfg.event, { detail: data })); } catch (e) {}
  }
  function loadOne(name, cfg, attempt) {
    attempt = attempt || 0;
    var timeout = cfg.large ? LARGE_TIMEOUT_MS : TIMEOUT_MS;
    var urls = localUrls(cfg.file).concat(remoteUrls(cfg.file));
    return raceOk(urls, timeout).then(function (res) {
      var data = JSON.parse(stripBOM(res.text));
      if (!validate(data)) throw new Error('invalid');
      applyData(name, data, cfg);
      return data;
    }).catch(function (err) {
      if (attempt < MAX_RETRY) {
        return new Promise(function (resolve) {
          setTimeout(function () { resolve(loadOne(name, cfg, attempt + 1)); }, Math.min(600 * Math.pow(1.3, attempt), 8000));
        });
      }
      console.warn('[ASA7] fail', name, err);
      window.ASA7.loaded[name] = false;
      return null;
    });
  }
  function loadAll() {
    return Promise.all(Object.keys(FILES).map(function (n) { return loadOne(n, FILES[n]); })).then(function () {
      window.ASA7.ready = true;
      try { if (window.ASA7.data.products) bridgeProducts(window.ASA7.data.products); } catch (e) {}
      try { if (typeof window.ASA_APPLY_SHIP_PATCH === 'function') window.ASA_APPLY_SHIP_PATCH(); } catch (e) {}
      try { window.dispatchEvent(new CustomEvent('asa7-ready', { detail: window.ASA7.data })); } catch (e) {}
      console.log('[ASA7] ready', Object.keys(window.ASA7.loaded).filter(function (k) { return window.ASA7.loaded[k]; }));
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', loadAll);
  else loadAll();
  setInterval(function () { if (navigator.onLine !== false) loadAll(); }, POLL_MS);

  try {
    if (!window.__ASA_SHIP_PATCH_V3__) {
      var s = document.createElement('script');
      s.src = './asa-ship-patch.js';
      s.onerror = function () {
        var s2 = document.createElement('script');
        s2.src = REPOS[0] + 'asa-ship-patch.js';
        document.head.appendChild(s2);
      };
      document.head.appendChild(s);
    }
  } catch (e) {}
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
