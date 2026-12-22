/*
 * Layer Toolkit: everyday layout chores on the selected layers.
 * Align and distribute, sequence in time, trim, a null at the center and
 * batch rename. Each button is one host call and one Edit > Undo step.
 */
(function (MF) {
  "use strict";
  var el = MF.ui.el;
  var LT = MF.layerTools;

  function mount(root, ctx) {
    var state = { to: "selection", seqMode: "stagger", step: 0.1, overlap: 0, order: "selection", from: "first",
      padFrames: 0, parent: true, nullName: "MF Null",
      rename: { base: "", find: "", replace: "", prefix: "", suffix: "", start: 1, matchCase: false } };
    var needOne = [], needThree = [];

    function sel() { return ctx.selection(); }
    function layers() { var s = sel(); return (s && s.layers) || []; }
    function fps() { var s = sel(); return (s && s.comp && s.comp.fps) || 30; }

    /* Runs one host call, reports it in one sentence, then rereads the selection. */
    function run(fn, args, say) {
      MF.host.call(fn, args).then(function (r) {
        MF.ui.toast(say(r), r && r.skipped && r.skipped.length ? "warn" : "ok");
        ctx.refresh();
      }).catch(function (e) { MF.ui.toast(e.message, "bad"); });
    }
    function btn(label, title, onclick, need) {
      var b = el("button", { class: "btn lt-btn", type: "button", title: title, onclick: onclick }, [label]);
      (need === 3 ? needThree : needOne).push(b);
      return b;
    }
    function chips(label, options, get, set) {
      var box = el("div", { class: "chips", role: "group", "aria-label": label });
      function render() {
        box.textContent = "";
        options.forEach(function (o) {
          box.appendChild(el("button", { class: "chip", type: "button", "aria-pressed": String(get() === o[0]),
            onclick: function () { set(o[0]); render(); renderSequence(); } }, [o[1]]));
        });
      }
      render();
      return box;
    }
    function field(label, value, onInput, attrs) {
      var input = el("input", Object.assign({ type: "text", class: "lt-input", value: value, "aria-label": label,
        oninput: function () { onInput(input.value); } }, attrs || {}));
      return el("label", { class: "lt-field" }, [el("span", { text: label }), input]);
    }

    /* ---------- Selection summary ---------- */
    var summary = el("div", { class: "targets" });
    function renderSummary() {
      var list = layers(), s = sel();
      summary.textContent = "";
      if (!s || !s.comp) { summary.appendChild(el("div", { class: "head none", text: "Open a composition, then select layers in the timeline." })); return; }
      if (!list.length) { summary.appendChild(el("div", { class: "head none", text: "Select the layers to work on in the timeline." })); return; }
      var locked = list.filter(function (L) { return L.locked; }).length;
      summary.appendChild(el("div", { class: "head", text: list.length + " layer" + (list.length === 1 ? "" : "s") + " selected" +
        (locked ? " (" + locked + " locked, will be skipped)" : "") }));
    }

    /* ---------- Align and distribute ---------- */
    var EDGES = [["left", "Left", "Line up left edges"], ["hcenter", "Center", "Line up horizontal centers"], ["right", "Right", "Line up right edges"],
      ["top", "Top", "Line up top edges"], ["vcenter", "Middle", "Line up vertical centers"], ["bottom", "Bottom", "Line up bottom edges"]];
    var alignGrid = el("div", { class: "lt-grid" }, EDGES.map(function (e) {
      return btn(e[1], e[2], function () {
        run("mfLtAlign", { edge: e[0], to: state.to }, function (r) {
          return MF.ui.report("Aligned", r.moved, "layer", "layers", r.skipped) + (r.to === "comp" && state.to === "selection" ? " One layer aligns to the comp." : "");
        });
      });
    }));
    var DIST = [["x", "centers", "Space centers ↔"], ["y", "centers", "Space centers ↕"], ["x", "gaps", "Equal gaps ↔"], ["y", "gaps", "Equal gaps ↕"]];
    var distGrid = el("div", { class: "lt-grid two" }, DIST.map(function (d) {
      return btn(d[2], "Keeps the two outer layers where they are", function () {
        run("mfLtDistribute", { axis: d[0], mode: d[1] }, function (r) {
          return MF.ui.report("Spaced", r.distributed, "layer", "layers", r.skipped) + (d[1] === "gaps" ? " Gap " + MF.ui.round(r.gap, 1) + " px." : "");
        });
      }, 3);
    }));

    /* ---------- Sequence ---------- */
    var seqControls = el("div");
    var seqSketch = el("div", { class: "lt-sketch", "aria-hidden": "true" });
    var stepSlider = MF.ui.slider({ id: "lt-step", label: "Step", min: 0, max: 2, step: 0.01, value: state.step, decimals: 2, unit: "s", hardMin: -60, hardMax: 60,
      onInput: function (v) { state.step = v; renderSketch(); } });
    var overlapSlider = MF.ui.slider({ id: "lt-overlap", label: "Overlap", min: 0, max: 2, step: 0.01, value: state.overlap, decimals: 2, unit: "s", hardMin: -60, hardMax: 60,
      onInput: function (v) { state.overlap = v; renderSketch(); } });
    function renderSequence() {
      seqControls.textContent = "";
      seqControls.appendChild(state.seqMode === "chain" ? overlapSlider : stepSlider);
      renderSketch();
    }
    /* Bars showing where each layer will start, for the current settings. */
    function renderSketch() {
      seqSketch.textContent = "";
      var list = layers();
      if (!list.length) { return; }
      var bars = layers().map(function (L) { return { inPoint: L.inPoint != null ? L.inPoint : 0, outPoint: L.outPoint != null ? L.outPoint : 2 }; });
      if (state.order !== "selection") {
        var dir = state.order === "top" ? 1 : -1;
        bars = bars.map(function (b, i) { b.index = list[i].index; return b; }).sort(function (a, b) { return (a.index - b.index) * dir; });
      }
      var starts = LT.sequenceStarts(bars, { mode: state.seqMode, step: state.step, overlap: state.overlap, from: state.from, time: (sel().comp || {}).time });
      var end = 0, lo = Infinity;
      bars.forEach(function (b, i) { end = Math.max(end, starts[i] + b.outPoint - b.inPoint); lo = Math.min(lo, starts[i]); });
      var span = Math.max(0.1, end - Math.min(0, lo));
      bars.slice(0, 8).forEach(function (b, i) {
        var bar = el("div", { class: "lt-bar" });
        bar.style.left = ((starts[i] - Math.min(0, lo)) / span * 100) + "%";
        bar.style.width = Math.max(2, (b.outPoint - b.inPoint) / span * 100) + "%";
        seqSketch.appendChild(el("div", { class: "lt-lane" }, [bar]));
      });
    }
    var orderSel = el("select", { class: "lt-select", "aria-label": "Order", onchange: function () { state.order = orderSel.value; renderSketch(); } }, [
      el("option", { value: "selection", text: "In the order you selected" }),
      el("option", { value: "top", text: "Top to bottom" }),
      el("option", { value: "bottom", text: "Bottom to top" })
    ]);
    var fromSel = el("select", { class: "lt-select", "aria-label": "Start at", onchange: function () { state.from = fromSel.value; renderSketch(); } }, [
      el("option", { value: "first", text: "Start at the first layer" }),
      el("option", { value: "playhead", text: "Start at the playhead" })
    ]);
    var seqBtn = btn("Sequence layers", "Moves whole layers in time: keyframes and trims go with them", function () {
      run("mfLtSequence", { mode: state.seqMode, step: state.step, overlap: state.overlap, order: state.order, from: state.from }, function (r) {
        return MF.ui.report("Sequenced", r.sequenced, "layer", "layers", r.skipped) + " Last one ends at " + MF.ui.round(r.end, 2) + " s.";
      });
    });
    seqBtn.className = "btn primary lt-btn";

    /* ---------- Trim ---------- */
    var padSlider = MF.ui.slider({ id: "lt-pad", label: "Padding", min: 0, max: 30, step: 1, value: state.padFrames, decimals: 0, unit: "f", hardMin: 0, hardMax: 600,
      onInput: function (v) { state.padFrames = Math.round(v); } });
    function trim(to) {
      return function () {
        run("mfLtTrim", { to: to, pad: state.padFrames / fps() }, function (r) { return MF.ui.report("Trimmed", r.trimmed, "layer", "layers", r.skipped); });
      };
    }
    var trimRow = el("div", { class: "lt-grid" }, [
      btn("To keyframes", "From the first to the last keyframe on each layer, plus padding", trim("keys")),
      btn("To work area", "In and out points at the comp's work area", trim("workArea")),
      btn("To comp", "In and out points at the start and end of the comp", trim("comp"))
    ]);

    /* ---------- Null ---------- */
    var parentBox = el("input", { type: "checkbox", checked: state.parent, onchange: function () { state.parent = parentBox.checked; } });
    var nullBtn = btn("Add null at center", "A null at the middle of the selected layers, above them", function () {
      run("mfLtNullAtCenter", { parent: state.parent, name: state.nullName }, function (r) {
        return "Added “" + r.name + "”" + (state.parent ? ", parented " + r.parented + " layer" + (r.parented === 1 ? "" : "s") : "") + "." +
          (r.skipped && r.skipped.length ? " Skipped " + r.skipped.map(function (s) { return s.name + " (" + s.reason + ")"; }).join("; ") + "." : "");
      });
    });

    /* ---------- Rename ---------- */
    var renamePreview = el("ul", { class: "lt-rename" });
    function renderRename() {
      renamePreview.textContent = "";
      var plan = LT.renamePlan(layers(), state.rename);
      if (!plan.length) { renamePreview.appendChild(el("li", { class: "empty", text: "Select layers to see their new names." })); return; }
      plan.slice(0, 8).forEach(function (p) {
        renamePreview.appendChild(el("li", { class: p.skipped ? "skip" : (p.from === p.to ? "same" : "") }, [
          el("span", { class: "from", text: p.from }), el("span", { class: "arrow", text: "→" }),
          el("span", { class: "to", text: p.skipped ? "(" + p.skipped + ")" : p.to })
        ]));
      });
      if (plan.length > 8) { renamePreview.appendChild(el("li", { class: "empty", text: "…and " + (plan.length - 8) + " more" })); }
    }
    function rf(key, label, attrs) {
      return field(label, state.rename[key], function (v) { state.rename[key] = v; renderRename(); }, attrs);
    }
    var caseBox = el("input", { type: "checkbox", onchange: function () { state.rename.matchCase = caseBox.checked; renderRename(); } });
    var renameBtn = btn("Rename", "Renames the selected layers top to bottom", function () {
      run("mfLtRename", state.rename, function (r) { return MF.ui.report("Renamed", r.renamed, "layer", "layers", r.skipped); });
    });
    renameBtn.className = "btn primary lt-btn";

    /* ---------- Layout ---------- */
    root.appendChild(el("div", { class: "section" }, [summary]));
    root.appendChild(el("div", { class: "section" }, [
      el("div", { class: "section-title", text: "Align" }),
      chips("Align to", [["selection", "To selection"], ["comp", "To comp"]], function () { return state.to; }, function (v) { state.to = v; }),
      alignGrid,
      el("div", { class: "section-title lt-sub", text: "Distribute (3 or more layers)" }),
      distGrid,
      el("p", { class: "hint", text: "Uses each layer's visible box at the playhead. 3D and parented layers are skipped; keyframed Position moves as a whole." })
    ]));
    root.appendChild(el("div", { class: "section" }, [
      el("div", { class: "section-title", text: "Sequence in time" }),
      chips("Sequence mode", [["stagger", "Stagger"], ["chain", "End to end"]], function () { return state.seqMode; }, function (v) { state.seqMode = v; }),
      seqControls,
      el("div", { class: "lt-row" }, [orderSel, fromSel]),
      seqSketch,
      el("div", { class: "lt-row" }, [seqBtn])
    ]));
    root.appendChild(el("div", { class: "section" }, [
      el("div", { class: "section-title", text: "Trim" }),
      padSlider,
      trimRow
    ]));
    root.appendChild(el("div", { class: "section" }, [
      el("div", { class: "section-title", text: "Null at center" }),
      el("div", { class: "lt-row" }, [field("Name", state.nullName, function (v) { state.nullName = v || "MF Null"; }), nullBtn]),
      el("label", { class: "check" }, [parentBox, "Parent the selected layers to it"])
    ]));
    root.appendChild(el("div", { class: "section" }, [
      el("div", { class: "section-title", text: "Batch rename" }),
      el("div", { class: "lt-fields" }, [
        rf("base", "New name", { placeholder: "keep, or e.g. Card ##" }),
        rf("start", "Start #", { inputmode: "numeric" }),
        rf("find", "Find"), rf("replace", "Replace with"),
        rf("prefix", "Prefix"), rf("suffix", "Suffix")
      ]),
      el("label", { class: "check" }, [caseBox, "Match case"]),
      renamePreview,
      el("p", { class: "hint", text: "# becomes a number: ## gives 01, 02, … Numbering runs top to bottom in the timeline." }),
      el("div", { class: "lt-row" }, [renameBtn])
    ]));

    function update() {
      var n = layers().length;
      renderSummary();
      needOne.forEach(function (b) { b.disabled = n < 1; });
      needThree.forEach(function (b) { b.disabled = n < 3; });
      renderSketch();
      renderRename();
    }
    renderSequence();
    update();
    return { onSelection: update, unmount: function () {} };
  }

  MF.modules = MF.modules || [];
  MF.modules.push({ id: "layers", label: "Layers", mount: mount });
})(window.MF);
