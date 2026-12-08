/* ASA Config Loader v2 SAFE — branches/sub-branches/headers/repo sources */
(function () {
  'use strict';
  if (window.__ASA_CONFIG_LOADER_V2__) return;
  window.__ASA_CONFIG_LOADER_V2__ = 1;

  var FALLBACK_REPOS = [
    'https://raw.githubusercontent.com/reisimehdi-bot/Asaatras/main',
    'https://raw.githubusercontent.com/reisimehdidw-2/Asaatras/main'
  ];
  var FILE_LOCAL = {
    sources: ['./repo-sources.json'],
    branches: ['./branches.json'],
    subBranches: ['./sub-branches.json'],
    headers: ['./headers.json', './columns.json']
  };
  var FILE_REMOTE = {
    sources: ['repo-sources.json'],
    branches: ['branches.json'],
    subBranches: ['sub-branches.json'],
    headers: ['headers.json', 'columns.json']
  };
  var LS_PREFIX = 'asa_cfg_v2_';
  var MAX_RETRY = 8, TIMEOUT_MS = 20000, POLL_MS = 150000;
  var APPLY_HIDE = (window.ASA_CONFIG_APPLY_HIDE === true);

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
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
    var u = url + (url.indexOf('?') > -1 ? '&' : '?') + 't=' + Date.now();
    return fetch(u, { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (timer) clearTimeout(timer); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .catch(function (e) { if (timer) clearTimeout(timer); throw e; });
  }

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
    var locals = FILE_LOCAL[name] || [];
    var remotes = [];
    (repos || FALLBACK_REPOS).forEach(function (b) {
      (FILE_REMOTE[name] || []).forEach(function (f) { remotes.push(b + '/' + f); });
    });
    var tryLocal = function () {
      return raceOk(locals).catch(function () {
        if (!online()) return Promise.reject(new Error('offline'));
        return raceOk(remotes);
      });
    };
    var cached = lsGet(name);
    return tryLocal()
      .then(function (res) {
        var text = stripBOM(res.text);
        lsSet(name, text);
        return JSON.parse(text);
      })
      .catch(function () {
        if (cached) {
          try { return JSON.parse(stripBOM(cached)); } catch (e) {}
        }
        throw new Error('no ' + name);
      });
  }

  function applyBranches(data) {
    if (!data) return;
    try {
      if (data.equipmentBranches && window.EQUIP_BRANCHES) {
        data.equipmentBranches.forEach(function (b) {
          var found = window.EQUIP_BRANCHES.find(function (x) { return x.id === b.id; });
          if (found && b.label) found.label = b.label;
        });
      }
    } catch (e) {}
  }

  function applyHeaders(data) {
    if (!data || !data.tables) return;
    try {
      Object.keys(data.tables).forEach(function (tid) {
        var cols = data.tables[tid];
        if (!Array.isArray(cols)) return;
        cols.forEach(function (col) {
          if (!col || !col.key || !col.label) return;
          var ths = document.querySelectorAll('th[data-key="' + col.key + '"], [data-col="' + col.key + '"]');
          ths.forEach(function (th) {
            var textNode = null;
            for (var i = 0; i < th.childNodes.length; i++) {
              if (th.childNodes[i].nodeType === 3 && th.childNodes[i].textContent.trim()) {
                textNode = th.childNodes[i]; break;
              }
            }
            if (textNode) textNode.textContent = col.label;
            else if (!th.querySelector('button, .filter-btn')) th.textContent = col.label;
          });
        });
      });
    } catch (e) {}
  }

  var state = { sources: null, branches: null, subBranches: null, headers: null };

  function applyAll() {
    applyBranches(state.branches);
    applyHeaders(state.headers);
    try { window.dispatchEvent(new CustomEvent('asa-config-updated-v2', { detail: state })); } catch (e) {}
  }

  function syncOnce() {
    var repos = FALLBACK_REPOS.slice();
    if (state.sources && state.sources.repos) repos = state.sources.repos;
    return Promise.all([
      loadOne('sources', repos).then(function (d) { state.sources = d; if (d && d.repos) repos = d.repos; }).catch(function () {}),
      loadOne('branches', repos).then(function (d) { state.branches = d; }).catch(function () {}),
      loadOne('subBranches', repos).then(function (d) { state.subBranches = d; }).catch(function () {}),
      loadOne('headers', repos).then(function (d) { state.headers = d; }).catch(function () {})
    ]).then(function () { applyAll(); });
  }

  function start() {
    // Wait for Stage-A inflate on weak devices (up to ~3 min)
    var tries = 0;
    function waitThenSync() {
      tries++;
      var ready = false;
      try { if (window.__ASA_EMBEDDED_DATA && window.__ASA_EMBEDDED_DATA.length) ready = true; } catch (e) {}
      try { if (typeof ITEMS !== 'undefined' && ITEMS && ITEMS.length) ready = true; } catch (e) {}
      if (ready || tries > 360) {
        setTimeout(function () { syncOnce(); setInterval(syncOnce, POLL_MS); }, 500);
        return;
      }
      var w = tries < 40 ? 300 : (tries < 120 ? 500 : 900);
      setTimeout(waitThenSync, w);
    }
    setTimeout(waitThenSync, 2000);
  }

  window.ASAConfig = {
    selfTest: function () { return { ok: true, state: state, v: 2 }; },
    applyNow: function () { return syncOnce(); },
    getState: function () { return state; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
