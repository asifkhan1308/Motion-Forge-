/*
 * Port test: exercises host/aehost.js against the same mock AE DOM that
 * host.test.js uses for hostscript.jsx, proving the UXP port keeps the
 * same observable behaviour. Does not re-run every host.test.js case;
 * the goal is "the port is semantically live", not exhaustive coverage.
 */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const path = require("node:path");
const fs = require("node:fs");
const rig = require("../core/rig.js");
const spring = require("../core/spring.js");

/* aehost.js does `require("aftereffects")` first; stub it to miss so
   aehost falls through to globals. Also stub uxp.* so the file loads. */
const origResolve = Module._resolveFilename;
Module._resolveFilename = function (req, ...rest) {
  if (req === "aftereffects") { const e = new Error("stub"); e.code = "MODULE_NOT_FOUND"; throw e; }
  return origResolve.call(this, req, ...rest);
};

function freshRequire(p) {
  delete require.cache[require.resolve(p)];
  return require(p);
}

/* Minimal AE DOM mock — a subset of host.test.js's makeAE(), enough for
   these cases. Installs its classes and enums as globals so aehost.js
   finds them through its `globalThis` fallback. */
function installMockDom() {
  const PropertyType = { PROPERTY: 6212, INDEXED_GROUP: 6213, NAMED_GROUP: 6214 };
  const PropertyValueType = { NO_VALUE: 6412, TwoD_SPATIAL: 6415, TwoD: 6416, OneD: 6417, CUSTOM_VALUE: 6419, MARKER: 6420, LAYER_INDEX: 6421, MASK_INDEX: 6422, SHAPE: 6423, TEXT_DOCUMENT: 6424 };
  const KeyframeInterpolationType = { LINEAR: 6612, BEZIER: 6613, HOLD: 6614 };

  class KeyframeEase { constructor(speed, influence) { this.speed = speed; this.influence = influence; } }
  class CompItem {}
  class ShapeLayer {}
  class TextLayer {}
  class CameraLayer {}
  class LightLayer {}
  class SolidSource {}

  const log = { undoOpen: 0, undoGroups: [] };

  function addChild(g, c) { g.children.push(c); c.parentProperty = g; c.propertyIndex = g.children.length; g.numProperties = g.children.length; return c; }
  function group(name, children) {
    const g = { name, matchName: name, propertyType: PropertyType.NAMED_GROUP, children: [], numProperties: 0 };
    g.property = (k) => (typeof k === "number" ? g.children[k - 1] : g.children.find((c) => c.name === k || c.matchName === k)) || null;
    (children || []).forEach((c) => addChild(g, c));
    return g;
  }
  function prop(name, opts = {}) {
    const dims = opts.dims || 1;
    const p = {
      name, matchName: opts.matchName || name,
      propertyType: PropertyType.PROPERTY,
      propertyValueType: dims === 1 ? PropertyValueType.OneD : (opts.spatial ? PropertyValueType.TwoD_SPATIAL : PropertyValueType.TwoD),
      canVaryOverTime: true, canSetExpression: true, isSpatial: !!opts.spatial,
      dimensionsSeparated: false, expression: "", expressionEnabled: false, expressionError: "",
      keys: (opts.keys || []).map((k) => ({ inEase: null, outEase: null, inType: KeyframeInterpolationType.BEZIER, outType: KeyframeInterpolationType.BEZIER, roving: false, ...k })),
      selectedKeys: opts.selectedKeys || [], numProperties: 0
    };
    const easeDims = opts.spatial || dims === 1 ? 1 : dims;
    const defaultEase = () => Array.from({ length: easeDims }, () => new KeyframeEase(0, 16.67));
    Object.defineProperty(p, "numKeys", { get: () => p.keys.length });
    p.keyTime = (i) => p.keys[i - 1].t;
    p.keyValue = (i) => p.keys[i - 1].v;
    p.keyInTemporalEase = (i) => p.keys[i - 1].inEase || defaultEase();
    p.keyOutTemporalEase = (i) => p.keys[i - 1].outEase || defaultEase();
    p.keyInInterpolationType = (i) => p.keys[i - 1].inType;
    p.keyOutInterpolationType = (i) => p.keys[i - 1].outType;
    p.keyRoving = (i) => p.keys[i - 1].roving;
    p.setTemporalEaseAtKey = (i, a, b) => { p.keys[i - 1].inEase = a; p.keys[i - 1].outEase = b; };
    p.setInterpolationTypeAtKey = (i, a, b) => { p.keys[i - 1].inType = a; p.keys[i - 1].outType = b; };
    p.removeKey = (i) => { p.keys.splice(i - 1, 1); };
    p.setValuesAtTimes = (ts, vs) => { p.keys = ts.map((t, i) => ({ t, v: vs[i], inType: KeyframeInterpolationType.LINEAR, outType: KeyframeInterpolationType.LINEAR })); };
    p.valueAtTime = (t) => (typeof p.sampler === "function" ? p.sampler(t) : p.keys[0].v);
    return p;
  }
  function effectParade() {
    const g = group("ADBE Effect Parade", []);
    g.canAddProperty = () => true;
    g.addProperty = (matchName) => {
      const slider = { name: "Slider", value: 0, numKeys: 0, expression: "", setValue(v) { this.value = v; } };
      const eff = { name: matchName, matchName, propertyType: PropertyType.NAMED_GROUP, numProperties: 1, property: (k) => (k === 1 ? slider : null) };
      eff.remove = () => { g.children.splice(g.children.indexOf(eff), 1); g.numProperties = g.children.length; };
      return addChild(g, eff);
    };
    return g;
  }
  function layer(index, name, Klass, props, extra = {}) {
    const L = Object.create(Klass.prototype);
    Object.assign(L, { index, name, locked: false, nullLayer: false, adjustmentLayer: false, source: null, hasVideo: true, threeDLayer: false }, extra);
    const transform = group("ADBE Transform Group", props);
    const fx = effectParade();
    L.children = [transform, fx];
    transform.parentProperty = L; transform.propertyIndex = 1;
    fx.parentProperty = L; fx.propertyIndex = 2;
    L.property = (k) => (typeof k === "number" ? L.children[k - 1] : L.children.find((c) => c.name === k || c.matchName === k));
    L.numProperties = 2;
    L.selectedProperties = [];
    return L;
  }

  const comp = Object.create(CompItem.prototype);
  Object.assign(comp, { name: "Comp 1", frameRate: 30, frameDuration: 1 / 30, duration: 10, time: 0, layers: [], selectedLayers: [] });
  comp.layer = (i) => comp.layers[i - 1];
  Object.defineProperty(comp, "numLayers", { get: () => comp.layers.length });

  const app = {
    version: "26.0.0",
    project: { activeItem: comp },
    beginUndoGroup(n) { log.undoOpen++; log.undoGroups.push(n); },
    endUndoGroup() { log.undoOpen--; }
  };

  Object.assign(globalThis, {
    app, CompItem, TextLayer, ShapeLayer, CameraLayer, LightLayer, SolidSource,
    KeyframeEase, PropertyType, PropertyValueType, KeyframeInterpolationType
  });
  return { comp, log, layer, prop, group, ShapeLayer, TextLayer, KeyframeEase, KIT: KeyframeInterpolationType };
}

const dom = installMockDom();
const aehost = freshRequire("../host/aehost.js");

function scene() {
  const pos = dom.prop("Position", { matchName: "ADBE Position", dims: 2, spatial: true,
    keys: [{ t: 0, v: [100, 100] }, { t: 1, v: [500, 300] }], selectedKeys: [1, 2] });
  const scale = dom.prop("Scale", { matchName: "ADBE Scale", dims: 2,
    keys: [{ t: 0, v: [0, 0] }, { t: 0.5, v: [100, 100] }, { t: 1, v: [80, 80] }], selectedKeys: [1, 2, 3] });
  const L1 = dom.layer(1, "Card", dom.ShapeLayer, [pos, scale]);
  L1.selectedProperties = [pos, scale];
  dom.comp.layers = [L1];
  dom.comp.selectedLayers = [L1];
  return { L1, pos, scale };
}

test("aehost: ping returns a plain envelope object, not a JSON string", () => {
  const r = aehost.mfPing();
  assert.equal(typeof r, "object");
  assert.equal(r.ok, true);
  assert.equal(r.data.version, aehost._VERSION);
  assert.equal(r.data.appVersion, "26.0.0");
});

test("aehost: selection reports keys, parentName and easeDims (same shape as hostscript.jsx)", () => {
  const { pos } = scene();
  pos.keys[0].outEase = [new dom.KeyframeEase(250, 60)];
  pos.keys[0].outType = dom.KIT.LINEAR;
  const d = aehost.mfGetSelection().data;
  assert.equal(d.comp.fps, 30);
  const p = d.props.find((x) => x.name === "Position");
  assert.deepEqual(p.path, [1, 1]);
  assert.deepEqual(p.keys[0].outEase, [{ speed: 250, influence: 60 }]);
  assert.equal(p.keys[0].outType, "linear");
});

test("aehost: applySpring takes args as an object (no URI/JSON string) and closes the undo group", () => {
  const { L1, pos, scale } = scene();
  const targets = [
    { layerIndex: 1, name: "Position", parentName: "Transform", path: [1, 1] },
    { layerIndex: 1, name: "Scale", parentName: "Transform", path: [1, 2] }
  ];
  const r = aehost.mfApplySpring({
    targets: rig.applyPayload(targets, spring.fromPerceptual({ duration: 0.5, bounce: 0.2 }), 0)
  });
  assert.equal(r.ok, true);
  assert.equal(r.data.applied, 2);
  assert.ok(rig.isRig(pos.expression) && rig.isRig(scale.expression));
  assert.equal(dom.log.undoOpen, 0);
  assert.deepEqual(dom.log.undoGroups, ["MotionForge: Apply Spring"]);
});

test("aehost: missing targets fail with a plain-language reason", () => {
  const r = aehost.mfApplySpring({ targets: [] });
  assert.equal(r.ok, false);
  assert.equal(r.error, "Select keyframed properties to spring.");
});

/* The UXP port must not drift from the CEP host script: compare the spring and curve functions line by line. */
const PARITY = ["mfLabel", "mfSliderNames", "mfNear", "mfSettleEps", "mfApplySpring", "mfRemoveSpring", "mfBakeSpring", "mfEase", "mfApplyEase"];
test("aehost.js and hostscript.jsx carry the same spring and curve logic", () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, "../host", f), "utf8");
  const fn = (src, name) => {
    const start = src.indexOf("\nfunction " + name + "(");
    assert.ok(start >= 0, name + " is missing");
    return src.slice(start, src.indexOf("\n}\n", start) + 2);
  };
  const norm = (src) => PARITY.map((n) => fn(src, n)).join("\n")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n").map((l) => l.trim())
    .filter((l) => l && !/^var args;$|mfArgs\(encoded\)|mfAssertHost\(\)/.test(l))
    .map((l) => l.replace(/\(encoded\)/g, "(args)").replace(/!args \|\| /g, "").replace(/\bAE\./g, ""))
    .map((l) => (/^var (baked|i, t, layer|times)/.test(l) ? "" : l)) // bake declares the same vars in a different order
    .filter(Boolean);
  assert.deepEqual(norm(read("aehost.js")), norm(read("hostscript.jsx")));
});
