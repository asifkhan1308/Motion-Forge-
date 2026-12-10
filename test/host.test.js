"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const acorn = require("acorn");
const rig = require("../core/rig.js");
const spring = require("../core/spring.js");

const HOST = fs.readFileSync(path.join(__dirname, "../host/hostscript.jsx"), "utf8");
/*
 * The same scenarios run against both hosts: hostscript.jsx (CEP, this file)
 * and the generated host/aehost.js (UXP, via test/host-uxp.test.js, which
 * sets MF_HOST_KIND=uxp). Tests of CEP-only details run for CEP only.
 */
const KIND = process.env.MF_HOST_KIND === "uxp" ? "uxp" : "cep";
const UXP = fs.readFileSync(path.join(__dirname, "../host/aehost.js"), "utf8");
const cepOnly = KIND === "cep" ? test : test.skip;

cepOnly("host script has no raw line/paragraph separators (they end ES3 regex and string literals)", () => {
  assert.ok(!HOST.includes("\u2028") && !HOST.includes("\u2029"));
});

cepOnly("host script is valid ES3 (ExtendScript)", () => {
  assert.doesNotThrow(() => acorn.parse(HOST, { ecmaVersion: 3 }));
});

cepOnly("host script avoids ES5 array helpers ExtendScript lacks", () => {
  const code = HOST.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  assert.ok(!/\bJSON\./.test(code), "uses the JSON global");
  for (const m of [".map(", ".forEach(", ".filter(", ".indexOf(", ".some(", ".every(", ".reduce(", "Object.keys", ".trim("]) {
    if (m === ".indexOf(") {
      // String.prototype.indexOf is ES3 and fine; Array indexOf is not. Only allow it on strings we know.
      const bad = code.split("\n").filter((l) => l.includes(".indexOf(") && !/(expression|matchName)\.indexOf\(|lines\[i\]\.indexOf\(/.test(l));
      assert.deepEqual(bad, [], "Array#indexOf used");
      continue;
    }
    assert.ok(!code.includes(m), `uses ${m}`);
  }
});

/* ---------- A mock of the After Effects scripting DOM ---------- */

function makeAE(kind = KIND, opts = {}) {
  const PropertyType = { PROPERTY: 6212, INDEXED_GROUP: 6213, NAMED_GROUP: 6214 };
  const PropertyValueType = {
    NO_VALUE: 6412, ThreeD_SPATIAL: 6413, ThreeD: 6414, TwoD_SPATIAL: 6415, TwoD: 6416, OneD: 6417,
    COLOR: 6418, CUSTOM_VALUE: 6419, MARKER: 6420, LAYER_INDEX: 6421, MASK_INDEX: 6422, SHAPE: 6423, TEXT_DOCUMENT: 6424
  };
  const KeyframeInterpolationType = { LINEAR: 6612, BEZIER: 6613, HOLD: 6614 };
  const log = { undoOpen: 0, undoGroups: [] };

  function KeyframeEase(speed, influence) { this.speed = speed; this.influence = influence; }
  function CompItem() {}
  function TextLayer() {}
  function ShapeLayer() {}
  function CameraLayer() {}
  function LightLayer() {}
  function SolidSource() {}
  function FolderItem() {}
  /* ExtendScript File: only paths in existingFiles exist. */
  const existingFiles = new Set();
  function File(p) { this.fsName = String(p); this.exists = existingFiles.has(this.fsName); }

  function addChild(g, c) {
    g.children.push(c);
    c.parentProperty = g;
    c.propertyIndex = g.children.length;
    g.numProperties = g.children.length;
    return c;
  }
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
      selectedKeys: opts.selectedKeys || [],
      numProperties: 0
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
    p.setTemporalEaseAtKey = (i, a, b) => {
      if (p.refuseEase) throw new Error("After Effects refused the ease");
      p.keys[i - 1].inEase = a; p.keys[i - 1].outEase = b;
    };
    p.setInterpolationTypeAtKey = (i, a, b) => { p.keys[i - 1].inType = a; p.keys[i - 1].outType = b; };
    p.removeKey = (i) => { p.keys.splice(i - 1, 1); };
    p.setValuesAtTimes = (ts, vs) => { p.keys = ts.map((t, i) => ({ t, v: vs[i], inType: KeyframeInterpolationType.LINEAR, outType: KeyframeInterpolationType.LINEAR })); };
    p.valueAtTime = (t) => {
      if (p.lazyError && p.expression) p.expressionError = p.lazyError;
      return typeof p.sampler === "function" ? p.sampler(t) : p.keys[0].v;
    };
    return p;
  }

  function effectParade() {
    const g = group("ADBE Effect Parade", []);
    g.canAddProperty = () => true;
    g.addProperty = (matchName) => {
      const slider = { name: "Slider", value: 0, numKeys: 0, expression: "", setValue(v) { this.value = v; } };
      const eff = { name: matchName, matchName, propertyType: PropertyType.NAMED_GROUP, numProperties: 1, property: (k) => (k === 1 || k === "Slider" ? slider : null) };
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
    L.parentProperty = null;
    L.property = (k) => (typeof k === "number" ? L.children[k - 1] : L.children.find((c) => c.name === k || c.matchName === k));
    L.numProperties = 2;
    L.selectedProperties = [];
    return L;
  }

  const comp = Object.create(CompItem.prototype);
  Object.assign(comp, { name: "Comp 1", width: 1920, height: 1080, pixelAspect: 1, frameRate: 30, frameDuration: 1 / 30, duration: 10, time: 0, layers: [], selectedLayers: [] });
  comp.layer = (i) => comp.layers[i - 1];
  Object.defineProperty(comp, "numLayers", { get: () => comp.layers.length });
  /* New shape layers: a Position to animate and an Effects group; no shape contents. */
  const addShape = () => {
    const L = layer(comp.layers.length + 1, "Shape Layer", ShapeLayer,
      [prop("Position", { matchName: "ADBE Position", dims: 2, spatial: true, keys: [{ t: 0, v: [960, 540] }] })]);
    comp.layers.push(L);
    return L;
  };
  let layerList = comp.layers;
  Object.defineProperty(comp, "layers", { get: () => layerList, set: (v) => { layerList = v; v.addShape = addShape; } });
  comp.layers = layerList;

  /* Project panel: folders only. */
  const projectItems = [];
  const items = {
    addFolder(name) {
      const f = Object.create(FolderItem.prototype);
      Object.assign(f, { name, parentFolder: null, item: () => null });
      Object.defineProperty(f, "numItems", { get: () => 0 });
      projectItems.push(f);
      return f;
    }
  };

  const app = {
    version: "24.0.0",
    project: { activeItem: comp, items, get numItems() { return projectItems.length; }, item: (i) => projectItems[i - 1] },
    beginUndoGroup(n) { log.undoOpen++; log.undoGroups.push(n); },
    endUndoGroup() { log.undoOpen--; }
  };

  const ctx = { app, CompItem, FolderItem, ...(opts.noFile ? {} : { File }), TextLayer, ShapeLayer, CameraLayer, LightLayer, SolidSource, KeyframeEase, PropertyType, PropertyValueType, KeyframeInterpolationType };
  vm.createContext(ctx);
  if (kind === "uxp") {
    ctx.module = { exports: {} };
    ctx.require = () => { throw new Error("no aftereffects module in tests"); }; // falls back to the globals above
    vm.runInContext(UXP, ctx);
  } else {
    vm.runInContext(HOST, ctx);
  }
  return { kind, ctx, comp, log, layer, prop, group, projectItems, existingFiles, ShapeLayer, TextLayer, KIT: KeyframeInterpolationType, KeyframeEase };
}

/* Calls a host function the way the panel does and returns the parsed envelope. */
const call = (ae, fn, args) => (ae.kind === "uxp"
  ? JSON.parse(JSON.stringify(ae.ctx.module.exports[fn](args === undefined ? undefined : JSON.parse(JSON.stringify(args)))))
  : JSON.parse(ae.ctx[fn](args === undefined ? "" : encodeURIComponent(JSON.stringify(args)))));
const plain = (x) => JSON.parse(JSON.stringify(x));

function scene(kind = KIND) {
  const ae = makeAE(kind);
  const pos = ae.prop("Position", { matchName: "ADBE Position", dims: 2, spatial: true,
    keys: [{ t: 0, v: [100, 100] }, { t: 1, v: [500, 300] }], selectedKeys: [1, 2] });
  const op = ae.prop("Opacity", { matchName: "ADBE Opacity", keys: [{ t: 0, v: 0 }], selectedKeys: [] });
  const scale = ae.prop("Scale", { matchName: "ADBE Scale", dims: 2,
    keys: [{ t: 0, v: [0, 0] }, { t: 0.5, v: [100, 100] }, { t: 1, v: [80, 80] }], selectedKeys: [1, 2, 3] });
  const rot = ae.prop("Rotation", { matchName: "ADBE Rotate Z", keys: [{ t: 0, v: 0 }, { t: 2, v: 90 }], selectedKeys: [] });
  const L1 = ae.layer(1, "Card", ae.ShapeLayer, [pos, op, scale, rot]);
  L1.selectedProperties = [pos, op, scale, rot];
  ae.comp.layers = [L1];
  ae.comp.selectedLayers = [L1];
  return { ae, L1, pos, op, scale, rot };
}

const targetsFor = (list) => list.map((p) => ({ layerIndex: 1, name: p.name, parentName: "Transform", path: [1, p.propertyIndex] }));
const applyArgs = (props, extra = {}) => ({
  targets: rig.applyPayload(targetsFor(props), spring.fromPerceptual({ duration: 0.5, bounce: 0.2 }), 0),
  ...extra
});
const fxCount = (L) => L.property("ADBE Effect Parade").numProperties;
const fxNames = (L) => L.property("ADBE Effect Parade").children.map((c) => c.name);

/* ---------- Envelope and reads ---------- */

test("every call returns { ok, data } or { ok:false, error }", () => {
  const { ae } = scene();
  const ping = call(ae, "mfPing");
  assert.deepEqual(plain(ping), { ok: true, data: { version: "0.2.1", appVersion: "24.0.0" } });
  if (KIND === "cep") {
    const bad = JSON.parse(ae.ctx.mfApplySpring(encodeURIComponent("{not json")));
    assert.equal(bad.ok, false);
    assert.match(bad.error, /could not read/);
  } else {
    assert.equal(call(ae, "mfApplySpring", undefined).ok, false, "no args is a plain failure, not a throw");
  }
  assert.equal(ae.log.undoOpen, 0);
});

test("selection lists only selected keyframes, with their ease and interpolation", () => {
  const { ae, pos } = scene();
  pos.keys[0].outEase = [new ae.KeyframeEase(250, 60)];
  pos.keys[0].outType = ae.KIT.LINEAR;
  const r = call(ae, "mfGetSelection");
  assert.equal(r.ok, true);
  const d = r.data;
  assert.equal(d.comp.fps, 30);
  assert.deepEqual(plain(d.layers[0]), { index: 1, name: "Card", type: "shape", locked: false });
  const p = d.props.find((x) => x.name === "Position");
  assert.deepEqual(p.path, [1, 1]);
  assert.equal(p.numKeys, 2);
  assert.equal(p.keys.length, 2);
  assert.deepEqual(plain(p.keys[0].outEase), [{ speed: 250, influence: 60 }]);
  assert.equal(p.keys[0].outType, "linear");
  assert.equal(p.parentName, "ADBE Transform Group");
  const rot = d.props.find((x) => x.name === "Rotation");
  assert.equal(rot.numKeys, 2);
  assert.equal(rot.keys.length, 0, "unselected keys are not sent");
  assert.equal(d.props.find((x) => x.name === "Scale").easeDims, 2);
});

test("selection caps the keyframes it reports but keeps the true count", () => {
  const { ae, rot } = scene();
  rot.keys = Array.from({ length: 450 }, (_, i) => ({ t: i / 30, v: i, inType: ae.KIT.LINEAR, outType: ae.KIT.LINEAR }));
  rot.selectedKeys = rot.keys.map((_, i) => i + 1);
  const p = call(ae, "mfGetSelection").data.props.find((x) => x.name === "Rotation");
  assert.equal(p.keys.length, 200);
  assert.equal(p.selectedKeyCount, 450);
});

test("selection with no comp open returns an empty, valid answer", () => {
  const ae = makeAE();
  ae.ctx.app.project.activeItem = null;
  assert.deepEqual(plain(call(ae, "mfGetSelection")), { ok: true, data: { comp: null, layers: [], props: [] } });
});

test("separated Position expands to X/Y Position (and Z on 3D layers), without duplicates", () => {
  const ae = makeAE();
  const x = ae.prop("X Position", { matchName: "ADBE Position_0", keys: [{ t: 0, v: 0 }, { t: 1, v: 100 }], selectedKeys: [1, 2] });
  const y = ae.prop("Y Position", { matchName: "ADBE Position_1", keys: [{ t: 0, v: 0 }, { t: 1, v: 50 }], selectedKeys: [] });
  const z = ae.prop("Z Position", { matchName: "ADBE Position_2", keys: [], selectedKeys: [] });
  const pos = ae.prop("Position", { matchName: "ADBE Position", dims: 2, spatial: true });
  pos.dimensionsSeparated = true;
  pos.getSeparationFollower = (d) => [x, y, z][d];
  const L = ae.layer(1, "Dot", ae.ShapeLayer, [pos, x, y, z]);
  L.selectedProperties = [pos, x];
  ae.comp.layers = [L]; ae.comp.selectedLayers = [L];
  let props = call(ae, "mfGetSelection").data.props;
  assert.deepEqual(props.map((p) => p.name), ["X Position", "Y Position"]);
  assert.equal(props[0].separated, true);
  L.threeDLayer = true;
  props = call(ae, "mfGetSelection").data.props;
  assert.deepEqual(props.map((p) => p.name), ["X Position", "Y Position", "Z Position"]);
  // A spring applies to a separated dimension like any 1D property.
  const r = call(ae, "mfApplySpring", { targets: rig.applyPayload([{ layerIndex: 1, name: "X Position", parentName: "", path: [1, 2] }], { mass: 1, stiffness: 150, damping: 12 }, 0) });
  assert.equal(r.data.applied, 1);
  assert.ok(rig.isRig(x.expression));
  assert.deepEqual(fxNames(L), ["MF X Position Mass", "MF X Position Stiffness", "MF X Position Damping", "MF X Position Speed"]);
});

test("multi-layer selection reports properties from every selected layer", () => {
  const { ae, L1 } = scene();
  const p2 = ae.prop("Opacity", { matchName: "ADBE Opacity", keys: [{ t: 0, v: 0 }, { t: 1, v: 100 }], selectedKeys: [1, 2] });
  const L2 = ae.layer(2, "Title", ae.TextLayer, [p2]);
  L2.selectedProperties = [p2];
  ae.comp.layers = [L1, L2]; ae.comp.selectedLayers = [L1, L2];
  const d = call(ae, "mfGetSelection").data;
  assert.deepEqual(d.layers.map((l) => l.type), ["shape", "text"]);
  assert.ok(d.props.some((p) => p.layerIndex === 2 && p.name === "Opacity"));
});

/* ---------- Springs ---------- */

test("apply spring gives each property its own named sliders and closes the undo group", () => {
  const { ae, L1, pos, op, scale, rot } = scene();
  const r = call(ae, "mfApplySpring", applyArgs([pos, op, scale, rot]));
  assert.equal(r.ok, true);
  assert.equal(r.data.applied, 3);
  assert.deepEqual(plain(r.data.skipped), [{ name: "Card > Opacity", reason: "needs at least two keyframes" }]);
  assert.ok(rig.isRig(pos.expression) && rig.isRig(scale.expression) && rig.isRig(rot.expression));
  assert.equal(op.expression, "");
  assert.equal(fxCount(L1), 12, "four sliders each for Position, Scale, Rotation");
  assert.ok(fxNames(L1).includes("MF Rotation Stiffness"));
  const v = spring.fromPerceptual({ duration: 0.5, bounce: 0.2 });
  assert.equal(L1.property("ADBE Effect Parade").property("MF Scale Stiffness").property(1).value, v.stiffness);
  assert.equal(ae.log.undoOpen, 0);
  assert.deepEqual(ae.log.undoGroups, ["MotionForge: Apply Spring"]);
});

test("re-applying a spring updates only that property's sliders", () => {
  const { ae, L1, pos, scale } = scene();
  call(ae, "mfApplySpring", applyArgs([pos, scale]));
  const stiffer = rig.applyPayload(targetsFor([pos]), { mass: 1, stiffness: 900, damping: 20 }, 0);
  call(ae, "mfApplySpring", { targets: stiffer });
  const fx = L1.property("ADBE Effect Parade");
  assert.equal(fx.property("MF Position Stiffness").property(1).value, 900);
  assert.notEqual(fx.property("MF Scale Stiffness").property(1).value, 900);
  assert.equal(fxCount(L1), 8, "no duplicate sliders");
});

test("an effect with a slider's name that is not a Slider Control is left alone", () => {
  const { ae, L1, pos, scale } = scene();
  const fx = L1.property("ADBE Effect Parade");
  const impostor = fx.addProperty("ADBE Angle Control");
  impostor.name = "MF Position Mass";
  const r = call(ae, "mfApplySpring", applyArgs([pos, scale]));
  assert.equal(r.data.applied, 1, "Scale still applied");
  assert.match(r.data.skipped[0].reason, /already exists and is not a Slider Control/);
  assert.equal(pos.expression, "");
  assert.equal(impostor.matchName, "ADBE Angle Control");
});

test("an expression error found on first evaluation is reported and rolled back", () => {
  const { ae, L1, pos } = scene();
  pos.lazyError = "Bad thing on line 4";
  const r = call(ae, "mfApplySpring", applyArgs([pos]));
  assert.equal(r.data.applied, 0);
  assert.match(r.data.skipped[0].reason, /expression error: Bad thing/);
  assert.equal(pos.expression, "");
  assert.equal(fxCount(L1), 0, "the sliders made for the failed rig are removed");
});

test("a failed replace puts the user's own expression back", () => {
  const { ae, pos } = scene();
  pos.expression = "wiggle(2, 10)";
  pos.lazyError = "Bad thing on line 4";
  const r = call(ae, "mfApplySpring", applyArgs([pos], { replaceExpressions: true }));
  assert.equal(r.data.applied, 0);
  assert.equal(pos.expression, "wiggle(2, 10)");
});

test("re-applying over a 0.1 rig moves it to its own sliders and drops the unused shared ones", () => {
  const { ae, L1, pos } = scene();
  const fx = L1.property("ADBE Effect Parade");
  for (const n of rig.LEGACY_SLIDERS) { fx.addProperty("ADBE Slider Control").name = n; }
  pos.expression = "// MotionForge spring rig v1\nvalue;";
  const r = call(ae, "mfApplySpring", applyArgs([pos], { legacyNames: rig.LEGACY_SLIDERS }));
  assert.equal(r.data.applied, 1);
  assert.deepEqual(fxNames(L1), ["MF Position Mass", "MF Position Stiffness", "MF Position Damping", "MF Position Speed"]);
});

test("one property that throws is skipped; the rest still apply", () => {
  const { ae, pos, scale } = scene();
  Object.defineProperty(pos, "expression", { get: () => "", set: () => { throw new Error("Property is read-only here"); } });
  const r = call(ae, "mfApplySpring", applyArgs([pos, scale]));
  assert.equal(r.ok, true);
  assert.equal(r.data.applied, 1);
  assert.match(r.data.skipped[0].reason, /read-only/);
  assert.equal(ae.log.undoOpen, 0);
});

test("locked layers and foreign expressions are skipped unless told to replace", () => {
  const { ae, L1, pos, scale } = scene();
  scale.expression = "wiggle(2, 5)";
  let r = call(ae, "mfApplySpring", applyArgs([scale]));
  assert.equal(r.data.skipped[0].reason, "already has an expression");
  assert.equal(scale.expression, "wiggle(2, 5)");
  r = call(ae, "mfApplySpring", applyArgs([scale], { replaceExpressions: true }));
  assert.equal(r.data.applied, 1);
  L1.locked = true;
  r = call(ae, "mfApplySpring", applyArgs([pos]));
  assert.equal(r.data.skipped[0].reason, "layer is locked");
  assert.equal(pos.expression, "");
});

test("missing targets, missing comp and stale paths fail or skip with plain reasons", () => {
  const { ae } = scene();
  assert.equal(call(ae, "mfApplySpring", { targets: [] }).error, "Select keyframed properties to spring.");
  const stale = call(ae, "mfApplySpring", { targets: [{ layerIndex: 9, path: [1, 1], expression: "", sliders: [] }] });
  assert.match(stale.data.skipped[0].reason, /no longer exists/);
  ae.ctx.app.project.activeItem = null;
  assert.equal(call(ae, "mfApplySpring", applyArgs([{ name: "Position", propertyIndex: 1 }])).error, "Open a composition first.");
});

test("remove deletes only the removed property's sliders", () => {
  const { ae, L1, pos, scale } = scene();
  call(ae, "mfApplySpring", applyArgs([pos, scale]));
  const r = call(ae, "mfRemoveSpring", { targets: [{ layerIndex: 1, path: [1, 1] }] });
  assert.equal(r.data.removed, 1);
  assert.equal(pos.expression, "");
  assert.deepEqual(fxNames(L1), ["MF Scale Mass", "MF Scale Stiffness", "MF Scale Damping", "MF Scale Speed"]);
  assert.equal(ae.log.undoOpen, 0);
});

test("legacy 0.1 rigs keep their shared sliders until the last one is removed", () => {
  const { ae, L1, pos, scale } = scene();
  const fx = L1.property("ADBE Effect Parade");
  for (const n of rig.LEGACY_SLIDERS) { fx.addProperty("ADBE Slider Control").name = n; }
  pos.expression = "// MotionForge spring rig v1\nvalue;";
  scale.expression = "// MotionForge spring rig v1\nvalue;";
  call(ae, "mfRemoveSpring", { legacyNames: rig.LEGACY_SLIDERS, targets: [{ layerIndex: 1, path: [1, 1] }] });
  assert.equal(fxCount(L1), 4, "Scale's legacy rig still uses them");
  call(ae, "mfRemoveSpring", { legacyNames: rig.LEGACY_SLIDERS, targets: [{ layerIndex: 1, path: [1, 3] }] });
  assert.equal(fxCount(L1), 0);
});

test("bake samples every frame on the grid, even past the comp's end, and cleans up", () => {
  const { ae, L1, pos } = scene();
  call(ae, "mfApplySpring", applyArgs([pos]));
  pos.keys[1].t = 12; // last key beyond the 10 s comp
  pos.sampler = (t) => (t >= 12.9 ? [500, 300] : [t * 10, t * 20]); // settled by the end of the tail
  const r = call(ae, "mfBakeSpring", { targets: [{ layerIndex: 1, path: [1, 1] }], tail: 1 });
  assert.equal(r.data.baked, 1);
  assert.equal(pos.expression, "");
  assert.equal(pos.keys.length, 13 * 30 + 1, "0 to 13 s at 30 fps, inclusive");
  assert.ok(Math.abs(pos.keys[390].t - 13) < 1e-9, "last sample on the frame grid");
  assert.equal(fxCount(L1), 0);
});

test("bake keeps sampling past the tail until the spring has settled (sliders edited after apply)", () => {
  const { ae, pos } = scene();
  call(ae, "mfApplySpring", applyArgs([pos]));
  pos.sampler = (t) => (t >= 3.49 ? [500, 300] : [100 + t * 50, 100 + t * 30]); // softer than the panel's tail assumed
  const r = call(ae, "mfBakeSpring", { targets: [{ layerIndex: 1, path: [1, 1] }], tail: 1 });
  assert.equal(r.data.baked, 1);
  const last = pos.keys[pos.keys.length - 1];
  assert.deepEqual(plain(last.v), [500, 300], "ends on the final value, no snap");
  assert.ok(Math.abs(last.t - 106 / 30) < 1e-9, "stops two frames after settling, not at the 2 s tail");
});

test("bake of a spring that never settles stops 30 s past the tail", () => {
  const { ae, pos } = scene();
  call(ae, "mfApplySpring", applyArgs([pos]));
  pos.sampler = (t) => [100 + 50 * Math.sin(t * 7), 100];
  const r = call(ae, "mfBakeSpring", { targets: [{ layerIndex: 1, path: [1, 1] }], tail: 1 });
  assert.equal(r.data.baked, 1);
  assert.equal(pos.keys.length, (2 + 30) * 30 + 1);
});

test("bake refuses runaway frame counts instead of freezing After Effects", () => {
  const { ae, pos } = scene();
  call(ae, "mfApplySpring", applyArgs([pos]));
  pos.keys[1].t = 5000;
  const r = call(ae, "mfBakeSpring", { targets: [{ layerIndex: 1, path: [1, 1] }], tail: 1 });
  assert.equal(r.data.baked, 0);
  assert.match(r.data.skipped[0].reason, /more than 20000 frames/);
  assert.ok(rig.isRig(pos.expression), "rig untouched");
  assert.equal(pos.keys.length, 2);
});

/* ---------- Curves ---------- */

test("apply ease changes only the supplied sides, keeping the other side's type", () => {
  const { ae, scale } = scene();
  scale.keys.forEach((k) => { k.inType = ae.KIT.LINEAR; k.outType = ae.KIT.LINEAR; });
  const r = call(ae, "mfApplyEase", { targets: [{ layerIndex: 1, path: [1, 3], keys: [
    { index: 1, outEase: [{ speed: 40, influence: 75 }, { speed: 40, influence: 75 }] },
    { index: 2, inEase: [{ speed: 0, influence: 140 }, { speed: 0, influence: 140 }] }
  ] }] });
  assert.equal(r.data.changed, 2);
  assert.equal(scale.keys[0].outType, ae.KIT.BEZIER);
  assert.equal(scale.keys[0].inType, ae.KIT.LINEAR, "untouched side keeps linear");
  assert.equal(scale.keys[1].inType, ae.KIT.BEZIER);
  assert.equal(scale.keys[1].outType, ae.KIT.LINEAR, "segment 2-3 not altered");
  assert.equal(scale.keys[1].inEase[0].influence, 100, "influence clamped to 100");
});

test("apply ease skips roving keys, wrong dimensions and refusals per key, and cleans bad numbers", () => {
  const { ae, pos, scale } = scene();
  pos.keys[0].roving = true;
  let r = call(ae, "mfApplyEase", { targets: [{ layerIndex: 1, path: [1, 1], keys: [
    { index: 1, outEase: [{ speed: 10, influence: 50 }] },
    { index: 2, inEase: [{ speed: null, influence: null }] }
  ] }] });
  assert.equal(r.data.changed, 1);
  assert.match(r.data.skipped[0].reason, /roving/);
  assert.equal(pos.keys[1].inEase[0].speed, 0, "null speed became 0");
  r = call(ae, "mfApplyEase", { targets: [{ layerIndex: 1, path: [1, 3], keys: [{ index: 1, inEase: [{ speed: 1, influence: 50 }] }] }] });
  assert.equal(r.data.skipped[0].reason, "ease dimensions do not match");
  scale.refuseEase = true;
  r = call(ae, "mfApplyEase", { targets: [{ layerIndex: 1, path: [1, 3], keys: [{ index: 1, outEase: [{ speed: 1, influence: 50 }, { speed: 1, influence: 50 }] }] }] });
  assert.match(r.data.skipped[0].reason, /refused/);
  assert.equal(ae.log.undoOpen, 0);
});

cepOnly("JSON from the panel survives quotes, unicode and newlines; code is rejected", () => {
  const { ae } = scene();
  const r = JSON.parse(ae.ctx.MFJSON.stringify({ s: 'a "quoted"\nline   é', n: [1.5, -2e-7, null, Infinity] }));
  assert.equal(r.s, 'a "quoted"\nline   é');
  assert.deepEqual(r.n, [1.5, -2e-7, null, null]);
  assert.deepEqual(plain(ae.ctx.MFJSON.parse('{"a":[1,2,{"b":"x\\"y"}]}')), { a: [1, 2, { b: 'x"y' }] });
  assert.throws(() => ae.ctx.MFJSON.parse('{"a": alert(1)}'));
});

/* ---------- Every RPC: always an envelope, never a throw, undo always closed ---------- */

const RPC_SAMPLES = {
  mfApplySaasPreset: { presetId: "card-rise", presetName: "Card rise", tracks: [], meta: { id: "x" } },
  mfRemoveSaasLayer: { instanceId: "missing" },
  mfBuildAeProject: { name: "Demo", width: 1920, height: 1080, fps: 30, duration: 5 },
  mfImportSaasAep: { presetId: "card-rise", presetName: "Card rise", aepPath: "/nowhere/card.aep", tracks: [] },
  mfApplyBrandKitAll: { colors: ["#ff0000"] },
  mfExportSelectedAep: { reduceProject: false },
  mfApplyExpression: { targets: [], expression: "wiggle(2, 10)" },
  mfRemoveExpression: { targets: [] },
  mfComposerApply: { beats: [], accents: [] },
  mfMoveAnchorPoint: { where: "center" },
  mfShiftLayers: { delta: 0.5 }
};
const RPC_NAMES = ["mfPing", "mfGetSelection", "mfApplySpring", "mfRemoveSpring", "mfBakeSpring", "mfApplyEase",
  "mfAnalyzeProjectColors", "mfComposerRemove"].concat(Object.keys(RPC_SAMPLES));

test("every host function answers with an envelope, never throws, and closes its undo group", () => {
  for (const fn of RPC_NAMES) {
    const { ae } = rpcScene(KIND);
    let r;
    assert.doesNotThrow(() => { r = call(ae, fn, RPC_SAMPLES[fn] || {}); }, fn);
    assert.equal(typeof r.ok, "boolean", fn + " returns { ok }");
    if (!r.ok) { assert.equal(typeof r.error, "string", fn + " explains a failure"); }
    assert.equal(ae.log.undoOpen, 0, fn + " leaves no undo group open");
  }
});

function rpcScene(kind) {
  const sc = scene(kind);
  sc.ae.ctx.app.project.saveWithDialog = () => false;
  return sc;
}

cepOnly("CEP and UXP hosts give the same answer to every RPC", () => {
  for (const fn of RPC_NAMES) {
    /* Error text quotes the failing source, which reads AE.app in the UXP port. */
    const same = (r) => (r.ok ? r : { ok: false, error: r.error.replace(/\bAE\./g, "") });
    assert.deepEqual(same(call(rpcScene("uxp").ae, fn, RPC_SAMPLES[fn] || {})), same(call(rpcScene("cep").ae, fn, RPC_SAMPLES[fn] || {})), fn);
  }
});

test("SaaS import with no .aep on disk reuses the asset folder and builds the element itself", () => {
  const { ae } = scene();
  const r1 = call(ae, "mfImportSaasAep", RPC_SAMPLES.mfImportSaasAep);
  assert.equal(r1.ok, true, r1.error);
  assert.equal(r1.data.mode, "procedural-fallback");
  assert.equal(ae.comp.layers.length, 2, "one new layer");
  assert.equal(ae.comp.layers[1].name, "MF · Card rise");
  assert.deepEqual(ae.projectItems.map((f) => f.name), ["_SaaS_Kit_Assets"]);
  call(ae, "mfImportSaasAep", RPC_SAMPLES.mfImportSaasAep);
  assert.deepEqual(ae.projectItems.map((f) => f.name), ["_SaaS_Kit_Assets"], "asset folder reused, not duplicated");
  assert.equal(ae.log.undoOpen, 0);
});

test("UXP without ExtendScript's File still imports: the missing file takes the procedural fallback", { skip: KIND !== "uxp" }, () => {
  const ae = makeAE("uxp", { noFile: true });
  const r = call(ae, "mfImportSaasAep", RPC_SAMPLES.mfImportSaasAep);
  assert.equal(r.ok, true, r.error);
  assert.equal(r.data.mode, "procedural-fallback");
  assert.equal(ae.comp.layers.length, 1);
});
