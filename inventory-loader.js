/* ASA Inventory Loader v8 Strong — فوق‌العاده قوی برای Stage-A فشرده (Base64/zlib)
   - انتظار طولانی inflate: تا ~۳٫۵ دقیقه روی گوشی ضعیف (__ASA_EMBEDDED_DATA)
   - backoff تدریجی 280ms→850ms تا CPU برای pako آزاد بماند
   - fallback کامل: محلی → jsDelivr + raw گیت‌هاب | race موازی + timeout بالاتر + BOM-safe
*/
(function () {
  'use strict';
  if (window.__ASA_INV_LOADER_V9__) return;
  window.__ASA_INV_LOADER_V9__ = 1;
  window.__ASA_INV_LOADER_V8__ = 1;
  window.__ASA_INV_LOADER_V7__ = 1;
  window.__ASA_INV_LOADER_V6__ = 1;
  window.__ASA_INV_LOADER_V5__ = 1; // سازگاری با نگهبان نسخه قبلی

  var REPOS = [
    'https://cdn.jsdelivr.net/gh/reisimehdi-bot/Asaatras@main/',
    'https://raw.githubusercontent.com/reisimehdi-bot/Asaatras/main/',
    'https://raw.githack.com/reisimehdi-bot/Asaatras/main/',
    'https://cdn.jsdelivr.net/gh/reisimehdidw-2/Asaatras@main/',
    'https://raw.githubusercontent.com/reisimehdidw-2/Asaatras/main/',
    'https://raw.githack.com/reisimehdidw-2/Asaatras/main/'
  ];
  var REPO = REPOS[1];
  var LOCAL_URLS = ['./anbar.json', './inventory.json', './' + encodeURIComponent('انبار.json')];
  var REMOTE_URLS = [];
  REPOS.forEach(function (base) {
    REMOTE_URLS.push(base + 'anbar.json', base + 'inventory.json', base + encodeURIComponent('انبار.json'));
  });
  var VER_URLS = ['./version.json'];
  REPOS.forEach(function (base) { VER_URLS.push(base + 'version.json'); });
  var POLL_MS = 40 * 1000;
  var FETCH_TIMEOUT_MS = 60000; // v9 Windows/file:// strong // inventory ~250KB روی موبایل ضعیف
  var lastHash = '';
  var tries = 0;
  var MAX_TRIES = 420; // ~۳٫۵ دقیقه انتظار برای Stage-A فشرده روی گوشی ضعیف
  var consecutiveFails = 0;
  var lastSuccessAt = 0;

  function toast(msg, icon, ms) {
    if (!window.__ASA_ALLOW_TOAST__) return;
    window.__ASA_ALLOW_TOAST__ = false;
    try {
      if (typeof window.showToast === 'function') {
        window.showToast(msg, icon || '📦', ms || 1500);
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
    }, ms || 1500);
  }

  function stageReady() {
    try {
      if (window.__ASA_STAGE_A_ERR) return true; // خراب هم باشد معطل نمان
      if (window.__ASA_EMBEDDED_DATA && window.__ASA_EMBEDDED_DATA.length) return true;
      if (typeof ITEMS !== 'undefined' && ITEMS && ITEMS.length) return true;
      if (typeof SORTED_ITEMS !== 'undefined' && SORTED_ITEMS && SORTED_ITEMS.length) return true;
      if (typeof EMBEDDED_DATA !== 'undefined' && EMBEDDED_DATA && EMBEDDED_DATA.length) return true;
      if (window.ASA_DATA && window.ASA_DATA.items && window.ASA_DATA.items.length) return true;
    } catch (e) {}
    return false;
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
    if (st != null && Number(item.stock) !== st) { item.stock = st; ch = true; }
    if (src.price != null && src.price !== '') {
      var pr = numOrNull(src.price);
      var newP = pr != null ? pr : src.price;
      if (String(item.price) !== String(newP)) { item.price = newP; ch = true; }
    }
    var textFields = ['title', 'faName', 'group', 'family', 'unit', 'maker', 'commercial', 'spec', 'keywords', 'desc', 'material'];
    for (var i = 0; i < textFields.length; i++) {
      var k = textFields[i];
      if (src[k] == null || src[k] === '') continue;
      var val = String(src[k]);
      if (String(item[k] || '') !== val) { item[k] = val; ch = true; }
    }
    if (src.faName && item.name !== src.faName) { item.name = src.faName; ch = true; }
    if (src.title && !item.title) { item.title = src.title; ch = true; }
    if (src.commercial && !item.partNo) { item.partNo = src.commercial; ch = true; }
    return ch;
  }

  function makeItem(code, s) {
    return {
      code: code, title: s.title || '', faName: s.faName || s.title || '',
      name: s.faName || s.title || '', stock: s.stock != null ? s.stock : 0,
      group: s.group || '', family: s.family || '', unit: s.unit || 'عدد',
      price: s.price != null ? s.price : '', maker: s.maker || '',
      commercial: s.commercial || '', spec: s.spec || '', keywords: s.keywords || '',
      desc: s.desc || '', material: s.material || ''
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
    } catch (e) { try { console.warn('[ASA Inv] render', e); } catch (_e) {} }
    try { if (typeof updateSelectionInfo === 'function') updateSelectionInfo(); } catch (e) {}
    try {
      if (typeof runSearch === 'function') {
        var si = document.getElementById('searchInput');
        if (si && si.value && String(si.value).trim()) runSearch();
      }
    } catch (e) {}
  }

  function applyInventory(data) {
    if (!data || !Array.isArray(data.items) || !data.items.length) return { updated: 0, added: 0 };
    var map = Object.create(null);
    data.items.forEach(function (it) {
      if (!it) return;
      var code = String(it.code || '').trim();
      if (!code) return;
      map[code] = {
        stock: numOrNull(it.stock), price: it.price, title: it.title || '', faName: it.faName || '',
        group: it.group || '', family: it.family || '', unit: it.unit || '', maker: it.maker || '',
        commercial: it.commercial || '', spec: it.spec || '', keywords: it.keywords || '',
        desc: it.desc || '', material: it.material || ''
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
      } catch (e) { try { console.warn('[ASA Inv] add', e); } catch (_e) {} }
    }
    try {
      if (typeof loadStockOverrides === 'function' && typeof saveStockOverrides === 'function') {
        var ov = loadStockOverrides() || {};
        Object.keys(map).forEach(function (c) { if (map[c].stock != null) ov[c] = map[c].stock; });
        saveStockOverrides(ov);
      }
    } catch (e) {}
    try {
      window.__ASA_INV_META = { version: data.version || '', updatedAt: data.updatedAt || '', total: data.items.length, appliedAt: new Date().toISOString() };
    } catch (e) {}
    if (updated > 0 || added > 0) refreshUI();
    return { updated: updated, added: added };
  }

  function fetchText(url) {
    var isFileProto = (typeof location !== 'undefined' && location.protocol === 'file:');
    var u = isFileProto ? url : url + (url.indexOf('?') >= 0 ? '&' : '?') + 't=' + Date.now();
    var ctrl = null;
    var opts = { cache: 'no-store', headers: { 'Cache-Control': 'no-cache', 'Pragma': 'no-cache' } };
    try {
      if (typeof AbortController !== 'undefined') { ctrl = new AbortController(); opts.signal = ctrl.signal; }
    } catch (e) { ctrl = null; }
    var timeout = null;
    var p = fetch(u, opts)
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url); return r.text(); })
      .then(function (txt) {
        if (txt && txt.charCodeAt(0) === 0xFEFF) txt = txt.slice(1);
        return JSON.parse(txt);
      });
    if (!ctrl) return p;
    var tp = new Promise(function (_, rej) {
      timeout = setTimeout(function () { try { ctrl.abort(); } catch (e) {} rej(new Error('timeout ' + url)); }, FETCH_TIMEOUT_MS);
    });
    return Promise.race([p, tp]).then(function (d) { try { clearTimeout(timeout); } catch (e) {} return d; }, function (e) { try { clearTimeout(timeout); } catch (_) {} throw e; });
  }

  /* سریع‌ترین URL سالم — بدون شکستن ترتیب اولویت محلی: اول همه محلی‌ها موازی، بعد ریموت‌ها */
  function fetchFirst(urls) {
    function raceOk(list) {
      return new Promise(function (resolve, reject) {
        var pending = list.length;
        var errs = [];
        if (!pending) return reject(new Error('empty urls'));
        list.forEach(function (url) {
          fetchText(url).then(resolve, function (e) {
            errs.push(e);
            if (--pending <= 0) reject(errs[0] || new Error('all urls failed'));
          });
        });
      });
    }
    var mid = 0;
    try { mid = LOCAL_URLS.length; } catch (e) { mid = 0; }
    var local = urls.slice(0, mid);
    var remote = urls.slice(mid);
    return raceOk(local.length ? local : urls).catch(function () {
      if (!remote.length) throw new Error('all inventory urls failed');
      return raceOk(remote);
    });
  }

  function contentHash(data) {
    try {
      var h = 2166136261;
      var len = String(data.items.length);
      for (var j = 0; j < len.length; j++) { h ^= len.charCodeAt(j); h = Math.imul(h, 16777619); }
      for (var hi = 0; hi < data.items.length; hi++) {
        var it = data.items[hi] || {};
        var s = String(it.code || '') + ':' + String(it.stock != null ? it.stock : '') + ':' + String(it.price != null ? it.price : '') + ';';
        for (var k = 0; k < s.length; k++) { h ^= s.charCodeAt(k); h = Math.imul(h, 16777619); }
      }
      return (h >>> 0).toString(36) + ':' + data.items.length;
    } catch (e) { return String(Date.now()); }
  }

  function load(force) {
    if (!navigator.onLine && !force) return;
    if (!stageReady()) {
      tries++;
      if (tries < MAX_TRIES) {
        /* backoff: اول سریع، بعد آهسته‌تر تا inflate سنگین قفل نشود */
        var wait = tries < 40 ? 300 : (tries < 120 ? 500 : 900);
        setTimeout(function () { load(true); }, wait);
      } else {
        try { console.warn('[ASA Inv v7.1] stage not ready after long wait, continue with remote-only'); } catch (e) {}
        /* بعد از انتظار طولانی، باز هم ریموت را امتحان کن تا کاربر بی‌داده نماند */
      }
      if (tries < MAX_TRIES) return;
    }
    tries = 0;
    var urls = LOCAL_URLS.concat(REMOTE_URLS);
    fetchFirst(urls)
      .then(function (data) {
        if (!data || !data.items) return;
        consecutiveFails = 0;
        lastSuccessAt = Date.now();
        var hash = contentHash(data);
        if (!force && hash === lastHash) return;
        lastHash = hash;
        var res = applyInventory(data);
        if (res.notReady) { setTimeout(function () { load(true); }, 800); return; }
        if ((res.updated || res.added) && force) {
          var parts = [];
          if (res.updated) parts.push(res.updated + ' مورد به‌روز');
          if (res.added) parts.push(res.added + ' کالای جدید');
          toast('📦 ' + parts.join(' + '), '📦', 1500);
        }
        try { console.log('[ASA Inventory v7]', res, data.version || ''); } catch (e) {}
      })
      .catch(function (e) {
        consecutiveFails++;
        try { console.warn('[ASA Inventory v7]', e && e.message ? e.message : e, 'fails=', consecutiveFails); } catch (_e) {}
        if (navigator.onLine && consecutiveFails < 10) {
          var delay = Math.min(15000, 1000 * Math.pow(1.6, consecutiveFails));
          setTimeout(function () { load(true); }, delay);
        }
      });
  }

  function checkVersion() {
    if (!navigator.onLine) return;
    fetchFirst(VER_URLS)
      .then(function (v) {
        if (!v || !v.version) return;
        try {
          var prev = localStorage.getItem('asa_app_version') || '';
          if (prev && prev !== v.version) toast('نسخه جدید اپ آماده است — صفحه را یک‌بار رفرش کنید', '🔄', 5000);
          localStorage.setItem('asa_app_version', v.version);
        } catch (e) {}
      })
      .catch(function () {});
  }

  function start() {
    // دیرتر شروع کن تا Stage-A (pako inflate) روی گوشی ضعیف تمام شود
    setTimeout(function () { load(true); }, 3500);
    setTimeout(checkVersion, 5000);
    setInterval(function () { load(false); }, POLL_MS);
    setInterval(checkVersion, 10 * 60 * 1000);
    window.addEventListener('online', function () {
      consecutiveFails = 0;
      setTimeout(function () { load(true); }, 600);
      setTimeout(checkVersion, 1500);
    });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        if (Date.now() - lastSuccessAt > 90 * 1000) setTimeout(function () { load(true); }, 400);
      }
    });
    window.ASA_reloadInventory = function () { lastHash = ''; consecutiveFails = 0; tries = 0; load(true); };
    try { window.__ASA_INV_V7_READY = true; window.__ASA_INV_V6_READY = true; } catch (e) {}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  function applyInventoryLive(live){
    try{
      var by = (live && live.byCode) || {};
      window.__ASA_INVENTORY_LIVE__ = by;
      function patchList(arr){
        if(!arr || !arr.length) return 0;
        var n=0;
        for(var i=0;i<arr.length;i++){
          var it=arr[i]; if(!it) continue;
          var c=String(it.code||'');
          var L=by[c]; if(!L) continue;
          if(L.title!=null && L.title!=='') it.title=L.title;
          if(L.stock!=null && L.stock!=='') it.stock=L.stock;
          if(L.price!=null && L.price!=='') it.price=L.price;
          if(L.photo||L.img){ it.img=L.photo||L.img; it.photo=L.photo||L.img; }
          if(L.sheet||L.datasheet){ it.sheet=L.sheet||L.datasheet; }
          n++;
        }
        return n;
      }
      var n=0;
      try{ if(typeof ITEMS!=='undefined' && ITEMS) n+=patchList(ITEMS); }catch(e){}
      try{ if(window.__ASA_EMBEDDED_DATA) n+=patchList(window.__ASA_EMBEDDED_DATA); }catch(e){}
      try{ if(typeof SORTED_ITEMS!=='undefined' && SORTED_ITEMS) n+=patchList(SORTED_ITEMS); }catch(e){}
      try{ window.dispatchEvent(new CustomEvent('asa-inventory-live-updated',{detail:{n:n}})); }catch(e){}
      return n;
    }catch(e){ return 0; }
  }
  window.ASA_applyInventoryLive = applyInventoryLive;
  function loadInventoryLive(){
    var urls=['./inventory-live.json','./inventory-media.json'];
    var bases=[
      '',
      'https://cdn.jsdelivr.net/gh/reisimehdi-bot/Asaatras@main/',
      'https://raw.githubusercontent.com/reisimehdi-bot/Asaatras/main/'
    ];
    var chain=Promise.reject();
    bases.forEach(function(b){
      urls.forEach(function(u){
        var url = b ? (b.replace(/\/?$/,'/')+u.replace(/^\.\//,'')) : u;
        chain=chain.catch(function(){
          return fetch(url,{cache:'no-cache'}).then(function(r){ if(!r||!r.ok) throw new Error('x'); return r.json(); });
        });
      });
    });
    return chain.then(function(data){ applyInventoryLive(data); return data; }).catch(function(){ return null; });
  }
  window.ASA_reloadInventoryLive = loadInventoryLive;
  setTimeout(function(){ loadInventoryLive(); }, 800);
  setInterval(function(){ loadInventoryLive(); }, 60000);

})();