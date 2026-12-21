/* ASA UI Fix — font + ship-patch + products apply */
(function(){
  if (window.__ASA_UI_FIX__) return;
  window.__ASA_UI_FIX__ = 1;

  // 1) Vazirmatn from Google Fonts (stops garbled half-page on devices without local font)
  try {
    if (!document.getElementById('asa-vazir-cdn')) {
      var l = document.createElement('link');
      l.id = 'asa-vazir-cdn';
      l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700&display=swap';
      document.head.appendChild(l);
    }
    var st = document.createElement('style');
    st.textContent = "html,body,.trk-wrap,.trk-customer-list,table,button,input,select{font-family:'Vazirmatn',Tahoma,sans-serif !important;}";
    document.head.appendChild(st);
  } catch (e) {}

  // 2) Load ship-patch
  function loadScript(src, cb) {
    var s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = function () { if (cb) cb(); };
    s.onerror = function () { if (cb) cb(new Error('fail')); };
    document.head.appendChild(s);
  }
  if (!window.__ASA_SHIP_PATCH_V3__) {
    loadScript('./asa-ship-patch.js', function (err) {
      if (err) loadScript('https://cdn.jsdelivr.net/gh/reisimehdi-bot/Asaatras@main/asa-ship-patch.js');
    });
  }

  // 3) Bridge ASA7 products -> applyProducts + ship patch
  function applyAll() {
    try {
      var data = (window.ASA7 && window.ASA7.data && window.ASA7.data.products) || window.ASA_PRODUCTS || window.__ASA_REMOTE_PRODUCTS;
      if (data && data.items && typeof applyProducts === 'function') {
        applyProducts(data, false);
      }
    } catch (e) {}
    try {
      if (typeof window.ASA_APPLY_SHIP_PATCH === 'function') window.ASA_APPLY_SHIP_PATCH();
    } catch (e) {}
    try {
      if (typeof renderTracking === 'function') renderTracking();
    } catch (e) {}
  }

  ['asa7-ready','asa-products-updated','asa-ship-patch-applied','DOMContentLoaded'].forEach(function (ev) {
    try { window.addEventListener(ev, function () { setTimeout(applyAll, 100); }); } catch (e) {}
  });
  [500, 1500, 4000, 8000].forEach(function (ms) { setTimeout(applyAll, ms); });
  console.log('[ASA UI Fix] active');
})();
