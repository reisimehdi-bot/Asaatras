/* ASA Unified JSON Loader v10
 * یک لودر واحد — اولویت با فایل محلی کنار index، بعد گیت‌هاب
 * تغییرات products/inventory/equipment/remaining را با کش‌باست و پاک‌سازی LS اعمال می‌کند
 */
(function () {
  'use strict';
  if (window.__ASA_JSON_LOADER_V10__) return;
  window.__ASA_JSON_LOADER_V10__ = 1;
  window.__ASA_7JSON_LOADER_V8__ = 1;
  window.__ASA_7JSON_LOADER__ = 1;
  window.__ASA_DATA_LOADER_V4__ = 1;
  window.__ASA_DATA_LOADER_V3_SYNC__ = 1;
  window.__ASA_CONFIG_LOADER_V2__ = 1;
  window.__ASA_INV_LOADER__ = 1;

  var REPOS = (window.ASA_REPOS_LOCKED && window.ASA_REPOS_LOCKED.length)
    ? window.ASA_REPOS_LOCKED.slice()
    : [
        './',
        'https://cdn.jsdelivr.net/gh/reisimehdi-bot/Asaatras@main/',
        'https://raw.githubusercontent.com/reisimehdi-bot/Asaatras/main/'
      ];

  var FILES = {
    inventory:     { file: 'inventory.json',     large: true,  event: 'asa-inventory-updated',      apply: 'inventory' },
    inventoryMeta: { file: 'inventory-meta.json', large: false, event: 'asa-inventory-meta-updated' },
    products:      { file: 'products.json',      large: true,  event: 'asa-products-updated',       apply: 'products' },
    productsMeta:  { file: 'products-meta.json',  large: false, event: 'asa-products-meta-updated' },
    equipment:     { file: 'equipment.json',     large: true,  event: 'asa-equipment-updated',      apply: 'equipment' },
    equipmentMeta: { file: 'equipment-meta.json', large: false, event: 'asa-equipment-meta-updated' },
    remaining:     { file: 'app-remaining.json', large: true,  event: 'asa-remaining-updated',      apply: 'remaining' }
  };

  window.ASA7 = window.ASA7 || { data: {}, ready: false, loaded: {}, source: {}, version: 'v10' };
  var pendingProducts = null;
  var applyAttempts = 0;

  function stripBOM(t) {
    return (t && t.charCodeAt(0) === 0xFEFF) ? t.slice(1) : t;
  }

  function urlsFor(name) {
    var out = [];
    REPOS.forEach(function (b) {
      if (b === './') out.push('./' + name);
      else {
        var base = b.slice(-1) === '/' ? b : b + '/';
        out.push(base + name);
      }
    });
    return out;
  }

  function fetchText(url, ms) {
    var ctl = null, timer = null;
    try {
      if (typeof AbortController !== 'undefined') {
        ctl = new AbortController();
        timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, ms || 60000);
      }
    } catch (e) {}
    var bust = '_asa=' + Date.now() + '&v=10';
    var u = url + (url.indexOf('?') > -1 ? '&' : '?') + bust;
    return fetch(u, { cache: 'no-store', credentials: 'omit', signal: ctl ? ctl.signal : undefined })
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

  async function raceOk(urls, ms) {
    var last;
    for (var i = 0; i < urls.length; i++) {
      try {
        return { url: urls[i], text: await fetchText(urls[i], ms) };
      } catch (e) { last = e; }
    }
    // fallback gzip sibling of first local url
    try {
      var url = urls[0] + '.gz?_asa=' + Date.now();
      var r = await fetch(url, { cache: 'no-store' });
      if (!r.ok) throw last || new Error('gzip HTTP ' + r.status);
      var bytes = new Uint8Array(await r.arrayBuffer());
      if (bytes[0] === 31 && bytes[1] === 139) {
        if (!window.pako) throw new Error('pako missing');
        return { url: url, text: window.pako.inflate(bytes, { to: 'string' }) };
      }
      return { url: url, text: await r.text() };
    } catch (e2) {
      throw last || e2;
    }
  }

  function tryParse(text) {
    text = stripBOM(String(text || '')).trim();
    if (!text) throw new Error('empty');
    if (text.charAt(0) === '{' || text.charAt(0) === '[') return JSON.parse(text);
    try {
      var wrap = JSON.parse(text);
      if (wrap && typeof wrap === 'object') {
        var b64 = wrap.data || wrap.payload || wrap.zlib || wrap.stageA;
        if (typeof b64 === 'string' && b64.length > 32) return inflateB64(b64);
        return wrap;
      }
    } catch (e) {}
    if (/^[A-Za-z0-9+/=\s]+$/.test(text) && text.length > 64) {
      return inflateB64(text.replace(/\s+/g, ''));
    }
    throw new Error('unrecognized');
  }

  function inflateB64(b64) {
    if (typeof pako === 'undefined' || !pako.inflate) throw new Error('pako missing');
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(stripBOM(pako.inflate(bytes, { to: 'string' })));
  }

  // --- serial normalize (سری ۳: تایپ سپس سری) ---
  function normalizeSerial(s) {
    s = String(s || '').trim();
    if (!s) return s;
    var up = s.toUpperCase().replace(/\s+/g, '');
    var m = up.match(/^(RS-FL3100H)-(\d{3})-(UI|IU|U|UIS)-(\d+)$/);
    if (m) return m[1] + '-' + m[2] + '-' + m[3] + '-' + m[4];
    m = up.match(/^(RS-FL3100H)-(UI|IU|U|UIS)-(\d{3})-(\d+)$/);
    if (m) return m[1] + '-' + m[3] + '-' + m[2] + '-' + m[4];
    return s;
  }
  window.ASA_NORMALIZE_SERIAL = normalizeSerial;

  function getCusts() {
    try {
      if (typeof TRACKING_CUSTOMERS !== 'undefined' && Array.isArray(TRACKING_CUSTOMERS) && TRACKING_CUSTOMERS.length)
        return TRACKING_CUSTOMERS;
    } catch (e) {}
    try {
      if (window.__ASA_TRACKING_CUSTOMERS && window.__ASA_TRACKING_CUSTOMERS.length)
        return window.__ASA_TRACKING_CUSTOMERS;
    } catch (e) {}
    return null;
  }

  function applyInventory(data) {
    if (!data) return;
    window.ASA_INVENTORY = data;
    if (data.items) {
      window.ITEMS = data.items;
      window.__ASA_EMBEDDED_DATA = data.items;
    }
    try { window.dispatchEvent(new Event('asa-inventory-updated')); } catch (e) {}
  }

  function applyEquipment(data) {
    if (!data) return;
    window.ASA_EQUIPMENT = data;
    try { localStorage.setItem('rsfl_equipment_inventory_v2', JSON.stringify(data.items || data)); } catch (e) {}
  }

  function applyRemaining(data) {
    if (!data || !data.data || !data.data.costs) return;
    window.ASA_COSTS = data.data.costs;
    try { localStorage.setItem('asa_remote_costs_v1', JSON.stringify(data.data.costs)); } catch (e) {}
  }

  function applyProductsFromHub(data) {
    if (!data || !Array.isArray(data.items)) return false;
    // normalize serials in place
    data.items.forEach(function (it) {
      if (it && it.serial) it.serial = normalizeSerial(it.serial);
    });
    window.ASA_PRODUCTS = data;
    window.__ASA_REMOTE_PRODUCTS = data;

    var custs = getCusts();
    if (!custs) {
      console.log('[ASA10] TRACKING not ready — defer');
      return false;
    }

    try {
      if (typeof applyProducts === 'function') applyProducts(data, true);
      else if (typeof window.applyProducts === 'function') window.applyProducts(data, true);
    } catch (e) {
      console.warn('[ASA10] applyProducts', e);
    }

    // sync serials already in tracking
    try {
      custs.forEach(function (c) {
        (c.products || []).forEach(function (p) {
          if (p && p.serial) p.serial = normalizeSerial(p.serial);
        });
      });
    } catch (e) {}

    try { if (typeof window.ASA_APPLY_SUPPORT_LOGIC === 'function') window.ASA_APPLY_SUPPORT_LOGIC(); } catch (e) {}
    try { if (typeof window.ASA_APPLY_SHIP_PATCH === 'function') window.ASA_APPLY_SHIP_PATCH(); } catch (e) {}
    try { if (typeof window.ASA_APPLY_SHIP_PATCH_SAFE === 'function') window.ASA_APPLY_SHIP_PATCH_SAFE(); } catch (e) {}
    try { if (typeof __asaInvalidateTrackingSnapshot === 'function') __asaInvalidateTrackingSnapshot(); } catch (e) {}
    try { if (typeof renderTracking === 'function') renderTracking(); } catch (e) {}
    try { if (typeof updateTrackingStats === 'function') updateTrackingStats(); } catch (e) {}

    console.log('[ASA10] products applied', data.items.length, 'from', window.ASA7.source.products || '');
    return true;
  }

  function scheduleProductsApply(data) {
    pendingProducts = data;
    function tryApply() {
      applyAttempts++;
      var ok = applyProductsFromHub(pendingProducts);
      if (!ok && applyAttempts < 30) {
        setTimeout(tryApply, 800);
      } else if (ok) {
        setTimeout(function () { applyProductsFromHub(pendingProducts); }, 2500);
        setTimeout(function () { applyProductsFromHub(pendingProducts); }, 6000);
      }
    }
    tryApply();
  }

  function applyData(name, data, cfg, fromUrl) {
    window.ASA7.data[name] = data;
    window.ASA7.loaded[name] = true;
    window.ASA7.source[name] = fromUrl || '';
    try {
      if (cfg.apply === 'inventory') applyInventory(data);
      if (cfg.apply === 'products') scheduleProductsApply(data);
      if (cfg.apply === 'equipment') applyEquipment(data);
      if (cfg.apply === 'remaining') applyRemaining(data);
    } catch (e) {
      console.warn('[ASA10] apply', name, e);
    }
    try { window.dispatchEvent(new CustomEvent(cfg.event, { detail: data })); } catch (e) {}
    try { window.dispatchEvent(new Event('asa-data-updated')); } catch (e) {}
  }

  function loadOne(name, cfg, attempt) {
    attempt = attempt || 0;
    var ms = cfg.large ? 90000 : 45000;
    return raceOk(urlsFor(cfg.file), ms).then(function (res) {
      var data = tryParse(res.text);
      if (!data || typeof data !== 'object') throw new Error('bad json');
      applyData(name, data, cfg, res.url);
      return data;
    }).catch(function (err) {
      if (attempt < 10) {
        return new Promise(function (resolve) {
          setTimeout(function () { resolve(loadOne(name, cfg, attempt + 1)); }, Math.min(400 * Math.pow(1.4, attempt), 8000));
        });
      }
      console.warn('[ASA10] FAIL', name, err && err.message);
      window.ASA7.loaded[name] = false;
      return null;
    });
  }

  function clearStaleLS() {
    try {
      localStorage.removeItem('trk_customers_v1');
      // equipment may be rebuilt from JSON
      // do not wipe theme etc.
      console.log('[ASA10] cleared trk_customers_v1 for fresh apply');
    } catch (e) {}
  }

  function loadAll() {
    clearStaleLS();
    // refresh REPOS if boot locked later
    if (window.ASA_REPOS_LOCKED && window.ASA_REPOS_LOCKED.length) {
      REPOS = window.ASA_REPOS_LOCKED.slice();
    }
    return Promise.all(Object.keys(FILES).map(function (n) { return loadOne(n, FILES[n]); })).then(function (results) {
      window.ASA7.ready = results.every(Boolean);
      console.log('[ASA10] load done', window.ASA7.loaded, window.ASA7.source);
      setTimeout(function () {
        try { if (typeof renderTracking === 'function') renderTracking(); } catch (e) {}
        try { if (typeof updateTrackingStats === 'function') updateTrackingStats(); } catch (e) {}
        try { window.dispatchEvent(new Event('asa-strong-sync-done')); } catch (e) {}
      }, 1200);
    });
  }

  window.ASA_RELOAD_FROM_HUB = function () {
    applyAttempts = 0;
    clearStaleLS();
    if (window.ASA_REPOS_LOCKED && window.ASA_REPOS_LOCKED.length) REPOS = window.ASA_REPOS_LOCKED.slice();
    return Promise.all(Object.keys(FILES).map(function (n) { return loadOne(n, FILES[n]); }));
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', loadAll);
  else loadAll();
})();
