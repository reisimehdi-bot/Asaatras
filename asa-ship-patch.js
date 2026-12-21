/* ASA Ship Patch — DISABLED (asa-dedupe-ship.js v2 owns this) */
(function () {
  if (window.__ASA_SHIP_PATCH_V3__) return;
  window.__ASA_SHIP_PATCH_V3__ = 1;
  // no-op: جلوگیری از پرش جدول؛ منطق ارسال در asa-dedupe-ship.js است
  window.ASA_APPLY_SHIP_PATCH = function () {
    try {
      if (typeof window.ASA_DEDUPE_SHIP === 'function') window.ASA_DEDUPE_SHIP();
    } catch (e) {}
  };
  console.log('[ASA ShipPatch] deferred to dedupe-ship v2');
})();
