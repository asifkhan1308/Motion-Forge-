"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const spring = require("../core/spring.js");
const easing = require("../core/easing.js");
const sequence = require("../core/sequence.js");
const presets = require("../core/presets.js");

/* Independent reference: integrate m x'' + c x' + k x = 0 with RK4. */
function rk4(m, k, c, x0, v0, T, dt = 1e-4) {
  let x = x0, v = v0;
  const acc = (x, v) => (-k * x - c * v) / m;
  for (let t = 0; t < T - 1e-12; t += dt) {
    const h = Math.min(dt, T - t);
    const k1x = v, k1v = acc(x, v);
    const k2x = v + 0.5 * h * k1v, k2v = acc(x + 0.5 * h * k1x, v + 0.5 * h * k1v);
    const k3x = v + 0.5 * h * k2v, k3v = acc(x + 0.5 * h * k2x, v + 0.5 * h * k2v);
    const k4x = v + h * k3v, k4v = acc(x + h * k3x, v + h * k3v);
    x += (h / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
    v += (h / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
  }
  return { x, v };
}

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

test("basis is the identity at t = 0", () => {
  assert.deepEqual(spring.mfSpringBasis(10, 0.5, 0), [1, 0, 0, 1]);
});

test("closed form matches RK4 in every damping regime", () => {
  for (const z of [0, 0.2, 0.7, 0.99995, 0.9999995, 1.0, 1.0000005, 1.00005, 1.5, 3]) {
    const m = 1.3, k = 90;
    const c = z * 2 * Math.sqrt(k * m);
    const { w, z: zz } = spring.params({ mass: m, stiffness: k, damping: c });
    for (const T of [0.05, 0.2, 0.5, 1.3]) {
      const x0 = -2.5, v0 = 7;
      const b = spring.mfSpringBasis(w, zz, T);
      const ref = rk4(m, k, c, x0, v0, T);
      close(x0 * b[0] + v0 * b[1], ref.x, 1e-6, `x z=${z} T=${T}`);
      close(x0 * b[2] + v0 * b[3], ref.v, 1e-5, `v z=${z} T=${T}`);
    }
  }
});

test("perceptual controls round-trip and map bounce to damping ratio", () => {
  for (const p of [{ duration: 0.5, bounce: 0 }, { duration: 0.8, bounce: 0.4 }, { duration: 1.2, bounce: -0.5 }]) {
    const back = spring.toPerceptual(spring.fromPerceptual(p));
    close(back.duration, p.duration, 1e-9, "duration");
    close(back.bounce, p.bounce, 1e-9, "bounce");
  }
  close(spring.params(spring.fromPerceptual({ duration: 0.5, bounce: 0.3 })).z, 0.7, 1e-9, "z = 1 - bounce");
  const heavy = spring.fromPerceptual({ duration: 0.8, bounce: 0.25, mass: 3 });
  assert.equal(heavy.mass, 3);
  const hb = spring.toPerceptual(heavy);
  close(hb.duration, 0.8, 1e-9, "duration kept with mass 3");
  close(hb.bounce, 0.25, 1e-9, "bounce kept with mass 3");
});

test("no-bounce springs never overshoot; bouncy ones do", () => {
  close(spring.overshoot(spring.fromPerceptual({ duration: 0.5, bounce: 0 }), 0), 0, 1e-6, "critical");
  assert.ok(spring.overshoot(spring.fromPerceptual({ duration: 0.5, bounce: 0.5 }), 0) > 0.1);
});

test("settle time is finite and grows with duration", () => {
  const a = spring.settleTime(spring.fromPerceptual({ duration: 0.4, bounce: 0.1 }), 0);
  const b = spring.settleTime(spring.fromPerceptual({ duration: 0.8, bounce: 0.1 }), 0);
  assert.ok(a > 0 && a < 2, `a=${a}`);
  close(b / a, 2, 0.05, "settle scales with duration");
});

test("progress runs from 0 and converges to 1", () => {
  const phys = spring.fromPerceptual({ duration: 0.5, bounce: 0.2 });
  assert.equal(spring.progress(phys, 0, 0), 0);
  close(spring.progress(phys, 0, 5), 1, 1e-6, "end");
});

test("chain: one segment matches RK4 from rest", () => {
  const phys = { mass: 1, stiffness: 200, damping: 10 };
  const keys = [{ t: 1, v: 100 }, { t: 3, v: 400 }];
  for (const T of [0.1, 0.4, 1.5]) {
    const ref = rk4(1, 200, 10, 100 - 400, 0, T);
    close(spring.evaluateChain(keys, phys, 0, 1 + T), 400 + ref.x, 1e-4, `T=${T}`);
  }
  assert.equal(spring.evaluateChain(keys, phys, 0, 0.5), 100, "before first key");
});

test("chain carries position and velocity across a keyframe boundary", () => {
  const phys = { mass: 1, stiffness: 120, damping: 6 };
  const keys = [{ t: 0, v: 0 }, { t: 0.3, v: 100 }, { t: 2, v: -50 }];
  const just = (t) => spring.evaluateChain(keys, phys, 0, t);
  close(just(0.3 - 1e-6), just(0.3 + 1e-6), 1e-3, "position continuous");
  const vBefore = (just(0.3 - 1e-6) - just(0.3 - 2e-6)) / 1e-6;
  const vAfter = (just(0.3 + 2e-6) - just(0.3 + 1e-6)) / 1e-6;
  close(vBefore, vAfter, 0.5, "velocity continuous");
  // Second segment equals RK4 started from the carried state.
  const s1 = rk4(1, 120, 6, 0 - 100, 0, 0.3);
  const s2 = rk4(1, 120, 6, (100 + s1.x) - (-50), s1.v, 0.5);
  close(just(0.8), -50 + s2.x, 1e-3, "segment 2");
  close(just(20), -50, 1e-6, "settles on last key");
});

test("chain works on arrays (Position, Scale, colour)", () => {
  const phys = spring.fromPerceptual({ duration: 0.5, bounce: 0.2 });
  const keys = [{ t: 0, v: [0, 0, 0] }, { t: 1, v: [100, -40, 10] }];
  const v = spring.evaluateChain(keys, phys, 0, 0.2);
  const p = spring.progress(phys, 0, 0.2);
  close(v[0], 100 * p, 1e-9, "x");
  close(v[1], -40 * p, 1e-9, "y");
  close(v[2], 10 * p, 1e-9, "z");
});

test("initial velocity scales with the distance to travel", () => {
  const phys = spring.fromPerceptual({ duration: 0.6, bounce: 0 });
  const a = spring.evaluateChain([{ t: 0, v: 0 }, { t: 9, v: 10 }], phys, 3, 0.05) / 10;
  const b = spring.evaluateChain([{ t: 0, v: 0 }, { t: 9, v: 500 }], phys, 3, 0.05) / 500;
  close(a, b, 1e-12, "same normalised motion");
});

test("bezier: endpoints, linear identity, and accuracy", () => {
  const lin = easing.cubicBezier(1 / 3, 1 / 3, 2 / 3, 2 / 3);
  for (const x of [0, 0.1, 0.5, 0.93, 1]) close(lin(x), x, 1e-6, `linear ${x}`);
  const c = [0.42, 0, 0.58, 1];
  const f = easing.cubicBezier(...c);
  for (let i = 1; i < 20; i++) {
    const t = i / 20, u = 1 - t;
    const x = 3 * u * u * t * c[0] + 3 * u * t * t * c[2] + t ** 3;
    const y = 3 * u * u * t * c[1] + 3 * u * t * t * c[3] + t ** 3;
    close(f(x), y, 1e-5, `t=${t}`);
  }
  assert.equal(f(-1), 0);
  assert.equal(f(2), 1);
  assert.ok(easing.cubicBezier(0.34, 1.56, 0.64, 1)(0.6) > 1, "back-out overshoots");
});

test("reverse mirrors a curve in time", () => {
  easing.reverse([0.42, 0, 1, 1]).forEach((v, i) => close(v, [0, 0, 0.58, 1][i], 1e-12, `c${i}`));
});

test("toAeEase: linear gives 33.3% influence at constant speed", () => {
  const r = easing.toAeEase([1 / 3, 1 / 3, 2 / 3, 2 / 3], 300, 2, false);
  close(r.outEase[0].influence, 100 / 3, 1e-9, "out influence");
  close(r.outEase[0].speed, 150, 1e-9, "out speed");
  close(r.inEase[0].speed, 150, 1e-9, "in speed");
});

test("toAeEase: per-dimension for Scale, one ease along the path for Position", () => {
  const s = easing.toAeEase([0.25, 0.1, 0.25, 1], [100, -50], 1, false);
  assert.equal(s.outEase.length, 2);
  close(s.outEase[1].speed, 0.4 * -50, 1e-9, "signed speed per dim");
  const p = easing.toAeEase([0.25, 0.1, 0.25, 1], [30, 40], 1, true);
  assert.equal(p.outEase.length, 1);
  close(p.outEase[0].speed, 0.4 * 50, 1e-9, "path speed");
  assert.equal(easing.toAeEase([0.68, -0.6, 0.32, 1.6], [30, 40], 1, true).approximate, true);
});

test("ease built-in presets are valid curves", () => {
  for (const p of easing.PRESETS) {
    assert.equal(p.curve.length, 4, p.id);
    assert.ok(p.curve[0] >= 0 && p.curve[0] <= 1 && p.curve[2] >= 0 && p.curve[2] <= 1, p.id);
  }
});

test("stagger orders", () => {
  assert.deepEqual(sequence.offsets(4, { stagger: 0.1 }).map((x) => +x.toFixed(6)), [0, 0.1, 0.2, 0.3]);
  assert.deepEqual(sequence.offsets(4, { stagger: 0.1, order: "reverse" }).map((x) => +x.toFixed(6)), [0.3, 0.2, 0.1, 0]);
  assert.deepEqual(sequence.offsets(5, { stagger: 1, order: "center" }), [2, 1, 0, 1, 2]);
  assert.deepEqual(sequence.offsets(5, { stagger: 1, order: "edges" }), [0, 1, 2, 1, 0]);
  const total = sequence.offsets(6, { stagger: 99, totalDuration: 1 });
  close(total[5], 1, 1e-12, "totalDuration overrides stagger");
});

test("random order is a seeded permutation", () => {
  const a = sequence.offsets(8, { stagger: 1, order: "random", seed: 42 });
  const b = sequence.offsets(8, { stagger: 1, order: "random", seed: 42 });
  const c = sequence.offsets(8, { stagger: 1, order: "random", seed: 7 });
  assert.deepEqual(a, b, "same seed, same result");
  assert.notDeepEqual(a, c, "different seed");
  assert.deepEqual([...a].sort((x, y) => x - y), [0, 1, 2, 3, 4, 5, 6, 7], "each slot used once");
});

test("jitter stays reproducible and non-negative", () => {
  const a = sequence.offsets(10, { stagger: 0.1, jitter: 0.5, seed: 3 });
  assert.deepEqual(a, sequence.offsets(10, { stagger: 0.1, jitter: 0.5, seed: 3 }));
  assert.ok(a.every((x) => x >= 0));
});

test("built-in presets validate", () => {
  for (const p of presets.BUILT_IN) assert.deepEqual(presets.validate(p).errors, [], p.id);
});

test("validation rejects bad presets with reasons", () => {
  const r = presets.validate({ schemaVersion: 1, id: "Bad ID", name: "", kind: "spring", params: { duration: 50, bounce: 2 } });
  assert.equal(r.ok, false);
  assert.equal(r.errors.length, 4);
  assert.equal(presets.validate(null).ok, false);
  assert.equal(presets.validate({ schemaVersion: 1, id: "c", name: "C", kind: "curve", params: { curve: [2, 0, 0.5, 1] } }).ok, false);
});

test("library export/import round-trips and filters invalid entries", () => {
  const good = presets.BUILT_IN[0];
  const bad = { schemaVersion: 1, id: "x", name: "X", kind: "spring", params: { duration: -1, bounce: 0 } };
  const text = presets.exportLibrary([good, bad], "2026-12-06T00:00:00Z");
  const r = presets.importLibrary(text);
  assert.deepEqual(r.presets, [good]);
  assert.equal(r.rejected.length, 1);
  assert.equal(presets.importLibrary("{not json").presets.length, 0);
  assert.equal(presets.importLibrary('{"format":"other"}').rejected[0].index, -1);
});

/* ---------- Edge cases (0.2) ---------- */

test("spring: NaN and Infinity never reach the maths", () => {
  const bad = { mass: NaN, stiffness: Infinity, damping: "x" };
  const pr = spring.params(bad);
  assert.ok(Number.isFinite(pr.w) && Number.isFinite(pr.z));
  const ph = spring.fromPerceptual({ duration: NaN, bounce: undefined });
  assert.ok(Number.isFinite(ph.stiffness) && Number.isFinite(ph.damping));
  assert.ok(Number.isFinite(spring.progress(bad, NaN, 0.3)));
  assert.ok(Number.isFinite(spring.settleTime(bad, NaN, -1, 0)));
  assert.equal(spring.evaluateChain([{ t: 0, v: 5 }, { t: 1, v: 9 }], bad, 0, NaN), 5, "NaN time holds the first value");
});

test("spring: perceptual inputs are clamped to safe ranges", () => {
  const p = spring.toPerceptual(spring.fromPerceptual({ duration: 0, bounce: 5 }));
  close(p.duration, 0.05, 1e-9, "duration floor");
  close(p.bounce, 0.95, 1e-9, "bounce ceiling");
});

test("chain: zero-duration segments (two keys at one time) stay finite and continuous", () => {
  const phys = { mass: 1, stiffness: 100, damping: 8 };
  const keys = [{ t: 0, v: 0 }, { t: 1, v: 40 }, { t: 1, v: 100 }];
  const a = spring.evaluateChain(keys, phys, 0, 1 - 1e-7), b = spring.evaluateChain(keys, phys, 0, 1 + 1e-7);
  assert.ok(Number.isFinite(a) && Number.isFinite(b));
  close(a, b, 1e-3, "no jump across the duplicate time");
  close(spring.evaluateChain(keys, phys, 0, 30), 100, 1e-6, "ends on the last key");
});

test("chain: negative key times and times before the first key", () => {
  const phys = spring.fromPerceptual({ duration: 0.5, bounce: 0.1 });
  const keys = [{ t: -2, v: 10 }, { t: -1, v: 20 }];
  assert.equal(spring.evaluateChain(keys, phys, 0, -5), 10);
  close(spring.evaluateChain(keys, phys, 0, 5), 20, 1e-6, "settled");
});

test("easing: non-finite and out-of-range curve values are sanitized", () => {
  assert.deepEqual(easing.sanitize([NaN, 9, -1, -9]), [1 / 3, 3, 0, -2]);
  const f = easing.cubicBezier(NaN, NaN, NaN, NaN);
  close(f(0.5), 0.5, 1e-6, "falls back to linear");
});

test("toAeEase: zero or negative duration is skipped, not turned into infinite speed", () => {
  for (const T of [0, -1, NaN, 1e-9]) {
    const r = easing.toAeEase([0.25, 0.1, 0.25, 1], 100, T, false);
    assert.equal(r.skip, "zero-duration segment", `T=${T}`);
    assert.equal(r.outEase.length, 0);
  }
});

test("toAeEase: steep curves give finite speeds and clamped influence", () => {
  const r = easing.toAeEase([0, 3, 1, -2], [100, 100], 0.5, false);
  r.outEase.concat(r.inEase).forEach((e) => {
    assert.ok(Number.isFinite(e.speed));
    assert.ok(e.influence >= 0.1 && e.influence <= 100);
  });
  const d = easing.toAeEase([0.4, 0, 0.6, 1], [NaN, 50], 1, false);
  assert.equal(d.outEase[0].speed, 0, "NaN delta treated as no change");
});

test("fromAeEase inverts toAeEase for 1D, Position and multi-dimensional values", () => {
  const curves = [[0.25, 0.1, 0.25, 1], [0.42, 0, 0.58, 1], [0.3, 0.8, 0.25, 1], [0.34, 1.56, 0.64, 1]];
  for (const c of curves) {
    for (const [delta, spatial] of [[150, false], [-80, false], [[30, 40], true], [[100, -20, 0], false]]) {
      const T = 0.8;
      const e = easing.toAeEase(c, delta, T, spatial);
      if (e.approximate) continue; // backward Position handles cannot round-trip
      const r = easing.fromAeEase({ duration: T, delta, spatial, outEase: e.outEase, inEase: e.inEase, outType: "bezier", inType: "bezier" });
      assert.ok(!r.error, r.error);
      r.curve.forEach((v, i) => close(v, c[i], 1e-6, `curve ${c} delta ${delta} [${i}]`));
    }
  }
});

test("fromAeEase: hold, linear, zero change and zero duration", () => {
  assert.match(easing.fromAeEase({ duration: 1, delta: 10, outType: "hold", inType: "bezier" }).error, /hold/);
  assert.deepEqual(easing.fromAeEase({ duration: 1, delta: 10, outType: "linear", inType: "linear" }).curve, [1 / 3, 1 / 3, 2 / 3, 2 / 3]);
  const flat = easing.fromAeEase({ duration: 1, delta: 0, outEase: [{ speed: 0, influence: 40 }], inEase: [{ speed: 0, influence: 20 }], outType: "bezier", inType: "bezier" });
  assert.deepEqual(flat.curve.map((v) => +v.toFixed(6)), [0.4, 0.4, 0.8, 0.8]);
  assert.match(flat.note, /same value/);
  assert.match(easing.fromAeEase({ duration: 0, delta: 5, outType: "bezier", inType: "bezier" }).error, /same time/);
});

test("fromAeEase clamps curves steeper than the editor's range and says so", () => {
  const r = easing.fromAeEase({ duration: 1, delta: 1, outEase: [{ speed: 1000, influence: 50 }], inEase: [{ speed: 0, influence: 50 }], outType: "bezier", inType: "bezier" });
  assert.equal(r.curve[1], 3);
  assert.match(r.note, /clamped/);
});

test("stagger: negative stagger reverses order; delays never go negative", () => {
  assert.deepEqual(sequence.offsets(3, { stagger: -0.5 }).map((x) => +x.toFixed(6)), [1, 0.5, 0]);
  assert.deepEqual(sequence.offsets(3, { stagger: -0.5, order: "reverse" }).map((x) => +x.toFixed(6)), [0, 0.5, 1]);
  const j = sequence.offsets(20, { stagger: 0.1, jitter: 5, seed: 9 });
  assert.ok(j.every((x) => x >= 0), "jitter clamped to 1 and floored at 0");
});

test("stagger: bad counts and values are handled", () => {
  assert.deepEqual(sequence.offsets(-3, { stagger: 1 }), []);
  assert.deepEqual(sequence.offsets(NaN, { stagger: 1 }), []);
  assert.deepEqual(sequence.offsets(2.9, { stagger: 1 }), [0, 1], "count floored");
  assert.deepEqual(sequence.offsets(3, { stagger: NaN }), [0, 0, 0]);
  assert.deepEqual(sequence.offsets(1, { totalDuration: 5 }), [0], "single layer");
  assert.deepEqual(sequence.offsets(3, { totalDuration: -2 }), [0, 0, 0]);
});

test("presets: mass range, newer file versions and oversized files", () => {
  const base = { schemaVersion: 1, id: "p", name: "P", kind: "spring", params: { duration: 0.5, bounce: 0 } };
  assert.equal(presets.validate({ ...base, params: { ...base.params, mass: 3 } }).ok, true);
  assert.equal(presets.validate({ ...base, params: { ...base.params, mass: 0 } }).ok, false);
  const newer = JSON.stringify({ format: "motionforge-presets", schemaVersion: 2, presets: [base] });
  assert.match(presets.importLibrary(newer).rejected[0].errors[0], /newer MotionForge/);
  const big = JSON.stringify({ format: "motionforge-presets", schemaVersion: 1, presets: new Array(2001).fill(base) });
  assert.match(presets.importLibrary(big).rejected[0].errors[0], /more than 2000/);
});

test("core loaders attach to window in a panel, even where Node's `module` exists", () => {
  const fs = require("node:fs");
  const vm = require("node:vm");
  const path = require("node:path");
  const mod = { exports: {} };
  const ctx = { window: { document: {} }, module: mod, require, Math, JSON, Number, isFinite, Object, Array };
  ctx.window.MF = {};
  vm.createContext(ctx);
  for (const f of ["safe.js", "spring.js", "easing.js", "sequence.js", "presets.js", "rig.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "../core", f), "utf8"), ctx);
  }
  for (const k of ["spring", "easing", "sequence", "presets", "rig"]) assert.ok(ctx.window.MF[k], `MF.${k} on window`);
  assert.deepEqual(Object.keys(mod.exports), [], "nothing exported into Node's module");
  assert.ok(ctx.window.MF.rig.springExpression(ctx.window.MF.rig.sliderNames("X")).includes("mfSpringChain"));
});
