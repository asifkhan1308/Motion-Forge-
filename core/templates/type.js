/*
 * What is inside the typography templates: headlines that split, type, shimmer
 * and slam. Every line stays one editable text layer.
 */
(function (root, factory) {
  factory(typeof window !== "undefined" && window.document ? window.MF.saasParts : require("../saas-parts.js"));
})(this, function (P) {
  "use strict";

  var D = P.define, E = P.EASE;

  /* The last n words of a line, and what comes before them. */
  function tail(s, n) {
    var w = String(s).trim().split(/\s+/), cut = Math.max(0, w.length - n);
    return [w.slice(0, cut).join(" "), w.slice(cut).join(" ")];
  }

  D("type-word-mask", {
    w: 1560, h: 340, card: null, dur: 1.8, enter: 0.1,
    best: "Your main headline. Words slide up from behind a clean edge, one after another.",
    tip: "It is one text layer with a text animator, so retype it freely. Long headlines wrap onto two lines."
  }, function (k, c, w, h) {
    var st = Math.max(0.02, Math.min(0.2, Number(c.stagger) || 0.06));
    k.g("Headline", null, function () {
      k.title(c.headline, w / 2, h / 2, w, 128, { al: "c", mask: 1, fx: { do: "in", by: "w", at: [0, Math.min(1, 0.55 + st * 4)], dy: 60 + (Number(c.slideDist) || 36) * 2 } });
    });
  });

  D("type-gradient-shimmer", {
    w: 1500, h: 340, card: null, dur: 2.2, enter: 0.24,
    best: "Product names and one-word promises that should feel premium.",
    tip: "The light band loops for as long as the layer lasts. Shimmer Width makes it broader or tighter."
  }, function (k, c, w, h) {
    k.g("Glow", { fade: [0, 0.4], breathe: [96, 104, 2.4] }, function () { k.oval(w / 2, h / 2, w * 0.7, h * 0.62, { f: "primary/26" }); }, { blur: 150 });
    k.g("Headline", null, function () {
      k.title(c.headline, w / 2, h / 2, w, 150, { al: "c", c: "text/78", fx: { do: "sweep", at: [0.1, 0.9], width: (Number(c.shimmerWidth) || 32) * 1.3, c: "secondary", loop: true } });
    });
    k.g("Underline", null, function () { k.line(w / 2 - 90, h - 34, w / 2 + 90, h - 34, { s: "primary", sw: 6, an: { draw: [0.24, 0.6] } }); });
  });

  D("type-typewriter", {
    w: 1100, h: 190, card: null, dur: 2.2, enter: 0.24,
    best: "Search boxes, prompts and lines that should feel typed live.",
    tip: "Turn Input Chrome off for text alone. Edit the text layer and the typing adapts to the new length."
  }, function (k, c, w, h) {
    var box = c.showInputBox !== false, fx = { do: "type", at: [0.14, 0.86], caret: c.caretBlink !== false };
    if (box) {
      k.g("Input box", { zoom: [0, 0.22, 94] }, function () {
        k.box(0, 20, w, h - 40, { f: "solid", s: "primary", sw: 3, r: 26 });
        k.icon("search", 76, h / 2, 46, { c: "primary" });
      });
      k.g("Send button", { pop: [0.8, 0.98, 50] }, function () { k.dot(w - 78, h / 2, 42, { f: "primary" }); k.icon("up", w - 78, h / 2, 42, { c: "on", sw: 2.4 }); });
      k.g("Typed text", null, function () { k.text(c.promptText, 128, h / 2, 44, { w: 600, mw: w - 280, fx: fx }); });
    } else {
      k.g("Typed text", null, function () { k.text(c.promptText, w / 2, h / 2, 76, { w: 700, al: "c", mw: w, fx: fx }); });
    }
  });

  D("type-rotating-word", {
    w: 1500, h: 260, card: null, dur: 3.6, enter: 0.14,
    best: "One promise with several endings: build faster, smarter, cleaner.",
    tip: "Separate Cycle Words with commas, up to five. Each one is its own layer, so timing any of them is easy."
  }, function (k, c, w, h) {
    var words = String(c.wordsList || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 5), size = 128, pre = String(c.prefixText || "").trim(), pw, ww, x, step, total, move;
    if (!words.length) { words = ["faster"]; }
    function wd(s) { return k.width(s, size, { w: 800 }); }
    pw = pre ? wd(pre) + size * 0.3 : 0; ww = Math.max.apply(null, words.map(wd)); total = pw + ww;
    if (total > w) { size *= w / total; pw = pre ? wd(pre) + size * 0.3 : 0; ww = Math.max.apply(null, words.map(wd)); total = pw + ww; }
    x = w / 2 - total / 2; step = 0.96 / words.length;
    /* Hold Time: the share of its turn a word stands still; the rest goes to its two moves. */
    move = step * (1 - Math.max(0.5, Math.min(0.9, Number(c.holdRatio) || 0.65)));
    if (pre) { k.g("Opening words", { left: [0, 0.14, 40] }, function () { k.text(pre, x, h / 2, size, { w: 800, n: "Text" }); }); }
    k.g("Word plate", { fade: [0.04, 0.14] }, function () { k.box(x + pw - 26, h / 2 - size * 0.62, ww + 52, size * 1.24, { f: "primary/16", s: "primary/45", sw: 2, r: 22 }); });
    words.forEach(function (t, i) {
      var a = 0.05 + i * step, last = i === words.length - 1, fx = [{ do: "in", by: "l", at: [a, a + move * 1.2], dy: size * 1.1 }];
      if (!last) { fx.push({ do: "out", by: "l", at: [a + step * 1.14 - move, a + step * 1.14], dy: -size * 1.1 }); }
      k.g("Word " + (i + 1), null, function () { k.text(t, x + pw + ww / 2, h / 2, size, { w: 800, al: "c", c: "primary", mask: 1, fx: fx }); });
    });
  });

  D("type-tracking-expand", {
    w: 1600, h: 320, card: null, dur: 2.2, enter: 0.2,
    best: "Film-style titles and end cards. Letters drift apart as they appear.",
    tip: "Letter Spread is the final spacing. Capitals read best at this pace."
  }, function (k, c, w, h) {
    var sp = Math.max(1, Number(c.spread) || 8) * 26;
    k.g("Title", null, function () {
      k.title(c.headline, w / 2, h / 2 - 20, w, 104, { al: "c", w: 700, ls: sp, max: 1, fx: [{ do: "track", at: [0, 1], from: -sp * 0.86 }, { do: "in", by: "c", at: [0, 0.6], dy: 0, blur: 14 }] });
    });
    k.g("Rules", null, function () {
      k.line(w / 2, h - 46, w / 2 + 260, h - 46, { s: "primary", sw: 3, an: { draw: [0.3, 0.8] } });
      k.line(w / 2, h - 46, w / 2 - 260, h - 46, { s: "primary", sw: 3, an: { draw: [0.3, 0.8] } });
    });
  });

  D("type-marker-highlight", {
    w: 1500, h: 300, card: null, dur: 1.7, enter: 0.2,
    best: "Making one phrase in a sentence impossible to miss.",
    tip: "The last two words get the marker. Highlight Fill goes from an underline to a full block."
  }, function (k, c, w, h) {
    var parts = tail(c.headline, 2), size = 118, tw = k.width(parts[0] ? parts[0] + " " : "", size, { w: 800 }), mw = k.width(parts[1], size, { w: 800 }), s = Math.min(1, w / (tw + mw + 30)), x, bh, full;
    size *= s; tw *= s; mw *= s; x = w / 2 - (tw + mw) / 2;
    bh = size * 1.16 * Math.max(8, Math.min(100, Number(c.barHeight) || 45)) / 100; full = (Number(c.barHeight) || 45) > 70;
    k.g("Marker", { growX: [0.32, 0.72, "l"] }, function () {
      var y = h / 2 + size * 0.56 - bh, o = 12;
      k.poly([[x + tw - 14, y + 5], [x + tw + mw + o + 8, y - 2], [x + tw + mw + o, y + bh - 3], [x + tw - 20, y + bh + 3]], { f: full ? "primary" : "primary/62", close: 1 });
    });
    if (parts[0]) { k.g("Opening words", { rise: [0.04, 0.34, 36] }, function () { k.text(parts[0], x, h / 2, size, { w: 800, n: "Text" }); }); }
    k.g("Marked words", { rise: [0.1, 0.4, 36] }, function () { k.text(parts[1], x + tw, h / 2, size, { w: 800, c: full ? "on" : "text", n: "Text" }); });
  });

  D("type-kinetic-stomp", {
    w: 1500, h: 420, card: null, dur: 1.1, enter: 0.36,
    best: "One hard claim that lands on the beat.",
    tip: "Line the landing up with a drum hit. Slam Scale is how large the words start."
  }, function (k, c, w, h) {
    var i, a, r1, r2, n = 14;
    k.g("Impact lines", { op: [[0.26, 0, E.EVEN], [0.3, 100, E.EVEN], [0.6, 100, E.SOFT], [0.86, 0]] }, function () {
      for (i = 0; i < n; i++) {
        a = Math.PI * 2 * i / n + 0.1; r1 = 0.62; r2 = 0.94 + (i % 3) * 0.05;
        k.line(w / 2 + Math.cos(a) * w * 0.5 * r1, h / 2 + Math.sin(a) * h * 0.62 * r1, w / 2 + Math.cos(a) * w * 0.5 * r2, h / 2 + Math.sin(a) * h * 0.62 * r2, { s: i % 2 ? "primary" : "secondary", sw: 7, an: { draw: [0.28, 0.5], erase: [0.44, 0.84] } });
      }
    });
    k.g("Claim", { move: [[0.3, 0, 0, E.EVEN], [0.34, 9, -7, E.EVEN], [0.38, -8, 6, E.EVEN], [0.42, 6, 4, E.EVEN], [0.46, -4, -3, E.EVEN], [0.5, 0, 0]] }, function () {
      k.title(c.headline, w / 2, h / 2, w * 0.94, 190, { al: "c", w: 900, ls: -10 });
    });
  });

  D("type-cli-stream", {
    w: 1080, h: 560, dur: 2.6, enter: 0.22,
    best: "Developer tools: one command, and it just works.",
    tip: "The command types, then each log line appears. All lines are separate text layers."
  }, function (k, c, w, h) {
    k.g("Terminal bar", null, function () { k.chrome(0, 0, w, 58, { title: "deploy · zsh" }); });
    k.g("Command", null, function () {
      k.text("$", 42, 114, 27, { f: "mono", c: "success", w: 700, an: { fade: [0.06, 0.14] }, n: "Prompt" });
      k.text(c.promptText, 74, 114, 27, { f: "mono", w: 500, mw: w - 120, fx: { do: "type", at: [0.12, 0.42] }, n: "Text" });
    });
    k.list([["Reading project settings", "0.2s"], ["Building 214 modules", "1.8s"], ["Uploading assets to 35 regions", "0.9s"], ["Running 128 checks", "2.1s"]], "Log line", { at: 0.44, step: 0.08, len: 0.12, in: "left", d: 14 }, function (r, i) {
      var y = 176 + i * 56;
      k.icon("check", 52, y, 23, { c: "success", sw: 3 });
      k.text(r[0], 84, y, 23, { f: "mono", c: "muted", mw: 720, n: "Text" });
      k.text(r[1], w - 42, y, 21, { f: "mono", c: "faint", al: "r", n: "Time" });
    });
    k.g("Result", { pop: [0.8, 0.98, 92] }, function () {
      k.box(34, h - 132, w - 68, 96, { f: "success/14", s: "success/45", sw: 2, r: 14 });
      k.dot(80, h - 84, 19, { f: "success" });
      k.icon("check", 80, h - 84, 23, { c: "white", sw: 3 });
      k.text(String(c.subtext).replace(/^\s*\u2713\s*/, ""), 118, h - 84, 27, { w: 700, mw: 560, n: "Text" });
      k.text("acme-web.app", w - 62, h - 84, 23, { f: "mono", c: "success", al: "r", n: "Address" });
    });
  });

  D("type-pull-quote", {
    w: 1360, h: 560, card: null, dur: 2.4, enter: 0.1,
    best: "Customer quotes and press lines between product shots.",
    tip: "Quote marks are drawn, so they never change with your font. Name and role sit in their own layers."
  }, function (k, c, w, h) {
    var t = String(c.headline).replace(/^[\u201C"\s]+|[\u201D"\s]+$/g, ""), st = Math.max(0.02, Math.min(0.2, Number(c.stagger) || 0.05));
    k.g("Quote mark", { pop: [0, 0.24, 40] }, function () {
      [0, 74].forEach(function (dx) {
        k.dot(40 + dx, 74, 28, { f: "primary" });
        k.poly([[12 + dx, 74], [14 + dx, 30, -4, 18, 8, -22], [58 + dx, 6]], { s: "primary", sw: 13, cap: 2 });
      });
    });
    k.g("Quote", null, function () { k.title(t, 0, 262, w, 84, { w: 700, max: 3, lh: 1.16, fx: { do: "in", by: "w", at: [0.08, Math.min(1, 0.5 + st * 5)], dy: 34, blur: 10 } }); });
    k.g("Person", { rise: [0.56, 0.8, 24] }, function () {
      k.avatar(46, h - 62, 44, 1);
      k.text("Maya Lin", 114, h - 80, 31, { w: 700, n: "Name" });
      k.text("VP Design, Northwind", 114, h - 42, 24, { c: "muted", n: "Role" });
    });
    k.g("Stars", null, function () { k.stars(w - 208, h - 62, 34, 5, 0.68); });
  });

  D("type-caption-pop", {
    w: 1500, h: 260, card: null, dur: 2.2, enter: 0.12,
    best: "Social captions: the word being said gets the color.",
    tip: "Match the length to your voice-over with Duration. For long scripts, use one copy per sentence."
  }, function (k, c, w, h) {
    var words = String(c.headline).trim().split(/\s+/).slice(0, 9), size = 104, gap, widths, total, x, step, at;
    function lay() { gap = size * 0.34; widths = words.map(function (t) { return k.width(t, size, { w: 800 }); }); total = widths.reduce(function (a, b) { return a + b; }, 0) + gap * (words.length - 1); }
    lay();
    if (total > w - 60) { size *= (w - 60) / total; lay(); }
    x = w / 2 - total / 2; step = 0.82 / words.length; at = 0.06;
    var bh = size * 1.3 * Math.max(30, Math.min(100, Number(c.barHeight) || 95)) / 100, xs = [], cx = x;
    widths.forEach(function (ww) { xs.push(cx); cx += ww + gap; });
    k.g("Highlight", {
      op: [[at, 0, E.EVEN], [at + 0.02, 100]],
      move: widths.length > 1 ? [].concat.apply([], widths.map(function (ww, i) { var t = at + i * step, dx = (xs[i] + ww / 2) - (xs[0] + widths[0] / 2); return i ? [[t - 0.005, (xs[i - 1] + widths[i - 1] / 2) - (xs[0] + widths[0] / 2), 0, E.OUT], [t + step * 0.4, dx, 0, E.INOUT]] : [[t, 0, 0, E.INOUT]]; })) : null,
      scale: widths.length > 1 ? [].concat.apply([], widths.map(function (ww, i) { var t = at + i * step, s = (ww + 28) / (widths[0] + 28) * 100; return i ? [[t - 0.005, [(widths[i - 1] + 28) / (widths[0] + 28) * 100, 100], E.OUT], [t + step * 0.4, [s, 100], E.INOUT]] : [[t, [100, 100], E.INOUT]]; })) : null
    }, function () { k.box(xs[0] - 14, h / 2 - bh / 2, widths[0] + 28, bh, { f: "primary", r: 14 }); });
    words.forEach(function (t, i) {
      k.g("Word " + (i + 1), { pop: [at + i * step, at + i * step + 0.12, 70] }, function () { k.text(t, xs[i] + widths[i] / 2, h / 2, size, { w: 800, al: "c", c: k.pal.light ? "text" : "white", n: "Text" }); });
    });
  });

  D("type-changelog-stamp", {
    w: 1240, h: 560, card: null, dur: 2.2, enter: 0.12,
    best: "Release videos: the version number, then what changed.",
    tip: "Edit the three lines inside the precomp. New, Better and Fixed each keep their color."
  }, function (k, c, w, h) {
    var sp = Math.max(0, Number(c.spread) || 6) * 8;
    k.g("Tag", { pop: [0, 0.2, 60] }, function () { k.pill("What's new", 0, 36, 25, { f: "primary", c: "on", icon: "spark" }); });
    k.g("Version", null, function () { k.title(c.headline, 0, 156, w, 104, { w: 800, max: 1, ls: sp, fx: [{ do: "in", by: "c", at: [0.06, 0.5], dy: 60 }] }); });
    k.g("Rule", null, function () { k.line(4, 246, w - 4, 246, { s: "line", sw: 3, an: { draw: [0.24, 0.6] } }); });
    k.list([["New", "Springs you can edit by hand", "success"], ["Better", "Exports finish twice as fast", "info"], ["Fixed", "Curves keep their shape on paste", "warning"]], "Change", { at: 0.4, step: 0.1, len: 0.3, in: "left", d: 46 }, function (r, i) {
      var y = 316 + i * 82;
      k.pill(r[0], 0, y, 24, { f: r[2] + "/18", c: r[2], width: 128 });
      k.text(r[1], 158, y, 35, { w: 500, mw: w - 170, n: "Text" });
    });
  });
});
