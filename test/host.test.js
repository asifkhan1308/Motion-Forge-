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
    /* Like After Effects: removing the last keyframe leaves the property holding that keyframe's value. */
    p.removeKey = (i) => { const [k] = p.keys.splice(i - 1, 1); if (!p.keys.length && k) p.staticValue = k.v; };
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
      if (typeof p.sampler === "function") return p.sampler(t);
      return p.keys.length ? p.keys[0].v : p.staticValue;
    };
    /* A property without keyframes holds one value; After Effects refuses setValue once it has keys. */
    p.staticValue = opts.value;
    Object.defineProperty(p, "value", { get: () => p.valueAtTime(0) });
    p.setValue = (v) => { if (p.keys.length) throw new Error("setValue on a property with keyframes"); p.staticValue = v; };
    p.setValueAtKey = (i, v) => { p.keys[i - 1].v = v; };
    /* Selecting a property adds it to its layer's selectedProperties; selecting a key adds it to selectedKeys. */
    Object.defineProperty(p, "selected", {
      get: () => { const L = ownerLayer(p); return !!L && L.selectedProperties.includes(p); },
      set: (v) => {
        const L = ownerLayer(p);
        if (!L) return;
        L.selectedProperties = L.selectedProperties.filter((x) => x !== p);
        if (v) L.selectedProperties.push(p); else p.selectedKeys = [];
      }
    });
    p.setSelectedAtKey = (i, v) => { p.selectedKeys = p.selectedKeys.filter((k) => k !== i); if (v) { p.selectedKeys.push(i); p.selectedKeys.sort((a, b) => a - b); } };
    return p;
  }

  function ownerLayer(p) { let q = p.parentProperty; while (q && q.parentProperty) q = q.parentProperty; return q && q.selectedProperties ? q : null; }

  /* Shape contents: any group or property After Effects would add, holding what setValue gives it. */
  function vectorNode(matchName) {
    const n = { name: matchName, matchName, propertyType: PropertyType.NAMED_GROUP, children: [], numProperties: 0, value: null };
    n.canAddProperty = () => true;
    n.addProperty = (mn) => addChild(n, vectorNode(mn));
    n.property = (k) => n.children.find((c) => c.matchName === k || c.name === k) || addChild(n, vectorNode(k));
    n.setValue = (v) => { n.value = v; };
    return n;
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
      comment: "", enabled: true, inPoint: 0, outPoint: 10, parent: null, rect: { left: 0, top: 0, width: 100, height: 100 } }, extra);
    L.sourceRectAtTime = () => L.rect;
    /* Like After Effects: the index follows the stack, and moving a layer in time moves its keyframes. */
    Object.defineProperty(L, "index", { get: () => { const i = comp.layers.indexOf(L); return i >= 0 ? i + 1 : index; } });
    let startTime = 0;
    Object.defineProperty(L, "startTime", {
      get: () => startTime,
      set: (v) => {
        const d = v - startTime;
        startTime = v;
        L.inPoint += d;
        L.outPoint += d;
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
    Object.defineProperty(L, "selected", {
      get: () => comp.selectedLayers.includes(L),
      set: (v) => {
        comp.selectedLayers = comp.selectedLayers.filter((x) => x !== L);
        if (v) comp.selectedLayers.push(L);
        else { L.selectedProperties.forEach((q) => { q.selectedKeys = []; }); L.selectedProperties = []; }
      }
    });
    return L;
  }

  const comp = Object.create(CompItem.prototype);
  Object.assign(comp, { name: "Comp 1", width: 1920, height: 1080, pixelAspect: 1, frameRate: 30, frameDuration: 1 / 30, duration: 10, time: 0, layers: [], selectedLayers: [],
    workAreaStart: 1, workAreaDuration: 4 });
  comp.layer = (i) => comp.layers[i - 1];
  Object.defineProperty(comp, "numLayers", { get: () => comp.layers.length });
  /* New shape layers: a Position to animate and an Effects group; no shape contents. */
  const addShape = () => {
    const L = layer(1, "Shape Layer", ShapeLayer, [
      prop("Anchor Point", { matchName: "ADBE Anchor Point", dims: 2, value: [0, 0] }),
      prop("Position", { matchName: "ADBE Position", dims: 2, spatial: true, keys: [{ t: 0, v: [960, 540] }] }),
      prop("Scale", { matchName: "ADBE Scale", dims: 2, keys: [{ t: 0, v: [100, 100] }] }),
      prop("Opacity", { matchName: "ADBE Opacity", keys: [{ t: 0, v: 100 }] }),
      prop("Rotation", { matchName: "ADBE Rotate Z", value: 0 })
    ]);
    const contents = vectorNode("ADBE Root Vectors Group");
    L.children.push(contents);
    contents.parentProperty = L; contents.propertyIndex = 3;
    comp.layers.unshift(L);           /* new layers go on top, as in After Effects */
    return L;
  };
  /* New nulls: 100 x 100, anchored at their center, on top, as long as the comp. */
  const addNull = () => {
    const L = layer(1, "Null 1", ShapeLayer, [
      prop("Anchor Point", { matchName: "ADBE Anchor Point", dims: 2, value: [50, 50] }),
      prop("Position", { matchName: "ADBE Position", dims: 2, spatial: true, value: [comp.width / 2, comp.height / 2] }),
      prop("Scale", { matchName: "ADBE Scale", dims: 2, value: [100, 100] }),
      prop("Rotation", { matchName: "ADBE Rotate Z", value: 0 })
    ], { nullLayer: true, outPoint: comp.duration });
    comp.layers.unshift(L);
    return L;
  };
  let layerList = comp.layers;
  Object.defineProperty(comp, "layers", { get: () => layerList, set: (v) => { layerList = v; v.addShape = addShape; v.addNull = addNull; } });
  comp.layers = layerList;

  /* Project panel: folders only. */
  const projectItems = [];
  let nextItemId = 100;
  const track = (it) => { it.id = nextItemId++; it.remove = () => { projectItems.splice(projectItems.indexOf(it), 1); }; projectItems.push(it); return it; };
  const items = {
    addFolder(name) {
      const f = Object.create(FolderItem.prototype);
      Object.assign(f, { name, parentFolder: null, item: () => null });
      Object.defineProperty(f, "numItems", { get: () => 0 });
      return track(f);
    },
    /* Test-only: footage (a solid, an image) that nothing uses yet. */
    addFootage(name) { const f = { name, usedIn: [] }; return track(f); },
    /* One comp at a time: a new comp replaces the mock's comp, empty, and becomes the active item. */
    addComp(name, w, h, pa, dur, fps) {
      Object.assign(comp, { name, width: w, height: h, pixelAspect: pa, duration: dur, frameRate: fps, frameDuration: 1 / fps, time: 0, comment: "", selectedLayers: [] });
      comp.layers = [];
      if (!projectItems.includes(comp)) track(comp);
      return comp;
    }
  };
  comp.openInViewer = () => comp;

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
  assert.deepEqual(plain(ping), { ok: true, data: { version: "0.3.0", appVersion: "24.0.0" } });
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
  assert.deepEqual(plain(d.layers[0]), { index: 1, name: "Card", type: "shape", locked: false, inPoint: 0, outPoint: 10 });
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

/* ---------- Layer Toolkit ---------- */

/*
 * A 2D layer whose box is rect (layer space) drawn at pos with the anchor at ap.
 * o: { pos, ap, rect, scale, rot, posKeys, Klass, extra }
 */
function tkLayer(ae, name, o = {}) {
  const pos = ae.prop("Position", { matchName: "ADBE Position", dims: 2, spatial: true, value: o.pos || [0, 0], keys: o.posKeys || [] });
  const L = ae.layer(0, name, o.Klass || ae.ShapeLayer, [
    ae.prop("Anchor Point", { matchName: "ADBE Anchor Point", dims: 2, value: o.ap || [0, 0] }),
    pos,
    ae.prop("Scale", { matchName: "ADBE Scale", dims: 2, value: o.scale || [100, 100] }),
    ae.prop("Rotation", { matchName: "ADBE Rotate Z", value: o.rot || 0 })
  ], Object.assign({ rect: o.rect || { left: 0, top: 0, width: 100, height: 50 } }, o.extra || {}));
  L.pos = pos;
  return L;
}
/* A comp holding these layers (top first), all selected in the given order. */
function tkScene(build, selectOrder) {
  const ae = makeAE();
  const layers = build(ae);
  ae.comp.layers = layers;
  ae.comp.selectedLayers = selectOrder ? selectOrder(layers) : layers.slice();
  return { ae, layers };
}
const posOf = (L) => L.pos.valueAtTime(0);
const near = (a, b, msg) => {
  const A = [].concat(a), B = [].concat(b);
  assert.equal(A.length, B.length, msg);
  A.forEach((v, i) => assert.ok(Math.abs(v - B[i]) < 1e-6, `${msg || ""} got ${JSON.stringify(a)}, expected ${JSON.stringify(b)}`));
};

test("align left lines up the left edges of the selection; anchor point and scale count", () => {
  const { ae, layers: [a, b, c] } = tkScene((ae) => [
    tkLayer(ae, "A", { pos: [300, 100] }),
    tkLayer(ae, "B", { pos: [500, 200], ap: [50, 25] }),             /* box 450..550 */
    tkLayer(ae, "C", { pos: [900, 300], scale: [200, 100] })           /* box 900..1100 */
  ]);
  const r = call(ae, "mfLtAlign", { edge: "left", to: "selection" });
  assert.equal(r.ok, true, r.error);
  assert.deepEqual([r.data.moved, r.data.to], [2, "selection"]);
  near(posOf(a), [300, 100]);
  near(posOf(b), [350, 200], "B's left edge moved from 450 to 300");
  near(posOf(c), [300, 300]);
  assert.equal(ae.log.undoGroups.at(-1), "MotionForge: Align Layers");
  assert.equal(ae.log.undoOpen, 0);
});

test("align centers and bottoms against the comp, and a rotated layer uses its turned box", () => {
  const { ae, layers: [a] } = tkScene((ae) => [tkLayer(ae, "A", { pos: [10, 10] })]);
  const r = call(ae, "mfLtAlign", { edge: "hcenter", to: "selection" });
  assert.equal(r.data.to, "comp", "one layer aligns to the comp");
  near(posOf(a), [910, 10], "box center 960");
  call(ae, "mfLtAlign", { edge: "bottom", to: "comp" });
  near(posOf(a), [910, 1030]);
  const t = tkScene((ae) => [tkLayer(ae, "R", { pos: [500, 500], ap: [50, 25], rot: 90 })]);
  call(t.ae, "mfLtAlign", { edge: "top", to: "comp" });
  near(posOf(t.layers[0]), [500, 50], "turned 90 degrees, the 100 x 50 box is 50 wide and 100 tall");
  call(t.ae, "mfLtAlign", { edge: "vcenter", to: "comp" });
  near(posOf(t.layers[0]), [500, 540]);
});

test("bounds follow the anchor, scale and clockwise rotation, as After Effects draws them", () => {
  /* Anchor at the top-left corner, turned 90 degrees clockwise: the box hangs down and to the left. */
  const t = tkScene((ae) => [tkLayer(ae, "Turned", { pos: [500, 500], ap: [0, 0], rot: 90 })]);
  call(t.ae, "mfLtAlign", { edge: "top", to: "comp" });
  call(t.ae, "mfLtAlign", { edge: "left", to: "comp" });
  near(posOf(t.layers[0]), [50, 0], "box was 450..500 x 500..600");
  /* Centered anchor, squeezed to 50% wide and stretched to 200% tall: a 50 x 100 box. */
  const s = tkScene((ae) => [tkLayer(ae, "Scaled", { pos: [500, 500], ap: [50, 25], scale: [50, 200] })]);
  call(s.ae, "mfLtAlign", { edge: "right", to: "comp" });
  call(s.ae, "mfLtAlign", { edge: "bottom", to: "comp" });
  near(posOf(s.layers[0]), [1895, 1030]);
  /* An expression that is switched off does not stop a move. */
  const e = tkScene((ae) => [tkLayer(ae, "Off", { pos: [500, 500] })]);
  e.layers[0].pos.expression = "wiggle(1, 1)";
  e.layers[0].pos.expressionEnabled = false;
  assert.equal(call(e.ae, "mfLtAlign", { edge: "left", to: "comp" }).data.moved, 1);
});

test("align moves every Position keyframe by the same amount, and works on separated X/Y", () => {
  const { ae, layers: [a, b] } = tkScene((ae) => [
    tkLayer(ae, "Keyed", { posKeys: [{ t: 0, v: [200, 0] }, { t: 1, v: [600, 50] }] }),
    tkLayer(ae, "Still", { pos: [100, 0] })
  ]);
  call(ae, "mfLtAlign", { edge: "left", to: "selection" });
  assert.deepEqual(plain(a.pos.keys.map((k) => k.v)), [[100, 0], [500, 50]], "the motion keeps its shape");
  near(posOf(b), [100, 0]);

  const s = tkScene((ae) => {
    const L = tkLayer(ae, "Split", { pos: [0, 0] });
    const x = ae.prop("X Position", { matchName: "ADBE Position_0", value: 700 });
    const y = ae.prop("Y Position", { matchName: "ADBE Position_1", keys: [{ t: 0, v: 40 }, { t: 1, v: 90 }] });
    L.pos.dimensionsSeparated = true;
    const xf = L.property("ADBE Transform Group");
    [x, y].forEach((p) => { xf.children.push(p); p.parentProperty = xf; });
    L.x = x; L.y = y;
    return [L, tkLayer(ae, "Other", { pos: [100, 400] })];
  });
  const r = call(s.ae, "mfLtAlign", { edge: "top", to: "selection" });
  assert.equal(r.ok, true, r.error);
  assert.equal(s.layers[0].x.staticValue, 700, "X untouched by a vertical align");
  assert.deepEqual(s.layers[0].y.keys.map((k) => k.v), [40, 90], "already the top one");
  call(s.ae, "mfLtAlign", { edge: "right", to: "comp" });
  assert.equal(s.layers[0].x.staticValue, 1820);
});

test("align skips what it cannot move and says why; the rest still align", () => {
  const { ae, layers } = tkScene((ae) => {
    const par = tkLayer(ae, "Parent", { pos: [0, 0] });
    return [
      tkLayer(ae, "Locked", { pos: [50, 0], extra: { locked: true } }),
      tkLayer(ae, "Child", { pos: [60, 0], extra: { parent: par } }),
      tkLayer(ae, "3D", { pos: [70, 0], extra: { threeDLayer: true } }),
      tkLayer(ae, "Cam", { pos: [80, 0], Klass: ae.ctx.CameraLayer }),
      tkLayer(ae, "Expr", { pos: [90, 0] }),
      tkLayer(ae, "Empty", { pos: [95, 0], rect: { left: 0, top: 0, width: 0, height: 0 } }),
      tkLayer(ae, "Free1", { pos: [400, 0] }),
      tkLayer(ae, "Free2", { pos: [800, 0] })
    ];
  });
  layers[4].pos.expression = "wiggle(2, 20)";
  layers[4].pos.expressionEnabled = true;
  const before = layers.slice(0, 6).map(posOf);
  const r = call(ae, "mfLtAlign", { edge: "left", to: "selection" });
  assert.equal(r.ok, true, r.error);
  assert.deepEqual(r.data.skipped.map((x) => x.name), ["Locked", "Child", "3D", "Cam", "Expr", "Empty"]);
  assert.deepEqual(r.data.skipped.map((x) => x.reason), ["layer is locked", "it has a parent; align the parent instead",
    "3D layers are not supported yet", "cameras and lights have no size", "its Position has an expression", "it is empty at the current time"]);
  assert.deepEqual(layers.slice(0, 6).map(posOf), before, "skipped layers did not move");
  near(posOf(layers[7]), [400, 0]);
  assert.equal(call(ae, "mfLtAlign", { edge: "middle" }).ok, false, "unknown edge");
});

test("distribute centers spaces the middle layers evenly; the outer two stay", () => {
  const { ae, layers } = tkScene((ae) => [0, 900, 100, 500].map((x, i) => tkLayer(ae, "L" + i, { pos: [x, 0], ap: [50, 25] })));
  const r = call(ae, "mfLtDistribute", { axis: "x", mode: "centers" });
  assert.equal(r.ok, true, r.error);
  assert.deepEqual(layers.map((L) => posOf(L)[0]), [0, 900, 300, 600]);
  assert.equal(r.data.moved, 2);
});

test("distribute gaps leaves equal space between edges, vertically too", () => {
  /* heights 50, 150, 50; tops 0, 100, 400 -> span 0..450, gap (450 - 250) / 2 = 100 */
  const { ae, layers } = tkScene((ae) => [
    tkLayer(ae, "Top", { pos: [0, 0] }),
    tkLayer(ae, "Tall", { pos: [0, 100], rect: { left: 0, top: 0, width: 100, height: 150 } }),
    tkLayer(ae, "Low", { pos: [0, 400] })
  ]);
  const r = call(ae, "mfLtDistribute", { axis: "y", mode: "gaps" });
  assert.equal(r.ok, true, r.error);
  assert.deepEqual(layers.map((L) => posOf(L)[1]), [0, 150, 400]);
  near(r.data.gap, 100);
});

test("distribute needs three movable layers and changes nothing otherwise", () => {
  const { ae, layers } = tkScene((ae) => [tkLayer(ae, "A", { pos: [0, 0] }), tkLayer(ae, "B", { pos: [50, 0], extra: { locked: true } }), tkLayer(ae, "C", { pos: [500, 0] })]);
  const r = call(ae, "mfLtDistribute", { axis: "x" });
  assert.equal(r.ok, false);
  assert.match(r.error, /at least three layers that can move \(2 can\)/);
  assert.deepEqual(layers.map((L) => posOf(L)[0]), [0, 50, 500]);
  assert.equal(ae.log.undoOpen, 0);
});

const tkTimed = (ae, name, tin, tout, extra = {}) => {
  const L = tkLayer(ae, name, { posKeys: [{ t: 0.2, v: [0, 0] }, { t: 0.8, v: [100, 0] }], extra });
  L.startTime = tin;
  L.outPoint = tout;
  return L;
};

test("sequence staggers layers in the order you selected them, keyframes and all", () => {
  const { ae, layers: [a, b, c] } = tkScene(
    (ae) => [tkTimed(ae, "A", 2, 5), tkTimed(ae, "B", 0, 3), tkTimed(ae, "C", 4, 6)],
    (ls) => [ls[1], ls[2], ls[0]]                                       /* clicked B, then C, then A */
  );
  const r = call(ae, "mfLtSequence", { mode: "stagger", step: 0.5 });
  assert.equal(r.ok, true, r.error);
  assert.deepEqual([b, c, a].map((L) => L.inPoint), [0, 0.5, 1]);
  assert.deepEqual([b, c, a].map((L) => L.outPoint), [3, 2.5, 4], "each keeps its length");
  assert.deepEqual(c.pos.keys.map((k) => Math.round(k.t * 100) / 100), [0.7, 1.3], "keyframes travel with the layer");
});

test("sequence by stack order, chained end to end with overlap, from the playhead", () => {
  const { ae, layers: [a, b, c] } = tkScene(
    (ae) => [tkTimed(ae, "A", 0, 2), tkTimed(ae, "B", 0, 1), tkTimed(ae, "C", 0, 3)],
    (ls) => [ls[2], ls[0], ls[1]]
  );
  ae.comp.time = 1;
  const r = call(ae, "mfLtSequence", { mode: "chain", overlap: 0.25, order: "top", from: "playhead" });
  assert.equal(r.ok, true, r.error);
  assert.deepEqual([a, b, c].map((L) => L.inPoint), [1, 2.75, 3.5]);
  near(r.data.end, 6.5);
  call(ae, "mfLtSequence", { mode: "stagger", step: 1, order: "bottom" });
  assert.deepEqual([c, b, a].map((L) => L.inPoint), [3.5, 4.5, 5.5], "bottom layer first, starting where it is");
});

test("sequence skips locked layers and refuses a missing step", () => {
  const { ae, layers: [a, b] } = tkScene((ae) => [tkTimed(ae, "A", 1, 2), tkTimed(ae, "B", 1, 2, { locked: true })]);
  const r = call(ae, "mfLtSequence", { step: 0.5 });
  assert.deepEqual(r.data.skipped, [{ name: "B", reason: "layer is locked" }]);
  assert.equal(b.inPoint, 1);
  assert.equal(call(ae, "mfLtSequence", { mode: "stagger" }).ok, false);
  assert.equal(a.inPoint, 1);
});

test("trim to keyframes uses every animated property, with padding; layers without keys are skipped", () => {
  const { ae, layers: [a, b, c] } = tkScene((ae) => {
    const A = tkLayer(ae, "A", { posKeys: [{ t: 2, v: [0, 0] }, { t: 3, v: [9, 9] }] });
    A.property("ADBE Transform Group").property("ADBE Scale").keys = [{ t: 1.5, v: [0, 0] }, { t: 4, v: [100, 100] }];
    const B = tkLayer(ae, "B", {});
    const C = tkLayer(ae, "C", { posKeys: [{ t: 2, v: [0, 0] }] });
    return [A, B, C];
  });
  const r = call(ae, "mfLtTrim", { to: "keys", pad: 0.5 });
  assert.equal(r.ok, true, r.error);
  assert.deepEqual([a.inPoint, a.outPoint], [1, 4.5]);
  assert.deepEqual(r.data.skipped, [{ name: "B", reason: "it has no keyframes" }]);
  assert.deepEqual([c.inPoint, c.outPoint], [1.5, 2.5], "one keyframe plus padding still makes a span");
  assert.equal(call(ae, "mfLtTrim", { to: "keys", pad: 0 }).data.skipped[1].reason, "all its keyframes are on one frame");
});

test("trim to the work area or the comp; a late layer is trimmed in a valid order", () => {
  const { ae, layers: [a] } = tkScene((ae) => [tkLayer(ae, "A", { extra: { inPoint: 7, outPoint: 9 } })]);
  let order = [];
  let inP = 7, outP = 9;
  Object.defineProperty(a, "inPoint", { get: () => inP, set: (v) => { if (v >= outP) throw new Error("in after out"); order.push("in"); inP = v; } });
  Object.defineProperty(a, "outPoint", { get: () => outP, set: (v) => { if (v <= inP) throw new Error("out before in"); order.push("out"); outP = v; } });
  assert.equal(call(ae, "mfLtTrim", { to: "workArea" }).data.trimmed, 1);
  assert.deepEqual([inP, outP], [1, 5]);
  inP = 0.2; outP = 0.5; order = [];
  call(ae, "mfLtTrim", { to: "workArea" });
  assert.deepEqual(order, ["out", "in"], "out first when the new in is past the old out");
  call(ae, "mfLtTrim", { to: "comp" });
  assert.deepEqual([inP, outP], [0, 10]);
});

test("null at center sits at the middle of the selection, above it, spanning its time", () => {
  const { ae, layers: [a, b, c] } = tkScene((ae) => [
    tkLayer(ae, "Under", { pos: [0, 0] }),
    tkLayer(ae, "A", { pos: [100, 100], extra: { inPoint: 1, outPoint: 4 } }),
    tkLayer(ae, "B", { pos: [500, 300], extra: { inPoint: 2, outPoint: 6 } })
  ], (ls) => [ls[2], ls[1]]);
  const r = call(ae, "mfLtNullAtCenter", { parent: false });
  assert.equal(r.ok, true, r.error);
  const N = ae.comp.layers[1];
  assert.equal(N.name, "MF Null");
  assert.equal(r.data.index, 2, "directly above the top selected layer");
  assert.deepEqual(ae.comp.layers.map((L) => L.name), ["Under", "MF Null", "A", "B"]);
  near(N.property("ADBE Transform Group").property("ADBE Position").staticValue, [350, 225], "box 100..600 x 100..350");
  assert.deepEqual([N.inPoint, N.outPoint], [1, 6]);
  assert.equal(b.parent, null, "not parented unless asked");
  assert.equal(call(ae, "mfLtNullAtCenter", {}).data.name, "MF Null 2", "never reuses a name");
  assert.ok(a && c);
});

test("null at center parents layers without a parent; others keep theirs, with a reason", () => {
  const { ae, layers } = tkScene((ae) => {
    const out = tkLayer(ae, "Outside", { pos: [0, 0] });
    const p = tkLayer(ae, "P", { pos: [100, 100] });
    const kid = tkLayer(ae, "Kid", { pos: [10, 10], extra: { parent: p } });
    const other = tkLayer(ae, "Other", { pos: [10, 10], extra: { parent: out } });
    const lock = tkLayer(ae, "Lock", { pos: [300, 300], extra: { locked: true } });
    return [out, p, kid, other, lock];
  }, (ls) => ls.slice(1));
  const [out, p, kid, other, lock] = layers;
  const r = call(ae, "mfLtNullAtCenter", { parent: true, name: "Rig" });
  assert.equal(r.ok, true, r.error);
  const N = ae.comp.layers.find((L) => L.name === "Rig");
  assert.equal(p.parent, N);
  assert.equal(kid.parent, p, "its parent is in the selection and now carries it");
  assert.equal(other.parent, out);
  assert.equal(lock.parent, null);
  assert.equal(r.data.parented, 1);
  assert.deepEqual(r.data.skipped.map((x) => x.name + ": " + x.reason), ["Other: it already has a parent (Outside)", "Lock: layer is locked"]);
  near(N.property("ADBE Transform Group").property("ADBE Position").staticValue, [150, 125], "only P could be measured");
});

test("rename numbers top to bottom whatever the selection order; # pads, locked keep their name", () => {
  const { ae, layers } = tkScene((ae) => ["Shape Layer 3", "Shape Layer 2", "Logo", "Shape Layer 1"].map((n, i) =>
    tkLayer(ae, n, { extra: { locked: i === 2 } })), (ls) => [ls[3], ls[0], ls[2], ls[1]]);
  const r = call(ae, "mfLtRename", { base: "Card ##", start: 1 });
  assert.equal(r.ok, true, r.error);
  assert.deepEqual(layers.map((L) => L.name), ["Card 01", "Card 02", "Logo", "Card 03"]);
  assert.deepEqual([r.data.renamed, r.data.skipped.length], [3, 1]);
  call(ae, "mfLtRename", { find: "card", replace: "Tile", prefix: "UI ", suffix: " #", start: 10, step: 5 });
  assert.deepEqual(layers.map((L) => L.name), ["UI Tile 01 10", "UI Tile 02 15", "Logo", "UI Tile 03 20"]);
  call(ae, "mfLtRename", { find: "UI Tile ", replace: "", matchCase: true });
  assert.deepEqual(layers.map((L) => L.name), ["01 10", "02 15", "Logo", "03 20"]);
  const e = call(ae, "mfLtRename", { find: "0", replace: "", base: " " });
  assert.deepEqual(e.data.skipped.map((x) => x.reason), ["the new name would be empty", "the new name would be empty", "layer is locked", "the new name would be empty"]);
});

test("the panel's rename preview gives exactly the host's names", () => {
  const LT = require("../core/layertools.js");
  const names = ["Shape Layer 1", "shape LAYER 2", "Title", "  Spaced  ", "aaaa", "Ünïcode ✓"];
  const cases = [
    {}, { base: "Card ##" }, { base: "# of ###", start: 7, step: 3 }, { find: "shape layer", replace: "Box" },
    { find: "Shape", replace: "X", matchCase: true }, { prefix: "  ", suffix: " #", start: 0 }, { find: "aa", replace: "a" },
    { find: "a", replace: "aa" }, { base: "", find: "", step: "" }, { base: "x".repeat(300) }, { find: " ", replace: "" }
  ];
  for (const opts of cases) {
    const { ae, layers } = tkScene((ae) => names.map((n) => tkLayer(ae, n)));
    const plan = LT.renamePlan(layers.map((L) => ({ index: L.index, name: L.name, locked: false })), opts);
    call(ae, "mfLtRename", opts);
    assert.deepEqual(layers.map((L) => L.name), plan.map((x) => x.skipped ? x.from : x.to), JSON.stringify(opts));
  }
});

test("every toolkit action needs a selection and says so", () => {
  const { ae } = tkScene((ae) => [tkLayer(ae, "A")], () => []);
  for (const [fn, a] of [["mfLtAlign", { edge: "left" }], ["mfLtDistribute", {}], ["mfLtSequence", { step: 1 }], ["mfLtTrim", {}], ["mfLtNullAtCenter", {}], ["mfLtRename", { base: "x" }]]) {
    const r = call(ae, fn, a);
    assert.equal(r.ok, false, fn);
    assert.match(r.error, /Select at least one layer first/, fn);
  }
  assert.equal(ae.comp.layers.length, 1, "no null was made");
  assert.equal(ae.log.undoOpen, 0);
});

/* ---------- Self-test: the panel's runner, end to end, against this host ---------- */

function selfTestDeps(ae) {
  const ctx = { window: {}, performance: { now: () => 0 } };
  ctx.window.MF = { ui: { el: () => ({}), round: (v, d) => Math.round(v * 10 ** d) / 10 ** d },
    easing: require("../core/easing.js"), spring: require("../core/spring.js"), presets: require("../core/presets.js"), rig: require("../core/rig.js") };
  vm.createContext(ctx);
  for (const f of ["springs.js", "curves.js"]) vm.runInContext(fs.readFileSync(path.join(__dirname, "../panel/js", f), "utf8"), ctx);
  const mods = Object.fromEntries(ctx.window.MF.modules.map((m) => [m.id, m]));
  const calls = [];
  return {
    calls,
    call: (fn, args) => {
      calls.push(fn);
      const r = call(ae, fn, args || {});
      assert.equal(ae.log.undoOpen, 0, fn + " left an undo group open");
      return r.ok ? Promise.resolve(r.data) : Promise.reject(new Error(fn + ": " + r.error));
    },
    rig: ctx.window.MF.rig, spring: ctx.window.MF.spring, presets: ctx.window.MF.presets,
    saas: require("../core/saas.js"), composer: require("../core/composer.js"), expressions: require("../core/expressions.js"),
    springTargets: mods.springs._targets, curveTargets: mods.curves._targets, easePayload: mods.curves._payload
  };
}

test("the self-test runs every step against this host and cleans up after itself", async () => {
  const ST = require("../core/selftest.js");
  const ae = makeAE(KIND);
  ae.ctx.app.project.items.addFolder("Your folder");        /* made before the test: cleanup must keep these */
  ae.ctx.app.project.items.addFootage("MF logo.png");
  const deps = selfTestDeps(ae);
  const seen = [];
  const report = await ST.run(deps, { cleanup: true, onStep: (r) => seen.push(r.id) });
  const failed = report.results.filter((r) => !r.ok).map((r) => r.name + ": " + r.detail);
  assert.deepEqual(failed, [], "every step passes against the simulated After Effects");
  assert.equal(report.passed, report.total);
  assert.deepEqual(seen, ST.steps(deps).map((s) => s.id), "steps report in order");
  assert.ok(deps.calls.includes("mfApplySpring") && deps.calls.includes("mfLtRename") && deps.calls.includes("mfApplySaasPreset"));
  const left = [];
  for (let i = 1; i <= ae.ctx.app.project.numItems; i++) left.push(ae.ctx.app.project.item(i).name);
  assert.deepEqual(left, ["Your folder", "MF logo.png"], "cleanup removed the scratch comp and kept the user's items");
  const text = ST.format(report, { panel: "0.3.0", host: KIND, ae: "24.0", os: "test" });
  assert.match(text, new RegExp("Result: " + report.total + " of " + report.total + " passed"));
  assert.doesNotMatch(text, /FAIL/);
});

test("the self-test stops after a required step fails, and says why", async () => {
  const ST = require("../core/selftest.js");
  const ae = makeAE(KIND);
  const deps = selfTestDeps(ae);
  const real = deps.call;
  deps.call = (fn, args) => (fn === "mfSelfTestSetup" ? Promise.reject(new Error("mfSelfTestSetup: disk full")) : real(fn, args));
  const report = await ST.run(deps, {});
  assert.deepEqual(report.results.map((r) => [r.id, r.ok]), [["host", true], ["setup", false]]);
  const text = ST.format(report, {});
  assert.match(text, /FAIL Make the scratch comp — mfSelfTestSetup: disk full/);
  assert.match(text, /STOP  the remaining \d+ steps did not run/);
});

test("a failing check names what it found", async () => {
  const ST = require("../core/selftest.js");
  const ae = makeAE(KIND);
  const deps = selfTestDeps(ae);
  const real = deps.call;
  deps.call = (fn, args) => real(fn, args).then((r) => (fn === "mfLtRename" ? Object.assign({}, r, { names: ["Oops"] }) : r));
  const report = await ST.run(deps, { cleanup: true });
  const bad = report.results.filter((r) => !r.ok);
  assert.deepEqual(bad.map((r) => r.id), ["rename"]);
  assert.match(bad[0].detail, /names are Oops/);
  assert.equal(report.passed, report.total - 1, "the other steps still run");
});

test("anchor point to center keeps a keyframed, rotated layer where it was", () => {
  const { ae, layers: [L] } = tkScene((ae) => [tkLayer(ae, "Keyed", {
    rot: 90, rect: { left: 0, top: 0, width: 100, height: 50 },
    posKeys: [{ t: 0, v: [100, 100] }, { t: 1, v: [300, 100] }]
  })]);
  const r = call(ae, "mfMoveAnchorPoint", { ax: 0.5, ay: 0.5 });
  assert.equal(r.ok, true, r.error);
  assert.equal(r.data.moved, 1, JSON.stringify(r.data.skipped));
  near(L.property("ADBE Transform Group").property("ADBE Anchor Point").staticValue, [50, 25]);
  /* Anchor moved (50, 25) in the layer; turned 90 degrees that is (-25, 50) in the comp. */
  assert.deepEqual(plain(L.pos.keys.map((k) => k.v)), [[75, 150], [275, 150]], "every Position keyframe moves; the layer does not jump");

  const k = tkScene((ae) => [tkLayer(ae, "KeyedAnchor", { pos: [500, 500] })]);
  const apK = k.layers[0].property("ADBE Transform Group").property("ADBE Anchor Point");
  apK.keys = [{ t: 0, v: [0, 0] }, { t: 1, v: [10, 0] }];
  assert.equal(call(k.ae, "mfMoveAnchorPoint", { ax: 0.5, ay: 0.5 }).data.moved, 1);
  assert.deepEqual(plain(apK.keys.map((x) => x.v)), [[50, 25], [60, 25]], "a keyframed anchor shifts every keyframe");

  const c = tkScene((ae) => [tkLayer(ae, "Centered", { posKeys: [{ t: 0, v: [100, 100] }, { t: 1, v: [300, 100] }] })]);
  assert.equal(call(c.ae, "mfMoveAnchorPoint", { ax: 0.5, ay: 0.5, centerInComp: true }).data.moved, 1);
  assert.deepEqual(plain(c.layers[0].pos.keys.map((k) => k.v)), [[960, 540], [1160, 540]], "centered at the playhead, the motion keeps its shape");

  const p = tkScene((ae) => { const par = tkLayer(ae, "P"); return [tkLayer(ae, "Child", { extra: { parent: par } })]; });
  assert.match(call(p.ae, "mfMoveAnchorPoint", { centerInComp: true }).data.skipped[0].reason, /has a parent/);
});
