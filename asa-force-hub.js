/* ASA Force Hub v6 — WORK ORDER v5 serial format + version-gated cache wipe */
(function () {
  'use strict';
  if (window.__ASA_FORCE_HUB_V6__) return;
  window.__ASA_FORCE_HUB_V6__ = 1;
  window.__ASA_FORCE_HUB_V5__ = 1;
  window.__ASA_FORCE_HUB__ = 1;

  function parseSerial(s) {
    s = String(s || '').trim().toUpperCase().replace(/\s+/g, '');
    var m = s.match(/^(RS-FL3100H)-(\d{3})-(UI|IU|U)-(\d+)$/);
    if (m) return { prefix: m[1], series: m[2], type: m[3], num: m[4] };
    m = s.match(/^(RS-FL3100H)-(UI|IU|U)-(\d{3})-(\d+)$/);
    if (m) return { prefix: m[1], type: m[2], series: m[3], num: m[4] };
    return null;
  }

  function formatSerial(series, typ, num) {
    series = String(series).padStart(3, '0');
    num = String(num);
    while (num.length < 4) num = '0' + num;
    typ = String(typ).toUpperCase();
    if (series === '003') return 'RS-FL3100H-' + typ + '-' + series + '-' + num;
    return 'RS-FL3100H-' + series + '-' + typ + '-' + num;
  }

  function normSerial(s) {
    var p = parseSerial(s);
    if (!p) return String(s || '').trim();
    return formatSerial(p.series, p.type, p.num);
  }

  function serialKey(s) {
    var p = parseSerial(s);
    if (p) return p.series + '|' + p.num; // type-independent identity
    return String(s || '').toUpperCase();
  }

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

  function ensureCust(custs, name) {
    name = String(name || 'متفرقه').trim() || 'متفرقه';
    for (var i = 0; i < custs.length; i++) {
      if (String(custs[i].name || '') === name) return custs[i];
    }
    var c = { id: 'fh6-' + Date.now() + Math.floor(Math.random() * 9999), name: name, products: [] };
    custs.push(c);
    return c;
  }

  function removeRow(custs, row) {
    custs.forEach(function (c) {
      if (!c.products) return;
      var i = c.products.indexOf(row);
      if (i >= 0) c.products.splice(i, 1);
    });
  }

  function versionWipe(data) {
    try {
      var remoteVersion = data && data.version;
      if (!remoteVersion) return;
      var localVersion = localStorage.getItem('asa-products-version');
      if (localVersion !== remoteVersion) {
        Object.keys(localStorage)
          .filter(function (k) { return k.indexOf('asa-products') === 0 || k.indexOf('asa_remote_') === 0 || k === 'trk_customers_v1'; })
          .forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
        localStorage.setItem('asa-products-version', remoteVersion);
        console.log('[FORCE HUB v6] version wipe', localVersion, '->', remoteVersion);
      }
    } catch (e) {}
  }

  function applyFromProducts(data) {
    if (!data || !Array.isArray(data.items) || !data.items.length) return false;
    versionWipe(data);
    var custs = getCusts();
    if (!custs) return false;

    // normalize existing tracking serials
    custs.forEach(function (c) {
      (c.products || []).forEach(function (p) {
        if (p && p.serial) p.serial = normSerial(p.serial);
      });
    });

    var map = {};
    custs.forEach(function (c) {
      (c.products || []).forEach(function (p) {
        if (!p) return;
        var k = serialKey(p.serial);
        if (k) map[k] = { row: p, cust: c };
      });
    });

    var fields = ['serial','sendDate','returnDate','enterDate','svcLabel','svc','dest','customer','model','partNo','status','expert','phone','requestNo','address','note','qty','packBatch','packLabel','sold','history','supportReceived','atCompanyForSupport','series','type','initSerial','initDate','excludeFromShipmentStats','lastAction'];
    var n = 0;

    data.items.forEach(function (it) {
      if (!it || !it.serial) return;
      var serial = normSerial(it.serial);
      var key = serialKey(serial);
      var hit = map[key];
      var row = hit ? hit.row : { serial: serial, qty: 1, history: [] };
      fields.forEach(function (f) {
        if (it[f] != null && it[f] !== '') row[f] = it[f];
      });
      row.serial = serial;

      var custName = String(it.customer || it.dest || 'متفرقه').trim() || 'متفرقه';
      // remove from ready-to-ship on any successful shipment
      if (/آماده\s*ارسال/.test(custName) && (/امانی|ارسال|فروش/.test(String(it.svc || it.svcLabel || it.status || '')))) {
        custName = String(it.customer || 'متفرقه');
      }

      if (hit) removeRow(custs, row);

      var target = ensureCust(custs, custName);
      target.products = target.products || [];
      target.products = target.products.filter(function (p) { return serialKey(p && p.serial) !== key; });
      target.products.push(row);
      map[key] = { row: row, cust: target };
      n++;
    });

    // strip amani from ready list
    var amaniKey = serialKey('RS-FL3100H-UI-003-0010');
    custs.forEach(function (c) {
      if (!c.products) return;
      if (/آماده\s*ارسال/.test(String(c.name || ''))) {
        c.products = c.products.filter(function (p) { return serialKey(p && p.serial) !== amaniKey; });
      }
    });

    try { TRACKING_CUSTOMERS = custs; } catch (e) {}
    try { window.__ASA_TRACKING_CUSTOMERS = custs; } catch (e) {}
    window.ASA_PRODUCTS = data;
    window.__ASA_REMOTE_PRODUCTS = data;

    try { if (typeof window.ASA_APPLY_SUPPORT_LOGIC === 'function') window.ASA_APPLY_SUPPORT_LOGIC(); } catch (e) {}
    try { if (typeof window.ASA_APPLY_SHIP_PATCH_SAFE === 'function') window.ASA_APPLY_SHIP_PATCH_SAFE(); } catch (e) {}
    try { if (typeof __asaInvalidateTrackingSnapshot === 'function') __asaInvalidateTrackingSnapshot(); } catch (e) {}
    try { if (typeof renderTracking === 'function') renderTracking(); } catch (e) {}
    try { if (typeof updateTrackingStats === 'function') updateTrackingStats(); } catch (e) {}
    try { window.dispatchEvent(new Event('asa-data-updated')); } catch (e) {}
    try { window.dispatchEvent(new Event('asa-products-updated')); } catch (e) {}

    console.log('[FORCE HUB v6] synced', n, 'version=', data.version);
    return true;
  }

  function getProductsData() {
    if (window.ASA_PRODUCTS && window.ASA_PRODUCTS.items) return window.ASA_PRODUCTS;
    if (window.__ASA_REMOTE_PRODUCTS && window.__ASA_REMOTE_PRODUCTS.items) return window.__ASA_REMOTE_PRODUCTS;
    if (window.ASA7 && window.ASA7.data && window.ASA7.data.products) return window.ASA7.data.products;
    return null;
  }

  var attempts = 0;
  function run() {
    attempts++;
    var data = getProductsData();
    var custs = getCusts();
    if (!data || !custs) {
      if (attempts < 40) setTimeout(run, 500);
      return;
    }
    try { applyFromProducts(data); } catch (e) {
      console.warn('[FORCE HUB v6]', e);
      if (attempts < 40) setTimeout(run, 800);
    }
  }

  ['asa-products-updated','asa-data-updated','asa-bootstrap-done','asa-strong-sync-done'].forEach(function (ev) {
    window.addEventListener(ev, function () { attempts = 0; setTimeout(run, 200); setTimeout(run, 1200); });
  });
  setTimeout(run, 800);
  setTimeout(run, 2500);
  setTimeout(run, 6000);

  window.ASA_FORCE_SYNC_PRODUCTS = function () { attempts = 0; return applyFromProducts(getProductsData()); };
  window.ASA_NORM_SERIAL = normSerial;
  window.ASA_SERIAL_KEY = serialKey;
})();
