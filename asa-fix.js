/* ASA Fix v5 — 2026-12-17
 * هماهنگ با index امروز: جستجو را دوباره bind نکن (دوباره‌رندر = کندی)
 * فقط گروه کالا + همگام موجودی از inventory.json
 */
(function(){
  'use strict';
  if (window.__ASA_FIX_V5__) return;
  window.__ASA_FIX_V5__ = 1;
  console.log('[ASA Fix v5] starting (no dual search bind)');

  function $(id){ return document.getElementById(id); }

  function fixGroupBox(){
    var box = $('groupBox');
    var header = $('groupHeader');
    var tree = $('groupTree');
    if (!box || !header) return;

    if (!document.body.classList.contains('catalog-mode') &&
        !document.body.classList.contains('tab-customer') &&
        !document.body.classList.contains('tab-equip') &&
        !document.body.classList.contains('tab-bom')) {
      box.style.setProperty('display', 'block', 'important');
      box.style.visibility = 'visible';
      box.style.pointerEvents = 'auto';
      box.style.position = 'relative';
      box.style.zIndex = '200';
      box.style.overflow = 'visible';
    }

    var p = box.parentElement;
    var depth = 0;
    while (p && depth < 6) {
      try {
        var st = window.getComputedStyle(p);
        if (st.overflow === 'hidden' || st.overflowY === 'hidden') {
          /* فقط در حالت انبار ریشه؛ تب‌های دیگر را خراب نکن */
          if (!document.body.classList.contains('tab-bom') &&
              !document.body.classList.contains('tab-customer') &&
              !document.body.classList.contains('tab-equip')) {
            p.style.overflow = 'visible';
          }
        }
      } catch(e){}
      p = p.parentElement;
      depth++;
    }

    if (tree) {
      tree.style.zIndex = '9999';
      tree.style.position = 'absolute';
      tree.style.top = 'calc(100% + 8px)';
      tree.style.right = '0';
      tree.style.left = 'auto';
      tree.style.minWidth = '280px';
      tree.style.maxHeight = '70vh';
      tree.style.overflowY = 'auto';
    }

    if (header.__asaGroupBound) return;
    header.__asaGroupBound = 1;
    header.style.cursor = 'pointer';
    header.addEventListener('click', function(e){
      e.preventDefault();
      e.stopPropagation();
      var willOpen = !box.classList.contains('open');
      box.classList.toggle('open', willOpen);
      if (tree) {
        tree.style.display = willOpen ? 'block' : 'none';
      }
    });
    if (tree) {
      tree.addEventListener('click', function(e){ e.stopPropagation(); });
    }
  }

  function loadInventory(){
    if (!navigator.onLine) return;
    if (typeof ITEMS === 'undefined' || !ITEMS || !ITEMS.length) {
      setTimeout(loadInventory, 1500);
      return;
    }
    fetch('./inventory.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function(r){ return r.json(); })
      .then(function(data){
        if (!data || !data.items) return;
        var map = {};
        data.items.forEach(function(it){
          if (it && it.code) map[String(it.code).trim()] = it;
        });
        var updated = 0;
        function upd(arr){
          if (!arr) return;
          arr.forEach(function(item){
            if (!item || !item.code) return;
            var src = map[String(item.code)];
            if (!src) return;
            var ch = false;
            if (src.stock != null && Number(item.stock) !== Number(src.stock)) {
              item.stock = Number(src.stock); ch = true;
            }
            if (src.price != null && src.price !== '' && Number(item.price) !== Number(src.price)) {
              item.price = Number(src.price); ch = true;
            }
            if (ch) updated++;
          });
        }
        upd(ITEMS);
        if (typeof SORTED_ITEMS !== 'undefined') upd(SORTED_ITEMS);
        if (typeof EMBEDDED_DATA !== 'undefined') upd(EMBEDDED_DATA);
        if (updated > 0) {
          try { window.__ASA_WH_INDEX = null; window.__ASA_WH_HAY_GEN = (window.__ASA_WH_HAY_GEN|0)+1; }catch(e){}
          if (typeof renderTable === 'function') {
            try {
              if (document.body.classList.contains('catalog-mode') && typeof getCatalogFilteredItems === 'function')
                renderTable(getCatalogFilteredItems(), false);
              else if (typeof SORTED_ITEMS !== 'undefined')
                renderTable(SORTED_ITEMS, false);
            } catch(e){}
          }
          console.log('[ASA Fix] inventory updated', updated);
        }
      })
      .catch(function(e){ console.warn('[ASA Fix] inv', e); });
  }

  function boot(){
    fixGroupBox();
    setTimeout(loadInventory, 2500);
    [500, 1500].forEach(function(ms){
      setTimeout(fixGroupBox, ms);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.ASA_fix = function(){ fixGroupBox(); loadInventory(); };
  console.log('[ASA Fix v5] loaded');
})();
