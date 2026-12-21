/* ASA Ship Safe v3 — فقط ۱۲ سریال، بدون دست‌زدن به بقیه کارفرماها */
(function () {
  if (window.__ASA_SHIP_SAFE_V3__) return;
  window.__ASA_SHIP_SAFE_V3__ = 1;
  window.__ASA_DEDUPE_SHIP_V1__ = 1;
  window.__ASA_DEDUPE_SHIP_V2__ = 1;
  window.__ASA_SHIP_PATCH_V3__ = 1;

  var DATE = '1405/09/25';
  var SHIPS = {
    'RS-FL3100H-003-UI-0010': {
      customer: 'فاز 14 سایت 2 کنگان',
      dest: 'پارس جنوبی فاز 14 سایت 2 مارون — ارسال امانی جهت تست (UV Only)',
      sendDate: DATE,
      requestNo: 'B-BL-1112A00',
      partNo: 'B-BL-1112A00',
      supportReceived: false,
      atCompanyForSupport: false,
      status: 'امانی',
      svc: 'ارسال امانی — نصب جهت تست',
      svcLabel: 'ارسال امانی — نصب جهت تست',
      sold: false
    }
  };
  [
    'RS-FL3100H-001-IU-0016','RS-FL3100H-001-IU-0017','RS-FL3100H-001-IU-0025',
    'RS-FL3100H-001-IU-0107','RS-FL3100H-001-IU-0114','RS-FL3100H-001-IU-0180',
    'RS-FL3100H-001-IU-0183','RS-FL3100H-001-IU-0185','RS-FL3100H-001-IU-0189',
    'RS-FL3100H-001-IU-0060'
  ].forEach(function (s) {
    SHIPS[s] = {
      customer: 'پالایشگاه 3',
      dest: 'پارس جنوبی پالایشگاه 3',
      sendDate: DATE,
      requestNo: 'B-BL-1112AB',
      partNo: 'B-BL-1112AB',
      supportReceived: true,
      atCompanyForSupport: false,
      status: 'ارسال',
      svc: 'ارسال / تحویل پس از تعمیر و به‌روزرسانی',
      svcLabel: 'ارسال / تحویل پس از تعمیر و به‌روزرسانی'
    };
  });
  SHIPS['RS-FL3100H-001-IU-0220'] = {
    customer: 'نفت و گاز مارون',
    dest: 'اهواز نفت و گاز مارون ایستگاه کوپال آماک',
    sendDate: DATE,
    requestNo: 'B-BL-1112AB',
    partNo: 'B-BL-1112AB',
    supportReceived: true,
    atCompanyForSupport: false,
    status: 'ارسال',
    svc: 'ارسال / تحویل پس از تعمیر و به‌روزرسانی',
    svcLabel: 'ارسال / تحویل پس از تعمیر و به‌روزرسانی'
  };

  var done = false;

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

  function findCust(custs, name) {
    for (var i = 0; i < custs.length; i++) {
      if (String(custs[i].name || '') === name) return custs[i];
    }
    return null;
  }

  function ensureCust(custs, name) {
    var c = findCust(custs, name);
    if (c) return c;
    c = { id: 'ship' + Date.now() + Math.floor(Math.random() * 999), name: name, products: [] };
    custs.push(c);
    return c;
  }

  function patchOnly() {
    if (done) return 0;
    var custs = getCusts();
    if (!custs) return 0;

    var index = {};
    custs.forEach(function (c) {
      (c.products || []).forEach(function (p, pi) {
        var s = String((p && p.serial) || '').trim();
        if (s) index[s] = { cust: c, row: p, pi: pi };
      });
    });

    var n = 0;
    Object.keys(SHIPS).forEach(function (serial) {
      var ship = SHIPS[serial];
      var hit = index[serial];

      if (hit) {
        Object.keys(ship).forEach(function (k) { hit.row[k] = ship[k]; });
        hit.row.serial = serial;
        hit.row.history = Array.isArray(hit.row.history) ? hit.row.history.slice() : [];
        var has = hit.row.history.some(function (h) {
          return h && h.date === DATE && String(h.title || '').indexOf('ارسال') >= 0;
        });
        if (!has) {
          hit.row.history.push({
            date: DATE,
            title: ship.svcLabel.indexOf('امانی') >= 0 ? 'ارسال امانی' : 'ارسال پس از تعمیر',
            desc: serial + ' → ' + ship.customer + ' | ' + ship.dest
          });
        }

        if (String(hit.cust.name || '') !== ship.customer) {
          var list = hit.cust.products || [];
          var idx = list.indexOf(hit.row);
          if (idx < 0) {
            for (var i = 0; i < list.length; i++) {
              if (String(list[i].serial || '') === serial) { idx = i; break; }
            }
          }
          if (idx >= 0) list.splice(idx, 1);
          hit.cust.products = list;

          var target = ensureCust(custs, ship.customer);
          target.products = target.products || [];
          var exists = target.products.some(function (p) { return String(p.serial || '') === serial; });
          if (!exists) target.products.push(hit.row);
          hit.row.customer = ship.customer;
        }
        n++;
      } else {
        var target = ensureCust(custs, ship.customer);
        var row = { serial: serial, qty: 1, history: [] };
        Object.keys(ship).forEach(function (k) { row[k] = ship[k]; });
        row.history.push({
          date: DATE,
          title: ship.svcLabel.indexOf('امانی') >= 0 ? 'ارسال امانی' : 'ارسال پس از تعمیر',
          desc: serial + ' → ' + ship.customer
        });
        target.products = target.products || [];
        target.products.push(row);
        n++;
      }
    });

    custs.forEach(function (c) {
      if (String(c.name || '').indexOf('آماده ارسال') < 0) return;
      c.products = (c.products || []).filter(function (p) {
        return !SHIPS[String(p.serial || '')];
      });
    });

    try { TRACKING_CUSTOMERS = custs; } catch (e) {}
    try { window.__ASA_TRACKING_CUSTOMERS = custs; } catch (e) {}

    done = true;

    try { if (typeof __asaInvalidateTrackingSnapshot === 'function') __asaInvalidateTrackingSnapshot(); } catch (e) {}
    try { if (typeof renderTracking === 'function') renderTracking(); } catch (e) {}
    try { if (typeof updateTrackingStats === 'function') updateTrackingStats(); } catch (e) {}

    console.log('[ASA ShipSafe v3] patched', n, 'serials — other customers untouched');
    return n;
  }

  function run() {
    if (done) return;
    try {
      var n = patchOnly();
      if (!n && !done) setTimeout(run, 2000);
    } catch (e) {
      console.error('[ASA ShipSafe]', e);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(run, 1800); });
  } else {
    setTimeout(run, 1800);
  }
  setTimeout(run, 4500);

  window.ASA_DEDUPE_SHIP = function () { if (!done) run(); };
  window.ASA_APPLY_SHIP_PATCH = function () { if (!done) run(); };
})();
