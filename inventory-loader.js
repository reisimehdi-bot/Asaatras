/* ASA Inventory Loader — بارگذاری مرکزی موجودی و قیمت از inventory.json
   فقط خودت این فایل را ویرایش کن. کاربران فقط می‌خوانند. */
(function(){
  'use strict';

  const INV_URL = './inventory.json';
  const POLL_MS = 5 * 60 * 1000; // هر ۵ دقیقه
  let lastHash = null;
  let appliedOnce = false;

  function showToast(msg, icon, ms){
    try {
      if (typeof window.showToast === 'function') {
        window.showToast(msg, icon || '📦', ms || 3500);
        return;
      }
    } catch(e){}
    var t = document.getElementById('toastCopy');
    if (t) {
      t.textContent = (icon ? icon + ' ' : '') + msg;
      t.classList.add('show');
      clearTimeout(window._toastTimer);
      window._toastTimer = setTimeout(function(){ t.classList.remove('show'); }, ms || 3500);
    }
  }

  function applyInventory(data){
    if (!data || !Array.isArray(data.items)) return { updated: 0, added: 0 };

    var updated = 0;
    var added = 0;
    var map = {};

    data.items.forEach(function(it){
      if (!it || !it.code) return;
      var code = String(it.code).trim();
      if (!code) return;

      var stock = (it.stock != null && it.stock !== '') ? Number(it.stock) : null;
      var price = (it.price != null && it.price !== '') ? Number(it.price) : null;

      map[code] = {
        code: code,
        title: it.title || '',
        faName: it.faName || it.title || '',
        stock: isNaN(stock) ? null : stock,
        group: it.group || '',
        family: it.family || '',
        unit: it.unit || '',
        price: (price != null && !isNaN(price)) ? price : (it.price != null ? it.price : ''),
        maker: it.maker || '',
        commercial: it.commercial || '',
        spec: it.spec || ''
      };
    });

    function updateArr(arr){
      if (!arr || !arr.length) return;
      for (var i = 0; i < arr.length; i++){
        var item = arr[i];
        if (!item || !item.code) continue;
        var src = map[item.code];
        if (!src) continue;

        var changed = false;

        // موجودی همیشه از JSON
        if (src.stock != null && Number(item.stock) !== src.stock){
          item.stock = src.stock;
          changed = true;
        }

        // قیمت همیشه از JSON (اگر مقدار داشته باشد)
        if (src.price !== '' && src.price != null){
          var newPrice = Number(src.price);
          if (!isNaN(newPrice) && Number(item.price) !== newPrice){
            item.price = newPrice;
            changed = true;
          } else if (String(item.price) !== String(src.price)){
            item.price = src.price;
            changed = true;
          }
        }

        // بقیه فیلدها فقط اگر خالی بودند پر شوند
        if (src.faName && !item.faName) { item.faName = src.faName; changed = true; }
        if (src.group && !item.group) { item.group = src.group; changed = true; }
        if (src.family && !item.family) { item.family = src.family; changed = true; }
        if (src.unit && !item.unit) { item.unit = src.unit; changed = true; }
        if (src.maker && !item.maker) { item.maker = src.maker; changed = true; }
        if (src.commercial && !item.commercial) { item.commercial = src.commercial; changed = true; }
        if (src.spec && !item.spec) { item.spec = src.spec; changed = true; }

        if (changed) updated++;
      }
    }

    updateArr(typeof ITEMS !== 'undefined' ? ITEMS : null);
    updateArr(typeof SORTED_ITEMS !== 'undefined' ? SORTED_ITEMS : null);
    updateArr(typeof EMBEDDED_DATA !== 'undefined' ? EMBEDDED_DATA : null);
    updateArr(typeof window.__ASA_EMBEDDED_DATA !== 'undefined' ? window.__ASA_EMBEDDED_DATA : null);

    // افزودن کالاهای جدید
    var existing = {};
    function collectCodes(arr){
      if (!arr) return;
      arr.forEach(function(it){ if (it && it.code) existing[String(it.code)] = true; });
    }
    collectCodes(typeof ITEMS !== 'undefined' ? ITEMS : null);
    collectCodes(typeof SORTED_ITEMS !== 'undefined' ? SORTED_ITEMS : null);

    var newItems = [];
    Object.keys(map).forEach(function(code){
      if (!existing[code]) newItems.push(map[code]);
    });

    if (newItems.length){
      if (typeof ITEMS !== 'undefined' && Array.isArray(ITEMS)){
        newItems.forEach(function(it){ ITEMS.push(it); });
      }
      if (typeof SORTED_ITEMS !== 'undefined' && Array.isArray(SORTED_ITEMS)){
        newItems.forEach(function(it){ SORTED_ITEMS.push(it); });
      }
      added = newItems.length;
    }

    // همگام‌سازی overrides محلی
    try {
      if (typeof loadStockOverrides === 'function' && typeof saveStockOverrides === 'function'){
        var ov = loadStockOverrides();
        Object.keys(map).forEach(function(code){
          if (map[code].stock != null) ov[code] = map[code].stock;
        });
        saveStockOverrides(ov);
      }
    } catch(e){}

    // رفرش جدول فقط اگر تغییر واقعی بوده
    if (updated > 0 || added > 0){
      try {
        if (typeof renderTable === 'function'){
          if (typeof getCatalogFilteredItems === 'function' && document.body.classList.contains('catalog-mode')){
            renderTable(getCatalogFilteredItems(), false);
          } else if (typeof SORTED_ITEMS !== 'undefined'){
            renderTable(SORTED_ITEMS, false);
          }
        }
        if (typeof updateSelectionInfo === 'function') updateSelectionInfo();
      } catch(e){}
    }

    return { updated: updated, added: added };
  }

  function loadInventory(force){
    if (!navigator.onLine && !force) return;

    fetch(INV_URL + '?_=' + Date.now(), { cache: 'no-store' })
      .then(function(r){
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function(data){
        if (!data) return;

        var hash = (data.version || '') + '-' + (data.totalItems || 0) + '-' + (data.items ? data.items.length : 0);
        if (data.items && data.items.length){
          var sample = data.items[0].stock + '/' + data.items[0].price;
          if (data.items.length > 10) sample += '-' + data.items[10].stock + '/' + data.items[10].price;
          if (data.items.length > 100) sample += '-' + data.items[100].stock + '/' + data.items[100].price;
          hash += '-' + sample;
        }

        if (!force && hash === lastHash) return;
        lastHash = hash;

        var result = applyInventory(data);

        if (result.updated > 0 || result.added > 0){
          var msg = [];
          if (result.updated) msg.push(result.updated + ' مورد به‌روز');
          if (result.added) msg.push(result.added + ' کالای جدید');
          showToast(msg.join(' + '), '📦', 3500);
          console.log('[ASA Inventory]', result);
        } else if (force && !appliedOnce){
          appliedOnce = true;
          console.log('[ASA Inventory] داده بارگذاری شد');
        }
      })
      .catch(function(err){
        console.warn('[ASA Inventory]', err.message || err);
      });
  }

  function start(){
    setTimeout(function(){ loadInventory(true); }, 3000);
    setInterval(function(){ loadInventory(false); }, POLL_MS);

    window.addEventListener('online', function(){
      setTimeout(function(){ loadInventory(true); }, 2000);
    });

    window.ASA_reloadInventory = function(){ loadInventory(true); };
  }

  if (document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
