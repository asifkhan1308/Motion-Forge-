/*
 * MotionForge host adapter (ExtendScript, After Effects 2022+).
 *
 * The only code that touches the After Effects project. The panel calls
 * these functions through CSInterface.evalScript with one URI-encoded
 * JSON argument. Every function returns a JSON string:
 *   { "ok": true,  "data": { ... } }
 *   { "ok": false, "error": "plain-language reason" }
 * and never throws back into the panel.
 *
 * Rules every write follows:
 *   - one undo group per call, closed in a finally block
 *   - each target is handled in its own try/catch: one bad property is
 *     reported as skipped and the rest still apply
 *   - locked layers are skipped with a reason, never unlocked
 *   - only properties and effects MotionForge created are changed
 *
 * ES3 only: no let/const, arrow functions, Array.prototype.map/forEach/
 * filter/indexOf, JSON, or trailing commas.
 */

var MF_HOST_VERSION = "0.2.1";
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

var MFJSON = (function () {
  function esc(s) {
    return '"' + s.replace(/[\\"\u0000-\u001f\u2028\u2029]/g, function (c) {
      switch (c) {
        case '"': return '\\"';
        case "\\": return "\\\\";
        case "\n": return "\\n";
        case "\r": return "\\r";
        case "\t": return "\\t";
        default:
          var h = c.charCodeAt(0).toString(16);
          return "\\u" + "0000".substr(h.length) + h;
      }
    }) + '"';
  }
  function stringify(v) {
    var i, out, k;
    if (v === null || v === undefined) { return "null"; }
    if (typeof v === "number") { return isFinite(v) ? String(v) : "null"; }
    if (typeof v === "boolean") { return v ? "true" : "false"; }
    if (typeof v === "string") { return esc(v); }
    if (mfIsArray(v)) {
      out = [];
      for (i = 0; i < v.length; i++) { out.push(stringify(v[i])); }
      return "[" + out.join(",") + "]";
    }
    out = [];
    for (k in v) {
      if (v.hasOwnProperty(k) && typeof v[k] !== "function") { out.push(esc(k) + ":" + stringify(v[k])); }
    }
    return "{" + out.join(",") + "}";
  }
  function parse(text) {
    /* Same safety test as json2.js: after removing every JSON token nothing else may remain. */
    var cleaned = String(text)
      .replace(/\\(?:["\\\/bfnrt]|u[0-9a-fA-F]{4})/g, "@")
      .replace(/"[^"\\\n\r]*"|true|false|null|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?/g, "]")
      .replace(/(?:^|:|,)(?:\s*\[)+/g, "");
    if (!/^[\],:{}\s]*$/.test(cleaned)) { throw new Error("The panel sent data the host could not read."); }
    return eval("(" + text + ")");
  }
  return { stringify: stringify, parse: parse };
})();

function mfOk(data) { return MFJSON.stringify({ ok: true, data: data === undefined ? {} : data }); }
function mfFail(msg) { return MFJSON.stringify({ ok: false, error: String(msg) }); }
function mfArgs(encoded) { return encoded ? MFJSON.parse(decodeURIComponent(encoded)) : {}; }
function mfErr(e) { return (e && e.message) ? e.message : String(e); }

/*
 * Runs fn(comp) inside one undo group that is always closed.
 * fn returns the data object for the success envelope.
 */
function mfWithUndo(label, fn) {
  var comp = mfActiveComp(), data;
  if (!comp) { return mfFail("Open a composition first."); }
  app.beginUndoGroup("MotionForge: " + label);
  try {
    data = fn(comp);
  } catch (e) {
    return mfFail(label + " stopped: " + mfErr(e) + ". Use Edit > Undo to revert any partial change.");
  } finally {
    app.endUndoGroup();
  }
  return mfOk(data);
}

/* ---------- Project access ---------- */

function mfActiveComp() {
  var item = app.project ? app.project.activeItem : null;
  return (item && item instanceof CompItem) ? item : null;
}

function mfLayerType(layer) {
  if (layer instanceof TextLayer) { return "text"; }
  if (layer instanceof ShapeLayer) { return "shape"; }
  if (layer instanceof CameraLayer) { return "camera"; }
  if (layer instanceof LightLayer) { return "light"; }
  if (layer.nullLayer) { return "null"; }
  if (layer.adjustmentLayer) { return "adjustment"; }
  if (layer.source instanceof CompItem) { return "precomp"; }
  if (layer.source && layer.source.mainSource instanceof SolidSource) { return "solid"; }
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
  if (!p || p.propertyType !== PropertyType.PROPERTY || !p.canVaryOverTime) { return false; }
  var t = p.propertyValueType;
  return t !== PropertyValueType.NO_VALUE && t !== PropertyValueType.CUSTOM_VALUE &&
    t !== PropertyValueType.MARKER && t !== PropertyValueType.LAYER_INDEX &&
    t !== PropertyValueType.MASK_INDEX && t !== PropertyValueType.SHAPE &&
    t !== PropertyValueType.TEXT_DOCUMENT;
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
      try { return MFJSON.parse(lines[i].substr(MF_SLIDERS_TAG.length)); } catch (e) { return []; }
    }
  }
  return legacyNames || [];
}

function mfInterpName(t) {
  if (t === KeyframeInterpolationType.HOLD) { return "hold"; }
  if (t === KeyframeInterpolationType.LINEAR) { return "linear"; }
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
  return mfOk({ version: MF_HOST_VERSION, appVersion: String(app.version) });
}

/*
 * Selection summary for the panel. To keep polling light, only selected
 * keyframes are listed (capped at MF_MAX_KEYS_REPORTED per property);
 * numKeys gives the full count.
 */
function mfGetSelection() {
  try {
    var comp = mfActiveComp(), i, j, m, layer, props, expanded, p, keys, sel, seen = {}, id;
    if (!comp) { return mfOk({ comp: null, layers: [], props: [] }); }
    var layers = [], out = [];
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
    if (p.propertyType === PropertyType.PROPERTY) {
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
function mfApplySpring(encoded) {
  var args;
  try { args = mfArgs(encoded); } catch (e) { return mfFail(mfErr(e)); }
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
function mfRemoveSpring(encoded) {
  var args;
  try { args = mfArgs(encoded); } catch (e) { return mfFail(mfErr(e)); }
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
function mfBakeSpring(encoded) {
  var args;
  try { args = mfArgs(encoded); } catch (e) { return mfFail(mfErr(e)); }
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
    out.push(new KeyframeEase(sp, Math.max(0.1, Math.min(100, inf))));
  }
  return out;
}

/*
 * args: { targets: [{ layerIndex, path, keys: [{ index, inEase?, outEase? }] }] }
 * Only the sides supplied change: their interpolation becomes Bezier and
 * their ease is written. The other side keeps its type and ease.
 */
function mfApplyEase(encoded) {
  var args;
  try { args = mfArgs(encoded); } catch (e) { return mfFail(mfErr(e)); }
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
          inT = k.inEase ? KeyframeInterpolationType.BEZIER : p.keyInInterpolationType(k.index);
          outT = k.outEase ? KeyframeInterpolationType.BEZIER : p.keyOutInterpolationType(k.index);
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
