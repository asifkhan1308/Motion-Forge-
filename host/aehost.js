/*
 * MotionForge host adapter for UXP (After Effects 24+).
 *
 * The only code that touches the After Effects project under UXP. The
 * panel's UXP backend requires this module and calls these functions
 * with a plain args object; each returns a plain envelope:
 *
 *   { ok: true,  data: { ... } }
 *   { ok: false, error: "plain-language reason" }
 *
 * This file is a line-for-line port of host/hostscript.jsx with three
 * mechanical differences:
 *   - No MFJSON block: UXP's native JSON is used directly.
 *   - No URI/JSON string transit: args arrive as plain objects, and
 *     envelopes are plain objects returned from the function.
 *   - module.exports lists every RPC function for the UXP backend.
 *
 * Everything that reaches the AE scripting DOM (app, CompItem, Property,
 * KeyframeEase, ...) is funnelled through the `AE` bindings resolved
 * once at the top. If your AE/UXP build names them differently, adjust
 * `resolveAE()` and nothing else needs to change.
 *
 * Rules every write follows (unchanged from hostscript.jsx):
 *   - one undo group per call, closed in a finally block
 *   - each target is handled in its own try/catch: one bad property is
 *     reported as skipped and the rest still apply
 *   - locked layers are skipped with a reason, never unlocked
 *   - only properties and effects MotionForge created are changed
 */
"use strict";

/* ---------- Host DOM bindings ---------- */
/*
 * UXP for After Effects exposes the scripting DOM through the
 * "aftereffects" module and/or as script globals, depending on the
 * build. Try the module first, fall back to globals. If both miss,
 * every call fails with a clear reason naming which binding is missing.
 */
var AE = (function () {
  var m = null;
  try { m = require("aftereffects"); } catch (e) { /* not available in this build */ }
  var g = (typeof globalThis !== "undefined") ? globalThis : {};
  function pick(name) { return (m && m[name]) || g[name]; }
  return {
    app: pick("app"),
    CompItem: pick("CompItem"),
    TextLayer: pick("TextLayer"),
    ShapeLayer: pick("ShapeLayer"),
    CameraLayer: pick("CameraLayer"),
    LightLayer: pick("LightLayer"),
    SolidSource: pick("SolidSource"),
    KeyframeEase: pick("KeyframeEase"),
    PropertyType: pick("PropertyType"),
    PropertyValueType: pick("PropertyValueType"),
    KeyframeInterpolationType: pick("KeyframeInterpolationType")
  };
})();

function mfAssertHost() {
  var missing = [];
  var need = ["app", "CompItem", "KeyframeEase", "PropertyType", "PropertyValueType", "KeyframeInterpolationType"];
  for (var i = 0; i < need.length; i++) { if (!AE[need[i]]) { missing.push(need[i]); } }
  if (missing.length) { throw new Error("After Effects scripting DOM is not reachable (missing: " + missing.join(", ") + "). Check this plugin's UXP manifest permissions."); }
}

var MF_HOST_VERSION = "0.2.1";
var MF_RIG_PREFIX = "// MotionForge spring rig";
var MF_SLIDERS_TAG = "// sliders: ";
var MF_SLIDER_MATCH = "ADBE Slider Control";
var MF_MAX_KEYS_REPORTED = 200;
var MF_MAX_BAKE_FRAMES = 20000;
var MF_MAX_BAKE_SETTLE = 30; /* seconds a bake may run past its tail waiting for the spring to settle */

/* ---------- Utilities ---------- */

function mfIsArray(v) {
  return Array.isArray(v) || (v !== null && typeof v === "object" && typeof v.length === "number" && typeof v.splice === "function");
}

function mfIndexOf(list, item) {
  for (var i = 0; i < list.length; i++) { if (list[i] === item) { return i; } }
  return -1;
}

function mfOk(data) { return { ok: true, data: data === undefined ? {} : data }; }
function mfFail(msg) { return { ok: false, error: String(msg) }; }
function mfErr(e) { return (e && e.message) ? e.message : String(e); }

function mfWithUndo(label, fn) {
  var comp = mfActiveComp(), data;
  if (!comp) { return mfFail("Open a composition first."); }
  AE.app.beginUndoGroup("MotionForge: " + label);
  try {
    data = fn(comp);
  } catch (e) {
    return mfFail(label + " stopped: " + mfErr(e) + ". Use Edit > Undo to revert any partial change.");
  } finally {
    AE.app.endUndoGroup();
  }
  return mfOk(data);
}

/* ---------- Project access ---------- */

function mfActiveComp() {
  var item = AE.app && AE.app.project ? AE.app.project.activeItem : null;
  return (item && item instanceof AE.CompItem) ? item : null;
}

function mfLayerType(layer) {
  if (AE.TextLayer && layer instanceof AE.TextLayer) { return "text"; }
  if (AE.ShapeLayer && layer instanceof AE.ShapeLayer) { return "shape"; }
  if (AE.CameraLayer && layer instanceof AE.CameraLayer) { return "camera"; }
  if (AE.LightLayer && layer instanceof AE.LightLayer) { return "light"; }
  if (layer.nullLayer) { return "null"; }
  if (layer.adjustmentLayer) { return "adjustment"; }
  if (layer.source instanceof AE.CompItem) { return "precomp"; }
  if (layer.source && AE.SolidSource && layer.source.mainSource instanceof AE.SolidSource) { return "solid"; }
  if (layer.hasVideo === false && layer.hasAudio) { return "audio"; }
  if (layer.source && layer.source.mainSource && layer.source.mainSource.isStill) { return "image"; }
  return "footage";
}

function mfPropPath(prop) {
  var path = [], p = prop;
  while (p && p.parentProperty) {
    path.unshift(p.propertyIndex);
    p = p.parentProperty;
  }
  return path;
}

function mfResolve(comp, layerIndex, path) {
  if (layerIndex < 1 || layerIndex > comp.numLayers) { return null; }
  var p = comp.layer(layerIndex);
  for (var i = 0; i < path.length && p; i++) { p = p.property(path[i]); }
  return p || null;
}

function mfValueOut(v) {
  if (mfIsArray(v)) { var r = []; for (var i = 0; i < v.length; i++) { r.push(v[i]); } return r; }
  return typeof v === "number" ? v : null;
}

function mfIsAnimatable(p) {
  if (!p || p.propertyType !== AE.PropertyType.PROPERTY || !p.canVaryOverTime) { return false; }
  var t = p.propertyValueType, V = AE.PropertyValueType;
  return t !== V.NO_VALUE && t !== V.CUSTOM_VALUE && t !== V.MARKER &&
         t !== V.LAYER_INDEX && t !== V.MASK_INDEX && t !== V.SHAPE && t !== V.TEXT_DOCUMENT;
}

function mfIsRig(p) {
  try {
    return p.canSetExpression && typeof p.expression === "string" && p.expression.indexOf(MF_RIG_PREFIX) === 0;
  } catch (e) { return false; }
}

function mfRigSliders(p, legacyNames) {
  var lines = p.expression.split("\n");
  for (var i = 0; i < lines.length && i < 4; i++) {
    if (lines[i].indexOf(MF_SLIDERS_TAG) === 0) {
      try { return JSON.parse(lines[i].substr(MF_SLIDERS_TAG.length)); } catch (e) { return []; }
    }
  }
  return legacyNames || [];
}

function mfInterpName(t) {
  var K = AE.KeyframeInterpolationType;
  if (t === K.HOLD) { return "hold"; }
  if (t === K.LINEAR) { return "linear"; }
  return "bezier";
}

function mfEaseOut(list) {
  var out = [];
  for (var i = 0; i < list.length; i++) { out.push({ speed: list[i].speed, influence: list[i].influence }); }
  return out;
}

function mfExpand(p, layer) {
  var out = [];
  if (p.dimensionsSeparated === true && typeof p.getSeparationFollower === "function") {
    var dims = layer.threeDLayer ? 3 : 2;
    for (var d = 0; d < dims; d++) { out.push(p.getSeparationFollower(d)); }
    return out;
  }
  return [p];
}

/* ---------- Read ---------- */

function mfPing() {
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  return mfOk({ version: MF_HOST_VERSION, appVersion: String(AE.app.version) });
}

function mfGetSelection() {
  try {
    mfAssertHost();
    var comp = mfActiveComp();
    if (!comp) { return mfOk({ comp: null, layers: [], props: [] }); }
    var layers = [], out = [], seen = {}, i, j, m, layer, props, expanded, p, keys, sel, id;
    for (i = 0; i < comp.selectedLayers.length; i++) {
      layer = comp.selectedLayers[i];
      layers.push({ index: layer.index, name: layer.name, type: mfLayerType(layer), locked: layer.locked });
      props = layer.selectedProperties;
      for (j = 0; j < props.length; j++) {
        expanded = mfExpand(props[j], layer);
        for (m = 0; m < expanded.length; m++) {
          p = expanded[m];
          if (!mfIsAnimatable(p)) { continue; }
          id = layer.index + ":" + mfPropPath(p).join(".");
          if (seen[id]) { continue; }
          seen[id] = true;
          keys = [];
          sel = p.selectedKeys;
          for (var s = 0; s < sel.length && keys.length < MF_MAX_KEYS_REPORTED; s++) {
            var k = sel[s];
            keys.push({
              index: k,
              time: p.keyTime(k),
              value: mfValueOut(p.keyValue(k)),
              inEase: mfEaseOut(p.keyInTemporalEase(k)),
              outEase: mfEaseOut(p.keyOutTemporalEase(k)),
              inType: mfInterpName(p.keyInInterpolationType(k)),
              outType: mfInterpName(p.keyOutInterpolationType(k))
            });
          }
          out.push({
            layerIndex: layer.index,
            layerName: layer.name,
            path: mfPropPath(p),
            name: p.name,
            matchName: p.matchName,
            parentName: p.parentProperty ? p.parentProperty.name : "",
            spatial: p.isSpatial === true,
            separated: p.matchName.indexOf("ADBE Position_") === 0,
            easeDims: p.numKeys > 0 ? p.keyInTemporalEase(1).length : 0,
            numKeys: p.numKeys,
            selectedKeyCount: sel.length,
            canExpress: p.canSetExpression,
            hasRig: mfIsRig(p),
            hasOtherExpression: p.canSetExpression && p.expression !== "" && !mfIsRig(p),
            locked: layer.locked,
            keys: keys
          });
        }
      }
    }
    return mfOk({
      comp: { name: comp.name, fps: comp.frameRate, duration: comp.duration, time: comp.time },
      layers: layers,
      props: out
    });
  } catch (e) {
    return mfFail("Could not read the selection: " + mfErr(e));
  }
}

/* ---------- Spring rig ---------- */

function mfEnsureSlider(layer, name, value) {
  var fx = layer.property("ADBE Effect Parade"), eff = fx.property(name), slider;
  if (eff && eff.matchName !== MF_SLIDER_MATCH) {
    throw new Error("an effect named \"" + name + "\" already exists and is not a Slider Control");
  }
  if (!eff) {
    if (!fx.canAddProperty(MF_SLIDER_MATCH)) { throw new Error("this layer cannot take effects"); }
    eff = fx.addProperty(MF_SLIDER_MATCH);
    eff.name = name;
  }
  slider = eff.property(1);
  if (slider.numKeys === 0 && slider.expression === "") { slider.setValue(value); }
}

function mfRemoveSliders(layer, names) {
  var fx = layer.property("ADBE Effect Parade"), eff;
  for (var i = 0; i < names.length; i++) {
    eff = fx.property(names[i]);
    if (eff && eff.matchName === MF_SLIDER_MATCH) { eff.remove(); }
  }
}

function mfSlidersInUse(group, names, legacy) {
  for (var i = 1; i <= group.numProperties; i++) {
    var p = group.property(i);
    if (p.propertyType === AE.PropertyType.PROPERTY) {
      if (mfIsRig(p)) {
        var used = mfRigSliders(p, legacy);
        for (var j = 0; j < names.length; j++) { if (mfIndexOf(used, names[j]) >= 0) { return true; } }
      }
    } else if (p.numProperties > 0 && mfSlidersInUse(p, names, legacy)) {
      return true;
    }
  }
  return false;
}

function mfCleanupSliders(layer, names, legacy) {
  var unused = [];
  for (var i = 0; i < names.length; i++) {
    if (!mfSlidersInUse(layer, [names[i]], legacy)) { unused.push(names[i]); }
  }
  mfRemoveSliders(layer, unused);
}

function mfLabel(layer, p) { return layer.name + " > " + p.name; }

/* The names in a [{ name, value }] slider list. */
function mfSliderNames(sliders) {
  var out = [], i;
  for (i = 0; i < sliders.length; i++) { out.push(sliders[i].name); }
  return out;
}

/* True when a and b (numbers or equal-length arrays) differ by at most eps in every dimension. */
function mfNear(a, b, eps) {
  var i;
  if (typeof a === "number") { return Math.abs(a - b) <= eps; }
  for (i = 0; i < a.length; i++) { if (Math.abs(a[i] - b[i]) > eps) { return false; } }
  return true;
}

/* Settle tolerance for a bake: 0.05% of the largest distance any keyframe sits from the final value. */
function mfSettleEps(p, target) {
  var range = 0, k, v, d;
  for (k = 1; k <= p.numKeys; k++) {
    v = p.keyValue(k);
    if (typeof v === "number") { range = Math.max(range, Math.abs(v - target)); }
    else { for (d = 0; d < v.length; d++) { range = Math.max(range, Math.abs(v[d] - target[d])); } }
  }
  return Math.max(range * 5e-4, 1e-4);
}

function mfApplySpring(args) {
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  if (!args || !args.targets || !args.targets.length) { return mfFail("Select keyframed properties to spring."); }
  return mfWithUndo("Apply Spring", function (comp) {
    var applied = 0, skipped = [], i, j, t, layer, p, prev, oldNames;
    for (i = 0; i < args.targets.length; i++) {
      t = args.targets[i];
      p = mfResolve(comp, t.layerIndex, t.path);
      if (!p) { skipped.push({ name: "A property", reason: "no longer exists; the selection changed" }); continue; }
      layer = comp.layer(t.layerIndex);
      try {
        if (layer.locked) { skipped.push({ name: mfLabel(layer, p), reason: "layer is locked" }); continue; }
        if (!p.canSetExpression) { skipped.push({ name: mfLabel(layer, p), reason: "does not take expressions" }); continue; }
        if (p.numKeys < 2) { skipped.push({ name: mfLabel(layer, p), reason: "needs at least two keyframes" }); continue; }
        if (p.expression !== "" && !mfIsRig(p) && !args.replaceExpressions) {
          skipped.push({ name: mfLabel(layer, p), reason: "already has an expression" });
          continue;
        }
        prev = p.expression;
        oldNames = mfIsRig(p) ? mfRigSliders(p, args.legacyNames) : [];
        for (j = 0; j < t.sliders.length; j++) { mfEnsureSlider(layer, t.sliders[j].name, t.sliders[j].value); }
        p.expression = t.expression;
        p.expressionEnabled = true;
        p.valueAtTime(comp.time, false);          /* force evaluation so expressionError is filled */
        if (p.expressionError) {
          var why = p.expressionError;
          /* Put back what was there and drop sliders nothing reads. */
          p.expression = prev;
          mfCleanupSliders(layer, mfSliderNames(t.sliders), args.legacyNames);
          skipped.push({ name: mfLabel(layer, p), reason: "expression error: " + why });
          continue;
        }
        /* A re-applied rig may use new slider names (the label changed): drop the old ones once unused. */
        if (oldNames.length) { mfCleanupSliders(layer, oldNames, args.legacyNames); }
        applied++;
      } catch (e) {
        skipped.push({ name: mfLabel(layer, p), reason: mfErr(e) });
      }
    }
    return { applied: applied, skipped: skipped };
  });
}

function mfRemoveSpring(args) {
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  if (!args || !args.targets || !args.targets.length) { return mfFail("Select properties with a MotionForge spring."); }
  return mfWithUndo("Remove Spring", function (comp) {
    var removed = 0, skipped = [], i, t, layer, p, names;
    for (i = 0; i < args.targets.length; i++) {
      t = args.targets[i];
      p = mfResolve(comp, t.layerIndex, t.path);
      if (!p || !mfIsRig(p)) { continue; }
      layer = comp.layer(t.layerIndex);
      try {
        if (layer.locked) { skipped.push({ name: mfLabel(layer, p), reason: "layer is locked" }); continue; }
        names = mfRigSliders(p, args.legacyNames);
        p.expression = "";
        mfCleanupSliders(layer, names, args.legacyNames);
        removed++;
      } catch (e) {
        skipped.push({ name: mfLabel(layer, p), reason: mfErr(e) });
      }
    }
    return { removed: removed, skipped: skipped };
  });
}

function mfBakeSpring(args) {
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  if (!args || !args.targets || !args.targets.length) { return mfFail("Select properties with a MotionForge spring."); }
  return mfWithUndo("Bake Spring", function (comp) {
    var baked = 0, skipped = [], dt = comp.frameDuration;
    var i, t, layer, p, names, first, last, frames, n, f, times, vals, k, target, eps, limit;
    for (i = 0; i < args.targets.length; i++) {
      t = args.targets[i];
      p = mfResolve(comp, t.layerIndex, t.path);
      if (!p || !mfIsRig(p)) { continue; }
      layer = comp.layer(t.layerIndex);
      try {
        if (layer.locked) { skipped.push({ name: mfLabel(layer, p), reason: "layer is locked" }); continue; }
        if (p.numKeys < 2) { skipped.push({ name: mfLabel(layer, p), reason: "needs at least two keyframes" }); continue; }
        first = p.keyTime(1);
        last = p.keyTime(p.numKeys) + Math.max(0, Number(args.tail) || 2);
        frames = Math.ceil((last - first) / dt - 1e-9);
        if (!(frames >= 1)) { skipped.push({ name: mfLabel(layer, p), reason: "nothing to bake" }); continue; }
        if (frames > MF_MAX_BAKE_FRAMES) { skipped.push({ name: mfLabel(layer, p), reason: "more than " + MF_MAX_BAKE_FRAMES + " frames to bake" }); continue; }
        times = [];
        vals = [];
        for (n = 0; n <= frames; n++) {
          f = first + n * dt;
          times.push(f);
          vals.push(p.valueAtTime(f, false));
        }
        /* The sliders may have been edited since the spring was applied, so the tail is a minimum:
           keep sampling until two frames in a row sit on the last keyframe's value. */
        target = p.keyValue(p.numKeys);
        eps = mfSettleEps(p, target);
        limit = Math.min(MF_MAX_BAKE_FRAMES, frames + Math.ceil(MF_MAX_BAKE_SETTLE / dt));
        while (n <= limit && !(mfNear(vals[vals.length - 1], target, eps) && mfNear(vals[vals.length - 2], target, eps))) {
          f = first + n * dt;
          times.push(f);
          vals.push(p.valueAtTime(f, false));
          n++;
        }
        names = mfRigSliders(p, args.legacyNames);
        p.expression = "";
        for (k = p.numKeys; k >= 1; k--) { p.removeKey(k); }
        p.setValuesAtTimes(times, vals);
        mfCleanupSliders(layer, names, args.legacyNames);
        baked++;
      } catch (e) {
        skipped.push({ name: mfLabel(layer, p), reason: mfErr(e) });
      }
    }
    return { baked: baked, skipped: skipped };
  });
}

/* ---------- Curves ---------- */

function mfEase(list) {
  var out = [], i, sp, inf;
  for (i = 0; i < list.length; i++) {
    sp = Number(list[i].speed);
    inf = Number(list[i].influence);
    if (!isFinite(sp)) { sp = 0; }
    if (!isFinite(inf)) { inf = 33.33; }
    out.push(new AE.KeyframeEase(sp, Math.max(0.1, Math.min(100, inf))));
  }
  return out;
}

function mfApplyEase(args) {
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  if (!args || !args.targets || !args.targets.length) { return mfFail("Select two or more neighbouring keyframes."); }
  return mfWithUndo("Apply Curve", function (comp) {
    var changed = 0, skipped = [], i, j, t, layer, p, k, inE, outE, inT, outT, need;
    for (i = 0; i < args.targets.length; i++) {
      t = args.targets[i];
      p = mfResolve(comp, t.layerIndex, t.path);
      if (!p) { skipped.push({ name: "A property", reason: "no longer exists; the selection changed" }); continue; }
      layer = comp.layer(t.layerIndex);
      if (layer.locked) { skipped.push({ name: mfLabel(layer, p), reason: "layer is locked" }); continue; }
      for (j = 0; j < t.keys.length; j++) {
        k = t.keys[j];
        try {
          if (k.index < 1 || k.index > p.numKeys) { continue; }
          if (p.isSpatial && p.keyRoving(k.index)) {
            skipped.push({ name: mfLabel(layer, p) + " key " + k.index, reason: "roving keyframe has no ease" });
            continue;
          }
          need = p.keyInTemporalEase(k.index).length;
          inE = k.inEase ? mfEase(k.inEase) : p.keyInTemporalEase(k.index);
          outE = k.outEase ? mfEase(k.outEase) : p.keyOutTemporalEase(k.index);
          if (inE.length !== need || outE.length !== need) {
            skipped.push({ name: mfLabel(layer, p), reason: "ease dimensions do not match" });
            continue;
          }
          inT = k.inEase ? AE.KeyframeInterpolationType.BEZIER : p.keyInInterpolationType(k.index);
          outT = k.outEase ? AE.KeyframeInterpolationType.BEZIER : p.keyOutInterpolationType(k.index);
          p.setInterpolationTypeAtKey(k.index, inT, outT);
          p.setTemporalEaseAtKey(k.index, inE, outE);
          changed++;
        } catch (e) {
          skipped.push({ name: mfLabel(layer, p) + " key " + k.index, reason: mfErr(e) });
        }
      }
    }
    return { changed: changed, skipped: skipped };
  });
}

/* ---------- SaaS Animation Library ---------- */

function mfSaasWriteKeys(prop, t0, t1, v0, v1, outEase, inEase) {
  if (!prop || !prop.canVaryOverTime) { return; }
  prop.setValueAtTime(t0, v0);
  prop.setValueAtTime(t1, v1);
  var k1 = prop.nearestKeyIndex(t0);
  var k2 = prop.nearestKeyIndex(t1);
  try {
    var need = prop.keyInTemporalEase(k1).length;
    if (outEase && outEase.length === need) {
      prop.setInterpolationTypeAtKey(k1, AE.KeyframeInterpolationType.BEZIER, AE.KeyframeInterpolationType.BEZIER);
      prop.setTemporalEaseAtKey(k1, prop.keyInTemporalEase(k1), mfEase(outEase));
    }
    if (inEase && inEase.length === need) {
      prop.setInterpolationTypeAtKey(k2, AE.KeyframeInterpolationType.BEZIER, AE.KeyframeInterpolationType.BEZIER);
      prop.setTemporalEaseAtKey(k2, mfEase(inEase), prop.keyOutTemporalEase(k2));
    }
  } catch (e) { /* keep linear keys if AE rejects ease */ }
}

function mfSaasApplyTracks(layer, args) {
  var xform = layer.property("ADBE Transform Group");
  var tracks = args.tracks || [];
  if (args.threeD) { try { layer.threeDLayer = true; } catch (e3) {} }
  if (args.motionBlur) { try { layer.motionBlur = true; } catch (emb) {} }
  for (var i = 0; i < tracks.length; i++) {
    var tr = tracks[i];
    if (tr.prop === "opacity") {
      mfSaasWriteKeys(xform.property("ADBE Opacity"), tr.t0, tr.t1, tr.from, tr.to, tr.outEase, tr.inEase);
    } else if (tr.prop === "scale") {
      var v0 = !layer.threeDLayer && tr.from.length > 2 ? [tr.from[0], tr.from[1]] : tr.from;
      var v1 = !layer.threeDLayer && tr.to.length > 2 ? [tr.to[0], tr.to[1]] : tr.to;
      mfSaasWriteKeys(xform.property("ADBE Scale"), tr.t0, tr.t1, v0, v1, tr.outEase, tr.inEase);
    } else if (tr.prop === "positionOffset") {
      var posProp = xform.property("ADBE Position");
      if (posProp) {
        var basePos = posProp.valueAtTime(tr.t0, false);
        var p0 = [basePos[0] + tr.from[0], basePos[1] + tr.from[1]];
        var p1 = [basePos[0] + tr.to[0], basePos[1] + tr.to[1]];
        if (basePos.length > 2) { p0.push(basePos[2]); p1.push(basePos[2]); }
        mfSaasWriteKeys(posProp, tr.t0, tr.t1, p0, p1, tr.outEase, tr.inEase);
      }
    } else if (tr.prop === "rotateX" && layer.threeDLayer) {
      mfSaasWriteKeys(xform.property("ADBE Rotate X"), tr.t0, tr.t1, tr.from, tr.to, tr.outEase, tr.inEase);
    } else if (tr.prop === "rotateY" && layer.threeDLayer) {
      mfSaasWriteKeys(xform.property("ADBE Rotate Y"), tr.t0, tr.t1, tr.from, tr.to, tr.outEase, tr.inEase);
    } else if (tr.prop === "rotateZ") {
      mfSaasWriteKeys(xform.property("ADBE Rotate Z"), tr.t0, tr.t1, tr.from, tr.to, tr.outEase, tr.inEase);
    } else if (tr.prop === "blur") {
      var fx = layer.property("ADBE Effect Parade");
      if (fx && fx.canAddProperty("ADBE Gaussian Blur 2")) {
        var blurEff = fx.property("MF SaaS Blur") || fx.addProperty("ADBE Gaussian Blur 2");
        blurEff.name = "MF SaaS Blur";
        mfSaasWriteKeys(blurEff.property(1), tr.t0, tr.t1, tr.from, tr.to, tr.outEase, tr.inEase);
      }
    }
  }
}

function mfSaasCreateComponent(comp, args) {
  var dims = args.dimensions || [720, 420];
  var cols = args.colors || {};
  var layer;
  if (args.layerKind === "text") {
    layer = comp.layers.addText(String(args.headline || args.presetName || "MotionForge"));
  } else {
    layer = comp.layers.addShape();
    var contents = layer.property("ADBE Root Vectors Group");
    if (contents && contents.canAddProperty("ADBE Vector Group")) {
      var grp = contents.addProperty("ADBE Vector Group");
      grp.name = "SaaS Surface";
      var rect = grp.property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Rect");
      rect.property("ADBE Vector Rect Size").setValue([dims[0], dims[1]]);
      rect.property("ADBE Vector Rect Roundness").setValue(Number(args.borderRadius) || 14);
      var fill = grp.property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Fill");
      if (cols.surface) { fill.property("ADBE Vector Fill Color").setValue(cols.surface); }
      var stroke = grp.property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Stroke");
      if (cols.primary) { stroke.property("ADBE Vector Stroke Color").setValue(cols.primary); }
      stroke.property("ADBE Vector Stroke Width").setValue(Number(args.borderWidth) || 1.5);
    }
    var fx = layer.property("ADBE Effect Parade");
    if (fx && args.shadowSoftness > 0 && fx.canAddProperty("ADBE Drop Shadow")) {
      var sh = fx.addProperty("ADBE Drop Shadow");
      sh.name = "MF SaaS Shadow";
    }
  }
  layer.name = "MF · " + (args.presetName || "SaaS Element");
  layer.inPoint = Math.max(0, Number(args.startTime) || 0);
  try { layer.comment = "MF_SAAS:" + JSON.stringify(args.meta || {}); } catch (ec) {}
  mfSaasApplyTracks(layer, args);
  return layer;
}

function mfApplySaasPreset(args) {
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  return mfWithUndo("SaaS " + (args.presetName || "Preset"), function (comp) {
    var created = [], applied = 0, skipped = [], targets = [];
    if (args.mode === "modifier") {
      if (args.targetLayerIndex >= 1 && args.targetLayerIndex <= comp.numLayers) {
        targets.push(comp.layer(args.targetLayerIndex));
      } else {
        for (var i = 0; i < comp.selectedLayers.length; i++) { targets.push(comp.selectedLayers[i]); }
      }
      if (!targets.length) { throw new Error("Select a layer to apply this modifier."); }
      for (var j = 0; j < targets.length; j++) {
        var layer = targets[j];
        if (layer.locked) { skipped.push({ name: layer.name, reason: "layer is locked" }); continue; }
        try {
          mfSaasApplyTracks(layer, args);
          try { layer.comment = "MF_SAAS:" + JSON.stringify(args.meta || {}); } catch (ec2) {}
          applied++;
        } catch (el) {
          skipped.push({ name: layer.name, reason: mfErr(el) });
        }
      }
      return { mode: "modifier", applied: applied, skipped: skipped, created: created };
    }
    var createdLayer = mfSaasCreateComponent(comp, args);
    created.push({ index: createdLayer.index, name: createdLayer.name });
    return { mode: "component", applied: 1, skipped: skipped, created: created };
  });
}

function mfRemoveSaasLayer(args) {
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  return mfWithUndo("Remove SaaS Layer", function (comp) {
    var idx = Number(args.layerIndex) || 0;
    if (idx < 1 || idx > comp.numLayers) { throw new Error("Layer no longer exists."); }
    var layer = comp.layer(idx);
    if (layer.locked) { throw new Error("Layer is locked."); }
    layer.remove();
    return { removed: 1 };
  });
}

function mfBuildAeProject(args) {
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  if (!AE.app.project) { AE.app.newProject(); }
  AE.app.beginUndoGroup("MotionForge Build AE Project");
  try {
    var compName = String(args.compName || "MotionForge SaaS Kit");
    var w = Math.max(320, Math.round(Number(args.width) || 1920));
    var h = Math.max(320, Math.round(Number(args.height) || 1080));
    var fps = Math.max(12, Math.min(120, Number(args.fps) || 30));
    var dur = Math.max(2, Math.min(120, Number(args.duration) || 10));
    var folder = AE.app.project.items.addFolder("MotionForge SaaS Kit");
    var comp = AE.app.project.items.addComp(compName, w, h, 1, dur, fps);
    comp.parentFolder = folder;
    if (args.bgColor) { comp.bgColor = args.bgColor; }

    var ctrlNull = comp.layers.addNull();
    ctrlNull.name = "CONTROLS";
    ctrlNull.guideLayer = true;
    var bg = comp.layers.addSolid(args.bgColor || [0.043, 0.047, 0.063], "MF · Studio Backdrop", w, h, 1, dur);
    bg.locked = true;

    var items = args.items || [];
    var created = [];
    for (var i = 0; i < items.length; i++) {
      var layer = mfSaasCreateComponent(comp, items[i]);
      try { layer.moveBefore(bg); } catch (emv) {}
      created.push({ index: layer.index, name: layer.name });
    }
    try { ctrlNull.moveToBeginning(); } catch (em2) {}
    try { comp.openInViewer(); } catch (eov) {}
    return mfOk({ built: true, compName: comp.name, width: w, height: h, fps: fps, layers: created.length });
  } catch (e) {
    return mfFail(mfErr(e));
  } finally {
    AE.app.endUndoGroup();
  }
}

function mfImportSaasAep(args) {
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  return mfWithUndo("SaaS Kit Import " + (args.presetName || "Template"), function (comp) {
    var createdLayer = mfSaasCreateComponent(comp, args);
    return {
      mode: "procedural-fallback",
      reused: false,
      applied: 1,
      created: [{ index: createdLayer.index, name: createdLayer.name }],
      skipped: []
    };
  });
}

function mfApplyBrandKitAll(args) {
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  if (!AE.app.project) { return mfFail("Open a project first."); }
  AE.app.beginUndoGroup("SaaS Kit: Apply Brand Kit to All");
  try {
    var updated = 0;
    for (var i = 1; i <= AE.app.project.numItems; i++) {
      var item = AE.app.project.item(i);
      if (!(item instanceof AE.CompItem)) { continue; }
      for (var j = 1; j <= item.numLayers; j++) {
        var layer = item.layer(j);
        if (layer.locked) { continue; }
        if (layer.name !== "CONTROLS" && layer.name !== "MF Brand Controls") { continue; }
        var fx = layer.property("ADBE Effect Parade");
        if (!fx) { continue; }
        var ef;
        if (args.primaryRgb) { ef = fx.property("Primary Accent") || fx.property("Primary Color"); if (ef) { ef.property(1).setValue(args.primaryRgb); } }
        if (args.secondaryRgb) { ef = fx.property("Secondary Accent"); if (ef) { ef.property(1).setValue(args.secondaryRgb); } }
        if (args.surfaceRgb) { ef = fx.property("Surface Dark") || fx.property("Surface Color"); if (ef) { ef.property(1).setValue(args.surfaceRgb); } }
        if (args.surfaceLightRgb) { ef = fx.property("Surface Light"); if (ef) { ef.property(1).setValue(args.surfaceLightRgb); } }
        if (args.textRgb) { ef = fx.property("Text Primary") || fx.property("Text Color"); if (ef) { ef.property(1).setValue(args.textRgb); } }
        if (args.mutedRgb) { ef = fx.property("Muted Text"); if (ef) { ef.property(1).setValue(args.mutedRgb); } }
        if (args.borderRadius != null) { ef = fx.property("Global Corner Radius") || fx.property("Corner Radius"); if (ef) { ef.property(1).setValue(Number(args.borderRadius)); } }
        if (args.themeModeNum != null) { ef = fx.property("Theme Mode"); if (ef) { ef.property(1).setValue(Number(args.themeModeNum)); } }
        updated++;
      }
    }
    return mfOk({ updated: updated });
  } catch (e) {
    return mfFail(mfErr(e));
  } finally {
    AE.app.endUndoGroup();
  }
}

function mfExportSelectedAep(args) {
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  var comp = mfActiveComp();
  if (!comp) { return mfFail("Open a composition to export as .AEP."); }
  AE.app.beginUndoGroup("SaaS Kit: Export Standalone .AEP");
  try {
    if (args.reduceProject !== false && typeof AE.app.project.reduceProject === "function") {
      AE.app.project.reduceProject([comp]);
    }
    var saved = typeof AE.app.project.saveWithDialog === "function" ? AE.app.project.saveWithDialog() : false;
    return mfOk({ exported: !!saved, compName: comp.name });
  } catch (e) {
    return mfFail(mfErr(e));
  } finally {
    AE.app.endUndoGroup();
  }
}

/* ---------- Expression Library ---------- */

function mfExprMatchName(propKey) {
  if (propKey === "position") { return "ADBE Position"; }
  if (propKey === "scale") { return "ADBE Scale"; }
  if (propKey === "rotation") { return "ADBE Rotate Z"; }
  if (propKey === "opacity") { return "ADBE Opacity"; }
  return null;
}

function mfCollectExprTargets(comp, targetProp) {
  var list = [], seen = {}, i, j, m, layer, props, expanded, p, xform, match, id;
  var matchName = mfExprMatchName(targetProp);
  for (i = 0; i < comp.selectedLayers.length; i++) {
    layer = comp.selectedLayers[i];
    if (matchName) {
      xform = layer.property("ADBE Transform Group");
      match = xform ? xform.property(matchName) : null;
      if (match) {
        expanded = mfExpand(match, layer);
        for (m = 0; m < expanded.length; m++) {
          list.push({ layer: layer, prop: expanded[m] });
        }
      }
      continue;
    }
    props = layer.selectedProperties;
    var foundOnLayer = false;
    for (j = 0; j < props.length; j++) {
      expanded = mfExpand(props[j], layer);
      for (m = 0; m < expanded.length; m++) {
        p = expanded[m];
        if (!mfIsAnimatable(p)) { continue; }
        id = layer.index + ":" + mfPropPath(p).join(".");
        if (seen[id]) { continue; }
        seen[id] = true;
        list.push({ layer: layer, prop: p });
        foundOnLayer = true;
      }
    }
    if (!foundOnLayer) {
      xform = layer.property("ADBE Transform Group");
      match = xform ? xform.property("ADBE Position") : null;
      if (match) {
        expanded = mfExpand(match, layer);
        for (m = 0; m < expanded.length; m++) {
          list.push({ layer: layer, prop: expanded[m] });
        }
      }
    }
  }
  return list;
}

function mfApplyExpression(args) {
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  if (!args || !args.expression) { return mfFail("Expression code is empty."); }
  return mfWithUndo("Apply Expression " + (args.name || ""), function (comp) {
    var targets = mfCollectExprTargets(comp, args.targetProp || "auto");
    if (!targets.length) { throw new Error("Select at least one layer or property first."); }
    var applied = 0, skipped = [], sliders = args.sliders || [], i, j, item, layer, p;
    for (i = 0; i < targets.length; i++) {
      item = targets[i];
      layer = item.layer;
      p = item.prop;
      try {
        if (layer.locked) { skipped.push({ name: mfLabel(layer, p), reason: "layer is locked" }); continue; }
        if (!p.canSetExpression) { skipped.push({ name: mfLabel(layer, p), reason: "does not accept expressions" }); continue; }
        if (p.expression !== "" && !args.replaceExpressions) {
          skipped.push({ name: mfLabel(layer, p), reason: "already has an expression" });
          continue;
        }
        for (j = 0; j < sliders.length; j++) {
          mfEnsureSlider(layer, sliders[j].name, sliders[j].value);
        }
        p.expression = String(args.expression);
        p.expressionEnabled = true;
        p.valueAtTime(comp.time, false);
        if (p.expressionError) {
          var why = p.expressionError;
          p.expression = "";
          skipped.push({ name: mfLabel(layer, p), reason: "expression error: " + why });
          continue;
        }
        applied++;
      } catch (e) {
        skipped.push({ name: mfLabel(layer, p), reason: mfErr(e) });
      }
    }
    return { applied: applied, skipped: skipped };
  });
}

function mfRemoveExpression(args) {
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  return mfWithUndo("Remove Expression", function (comp) {
    var targets = mfCollectExprTargets(comp, (args && args.targetProp) || "auto");
    if (!targets.length) { throw new Error("Select a layer or property first."); }
    var removed = 0, skipped = [], i, item, layer, p;
    for (i = 0; i < targets.length; i++) {
      item = targets[i];
      layer = item.layer;
      p = item.prop;
      try {
        if (layer.locked) { skipped.push({ name: mfLabel(layer, p), reason: "layer is locked" }); continue; }
        if (p.canSetExpression && p.expression !== "") {
          p.expression = "";
          removed++;
        }
      } catch (e) {
        skipped.push({ name: mfLabel(layer, p), reason: mfErr(e) });
      }
    }
    return { removed: removed, skipped: skipped };
  });
}

function mfHex2(n) {
  var v = Math.max(0, Math.min(255, Math.round(n)));
  var s = v.toString(16).toUpperCase();
  return s.length < 2 ? "0" + s : s;
}

function mfAeRgbToHex(rgb) {
  if (!mfIsArray(rgb) || rgb.length < 3) { return null; }
  var scale = (rgb[0] <= 1.01 && rgb[1] <= 1.01 && rgb[2] <= 1.01) ? 255 : 1;
  return "#" + mfHex2(rgb[0] * scale) + mfHex2(rgb[1] * scale) + mfHex2(rgb[2] * scale);
}

function mfScanVectorGroupColors(group, layerName, out, depth) {
  if (!group || depth > 5 || out.length >= 64) { return; }
  var n = 0, i, prop, mn, hex;
  try { n = group.numProperties; } catch (e) { return; }
  for (i = 1; i <= n && out.length < 64; i++) {
    prop = group.property(i);
    if (!prop) { continue; }
    mn = "";
    try { mn = prop.matchName || ""; } catch (e2) {}
    if (mn === "ADBE Vector Fill Color" || mn === "ADBE Vector Stroke Color") {
      try {
        hex = mfAeRgbToHex(prop.value);
        if (hex) {
          out.push({
            hex: hex,
            role: mn === "ADBE Vector Fill Color" ? "accent" : "neutral",
            source: mn === "ADBE Vector Fill Color" ? "shape-fill" : "shape-stroke",
            layerName: layerName,
            weight: mn === "ADBE Vector Fill Color" ? 2.2 : 1.0
          });
        }
      } catch (e3) {}
    } else if (prop.numProperties && prop.numProperties > 0) {
      mfScanVectorGroupColors(prop, layerName, out, depth + 1);
    }
  }
}

function mfAnalyzeProjectColors() {
  try {
    mfAssertHost();
    var comp = mfActiveComp();
    if (!comp) { return mfFail("Open a composition first to analyze its colors."); }
    var samples = [];
    var bgHex = null;
    try { bgHex = mfAeRgbToHex(comp.bgColor); } catch (ebg) {}

    var maxLayers = Math.min(comp.numLayers, 40);
    var i, j, layer, fx, eff, cProp, hex, td, vRoot;
    for (i = 1; i <= maxLayers && samples.length < 64; i++) {
      layer = comp.layer(i);
      if (!layer) { continue; }
      try { if (layer.enabled === false && layer.name !== "CONTROLS") { continue; } } catch (een) {}

      try {
        fx = layer.property("ADBE Effect Parade");
        if (fx && fx.numProperties > 0) {
          for (j = 1; j <= fx.numProperties && samples.length < 64; j++) {
            eff = fx.property(j);
            if (!eff) { continue; }
            if (eff.matchName === "ADBE Color Control" || eff.matchName === "ADBE Fill") {
              cProp = eff.matchName === "ADBE Fill" ? eff.property("ADBE Fill-0002") : eff.property(1);
              if (cProp) {
                hex = mfAeRgbToHex(cProp.value);
                if (hex) {
                  samples.push({
                    hex: hex,
                    role: /surface/i.test(eff.name) ? "surface" : (/text/i.test(eff.name) ? "text" : "control-accent"),
                    source: eff.matchName === "ADBE Color Control" ? "control-accent" : "effect-fill",
                    layerName: layer.name + " · " + eff.name,
                    weight: layer.name === "CONTROLS" ? 3.0 : 2.0
                  });
                }
              }
            }
          }
        }
      } catch (efx) {}

      try {
        if (layer.source && layer.source.mainSource && AE.SolidSource && (layer.source.mainSource instanceof AE.SolidSource)) {
          hex = mfAeRgbToHex(layer.source.mainSource.color);
          if (hex) {
            samples.push({ hex: hex, role: "solid", source: "solid", layerName: layer.name, weight: 1.8 });
          }
        }
      } catch (esol) {}

      try {
        if (AE.TextLayer && (layer instanceof AE.TextLayer)) {
          td = layer.property("ADBE Text Properties").property("ADBE Text Document").value;
          if (td && td.applyFill && td.fillColor) {
            hex = mfAeRgbToHex(td.fillColor);
            if (hex) {
              samples.push({ hex: hex, role: "text", source: "text-fill", layerName: layer.name, weight: 1.6 });
            }
          }
        }
      } catch (etxt) {}

      try {
        if (AE.ShapeLayer && (layer instanceof AE.ShapeLayer)) {
          vRoot = layer.property("ADBE Root Vectors Group");
          if (vRoot) { mfScanVectorGroupColors(vRoot, layer.name, samples, 0); }
        }
      } catch (eshp) {}
    }

    return mfOk({
      compName: comp.name,
      width: comp.width,
      height: comp.height,
      layerCount: comp.numLayers,
      bgColor: bgHex || "#14151A",
      samples: samples
    });
  } catch (e) {
    return mfFail("Could not analyze composition colors: " + mfErr(e));
  }
}

function mfComposerUpsertMarker(layer, tag, atTime) {
  try {
    var mk = layer.property("ADBE Marker");
    for (var i = mk.numKeys; i >= 1; i--) {
      if (mk.keyValue(i).comment === tag) { mk.removeKey(i); }
    }
    if (AE.MarkerValue) { mk.setValueAtTime(atTime, new AE.MarkerValue(tag)); }
  } catch (emk) {}
}

function mfComposerApply(args) {
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  if (!args.presetId) { return mfFail("Missing Composer preset payload."); }
  return mfWithUndo("Composer: " + String(args.presetName || "Preset"), function (comp) {
    if (args.slot === "insert" || args.kind === "accent" || args.kind === "camera") {
      var layer = comp.layers.addShape();
      layer.name = "MF · " + String(args.presetName || "Accent");
      layer.inPoint = comp.time;
      return { applied: 1, mode: "insert", created: [{ index: layer.index, name: layer.name }], skipped: [] };
    }
    var layers = comp.selectedLayers;
    if (!layers || !layers.length) { throw new Error("Select at least one layer first."); }
    var applied = 0, skipped = [], cfg = args.settings || {};
    var durIn = Math.max(0.08, Number(cfg.durationIn) || 0.65);
    var durOut = Math.max(0.08, Number(cfg.durationOut) || 0.65);
    var map = [
      ["position", "ADBE Position"],
      ["scale", "ADBE Scale"],
      ["rotation", "ADBE Rotate Z"],
      ["rotateX", "ADBE Rotate X"],
      ["rotateY", "ADBE Rotate Y"],
      ["opacity", "ADBE Opacity"]
    ];
    for (var i = 0; i < layers.length; i++) {
      var ly = layers[i];
      if (ly.locked) { skipped.push({ name: ly.name, reason: "layer is locked" }); continue; }
      try {
        if (args.threeD) { try { ly.threeDLayer = true; } catch (e3) {} }
        if (cfg.motionBlur) { try { ly.motionBlur = true; } catch (emb) {} }
        var sliders = args.sliders || [];
        for (var s = 0; s < sliders.length; s++) { mfEnsureSlider(ly, sliders[s].name, Number(sliders[s].value)); }
        if (args.kind === "transition" && args.engineMode !== "keyframes") {
          if (args.slot === "in" || args.slot === "both") { mfComposerUpsertMarker(ly, "MF IN", ly.inPoint + durIn); }
          if (args.slot === "out" || args.slot === "both") { mfComposerUpsertMarker(ly, "MF OUT", Math.max(ly.inPoint + 0.1, ly.outPoint - durOut)); }
        }
        var xf = ly.property("ADBE Transform Group");
        var ex = args.expressions || {};
        for (var j = 0; j < map.length; j++) {
          if (ex[map[j][0]]) {
            var pr = xf.property(map[j][1]);
            if (pr && pr.canSetExpression) { pr.expression = String(ex[map[j][0]]); pr.expressionEnabled = true; }
          }
        }
        applied++;
      } catch (el) {
        skipped.push({ name: ly.name, reason: mfErr(el) });
      }
    }
    return { applied: applied, mode: args.engineMode || "marker-rig", slot: args.slot || "in", skipped: skipped };
  });
}

function mfComposerRemove() {
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  return mfWithUndo("Composer: Remove Rig", function (comp) {
    var layers = comp.selectedLayers;
    if (!layers || !layers.length) { throw new Error("Select at least one layer first."); }
    var removed = 0;
    var props = ["ADBE Position", "ADBE Scale", "ADBE Rotate Z", "ADBE Rotate X", "ADBE Rotate Y", "ADBE Opacity"];
    for (var i = 0; i < layers.length; i++) {
      var ly = layers[i];
      if (ly.locked) { continue; }
      var xf = ly.property("ADBE Transform Group");
      for (var j = 0; j < props.length; j++) {
        try {
          var pr = xf.property(props[j]);
          if (pr && pr.canSetExpression && /MotionForge Composer/.test(pr.expression)) { pr.expression = ""; }
        } catch (ep) {}
      }
      removed++;
    }
    return { removed: removed };
  });
}

function mfMoveAnchorPoint(args) {
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  var ax = args.ax != null ? Number(args.ax) : 0.5;
  var ay = args.ay != null ? Number(args.ay) : 0.5;
  var centerComp = !!args.centerInComp;
  return mfWithUndo("Composer: Move Anchor Point", function (comp) {
    var layers = comp.selectedLayers;
    if (!layers || !layers.length) { throw new Error("Select at least one layer first."); }
    var moved = 0, skipped = [];
    for (var i = 0; i < layers.length; i++) {
      var ly = layers[i];
      if (ly.locked) { skipped.push({ name: ly.name, reason: "layer is locked" }); continue; }
      try {
        var rect = ly.sourceRectAtTime(comp.time, false);
        var xf = ly.property("ADBE Transform Group");
        var apP = xf.property("ADBE Anchor Point");
        var posP = xf.property("ADBE Position");
        var scP = xf.property("ADBE Scale");
        var ap = apP.valueAtTime(comp.time, false);
        var pos = posP.valueAtTime(comp.time, false);
        var sc = scP.valueAtTime(comp.time, false);
        var newAx = rect.left + rect.width * ax;
        var newAy = rect.top + rect.height * ay;
        var dx = (newAx - ap[0]) * (sc[0] / 100);
        var dy = (newAy - ap[1]) * (sc[1] / 100);
        apP.setValue(ap.length > 2 ? [newAx, newAy, ap[2]] : [newAx, newAy]);
        if (centerComp) {
          posP.setValue(pos.length > 2 ? [comp.width / 2, comp.height / 2, pos[2]] : [comp.width / 2, comp.height / 2]);
        } else {
          posP.setValue(pos.length > 2 ? [pos[0] + dx, pos[1] + dy, pos[2]] : [pos[0] + dx, pos[1] + dy]);
        }
        moved++;
      } catch (e2) {
        skipped.push({ name: ly.name, reason: mfErr(e2) });
      }
    }
    return { moved: moved, skipped: skipped };
  });
}

function mfShiftLayers(args) {
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  return mfWithUndo("Composer: Shift Layers", function (comp) {
    var layers = comp.selectedLayers;
    if (!layers || !layers.length) { throw new Error("Select layers to stagger."); }
    var times = args.startTimes || [];
    var base = args.alignPlayhead ? comp.time : null;
    var shifted = 0;
    for (var i = 0; i < layers.length; i++) {
      var ly = layers[i];
      if (ly.locked) { continue; }
      var targetIn = i < times.length ? Number(times[i]) : comp.time;
      if (base !== null) { targetIn = base + targetIn; }
      ly.startTime = ly.startTime + (targetIn - ly.inPoint);
      shifted++;
    }
    return { shifted: shifted };
  });
}

module.exports = {
  mfPing: mfPing,
  mfGetSelection: mfGetSelection,
  mfApplySpring: mfApplySpring,
  mfRemoveSpring: mfRemoveSpring,
  mfBakeSpring: mfBakeSpring,
  mfApplyEase: mfApplyEase,
  mfApplySaasPreset: mfApplySaasPreset,
  mfImportSaasAep: mfImportSaasAep,
  mfApplyBrandKitAll: mfApplyBrandKitAll,
  mfExportSelectedAep: mfExportSelectedAep,
  mfApplyExpression: mfApplyExpression,
  mfRemoveExpression: mfRemoveExpression,
  mfAnalyzeProjectColors: mfAnalyzeProjectColors,
  mfComposerApply: mfComposerApply,
  mfComposerRemove: mfComposerRemove,
  mfMoveAnchorPoint: mfMoveAnchorPoint,
  mfShiftLayers: mfShiftLayers,
  mfRemoveSaasLayer: mfRemoveSaasLayer,
  mfBuildAeProject: mfBuildAeProject,
  _VERSION: MF_HOST_VERSION
};
