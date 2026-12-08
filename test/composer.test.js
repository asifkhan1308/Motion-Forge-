"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const acorn = require("acorn");
const composer = require("../core/composer.js");

test("Composer ships 54 unique presets across 6 specialized categories with filtering", () => {
  assert.equal(composer.PRESETS.length, 54);
  assert.equal(composer.CATEGORIES.length, 7); /* All + 6 categories */
  const ids = new Set();
  const catCounts = {};
  for (const p of composer.PRESETS) {
    assert.ok(!ids.has(p.id), `duplicate id ${p.id}`);
    ids.add(p.id);
    assert.ok(p.name && p.desc, `missing metadata on ${p.id}`);
    catCounts[p.category] = (catCounts[p.category] || 0) + 1;
  }
  assert.equal(catCounts["tr-2d"], 12);
  assert.equal(catCounts["tr-3d"], 10);
  assert.equal(catCounts["text"], 10);
  assert.equal(catCounts["effects"], 8);
  assert.equal(catCounts["accents"], 8);
  assert.equal(catCounts["camera"], 6);

  const favFiltered = composer.filterPresets(composer.PRESETS, { category: "favorites", favorites: { "ac-2d-overshoot-slide": true } });
  assert.equal(favFiltered.length, 1);
  const queryFiltered = composer.filterPresets(composer.PRESETS, { query: "flip" });
  assert.ok(queryFiltered.length >= 2);
});

test("Overshoot evaluator, Anchor Point Mover, Layer Shifter, and Wingman math are accurate", () => {
  assert.equal(composer.evalOvershootOffset(0, 28), 1);
  assert.equal(composer.evalOvershootOffset(1, 28), 0);
  const midOvershoot = composer.evalOvershootOffset(0.35, 36);
  assert.ok(midOvershoot < 0, `expected elastic overshoot past 0, got ${midOvershoot}`);

  /* Anchor Point Mover: moving anchor from (0,0) to center (200,120) at 150% scale shifts pos by +300,+180 */
  const moved = composer.computeAnchorMove({ left: 0, top: 0, width: 400, height: 240 }, [0, 0], [960, 540], [150, 150], 0.5, 0.5);
  assert.deepEqual(moved.anchor, [200, 120]);
  assert.deepEqual(moved.position, [1260, 720]);

  /* Layer Shifter */
  const fwd = composer.computeLayerShift(4, { stepFrames: 3, fps: 30, baseTime: 0, order: "forward" });
  assert.deepEqual(fwd.startTimes, [0, 0.1, 0.2, 0.3]);
  const rev = composer.computeLayerShift(4, { stepFrames: 3, fps: 30, baseTime: 0, order: "reverse" });
  assert.deepEqual(rev.startTimes, [0.3, 0.2, 0.1, 0]);
  const ctr = composer.computeLayerShift(3, { stepFrames: 3, fps: 30, baseTime: 0, order: "center" });
  assert.equal(ctr.startTimes[1], 0);
  assert.ok(ctr.startTimes[0] > 0 && ctr.startTimes[2] > 0);

  /* Wingman curve */
  const wm = composer.wingmanToCurve(80, 25);
  assert.ok(wm.inInfluence > wm.outInfluence);
  assert.equal(wm.curve.length, 4);
});

test("Composer marker-driven expressions, continuous effect expressions, and standalone .jsx parse as strict ES3", () => {
  for (const propKey of ["position", "scale", "rotation", "opacity", "blur"]) {
    const expr = composer.buildMarkerExpression(propKey, { slot: "both", direction: "up" });
    assert.doesNotThrow(() => acorn.parse(expr, { ecmaVersion: 3 }), `ES3 parse failed for marker expr ${propKey}`);
    assert.ok(expr.includes("MF IN") && expr.includes("MF OUT"));
  }
  const fxPresets = composer.filterPresets(composer.PRESETS, { category: "effects" });
  for (const fx of fxPresets) {
    const expr = composer.buildEffectExpression(fx.id);
    assert.doesNotThrow(() => acorn.parse(expr, { ecmaVersion: 3 }), `ES3 parse failed for effect ${fx.id}`);
  }

  const p = composer.getPreset("ac-3d-flip-x");
  const payload = composer.buildApplyPayload(p, { engineMode: "marker-rig", durationIn: 0.7, durationOut: 0.6, overshoot: 24 }, "both");
  assert.equal(payload.slot, "both");
  assert.equal(payload.threeD, true);
  assert.ok(payload.sliders.length >= 6);
  assert.ok(payload.expressions.position && payload.expressions.rotateX && payload.expressions.opacity);

  const jsx = composer.exportStandaloneJsx(payload);
  assert.doesNotThrow(() => acorn.parse(jsx, { ecmaVersion: 3 }), "Standalone Composer .jsx must be strict ES3");
  assert.ok(jsx.includes("MF IN") && jsx.includes("MF OUT") && jsx.includes("app.beginUndoGroup"));
});

test("Advanced easing modes (spring, expo, back, elastic, bezier) and anticipation evaluate cleanly", () => {
  for (const em of composer.EASING_MODES) {
    const cfg = { easingMode: em.id, overshoot: 28, anticipation: 0, bezier: [0.16, 1, 0.3, 1] };
    assert.equal(composer.evalCurveOffset(0, cfg), 1);
    assert.equal(composer.evalCurveOffset(1, cfg), 0);
    assert.ok(Number.isFinite(composer.evalCurveOffset(0.4, cfg)));
  }
  const withAnt = composer.evalCurveOffset(0.12, { easingMode: "expo", anticipation: 25 });
  const noAnt = composer.evalCurveOffset(0.12, { easingMode: "expo", anticipation: 0 });
  assert.ok(withAnt > noAnt, "anticipation should wind offset backward before launch");
});

test("buildStackPayload compiles independent IN + FX + OUT slots with overrides into strict ES3", () => {
  const inCfg = composer.createSlotConfig(composer.getPreset("ac-2d-squash-stretch"));
  inCfg.easingMode = "bezier";
  inCfg.bezier = [0.22, 1.25, 0.36, 1];
  inCfg.anticipation = 15;
  inCfg.blur = 18;
  inCfg.posterizeFps = 12;

  const fxCfg = composer.createSlotConfig(composer.getPreset("ac-fx-levitate"));
  fxCfg.frequency = 0.8;
  fxCfg.amplitude = 16;

  const outCfg = composer.createSlotConfig(composer.getPreset("ac-3d-flip-y"));
  outCfg.duration = 0.5;
  outCfg.offsetZ = -300;

  const stackPayload = composer.buildStackPayload(
    { in: inCfg, fx: fxCfg, out: outCfg },
    { engineMode: "marker-rig", expressionOverrides: { opacity: "value * 0.9;" } }
  );
  assert.equal(stackPayload.slot, "both");
  assert.equal(stackPayload.threeD, true);
  assert.equal(stackPayload.expressions.opacity, "value * 0.9;");
  assert.ok(stackPayload.expressions.position && stackPayload.expressions.scale && stackPayload.expressions.rotateY && stackPayload.expressions.blur);

  for (const [k, code] of Object.entries(stackPayload.expressions)) {
    assert.doesNotThrow(() => acorn.parse(code, { ecmaVersion: 3 }), `Stack ES3 parse failed on ${k}`);
  }
  const jsx = composer.exportStandaloneJsx(stackPayload);
  assert.doesNotThrow(() => acorn.parse(jsx, { ecmaVersion: 3 }), "Multi-slot JSX export must be strict ES3");
  assert.ok(jsx.includes("posterizeTime(12)"));
});

test("Custom Preset creation and JSON Pack export/import round-trip cleanly", () => {
  const slot = composer.createSlotConfig(composer.getPreset("ac-2d-overshoot-slide"));
  slot.overshoot = 42;
  const custom = composer.createCustomPreset("Bouncy Card Stack", slot, { in: slot, fx: null, out: slot });
  assert.equal(custom.custom, true);
  assert.equal(custom.name, "Bouncy Card Stack");
  assert.equal(custom.defaults.overshoot, 42);

  const json = composer.exportCustomPack([custom]);
  const reimported = composer.importCustomPack(json);
  assert.equal(reimported.length, 1);
  assert.equal(reimported[0].name, "Bouncy Card Stack");
  assert.equal(reimported[0].recipe.in.overshoot, 42);
});

