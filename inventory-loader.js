/* ASA Inventory Loader v4 — منبع حقیقت: inventory.json
   همه فیلدها (عنوان، نام فارسی، خانواده، موجودی، قیمت، کد تجاری،
   تولیدکننده، مشخصات، گروه، واحد) از JSON روی آرایه‌های داخلی اعمال می‌شوند.
   کالای جدید اضافه می‌شود. آفلاین از کش کار می‌کند. */
(function () {
  'use strict';
  if (window.__ASA_INV_LOADER_V4__) return;
  window.__ASA_INV_LOADER_V4__ = 1;

  var INV_URL = './inventory.json';
  var POLL_MS = 3 * 60 * 1000;
  var lastHash = '';
  var tries = 0;
  var FIELDS = [
    'title', 'faName', 'group', 'family', 'unit',
    'stock', 'price', 'maker', 'commercial', 'spec',
    'keywords', 'desc', 'material'
  ];

  function toast(msg, icon, ms) {
    try {
      if (typeof window.showToast === 'function') {
        window.showToast(msg, icon || '📦', ms || 3500);
        return;
      }
    } catch (e) {}
    var t = document.getElementById('toastCopy') || document.getElementById('asaUpdateToast');
    if (!t) return;
    var tx = document.getElementById('asaToastText');
    if (tx) tx.textContent = msg;
    else t.textContent = (icon ? icon + ' ' : '') + msg;
    t.style.display = 'flex';
    if (t.classList) t.classList.add('show');
    clearTimeout(window._asaInvToast);
    window._asaInvToast = setTimeout(function () {
      t.style.display = 'none';
      if (t.classList) t.classList.remove('show');
    }, ms || 3500);
  }

  function getArrays() {
    var list = [];
    function push(a) {
      if (a && Array.isArray(a) && a.length) list.push(a);
    }
    try { push(typeof ITEMS !== 'undefined' ? ITEMS : null); } catch (e) {}
    try { push(typeof SORTED_ITEMS !== 'undefined' ? SORTED_ITEMS : null); } catch (e) {}
    try { push(typeof EMBEDDED_DATA !== 'undefined' ? EMBEDDED_DATA : null); } catch (e) {}
    try { push(window.__ASA_EMBEDDED_DATA); } catch (e) {}
    try {
      if (window.ASA_DATA && Array.isArray(window.ASA_DATA.items)) push(window.ASA_DATA.items);
    } catch (e) {}
    return list;
  }

  function numOrNull(v) {
    if (v == null || v === '') return null;
    var n = Number(v);
    return isNaN(n) ? null : n;
  }

  function applyOne(item, src) {
    if (!item || !src) return false;
    var ch = false;
    // stock / price همیشه عددی در صورت امکان
    var st = numOrNull(src.stock);
    if (st != null && Number(item.stock) !== st) {
      item.stock = st;
      ch = true;
    }
    if (src.price != null && src.price !== '') {
      var pr = numOrNull(src.price);
      var newP = pr != null ? pr : src.price;
      if (String(item.price) !== String(newP)) {
        item.price = newP;
        ch = true;
      }
    }
    // فیلدهای متنی
    var textFields = ['title', 'faName', 'group', 'family', 'unit', 'maker', 'commercial', 'spec', 'keywords', 'desc', 'material'];
    for (var i = 0; i < textFields.length; i++) {
      var k = textFields[i];
      if (src[k] == null || src[k] === '') continue;
      var val = String(src[k]);
      if (String(item[k] || '') !== val) {
        item[k] = val;
        ch = true;
      }
    }
    // همگام‌سازی نام‌های جایگزین رایج در UI
    if (src.faName && item.name !== src.faName) { item.name = src.faName; ch = true; }
    if (src.title && !item.title) { item.title = src.title; ch = true; }
    if (src.commercial && item.partNo !== src.commercial) {
      // فقط اگر partNo خالی است پر کن تا سریال محصولات خراب نشود
      if (!item.partNo) { item.partNo = src.commercial; ch = true; }
    }
    return ch;
  }

  function makeItem(code, s) {
    return {
      code: code,
      title: s.title || '',
      faName: s.faName || s.title || '',
      name: s.faName || s.title || '',
      stock: s.stock != null ? s.stock : 0,
      group: s.group || '',
      family: s.family || '',
      unit: s.unit || 'عدد',
      price: s.price != null ? s.price : '',
      maker: s.maker || '',
      commercial: s.commercial || '',
      spec: s.spec || '',
      keywords: s.keywords || '',
      desc: s.desc || '',
      material: s.material || ''
    };
  }

  function refreshUI() {
    try {
      if (typeof sortItems === 'function') sortItems();
    } catch (e) {}
    try {
      if (typeof renderTable === 'function') {
        if (document.body.classList.contains('catalog-mode') && typeof getCatalogFilteredItems === 'function') {
          renderTable(getCatalogFilteredItems(), false);
        } else if (typeof SORTED_ITEMS !== 'undefined' && SORTED_ITEMS) {
          renderTable(SORTED_ITEMS, false);
        } else if (typeof ITEMS !== 'undefined' && ITEMS) {
          renderTable(ITEMS, false);
        }
      }
    } catch (e) {
      console.warn('[ASA Inv] render', e);
    }
    try {
      if (typeof updateSelectionInfo === 'function') updateSelectionInfo();
    } catch (e) {}
    try {
      if (typeof runSearch === 'function') {
        var si = document.getElementById('searchInput');
        if (si && si.value && String(si.value).trim()) runSearch();
      }
    } catch (e) {}
  }

  function applyInventory(data) {
    if (!data || !Array.isArray(data.items) || !data.items.length) {
      return { updated: 0, added: 0 };
    }

    var map = Object.create(null);
    data.items.forEach(function (it) {
      if (!it) return;
      var code = String(it.code || '').trim();
      if (!code) return;
      map[code] = {
        stock: numOrNull(it.stock),
        price: it.price,
        title: it.title || '',
        faName: it.faName || '',
        group: it.group || '',
        family: it.family || '',
        unit: it.unit || '',
        maker: it.maker || '',
        commercial: it.commercial || '',
        spec: it.spec || '',
        keywords: it.keywords || '',
        desc: it.desc || '',
        material: it.material || ''
      };
    });

    var arrays = getArrays();
    if (!arrays.length) return { updated: 0, added: 0, notReady: true };

    var existing = Object.create(null);
    var updated = 0;

    arrays.forEach(function (arr) {
      for (var i = 0; i < arr.length; i++) {
        var item = arr[i];
        if (!item || !item.code) continue;
        var code = String(item.code).trim();
        existing[code] = true;
        var src = map[code];
        if (!src) continue;
        if (applyOne(item, src)) updated++;
      }
    });

    // کالای جدید — فقط به ITEMS (منبع اصلی) اضافه شود
    var newItems = [];
    Object.keys(map).forEach(function (code) {
      if (!existing[code]) newItems.push(makeItem(code, map[code]));
    });

    var added = 0;
    if (newItems.length) {
      try {
        if (typeof ITEMS !== 'undefined' && Array.isArray(ITEMS)) {
          newItems.forEach(function (it) { ITEMS.push(it); });
          added = newItems.length;
        } else if (arrays[0]) {
          newItems.forEach(function (it) { arrays[0].push(it); });
          added = newItems.length;
        }
      } catch (e) {
        console.warn('[ASA Inv] add', e);
      }
    }

    // همگام‌سازی override محلی موجودی (اگر سیستم قدیمی دارد)
    try {
      if (typeof loadStockOverrides === 'function' && typeof saveStockOverrides === 'function') {
        var ov = loadStockOverrides() || {};
        Object.keys(map).forEach(function (c) {
          if (map[c].stock != null) ov[c] = map[c].stock;
        });
        saveStockOverrides(ov);
      }
    } catch (e) {}

    // نسخه را در حافظه نگه دار
    try {
      window.__ASA_INV_META = {
        version: data.version || '',
        updatedAt: data.updatedAt || '',
        total: data.items.length,
        appliedAt: new Date().toISOString()
      };
    } catch (e) {}

    if (updated > 0 || added > 0) refreshUI();

    return { updated: updated, added: added };
  }

  function load(force) {
    if (!navigator.onLine && !force) return;

    var arrays = getArrays();
    if (!arrays.length) {
      tries++;
      if (tries < 20) setTimeout(function () { load(true); }, 700);
      return;
    }

    fetch(INV_URL + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) {
        if (!data || !data.items) return;
        var sample = '';
        try {
          sample =
            (data.items[0] && data.items[0].stock) +
            '/' +
            (data.items[0] && data.items[0].price);
          if (data.items[3])
            sample +=
              '|' + data.items[3].stock + '/' + data.items[3].price;
        } catch (e) {}
        var hash =
          (data.version || '') +
          ':' +
          data.items.length +
          ':' +
          sample;
        if (!force && hash === lastHash) return;
        lastHash = hash;

        var res = applyInventory(data);
        if (res.notReady) {
          setTimeout(function () { load(true); }, 900);
          return;
        }
        if (res.updated || res.added) {
          var parts = [];
          if (res.updated) parts.push(res.updated + ' مورد به‌روز');
          if (res.added) parts.push(res.added + ' کالای جدید');
          toast('📦 ' + parts.join(' + '), '📦', 3200);
          console.log('[ASA Inventory v4]', res, data.version || '');
        } else {
          console.log('[ASA Inventory v4] بارگذاری شد — بدون تغییر', data.version || '');
        }
      })
      .catch(function (e) {
        console.warn('[ASA Inventory]', e && e.message ? e.message : e);
      });
  }

  function start() {
    setTimeout(function () { load(true); }, 1800);
    setInterval(function () { load(false); }, POLL_MS);
    window.addEventListener('online', function () {
      setTimeout(function () { load(true); }, 1200);
    });
    window.ASA_reloadInventory = function () {
      lastHash = '';
      load(true);
    };
  }

  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', start);
  else start();
})();
