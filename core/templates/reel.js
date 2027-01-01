/*
 * What is inside the 13 mixed-media reel scenes. Each one is a full-frame
 * colour-block scene on a 1400 x 860 stage that is fitted into the comp, wide
 * or tall. The set keeps its own eight colours so the scenes cut together.
 */
(function (root, factory) {
  factory(typeof window !== "undefined" && window.document ? window.MF.saasParts : require("../saas-parts.js"));
})(this, function (P) {
  "use strict";

  var D = P.define, E = P.EASE;
  var C = { purple: "#7A2BFF", lime: "#C8FF1F", pink: "#FF3D9A", tangerine: "#FF7A1A", blue: "#1E2BFF", yellow: "#FFE01A", ink: "#0B0B0F", paper: "#F4F1EA" };
  var STAGE = [1400, 860];

  function num(v, d) { v = Number(v); return isNaN(v) ? d : v; }
  function rnd(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function parts(s) { return String(s == null ? "" : s).split(/\s*[\u00B7|\u2192]\s*/).filter(function (x) { return x !== ""; }); }
  /* The colour behind a scene; switched off with the panel's Transparent switch. */
  function floor(k, col) { if (!k.set.transparentBg) { k.bleed("Backdrop", col); } }
  function fps(k) { return Math.max(4, num(k.c.posterizeFps, 12)); }

  /* Paper cutouts never sit still: small jumps, a few times a second, for ever. */
  function jitter(k, seed, move, turn, rest) {
    var f = Math.min(fps(k), 24) / 2, n = 7, i, p = [], r = [];
    if (fps(k) >= 48) { return { r: [[0, rest || 0]] }; }
    for (i = 0; i <= n; i++) {
      p.push([i / f, [(rnd(seed + i % n * 3) - 0.5) * 2 * move, (rnd(seed + 40 + i % n * 5) - 0.5) * 2 * move], E.HOLD]);
      r.push([i / f, (rest || 0) + (rnd(seed + 90 + i % n * 7) - 0.5) * 2 * turn, E.HOLD]);
    }
    return { p: p, r: r };
  }
  /* A pop in three drawings instead of a smooth one. */
  function snap(k, at) {
    var d = 1 / fps(k) / k.dur;
    return fps(k) >= 48 ? [[at, 0, E.BACK], [at + 0.12, 100]] : [[Math.max(0, at - 0.001), 0, E.HOLD], [at, 62, E.HOLD], [at + d, 118, E.HOLD], [at + d * 2, 94, E.HOLD], [at + d * 3, 100]];
  }
  /* A headline with pink and cyan edges that slide together after an impact. */
  function rgbTitle(k, name, s, x, y, width, size, col, at, split, o) {
    var q = Object.assign({ al: "c", w: 900, up: 1, lh: 1.0, max: 2 }, o || {}), sp = split == null ? 2 : split;
    if (sp > 0) {
      [["pink edge", C.pink, -1], ["cyan edge", "#28E6FF", 1]].forEach(function (e) {
        k.g(name + " " + e[0], { move: [[at, e[2] * sp * 9, 0, E.OUT], [Math.min(1, at + 0.3), e[2] * sp * 0.8, 0]], op: [[Math.max(0, at - 0.02), 0, E.EVEN], [at + 0.02, 78, E.OUT], [Math.min(1, at + 0.34), 42]] }, function () { k.title(s, x, y, width, size, Object.assign({}, q, { c: e[1], like: name })); });
      });
    }
    k.g(name, { fade: [Math.max(0, at - 0.02), at + 0.02] }, function () { k.title(s, x, y, width, size, Object.assign({}, q, { c: col })); });
  }
  function burst(cx, cy, r1, r2, n) { var v = [], i, a, r; for (i = 0; i < n * 2; i++) { a = i * Math.PI / n; r = i % 2 ? r2 : r1; v.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return v; }
  function sticker(k, name, s, cx, cy, r, col, at, seed) {
    k.g(name, { scale: snap(k, at), cycle: jitter(k, seed, 3, 7, -8) }, function () { k.poly(burst(cx, cy, r, r * 0.8, 13), { f: col, s: C.ink, sw: 5, close: 1 }); k.text(s, cx, cy, r * 0.46, { w: 900, c: C.ink, al: "c", mw: r * 1.35, n: "Text" }); });
  }

  D("mm-01-fluted-hook", {
    full: true, stage: STAGE, dur: 2.6, enter: 0.12,
    best: "Opening a reel: music, podcasts, voice notes, anything you listen to.",
    tip: "Glass Ribs sets how fine the fluted glass looks. Put your cover art over the Cover group."
  }, function (k, c, w, h) {
    var n = Math.round(Math.max(6, Math.min(24, num(c.ribCount, 14)))), i, rw = 380 / n, x = 200, y = 120, cw = 1000, ch = 380, meta = parts(c.subcopy);
    floor(k, C.ink);
    k.layer("Player", { shadow: 1 });
    k.g("Player", { rise: [0.02, 0.24, 60] }, function () {
      k.box(x, y, cw, ch, { f: "#17171F", s: C.paper + "/16", sw: 2, rr: 28 });
      k.box(x + 36, y + 36, 308, 308, { f: C.purple, rr: 18 });
      k.oval(x + 260, y + 120, 150, 150, { f: C.pink }); k.dot(x + 190, y + 190, 66, { s: C.paper, sw: 10 }); k.dot(x + 190, y + 190, 16, { f: C.paper });
      k.text(meta[0] || "NOW PLAYING", x + 388, y + 62, 21, { f: "mono", w: 700, c: C.lime, mw: 330, n: "Label" });
      if (meta[1]) { k.text(meta[1], x + cw - 40, y + 62, 21, { f: "mono", c: C.paper + "/60", al: "r", mw: 220, n: "Detail" }); }
      k.text("Midnight drive", x + 388, y + 124, 44, { w: 800, c: C.paper, n: "Song" });
      k.text("Nova Lane", x + 388, y + 172, 24, { c: C.paper + "/60", n: "Artist" });
    });
    k.g("Waveform", { fade: [0.1, 0.24] }, function () {
      for (i = 0; i < 28; i++) { var hh = 28 + 58 * Math.abs(Math.sin(i * 1.7 + 0.4)); k.box(x + 388 + i * 20.4, y + 246 - hh / 2, 11, hh, { f: i < 12 ? C.lime : C.paper + "/45", rr: 5.5, an: { cycle: { at: -rnd(i) * 0.7, s: [[0, [100, 30], E.SINE], [0.2 + rnd(i + 9) * 0.25, [100, 100], E.SINE]], back: 1 } } }); }
    });
    k.g("Timeline", { fade: [0.14, 0.3] }, function () { k.box(x + 388, y + 316, 572, 8, { f: C.paper + "/18", rr: 4 }); k.box(x + 388, y + 316, 572 * 0.44, 8, { f: C.lime, rr: 4, an: { growX: [0.2, 1, "l"] } }); });
    k.layer("Glass");
    k.g("Fluted glass", { move: [[0, -560, 0, E.INOUT], [1, k.fw / 2 + 220, 0]] }, function () {
      var gx = 510, gy = (h - k.fh) / 2 - 4, gh = k.fh + 8;
      k.box(gx, gy, 380, gh, { f: C.paper + "/9", rr: 0 });
      k.box(gx, gy, rw * 0.42, gh, { f: "#FFFFFF/17", rr: 0, rp: [[n, rw, 0], [1, 0, 0]] });
      k.box(gx + rw * 0.72, gy, rw * 0.28, gh, { f: "#000000/42", rr: 0, rp: [[n, rw, 0], [1, 0, 0]] });
      k.box(gx + rw * 0.42, gy, rw * 0.1, gh, { f: C.purple + "/40", rr: 0, rp: [[n, rw, 0], [1, 0, 0]] });
    });
    k.layer("Headline");
    k.g("Headline", null, function () { k.title(c.headline, w / 2, 664, 1300, 170, { al: "c", w: 900, up: 1, max: 1, c: C.paper, fx: { do: "in", by: "l", at: [0.1, 0.4], dy: 190, op: 100 }, mask: 1 }); });
  });

  D("mm-02-fisheye-ransom", {
    full: true, stage: STAGE, dur: 2.8, enter: 0.08,
    best: "The twist after your hook: something is about to be revealed.",
    tip: "Every letter is its own paper cutout. Keep the word under ten letters, and lower Cutout FPS for a rougher, more hand-made shake."
  }, function (k, c, w, h) {
    var tabs = ["best pizza near me", "why does my knee click", "flights to anywhere", "is it too late to learn piano", "how to sleep"], letters = String(c.headline).toUpperCase().split(""), sizes, tot = 0, x, cols = [[C.ink, C.lime], [C.purple, C.paper], [C.pink, C.ink], [C.paper, C.ink], [C.tangerine, C.ink]], hh = 236, s = 1;
    floor(k, C.lime);
    k.layer("Tabs");
    tabs.forEach(function (t, i) {
      var y = 92 + i * 140, tw = 1080 + (2 - Math.abs(i - 2)) * 70, x0 = w / 2 - tw / 2 + (i % 2 ? 26 : -26);
      k.g("Tab " + (i + 1), { slide: [0.02 + i * 0.03, 0.26 + i * 0.03, i % 2 ? 900 : -900, 0], spin: [0.02 + i * 0.03, 0.5, 0, (i - 2) * 2.2], breathe: null }, function () {
        k.box(x0 + 9, y + 9, tw, 108, { f: C.ink, rr: 18 }); k.box(x0, y, tw, 108, { f: C.paper, s: C.ink, sw: 5, rr: 18 });
        k.icon(i % 2 ? "globe" : "search", x0 + 56, y + 54, 38, { c: C.ink, sw: 2.4 }); k.text(t, x0 + 98, y + 54, 36, { w: 600, c: C.ink, mw: tw - 210, n: "Title" }); k.icon("x", x0 + tw - 54, y + 54, 34, { c: C.ink, sw: 2.6 });
      });
    });
    k.layer("Cutouts");
    sizes = letters.map(function (ch) { return ch === " " ? 70 : 128 + k.width(ch, 96, { w: 900 }) * 0.8; });
    sizes.forEach(function (v) { tot += v; }); s = Math.min(1, 1240 / Math.max(1, tot)); x = w / 2 - tot * s / 2;
    letters.forEach(function (ch, i) {
      var cw = sizes[i] * s - 10, q = cols[(i * 2 + (i > 3 ? 1 : 0)) % 5], cx = x + sizes[i] * s / 2, cy = h / 2 + (i % 2 ? 16 : -14), H = hh * Math.max(0.5, s), a = 0.34 + i * Math.min(0.05, 0.4 / letters.length);
      x += sizes[i] * s;
      if (ch === " ") { return; }
      k.g("Letter " + ch, { scale: snap(k, a), cycle: jitter(k, i * 11 + 3, 4, 3.4, i % 2 ? 5 : -6) }, function () {
        var a1 = rnd(i + 1) * 14, a2 = rnd(i + 7) * 14, L = cx - cw / 2, T = cy - H / 2;
        k.poly([[L + 12, T + a1 + 12], [L + cw + 12, T - a2 + 12], [L + cw + 6, T + H + a1 * 0.6 + 12], [L + 16, T + H - a2 * 0.6 + 12]], { f: C.ink + "/85", close: 1 });
        k.poly([[L, T + a1], [L + cw, T - a2], [L + cw - 6, T + H + a1 * 0.6], [L + 4, T + H - a2 * 0.6]], { f: q[0], s: C.ink, sw: 4, close: 1 });
        k.text(ch, cx, cy, 168 * Math.max(0.5, s), { w: 900, c: q[1], al: "c", mw: cw * 0.86, n: "Letter" });
      });
    });
    k.layer("Label");
    k.g("Label", { scale: snap(k, 0.72), cycle: jitter(k, 77, 2, 1.2, -2) }, function () { var wd = k.width(c.subcopy, 30, { f: "mono", w: 700 }) + 64; k.box(w / 2 - wd / 2, 716, wd, 72, { f: C.ink, rr: 0 }); k.text(c.subcopy, w / 2, 752, 30, { f: "mono", w: 700, c: C.lime, al: "c", mw: 1200, n: "Text" }); });
    k.layer("Film burn");
    k.bleed("Film burn", C.tangerine, { op: [[0, 92, E.OUT], [0.14, 0]] });
  });

  D("mm-03-brush-reveal", {
    full: true, stage: STAGE, dur: 2.2, mid: 0.27,
    best: "Dropping the name: a fast brush wipe that lands on your title.",
    tip: "The brush covers the whole frame about a quarter of the way in. End the shot underneath there; the title holds until you cut away."
  }, function (k, c, w, h) {
    var i, n = 6, top = (h - k.fh) / 2, bh = k.fh / n, left = (w - k.fw) / 2, sp = num(c.rgbSplit, 2), d = 1 / fps(k) / k.dur;
    k.g("Brush strokes", null, function () {
      for (i = 0; i < n; i++) {
        var y = top + bh * (i + 0.5), a = 0.01 + (i % 2 ? 0.03 : 0) + i * 0.012, wob = (rnd(i + 2) - 0.5) * bh * 0.5, L = left - bh, R = left + k.fw + bh, keys = [[a, 0, E.HOLD]], q, m = Math.max(3, Math.round(0.19 / d));
        for (q = 1; q <= m; q++) { keys.push([a + d * q, 100 * (1 - Math.pow(1 - q / m, 2)), E.HOLD]); }
        k.poly(i % 2 ? [[R, y + wob, 0, 0, -k.fw * 0.3, wob], [L, y - wob, k.fw * 0.3, wob, 0, 0]] : [[L, y + wob, 0, 0, k.fw * 0.3, -wob], [R, y - wob, -k.fw * 0.3, -wob, 0, 0]], { s: i % 3 === 1 ? C.lime : C.ink, sw: bh * 1.5, cap: 2, an: { cycle: null, draw: [a, a + 0.2, E.OUT] } });
      }
    });
    k.layer("Colour");
    k.bleed("Colour", C.purple, { op: [[0.265, 0, E.HOLD], [0.27, 100]] });
    k.g("Paint splashes", null, function () {
      for (i = 0; i < 9; i++) { var px = w / 2 + (i % 2 ? 1 : -1) * (k.fw / 2 - 20 - rnd(i) * 70), py = 40 + i * 98; k.dot(px, py, 12 + rnd(i + 5) * 40, { f: i % 3 ? C.ink : C.lime, an: { scale: snap(k, 0.28 + i * 0.012) } }); }
    });
    k.layer("Title");
    rgbTitle(k, "Title", c.headline, w / 2, 400, 1330, 190, C.paper, 0.32, sp);
    k.g("Underline", { growX: [0.44, 0.66, "l"] }, function () { k.box(w / 2 - 480, 538, 960, 26, { f: C.lime, rr: 0 }); });
    k.g("Tagline", null, function () { k.text(c.subcopy, w / 2, 624, 36, { f: "mono", w: 700, c: C.paper, al: "c", mw: 1200, fx: { do: "in", by: "w", at: [0.52, 0.78], dy: 24 }, n: "Text" }); });
  });

  D("mm-04-momentum-film", {
    full: true, stage: STAGE, dur: 3.4, enter: 0.05,
    best: "Yearly recaps and big totals: the number the whole reel is about.",
    tip: "The strip flies past and brakes on the middle frame. Swap the photo groups for real screenshots."
  }, function (k, c, w, h) {
    var fw = 860, fh = 540, gap = 46, dx = fw + gap, y = 160, far = dx * 5.3, cols = [C.purple, C.tangerine, C.ink, C.pink, C.blue], left = (w - k.fw) / 2, holes;
    floor(k, C.ink);
    k.layer("Film", {});
    k.g("Film strip", { move: [[0, far, 0, E.OUT], [0.42, -26, 0, E.SINE], [0.5, 0, 0]] }, function () {
      var x0 = w / 2 - dx * 2.5 - far, tw = dx * 5 + far + k.fw;
      holes = Math.ceil(tw / 74);
      k.box(x0, y - 100, tw, fh + 200, { f: "#1B1B24", rr: 0 });
      k.box(x0 + 20, y - 76, 40, 50, { f: C.ink, rr: 9, rp: [[holes, 74, 0], [2, 0, fh + 102]] });
      [-2, -1, 0, 1, 2].forEach(function (i) {
        var x = w / 2 - fw / 2 + i * dx;
        k.box(x, y, fw, fh, { f: cols[i + 2], s: i ? C.paper + "/30" : C.lime, sw: i ? 3 : 9, rr: 16 });
        if (i === -2 || i === 2) { k.photo(x + 40, y + 40, fw - 80, fh - 80, { c: cols[i + 2], c2: C.yellow }); }
        if (i === -1) { [0.4, 0.62, 0.5, 0.84, 0.7, 0.96].forEach(function (v, j) { k.box(x + 90 + j * 118, y + fh - 60 - v * 360, 82, v * 360, { f: C.ink, rr: 10 }); }); }
        if (i === 1) { k.dot(x + fw / 2, y + fh / 2, 150, { s: C.paper, sw: 40 }); k.arc(x + fw / 2, y + fh / 2, 150, 0, 68, { s: C.ink, sw: 40 }); }
      });
    });
    k.layer("Counter");
    k.g("Counter", { zoom: [0.4, 0.56, 82] }, function () { k.title(c.headline, w / 2, h / 2 - 30, fw - 80, 150, { al: "c", w: 900, up: 1, c: C.lime, fx: { do: "count", at: [0.4, 0.84] }, max: 1 }); });
    k.g("Film stamp", { fade: [0.5, 0.62] }, function () { k.text(c.subcopy, w / 2, h / 2 + 116, 30, { f: "mono", w: 700, c: C.yellow, al: "c", mw: fw - 80, n: "Text" }); });
    k.g("Frame marks", { fade: [0.46, 0.6] }, function () { [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (p) { var cx = w / 2 + p[0] * (fw / 2 - 44), cy = h / 2 + p[1] * (fh / 2 - 44); k.poly([[cx - p[0] * 50, cy], [cx, cy], [cx, cy - p[1] * 50]], { s: C.paper + "/70", sw: 5 }); }); });
  });

  D("mm-05-crt-alter-ego", {
    full: true, stage: STAGE, dur: 2.8, enter: 0.05,
    best: "Personality results, player types, year-in-review characters.",
    tip: "Write Split Ratio as 65% DEEP DIVE \u00B7 35% SPIRAL. The bars take their widths from the two numbers."
  }, function (k, c, w, h) {
    var sp = parts(c.subcopy), a = num((String(sp[0]).match(/[\d.]+/) || [50])[0], 50), b = num((String(sp[1] || "").match(/[\d.]+/) || [100 - a])[0], 100 - a), tw = 1180, g = 14, wa = (tw - g) * a / Math.max(1, a + b), wb = tw - g - wa, x = (w - tw) / 2, y = 560, bh = 150;
    floor(k, C.pink);
    k.g("Glitch bars", { op: [[0, 100, E.HOLD], [0.05, 0, E.HOLD], [0.09, 100, E.HOLD], [0.13, 0, E.HOLD], [0.2, 80, E.HOLD], [0.22, 0]] }, function () { [[60, 40, C.yellow], [214, 18, C.ink], [402, 64, C.purple], [610, 24, C.paper], [742, 46, C.yellow]].forEach(function (r) { k.box((w - k.fw) / 2 - 4, r[0], k.fw + 8, r[1], { f: r[2] + "/80", rr: 0 }); }); });
    k.layer("Title");
    rgbTitle(k, "Title", c.headline, w / 2, 290, 1300, 168, C.paper, 0.14, num(c.rgbSplit, 2.4));
    k.layer("Bars");
    k.g("First bar", { growX: [0.36, 0.66, "l"] }, function () { k.box(x, y, wa, bh, { f: C.ink, rr: 16 }); });
    k.g("Second bar", { growX: [0.48, 0.78, "l"] }, function () { k.box(x + wa + g, y, wb, bh, { f: C.yellow, rr: 16 }); });
    [[sp[0], x, wa, C.lime, C.paper, 0.46], [sp[1], x + wa + g, wb, C.ink, C.ink, 0.58]].forEach(function (r, i) {
      var m = String(r[0] || "").match(/^\s*([\d.,]+\s*%?)\s*(.*)$/) || ["", String(r[0] || ""), ""];
      k.g((i ? "Second" : "First") + " value", { fade: [r[5], r[5] + 0.12] }, function () { k.text(m[1], r[1] + 30, y + 52, 62, { w: 900, c: r[3], mw: r[2] - 50, fx: { do: "count", at: [r[5], r[5] + 0.28] }, n: "Number" }); if (m[2]) { k.text(m[2], r[1] + 32, y + 112, 25, { f: "mono", w: 700, c: r[4], mw: r[2] - 50, n: "Label" }); } });
    });
    k.layer("Screen lines");
    k.g("Screen lines", { op: [[0, 100, E.EVEN], [0.24, 100, E.OUT], [0.4, 34]] }, function () { k.box((w - k.fw) / 2 - 4, (h - k.fh) / 2, k.fw + 8, 3, { f: C.ink + "/34", rr: 0, rp: [[1, 1, 0], [Math.ceil(k.fh / 8), 0, 8]] }); });
    k.g("Rolling band", { drift: [0, k.fh + 260, 1.7] }, function () { k.box((w - k.fw) / 2 - 4, (h - k.fh) / 2 - 240, k.fw + 8, 200, { f: "#FFFFFF/7", rr: 0 }); });
  });

  D("mm-06-award-tickets", {
    full: true, stage: STAGE, dur: 3, enter: 0.05,
    best: "Awards, badges and achievements people want to screenshot.",
    tip: "Hero Award is the middle ticket. Separate the other two with a dot in Secondary Awards."
  }, function (k, c, w, h) {
    var side = parts(c.subcopy), T = [[side[0] || "NIGHT OWL", C.lime, C.ink, -452, 26, -8, 0.06], [side[1] || "FAST THINKER", C.ink, C.yellow, 452, 40, 7, 0.18], [c.headline, C.purple, C.paper, 0, -10, -1.5, 0.32]], tw = 436, th = 560;
    floor(k, C.paper);
    k.g("Dots", null, function () { k.grid((w - k.fw) / 2 + 30, (h - k.fh) / 2 + 30, Math.ceil(k.fw / 60), Math.ceil(k.fh / 60), 60, 60, 5, { f: C.ink + "/13" }); });
    T.forEach(function (t, i) {
      var cx = w / 2 + t[3], cy = h / 2 + t[4], L = cx - tw / 2, U = cy - th / 2;
      k.layer("Ticket " + (i + 1), {});
      k.g("Ticket " + (i + 1), { move: [[t[6], t[3] ? t[3] * 1.4 : 0, 980, E.OUT], [t[6] + 0.26, 0, 0]], rot: [[t[6], t[5] + (i % 2 ? 34 : -30), E.OUT], [t[6] + 0.3, t[5]]] }, function () {
        k.box(L + 14, U + 14, tw, th, { f: C.ink, rr: 26 }); k.box(L, U, tw, th, { f: t[1], s: C.ink, sw: 6, rr: 26 });
        k.dot(L, U + 390, 27, { f: C.paper, s: C.ink, sw: 6 }); k.dot(L + tw, U + 390, 27, { f: C.paper, s: C.ink, sw: 6 });
        k.line(L + 42, U + 390, L + tw - 42, U + 390, { s: t[2] + "/60", sw: 5, dash: [14, 12] });
        k.text("AWARD 0" + (i === 2 ? 1 : i + 2), L + 40, U + 56, 24, { f: "mono", w: 700, c: t[2], n: "Number" }); k.icon(["moon", "bolt", "star"][i], L + tw - 58, U + 56, 40, { c: t[2] });
        k.title(t[0], L + 40, U + 220, tw - 80, 74, { w: 900, up: 1, lh: 1.0, max: 3, c: t[2] });
        [6, 14, 8, 4, 18, 8, 12, 5, 16, 7, 10, 4, 14, 8, 6, 12].reduce(function (x, bw) { k.box(x, U + 430, bw, 84, { f: t[2], rr: 0 }); return x + bw + 9; }, L + 40);
      });
    });
    k.layer("Stickers");
    sticker(k, "Wow sticker", "WOW", w / 2 + 268, 150, 104, C.tangerine, 0.62, 5);
    sticker(k, "New sticker", "TOP 1%", w / 2 - 292, 704, 92, C.yellow, 0.72, 23);
  });

  D("mm-07-roast-shatter", {
    full: true, stage: STAGE, dur: 3, enter: 0.04,
    best: "Choosing a level, mode or plan, with the last one breaking the screen.",
    tip: "Pill Modes takes three words split by dots. The shards are single shapes, so you can recolor or slow them down."
  }, function (k, c, w, h) {
    var m = parts(c.subcopy).slice(0, 3), pw = 1120, ph = 178, x = (w - pw) / 2, y = 126, sg, cx, cy = 560, i, a, b, r, S = 12;
    while (m.length < 3) { m.push(["GENTLE", "SARCASTIC", "SAVAGE"][m.length]); }
    sg = (pw - 24) / 3; cx = w / 2;
    floor(k, C.paper);
    k.bleed("Second colour", C.yellow, { op: [[0.28, 0, E.OUT], [0.34, 100]] });
    k.bleed("Third colour", C.tangerine, { op: [[0.55, 0, E.OUT], [0.58, 100]] });
    k.layer("Selector");
    k.g("Selector", { drop: [0, 0.16, 80] }, function () {
      k.box(x + 10, y + 12, pw, ph, { f: C.ink, r: "pill" }); k.box(x, y, pw, ph, { f: "#17171F", s: C.ink, sw: 6, r: "pill" });
    });
    k.g("Thumb", { fade: [0.04, 0.14], move: [[0.26, 0, 0, E.WHIP], [0.36, sg, 0, E.EVEN], [0.52, sg, 0, E.WHIP], [0.6, sg * 2, 0]] }, function () { k.box(x + 12, y + 12, sg, ph - 24, { f: C.lime, r: "pill" }); });
    m.forEach(function (t, j) {
      var on = [[0, 0.3], [0.31, 0.55], [0.56, 1.1]][j], tx = x + 12 + sg * (j + 0.5);
      k.g("Mode " + (j + 1), { drop: [0.02, 0.18, 80] }, function () { k.text(t, tx, y + ph / 2, 42, { w: 900, up: 1, c: C.paper, al: "c", mw: sg - 60, n: "Text" }); });
      k.g("Mode " + (j + 1) + " picked", { op: j === 0 ? [[0.12, 0, E.OUT], [0.16, 100, E.EVEN], [on[1] - 0.02, 100, E.OUT], [on[1], 0]] : (j === 2 ? [[on[0], 0, E.OUT], [on[0] + 0.03, 100]] : [[on[0], 0, E.OUT], [on[0] + 0.03, 100, E.EVEN], [on[1] - 0.02, 100, E.OUT], [on[1], 0]]) }, function () { k.text(t, tx, y + ph / 2, 42, { w: 900, up: 1, c: C.ink, al: "c", mw: sg - 60, like: "Mode " + (j + 1), n: "Text" }); });
    });
    k.layer("Cracks");
    k.g("Cracks", { op: [[0.6, 100, E.EVEN], [0.9, 100, E.OUT], [1, 40]] }, function () {
      for (i = 0; i < S; i++) { a = i / S * Math.PI * 2 + 0.2 + rnd(i) * 0.24; r = 260 + rnd(i + 4) * 200; k.poly([[cx, cy], [cx + Math.cos(a) * r * 0.45 + 14, cy + Math.sin(a) * r * 0.45 - 10], [cx + Math.cos(a + 0.09) * r, cy + Math.sin(a + 0.09) * r], [cx + Math.cos(a) * 1500, cy + Math.sin(a) * 1500]], { s: C.paper, sw: 6, an: { draw: [0.58, 0.7, E.OUT] } }); }
    });
    k.g("Shards", null, function () {
      for (i = 0; i < S; i++) {
        a = i / S * Math.PI * 2 + 0.2; b = (i + 0.8) / S * Math.PI * 2 + 0.2; r = 90 + rnd(i + 8) * 90;
        k.poly([[cx + Math.cos(a) * r, cy + Math.sin(a) * r], [cx + Math.cos(b) * (r + 60), cy + Math.sin(b) * (r + 60)], [cx + Math.cos((a + b) / 2) * (r + 210), cy + Math.sin((a + b) / 2) * (r + 210)]], { f: (i % 3 ? C.paper : C.yellow) + "/85", s: C.ink, sw: 4, close: 1, an: { move: [[0.59, 0, 0, E.OUT], [0.95, Math.cos(a) * (560 + rnd(i) * 420), Math.sin(a) * (560 + rnd(i) * 420)]], rot: [[0.59, 0, E.OUT], [0.95, (rnd(i + 3) - 0.5) * 420]], op: [[0.58, 0, E.HOLD], [0.59, 100, E.EVEN], [0.8, 100], [0.96, 0]] } });
      }
    });
    k.layer("Word");
    [["Word shadow", 16, C.ink], ["Word", 0, C.lime]].forEach(function (q, j) {
      k.g(q[0], { scale: snap(k, 0.6), cycle: jitter(k, 31, 5, 1.6, -4) }, function () { k.title(c.headline, w / 2 + q[1], cy + q[1], 1240, 270, { al: "c", w: 900, up: 1, max: 1, c: q[2], like: j ? null : "Word" }); }, { pv: [w / 2, cy] });
    });
  });

  D("mm-08-punchline-crt", {
    full: true, stage: STAGE, dur: 2.8, enter: 0.03,
    best: "Landing the joke, the shocking stat or the one-line verdict.",
    tip: "Long lines wrap onto three rows. The camera shake is keyframed on the Punchline group, so you can turn it down."
  }, function (k, c, w, h) {
    var lines, st = String(c.subcopy), sw = k.width(st, 30, { f: "mono", w: 700 }) + 118, bx = 1150, bh = 440, x = (w - bx) / 2, y = 250;
    var shake = { scale: [[0, 190, E.IN], [0.13, 96, E.OUT], [0.2, 100]], fade: [0, 0.06], move: [[0.13, 0, 0, E.EVEN], [0.15, 16, -12, E.EVEN], [0.17, -14, 9, E.EVEN], [0.19, 9, 7, E.EVEN], [0.215, -5, -4, E.EVEN], [0.24, 0, 0]] };
    floor(k, C.tangerine);
    k.g("Sun rays", { turn: [40, 360] }, function () { for (var i = 0; i < 12; i++) { var a = i * Math.PI / 6; k.poly([[w / 2, h / 2], [w / 2 + Math.cos(a) * 2600, h / 2 + Math.sin(a) * 2600], [w / 2 + Math.cos(a + 0.26) * 2600, h / 2 + Math.sin(a + 0.26) * 2600]], { f: C.yellow + "/22", close: 1 }); } }, { pv: [w / 2, h / 2] });
    k.layer("Card");
    k.g("Punchline card", Object.assign({ rot: [[0, -10, E.OUT], [0.2, -3]] }, shake), function () { k.box(x + 18, y + 20, bx, bh, { f: C.ink + "/45", rr: 26 }); k.box(x, y, bx, bh, { f: C.ink, rr: 26 }); k.box(x + 20, y + 20, bx - 40, bh - 40, { s: C.lime, sw: 5, rr: 14 }); }, { pv: [w / 2, y + bh / 2] });
    k.g("Punchline", Object.assign({ rot: [[0, -10, E.OUT], [0.2, -3]] }, shake), function () { lines = k.title(c.headline, w / 2, y + bh / 2, bx - 130, 104, { al: "c", w: 900, up: 1, max: 3, lh: 1.04, c: C.paper }); }, { pv: [w / 2, y + bh / 2] });
    k.layer("Camera overlay");
    k.g("Viewfinder", { fade: [0.22, 0.32] }, function () { [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (p) { var cx = w / 2 + p[0] * 660, cy = h / 2 + p[1] * 390; k.poly([[cx - p[0] * 70, cy], [cx, cy], [cx, cy - p[1] * 70]], { s: C.ink, sw: 8 }); }); });
    k.g("Timestamp", { scale: snap(k, 0.3) }, function () { k.box(w / 2 + 610 - sw, 72, sw, 78, { f: C.ink, rr: 12 }); k.text(st, w / 2 + 610 - sw + 78, 111, 30, { f: "mono", w: 700, c: C.lime, n: "Text" }); }, { pv: [w / 2 + 610 - sw / 2, 111] });
    k.g("Record light", { cycle: { at: 0.31 * k.dur, o: [[0, 100, E.HOLD], [0.5, 0, E.HOLD], [1, 100, E.HOLD]] } }, function () { k.dot(w / 2 + 610 - sw + 44, 111, 13, { f: C.pink, an: { fade: [0.3, 0.34] } }); });
    k.g("Caption", { rise: [0.42, 0.6, 20] }, function () { k.text("CASE CLOSED", w / 2 - 610, h - 74, 30, { f: "mono", w: 700, c: C.ink, n: "Text" }); });
  });

  D("mm-09-proof-hud", {
    full: true, stage: STAGE, dur: 3, enter: 0.05,
    best: "Backing up a claim: activity by hour, uptime, usage patterns.",
    tip: "The clock shows 24 bars, one per hour, with the busy hours in lime. Clock Peak is the line under it."
  }, function (k, c, w, h) {
    var cx = 370, cy = 392, r1 = 132, r2 = 268, v = [92, 100, 84, 66, 40, 22, 16, 20, 34, 46, 50, 44, 38, 46, 52, 48, 40, 44, 56, 62, 58, 66, 74, 86], sub = parts(c.subcopy), rx = 764, i, bw = Math.min(600, k.width(String(c.headline), 40, { w: 900 }) + 90);
    floor(k, C.blue);
    k.g("Grid", { fade: [0, 0.2] }, function () { k.grid((w - k.fw) / 2 + 10, (h - k.fh) / 2 + 10, Math.ceil(k.fw / 70), Math.ceil(k.fh / 70), 70, 70, 4, { f: C.paper + "/22" }); });
    k.g("Dial", { zoom: [0, 0.2, 80] }, function () { k.dot(cx, cy, r2 + 34, { s: C.paper + "/45", sw: 3 }); k.dot(cx, cy, r1 - 18, { s: C.paper + "/45", sw: 3 }); });
    [0, 1, 2, 3].forEach(function (q) {
      k.g("Hours " + (q * 6) + " to " + (q * 6 + 6), null, function () {
        for (i = q * 6; i < q * 6 + 6; i++) { var a = i / 24 * Math.PI * 2 - Math.PI / 2, L = r1 + (r2 - r1) * v[i] / 100; k.line(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, cx + Math.cos(a) * L, cy + Math.sin(a) * L, { s: v[i] > 80 ? C.lime : C.paper + "/75", sw: 19, cap: 1, an: { draw: [0.1 + i * 0.012, 0.3 + i * 0.012, E.OUT] } }); }
      });
    });
    k.g("Hand", { rot: [[0.1, -200, E.OUT], [0.62, 25]], fade: [0.1, 0.16] }, function () { k.line(cx, cy, cx, cy - 96, { s: C.lime, sw: 9 }); }, { pv: [cx, cy] });
    k.g("Dial centre", null, function () { k.dot(cx, cy, 17, { f: C.paper }); ["12", "6", "12", "18"].forEach(function (t, j) { var a = j * Math.PI / 2 - Math.PI / 2; k.text(["0", "6", "12", "18"][j], cx + Math.cos(a) * (r2 + 64), cy + Math.sin(a) * (r2 + 58), 25, { f: "mono", w: 700, c: C.paper, al: "c", n: "Hour " + (j * 6) }); }); });
    k.g("Clock label", { rise: [0.4, 0.56, 16] }, function () { k.text(sub.join("  "), cx, 786, 27, { f: "mono", w: 700, c: C.lime, al: "c", mw: 640, n: "Text" }); });
    k.layer("Proof");
    k.g("Proof badge", { scale: snap(k, 0.34) }, function () { k.box(rx, 130, bw, 108, { f: C.lime, r: "pill" }); k.text(c.headline, rx + bw / 2, 184, 40, { w: 900, up: 1, c: C.ink, al: "c", mw: bw - 60, n: "Text" }); }, { pv: [rx + bw / 2, 184] });
    k.g("Crosshair", { scale: [[0.2, 220, E.OUT], [0.4, 100]], fade: [0.2, 0.3] }, function () { [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (p) { var x = rx + bw / 2 + p[0] * (bw / 2 + 28), y = 184 + p[1] * 84; k.poly([[x - p[0] * 40, y], [x, y], [x, y - p[1] * 40]], { s: C.paper, sw: 6 }); }); }, { pv: [rx + bw / 2, 184] });
    k.list([["Pages opened", "4,812"], ["Busiest hour", "01:40"], ["Longest streak", "19 days"]], "Fact", { at: 0.46, step: 0.08, len: 0.18, in: "right", d: 60 }, function (f, j, a, b) { var y = 340 + j * 140; k.line(rx, y + 98, rx + 580, y + 98, { s: C.paper + "/40", sw: 3, cap: 1 }); k.text(f[0], rx, y + 40, 30, { c: C.paper, w: 600, n: "Label" }); k.text(f[1], rx + 580, y + 40, 62, { w: 900, c: C.paper, al: "r", mw: 330, fx: j === 1 ? null : { do: "count", at: [a, Math.min(1, b + 0.16)] }, n: "Value" }); });
  });

  D("mm-10-privacy-slicer", {
    full: true, stage: STAGE, dur: 4, enter: 0.04,
    best: "Explaining privacy in seconds: what you keep and what you throw away.",
    tip: "Trimmed Domain is all that survives the cut. List your promises in Privacy Stamps, split by dots."
  }, function (k, c, w, h) {
    var url = String(c.headline), rest = "/search?q=why+am+i+awake", s = 46, uw = k.width(url, s, { f: "mono", w: 700 }), full = uw + k.width(rest, s, { f: "mono", w: 700 }), x = Math.max(60, (w - full - 90) / 2), y = 92, H = 128, cut = x + 45 + uw + 14, st = parts(c.subcopy).slice(0, 3), sw = Math.min(410, 1240 / st.length - 20), rw = x + full + 90 - cut;
    floor(k, C.yellow);
    k.g("Kept address", { rise: [0, 0.12, 60] }, function () { k._corners(x, y, cut - x, H, [22, 0, 0, 22], { f: C.ink }); k.text(url, x + 45, y + H / 2, s, { f: "mono", w: 700, c: C.lime, n: "Domain" }); });
    k.g("Cut address", { move: [[0, 0, 60, E.OUT], [0.12, 0, 0, E.EVEN], [0.24, 0, 0, E.IN], [0.46, 160, k.fh * 0.62 + 420]], fade: [0, 0.07], rot: [[0.24, 0, E.IN], [0.42, 28]] }, function () { k._corners(cut, y, rw, H, [0, 22, 22, 0], { f: C.ink }); k.text(rest, cut + 2, y + H / 2, s, { f: "mono", w: 700, c: C.paper + "/70", mw: rw - 30, n: "Path" }); });
    k.layer("Blade");
    k.g("Blade", { move: [[0.1, 0, -k.fh * 0.5 - 420, E.IN], [0.23, 0, 0, E.EVEN], [0.3, 0, 0, E.IN], [0.46, 0, -k.fh * 0.5 - 420]] }, function () { k.poly([[cut - 9, y - 260], [cut + 9, y - 260], [cut + 9, y + H + 26], [cut, y + H + 52], [cut - 9, y + H + 26]], { f: C.pink, s: C.ink, sw: 4, close: 1 }); k.box(cut - 60, y - 330, 120, 76, { f: C.ink, rr: 14 }); });
    k.layer("Stamps");
    st.forEach(function (t, i) {
      var cx = w / 2 + (i - (st.length - 1) / 2) * (sw + 26), cy = 390;
      k.g("Stamp " + (i + 1), { scale: snap(k, 0.36 + i * 0.07), cycle: jitter(k, 50 + i * 9, 2, 1, (i - 1) * 4 - 1) }, function () { k.box(cx - sw / 2, cy - 74, sw, 148, { f: C.yellow, s: C.ink, sw: 9, rr: 16 }); k.box(cx - sw / 2 + 14, cy - 60, sw - 28, 120, { s: C.ink, sw: 3, rr: 8 }); k.text(t, cx, cy, 34, { w: 900, up: 1, c: C.ink, al: "c", mw: sw - 60, n: "Text" }); });
    });
    k.layer("Health card");
    k.g("Sensitive site", { rise: [0.52, 0.64, 60] }, function () { k.box(190, 560, 1020, 190, { f: C.paper, s: C.ink, sw: 6, rr: 26 }); k.icon("heart", 280, 655, 72, { c: C.pink, sw: 2.6 }); k.text("Health sites", 350, 632, 48, { w: 800, c: C.ink, n: "Title" }); k.bars(350, 676, [420], 16, 10, { f: C.ink + "/22" }); });
    k.g("Private cover", { slide: [0.68, 0.82, 1300, 0, E.INOUT] }, function () { k.box(190, 560, 1020, 190, { f: C.ink, rr: 26 }); k.icon("lock", 300, 655, 78, { c: C.lime, sw: 2.6 }); k.text("PRIVATE", 372, 640, 60, { w: 900, c: C.lime, n: "Title" }); k.text("hidden automatically", 374, 696, 27, { f: "mono", w: 600, c: C.paper + "/75", n: "Detail" }); });
  });

  D("mm-11-share-cards", {
    full: true, stage: STAGE, dur: 3, enter: 0.05,
    best: "Showing that results are made to be posted: story, post and feed sizes.",
    tip: "Toggle State and Redacted Label tell the privacy story. The three cards are separate layers, ready for real designs."
  }, function (k, c, w, h) {
    var cy = 356, K = [["9:16", 300, 520, -404, -11, C.pink, C.ink, 0.08], ["4:5", 380, 476, 410, 11, C.yellow, C.ink, 0.12], ["1:1", 470, 470, 0, 0, C.ink, C.paper, 0.02]], st = String(c.headline), on = /\bon\b/i.test(st), wd = Math.max(560, k.width(st, 36, { w: 800 }) + 220);
    floor(k, C.purple);
    k.g("Halo", { zoom: [0, 0.4, 60] }, function () { k.dot(w / 2, cy, 420, { s: C.paper + "/16", sw: 70 }); });
    K.forEach(function (q, i) {
      var L = w / 2 - q[1] / 2, T = cy - q[2] / 2;
      k.layer("Card " + q[0], { shadow: 1 });
      k.g("Card " + q[0], { move: [[q[7], 0, 760, E.OUT], [q[7] + 0.2, 0, 0, E.INOUT], [q[7] + 0.42, q[3], Math.abs(q[4]) * 2, E.OUT]], rot: [[q[7] + 0.2, 0, E.INOUT], [q[7] + 0.42, q[4]]] }, function () {
        k.box(L, T, q[1], q[2], { f: q[5], rr: 30 });
        k.text(q[0], L + 34, T + 46, 26, { f: "mono", w: 700, c: q[6], n: "Size" });
        if (i === 2) { k.text("My top category", w / 2, T + 150, 29, { c: C.paper + "/75", al: "c", n: "Small text" }); k.text("482 min", w / 2, T + 226, 84, { w: 900, c: C.lime, al: "c", fx: { do: "count", at: [0.3, 0.6] }, n: "Number" }); }
        else { k.dot(w / 2, T + q[2] * 0.42, 78, { s: q[6], sw: 22 }); k.box(L + 34, T + q[2] - 120, q[1] - 68, 26, { f: q[6], rr: 13 }); k.box(L + 34, T + q[2] - 76, (q[1] - 68) * 0.6, 18, { f: q[6] + "/60", rr: 9 }); }
      });
    });
    k.layer("Site name");
    k.g("Hidden name", { op: [[0.34, 0, E.OUT], [0.4, 100, E.EVEN], [0.66, 100, E.OUT], [0.7, 0]] }, function () { k.box(w / 2 - 190, cy + 116, 380, 58, { f: C.paper + "/16", rr: 12 }); k.bars(w / 2 - 160, cy + 134, [320], 22, 10, { f: C.paper + "/70" }); });
    k.g("Neutral name", { pop: [0.69, 0.82, 70] }, function () { k.box(w / 2 - 205, cy + 116, 410, 58, { f: C.lime, rr: 12 }); k.text(c.subcopy, w / 2, cy + 145, 25, { w: 700, c: C.ink, al: "c", mw: 380, n: "Text" }); });
    k.g("Switch bar", { rise: [0.3, 0.46, 60] }, function () { k.box(w / 2 - wd / 2, 698, wd, 106, { f: C.ink, r: "pill" }); k.text(st, w / 2 - wd / 2 + 48, 751, 36, { w: 800, c: C.paper, mw: wd - 220, n: "Text" }); });
    k.g("Switch", { rise: [0.3, 0.46, 60] }, function () { k.box(w / 2 + wd / 2 - 142, 719, 112, 64, { f: on ? C.lime : C.paper + "/30", r: "pill" }); });
    k.g("Switch knob", { move: [[0.3, on ? -48 : 48, 60, E.OUT], [0.46, on ? -48 : 48, 0, E.EVEN], [0.62, on ? -48 : 48, 0, E.INOUT], [0.7, 0, 0]], fade: [0.3, 0.4] }, function () { k.dot(w / 2 + wd / 2 - 142 + (on ? 80 : 32), 751, 25, { f: C.paper }); });
    k.cursor([[0.44, w / 2 + wd / 2 + 60, 850], [0.6, w / 2 + wd / 2 - 78, 762], [0.76, w / 2 + wd / 2 - 78, 762], [0.96, w / 2 + wd / 2 + 40, 840]], { click: 0.62, size: 1.5, ring: 60 });
  });

  D("mm-12-cta-split", {
    full: true, stage: STAGE, dur: 2.8, enter: 0.05,
    best: "Giving people two ways to start: install it, or bring a file.",
    tip: "Left CTA is the button in the permission box. Right Drop Label sits under the file that falls into place."
  }, function (k, c, w, h) {
    var L = (w - k.fw) / 2 - 10, R = L + k.fw + 20, T = (h - k.fh) / 2 - 10, B = T + k.fh + 20, tall = k.fh > k.fw, lx = tall ? w / 2 : 330, ly = tall ? h / 2 - 420 : h / 2, rx = tall ? w / 2 : 1050, ry = tall ? h / 2 + 420 : h / 2, bw = 380;
    floor(k, C.ink);
    k.g("Split", tall ? { slide: [0, 0.3, 0, k.fh * 0.6, E.INOUT] } : { slide: [0, 0.3, k.fw * 0.6, 0, E.INOUT] }, function () { k.poly(tall ? [[L, h / 2 + 90], [R, h / 2 - 90], [R, B], [L, B]] : [[w / 2 + 90, T], [R, T], [R, B], [w / 2 - 90, B]], { f: C.paper, close: 1 }); });
    k.g("Divider", null, function () { k.poly(tall ? [[L, h / 2 + 90], [R, h / 2 - 90]] : [[w / 2 + 90, T], [w / 2 - 90, B]], { s: C.lime, sw: 16, cap: 1, an: { draw: [0.2, 0.44, E.INOUT] } }); });
    k.layer("Permission", { shadow: 1 });
    k.g("Permission box", { pop: [0.16, 0.34, 80] }, function () {
      k.box(lx - 260, ly - 200, 520, 400, { f: "#1B1B24", s: C.paper + "/22", sw: 3, rr: 28 });
      k.box(lx - 220, ly - 160, 78, 78, { f: C.purple, rr: 20 }); k.icon("puzzle", lx - 181, ly - 121, 46, { c: C.paper });
      k.text("Add to browser?", lx - 120, ly - 138, 33, { w: 800, c: C.paper, mw: 350, n: "Title" }); k.text("Reads history on this device", lx - 120, ly - 98, 21, { c: C.paper + "/65", mw: 350, n: "Detail" });
      k.icon("check", lx - 206, ly - 32, 26, { c: C.lime, sw: 3 }); k.text("Nothing is uploaded", lx - 180, ly - 32, 25, { c: C.paper, n: "Point 1" });
      k.icon("check", lx - 206, ly + 14, 26, { c: C.lime, sw: 3 }); k.text("Remove it any time", lx - 180, ly + 14, 25, { c: C.paper, n: "Point 2" });
    });
    k.g("Allow button", { pop: [0.26, 0.42, 80], press: 0.58 }, function () { k.box(lx - bw / 2, ly + 66, bw, 98, { f: C.lime, rr: 20 }); k.text(c.headline, lx, ly + 115, 42, { w: 900, up: 1, c: C.ink, al: "c", mw: bw - 60, n: "Label" }); });
    k.g("Click wave", { scale: [[0.59, 40, E.OUT], [0.78, 130]], op: [[0.58, 0, E.HOLD], [0.59, 90, E.OUT], [0.78, 0]] }, function () { k.box(lx - bw / 2 - 20, ly + 46, bw + 40, 138, { s: C.lime, sw: 8, rr: 34 }); });
    k.layer("Drop zone");
    k.g("Drop zone", { fade: [0.24, 0.4] }, function () { k.box(rx - 230, ry - 210, 460, 420, { f: C.ink + "/5", s: C.ink, sw: 6, rr: 30, dash: [22, 16] }); k.text(c.subcopy, rx, ry + 146, 32, { w: 900, up: 1, c: C.ink, al: "c", mw: 400, n: "Label" }); });
    k.g("File", { move: [[0.36, 90, -760, E.IN], [0.62, 0, 0, E.OUT], [0.68, 0, -34, E.IN], [0.75, 0, 0]], rot: [[0.36, 28, E.IN], [0.62, -5, E.OUT], [0.75, 0]] }, function () { k.poly([[rx - 100, ry - 160], [rx + 50, ry - 160], [rx + 100, ry - 110], [rx + 100, ry + 90], [rx - 100, ry + 90]], { f: C.purple, s: C.ink, sw: 6, close: 1 }); k.poly([[rx + 50, ry - 160], [rx + 50, ry - 110], [rx + 100, ry - 110]], { f: C.pink, s: C.ink, sw: 6, close: 1 }); [0, 1, 2, 3].forEach(function (i) { k.box(rx - 12 + (i % 2 ? 0 : -14), ry - 140 + i * 22, 18, 14, { f: C.paper, rr: 3 }); }); k.text(".ZIP", rx, ry + 22, 58, { w: 900, c: C.paper, al: "c", n: "Type" }); });
    k.g("Landed", { scale: snap(k, 0.8) }, function () { k.dot(rx + 104, ry - 164, 42, { f: C.lime, s: C.ink, sw: 6 }); k.icon("check", rx + 104, ry - 164, 50, { c: C.ink, sw: 3.4 }); });
    k.cursor([[0.36, lx + 230, ly + 330], [0.56, lx + 70, ly + 130], [0.7, lx + 70, ly + 130], [0.92, lx + 180, ly + 260]], { click: 0.58, size: 1.7, ring: 74 });
  });

  D("mm-13-end-card", {
    full: true, stage: STAGE, dur: 3.2, enter: 0.05,
    best: "The last frame of the reel: name, line, one thing to do.",
    tip: "The button text is a normal text layer. Swap it for your address or Out now."
  }, function (k, c, w, h) {
    floor(k, C.ink);
    k.g("Glow", { breathe: [92, 112, 2.2] }, function () { k.oval(w / 2, h / 2 - 40, 1200, 520, { f: C.purple + "/42" }); }, { blur: 200 });
    k.layer("Card");
    k.g("Wordmark", null, function () { k.title(c.headline, w / 2, 316, 1330, 200, { al: "c", w: 900, up: 1, max: 1, c: C.paper, fx: { do: "in", by: "c", at: [0.04, 0.36], dy: 220, op: 100 }, mask: 1 }); });
    k.g("Underline", { growX: [0.24, 0.48, "l"] }, function () { k.box(w / 2 - 560, 444, 1120, 24, { f: C.lime, rr: 0 }); });
    k.g("Subtitle", null, function () { k.text(c.subcopy, w / 2, 540, 50, { w: 600, c: C.paper, al: "c", mw: 1200, fx: { do: "in", by: "w", at: [0.36, 0.58], dy: 30 }, n: "Text" }); });
    k.g("Button", { pop: [0.56, 0.72, 60] }, function () { k.box(w / 2 - 210, 632, 420, 112, { f: C.lime, r: "pill" }); k.text("GO READ IT", w / 2 - 26, 689, 40, { w: 900, c: C.ink, al: "c", n: "Label" }); k.icon("right", w / 2 + 146, 689, 46, { c: C.ink, sw: 3.2, an: { cycle: { p: [[0, [0, 0], E.SINE], [0.6, [16, 0], E.SINE]], back: 1 } } }); });
    k.g("Film marks", { cycle: { o: [[0, 26, E.HOLD], [0.13, 60, E.HOLD], [0.21, 30, E.HOLD], [0.42, 72, E.HOLD], [0.5, 26, E.HOLD], [0.9, 26, E.HOLD]] } }, function () { k.line(w * 0.13, (h - k.fh) / 2, w * 0.13, (h + k.fh) / 2, { s: C.paper + "/30", sw: 2, cap: 1 }); k.dot(w * 0.82, 120, 5, { f: C.paper + "/70" }); k.dot(w * 0.24, 720, 4, { f: C.paper + "/70" }); k.line(w * 0.71, 640, w * 0.72, 700, { s: C.paper + "/50", sw: 2 }); });
  });
});
