"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const easing = require("../core/easing.js");

/* Load panel module files with just enough of a browser to run their pure logic. */
function loadPanel(files) {
  const ctx = { window: {}, performance: { now: () => 0 } };
  ctx.window.MF = {
    ui: { el: () => ({}), round: (v, d) => Math.round(v * 10 ** d) / 10 ** d },
    easing, spring: require("../core/spring.js"), presets: require("../core/presets.js"), rig: require("../core/rig.js")
  };
  vm.createContext(ctx);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(__dirname, "../panel/js", f), "utf8"), ctx);
  return ctx.window.MF;
}

const MF = loadPanel(["springs.js", "curves.js", "theme.js"]);
const mods = Object.fromEntries(MF.modules.map((m) => [m.id, m]));
const plain = (x) => JSON.parse(JSON.stringify(x));
const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

const ease = (s, i, n = 1) => Array.from({ length: n }, () => ({ speed: s, influence: i }));
const K = (index, time, value, extra = {}) => ({ index, time, value, inEase: ease(0, 33.3, typeof value === "number" ? 1 : value.length === 2 ? 1 : value.length), outEase: ease(0, 33.3, typeof value === "number" ? 1 : value.length === 2 ? 1 : value.length), inType: "bezier", outType: "bezier", ...extra });

/* Selection as the 0.2 host sends it: only selected keys, plus numKeys. */
const sel = {
  props: [
    { layerIndex: 1, layerName: "Card", path: [1, 2], name: "Position", parentName: "Transform", spatial: true, easeDims: 1, numKeys: 3, selectedKeyCount: 3,
      canExpress: true, locked: false, hasOtherExpression: false,
      keys: [K(1, 0, [960, 700]), K(2, 0.6, [960, 540]), K(3, 1.2, [400, 540])] },
    { layerIndex: 1, layerName: "Card", path: [1, 6], name: "Scale", parentName: "Transform", spatial: false, easeDims: 3, numKeys: 3, selectedKeyCount: 2,
      canExpress: true, locked: false, hasOtherExpression: false,
      keys: [K(1, 0, [80, 80, 100]), K(3, 1, [90, 90, 100])] },
    { layerIndex: 2, layerName: "Title", path: [1, 11], name: "Opacity", parentName: "Transform", spatial: false, easeDims: 1, numKeys: 2, selectedKeyCount: 2,
      canExpress: true, locked: true, hasOtherExpression: false,
      keys: [K(1, 0, 0), K(2, 1, 100)] },
    { layerIndex: 3, layerName: "Glow", path: [1, 3], name: "Rotation", parentName: "Transform", spatial: false, easeDims: 1, numKeys: 2, selectedKeyCount: 0,
      canExpress: true, locked: false, hasOtherExpression: true, keys: [] },
    { layerIndex: 3, layerName: "Glow", path: [1, 4], name: "X Position", parentName: "Transform", spatial: false, easeDims: 1, numKeys: 3, selectedKeyCount: 3,
      canExpress: true, locked: false, hasOtherExpression: false,
      keys: [K(1, 0, 0), K(2, 1, 50), K(3, 1, 80)] }
  ]
};

test("curve targets: neighbours by index; zero-duration and non-neighbour pairs are explained", () => {
  const t = mods.curves._targets(sel);
  assert.equal(t.segments, 3, "Position 2 + X Position 1 (its 2-3 pair shares a time)");
  assert.deepEqual(plain(t.props.map((p) => p.prop.name)), ["Position", "X Position"]);
  assert.deepEqual(plain(t.skipped.map((s) => s.why).sort()), ["layer is locked", "select two neighbouring keyframes"]);
});

test("curve targets: all-same-time selection says why", () => {
  const s = { props: [{ ...sel.props[4], keys: [K(2, 1, 50), K(3, 1, 80)] }] };
  assert.equal(mods.curves._targets(s).skipped[0].why, "keyframes share the same time");
});

test("curve targets: note when the host capped the selected keys", () => {
  const s = { props: [{ ...sel.props[0], selectedKeyCount: 450 }] };
  assert.match(mods.curves._targets(s).skipped[0].why, /only the first 3/);
});

test("curve payload: middle key gets both sides; Position speed runs along the path", () => {
  const { targets } = mods.curves._payload(mods.curves._targets(sel), [1 / 3, 1 / 3, 2 / 3, 2 / 3]);
  const keys = Object.fromEntries(targets[0].keys.map((k) => [k.index, k]));
  assert.ok(keys[1].outEase && !keys[1].inEase, "first key: out only");
  assert.ok(keys[2].inEase && keys[2].outEase, "middle key: both sides");
  assert.ok(keys[3].inEase && !keys[3].outEase, "last key: in only");
  close(keys[1].outEase[0].speed, 160 / 0.6, 1e-9, "segment 1");
  close(keys[2].outEase[0].speed, 560 / 0.6, 1e-9, "segment 2");
});

test("curve payload: one ease per dimension for non-spatial values", () => {
  const s = { props: [{ ...sel.props[1], keys: [K(1, 0, [80, 80, 100]), K(2, 0.5, [100, 100, 100])] }] };
  const { targets } = mods.curves._payload(mods.curves._targets(s), [1 / 3, 1 / 3, 2 / 3, 2 / 3]);
  const out = targets[0].keys.find((k) => k.index === 1).outEase;
  assert.equal(out.length, 3);
  close(out[0].speed, 40, 1e-9, "20 % over 0.5 s");
  close(out[2].speed, 0, 1e-12, "unchanged dimension");
});

test("Read Curve recovers the curve already on the timeline", () => {
  const c = [0.3, 0.8, 0.25, 1];
  const e = easing.toAeEase(c, [0, -160], 0.6, true);
  const s = { props: [{ ...sel.props[0], keys: [K(1, 0, [960, 700], { outEase: e.outEase }), K(2, 0.6, [960, 540], { inEase: e.inEase })] }] };
  const r = mods.curves._read(s);
  assert.ok(!r.error, r.error);
  r.curve.forEach((v, i) => close(v, c[i], 1e-6, `c${i}`));
  assert.match(r.source, /Card › Position, keys 1–2/);
});

test("Read Curve explains when nothing readable is selected", () => {
  assert.match(mods.curves._read({ props: [] }).error, /Select two neighbouring keyframes/);
  const hold = { props: [{ ...sel.props[0], keys: [K(1, 0, [0, 0], { outType: "hold" }), K(2, 1, [10, 0])] }] };
  assert.match(mods.curves._read(hold).error, /hold/);
});

test("editor drag: Shift snaps to 0.05, Alt mirrors, values stay in range", () => {
  const opts = { yMin: -0.6, yMax: 1.6 };
  assert.deepEqual(plain(mods.curves._drag([0.25, 0.1, 0.25, 1], 0, 0.437, 0.912, { ...opts, snap: true })), [0.45, 0.9, 0.25, 1]);
  assert.deepEqual(plain(mods.curves._drag([0.25, 0.1, 0.25, 1], 0, 0.3, 0.05, { ...opts, mirror: true })), [0.3, 0.05, 0.7, 0.95]);
  assert.deepEqual(plain(mods.curves._drag([0, 0, 1, 1], 1, 4, -9, opts)), [0, 0, 1, -0.6]);
});

test("spring targets: reasons for every property that can't take a rig", () => {
  const t = mods.springs._targets(sel, false);
  assert.deepEqual(plain(t.ok.map((p) => p.name)), ["Position", "Scale", "X Position"]);
  assert.deepEqual(plain(t.skipped.map((s) => s.why)), ["layer is locked", "has its own expression"]);
  assert.deepEqual(plain(mods.springs._targets(sel, true).ok.map((p) => p.name)), ["Position", "Scale", "Rotation", "X Position"]);
});

test("theme tokens follow the host's brightness", () => {
  const dark = MF.theme.tokensFor([35, 35, 35]);
  const light = MF.theme.tokensFor([220, 220, 220]);
  assert.equal(dark["--bg"], "rgb(35, 35, 35)");
  assert.equal(dark["--surface"], "rgb(43, 43, 43)", "surfaces lighter on dark");
  assert.equal(light["--surface"], "rgb(212, 212, 212)", "surfaces darker on light");
  assert.equal(light["--text"], "#1d1d1f");
  assert.equal(dark["--text"], "#dcdcde");
});

test("the SaaS Kit grid keeps its cards at full height", () => {
  /* Regression: with auto rows the cards (overflow: hidden) collapsed to 2px,
     so the template grid showed only lines. */
  const css = require("node:fs").readFileSync(require("node:path").join(__dirname, "../panel/css/panel.css"), "utf8");
  const rule = css.match(/\n\.saas-grid \{([^}]*)\}/);
  assert.ok(rule, ".saas-grid rule exists");
  assert.match(rule[1], /grid-auto-rows:\s*max-content/);
  assert.doesNotMatch(rule[1], /min-height:\s*0\b/, "a grid that can shrink to nothing hides every template");
});
