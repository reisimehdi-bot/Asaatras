/* ASA Config Loader STUB — full config comes from 7-JSON meta files */
(function(){
  'use strict';
  if (window.__ASA_CONFIG_LOADER_V2__) return;
  window.__ASA_CONFIG_LOADER_V2__ = 1;
  console.log('[ASA] config-loader stub active (meta JSON via asa-json-loader)');
  try {
    window.dispatchEvent(new CustomEvent('asa-config-updated-v2', {detail:{stub:true}}));
  } catch(e) {}
})();
