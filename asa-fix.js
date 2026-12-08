/* ASA Fix v3 — جستجو + گروه کالا (نمایش اجباری) + موجودی */
(function () {
  'use strict';
  if (window.__ASA_FIX_V3__) return;
  window.__ASA_FIX_V3__ = 1;

  function qs(s, r) { return (r || document).querySelector(s); }
  function qsa(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  /* --- گروه کالا: همیشه visible --- */
  function forceGroupVisible() {
    qsa('[data-col="group"], .col-group, th[data-key="group"], td[data-key="group"]').forEach(function (el) {
      el.style.display = '';
      el.style.visibility = 'visible';
      el.hidden = false;
    });
  }

  /* --- جستجو سریع‌تر --- */
  function patchSearch() {
    var input = qs('#searchInput, #invSearch, input[type="search"], .search-box input');
    if (!input || input.__asaPatched) return;
    input.__asaPatched = 1;
    var t;
    input.addEventListener('input', function () {
      clearTimeout(t);
      t = setTimeout(function () {
        try {
          if (typeof window.filterItems === 'function') window.filterItems();
          else if (typeof window.applyFilters === 'function') window.applyFilters();
        } catch (e) {}
      }, 120);
    });
  }

  /* --- موجودی: عدد فارسی به انگلیسی در فیلتر --- */
  function toEnDigits(s) {
    if (!s) return s;
    var fa = '۰۱۲۳۴۵۶۷۸۹';
    return String(s).replace(/[۰-۹]/g, function (d) { return fa.indexOf(d); });
  }

  function boot() {
    forceGroupVisible();
    patchSearch();
    setTimeout(forceGroupVisible, 800);
    setTimeout(forceGroupVisible, 2500);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  var mo = new MutationObserver(function () { forceGroupVisible(); });
  if (document.body) mo.observe(document.body, { childList: true, subtree: true, attributes: true });
})();
