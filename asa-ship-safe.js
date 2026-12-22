/* ASA Ship Safe v4 — فقط ۱ امانی خروجی؛ ۱۱ تعمیر بدون آمار ارسال */
(function () {
  if (window.__ASA_SHIP_SAFE_V4__) return;
  window.__ASA_SHIP_SAFE_V4__ = 1;
  window.__ASA_SHIP_SAFE_V3__ = 1;
  window.__ASA_DEDUPE_SHIP_V1__ = 1;
  window.__ASA_DEDUPE_SHIP_V2__ = 1;
  window.__ASA_SHIP_PATCH_V3__ = 1;

  var DATE = '1405/09/25';

  /* فقط این یکی ارسال امانی جدید است */
  var AMANI = {
    serial: 'RS-FL3100H-UI-003-0010',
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
  };

  /* این‌ها تعمیر شده‌اند — نزد کارفرما، بدون sendDate */
  var REPAIRS = {};
  [
    'RS-FL3100H-001-IU-0016','RS-FL3100H-001-IU-0017','RS-FL3100H-001-IU-0025',
    'RS-FL3100H-001-IU-0107','RS-FL3100H-001-IU-0114','RS-FL3100H-001-IU-0180',
    'RS-FL3100H-001-IU-0183','RS-FL3100H-001-IU-0185','RS-FL3100H-001-IU-0189',
    'RS-FL3100H-001-IU-0060'
  ].forEach(function (s) {
    REPAIRS[s] = {
      customer: 'پالایشگاه 3',
      dest: 'پارس جنوبی پالایشگاه 3',
      supportReceived: true,
      atCompanyForSupport: false,
      status: 'نصب‌شده',
      svc: 'تحویل پس از تعمیر و به‌روزرسانی',
      svcLabel: 'تحویل پس از تعمیر و به‌روزرسانی'
    };
  });
  REPAIRS['RS-FL3100H-001-IU-0220'] = {
    customer: 'نفت و گاز مارون',
    dest: 'اهواز نفت و گاز مارون ایستگاه کوپال آماک',
    supportReceived: true,
    atCompanyForSupport: false,
    status: 'نصب‌شده',
    svc: 'تحویل پس از تعمیر و به‌روزرسانی',
    svcLabel: 'تحویل پس از تعمیر و به‌روزرسانی'
  };

  
  // alias UI forms for same serial numbers (guide mixed IU/UI)
  ['0017','0025','0107','0114','0180','0183','0185'].forEach(function(tail){
    var iu = 'RS-FL3100H-001-IU-' + tail;
    var ui = 'RS-FL3100H-001-UI-' + tail;
    if (REPAIRS[iu] && !REPAIRS[ui]) REPAIRS[ui] = Object.assign({}, REPAIRS[iu]);
    if (REPAIRS[ui] && !REPAIRS[iu]) REPAIRS[iu] = Object.assign({}, REPAIRS[ui]);
  });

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

  function moveTo(custs, serial, targetName, fields, histTitle, histDesc) {
    var index = null;
    var fromCust = null;
    custs.forEach(function (c) {
      (c.products || []).forEach(function (p) {
        if (String((p && p.serial) || '').trim() === serial) {
          index = p;
          fromCust = c;
        }
      });
    });

    var row = index;
    if (!row) {
      row = { serial: serial, qty: 1, history: [] };
    }

    Object.keys(fields).forEach(function (k) { row[k] = fields[k]; });
    row.serial = serial;

    // حذف sendDate برای تعمیرها (صریح)
    if (!fields.sendDate) {
      try { delete row.sendDate; } catch (e) { row.sendDate = ''; }
      try { delete row.send_date; } catch (e) { row.send_date = ''; }
    }

    row.history = Array.isArray(row.history) ? row.history.slice() : [];
    // پاک کردن تاریخچه ارسال اشتباه برای تعمیرها
    if (!fields.sendDate) {
      row.history = row.history.filter(function (h) {
        return !(h && h.date === DATE && String(h.title || '').indexOf('ارسال') >= 0);
      });
    }
    var has = row.history.some(function (h) {
      return h && h.date === DATE && String(h.title || '') === histTitle;
    });
    if (!has) {
      row.history.push({ date: DATE, title: histTitle, desc: histDesc });
    }

    if (fromCust && String(fromCust.name || '') !== targetName) {
      fromCust.products = (fromCust.products || []).filter(function (p) {
        return String((p && p.serial) || '') !== serial;
      });
    }

    var target = ensureCust(custs, targetName);
    target.products = target.products || [];
    var exists = target.products.some(function (p) {
      return String((p && p.serial) || '') === serial;
    });
    if (!exists) target.products.push(row);
    else {
      // همان ردیف را به‌روز کن
      for (var i = 0; i < target.products.length; i++) {
        if (String(target.products[i].serial || '') === serial) {
          target.products[i] = row;
          break;
        }
      }
    }
    row.customer = targetName;
    return true;
  }

  function patchOnly() {
    if (done) return 0;
    var custs = getCusts();
    if (!custs) return 0;

    var n = 0;

    // 1) فقط امانی
    if (moveTo(
      custs,
      AMANI.serial,
      AMANI.customer,
      {
        dest: AMANI.dest,
        sendDate: AMANI.sendDate,
        requestNo: AMANI.requestNo,
        partNo: AMANI.partNo,
        supportReceived: false,
        atCompanyForSupport: false,
        status: AMANI.status,
        svc: AMANI.svc,
        svcLabel: AMANI.svcLabel,
        sold: false
      },
      'ارسال امانی',
      AMANI.serial + ' → ' + AMANI.customer + ' | ' + AMANI.dest
    )) n++;

    // از آماده ارسال حذف شود
    custs.forEach(function (c) {
      if (String(c.name || '').indexOf('آماده ارسال') < 0) return;
      c.products = (c.products || []).filter(function (p) {
        return String((p && p.serial) || '') !== AMANI.serial;
      });
    });

    // 2) یازده تعمیر — بدون sendDate
    Object.keys(REPAIRS).forEach(function (serial) {
      var r = REPAIRS[serial];
      if (moveTo(
        custs,
        serial,
        r.customer,
        {
          dest: r.dest,
          supportReceived: true,
          atCompanyForSupport: false,
          status: r.status,
          svc: r.svc,
          svcLabel: r.svcLabel
          // عمداً sendDate نیست
        },
        'تحویل پس از تعمیر',
        serial + ' → ' + r.customer + ' | تعمیر شد — در آمار ارسال جدید نیست'
      )) n++;
    });

    try { TRACKING_CUSTOMERS = custs; } catch (e) {}
    try { window.__ASA_TRACKING_CUSTOMERS = custs; } catch (e) {}

    done = true;

    try { if (typeof __asaInvalidateTrackingSnapshot === 'function') __asaInvalidateTrackingSnapshot(); } catch (e) {}
    try { if (typeof renderTracking === 'function') renderTracking(); } catch (e) {}
    try { if (typeof updateTrackingStats === 'function') updateTrackingStats(); } catch (e) {}

    console.log('[ASA ShipSafe v4] amani=1, repairs=', Object.keys(REPAIRS).length, 'touched=', n);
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
