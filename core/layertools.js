/*
 * MotionForge core: Layer Toolkit rules the panel needs before it calls the
 * host. newName must give exactly what mfLtNewName in host/hostscript.jsx
 * gives; test/host.test.js runs both on the same cases.
 */
(function (root, factory) {
  var api = factory();
  /* Browser first: with CEP's --mixed-context the page also has Node's `module`. */
  if (typeof window !== "undefined" && window.document) { window.MF = window.MF || {}; window.MF.layerTools = api; }
  else if (typeof module === "object" && module.exports) { module.exports = api; }
  else { root.MF = root.MF || {}; root.MF.layerTools = api; }
})(this, function () {
  "use strict";

  function replaceAll(s, find, repl, matchCase) {
    if (!find) { return s; }
    var hay = matchCase ? s : s.toLowerCase(), needle = matchCase ? find : find.toLowerCase(), out = "", from = 0, k;
    for (k = 0; k <= hay.length - needle.length; k++) {
      if (hay.substr(k, needle.length) === needle) {
        out += s.substring(from, k) + repl;
        from = k + needle.length;
        k = from - 1;
      }
    }
    return out + s.substring(from);
  }

  /* "#" runs become the number, zero-padded to the run's length. */
  function number(s, n) {
    return s.replace(/#+/g, function (run) {
      var t = String(n);
      while (t.length < run.length) { t = "0" + t; }
      return t;
    });
  }

  /*
   * The new name of the i-th renamed layer (0-based, top to bottom).
   * opts: { base, find, replace, matchCase, prefix, suffix, start, step }.
   */
  function newName(name, i, a) {
    var s = a.base ? String(a.base) : name;
    s = replaceAll(s, a.find ? String(a.find) : "", a.replace ? String(a.replace) : "", !!a.matchCase);
    s = (a.prefix ? String(a.prefix) : "") + s + (a.suffix ? String(a.suffix) : "");
    var start = Number(a.start), stepN = Number(a.step);
    s = number(s, (isFinite(start) ? start : 1) + i * (isFinite(stepN) && a.step !== "" && a.step != null ? stepN : 1));
    s = s.replace(/^\s+|\s+$/g, "");
    return s.length > 255 ? s.substr(0, 255) : s;
  }

  /* Planned names for layers given as [{ index, name, locked }], top to bottom; locked ones keep theirs. */
  function renamePlan(layers, opts) {
    var sorted = layers.slice().sort(function (x, y) { return x.index - y.index; }), n = 0;
    return sorted.map(function (L) {
      if (L.locked) { return { index: L.index, from: L.name, to: L.name, skipped: "layer is locked" }; }
      var to = newName(L.name, n++, opts);
      return to ? { index: L.index, from: L.name, to: to } : { index: L.index, from: L.name, to: L.name, skipped: "the new name would be empty" };
    });
  }

  /* Seconds each layer starts at, in order, for the timeline sketch in the panel. */
  function sequenceStarts(layers, opts) {
    var chain = opts.mode === "chain", step = Number(opts.step) || 0, overlap = Number(opts.overlap) || 0;
    var start = opts.from === "playhead" ? (Number(opts.time) || 0) : (layers.length ? layers[0].inPoint : 0);
    var out = [], prevOut = 0;
    layers.forEach(function (L, i) {
      var t = chain ? (i === 0 ? start : prevOut - overlap) : start + step * i;
      out.push(t);
      prevOut = t + (L.outPoint - L.inPoint);
    });
    return out;
  }

  return { newName: newName, renamePlan: renamePlan, sequenceStarts: sequenceStarts };
});
