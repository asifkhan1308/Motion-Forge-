/*
 * What is inside the AI, pricing and launch templates.
 * Drawn with the kit in core/saas-parts.js: card pixels, origin top left,
 * motion times as fractions of the template's length.
 */
(function (root, factory) {
  factory(typeof window !== "undefined" && window.document ? window.MF.saasParts : require("../saas-parts.js"));
})(this, function (P) {
  "use strict";

  var D = P.define, E = P.EASE;

  function num(v, d) { v = Number(v); return isNaN(v) ? d : v; }
  function lim(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  /* "Maya Lin · VP Design" -> ["Maya Lin", "VP Design"] */
  function split(s, d) {
    var a = String(s == null ? "" : s).split(/\s*[\u00B7|]\s*/).filter(function (x) { return x !== ""; });
    return a.length ? a : [d || ""];
  }
  /* Glyphs that many fonts do not have are drawn as icons instead. */
  function plain(s) { return String(s == null ? "" : s).replace(/[\u2190-\u21FF\u2713\u2714\u2705]/g, "").replace(/\s+$/, "").replace(/^\s+/, ""); }
  function glowEdge(k, w, h, amount) {
    if (amount > 0) { k.g("Border glow", { fade: [0.1, 0.4], pulse: null }, function () { k.box(0, 0, w, h, { s: "primary/75", sw: Math.max(3, amount * 0.6), rr: k.cr }); }, { blur: amount * 1.5 }); k.layer("Inside"); }
  }
  function wire(k, x1, y1, x2, y2, o) {
    var b = Math.max(40, Math.abs(x2 - x1) * 0.5);
    k.poly([[x1, y1, 0, 0, b, 0], [x2, y2, -b, 0, 0, 0]], o);
  }

  /* ---------- AI & automation ---------- */

  D("ai-prompt-submit", {
    w: 940, h: 240, dur: 2.2, enter: 0.28,
    best: "Showing an AI feature from the user's side: ask, press send, done.",
    tip: "Type your own Prompt Query and the pointer still lands on the button. Border Glow sets how magical the edge feels."
  }, function (k, c, w, h) {
    glowEdge(k, w, h, num(c.glowBoost, 12));
    k.text(c.promptText, 38, 62, 31, { w: 500, mw: w - 76, fx: { do: "type", at: [0.14, 0.5] }, n: "Prompt" });
    k.g("Tools", { rise: [0.1, 0.32, 16] }, function () {
      var x = 36, y = h - 58;
      k.dot(x + 24, y, 24, { f: "raised2" }); k.icon("plus", x + 24, y, 22, { c: "muted" });
      x += 64;
      x += k.pill("Search the web", x, y, 17.5, { f: "raised", s: "line", c: "muted", icon: "globe", h: 48 }) + 14;
      k.pill("Think longer", x, y, 17.5, { f: "primary/18", s: "primary/60", c: "text", icon: "spark", h: 48 });
      k.icon("mic", w - 122, y, 26, { c: "muted" });
    });
    k.g("Send button", { press: 0.62 }, function () {
      k.dot(w - 62, h - 58, 28, { f: "raised2" });
      k.dot(w - 62, h - 58, 28, { f: "primary", an: { fade: [0.46, 0.54] } });
      k.icon("up", w - 62, h - 58, 28, { c: "on", an: { out: [0.68, 0.74] } });
      k.box(w - 71, h - 67, 18, 18, { f: "on", rr: 4, an: { pop: [0.72, 0.84, 0] } });
    });
    k.line(k.cr + 4, h - 3, w - k.cr - 4, h - 3, { s: "primary", sw: 5, an: { draw: [0.7, 1, E.INOUT] } });
    k.cursor([[0.4, w - 190, h + 46], [0.6, w - 58, h - 52], [0.78, w - 58, h - 52], [0.96, w - 20, h + 20]], { click: 0.61, ring: 46 });
  });

  D("ai-stream-response", {
    size: function (c) { return [880, 270 + Math.round(lim(num(c.lines, 4), 1, 8)) * 44]; }, dur: 2.8, enter: 0.24,
    best: "An assistant's answer appearing word by word.",
    tip: "Set Output Lines to match your story length, then rewrite each line in After Effects: every sentence is its own text layer."
  }, function (k, c, w, h) {
    var n = Math.round(lim(num(c.lines, 4), 1, 8)), i, a = 0.24, b = 0.8, st = (b - a) / n, S = [
      "New plans brought in most of the growth this quarter.", "Teams on annual billing stayed 18% longer than before.",
      "The sign-up page converts best on Tuesday mornings.", "Support replies got faster, down to four minutes.",
      "Two regions are still below target: North and West.", "Next step: double the budget on the best channel.",
      "I saved the full table to your workspace.", "Ask me for a chart or a summary email."];
    k.g("Assistant", { fade: [0.02, 0.2] }, function () {
      k.dot(62, 58, 25, { f: "primary" }); k.icon("spark", 62, 58, 28, { c: "on", an: { spin: [0, 1, -90, 90, E.EVEN] } });
      k.text("Assistant", 102, 47, 20, { w: 700, n: "Name" });
      k.text("Answered from your workspace", 102, 72, 15.5, { c: "muted", n: "Detail" });
    });
    k.g("Writing status", { out: [0.82, 0.88] }, function () { k.pill("Writing", w - 38, 58, 16, { al: "r", f: "primary/18", c: "text", dot: "primary" }); });
    k.g("Done status", { pop: [0.86, 0.98, 60] }, function () { k.pill("Done", w - 38, 58, 16, { al: "r", f: "success/18", c: "success", icon: "check" }); });
    k.g("Headline", null, function () { k.title(c.headline, 38, 128, w - 76, 36, { max: 1, fx: { do: "in", by: "w", at: [0.14, 0.32], dy: 10 } }); });
    for (i = 0; i < n; i++) {
      (function (j) { k.g("Line " + (j + 1), null, function () { k.dot(46, 184 + j * 44, 4, { f: "primary", an: { pop: [a + st * j, Math.min(1, a + st * j + 0.06), 0] } }); k.text(S[j], 66, 184 + j * 44, 21, { c: "text/82", mw: w - 104, fx: { do: "in", by: "w", at: [a + st * j, a + st * (j + 1) + 0.02], dy: 0 }, n: "Sentence" }); }); })(i);
    }
    k.g("Footer", { rise: [0.82, 1, 14] }, function () {
      var y = h - 42;
      k.line(38, y - 34, w - 38, y - 34, { s: "line", sw: 1.5, cap: 1 });
      ["copy", "thumb", "refresh", "share"].forEach(function (ic, j) { k.icon(ic, 50 + j * 46, y, 22, { c: "muted" }); });
      k.pill("4 sources", w - 38, y, 15.5, { al: "r", f: "raised", s: "line", c: "muted", icon: "link" });
    });
  });

  D("ai-node-workflow", {
    w: 1040, h: 460, dur: 2.4, enter: 0.24,
    best: "Explaining an automation: what starts it and what it does.",
    tip: "Trigger Node names the first box, Action Node one of the results. Every step is a named group, so you can add another in After Effects."
  }, function (k, c, w, h) {
    var nodes = [
      ["trigger", 44, 190, c.headline, "New form entry", "bolt", "warning", 0.1], ["ai", 390, 190, "Sort and score", "Model picks a tag", "spark", "primary", 0.3],
      ["a", 736, 96, c.subtext, "Adds the contact", "db", "success", 0.5], ["b", 736, 284, "Alert the team", "Posts in chat", "bell", "secondary", 0.56]];
    k.g("Header", { fade: [0.02, 0.2] }, function () {
      k.text("Lead routing", 44, 52, 25, { w: 700, n: "Title" });
      k.text("Active", w - 122, 52, 17, { c: "muted", al: "r", n: "State" });
      k.toggle(w - 106, 35, 62, 34, 0.06, true);
    });
    k.g("Wires", null, function () {
      wire(k, 304, 240, 390, 240, { s: "edge", sw: 4, an: { draw: [0.22, 0.36, E.INOUT] } });
      wire(k, 650, 240, 736, 146, { s: "edge", sw: 4, an: { draw: [0.42, 0.56, E.INOUT] } });
      wire(k, 650, 240, 736, 334, { s: "edge", sw: 4, an: { draw: [0.46, 0.6, E.INOUT] } });
      wire(k, 304, 240, 390, 240, { s: "primary", sw: 5, an: { run: [0.9, 40, 0.9] } });
      wire(k, 650, 240, 736, 146, { s: "primary", sw: 5, an: { run: [0.9, 40, 1.35] } });
      wire(k, 650, 240, 736, 334, { s: "primary", sw: 5, an: { run: [0.9, 40, 1.5] } });
    });
    nodes.forEach(function (n) {
      k.g("Step " + n[3], { pop: [n[7], n[7] + 0.2, 72] }, function () {
        var x = n[1], y = n[2];
        k.box(x, y, 260, 100, { f: "raised", s: n[0] === "ai" ? "primary/70" : "edge", sw: 2, r: 16 });
        k.box(x + 18, y + 24, 52, 52, { f: n[6] + "/20", r: 13 });
        k.icon(n[5], x + 44, y + 50, 27, { c: n[6] });
        k.text(n[3], x + 84, y + 38, 19.5, { w: 700, mw: 160, n: "Name" });
        k.text(n[4], x + 84, y + 65, 15.5, { c: "muted", mw: 160, n: "Detail" });
      });
    });
    nodes.forEach(function (n, i) { k.g("Check " + (i + 1), { pop: [0.44 + i * 0.13, 0.58 + i * 0.13, 0] }, function () { k.dot(n[1] + 254, n[2] + 6, 15, { f: "success" }); k.icon("check", n[1] + 254, n[2] + 6, 18, { c: "white", sw: 3 }); }); });
    k.g("Run count", { rise: [0.72, 0.94, 14] }, function () { k.text("Ran 1,284 times this week", 44, h - 40, 17, { c: "muted", fx: { do: "count", at: [0.72, 1], from: 1200 }, n: "Runs" }); k.pill("0 errors", w - 44, h - 40, 15.5, { al: "r", f: "success/18", c: "success", icon: "check" }); });
  });

  D("ai-reasoning-steps", {
    w: 700, h: 470, dur: 2.8, enter: 0.22,
    best: "Building trust: show the steps an agent takes before it answers.",
    tip: "Step Stagger sets the pause between steps. Rename each step to match what your product really does."
  }, function (k, c, w, h) {
    var st = lim(num(c.stagger, 0.12) * 1.35, 0.05, 0.19), rows = [["Read the question", "Found 3 goals", "chat"], ["Searched the workspace", "12 files, 4 dashboards", "search"], ["Compared the numbers", "Q2 against Q3", "chart"], ["Wrote the answer", "Checked every figure", "edit"]], t0 = 0.18;
    k.g("Header", { fade: [0.02, 0.18] }, function () {
      k.box(36, 34, 54, 54, { f: "primary/20", r: 14 }); k.icon("spark", 63, 61, 30, { c: "primary", an: { spin: [0, 1, 0, 180, E.INOUT] } });
      k.text(c.headline, 108, 49, 23, { w: 700, mw: 440, n: "Title" });
      k.text("Thinking it through", 108, 77, 16, { c: "muted", n: "Detail" });
      k.text("8.4s", w - 38, 61, 21, { w: 600, f: "mono", c: "muted", al: "r", fx: { do: "count", at: [0.05, 0.92], ease: "even" }, n: "Timer" });
    });
    k.g("Track", null, function () { k.line(63, 148, 63, 148 + 3 * 78, { s: "raised2", sw: 4, cap: 1 }); k.line(63, 148, 63, 148 + 3 * 78, { s: "primary", sw: 4, cap: 1, an: { draw: [t0 + st * 0.6, Math.min(0.92, t0 + st * 3.8), E.INOUT] } }); });
    rows.forEach(function (r, i) {
      var a = Math.min(0.8, t0 + st * i), y = 148 + i * 78, done = Math.min(0.88, a + st * 0.8);
      k.g("Step " + (i + 1), { left: [a, a + 0.16, 18] }, function () {
        k.dot(63, y, 17, { f: "solid", s: "edge", sw: 3 });
        k.text(r[0], 108, y - 11, 20.5, { w: 600, mw: 420, n: "Name" });
        k.text(r[1], 108, y + 15, 16, { c: "muted", mw: 420, n: "Detail" });
        k.icon(r[2], w - 52, y, 24, { c: "muted" });
      });
      k.g("Tick " + (i + 1), { pop: [done, Math.min(1, done + 0.12), 0] }, function () { k.dot(63, y, 17, { f: "success" }); k.icon("check", 63, y, 20, { c: "white", sw: 3 }); });
    });
    k.g("Result", { rise: [0.84, 1, 14] }, function () { k.text("4 of 4 steps complete", 38, h - 36, 16, { c: "muted", n: "Summary" }); k.pill("High confidence", w - 38, h - 36, 15.5, { al: "r", f: "success/18", c: "success", icon: "shield" }); });
  });

  D("ai-voice-wave", {
    w: 780, h: 270, dur: 2, enter: 0.3,
    best: "Voice assistants, dictation and call features.",
    tip: "The bars keep moving for as long as the layer lasts. Wave Bars and Amplitude change how busy the voice looks."
  }, function (k, c, w, h) {
    var n = Math.round(lim(num(c.barCount, 17), 5, 40)), amp = lim(num(c.waveAmp, 68), 10, 120) * 1.24, x0 = 190, ww = w - x0 - 130, i, step = ww / n, cy = 104;
    k.g("Orb glow", { breathe: [80, 122, 0.8] }, function () { k.dot(98, cy, 56, { f: "primary/70" }); }, { blur: 26 });
    k.layer("Voice");
    k.g("Orb", { breathe: [94, 104, 0.8] }, function () { k.dot(98, cy, 48, { f: "primary" }); k.dot(86, cy - 14, 22, { f: "white/22" }); k.icon("mic", 98, cy, 42, { c: "on" }); });
    k.g("Voice bars", null, function () {
      for (i = 0; i < n; i++) {
        var p = i / Math.max(1, n - 1), env = 0.35 + 0.65 * Math.sin(Math.PI * (0.12 + 0.76 * p)), hh = Math.max(12, amp * env * (0.55 + 0.45 * Math.abs(Math.sin(i * 1.9 + 0.6)))), per = 0.22 + Math.abs(Math.sin(i * 2.7)) * 0.26;
        k.box(x0 + i * step, cy - hh / 2, step * 0.56, hh, { f: p < 0.62 ? "primary" : "secondary", r: "pill", an: { cycle: { at: -per * (i % 5) / 2.5, s: [[0, [100, 28], E.SINE], [per, [100, 100], E.SINE]], back: 1 } } });
      }
    });
    k.g("Timer", { fade: [0.1, 0.3] }, function () { k.dot(w - 98, cy, 6, { f: "danger", an: { pulse: [20, 100, 0.5] } }); k.text("7.4s", w - 38, cy, 21, { f: "mono", al: "r", c: "muted", fx: { do: "count", at: [0, 1], ease: "even" }, n: "Time" }); });
    k.g("Transcript", null, function () {
      k.line(38, h - 88, w - 38, h - 88, { s: "line", sw: 1.5, cap: 1 });
      k.icon("chat", 52, h - 46, 22, { c: "muted" });
      k.text("Summarize yesterday's customer calls", 80, h - 46, 21, { mw: w - 120, fx: { do: "in", by: "w", at: [0.16, 0.86], dy: 0 }, n: "Words" });
    });
  });

  D("ai-magic-rewrite", {
    w: 980, h: 380, dur: 2.4, enter: 0.24,
    best: "Writing tools: a clumsy sentence turns into a sharp one.",
    tip: "Polished Copy is the improved sentence. Edit the gray original in After Effects so the before and after tell your own story."
  }, function (k, c, w, h) {
    var y = 190, t = k.set.controls.headline;
    k.g("Page", { fade: [0, 0.2] }, function () { k.bars(44, 60, [w * 0.62, w * 0.5], 14, 20, { f: "raised2" }); k.bars(44, h - 84, [w * 0.72, w * 0.4], 14, 20, { f: "raised2" }); });
    k.g("Selection", { growX: [0.12, 0.3, "l"], out: [0.42, 0.52] }, function () { k.box(34, y - 40, 780, 80, { f: "primary/28", rr: 6 }); });
    k.g("Original sentence", null, function () { k.text("it was sort of made better by itself", 44, y, 42, { w: 500, c: "muted", mw: w - 100, fx: { do: "out", by: "c", at: [0.42, 0.6], dy: 0, blur: 12 }, n: "Text" }); });
    k.g("New sentence", null, function () { k.title(t, 44, y, w - 90, 52, { max: 1, fx: [{ do: "in", by: "c", at: [0.5, 0.78], dy: 0, blur: 14 }, { do: "sweep", at: [0.62, 1], c: "secondary", width: num(c.shimmerWidth, 28) }] }); });
    k.layer("Toolbar", { shadow: 1 });
    k.g("Toolbar", { pop: [0.2, 0.36, 80], out: [0.62, 0.72] }, function () {
      var x = 300, x1 = x;
      k.box(x, 76, 470, 58, { f: "solid", s: "edge", sw: 2, r: 14 });
      k.box(x + 8, 84, 150, 42, { f: "primary", r: 9, an: { press: 0.4 } });
      k.icon("spark", x + 32, 105, 20, { c: "on" }); k.text("Improve", x + 50, 105, 18, { w: 700, c: "on", n: "Improve" });
      x1 += 180; k.text("Shorten", x1, 105, 18, { w: 600, c: "muted", n: "Shorten" });
      x1 += 100; k.text("Fix tone", x1, 105, 18, { w: 600, c: "muted", n: "Fix tone" });
      k.icon("more", x + 440, 105, 22, { c: "muted" });
    });
    k.layer("Result");
    k.g("Result", { pop: [0.82, 0.98, 60] }, function () { k.pill("Clearer and shorter", w - 44, 66, 17, { al: "r", f: "success/18", c: "success", icon: "check" }); });
    k.cursor([[0.24, 620, 330], [0.38, 392, 112], [0.52, 392, 112], [0.7, 560, 300]], { click: 0.4 });
  });

  D("ai-doc-scan", {
    w: 960, h: 640, dur: 2.6, enter: 0.24,
    best: "Invoice, contract and receipt automation.",
    tip: "Doc Type and Extracted fill in twice: on the page and in the fields. Keep them the same if you edit in After Effects."
  }, function (k, c, w, h) {
    var px = 44, py = 44, pw = 420, ph = h - 88, fields = [["Invoice", c.headline, "file", 0.34], ["Vendor", "Northwind Ltd", "home", 0.44], ["Due date", "30 June", "cal", 0.54], ["Total", c.subtext, "dollar", 0.68]];
    k.layer("Document", { theme: "light", shadow: 1 });
    k.g("Page", null, function () {
      k.box(px, py, pw, ph, { f: "solid", rr: 10 });
      k.box(px + 34, py + 36, 48, 48, { f: "primary", rr: 12 }); k.icon("bolt", px + 58, py + 60, 28, { c: "on" });
      k.text("Northwind", px + 98, py + 60, 23, { w: 700, n: "Vendor" });
      k.text(c.headline, px + 34, py + 132, 29, { w: 800, mw: pw - 68, n: "Number" });
      k.text("Due 30 June", px + 34, py + 168, 17, { c: "muted", n: "Date" });
      k.line(px + 34, py + 204, px + pw - 34, py + 204, { s: "line", sw: 2, cap: 1 });
      k.text(["Design seats", "Storage add-on", "Priority support"], px + 34, py + 238, 18, { lh: 2.3, n: "Items" });
      k.text(["$9,600.00", "$3,200.00", "$2,000.00"], px + pw - 34, py + 238, 18, { lh: 2.3, al: "r", c: "muted", n: "Amounts" });
      k.line(px + 34, py + 372, px + pw - 34, py + 372, { s: "line", sw: 2, cap: 1 });
      k.text("Total", px + 34, py + 410, 20, { w: 700, n: "Total label" });
      k.text(c.subtext, px + pw - 34, py + 410, 26, { w: 800, al: "r", mw: 220, n: "Total" });
      k.bars(px + 34, py + 462, [220, 160], 11, 13, { f: "raised2" });
    });
    k.layer("Scan");
    k.g("Found marks", null, function () { [[px + 24, py + 108, 300, 46, 0.3], [px + 88, py + 40, 150, 40, 0.24], [px + 24, py + 157, 126, 26, 0.4], [px + 190, py + 388, 206, 46, 0.6]].forEach(function (b) { k.box(b[0], b[1], b[2], b[3], { f: "primary/14", s: "primary", sw: 3, rr: 8, an: { pop: [b[4], b[4] + 0.12, 90] } }); }); });
    k.g("Scan light", { move: [[0.1, 0, 0, E.INOUT], [0.66, 0, ph - 6]], op: [[0.06, 0], [0.12, 100, E.EVEN], [0.62, 100], [0.7, 0]] }, function () { k.box(px - 10, py - 60, pw + 20, 60, { f: "primary/20", rr: 0 }); k.line(px - 14, py, px + pw + 14, py, { s: "primary", sw: 6 }); });
    k.layer("Fields");
    k.g("Heading", { fade: [0.16, 0.34] }, function () { k.text("Extracted fields", 512, 74, 24, { w: 700, n: "Title" }); k.text("Reading the page", 512, 106, 17, { c: "muted", n: "Detail" }); });
    fields.forEach(function (f, i) {
      var y = 146 + i * 98;
      k.g("Field " + f[0], { left: [f[3], f[3] + 0.18, 24] }, function () {
        k.box(512, y, w - 556, 82, { f: "raised", s: "line", sw: 1.5, r: 14 });
        k.icon(f[2], 546, y + 41, 24, { c: "primary" });
        k.text(f[0], 578, y + 27, 15.5, { c: "muted", n: "Label" });
        k.text(f[1], 578, y + 55, 21, { w: 700, mw: 260, n: "Value" });
      });
      k.g("Verified " + f[0], { pop: [f[3] + 0.14, Math.min(1, f[3] + 0.28), 0] }, function () { k.dot(w - 78, y + 41, 14, { f: "success" }); k.icon("check", w - 78, y + 41, 17, { c: "white", sw: 3 }); });
    });
    k.g("Confidence", { rise: [0.82, 1, 14] }, function () { k.text("Confidence", 512, h - 66, 17, { c: "muted", n: "Label" }); k.progress(620, h - 73, 208, 14, 98, { f: "success", at: 0.82, len: 0.18 }); k.text("98%", w - 44, h - 66, 19, { w: 700, al: "r", fx: { do: "count", at: [0.82, 1] }, n: "Value" }); });
  });

  D("ai-smart-tags", {
    w: 800, h: 330, dur: 1.9, enter: 0.3,
    best: "Support inboxes and CRMs that sort themselves.",
    tip: "Separate the tags in Item Title with a dot, like Priority · Billing. Fields sets how many of them appear."
  }, function (k, c, w, h) {
    var tags = split(c.headline, "Priority").slice(0, Math.max(1, Math.round(num(c.lines, 3)))), cols = ["danger", "primary", "warning", "success", "violet", "pink"], x = 40, y = h - 60;
    k.g("Message", { fade: [0.02, 0.24] }, function () {
      k.avatar(70, 68, 30, 1);
      k.text("Maya Lin", 118, 54, 21, { w: 700, n: "Sender" }); k.text("maya@northwind.co", 118, 82, 16.5, { c: "muted", n: "Address" });
      k.text("2 min ago", w - 40, 54, 16, { c: "muted", al: "r", n: "Time" });
      k.text("Our March invoice looks wrong", 40, 134, 24, { w: 700, mw: w - 80, n: "Subject" });
      k.para("We were charged for 40 seats but only 32 people use the app. Can someone take a look today?", 40, 172, w - 80, 18.5, { c: "muted", max: 2, lh: 1.5, n: "Body" });
    });
    k.g("Reading line", { move: [[0.24, 0, 0, E.INOUT], [0.5, 0, 92]], op: [[0.22, 0], [0.27, 100, E.EVEN], [0.46, 100], [0.52, 0]] }, function () { k.line(34, 116, w - 34, 116, { s: "primary", sw: 4 }); k.box(34, 96, w - 68, 20, { f: "primary/16", rr: 0 }); });
    tags.forEach(function (t, i) {
      var a = 0.48 + i * Math.min(0.1, 0.36 / tags.length), wd = 0;
      k.g("Tag " + t, { pop: [a, a + 0.16, 40] }, function () { wd = k.pill(t, x, y, 19, { f: cols[i % 6] + "/20", c: "text", dot: cols[i % 6], h: 44 }); });
      x += wd + 14;
    });
    k.g("Sorted note", { fade: [0.8, 1] }, function () { k.icon("spark", w - 52, y, 26, { c: "primary" }); });
  });

  D("ai-agent-handoff", {
    w: 1080, h: 420, dur: 2.8, enter: 0.22,
    best: "Multi-agent stories: each one does its part and passes it on.",
    tip: "Agent A and Agent B name the first two. The document that travels between them is its own group, ready to restyle."
  }, function (k, c, w, h) {
    var ag = [[c.headline, "Reads 12 sources", "search", "secondary", 0.12, 0.34], [c.subtext, "Drafts the summary", "edit", "primary", 0.4, 0.62], ["Review", "Checks every fact", "shield", "success", 0.68, 0.9]], cw = 288, x0 = 44, gap = (w - 88 - cw * 3) / 2;
    k.g("Header", { fade: [0.02, 0.18] }, function () { k.text("Weekly market brief", x0, 52, 25, { w: 700, n: "Title" }); k.pill("3 agents", w - 44, 52, 16, { al: "r", f: "raised", s: "line", c: "muted", icon: "users" }); });
    k.g("Links", null, function () { [0, 1].forEach(function (i) { var x = x0 + cw + i * (cw + gap); k.line(x, 206, x + gap, 206, { s: "edge", sw: 5, cap: 1 }); k.line(x, 206, x + gap, 206, { s: "primary", sw: 5, an: { draw: [ag[i][5], ag[i][5] + 0.08, E.INOUT] } }); }); });
    ag.forEach(function (a, i) {
      var x = x0 + i * (cw + gap), y = 100;
      k.g("Agent " + a[0], { rise: [0.04 + i * 0.06, 0.24 + i * 0.06, 26] }, function () {
        k.box(x, y, cw, 214, { f: "raised", s: "edge", sw: 2, r: 18 });
        k.box(x, y, cw, 214, { s: a[3], sw: 3, r: 18, an: { op: [[a[4] - 0.02, 0], [a[4] + 0.04, 100, E.EVEN], [a[5], 100], [a[5] + 0.06, 0]] } });
        k.dot(x + 54, y + 58, 30, { f: a[3] + "/22" }); k.icon(a[2], x + 54, y + 58, 30, { c: a[3] });
        k.text(a[0], x + 98, y + 47, 22, { w: 700, mw: cw - 120, n: "Name" });
        k.text("Agent " + (i + 1), x + 98, y + 74, 16, { c: "muted", n: "Role" });
        k.text(a[1], x + 26, y + 128, 17.5, { c: "muted", mw: cw - 52, n: "Task" });
        k.progress(x + 26, y + 162, cw - 52, 14, 100, { f: a[3], at: a[4], len: a[5] - a[4] });
      });
      k.g("Finished " + (i + 1), { pop: [a[5], Math.min(1, a[5] + 0.1), 0] }, function () { k.dot(x + cw - 36, y + 40, 16, { f: "success" }); k.icon("check", x + cw - 36, y + 40, 19, { c: "white", sw: 3 }); });
    });
    k.layer("Document", { shadow: 1 });
    k.g("Document", { move: [[0.32, 0, 0, E.INOUT], [0.42, cw + gap, 0, E.EVEN], [0.6, cw + gap, 0, E.INOUT], [0.7, (cw + gap) * 2, 0]], pop: [0.2, 0.32, 0], out: null }, function () { k.box(x0 + cw / 2 - 26, 278, 52, 62, { f: "solid", s: "primary", sw: 3, r: 10 }); k.icon("file", x0 + cw / 2, 309, 28, { c: "primary" }); });
    k.layer("Footer");
    k.g("Result", { fade: [0.86, 1] }, function () { k.text("Ready in 41 seconds", w / 2, h - 34, 18, { al: "c", c: "muted", n: "Text" }); });
  });

  D("ai-token-meter", {
    w: 640, h: 330, dur: 1.8, enter: 0.32,
    best: "Speed claims for models, search and infrastructure.",
    tip: "Prefix, Tokens/s and Unit are separate controls, so 420 tok/s can become 18 ms or 3.2x."
  }, function (k, c, w, h) {
    var i, n = 26;
    k.g("Heading", { fade: [0.04, 0.3] }, function () { k.icon("bolt", 56, 56, 28, { c: "primary" }); k.text(c.metricLabel, 86, 56, 20, { c: "muted", w: 600, mw: 300, n: "Label" }); });
    k.g("Trend", { pop: [0.62, 0.84, 50] }, function () { k.pill(c.kpiTrend, w - 38, 56, 17, { al: "r", f: "success/18", c: "success", icon: "up" }); });
    k.g("Value", null, function () { k.text(String(c.kpiPrefix || "") + c.kpiValue + (c.kpiSuffix || ""), 38, 140, 82, { w: 800, mw: w - 76, fx: { do: "count", at: [0.1, 0.78] }, n: "Number" }); });
    k.g("Meter", null, function () {
      for (i = 0; i < n; i++) { var hh = 24 + 50 * Math.pow(i / (n - 1), 1.3); k.box(38 + i * (w - 76) / n, h - 44 - hh, (w - 76) / n * 0.58, hh, { f: "raised2", r: 5 }); }
      for (i = 0; i < n * 0.86; i++) { var h2 = 24 + 50 * Math.pow(i / (n - 1), 1.3); k.box(38 + i * (w - 76) / n, h - 44 - h2, (w - 76) / n * 0.58, h2, { f: i > n * 0.62 ? "secondary" : "primary", r: 5, an: { growY: [0.14 + 0.5 * i / n, 0.3 + 0.5 * i / n, "b"] } }); }
    });
  });

  D("ai-prompt-bar-v1", {
    w: 1060, h: 132, dur: 2.2, enter: 0.26,
    best: "Hero shots: one line of text, one button, instant result.",
    tip: "Typing Speed makes the sentence appear faster; the click always waits until it is finished."
  }, function (k, c, w, h) {
    var end = lim(0.16 + 0.4 / lim(num(c.typingSpeed, 1), 0.4, 3), 0.24, 0.6), bw = 216, bx = w - bw - 24, cl = end + 0.1;
    k.g("Spark", { spin: [0, 0.5, -90, 0] }, function () { k.icon("spark", 62, h / 2, 40, { c: "primary" }); });
    k.text(c.promptText, 104, h / 2, 30, { w: 500, mw: bx - 130, fx: { do: "type", at: [0.14, end] }, n: "Prompt" });
    k.g("Generate button", { press: cl }, function () { k.button(plain(c.buttonLabel), bx, 24, bw, h - 48, { r: 14, sz: 25, an: { out: [cl + 0.08, cl + 0.13] } }); k.box(bx, 24, bw, h - 48, { f: "primary", r: 14, an: { fade: [cl + 0.06, cl + 0.1] } }); });
    k.g("Working dots", { fade: [cl + 0.1, cl + 0.16] }, function () { [0, 1, 2].forEach(function (i) { k.dot(bx + bw / 2 - 26 + i * 26, h / 2, 7.5, { f: "on", an: { cycle: { at: -0.14 * (2 - i), p: [[0, [0, 0], E.SINE], [0.24, [0, -12], E.SINE]], back: 1 } } }); }); });
    k.line(k.cr + 6, h - 4, w - k.cr - 6, h - 4, { s: "secondary", sw: 6, an: { draw: [cl + 0.1, 1, E.INOUT] } });
    k.cursor([[end - 0.12, bx - 40, h + 60], [cl - 0.02, bx + bw * 0.62, h * 0.62], [cl + 0.1, bx + bw * 0.62, h * 0.62], [Math.min(0.98, cl + 0.24), bx + bw * 0.9, h + 40]], { click: cl, ring: 44 });
  });

  /* ---------- Pricing, launch & calls to action ---------- */

  D("cta-pricing-tiers", {
    w: 1240, h: 680, card: null, dur: 2.2, enter: 0.24,
    csv: "Starter, 19\nTeam, 49\nScale, 99",
    best: "The price reveal: three plans, the middle one stands out.",
    tip: "Paste your own plans as Name, price in the chart data box, or just change Pro Price. The featured plan is always the middle one."
  }, function (k, c, w, h) {
    var rows = k.data(3).slice(0, 4), n = rows.length, mid = Math.floor((n - 1) / 2 + 0.5), gap = 28, cw = (w - gap * (n - 1)) / n, st = lim(num(c.stagger, 0.08), 0.02, 0.2), pre = (String(c.proPrice).match(/^[^0-9]*/) || ["$"])[0] || "$",
      info = [["For side projects", ["1 project", "3 GB storage", "Email support", "Weekly backups"], "Start free"], ["For growing teams", ["Unlimited projects", "Live comments", "Usage reports", "Priority support", "Daily backups"], "Choose plan"], ["For big companies", ["Everything in Team", "Single sign-on", "Audit log", "99.9% uptime"], "Talk to us"], ["Made to measure", ["Private cloud", "Named contact", "Custom terms", "Training"], "Talk to us"]];
    rows.forEach(function (r, i) {
      var on = i === mid, x = i * (cw + gap), y = on ? 0 : 40, H = on ? h : h - 80, d = info[on ? 1 : (i > mid ? Math.min(3, 1 + i - mid) : 0)], a = 0.05 + (on ? 0 : 0.06) + i * st * 0.6, price = on && !k.own ? String(c.proPrice) : pre + P.comma(r.value), py = y + 176, pw;
      k.layer(r.label, { shadow: 1 });
      k.g(r.label, { rise: [a, a + 0.3, 46] }, function () {
        k.box(x, y, cw, H, { f: "solid", s: on ? "primary" : "edge", sw: on ? 4 : 2, rr: Math.max(k.cr, 0) });
        if (on) { k.box(x, y, cw, H, { f: "primary/8", rr: k.cr }); }
        k.text(r.label, x + 36, y + 62, 26, { w: 700, mw: cw - (on ? 210 : 72), n: "Plan" });
        k.text(d[0], x + 36, y + 98, 17, { c: "muted", mw: cw - 72, n: "For" });
        k.text(price, x + 36, py, 68, { w: 800, mw: cw - 150, fx: { do: "count", at: [a + 0.1, a + 0.46] }, n: "Price" });
        pw = Math.min(cw - 150, k.width(price, 68, { w: 800 }));
        k.text("/month", x + 46 + pw, py + 18, 18, { c: "muted", n: "Per" });
        k.line(x + 36, py + 62, x + cw - 36, py + 62, { s: "line", sw: 2, cap: 1 });
        k.button(d[2], x + 36, y + H - 98, cw - 72, 62, { f: on ? "primary" : "raised2", c: on ? "on" : "text", r: 12, sz: 21 });
      });
      d[1].forEach(function (f, j) {
        var b = Math.min(0.84, a + 0.26 + j * 0.05), yy = py + 104 + j * 46;
        k.g(r.label + " feature " + (j + 1), { left: [b, b + 0.14, 14] }, function () { k.dot(x + 48, yy, 12, { f: on ? "primary" : "raised2" }); k.icon("check", x + 48, yy, 14, { c: on ? "on" : "success", sw: 3.2 }); k.text(f, x + 74, yy, 18.5, { mw: cw - 112, n: "Text" }); });
      });
      if (on) { k.g("Popular badge", { pop: [0.6, 0.8, 40] }, function () { k.pill("Most popular", x + cw - 28, y + 62, 16, { al: "r", f: "primary", c: "on" }); }); }
    });
  });

  D("cta-billing-toggle", {
    w: 700, h: 320, dur: 1.9, enter: 0.3,
    best: "Showing what people save when they pay yearly.",
    tip: "Write Savings Label as Annual · Save 20%: the part after the dot becomes the badge. Direction picks the way it flips."
  }, function (k, c, w, h) {
    var on = c.initialState !== "on-to-off", lab = split(plain(c.labelText), "Annual"), s = lim(num(c.switchScale, 1), 0.5, 1.6), tw = 118 * s, th = 64 * s, cx = w / 2 - 20, y = 92, badge = lab[1] || "Save 20%";
    k.g("Monthly", { op: on ? [[0.4, 100], [0.56, 45]] : [[0.4, 45], [0.56, 100]] }, function () { k.text("Monthly", cx - tw / 2 - 26, y, 26, { w: 700, al: "r", n: "Text" }); });
    k.g("Annual", { op: on ? [[0.4, 45], [0.56, 100]] : [[0.4, 100], [0.56, 45]] }, function () { k.text(lab[0], cx + tw / 2 + 26, y, 26, { w: 700, mw: 170, n: "Text" }); });
    k.g("Switch", { pop: [0.02, 0.24, 80] }, function () { k.toggle(cx - tw / 2, y - th / 2, tw, th, 0.42, on); });
    k.g("Saving badge", on ? { pop: [0.52, 0.72, 0] } : { shrink: [0.46, 0.6, 0] }, function () { k.pill(badge, w - 34, 38, 16.5, { al: "r", f: "success", c: "white" }); });
    k.g("Price", null, function () {
      k.text(on ? "$39" : "$49", w / 2 - 38, 218, 96, { w: 800, al: "c", fx: { do: "count", at: [0.44, 0.76], from: on ? 49 : 39, ease: "inout" }, n: "Number" });
      k.text("/month", w / 2 + 60, 236, 23, { c: "muted", n: "Per" });
    });
    k.g("Note", { fade: [0.7, 0.9] }, function () { k.text(on ? "Billed once a year. Cancel any time." : "Billed every month. Cancel any time.", w / 2, h - 34, 17.5, { c: "muted", al: "c", n: "Text" }); });
    k.cursor([[0.14, w * 0.66, h - 20], [0.38, cx + 4, y + 8], [0.54, cx + 4, y + 8], [0.84, w * 0.86, 206]], { click: 0.4 });
  });

  D("cta-launch-card", {
    w: 1040, h: 560, dur: 2.2, enter: 0.24,
    best: "The big moment: a new version, a new name, a new product.",
    tip: "Confetti lives in one group. Delete it for a calmer look, or duplicate it for a bigger party."
  }, function (k, c, w, h) {
    var i, cols = ["primary", "secondary", "warning", "pink", "success", "violet"], bw;
    k.g("Glow", { zoom: [0, 0.6, 50] }, function () { k.oval(w / 2, h * 0.42, w * 0.6, h * 0.5, { f: "primary/26" }); }, { blur: 90 });
    k.layer("Launch");
    k.g("Icon", { pop: [0.08, 0.34, 0] }, function () { k.box(w / 2 - 46, 62, 92, 92, { f: "primary", r: 24 }); k.icon("rocket", w / 2, 108, 52, { c: "on" }); });
    k.g("Badge", { rise: [0.2, 0.4, 16] }, function () { k.pill("Out today", w / 2, 192, 17, { al: "c", f: "primary/20", c: "text", dot: "success" }); });
    k.g("Headline", null, function () { k.title(c.headline, w / 2, 280, w - 140, 82, { al: "c", fx: { do: "in", by: "w", at: [0.24, 0.56], dy: 50, blur: 10 } }); });
    k.g("Subline", { fade: [0.5, 0.72] }, function () { k.text("Faster previews, live comments and a brand new editor", w / 2, 368, 23, { al: "c", c: "muted", mw: w - 160, n: "Text" }); });
    bw = Math.max(250, k.width(plain(c.buttonLabel), 24, { w: 700 }) + 90);
    k.g("Button", { pop: [0.56, 0.74, 70], press: null }, function () { k.button(plain(c.buttonLabel), w / 2 - bw / 2, 422, bw, 72, { r: 16, sz: 24, an: { press: 0.84 } }); });
    k.layer("Confetti");
    k.g("Confetti", null, function () {
      for (i = 0; i < 28; i++) {
        var a = -Math.PI * (0.08 + 0.84 * i / 27), sp = 210 + (i * 97 % 160), dx = Math.cos(a) * sp * 1.15, dy = Math.sin(a) * sp * 0.62, x = w / 2, y = 150;
        k.box(x - 7, y - 4, i % 3 ? 15 : 9, i % 3 ? 8 : 9, { f: cols[i % 6], rr: i % 3 ? 2 : 5, an: { move: [[0.3, 0, 0, E.OUT], [0.62, dx, dy, E.GO], [1, dx * 1.12, dy + 260]], op: [[0.29, 0, E.EVEN], [0.31, 100, E.EVEN], [0.84, 100], [1, 0]], rot: [[0.3, 0, E.EVEN], [1, (i % 2 ? 1 : -1) * (220 + i * 14)]] } });
      }
    });
    k.cursor([[0.62, w / 2 + 260, h + 40], [0.82, w / 2 + bw * 0.22, 468]], { click: 0.84, ring: 44 });
  });

  D("cta-waitlist-input", {
    w: 840, h: 300, dur: 2.4, enter: 0.26,
    best: "Collecting sign-ups before launch day.",
    tip: "Type any address in Email Sample; it is written out live. The count underneath is an ordinary text layer."
  }, function (k, c, w, h) {
    var bw = 220, bx = w - 40 - bw;
    glowEdge(k, w, h, num(c.glowBoost, 10) * 0.8);
    k.g("Heading", { rise: [0.04, 0.24, 14] }, function () { k.text("Get early access", 40, 56, 30, { w: 700, n: "Title" }); });
    k.g("Field", { fade: [0.06, 0.24] }, function () { k.box(40, 98, w - 80, 78, { f: "raised", s: "edge", sw: 2, r: 16 }); k.icon("mail", 78, 137, 27, { c: "muted" }); });
    k.text(c.promptText, 108, 137, 25, { mw: bx - 130, fx: { do: "type", at: [0.18, 0.5] }, n: "Email" });
    k.g("Join button", { press: 0.62 }, function () { k.button("Join waitlist", bx - 8, 106, bw, 62, { r: 11, sz: 21, an: { out: [0.68, 0.73] } }); k.box(bx - 8, 106, bw, 62, { f: "success", r: 11, an: { fade: [0.67, 0.73] } }); });
    k.g("Joined label", { pop: [0.71, 0.84, 60] }, function () { k.icon("check", bx + 48, 137, 27, { c: "white", sw: 3 }); k.text("You're in", bx + 74, 137, 21, { w: 700, c: "white", n: "Text" }); });
    k.g("People", { rise: [0.12, 0.34, 14] }, function () { [0, 1, 2, 3].forEach(function (i) { k.avatar(62 + i * 32, h - 58, 22, i + 1, { ring: "solid" }); }); });
    k.g("Count", null, function () { k.text("2,419 people joined already", 196, h - 58, 19, { c: "muted", fx: { do: "count", at: [0.68, 0.84], from: 2418 }, n: "Text" }); });
    k.cursor([[0.44, w - 120, h + 40], [0.6, bx + 130, 146], [0.78, bx + 130, 146], [0.96, bx + 160, h - 20]], { click: 0.62 });
  });

  D("cta-logo-marquee", {
    w: 1400, h: 220, dur: 2.4, enter: 0.3,
    best: "Social proof: the companies that already trust you.",
    tip: "Swap each name and icon for a real customer logo. The strip never stops, and Scroll Speed sets the pace."
  }, function (k, c, w, h) {
    var L = [["Northwind", "send"], ["Lumina", "sun"], ["Acme", "bolt"], ["Orbital", "globe"], ["Halcyon", "wifi"], ["Vertex", "layers"], ["Bluebird", "heart"], ["Nimbus", "cloud"]].map(function (g) { return [g[0], g[1], k.width(g[0], 29, { w: 700 }) + 116]; }),
      D2 = L.reduce(function (n, g) { return n + g[2]; }, 0), T = D2 / (110 * Math.max(0.2, num(c.driftSpeed, 1))), x0 = w - 150, run = x0 - 60, y = 142, from = 0;
    k.g("Heading", { fade: [0.02, 0.4] }, function () { k.text(c.headline, w / 2, 54, 21, { c: "muted", al: "c", w: 600, mw: w - 120, n: "Text" }); });
    L.forEach(function (g, i) {
      if (i) { from += g[2]; }
      k.g("Logo " + g[0], { cycle: { at: -T * from / D2, p: [[0, [0, 0]], [T, [-D2, 0]]], o: [[0, 0], [T * 70 / D2, 100], [T * (run - 70) / D2, 100], [T * run / D2, 0], [T, 0]] } }, function () {
        k.icon(g[1], x0, y, 38, { c: "text/75" });
        k.text(g[0], x0 + 32, y, 29, { w: 700, c: "text/75", n: "Name" });
      });
    });
    k.g("Rule", null, function () { k.line(60, 92, w - 60, 92, { s: "line", sw: 1.5, cap: 1, an: { draw: [0.1, 0.5] } }); });
  });

  D("cta-testimonial-card", {
    w: 940, h: 430, dur: 2.2, enter: 0.28,
    best: "One strong customer quote between two product shots.",
    tip: "Write Author as Maya Lin · VP Design to fill both lines. Long quotes wrap and shrink on their own."
  }, function (k, c, w, h) {
    var who = split(c.subtext, "Maya Lin"), q = String(c.headline).replace(/^[\s"\u201C]+|[\s"\u201D]+$/g, "");
    k.g("Quote mark", { pop: [0.04, 0.26, 0] }, function () { k.poly([[48, 92], [48, 66, 0, 0, 0, -22], [80, 34, -20, 4, 0, 0], [80, 46, 0, 0, -10, 4], [66, 66, 2, -12, 0, 0], [80, 66], [80, 92]], { f: "primary", close: 1 }); k.poly([[92, 92], [92, 66, 0, 0, 0, -22], [124, 34, -20, 4, 0, 0], [124, 46, 0, 0, -10, 4], [110, 66, 2, -12, 0, 0], [124, 66], [124, 92]], { f: "primary", close: 1 }); });
    k.g("Stars", null, function () { k.stars(w - 48 - 5 * 34, 64, 29, 5, 0.3); });
    k.g("Quote", null, function () { k.title(q, 48, 200, w - 96, 50, { w: 700, max: 3, lh: 1.2, fx: { do: "in", by: "w", at: [0.12, 0.62], dy: 18 } }); });
    k.g("Person", { rise: [0.52, 0.76, 20] }, function () {
      k.line(48, h - 128, w - 48, h - 128, { s: "line", sw: 1.5, cap: 1 });
      k.avatar(82, h - 66, 34, 4);
      k.text(who[0], 134, h - 80, 23, { w: 700, mw: 420, n: "Name" });
      k.text(who[1] || "Customer", 134, h - 50, 18, { c: "muted", mw: 420, n: "Role" });
    });
    k.g("Company", { fade: [0.68, 0.9] }, function () { k.icon("send", w - 206, h - 66, 30, { c: "muted" }); k.text("Northwind", w - 180, h - 66, 23, { w: 700, c: "muted", n: "Name" }); });
  });

  D("cta-feature-matrix", {
    w: 940, h: 600, dur: 2.2, enter: 0.24,
    best: "Side-by-side comparisons with an older tool.",
    tip: "Write Column Title as Pro vs Legacy and both columns are named for you. Rows are single text layers, quick to rewrite."
  }, function (k, c, w, h) {
    var vs = String(c.headline).split(/\s+vs\.?\s+/i), rows = [["Unlimited projects", 1, 0], ["Live comments", 1, 0], ["Version history", 1, 1], ["Usage reports", 1, 0], ["Priority support", 1, 0], ["Export to video", 1, 1]], x1 = w - 330, x2 = w - 124, y0 = 146, rh = 68, st = lim(num(c.stagger, 0.08) * 0.75, 0.02, 0.1);
    k.g("Column highlight", { growY: [0.06, 0.4, "t"] }, function () { k.box(x1 - 96, 26, 192, h - 52, { f: "primary/16", s: "primary/70", sw: 2.5, r: 18 }); });
    k.g("Column names", { fade: [0.12, 0.32] }, function () {
      k.text("Features", 44, 82, 21, { c: "muted", w: 600, n: "Features" });
      k.text(vs[0], x1, 82, 27, { w: 800, al: "c", mw: 172, n: "Yours" });
      k.text(vs[1] || "Others", x2, 82, 24, { w: 600, al: "c", c: "muted", mw: 180, n: "Theirs" });
    });
    rows.forEach(function (r, i) {
      var a = Math.min(0.72, 0.2 + i * st), y = y0 + 34 + i * rh;
      k.g("Row " + (i + 1), { left: [a, a + 0.2, 18] }, function () { k.line(44, y - rh / 2, w - 44, y - rh / 2, { s: "line", sw: 1.5, cap: 1 }); k.text(r[0], 44, y, 22, { w: 600, mw: 420, n: "Feature" }); });
      k.g("Yours " + (i + 1), { pop: [a + 0.08, a + 0.24, 0] }, function () { k.dot(x1, y, 18, { f: "primary" }); k.icon("check", x1, y, 22, { c: "on", sw: 3 }); });
      k.g("Theirs " + (i + 1), { pop: [a + 0.12, a + 0.28, 0] }, function () { if (r[2]) { k.icon("check", x2, y, 24, { c: "muted", sw: 2.6 }); } else { k.icon("x", x2, y, 23, { c: "danger", sw: 2.6 }); } });
    });
  });

  D("cta-trial-banner", {
    w: 1240, h: 440, dur: 2.1, enter: 0.26,
    best: "The last thing people see: start now, no risk.",
    tip: "Three promises sit under the button; change them to yours. Works well as the final five seconds of any video."
  }, function (k, c, w, h) {
    var lb = plain(c.buttonLabel), bw = Math.max(220, k.width(lb, 25, { w: 700 }) + 110);
    k.g("Panel glow", { fade: [0, 0.5] }, function () { k.oval(w * 0.8, h * 0.5, 520, 420, { f: "primary/36" }); }, { blur: 80 });
    k.layer("Offer");
    k.g("Badge", { rise: [0.06, 0.26, 14] }, function () { k.pill("No card needed", 56, 66, 17, { f: "success/18", c: "success", icon: "check" }); });
    k.g("Headline", null, function () { k.title(c.headline, 56, 162, 700, 66, { fx: { do: "in", by: "w", at: [0.12, 0.42], dy: 40 } }); });
    k.g("Button", { pop: [0.36, 0.56, 72] }, function () { k.box(56, 252, bw, 76, { f: "primary", r: 16, an: { press: 0.76 } }); k.text(lb, 56 + bw / 2 - 16, 290, 25, { w: 700, c: "on", al: "c", mw: bw - 84, n: "Label" }); k.icon("right", 56 + bw - 38, 290, 26, { c: "on", sw: 2.6 }); });
    k.list(["Set up in 2 minutes", "Cancel any time", "Keep your data"], "Promise", { at: 0.5, step: 0.07, len: 0.2, d: 12 }, function (s, i) { var x = 56 + i * 232; k.icon("check", x + 11, h - 56, 22, { c: "success", sw: 3 }); k.text(s, x + 32, h - 56, 18, { c: "muted", mw: 192, n: "Text" }); });
    k.layer("Product", { shadow: 1 });
    k.g("Product card", { right: [0.18, 0.5, 60] }, function () {
      var x = w - 444, y = 58;
      k.box(x, y, 388, h - 116, { f: "solid", s: "edge", sw: 2, r: 20 });
      k.text("This week", x + 28, y + 42, 19, { c: "muted", n: "Label" });
      k.text("1,284", x + 28, y + 92, 48, { w: 800, fx: { do: "count", at: [0.34, 0.76] }, n: "Number" });
      k.pill("+18%", x + 360, y + 42, 16, { al: "r", f: "success/18", c: "success", icon: "up" });
      k.barChart(x + 28, y + 136, 332, 152, [32, 44, 38, 58, 52, 74, 92], { at: 0.38, step: 0.04, len: 0.24, hi: 6 });
    });
    k.cursor([[0.52, 56 + bw + 200, h + 40], [0.74, 56 + bw * 0.6, 300]], { click: 0.76, ring: 44 });
  });

  D("cta-qr-download", {
    w: 560, h: 720, dur: 1.9, enter: 0.3,
    best: "Trade-show screens, TV ads and packaging shots.",
    tip: "The code is a drawing, not a real one. Drop your own QR image over the QR code group before you publish."
  }, function (k, c, w, h) {
    var sub = String(c.subtext).split(/\s*(?:&|\u00B7|,)\s*/).filter(Boolean).slice(0, 2), s = 300, x = (w - s) / 2, y = 176, bw = (w - 88 - 16) / 2;
    k.g("Headline", null, function () { k.title(c.headline, w / 2, 92, w - 80, 42, { al: "c", fx: { do: "in", by: "w", at: [0.08, 0.34], dy: 22 } }); });
    k.layer("Code", { theme: "light", shadow: 1 });
    k.g("QR code", { pop: [0.16, 0.42, 70] }, function () { k.box(x - 26, y - 26, s + 52, s + 52, { f: "white", rr: 28 }); k.qr(x, y, s, { c: "#0B0D12" }); });
    k.layer("Scan");
    k.g("Scan line", { move: [[0.42, 0, 0, E.INOUT], [0.62, 0, s, E.INOUT], [0.82, 0, 0]], op: [[0.4, 0], [0.44, 100, E.EVEN], [0.78, 100], [0.84, 0]] }, function () { k.line(x - 8, y, x + s + 8, y, { s: "primary", sw: 7 }); });
    k.g("Corner marks", { scale: [[0.3, 118, E.OUT], [0.5, 100]], fade: [0.3, 0.42] }, function () { var m = 46, L = 44; [[x - m, y - m, 1, 1], [x + s + m, y - m, -1, 1], [x - m, y + s + m, 1, -1], [x + s + m, y + s + m, -1, -1]].forEach(function (p) { k.poly([[p[0] + L * p[2], p[1]], [p[0], p[1]], [p[0], p[1] + L * p[3]]], { s: "primary", sw: 7 }); }); });
    k.list(sub, "Store button", { at: 0.56, step: 0.08, len: 0.22, d: 18 }, function (t, i) {
      var bx = sub.length > 1 ? 44 + i * (bw + 16) : (w - bw) / 2;
      k.box(bx, h - 128, bw, 76, { f: "raised", s: "edge", sw: 2, r: 16 });
      k.icon(i ? "download" : "phone", bx + 40, h - 90, 30, { c: "primary" });
      k.text("Get it for", bx + 68, h - 104, 14.5, { c: "muted", n: "Small text" });
      k.text(t, bx + 68, h - 80, 21, { w: 700, mw: bw - 84, n: "Platform" });
    });
  });

  D("cta-end-lockup", {
    w: 1240, h: 460, card: null, dur: 2, enter: 0.3,
    best: "Closing on your name and address.",
    tip: "Replace the Mark group with your logo. Everything is centered, so any brand name length works."
  }, function (k, c, w, h) {
    var uw = k.width(c.urlText, 32, { w: 600 }) + 100;
    k.g("Mark glow", { zoom: [0.1, 0.6, 30] }, function () { k.dot(w / 2, 100, 110, { f: "primary/60" }); }, { blur: 60 });
    k.layer("Lockup");
    k.g("Mark", { pop: [0, 0.3, 0], spin: [0, 0.4, -120, 0] }, function () { k.box(w / 2 - 66, 34, 132, 132, { f: "primary", r: 34 }); k.icon("bolt", w / 2, 100, 82, { c: "on" }); });
    k.g("Name", null, function () { k.title(c.headline, w / 2, 250, w, 116, { al: "c", max: 1, fx: { do: "in", by: "c", at: [0.2, 0.58], dy: 60, blur: 8 } }); });
    k.g("Address", { rise: [0.5, 0.74, 26] }, function () { k.box(w / 2 - uw / 2, 346, uw, 72, { f: "raised", s: "edge", sw: 2, r: "pill" }); k.icon("globe", w / 2 - uw / 2 + 42, 382, 30, { c: "primary" }); k.text(c.urlText, w / 2 + 20, 382, 32, { w: 600, al: "c", mw: w * 0.7, n: "Text" }); });
    k.g("Underline", null, function () { k.line(w / 2 - 70, 446, w / 2 + 70, 446, { s: "secondary", sw: 6, an: { draw: [0.66, 0.92, E.INOUT] } }); });
  });

  D("cta-brutalist-card", {
    w: 1000, h: 560, card: null, dur: 1.7, enter: 0.36,
    best: "Loud launches, drops and anything that should not look like everyone else.",
    tip: "Launch Headline is set in capitals and sized to fit. Pick two clashing brand colors for the full effect."
  }, function (k, c, w, h) {
    var lb = plain(c.buttonLabel).toUpperCase(), bw = Math.max(240, k.width(lb, 28, { w: 800 }) + 120), i;
    k.g("Hard shadow", { slide: [0.1, 0.34, -22, -22] }, function () { k.box(22, 22, w - 22, h - 22, { f: k.pal.light ? "black" : "white", rr: 0 }); });
    k.layer("Poster");
    k.g("Poster", null, function () { k.box(0, 0, w - 22, h - 22, { f: "primary", s: "ink", sw: 8, rr: 0 }); k.box(0, h - 102, w - 22, 80, { f: "secondary", s: "ink", sw: 8, rr: 0 }); });
    k.g("Headline", null, function () { k.title(c.headline, 48, 168, w - 330, 120, { up: 1, w: 800, lh: 0.98, c: "on", fx: { do: "in", by: "w", at: [0.12, 0.44], dy: 80, op: 0 } }); });
    k.g("Button", { pop: [0.44, 0.62, 60] }, function () { k.box(58, 330, bw, 82, { f: "black", rr: 0 }); k.box(48, 320, bw, 82, { f: "white", s: "black", sw: 6, rr: 0, an: { move: [[0.8, 0, 0, E.OUT], [0.86, 10, 10, E.OUT], [0.96, 0, 0]] } }); k.text(lb, 48 + bw / 2 - 18, 361, 28, { w: 800, c: "black", al: "c", mw: bw - 90, an: { move: [[0.8, 0, 0, E.OUT], [0.86, 10, 10, E.OUT], [0.96, 0, 0]] }, n: "Label" }); k.icon("right", 48 + bw - 42, 361, 30, { c: "black", sw: 3.4, an: { move: [[0.8, 0, 0, E.OUT], [0.86, 10, 10, E.OUT], [0.96, 0, 0]] } }); });
    k.g("Tape text", { left: [0.3, 0.6, 60] }, function () { ["NEW", "FASTER", "NO LIMITS", "OUT NOW"].forEach(function (t, j) { var x = 56 + j * 230; k.icon("star", x, h - 62, 26, { c: "black" }); k.text(t, x + 26, h - 62, 27, { w: 800, c: "black", mw: 170, n: t }); }); });
    k.g("Sticker", { pop: [0.5, 0.72, 0], spin: [0.5, 1, -40, 12] }, function () {
      var v = [], a, r, cx = w - 168, cy = 160;
      for (i = 0; i < 28; i++) { a = i * Math.PI / 14; r = i % 2 ? 92 : 114; v.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
      k.poly(v, { f: "warning", s: "black", sw: 6, close: 1 });
      k.text("V2", cx, cy, 62, { w: 800, c: "black", al: "c", n: "Text" });
    });
  });
});
