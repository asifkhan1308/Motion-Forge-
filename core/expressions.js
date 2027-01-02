/*
 * MotionForge core: Expression Library engine.
 * Stores, evaluates, validates and compiles custom animation curves and After Effects
 * easing expressions (custom overshoot, elastic snaps, cubic-bezier, bounce, loops & custom code).
 * Every compiled expression targets strict ES3 so it runs in both Legacy ExtendScript and
 * Modern JavaScript After Effects expression engines.
 */
(function (root, factory) {
  var api = factory(typeof window !== "undefined" && window.document ? window.MF.safe : require("./safe.js"));
  if (typeof window !== "undefined" && window.document) {
    window.MF = window.MF || {};
    window.MF.expressions = api;
  } else if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.MF = root.MF || {};
    root.MF.expressions = api;
  }
})(this, function (safe) {
  "use strict";

  var FORMAT = "motionforge-expressions";
  var SCHEMA_VERSION = 1;
  var HEADER_PREFIX = "// MotionForge expression: ";

  var CATEGORIES = [
    { id: "overshoot", label: "Overshoot" },
    { id: "elastic", label: "Elastic" },
    { id: "easing", label: "Easing" },
    { id: "bounce", label: "Bounce" },
    { id: "loops", label: "Loops & Drift" },
    { id: "custom", label: "Custom" }
  ];

  var TARGET_PROPS = [
    { id: "auto", label: "Selected Properties (Auto)" },
    { id: "position", label: "Position" },
    { id: "scale", label: "Scale" },
    { id: "rotation", label: "Rotation" },
    { id: "opacity", label: "Opacity" }
  ];

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

  function cubicBezierY(x1, y1, x2, y2, u) {
    u = clamp(u, 0, 1);
    if (u <= 0) { return 0; }
    if (u >= 1) { return 1; }
    var t = u;
    for (var i = 0; i < 8; i++) {
      var mt = 1 - t;
      var x = 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t;
      var dx = 3 * mt * mt * x1 + 6 * mt * t * (x2 - x1) + 3 * t * t * (1 - x2);
      if (Math.abs(x - u) < 1e-5 || Math.abs(dx) < 1e-6) { break; }
      t = clamp(t - (x - u) / dx, 0, 1);
    }
    var m = 1 - t;
    return 3 * m * m * t * y1 + 3 * m * t * t * y2 + t * t * t;
  }

  /* Built-in curated library of 14 production-ready AE expressions & easing curves */
  var BUILT_IN = [
    {
      id: "expr-inertial-overshoot",
      name: "Custom Overshoot",
      category: "overshoot",
      curveKind: "overshoot",
      builtIn: true,
      description: "Velocity-driven keyframe overshoot with tunable amplitude, oscillation frequency and decay.",
      params: [
        { key: "amp", label: "Amplitude", min: 0.01, max: 0.25, step: 0.01, default: 0.06 },
        { key: "freq", label: "Frequency", min: 0.5, max: 6, step: 0.1, default: 2.4 },
        { key: "decay", label: "Decay", min: 1, max: 12, step: 0.2, default: 5.2 }
      ],
      code: [
        "var amp = {{amp}};",
        "var freq = {{freq}};",
        "var decay = {{decay}};",
        "var n = 0;",
        "if (numKeys > 0) {",
        "  n = nearestKey(time).index;",
        "  if (key(n).time > time) { n--; }",
        "}",
        "if (n === 0) {",
        "  value;",
        "} else {",
        "  var t = time - key(n).time;",
        "  if (t > 0 && t < 3) {",
        "    var v = velocityAtTime(key(n).time - thisComp.frameDuration / 10);",
        "    value + v * amp * Math.sin(freq * t * 2 * Math.PI) / Math.exp(decay * t);",
        "  } else {",
        "    value;",
        "  }",
        "}"
      ].join("\n")
    },
    {
      id: "expr-elastic-snap",
      name: "Snappy Elastic Snap",
      category: "elastic",
      curveKind: "elastic",
      builtIn: true,
      description: "High-tension SaaS elastic snap that settles cleanly after a crisp rubber-band rebound.",
      params: [
        { key: "amp", label: "Snap Energy", min: 0.5, max: 2.0, step: 0.05, default: 1.0 },
        { key: "period", label: "Period", min: 0.12, max: 0.8, step: 0.02, default: 0.32 }
      ],
      code: [
        "var amp = {{amp}};",
        "var period = {{period}};",
        "if (numKeys < 2) { value; } else {",
        "  var n = nearestKey(time).index;",
        "  if (key(n).time > time) { n--; }",
        "  if (n < 1 || n >= numKeys) { value; } else {",
        "    var t0 = key(n).time, t1 = key(n + 1).time;",
        "    var d = Math.max(0.0001, t1 - t0);",
        "    var u = Math.min(1, Math.max(0, (time - t0) / d));",
        "    var s = period / 4;",
        "    var p = (u === 0 || u === 1) ? u : (amp * Math.pow(2, -10 * u) * Math.sin((u - s) * (2 * Math.PI) / period) + 1);",
        "    key(n).value + (key(n + 1).value - key(n).value) * p;",
        "  }",
        "}"
      ].join("\n")
    },
    {
      id: "expr-elastic-overshoot-punch",
      name: "Punchy Rubber Elastic",
      category: "elastic",
      curveKind: "elastic",
      builtIn: true,
      description: "Playful bouncy elastic settle ideal for badges, tooltips and notification pop-ins.",
      params: [
        { key: "amp", label: "Snap Energy", min: 0.6, max: 2.2, step: 0.05, default: 1.25 },
        { key: "period", label: "Period", min: 0.14, max: 0.8, step: 0.02, default: 0.24 }
      ],
      code: [
        "var amp = {{amp}};",
        "var period = {{period}};",
        "if (numKeys < 2) { value; } else {",
        "  var n = nearestKey(time).index;",
        "  if (key(n).time > time) { n--; }",
        "  if (n < 1 || n >= numKeys) { value; } else {",
        "    var t0 = key(n).time, t1 = key(n + 1).time;",
        "    var d = Math.max(0.0001, t1 - t0);",
        "    var u = Math.min(1, Math.max(0, (time - t0) / d));",
        "    var s = period / 4;",
        "    var p = (u === 0 || u === 1) ? u : (amp * Math.pow(2, -9 * u) * Math.sin((u - s) * (2 * Math.PI) / period) + 1);",
        "    key(n).value + (key(n + 1).value - key(n).value) * p;",
        "  }",
        "}"
      ].join("\n")
    },
    {
      id: "expr-back-out-overshoot",
      name: "Back-Out Overshoot",
      category: "overshoot",
      curveKind: "backOut",
      builtIn: true,
      description: "Single clean overshoot past target without multi-bounce ringing (Linear / Apple card pop).",
      params: [
        { key: "s", label: "Overshoot", min: 0.4, max: 4.5, step: 0.1, default: 1.7 }
      ],
      code: [
        "var s = {{s}};",
        "if (numKeys < 2) { value; } else {",
        "  var n = nearestKey(time).index;",
        "  if (key(n).time > time) { n--; }",
        "  if (n < 1 || n >= numKeys) { value; } else {",
        "    var t0 = key(n).time, t1 = key(n + 1).time;",
        "    var u = Math.min(1, Math.max(0, (time - t0) / Math.max(0.0001, t1 - t0)));",
        "    var m = u - 1;",
        "    var p = 1 + (s + 1) * m * m * m + s * m * m;",
        "    key(n).value + (key(n + 1).value - key(n).value) * p;",
        "  }",
        "}"
      ].join("\n")
    },
    {
      id: "expr-anticipation-pullback",
      name: "Anticipation Pullback",
      category: "overshoot",
      curveKind: "backInOut",
      builtIn: true,
      description: "Dips slightly backward before accelerating into a subtle landing overshoot.",
      params: [
        { key: "s", label: "Pullback", min: 0.5, max: 3.5, step: 0.1, default: 1.8 }
      ],
      code: [
        "var s = {{s}} * 1.525;",
        "if (numKeys < 2) { value; } else {",
        "  var n = nearestKey(time).index;",
        "  if (key(n).time > time) { n--; }",
        "  if (n < 1 || n >= numKeys) { value; } else {",
        "    var t0 = key(n).time, t1 = key(n + 1).time;",
        "    var u = Math.min(1, Math.max(0, (time - t0) / Math.max(0.0001, t1 - t0)));",
        "    var p = u < 0.5",
        "      ? (Math.pow(2 * u, 2) * ((s + 1) * 2 * u - s)) / 2",
        "      : (Math.pow(2 * u - 2, 2) * ((s + 1) * (u * 2 - 2) + s) + 2) / 2;",
        "    key(n).value + (key(n + 1).value - key(n).value) * p;",
        "  }",
        "}"
      ].join("\n")
    },
    {
      id: "expr-expo-out-saas",
      name: "Expo Out (SaaS Silk)",
      category: "easing",
      curveKind: "expoOut",
      builtIn: true,
      description: "Ultra-crisp exponential deceleration for UI panels, browser frames and slide reveals.",
      params: [
        { key: "power", label: "Steepness", min: 4, max: 14, step: 0.5, default: 10 }
      ],
      code: [
        "var power = {{power}};",
        "if (numKeys < 2) { value; } else {",
        "  var n = nearestKey(time).index;",
        "  if (key(n).time > time) { n--; }",
        "  if (n < 1 || n >= numKeys) { value; } else {",
        "    var t0 = key(n).time, t1 = key(n + 1).time;",
        "    var u = Math.min(1, Math.max(0, (time - t0) / Math.max(0.0001, t1 - t0)));",
        "    var p = u >= 1 ? 1 : (1 - Math.pow(2, -power * u));",
        "    key(n).value + (key(n + 1).value - key(n).value) * p;",
        "  }",
        "}"
      ].join("\n")
    },
    {
      id: "expr-cubic-bezier-custom",
      name: "Custom Cubic-Bezier",
      category: "easing",
      curveKind: "bezier",
      builtIn: true,
      description: "Exact CSS cubic-bezier(x1, y1, x2, y2) interpolation evaluated per frame in After Effects.",
      params: [
        { key: "x1", label: "Handle X1", min: 0, max: 1, step: 0.02, default: 0.16 },
        { key: "y1", label: "Handle Y1", min: -0.5, max: 1.6, step: 0.02, default: 1.0 },
        { key: "x2", label: "Handle X2", min: 0, max: 1, step: 0.02, default: 0.30 },
        { key: "y2", label: "Handle Y2", min: -0.5, max: 1.6, step: 0.02, default: 1.0 }
      ],
      code: [
        "var x1 = {{x1}}, y1 = {{y1}}, x2 = {{x2}}, y2 = {{y2}};",
        "function bez(u) {",
        "  var t = u, i, mt, x, dx;",
        "  for (i = 0; i < 6; i++) {",
        "    mt = 1 - t;",
        "    x = 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t;",
        "    dx = 3 * mt * mt * x1 + 6 * mt * t * (x2 - x1) + 3 * t * t * (1 - x2);",
        "    if (Math.abs(dx) < 0.0001) { break; }",
        "    t = Math.min(1, Math.max(0, t - (x - u) / dx));",
        "  }",
        "  mt = 1 - t;",
        "  return 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t;",
        "}",
        "if (numKeys < 2) { value; } else {",
        "  var n = nearestKey(time).index;",
        "  if (key(n).time > time) { n--; }",
        "  if (n < 1 || n >= numKeys) { value; } else {",
        "    var u = Math.min(1, Math.max(0, (time - key(n).time) / Math.max(0.0001, key(n + 1).time - key(n).time)));",
        "    key(n).value + (key(n + 1).value - key(n).value) * bez(u);",
        "  }",
        "}"
      ].join("\n")
    },
    {
      id: "expr-quart-in-out",
      name: "Quartic Whip In-Out",
      category: "easing",
      curveKind: "quartInOut",
      builtIn: true,
      description: "Fast center whip with silk-smooth start and stop for camera pans and split-screen wipes.",
      params: [
        { key: "power", label: "Curve Power", min: 2, max: 6, step: 1, default: 4 }
      ],
      code: [
        "var pw = {{power}};",
        "if (numKeys < 2) { value; } else {",
        "  var n = nearestKey(time).index;",
        "  if (key(n).time > time) { n--; }",
        "  if (n < 1 || n >= numKeys) { value; } else {",
        "    var u = Math.min(1, Math.max(0, (time - key(n).time) / Math.max(0.0001, key(n + 1).time - key(n).time)));",
        "    var p = u < 0.5 ? Math.pow(2, pw - 1) * Math.pow(u, pw) : 1 - Math.pow(-2 * u + 2, pw) / 2;",
        "    key(n).value + (key(n + 1).value - key(n).value) * p;",
        "  }",
        "}"
      ].join("\n")
    },
    {
      id: "expr-stepped-snap",
      name: "Stepped Quantize Snap",
      category: "easing",
      curveKind: "stepped",
      builtIn: true,
      description: "Quantizes motion into crisp discrete steps for kinetic typography and brutalist UI.",
      params: [
        { key: "steps", label: "Steps", min: 2, max: 16, step: 1, default: 6 }
      ],
      code: [
        "var steps = Math.max(2, Math.round({{steps}}));",
        "if (numKeys < 2) { value; } else {",
        "  var n = nearestKey(time).index;",
        "  if (key(n).time > time) { n--; }",
        "  if (n < 1 || n >= numKeys) { value; } else {",
        "    var u = Math.min(1, Math.max(0, (time - key(n).time) / Math.max(0.0001, key(n + 1).time - key(n).time)));",
        "    var p = Math.floor(u * steps) / steps;",
        "    if (u >= 0.999) { p = 1; }",
        "    key(n).value + (key(n + 1).value - key(n).value) * p;",
        "  }",
        "}"
      ].join("\n")
    },
    {
      id: "expr-floor-bounce",
      name: "Physical Floor Bounce",
      category: "bounce",
      curveKind: "bounceOut",
      builtIn: true,
      description: "Realistic multi-impact gravity bounce that settles cleanly onto the final keyframe.",
      params: [
        { key: "elasticity", label: "Elasticity", min: 0.3, max: 0.9, step: 0.05, default: 0.65 }
      ],
      code: [
        "var e = {{elasticity}};",
        "function bounceOut(x) {",
        "  var n1 = 7.5625, d1 = 2.75;",
        "  if (x < 1 / d1) { return n1 * x * x; }",
        "  if (x < 2 / d1) { x -= 1.5 / d1; return n1 * x * x + (1 - (1 - 0.75) * (e / 0.65)); }",
        "  if (x < 2.5 / d1) { x -= 2.25 / d1; return n1 * x * x + (1 - (1 - 0.9375) * (e / 0.65)); }",
        "  x -= 2.625 / d1;",
        "  return n1 * x * x + (1 - (1 - 0.984375) * (e / 0.65));",
        "}",
        "if (numKeys < 2) { value; } else {",
        "  var n = nearestKey(time).index;",
        "  if (key(n).time > time) { n--; }",
        "  if (n < 1 || n >= numKeys) { value; } else {",
        "    var u = Math.min(1, Math.max(0, (time - key(n).time) / Math.max(0.0001, key(n + 1).time - key(n).time)));",
        "    key(n).value + (key(n + 1).value - key(n).value) * Math.min(1, bounceOut(u));",
        "  }",
        "}"
      ].join("\n")
    },
    {
      id: "expr-inertial-bounce",
      name: "Inertial Bounce Back",
      category: "bounce",
      curveKind: "overshoot",
      builtIn: true,
      description: "Classic motion-designer inertial bounce using absolute sine impacts after the last key.",
      params: [
        { key: "amp", label: "Bounce Height", min: 0.01, max: 0.2, step: 0.01, default: 0.08 },
        { key: "freq", label: "Frequency", min: 1, max: 6, step: 0.2, default: 3.0 },
        { key: "decay", label: "Friction", min: 1, max: 12, step: 0.2, default: 4.5 }
      ],
      code: [
        "var amp = {{amp}};",
        "var freq = {{freq}};",
        "var decay = {{decay}};",
        "var n = 0;",
        "if (numKeys > 0) {",
        "  n = nearestKey(time).index;",
        "  if (key(n).time > time) { n--; }",
        "}",
        "if (n === 0) { value; } else {",
        "  var t = time - key(n).time;",
        "  if (t > 0 && t < 3) {",
        "    var v = velocityAtTime(key(n).time - thisComp.frameDuration / 10);",
        "    value + v * amp * Math.abs(Math.sin(freq * t * Math.PI)) / Math.exp(decay * t);",
        "  } else { value; }",
        "}"
      ].join("\n")
    },
    {
      id: "expr-sine-float",
      name: "Smooth Hover Float",
      category: "loops",
      curveKind: "sineFloat",
      builtIn: true,
      description: "Gentle continuous sinusoidal bob for 3D floating SaaS cards and ambient icons.",
      params: [
        { key: "amp", label: "Distance (px)", min: 2, max: 40, step: 1, default: 12 },
        { key: "speed", label: "Speed (Hz)", min: 0.1, max: 3, step: 0.1, default: 0.6 }
      ],
      code: [
        "var amp = {{amp}};",
        "var speed = {{speed}};",
        "var offset = Math.sin(time * speed * 2 * Math.PI) * amp;",
        "if (value instanceof Array && value.length >= 2) {",
        "  var out = value.slice(0);",
        "  out[1] = value[1] + offset;",
        "  out;",
        "} else {",
        "  value + offset;",
        "}"
      ].join("\n")
    },
    {
      id: "expr-smooth-wiggle",
      name: "Organic Micro-Drift",
      category: "loops",
      curveKind: "wiggle",
      builtIn: true,
      description: "Subtle handheld camera or floating card drift with smooth low-frequency wiggle.",
      params: [
        { key: "freq", label: "Frequency", min: 0.1, max: 4, step: 0.1, default: 0.5 },
        { key: "amp", label: "Amount", min: 1, max: 45, step: 1, default: 8 }
      ],
      code: "wiggle({{freq}}, {{amp}});"
    },
    {
      id: "expr-pingpong-loop",
      name: "Seamless Ping-Pong Loop",
      category: "loops",
      curveKind: "pingPong",
      builtIn: true,
      description: "Loops any keyframed segment back and forth seamlessly for infinite product demos.",
      params: [
        { key: "keys", label: "Keyframes (0=All)", min: 0, max: 8, step: 1, default: 0 }
      ],
      code: "loopOut(\"pingpong\", Math.round({{keys}}));"
    }
  ];

  function defaultParamsFor(item) {
    var out = {};
    var list = (item && item.params) || [];
    for (var i = 0; i < list.length; i++) {
      out[list[i].key] = list[i].default;
    }
    return out;
  }

  /*
   * Evaluates normalized motion progress [0..1+] at normalized time u in [0..1]
   * so both thumbnail curves and the live preview stage match the expression physics.
   */
  function evaluateCurve(item, u, paramVals) {
    u = clamp(u, 0, 1);
    var p = paramVals || defaultParamsFor(item);
    var kind = (item && item.curveKind) || "bezier";

    if (kind === "overshoot") {
      var amp = Number(p.amp != null ? p.amp : 0.06);
      var freq = Number(p.freq != null ? p.freq : 2.4);
      var decay = Number(p.decay != null ? p.decay : 5.2);
      if (u <= 0.42) {
        var k = u / 0.42;
        return cubicBezierY(0.16, 1, 0.3, 1, k);
      }
      var t = (u - 0.42) * 2.2;
      var boost = clamp(amp * 4.2, 0.05, 0.48);
      return 1 + boost * Math.sin(freq * t * Math.PI * 1.4) * Math.exp(-decay * t * 0.55);
    }

    if (kind === "elastic") {
      if (u <= 0) { return 0; }
      if (u >= 1) { return 1; }
      var eAmp = Number(p.amp != null ? p.amp : 1.0);
      var per = Math.max(0.1, Number(p.period != null ? p.period : 0.32));
      var s = per / 4;
      return eAmp * Math.pow(2, -10 * u) * Math.sin((u - s) * (2 * Math.PI) / per) + 1;
    }

    if (kind === "backOut") {
      var bs = Number(p.s != null ? p.s : 1.7);
      var m = u - 1;
      return 1 + (bs + 1) * m * m * m + bs * m * m;
    }

    if (kind === "backInOut") {
      var s2 = Number(p.s != null ? p.s : 1.8) * 1.525;
      return u < 0.5
        ? (Math.pow(2 * u, 2) * ((s2 + 1) * 2 * u - s2)) / 2
        : (Math.pow(2 * u - 2, 2) * ((s2 + 1) * (u * 2 - 2) + s2) + 2) / 2;
    }

    if (kind === "expoOut") {
      var pw = Number(p.power != null ? p.power : 10);
      return u >= 1 ? 1 : (1 - Math.pow(2, -pw * u));
    }

    if (kind === "quartInOut") {
      var qp = Math.max(2, Number(p.power != null ? p.power : 4));
      return u < 0.5 ? Math.pow(2, qp - 1) * Math.pow(u, qp) : 1 - Math.pow(-2 * u + 2, qp) / 2;
    }

    if (kind === "stepped") {
      var st = Math.max(2, Math.round(Number(p.steps != null ? p.steps : 6)));
      return u >= 0.999 ? 1 : Math.floor(u * st) / st;
    }

    if (kind === "bounceOut") {
      var el = Number(p.elasticity != null ? p.elasticity : 0.65);
      var n1 = 7.5625, d1 = 2.75, x = u;
      if (x < 1 / d1) { return n1 * x * x; }
      if (x < 2 / d1) { x -= 1.5 / d1; return Math.min(1, n1 * x * x + (1 - 0.25 * (el / 0.65))); }
      if (x < 2.5 / d1) { x -= 2.25 / d1; return Math.min(1, n1 * x * x + (1 - 0.0625 * (el / 0.65))); }
      x -= 2.625 / d1;
      return Math.min(1, n1 * x * x + (1 - 0.015625 * (el / 0.65)));
    }

    if (kind === "sineFloat") {
      var spd = Number(p.speed != null ? p.speed : 0.6);
      return 0.5 + 0.36 * Math.sin(u * Math.PI * 2 * Math.max(0.5, spd * 2));
    }

    if (kind === "wiggle") {
      var wf = Number(p.freq != null ? p.freq : 0.5);
      return 0.5 + 0.24 * Math.sin(u * 11 * Math.max(0.4, wf)) + 0.14 * Math.cos(u * 19 * Math.max(0.4, wf));
    }

    if (kind === "pingPong") {
      var tri = u < 0.5 ? u * 2 : (1 - u) * 2;
      return cubicBezierY(0.4, 0, 0.2, 1, tri);
    }

    var x1 = p.x1 != null ? Number(p.x1) : 0.16;
    var y1 = p.y1 != null ? Number(p.y1) : 1.0;
    var x2 = p.x2 != null ? Number(p.x2) : 0.30;
    var y2 = p.y2 != null ? Number(p.y2) : 1.0;
    return cubicBezierY(x1, y1, x2, y2, u);
  }

  /*
   * Compiles an expression item + active parameter values into clean strict-ES3
   * After Effects expression code. When opts.attachSliders is true, replaces numeric
   * placeholders with effect("MF · <Label>")("Slider") lookups and returns the slider specs.
   */
  function compileExpression(item, paramVals, opts) {
    opts = opts || {};
    var params = (item && item.params) || [];
    var vals = paramVals || defaultParamsFor(item);
    var body = String((item && item.code) || "value;");
    var sliders = [];
    var prefix = "MF · " + String((item && item.name) || "Expr").slice(0, 18) + " · ";

    for (var i = 0; i < params.length; i++) {
      var pr = params[i];
      var num = Number(vals[pr.key] != null ? vals[pr.key] : pr.default);
      if (!isFinite(num)) { num = Number(pr.default) || 0; }
      var token = new RegExp("\\{\\{\\s*" + pr.key + "\\s*\\}\\}", "g");
      if (opts.attachSliders) {
        var slName = (prefix + pr.label).replace(/"/g, "'").replace(/[\\\r\n\u2028\u2029]/g, " ");
        sliders.push({ name: slName, value: num });
        body = body.replace(token, 'effect("' + slName + '")("Slider")');
      } else {
        body = body.replace(token, String(Math.round(num * 10000) / 10000));
      }
    }

    var safeName = String((item && item.name) || "Custom").replace(/[\r\n\u2028\u2029]+/g, " ");
    var expression = HEADER_PREFIX + safeName + "\n" + body;
    return {
      expression: expression,
      sliders: sliders
    };
  }

  function validParam(p) {
    return !!p && !!safe.key(p.key) && [p.min, p.max, p.step, p["default"]].every(function (n) { return n == null || (typeof n === "number" && isFinite(n)); });
  }

  function validateExpression(item) {
    var errors = [];
    if (!item || typeof item !== "object") { return { ok: false, errors: ["Expression must be an object."] }; }
    if (typeof item.id !== "string" || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(item.id)) {
      errors.push("id must be 1-64 lowercase letters, digits or hyphens.");
    }
    if (typeof item.name !== "string" || !item.name.trim() || item.name.length > 60) {
      errors.push("name must be 1-60 characters.");
    }
    if (typeof item.code !== "string" || !item.code.trim()) {
      errors.push("expression code cannot be empty.");
    }
    if (item.params && !Array.isArray(item.params)) {
      errors.push("params must be an array.");
    } else if (item.params && !item.params.every(validParam)) {
      errors.push("every param needs a key (a plain word) and numbers for min, max and default.");
    }
    return { ok: errors.length === 0, errors: errors };
  }

  function createCustom(opts) {
    opts = opts || {};
    var name = String(opts.name || "Custom Curve").trim().slice(0, 60) || "Custom Curve";
    var slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 36) || "expr";
    var id = opts.id || ("expr-user-" + slug + "-" + Date.now().toString(36));
    return {
      id: id,
      name: name,
      category: opts.category || "custom",
      curveKind: opts.curveKind || "bezier",
      builtIn: false,
      description: String(opts.description || "User custom animation curve / expression.").slice(0, 140),
      params: Array.isArray(opts.params) ? opts.params : [],
      code: String(opts.code || "value;")
    };
  }

  function exportPack(list, isoDate) {
    return JSON.stringify({
      format: FORMAT,
      schemaVersion: SCHEMA_VERSION,
      exported: isoDate || new Date().toISOString(),
      expressions: list || []
    }, null, 2);
  }

  /* The known fields of an expression that passed validateExpression. */
  function cleanExpression(x) {
    return {
      id: x.id, name: safe.text(x.name, 60, "Custom"), builtIn: false,
      category: safe.text(x.category, 40, "custom"), curveKind: safe.text(x.curveKind, 20, "bezier"),
      description: safe.text(x.description, 140),
      params: (x.params || []).map(function (p) {
        var d = safe.number(p["default"], -1e6, 1e6, 0);
        return {
          key: p.key, label: safe.text(p.label, 40, p.key), unit: safe.text(p.unit, 8), "default": d,
          min: safe.number(p.min, -1e6, 1e6, Math.min(0, d)), max: safe.number(p.max, -1e6, 1e6, Math.max(1, d)), step: safe.number(p.step, 1e-6, 1e6, 0.1)
        };
      }),
      code: x.code.slice(0, 20000)
    };
  }

  /* Expressions from a pack's text, or from the list saved on this computer. Never throws. */
  function importPack(pack) {
    var data = pack, kept = [], rejected = [], arr, v, i;
    if (typeof pack === "string") {
      try { data = safe.parse(pack); } catch (e) { return { expressions: [], rejected: [{ index: -1, errors: [e.message] }] }; }
    }
    arr = Array.isArray(data) ? data : (data && Array.isArray(data.expressions) ? data.expressions : null);
    if (!arr) { return { expressions: [], rejected: [{ index: -1, errors: ["Not a MotionForge expression pack."] }] }; }
    for (i = 0; i < arr.length && i < safe.MAX_ITEMS; i++) {
      v = validateExpression(arr[i]);
      if (v.ok) { kept.push(cleanExpression(arr[i])); } else { rejected.push({ index: i, errors: v.errors }); }
    }
    return { expressions: kept, rejected: rejected };
  }

  return {
    SCHEMA_VERSION: SCHEMA_VERSION,
    HEADER_PREFIX: HEADER_PREFIX,
    CATEGORIES: CATEGORIES,
    TARGET_PROPS: TARGET_PROPS,
    BUILT_IN: BUILT_IN,
    defaultParamsFor: defaultParamsFor,
    evaluateCurve: evaluateCurve,
    compileExpression: compileExpression,
    validateExpression: validateExpression,
    createCustom: createCustom,
    exportPack: exportPack,
    importPack: importPack
  };
});
