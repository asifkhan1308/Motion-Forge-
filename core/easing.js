/*
 * MotionForge core: cubic Bezier easing and conversion to After Effects
 * temporal ease (speed + influence per keyframe).
 */
(function (root, factory) {
  var api = factory();
  /* Browser first: with CEP's --mixed-context the page also has Node's `module`. */
  if (typeof window !== "undefined" && window.document) { window.MF = window.MF || {}; window.MF.easing = api; }
  else if (typeof module === "object" && module.exports) { module.exports = api; }
  else { root.MF = root.MF || {}; root.MF.easing = api; }
})(this, function () {
  "use strict";

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function num(v, fallback) { v = Number(v); return isFinite(v) ? v : fallback; }

  /* Curve y values are kept in this range everywhere (editor, presets, conversion). */
  var Y_RANGE = [-2, 3];

  /* A curve with every value finite, x in 0..1 and y in Y_RANGE. */
  function sanitize(c) {
    c = c || [];
    return [
      clamp(num(c[0], 1 / 3), 0, 1), clamp(num(c[1], 1 / 3), Y_RANGE[0], Y_RANGE[1]),
      clamp(num(c[2], 2 / 3), 0, 1), clamp(num(c[3], 2 / 3), Y_RANGE[0], Y_RANGE[1])
    ];
  }

  function coord(t, p1, p2) {
    var u = 1 - t;
    return 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t;
  }

  function slope(t, p1, p2) {
    var u = 1 - t;
    return 3 * u * u * p1 + 6 * u * t * (p2 - p1) + 3 * t * t * (1 - p2);
  }

  /* Returns f(x) -> y for a CSS-style cubic-bezier(x1, y1, x2, y2). */
  function cubicBezier(x1, y1, x2, y2) {
    var c = sanitize([x1, y1, x2, y2]);
    x1 = c[0]; y1 = c[1]; x2 = c[2]; y2 = c[3];
    function solveT(x) {
      var t = x, i, err, d, lo = 0, hi = 1;
      for (i = 0; i < 8; i++) {
        err = coord(t, x1, x2) - x;
        if (Math.abs(err) < 1e-7) { return t; }
        d = slope(t, x1, x2);
        if (Math.abs(d) < 1e-6) { break; }
        t -= err / d;
      }
      t = x;
      for (i = 0; i < 60; i++) {
        err = coord(t, x1, x2) - x;
        if (Math.abs(err) < 1e-7) { break; }
        if (err > 0) { hi = t; } else { lo = t; }
        t = (lo + hi) / 2;
      }
      return t;
    }
    return function (x) {
      if (x <= 0) { return 0; }
      if (x >= 1) { return 1; }
      return coord(solveT(x), y1, y2);
    };
  }

  /* Common curves. y may leave 0..1 for curves that overshoot. */
  var PRESETS = [
    { id: "linear",        name: "Linear",           curve: [1 / 3, 1 / 3, 2 / 3, 2 / 3], lite: true },
    { id: "ease",          name: "Ease",             curve: [0.25, 0.1, 0.25, 1],         lite: true },
    { id: "ease-in",       name: "Ease In",          curve: [0.42, 0, 1, 1],              lite: true },
    { id: "ease-out",      name: "Ease Out",         curve: [0, 0, 0.58, 1],              lite: true },
    { id: "ease-in-out",   name: "Ease In Out",      curve: [0.42, 0, 0.58, 1],           lite: false },
    { id: "sine-in-out",   name: "Sine In Out",      curve: [0.37, 0, 0.63, 1],           lite: false },
    { id: "cubic-out",     name: "Cubic Out",        curve: [0.33, 1, 0.68, 1],           lite: false },
    { id: "cubic-in-out",  name: "Cubic In Out",     curve: [0.65, 0, 0.35, 1],           lite: false },
    { id: "expo-out",      name: "Expo Out",         curve: [0.16, 1, 0.3, 1],            lite: false },
    { id: "expo-in-out",   name: "Expo In Out",      curve: [0.87, 0, 0.13, 1],           lite: false },
    { id: "circ-out",      name: "Circ Out",         curve: [0, 0.55, 0.45, 1],           lite: false },
    { id: "back-out",      name: "Back Out",         curve: [0.34, 1.56, 0.64, 1],        lite: false },
    { id: "back-in-out",   name: "Back In Out",      curve: [0.68, -0.6, 0.32, 1.6],      lite: false },
    { id: "glide",         name: "Glide",            curve: [0.2, 0.9, 0.1, 1],           lite: false },
    { id: "lift",          name: "Lift",             curve: [0.5, 0, 0.1, 1],             lite: false }
  ];

  /* The same motion played backwards in time. */
  function reverse(c) { return [1 - c[2], 1 - c[3], 1 - c[0], 1 - c[1]]; }

  /*
   * Convert a curve to After Effects temporal ease for one segment
   * between two keyframes.
   *   delta    number (1D) or array (multi-dimensional) value change
   *   duration seconds between the two keyframes
   *   spatial  true for spatial properties (Position), which take one
   *            ease whose speed is along the motion path
   * Returns { outEase: [...], inEase: [...], approximate }
   *   outEase belongs on the first keyframe, inEase on the second.
   *   Each entry is { speed (units/sec), influence (0.1..100 %) }.
   */
  function toAeEase(c, delta, duration, spatial) {
    c = sanitize(c);
    var T = num(duration, 0);
    /* Two keyframes at the same time have no segment to ease. */
    if (!(T > 1e-6)) { return { skip: "zero-duration segment", outEase: [], inEase: [], approximate: false }; }
    var x1 = clamp(c[0], 0.001, 1), y1 = c[1];
    var x2 = clamp(c[2], 0, 0.999), y2 = c[3];
    var outInf = clamp(x1 * 100, 0.1, 100);
    var inInf = clamp((1 - x2) * 100, 0.1, 100);
    var outSlope = y1 / x1;
    var inSlope = (1 - y2) / (1 - x2);
    var approximate = false, outEase = [], inEase = [], i, dist, deltas;

    if (spatial) {
      deltas = typeof delta === "number" ? [delta] : delta;
      deltas = deltas.map(function (d) { return num(d, 0); });
      dist = 0;
      for (i = 0; i < deltas.length; i++) { dist += deltas[i] * deltas[i]; }
      dist = Math.sqrt(dist);
      var so = outSlope * dist / T, si = inSlope * dist / T;
      if (so < 0 || si < 0) { approximate = true; }
      outEase.push({ speed: Math.max(0, so), influence: outInf });
      inEase.push({ speed: Math.max(0, si), influence: inInf });
    } else {
      deltas = typeof delta === "number" ? [delta] : delta;
      deltas = deltas.map(function (d) { return num(d, 0); });
      for (i = 0; i < deltas.length; i++) {
        outEase.push({ speed: outSlope * deltas[i] / T, influence: outInf });
        inEase.push({ speed: inSlope * deltas[i] / T, influence: inInf });
      }
    }
    return { outEase: outEase, inEase: inEase, approximate: approximate };
  }

  /*
   * The inverse of toAeEase: read a curve back from one segment's keyframe
   * ease (Read Curve from Selected Keyframes).
   *   seg = { duration, delta (number or array), spatial,
   *           outEase: [{speed, influence}] on the first key,
   *           inEase:  [{speed, influence}] on the second key,
   *           outType, inType: "bezier" | "linear" | "hold" }
   * Returns { curve: [x1, y1, x2, y2], note } or { error }.
   * Multi-dimensional non-spatial values use the dimension that moves most.
   */
  function fromAeEase(seg) {
    var T = num(seg.duration, 0), d, dim = 0, i, deltas, oe, ie, x1, y1, x2, y2, note = null;
    if (seg.outType === "hold") { return { error: "The first keyframe is a hold keyframe, so there is no curve to read." }; }
    if (!(T > 1e-6)) { return { error: "The two keyframes are at the same time." }; }
    if (seg.outType === "linear" && seg.inType === "linear") { return { curve: [1 / 3, 1 / 3, 2 / 3, 2 / 3], note: "Both keyframes are linear." }; }
    deltas = typeof seg.delta === "number" ? [seg.delta] : (seg.delta || []).slice();
    if (seg.spatial || deltas.length === 1) {
      d = 0;
      if (seg.spatial) { for (i = 0; i < deltas.length; i++) { d += deltas[i] * deltas[i]; } d = Math.sqrt(d); }
      else { d = deltas[0]; }
    } else {
      for (i = 1; i < deltas.length; i++) { if (Math.abs(deltas[i]) > Math.abs(deltas[dim])) { dim = i; } }
      d = deltas[dim];
    }
    oe = (seg.outEase && seg.outEase[seg.spatial ? 0 : Math.min(dim, seg.outEase.length - 1)]) || { speed: 0, influence: 33.33 };
    ie = (seg.inEase && seg.inEase[seg.spatial ? 0 : Math.min(dim, seg.inEase.length - 1)]) || { speed: 0, influence: 33.33 };
    x1 = clamp(num(oe.influence, 33.33) / 100, 0, 1);
    x2 = 1 - clamp(num(ie.influence, 33.33) / 100, 0, 1);
    if (Math.abs(d) < 1e-9) {
      /* The value does not change, so speed says nothing about the shape. */
      return { curve: [x1, x1, x2, x2], note: "The keyframes have the same value; only the timing was read." };
    }
    y1 = seg.outType === "linear" ? x1 : num(oe.speed, 0) * T / d * x1;
    y2 = seg.inType === "linear" ? x2 : 1 - num(ie.speed, 0) * T / d * (1 - x2);
    var raw = [x1, y1, x2, y2], c = sanitize(raw);
    if (c[1] !== raw[1] || c[3] !== raw[3]) { note = "The curve was steeper than MotionForge's range and was clamped."; }
    return { curve: c, note: note };
  }

  return {
    Y_RANGE: Y_RANGE,
    sanitize: sanitize,
    cubicBezier: cubicBezier,
    PRESETS: PRESETS,
    reverse: reverse,
    toAeEase: toAeEase,
    fromAeEase: fromAeEase
  };
});
