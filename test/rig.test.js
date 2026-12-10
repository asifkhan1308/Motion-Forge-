"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const acorn = require("acorn");
const spring = require("../core/spring.js");
const rig = require("../core/rig.js");

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const NAMES = rig.sliderNames("Position");

/*
 * Minimal After Effects expression environment: numKeys, key(i), time,
 * value and effect(name)(prop). Runs the generated rig exactly as text.
 */
function runRig(keys, sliders, now, names = NAMES, expr = rig.springExpression(names)) {
  const map = {
    [names.mass]: sliders.mass, [names.stiffness]: sliders.stiffness,
    [names.damping]: sliders.damping, [names.velocity]: sliders.velocity
  };
  const ctx = {
    time: now,
    numKeys: keys.length,
    value: keys.length ? keys[0].v : 0,
    key: (i) => ({ time: keys[i - 1].t, value: keys[i - 1].v }),
    effect: (name) => {
      if (!(name in map)) throw new Error(`Missing slider: ${name}`);
      return (prop) => { assert.equal(prop, 1, "slider read by index, not by its English name"); return { value: map[name] }; };
    },
    Math
  };
  return vm.runInNewContext(expr, ctx);
}

test("rig expression is valid ES3 (legacy ExtendScript engine) and modern JS", () => {
  assert.doesNotThrow(() => acorn.parse(rig.springExpression(NAMES), { ecmaVersion: 3 }));
  assert.doesNotThrow(() => acorn.parse(rig.springExpression(NAMES), { ecmaVersion: 2018 }));
});

test("rig names its sliders on line 2 and reads exactly those", () => {
  const expr = rig.springExpression(NAMES);
  assert.ok(rig.isRig(expr));
  assert.deepEqual(rig.rigSliders(expr), ["MF Position Mass", "MF Position Stiffness", "MF Position Damping", "MF Position Speed"]);
  assert.ok(!rig.isRig("wiggle(2, 10)"));
  assert.deepEqual(rig.rigSliders("wiggle(2, 10)"), []);
});

test("v1 rigs (no slider header) map to the shared legacy sliders", () => {
  assert.deepEqual(rig.rigSliders("// MotionForge spring rig v1\nvar x = 1;"), rig.LEGACY_SLIDERS);
});

test("slider names with quotes or unicode still produce a valid expression", () => {
  const n = rig.sliderNames('Card "hero" é');
  const p = rig.sliderValues({ duration: 0.5, bounce: 0.1 });
  assert.doesNotThrow(() => acorn.parse(rig.springExpression(n), { ecmaVersion: 3 }));
  assert.equal(runRig([{ t: 0, v: 0 }, { t: 1, v: 10 }], p, 5, n), 10);
});

test("labels are unique per layer: name, then parent group, then path", () => {
  const t = [
    { layerIndex: 1, name: "Position", parentName: "Transform", path: [2, 2] },
    { layerIndex: 1, name: "Opacity", parentName: "Rectangle 1", path: [1, 1, 2, 7] },
    { layerIndex: 1, name: "Opacity", parentName: "Ellipse 1", path: [1, 2, 2, 7] },
    { layerIndex: 1, name: "Scale", parentName: "Group", path: [1, 3, 2, 3] },
    { layerIndex: 1, name: "Scale", parentName: "Group", path: [1, 4, 2, 3] },
    { layerIndex: 2, name: "Position", parentName: "Transform", path: [2, 2] }
  ];
  assert.deepEqual(rig.labels(t), ["Position", "Rectangle 1 Opacity", "Ellipse 1 Opacity", "Scale 1.3.2.3", "Scale 1.4.2.3", "Position"]);
});

test("apply payload gives every property its own sliders and expression", () => {
  const targets = [
    { layerIndex: 1, name: "Position", parentName: "Transform", path: [2, 2] },
    { layerIndex: 1, name: "Scale", parentName: "Transform", path: [2, 6] }
  ];
  const phys = spring.fromPerceptual({ duration: 0.5, bounce: 0.2 });
  const pl = rig.applyPayload(targets, phys, 1.5);
  assert.equal(pl.length, 2);
  assert.deepEqual(pl[1].sliders.map((s) => s.name), ["MF Scale Mass", "MF Scale Stiffness", "MF Scale Damping", "MF Scale Speed"]);
  assert.equal(pl[0].sliders[3].value, 1.5);
  close(pl[0].sliders[1].value, phys.stiffness, 1e-12, "stiffness");
  assert.ok(pl[1].expression.includes('"MF Scale Stiffness"'));
  assert.ok(!pl[1].expression.includes('"MF Position Stiffness"'));
});

test("rig output equals the core preview frame by frame (1D)", () => {
  const p = rig.sliderValues({ duration: 0.5, bounce: 0.3 });
  const keys = [{ t: 0.5, v: 10 }, { t: 1.2, v: 250 }, { t: 2.0, v: 80 }];
  for (let f = 0; f <= 120; f++) {
    const t = f / 30;
    close(runRig(keys, p, t), spring.evaluateChain(keys, p, 0, t), 1e-9, `frame ${f}`);
  }
});

test("rig output equals the core preview for Position arrays with initial velocity", () => {
  const p = rig.sliderValues({ duration: 0.7, bounce: 0.15, velocity: 2.5 });
  const keys = [{ t: 0, v: [960, 540] }, { t: 1, v: [200, 300] }];
  for (let f = 0; f <= 60; f++) {
    const a = runRig(keys, p, f / 24), b = spring.evaluateChain(keys, p, 2.5, f / 24);
    close(a[0], b[0], 1e-9, `x f${f}`);
    close(a[1], b[1], 1e-9, `y f${f}`);
  }
});

test("rig output matches an independent RK4 simulation", () => {
  const p = { mass: 1.5, stiffness: 160, damping: 9, velocity: 0 };
  const keys = [{ t: 0, v: 0 }, { t: 5, v: 100 }];
  let x = -100, v = 0, t = 0;
  const dt = 1e-4, acc = (x, v) => (-p.stiffness * x - p.damping * v) / p.mass;
  for (const target of [0.25, 0.5, 1, 2]) {
    while (t < target - 1e-12) {
      const h = Math.min(dt, target - t);
      const k1x = v, k1v = acc(x, v);
      const k2x = v + 0.5 * h * k1v, k2v = acc(x + 0.5 * h * k1x, v + 0.5 * h * k1v);
      const k3x = v + 0.5 * h * k2v, k3v = acc(x + 0.5 * h * k2x, v + 0.5 * h * k2v);
      const k4x = v + h * k3v, k4v = acc(x + h * k3x, v + h * k3v);
      x += (h / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
      v += (h / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
      t += h;
    }
    close(runRig(keys, p, target), 100 + x, 1e-4, `t=${target}`);
  }
});

test("rig: fewer than two keys, negative times and duplicate key times", () => {
  const p = rig.sliderValues({ duration: 0.5, bounce: 0 });
  assert.equal(runRig([{ t: 0, v: 42 }], p, 1), 42);
  // Keys before the comp start (negative time) still chain correctly.
  const neg = [{ t: -1, v: 0 }, { t: 0.5, v: 100 }];
  close(runRig(neg, p, 0), spring.evaluateChain(neg, p, 0, 0), 1e-9, "negative key time");
  // Two keys at the same instant: no NaN, and the motion still settles on the last key.
  const dup = [{ t: 0, v: 0 }, { t: 1, v: 50 }, { t: 1, v: 80 }];
  for (const tt of [0.99, 1, 1.01, 6]) assert.ok(Number.isFinite(runRig(dup, p, tt)), `t=${tt}`);
  close(runRig(dup, p, 10), 80, 1e-6, "settles on the last key");
});

test("rig survives zero or negative slider input without NaN", () => {
  const r = runRig([{ t: 0, v: 0 }, { t: 1, v: 100 }], { mass: 0, stiffness: 0, damping: -5, velocity: 0 }, 0.5);
  assert.ok(Number.isFinite(r), `got ${r}`);
});
