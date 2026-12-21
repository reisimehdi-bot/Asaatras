/* ASA 7-JSON Strong Loader v6
 * - فقط reisimehdi-bot/Asaatras
 * - خواندن JSON معمولی + Stage-A فشرده (base64/zlib via pako)
 * - بدون merge مخرب products روی کل جدول
 * - بدون polling پرش‌دار
 */
(function () {
  'use strict';
  if (window.__ASA_7JSON_LOADER__) return;
  window.__ASA_7JSON_LOADER__ = 1;

  var REPOS = (window.ASA_REPOS_LOCKED && window.ASA_REPOS_LOCKED.length)
    ? window.ASA_REPOS_LOCKED.slice()
    : [
        './',
        'https://cdn.jsdelivr.net/gh/reisimehdi-bot/Asaatras@main/',
        'https://raw.githubusercontent.com/reisimehdi-bot/Asaatras/main/'
      ];
  // حذف هر منبع غیرمجاز
  REPOS = REPOS.filter(function (u) {
    return !/reisimehdidw-2/i.test(u);
  });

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
  var logicBooted = false;

  function stripBOM(t) {
    return (t && t.charCodeAt(0) === 0xFEFF) ? t.slice(1) : t;
  }

  function urlsFor(name) {
    var out = [];
    REPOS.forEach(function (b) {
      if (!b) return;
      if (b === './') {
        out.push('./' + name);
        try { out.push('./' + encodeURIComponent(name)); } catch (e) {}
      } else {
        var base = b.endsWith('/') ? b : b + '/';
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
        timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, ms || 50000);
      }
    } catch (e) {}
    var isFile = (typeof location !== 'undefined' && location.protocol === 'file:');
    var u = isFile ? url : url + (url.indexOf('?') > -1 ? '&' : '?') + '_t=' + Date.now();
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

  /** تشخیص و باز کردن Stage-A / zlib+base64 */
  function tryInflateStage(text) {
    text = stripBOM(String(text || '')).trim();
    if (!text) throw new Error('empty');

    // JSON معمولی
    if (text.charAt(0) === '{' || text.charAt(0) === '[') {
      return JSON.parse(text);
    }

    // wrapper: {"stage":"A","data":"base64..."} or {compressed:true,payload:...}
    try {
      var wrap = JSON.parse(text);
      if (wrap && typeof wrap === 'object') {
        var b64 = wrap.data || wrap.payload || wrap.zlib || wrap.stageA || wrap.content;
        if (typeof b64 === 'string' && b64.length > 32) {
          return inflateB64(b64);
        }
        if (wrap.items || wrap.version || wrap.data) return wrap;
      }
    } catch (e) {}

    // raw base64 zlib
    if (/^[A-Za-z0-9+/=\s]+$/.test(text) && text.length > 64) {
      return inflateB64(text.replace(/\s+/g, ''));
    }

    throw new Error('unrecognized format');
  }

  function inflateB64(b64) {
    if (typeof pako === 'undefined' || !pako.inflate) {
      throw new Error('pako missing for compressed data');
    }
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    var out = pako.inflate(bytes, { to: 'string' });
    return JSON.parse(stripBOM(out));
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

  function bootLogic() {
    if (logicBooted) return;
    logicBooted = true;
    setTimeout(function () {
      try { if (typeof window.ASA_APPLY_SUPPORT_LOGIC === 'function') window.ASA_APPLY_SUPPORT_LOGIC(); } catch (e) {}
      try { if (typeof window.ASA_APPLY_SHIP_PATCH === 'function') window.ASA_APPLY_SHIP_PATCH(); } catch (e) {}
    }, 1800);
  }

  function applyData(name, data, cfg) {
    window.ASA7.data[name] = data;
    window.ASA7.loaded[name] = true;
    try {
      if (name === 'inventory' && data && data.items) {
        window.ITEMS = data.items;
        window.ASA_INVENTORY = data;
        window.__ASA_EMBEDDED_DATA = data.items;
      }
      if (name === 'products') {
        // فقط نگه داشتن — merge کامل روی TRACKING نمی‌کنیم
        window.ASA_PRODUCTS = data;
        window.__ASA_REMOTE_PRODUCTS = data;
        bootLogic();
      }
      if (name === 'equipment') {
        window.ASA_EQUIPMENT = data;
        try { localStorage.setItem('rsfl_equipment_inventory_v2', JSON.stringify(data.items || data)); } catch (e) {}
      }
      if (name === 'remaining' && data && data.data && data.data.costs) {
        window.ASA_COSTS = data.data.costs;
        try { localStorage.setItem('asa_remote_costs_v1', JSON.stringify(data.data.costs)); } catch (e) {}
      }
    } catch (e) {}
    try { window.dispatchEvent(new CustomEvent(cfg.event, { detail: data })); } catch (e) {}
  }

  function loadOne(name, cfg, attempt) {
    attempt = attempt || 0;
    var ms = cfg.large ? 80000 : 45000;
    return raceOk(urlsFor(cfg.file), ms).then(function (res) {
      var data = tryInflateStage(res.text);
      if (!data || typeof data !== 'object') throw new Error('bad structure');
      applyData(name, data, cfg);
      console.log('[ASA7] loaded', name, 'from', res.url);
      return data;
    }).catch(function (err) {
      if (attempt < 10) {
        return new Promise(function (resolve) {
          setTimeout(function () {
            resolve(loadOne(name, cfg, attempt + 1));
          }, Math.min(500 * Math.pow(1.35, attempt), 8000));
        });
      }
      console.warn('[ASA7] FAIL', name, err);
      window.ASA7.loaded[name] = false;
      return null;
    });
  }

  function loadAll() {
    var chain = Promise.resolve();
    // منطق‌ها
    ['asa-support-logic.js', 'asa-ship-safe.js'].forEach(function (f) {
      chain = chain.then(function () {
        return loadScriptOnce('./' + f).then(function () {
          return loadScriptOnce(REPOS[1] ? (REPOS[1].endsWith('/') ? REPOS[1] : REPOS[1] + '/') + f : './' + f);
        });
      });
    });
    return chain.then(function () {
      return Promise.all(Object.keys(FILES).map(function (n) { return loadOne(n, FILES[n]); }));
    }).then(function () {
      window.ASA7.ready = true;
      try { window.dispatchEvent(new CustomEvent('asa7-ready', { detail: window.ASA7.data })); } catch (e) {}
      console.log('[ASA7] ready v6 strong', window.ASA7.loaded);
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
