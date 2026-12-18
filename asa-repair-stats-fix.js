/* ASA Repair Stats Fix v1 — قانون طلایی برگشتی تعمیر
   مشکل: محصولی که برای تعمیر به شرکت برمی‌گشت، با جابه‌جایی فیلد customer
   به «ورود امانی شرکت» از آمار ارسال/فروش کارفرمای اصلی کسر می‌شد.
   قانون جدید (تک‌منبع):
   - برگشت تعمیر/به‌روزرسانی هرگز customer را عوض نمی‌کند؛ فقط dest/status/history
     را «موقت در انبار شرکت (متعلق به X)» می‌کند و فروش با originalSendDate حفظ می‌شود.
   - اگر customer اشتباهاً «ورود امانی شرکت» شده ولی dest شامل «متعلق به X» است،
     در runtime به X برمی‌گردد.
   - product-dispatch (فروش جدید) و consignment-sends (امانی) بدون دوباره‌کاری
     با TRACKING_CUSTOMERS ادغام می‌شوند؛ هر سریال فقط یک‌بار در یک کارفرما.
   - اولویت ویندوز: file:// + CORS + timeout بالا | موبایل: استایل ریسپانسیو
*/
(function () {
  'use strict';
  if (window.__ASA_REPAIR_FIX_V1__) return;
  window.__ASA_REPAIR_FIX_V1__ = 1;

  var REPAIR_GENERIC = /ورود\s*امانی\s*شرکت|انبار\s*امانی/i;
  var OWNER_RE = /متعلق\s*به\s*([^)）]+)/;

  function ownerFromDest(dest) {
    var m = String(dest || '').match(OWNER_RE);
    if (!m) return '';
    var s = String(m[1] || '').trim().replace(/[)）(（]+.*$/, '').trim();
    // نرمال‌سازی نام‌های رایج
    if (/پالایشگاه\s*3|پالایشگاه\s*۳/.test(s)) return 'پالایشگاه 3';
    if (/پالایشگاه\s*11|پالایشگاه\s*۱۱/.test(s)) return 'پالایشگاه 11';
    if (/مارون/.test(s)) return 'پالایشگاه مارون';
    if (/پارسیان/.test(s)) return 'شرکت پالایش گاز پارسیان';
    if (/پارس\s*جنوبی|انبارهای\s*متمرکز/.test(s)) return 'انبارهای متمرکز پارس جنوبی';
    return s;
  }

  function isRepairItem(p) {
    if (!p) return false;
    if (p.countsAsOutboundSend === false && (p.countsAsSale === true || p.originalSendDate)) return true;
    var s = String(p.svc || p.svcLabel || '');
    if (/ورود/.test(s) && /تعمیر|به‌روز|بروزرسانی|به‌روزرسانی|آپدیت/.test(s)) return true;
    if (/برگشت\s*به\s*شرکت/.test(s) && /تعمیر|به‌روز/.test(s)) return true;
    if (p.atCompanyForSupport === true) return true;
    return false;
  }

  function getCusts() {
    try {
      if (typeof TRACKING_CUSTOMERS !== 'undefined' && Array.isArray(TRACKING_CUSTOMERS) && TRACKING_CUSTOMERS.length) return TRACKING_CUSTOMERS;
    } catch (e) {}
    try {
      if (window.__ASA_TRACKING_CUSTOMERS && Array.isArray(window.__ASA_TRACKING_CUSTOMERS)) return window.__ASA_TRACKING_CUSTOMERS;
    } catch (e) {}
    return [];
  }

  function setCusts(c) {
    try { TRACKING_CUSTOMERS = c; } catch (e) {}
    try { window.__ASA_TRACKING_CUSTOMERS = c; } catch (e) {}
  }

  function buildIndex(custs) {
    var map = {};
    custs.forEach(function (c) {
      (c.products || []).forEach(function (p) {
        var s = String((p && p.serial) || '').trim();
        if (s && !map[s]) map[s] = { row: p, cust: c };
      });
    });
    return map;
  }

  function ensureCust(custs, name) {
    name = String(name || '').trim() || 'متفرقه';
    for (var i = 0; i < custs.length; i++) if (String(custs[i].name || '') === name) return custs[i];
    var c = { id: 'r' + Date.now() + Math.floor(Math.random() * 9999), name: name, products: [] };
    custs.push(c);
    return c;
  }

  function pushHistory(p, entry) {
    try {
      p.history = p.history || [];
      var exists = p.history.some(function (h) { return String(h && h.date || '') === String(entry.date || '') && String(h && h.title || '') === String(entry.title || ''); });
      if (!exists) p.history.push(entry);
    } catch (e) {}
  }

  /* --- اصلاح اصلی: برگرداندن customer اشتباه به مالک واقعی --- */
  function repairCustomerOwnership() {
    var custs = getCusts();
    if (!custs.length) return 0;
    var bySerial = buildIndex(custs);
    var fixed = 0;
    Object.keys(bySerial).forEach(function (serial) {
      var hit = bySerial[serial];
      var p = hit.row, c = hit.cust;
      var owner = ownerFromDest(p.dest);
      // فقط وقتی customer ژنریک است و مالک مشخص است
      if (REPAIR_GENERIC.test(String(c.name || '')) || REPAIR_GENERIC.test(String(p.customer || ''))) {
        if (owner && String(c.name || '') !== owner) {
          var target = ensureCust(custs, owner);
          // انتقال ردیف به مالک واقعی (بدون از دست رفتن تاریخ فروش)
          var idx = (c.products || []).indexOf(p);
          if (idx >= 0) c.products.splice(idx, 1);
          target.products = target.products || [];
          // اگر همان سریال در مقصد هست، ادغام کن
          var dup = null;
          for (var i = 0; i < target.products.length; i++) {
            if (String(target.products[i].serial || '') === serial) { dup = target.products[i]; break; }
          }
          if (dup) {
            // ادغام فیلدهای حیاتی
            if (!dup.originalSendDate && p.originalSendDate) dup.originalSendDate = p.originalSendDate;
            if (!dup.initDate && p.initDate) dup.initDate = p.initDate;
            if (p.history) (p.history || []).forEach(function (h) { pushHistory(dup, h); });
            dup.countsAsSale = true; dup.sold = true; dup.atCompanyForSupport = true;
            if (!dup.dest) dup.dest = p.dest;
            if (!dup.svcLabel) dup.svcLabel = p.svcLabel;
            fixed++;
          } else {
            p.customer = owner;
            target.products.push(p);
            fixed++;
          }
        }
      }
      // تضمین پرچم‌های فروش مادام‌العمر برای اقلام تعمیری
      if (isRepairItem(p)) {
        if (!p.originalSendDate && p.initDate) p.originalSendDate = p.initDate;
        if (p.countsAsSale !== true) { p.countsAsSale = true; fixed++; }
      }
    });
    // پاک‌سازی کارفرمای ژنریک خالی
    for (var i = custs.length - 1; i >= 0; i--) {
      var cc = custs[i];
      if (REPAIR_GENERIC.test(String(cc.name || '')) && !(cc.products || []).length) custs.splice(i, 1);
    }
    if (fixed) {
      setCusts(custs);
      try { if (typeof renderTracking === 'function') renderTracking(); } catch (e) {}
      try { window.dispatchEvent(new CustomEvent('asa-repair-fix-applied', { detail: { n: fixed } })); } catch (e) {}
    }
    return fixed;
  }

  /* --- ادغام امن dispatch / consignment / returns (بدون دوباره‌کاری) --- */
  function mergeDispatchItems(items) {
    if (!items || !items.length) return 0;
    var custs = getCusts();
    if (!custs.length) return 0;
    var bySerial = buildIndex(custs);
    var n = 0;
    items.forEach(function (it) {
      if (!it) return;
      var serial = String(it.serial || '').trim();
      // dispatch بدون سریال (مثل ۶ عددی پالایشگاه هشتم) → فقط اگر ردیف مشابه نیست اضافه کن
      if (!serial) {
        var cname = String(it.customer || it.dest || 'متفرقه').trim();
        var tc = ensureCust(custs, cname);
        var dupRow = (tc.products || []).some(function (p) {
          return String(p.requestNo || '') === String(it.requestNo || '') && String(p.sendDate || '') === String(it.sendDate || '') && Number(p.qty || 0) === Number(it.qty || 0);
        });
        if (!dupRow) {
          var row0 = Object.assign({}, it);
          row0.customer = cname;
          tc.products.push(row0);
          n++;
        }
        return;
      }
      if (bySerial[serial]) {
        var hit = bySerial[serial];
        // فروش جدید روی همان سریال: فقط اگر خالی است پر کن، customer را عوض نکن وقتی تعمیری است
        ['sendDate', 'model', 'type', 'series', 'partNo', 'requestNo', 'qty', 'note', 'status'].forEach(function (f) {
          if (it[f] != null && it[f] !== '' && (hit.row[f] == null || hit.row[f] === '')) hit.row[f] = it[f];
        });
        if (!hit.row.originalSendDate && it.sendDate) hit.row.originalSendDate = it.sendDate;
        n++;
      } else {
        var cn = String(it.customer || it.dest || 'متفرقه').trim() || 'متفرقه';
        var t2 = ensureCust(custs, cn);
        var r = Object.assign({}, it);
        r.customer = cn;
        if (!r.originalSendDate && r.sendDate) r.originalSendDate = r.sendDate;
        t2.products.push(r);
        bySerial[serial] = { row: r, cust: t2 };
        n++;
      }
    });
    if (n) { setCusts(custs); try { if (typeof renderTracking === 'function') renderTracking(); } catch (e) {} }
    return n;
  }

  function mergeConsignmentItems(items) {
    if (!items || !items.length) return 0;
    var custs = getCusts();
    if (!custs.length) return 0;
    var bySerial = buildIndex(custs);
    var n = 0;
    items.forEach(function (it) {
      if (!it) return;
      var serial = String(it.serial || '').trim();
      var isReturn = /برگشت/.test(String(it.status || ''));
      if (!serial) {
        // امانی چندعددی بدون سریال واحد → ردیف مستقل با svc امانی
        var cn0 = String(it.customer || it.dest || 'متفرقه').trim();
        var t0 = ensureCust(custs, cn0);
        var dup0 = (t0.products || []).some(function (p) {
          return String(p.requestNo || '') === String(it.requestNo || '') && String(p.sendDate || '') === String(it.sendDate || '');
        });
        if (!dup0) {
          var rr0 = Object.assign({}, it);
          rr0.customer = cn0;
          rr0.svc = rr0.svc || 'ارسال امانی';
          rr0.svcLabel = rr0.svcLabel || 'ارسال امانی';
          t0.products.push(rr0);
          n++;
        }
        return;
      }
      if (bySerial[serial]) {
        var h = bySerial[serial];
        // برگشت امانی: تاریخ برگشت + وضعیت، بدون جابه‌جایی customer
        if (isReturn && it.returnDate) h.row.returnDate = it.returnDate;
        if (isReturn && it.status) h.row.consignmentStatus = it.status;
        if (it.sendDate && !h.row.sendDate) h.row.sendDate = it.sendDate;
        if (!h.row.originalSendDate && (h.row.sendDate || it.sendDate)) h.row.originalSendDate = h.row.sendDate || it.sendDate;
        pushHistory(h.row, { date: it.returnDate || it.sendDate || '', title: isReturn ? 'برگشت امانی' : 'ارسال امانی', desc: String(it.note || it.customer || '') });
        n++;
      } else {
        var cn = String(it.customer || it.dest || 'متفرقه').trim();
        var t = ensureCust(custs, cn);
        var r = Object.assign({}, it);
        r.customer = cn;
        r.svc = r.svc || 'ارسال امانی';
        r.svcLabel = r.svcLabel || 'ارسال امانی';
        if (!r.originalSendDate && r.sendDate) r.originalSendDate = r.sendDate;
        t.products.push(r);
        bySerial[serial] = { row: r, cust: t };
        n++;
      }
    });
    if (n) { setCusts(custs); try { if (typeof renderTracking === 'function') renderTracking(); } catch (e) {} }
    return n;
  }

  function mergeReturnItems(items) {
    if (!items || !items.length) return 0;
    var custs = getCusts();
    if (!custs.length) return 0;
    var bySerial = buildIndex(custs);
    var n = 0;
    items.forEach(function (it) {
      if (!it) return;
      var serial = String(it.serial || '').trim();
      if (!serial) return;
      var arrived = String(it.arrivedAt || it.returnDate || it.enterDate || '');
      var orig = String(it.originalSendDate || '');
      var purpose = String(it.purpose || it.note || 'ورود جهت تعمیر');
      var destTxt = String(it.location ? (it.customer && !REPAIR_GENERIC.test(it.customer) ? it.customer : '') : '');
      if (bySerial[serial]) {
        // کلید طلایی: customer را عوض نکن!
        var h = bySerial[serial];
        if (orig && !h.row.originalSendDate) h.row.originalSendDate = orig;
        if (!h.row.initDate && orig) h.row.initDate = orig;
        h.row.countsAsSale = true; h.row.sold = true; h.row.atCompanyForSupport = true;
        h.row.countsAsOutboundSend = h.row.countsAsOutboundSend; // دست نزن
        if (!/موقت\s*در\s*انبار\s*شرکت/.test(String(h.row.dest || ''))) {
          var ownerName = String((h.cust && h.cust.name) || h.row.customer || '');
          h.row.dest = (ownerName ? ownerName + ' — ' : '') + 'موقت در انبار شرکت جهت تعمیر (متعلق به ' + (ownerName || 'کارفرما') + ')';
        }
        if (!/ورود|تعمیر|به‌روز/.test(String(h.row.svcLabel || h.row.svc || ''))) {
          h.row.svcLabel = 'ورود امانی — تعمیر';
          h.row.svc = h.row.svc || 'ورود امانی — تعمیر';
        }
        pushHistory(h.row, { date: arrived, title: 'ورود جهت تعمیر', desc: purpose + ' — فروش اولیه ' + (orig || h.row.originalSendDate || '') + ' حفظ شد' });
        if (Array.isArray(it.history)) it.history.forEach(function (hh) { pushHistory(h.row, hh); });
        n++;
      } else {
        // سریال جدید که در محصولات نیست: زیر مالک واقعی یا ورود امانی شرکت
        var owner2 = ownerFromDest(it.dest || it.location || '') || String(it.from || '').trim();
        if (REPAIR_GENERIC.test(owner2)) owner2 = '';
        var cn = owner2 || String(it.customer || 'ورود امانی شرکت').trim();
        // اگر ژنریک است ولی dest مالک دارد، همان مالک
        var od = ownerFromDest((it.dest || '') + ' ' + (it.location || ''));
        if (od) cn = od;
        // پالایشگاه ۳ پیش‌فرض برای سری ۰۰۱ بدون مالک (طبق دیتای فعلی)
        if (REPAIR_GENERIC.test(cn) && !od) cn = 'ورود امانی شرکت';
        var t = ensureCust(custs, cn);
        var r = {
          serial: serial,
          model: it.model || 'آشکارساز',
          type: it.type || '', series: it.series || '', partNo: it.partNo || '',
          svc: 'ورود امانی — تعمیر', svcLabel: 'ورود امانی — تعمیر',
          sendDate: orig || arrived, dest: (cn !== 'ورود امانی شرکت' ? cn + ' — ' : '') + 'موقت در انبار شرکت جهت تعمیر (متعلق به ' + cn + ')',
          qty: it.qty || 1, customer: cn, requestNo: it.requestNo || '',
          originalSendDate: orig || arrived, initDate: orig || arrived, initSerial: serial,
          countsAsSale: true, sold: true, atCompanyForSupport: true, countsAsOutboundSend: false,
          history: [{ date: orig || '', title: 'ارسال اولیه', desc: serial + ' — فروش اولیه حفظ شد' }, { date: arrived, title: 'ورود جهت تعمیر', desc: purpose }]
        };
        if (Array.isArray(it.history)) r.history = it.history.slice();
        t.products.push(r);
        bySerial[serial] = { row: r, cust: t };
        n++;
      }
    });
    if (n) { setCusts(custs); try { if (typeof renderTracking === 'function') renderTracking(); } catch (e) {} }
    return n;
  }

  /* --- شنونده ایونت‌های لودر + کش لوکال --- */
  function tryMergeFromCache() {
    var n = 0;
    try {
      var d = JSON.parse(localStorage.getItem('asa_remote_product_dispatch_v1') || 'null');
      if (d && d.items) n += mergeDispatchItems(d.items);
    } catch (e) {}
    try {
      var c = JSON.parse(localStorage.getItem('asa_remote_consignment_sends_v1') || 'null');
      if (c && c.items) n += mergeConsignmentItems(c.items);
    } catch (e) {}
    try {
      var r = JSON.parse(localStorage.getItem('asa_remote_product_returns_v1') || 'null');
      if (r && r.items) n += mergeReturnItems(r.items);
    } catch (e) {}
    try {
      if (window.__ASA_REMOTE_PRODUCTDISPATCH && window.__ASA_REMOTE_PRODUCTDISPATCH.items) n += mergeDispatchItems(window.__ASA_REMOTE_PRODUCTDISPATCH.items);
    } catch (e) {}
    try {
      if (window.__ASA_REMOTE_CONSIGNMENTSENDS && window.__ASA_REMOTE_CONSIGNMENTSENDS.items) n += mergeConsignmentItems(window.__ASA_REMOTE_CONSIGNMENTSENDS.items);
    } catch (e) {}
    try {
      if (window.__ASA_REMOTE_PRODUCTRETURNS && window.__ASA_REMOTE_PRODUCTRETURNS.items) n += mergeReturnItems(window.__ASA_REMOTE_PRODUCTRETURNS.items);
    } catch (e) {}
    n += repairCustomerOwnership();
    return n;
  }

  // API عمومی برای لودرها
  window.__ASA_UNIFIED_MERGE__ = {
    dispatch: mergeDispatchItems,
    consignment: mergeConsignmentItems,
    returns: mergeReturnItems,
    repairOwnership: repairCustomerOwnership,
    mergeAll: tryMergeFromCache
  };

  window.addEventListener('asa-product-dispatch-updated', function (e) {
    try { var d = (e && e.detail && e.detail.data) || window.__ASA_REMOTE_PRODUCTDISPATCH; if (d && d.items) mergeDispatchItems(d.items); } catch (err) {}
    setTimeout(repairCustomerOwnership, 300);
  });
  window.addEventListener('asa-consignment-sends-updated', function (e) {
    try { var d = (e && e.detail && e.detail.data) || window.__ASA_REMOTE_CONSIGNMENTSENDS; if (d && d.items) mergeConsignmentItems(d.items); } catch (err) {}
    setTimeout(repairCustomerOwnership, 300);
  });
  window.addEventListener('asa-product-returns-updated', function (e) {
    try { var d = (e && e.detail && e.detail.data) || window.__ASA_REMOTE_PRODUCTRETURNS; if (d && d.items) mergeReturnItems(d.items); } catch (err) {}
    setTimeout(repairCustomerOwnership, 300);
  });
  window.addEventListener('asa-products-updated', function () { setTimeout(repairCustomerOwnership, 400); });
  window.addEventListener('asa-bootstrap-done', function () { setTimeout(tryMergeFromCache, 600); });

  function boot() {
    // چند نوبت تا inflate سنگین Stage-A تمام شود (موبایل ضعیف / ویندوز file://)
    [1200, 3000, 7000, 15000].forEach(function (ms) { setTimeout(tryMergeFromCache, ms); });
    setTimeout(repairCustomerOwnership, 900);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  /* --- استایل ویندوز + موبایل (شاخه‌ها/فیلترها/جدول) --- */
  (function injectCss() {
    if (document.getElementById('asa-repair-fix-css')) return;
    var css = [
      '/* ASA Repair Fix: Windows priority + mobile */',
      'body{-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}',
      '#trkFilterZone,.trk-filter-zone{scrollbar-width:thin}',
      '#trkFilterZone::-webkit-scrollbar,.trk-filter-zone::-webkit-scrollbar{height:8px;width:8px}',
      '@media (pointer:coarse){',
      ' #trackingPanel .trk-hero-btn{min-height:44px!important}',
      ' #trkFilterZone label.trk-sub,#trackingPanel label.trk-sub{min-height:44px!important}',
      '}',
      '@media (max-width:768px){',
      ' #trackingPanel .trk-search-wrap{flex-direction:column!important}',
      ' #trackingPanel .trk-search-bar{flex-basis:auto!important;width:100%!important}',
      ' #trackingPanel .trk-hero-actions{width:100%!important}',
      ' #trackingPanel .trk-hero-btn{flex:1 1 46%!important;justify-content:center!important}',
      ' #trkFilterZone .trk-filter-row,#trackingPanel .trk-filter-row{overflow-x:auto!important;flex-wrap:nowrap!important;-webkit-overflow-scrolling:touch!important;padding-bottom:6px!important}',
      ' #trkFilterZone .trk-fbox-head,#trackingPanel .trk-fbox-head{flex:0 0 auto!important}',
      ' #trkCustomerList{overflow-x:auto!important;-webkit-overflow-scrolling:touch!important}',
      ' #trkCustomerList table{min-width:640px!important}',
      ' #equipPanel #eqTable{min-width:620px!important}',
      ' #equipPanel .eq-table-wrap{overflow-x:auto!important;-webkit-overflow-scrolling:touch!important}',
      ' .trk-an-cards{grid-template-columns:repeat(2,1fr)!important}',
      ' #reportsModal .reports-box{width:96vw!important;max-width:96vw!important}',
      '}',
      '@media (min-width:769px){',
      ' #trkFilterZone .trk-filter-row{flex-wrap:wrap!important}',
      '}',
      '@media (-ms-high-contrast:active),(-ms-high-contrast:none){',
      ' #trkCustomerList table{table-layout:auto!important}',
      '}'
    ].join('\n');
    var st = document.createElement('style');
    st.id = 'asa-repair-fix-css';
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  })();

  console.log('[ASA Repair Fix v1] ready — returns never deduct sales; dispatch/consignment unified');
})();
