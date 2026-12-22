/* ASA Force Hub v5 — همگام‌سازی اجباری products.json → TRACKING با نرمال‌سازی سریال
 * ریشه مشکل: سریال در رهگیری (مثلاً 003-UI) با سریال JSON (U-003) یکی نبود و merge نمی‌شد.
 */
(function () {
  'use strict';
  if (window.__ASA_FORCE_HUB_V5__) return;
  window.__ASA_FORCE_HUB_V5__ = 1;
  window.__ASA_FORCE_HUB__ = 1;

  function normSerial(s) {
    s = String(s || '').trim();
    if (!s) return '';
    var up = s.toUpperCase().replace(/\s+/g, '');
    var m = up.match(/^(RS-FL3100H)-(\d{3})-(UI|IU|U|UIS)-(\d+)$/);
    if (m) return m[1] + '-' + m[2] + '-' + m[3] + '-' + m[4];
    m = up.match(/^(RS-FL3100H)-(UI|IU|U|UIS)-(\d{3})-(\d+)$/);
    if (m) return m[1] + '-' + m[3] + '-' + m[2] + '-' + m[4];
    return up;
  }

  function serialKey(s) {
    var n = normSerial(s);
    var m = n.match(/^RS-FL3100H-(\d{3})-(UI|IU|U|UIS)-(\d+)$/i);
    if (m) return m[1] + '|' + m[3];
    return n;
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
    var c = { id: 'fh-' + Date.now() + Math.floor(Math.random() * 9999), name: name, products: [] };
    custs.push(c);
    return c;
  }

  function indexByKey(custs) {
    var map = {};
    custs.forEach(function (c) {
      (c.products || []).forEach(function (p) {
        if (!p) return;
        var k = serialKey(p.serial);
        if (!k) return;
        map[k] = { row: p, cust: c };
      });
    });
    return map;
  }

  function removeRow(custs, row) {
    custs.forEach(function (c) {
      if (!c.products) return;
      var i = c.products.indexOf(row);
      if (i >= 0) c.products.splice(i, 1);
    });
  }

  function applyFromProducts(data) {
    if (!data || !Array.isArray(data.items) || !data.items.length) return false;
    var custs = getCusts();
    if (!custs) return false;

    custs.forEach(function (c) {
      (c.products || []).forEach(function (p) {
        if (p && p.serial) p.serial = normSerial(p.serial);
      });
    });

    var map = indexByKey(custs);
    var fields = ['serial','sendDate','returnDate','enterDate','svcLabel','svc','dest','customer','model','partNo','status','expert','phone','requestNo','address','note','qty','packBatch','packLabel','sold','history','supportReceived','atCompanyForSupport','series','type','initSerial','initDate'];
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
      if (/آماده\s*ارسال/.test(custName) && (/امانی|ارسال/.test(String(it.svc || it.svcLabel || it.status || '')))) {
        custName = String(it.customer || 'متفرقه');
      }

      if (hit) removeRow(custs, row);
      else if (hit) removeRow(custs, row);

      var target = ensureCust(custs, custName);
      target.products = target.products || [];
      target.products = target.products.filter(function (p) {
        return serialKey(p && p.serial) !== key;
      });
      target.products.push(row);
      map[key] = { row: row, cust: target };
      n++;
    });

    var amaniKey = serialKey('RS-FL3100H-U-003-0010');
    custs.forEach(function (c) {
      if (!c.products) return;
      if (/آماده\s*ارسال/.test(String(c.name || ''))) {
        c.products = c.products.filter(function (p) {
          return serialKey(p && p.serial) !== amaniKey;
        });
      }
    });

    try { TRACKING_CUSTOMERS = custs; } catch (e) {}
    try { window.__ASA_TRACKING_CUSTOMERS = custs; } catch (e) {}
    window.ASA_PRODUCTS = data;
    window.__ASA_REMOTE_PRODUCTS = data;

    try { if (typeof window.ASA_APPLY_SUPPORT_LOGIC === 'function') window.ASA_APPLY_SUPPORT_LOGIC(); } catch (e) {}
    try { if (typeof window.ASA_APPLY_SHIP_PATCH_SAFE === 'function') window.ASA_APPLY_SHIP_PATCH_SAFE(); } catch (e) {}
    try { if (typeof window.ASA_APPLY_SHIP_PATCH === 'function') window.ASA_APPLY_SHIP_PATCH(); } catch (e) {}
    try { if (typeof __asaInvalidateTrackingSnapshot === 'function') __asaInvalidateTrackingSnapshot(); } catch (e) {}
    try { if (typeof renderTracking === 'function') renderTracking(); } catch (e) {}
    try { if (typeof updateTrackingStats === 'function') updateTrackingStats(); } catch (e) {}
    try { window.dispatchEvent(new Event('asa-data-updated')); } catch (e) {}
    try { window.dispatchEvent(new Event('asa-products-updated')); } catch (e) {}

    console.log('[FORCE HUB v5] synced', n, 'products into tracking by serialKey');
    return true;
  }

  function getProductsData() {
    if (window.ASA_PRODUCTS && Array.isArray(window.ASA_PRODUCTS.items)) return window.ASA_PRODUCTS;
    if (window.__ASA_REMOTE_PRODUCTS && Array.isArray(window.__ASA_REMOTE_PRODUCTS.items)) return window.__ASA_REMOTE_PRODUCTS;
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
    try { applyFromProducts(data); }
    catch (e) {
      console.warn('[FORCE HUB v5]', e);
      if (attempts < 40) setTimeout(run, 800);
    }
  }

  window.addEventListener('asa-products-updated', function () {
    attempts = 0;
    setTimeout(run, 200);
    setTimeout(run, 1500);
  });
  window.addEventListener('asa-data-updated', function () { setTimeout(run, 400); });
  window.addEventListener('asa-bootstrap-done', function () { setTimeout(run, 600); });
  window.addEventListener('asa-strong-sync-done', function () { setTimeout(run, 300); });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      setTimeout(run, 800);
      setTimeout(run, 2500);
      setTimeout(run, 6000);
    });
  } else {
    setTimeout(run, 800);
    setTimeout(run, 2500);
    setTimeout(run, 6000);
  }

  window.ASA_FORCE_SYNC_PRODUCTS = function () {
    attempts = 0;
    return applyFromProducts(getProductsData());
  };
})();
