/* ASA Unified JSON Loader v11
 * - لود واقعی ۷ فایل (نه استاب)
 * - کش‌باست با timestamp + version فایل
 * - اعمال کامل meta روی window
 * - اعتبارسنجی JSON قبل از apply
 * - retry + fallback .gz
 * - پاک‌سازی LS رهگیری برای دیدن تغییرات
 */
(function () {
  'use strict';
  if (window.__ASA_JSON_LOADER_V12__) return;
  window.__ASA_JSON_LOADER_V12__ = 1;
  window.__ASA_JSON_LOADER_V11__ = 1;
  // سازگاری با فلگ‌های قدیمی تا استاب‌ها و کد قدیمی قفل نشوند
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
    inventoryMeta: { file: 'inventory-meta.json', large: false, event: 'asa-inventory-meta-updated', apply: 'inventoryMeta' },
    products:      { file: 'products.json',      large: true,  event: 'asa-products-updated',       apply: 'products' },
    productsMeta:  { file: 'products-meta.json',  large: false, event: 'asa-products-meta-updated',  apply: 'productsMeta' },
    equipment:     { file: 'equipment.json',     large: true,  event: 'asa-equipment-updated',      apply: 'equipment' },
    equipmentMeta: { file: 'equipment-meta.json', large: false, event: 'asa-equipment-meta-updated', apply: 'equipmentMeta' },
    remaining:     { file: 'app-remaining.json', large: true,  event: 'asa-remaining-updated',      apply: 'remaining' }
  };

  window.ASA7 = window.ASA7 || { data: {}, ready: false, loaded: {}, source: {}, version: 'v12', errors: {} };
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
    // cache-bust: always unique; version added later if known
    var bust = '_asa=' + Date.now() + '&loader=v12';
    var u = url + (url.indexOf('?') > -1 ? '&' : '?') + bust;
    return fetch(u, { cache: 'no-store', credentials: 'omit', signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        if (timer) clearTimeout(timer);
        if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url);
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
    // gzip sibling of first url
    try {
      var base = urls[0].split('?')[0];
      var url = base + '.gz?_asa=' + Date.now() + '&loader=v12';
      var r = await fetch(url, { cache: 'no-store' });
      if (!r.ok) throw last || new Error('gzip HTTP ' + r.status);
      var bytes = new Uint8Array(await r.arrayBuffer());
      if (bytes[0] === 31 && bytes[1] === 139) {
        if (!window.pako || !window.pako.inflate) throw new Error('pako missing for gzip');
        return { url: url, text: window.pako.inflate(bytes, { to: 'string' }) };
      }
      return { url: url, text: new TextDecoder().decode(bytes) };
    } catch (e2) {
      throw last || e2;
    }
  }

  function tryParse(text, fileHint) {
    text = stripBOM(String(text || '')).trim();
    if (!text) throw new Error('empty body ' + (fileHint || ''));
    if (text.charAt(0) !== '{' && text.charAt(0) !== '[') {
      // maybe wrapped base64
      try {
        var wrap = JSON.parse(text);
        if (wrap && typeof wrap === 'object') {
          var b64 = wrap.data || wrap.payload || wrap.zlib || wrap.stageA;
          if (typeof b64 === 'string' && b64.length > 32) return inflateB64(b64);
          return wrap;
        }
      } catch (e) {}
      throw new Error('not JSON object/array ' + (fileHint || '') + ' head=' + text.slice(0, 40));
    }
    try {
      return JSON.parse(text);
    } catch (e) {
      // find approximate cut position for diagnostics
      var msg = (e && e.message) || String(e);
      throw new Error('JSON.parse fail ' + (fileHint || '') + ': ' + msg + ' len=' + text.length);
    }
  }

  function inflateB64(b64) {
    if (typeof pako === 'undefined' || !pako.inflate) throw new Error('pako missing');
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(stripBOM(pako.inflate(bytes, { to: 'string' })));
  }

  function validateData(name, data) {
    if (!data || typeof data !== 'object') throw new Error(name + ' not object');
    if (name === 'inventory' || name === 'products' || name === 'equipment') {
      if (!Array.isArray(data.items)) throw new Error(name + ' missing items[]');
      if (data.items.length === 0) console.warn('[ASA12] warning', name, 'items empty');
      // soft check totalItems
      if (typeof data.totalItems === 'number' && data.totalItems !== data.items.length) {
        console.warn('[ASA12]', name, 'totalItems', data.totalItems, '!= items.length', data.items.length, '→ correcting');
        data.totalItems = data.items.length;
      }
    }
    if (name === 'inventoryMeta' || name === 'productsMeta' || name === 'equipmentMeta') {
      if (!data.version && !data.columns && !data.filters) {
        console.warn('[ASA12] meta looks sparse', name, Object.keys(data));
      }
    }
    return true;
  }

  // serial normalize series-3 both orders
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

  function applyInventoryMeta(data) {
    window.ASA_INVENTORY_META = data;
    window.__ASA_INVENTORY_META = data;
    // UI legacy
    try {
      window.__ASA_INV_META = {
        version: data.version || '',
        updatedAt: data.updatedAt || '',
        total: (window.ASA_INVENTORY && window.ASA_INVENTORY.items && window.ASA_INVENTORY.items.length) || 0,
        appliedAt: new Date().toISOString(),
        source: 'loader-v11',
        columns: data.columns,
        groups: data.groups,
        groupFamilies: data.groupFamilies,
        filters: data.filters
      };
    } catch (e) {}
    console.log('[ASA12] inventory-meta applied', data.version, 'groups', (data.groups || []).length, 'families', Object.keys(data.groupFamilies || {}).length);
  }

  function applyProductsMeta(data) {
    window.ASA_PRODUCTS_META = data;
    window.__ASA_PRODUCTS_META = data;
    console.log('[ASA12] products-meta applied', data.version);
  }

  function applyEquipmentMeta(data) {
    window.ASA_EQUIPMENT_META = data;
    window.__ASA_EQUIPMENT_META = data;
    console.log('[ASA12] equipment-meta applied', data.version);
  }

  function applyInventory(data) {
    window.ASA_INVENTORY = data;
    if (data.items) {
      window.ITEMS = data.items;
      window.__ASA_EMBEDDED_DATA = data.items;
    }
    try {
      window.__ASA_INV_META = Object.assign({}, window.__ASA_INV_META || {}, {
        version: data.version || '',
        updatedAt: data.updatedAt || '',
        total: (data.items || []).length,
        appliedAt: new Date().toISOString(),
        source: 'loader-v11'
      });
    } catch (e) {}
    try { if (typeof refreshUI === 'function') refreshUI(); } catch (e) {}
  }

  function applyEquipment(data) {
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
    data.items.forEach(function (it) {
      if (it && it.serial) it.serial = normalizeSerial(it.serial);
    });
    window.ASA_PRODUCTS = data;
    window.__ASA_REMOTE_PRODUCTS = data;

    var custs = getCusts();
    if (!custs) {
      console.log('[ASA12] TRACKING not ready — defer products apply');
      return false;
    }

    try {
      if (typeof applyProducts === 'function') applyProducts(data, true);
      else if (typeof window.applyProducts === 'function') window.applyProducts(data, true);
    } catch (e) {
      console.warn('[ASA12] applyProducts', e);
    }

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

    console.log('[ASA12] products applied', data.items.length, 'src=', window.ASA7.source.products || '');
    return true;
  }

  function scheduleProductsApply(data) {
    pendingProducts = data;
    function tryApply() {
      applyAttempts++;
      var ok = applyProductsFromHub(pendingProducts);
      if (!ok && applyAttempts < 30) setTimeout(tryApply, 800);
      else if (ok) {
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
    delete window.ASA7.errors[name];
    try {
      if (cfg.apply === 'inventory') applyInventory(data);
      if (cfg.apply === 'inventoryMeta') applyInventoryMeta(data);
      if (cfg.apply === 'products') scheduleProductsApply(data);
      if (cfg.apply === 'productsMeta') applyProductsMeta(data);
      if (cfg.apply === 'equipment') applyEquipment(data);
      if (cfg.apply === 'equipmentMeta') applyEquipmentMeta(data);
      if (cfg.apply === 'remaining') applyRemaining(data);
    } catch (e) {
      console.warn('[ASA12] apply error', name, e);
      window.ASA7.errors[name] = String(e && e.message || e);
    }
    try { window.dispatchEvent(new CustomEvent(cfg.event, { detail: data })); } catch (e) {}
    try { window.dispatchEvent(new Event('asa-data-updated')); } catch (e) {}
  }

  function loadOne(name, cfg, attempt) {
    attempt = attempt || 0;
    var ms = cfg.large ? 90000 : 30000;
    return raceOk(urlsFor(cfg.file), ms).then(function (res) {
      var data = tryParse(res.text, cfg.file);
      validateData(name, data);
      // if version present, log it (bust already unique)
      if (data.version) console.log('[ASA12] loaded', name, 'version=', data.version, 'from', res.url.split('?')[0]);
      applyData(name, data, cfg, res.url);
      return data;
    }).catch(function (err) {
      console.warn('[ASA12] FAIL', name, 'attempt', attempt, err && err.message);
      window.ASA7.errors[name] = String(err && err.message || err);
      if (attempt < 8) {
        return new Promise(function (resolve) {
          setTimeout(function () { resolve(loadOne(name, cfg, attempt + 1)); }, Math.min(500 * Math.pow(1.5, attempt), 8000));
        });
      }
      window.ASA7.loaded[name] = false;
      return null;
    });
  }

  function clearStaleLS() {
    try {
      localStorage.removeItem('trk_customers_v1');
      console.log('[ASA12] cleared trk_customers_v1');
    } catch (e) {}
  }

  function loadAll() {
    clearStaleLS();
    if (window.ASA_REPOS_LOCKED && window.ASA_REPOS_LOCKED.length) REPOS = window.ASA_REPOS_LOCKED.slice();
    console.log('[ASA12] start load REPOS=', REPOS);
    return Promise.all(Object.keys(FILES).map(function (n) { return loadOne(n, FILES[n]); })).then(function (results) {
      window.ASA7.ready = results.filter(Boolean).length >= 3; // at least core data
      console.log('[ASA12] done loaded=', window.ASA7.loaded, 'errors=', window.ASA7.errors, 'sources=', window.ASA7.source);
      setTimeout(function () {
        try { if (typeof renderTracking === 'function') renderTracking(); } catch (e) {}
        try { if (typeof updateTrackingStats === 'function') updateTrackingStats(); } catch (e) {}
        try { if (typeof refreshUI === 'function') refreshUI(); } catch (e) {}
        try { window.dispatchEvent(new Event('asa-strong-sync-done')); } catch (e) {}
      }, 1000);
    });
  }

  window.ASA_RELOAD_FROM_HUB = function () {
    applyAttempts = 0;
    clearStaleLS();
    if (window.ASA_REPOS_LOCKED && window.ASA_REPOS_LOCKED.length) REPOS = window.ASA_REPOS_LOCKED.slice();
    return Promise.all(Object.keys(FILES).map(function (n) { return loadOne(n, FILES[n]); }));
  };

  // diagnostic helper
  window.ASA_LOADER_STATUS = function () {
    return JSON.parse(JSON.stringify({
      version: 'v12',
      loaded: window.ASA7.loaded,
      source: window.ASA7.source,
      errors: window.ASA7.errors,
      ready: window.ASA7.ready,
      productsCount: (window.ASA_PRODUCTS && window.ASA_PRODUCTS.items && window.ASA_PRODUCTS.items.length) || 0,
      inventoryCount: (window.ASA_INVENTORY && window.ASA_INVENTORY.items && window.ASA_INVENTORY.items.length) || 0,
      hasInvMeta: !!window.ASA_INVENTORY_META,
      hasProdMeta: !!window.ASA_PRODUCTS_META
    }));
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', loadAll);
  else loadAll();
})();
