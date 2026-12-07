/*
 * CEP backend. Active when the panel is loaded by After Effects' CEP
 * runtime. Everything that names CSInterface, cep.fs, cep_node or
 * SystemPath lives in this file; nothing above it does.
 *
 * MF.backends.cep() returns a backend object, or null when CEP is not
 * the current runtime. MF.host (panel/js/host.js) picks it.
 */
(function (MF) {
  "use strict";

  function create() {
    if (typeof window.__adobe_cep__ === "undefined") { return null; }
    var cs = new CSInterface();

    /* ---------- Project RPC ---------- */

    function callProject(fn, args) {
      var arg = args === undefined ? "" : encodeURIComponent(JSON.stringify(args));
      return new Promise(function (resolve, reject) {
        cs.evalScript(fn + '("' + arg + '")', function (res) {
          if (!res || res === "EvalScript error." || res === "undefined") {
            reject(new Error("After Effects did not answer. Close and reopen the MotionForge panel; if it persists, reinstall MotionForge."));
            return;
          }
          var env;
          try { env = JSON.parse(res); }
          catch (e) { reject(new Error("Unexpected reply from After Effects: " + String(res).slice(0, 120))); return; }
          if (env && env.ok === true) { resolve(env.data); }
          else { reject(new Error((env && env.error) || "After Effects reported an unknown problem.")); }
        });
      });
    }

    /* ---------- Theme ---------- */

    var theme = {
      read: function () {
        try {
          var c = cs.getHostEnvironment().appSkinInfo.panelBackgroundColor.color;
          return { bg: [c.red, c.green, c.blue] };
        } catch (e) { return null; }
      },
      onChange: function (fn) {
        cs.addEventListener(CSInterface.THEME_COLOR_CHANGED_EVENT, fn);
        return function () { cs.removeEventListener(CSInterface.THEME_COLOR_CHANGED_EVENT, fn); };
      }
    };

    /* ---------- Filesystem ---------- */

    function nodeRequire() {
      if (typeof window.cep_node !== "undefined" && window.cep_node.require) { return window.cep_node.require; }
      if (typeof require === "function") { return require; }
      return null;
    }

    var nodeFs = (function () {
      var req = nodeRequire();
      if (!req) { return null; }
      try { return { fs: req("fs"), path: req("path") }; }
      catch (e) { return null; }
    })();

    var cepFs = window.cep && window.cep.fs ? window.cep.fs : null;

    var fs = {
      userDataFile: function (name) {
        if (!nodeFs) { return null; }
        var dir = nodeFs.path.join(cs.getSystemPath(SystemPath.USER_DATA), "MotionForge");
        var fpath = nodeFs.path.join(dir, name);
        return {
          path: fpath,
          read: function () {
            try {
              if (!nodeFs.fs.existsSync(fpath)) { return null; }
              return nodeFs.fs.readFileSync(fpath, "utf8");
            } catch (e) { return { error: e.message }; }
          },
          write: function (text) {
            try {
              if (!nodeFs.fs.existsSync(dir)) { nodeFs.fs.mkdirSync(dir, { recursive: true }); }
              var tmp = fpath + ".tmp";
              nodeFs.fs.writeFileSync(tmp, text, "utf8");
              nodeFs.fs.renameSync(tmp, fpath);
              return { ok: true };
            } catch (e) { return { ok: false, error: e.message, path: fpath }; }
          }
        };
      },
      saveDialog: function (opts) {
        if (!cepFs) { return Promise.resolve({ saved: false, reason: "no dialog" }); }
        var res = cepFs.showSaveDialogEx(opts.title || "Save", "", opts.extensions || ["json"], opts.suggestedName || "untitled.json");
        if (res.err || !res.data) { return Promise.resolve({ saved: false }); }
        var w = cepFs.writeFile(res.data, opts.text);
        if (w.err) { return Promise.resolve({ saved: false, reason: "error " + w.err }); }
        return Promise.resolve({ saved: true, path: res.data });
      },
      openDialog: function (opts) {
        if (!cepFs) { return Promise.resolve(null); }
        var res = cepFs.showOpenDialogEx(false, false, opts.title || "Open", "", opts.extensions || ["json"]);
        if (res.err || !res.data || !res.data.length) { return Promise.resolve(null); }
        var f = cepFs.readFile(res.data[0]);
        if (f.err) { return Promise.resolve({ error: "error " + f.err }); }
        return Promise.resolve({ text: f.data, name: res.data[0] });
      }
    };

    return { kind: "ae-cep", callProject: callProject, theme: theme, fs: fs };
  }

  window.MF = window.MF || {};
  MF.backends = MF.backends || {};
  MF.backends.cep = create;
})(window.MF);
