/*
 * More full-frame backgrounds and transitions, sound cues, and moves for the
 * user's own layers.
 * Drawn with the kit in core/saas-parts.js: card pixels, origin top left,
 * motion times as fractions of the template's length.
 */
(function (root, factory) {
  factory(typeof window !== "undefined" && window.document ? window.MF.saasParts : require("../saas-parts.js"));
})(this, function (P) {
  "use strict";

  var A = P.add, E = P.EASE;

  function num(v, d) { v = Number(v); return isNaN(v) ? d : v; }
  function lim(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function rnd(i) { var x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }
  function unit(w, h) { return Math.min(w, h) / 1080; }
  function speed(c) { return Math.max(0.2, num(c.driftSpeed, 1)); }
  /* The coloured floor, left out when the panel's Transparent switch is on. */
  function base(k, w, h) { if (!k.set.transparentBg) { k.g("Backdrop", null, function () { k.box(-4, -4, w + 8, h + 8, { f: "bg", rr: 0 }); }); } }
  function glow(k, name, x, y, r, col, an) { k.g(name, an, function () { k.oval(x, y, r * 2, r * 1.7, { f: col }); }, { blur: r * 0.55 }); }

  var SPEED = ["driftSpeed", "Speed", 1, 0.3, 2.5, 0.1];

  /* ---------- Backgrounds ---------- */

  function bg(d, best, tip, dur, fn) {
    d.cat = "backgrounds"; d.move = "fade"; d.ease = "sine"; d.style = "Background"; d.loop = true; d.dur = dur;
    A(d, { full: true, dur: dur, best: best, tip: tip }, fn);
  }

  bg({ id: "bg-soft-waves", name: "Soft Waves", tags: ["background", "waves", "calm", "water", "loop"], pop: true,
    desc: "Layers of filled waves roll along the lower edge in your brand colors and leave the upper half free.",
    controls: [["waveHeight", "Wave Height", 34, 10, 70, 1, "%"], ["waveCount", "Layers", 4, 2, 6, 1], SPEED] },
  "Headlines, intros and calm explanations.", "Keep your text in the upper half; the waves stay in the lower part. Wave Height moves their top edge.", 4,
  function (k, c, w, h) {
    var n = Math.round(lim(num(c.waveCount, 4), 1, 7)), top = h * (1 - lim(num(c.waveHeight, 34), 5, 90) / 100), sp = speed(c), i, u = unit(w, h);
    base(k, w, h);
    glow(k, "Glow", w * 0.5, h * 0.95, 620 * u, "primary/30", { breathe: [90, 110, 4] });
    for (i = 0; i < n; i++) {
      (function (j) {
        var L = w * (0.62 + 0.16 * (j % 3)), a = 46 * u * (1.1 - j * 0.1), y = top + (h - top) * j / (n + 0.6), pts = [], m = Math.ceil(w / L) + 2, q, dir = j % 2 ? 1 : -1, hx = L / 2 * 0.3642;
        k.layer("Wave " + (j + 1));
        k.g("Wave " + (j + 1), { drift: [dir * L, 0, (9 + j * 2) / sp] }, function () {
          for (q = -2; q <= m * 2; q++) { pts.push([q * L / 2, y + (q % 2 ? a : -a), -hx, 0, hx, 0]); }
          pts.push([pts[pts.length - 1][0], h + 20, 0, 0, 0, 0], [pts[0][0], h + 20, 0, 0, 0, 0]);
          k.poly(pts, { f: ["primary", "secondary", "violet", "primary", "secondary", "violet"][j] + "/" + Math.round(26 + 30 * j / Math.max(1, n - 1)), close: 1 });
        });
      })(i);
    }
  });

  bg({ id: "bg-light-rays", name: "Light Rays", tags: ["background", "light", "rays", "beam", "stage"], pop: true,
    desc: "Soft beams fan out from one corner and sway slowly, like light through a window.",
    controls: [["rayCount", "Rays", 7, 3, 12, 1], ["fromSide", "From", ["left", "right", "middle"]], SPEED] },
  "Product reveals and proud moments.", "Place your product where the beams point. From moves the light source.", 4,
  function (k, c, w, h) {
    var n = Math.round(lim(num(c.rayCount, 7), 1, 16)), x = c.fromSide === "right" ? w * 1.02 : (c.fromSide === "middle" ? w / 2 : -w * 0.02), y = -h * 0.12, R = Math.sqrt(w * w + h * h) * 1.15, mid = c.fromSide === "middle" ? 90 : (c.fromSide === "right" ? 135 : 45), span = c.fromSide === "middle" ? 120 : 84, i, u = unit(w, h);
    base(k, w, h);
    glow(k, "Source", x, y + h * 0.1, 460 * u, "primary/55", { breathe: [90, 112, 3] });
    for (i = 0; i < n; i++) {
      (function (j) {
        var a = (mid - span / 2 + span * (j + 0.5) / n) * Math.PI / 180, d = (span / n * (0.24 + 0.2 * rnd(j))) * Math.PI / 180, s = (4 + rnd(j + 5) * 3) / speed(c), sw = 3 + 3 * rnd(j + 2);
        k.g("Ray " + (j + 1), { cycle: { at: -s * rnd(j + 7), back: 1, r: [[0, -sw, E.SINE], [s, sw, E.SINE]], o: [[0, 45, E.SINE], [s * 0.7, 100, E.SINE]] } }, function () {
          k.poly([[x, y], [x + Math.cos(a - d) * R, y + Math.sin(a - d) * R], [x + Math.cos(a + d) * R, y + Math.sin(a + d) * R]], { f: (j % 3 === 1 ? "secondary" : "primary") + "/26", close: 1 });
        }, { pv: [x, y], blur: 22 * u });
      })(i);
    }
    k.layer("Dust");
    for (i = 0; i < 4; i++) { (function (j) { k.g("Dust " + (j + 1), { float: [(20 + j * 12) * u, -(30 + j * 14) * u, (3 + j * 0.7) / speed(c)], pulse: [30, 90, 1.6 + j * 0.4] }, function () { var q; for (q = 0; q < 7; q++) { k.dot(w * rnd(j * 9 + q), h * rnd(j * 13 + q + 50), (2.4 + 3 * rnd(q + j)) * u, { f: "text/45" }); } }); })(i); }
  });

  bg({ id: "bg-starfield", name: "Starfield", tags: ["background", "stars", "space", "travel", "speed"], pop: true,
    desc: "Small stars fly out from the middle, near ones faster than far ones, without ever ending.",
    controls: [["starCount", "Stars", 90, 30, 180, 10], ["showGlow", "Colored Glow", true], SPEED] },
  "Launch themes, countdowns and big announcements.", "Put a title in the middle, where the stars are small. Raise Speed to 2 for a real jump forward.", 4,
  function (k, c, w, h) {
    var N = Math.round(lim(num(c.starCount, 90), 10, 240)), L = 6, per = Math.ceil(N / L), sec = 6 / speed(c), R = Math.sqrt(w * w + h * h) / 2, u = unit(w, h), j;
    base(k, w, h);
    if (c.showGlow !== false) { glow(k, "Glow", w / 2, h / 2, 420 * u, "primary/34", { breathe: [88, 112, 3] }); glow(k, "Second glow", w * 0.66, h * 0.4, 300 * u, "violet/24", { float: [-w * 0.1, h * 0.1, 6] }); }
    k.layer("Stars");
    for (j = 0; j < L; j++) {
      (function (j) {
        k.g("Stars " + (j + 1), { cycle: { at: -sec * j / L, s: [[0, 6, E.IN], [sec, 260]], o: [[0, 0], [sec * 0.18, 100, E.EVEN], [sec * 0.8, 100], [sec, 0]] } }, function () {
          var i, a, r;
          for (i = 0; i < per; i++) { a = Math.PI * 2 * (i + rnd(i + j * 31) * 0.8) / per; r = R * (0.16 + 0.84 * rnd(i * 3 + j * 17)); k.dot(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, (2.8 + 3.6 * rnd(i + j * 7)) * u, { f: i % 9 === 0 ? "primary" : (i % 13 === 5 ? "secondary" : "text/85") }); }
        }, { pv: [w / 2, h / 2] });
      })(j);
    }
  });

  bg({ id: "bg-rising-bars", name: "Moving Bars", tags: ["background", "bars", "equalizer", "music", "data"],
    desc: "Rounded bars along the bottom rise and fall like an equalizer, each at its own pace.",
    controls: [["barCount", "Bars", 24, 8, 40, 1], ["barHeight", "Height", 46, 15, 80, 1, "%"], SPEED] },
  "Podcasts, music and numbers.", "Keep Height under half so titles above stay easy to read.", 3,
  function (k, c, w, h) {
    var n = Math.round(lim(num(c.barCount, 24), 3, 48)), H = h * lim(num(c.barHeight, 46), 8, 100) / 100, st = w / n, u = unit(w, h);
    base(k, w, h);
    glow(k, "Glow", w / 2, h * 1.02, 640 * u, "primary/36", { breathe: [90, 112, 3] });
    k.layer("Bars");
    k.g("Bars", null, function () {
      var i, s, hi;
      for (i = 0; i < n; i++) {
        s = (0.7 + rnd(i) * 0.8) / speed(c); hi = 36 + 64 * Math.pow(Math.sin(Math.PI * (i + 0.5) / n), 0.7) * (0.6 + 0.4 * rnd(i + 3));
        k._corners(i * st + st * 0.16, h - H, st * 0.68, H + 10, [st * 0.3, st * 0.3, 0, 0], { f: (i % 5 === 2 ? "secondary" : "primary") + "/" + (34 + 8 * (i % 4)), pv: [i * st + st / 2, h + 10], an: { cycle: { at: -s * rnd(i + 9), back: 1, s: [[0, [100, hi * 0.3], E.SINE], [s, [100, hi], E.SINE]] } } });
      }
    });
  });

  bg({ id: "bg-diagonal-lanes", name: "Diagonal Lanes", tags: ["background", "diagonal", "lines", "speed", "stripes"],
    desc: "Slanted lanes with bright dashes rush through the frame, some fast, some slow.",
    controls: [["laneCount", "Lanes", 12, 5, 22, 1], ["angle", "Angle", 24, 0, 60, 1, "deg"], SPEED] },
  "Speed, delivery, sport and fast cuts.", "Angle 0 makes the lanes level. A slower Speed turns it into a calm pattern.", 3,
  function (k, c, w, h) {
    var n = Math.round(lim(num(c.laneCount, 12), 2, 30)), a = -lim(num(c.angle, 24), -80, 80) * Math.PI / 180, dx = Math.cos(a), dy = Math.sin(a), R = Math.sqrt(w * w + h * h), st = R * 1.05 / n, u = unit(w, h), P0 = R * 0.6;
    function at(s, t) { return [w / 2 + dx * s - dy * t, h / 2 + dy * s + dx * t]; }
    base(k, w, h);
    glow(k, "Glow", w * 0.72, h * 0.3, 520 * u, "primary/28", { float: [-w * 0.2, h * 0.2, 6] });
    k.layer("Lanes");
    k.g("Lanes", null, function () { var i, p, q; for (i = 0; i < n; i++) { p = at(-R * 0.6, (i - (n - 1) / 2) * st); q = at(R * 0.6, (i - (n - 1) / 2) * st); k.line(p[0], p[1], q[0], q[1], { s: "text/8", sw: st * 0.42 }); } });
    [0, 1, 2].forEach(function (g) {
      k.g("Dashes " + (g + 1), { drift: [dx * P0, dy * P0, (2.2 + g * 1.3) / speed(c)] }, function () {
        var i, z, s0, p, q, L; for (i = g; i < n; i += 3) { L = P0 * (0.22 + 0.3 * rnd(i)); for (z = -2; z < 2; z++) { s0 = z * P0 + P0 * 0.5 * rnd(i + 20) - R * 0.1; p = at(s0, (i - (n - 1) / 2) * st); q = at(s0 + L, (i - (n - 1) / 2) * st); k.line(p[0], p[1], q[0], q[1], { s: ["primary", "secondary", "text/55"][g], sw: st * (0.42 - 0.08 * g) }); } }
      });
    });
  });

  bg({ id: "bg-plus-pattern", name: "Plus Signs", tags: ["background", "pattern", "plus", "grid", "clean"],
    desc: "A tidy field of small plus signs drifts slowly while a few of them light up in color.",
    controls: [["spacing", "Spacing", 90, 50, 180, 5, "px"], ["showGlow", "Colored Glow", true], SPEED] },
  "Health, tech and clean brand looks.", "It loops without a jump. Turn on Transparent to lay it over a photo.", 3,
  function (k, c, w, h) {
    var u = unit(w, h), sp = lim(num(c.spacing, 90), 30, 300) * u, nx = Math.ceil(w / sp) + 3, ny = Math.ceil(h / sp) + 3, a = sp * 0.11, sec = 6 / speed(c);
    function plus(x, y, sx, sy, col, cx, cy, s, an) { k.box(x - s, y - s * 0.24, s * 2, s * 0.48, { f: col, rr: s * 0.2, rp: [[cx, sx, 0], [cy, 0, sy]], an: an }); k.box(x - s * 0.24, y - s, s * 0.48, s * 2, { f: col, rr: s * 0.2, rp: [[cx, sx, 0], [cy, 0, sy]], an: an }); }
    base(k, w, h);
    if (c.showGlow !== false) { glow(k, "Glow", w * 0.25, h * 0.25, 460 * u, "primary/34", { float: [w * 0.24, h * 0.2, 6] }); glow(k, "Second glow", w * 0.85, h * 0.85, 400 * u, "secondary/22", { float: [-w * 0.2, -h * 0.16, 7] }); }
    k.layer("Pattern");
    k.g("Plus signs", { drift: [sp, sp, sec] }, function () { plus(-sp, -sp, sp, sp, "text/26", nx, ny, a); });
    k.g("Bright plus signs", { drift: [sp * 4, sp * 4, sec * 4] }, function () { plus(-sp * 3, -sp * 3, sp * 4, sp * 4, "primary", Math.ceil(nx / 4) + 2, Math.ceil(ny / 4) + 2, a * 1.5, { pulse: [15, 100, 1.4] }); plus(-sp, -sp * 5, sp * 4, sp * 4, "secondary", Math.ceil(nx / 4) + 2, Math.ceil(ny / 4) + 3, a * 1.3, { pulse: [100, 10, 1.9] }); });
  });

  bg({ id: "bg-floating-ui", name: "Floating Interface Pieces", tags: ["background", "interface", "cards", "depth", "app"], pop: true,
    desc: "Small cards, charts and buttons float around the edges, sharp ones in front and soft ones behind.",
    controls: [["pieceBlur", "Background Blur", 10, 0, 30, 1, "px"], ["showGlow", "Colored Glow", true], SPEED] },
  "App and software videos: a title in the middle, your world around it.", "The middle stays empty on purpose. Swap the little pieces for cut-outs of your own product.", 4,
  function (k, c, w, h) {
    var u = unit(w, h), sp = speed(c), bl = lim(num(c.pieceBlur, 10), 0, 60) * u;
    base(k, w, h);
    if (c.showGlow !== false) { glow(k, "Glow", w * 0.2, h * 0.2, 500 * u, "primary/36", { float: [w * 0.12, h * 0.1, 6] }); glow(k, "Second glow", w * 0.85, h * 0.85, 460 * u, "violet/28", { float: [-w * 0.12, -h * 0.1, 7] }); }
    function piece(name, fx, fy, pw, ph, rot, far, sec, draw) {
      var cx = far ? w * fx : lim(w * fx, (pw / 2 + 44) * u, w - (pw / 2 + 58) * u), x = cx - pw * u / 2, y = h * fy - ph * u / 2, pv = [cx, h * fy];
      k.layer(name, far ? null : { shadow: 1 });
      k.g(name, { float: [14 * u, (far ? 16 : 28) * u, sec / sp], rot: [[0, rot, E.EVEN], [1, rot]] }, function () { k.box(x, y, pw * u, ph * u, { f: "solid", s: "line", sw: 2 * u, rr: k.pal.brutalist ? 0 : 22 * u }); draw(x, y, pw * u, ph * u); }, far && bl ? { pv: pv, blur: bl } : { pv: pv });
    }
    piece("Far card", 0.33, 0.1, 300, 150, -4, 1, 4.4, function (x, y, pw, ph) { k.dot(x + 46 * u, y + ph / 2, 26 * u, { f: "secondary" }); k.bars(x + 92 * u, y + ph / 2 - 24 * u, [150 * u, 100 * u], 16 * u, 16 * u, {}); });
    piece("Far list", 0.7, 0.93, 340, 190, 5, 1, 5, function (x, y) { k.bars(x + 34 * u, y + 40 * u, [260 * u, 200 * u, 230 * u], 18 * u, 26 * u, {}); });
    piece("Chart", 0.115, 0.24, 330, 240, -7, 0, 3.6, function (x, y, pw, ph) { [0.4, 0.62, 0.5, 0.8, 1].forEach(function (v, i) { k.box(x + (36 + i * 54) * u, y + ph - 36 * u - 150 * u * v, 34 * u, 150 * u * v, { f: i === 4 ? "primary" : "primary/40", rr: 8 * u }); }); });
    piece("Check card", 0.88, 0.2, 360, 130, 6, 0, 4.1, function (x, y, pw, ph) { k.dot(x + 64 * u, y + ph / 2, 32 * u, { f: "success" }); k.icon("check", x + 64 * u, y + ph / 2, 38 * u, { c: "white", sw: 3 }); k.bars(x + 120 * u, y + ph / 2 - 26 * u, [190 * u, 130 * u], 18 * u, 16 * u, {}); });
    piece("Profile card", 0.12, 0.8, 300, 270, 6, 0, 4.7, function (x, y, pw) { k.avatar(x + pw / 2, y + 90 * u, 50 * u, 0); k.box(x + pw / 2 - 80 * u, y + 164 * u, 160 * u, 18 * u, { f: "raised2", r: "pill" }); k.box(x + pw / 2 - 66 * u, y + 200 * u, 132 * u, 44 * u, { f: "primary", r: "pill" }); });
    piece("Progress ring", 0.885, 0.76, 260, 260, -6, 0, 3.9, function (x, y, pw, ph) { k.dot(x + pw / 2, y + ph / 2, 78 * u, { s: "raised2", sw: 24 * u }); k.arc(x + pw / 2, y + ph / 2, 78 * u, 0, 72, { s: "secondary", sw: 24 * u }); k.icon("bolt", x + pw / 2, y + ph / 2, 62 * u, { c: "text" }); });
  });

  /* ---------- Transitions ---------- */

  function tr(d, dur, best, tip, fn) {
    d.cat = "transitions"; d.type = "transition"; d.move = "fade"; d.ease = "whip"; d.style = "Transition"; d.dur = dur; d.over = 0;
    A(d, { full: true, mid: 0.5, dur: dur, best: best, tip: tip }, fn);
  }

  tr({ id: "tr-clock-wipe", name: "Clock Wipe", tags: ["transition", "clock", "circle", "time", "wipe"], pop: true,
    desc: "A sweep like a clock hand covers the frame in brand color, then clears it the same way.",
    controls: [["brandWipe", "Use Brand Color", true], ["showHand", "Clock Hand", true]] },
  1.2, "\u201CLater that day\u201D, before and after, and countdown moments.", "Your cut goes on the middle marker, where the frame is fully covered.",
  function (k, c, w, h) {
    var R = Math.sqrt(w * w + h * h) / 2 + 40, u = unit(w, h);
    k.g("Sweep", null, function () { k.arc(w / 2, h / 2, R / 2, 0, 100, { s: c.brandWipe !== false ? "primary" : "bg", sw: R + 6, cap: 1, an: { draw: [0, 0.46, E.INOUT], erase: [0.54, 1, E.INOUT] } }); });
    if (c.showHand !== false) {
      k.layer("Hand");
      k.g("Hand", { rot: [[0, 0, E.INOUT], [0.46, 360, E.EVEN], [0.54, 360, E.INOUT], [1, 720]], op: [[0, 0, E.EVEN], [0.04, 100, E.EVEN], [0.96, 100, E.EVEN], [1, 0]] }, function () { k.line(w / 2, h / 2, w / 2, h / 2 - R, { s: "white", sw: 8 * u }); }, { pv: [w / 2, h / 2] });
      k.g("Hub", { scale: [[0, 0, E.OUT], [0.12, 100, E.EVEN], [0.86, 100, E.IN], [1, 0]] }, function () { k.dot(w / 2, h / 2, 24 * u, { f: "white" }); });
    }
  });

  tr({ id: "tr-diagonal-bars", name: "Slanted Bars", tags: ["transition", "diagonal", "bars", "stripes", "dynamic"], pop: true,
    desc: "Broad bars with slanted ends shoot in one after another, close the frame and leave on the other side.",
    controls: [["barCount", "Bars", 6, 3, 12, 1], ["direction", "Direction", ["right", "left"]], ["tilt", "Slant", 18, 0, 40, 1, "%"]] },
  1.1, "Sport, offers and energetic edits.", "Fewer bars feel heavier, more bars feel faster. The cut goes on the middle marker.",
  function (k, c, w, h) {
    var n = Math.round(lim(num(c.barCount, 6), 1, 16)), sg = c.direction === "left" ? -1 : 1, t = h * lim(num(c.tilt, 18), -80, 80) / 100, th = h / n, L = w + Math.abs(t) * 2 + 80, i;
    for (i = 0; i < n; i++) {
      (function (j) {
        var a = 0.2 * j / Math.max(1, n - 1), y0 = j * th - 1.5, y1 = (j + 1) * th + 1.5, s0 = t * (0.5 - y0 / h), s1 = t * (0.5 - y1 / h), x0 = -Math.abs(t) - 20;
        k.g("Bar " + (j + 1), { move: [[a, -sg * L * 1.1, 0, E.INOUT], [a + 0.27, 0, 0, E.EVEN], [a + 0.53, 0, 0, E.INOUT], [a + 0.8, sg * L * 1.1, 0]] }, function () { k.poly([[x0 + s0, y0], [x0 + L + s0, y0], [x0 + L + s1, y1], [x0 + s1, y1]], { f: ["primary", "secondary", "bg", "violet"][j % 4], close: 1 }); });
      })(i);
    }
  });

  tr({ id: "tr-dot-halftone", name: "Growing Dots", tags: ["transition", "dots", "halftone", "circles", "pop"], pop: true,
    desc: "A field of dots grows across the frame until it is full, then shrinks away again.",
    controls: [["dotCols", "Dots Across", 9, 5, 12, 1], ["direction", "Direction", ["right", "left", "middle"]]] },
  1.2, "Playful brands, comics and music.", "Direction decides where the first dots appear. The cut goes on the middle marker.",
  function (k, c, w, h) {
    var nx = Math.round(lim(num(c.dotCols, 9), 2, 14)), sp = w / nx, ny = Math.ceil(h / sp), oy = (h - ny * sp) / 2, i, cols = [];
    if (ny > 9) { ny = 9; oy = 0; }
    var sy = h > ny * sp ? h / ny : sp, R = Math.sqrt(sp * sp + sy * sy) / 2 * 1.06;
    for (i = 0; i < nx; i++) { cols.push(i); }
    cols.forEach(function (q) {
      var p = q / Math.max(1, nx - 1), a = 0.18 * (c.direction === "left" ? 1 - p : (c.direction === "middle" ? Math.abs(p - 0.5) * 2 : p));
      k.g("Column " + (q + 1), null, function () { var j; for (j = 0; j < ny; j++) { k.dot((q + 0.5) * sp, oy + (j + 0.5) * sy, R, { f: "primary", an: { scale: [[a, 0, E.INOUT], [a + 0.27, 100, E.EVEN], [a + 0.55, 100, E.INOUT], [a + 0.82, 0]] } }); } });
    });
  });

  tr({ id: "tr-color-stack", name: "Color Sheets", tags: ["transition", "colors", "layers", "slide", "sheets"], pop: true,
    desc: "Sheets in your brand colors slide over each other, the last one covers, and all lift off together.",
    controls: [["direction", "Direction", ["up", "right", "left", "down"]], ["sheetCount", "Sheets", 4, 2, 5, 1]] },
  1.1, "Clean, modern scene changes that fit any brand.", "The cut goes on the middle marker. Three sheets are enough for short videos.",
  function (k, c, w, h) {
    var n = Math.round(lim(num(c.sheetCount, 4), 1, 6)), v = { up: [0, 1], down: [0, -1], left: [1, 0], right: [-1, 0] }[c.direction] || [0, 1], D = [v[0] * (w + 60), v[1] * (h + 60)], i;
    for (i = 0; i < n; i++) {
      (function (j) {
        var a = 0.18 * j / Math.max(1, n - 1), b = 0.18 * (n - 1 - j) / Math.max(1, n - 1);
        k.layer("Sheet " + (j + 1));
        k.g("Sheet " + (j + 1), { move: [[a, D[0], D[1], E.INOUT], [a + 0.28, 0, 0, E.EVEN], [0.54 + b, 0, 0, E.INOUT], [0.82 + b, -D[0], -D[1]]] }, function () { k.box(-4, -4, w + 8, h + 8, { f: j === n - 1 ? "bg" : ["primary", "secondary", "violet", "s3", "s4"][j % 5], rr: 0 }); });
      })(i);
    }
  });

  tr({ id: "tr-checker", name: "Checkerboard Flip", tags: ["transition", "checker", "squares", "tiles", "flip"],
    desc: "Every second square turns in first, the rest follow, and they turn away in the same order.",
    controls: [["cols", "Columns", 8, 4, 10, 2], ["twoColors", "Two Colors", true]] },
  1.2, "Games, quizzes and lists with many items.", "More columns make smaller squares. The cut goes on the middle marker.",
  function (k, c, w, h) {
    var nx = Math.round(lim(num(c.cols, 8), 2, 12)), ny = Math.max(2, Math.min(12, Math.round(h / (w / nx)))), tw = w / nx, th = h / ny;
    [0, 1].forEach(function (g) {
      k.g(g ? "Second squares" : "First squares", null, function () { var i, j, a; for (j = 0; j < ny; j++) { for (i = 0; i < nx; i++) { if ((i + j) % 2 === g) { a = g * 0.12 + 0.05 * i / nx; k.box(i * tw - 1, j * th - 1, tw + 2, th + 2, { f: g && c.twoColors !== false ? "bg" : "primary", rr: 0, an: { scale: [[a, [0, 100], E.INOUT], [a + 0.27, [100, 100], E.EVEN], [a + 0.55, [100, 100], E.INOUT], [a + 0.82, [0, 100]]] } }); } } } });
    });
  });

  tr({ id: "tr-brush-sweep", name: "Brush Sweep", tags: ["transition", "brush", "paint", "stroke", "zigzag"],
    desc: "One broad stroke runs back and forth like a paint roller until the frame is full, then is pulled away.",
    controls: [["strokeRows", "Strokes", 5, 3, 9, 1], ["slant", "Slant", 40, 0, 100, 5, "%"]] },
  1.4, "Makeovers, before and after, and creative work.", "Fewer strokes make a thicker brush. The cut goes on the middle marker.",
  function (k, c, w, h) {
    var n = Math.round(lim(num(c.strokeRows, 5), 2, 12)), th = h / (n - 0.5), sl = th * lim(num(c.slant, 40), 0, 100) / 100 * 0.5, pts = [], i, over = th * 0.7;
    for (i = 0; i <= n; i++) { pts.push([i % 2 ? w + over : -over, (i - 0.25) * th + sl], [i % 2 ? -over : w + over, (i - 0.25) * th - sl]); }
    k.g("Brush", null, function () { k.poly(pts, { s: "primary", sw: th * 1.5 + sl, an: { draw: [0, 0.46, E.INOUT], erase: [0.54, 1, E.INOUT] } }); });
  });

  tr({ id: "tr-logo-sting", name: "Logo Transition", tags: ["transition", "logo", "brand", "sting", "stream"], pop: true,
    desc: "Two panels shut, your name flashes up in the middle, and the panels open onto the next scene.",
    controls: [["brandName", "Name", "Acme"], ["showSymbol", "Symbol", true]] },
  1.8, "Series, live streams and channel branding.", "Replace the symbol inside the precomp with your own logo. The cut goes on the middle marker.",
  function (k, c, w, h) {
    var u = unit(w, h), s = c.showSymbol !== false, vert = h > w, tw, size;
    [-1, 1].forEach(function (g) {
      [["secondary", 0, 0.06], ["primary", 0.05, 0]].forEach(function (p) {
        k.layer((g < 0 ? "First" : "Second") + " panel " + (p[1] ? "front" : "back"));
        var sm = p[1] ? 0 : 6;
        k.g("Panel", { move: [[p[1], vert ? 0 : g * w * 0.56, vert ? g * h * 0.56 : 0, E.INOUT], [0.3, 0, 0, E.EVEN], [0.7, 0, 0, E.INOUT], [1 - p[2], vert ? 0 : g * w * 0.56, vert ? g * h * 0.56 : 0]] }, function () { if (vert) { k.box(-4, g < 0 ? -4 : h / 2 - 1 + sm, w + 8, h / 2 + 5 - sm, { f: p[0], rr: 0 }); } else { k.box(g < 0 ? -4 : w / 2 - 1 + sm, -4, w / 2 + 5 - sm, h + 8, { f: p[0], rr: 0 }); } });
      });
    });
    k.layer("Logo");
    size = k.fit(c.brandName || " ", w * 0.7 - (s ? 200 * u : 0), 150 * u, { w: 800, f: "head", max: 1 }).size; tw = c.brandName ? k.width(c.brandName, size, { w: 800, f: "head" }) : 0;
    var x0 = w / 2 - (tw + (s ? 190 * u : 0)) / 2, keys = [[0.28, 60, E.BACK], [0.4, 100, E.EVEN], [0.6, 100, E.IN], [0.7, 82]], op = [[0.28, 0], [0.33, 100, E.EVEN], [0.62, 100], [0.7, 0]], pv = [w / 2, h / 2];
    if (s) { k.g("Symbol", { scale: keys, op: op }, function () { k.dot(x0 + 74 * u, h / 2, 74 * u, { f: "on" }); k.icon("bolt", x0 + 74 * u, h / 2, 84 * u, { c: "primary" }); }, { pv: pv }); }
    if (c.brandName) { k.g("Name", { scale: keys, op: op }, function () { k.text(c.brandName, x0 + (s ? 190 * u : 0), h / 2, size, { w: 800, f: "head", c: "on", mw: w * 0.75, n: "Name" }); }, { pv: pv }); }
    k.g("Ring", { scale: [[0.3, 20, E.OUT], [0.52, 160]], op: [[0.3, 80], [0.52, 0]] }, function () { k.dot(w / 2, h / 2, 330 * u, { s: "on", sw: 12 * u }); }, { pv: pv });
  });

  /* ---------- Sound cues ---------- */

  function sound(id, name, kind, file, icon, col, pitch, tags, desc, best, tip, env) {
    A({ id: id, name: name, cat: "sound-sfx", tags: ["sound", "audio"].concat(tags), desc: desc, controls: [["pitchHz", "Pitch"].concat(pitch, [10, "Hz"]), ["volume", "Volume", 80, 10, 100, 5, "%"]], move: "fade", style: "Sound", dur: 0.9, pop: kind === "ding" || kind === "riser", sfx: { path: "sfx/" + file + ".wav", kind: kind } },
      { w: 560, h: 150, dur: 0.9, enter: 0.5, best: best, tip: tip }, function (k, c, w, h) {
        var n = 30;
        k.g("Play button", { pop: [0, 0.4, 50] }, function () { k.dot(74, h / 2, 40, { f: col }); k.icon(icon, 74, h / 2, 40, { c: col === "primary" ? "on" : "white" }); });
        k.g("Name", { left: [0.1, 0.5, 18] }, function () { k.text(name, 136, 44, 23, { w: 700, mw: 280, n: "Text" }); });
        k.g("Values", { fade: [0.2, 0.6] }, function () { k.text(num(c.pitchHz, 440) + " Hz \u00B7 " + num(c.volume, 80) + "%", w - 30, 44, 17, { c: "muted", al: "r", n: "Text" }); });
        k.g("Waveform", null, function () { var i, v, hh; for (i = 0; i < n; i++) { v = Math.max(0.05, env(i / (n - 1), i)); hh = 66 * v; k.box(136 + i * (w - 166) / n, 102 - hh / 2, (w - 166) / n * 0.56, hh, { f: i / n < 0.55 ? col : col + "/45", r: "pill", an: { growY: [0.1 + 0.6 * i / n, 0.34 + 0.6 * i / n, "c"] } }); } });
      });
  }
  sound("sfx-notify-ding", "Notification Ding", "ding", "notify-ding", "bell", "primary", [880, 440, 1760], ["bell", "ding", "notification", "message"], "Two clear bell notes, the second one higher, that ring out softly.", "Messages, alerts and reminders arriving.", "Play it once per scene; a second ding right after sounds like an error.", function (p) { return p < 0.3 ? 1 - p * 2 : Math.pow(1 - (p - 0.3) / 0.7, 1.5); });
  sound("sfx-riser-build", "Tension Riser", "riser", "riser-build", "up", "violet", [220, 80, 600], ["riser", "build", "tension", "reveal"], "A tone and airy noise that climb for over a second and stop right at the top.", "The second before a reveal, a price or a drop.", "Let the end of the sound land exactly on your cut.", function (p, i) { return Math.pow(p, 1.6) * (0.75 + 0.25 * rnd(i)); });
  sound("sfx-keyboard-type", "Keyboard Typing", "keys", "keyboard-type", "edit", "info", [1500, 600, 2600], ["keyboard", "typing", "keys", "text"], "A short run of soft key taps with natural, slightly uneven timing.", "Search bars, chats and any text that types itself.", "Repeat it under longer texts and stop it with the last letter.", function (p, i) { return i % 3 === 0 ? 0.55 + 0.45 * rnd(i) : 0.1; });
  sound("sfx-camera-shutter", "Camera Shutter", "shutter", "camera-shutter", "camera", "danger", [900, 400, 2000], ["camera", "photo", "shutter", "screenshot"], "The quick double click of a camera opening and closing.", "Screenshots, photo reveals and freeze frames.", "Add a white flash of two frames at the same moment.", function (p, i) { return p < 0.12 ? 1 : (p > 0.36 && p < 0.5 ? 0.8 : 0.1 + 0.08 * rnd(i)); });
  sound("sfx-swipe-air", "Quick Swipe", "swipe", "swipe-air", "right", "secondary", [900, 300, 2400], ["swipe", "air", "slide", "phone"], "A light, short brush of air, smaller and brighter than a whoosh.", "Phone swipes, sliding cards and quick page turns.", "Raise Pitch for small items and lower it for full screens.", function (p, i) { return Math.sin(Math.pow(p, 0.6) * Math.PI) * (0.6 + 0.4 * rnd(i)); });
  sound("sfx-coin", "Coin", "coin", "coin", "dollar", "warning", [990, 500, 1600], ["coin", "money", "reward", "payment"], "A bright two-step coin sound, like in a classic game.", "Sales, savings, points and rewards.", "Works well on the last tick of a counting number.", function (p) { return p < 0.14 ? 0.8 : Math.pow(1 - (p - 0.14) / 0.86, 1.4); });

  /* ---------- Moves for the user's own layers ---------- */

  function move(id, name, tags, desc, controls, ease, tracks, sample, dur, best, tip, over, pop, poster) {
    A({ id: id, name: name, cat: "layer-moves", type: "modifier", tags: tags, desc: desc, controls: controls, ease: ease, tracks: tracks, style: "Move", dur: dur, over: over, pop: !!pop }, { sample: sample, dur: dur, best: best, tip: tip, poster: poster }, null);
  }
  var IN = { from: 0, to: 100 };
  move("move-pop-in", "Pop In", ["pop", "scale", "bounce", "entrance"], "Your layer grows from small to full size with a little bounce.", [["startScale", "Start Size", 60, 0, 95, 5, "%"]], "bounce", { opacity: IN, scale: { from: ["ctrl.startScale", "ctrl.startScale"], to: [100, 100] } }, "card", 0.7, "Logos, badges, stickers and cards.", "Select one or more of your own layers, then apply. A Start Size near 95 feels calm, near 0 feels playful.", 6, true);
  move("move-slide-in", "Slide In", ["slide", "side", "entrance", "position"], "Your layer glides in from the side and settles without a jolt.", [["slideX", "From Left or Right", -600, -1920, 1920, 20, "px"]], "out", { opacity: IN, positionX: { offsetFrom: "ctrl.slideX", offsetTo: 0 } }, "card", 0.8, "Photos, screenshots and text blocks.", "From Left or Right: minus values come from the left, plus values from the right.", 0, true);
  move("move-rise-up", "Rise Up", ["rise", "up", "soft", "entrance"], "Your layer floats up a short way while it fades in.", [["riseY", "Distance", 90, -400, 400, 10, "px"]], "out", { opacity: IN, positionY: { offsetFrom: "ctrl.riseY", offsetTo: 0 } }, "words", 0.8, "Headlines, captions and lists.", "The safest entrance of all. A minus Distance makes the layer come down instead.", 0, true);
  move("move-drop-bounce", "Drop and Bounce", ["drop", "bounce", "fall", "playful"], "Your layer falls in from above and bounces once when it lands.", [["dropY", "Drop Height", 420, 80, 1200, 20, "px"]], "bounce", { opacity: IN, positionY: { offsetFrom: "ctrl.dropY*-1", offsetTo: 0 } }, "card", 0.9, "Playful logos, prices and stickers.", "Turn on Motion Blur when Drop Height is large.", 8, true);
  move("move-spin-in", "Spin In", ["spin", "rotate", "turn", "entrance"], "Your layer turns into place while it grows to full size.", [["spinDeg", "Turn", -120, -720, 720, 10, "deg"], ["startScale", "Start Size", 30, 0, 100, 5, "%"]], "out", { opacity: IN, scale: { from: ["ctrl.startScale", "ctrl.startScale"], to: [100, 100] }, rotateZ: { from: "ctrl.spinDeg", to: 0 } }, "card", 0.9, "Round logos, seals and icons.", "Turn at 360 or \u2212360 makes one full round.", 2, true);
  move("move-swing-in", "Swing In", ["swing", "tilt", "hang", "soft"], "Your layer comes up tilted and swings straight, like a sign being hung.", [["swingDeg", "Tilt", 14, -45, 45, 1, "deg"], ["riseY", "Distance", 120, -400, 400, 10, "px"]], "bounce", { opacity: IN, rotateZ: { from: "ctrl.swingDeg", to: 0 }, positionY: { offsetFrom: "ctrl.riseY", offsetTo: 0 } }, "card", 0.9, "Photos, labels and price tags.", "Flip Tilt to minus for every second layer and a row looks hand-placed.", 6);
  move("move-flip-in", "Flip In", ["flip", "3d", "turn", "card"], "Your layer turns around its upright axis like a playing card.", [["flipDeg", "Turn", 85, -180, 180, 5, "deg"]], "out", { opacity: IN, rotateY: { from: "ctrl.flipDeg", to: 0 }, scale: { from: [92, 92, 100], to: [100, 100, 100] } }, "card", 0.9, "Cards, covers and before-and-after pictures.", "The layer becomes a 3D layer. Minus values turn it the other way.", 2, true);
  move("move-tilt-up", "Tilt Up", ["tilt", "3d", "lean", "screen"], "Your layer lies back and stands up toward the viewer.", [["tiltDeg", "Lean", 55, -85, 85, 5, "deg"], ["riseY", "Distance", 160, 0, 600, 10, "px"]], "apple", { opacity: IN, rotateX: { from: "ctrl.tiltDeg", to: 0 }, positionY: { offsetFrom: "ctrl.riseY", offsetTo: 0 } }, "scene-a", 1.1, "Screenshots and app screens in product videos.", "The layer becomes a 3D layer. Longer than a second looks expensive.", 0, true);
  move("move-zoom-through", "Zoom Through", ["zoom", "blur", "big", "impact"], "Your layer rushes in from close to the camera, blurred, and stops sharp.", [["startScale", "Start Size", 260, 110, 600, 10, "%"], ["blurAmount", "Start Blur", 30, 0, 80, 1, "px"]], "whip", { opacity: IN, scale: { from: ["ctrl.startScale", "ctrl.startScale"], to: [100, 100] }, blur: { from: "ctrl.blurAmount", to: 0 } }, "words", 0.7, "One-word titles on a beat.", "Put the end of the move exactly on the drum hit.", 0, false, 0.5);
  move("move-pull-back", "Slow Pull Back", ["zoom out", "slow", "reveal", "camera"], "Your layer starts a little enlarged and slowly settles to its full view.", [["startScale", "Start Size", 118, 102, 160, 1, "%"]], "sine", { scale: { from: ["ctrl.startScale", "ctrl.startScale"], to: [100, 100] } }, "scene-a", 3, "Photos, video clips and endings.", "Set Duration to the length of the shot so it never stands still.", 0);
});
