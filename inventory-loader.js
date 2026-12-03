/* ASA Inventory Loader v5 — قوی‌تر: retry، نسخه، online فوری، کش‌ناپذیر
   منبع حقیقت: inventory.json روی GitHub
   کاربر فقط آنلاین شود → موجودی و قیمت‌ها خودکار به‌روز می‌شوند */
(function () {
  'use strict';
  if (window.__ASA_INV_LOADER_V5__) return;
  window.__ASA_INV_LOADER_V5__ = 1;

  var INV_URL = './inventory.json';
  var VER_URL = './version.json';
  var POLL_MS = 2 * 60 * 1000;
  var lastHash = '';
  var tries = 0;
  var consecutiveFails = 0;
  var lastSuccessAt = 0;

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
    if (src.faName && item.name !== src.faName) { item.name = src.faName; ch = true; }
    if (src.title && !item.title) { item.title = src.title; ch = true; }
    if (src.commercial && !item.partNo) { item.partNo = src.commercial; ch = true; }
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
    try { if (typeof sortItems === 'function') sortItems(); } catch (e) {}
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
    try { if (typeof updateSelectionInfo === 'function') updateSelectionInfo(); } catch (e) {}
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

    try {
      if (typeof loadStockOverrides === 'function' && typeof saveStockOverrides === 'function') {
        var ov = loadStockOverrides() || {};
        Object.keys(map).forEach(function (c) {
          if (map[c].stock != null) ov[c] = map[c].stock;
        });
        saveStockOverrides(ov);
      }
    } catch (e) {}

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
      if (tries < 30) setTimeout(function () { load(true); }, 600);
      return;
    }

    var url = INV_URL + '?t=' + Date.now() + '&r=' + Math.random().toString(36).slice(2, 8);
    fetch(url, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache', 'Pragma': 'no-cache' }
    })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) {
        if (!data || !data.items) return;
        consecutiveFails = 0;
        lastSuccessAt = Date.now();

        var sample = '';
        try {
          sample =
            (data.items[0] && data.items[0].stock) +
            '/' +
            (data.items[0] && data.items[0].price);
          if (data.items[3])
            sample +=
              '|' + data.items[3].stock + '/' + data.items[3].price;
          if (data.items[7])
            sample +=
              '|' + data.items[7].stock;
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
          setTimeout(function () { load(true); }, 800);
          return;
        }
        if (res.updated || res.added) {
          var parts = [];
          if (res.updated) parts.push(res.updated + ' مورد به‌روز');
          if (res.added) parts.push(res.added + ' کالای جدید');
          toast('📦 ' + parts.join(' + '), '📦', 3200);
          console.log('[ASA Inventory v5]', res, data.version || '');
        } else {
          console.log('[ASA Inventory v5] بارگذاری شد — بدون تغییر', data.version || '');
        }
      })
      .catch(function (e) {
        consecutiveFails++;
        console.warn('[ASA Inventory]', e && e.message ? e.message : e, 'fails=', consecutiveFails);
        if (navigator.onLine && consecutiveFails < 8) {
          var delay = Math.min(15000, 1000 * Math.pow(1.6, consecutiveFails));
          setTimeout(function () { load(true); }, delay);
        }
      });
  }

  function checkVersion() {
    if (!navigator.onLine) return;
    fetch(VER_URL + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (v) {
        if (!v || !v.version) return;
        try {
          var prev = localStorage.getItem('asa_app_version') || '';
          if (prev && prev !== v.version) {
            toast('نسخه جدید اپ آماده است — صفحه را یک‌بار رفرش کنید', '🔄', 5000);
          }
          localStorage.setItem('asa_app_version', v.version);
        } catch (e) {}
      })
      .catch(function () {});
  }

  function start() {
    setTimeout(function () { load(true); }, 1200);
    setTimeout(checkVersion, 2500);
    setInterval(function () { load(false); }, POLL_MS);
    setInterval(checkVersion, 10 * 60 * 1000);

    window.addEventListener('online', function () {
      consecutiveFails = 0;
      setTimeout(function () { load(true); }, 600);
      setTimeout(checkVersion, 1500);
    });

    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        var since = Date.now() - lastSuccessAt;
        if (since > 90 * 1000) setTimeout(function () { load(true); }, 400);
      }
    });

    window.ASA_reloadInventory = function () {
      lastHash = '';
      consecutiveFails = 0;
      load(true);
    };
  }

  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', start);
  else start();
})();
