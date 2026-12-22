/*
 * MotionForge core: the in-After-Effects self-test.
 *
 * Runs the panel's real actions, with the payloads the panel builds, on a
 * scratch comp ("MotionForge Self-Test") and reports each step as pass or
 * fail with the reason. Nothing here touches the user's own comps: every
 * step first selects layers named "Test ..." in the scratch comp.
 *
 * run(deps, opts) -> Promise<report>
 *   deps: { call(fn, args) -> Promise<data>, rig, spring, presets, saas,
 *           composer, expressions, springTargets(sel, replace),
 *           curveTargets(sel), easePayload(targets, curve) }
 *   opts: { cleanup: bool, onStep(result) }
 */
(function (root, factory) {
  var api = factory();
  /* Browser first: with CEP's --mixed-context the page also has Node's `module`. */
  if (typeof window !== "undefined" && window.document) { window.MF = window.MF || {}; window.MF.selfTest = api; }
  else if (typeof module === "object" && module.exports) { module.exports = api; }
  else { root.MF = root.MF || {}; root.MF.selfTest = api; }
})(this, function () {
  "use strict";

  var COMP = "MotionForge Self-Test";

  function check(cond, msg) { if (!cond) { throw new Error(msg); } }
  function near(a, b, tol) { return Math.abs(a - b) <= (tol || 1e-3); }

  /* The steps, in order. Each returns a short detail string, or throws with the reason it failed. */
  function steps(d) {
    var st = {};
    function sel(opts) {
      return d.call("mfSelfTestSelect", opts).then(function () { return d.call("mfGetSelection"); }).then(function (s) {
        check(s && s.comp && s.comp.name === COMP, "the active comp is \"" + (s && s.comp ? s.comp.name : "none") + "\", not the self-test comp");
        return s;
      });
    }
    function testLayers(s) { return (s.layers || []).filter(function (L) { return /^Test /.test(L.name); }); }
    var POS = "ADBE Position", SCALE = "ADBE Scale", OPACITY = "ADBE Opacity";
    /* By match name, so the test works in every After Effects language. */
    var MATCH = { Position: "ADBE Position", Scale: "ADBE Scale", Opacity: "ADBE Opacity" };
    function named(s, n) { return (s.props || []).filter(function (p) { return p.matchName === MATCH[n]; }); }

    return [
      { id: "host", name: "Host answers", run: function () {
        return d.call("mfPing").then(function (r) {
          st.version = r.version;
          return "MotionForge host " + r.version + " in After Effects " + r.appVersion;
        });
      } },
      { id: "setup", name: "Make the scratch comp", critical: true, run: function () {
        return d.call("mfSelfTestCleanup").then(function () { return d.call("mfSelfTestSetup"); }).then(function (r) {
          check(r.layers === 3, "expected 3 layers, got " + r.layers);
          return r.comp + " with Test A, B and C";
        });
      } },
      { id: "selection", name: "Read the selection", critical: true, run: function () {
        return sel({ props: [POS] }).then(function (s) {
          var pos = named(s, "Position");
          check(testLayers(s).length === 3, "expected 3 selected layers, got " + testLayers(s).length);
          check(pos.length === 3, "expected 3 selected Position properties, got " + pos.length);
          pos.forEach(function (p) { check(p.numKeys === 2, p.layerName + " Position has " + p.numKeys + " keyframes, expected 2"); });
          return "3 layers, 3 Position properties with 2 keyframes each";
        });
      } },
      { id: "spring-apply", name: "Springs: apply", run: function () {
        return sel({ props: [POS] }).then(function (s) {
          var t = d.springTargets(s, false).ok;
          check(t.length === 3, "Springs found " + t.length + " targets, expected 3");
          var phys = d.spring.fromPerceptual(d.presets.BUILT_IN[0].params);
          return d.call("mfApplySpring", { targets: d.rig.applyPayload(t, phys, 0), replaceExpressions: false, legacyNames: d.rig.LEGACY_SLIDERS });
        }).then(function (r) {
          check(r.applied === 3, "applied to " + r.applied + " properties" + skippedText(r));
          return sel({ props: [POS] });
        }).then(function (s) {
          var rigged = named(s, "Position").filter(function (p) { return p.hasRig; }).length;
          check(rigged === 3, "only " + rigged + " of 3 properties show the spring rig afterwards");
          return "spring rig on 3 Position properties";
        });
      } },
      { id: "spring-bake", name: "Springs: bake", run: function () {
        return sel({ props: [POS] }).then(function (s) {
          var targets = named(s, "Position").filter(function (p) { return p.hasRig; }).map(function (p) { return { layerIndex: p.layerIndex, path: p.path }; });
          check(targets.length === 3, "no rigged properties to bake");
          return d.call("mfBakeSpring", { legacyNames: d.rig.LEGACY_SLIDERS, targets: targets, tail: 1.2 });
        }).then(function (r) {
          check(r.baked === 3, "baked " + r.baked + " properties" + skippedText(r));
          return sel({ props: [POS] });
        }).then(function (s) {
          var pos = named(s, "Position");
          pos.forEach(function (p) {
            check(!p.hasRig, p.layerName + " still has the rig after baking");
            check(p.numKeys > 10, p.layerName + " has only " + p.numKeys + " keyframes after baking");
          });
          return "baked to " + pos[0].numKeys + " keyframes per property";
        });
      } },
      { id: "spring-remove", name: "Springs: remove", run: function () {
        var t;
        return sel({ props: [SCALE] }).then(function (s) {
          t = d.springTargets(s, false).ok;
          check(t.length === 3, "Springs found " + t.length + " Scale targets, expected 3");
          return d.call("mfApplySpring", { targets: d.rig.applyPayload(t, d.spring.fromPerceptual(d.presets.BUILT_IN[0].params), 0), replaceExpressions: false, legacyNames: d.rig.LEGACY_SLIDERS });
        }).then(function () {
          return d.call("mfRemoveSpring", { legacyNames: d.rig.LEGACY_SLIDERS, targets: t.map(function (p) { return { layerIndex: p.layerIndex, path: p.path }; }) });
        }).then(function (r) {
          check(r.removed === 3, "removed from " + r.removed + " properties" + skippedText(r));
          return sel({ props: [SCALE] });
        }).then(function (s) {
          named(s, "Scale").forEach(function (p) {
            check(!p.hasRig && !p.hasOtherExpression, p.layerName + " Scale still has an expression");
            check(p.numKeys === 2, p.layerName + " Scale has " + p.numKeys + " keyframes, expected the original 2");
          });
          return "Scale back to its 2 original keyframes";
        });
      } },
      { id: "curve", name: "Curves: apply ease", run: function () {
        var curve = [0.16, 1, 0.3, 1];
        return sel({ props: [SCALE], keys: true }).then(function (s) {
          var t = d.curveTargets(s);
          check(t.segments === 3, "Curves found " + t.segments + " segments, expected 3");
          return d.call("mfApplyEase", { targets: d.easePayload(t, curve).targets });
        }).then(function (r) {
          check(r.changed >= 6, "changed " + r.changed + " keyframes, expected 6" + skippedText(r));
          return sel({ props: [SCALE], keys: true });
        }).then(function (s) {
          var k = named(s, "Scale")[0].keys[0], inf = k.outEase && k.outEase[0] ? k.outEase[0].influence : -1;
          check(inf > 10 && inf < 25, "first keyframe's outgoing influence is " + inf + "%, expected about 16%");
          return "Expo Out on 6 keyframes (influence " + Math.round(inf) + "%)";
        });
      } },
      { id: "align", name: "Layers: align and distribute", run: function () {
        return sel({}).then(function () {
          return d.call("mfLtAlign", { edge: "top", to: "selection" });
        }).then(function (r) {
          check(r.aligned === 3, "aligned " + r.aligned + " layers" + skippedText(r));
          return d.call("mfLtDistribute", { axis: "x", mode: "gaps" });
        }).then(function (r) {
          check(r.distributed === 3, "distributed " + r.distributed + " layers" + skippedText(r));
          return "3 layers aligned top, gaps " + Math.round(r.gap) + " px";
        });
      } },
      { id: "sequence", name: "Layers: sequence and trim", run: function () {
        return sel({}).then(function () {
          return d.call("mfLtSequence", { mode: "stagger", step: 0.2, order: "top", from: "playhead" });
        }).then(function (r) {
          check(r.sequenced === 3, "sequenced " + r.sequenced + " layers" + skippedText(r));
          return sel({});
        }).then(function (s) {
          var ins = testLayers(s).sort(function (a, b) { return a.index - b.index; }).map(function (L) { return L.inPoint; });
          check(near(ins[0], 0) && near(ins[1], 0.2) && near(ins[2], 0.4), "in points are " + ins.join(", ") + ", expected 0, 0.2, 0.4");
          return d.call("mfLtTrim", { to: "workArea" });
        }).then(function (r) {
          check(r.trimmed === 3, "trimmed " + r.trimmed + " layers" + skippedText(r));
          return "staggered 0.2 s, trimmed to the work area";
        });
      } },
      { id: "rename", name: "Layers: rename and null", run: function () {
        return sel({}).then(function () {
          return d.call("mfLtRename", { base: "Test ##" });
        }).then(function (r) {
          check(r.renamed === 3 && r.names.join() === "Test 01,Test 02,Test 03", "names are " + (r.names || []).join(", "));
          return sel({});
        }).then(function () {
          return d.call("mfLtNullAtCenter", { parent: true });
        }).then(function (r) {
          check(r.parented === 3, "parented " + r.parented + " layers" + skippedText(r));
          st.nullName = r.name;
          return "Test 01–03, parented to \"" + r.name + "\"";
        });
      } },
      { id: "expression", name: "Expressions: apply and remove", run: function () {
        var item = d.expressions.BUILT_IN[0];
        return sel({ props: [OPACITY] }).then(function () {
          var c = d.expressions.compileExpression(item, d.expressions.defaultParamsFor(item), { attachSliders: true });
          return d.call("mfApplyExpression", { name: item.name, expression: c.expression, sliders: c.sliders, targetProp: "auto", replaceExpressions: true });
        }).then(function (r) {
          check(r.applied >= 1, "applied to " + r.applied + " properties" + skippedText(r));
          return sel({ props: [OPACITY] });
        }).then(function (s) {
          var withExpr = named(s, "Opacity").filter(function (p) { return p.hasOtherExpression || p.hasRig; }).length;
          check(withExpr >= 1, "no Opacity property shows an expression afterwards");
          return d.call("mfRemoveExpression", { targetProp: "auto" });
        }).then(function (r) {
          check(r.removed >= 1, "removed from " + r.removed + " properties" + skippedText(r));
          return item.name + " applied and removed";
        });
      } },
      { id: "saas", name: "SaaS Kit: drop, edit, duplicate, remove", run: function () {
        var S = d.saas, preset = S.PRESETS.filter(function (p) { return p.type === "component"; })[0];
        var settings = S.defaultSettings(preset, S.defaultBrandTheme()), inst;
        return sel({}).then(function () {
          return d.call("mfApplySaasPreset", S.buildApplyPayload(preset, settings, { mode: "component", startTime: 0 }));
        }).then(function (r) {
          check(r.instance && r.instance.instanceId, "no instance came back");
          inst = r.instance;
          var next = JSON.parse(JSON.stringify(settings));
          next.delay = 0.3;
          var args = S.buildApplyPayload(preset, next, { mode: "component", startTime: 0 });
          args.instanceId = inst.instanceId;
          args.settings = next;
          return d.call("mfUpdateSaasLayer", args);
        }).then(function (r) {
          check(r.instance && near(r.instance.startTime, 0.3), "after the edit the layer starts at " + (r.instance && r.instance.startTime) + " s, expected 0.3");
          return d.call("mfDuplicateSaasLayer", { instanceId: inst.instanceId });
        }).then(function () { return d.call("mfGetSelection"); }).then(function (s) {
          check((s.saasLayers || []).length === 2, "expected 2 SaaS layers after duplicating, found " + (s.saasLayers || []).length);
          return d.call("mfAutoSequenceSaas", { gap: 0.35 });
        }).then(function () {
          return d.call("mfRemoveSaasLayer", { instanceId: inst.instanceId });
        }).then(function () { return d.call("mfClearSaasLayers"); }).then(function () { return d.call("mfGetSelection"); }).then(function (s) {
          check((s.saasLayers || []).length === 0, (s.saasLayers || []).length + " SaaS layers left after Clear");
          return preset.name + ": dropped, edited, duplicated, sequenced, removed";
        });
      } },
      { id: "composer", name: "Composer: apply and remove", run: function () {
        var C = d.composer, preset = C.PRESETS[0];
        return sel({}).then(function () {
          return d.call("mfComposerApply", C.buildStackPayload({ in: C.createSlotConfig(preset) }, { engineMode: "keyframes" }));
        }).then(function (r) {
          check((r.applied || 0) >= 1, "applied to " + r.applied + " layers" + skippedText(r));
          return d.call("mfComposerRemove", {});
        }).then(function (r) {
          check((r.removed || 0) >= 1, "removed from " + r.removed + " layers");
          return preset.name + " applied and removed";
        });
      } },
      { id: "anchor", name: "Composer: anchor point to center", run: function () {
        return sel({}).then(function () {
          return d.call("mfMoveAnchorPoint", { ax: 0.5, ay: 0.5, centerInComp: false });
        }).then(function (r) {
          check(r.moved >= 1, "moved " + r.moved + " anchor points" + skippedText(r));
          return r.moved + " anchor points centered";
        });
      } },
      { id: "comp", name: "Comp settings and playhead", run: function () {
        return d.call("mfUpdateCompSettings", { duration: 8 }).then(function () {
          return d.call("mfSetCompTime", { time: 1.5 });
        }).then(function () { return d.call("mfGetSelection"); }).then(function (s) {
          check(near(s.comp.duration, 8, 0.05), "comp is " + s.comp.duration + " s long, expected 8");
          check(near(s.comp.time, 1.5, 0.05), "playhead at " + s.comp.time + " s, expected 1.5");
          return "duration 8 s, playhead 1.5 s";
        });
      } }
    ];
  }

  function skippedText(r) {
    var sk = (r && r.skipped) || [];
    return sk.length ? " (skipped: " + sk.map(function (x) { return x.name + " — " + (x.reason || x.why); }).join("; ") + ")" : "";
  }

  function now() { return (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now(); }

  function run(deps, opts) {
    opts = opts || {};
    var list = steps(deps), results = [], i = 0, aborted = false;
    function next() {
      if (i >= list.length || aborted) { return Promise.resolve(); }
      var s = list[i++], t0 = now();
      return Promise.resolve().then(s.run).then(function (detail) {
        return { id: s.id, name: s.name, ok: true, detail: String(detail || ""), ms: Math.round(now() - t0) };
      }, function (e) {
        if (s.critical) { aborted = true; }
        return { id: s.id, name: s.name, ok: false, detail: (e && e.message) || String(e), ms: Math.round(now() - t0) };
      }).then(function (res) {
        results.push(res);
        if (opts.onStep) { opts.onStep(res, i, list.length); }
        return next();
      });
    }
    return next().then(function () {
      if (!opts.cleanup) { return null; }
      return deps.call("mfSelfTestCleanup").then(function (r) { return r; }, function (e) { return { error: e.message }; });
    }).then(function (cleanup) {
      return { results: results, total: list.length, passed: results.filter(function (r) { return r.ok; }).length, cleanup: cleanup };
    });
  }

  /* Plain-text report to paste into a message. */
  function format(report, env) {
    env = env || {};
    var lines = ["MotionForge self-test", "Date: " + (env.date || new Date().toISOString()),
      "Panel: " + (env.panel || "?") + " · Host: " + (env.host || "?") + " · After Effects: " + (env.ae || "?") + " · OS: " + (env.os || "?"),
      "Result: " + report.passed + " of " + report.total + " passed", ""];
    report.results.forEach(function (r) {
      lines.push((r.ok ? "PASS " : "FAIL ") + r.name + " — " + r.detail + " (" + r.ms + " ms)");
    });
    if (report.results.length < report.total) { lines.push("STOP  the remaining " + (report.total - report.results.length) + " steps did not run because a required step failed"); }
    if (report.cleanup) { lines.push("", report.cleanup.error ? "Cleanup failed: " + report.cleanup.error : "Cleanup removed " + report.cleanup.removed + " test items"); }
    return lines.join("\n");
  }

  return { run: run, format: format, steps: steps, COMP: COMP };
});
