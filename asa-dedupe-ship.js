/* ASA Dedupe + Ship Force Apply — یک‌بار اجرا، بدون تکرار */
(function () {
  if (window.__ASA_DEDUPE_SHIP_V1__) return;
  window.__ASA_DEDUPE_SHIP_V1__ = 1;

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
  var R3 = [
    'RS-FL3100H-001-IU-0016','RS-FL3100H-001-IU-0017','RS-FL3100H-001-IU-0025',
    'RS-FL3100H-001-IU-0107','RS-FL3100H-001-IU-0114','RS-FL3100H-001-IU-0180',
    'RS-FL3100H-001-IU-0183','RS-FL3100H-001-IU-0185','RS-FL3100H-001-IU-0189',
    'RS-FL3100H-001-IU-0060'
  ];
  R3.forEach(function (s) {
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

  function getCusts() {
    var c = null;
    try { if (typeof TRACKING_CUSTOMERS !== 'undefined' && Array.isArray(TRACKING_CUSTOMERS)) c = TRACKING_CUSTOMERS; } catch (e) {}
    if (!c || !c.length) { try { c = window.__ASA_TRACKING_CUSTOMERS; } catch (e) {} }
    if (!c || !Array.isArray(c)) c = [];
    return c;
  }

  function setCusts(c) {
    try { TRACKING_CUSTOMERS = c; } catch (e) {}
    try { window.__ASA_TRACKING_CUSTOMERS = c; } catch (e) {}
  }

  function dedupeAndApply() {
    var custs = getCusts();
    var bySerial = {};

    custs.forEach(function (c) {
      (c.products || []).forEach(function (p) {
        if (!p) return;
        var s = String(p.serial || '').trim();
        if (!s) return;
        bySerial[s] = Object.assign({}, p);
      });
    });

    try {
      var pack = window.ASA_PRODUCTS || window.__ASA_REMOTE_PRODUCTS || (window.ASA7 && window.ASA7.data && window.ASA7.data.products);
      if (pack && Array.isArray(pack.items)) {
        pack.items.forEach(function (it) {
          if (!it || !it.serial) return;
          var s = String(it.serial).trim();
          var base = bySerial[s] || { serial: s, qty: 1 };
          ['sendDate','returnDate','enterDate','svcLabel','svc','dest','customer','model','partNo','status','expert','phone','requestNo','address','note','qty','packBatch','packLabel','sold','history','templateId','type','series'].forEach(function (f) {
            if (it[f] != null && it[f] !== '') base[f] = it[f];
          });
          bySerial[s] = base;
        });
      }
    } catch (e) {}

    Object.keys(SHIPS).forEach(function (s) {
      var ship = SHIPS[s];
      var row = bySerial[s] || { serial: s, qty: 1 };
      Object.keys(ship).forEach(function (k) { row[k] = ship[k]; });
      row.serial = s;
      row.history = Array.isArray(row.history) ? row.history.slice() : [];
      var has = row.history.some(function (h) { return h && h.date === DATE && String(h.title || '').indexOf('ارسال') >= 0; });
      if (!has) {
        row.history.push({
          date: DATE,
          title: ship.svcLabel.indexOf('امانی') >= 0 ? 'ارسال امانی' : 'ارسال پس از تعمیر',
          desc: s + ' → ' + ship.customer + ' | ' + ship.dest
        });
      }
      bySerial[s] = row;
    });

    var nameMap = {};
    function ensureCust(name) {
      name = String(name || 'متفرقه').trim() || 'متفرقه';
      if (!nameMap[name]) {
        nameMap[name] = { id: 'd' + Math.abs(hash(name)), name: name, products: [] };
      }
      return nameMap[name];
    }
    function hash(str) {
      var h = 0;
      for (var i = 0; i < str.length; i++) h = ((h << 5) - h) + str.charCodeAt(i) | 0;
      return h;
    }

    custs.forEach(function (c) {
      if (c && c.name) ensureCust(c.name);
    });

    Object.keys(bySerial).forEach(function (s) {
      var row = bySerial[s];
      var custName = row.customer;
      if (SHIPS[s]) custName = SHIPS[s].customer;
      if (!custName || String(custName).indexOf('آماده ارسال') >= 0) {
        if (SHIPS[s]) custName = SHIPS[s].customer;
        else custName = 'آسا اترس لیان — آماده ارسال';
      }
      if (SHIPS[s]) custName = SHIPS[s].customer;
      var c = ensureCust(custName);
      row.customer = custName;
      c.products.push(row);
    });

    var out = Object.keys(nameMap).map(function (k) { return nameMap[k]; });
    out = out.filter(function (c) { return (c.products && c.products.length) || String(c.name).indexOf('آماده') >= 0; });

    setCusts(out);

    try { if (typeof __asaInvalidateTrackingSnapshot === 'function') __asaInvalidateTrackingSnapshot(); } catch (e) {}
    try { if (typeof renderTracking === 'function') renderTracking(); } catch (e) {}
    try { if (typeof fillDynamicFilterSubs === 'function') fillDynamicFilterSubs(); } catch (e) {}
    try { if (typeof updateTrackingStats === 'function') updateTrackingStats(); } catch (e) {}

    var found = 0;
    out.forEach(function (c) {
      (c.products || []).forEach(function (p) {
        if (SHIPS[String(p.serial || '')]) found++;
      });
    });
    console.log('[ASA DedupeShip] products=', Object.keys(bySerial).length, 'ships present=', found);
    return found;
  }

  function run() {
    try { dedupeAndApply(); } catch (e) { console.error('[ASA DedupeShip]', e); }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(run, 800); });
  else setTimeout(run, 800);
  setTimeout(run, 2500);
  setTimeout(run, 6000);

  window.addEventListener('asa7-ready', function () { setTimeout(run, 200); });
  window.addEventListener('asa-products-updated', function () { setTimeout(run, 200); });

  window.ASA_DEDUPE_SHIP = run;
})();
