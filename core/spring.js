/*
 * MotionForge core: damped spring.
 *
 * mfSpringBasis and mfSpringChain are written in ES3 on purpose. The rig
 * generator serialises these exact functions into the After Effects
 * expression, so the panel preview and the render run the same code.
 * Keep them ES3: no let/const, arrow functions, template strings or
 * default parameters.
 */
(function (root, factory) {
  var api = factory();
  /* Browser first: with CEP's --mixed-context the page also has Node's `module`. */
  if (typeof window !== "undefined" && window.document) { window.MF = window.MF || {}; window.MF.spring = api; }
  else if (typeof module === "object" && module.exports) { module.exports = api; }
  else { root.MF = root.MF || {}; root.MF.spring = api; }
})(this, function () {
  "use strict";

  /*
   * Closed-form solution of m*x'' + c*x' + k*x = 0, written as
   *   x(t) = x0 * f(t) + v0 * g(t)
   *   v(t) = x0 * fd(t) + v0 * gd(t)
   * w = sqrt(k/m) (natural frequency), z = c / (2*sqrt(k*m)) (damping ratio).
   * Returns [f, g, fd, gd].
   */
  function mfSpringBasis(w, z, t) {
    var e, c, s, wd, q, r1, r2, d, e1, e2;
    if (t <= 0) { return [1, 0, 0, 1]; }
    if (z < 0.999999) {
      wd = w * Math.sqrt(1 - z * z);
      e = Math.exp(-z * w * t);
      c = Math.cos(wd * t);
      s = Math.sin(wd * t);
      return [
        e * (c + (z * w / wd) * s),
        e * s / wd,
        -e * s * (w * w / wd),
        e * (c - (z * w / wd) * s)
      ];
    }
    if (z <= 1.000001) {
      e = Math.exp(-w * t);
      return [(1 + w * t) * e, t * e, -w * w * t * e, (1 - w * t) * e];
    }
    q = Math.sqrt(z * z - 1);
    r1 = -w * (z - q);
    r2 = -w * (z + q);
    d = r2 - r1;
    e1 = Math.exp(r1 * t);
    e2 = Math.exp(r2 * t);
    return [
      (r2 * e1 - r1 * e2) / d,
      (e2 - e1) / d,
      r1 * r2 * (e1 - e2) / d,
      (r2 * e2 - r1 * e1) / d
    ];
  }

  /*
   * Spring motion through a list of keyframes.
   * Each keyframe starts a new segment that springs toward the next
   * keyframe's value, carrying position and velocity across the boundary,
   * so retiming keys never causes a jump. The first segment starts with
   * velocity v0n times the distance to travel (0 = start from rest).
   * values: numbers or arrays of numbers (all the same length).
   */
  function mfSpringChain(times, values, w, z, v0n, now) {
    function mfAdd(a, b) { return a + b; }
    function mfSub(a, b) { return a - b; }
    function mfMul(a, b) { return a * b; }
    function mfOp(a, b, f) {
      var r, i;
      if (typeof a === "number") { return f(a, b); }
      r = [];
      for (i = 0; i < a.length; i++) {
        r.push(f(a[i], typeof b === "number" ? b : b[i]));
      }
      return r;
    }
    var n = times.length, i, pos, vel, target, x0, x, v, bas, end, last;
    if (n === 0) { return null; }
    if (now !== now || n === 1 || now <= times[0]) { return values[0]; }
    pos = values[0];
    vel = mfOp(mfOp(values[1], values[0], mfSub), v0n, mfMul);
    for (i = 0; i < n - 1; i++) {
      target = values[i + 1];
      last = (i === n - 2);
      end = last ? now : Math.min(now, times[i + 1]);
      bas = mfSpringBasis(w, z, end - times[i]);
      x0 = mfOp(pos, target, mfSub);
      x = mfOp(mfOp(x0, bas[0], mfMul), mfOp(vel, bas[1], mfMul), mfAdd);
      v = mfOp(mfOp(x0, bas[2], mfMul), mfOp(vel, bas[3], mfMul), mfAdd);
      if (last || now < times[i + 1]) { return mfOp(target, x, mfAdd); }
      pos = mfOp(target, x, mfAdd);
      vel = v;
    }
    return values[n - 1];
  }

  var TWO_PI = 2 * Math.PI;

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

  /* A finite number or the fallback: NaN and Infinity never reach the maths. */
  function num(v, fallback) { v = Number(v); return isFinite(v) ? v : fallback; }

  /* Physical parameters -> natural frequency and damping ratio. */
  function params(phys) {
    phys = phys || {};
    var m = Math.max(num(phys.mass, 1), 0.001);
    var k = Math.max(num(phys.stiffness, 100), 0.001);
    var c = Math.max(num(phys.damping, 10), 0);
    return { w: Math.sqrt(k / m), z: c / (2 * Math.sqrt(k * m)) };
  }

  /*
   * Perceptual controls designers think in:
   *   duration = time of one oscillation period, in seconds
   *   bounce   = 0 is critically damped, toward 1 is bouncier,
   *              below 0 is slower than critical (overdamped)
   * Mass defaults to 1; pass p.mass to keep a heavier or lighter spring.
   */
  function fromPerceptual(p) {
    p = p || {};
    var d = clamp(num(p.duration, 0.5), 0.05, 10);
    var b = clamp(num(p.bounce, 0), -0.95, 0.95);
    var m = num(p.mass, 1) > 0 ? num(p.mass, 1) : 1;
    var z = b >= 0 ? 1 - b : 1 / (1 + b);
    var k = m * Math.pow(TWO_PI / d, 2);
    return { mass: m, stiffness: k, damping: 2 * z * Math.sqrt(k * m) };
  }

  function toPerceptual(phys) {
    var pr = params(phys);
    var d = TWO_PI / pr.w;
    var b = pr.z <= 1 ? 1 - pr.z : 1 / pr.z - 1;
    return { duration: d, bounce: b };
  }

  /* Normalised progress 0 -> 1 for previews and curve drawing. */
  function progress(phys, v0n, t) {
    var pr = params(phys);
    return mfSpringChain([0, 1e9], [0, 1], pr.w, pr.z, num(v0n, 0), num(t, 0));
  }

  /*
   * Time after which the motion stays within eps of the target
   * (eps as a fraction of the distance travelled). Sampled, so it is
   * exact to the sample step for every damping regime.
   */
  function settleTime(phys, v0n, eps, maxT) {
    var pr = params(phys);
    var step = 1 / 600, lastOut = 0, t, b, x;
    eps = num(eps, 0) > 0 ? eps : 0.001;
    maxT = num(maxT, 0) > 0 ? maxT : 30;
    for (t = 0; t <= maxT; t += step) {
      b = mfSpringBasis(pr.w, pr.z, t);
      x = -1 * b[0] + num(v0n, 0) * b[1];
      if (Math.abs(x) > eps) { lastOut = t; }
    }
    return lastOut;
  }

  /* Largest overshoot past the target, as a fraction of the distance. */
  function overshoot(phys, v0n, maxT) {
    var pr = params(phys);
    var step = 1 / 600, peak = 0, t, b, x;
    maxT = num(maxT, 0) > 0 ? maxT : 30;
    for (t = 0; t <= maxT; t += step) {
      b = mfSpringBasis(pr.w, pr.z, t);
      x = -1 * b[0] + num(v0n, 0) * b[1];
      if (x > peak) { peak = x; }
    }
    return peak;
  }

  /* Evaluate a keyframed property the way the After Effects rig will. */
  function evaluateChain(keys, phys, v0n, now) {
    var pr = params(phys);
    var times = [], values = [], i;
    for (i = 0; i < keys.length; i++) { times.push(keys[i].t); values.push(keys[i].v); }
    return mfSpringChain(times, values, pr.w, pr.z, num(v0n, 0), now);
  }

  return {
    num: num,
    mfSpringBasis: mfSpringBasis,
    mfSpringChain: mfSpringChain,
    params: params,
    fromPerceptual: fromPerceptual,
    toPerceptual: toPerceptual,
    progress: progress,
    settleTime: settleTime,
    overshoot: overshoot,
    evaluateChain: evaluateChain
  };
});
