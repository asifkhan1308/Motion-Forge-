/*
 * GENERATED FILE: do not edit. Edit host/hostscript.jsx, then run
 * `npm run gen:uxp` (scripts/gen-aehost.js). Tests and the build fail
 * when this file is out of date.
 *
 * MotionForge host adapter for the UXP runtime (After Effects 2026+).
 * The same functions as hostscript.jsx, called directly by
 * panel/js/backends/uxp.js instead of through CSInterface.evalScript:
 *   - arguments arrive as plain objects, not URI-encoded JSON strings
 *   - results are returned as { ok, data } / { ok: false, error } objects
 *   - native JSON replaces the ES3 MFJSON shim
 *   - module.exports lists every RPC function for the UXP backend
 *
 * Everything that reaches the AE scripting DOM (app, CompItem, Property,
 * KeyframeEase, ...) is funnelled through the `AE` bindings resolved
 * once at the top. If your AE/UXP build names them differently, adjust
 * them in scripts/gen-aehost.js and nothing else needs to change.
 */
"use strict";

/* ---------- Host DOM bindings ---------- */
/*
 * UXP for After Effects exposes the scripting DOM through the
 * "aftereffects" module and/or as script globals, depending on the
 * build. Try the module first, fall back to globals. If the core
 * bindings miss, every call fails with a reason naming what is missing.
 */
var AE = (function () {
  var m = null;
  try { m = require("aftereffects"); } catch (e) { /* not available in this build */ }
  var g = (typeof globalThis !== "undefined") ? globalThis : {};
  function pick(name) { return (m && m[name]) || g[name]; }
  return {
    app: pick("app"),
    CompItem: pick("CompItem"),
    FolderItem: pick("FolderItem"),
    TextLayer: pick("TextLayer"),
    ShapeLayer: pick("ShapeLayer"),
    CameraLayer: pick("CameraLayer"),
    LightLayer: pick("LightLayer"),
    SolidSource: pick("SolidSource"),
    KeyframeEase: pick("KeyframeEase"),
    PropertyType: pick("PropertyType"),
    PropertyValueType: pick("PropertyValueType"),
    KeyframeInterpolationType: pick("KeyframeInterpolationType"),
    MarkerValue: pick("MarkerValue"),
    ImportOptions: pick("ImportOptions"),
    ImportAsType: pick("ImportAsType"),
    File: pick("File"),
    Shape: pick("Shape"),
    MaskMode: pick("MaskMode"),
    ParagraphJustification: pick("ParagraphJustification"),
    BlendingMode: pick("BlendingMode")
  };
})();

function mfAssertHost() {
  var missing = [];
  var need = ["app", "CompItem", "KeyframeEase", "PropertyType", "PropertyValueType", "KeyframeInterpolationType"];
  for (var i = 0; i < need.length; i++) { if (!AE[need[i]]) { missing.push(need[i]); } }
  if (missing.length) { throw new Error("After Effects scripting DOM is not reachable (missing: " + missing.join(", ") + "). Check this plugin's UXP manifest permissions."); }
}

/* ExtendScript's File where it exists; elsewhere a file that is never there, so callers take their fallback. */
function mfFile(p) { return AE.File ? new AE.File(p) : { exists: false, fsName: String(p) }; }

/* instanceof against an After Effects class that this UXP build may not expose. */
function mfIs(x, name) { var C = AE[name]; return typeof C === "function" && x instanceof C; }

function mfOk(data) { return { ok: true, data: data === undefined ? {} : data }; }
function mfFail(msg) { return { ok: false, error: String(msg) }; }

var MF_HOST_VERSION = "0.3.0";
var MF_RIG_PREFIX = "// MotionForge spring rig";
var MF_SLIDERS_TAG = "// sliders: ";
var MF_SLIDER_MATCH = "ADBE Slider Control";
var MF_MAX_KEYS_REPORTED = 200;
var MF_MAX_BAKE_FRAMES = 20000;
var MF_MAX_BAKE_SETTLE = 30; /* seconds a bake may run past its tail waiting for the spring to settle */

/* ---------- Utilities ---------- */

/* Duck-typed: arrays handed over by After Effects may not pass instanceof Array. */
function mfIsArray(v) {
  return v !== null && typeof v === "object" && typeof v.length === "number" && typeof v.splice === "function";
}

function mfIndexOf(list, item) {
  var i;
  for (i = 0; i < list.length; i++) { if (list[i] === item) { return i; } }
  return -1;
}

function mfErr(e) { return (e && e.message) ? e.message : String(e); }

/*
 * Runs fn(comp) inside one undo group that is always closed.
 * fn returns the data object for the success envelope.
 */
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
  var item = AE.app.project ? AE.app.project.activeItem : null;
  return (item && mfIs(item, "CompItem")) ? item : null;
}

function mfLayerType(layer) {
  if (mfIs(layer, "TextLayer")) { return "text"; }
  if (mfIs(layer, "ShapeLayer")) { return "shape"; }
  if (mfIs(layer, "CameraLayer")) { return "camera"; }
  if (mfIs(layer, "LightLayer")) { return "light"; }
  if (layer.nullLayer) { return "null"; }
  if (layer.adjustmentLayer) { return "adjustment"; }
  if (mfIs(layer.source, "CompItem")) { return "precomp"; }
  if (layer.source && mfIs(layer.source.mainSource, "SolidSource")) { return "solid"; }
  if (layer.hasVideo === false && layer.hasAudio) { return "audio"; }
  if (layer.source && layer.source.mainSource && layer.source.mainSource.isStill) { return "image"; }
  return "footage";
}

/* Property indices from the layer down, so the panel can name a property in a later call. */
function mfPropPath(prop) {
  var path = [], p = prop;
  while (p && p.parentProperty) {
    path.unshift(p.propertyIndex);
    p = p.parentProperty;
  }
  return path;
}

function mfResolve(comp, layerIndex, path) {
  var p, i;
  if (layerIndex < 1 || layerIndex > comp.numLayers) { return null; }
  p = comp.layer(layerIndex);
  for (i = 0; i < path.length && p; i++) { p = p.property(path[i]); }
  return p || null;
}

function mfValueOut(v) {
  var r, i;
  if (mfIsArray(v)) {
    r = [];
    for (i = 0; i < v.length; i++) { r.push(v[i]); }
    return r;
  }
  return typeof v === "number" ? v : null;
}

function mfIsAnimatable(p) {
  if (!p || p.propertyType !== AE.PropertyType.PROPERTY || !p.canVaryOverTime) { return false; }
  var t = p.propertyValueType;
  return t !== AE.PropertyValueType.NO_VALUE && t !== AE.PropertyValueType.CUSTOM_VALUE &&
    t !== AE.PropertyValueType.MARKER && t !== AE.PropertyValueType.LAYER_INDEX &&
    t !== AE.PropertyValueType.MASK_INDEX && t !== AE.PropertyValueType.SHAPE &&
    t !== AE.PropertyValueType.TEXT_DOCUMENT;
}

function mfIsRig(p) {
  try {
    return p.canSetExpression && typeof p.expression === "string" && p.expression.indexOf(MF_RIG_PREFIX) === 0;
  } catch (e) { return false; }
}

/* A v2 rig names its own sliders on its second line; v1 rigs used one shared set per layer. */
function mfRigSliders(p, legacyNames) {
  var lines = p.expression.split("\n"), i;
  for (i = 0; i < lines.length && i < 4; i++) {
    if (lines[i].indexOf(MF_SLIDERS_TAG) === 0) {
      try { return JSON.parse(lines[i].substr(MF_SLIDERS_TAG.length)); } catch (e) { return []; }
    }
  }
  return legacyNames || [];
}

function mfInterpName(t) {
  if (t === AE.KeyframeInterpolationType.HOLD) { return "hold"; }
  if (t === AE.KeyframeInterpolationType.LINEAR) { return "linear"; }
  return "bezier";
}

function mfEaseOut(list) {
  var out = [], i;
  for (i = 0; i < list.length; i++) { out.push({ speed: list[i].speed, influence: list[i].influence }); }
  return out;
}

/*
 * The properties a selection really means. A Position with separated
 * dimensions keeps its keyframes on X/Y(/Z) Position, so it is replaced by
 * those followers.
 */
function mfExpand(p, layer) {
  var out = [], d, dims;
  if (p.dimensionsSeparated === true && typeof p.getSeparationFollower === "function") {
    dims = layer.threeDLayer ? 3 : 2;
    for (d = 0; d < dims; d++) { out.push(p.getSeparationFollower(d)); }
    return out;
  }
  return [p];
}

/* ---------- Read ---------- */

function mfPing() {
  try { mfAssertHost(); } catch (eHost) { return mfFail(mfErr(eHost)); }
  return mfOk({ version: MF_HOST_VERSION, appVersion: String(AE.app.version) });
}

/*
 * Selection summary for the panel. To keep polling light, only selected
 * keyframes are listed (capped at MF_MAX_KEYS_REPORTED per property);
 * numKeys gives the full count.
 */
function mfGetSelection() {
  try { mfAssertHost(); } catch (eHost) { return mfFail(mfErr(eHost)); }
  try {
    var comp = mfActiveComp(), i, j, m, layer, props, expanded, p, keys, sel, seen = {}, id;
    if (!comp) { return mfOk({ comp: null, layers: [], props: [] }); }
    var layers = [], out = [];
    for (i = 0; i < comp.selectedLayers.length; i++) {
      layer = comp.selectedLayers[i];
      layers.push({ index: layer.index, name: layer.name, type: mfLayerType(layer), locked: layer.locked, inPoint: layer.inPoint, outPoint: layer.outPoint });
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
    var saasLayers = [], all, q;
    try {
      all = mfSaasAll(comp);
      for (q = 0; q < all.length; q++) { saasLayers.push(mfSaasPublic(all[q].layer, all[q].item)); }
    } catch (es) { saasLayers = []; }
    return mfOk({
      comp: { name: comp.name, width: comp.width, height: comp.height, fps: comp.frameRate, duration: comp.duration, time: comp.time },
      layers: layers,
      props: out,
      saasLayers: saasLayers
    });
  } catch (e) {
    return mfFail("Could not read the selection: " + mfErr(e));
  }
}

/* ---------- Spring rig ---------- */

/* Finds or creates a Slider Control by name; refuses to touch a different effect with that name. */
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
  var fx = layer.property("ADBE Effect Parade"), i, eff;
  for (i = 0; i < names.length; i++) {
    eff = fx.property(names[i]);
    if (eff && eff.matchName === MF_SLIDER_MATCH) { eff.remove(); }
  }
}

/* True if any rig left on the layer still reads one of these slider names. */
function mfSlidersInUse(group, names, legacy) {
  var i, j, p, used;
  for (i = 1; i <= group.numProperties; i++) {
    p = group.property(i);
    if (p.propertyType === AE.PropertyType.PROPERTY) {
      if (mfIsRig(p)) {
        used = mfRigSliders(p, legacy);
        for (j = 0; j < names.length; j++) { if (mfIndexOf(used, names[j]) >= 0) { return true; } }
      }
    } else if (p.numProperties > 0 && mfSlidersInUse(p, names, legacy)) {
      return true;
    }
  }
  return false;
}

function mfCleanupSliders(layer, names, legacy) {
  var unused = [], i;
  for (i = 0; i < names.length; i++) {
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

/*
 * args: { targets: [{ layerIndex, path, expression,
 *                     sliders: [{ name, value }] }],
 *         replaceExpressions: bool }
 * Each target carries its own expression and slider names, so springs on
 * different properties of one layer stay independent.
 */
function mfApplySpring(args) {
  
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  if (!args.targets || !args.targets.length) { return mfFail("Select keyframed properties to spring."); }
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
        /* After Effects evaluates lazily: sample once so expressionError is filled in. */
        p.valueAtTime(comp.time, false);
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

/* Removes rigs; deletes each rig's sliders once nothing on the layer still reads them. */
function mfRemoveSpring(args) {
  
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  if (!args.targets || !args.targets.length) { return mfFail("Select properties with a MotionForge spring."); }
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

/*
 * Samples a rigged property once per frame into keyframes, removes the rig
 * and its unused sliders. args: { targets, tail (seconds after last key), legacyNames }
 */
function mfBakeSpring(args) {
  
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  if (!args.targets || !args.targets.length) { return mfFail("Select properties with a MotionForge spring."); }
  return mfWithUndo("Bake Spring", function (comp) {
    var baked = 0, skipped = [], dt = comp.frameDuration, i, t, layer, p, names, first, last, frames, n, f, k;
    var times, vals, target, eps, limit;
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
        /* Integer frame count from the first key, so samples never drift off the frame grid. */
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

/*
 * args: { targets: [{ layerIndex, path, keys: [{ index, inEase?, outEase? }] }] }
 * Only the sides supplied change: their interpolation becomes Bezier and
 * their ease is written. The other side keeps its type and ease.
 */
function mfApplyEase(args) {
  
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  if (!args.targets || !args.targets.length) { return mfFail("Select two or more neighbouring keyframes."); }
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

/* A layer's Scale wants three eases even in 2D: the missing ones follow the last. */
function mfEaseFor(list, need) {
  var out = mfEase(list);
  while (out.length && out.length < need) { out.push(out[out.length - 1]); }
  return out.length === need ? out : null;
}

/* Eases one key; a side without an ease keeps what it has. */
function mfSaasEaseKey(prop, t, inEase, outEase) {
  var k, need, a, b;
  try {
    k = prop.nearestKeyIndex(t);
    need = prop.keyInTemporalEase(k).length;
    a = inEase ? mfEaseFor(inEase, need) : null;
    b = outEase ? mfEaseFor(outEase, need) : null;
    if (!a && !b) { return; }
    prop.setInterpolationTypeAtKey(k, AE.KeyframeInterpolationType.BEZIER, AE.KeyframeInterpolationType.BEZIER);
    prop.setTemporalEaseAtKey(k, a || prop.keyInTemporalEase(k), b || prop.keyOutTemporalEase(k));
  } catch (e) { /* keep linear keys if AE rejects ease on this property */ }
}

/* Two keys and, where the motion turns back on its way, the ones in between: via [{ t, v, inEase, outEase }]. */
function mfSaasWriteKeys(prop, t0, t1, v0, v1, outEase, inEase, via) {
  var i;
  if (!prop || !prop.canVaryOverTime) { return; }
  via = via || [];
  prop.setValueAtTime(t0, v0);
  prop.setValueAtTime(t1, v1);
  for (i = 0; i < via.length; i++) { prop.setValueAtTime(via[i].t, via[i].v); }
  mfSaasEaseKey(prop, t0, null, outEase);
  mfSaasEaseKey(prop, t1, inEase, null);
  for (i = 0; i < via.length; i++) { mfSaasEaseKey(prop, via[i].t, via[i].inEase, via[i].outEase); }
  /* Straight lines between them, also once another move adds its own keys to the same property. */
  if (prop.isSpatial) {
    mfPartsStraight(prop, prop.nearestKeyIndex(t0));
    mfPartsStraight(prop, prop.nearestKeyIndex(t1));
    for (i = 0; i < via.length; i++) { mfPartsStraight(prop, prop.nearestKeyIndex(via[i].t)); }
  }
}

/*
 * Writes the entrance (or modifier) tracks. Scale, opacity, rotation and
 * position are relative to what the layer has at the end of the move, so a
 * logo at 40% pops in to 40%. Returns the time windows it wrote with that
 * base value, which is what removing the preset gives back.
 */
function mfSaasApplyTracks(layer, args) {
  var tracks = args.tracks || [], windows = mfSaasWindows(tracks), i, j, tr, p, q, base, eff, via;
  if (args.threeD) { try { layer.threeDLayer = true; } catch (e3) {} }
  if (args.motionBlur) { try { layer.motionBlur = true; } catch (emb) {} }

  for (i = 0; i < tracks.length; i++) {
    tr = tracks[i];
    if ((tr.prop === "rotateX" || tr.prop === "rotateY") && !layer.threeDLayer) { continue; }
    if (tr.prop === "blur") {
      eff = layer.property("ADBE Effect Parade");
      if (!eff || !eff.canAddProperty("ADBE Gaussian Blur 2")) { continue; }
      if (!eff.property("MF SaaS Blur")) { eff.addProperty("ADBE Gaussian Blur 2").name = "MF SaaS Blur"; }
    }
    p = mfSaasTrackProp(layer, tr.prop);
    if (!p) { continue; }
    base = tr.prop === "blur" ? 0 : p.valueAtTime(tr.t1, true);
    windows[i].b = base;
    via = [];
    if (tr.via && tr.via.length) { windows[i].k = []; }
    for (j = 0; tr.via && j < tr.via.length; j++) {
      q = tr.via[j];
      windows[i].k.push(q.t);
      via.push({ t: q.t, v: mfSaasOnBase(tr.prop, base, q.v), inEase: mfSaasEaseOnBase(tr.prop, base, q.inEase), outEase: mfSaasEaseOnBase(tr.prop, base, q.outEase) });
    }
    mfSaasWriteKeys(p, tr.t0, tr.t1, mfSaasOnBase(tr.prop, base, tr.from), mfSaasOnBase(tr.prop, base, tr.to),
      mfSaasEaseOnBase(tr.prop, base, tr.outEase), mfSaasEaseOnBase(tr.prop, base, tr.inEase), via);
  }
  return windows;
}

/* Percent tracks move by a share of the base, so their speeds are that share too. */
function mfSaasEaseOnBase(name, base, list) {
  var out = [], i, f;
  if (!list || (name !== "scale" && name !== "opacity")) { return list; }
  for (i = 0; i < list.length; i++) {
    f = name === "scale" ? base[Math.min(i, base.length - 1)] / 100 : (base > 0 ? base / 100 : 1);
    out.push({ speed: Number(list[i].speed) * f, influence: list[i].influence });
  }
  return out;
}

/* A track value on top of what the layer has: percent of it, or added to it. */
function mfSaasOnBase(name, base, v) {
  var out, i;
  if (name === "blur") { return v; }
  if (typeof base === "number") { return name === "opacity" ? (base > 0 ? base * v / 100 : v) : base + v; }
  out = [];
  for (i = 0; i < base.length; i++) {
    if (name === "scale") { out.push(i < v.length ? base[i] * v[i] / 100 : base[i]); }
    else { out.push(i < v.length ? base[i] + v[i] : base[i]); }
  }
  return out;
}

/* ---------- Template contents ----------
 * Makes the inside of a SaaS Kit template as a normal precomp: text layers you
 * can retype, shape groups named after what they are, keyframes you can drag.
 * The panel sends it compiled (the format is described in core/saas-parts.js).
 *
 * o: { fps, duration, folder?, link? (the comp whose CONTROLS layer drives the
 *      brand colours), motionBlur, protect (mark the entrance as a protected
 *      region), missing: [fonts that were not installed] }
 */
var MF_PARTS_TAG = "MF_PARTS:", MF_PART_TAG = "MF_PART:";
/* Canvas blur (twice its sigma) to Blurriness and Softness, whose sigma is 0.3 of the value. */
var MF_PARTS_BLUR = 1 / 0.6;

/* One side of a cubic-bezier between two keys, as the speed and influence After Effects keeps. */
function mfPartsEase(c, v0, v1, dt, need, leaving) {
  var share = leaving ? c[1] / Math.max(0.001, c[0]) : (1 - c[3]) / Math.max(0.001, 1 - c[2]);
  var inf = Math.max(0.1, Math.min(100, (leaving ? c[0] : 1 - c[2]) * 100)), list = [], i, d = 0;
  if (need > 1) {
    for (i = 0; i < need; i++) { list.push(new AE.KeyframeEase(i < v0.length ? share * (v1[i] - v0[i]) / dt : 0, inf)); }
    return list;
  }
  if (typeof v0 === "number") { d = v1 - v0; }
  else if (v0.length) {
    for (i = 0; i < v0.length; i++) { d += (v1[i] - v0[i]) * (v1[i] - v0[i]); }
    d = Math.sqrt(d);
  } else { d = 1; }                                   /* paths: progress from one shape to the next */
  return [new AE.KeyframeEase(share * d / dt, inf)];
}

/* How a side of a segment is interpolated: held, straight, or eased. */
function mfPartsKind(c, leaving) {
  if (c === "hold") { return leaving ? AE.KeyframeInterpolationType.HOLD : AE.KeyframeInterpolationType.LINEAR; }
  return c[0] === c[1] && c[2] === c[3] ? AE.KeyframeInterpolationType.LINEAR : AE.KeyframeInterpolationType.BEZIER;
}

/* Writes a compiled track. as(value) turns a stored value into what the property takes. */
function mfPartsKeys(prop, track, curves, as) {
  var k = track.k, n = k.length, times = [], vals = [], i, at, need, before, after, inT, outT, inE, outE;
  var eased = AE.KeyframeInterpolationType.BEZIER;
  if (n < 2) { prop.setValue(as(k[0][1])); return; }
  for (i = 0; i < n; i++) {
    times.push(i && k[i][0] < times[i - 1] + 0.002 ? times[i - 1] + 0.002 : k[i][0]);
    vals.push(as(k[i][1]));
  }
  prop.setValuesAtTimes(times, vals);
  need = prop.keyInTemporalEase(1).length;
  for (i = 0; i < n; i++) {
    at = prop.numKeys === n ? i + 1 : prop.nearestKeyIndex(times[i]);
    /* Straight paths: After Effects would round the corners of a path with three keys or more. */
    if (n > 2 && prop.isSpatial) { mfPartsStraight(prop, at); }
    before = i ? curves[k[i - 1][2] || 0] : null;
    after = i < n - 1 ? curves[k[i][2] || 0] : null;
    inT = before ? mfPartsKind(before, false) : AE.KeyframeInterpolationType.LINEAR;
    outT = after ? mfPartsKind(after, true) : AE.KeyframeInterpolationType.LINEAR;
    if (inT === eased || outT === eased) {
      prop.setInterpolationTypeAtKey(at, eased, eased);
      inE = inT === eased ? mfPartsEase(before, vals[i - 1], vals[i], times[i] - times[i - 1], need, false) : prop.keyInTemporalEase(at);
      outE = outT === eased ? mfPartsEase(after, vals[i], vals[i + 1], times[i + 1] - times[i], need, true) : prop.keyOutTemporalEase(at);
      prop.setTemporalEaseAtKey(at, inE, outE);
      if (!before) { inT = eased; }
      if (!after) { outT = eased; }
    }
    if (inT !== eased || outT !== eased) { prop.setInterpolationTypeAtKey(at, inT, outT); }
  }
  if (track.lp) { prop.expression = track.lp === "p" ? "loopOut(\"pingpong\")" : "loopOut(\"cycle\")"; }
}

function mfPartsSame(v) { return v; }

function mfPartsStraight(prop, at) {
  var none = prop.keyInSpatialTangent(at).length > 2 ? [0, 0, 0] : [0, 0];
  prop.setSpatialTangentsAtKey(at, none, none);
}

/* New layers span the whole precomp, wherever its playhead is. */
function mfPartsSpan(ly, comp) {
  if (ly.startTime !== 0) { ly.startTime = 0; }
  if (ly.inPoint !== 0) { ly.inPoint = 0; }
  ly.outPoint = comp.duration;
  return ly;
}

/* Moves of a shape group around its own pivot; what stays at its default is not touched. */
function mfPartsMove(tg, e, curves) {
  var k = e.k || {}, x = e.px || 0, y = e.py || 0;
  if (x || y) {
    tg.property("ADBE Vector Anchor").setValue([x, y]);
    if (!k.p) { tg.property("ADBE Vector Position").setValue([x, y]); }
  }
  if (k.p) { mfPartsKeys(tg.property("ADBE Vector Position"), k.p, curves, function (v) { return [x + v[0], y + v[1]]; }); }
  if (k.s) { mfPartsKeys(tg.property("ADBE Vector Scale"), k.s, curves, mfPartsSame); }
  if (k.r) { mfPartsKeys(tg.property("ADBE Vector Rotation"), k.r, curves, mfPartsSame); }
  if (k.o) { mfPartsKeys(tg.property("ADBE Vector Group Opacity"), k.o, curves, mfPartsSame); }
}

function mfPartsPath(q) {
  var s = new AE.Shape(), v = [], a = [], b = [], i, p;
  for (i = 0; i < q.v.length; i++) { p = q.v[i]; v.push([p[0], p[1]]); a.push([p[2], p[3]]); b.push([p[4], p[5]]); }
  s.vertices = v; s.inTangents = a; s.outTangents = b;
  s.closed = !!q.cl;
  return s;
}

/* Follows a colour of the CONTROLS layer, where the project has one; keeps its own colour otherwise. */
function mfPartsLink(prop, token, o) {
  var name = { primary: "Primary Accent", secondary: "Secondary Accent", surface: "Surface Dark", light: "Surface Light" }[token];
  if (!o.link || !name || !prop.canSetExpression) { return; }
  prop.expression = "var c = value;\ntry { c = comp(" + mfPartsQuote(o.link) + ").layer(\"CONTROLS\").effect(\"" + name + "\")(\"Color\"); } catch (err) {}\nc;";
}

function mfPartsQuote(s) { return "\"" + String(s).replace(/\\/g, "\\\\").replace(/"/g, "\\\"") + "\""; }

/* Paths, then trim, stroke, fill and copies: the order in which a shape group applies them. */
function mfPartsItem(into, it, b, o) {
  var i, q, p, t, k = it.k || {};
  for (i = 0; i < it.q.length; i++) {
    q = it.q[i];
    if (q.s === "p") {
      into.addProperty("ADBE Vector Shape - Group").property("ADBE Vector Shape").setValue(mfPartsPath(q));
      continue;
    }
    t = q.s === "r" ? "Rect" : "Ellipse";
    p = into.addProperty("ADBE Vector Shape - " + t);
    p.property("ADBE Vector " + t + " Size").setValue([Math.max(0, q.w), Math.max(0, q.h)]);
    if (q.x || q.y) { p.property("ADBE Vector " + t + " Position").setValue([q.x, q.y]); }
    if (q.r) { p.property("ADBE Vector Rect Roundness").setValue(q.r); }
  }
  if (it.tr || k.te || k.ts) {
    p = into.addProperty("ADBE Vector Filter - Trim");
    if (k.ts) { mfPartsKeys(p.property("ADBE Vector Trim Start"), k.ts, b.curves, mfPartsSame); }
    else if (it.tr && it.tr[0]) { p.property("ADBE Vector Trim Start").setValue(it.tr[0]); }
    if (k.te) { mfPartsKeys(p.property("ADBE Vector Trim End"), k.te, b.curves, mfPartsSame); }
    else if (it.tr) { p.property("ADBE Vector Trim End").setValue(it.tr[1]); }
  }
  if (it.st) {
    p = into.addProperty("ADBE Vector Graphic - Stroke");
    p.property("ADBE Vector Stroke Color").setValue([it.st[0], it.st[1], it.st[2], 1]);
    if (it.st[3] < 1) { p.property("ADBE Vector Stroke Opacity").setValue(it.st[3] * 100); }
    p.property("ADBE Vector Stroke Width").setValue(it.sw);
    if (it.cp === 2) { p.property("ADBE Vector Stroke Line Cap").setValue(2); p.property("ADBE Vector Stroke Line Join").setValue(2); }
    if (it.da) {
      t = p.property("ADBE Vector Stroke Dashes");
      t.addProperty("ADBE Vector Stroke Dash 1").setValue(it.da[0]);
      t.addProperty("ADBE Vector Stroke Gap 1").setValue(it.da[1]);
    }
    mfPartsLink(p.property("ADBE Vector Stroke Color"), it.tl, o);
  }
  if (it.f) {
    p = into.addProperty("ADBE Vector Graphic - Fill");
    p.property("ADBE Vector Fill Color").setValue([it.f[0], it.f[1], it.f[2], 1]);
    if (it.f[3] < 1) { p.property("ADBE Vector Fill Opacity").setValue(it.f[3] * 100); }
    mfPartsLink(p.property("ADBE Vector Fill Color"), it.tk, o);
  }
  for (i = 0; it.rp && i < 2; i++) {
    if (it.rp[i][0] < 2) { continue; }
    p = into.addProperty("ADBE Vector Filter - Repeater");
    p.property("ADBE Vector Repeater Copies").setValue(it.rp[i][0]);
    t = p.property("ADBE Vector Repeater Transform");
    (t.property("ADBE Vector Repeater Position") || t.property(2)).setValue([it.rp[i][1], it.rp[i][2]]);
  }
}

/* A named group; its parts get groups of their own when there are several or when one moves by itself. */
function mfPartsGroup(root, g, b, o) {
  var vg = root.addProperty("ADBE Vector Group"), inner, sub, i, it, k, kind;
  vg.name = g.n;
  inner = vg.property("ADBE Vectors Group");
  for (i = g.i.length - 1; i >= 0; i--) {
    it = g.i[i];
    k = it.k || {};
    if (g.i.length === 1 && !k.p && !k.s && !k.r && !k.o) { mfPartsItem(inner, it, b, o); continue; }
    kind = it.q[0].s === "r" ? "Box" : (it.q[0].s === "o" ? "Circle" : "Line");
    sub = inner.addProperty("ADBE Vector Group");
    sub.name = kind + " " + (i + 1);
    mfPartsItem(sub.property("ADBE Vectors Group"), it, b, o);
    mfPartsMove(sub.property("ADBE Vector Transform Group"), it, b.curves);
  }
  mfPartsMove(vg.property("ADBE Vector Transform Group"), g, b.curves);
}

function mfPartsShapes(comp, l, b, o) {
  var ly = mfPartsSpan(comp.layers.addShape(), comp), root = ly.property("ADBE Root Vectors Group"), i;
  /* The first group in the list is drawn in front, so the last one goes in first. */
  for (i = l.g.length - 1; i >= 0; i--) { mfPartsGroup(root, l.g[i], b, o); }
  ly.property("ADBE Transform Group").property("ADBE Anchor Point").setValue([0, 0]);
  ly.property("ADBE Transform Group").property("ADBE Position").setValue([comp.width / 2, comp.height / 2]);
  return ly;
}

/* The first installed font of a list, or the last one, which every Windows and Mac has. */
function mfPartsFont(list, o) {
  var key = list.join("|"), i, found, pick = null;
  o.fonts = o.fonts || {};
  if (o.fonts[key]) { return o.fonts[key]; }
  for (i = 0; i < list.length && !pick; i++) {
    try {
      found = AE.app.fonts.getFontsByPostScriptName(list[i]);
      if (found && found.length && !found[0].isSubstitute) { pick = list[i]; }
    } catch (e) { return null; }                       /* before After Effects 24 there is no list to ask */
  }
  pick = pick || list[list.length - 1];
  if (pick.split("-")[0] !== list[0].split("-")[0]) { mfPartsMissed(list[0], o); }
  o.fonts[key] = pick;
  return pick;
}
function mfPartsMissed(name, o) {
  var i, base = String(name).split("-")[0];
  for (i = 0; o.missing && i < o.missing.length; i++) { if (o.missing[i] === base) { return; } }
  if (o.missing) { o.missing.push(base); }
}

function mfPartsTextStyle(src, l, b, o, words) {
  var td = src.value, list = b.fonts[l.ff] || ["ArialMT"], font = mfPartsFont(list, o), i;
  /* The Character panel's last settings would show up in new text. */
  try { td.resetCharStyle(); } catch (e1) {}
  try { td.resetParagraphStyle(); } catch (e2) {}
  td.text = words;
  td.fontSize = l.sz;
  td.applyFill = true;
  td.fillColor = [l.c[0], l.c[1], l.c[2]];
  td.applyStroke = false;
  td.tracking = l.ls || 0;
  td.justification = l.al === 1 ? AE.ParagraphJustification.CENTER_JUSTIFY : (l.al === 2 ? AE.ParagraphJustification.RIGHT_JUSTIFY : AE.ParagraphJustification.LEFT_JUSTIFY);
  try { td.leading = l.lh * l.sz; } catch (e3) {}
  if (font) { td.font = font; src.setValue(td); return; }
  for (i = 0; i < list.length; i++) {
    try {
      td.font = list[i];
      src.setValue(td);
      if (src.value.font === list[i]) { return; }
    } catch (e4) {}
  }
  mfPartsMissed(list[0], o);
}

/* Reads the layer's own words, so retyping them keeps working. */
function mfPartsWords(l, f) {
  var s = "var s = \"\" + " + (l.like ? "thisComp.layer(" + mfPartsQuote(l.like) + ").text.sourceText" : "value") + ";\n";
  if (!f) { return s + "s;"; }
  s += "var t = time - thisLayer.startTime, a = " + f.t0 + ", b = " + f.t1 + ";\n" +
    "var u = b > a ? Math.max(0, Math.min(1, (t - a) / (b - a))) : 1;\n";
  if (f.d === "type") {
    return s + "var n = Math.round(u * s.length), bar = \"\";\n" +
      (f.caret ? "if (n < s.length ? t >= a - 0.4 : Math.floor(t * 2.2) % 2 === 0) { bar = \"|\"; }\n" : "") +
      "s.substr(0, n) + bar;";
  }
  return s + (f.e === 2 ? "" : (f.e === 1 ? "u = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(2 - 2 * u, 3) / 2;\n" : "u = 1 - Math.pow(1 - u, 3);\n")) +
    "var from = " + (f.from || 0) + ", out = s, m = s.match(/[0-9][0-9,]*(\\.[0-9]+)?/);\n" +
    "if (m) {\n" +
    "  var at = m.index, w = (from + (parseFloat(m[0].replace(/,/g, \"\")) - from) * u).toFixed(m[1] ? m[1].length - 1 : 0).split(\".\");\n" +
    "  if (/,/.test(m[0])) { while (/^-?\\d{4}/.test(w[0])) { w[0] = w[0].replace(/^(-?\\d+)(\\d{3})/, \"$1,$2\"); } }\n" +
    "  out = s.substr(0, at) + w.join(\".\") + s.substr(at + m[0].length);\n" +
    "}\n" +
    "out;";
}

/* A text animator with one range selector; unit 1 characters, 2 without spaces, 3 words, 4 lines. */
function mfPartsAnimator(tp, name, unit, shape) {
  var an = tp.property("ADBE Text Animators").addProperty("ADBE Text Animator"), sel, adv, p;
  an.name = name;
  sel = an.property("ADBE Text Selectors").addProperty("ADBE Text Selector");
  adv = sel.property("ADBE Text Range Advanced");
  if (adv && unit > 1) { p = adv.property("ADBE Text Range Type2") || adv.property(2); if (p) { p.setValue(unit); } }
  if (adv && shape > 1) { p = adv.property("ADBE Text Range Shape") || adv.property(5); if (p) { p.setValue(shape); } }
  return { props: an.property("ADBE Text Animator Properties"), sel: sel };
}

function mfPartsReveal(tp, f) {
  var unit = f.by === "c" ? 2 : (f.by === "l" ? 4 : 3), an = mfPartsAnimator(tp, f.d === "in" ? "Reveal" : "Leave", unit, 2), more, p, off;
  if (f.dx || f.dy) { an.props.addProperty("ADBE Text Position 3D").setValue([f.dx, f.dy, 0]); }
  if (f.sc !== 100) { an.props.addProperty("ADBE Text Scale 3D").setValue([f.sc, f.sc, 100]); }
  if (f.rot) { an.props.addProperty("ADBE Text Rotation").setValue(f.rot); }
  if (f.op < 100) { an.props.addProperty("ADBE Text Opacity").setValue(f.op); }
  if (f.bl) { an.props.addProperty("ADBE Text Blur").setValue([f.bl * MF_PARTS_BLUR, f.bl * MF_PARTS_BLUR]); }
  if (unit > 2 && (f.sc !== 100 || f.rot)) {
    /* Whole words and lines turn around their own middle, not letter by letter. */
    more = tp.property("ADBE Text More Options");
    p = more ? more.property("ADBE Text Anchor Point Option") || more.property(1) : null;
    if (p) { try { p.setValue(unit - 1); } catch (e) {} }
  }
  off = an.sel.property("ADBE Text Percent Offset");
  mfPartsKeys(off, { k: f.d === "in" ? [[f.t0, -100, 0], [f.t1, 100]] : [[f.t0, 100, 0], [f.t1, -100]] }, [[1 / 3, 1 / 3, 2 / 3, 2 / 3]], mfPartsSame);
}

function mfPartsTextFx(tp, src, l) {
  var i, f, an, words = false;
  for (i = 0; l.fx && i < l.fx.length; i++) {
    f = l.fx[i];
    if (f.d === "count" || f.d === "type") { src.expression = mfPartsWords(l, f); words = true; }
    else if (f.d === "in" || f.d === "out") { mfPartsReveal(tp, f); }
    else if (f.d === "sweep") {
      an = mfPartsAnimator(tp, "Shine", 1, 4);
      an.props.addProperty("ADBE Text Fill Color").setValue([f.c[0], f.c[1], f.c[2], 1]);
      an.sel.property("ADBE Text Percent End").setValue(f.wd);
      mfPartsKeys(an.sel.property("ADBE Text Percent Offset"), { k: [[f.t0, -f.wd, 0], [f.t1, 100]], lp: f.lp }, [[1 / 3, 1 / 3, 2 / 3, 2 / 3]], mfPartsSame);
    } else if (f.d === "track") {
      an = mfPartsAnimator(tp, "Spacing", 1, 1);
      mfPartsKeys(an.props.addProperty("ADBE Text Tracking Amount"), { k: [[f.t0, f.from, 0], [f.t1, 0]] }, [[0.33, 1, 0.68, 1]], mfPartsSame);
    }
  }
  if (l.like && !words) { src.expression = mfPartsWords(l, null); }
}

/* A rectangle; with round corners it always has eight points, so that its keys can change size. */
function mfPartsFrame(l, t, r, b, round) {
  var s = new AE.Shape(), q = Math.max(0, Math.min(round || 0, (r - l) / 2, (b - t) / 2)), k = q * 0.5523;
  if (round) {
    s.vertices = [[l + q, t], [r - q, t], [r, t + q], [r, b - q], [r - q, b], [l + q, b], [l, b - q], [l, t + q]];
    s.inTangents = [[-k, 0], [0, 0], [0, -k], [0, 0], [k, 0], [0, 0], [0, k], [0, 0]];
    s.outTangents = [[0, 0], [k, 0], [0, 0], [0, k], [0, 0], [-k, 0], [0, 0], [0, -k]];
  } else { s.vertices = [[l, t], [r, t], [r, b], [l, b]]; }
  s.closed = true;
  return s;
}
function mfPartsMask(ly, name) {
  var m = ly.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
  m.name = name;
  return m;
}

function mfPartsText(comp, l, b, o, words) {
  var ly = mfPartsSpan(comp.layers.addText("Text"), comp), tp = ly.property("ADBE Text Properties"), src = tp.property("ADBE Text Document"), xf = ly.property("ADBE Transform Group");
  var k = l.k || {}, x = comp.width / 2 + l.px, y = comp.height / 2 + l.py, size = l.sz, a = l.a == null ? 1 : l.a, box, td, w, i, side;
  mfPartsTextStyle(src, l, b, o, words);
  box = ly.sourceRectAtTime(0, false);
  if (l.mw && box.width > l.mw) {
    size = l.sz * l.mw / box.width;
    td = src.value; td.fontSize = size;
    try { td.leading = l.lh * size; } catch (e) {}
    src.setValue(td);
    box = ly.sourceRectAtTime(0, false);
  }
  /* The layer's origin is the start of its baseline; its anchor goes where the group turns. */
  xf.property("ADBE Anchor Point").setValue([l.px - l.x, l.py - l.y]);
  if (k.p) { mfPartsKeys(xf.property("ADBE Position"), k.p, b.curves, function (v) { return [x + v[0], y + v[1]]; }); }
  else { xf.property("ADBE Position").setValue([x, y]); }
  if (k.s) { mfPartsKeys(xf.property("ADBE Scale"), k.s, b.curves, mfPartsSame); }
  if (k.r) { mfPartsKeys(xf.property("ADBE Rotate Z"), k.r, b.curves, mfPartsSame); }
  if (k.o) { mfPartsKeys(xf.property("ADBE Opacity"), k.o, b.curves, function (v) { return v * a; }); }
  else if (a < 1) { xf.property("ADBE Opacity").setValue(a * 100); }
  mfPartsTextFx(tp, src, l);
  if (l.mk) {
    /* Wide enough for longer words; a sideways reveal needs its edge. */
    side = 4000;
    for (i = 0; l.fx && i < l.fx.length; i++) { if (l.fx[i].dx) { side = size * 0.1; } }
    w = Math.max(1, box.width);
    mfPartsMask(ly, "Reveal edge").property("ADBE Mask Shape").setValue(mfPartsFrame(
      (l.al === 1 ? -w / 2 : (l.al === 2 ? -w : 0)) - side, -size * 0.92, (l.al === 1 ? w / 2 : (l.al === 2 ? 0 : w)) + side, size * 0.28 + (String(words).split("\r").length - 1) * l.lh * size));
  }
  return ly;
}

/* What hides or softens a whole layer: its wipe window, blur and shadows. */
function mfPartsFinish(ly, l, b, o) {
  var dx = l.t === "t" ? l.x : 0, dy = l.t === "t" ? l.y : 0, tint = l.t === "t" && l.tk && o.link, fx, e, m, i, q;
  if (l.ck) {
    m = mfPartsMask(ly, "Window");
    if (l.mk) { m.maskMode = AE.MaskMode.INTERSECT; }
    mfPartsKeys(m.property("ADBE Mask Shape"), l.ck, b.curves, function (v) { return mfPartsFrame(v[0] - dx, v[1] - dy, Math.max(v[0], v[2]) - dx, Math.max(v[1], v[3]) - dy, l.ck.r); });
  }
  for (i = 0; l.fx && i < l.fx.length; i++) { if (l.fx[i].d === "sweep") { tint = false; } }
  fx = l.bl || l.sh || tint ? ly.property("ADBE Effect Parade") : null;
  if (tint && fx.canAddProperty("ADBE Fill")) {
    e = fx.addProperty("ADBE Fill").property("ADBE Fill-0002");
    e.setValue([l.c[0], l.c[1], l.c[2], 1]);
    mfPartsLink(e, l.tk, o);
  }
  if (fx && l.bl && fx.canAddProperty("ADBE Gaussian Blur 2")) { fx.addProperty("ADBE Gaussian Blur 2").property(1).setValue(l.bl * MF_PARTS_BLUR); }
  for (i = 0; fx && l.sh && i < l.sh.length; i++) {
    q = l.sh[i];
    if (!fx.canAddProperty("ADBE Drop Shadow")) { break; }
    e = fx.addProperty("ADBE Drop Shadow");
    e.name = q.y ? "Shadow" : "Glow";
    e.property("ADBE Drop Shadow-0001").setValue([q.c[0], q.c[1], q.c[2], 1]);
    e.property("ADBE Drop Shadow-0002").setValue(q.a * 255);
    e.property("ADBE Drop Shadow-0003").setValue(180);
    e.property("ADBE Drop Shadow-0004").setValue(q.y);
    e.property("ADBE Drop Shadow-0005").setValue(q.b * MF_PARTS_BLUR);
  }
}

/* One compiled layer, added on top. words: text typed in After Effects that replaces the panel's. */
function mfPartsLayer(comp, l, b, o, words) {
  var ly = l.t === "t" ? mfPartsText(comp, l, b, o, words == null ? l.s : words) : mfPartsShapes(comp, l, b, o);
  mfPartsFinish(ly, l, b, o);
  ly.name = l.n;
  ly.comment = MF_PART_TAG + l.sig + "|" + encodeURIComponent(l.id) + (l.t === "t" ? "|" + encodeURIComponent(l.s) : "");
  if (o.motionBlur) { ly.motionBlur = true; }
  return ly;
}

function mfPartsSize(v, pad) { return Math.max(4, 2 * Math.ceil((v + 2 * pad) / 2)); }
/* A transition is as long as its move; everything else stays until the comp it is used in ends. */
function mfPartsLength(b, o) { return b.mid != null ? b.dur : Math.max(b.dur + 1, o.duration || 0); }

function mfPartsComp(b, o) {
  var comp = AE.app.project.items.addComp(o.name || b.name, mfPartsSize(b.w, b.pad), mfPartsSize(b.h, b.pad), 1, mfPartsLength(b, o), o.fps || 30), i;
  comp.comment = MF_PARTS_TAG + "1";
  if (o.folder) { comp.parentFolder = o.folder; }
  if (o.motionBlur) { comp.motionBlur = true; }
  for (i = 0; i < b.layers.length; i++) { mfPartsLayer(comp, b.layers[i], b, o, null); }
  mfPartsProtect(comp, b, o);
  return comp;
}

/* Responsive Design - Time: the entrance keeps its speed when the layer that shows this comp is stretched. */
function mfPartsProtect(comp, b, o) {
  var marks = comp.markerProperty, i, m;
  for (i = marks ? marks.numKeys : 0; i >= 1; i--) { if (marks.keyValue(i).comment === "Intro") { marks.removeKey(i); } }
  if (!marks || !o.protect || b.mid != null) { return; }
  m = new AE.MarkerValue("Intro");
  m.duration = b.dur;
  try { m.protectedRegion = true; } catch (e) { return; }
  marks.setValueAtTime(0, m);
}

/* ---------- SaaS Kit instance records ----------
 * Every layer the SaaS Kit creates or animates carries its records in the
 * layer comment:
 *   MF_SAAS:{"v":2,"items":[record, ...]}
 *   record: { instanceId, presetId, presetName, mode, engineMode,
 *             startTime, duration, settings, fit?, role?, mid?,
 *             windows: [{ prop, t0, t1, b?, k? }], x?: [{ p, s }], loop? }
 *   b: what the property had before the preset, given back when it goes.
 *   k: times of the keys between t0 and t1, where a spring turns back.
 *   x: expressions that loop or float a property; loop: the precomp's time is remapped.
 *   role: scene, transition (mid: seconds until it covers the screen) or background.
 * mode "component": the layer was made by MotionForge and belongs to it.
 * mode "modifier": the keyframes inside `windows` on someone else's layer.
 * A 0.2.0 comment (the bare preset meta) reads as one record.
 */
var MF_SAAS_TAG = "MF_SAAS:";
var MF_SAAS_NAME = "MF \u00b7 ";

function mfStartsWith(s, prefix) { return s.substr(0, prefix.length) === prefix; }

function mfSaasNewId() {
  return "inst-" + (new Date().getTime()).toString(36) + "-" + Math.floor(Math.random() * 2176782336).toString(36);
}

function mfSaasRead(layer) {
  var c, data, out = [], i, legacyComponent;
  try { c = String(layer.comment || ""); } catch (e) { return []; }
  if (!mfStartsWith(c, MF_SAAS_TAG)) { return []; }
  try { data = JSON.parse(c.substr(MF_SAAS_TAG.length)); } catch (e2) { return []; }
  if (!data || typeof data !== "object") { return []; }
  if (data.v === 2 && mfIsArray(data.items)) {
    for (i = 0; i < data.items.length; i++) {
      if (data.items[i] && typeof data.items[i].instanceId === "string") { out.push(data.items[i]); }
    }
    return out;
  }
  legacyComponent = mfStartsWith(String(layer.name), MF_SAAS_NAME);
  return [{
    instanceId: "legacy-" + layer.index,
    presetId: String(data.presetId || ""),
    presetName: legacyComponent ? String(layer.name).substr(MF_SAAS_NAME.length) : String(data.presetId || "SaaS preset"),
    mode: legacyComponent ? "component" : "modifier",
    engineMode: "procedural",
    startTime: Number(layer.inPoint) || 0,
    duration: (data.settings && Number(data.settings.duration)) || 0.8,
    settings: data.settings || {},
    windows: []
  }];
}

/* Writes the records back; an empty list clears a comment only if it is ours. */
function mfSaasWrite(layer, items) {
  if (items.length) { layer.comment = MF_SAAS_TAG + JSON.stringify({ v: 2, items: items }); return; }
  if (mfStartsWith(String(layer.comment || ""), MF_SAAS_TAG)) { layer.comment = ""; }
}

function mfSaasWindows(tracks) {
  var out = [], i;
  tracks = mfIsArray(tracks) ? tracks : [];
  for (i = 0; i < tracks.length; i++) {
    out.push({ prop: String(tracks[i].prop), t0: Number(tracks[i].t0) || 0, t1: Number(tracks[i].t1) || 0 });
  }
  return out;
}

function mfSaasRecord(args, mode, engineMode, windows) {
  var w = windows || mfSaasWindows(args.tracks), i, lo = null, hi = null, dur, rec;
  for (i = 0; i < w.length; i++) {
    lo = lo === null ? w[i].t0 : Math.min(lo, w[i].t0);
    hi = hi === null ? w[i].t1 : Math.max(hi, w[i].t1);
  }
  dur = args.build ? args.build.dur : (hi !== null ? hi - lo : ((args.meta && args.meta.settings && Number(args.meta.settings.duration)) || 0.8));
  rec = {
    instanceId: mfSaasNewId(),
    presetId: String(args.presetId || (args.meta && args.meta.presetId) || ""),
    presetName: String(args.presetName || "SaaS Element"),
    mode: mode,
    engineMode: engineMode,
    startTime: Math.max(0, Number(args.startTime) || 0),
    duration: Math.max(0.05, dur),
    settings: (args.meta && args.meta.settings) || {},
    windows: w
  };
  if (args.build) { rec.fit = Number(args.fit) || 1; }
  if (args.role) { rec.role = String(args.role); }
  if (args.build && args.build.mid != null) { rec.mid = args.build.mid; }
  return rec;
}

/* Every record in the comp from the lowest layer up, which is the order they were added and play in. */
function mfSaasAll(comp) {
  var out = [], i, j, layer, items;
  for (i = comp.numLayers; i >= 1; i--) {
    layer = comp.layer(i);
    items = mfSaasRead(layer);
    for (j = 0; j < items.length; j++) { out.push({ layer: layer, items: items, at: j, item: items[j] }); }
  }
  return out;
}

function mfSaasFind(comp, id) {
  var all = mfSaasAll(comp), i;
  for (i = 0; i < all.length; i++) { if (all[i].item.instanceId === id) { all[i].list = all; all[i].pos = i; return all[i]; } }
  return null;
}

function mfSaasNeed(comp, id) {
  var f = mfSaasFind(comp, String(id || ""));
  if (!f) { throw new Error("That SaaS layer is no longer in this comp"); }
  if (f.layer.locked) { throw new Error("\"" + f.layer.name + "\" is locked"); }
  return f;
}

/* What the panel's timeline list shows for one record. */
function mfSaasPublic(layer, item) {
  return {
    instanceId: item.instanceId,
    layerIndex: layer.index,
    layerName: layer.name,
    presetId: item.presetId,
    presetName: item.presetName,
    mode: item.mode,
    engineMode: item.engineMode,
    role: item.role || "scene",
    visible: item.mode === "component" ? layer.enabled !== false : true,
    locked: layer.locked === true,
    startTime: item.startTime,
    endTime: item.mode === "component" ? layer.outPoint : null,
    duration: item.duration,
    settings: item.settings
  };
}

/* The property a track animates, without creating anything. */
function mfSaasTrackProp(layer, name) {
  var xform = layer.property("ADBE Transform Group"), fx, blur;
  if (name === "opacity") { return xform.property("ADBE Opacity"); }
  if (name === "scale") { return xform.property("ADBE Scale"); }
  if (name === "positionOffset") { return xform.property("ADBE Position"); }
  if (name === "rotateX") { return xform.property("ADBE Rotate X"); }
  if (name === "rotateY") { return xform.property("ADBE Rotate Y"); }
  if (name === "rotateZ") { return xform.property("ADBE Rotate Z"); }
  if (name === "blur") {
    fx = layer.property("ADBE Effect Parade");
    blur = fx ? fx.property("MF SaaS Blur") : null;
    return blur ? blur.property(1) : null;
  }
  return null;
}

/* Whether another record on the layer wrote a key of this property at t too. */
function mfSaasClaimed(items, item, prop, t) {
  var i, j, k, w;
  for (i = 0; items && i < items.length; i++) {
    if (items[i] === item) { continue; }
    for (j = 0; j < items[i].windows.length; j++) {
      w = items[i].windows[j];
      if (w.prop !== prop) { continue; }
      if (Math.abs(t - w.t0) < 1e-4 || Math.abs(t - w.t1) < 1e-4) { return true; }
      for (k = 0; w.k && k < w.k.length; k++) { if (Math.abs(t - w.k[k]) < 1e-4) { return true; } }
    }
  }
  return false;
}

/* ---------- Loop and float ---------- */

var MF_PLAY_TAG = "// MotionForge play";

/* The first lines of those expressions: seconds since the template began, and t, how far into it to be (S.playTime in core/saas.js). */
function mfSaasClock(args, off) {
  var d = args.build ? args.build.dur : Math.max(0.05, Number(args.duration) || 1), h = Math.max(0.2, Number(args.holdTime) || 0.6);
  var s = MF_PLAY_TAG + "\nvar since = time - thisLayer.startTime - " + off + ", t = Math.max(0, since);\n";
  if (args.loopMode === "loop") { s += "t = t % " + mfRound4(d + h) + ";\n"; }
  if (args.loopMode === "ping-pong") { s += "t = t % " + mfRound4(2 * d + h) + ";\nif (t > " + mfRound4(d + h / 2) + ") { t = " + mfRound4(2 * d + h) + " - t; }\n"; }
  return s;
}
function mfRound4(v) { return Math.round(v * 10000) / 10000; }

/*
 * Repeats a template or lets it float, by expression, so its keyframes stay
 * as they are. A property that already has an expression of yours is left
 * alone. Returns what it set: [{ p: property, s: expression }].
 */
function mfSaasPlay(layer, args, windows, rec) {
  var loop = (args.loopMode === "loop" || args.loopMode === "ping-pong") && !(args.build && args.build.mid != null), names = [], set = [], off, clock, i, p, s;
  if (!loop && !args.autoFloat) { return set; }
  off = mfRound4(Math.max(0, Number(args.startTime) || 0) - layer.startTime);
  clock = mfSaasClock(loop ? args : { duration: 1 }, off);
  for (i = 0; loop && i < windows.length; i++) { if (mfIndexOf(names, windows[i].prop) < 0) { names.push(windows[i].prop); } }
  if (args.autoFloat && mfIndexOf(names, "positionOffset") < 0) { names.push("positionOffset"); }
  for (i = 0; i < names.length; i++) {
    p = mfSaasTrackProp(layer, names[i]);
    if (!p || !p.canSetExpression || (p.expression && !mfStartsWith(String(p.expression), MF_PLAY_TAG))) { continue; }
    s = clock + "var v = " + (loop ? "valueAtTime(thisLayer.startTime + " + off + " + t)" : "value") + ";\n";
    if (args.autoFloat && names[i] === "positionOffset") {
      s += "var y = v[1] + Math.sin(since * 2.6) * " + mfRound4(Number(args.floatPx) || 0) + ";\nv = v.length > 2 ? [v[0], y, v[2]] : [v[0], y];\n";
    }
    p.expression = s + "v;";
    set.push({ p: names[i], s: s + "v;" });
  }
  if (loop && args.build && layer.canSetTimeRemapEnabled) {
    layer.timeRemapEnabled = true;
    layer.property("ADBE Time Remapping").expression = clock + "t;";
    rec.loop = true;
  }
  return set;
}

/* Takes a record's expressions off; one that another record of the layer set there comes back. */
function mfSaasStop(layer, item, items) {
  var i, j, k, p, before;
  for (i = 0; item.x && i < item.x.length; i++) {
    p = mfSaasTrackProp(layer, item.x[i].p);
    if (!p || !mfStartsWith(String(p.expression), MF_PLAY_TAG)) { continue; }
    before = "";
    for (j = 0; items && j < items.length; j++) {
      for (k = 0; items[j] !== item && items[j].x && k < items[j].x.length; k++) { if (items[j].x[k].p === item.x[i].p) { before = items[j].x[k].s; } }
    }
    p.expression = before;
  }
  if (item.loop) { try { layer.timeRemapEnabled = false; } catch (e) {} }
  delete item.x;
  delete item.loop;
}

/* ---------- Taking keyframes back ---------- */

/*
 * Removes the keyframes a record wrote: those inside its own time windows,
 * unless another of the layer's records (items) needs them. Gives back the
 * value from before once no key is left.
 */
function mfSaasClearWindows(layer, item, items) {
  var i, k, w, p, t, removed = 0;
  mfSaasStop(layer, item, items);
  for (i = 0; i < item.windows.length; i++) {
    w = item.windows[i];
    p = mfSaasTrackProp(layer, w.prop);
    if (!p || !p.numKeys) { continue; }
    for (k = p.numKeys; k >= 1; k--) {
      t = p.keyTime(k);
      if (t >= w.t0 - 1e-4 && t <= w.t1 + 1e-4 && !mfSaasClaimed(items, item, w.prop, t)) { p.removeKey(k); removed++; }
    }
    if (p.numKeys) { continue; }
    if (w.prop === "blur") { try { layer.property("ADBE Effect Parade").property("MF SaaS Blur").remove(); } catch (e1) {} }
    else if (w.b != null) { try { p.setValue(w.b); } catch (e2) {} }
  }
  return removed;
}

/* Takes a modifier off a layer: its keys, and the 3D switch if the modifier turned it on and nothing else needs it. */
function mfSaasUndoModifier(layer, items, at) {
  var item = items[at], i;
  mfSaasClearWindows(layer, item, items);
  items.splice(at, 1);
  if (!item.flat) { return; }
  for (i = 0; i < items.length; i++) { if (items[i].threeD || items[i].flat) { items[i].flat = true; return; } }
  try { layer.threeDLayer = false; } catch (e) {}
}

/* Moves a component layer (and its keys) in time; its records move with it. */
function mfSaasShift(layer, items, delta) {
  var i, j, k, w;
  if (!delta) { return; }
  layer.startTime = layer.startTime + delta;
  for (i = 0; i < items.length; i++) {
    items[i].startTime = Math.max(0, items[i].startTime + delta);
    for (j = 0; j < items[i].windows.length; j++) {
      w = items[i].windows[j];
      w.t0 += delta; w.t1 += delta;
      for (k = 0; w.k && k < w.k.length; k++) { w.k[k] += delta; }
    }
  }
}

/* Surface look of a component shape layer, created or updated in place. */
function mfSaasStyle(layer, args) {
  var contents, grp, inner, rect, fill, stroke, fx, sh, td, txt;
  var dims = args.dimensions || [720, 420];
  var cols = args.colors || {};
  if (args.layerKind === "text") {
    txt = layer.property("ADBE Text Properties");
    if (txt && args.headline) {
      try { td = txt.property("ADBE Text Document").value; td.text = String(args.headline); txt.property("ADBE Text Document").setValue(td); } catch (et) {}
    }
    return;
  }
  contents = layer.property("ADBE Root Vectors Group");
  if (contents) {
    grp = contents.property("SaaS Surface");
    if (!grp && contents.canAddProperty("ADBE Vector Group")) { grp = contents.addProperty("ADBE Vector Group"); grp.name = "SaaS Surface"; }
    if (grp) {
      inner = grp.property("ADBE Vectors Group");
      rect = inner.property("ADBE Vector Shape - Rect") || inner.addProperty("ADBE Vector Shape - Rect");
      rect.property("ADBE Vector Rect Size").setValue([dims[0], dims[1]]);
      rect.property("ADBE Vector Rect Roundness").setValue(Number(args.borderRadius) || 14);
      fill = inner.property("ADBE Vector Graphic - Fill") || inner.addProperty("ADBE Vector Graphic - Fill");
      if (cols.surface) { fill.property("ADBE Vector Fill Color").setValue(cols.surface); }
      stroke = inner.property("ADBE Vector Graphic - Stroke") || inner.addProperty("ADBE Vector Graphic - Stroke");
      if (cols.primary) { stroke.property("ADBE Vector Stroke Color").setValue(cols.primary); }
      stroke.property("ADBE Vector Stroke Width").setValue(Number(args.borderWidth) || 1.5);
    }
  }
  fx = layer.property("ADBE Effect Parade");
  if (fx && args.shadowSoftness > 0) {
    sh = fx.property("MF SaaS Shadow");
    if (!sh && fx.canAddProperty("ADBE Drop Shadow")) { sh = fx.addProperty("ADBE Drop Shadow"); sh.name = "MF SaaS Shadow"; }
    if (sh) {
      try {
        sh.property("ADBE Drop Shadow-0002").setValue(90);
        sh.property("ADBE Drop Shadow-0004").setValue(18);
        sh.property("ADBE Drop Shadow-0005").setValue(Number(args.shadowSoftness) || 24);
      } catch (esh) {}
    }
  }
}

/* ---------- Template precomps in the project ---------- */

var MF_TEMPLATES_FOLDER = "MotionForge Templates";

/* The precomp a component layer shows when MotionForge built it, otherwise null. */
function mfSaasSource(layer) {
  var src = null;
  try { src = layer.source; } catch (e) { return null; }
  if (!src || !(mfIs(src, "CompItem"))) { return null; }
  return mfStartsWith(String(src.comment || ""), MF_PARTS_TAG) ? src : null;
}

/* How many layers in the project show this item. */
function mfSaasUses(src) {
  var comps = src.usedIn, n = 0, i, j, other;
  for (i = 0; comps && i < comps.length; i++) {
    for (j = 1; j <= comps[i].numLayers; j++) {
      other = comps[i].layer(j).source;
      if (other && other.id === src.id) { n++; }
    }
  }
  return n;
}

/* A background goes behind everything but the full-frame layers at the bottom of the comp, which would hide it. */
function mfSaasSendBack(comp, layer) {
  var i, other, src, rec;
  for (i = comp.numLayers; i > layer.index; i--) {
    other = comp.layer(i);
    if (other.nullLayer || mfIs(other, "CameraLayer") || mfIs(other, "LightLayer")) { continue; }
    src = other.adjustmentLayer || other.enabled === false ? null : other.source;
    rec = mfSaasRead(other)[0];
    if (!src || !(src.width >= comp.width && src.height >= comp.height) || (rec && rec.role !== "background")) { break; }
  }
  if (i > layer.index) { layer.moveAfter(comp.layer(i)); }
}

/* Keeps a template on screen until t, where its precomp was made for a shorter comp. */
function mfSaasHoldUntil(layer, t) {
  var src = mfSaasSource(layer), need = t - layer.startTime, i;
  if (src && !layer.timeRemapEnabled && src.duration < need) {
    src.duration = need;
    for (i = 1; i <= src.numLayers; i++) { if (!src.layer(i).locked) { src.layer(i).outPoint = need; } }
  }
  layer.outPoint = t;
}

/* Deletes a template precomp once nothing uses it, and our folder once it is empty. */
function mfSaasDropSource(src) {
  var folder;
  if (!src) { return; }
  try {
    if (src.usedIn && src.usedIn.length) { return; }
    folder = src.parentFolder;
    src.remove();
    if (folder && folder.name === MF_TEMPLATES_FOLDER && folder.numItems === 0) { folder.remove(); }
  } catch (e) { /* left in the project: nothing depends on it */ }
}

/* What the builder needs to know about the comp it builds for. */
function mfSaasBuildOptions(comp, args, folder) {
  var link = null, i, fx;
  for (i = 1; args.linkBrandRig !== false && !link && i <= comp.numLayers; i++) {
    if (comp.layer(i).name !== "CONTROLS") { continue; }
    fx = comp.layer(i).property("ADBE Effect Parade");
    if (fx && fx.property("Primary Accent")) { link = comp.name; }
  }
  return {
    name: String(args.presetName || args.build.name), fps: comp.frameRate,
    duration: Math.max(comp.duration, args.build.dur + (Number(args.holdTime) || 0.6) + 0.1),
    folder: folder || mfFindOrCreateFolder(null, MF_TEMPLATES_FOLDER), link: link,
    motionBlur: args.motionBlur === true, protect: args.responsiveTime === true, missing: []
  };
}

/* Shows where to cut under a transition, and where its sound belongs. */
function mfSaasMarkers(layer, args) {
  var marks = layer.property("ADBE Marker"), start = layer.startTime, list = [], i, k, c;
  if (!marks) { return; }
  for (k = marks.numKeys; k >= 1; k--) {
    c = String(marks.keyValue(k).comment);
    if (c === "Cut here" || mfStartsWith(c, "SFX: ")) { marks.removeKey(k); }
  }
  if (args.build.mid != null) { list.push([start + args.build.mid, "Cut here"]); }
  if (args.includeSFX && args.sfxKind) { list.push([start + (args.build.mid != null ? 0.001 : 0), "SFX: " + String(args.sfxKind)]); }
  for (i = 0; i < list.length; i++) { marks.setValueAtTime(list[i][0], new AE.MarkerValue(list[i][1])); }
}

/* The switches a component's own layer gets from its settings; was: the settings they had before, so a switch you flipped by hand stays. */
function mfSaasSwitches(comp, layer, args, was) {
  var modes = { normal: "NORMAL", screen: "SCREEN", lighten: "LIGHTEN", multiply: "MULTIPLY", overlay: "OVERLAY" }, mode = args.blendMode || "normal";
  if (modes[mode] && mode !== ((was && was.blendMode) || "normal")) { layer.blendingMode = AE.BlendingMode[modes[mode]]; }
  if (was && was.motionBlur && !args.motionBlur) { layer.motionBlur = false; }
  if (args.motionBlur) { comp.motionBlur = true; }
}

/* ---------- 3D camera ---------- */

var MF_CAMERA_TAG = "MF_SAAS_CAMERA";

/* A camera with depth of field for 3D layers, unless the comp has one. */
function mfSaasCamera(comp, args) {
  var i, cam, set, zoom;
  if (!args.dofEnabled) { return; }
  for (i = 1; i <= comp.numLayers; i++) { if (mfIs(comp.layer(i), "CameraLayer")) { return; } }
  cam = comp.layers.addCamera("MF \u00b7 3D Camera", [comp.width / 2, comp.height / 2]);
  cam.comment = MF_CAMERA_TAG;
  set = cam.property("ADBE Camera Options Group");
  zoom = set.property("ADBE Camera Zoom").value;
  set.property("ADBE Camera Depth of Field").setValue(1);
  set.property("ADBE Camera Focus Distance").setValue(zoom);
  set.property("ADBE Camera Aperture").setValue(Math.round(zoom / 25));
}

/* Our camera goes with the last template that asked for one. */
function mfSaasDropCamera(comp) {
  var all = mfSaasAll(comp), i;
  for (i = 0; i < all.length; i++) { if (all[i].item.settings && all[i].item.settings.dofEnabled) { return; } }
  for (i = comp.numLayers; i >= 1; i--) { if (String(comp.layer(i).comment) === MF_CAMERA_TAG && !comp.layer(i).locked) { comp.layer(i).remove(); } }
}

/* Animates a layer that is already there and records what was written. */
function mfSaasModify(layer, args) {
  var items = mfSaasRead(layer), flat = args.threeD === true && !layer.threeDLayer, windows = mfSaasApplyTracks(layer, args);
  var rec = mfSaasRecord(args, "modifier", "procedural", windows);
  rec.x = mfSaasPlay(layer, args, windows, rec);
  if (args.threeD) { rec.threeD = true; }
  if (flat) { rec.flat = true; }
  items.push(rec);
  mfSaasWrite(layer, items);
  return rec;
}

/* Creates a component layer, animates it and records it. */
function mfSaasCreateComponent(comp, args, folder) {
  var layer, start = Math.max(0, Number(args.startTime) || 0), o = null, fit, windows, rec;
  if (args.build) {
    o = mfSaasBuildOptions(comp, args, folder);
    layer = comp.layers.add(mfPartsComp(args.build, o));
    layer.startTime = start;
    fit = (Number(args.fit) || 1) * 100;
    if (fit !== 100) { layer.property("ADBE Transform Group").property("ADBE Scale").setValue([fit, fit]); }
    mfSaasMarkers(layer, args);
  } else if (args.layerKind === "text") {
    layer = comp.layers.addText(String(args.headline || args.presetName || "MotionForge"));
  } else {
    layer = comp.layers.addShape();
    mfSaasStyle(layer, args);
  }
  layer.name = MF_SAAS_NAME + (args.presetName || "SaaS Element");
  if (!o) { layer.inPoint = start; }
  windows = mfSaasApplyTracks(layer, args);
  rec = mfSaasRecord(args, "component", "procedural", windows);
  rec.x = mfSaasPlay(layer, args, windows, rec);
  mfSaasSwitches(comp, layer, args, null);
  mfSaasWrite(layer, [rec]);
  if (rec.loop) { layer.outPoint = comp.duration; }
  if (Number(args.endTime) > start) { mfSaasHoldUntil(layer, Number(args.endTime)); }
  if (args.role === "background") { mfSaasSendBack(comp, layer); }
  if (o) { args.missingFonts = o.missing; }
  mfSaasCamera(comp, args);
  return layer;
}

/* The part a precomp layer holds: { sig, id, words }, or null for a layer somebody added. */
function mfPartsTagOf(ly) {
  var c = String(ly.comment || ""), p;
  if (!mfStartsWith(c, MF_PART_TAG)) { return null; }
  p = c.substr(MF_PART_TAG.length).split("|");
  try { return { sig: p[0], id: decodeURIComponent(p[1] || ""), words: p.length > 2 ? decodeURIComponent(p[2]) : null }; }
  catch (e) { return null; }
}

/* Keeps a layer where it was relative to the middle of a precomp that changed size. */
function mfPartsNudge(ly, dx, dy) {
  var p = ly.parent ? null : ly.property("ADBE Transform Group").property("ADBE Position"), k, v;
  function moved(q) { var out = [q[0] + dx, q[1] + dy]; if (q.length > 2) { out.push(q[2]); } return out; }
  if (!p || p.dimensionsSeparated) { return; }
  if (!p.numKeys) { p.setValue(moved(p.valueAtTime(0, true))); return; }
  for (k = 1; k <= p.numKeys; k++) { v = p.keyValue(k); p.setValueAtKey(k, moved(v)); }
}

/* The words a text layer holds now, before any expression. */
function mfPartsWordsIn(ly) {
  var td = ly.property("ADBE Text Properties").property("ADBE Text Document").valueAtTime(0, true);
  return String(td.text);
}

/*
 * Brings a template precomp up to date with a new build. Parts that did not
 * change are not touched, words typed in After Effects stay unless the panel's
 * own text for that layer changed, and layers you added yourself are kept.
 */
function mfPartsSync(comp, b, o) {
  var w = mfPartsSize(b.w, b.pad), h = mfPartsSize(b.h, b.pad), dx = (w - comp.width) / 2, dy = (h - comp.height) / 2;
  var dur = mfPartsLength(b, o), old = [], all = [], i, j, ly, tag, l, was, made, below = null, words, now, changed = 0;
  if (b.mid != null || comp.duration < dur) { comp.duration = dur; }
  for (i = 1; i <= comp.numLayers; i++) { all.push(comp.layer(i)); }
  if (dx || dy) { comp.width = w; comp.height = h; }
  for (i = 0; i < all.length; i++) {
    ly = all[i];
    if (dx || dy) { mfPartsNudge(ly, dx, dy); }
    ly.outPoint = comp.duration;
    tag = mfPartsTagOf(ly);
    if (tag) { tag.layer = ly; old.push(tag); }
  }
  for (i = 0; i < b.layers.length; i++) {
    l = b.layers[i];
    was = null;
    for (j = 0; j < old.length && !was; j++) { if (old[j].id === l.id && !old[j].seen) { was = old[j]; } }
    if (was) { was.seen = true; }
    if (was && was.sig === l.sig) { made = was.layer; }
    else {
      words = null;
      if (was && l.t === "t" && was.words === l.s) {
        now = mfPartsWordsIn(was.layer);
        if (now !== was.words) { words = now; }
      }
      made = mfPartsLayer(comp, l, b, o, words);
      if (was) {
        made.moveBefore(was.layer);
        made.enabled = was.layer.enabled;
        was.layer.remove();
      } else if (below) { made.moveBefore(below); } else { made.moveToEnd(); }
      changed++;
    }
    if (below && made.index > below.index) { made.moveBefore(below); }
    below = made;
  }
  for (j = 0; j < old.length; j++) { if (!old[j].seen) { old[j].layer.remove(); changed++; } }
  mfPartsProtect(comp, b, o);
  return changed;
}

/* Gives a copied layer a precomp of its own, so editing one leaves the other alone. */
function mfSaasOwnSource(layer) {
  var src = mfSaasSource(layer), own;
  if (!src) { return null; }
  own = src.duplicate();
  own.name = src.name;
  own.comment = src.comment;
  own.parentFolder = src.parentFolder;
  layer.replaceSource(own, false);
  return own;
}

/* Rebuilds what a component shows. Returns the layer: a bare card from an older version is replaced by a full one. */
function mfSaasRebuild(comp, layer, rec, args) {
  var src = mfSaasSource(layer), o = mfSaasBuildOptions(comp, args), sc, made, v, f;
  if (!src) {
    made = mfSaasCreateComponent(comp, args);
    made.moveBefore(layer);
    made.enabled = layer.enabled;
    layer.remove();
    return made;
  }
  if (mfSaasUses(src) > 1) { src = mfSaasOwnSource(layer); }
  mfPartsSync(src, args.build, o);
  args.missingFonts = o.missing;
  if (args.build.mid != null) { layer.outPoint = Math.min(comp.duration, layer.startTime + args.build.dur); }
  f = (Number(args.fit) || 1) / (Number(rec.fit) || 1);
  sc = layer.property("ADBE Transform Group").property("ADBE Scale");
  if (Math.abs(f - 1) > 1e-6 && !sc.numKeys) { v = sc.valueAtTime(0, true); sc.setValue([v[0] * f, v[1] * f]); }
  return layer;
}

/*
 * Applies a SaaS preset as a standalone component or attaches it as a modifier
 * to the selected/targeted layer(s), inside a single atomic After Effects undo group.
 */
function mfApplySaasPreset(args) {
  
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  return mfWithUndo("SaaS " + (args.presetName || "Preset"), function (comp) {
    var created = [], applied = 0, skipped = [], i, layer, targets = [], rec, first = null;
    if (args.mode === "modifier") {
      if (args.targetLayerIndex >= 1 && args.targetLayerIndex <= comp.numLayers) {
        targets.push(comp.layer(args.targetLayerIndex));
      } else {
        for (i = 0; i < comp.selectedLayers.length; i++) { targets.push(comp.selectedLayers[i]); }
      }
      if (!targets.length) { throw new Error("Select a layer to apply this modifier."); }
      for (i = 0; i < targets.length; i++) {
        layer = targets[i];
        if (layer.locked) { skipped.push({ name: layer.name, reason: "layer is locked" }); continue; }
        try {
          rec = mfSaasModify(layer, args);
          if (!first) { first = { layer: layer, rec: rec }; }
          applied++;
        } catch (el) {
          skipped.push({ name: layer.name, reason: mfErr(el) });
        }
      }
      if (applied) { mfSaasCamera(comp, args); }
      if (first) { first = mfSaasPublic(first.layer, first.rec); }
      return { mode: "modifier", applied: applied, skipped: skipped, created: created, instance: first };
    }
    layer = mfSaasCreateComponent(comp, args);
    created.push({ index: layer.index, name: layer.name });
    return { mode: "component", applied: 1, skipped: skipped, created: created, missingFonts: args.missingFonts || [], instance: mfSaasPublic(layer, mfSaasRead(layer)[0]) };
  });
}

/*
 * args: { instanceId, layerIndex? }
 * A component's layer is deleted. A modifier removes only the keyframes it
 * wrote and its record; the layer it animated stays. Without an instanceId,
 * layerIndex must name a layer MotionForge created.
 */
function mfRemoveSaasLayer(args) {
  
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  return mfWithUndo("Remove SaaS Layer", function (comp) {
    var f, idx, layer, items, i, src;
    if (args.instanceId) {
      f = mfSaasNeed(comp, args.instanceId);
      if (f.item.mode === "component") {
        src = mfSaasSource(f.layer);
        f.layer.remove();
        mfSaasDropSource(src);
        mfSaasDropCamera(comp);
        return { removed: 1, mode: "component" };
      }
      mfSaasUndoModifier(f.layer, f.items, f.at);
      mfSaasWrite(f.layer, f.items);
      mfSaasDropCamera(comp);
      return { removed: 1, mode: "modifier" };
    }
    idx = Number(args.layerIndex) || 0;
    if (idx < 1 || idx > comp.numLayers) { throw new Error("Layer no longer exists."); }
    layer = comp.layer(idx);
    if (layer.locked) { throw new Error("Layer is locked."); }
    items = mfSaasRead(layer);
    for (i = 0; i < items.length; i++) {
      if (items[i].mode === "component") {
        src = mfSaasSource(layer);
        layer.remove();
        mfSaasDropSource(src);
        mfSaasDropCamera(comp);
        return { removed: 1, mode: "component" };
      }
    }
    throw new Error("\"" + layer.name + "\" was not made by MotionForge, so it was left alone");
  });
}

/* args: { instanceId }. Shows or hides a component layer (its eye switch). */
function mfToggleSaasLayer(args) {
  
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  return mfWithUndo("Toggle SaaS Layer", function (comp) {
    var f = mfSaasNeed(comp, args.instanceId);
    if (f.item.mode !== "component") {
      throw new Error("A modifier animates \"" + f.layer.name + "\"; hide that layer or remove the modifier instead");
    }
    f.layer.enabled = f.layer.enabled === false;
    return { visible: f.layer.enabled };
  });
}

/*
 * args: { instanceId, delta: -1 | 1 }. One step up or down the timeline list,
 * which starts with the lowest layer. Two records on one layer swap places; a
 * component layer moves past the next SaaS layer in the stack. A modifier
 * stays on its layer.
 */
function mfReorderSaasLayer(args) {
  
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  return mfWithUndo("Reorder SaaS Layer", function (comp) {
    var f = mfSaasNeed(comp, args.instanceId), step = Number(args.delta) < 0 ? -1 : 1, other, tmp;
    other = f.list[f.pos + step];
    if (!other) { return { reordered: false }; }
    if (other.layer === f.layer) {
      tmp = f.items[f.at];
      f.items[f.at] = f.items[other.at];
      f.items[other.at] = tmp;
      mfSaasWrite(f.layer, f.items);
      return { reordered: true };
    }
    if (f.item.mode !== "component") { throw new Error("A modifier stays on \"" + f.layer.name + "\"; move that layer in the Timeline instead"); }
    if (step < 0) { f.layer.moveAfter(other.layer); } else { f.layer.moveBefore(other.layer); }
    return { reordered: true };
  });
}

/* args: { instanceId }. Copies a component layer 0.45 s later, with new record ids. */
function mfDuplicateSaasLayer(args) {
  
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  return mfWithUndo("Duplicate SaaS Layer", function (comp) {
    var f = mfSaasNeed(comp, args.instanceId), dup, items, i, start, delta;
    if (f.item.mode !== "component") {
      throw new Error("A modifier's keyframes would collide on \"" + f.layer.name + "\"; apply the preset to another layer instead");
    }
    dup = f.layer.duplicate();
    dup.name = f.layer.name + " Copy";
    mfSaasOwnSource(dup);
    items = mfSaasRead(dup);
    for (i = 0; i < items.length; i++) { items[i].instanceId = mfSaasNewId(); }
    start = Math.max(0, Math.min(comp.duration - 0.5, f.item.startTime + 0.45));
    delta = start - f.item.startTime;
    mfSaasShift(dup, items, delta);
    mfSaasWrite(dup, items);
    for (i = 0; i < items.length; i++) {
      if (items[i].mode === "component") { return { duplicated: 1, instance: mfSaasPublic(dup, items[i]) }; }
    }
    return { duplicated: 1, instance: null };
  });
}

/*
 * args: { instanceId, settings?, startTime?, tracks?, threeD?, motionBlur?,
 *         build?, fit?, dimensions?, colors?, borderRadius?, borderWidth?,
 *         shadowSoftness?, layerKind?, headline? }  (the panel's apply payload)
 * With tracks: the record's old keyframes are replaced by the new ones, and
 * with a build its contents are brought up to date.
 * Without: a component moves to startTime. Settings are always stored.
 */
function mfUpdateSaasLayer(args) {
  
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  return mfWithUndo("Update SaaS Layer", function (comp) {
    var f = mfSaasUpdate(comp, args);
    mfSaasCamera(comp, args);
    mfSaasDropCamera(comp);
    return { updated: 1, missingFonts: args.missingFonts || [], instance: mfSaasPublic(f.layer, f.item) };
  });
}

function mfSaasUpdate(comp, args) {
  var f = mfSaasNeed(comp, args.instanceId), rec = f.item, items = f.items, layer = f.layer, start, fresh, was, looped;
  if (mfIsArray(args.tracks)) {
    start = args.startTime != null ? Math.max(0, Number(args.startTime) || 0) : rec.startTime;
    args.startTime = start;
    looped = rec.loop === true;
    mfSaasClearWindows(layer, rec, items);
    if (rec.mode === "component" && rec.engineMode !== "import-aep" && args.build) {
      was = layer;
      layer = mfSaasRebuild(comp, layer, rec, args);
      if (layer !== was) {
        /* The new layer carries this record's id, so the panel keeps its selection. */
        fresh = mfSaasRead(layer);
        fresh[0].instanceId = rec.instanceId;
        items = fresh;
        rec = fresh[0];
      }
    }
    if (layer === f.layer) {
      if (mfSaasSource(layer) && layer.startTime !== start) { layer.startTime = start; }
      rec.windows = mfSaasApplyTracks(layer, args);
      rec.x = mfSaasPlay(layer, args, rec.windows, rec);
      if (rec.loop && !looped) { layer.outPoint = comp.duration; }
      fresh = mfSaasRecord(args, rec.mode, rec.engineMode, rec.windows);
      rec.duration = fresh.duration;
      rec.startTime = start;
      if (fresh.role) { rec.role = fresh.role; }
      if (args.build) { rec.fit = fresh.fit; if (fresh.mid != null) { rec.mid = fresh.mid; } mfSaasMarkers(layer, args); }
      else if (rec.mode === "component" && rec.engineMode !== "import-aep") { mfSaasStyle(layer, args); }
      if (rec.mode === "component") { mfSaasSwitches(comp, layer, args, rec.settings); }
    }
  } else if (args.startTime != null && rec.mode === "component") {
    mfSaasShift(layer, [rec], Math.max(0, Number(args.startTime) || 0) - rec.startTime);
  }
  if (args.settings && typeof args.settings === "object") {
    rec.settings = args.settings;
    if (!mfIsArray(args.tracks) && Number(args.settings.duration) > 0) { rec.duration = Number(args.settings.duration); }
  }
  mfSaasWrite(layer, items);
  return { layer: layer, item: rec };
}

/* Seconds a scene stays before the next one: its length, the hold time from its settings and the gap. */
function mfSaasTurn(item, gap) {
  var hold = Number(item.settings && item.settings.holdTime);
  if (item.fit == null) { return Math.max(0.4, item.duration * 0.65) + gap; }
  return item.duration + (hold >= 0 ? hold : 0.6) + gap;
}

/*
 * Which cut each transition covers (cut n leads into scene n): the one it sits
 * on already, otherwise the one at its place in the list, otherwise a free one.
 * What is left over plays after the last scene.
 */
function mfSaasCuts(scenes, over) {
  var taken = [], n = scenes.length - 1, i, j, t, at;
  for (i = 0; i < over.length; i++) {
    t = over[i];
    t.cut = 0;
    at = t.item.startTime + (t.item.mid || 0);
    for (j = 1; j <= n && !t.cut; j++) { if (Math.abs(scenes[j].item.startTime - at) < 0.05) { t.cut = j; taken[j] = t; } }
  }
  for (i = 0; i < over.length; i++) {
    t = over[i];
    for (j = 0; j < n && !t.cut; j++) {
      at = (Math.max(1, Math.min(n, t.before)) - 1 + j) % n + 1;
      if (!taken[at]) { t.cut = at; taken[at] = t; }
    }
  }
  return taken;
}

function mfSaasMoveTo(e, t) {
  mfSaasShift(e.layer, [e.item], Math.max(0, t) - e.item.startTime);
  mfSaasWrite(e.layer, e.items);
}

/*
 * args: { gap }. Plays the component layers one after another, in list order,
 * and lengthens the comp if they run past its end:
 *   scenes       in turn; each one leaves where the next begins
 *   transitions  over the cuts between them, above both scenes
 *   backgrounds  behind the whole run
 * Modifiers stay where they are, because they belong to the layer they animate.
 */
function mfAutoSequenceSaas(args) {
  
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  return mfWithUndo("Auto-sequence SaaS Layers", function (comp) {
    var all = mfSaasAll(comp), gap = Math.max(0.05, Number(args.gap) || 0.35), cursor = 0;
    var own = [], scenes = [], over = [], back = [], skipped = [], taken, i, e, tail, top;
    for (i = 0; i < all.length; i++) {
      e = all[i];
      if (e.item.mode !== "component") { skipped.push({ name: e.item.presetName, reason: "modifier stays on its layer" }); continue; }
      if (e.layer.locked) { skipped.push({ name: e.layer.name, reason: "layer is locked" }); continue; }
      own.push(e);
      if (e.item.role === "background") { back.push(e); }
      else if (e.item.role === "transition") { e.before = scenes.length; over.push(e); }
      else { scenes.push(e); }
    }
    /* Without two scenes there is no cut to cover: everything takes its turn. */
    if (scenes.length < 2 && over.length) {
      scenes = [];
      for (i = 0; i < own.length; i++) { if (own[i].item.role !== "background") { scenes.push(own[i]); } }
      over = [];
    }
    if (!scenes.length) { scenes = back; back = []; }
    taken = mfSaasCuts(scenes, over);

    for (i = 0; i < scenes.length; i++) {
      e = scenes[i];
      mfSaasMoveTo(e, Math.round(cursor * 100) / 100);
      cursor = e.item.startTime + mfSaasTurn(e.item, gap) + (taken[i + 1] ? taken[i + 1].item.mid || 0 : 0);
    }
    for (i = 0; i < over.length; i++) {
      e = over[i];
      if (e.cut) { mfSaasMoveTo(e, scenes[e.cut].item.startTime - (e.item.mid || 0)); }
      else { mfSaasMoveTo(e, cursor); cursor += e.item.duration; }
    }
    if (scenes.length) {
      tail = scenes[scenes.length - 1].item.fit == null ? 1.5 : 0.5;
      if (cursor + tail > comp.duration) { comp.duration = Math.ceil(cursor + tail); }
    }
    top = scenes.length ? scenes[scenes.length - 1].layer : null;
    for (i = 0; i < scenes.length; i++) {
      e = scenes[i];
      if (e.layer.index < top.index) { top = e.layer; }
      if (e.item.fit != null && e.item.role !== "transition") { mfSaasHoldUntil(e.layer, i + 1 < scenes.length ? scenes[i + 1].item.startTime : comp.duration); }
    }
    for (i = 0; i < over.length; i++) { if (over[i].layer.index > top.index) { over[i].layer.moveBefore(top); } }
    for (i = 0; i < back.length; i++) { mfSaasMoveTo(back[i], 0); mfSaasHoldUntil(back[i].layer, comp.duration); }
    return { sequenced: own.length, duration: comp.duration, skipped: skipped };
  });
}

/* Deletes every component layer and every modifier's keyframes; your own layers stay. */
function mfClearSaasLayers(args) {
  
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  return mfWithUndo("Clear SaaS Layers", function (comp) {
    var i, j, layer, items, component, removed = 0, skipped = [], src;
    for (i = comp.numLayers; i >= 1; i--) {
      layer = comp.layer(i);
      items = mfSaasRead(layer);
      if (!items.length) { continue; }
      if (layer.locked) { skipped.push({ name: layer.name, reason: "layer is locked" }); continue; }
      component = false;
      for (j = 0; j < items.length; j++) { if (items[j].mode === "component") { component = true; } }
      if (component) {
        src = mfSaasSource(layer);
        layer.remove();
        mfSaasDropSource(src);
        removed += items.length;
        continue;
      }
      /* Newest first, so the value from before the first one is what stays. */
      while (items.length) { mfSaasUndoModifier(layer, items, items.length - 1); removed++; }
      mfSaasWrite(layer, []);
    }
    mfSaasDropCamera(comp);
    return { cleared: removed > 0, removed: removed, skipped: skipped };
  });
}

/* args: { name?, width?, height?, fps?, duration? }, clamped like the preview. */
function mfUpdateCompSettings(args) {
  
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  return mfWithUndo("Comp Settings", function (comp) {
    if (args.name) { comp.name = String(args.name).substr(0, 60); }
    if (args.width) { comp.width = Math.round(Math.max(320, Math.min(30000, Number(args.width) || 320))); }
    if (args.height) { comp.height = Math.round(Math.max(320, Math.min(30000, Number(args.height) || 320))); }
    if (args.fps) { comp.frameRate = Math.max(12, Math.min(120, Number(args.fps) || 30)); }
    if (args.duration) { comp.duration = Math.max(2, Math.min(120, Number(args.duration) || 10)); }
    return { name: comp.name, width: comp.width, height: comp.height, fps: comp.frameRate, duration: comp.duration };
  });
}

/* args: { time }. Moves the comp's playhead; not an undo step. */
function mfSetCompTime(args) {
  var comp;
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  comp = mfActiveComp();
  if (!comp) { return mfFail("Open a composition first."); }
  try {
    comp.time = Math.max(0, Math.min(comp.duration, Number(args.time) || 0));
    return mfOk({ time: comp.time });
  } catch (e2) {
    return mfFail(mfErr(e2));
  }
}

/*
 * Undo and Redo stay with After Effects (Edit > Undo, Ctrl/Cmd+Z): every
 * MotionForge action is already one undo step there, and scripts cannot
 * press Undo reliably (the menu item's name changes with each action and
 * language). These answer so the panel can say so.
 */
function mfUndo() {
  try { mfAssertHost(); } catch (eHost) { return mfFail(mfErr(eHost)); }
  return mfFail("Use Edit > Undo in After Effects: each MotionForge action is one undo step.");
}

function mfRedo() {
  try { mfAssertHost(); } catch (eHost) { return mfFail(mfErr(eHost)); }
  return mfFail("Use Edit > Redo in After Effects: each MotionForge action is one undo step.");
}

/* ---------- Whole projects ---------- */

/* The layer whose colours every linked template follows. */
function mfSaasControls(comp, args) {
  var ctrl = comp.layers.addNull(), fx = ctrl.property("ADBE Effect Parade"), i, e;
  var list = [["Primary Accent", args.primaryRgb], ["Secondary Accent", args.secondaryRgb], ["Surface Dark", args.surfaceRgb], ["Surface Light", args.surfaceLightRgb]];
  ctrl.name = "CONTROLS";
  ctrl.guideLayer = true;
  for (i = 0; i < list.length && fx.canAddProperty("ADBE Color Control"); i++) {
    e = fx.addProperty("ADBE Color Control");
    e.name = list[i][0];
    if (list[i][1]) { e.property(1).setValue(list[i][1]); }
  }
  return ctrl;
}

/* Film grain over the whole comp, on one layer you can switch off. */
function mfSaasGrain(comp, amount) {
  var ly = comp.layers.addSolid([0.5, 0.5, 0.5], "MF \u00b7 Film Grain", comp.width, comp.height, 1, comp.duration), fx = ly.property("ADBE Effect Parade");
  ly.adjustmentLayer = true;
  if (fx.canAddProperty("ADBE Noise2")) { fx.addProperty("ADBE Noise2").property(1).setValue(Math.min(100, amount)); }
}

/*
 * Makes a comp from a kit: the CONTROLS layer, a backdrop and every item with
 * its contents, in a folder of its own. scripts/gen-project-jsx.js copies this
 * function and all it calls into the project scripts that Export writes.
 * args: { compName, width, height, fps, duration, bgColor, transparentBg?,
 *         primaryRgb ..., reduceProject?, saveAepDialog?, grain? (percent),
 *         markers?: [{ t, duration, comment }],
 *         items: [apply payloads, each with an optional endTime; a modifier
 *                 animates the template made just before it] }
 */
function mfBuildProject(args) {
  var folder, parts = null, comp, ctrl, bg, items = args.items || [], i, j, last = null, made = 0, skipped = [], missing = [], font, known;
  var w = Math.max(320, Math.round(Number(args.width) || 1920)), h = Math.max(320, Math.round(Number(args.height) || 1080));
  var fps = Math.max(12, Math.min(120, Number(args.fps) || 30)), dur = Math.max(2, Math.min(600, Number(args.duration) || 10)), back = args.bgColor || [0.043, 0.047, 0.063];
  if (!AE.app.project) { AE.app.newProject(); }
  AE.app.beginUndoGroup("MotionForge: build " + String(args.compName || "project"));
  try {
    folder = AE.app.project.items.addFolder("MotionForge SaaS Kit");
    comp = AE.app.project.items.addComp(String(args.compName || "MotionForge SaaS Kit"), w, h, 1, dur, fps);
    comp.parentFolder = folder;
    comp.bgColor = back;
    ctrl = mfSaasControls(comp, args);
    bg = comp.layers.addSolid(back, "MF \u00b7 Studio Backdrop", w, h, 1, dur);
    bg.moveToEnd();
    if (args.transparentBg) { bg.guideLayer = true; bg.enabled = false; }
    bg.locked = true;
    for (i = 0; i < items.length; i++) {
      if (items[i].mode === "modifier") {
        if (last) { mfSaasModify(last, items[i]); mfSaasCamera(comp, items[i]); made++; }
        else { skipped.push(String(items[i].presetName)); }
        continue;
      }
      if (items[i].build && !parts) { parts = AE.app.project.items.addFolder(MF_TEMPLATES_FOLDER); parts.parentFolder = folder; }
      last = mfSaasCreateComponent(comp, items[i], parts);
      made++;
      for (j = 0; items[i].missingFonts && j < items[i].missingFonts.length; j++) {
        font = items[i].missingFonts[j];
        known = mfIndexOf(missing, font) >= 0;
        if (!known) { missing.push(font); }
      }
    }
    for (i = 0; args.markers && i < args.markers.length; i++) {
      j = new AE.MarkerValue(String(args.markers[i].comment));
      j.duration = Math.max(0, Number(args.markers[i].duration) || 0);
      comp.markerProperty.setValueAtTime(args.markers[i].t, j);
    }
    if (args.grain > 0) { mfSaasGrain(comp, args.grain); }
    ctrl.moveToBeginning();
    try { comp.openInViewer(); } catch (e1) {}
    if (args.reduceProject) { try { AE.app.project.reduceProject([comp]); } catch (e2) {} }
  } finally {
    AE.app.endUndoGroup();
  }
  if (args.saveAepDialog) { try { AE.app.project.saveWithDialog(); } catch (e3) {} }
  return { built: true, compName: comp.name, width: w, height: h, fps: fps, layers: made, skipped: skipped, missingFonts: missing };
}

function mfBuildAeProject(args) {
  
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  try { return mfOk(mfBuildProject(args)); } catch (eb) { return mfFail(mfErr(eb)); }
}

function mfFindFolder(parentFolder, name) {
  var i, it;
  for (i = 1; i <= AE.app.project.numItems; i++) {
    it = AE.app.project.item(i);
    if (mfIs(it, "FolderItem") && it.name === name && (!parentFolder || it.parentFolder === parentFolder || (it.parentFolder && it.parentFolder.id != null && it.parentFolder.id === parentFolder.id))) {
      return it;
    }
  }
  return null;
}

function mfFindOrCreateFolder(parentFolder, name) {
  var found = mfFindFolder(parentFolder, name), created;
  if (found) { return found; }
  created = AE.app.project.items.addFolder(name);
  if (parentFolder) { created.parentFolder = parentFolder; }
  return created;
}

function mfFindFirstCompInFolder(folder) {
  var i, it;
  for (i = 1; i <= folder.numItems; i++) {
    it = folder.item(i);
    if (mfIs(it, "CompItem")) { return it; }
    if (mfIs(it, "FolderItem")) {
      var nested = mfFindFirstCompInFolder(it);
      if (nested) { return nested; }
    }
  }
  return null;
}

/*
 * Two-Mode Engine: Native .AEP Project Import Mode.
 * Imports modular templates/<category>/<id>.aep cleanly into _SaaS_Kit_Assets/<TemplateName>,
 * avoids duplicate imports when reused, drops the master comp at comp.time with scale-to-fit,
 * and falls back smoothly to procedural component creation if the .aep asset is not on disk.
 */
/* Records an imported .aep precomp layer as a component. */
function mfSaasImported(layer, args) {
  var rec = mfSaasRecord(args, "component", "import-aep");
  rec.windows = [];
  rec.startTime = layer.startTime;
  mfSaasWrite(layer, [rec]);
  return rec;
}

function mfImportSaasAep(args) {
  
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  return mfWithUndo("SaaS Kit Import " + (args.presetName || "Template"), function (comp) {
    var rootAssets = mfFindFolder(null, "_SaaS_Kit_Assets");
    var tplFolderName = String(args.presetName || args.presetId || "Template");
    var existingFolder = rootAssets ? mfFindFolder(rootAssets, tplFolderName) : null;
    var masterComp = existingFolder ? mfFindFirstCompInFolder(existingFolder) : null;
    if (!masterComp && args.aepPath) {
      var aepFile = mfFile(String(args.aepPath));
      if (aepFile.exists) {
        rootAssets = rootAssets || mfFindOrCreateFolder(null, "_SaaS_Kit_Assets");
        var io = new AE.ImportOptions(aepFile);
        if (io.canImportAs(AE.ImportAsType.PROJECT)) { io.importAs = AE.ImportAsType.PROJECT; }
        var imported = AE.app.project.importFile(io);
        if (imported) {
          imported.name = tplFolderName;
          imported.parentFolder = rootAssets;
          if (mfIs(imported, "FolderItem")) {
            masterComp = mfFindFirstCompInFolder(imported);
          } else if (mfIs(imported, "CompItem")) {
            masterComp = imported;
          }
        }
      }
    }
    if (masterComp) {
      var added = comp.layers.add(masterComp);
      added.startTime = (args.startTime != null) ? Math.max(0, Number(args.startTime)) : comp.time;
      var scProp = added.property("ADBE Transform Group").property("ADBE Scale");
      if (scProp && scProp.canSetExpression) {
        scProp.expression = "var sx = (thisComp.width / Math.max(1, source.width)) * 100;\nvar sy = (thisComp.height / Math.max(1, source.height)) * 100;\nvar s = Math.min(sx, sy);\n[s, s];";
      }
      if (args.includeSFX) {
        try {
          var m = new AE.MarkerValue("SFX:" + String(args.sfxKind || "click"));
          added.property("ADBE Marker").setValueAtTime(added.startTime, m);
        } catch (emk) {}
      }
      return {
        mode: "import-aep",
        reused: !!existingFolder,
        applied: 1,
        created: [{ index: added.index, name: added.name }],
        skipped: [],
        instance: mfSaasPublic(added, mfSaasImported(added, args))
      };
    }
    var fallback = mfSaasCreateComponent(comp, args);
    return {
      mode: "procedural-fallback",
      reused: false,
      applied: 1,
      created: [{ index: fallback.index, name: fallback.name }],
      skipped: [],
      missingFonts: args.missingFonts || [],
      instance: mfSaasPublic(fallback, mfSaasRead(fallback)[0])
    };
  });
}

/*
 * args: { primaryRgb ..., updates?: [args of mfUpdateSaasLayer] }
 * One undo step: sets the colours of every CONTROLS layer in the project, and
 * brings the templates of the open comp up to date with the new brand.
 */
function mfApplyBrandKitAll(args) {
  var updated = 0, rebuilt = 0, skipped = [], missing = [], i, j, k, item, layer, fx, ef, comp;
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  if (!AE.app.project) { return mfFail("Open a project first."); }
  AE.app.beginUndoGroup("SaaS Kit: Apply Brand Kit to All");
  try {
    for (i = 1; i <= AE.app.project.numItems; i++) {
      item = AE.app.project.item(i);
      if (!(mfIs(item, "CompItem"))) { continue; }
      for (j = 1; j <= item.numLayers; j++) {
        layer = item.layer(j);
        if (layer.locked) { continue; }
        if (layer.name !== "CONTROLS" && layer.name !== "MF Brand Controls") { continue; }
        fx = layer.property("ADBE Effect Parade");
        if (!fx) { continue; }
        if (args.primaryRgb) {
          ef = fx.property("Primary Accent") || fx.property("Primary Color");
          if (ef) { ef.property(1).setValue(args.primaryRgb); }
        }
        if (args.secondaryRgb) {
          ef = fx.property("Secondary Accent");
          if (ef) { ef.property(1).setValue(args.secondaryRgb); }
        }
        if (args.surfaceRgb) {
          ef = fx.property("Surface Dark") || fx.property("Surface Color");
          if (ef) { ef.property(1).setValue(args.surfaceRgb); }
        }
        if (args.surfaceLightRgb) {
          ef = fx.property("Surface Light");
          if (ef) { ef.property(1).setValue(args.surfaceLightRgb); }
        }
        if (args.textRgb) {
          ef = fx.property("Text Primary") || fx.property("Text Color");
          if (ef) { ef.property(1).setValue(args.textRgb); }
        }
        if (args.mutedRgb) {
          ef = fx.property("Muted Text");
          if (ef) { ef.property(1).setValue(args.mutedRgb); }
        }
        if (args.borderRadius != null) {
          ef = fx.property("Global Corner Radius") || fx.property("Corner Radius");
          if (ef) { ef.property(1).setValue(Number(args.borderRadius)); }
        }
        if (args.themeModeNum != null) {
          ef = fx.property("Theme Mode");
          if (ef) { ef.property(1).setValue(Number(args.themeModeNum)); }
        }
        updated++;
      }
    }
    comp = mfActiveComp();
    for (i = 0; comp && args.updates && i < args.updates.length; i++) {
      k = args.updates[i];
      try { mfSaasUpdate(comp, k); rebuilt++; } catch (eu) { skipped.push({ name: String(k.presetName || k.instanceId), reason: mfErr(eu) }); }
      for (j = 0; k.missingFonts && j < k.missingFonts.length; j++) { if (mfIndexOf(missing, k.missingFonts[j]) < 0) { missing.push(k.missingFonts[j]); } }
    }
    return mfOk({ updated: updated, rebuilt: rebuilt, skipped: skipped, missingFonts: missing });
  } catch (e) {
    return mfFail(mfErr(e));
  } finally {
    AE.app.endUndoGroup();
  }
}

/*
 * Export Selected / Pack as standalone .AEP using reduceProject() + saveWithDialog().
 */
function mfExportSelectedAep(args) {
  var comp;
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  comp = mfActiveComp();
  if (!comp) { return mfFail("Open a composition to export as .AEP."); }
  AE.app.beginUndoGroup("SaaS Kit: Export Standalone .AEP");
  try {
    if (args.reduceProject !== false) {
      AE.app.project.reduceProject([comp]);
    }
    var saved = AE.app.project.saveWithDialog();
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
    /* If the user selected a layer without highlighting a property, default to Position */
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
  args = args || {};
  if (!args || !args.expression) { return mfFail("Expression code is empty."); }
  return mfWithUndo("Apply Expression " + (args.name || ""), function (comp) {
    var targets = mfCollectExprTargets(comp, args.targetProp || "auto");
    if (!targets.length) { throw new Error("Select at least one layer or property first."); }
    var applied = 0, skipped = [], sliders = args.sliders || [], i, j, item, layer, p, why;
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
          why = p.expressionError;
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
  args = args || {};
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

/* ---------- Color Harmony: AE Project Color Analyzer ---------- */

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
  var n = 0, i, prop, mn, val, hex;
  try { n = group.numProperties; } catch (e) { return; }
  for (i = 1; i <= n && out.length < 64; i++) {
    prop = group.property(i);
    if (!prop) { continue; }
    mn = "";
    try { mn = prop.matchName || ""; } catch (e2) {}
    if (mn === "ADBE Vector Fill Color" || mn === "ADBE Vector Stroke Color") {
      try {
        val = prop.value;
        hex = mfAeRgbToHex(val);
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
  try { mfAssertHost(); } catch (eHost) { return mfFail(mfErr(eHost)); }
  try {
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
                    layerName: layer.name + " \u00b7 " + eff.name,
                    weight: layer.name === "CONTROLS" ? 3.0 : 2.0
                  });
                }
              }
            }
          }
        }
      } catch (efx) {}

      try {
        if (layer.source && layer.source.mainSource && (mfIs(layer.source.mainSource, "SolidSource"))) {
          hex = mfAeRgbToHex(layer.source.mainSource.color);
          if (hex) {
            samples.push({
              hex: hex,
              role: "solid",
              source: "solid",
              layerName: layer.name,
              weight: 1.8
            });
          }
        }
      } catch (esol) {}

      try {
        if (mfIs(layer, "TextLayer")) {
          td = layer.property("ADBE Text Properties").property("ADBE Text Document").value;
          if (td && td.applyFill && td.fillColor) {
            hex = mfAeRgbToHex(td.fillColor);
            if (hex) {
              samples.push({
                hex: hex,
                role: "text",
                source: "text-fill",
                layerName: layer.name,
                weight: 1.6
              });
            }
          }
        }
      } catch (etxt) {}

      try {
        if (mfIs(layer, "ShapeLayer")) {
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

/* ---------- Composer: Non-Destructive Marker Rig, Anchor Mover & Layer Shifter ---------- */

function mfComposerUpsertMarker(layer, tag, atTime) {
  try {
    var mk = layer.property("ADBE Marker");
    var i;
    for (i = mk.numKeys; i >= 1; i--) {
      if (mk.keyValue(i).comment === tag) { mk.removeKey(i); }
    }
    mk.setValueAtTime(atTime, new AE.MarkerValue(tag));
  } catch (emk) {}
}

function mfComposerCreateAccent(comp, args) {
  var layer = comp.layers.addShape();
  layer.name = "MF \u00b7 " + String(args.presetName || "Accent");
  layer.inPoint = comp.time;
  var dur = Math.max(0.35, Number(args.settings && args.settings.durationIn) || 0.65);
  layer.outPoint = Math.min(comp.duration, comp.time + Math.max(2.0, dur * 2.5));
  var contents = layer.property("ADBE Root Vectors Group");
  if (contents && contents.canAddProperty("ADBE Vector Group")) {
    var grp = contents.addProperty("ADBE Vector Group");
    grp.name = "Composer Accent";
    var vec = grp.property("ADBE Vectors Group");
    if (args.kind === "camera") {
      layer.adjustmentLayer = true;
      var rect = vec.addProperty("ADBE Vector Shape - Rect");
      rect.property("ADBE Vector Rect Size").setValue([comp.width, comp.height]);
      var fx = layer.property("ADBE Effect Parade");
      if (fx && fx.canAddProperty("ADBE Gaussian Blur 2")) {
        var b = fx.addProperty("ADBE Gaussian Blur 2");
        b.name = "MF Composer Cut Blur";
        b.property(1).setValueAtTime(comp.time, 0);
        b.property(1).setValueAtTime(comp.time + dur * 0.5, Number(args.settings && args.settings.blur) || 28);
        b.property(1).setValueAtTime(comp.time + dur, 0);
      }
    } else {
      var ell = vec.addProperty("ADBE Vector Shape - Ellipse");
      ell.property("ADBE Vector Ellipse Size").setValue([180, 180]);
      var st = vec.addProperty("ADBE Vector Graphic - Stroke");
      st.property("ADBE Vector Stroke Color").setValue([0.369, 0.416, 0.824]);
      st.property("ADBE Vector Stroke Width").setValue(5);
      var xf = layer.property("ADBE Transform Group");
      mfSaasWriteKeys(xf.property("ADBE Scale"), comp.time, comp.time + dur, [20, 20], [115, 115], null, null);
      mfSaasWriteKeys(xf.property("ADBE Opacity"), comp.time + dur * 0.6, comp.time + dur, 100, 0, null, null);
    }
  }
  if (args.settings && args.settings.includeSfx) {
    mfComposerUpsertMarker(layer, "MF SFX: " + String(args.sfx || "whoosh"), comp.time);
  }
  return layer;
}

function mfComposerApply(args) {
  
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  if (!args || !args.presetId) { return mfFail("Missing Composer preset payload."); }
  return mfWithUndo("Composer: " + String(args.presetName || "Preset"), function (comp) {
    if (args.slot === "insert" || args.kind === "accent" || args.kind === "camera") {
      var created = mfComposerCreateAccent(comp, args);
      return { applied: 1, mode: "insert", created: [{ index: created.index, name: created.name }], skipped: [] };
    }
    var layers = comp.selectedLayers;
    if (!layers || !layers.length) { throw new Error("Select at least one layer first."); }
    var applied = 0, skipped = [], i, j, layer, xf, sliders, ex, p, cfg = args.settings || {};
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
    for (i = 0; i < layers.length; i++) {
      layer = layers[i];
      if (layer.locked) { skipped.push({ name: layer.name, reason: "layer is locked" }); continue; }
      try {
        if (args.threeD) { try { layer.threeDLayer = true; } catch (e3) {} }
        if (cfg.motionBlur) { try { layer.motionBlur = true; } catch (emb) {} }
        sliders = args.sliders || [];
        for (j = 0; j < sliders.length; j++) {
          mfEnsureSlider(layer, sliders[j].name, Number(sliders[j].value));
        }
        xf = layer.property("ADBE Transform Group");
        if (args.engineMode === "keyframes" && args.kind === "transition") {
          var dir = args.directionVec || { dx: 0, dy: 1 };
          var dist = Number(cfg.distance) || 0;
          var ox = dir.dx * dist + (Number(cfg.offsetX) || 0);
          var oy = dir.dy * dist + (Number(cfg.offsetY) || 0);
          var oz = Number(cfg.offsetZ) || 0;
          var doIn = args.slot === "in" || args.slot === "both";
          var doOut = args.slot === "out" || args.slot === "both";
          if (ox !== 0 || oy !== 0 || oz !== 0) {
            var posP = xf.property("ADBE Position");
            var baseP = posP.valueAtTime(comp.time, false);
            var offP = [baseP[0] + ox, baseP[1] + oy];
            if (baseP.length > 2) { offP.push(baseP[2] + oz); }
            if (doIn) { mfSaasWriteKeys(posP, layer.inPoint, layer.inPoint + durIn, offP, baseP, null, null); }
            if (doOut) { mfSaasWriteKeys(posP, Math.max(layer.inPoint + 0.1, layer.outPoint - durOut), layer.outPoint, baseP, offP, null, null); }
          }
          var sxVal = cfg.scaleX != null ? Number(cfg.scaleX) : (cfg.scaleFrom != null ? Number(cfg.scaleFrom) : 100);
          var syVal = cfg.scaleY != null ? Number(cfg.scaleY) : sxVal;
          if (sxVal !== 100 || syVal !== 100) {
            var scP = xf.property("ADBE Scale");
            var baseS = scP.valueAtTime(comp.time, false);
            var offS = [baseS[0] * (sxVal / 100), baseS[1] * (syVal / 100)];
            if (baseS.length > 2) { offS.push(baseS[2]); }
            if (doIn) { mfSaasWriteKeys(scP, layer.inPoint, layer.inPoint + durIn, offS, baseS, null, null); }
            if (doOut) { mfSaasWriteKeys(scP, Math.max(layer.inPoint + 0.1, layer.outPoint - durOut), layer.outPoint, baseS, offS, null, null); }
          }
          if (Number(cfg.rotation)) {
            var rzP = xf.property("ADBE Rotate Z");
            var bRz = rzP.valueAtTime(comp.time, false);
            if (doIn) { mfSaasWriteKeys(rzP, layer.inPoint, layer.inPoint + durIn, bRz + Number(cfg.rotation), bRz, null, null); }
            if (doOut) { mfSaasWriteKeys(rzP, Math.max(layer.inPoint + 0.1, layer.outPoint - durOut), layer.outPoint, bRz, bRz + Number(cfg.rotation), null, null); }
          }
          if (layer.threeDLayer && Number(cfg.rotateX)) {
            var rxP = xf.property("ADBE Rotate X");
            var bRx = rxP.valueAtTime(comp.time, false);
            if (doIn) { mfSaasWriteKeys(rxP, layer.inPoint, layer.inPoint + durIn, bRx + Number(cfg.rotateX), bRx, null, null); }
            if (doOut) { mfSaasWriteKeys(rxP, Math.max(layer.inPoint + 0.1, layer.outPoint - durOut), layer.outPoint, bRx, bRx + Number(cfg.rotateX), null, null); }
          }
          if (layer.threeDLayer && Number(cfg.rotateY)) {
            var ryP = xf.property("ADBE Rotate Y");
            var bRy = ryP.valueAtTime(comp.time, false);
            if (doIn) { mfSaasWriteKeys(ryP, layer.inPoint, layer.inPoint + durIn, bRy + Number(cfg.rotateY), bRy, null, null); }
            if (doOut) { mfSaasWriteKeys(ryP, Math.max(layer.inPoint + 0.1, layer.outPoint - durOut), layer.outPoint, bRy, bRy + Number(cfg.rotateY), null, null); }
          }
          if (cfg.opacityFade) {
            var opP = xf.property("ADBE Opacity");
            if (doIn) { mfSaasWriteKeys(opP, layer.inPoint, layer.inPoint + durIn * 0.65, 0, 100, null, null); }
            if (doOut) { mfSaasWriteKeys(opP, Math.max(layer.inPoint + 0.1, layer.outPoint - durOut * 0.65), layer.outPoint, 100, 0, null, null); }
          }
          if (Number(cfg.blur) > 0) {
            var fxK = layer.property("ADBE Effect Parade");
            if (fxK && fxK.canAddProperty("ADBE Gaussian Blur 2")) {
              var blK = fxK.property("MF Composer Blur") || fxK.addProperty("ADBE Gaussian Blur 2");
              blK.name = "MF Composer Blur";
              if (doIn) { mfSaasWriteKeys(blK.property(1), layer.inPoint, layer.inPoint + durIn, Number(cfg.blur), 0, null, null); }
              if (doOut) { mfSaasWriteKeys(blK.property(1), Math.max(layer.inPoint + 0.1, layer.outPoint - durOut), layer.outPoint, 0, Number(cfg.blur), null, null); }
            }
          }
        } else {
          if (args.kind === "transition") {
            if (args.slot === "in" || args.slot === "both") {
              mfComposerUpsertMarker(layer, "MF IN", layer.inPoint + durIn);
            }
            if (args.slot === "out" || args.slot === "both") {
              mfComposerUpsertMarker(layer, "MF OUT", Math.max(layer.inPoint + 0.1, layer.outPoint - durOut));
            }
          }
          ex = args.expressions || {};
          for (j = 0; j < map.length; j++) {
            if (ex[map[j][0]]) {
              p = xf.property(map[j][1]);
              if (p && p.canSetExpression) {
                p.expression = String(ex[map[j][0]]);
                p.expressionEnabled = true;
              }
            }
          }
          if (ex.blur) {
            var fxParade = layer.property("ADBE Effect Parade");
            if (fxParade && fxParade.canAddProperty("ADBE Gaussian Blur 2")) {
              var bl = fxParade.property("MF Composer Blur") || fxParade.addProperty("ADBE Gaussian Blur 2");
              bl.name = "MF Composer Blur";
              bl.property(1).expression = String(ex.blur);
            }
          }
        }
        if (cfg.includeSfx) {
          mfComposerUpsertMarker(layer, "MF SFX: " + String(args.sfx || "whoosh"), layer.inPoint);
        }
        applied++;
      } catch (el) {
        skipped.push({ name: layer.name, reason: mfErr(el) });
      }
    }
    return { applied: applied, mode: args.engineMode || "marker-rig", slot: args.slot || "in", skipped: skipped };
  });
}

function mfComposerRemove() {
  try { mfAssertHost(); } catch (eHost) { return mfFail(mfErr(eHost)); }
  return mfWithUndo("Composer: Remove Rig", function (comp) {
    var layers = comp.selectedLayers;
    if (!layers || !layers.length) { throw new Error("Select at least one layer first."); }
    var removed = 0, i, j, layer, xf, fx, eff, mk, props = ["ADBE Position", "ADBE Scale", "ADBE Rotate Z", "ADBE Rotate X", "ADBE Rotate Y", "ADBE Opacity"];
    for (i = 0; i < layers.length; i++) {
      layer = layers[i];
      if (layer.locked) { continue; }
      xf = layer.property("ADBE Transform Group");
      for (j = 0; j < props.length; j++) {
        try {
          var pr = xf.property(props[j]);
          if (pr && pr.canSetExpression && /MotionForge Composer/.test(pr.expression)) { pr.expression = ""; }
        } catch (ep) {}
      }
      fx = layer.property("ADBE Effect Parade");
      if (fx) {
        for (j = fx.numProperties; j >= 1; j--) {
          eff = fx.property(j);
          if (eff && /^MF (Composer|Effect)/.test(eff.name)) { eff.remove(); }
        }
      }
      try {
        mk = layer.property("ADBE Marker");
        for (j = mk.numKeys; j >= 1; j--) {
          if (/^MF (IN|OUT|SFX)/.test(mk.keyValue(j).comment)) { mk.removeKey(j); }
        }
      } catch (em) {}
      removed++;
    }
    return { removed: removed };
  });
}

function mfMoveAnchorPoint(args) {
  
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  var ax = args && args.ax != null ? Number(args.ax) : 0.5;
  var ay = args && args.ay != null ? Number(args.ay) : 0.5;
  var centerComp = !!(args && args.centerInComp);
  return mfWithUndo("Composer: Move Anchor Point", function (comp) {
    var layers = comp.selectedLayers;
    if (!layers || !layers.length) { throw new Error("Select at least one layer first."); }
    var moved = 0, skipped = [], i, layer, rect, xf, apP, ap, pos, sc, rot, a, newAx, newAy, dax, day, vx, vy;
    for (i = 0; i < layers.length; i++) {
      layer = layers[i];
      if (layer.locked) { skipped.push({ name: layer.name, reason: "layer is locked" }); continue; }
      if (centerComp && layer.parent) { skipped.push({ name: layer.name, reason: "it has a parent, so the comp center is not where it looks" }); continue; }
      try {
        rect = layer.sourceRectAtTime(comp.time, false);
        xf = layer.property("ADBE Transform Group");
        apP = xf.property("ADBE Anchor Point");
        mfLtPosProps(xf);                                   /* throws if Position has an expression */
        if (apP.expression !== "" && apP.expressionEnabled !== false) { throw new Error("its Anchor Point has an expression"); }
        ap = apP.valueAtTime(comp.time, false);
        pos = mfLtPosAt(xf, comp.time);
        sc = xf.property("ADBE Scale").valueAtTime(comp.time, false);
        rot = xf.property("ADBE Rotate Z");
        a = (rot ? rot.valueAtTime(comp.time, false) : 0) * Math.PI / 180;
        newAx = rect.left + rect.width * ax;
        newAy = rect.top + rect.height * ay;
        dax = newAx - ap[0];
        day = newAy - ap[1];
        /* Moving the anchor moves the layer; move Position the same distance, scaled and turned, so nothing jumps. */
        vx = dax * sc[0] / 100;
        vy = day * sc[1] / 100;
        mfLtShiftProp(apP, [dax, day]);
        if (centerComp) {
          mfLtMove(layer, comp.width / 2 - pos[0], comp.height / 2 - pos[1]);
        } else {
          mfLtMove(layer, vx * Math.cos(a) - vy * Math.sin(a), vx * Math.sin(a) + vy * Math.cos(a));
        }
        moved++;
      } catch (e2) {
        skipped.push({ name: layer.name, reason: mfErr(e2) });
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
    var times = (args && args.startTimes) || [];
    var alignPlayhead = !!(args && args.alignPlayhead);
    var base = alignPlayhead ? comp.time : null;
    var shifted = 0, i, layer, targetIn, delta;
    for (i = 0; i < layers.length; i++) {
      layer = layers[i];
      if (layer.locked) { continue; }
      targetIn = (i < times.length) ? Number(times[i]) : comp.time;
      if (base !== null) { targetIn = base + targetIn; }
      delta = targetIn - layer.inPoint;
      layer.startTime = layer.startTime + delta;
      shifted++;
    }
    return { shifted: shifted };
  });
}

/* ---------- Layer Toolkit ----------
 * Align, distribute, sequence, trim, null at center and batch rename for the
 * selected layers. Each call is one undo step. A layer that cannot take part
 * (locked, 3D, parented, a camera, empty) is skipped with the reason shown.
 * Bounds are the layer's visible box in comp pixels at the current time:
 * sourceRectAtTime through anchor point, scale and 2D rotation.
 */

/* The selected layers, in the order you selected them. */
function mfLtSelected(comp) {
  var out = [], i, sel = comp.selectedLayers;
  for (i = 0; i < sel.length; i++) { out.push(sel[i]); }
  if (!out.length) { throw new Error("Select at least one layer first."); }
  return out;
}

/* Position as [x, y], whether its dimensions are separated or not. */
function mfLtPosAt(xf, t) {
  var pos = xf.property("ADBE Position");
  if (pos.dimensionsSeparated) {
    return [xf.property("ADBE Position_0").valueAtTime(t, false), xf.property("ADBE Position_1").valueAtTime(t, false)];
  }
  return pos.valueAtTime(t, false);
}

/* The properties a move writes to; throws when one is driven by an expression. */
function mfLtPosProps(xf) {
  var pos = xf.property("ADBE Position"), list, i;
  list = pos.dimensionsSeparated ? [xf.property("ADBE Position_0"), xf.property("ADBE Position_1")] : [pos];
  for (i = 0; i < list.length; i++) {
    if (list[i].expression !== "" && list[i].expressionEnabled !== false) { throw new Error("its Position has an expression"); }
  }
  return list;
}

/* Why a layer cannot be measured or moved, or "" if it can. */
function mfLtWhyNot(layer) {
  if (layer.locked) { return "layer is locked"; }
  if (mfIs(layer, "CameraLayer") || mfIs(layer, "LightLayer")) { return "cameras and lights have no size"; }
  if (layer.threeDLayer) { return "3D layers are not supported yet"; }
  if (layer.parent) { return "it has a parent; align the parent instead"; }
  return "";
}

/* Visible box of a 2D layer in comp pixels at time t: { l, t, r, b }. */
function mfLtBounds(layer, t) {
  var rect = layer.sourceRectAtTime(t, false), xf = layer.property("ADBE Transform Group");
  if (!rect || (rect.width <= 0 && rect.height <= 0)) { throw new Error("it is empty at the current time"); }
  var ap = xf.property("ADBE Anchor Point").valueAtTime(t, false);
  var pos = mfLtPosAt(xf, t);
  var sc = xf.property("ADBE Scale").valueAtTime(t, false);
  var rot = xf.property("ADBE Rotate Z");
  var deg = rot ? rot.valueAtTime(t, false) : 0;
  var a = deg * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a);
  var xs = [rect.left, rect.left + rect.width], ys = [rect.top, rect.top + rect.height];
  var box = { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity }, i, j, vx, vy, cx, cy;
  for (i = 0; i < 2; i++) {
    for (j = 0; j < 2; j++) {
      vx = (xs[i] - ap[0]) * sc[0] / 100;
      vy = (ys[j] - ap[1]) * sc[1] / 100;
      cx = pos[0] + vx * cs - vy * sn;
      cy = pos[1] + vx * sn + vy * cs;
      if (cx < box.l) { box.l = cx; } if (cx > box.r) { box.r = cx; }
      if (cy < box.t) { box.t = cy; } if (cy > box.b) { box.b = cy; }
    }
  }
  return box;
}

/* Layers that can be measured and moved, with their bounds; the rest go to skipped. */
function mfLtMeasure(comp, layers, skipped) {
  var ok = [], i, why;
  for (i = 0; i < layers.length; i++) {
    why = mfLtWhyNot(layers[i]);
    if (!why) {
      try {
        mfLtPosProps(layers[i].property("ADBE Transform Group"));
        ok.push({ layer: layers[i], box: mfLtBounds(layers[i], comp.time) });
        continue;
      } catch (e) { why = mfErr(e); }
    }
    skipped.push({ name: layers[i].name, reason: why });
  }
  return ok;
}

/* Adds (dx, dy) to Position: every keyframe if it has any, otherwise its value. */
function mfLtMove(layer, dx, dy) {
  if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) { return false; }
  var props = mfLtPosProps(layer.property("ADBE Transform Group")), i, k, p, v, d;
  for (i = 0; i < props.length; i++) {
    p = props[i];
    d = props.length === 2 ? (i === 0 ? dx : dy) : null;
    if (p.numKeys > 0) {
      for (k = 1; k <= p.numKeys; k++) { p.setValueAtKey(k, mfLtShifted(p.keyValue(k), d, dx, dy)); }
    } else {
      v = p.value;
      p.setValue(mfLtShifted(v, d, dx, dy));
    }
  }
  return true;
}

function mfLtShifted(v, d, dx, dy) {
  if (d !== null) { return v + d; }
  return v.length > 2 ? [v[0] + dx, v[1] + dy, v[2]] : [v[0] + dx, v[1] + dy];
}

/* Adds d ([dx, dy]) to a 2D or 3D property: to every keyframe if it has any, otherwise to its value. */
function mfLtShiftProp(p, d) {
  var k, v;
  if (Math.abs(d[0]) < 1e-9 && Math.abs(d[1]) < 1e-9) { return; }
  if (p.numKeys > 0) {
    for (k = 1; k <= p.numKeys; k++) { v = p.keyValue(k); p.setValueAtKey(k, v.length > 2 ? [v[0] + d[0], v[1] + d[1], v[2]] : [v[0] + d[0], v[1] + d[1]]); }
  } else {
    v = p.value;
    p.setValue(v.length > 2 ? [v[0] + d[0], v[1] + d[1], v[2]] : [v[0] + d[0], v[1] + d[1]]);
  }
}

var MF_LT_EDGES = { left: 1, hcenter: 1, right: 1, top: 1, vcenter: 1, bottom: 1 };

/*
 * args: { edge: left|hcenter|right|top|vcenter|bottom, to: selection|comp }.
 * With one usable layer, "selection" aligns to the comp.
 */
function mfLtAlign(args) {
  
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  var edge = String(args.edge || "");
  if (!MF_LT_EDGES[edge]) { return mfFail("Unknown alignment \"" + edge + "\"."); }
  return mfWithUndo("Align Layers", function (comp) {
    var skipped = [], ok = mfLtMeasure(comp, mfLtSelected(comp), skipped), i, b, area, moved = 0, dx, dy;
    if (!ok.length) { throw new Error("None of the selected layers can move: " + skipped[0].reason); }
    var to = args.to === "comp" || ok.length < 2 ? "comp" : "selection";
    if (to === "comp") { area = { l: 0, t: 0, r: comp.width, b: comp.height }; }
    else {
      area = { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity };
      for (i = 0; i < ok.length; i++) {
        b = ok[i].box;
        area.l = Math.min(area.l, b.l); area.t = Math.min(area.t, b.t);
        area.r = Math.max(area.r, b.r); area.b = Math.max(area.b, b.b);
      }
    }
    for (i = 0; i < ok.length; i++) {
      b = ok[i].box; dx = 0; dy = 0;
      if (edge === "left") { dx = area.l - b.l; }
      else if (edge === "right") { dx = area.r - b.r; }
      else if (edge === "hcenter") { dx = (area.l + area.r) / 2 - (b.l + b.r) / 2; }
      else if (edge === "top") { dy = area.t - b.t; }
      else if (edge === "bottom") { dy = area.b - b.b; }
      else { dy = (area.t + area.b) / 2 - (b.t + b.b) / 2; }
      if (mfLtMove(ok[i].layer, dx, dy)) { moved++; }
    }
    return { moved: moved, aligned: ok.length, to: to, skipped: skipped };
  });
}

/*
 * args: { axis: x|y, mode: centers|gaps }. The two outermost layers stay;
 * the ones between get even center spacing, or even gaps between their edges.
 */
function mfLtDistribute(args) {
  
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  var y = args.axis === "y", gaps = args.mode === "gaps";
  return mfWithUndo("Distribute Layers", function (comp) {
    var skipped = [], ok = mfLtMeasure(comp, mfLtSelected(comp), skipped), i, j, tmp, n = ok.length, moved = 0;
    if (n < 3) { throw new Error("Select at least three layers that can move (" + n + " can)."); }
    var lo = function (o) { return y ? o.box.t : o.box.l; };
    var hi = function (o) { return y ? o.box.b : o.box.r; };
    var key = function (o) { return gaps ? lo(o) : (lo(o) + hi(o)) / 2; };
    for (i = 1; i < n; i++) {             /* insertion sort: stable, ES3 */
      tmp = ok[i];
      for (j = i - 1; j >= 0 && key(ok[j]) > key(tmp); j--) { ok[j + 1] = ok[j]; }
      ok[j + 1] = tmp;
    }
    var first = key(ok[0]), step, gap = 0, cursor, d, total = 0;
    if (gaps) {
      for (i = 0; i < n; i++) { total += hi(ok[i]) - lo(ok[i]); }
      var span = 0;
      for (i = 0; i < n; i++) { span = Math.max(span, hi(ok[i])); }
      gap = (span - first - total) / (n - 1);
      cursor = first;
      for (i = 0; i < n; i++) {
        d = cursor - lo(ok[i]);
        if (mfLtMove(ok[i].layer, y ? 0 : d, y ? d : 0)) { moved++; }
        cursor += hi(ok[i]) - lo(ok[i]) + gap;
      }
    } else {
      step = (key(ok[n - 1]) - first) / (n - 1);
      for (i = 1; i < n - 1; i++) {
        d = first + step * i - key(ok[i]);
        if (mfLtMove(ok[i].layer, y ? 0 : d, y ? d : 0)) { moved++; }
      }
    }
    return { moved: moved, distributed: n, gap: gap, skipped: skipped };
  });
}

/*
 * args: { mode: stagger|chain, step (s), overlap (s), order: selection|top|bottom,
 *         from: first|playhead }. Stagger starts each layer step seconds after
 * the one before; chain starts each where the one before ends, minus overlap.
 * Layers move whole: keyframes and trims go with them.
 */
function mfLtSequence(args) {
  
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  var step = Number(args.step), overlap = Number(args.overlap) || 0, chain = args.mode === "chain";
  if (!chain && !isFinite(step)) { return mfFail("Give the stagger step in seconds."); }
  if (!isFinite(overlap)) { overlap = 0; }
  return mfWithUndo("Sequence Layers", function (comp) {
    var all = mfLtSelected(comp), layers = [], skipped = [], i, j, tmp, t, delta, prevOut = 0;
    for (i = 0; i < all.length; i++) {
      if (all[i].locked) { skipped.push({ name: all[i].name, reason: "layer is locked" }); } else { layers.push(all[i]); }
    }
    if (!layers.length) { throw new Error("All the selected layers are locked."); }
    if (args.order === "top" || args.order === "bottom") {
      for (i = 1; i < layers.length; i++) {
        tmp = layers[i];
        for (j = i - 1; j >= 0 && (args.order === "top" ? layers[j].index > tmp.index : layers[j].index < tmp.index); j--) { layers[j + 1] = layers[j]; }
        layers[j + 1] = tmp;
      }
    }
    var start = args.from === "playhead" ? comp.time : layers[0].inPoint;
    for (i = 0; i < layers.length; i++) {
      t = chain ? (i === 0 ? start : prevOut - overlap) : start + step * i;
      delta = t - layers[i].inPoint;
      if (Math.abs(delta) > 1e-9) { layers[i].startTime = layers[i].startTime + delta; }
      prevOut = layers[i].outPoint;
    }
    return { sequenced: layers.length, end: prevOut, skipped: skipped };
  });
}

/* Earliest and latest keyframe time on any property of a layer (markers aside). */
function mfLtKeySpan(group, span) {
  var i, p;
  for (i = 1; i <= group.numProperties; i++) {
    p = group.property(i);
    if (!p || p.matchName === "ADBE Marker") { continue; }
    if (p.propertyType === AE.PropertyType.PROPERTY) {
      if (p.numKeys > 0) {
        span.lo = Math.min(span.lo, p.keyTime(1));
        span.hi = Math.max(span.hi, p.keyTime(p.numKeys));
      }
    } else if (p.numProperties > 0) {
      mfLtKeySpan(p, span);
    }
  }
  return span;
}

/* Sets in and out points in an order After Effects accepts. */
function mfLtSetTrim(layer, tin, tout) {
  if (tin >= layer.outPoint) { layer.outPoint = tout; layer.inPoint = tin; }
  else { layer.inPoint = tin; layer.outPoint = tout; }
}

/*
 * args: { to: keys|workArea|comp, pad (s) }. keys: from the first to the last
 * keyframe on the layer, widened by pad on each side.
 */
function mfLtTrim(args) {
  
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  var to = args.to === "workArea" || args.to === "comp" ? args.to : "keys";
  var pad = Math.max(0, Number(args.pad) || 0);
  return mfWithUndo("Trim Layers", function (comp) {
    var layers = mfLtSelected(comp), skipped = [], trimmed = 0, i, L, span, tin, tout;
    for (i = 0; i < layers.length; i++) {
      L = layers[i];
      if (L.locked) { skipped.push({ name: L.name, reason: "layer is locked" }); continue; }
      if (to === "workArea") { tin = comp.workAreaStart; tout = comp.workAreaStart + comp.workAreaDuration; }
      else if (to === "comp") { tin = 0; tout = comp.duration; }
      else {
        span = mfLtKeySpan(L, { lo: Infinity, hi: -Infinity });
        if (span.lo === Infinity) { skipped.push({ name: L.name, reason: "it has no keyframes" }); continue; }
        if (span.hi - span.lo < comp.frameDuration && pad === 0) { skipped.push({ name: L.name, reason: "all its keyframes are on one frame" }); continue; }
        tin = span.lo - pad; tout = span.hi + pad;
      }
      try { mfLtSetTrim(L, tin, tout); trimmed++; }
      catch (e) { skipped.push({ name: L.name, reason: mfErr(e) }); }
    }
    return { trimmed: trimmed, skipped: skipped };
  });
}

/* "MF Null", or "MF Null 2", ... when that name is taken. */
function mfLtFreeName(comp, base) {
  var taken = {}, i, n = 2, name = base;
  for (i = 1; i <= comp.numLayers; i++) { taken[comp.layer(i).name] = true; }
  while (taken[name]) { name = base + " " + n; n++; }
  return name;
}

/*
 * args: { parent: bool, name? }. Adds a null at the center of the selected
 * layers' bounds, above the top one, spanning their time. With parent, each
 * selected layer without a parent of its own is parented to it (no jump).
 */
function mfLtNullAtCenter(args) {
  
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  return mfWithUndo("Null at Center", function (comp) {
    var layers = mfLtSelected(comp), skipped = [], measured = [], ok, i, L, top = null, tin = Infinity, tout = -Infinity;
    ok = mfLtMeasure(comp, layers, measured);
    var box = { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity };
    for (i = 0; i < ok.length; i++) {
      box.l = Math.min(box.l, ok[i].box.l); box.t = Math.min(box.t, ok[i].box.t);
      box.r = Math.max(box.r, ok[i].box.r); box.b = Math.max(box.b, ok[i].box.b);
    }
    var center = ok.length ? [(box.l + box.r) / 2, (box.t + box.b) / 2] : [comp.width / 2, comp.height / 2];
    for (i = 0; i < layers.length; i++) {
      L = layers[i];
      if (!top || L.index < top.index) { top = L; }
      tin = Math.min(tin, L.inPoint); tout = Math.max(tout, L.outPoint);
    }
    var nul = comp.layers.addNull();
    nul.name = mfLtFreeName(comp, args.name ? String(args.name).substr(0, 60) : "MF Null");
    nul.property("ADBE Transform Group").property("ADBE Position").setValue(center);
    nul.moveBefore(top);
    try { mfLtSetTrim(nul, tin, tout); } catch (et) { /* keep the default length */ }
    var parented = 0;
    if (args.parent) {
      for (i = 0; i < layers.length; i++) {
        L = layers[i];
        if (L.locked) { skipped.push({ name: L.name, reason: "layer is locked" }); continue; }
        if (L.parent) {
          if (mfIndexOf(layers, L.parent) < 0) { skipped.push({ name: L.name, reason: "it already has a parent (" + L.parent.name + ")" }); }
          continue;                      /* parented inside the selection: its parent carries it */
        }
        L.parent = nul;
        parented++;
      }
    }
    return { name: nul.name, index: nul.index, center: center, measured: ok.length, parented: parented, skipped: skipped };
  });
}

/* Replaces every literal occurrence of find (ES3, no regex escaping needed). */
function mfLtReplaceAll(s, find, repl, matchCase) {
  if (!find) { return s; }
  var hay = matchCase ? s : s.toLowerCase(), needle = matchCase ? find : find.toLowerCase(), out = "", from = 0, k;
  for (k = 0; k <= hay.length - needle.length; k++) {
    if (hay.substr(k, needle.length) === needle) {
      out += s.substring(from, k) + repl;
      from = k + needle.length;
      k = from - 1;
    }
  }
  return out + s.substring(from);
}

/* "#" runs become the number, zero-padded to the run's length. */
function mfLtNumber(s, n) {
  return s.replace(/#+/g, function (run) {
    var t = String(n);
    while (t.length < run.length) { t = "0" + t; }
    return t;
  });
}

/* Same rules as MF.layerTools.newName in core/layertools.js (tests keep them equal). */
function mfLtNewName(name, i, a) {
  var s = a.base ? String(a.base) : name;
  s = mfLtReplaceAll(s, a.find ? String(a.find) : "", a.replace ? String(a.replace) : "", !!a.matchCase);
  s = (a.prefix ? String(a.prefix) : "") + s + (a.suffix ? String(a.suffix) : "");
  var start = Number(a.start), stepN = Number(a.step);
  s = mfLtNumber(s, (isFinite(start) ? start : 1) + i * (isFinite(stepN) && a.step !== "" && a.step != null ? stepN : 1));
  s = s.replace(/^\s+|\s+$/g, "");
  return s.length > 255 ? s.substr(0, 255) : s;
}

/*
 * args: { base?, find?, replace?, matchCase?, prefix?, suffix?, start?, step? }.
 * Renames the selected layers top to bottom; "#" in base, prefix or suffix
 * becomes a number (## gives 01, 02, ...).
 */
function mfLtRename(args) {
  
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  return mfWithUndo("Rename Layers", function (comp) {
    var layers = mfLtSelected(comp), i, j, tmp, renamed = 0, skipped = [], names = [], n = 0, name;
    for (i = 1; i < layers.length; i++) {
      tmp = layers[i];
      for (j = i - 1; j >= 0 && layers[j].index > tmp.index; j--) { layers[j + 1] = layers[j]; }
      layers[j + 1] = tmp;
    }
    for (i = 0; i < layers.length; i++) {
      if (layers[i].locked) { skipped.push({ name: layers[i].name, reason: "layer is locked" }); continue; }
      name = mfLtNewName(layers[i].name, n, args);
      n++;
      if (!name) { skipped.push({ name: layers[i].name, reason: "the new name would be empty" }); continue; }
      if (name !== layers[i].name) { layers[i].name = name; renamed++; }
      names.push(name);
    }
    return { renamed: renamed, names: names, skipped: skipped };
  });
}

/* ---------- Self-test ----------
 * Support for the panel's Self-test (Library tab): a scratch comp with three
 * keyframed rectangles, a way to select its layers and properties between
 * steps, and a cleanup that removes only what the test made.
 */

var MF_SELFTEST_TAG = "MF_SELFTEST:";
var MF_SELFTEST_COMP = "MotionForge Self-Test";

/* Highest item id in the project: every item made later has a larger one. */
function mfSelfTestMaxId() {
  var i, max = 0;
  for (i = 1; i <= AE.app.project.numItems; i++) { max = Math.max(max, AE.app.project.item(i).id); }
  return max;
}

/* A shape layer with a filled w x h rectangle, its anchor at the center, keyed from (x, 700) to (x, 400). */
function mfSelfTestRect(comp, name, x, w, h, color) {
  var layer = comp.layers.addShape(), grp, vec, rect, fill, xf;
  layer.name = name;
  grp = layer.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
  vec = grp.property("ADBE Vectors Group");
  rect = vec.addProperty("ADBE Vector Shape - Rect");
  rect.property("ADBE Vector Rect Size").setValue([w, h]);
  fill = vec.addProperty("ADBE Vector Graphic - Fill");
  fill.property("ADBE Vector Fill Color").setValue(color);
  xf = layer.property("ADBE Transform Group");
  xf.property("ADBE Position").setValueAtTime(0, [x, 700]);
  xf.property("ADBE Position").setValueAtTime(1, [x, 400]);
  xf.property("ADBE Scale").setValueAtTime(0, [80, 80]);
  xf.property("ADBE Scale").setValueAtTime(1, [100, 100]);
  return layer;
}

/*
 * Makes the scratch comp "MotionForge Self-Test" (1920 x 1080, 30 fps, 6 s)
 * with Test A, Test B and Test C, opens it and selects the three layers.
 * Its comment records the project's highest item id so cleanup knows what
 * the test made.
 */
function mfSelfTestSetup(args) {
  
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  if (!AE.app.project) { AE.app.newProject(); }
  var startId = mfSelfTestMaxId(), comp, layers = [], i;
  AE.app.beginUndoGroup("MotionForge: Self-Test Setup");
  try {
    comp = AE.app.project.items.addComp(MF_SELFTEST_COMP, 1920, 1080, 1, 6, 30);
    comp.comment = MF_SELFTEST_TAG + startId;
    layers.push(mfSelfTestRect(comp, "Test C", 1400, 220, 60, [0.36, 0.42, 0.82]));
    layers.push(mfSelfTestRect(comp, "Test B", 900, 160, 60, [0.95, 0.66, 0.27]));
    layers.push(mfSelfTestRect(comp, "Test A", 400, 100, 60, [0.3, 0.75, 0.55]));
    try { comp.openInViewer(); } catch (eov) {}
    comp.time = 0;
    for (i = 0; i < layers.length; i++) { layers[i].selected = true; }
  } catch (e2) {
    AE.app.endUndoGroup();
    return mfFail("Self-test setup stopped: " + mfErr(e2));
  }
  AE.app.endUndoGroup();
  return mfOk({ comp: comp.name, layers: comp.numLayers, startId: startId });
}

/*
 * args: { layers: "test" | "all", props: [matchName], keys: bool, time }.
 * Selects the layers whose names start with "Test " (or all layers), then
 * the given Transform properties on them, and with keys every keyframe of
 * those properties. Selection is not an undo step in After Effects.
 */
function mfSelfTestSelect(args) {
  
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  var comp = mfActiveComp();
  if (!comp) { return mfFail("Open a composition first."); }
  try {
    var i, j, k, L, p, picked = 0, props = 0, keys = 0, names = args.props || [];
    if (args.time !== undefined && args.time !== null) { comp.time = Number(args.time) || 0; }
    for (i = 1; i <= comp.numLayers; i++) {
      L = comp.layer(i);
      L.selected = false;
    }
    for (i = 1; i <= comp.numLayers; i++) {
      L = comp.layer(i);
      if (args.layers !== "all" && L.name.substr(0, 5) !== "Test ") { continue; }
      L.selected = true;
      picked++;
      for (j = 0; j < names.length; j++) {
        p = L.property("ADBE Transform Group").property(String(names[j]));
        if (!p) { continue; }
        p.selected = true;
        props++;
        if (args.keys) {
          for (k = 1; k <= p.numKeys; k++) { p.setSelectedAtKey(k, true); keys++; }
        }
      }
    }
    return mfOk({ layers: picked, props: props, keys: keys });
  } catch (e2) {
    return mfFail("Self-test selection stopped: " + mfErr(e2));
  }
}

/* Opacity, position from the middle, scale and rotation at t, from a transform group's four properties. */
function mfSelfTestRow(xf, names, t, cx, cy) {
  var p = xf.property(names[1]).valueAtTime(t, false), s = xf.property(names[2]).valueAtTime(t, false);
  return [xf.property(names[0]).valueAtTime(t, false), p[0] - cx, p[1] - cy, s[0], xf.property(names[3]).valueAtTime(t, false)];
}

/*
 * args: { instanceId, times: [s] }. What a template's layers show at these
 * times, for the self-test to compare with the panel's preview: per time the
 * rows look() in core/saas-parts.js describes. Layers MotionForge did not
 * build are left out.
 */
function mfSelfTestParts(args) {
  var comp, f, src, out = [], i, j, k, ly, root, rows, times;
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  comp = mfActiveComp();
  if (!comp) { return mfFail("Open a composition first."); }
  try {
    f = mfSaasFind(comp, String(args.instanceId || ""));
    src = f ? mfSaasSource(f.layer) : null;
    if (!src) { return mfFail("That template has no contents of its own."); }
    times = args.times || [0];
    for (j = 0; j < times.length; j++) {
      rows = [];
      for (i = 1; i <= src.numLayers; i++) {
        ly = src.layer(i);
        if (!mfPartsTagOf(ly)) { continue; }
        if (mfIs(ly, "TextLayer")) {
          rows.push({
            n: ly.name, v: [mfSelfTestRow(ly.property("ADBE Transform Group"), ["ADBE Opacity", "ADBE Position", "ADBE Scale", "ADBE Rotate Z"], times[j], src.width / 2, src.height / 2)],
            w: String(ly.property("ADBE Text Properties").property("ADBE Text Document").valueAtTime(times[j], false).text)
          });
          continue;
        }
        root = ly.property("ADBE Root Vectors Group");
        rows.push({ n: ly.name, v: [] });
        for (k = 1; root && k <= root.numProperties; k++) {
          rows[rows.length - 1].v.push(mfSelfTestRow(root.property(k).property("ADBE Vector Transform Group"), ["ADBE Vector Group Opacity", "ADBE Vector Position", "ADBE Vector Scale", "ADBE Vector Rotation"], times[j], 0, 0));
        }
      }
      out.push(rows);
    }
    return mfOk({ comp: src.name, looks: out });
  } catch (e2) {
    return mfFail("Reading the template back stopped: " + mfErr(e2));
  }
}

/*
 * Removes the self-test comp and what the test made after it: comps whose
 * names start with "MF" or "MotionForge", template contents, unused footage
 * (solids) and empty folders. Nothing that existed before the test is touched.
 */
function mfSelfTestCleanup(args) {
  
  try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }
  args = args || {};
  if (!AE.app.project) { return mfOk({ removed: 0 }); }
  var i, item, startId = -1, doomed = [], removed = 0, tag;
  for (i = 1; i <= AE.app.project.numItems; i++) {
    item = AE.app.project.item(i);
    tag = (mfIs(item, "CompItem")) ? String(item.comment || "") : "";
    if (item.name === MF_SELFTEST_COMP && tag.substr(0, MF_SELFTEST_TAG.length) === MF_SELFTEST_TAG) {
      startId = Math.max(startId, Number(tag.substr(MF_SELFTEST_TAG.length)) || 0);
    }
  }
  if (startId < 0) { return mfOk({ removed: 0 }); }
  AE.app.beginUndoGroup("MotionForge: Self-Test Cleanup");
  try {
    for (i = AE.app.project.numItems; i >= 1; i--) {
      item = AE.app.project.item(i);
      if (item.id <= startId) { continue; }
      if (mfIs(item, "CompItem")) {
        if (item.name.substr(0, 2) === "MF" || item.name.substr(0, 11) === "MotionForge" || mfStartsWith(String(item.comment || ""), MF_PARTS_TAG)) { doomed.push(item); }
      } else if (!(mfIs(item, "FolderItem"))) {
        if (!item.usedIn || item.usedIn.length === 0) { doomed.push(item); }
      }
    }
    for (i = 0; i < doomed.length; i++) { try { doomed[i].remove(); removed++; } catch (er) {} }
    /* Solids the test comps used are unused only once those comps are gone, and their folder empty only after that. */
    for (i = AE.app.project.numItems; i >= 1; i--) {
      item = AE.app.project.item(i);
      if (item.id > startId && !(mfIs(item, "CompItem")) && !(mfIs(item, "FolderItem")) && item.usedIn && item.usedIn.length === 0) {
        try { item.remove(); removed++; } catch (es) {}
      }
    }
    for (i = AE.app.project.numItems; i >= 1; i--) {
      item = AE.app.project.item(i);
      if (item.id > startId && mfIs(item, "FolderItem") && item.numItems === 0) { try { item.remove(); removed++; } catch (ef) {} }
    }
  } catch (e2) {
    AE.app.endUndoGroup();
    return mfFail("Self-test cleanup stopped: " + mfErr(e2));
  }
  AE.app.endUndoGroup();
  return mfOk({ removed: removed });
}

module.exports = {
  mfPing: mfPing,
  mfGetSelection: mfGetSelection,
  mfApplySpring: mfApplySpring,
  mfRemoveSpring: mfRemoveSpring,
  mfBakeSpring: mfBakeSpring,
  mfApplyEase: mfApplyEase,
  mfApplySaasPreset: mfApplySaasPreset,
  mfRemoveSaasLayer: mfRemoveSaasLayer,
  mfToggleSaasLayer: mfToggleSaasLayer,
  mfReorderSaasLayer: mfReorderSaasLayer,
  mfDuplicateSaasLayer: mfDuplicateSaasLayer,
  mfUpdateSaasLayer: mfUpdateSaasLayer,
  mfAutoSequenceSaas: mfAutoSequenceSaas,
  mfClearSaasLayers: mfClearSaasLayers,
  mfUpdateCompSettings: mfUpdateCompSettings,
  mfSetCompTime: mfSetCompTime,
  mfUndo: mfUndo,
  mfRedo: mfRedo,
  mfBuildAeProject: mfBuildAeProject,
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
  mfLtAlign: mfLtAlign,
  mfLtDistribute: mfLtDistribute,
  mfLtSequence: mfLtSequence,
  mfLtTrim: mfLtTrim,
  mfLtNullAtCenter: mfLtNullAtCenter,
  mfLtRename: mfLtRename,
  mfSelfTestSetup: mfSelfTestSetup,
  mfSelfTestSelect: mfSelfTestSelect,
  mfSelfTestParts: mfSelfTestParts,
  mfSelfTestCleanup: mfSelfTestCleanup,
  _VERSION: MF_HOST_VERSION
};
