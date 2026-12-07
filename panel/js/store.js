/*
 * User preset storage and preset files.
 *
 * Presets live in the user-data file MF.host.fs.userDataFile("presets.json")
 * supplies, written atomically where the backend supports it. The panel's
 * local storage keeps a mirror, used when that file can't be reached and
 * in browser preview. Presets saved by 0.1.0 (local storage only) are
 * moved into the file on first run.
 */
(function (MF) {
  "use strict";

  var KEY = "motionforge.presets.v1";
  var listeners = [];
  var cache = null;

  var file = MF.host.fs.userDataFile("presets.json");

  function readLocal() {
    try { var raw = window.localStorage.getItem(KEY); return raw ? JSON.parse(raw) : []; }
    catch (e) { return []; }
  }

  function writeLocal(list) {
    try { window.localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch (e) { return false; }
  }

  function readFile() {
    if (!file) { return null; }
    var r = file.read();
    if (r && typeof r === "object" && r.error) {
      MF.ui.toast("Your preset file could not be read, so presets are loading from the panel's backup copy. (" + r.error + ")", "warn");
      return null;
    }
    if (r === null) { return null; }
    try {
      var data = JSON.parse(r);
      return data && data.presets instanceof Array ? data.presets : [];
    } catch (e) {
      MF.ui.toast("Your preset file could not be read, so presets are loading from the panel's backup copy. (" + e.message + ")", "warn");
      return null;
    }
  }

  function writeFile(list) {
    if (!file) { return true; }
    var r = file.write(MF.presets.exportLibrary(list, new Date().toISOString()));
    if (!r.ok) { MF.ui.toast("Could not save presets to " + (r.path || file.path) + ": " + r.error, "bad"); }
    return r.ok === true;
  }

  function valid(list) { return list.filter(function (p) { return MF.presets.validate(p).ok; }); }

  /* ---------- Public API ---------- */

  function load() {
    if (cache) { return cache.slice(); }
    /* File still loading (UXP): serve the mirror without caching it or
       migrating it, or the mirror would overwrite the real file. */
    if (file && file.loaded === false) { return valid(readLocal()); }
    var fromFile = readFile();
    if (fromFile === null) {
      cache = valid(readLocal());
      if (file && cache.length) { writeFile(cache); } /* migrate 0.1.0 presets into the file */
    } else {
      cache = valid(fromFile);
    }
    return cache.slice();
  }

  function save(list) {
    var okFile = writeFile(list); /* reports its own failure */
    writeLocal(list);
    cache = list.slice();
    listeners.forEach(function (fn) { fn(); });
    return okFile;
  }

  function slug(name) {
    var s = String(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "preset";
    return "user-" + s + "-" + Date.now().toString(36);
  }

  /* Adds a preset; returns the validation result. */
  function add(name, kind, params) {
    var p = {
      schemaVersion: MF.presets.SCHEMA_VERSION,
      id: slug(name),
      name: String(name).trim().slice(0, 60),
      kind: kind,
      category: "My presets",
      lite: true,
      params: params
    };
    var v = MF.presets.validate(p);
    if (!v.ok) { return v; }
    var list = load();
    list.push(p);
    save(list);
    return v;
  }

  function remove(id) { save(load().filter(function (p) { return p.id !== id; })); }

  /* Clears the cache and re-emits onChange. The UXP backend reads the
     user-data file asynchronously; this is called once that read lands
     so views redraw with the real list. */
  function refresh() {
    cache = null;
    load();
    listeners.forEach(function (fn) { fn(); });
  }

  if (file && file.ready && typeof file.ready.then === "function") {
    file.ready.then(refresh, function () { /* preload errors are surfaced by readFile */ });
  }

  function onChange(fn) {
    listeners.push(fn);
    return function () { listeners = listeners.filter(function (f) { return f !== fn; }); };
  }

  function location() { return file ? file.path : "this panel's local storage"; }

  /* ---------- Import / export ---------- */

  function exportFile() {
    var list = load();
    var text = MF.presets.exportLibrary(list, new Date().toISOString());
    MF.host.fs.saveDialog({
      title: "Export MotionForge presets",
      suggestedName: "motionforge-presets.json",
      extensions: ["json"],
      text: text
    }).then(function (r) {
      if (!r.saved) {
        if (r.reason) { MF.ui.toast("Could not write the file (" + r.reason + ").", "bad"); }
        return;
      }
      MF.ui.toast("Exported " + list.length + " preset" + (list.length === 1 ? "" : "s") + ".", "ok");
    });
  }

  function importText(text) {
    var r = MF.presets.importLibrary(text);
    if (!r.presets.length) {
      MF.ui.toast(r.rejected.length ? r.rejected[0].errors[0] : "The file has no presets.", "bad");
      return;
    }
    var list = load(), ids = {}, added = 0;
    list.forEach(function (p) { ids[p.id] = true; });
    r.presets.forEach(function (p) { if (!ids[p.id]) { list.push(p); ids[p.id] = true; added++; } });
    save(list);
    var msg = "Imported " + added + " preset" + (added === 1 ? "" : "s") + ".";
    if (r.presets.length > added) { msg += " " + (r.presets.length - added) + " already in your library."; }
    if (r.rejected.length) { msg += " " + r.rejected.length + " invalid and left out."; }
    MF.ui.toast(msg, r.rejected.length ? "warn" : "ok");
  }

  function importFile() {
    MF.host.fs.openDialog({
      title: "Import MotionForge presets",
      extensions: ["json"]
    }).then(function (r) {
      if (!r) { return; }
      if (r.error) { MF.ui.toast("Could not read the file (" + r.error + ").", "bad"); return; }
      importText(r.text);
    });
  }

  MF.store = {
    load: load, add: add, remove: remove, onChange: onChange, refresh: refresh,
    exportFile: exportFile, importFile: importFile, importText: importText, location: location
  };
})(window.MF);
