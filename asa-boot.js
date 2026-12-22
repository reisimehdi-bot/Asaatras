/* ASA Boot Lock v3 — local first, then Asaatras hub */
(function () {
  if (window.__ASA_BOOT_LOCK_V3__) return;
  window.__ASA_BOOT_LOCK_V3__ = 1;
  window.__ASA_BOOT_LOCK__ = 1;
  var ONLY = [
    './',
    'https://cdn.jsdelivr.net/gh/reisimehdi-bot/Asaatras@main/',
    'https://raw.githubusercontent.com/reisimehdi-bot/Asaatras/main/'
  ];
  function lock() {
    try { if (typeof REPOS !== 'undefined') REPOS = ONLY.slice(); } catch (e) {}
    window.ASA_REPOS_LOCKED = ONLY.slice();
  }
  lock();
  setInterval(lock, 5000);
  try {
    var _f = window.fetch;
    if (_f && !window.__ASA_FETCH_LOCK__) {
      window.__ASA_FETCH_LOCK__ = 1;
      window.fetch = function (input, init) {
        var url = typeof input === 'string' ? input : (input && input.url) || '';
        if (/reisimehdidw-2/i.test(url)) {
          return Promise.reject(new Error('blocked other repo'));
        }
        return _f.apply(this, arguments);
      };
    }
  } catch (e) {}
  window.__ASA_CONFIG_LOADER_V2__ = 1;
  window.__ASA_INV_LOADER__ = 1;
  window.__ASA_DATA_LOADER_V4__ = 1;
  console.log('[ASA Boot v3] local-first + reisimehdi-bot/Asaatras');
})();
