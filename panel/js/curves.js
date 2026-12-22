/*
 * Curves module: draw, pick or read a cubic Bezier and apply it to the
 * selected keyframes as native After Effects temporal ease. Output is
 * ordinary keyframe easing, editable in the Graph Editor, with no
 * expression.
 *
 * Editor: drag a handle; Shift snaps to a 0.05 grid; Alt (Option) mirrors
 * the other handle for a symmetric curve.
 */
(function (MF) {
  "use strict";
  var el = MF.ui.el;

  /*
   * Segments to ease: pairs of selected keyframes that are neighbours on
   * the timeline (index n and n + 1). The host lists selected keys only.
   */
  function curveTargets(sel) {
    var out = [], skipped = [], segments = 0, zero = 0;
    (sel && sel.props ? sel.props : []).forEach(function (p) {
      var name = p.layerName + " › " + p.name, segs = [], i, a, b;
      var keys = (p.keys || []).slice().sort(function (x, y) { return x.index - y.index; });
      if (!keys.length) { return; }
      if (p.locked) { skipped.push({ name: name, why: "layer is locked" }); return; }
      for (i = 0; i < keys.length - 1; i++) {
        a = keys[i]; b = keys[i + 1];
        if (b.index !== a.index + 1) { continue; }
        if (!(b.time - a.time > 1e-6)) { zero++; continue; }
        segs.push([a, b]);
      }
      if (segs.length) { out.push({ prop: p, segs: segs }); segments += segs.length; }
      else if (zero) { skipped.push({ name: name, why: "keyframes share the same time" }); }
      else { skipped.push({ name: name, why: "select two neighbouring keyframes" }); }
      if (p.selectedKeyCount > keys.length) { skipped.push({ name: name, why: "only the first " + keys.length + " selected keyframes are used" }); }
    });
    return { props: out, skipped: skipped, segments: segments };
  }

  function segDelta(p, a, b) {
    if (typeof a.value === "number") { return { delta: b.value - a.value, spatial: false }; }
    var d = b.value.map(function (v, i) { return v - a.value[i]; });
    var spatial = p.spatial || p.easeDims === 1;
    return { delta: spatial ? d : d.slice(0, p.easeDims), spatial: spatial };
  }

  /* Host payload: in/out ease per key, merged where a key ends one segment and starts the next. */
  function easePayload(targets, curve) {
    var approx = false;
    var payload = targets.props.map(function (t) {
      var p = t.prop, byKey = {};
      t.segs.forEach(function (s) {
        var a = s[0], b = s[1], d = segDelta(p, a, b);
        var e = MF.easing.toAeEase(curve, d.delta, b.time - a.time, d.spatial);
        if (e.skip) { return; }
        if (e.approximate) { approx = true; }
        (byKey[a.index] = byKey[a.index] || { index: a.index }).outEase = e.outEase;
        (byKey[b.index] = byKey[b.index] || { index: b.index }).inEase = e.inEase;
      });
      return { layerIndex: p.layerIndex, path: p.path, keys: Object.keys(byKey).map(function (k) { return byKey[k]; }) };
    }).filter(function (t) { return t.keys.length; });
    return { targets: payload, approximate: approx };
  }

  /* Curve from the first easeable segment in the selection, or an error message. */
  function readCurve(sel) {
    var t = curveTargets(sel);
    if (!t.segments) { return { error: "Select two neighbouring keyframes that already have the ease you want to copy." }; }
    var p = t.props[0].prop, s = t.props[0].segs[0], d = segDelta(p, s[0], s[1]);
    var r = MF.easing.fromAeEase({
      duration: s[1].time - s[0].time, delta: d.delta, spatial: d.spatial,
      outEase: s[0].outEase, inEase: s[1].inEase, outType: s[0].outType, inType: s[1].inType
    });
    if (r.error) { return r; }
    r.source = p.layerName + " › " + p.name + ", keys " + s[0].index + "–" + s[1].index;
    return r;
  }

  /* Pure editor maths, exported for tests. */
  function dragHandle(curve, which, x, y, opts) {
    var Y_MIN = opts.yMin, Y_MAX = opts.yMax, c = curve.slice();
    if (opts.snap) { x = Math.round(x / 0.05) * 0.05; y = Math.round(y / 0.05) * 0.05; }
    x = Math.min(1, Math.max(0, x));
    y = Math.min(Y_MAX, Math.max(Y_MIN, y));
    c[which * 2] = MF.ui.round(x, 3);
    c[which * 2 + 1] = MF.ui.round(y, 3);
    if (opts.mirror) {
      var o = 1 - which;
      c[o * 2] = MF.ui.round(1 - x, 3);
      c[o * 2 + 1] = MF.ui.round(Math.min(Y_MAX, Math.max(Y_MIN, 1 - y)), 3);
    }
    return c;
  }

  function mount(root, ctx) {
    var Y_MIN = -0.6, Y_MAX = 1.6; /* every built-in curve fits; handles stay inside */
    var curve = MF.easing.PRESETS.filter(function (p) { return p.id === "ease-out"; })[0].curve.slice();
    var active = "ease-out";
    var raf = null, t0 = performance.now(), drag = -1, geo = null;

    /* ---------- Presets ---------- */
    var chips = el("div", { class: "chips", role: "group", "aria-label": "Curve presets" });
    function renderChips() {
      chips.textContent = "";
      var list = MF.easing.PRESETS.concat(MF.store.load().filter(function (p) { return p.kind === "curve"; })
        .map(function (p) { return { id: p.id, name: p.name, curve: p.params.curve, user: true }; }));
      list.forEach(function (p) {
        var lockedP = !p.user && MF.license && MF.license.presetLocked(p);
        chips.appendChild(el("button", { class: "chip" + (lockedP ? " locked" : ""), type: "button", "aria-pressed": String(p.id === active),
          title: lockedP ? "Pro preset" : "",
          onclick: function () {
            if (lockedP) { MF.ui.toast("“" + p.name + "” is a Pro preset. You can still draw any curve by hand; Pro gives you the ready-made ones. Get Pro in the Library tab.", "warn"); return; }
            setCurve(p.curve, p.id);
          } },
          [p.user ? el("span", { class: "user-dot" }) : null, p.name, lockedP ? el("span", { class: "chip-pro", text: "PRO" }) : null]));
      });
    }

    function setCurve(c, id) {
      var s = MF.easing.sanitize(c);
      curve = [s[0], Math.min(Y_MAX, Math.max(Y_MIN, s[1])), s[2], Math.min(Y_MAX, Math.max(Y_MIN, s[3]))];
      active = id || null;
      syncFields(); renderChips();
    }

    /* ---------- Editor ---------- */
    var canvas = el("canvas", { class: "curve-canvas", tabindex: "0", "aria-label": "Curve editor. Drag a handle; Shift snaps, Alt mirrors." });
    var lane = el("canvas", { "aria-hidden": "true" });
    var readout = el("div", { class: "readout" });
    var preview = el("div", { class: "preview" }, [lane, canvas, readout]);

    function layout() {
      var f = MF.ui.fitCanvas(canvas, 210), pad = 14;
      geo = { f: f, left: pad + 4, right: f.w - pad - 4, top: pad, bottom: f.h - pad };
    }
    function X(x) { return geo.left + x * (geo.right - geo.left); }
    function Y(y) { return geo.bottom - ((y - Y_MIN) / (Y_MAX - Y_MIN)) * (geo.bottom - geo.top); }
    function invX(px) { return (px - geo.left) / (geo.right - geo.left); }
    function invY(py) { return Y_MIN + ((geo.bottom - py) / (geo.bottom - geo.top)) * (Y_MAX - Y_MIN); }

    function drawEditor() {
      layout();
      var c = geo.f.ctx, accent = MF.ui.css("--accent"), line = MF.ui.css("--line"), dim = MF.ui.css("--text-faint"), text = MF.ui.css("--text");
      c.clearRect(0, 0, geo.f.w, geo.f.h);
      c.strokeStyle = line; c.lineWidth = 1;
      c.strokeRect(X(0), Y(1), X(1) - X(0), Y(0) - Y(1));
      c.setLineDash([3, 3]); c.strokeStyle = dim;
      c.beginPath(); c.moveTo(X(0), Y(0)); c.lineTo(X(1), Y(1)); c.stroke();
      c.setLineDash([]);
      c.strokeStyle = dim;
      c.beginPath(); c.moveTo(X(0), Y(0)); c.lineTo(X(curve[0]), Y(curve[1])); c.stroke();
      c.beginPath(); c.moveTo(X(1), Y(1)); c.lineTo(X(curve[2]), Y(curve[3])); c.stroke();
      c.strokeStyle = accent; c.lineWidth = 2;
      c.beginPath(); c.moveTo(X(0), Y(0));
      c.bezierCurveTo(X(curve[0]), Y(curve[1]), X(curve[2]), Y(curve[3]), X(1), Y(1));
      c.stroke();
      [[curve[0], curve[1]], [curve[2], curve[3]]].forEach(function (h, i) {
        c.fillStyle = drag === i ? accent : text;
        c.beginPath(); c.arc(X(h[0]), Y(h[1]), 5, 0, Math.PI * 2); c.fill();
      });
    }

    /* 60 fps preview: a block travelling with the exact curve, plus a playhead on the graph. */
    var ease = MF.easing.cubicBezier(curve[0], curve[1], curve[2], curve[3]);
    function drawLane(now) {
      var f = MF.ui.fitCanvas(lane, 30), c = f.ctx;
      var dur = 1.0, loop = dur + 0.5, t = ((now - t0) / 1000) % loop, x = Math.min(1, t / dur), p = ease(x);
      c.clearRect(0, 0, f.w, f.h);
      c.strokeStyle = MF.ui.css("--line");
      c.beginPath(); c.moveTo(10, 19); c.lineTo(f.w - 10, 19); c.stroke();
      c.fillStyle = MF.ui.css("--accent");
      c.fillRect(18 + Math.max(-0.2, Math.min(1.2, p)) * (f.w - 36) - 7, 12, 14, 14);
    }
    function loop(now) { drawLane(now); raf = requestAnimationFrame(loop); }

    function pointer(e) {
      var r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    canvas.addEventListener("pointerdown", function (e) {
      var p = pointer(e), best = -1, bestD = 18 * 18, i, dx, dy;
      for (i = 0; i < 2; i++) {
        dx = X(curve[i * 2]) - p.x; dy = Y(curve[i * 2 + 1]) - p.y;
        if (dx * dx + dy * dy < bestD) { bestD = dx * dx + dy * dy; best = i; }
      }
      if (best < 0) { best = p.x < (geo.left + geo.right) / 2 ? 0 : 1; }
      drag = best;
      canvas.setPointerCapture(e.pointerId);
      move(e);
    });
    function move(e) {
      if (drag < 0) { return; }
      var p = pointer(e);
      curve = dragHandle(curve, drag, invX(p.x), invY(p.y), { yMin: Y_MIN, yMax: Y_MAX, snap: e.shiftKey, mirror: e.altKey });
      active = null; syncFields(); renderChips();
    }
    canvas.addEventListener("pointermove", move);
    function endDrag() { drag = -1; drawEditor(); }
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);
    /* Keyboard: arrows nudge the second handle by 0.01 (0.05 with Shift). */
    canvas.addEventListener("keydown", function (e) {
      var step = e.shiftKey ? 0.05 : 0.01, dx = 0, dy = 0;
      if (e.key === "ArrowLeft") { dx = -step; } else if (e.key === "ArrowRight") { dx = step; }
      else if (e.key === "ArrowUp") { dy = step; } else if (e.key === "ArrowDown") { dy = -step; } else { return; }
      e.preventDefault();
      curve = dragHandle(curve, 1, curve[2] + dx, curve[3] + dy, { yMin: Y_MIN, yMax: Y_MAX, mirror: e.altKey });
      active = null; syncFields(); renderChips();
    });

    /* ---------- Numeric fields ---------- */
    var fields = ["x1", "y1", "x2", "y2"].map(function (n, i) {
      var input = el("input", { class: "num", type: "text", inputmode: "decimal", id: "cv-" + n, "aria-label": n });
      input.addEventListener("change", function () {
        var v = parseFloat(input.value), c = curve.slice();
        if (!isFinite(v)) { syncFields(); return; }
        c[i] = v;
        setCurve(c, null);
      });
      return el("div", {}, [el("label", { for: "cv-" + n, text: n }), input]);
    });
    function cssString() { return "cubic-bezier(" + curve.map(function (v) { return MF.ui.round(v, 3); }).join(", ") + ")"; }
    function syncFields() {
      ease = MF.easing.cubicBezier(curve[0], curve[1], curve[2], curve[3]);
      fields.forEach(function (f, i) { f.querySelector("input").value = MF.ui.round(curve[i], 3); });
      readout.textContent = "";
      readout.appendChild(el("span", { text: cssString() }));
      drawEditor(); renderTargets();
    }

    var bRead = el("button", { class: "btn", type: "button", title: "Copy the ease from two selected neighbouring keyframes", onclick: function () {
      var r = readCurve(ctx.selection());
      if (r.error) { MF.ui.toast(r.error, "warn"); return; }
      setCurve(r.curve, null);
      MF.ui.toast("Read the curve from " + r.source + "." + (r.note ? " " + r.note : ""), r.note ? "warn" : "ok");
    } }, ["Read"]);
    var bReverse = el("button", { class: "btn", type: "button", title: "Play the same motion backwards", onclick: function () {
      setCurve(MF.easing.reverse(curve).map(function (v) { return MF.ui.round(v, 4); }), null);
    } }, ["Reverse"]);
    var bCopy = el("button", { class: "btn", type: "button", title: "Copy as CSS cubic-bezier", onclick: function () {
      var s = cssString(), ta = el("textarea");
      ta.value = s; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); MF.ui.toast("Copied " + s, "ok"); } catch (e) { MF.ui.toast(s, "warn"); }
      ta.remove();
    } }, ["Copy CSS"]);

    /* ---------- Targets and actions ---------- */
    var targetsBox = el("div", { class: "targets", "aria-live": "polite" });
    var bApply = el("button", { class: "btn primary", type: "button", onclick: apply }, ["Apply curve"]);
    var bSave = el("button", { class: "btn", type: "button", onclick: toggleSave }, ["Save"]);
    var saveRow = null;

    function renderTargets() {
      var t = curveTargets(ctx.selection());
      targetsBox.textContent = "";
      targetsBox.appendChild(el("div", { class: "head" + (t.segments ? "" : " none") }, [
        t.segments ? "Applies to " + t.segments + " segment" + (t.segments === 1 ? "" : "s") + " on " + t.props.length + " propert" + (t.props.length === 1 ? "y" : "ies")
          : "Select two or more neighbouring keyframes"
      ]));
      var ul = el("ul");
      t.props.forEach(function (x) { ul.appendChild(el("li", { text: x.prop.layerName + " › " + x.prop.name + " (" + x.segs.length + ")" })); });
      t.skipped.forEach(function (s) { ul.appendChild(el("li", {}, [s.name + " ", el("span", { class: "why", text: "— " + s.why })])); });
      if (ul.childNodes.length) { targetsBox.appendChild(ul); }
      bApply.disabled = t.segments === 0;
    }

    function apply() {
      var t = curveTargets(ctx.selection());
      if (!t.segments) { return; }
      var payload = easePayload(t, curve);
      bApply.disabled = true;
      MF.host.call("mfApplyEase", { targets: payload.targets }).then(function (r) {
        var msg = MF.ui.report("Curve applied to", r.changed, "keyframe", "keyframes", r.skipped);
        if (payload.approximate) { msg += " Position ease can't run backwards, so this curve's overshoot was flattened on Position. Use a spring for overshoot on Position."; }
        MF.ui.toast(msg, r.skipped.length || payload.approximate ? "warn" : "ok");
      }).catch(function (e) { MF.ui.toast(e.message, "bad"); })
        .then(function () { ctx.refresh(); });
    }

    function toggleSave() {
      if (saveRow) { saveRow.remove(); saveRow = null; return; }
      var input = el("input", { type: "text", placeholder: "Preset name", maxlength: "60", "aria-label": "Preset name" });
      function doSave() {
        var r = MF.store.add(input.value || "My curve", "curve", { curve: curve.slice() });
        if (!r.ok) { MF.ui.toast(r.errors.join(" "), "bad"); return; }
        MF.ui.toast("Saved “" + (input.value || "My curve") + "” to your presets.", "ok");
        saveRow.remove(); saveRow = null; renderChips();
      }
      input.addEventListener("keydown", function (e) { if (e.key === "Enter") { doSave(); } if (e.key === "Escape") { toggleSave(); } });
      saveRow = el("div", { class: "save-row" }, [input, el("button", { class: "btn", type: "button", onclick: doSave }, ["Save preset"])]);
      actions.parentNode.insertBefore(saveRow, actions);
      input.focus();
    }

    var actions = el("div", { class: "actions" }, [bApply, bRead, bSave]);
    root.appendChild(el("div", { class: "section" }, [el("div", { class: "section-title", text: "Presets" }), chips]));
    root.appendChild(el("div", { class: "section" }, [
      preview,
      el("div", { class: "curve-fields" }, fields),
      el("div", { class: "tool-row" }, [bReverse, bCopy, el("span", { class: "hint", text: "Drag: Shift snaps, Alt mirrors" })])
    ]));
    root.appendChild(el("div", { class: "section" }, [targetsBox,
      el("p", { class: "hint", text: "Writes native keyframe ease, so the result stays editable in the Graph Editor. Read copies the ease from two selected neighbouring keyframes." })]));
    root.appendChild(actions);

    renderChips(); syncFields();
    raf = requestAnimationFrame(loop);
    window.addEventListener("resize", drawEditor);
    var unsub = MF.store.onChange(renderChips);

    return {
      onSelection: renderTargets,
      apply: function () { if (!bApply.disabled) { apply(); } },
      use: function (p) { setCurve(p.params.curve, p.id); },
      redraw: drawEditor,
      unmount: function () { cancelAnimationFrame(raf); window.removeEventListener("resize", drawEditor); unsub(); }
    };
  }

  MF.modules = MF.modules || [];
  MF.modules.push({
    id: "curves", label: "Curves", mount: mount,
    _targets: curveTargets, _payload: easePayload, _read: readCurve, _drag: dragHandle
  });
})(window.MF);
