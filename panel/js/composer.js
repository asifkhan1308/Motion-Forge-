/*
 * MotionForge Studio: Advanced Editable Composer (inspired by Animation Composer, evolved).
 *
 * Capabilities:
 *  - Independent per-slot editing for IN, Continuous FX, and OUT presets & physics
 *  - Interactive draggable MF IN / MF OUT timeline marker handles
 *  - Live editable Stage Subject (Headline, Subtitle, Target Type, Accent, Radius, Opacity)
 *  - Full 2D/3D Transform Matrix + 5 Easing Modes + Draggable Custom Cubic-Bezier Curve
 *  - Inline Live AE Expression Inspector & Custom Code Override
 *  - Custom User Presets & Multi-Slot Recipe Save / Delete / JSON Pack Import & Export
 *  - Built-in Motion Toolbox: Stack Editor, Live Expression Code, Anchor Mover, Shifter, Wingman
 */
(function (MF) {
  "use strict";
  var el = MF.ui.el;
  var FAV_KEY = "motionforge.composer.favs.v1";
  var CUSTOM_KEY = "motionforge.composer.custom.v1";

  var audioCtx = null;
  function playSfx(kind) {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { return; }
      if (!audioCtx) { audioCtx = new AC(); }
      if (audioCtx.state === "suspended") { audioCtx.resume(); }
      var now = audioCtx.currentTime;
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      if (kind === "pop") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(640, now + 0.08);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now); osc.stop(now + 0.13);
      } else if (kind === "subdrop") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.24);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        osc.start(now); osc.stop(now + 0.27);
      } else if (kind === "click" || kind === "tick") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(kind === "tick" ? 1200 : 880, now);
        osc.frequency.exponentialRampToValueAtTime(260, now + 0.045);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.start(now); osc.stop(now + 0.055);
      } else if (kind === "glitch") {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.setValueAtTime(190, now + 0.04);
        osc.frequency.setValueAtTime(760, now + 0.08);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.start(now); osc.stop(now + 0.15);
      } else {
        osc.type = "sine";
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(420, now + 0.16);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.start(now); osc.stop(now + 0.21);
      }
    } catch (e) {}
  }

  function loadJson(key, fallback) {
    try { return JSON.parse(window.localStorage.getItem(key) || "") || fallback; } catch (e) { return fallback; }
  }
  function saveJson(key, val) {
    try { window.localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  function mount(root, ctx) {
    var comp = MF.composer;
    var preview = MF.composerPreview;
    var favs = loadJson(FAV_KEY, {});
    var customPresets = loadJson(CUSTOM_KEY, []);

    var firstPreset = comp.PRESETS[0];
    var state = {
      category: "all",
      query: "",
      selectedId: firstPreset.id,
      hoveredId: null,
      toolTab: "rig", /* "rig" | "code" | "anchor" | "shifter" | "wingman" */
      activeSlot: "in", /* "in" | "fx" | "out" */
      engineMode: "marker-rig",
      transparent: false,
      showStageEditor: false,
      playing: true,
      time: 0,
      totalDuration: 3.4,
      stack: {
        in: comp.createSlotConfig(firstPreset),
        fx: null,
        out: comp.createSlotConfig(firstPreset)
      },
      stage: {
        headline: "Hero UI Card",
        subtitle: "Drag MF IN / OUT markers to retime",
        accentColor: "#818cf8",
        targetType: "card", /* "card" | "typography" | "badge" */
        radius: 12,
        surfaceOpacity: 0.94
      },
      codeProp: "position",
      expressionOverrides: {},
      anchor: [0.5, 0.5],
      centerInComp: false,
      shiftStepFrames: 4,
      shiftOrder: "forward",
      shiftAlignPlayhead: true,
      wingmanIntensity: 78,
      wingmanBias: 20
    };

    var rafId = 0, lastTs = 0, hoveredStartTs = 0;
    var cardCanvases = {};
    var stageCanvas = null;
    var slotCurveCanvas = null;
    var wingmanCanvas = null;
    var markerFillIn = null, markerFillOut = null, playheadEl = null, timeReadoutEl = null;

    function allPresets() {
      return customPresets.concat(comp.PRESETS);
    }

    function currentSlotObj() {
      return state.stack[state.activeSlot];
    }

    function loadPresetIntoSlot(preset, slot) {
      if (!preset) { return; }
      state.selectedId = preset.id;
      if (preset.recipe) {
        /* Saved multi-slot composite recipe */
        state.stack.in = preset.recipe.in ? JSON.parse(JSON.stringify(preset.recipe.in)) : null;
        state.stack.fx = preset.recipe.fx ? JSON.parse(JSON.stringify(preset.recipe.fx)) : null;
        state.stack.out = preset.recipe.out ? JSON.parse(JSON.stringify(preset.recipe.out)) : null;
        state.activeSlot = state.stack.in ? "in" : (state.stack.out ? "out" : "fx");
      } else if (slot === "in") {
        state.stack.in = comp.createSlotConfig(preset);
        state.activeSlot = "in";
      } else if (slot === "out") {
        state.stack.out = comp.createSlotConfig(preset);
        state.activeSlot = "out";
      } else if (slot === "both") {
        state.stack.in = comp.createSlotConfig(preset);
        state.stack.out = comp.createSlotConfig(preset);
        state.activeSlot = "in";
      } else if (slot === "fx" || slot === "effect") {
        state.stack.fx = comp.createSlotConfig(preset);
        state.activeSlot = "fx";
      }
      state.time = slot === "out" ? Math.max(0, state.totalDuration - (state.stack.out ? state.stack.out.duration : 0.65) - 0.1) : 0;
      state.playing = true;
      renderGrid();
      renderInspector();
    }

    function applyFullStack(overrideSlot) {
      var pSel = comp.getPreset(state.selectedId, customPresets);
      if (overrideSlot === "insert" && pSel) {
        var insPayload = comp.buildApplyPayload(pSel, { engineMode: state.engineMode }, "insert");
        playSfx(pSel.sfx);
        MF.host.call("mfComposerApply", insPayload).then(function () {
          MF.ui.toast("Inserted " + pSel.name + " at playhead", "good");
          ctx.refresh();
        }).catch(function (err) { MF.ui.toast(err.message, "bad"); });
        return;
      }

      var payload = comp.buildStackPayload(state.stack, {
        engineMode: state.engineMode,
        customPresets: customPresets,
        expressionOverrides: state.expressionOverrides
      });
      if (payload.settings && payload.settings.includeSfx) { playSfx(payload.sfx); }
      MF.host.call("mfComposerApply", payload).then(function (res) {
        var modeLbl = payload.engineMode === "keyframes" ? "keyframes" : "marker rig";
        MF.ui.toast("Applied " + payload.presetName + " (" + modeLbl + ") to " + (res.applied || 1) + " layer(s)", "good");
        ctx.refresh();
        renderInspector();
      }).catch(function (err) {
        MF.ui.toast(err.message || "Select a layer first", "bad");
      });
    }

    function removeRig() {
      MF.host.call("mfComposerRemove", {}).then(function (res) {
        state.stack.in = null;
        state.stack.fx = null;
        state.stack.out = null;
        state.expressionOverrides = {};
        MF.ui.toast("Cleared Composer rig from " + (res.removed || 1) + " layer(s)", "good");
        ctx.refresh();
        renderInspector();
      }).catch(function (err) { MF.ui.toast(err.message, "bad"); });
    }

    function exportScript() {
      var payload = comp.buildStackPayload(state.stack, {
        engineMode: state.engineMode,
        customPresets: customPresets,
        expressionOverrides: state.expressionOverrides
      });
      var code = comp.exportStandaloneJsx(payload);
      var fname = "MotionForge_Composer_Rig.jsx";
      MF.host.fs.saveDialog({ suggestedName: fname, text: code }).then(function () {
        MF.ui.toast("Exported standalone strict-ES3 script: " + fname, "good");
      });
    }

    function saveCustomRecipe(nameInput) {
      var name = String(nameInput || "").trim() || ("Custom " + (state.activeSlot.toUpperCase()) + " Rig");
      var slotCfg = currentSlotObj() || state.stack.in || comp.createSlotConfig(firstPreset);
      var entry = comp.createCustomPreset(name, slotCfg, state.stack);
      customPresets.unshift(entry);
      saveJson(CUSTOM_KEY, customPresets);
      MF.ui.toast("Saved custom recipe: " + entry.name, "good");
      renderCategories();
      renderGrid();
    }

    /* ---------- DOM Skeleton ---------- */
    var workspace = el("div", { class: "cmp-workspace" });
    var leftPane = el("section", { class: "cmp-pane-left", "aria-label": "Composer preset library" });
    var rightPane = el("aside", { class: "cmp-pane-right", "aria-label": "Live stage and advanced editor" });

    var searchInput = el("input", {
      type: "search",
      class: "cmp-search",
      placeholder: "Search 54 built-in + custom presets…",
      "aria-label": "Search Composer presets",
      oninput: function () { state.query = searchInput.value; renderGrid(); }
    });
    var countMeta = el("span", { class: "cmp-count-meta" });
    var importPackBtn = el("button", {
      class: "btn xs", type: "button", title: "Import Custom Presets (.json)",
      onclick: function () {
        MF.host.fs.openDialog({ extensions: ["json"] }).then(function (file) {
          if (!file || !file.text) { return; }
          try {
            var imported = comp.importCustomPack(file.text);
            customPresets = imported.concat(customPresets);
            saveJson(CUSTOM_KEY, customPresets);
            MF.ui.toast("Imported " + imported.length + " custom preset(s)", "good");
            state.category = "custom";
            renderCategories();
            renderGrid();
          } catch (e) { MF.ui.toast(e.message || "Invalid JSON pack", "bad"); }
        });
      }
    }, ["Import"]);
    var exportPackBtn = el("button", {
      class: "btn xs", type: "button", title: "Export Custom Presets (.json)",
      onclick: function () {
        if (!customPresets.length) {
          MF.ui.toast("Save at least one custom preset first", "bad");
          return;
        }
        MF.host.fs.saveDialog({
          suggestedName: "MotionForge_Composer_Pack.json",
          text: comp.exportCustomPack(customPresets)
        }).then(function () { MF.ui.toast("Exported " + customPresets.length + " custom preset(s)", "good"); });
      }
    }, ["Export Pack"]);

    var topControls = el("div", { class: "cmp-toolbar" }, [searchInput, countMeta, importPackBtn, exportPackBtn]);
    var catRow = el("div", { class: "cmp-cat-row", role: "tablist" });
    var gridWrap = el("div", { class: "cmp-grid" });

    leftPane.appendChild(topControls);
    leftPane.appendChild(catRow);
    leftPane.appendChild(gridWrap);

    /* ---------- Right Pane: Live Stage + Editable Stage Drawer + Draggable Marker Bar ---------- */
    var stageWrap = el("div", { class: "cmp-stage-box" });
    var stageHead = el("div", { class: "cmp-stage-head" });
    var stageTitle = el("div", { class: "cmp-stage-title" });
    var stageBtns = el("div", { class: "cmp-stage-btns" });

    var playBtn = el("button", {
      class: "btn xs", type: "button",
      onclick: function () {
        state.playing = !state.playing;
        playBtn.textContent = state.playing ? "Pause" : "Play";
      }
    }, ["Pause"]);
    var alphaBtn = el("button", {
      class: "btn xs", type: "button",
      onclick: function () {
        state.transparent = !state.transparent;
        alphaBtn.classList.toggle("primary", state.transparent);
      }
    }, ["Alpha"]);
    var editStageBtn = el("button", {
      class: "btn xs", type: "button",
      onclick: function () {
        state.showStageEditor = !state.showStageEditor;
        editStageBtn.classList.toggle("primary", state.showStageEditor);
        renderStageEditor();
      }
    }, ["Edit Stage"]);
    var sfxTestBtn = el("button", {
      class: "btn xs", type: "button",
      onclick: function () {
        var p = comp.getPreset(state.selectedId, customPresets);
        playSfx(p ? p.sfx : "whoosh");
      }
    }, ["SFX"]);

    stageBtns.appendChild(playBtn);
    stageBtns.appendChild(alphaBtn);
    stageBtns.appendChild(editStageBtn);
    stageBtns.appendChild(sfxTestBtn);
    stageHead.appendChild(stageTitle);
    stageHead.appendChild(stageBtns);

    stageCanvas = el("canvas", { class: "cmp-stage-canvas" });
    var stageEditorBox = el("div", { class: "cmp-stage-editor", hidden: true });

    function renderStageEditor() {
      stageEditorBox.hidden = !state.showStageEditor;
      if (!state.showStageEditor) { return; }
      stageEditorBox.textContent = "";
      var row1 = el("div", { class: "cmp-two-col" }, [
        el("input", {
          type: "text", class: "cmp-input", value: state.stage.headline, placeholder: "Headline",
          "aria-label": "Stage headline",
          oninput: function (e) { state.stage.headline = e.target.value; }
        }),
        el("input", {
          type: "text", class: "cmp-input", value: state.stage.subtitle, placeholder: "Subtitle",
          "aria-label": "Stage subtitle",
          oninput: function (e) { state.stage.subtitle = e.target.value; }
        })
      ]);
      var row2 = el("div", { class: "cmp-stage-mini-row" }, [
        el("input", {
          type: "color", class: "cmp-color-input", value: state.stage.accentColor, title: "Accent color",
          oninput: function (e) { state.stage.accentColor = e.target.value; }
        }),
        el("select", {
          class: "cmp-select", "aria-label": "Stage subject type",
          onchange: function (e) { state.stage.targetType = e.target.value; }
        }, [
          el("option", { value: "card", selected: state.stage.targetType === "card", text: "UI Card" }),
          el("option", { value: "typography", selected: state.stage.targetType === "typography", text: "Typography" }),
          el("option", { value: "badge", selected: state.stage.targetType === "badge", text: "Icon Badge" })
        ]),
        el("input", {
          type: "number", class: "cmp-num-input", min: "0", max: "28", value: String(state.stage.radius),
          title: "Corner radius (px)", "aria-label": "Corner radius",
          oninput: function (e) { state.stage.radius = Math.max(0, Math.min(28, Number(e.target.value) || 0)); }
        }),
        el("input", {
          type: "number", class: "cmp-num-input", min: "1.5", max: "8", step: "0.2", value: String(state.totalDuration),
          title: "Preview loop duration (s)", "aria-label": "Loop duration",
          oninput: function (e) { state.totalDuration = Math.max(1.4, Math.min(10, Number(e.target.value) || 3.4)); updateMarkerBar(); }
        })
      ]);
      stageEditorBox.appendChild(row1);
      stageEditorBox.appendChild(row2);
    }

    /* Interactive Draggable Marker Track: drag MF IN edge, MF OUT edge, or scrub playhead! */
    var markerTrack = el("div", {
      class: "cmp-marker-track",
      title: "Drag purple MF IN edge, cyan MF OUT edge, or click anywhere to scrub"
    });
    var handleIn = el("div", { class: "cmp-marker-handle cmp-handle-in", title: "Drag to retime MF IN duration" });
    var handleOut = el("div", { class: "cmp-marker-handle cmp-handle-out", title: "Drag to retime MF OUT duration" });
    markerFillIn = el("div", { class: "cmp-marker-span cmp-marker-in" }, [
      el("span", { class: "cmp-marker-tag", text: "MF IN" }),
      handleIn
    ]);
    markerFillOut = el("div", { class: "cmp-marker-span cmp-marker-out" }, [
      handleOut,
      el("span", { class: "cmp-marker-tag", text: "MF OUT" })
    ]);
    playheadEl = el("div", { class: "cmp-playhead" });
    markerTrack.appendChild(markerFillIn);
    markerTrack.appendChild(markerFillOut);
    markerTrack.appendChild(playheadEl);

    function startDrag(ev, mode) {
      ev.stopPropagation();
      var rect = markerTrack.getBoundingClientRect();
      var updateFrom = function (e) {
        var u = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
        if (mode === "in" && state.stack.in) {
          state.stack.in.duration = Math.round(Math.max(0.15, Math.min(state.totalDuration * 0.45, u * state.totalDuration)) * 20) / 20;
          updateMarkerBar();
        } else if (mode === "out" && state.stack.out) {
          state.stack.out.duration = Math.round(Math.max(0.15, Math.min(state.totalDuration * 0.45, (1 - u) * state.totalDuration)) * 20) / 20;
          updateMarkerBar();
        } else {
          state.time = u * state.totalDuration;
          updateMarkerBar();
        }
      };
      if (mode === "scrub") { state.playing = false; playBtn.textContent = "Play"; }
      updateFrom(ev);
      var onMove = function (e) { updateFrom(e); };
      var onUp = function () {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        if (mode !== "scrub") { renderInspector(); }
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    }
    handleIn.addEventListener("pointerdown", function (e) { startDrag(e, "in"); });
    handleOut.addEventListener("pointerdown", function (e) { startDrag(e, "out"); });
    markerTrack.addEventListener("pointerdown", function (e) { startDrag(e, "scrub"); });

    var markerMetaRow = el("div", { class: "cmp-marker-meta" });
    timeReadoutEl = el("span", { class: "cmp-mono" });
    var markerHint = el("span", { class: "cmp-dim", text: "Drag marker edges to retime IN / OUT live" });
    markerMetaRow.appendChild(timeReadoutEl);
    markerMetaRow.appendChild(markerHint);

    stageWrap.appendChild(stageHead);
    stageWrap.appendChild(stageEditorBox);
    stageWrap.appendChild(stageCanvas);
    stageWrap.appendChild(markerTrack);
    stageWrap.appendChild(markerMetaRow);

    /* 5-Tab Pro Toolbox */
    var toolTabs = el("div", { class: "cmp-tool-tabs cmp-tool-tabs-5", role: "tablist" });
    var toolDefs = [
      { id: "rig",     label: "Stack & Edit" },
      { id: "code",    label: "Code" },
      { id: "anchor",  label: "Anchor" },
      { id: "shifter", label: "Shifter" },
      { id: "wingman", label: "Wingman" }
    ];
    var toolBody = el("div", { class: "cmp-tool-body" });

    function renderToolTabs() {
      toolTabs.textContent = "";
      toolDefs.forEach(function (td) {
        toolTabs.appendChild(el("button", {
          type: "button", role: "tab",
          class: "cmp-tool-tab" + (state.toolTab === td.id ? " is-active" : ""),
          "aria-selected": String(state.toolTab === td.id),
          onclick: function () { state.toolTab = td.id; renderToolTabs(); renderInspector(); }
        }, [td.label]));
      });
    }

    rightPane.appendChild(stageWrap);
    rightPane.appendChild(toolTabs);
    rightPane.appendChild(toolBody);

    workspace.appendChild(leftPane);
    workspace.appendChild(rightPane);
    root.appendChild(workspace);

    function renderCategories() {
      catRow.textContent = "";
      var allCats = [
        { id: "all", label: "All" },
        { id: "popular", label: "Popular" },
        { id: "custom", label: "Custom (" + customPresets.length + ")" },
        { id: "favorites", label: "Favorites" }
      ].concat(comp.CATEGORIES.slice(1));
      allCats.forEach(function (c) {
        catRow.appendChild(el("button", {
          type: "button", role: "tab",
          class: "cmp-cat-btn" + (state.category === c.id ? " is-active" : ""),
          "aria-selected": String(state.category === c.id),
          onclick: function () { state.category = c.id; renderCategories(); renderGrid(); }
        }, [c.label]));
      });
    }

    function renderGrid() {
      gridWrap.textContent = "";
      cardCanvases = {};
      var full = allPresets();
      var items = comp.filterPresets(full, { category: state.category, query: state.query, favorites: favs });
      countMeta.textContent = items.length + " / " + full.length;

      if (!items.length) {
        gridWrap.appendChild(el("div", { class: "cmp-empty" }, [
          el("div", { text: state.category === "custom" ? "No saved custom presets yet. Customize any slot and click Save." : "No presets match this filter." }),
          el("button", {
            class: "btn sm", type: "button",
            onclick: function () { state.category = "all"; state.query = ""; searchInput.value = ""; renderCategories(); renderGrid(); }
          }, ["Show all presets"])
        ]));
        return;
      }

      items.forEach(function (p) {
        var isSel = state.selectedId === p.id;
        var isFav = !!favs[p.id];
        var cv = el("canvas", { class: "cmp-card-canvas" });
        cardCanvases[p.id] = { canvas: cv, preset: p };

        var actions = [];
        if (p.recipe) {
          actions.push(el("button", {
            class: "btn xs primary", type: "button",
            onclick: function (e) { e.stopPropagation(); loadPresetIntoSlot(p, "both"); applyFullStack(); }
          }, ["Load & Apply"]));
          actions.push(el("button", {
            class: "btn xs", type: "button", title: "Delete custom preset",
            onclick: function (e) {
              e.stopPropagation();
              customPresets = customPresets.filter(function (x) { return x.id !== p.id; });
              saveJson(CUSTOM_KEY, customPresets);
              renderCategories(); renderGrid();
            }
          }, ["×"]));
        } else if (p.kind === "transition") {
          actions.push(el("button", {
            class: "btn xs", type: "button", title: "Set IN slot & apply",
            onclick: function (e) { e.stopPropagation(); loadPresetIntoSlot(p, "in"); applyFullStack(); }
          }, ["In"]));
          actions.push(el("button", {
            class: "btn xs", type: "button", title: "Set OUT slot & apply",
            onclick: function (e) { e.stopPropagation(); loadPresetIntoSlot(p, "out"); applyFullStack(); }
          }, ["Out"]));
          actions.push(el("button", {
            class: "btn xs primary", type: "button", title: "Set both IN & OUT & apply",
            onclick: function (e) { e.stopPropagation(); loadPresetIntoSlot(p, "both"); applyFullStack(); }
          }, ["Both"]));
        } else if (p.kind === "effect") {
          actions.push(el("button", {
            class: "btn xs primary", type: "button",
            onclick: function (e) { e.stopPropagation(); loadPresetIntoSlot(p, "fx"); applyFullStack(); }
          }, ["Add FX"]));
        } else {
          actions.push(el("button", {
            class: "btn xs primary", type: "button",
            onclick: function (e) { e.stopPropagation(); state.selectedId = p.id; applyFullStack("insert"); }
          }, ["Insert"]));
        }

        var kindLabel = p.custom ? "Custom" : (p.threeD ? "3D" : (p.category === "text" ? "Text" : (p.kind === "effect" ? "Loop FX" : (p.kind === "camera" ? "Cut" : (p.kind === "accent" ? "Accent" : "2D")))));
        var card = el("article", {
          class: "cmp-card" + (isSel ? " is-selected" : ""),
          tabindex: "0",
          onmouseenter: function () { state.hoveredId = p.id; hoveredStartTs = performance.now(); },
          onmouseleave: function () { if (state.hoveredId === p.id) { state.hoveredId = null; } },
          onclick: function () {
            if (p.kind === "effect") { loadPresetIntoSlot(p, "fx"); }
            else if (p.kind === "transition") { loadPresetIntoSlot(p, state.activeSlot === "out" ? "out" : "in"); }
            else { state.selectedId = p.id; renderGrid(); renderInspector(); }
          }
        }, [
          el("div", { class: "cmp-card-thumb" }, [cv]),
          el("div", { class: "cmp-card-head" }, [
            el("div", { class: "cmp-card-name", text: p.name }),
            el("button", {
              type: "button", class: "cmp-fav-btn" + (isFav ? " is-fav" : ""),
              title: isFav ? "Remove favorite" : "Save favorite",
              onclick: function (e) {
                e.stopPropagation();
                if (favs[p.id]) { delete favs[p.id]; } else { favs[p.id] = true; }
                saveJson(FAV_KEY, favs); renderGrid();
              }
            }, [isFav ? "★" : "☆"])
          ]),
          el("div", { class: "cmp-card-meta", text: kindLabel + " · " + Number((p.defaults && p.defaults.duration) || 0.65).toFixed(2) + "s · " + (p.sfx || "whoosh") }),
          el("div", { class: "cmp-card-actions" }, actions)
        ]);

        gridWrap.appendChild(card);
        preview.renderThumbnail(cv, p, 0.72);
      });
    }

    function sliderControl(label, value, min, max, step, unit, onChange) {
      var valEl = el("span", { class: "cmp-mono", text: (step < 1 ? Number(value).toFixed(2) : String(Math.round(value))) + (unit || "") });
      var inp = el("input", {
        type: "range", class: "cmp-range",
        min: String(min), max: String(max), step: String(step), value: String(value),
        oninput: function () {
          var v = Number(inp.value);
          valEl.textContent = (step < 1 ? v.toFixed(2) : String(Math.round(v))) + (unit || "");
          onChange(v);
        }
      });
      return el("div", { class: "cmp-field" }, [
        el("div", { class: "cmp-field-head" }, [el("label", { class: "cmp-label", text: label }), valEl]),
        inp
      ]);
    }

    function numCell(label, val, min, max, step, onChange) {
      return el("label", { class: "cmp-num-cell" }, [
        el("span", { class: "cmp-num-lbl", text: label }),
        el("input", {
          type: "number", class: "cmp-num-input",
          min: String(min), max: String(max), step: String(step), value: String(val),
          oninput: function (e) {
            var n = Number(e.target.value);
            if (isFinite(n)) { onChange(Math.max(min, Math.min(max, n))); }
          }
        })
      ]);
    }

    function attachBezierDrag(canvas, slotCfg) {
      canvas.addEventListener("pointerdown", function (ev) {
        if (slotCfg.easingMode !== "bezier") { return; }
        var rect = canvas.getBoundingClientRect();
        var padX = 14, padY = 18;
        var gw = rect.width - padX * 2, gh = rect.height - padY * 2;
        var mx = ev.clientX - rect.left, my = ev.clientY - rect.top;
        var b = slotCfg.bezier;
        var d1 = Math.hypot(mx - (padX + b[0] * gw), my - (padY + (1 - b[1]) * gh));
        var d2 = Math.hypot(mx - (padX + b[2] * gw), my - (padY + (1 - b[3]) * gh));
        var idx = d1 <= d2 ? 0 : 2;
        var onMove = function (e) {
          var nx = Math.max(0.02, Math.min(0.98, (e.clientX - rect.left - padX) / Math.max(1, gw)));
          var ny = Math.max(-0.5, Math.min(1.5, 1 - (e.clientY - rect.top - padY) / Math.max(1, gh)));
          slotCfg.bezier[idx] = Math.round(nx * 100) / 100;
          slotCfg.bezier[idx + 1] = Math.round(ny * 100) / 100;
        };
        var onUp = function () {
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          renderInspector();
        };
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
      });
    }

    function renderRigTool() {
      var inP = state.stack.in ? comp.getPreset(state.stack.in.presetId, customPresets) : null;
      var fxP = state.stack.fx ? comp.getPreset(state.stack.fx.presetId, customPresets) : null;
      var outP = state.stack.out ? comp.getPreset(state.stack.out.presetId, customPresets) : null;
      stageTitle.textContent = (inP ? inP.name : "Custom Stack") + (fxP ? " + " + fxP.name : "");

      /* Dual-Engine Mode + Primary Apply Bar */
      var modeRow = el("div", { class: "cmp-seg-row" }, [
        el("button", {
          type: "button", class: "cmp-seg-btn" + (state.engineMode === "marker-rig" ? " is-active" : ""),
          onclick: function () { state.engineMode = "marker-rig"; renderInspector(); }
        }, ["Marker Rig (Live Retime)"]),
        el("button", {
          type: "button", class: "cmp-seg-btn" + (state.engineMode === "keyframes" ? " is-active" : ""),
          onclick: function () { state.engineMode = "keyframes"; renderInspector(); }
        }, ["Pure Keyframes (.aep)"])
      ]);

      var applyRow = el("div", { class: "cmp-apply-bar" }, [
        el("button", { class: "btn sm primary", type: "button", onclick: function () { applyFullStack(); } }, ["Apply Full Stack"]),
        el("button", { class: "btn sm", type: "button", onclick: exportScript }, ["Export .JSX"]),
        el("button", { class: "btn sm", type: "button", onclick: removeRig }, ["Clear Rig"])
      ]);

      /* Interactive 3-Slot Layer Stack (click any slot to edit independently!) */
      function stackRow(slotKey, label, slotObj, presetObj) {
        var active = state.activeSlot === slotKey;
        var muted = slotObj && slotObj.enabled === false;
        var btns = [];
        if (slotObj) {
          btns.push(el("button", {
            type: "button", class: "btn xs", title: muted ? "Enable slot" : "Mute slot",
            onclick: function (e) { e.stopPropagation(); slotObj.enabled = !slotObj.enabled; renderInspector(); }
          }, [muted ? "Off" : "On"]));
          if (slotKey === "out" && state.stack.in) {
            btns.push(el("button", {
              type: "button", class: "btn xs", title: "Mirror IN settings to OUT",
              onclick: function (e) {
                e.stopPropagation();
                state.stack.out = JSON.parse(JSON.stringify(state.stack.in));
                MF.ui.toast("Mirrored IN preset & physics to OUT", "good");
                renderInspector();
              }
            }, ["Mirror"]));
          }
          btns.push(el("button", {
            type: "button", class: "btn xs", title: "Remove slot",
            onclick: function (e) { e.stopPropagation(); state.stack[slotKey] = null; renderInspector(); }
          }, ["×"]));
        } else {
          btns.push(el("button", {
            type: "button", class: "btn xs",
            onclick: function (e) {
              e.stopPropagation();
              var defP = slotKey === "fx" ? comp.getPreset("ac-fx-levitate") : firstPreset;
              loadPresetIntoSlot(defP, slotKey);
            }
          }, ["+ Add"]));
        }

        return el("div", {
          class: "cmp-stack-row cmp-stack-interactive" + (active ? " is-active" : "") + (muted ? " is-muted" : ""),
          onclick: function () { state.activeSlot = slotKey; renderInspector(); }
        }, [
          el("span", { class: "cmp-stack-slot", text: label }),
          el("span", { class: "cmp-stack-name", text: presetObj ? presetObj.name : "Empty slot" }),
          el("div", { class: "cmp-stack-btns" }, btns)
        ]);
      }

      var stackSec = el("div", { class: "cmp-section" }, [
        el("div", { class: "cmp-sec-head" }, [
          el("span", { class: "cmp-sec-title", text: "Independent IN · FX · OUT Stack" }),
          el("span", { class: "cmp-dim", text: "Click a slot to edit" })
        ]),
        el("div", { class: "cmp-stack-list" }, [
          stackRow("in", "IN", state.stack.in, inP),
          stackRow("fx", "FX", state.stack.fx, fxP),
          stackRow("out", "OUT", state.stack.out, outP)
        ])
      ]);

      toolBody.appendChild(modeRow);
      toolBody.appendChild(applyRow);
      toolBody.appendChild(stackSec);

      /* Active Slot Deep Editor */
      var slotObj = currentSlotObj();
      if (!slotObj) {
        toolBody.appendChild(el("div", { class: "cmp-section cmp-dim", text: "Select a preset on the left or click + Add above to edit this slot." }));
        return;
      }

      var editorSec = el("div", { class: "cmp-section" }, [
        el("div", { class: "cmp-sec-head" }, [
          el("span", { class: "cmp-sec-title", text: "Editing " + state.activeSlot.toUpperCase() + " Motion Physics" }),
          el("button", {
            type: "button", class: "btn xs",
            onclick: function () {
              var origP = comp.getPreset(slotObj.presetId, customPresets) || firstPreset;
              state.stack[state.activeSlot] = comp.createSlotConfig(origP);
              renderInspector();
            }
          }, ["Reset"])
        ])
      ]);

      if (state.activeSlot === "fx") {
        editorSec.appendChild(sliderControl("Frequency", slotObj.frequency, 0.2, 12, 0.1, " Hz", function (v) { slotObj.frequency = v; }));
        editorSec.appendChild(sliderControl("Amplitude", slotObj.amplitude, 1, 60, 1, " px/°", function (v) { slotObj.amplitude = v; }));
        editorSec.appendChild(el("div", { class: "cmp-field" }, [
          el("span", { class: "cmp-label", text: "Posterize Frame Rate" }),
          el("div", { class: "cmp-dir-row" }, [0, 24, 15, 12].map(function (fpsVal) {
            return el("button", {
              type: "button", class: "btn xs" + (slotObj.posterizeFps === fpsVal ? " primary" : ""),
              onclick: function () { slotObj.posterizeFps = fpsVal; renderInspector(); }
            }, [fpsVal === 0 ? "60fps" : (fpsVal + "fps")]);
          }))
        ]));
      } else {
        /* Live Easing Curve Canvas + Mode Selector */
        slotCurveCanvas = el("canvas", {
          class: "cmp-curve-canvas",
          title: slotObj.easingMode === "bezier" ? "Drag cyan handles to sculpt custom cubic-bezier curve" : "Live slot motion response curve"
        });
        attachBezierDrag(slotCurveCanvas, slotObj);
        editorSec.appendChild(slotCurveCanvas);

        var easeSel = el("select", {
          class: "cmp-select", "aria-label": "Easing mode",
          onchange: function (e) { slotObj.easingMode = e.target.value; renderInspector(); }
        }, comp.EASING_MODES.map(function (em) {
          return el("option", { value: em.id, selected: slotObj.easingMode === em.id, text: em.label });
        }));
        editorSec.appendChild(el("div", { class: "cmp-two-col" }, [
          easeSel,
          el("select", {
            class: "cmp-select", "aria-label": "Posterize frame rate",
            onchange: function (e) { slotObj.posterizeFps = Number(e.target.value) || 0; renderInspector(); }
          }, [
            el("option", { value: "0", selected: !slotObj.posterizeFps, text: "60fps Smooth" }),
            el("option", { value: "24", selected: slotObj.posterizeFps === 24, text: "24fps Cinema" }),
            el("option", { value: "15", selected: slotObj.posterizeFps === 15, text: "15fps Tactile" }),
            el("option", { value: "12", selected: slotObj.posterizeFps === 12, text: "12fps Cutout" })
          ])
        ]));

        if (slotObj.easingMode === "bezier") {
          editorSec.appendChild(el("div", { class: "cmp-four-col" }, [
            numCell("X1", slotObj.bezier[0], 0, 1, 0.02, function (v) { slotObj.bezier[0] = v; }),
            numCell("Y1", slotObj.bezier[1], -0.6, 1.6, 0.05, function (v) { slotObj.bezier[1] = v; }),
            numCell("X2", slotObj.bezier[2], 0, 1, 0.02, function (v) { slotObj.bezier[2] = v; }),
            numCell("Y2", slotObj.bezier[3], -0.6, 1.6, 0.05, function (v) { slotObj.bezier[3] = v; })
          ]));
        }

        editorSec.appendChild(sliderControl("Duration", slotObj.duration, 0.15, 1.8, 0.05, "s", function (v) { slotObj.duration = v; updateMarkerBar(); }));
        editorSec.appendChild(sliderControl("Overshoot", slotObj.overshoot, 0, 55, 1, "%", function (v) { slotObj.overshoot = v; }));
        editorSec.appendChild(sliderControl("Anticipation Dip", slotObj.anticipation || 0, 0, 35, 1, "%", function (v) { slotObj.anticipation = v; }));

        /* Direction + Distance */
        var dirRow = el("div", { class: "cmp-dir-row" });
        comp.DIRECTIONS.forEach(function (d) {
          dirRow.appendChild(el("button", {
            type: "button", class: "btn xs" + (slotObj.direction === d.id ? " primary" : ""),
            onclick: function () { slotObj.direction = d.id; renderInspector(); }
          }, [d.label]));
        });
        editorSec.appendChild(el("div", { class: "cmp-field" }, [el("span", { class: "cmp-label", text: "Travel Direction" }), dirRow]));
        editorSec.appendChild(sliderControl("Distance", slotObj.distance, 0, 520, 10, "px", function (v) { slotObj.distance = v; }));

        /* Full 2D/3D Axis Transform Matrix */
        editorSec.appendChild(el("div", { class: "cmp-sec-title", text: "2D / 3D Transform Matrix" }));
        editorSec.appendChild(el("div", { class: "cmp-three-col" }, [
          numCell("Off X", slotObj.offsetX, -600, 600, 10, function (v) { slotObj.offsetX = v; }),
          numCell("Off Y", slotObj.offsetY, -600, 600, 10, function (v) { slotObj.offsetY = v; }),
          numCell("Z Depth", slotObj.offsetZ, -900, 900, 20, function (v) { slotObj.offsetZ = v; })
        ]));
        editorSec.appendChild(el("div", { class: "cmp-three-col" }, [
          numCell("Scale X%", slotObj.scaleX, 0, 250, 5, function (v) {
            slotObj.scaleX = v; slotObj.scaleFrom = v;
            if (slotObj.scaleLinked) { slotObj.scaleY = v; renderInspector(); }
          }),
          numCell("Scale Y%", slotObj.scaleY, 0, 250, 5, function (v) {
            slotObj.scaleY = v;
            if (slotObj.scaleLinked) { slotObj.scaleX = v; slotObj.scaleFrom = v; renderInspector(); }
          }),
          el("button", {
            type: "button", class: "btn xs cmp-link-btn" + (slotObj.scaleLinked ? " primary" : ""),
            title: "Link/Unlink X & Y scale for squash & stretch",
            onclick: function () { slotObj.scaleLinked = !slotObj.scaleLinked; renderInspector(); }
          }, [slotObj.scaleLinked ? "Linked" : "Free X/Y"])
        ]));
        editorSec.appendChild(el("div", { class: "cmp-three-col" }, [
          numCell("Rot Z°", slotObj.rotation, -180, 180, 2, function (v) { slotObj.rotation = v; }),
          numCell("3D Rot X°", slotObj.rotateX, -180, 180, 2, function (v) { slotObj.rotateX = v; }),
          numCell("3D Rot Y°", slotObj.rotateY, -180, 180, 2, function (v) { slotObj.rotateY = v; })
        ]));
        editorSec.appendChild(el("div", { class: "cmp-two-col" }, [
          numCell("Skew X°", slotObj.skewX || 0, -45, 45, 1, function (v) { slotObj.skewX = v; }),
          numCell("Blur px", slotObj.blur || 0, 0, 80, 2, function (v) { slotObj.blur = v; })
        ]));

        editorSec.appendChild(el("div", { class: "cmp-flags-row" }, [
          el("label", { class: "cmp-check" }, [
            el("input", { type: "checkbox", checked: slotObj.opacityFade, onchange: function (e) { slotObj.opacityFade = e.target.checked; } }),
            el("span", { text: "Opacity Fade" })
          ]),
          el("label", { class: "cmp-check" }, [
            el("input", { type: "checkbox", checked: slotObj.motionBlur, onchange: function (e) { slotObj.motionBlur = e.target.checked; } }),
            el("span", { text: "Motion Blur" })
          ]),
          el("label", { class: "cmp-check" }, [
            el("input", { type: "checkbox", checked: slotObj.includeSfx, onchange: function (e) { slotObj.includeSfx = e.target.checked; } }),
            el("span", { text: "Auto-Pair SFX" })
          ])
        ]));
      }

      /* Save Edited Rig as Custom Preset */
      var saveNameInput = el("input", {
        type: "text", class: "cmp-input", placeholder: "Name custom preset / recipe…",
        "aria-label": "Custom preset name"
      });
      editorSec.appendChild(el("div", { class: "cmp-save-row" }, [
        saveNameInput,
        el("button", {
          type: "button", class: "btn sm",
          onclick: function () { saveCustomRecipe(saveNameInput.value); saveNameInput.value = ""; }
        }, ["Save Preset"])
      ]));

      toolBody.appendChild(editorSec);
    }

    function renderCodeTool() {
      var payload = comp.buildStackPayload(state.stack, {
        engineMode: "marker-rig",
        customPresets: customPresets,
        expressionOverrides: state.expressionOverrides
      });
      var props = ["position", "scale", "rotation", "rotateX", "rotateY", "opacity", "blur"];
      var propSel = el("div", { class: "cmp-dir-row" }, props.map(function (pk) {
        var hasVal = !!payload.expressions[pk];
        var isOver = !!state.expressionOverrides[pk];
        return el("button", {
          type: "button",
          class: "btn xs" + (state.codeProp === pk ? " primary" : ""),
          onclick: function () { state.codeProp = pk; renderInspector(); }
        }, [pk + (isOver ? "*" : (hasVal ? "" : " (off)"))]);
      }));

      var codeVal = state.expressionOverrides[state.codeProp] || payload.expressions[state.codeProp] || "// No expression active on " + state.codeProp + " — edit here to add a custom override.\nvalue;";
      var editor = el("textarea", {
        class: "cmp-code-editor", rows: "12", spellcheck: "false",
        "aria-label": "After Effects expression code"
      });
      editor.value = codeVal;

      toolBody.appendChild(el("div", { class: "cmp-section" }, [
        el("div", { class: "cmp-sec-head" }, [
          el("span", { class: "cmp-sec-title", text: "Live AE Expression Inspector & Override" }),
          el("span", { class: "cmp-dim", text: "Strict ES3" })
        ]),
        propSel,
        editor,
        el("div", { class: "cmp-apply-bar" }, [
          el("button", {
            type: "button", class: "btn sm primary",
            onclick: function () {
              state.expressionOverrides[state.codeProp] = editor.value;
              MF.ui.toast("Saved expression override for " + state.codeProp, "good");
              applyFullStack();
            }
          }, ["Apply Override"]),
          el("button", {
            type: "button", class: "btn sm",
            onclick: function () {
              delete state.expressionOverrides[state.codeProp];
              MF.ui.toast("Restored generated expression", "good");
              renderInspector();
            }
          }, ["Reset"]),
          el("button", {
            type: "button", class: "btn sm",
            onclick: function () {
              if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(editor.value).then(function () { MF.ui.toast("Expression copied", "good"); });
              }
            }
          }, ["Copy"])
        ])
      ]));
    }

    function renderAnchorTool() {
      var grid = el("div", { class: "cmp-anchor-grid", role: "group", "aria-label": "9-point anchor alignment grid" });
      comp.ANCHOR_POINTS.forEach(function (pt) {
        var active = Math.abs(state.anchor[0] - pt.ax) < 0.01 && Math.abs(state.anchor[1] - pt.ay) < 0.01;
        grid.appendChild(el("button", {
          type: "button",
          class: "cmp-anchor-cell" + (active ? " is-active" : ""),
          title: pt.label, "aria-label": pt.label,
          onclick: function () {
            state.anchor = [pt.ax, pt.ay];
            MF.host.call("mfMoveAnchorPoint", { ax: pt.ax, ay: pt.ay, centerInComp: state.centerInComp }).then(function (res) {
              MF.ui.toast("Anchor moved to " + pt.label + " on " + (res.moved || 1) + " layer(s)", "good");
              ctx.refresh();
            }).catch(function (err) { MF.ui.toast(err.message || "Select a layer first", "bad"); });
            renderInspector();
          }
        }, [el("span", { class: "cmp-anchor-dot" })]));
      });

      toolBody.appendChild(el("div", { class: "cmp-section" }, [
        el("div", { class: "cmp-sec-title", text: "Anchor Point Mover (Zero Visual Shift)" }),
        el("div", { class: "cmp-dim", text: "Repositions the layer pivot via sourceRectAtTime without shifting its screen position." }),
        grid,
        el("label", { class: "cmp-check" }, [
          el("input", { type: "checkbox", checked: state.centerInComp, onchange: function (e) { state.centerInComp = e.target.checked; } }),
          el("span", { text: "Also center layer in composition" })
        ]),
        el("button", {
          type: "button", class: "btn sm primary",
          onclick: function () {
            state.anchor = [0.5, 0.5];
            MF.host.call("mfMoveAnchorPoint", { ax: 0.5, ay: 0.5, centerInComp: true }).then(function () {
              MF.ui.toast("Centered anchor point and layer in comp", "good");
              ctx.refresh(); renderInspector();
            }).catch(function (err) { MF.ui.toast(err.message, "bad"); });
          }
        }, ["Center Anchor + Layer in Comp"])
      ]));
    }

    function renderShifterTool() {
      var sel = ctx.selection();
      var layerCount = Math.max(4, (sel && sel.layers ? sel.layers.length : 0));
      var fps = (sel && sel.comp && sel.comp.fps) || 30;
      var plan = comp.computeLayerShift(layerCount, {
        stepFrames: state.shiftStepFrames, fps: fps, baseTime: 0, order: state.shiftOrder
      });

      var orderBtns = el("div", { class: "cmp-dir-row" });
      ["forward", "reverse", "center", "random"].forEach(function (ord) {
        orderBtns.appendChild(el("button", {
          type: "button", class: "btn xs" + (state.shiftOrder === ord ? " primary" : ""),
          onclick: function () { state.shiftOrder = ord; renderInspector(); }
        }, [ord.charAt(0).toUpperCase() + ord.slice(1)]));
      });

      var waterfall = el("div", { class: "cmp-waterfall" });
      var maxStart = Math.max(0.1, plan.totalSpan + 0.35);
      for (var i = 0; i < Math.min(8, layerCount); i++) {
        var leftPct = Math.round((plan.startTimes[i] / maxStart) * 65);
        waterfall.appendChild(el("div", { class: "cmp-wf-row" }, [
          el("span", { class: "cmp-mono cmp-wf-idx", text: "L" + (i + 1) }),
          el("div", { class: "cmp-wf-track" }, [
            el("div", { class: "cmp-wf-bar", style: "margin-left:" + leftPct + "%;width:32%;" })
          ]),
          el("span", { class: "cmp-mono cmp-dim", text: "+" + plan.startTimes[i].toFixed(2) + "s" })
        ]));
      }

      toolBody.appendChild(el("div", { class: "cmp-section" }, [
        el("div", { class: "cmp-sec-title", text: "Transition Shifter (Batch Stagger)" }),
        sliderControl("Stagger Step", state.shiftStepFrames, 1, 24, 1, " frames", function (v) { state.shiftStepFrames = v; renderInspector(); }),
        el("div", { class: "cmp-field" }, [el("span", { class: "cmp-label", text: "Cascade Order" }), orderBtns]),
        el("label", { class: "cmp-check" }, [
          el("input", { type: "checkbox", checked: state.shiftAlignPlayhead, onchange: function (e) { state.shiftAlignPlayhead = e.target.checked; } }),
          el("span", { text: "Align first layer to current playhead" })
        ]),
        waterfall,
        el("button", {
          type: "button", class: "btn sm primary",
          onclick: function () {
            var liveSel = ctx.selection();
            var n = Math.max(1, (liveSel && liveSel.layers ? liveSel.layers.length : 1));
            var livePlan = comp.computeLayerShift(n, {
              stepFrames: state.shiftStepFrames, fps: (liveSel && liveSel.comp && liveSel.comp.fps) || 30, baseTime: 0, order: state.shiftOrder
            });
            MF.host.call("mfShiftLayers", { startTimes: livePlan.startTimes, alignPlayhead: state.shiftAlignPlayhead }).then(function (res) {
              MF.ui.toast("Staggered " + (res.shifted || n) + " layer(s) by " + state.shiftStepFrames + "f (" + state.shiftOrder + ")", "good");
              ctx.refresh();
            }).catch(function (err) { MF.ui.toast(err.message, "bad"); });
          }
        }, ["Shift Selected Layers (" + plan.totalSpan.toFixed(2) + "s span)"])
      ]));
    }

    function renderWingmanTool() {
      var wm = comp.wingmanToCurve(state.wingmanIntensity, state.wingmanBias);
      wingmanCanvas = el("canvas", { class: "cmp-wingman-canvas" });

      var presetRow = el("div", { class: "cmp-dir-row" });
      comp.WINGMAN_PRESETS.forEach(function (wp) {
        presetRow.appendChild(el("button", {
          type: "button", class: "btn xs",
          onclick: function () {
            state.wingmanIntensity = Math.round((wp.inInf + wp.outInf) / 2);
            state.wingmanBias = Math.round(((wp.inInf - wp.outInf) / Math.max(1, wp.inInf + wp.outInf)) * 100);
            renderInspector();
          }
        }, [wp.label]));
      });

      toolBody.appendChild(el("div", { class: "cmp-section" }, [
        el("div", { class: "cmp-sec-head" }, [
          el("span", { class: "cmp-sec-title", text: "Keyframe Wingman" }),
          el("span", { class: "cmp-mono cmp-dim", text: "Out " + wm.outInfluence + "% · In " + wm.inInfluence + "%" })
        ]),
        wingmanCanvas,
        presetRow,
        sliderControl("Ease Intensity", state.wingmanIntensity, 1, 99, 1, "%", function (v) { state.wingmanIntensity = v; renderInspector(); }),
        sliderControl("Weight Bias (Out ↔ In)", state.wingmanBias, -50, 50, 1, "%", function (v) { state.wingmanBias = v; renderInspector(); }),
        el("button", {
          type: "button", class: "btn sm primary",
          onclick: function () {
            var sel = ctx.selection();
            if (!sel || !sel.props || !sel.props.length) {
              MF.ui.toast("Select 2+ keyframes in After Effects to apply Wingman ease", "bad");
              return;
            }
            var curveData = comp.wingmanToCurve(state.wingmanIntensity, state.wingmanBias);
            var targets = [];
            sel.props.forEach(function (pr) {
              if (!pr.keys || pr.keys.length < 2) { return; }
              var ks = [];
              for (var k = 0; k < pr.keys.length; k++) {
                var eArrIn = [], eArrOut = [];
                for (var d = 0; d < (pr.easeDims || 1); d++) {
                  eArrIn.push({ speed: 0, influence: curveData.inInfluence });
                  eArrOut.push({ speed: 0, influence: curveData.outInfluence });
                }
                ks.push({ index: pr.keys[k].index, inEase: k > 0 ? eArrIn : null, outEase: k < pr.keys.length - 1 ? eArrOut : null });
              }
              targets.push({ layerIndex: pr.layerIndex, path: pr.path, keys: ks });
            });
            if (!targets.length) { MF.ui.toast("Select properties with at least 2 keyframes", "bad"); return; }
            MF.host.call("mfApplyEase", { targets: targets }).then(function (res) {
              MF.ui.toast("Wingman eased " + (res.changed || 0) + " keyframe(s)", "good");
              ctx.refresh();
            }).catch(function (err) { MF.ui.toast(err.message, "bad"); });
          }
        }, ["Apply Ease to Selected Keyframes"])
      ]));
    }

    function renderInspector() {
      toolBody.textContent = "";
      slotCurveCanvas = null;
      wingmanCanvas = null;
      if (state.toolTab === "rig") { renderRigTool(); }
      else if (state.toolTab === "code") { renderCodeTool(); }
      else if (state.toolTab === "anchor") { renderAnchorTool(); }
      else if (state.toolTab === "shifter") { renderShifterTool(); }
      else { renderWingmanTool(); }
      updateMarkerBar();
    }

    function updateMarkerBar() {
      var tot = Math.max(1.4, state.totalDuration);
      var dIn = state.stack.in && state.stack.in.enabled !== false ? state.stack.in.duration : 0;
      var dOut = state.stack.out && state.stack.out.enabled !== false ? state.stack.out.duration : 0;
      var inPct = Math.min(46, (dIn / tot) * 100);
      var outPct = Math.min(46, (dOut / tot) * 100);
      if (markerFillIn) {
        markerFillIn.style.width = inPct.toFixed(1) + "%";
        markerFillIn.style.opacity = dIn > 0 ? "1" : "0.18";
      }
      if (markerFillOut) {
        markerFillOut.style.width = outPct.toFixed(1) + "%";
        markerFillOut.style.opacity = dOut > 0 ? "1" : "0.18";
      }
      if (playheadEl) { playheadEl.style.left = ((state.time / tot) * 100).toFixed(2) + "%"; }
      if (timeReadoutEl) { timeReadoutEl.textContent = state.time.toFixed(2) + "s / " + tot.toFixed(2) + "s · IN " + dIn.toFixed(2) + "s · OUT " + dOut.toFixed(2) + "s"; }
    }

    function tick(ts) {
      if (!lastTs) { lastTs = ts; }
      var dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      if (state.playing) {
        state.time = (state.time + dt) % state.totalDuration;
        updateMarkerBar();
      }

      var sel = ctx.selection();
      var activeLayerName = (sel && sel.layers && sel.layers[0]) ? sel.layers[0].name : state.stage.headline;
      var p = comp.getPreset(state.selectedId, customPresets) || firstPreset;

      preview.renderStage(stageCanvas, {
        previewPreset: p,
        stack: state.stack,
        stage: state.stage,
        customPresets: customPresets,
        totalDuration: state.totalDuration,
        time: state.time,
        transparent: state.transparent,
        anchor: state.anchor,
        layerName: activeLayerName
      });

      if (slotCurveCanvas && state.toolTab === "rig" && currentSlotObj() && state.activeSlot !== "fx") {
        preview.renderSlotCurve(slotCurveCanvas, currentSlotObj(), (ts / 1250) % 1);
      }

      if (state.hoveredId && cardCanvases[state.hoveredId]) {
        var hc = cardCanvases[state.hoveredId];
        preview.renderThumbnail(hc.canvas, hc.preset, (ts - hoveredStartTs) / 1000);
      }
      if (state.selectedId && state.selectedId !== state.hoveredId && cardCanvases[state.selectedId]) {
        var sc = cardCanvases[state.selectedId];
        preview.renderThumbnail(sc.canvas, sc.preset, ts / 1000);
      }

      if (wingmanCanvas && state.toolTab === "wingman") {
        var wm = comp.wingmanToCurve(state.wingmanIntensity, state.wingmanBias);
        preview.renderWingmanCurve(wingmanCanvas, wm.curve, (ts / 1400) % 1);
      }

      rafId = window.requestAnimationFrame(tick);
    }

    renderCategories();
    renderToolTabs();
    renderGrid();
    renderInspector();
    rafId = window.requestAnimationFrame(tick);

    return {
      onSelection: function () { if (state.toolTab === "shifter") { renderInspector(); } },
      apply: function () { applyFullStack(); },
      redraw: function () { renderInspector(); },
      unmount: function () { if (rafId) { window.cancelAnimationFrame(rafId); } }
    };
  }

  MF.modules = MF.modules || [];
  MF.modules.push({ id: "composer", label: "Composer", mount: mount });
})(window.MF);
