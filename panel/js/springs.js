/*
 * Springs module: physical spring rigs on keyframed properties.
 * Perceptual controls (duration, bounce) and physical controls (mass,
 * stiffness, damping) edit the same spring; the preview and the rig both
 * run MF.spring, so the preview is what After Effects renders.
 */
(function (MF) {
  "use strict";
  var el = MF.ui.el;

  function springTargets(sel, replace) {
    var ok = [], skipped = [];
    (sel && sel.props ? sel.props : []).forEach(function (p) {
      var name = p.layerName + " › " + p.name;
      if (p.locked) { skipped.push({ name: name, why: "layer is locked" }); }
      else if (!p.canExpress) { skipped.push({ name: name, why: "does not take expressions" }); }
      else if (p.numKeys < 2) { skipped.push({ name: name, why: "needs two keyframes" }); }
      else if (p.hasOtherExpression && !replace) { skipped.push({ name: name, why: "has its own expression" }); }
      else { ok.push(p); }
    });
    return { ok: ok, skipped: skipped };
  }

  function mount(root, ctx) {
    var S = MF.spring;
    var phys = S.fromPerceptual(MF.presets.BUILT_IN[0].params);
    var velocity = 0;
    var activePreset = MF.presets.BUILT_IN[0].id;
    var replace = false;
    var raf = null, t0 = performance.now();
    var cache = null;

    /* ---------- Presets ---------- */
    var chipsBox = el("div", { class: "chips", role: "group", "aria-label": "Spring presets" });
    function renderChips() {
      chipsBox.textContent = "";
      var list = MF.presets.BUILT_IN.concat(MF.store.load().filter(function (p) { return p.kind === "spring"; }));
      list.forEach(function (p) {
        var user = p.id.indexOf("user-") === 0;
        var lockedP = !user && MF.license && MF.license.presetLocked(p);
        chipsBox.appendChild(el("button", {
          class: "chip" + (lockedP ? " locked" : ""), type: "button", "aria-pressed": String(p.id === activePreset),
          title: lockedP ? "Pro preset" : "",
          onclick: function () {
            if (lockedP) { MF.ui.toast("“" + p.name + "” is a Pro preset. Duration and Bounce can make any spring; Pro saves you the tuning. Get Pro in the Library tab.", "warn"); return; }
            usePreset(p);
          }
        }, [user ? el("span", { class: "user-dot" }) : null, p.name, lockedP ? el("span", { class: "chip-pro", text: "PRO" }) : null]));
      });
    }
    function usePreset(p) {
      activePreset = p.id;
      phys = S.fromPerceptual({ duration: p.params.duration, bounce: p.params.bounce, mass: p.params.mass || 1 });
      velocity = p.params.velocity || 0;
      syncControls(); renderChips(); changed();
    }

    /* ---------- Preview ---------- */
    var canvas = el("canvas", { "aria-label": "Spring preview: motion over time" });
    var readout = el("div", { class: "readout" });
    var preview = el("div", { class: "preview" }, [canvas, readout]);

    function recompute() {
      var settle = S.settleTime(phys, velocity);
      var span = Math.min(6, Math.max(0.4, settle * 1.2 + 0.08));
      var n = 220, samples = [], lo = 0, hi = 1, i, v;
      for (i = 0; i <= n; i++) {
        v = S.progress(phys, velocity, (i / n) * span);
        samples.push(v);
        lo = Math.min(lo, v); hi = Math.max(hi, v);
      }
      cache = { settle: settle, span: span, samples: samples, lo: lo, hi: hi, over: Math.max(0, hi - 1) };
      var fps = (ctx.selection() && ctx.selection().comp) ? ctx.selection().comp.fps : 30;
      readout.textContent = "";
      readout.appendChild(el("span", {}, ["Settles in ", el("b", { text: Math.ceil(settle * fps) + " frames" }), " (" + MF.ui.round(settle, 2) + " s at " + MF.ui.round(fps, 3) + " fps)"]));
      readout.appendChild(el("span", {}, ["Overshoot ", el("b", { text: Math.round(cache.over * 100) + "%" })]));
    }

    function draw(now) {
      if (!cache) { return; }
      var f = MF.ui.fitCanvas(canvas, 150), c = f.ctx, w = f.w, h = f.h;
      var accent = MF.ui.css("--accent"), line = MF.ui.css("--line"), dim = MF.ui.css("--text-faint");
      var lane = 30, padX = 10, top = lane + 10, bottom = h - 12;
      var yr = (cache.hi - cache.lo) || 1;
      var ty = function (v) { return bottom - ((v - cache.lo) / yr) * (bottom - top); };
      var tx = function (t) { return padX + (t / cache.span) * (w - padX * 2); };
      c.clearRect(0, 0, w, h);

      // Lane: the moving block shows the motion itself.
      var loop = cache.span + 0.6;
      var tt = ((now - t0) / 1000) % loop;
      var tp = Math.min(tt, cache.span);
      var prog = S.progress(phys, velocity, tp);
      c.strokeStyle = line; c.lineWidth = 1;
      c.beginPath(); c.moveTo(padX, lane / 2 + 4); c.lineTo(w - padX, lane / 2 + 4); c.stroke();
      var bx = padX + 8 + prog * (w - padX * 2 - 16);
      c.fillStyle = accent;
      c.fillRect(bx - 7, lane / 2 - 3, 14, 14);

      // Target and settle guides.
      c.setLineDash([3, 3]); c.strokeStyle = dim;
      c.beginPath(); c.moveTo(padX, ty(1)); c.lineTo(w - padX, ty(1)); c.stroke();
      c.beginPath(); c.moveTo(tx(cache.settle), top - 4); c.lineTo(tx(cache.settle), bottom); c.stroke();
      c.setLineDash([]);
      c.strokeStyle = line;
      c.beginPath(); c.moveTo(padX, ty(0)); c.lineTo(w - padX, ty(0)); c.stroke();

      // Curve.
      c.strokeStyle = accent; c.lineWidth = 1.8;
      c.beginPath();
      cache.samples.forEach(function (v, i) {
        var x = tx((i / (cache.samples.length - 1)) * cache.span);
        if (i === 0) { c.moveTo(x, ty(v)); } else { c.lineTo(x, ty(v)); }
      });
      c.stroke();

      // Playhead.
      c.fillStyle = MF.ui.css("--text");
      c.beginPath(); c.arc(tx(tp), ty(prog), 3, 0, Math.PI * 2); c.fill();
    }

    function loop(now) { draw(now); raf = requestAnimationFrame(loop); }

    /* ---------- Controls ---------- */
    function percept() { return S.toPerceptual(phys); }
    function setPercept(d, b) {
      phys = S.fromPerceptual({ duration: d, bounce: b, mass: phys.mass });
      activePreset = null; syncPhysical(); renderChips(); changed();
    }
    var cDur = MF.ui.slider({ id: "sp-dur", label: "Duration", min: 0.1, max: 3, step: 0.01, hardMin: 0.05, hardMax: 10, unit: "s",
      value: percept().duration, onInput: function (v) { setPercept(v, percept().bounce); } });
    var cBounce = MF.ui.slider({ id: "sp-bounce", label: "Bounce", min: -0.9, max: 0.9, step: 0.01, hardMin: -0.95, hardMax: 0.95,
      value: percept().bounce, onInput: function (v) { setPercept(percept().duration, v); } });
    var cVel = MF.ui.slider({ id: "sp-vel", label: "Initial speed", min: -10, max: 10, step: 0.1, decimals: 1, hardMin: -20, hardMax: 20,
      value: velocity, onInput: function (v) { velocity = v; activePreset = null; renderChips(); changed(); } });

    function setPhys(k, v) { phys[k] = v; activePreset = null; syncPercept(); renderChips(); changed(); }
    var cMass = MF.ui.slider({ id: "sp-mass", label: "Mass", min: 0.1, max: 10, step: 0.05, hardMin: 0.01, hardMax: 100,
      value: phys.mass, onInput: function (v) { setPhys("mass", v); } });
    var cStiff = MF.ui.slider({ id: "sp-stiff", label: "Stiffness", min: 1, max: 1500, step: 1, decimals: 1, hardMin: 0.01, hardMax: 100000,
      value: phys.stiffness, onInput: function (v) { setPhys("stiffness", v); } });
    var cDamp = MF.ui.slider({ id: "sp-damp", label: "Damping", min: 0, max: 120, step: 0.1, decimals: 1, hardMin: 0, hardMax: 10000,
      value: phys.damping, onInput: function (v) { setPhys("damping", v); } });

    function syncPercept() { var p = percept(); cDur.set(p.duration); cBounce.set(p.bounce); }
    function syncPhysical() { cMass.set(phys.mass); cStiff.set(phys.stiffness); cDamp.set(phys.damping); }
    function syncControls() { syncPercept(); syncPhysical(); cVel.set(velocity); }

    var advanced = el("details", { class: "advanced" }, [el("summary", { text: "Physical controls" }), cMass, cStiff, cDamp]);
    var replaceBox = el("input", { type: "checkbox", id: "sp-replace", onchange: function () { replace = replaceBox.checked; renderTargets(); } });

    /* ---------- Targets and actions ---------- */
    var targetsBox = el("div", { class: "targets", "aria-live": "polite" });
    var bApply = el("button", { class: "btn primary", type: "button", onclick: apply }, ["Apply spring"]);
    var bBake = el("button", { class: "btn", type: "button", title: "Turn the spring into plain keyframes", onclick: bake }, ["Bake"]);
    var bRemove = el("button", { class: "btn", type: "button", title: "Remove the spring and return to the original keyframes", onclick: removeRig }, ["Remove"]);
    var bSave = el("button", { class: "btn", type: "button", onclick: toggleSave }, ["Save"]);
    var saveRow = null;

    function renderTargets() {
      var t = springTargets(ctx.selection(), replace);
      targetsBox.textContent = "";
      var n = t.ok.length;
      targetsBox.appendChild(el("div", { class: "head" + (n ? "" : " none") },
        [n ? "Applies to " + n + " propert" + (n === 1 ? "y" : "ies") : "Select keyframed properties (two or more keyframes)"]));
      var ul = el("ul");
      t.ok.forEach(function (p) { ul.appendChild(el("li", { text: p.layerName + " › " + p.name + (p.hasRig ? " (update spring)" : "") })); });
      t.skipped.forEach(function (s) { ul.appendChild(el("li", {}, [s.name + " ", el("span", { class: "why", text: "— " + s.why })])); });
      if (ul.childNodes.length) { targetsBox.appendChild(ul); }
      bApply.disabled = n === 0;
      var rigged = rigTargets().length > 0;
      bBake.disabled = !rigged;
      bRemove.disabled = !rigged;
    }

    function rigTargets() {
      var sel = ctx.selection();
      return (sel && sel.props ? sel.props : []).filter(function (p) { return p.hasRig; })
        .map(function (p) { return { layerIndex: p.layerIndex, path: p.path }; });
    }

    function busy(on) { if (on) { bApply.disabled = true; bBake.disabled = true; bRemove.disabled = true; } }

    function apply() {
      var t = springTargets(ctx.selection(), replace).ok;
      if (!t.length) { return; }
      busy(true);
      MF.host.call("mfApplySpring", {
        targets: MF.rig.applyPayload(t, phys, velocity),
        replaceExpressions: replace,
        legacyNames: MF.rig.LEGACY_SLIDERS
      }).then(function (r) {
        MF.ui.toast(MF.ui.report("Spring applied to", r.applied, "property", "properties", r.skipped), r.skipped.length ? "warn" : "ok");
      }).catch(function (e) { MF.ui.toast(e.message, "bad"); })
        .then(function () { busy(false); ctx.refresh(); });
    }

    function bake() {
      if (MF.license && MF.license.featureLocked("bake")) {
        MF.ui.toast("Bake is part of MotionForge Pro. The spring itself works in the free edition; Pro turns it into plain keyframes. Get Pro in the Library tab.", "warn");
        return;
      }
      busy(true);
      MF.host.call("mfBakeSpring", { legacyNames: MF.rig.LEGACY_SLIDERS, targets: rigTargets(), tail: Math.max(1, cache.settle + 0.2) })
        .then(function (r) {
          MF.ui.toast(MF.ui.report("Baked", r.baked, "property", "properties", r.skipped) + (r.baked ? " One keyframe per frame; unused spring sliders were removed." : ""), r.skipped.length ? "warn" : "ok");
        }).catch(function (e) { MF.ui.toast(e.message, "bad"); })
        .then(function () { busy(false); ctx.refresh(); });
    }

    function removeRig() {
      busy(true);
      MF.host.call("mfRemoveSpring", { legacyNames: MF.rig.LEGACY_SLIDERS, targets: rigTargets() })
        .then(function (r) {
          MF.ui.toast(MF.ui.report("Removed the spring from", r.removed, "property", "properties", r.skipped), "ok");
        }).catch(function (e) { MF.ui.toast(e.message, "bad"); })
        .then(function () { busy(false); ctx.refresh(); });
    }

    function toggleSave() {
      if (saveRow) { saveRow.remove(); saveRow = null; return; }
      var input = el("input", { type: "text", placeholder: "Preset name", maxlength: "60", "aria-label": "Preset name" });
      var ok = el("button", { class: "btn", type: "button", onclick: doSave }, ["Save preset"]);
      function doSave() {
        var p = percept();
        var r = MF.store.add(input.value || "My spring", "spring", {
          duration: MF.ui.round(p.duration, 4), bounce: MF.ui.round(p.bounce, 4), velocity: velocity, mass: phys.mass
        });
        if (!r.ok) { MF.ui.toast(r.errors.join(" "), "bad"); return; }
        MF.ui.toast("Saved “" + (input.value || "My spring") + "” to your presets.", "ok");
        saveRow.remove(); saveRow = null; renderChips();
      }
      input.addEventListener("keydown", function (e) { if (e.key === "Enter") { doSave(); } if (e.key === "Escape") { toggleSave(); } });
      saveRow = el("div", { class: "save-row" }, [input, ok]);
      actions.parentNode.insertBefore(saveRow, actions);
      input.focus();
    }

    function changed() { recompute(); }

    /* ---------- Layout ---------- */
    var actions = el("div", { class: "actions" }, [bApply, bBake, bRemove, bSave]);
    root.appendChild(el("div", { class: "section" }, [el("div", { class: "section-title", text: "Presets" }), chipsBox]));
    root.appendChild(el("div", { class: "section" }, [preview]));
    root.appendChild(el("div", { class: "section" }, [
      el("div", { class: "section-title", text: "Spring" }), cDur, cBounce, cVel, advanced,
      el("label", { class: "check", for: "sp-replace" }, [replaceBox, "Replace existing expressions"])
    ]));
    root.appendChild(el("div", { class: "section" }, [
      targetsBox,
      el("p", { class: "hint", text: "Each property gets its own MF sliders in Effect Controls (for example \u201cMF Position Stiffness\u201d). Edit them there anytime." })
    ]));
    root.appendChild(actions);

    renderChips(); recompute(); renderTargets();
    raf = requestAnimationFrame(loop);
    var unsub = MF.store.onChange(renderChips);

    return {
      onSelection: function () { renderTargets(); recompute(); },
      apply: function () { if (!bApply.disabled) { apply(); } },
      use: usePreset,
      unmount: function () { cancelAnimationFrame(raf); unsub(); }
    };
  }

  MF.modules = MF.modules || [];
  MF.modules.push({ id: "springs", label: "Springs", mount: mount, _targets: springTargets });
})(window.MF);
