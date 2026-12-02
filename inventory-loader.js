/* ASA Inventory Loader v3 — موجودی و قیمت از inventory.json
   برای همه آیتم‌ها. جستجو را خراب نمی‌کند. */
(function(){
  'use strict';
  if (window.__ASA_INV_LOADER_V3__) return;
  window.__ASA_INV_LOADER_V3__ = 1;

  var INV_URL = './inventory.json';
  var POLL_MS = 4 * 60 * 1000;
  var lastHash = '';
  var tries = 0;

  function toast(msg, icon, ms){
    try {
      if (typeof window.showToast === 'function') {
        window.showToast(msg, icon || '📦', ms || 3200);
        return;
      }
    } catch(e){}
    var t = document.getElementById('toastCopy') || document.getElementById('asaUpdateToast');
    if (t) {
      var tx = document.getElementById('asaToastText');
      if (tx) tx.textContent = msg;
      else t.textContent = (icon ? icon + ' ' : '') + msg;
      t.style.display = 'flex';
      t.classList && t.classList.add('show');
      clearTimeout(window._asaInvToast);
      window._asaInvToast = setTimeout(function(){
        t.style.display = 'none';
        t.classList && t.classList.remove('show');
      }, ms || 3200);
    }
  }

  function getArrays(){
    var list = [];
    if (typeof ITEMS !== 'undefined' && Array.isArray(ITEMS) && ITEMS.length) list.push(ITEMS);
    if (typeof SORTED_ITEMS !== 'undefined' && Array.isArray(SORTED_ITEMS) && SORTED_ITEMS.length) list.push(SORTED_ITEMS);
    if (typeof EMBEDDED_DATA !== 'undefined' && Array.isArray(EMBEDDED_DATA) && EMBEDDED_DATA.length) list.push(EMBEDDED_DATA);
    if (window.__ASA_EMBEDDED_DATA && Array.isArray(window.__ASA_EMBEDDED_DATA) && window.__ASA_EMBEDDED_DATA.length)
      list.push(window.__ASA_EMBEDDED_DATA);
    return list;
  }

  function applyInventory(data){
    if (!data || !Array.isArray(data.items) || !data.items.length) return {updated:0, added:0};

    var map = Object.create(null);
    data.items.forEach(function(it){
      if (!it || !it.code) return;
      var code = String(it.code).trim();
      if (!code) return;
      var stock = (it.stock != null && it.stock !== '') ? Number(it.stock) : null;
      var priceVal = it.price;
      var priceNum = (priceVal != null && priceVal !== '') ? Number(priceVal) : null;
      map[code] = {
        stock: (stock != null && !isNaN(stock)) ? stock : null,
        price: (priceNum != null && !isNaN(priceNum)) ? priceNum : (priceVal != null ? priceVal : null),
        title: it.title || '',
        faName: it.faName || '',
        group: it.group || '',
        family: it.family || '',
        unit: it.unit || '',
        maker: it.maker || '',
        commercial: it.commercial || '',
        spec: it.spec || ''
      };
    });

    var updated = 0;
    var arrays = getArrays();
    if (!arrays.length) return {updated:0, added:0, notReady:true};

    var existing = Object.create(null);
    arrays.forEach(function(arr){
      arr.forEach(function(item){
        if (item && item.code) existing[String(item.code)] = true;
      });
    });

    arrays.forEach(function(arr){
      for (var i = 0; i < arr.length; i++){
        var item = arr[i];
        if (!item || !item.code) continue;
        var src = map[String(item.code)];
        if (!src) continue;
        var ch = false;

        if (src.stock != null && Number(item.stock) !== src.stock){
          item.stock = src.stock;
          ch = true;
        }
        if (src.price != null && src.price !== ''){
          if (Number(item.price) !== Number(src.price) || String(item.price) !== String(src.price)){
            item.price = src.price;
            ch = true;
          }
        }
        if (ch) updated++;
      }
    });

    var added = 0;
    var newItems = [];
    Object.keys(map).forEach(function(code){
      if (!existing[code]){
        var s = map[code];
        newItems.push({
          code: code,
          title: s.title,
          faName: s.faName || s.title,
          stock: s.stock != null ? s.stock : 0,
          group: s.group,
          family: s.family,
          unit: s.unit || 'عدد',
          price: s.price != null ? s.price : '',
          maker: s.maker,
          commercial: s.commercial,
          spec: s.spec
        });
      }
    });
    if (newItems.length && typeof ITEMS !== 'undefined' && Array.isArray(ITEMS)){
      newItems.forEach(function(it){ ITEMS.push(it); });
      if (typeof sortItems === 'function') sortItems();
      added = newItems.length;
    }

    try {
      if (typeof loadStockOverrides === 'function' && typeof saveStockOverrides === 'function'){
        var ov = loadStockOverrides();
        Object.keys(map).forEach(function(c){
          if (map[c].stock != null) ov[c] = map[c].stock;
        });
        saveStockOverrides(ov);
      }
    } catch(e){}

    if (updated > 0 || added > 0){
      try {
        if (typeof renderTable === 'function'){
          if (document.body.classList.contains('catalog-mode') && typeof getCatalogFilteredItems === 'function'){
            renderTable(getCatalogFilteredItems(), false);
          } else if (typeof SORTED_ITEMS !== 'undefined'){
            renderTable(SORTED_ITEMS, false);
          }
        }
        if (typeof updateSelectionInfo === 'function') updateSelectionInfo();
      } catch(e){ console.warn('[ASA Inv] render', e); }
    }

    return {updated: updated, added: added};
  }

  function load(force){
    if (!navigator.onLine && !force) return;

    var arrays = getArrays();
    if (!arrays.length){
      tries++;
      if (tries < 15){
        setTimeout(function(){ load(true); }, 800);
      }
      return;
    }

    fetch(INV_URL + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function(r){ if(!r.ok) throw new Error(r.status); return r.json(); })
      .then(function(data){
        if (!data || !data.items) return;
        var sample = '';
        try {
          sample = data.items[0].stock + '/' + data.items[0].price;
          if (data.items[3]) sample += '|' + data.items[3].stock + '/' + data.items[3].price;
        } catch(e){}
        var hash = (data.version||'') + ':' + data.items.length + ':' + sample;
        if (!force && hash === lastHash) return;
        lastHash = hash;

        var res = applyInventory(data);
        if (res.notReady){
          setTimeout(function(){ load(true); }, 1000);
          return;
        }
        if (res.updated || res.added){
          var parts = [];
          if (res.updated) parts.push(res.updated + ' مورد');
          if (res.added) parts.push(res.added + ' کالای جدید');
          toast('بهروزرسانی: ' + parts.join(' + '), '📦', 3000);
          console.log('[ASA Inventory]', res);
        } else {
          console.log('[ASA Inventory] بارگذاری شد');
        }
      })
      .catch(function(e){ console.warn('[ASA Inventory]', e.message||e); });
  }

  function start(){
    setTimeout(function(){ load(true); }, 2500);
    setInterval(function(){ load(false); }, POLL_MS);
    window.addEventListener('online', function(){ setTimeout(function(){ load(true); }, 1500); });
    window.ASA_reloadInventory = function(){ lastHash=''; load(true); };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
