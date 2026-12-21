/* ASA UI Fix — font only */
(function(){
  if (window.__ASA_UI_FIX__) return;
  window.__ASA_UI_FIX__ = 1;
  try {
    if (!document.getElementById('asa-vazir-cdn')) {
      var l = document.createElement('link');
      l.id = 'asa-vazir-cdn'; l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700&display=swap';
      document.head.appendChild(l);
    }
    var st = document.createElement('style');
    st.textContent = "html,body,.trk-wrap,table,button,input,select{font-family:'Vazirmatn',Tahoma,sans-serif !important;}";
    document.head.appendChild(st);
  } catch (e) {}
  console.log('[ASA UI Fix] font ready');
})();
