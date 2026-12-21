/* ASA Data Loader STUB — data loaded by asa-json-loader.js (7 JSON) */
(function(){
  'use strict';
  if (window.__ASA_DATA_LOADER_V4__) return;
  window.__ASA_DATA_LOADER_V4__ = 1;
  window.__ASA_DATA_LOADER_V3_SYNC__ = 1;
  console.log('[ASA] data-loader stub active — using asa-json-loader');
  function tryShip(){
    try { if (typeof window.ASA_APPLY_SHIP_PATCH === 'function') window.ASA_APPLY_SHIP_PATCH(); } catch(e) {}
  }
  window.addEventListener('asa7-ready', tryShip);
  window.addEventListener('asa-products-updated', tryShip);
  setTimeout(tryShip, 2000);
  try {
    window.dispatchEvent(new CustomEvent('asa-data-loader-done', {detail:{stub:true}}));
  } catch(e) {}
})();
