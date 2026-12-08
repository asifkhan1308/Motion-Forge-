/*
 * MotionForge studio: Expression Library.
 * Browse, preview, tune, create, store and one-click apply custom After Effects
 * animation curves and easing expressions (overshoot, elastic snaps, cubic-bezier,
 * bounce, loops & custom user expressions) to any selected layer or property.
 */
(function (MF) {
  "use strict";

  var el = MF.ui.el;
  var E = MF.expressions;

  var STORAGE_CUSTOM = "motionforge.expressions.custom.v1";
  var STORAGE_FAVS = "motionforge.expressions.favs.v1";
  var STORAGE_PREFS = "motionforge.expressions.prefs.v1";

  var CURVE_KINDS = [
    { id: "overshoot", label: "Overshoot" },
    { id: "elastic", label: "Elastic Snap" },
    { id: "backOut", label: "Back-Out Overshoot" },
    { id: "backInOut", label: "Anticipation Pullback" },
    { id: "expoOut", label: "Expo Out" },
    { id: "bezier", label: "Cubic-Bezier" },
    { id: "quartInOut", label: "Quartic Whip" },
    { id: "stepped", label: "Stepped Snap" },
    { id: "bounceOut", label: "Floor Bounce" },
    { id: "sineFloat", label: "Hover Float" },
    { id: "wiggle", label: "Organic Drift" },
    { id: "pingPong", label: "Ping-Pong Loop" }
  ];

  function loadJson(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      if (!raw) { return fallback; }
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function saveJson(key, val) {
    try { window.localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* storage unavailable */ }
  }

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function categoryLabel(id) {
    for (var i = 0; i < E.CATEGORIES.length; i++) {
      if (E.CATEGORIES[i].id === id) { return E.CATEGORIES[i].label; }
    }
    return "Custom";
  }

  function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      var ok = document.execCommand("copy");
      ta.remove();
      return !!ok;
    } catch (e) {
      return false;
    }
  }

  /* Draws a crisp static curve preview thumbnail inside a card canvas. */
  function drawThumbnail(canvas, item, paramVals) {
    var dpr = window.devicePixelRatio || 1;
    var w = canvas.clientWidth || 168;
    var h = 44;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    var c = canvas.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);

    var bg = MF.ui.css("--bg") || "#18181b";
    var line = MF.ui.css("--line") || "rgba(255,255,255,0.1)";
    var accent = MF.ui.css("--accent") || "#e3a857";

    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);

    var padX = 10, padTop = 10, padBot = 9;
    var plotW = w - padX * 2;
    var plotH = h - padTop - padBot;

    /* Normalized vertical range [-0.25 .. 1.35] gives headroom for overshoot & pullback */
    function mapY(v) {
      var clamped = Math.max(-0.35, Math.min(1.45, v));
      var norm = (clamped - (-0.25)) / (1.35 - (-0.25));
      return padTop + plotH * (1 - norm);
    }

    var y0 = mapY(0);
    var y1 = mapY(1);

    c.strokeStyle = line;
    c.lineWidth = 1;
    c.setLineDash([2, 3]);
    c.beginPath();
    c.moveTo(padX, y0); c.lineTo(w - padX, y0);
    c.moveTo(padX, y1); c.lineTo(w - padX, y1);
    c.stroke();
    c.setLineDash([]);

    /* Curve path */
    c.strokeStyle = accent;
    c.lineWidth = 1.75;
    c.lineJoin = "round";
    c.lineCap = "round";
    c.beginPath();
    var steps = 64;
    for (var i = 0; i <= steps; i++) {
      var u = i / steps;
      var val = E.evaluateCurve(item, u, paramVals);
      var px = padX + u * plotW;
      var py = mapY(val);
      if (i === 0) { c.moveTo(px, py); } else { c.lineTo(px, py); }
    }
    c.stroke();

    /* Endpoints */
    c.fillStyle = accent;
    c.beginPath(); c.arc(padX, mapY(E.evaluateCurve(item, 0, paramVals)), 2, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(w - padX, mapY(E.evaluateCurve(item, 1, paramVals)), 2, 0, Math.PI * 2); c.fill();
  }

  function mount(root, ctx) {
    var customList = loadJson(STORAGE_CUSTOM, []);
    if (!Array.isArray(customList)) { customList = []; }
    var favList = loadJson(STORAGE_FAVS, ["expr-inertial-overshoot", "expr-elastic-snap", "expr-cubic-bezier-custom"]);
    if (!Array.isArray(favList)) { favList = []; }
    var prefs = Object.assign(
      { targetProp: "auto", attachSliders: false, replaceExpressions: true, duration: 1.0 },
      loadJson(STORAGE_PREFS, {})
    );

    var activeCategory = "all";
    var searchQuery = "";
    var selectedId = E.BUILT_IN[0].id;
    var paramState = {};
    var selection = ctx.selection();
    var playing = true;
    var playStart = performance.now();
    var playU = 0;
    var rafId = null;
    var showCompiledForCustom = false;
    var dragHandle = null; /* null | 1 | 2 for interactive cubic-bezier handle drag */
    var bezierGeom = null;

    function allItems() {
      return E.BUILT_IN.concat(customList);
    }

    function findItem(id) {
      var list = allItems();
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === id) { return list[i]; }
      }
      return list[0] || null;
    }

    function isFav(id) { return favList.indexOf(id) >= 0; }

    function toggleFav(id) {
      var idx = favList.indexOf(id);
      if (idx >= 0) { favList.splice(idx, 1); } else { favList.push(id); }
      saveJson(STORAGE_FAVS, favList);
      renderCats();
      renderCards();
      renderInspectorHeader();
    }

    function getParams(item) {
      if (!item) { return {}; }
      if (!paramState[item.id]) {
        paramState[item.id] = E.defaultParamsFor(item);
      }
      return paramState[item.id];
    }

    function resetParams(item) {
      if (!item) { return; }
      paramState[item.id] = E.defaultParamsFor(item);
      renderParams();
      renderCodeSection();
      renderCards();
    }

    function filteredItems() {
      var q = searchQuery.trim().toLowerCase();
      return allItems().filter(function (item) {
        if (activeCategory === "favorites" && !isFav(item.id)) { return false; }
        if (activeCategory === "custom" && item.builtIn) { return false; }
        if (activeCategory !== "all" && activeCategory !== "favorites" && activeCategory !== "custom" && item.category !== activeCategory) {
          return false;
        }
        if (q) {
          var hay = (item.name + " " + item.description + " " + item.category + " " + item.curveKind + " " + item.code).toLowerCase();
          if (hay.indexOf(q) < 0) { return false; }
        }
        return true;
      });
    }

    function countForCategory(catId) {
      var list = allItems();
      if (catId === "all") { return list.length; }
      if (catId === "favorites") { return list.filter(function (x) { return isFav(x.id); }).length; }
      if (catId === "custom") { return customList.length; }
      return list.filter(function (x) { return x.category === catId; }).length;
    }

    /* One-click Apply to Selected Layer / Properties */
    function applyItem(item) {
      item = item || findItem(selectedId);
      if (!item) { return; }
      var compiled = E.compileExpression(item, getParams(item), { attachSliders: !!prefs.attachSliders });
      MF.host.call("mfApplyExpression", {
        name: item.name,
        expression: compiled.expression,
        sliders: compiled.sliders,
        targetProp: prefs.targetProp || "auto",
        replaceExpressions: !!prefs.replaceExpressions
      }).then(function (res) {
        var count = (res && res.applied) || 0;
        var verb = "Applied " + item.name + " to";
        var msg = count > 0
          ? MF.ui.report(verb, count, "property", "properties", res.skipped)
          : MF.ui.report("Applied to", 0, "property", "properties", res.skipped);
        if (count > 0 && compiled.sliders.length) {
          msg += " Linked " + compiled.sliders.length + " slider" + (compiled.sliders.length === 1 ? "" : "s") + ".";
        }
        MF.ui.toast(msg, count > 0 ? "good" : "bad");
        ctx.refresh();
      }).catch(function (err) {
        MF.ui.toast(err.message || "Could not apply expression.", "bad");
      });
    }

    function removeFromSelected() {
      MF.host.call("mfRemoveExpression", { targetProp: prefs.targetProp || "auto" }).then(function (res) {
        var count = (res && res.removed) || 0;
        MF.ui.toast(count > 0 ? MF.ui.report("Removed expressions from", count, "property", "properties", res.skipped) : "No expressions to remove on selection.", count > 0 ? "good" : "");
        ctx.refresh();
      }).catch(function (err) {
        MF.ui.toast(err.message || "Could not remove expression.", "bad");
      });
    }

    function createBlankCustom() {
      var item = E.createCustom({
        name: "My Custom Overshoot",
        category: "custom",
        curveKind: "overshoot",
        description: "Custom tunable overshoot curve applied to selected keyframes.",
        params: [
          { key: "amp", label: "Amplitude", min: 0.01, max: 0.25, step: 0.01, default: 0.08 },
          { key: "freq", label: "Frequency", min: 0.5, max: 6, step: 0.1, default: 2.6 },
          { key: "decay", label: "Decay", min: 1, max: 12, step: 0.2, default: 4.8 }
        ],
        code: E.BUILT_IN[0].code
      });
      customList.unshift(item);
      saveJson(STORAGE_CUSTOM, customList);
      selectedId = item.id;
      showCompiledForCustom = false;
      activeCategory = "custom";
      renderCats();
      renderCards();
      renderInspector();
      MF.ui.toast("Created new custom expression. Edit code or sliders and click Save.", "good");
    }

    function forkAsCustom(sourceItem) {
      if (!sourceItem) { return; }
      var currentVals = getParams(sourceItem);
      var clonedParams = clone(sourceItem.params || []).map(function (p) {
        if (currentVals[p.key] != null) { p.default = currentVals[p.key]; }
        return p;
      });
      var copy = E.createCustom({
        name: (sourceItem.name + " Custom").slice(0, 60),
        category: sourceItem.category === "custom" ? "custom" : sourceItem.category,
        curveKind: sourceItem.curveKind || "bezier",
        description: sourceItem.description,
        params: clonedParams,
        code: sourceItem.code
      });
      customList.unshift(copy);
      saveJson(STORAGE_CUSTOM, customList);
      selectedId = copy.id;
      showCompiledForCustom = false;
      renderCats();
      renderCards();
      renderInspector();
      MF.ui.toast("Saved \"" + copy.name + "\" to your Custom library.", "good");
    }

    function deleteCustom(id) {
      var idx = -1;
      for (var i = 0; i < customList.length; i++) {
        if (customList[i].id === id) { idx = i; break; }
      }
      if (idx < 0) { return; }
      var removed = customList.splice(idx, 1)[0];
      saveJson(STORAGE_CUSTOM, customList);
      delete paramState[id];
      if (selectedId === id) {
        selectedId = (customList[0] && customList[0].id) || E.BUILT_IN[0].id;
      }
      renderCats();
      renderCards();
      renderInspector();
      MF.ui.toast("Deleted \"" + removed.name + "\".");
    }

    function doExport() {
      var list = customList.length ? customList : allItems();
      var text = E.exportPack(list);
      MF.host.fs.saveDialog({
        title: "Export Expression Library",
        suggestedName: customList.length ? "motionforge-custom-expressions.json" : "motionforge-expressions-pack.json",
        text: text
      }).then(function (r) {
        if (r && r.saved) {
          MF.ui.toast("Exported " + list.length + " expression" + (list.length === 1 ? "" : "s") + ".", "good");
        }
      });
    }

    function doImport() {
      MF.host.fs.openDialog({
        title: "Import Expression Pack (.json)",
        extensions: ["json"]
      }).then(function (picked) {
        if (!picked || !picked.text) { return; }
        var res = E.importPack(picked.text);
        if (!res.expressions.length) {
          var reason = (res.rejected[0] && res.rejected[0].errors.join(", ")) || "No valid expressions found.";
          MF.ui.toast("Import failed: " + reason, "bad");
          return;
        }
        var existingIds = {};
        allItems().forEach(function (x) { existingIds[x.id] = true; });
        var added = 0;
        res.expressions.forEach(function (expr) {
          if (existingIds[expr.id]) {
            expr.id = expr.id.slice(0, 48) + "-" + Date.now().toString(36).slice(-4);
          }
          existingIds[expr.id] = true;
          customList.unshift(expr);
          added++;
        });
        saveJson(STORAGE_CUSTOM, customList);
        selectedId = customList[0].id;
        activeCategory = "custom";
        renderCats();
        renderCards();
        renderInspector();
        MF.ui.toast("Imported " + added + " custom expression" + (added === 1 ? "" : "s") + ".", "good");
      });
    }

    /* ---- Build DOM Skeleton ---- */
    var searchInput = el("input", {
      type: "search",
      class: "saas-search expr-search",
      placeholder: "Search overshoot, elastic, bezier, bounce…",
      "aria-label": "Search expressions",
      oninput: function () {
        searchQuery = searchInput.value;
        renderCards();
      }
    });

    var toolbar = el("div", { class: "expr-toolbar" }, [
      searchInput,
      el("div", { class: "expr-toolbar-btns" }, [
        el("button", { type: "button", class: "btn primary expr-btn-sm", text: "+ New", onclick: createBlankCustom }),
        el("button", { type: "button", class: "btn expr-btn-sm", text: "Import", onclick: doImport }),
        el("button", { type: "button", class: "btn expr-btn-sm", text: "Export", onclick: doExport })
      ])
    ]);

    var catsBar = el("div", { class: "expr-cats", role: "tablist", "aria-label": "Expression categories" });
    var resultMeta = el("div", { class: "saas-result-meta expr-result-meta" });
    var grid = el("div", { class: "expr-grid" });

    var leftPane = el("section", { class: "expr-pane-library", "aria-label": "Expression catalog" }, [
      toolbar,
      catsBar,
      resultMeta,
      grid
    ]);

    /* Right studio pane containers */
    var inspHeader = el("div", { class: "expr-insp-head" });
    var stageCanvas = el("canvas", { class: "expr-stage-canvas", "aria-label": "Live expression curve and motion preview" });
    var playBtn = el("button", { type: "button", class: "btn expr-btn-xs", text: "Pause" });
    var replayBtn = el("button", { type: "button", class: "btn expr-btn-xs", text: "Replay" });
    var durSelect = el("select", { class: "saas-select expr-dur-select", "aria-label": "Preview cycle duration" }, [
      el("option", { value: "0.6", text: "0.6s" }),
      el("option", { value: "1", text: "1.0s" }),
      el("option", { value: "1.5", text: "1.5s" }),
      el("option", { value: "2.2", text: "2.2s" })
    ]);
    durSelect.value = String(prefs.duration || 1);
    durSelect.addEventListener("change", function () {
      prefs.duration = parseFloat(durSelect.value) || 1;
      saveJson(STORAGE_PREFS, prefs);
      playStart = performance.now();
    });
    var readoutEl = el("span", { class: "expr-readout", text: "t 0.00 · y 0.00" });

    playBtn.addEventListener("click", function () {
      playing = !playing;
      playBtn.textContent = playing ? "Pause" : "Play";
      if (playing) { playStart = performance.now() - playU * (prefs.duration * 1000); }
    });
    replayBtn.addEventListener("click", function () {
      playing = true;
      playBtn.textContent = "Pause";
      playU = 0;
      playStart = performance.now();
    });

    var stageHint = el("div", { class: "expr-stage-hint" });
    var stageCard = el("div", { class: "expr-stage-card" }, [
      el("div", { class: "expr-stage-top" }, [
        el("span", { class: "expr-section-title", text: "Live Curve & Motion Preview" }),
        stageHint
      ]),
      stageCanvas,
      el("div", { class: "expr-transport" }, [
        playBtn,
        replayBtn,
        durSelect,
        readoutEl
      ])
    ]);

    /* One-Click Apply controls */
    var targetSelect = el("select", { class: "saas-select", "aria-label": "Target property" },
      E.TARGET_PROPS.map(function (tp) { return el("option", { value: tp.id, text: tp.label }); })
    );
    targetSelect.value = prefs.targetProp || "auto";
    targetSelect.addEventListener("change", function () {
      prefs.targetProp = targetSelect.value;
      saveJson(STORAGE_PREFS, prefs);
    });

    var slidersChk = el("input", { type: "checkbox" });
    slidersChk.checked = !!prefs.attachSliders;
    slidersChk.addEventListener("change", function () {
      prefs.attachSliders = slidersChk.checked;
      saveJson(STORAGE_PREFS, prefs);
      renderCodeSection();
    });

    var replaceChk = el("input", { type: "checkbox" });
    replaceChk.checked = !!prefs.replaceExpressions;
    replaceChk.addEventListener("change", function () {
      prefs.replaceExpressions = replaceChk.checked;
      saveJson(STORAGE_PREFS, prefs);
    });

    var applyBtn = el("button", {
      type: "button",
      class: "btn primary expr-apply-primary",
      text: "Apply to Selected Layer",
      onclick: function () { applyItem(); }
    });
    var removeBtn = el("button", {
      type: "button",
      class: "btn",
      text: "Remove",
      title: "Remove expression from target property",
      onclick: removeFromSelected
    });
    var copyBtn = el("button", {
      type: "button",
      class: "btn",
      text: "Copy",
      title: "Copy compiled After Effects expression",
      onclick: function () {
        var item = findItem(selectedId);
        if (!item) { return; }
        var c = E.compileExpression(item, getParams(item), { attachSliders: !!prefs.attachSliders });
        copyToClipboard(c.expression).then(function (ok) {
          MF.ui.toast(ok ? "Copied \"" + item.name + "\" expression to clipboard." : "Could not copy to clipboard.", ok ? "good" : "bad");
        });
      }
    });

    var selStatusEl = el("div", { class: "expr-sel-status" });

    var applyCard = el("div", { class: "expr-apply-card" }, [
      el("div", { class: "saas-field-row" }, [
        el("span", { class: "saas-field-lbl", text: "Target" }),
        targetSelect
      ]),
      el("div", { class: "expr-check-row" }, [
        el("label", { class: "saas-check-inline" }, [slidersChk, "Attach AE Slider Controls"]),
        el("label", { class: "saas-check-inline" }, [replaceChk, "Replace existing"])
      ]),
      el("div", { class: "expr-apply-actions" }, [applyBtn, removeBtn, copyBtn]),
      selStatusEl
    ]);

    var paramsSection = el("div", { class: "expr-section" });
    var codeSection = el("div", { class: "expr-section" });

    var rightPane = el("aside", { class: "expr-pane-studio", "aria-label": "Expression inspector and editor" }, [
      inspHeader,
      stageCard,
      applyCard,
      paramsSection,
      codeSection
    ]);

    var workspace = el("div", { class: "expr-workspace" }, [leftPane, rightPane]);
    root.appendChild(workspace);

    /* ---- Interactive Cubic-Bezier Handle Dragging on Stage Canvas ---- */
    stageCanvas.addEventListener("pointerdown", function (e) {
      var item = findItem(selectedId);
      if (!item || item.curveKind !== "bezier" || !bezierGeom) { return; }
      var p = getParams(item);
      if (p.x1 == null || p.y1 == null || p.x2 == null || p.y2 == null) { return; }
      var rect = stageCanvas.getBoundingClientRect();
      var mx = e.clientX - rect.left;
      var my = e.clientY - rect.top;
      var h1x = bezierGeom.x(p.x1), h1y = bezierGeom.y(p.y1);
      var h2x = bezierGeom.x(p.x2), h2y = bezierGeom.y(p.y2);
      var d1 = Math.hypot(mx - h1x, my - h1y);
      var d2 = Math.hypot(mx - h2x, my - h2y);
      if (d1 < 16 || d2 < 16) {
        dragHandle = d1 <= d2 ? 1 : 2;
        stageCanvas.setPointerCapture(e.pointerId);
      }
    });

    stageCanvas.addEventListener("pointermove", function (e) {
      if (!dragHandle || !bezierGeom) { return; }
      var item = findItem(selectedId);
      if (!item) { return; }
      var p = getParams(item);
      var rect = stageCanvas.getBoundingClientRect();
      var mx = e.clientX - rect.left;
      var my = e.clientY - rect.top;
      var nx = Math.max(0, Math.min(1, bezierGeom.invX(mx)));
      var ny = Math.max(-0.5, Math.min(1.6, bezierGeom.invY(my)));
      nx = Math.round(nx * 50) / 50;
      ny = Math.round(ny * 50) / 50;
      if (dragHandle === 1) { p.x1 = nx; p.y1 = ny; }
      else { p.x2 = nx; p.y2 = ny; }
      renderParams();
      renderCodeSection();
      drawStage(playU);
    });

    function endDrag() {
      if (dragHandle) {
        dragHandle = null;
        renderCards();
      }
    }
    stageCanvas.addEventListener("pointerup", endDrag);
    stageCanvas.addEventListener("pointercancel", endDrag);

    /* ---- Rendering Functions ---- */
    function renderCats() {
      catsBar.textContent = "";
      var defs = [
        { id: "all", label: "All" },
        { id: "favorites", label: "Favorites" },
        { id: "custom", label: "Custom" }
      ];
      E.CATEGORIES.forEach(function (c) {
        if (c.id !== "custom") { defs.push(c); }
      });
      defs.forEach(function (c) {
        var count = countForCategory(c.id);
        var btn = el("button", {
          type: "button",
          class: "expr-cat-btn",
          role: "tab",
          "aria-selected": String(activeCategory === c.id),
          onclick: function () {
            activeCategory = c.id;
            renderCats();
            renderCards();
          }
        }, [c.label + " ", el("span", { class: "expr-cat-count", text: String(count) })]);
        catsBar.appendChild(btn);
      });
    }

    function renderCards() {
      var list = filteredItems();
      resultMeta.textContent = list.length + " expression" + (list.length === 1 ? "" : "s") +
        " · Click Apply on any card or inspect & edit on the right";
      grid.textContent = "";

      if (!list.length) {
        var emptyTitle = activeCategory === "custom" && !searchQuery
          ? "No custom expressions saved yet"
          : "No expressions match this filter";
        var emptySub = activeCategory === "custom" && !searchQuery
          ? "Create a new custom curve or fork any built-in expression."
          : "Try clearing the search query or switching categories.";
        grid.appendChild(el("div", { class: "saas-empty" }, [
          el("div", { class: "saas-empty-title", text: emptyTitle }),
          el("div", { class: "saas-empty-sub", text: emptySub }),
          activeCategory === "custom" && !searchQuery
            ? el("button", { type: "button", class: "btn primary", text: "+ Create Custom Expression", onclick: createBlankCustom })
            : el("button", {
              type: "button",
              class: "btn",
              text: "Reset Filters",
              onclick: function () {
                activeCategory = "all";
                searchQuery = "";
                searchInput.value = "";
                renderCats();
                renderCards();
              }
            })
        ]));
        return;
      }

      var thumbJobs = [];
      list.forEach(function (item) {
        var active = item.id === selectedId;
        var fav = isFav(item.id);
        var canvas = el("canvas", { class: "expr-card-canvas", "aria-hidden": "true" });
        var paramCount = (item.params && item.params.length) || 0;
        var metaBits = [];
        if (!item.builtIn) { metaBits.push("Custom"); }
        metaBits.push(categoryLabel(item.category));
        metaBits.push(paramCount ? (paramCount + " param" + (paramCount === 1 ? "" : "s")) : "Code");

        var favBtn = el("button", {
          type: "button",
          class: "saas-icon-btn" + (fav ? " fav" : ""),
          title: fav ? "Remove from Favorites" : "Add to Favorites",
          "aria-label": fav ? "Unfavorite " + item.name : "Favorite " + item.name,
          text: fav ? "★" : "☆",
          onclick: function (ev) {
            ev.stopPropagation();
            toggleFav(item.id);
          }
        });

        var quickApplyBtn = el("button", {
          type: "button",
          class: "saas-add-btn",
          text: "Apply",
          title: "One-click apply " + item.name + " to selected layer",
          onclick: function (ev) {
            ev.stopPropagation();
            selectedId = item.id;
            renderCards();
            renderInspector();
            applyItem(item);
          }
        });

        var card = el("div", {
          class: "expr-card" + (active ? " selected" : ""),
          tabindex: "0",
          role: "button",
          "aria-pressed": String(active),
          onclick: function () {
            if (selectedId === item.id) { return; }
            selectedId = item.id;
            showCompiledForCustom = false;
            playStart = performance.now();
            renderCards();
            renderInspector();
          },
          onkeydown: function (ev) {
            if (ev.key === "Enter" || ev.key === " ") {
              ev.preventDefault();
              card.click();
            }
          }
        }, [
          el("div", { class: "expr-card-thumb" }, [canvas]),
          el("div", { class: "expr-card-body" }, [
            el("div", { class: "expr-card-name", text: item.name }),
            el("div", { class: "expr-card-meta", text: metaBits.join(" · ") })
          ]),
          el("div", { class: "expr-card-foot" }, [
            el("span", { class: "expr-card-desc", text: item.description }),
            el("div", { class: "saas-card-btns" }, [favBtn, quickApplyBtn])
          ])
        ]);

        grid.appendChild(card);
        thumbJobs.push({ canvas: canvas, item: item });
      });

      requestAnimationFrame(function () {
        for (var i = 0; i < thumbJobs.length; i++) {
          var j = thumbJobs[i];
          if (j.canvas.isConnected) {
            drawThumbnail(j.canvas, j.item, getParams(j.item));
          }
        }
      });
    }

    function renderInspectorHeader() {
      var item = findItem(selectedId);
      inspHeader.textContent = "";
      if (!item) { return; }
      var fav = isFav(item.id);
      var subBits = [item.builtIn ? "Built-in" : "Custom", categoryLabel(item.category), item.curveKind];
      inspHeader.appendChild(el("div", { class: "expr-insp-titles" }, [
        el("div", { class: "saas-insp-title", text: item.name }),
        el("div", { class: "saas-insp-sub", text: subBits.join(" · ") })
      ]));
      inspHeader.appendChild(el("div", { class: "expr-insp-head-btns" }, [
        el("button", {
          type: "button",
          class: "saas-icon-btn" + (fav ? " fav" : ""),
          text: fav ? "★" : "☆",
          title: fav ? "Remove from Favorites" : "Save to Favorites",
          onclick: function () { toggleFav(item.id); }
        }),
        el("button", {
          type: "button",
          class: "btn expr-btn-xs",
          text: item.builtIn ? "Fork Custom" : "Duplicate",
          onclick: function () { forkAsCustom(item); }
        })
      ]));
    }

    function renderSelectionStatus() {
      selStatusEl.textContent = "";
      if (!selection || !selection.comp) {
        selStatusEl.textContent = "Open a composition and select a layer to apply.";
        return;
      }
      var layers = selection.layers || [];
      var props = selection.props || [];
      if (!layers.length) {
        selStatusEl.textContent = "No layer selected in " + selection.comp.name + ".";
        return;
      }
      var layerSummary = layers.length === 1 ? layers[0].name : (layers.length + " layers selected");
      var appliedList = props.filter(function (p) { return p.appliedExpression && p.appliedExpression.name; });
      if (appliedList.length) {
        var appliedDesc = appliedList.map(function (p) { return p.name + ": " + p.appliedExpression.name; }).join(" · ");
        selStatusEl.appendChild(el("span", { class: "expr-sel-ok", text: "Active on " + layerSummary + " — " + appliedDesc }));
      } else {
        selStatusEl.textContent = "Ready · Target: " + layerSummary + (props.length ? (" (" + props.length + " prop" + (props.length === 1 ? "" : "s") + ")") : " (defaults to Position)");
      }
    }

    function renderParams() {
      var item = findItem(selectedId);
      paramsSection.textContent = "";
      if (!item) { return; }
      var params = item.params || [];
      var vals = getParams(item);

      var headBtns = [];
      if (params.length) {
        headBtns.push(el("button", {
          type: "button",
          class: "saas-unit-btn",
          text: "Reset",
          onclick: function () { resetParams(item); }
        }));
      }
      if (!item.builtIn) {
        headBtns.push(el("button", {
          type: "button",
          class: "saas-unit-btn",
          text: "+ Param",
          title: "Add a tunable {{param}} slider to this custom expression",
          onclick: function () {
            var nextNum = (item.params ? item.params.length : 0) + 1;
            var key = "p" + nextNum;
            item.params = item.params || [];
            item.params.push({ key: key, label: "Param " + nextNum, min: 0, max: 10, step: 0.1, default: 1.5 });
            vals[key] = 1.5;
            if (item.code.indexOf("{{" + key + "}}") < 0) {
              item.code = "var " + key + " = {{" + key + "}};\n" + item.code;
            }
            saveJson(STORAGE_CUSTOM, customList);
            renderParams();
            renderCodeSection();
            renderCards();
          }
        }));
      }

      paramsSection.appendChild(el("div", { class: "expr-section-head" }, [
        el("span", { class: "expr-section-title", text: "Curve Parameters" }),
        el("div", { class: "expr-head-actions" }, headBtns)
      ]));

      if (!params.length) {
        paramsSection.appendChild(el("div", {
          class: "expr-empty-params",
          text: item.builtIn ? "This expression has no adjustable parameters." : "No slider parameters defined. Use {{key}} tokens or click + Param."
        }));
        return;
      }

      var listEl = el("div", { class: "expr-params-list" });
      params.forEach(function (pr, idx) {
        var decimals = pr.step >= 1 ? 0 : (pr.step >= 0.1 ? 1 : 2);
        var sliderRow = MF.ui.slider({
          id: "expr-param-" + pr.key,
          label: pr.label,
          min: pr.min,
          max: pr.max,
          step: pr.step,
          decimals: decimals,
          value: vals[pr.key] != null ? vals[pr.key] : pr.default,
          onInput: function (v) {
            vals[pr.key] = v;
            renderCodeSection();
            drawStage(playU);
          }
        });
        if (!item.builtIn) {
          var delParamBtn = el("button", {
            type: "button",
            class: "saas-icon-btn",
            text: "×",
            title: "Remove parameter " + pr.key,
            onclick: function () {
              item.params.splice(idx, 1);
              delete vals[pr.key];
              saveJson(STORAGE_CUSTOM, customList);
              renderParams();
              renderCodeSection();
              renderCards();
            }
          });
          listEl.appendChild(el("div", { class: "expr-param-custom-row" }, [sliderRow, delParamBtn]));
        } else {
          listEl.appendChild(sliderRow);
        }
      });
      paramsSection.appendChild(listEl);
    }

    function renderCodeSection() {
      var item = findItem(selectedId);
      codeSection.textContent = "";
      if (!item) { return; }
      var compiled = E.compileExpression(item, getParams(item), { attachSliders: !!prefs.attachSliders });

      if (item.builtIn) {
        codeSection.appendChild(el("div", { class: "expr-section-head" }, [
          el("span", { class: "expr-section-title", text: "Compiled AE Expression (ES3)" }),
          el("span", { class: "expr-code-meta", text: compiled.expression.split("\n").length + " lines" + (compiled.sliders.length ? (" · " + compiled.sliders.length + " sliders") : "") })
        ]));
        codeSection.appendChild(el("pre", { class: "saas-ae-code expr-code-pre", text: compiled.expression }));
        codeSection.appendChild(el("div", { class: "expr-code-foot" }, [
          el("span", { class: "expr-code-note", text: item.description }),
          el("button", {
            type: "button",
            class: "btn expr-btn-xs",
            text: "Customize Code",
            onclick: function () { forkAsCustom(item); }
          })
        ]));
        return;
      }

      /* Custom Expression Full Editor */
      var nameInput = el("input", { type: "text", class: "saas-text-input", value: item.name, maxlength: "60", "aria-label": "Expression name" });
      var catSelect = el("select", { class: "saas-select", "aria-label": "Category" },
        E.CATEGORIES.map(function (c) { return el("option", { value: c.id, text: c.label }); })
      );
      catSelect.value = item.category || "custom";

      var kindSelect = el("select", { class: "saas-select", "aria-label": "Curve preview type" },
        CURVE_KINDS.map(function (k) { return el("option", { value: k.id, text: k.label }); })
      );
      kindSelect.value = item.curveKind || "bezier";
      kindSelect.addEventListener("change", function () {
        item.curveKind = kindSelect.value;
        drawStage(playU);
      });

      var descInput = el("input", { type: "text", class: "saas-text-input", value: item.description || "", maxlength: "140", placeholder: "Short description…", "aria-label": "Description" });
      var codeArea = el("textarea", {
        class: "expr-code-editor",
        spellcheck: "false",
        "aria-label": "After Effects expression source code"
      });
      codeArea.value = item.code || "";

      var toggleViewBtn = el("button", {
        type: "button",
        class: "saas-unit-btn",
        text: showCompiledForCustom ? "Edit Source" : "View Compiled",
        onclick: function () {
          showCompiledForCustom = !showCompiledForCustom;
          renderCodeSection();
        }
      });

      codeSection.appendChild(el("div", { class: "expr-section-head" }, [
        el("span", { class: "expr-section-title", text: showCompiledForCustom ? "Compiled Preview" : "Custom Expression Editor" }),
        toggleViewBtn
      ]));

      if (showCompiledForCustom) {
        codeSection.appendChild(el("pre", { class: "saas-ae-code expr-code-pre", text: compiled.expression }));
        return;
      }

      function saveCustomEdits() {
        var draft = Object.assign({}, item, {
          name: nameInput.value.trim(),
          category: catSelect.value,
          curveKind: kindSelect.value,
          description: descInput.value.trim(),
          code: codeArea.value
        });
        var check = E.validateExpression(draft);
        if (!check.ok) {
          MF.ui.toast(check.errors[0], "bad");
          return;
        }
        item.name = draft.name;
        item.category = draft.category;
        item.curveKind = draft.curveKind;
        item.description = draft.description;
        item.code = draft.code;
        /* Bake current slider values as updated defaults */
        var currentVals = getParams(item);
        (item.params || []).forEach(function (pr) {
          if (currentVals[pr.key] != null) { pr.default = currentVals[pr.key]; }
        });
        saveJson(STORAGE_CUSTOM, customList);
        renderCats();
        renderCards();
        renderInspectorHeader();
        MF.ui.toast("Saved \"" + item.name + "\".", "good");
      }

      codeSection.appendChild(el("div", { class: "expr-editor-fields" }, [
        el("div", { class: "saas-field-row" }, [el("span", { class: "saas-field-lbl", text: "Name" }), nameInput]),
        el("div", { class: "saas-field-row" }, [el("span", { class: "saas-field-lbl", text: "Category" }), catSelect]),
        el("div", { class: "saas-field-row" }, [el("span", { class: "saas-field-lbl", text: "Curve Style" }), kindSelect]),
        el("div", { class: "saas-field-row" }, [el("span", { class: "saas-field-lbl", text: "Note" }), descInput]),
        codeArea,
        el("div", { class: "expr-editor-actions" }, [
          el("button", { type: "button", class: "btn primary expr-btn-sm", text: "Save Changes", onclick: saveCustomEdits }),
          el("button", {
            type: "button",
            class: "btn expr-btn-sm expr-btn-danger",
            text: "Delete",
            onclick: function () { deleteCustom(item.id); }
          })
        ])
      ]));
    }

    function renderInspector() {
      var item = findItem(selectedId);
      stageHint.textContent = (item && item.curveKind === "bezier")
        ? "Drag handles or tune sliders"
        : "Curve + live motion swatch";
      renderInspectorHeader();
      renderSelectionStatus();
      renderParams();
      renderCodeSection();
      drawStage(playU);
    }

    /* ---- Live Animated Curve + Motion Swatch Stage ---- */
    function drawStage(u) {
      var item = findItem(selectedId);
      if (!item || !stageCanvas.isConnected) { return; }
      var vals = getParams(item);
      var fit = MF.ui.fitCanvas(stageCanvas, 146);
      var c = fit.ctx, w = fit.w, h = fit.h;

      var bg = MF.ui.css("--bg") || "#18181b";
      var surface = MF.ui.css("--surface") || "#222227";
      var line = MF.ui.css("--line") || "rgba(255,255,255,0.1)";
      var lineStrong = MF.ui.css("--line-strong") || "rgba(255,255,255,0.2)";
      var accent = MF.ui.css("--accent") || "#e3a857";
      var textDim = MF.ui.css("--text-dim") || "#9b9ba4";
      var text = MF.ui.css("--text") || "#ececef";

      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);

      var splitX = Math.round(w * 0.68);
      /* Divider between Graph (left) and Motion Swatch (right) */
      c.strokeStyle = line;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(splitX, 8);
      c.lineTo(splitX, h - 8);
      c.stroke();

      /* Graph plot region */
      var gLeft = 18, gRight = splitX - 14;
      var gTop = 22, gBot = h - 20;
      var gW = Math.max(40, gRight - gLeft);
      var gH = Math.max(40, gBot - gTop);
      var yMin = -0.35, yMax = 1.45;

      function mapX(nx) { return gLeft + nx * gW; }
      function mapY(ny) {
        var norm = (ny - yMin) / (yMax - yMin);
        return gBot - norm * gH;
      }
      bezierGeom = {
        x: mapX,
        y: mapY,
        invX: function (px) { return (px - gLeft) / gW; },
        invY: function (py) { return yMin + ((gBot - py) / gH) * (yMax - yMin); }
      };

      var y0 = mapY(0);
      var y1 = mapY(1);

      /* Reference baselines (0 and 1) */
      c.strokeStyle = lineStrong;
      c.lineWidth = 1;
      c.setLineDash([3, 3]);
      c.beginPath();
      c.moveTo(gLeft, y0); c.lineTo(gRight, y0);
      c.moveTo(gLeft, y1); c.lineTo(gRight, y1);
      c.stroke();
      c.setLineDash([]);

      /* Subtle labels for 0 and 1 */
      c.fillStyle = textDim;
      c.font = "10px " + (MF.ui.css("--mono") || "monospace");
      c.fillText("1", 5, y1 + 3);
      c.fillText("0", 5, y0 + 3);

      /* Cubic-bezier handles when active */
      if (item.curveKind === "bezier" && vals.x1 != null && vals.x2 != null) {
        var h1x = mapX(vals.x1), h1y = mapY(vals.y1);
        var h2x = mapX(vals.x2), h2y = mapY(vals.y2);
        c.strokeStyle = "rgba(227, 168, 87, 0.45)";
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(mapX(0), y0); c.lineTo(h1x, h1y);
        c.moveTo(mapX(1), y1); c.lineTo(h2x, h2y);
        c.stroke();

        [
          { x: h1x, y: h1y, active: dragHandle === 1 },
          { x: h2x, y: h2y, active: dragHandle === 2 }
        ].forEach(function (pt) {
          c.fillStyle = pt.active ? text : surface;
          c.strokeStyle = accent;
          c.lineWidth = 1.75;
          c.beginPath();
          c.arc(pt.x, pt.y, pt.active ? 5.5 : 4.5, 0, Math.PI * 2);
          c.fill();
          c.stroke();
        });
      }

      /* Full curve stroke */
      c.strokeStyle = accent;
      c.lineWidth = 2;
      c.lineJoin = "round";
      c.beginPath();
      var samples = 96;
      for (var i = 0; i <= samples; i++) {
        var su = i / samples;
        var sy = E.evaluateCurve(item, su, vals);
        var sx = mapX(su);
        var py = mapY(Math.max(yMin - 0.1, Math.min(yMax + 0.1, sy)));
        if (i === 0) { c.moveTo(sx, py); } else { c.lineTo(sx, py); }
      }
      c.stroke();

      /* Live playhead vertical guide + tracer dot */
      var curY = E.evaluateCurve(item, u, vals);
      var playPx = mapX(u);
      var playPy = mapY(Math.max(yMin - 0.1, Math.min(yMax + 0.1, curY)));

      c.strokeStyle = line;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(playPx, gTop - 6);
      c.lineTo(playPx, gBot + 6);
      c.stroke();

      c.fillStyle = text;
      c.strokeStyle = accent;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(playPx, playPy, 4, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      /* Right side: Live Animated Motion Swatch (Position + subtle Scale pop) */
      var swLeft = splitX + 12;
      var swRight = w - 12;
      var swW = Math.max(30, swRight - swLeft);
      var swTop = 26;
      var swBot = h - 26;

      /* Track rail */
      var railX = swLeft + swW * 0.5;
      c.strokeStyle = lineStrong;
      c.lineWidth = 1;
      c.setLineDash([2, 3]);
      c.beginPath();
      c.moveTo(railX, swTop);
      c.lineTo(railX, swBot);
      c.stroke();
      c.setLineDash([]);

      /* Target indicator ticks */
      c.strokeStyle = line;
      c.beginPath();
      c.moveTo(railX - 10, swTop); c.lineTo(railX + 10, swTop);
      c.moveTo(railX - 10, swBot); c.lineTo(railX + 10, swBot);
      c.stroke();

      /* Animated UI pill/card moving from bottom (0) to top (1) with overshoot */
      var boxY = swBot - (swBot - swTop) * curY;
      var boxW = Math.min(swW - 8, 56);
      var boxH = 22;
      var scaleFx = 0.86 + 0.14 * Math.max(0.5, Math.min(1.25, curY));
      var dw = boxW * scaleFx;
      var dh = boxH * scaleFx;
      var bx = railX - dw / 2;
      var by = Math.max(6, Math.min(h - dh - 6, boxY - dh / 2));

      c.fillStyle = surface;
      c.strokeStyle = accent;
      c.lineWidth = 1.5;
      c.beginPath();
      if (c.roundRect) { c.roundRect(bx, by, dw, dh, 4); }
      else { c.rect(bx, by, dw, dh); }
      c.fill();
      c.stroke();

      /* Tiny UI bar detail inside moving swatch */
      c.fillStyle = accent;
      c.fillRect(bx + 6, by + dh * 0.5 - 1.5, Math.max(8, dw - 12), 3);

      readoutEl.textContent = "t " + u.toFixed(2) + " · y " + curY.toFixed(2);
    }

    function tick(now) {
      if (playing) {
        var cycleMs = Math.max(300, (prefs.duration || 1) * 1000);
        var pauseMs = 450;
        var elapsed = (now - playStart) % (cycleMs + pauseMs);
        playU = elapsed <= cycleMs ? (elapsed / cycleMs) : 1;
      }
      drawStage(playU);
      rafId = requestAnimationFrame(tick);
    }

    renderCats();
    renderCards();
    renderInspector();
    rafId = requestAnimationFrame(tick);

    return {
      onSelection: function (s) {
        selection = s;
        renderSelectionStatus();
      },
      apply: function () { applyItem(); },
      redraw: function () {
        renderCards();
        drawStage(playU);
      },
      unmount: function () {
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      }
    };
  }

  MF.modules = MF.modules || [];
  MF.modules.push({ id: "expressions", label: "Expressions", mount: mount });
})(window.MF);
