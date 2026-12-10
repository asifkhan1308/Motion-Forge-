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
    p.setValueAtTime = (t, v) => {
      const at = p.keys.findIndex((k) => Math.abs(k.t - t) < 1e-9);
      if (at >= 0) { p.keys[at].v = v; return; }
      p.keys.push({ t, v, inEase: null, outEase: null, inType: KeyframeInterpolationType.LINEAR, outType: KeyframeInterpolationType.LINEAR, roving: false });
      p.keys.sort((a, b) => a.t - b.t);
    };
    p.nearestKeyIndex = (t) => {
      let best = 1;
      p.keys.forEach((k, i) => { if (Math.abs(k.t - t) < Math.abs(p.keys[best - 1].t - t)) { best = i + 1; } });
      return best;
    };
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
    Object.assign(L, { name, locked: false, nullLayer: false, adjustmentLayer: false, source: null, hasVideo: true, threeDLayer: false,
      comment: "", enabled: true, inPoint: 0 }, extra);
    /* Like After Effects: the index follows the stack, and moving a layer in time moves its keyframes. */
    Object.defineProperty(L, "index", { get: () => { const i = comp.layers.indexOf(L); return i >= 0 ? i + 1 : index; } });
    let startTime = 0;
    Object.defineProperty(L, "startTime", {
      get: () => startTime,
      set: (v) => {
        const d = v - startTime;
        startTime = v;
        L.inPoint += d;
        transformProps().forEach((p) => p.keys.forEach((k) => { k.t += d; }));
      }
    });
    const transformProps = () => L.children[0].children;
    L.remove = () => { comp.layers.splice(comp.layers.indexOf(L), 1); };
    L.moveBefore = (o) => { comp.layers.splice(comp.layers.indexOf(L), 1); comp.layers.splice(comp.layers.indexOf(o), 0, L); };
    L.moveAfter = (o) => { comp.layers.splice(comp.layers.indexOf(L), 1); comp.layers.splice(comp.layers.indexOf(o) + 1, 0, L); };
    L.duplicate = () => {
      const copies = transformProps().map((p) => {
        const c = prop(p.name, { matchName: p.matchName, dims: p.keys.length && Array.isArray(p.keys[0].v) ? p.keys[0].v.length : 1,
          spatial: p.isSpatial, keys: JSON.parse(JSON.stringify(p.keys)) });
        return c;
      });
      const D = layer(0, L.name, Klass, copies, { comment: L.comment, enabled: L.enabled, inPoint: L.inPoint });
      comp.layers.splice(comp.layers.indexOf(L), 0, D);
      return D;
    };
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
    const L = layer(1, "Shape Layer", ShapeLayer, [
      prop("Position", { matchName: "ADBE Position", dims: 2, spatial: true, keys: [{ t: 0, v: [960, 540] }] }),
      prop("Scale", { matchName: "ADBE Scale", dims: 2, keys: [{ t: 0, v: [100, 100] }] }),
      prop("Opacity", { matchName: "ADBE Opacity", keys: [{ t: 0, v: 100 }] })
    ]);
    comp.layers.unshift(L);           /* new layers go on top, as in After Effects */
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
  mfShiftLayers: { delta: 0.5 },
  mfToggleSaasLayer: { instanceId: "missing" },
  mfReorderSaasLayer: { instanceId: "missing", delta: 1 },
  mfDuplicateSaasLayer: { instanceId: "missing" },
  mfUpdateSaasLayer: { instanceId: "missing", startTime: 1 },
  mfAutoSequenceSaas: { gap: 0.35 },
  mfClearSaasLayers: {},
  mfUpdateCompSettings: { width: 1280, height: 720, fps: 30, duration: 6, name: "Demo" },
  mfSetCompTime: { time: 1 }
};
/* Every function the UXP port exports is an RPC, so a new one cannot be left out of these sweeps. */
const RPC_NAMES = Object.keys(require("../host/aehost.js")).filter((n) => /^mf/.test(n));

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
    /* Record ids are random. */
    const same = (r) => JSON.parse(JSON.stringify(r.ok ? r : { ok: false, error: r.error.replace(/\bAE\./g, "") }).replace(/inst-[a-z0-9]+-[a-z0-9]+/g, "inst-id"));
    assert.deepEqual(same(call(rpcScene("uxp").ae, fn, RPC_SAMPLES[fn] || {})), same(call(rpcScene("cep").ae, fn, RPC_SAMPLES[fn] || {})), fn);
  }
});

test("SaaS import with no .aep on disk reuses the asset folder and builds the element itself", () => {
  const { ae } = scene();
  const r1 = call(ae, "mfImportSaasAep", RPC_SAMPLES.mfImportSaasAep);
  assert.equal(r1.ok, true, r1.error);
  assert.equal(r1.data.mode, "procedural-fallback");
  assert.equal(ae.comp.layers.length, 2, "one new layer");
  assert.equal(ae.comp.layers[0].name, "MF · Card rise");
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

/* ---------- SaaS Kit: records, timeline list and layer actions ---------- */

const ease1 = [{ speed: 0, influence: 30 }];
const saasArgs = (o = {}) => {
  const t0 = o.t0 == null ? 1 : o.t0, t1 = t0 + 0.6;
  return {
    presetId: o.id || "card-rise", presetName: o.name || "Card rise", mode: o.mode || "component",
    targetLayerIndex: o.target || null, startTime: t0,
    tracks: [
      { prop: "opacity", from: 0, to: 100, t0, t1, outEase: ease1, inEase: ease1 },
      { prop: "positionOffset", from: [0, 40], to: [0, 0], t0, t1, outEase: ease1, inEase: ease1 }
    ],
    meta: { presetId: o.id || "card-rise", settings: { duration: 0.6, intensity: 1 } }
  };
};
const saasList = (ae) => call(ae, "mfGetSelection").data.saasLayers;
const keyTimes = (p) => p.keys.map((k) => Math.round(k.t * 1000) / 1000);

test("SaaS component: recorded on its own layer, listed in the selection, instance returned", () => {
  const { ae } = scene();
  const r = call(ae, "mfApplySaasPreset", saasArgs());
  assert.equal(r.ok, true, r.error);
  const list = saasList(ae);
  assert.equal(list.length, 1);
  assert.equal(list[0].instanceId, r.data.instance.instanceId);
  assert.deepEqual([list[0].mode, list[0].layerIndex, list[0].layerName, list[0].presetId, list[0].visible], ["component", 1, "MF · Card rise", "card-rise", true]);
  assert.equal(list[0].startTime, 1);
  assert.ok(Math.abs(list[0].duration - 0.6) < 1e-9);
  const op = ae.comp.layers[0].property("ADBE Transform Group").property("ADBE Opacity");
  assert.deepEqual(keyTimes(op), [0, 1, 1.6]);
});

test("SaaS modifiers: two on one layer both stay listed; removing one keeps the layer and the other's keys", () => {
  const { ae, L1, op } = scene();
  const a = call(ae, "mfApplySaasPreset", saasArgs({ mode: "modifier", target: 1, t0: 3, id: "fade", name: "Fade" })).data.instance;
  const b = call(ae, "mfApplySaasPreset", saasArgs({ mode: "modifier", target: 1, t0: 5, id: "rise", name: "Rise" })).data.instance;
  assert.deepEqual(saasList(ae).map((x) => x.presetName), ["Fade", "Rise"], "the second modifier did not overwrite the first");
  assert.deepEqual(keyTimes(op), [0, 3, 3.6, 5, 5.6]);
  const r = call(ae, "mfRemoveSaasLayer", { instanceId: a.instanceId, layerIndex: 1 });
  assert.equal(r.ok, true, r.error);
  assert.equal(r.data.mode, "modifier");
  assert.equal(ae.comp.layers.length, 1, "the animated layer is not deleted");
  assert.equal(ae.comp.layers[0], L1);
  assert.deepEqual(keyTimes(op), [0, 5, 5.6], "only Fade's keys went; your key at 0 s and Rise's stay");
  assert.deepEqual(saasList(ae).map((x) => x.instanceId), [b.instanceId]);
});

test("removing by layer index alone never deletes a layer MotionForge did not make", () => {
  const { ae, L1 } = scene();
  const r = call(ae, "mfRemoveSaasLayer", { layerIndex: 1 });
  assert.equal(r.ok, false);
  assert.match(r.error, /not made by MotionForge/);
  assert.equal(ae.comp.layers[0], L1);
  const c = call(ae, "mfApplySaasPreset", saasArgs()).data.instance;
  assert.equal(call(ae, "mfRemoveSaasLayer", { instanceId: c.instanceId }).data.mode, "component");
  assert.deepEqual(ae.comp.layers.slice(), [L1]);
});

test("toggle shows and hides a component layer; a modifier refuses with a reason", () => {
  const { ae } = scene();
  const c = call(ae, "mfApplySaasPreset", saasArgs()).data.instance;
  assert.equal(call(ae, "mfToggleSaasLayer", { instanceId: c.instanceId }).data.visible, false);
  assert.equal(ae.comp.layers[0].enabled, false);
  assert.equal(saasList(ae)[0].visible, false);
  assert.equal(call(ae, "mfToggleSaasLayer", { instanceId: c.instanceId }).data.visible, true);
  const m = call(ae, "mfApplySaasPreset", saasArgs({ mode: "modifier", target: 2, t0: 4 })).data.instance;
  const r = call(ae, "mfToggleSaasLayer", { instanceId: m.instanceId });
  assert.equal(r.ok, false);
  assert.match(r.error, /modifier/);
  assert.equal(call(ae, "mfToggleSaasLayer", { instanceId: "gone" }).ok, false);
  assert.equal(ae.log.undoOpen, 0);
});

test("reorder moves component layers in the stack and swaps records on one layer", () => {
  const { ae, L1 } = scene();
  const a = call(ae, "mfApplySaasPreset", saasArgs({ name: "A" })).data.instance;
  const b = call(ae, "mfApplySaasPreset", saasArgs({ name: "B" })).data.instance;
  assert.deepEqual(saasList(ae).map((x) => x.presetName), ["B", "A"], "newest on top");
  assert.equal(call(ae, "mfReorderSaasLayer", { instanceId: b.instanceId, delta: 1 }).data.reordered, true);
  assert.deepEqual(ae.comp.layers.map((l) => l.name), ["MF · A", "MF · B", "Card"]);
  assert.equal(call(ae, "mfReorderSaasLayer", { instanceId: a.instanceId, delta: -1 }).data.reordered, false, "already at the top");
  const m1 = call(ae, "mfApplySaasPreset", saasArgs({ mode: "modifier", target: 3, t0: 3, name: "M1" })).data.instance;
  call(ae, "mfApplySaasPreset", saasArgs({ mode: "modifier", target: 3, t0: 5, name: "M2" }));
  call(ae, "mfReorderSaasLayer", { instanceId: m1.instanceId, delta: 1 });
  assert.deepEqual(saasList(ae).map((x) => x.presetName), ["A", "B", "M2", "M1"]);
  const across = call(ae, "mfReorderSaasLayer", { instanceId: m1.instanceId, delta: -1 });
  assert.equal(across.ok, true, "M1 and M2 share a layer, so this is a swap");
  const r = call(ae, "mfReorderSaasLayer", { instanceId: saasList(ae)[2].instanceId, delta: -1 });
  assert.equal(r.ok, false, "a modifier cannot move past another layer");
  assert.match(r.error, /stays on "Card"/);
  assert.equal(ae.comp.layers[2], L1);
});

test("duplicate copies a component 0.45 s later with new ids; a modifier refuses", () => {
  const { ae } = scene();
  const c = call(ae, "mfApplySaasPreset", saasArgs()).data.instance;
  const r = call(ae, "mfDuplicateSaasLayer", { instanceId: c.instanceId });
  assert.equal(r.ok, true, r.error);
  assert.notEqual(r.data.instance.instanceId, c.instanceId);
  assert.equal(r.data.instance.layerName, "MF · Card rise Copy");
  assert.ok(Math.abs(r.data.instance.startTime - 1.45) < 1e-9);
  assert.deepEqual(ae.comp.layers.map((l) => l.name), ["MF · Card rise Copy", "MF · Card rise", "Card"]);
  assert.deepEqual(keyTimes(ae.comp.layers[0].property("ADBE Transform Group").property("ADBE Opacity")), [0.45, 1.45, 2.05]);
  assert.equal(saasList(ae).length, 2);
  const m = call(ae, "mfApplySaasPreset", saasArgs({ mode: "modifier", target: 3, t0: 4 })).data.instance;
  assert.equal(call(ae, "mfDuplicateSaasLayer", { instanceId: m.instanceId }).ok, false);
});

test("update with new tracks replaces only that record's keyframes", () => {
  const { ae, op } = scene();
  const m = call(ae, "mfApplySaasPreset", saasArgs({ mode: "modifier", target: 1, t0: 3 })).data.instance;
  const upd = Object.assign(saasArgs({ mode: "modifier", target: 1, t0: 6 }), { instanceId: m.instanceId, settings: { duration: 0.6, intensity: 2 } });
  const r = call(ae, "mfUpdateSaasLayer", upd);
  assert.equal(r.ok, true, r.error);
  assert.deepEqual(keyTimes(op), [0, 6, 6.6], "old window cleared, new keys written, your key kept");
  assert.equal(r.data.instance.startTime, 6);
  assert.equal(saasList(ae)[0].settings.intensity, 2);
});

test("update without tracks moves a component in time and stores its settings", () => {
  const { ae } = scene();
  const c = call(ae, "mfApplySaasPreset", saasArgs()).data.instance;
  const r = call(ae, "mfUpdateSaasLayer", { instanceId: c.instanceId, startTime: 2.5, settings: { duration: 1.2 } });
  assert.equal(r.ok, true, r.error);
  assert.equal(r.data.instance.startTime, 2.5);
  assert.equal(r.data.instance.duration, 1.2);
  assert.deepEqual(keyTimes(ae.comp.layers[0].property("ADBE Transform Group").property("ADBE Opacity")), [1.5, 2.5, 3.1]);
});

test("auto-sequence lays components end to end and leaves modifiers where they are", () => {
  const { ae, op } = scene();
  call(ae, "mfApplySaasPreset", saasArgs({ name: "A", t0: 0 }));
  call(ae, "mfApplySaasPreset", saasArgs({ name: "B", t0: 0 }));
  call(ae, "mfApplySaasPreset", saasArgs({ mode: "modifier", target: 3, t0: 3, name: "M" }));
  const r = call(ae, "mfAutoSequenceSaas", { gap: 0.35 });
  assert.equal(r.ok, true, r.error);
  assert.equal(r.data.sequenced, 2);
  assert.deepEqual(r.data.skipped.map((x) => x.name), ["M"]);
  assert.deepEqual(saasList(ae).map((x) => [x.presetName, x.startTime]), [["B", 0], ["A", 0.75], ["M", 3]]);
  assert.deepEqual(keyTimes(op), [0, 3, 3.6]);
});

test("auto-sequence lengthens the comp when the layers run past its end", () => {
  const { ae } = scene();
  ae.comp.duration = 2;
  for (let i = 0; i < 4; i++) { call(ae, "mfApplySaasPreset", saasArgs({ t0: 0 })); }
  const r = call(ae, "mfAutoSequenceSaas", { gap: 0.35 });
  assert.equal(r.data.duration, 5, "4 × 0.75 s + 1.5 s tail, rounded up");
});

test("clear deletes MotionForge's layers and modifier keys; your layer and keys stay", () => {
  const { ae, L1, op } = scene();
  call(ae, "mfApplySaasPreset", saasArgs());
  call(ae, "mfApplySaasPreset", saasArgs({ mode: "modifier", target: 2, t0: 3 }));
  const r = call(ae, "mfClearSaasLayers", {});
  assert.equal(r.ok, true, r.error);
  assert.equal(r.data.removed, 2);
  assert.deepEqual(ae.comp.layers.slice(), [L1]);
  assert.deepEqual(keyTimes(op), [0]);
  assert.equal(L1.comment, "");
  assert.deepEqual(saasList(ae), []);
});

test("comp settings are clamped like the preview; playhead moves inside the comp", () => {
  const { ae } = scene();
  const r = call(ae, "mfUpdateCompSettings", { name: "x".repeat(80), width: 100, height: 1080.4, fps: 500, duration: 1 });
  assert.equal(r.ok, true, r.error);
  assert.deepEqual([r.data.name.length, r.data.width, r.data.height, r.data.fps, r.data.duration], [60, 320, 1080, 120, 2]);
  assert.equal(call(ae, "mfSetCompTime", { time: 99 }).data.time, 2);
  assert.equal(call(ae, "mfSetCompTime", { time: -3 }).data.time, 0);
  assert.equal(ae.log.undoOpen, 0);
});

test("undo and redo point to After Effects' own Edit menu", () => {
  const { ae } = scene();
  assert.match(call(ae, "mfUndo").error, /Edit > Undo/);
  assert.match(call(ae, "mfRedo").error, /Edit > Redo/);
});

test("a 0.2.0 SaaS comment reads as one record; an unreadable one is ignored", () => {
  const { ae, L1 } = scene();
  L1.comment = 'MF_SAAS:{"presetId":"fade","settings":{"duration":1.5}}';
  const list = saasList(ae);
  assert.deepEqual([list.length, list[0].mode, list[0].presetId, list[0].duration], [1, "modifier", "fade", 1.5]);
  const gone = call(ae, "mfRemoveSaasLayer", { instanceId: list[0].instanceId });
  assert.equal(gone.ok, true, "an old record can still be removed from the panel");
  assert.equal(L1.comment, "");
  assert.deepEqual(ae.comp.layers.slice(), [L1], "removing a 0.2.0 record keeps the layer");
  L1.comment = "MF_SAAS:{not json";
  const sel = call(ae, "mfGetSelection");
  assert.equal(sel.ok, true);
  assert.deepEqual(sel.data.saasLayers, []);
  L1.comment = "my own note";
  call(ae, "mfClearSaasLayers", {});
  assert.equal(L1.comment, "my own note", "a comment that is not ours is never cleared");
});

test("the panel's live update with a real preset keeps the drop time when the delay changes", () => {
  const S = require("../core/saas.js");
  const preset = S.PRESETS.filter((p) => p.type !== "modifier" && p.keyframes && p.keyframes.tracks && p.keyframes.tracks.opacity)[0];
  assert.ok(preset, "a component preset with an opacity track");
  const settings = S.defaultSettings(preset, S.defaultBrandTheme());
  settings.delay = 0.2;
  const { ae } = scene();
  const applied = call(ae, "mfApplySaasPreset", S.buildApplyPayload(preset, settings, { mode: "component", startTime: 2 }));
  assert.equal(applied.ok, true, applied.error);
  assert.ok(Math.abs(applied.data.instance.startTime - 2.2) < 1e-9);

  /* What panel/js/saas.js syncActiveInstance sends in After Effects. */
  const inst = saasList(ae)[0];
  const next = Object.assign({}, settings, { delay: 0.5 });
  const oldDelay = Math.max(0, Number(inst.settings && inst.settings.delay) || 0);
  const args = S.buildApplyPayload(preset, next, { mode: inst.mode, startTime: Math.max(0, inst.startTime - oldDelay) });
  args.instanceId = inst.instanceId;
  args.settings = next;
  const r = call(ae, "mfUpdateSaasLayer", args);
  assert.equal(r.ok, true, r.error);
  assert.ok(Math.abs(r.data.instance.startTime - 2.5) < 1e-9, "drop at 2 s + new delay 0.5 s, not 2.7 s");
  const op = ae.comp.layers[0].property("ADBE Transform Group").property("ADBE Opacity");
  assert.equal(op.keys.filter((k) => k.t > 0.1 && k.t < 2.45).length, 0, "the old keys at 2.2 s are gone");
  assert.ok(op.keys.some((k) => Math.abs(k.t - 2.5) < 1e-6), "new keys start at 2.5 s");
});
