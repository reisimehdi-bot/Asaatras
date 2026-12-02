/* ASA Fix v3 — جستجو + گروه کالا (نمایش اجباری) + موجودی */
(function(){
  'use strict';
  if (window.__ASA_FIX_V3__) return;
  window.__ASA_FIX_V3__ = 1;
  console.log('[ASA Fix v3] starting');

  function $(id){ return document.getElementById(id); }

  function fixSearchLogic(){
    if (typeof runSearch !== 'function') return;
    if (runSearch.__asaPatched) return;

    var originalRunSearch = runSearch;
    window.runSearch = function(){
      var input = $('searchInput');
      var raw = input ? input.value : '';
      if (!raw || !raw.trim()) return originalRunSearch.apply(this, arguments);
      if (typeof searchVariants !== 'function' || typeof haystackForItem !== 'function' || typeof renderTable !== 'function')
        return originalRunSearch.apply(this, arguments);

      try {
        if (typeof closeAllDetails === 'function') closeAllDetails();
        var base = (typeof getCatalogFilteredItems === 'function') ? getCatalogFilteredItems() : (window.SORTED_ITEMS || []);
        var variants = searchVariants(raw);
        var originalNorm = (typeof normalize === 'function') ? normalize(raw) : String(raw).trim().toLowerCase();

        var filteredVariants = variants.filter(function(v){
          if (!v) return false;
          if (v.length <= 2 && originalNorm.length > 2) return false;
          if (v.length <= 3 && /^[a-z0-9]+$/i.test(v) && /[\u0600-\u06FF]/.test(raw) && originalNorm.length > 3) return false;
          return true;
        });
        if (!filteredVariants.length) filteredVariants = [originalNorm];

        var termSets = filteredVariants.map(function(v){ return v.split(/\s+/).filter(Boolean); });
        var filtered = base.filter(function(it){
          var h = haystackForItem(it);
          return termSets.some(function(terms){
            return terms.every(function(t){
              return (typeof termMatchesHaystack === 'function') ? termMatchesHaystack(t, h) : (h.indexOf(t) >= 0);
            });
          });
        });
        renderTable(filtered, true);
        console.log('[ASA Fix] search', raw, '→', filtered.length, 'results');
      } catch (e) {
        console.warn('[ASA Fix] search error', e);
        originalRunSearch.apply(this, arguments);
      }
    };
    window.runSearch.__asaPatched = true;

    var input = $('searchInput');
    if (input && !input.__asaFixBound) {
      input.__asaFixBound = 1;
      input.addEventListener('input', function(){ window.runSearch(); });
      input.addEventListener('keydown', function(e){ if (e.key === 'Enter') window.runSearch(); });
    }
  }

  function fixGroupBox(){
    var box = $('groupBox');
    var header = $('groupHeader');
    var tree = $('groupTree');
    if (!box || !header) return;

    if (!document.body.classList.contains('catalog-mode') &&
        !document.body.classList.contains('tab-customer') &&
        !document.body.classList.contains('tab-equip')) {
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
      var st = window.getComputedStyle(p);
      if (st.overflow === 'hidden' || st.overflowX === 'auto' || st.overflowY === 'hidden') {
        p.style.overflow = 'visible';
      }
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

    header.style.cursor = 'pointer';
    header.onclick = function(e){
      e.preventDefault();
      e.stopPropagation();
      var willOpen = !box.classList.contains('open');
      box.classList.toggle('open', willOpen);
      if (tree) {
        tree.style.display = willOpen ? 'block' : 'none';
        if (willOpen) {
          var rect = tree.getBoundingClientRect();
          if (rect.bottom > window.innerHeight - 8) {
            tree.style.top = 'auto';
            tree.style.bottom = 'calc(100% + 8px)';
          }
        }
      }
      console.log('[ASA Fix] group toggled open=', willOpen);
    };

    if (tree) {
      tree.addEventListener('click', function(e){ e.stopPropagation(); });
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
          console.log('[ASA Fix] inventory updated', updated);
        }
      })
      .catch(function(e){ console.warn('[ASA Fix] inv', e); });
  }

  function boot(){
    fixSearchLogic();
    fixGroupBox();
    setTimeout(loadInventory, 2500);
    [300, 800, 1500, 3000, 6000].forEach(function(ms){
      setTimeout(function(){ fixSearchLogic(); fixGroupBox(); }, ms);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.ASA_fix = function(){ fixSearchLogic(); fixGroupBox(); loadInventory(); };
  console.log('[ASA Fix v3] loaded');
})();
