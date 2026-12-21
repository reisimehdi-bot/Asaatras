/* ASA 7-JSON Strong Loader v7 — هاب منبع حقیقت؛ تغییر روی هاب حتماً اعمال می‌شود */
(function () {
  'use strict';
  if (window.__ASA_7JSON_LOADER_V7__) return;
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

  window.ASA7 = window.ASA7 || { data: {}, ready: false, loaded: {}, source: {}, version: 'v7' };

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
    var bust = '_asa=' + Date.now() + '&v=7';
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

  /** اعمال واقعی دادهٔ هاب روی جدول محصولات */
  function applyProductsFromHub(data) {
    if (!data || !Array.isArray(data.items)) return;
    window.ASA_PRODUCTS = data;
    window.__ASA_REMOTE_PRODUCTS = data;

    // 1) اگر applyProducts وجود دارد — با mode patch/true اعمال کن
    try {
      if (typeof applyProducts === 'function') {
        applyProducts(data, true);
      } else if (typeof window.applyProducts === 'function') {
        window.applyProducts(data, true);
      }
    } catch (e) {
      console.warn('[ASA7] applyProducts error', e);
    }

    // 2) همگام‌سازی فیلدهای کلیدی روی TRACKING_CUSTOMERS (حتی اگر applyProducts ناقص باشد)
    try {
      var custs = (typeof TRACKING_CUSTOMERS !== 'undefined' && Array.isArray(TRACKING_CUSTOMERS))
        ? TRACKING_CUSTOMERS : (window.__ASA_TRACKING_CUSTOMERS || []);
      if (custs && custs.length) {
        var bySerial = {};
        data.items.forEach(function (it) {
          if (it && it.serial) bySerial[String(it.serial).trim()] = it;
        });
        custs.forEach(function (c) {
          (c.products || []).forEach(function (p) {
            if (!p || !p.serial) return;
            var it = bySerial[String(p.serial).trim()];
            if (!it) return;
            // فیلدهایی که از هاب می‌آیند
            ['sendDate', 'svcLabel', 'svc', 'dest', 'customer', 'status', 'requestNo', 'partNo',
              'supportReceived', 'atCompanyForSupport', 'sold', 'history', 'note'].forEach(function (f) {
              if (it[f] !== undefined && it[f] !== null && it[f] !== '') p[f] = it[f];
            });
            // اگر هاب sendDate نداشت، حذف کن
            if (!it.sendDate && !it.send_date) {
              try { delete p.sendDate; } catch (e) { p.sendDate = ''; }
            }
          });
        });
        try { TRACKING_CUSTOMERS = custs; } catch (e) {}
        try { window.__ASA_TRACKING_CUSTOMERS = custs; } catch (e) {}
      }
    } catch (e) {
      console.warn('[ASA7] tracking sync', e);
    }

    // 3) منطق پشتیبانی + امانی
    try { if (typeof window.ASA_APPLY_SUPPORT_LOGIC === 'function') window.ASA_APPLY_SUPPORT_LOGIC(); } catch (e) {}
    try { if (typeof window.ASA_APPLY_SHIP_PATCH === 'function') window.ASA_APPLY_SHIP_PATCH(); } catch (e) {}

    // 4) رندر
    try { if (typeof __asaInvalidateTrackingSnapshot === 'function') __asaInvalidateTrackingSnapshot(); } catch (e) {}
    try { if (typeof renderTracking === 'function') renderTracking(); } catch (e) {}
    try { if (typeof updateTrackingStats === 'function') updateTrackingStats(); } catch (e) {}

    console.log('[ASA7] products FROM HUB applied', data.items.length, data.version || '');
  }

  function applyInventory(data) {
    if (!data) return;
    window.ASA_INVENTORY = data;
    if (data.items) {
      window.ITEMS = data.items;
      window.__ASA_EMBEDDED_DATA = data.items;
    }
    try {
      if (typeof applyInventoryData === 'function') applyInventoryData(data);
    } catch (e) {}
    try { window.dispatchEvent(new CustomEvent('inventory-updated', { detail: data })); } catch (e) {}
  }

  function applyEquipment(data) {
    if (!data) return;
    window.ASA_EQUIPMENT = data;
    try {
      localStorage.setItem('rsfl_equipment_inventory_v2', JSON.stringify(data.items || data));
    } catch (e) {}
    try {
      if (typeof applyEquipmentData === 'function') applyEquipmentData(data);
    } catch (e) {}
  }

  function applyRemaining(data) {
    if (!data) return;
    if (data.data && data.data.costs) {
      window.ASA_COSTS = data.data.costs;
      try { localStorage.setItem('asa_remote_costs_v1', JSON.stringify(data.data.costs)); } catch (e) {}
    }
  }

  function applyData(name, data, cfg, fromUrl) {
    window.ASA7.data[name] = data;
    window.ASA7.loaded[name] = true;
    window.ASA7.source[name] = fromUrl || '';
    try {
      if (cfg.apply === 'inventory') applyInventory(data);
      if (cfg.apply === 'products') applyProductsFromHub(data);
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
          setTimeout(function () {
            resolve(loadOne(name, cfg, attempt + 1));
          }, Math.min(400 * Math.pow(1.4, attempt), 10000));
        });
      }
      console.warn('[ASA7] FAIL after retries', name, err);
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
      try { window.dispatchEvent(new CustomEvent('asa7-ready', { detail: window.ASA7.data })); } catch (e) {}
      console.log('[ASA7] READY v7 — Hub is source', window.ASA7.loaded, window.ASA7.source);
    });
  }

  // API دستی: بعد از تغییر هاب از کنسول صدا بزنید
  window.ASA_RELOAD_FROM_HUB = function () {
    console.log('[ASA7] manual reload from hub...');
    return Promise.all(Object.keys(FILES).map(function (n) { return loadOne(n, FILES[n]); }));
  };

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
