/* ASA 7-JSON Unified Loader v1 — قدرتمند
   فقط ۷ فایل JSON می‌خواند:
     1. inventory.json
     2. inventory-meta.json
     3. products.json
     4. products-meta.json
     5. equipment.json
     6. equipment-meta.json
     7. app-remaining.json
   race محلی + ریموت، retry، timeout، last-good، همگام‌سازی هزینه↔انبار
*/
(function () {
  'use strict';
  if (window.__ASA_7JSON_LOADER__) return;
  window.__ASA_7JSON_LOADER__ = 1;

  var REPOS = [
    'https://cdn.jsdelivr.net/gh/reisimehdi-bot/Asaatras@main/',
    'https://raw.githubusercontent.com/reisimehdi-bot/Asaatras/main/',
    'https://raw.githack.com/reisimehdi-bot/Asaatras/main/',
    'https://cdn.jsdelivr.net/gh/reisimehdidw-2/Asaatras@main/',
    'https://raw.githubusercontent.com/reisimehdidw-2/Asaatras/main/'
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

  var MAX_RETRY = 16;
  var TIMEOUT_MS = 45000;
  var LARGE_TIMEOUT_MS = 75000;
  var POLL_MS = 50000;
  var FP_KEY = 'asa7_fp_v1';
  var LG_PREFIX = 'asa7_lastgood_';

  window.ASA7 = window.ASA7 || {};
  window.ASA7.data = window.ASA7.data || {};
  window.ASA7.ready = false;
  window.ASA7.loaded = {};

  function stripBOM(t) {
    return (t && t.charCodeAt(0) === 0xFEFF) ? t.slice(1) : t;
  }

  function localUrls(name) {
    return ['./' + name, './' + encodeURIComponent(name)];
  }

  function remoteUrls(name) {
    var out = [];
    REPOS.forEach(function (base) {
      out.push(base + name);
      out.push(base + encodeURIComponent(name));
    });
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

  function raceOk(urls, timeout) {
    return new Promise(function (resolve, reject) {
      var pending = urls.length, errs = [];
      if (!pending) return reject(new Error('empty urls'));
      var settled = false;
      urls.forEach(function (u) {
        fetchText(u, timeout).then(function (t) {
          if (settled) return;
          settled = true;
          resolve({ url: u, text: t });
        }, function (e) {
          errs.push(String(e && e.message || e));
          if (--pending <= 0 && !settled) reject(new Error(errs[0] || 'all failed'));
        });
      });
    });
  }

  function parseJSON(text) {
    var t = stripBOM(text);
    return JSON.parse(t);
  }

  function saveLastGood(name, data) {
    try {
      var s = JSON.stringify(data);
      if (s.length > 1800000) return;
      localStorage.setItem(LG_PREFIX + name, JSON.stringify({ t: Date.now(), d: data }));
    } catch (e) {}
  }

  function loadLastGood(name) {
    try {
      var j = JSON.parse(localStorage.getItem(LG_PREFIX + name) || 'null');
      return j && j.d ? j.d : null;
    } catch (e) { return null; }
  }

  function validate(name, data) {
    if (data == null || typeof data !== 'object') return false;
    if (Array.isArray(data.items)) return true;
    if (data.columns || data.branches || data.groups || data.buttons) return true;
    if (data.data && typeof data.data === 'object') return true;
    if (data.version) return true;
    return Object.keys(data).length > 0;
  }

  function applyData(name, data, cfg) {
    window.ASA7.data[name] = data;
    window.ASA7.loaded[name] = true;
    try {
      localStorage.setItem(cfg.key, JSON.stringify({ t: Date.now(), version: data.version || '' }));
    } catch (e) {}
    saveLastGood(name, data);

    // Bridge to legacy globals expected by index.html
    try {
      if (name === 'inventory' && data.items) {
        window.ITEMS = data.items;
        window.__ASA_EMBEDDED_DATA = data.items;
        window.ASA_INVENTORY = data;
        if (typeof window.applyInventoryData === 'function') window.applyInventoryData(data);
      }
      if (name === 'products') {
        window.ASA_PRODUCTS = data;
        if (typeof window.applyProductsData === 'function') window.applyProductsData(data);
      }
      if (name === 'equipment') {
        window.ASA_EQUIPMENT = data;
        try { localStorage.setItem('rsfl_equipment_inventory_v2', JSON.stringify(data.items || data)); } catch (e) {}
        if (typeof window.applyEquipmentData === 'function') window.applyEquipmentData(data);
      }
      if (name === 'inventoryMeta') {
        window.ASA_INVENTORY_META = data;
        if (typeof window.applyInventoryMeta === 'function') window.applyInventoryMeta(data);
      }
      if (name === 'productsMeta') {
        window.ASA_PRODUCTS_META = data;
      }
      if (name === 'equipmentMeta') {
        window.ASA_EQUIPMENT_META = data;
      }
      if (name === 'remaining') {
        window.ASA_REMAINING = data;
        // Expand nested data for legacy keys
        var d = data.data || {};
        if (d.costs) {
          window.ASA_COSTS = d.costs;
          try { localStorage.setItem('asa_remote_costs_v1', JSON.stringify(d.costs)); } catch (e) {}
        }
        if (d.passports) {
          try { localStorage.setItem('rsfl_equipment_passport_v1', JSON.stringify(d.passports)); } catch (e) {}
        }
        if (d.branchTransfers) {
          try { localStorage.setItem('asa_remote_branch_transfers_v1', JSON.stringify(d.branchTransfers)); } catch (e) {}
        }
        if (d.consignmentSends) {
          try { localStorage.setItem('asa_remote_consignment_sends_v1', JSON.stringify(d.consignmentSends)); } catch (e) {}
        }
        if (d.productDispatch) {
          try { localStorage.setItem('asa_remote_product_dispatch_v1', JSON.stringify(d.productDispatch)); } catch (e) {}
        }
        if (d.productReturns) {
          try { localStorage.setItem('asa_remote_product_returns_v1', JSON.stringify(d.productReturns)); } catch (e) {}
        }
        if (d.equipmentTransfers) {
          try { localStorage.setItem('asa_remote_equipment_transfers_v1', JSON.stringify(d.equipmentTransfers)); } catch (e) {}
        }
        if (d.productHistoryMedia) window.ASA_PRODUCT_HISTORY_MEDIA = d.productHistoryMedia;
        if (d.productTypes) window.ASA_PRODUCT_TYPES = d.productTypes;
        if (d.equipmentTemplates) window.ASA_EQUIPMENT_TEMPLATES = d.equipmentTemplates;
        if (d.bomFlame) window.ASA_BOM_FLAME = d.bomFlame;
        if (d.bomTorch) window.ASA_BOM_TORCH = d.bomTorch;
      }
    } catch (e) {}

    try {
      window.dispatchEvent(new CustomEvent(cfg.event, { detail: data }));
      window.dispatchEvent(new CustomEvent('asa7-data-updated', { detail: { name: name, data: data } }));
    } catch (e) {}
  }

  /* همگام‌سازی تب هزینه با انبار */
  function syncCostsWithInventory() {
    var inv = window.ASA7.data.inventory;
    var rem = window.ASA7.data.remaining;
    if (!inv || !inv.items || !rem) return;

    var syncCfg = rem.costInventorySync || {};
    if (syncCfg.enabled === false) return;

    var costsData = (rem.data && rem.data.costs) ? rem.data.costs : { items: [] };
    if (!costsData.items) costsData.items = [];

    var byCode = {};
    costsData.items.forEach(function (c) {
      if (c && c.code) byCode[c.code] = c;
    });

    var changed = false;
    inv.items.forEach(function (item) {
      if (!item || !item.code) return;
      var existing = byCode[item.code];
      var value = (Number(item.price) || 0) * (Number(item.stock) || 0);
      if (existing) {
        if (existing.price !== item.price || existing.stock !== item.stock || existing.value !== value) {
          existing.price = item.price;
          existing.stock = item.stock;
          existing.value = value;
          existing.title = item.title || item.faName;
          existing.group = item.group;
          existing.updatedFromInventory = true;
          changed = true;
        }
      }
      // فقط اگر قبلاً در costs بود به‌روز می‌شود؛ ردیف جدید خودکار اضافه نمی‌شود
      // مگر اینکه کاربر بخواهد همه را بسازد:
    });

    if (changed) {
      rem.data.costs = costsData;
      window.ASA_COSTS = costsData;
      try { localStorage.setItem('asa_remote_costs_v1', JSON.stringify(costsData)); } catch (e) {}
      try {
        window.dispatchEvent(new CustomEvent('asa-costs-updated', { detail: costsData }));
        window.dispatchEvent(new CustomEvent('asa-cost-inventory-synced', { detail: costsData }));
      } catch (e) {}
    }
  }

  // Public API for inventory mutations
  window.ASA7.onInventoryChange = function () {
    syncCostsWithInventory();
  };

  window.ASA7.updateInventoryItem = function (code, patch) {
    var inv = window.ASA7.data.inventory;
    if (!inv || !inv.items) return false;
    for (var i = 0; i < inv.items.length; i++) {
      if (inv.items[i].code === code) {
        Object.assign(inv.items[i], patch || {});
        syncCostsWithInventory();
        try {
          window.dispatchEvent(new CustomEvent('asa-inventory-updated', { detail: inv }));
        } catch (e) {}
        return true;
      }
    }
    return false;
  };

  function loadOne(name, cfg, attempt) {
    attempt = attempt || 0;
    var timeout = cfg.large ? LARGE_TIMEOUT_MS : TIMEOUT_MS;
    var urls = localUrls(cfg.file).concat(remoteUrls(cfg.file));

    return raceOk(urls, timeout).then(function (res) {
      var data = parseJSON(res.text);
      if (!validate(name, data)) throw new Error('invalid structure');
      applyData(name, data, cfg);
      return data;
    }).catch(function (err) {
      if (attempt < MAX_RETRY) {
        var delay = Math.min(800 * Math.pow(1.35, attempt) + Math.random() * 400, 12000);
        return new Promise(function (resolve) {
          setTimeout(function () {
            resolve(loadOne(name, cfg, attempt + 1));
          }, delay);
        });
      }
      // fallback last-good
      var lg = loadLastGood(name);
      if (lg && validate(name, lg)) {
        applyData(name, lg, cfg);
        return lg;
      }
      console.warn('[ASA7] failed to load', name, err);
      window.ASA7.loaded[name] = false;
      return null;
    });
  }

  function loadAll() {
    var names = Object.keys(FILES);
    var promises = names.map(function (n) {
      return loadOne(n, FILES[n]);
    });
    return Promise.all(promises).then(function () {
      window.ASA7.ready = true;
      syncCostsWithInventory();
      try {
        window.dispatchEvent(new CustomEvent('asa7-ready', { detail: window.ASA7.data }));
      } catch (e) {}
      console.log('[ASA7] all 7 JSON loaded', Object.keys(window.ASA7.loaded).filter(function (k) { return window.ASA7.loaded[k]; }));
    });
  }

  // Initial load
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadAll);
  } else {
    loadAll();
  }

  // Poll for updates
  setInterval(function () {
    if (navigator.onLine === false) return;
    loadAll();
  }, POLL_MS);

  // Listen for storage events from other tabs
  window.addEventListener('storage', function (e) {
    if (e.key && e.key.indexOf('asa7_') === 0) {
      // soft reload
      setTimeout(loadAll, 500);
    }
  });
})();
