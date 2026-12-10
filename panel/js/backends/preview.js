/*
 * Preview backend. Active when panel/index.html is opened in a normal
 * browser, with no After Effects. Sample selection, no user-data file
 * (presets stay in local storage), browser-native save/open dialogs.
 */
(function (MF) {
  "use strict";

  var HOST_VERSION = "0.2.1";

  function key(index, time, value, outEase, inEase) {
    var dims = typeof value === "number" ? 1 : (value.length === 2 ? 1 : value.length);
    function ease(e) { var a = [], i; for (i = 0; i < dims; i++) { a.push({ speed: e[0], influence: e[1] }); } return a; }
    return { index: index, time: time, value: value, outEase: ease(outEase), inEase: ease(inEase), outType: "bezier", inType: "bezier" };
  }

  var demo = {
    comp: { name: "Product Launch", fps: 30, duration: 10, time: 0 },
    layers: [{ index: 1, name: "Card", type: "shape", locked: false }],
    props: [
      { layerIndex: 1, layerName: "Card", path: [1, 2], name: "Position", parentName: "Transform", spatial: true, separated: false,
        easeDims: 1, numKeys: 2, selectedKeyCount: 2, canExpress: true, hasRig: false, hasOtherExpression: false, locked: false,
        keys: [key(1, 0, [960, 700], [0, 33.3], [0, 33.3]), key(2, 0.6, [960, 540], [0, 33.3], [0, 75])] },
      { layerIndex: 1, layerName: "Card", path: [1, 6], name: "Scale", parentName: "Transform", spatial: false, separated: false,
        easeDims: 3, numKeys: 2, selectedKeyCount: 2, canExpress: true, hasRig: false, hasOtherExpression: false, locked: false,
        keys: [key(1, 0, [80, 80, 100], [0, 33.3], [0, 33.3]), key(2, 0.6, [100, 100, 100], [0, 33.3], [0, 33.3])] },
      { layerIndex: 1, layerName: "Card", path: [1, 11], name: "Opacity", parentName: "Transform", spatial: false, separated: false,
        easeDims: 1, numKeys: 1, selectedKeyCount: 0, canExpress: true, hasRig: false, hasOtherExpression: false, locked: false,
        keys: [] }
    ]
  };
  /* Make the demo Position curve a real ease-out: fast start, gentle landing. */
  demo.props[0].keys[0].outEase = [{ speed: 160 / 0.6 * 0.8 / 0.3, influence: 30 }];

  function findDemo(t) {
    for (var i = 0; i < demo.props.length; i++) {
      if (demo.props[i].layerIndex === t.layerIndex && demo.props[i].path.join() === t.path.join()) { return demo.props[i]; }
    }
    return null;
  }

  function callProject(fn, args) {
    var data, i, p, n = 0, skipped = [];
    if (fn === "mfPing") { data = { version: HOST_VERSION, appVersion: "preview" }; }
    else if (fn === "mfGetSelection") { data = JSON.parse(JSON.stringify({ comp: demo.comp, layers: demo.layers, props: demo.props })); }
    else if (fn === "mfApplySpring") {
      for (i = 0; i < args.targets.length; i++) {
        p = findDemo(args.targets[i]);
        if (p && p.numKeys >= 2) { p.hasRig = true; n++; }
        else if (p) { skipped.push({ name: p.layerName + " > " + p.name, reason: "needs at least two keyframes" }); }
      }
      data = { applied: n, skipped: skipped };
    } else if (fn === "mfRemoveSpring" || fn === "mfBakeSpring") {
      for (i = 0; i < args.targets.length; i++) { p = findDemo(args.targets[i]); if (p && p.hasRig) { p.hasRig = false; n++; } }
      data = { skipped: [] };
      data[fn === "mfRemoveSpring" ? "removed" : "baked"] = n;
    } else if (fn === "mfApplyEase") {
      for (i = 0; i < args.targets.length; i++) { n += args.targets[i].keys.length; }
      data = { changed: n, skipped: [] };
    } else {
      return Promise.reject(new Error("Unknown host call: " + fn));
    }
    return new Promise(function (resolve) { setTimeout(function () { resolve(data); }, 40); });
  }

  var theme = {
    read: function () { return null; },              /* keep stylesheet defaults */
    onChange: function () { return function () {}; }
  };

  var fs = {
    /* No user-data file in preview: store.js keeps presets in local storage only. */
    userDataFile: function () { return null; },
    saveDialog: function (opts) {
      var a = MF.ui.el("a", {
        href: URL.createObjectURL(new Blob([opts.text], { type: "application/json" })),
        download: opts.suggestedName || "download.json"
      });
      document.body.appendChild(a); a.click(); a.remove();
      return Promise.resolve({ saved: true });
    },
    openDialog: function (opts) {
      return new Promise(function (resolve) {
        var exts = (opts.extensions || ["json"]).map(function (e) { return "." + e; }).join(",");
        var input = MF.ui.el("input", { type: "file", accept: exts });
        input.addEventListener("change", function () {
          var picked = input.files[0];
          if (!picked) { resolve(null); return; }
          var reader = new FileReader();
          reader.onload = function () { resolve({ text: String(reader.result), name: picked.name }); };
          reader.readAsText(picked);
        });
        input.click();
      });
    }
  };

  function create() {
    return { kind: "preview", callProject: callProject, theme: theme, fs: fs };
  }

  window.MF = window.MF || {};
  MF.backends = MF.backends || {};
  MF.backends.preview = create;
})(window.MF);
