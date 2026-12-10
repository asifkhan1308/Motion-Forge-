/*
 * MotionForge core: builds the After Effects spring rig expression.
 *
 * The expression embeds mfSpringBasis and mfSpringChain from spring.js via
 * Function.prototype.toString, so the code After Effects runs is the code
 * the panel previews and the tests check.
 *
 * v2: every rigged property reads its own four Slider Controls, named after
 * the property ("MF Position Stiffness"), so springs on different
 * properties of one layer never interfere. Line 2 of the expression lists
 * those slider names so the host can remove exactly what it created.
 */
(function (root, factory) {
  var browser = typeof window !== "undefined" && window.document;
  var spring = browser ? window.MF.spring
    : (typeof module === "object" && module.exports) ? require("./spring.js") : root.MF.spring;
  var api = factory(spring);
  /* Browser first: with CEP's --mixed-context the page also has Node's `module`. */
  if (browser) { window.MF.rig = api; }
  else if (typeof module === "object" && module.exports) { module.exports = api; }
  else { root.MF.rig = api; }
})(this, function (spring) {
  "use strict";

  var RIG_VERSION = 2;
  var PREFIX = "// MotionForge spring rig";
  var SLIDERS_TAG = "// sliders: ";

  /* v1 rigs (MotionForge 0.1) shared these four sliders per layer. */
  var LEGACY_SLIDERS = ["MF Spring Mass", "MF Spring Stiffness", "MF Spring Damping", "MF Spring Velocity"];

  var PARTS = ["mass", "stiffness", "damping", "velocity"];
  var PART_LABEL = { mass: "Mass", stiffness: "Stiffness", damping: "Damping", velocity: "Speed" };

  /*
   * A short label per target property, unique within its layer:
   * the property name, then its parent group if names repeat
   * (two shape groups' Opacity), then its index path as a last resort.
   *   targets: [{ layerIndex, name, parentName, path }]
   * Returns labels in the same order.
   */
  function labels(targets) {
    function key(t, level) {
      if (level === 0) { return t.name; }
      if (level === 1) { return (t.parentName ? t.parentName + " " : "") + t.name; }
      return t.name + " " + t.path.join(".");
    }
    return targets.map(function (t) {
      var level, clash;
      for (level = 0; level < 2; level++) {
        clash = targets.some(function (o) { return o !== t && o.layerIndex === t.layerIndex && key(o, level) === key(t, level); });
        if (!clash) { return key(t, level); }
      }
      return key(t, 2);
    });
  }

  /* { mass, stiffness, damping, velocity } -> slider effect names for one label. */
  function sliderNames(label) {
    var out = {};
    PARTS.forEach(function (p) { out[p] = "MF " + label + " " + PART_LABEL[p]; });
    return out;
  }

  function q(s) { return JSON.stringify(s); }

  /* names: the object from sliderNames(). */
  function springExpression(names) {
    var list = PARTS.map(function (p) { return names[p]; });
    return [
      PREFIX + " v" + RIG_VERSION,
      SLIDERS_TAG + JSON.stringify(list),
      "// Edit these sliders in Effect Controls. Move or retime keyframes as usual.",
      /* (1) is the Slider value; the name "Slider" is translated in non-English After Effects. */
      "var mfM = Math.max(effect(" + q(names.mass) + ")(1).value, 0.001);",
      "var mfK = Math.max(effect(" + q(names.stiffness) + ")(1).value, 0.001);",
      "var mfC = Math.max(effect(" + q(names.damping) + ")(1).value, 0);",
      "var mfV = effect(" + q(names.velocity) + ")(1).value;",
      "var mfW = Math.sqrt(mfK / mfM);",
      "var mfZ = mfC / (2 * Math.sqrt(mfK * mfM));",
      String(spring.mfSpringBasis),
      String(spring.mfSpringChain),
      "var mfT = [], mfVals = [], mfI;",
      "for (mfI = 1; mfI <= numKeys; mfI++) { mfT.push(key(mfI).time); mfVals.push(key(mfI).value); }",
      "var mfOut = numKeys < 2 ? value : mfSpringChain(mfT, mfVals, mfW, mfZ, mfV, time);",
      "mfOut;"
    ].join("\n");
  }

  function isRig(expr) { return typeof expr === "string" && expr.indexOf(PREFIX) === 0; }

  /* Slider names a rig reads (v2 header), or the shared v1 set. */
  function rigSliders(expr) {
    var lines = String(expr).split("\n"), i;
    for (i = 0; i < Math.min(4, lines.length); i++) {
      if (lines[i].indexOf(SLIDERS_TAG) === 0) {
        try { return JSON.parse(lines[i].slice(SLIDERS_TAG.length)); } catch (e) { return []; }
      }
    }
    return isRig(expr) ? LEGACY_SLIDERS.slice() : [];
  }

  /* Slider values for a perceptual ({duration, bounce, mass?}) or physical spring. */
  function sliderValues(p) {
    var phys = p.stiffness != null ? p : spring.fromPerceptual(p);
    return {
      mass: phys.mass,
      stiffness: phys.stiffness,
      damping: phys.damping,
      velocity: spring.num(p.velocity, 0)
    };
  }

  /*
   * Host payload for mfApplySpring: one entry per property, each with its
   * own expression and named sliders.
   */
  function applyPayload(targets, phys, velocity) {
    var names = labels(targets).map(sliderNames);
    var values = sliderValues({ mass: phys.mass, stiffness: phys.stiffness, damping: phys.damping, velocity: velocity });
    return targets.map(function (t, i) {
      return {
        layerIndex: t.layerIndex,
        path: t.path,
        expression: springExpression(names[i]),
        sliders: PARTS.map(function (p) { return { name: names[i][p], value: values[p] }; })
      };
    });
  }

  return {
    RIG_VERSION: RIG_VERSION,
    LEGACY_SLIDERS: LEGACY_SLIDERS,
    labels: labels,
    sliderNames: sliderNames,
    springExpression: springExpression,
    rigSliders: rigSliders,
    sliderValues: sliderValues,
    applyPayload: applyPayload,
    isRig: isRig
  };
});
