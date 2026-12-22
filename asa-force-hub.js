/* ASA Force Hub Apply — مستقل از لودر؛ JSON هاب را حتماً اعمال می‌کند */
(function () {
  if (window.__ASA_FORCE_HUB__) return;
  window.__ASA_FORCE_HUB__ = 1;

  function getCusts() {
    try {
      if (typeof TRACKING_CUSTOMERS !== 'undefined' && Array.isArray(TRACKING_CUSTOMERS) && TRACKING_CUSTOMERS.length)
        return TRACKING_CUSTOMERS;
    } catch (e) {}
    try {
      if (window.__ASA_TRACKING_CUSTOMERS && window.__ASA_TRACKING_CUSTOMERS.length)
        return window.__ASA_TRACKING_CUSTOMERS;
    } catch (e) {}
    return null;
  }

  function applyHubProducts(data) {
    if (!data || !Array.isArray(data.items)) return false;
    window.ASA_PRODUCTS = data;
    window.__ASA_REMOTE_PRODUCTS = data;

    try {
      if (typeof applyProducts === 'function') applyProducts(data, true);
    } catch (e) {
      console.warn('[FORCE HUB] applyProducts', e);
    }

    var custs = getCusts();
    if (!custs) {
      console.warn('[FORCE HUB] TRACKING not ready');
      return false;
    }

    var serial = 'RS-FL3100H-U-003-0010';
    var serialAlts = ['RS-FL3100H-U-003-0010','RS-FL3100H-003-UI-0010','RS-FL3100H-003-U-0010','RS-FL3100H-UI-003-0010'];
    var amani = null;
    data.items.forEach(function (it) {
      if (it && String(it.serial || '') === serial) amani = it;
    });

    if (amani) {
      var found = null, from = null;
      custs.forEach(function (c) {
        (c.products || []).forEach(function (p) {
          if (String(p.serial || '') === serial) {
            found = p;
            from = c;
          }
        });
      });
      var row = found || { serial: serial, qty: 1 };
      row.customer = amani.customer || 'فاز 14 سایت 2 کنگان';
      row.dest = amani.dest || '';
      row.sendDate = amani.sendDate || '1405/09/25';
      row.svc = amani.svc || 'ارسال امانی — نصب جهت تست';
      row.svcLabel = amani.svcLabel || 'ارسال امانی — نصب جهت تست';
      row.status = 'امانی';
      row.supportReceived = false;

      if (!found) {
        var name = row.customer;
        var target = null;
        for (var i = 0; i < custs.length; i++) {
          if (String(custs[i].name || '') === name) {
            target = custs[i];
            break;
          }
        }
        if (!target) {
          target = { id: 'force-amani', name: name, products: [] };
          custs.push(target);
        }
        target.products = target.products || [];
        target.products.push(row);
      } else if (from && String(from.name || '') !== row.customer) {
        from.products = (from.products || []).filter(function (p) {
          return String(p.serial || '') !== serial;
        });
        var t2 = null;
        for (var j = 0; j < custs.length; j++) {
          if (String(custs[j].name || '') === row.customer) {
            t2 = custs[j];
            break;
          }
        }
        if (!t2) {
          t2 = { id: 'force-amani2', name: row.customer, products: [] };
          custs.push(t2);
        }
        t2.products.push(row);
      }
    }

    // همگام‌سازی فیلدهای همه آیتم‌های موجود از هاب
    try {
      var map = {};
      data.items.forEach(function (it) {
        if (it && it.serial) map[String(it.serial).trim()] = it;
      });
      custs.forEach(function (c) {
        (c.products || []).forEach(function (p) {
          if (!p || !p.serial) return;
          var it = map[String(p.serial).trim()];
          if (!it) return;
          ['sendDate', 'svcLabel', 'svc', 'dest', 'status', 'requestNo', 'partNo', 'supportReceived', 'history', 'note'].forEach(function (f) {
            if (it[f] !== undefined && it[f] !== null && it[f] !== '') p[f] = it[f];
          });
          if (!it.sendDate && !it.send_date) {
            try { delete p.sendDate; } catch (e) { p.sendDate = ''; }
          }
        });
      });
    } catch (e) {}

    try { TRACKING_CUSTOMERS = custs; } catch (e) {}
    try { window.__ASA_TRACKING_CUSTOMERS = custs; } catch (e) {}
    try {
      if (typeof __asaInvalidateTrackingSnapshot === 'function') __asaInvalidateTrackingSnapshot();
    } catch (e) {}
    try {
      if (typeof renderTracking === 'function') renderTracking();
    } catch (e) {}
    try {
      if (typeof updateTrackingStats === 'function') updateTrackingStats();
    } catch (e) {}

    console.log('[FORCE HUB] products applied', data.items.length, data.version || '');
    return true;
  }

  function applyHubInventory(data) {
    if (!data || !data.items) return;
    window.ITEMS = data.items;
    window.ASA_INVENTORY = data;
    window.__ASA_EMBEDDED_DATA = data.items;
    try {
      if (typeof renderTable === 'function') renderTable();
    } catch (e) {}
    console.log('[FORCE HUB] inventory applied', data.items.length);
  }

  function load() {
    var bust = '?_force=' + Date.now();
    fetch('./products.json' + bust, { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      })
      .then(function (data) {
        if (!applyHubProducts(data)) setTimeout(function () { applyHubProducts(data); }, 2000);
        setTimeout(function () { applyHubProducts(data); }, 5000);
      })
      .catch(function (e) {
        console.warn('[FORCE HUB] products', e);
      });

    fetch('./inventory.json' + bust, { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      })
      .then(applyHubInventory)
      .catch(function (e) {
        console.warn('[FORCE HUB] inventory', e);
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      setTimeout(load, 2500);
    });
  } else {
    setTimeout(load, 2500);
  }
  setTimeout(load, 8000);

  window.ASA_FORCE_HUB_NOW = load;
})();
