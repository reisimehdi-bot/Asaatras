/* ASA Inventory Loader — بارگذاری مرکزی موجودی و کالاهای جدید از inventory.json
   فقط خودت این فایل را تغییر بده. کاربران فقط می‌خوانند. */
(function(){
  'use strict';

  const INV_URL = './inventory.json';
  const POLL_MS = 8 * 60 * 1000; // هر ۸ دقیقه چک کن
  let lastVersion = null;
  let lastHash = null;

  function showToast(msg, icon, ms){
    try {
      if (typeof window.showToast === 'function') {
        window.showToast(msg, icon || '📦', ms || 3500);
        return;
      }
    } catch(e){}
    const t = document.getElementById('toastCopy');
    if (t) {
      t.textContent = (icon ? icon + ' ' : '') + msg;
      t.classList.add('show');
      clearTimeout(window._toastTimer);
      window._toastTimer = setTimeout(function(){ t.classList.remove('show'); }, ms || 3500);
    }
  }

  function applyInventory(data){
    if (!data || !Array.isArray(data.items)) return { updated: 0, added: 0 };

    let updated = 0;
    let added = 0;
    const map = {};

    data.items.forEach(function(it){
      if (!it || !it.code) return;
      const code = String(it.code).trim();
      if (!code) return;

      const stock = (it.stock != null && it.stock !== '') ? Number(it.stock) : null;
      map[code] = {
        code: code,
        title: it.title || '',
        faName: it.faName || it.title || '',
        stock: isNaN(stock) ? null : stock,
        group: it.group || '',
        family: it.family || '',
        unit: it.unit || '',
        price: it.price != null ? it.price : '',
        maker: it.maker || '',
        commercial: it.commercial || '',
        spec: it.spec || ''
      };
    });

    // ۱) به‌روزرسانی موجودی و فیلدهای کالاهای موجود
    function updateArr(arr){
      if (!arr || !arr.length) return;
      for (let i = 0; i < arr.length; i++){
        const item = arr[i];
        if (!item || !item.code) continue;
        const src = map[item.code];
        if (!src) continue;

        let changed = false;
        if (src.stock != null && Number(item.stock) !== src.stock){
          item.stock = src.stock;
          changed = true;
        }
        // فیلدهای دیگر را هم اگر خالی بودند پر کن (اختیاری)
        if (src.faName && !item.faName) { item.faName = src.faName; changed = true; }
        if (src.group && !item.group) { item.group = src.group; changed = true; }
        if (src.family && !item.family) { item.family = src.family; changed = true; }
        if (src.unit && !item.unit) { item.unit = src.unit; changed = true; }
        if (src.maker && !item.maker) { item.maker = src.maker; changed = true; }
        if (src.commercial && !item.commercial) { item.commercial = src.commercial; changed = true; }
        if (src.spec && !item.spec) { item.spec = src.spec; changed = true; }
        if (src.price !== '' && (item.price == null || item.price === '')) { item.price = src.price; changed = true; }

        if (changed) updated++;
      }
    }

    updateArr(typeof ITEMS !== 'undefined' ? ITEMS : null);
    updateArr(typeof SORTED_ITEMS !== 'undefined' ? SORTED_ITEMS : null);
    updateArr(typeof EMBEDDED_DATA !== 'undefined' ? EMBEDDED_DATA : null);
    updateArr(typeof window.__ASA_EMBEDDED_DATA !== 'undefined' ? window.__ASA_EMBEDDED_DATA : null);

    // ۲) افزودن کالاهای جدید که در کاتالوگ اصلی نیستند
    const existing = new Set();
    function collectCodes(arr){
      if (!arr) return;
      arr.forEach(function(it){ if (it && it.code) existing.add(String(it.code)); });
    }
    collectCodes(typeof ITEMS !== 'undefined' ? ITEMS : null);
    collectCodes(typeof SORTED_ITEMS !== 'undefined' ? SORTED_ITEMS : null);

    const newItems = [];
    Object.keys(map).forEach(function(code){
      if (!existing.has(code)){
        newItems.push(map[code]);
      }
    });

    if (newItems.length){
      // اضافه کردن به آرایه‌های اصلی
      if (typeof ITEMS !== 'undefined' && Array.isArray(ITEMS)){
        newItems.forEach(function(it){ ITEMS.push(it); });
      }
      if (typeof SORTED_ITEMS !== 'undefined' && Array.isArray(SORTED_ITEMS)){
        newItems.forEach(function(it){ SORTED_ITEMS.push(it); });
      }
      if (typeof EMBEDDED_DATA !== 'undefined' && Array.isArray(EMBEDDED_DATA)){
        newItems.forEach(function(it){ EMBEDDED_DATA.push(it); });
      }
      added = newItems.length;
    }

    // ۳) همگام‌سازی با سیستم overrides محلی (تا بعد از رفرش هم حفظ شود)
    try {
      if (typeof loadStockOverrides === 'function' && typeof saveStockOverrides === 'function'){
        const ov = loadStockOverrides();
        Object.keys(map).forEach(function(code){
          if (map[code].stock != null) ov[code] = map[code].stock;
        });
        saveStockOverrides(ov);
      }
    } catch(e){}

    // ۴) رفرش جدول اگر ممکن باشد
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

        const ver = data.version || '';
        const hash = JSON.stringify(data.items || []).length + '-' + ver;

        if (!force && hash === lastHash) return; // تغییری نکرده
        lastHash = hash;
        lastVersion = ver;

        const result = applyInventory(data);

        if (result.updated > 0 || result.added > 0){
          const msg = [];
          if (result.updated) msg.push(result.updated + ' موجودی به‌روز');
          if (result.added) msg.push(result.added + ' کالای جدید');
          showToast(msg.join(' + '), '📦', 4000);
          console.log('[ASA Inventory]', result, 'version:', ver);
        }
      })
      .catch(function(err){
        console.warn('[ASA Inventory] بارگذاری ناموفق:', err.message || err);
      });
  }

  // اجرا بعد از آماده شدن اپ
  function start(){
    // کمی صبر کن تا ITEMS و SORTED_ITEMS ساخته شوند
    setTimeout(function(){ loadInventory(true); }, 2500);
    setInterval(function(){ loadInventory(false); }, POLL_MS);

    window.addEventListener('online', function(){
      setTimeout(function(){ loadInventory(true); }, 1500);
    });

    // در دسترس قرار دادن برای دیباگ
    window.ASA_reloadInventory = function(){ loadInventory(true); };
  }

  if (document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
