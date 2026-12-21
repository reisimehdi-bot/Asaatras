/* ASA Boot Lock v1 — فقط reisimehdi-bot/Asaatras — قبل از همه */
(function () {
  if (window.__ASA_BOOT_LOCK__) return;
  window.__ASA_BOOT_LOCK__ = 1;

  var PRIMARY = 'https://cdn.jsdelivr.net/gh/reisimehdi-bot/Asaatras@main/';
  var RAW = 'https://raw.githubusercontent.com/reisimehdi-bot/Asaatras/main/';
  var ONLY = [PRIMARY, RAW, './'];

  // قفل REPOS سراسری — شاخه/ریپوی دیگر مجاز نیست
  function lockRepos() {
    try {
      if (typeof REPOS !== 'undefined') {
        try { REPOS = ONLY.slice(); } catch (e) {}
      }
    } catch (e) {}
    window.ASA_REPOS_LOCKED = ONLY.slice();
    window.ASA_PRIMARY_REPO = 'reisimehdi-bot/Asaatras';
  }
  lockRepos();
  setInterval(lockRepos, 2000);

  // بلاک fetch به ریپوی دوم
  try {
    var _fetch = window.fetch;
    if (_fetch && !window.__ASA_FETCH_LOCK__) {
      window.__ASA_FETCH_LOCK__ = 1;
      window.fetch = function (input, init) {
        var url = typeof input === 'string' ? input : (input && input.url) || '';
        if (/reisimehdidw-2/i.test(url)) {
          console.warn('[ASA Boot] blocked other-repo fetch', url);
          return Promise.reject(new Error('blocked other repo'));
        }
        return _fetch.apply(this, arguments);
      };
    }
  } catch (e) {}

  // خاموش کردن لودرهای قدیمی اگر بعداً تعریف شدند
  window.__ASA_CONFIG_LOADER_V2__ = window.__ASA_CONFIG_LOADER_V2__ || 1;
  window.__ASA_INV_LOADER__ = window.__ASA_INV_LOADER__ || 1;
  window.__ASA_DATA_LOADER_V4__ = window.__ASA_DATA_LOADER_V4__ || 1;
  window.__ASA_DATA_LOADER_V3_SYNC__ = 1;

  console.log('[ASA Boot] locked to reisimehdi-bot/Asaatras only');
})();
