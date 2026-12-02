/* ASA Fix — تعمیر جستجو + گروه کالا + بارگذاری موجودی */
(function(){
  'use strict';
  if (window.__ASA_FIX_V1__) return;
  window.__ASA_FIX_V1__ = 1;

  function $(id){ return document.getElementById(id); }

  function fixGroupBox(){
    var box = $('groupBox');
    var header = $('groupHeader');
    if (!box || !header) return;

    if (!document.body.classList.contains('catalog-mode') &&
        !document.body.classList.contains('tab-customer')) {
      box.style.display = '';
    }

    header.onclick = function(e){
      e.preventDefault();
      e.stopPropagation();
      box.classList.toggle('open');
    };

    document.addEventListener('click', function(e){
      if (!e.target.closest('#groupBox')) {
        box.classList.remove('open');
      }
    });
  }

  function fixSearch(){
    var input = $('searchInput');
    if (!input) return;

    if (!input.__asaFixBound) {
      input.__asaFixBound = 1;
      input.addEventListener('input', function(){
        if (typeof runSearch === 'function') runSearch();
      });
      input.addEventListener('keydown', function(e){
        if (e.key === 'Enter' && typeof runSearch === 'function') runSearch();
      });
    }
  }

  function loadInventory(){
    if (!navigator.onLine) return;
    if (typeof ITEMS === 'undefined' || !ITEMS || !ITEMS.length) {
      setTimeout(loadInventory, 1000);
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

        if (updated > 0 && typeof renderTable === 'function') {
          try {
            if (document.body.classList.contains('catalog-mode') && typeof getCatalogFilteredItems === 'function')
              renderTable(getCatalogFilteredItems(), false);
            else if (typeof SORTED_ITEMS !== 'undefined')
              renderTable(SORTED_ITEMS, false);
          } catch(e){}
          console.log('[ASA Fix] updated', updated, 'items from inventory.json');
        }
      })
      .catch(function(e){ console.warn('[ASA Fix] inventory', e); });
  }

  function boot(){
    fixGroupBox();
    fixSearch();
    setTimeout(loadInventory, 3000);
    [500, 1500, 3000].forEach(function(ms){
      setTimeout(function(){ fixGroupBox(); fixSearch(); }, ms);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.ASA_fix = function(){ fixGroupBox(); fixSearch(); loadInventory(); };
})();
