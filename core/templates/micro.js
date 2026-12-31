/*
 * What is inside the cursor and micro-interaction templates.
 * Drawn with the kit in core/saas-parts.js.
 */
(function (root, factory) {
  factory(typeof window !== "undefined" && window.document ? window.MF.saasParts : require("../saas-parts.js"));
})(this, function (P) {
  "use strict";

  var D = P.define, E = P.EASE;

  D("micro-cursor-click", {
    w: 520, h: 380, card: null, dur: 1.6, enter: 0.2,
    best: "Drop it over a screen recording to replace a shaky real cursor.",
    tip: "Move the layer so the tip lands on your button. Path Arc bends the path, Press Scale is how much it presses."
  }, function (k, c, w, h) {
    var x = w * 0.62, y = h * 0.36, arc = Number(c.arcHeight) || 0, dip = Math.round((Number(c.clickDip) || 0.86) * 100), ring = (Number(c.rippleSize) || 32) * 1.7;
    k.g("Second ripple", { op: [[0.64, 0, E.EVEN], [0.66, 55, E.SOFT], [0.96, 0]], scale: [[0.64, 15, E.OUT], [0.96, 100]] }, function () { k.dot(x, y, ring * 1.55, { s: "primary", sw: 3 }); });
    k.g("Press glow", { op: [[0.58, 0, E.EVEN], [0.61, 60, E.SOFT], [0.88, 0]], scale: [[0.58, 20, E.OUT], [0.88, 100]] }, function () { k.dot(x, y, ring * 0.8, { f: "primary/55" }); });
    k.cursor([[0.06, 60, h - 40, E.IN], [0.3, (60 + x) / 2, (h - 40 + y) / 2 + arc * 2.4, E.OUT], [0.56, x, y]], { click: 0.6, ring: ring, dip: dip, style: c.cursorStyle === "mac-arrow" ? "" : c.cursorStyle, size: 1.5 });
  });

  D("micro-toggle-flip", {
    w: 600, h: 128, dur: 1.5, enter: 0.34,
    best: "One setting being switched on, the simplest way to show a feature going live.",
    tip: "Start State decides whether it flips on or off. Stack three copies with staggered delays for a settings page."
  }, function (k, c, w, h) {
    var on = c.initialState !== "on-to-off", at = 0.56, tw = 92 * (Number(c.switchScale) || 1), th = 52 * (Number(c.switchScale) || 1), tx = w - 36 - tw;
    k.g("Setting", { left: [0.14, 0.4, 18] }, function () {
      k.box(32, h / 2 - 32, 64, 64, { f: "primary/18", r: 17 });
      k.icon("bolt", 64, h / 2, 32, { c: "primary" });
      k.text(c.labelText, 120, h / 2 - 15, 24, { w: 700, mw: tx - 160, n: "Label" });
    });
    k.g("State text before", { fade: [0.2, 0.4], out: [at, at + 0.08] }, function () { k.text(on ? "Turned off" : "Live for everyone", 120, h / 2 + 20, 17, { c: "muted", n: "Before" }); });
    k.g("State text after", { rise: [at + 0.06, at + 0.24, 10] }, function () { k.text(on ? "Live for everyone" : "Turned off", 120, h / 2 + 20, 17, { c: on ? "success" : "muted", w: 600, n: "After" }); });
    k.g("Switch", { fade: [0.18, 0.36] }, function () { k.toggle(tx, h / 2 - th / 2, tw, th, at, on); });
    k.g("Switch pulse", { op: [[at + 0.1, 0, E.EVEN], [at + 0.13, 55, E.SOFT], [at + 0.4, 0]], scale: [[at + 0.1, [90, 82], E.OUT], [at + 0.4, [116, 136]]] }, function () { k.box(tx, h / 2 - th / 2, tw, th, { s: "primary", sw: 3, r: "pill" }); });
    k.cursor([[0.24, w + 30, h + 50], [at - 0.06, tx + tw * 0.55, h / 2 + 4]], { click: at - 0.01 });
  });

  D("micro-button-press", {
    size: function (c) { return [Math.max(300, P.textWidth(c.buttonLabel, 26, 700) + 150), 92]; }, card: null, pad: 90, dur: 2.2, enter: 0.22,
    best: "The payoff click: deploy, buy, send or start.",
    tip: "Turn Loading State off for an instant action. The green finished state is its own group, so you can recolor it."
  }, function (k, c, w, h) {
    var spin = c.showSpinner !== false, done = spin ? 0.74 : 0.5, r = Math.min(h / 2, (Number(c.borderRadius) || 10) * 1.5);
    k.g("Button", { press: 0.36 }, function () { k.box(0, 0, w, h, { f: "primary", rr: k.pal.brutalist ? 0 : r }); });
    k.g("Success fill", { fade: [done, done + 0.08] }, function () { k.box(0, 0, w, h, { f: "success", rr: k.pal.brutalist ? 0 : r }); });
    if (c.sheenSweep !== false) {
      k.layer("Sheen", { clip: [[0, 0, 0, w, h]] });
      k.g("Sheen", { move: [[0.12, 0, 0, E.INOUT], [0.34, w + 220, 0]] }, function () { k.poly([[-150, -6], [-90, -6], [-140, h + 6], [-200, h + 6]], { f: "white/22", close: 1 }); });
    }
    k.layer("Label");
    k.g("Label", { fade: [0.02, 0.14], out: [spin ? 0.39 : 0.42, spin ? 0.44 : 0.5] }, function () {
      k.icon("rocket", 48, h / 2, 30, { c: "on", sw: 2.1 });
      k.text(c.buttonLabel, w / 2 + 20, h / 2, 26, { w: 700, al: "c", c: "on", mw: w - 120, n: "Text" });
    });
    if (spin) {
      k.g("Spinner", { fade: [0.45, 0.5], out: [0.7, 0.74] }, function () {
        k.dot(w / 2, h / 2, 19, { s: "on/28", sw: 5 });
        k.arc(w / 2, h / 2, 19, 0, 30, { s: "on", sw: 5, an: { spin: [0.44, 0.76, 0, 760, E.EVEN] } });
      });
    }
    k.g("Done", { pop: [done, done + 0.14, 60] }, function () {
      var tw = k.width("Done", 26, { w: 700 });
      k.poly([[w / 2 - tw / 2 - 28, h / 2 + 1], [w / 2 - tw / 2 - 18, h / 2 + 10], [w / 2 - tw / 2, h / 2 - 11]], { s: "white", sw: 5, an: { draw: [done + 0.04, done + 0.18] } });
      k.text("Done", w / 2 + 18, h / 2, 26, { w: 700, al: "c", c: "white", n: "Text" });
    });
    k.cursor([[0.1, w + 60, h + 70], [0.32, w * 0.68, h * 0.62]], { click: 0.36, style: "pointer" });
  });

  var COMMANDS = [["rocket", "Create new release", "R"], ["users", "Invite a teammate", "I"], ["chart", "Open weekly report", "O"], ["gear", "Change workspace theme", "T"], ["book", "Search the docs", "D"]];
  D("micro-command-palette", {
    w: 800, h: 520, dur: 2.2, enter: 0.3,
    best: "Showing how fast power users move through your product.",
    tip: "Highlight Row is where the highlight stops. Search Query types itself out."
  }, function (k, c, w, h) {
    var act = Math.max(0, Math.min(4, Math.round(Number(c.activeIndex) || 0))), st = Number(c.stagger) || 0.05, at = 0.72;
    k.g("Search bar", { fade: [0.08, 0.24] }, function () {
      k.icon("search", 48, 48, 28, { c: "muted" });
      k.text(c.queryText, 84, 48, 25, { fx: { do: "type", at: [0.16, 0.44] }, mw: w - 220, n: "Query" });
      k.box(w - 86, 30, 54, 36, { f: "raised2", r: 8 });
      k.text("esc", w - 59, 48, 16, { c: "muted", al: "c", n: "Esc key" });
      k.line(0, 94, w, 94, { s: "line", sw: 1.5, cap: 1 });
    });
    k.g("Section label", { fade: [0.24, 0.4] }, function () { k.text("Suggestions", 34, 126, 16, { c: "muted", w: 600, n: "Section" }); });
    k.g("Highlight", { fade: [0.3, 0.44], move: [[0.5, 0, -act * 66], [at, 0, 0, E.INOUT]] }, function () {
      k.box(18, 150 + act * 66, w - 36, 60, { f: "primary/20", r: 12 });
      k.box(18, 162 + act * 66, 5, 36, { f: "primary", r: "pill" });
    });
    k.list(COMMANDS, "Command", { at: 0.26, step: st, len: 0.24, d: 16 }, function (r, i) {
      var y = 180 + i * 66;
      k.box(36, y - 21, 42, 42, { f: "raised2", r: 11 });
      k.icon(r[0], 57, y, 22, { c: i === act ? "primary" : "muted" });
      k.text(r[1], 98, y, 20, { w: i === act ? 600 : 500, n: "Name" });
      k.box(w - 72, y - 16, 34, 32, { f: "raised", s: "line", sw: 1.5, r: 7 });
      k.text(r[2], w - 55, y, 15.5, { c: "muted", al: "c", w: 600, n: "Shortcut" });
    });
    k.g("Enter hint", { pop: [at + 0.04, at + 0.2, 50] }, function () { k.pill("Enter", w - 92, 180 + act * 66, 15, { al: "r", f: "primary", c: "on" }); });
  });

  D("micro-drag-reorder", {
    w: 660, h: 470, dur: 2.4, enter: 0.26,
    best: "Prioritizing, planning and any drag-and-drop list.",
    tip: "Dragged Item names the card that moves. Lift Angle sets how far it leans while it is held."
  }, function (k, c, w, h) {
    var a = 0.34, b = 0.62, d = 0.72, y0 = 104, rh = 86, tilt = Number(c.liftTilt) || 3, rows = [["Usage-based billing", "Payments", "warning", 1], ["Mobile onboarding", "Growth", "info", 2], ["Audit log export", "Security", "violet", 4]];
    function row(y, title, tag, col, who, hot) {
      k.box(28, y, w - 56, 72, { f: "solid", s: hot ? "primary" : "edge", sw: hot ? 2.5 : 1.5, r: 14 });
      k.grid(52, y + 27, 2, 3, 9, 9, 4, { f: "muted/70" });
      k.text(title, 86, y + 36, 21, { w: 600, mw: 270, n: "Title" });
      k.pill(tag, w - 104, y + 36, 15, { al: "r", f: col + "/18", c: col, n: "Tag" });
      k.avatar(w - 66, y + 36, 19, who);
    }
    k.g("List header", { fade: [0.06, 0.2] }, function () {
      k.text("This sprint", 32, 52, 25, { w: 700, n: "Title" });
      k.text("4 cards", w - 32, 52, 17, { c: "muted", al: "r", n: "Count" });
    });
    k.g("Drop slot", { op: [[a, 0], [a + 0.06, 100], [d, 100], [d + 0.06, 0]] }, function () { k.box(28, y0, w - 56, 72, { s: "primary/70", sw: 2, r: 14, dash: [9, 8] }); });
    rows.forEach(function (r, i) {
      var to = y0 + (i + 1) * rh, from = i < 2 ? -rh : 0, an = { fade: [0.08 + i * 0.05, 0.24 + i * 0.05] };
      if (from) { an.move = [[a + 0.06 + (1 - i) * 0.05, 0, from], [b - 0.02 + (1 - i) * 0.03, 0, 0, E.OUT]]; }
      k.g("Card " + (i + 2), an, function () { row(to, r[0], r[1], r[2], r[3]); });
    });
    k.layer("Held card", { shadow: 1 });
    k.g("Held card", {
      fade: [0.16, 0.3], move: [[a, 0, 2 * rh], [b, 0, -6, E.INOUT], [d, 0, 0, E.OUT]],
      rot: [[a - 0.04, 0, E.INOUT], [a + 0.04, tilt, E.INOUT], [b, tilt, E.INOUT], [d, 0]], scale: [[a - 0.04, 100, E.INOUT], [a + 0.04, 104, E.INOUT], [b, 104, E.INOUT], [d, 100]]
    }, function () { row(y0, c.headline, "Identity", "success", 0, true); });
    k.cursor([[0.12, w + 20, h + 30], [a - 0.05, w * 0.55, y0 + 2 * rh + 44], [a, w * 0.55, y0 + 2 * rh + 44], [b, w * 0.55, y0 + 38], [d + 0.06, w * 0.55, y0 + 44]], { click: a - 0.04, style: "pointer" });
  });

  D("micro-checkbox-cascade", {
    w: 600, h: 480, dur: 2.4, enter: 0.26,
    best: "Launch checklists, onboarding steps and definition-of-done moments.",
    tip: "Tick Stagger is the pause between ticks. The bar at the top fills as the last box is checked."
  }, function (k, c, w) {
    var st = Math.max(0.03, Math.min(0.13, Number(c.stagger) || 0.1)), items = ["Write the announcement", "Record the demo video", "Update the pricing page", "Brief the support team", "Turn on the feature flag"], t0 = 0.36;
    k.g("Header", { rise: [0.08, 0.26, 14] }, function () {
      k.text(c.headline, 36, 54, 28, { w: 700, mw: 380, n: "Title" });
      k.text("5 of 5", w - 36, 54, 19, { c: "success", w: 700, al: "r", fx: { do: "count", at: [t0, t0 + st * 5] }, n: "Count" });
    });
    k.g("Progress track", { fade: [0.12, 0.28] }, function () { k.box(36, 88, w - 72, 10, { f: "raised2", r: "pill" }); });
    k.g("Progress fill", { fade: [0.12, 0.28], scale: [[t0, [1, 100], E.INOUT]].concat(items.map(function (t, i) { return [Math.min(1, t0 + (i + 0.75) * st), [(i + 1) * 20, 100], E.INOUT]; })) }, function () { k.box(36, 88, w - 72, 10, { f: "success", r: "pill" }); }, { pv: [36, 93] });
    k.list(items, "Task", { at: 0.14, step: 0.04, len: 0.24, d: 14 }, function (t, i) {
      var y = 120 + i * 68, at = t0 + i * st;
      k.box(36, y, w - 72, 56, { f: "raised", r: 12 });
      k.checkbox(56, y + 14, 28, at);
      k.text(t, 104, y + 28, 19.5, { w: 500, n: "Task" });
      k.line(104, y + 29, 104 + k.width(t, 19.5), y + 29, { s: "muted", sw: 2.5, an: { draw: [at + 0.06, Math.min(1, at + 0.2)] } });
    });
  });

  D("micro-context-menu", {
    w: 400, h: 456, dur: 1.8, enter: 0.24,
    best: "Right-click menus and quick actions over your own screen recording.",
    tip: "Active Row is the highlighted entry. Line the top-left corner up with your real cursor."
  }, function (k, c, w) {
    var act = Math.max(0, Math.min(5, Math.round(Number(c.activeIndex) || 0))), rows = [["edit", "Rename", "R"], ["layers", "Duplicate", "D"], ["share", "Share link", "L"], ["folder", "Move to folder", "M"], ["star", "Add to favorites", "F"], ["trash", "Delete", "X"]];
    function yOf(i) { return 92 + i * 58 + (i === 5 ? 12 : 0); }
    k.g("Menu title", { fade: [0.08, 0.24] }, function () {
      k.text(c.queryText, 28, 38, 17, { c: "muted", w: 600, mw: 300, n: "Title" });
      k.line(16, 64, w - 16, 64, { s: "line", sw: 1.5 });
    });
    k.g("Highlight", { fade: [0.4, 0.5], move: [[0.46, 0, yOf(0) - yOf(act)], [0.68, 0, 0]] }, function () { k.box(12, yOf(act) - 26, w - 24, 52, { f: act === 5 ? "danger/20" : "primary", r: 10 }); });
    k.list(rows, "Menu item", { at: 0.14, step: 0.035, len: 0.24, d: 10, in: "drop" }, function (r, i) {
      var y = yOf(i), red = i === 5, on = i === act && !red;
      if (i === 5) { k.line(16, y - 35, w - 16, y - 35, { s: "line", sw: 1.5 }); }
      k.icon(r[0], 42, y, 22, { c: red ? "danger" : (on ? "on" : "muted") });
      k.text(r[1], 72, y, 19, { c: red ? "danger" : (on ? "on" : "text"), n: "Name" });
      k.text("Ctrl " + r[2], w - 30, y, 15.5, { c: on ? "on/75" : "muted", al: "r", n: "Shortcut" });
    });
    k.cursor([[0.3, w * 0.5, yOf(0) - 6], [0.46, w * 0.58, yOf(0) + 4], [0.68, w * 0.62, yOf(act) + 4]], { click: 0.76 });
  });

  D("micro-keycap-press", {
    w: 420, h: 260, card: null, dur: 1.6, enter: 0.3,
    best: "Teaching a shortcut while the action happens on screen.",
    tip: "Modifier Key and Action Key take cmd, ctrl, shift or any letter. Words get a wide key, and cmd draws the Mac symbol."
  }, function (k, c, w) {
    var keys = [c.keyA, c.keyB].filter(function (s) { return String(s || "").trim(); }), wide = keys.map(function (s) { return String(s).length > 2 && !/^cmd$/i.test(s) ? 176 : 132; }), total = wide.reduce(function (a, b) { return a + b; }, 0) + (keys.length - 1) * 28, x = w / 2 - total / 2, at = 0.48;
    keys.forEach(function (s, i) {
      var x0 = x, kw = wide[i], a = at + i * 0.05;
      k.g("Key " + (i + 1) + " base", { fade: [0.02, 0.2] }, function () { k.box(x0, 34, kw, 132, { f: k.pal.light ? "#C9CFDB" : "#05060A", s: "edge", sw: 1.5, r: 22 }); });
      k.g("Key " + (i + 1), { fade: [0.02, 0.2], move: [[a, 0, 0, E.INOUT], [a + 0.06, 0, 12, E.OUT], [a + 0.2, 0, 12, E.INOUT], [a + 0.3, 0, 0]] }, function () {
        k.box(x0, 20, kw, 128, { f: "solid", s: "edge", sw: 2, r: 22 });
        k.box(x0 + 9, 27, kw - 18, 108, { f: "raised", r: 16 });
        if (s === "\u2318" || /^cmd$/i.test(s)) { k.icon("cmd", x0 + kw / 2, 81, 58, { sw: 2 }); }
        else { k.text(s, x0 + kw / 2, 82, String(s).length > 2 ? 36 : 56, { w: 700, al: "c", mw: kw - 36, n: "Letter" }); }
      });
      k.g("Key " + (i + 1) + " glow", { op: [[a + 0.03, 0, E.EVEN], [a + 0.07, 80, E.SOFT], [a + 0.42, 0]] }, function () { k.box(x0 - 6, 26, kw + 12, 140, { s: "primary", sw: 4, r: 26 }); });
      x += kw + 28;
    });
    k.g("Caption", { rise: [0.58, 0.82, 14] }, function () { k.text("Opens anywhere", w / 2, 216, 22, { c: "muted", al: "c", w: 600, n: "Text" }); });
  });

  D("micro-slider-scrub", {
    w: 640, h: 190, dur: 1.9, enter: 0.26,
    best: "Volume, budget, seats: anything your customer can dial in.",
    tip: "End Value sets where the knob stops. The number counts along with it; edit its text to change the unit."
  }, function (k, c, w) {
    var pct = Math.max(2, Math.min(100, Number(c.targetPct) || 84)), x = 40, W = w - 80, y = 128, to = x + W * pct / 100;
    k.g("Label", { fade: [0.08, 0.26] }, function () { k.text(c.labelText, x, 52, 23, { w: 600, mw: 380, n: "Label" }); });
    k.g("Value", { fade: [0.12, 0.3] }, function () { k.text(Math.round(pct) + "%", w - 40, 52, 32, { w: 700, al: "r", fx: { do: "count", at: [0.32, 0.8] }, n: "Value" }); });
    k.g("Track", { fade: [0.1, 0.28] }, function () {
      k.box(x, y - 6, W, 12, { f: "raised2", r: "pill" });
      [0, 25, 50, 75, 100].forEach(function (m) { k.line(x + W * m / 100, y + 20, x + W * m / 100, y + 28, { s: "line", sw: 2 }); });
    });
    k.g("Fill", { scale: [[0.32, [2, 100], E.INOUT], [0.8, [100, 100]]] }, function () { k.box(x, y - 6, to - x, 12, { f: "primary", r: "pill" }); }, { pv: [x, y] });
    k.g("Knob", { fade: [0.1, 0.28], move: [[0.32, -(to - x) * 0.98, 0], [0.8, 0, 0]], scale: [[0.28, 100, E.INOUT], [0.34, 118, E.INOUT], [0.78, 118, E.INOUT], [0.88, 100]] }, function () {
      k.dot(to, y, 21, { f: "white", s: "primary", sw: 6 });
    }, { pv: [to, y] });
    k.cursor([[0.12, x + 120, y + 90], [0.3, x + 8, y + 8], [0.32, x + 8, y + 8], [0.8, to + 4, y + 8]], { click: 0.3, style: "pointer", size: 0.9 });
  });

  D("micro-copy-confirm", {
    w: 640, h: 116, dur: 1.8, enter: 0.28,
    best: "API keys, invite links and coupon codes.",
    tip: "Copied Label is the confirmation text. Edit the key itself in the precomp's Key layer."
  }, function (k, c, w, h) {
    var at = 0.48, label = String(c.buttonLabel || "Copied").replace(/\s*\u2713\s*$/, ""), bw = Math.max(138, Math.min(270, k.width(label, 18, { w: 700 }) + 70)), x = w - bw - 22;
    k.g("Key", { fade: [0.08, 0.26] }, function () {
      k.icon("key", 48, h / 2, 26, { c: "muted" });
      k.text("mf_live_8Qx2Lr9TzK4v", 80, h / 2, 21, { f: "mono", mw: x - 106, n: "Text" });
    });
    k.g("Copy button", { fade: [0.1, 0.28], press: at }, function () { k.box(x, 24, bw, h - 48, { f: "primary", r: 12 }); });
    k.g("Copied fill", { fade: [at + 0.06, at + 0.14] }, function () { k.box(x, 24, bw, h - 48, { f: "success", r: 12 }); });
    k.g("Copy label", { fade: [0.14, 0.3], out: [at + 0.04, at + 0.1] }, function () {
      k.box(x + bw / 2 - 43, h / 2 - 9, 14, 16, { s: "on", sw: 2.2, rr: 3 });
      k.box(x + bw / 2 - 49, h / 2 - 3, 14, 16, { f: "primary", s: "on", sw: 2.2, rr: 3 });
      k.text("Copy", x + bw / 2 - 18, h / 2, 19, { c: "on", w: 700, n: "Text" });
    });
    k.g("Copied label", { pop: [at + 0.1, at + 0.28, 70] }, function () {
      k.icon("check", x + 30, h / 2, 24, { c: "white", sw: 3 });
      k.text(label, x + 50, h / 2, 18, { c: "white", w: 700, mw: bw - 64, n: "Text" });
    });
    k.cursor([[0.16, w + 30, h + 50], [at - 0.04, x + bw * 0.6, h * 0.62]], { click: at, style: "pointer" });
  });

  D("micro-reaction-burst", {
    w: 460, h: 340, card: null, dur: 1.6, enter: 0.24,
    best: "Likes, votes and applause on a post, comment or release.",
    tip: "Burst Spread is how far the hearts fly. Count Label can be any number, with or without a plus sign."
  }, function (k, c, w) {
    var x = w / 2, y = 236, sp = (Number(c.spread) || 36) / 36, at = 0.4, bits = [[-120, -96, 34, "danger", "heart"], [-52, -158, 26, "pink", "heart"], [22, -186, 40, "danger", "heart"], [92, -136, 28, "warning", "star"], [136, -74, 32, "pink", "heart"], [-92, -30, 20, "warning", "star"]];
    bits.forEach(function (b, i) {
      k.g("Flying reaction " + (i + 1), { move: [[at, 0, 0, E.OUT], [0.96, b[0] * sp, b[1] * sp]], op: [[at, 0, E.EVEN], [at + 0.04, 100, E.EVEN], [0.7, 100, E.SOFT], [0.98, 0]], scale: [[at, 20, E.OUT], [at + 0.2, 100]], rot: [[at, 0], [0.96, (i % 2 ? 1 : -1) * 18]] }, function () { k.icon(b[4], x - 60, y, b[2], { c: b[3] }); }, { pv: [x - 60, y] });
    });
    k.g("Reaction pill", { press: at }, function () {
      k.box(x - 118, y - 42, 236, 84, { f: "solid", s: "danger/70", sw: 3, r: "pill" });
    });
    k.g("Heart", { scale: [[at, 100, E.INOUT], [at + 0.05, 78, E.BACK], [at + 0.22, 118, E.INOUT], [at + 0.36, 100]] }, function () { k.icon("heart", x - 60, y, 44, { c: "danger" }); });
    k.g("Count", { fade: [0.04, 0.2] }, function () { k.text(c.headline, x - 22, y, 38, { w: 700, mw: 130, fx: { do: "count", at: [at, 0.86] }, n: "Number" }); });
    k.g("Pop ring", { op: [[at, 0, E.EVEN], [at + 0.03, 80, E.SOFT], [at + 0.3, 0]], scale: [[at, 20, E.OUT], [at + 0.3, 100]] }, function () { k.dot(x - 60, y, 72, { s: "danger", sw: 5 }); });
  });

  D("micro-dropdown-pick", {
    w: 520, h: 456, card: null, dur: 2, enter: 0.24,
    best: "Filters, plan pickers and any choose-one moment.",
    tip: "Chosen Row is the option that gets picked. Rename the options inside the precomp."
  }, function (k, c, w) {
    var act = Math.max(0, Math.min(4, Math.round(Number(c.activeIndex) || 0))), opts = [["muted", "Development"], ["info", "Preview"], ["success", "Production"], ["warning", "Staging"], ["danger", "Paused"]];
    k.g("Select field", null, function () {
      k.box(0, 0, w, 80, { f: "solid", s: "primary", sw: 2.5, r: 15 });
      k.icon("filter", 42, 40, 25, { c: "primary" });
      k.text(c.queryText, 74, 40, 23, { w: 600, mw: w - 150, n: "Text" });
      k.icon("chevd", w - 40, 40, 25, { c: "muted", an: { spin: [0.26, 0.42, 0, 180] } });
    });
    k.layer("Menu", { shadow: 1 });
    k.g("Menu", { drop: [0.28, 0.5, 18] }, function () { k.box(0, 96, w, 350, { f: "solid", s: "edge", sw: 2, r: 15 }); });
    k.g("Highlight", { fade: [0.5, 0.58], move: [[0.54, 0, -act * 66], [0.74, 0, 0]] }, function () { k.box(12, 108 + act * 66, w - 24, 62, { f: "primary/18", r: 11 }); });
    k.list(opts, "Option", { at: 0.32, step: 0.035, len: 0.22, in: "drop", d: 12 }, function (o, i) {
      var y = 139 + i * 66;
      k.dot(44, y, 8, { f: o[0] });
      k.text(o[1], 70, y, 21, { w: 500, n: "Name" });
    });
    k.g("Check mark", null, function () { k.poly([[w - 58, 139 + act * 66], [w - 49, 148 + act * 66], [w - 32, 129 + act * 66]], { s: "primary", sw: 4.5, an: { draw: [0.82, 0.96] } }); });
    k.cursor([[0.08, w * 0.8, 120], [0.22, w * 0.86, 50], [0.5, w * 0.62, 140], [0.74, w * 0.62, 146 + act * 66]], { click: [0.25, 0.8], style: "pointer" });
  });

  D("micro-badge-pill", {
    size: function (c) { return [Math.max(220, P.textWidth(String(c.buttonLabel).replace(/\s*\u2192\s*$/, ""), 24, 600) + 138), 68]; }, card: { r: "pill" }, pad: 80, dur: 1.5, enter: 0.42,
    best: "The small announcement pill above a headline.",
    tip: "It stretches to fit whatever you type. Turn Sheen Sweep off for a calmer look."
  }, function (k, c, w, h) {
    k.g("Icon", { pop: [0.2, 0.46, 20], spin: [0.2, 0.6, -90, 0] }, function () {
      k.dot(38, h / 2, 20, { f: "primary" });
      k.icon("spark", 38, h / 2, 23, { c: "on" });
    });
    k.g("Label", { left: [0.28, 0.56, 14] }, function () { k.text(String(c.buttonLabel).replace(/\s*\u2192\s*$/, ""), 72, h / 2, 24, { w: 600, mw: w - 130, n: "Text" }); });
    k.g("Arrow", { left: [0.4, 0.66, 14] }, function () { k.icon("right", w - 36, h / 2, 23, { c: "muted", sw: 2.3 }); });
    if (c.sheenSweep !== false) {
      k.layer("Sheen", { clip: [[0, h / 2, 0, w - h, h]] });
      k.g("Sheen", { move: [[0.5, 0, 0, E.INOUT], [0.95, w + 160, 0]] }, function () { k.poly([[-90, 2], [-46, 2], [-80, h - 2], [-124, h - 2]], { f: "white/16", close: 1 }); });
    }
  });
});
