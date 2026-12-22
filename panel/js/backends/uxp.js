/*
 * UXP backend. Active when the panel is loaded by After Effects' UXP
 * runtime. The only panel file that names require("uxp") or document.theme.
 *
 * Project calls go straight to host/aehost.js: no string eval, no URI
 * encoding. Function names and the {ok, data | error} envelope match the
 * CEP backend, so studios reach both through MF.host.call() unchanged.
 *
 * Returns null when UXP is not the current runtime; host.js then tries
 * the next backend.
 */
(function (MF) {
  "use strict";

  function message(e) { return e && e.message ? e.message : String(e); }

  function uxpModule() {
    if (typeof require !== "function") { return null; }
    try { return require("uxp"); } catch (e) { return null; }
  }

  /* Unconfirmed which base UXP resolves a page script's relative require()
     against; try the plugin root, then the page's folder. */
  var AEHOST_PATHS = ["./host/aehost.js", "../host/aehost.js"];

  function loadAeHost() {
    var errors = [];
    for (var i = 0; i < AEHOST_PATHS.length; i++) {
      try { return { mod: require(AEHOST_PATHS[i]) }; }
      catch (e) { errors.push(AEHOST_PATHS[i] + ": " + message(e)); }
    }
    return { error: errors.join("; ") };
  }

  function create() {
    var uxp = uxpModule();
    if (!uxp) { return null; }

    /* ---------- Project RPC ---------- */

    var aehost = loadAeHost();

    function callProject(fn, args) {
      return new Promise(function (resolve, reject) {
        if (!aehost.mod) {
          reject(new Error("MotionForge could not load its After Effects script (" + aehost.error + "). Reinstall MotionForge."));
          return;
        }
        var impl = aehost.mod[fn];
        if (typeof impl !== "function") { reject(new Error("Unknown host call: " + fn)); return; }
        var env;
        try { env = impl(args === undefined ? {} : args); }
        catch (e) { reject(new Error("After Effects reported: " + message(e))); return; }
        if (env && env.ok === true) { resolve(env.data); }
        else { reject(new Error((env && env.error) || "After Effects reported an unknown problem.")); }
      });
    }

    /* ---------- Theme ---------- */
    /*
     * UXP publishes the host colours as CSS variables; read the real
     * background from --uxp-host-background-color. document.theme gives
     * the brightness step as a fallback and fires when the user changes it.
     */
    var STEP_BG = { darkest: [29, 29, 29], dark: [50, 50, 50], light: [184, 184, 184], lightest: [240, 240, 240] };

    function parseColor(s) {
      var m = /^#([0-9a-f]{6})$/i.exec(s);
      if (m) { var n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
      m = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(s);
      return m ? [+m[1], +m[2], +m[3]] : null;
    }

    var theme = {
      read: function () {
        try {
          var c = parseColor(getComputedStyle(document.documentElement).getPropertyValue("--uxp-host-background-color").trim());
          if (c) { return { bg: c }; }
        } catch (e) { /* fall back to the brightness step */ }
        var step = document.theme && document.theme.getCurrent ? document.theme.getCurrent() : "dark";
        return { bg: STEP_BG[step] || STEP_BG.dark };
      },
      onChange: function (fn) {
        if (!document.theme || !document.theme.onUpdated) { return function () {}; }
        document.theme.onUpdated.addListener(fn);
        return function () { document.theme.onUpdated.removeListener(fn); };
      }
    };

    /* ---------- Filesystem ---------- */

    var storage = uxp.storage || {};
    var lfs = storage.localFileSystem || null;
    var utf8 = storage.formats ? { format: storage.formats.utf8 } : {};

    var fs = {
      /*
       * UXP file I/O is async; store.js reads and writes synchronously. The
       * handle keeps the text in memory: `loaded` says whether the first read
       * has finished and `ready` resolves when it has. Writes update memory at
       * once and reach disk in order, never before that first read, and a read
       * that finishes after a write does not overwrite it.
       */
      userDataFile: function (name) {
        if (!lfs) { return null; }
        var state = { loaded: false, dirty: false, text: null };

        var ready = lfs.getDataFolder()
          .then(function (dir) { return dir.getEntry(name).then(null, function () { return null; }); })
          .then(function (entry) { return entry ? entry.read(utf8) : null; })
          .then(function (text) { if (!state.dirty) { state.text = text; } },
                function (e) { if (!state.dirty) { state.text = { error: message(e) }; } })
          .then(function () { state.loaded = true; });

        var queue = ready;

        function persist(text) {
          return lfs.getDataFolder()
            .then(function (dir) { return dir.createFile(name, { overwrite: true }); })
            .then(function (file) { return file.write(text, utf8); });
        }

        return {
          path: "MotionForge's plugin data folder (" + name + ")",
          ready: ready,
          get loaded() { return state.loaded; },
          read: function () { return state.loaded ? state.text : null; },
          write: function (text) {
            state.text = text;
            state.dirty = true;
            queue = queue.then(function () { return persist(text); }).then(null, function (e) {
              MF.ui.toast("Could not save presets: " + message(e), "bad");
            });
            return { ok: true };
          }
        };
      },

      saveDialog: function (opts) {
        if (!lfs) { return Promise.resolve({ saved: false, reason: "file dialogs are not available" }); }
        return lfs.getFileForSaving(opts.suggestedName || "untitled.json", { types: opts.extensions || ["json"] })
          .then(function (file) {
            if (!file) { return { saved: false }; }
            return file.write(opts.text, utf8).then(function () { return { saved: true, path: file.nativePath }; });
          })
          .then(null, function (e) { return { saved: false, reason: message(e) }; });
      },

      openDialog: function (opts) {
        if (!lfs) { return Promise.resolve(null); }
        return lfs.getFileForOpening({ types: opts.extensions || ["json"], allowMultiple: false })
          .then(function (file) {
            if (!file) { return null; }
            return file.read(utf8).then(function (text) { return { text: text, name: file.name }; });
          })
          .then(null, function (e) { return { error: message(e) }; });
      }
    };

    /* ---------- Network (license checks) and links ---------- */

    function postForm(url, fields) {
      var data = Object.keys(fields).map(function (k) { return encodeURIComponent(k) + "=" + encodeURIComponent(fields[k]); }).join("&");
      return fetch(url, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: data })
        .then(function (r) { return r.text().then(function (t) { var b = null; try { b = JSON.parse(t); } catch (e) {} return { status: r.status, body: b }; }); },
          function () { return { status: 0, body: null }; });
    }

    function openURL(url) {
      var uxp = uxpModule();
      try { if (uxp && uxp.shell) { uxp.shell.openExternal(url); } } catch (e) { /* no shell: nothing to open */ }
    }

    return { kind: "ae-uxp", callProject: callProject, theme: theme, fs: fs, net: { postForm: postForm }, openURL: openURL };
  }

  window.MF = window.MF || {};
  MF.backends = MF.backends || {};
  MF.backends.uxp = create;
})(window.MF);
