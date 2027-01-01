/*
 * What is inside the camera, background, transition and sound templates, plus
 * the sample shots the preview moves for modifiers and cuts between for
 * transitions. Full-frame templates are drawn for the comp they are dropped in.
 */
(function (root, factory) {
  factory(typeof window !== "undefined" && window.document ? window.MF.saasParts : require("../saas-parts.js"));
})(this, function (P) {
  "use strict";

  var D = P.define, S = P.sample, E = P.EASE;

  /* Repeatable "random" numbers from 0 to 1, so a template looks the same every time. */
  function rnd(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function unit(w, h) { return Math.min(w, h) / 1080; }
  /* The coloured floor of a background, left out when the panel's Transparent switch is on. */
  function base(k, w, h, col) {
    if (!k.set.transparentBg) { k.g("Backdrop", null, function () { k.box(-4, -4, w + 8, h + 8, { f: col || "bg", rr: 0 }); }); }
  }
  function glow(k, name, x, y, r, col, an, blur) { k.g(name, an, function () { k.oval(x, y, r * 2, r * 1.7, { f: col }); }, { blur: blur || r * 0.55 }); }
  function speed(c) { return Math.max(0.2, Number(c.driftSpeed) || 1); }

  /* ---------- Sample shots (only ever drawn in the preview) ---------- */

  function app(k, x, y, w, h, u) {
    k.g("Window", null, function () {
      k.box(x, y, w, h, { f: "solid", s: "edge", sw: 2 * u, rr: 22 * u });
      k.box(x, y, 230 * u, h, { f: "raised", rr: 22 * u });
      k.box(x + 26 * u, y + 28 * u, 36 * u, 36 * u, { f: "primary", rr: 10 * u });
      k.text("Acme", x + 76 * u, y + 46 * u, 24 * u, { w: 700, n: "Name" });
      [["home", "Home"], ["chart", "Reports"], ["users", "Team"], ["gear", "Settings"]].forEach(function (r, i) {
        if (i === 1) { k.box(x + 16 * u, y + 100 * u + i * 58 * u - 24 * u, 198 * u, 48 * u, { f: "primary/18", rr: 10 * u }); }
        k.icon(r[0], x + 44 * u, y + 100 * u + i * 58 * u, 24 * u, { c: i === 1 ? "primary" : "muted" });
        k.text(r[1], x + 72 * u, y + 100 * u + i * 58 * u, 20 * u, { c: i === 1 ? "text" : "muted", n: r[1] });
      });
      k.text("Reports", x + 270 * u, y + 58 * u, 38 * u, { w: 700, n: "Title" });
    });
    var cw = (w - 230 * u - 80 * u - 40 * u) / 3, i;
    [["Revenue", "$48,290"], ["Active users", "9,184"], ["Retention", "94.2%"]].forEach(function (r, j) {
      k.g("Stat " + (j + 1), null, function () {
        k.box(x + 270 * u + j * (cw + 20 * u), y + 110 * u, cw, 140 * u, { f: "raised", s: "line", sw: 1.5 * u, rr: 14 * u });
        k.text(r[0], x + 292 * u + j * (cw + 20 * u), y + 146 * u, 20 * u, { c: "muted", n: r[0] });
        k.text(r[1], x + 292 * u + j * (cw + 20 * u), y + 204 * u, 40 * u, { w: 700, mw: cw - 40 * u, n: r[1] });
      });
    });
    k.g("Chart", null, function () {
      var bx = x + 270 * u, by = y + 270 * u, bw = w - 310 * u, bh = h - 310 * u, v = [34, 48, 42, 60, 55, 74, 69, 92];
      k.box(bx, by, bw, bh, { f: "raised", s: "line", sw: 1.5 * u, rr: 14 * u });
      for (i = 0; i < v.length; i++) { k.box(bx + 30 * u + i * (bw - 60 * u) / 8, by + bh - 30 * u - (bh - 80 * u) * v[i] / 100, (bw - 60 * u) / 8 * 0.62, (bh - 80 * u) * v[i] / 100, { f: i === 7 ? "primary" : "primary/38", rr: 6 * u }); }
    });
  }
  S("scene-a", { full: true }, function (k, c, w, h) {
    var u = unit(w, h), ww = Math.min(w * 0.8, 1560 * u), hh = Math.min(h * 0.78, ww * 0.62);
    k.g("Backdrop", null, function () { k.box(-4, -4, w + 8, h + 8, { f: "bg", rr: 0 }); });
    glow(k, "Glow", w * 0.7, h * 0.2, 420 * u, "primary/30", null);
    k.layer("App", { shadow: 1 });
    app(k, (w - ww) / 2, (h - hh) / 2, ww, hh, Math.min(u, ww / 1300));
  });
  S("scene-b", { full: true }, function (k, c, w, h) {
    var u = unit(w, h);
    k.g("Backdrop", null, function () { k.box(-4, -4, w + 8, h + 8, { f: "primary", rr: 0 }); });
    glow(k, "Glow", w * 0.22, h * 0.86, 460 * u, "secondary/55", null);
    k.g("Headline", null, function () {
      k.icon("spark", w / 2, h * 0.36, 96 * u, { c: "on" });
      k.title("Your next shot", w / 2, h * 0.53, w * 0.86, 130 * u, { al: "c", c: "on" });
      k.text("The cut lands while the screen is covered", w / 2, h * 0.66, 36 * u, { al: "c", c: "on/75", mw: w * 0.86, n: "Note" });
    });
  });
  S("card", { w: 1000, h: 620 }, function (k, c, w, h) {
    k.g("Header", null, function () { k.text("Overview", 40, 54, 30, { w: 700, n: "Title" }); k.pill("Your layer", w - 40, 54, 17, { al: "r", f: "primary", c: "on" }); });
    [["Revenue", "$48,290", "+12%"], ["Active users", "9,184", "+8%"], ["Retention", "94.2%", "+3%"]].forEach(function (s, i) { k.stat(40 + i * 312, 100, 296, 126, s[0], s[1], s[2], { at: -1 }); });
    k.g("Chart", null, function () {
      k.box(40, 246, w - 80, h - 286, { f: "raised", s: "line", sw: 1.5, r: 14 });
      k.lineChart(70, 290, w - 140, h - 374, [22, 34, 30, 48, 44, 62, 70, 92], { at: -1, len: 0.5, min: 0 });
    });
  });
  /* A page longer than the frame, for scrolling. */
  S("page", { w: 1240, h: 2300, tall: true, card: { r: 20 } }, function (k, c, w, h) {
    var m = 72, cw = (w - m * 2 - 48) / 3;
    k.g("Menu", null, function () {
      k.icon("spark", m + 14, 62, 32, { c: "primary" });
      k.text("Acme", m + 44, 62, 27, { w: 700, n: "Brand" });
      ["Product", "Pricing", "Docs"].forEach(function (s, i) { k.text(s, 470 + i * 128, 62, 20, { c: "muted", n: s }); });
      k.button("Start free", w - m - 156, 35, 156, 54, { f: "primary", c: "on", sz: 19 });
    });
    k.g("Hero", null, function () {
      k.pill("New: automations", w / 2, 176, 19, { al: "c", f: "primary/18", c: "text" });
      k.title("Launch updates your customers notice", w / 2, 306, 940, 82, { al: "c", max: 2 });
      k.text("Plan, build and announce from one place.", w / 2, 434, 26, { al: "c", c: "muted", n: "Line" });
      k.button("Start free", w / 2 - 206, 480, 196, 64, { f: "primary", c: "on", sz: 21 });
      k.button("See a demo", w / 2 + 10, 480, 196, 64, { f: "raised2", c: "text", sz: 21 });
    });
    k.g("Screenshot frame", null, function () { k.box(m, 604, w - m * 2, 640, { f: "raised", s: "line", sw: 1.5, r: 18 }); });
    app(k, m + 16, 620, w - m * 2 - 32, 608, 0.74);
    k.g("Features", null, function () {
      k.text("Why teams switch", w / 2, 1332, 42, { w: 700, al: "c", n: "Section title" });
      [["bolt", "Fast to set up", "Import in one click"], ["users", "Made for teams", "Roles and approvals"], ["shield", "Safe by default", "Checked every night"]].forEach(function (f, i) {
        var x = m + i * (cw + 24);
        k.box(x, 1394, cw, 212, { f: "raised", s: "line", sw: 1.5, r: 16 });
        k.box(x + 26, 1420, 54, 54, { f: "primary/20", r: 14 });
        k.icon(f[0], x + 53, 1447, 28, { c: "primary" });
        k.text(f[1], x + 26, 1514, 23, { w: 700, mw: cw - 52, n: f[1] });
        k.text(f[2], x + 26, 1558, 19, { c: "muted", mw: cw - 52, n: f[2] });
      });
    });
    k.g("Quote", null, function () {
      k.box(m, 1666, w - m * 2, 226, { f: "primary/12", s: "primary/40", sw: 1.5, r: 18 });
      k.stars(m + 40, 1716, 26, 5);
      k.title("\u201CWe shipped twice as often in the first month.\u201D", m + 40, 1776, w - m * 2 - 80, 34, { max: 1 });
      k.avatar(m + 62, 1842, 22, 1);
      k.text("Maya Lin, Head of Product", m + 100, 1842, 19, { c: "muted", n: "Name" });
    });
    k.g("Last call", null, function () {
      k.box(m, 1952, w - m * 2, 236, { f: "primary", r: 18 });
      k.title("Ready when you are", w / 2, 2024, 800, 50, { al: "c", c: "on" });
      k.button("Start free today", w / 2 - 130, 2084, 260, 66, { f: "white", c: "ink", sz: 22 });
    });
    k.g("Footer", null, function () { k.text("Acme \u00B7 Privacy \u00B7 Terms \u00B7 Status", w / 2, 2244, 18, { al: "c", c: "faint", n: "Links" }); });
  });
  S("words", { w: 1500, h: 320, card: null }, function (k, c, w, h) {
    k.g("Headline", null, function () { k.title(c.headline || "Your text layer", w / 2, h / 2, w, 150, { al: "c" }); });
  });

  /* ---------- Modifiers: details only, nothing new is added ---------- */

  D("ui-isometric-float", { sample: "card", dur: 1, best: "Giving a flat screenshot depth while it enters.", tip: "Works on the layer you have selected. Pitch X and Yaw Y set the lean; the layer switches to 3D by itself." });
  D("type-blur-sharp", { sample: "words", dur: 0.9, best: "Headlines and logos that should arrive softly.", tip: "Select your text layer first. Start Blur is where it starts, Start Scale adds a slight push." });
  D("cam-auto-zoom", { sample: "scene-a", dur: 1.1, best: "Guiding eyes to one corner of a screen recording.", tip: "Focus X and Y say which point ends up in the middle, in percent of the frame. Apply it to the recording layer." });
  D("cam-parallax-scroll", { sample: "page", dur: 3.6, best: "Scrolling a long page screenshot.", tip: "Scroll Distance is how far it travels. Pauses sets how often it rests on the way, so people can read." });
  D("cam-rack-focus", { sample: "words", dur: 0.9, best: "Bringing one element into focus after another.", tip: "Apply it to the layer that should become sharp. Blur Depth is how soft it starts." });
  D("cam-flyover-orbit", { sample: "card", dur: 1.4, best: "A sweeping first look at a dashboard.", tip: "Select a flat screenshot or a MotionForge card. Start it on the cut for a stronger entrance." });
  D("cam-crop-zoom", { sample: "scene-a", dur: 0.9, best: "A quick push-in on something that just changed.", tip: "Keep Zoom under 150% on 1080p recordings so text stays sharp." });
  D("cam-ken-burns", { sample: "scene-a", dur: 3, best: "Keeping still screenshots alive under a voice-over.", tip: "Stretch Duration to the whole shot; the drift stays slow and even." });
  D("cam-dof-3d-rig", { sample: "card", dur: 1.2, best: "Hero product shots with real depth.", tip: "The layer becomes 3D and gently levels out. Turn on Motion Blur for faster versions." });

  /* ---------- Camera and focus ---------- */

  D("cam-spotlight-box", {
    full: true, over: true, dur: 1.6, enter: 0.3,
    best: "Dimming everything except one button or panel in a recording.",
    tip: "Move the whole layer so the frame sits on your target. Cutout Width resizes the bright area."
  }, function (k, c, w, h) {
    var u = unit(w, h), bw = w * Math.max(12, Math.min(90, Number(c.boxWidth) || 42)) / 100, bh = Math.min(h * 0.8, bw * 0.56), x = (w - bw) / 2, y = (h - bh) / 2, dim = "black/" + Math.round((Number(c.dimOpacity) || 0.62) * 100), far = Math.max(w, h), a = 0.05, b = 0.5;
    k.g("Dim top", { slide: [a, b, 0, -y * 0.9, E.INOUT] }, function () { k.box(-far, -far, w + far * 2, far + y, { f: dim, rr: 0 }); });
    k.g("Dim bottom", { slide: [a, b, 0, y * 0.9, E.INOUT] }, function () { k.box(-far, y + bh, w + far * 2, far, { f: dim, rr: 0 }); });
    k.g("Dim left", { slide: [a, b, -x * 0.9, 0, E.INOUT] }, function () { k.box(-far, y, far + x, bh, { f: dim, rr: 0 }); });
    k.g("Dim right", { slide: [a, b, x * 0.9, 0, E.INOUT] }, function () { k.box(x + bw, y, far, bh, { f: dim, rr: 0 }); });
    k.layer("Frame");
    if (Number(c.glowBoost) > 0) { k.g("Frame glow", { fade: [0.4, 0.7] }, function () { k.box(x, y, bw, bh, { s: "primary/80", sw: (Number(c.glowBoost) || 12) * 1.4 * u, rr: 6 }); }, { blur: 26 * u }); }
    k.g("Frame", { scale: [[0.2, [112, 118], E.OUT], [0.62, 100]], fade: [0.2, 0.4] }, function () { k.box(x, y, bw, bh, { s: "primary", sw: 4 * u, rr: 6 }); });
    k.g("Corner marks", { fade: [0.5, 0.7] }, function () {
      var L = 44 * u, o = { s: "white", sw: 7 * u };
      [[x, y, 1, 1], [x + bw, y, -1, 1], [x, y + bh, 1, -1], [x + bw, y + bh, -1, -1]].forEach(function (p) { k.poly([[p[0] + L * p[2], p[1]], [p[0], p[1]], [p[0], p[1] + L * p[3]]], o); });
    });
    k.g("Label", { rise: [0.56, 0.82, 24 * u] }, function () { k.pill("Look here", w / 2, y + bh + 54 * u, 30 * u, { al: "c", f: "primary", c: "on", icon: "eye" }); });
  });

  D("cam-loupe-magnify", {
    w: 560, h: 560, card: null, dur: 1.5, enter: 0.36,
    best: "Zooming into fine print, a number or a small icon.",
    tip: "Replace the enlarged detail with your own recording, scaled up and masked to the lens."
  }, function (k, c) {
    var r = 120 + (Number(c.lensSize) || 34) * 2.6, cx = 250, cy = 250;
    k.g("Handle", { spin: [0, 0.4, -30, 0] }, function () {
      k.line(cx + r * 0.74, cy + r * 0.74, cx + r * 0.74 + 92, cy + r * 0.74 + 92, { s: "ink", sw: 46 });
      k.line(cx + r * 0.74, cy + r * 0.74, cx + r * 0.74 + 92, cy + r * 0.74 + 92, { s: "primary", sw: 34 });
    }, { pv: [cx, cy] });
    k.layer("Lens", { shadow: 1 });
    k.g("Glass", null, function () { k.dot(cx, cy, r, { f: "solid" }); k.dot(cx, cy, r, { f: "primary/10" }); });
    k.g("Enlarged detail", { zoom: [0.12, 0.6, 100 / Math.max(1.05, Number(c.zoomFactor) || 1.8)] }, function () {
      k.text("Net revenue", cx, cy - 66, 25, { c: "muted", al: "c", n: "Label" });
      k.text("$284K", cx, cy - 8, 82, { w: 800, al: "c", mw: r * 1.6, n: "Number" });
      k.pill("+142%", cx, cy + 66, 25, { al: "c", f: "success/18", c: "success", icon: "up" });
    });
    k.g("Lens ring", null, function () { k.dot(cx, cy, r, { s: "ink", sw: 26 }); k.dot(cx, cy, r, { s: "primary", sw: 14 }); });
    k.g("Reflection", { fade: [0.2, 0.44] }, function () { k.arc(cx, cy, r - 26, 78, 94, { s: "white/55", sw: 9 }); k.arc(cx, cy, r - 26, 71, 74.5, { s: "white/55", sw: 9 }); });
    k.g("Zoom badge", { pop: [0.6, 0.86, 40] }, function () { k.pill((Number(c.zoomFactor) || 1.8).toFixed(1) + "\u00D7", cx + r * 0.72, cy - r * 0.82, 27, { al: "c", f: "primary", c: "on", icon: "search" }); });
  });

  D("cam-whip-pan", {
    full: true, mid: 0.5, dur: 0.8,
    best: "Jumping between two screens as if the camera whipped sideways.",
    tip: "Put your cut on the middle marker, where the streaks fill the frame. Direction flips the whip."
  }, function (k, c, w, h) {
    var up = c.direction === "up", sg = c.direction === "right" ? 1 : -1, L = up ? h : w, T = up ? w : h, n = 26, i;
    function strip(from, to, across, thick, col, r) { if (up) { k.box(across, from, thick, to - from, { f: col, rr: r }); } else { k.box(from, across, to - from, thick, { f: col, rr: r }); } }
    function mv(d, a) { return up ? [[a, 0, -sg * d, E.GO], [0.5, 0, 0, E.STOP], [1 - a, 0, sg * d]] : [[a, -sg * d, 0, E.GO], [0.5, 0, 0, E.STOP], [1 - a, sg * d, 0]]; }
    k.g("Fast blur", { move: mv(L * 1.5, 0.1) }, function () { strip(-L * 0.4, L * 1.4, -T * 0.1, T * 1.2, "bg", 0); }, { blur: 24 * unit(w, h) });
    k.layer("Streaks");
    [["muted/55", 0.0], ["primary", 0.33], ["secondary", 0.66], ["text/70", 0.5]].forEach(function (g, j) {
      k.g("Streaks " + (j + 1), { move: mv(L * (1.8 + j * 0.05), 0) }, function () {
        for (i = j; i < n; i += 4) { strip(L * (rnd(i + 3) * 0.85 - 0.75), L * (0.9 + rnd(i + 40) * 0.85), T * (i + 0.5 + (rnd(i) - 0.5) * 0.7) / n, T * (0.004 + rnd(i + 9) * 0.016), g[0], T * 0.01); }
      }, c.motionBlur !== false ? { blur: 10 * unit(w, h) } : null);
    });
  });

  D("cam-diagonal-cut", {
    full: true, mid: 0.5, dur: 0.95,
    best: "Energetic section changes in promos and reels.",
    tip: "Angle tilts the bands. They use your brand's two colors, so the cut feels designed."
  }, function (k, c, w, h) {
    var sg = c.direction === "right" ? 1 : -1, lean = Math.tan((Number(c.tiltY) || 14) * Math.PI / 180) * h / 2;
    [["Accent band", "secondary", 0.2], ["Brand band", "primary", 0.12], ["Cover band", "bg", 0.04]].forEach(function (b, i) {
      var m = w * b[2], x0 = -lean - m, x1 = w + lean + m, d = w + lean * 2 + m + 12;
      k.g(b[0], { move: [[i * 0.05, -sg * d, 0, E.INOUT], [0.43 + i * 0.015, 0, 0, E.EVEN], [0.6 - i * 0.03, 0, 0, E.INOUT], [1 - i * 0.03, sg * d, 0]] }, function () {
        k.poly([[x0 + lean, -6], [x1 + lean, -6], [x1 - lean, h + 6], [x0 - lean, h + 6]], { f: b[1], close: 1 });
      });
    });
  });

  /* ---------- Transitions: each one covers the frame at its middle marker ---------- */

  D("tr-glass-wipe", {
    full: true, mid: 0.5, dur: 1.1,
    best: "Clean product demos: a pane of glass slides over the cut.",
    tip: "Place your cut under the marker in the middle. Glass Frost is how see-through the leading edge is."
  }, function (k, c, w, h) {
    var up = c.direction === "bottom-up", sg = c.direction === "right-to-left" ? -1 : 1, L = up ? h : w, T = up ? w : h, frost = Math.round((Number(c.frostOpacity) || 0.62) * 100), D2 = L * 1.9, g = Number(c.edgeGlow) || 0;
    function pane(a, b, col) { if (up) { k.box(-4, h - b, w + 8, b - a, { f: col, rr: 0 }); } else { k.box(sg > 0 ? a : w - b, -4, b - a, h + 8, { f: col, rr: 0 }); } }
    function an() { return { move: up ? [[0, 0, D2, E.INOUT], [0.46, 0, 0, E.EVEN], [0.54, 0, 0, E.INOUT], [1, 0, -D2]] : [[0, -sg * D2, 0, E.INOUT], [0.46, 0, 0, E.EVEN], [0.54, 0, 0, E.INOUT], [1, sg * D2, 0]] }; }
    k.g("Frosted edge", an(), function () { pane(-L * 0.42, L * 1.42, "solid/" + frost); pane(-L * 0.24, L * 1.24, "raised2"); });
    k.g("Glass pane", an(), function () { pane(-L * 0.08, L * 1.08, "solid"); });
    k.g("Reflections", an(), function () {
      if (up) { k.poly([[0, h * 0.2], [w, h * 0.02], [w, h * 0.16], [0, h * 0.4]], { f: "white/7", close: 1 }); k.poly([[0, h * 0.56], [w, h * 0.36], [w, h * 0.42], [0, h * 0.64]], { f: "white/5", close: 1 }); }
      else { k.poly([[w * 0.2, -4], [w * 0.36, -4], [w * 0.2, h + 4], [w * 0.04, h + 4]], { f: "white/7", close: 1 }); k.poly([[w * 0.62, -4], [w * 0.68, -4], [w * 0.52, h + 4], [w * 0.46, h + 4]], { f: "white/5", close: 1 }); }
    });
    if (g > 0) {
      k.g("Edge light", an(), function () { [-0.42, 1.42].forEach(function (e) { var p = e * L, q = Math.max(4, L * 0.004); pane(p - q, p + q, "primary"); }); });
      k.g("Edge glow", an(), function () { [-0.42, 1.42].forEach(function (e) { var p = e * L, q = g * 1.6 * unit(w, h); pane(p - q, p + q, "primary/80"); }); }, { blur: g * 2.4 * unit(w, h) });
    }
  });

  D("tr-iris-spotlight", {
    full: true, mid: 0.5, dur: 1.2,
    best: "Closing on one detail and opening on the next scene.",
    tip: "Origin X and Origin Y are the point the circle closes on, so aim it at the thing that matters."
  }, function (k, c, w, h) {
    var ox = w * (Number(c.originX) || 50) / 100, oy = h * (Number(c.originY) || 50) / 100, R = Math.sqrt(w * w + h * h) * 0.86, n = 12, i;
    for (i = 0; i < n; i++) {
      (function (a, col, j) {
        var nx = Math.cos(a), ny = Math.sin(a), tx = -ny, ty = nx;
        k.g("Blade " + (j + 1), { move: [[0, nx * R, ny * R, E.INOUT], [0.45, 0, 0, E.EVEN], [0.55, 0, 0, E.INOUT], [1, nx * R, ny * R]] }, function () {
          k.poly([[ox + tx * R * 1.5, oy + ty * R * 1.5], [ox - tx * R * 1.5, oy - ty * R * 1.5], [ox - tx * R * 1.5 + nx * R * 1.7, oy - ty * R * 1.5 + ny * R * 1.7], [ox + tx * R * 1.5 + nx * R * 1.7, oy + ty * R * 1.5 + ny * R * 1.7]], { f: col, close: 1 });
        });
      })(i * Math.PI * 2 / n + 0.13, "bg", i);
    }
    if (c.ringGlow !== false) {
      k.layer("Light ring");
      k.g("Light ring", { scale: [[0, 100, E.INOUT], [0.45, 0, E.EVEN], [0.55, 0, E.INOUT], [1, 100]] }, function () { k.dot(ox, oy, R, { s: "secondary", sw: 74 * unit(w, h) }); });
      k.g("Spark", { scale: [[0.42, 0, E.OUT], [0.5, 100, E.IN], [0.58, 0]] }, function () { k.dot(ox, oy, 14 * unit(w, h), { f: "white" }); });
    }
  });

  D("tr-blinds-slat", {
    full: true, mid: 0.5, dur: 1.15,
    best: "Moving between chapters in longer walkthroughs.",
    tip: "Slats changes the rhythm; a higher Slat Stagger makes it ripple across the frame."
  }, function (k, c, w, h) {
    var n = Math.max(3, Math.min(20, Math.round(Number(c.slatCount) || 8))), st = Math.min(0.24 / Math.max(1, n - 1), (Number(c.stagger) || 0.04) * 0.6), sw = w / n, i;
    for (i = 0; i < n; i++) {
      (function (j) {
        var a = j * st;
        k.g("Slat " + (j + 1), { scale: [[a, [0, 100], E.INOUT], [a + 0.22, [100, 100], E.EVEN], [0.54 + a, [100, 100], E.INOUT], [0.76 + a, [0, 100]]] }, function () {
          k.box(j * sw - 1, -4, sw + 2, h + 8, { f: "bg", rr: 0 });
          k.box(j * sw - 1, -4, sw * 0.5, h + 8, { f: "raised", rr: 0 });
          k.box(j * sw + sw - 3, -4, 4, h + 8, { f: "primary/80", rr: 0 });
        });
      })(i);
    }
  });

  D("tr-liquid-morph", {
    full: true, mid: 0.5, dur: 1.25,
    best: "Playful brands: a wave of color washes the old scene away.",
    tip: "Wave Bulge is how big the wave is. The two leading waves use your brand colors."
  }, function (k, c, w, h) {
    var sg = c.direction === "right-to-left" ? -1 : 1, d = w * (Number(c.curveDepth) || 35) / 100 * 0.36;
    function wave(x0, x1, col, ph) {
      var X = function (v) { return sg > 0 ? v : w - v; }, v = [], q = h / 4, i, s;
      function edge(x, dir) {
        for (i = 0; i <= 4; i++) { s = dir > 0 ? i : 4 - i; v.push([X(x + Math.sin(ph + s * 1.9) * d), -h * 0.06 + s * q * 1.12, 0, i ? -q * 0.45 * dir : 0, 0, i < 4 ? q * 0.45 * dir : 0]); }
      }
      edge(x1, 1); edge(x0, -1);
      k.poly(v, { f: col, close: 1 });
    }
    [["Accent wave", "secondary", 0.36, 0.2], ["Brand wave", "primary", 0.24, 1.4], ["Cover wave", "bg", 0.13, 2.6]].forEach(function (g, i) {
      var m = w * g[2], D3 = w + m + d + 12;
      k.g(g[0], { move: [[i * 0.05, -sg * D3, 0, E.INOUT], [0.43 + i * 0.015, 0, 0, E.EVEN], [0.6 - i * 0.03, 0, 0, E.INOUT], [1 - i * 0.03, sg * D3, 0]] }, function () { wave(-m, w + m, g[1], g[3]); });
    });
  });

  D("tr-zoom-portal", {
    full: true, mid: 0.5, dur: 1,
    best: "Diving from an overview into a feature.",
    tip: "Warp Depth pushes the frames past the camera. Add Motion Blur in the timeline for extra speed."
  }, function (k, c, w, h) {
    var u = unit(w, h), out = Math.max(110, Number(c.zoomDepth) || 220), i;
    if (c.streakLines !== false) {
      k.g("Speed lines", { op: [[0, 0], [0.12, 100, E.EVEN], [0.8, 100], [1, 0]], scale: [[0, 40, E.IN], [1, 190]] }, function () {
        for (i = 0; i < 22; i++) { var a = i * Math.PI * 2 / 22 + rnd(i) * 0.12, r1 = w * (0.2 + rnd(i + 7) * 0.1), r2 = w * (0.42 + rnd(i + 19) * 0.2); k.line(w / 2 + Math.cos(a) * r1, h / 2 + Math.sin(a) * r1 * 0.7, w / 2 + Math.cos(a) * r2, h / 2 + Math.sin(a) * r2 * 0.7, { s: i % 3 ? "white/45" : "secondary", sw: 5 * u }); }
      });
    }
    [["primary", 0], ["secondary", 0.07], ["raised2", 0.14], ["bg", 0.2]].forEach(function (g, j) {
      k.g("Portal " + (j + 1), { scale: [[g[1], 0, E.IN], [0.48, 100, E.EVEN], [0.52, 100, E.IN], [0.92, out]], op: [[0.52, 100, E.SOFT], [0.92, 0]] }, function () {
        var m = 0.2 - j * 0.045;
        k.box(-w * m, -h * m, w * (1 + m * 2), h * (1 + m * 2), { f: g[0] === "raised2" ? "solid" : g[0], rr: 60 * u });
      }, { pv: [w / 2, h / 2] });
    });
  });

  D("tr-glitch-slice", {
    full: true, mid: 0.5, dur: 0.6,
    best: "Tech and gaming cuts that hit hard and fast.",
    tip: "Pair it with the Digital Glitch sound. More Slice Bands looks busier, RGB Split widens the color edges."
  }, function (k, c, w, h) {
    var n = Math.max(3, Math.min(20, Math.round(Number(c.slices) || 7))), sp = (Number(c.rgbSplit) || 8) * 2.4 * unit(w, h), i;
    for (i = 0; i < n; i++) {
      (function (j) {
        var side = rnd(j + 2) > 0.5 ? 1 : -1, a = 0.02 + rnd(j + 11) * 0.22, b = 0.6 + rnd(j + 23) * 0.24, y = j * h / n, hh = h / n + 2, jit = (rnd(j + 5) - 0.5) * w * 0.06;
        k.g("Slice " + (j + 1), { move: [[a, side * w * 1.25, 0, E.EVEN], [a + 0.1, -side * w * 0.03, 0, E.EVEN], [a + 0.13, 0, 0, E.EVEN], [0.44, 0, 0, E.EVEN], [0.46, jit, 0, E.EVEN], [0.5, jit, 0, E.EVEN], [0.52, 0, 0, E.EVEN], [b, 0, 0, E.EVEN], [b + 0.1, -side * w * 1.25, 0]] }, function () {
          k.box(-w * 0.1 - sp, y - 1, w * 1.2, hh, { f: "danger", rr: 0 });
          k.box(-w * 0.1 + sp, y - 1, w * 1.2, hh, { f: "secondary", rr: 0 });
          k.box(-w * 0.1, y - 1, w * 1.2, hh, { f: j % 3 === 1 ? "primary" : "bg", rr: 0 });
          k.box(w * (0.1 + rnd(j + 31) * 0.5), y + hh * 0.3, w * (0.08 + rnd(j + 37) * 0.2), hh * 0.18, { f: "white/55", rr: 0 });
        });
      })(i);
    }
  });

  D("tr-shutter-split", {
    full: true, mid: 0.5, dur: 1,
    best: "A confident chapter break with a line of light where the doors meet.",
    tip: "Blade Angle tilts the seam. At 0 it closes like a camera shutter, at 15 to 20 it feels more dynamic."
  }, function (k, c, w, h) {
    var a = (Number(c.angle) || 0) * Math.PI / 180, R = Math.sqrt(w * w + h * h), nx = -Math.sin(a), ny = Math.cos(a), tx = Math.cos(a), ty = Math.sin(a), cx = w / 2, cy = h / 2;
    function door(sg, col) {
      k.g(sg < 0 ? "Upper door" : "Lower door", { move: [[0, nx * R * 0.72 * sg, ny * R * 0.72 * sg, E.INOUT], [0.45, 0, 0, E.EVEN], [0.55, 0, 0, E.INOUT], [1, nx * R * 0.72 * sg, ny * R * 0.72 * sg]] }, function () {
        k.poly([[cx - tx * R - nx * 2 * sg, cy - ty * R - ny * 2 * sg], [cx + tx * R - nx * 2 * sg, cy + ty * R - ny * 2 * sg], [cx + tx * R + nx * R * sg, cy + ty * R + ny * R * sg], [cx - tx * R + nx * R * sg, cy - ty * R + ny * R * sg]], { f: col, close: 1 });
        if (c.edgeGlow !== false) { k.line(cx - tx * R + nx * 5 * sg, cy - ty * R + ny * 5 * sg, cx + tx * R + nx * 5 * sg, cy + ty * R + ny * 5 * sg, { s: "primary", sw: 6 * unit(w, h), cap: 1 }); }
      });
    }
    door(-1, "bg"); door(1, "bg");
    if (c.edgeGlow !== false) {
      k.layer("Seam light");
      k.g("Seam light", { op: [[0.38, 0], [0.47, 100, E.EVEN], [0.53, 100], [0.66, 0]] }, function () { k.line(cx - tx * R, cy - ty * R, cx + tx * R, cy + ty * R, { s: "primary", sw: 34 * unit(w, h) }); }, { blur: 40 * unit(w, h) });
      k.g("Seam mark", { scale: [[0.4, 0, E.BACK], [0.48, 100, E.EVEN], [0.52, 100, E.IN], [0.6, 0]] }, function () { k.dot(cx, cy, 58 * unit(w, h), { f: "primary" }); k.icon("bolt", cx, cy, 62 * unit(w, h), { c: "on" }); });
    }
  });

  D("tr-card-flip-3d", {
    full: true, mid: 0.5, dur: 1.2,
    best: "Turning from a problem to its answer.",
    tip: "Flip Axis picks a sideways or a head-over-heels flip. Swap the mark on the card for your logo."
  }, function (k, c, w, h) {
    var u = unit(w, h), v = c.axis === "vertical", thin = Math.max(0, Math.cos((Number(c.tiltY) || 180) * Math.PI / 360) * 100);
    function s(a, b) { return v ? [b, a] : [a, b]; }
    k.g("Turning card", { op: [[0, 0, E.EVEN], [0.03, 100, E.EVEN], [0.97, 100, E.EVEN], [1, 0]], scale: [[0, s(thin, 46), E.OUT], [0.26, s(54, 54), E.INOUT], [0.46, s(130, 130), E.EVEN], [0.54, s(130, 130), E.INOUT], [0.74, s(54, 54), E.IN], [1, s(thin, 46)]] }, function () {
      k.box(0, 0, w, h, { f: "primary", rr: 64 * u });
      k.box(14 * u, 14 * u, w - 28 * u, h - 28 * u, { f: "bg", rr: 52 * u });
      k.box(60 * u, 60 * u, w - 120 * u, h - 120 * u, { s: "line", sw: 4 * u, rr: 34 * u });
      k.dot(w / 2, h / 2, 170 * u, { f: "primary/18" });
      k.dot(w / 2, h / 2, 118 * u, { f: "primary" });
      k.icon("bolt", w / 2, h / 2, 130 * u, { c: "on" });
    }, { pv: [w / 2, h / 2] });
  });

  D("tr-fade-blur-dissolve", {
    full: true, mid: 0.5, dur: 1.2,
    best: "Soft scene changes for calm, high-end films.",
    tip: "Peak Blur sets how soft the lights are. Great under a line of voice-over, where a hard cut would jar."
  }, function (k, c, w, h) {
    var u = unit(w, h), bl = (Number(c.blurAmount) || 22) * 7 * u, sc = 100 + (Number(c.scaleBump) || 0) * 3;
    k.g("Veil", { op: [[0, 0, E.INOUT], [0.46, 100, E.EVEN], [0.54, 100, E.INOUT], [1, 0]] }, function () { k.box(-4, -4, w + 8, h + 8, { f: "bg", rr: 0 }); });
    [[0.24, 0.3, 0.26, "primary/70", -0.1, 0.06], [0.76, 0.64, 0.3, "secondary/55", 0.12, -0.08], [0.55, 0.2, 0.18, "white/35", 0.05, 0.12], [0.36, 0.84, 0.2, "violet/55", -0.08, -0.1]].forEach(function (b, i) {
      k.g("Light " + (i + 1), { op: [[0.04 + i * 0.03, 0, E.INOUT], [0.48, 100, E.INOUT], [0.96 - i * 0.03, 0]], move: [[0, -b[4] * w, -b[5] * h, E.EVEN], [1, b[4] * w, b[5] * h]], scale: [[0, 80, E.INOUT], [0.5, sc, E.INOUT], [1, 80]] }, function () { k.dot(w * b[0], h * b[1], Math.max(w, h) * b[2] * 0.7, { f: b[3] }); }, { blur: bl });
    });
  });

  D("tr-grid-mosaic", {
    full: true, mid: 0.5, dur: 1.25,
    best: "Feature round-ups and grids: tiles close in, then clear.",
    tip: "Match Columns and Rows to a bento layout in the next scene and the tiles seem to become it."
  }, function (k, c, w, h) {
    var cols = Math.max(2, Math.min(10, Math.round(Number(c.cols) || 5))), rows = Math.max(1, Math.min(7, Math.round(Number(c.rows) || 3))), tw = w / cols, th = h / rows, max = cols + rows - 2 || 1, i, j;
    for (j = 0; j < rows; j++) {
      for (i = 0; i < cols; i++) {
        (function (x, y, a, hot) {
          k.g("Tile " + (y * cols + x + 1), { scale: [[a, 0, E.OUT], [a + 0.24, 102, E.EVEN], [0.53 + a, 102, E.IN], [0.75 + a, 0]] }, function () {
            k.box(x * tw - 1, y * th - 1, tw + 2, th + 2, { f: hot ? "primary" : "bg", rr: 0 });
            if (!hot) { k.box(x * tw + 10, y * th + 10, tw - 20, th - 20, { f: "raised", rr: 16 * unit(w, h) }); }
            k.icon(["bolt", "chart", "lock", "users", "spark", "cloud", "chat", "heart", "globe", "card"][(x * 3 + y * 4) % 10], (x + 0.5) * tw, (y + 0.5) * th, Math.min(tw, th) * 0.24, { c: hot ? "on" : "muted/70" });
          });
        })(i, j, 0.22 * (i + j) / max, (i * 2 + j * 3) % 5 === 1);
      }
    }
  });

  /* ---------- Backgrounds ---------- */

  D("bg-dot-matrix", {
    full: true, dur: 2.4,
    best: "A quiet technical backdrop behind windows and headlines.",
    tip: "Loops without a jump: the pattern drifts by exactly one dot. Turn on Transparent to lay it over footage."
  }, function (k, c, w, h) {
    var u = unit(w, h), sp = Math.max(6, Number(c.spacing) || 16) * 3 * u, sec = 5 / speed(c), nx = Math.ceil(w / sp) + 3, ny = Math.ceil(h / sp) + 3;
    base(k, w, h);
    glow(k, "Color glow", w * 0.3, h * 0.2, 430 * u, "primary/38", { float: [w * 0.22, h * 0.18, 5] });
    glow(k, "Second glow", w * 0.8, h * 0.9, 360 * u, "secondary/24", { float: [-w * 0.18, -h * 0.14, 6] });
    k.layer("Pattern");
    if (c.pattern === "grid") {
      k.g("Grid lines", { drift: [sp * 2, sp * 2, sec * 1.6] }, function () {
        k.line(-sp * 2, -sp * 2, -sp * 2, h + sp * 2, { s: "text/12", sw: 1.6 * u, cap: 1, rp: [[Math.ceil(nx / 2) + 2, sp * 2, 0]] });
        k.line(-sp * 2, -sp * 2, w + sp * 2, -sp * 2, { s: "text/12", sw: 1.6 * u, cap: 1, rp: [[Math.ceil(ny / 2) + 2, 0, sp * 2]] });
      });
      k.g("Bright crossings", { drift: [sp * 2, sp * 2, sec * 1.6], pulse: null }, function () { k.grid(-sp * 2, -sp * 2, Math.ceil(nx / 4) + 2, Math.ceil(ny / 4) + 2, sp * 4, sp * 4, 9 * u, { f: "primary", an: { pulse: [25, 100, 1.2] } }); });
    } else {
      k.g("Dots", { drift: [sp, sp, sec] }, function () { k.grid(-sp, -sp, nx, ny, sp, sp, Math.max(2.5, sp * 0.11), { f: "text/38" }); });
      k.g("Bright dots", { drift: [sp * 4, sp * 4, sec * 4] }, function () { k.grid(-sp * 4, -sp * 4, Math.ceil(nx / 4) + 3, Math.ceil(ny / 4) + 3, sp * 4, sp * 4, Math.max(5, sp * 0.26), { f: "primary", an: { pulse: [30, 100, 1.1] } }); });
    }
  });

  D("bg-mesh-aura", {
    full: true, dur: 3,
    best: "Soft color behind quotes, pricing and end cards.",
    tip: "Uses your two brand colors first. Softness makes the clouds larger and softer, Intensity sets how strong they are."
  }, function (k, c, w, h) {
    var n = Math.max(2, Math.min(8, Math.round(Number(c.blobCount) || 3))), r = Math.max(w, h) * (Number(c.auraSpread) || 52) / 100 * 0.5, a = Math.round((Number(c.auraOpacity) || 0.45) * 100), cols = ["primary", "secondary", "violet", "pink", "info"], pos = [[0.22, 0.28], [0.8, 0.3], [0.56, 0.88], [0.1, 0.86], [0.92, 0.84], [0.5, 0.1], [0.34, 0.6], [0.7, 0.62]], i;
    base(k, w, h);
    for (i = 0; i < n; i++) { glow(k, "Cloud " + (i + 1), w * pos[i][0], h * pos[i][1], r * (1 - i * 0.06), cols[i % 5] + "/" + a, { float: [w * (i % 2 ? -0.16 : 0.18), h * (i % 3 ? 0.18 : -0.14), 3.6 + i * 0.7] }, r * 0.5); }
  });

  D("bg-bento-reveal", {
    w: 1280, h: 720, card: null, dur: 2.2, enter: 0.2,
    best: "One slide that shows everything your product does.",
    tip: "Every tile is a group with its own text, so swap icons and lines for your features. Tile Gap spaces them."
  }, function (k, c, w, h) {
    var g = Math.max(2, Number(c.tileGap) || 8) * 2, cw = (w - g * 3) / 4, ch = (h - g * 2) / 3, st = Math.min(0.09, Number(c.stagger) || 0.07), i = 0;
    function tile(name, x, y, cs, rs, fn, col) {
      var a = 0.04 + st * i++, X = x * (cw + g), Y = y * (ch + g), W = cs * cw + (cs - 1) * g, H = rs * ch + (rs - 1) * g;
      k.g(name, { pop: [a, a + 0.28, 84] }, function () { k.box(X, Y, W, H, { f: col || "solid", s: col ? null : "edge", sw: 1.5, r: Math.max(8, (Number(c.borderRadius) || 12) * 1.7) }); fn(X, Y, W, H, a + 0.1); });
    }
    tile("Analytics tile", 0, 0, 2, 2, function (x, y, W, H, a) {
      k.text("See every number live", x + 34, y + 52, 30, { w: 700, mw: W - 68, n: "Title" });
      k.text("Dashboards that update while you watch", x + 34, y + 92, 19, { c: "muted", mw: W - 68, n: "Text" });
      k.lineChart(x + 34, y + 150, W - 68, H - 190, [20, 32, 28, 46, 42, 60, 74, 92], { at: a, len: 0.5, sw: 5, min: 0 });
    });
    tile("Uptime tile", 2, 0, 1, 1, function (x, y, W, H, a) {
      k.text("99.9%", x + 26, y + H * 0.42, 56, { w: 800, mw: W - 52, fx: { do: "count", at: [a, a + 0.4] }, n: "Number" });
      k.text("Uptime", x + 26, y + H * 0.74, 20, { c: "muted", n: "Text" });
    });
    tile("Security tile", 3, 0, 1, 1, function (x, y, W, H) {
      k.icon("shield", x + 58, y + H * 0.36, 58, { c: "on", sw: 1.8 });
      k.text("Secure by default", x + 26, y + H * 0.76, 21, { w: 700, c: "on", mw: W - 52, n: "Text" });
    }, "primary");
    tile("Teamwork tile", 2, 1, 2, 1, function (x, y, W, H, a) {
      k.text("Work together", x + 30, y + H * 0.36, 27, { w: 700, mw: W * 0.55, n: "Title" });
      k.text("Comments, mentions, live cursors", x + 30, y + H * 0.62, 18, { c: "muted", mw: W * 0.58, n: "Text" });
      [0, 1, 2, 3].forEach(function (j) { k.avatar(x + W - 170 + j * 40, y + H / 2, 28, j, { ring: "solid", an: { pop: [a + j * 0.04, a + 0.2 + j * 0.04, 0] } }); });
    });
    tile("Speed tile", 0, 2, 1, 1, function (x, y, W, H) {
      k.icon("bolt", x + 54, y + H * 0.36, 50, { c: "warning" });
      k.text("Loads in 12 ms", x + 26, y + H * 0.76, 21, { w: 700, mw: W - 52, n: "Text" });
    });
    tile("Search tile", 1, 2, 2, 1, function (x, y, W, H, a) {
      k.text("Find anything", x + 30, y + H * 0.28, 25, { w: 700, n: "Title" });
      k.box(x + 30, y + H * 0.48, W - 60, 60, { f: "raised", s: "line", sw: 1.5, r: 14 });
      k.icon("search", x + 62, y + H * 0.48 + 30, 24, { c: "muted" });
      k.text("invoices from March", x + 90, y + H * 0.48 + 30, 21, { mw: W - 160, fx: { do: "type", at: [a, a + 0.36] }, n: "Query" });
    });
    tile("Automation tile", 3, 2, 1, 1, function (x, y, W, H, a) {
      k.toggle(x + 26, y + H * 0.24, 84, 46, Math.min(0.8, a + 0.12), true);
      k.text("Runs by itself", x + 26, y + H * 0.76, 21, { w: 700, mw: W - 52, n: "Text" });
    });
  });

  D("bg-horizon-grid", {
    full: true, dur: 2.4,
    best: "Launch titles with a retro, forward-moving feel.",
    tip: "The floor rolls toward the camera and loops cleanly. Horizon Height moves the skyline up or down."
  }, function (k, c, w, h) {
    var u = unit(w, h), hy = h * Math.max(20, Math.min(75, Number(c.horizonY) || 42)) / 100, q = 1.36, i, y, sec = 1.5 / speed(c), sun = 170 * u;
    base(k, w, h);
    glow(k, "Sky glow", w / 2, hy, 620 * u, "primary/45", { breathe: [94, 108, 3] });
    k.layer("Sun");
    k.g("Sun", { float: [0, -14 * u, 3.4] }, function () {
      k.dot(w / 2, hy - sun * 0.6, sun, { f: "secondary" });
      for (i = 0; i < 6; i++) { k.box(w / 2 - sun, hy - sun * 0.56 + i * sun * 0.16, sun * 2, sun * (0.02 + i * 0.016), { f: "bg", rr: 0 }); }
    });
    k.g("Ground", null, function () { k.box(-4, hy, w + 8, h - hy + 8, { f: "bg", rr: 0 }); });
    k.g("Lines to the horizon", null, function () { for (i = -14; i <= 14; i++) { k.line(w / 2 + i * w * 0.012, hy, w / 2 + i * w * 0.17, h + 10, { s: "primary/80", sw: 2.4 * u, cap: 1 }); } });
    k.g("Rolling lines", { cycle: { s: [[0, [100, 100]], [sec, [100, q * 100]]] } }, function () { for (i = 0, y = 5 * u; y < (h - hy) * 1.05; i++, y *= q) { k.line(-4, hy + y, w + 4, hy + y, { s: "primary/80", sw: Math.max(0.6, y * 0.011), cap: 1 }); } }, { pv: [w / 2, hy] });
    k.layer("Haze");
    k.g("Haze", null, function () { k.oval(w / 2, hy + 6 * u, w * 1.2, 46 * u, { f: "bg/90" }); }, { blur: 30 * u });
    k.g("Horizon line", null, function () { k.line(-4, hy, w + 4, hy, { s: "secondary", sw: 4 * u, cap: 1 }); });
  });

  D("bg-aurora-ribbon", {
    full: true, dur: 3,
    best: "Calm, slow openings and voice-over sections.",
    tip: "Wave Height gives the ribbons more swing. They breathe at different speeds, so it never looks looped."
  }, function (k, c, w, h) {
    var u = unit(w, h), amp = (Number(c.waveAmp) || 26) * 5 * u, a = Math.round((Number(c.auraOpacity) || 0.55) * 100);
    base(k, w, h);
    [["Deep ribbon", 0.62, 0.34, "violet", 0.4, 150], ["Brand ribbon", 0.5, 0.26, "primary", 1.7, 90], ["Bright ribbon", 0.4, 0.13, "secondary", 3, 46]].forEach(function (r, i) {
      k.g(r[0], { float: [w * (i % 2 ? 0.07 : -0.08), h * (i % 2 ? -0.05 : 0.06), 2.8 + i * 0.8] }, function () {
        var pts = [], j, x, y;
        for (j = 0; j <= 4; j++) { x = -w * 0.3 + j * w * 0.4; y = h * r[1] + Math.sin(r[4] + j * 1.5) * amp * (1 + i * 0.2) - j * h * 0.04; pts.push([x, y]); }
        k.curve(pts, { s: r[3] + "/" + a, sw: h * r[2], cap: 1 });
      }, { blur: r[5] * u });
    });
    k.layer("Stars");
    k.g("Stars", { fade: [0.1, 0.6] }, function () { for (var i = 0; i < 34; i++) { k.dot(w * rnd(i + 1), h * 0.62 * rnd(i + 51), (1.4 + rnd(i + 90) * 2.4) * u, { f: "text/" + Math.round(25 + rnd(i + 7) * 45) }); } });
  });

  D("bg-radial-pulse", {
    full: true, dur: 2.4,
    best: "Alerts, live signals and anything that spreads outward.",
    tip: "Put your logo or icon in the middle. Ring Count sets how close together the waves are."
  }, function (k, c, w, h) {
    var u = unit(w, h), n = Math.max(2, Math.min(9, Math.round(Number(c.ringCount) || 5))), R = Math.sqrt(w * w + h * h) / 2, sec = 3.6 / speed(c), i;
    base(k, w, h);
    glow(k, "Center glow", w / 2, h / 2, 330 * u, "primary/50", { breathe: [86, 112, 1.6] });
    k.layer("Rings");
    k.g("Guide lines", null, function () { k.line(w / 2 - R, h / 2, w / 2 + R, h / 2, { s: "text/9", sw: 1.5 * u, cap: 1 }); k.line(w / 2, h / 2 - R, w / 2, h / 2 + R, { s: "text/9", sw: 1.5 * u, cap: 1 }); [0.25, 0.5, 0.75].forEach(function (f) { k.dot(w / 2, h / 2, R * f, { s: "text/9", sw: 1.5 * u }); }); });
    for (i = 0; i < n; i++) {
      (function (j) {
        k.g("Ring " + (j + 1), { cycle: { at: -j * sec / n, s: [[0, 0], [sec, 100]], o: [[0, 0], [sec * 0.08, 90], [sec * 0.75, 30], [sec, 0]] } }, function () { k.dot(w / 2, h / 2, R, { s: j % 2 ? "secondary" : "primary", sw: 12 * u }); });
      })(i);
    }
    k.g("Center", { breathe: [92, 106, 0.9] }, function () { k.dot(w / 2, h / 2, 46 * u, { f: "primary" }); k.dot(w / 2, h / 2, 18 * u, { f: "on" }); });
  });

  D("bg-spotlight-beam", {
    full: true, dur: 2.2,
    best: "Putting a product or a name on stage.",
    tip: "Stand your subject in the pool of light. Beam Spread opens the cone."
  }, function (k, c, w, h) {
    var u = unit(w, h), bw = w * (Number(c.beamWidth) || 48) / 100, a = Number(c.auraOpacity) || 0.4, top = 30 * u, fy = h * 0.88, i;
    base(k, w, h);
    k.g("Wide beam", { fade: [0, 0.4], breathe: [98, 103, 2.4] }, function () { k.poly([[w / 2 - 50 * u, top], [w / 2 + 50 * u, top], [w / 2 + bw * 0.62, fy], [w / 2 - bw * 0.62, fy]], { f: "primary/" + Math.round(a * 60), close: 1 }); }, { blur: 60 * u, pv: [w / 2, top] });
    k.g("Inner beam", { fade: [0.05, 0.45] }, function () { k.poly([[w / 2 - 34 * u, top], [w / 2 + 34 * u, top], [w / 2 + bw * 0.4, fy], [w / 2 - bw * 0.4, fy]], { f: "white/" + Math.round(a * 34), close: 1 }); }, { blur: 46 * u });
    k.g("Pool of light", { zoom: [0.06, 0.46, 60] }, function () { k.oval(w / 2, fy, bw * 1.3, h * 0.16, { f: "white/" + Math.round(a * 85) }); }, { blur: 40 * u });
    k.layer("Lamp");
    k.g("Lamp", { drop: [0, 0.24, 60 * u] }, function () {
      k.line(w / 2, -10, w / 2, 8 * u, { s: "muted", sw: 8 * u });
      k.poly([[w / 2 - 44 * u, 4 * u], [w / 2 + 44 * u, 4 * u], [w / 2 + 76 * u, 56 * u], [w / 2 - 76 * u, 56 * u]], { f: "raised2", s: "edge", sw: 2 * u, close: 1 });
      k.oval(w / 2, 56 * u, 146 * u, 20 * u, { f: "white" });
    });
    for (i = 0; i < 16; i++) { (function (j) { var y = h * (0.18 + rnd(j) * 0.62), sp = bw * 0.42 * (y / fy); k.g("Dust " + (j + 1), { float: [(rnd(j + 5) - 0.5) * 90 * u, -(30 + rnd(j + 9) * 70) * u, 1.8 + rnd(j + 2) * 2] }, function () { k.dot(w / 2 + (rnd(j + 13) - 0.5) * 2 * sp, y, (2 + rnd(j + 21) * 3.4) * u, { f: "white/" + Math.round(35 + rnd(j + 33) * 45), an: { pulse: [20, 100, 1 + rnd(j + 3)] } }); }); })(i); }
  });

  D("bg-circuit-lines", {
    full: true, dur: 2.4,
    best: "Infrastructure, integrations and data moving between systems.",
    tip: "Each trace carries a pulse that never stops. Traces adds more wires."
  }, function (k, c, w, h) {
    var u = unit(w, h), n = Math.max(2, Math.min(14, Math.round(Number(c.traceCount) || 5))), sp = speed(c), i, traces = [];
    base(k, w, h);
    glow(k, "Glow", w * 0.72, h * 0.4, 460 * u, "primary/26", { float: [-w * 0.2, h * 0.16, 5] });
    for (i = 0; i < n; i++) {
      (function (j) {
        var y0 = h * (j + 0.6) / (n + 0.2), y1 = y0 + (rnd(j + 4) - 0.5) * h * 0.34, x1 = w * (0.12 + rnd(j + 8) * 0.26), d1 = Math.abs(y1 - y0), y2 = y1 + (rnd(j + 15) - 0.5) * h * 0.3, x2 = w * (0.58 + rnd(j + 12) * 0.2), d2 = Math.abs(y2 - y1);
        traces.push([[-20, y0], [x1, y0], [x1 + d1, y1], [Math.max(x1 + d1 + 60 * u, x2), y1], [Math.max(x1 + d1 + 60 * u, x2) + d2, y2], [w + 20, y2]]);
      })(i);
    }
    k.layer("Traces");
    k.g("Wires", null, function () { traces.forEach(function (t) { k.poly(t, { s: "text/16", sw: 4 * u }); }); });
    k.g("Pulses", null, function () { traces.forEach(function (t, j) { k.poly(t, { s: j % 3 === 1 ? "secondary" : "primary", sw: 5.5 * u, an: { run: [(2.6 + rnd(j) * 1.6) / sp, 16, -rnd(j + 70) * 2] } }); }); });
    k.g("Nodes", null, function () { traces.forEach(function (t, j) { [1, 3].forEach(function (p) { k.dot(t[p][0], t[p][1], 13 * u, { f: "bg", s: "text/40", sw: 4 * u }); k.dot(t[p][0], t[p][1], 5.5 * u, { f: j % 3 === 1 ? "secondary" : "primary", an: { pulse: [25, 100, 0.7 + rnd(j + p)] } }); }); }); });
  });

  D("bg-glass-orbs", {
    full: true, dur: 3,
    best: "Soft, premium depth behind a headline or phone.",
    tip: "Orbs float at their own pace. Orb Size and Opacity set how large and how solid the glass looks."
  }, function (k, c, w, h) {
    var n = Math.max(2, Math.min(8, Math.round(Number(c.blobCount) || 4))), r0 = Math.min(w, h) * (Number(c.auraSpread) || 36) / 100 * 0.62, a = Math.round((Number(c.auraOpacity) || 0.35) * 100), pos = [[0.18, 0.3, 1], [0.82, 0.64, 1.2], [0.66, 0.2, 0.62], [0.32, 0.82, 0.74], [0.06, 0.74, 0.5], [0.94, 0.22, 0.56], [0.5, 0.52, 0.4], [0.5, 0.94, 0.5]], cols = ["primary", "secondary", "violet", "pink"], i;
    base(k, w, h);
    for (i = 0; i < n; i++) { glow(k, "Light " + (i + 1), w * pos[i][0], h * pos[i][1] + r0 * 0.4, r0 * pos[i][2], cols[i % 4] + "/" + a, { float: [40, -60, 3 + i * 0.5] }); }
    k.layer("Orbs");
    for (i = 0; i < n; i++) {
      (function (j) {
        var x = w * pos[j][0], y = h * pos[j][1], r = r0 * pos[j][2];
        k.g("Orb " + (j + 1), { float: [40 * (j % 2 ? -1 : 1), -60, 3 + j * 0.5] }, function () {
          k.dot(x, y, r, { f: cols[j % 4] + "/" + Math.round(a * 0.9), s: "white/35", sw: Math.max(2, r * 0.012) });
          k.dot(x + r * 0.1, y + r * 0.14, r * 0.82, { f: cols[j % 4] + "/" + Math.round(a * 0.7) });
          k.oval(x - r * 0.34, y - r * 0.44, r * 0.5, r * 0.26, { f: "white/45" });
          k.arc(x, y, r * 0.88, 32, 46, { s: "white/40", sw: Math.max(3, r * 0.03) });
        });
      })(i);
    }
  });

  D("bg-grain-vignette", {
    full: true, over: true, dur: 1.4,
    best: "Finishing a shot: darker corners and a fine frame pull the eye to the middle.",
    tip: "Keep this layer above everything else. Frame Width moves the line in from the edge; set Edge Glow to 0 for a plain hairline."
  }, function (k, c, w, h) {
    var u = unit(w, h), sw = Math.max(w, h), a = Math.min(96, Math.round((Number(c.dimOpacity) || 0.35) * 210)), m = Math.min(w, h) * (100 - Math.max(50, Math.min(98, Number(c.boxWidth) || 82))) / 200, L = 40 * u, x1 = w - m, y1 = h - m;
    k.g("Dark corners", { fade: [0, 0.4] }, function () { k.oval(w / 2, h / 2, w * 1.02 + sw, h * 1.02 + sw, { s: "black/" + a, sw: sw }); }, { blur: 120 * u });
    if (Number(c.glowBoost) > 0) { k.g("Frame glow", { fade: [0.4, 0.8] }, function () { k.box(m, m, w - m * 2, h - m * 2, { s: "white/60", sw: 5 * u, rr: 0 }); }, { blur: Number(c.glowBoost) * 3 * u }); }
    k.layer("Frame");
    k.g("Hairline frame", null, function () {
      k.line(m, m, x1, m, { s: "white/55", sw: 1.6 * u, an: { draw: [0.1, 0.6] } });
      k.line(x1, m, x1, y1, { s: "white/55", sw: 1.6 * u, an: { draw: [0.2, 0.7] } });
      k.line(x1, y1, m, y1, { s: "white/55", sw: 1.6 * u, an: { draw: [0.3, 0.8] } });
      k.line(m, y1, m, m, { s: "white/55", sw: 1.6 * u, an: { draw: [0.4, 0.9] } });
    });
    k.g("Corner marks", { fade: [0.55, 0.85] }, function () {
      [[m, m, 1, 1], [x1, m, -1, 1], [m, y1, 1, -1], [x1, y1, -1, -1]].forEach(function (p) { k.poly([[p[0] + L * p[2], p[1]], [p[0], p[1]], [p[0], p[1] + L * p[3]]], { s: "white", sw: 5 * u }); });
    });
    k.g("Center ticks", { fade: [0.65, 0.95] }, function () {
      [[w / 2, m, 0, 1], [w / 2, y1, 0, -1], [m, h / 2, 1, 0], [x1, h / 2, -1, 0]].forEach(function (p) { k.line(p[0], p[1], p[0] + p[2] * L * 0.6, p[1] + p[3] * L * 0.6, { s: "white/80", sw: 3 * u }); });
    });
  });

  D("bg-glass-prism", {
    full: true, dur: 3,
    best: "A fluted-glass look for hooks, titles and lower thirds.",
    tip: "Light travels behind the ribs. Turn on Transparent to use the ribs as a glass overlay on footage."
  }, function (k, c, w, h) {
    var u = unit(w, h), n = Math.max(4, Math.min(30, Math.round(Number(c.ribCount) || 11))), a = Number(c.auraOpacity) || 0.55, rw = w / n, sec = 5 / speed(c), i;
    base(k, w, h);
    glow(k, "Moving light", w * 0.1, h * 0.4, 420 * u, "primary/" + Math.round(a * 100), { float: [w * 0.8, h * 0.2, sec] });
    glow(k, "Second light", w * 0.92, h * 0.7, 360 * u, "secondary/" + Math.round(a * 85), { float: [-w * 0.76, -h * 0.26, sec * 1.3] });
    k.layer("Glass");
    k.g("Ribs", null, function () {
      k.box(0, -4, rw * 0.5, h + 8, { f: "black/22", rr: 0, rp: [[n + 1, rw, 0]] });
      k.box(rw * 0.5, -4, rw * 0.34, h + 8, { f: "white/5", rr: 0, rp: [[n + 1, rw, 0]] });
      k.line(rw * 0.5, -4, rw * 0.5, h + 4, { s: "white/20", sw: 2 * u, cap: 1, rp: [[n + 1, rw, 0]] });
      k.line(0, -4, 0, h + 4, { s: "black/35", sw: 3 * u, cap: 1, rp: [[n + 1, rw, 0]] });
    });
    k.g("Travelling highlights", { drift: [rw * 3, 0, sec * 0.6] }, function () { for (i = -1; i <= n / 3 + 1; i++) { k.box(i * rw * 3, -4, rw * 0.12, h + 8, { f: "white/16", rr: 0 }); } });
  });

  D("bg-particle-bokeh", {
    full: true, dur: 3,
    best: "Warm, out-of-focus lights over footage or behind a logo.",
    tip: "Three depths move at different speeds. With Transparent on it works as an overlay on any clip."
  }, function (k, c, w, h) {
    var u = unit(w, h), n = Math.max(4, Math.min(80, Math.round(Number(c.particleCount) || 22))), a = Number(c.auraOpacity) || 0.65, sp = speed(c), cols = ["primary", "secondary", "warning", "white", "pink"], d, i;
    base(k, w, h);
    for (d = 0; d < 3; d++) {
      (function (depth) {
        k.g(["Far lights", "Middle lights", "Near lights"][depth], { float: [w * (0.02 + depth * 0.02), -h * (0.05 + depth * 0.05), (5 - depth) / sp] }, function () {
          for (i = depth; i < n; i += 3) {
            k.dot(w * rnd(i * 3 + 1), h * (0.04 + rnd(i * 3 + 2) * 1.0), (8 + depth * 24 + rnd(i + 60) * (12 + depth * 26)) * u, { f: cols[Math.floor(rnd(i + 14) * 5)] + "/" + Math.round(a * (depth === 2 ? 56 : 92)), an: { pulse: [30, 100, (1 + rnd(i + 28) * 1.6) / sp] } });
          }
        }, { blur: [5, 14, 30][depth] * u });
      })(d);
    }
  });

  D("bg-wave-contour", {
    full: true, dur: 3,
    best: "Maps, sound, climate and calm data stories.",
    tip: "Wave Depth and Contour Lines shape the landscape. Two lines take your brand color."
  }, function (k, c, w, h) {
    var u = unit(w, h), n = Math.max(3, Math.min(26, Math.round(Number(c.lineCount) || 10))), amp = (Number(c.waveAmp) || 22) * 3.4 * u, sp = speed(c), i;
    base(k, w, h);
    glow(k, "Glow", w * 0.5, h * 0.55, 520 * u, "primary/24", { breathe: [88, 112, 3] });
    k.layer("Lines");
    for (i = 0; i < n; i++) {
      (function (j) {
        k.g("Line " + (j + 1), { float: [w * 0.05, amp * 0.5 * (j % 2 ? 1 : -1), (2.4 + (j % 4) * 0.35) / sp] }, function () {
          var pts = [], q, x, y0 = h * (j + 0.7) / (n + 0.4);
          for (q = 0; q <= 8; q++) { x = -w * 0.12 + q * w * 1.24 / 8; pts.push([x, y0 + Math.sin(q * 0.95 + j * 0.42) * amp * (0.6 + 0.5 * Math.sin(j * 0.7 + 1)) + Math.sin(q * 0.4 + j) * amp * 0.5]); }
          k.curve(pts, { s: j === Math.floor(n * 0.42) ? "primary" : (j === Math.floor(n * 0.7) ? "secondary" : "text/" + (14 + (j % 3) * 7)), sw: (j === Math.floor(n * 0.42) || j === Math.floor(n * 0.7) ? 5 : 2.6) * u, cap: 1 });
        });
      })(i);
    }
  });

  D("bg-studio-checker", {
    w: 1480, h: 840, card: null, dur: 1.4, enter: 0.5,
    best: "A tidy stage to drop your screen recording or product shot into.",
    tip: "Place your clip above the Checker layer in the precomp and it sits inside the frame."
  }, function (k, c, w, h) {
    var a = Math.round((Number(c.auraOpacity) || 0.42) * 100), m = 26, s = 42, cols = Math.ceil((w - m * 2) / (s * 2)), rows = Math.ceil((h - m * 2) / (s * 2));
    k.g("Glass frame", null, function () { k.box(0, 0, w, h, { f: "solid/" + a, s: "edge", sw: 2.5, rr: k.cr }); k.box(m, m, w - m * 2, h - m * 2, { f: "raised", s: "line", sw: 1.5, rr: k.cr * 0.6 }); });
    k.layer("Checker", { clip: [[0, m + 6, m + 6, w - m * 2 - 12, h - m * 2 - 12]] });
    k.g("Checker", { fade: [0.1, 0.5] }, function () {
      k.box(m, m, s, s, { f: "text/5", rr: 0, rp: [[cols, s * 2, 0], [rows, 0, s * 2]] });
      k.box(m + s, m + s, s, s, { f: "text/5", rr: 0, rp: [[cols, s * 2, 0], [rows, 0, s * 2]] });
    });
    k.layer("Marks");
    k.g("Corner marks", { fade: [0.3, 0.6] }, function () {
      [[70, 70, 1, 1], [w - 70, 70, -1, 1], [70, h - 70, 1, -1], [w - 70, h - 70, -1, -1]].forEach(function (p) { k.poly([[p[0] + 46 * p[2], p[1]], [p[0], p[1]], [p[0], p[1] + 46 * p[3]]], { s: "primary", sw: 5 }); });
    });
    k.g("Placeholder", { pop: [0.4, 0.75, 80] }, function () {
      k.dot(w / 2, h / 2 - 26, 58, { f: "primary" });
      k.icon("play", w / 2 + 4, h / 2 - 26, 54, { c: "on" });
      k.text("Your recording goes here", w / 2, h / 2 + 74, 30, { w: 600, al: "c", c: "muted", n: "Hint" });
    });
  });

  /* ---------- Sound cues ---------- */

  function sound(id, name, icon, col, best, tip, env) {
    D(id, { w: 560, h: 150, dur: 0.9, enter: 0.5, best: best, tip: tip }, function (k, c, w, h) {
      var n = 30, i;
      k.g("Play button", { pop: [0, 0.4, 50] }, function () { k.dot(74, h / 2, 40, { f: col }); k.icon(icon, 74, h / 2, 40, { c: col === "primary" ? "on" : "white" }); });
      k.g("Name", { left: [0.1, 0.5, 18] }, function () { k.text(name, 136, 44, 23, { w: 700, mw: 280, n: "Text" }); });
      k.g("Values", { fade: [0.2, 0.6] }, function () { k.text((Number(c.pitchHz) || 440) + " Hz \u00B7 " + (Number(c.volume) || 80) + "%", w - 30, 44, 17, { c: "muted", al: "r", n: "Text" }); });
      k.g("Waveform", null, function () {
        for (i = 0; i < n; i++) { var v = Math.max(0.05, env(i / (n - 1), i)), hh = 66 * v; k.box(136 + i * (w - 166) / n, 102 - hh / 2, (w - 166) / n * 0.56, hh, { f: i / n < 0.55 ? col : col + "/45", r: "pill", an: { growY: [0.1 + 0.6 * i / n, 0.34 + 0.6 * i / n, "c"] } }); }
      });
    });
  }
  function decay(p) { return Math.pow(1 - p, 1.8); }
  sound("sfx-glass-whoosh", "Glass whoosh", "wifi", "secondary", "Under slides, wipes and camera moves.", "Start it a few frames before the move so the peak lands on the fastest moment.", function (p, i) { return Math.sin(p * Math.PI) * (0.7 + 0.3 * rnd(i)); });
  sound("sfx-soft-pop", "Soft pop", "chat", "primary", "Cards, badges and toasts arriving.", "Vary Base Pitch a little between items in a list so it sounds natural.", function (p, i) { return decay(p) * (0.75 + 0.25 * rnd(i)); });
  sound("sfx-micro-click", "Switch click", "target", "info", "Cursor clicks, toggles and keycaps.", "Place it exactly on the frame where the button is pressed.", function (p) { return p < 0.12 ? 1 : (p < 0.3 ? 0.28 : 0.06); });
  sound("sfx-ai-chime", "Sparkle chime", "spark", "violet", "AI answers, magic moments and reveals.", "Let it ring over the cut; it hides the join.", function (p, i) { return (0.4 + 0.6 * Math.abs(Math.sin(p * 9))) * (1 - p * 0.8) * (0.8 + 0.2 * rnd(i)); });
  sound("sfx-metric-tick", "Counter ticks", "chart", "success", "Numbers counting up and progress bars.", "Match Duration to your counter so the last tick meets the final number.", function (p, i) { return i % 4 === 0 ? 1 - p * 0.3 : 0.14; });
  sound("sfx-deep-sub-drop", "Sub drop", "down", "danger", "Big titles, price reveals and logo hits.", "Check it on headphones and keep it to one per scene.", function (p, i) { return (p < 0.1 ? p * 10 : Math.pow(1 - p, 0.9)) * (0.8 + 0.2 * rnd(i)); });
  sound("sfx-glitch-zip", "Glitch zip", "bolt", "pink", "Glitch cuts and fast tech transitions.", "Shorter is better: aim for the same length as the transition.", function (p, i) { return 0.15 + 0.85 * rnd(i * 3); });
  sound("sfx-success-chord", "Success chord", "check", "success", "Payments, deploys and finished checklists.", "Bring the music down by a few decibels while it plays.", function (p, i) { return (p < 0.06 ? 0.6 : 1) * Math.pow(1 - p, 0.8) * (0.72 + 0.28 * Math.abs(Math.cos(i))); });
});
