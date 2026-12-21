/* ASA 7-JSON Loader v8 — صبر تا TRACKING آماده شود، بعد چندبار اعمال از هاب */
(function () {
  'use strict';
  if (window.__ASA_7JSON_LOADER_V8__) return;
  window.__ASA_7JSON_LOADER_V8__ = 1;
  window.__ASA_7JSON_LOADER_V7__ = 1;
  window.__ASA_7JSON_LOADER__ = 1;

  var REPOS = [
    './',
    'https://cdn.jsdelivr.net/gh/reisimehdi-bot/Asaatras@main/',
    'https://raw.githubusercontent.com/reisimehdi-bot/Asaatras/main/'
  ].filter(function (u) { return !/reisimehdidw-2/i.test(u); });

  var FILES = {
    inventory: { file: 'inventory.json', large: true, event: 'asa-inventory-updated', apply: 'inventory' },
    inventoryMeta: { file: 'inventory-meta.json', event: 'asa-inventory-meta-updated' },
    products: { file: 'products.json', large: true, event: 'asa-products-updated', apply: 'products' },
    productsMeta: { file: 'products-meta.json', event: 'asa-products-meta-updated' },
    equipment: { file: 'equipment.json', large: true, event: 'asa-equipment-updated', apply: 'equipment' },
    equipmentMeta: { file: 'equipment-meta.json', event: 'asa-equipment-meta-updated' },
    remaining: { file: 'app-remaining.json', large: true, event: 'asa-remaining-updated', apply: 'remaining' }
  };

  window.ASA7 = window.ASA7 || { data: {}, ready: false, loaded: {}, source: {}, version: 'v8' };
  var pendingProducts = null;
  var applyAttempts = 0;

  function stripBOM(t) { return (t && t.charCodeAt(0) === 0xFEFF) ? t.slice(1) : t; }

  function urlsFor(name) {
    var out = [];
    REPOS.forEach(function (b) {
      if (b === './') {
        out.push('./' + name);
        try { out.push('./' + encodeURIComponent(name)); } catch (e) {}
      } else {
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
    var bust = '_asa=' + Date.now() + '&v=8';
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
          errs.push(u + ': ' + (e && e.message || e));
          if (--left <= 0 && !done) reject(new Error(errs.join(' | ') || 'fail'));
        });
      });
    });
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

  function getCusts() {
    var c = null;
    try {
      if (typeof TRACKING_CUSTOMERS !== 'undefined' && Array.isArray(TRACKING_CUSTOMERS) && TRACKING_CUSTOMERS.length)
        c = TRACKING_CUSTOMERS;
    } catch (e) {}
    if (!c || !c.length) {
      try { c = window.__ASA_TRACKING_CUSTOMERS; } catch (e) {}
    }
    return (c && Array.isArray(c) && c.length) ? c : null;
  }

  function hasSerial(serial) {
    var custs = getCusts();
    if (!custs) return false;
    serial = String(serial || '').trim();
    for (var i = 0; i < custs.length; i++) {
      var ps = custs[i].products || [];
      for (var j = 0; j < ps.length; j++) {
        if (String((ps[j] && ps[j].serial) || '').trim() === serial) return true;
      }
    }
    return false;
  }

  function applyProductsFromHub(data) {
    if (!data || !Array.isArray(data.items)) return false;
    window.ASA_PRODUCTS = data;
    window.__ASA_REMOTE_PRODUCTS = data;

    var custs = getCusts();
    if (!custs) {
      console.log('[ASA7] TRACKING not ready yet — defer apply');
      return false;
    }

    try {
      if (typeof applyProducts === 'function') applyProducts(data, true);
      else if (typeof window.applyProducts === 'function') window.applyProducts(data, true);
    } catch (e) {
      console.warn('[ASA7] applyProducts', e);
    }

    // اطمینان از وجود سریال امانی حتی اگر applyProducts جا انداخت
    try {
      var amani = null;
      data.items.forEach(function (it) {
        if (it && String(it.serial || '').trim() === 'RS-FL3100H-003-UI-0010') amani = it;
      });
      if (amani && !hasSerial(amani.serial)) {
        var name = String(amani.customer || 'فاز 14 سایت 2 کنگان');
        var target = null;
        for (var i = 0; i < custs.length; i++) {
          if (String(custs[i].name || '') === name) { target = custs[i]; break; }
        }
        if (!target) {
          target = { id: 'amani' + Date.now(), name: name, products: [] };
          custs.push(target);
        }
        var row = {
          serial: amani.serial,
          customer: name,
          dest: amani.dest || '',
          sendDate: amani.sendDate || '1405/09/25',
          svc: amani.svc || 'ارسال امانی — نصب جهت تست',
          svcLabel: amani.svcLabel || 'ارسال امانی — نصب جهت تست',
          status: 'امانی',
          qty: 1,
          history: amani.history || []
        };
        target.products = target.products || [];
        target.products.push(row);
        try { TRACKING_CUSTOMERS = custs; } catch (e) {}
        try { window.__ASA_TRACKING_CUSTOMERS = custs; } catch (e) {}
        console.log('[ASA7] forced insert amani serial');
      }
    } catch (e) {
      console.warn('[ASA7] amani insert', e);
    }

    try { if (typeof window.ASA_APPLY_SUPPORT_LOGIC === 'function') window.ASA_APPLY_SUPPORT_LOGIC(); } catch (e) {}
    try { if (typeof window.ASA_APPLY_SHIP_PATCH === 'function') window.ASA_APPLY_SHIP_PATCH(); } catch (e) {}
    try { if (typeof __asaInvalidateTrackingSnapshot === 'function') __asaInvalidateTrackingSnapshot(); } catch (e) {}
    try { if (typeof renderTracking === 'function') renderTracking(); } catch (e) {}
    try { if (typeof updateTrackingStats === 'function') updateTrackingStats(); } catch (e) {}

    console.log('[ASA7] products applied from hub', data.items.length, 'amani?', hasSerial('RS-FL3100H-003-UI-0010'));
    return true;
  }

  function scheduleProductsApply(data) {
    pendingProducts = data;
    function tryApply() {
      applyAttempts++;
      var ok = applyProductsFromHub(pendingProducts);
      if (!ok && applyAttempts < 20) {
        setTimeout(tryApply, 1000);
      } else if (ok) {
        // یک‌بار دیگر بعد از ۳ ثانیه (اگر Stage-A دیرتر TRACKING را عوض کرد)
        setTimeout(function () {
          applyProductsFromHub(pendingProducts);
        }, 3000);
        setTimeout(function () {
          applyProductsFromHub(pendingProducts);
        }, 7000);
      }
    }
    tryApply();
  }

  function applyInventory(data) {
    if (!data) return;
    window.ASA_INVENTORY = data;
    if (data.items) {
      window.ITEMS = data.items;
      window.__ASA_EMBEDDED_DATA = data.items;
    }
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
      console.warn('[ASA7] apply', name, e);
    }
    try { window.dispatchEvent(new CustomEvent(cfg.event, { detail: data })); } catch (e) {}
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
      if (attempt < 12) {
        return new Promise(function (resolve) {
          setTimeout(function () { resolve(loadOne(name, cfg, attempt + 1)); }, Math.min(400 * Math.pow(1.4, attempt), 10000));
        });
      }
      console.warn('[ASA7] FAIL', name, err);
      window.ASA7.loaded[name] = false;
      return null;
    });
  }

  function loadAll() {
    var chain = Promise.resolve();
    ['asa-support-logic.js', 'asa-ship-safe.js'].forEach(function (f) {
      chain = chain.then(function () {
        return loadScriptOnce('./' + f).then(function () {
          return loadScriptOnce('https://cdn.jsdelivr.net/gh/reisimehdi-bot/Asaatras@main/' + f);
        });
      });
    });
    return chain.then(function () {
      return Promise.all(Object.keys(FILES).map(function (n) { return loadOne(n, FILES[n]); }));
    }).then(function () {
      window.ASA7.ready = true;
      console.log('[ASA7] READY v8', window.ASA7.loaded);
    });
  }

  window.ASA_RELOAD_FROM_HUB = function () {
    applyAttempts = 0;
    return Promise.all(Object.keys(FILES).map(function (n) { return loadOne(n, FILES[n]); }));
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', loadAll);
  else loadAll();
})();
