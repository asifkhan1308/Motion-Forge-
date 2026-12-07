/*
 * MotionForge core: seeded randomness and multi-layer stagger timing.
 */
(function (root, factory) {
  var api = factory();
  /* Browser first: with CEP's --mixed-context the page also has Node's `module`. */
  if (typeof window !== "undefined" && window.document) { window.MF = window.MF || {}; window.MF.sequence = api; }
  else if (typeof module === "object" && module.exports) { module.exports = api; }
  else { root.MF = root.MF || {}; root.MF.sequence = api; }
})(this, function () {
  "use strict";

  /* Small, fast, reproducible PRNG. Same seed -> same sequence. */
  function rng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var ORDERS = ["forward", "reverse", "center", "edges", "random"];

  /*
   * Delay in seconds for each of `count` layers (index 0 = top layer).
   *   stagger        seconds between consecutive layers
   *   order          forward | reverse | center | edges | random
   *   seed           used by random order and jitter
   *   jitter         0..1, random spread as a fraction of stagger
   *   totalDuration  if set, overrides stagger so the last layer starts
   *                  exactly this many seconds after the first
   */
  function num(v, fallback) { v = Number(v); return isFinite(v) ? v : fallback; }

  function offsets(count, opts) {
    opts = opts || {};
    count = Math.max(0, Math.floor(num(count, 0)));
    var order = ORDERS.indexOf(opts.order) >= 0 ? opts.order : "forward";
    var rawStagger = num(opts.stagger, 0);
    /* A negative stagger means the same spacing in reverse order; delays are never negative. */
    if (rawStagger < 0) {
      order = order === "forward" ? "reverse" : (order === "reverse" ? "forward" : order);
      rawStagger = -rawStagger;
    }
    var jitter = Math.min(1, Math.max(0, num(opts.jitter, 0)));
    var rand = rng(num(opts.seed, 1));
    var rank = [], i, j, tmp, maxRank, stagger, out = [], mid;

    if (count <= 0) { return []; }
    for (i = 0; i < count; i++) { rank.push(i); }

    if (order === "reverse") {
      for (i = 0; i < count; i++) { rank[i] = count - 1 - i; }
    } else if (order === "center" || order === "edges") {
      mid = (count - 1) / 2;
      for (i = 0; i < count; i++) { rank[i] = Math.abs(i - mid); }
      if (order === "edges") {
        maxRank = Math.max.apply(null, rank);
        for (i = 0; i < count; i++) { rank[i] = maxRank - rank[i]; }
      }
    } else if (order === "random") {
      var perm = rank.slice();
      for (i = count - 1; i > 0; i--) {
        j = Math.floor(rand() * (i + 1));
        tmp = perm[i]; perm[i] = perm[j]; perm[j] = tmp;
      }
      for (i = 0; i < count; i++) { rank[perm[i]] = i; }
    }

    maxRank = Math.max.apply(null, rank);
    stagger = rawStagger;
    if (opts.totalDuration != null && maxRank > 0) { stagger = Math.max(0, num(opts.totalDuration, 0)) / maxRank; }

    for (i = 0; i < count; i++) {
      var d = rank[i] * stagger;
      if (jitter) { d += (rand() * 2 - 1) * jitter * stagger; }
      out.push(Math.max(0, d));
    }
    return out;
  }

  return { rng: rng, offsets: offsets, ORDERS: ORDERS };
});
