/* ASA Data Loader v3 — همه تب‌ها با JSON فارسی/انگلیسی
   بلافاصله بعد از باز شدن فایل همگام می‌شود
   محلی اول → GitHub | retry+timeout+jitter | BOM-safe | افزودن ردیف
   inventory.json دست‌نخورده می‌ماند؛ انبار.json هم خوانده می‌شود
   + فایل‌های نقاط کور: branch-transfers / consignment-sends / product-dispatch / equipment-transfers
*/
(function () {
  'use strict';
  if (window.__ASA_DATA_LOADER_V3__ || window.__ASA_DATA_LOADER_V2__) { try { window.__ASA_DATA_LOADER_V3__ = 1; } catch (e) {} if (window.__ASA_DATA_LOADER_V3_SYNC__) return; }
  window.__ASA_DATA_LOADER_V2__ = 1;
  window.__ASA_DATA_LOADER_V3__ = 1;
  window.__ASA_DATA_LOADER_V3_SYNC__ = 1;

  var REPOS = [
    'https://raw.githubusercontent.com/reisimehdi-bot/Asaatras/main/',
    'https://raw.githubusercontent.com/reisimehdidw-2/Asaatras/main/'
  ];
  var REPO = REPOS[0]; // سازگاری با کدهای قدیمی که فقط REPO را می‌خوانند
  var POLL_MS = 35 * 1000;
  var MAX_RETRY = 20;
  var FETCH_TIMEOUT_MS = 32000;
  var FP_KEY = 'asa_data_loader_fp_v3';
  var EQ_KEY = 'rsfl_equipment_inventory_v2';
  var PASS_KEY = 'rsfl_equipment_passport_v1';
  var PROD_KEY = 'asa_remote_products_v1';
  var COST_KEY = 'asa_remote_costs_v1';
  var __stageWaitTries = 0;
  var STAGE_MAX_WAIT = 360; // همگام با inventory-loader برای inflate سنگین
  function stageAReady() {
    try {
      if (window.__ASA_EMBEDDED_DATA && window.__ASA_EMBEDDED_DATA.length) return true;
    } catch (e) {}
    try {
      if (typeof EMBEDDED_DATA !== 'undefined' && EMBEDDED_DATA && EMBEDDED_DATA.length) return true;
    } catch (e) {}
    try {
      if (typeof ITEMS !== 'undefined' && ITEMS && ITEMS.length) return true;
    } catch (e) {}
    return false;
  }
  function waitStageA(cb) {
    if (stageAReady()) { cb(); return; }
    __stageWaitTries++;
    if (__stageWaitTries > STAGE_MAX_WAIT) { cb(); return; }
    var w = __stageWaitTries < 40 ? 300 : (__stageWaitTries < 120 ? 500 : 900);
    setTimeout(function () { waitStageA(cb); }, w);
  }

  function fa(name) {
    return ['./' + name, './' + encodeURIComponent(name)];
  }
  function remoteFa(name) {
    var out = [];
    REPOS.forEach(function (base) {
      out.push(base + encodeURIComponent(name));
      out.push(base + name);
    });
    return out;
  }
  function remotePaths(names) {
    var out = [];
    REPOS.forEach(function (base) {
      names.forEach(function (n) { out.push(base + n); });
    });
    return out;
  }

  /* هر بخش یک JSON فارسی دارد */
  var SOURCES = {
    inventory: {
      name: 'inventory',
      label: 'انبار',
      local: ['./inventory.json', './anbar.json'].concat(fa('انبار.json')),
      remote: remotePaths(['inventory.json', 'anbar.json']).concat(remoteFa('انبار.json'))
    },
    products: {
      name: 'products',
      label: 'محصولات',
      local: ['./products.json'].concat(fa('محصولات.json')),
      remote: remotePaths(['products.json']).concat(remoteFa('محصولات.json'))
    },
    equipment: {
      name: 'equipment',
      label: 'تجهیزات',
      local: ['./equipment.json'].concat(fa('تجهیزات.json')),
      remote: remotePaths(['equipment.json']).concat(remoteFa('تجهیزات.json'))
    },
    passports: {
      name: 'passports',
      label: 'شناسنامه',
      local: ['./passports.json', './equipment-passports.json'].concat(fa('شناسنامه-تجهیزات.json')),
      remote: remotePaths(['passports.json', 'equipment-passports.json']).concat(remoteFa('شناسنامه-تجهیزات.json'))
    },
    costs: {
      name: 'costs',
      label: 'هزینه',
      local: ['./costs.json'].concat(fa('هزینه.json')),
      remote: remotePaths(['costs.json']).concat(remoteFa('هزینه.json'))
    },
    branchTransfers: {
      name: 'branchTransfers',
      label: 'جابجایی شاخه‌ها',
      storeKey: 'asa_remote_branch_transfers_v1',
      eventName: 'asa-branch-transfers-updated',
      local: ['./branch-transfers.json'].concat(fa('جابجایی-شاخه‌ها.json')),
      remote: remotePaths(['branch-transfers.json']).concat(remoteFa('جابجایی-شاخه‌ها.json'))
    },
    consignmentSends: {
      name: 'consignmentSends',
      label: 'ارسال امانی',
      storeKey: 'asa_remote_consignment_sends_v1',
      eventName: 'asa-consignment-sends-updated',
      local: ['./consignment-sends.json'].concat(fa('ارسال-امانی.json')),
      remote: remotePaths(['consignment-sends.json']).concat(remoteFa('ارسال-امانی.json'))
    },
    productDispatch: {
      name: 'productDispatch',
      label: 'ارسال محصول',
      storeKey: 'asa_remote_product_dispatch_v1',
      eventName: 'asa-product-dispatch-updated',
      local: ['./product-dispatch.json'].concat(fa('ارسال-محصول.json')),
      remote: remotePaths(['product-dispatch.json']).concat(remoteFa('ارسال-محصول.json'))
    },
    productReturns: {
      name: 'productReturns',
      label: 'برگشتی محصول',
      storeKey: 'asa_remote_product_returns_v1',
      eventName: 'asa-product-returns-updated',
      local: ['./product-returns.json'].concat(fa('برگشتی-محصول.json')),
      remote: remotePaths(['product-returns.json']).concat(remoteFa('برگشتی-محصول.json'))
    },
    productPassports: {
      name: 'productPassports',
      label: 'شناسنامه محصول',
      storeKey: 'asa_remote_product_passports_v1',
      eventName: 'asa-product-passports-updated',
      local: ['./product-passports.json'].concat(fa('شناسنامه-محصول.json')),
      remote: remotePaths(['product-passports.json']).concat(remoteFa('شناسنامه-محصول.json'))
    },
    equipmentTransfers: {
      name: 'equipmentTransfers',
      label: 'انتقال تجهیزات',
      storeKey: 'asa_remote_equipment_transfers_v1',
      eventName: 'asa-equipment-transfers-updated',
      local: ['./equipment-transfers.json'].concat(fa('انتقال-تجهیزات.json')),
      remote: remotePaths(['equipment-transfers.json']).concat(remoteFa('انتقال-تجهیزات.json'))
    },
    version: {
      name: 'version',
      label: 'نسخه',
      local: ['./version.json'],
      remote: remotePaths(['version.json'])
    }
  }

  function toast(msg, icon, ms) {
    if (!window.__ASA_ALLOW_TOAST__) return;
    window.__ASA_ALLOW_TOAST__ = false;
    ms = Math.min(ms || 1000, 1200);
    try {
      if (typeof window.showToast === 'function') {
        window.showToast(msg, icon || '🔄', ms);
        return;
      }
    } catch (e) {}
    var t = document.getElementById('toastCopy') || document.getElementById('asaUpdateToast');
    if (!t) return;
    var tx = document.getElementById('asaToastText');
    if (tx) tx.textContent = msg;
    else t.textContent = (icon ? icon + ' ' : '') + msg;
    t.style.display = 'flex';
    if (t.classList) t.classList.add('show');
    clearTimeout(window._asaDataToast);
    window._asaDataToast = setTimeout(function () {
      t.style.display = 'none';
      if (t.classList) t.classList.remove('show');
    }, ms);
  }

  function loadFp() {
    try {
      return JSON.parse(localStorage.getItem(FP_KEY) || '{}') || {};
    } catch (e) {
      return {};
    }
  }
  function saveFp(fp) {
    try {
      localStorage.setItem(FP_KEY, JSON.stringify(fp));
    } catch (e) {}
  }

  function fingerprint(data) {
    try {
      var s = JSON.stringify(data);
      var h = 2166136261;
      for (var i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return (h >>> 0).toString(36) + ':' + s.length;
    } catch (e) {
      return String(Date.now());
    }
  }

  function stripBom(txt) {
    if (typeof txt !== 'string') return txt;
    if (txt.charCodeAt(0) === 0xfeff) return txt.slice(1);
    return txt;
  }

  function fetchJsonOnce(url) {
    return new Promise(function (resolve, reject) {
      var settled = false;
      function done(fn, arg) { if (settled) return; settled = true; try { fn(arg); } catch (e) { try { reject(e); } catch (_) {} } }
      var timer = null;
      try { timer = setTimeout(function () { done(reject, new Error('timeout ' + url)); }, FETCH_TIMEOUT_MS); } catch (e) {}
      function clearT() { try { if (timer) clearTimeout(timer); } catch (e) {} }
      var u = url + (url.indexOf('?') >= 0 ? '&' : '?') + 't=' + Date.now();
      if (typeof fetch === 'function') {
        var ctrl = null;
        var opts = { cache: 'no-store', mode: 'cors', credentials: 'omit' };
        try {
          if (typeof AbortController !== 'undefined') {
            ctrl = new AbortController();
            opts.signal = ctrl.signal;
            setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, FETCH_TIMEOUT_MS);
          }
        } catch (e) {}
        fetch(u, opts)
          .then(function (r) {
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return r.text();
          })
          .then(function (txt) { clearT(); done(resolve, JSON.parse(stripBom(txt))); })
          .catch(function (e) { clearT(); done(reject, e); });
        return;
      }
      try {
        var x = new XMLHttpRequest();
        x.open('GET', u, true);
        x.onload = function () {
          if (x.status >= 200 && x.status < 300) {
            try {
              resolve(JSON.parse(stripBom(x.responseText)));
            } catch (e) {
              reject(e);
            }
          } else reject(new Error('HTTP ' + x.status));
        };
        x.onerror = function () {
          reject(new Error('network'));
        };
        x.send();
      } catch (e) {
        reject(e);
      }
    });
  }

  function fetchJsonRetry(url, attempt) {
    attempt = attempt || 0;
    return fetchJsonOnce(url).catch(function (err) {
      if (attempt >= MAX_RETRY - 1) throw err;
      var base = Math.min(15000, 400 * Math.pow(2, attempt));
      var jitter = Math.floor(Math.random() * 350);
      var wait = base + jitter;
      return new Promise(function (res) {
        setTimeout(res, wait);
      }).then(function () {
        return fetchJsonRetry(url, attempt + 1);
      });
    });
  }

  function tryUrls(urls) {
    var i = 0;
    function next() {
      if (i >= urls.length) return Promise.reject(new Error('all urls failed'));
      var url = urls[i++];
      return fetchJsonRetry(url).catch(function () {
        return next();
      });
    }
    return next();
  }

  function numOrNull(v) {
    if (v == null || v === '') return null;
    var n = Number(v);
    return isNaN(n) ? null : n;
  }

  function getItemArrays() {
    var list = [];
    function push(a) {
      if (a && Array.isArray(a) && a.length) list.push(a);
    }
    try {
      push(typeof ITEMS !== 'undefined' ? ITEMS : null);
    } catch (e) {}
    try {
      push(typeof SORTED_ITEMS !== 'undefined' ? SORTED_ITEMS : null);
    } catch (e) {}
    try {
      push(typeof EMBEDDED_DATA !== 'undefined' ? EMBEDDED_DATA : null);
    } catch (e) {}
    try {
      push(window.__ASA_EMBEDDED_DATA);
    } catch (e) {}
    try {
      if (window.ASA_DATA && Array.isArray(window.ASA_DATA.items)) push(window.ASA_DATA.items);
    } catch (e) {}
    return list;
  }

  /* —— انبار: موجودی و قیمت (افزودن ردیف جدید هم) —— */
  function applyInventory(data) {
    if (!data || !Array.isArray(data.items) || !data.items.length) return { n: 0 };
    var map = {};
    data.items.forEach(function (it) {
      if (it && it.code) map[String(it.code).trim()] = it;
    });
    var n = 0;
    var mode = String(data.mode || 'patch');
    var arrays = getItemArrays();
    var known = {};

    arrays.forEach(function (arr) {
      arr.forEach(function (item) {
        if (!item || !item.code) return;
        var code = String(item.code).trim();
        known[code] = true;
        var src = map[code];
        if (!src) return;
        var ch = false;
        var st = numOrNull(src.stock);
        if (st != null && Number(item.stock) !== st) {
          item.stock = st;
          ch = true;
        }
        if (src.price != null && src.price !== '') {
          var pr = numOrNull(src.price);
          var newP = pr != null ? pr : src.price;
          if (String(item.price) !== String(newP)) {
            item.price = newP;
            ch = true;
          }
        }
        ['title', 'faName', 'group', 'family', 'unit', 'maker', 'commercial', 'spec'].forEach(function (f) {
          if (src[f] != null && src[f] !== '' && item[f] !== src[f]) {
            item[f] = src[f];
            ch = true;
          }
        });
        if (ch) n++;
      });
    });

    /* افزودن ردیف جدید به ITEMS در صورت mode=patch */
    if (mode !== 'update-only' && typeof ITEMS !== 'undefined' && Array.isArray(ITEMS)) {
      data.items.forEach(function (src) {
        if (!src || !src.code) return;
        var code = String(src.code).trim();
        if (known[code]) return;
        var row = Object.assign({}, src);
        ITEMS.push(row);
        known[code] = true;
        n++;
        try {
          if (typeof SORTED_ITEMS !== 'undefined' && Array.isArray(SORTED_ITEMS)) SORTED_ITEMS.push(row);
        } catch (e) {}
      });
    }

    if (n) {
      try {
        if (typeof renderTable === 'function') {
          if (document.body.classList.contains('catalog-mode') && typeof getCatalogFilteredItems === 'function')
            renderTable(getCatalogFilteredItems(), false);
          else if (typeof SORTED_ITEMS !== 'undefined') renderTable(SORTED_ITEMS, false);
          else if (typeof ITEMS !== 'undefined') renderTable(ITEMS, false);
        }
      } catch (e) {}
      try {
        window.dispatchEvent(new CustomEvent('asa-inventory-updated', { detail: { n: n } }));
      } catch (e) {}
    }
    return { n: n };
  }

  function getTrackingCustomers() {
    var custs = null;
    try {
      if (typeof TRACKING_CUSTOMERS !== 'undefined' && Array.isArray(TRACKING_CUSTOMERS)) custs = TRACKING_CUSTOMERS;
    } catch (e) {}
    if (!custs || !custs.length) {
      try {
        custs = window.__ASA_TRACKING_CUSTOMERS;
      } catch (e) {}
    }
    if (!custs || !Array.isArray(custs)) custs = [];
    return custs;
  }
  function setTrackingCustomers(custs) {
    try {
      TRACKING_CUSTOMERS = custs;
    } catch (e) {}
    try {
      window.__ASA_TRACKING_CUSTOMERS = custs;
    } catch (e) {}
  }

  function applyProducts(data) {
    if (!data || !Array.isArray(data.items) || !data.items.length) return { n: 0 };
    try {
      localStorage.setItem(PROD_KEY, JSON.stringify(data));
    } catch (e) {}
    window.__ASA_REMOTE_PRODUCTS = data;

    var n = 0;
    var custs = getTrackingCustomers();
    var bySerial = {};
    custs.forEach(function (c) {
      (c.products || []).forEach(function (p) {
        var s = String((p && p.serial) || '').trim();
        if (s) bySerial[s] = { row: p, cust: c };
      });
    });
    var fields = [
      'serial', 'sendDate', 'returnDate', 'enterDate', 'svcLabel', 'svc', 'dest', 'customer',
      'model', 'partNo', 'status', 'expert', 'phone', 'requestNo', 'address', 'note', 'qty',
      'initSerial', 'finalSerial'
    ];
    var mode = String(data.mode || 'patch');

    data.items.forEach(function (it) {
      if (!it) return;
      var serial = String(it.serial || '').trim();
      if (!serial) return;
      if (bySerial[serial]) {
        var hit = bySerial[serial];
        fields.forEach(function (f) {
          if (it[f] != null && it[f] !== '') hit.row[f] = it[f];
        });
        if (it.customer && hit.cust && String(hit.cust.name || '') !== String(it.customer)) {
          var newCust = null;
          for (var i = 0; i < custs.length; i++) {
            if (String(custs[i].name || '') === String(it.customer)) {
              newCust = custs[i];
              break;
            }
          }
          if (!newCust) {
            newCust = { id: 'r' + Date.now() + Math.floor(Math.random() * 999), name: String(it.customer), products: [] };
            custs.push(newCust);
          }
          var oldList = hit.cust.products || [];
          var idx = oldList.indexOf(hit.row);
          if (idx >= 0) oldList.splice(idx, 1);
          hit.cust.products = oldList;
          newCust.products = newCust.products || [];
          newCust.products.push(hit.row);
          hit.row.customer = it.customer;
        }
        n++;
      } else if (mode !== 'update-only') {
        var custName = String(it.customer || it.dest || 'متفرقه').trim() || 'متفرقه';
        var target = null;
        for (var j = 0; j < custs.length; j++) {
          if (String(custs[j].name || '') === custName) {
            target = custs[j];
            break;
          }
        }
        if (!target) {
          target = { id: 'r' + Date.now() + Math.floor(Math.random() * 999), name: custName, products: [] };
          custs.push(target);
        }
        var row = {};
        fields.forEach(function (f) {
          if (it[f] != null) row[f] = it[f];
        });
        row.serial = serial;
        row.customer = custName;
        target.products = target.products || [];
        target.products.push(row);
        bySerial[serial] = { row: row, cust: target };
        n++;
      }
    });

    if (n) {
      setTrackingCustomers(custs);
      try {
        if (typeof renderTracking === 'function') renderTracking();
      } catch (e) {}
      try {
        window.dispatchEvent(new CustomEvent('asa-products-updated', { detail: { n: n } }));
      } catch (e) {}
    }
    return { n: n };
  }

  function getEquipRows() {
    var rows = [];
    try {
      rows = JSON.parse(localStorage.getItem(EQ_KEY) || '[]') || [];
    } catch (e) {
      rows = [];
    }
    if (!rows.length) {
      try {
        if (typeof window.rows === 'object' && window.rows && window.rows.length) rows = window.rows.slice();
      } catch (e) {}
    }
    return rows;
  }

  function applyEquipment(data) {
    if (!data || !Array.isArray(data.items) || !data.items.length) return { n: 0 };
    var rows = getEquipRows();
    var byCode = {};
    rows.forEach(function (r, i) {
      if (r && r.code) byCode[String(r.code)] = i;
    });
    var n = 0;
    var fields = [
      'title', 'brand', 'serial', 'status', 'holder', 'unit', 'city', 'eqCat',
      'toolboxId', 'buyDate', 'typ', 'sortOrder', 'asset', 'typeSeq'
    ];
    var mode = String(data.mode || 'patch');

    data.items.forEach(function (it) {
      if (!it) return;
      var code = String(it.code || '').trim();
      if (code && byCode.hasOwnProperty(code)) {
        var r = rows[byCode[code]];
        fields.forEach(function (f) {
          if (it[f] != null && it[f] !== '') r[f] = it[f];
        });
        n++;
      } else if (it.toolboxId && rows.some(function (r) {
        return r && String(r.toolboxId || '') === String(it.toolboxId);
      })) {
        for (var ri = 0; ri < rows.length; ri++) {
          if (rows[ri] && String(rows[ri].toolboxId || '') === String(it.toolboxId)) {
            fields.forEach(function (f) {
              if (it[f] != null && it[f] !== '') rows[ri][f] = it[f];
            });
            if (it.code) {
              rows[ri].code = it.code;
              rows[ri].asset = it.code;
            }
            n++;
            break;
          }
        }
      } else if (mode !== 'update-only' && code) {
        var row = { code: code, asset: code };
        fields.forEach(function (f) {
          if (it[f] != null) row[f] = it[f];
        });
        row.city = row.city || 'شیراز';
        rows.push(row);
        byCode[code] = rows.length - 1;
        n++;
      }
    });

    if (n) {
      try {
        localStorage.setItem(EQ_KEY, JSON.stringify(rows));
      } catch (e) {}
      try {
        if (typeof window.rows !== 'undefined') window.rows = rows;
      } catch (e) {}
      try {
        if (typeof window.__eqRender === 'function') window.__eqRender();
      } catch (e) {}
      try {
        window.dispatchEvent(new CustomEvent('asa-equipment-updated', { detail: { n: n } }));
      } catch (e) {}
    }
    return { n: n };
  }

  function applyPassports(data) {
    if (!data || !data.byCode) return { n: 0 };
    var all = {};
    try {
      all = JSON.parse(localStorage.getItem(PASS_KEY) || '{}') || {};
    } catch (e) {
      all = {};
    }
    var n = 0;
    Object.keys(data.byCode).forEach(function (code) {
      var remote = data.byCode[code];
      if (!remote) return;
      var keys = Object.keys(all).filter(function (k) {
        return k.indexOf(code + '|') === 0 || k === code;
      });
      if (!keys.length) {
        all[code + '||'] = Object.assign({}, remote);
        n++;
      } else {
        keys.forEach(function (k) {
          Object.keys(remote).forEach(function (f) {
            if (remote[f] != null && remote[f] !== '' && all[k][f] !== remote[f]) {
              all[k][f] = remote[f];
              n++;
            }
          });
        });
      }
    });
    if (n) {
      try {
        localStorage.setItem(PASS_KEY, JSON.stringify(all));
      } catch (e) {}
      try {
        window.dispatchEvent(new CustomEvent('asa-passports-updated', { detail: { n: n } }));
      } catch (e) {}
      try {
        if (typeof window.__eqRender === 'function') window.__eqRender();
      } catch (e) {}
    }
    return { n: n };
  }

  function applyCosts(data) {
    if (!data || !Array.isArray(data.items) || !data.items.length) return { n: 0 };
    try {
      localStorage.setItem(COST_KEY, JSON.stringify(data));
    } catch (e) {}
    window.__ASA_REMOTE_COSTS = data;
    var n = data.items.length;
    try {
      window.dispatchEvent(new CustomEvent('asa-costs-updated', { detail: { n: n, data: data } }));
    } catch (e) {}
    try {
      if (typeof window.__asaApplyCostsUI === 'function') window.__asaApplyCostsUI(data);
    } catch (e) {}
    return { n: n };
  }

  /* فایل‌های نقاط کور (جابجایی/امانی/ارسال): فقط کش + ایونت — بدون دست‌کاری DOM تا چیزی نشکند */
  function applyGenericStore(src, data) {
    if (!data) return { n: 0 };
    var n = Array.isArray(data.items) ? data.items.length : (data.byCode ? Object.keys(data.byCode).length : 1);
    try {
      if (src && src.storeKey) localStorage.setItem(src.storeKey, JSON.stringify(data));
    } catch (e) {}
    try {
      if (src) {
        var gk = '__ASA_REMOTE_' + String(src.name || '').replace(/[^A-Za-z0-9]/g, '_').toUpperCase();
        window[gk] = data;
      }
    } catch (e) {}
    try {
      if (src && src.eventName) window.dispatchEvent(new CustomEvent(src.eventName, { detail: { n: n, data: data } }));
    } catch (e) {}
    return { n: n };
  }

  function applyVersion(data) {
    if (!data) return { n: 0 };
    try {
      window.__ASA_VERSION = data;
    } catch (e) {}
    return { n: 1 };
  }

  var APPLY = {
    inventory: applyInventory,
    products: applyProducts,
    equipment: applyEquipment,
    passports: applyPassports,
    costs: applyCosts,
    branchTransfers: function (d) { return applyGenericStore(SOURCES.branchTransfers, d); },
    consignmentSends: function (d) { return applyGenericStore(SOURCES.consignmentSends, d); },
    productDispatch: function (d) { return applyGenericStore(SOURCES.productDispatch, d); },
    productReturns: function (d) { return applyGenericStore(SOURCES.productReturns, d); },
    productPassports: function (d) { return applyGenericStore(SOURCES.productPassports, d); },
    equipmentTransfers: function (d) { return applyGenericStore(SOURCES.equipmentTransfers, d); },
    version: applyVersion
  };

  function pullSource(src, fromBtn, results) {
    var urls = (src.local || []).concat(navigator.onLine || fromBtn ? src.remote || [] : []);
    return tryUrls(urls)
      .then(function (data) {
        var fp = fingerprint(data);
        var fps = loadFp();
        if (!fromBtn && fps[src.name] === fp) return;
        var res = (APPLY[src.name] || function () {
          return { n: 0 };
        })(data) || { n: 0 };
        fps[src.name] = fp;
        saveFp(fps);
        results.push({ name: src.name, label: src.label, n: res.n || 0 });
      })
      .catch(function () {});
  }

  function syncAll(fromBtn) {
    var results = [];
    var chain = Promise.resolve();
    Object.keys(SOURCES).forEach(function (key) {
      chain = chain.then(function () {
        return pullSource(SOURCES[key], fromBtn, results);
      });
    });
    return chain.then(function () {
      var changed = results.filter(function (r) {
        return r.n > 0;
      });
      if (fromBtn) {
        if (changed.length) {
          toast(
            'به‌روز شد: ' +
              changed
                .map(function (r) {
                  return r.label + (r.n ? ' ' + r.n : '');
                })
                .join(' · '),
            '✅',
            1500
          );
        } else {
          toast('تغییری در فایل‌های JSON نیست', 'ℹ️', 1200);
        }
      }
      return results;
    });
  }

  window.__asaSyncAllData = function () {
    window.__ASA_ALLOW_TOAST__ = true;
    return syncAll(true);
  };
  window.ASA_DATA_LOADER = {
    sync: function () {
      return syncAll(true);
    },
    sources: SOURCES
  };

  function boot() {
    /* شروع دیرتر تا inflate فشرده Stage-A (Base64) روی گوشی ضعیف تمام شود؛ بعد همگام‌سازی آرام */
    function idle(fn, ms) {
      try {
        if (typeof requestIdleCallback === 'function') requestIdleCallback(function () { setTimeout(fn, ms || 0); }, { timeout: 8000 });
        else setTimeout(fn, (ms || 0) + 400);
      } catch (e) { setTimeout(fn, (ms || 0) + 400); }
    }
    idle(function () { syncAll(false); }, 2500);
    waitStageA(function(){ setTimeout(function(){ syncAll(false); }, 800); });
    setInterval(function () {
      if (navigator.onLine) syncAll(false);
    }, POLL_MS);
    window.addEventListener('online', function () {
      setTimeout(function () {
        syncAll(false);
      }, 500);
    });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') syncAll(false);
    });
    document.addEventListener('click', function (e) {
      var b =
        e.target &&
        e.target.closest &&
        e.target.closest('#asaRefreshBtn, .asa-refresh-btn, [data-asa-refresh], #hdrFullRefreshBtn');
      if (b) {
        setTimeout(function () {
          syncAll(true);
        }, 150);
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  console.log('[ASA Data Loader v2] ready — JSON فارسی همه تب‌ها');
})();
