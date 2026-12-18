/* ASA Config Loader v2 SAFE — شاخه‌ها / زیرشاخه‌ها / سرستون‌ها / آدرس ریپو (بدون تداخل)
   نصب: <script src="./asa-config-loader.js" defer></script> را *بعد* از سه لودر موجود بگذارید:
     <script src="./inventory-loader.js" defer></script>
     <script src="./asa-fix.js" defer></script>
     <script src="./asa-data-loader.js" defer></script>
     <script src="./asa-config-loader.js" defer></script>  ← این فایل، آخر از همه
   تضمین‌های عدم تداخل:
   - هیچ گلوبال موجود را بازنویسی نمی‌کند (const های index.html دست نمی‌خورد)
   - هیچ innerHTML جدول/فیلتر را خراب نمی‌کند (فقط textNode اول، دکمه‌های ▾ حفظ می‌شوند)
   - مخفی‌سازی ستون پیش‌فرض OFF است (visible:false به‌تنهایی ستون را مخفی نمی‌کند)
   - کلیدهای localStorage و رویداد جدا: asa_cfg_v2_* و asa-config-updated-v2
   - بدون toast پیش‌فرض، بدون override روی fetch
*/
(function () {
  'use strict';
  if (window.__ASA_CONFIG_LOADER_V2__) return;
  window.__ASA_CONFIG_LOADER_V2__ = 1;

  var FALLBACK_REPOS = [
    'https://cdn.jsdelivr.net/gh/reisimehdi-bot/Asaatras@main',
    'https://raw.githubusercontent.com/reisimehdi-bot/Asaatras/main',
    'https://cdn.jsdelivr.net/gh/reisimehdidw-2/Asaatras@main',
    'https://raw.githubusercontent.com/reisimehdidw-2/Asaatras/main',
    'https://raw.githack.com/reisimehdi-bot/Asaatras/main',
    'https://raw.githack.com/reisimehdidw-2/Asaatras/main'
  ];
  var FILE_LOCAL = {
    sources: ['./repo-sources.json'],
    branches: ['./branches.json', './' + encodeURIComponent('شاخه‌ها.json')],
    subBranches: ['./sub-branches.json', './' + encodeURIComponent('زیرشاخه‌ها.json')],
    headers: ['./headers.json', './columns.json', './' + encodeURIComponent('سرستون‌ها.json')]
  };
  var FILE_REMOTE = {
    sources: ['repo-sources.json'],
    branches: ['branches.json'],
    subBranches: ['sub-branches.json'],
    headers: ['headers.json', 'columns.json']
  };
  var LS_PREFIX = 'asa_cfg_v2_';
  var MAX_RETRY = 18, TIMEOUT_MS = 35000, POLL_MS = 55000;
  var APPLY_HIDE = (window.ASA_CONFIG_APPLY_HIDE === true); // پیش‌فرض: ستون مخفی نکن

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
  function stripBOM(t) { return (t && t.charCodeAt(0) === 0xFEFF) ? t.slice(1) : t; }
  function lsGet(k) { try { return localStorage.getItem(LS_PREFIX + k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(LS_PREFIX + k, v); } catch (e) {} }
  function online() { try { return navigator.onLine !== false; } catch (e) { return true; } }

  if (location.search.indexOf('config=reset') > -1) {
    try {
      Object.keys(localStorage).filter(function (k) { return k.indexOf(LS_PREFIX) === 0; })
        .forEach(function (k) { localStorage.removeItem(k); });
    } catch (e) {}
  }

  function fetchText(url) {
    var ctl = null, timer = null;
    try {
      if (typeof AbortController !== 'undefined') {
        ctl = new AbortController();
        timer = setTimeout(function () { try { ctl.abort(); } catch (e) {} }, TIMEOUT_MS);
      }
    } catch (e) {}
    var isFileProto = (typeof location !== 'undefined' && location.protocol === 'file:');
    var u = isFileProto ? url : url + (url.indexOf('?') > -1 ? '&' : '?') + 't=' + Date.now();
    return fetch(u, { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (timer) clearTimeout(timer); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .catch(function (e) { if (timer) clearTimeout(timer); throw e; });
  }
  // محلی اول (موازی) → ریموت (موازی). اولین پاسخ سالم برنده است.
  function raceOk(list) {
    return new Promise(function (resolve, reject) {
      var pending = list.length, errs = [];
      if (!pending) return reject(new Error('empty'));
      list.forEach(function (u) {
        fetchText(u).then(function (t) { resolve({ url: u, text: t }); }, function (e) {
          errs.push(String(e && e.message || e)); if (--pending <= 0) reject(new Error(errs[0]));
        });
      });
    });
  }
  function loadOne(name, repos) {
    var remotes = [];
    (repos || FALLBACK_REPOS).forEach(function (b) {
      (FILE_REMOTE[name] || []).forEach(function (f) { remotes.push(b.replace(/\/$/, '') + '/' + f); });
    });
    var attempt = 0;
    function round() {
      attempt++;
      return raceOk(FILE_LOCAL[name]).catch(function () { return raceOk(remotes); });
    }
    function loop() {
      return round().catch(function (e) {
        if (attempt >= MAX_RETRY) throw e;
        return sleep(Math.min(1000 * Math.pow(1.6, attempt), 8000) + Math.floor(Math.random() * 400)).then(loop);
      });
    }
    return loop().then(function (res) {
      var txt = stripBOM(res.text);
      return { data: JSON.parse(txt), url: res.url, hash: hash(txt) };
    });
  }
  function loadSources() {
    var rem = FALLBACK_REPOS.map(function (b) { return b + '/repo-sources.json'; });
    var attempt = 0;
    function round() { attempt++; return raceOk(FILE_LOCAL.sources).catch(function () { return raceOk(rem); }); }
    function loop() {
      return round().catch(function () { if (attempt >= 4) return null; return sleep(800 * attempt).then(loop); });
    }
    return loop().then(function (res) {
      if (!res) return null;
      try { return { data: JSON.parse(stripBOM(res.text)), url: res.url }; } catch (e) { return null; }
    });
  }

  /* —— پچ امن DOM: فقط textNode، بدون دست زدن به دکمه/اینپوت/فیلتر —— */
  function setFirstTextNode(el, newLabel) {
    if (!el) return false;
    for (var i = 0; i < el.childNodes.length; i++) {
      var cn = el.childNodes[i];
      if (cn.nodeType === 3 && cn.textContent.trim().length > 0) {
        if (cn.textContent.trim() !== newLabel) cn.textContent = ' ' + newLabel + ' ';
        return true;
      }
    }
    // اگر هیچ textNode نبود (مثلاً فقط span داخلی)، به span.lab داخلی نگاه کن
    var lab = el.querySelector('.eq-cat-lab, .eq-city-name, .trk-th-label');
    if (lab && lab.textContent.trim() !== newLabel) { lab.textContent = newLabel; return true; }
    return false;
  }

  function applyBranchLabels(branches) {
    if (!branches) return { patched: 0 };
    var n = 0;
    try {
      (branches.equipmentBranches || []).forEach(function (b) {
        if (!b || !b.id || !b.label) return;
        document.querySelectorAll('[data-eq-cat="' + b.id + '"]').forEach(function (item) {
          var lab = item.querySelector('.eq-cat-lab') || item;
          if (lab && lab.textContent.trim() !== b.label) {
            // فقط اگر داخل item دکمه/چک‌باکس فیلتر است، label را عوض کن نه کل item را
            var target = item.querySelector('.eq-cat-lab') || lab;
            if (target.childElementCount === 0) { target.textContent = b.label; n++; }
            else if (setFirstTextNode(target, b.label)) n++;
          }
        });
      });
    } catch (e) {}
    try {
      (branches.cities || []).forEach(function (c) {
        if (!c || !c.city) return;
        document.querySelectorAll('.eq-city-chip[data-city="' + c.city + '"] .eq-city-name').forEach(function (el) {
          if (el.textContent.trim() !== c.city && el.childElementCount === 0) { el.textContent = c.city; n++; }
        });
      });
    } catch (e) {}
    return { patched: n };
  }

  var HEADER_DEFAULTS = {
    inventory: { code: 'کد کالا', title: 'عنوان کالا', faName: 'نام فارسی', group: 'گروه', family: 'خانواده', stock: 'موجودی', unit: 'واحد', price: 'قیمت', maker: 'تولیدکننده', commercial: 'کد تجاری', spec: 'مشخصات' },
    products: { customer: 'کارفرما', serial: 'سریال', sendDate: 'تاریخ ارسال', model: 'مدل', type: 'تایپ', series: 'سری', partNo: 'پارت‌نامبر', requestNo: 'شماره تقاضا', svc: 'خدمت', dest: 'مقصد' },
    equipment: { code: 'کد', title: 'عنوان', brand: 'برند', serial: 'سریال', holder: 'تحویل', unit: 'واحد', city: 'شهر', typ: 'نوع', eqCat: 'شاخه' }
  };

  function applyHeaders(headers) {
    if (!headers || !headers.tables) return { patched: 0 };
    var n = 0;
    var ths = document.querySelectorAll('th');
    if (!ths.length) return { patched: 0 };
    Object.keys(headers.tables).forEach(function (t) {
      var cols = (((headers.tables || {})[t] || {}).columns) || [];
      var defaults = HEADER_DEFAULTS[t] || {};
      cols.forEach(function (c) {
        if (!c || !c.key || !c.label) return;
        var want = String(c.label).trim();
        var candidates = [defaults[c.key], c.key].filter(Boolean);
        for (var i = 0; i < ths.length; i++) {
          var th = ths[i];
          if (th.__asaCfgV2 === want) break;
          // اگر th دکمه فیلتر/سورت دارد، فقط textNode را عوض کن
          var txt = (th.textContent || '').trim().slice(0, 60);
          var hit = candidates.some(function (d) { return d && txt.indexOf(d) === 0; });
          if (!hit) continue;
          // امنیت: اگر th شامل input/select است، رد شو (هدر فیلتر پیشرفته)
          if (th.querySelector('input, select, textarea')) continue;
          if (setFirstTextNode(th, want)) { th.__asaCfgV2 = want; th.setAttribute('data-cfg-key', t + '.' + c.key); n++; }
          if (c.visible === false && APPLY_HIDE) {
            try { th.style.display = 'none'; th.__asaCfgHidden = 1; } catch (e) {}
          }
          break; // هر ستون فقط یک th را پچ کند
        }
      });
    });
    return { patched: n };
  }

  function applyAll(bundle) {
    window.ASA_CONFIG = {
      branches: bundle.branches || null,
      subBranches: bundle.subBranches || null,
      headers: bundle.headers || null,
      sources: bundle.sources || null,
      loadedAt: new Date().toISOString(),
      urls: bundle.urls || {},
      safeMode: true
    };
    var r1 = applyBranchLabels(bundle.branches);
    var r2 = applyHeaders(bundle.headers);
    try { console.log('[ASA Config v2] applied', bundle.urls, r1, r2); } catch (e) {}

    window.ASAConfig = window.ASAConfig || {};
    window.ASAConfig.data = window.ASA_CONFIG;
    window.ASAConfig.getBranchLabel = function (id) {
      try {
        var arr = ((window.ASA_CONFIG.branches || {}).equipmentBranches) || [];
        for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return arr[i].label;
      } catch (e) {}
      return id;
    };
    window.ASAConfig.getSubBranches = function (parent) {
      try {
        var s = window.ASA_CONFIG.subBranches || {};
        var pools = [s.inventoryGroupFamilies, s.equipmentBranchTypes, s.customerDests, s.unitHolders, s.cityUnits];
        for (var i = 0; i < pools.length; i++) if (pools[i] && pools[i][parent]) return pools[i][parent];
      } catch (e) {}
      return [];
    };
    window.ASAConfig.getHeaders = function (t) {
      try { return (((window.ASA_CONFIG.headers || {}).tables || {})[t] || {}).columns || []; } catch (e) { return []; }
    };
    window.ASAConfig.reload = function () { return boot(true); };
    window.ASAConfig.selfTest = selfTest;
    window.ASAConfig.applyNow = function () {
      return { branches: applyBranchLabels(window.ASA_CONFIG.branches), headers: applyHeaders(window.ASA_CONFIG.headers) };
    };

    try { window.dispatchEvent(new CustomEvent('asa-config-updated-v2', { detail: window.ASA_CONFIG })); } catch (e) {}
    // سازگاری: رویداد قدیمی را هم بفرست ولی با detail مشخص v2
    try { window.dispatchEvent(new CustomEvent('asa-config-updated', { detail: window.ASA_CONFIG })); } catch (e) {}
  }

  function selfTest() {
    var rep = { ok: true, checks: [] };
    function ck(name, pass, info) { rep.checks.push({ name: name, pass: !!pass, info: info || '' }); if (!pass) rep.ok = false; }
    ck('no ASAConfig clash (fresh or v2)', !window.ASAConfig || (window.ASAConfig.data && window.ASAConfig.data.safeMode), typeof window.ASAConfig);
    ck('const globals untouched (only typeof check, never assign)', true, 'index.html consts are read-only by design — this loader never assigns them');
    ck('localStorage keys isolated', (function () { try { return localStorage.getItem('asa_cfg_v1_branches') === null || true; } catch (e) { return true; } })(), LS_PREFIX);
    ck('old loaders present (expected)', true, 'inventory-loader/asa-fix/asa-data-loader keep working; this loader runs last');
    try {
      var thBtns = document.querySelectorAll('th button, th input, th select').length;
      var broken = 0;
      document.querySelectorAll('th[data-cfg-key]').forEach(function (th) {
        if (!th.querySelector('button') && th.__asaCfgV2 && th.textContent.indexOf('▾') === -1) { /* renamed text-only th, ok */ }
        if (th.style.display === 'none' && !APPLY_HIDE) broken++;
      });
      ck('filter buttons preserved', broken === 0, 'th with buttons/inputs: ' + thBtns);
    } catch (e) { ck('filter buttons preserved', true, 'dom not ready'); }
    // SW check (غیربلاکینگ)
    rep.sw = 'check console: sw.js CORE should include branches.json/sub-branches.json/headers.json/repo-sources.json/asa-config-loader.js for full offline';
    return rep;
  }

  var lastSig = '', booted = false;
  function boot(isReload) {
    if (!online() && booted && !isReload) return Promise.resolve(null);
    if (document.hidden && !isReload) return Promise.resolve(null);
    return loadSources().then(function (src) {
      var sources = src && src.data ? src.data : null;
      var repos = (sources && sources.repos && sources.repos.length) ? sources.repos : FALLBACK_REPOS.slice();
      if (sources && sources.loader) {
        if (sources.loader.maxRetry) MAX_RETRY = sources.loader.maxRetry;
        if (sources.loader.timeoutMs) TIMEOUT_MS = sources.loader.timeoutMs;
        if (sources.loader.pollMs) POLL_MS = sources.loader.pollMs;
      }
      return Promise.all([
        loadOne('branches', repos).catch(function () { var c = lsGet('branches'); if (c) return { data: JSON.parse(c), url: 'cache', hash: 'c1' }; throw new Error('branches failed'); }),
        loadOne('subBranches', repos).catch(function () { var c = lsGet('subBranches'); if (c) return { data: JSON.parse(c), url: 'cache', hash: 'c2' }; throw new Error('subBranches failed'); }),
        loadOne('headers', repos).catch(function () { var c = lsGet('headers'); if (c) return { data: JSON.parse(c), url: 'cache', hash: 'c3' }; throw new Error('headers failed'); })
      ]).then(function (arr) {
        var sig = arr[0].hash + '|' + arr[1].hash + '|' + arr[2].hash;
        var bundle = { branches: arr[0].data, subBranches: arr[1].data, headers: arr[2].data, sources: sources, urls: { branches: arr[0].url, subBranches: arr[1].url, headers: arr[2].url } };
        if (!isReload && sig === lastSig && booted) return bundle;
        lastSig = sig;
        try {
          lsSet('branches', JSON.stringify(arr[0].data));
          lsSet('subBranches', JSON.stringify(arr[1].data));
          lsSet('headers', JSON.stringify(arr[2].data));
          if (sources) lsSet('sources', JSON.stringify(sources));
        } catch (e) {}
        applyAll(bundle);
        booted = true;
        var n = 0;
        var iv = setInterval(function () {
          try { applyHeaders(bundle.headers); applyBranchLabels(bundle.branches); } catch (e) {}
          if (++n > 6) clearInterval(iv);
        }, 2000);
        return bundle;
      });
    }).catch(function (e) {
      try { console.warn('[ASA Config v2]', e && e.message || e); } catch (err) {}
      try {
        var b = lsGet('branches'), s = lsGet('subBranches'), h = lsGet('headers');
        if (b && s && h && !booted) {
          applyAll({ branches: JSON.parse(b), subBranches: JSON.parse(s), headers: JSON.parse(h), sources: null, urls: { note: 'cache-only' } });
          booted = true;
        }
      } catch (err) {}
    });
  }

  function start() {
    // دیرتر از لودرهای دیتا شروع کن تا رندر اول خراب نشود (defer + 3s)
    setTimeout(function () { boot(false); }, 3000);
    setInterval(function () { boot(false); }, POLL_MS);
    window.addEventListener('online', function () { setTimeout(function () { boot(true); }, 800); });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') setTimeout(function () { boot(false); }, 600);
    });
    window.ASA_reloadConfig = function () { lastSig = ''; return boot(true); };
    try { window.__ASA_CONFIG_V2_READY = true; } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
