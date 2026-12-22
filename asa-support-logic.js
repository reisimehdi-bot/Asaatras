/* ASA Support vs New-Send Logic v1
 * قانون کسب‌وکار (ثابت برای همه شاخه/آمار/گزارش):
 * - بازگشت برای تعمیر / به‌روزرسانی / ارسال مجدد پس از تعمیر = فرایند پشتیبانی
 * - این‌ها «ارسال محصول جدید» نیستند و در آمار ارسال جدید شمرده نمی‌شوند
 * - فروش اولیهٔ محصول در تاریخ اصلی حفظ می‌شود (مادام‌العمر)
 * - فقط ارسال واقعی محصول جدید + ارسال امانی خروجی جدید در آمار/شاخه ارسال
 */
(function () {
  if (window.__ASA_SUPPORT_LOGIC_V1__) return;
  window.__ASA_SUPPORT_LOGIC_V1__ = 1;

  var DATE_AMANI = '1405/09/25';
  var AMANI_SERIAL = 'RS-FL3100H-003-UI-0010';
  var REPAIR_SERIALS = {
    'RS-FL3100H-001-IU-0016': 'پالایشگاه 3',
    'RS-FL3100H-001-IU-0017': 'پالایشگاه 3',
    'RS-FL3100H-001-IU-0025': 'پالایشگاه 3',
    'RS-FL3100H-001-IU-0107': 'پالایشگاه 3',
    'RS-FL3100H-001-IU-0114': 'پالایشگاه 3',
    'RS-FL3100H-001-IU-0180': 'پالایشگاه 3',
    'RS-FL3100H-001-IU-0183': 'پالایشگاه 3',
    'RS-FL3100H-001-IU-0185': 'پالایشگاه 3',
    'RS-FL3100H-001-IU-0189': 'پالایشگاه 3',
    'RS-FL3100H-001-IU-0060': 'پالایشگاه 3',
    'RS-FL3100H-001-IU-0220': 'نفت و گاز مارون'
  };

  function S(p) { return String((p && (p.svcLabel || p.svc)) || ''); }
  function D(p) { return String((p && p.dest) || ''); }
  function histText(h) {
    return String((h && h.title) || '') + ' ' + String((h && h.desc) || '');
  }

  function isSupportProcessText(t) {
    t = String(t || '');
    if (/ورود\s*امانی|ورود\s*جهت\s*تعمیر|برگشت\s*به\s*شرکت|بازگشت\s*برای\s*تعمیر/.test(t)) return true;
    if (/تحویل\s*پس\s*از\s*تعمیر|ارسال\s*مجدد\s*پس\s*از\s*(تعمیر|پشتیبانی|به‌روز)/.test(t)) return true;
    if (/پس\s*از\s*تعمیر\s*و\s*به‌روزرسانی/.test(t)) return true;
    if (/پشتیبانی\s*و\s*تعمیر|تعمیر\s*و\s*به‌روزرسانی/.test(t) && /ارسال|تحویل|ورود|برگشت/.test(t)) return true;
    return false;
  }

  function isSupportProcessProduct(p) {
    if (!p) return false;
    var serial = String(p.serial || '').trim();
    if (REPAIR_SERIALS[serial]) {
      var s = S(p);
      if (!/ارسال\s*امانی/.test(s)) return true;
    }
    if (typeof isRepairAtCompanyProduct === 'function' && isRepairAtCompanyProduct(p)) return true;
    if (typeof isAtCompanyForSupport === 'function' && isAtCompanyForSupport(p)) return true;
    if (isSupportProcessText(S(p) + ' ' + D(p))) return true;
    var hist = Array.isArray(p.history) ? p.history : [];
    if (hist.length) {
      var last = hist[hist.length - 1];
      if (isSupportProcessText(histText(last))) {
        var sd = String(p.sendDate || p.send_date || '');
        if (!sd || sd === String(last.date || '')) return true;
      }
    }
    return false;
  }

  function isOutboundAmaniProductFixed(p, custOverride) {
    if (!p) return false;
    var s = S(p);
    if (/ورود\s*امانی|ورود\s*جهت/.test(s)) return false;
    if (isSupportProcessProduct(p) && !/ارسال\s*امانی/.test(s)) return false;
    if (/ارسال\s*امانی/.test(s)) return true;
    if (/امانی\s*—\s*نصب|امانی\s*جهت\s*تست/.test(s)) return true;
    if (String(p.serial || '').trim() === AMANI_SERIAL && /امانی/.test(s)) return true;
    try {
      if (typeof window.__ASA_ORIG_isOutboundAmaniProduct === 'function') {
        if (!isSupportProcessProduct(p)) {
          return window.__ASA_ORIG_isOutboundAmaniProduct(p, custOverride);
        }
      }
    } catch (e) {}
    var cust = String(custOverride || p.customer || p.dest || '');
    if (/پالایشگاه\s*7|پالایشگاه\s*۷|پالایشگاه\s*هفت/.test(cust) && /امانی|ارسال|نصب/.test(s) && !/ورود|تعمیر/.test(s)) return true;
    return false;
  }

  function isOutboundSendProductFixed(p) {
    if (!p) return false;
    var s = S(p);
    var code = String(p.svc || '');
    var d = D(p);

    if (isSupportProcessProduct(p)) return false;
    if (/تحویل\s*پس\s*از\s*تعمیر/.test(s)) return false;
    if (/ارسال\s*مجدد\s*پس\s*از/.test(s)) return false;

    if (typeof isInboundAmaniSvc === 'function' && isInboundAmaniSvc(s)) return false;
    if (typeof isRepairAtCompanyProduct === 'function' && isRepairAtCompanyProduct(p)) return false;
    if (/amani-repair|amani-update/.test(code)) return false;
    if (/ورود\s*امانی/.test(s)) return false;
    if (/ورود/.test(s) && /تعمیر|به‌روز|بروزرسانی|به‌روزرسانی|آپدیت/.test(s)) return false;
    if (/موقت\s*در\s*انبار\s*شرکت/.test(d) && /تعمیر|به‌روز|بروزرسانی|به‌روزرسانی/.test(s + d)) return false;

    if (isOutboundAmaniProductFixed(p)) return true;
    if (!(p.sendDate || p.send_date)) return false;
    if (isSupportProcessText(s)) return false;
    return true;
  }

  function getSaleSendDateFixed(p) {
    if (!p) return '';
    if (p.originalSendDate) return String(p.originalSendDate).trim();
    if (p.saleDate) return String(p.saleDate).trim();
    var hist = Array.isArray(p.history) ? p.history : [];
    for (var i = 0; i < hist.length; i++) {
      var h = hist[i] || {};
      var t = histText(h);
      if (isSupportProcessText(t)) continue;
      if (/ورود\s*امانی|ورود\s*جهت|تعمیر|به‌روزرسانی\s*و\s*تعمیر/.test(t)) continue;
      if (/ارسال|مازاد|تحویل|فروش|سفارش|تولید جدید/.test(t) && h.date) {
        if (/پس\s*از\s*تعمیر|مجدد\s*پس\s*از|پشتیبانی/.test(t)) continue;
        return String(h.date).trim();
      }
    }
    if (typeof isAtCompanyForSupport === 'function' && isAtCompanyForSupport(p)) {
      if (p.initDate) return String(p.initDate).trim();
    }
    var sd = String(p.sendDate || p.send_date || '').trim();
    if (sd && isSupportProcessProduct(p)) {
      if (p.initDate) return String(p.initDate).trim();
      for (var j = 0; j < hist.length; j++) {
        var hj = hist[j];
        if (hj && hj.date && !isSupportProcessText(histText(hj))) return String(hj.date).trim();
      }
      return '';
    }
    return sd || String(p.initDate || '').trim();
  }

  function countsAsSaleSendFixed(p) {
    if (!p) return false;
    if (p.countsAsSale === true || p.sold === true) return true;
    if (p.originalSendDate || p.saleDate) return true;

    var hist = Array.isArray(p.history) ? p.history : [];
    var hasRealSale = hist.some(function (h) {
      var t = histText(h);
      if (isSupportProcessText(t)) return false;
      return /ارسال|تحویل|فروش|مازاد|سفارش|تولید\s*جدید/.test(t) && !/پس\s*از\s*تعمیر|مجدد\s*پس\s*از/.test(t);
    });
    if (hasRealSale) return true;

    if (isSupportProcessProduct(p)) return true;

    var s = S(p);
    if (isOutboundAmaniProductFixed(p)) return true;
    if (isOutboundSendProductFixed(p)) return true;
    if (/ارسال|فروش|مازاد|عدم\s*برگشت|تولید\s*جدید/.test(s) && !isSupportProcessText(s)) return true;

    var od = getSaleSendDateFixed(p);
    if (od && od !== '—' && od !== '-') {
      if (typeof isReadyCustomer === 'function' && isReadyCustomer(p.customer || p.dest || '')) {
        return hist.some(function (h) {
          var t = histText(h);
          return /ارسال|تحویل|فروش|مازاد/.test(t) && !isSupportProcessText(t);
        });
      }
      return true;
    }
    return false;
  }

  function productSalesEventDateFixed(p) {
    return getSaleSendDateFixed(p) || (typeof productEventDate === 'function' ? productEventDate(p) : '');
  }

  function sanitizeRepairData() {
    var custs = null;
    try {
      if (typeof TRACKING_CUSTOMERS !== 'undefined' && Array.isArray(TRACKING_CUSTOMERS))
        custs = TRACKING_CUSTOMERS;
    } catch (e) {}
    if (!custs || !custs.length) {
      try { custs = window.__ASA_TRACKING_CUSTOMERS; } catch (e) {}
    }
    if (!custs || !Array.isArray(custs)) return 0;

    var n = 0;
    custs.forEach(function (c) {
      (c.products || []).forEach(function (p) {
        if (!p) return;
        var serial = String(p.serial || '').trim();
        if (!REPAIR_SERIALS[serial]) return;
        if (p.sendDate || p.send_date) {
          try { delete p.sendDate; } catch (e) { p.sendDate = ''; }
          try { delete p.send_date; } catch (e) { p.send_date = ''; }
          n++;
        }
        p.svc = 'تحویل پس از تعمیر و به‌روزرسانی';
        p.svcLabel = 'تحویل پس از تعمیر و به‌روزرسانی';
        p.supportReceived = true;
        p.atCompanyForSupport = false;
        p.status = p.status || 'نصب‌شده';
        if (!p.customer || String(p.customer).indexOf('آماده') >= 0) {
          p.customer = REPAIR_SERIALS[serial];
        }
        if (Array.isArray(p.history)) {
          p.history.forEach(function (h) {
            if (!h) return;
            if (h.date === DATE_AMANI && /ارسال/.test(String(h.title || '')) && !/امانی/.test(String(h.title || ''))) {
              h.title = 'تحویل پس از تعمیر';
              h.desc = serial + ' | فرایند پشتیبانی — در آمار ارسال جدید نیست';
            }
          });
        }
      });
    });

    custs.forEach(function (c) {
      (c.products || []).forEach(function (p) {
        if (!p || String(p.serial || '').trim() !== AMANI_SERIAL) return;
        p.svc = 'ارسال امانی — نصب جهت تست';
        p.svcLabel = 'ارسال امانی — نصب جهت تست';
        p.sendDate = DATE_AMANI;
        p.status = 'امانی';
        p.supportReceived = false;
      });
    });

    try { TRACKING_CUSTOMERS = custs; } catch (e) {}
    try { window.__ASA_TRACKING_CUSTOMERS = custs; } catch (e) {}
    return n;
  }

  try {
    if (typeof isOutboundAmaniProduct === 'function' && !window.__ASA_ORIG_isOutboundAmaniProduct) {
      window.__ASA_ORIG_isOutboundAmaniProduct = isOutboundAmaniProduct;
    }
  } catch (e) {}

  window.isSupportProcessProduct = isSupportProcessProduct;
  window.isOutboundSendProduct = isOutboundSendProductFixed;
  window.isOutboundAmaniProduct = isOutboundAmaniProductFixed;
  window.countsAsSaleSend = countsAsSaleSendFixed;
  window.getSaleSendDate = getSaleSendDateFixed;
  window.productSalesEventDate = productSalesEventDateFixed;

  function applyAll() {
    var cleaned = 0;
    try { cleaned = sanitizeRepairData(); } catch (e) {}
    try { if (typeof __asaInvalidateTrackingSnapshot === 'function') __asaInvalidateTrackingSnapshot(); } catch (e) {}
    try { if (typeof syncCustomerLastSendDates === 'function') syncCustomerLastSendDates(); } catch (e) {}
    try { if (typeof renderTracking === 'function') renderTracking(); } catch (e) {}
    try { if (typeof updateTrackingStats === 'function') updateTrackingStats(); } catch (e) {}
    console.log('[ASA SupportLogic v1] overrides active; sanitized repair sendDates=', cleaned);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(applyAll, 2000); });
  } else {
    setTimeout(applyAll, 2000);
  }
  setTimeout(applyAll, 5000);

  window.ASA_APPLY_SUPPORT_LOGIC = applyAll;
})();
