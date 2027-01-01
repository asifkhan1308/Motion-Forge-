/*
 * SaaS Kit tab: the template library (grid and list, live previews under the
 * pointer), the stage with every MotionForge layer of the comp, and the
 * inspector: what is inside a template, its words and numbers, timing, motion
 * and style. Core data and maths live in core/saas.js, contents in
 * core/saas-parts.js and core/templates/.
 */
(function (MF) {
  "use strict";
  var el = MF.ui.el;

  var FAV_KEY = "motionforge.saas.favorites.v2";
  var RECENT_KEY = "motionforge.saas.recent.v2";
  var CUSTOM_KEY = "motionforge.saas.custom.v2";
  var BRAND_KEY = "motionforge.saas.brand.v2";
  var VIEW_KEY = "motionforge.saas.viewmode.v1";

  function readJson(key, fallback) {
    try { var raw = window.localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
    catch (e) { return fallback; }
  }
  function writeJson(key, val) {
    try { window.localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* ignore */ }
  }

  function formatTimecode(sec, fps) {
    fps = fps || 30;
    sec = Math.max(0, Number(sec) || 0);
    var totalFrames = Math.round(sec * fps);
    var f = totalFrames % Math.round(fps);
    var totalSec = Math.floor(totalFrames / Math.round(fps));
    var s = totalSec % 60;
    var m = Math.floor(totalSec / 60);
    var pad = function (n) { return n < 10 ? "0" + n : String(n); };
    return pad(m) + ":" + pad(s) + ":" + pad(f);
  }

  function snapTime(comp, selectedLayer, mode) {
    var t = (comp && typeof comp.time === "number") ? comp.time : 0;
    if (mode === "layer-in" && selectedLayer && typeof selectedLayer.inPoint === "number") {
      return selectedLayer.inPoint;
    }
    if (mode === "grid") { return Math.round(t / 0.25) * 0.25; }
    return MF.ui.round(t, 3);
  }

  function slugify(s) {
    return String(s || "motionforge-saas-kit").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "saas-kit";
  }

  function mount(root, ctx) {
    var S = MF.saas;
    var P = MF.saasPreview;
    var AE = MF.aeExport;

    var customPresets = readJson(CUSTOM_KEY, []);
    var favorites = readJson(FAV_KEY, {
      "ui-browser-pop": true,
      "micro-cursor-click": true,
      "data-kpi-counter": true,
      "ai-prompt-submit": true,
      "cta-pricing-tiers": true
    });
    var recents = readJson(RECENT_KEY, []);
    var brand = Object.assign({}, S.defaultBrandTheme(), readJson(BRAND_KEY, {}));
    var activeBrandId = brand.id || "linear-obsidian";

    var state = {
      category: "popular",
      typeFilter: "all",
      sortBy: "popular",
      viewMode: readJson(VIEW_KEY, "grid"), /* "grid" | "list" */
      includeSFX: true,
      transparentBg: !!brand.transparent,
      query: "",
      selectedPresetId: S.PRESETS[0].id,
      activeInstanceId: null,
      settings: S.defaultSettings(S.PRESETS[0], brand),
      inspectorTab: "details", /* "details" | "content" | "timing" | "motion" | "style" | "project" */
      durationUnit: "s",
      snapMode: "playhead",
      compSpec: { width: 1920, height: 1080, fps: 30, duration: 10 }, /* used while no comp is open */
      kitName: "",
      playing: true,
      stageTime: 0,
      lastTick: performance.now(),
      hoveredId: null,
      hoverStart: 0
    };

    var cardCanvases = {};
    var visibleIds = {};
    var raf = null;
    var dragState = null;
    var ghostEl = null;

    var catNameById = {};
    S.CATEGORIES.forEach(function (c) { catNameById[c.id] = c.shortLabel; });

    function allPresets() { return S.PRESETS.concat(customPresets); }
    function currentPreset() { return S.getPreset(state.selectedPresetId, customPresets) || S.PRESETS[0]; }
    /* The open comp decides size and frame rate; without one, the menus above the stage do. */
    function openComp() { var sel = ctx.selection(); return (sel && sel.comp) || null; }
    function currentComp() {
      var base = openComp() || state.compSpec;
      return {
        name: base.name || "SaaS Launch Kit",
        width: base.width || 1920,
        height: base.height || 1080,
        fps: base.fps || 30,
        duration: base.duration || 10,
        time: typeof base.time === "number" ? base.time : state.stageTime
      };
    }
    function saasLayers() { var sel = ctx.selection(); return (sel && sel.saasLayers) || []; }
    function plural(n, word) { return n + " " + word + (n === 1 ? "" : "s"); }
    /* After Effects swaps a missing font for another one, so say which to install. */
    function fontNote(res) {
      var names = (res && res.missingFonts) || [];
      return names.length ? " Not installed here: " + names.join(", ") + ". After Effects shows another font until you add " + (names.length === 1 ? "it." : "them.") : "";
    }
    function selectedLayer() {
      var sel = ctx.selection();
      return (sel && sel.layers && sel.layers.length) ? sel.layers[0] : null;
    }

    function markRecent(id) {
      recents = [id].concat(recents.filter(function (x) { return x !== id; })).slice(0, 16);
      writeJson(RECENT_KEY, recents);
    }

    function toggleFavorite(id, ev) {
      if (ev) { ev.stopPropagation(); }
      if (favorites[id]) { delete favorites[id]; } else { favorites[id] = true; }
      writeJson(FAV_KEY, favorites);
      renderListOrGrid();
      renderCategories();
    }

    function selectPreset(presetId, instance) {
      var p = S.getPreset(presetId, customPresets);
      if (!p) { return; }
      state.selectedPresetId = p.id;
      if (instance) {
        state.activeInstanceId = instance.instanceId;
        state.settings = JSON.parse(JSON.stringify(instance.settings || S.defaultSettings(p, brand)));
      } else {
        state.activeInstanceId = null;
        state.settings = S.defaultSettings(p, brand);
      }
      state.settings.includeSFX = state.includeSFX;
      markSelected();
      renderLayerList();
      renderInspector();
    }

    function markSelected() {
      Object.keys(cardCanvases).forEach(function (id) {
        cardCanvases[id].node.classList.toggle("selected", id === state.selectedPresetId && !state.activeInstanceId);
      });
    }

    /* picking: a colour well is open, so the bar it sits in stays as it is. */
    function applyBrandTheme(themeObj, picking) {
      brand = JSON.parse(JSON.stringify(themeObj));
      activeBrandId = brand.id || "custom";
      writeJson(BRAND_KEY, brand);
      state.settings = S.withBrand(state.settings, brand);
      if (brand.transparent) {
        state.transparentBg = true;
        state.settings.transparentBg = true;
        if (typeof bAlphaToggle !== "undefined" && bAlphaToggle) {
          bAlphaToggle.setAttribute("aria-pressed", "true");
          bAlphaToggle.textContent = "Alpha On";
        }
      }
      if (picking) { markBrand(); } else { renderBrandBar(); }
      redrawVisibleCards();
      renderInspector();
      syncActiveInstance(true);
    }

    /* Changes the active comp (one undo step in After Effects). No comp open is fine: the spec still names the next build. */
    function updateComp(changes) {
      MF.host.call("mfUpdateCompSettings", changes).then(function () { ctx.refresh(); }).catch(function (e) {
        if (MF.host.kind !== "preview" && !/open a composition/i.test(e.message)) { MF.ui.toast(e.message, "bad"); }
      });
    }

    var syncTimer = null;
    function syncActiveInstance(silentUndo) {
      if (!state.activeInstanceId) { return; }
      var live = MF.host.kind !== "preview";
      clearTimeout(syncTimer);
      /* In After Effects each update rewrites keyframes and is one undo step, so wait for the slider to settle. */
      syncTimer = setTimeout(function () {
        var inst = saasLayers().filter(function (x) { return x.instanceId === state.activeInstanceId; })[0];
        var preset = inst && S.getPreset(inst.presetId, customPresets), args;
        if (!preset) { return; }
        args = S.updatePayload(inst, preset, state.settings, currentComp());
        args.silentUndo = !!silentUndo;
        MF.host.call("mfUpdateSaasLayer", args).then(function () { ctx.refresh(); }).catch(function (e) {
          if (live) { MF.ui.toast(e.message, "bad"); }
        });
      }, live ? 300 : 60);
    }

    /* ---------- Global Brand Kit Sync All ---------- */

    function syncBrandKitToAll() {
      if (state.includeSFX && P.playSfx) { P.playSfx("pop"); }
      MF.host.call("mfApplyBrandKitAll", S.brandPayload(brand, saasLayers(), currentComp(), customPresets)).then(function (res) {
        var n = (res && res.rebuilt) || 0, nulls = (res && res.updated) || 0, skipped = (res && res.skipped) || [], font = fontNote(res);
        MF.ui.toast(n || nulls
          ? "“" + (brand.name || brand.mode) + "” is now on " + [n ? plural(n, "template") : "", nulls ? plural(nulls, "CONTROLS null") : ""].filter(Boolean).join(" and ") + "." +
            (skipped.length ? " Skipped " + skipped[0].name + ": " + skipped[0].reason + (skipped.length > 1 ? " (and " + (skipped.length - 1) + " more)" : "") + "." : "") + font
          : "No MotionForge templates in this comp yet. The next one you add uses “" + (brand.name || brand.mode) + "”.", skipped.length || font ? "warn" : "ok");
        ctx.refresh();
        redrawVisibleCards();
        renderInspector();
      }).catch(function (e) { MF.ui.toast(e.message, "bad"); });
    }

    /* ---------- A project of its own: built here, or as a script to run in After Effects ---------- */

    /* one: a single template; otherwise every visible MotionForge layer of the comp, or the template that is open. */
    function kitOf(one, reduce) {
      var comp = currentComp(), layers = one ? [] : saasLayers().filter(function (L) { return L.visible !== false; }), solo = one || currentPreset();
      if (!layers.length) {
        layers = [{ presetId: solo.id, mode: "component", startTime: 0, settings: solo.id === state.selectedPresetId ? state.settings : S.defaultSettings(solo, brand) }];
      }
      return S.projectKit({
        name: one ? "MF · " + one.name : (state.kitName || (openComp() ? comp.name + " · MF" : comp.name)),
        width: comp.width, height: comp.height, fps: comp.fps, duration: comp.duration,
        brand: brand, transparentBg: state.transparentBg || state.settings.transparentBg, reduceProject: !!reduce
      }, layers, customPresets);
    }

    function leftOutNote(kit) {
      return kit.leftOut.length ? " Left out: " + kit.leftOut.join(", ") + " (it moves a layer of your own)." : "";
    }

    function exportAeFile(one, reduce) {
      var kit = kitOf(one, reduce);
      if (MF.host.kind !== "preview") {
        if (reduce) {
          MF.host.call("mfExportSelectedAep", { reduceProject: true }).then(function (res) {
            MF.ui.toast(res && res.exported ? "Saved “" + res.compName + "” as its own .aep file." : "Nothing saved.", "ok");
          }).catch(function (e) { MF.ui.toast(e.message, "bad"); });
          return;
        }
        MF.host.call("mfBuildAeProject", kit).then(function (res) {
          var skipped = res.skipped || [], font = fontNote(res);
          MF.ui.toast("Built the comp “" + res.compName + "” (" + res.width + "×" + res.height + ", " + plural(res.layers, "layer") + ")." + leftOutNote(kit) +
            (skipped.length ? " Skipped " + skipped.map(function (s) { return s.name; }).join(", ") + "." : "") + font, skipped.length || font || kit.leftOut.length ? "warn" : "ok");
          ctx.refresh();
        }).catch(function (e) { MF.ui.toast(e.message, "bad"); });
        return;
      }
      MF.host.fs.saveDialog({
        title: "Save an After Effects project script",
        suggestedName: slugify(kit.compName) + ".jsx",
        extensions: ["jsx"],
        text: AE.generateAeProjectScript(kit)
      }).then(function (r) {
        if (r && r.saved) {
          MF.ui.toast("Saved the script with " + plural(kit.items.length, "layer") + ". In After Effects: File › Scripts › Run Script File." + leftOutNote(kit), kit.leftOut.length ? "warn" : "ok");
        }
      }).catch(function (e) { MF.ui.toast(e.message, "bad"); });
    }

    function exportManifestJson() {
      var manifest = S.exportManifest(customPresets);
      MF.host.fs.saveDialog({
        title: "Save the template list",
        suggestedName: "saas-kit-manifest.json",
        extensions: ["json"],
        text: JSON.stringify(manifest, null, 2)
      }).then(function (r) {
        if (r && r.saved) { MF.ui.toast("Saved the list of " + manifest.count + " templates.", "ok"); }
      }).catch(function (e) { MF.ui.toast(e.message, "bad"); });
    }

    function copyAeScript() {
      var kit = kitOf(null);
      if (!navigator.clipboard || !navigator.clipboard.writeText) { MF.ui.toast("The clipboard is not available here. Save the script instead.", "warn"); return; }
      navigator.clipboard.writeText(AE.generateAeProjectScript(kit)).then(function () {
        MF.ui.toast("Copied the project script (" + plural(kit.items.length, "layer") + ")." + leftOutNote(kit), "ok");
      }).catch(function () { MF.ui.toast("The clipboard is not available here. Save the script instead.", "warn"); });
    }

    /* ---------- Apply / Drop / Timeline Actions ---------- */

    function executeApply(preset, modeOverride, targetLayer) {
      var comp = currentComp();
      var chosenLayer = targetLayer || selectedLayer();
      var startT = snapTime(comp, chosenLayer, state.snapMode);
      var settingsToUse = (preset.id === state.selectedPresetId) ? state.settings : S.defaultSettings(preset, brand);
      var mode = modeOverride || (preset.type === "modifier" ? "modifier" : "component");
      var overCut = mode !== "modifier" && S.roleOf(preset) === "transition";
      var payload = S.buildApplyPayload(preset, Object.assign({}, settingsToUse, { includeSFX: state.includeSFX }), {
        mode: mode,
        startTime: startT,
        onCut: true,
        comp: comp,
        targetLayerIndex: chosenLayer ? chosenLayer.index : null
      });

      markRecent(preset.id);
      if (state.includeSFX && P.playSfx) { P.playSfx(preset.sfxKind || "click"); }

      MF.host.call("mfApplySaasPreset", payload).then(function (res) {
        var at = formatTimecode(startT, comp.fps), skipped = (res && res.skipped) || [], font = fontNote(res);
        if (res && res.instance) {
          state.activeInstanceId = res.instance.instanceId;
          state.selectedPresetId = preset.id;
          state.settings = JSON.parse(JSON.stringify(res.instance.settings));
          state.stageTime = Math.max(0, payload.startTime - 0.1);
          state.playing = true;
          state.lastTick = performance.now();
          markSelected();
        }
        MF.ui.toast((mode === "modifier"
          ? "“" + preset.name + "” now moves " + (chosenLayer ? "“" + chosenLayer.name + "”" : "the selected layer") + " from " + at + "."
          : (overCut ? "“" + preset.name + "” covers the cut at " + at + "." : "Added “" + preset.name + "” at " + at + ".")) +
          (skipped.length ? " Skipped " + skipped[0].name + ": " + skipped[0].reason + "." : "") + font, skipped.length || font ? "warn" : "ok");
        ctx.refresh();
        renderCategories();
        renderInspector();
      }).catch(function (e) { MF.ui.toast(e.message, "bad"); });
    }

    /* The preview's own undo; in After Effects every action is a step of Edit > Undo. */
    function doUndo() {
      MF.host.call("mfUndo").then(function (r) {
        if (r && r.undone) {
          state.activeInstanceId = null;
          MF.ui.toast("Undid: " + r.label, "ok");
          ctx.refresh();
        }
      });
    }

    function doRedo() {
      MF.host.call("mfRedo").then(function (r) {
        if (r && r.redone) {
          MF.ui.toast("Redid: " + r.label, "ok");
          ctx.refresh();
        }
      });
    }

    /* ---------- Pointer Drag-and-Drop Engine ---------- */

    var dropStageZone = null;
    var dropLayerZone = null;
    var layerRowZones = [];

    function setDropHighlight(activePreset, clientX, clientY) {
      var hit = null;
      var zones = [];
      if (dropStageZone) { zones.push({ el: dropStageZone, mode: "component", layer: null }); }
      if (dropLayerZone) { zones.push({ el: dropLayerZone, mode: "modifier", layer: selectedLayer() }); }
      layerRowZones.forEach(function (z) { zones.push(z); });

      zones.forEach(function (z) {
        z.el.classList.add("drop-ready");
        var r = z.el.getBoundingClientRect();
        var inside = clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom;
        z.el.classList.toggle("drop-active", inside);
        if (inside) { hit = z; }
      });

      if (ghostEl) {
        var hintEl = ghostEl.querySelector(".saas-ghost-hint");
        if (hintEl) {
          if (hit) {
            hintEl.textContent = hit.mode === "modifier"
              ? "Drop to attach to " + (hit.layer ? hit.layer.name : "selected layer")
              : "Drop to add at " + formatTimecode(snapTime(currentComp(), selectedLayer(), state.snapMode), currentComp().fps);
          } else {
            hintEl.textContent = activePreset.type === "modifier"
              ? "Drag onto a layer or stage to attach"
              : "Drag onto Composition Stage or Timeline";
          }
        }
      }
      return hit;
    }

    function clearDropHighlights() {
      if (dropStageZone) { dropStageZone.classList.remove("drop-ready", "drop-active"); }
      if (dropLayerZone) { dropLayerZone.classList.remove("drop-ready", "drop-active"); }
      layerRowZones.forEach(function (z) { z.el.classList.remove("drop-ready", "drop-active"); });
      root.classList.remove("saas-dragging");
    }

    function createGhost(preset, x, y) {
      var mini = el("canvas", { class: "saas-ghost-canvas" });
      ghostEl = el("div", { class: "saas-drag-ghost" }, [
        mini,
        el("div", { class: "saas-ghost-meta" }, [
          el("div", { class: "saas-ghost-name", text: preset.name }),
          el("div", { class: "saas-ghost-hint", text: preset.type === "modifier" ? "Drop on layer to attach" : "Drop on stage to insert" })
        ])
      ]);
      document.body.appendChild(ghostEl);
      var f = MF.ui.fitCanvas(mini, 36);
      P.renderPreset(f.ctx, f.w, f.h, preset, S.defaultSettings(preset, brand), 0, { u: S.posterAt(preset) });
      ghostEl.style.transform = "translate3d(" + (x + 14) + "px, " + (y + 14) + "px, 0)";
    }

    function onGlobalPointerMove(e) {
      if (!dragState) { return; }
      var dx = e.clientX - dragState.startX;
      var dy = e.clientY - dragState.startY;
      if (!dragState.active && Math.hypot(dx, dy) > 6) {
        dragState.active = true;
        root.classList.add("saas-dragging");
        createGhost(dragState.preset, e.clientX, e.clientY);
      }
      if (dragState.active && ghostEl) {
        ghostEl.style.transform = "translate3d(" + (e.clientX + 14) + "px, " + (e.clientY + 14) + "px, 0)";
        dragState.hit = setDropHighlight(dragState.preset, e.clientX, e.clientY);
      }
    }

    function onGlobalPointerUp() {
      if (!dragState) { return; }
      var d = dragState;
      dragState = null;
      if (ghostEl) { ghostEl.remove(); ghostEl = null; }
      clearDropHighlights();
      if (d.active && d.hit) { executeApply(d.preset, d.hit.mode, d.hit.layer); }
    }

    window.addEventListener("pointermove", onGlobalPointerMove);
    window.addEventListener("pointerup", onGlobalPointerUp);
    window.addEventListener("pointercancel", onGlobalPointerUp);

    /* ---------- Top Toolbar: Search, Type Filter, Sort, Grid/List Toggle ---------- */

    var searchInput = el("input", {
      type: "search",
      class: "saas-search",
      placeholder: "Search " + allPresets().length + " templates: pricing, chat, chart, phone, caption…",
      "aria-label": "Search SaaS templates",
      oninput: function () { state.query = searchInput.value; renderListOrGrid(); }
    });

    var typeTabs = el("div", { class: "saas-seg", role: "group", "aria-label": "Filter by animation type" });
    var TYPE_OPTS = [
      { id: "all", label: "All" },
      { id: "component", label: "Components" },
      { id: "modifier", label: "Modifiers" },
      { id: "transition", label: "Transitions" }
    ];
    function renderTypeTabs() {
      typeTabs.textContent = "";
      TYPE_OPTS.forEach(function (t) {
        typeTabs.appendChild(el("button", {
          type: "button", class: "saas-seg-btn", "aria-pressed": String(state.typeFilter === t.id),
          onclick: function () { state.typeFilter = t.id; renderTypeTabs(); renderListOrGrid(); }
        }, [t.label]));
      });
    }

    var sortSel = el("select", {
      class: "saas-select-mini",
      "aria-label": "Sort templates",
      onchange: function () { state.sortBy = sortSel.value; renderListOrGrid(); }
    }, [
      el("option", { value: "popular", text: "Sort: Highlights" }),
      el("option", { value: "name", text: "Sort: Name A–Z" }),
      el("option", { value: "duration", text: "Sort: Duration" }),
      el("option", { value: "category", text: "Sort: Category" })
    ]);

    var viewSeg = el("div", { class: "saas-seg", role: "group", "aria-label": "Template view mode" });
    function renderViewToggle() {
      viewSeg.textContent = "";
      [{ id: "grid", label: "Grid" }, { id: "list", label: "List" }].forEach(function (vm) {
        viewSeg.appendChild(el("button", {
          type: "button", class: "saas-seg-btn", "aria-pressed": String(state.viewMode === vm.id),
          onclick: function () {
            state.viewMode = vm.id;
            writeJson(VIEW_KEY, vm.id);
            renderViewToggle();
            renderListOrGrid();
          }
        }, [vm.label]));
      });
    }

    var bImportJson = el("button", {
      type: "button", class: "btn saas-btn-sm", title: "Import declarative SaaS preset JSON",
      onclick: function () {
        MF.host.fs.openDialog({ title: "Import SaaS Preset JSON", extensions: ["json"] }).then(function (r) {
          if (!r || !r.text) { return; }
          try {
            var parsed = JSON.parse(r.text);
            var incoming = Array.isArray(parsed) ? parsed : [parsed];
            var added = 0, errs = [];
            incoming.forEach(function (item) {
              var v = S.validatePreset(item);
              if (!v.ok) { errs.push(v.errors[0]); return; }
              customPresets = customPresets.filter(function (x) { return x.id !== item.id; }).concat([item]);
              added++;
            });
            writeJson(CUSTOM_KEY, customPresets);
            if (added) {
              MF.ui.toast("Imported " + added + " template" + (added === 1 ? "" : "s") + ".", errs.length ? "warn" : "ok");
              renderCategories(); renderListOrGrid();
            } else {
              MF.ui.toast(errs[0] || "No valid presets found.", "bad");
            }
          } catch (err) { MF.ui.toast("Invalid JSON: " + err.message, "bad"); }
        });
      }
    }, ["Import"]);

    /* Brand kit: ready-made themes, two colours of your own, light or dark, and Sync All. */
    var brandBar = el("div", { class: "saas-brand-bar" }), brandBtns = {};
    function markBrand() { Object.keys(brandBtns).forEach(function (id) { brandBtns[id].setAttribute("aria-pressed", String(activeBrandId === id)); }); }
    function renderBrandBar() {
      brandBar.textContent = "";
      brandBtns = {};
      brandBar.appendChild(el("span", { class: "saas-brand-label", text: "Brand kit" }));
      var swatches = el("div", { class: "saas-brand-list" });
      S.BRAND_THEMES.forEach(function (bt) {
        var dot = el("span", { class: "saas-swatch-dot" });
        dot.style.background = bt.primaryColor;
        brandBtns[bt.id] = el("button", {
          type: "button", class: "saas-brand-btn", "aria-pressed": String(activeBrandId === bt.id),
          onclick: function () { applyBrandTheme(bt); }
        }, [dot, bt.name]);
        swatches.appendChild(brandBtns[bt.id]);
      });
      brandBar.appendChild(swatches);

      var cPick = el("input", {
        type: "color", class: "saas-color-mini", value: brand.primaryColor,
        title: "Primary Accent color", "aria-label": "Primary brand color",
        oninput: function () { brand.primaryColor = cPick.value; brand.id = "custom"; applyBrandTheme(brand, true); }
      });
      var cPick2 = el("input", {
        type: "color", class: "saas-color-mini", value: brand.secondaryColor || "#38BDF8",
        title: "Secondary Accent color", "aria-label": "Secondary brand color",
        oninput: function () { brand.secondaryColor = cPick2.value; brand.id = "custom"; applyBrandTheme(brand, true); }
      });
      var modeSel = el("select", {
        class: "saas-select-mini", "aria-label": "Theme",
        onchange: function () {
          brand.mode = modeSel.value;
          if (modeSel.value === "light") {
            brand.surfaceColor = "#FFFFFF"; brand.textColor = "#1D1D1F"; brand.borderRadius = Math.max(8, brand.borderRadius || 12);
          } else if (modeSel.value === "brutalist") {
            brand.surfaceColor = "#111114"; brand.textColor = "#FFFFFF"; brand.borderRadius = 0;
          } else {
            brand.surfaceColor = "#14151A"; brand.textColor = "#F4F5F8"; brand.borderRadius = Math.max(10, brand.borderRadius || 12);
          }
          brand.id = "custom";
          applyBrandTheme(brand);
        }
      }, [
        el("option", { value: "dark", text: "Dark" }),
        el("option", { value: "light", text: "Light" }),
        el("option", { value: "glass", text: "Frosted Glass" }),
        el("option", { value: "brutalist", text: "Brutalist" })
      ]);
      modeSel.value = brand.mode || "dark";

      var bHarmony = el("button", {
        type: "button", class: "btn saas-btn-xs",
        title: "Open Color Harmony & WCAG Engine to analyze this AE project and generate accessible palettes",
        onclick: function () { if (ctx && ctx.goto) { ctx.goto("harmony"); } }
      }, ["Harmony"]);

      var bSyncAll = el("button", {
        type: "button", class: "btn saas-btn-xs saas-sync-btn",
        title: "Give every MotionForge template in this comp these colors and fonts (one undo step)",
        onclick: syncBrandKitToAll
      }, ["Sync All"]);

      brandBar.appendChild(el("div", { class: "saas-brand-custom" }, [cPick, cPick2, modeSel, bHarmony, bSyncAll]));
    }

    /* Categories: Highlights, All, Favorites, Recent, then the library's own. */
    var catRail = el("div", { class: "saas-cats", role: "tablist", "aria-label": "SaaS template categories" });
    var resultMeta = el("div", { class: "saas-result-meta" });
    function renderCategories() {
      catRail.textContent = "";
      var all = allPresets();
      var popCount = all.filter(function (p) { return !!p.popular; }).length;
      var favCount = Object.keys(favorites).filter(function (k) { return !!favorites[k]; }).length;
      var items = [
        { id: "popular", label: "Highlights", count: popCount },
        { id: "all", label: "All Templates", count: all.length },
        { id: "favorites", label: "Favorites", count: favCount },
        { id: "recent", label: "Recent", count: recents.length }
      ].concat(S.CATEGORIES.map(function (c) {
        return { id: c.id, label: c.shortLabel, count: all.filter(function (p) { return p.category === c.id; }).length };
      }));

      items.forEach(function (item) {
        catRail.appendChild(el("button", {
          type: "button", role: "tab", class: "saas-cat-btn",
          "aria-selected": String(state.category === item.id),
          onclick: function () { state.category = item.id; renderCategories(); renderListOrGrid(); }
        }, [item.label, el("span", { class: "saas-cat-count", text: String(item.count) })]));
      });
    }

    /* ---------- The library: only cards in view are drawn, only the one under the pointer moves ---------- */

    var catalogEl = el("div", { class: "saas-grid" });
    var observer = null;

    /* tSec: null for the still, else seconds since the pointer arrived. */
    function drawThumb(entry, tSec) {
      var canvas = entry.canvas, preset = entry.preset;
      if (!canvas || !canvas.clientWidth) { return; }
      var f = MF.ui.fitCanvas(canvas, entry.isList ? 42 : Math.max(92, Math.round(canvas.clientWidth * 9 / 16)));
      var shown = (preset.id === state.selectedPresetId) ? state.settings : S.defaultSettings(preset, brand);
      P.renderPreset(f.ctx, f.w, f.h, preset, shown, tSec || 0, tSec == null
        ? { u: S.posterAt(preset), checkerAlpha: state.transparentBg }
        : { again: true, checkerAlpha: state.transparentBg });
    }

    function downloadSfxWav(preset, settingsObj) {
      if (!P.buildSfxWavBlob) { return; }
      var ctrl = (settingsObj && settingsObj.controls) || {};
      var blob = P.buildSfxWavBlob(preset.sfxKind || "pop", { pitchHz: ctrl.pitchHz, volume: ctrl.volume });
      var a = el("a", { href: URL.createObjectURL(blob), download: slugify(preset.name) + ".wav" });
      document.body.appendChild(a); a.click(); a.remove();
      MF.ui.toast("Downloaded “" + slugify(preset.name) + ".wav” ready for After Effects.", "ok");
    }

    function redrawVisibleCards() {
      Object.keys(cardCanvases).forEach(function (id) {
        if (!visibleIds[id] && Object.keys(visibleIds).length > 0) { return; }
        var entry = cardCanvases[id];
        if (entry && state.hoveredId !== id) { drawThumb(entry, null); }
      });
    }

    function setupObserver() {
      if (observer) { observer.disconnect(); }
      visibleIds = {};
      if (typeof IntersectionObserver === "undefined") {
        Object.keys(cardCanvases).forEach(function (id) { visibleIds[id] = true; });
        requestAnimationFrame(redrawVisibleCards);
        return;
      }
      observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (ent) {
          var id = ent.target.getAttribute("data-preset-id");
          if (!id) { return; }
          if (ent.isIntersecting) {
            visibleIds[id] = true;
            var item = cardCanvases[id];
            if (item && state.hoveredId !== id) { drawThumb(item, null); }
          } else {
            delete visibleIds[id];
          }
        });
      }, { root: catalogEl, rootMargin: "120px 0px" });
    }

    function bindItemEvents(node, preset) {
      node.addEventListener("mouseenter", function () {
        state.hoveredId = preset.id;
        state.hoverStart = performance.now();
      });
      node.addEventListener("mouseleave", function () {
        if (state.hoveredId === preset.id) {
          state.hoveredId = null;
          if (cardCanvases[preset.id]) { drawThumb(cardCanvases[preset.id], null); }
        }
      });
      node.addEventListener("click", function () { selectPreset(preset.id); });
      node.addEventListener("dblclick", function () { selectPreset(preset.id); executeApply(preset); });
      node.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { selectPreset(preset.id); executeApply(preset); }
      });
      node.addEventListener("pointerdown", function (e) {
        if (e.button !== 0 || e.target.closest("button")) { return; }
        dragState = { preset: preset, startX: e.clientX, startY: e.clientY, active: false, hit: null };
      });
    }

    /* "Browser bar, Sidebar, 5 Roadmap rows": the parts of a template in a few words. */
    function partNames(d) { return d.inside.map(function (p) { return p.count > 1 ? p.count + " × " + p.name : p.name; }); }
    function insideText(preset) {
      var d = S.details(preset);
      return d.inside.length ? partNames(d).join(", ") : (d.animates.length ? "Moves " + d.animates.join(", ").toLowerCase() : "A card with the template's name");
    }

    function renderListOrGrid() {
      catalogEl.textContent = "";
      cardCanvases = {};
      var isList = state.viewMode === "list";
      catalogEl.className = isList ? "saas-list-view" : "saas-grid";
      setupObserver();

      var list = S.filterPresets(allPresets(), {
        query: state.query,
        category: state.category,
        type: state.typeFilter,
        sort: state.sortBy,
        favorites: favorites,
        recents: recents
      });

      resultMeta.textContent = list.length + " of " + allPresets().length + " templates · Point at one to play it, click for its details, drag it to the stage or press + Add";

      if (!list.length) {
        catalogEl.appendChild(el("div", { class: "saas-empty" }, [
          el("div", { class: "saas-empty-title", text: "No matching templates" }),
          el("div", { class: "saas-empty-sub", text: state.category === "recent" ? "Add or drag a template to populate Recently Used." : "Try clearing your search or switching to All Templates." }),
          el("button", {
            type: "button", class: "btn saas-btn-sm",
            onclick: function () { state.query = ""; searchInput.value = ""; state.category = "all"; state.typeFilter = "all"; renderCategories(); renderTypeTabs(); renderListOrGrid(); }
          }, ["Show all " + allPresets().length + " templates"])
        ]));
        return;
      }

      list.forEach(function (preset, index) {
        var cv = el("canvas", { class: isList ? "saas-list-canvas" : "saas-card-canvas", "aria-hidden": "true" });
        var typeText = preset.type === "component" ? "Component" : (preset.type === "modifier" ? "Modifier" : "Transition");
        var catText = catNameById[preset.category] || preset.category;
        var isFav = !!favorites[preset.id];
        var isSel = state.selectedPresetId === preset.id && !state.activeInstanceId;

        var bFav = el("button", {
          type: "button", class: "saas-icon-btn" + (isFav ? " fav" : ""),
          title: isFav ? "Remove from Favorites" : "Add to Favorites",
          "aria-label": (isFav ? "Unfavorite " : "Favorite ") + preset.name,
          onclick: function (ev) { toggleFavorite(preset.id, ev); }
        }, [isFav ? "★" : "☆"]);

        var isSfx = preset.category === "sound-sfx";
        var bPlaySfx = isSfx ? el("button", {
          type: "button", class: "saas-ae-mini-btn saas-sfx-play-btn",
          title: "Preview " + preset.name + " sound",
          onclick: function (ev) {
            ev.stopPropagation();
            var stP = preset.id === state.selectedPresetId ? state.settings : S.defaultSettings(preset, brand);
            if (P.playSfx) { P.playSfx(preset.sfxKind || "pop", stP.controls || {}); }
          }
        }, ["▶"]) : null;

        var bWavOne = isSfx ? el("button", {
          type: "button", class: "saas-ae-mini-btn",
          title: "Download synthesized 16-bit .WAV audio file",
          onclick: function (ev) {
            ev.stopPropagation();
            var stW = preset.id === state.selectedPresetId ? state.settings : S.defaultSettings(preset, brand);
            downloadSfxWav(preset, stW);
          }
        }, ["WAV"]) : null;

        var bAeOne = el("button", {
          type: "button", class: "saas-ae-mini-btn",
          title: MF.host.kind === "preview" ? "Save a script that builds " + preset.name + " in After Effects" : "Build " + preset.name + " as a comp of its own",
          onclick: function (ev) { ev.stopPropagation(); exportAeFile(preset); }
        }, ["AE"]);

        var bAdd = el("button", {
          type: "button", class: "saas-add-btn",
          title: preset.type === "modifier" ? "Apply to selected layer" : "Add to composition timeline",
          onclick: function (ev) { ev.stopPropagation(); selectPreset(preset.id); executeApply(preset); }
        }, ["+ Add"]);

        var node;
        if (isList) {
          node = el("div", {
            class: "saas-list-row" + (isSel ? " selected" : ""),
            tabindex: "0",
            "data-preset-id": preset.id,
            "aria-label": preset.name + ", " + typeText + ". Drag to stage or press Enter to add."
          }, [
            el("span", { class: "saas-list-num", text: String(index + 1).padStart(2, "0") }),
            el("div", { class: "saas-list-thumb" }, [cv]),
            el("div", { class: "saas-list-main" }, [
              el("div", { class: "saas-list-name", text: preset.name }),
              el("div", { class: "saas-list-desc", text: preset.bestFor || preset.description || "" })
            ]),
            el("div", { class: "saas-list-meta" }, [
              el("div", { class: "saas-list-inside", text: insideText(preset) }),
              el("div", { text: catText + " · " + typeText + " · " + preset.defaultDuration + " s" })
            ]),
            el("div", { class: "saas-list-actions" }, [bFav, bPlaySfx, bWavOne, bAeOne, bAdd])
          ]);
        } else {
          node = el("article", {
            class: "saas-card" + (isSel ? " selected" : ""),
            tabindex: "0",
            "data-preset-id": preset.id,
            "aria-label": preset.name + ", " + typeText + ". Drag to timeline or double-click to insert."
          }, [
            el("div", { class: "saas-card-stage" }, [cv, bFav]),
            el("div", { class: "saas-card-body" }, [
              el("div", { class: "saas-card-title", text: preset.name }),
              el("div", { class: "saas-card-desc", title: preset.bestFor || preset.description || "", text: preset.bestFor || preset.description || "" }),
              el("div", { class: "saas-card-head" }, [
                el("div", { class: "saas-card-meta", text: (preset.sfxKind && preset.category === "sound-sfx" ? "" : (preset.type === "component" ? catText : typeText) + " · ") + preset.defaultDuration + " s" }),
                el("div", { class: "saas-card-btns" }, [bPlaySfx, bWavOne, bAdd])
              ])
            ])
          ]);
        }

        cardCanvases[preset.id] = { canvas: cv, preset: preset, isList: isList, node: node };
        bindItemEvents(node, preset);
        catalogEl.appendChild(node);
        if (observer) { observer.observe(node); }
      });

      if (!observer) { requestAnimationFrame(redrawVisibleCards); }
    }

    /* ---------- Right Studio Pane: Comp Config, AE Export, Stage & Timeline ---------- */

    /* Size and frame rate: they change the open comp (one undo step); without one they are for the next build. */
    function setComp(changes) {
      if (openComp()) { updateComp(changes); return; }
      Object.keys(changes).forEach(function (k) { state.compSpec[k] = changes[k]; });
      syncCompMenus();
      renderInspector();
    }

    var customSize = el("option", { value: "custom" });
    var compPresetSel = el("select", {
      class: "saas-select-mini",
      "aria-label": "Comp size",
      onchange: function () {
        var cp = S.COMP_PRESETS.filter(function (x) { return x.id === compPresetSel.value; })[0];
        if (cp) { setComp({ width: cp.width, height: cp.height }); }
      }
    }, [customSize].concat(S.COMP_PRESETS.map(function (cp) { return el("option", { value: cp.id, text: cp.label }); })));

    var customFps = el("option", { value: "custom" });
    var fpsSel = el("select", {
      class: "saas-select-mini",
      "aria-label": "Comp frame rate",
      onchange: function () { if (Number(fpsSel.value)) { setComp({ fps: Number(fpsSel.value) }); } }
    }, [customFps].concat([24, 25, 30, 50, 60].map(function (n) { return el("option", { value: String(n), text: n + " fps" }); })));

    /* Shows what the comp really is, a size of its own included. */
    function syncCompMenus() {
      var comp = currentComp(), fps = MF.ui.round(comp.fps, 3);
      var cp = S.COMP_PRESETS.filter(function (x) { return x.width === comp.width && x.height === comp.height; })[0];
      customSize.textContent = comp.width + "×" + comp.height;
      customSize.hidden = !!cp;
      compPresetSel.value = cp ? cp.id : "custom";
      customFps.textContent = fps + " fps";
      fpsSel.value = String(fps);
      if (fpsSel.value !== String(fps)) { fpsSel.value = "custom"; }
      customFps.hidden = fpsSel.value !== "custom";
    }

    var bAlphaToggle = el("button", {
      type: "button", class: "saas-seg-btn saas-sfx-btn",
      "aria-pressed": String(state.transparentBg),
      title: "Leave out backdrops, so templates can sit on your own footage. The checkerboard shows what is see-through",
      onclick: function () {
        state.transparentBg = !state.transparentBg;
        state.settings.transparentBg = state.transparentBg;
        bAlphaToggle.setAttribute("aria-pressed", String(state.transparentBg));
        bAlphaToggle.textContent = state.transparentBg ? "Alpha On" : "Alpha";
        redrawVisibleCards();
        renderInspector();
      }
    }, [state.transparentBg ? "Alpha On" : "Alpha"]);

    var bSfxToggle = el("button", {
      type: "button", class: "saas-seg-btn saas-sfx-btn",
      "aria-pressed": String(state.includeSFX),
      title: "Plays a template's sound here when you add it, and marks the spot on the layer. Save any sound as .wav in the Sound category",
      onclick: function () {
        state.includeSFX = !state.includeSFX;
        state.settings.includeSFX = state.includeSFX;
        bSfxToggle.setAttribute("aria-pressed", String(state.includeSFX));
        bSfxToggle.textContent = state.includeSFX ? "Sound On" : "Sound Off";
        if (state.includeSFX && P.playSfx) { P.playSfx("click"); }
      }
    }, ["Sound On"]);

    var live = MF.host.kind !== "preview";
    var bCreateAe = el("button", {
      type: "button",
      class: "btn primary saas-ae-export-btn",
      title: live ? "Makes a new comp with every MotionForge layer of this one and a CONTROLS null for the brand colors, then offers to save the project"
        : "Saves a script that builds this comp in After Effects: every layer editable, with a CONTROLS null for the brand colors",
      onclick: function () { exportAeFile(null); }
    }, [live ? "Build as New Comp" : "Save After Effects Script"]);

    var bExportPack = live ? el("button", {
      type: "button",
      class: "btn saas-btn-sm",
      title: "Save this comp and only what it uses as its own .aep file",
      onclick: function () { exportAeFile(null, true); }
    }, ["Save as .aep"]) : null;

    var bCopyAe = el("button", {
      type: "button",
      class: "btn saas-btn-sm",
      title: "Copy the script that builds this comp",
      onclick: copyAeScript
    }, ["Copy Script"]);

    var stageCanvas = el("canvas", { class: "saas-stage-canvas", "aria-label": "Live SaaS composition stage preview" });
    var bPlay = el("button", { type: "button", class: "btn saas-btn-sm", onclick: function () {
      state.playing = !state.playing;
      state.lastTick = performance.now();
      bPlay.textContent = state.playing ? "Pause" : "Play";
    } }, ["Pause"]);
    var timeLabel = el("span", { class: "saas-tc", text: "00:00:00" });
    var scrubRange = el("input", {
      type: "range", min: "0", max: "6", step: "0.02", value: "0",
      class: "saas-scrub", "aria-label": "Composition playhead",
      oninput: function () {
        state.playing = false;
        bPlay.textContent = "Play";
        state.stageTime = parseFloat(scrubRange.value) || 0;
        timeLabel.textContent = formatTimecode(state.stageTime, currentComp().fps);
        MF.host.call("mfSetCompTime", { time: state.stageTime }).catch(function () {});
      }
    });

    var snapSel = el("select", {
      class: "saas-select-mini", "aria-label": "Drop snapping mode",
      onchange: function () { state.snapMode = snapSel.value; renderDropHints(); }
    }, [
      el("option", { value: "playhead", text: "Snap: Playhead" }),
      el("option", { value: "layer-in", text: "Snap: Layer In" }),
      el("option", { value: "grid", text: "Snap: 0.25s Grid" })
    ]);

    var bUndo = el("button", { type: "button", class: "btn saas-btn-xs", title: "Undo", onclick: doUndo }, ["Undo"]);
    var bRedo = el("button", { type: "button", class: "btn saas-btn-xs", title: "Redo", onclick: doRedo }, ["Redo"]);

    var dropStageText = el("span", { class: "saas-drop-label" });
    var dropLayerText = el("span", { class: "saas-drop-label" });

    dropStageZone = el("div", { class: "saas-drop-zone saas-drop-stage" }, [
      stageCanvas,
      el("div", { class: "saas-drop-overlay" }, [dropStageText])
    ]);
    dropLayerZone = el("div", { class: "saas-drop-zone saas-drop-layer" }, [dropLayerText]);

    function renderDropHints() {
      var comp = currentComp();
      syncCompMenus();
      var sl = selectedLayer();
      var t = snapTime(comp, sl, state.snapMode);
      dropStageText.textContent = "Drop to add at " + formatTimecode(t, comp.fps);
      dropLayerText.textContent = sl
        ? "Drop modifier to attach to “" + sl.name + "” · " + formatTimecode(t, comp.fps)
        : "Drop modifier here (select a layer first)";
      var sel = ctx.selection();
      if (sel && sel.history) {
        bUndo.disabled = !sel.history.canUndo;
        bRedo.disabled = !sel.history.canRedo;
      }
    }

    /* Multi-layer Timeline Actions & List */
    var bAutoSeq = el("button", {
      type: "button", class: "btn saas-btn-xs",
      title: "Play the templates one after another in list order, with transitions over the cuts and backgrounds behind everything",
      onclick: function () {
        MF.host.call("mfAutoSequenceSaas", { gap: 0.35 }).then(function (r) {
          var skipped = (r && r.skipped) || [];
          MF.ui.toast("Sequenced " + r.sequenced + " layer" + (r.sequenced === 1 ? "" : "s") + "." +
            (skipped.length ? " " + skipped.length + " modifier" + (skipped.length === 1 ? " stays" : "s stay") + " on its layer." : ""), "ok");
          ctx.refresh();
        }).catch(function (e) { MF.ui.toast(e.message, "bad"); });
      }
    }, ["Auto-Sequence"]);

    var bClearLayers = el("button", {
      type: "button", class: "btn saas-btn-xs",
      title: "Clear all dropped SaaS layers",
      onclick: function () {
        MF.host.call("mfClearSaasLayers").then(function () {
          state.activeInstanceId = null;
          MF.ui.toast(MF.host.kind === "preview" ? "Cleared timeline layers." : "Cleared MotionForge layers. Edit › Undo brings them back.", "ok");
          ctx.refresh();
        }).catch(function (e) { MF.ui.toast(e.message, "bad"); });
      }
    }, ["Clear"]);

    var layerCountSpan = el("span", { class: "saas-layers-title", text: "Timeline Stack (0)" });
    var layerListEl = el("div", { class: "saas-layers" });

    function rowFail(e) { MF.ui.toast(e.message, "bad"); ctx.refresh(); }

    function renderLayerList() {
      layerListEl.textContent = "";
      layerRowZones = [];
      var sel = ctx.selection();
      var comp = currentComp();
      var saasLayers = (sel && sel.saasLayers) ? sel.saasLayers : [];
      layerCountSpan.textContent = "Timeline Stack (" + saasLayers.length + ")";

      if (!saasLayers.length) {
        layerListEl.appendChild(el("div", { class: "saas-layers-empty", text: "Nothing added yet. Drag a template onto the stage, or press + Add." }));
        return;
      }

      saasLayers.forEach(function (inst, idx) {
        var active = state.activeInstanceId === inst.instanceId;
        var hidden = inst.visible === false;
        var barWrap = el("div", { class: "saas-tl-track" });
        var totalDur = Math.max(6, comp.duration || 10);
        var startPct = Math.min(88, ((inst.startTime || 0) / totalDur) * 100);
        var durPct = Math.max(10, Math.min(100 - startPct, ((inst.duration || 0.8) / totalDur) * 100));
        var bar = el("div", { class: "saas-tl-bar" + (hidden ? " muted" : "") });
        bar.style.left = startPct + "%";
        bar.style.width = durPct + "%";
        barWrap.appendChild(bar);

        var row = el("div", { class: "saas-layer-row" + (active ? " active" : "") + (hidden ? " muted" : "") }, [
          el("div", { class: "saas-layer-info" }, [
            el("span", { class: "saas-layer-name", text: inst.presetName || inst.layerName }),
            el("span", { class: "saas-layer-sub", text: (inst.mode === "modifier" ? "Mod" : "Layer") + " · " + formatTimecode(inst.startTime || 0, comp.fps) + " · " + (inst.duration || 0.8) + "s" })
          ]),
          barWrap,
          el("div", { class: "saas-layer-btns" }, [
            el("button", {
              type: "button", class: "saas-icon-btn", title: hidden ? "Show layer" : "Hide layer",
              onclick: function (ev) {
                ev.stopPropagation();
                MF.host.call("mfToggleSaasLayer", { instanceId: inst.instanceId }).then(function () { ctx.refresh(); }).catch(rowFail);
              }
            }, [hidden ? "○" : "●"]),
            el("button", {
              type: "button", class: "saas-icon-btn", title: "Move up", disabled: idx === 0,
              onclick: function (ev) {
                ev.stopPropagation();
                MF.host.call("mfReorderSaasLayer", { instanceId: inst.instanceId, delta: -1 }).then(function () { ctx.refresh(); }).catch(rowFail);
              }
            }, ["↑"]),
            el("button", {
              type: "button", class: "saas-icon-btn", title: "Move down", disabled: idx === saasLayers.length - 1,
              onclick: function (ev) {
                ev.stopPropagation();
                MF.host.call("mfReorderSaasLayer", { instanceId: inst.instanceId, delta: 1 }).then(function () { ctx.refresh(); }).catch(rowFail);
              }
            }, ["↓"]),
            el("button", {
              type: "button", class: "saas-icon-btn", title: "Duplicate layer",
              onclick: function (ev) {
                ev.stopPropagation();
                MF.host.call("mfDuplicateSaasLayer", { instanceId: inst.instanceId }).then(function () {
                  MF.ui.toast("Duplicated “" + inst.presetName + "”.", "ok");
                  ctx.refresh();
                }).catch(rowFail);
              }
            }, ["⧉"]),
            el("button", {
              type: "button", class: "saas-icon-btn", title: "Remove layer",
              onclick: function (ev) {
                ev.stopPropagation();
                MF.host.call("mfRemoveSaasLayer", { instanceId: inst.instanceId, layerIndex: inst.layerIndex }).then(function () {
                  if (state.activeInstanceId === inst.instanceId) { state.activeInstanceId = null; }
                  ctx.refresh();
                }).catch(rowFail);
              }
            }, ["×"])
          ])
        ]);

        row.addEventListener("click", function () { selectPreset(inst.presetId, inst); });
        layerRowZones.push({ el: row, mode: "modifier", layer: { index: inst.layerIndex, name: inst.layerName } });
        layerListEl.appendChild(row);
      });
    }

    /* ---------- Inspector ---------- */

    var inspectorEl = el("div", { class: "saas-inspector" });
    var INSP_TABS = [
      { id: "details", label: "Details" },
      { id: "content", label: "Content" },
      { id: "timing", label: "Timing" },
      { id: "motion", label: "Motion" },
      { id: "style", label: "Style" },
      { id: "project", label: "Project" }
    ];

    /* Everything worth knowing about a template before it goes into the comp. */
    function renderDetails(body, preset, st) {
      var d = S.details(preset, st);
      function block(title, node) {
        body.appendChild(el("section", { class: "saas-det" }, [el("h4", { class: "saas-det-head", text: title }), node]));
      }
      function facts(rows) {
        return el("dl", { class: "saas-det-facts" }, rows.filter(Boolean).reduce(function (all, r) {
          return all.concat([el("dt", { text: r[0] }), el("dd", { text: r[1] })]);
        }, []));
      }
      if (d.about) { body.appendChild(el("p", { class: "saas-det-about", text: d.about })); }
      if (d.inside.length) {
        block("What's inside", el("ul", { class: "saas-det-parts" }, partNames(d).map(function (n) { return el("li", { text: n }); })));
      } else if (d.animates.length) {
        block("What it animates on your layer", el("ul", { class: "saas-det-parts" }, d.animates.map(function (n) { return el("li", { text: n }); })));
      }
      if (d.bestFor) { block("Use it for", el("p", { text: d.bestFor })); }
      if (d.tip) { block("Good to know", el("p", { text: d.tip })); }
      block("At a glance", facts([
        ["Length", MF.ui.round(d.seconds, 2) + " s" + (d.loops ? ", then keeps moving" : "")],
        d.full ? ["Size", "Fills the comp, wide or tall"] : (d.size ? ["Size", d.size[0] + " × " + d.size[1] + " px in an HD comp"] : null),
        d.layers ? ["Layers", d.layers + " in its own precomp" + (d.textLayers ? ", " + d.textLayers + " of them text you can edit" : "")] : null,
        d.cutAt != null ? ["Cut point", "at " + MF.ui.round(d.cutAt, 2) + " s, marked on the layer"] : null
      ]));
      if (d.change.length) {
        block("You can change", el("div", {}, [
          el("p", { text: d.change.join(", ") + (d.data ? ", and the numbers (paste a CSV)" : "") + "." }),
          el("button", { type: "button", class: "btn saas-btn-xs", onclick: function () { state.inspectorTab = "content"; renderInspector(); } }, ["Edit content"])
        ]));
      }
    }

    function drawMiniCurve(canvas, settings) {
      if (!canvas) { return; }
      var f = MF.ui.fitCanvas(canvas, 74);
      var c = f.ctx, w = f.w, h = f.h;
      c.fillStyle = "#111216"; c.fillRect(0, 0, w, h);
      var padX = 12, padY = 12, pw = w - padX * 2, ph = h - padY * 2;
      c.strokeStyle = "rgba(255,255,255,0.08)"; c.lineWidth = 1;
      c.strokeRect(padX, padY, pw, ph);
      c.beginPath(); c.moveTo(padX, padY + ph); c.lineTo(padX + pw, padY); c.stroke();
      c.beginPath();
      for (var i = 0; i <= 48; i++) {
        var u = i / 48;
        var y = S.evaluateProgress(settings, u);
        var px = padX + u * pw;
        var py = padY + (1 - y) * ph;
        if (i === 0) { c.moveTo(px, py); } else { c.lineTo(px, py); }
      }
      c.strokeStyle = brand.primaryColor || "#E3A857";
      c.lineWidth = 2; c.stroke();
    }

    function renderInspector() {
      inspectorEl.textContent = "";
      var preset = currentPreset();
      var st = state.settings;
      var comp = currentComp();
      var fps = comp.fps || 30;
      var editingApplied = !!state.activeInstanceId;

      var modeLabel = editingApplied ? "Active timeline layer" : (preset.style || "SaaS") + " · " + (catNameById[preset.category] || preset.category);
      inspectorEl.appendChild(el("div", { class: "saas-insp-head" }, [
        el("div", {}, [
          el("div", { class: "saas-insp-title", text: preset.name }),
          el("div", { class: "saas-insp-sub", text: modeLabel })
        ]),
        el("button", {
          type: "button", class: "btn saas-btn-sm",
          onclick: function () { executeApply(preset); }
        }, [preset.type === "modifier" ? "Apply Mod" : "+ Add Layer"])
      ]));

      var tabBar = el("div", { class: "saas-insp-tabs", role: "tablist" });
      INSP_TABS.forEach(function (tb) {
        tabBar.appendChild(el("button", {
          type: "button", role: "tab", class: "saas-insp-tab",
          "aria-selected": String(state.inspectorTab === tb.id),
          onclick: function () { state.inspectorTab = tb.id; renderInspector(); }
        }, [tb.label]));
      });
      inspectorEl.appendChild(tabBar);

      var body = el("div", { class: "saas-insp-body" });
      var curveCanvas = null;

      function onSettingChange() {
        redrawVisibleCards();
        if (curveCanvas) { drawMiniCurve(curveCanvas, st); }
        syncActiveInstance(true);
      }

      if (state.inspectorTab === "details") {
        renderDetails(body, preset, st);

      } else if (state.inspectorTab === "timing") {
        var unitBtn = el("button", {
          type: "button", class: "saas-unit-btn",
          onclick: function () { state.durationUnit = state.durationUnit === "s" ? "frames" : "s"; renderInspector(); }
        }, [state.durationUnit === "s" ? "s → fr" : "fr → s"]);

        var durSlider = state.durationUnit === "frames"
          ? MF.ui.slider({
              id: "saas-dur", label: "Duration", min: 6, max: Math.round(5 * fps), step: 1, decimals: 0, unit: "f",
              value: Math.round(st.duration * fps),
              onInput: function (v) { st.duration = MF.ui.round(v / fps, 3); onSettingChange(); }
            })
          : MF.ui.slider({
              id: "saas-dur", label: "Duration", min: 0.15, max: 5, step: 0.05, decimals: 2, unit: "s",
              value: st.duration,
              onInput: function (v) { st.duration = v; onSettingChange(); }
            });

        var dirSeg = el("div", { class: "saas-seg" }, ["in", "out", "in-out"].map(function (d) {
          return el("button", {
            type: "button", class: "saas-seg-btn", "aria-pressed": String(st.speedDirection === d),
            onclick: function () { st.speedDirection = d; renderInspector(); onSettingChange(); }
          }, [d === "in" ? "In" : (d === "out" ? "Out" : "In + Out")]);
        }));

        var loopSeg = el("div", { class: "saas-seg" }, [
          { id: "none", l: "Once" }, { id: "loop", l: "Loop" }, { id: "ping-pong", l: "Ping-Pong" }
        ].map(function (lm) {
          return el("button", {
            type: "button", class: "saas-seg-btn", "aria-pressed": String((st.loopMode || (st.loop ? "loop" : "none")) === lm.id),
            onclick: function () {
              st.loopMode = lm.id;
              st.loop = lm.id !== "none";
              renderInspector(); onSettingChange();
            }
          }, [lm.l]);
        }));

        body.appendChild(el("div", { class: "saas-insp-group-head" }, [el("span", { text: "Timing & Playback" }), unitBtn]));
        body.appendChild(durSlider);
        body.appendChild(MF.ui.slider({
          id: "saas-delay", label: "Delay", min: 0, max: 4, step: 0.05, decimals: 2, unit: "s",
          value: st.delay || 0, onInput: function (v) { st.delay = v; onSettingChange(); }
        }));
        body.appendChild(MF.ui.slider({
          id: "saas-hold", label: "Hold time", min: 0.1, max: 3, step: 0.05, decimals: 2, unit: "s",
          value: st.holdTime != null ? st.holdTime : 0.6, onInput: function (v) { st.holdTime = v; onSettingChange(); }
        }));
        body.appendChild(MF.ui.slider({
          id: "saas-speed", label: "Speed", min: 25, max: 250, step: 5, decimals: 0, unit: "%",
          value: st.speedPct != null ? st.speedPct : 100, onInput: function (v) { st.speedPct = v; onSettingChange(); }
        }));
        body.appendChild(el("div", { class: "saas-field-row" }, [el("span", { class: "saas-field-lbl", text: "Direction" }), dirSeg]));
        body.appendChild(el("div", { class: "saas-field-row" }, [el("span", { class: "saas-field-lbl", text: "Loop mode" }), loopSeg]));
        var rtChk = el("input", { type: "checkbox", checked: st.responsiveTime !== false, onchange: function () { st.responsiveTime = rtChk.checked; onSettingChange(); } });
        body.appendChild(el("label", { class: "saas-check-inline saas-check-block" }, [rtChk, "Keep the entrance at full speed when the layer is stretched"]));

      } else if (state.inspectorTab === "motion") {
        curveCanvas = el("canvas", { class: "saas-mini-curve", "aria-label": "Easing curve preview" });
        var easeSel = el("select", {
          class: "saas-select", "aria-label": "Easing profile",
          onchange: function () {
            st.easingProfile = easeSel.value;
            var prof = S.EASING_PROFILES.filter(function (x) { return x.id === easeSel.value; })[0];
            if (prof && prof.id !== "custom") { st.curve = prof.curve.slice(); }
            renderInspector(); onSettingChange();
          }
        }, S.EASING_PROFILES.map(function (ep) { return el("option", { value: ep.id, text: ep.label }); }));
        easeSel.value = st.easingProfile || "smooth-ease";

        body.appendChild(curveCanvas);
        body.appendChild(el("div", { class: "saas-field-row" }, [el("label", { class: "saas-field-lbl", text: "Curve" }), easeSel]));

        if (st.easingProfile === "custom") {
          var bezFields = ["x1", "y1", "x2", "y2"].map(function (n, idx) {
            var inp = el("input", {
              class: "num", type: "text", inputmode: "decimal", value: String(MF.ui.round(st.curve[idx], 2)),
              onchange: function () {
                var v = parseFloat(inp.value);
                if (!isFinite(v)) { return; }
                st.curve[idx] = idx % 2 === 0 ? Math.min(1, Math.max(0, v)) : Math.min(2.5, Math.max(-1.5, v));
                onSettingChange();
              }
            });
            return el("div", {}, [el("label", { text: n }), inp]);
          });
          body.appendChild(el("div", { class: "curve-fields" }, bezFields));
        }

        body.appendChild(MF.ui.slider({ id: "saas-ov", label: "Overshoot", min: 0, max: 10, step: 0.5, decimals: 1, unit: "%", value: st.overshoot || 0,
          onInput: function (v) { st.overshoot = v; onSettingChange(); } }));
        body.appendChild(MF.ui.slider({ id: "saas-int", label: "Intensity", min: 0.25, max: 2.5, step: 0.05, decimals: 2, unit: "x", value: st.intensity || 1,
          onInput: function (v) { st.intensity = v; onSettingChange(); } }));
        if (st.easingProfile === "snappy-spring" || st.easingProfile === "bouncy" || st.easingProfile === "elastic-pop") {
          body.appendChild(MF.ui.slider({ id: "saas-mass", label: "Spring Mass", min: 0.4, max: 3, step: 0.1, decimals: 1, unit: "", value: st.springMass || 1,
            onInput: function (v) { st.springMass = v; onSettingChange(); } }));
        }

        /* How far apart the items of a list come in: the template's own control, or a percentage of its design. */
        var ownStagger = (preset.controls || []).filter(function (k) { return k.key === "stagger"; })[0], staggers = S.details(preset, st).staggers;
        if (ownStagger) {
          body.appendChild(MF.ui.slider({ id: "saas-stag", label: ownStagger.label, min: ownStagger.min, max: ownStagger.max, step: ownStagger.step, decimals: 2, unit: ownStagger.unit || "",
            value: Number(st.controls.stagger != null ? st.controls.stagger : ownStagger.default), onInput: function (v) { st.controls.stagger = v; onSettingChange(); } }));
        } else if (staggers) {
          body.appendChild(MF.ui.slider({ id: "saas-stag", label: "Stagger", min: 0, max: 250, step: 10, decimals: 0, unit: "%",
            value: st.staggerPct != null ? st.staggerPct : 100, onInput: function (v) { st.staggerPct = v; onSettingChange(); } }));
        }
        if (staggers) {
          var ordSel = el("select", {
            class: "saas-select", "aria-label": "Stagger order",
            onchange: function () { st.staggerOrder = ordSel.value; onSettingChange(); }
          }, [["forward", "First to last"], ["reverse", "Last to first"], ["center", "From the middle"], ["random", "Random"]].map(function (o) { return el("option", { value: o[0], text: o[1] }); }));
          ordSel.value = st.staggerOrder || "forward";
          body.appendChild(el("div", { class: "saas-field-row" }, [el("label", { class: "saas-field-lbl", text: "Stagger order" }), ordSel]));
        }

        var antChk = el("input", { type: "checkbox", checked: !!st.anticipation, onchange: function () { st.anticipation = antChk.checked; onSettingChange(); } });
        body.appendChild(el("label", { class: "saas-check-inline saas-check-block" }, [antChk, "Dip back a little before it moves"]));

      } else if (state.inspectorTab === "style") {
        /* Some templates have a control of their own for tilt and corners: this is that control. */
        var styleTo = function (key, v) {
          if (st.controls && key in st.controls) { S.setControl(st, key, v); } else { st[key] = v; }
          onSettingChange();
        };
        body.appendChild(MF.ui.slider({ id: "saas-tx", label: "Pitch (X)", min: -35, max: 35, step: 1, decimals: 0, unit: "°", value: st.tiltX || 0,
          onInput: function (v) { styleTo("tiltX", v); } }));
        body.appendChild(MF.ui.slider({ id: "saas-ty", label: "Yaw (Y)", min: -35, max: 35, step: 1, decimals: 0, unit: "°", value: st.tiltY || 0,
          onInput: function (v) { styleTo("tiltY", v); } }));
        body.appendChild(MF.ui.slider({ id: "saas-rz", label: "Rotate Z", min: -30, max: 30, step: 1, decimals: 0, unit: "°", value: st.rotateZ || 0,
          onInput: function (v) { st.rotateZ = v; onSettingChange(); } }));
        body.appendChild(MF.ui.slider({ id: "saas-rad", label: "Radius", min: 0, max: 32, step: 1, decimals: 0, unit: "px", value: st.borderRadius != null ? st.borderRadius : 14,
          onInput: function (v) { styleTo("borderRadius", v); } }));
        body.appendChild(MF.ui.slider({ id: "saas-bw", label: "Border", min: 0.5, max: 4, step: 0.5, decimals: 1, unit: "px", value: st.borderWidth || 1,
          onInput: function (v) { st.borderWidth = v; onSettingChange(); } }));
        body.appendChild(MF.ui.slider({ id: "saas-sh", label: "Shadow", min: 0, max: 48, step: 2, decimals: 0, unit: "px", value: st.shadowSoftness != null ? st.shadowSoftness : 24,
          onInput: function (v) { st.shadowSoftness = v; onSettingChange(); } }));
        body.appendChild(MF.ui.slider({ id: "saas-gl", label: "Glow", min: 0, max: 40, step: 2, decimals: 0, unit: "px", value: st.glowIntensity || 0,
          onInput: function (v) { st.glowIntensity = v; onSettingChange(); } }));

        body.appendChild(MF.ui.slider({ id: "saas-opa", label: "Surface", min: 15, max: 100, step: 1, decimals: 0, unit: "%",
          value: Math.round((st.surfaceOpacity != null ? st.surfaceOpacity : 0.94) * 100),
          onInput: function (v) { st.surfaceOpacity = v / 100; onSettingChange(); } }));
        var blendSel = el("select", {
          class: "saas-select", "aria-label": "Layer blend mode",
          onchange: function () { st.blendMode = blendSel.value; onSettingChange(); }
        }, [
          el("option", { value: "normal", text: "Normal" }),
          el("option", { value: "screen", text: "Screen" }),
          el("option", { value: "lighten", text: "Lighten" }),
          el("option", { value: "multiply", text: "Multiply" }),
          el("option", { value: "overlay", text: "Overlay" })
        ]);
        blendSel.value = st.blendMode || "normal";
        body.appendChild(el("div", { class: "saas-field-row" }, [el("label", { class: "saas-field-lbl", text: "Blend mode" }), blendSel]));

        var alphaChk = el("input", { type: "checkbox", checked: !!(state.transparentBg || st.transparentBg), onchange: function () {
          state.transparentBg = alphaChk.checked;
          st.transparentBg = alphaChk.checked;
          bAlphaToggle.setAttribute("aria-pressed", String(state.transparentBg));
          bAlphaToggle.textContent = state.transparentBg ? "Alpha On" : "Alpha";
          onSettingChange();
        } });
        var glassChk = el("input", { type: "checkbox", checked: !!st.glassBlur, onchange: function () { st.glassBlur = glassChk.checked; onSettingChange(); } });
        var mbChk = el("input", { type: "checkbox", checked: !!st.motionBlur, onchange: function () { st.motionBlur = mbChk.checked; onSettingChange(); } });
        var dofChk = el("input", { type: "checkbox", checked: !!st.dofEnabled, onchange: function () { st.dofEnabled = dofChk.checked; onSettingChange(); } });
        var fltChk = el("input", { type: "checkbox", checked: !!st.autoFloat, onchange: function () { st.autoFloat = fltChk.checked; onSettingChange(); } });
        body.appendChild(el("div", { class: "saas-check-grid" }, [
          el("label", { class: "saas-check-inline" }, [alphaChk, "No backdrop"]),
          el("label", { class: "saas-check-inline" }, [glassChk, "Glass surface"]),
          el("label", { class: "saas-check-inline" }, [mbChk, "Motion blur"]),
          el("label", { class: "saas-check-inline" }, [dofChk, "Camera with depth"]),
          el("label", { class: "saas-check-inline" }, [fltChk, "Slow float"])
        ]));

      } else if (state.inspectorTab === "content") {
        (preset.controls || []).forEach(function (ctrl) {
          if (ctrl.key === "tiltX" || ctrl.key === "tiltY" || ctrl.key === "borderRadius" || ctrl.key === "stagger") { return; }
          var val = st.controls[ctrl.key] != null ? st.controls[ctrl.key] : ctrl.default;
          if (ctrl.type === "text") {
            var tInp = el("input", {
              type: "text", class: "saas-text-input", value: String(val),
              oninput: function () { st.controls[ctrl.key] = tInp.value; onSettingChange(); }
            });
            body.appendChild(el("div", { class: "saas-field-row" }, [el("label", { class: "saas-field-lbl", text: ctrl.label }), tInp]));
          } else if (ctrl.type === "select") {
            var sInp = el("select", {
              class: "saas-select",
              onchange: function () { st.controls[ctrl.key] = sInp.value; onSettingChange(); }
            }, (ctrl.options || []).map(function (o) { return el("option", { value: o, text: o }); }));
            sInp.value = String(val);
            body.appendChild(el("div", { class: "saas-field-row" }, [el("label", { class: "saas-field-lbl", text: ctrl.label }), sInp]));
          } else if (ctrl.type === "toggle") {
            var tg = el("input", { type: "checkbox", checked: !!val, onchange: function () { st.controls[ctrl.key] = tg.checked; onSettingChange(); } });
            body.appendChild(el("label", { class: "saas-check-inline saas-check-block" }, [tg, ctrl.label]));
          } else if (ctrl.type === "slider") {
            body.appendChild(MF.ui.slider({
              id: "saas-c-" + ctrl.key, label: ctrl.label, min: ctrl.min, max: ctrl.max, step: ctrl.step || 1,
              decimals: (ctrl.step && ctrl.step < 1) ? 2 : 0, unit: ctrl.unit || "", value: Number(val),
              onInput: function (v) { st.controls[ctrl.key] = v; onSettingChange(); }
            }));
          }
        });

        var hFontSel = el("select", {
          class: "saas-select",
          onchange: function () {
            st.brand.headingFont = hFontSel.value; st.brand.fontFamily = hFontSel.value;
            brand.headingFont = hFontSel.value; brand.fontFamily = hFontSel.value;
            writeJson(BRAND_KEY, brand); onSettingChange();
          }
        }, S.FONT_FAMILIES.map(function (f) { return el("option", { value: f, text: f }); }));
        hFontSel.value = (st.brand && (st.brand.headingFont || st.brand.fontFamily)) || "Plus Jakarta Sans";
        body.appendChild(el("div", { class: "saas-field-row" }, [el("label", { class: "saas-field-lbl", text: "Heading font" }), hFontSel]));

        var bFontSel = el("select", {
          class: "saas-select",
          onchange: function () {
            st.brand.bodyFont = bFontSel.value; brand.bodyFont = bFontSel.value;
            writeJson(BRAND_KEY, brand); onSettingChange();
          }
        }, S.FONT_FAMILIES.map(function (f) { return el("option", { value: f, text: f }); }));
        bFontSel.value = (st.brand && st.brand.bodyFont) || "Inter";
        body.appendChild(el("div", { class: "saas-field-row" }, [el("label", { class: "saas-field-lbl", text: "Body font" }), bFontSel]));

        var rigChk = el("input", {
          type: "checkbox", checked: st.linkBrandRig !== false,
          onchange: function () { st.linkBrandRig = rigChk.checked; onSettingChange(); }
        });
        body.appendChild(el("label", { class: "saas-check-inline saas-check-block" }, [rigChk, "Colors follow the CONTROLS null when the comp has one"]));

        if (preset.supportsCsv) { renderDataBox(body, st, onSettingChange); }

      } else if (state.inspectorTab === "project") {
        var kit = kitOf(null);
        var nameInp = el("input", {
          type: "text", class: "saas-text-input", value: state.kitName || kit.compName,
          onchange: function () { state.kitName = nameInp.value.trim(); renderInspector(); }
        });
        body.appendChild(el("div", { class: "saas-field-row" }, [el("label", { class: "saas-field-lbl", text: "New comp" }), nameInp]));
        body.appendChild(el("div", {
          class: "saas-ae-summary",
          text: kit.width + "×" + kit.height + " · " + MF.ui.round(kit.fps, 3) + " fps · " + MF.ui.round(kit.duration, 2) + " s · " + plural(kit.items.length, "template") + " and a CONTROLS null"
        }));
        body.appendChild(el("ol", { class: "saas-det-parts saas-kit-items" }, kit.items.map(function (it) {
          return el("li", { text: formatTimecode(it.startTime, kit.fps) + "  " + it.presetName + (it.mode === "modifier" ? " (moves the one above)" : "") });
        })));
        if (kit.leftOut.length) { body.appendChild(el("p", { class: "saas-det-note", text: leftOutNote(kit).trim() })); }
        body.appendChild(el("p", { class: "saas-det-note", text: live
          ? "Builds this list as a new comp in the open project. Every text, shape and keyframe stays editable."
          : "Saves one script. In After Effects choose File › Scripts › Run Script File: it builds the comp and offers to save it as .aep." }));
        body.appendChild(el("div", { class: "saas-row-inline" }, [
          el("button", { type: "button", class: "btn primary saas-btn-sm", onclick: function () { exportAeFile(null); } }, [live ? "Build as New Comp" : "Save After Effects Script"]),
          el("button", { type: "button", class: "btn saas-btn-sm", onclick: copyAeScript }, ["Copy Script"]),
          el("button", { type: "button", class: "btn saas-btn-sm", title: "All templates with their settings, as JSON", onclick: exportManifestJson }, ["Template List"])
        ]));
      }

      finishInspector(body, preset, st);
      if (curveCanvas) { requestAnimationFrame(function () { drawMiniCurve(curveCanvas, st); }); }
    }

    /* Numbers of your own for charts and tables. */
    function renderDataBox(body, st, onSettingChange) {
      function countText() {
        var n = S.parseChartData(csvArea.value).length;
        return n ? plural(n, "row") : "No rows with a number yet";
      }
      function take() { st.csvData = csvArea.value; csvStatus.textContent = countText(); onSettingChange(); }
      var csvArea = el("textarea", {
        class: "saas-csv-input", rows: "4", "aria-label": "Chart data",
        placeholder: "Jan, 42\nFeb, 68\nMar, 95\nApr, 142",
        oninput: take
      });
      csvArea.value = st.csvData || "";
      var csvStatus = el("span", { class: "saas-csv-status", text: countText() });
      var bImportCsv = el("button", {
        type: "button", class: "btn saas-btn-xs",
        onclick: function () {
          MF.host.fs.openDialog({ title: "Open a CSV or JSON file", extensions: ["csv", "json", "txt"] }).then(function (r) {
            if (!r || !r.text) { return; }
            csvArea.value = r.text.trim();
            take();
            MF.ui.toast("Read " + plural(S.parseChartData(csvArea.value).length, "row") + " from " + r.name + ".", "ok");
          }).catch(function (e) { MF.ui.toast(e.message, "bad"); });
        }
      }, ["Open file"]);
      body.insertBefore(el("div", { class: "saas-insp-group" }, [
        el("div", { class: "saas-insp-group-head" }, [
          el("span", { text: "Data (label, number)" }),
          el("div", { class: "saas-stage-tools" }, [csvStatus, bImportCsv])
        ]),
        csvArea
      ]), body.firstChild);
    }

    function finishInspector(body, preset, st) {
      inspectorEl.appendChild(body);

      var inspActionBtns = [
        el("button", { type: "button", class: "btn primary", onclick: function () { executeApply(preset); } }, [preset.type === "modifier" ? "Apply to Selected Layer" : "Add to Timeline"])
      ];
      if (preset.category === "sound-sfx") {
        inspActionBtns.push(el("button", {
          type: "button", class: "btn",
          onclick: function () { if (P.playSfx) { P.playSfx(preset.sfxKind || "pop", st.controls || {}); } }
        }, ["▶ Preview SFX"]));
        inspActionBtns.push(el("button", {
          type: "button", class: "btn",
          onclick: function () { downloadSfxWav(preset, st); }
        }, ["Download .WAV"]));
      }
      inspActionBtns.push(el("button", {
        type: "button", class: "btn",
        onclick: function () {
          var r = MF.store.add(preset.name + " (" + (brand.name || "Custom") + ")", "saas", {
            presetId: preset.id, settings: JSON.parse(JSON.stringify(st))
          });
          if (!r.ok) { MF.ui.toast(r.errors.join(" "), "bad"); return; }
          MF.ui.toast("Saved “" + preset.name + "” to Library.", "ok");
        }
      }, ["Save"]));
      inspectorEl.appendChild(el("div", { class: "saas-insp-actions" }, inspActionBtns));
    }

    /* ---------- One frame: the card under the pointer and the stage ---------- */

    function tick(now) {
      var dt = Math.min(0.1, (now - state.lastTick) / 1000);
      state.lastTick = now;

      if (state.hoveredId && cardCanvases[state.hoveredId]) { drawThumb(cardCanvases[state.hoveredId], (now - state.hoverStart) / 1000); }

      var comp = currentComp(), layers = saasLayers(), sample = !layers.length;
      if (sample) { layers = [{ presetId: currentPreset().id, mode: "component", startTime: 0, settings: state.settings }]; }
      var maxT = Math.max(sample ? 0 : 4, Math.min(sample ? 60 : comp.duration, Math.max.apply(null, layers.map(function (L) {
        var p = S.getPreset(L.presetId, customPresets), dur = p ? S.effectiveDuration(p, L.settings || {}) : Number(L.duration) || 1;
        /* A loop is shown twice around, so its seam can be judged. */
        if (sample && p && L.settings.loopMode !== "none") { dur = (dur + Number(L.settings.holdTime || 0.6)) * 2; }
        return (Number(L.startTime) || 0) + dur + 1.2;
      }))));
      if (Number(scrubRange.max) !== MF.ui.round(maxT, 2)) { scrubRange.max = String(MF.ui.round(maxT, 2)); }

      if (state.playing) {
        state.stageTime = (state.stageTime + dt) % maxT;
        scrubRange.value = state.stageTime.toFixed(2);
        timeLabel.textContent = formatTimecode(state.stageTime, comp.fps);
      }
      if (stageCanvas.clientWidth > 0) {
        P.renderStage(stageCanvas, { saasLayers: layers }, state.stageTime, customPresets, brand, comp, { transparentBg: state.transparentBg, sample: sample });
      }

      raf = requestAnimationFrame(tick);
    }

    /* ---------- Assemble Workspace Layout ---------- */

    var leftPane = el("section", { class: "saas-pane-library", "aria-label": "SaaS Kit Template Library" }, [
      el("div", { class: "saas-toolbar" }, [searchInput, typeTabs, sortSel, viewSeg, bImportJson]),
      brandBar,
      catRail,
      resultMeta,
      catalogEl
    ]);

    var rightPane = el("aside", { class: "saas-pane-studio", "aria-label": "Stage, AE Export and Advanced Inspector" }, [
      el("div", { class: "saas-stage-card" }, [
        el("div", { class: "saas-stage-head" }, [
          el("span", { class: "saas-stage-title", text: "Stage" }),
          el("div", { class: "saas-stage-tools" }, [compPresetSel, fpsSel])
        ]),
        dropStageZone,
        el("div", { class: "saas-transport" }, [bPlay, scrubRange, timeLabel]),
        el("div", { class: "saas-stage-head" }, [
          snapSel,
          el("div", { class: "saas-stage-tools" }, [bAlphaToggle, bSfxToggle])
        ]),
        el("div", { class: "saas-ae-bar" }, [bCreateAe, bExportPack, bCopyAe]),
        dropLayerZone,
        el("div", { class: "saas-layers-bar" }, [
          layerCountSpan,
          /* In After Effects, Edit > Undo does this. */
          el("div", { class: "saas-stage-tools" }, live ? [bAutoSeq, bClearLayers] : [bUndo, bRedo, bAutoSeq, bClearLayers])
        ]),
        layerListEl
      ]),
      inspectorEl
    ]);

    root.appendChild(el("div", { class: "saas-workspace" }, [leftPane, rightPane]));

    renderTypeTabs();
    renderViewToggle();
    renderBrandBar();
    renderCategories();
    renderListOrGrid();
    renderDropHints();
    renderLayerList();
    renderInspector();

    var onResize = function () { redrawVisibleCards(); };
    window.addEventListener("resize", onResize);
    raf = requestAnimationFrame(tick);

    return {
      onSelection: function () { renderDropHints(); renderLayerList(); if (state.inspectorTab === "project") { renderInspector(); } },
      apply: function () { executeApply(currentPreset()); },
      use: function (saved) {
        if (saved && saved.kind === "brand" && saved.brand) {
          applyBrandTheme(saved.brand);
        } else if (saved && saved.params && saved.params.presetId) {
          selectPreset(saved.params.presetId, { instanceId: null, settings: saved.params.settings });
        }
      },
      redraw: redrawVisibleCards,
      unmount: function () {
        cancelAnimationFrame(raf);
        if (observer) { observer.disconnect(); }
        window.removeEventListener("resize", onResize);
        window.removeEventListener("pointermove", onGlobalPointerMove);
        window.removeEventListener("pointerup", onGlobalPointerUp);
        window.removeEventListener("pointercancel", onGlobalPointerUp);
        if (ghostEl) { ghostEl.remove(); ghostEl = null; }
      }
    };
  }

  MF.modules = MF.modules || [];
  MF.modules.push({ id: "saas", label: "SaaS Kit", mount: mount });
})(window.MF);
