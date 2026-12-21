/* ASA Ship Patch 1405/09/25 v3 — نمایش قطعی ارسال امانی + برگشت تعمیرات در جدول */
(function () {
  if (window.__ASA_SHIP_PATCH_V3__) return;
  window.__ASA_SHIP_PATCH_V3__ = 1;

  var DATE = '1405/09/25';
  var SHIPS = [
    {
      serial: 'RS-FL3100H-003-UI-0010',
      customer: 'فاز 14 سایت 2 کنگان',
      dest: 'پارس جنوبی فاز 14 سایت 2 مارون — ارسال امانی جهت تست (UV Only)',
      sendDate: DATE,
      requestNo: 'B-BL-1112A00',
      partNo: 'B-BL-1112A00',
      supportReceived: false,
      atCompanyForSupport: false,
      model: 'آشکارساز',
      type: 'UV/ONLY',
      series: '003',
      status: 'امانی',
      svc: 'ارسال امانی — نصب جهت تست',
      svcLabel: 'ارسال امانی — نصب جهت تست',
      sold: false
    }
  ];
  var R3 = [
    'RS-FL3100H-001-IU-0016','RS-FL3100H-001-IU-0017','RS-FL3100H-001-IU-0025',
    'RS-FL3100H-001-IU-0107','RS-FL3100H-001-IU-0114','RS-FL3100H-001-IU-0180',
    'RS-FL3100H-001-IU-0183','RS-FL3100H-001-IU-0185','RS-FL3100H-001-IU-0189',
    'RS-FL3100H-001-IU-0060'
  ];
  R3.forEach(function (s) {
    SHIPS.push({
      serial: s,
      customer: 'پالایشگاه 3',
      dest: 'پارس جنوبی پالایشگاه 3',
      sendDate: DATE,
      requestNo: 'B-BL-1112AB',
      partNo: 'B-BL-1112AB',
      supportReceived: true,
      atCompanyForSupport: false,
      model: 'آشکارساز',
      type: 'I/U',
      series: '001',
      status: 'ارسال',
      svc: 'ارسال / تحویل پس از تعمیر و به‌روزرسانی',
      svcLabel: 'ارسال / تحویل پس از تعمیر و به‌روزرسانی'
    });
  });
  SHIPS.push({
    serial: 'RS-FL3100H-001-IU-0220',
    customer: 'نفت و گاز مارون',
    dest: 'اهواز نفت و گاز مارون ایستگاه کوپال آماک',
    sendDate: DATE,
    requestNo: 'B-BL-1112AB',
    partNo: 'B-BL-1112AB',
    supportReceived: true,
    atCompanyForSupport: false,
    model: 'آشکارساز',
    type: 'I/U',
    series: '001',
    status: 'ارسال',
    svc: 'ارسال / تحویل پس از تعمیر و به‌روزرسانی',
    svcLabel: 'ارسال / تحویل پس از تعمیر و به‌روزرسانی'
  });

  var SERIAL_SET = {};
  SHIPS.forEach(function (x) { SERIAL_SET[x.serial] = x; });

  function getCusts() {
    var custs = null;
    try {
      if (typeof TRACKING_CUSTOMERS !== 'undefined' && Array.isArray(TRACKING_CUSTOMERS))
        custs = TRACKING_CUSTOMERS;
    } catch (e) {}
    if (!custs || !custs.length) {
      try { custs = window.__ASA_TRACKING_CUSTOMERS; } catch (e) {}
    }
    if (!custs || !Array.isArray(custs)) custs = [];
    return custs;
  }

  function findOrCreateCust(custs, name) {
    for (var i = 0; i < custs.length; i++) {
      if (String(custs[i].name || '') === name) return custs[i];
    }
    var c = {
      id: 'ship' + Date.now() + Math.floor(Math.random() * 9999),
      name: name,
      products: []
    };
    custs.push(c);
    return c;
  }

  function applyFields(row, ship) {
    Object.keys(ship).forEach(function (k) {
      if (k === 'serial') return;
      row[k] = ship[k];
    });
    row.serial = ship.serial;
    row.customer = ship.customer;
    row.dest = ship.dest;
    row.svc = ship.svc;
    row.svcLabel = ship.svcLabel;
  }

  function applyShip() {
    var custs = getCusts();
    var bySerial = {};
    custs.forEach(function (c) {
      (c.products || []).forEach(function (p) {
        var s = String((p && p.serial) || '').trim();
        if (s) bySerial[s] = { cust: c, row: p };
      });
    });

    var n = 0;
    SHIPS.forEach(function (ship) {
      var hit = bySerial[ship.serial];
      if (hit) {
        if (String(hit.cust.name || '') !== ship.customer) {
          var list = hit.cust.products || [];
          var idx = list.indexOf(hit.row);
          if (idx >= 0) list.splice(idx, 1);
          hit.cust.products = list;
          var nc = findOrCreateCust(custs, ship.customer);
          nc.products = nc.products || [];
          nc.products.push(hit.row);
          hit.cust = nc;
        }
        applyFields(hit.row, ship);
        n++;
      } else {
        var nc = findOrCreateCust(custs, ship.customer);
        var row = { serial: ship.serial, qty: 1 };
        applyFields(row, ship);
        nc.products = nc.products || [];
        nc.products.push(row);
        bySerial[ship.serial] = { cust: nc, row: row };
        n++;
      }
    });

    /* حذف قطعی از هر سطل آماده ارسال */
    custs.forEach(function (c) {
      if (String(c.name || '').indexOf('آماده ارسال') < 0) return;
      c.products = (c.products || []).filter(function (p) {
        return !SERIAL_SET[String(p.serial || '')];
      });
    });

    try { TRACKING_CUSTOMERS = custs; } catch (e) {}
    try { window.__ASA_TRACKING_CUSTOMERS = custs; } catch (e) {}

    /* باطل کردن کش جدول */
    try {
      if (typeof __asaInvalidateTrackingSnapshot === 'function')
        __asaInvalidateTrackingSnapshot();
    } catch (e) {}
    try {
      if (typeof window.__asaInvalidateTrackingSnapshot === 'function')
        window.__asaInvalidateTrackingSnapshot();
    } catch (e) {}

    /* رندر مجدد */
    try { if (typeof renderTracking === 'function') renderTracking(); } catch (e) {}
    try { if (typeof window.renderTracking === 'function') window.renderTracking(); } catch (e) {}
    try { if (typeof fillDynamicFilterSubs === 'function') fillDynamicFilterSubs(); } catch (e) {}
    try { if (typeof updateTrackingStats === 'function') updateTrackingStats(); } catch (e) {}
    try { if (typeof exposeTrackingState === 'function') exposeTrackingState(); } catch (e) {}

    try {
      window.dispatchEvent(new CustomEvent('asa-ship-patch-applied', { detail: { n: n, date: DATE } }));
    } catch (e) {}

    
    try {
      var t = document.getElementById('toastCopy') || document.getElementById('asaUpdateToast');
      if (t && n > 0) {
        var tx = document.getElementById('asaToastText');
        var msg = 'ارسال‌های ۱۴۰۵/۰۹/۲۵ اعمال شد (' + n + ' ردیف)';
        if (tx) tx.textContent = msg; else t.textContent = msg;
        t.style.display = 'flex';
        if (t.classList) t.classList.add('show');
        setTimeout(function(){ t.style.display='none'; if(t.classList) t.classList.remove('show'); }, 2800);
      }
    } catch (e) {}

    console.log('[ASA ShipPatch v3] applied', n, 'rows — date', DATE);
    return n;
  }

  function schedule() {
    applyShip();
    [400, 1200, 3000, 7000, 15000].forEach(function (ms) {
      setTimeout(applyShip, ms);
    });
  }

  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', schedule);
  else schedule();

  [
    'asa7-ready',
    'asa-products-updated',
    'asa-data-loader-done',
    'asa-config-updated-v2',
    'asa-tracking-ready'
  ].forEach(function (ev) {
    try {
      window.addEventListener(ev, function () {
        setTimeout(applyShip, 150);
      });
    } catch (e) {}
  });

  window.ASA_APPLY_SHIP_PATCH = applyShip;
})();
