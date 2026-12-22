/*
 * Preview backend. Active when panel/index.html is opened in a normal
 * browser, with no After Effects. Simulates a full multi-layer composition
 * with atomic Undo/Redo history for SaaS presets, springs and curves.
 */
(function (MF) {
  "use strict";

  var HOST_VERSION = "0.2.1";

  function key(index, time, value, outEase, inEase) {
    var dims = typeof value === "number" ? 1 : (value.length === 2 ? 1 : value.length);
    function ease(e) { var a = [], i; for (i = 0; i < dims; i++) { a.push({ speed: e[0], influence: e[1] }); } return a; }
    return { index: index, time: time, value: value, outEase: ease(outEase), inEase: ease(inEase), outType: "bezier", inType: "bezier" };
  }

  function clone(v) { return JSON.parse(JSON.stringify(v)); }

  var nextLayerId = 2;
  var demo = {
    comp: { name: "SaaS Launch Kit", width: 1920, height: 1080, fps: 30, duration: 10, time: 0.4 },
    layers: [
      { index: 1, name: "Card", type: "shape", locked: false, inPoint: 0, outPoint: 10, modifiers: [] }
    ],
    saasLayers: [],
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

  /* Atomic Undo / Redo history for browser preview */
  var undoStack = [];
  var redoStack = [];

  function snapshot(label) {
    undoStack.push({
      label: label,
      comp: clone(demo.comp),
      layers: clone(demo.layers),
      saasLayers: clone(demo.saasLayers)
    });
    if (undoStack.length > 50) { undoStack.shift(); }
    redoStack = [];
  }

  function findDemo(t) {
    for (var i = 0; i < demo.props.length; i++) {
      if (demo.props[i].layerIndex === t.layerIndex && demo.props[i].path.join() === t.path.join()) { return demo.props[i]; }
    }
    return null;
  }

  function callProject(fn, args) {
    var data, i, p, n = 0, skipped = [];
    if (fn === "mfPing") { data = { version: HOST_VERSION, appVersion: "preview" }; }
    else if (fn === "mfGetSelection") {
      data = clone({
        comp: demo.comp,
        layers: demo.layers,
        props: demo.props,
        saasLayers: demo.saasLayers,
        history: { canUndo: undoStack.length > 0, canRedo: redoStack.length > 0, lastAction: undoStack.length ? undoStack[undoStack.length - 1].label : null }
      });
    } else if (fn === "mfApplySpring") {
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
    } else if (fn === "mfApplySaasPreset") {
      args = args || {};
      snapshot("Apply " + (args.presetName || "SaaS preset"));
      if (args.mode === "modifier") {
        var target = demo.layers.filter(function (L) { return !args.targetLayerIndex || L.index === args.targetLayerIndex; })[0] || demo.layers[0];
        if (!target) { return Promise.reject(new Error("Select a layer to apply this modifier.")); }
        target.modifiers = target.modifiers || [];
        var modEntry = {
          instanceId: "inst-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 5),
          layerIndex: target.index,
          layerName: target.name,
          presetId: args.presetId,
          presetName: args.presetName,
          mode: "modifier",
          visible: true,
          startTime: Number(args.startTime) || 0,
          duration: Number(args.duration) || 0.8,
          settings: clone((args.meta && args.meta.settings) || {})
        };
        target.modifiers.push(modEntry);
        demo.saasLayers.push(modEntry);
        data = { mode: "modifier", applied: 1, skipped: [], created: [], instance: clone(modEntry) };
      } else {
        var idx = nextLayerId++;
        var layerName = "MF · " + (args.presetName || "SaaS Element");
        var entry = {
          instanceId: "inst-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 5),
          layerIndex: idx,
          layerName: layerName,
          presetId: args.presetId,
          presetName: args.presetName,
          mode: "component",
          visible: true,
          startTime: Number(args.startTime) || 0,
          duration: Number(args.duration) || 0.8,
          settings: clone((args.meta && args.meta.settings) || {})
        };
        demo.layers.push({
          index: idx,
          name: layerName,
          type: args.layerKind === "text" ? "text" : "shape",
          locked: false,
          inPoint: entry.startTime,
          outPoint: Math.min(demo.comp.duration, entry.startTime + Math.max(2, entry.duration)),
          saasInstanceId: entry.instanceId,
          modifiers: []
        });
        demo.saasLayers.push(entry);
        data = { mode: "component", applied: 1, skipped: [], created: [{ index: idx, name: layerName }], instance: clone(entry) };
      }
    } else if (fn === "mfUpdateSaasLayer") {
      args = args || {};
      var found = null;
      for (i = 0; i < demo.saasLayers.length; i++) {
        if (demo.saasLayers[i].instanceId === args.instanceId) { found = demo.saasLayers[i]; break; }
      }
      if (!found) { return Promise.reject(new Error("Layer instance not found.")); }
      if (!args.silentUndo) { snapshot("Update " + found.presetName); }
      found.settings = clone(args.settings || found.settings);
      found.duration = Number(args.settings && args.settings.duration) || found.duration;
      if (args.startTime != null) { found.startTime = Math.max(0, Number(args.startTime) || 0); }
      data = { updated: 1, instance: clone(found) };
    } else if (fn === "mfDuplicateSaasLayer") {
      args = args || {};
      var orig = null;
      for (i = 0; i < demo.saasLayers.length; i++) {
        if (demo.saasLayers[i].instanceId === args.instanceId) { orig = demo.saasLayers[i]; break; }
      }
      if (!orig) { return Promise.reject(new Error("Layer not found.")); }
      snapshot("Duplicate " + orig.presetName);
      var dup = clone(orig);
      dup.instanceId = "inst-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 5);
      dup.layerIndex = nextLayerId++;
      dup.startTime = Math.min(demo.comp.duration - 0.5, (Number(orig.startTime) || 0) + 0.45);
      dup.layerName = orig.layerName + " Copy";
      demo.saasLayers.push(dup);
      data = { duplicated: 1, instance: clone(dup) };
    } else if (fn === "mfReorderSaasLayer") {
      args = args || {};
      var fromIdx = -1;
      for (i = 0; i < demo.saasLayers.length; i++) {
        if (demo.saasLayers[i].instanceId === args.instanceId) { fromIdx = i; break; }
      }
      var toIdx = fromIdx + (Number(args.delta) || 0);
      if (fromIdx >= 0 && toIdx >= 0 && toIdx < demo.saasLayers.length) {
        snapshot("Reorder layer");
        var moved = demo.saasLayers.splice(fromIdx, 1)[0];
        demo.saasLayers.splice(toIdx, 0, moved);
      }
      data = { reordered: true };
    } else if (fn === "mfToggleSaasLayer") {
      args = args || {};
      for (i = 0; i < demo.saasLayers.length; i++) {
        if (demo.saasLayers[i].instanceId === args.instanceId) {
          snapshot("Toggle visibility");
          demo.saasLayers[i].visible = demo.saasLayers[i].visible === false;
          data = { visible: demo.saasLayers[i].visible };
          break;
        }
      }
      data = data || { visible: true };
    } else if (fn === "mfAutoSequenceSaas") {
      args = args || {};
      var gap = Math.max(0.05, Number(args.gap) || 0.35);
      snapshot("Auto-sequence timeline");
      var cursorT = 0;
      for (i = 0; i < demo.saasLayers.length; i++) {
        demo.saasLayers[i].startTime = Math.round(cursorT * 100) / 100;
        cursorT += Math.max(0.4, (Number(demo.saasLayers[i].duration) || 0.8) * 0.65) + gap;
      }
      if (cursorT + 1.5 > demo.comp.duration) { demo.comp.duration = Math.ceil(cursorT + 1.5); }
      data = { sequenced: demo.saasLayers.length, duration: demo.comp.duration };
    } else if (fn === "mfClearSaasLayers") {
      snapshot("Clear timeline");
      demo.saasLayers = [];
      demo.layers = demo.layers.filter(function (L) { return L.index === 1; });
      data = { cleared: true };
    } else if (fn === "mfUpdateCompSettings") {
      args = args || {};
      if (args.name) { demo.comp.name = String(args.name).slice(0, 60); }
      if (args.width) { demo.comp.width = Math.max(320, Number(args.width)); }
      if (args.height) { demo.comp.height = Math.max(320, Number(args.height)); }
      if (args.fps) { demo.comp.fps = Math.max(12, Math.min(120, Number(args.fps))); }
      if (args.duration) { demo.comp.duration = Math.max(2, Math.min(120, Number(args.duration))); }
      data = clone(demo.comp);
    } else if (fn === "mfImportSaasAep") {
      args = args || {};
      snapshot("Import .AEP " + (args.presetName || "Template"));
      demo.importedAssets = demo.importedAssets || {};
      var assetKey = String(args.aepPath || args.presetId || "template");
      var reused = !!demo.importedAssets[assetKey];
      demo.importedAssets[assetKey] = "_SaaS_Kit_Assets / " + (args.presetName || args.presetId);
      var impIdx = nextLayerId++;
      var impName = "AEP · " + (args.presetName || "SaaS Element");
      var impEntry = {
        instanceId: "inst-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 5),
        layerIndex: impIdx,
        layerName: impName,
        presetId: args.presetId,
        presetName: args.presetName,
        mode: args.mode || "component",
        engineMode: "import-aep",
        aepPath: args.aepPath || "",
        visible: true,
        startTime: Number(args.startTime) || 0,
        duration: Number(args.duration) || 0.8,
        settings: clone((args.meta && args.meta.settings) || {})
      };
      demo.layers.push({
        index: impIdx,
        name: impName,
        type: "precomp",
        locked: false,
        inPoint: impEntry.startTime,
        outPoint: Math.min(demo.comp.duration, impEntry.startTime + Math.max(2, impEntry.duration)),
        saasInstanceId: impEntry.instanceId,
        modifiers: []
      });
      demo.saasLayers.push(impEntry);
      data = { mode: "import-aep", reused: reused, assetFolder: demo.importedAssets[assetKey], applied: 1, skipped: [], created: [{ index: impIdx, name: impName }], instance: clone(impEntry) };
    } else if (fn === "mfApplyBrandKitAll") {
      args = args || {};
      snapshot("Apply Brand Kit to All");
      var brandPatch = args.brand || {};
      var updatedCount = 0;
      for (i = 0; i < demo.saasLayers.length; i++) {
        demo.saasLayers[i].settings = demo.saasLayers[i].settings || {};
        demo.saasLayers[i].settings.brand = Object.assign({}, demo.saasLayers[i].settings.brand || {}, brandPatch);
        if (brandPatch.borderRadius != null) { demo.saasLayers[i].settings.borderRadius = Number(brandPatch.borderRadius); }
        updatedCount++;
      }
      data = { updated: updatedCount };
    } else if (fn === "mfExportSelectedAep") {
      args = args || {};
      data = { exported: true, reduced: args.reduceProject !== false, compName: demo.comp.name, layers: demo.saasLayers.length };
    } else if (fn === "mfApplyExpression") {
      args = args || {};
      snapshot("Apply Expression: " + (args.name || "Custom"));
      var tp = String(args.targetProp || "auto").toLowerCase();
      var targets = demo.props.filter(function (pr) {
        if (tp === "auto") { return pr.numKeys >= 2; }
        return pr.name.toLowerCase() === tp;
      });
      if (!targets.length && demo.props.length) { targets = [demo.props[0]]; }
      var appliedE = 0, skippedE = [];
      for (i = 0; i < targets.length; i++) {
        p = targets[i];
        if (p.hasOtherExpression && !args.replaceExpressions) {
          skippedE.push({ name: p.layerName + " > " + p.name, reason: "already has an expression" });
          continue;
        }
        p.appliedExpression = { name: args.name || "Custom Expression", code: args.expression || "", sliders: (args.sliders || []).length };
        p.hasOtherExpression = true;
        appliedE++;
      }
      data = { applied: appliedE, skipped: skippedE, targetNames: targets.map(function (t) { return t.layerName + " > " + t.name; }) };
    } else if (fn === "mfRemoveExpression") {
      args = args || {};
      snapshot("Remove Expression");
      var tpR = String(args.targetProp || "auto").toLowerCase();
      var removedE = 0;
      for (i = 0; i < demo.props.length; i++) {
        p = demo.props[i];
        if (tpR !== "auto" && p.name.toLowerCase() !== tpR) { continue; }
        if (p.appliedExpression || p.hasOtherExpression) {
          delete p.appliedExpression;
          p.hasOtherExpression = false;
          removedE++;
        }
      }
      data = { removed: removedE, skipped: [] };
    } else if (fn === "mfBuildAeProject") {
      args = args || {};
      data = {
        built: true,
        compName: args.compName || demo.comp.name,
        width: args.width || demo.comp.width,
        height: args.height || demo.comp.height,
        fps: args.fps || demo.comp.fps,
        layers: (args.items || []).length
      };
    } else if (fn === "mfRemoveSaasLayer") {
      args = args || {};
      snapshot("Remove SaaS layer");
      demo.saasLayers = demo.saasLayers.filter(function (x) {
        return x.instanceId !== args.instanceId && x.layerIndex !== args.layerIndex;
      });
      demo.layers = demo.layers.filter(function (L) {
        return L.index === 1 || (L.saasInstanceId !== args.instanceId && L.index !== args.layerIndex);
      });
      data = { removed: 1 };
    } else if (fn === "mfSetCompTime") {
      demo.comp.time = Math.max(0, Math.min(demo.comp.duration, Number(args && args.time) || 0));
      data = { time: demo.comp.time };
    } else if (fn === "mfUndo") {
      if (!undoStack.length) { return Promise.resolve({ undone: false }); }
      var prev = undoStack.pop();
      redoStack.push({ label: prev.label, comp: clone(demo.comp), layers: clone(demo.layers), saasLayers: clone(demo.saasLayers) });
      if (prev.comp) { demo.comp = prev.comp; }
      demo.layers = prev.layers;
      demo.saasLayers = prev.saasLayers;
      data = { undone: true, label: prev.label };
    } else if (fn === "mfRedo") {
      if (!redoStack.length) { return Promise.resolve({ redone: false }); }
      var next = redoStack.pop();
      undoStack.push({ label: next.label, comp: clone(demo.comp), layers: clone(demo.layers), saasLayers: clone(demo.saasLayers) });
      if (next.comp) { demo.comp = next.comp; }
      demo.layers = next.layers;
      demo.saasLayers = next.saasLayers;
      data = { redone: true, label: next.label };
    } else if (fn === "mfAnalyzeProjectColors") {
      args = args || {};
      var scene = String(args.scene || "active");
      var samples = [];
      var bgColor = "#11131A";
      var compTitle = demo.comp.name;

      if (scene === "fintech-dark") {
        compTitle = "Stripe Checkout Promo · 4K";
        bgColor = "#0B1020";
        samples = [
          { hex: "#635BFF", role: "accent",  source: "control-accent", layerName: "CONTROLS · Primary Accent", weight: 3.2 },
          { hex: "#00D4FF", role: "accent",  source: "shape-fill",     layerName: "Chart Glow Line",           weight: 2.0 },
          { hex: "#141B2D", role: "surface", source: "solid",          layerName: "Dashboard Surface",         weight: 2.4 },
          { hex: "#F8FAFC", role: "text",    source: "text-fill",      layerName: "Hero Headline",             weight: 1.8 },
          { hex: "#64748B", role: "text",    source: "text-fill",      layerName: "Caption Subhead",           weight: 1.1 }
        ];
      } else if (scene === "healthtech-light") {
        compTitle = "CareOS Product Walkthrough · HD";
        bgColor = "#F4F7FA";
        samples = [
          { hex: "#0D9488", role: "accent",  source: "shape-fill",     layerName: "Primary CTA Pill",          weight: 3.0 },
          { hex: "#0284C7", role: "accent",  source: "shape-fill",     layerName: "Vitals Ring",               weight: 1.9 },
          { hex: "#FFFFFF", role: "surface", source: "solid",          layerName: "Patient Card Surface",      weight: 2.5 },
          { hex: "#0F172A", role: "text",    source: "text-fill",      layerName: "Dashboard Title",           weight: 1.8 },
          { hex: "#94A3B8", role: "text",    source: "text-fill",      layerName: "Low-Contrast Meta Label",   weight: 1.2 }
        ];
      } else if (scene === "ai-launch") {
        compTitle = "Neural Studio Trailer · 60fps";
        bgColor = "#0C0A14";
        samples = [
          { hex: "#A855F7", role: "accent",  source: "control-accent", layerName: "CONTROLS · Brand Glow",     weight: 3.2 },
          { hex: "#EC4899", role: "accent",  source: "shape-fill",     layerName: "Prompt Sparkle Orb",        weight: 2.1 },
          { hex: "#181426", role: "surface", source: "solid",          layerName: "Prompt Window Frame",       weight: 2.2 },
          { hex: "#F5F3FF", role: "text",    source: "text-fill",      layerName: "Prompt Headline",           weight: 1.7 }
        ];
      } else {
        /* Scan active preview composition + all dropped SaaS layers */
        var savedBrand = null;
        try {
          var rawB = window.localStorage.getItem("motionforge.saas.brand.v2");
          if (rawB) { savedBrand = JSON.parse(rawB); }
        } catch (eB) {}
        if (savedBrand && savedBrand.surfaceColor) { bgColor = savedBrand.surfaceColor; }
        if (demo.saasLayers.length) {
          for (i = 0; i < demo.saasLayers.length; i++) {
            var sl = demo.saasLayers[i];
            var sb = (sl.settings && sl.settings.brand) || savedBrand || {};
            if (sb.primaryColor) { samples.push({ hex: sb.primaryColor, role: "accent", source: "control-accent", layerName: sl.layerName, weight: 2.8 }); }
            if (sb.secondaryColor) { samples.push({ hex: sb.secondaryColor, role: "accent", source: "shape-fill", layerName: sl.layerName + " Accent", weight: 1.8 }); }
            if (sb.surfaceColor) { samples.push({ hex: sb.surfaceColor, role: "surface", source: "solid", layerName: sl.layerName + " Card", weight: 2.0 }); }
            if (sb.textColor) { samples.push({ hex: sb.textColor, role: "text", source: "text-fill", layerName: sl.layerName + " Text", weight: 1.5 }); }
          }
        } else {
          var b = savedBrand || { primaryColor: "#5E6AD2", secondaryColor: "#38BDF8", surfaceColor: "#14151A", textColor: "#F4F5F8", mutedText: "#94A3B8" };
          bgColor = b.surfaceColor || "#14151A";
          samples = [
            { hex: b.primaryColor || "#5E6AD2",   role: "accent",  source: "control-accent", layerName: "CONTROLS · Primary Accent", weight: 3.0 },
            { hex: b.secondaryColor || "#38BDF8", role: "accent",  source: "shape-fill",     layerName: "Card Highlight Stroke",     weight: 2.0 },
            { hex: b.surfaceColor || "#14151A",   role: "surface", source: "solid",          layerName: "Card Surface",              weight: 2.2 },
            { hex: b.textColor || "#F4F5F8",      role: "text",    source: "text-fill",      layerName: "Headline Text",             weight: 1.7 },
            { hex: b.mutedText || "#94A3B8",      role: "text",    source: "text-fill",      layerName: "Subhead Text",              weight: 1.1 }
          ];
        }
      }

      data = {
        compName: compTitle,
        width: demo.comp.width,
        height: demo.comp.height,
        layerCount: demo.layers.length + demo.saasLayers.length,
        bgColor: bgColor,
        samples: samples
      };
    } else if (fn === "mfComposerApply") {
      args = args || {};
      snapshot("Composer: " + (args.presetName || "Preset"));
      if (args.slot === "insert" || args.kind === "accent" || args.kind === "camera") {
        var accIdx = nextLayerId++;
        var accName = "MF · " + (args.presetName || "Accent");
        demo.layers.push({
          index: accIdx,
          name: accName,
          type: args.kind === "camera" ? "adjustment" : "shape",
          locked: false,
          inPoint: demo.comp.time,
          outPoint: Math.min(demo.comp.duration, demo.comp.time + 2.4),
          modifiers: []
        });
        data = { applied: 1, mode: "insert", slot: "insert", created: [{ index: accIdx, name: accName }], skipped: [] };
      } else {
        var appliedC = 0;
        for (i = 0; i < demo.layers.length; i++) {
          demo.layers[i].composerRig = demo.layers[i].composerRig || {};
          if (args.slot === "in" || args.slot === "both") { demo.layers[i].composerRig.in = clone(args); }
          if (args.slot === "out" || args.slot === "both") { demo.layers[i].composerRig.out = clone(args); }
          if (args.slot === "effect") { demo.layers[i].composerRig.effect = clone(args); }
          appliedC++;
        }
        data = { applied: appliedC, mode: args.engineMode || "marker-rig", slot: args.slot || "in", skipped: [] };
      }
    } else if (fn === "mfComposerRemove") {
      snapshot("Composer: Remove Rig");
      for (i = 0; i < demo.layers.length; i++) { delete demo.layers[i].composerRig; }
      data = { removed: demo.layers.length };
    } else if (fn === "mfMoveAnchorPoint") {
      args = args || {};
      snapshot("Move Anchor Point");
      for (i = 0; i < demo.layers.length; i++) {
        demo.layers[i].anchor = [args.ax != null ? args.ax : 0.5, args.ay != null ? args.ay : 0.5];
      }
      data = { moved: demo.layers.length, ax: args.ax, ay: args.ay, centered: !!args.centerInComp, skipped: [] };
    } else if (fn === "mfShiftLayers") {
      args = args || {};
      snapshot("Shift Layers");
      var stArr = args.startTimes || [];
      for (i = 0; i < demo.layers.length; i++) {
        var tIn = i < stArr.length ? Number(stArr[i]) : 0;
        var span = Math.max(1, (demo.layers[i].outPoint || 10) - (demo.layers[i].inPoint || 0));
        demo.layers[i].inPoint = tIn;
        demo.layers[i].outPoint = tIn + span;
      }
      for (i = 0; i < demo.saasLayers.length; i++) {
        var stS = i < stArr.length ? Number(stArr[i]) : i * 0.1;
        demo.saasLayers[i].startTime = stS;
      }
      data = { shifted: Math.max(demo.layers.length, demo.saasLayers.length) };
    } else if (/^mfLt[A-Z]/.test(fn)) {
      /* Layer Toolkit: every sample layer counts as selected; the messages match the host's. */
      args = args || {};
      var ltLive = demo.layers.filter(function (L) { return !L.locked; });
      if (!demo.layers.length) { return Promise.reject(new Error("Select at least one layer first.")); }
      if (fn === "mfLtAlign") {
        snapshot("Align Layers");
        data = { moved: ltLive.length, aligned: ltLive.length, to: args.to === "comp" || ltLive.length < 2 ? "comp" : "selection", skipped: [] };
      } else if (fn === "mfLtDistribute") {
        if (ltLive.length < 3) { return Promise.reject(new Error("Distribute Layers stopped: Select at least three layers that can move (" + ltLive.length + " can). Use Edit > Undo to revert any partial change.")); }
        snapshot("Distribute Layers");
        data = { moved: ltLive.length - 2, distributed: ltLive.length, gap: 40, skipped: [] };
      } else if (fn === "mfLtSequence") {
        snapshot("Sequence Layers");
        var starts = MF.layerTools.sequenceStarts(ltLive, { mode: args.mode, step: args.step, overlap: args.overlap, from: args.from, time: demo.comp.time });
        ltLive.forEach(function (L, k) { var len = L.outPoint - L.inPoint; L.inPoint = starts[k]; L.outPoint = starts[k] + len; });
        data = { sequenced: ltLive.length, end: ltLive.length ? ltLive[ltLive.length - 1].outPoint : 0, skipped: [] };
      } else if (fn === "mfLtTrim") {
        snapshot("Trim Layers");
        var pad = Math.max(0, Number(args.pad) || 0), times = [];
        demo.props.forEach(function (pr) { pr.keys.forEach(function (k) { times.push(k.time); }); });
        ltLive.forEach(function (L) {
          if (args.to === "keys" && times.length) { L.inPoint = Math.min.apply(null, times) - pad; L.outPoint = Math.max.apply(null, times) + pad; }
          else { L.inPoint = 0; L.outPoint = demo.comp.duration; }
        });
        data = { trimmed: ltLive.length, skipped: [] };
      } else if (fn === "mfLtNullAtCenter") {
        snapshot("Null at Center");
        var base = args.name ? String(args.name).substr(0, 60) : "MF Null", nm = base, n2 = 2;
        while (demo.layers.some(function (L) { return L.name === nm; })) { nm = base + " " + n2++; }
        var nIndex = demo.layers.reduce(function (m, L) { return Math.max(m, L.index); }, 0) + 1;
        demo.layers.push({ index: nIndex, name: nm, type: "null", locked: false, inPoint: 0, outPoint: demo.comp.duration, modifiers: [] });
        data = { name: nm, index: nIndex, center: [demo.comp.width / 2, demo.comp.height / 2], measured: ltLive.length, parented: args.parent ? ltLive.length : 0, skipped: [] };
      } else if (fn === "mfLtRename") {
        snapshot("Rename Layers");
        var plan = MF.layerTools.renamePlan(demo.layers, args), renamed = 0;
        plan.forEach(function (pl) {
          var L = demo.layers.filter(function (x) { return x.index === pl.index; })[0];
          if (!pl.skipped && L.name !== pl.to) { L.name = pl.to; renamed++; }
        });
        data = { renamed: renamed, names: plan.map(function (pl) { return pl.to; }), skipped: plan.filter(function (pl) { return pl.skipped; }).map(function (pl) { return { name: pl.from, reason: pl.skipped }; }) };
      } else {
        return Promise.reject(new Error("Unknown host call: " + fn));
      }
    } else {
      return Promise.reject(new Error("Unknown host call: " + fn));
    }
    return new Promise(function (resolve) { setTimeout(function () { resolve(data); }, 25); });
  }

  var theme = {
    read: function () { return null; },              /* keep stylesheet defaults */
    onChange: function () { return function () {}; }
  };

  var fs = {
    /* No user-data file in preview: store.js keeps presets in local storage only. */
    userDataFile: function () { return null; },
    saveDialog: function (opts) {
      var name = opts.suggestedName || "download.json";
      var mime = /\.jsx$/i.test(name) ? "text/javascript;charset=utf-8" : "application/json;charset=utf-8";
      var a = MF.ui.el("a", {
        href: URL.createObjectURL(new Blob([opts.text], { type: mime })),
        download: name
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

  /*
   * A pretend store, so the license flow can be tried in a browser. Keys
   * starting 11111111 are good, 22222222 refunded, 33333333 unreachable;
   * any other well-formed key is unknown.
   */
  var net = {
    postForm: function (url, fields) {
      var k = String(fields.license_key || "");
      return new Promise(function (resolve) {
        setTimeout(function () {
          if (/^11111111/.test(k)) { resolve({ status: 200, body: { success: true, uses: 1, purchase: { email: "preview@example.com" } } }); }
          else if (/^22222222/.test(k)) { resolve({ status: 200, body: { success: true, uses: 1, purchase: { refunded: true } } }); }
          else if (/^33333333/.test(k)) { resolve({ status: 0, body: null }); }
          else { resolve({ status: 404, body: { success: false, message: "That license does not exist for the provided product." } }); }
        }, 200);
      });
    }
  };

  function create() {
    return { kind: "preview", callProject: callProject, theme: theme, fs: fs, net: net,
      openURL: function (url) { window.open(url, "_blank"); } };
  }

  window.MF = window.MF || {};
  MF.backends = MF.backends || {};
  MF.backends.preview = create;
})(window.MF);
