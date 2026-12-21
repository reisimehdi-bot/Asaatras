/* DISABLED — replaced by asa-ship-safe.js (prevents customer name destruction) */
(function () {
  window.__ASA_DEDUPE_SHIP_V1__ = 1;
  window.__ASA_DEDUPE_SHIP_V2__ = 1;
  window.ASA_DEDUPE_SHIP = function () {
    try {
      if (typeof window.ASA_APPLY_SHIP_PATCH === 'function') window.ASA_APPLY_SHIP_PATCH();
    } catch (e) {}
  };
  console.log('[ASA] dedupe rebuild disabled — use ship-safe');
})();
