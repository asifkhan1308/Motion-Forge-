/*
 * What is inside the code, API and collaboration templates.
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
  function split(s, d) {
    var a = String(s == null ? "" : s).split(/\s*[\u00B7|]\s*/).filter(function (x) { return x !== ""; });
    return a.length ? a : [d || ""];
  }
  function plain(s) { return String(s == null ? "" : s).replace(/[\u2190-\u21FF\u2713\u2714\u2705]/g, "").replace(/\s+$/, "").replace(/^\s+/, ""); }

  /* Adds colour marks to a line of code the user typed: words, strings, numbers, calls. */
  function paintCode(s) {
    return String(s).replace(/\^/g, "").replace(/("[^"]*"?|'[^']*'?)|\b(await|async|const|let|return|import|from|export|function|new|if|else|npm|npx|curl|yarn|pnpm|pip|brew|git)\b|\b(true|false|null|\d+(?:\.\d+)?)\b|([A-Za-z_$][\w$]*)(?=\()/g, function (m, str, kw, n, fn) {
      return str ? "^s" + str + "^t" : (kw ? "^k" + kw + "^t" : (n ? "^n" + n + "^t" : "^f" + fn + "^t"));
    });
  }
  function terminalBar(k, w, title) { k.g("Window bar", null, function () { k.chrome(0, 0, w, 52, { title: title }); }); }
  function lineNumbers(k, n, x, y, size, lh, from) { var i, s = []; for (i = 0; i < n; i++) { s.push(String((from || 1) + i)); } k.text(s, x, y, size, { f: "mono", c: "muted/70", al: "r", lh: lh, n: "Line numbers" }); }

  /* ---------- Code, API & DevOps ---------- */

  D("code-syntax-type", {
    w: 960, h: 560, dur: 2.8, enter: 0.22,
    best: "Developer products: real code being written in a real editor.",
    tip: "Code Line is the row that gets typed. Each color is one text layer in a fixed-width font, so edits stay lined up."
  }, function (k, c, w, h) {
    var y0 = 148, s = 20, lh = 1.9, step = s * lh;
    k.g("Window bar", null, function () { k.chrome(0, 0, w, 52, {}); });
    k.g("Tabs", null, function () {
      k.box(150, 10, 210, 42, { f: "solid", r: [10, 10, 0, 0] }); k.icon("code", 176, 32, 18, { c: "primary" }); k.text(c.urlText, 196, 32, 16, { w: 600, mw: 150, n: "Active tab" });
      k.text("config.json", 388, 32, 16, { c: "muted", n: "Other tab" });
    });
    k.g("Gutter", null, function () { k.line(76, 53, 76, h - 44, { s: "line", sw: 1.5, cap: 1 }); lineNumbers(k, 9, 58, y0 - step, s * 0.86, step / (s * 0.86)); });
    k.g("Code", { fade: [0.04, 0.22] }, function () { k.code(["^kimport^t { sdk } ^kfrom^t ^s\"@acme/sdk\"^t;", "", "^kexport async function^t ^fship^t() {", "  ^kconst^t build = ^kawait^t sdk.^fbuild^t();"], 104, y0 - step, s, { lh: lh }); });
    k.g("Current line", { fade: [0.16, 0.24] }, function () { k.box(77, y0 + step * 3 - step / 2, w - 78, step, { f: "primary/12", rr: 0 }); k.box(77, y0 + step * 3 - step / 2, 4, step, { f: "primary", rr: 0 }); });
    k.g("Typed line", null, function () { k.code(["  " + paintCode(c.promptText)], 104, y0 + step * 3, s, { fx: { do: "type", at: [0.22, 0.66], caret: false }, mw: w - 140 }); });
    k.g("Code after", { rise: [0.66, 0.78, 10] }, function () { k.code(["  ^kreturn^t build.url;", "}"], 104, y0 + step * 4, s, { lh: lh }); });
    k.g("Status bar", null, function () { k.box(0, h - 44, w, 44, { f: "raised", r: [0, 0, 0, 0] }); k.icon("branch", 34, h - 22, 18, { c: "muted" }); k.text("main", 52, h - 22, 15.5, { c: "muted", n: "Branch" }); k.text("TypeScript", w - 30, h - 22, 15.5, { c: "muted", al: "r", n: "Language" }); });
    k.layer("Deployed", { shadow: 1 });
    k.g("Deployed", { right: [0.78, 0.94, 60] }, function () { k.box(w - 348, h - 156, 316, 86, { f: "solid", s: "success/60", sw: 2, r: 16 }); k.dot(w - 304, h - 113, 20, { f: "success" }); k.icon("check", w - 304, h - 113, 24, { c: "white", sw: 3 }); k.text("Published to 35 regions", w - 270, h - 124, 18, { w: 700, mw: 224, n: "Title" }); k.text("in 1.8 seconds", w - 270, h - 99, 16, { c: "muted", n: "Detail" }); });
  });

  D("code-git-diff", {
    w: 940, h: 520, dur: 2.3, enter: 0.24,
    best: "Changelogs and code reviews: what changed, at a glance.",
    tip: "Stats like +42 -8 are read from Subtext and colored for you. Added lines are green, removed lines red."
  }, function (k, c, w, h) {
    var st = String(c.subtext).split(/\s+/), L = [[" ", "^kexport function^t ^frender^t(scene) {"], ["-", "  ^kfor^t (^kconst^t layer ^kof^t scene.layers) {"], ["-", "    ^fdraw^t(layer);"], ["-", "  }"], ["+", "  ^kconst^t visible = scene.layers"], ["+", "    .^ffilter^t(onScreen);"], ["+", "  ^fdrawAll^t(visible, { batch: ^ntrue^t });"], [" ", "  ^kreturn^t scene;"], [" ", "}"]], y0 = 116, rh = 42, old = [], neu = [], o = 118, n = 118;
    k.g("File header", null, function () {
      k._corners(0, 0, w, 74, [k.cr, k.cr, 0, 0], { f: "raised" }); k.line(0, 74, w, 74, { s: "line", sw: 1.5, cap: 1 });
      k.icon("file", 44, 37, 24, { c: "muted" }); k.text(c.urlText, 70, 37, 20, { f: "mono", w: 600, mw: w - 400, n: "File" });
      if (st[1]) { k.pill(st[1], w - 36, 37, 16.5, { al: "r", f: "danger/20", c: "danger", n: "Removed" }); }
      k.pill(st[0], w - 36 - (st[1] ? k.width(st[1], 16.5, { w: 600 }) + 40 : 0), 37, 16.5, { al: "r", f: "success/20", c: "success", n: "Added" });
    });
    L.forEach(function (l, i) {
      var y = y0 + i * rh, a = l[0] === "-" ? 0.2 + (i - 1) * 0.045 : 0.44 + (i - 4) * 0.06, col = l[0] === "-" ? "danger" : "success";
      old.push(l[0] === "+" ? "" : String(o++)); neu.push(l[0] === "-" ? "" : String(n++));
      if (l[0] !== " ") { k.g((l[0] === "-" ? "Removed " : "Added ") + (i + 1), { growX: [a, a + 0.18, "l"] }, function () { k.box(0, y - rh / 2, w, rh, { f: col + "/15", rr: 0 }); k.box(0, y - rh / 2, 5, rh, { f: col, rr: 0 }); }); }
    });
    k.g("Numbers", { fade: [0.06, 0.24] }, function () {
      k.text(old, 58, y0, 15.5, { f: "mono", c: "muted/70", al: "r", lh: rh / 15.5, n: "Old lines" }); k.text(neu, 104, y0, 15.5, { f: "mono", c: "muted/70", al: "r", lh: rh / 15.5, n: "New lines" });
    });
    k.g("Unchanged code", { fade: [0.06, 0.24] }, function () { k.code(L.map(function (l) { return l[0] === " " ? l[1] : ""; }), 158, y0, 19, { lh: rh / 19 }); });
    k.g("Removed code", { op: [[0.06, 0], [0.24, 100, E.EVEN], [0.5, 100], [0.66, 55]] }, function () { k.code(L.slice(1, 4).map(function (l) { return l[1]; }), 158, y0 + rh, 19, { lh: rh / 19 }); k.text(["-", "-", "-"], 134, y0 + rh, 19, { f: "mono", c: "danger", lh: rh / 19, n: "Minus signs" }); });
    L.slice(4, 7).forEach(function (l, i) { var a = 0.46 + i * 0.06; k.g("Added code " + (i + 1), { left: [a, a + 0.2, 26] }, function () { k.code([l[1]], 158, y0 + (4 + i) * rh, 19, {}); k.text("+", 134, y0 + (4 + i) * rh, 19, { f: "mono", c: "success", n: "Plus sign" }); }); });
    k.g("Review", { pop: [0.78, 0.94, 60] }, function () { k.pill("Approved", w - 36, h - 38, 17, { al: "r", f: "success", c: "white", icon: "check" }); });
  });

  D("code-cicd-pipeline", {
    w: 1080, h: 330, dur: 2.8, enter: 0.22,
    best: "Release stories: from commit to live without a hitch.",
    tip: "First and last stage names come from the text boxes. The middle two are text layers you can rename in After Effects."
  }, function (k, c, w, h) {
    var S = [[c.headline, "24s", "box"], ["Test", "1m 12s", "check"], ["Security", "38s", "shield"], [c.subtext, "9s", "rocket"]], n = S.length, x0 = 128, dx = (w - 256) / (n - 1), y = 176, t0 = 0.16, st = 0.19;
    k.g("Header", { fade: [0.02, 0.18] }, function () { k.icon("branch", 58, 56, 24, { c: "muted" }); k.text("main", 82, 56, 20, { w: 700, f: "mono", n: "Branch" }); k.text("Speed up the export queue", 154, 56, 18.5, { c: "muted", mw: 460, n: "Commit" }); });
    k.g("Running", { fade: [0.06, 0.16], leave: null }, function () { k.pill("Running", w - 44, 56, 17, { al: "r", f: "primary/20", c: "text", dot: "primary", an: { out: [0.86, 0.9] } }); });
    k.g("Passed", { pop: [0.88, 1, 60] }, function () { k.pill("All passed", w - 44, 56, 17, { al: "r", f: "success", c: "white", icon: "check" }); });
    k.g("Track", null, function () { S.forEach(function (s, i) { if (i < n - 1) { var a = t0 + st * (i + 0.8); k.line(x0 + dx * i + 42, y, x0 + dx * (i + 1) - 42, y, { s: "raised2", sw: 8 }); k.line(x0 + dx * i + 42, y, x0 + dx * (i + 1) - 42, y, { s: "success", sw: 8, an: { draw: [a, a + st * 0.34, E.INOUT] } }); } }); });
    S.forEach(function (s, i) {
      var x = x0 + dx * i, a = t0 + st * i, b = a + st * 0.78;
      k.g("Stage " + s[0], { pop: [0.04 + i * 0.03, 0.2 + i * 0.03, 60] }, function () {
        k.dot(x, y, 40, { f: "raised", s: "edge", sw: 3 });
        k.icon(s[2], x, y, 34, { c: "muted", an: { out: [b - 0.03, b] } });
        k.text(s[0], x, y + 70, 21, { w: 700, al: "c", mw: dx - 24, n: "Name" });
        k.text(s[1], x, y + 99, 16.5, { c: "muted", al: "c", f: "mono", n: "Time" });
      });
      k.g("Spinner " + (i + 1), { op: [[a - 0.01, 0], [a + 0.01, 100, E.EVEN], [b - 0.02, 100], [b, 0]], turn: [0.8, 360] }, function () { k.arc(x, y, 40, 0, 30, { s: "primary", sw: 6 }); }, { pv: [x, y] });
      k.g("Passed " + (i + 1), { pop: [b, Math.min(1, b + 0.1), 30] }, function () { k.dot(x, y, 42, { f: "success" }); k.icon("check", x, y, 44, { c: "white", sw: 3 }); });
    });
  });

  D("code-api-json", {
    w: 900, h: 520, dur: 2.4, enter: 0.24,
    best: "API docs and launches: one request, one clean answer.",
    tip: "Write the request as POST /v1/charges \u00B7 200 OK. The JSON you type is split into rows and colored on its own."
  }, function (k, c, w, h) {
    var parts = split(plain(c.urlText), "GET /v1/status"), rq = parts[0].match(/^(\S+)\s+(.*)$/) || ["", "GET", parts[0]], body = String(c.promptText).replace(/^\s*\{|\}\s*$/g, "").split(/,(?![^\[{]*[\]}])/).map(function (s) { return s.replace(/^\s+|\s+$/g, ""); }).filter(Boolean).slice(0, 5), rows = ["{"], extra = ["id: \"ch_91x2\"", "amount: 4900", "currency: \"usd\""], ms = (String(c.promptText).match(/ms["']?\s*:\s*(\d+)/) || [0, 18])[1], mw = k.width(rq[1], 17, { w: 800 }) + 34;
    while (body.length < 5 && extra.length) { body.splice(body.length > 1 ? 1 : 0, 0, extra.pop()); }
    body.forEach(function (b, i) { var m = b.match(/^["']?([\w$-]+)["']?\s*:\s*(.*)$/); rows.push("  " + (m ? "^f\"" + m[1] + "\"^t: " + paintCode(m[2]) : paintCode(b)) + (i < body.length - 1 ? "," : "")); });
    rows.push("}");
    k.g("Request bar", { drop: [0.02, 0.2, 14] }, function () {
      k.box(34, 32, w - 68, 74, { f: "raised", s: "line", sw: 1.5, r: 14 });
      k.box(48, 47, mw, 44, { f: "success/20", r: 9 }); k.text(rq[1], 48 + mw / 2, 69, 17, { w: 800, c: "success", al: "c", n: "Method" });
      k.text(rq[2], 66 + mw, 69, 20, { f: "mono", mw: w - 330 - mw, n: "Path" });
      k.button("Send", w - 176, 44, 128, 50, { r: 10, sz: 18, an: { press: 0.26 } });
    });
    k.line(34, 128, w - 34, 128, { s: "primary", sw: 4, an: { draw: [0.28, 0.42, E.INOUT], out: [0.44, 0.52] } });
    k.g("Response status", { rise: [0.42, 0.56, 12] }, function () {
      var x = 40; x += k.pill(parts[1] || "200 OK", x, 156, 17, { f: "success/18", c: "success", dot: "success" }) + 18;
      k.text(ms + " ms", x, 156, 17, { c: "muted", fx: { do: "count", at: [0.42, 0.6] }, n: "Time" });
      k.text("application/json", w - 40, 156, 16.5, { c: "muted", al: "r", f: "mono", n: "Type" });
    });
    k.g("Body panel", { fade: [0.4, 0.52] }, function () { k.box(34, 188, w - 68, h - 222, { f: "raised", s: "line", sw: 1.5, r: 14 }); lineNumbers(k, rows.length, 78, 222, 16, (h - 290) / (rows.length - 1) / 16); k.line(94, 189, 94, h - 35, { s: "line", sw: 1.5, cap: 1 }); });
    rows.forEach(function (r, i) { var a = 0.46 + i * 0.05; k.g("JSON row " + (i + 1), { left: [a, a + 0.16, 14] }, function () { k.code([r], 118, 222 + i * (h - 290) / (rows.length - 1), 20.5, { mw: w - 190 }); }); });
  });

  D("code-npm-install", {
    w: 880, h: 400, dur: 2.4, enter: 0.24,
    best: "Showing how fast people get started.",
    tip: "Command is typed first, then the bar fills. Subtext is the closing line, a good place for your real install time."
  }, function (k, c, w, h) {
    terminalBar(k, w, "Terminal");
    k.g("Command", null, function () { k.text("$", 40, 104, 23, { f: "mono", w: 700, c: "success", n: "Prompt" }); k.code([paintCode(c.promptText)], 70, 104, 23, { fx: { do: "type", at: [0.1, 0.36], caret: false }, mw: w - 110 }); });
    k.list([["Resolving packages", "142 found"], ["Downloading", "3.1 MB"], ["Linking", "bin/acme"]], "Step", { at: 0.38, step: 0.1, len: 0.14, d: 12 }, function (s, i, a) {
      var y = 158 + i * 40;
      k.icon("check", 48, y, 20, { c: "success", sw: 3, an: { pop: [a + 0.06, a + 0.18, 0] } });
      k.text(s[0], 70, y, 18.5, { f: "mono", c: "muted", n: "Name" }); k.text(s[1], w - 40, y, 18, { f: "mono", c: "muted", al: "r", n: "Detail" });
    });
    k.g("Progress", { fade: [0.36, 0.44] }, function () { k.progress(40, 288, w - 170, 16, 100, { at: 0.4, len: 0.4, f: "primary" }); k.text("100%", w - 40, 296, 19, { f: "mono", w: 700, al: "r", fx: { do: "count", at: [0.4, 0.8] }, n: "Percent" }); });
    k.g("Done", { left: [0.82, 0.98, 18] }, function () { k.dot(54, h - 48, 14, { f: "success" }); k.icon("check", 54, h - 48, 17, { c: "white", sw: 3.2 }); k.text(plain(c.subtext), 82, h - 48, 21, { f: "mono", w: 700, c: "success", mw: w - 130, n: "Text" }); });
  });

  /* Land on a 64 by 27 grid; each row lists where runs of dots start and how long they are. */
  var LAND = [
    [], [[20, 5], [44, 4]], [[4, 3], [9, 6], [19, 6], [34, 2], [41, 13]], [[2, 15], [19, 5], [30, 4], [36, 26]], [[3, 15], [20, 3], [29, 5], [35, 27]], [[4, 14], [28, 2], [31, 29]], [[8, 11], [28, 2], [31, 24], [57, 1]], [[9, 11], [29, 26]], [[9, 9], [28, 5], [34, 20], [56, 1]], [[9, 8], [28, 2], [32, 2], [35, 3], [39, 14], [55, 2]],
    [[10, 7], [28, 6], [36, 17], [54, 1]], [[11, 3], [16, 1], [27, 10], [38, 13]], [[12, 3], [26, 11], [38, 4], [43, 8]], [[13, 3], [18, 1], [26, 12], [39, 2], [44, 3], [48, 3]], [[15, 2], [26, 13], [44, 2], [49, 2], [53, 1]], [[17, 5], [27, 13], [44, 1], [49, 1], [53, 1]], [[17, 7], [30, 9], [48, 2], [51, 3]], [[16, 9], [31, 7], [49, 3], [53, 2], [57, 2]], [[17, 9], [31, 7], [50, 4], [58, 2]], [[17, 8], [32, 6], [39, 1], [54, 2], [57, 1]],
    [[18, 6], [32, 6], [39, 1], [52, 7]], [[18, 5], [32, 5], [51, 9]], [[18, 4], [33, 3], [51, 9]], [[18, 3], [33, 2], [52, 2], [56, 4]], [[18, 2], [57, 2], [62, 1]], [[18, 2], [61, 1]], [[18, 1]]
  ];
  D("code-edge-map", {
    w: 1240, h: 660, dur: 2.6, enter: 0.22,
    best: "Global reach: edge networks, offices, customers around the world.",
    tip: "Write Headline as 35 Edge Regions \u00B7 12ms. The signals between cities keep travelling for as long as the layer lasts."
  }, function (k, c, w, h) {
    var hd = split(c.headline, "Global network"), gx = (w - 88) / 63, gy = (h - 170) / 26, X = function (n) { return 44 + n * gx; }, Y = function (n) { return 124 + n * gy; }, sp = lim(num(c.driftSpeed, 1), 0.2, 4),
      C = [["San Francisco", 9, 9, "l"], ["New York", 17, 9, "r"], ["S\u00E3o Paulo", 23, 20, "r"], ["London", 28, 7, "l"], ["Lagos", 31, 14, "l"], ["Mumbai", 44, 13, "r"], ["Tokyo", 56, 9, "r"], ["Sydney", 58, 23, "l"]], W = [[0, 1], [1, 3], [3, 5], [5, 6], [6, 7], [3, 4], [1, 2]];
    k.g("Header", { rise: [0.02, 0.22, 14] }, function () {
      k.text(hd[0], 44, 58, 32, { w: 800, mw: 700, fx: { do: "count", at: [0.06, 0.6] }, n: "Title" });
      if (hd[1]) { k.pill(hd[1] + " average", w - 44, 58, 20, { al: "r", f: "success/18", c: "success", icon: "bolt" }); }
    });
    k.g("World map", { fade: [0.06, 0.4] }, function () { LAND.forEach(function (row, y) { row.forEach(function (r) { k.line(X(r[0]), Y(y), X(r[0] + r[1] - 1) + 0.5, Y(y), { s: "text/26", sw: 8.5, dash: [0, gx], cap: 2 }); }); }); });
    k.g("Routes", null, function () {
      W.forEach(function (e, i) {
        var a = C[e[0]], b = C[e[1]], x1 = X(a[1]), y1 = Y(a[2]), x2 = X(b[1]), y2 = Y(b[2]), up = Math.min(120, 30 + Math.abs(x2 - x1) * 0.24), dx = (x2 - x1) * 0.3, p = [[x1, y1, 0, 0, dx, -up], [x2, y2, -dx, -up, 0, 0]];
        k.poly(p, { s: "primary/55", sw: 3, an: { draw: [0.2 + i * 0.05, 0.42 + i * 0.05, E.INOUT] } });
        k.poly(p, { s: "secondary", sw: 5, an: { run: [1.5 / sp, 14, 0.9 + i * 0.21] } });
      });
    });
    C.forEach(function (p, i) {
      var x = X(p[1]), y = Y(p[2]), a = 0.14 + i * 0.05;
      k.g("City " + p[0], { fade: [a, a + 0.12] }, function () {
        k.dot(x, y, 26, { f: "primary/40", an: { cycle: { at: -i * 0.23, s: [[0, 20, E.OUT], [1.5 / sp, 100]], o: [[0, 100, E.EVEN], [1.5 / sp, 0]] } } });
        k.dot(x, y, 8.5, { f: "primary", s: "white", sw: 3 });
        k.text(p[0], x + (p[3] === "r" ? 20 : -20), y + (p[0] === "London" ? -16 : 2), 16.5, { w: 600, al: p[3] === "r" ? null : "r", n: "Name" });
      });
    });
  });

  D("code-webhook-stream", {
    size: function (c) { return [720, 128 + Math.round(lim(num(c.stackCount, 3), 1, 6)) * 96]; }, dur: 2.2, enter: 0.26,
    best: "Realtime events arriving one after another.",
    tip: "Write the first event as invoice.paid \u00B7 200. Stack Count adds more of them, up to six."
  }, function (k, c, w, h) {
    var t = split(c.toastTitle, "invoice.paid"), n = Math.round(lim(num(c.stackCount, 3), 1, 6)), ev = [[t[0], t[1] || "200", "dollar", "success", "now"], ["customer.created", "200", "user", "primary", "1s"], ["subscription.renewed", "200", "refresh", "secondary", "3s"], ["payment.failed", "402", "card", "danger", "8s"], ["report.ready", "200", "chart", "violet", "12s"], ["seat.added", "200", "users", "warning", "20s"]].slice(0, n), rh = 96, y0 = 96, st = 0.6 / n;
    k.g("Header", { fade: [0.02, 0.2] }, function () { k.dot(46, 48, 8, { f: "success", an: { pulse: [25, 100, 0.6] } }); k.text("Live events", 68, 48, 23, { w: 700, n: "Title" }); k.text("POST /hooks", w - 36, 48, 17, { f: "mono", c: "muted", al: "r", n: "Address" }); });
    /* The oldest event arrives first and makes room for the next. */
    ev.forEach(function (e, i) {
      var a = 0.12 + (n - 1 - i) * st, mv = [[a, w * 0.16, -(i) * rh, E.OUT], [a + 0.14, 0, -(i) * rh, E.INOUT]], j;
      for (j = 1; j <= i; j++) { mv.push([a + st * j, 0, -(i - j + 1) * rh, E.OUT]); mv.push([Math.min(1, a + st * j + 0.14), 0, -(i - j) * rh, E.INOUT]); }
      k.g("Event " + e[0], { move: mv, op: [[a, 0], [a + 0.1, 100]] }, function () {
        var y = y0 + i * rh;
        k.box(28, y, w - 56, rh - 14, { f: "raised", s: "line", sw: 1.5, r: 14 });
        k.box(44, y + 16, 50, 50, { f: e[3] + "/20", r: 12 }); k.icon(e[2], 69, y + 41, 26, { c: e[3] });
        k.text(e[0], 112, y + 30, 19.5, { f: "mono", w: 600, mw: 350, n: "Name" });
        k.text("{ \"id\": \"evt_" + (4093 - i) + "\" }", 112, y + 56, 15.5, { f: "mono", c: "muted", n: "Payload" });
        k.text(e[4], w - 128, y + 41, 16, { c: "muted", al: "r", n: "Age" });
        k.pill(e[1], w - 46, y + 41, 16.5, { al: "r", f: (Number(e[1]) >= 400 ? "danger" : "success") + "/18", c: Number(e[1]) >= 400 ? "danger" : "success", n: "Status" });
      });
    });
  });

  D("code-container-scale", {
    w: 920, h: 540, dur: 2.4, enter: 0.24,
    best: "Infrastructure that grows when traffic does.",
    tip: "Tile Gap and Stagger change the rhythm of the pods. The load line and the pod count always move together."
  }, function (k, c, w, h) {
    var n = 12, cols = 4, g = lim(num(c.tileGap, 8), 2, 24) + 4, x0 = 356, y0 = 116, pw = (w - 36 - x0 - g * 3) / 4, ph = (h - 36 - y0 - g * 2) / 3, st = lim(num(c.stagger, 0.06) * 0.8, 0.01, 0.07), i;
    k.g("Header", { fade: [0.02, 0.2] }, function () { k.icon("server", 58, 58, 28, { c: "primary" }); k.text("Production cluster", 86, 58, 24, { w: 700, n: "Title" }); k.pill("Auto-scaling on", w - 36, 58, 17, { al: "r", f: "success/18", c: "success", dot: "success" }); });
    k.g("Load panel", { left: [0.06, 0.26, 20] }, function () {
      k.box(36, y0, 292, h - y0 - 36, { f: "raised", s: "line", sw: 1.5, r: 16 });
      k.text("Requests per second", 60, y0 + 38, 17, { c: "muted", n: "Label" });
      k.text("48,200", 60, y0 + 88, 46, { w: 800, mw: 240, fx: { do: "count", at: [0.2, 0.8], from: 8100, ease: "inout" }, n: "Number" });
      k.lineChart(60, y0 + 136, 244, 118, [12, 14, 13, 22, 38, 60, 78, 92], { at: 0.2, len: 0.6, min: 0, sw: 5 });
      k.text("Pods running", 60, h - 82, 17, { c: "muted", n: "Label 2" });
      k.text("12", 304, h - 82, 30, { w: 800, al: "r", fx: { do: "count", at: [0.3, Math.min(0.92, 0.36 + st * n)], from: 2 }, n: "Pods" });
    });
    k.g("Slots", { fade: [0.08, 0.26] }, function () { k.box(x0, y0, pw, ph, { s: "line", sw: 2, dash: [8, 8], r: 14, rp: [[cols, pw + g, 0], [3, 0, ph + g]] }); });
    for (i = 0; i < n; i++) {
      (function (j) {
        var a = j < 2 ? 0.1 + j * 0.03 : 0.3 + (j - 2) * st, x = x0 + (j % cols) * (pw + g), y = y0 + Math.floor(j / cols) * (ph + g);
        k.g("Pod " + (j + 1), { pop: [a, a + 0.16, 30] }, function () {
          k.box(x, y, pw, ph, { f: j < 2 ? "raised2" : "primary/24", s: j < 2 ? "edge" : "primary", sw: 2, r: 14 });
          k.icon("box", x + pw / 2, y + ph * 0.4, Math.min(pw, ph) * 0.36, { c: j < 2 ? "muted" : "primary" });
          k.dot(x + pw - 18, y + 18, 6, { f: "success" });
          k.text("pod-" + (j + 1), x + pw / 2, y + ph - 24, 15.5, { f: "mono", c: "muted", al: "c", n: "Name" });
        });
      })(i);
    }
  });

  D("code-sdk-snippet", {
    w: 940, h: 118, dur: 1.9, enter: 0.3,
    best: "The one command you want people to remember.",
    tip: "Turn off Show Input Box for a bare line of code over footage. The Copied tag is a separate group."
  }, function (k, c, w, h) {
    var bx = w - 158, box = c.showInputBox !== false;
    if (box) { k.g("Command box", null, function () { k.box(16, 16, w - 32, h - 32, { f: "raised", s: "line", sw: 1.5, r: 14 }); }); }
    k.g("Prompt sign", { fade: [0, 0.2] }, function () { k.text("$", 48, h / 2, 25, { f: "mono", w: 700, c: "success", n: "Text" }); });
    k.g("Command", null, function () { k.code([paintCode(c.promptText)], 80, h / 2, 24, { fx: { do: "type", at: [0.08, 0.46], caret: false }, mw: bx - 100 }); });
    k.g("Copy button", { press: 0.62 }, function () { k.box(bx, 30, 128, h - 60, { f: "raised2", s: "edge", sw: 1.5, r: 11 }); k.box(bx, 30, 128, h - 60, { f: "success", r: 11, an: { fade: [0.66, 0.72] } }); });
    k.g("Copy label", { op: [[0.64, 100], [0.68, 0]] }, function () { k.icon("copy", bx + 30, h / 2, 23, {}); k.text("Copy", bx + 50, h / 2, 19, { w: 700, n: "Text" }); });
    k.g("Copied label", { pop: [0.7, 0.84, 50] }, function () { k.icon("check", bx + 25, h / 2, 23, { c: "white", sw: 3 }); k.text("Copied", bx + 44, h / 2, 18.5, { w: 700, c: "white", n: "Text" }); });
    k.cursor([[0.38, bx - 90, h + 50], [0.6, bx + 76, h / 2 + 12], [0.8, bx + 76, h / 2 + 12], [0.98, bx + 150, h + 40]], { click: 0.62, ring: 40 });
  });

  /* ---------- Collaboration & multiplayer ---------- */

  /* A named pointer that keeps wandering; path is [[seconds, x, y], ...] and returns to its start. */
  function mate(k, name, col, path, on) {
    var x = path[0][1], y = path[0][2], tw = k.width(name, 18, { w: 700 }) + 26, s = 1.9;
    k.g("Pointer " + name, { cycle: { p: path.map(function (p) { return [p[0], [p[1] - x, p[2] - y], E.INOUT]; }), s: null } }, function () {
      k.poly([[0, 0], [0, 15], [4.2, 11.4], [11, 9.8]].map(function (p) { return [x + p[0] * s, y + p[1] * s]; }), { f: col, s: "white", sw: 2, close: 1 });
      k.box(x + 20, y + 28, tw, 36, { f: col, r: 9 });
      k.text(name, x + 20 + tw / 2, y + 46, 18, { w: 700, al: "c", c: on || "white", n: "Name" });
    });
  }

  D("collab-multi-cursors", {
    w: 1100, h: 640, dur: 2.6, enter: 0.22,
    best: "Showing that a whole team works in the same file, live.",
    tip: "Three names, three colors. The pointers loop, so stretch the layer as long as you like."
  }, function (k, c, w, h) {
    k.g("Canvas grid", null, function () { k.grid(40, 98, 34, 18, 31, 31, 3, { f: "text/14" }); });
    k.g("Toolbar", { drop: [0.02, 0.2, 20] }, function () {
      k._corners(0, 0, w, 66, [k.cr, k.cr, 0, 0], { f: "raised" }); k.line(0, 66, w, 66, { s: "line", sw: 1.5, cap: 1 });
      ["grid", "edit", "image", "chat"].forEach(function (ic, i) { if (!i) { k.box(24, 13, 42, 40, { f: "primary", r: 9 }); } k.icon(ic, 45 + i * 52, 33, 21, { c: i ? "muted" : "on" }); });
      k.text("Landing page", w / 2, 33, 19, { w: 700, al: "c", n: "File" });
      [0, 1, 2].forEach(function (i) { k.avatar(w - 190 + i * 34, 33, 20, [0, 4, 3][i], { ring: "raised" }); });
      k.button("Share", w - 100, 13, 78, 40, { sz: 16, r: 9 });
    });
    k.layer("Frames");
    k.g("Hero frame", { pop: [0.08, 0.3, 86] }, function () { k.text("Hero", 92, 106, 15.5, { c: "muted", n: "Label" }); k.box(92, 122, 520, 330, { f: "solid", s: "edge", sw: 2, rr: 10 }); k.photo(112, 142, 480, 176, {}); k.box(112, 340, 300, 26, { f: "text/80", r: 6 }); k.bars(112, 382, [230], 13, 10, { f: "raised2" }); k.box(112, 408, 120, 30, { f: "primary", r: 8 }); });
    k.g("Card frame", { pop: [0.16, 0.38, 86] }, function () { k.text("Card", 664, 106, 15.5, { c: "muted", n: "Label" }); k.box(664, 122, 348, 208, { f: "solid", s: "edge", sw: 2, rr: 10 }); k.avatar(706, 166, 24, 5); k.bars(744, 152, [180, 120], 12, 11, { f: "raised2" }); k.barChart(690, 210, 296, 98, [30, 48, 40, 66, 58, 88], { at: 0.3, step: 0.03, len: 0.2, hi: 5 }); });
    k.g("Button frame", { pop: [0.24, 0.46, 86] }, function () { k.box(664, 372, 348, 188, { f: "solid", s: "edge", sw: 2, rr: 10 }); k.box(700, 412, 276, 60, { f: "primary", r: 14 }); k.text("Get started", 838, 442, 22, { w: 700, c: "on", al: "c", n: "Label" }); k.bars(738, 498, [200], 12, 10, { f: "raised2" }); });
    k.layer("Selections");
    k.g("Selections", { fade: [0.4, 0.55] }, function () {
      [[84, 114, 536, 346, "primary"], [692, 404, 292, 76, "pink"]].forEach(function (b) { k.box(b[0], b[1], b[2], b[3], { s: b[4], sw: 3, rr: 0 }); [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(function (p) { k.box(b[0] + p[0] * b[2] - 6, b[1] + p[1] * b[3] - 6, 12, 12, { f: "white", s: b[4], sw: 3, rr: 0 }); }); });
    });
    k.layer("Pointers", { cursor: 1 });
    mate(k, c.nameA, "primary", [[0, 470, 360], [0.9, 614, 456], [1.9, 380, 250], [3.1, 520, 300], [4.2, 470, 360]], "on");
    mate(k, c.nameB, "pink", [[0, 800, 520], [1.1, 900, 446], [2.2, 984, 470], [3.2, 760, 330], [4.2, 800, 520]]);
    mate(k, c.nameC, "warning", [[0, 700, 240], [0.7, 640, 180], [1.8, 860, 176], [3, 930, 290], [4.2, 700, 240]], "black");
  });

  D("collab-comment-pin", {
    w: 640, h: 300, dur: 2.2, enter: 0.24,
    best: "Feedback right where it belongs, pinned on the design.",
    tip: "Headline is the person, Subtext their comment. Duplicate the layer for a whole review thread."
  }, function (k, c, w, h) {
    k.g("Pin", { drop: null, move: [[0, 0, -120, E.OUT], [0.22, 0, 0]], fade: [0, 0.1] }, function () { k._corners(34, 34, 66, 66, [33, 33, 33, 4], { f: "primary" }); k.avatar(67, 67, 25, 4); });
    k.g("Person", { left: [0.14, 0.34, 18] }, function () { k.text(c.headline, 122, 54, 23, { w: 700, mw: 280, n: "Name" }); k.text("Just now", 122, 82, 16.5, { c: "muted", n: "Time" }); k.icon("more", w - 50, 60, 24, { c: "muted" }); });
    k.g("Comment", null, function () { k.para(c.subtext, 122, 134, w - 164, 24, { max: 2, lh: 1.4, fx: { do: "in", by: "w", at: [0.24, 0.56], dy: 12 }, n: "Text" }); });
    k.g("Reactions", { pop: [0.56, 0.74, 40] }, function () { k.box(122, 196, 78, 38, { f: "danger/18", s: "danger/60", sw: 2, r: "pill" }); k.icon("heart", 146, 215, 20, { c: "danger" }); k.text("3", 176, 215, 17, { w: 700, al: "c", fx: { do: "count", at: [0.62, 0.8], from: 0 }, n: "Count" }); k.box(210, 196, 44, 38, { f: "raised", s: "line", sw: 1.5, r: "pill" }); k.icon("smile", 232, 215, 21, { c: "muted" }); });
    k.g("Reply", { rise: [0.62, 0.84, 14] }, function () { k.text("Reply", 122, h - 36, 17.5, { w: 700, c: "primary", n: "Reply" }); });
    k.g("Resolve", { rise: [0.68, 0.9, 14] }, function () { k.icon("check", w - 128, h - 36, 20, { c: "success", sw: 2.8 }); k.text("Resolve", w - 40, h - 36, 17.5, { w: 600, c: "muted", al: "r", n: "Text" }); });
  });

  D("collab-avatar-stack", {
    w: 620, h: 150, dur: 1.5, enter: 0.34,
    best: "A quick sign that people are here right now.",
    tip: "Member Count is the bubble at the end. Swap any avatar for a photo by masking it to the circle."
  }, function (k, c, w, h) {
    var n = 5, st = lim(num(c.stagger, 0.06) * 1.2, 0.02, 0.12), i;
    for (i = 0; i < n; i++) { (function (j) { k.g("Person " + (j + 1), { pop: [0.08 + j * st, 0.3 + j * st, 0], left: null }, function () { k.avatar(70 + j * 54, h / 2, 38, j, { ring: "solid", rw: 5 }); }); })(i); }
    k.g("More people", { pop: [0.08 + n * st, 0.3 + n * st, 0] }, function () { k.dot(70 + n * 54, h / 2, 38, { f: "solid", s: "solid", sw: 5 }); k.dot(70 + n * 54, h / 2, 38, { f: "raised2" }); k.text(c.memberCount, 70 + n * 54, h / 2, 23, { w: 800, al: "c", mw: 62, n: "Count" }); });
    k.g("Online", { left: [0.56, 0.8, 18] }, function () { k.dot(412, 62, 8, { f: "success", an: { pulse: [35, 100, 0.7] } }); k.text("Working now", 430, 62, 21, { w: 700, n: "Title" }); k.text("in Product launch", 404, 92, 17, { c: "muted", mw: w - 434, n: "Place" }); });
  });

  D("collab-slack-alert", {
    size: function (c) { return [760, 148 + Math.round(lim(num(c.stackCount, 2), 1, 5)) * 126]; }, dur: 2.2, enter: 0.26,
    best: "Your product talking to the team's chat.",
    tip: "Write Title as #releases \u00B7 Shipped v2.4: the first part is the channel, the rest is the first message."
  }, function (k, c, w, h) {
    var t = split(c.toastTitle, "#releases"), n = Math.round(lim(num(c.stackCount, 2), 1, 5)), M = [["Release bot", t[1] || "Shipped a new version", "142 changes, all checks passed", "rocket"], ["Devon Park", "Looks great, sending it to customers", "Reply in thread", null], ["Maya Lin", "Updating the help center now", "Edited", null], ["Release bot", "Error rate is steady at 0.02%", "Live dashboard", "chart"], ["Kenji Ito", "Closing the ticket", "Done", null]].slice(0, n), st = 0.5 / n;
    k.g("Channel", { fade: [0.02, 0.2] }, function () { k._corners(0, 0, w, 76, [k.cr, k.cr, 0, 0], { f: "raised" }); k.line(0, 76, w, 76, { s: "line", sw: 1.5, cap: 1 }); k.text(t[0], 38, 38, 23, { w: 800, mw: 380, n: "Name" }); k.icon("users", w - 88, 38, 21, { c: "muted" }); k.text("48", w - 38, 38, 18, { c: "muted", al: "r", n: "Members" }); });
    M.forEach(function (m, i) {
      var a = 0.16 + i * st, y = 104 + i * 126;
      k.g("Message " + (i + 1), { rise: [a, a + 0.2, 26] }, function () {
        if (m[3]) { k.box(36, y, 60, 60, { f: "primary", r: 15 }); k.icon(m[3], 66, y + 30, 33, { c: "on" }); } else { k.avatar(66, y + 30, 30, i + 1); }
        k.text(m[0], 116, y + 13, 20, { w: 700, n: "Name" });
        if (m[3]) { k.pill("App", 116 + k.width(m[0], 20, { w: 700 }) + 12, y + 13, 12.5, { f: "raised2", c: "muted" }); }
        k.text(m[1], 116, y + 43, 20.5, { mw: w - 156, n: "Text" });
        k.text(m[2], 116, y + 72, 16.5, { c: "muted", mw: w - 156, n: "Detail" });
      });
      if (!i) { k.g("Reactions", { pop: [a + 0.26, Math.min(1, a + 0.44), 30] }, function () { [["heart", "danger", "12"], ["rocket", "primary", "8"], ["thumb", "warning", "5"]].forEach(function (r, j) { var x = w - 278 + j * 82; k.box(x, y - 4, 74, 36, { f: r[1] + "/16", s: r[1] + "/50", sw: 1.5, r: "pill" }); k.icon(r[0], x + 23, y + 14, 18, { c: r[1] }); k.text(r[2], x + 50, y + 14, 16, { w: 700, al: "c", n: "Count" }); }); }); }
    });
  });

  D("collab-kanban-move", {
    w: 1100, h: 580, dur: 2.4, enter: 0.24,
    best: "Progress you can see: a task lands in Done.",
    tip: "Write the ticket as MF-104 \u00B7 Export AE. The moving card is one group, so you can send it to any column."
  }, function (k, c, w, h) {
    var t = split(c.headline, "Task"), cw = (w - 72 - 36) / 3, X = function (i) { return 36 + i * (cw + 18); }, cols = [["To do", "muted", "4"], ["In review", "warning", "3"], [c.subtext, "success", "7"]], tx = X(2) - X(1);
    function ticket(name, x, y, id, title, tag, col, av) {
      k.box(x, y, cw - 28, 118, { f: "solid", s: "edge", sw: 2, r: 13 });
      k.text(id, x + 18, y + 26, 15.5, { f: "mono", c: "muted", mw: 170, n: "Number" });
      k.text(title, x + 18, y + 56, 19.5, { w: 700, mw: cw - 66, n: "Title" });
      k.pill(tag, x + 18, y + 91, 14.5, { f: col + "/20", c: "text", n: "Tag" });
      k.avatar(x + cw - 60, y + 90, 16, av);
    }
    cols.forEach(function (q, i) {
      k.g("Column " + q[0], { rise: [0.02 + i * 0.05, 0.22 + i * 0.05, 26] }, function () { k.box(X(i), 34, cw, h - 68, { f: "raised", s: "line", sw: 1.5, r: 18 }); k.dot(X(i) + 28, 68, 7, { f: q[1] }); k.text(q[0], X(i) + 46, 68, 20, { w: 700, mw: 200, n: "Name" }); if (i !== 1 && i !== 2) { k.text(q[2], X(i) + cw - 26, 68, 18, { c: "muted", al: "r", n: "Count" }); } });
    });
    k.g("Counts", { fade: [0.12, 0.3] }, function () { k.text("2", X(1) + cw - 26, 68, 18, { c: "muted", al: "r", fx: { do: "count", at: [0.7, 0.76], from: 3 }, n: "Review" }); k.text("8", X(2) + cw - 26, 68, 18, { c: "muted", al: "r", fx: { do: "count", at: [0.7, 0.76], from: 7 }, n: "Done" }); });
    k.layer("Tickets");
    [[0, 0, "MF-110", "New onboarding", "Design", "violet", 5], [0, 1, "MF-112", "Import from CSV", "Backend", "secondary", 1], [0, 2, "MF-115", "Dark theme", "Design", "violet", 4]].forEach(function (q, i) { k.g("Ticket " + q[2], { rise: [0.12 + i * 0.04, 0.32 + i * 0.04, 20] }, function () { ticket("", X(0) + 14, 98 + q[1] * 132, q[2], q[3], q[4], q[5], q[6]); }); });
    k.g("Ticket MF-101", { move: [[0.14, 0, 20, E.OUT], [0.36, 0, 0, E.EVEN], [0.52, 0, 0, E.INOUT], [0.66, 0, -132]], fade: [0.14, 0.28] }, function () { ticket("", X(1) + 14, 230, "MF-101", "Faster previews", "Core", "primary", 0); });
    k.g("Ticket MF-098", { move: [[0.16, 0, -112, E.OUT], [0.36, 0, -132, E.EVEN], [0.5, 0, -132, E.INOUT], [0.62, 0, 0]], fade: [0.16, 0.3] }, function () { ticket("", X(2) + 14, 230, "MF-098", "Single sign-on", "Security", "success", 3); });
    k.layer("Moving ticket", { shadow: 1 });
    k.g("Moving ticket", { fade: [0.12, 0.26], move: [[0.42, 0, 0, E.OUT], [0.48, 0, -10, E.INOUT], [0.66, tx, -10, E.OUT], [0.74, tx, 0]], rot: [[0.42, 0, E.OUT], [0.5, -3, E.EVEN], [0.62, -3, E.OUT], [0.74, 0]] }, function () { ticket("", X(1) + 14, 98, t[0], t[1] || "Ready to ship", "Release", "primary", 2); });
    k.g("Done tick", { pop: [0.78, 0.94, 0] }, function () { k.dot(X(2) + cw - 24, 104, 17, { f: "success" }); k.icon("check", X(2) + cw - 24, 104, 21, { c: "white", sw: 3 }); });
    k.cursor([[0.24, X(1) + cw * 0.9, h - 60], [0.42, X(1) + cw * 0.6, 172], [0.48, X(1) + cw * 0.6, 162, E.INOUT], [0.66, X(2) + cw * 0.6, 162], [0.74, X(2) + cw * 0.6, 172], [0.94, X(2) + cw * 0.8, h - 90]], { click: 0.42 });
  });

  D("collab-calendar-book", {
    w: 960, h: 560, dur: 2.4, enter: 0.24,
    best: "Booking a demo in three clicks.",
    tip: "Write the meeting as Product Demo \u00B7 10:30: the time picks the matching slot. Subtext is the length."
  }, function (k, c, w, h) {
    var t = split(c.headline, "Product demo"), tm = t[1] || "10:30", slots = ["9:00", "9:45", "10:30", "11:15", "14:00"], days = ["M", "T", "W", "T", "F", "S", "S"], x0 = 330, dx = 48, y0 = 164, dy = 54, i, pick = slots.indexOf(tm), sx = w - 236, col = [[], [], [], [], [], [], []];
    if (pick < 0) { pick = 2; slots[2] = tm; }
    k.g("Details", { left: [0.02, 0.22, 20] }, function () {
      k.avatar(74, 74, 34, 5); k.text("Priya Shah", 40, 140, 18, { c: "muted", n: "Host" });
      k.para(t[0], 40, 176, 236, 29, { w: 800, max: 2, lh: 1.2, n: "Meeting" });
      [["clock", c.subtext], ["video", "Video call"], ["globe", "Your time zone"]].forEach(function (r, j) { k.icon(r[0], 52, 272 + j * 44, 21, { c: "muted" }); k.text(r[1], 76, 272 + j * 44, 18, { c: "muted", mw: 190, n: "Detail " + (j + 1) }); });
      k.line(298, 36, 298, h - 36, { s: "line", sw: 1.5, cap: 1 });
    });
    k.g("Month", { fade: [0.1, 0.3] }, function () { k.text("June", x0 - 12, 72, 25, { w: 700, n: "Name" }); k.icon("chevl", x0 + 240, 72, 21, { c: "muted" }); k.icon("chevr", x0 + 284, 72, 21, { c: "text" }); days.forEach(function (d, j) { k.text(d, x0 + j * dx, 120, 15.5, { c: "muted", al: "c", w: 700, n: "Day " + (j + 1) }); }); });
    k.g("Picked day", { pop: [0.32, 0.46, 0] }, function () { k.dot(x0 + 3 * dx, y0 + 2 * dy, 24, { f: "primary" }); });
    for (i = 0; i < 35; i++) { col[i % 7].push(i < 30 ? String(i + 1) : ""); }
    k.g("Dates", { fade: [0.12, 0.34] }, function () { col.forEach(function (cc, j) { k.text(cc, x0 + j * dx, y0, 19, { al: "c", w: 600, c: j > 4 ? "muted/60" : "text", lh: dy / 19, n: "Column " + (j + 1) }); }); });
    slots.forEach(function (s, j) {
      var a = 0.42 + j * 0.035, y = 100 + j * 68, on = j === pick;
      k.g("Slot " + s, { right: [a, a + 0.16, 22] }, function () { k.box(sx, y, 200, 56, { f: "raised", s: "primary/60", sw: 2, r: 12 }); if (on) { k.box(sx, y, 200, 56, { f: "primary", r: 12, an: { fade: [0.7, 0.76] } }); } k.text(s, sx + 100, y + 28, 20, { w: 700, al: "c", n: "Time" }); });
    });
    k.g("Slots title", { fade: [0.4, 0.54] }, function () { k.text("Thursday 18", sx, 62, 18, { w: 600, c: "muted", n: "Text" }); });
    k.g("Booked", { rise: [0.82, 0.98, 20] }, function () { k.box(x0 - 12, h - 98, w - x0 - 24, 62, { f: "success/18", s: "success/60", sw: 2, r: 14 }); k.dot(x0 + 22, h - 67, 15, { f: "success" }); k.icon("check", x0 + 22, h - 67, 18, { c: "white", sw: 3 }); k.text("Booked. Invitation sent to everyone.", x0 + 52, h - 67, 19, { w: 600, mw: w - x0 - 110, n: "Text" }); });
    k.cursor([[0.14, x0 + 5 * dx, h - 40], [0.3, x0 + 3 * dx + 6, y0 + 2 * dy + 6], [0.46, x0 + 3 * dx + 6, y0 + 2 * dy + 6], [0.68, sx + 128, 100 + pick * 68 + 34], [0.8, sx + 128, 100 + pick * 68 + 34], [0.96, sx + 60, h - 130]], { click: [0.32, 0.7] });
  });

  D("collab-team-invite", {
    w: 720, h: 520, dur: 2.4, enter: 0.24,
    best: "Showing how simple it is to bring in the team.",
    tip: "Change the button label and the sent message follows it with a tick. Rows are groups, so add or remove people freely."
  }, function (k, c, w, h) {
    var R = [["Maya Lin", "maya@northwind.co", "Admin", 1], ["Devon Park", "devon@northwind.co", "Editor", 4], ["Priya Shah", "priya@northwind.co", "Viewer", 5]], lb = plain(c.buttonLabel);
    k.g("Heading", { fade: [0.02, 0.2] }, function () { k.text(c.headline, 38, 58, 28, { w: 800, mw: w - 130, n: "Title" }); k.icon("x", w - 54, 58, 24, { c: "muted" }); });
    k.g("Field", { rise: [0.06, 0.24, 14] }, function () { k.box(38, 96, w - 76, 64, { f: "raised", s: "primary", sw: 2.5, r: 13 }); k.icon("mail", 72, 128, 23, { c: "muted" }); k.pill("Can edit", w - 52, 128, 16, { al: "r", f: "raised2", c: "muted" }); });
    k.g("Typed address", null, function () { k.text("kenji@northwind.co", 98, 128, 21, { mw: 360, fx: { do: "type", at: [0.18, 0.5] }, n: "Text" }); });
    k.list(R, "Member", { at: 0.14, step: 0.06, len: 0.2, d: 18 }, function (r, i) {
      var y = 212 + i * 70;
      k.avatar(64, y, 25, r[3]); k.text(r[0], 106, y - 12, 19.5, { w: 700, n: "Name" }); k.text(r[1], 106, y + 14, 16, { c: "muted", n: "Address" });
      k.text(r[2], w - 70, y, 17.5, { c: "muted", al: "r", n: "Role" }); k.icon("chevd", w - 50, y, 18, { c: "muted" });
    });
    k.g("Send button", { press: 0.66 }, function () { k.button(lb, 38, h - 100, w - 76, 66, { r: 14, sz: 22, an: { out: [0.72, 0.77] } }); k.box(38, h - 100, w - 76, 66, { f: "success", r: 14, an: { fade: [0.71, 0.77] } }); });
    k.g("Sent", { pop: [0.76, 0.9, 60] }, function () { k.icon("check", w / 2 - 76, h - 67, 28, { c: "white", sw: 3 }); k.text("Invitation sent", w / 2 + 14, h - 67, 22, { w: 700, c: "white", al: "c", n: "Text" }); });
    k.cursor([[0.44, w * 0.8, h + 30], [0.64, w * 0.56, h - 58], [0.8, w * 0.56, h - 58], [0.97, w * 0.74, h + 20]], { click: 0.66, ring: 44 });
  });

  D("collab-live-coedit", {
    w: 960, h: 560, dur: 2.8, enter: 0.22,
    best: "Several people writing the same page at once.",
    tip: "Name flags ride on each line's end. Rewrite the three typed sentences to match your product."
  }, function (k, c, w, h) {
    var P3 = [[c.nameA, "primary", "Launch plan for the spring release", 176, 25, 0.12, 0.5], [c.nameB, "pink", "Demo video is ready for review", 268, 25, 0.28, 0.7], [c.nameC, "warning", "Press list goes out on Tuesday", 360, 25, 0.44, 0.88]];
    k.g("Header", null, function () { k._corners(0, 0, w, 72, [k.cr, k.cr, 0, 0], { f: "raised" }); k.line(0, 72, w, 72, { s: "line", sw: 1.5, cap: 1 }); k.icon("file", 46, 36, 24, { c: "primary" }); k.text("Spring launch", 72, 36, 21, { w: 700, n: "Title" }); [0, 4, 3].forEach(function (a, i) { k.avatar(w - 176 + i * 36, 36, 20, a, { ring: "raised" }); }); k.icon("share", w - 46, 36, 23, { c: "muted" }); });
    k.g("Saved", { op: [[0.1, 0], [0.16, 100, E.EVEN], [0.86, 100], [0.9, 0]] }, function () { k.text("Saving", 244, 36, 16, { c: "muted", n: "Text" }); });
    k.g("Saved 2", { fade: [0.9, 0.98] }, function () { k.icon("check", 252, 36, 17, { c: "success", sw: 3 }); k.text("Saved", 268, 36, 16, { c: "muted", n: "Text" }); });
    k.g("Page title", { fade: [0.04, 0.2] }, function () { k.text("Notes", 60, 122, 17, { c: "muted", w: 700, n: "Text" }); });
    P3.forEach(function (p) {
      var wd = Math.min(w - 260, k.width(p[2], p[4], { w: 500 })), x = 104, fw = k.width(p[0], 15.5, { w: 700 }) + 22;
      k.g(p[0] + " line", null, function () { k.checkbox(60, p[3] - 14, 28, p[1] === "primary" ? 0.8 : null); k.text(p[2], x, p[3], p[4], { mw: w - 260, fx: { do: "type", at: [p[5], p[6]], caret: false }, n: "Text" }); });
      k.g(p[0] + " caret", { move: [[p[5], -wd, 0, E.EVEN], [p[6], 0, 0]], fade: [p[5] - 0.02, p[5] + 0.02] }, function () { k.box(x + wd + 5, p[3] - 19, 3.5, 38, { f: p[1], rr: 0 }); k.box(x + wd + 5, p[3] - 47, fw, 29, { f: p[1], r: [6, 6, 6, 0] }); k.text(p[0], x + wd + 5 + fw / 2, p[3] - 32.5, 15.5, { w: 700, al: "c", c: p[1] === "warning" ? "black" : "white", n: "Name" }); });
    });
    k.g("Outline", { fade: [0.06, 0.26] }, function () { k.bars(104, 416, [w * 0.56, w * 0.44, w * 0.5], 13, 21, { f: "raised2" }); });
  });

  D("collab-approval-stamp", {
    w: 420, h: 420, dur: 1.8, enter: 0.3,
    best: "The satisfying end of a review.",
    tip: "Use Ring for a badge or Linear for a flat bar. Target sets how far it fills before the tick appears."
  }, function (k, c, w, h) {
    var pct = lim(num(c.targetPct, 100), 1, 100), cx = w / 2, cy = 172, i, full = pct >= 99;
    if (c.variant === "linear") {
      k.g("Icon", { pop: [0.02, 0.24, 40] }, function () { k.box(cx - 52, 74, 104, 104, { f: "success/18", r: 28 }); k.icon("shield", cx, 126, 60, { c: "success" }); });
      k.g("Bar", { fade: [0.1, 0.26] }, function () { k.progress(48, 236, w - 96, 22, pct, { f: "success", at: 0.18, len: 0.46 }); k.text(pct + "%", cx, 216, 19, { w: 700, al: "c", c: "muted", fx: { do: "count", at: [0.18, 0.64] }, n: "Percent" }); });
    } else {
      k.g("Ring", null, function () { k.dot(cx, cy, 98, { s: "raised2", sw: 18 }); k.arc(cx, cy, 98, 0, pct, { s: "success", sw: 18, an: { draw: [0.06, 0.52, E.INOUT] } }); });
      k.g("Percent", { op: [[0.04, 0], [0.12, 100, E.EVEN], [0.5, 100], [0.56, full ? 0 : 100]] }, function () { k.text(pct + "%", cx, cy, 46, { w: 800, al: "c", fx: { do: "count", at: [0.06, 0.52], ease: "inout" }, n: "Number" }); });
      if (full) {
        k.g("Tick badge", { pop: [0.52, 0.74, 0] }, function () { k.dot(cx, cy, 74, { f: "success" }); k.poly([[cx - 32, cy + 2], [cx - 9, cy + 26], [cx + 34, cy - 24]], { s: "white", sw: 14, an: { draw: [0.62, 0.78] } }); });
        k.g("Burst", { zoom: null }, function () { for (i = 0; i < 12; i++) { var a = i * Math.PI / 6; k.line(cx + Math.cos(a) * 124, cy + Math.sin(a) * 124, cx + Math.cos(a) * 146, cy + Math.sin(a) * 146, { s: i % 2 ? "success" : "secondary", sw: 7, an: { draw: [0.6, 0.72], erase: [0.72, 0.9] } }); } });
      }
    }
    k.g("Status", { rise: [0.6, 0.84, 18] }, function () { k.title(c.statusLabel, cx, 330, w - 60, 29, { al: "c", w: 700, max: 1 }); k.text("Maya and 2 others", cx, 370, 18, { c: "muted", al: "c", n: "By" }); });
  });
});
