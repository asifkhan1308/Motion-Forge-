/*
 * A strict stand-in for the After Effects scripting DOM.
 *
 * test/host.test.js has a forgiving mock for the panel's older calls. This one
 * is for code that builds whole projects (template contents, exported .jsx):
 * it only knows the match names Adobe documents, refuses values of the wrong
 * size or out of range, refuses eases of the wrong length, and, like After
 * Effects, kills references to the other properties of an indexed group when
 * one is added or removed. It also reads keyframes and expressions back, so a
 * test can compare what After Effects would show with what the panel shows.
 *
 * Runs in Node and in a page (window.AESim).
 */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) { module.exports = factory(); }
  else { root.AESim = factory(); }
})(typeof window !== "undefined" ? window : this, function () {
  "use strict";

  const VT = {
    NO_VALUE: 6412, ThreeD_SPATIAL: 6413, ThreeD: 6414, TwoD_SPATIAL: 6415, TwoD: 6416, OneD: 6417, COLOR: 6418,
    CUSTOM_VALUE: 6419, MARKER: 6420, LAYER_INDEX: 6421, MASK_INDEX: 6422, SHAPE: 6423, TEXT_DOCUMENT: 6424
  };
  const PT = { PROPERTY: 6212, INDEXED_GROUP: 6213, NAMED_GROUP: 6214 };
  const KIT = { LINEAR: 6612, BEZIER: 6613, HOLD: 6614 };
  const PJ = { LEFT_JUSTIFY: 7413, RIGHT_JUSTIFY: 7414, CENTER_JUSTIFY: 7415 };
  const MM = { NONE: 6812, ADD: 6813, SUBTRACT: 6814, INTERSECT: 6815, LIGHTEN: 6816, DARKEN: 6817, DIFFERENCE: 6818 };

  /* ---------- What After Effects has, by match name ---------- */

  const one = (def, lo, hi) => ({ vt: VT.OneD, def, lo, hi });
  const two = (x, y) => ({ vt: VT.TwoD, def: [x, y] });
  const at2 = () => ({ vt: VT.TwoD_SPATIAL, def: [0, 0] });
  const at3 = () => ({ vt: VT.ThreeD_SPATIAL, def: [0, 0, 0] });
  const three = (x) => ({ vt: VT.ThreeD, def: [x, x, x] });
  const paint = (c) => ({ vt: VT.COLOR, def: c || [1, 0, 0, 1] });
  const path = () => ({ vt: VT.SHAPE, def: null });
  const named = (kids, display) => ({ type: PT.NAMED_GROUP, kids, display });
  const indexed = (add) => ({ type: PT.INDEXED_GROUP, add });

  const VECTORS = ["ADBE Vector Group", "ADBE Vector Shape - Rect", "ADBE Vector Shape - Ellipse", "ADBE Vector Shape - Star", "ADBE Vector Shape - Group",
    "ADBE Vector Graphic - Fill", "ADBE Vector Graphic - Stroke", "ADBE Vector Graphic - G-Fill", "ADBE Vector Graphic - G-Stroke",
    "ADBE Vector Filter - Trim", "ADBE Vector Filter - Repeater", "ADBE Vector Filter - RC", "ADBE Vector Filter - Merge", "ADBE Vector Filter - Offset"];
  const EFFECTS = {
    "ADBE Gaussian Blur 2": { name: "Gaussian Blur", kids: { "ADBE Gaussian Blur 2-0001": one(0, 0, 32767), "ADBE Gaussian Blur 2-0002": one(1, 1, 3), "ADBE Gaussian Blur 2-0003": one(0, 0, 1) } },
    "ADBE Drop Shadow": { name: "Drop Shadow", kids: { "ADBE Drop Shadow-0001": paint([0, 0, 0, 1]), "ADBE Drop Shadow-0002": one(127.5, 0, 255), "ADBE Drop Shadow-0003": one(135), "ADBE Drop Shadow-0004": one(5, 0, 30000), "ADBE Drop Shadow-0005": one(0, 0, 1000), "ADBE Drop Shadow-0006": one(0, 0, 1) } },
    "ADBE Fill": { name: "Fill", kids: { "ADBE Fill-0001": one(0), "ADBE Fill-0007": one(0), "ADBE Fill-0002": Object.assign(paint(), { label: "Color" }), "ADBE Fill-0006": one(0), "ADBE Fill-0003": one(0), "ADBE Fill-0004": one(0), "ADBE Fill-0005": one(1, 0, 1) } },
    "ADBE Slider Control": { name: "Slider Control", kids: { "ADBE Slider Control-0001": Object.assign(one(0), { label: "Slider" }) } },
    "ADBE Color Control": { name: "Color Control", kids: { "ADBE Color Control-0001": Object.assign(paint(), { label: "Color" }) } },
    "ADBE Checkbox Control": { name: "Checkbox Control", kids: { "ADBE Checkbox Control-0001": Object.assign(one(0, 0, 1), { label: "Checkbox" }) } },
    "ADBE Posterize Time": { name: "Posterize Time", kids: { "ADBE Posterize Time-0001": one(24, 0, 99) } },
    "ADBE Noise2": { name: "Noise", kids: { "ADBE Noise2-0001": one(0, 0, 100) } }
  };
  const ANIMATE = {
    "ADBE Text Anchor Point 3D": at3(), "ADBE Text Position 3D": at3(), "ADBE Text Scale 3D": three(100), "ADBE Text Rotation": one(0), "ADBE Text Opacity": one(100, 0, 100),
    "ADBE Text Fill Color": paint(), "ADBE Text Stroke Color": paint(), "ADBE Text Tracking Amount": one(0), "ADBE Text Blur": two(0, 0), "ADBE Text Line Spacing": two(0, 0), "ADBE Text Fill Opacity": one(100, 0, 100)
  };
  const DASHES = {};
  for (let i = 1; i <= 3; i++) { DASHES["ADBE Vector Stroke Dash " + i] = one(10, 0); DASHES["ADBE Vector Stroke Gap " + i] = one(10, 0); }
  DASHES["ADBE Vector Stroke Offset"] = one(0);

  const SPEC = {
    "ADBE Marker": { vt: VT.MARKER, def: null },
    "ADBE Time Remapping": { vt: VT.OneD, def: 0 },
    "ADBE Camera Options Group": named({ "ADBE Camera Zoom": one(2666.67, 1), "ADBE Camera Depth of Field": one(0, 0, 1), "ADBE Camera Focus Distance": one(2666.67, 0), "ADBE Camera Aperture": one(25.3, 0), "ADBE Camera Blur Level": one(100, 0) }),
    "ADBE Transform Group": named({
      "ADBE Anchor Point": at3(), "ADBE Position": at3(), "ADBE Scale": three(100), "ADBE Orientation": at3(),
      "ADBE Rotate X": one(0), "ADBE Rotate Y": one(0), "ADBE Rotate Z": one(0), "ADBE Opacity": one(100, 0, 100)
    }),
    "ADBE Root Vectors Group": indexed(VECTORS),
    "ADBE Vectors Group": indexed(VECTORS),
    "ADBE Vector Group": named({ "ADBE Vector Blend Mode": one(1), "ADBE Vectors Group": null, "ADBE Vector Transform Group": null }, "Group"),
    "ADBE Vector Transform Group": named({
      "ADBE Vector Anchor": at2(), "ADBE Vector Position": at2(), "ADBE Vector Scale": two(100, 100), "ADBE Vector Skew": one(0), "ADBE Vector Skew Axis": one(0),
      "ADBE Vector Rotation": one(0), "ADBE Vector Group Opacity": one(100, 0, 100)
    }),
    "ADBE Vector Shape - Rect": named({ "ADBE Vector Shape Direction": one(1), "ADBE Vector Rect Size": two(100, 100), "ADBE Vector Rect Position": at2(), "ADBE Vector Rect Roundness": one(0, 0) }, "Rectangle Path"),
    "ADBE Vector Shape - Ellipse": named({ "ADBE Vector Shape Direction": one(1), "ADBE Vector Ellipse Size": two(100, 100), "ADBE Vector Ellipse Position": at2() }, "Ellipse Path"),
    "ADBE Vector Shape - Group": named({ "ADBE Vector Shape Direction": one(1), "ADBE Vector Shape": path() }, "Path"),
    "ADBE Vector Graphic - Fill": named({ "ADBE Vector Blend Mode": one(1), "ADBE Vector Composite Order": one(1), "ADBE Vector Fill Rule": one(1, 1, 2), "ADBE Vector Fill Color": paint(), "ADBE Vector Fill Opacity": one(100, 0, 100) }, "Fill"),
    "ADBE Vector Graphic - Stroke": named({
      "ADBE Vector Blend Mode": one(1), "ADBE Vector Composite Order": one(1), "ADBE Vector Stroke Color": paint([1, 1, 1, 1]), "ADBE Vector Stroke Opacity": one(100, 0, 100),
      "ADBE Vector Stroke Width": one(2, 0), "ADBE Vector Stroke Line Cap": one(1, 1, 3), "ADBE Vector Stroke Line Join": one(1, 1, 3), "ADBE Vector Stroke Miter Limit": one(4), "ADBE Vector Stroke Dashes": null
    }, "Stroke"),
    "ADBE Vector Stroke Dashes": { type: PT.NAMED_GROUP, add: Object.keys(DASHES), leaves: DASHES },
    "ADBE Vector Filter - Trim": named({ "ADBE Vector Trim Start": one(0, 0, 100), "ADBE Vector Trim End": one(100, 0, 100), "ADBE Vector Trim Offset": one(0), "ADBE Vector Trim Type": one(1, 1, 2) }, "Trim Paths"),
    "ADBE Vector Filter - Repeater": named({ "ADBE Vector Repeater Copies": one(3, 0), "ADBE Vector Repeater Offset": one(0), "ADBE Vector Repeater Order": one(1), "ADBE Vector Repeater Transform": null }, "Repeater"),
    /* The guide does not list these children; the order is the one the Timeline shows. */
    "ADBE Vector Repeater Transform": named({
      "ADBE Vector Repeater Anchor": at2(), "ADBE Vector Repeater Position": Object.assign(at2(), { def: [100, 0] }), "ADBE Vector Repeater Scale": two(100, 100),
      "ADBE Vector Repeater Rotation": one(0), "ADBE Vector Repeater Opacity 1": one(100, 0, 100), "ADBE Vector Repeater Opacity 2": one(100, 0, 100)
    }),
    "ADBE Mask Parade": indexed(["ADBE Mask Atom"]),
    "ADBE Mask Atom": named({ "ADBE Mask Shape": path(), "ADBE Mask Feather": two(0, 0), "ADBE Mask Opacity": one(100, 0, 100), "ADBE Mask Offset": one(0) }, "Mask"),
    "ADBE Effect Parade": indexed(Object.keys(EFFECTS)),
    "ADBE Text Properties": named({ "ADBE Text Document": { vt: VT.TEXT_DOCUMENT, def: null }, "ADBE Text More Options": null, "ADBE Text Animators": null }),
    "ADBE Text More Options": named({ "ADBE Text Anchor Point Option": one(1, 1, 4), "ADBE Text Anchor Point Align": two(0, 0), "ADBE Text Render Order": one(1), "ADBE Text Character Blend Mode": one(1) }),
    "ADBE Text Animators": indexed(["ADBE Text Animator"]),
    "ADBE Text Animator": named({ "ADBE Text Selectors": null, "ADBE Text Animator Properties": null }, "Animator"),
    "ADBE Text Selectors": indexed(["ADBE Text Selector", "ADBE Text Wiggly Selector", "ADBE Text Expressible Selector"]),
    "ADBE Text Selector": named({
      "ADBE Text Percent Start": one(0, 0, 100), "ADBE Text Percent End": one(100, 0, 100), "ADBE Text Percent Offset": one(0, -100, 100),
      "ADBE Text Index Start": one(0), "ADBE Text Index End": one(0), "ADBE Text Index Offset": one(0), "ADBE Text Range Advanced": null
    }, "Range Selector"),
    "ADBE Text Range Advanced": named({
      "ADBE Text Range Units": one(1, 1, 2), "ADBE Text Range Type2": one(1, 1, 4), "ADBE Text Selector Mode": one(1, 1, 6), "ADBE Text Selector Max Amount": one(100, -100, 100),
      "ADBE Text Range Shape": one(1, 1, 6), "ADBE Text Selector Smoothness": one(100, 0, 100), "ADBE Text Levels Max Ease": one(0, -100, 100), "ADBE Text Levels Min Ease": one(0, -100, 100),
      "ADBE Text Randomize Order": one(0, 0, 1), "ADBE Text Random Seed": one(0)
    }),
    "ADBE Text Animator Properties": { type: PT.NAMED_GROUP, add: Object.keys(ANIMATE), leaves: ANIMATE }
  };
  Object.keys(EFFECTS).forEach((k) => { SPEC[k] = named(EFFECTS[k].kids, EFFECTS[k].name); });

  /* ---------- Errors for what the guide does not allow ---------- */

  function guard(target, what) {
    return new Proxy(target, {
      get(t, k) {
        if (typeof k === "symbol" || k in t) { return Reflect.get(t, k); }
        if (k === "toJSON" || k === "then" || k === "inspect") { return undefined; }
        throw new Error(what + " has no \"" + String(k) + "\"");
      },
      set(t, k, v) {
        if (!(k in t)) { throw new Error("Unable to set \"" + String(k) + "\" on " + what); }
        return Reflect.set(t, k, v);
      }
    });
  }
  const isNum = (v) => typeof v === "number" && isFinite(v);

  function KeyframeEase(speed, influence) {
    if (!isNum(speed)) { throw new Error("KeyframeEase speed " + speed); }
    if (!isNum(influence) || influence < 0.1 || influence > 100) { throw new Error("KeyframeEase influence " + influence + " is out of range 0.1 to 100"); }
    this.speed = speed; this.influence = influence;
  }
  function Shape() { this.vertices = []; this.inTangents = []; this.outTangents = []; this.closed = true; }
  function MarkerValue(comment) { this.comment = String(comment); this.chapter = ""; this.url = ""; this.duration = 0; this.label = 0; this.protectedRegion = false; }

  const DOC = ["text", "font", "fontSize", "fillColor", "applyFill", "strokeColor", "applyStroke", "strokeWidth", "tracking", "leading", "autoLeading", "justification", "allCaps", "baselineShift"];
  function textDocument(from) {
    const d = {};
    DOC.forEach((k) => { d[k] = from[k]; });
    const td = {
      resetCharStyle() { Object.assign(d, { font: "ArialMT", fontSize: 36, fillColor: [1, 1, 1], applyFill: true, applyStroke: false, strokeColor: [0, 0, 0], strokeWidth: 1, tracking: 0, leading: 43.2, autoLeading: true, allCaps: false, baselineShift: 0 }); },
      resetParagraphStyle() { d.justification = PJ.LEFT_JUSTIFY; }
    };
    const rule = {
      text: (v) => String(v), font: (v) => String(v),
      fontSize: (v) => { if (!isNum(v) || v < 0.1 || v > 1296) { throw new Error("fontSize " + v + " is out of range 0.1 to 1296"); } return v; },
      fillColor: (v) => { if (!v || v.length !== 3 || !Array.from(v).every((n) => isNum(n) && n >= 0 && n <= 1)) { throw new Error("fillColor needs three values from 0 to 1"); } d.applyFill = true; return Array.from(v); },
      justification: (v) => { if (!Object.values(PJ).includes(v)) { throw new Error("justification " + v); } return v; },
      tracking: (v) => { if (!isNum(v)) { throw new Error("tracking " + v); } return v; },
      leading: (v) => { if (!isNum(v) || v < 0) { throw new Error("leading " + v); } d.autoLeading = false; return v; }
    };
    DOC.forEach((k) => Object.defineProperty(td, k, { get: () => (Array.isArray(d[k]) ? d[k].slice() : d[k]), set: (v) => { d[k] = rule[k] ? rule[k](v) : v; }, enumerable: true }));
    td._doc = d;
    return guard(td, "TextDocument");
  }

  function checkValue(node, v) {
    const s = node.spec, who = node.match;
    if (s.vt === VT.OneD) {
      if (!isNum(v)) { throw new Error(who + ": " + v + " is not a number"); }
      if ((s.lo != null && v < s.lo - 1e-9) || (s.hi != null && v > s.hi + 1e-9)) { throw new Error(who + ": value " + v + " out of range " + s.lo + " to " + s.hi); }
      return v;
    }
    if (s.vt === VT.SHAPE) {
      if (!(v instanceof Shape)) { throw new Error(who + " needs a Shape"); }
      const n = v.vertices.length;
      if (!n) { throw new Error(who + ": a Shape without vertices"); }
      /* Arrays of the script are copied into ours: ExtendScript's have no map or every. */
      const [vs, ins, outs] = [v.vertices, v.inTangents, v.outTangents].map((l) => Array.from(l, (p) => Array.from(p)));
      [vs, ins, outs].forEach((l, i) => {
        if (i && !l.length) { return; }
        if (l.length !== n || !l.every((p) => p.length === 2 && p.every(isNum))) { throw new Error(who + ": vertices and tangents do not match"); }
      });
      const c = new Shape(), none = () => vs.map(() => [0, 0]);
      c.vertices = vs; c.closed = !!v.closed;
      c.inTangents = ins.length ? ins : none();
      c.outTangents = outs.length ? outs : none();
      return c;
    }
    if (s.vt === VT.MARKER) { if (!(v instanceof MarkerValue)) { throw new Error("A marker needs a MarkerValue"); } return v; }
    if (s.vt === VT.TEXT_DOCUMENT) {
      if (typeof v === "string") { return textDocument(Object.assign({}, node.value._doc, { text: v })); }
      if (!v || !v._doc) { throw new Error("Source Text needs a TextDocument"); }
      return textDocument(v._doc);
    }
    const sizes = s.vt === VT.COLOR ? [3, 4] : (s.vt === VT.TwoD || s.vt === VT.TwoD_SPATIAL ? [2] : [2, 3]);
    if (!v || typeof v !== "object" || !sizes.includes(v.length) || !Array.prototype.every.call(v, isNum)) { throw new Error(who + ": " + JSON.stringify(v) + " is not a value of " + sizes.join(" or ") + " numbers"); }
    if (s.vt === VT.COLOR && !Array.prototype.every.call(v, (n) => n >= 0 && n <= 1)) { throw new Error(who + ": colour " + JSON.stringify(v) + " is outside 0 to 1"); }
    const out = Array.prototype.slice.call(v);
    if (s.vt === VT.COLOR && out.length === 3) { out.push(1); }
    if ((s.vt === VT.ThreeD || s.vt === VT.ThreeD_SPATIAL) && out.length === 2) { out.push(s.vt === VT.ThreeD ? 100 : 0); }
    return out;
  }

  /* ---------- The property tree ---------- */

  let calls = 0;

  function makeNode(match, spec, parent, layer) {
    const n = { match, spec, parent, layer, epoch: 0, name: null, kids: [], alive: true };
    if (spec.vt) {
      n.value = spec.vt === VT.TEXT_DOCUMENT ? textDocument({ text: "", font: "ArialMT", fontSize: 72, fillColor: [1, 0, 0], applyFill: true, applyStroke: true, strokeColor: [0, 1, 0], strokeWidth: 2, tracking: 50, leading: 90, autoLeading: false, justification: PJ.CENTER_JUSTIFY, allCaps: true, baselineShift: 0 }) : (Array.isArray(spec.def) ? spec.def.slice() : spec.def);
      n.keys = []; n.expression = "";
      return n;
    }
    Object.keys(spec.kids || {}).forEach((k) => {
      const s = spec.kids[k] || SPEC[k];
      if (!s) { throw new Error("The simulator has no spec for " + k); }
      n.kids.push(makeNode(k, s, n, layer));
    });
    if (match === "ADBE Mask Atom") { n.maskMode = MM.ADD; n.inverted = false; }
    return n;
  }

  const easeSize = (vt) => (vt === VT.TwoD ? 2 : (vt === VT.ThreeD ? 3 : 1));
  const spatial = (vt) => vt === VT.TwoD_SPATIAL || vt === VT.ThreeD_SPATIAL;
  const eases = (n) => Array.from({ length: n }, () => new KeyframeEase(0, 100 / 6));

  /* A reference dies with its node, and when a sibling is added to or removed from an indexed group above it. */
  function ref(node) {
    if (!node) { return null; }
    const stamps = [];
    for (let p = node; p; p = p.parent) { stamps.push([p, p.epoch]); }
    const ok = () => {
      calls++;
      if (!node.layer.comp || stamps.some(([p, e]) => !p.alive || p.epoch !== e)) { throw new Error("Object is invalid (" + node.match + ")"); }
      return node;
    };
    const disturb = (group, except) => { group.kids.forEach((k) => { if (k !== except) { k.epoch++; } }); };
    const api = {
      _node: node,
      get matchName() { return ok().match; },
      get name() { return ok().name || (node.spec.label || node.spec.display || node.match); },
      set name(v) {
        ok();
        if (!node.parent || !node.parent.spec.add) { throw new Error("Unable to set \"name\" of " + node.match + ": only members of an indexed group can be renamed"); }
        node.name = String(v);
      },
      get propertyIndex() { ok(); return node.parent ? node.parent.kids.indexOf(node) + 1 : node.layer.tree.indexOf(node) + 1; },
      get propertyDepth() { let d = 1; for (let p = node.parent; p; p = p.parent) { d++; } return d; },
      get parentProperty() { ok(); return node.parent ? ref(node.parent) : node.layer.api; },
      get propertyType() { ok(); return node.spec.vt ? PT.PROPERTY : node.spec.type; },
      get enabled() { return true; }, set enabled(v) { ok(); },
      get selected() { return !!ok().selected; }, set selected(v) { ok().selected = !!v; },
      remove() {
        ok();
        if (!node.parent || !node.parent.spec.add) { throw new Error("Unable to remove " + node.match); }
        node.alive = false;
        node.parent.kids.splice(node.parent.kids.indexOf(node), 1);
        disturb(node.parent, null);
      }
    };
    if (node.spec.vt) { leafApi(api, node, ok); return guard(api, node.match); }
    Object.defineProperties(api, Object.getOwnPropertyDescriptors({
      get numProperties() { return ok().kids.length; },
      property(k) {
        ok();
        if (typeof k === "number") { return ref(node.kids[k - 1]); }
        return ref(node.kids.find((c) => c.name === k || c.match === k || (c.name === null && c.spec.display === k) || c.spec.label === k));
      },
      canAddProperty(mn) { ok(); return !!(node.spec.add && node.spec.add.includes(mn)); },
      addProperty(mn) {
        ok();
        if (!node.spec.add || !node.spec.add.includes(mn)) { throw new Error("Can not add a property with name \"" + mn + "\" to " + node.match); }
        const child = makeNode(mn, (node.spec.leaves || {})[mn] || SPEC[mn], node, node.layer);
        if (node.kids.some((c) => c.match === mn) && node.spec.leaves) { throw new Error(mn + " is already there"); }
        node.kids.push(child);
        disturb(node, child);
        return ref(child);
      }
    }));
    if (node.match === "ADBE Mask Atom") {
      Object.defineProperty(api, "maskMode", { get: () => ok().maskMode, set: (v) => { ok(); if (!Object.values(MM).includes(v)) { throw new Error("maskMode " + v); } node.maskMode = v; } });
      Object.defineProperty(api, "inverted", { get: () => ok().inverted, set: (v) => { ok().inverted = !!v; } });
    }
    return guard(api, node.match);
  }

  function leafApi(api, node, ok) {
    const vt = node.spec.vt, need = easeSize(vt), dims = vt === VT.TwoD_SPATIAL ? 2 : 3;
    const key = (i) => { ok(); const k = node.keys[i - 1]; if (!k) { throw new Error("Key " + i + " of " + node.match + " does not exist"); } return k; };
    const newKey = (t, v) => ({ t, v, inT: KIT.LINEAR, outT: KIT.LINEAR, inE: eases(need), outE: eases(need), ti: Array(dims).fill(0), to: Array(dims).fill(0), auto: true });
    const put = (t, v) => {
      if (!isNum(t) || t < -10800 || t > 10800) { throw new Error("Key time " + t); }
      v = checkValue(node, v);
      const same = node.keys.find((k) => Math.abs(k.t - t) < 1e-4);
      if (same) { same.v = v; return; }
      node.keys.push(newKey(t, v));
      node.keys.sort((a, b) => a.t - b.t);
    };
    Object.defineProperties(api, Object.getOwnPropertyDescriptors({
      numProperties: 0,
      get propertyValueType() { ok(); return vt; },
      get canVaryOverTime() { return true; },
      get canSetExpression() { ok(); return vt !== VT.MARKER; },
      get isSpatial() { return spatial(vt); },
      get isTimeVarying() { return !!(node.keys.length || node.expression); },
      get dimensionsSeparated() { return false; },
      get numKeys() { return ok().keys.length; },
      get selectedKeys() { ok(); return node.keys.map((k, i) => (k.selected ? i + 1 : 0)).filter(Boolean); },
      keySelected(i) { return !!key(i).selected; },
      setSelectedAtKey(i, v) { key(i).selected = !!v; if (v) { node.selected = true; } },
      get value() { ok(); return copy(evaluate(node, node.layer.comp.time)); },
      get expression() { ok(); return node.expression; },
      set expression(v) { ok(); if (vt === VT.MARKER) { throw new Error("Markers take no expression"); } node.expression = String(v); },
      get expressionEnabled() { return !!node.expression; }, set expressionEnabled(v) { ok(); if (!v) { node.expression = ""; } },
      get expressionError() { ok(); if (!node.expression) { return ""; } try { evaluate(node, node.layer.comp.time); return ""; } catch (e) { return e.message; } },
      valueAtTime(t, pre) { ok(); return copy(pre ? keyed(node, t) : evaluate(node, t)); },
      setValue(v) { ok(); if (node.keys.length) { throw new Error("Can not \"setValue\" on a property with keyframes (" + node.match + ")"); } node.value = checkValue(node, v); },
      setValueAtTime(t, v) { ok(); put(t, v); },
      setValuesAtTimes(ts, vs) {
        ok();
        if (ts.length !== vs.length) { throw new Error("setValuesAtTimes: " + ts.length + " times, " + vs.length + " values"); }
        for (let i = 1; i < ts.length; i++) { if (!(ts[i] > ts[i - 1])) { throw new Error("setValuesAtTimes: times are not increasing (" + node.match + ")"); } }
        for (let i = 0; i < ts.length; i++) { put(ts[i], vs[i]); }
      },
      setValueAtKey(i, v) { key(i).v = checkValue(node, v); },
      keyTime(i) { return key(i).t; },
      keyValue(i) { return copy(key(i).v); },
      nearestKeyIndex(t) { ok(); let best = 0; node.keys.forEach((k, i) => { if (Math.abs(k.t - t) < Math.abs(node.keys[best].t - t)) { best = i; } }); return best + 1; },
      removeKey(i) { key(i); const [k] = node.keys.splice(i - 1, 1); if (!node.keys.length) { node.value = k.v; } },
      keyInTemporalEase(i) { return key(i).inE.slice(); },
      keyOutTemporalEase(i) { return key(i).outE.slice(); },
      setTemporalEaseAtKey(i, a, b) {
        const k = key(i);
        [a, b || a].forEach((l) => {
          if (!l || l.length !== need || !Array.prototype.every.call(l, (e) => e instanceof KeyframeEase)) { throw new Error(node.match + " needs " + need + " KeyframeEase per side"); }
          if (spatial(vt) && l[0].speed < 0) { throw new Error(node.match + ": a spatial speed can not be negative"); }
        });
        k.inE = Array.prototype.slice.call(a); k.outE = Array.prototype.slice.call(b || a);
        k.inT = KIT.BEZIER; k.outT = KIT.BEZIER;
      },
      setInterpolationTypeAtKey(i, a, b) {
        const k = key(i);
        b = b == null ? a : b;
        [a, b].forEach((v) => { if (!Object.values(KIT).includes(v)) { throw new Error("Interpolation type " + v); } });
        k.inT = a; k.outT = b;
      },
      keyInInterpolationType(i) { return key(i).inT; },
      keyOutInterpolationType(i) { return key(i).outT; },
      keyRoving() { return false; },
      keyInSpatialTangent(i) { if (!spatial(vt)) { throw new Error(node.match + " has no spatial tangents"); } return key(i).ti.slice(); },
      keyOutSpatialTangent(i) { if (!spatial(vt)) { throw new Error(node.match + " has no spatial tangents"); } return key(i).to.slice(); },
      setSpatialTangentsAtKey(i, a, b) {
        const k = key(i);
        if (!spatial(vt)) { throw new Error(node.match + " has no spatial tangents"); }
        [a, b || a].forEach((l) => { if (!l || l.length !== dims || !Array.prototype.every.call(l, isNum)) { throw new Error(node.match + " needs tangents of " + dims + " values"); } });
        k.ti = Array.from(a); k.to = Array.from(b || a); k.auto = false;
      }
    }));
  }

  function copy(v) { return Array.isArray(v) ? v.slice() : (v && v._doc ? textDocument(v._doc) : v); }

  /* ---------- Reading values back ---------- */

  /* y of the curve through (0,0), (x1,y1), (x2,y2), (1,1) at x, as the Graph Editor draws it. */
  function bezier(x1, y1, x2, y2, x) {
    let lo = 0, hi = 1, m = x;
    const f = (a, b, u) => 3 * (1 - u) * (1 - u) * u * a + 3 * (1 - u) * u * u * b + u * u * u;
    for (let i = 0; i < 50; i++) { m = (lo + hi) / 2; if (f(x1, x2, m) < x) { lo = m; } else { hi = m; } }
    return f(y1, y2, m);
  }

  /* Where the value is at t: per dimension for sizes, along the path for positions, as one progress for paths. */
  function keyed(node, t) {
    const ks = node.keys, vt = node.spec.vt;
    if (!ks.length) { return node.value; }
    if (t <= ks[0].t) { return ks[0].v; }
    if (t >= ks[ks.length - 1].t) { return ks[ks.length - 1].v; }
    let i = 0;
    while (ks[i + 1].t <= t) { i++; }
    const a = ks[i], b = ks[i + 1], dt = b.t - a.t, x = (t - a.t) / dt;
    if (a.outT === KIT.HOLD || vt === VT.TEXT_DOCUMENT || vt === VT.MARKER) { return a.v; }
    const straight = a.outT === KIT.LINEAR && b.inT === KIT.LINEAR;
    const y = (d, eo, ei) => {
      if (straight) { return x; }
      if (Math.abs(d) < 1e-9) { return 0; }
      const xo = eo.influence / 100, xi = 1 - ei.influence / 100;
      return bezier(xo, eo.speed * dt * xo / d, xi, 1 - ei.speed * dt * (1 - xi) / d, x);
    };
    if (vt === VT.OneD) { return a.v + (b.v - a.v) * y(b.v - a.v, a.outE[0], b.inE[0]); }
    if (vt === VT.SHAPE) {
      if (!straight && (a.outE[0].speed || b.inE[0].speed)) { throw new Error("The unit of a path's keyframe speed is not documented: use a curve that starts and ends at rest"); }
      const p = straight ? x : y(1, a.outE[0], b.inE[0]), s = new Shape();
      s.closed = a.v.closed;
      ["vertices", "inTangents", "outTangents"].forEach((k) => { s[k] = a.v[k].map((q, j) => [q[0] + (b.v[k][j][0] - q[0]) * p, q[1] + (b.v[k][j][1] - q[1]) * p]); });
      return s;
    }
    if (spatial(vt) || vt === VT.COLOR) {
      if (spatial(vt) && ks.length > 2 && ks.some((k) => k.auto)) { throw new Error(node.match + ": three keys without spatial tangents make a curved path"); }
      const d = Math.sqrt(a.v.reduce((s, v, j) => s + (b.v[j] - v) * (b.v[j] - v), 0)), p = d ? y(d, a.outE[0], b.inE[0]) : 0;
      return a.v.map((v, j) => v + (b.v[j] - v) * p);
    }
    return a.v.map((v, j) => v + (b.v[j] - v) * y(b.v[j] - v, a.outE[j], b.inE[j]));
  }

  const runner = new Function("scope", "code", "with (scope) { return eval(code); }");
  /* What an expression gets for another property: usable as its value, and with .value. */
  const asProperty = (v) => { const o = typeof v === "number" ? Object(v) : copy(v); if (o && !o._doc) { Object.defineProperty(o, "value", { value: v }); } return o; };

  function evaluate(node, t) {
    const base = keyed(node, t);
    if (!node.expression) { return base; }
    const ks = node.keys, layer = node.layer, comp = layer.comp, isText = node.spec.vt === VT.TEXT_DOCUMENT;
    const layerOf = (c, name) => {
      const L = c && c.list.find((x) => x.name === name);
      if (!L) { throw new Error("Couldn't find layer \"" + name + "\""); }
      return {
        startTime: L.start,
        text: { get sourceText() { const d = evaluate(L.find("ADBE Text Properties", "ADBE Text Document"), t); return new String(d.text); } },
        effect: (fx) => (p) => {
          const e = L.find("ADBE Effect Parade").kids.find((k) => k.name === fx);
          const q = e && e.kids.find((k) => k.spec.label === p || k.match === p);
          if (!q) { throw new Error("No effect " + fx + " / " + p); }
          return asProperty(evaluate(q, t));
        }
      };
    };
    const keyOf = (list, i) => { const k = list[i - 1]; if (!k) { throw new Error("key(" + i + ") does not exist"); } return { index: i, time: k.t, value: k.v && k.v.comment != null ? k.v.comment : copy(k.v), comment: k.v && k.v.comment }; };
    const marks = layer.find("ADBE Marker").keys;
    const speedAt = (u) => { const a = keyed(node, u - 0.001), b = keyed(node, u + 0.001); return Array.isArray(a) ? a.map((v, i) => (b[i] - v) / 0.002) : (b - a) / 0.002; };
    const scope = {
      time: t, value: isText ? base.text : copy(base), Math, parseFloat,
      numKeys: ks.length, key: (i) => keyOf(ks, i), valueAtTime: (u) => copy(keyed(node, u)), velocityAtTime: speedAt,
      nearestKey: (u) => { if (!ks.length) { throw new Error("nearestKey without keys"); } let b = 0; ks.forEach((k, i) => { if (Math.abs(k.t - u) < Math.abs(ks[b].t - u)) { b = i; } }); return keyOf(ks, b + 1); },
      effect: (fx) => (p) => {
        const e = layer.find("ADBE Effect Parade").kids.find((k) => (k.name || k.spec.display) === fx), q = e && (typeof p === "number" ? e.kids[p - 1] : e.kids.find((k) => k.spec.label === p || k.match === p));
        if (!q) { throw new Error("No effect " + fx + " / " + p); }
        return asProperty(evaluate(q, t));
      },
      inPoint: layer.inP, outPoint: layer.outP, startTime: layer.start, index: comp.list.indexOf(layer) + 1,
      thisLayer: { startTime: layer.start, inPoint: layer.inP, outPoint: layer.outP, index: comp.list.indexOf(layer) + 1, marker: { numKeys: marks.length, key: (i) => keyOf(marks, i) } },
      thisComp: { layer: (n) => layerOf(comp, n), width: comp.width, height: comp.height, duration: comp.duration, frameDuration: 1 / comp.fps, numLayers: comp.list.length },
      comp: (n) => ({ layer: (l) => layerOf(comp.project.items.find((i) => i.kind === "comp" && i.name === n), l) }),
      loopOut: (kind) => {
        if (ks.length < 2 || t <= ks[ks.length - 1].t) { return base; }
        const a = ks[0].t, span = ks[ks.length - 1].t - a, m = (t - a) / span, n = Math.floor(m);
        let f = m - n;
        if (kind === "pingpong" && n % 2) { f = 1 - f; } else if (kind !== "pingpong" && kind !== "cycle") { throw new Error("loopOut " + kind); }
        return keyed(node, a + f * span);
      }
    };
    let out = runner(scope, node.expression);
    if (out instanceof Number) { out = Number(out); }
    if (out == null || (typeof out === "number" && !isFinite(out))) { throw new Error("The expression on " + node.match + " returned " + out); }
    if (isText) { if (typeof out !== "string") { throw new Error("A Source Text expression must return text"); } return textDocument(Object.assign({}, base._doc, { text: out })); }
    return out;
  }

  /* ---------- Layers, comps and the project ---------- */

  function CompItem() {} function FolderItem() {} function FootageItem() {} function SolidSource() {} function File(p) { this.fsName = String(p); this.exists = false; }
  function AVLayer() {} function ShapeLayer() {} function TextLayer() {} function CameraLayer() {} function LightLayer() {}
  function ImportOptions() {}

  function create(opts) {
    opts = opts || {};
    const measure = opts.measure || ((s, d) => s.length * d.fontSize * 0.55 + s.length * d.tracking / 1000 * d.fontSize);
    const project = { items: [], undo: 0, undoNames: [] };
    let nextId = 1;

    /* What the rectangles, ellipses and paths of a shape layer cover, moved and scaled by their groups. */
    function shapeBox(L, t) {
      const b = [Infinity, Infinity, -Infinity, -Infinity], read = (n, m) => evaluate(n.kids.find((k) => k.match === m), t);
      const walk = (group, map) => group.kids.forEach((n) => {
        const add = (x, y) => { const q = map(x, y); b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[0]); b[3] = Math.max(b[3], q[1]); };
        const box = (c, z) => { add(c[0] - z[0] / 2, c[1] - z[1] / 2); add(c[0] + z[0] / 2, c[1] + z[1] / 2); };
        if (n.match === "ADBE Vector Group") {
          const x = n.kids.find((k) => k.match === "ADBE Vector Transform Group"), a = read(x, "ADBE Vector Anchor"), p = read(x, "ADBE Vector Position"), z = read(x, "ADBE Vector Scale");
          walk(n.kids.find((k) => k.match === "ADBE Vectors Group"), (u, v) => map((u - a[0]) * z[0] / 100 + p[0], (v - a[1]) * z[1] / 100 + p[1]));
        }
        if (n.match === "ADBE Vector Shape - Rect") { box(read(n, "ADBE Vector Rect Position"), read(n, "ADBE Vector Rect Size")); }
        if (n.match === "ADBE Vector Shape - Ellipse") { box(read(n, "ADBE Vector Ellipse Position"), read(n, "ADBE Vector Ellipse Size")); }
        if (n.match === "ADBE Vector Shape - Group") { const v = read(n, "ADBE Vector Shape"); if (v) { v.vertices.forEach((q) => add(q[0], q[1])); } }
      });
      walk(L.find("ADBE Root Vectors Group"), (x, y) => [x, y]);
      return b[0] === Infinity ? { left: 0, top: 0, width: 0, height: 0 } : { left: b[0], top: b[1], width: b[2] - b[0], height: b[3] - b[1] };
    }

    function makeLayer(comp, kind, Klass, source) {
      const L = { comp, kind, name: "", comment: "", locked: false, enabled: true, start: 0, inP: 0, outP: comp.duration, source: source || null, parent: null, motionBlur: false, threeD: false, guide: false, isNull: false, tree: [], blendingMode: 5212 };
      const add = (m) => { L.tree.push(makeNode(m, SPEC[m], null, L)); return L.tree[L.tree.length - 1]; };
      add("ADBE Marker");
      if (kind === "text") { add("ADBE Text Properties"); }
      if (kind === "shape") { add("ADBE Root Vectors Group"); }
      if (kind === "camera") { add("ADBE Camera Options Group"); } else { add("ADBE Mask Parade"); add("ADBE Effect Parade"); }
      add("ADBE Transform Group");
      L.find = (...ms) => { let list = L.tree, n = null; for (const m of ms) { n = list.find((k) => k.match === m); if (!n) { return null; } list = n.kids; } return n; };
      L.find("ADBE Transform Group", "ADBE Position").value = [comp.width / 2, comp.height / 2, 0];
      if (source) { L.find("ADBE Transform Group", "ADBE Anchor Point").value = [source.width / 2, source.height / 2, 0]; L.outP = Math.min(comp.duration, source.duration == null ? comp.duration : source.duration); }
      const each = (fn) => { const go = (n) => { fn(n); n.kids.forEach(go); }; L.tree.forEach(go); };
      L.each = each;
      const ok = () => { if (!L.comp) { throw new Error("Object is invalid (layer " + L.name + ")"); } return L; };
      const place = (o, after) => {
        const T = o && o._layer;
        if (!T || T.comp !== L.comp) { throw new Error("The other layer is not in this comp"); }
        const list = L.comp.list; list.splice(list.indexOf(L), 1); list.splice(list.indexOf(T) + (after ? 1 : 0), 0, L);
      };
      const api = Object.create(Klass.prototype);
      Object.defineProperties(api, Object.getOwnPropertyDescriptors({
        _layer: L,
        get name() { return ok().name; }, set name(v) { ok().name = String(v); },
        get comment() { return ok().comment; }, set comment(v) { ok().comment = String(v); },
        get index() { return ok().comp.list.indexOf(L) + 1; },
        get locked() { return ok().locked; }, set locked(v) { ok().locked = !!v; },
        get enabled() { return ok().enabled; }, set enabled(v) { ok().enabled = !!v; },
        get motionBlur() { return ok().motionBlur; }, set motionBlur(v) { ok().motionBlur = !!v; },
        get threeDLayer() { return ok().threeD; }, set threeDLayer(v) { ok().threeD = !!v; },
        get guideLayer() { return ok().guide; }, set guideLayer(v) { ok().guide = !!v; },
        get blendingMode() { return L.blendingMode; }, set blendingMode(v) { ok().blendingMode = v; },
        get nullLayer() { return L.isNull; }, get adjustmentLayer() { return false; }, set adjustmentLayer(v) { ok(); },
        get hasVideo() { return true; }, get hasAudio() { return false; },
        get source() { ok(); return L.source ? L.source.api : null; },
        get parent() { ok(); return L.parent ? L.parent.api : null; }, set parent(v) { ok().parent = v ? v._layer : null; },
        get startTime() { return ok().start; },
        set startTime(v) {
          ok();
          if (!isNum(v)) { throw new Error("startTime " + v); }
          const d = v - L.start;
          L.start = v; L.inP += d; L.outP += d;
          each((n) => { if (n.keys) { n.keys.forEach((k) => { k.t += d; }); } });
        },
        get inPoint() { return ok().inP; }, set inPoint(v) { ok(); if (!isNum(v)) { throw new Error("inPoint " + v); } L.inP = L.source && L.source.duration != null && !L.remap ? Math.max(L.start, v) : v; },
        get outPoint() { return ok().outP; }, set outPoint(v) { ok(); if (!isNum(v)) { throw new Error("outPoint " + v); } L.outP = L.source && L.source.duration != null && !L.remap ? Math.min(L.start + L.source.duration, v) : v; },
        get canSetTimeRemapEnabled() { ok(); return !!(L.source && L.source.kind === "comp"); },
        get timeRemapEnabled() { return !!ok().remap; },
        set timeRemapEnabled(v) {
          ok();
          if (!(L.source && L.source.kind === "comp")) { throw new Error("This layer's time can not be remapped"); }
          if (!!v === !!L.remap) { return; }
          if (v) { L.remap = makeNode("ADBE Time Remapping", SPEC["ADBE Time Remapping"], null, L); L.tree.unshift(L.remap); ref(L.remap).setValueAtTime(L.start, 0); ref(L.remap).setValueAtTime(L.start + L.source.duration, L.source.duration); }
          else { L.tree.splice(L.tree.indexOf(L.remap), 1); L.remap = null; L.outP = Math.min(L.outP, L.start + L.source.duration); }
        },
        get selected() { return ok().comp.selected.includes(L); },
        set selected(v) { ok(); L.comp.selected = L.comp.selected.filter((x) => x !== L); if (v) { L.comp.selected.push(L); } else { each((n) => { n.selected = false; (n.keys || []).forEach((k) => { k.selected = false; }); }); } },
        get selectedProperties() { ok(); return picked(L); },
        get containingComp() { return ok().comp.api; },
        get numProperties() { return L.tree.length; },
        get parentProperty() { return null; },
        property(k) { ok(); calls++; return ref(typeof k === "number" ? L.tree[k - 1] : L.tree.find((n) => n.match === k)); },
        remove() { ok(); L.comp.list.splice(L.comp.list.indexOf(L), 1); L.comp.list.forEach((x) => { if (x.parent === L) { x.parent = null; } }); L.comp = null; },
        moveBefore(o) { ok(); place(o, false); }, moveAfter(o) { ok(); place(o, true); },
        moveToBeginning() { ok(); const l = L.comp.list; l.splice(l.indexOf(L), 1); l.unshift(L); },
        moveToEnd() { ok(); const l = L.comp.list; l.splice(l.indexOf(L), 1); l.push(L); },
        duplicate() { ok(); const D = cloneLayer(L, L.comp); L.comp.list.splice(L.comp.list.indexOf(L), 0, D); return D.api; },
        replaceSource(item, fix) { ok(); if (!item || !item._item || typeof fix !== "boolean") { throw new Error("replaceSource(item, fixExpressions)"); } L.source = item._item; },
        sourceRectAtTime(t) {
          ok();
          if (kind === "shape") { return shapeBox(L, t); }
          if (kind !== "text") { return { left: 0, top: 0, width: L.source ? L.source.width : 0, height: L.source ? L.source.height : 0 }; }
          const d = evaluate(L.find("ADBE Text Properties", "ADBE Text Document"), t), lines = d.text.split("\r");
          const w = Math.max.apply(null, lines.map((s) => (s ? measure(s, d) : 0)));
          return { left: d.justification === PJ.CENTER_JUSTIFY ? -w / 2 : (d.justification === PJ.RIGHT_JUSTIFY ? -w : 0), top: -d.fontSize * 0.72, width: w, height: d.fontSize * 0.72 + (lines.length - 1) * d.leading };
        }
      }));
      L.api = guard(api, "Layer \"" + kind + "\"");
      return L;
    }

    const picked = (L) => { const out = []; L.each((n) => { if (n.selected) { out.push(ref(n)); } }); return out; };

    function cloneLayer(L, comp) {
      const D = makeLayer(comp, L.kind, Object.getPrototypeOf(L.api).constructor, L.source);
      ["name", "comment", "locked", "enabled", "start", "inP", "outP", "motionBlur", "threeD", "guide", "isNull", "blendingMode"].forEach((k) => { D[k] = L[k]; });
      const cloneNode = (n, parent) => {
        const c = Object.assign({}, n, { parent, layer: D, epoch: 0, alive: true });
        if (n.spec.vt) { c.value = copy(n.value); c.keys = n.keys.map((k) => Object.assign({}, k, { v: copy(k.v), inE: k.inE.slice(), outE: k.outE.slice(), ti: k.ti.slice(), to: k.to.slice() })); }
        c.kids = n.kids.map((k) => cloneNode(k, c));
        return c;
      };
      D.tree = L.tree.map((n) => cloneNode(n, null));
      D.remap = L.remap ? D.tree[L.tree.indexOf(L.remap)] : null;
      return D;
    }

    function track(item, api) {
      item.id = nextId++; item.parentFolder = null; item.comment = ""; item.project = project;
      const ok = () => { if (item.gone) { throw new Error("Object is invalid (" + item.name + ")"); } return item; };
      Object.defineProperties(api, Object.getOwnPropertyDescriptors({
        _item: item,
        get id() { return item.id; },
        get name() { return ok().name; }, set name(v) { ok().name = String(v); },
        get comment() { return ok().comment; }, set comment(v) { ok().comment = String(v); },
        get parentFolder() { ok(); return item.parentFolder ? item.parentFolder.api : rootFolder; },
        set parentFolder(f) { ok(); if (f !== rootFolder && !(f && f._item && f._item.kind === "folder")) { throw new Error("parentFolder needs a folder"); } item.parentFolder = f === rootFolder ? null : f._item; },
        get selected() { return false; }, set selected(v) { ok(); },
        remove() {
          ok();
          project.items.filter((i) => i.parentFolder === item).forEach((i) => i.api.remove());
          project.items.forEach((i) => { if (i.kind === "comp") { i.list = i.list.filter((L) => { if (L.source === item) { L.comp = null; return false; } return true; }); } });
          project.items.splice(project.items.indexOf(item), 1); item.gone = true;
        }
      }));
      item.api = guard(api, item.kind);
      project.items.push(item);
      return item.api;
    }
    const rootFolder = Object.create(FolderItem.prototype);
    rootFolder.name = "Root"; rootFolder.isRoot = true;

    function addFolder(name) {
      const f = { kind: "folder", name: String(name) }, api = Object.create(FolderItem.prototype);
      const kids = () => project.items.filter((i) => i.parentFolder === f);
      Object.defineProperty(api, "numItems", { get: () => kids().length });
      api.item = (i) => { const k = kids()[i - 1]; return k ? k.api : null; };
      return track(f, api);
    }

    /* Solids and nulls show a footage item, which After Effects puts in a folder called Solids. */
    function addSolidItem(name, width, height, color) {
      const f = project.items.find((i) => i.kind === "folder" && i.name === "Solids") || addFolder("Solids")._item, it = { kind: "solid", name: String(name), width, height, color };
      const api = Object.create(FootageItem.prototype), main = Object.create(SolidSource.prototype);
      main.color = color;
      Object.defineProperties(api, Object.getOwnPropertyDescriptors({ get width() { return it.width; }, get height() { return it.height; }, get duration() { return 0; }, get mainSource() { return main; }, get usedIn() { return usedIn(it); } }));
      track(it, api);
      it.parentFolder = f;
      return it;
    }

    const usedIn = (item) => project.items.filter((i) => i.kind === "comp" && i.list.some((L) => L.source === item)).map((i) => i.api);

    function addComp(name, w, h, pa, dur, fps) {
      const whole = (v, what) => { if (!Number.isInteger(v) || v < 4 || v > 30000) { throw new Error("Comp " + what + " " + v + " is not a whole number from 4 to 30000"); } return v; };
      if (!isNum(dur) || dur <= 0 || dur > 10800) { throw new Error("Comp duration " + dur); }
      if (!isNum(fps) || fps < 1 || fps > 999) { throw new Error("Comp frame rate " + fps); }
      if (!isNum(pa) || pa < 0.01 || pa > 100) { throw new Error("Pixel aspect " + pa); }
      const C = { kind: "comp", name: String(name), width: whole(w, "width"), height: whole(h, "height"), duration: dur, fps, pa, time: 0, list: [], selected: [], motionBlur: false, bg: [0, 0, 0], wa: [0, Infinity] };
      const api = Object.create(CompItem.prototype), put = (L) => { C.list.unshift(L); return L.api; };
      const layers = {
        get length() { return C.list.length; },
        add(item, d) {
          if (!item || !item._item) { throw new Error("layers.add needs a project item"); }
          for (const seen = [item._item]; seen.length;) { const q = seen.pop(); if (q === C) { throw new Error("A comp can not contain itself"); } if (q.list) { q.list.forEach((x) => { if (x.source) { seen.push(x.source); } }); } }
          const L = makeLayer(C, "av", AVLayer, item._item); L.name = item._item.name; return put(L);
        },
        addShape() { const L = makeLayer(C, "shape", ShapeLayer); L.name = "Shape Layer 1"; return put(L); },
        addText(s) { const L = makeLayer(C, "text", TextLayer), n = L.find("ADBE Text Properties", "ADBE Text Document"); L.name = String(s || "Text"); n.value.text = String(s || ""); return put(L); },
        addNull() { const L = makeLayer(C, "av", AVLayer, addSolidItem("Null 1", 100, 100, [1, 1, 1])); L.isNull = true; L.name = "Null 1"; L.find("ADBE Transform Group", "ADBE Anchor Point").value = [0, 0, 0]; return put(L); },
        addSolid(c, n, sw, sh, p, d) { checkValue({ spec: paint(), match: "Solid colour" }, c); const L = makeLayer(C, "solid", AVLayer, addSolidItem(n, whole(sw, "width"), whole(sh, "height"), c.slice())); L.name = String(n); return put(L); },
        addCamera(n, p) { if (!p || p.length !== 2) { throw new Error("addCamera(name, centre)"); } const L = makeLayer(C, "camera", CameraLayer); L.name = String(n); return put(L); }
      };
      Object.defineProperties(api, Object.getOwnPropertyDescriptors({
        layers: guard(layers, "LayerCollection"),
        get width() { return C.width; }, set width(v) { C.width = whole(v, "width"); },
        get height() { return C.height; }, set height(v) { C.height = whole(v, "height"); },
        get duration() { return C.duration; }, set duration(v) { if (!isNum(v) || v <= 0 || v > 10800) { throw new Error("Comp duration " + v); } C.duration = v; },
        get frameRate() { return C.fps; }, set frameRate(v) { C.fps = v; }, get frameDuration() { return 1 / C.fps; },
        get pixelAspect() { return C.pa; }, get time() { return C.time; }, set time(v) { C.time = v; },
        get motionBlur() { return C.motionBlur; }, set motionBlur(v) { C.motionBlur = !!v; },
        get bgColor() { return C.bg; }, set bgColor(v) { if (!v || v.length !== 3) { throw new Error("bgColor needs three values"); } C.bg = v.slice(); },
        get shutterAngle() { return 180; }, set shutterAngle(v) { if (!Number.isInteger(v)) { throw new Error("shutterAngle " + v); } },
        get workAreaStart() { return C.wa[0]; }, set workAreaStart(v) { if (!isNum(v) || v < 0 || v > C.duration) { throw new Error("workAreaStart " + v); } C.wa[0] = v; },
        get workAreaDuration() { return Math.min(C.wa[1], C.duration - C.wa[0]); }, set workAreaDuration(v) { if (!isNum(v) || v <= 0 || v > C.duration) { throw new Error("workAreaDuration " + v); } C.wa[1] = v; },
        get numLayers() { return C.list.length; },
        get selectedLayers() { return C.selected.filter((L) => L.comp === C).map((L) => L.api); },
        get selectedProperties() { return C.selected.reduce((out, L) => (L.comp === C ? out.concat(picked(L)) : out), []); },
        get usedIn() { return usedIn(C); }, get markerProperty() { return ref(C.marks); },
        layer(k) { const L = typeof k === "number" ? C.list[k - 1] : C.list.find((x) => x.name === k); if (!L) { throw new Error("Layer " + k + " does not exist"); } return L.api; },
        openInViewer() { project.active = C; return {}; },
        duplicate() {
          const D = addComp(C.name + " 2", C.width, C.height, C.pa, C.duration, C.fps)._item;
          D.comment = C.comment; D.parentFolder = C.parentFolder; D.motionBlur = C.motionBlur;
          D.list = C.list.map((L) => cloneLayer(L, D));
          return D.api;
        }
      }));
      C.marks = makeNode("ADBE Marker", SPEC["ADBE Marker"], null, { comp: C, name: C.name });
      return track(C, api);
    }

    const app = {
      version: opts.version || "24.0", isUISuppressed: true,
      project: guard({
        items: guard({ addComp, addFolder, get length() { return project.items.length; } }, "ItemCollection"),
        get numItems() { return project.items.length; },
        item(i) { const it = project.items[i - 1]; if (!it) { throw new Error("Item " + i + " does not exist"); } return it.api; },
        get activeItem() { return project.active ? project.active.api : null; },
        get rootFolder() { return rootFolder; },
        get expressionEngine() { return "javascript-1.0"; }, set expressionEngine(v) {},
        reduceProject() { return 0; }, saveWithDialog() { project.saved = true; return true; }
      }, "Project"),
      beginUndoGroup(n) { project.undo++; project.undoNames.push(n); }, endUndoGroup() { project.undo--; if (project.undo < 0) { throw new Error("endUndoGroup without beginUndoGroup"); } },
      newProject() {}, beginSuppressDialogs() {}, endSuppressDialogs() {}
    };
    if (opts.fonts) { app.fonts = { getFontsByPostScriptName: (n) => (opts.fonts.includes(n) ? [{ postScriptName: n, isSubstitute: false }] : []) }; }
    /* A project the user works in: one HD comp, open. */
    if (opts.comp !== false) {
      const c = Object.assign({ name: "Main", width: 1920, height: 1080, duration: 12, frameRate: 30 }, opts.comp);
      project.active = addComp(c.name, c.width, c.height, 1, c.duration, c.frameRate)._item;
    }

    return {
      project, app: guard(app, "Application"),
      get active() { return project.active; },
      comp: (name) => project.items.find((i) => i.kind === "comp" && i.name === name),
      globals: {
        app: guard(app, "Application"), CompItem, FolderItem, FootageItem, AVLayer, TextLayer, ShapeLayer, CameraLayer, LightLayer, SolidSource, ImportOptions, ImportAsType: { PROJECT: 1, COMP: 2, FOOTAGE: 3 }, File,
        KeyframeEase, Shape, MarkerValue, MaskMode: MM, ParagraphJustification: PJ, PropertyType: PT, PropertyValueType: VT, KeyframeInterpolationType: KIT, BlendingMode: { NORMAL: 5212, SCREEN: 5220, ADD: 5216, LIGHTEN: 5221, MULTIPLY: 5215, OVERLAY: 5228 }
      }
    };
  }

  return { create, evaluate, keyed, VT, PT, KIT, PJ, MM, resetCalls: () => { calls = 0; }, calls: () => calls };
});
