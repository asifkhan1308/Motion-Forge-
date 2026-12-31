/*
 * More app screens and small interactions: dashboards, log in, tables, inboxes,
 * uploads, ratings, codes.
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
  /* "One, Two, Three" -> ["One", "Two", "Three"], at most n, filled up from d. */
  function parts(s, n, d) {
    var a = String(s == null ? "" : s).split(",").map(function (x) { return x.trim(); }).filter(Boolean);
    while (a.length < n && d && d[a.length]) { a.push(d[a.length]); }
    return a.slice(0, n);
  }
  /* The number in "1,283 likes", and a text written like another one with a new number. */
  function amount(s, d) { var m = /-?[\d,]*\.?\d+/.exec(String(s)); return m ? Number(m[0].replace(/,/g, "")) : d; }
  function like(s, v) { var m = /-?[\d,]*\.?\d+/.exec(String(s)); return m ? String(s).replace(m[0], P.comma(v)) : P.comma(v); }
  /* Month grid: one text layer per weekday column, skip = days that are drawn elsewhere. */
  function monthGrid(k, x, y, cw, ch, first, last, skip, size, at) {
    [0, 1, 2, 3, 4, 5, 6].forEach(function (col) {
      var days = [], r, d;
      for (r = 0; r < 6; r++) { d = r * 7 + col - first + 1; days.push(d < 1 || d > last || skip.indexOf(d) >= 0 ? "" : String(d)); }
      while (days.length && !days[days.length - 1]) { days.pop(); }
      for (r = 0; r < days.length && !days[r]; r++) { /* the column's first week */ }
      k.text(days.slice(r), x + col * cw + cw / 2, y + ch / 2 + r * ch, size, { al: "c", lh: ch / size, an: { fade: [at + col * 0.015, at + 0.14 + col * 0.015] }, n: "Column " + (col + 1) });
    });
  }
  function weekdays(k, x, y, cw, an) { k.g("Weekdays", an, function () { ["M", "T", "W", "T", "F", "S", "S"].forEach(function (s, i) { k.text(s, x + i * cw + cw / 2, y, 16, { c: "faint", w: 600, al: "c", n: "Weekday " + (i + 1) }); }); }); }

  /* ---------- App screens ---------- */

  A({
    id: "ui-dashboard-home", name: "Analytics Dashboard", cat: "ui-mockups", tags: ["dashboard", "analytics", "app", "kpi", "charts"], move: "rise", ease: "out", style: "SaaS", pop: true, dur: 3,
    desc: "A full product dashboard: menu, four key numbers that count up, a growing line chart and a ring of traffic sources.",
    controls: [["pageTitle", "Page Title", "Overview"], ["workspaceName", "Workspace", "Acme"], ["periodText", "Period", "Last 30 days"], ["chartTitle", "Chart Title", "Revenue"], ["ringTitle", "Ring Title", "Visitors by source"]]
  }, {
    w: 1280, h: 780, enter: 0.22, csv: "Week 1, 18\nWeek 2, 26\nWeek 3, 23\nWeek 4, 38\nWeek 5, 34\nWeek 6, 52\nWeek 7, 49\nWeek 8, 68\nWeek 9, 84",
    best: "The one shot that says \u201Cthis is our product\u201D when there is no footage yet.",
    tip: "Paste your own numbers in the data box to redraw the line. Rename any menu entry or tile in the precomp."
  }, function (k, c, w, h) {
    var m = 34, x = 220 + m, cw = w - x - m, gap = 18, tw = (cw - gap * 3) / 4, rows = k.data().slice(0, 14), y2 = 272, ph = h - y2 - m, lw = Math.round(cw * 0.63), rx = x + lw + gap, rw = cw - lw - gap, src = [["primary", "Search", 46], ["secondary", "Social", 27], ["s3", "Email", 17], ["s4", "Direct", 10]];
    k.g("Menu", { left: [0.06, 0.26, 26] }, function () { k.sidebar(0, 0, 220, h, { name: c.workspaceName, top: 1, rh: 50, on: 0, items: [["home", "Home"], ["chart", "Reports"], ["users", "Customers"], ["chat", "Messages"], ["cal", "Calendar"], ["gear", "Settings"]] }); });
    k.g("Header", { rise: [0.1, 0.28, 16] }, function () { k.text(c.pageTitle, x, 62, 33, { w: 700, mw: 420, n: "Title" }); k.avatar(w - m - 22, 62, 22, 1); k.pill(c.periodText, w - m - 62, 62, 16, { al: "r", f: "raised", s: "line", c: "muted", icon: "cal", h: 42 }); });
    k.list([["Revenue", "$48,290", "+12%"], ["Orders", "1,284", "+8%"], ["Visitors", "32,410", "+5%"], ["New customers", "312", "+9%"]], "Tile", { at: 0.16, step: 0.04, len: 0.22, d: 20 }, function (t, i, a) { k.stat(x + i * (tw + gap), 122, tw, 132, t[0], t[1], t[2], { at: a, sz: 34, lsz: 17 }); });
    k.g("Chart panel", { rise: [0.26, 0.46, 22] }, function () {
      k.box(x, y2, lw, ph, { f: "raised", s: "line", sw: 1.5, r: 14 }); k.text(c.chartTitle, x + 26, y2 + 38, 20, { w: 700, mw: lw - 60, n: "Title" });
      k.rules(x + 26, y2 + 84, lw - 52, ph - 150, 4);
      [0, Math.floor((rows.length - 1) / 2), rows.length - 1].forEach(function (r, i) { if (rows[r] && (i === 0 || r > 0)) { k.text(rows[r].label, x + 26 + i * (lw - 52) / 2, y2 + ph - 32, 15.5, { c: "muted", al: i === 0 ? "l" : (i === 1 ? "c" : "r"), n: "Label " + (i + 1) }); } });
    });
    k.g("Line", { fade: [0.36, 0.42] }, function () { k.lineChart(x + 26, y2 + 84, lw - 52, ph - 150, rows.map(function (r) { return r.value; }), { at: 0.38, len: 0.44, sw: 4.5, min: 0, area: 1, end: 1 }); });
    k.g("Ring panel", { rise: [0.32, 0.52, 22] }, function () { k.box(rx, y2, rw, ph, { f: "raised", s: "line", sw: 1.5, r: 14 }); k.text(c.ringTitle, rx + 24, y2 + 38, 20, { w: 700, mw: rw - 48, n: "Title" }); });
    k.g("Ring", { fade: [0.4, 0.48] }, function () { k.donut(rx + rw / 2, y2 + 172, 82, 26, src.map(function (s) { return [s[2], s[0]]; }), { at: 0.44, len: 0.36 }); k.text("32.4K", rx + rw / 2, y2 + 172, 31, { w: 700, al: "c", n: "Visits" }); });
    k.g("Ring legend", { rise: [0.5, 0.68, 14] }, function () { k.legend(rx + 28, y2 + 312, src.map(function (s) { return [s[0], s[1], s[2] + "%"]; }), { dy: 37, sz: 17, vx: rw - 56 }); });
  });

  A({
    id: "ui-login-form", name: "Login Form", cat: "ui-mockups", tags: ["login", "sign in", "password", "form", "welcome"], move: "pop", ease: "out", style: "SaaS", pop: true, dur: 3.2,
    desc: "Email and password type themselves in, the button is pressed, a spinner turns and the greeting appears.",
    controls: [["headline", "Headline", "Welcome back"], ["productName", "Product", "Acme"], ["emailText", "Email", "maya@acme.com"], ["buttonLabel", "Button", "Log in"], ["doneText", "Greeting", "Hello, Maya"]]
  }, {
    w: 560, h: 700, enter: 0.18,
    best: "The first step of any product walkthrough.",
    tip: "Greeting is what the button says once the login worked. Cut to your dashboard shot right after it."
  }, function (k, c, w, h) {
    var m = 48, cx = w / 2, fw = w - m * 2, at = 0.68, by = 506;
    k.g("Logo", { pop: [0.04, 0.2, 40] }, function () { k.box(cx - 32, 44, 64, 64, { f: "primary", r: 18 }); k.icon("spark", cx, 76, 36, { c: "on" }); });
    k.g("Headline", { rise: [0.07, 0.23, 16] }, function () { k.text(c.headline, cx, 154, 34, { w: 700, al: "c", mw: fw, n: "Text" }); k.text("Log in to " + c.productName, cx, 194, 18.5, { c: "muted", al: "c", mw: fw, n: "Line" }); });
    k.g("Email", { rise: [0.1, 0.26, 16] }, function () { k.field(m, 264, fw, 62, "Email", c.emailText, { icon: "mail", sz: 20, fx: { do: "type", at: [0.2, 0.42] } }); });
    k.g("Password", { rise: [0.13, 0.29, 16] }, function () { k.field(m, 368, fw, 62, "Password", "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022", { icon: "lock", sz: 22, fx: { do: "type", at: [0.44, 0.58] } }); k.icon("eye", w - m - 32, 399, 24, { c: "faint" }); });
    k.g("Options", { rise: [0.16, 0.32, 16] }, function () { k.checkbox(m, 454, 24, 0.6); k.text("Keep me logged in", m + 36, 466, 17, { c: "muted", n: "Label" }); k.text("Forgot it?", w - m, 466, 17, { c: "primary", w: 600, al: "r", n: "Link" }); });
    k.g("Button", { rise: [0.19, 0.35, 16], press: at }, function () { k.box(m, by, fw, 66, { f: "primary", r: 14 }); });
    k.g("Button label", { fade: [0.24, 0.34], out: [at + 0.04, at + 0.07] }, function () { k.text(c.buttonLabel, cx, by + 33, 21, { w: 700, al: "c", c: "on", mw: fw - 40, n: "Text" }); });
    k.g("Spinner", { fade: [at + 0.05, at + 0.08], out: [at + 0.18, at + 0.21], turn: [0.7] }, function () { k.arc(cx, by + 33, 15, 0, 72, { s: "on", sw: 4.5 }); }, { pv: [cx, by + 33] });
    k.g("Done fill", { fade: [at + 0.19, at + 0.23] }, function () { k.box(m, by, fw, 66, { f: "success", r: 14 }); });
    k.layer("Greeting");
    k.g("Greeting", { pop: [at + 0.2, at + 0.31, 70] }, function () { var tw = Math.min(fw - 90, k.width(c.doneText, 21, { w: 700 })); k.icon("check", cx - tw / 2 - 8, by + 33, 25, { c: "white", sw: 3 }); k.text(c.doneText, cx + 16, by + 33, 21, { w: 700, al: "c", c: "white", mw: fw - 90, n: "Text" }); });
    k.g("Single sign-on", { rise: [0.22, 0.38, 16] }, function () { k.line(m, 606, w - m, 606, { cap: 1 }); k.icon("key", cx - 104, 650, 22, { c: "muted" }); k.text("Use single sign-on", cx + 14, 650, 18, { w: 600, al: "c", n: "Label" }); });
    k.cursor([[0.5, w + 30, h * 0.8], [at - 0.02, cx + 70, by + 44], [at + 0.12, cx + 70, by + 44], [at + 0.28, w + 40, by + 120]], { click: at, style: "pointer" });
  });

  A({
    id: "ui-signup-steps", name: "Sign-up in Three Steps", cat: "ui-mockups", tags: ["signup", "wizard", "steps", "onboarding", "stepper"], move: "rise", ease: "out", style: "SaaS", dur: 3.6,
    desc: "A three-step form: details type in, a plan is picked, a tick confirms. The steps slide past and the line on top fills up.",
    controls: [["stepOne", "Step 1", "Your account"], ["stepTwo", "Step 2", "Pick a plan"], ["stepThree", "Step 3", "All set"], ["personName", "Name", "Maya Lin"], ["emailText", "Email", "maya@acme.com"], ["doneText", "Last Message", "You are in"]]
  }, {
    w: 940, h: 600, enter: 0.14,
    best: "Showing that signing up takes a minute, not a day.",
    tip: "Rename the three steps to describe any process: order, book, apply. The middle tiles are Free, Pro and Team in the precomp."
  }, function (k, c, w, h) {
    var m = 56, xs = [170, w / 2, w - 170], t1 = 0.4, t2 = 0.72, sl = 0.1, y0 = 196, bh = h - 118, bw = 190, bx = w - m - bw;
    k.g("Track", { fade: [0.04, 0.16] }, function () { k.line(xs[0], 76, xs[2], 76, { s: "raised2", sw: 6 }); });
    k.g("Filled track", null, function () { k.line(xs[0], 76, xs[1], 76, { s: "primary", sw: 6, an: { draw: [t1, t1 + sl, E.INOUT] } }); k.line(xs[1], 76, xs[2], 76, { s: "primary", sw: 6, an: { draw: [t2, t2 + sl, E.INOUT] } }); });
    [c.stepOne, c.stepTwo, c.stepThree].forEach(function (s, i) {
      var a = [0.12, t1 + sl * 0.8, t2 + sl * 0.8][i], b = [t1, t2, t2 + 0.16][i];
      k.g("Step " + (i + 1), { rise: [0.04 + i * 0.03, 0.18 + i * 0.03, 16] }, function () { k.dot(xs[i], 76, 25, { f: "solid" }); k.dot(xs[i], 76, 25, { f: "raised2" }); k.text(String(i + 1), xs[i], 76, 20, { w: 700, al: "c", c: "muted", an: i ? { op: [[0.05, 0, E.EVEN], [0.1, 100, E.EVEN], [a, 100, E.EVEN], [a + 0.03, 0]] } : { op: [[0.05, 0, E.EVEN], [0.1, 100, E.EVEN], [0.12, 100, E.EVEN], [0.15, 0]] }, n: "Number" }); k.text(s, xs[i], 126, 18.5, { w: 600, al: "c", mw: 240, n: "Label" }); });
      k.g("Step " + (i + 1) + " reached", { pop: [a, a + 0.09, 40] }, function () { k.dot(xs[i], 76, 25, { f: "primary" }); });
      k.g("Step " + (i + 1) + " number", { op: [[a + 0.01, 0, E.EVEN], [a + 0.04, 100, E.EVEN], [b, 100, E.EVEN], [b + 0.03, 0]] }, function () { k.text(String(i + 1), xs[i], 76, 20, { w: 700, al: "c", c: "on", n: "Text" }); });
      k.g("Step " + (i + 1) + " tick", null, function () { k.poly([[xs[i] - 10, 77], [xs[i] - 3, 84], [xs[i] + 11, 69]], { s: "on", sw: 4.5, an: { draw: [b, b + 0.08] } }); });
    });
    k.layer("Pages", { clip: [[0, 0, y0 - 20, w, 270]] });
    k.g("Account page", { rise: [0.08, 0.22, 18], move: [[t1, 0, 0, E.INOUT], [t1 + sl, -w, 0]] }, function () { k.field(m, y0 + 40, w - m * 2, 64, "Full name", c.personName, { icon: "user", sz: 21, fx: { do: "type", at: [0.14, 0.24] } }); k.field(m, y0 + 152, w - m * 2, 64, "Email", c.emailText, { icon: "mail", sz: 21, fx: { do: "type", at: [0.24, 0.36] } }); });
    k.g("Plan page", { move: [[t1, w, 0, E.INOUT], [t1 + sl, 0, 0, E.EVEN], [t2, 0, 0, E.INOUT], [t2 + sl, -w, 0]] }, function () {
      var tw = (w - m * 2 - 44) / 3;
      [["Free", "$0", "For trying it out"], ["Pro", "$12", "For small teams"], ["Team", "$29", "For companies"]].forEach(function (p, i) {
        var x = m + i * (tw + 22);
        k.box(x, y0 + 12, tw, 214, { f: "raised", s: "line", sw: 1.5, r: 18 });
        if (i === 1) { k.box(x, y0 + 12, tw, 214, { f: "primary/16", s: "primary", sw: 3, r: 18, an: { fade: [t1 + 0.14, t1 + 0.18] } }); k.dot(x + tw - 34, y0 + 46, 15, { f: "primary", an: { pop: [t1 + 0.14, t1 + 0.23, 20] } }); k.poly([[x + tw - 40, y0 + 47], [x + tw - 36, y0 + 51], [x + tw - 27, y0 + 41]], { s: "on", sw: 3.2, an: { draw: [t1 + 0.17, t1 + 0.24] } }); }
        k.text(p[0], x + 28, y0 + 48, 22, { w: 700, n: p[0] }); k.text(p[1], x + 28, y0 + 118, 48, { w: 800, n: "Price " + (i + 1) }); k.text(p[2], x + 28, y0 + 182, 17, { c: "muted", mw: tw - 50, n: "Note " + (i + 1) });
      });
    });
    k.g("Done page", { move: [[t2, w, 0, E.INOUT], [t2 + sl, 0, 0]] }, function () { k.dot(w / 2, y0 + 84, 58, { f: "success/18" }); k.dot(w / 2, y0 + 84, 42, { f: "success" }); k.poly([[w / 2 - 17, y0 + 85], [w / 2 - 5, y0 + 97], [w / 2 + 19, y0 + 71]], { s: "white", sw: 7.5, an: { draw: [t2 + 0.1, t2 + 0.2] } }); k.text(c.doneText, w / 2, y0 + 190, 36, { w: 700, al: "c", mw: w - 200, n: "Text" }); });
    k.layer("Footer");
    k.g("Hint", { fade: [0.12, 0.24], out: [t2 + 0.02, t2 + 0.08] }, function () { k.icon("lock", m + 11, bh + 34, 20, { c: "faint" }); k.text("Takes about a minute", m + 34, bh + 34, 17.5, { c: "faint", n: "Text" }); });
    k.g("Button", { rise: [0.12, 0.26, 16], out: [t2 + 0.04, t2 + 0.1], scale: [[t1 - 0.05, 100, E.INOUT], [t1 - 0.02, 94, E.OUT], [t1 + 0.03, 100, E.EVEN], [t2 - 0.05, 100, E.INOUT], [t2 - 0.02, 94, E.OUT], [t2 + 0.03, 100]] }, function () { k.button("Continue", bx, bh, bw, 66, { f: "primary", c: "on", sz: 21, r: 14 }); });
    k.cursor([[0.2, w + 30, h - 30], [t1 - 0.06, bx + 110, bh + 40], [t1 + 0.04, bx + 110, bh + 40], [t1 + 0.13, w / 2 + 40, y0 + 130], [t1 + 0.18, w / 2 + 40, y0 + 130], [t2 - 0.06, bx + 110, bh + 40], [t2 + 0.06, bx + 110, bh + 40], [t2 + 0.2, w + 40, h + 10]], { click: [t1 - 0.03, t1 + 0.14, t2 - 0.03], style: "pointer" });
  });

  A({
    id: "ui-onboarding-checklist", name: "Getting Started Checklist", cat: "ui-mockups", tags: ["onboarding", "checklist", "progress", "tasks", "getting started"], move: "rise", ease: "out", style: "SaaS", pop: true, dur: 2.8,
    desc: "Tasks are ticked off one by one while the bar on top fills up; the next open task waits with a button.",
    controls: [["cardTitle", "Title", "Get started with Acme"], ["itemsList", "Tasks", "Create your workspace, Invite your team, Import your data, Connect your calendar, Publish the first page"], ["doneCount", "Tasks Done", 3, 0, 5, 1], ["buttonLabel", "Button", "Start"]]
  }, {
    w: 680, h: 690, enter: 0.2,
    best: "Onboarding, setup guides and \u201Chow it works\u201D sections.",
    tip: "List up to five tasks, separated by commas. Tasks Done decides how many are ticked; set it to 5 for a finished list."
  }, function (k, c, w, h) {
    var m = 44, items = parts(c.itemsList, 5, []), n = Math.max(1, items.length), done = Math.round(lim(num(c.doneCount, 3), 0, n)), rh = Math.min(96, (h - 196 - m) / n), from = 0.3, len = 0.42, step = len / Math.max(1, done);
    k.g("Header", { rise: [0.04, 0.2, 16] }, function () { k.text(c.cardTitle, m, 68, 32, { w: 700, mw: w - m * 2, n: "Title" }); k.text(done + " of " + n + " done", m, 112, 18.5, { c: "muted", fx: { do: "count", at: [from - step / 2, from + step * (done - 0.5)], ease: "even" }, n: "Count" }); });
    k.g("Bar", { fade: [0.1, 0.24] }, function () { k.box(m, 142, w - m * 2, 14, { f: "raised2", r: "pill" }); if (done) { k.box(m, 142, (w - m * 2) * done / n, 14, { f: "success", r: "pill", an: { growX: [from, from + len, "l"] } }); } });
    k.list(items, "Task", { at: 0.1, step: 0.035, len: 0.2, d: 20 }, function (s, i) {
      var y = 196 + i * rh, ok = i < done, next = i === done, at = from + i * step, bh = rh - 14, cy = y + bh / 2, tw = Math.min(w - m * 2 - 130, k.width(s, 20, { w: 600 }));
      k.box(m, y, w - m * 2, bh, { f: next ? "primary/14" : "raised", s: next ? "primary/70" : "line", sw: next ? 2.5 : 1.5, r: 14 });
      k.dot(m + 38, cy, 15, { s: next ? "primary" : "muted/70", sw: 2.5 });
      if (ok) { k.dot(m + 38, cy, 16, { f: "success", an: { pop: [at, at + 0.1, 20] } }); k.poly([[m + 31, cy + 1], [m + 36, cy + 6], [m + 46, cy - 6]], { s: "white", sw: 3.4, an: { draw: [at + 0.03, at + 0.12] } }); }
      k.text(s, m + 72, cy, 20, { w: 600, mw: w - m * 2 - (next ? 220 : 110), c: ok ? "muted" : "text", n: "Text" });
      if (ok) { k.line(m + 70, cy + 1, m + 74 + tw, cy + 1, { s: "muted", sw: 2, an: { draw: [at + 0.04, at + 0.14] } }); }
      if (next) { k.button(c.buttonLabel, w - m - 130, cy - 24, 112, 48, { f: "primary", c: "on", sz: 18, r: 12 }); }
    });
    if (done === n) { k.g("All done", { pop: [0.8, 0.94, 60] }, function () { k.pill("All done", w - m, 112, 17, { al: "r", f: "success/18", c: "success", icon: "check" }); }); }
  });

  A({
    id: "ui-data-table", name: "Table That Sorts Itself", cat: "ui-mockups", tags: ["table", "crm", "sort", "customers", "list"], move: "rise", ease: "out", style: "SaaS", dur: 3,
    desc: "A customer table fills in row by row; the pointer clicks a column and the rows glide into the right order.",
    controls: [["tableTitle", "Title", "Customers"], ["valueTitle", "Column", "Revenue"], ["currency", "Currency", "$"], ["topLabel", "Top Label", "Best customer"]]
  }, {
    w: 1160, h: 680, enter: 0.18, csv: "Northwind, 4200\nBluebird, 8900\nHarbor & Co, 2600\nLumen Labs, 12400\nPaper Kite, 6100\nOak Street, 3500",
    best: "CRMs, admin tools and anything where people look for the biggest number.",
    tip: "Paste up to six rows as \u201Cname, number\u201D. The template works out the new order and moves every row there."
  }, function (k, c, w, h) {
    var m = 40, rows = k.data().slice(0, 6), n = Math.max(1, rows.length), order = rows.map(function (r, i) { return i; }).sort(function (a, b) { return rows[b].value - rows[a].value || a - b; }), y0 = 190, rh = Math.min(76, (h - y0 - 26) / n), click = 0.5, plans = ["Pro", "Team", "Free", "Team", "Pro", "Free"], cols = [m + 24, 470, 680, w - m - 24];
    k.g("Header", { rise: [0.03, 0.18, 16] }, function () { k.text(c.tableTitle, m, 64, 32, { w: 700, mw: 420, n: "Title" }); k.pill(n + " rows", m + Math.min(420, k.width(c.tableTitle, 32, { w: 700 })) + 20, 64, 16, { f: "raised2", c: "muted" }); k.box(w - m - 280, 38, 280, 52, { f: "raised", s: "line", sw: 1.5, r: 12 }); k.icon("search", w - m - 252, 64, 21, { c: "muted" }); k.text("Search", w - m - 230, 64, 17.5, { c: "faint", n: "Search" }); });
    k.g("Column titles", { fade: [0.07, 0.2] }, function () { k.box(m, 126, w - m * 2, 48, { f: "raised", r: 10 }); k.text("Name", cols[0], 150, 16.5, { c: "muted", n: "Name" }); k.text("Plan", cols[1], 150, 16.5, { c: "muted", n: "Plan" }); k.text("Status", cols[2], 150, 16.5, { c: "muted", n: "Status" }); k.text(c.valueTitle, cols[3] - 28, 150, 16.5, { c: "muted", al: "r", mw: 220, n: "Value" }); });
    k.g("Sort arrow", { fade: [0.07, 0.2], rot: [[click, 0, E.OUT], [click + 0.1, 180]] }, function () { k.icon("chevu", cols[3] - 9, 150, 20, { c: "primary", sw: 2.6 }); });
    k.g("Column highlight", { fade: [click - 0.05, click - 0.01] }, function () { k.box(cols[3] - Math.min(220, k.width(c.valueTitle, 16.5)) - 44, 130, Math.min(220, k.width(c.valueTitle, 16.5)) + 60, 40, { s: "primary", sw: 2.5, r: 9 }); });
    rows.forEach(function (r, i) {
      var y = y0 + i * rh, to = order.indexOf(i), a = 0.1 + i * 0.035, s = click + 0.05 + to * 0.02, cy = y + rh / 2;
      k.layer("Row " + (i + 1));
      k.g("Row " + (i + 1), { rise: [a, a + 0.16, 20], move: [[s, 0, 0, E.INOUT], [s + 0.18, 0, (to - i) * rh]] }, function () {
        k.box(m, y + 3, w - m * 2, rh - 6, { f: "solid", r: 12 }); k.box(m, y + 3, w - m * 2, rh - 6, { f: "raised", s: "line", sw: 1.5, r: 12 });
        k.avatar(cols[0] + 18, cy, 19, i, { txt: String(r.label).charAt(0).toUpperCase() });
        k.text(r.label, cols[0] + 52, cy, 19.5, { w: 600, mw: 340, n: "Name" }); k.pill(plans[i], cols[1], cy, 15.5, { f: plans[i] === "Free" ? "raised2" : "primary/18", c: plans[i] === "Free" ? "muted" : "text", n: "Plan" });
        k.dot(cols[2] + 6, cy, 5.5, { f: i === 2 ? "warning" : "success" }); k.text(i === 2 ? "Trial" : "Active", cols[2] + 22, cy, 17.5, { c: "muted", n: "Status" });
        k.text(c.currency + P.comma(r.value), cols[3], cy, 21, { w: 700, al: "r", n: "Value" });
      });
    });
    k.layer("Badge");
    k.g("Top badge", { pop: [0.84, 0.96, 50] }, function () { k.pill(c.topLabel, cols[2] + 100, y0 + rh / 2, 15.5, { f: "success/18", c: "success", icon: "star" }); });
    k.cursor([[0.24, w * 0.6, h + 50], [click - 0.02, cols[3] - 40, 160], [click + 0.14, cols[3] - 40, 160], [click + 0.32, w + 40, 120]], { click: click, style: "pointer" });
  });

  A({
    id: "ui-inbox-split", name: "Inbox with Reply", cat: "ui-mockups", tags: ["email", "inbox", "mail", "reply", "message"], move: "rise", ease: "out", style: "SaaS", dur: 3.4,
    desc: "A mail list on the left; the second message is opened, its text appears on the right and a reply is typed and sent.",
    controls: [["senderName", "From", "Priya Shah"], ["subjectText", "Subject", "The launch checklist is ready"], ["bodyText", "Message", "Everything is signed off. The last open point is the date: does Friday still work for you?"], ["replyText", "Reply", "Friday is perfect. Great work, everyone!"]]
  }, {
    w: 1200, h: 700, enter: 0.18,
    best: "Mail tools, help desks and anything with a list and a detail view.",
    tip: "Subject shows twice, in the list and on top of the message. The other messages are ordinary text layers."
  }, function (k, c, w, h) {
    var lw = 410, x = lw + 44, rw = w - x - 44, rh = 112, y0 = 104, open = 0.3, send = 0.82, mails = [["Devon Park", "Notes from Tuesday", "9:12"], [c.senderName, c.subjectText, "8:47"], ["Kenji Ito", "New photos for the site", "8:20"], ["Acme Billing", "Your invoice for June", "Mon"], ["Maya Lin", "Lunch on Thursday?", "Mon"]], body;
    k.g("List side", null, function () { k._corners(0, 0, lw, h, [k.cr, 0, 0, k.cr], { f: "raised" }); k.line(lw, 0, lw, h, { cap: 1, sw: 1.5 }); });
    k.g("List title", { rise: [0.03, 0.18, 14] }, function () { k.text("Inbox", 32, 54, 30, { w: 700, n: "Title" }); k.pill("2 new", lw - 28, 54, 15.5, { al: "r", f: "primary/20", c: "text", dot: "primary" }); });
    k.g("Selected", { fade: [0.08, 0.2], move: [[open, 0, 0, E.OUT], [open + 0.1, 0, rh]] }, function () { k.box(12, y0 + 4, lw - 24, rh - 8, { f: "primary/18", r: 14 }); });
    k.list(mails, "Mail", { at: 0.06, step: 0.03, len: 0.18, in: "left", d: 24 }, function (r, i) {
      var y = y0 + i * rh;
      k.avatar(50, y + 42, 22, i); k.text(r[0], 88, y + 34, 18.5, { w: 700, mw: 210, n: "Sender" }); k.text(r[2], lw - 32, y + 34, 15, { c: "faint", al: "r", n: "Time" });
      k.text(r[1], 88, y + 64, 16.5, { c: "muted", mw: lw - 130, n: "Subject" });
      if (i < 4) { k.line(88, y + rh, lw - 28, y + rh, { cap: 1, sw: 1.5 }); }
      if (i === 1) { k.dot(lw - 38, y + 64, 5.5, { f: "primary", an: { out: [open + 0.04, open + 0.08] } }); }
    });
    k.layer("First message");
    k.g("First message", { fade: [0.1, 0.24], out: [open + 0.03, open + 0.08] }, function () { k.text(mails[0][1], x, 78, 33, { w: 700, mw: rw, n: "Subject" }); k.bars(x, 190, [rw, rw * 0.92, rw * 0.96, rw * 0.6], 16, 20, {}); });
    k.layer("Message");
    k.g("Subject", { rise: [open + 0.07, open + 0.21, 18] }, function () { k.title(c.subjectText, x, 78, rw, 33, { w: 700, max: 1 }); });
    k.g("Sender", { rise: [open + 0.1, open + 0.24, 18] }, function () { k.avatar(x + 24, 150, 24, 1); k.text(c.senderName, x + 62, 140, 19, { w: 600, mw: 320, n: "Name" }); k.text("to me", x + 62, 165, 15.5, { c: "faint", n: "To" }); k.icon("star", x + rw - 14, 150, 22, { c: "faint" }); });
    k.g("Text", { rise: [open + 0.13, open + 0.27, 18] }, function () { body = k.para(c.bodyText, x, 230, rw, 21, { max: 4, lh: 1.5, n: "Text" }); });
    k.g("File", { rise: [open + 0.16, open + 0.3, 18] }, function () { var y = 230 + body * 32 + 14; k.box(x, y, 290, 66, { f: "raised", s: "line", sw: 1.5, r: 12 }); k.icon("file", x + 34, y + 33, 28, { c: "primary" }); k.text("Checklist.pdf", x + 64, y + 24, 17, { w: 600, n: "File name" }); k.text("1.2 MB", x + 64, y + 47, 15, { c: "muted", n: "Size" }); });
    k.g("Reply box", { rise: [open + 0.2, open + 0.34, 20], out: [send + 0.05, send + 0.09] }, function () { k.box(x, h - 188, rw, 144, { f: "raised", s: "primary/70", sw: 2, r: 16 }); k.icon("plus", x + 32, h - 76, 22, { c: "muted" }); });
    k.g("Reply text", { fade: [open + 0.24, open + 0.28], out: [send + 0.05, send + 0.09] }, function () { k.text(c.replyText, x + 26, h - 148, 20, { mw: rw - 52, fx: { do: "type", at: [open + 0.28, send - 0.05] }, n: "Text" }); });
    k.g("Send button", { rise: [open + 0.2, open + 0.34, 20], press: send, out: [send + 0.05, send + 0.09] }, function () { k.button("Send", x + rw - 134, h - 104, 116, 46, { f: "primary", c: "on", sz: 17.5, r: 11 }); });
    k.g("Sent", { rise: [send + 0.08, Math.min(1, send + 0.17), 24] }, function () { k.box(x, h - 128, rw, 84, { f: "success/14", s: "success/45", sw: 1.5, r: 16 }); k.dot(x + 44, h - 86, 21, { f: "success" }); k.icon("check", x + 44, h - 86, 23, { c: "white", sw: 3 }); k.text("Reply sent", x + 82, h - 86, 21, { w: 700, n: "Text" }); });
    k.cursor([[0.1, lw + 120, h + 40], [open - 0.02, 240, y0 + rh + 66], [open + 0.1, 240, y0 + rh + 66], [send - 0.02, x + rw - 60, h - 72], [send + 0.05, x + rw - 60, h - 72], [0.99, w + 40, h - 160]], { click: [open, send], style: "pointer" });
  });

  A({
    id: "ui-file-manager", name: "Drag a File into a Folder", cat: "ui-mockups", tags: ["files", "folders", "drag", "storage", "documents"], move: "rise", ease: "out", style: "SaaS", dur: 3,
    desc: "Folders on top, files below. The pointer picks up a file and drops it into a folder, which opens up and counts one more.",
    controls: [["pageTitle", "Title", "Files"], ["foldersList", "Folders", "Brand, Contracts, Videos, Invoices"], ["fileName", "File", "Launch film.mp4"], ["fileSize", "Size", "248 MB"], ["targetFolder", "Drop into Folder", 3, 1, 4, 1]]
  }, {
    w: 1120, h: 712, enter: 0.18,
    best: "Storage, project tools and asset libraries.",
    tip: "Drop into Folder picks the target, counted from the left; the path of the pointer follows by itself."
  }, function (k, c, w, h) {
    var m = 44, f = parts(c.foldersList, 4, ["Brand", "Contracts", "Videos", "Invoices"]), gap = 20, tw = (w - m * 2 - gap * 3) / 4, ti = Math.round(lim(num(c.targetFolder, 3), 1, f.length)) - 1, fx = m + ti * (tw + gap) + tw / 2, fy = 208, y0 = 354, rh = 64, up = 0.4, drop = 0.64, counts = [12, 8, 24, 31], files = [["file", "Price list.pdf", "1.1 MB", "Today"], ["video", c.fileName, c.fileSize, "Today"], ["image", "Team photo.jpg", "4.6 MB", "Monday"], ["file", "Meeting notes.txt", "12 KB", "Monday"]], ry = y0 + rh * 1.5;
    k.g("Header", { rise: [0.03, 0.18, 16] }, function () { k.text(c.pageTitle, m, 66, 33, { w: 700, mw: 460, n: "Title" }); k.button("Upload", w - m - 150, 40, 150, 52, { f: "primary", c: "on", sz: 18, icon: "upload", r: 12 }); });
    k.list(f, "Folder", { at: 0.06, step: 0.035, len: 0.18, in: "pop", d: 80 }, function (s, i) {
      var x = m + i * (tw + gap);
      k.box(x, 122, tw, 172, { f: "raised", s: "line", sw: 1.5, r: 18 });
      if (i === ti) { k.box(x, 122, tw, 172, { f: "primary/16", s: "primary", sw: 3, r: 18, an: { fade: [drop - 0.08, drop - 0.03], out: [0.9, 0.97] } }); }
      k.icon("folder", x + 52, 180, 56, { c: i === ti ? "primary" : "muted", sw: 1.8, an: i === ti ? { scale: [[drop, 100, E.OUT], [drop + 0.04, 122, E.INOUT], [drop + 0.12, 100]] } : null });
      k.text(s, x + 26, 238, 19.5, { w: 700, mw: tw - 52, n: "Name" });
      if (i !== ti) { k.text(counts[i] + " files", x + 26, 266, 16, { c: "muted", n: "Count" }); }
    });
    k.g("Count before", { fade: [0.12, 0.26], out: [drop + 0.02, drop + 0.05] }, function () { k.text(counts[ti] + " files", m + ti * (tw + gap) + 26, 266, 16, { c: "muted", n: "Text" }); });
    k.g("Count after", { rise: [drop + 0.05, drop + 0.13, 12] }, function () { k.text((counts[ti] + 1) + " files", m + ti * (tw + gap) + 26, 266, 16, { c: "primary", w: 600, n: "Text" }); });
    k.g("Recent", { fade: [0.12, 0.26] }, function () { k.text("Recent", m, 328, 17, { c: "muted", w: 600, n: "Label" }); });
    k.list(files, "File", { at: 0.14, step: 0.03, len: 0.18, d: 18 }, function (r, i) {
      var y = y0 + i * rh, an = i === 1 ? { op: [[0.17, 0, E.EVEN], [0.26, 100, E.EVEN], [up, 100, E.EVEN], [up + 0.03, 28, E.EVEN], [drop, 28, E.EVEN], [drop + 0.06, 0]] } : null;
      if (i) { k.line(m, y, w - m, y, { cap: 1, sw: 1.5 }); }
      k.icon(r[0], m + 24, y + rh / 2, 28, { c: i === 1 ? "primary" : "muted", an: an }); k.text(r[1], m + 60, y + rh / 2, 19, { w: 600, mw: 480, an: an, n: "Name" }); k.text(r[2], w - m - 200, y + rh / 2, 17, { c: "muted", al: "r", mw: 160, an: an, n: "Size" }); k.text(r[3], w - m, y + rh / 2, 17, { c: "muted", al: "r", an: an, n: "Date" });
    });
    k.layer("Dragged file", { shadow: 1 });
    k.g("Dragged file", { op: [[up, 0, E.EVEN], [up + 0.02, 100, E.EVEN], [drop - 0.01, 100, E.IN], [drop + 0.05, 0]], move: [[up, 0, 0, E.INOUT], [drop - 0.01, fx - 260, fy - ry]], scale: [[up, 100, E.OUT], [up + 0.05, 104, E.EVEN], [drop - 0.01, 104, E.IN], [drop + 0.05, 20]] }, function () { k.box(m + 60, ry - 32, 312, 64, { f: "solid", s: "primary", sw: 2.5, r: 14 }); k.icon("video", m + 94, ry, 27, { c: "primary" }); k.text(c.fileName, m + 124, ry, 18.5, { w: 600, mw: 230, n: "Name" }); });
    k.layer("Message", { shadow: 1 });
    k.g("Moved message", { rise: [drop + 0.1, drop + 0.22, 40] }, function () { k.box(w / 2 - 190, h - 88, 380, 60, { f: "solid", s: "line", sw: 1.5, r: "pill" }); k.icon("check", w / 2 - 154, h - 58, 24, { c: "success", sw: 3 }); k.text("Moved to " + f[ti], w / 2 - 128, h - 58, 18.5, { w: 600, mw: 290, n: "Text" }); });
    k.cursor([[0.16, w * 0.7, h + 40], [up - 0.03, 264, ry + 10], [up, 264, ry + 10, E.INOUT], [drop - 0.01, fx + 4, fy + 10], [drop + 0.08, fx + 4, fy + 10], [drop + 0.26, w + 40, 330]], { click: up, style: "pointer" });
  });

  A({
    id: "ui-settings-panel", name: "Settings with Switches", cat: "ui-mockups", tags: ["settings", "toggle", "preferences", "switch", "privacy"], move: "rise", ease: "out", style: "SaaS", dur: 2.8,
    desc: "A list of options; the pointer flips two of the switches and a small message confirms that it is saved.",
    controls: [["panelTitle", "Title", "Notifications"], ["settingsList", "Options", "Weekly summary, Desktop alerts, Mentions, Two-step login, Product news"], ["firstSwitch", "First Click", 2, 1, 5, 1], ["secondSwitch", "Second Click", 4, 1, 5, 1], ["savedText", "Message", "Changes saved"]]
  }, {
    w: 780, h: 700, enter: 0.2,
    best: "Showing control and privacy: people decide what they get.",
    tip: "First Click and Second Click choose which switches are flipped. Same number twice flips only one."
  }, function (k, c, w, h) {
    var m = 44, items = parts(c.settingsList, 5, []), n = Math.max(1, items.length), a = Math.round(lim(num(c.firstSwitch, 2), 1, n)) - 1, b = Math.round(lim(num(c.secondSwitch, 4), 1, n)) - 1, t1 = 0.42, t2 = 0.66, rh = Math.min(100, (h - 136 - 86) / n), notes = ["Every Monday morning", "Only while you are at your desk", "When someone writes your name", "A code each time you log in", "At most once a month"], icons = ["mail", "bell", "chat", "shield", "gift"], sx = w - m - 66;
    function y(i) { return 126 + i * rh + rh / 2; }
    k.g("Title", { rise: [0.03, 0.19, 16] }, function () { k.text(c.panelTitle, m, 70, 33, { w: 700, mw: w - m * 2, n: "Title" }); });
    k.list(items, "Option", { at: 0.08, step: 0.035, len: 0.2, d: 20 }, function (s, i) {
      if (i) { k.line(m, y(i) - rh / 2, w - m, y(i) - rh / 2, { cap: 1, sw: 1.5 }); }
      k.box(m, y(i) - 27, 54, 54, { f: "primary/16", r: 14 }); k.icon(icons[i], m + 27, y(i), 27, { c: "primary" });
      k.text(s, m + 76, y(i) - 14, 20.5, { w: 600, mw: 460, n: "Name" }); k.text(notes[i], m + 76, y(i) + 15, 16.5, { c: "muted", mw: 460, n: "Note" });
      k.toggle(sx, y(i) - 19, 66, 38, i === a ? t1 : (i === b ? t2 : null), i === a || i === b ? true : i === 0 || i === 2);
    });
    k.layer("Message", { shadow: 1 });
    k.g("Saved message", { rise: [(a === b ? t1 : t2) + 0.12, (a === b ? t1 : t2) + 0.26, 44] }, function () { var tw = Math.min(420, k.width(c.savedText, 19, { w: 600 })) + 96; k.box(w / 2 - tw / 2, h - 84, tw, 60, { f: "solid", s: "line", sw: 1.5, r: "pill" }); k.dot(w / 2 - tw / 2 + 36, h - 54, 15, { f: "success" }); k.icon("check", w / 2 - tw / 2 + 36, h - 54, 17, { c: "white", sw: 3.4 }); k.text(c.savedText, w / 2 - tw / 2 + 64, h - 54, 19, { w: 600, mw: 420, n: "Text" }); });
    k.cursor([[0.2, w * 0.6, h + 40], [t1 - 0.02, sx + 40, y(a) + 8], [t1 + 0.1, sx + 40, y(a) + 8]].concat(a === b ? [] : [[t2 - 0.02, sx + 40, y(b) + 8], [t2 + 0.1, sx + 40, y(b) + 8]]).concat([[0.96, w + 30, y(b) + 70]]), { click: a === b ? t1 : [t1, t2], style: "pointer" });
  });

  A({
    id: "ui-search-results", name: "Search with Live Results", cat: "ui-mockups", tags: ["search", "results", "find", "filter", "query"], move: "rise", ease: "out", style: "SaaS", dur: 2.8,
    desc: "A word is typed into the search bar, matching results slide in and the found letters light up in each of them.",
    controls: [["searchText", "Search Word", "launch"], ["resultsList", "Results", "Launch video storyboard, Checklist for the launch, Launch party photos, Notes from launch week"], ["countText", "Result Line", "4 results in 0.2 seconds"]]
  }, {
    w: 860, h: 680, enter: 0.18,
    best: "Help centers, document tools and shops with a strong search.",
    tip: "Search Word is marked wherever it appears in the Results. Up to five results, separated by commas."
  }, function (k, c, w, h) {
    var m = 40, items = parts(c.resultsList, 5, []), q = String(c.searchText || ""), kinds = [["video", "Video"], ["check", "List"], ["image", "Photos"], ["file", "Note"], ["folder", "Folder"]], y0 = 232, rh = Math.min(96, (h - y0 - 62) / Math.max(1, items.length));
    k.g("Search bar", { rise: [0.03, 0.18, 16] }, function () { k.box(m, m, w - m * 2, 80, { f: "raised", s: "primary", sw: 2.5, r: 18 }); k.icon("search", m + 42, m + 40, 30, { c: "primary" }); k.text(q, m + 78, m + 40, 27, { w: 500, mw: w - m * 2 - 180, fx: { do: "type", at: [0.12, 0.34] }, n: "Search word" }); k.pill("Esc", w - m - 22, m + 40, 15, { al: "r", f: "raised2", c: "muted", r: 8 }); });
    k.g("Filters", { rise: [0.08, 0.24, 14] }, function () { var x = m; ["Everything", "Videos", "Files", "People"].forEach(function (s, i) { x += k.pill(s, x, 162, 16.5, { f: i ? "raised" : "primary/20", s: i ? "line" : "primary/60", c: i ? "muted" : "text", h: 40, n: s }) + 12; }); });
    k.list(items, "Result", { at: 0.34, step: 0.06, len: 0.18, d: 24 }, function (s, i, a) {
      var y = y0 + i * rh, at = s.toLowerCase().indexOf(q.toLowerCase()), sz = 20.5, x = m + 92, hw = q ? k.width(s.substr(Math.max(0, at), q.length), sz, { w: 600 }) : 0, hx = at > 0 ? x + k.width(s.slice(0, at), sz, { w: 600 }) : x;
      if (i === 0) { k.box(m, y + 4, w - m * 2, rh - 8, { f: "primary/12", s: "primary/45", sw: 1.5, r: 14 }); }
      k.box(m + 18, y + rh / 2 - 27, 54, 54, { f: "raised2", r: 13 }); k.icon(kinds[i][0], m + 45, y + rh / 2, 27, { c: "muted" });
      if (at >= 0 && q) { k.box(hx - 3, y + rh / 2 - 28, hw + 6, 27, { f: "warning/38", r: 6, an: { growX: [a + 0.1, Math.min(1, a + 0.22), "l"] } }); }
      k.text(s, x, y + rh / 2 - 14, sz, { w: 600, f: "body", mw: w - m * 2 - 220, n: "Title" }); k.text("Marketing \u00b7 edited " + ["today", "today", "yesterday", "on Monday", "in May"][i], x, y + rh / 2 + 16, 16, { c: "muted", n: "Detail" });
      k.text(kinds[i][1], w - m - 22, y + rh / 2, 16, { c: "faint", al: "r", n: "Kind" });
    });
    k.g("Result line", { fade: [0.62, 0.76] }, function () { k.text(c.countText, m + 4, h - 34, 16.5, { c: "faint", mw: w - m * 2, n: "Text" }); });
  });

  A({
    id: "ui-video-call", name: "Video Call", cat: "ui-mockups", tags: ["video call", "meeting", "conference", "remote", "team"], move: "pop", ease: "out", style: "SaaS", pop: true, dur: 3.4, loop: true,
    desc: "Four people in a call: one joins late, the frame around the speaker jumps to the next one, sound bars move.",
    controls: [["callTitle", "Title", "Weekly sync"], ["namesList", "People", "Maya, Devon, Priya, Kenji"], ["timerText", "Timer", "24:18"], ["lateText", "While Joining", "Kenji is joining"]]
  }, {
    w: 1200, h: 760, enter: 0.18,
    best: "Remote work, meeting tools and team stories.",
    tip: "Put real webcam clips over the colored tiles in the precomp and keep the names, frame and buttons on top."
  }, function (k, c, w, h) {
    var m = 26, top = 78, bot = 112, gap = 18, tw = (w - m * 2 - gap) / 2, th = (h - top - bot - gap) / 2, names = parts(c.namesList, 4, ["Maya", "Devon", "Priya", "Kenji"]), tone = ["primary", "s3", "secondary", "s5"], join = 0.4, talk = 0.66;
    function at(i) { return [m + (i % 2) * (tw + gap), top + Math.floor(i / 2) * (th + gap)]; }
    k.g("Top bar", { fade: [0.04, 0.18] }, function () { k.dot(m + 12, 40, 6.5, { f: "danger", an: { pulse: [35, 100, 0.8] } }); k.text(c.callTitle, m + 32, 40, 21, { w: 700, mw: 460, n: "Title" }); k.text(c.timerText, w - m, 40, 19, { f: "mono", c: "muted", al: "r", mw: 200, n: "Timer" }); });
    names.forEach(function (s, i) {
      var p = at(i), late = i === 3, a = late ? join : 0.05 + i * 0.05, x = p[0], y = p[1];
      if (late) { k.g("Waiting tile", { pop: [0.2, 0.34, 88], out: [join, join + 0.06] }, function () { k.box(x, y, tw, th, { f: "raised", s: "line", sw: 2, r: 20, dash: [10, 9] }); k.text(c.lateText, x + tw / 2, y + th / 2 + 34, 18, { c: "muted", al: "c", mw: tw - 60, n: "Text" }); k.arc(x + tw / 2, y + th / 2 - 18, 17, 0, 70, { s: "muted", sw: 4, an: { turn: [0.9] } }); }); }
      k.g("Person " + (i + 1), { pop: [a, a + 0.16, 86] }, function () {
        k.box(x, y, tw, th, { f: "solid", r: 20 }); k.box(x, y, tw, th, { f: tone[i] + "/22", r: 20 }); k.avatar(x + tw / 2, y + th / 2 - 8, 62, i, { c: tone[i] });
        k.box(x + 16, y + th - 56, Math.min(240, k.width(s, 17.5, { w: 600 })) + 66, 40, { f: "black/45", r: 12 }); k.icon("mic", x + 38, y + th - 36, 20, { c: "white" }); k.text(s, x + 58, y + th - 36, 17.5, { w: 600, c: "white", mw: 240, n: "Name" });
      });
    });
    k.g("Speaker frame", { op: [[0.18, 0, E.EVEN], [0.22, 100, E.EVEN], [talk, 100, E.EVEN], [talk + 0.03, 0]] }, function () { k.box(m, top, tw, th, { s: "success", sw: 5, r: 20 }); });
    k.g("Next speaker frame", { fade: [talk + 0.02, talk + 0.06] }, function () { k.box(at(2)[0], at(2)[1], tw, th, { s: "success", sw: 5, r: 20 }); });
    [[0, [[0.18, 0, E.EVEN], [0.22, 100, E.EVEN], [talk, 100, E.EVEN], [talk + 0.03, 0]]], [2, [[talk + 0.02, 0, E.EVEN], [talk + 0.06, 100]]]].forEach(function (q, g) { k.g("Sound bars " + (g + 1), { op: q[1] }, function () { var p = at(q[0]); [16, 30, 22, 34, 18].forEach(function (b, i) { k.box(p[0] + tw - 70 + i * 10, p[1] + 38 - b / 2, 6, b, { f: "success", r: "pill", an: { cycle: { at: -(i * 0.17), back: 1, s: [[0, [100, 30], E.SINE], [0.24 + (i * 3 % 4) * 0.06, [100, 100], E.SINE]] } } }); }); }); });
    k.g("Controls", { rise: [0.14, 0.3, 40] }, function () { var n = 5, x0 = w / 2 - (n - 1) * 39; [["mic", "raised2", "text"], ["video", "raised2", "text"], ["upload", "raised2", "text"], ["chat", "raised2", "text"], ["phonecall", "danger", "white"]].forEach(function (b, i) { k.dot(x0 + i * 78, h - 56, 30, { f: b[1] }); k.icon(b[0], x0 + i * 78, h - 56, 27, { c: b[2] }); }); k.icon("users", w - m - 56, h - 56, 25, { c: "muted" }); k.text(String(names.length), w - m - 32, h - 56, 19, { c: "muted", w: 600, n: "People" }); });
  });

  A({
    id: "ui-support-chat", name: "Support Chat Widget", cat: "ui-mockups", tags: ["support", "chat", "help", "widget", "customer service"], move: "rise", ease: "out", style: "Support", dur: 3.4,
    desc: "A website help window: a question goes out, dots show someone is typing, and the answer arrives with a button.",
    controls: [["teamName", "Team", "Acme Support"], ["agentName", "Agent", "Devon"], ["questionText", "Question", "Can I move my old projects over?"], ["answerText", "Answer", "Yes! Upload the file and we sort everything into folders for you."], ["linkLabel", "Button", "Upload a file"]]
  }, {
    w: 520, h: 800, card: null, enter: 0.12,
    best: "Showing fast, friendly help next to your product or on your website.",
    tip: "Place it at the bottom right of a website shot. Questions of one or two lines look best."
  }, function (k, c, w, h) {
    var ph = h - 104, r = k.pal.brutalist ? 0 : 26, qf = k.fit(c.questionText, 270, 19, { max: 3 }), af = k.fit(c.answerText, 310, 19, { max: 5 }), qh = qf.lines.length * 27 + 30, ah = af.lines.length * 27 + 30, y1 = 204, y2 = y1 + qh + 26, ask = 0.3, ans = 0.62;
    k.layer("Window", { shadow: 1 });
    k.g("Window", { rise: [0, 0.16, 60] }, function () { k.box(0, 0, w, ph, { f: "solid", s: "line", sw: 1.5, rr: r }); k._corners(0, 0, w, 116, [r, r, 0, 0], { f: "primary" }); k.avatar(58, 58, 28, 1, { ring: "on", rw: 3 }); k.dot(80, 80, 8, { f: "success", s: "primary", sw: 3 }); k.text(c.teamName, 102, 46, 22, { w: 700, c: "on", mw: 330, n: "Team" }); k.text(c.agentName + " answers in a minute", 102, 76, 16.5, { c: "on/80", mw: 330, n: "Line" }); k.icon("chevd", w - 44, 58, 26, { c: "on" }); });
    k.g("Day", { fade: [0.12, 0.24] }, function () { k.text("Today", w / 2, 152, 15.5, { c: "faint", al: "c", n: "Text" }); });
    k.g("Question", { pop: [ask, ask + 0.12, 50] }, function () { var bw = Math.max.apply(null, qf.lines.map(function (t) { return k.width(t, qf.size); })) + 46; k.box(w - 24 - bw, y1, bw, qh, { f: "primary", r: [18, 18, 4, 18] }); k.text(qf.lines, w - 24 - bw + 22, y1 + 28, qf.size, { c: "on", lh: 27 / qf.size, mw: 300, n: "Text" }); }, { pv: [w - 24, y1 + qh] });
    k.g("Typing", { fade: [ask + 0.14, ask + 0.18], out: [ans - 0.02, ans] }, function () { k.box(76, y2, 92, 50, { f: "raised2", r: "pill" }); [0, 1, 2].forEach(function (i) { k.dot(101 + i * 21, y2 + 25, 6.5, { f: "muted", an: { cycle: { at: -(0.4 - i * 0.13), back: 1, p: [[0, [0, 4], E.SINE], [0.34, [0, -4], E.SINE]] } } }); }); });
    k.g("Agent", { fade: [ask + 0.14, ask + 0.18] }, function () { k.avatar(44, y2 + 25, 20, 1); });
    k.g("Answer", { pop: [ans, ans + 0.12, 50] }, function () { k.box(76, y2, 360, ah, { f: "raised2", r: [4, 18, 18, 18] }); k.text(af.lines, 98, y2 + 28, af.size, { lh: 27 / af.size, mw: 330, n: "Text" }); }, { pv: [76, y2] });
    k.g("Answer button", { rise: [ans + 0.1, ans + 0.22, 16] }, function () { k.pill(c.linkLabel, 76, y2 + ah + 34, 17.5, { f: "primary/16", s: "primary", sw: 2, c: "text", icon: "upload", h: 48 }); });
    k.g("Writing box", { rise: [0.05, 0.2, 40] }, function () { k.line(0, ph - 84, w, ph - 84, { cap: 1, sw: 1.5 }); k.icon("smile", 42, ph - 42, 26, { c: "muted" }); k.dot(w - 46, ph - 42, 24, { f: "primary" }); k.icon("send", w - 47, ph - 42, 23, { c: "on" }); });
    k.g("Hint", { fade: [0.12, 0.2], out: [0.14, 0.18] }, function () { k.text("Write a message", 72, ph - 42, 18, { c: "faint", n: "Text" }); });
    k.g("Typed question", { fade: [0.15, 0.17], out: [ask - 0.02, ask + 0.01] }, function () { k.text(c.questionText, 72, ph - 42, 18, { mw: w - 170, fx: { do: "type", at: [0.17, ask - 0.03] }, n: "Text" }); });
    k.layer("Launcher", { shadow: 1 });
    k.g("Launcher", { pop: [0, 0.12, 40] }, function () { k.dot(w - 44, h - 44, 40, { f: "primary" }); k.icon("x", w - 44, h - 44, 32, { c: "on", sw: 2.4 }); });
  });

  A({
    id: "ui-notification-center", name: "Notification Center", cat: "ui-mockups", tags: ["notifications", "inbox", "unread", "bell", "updates"], move: "right", ease: "out", style: "SaaS", dur: 2.8,
    desc: "New messages slide in with blue dots, then one click marks them all as read and the counter disappears.",
    controls: [["panelTitle", "Title", "Notifications"], ["itemsList", "Messages", "Devon commented on Homepage, Priya shared a file with you, Your export is ready, Kenji joined the team"], ["buttonLabel", "Button", "Mark all read"]]
  }, {
    w: 640, h: 740, enter: 0.18,
    best: "Showing that nothing gets lost, or that the noise is under control.",
    tip: "Up to five messages, separated by commas. The dots go out one after another when the button is clicked."
  }, function (k, c, w, h) {
    var m = 36, items = parts(c.itemsList, 5, []), n = Math.max(1, items.length), at = 0.64, y0 = 164, rh = Math.min(128, (h - y0 - 26) / n), tw = Math.min(330, k.width(c.panelTitle, 31, { w: 700 })), bw = k.width(c.buttonLabel, 16.5, { w: 600 }) + 36, kinds = [null, null, "download", null, "calendar"], when = ["2 min ago", "18 min ago", "1 hour ago", "3 hours ago", "Yesterday"];
    k.g("Title", { rise: [0.03, 0.18, 14] }, function () { k.text(c.panelTitle, m, 62, 31, { w: 700, mw: 330, n: "Title" }); });
    k.g("Unread count", { pop: [0.3, 0.42, 20], out: [at + 0.14, at + 0.18] }, function () { k.dot(m + tw + 34, 62, 18, { f: "danger" }); k.text(String(n), m + tw + 34, 62, 18, { w: 700, al: "c", c: "white", n: "Number" }); });
    k.g("Tabs", { rise: [0.06, 0.21, 14] }, function () { k.text("All", m, 120, 18, { w: 700, n: "All" }); k.text("Mentions", m + 62, 120, 18, { c: "muted", n: "Mentions" }); k.text("Archive", m + 176, 120, 18, { c: "muted", n: "Archive" }); k.line(m, 146, w - m, 146, { cap: 1, sw: 1.5 }); k.line(m, 146, m + 28, 146, { s: "primary", sw: 4 }); });
    k.g("Read button", { rise: [0.06, 0.21, 14], press: at }, function () { k.box(w - m - bw, 102, bw, 36, { f: "primary/16", r: 10 }); k.text(c.buttonLabel, w - m - bw / 2, 120, 16.5, { w: 600, al: "c", c: "primary", mw: 220, n: "Label" }); });
    k.list(items, "Message", { at: 0.14, step: 0.08, len: 0.2, in: "right", d: 70 }, function (s, i) {
      var y = y0 + i * rh, off = at + 0.05 + i * 0.025;
      k.box(m - 14, y, w - m * 2 + 28, rh - 12, { f: "primary/10", r: 16, an: { out: [off, off + 0.05] } });
      if (kinds[i]) { k.dot(m + 30, y + rh / 2 - 6, 26, { f: "success/18" }); k.icon(kinds[i] === "calendar" ? "cal" : kinds[i], m + 30, y + rh / 2 - 6, 26, { c: "success" }); } else { k.avatar(m + 30, y + rh / 2 - 6, 26, i + 1); }
      k.text(s, m + 74, y + rh / 2 - 20, 19, { w: 600, f: "body", mw: w - m * 2 - 116, n: "Text" }); k.text(when[i], m + 74, y + rh / 2 + 10, 16, { c: "muted", n: "Time" });
      k.dot(w - m - 12, y + rh / 2 - 6, 7, { f: "primary", an: { shrink: [off, off + 0.05, 0] } });
    });
    k.cursor([[0.4, w * 0.5, h + 40], [at - 0.02, w - m - bw * 0.4, 130], [at + 0.2, w - m - bw * 0.4, 130], [0.99, w + 40, 60]], { click: at, style: "pointer" });
  });

  A({
    id: "ui-empty-state", name: "Empty Page to First Project", cat: "ui-mockups", tags: ["empty state", "create", "new project", "first step", "blank"], move: "pop", ease: "out", style: "SaaS", dur: 2.8,
    desc: "A friendly empty page with one button. It is pressed, and the first project card drops into the grid.",
    controls: [["headline", "Headline", "No projects yet"], ["lineText", "Line", "Create your first one and invite the team."], ["buttonLabel", "Button", "New project"], ["itemName", "First Project", "Website redesign"]]
  }, {
    w: 1000, h: 620, enter: 0.18,
    best: "\u201CStart here\u201D moments: from nothing to something in one click.",
    tip: "The two gray cards next to the first project are only placeholders. Delete them in the precomp for a cleaner end."
  }, function (k, c, w, h) {
    var cx = w / 2, at = 0.5, bw = Math.max(210, k.width(c.buttonLabel, 20, { w: 700 }) + 96), m = 48, tw = (w - m * 2 - 44) / 3, gone = { out: [at + 0.07, at + 0.13] };
    function leaving(a) { return { rise: [a, a + 0.16, 18], out: gone.out }; }
    k.g("Drawing", leaving(0.05), function () { k.box(cx - 110, 96, 220, 150, { s: "muted/60", sw: 3, dash: [12, 10], r: 22 }); k.icon("folder", cx, 171, 80, { c: "faint", sw: 1.4 }); });
    k.g("Plus badge", { pop: [0.14, 0.28, 20], out: gone.out }, function () { k.dot(cx + 104, 100, 27, { f: "primary" }); k.icon("plus", cx + 104, 100, 28, { c: "on", sw: 2.8 }); });
    k.g("Headline", leaving(0.09), function () { k.text(c.headline, cx, 306, 36, { w: 700, al: "c", mw: w - 200, n: "Text" }); });
    k.g("Line", leaving(0.12), function () { k.text(c.lineText, cx, 354, 20, { c: "muted", al: "c", mw: w - 200, n: "Text" }); });
    k.g("Button", { rise: [0.15, 0.31, 18], press: at, out: gone.out }, function () { k.button(c.buttonLabel, cx - bw / 2, 402, bw, 66, { f: "primary", c: "on", icon: "plus", sz: 20, r: 14 }); });
    k.layer("Projects");
    k.g("Page title", { rise: [at + 0.09, at + 0.23, 16] }, function () { k.text("Projects", m, 74, 32, { w: 700, n: "Title" }); k.pill("1", m + 158, 74, 16.5, { f: "raised2", c: "muted" }); });
    [1, 2].forEach(function (i) { k.g("Placeholder " + i, { fade: [at + 0.08 + i * 0.04, at + 0.2 + i * 0.04] }, function () { var x = m + i * (tw + 22); k.box(x, 128, tw, 400, { s: "line", sw: 2, dash: [10, 9], r: 20 }); k.box(x + 24, 152, tw - 48, 150, { f: "raised", r: 14 }); k.bars(x + 24, 330, [tw * 0.6, tw * 0.4], 16, 16, { f: "raised" }); }); });
    k.g("First project", { pop: [at + 0.09, at + 0.27, 60] }, function () { k.box(m, 128, tw, 400, { f: "raised", s: "primary", sw: 2.5, r: 20 }); k.photo(m + 24, 152, tw - 48, 150, { r: 14 }); k.text(c.itemName, m + 24, 338, 22, { w: 700, mw: tw - 48, n: "Name" }); k.text("Created just now", m + 24, 372, 16.5, { c: "muted", n: "Detail" }); k.progress(m + 24, 412, tw - 48, 10, 12, { at: at + 0.26, len: 0.16 }); [0, 1, 2].forEach(function (i) { k.avatar(m + 44 + i * 34, 474, 20, i, { ring: "solid", rw: 3 }); }); });
    k.cursor([[0.24, w * 0.8, h + 40], [at - 0.02, cx + bw * 0.24, 446], [at + 0.1, cx + bw * 0.24, 446], [at + 0.32, w + 40, h * 0.8]], { click: at, style: "pointer" });
  });

  /* ---------- Small interactions ---------- */

  A({
    id: "micro-file-upload", name: "File Upload", cat: "cursor-micro", tags: ["upload", "drag and drop", "file", "progress", "drop zone"], move: "pop", ease: "out", style: "Micro", pop: true, dur: 3,
    desc: "A file is dragged onto the drop zone, the bar runs to 100 percent and a tick says it is done.",
    controls: [["dropText", "Drop Text", "Drop your file here"], ["fileName", "File", "Product demo.mp4"], ["sizeText", "Size", "86 MB"], ["doneText", "Result", "Uploaded"]]
  }, {
    w: 800, h: 520, enter: 0.18,
    best: "Imports, file sharing and any \u201Cjust drop it in\u201D promise.",
    tip: "The percentage and the bar run together. Raise Duration in the Timing tab for a slower, more dramatic upload."
  }, function (k, c, w, h) {
    var m = 44, zh = 268, cx = w / 2, cy = m + zh / 2, drop = 0.36, y = m + zh + 30, up = [0.44, 0.8];
    k.g("Drop zone", { fade: [0.03, 0.16] }, function () { k.box(m, m, w - m * 2, zh, { f: "raised", s: "muted/60", sw: 2.5, dash: [13, 11], r: 22 }); });
    k.g("Zone glow", { op: [[0.22, 0, E.OUT], [0.28, 100, E.EVEN], [drop + 0.05, 100, E.OUT], [drop + 0.14, 0]] }, function () { k.box(m, m, w - m * 2, zh, { f: "primary/16", s: "primary", sw: 3.5, r: 22 }); });
    k.g("Upload arrow", { rise: [0.05, 0.2, 16], scale: [[drop, 100, E.OUT], [drop + 0.04, 118, E.INOUT], [drop + 0.13, 100]] }, function () { k.dot(cx, cy - 32, 44, { f: "primary/18" }); k.icon("upload", cx, cy - 32, 42, { c: "primary", an: { float: [0, -5, 0.7] } }); });
    k.g("Drop text", { rise: [0.08, 0.23, 16] }, function () { k.text(c.dropText, cx, cy + 48, 24, { w: 700, al: "c", mw: w - 200, n: "Text" }); k.text("or click to choose one", cx, cy + 82, 17.5, { c: "muted", al: "c", n: "Small line" }); });
    k.g("File row", { rise: [drop + 0.04, drop + 0.18, 24] }, function () { k.box(m, y, w - m * 2, 124, { f: "raised", s: "line", sw: 1.5, r: 18 }); k.box(m + 22, y + 26, 72, 72, { f: "primary/18", r: 16 }); k.icon("video", m + 58, y + 62, 36, { c: "primary" }); k.text(c.fileName, m + 118, y + 38, 21, { w: 700, mw: 380, n: "File" }); k.text(c.sizeText, m + 118, y + 66, 16.5, { c: "muted", mw: 200, n: "Size" }); k.progress(m + 118, y + 88, w - m * 2 - 142, 12, 100, { at: up[0], len: up[1] - up[0] }); });
    k.g("Percent", { fade: [drop + 0.08, drop + 0.16], out: [up[1], up[1] + 0.03] }, function () { k.text("100%", w - m - 24, y + 48, 24, { w: 700, al: "r", f: "mono", fx: { do: "count", at: up }, n: "Number" }); });
    k.g("Bar done", { fade: [up[1], up[1] + 0.05] }, function () { k.box(m + 118, y + 88, w - m * 2 - 142, 12, { f: "success", r: "pill" }); });
    k.g("Result", { pop: [up[1] + 0.03, up[1] + 0.15, 40] }, function () { k.pill(c.doneText, w - m - 22, y + 48, 18, { al: "r", f: "success/18", c: "success", icon: "check" }); });
    k.layer("Dragged file", { shadow: 1 });
    k.g("Dragged file", { fade: [0.04, 0.09], move: [[0.05, 300, 260, E.INOUT], [drop - 0.02, 0, 0]], scale: [[drop, 100, E.IN], [drop + 0.06, 20]], out: [drop, drop + 0.06], rot: [[0.05, 8, E.INOUT], [drop - 0.02, -4]] }, function () { k.box(cx - 130, cy - 10, 260, 64, { f: "solid", s: "primary", sw: 2.5, r: 14 }); k.icon("video", cx - 98, cy + 22, 27, { c: "primary" }); k.text(c.fileName, cx - 72, cy + 22, 17.5, { w: 600, mw: 186, n: "File" }); });
    k.cursor([[0.05, cx + 340, cy + 300, E.INOUT], [drop - 0.02, cx + 40, cy + 40], [drop + 0.08, cx + 40, cy + 40], [drop + 0.24, w + 30, cy + 60]], { style: "pointer", ring: 0 });
  });

  A({
    id: "micro-star-rating", name: "Star Rating", cat: "cursor-micro", tags: ["rating", "stars", "review", "feedback", "survey"], move: "pop", ease: "out", style: "Micro", pop: true, dur: 2.4,
    desc: "The pointer runs along five stars, they light up behind it, a click locks the rating in and a thank-you appears.",
    controls: [["questionText", "Question", "How did we do?"], ["starCount", "Stars", 5, 1, 5, 1], ["resultText", "Answer", "Thank you!"]]
  }, {
    w: 740, h: 380, enter: 0.22,
    best: "Feedback, review requests and happy endings.",
    tip: "Stars sets where the pointer stops. The answer changes nothing else, so write whatever fits your tone."
  }, function (k, c, w, h) {
    var n = Math.round(lim(num(c.starCount, 5), 1, 5)), sz = 92, st = 112, x0 = w / 2 - st * 2, y = 200, click = 0.66, i;
    k.g("Question", { rise: [0.05, 0.22, 16] }, function () { k.text(c.questionText, w / 2, 78, 33, { w: 700, al: "c", mw: w - 100, n: "Text" }); });
    k.list([0, 1, 2, 3, 4], "Star", { at: 0.1, step: 0.025, len: 0.2, in: "pop", d: 50 }, function (s, i) { k.icon("star", x0 + i * st, y, sz, { c: "raised2" }); });
    for (i = 0; i < n; i++) { (function (i) { var a = 0.32 + i * 0.055; k.g("Lit star " + (i + 1), { op: [[a, 0, E.EVEN], [a + 0.02, 100]], scale: [[a, 70, E.OUT], [a + 0.08, 100, E.EVEN], [click + i * 0.018, 100, E.OUT], [click + 0.05 + i * 0.018, 124, E.INOUT], [click + 0.15 + i * 0.018, 100]] }, function () { k.icon("star", x0 + i * st, y, sz, { c: "warning" }); }); })(i); }
    k.g("Hint", { fade: [0.16, 0.3], out: [click + 0.03, click + 0.07] }, function () { k.text("Tap a star", w / 2, 316, 20, { c: "faint", al: "c", n: "Text" }); });
    k.g("Answer", { pop: [click + 0.1, click + 0.24, 50] }, function () { k.pill(c.resultText, w / 2, 316, 22, { al: "c", f: "success/18", c: "success", icon: "heart" }); });
    k.cursor([[0.14, 40, h + 30], [0.32, x0 + 6, y + 14, E.INOUT], [0.32 + 0.055 * (n - 1) + 0.04, x0 + (n - 1) * st + 8, y + 16], [click + 0.1, x0 + (n - 1) * st + 8, y + 16], [click + 0.28, w + 40, y + 90]], { click: click, style: "pointer" });
  });

  A({
    id: "micro-tab-switch", name: "Switching Tabs", cat: "cursor-micro", tags: ["tabs", "navigation", "switch", "segmented", "views"], move: "pop", ease: "out", style: "Micro", dur: 3,
    desc: "The highlight glides from tab to tab and the page below slides along: numbers, a list, then a chart.",
    controls: [["tabsList", "Tabs", "Overview, Activity, Reports"], ["firstNumber", "First Page Number", "$48,290"], ["activityText", "Second Page Line", "Priya approved the design"]]
  }, {
    w: 940, h: 560, enter: 0.16,
    best: "Showing three sides of a product in one shot.",
    tip: "Three tabs, separated by commas. Replace the pages in the precomp with your own screenshots; they slide the same way."
  }, function (k, c, w, h) {
    var m = 40, tabs = parts(c.tabsList, 3, ["Overview", "Activity", "Reports"]), tw = (w - m * 2 - 12) / 3, t1 = 0.34, t2 = 0.68, sl = 0.12, y0 = 142, ph = h - y0 - m;
    k.g("Tab bar", { rise: [0.03, 0.17, 14] }, function () { k.box(m, m, w - m * 2, 68, { f: "raised", r: 18 }); });
    k.g("Highlight", { fade: [0.06, 0.18], move: [[t1, 0, 0, E.OUT], [t1 + sl, tw, 0, E.EVEN], [t2, tw, 0, E.OUT], [t2 + sl, tw * 2, 0]] }, function () { k.box(m + 6, m + 6, tw, 56, { f: "primary", r: 14 }); });
    tabs.forEach(function (s, i) {
      var x = m + 6 + tw * i + tw / 2, on = [[[0.08, 100, E.EVEN], [t1, 100, E.EVEN], [t1 + 0.05, 0]], [[t1, 0, E.EVEN], [t1 + 0.06, 100, E.EVEN], [t2, 100, E.EVEN], [t2 + 0.05, 0]], [[t2, 0, E.EVEN], [t2 + 0.06, 100]]][i], off = [[[t1, 0, E.EVEN], [t1 + 0.05, 100]], [[0.06, 0, E.EVEN], [0.16, 100, E.EVEN], [t1, 100, E.EVEN], [t1 + 0.05, 0, E.EVEN], [t2, 0, E.EVEN], [t2 + 0.05, 100]], [[0.06, 0, E.EVEN], [0.16, 100, E.EVEN], [t2, 100, E.EVEN], [t2 + 0.05, 0]]][i];
      k.g("Tab " + (i + 1), { op: off }, function () { k.text(s, x, m + 34, 20, { w: 600, al: "c", c: "muted", f: "body", mw: tw - 30, n: "Label" }); });
      k.g("Tab " + (i + 1) + " on", { op: on }, function () { k.text(s, x, m + 34, 20, { w: 600, al: "c", c: "on", f: "body", mw: tw - 30, n: "Label" }); });
    });
    k.layer("Pages", { clip: [[0, m - 2, y0 - 2, w - m * 2 + 4, ph + 4]] });
    k.g("Page 1", { rise: [0.1, 0.26, 20], move: [[t1, 0, 0, E.INOUT], [t1 + sl, -w, 0]] }, function () {
      var bw = (w - m * 2 - 22) / 2; k.stat(m, y0, bw, 160, "Revenue", c.firstNumber, "+12%", { at: 0.14, sz: 46, lsz: 18 }); k.stat(m + bw + 22, y0, bw, 160, "Active users", "9,184", "+8%", { at: 0.16, sz: 46, lsz: 18 });
      k.box(m, y0 + 180, w - m * 2, ph - 180, { f: "raised", s: "line", sw: 1.5, r: 14 }); k.lineChart(m + 28, y0 + 206, w - m * 2 - 56, ph - 232, [20, 32, 28, 46, 42, 60, 74, 88], { at: 0.14, len: 0.18, sw: 4.5, min: 0, area: 1 });
    });
    k.g("Page 2", { move: [[t1, w, 0, E.INOUT], [t1 + sl, 0, 0, E.EVEN], [t2, 0, 0, E.INOUT], [t2 + sl, -w, 0]] }, function () {
      [[c.activityText, "2 min ago"], ["Devon uploaded three files", "14 min ago"], ["Maya closed the sprint", "1 hour ago"]].forEach(function (r, i) { var rh = (ph - 32) / 3, y = y0 + i * (rh + 16); k.box(m, y, w - m * 2, rh, { f: "raised", s: "line", sw: 1.5, r: 14 }); k.avatar(m + 52, y + rh / 2, 27, i + 1); k.text(r[0], m + 100, y + rh / 2, 21, { w: 600, f: "body", mw: w - m * 2 - 280, n: "Line " + (i + 1) }); k.text(r[1], w - m - 28, y + rh / 2, 17, { c: "muted", al: "r", n: "Time " + (i + 1) }); });
    });
    k.g("Page 3", { move: [[t2, w, 0, E.INOUT], [t2 + sl, 0, 0]] }, function () { k.box(m, y0, w - m * 2, ph, { f: "raised", s: "line", sw: 1.5, r: 14 }); k.text("Sales by month", m + 28, y0 + 38, 20, { w: 700, n: "Chart title" }); k.barChart(m + 28, y0 + 78, w - m * 2 - 56, ph - 130, [42, 55, 48, 66, 72, 61, 88, 97], { at: t2 + 0.06, len: 0.16, step: 0.012, hi: 7, labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"], lsz: 16 }); });
    k.cursor([[0.14, w * 0.3, h + 40], [t1 - 0.02, m + tw * 1.5, m + 46], [t1 + 0.12, m + tw * 1.5, m + 46], [t2 - 0.02, m + tw * 2.5, m + 46], [t2 + 0.12, m + tw * 2.5, m + 46], [0.97, w + 30, h * 0.5]], { click: [t1, t2], style: "pointer" });
  });

  A({
    id: "micro-guided-tour", name: "Guided Product Tour", cat: "cursor-micro", tags: ["tour", "tooltip", "walkthrough", "hint", "onboarding"], move: "rise", ease: "out", style: "Micro", dur: 4,
    desc: "A frame marks one spot after another in an app while a small note explains it and counts 1 of 3, 2 of 3, 3 of 3.",
    controls: [["stepOne", "Note 1", "Start here: create your first project"], ["stepTwo", "Note 2", "Everything you follow shows up in this menu"], ["stepThree", "Note 3", "These numbers update by themselves"], ["buttonLabel", "Button", "Next"]]
  }, {
    w: 1100, h: 680, enter: 0.12,
    best: "Feature walkthroughs and \u201Cwhat is new\u201D videos.",
    tip: "Replace the gray app in the precomp with your screenshot, then move each frame and note over the right spot."
  }, function (k, c, w, h) {
    var sx = 210, m = 30, t = [0.1, 0.4, 0.7], spots = [[w - m - 178, 28, 178, 54], [14, 132, sx - 28, 220], [sx + m, 116, w - sx - m * 2, 150]], notes = [[w - m - 392, 104, 392, "t", 330], [sx + 8, 190, 372, "l", 52], [sx + m + 180, 290, 392, "t", 90]], texts = [c.stepOne, c.stepTwo, c.stepThree];
    k.g("App", { fade: [0.02, 0.12] }, function () {
      var cw = (w - sx - m * 2 - 40) / 3;
      k.sidebar(0, 0, sx, h, { name: "Acme", top: 1, rh: 46, on: 0, items: [["home", "Home"], ["star", "Followed"], ["folder", "Projects"], ["users", "Team"], ["gear", "Settings"]] });
      k.text("Home", sx + m, 56, 30, { w: 700, n: "Title" }); k.button("New project", w - m - 172, 34, 166, 42, { f: "primary", c: "on", sz: 16.5, r: 10 });
      [["Revenue", "$48,290"], ["Projects", "18"], ["Open tasks", "42"]].forEach(function (s, i) { var x = sx + m + i * (cw + 20); k.box(x, 126, cw, 130, { f: "raised", s: "line", sw: 1.5, r: 14 }); k.text(s[0], x + 22, 160, 17, { c: "muted", n: s[0] }); k.text(s[1], x + 22, 210, 32, { w: 700, n: s[0] + " value" }); });
      k.box(sx + m, 286, w - sx - m * 2, h - 286 - m, { f: "raised", s: "line", sw: 1.5, r: 14 }); k.bars(sx + m + 26, 326, [240, 520, 460, 560, 380], 18, 34, {});
    });
    k.layer("Shade");
    k.g("Shade", { fade: [0.06, 0.14] }, function () { k.box(0, 0, w, h, { f: "bg/45", rr: k.cr }); });
    [0, 1, 2].forEach(function (i) {
      var s = spots[i], a = t[i], end = i < 2 ? t[i + 1] : 2, an = { op: [[a, 0, E.EVEN], [a + 0.03, 100]], scale: [[a, 112, E.OUT], [a + 0.08, 100]] }, q = notes[i], b, f = k.fit(texts[i], q[2] - 52, 20, { w: 600, max: 3 }), nh = 96 + f.lines.length * 27;
      if (i < 2) { an.op[1].push(E.EVEN); an.op.push([end - 0.02, 100, E.EVEN], [end, 0]); }
      k.layer("Step " + (i + 1), { shadow: 1 });
      k.g("Frame " + (i + 1), an, function () { k.box(s[0] - 6, s[1] - 6, s[2] + 12, s[3] + 12, { s: "primary", sw: 4.5, r: 16 }); k.box(s[0] - 6, s[1] - 6, s[2] + 12, s[3] + 12, { f: "primary/10", r: 16, an: { pulse: [30, 100, 0.7] } }); });
      b = { op: an.op.map(function (o) { return [Math.min(1, o[0] + (o[0] === a || o[0] === a + 0.03 ? 0.03 : 0))].concat(o.slice(1)); }), move: [[a + 0.03, 0, q[3] === "t" ? 24 : 0, E.OUT], [a + 0.12, 0, 0]] };
      if (q[3] === "l") { b.move = [[a + 0.03, 26, 0, E.OUT], [a + 0.12, 0, 0]]; }
      k.g("Note " + (i + 1), b, function () {
        if (q[3] === "t") { k.poly([[q[0] + q[4] - 14, q[1] + 1], [q[0] + q[4], q[1] - 15], [q[0] + q[4] + 14, q[1] + 1]], { f: "solid", close: 1 }); } else { k.poly([[q[0] + 1, q[1] + q[4] - 14], [q[0] - 15, q[1] + q[4]], [q[0] + 1, q[1] + q[4] + 14]], { f: "solid", close: 1 }); }
        k.box(q[0], q[1], q[2], nh, { f: "solid", s: "line", sw: 1.5, r: 16 });
        k.text(f.lines, q[0] + 26, q[1] + 36, f.size, { w: 600, f: "body", lh: 27 / f.size, mw: q[2] - 50, n: "Text" });
        k.text((i + 1) + " of 3", q[0] + 26, q[1] + nh - 36, 16.5, { c: "muted", n: "Count" });
      });
      k.g("Next button " + (i + 1), { op: b.op, move: b.move, scale: i < 2 ? [[end - 0.06, 100, E.INOUT], [end - 0.035, 92, E.OUT], [end, 100]] : null }, function () { k.button(i < 2 ? c.buttonLabel : "Done", q[0] + q[2] - 122, q[1] + nh - 58, 100, 42, { f: "primary", c: "on", sz: 16.5, r: 10 }); });
    });
    (function () {
      function at(i) { var q = notes[i], f = k.fit(texts[i], q[2] - 52, 20, { w: 600, max: 3 }), nh = 96 + f.lines.length * 27; return [q[0] + q[2] - 66, q[1] + nh - 28]; }
      var a = at(0), b = at(1);
      k.cursor([[0.14, w * 0.5, h + 40], [t[1] - 0.06, a[0], a[1]], [t[1] + 0.03, a[0], a[1]], [t[2] - 0.06, b[0], b[1]], [t[2] + 0.03, b[0], b[1]], [t[2] + 0.18, w * 0.7, h + 50]], { click: [t[1] - 0.04, t[2] - 0.04], style: "pointer" });
    })();
  });

  A({
    id: "micro-date-picker", name: "Date Range Picker", cat: "cursor-micro", tags: ["calendar", "date", "range", "travel", "booking"], move: "pop", ease: "out", style: "Micro", dur: 2.8,
    desc: "The first and the last day are clicked and a colored band grows across the weeks between them.",
    controls: [["labelText", "Label", "When are you traveling?"], ["monthName", "Month", "June"], ["startDay", "First Day", 10, 1, 30, 1], ["endDay", "Last Day", 19, 1, 30, 1], ["buttonLabel", "Button", "Show offers"]]
  }, {
    w: 620, h: 740, enter: 0.2,
    best: "Travel, rentals, holidays and report periods.",
    tip: "First Day and Last Day move the band and both clicks; their order does not matter."
  }, function (k, c, w, h) {
    var m = 44, d0 = Math.round(lim(num(c.startDay, 10), 1, 30)), d1 = Math.round(lim(num(c.endDay, 19), 1, 30)), a = Math.min(d0, d1), b = Math.max(d0, d1), cw = (w - m * 2) / 7, ch = 68, y0 = 262, first = 0, t1 = 0.34, t2 = 0.58, r0, r1, r, pos = function (d) { var p = d - 1 + first; return [m + (p % 7) * cw + cw / 2, y0 + Math.floor(p / 7) * ch + ch / 2]; }, A0 = pos(a), B0 = pos(b), row = function (d) { return Math.floor((d - 1 + first) / 7); };
    k.g("Label", { rise: [0.03, 0.18, 14] }, function () { k.text(c.labelText, m, 62, 28, { w: 700, mw: w - m * 2, n: "Text" }); });
    k.g("Field", { rise: [0.06, 0.21, 14] }, function () { k.box(m, 100, w - m * 2, 66, { f: "raised", s: "primary", sw: 2.5, r: 14 }); k.icon("cal", m + 34, 133, 26, { c: "primary" }); });
    k.g("First date", { fade: [t1 + 0.04, t1 + 0.1] }, function () { k.text(c.monthName + " " + a, m + 66, 133, 21, { w: 600, f: "body", mw: 190, n: "Text" }); });
    k.g("Last date", { fade: [t2 + 0.04, t2 + 0.1] }, function () { k.icon("right", w / 2 + 8, 133, 22, { c: "muted" }); k.text(c.monthName + " " + b, w / 2 + 40, 133, 21, { w: 600, f: "body", mw: 190, n: "Text" }); });
    k.g("Hint", { fade: [0.1, 0.22], out: [t1 + 0.01, t1 + 0.05] }, function () { k.text("Pick two days", m + 66, 133, 21, { c: "faint", f: "body", n: "Text" }); });
    k.g("Month", { rise: [0.08, 0.23, 14] }, function () { k.text(c.monthName, m + 8, 206, 20, { w: 700, mw: 260, n: "Name" }); k.icon("chevl", w - m - 52, 206, 22, { c: "muted" }); k.icon("chevr", w - m - 14, 206, 22, { c: "muted" }); });
    weekdays(k, m, 246, cw, { fade: [0.1, 0.22] });
    r0 = row(a); r1 = row(b);
    if (b > a) {
      for (r = r0; r <= r1; r++) {
        (function (r) {
          var from = r === r0 ? A0[0] : m + 4, to = r === r1 ? B0[0] : w - m - 4, at = t2 + 0.02 + (r - r0) * 0.05;
          if (to - from < 2) { return; }
          k.g("Band " + (r - r0 + 1), null, function () { k.box(from, y0 + r * ch + ch / 2 - 25, to - from, 50, { f: "primary/24", r: r === r0 || r === r1 ? 4 : 12, an: { growX: [at, at + 0.1, "l"] } }); });
        })(r);
      }
    }
    k.g("First day mark", { pop: [t1, t1 + 0.1, 30] }, function () { k.dot(A0[0], A0[1], 27, { f: "primary" }); });
    if (b > a) { k.g("Last day mark", { pop: [t2, t2 + 0.1, 30] }, function () { k.dot(B0[0], B0[1], 27, { f: "primary" }); }); }
    monthGrid(k, m, y0, cw, ch, first, 30, b > a ? [a, b] : [a], 19.5, 0.1);
    [[a, A0, t1]].concat(b > a ? [[b, B0, t2]] : []).forEach(function (q, i) {
      k.g("Day " + (i + 1), { fade: [0.14, 0.26], out: [q[2] + 0.01, q[2] + 0.05] }, function () { k.text(String(q[0]), q[1][0], q[1][1], 19.5, { al: "c", w: 500, n: "Number" }); });
      k.g("Day " + (i + 1) + " picked", { fade: [q[2] + 0.01, q[2] + 0.05] }, function () { k.text(String(q[0]), q[1][0], q[1][1], 19.5, { al: "c", w: 600, c: "on", f: "body", n: "Number" }); });
    });
    k.g("Button", { rise: [t2 + 0.14, t2 + 0.3, 24] }, function () { k.button(c.buttonLabel, m, h - m - 62, w - m * 2, 62, { f: "primary", c: "on", sz: 20, r: 14 }); });
    k.cursor([[0.14, w * 0.9, h + 30], [t1 - 0.02, A0[0] + 8, A0[1] + 12], [t1 + 0.08, A0[0] + 8, A0[1] + 12], [t2 - 0.02, B0[0] + 8, B0[1] + 12], [t2 + 0.16, B0[0] + 8, B0[1] + 12], [t2 + 0.36, w + 40, h * 0.7]], { click: b > a ? [t1, t2] : [t1], style: "pointer" });
  });

  A({
    id: "micro-like-counter", name: "Like Button", cat: "cursor-micro", tags: ["like", "heart", "counter", "favorite", "social"], move: "pop", ease: "bounce", style: "Micro", pop: true, dur: 1.8,
    desc: "A tap fills the heart, a ring and sparks burst out of it, and the number next to it rolls up by one.",
    controls: [["countText", "Count", "1,283"], ["labelText", "Label", "likes"], ["iconName", "Symbol", ["heart", "star", "thumb"]]]
  }, {
    w: 560, h: 220, card: { r: "pill" }, enter: 0.24, pad: 160,
    best: "Social features, communities and little moments of joy.",
    tip: "Type the number before the tap; the template adds one. Try it on top of a photo with a transparent background."
  }, function (k, c, w, h) {
    var cx = 112, cy = h / 2, at = 0.4, ic = String(c.iconName), col = ic === "star" ? "warning" : (ic === "thumb" ? "primary" : "danger"), n = amount(c.countText, 1283), next = like(c.countText, n + 1), sz = 72, i, nw = Math.max(k.width(c.countText, sz, { w: 800 }), k.width(next, sz, { w: 800 }));
    nw = Math.min(250, nw);
    k.g("Empty symbol", { fade: [0.08, 0.2], scale: [[at - 0.06, 100, E.INOUT], [at, 80, E.OUT], [at + 0.04, 0]] }, function () { k.icon(ic, cx, cy, 92, { c: "muted/60" }); });
    k.g("Burst ring", { op: [[at, 0, E.EVEN], [at + 0.02, 100, E.OUT], [at + 0.28, 0]], scale: [[at, 30, E.OUT], [at + 0.28, 100]] }, function () { k.dot(cx, cy, 92, { s: col, sw: 8 }); });
    for (i = 0; i < 10; i++) { (function (i) { var g = Math.PI * 2 * i / 10 + 0.3, r = i % 2 ? 118 : 96; k.g("Spark " + (i + 1), { move: [[at + 0.02, 0, 0, E.OUT], [at + 0.3, Math.cos(g) * r, Math.sin(g) * r]], op: [[at + 0.02, 0, E.EVEN], [at + 0.04, 100, E.EVEN], [at + 0.18, 100, E.IN], [at + 0.34, 0]] }, function () { k.dot(cx, cy, i % 2 ? 5.5 : 8, { f: ["warning", col, "secondary", "pink", "success"][i % 5] }); }); })(i); }
    k.g("Filled symbol", { scale: [[at + 0.02, 0, E.BACK], [at + 0.24, 100]], op: [[at + 0.02, 0, E.EVEN], [at + 0.03, 100]] }, function () { k.icon(ic, cx, cy, 96, { c: col }); });
    k.layer("Number", { clip: [[0, 190, cy - 52, 360, 104]] });
    k.g("Number before", { fade: [0.12, 0.26], move: [[at + 0.08, 0, 0, E.INOUT], [at + 0.26, 0, -96]] }, function () { k.text(c.countText, 200, cy, sz, { w: 800, mw: 250, n: "Text" }); });
    k.g("Number after", { move: [[at + 0.08, 0, 96, E.INOUT], [at + 0.26, 0, 0]], op: [[at + 0.07, 0, E.EVEN], [at + 0.08, 100]] }, function () { k.text(next, 200, cy, sz, { w: 800, mw: 250, n: "Text" }); });
    k.layer("Label");
    k.g("Label", { fade: [0.16, 0.3] }, function () { k.text(c.labelText, 200 + nw + 18, cy + 12, 27, { c: "muted", mw: w - 236 - nw, n: "Text" }); });
    k.g("Plus one", { rise: [at + 0.1, at + 0.24, 30], out: [at + 0.38, at + 0.5] }, function () { k.text("+1", cx + 62, cy - 62, 30, { w: 800, c: col, al: "c", n: "Text" }); });
    k.cursor([[0.1, cx + 150, h + 60], [at - 0.03, cx + 14, cy + 22], [at + 0.16, cx + 14, cy + 22], [at + 0.44, cx + 190, h + 70]], { click: at, style: "pointer", ring: 0 });
  });

  A({
    id: "micro-password-strength", name: "Password Strength", cat: "cursor-micro", tags: ["password", "security", "strength", "form", "validation"], move: "pop", ease: "out", style: "Micro", dur: 2.6,
    desc: "While a password is typed, the bar climbs from red to green and the rules below are ticked off.",
    controls: [["labelText", "Label", "Choose a password"], ["rulesList", "Rules", "At least 8 characters, One number, One symbol"], ["strongText", "Result", "Strong password"]]
  }, {
    w: 760, h: 480, enter: 0.22,
    best: "Security messages and sign-up flows.",
    tip: "Write up to three rules, separated by commas; they are ticked in that order while the bar grows."
  }, function (k, c, w, h) {
    var m = 48, rules = parts(c.rulesList, 3, []), seg = (w - m * 2 - 36) / 4, ts = [0.28, 0.42, 0.54, 0.68], cols = ["danger", "warning", "secondary", "success"], words = ["Weak", "Fair", "Good", c.strongText], y = 246;
    k.g("Label", { rise: [0.04, 0.2, 14] }, function () { k.text(c.labelText, m, 70, 29, { w: 700, mw: w - m * 2, n: "Text" }); });
    k.g("Field", { rise: [0.07, 0.23, 14] }, function () { k.box(m, 112, w - m * 2, 84, { f: "raised", s: "primary", sw: 2.5, r: 16 }); k.icon("lock", m + 42, 154, 30, { c: "muted" }); k.text("\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022", m + 82, 154, 34, { fx: { do: "type", at: [0.22, 0.7] }, ls: 60, n: "Dots" }); k.icon("eye", w - m - 40, 154, 27, { c: "faint" }); });
    k.g("Bar track", { fade: [0.12, 0.26] }, function () { [0, 1, 2, 3].forEach(function (i) { k.box(m + i * (seg + 12), y, seg, 12, { f: "raised2", r: "pill" }); }); });
    ts.forEach(function (t, s) {
      k.g("Bar " + (s + 1), { op: s < 3 ? [[t, 0, E.EVEN], [t + 0.01, 100, E.EVEN], [ts[s + 1] + 0.05, 100, E.EVEN], [ts[s + 1] + 0.06, 0]] : [[t, 0, E.EVEN], [t + 0.01, 100]] }, function () { var i; for (i = 0; i <= s; i++) { k.box(m + i * (seg + 12), y, seg, 12, { f: cols[s], r: "pill", an: i === s ? { growX: [t, t + 0.1, "l"] } : null }); } });
      k.g("Rating " + (s + 1), { op: s < 3 ? [[t, 0, E.EVEN], [t + 0.03, 100, E.EVEN], [ts[s + 1], 100, E.EVEN], [ts[s + 1] + 0.03, 0]] : [[t + 0.02, 0, E.EVEN], [t + 0.05, 100]] }, function () { k.text(words[s], w - m, y + 40, 18.5, { w: 600, f: "body", al: "r", mw: 320, n: "Text" }); });
    });
    k.g("Strength label", { fade: [0.14, 0.28] }, function () { k.text("Strength", m, y + 40, 18.5, { c: "muted", n: "Text" }); });
    k.list(rules, "Rule", { at: 0.16, step: 0.03, len: 0.18, d: 14 }, function (s, i) { var yy = 342 + i * 42, a = ts[i + 1] || ts[3]; k.dot(m + 13, yy, 12, { s: "muted/60", sw: 2.5 }); k.dot(m + 13, yy, 13, { f: "success", an: { pop: [a, a + 0.1, 20] } }); k.poly([[m + 7, yy + 1], [m + 11, yy + 5], [m + 20, yy - 5]], { s: "white", sw: 3, an: { draw: [a + 0.03, a + 0.12] } }); k.text(s, m + 42, yy, 19, { mw: w - m * 2 - 50, n: "Text" }); });
    k.g("Shield", { pop: [0.78, 0.94, 30] }, function () { k.dot(w - m - 42, 384, 42, { f: "success/18" }); k.icon("shield", w - m - 42, 384, 44, { c: "success", sw: 2.2 }); });
  });

  A({
    id: "micro-color-swatch", name: "Pick a Theme Color", cat: "cursor-micro", tags: ["color", "theme", "swatch", "customize", "brand"], move: "pop", ease: "out", style: "Micro", dur: 2.4,
    desc: "One of six color dots is clicked and the button, switch and chart next to it change color with it.",
    controls: [["labelText", "Label", "Accent color"], ["pickNumber", "Pick", 3, 2, 6, 1], ["buttonLabel", "Button", "Get started"]]
  }, {
    w: 900, h: 480, enter: 0.22,
    best: "Customizing, white-label products and design tools.",
    tip: "Pick chooses the dot that is clicked, counted from the left. The first dot is always your brand color."
  }, function (k, c, w, h) {
    var m = 44, lw = 400, cols = ["primary", "secondary", "s3", "s4", "s5", "success"], p = Math.round(lim(num(c.pickNumber, 3), 2, 6)) - 1, at = 0.44, px = lw + 40, pw = w - px - m;
    function dot(i) { return [m + 40 + (i % 3) * 110, 206 + Math.floor(i / 3) * 110]; }
    function sample(col) {
      k.box(px + 32, m + 34, 150, 20, { f: col, r: "pill" });
      k.button(c.buttonLabel, px + 32, h - m - 92, pw - 64, 60, { f: col, c: col === "primary" ? "on" : "white", sz: 19, r: 13 });
      k.toggle(px + pw - 98, m + 26, 66, 36, null, false); k.box(px + pw - 98, m + 26, 66, 36, { f: col, r: "pill" }); k.dot(px + pw - 50, m + 44, 13.5, { f: "white" });
      [0.42, 0.6, 0.5, 0.78, 0.66, 1].forEach(function (v, i) { var bw = (pw - 64) / 6, bh = 150 * v; k.box(px + 32 + i * bw, h - m - 122 - bh, bw * 0.64, bh, { f: col + (i === 5 ? "" : "/55"), r: 8 }); });
    }
    k.g("Label", { rise: [0.04, 0.2, 14] }, function () { k.text(c.labelText, m, 78, 31, { w: 700, mw: lw - m, n: "Text" }); k.text("Applies everywhere", m, 120, 18, { c: "muted", n: "Line" }); });
    k.list(cols, "Dot", { at: 0.08, step: 0.03, len: 0.16, in: "pop", d: 30 }, function (f, i) { k.dot(dot(i)[0], dot(i)[1], 32, { f: f }); });
    k.g("Ring", { fade: [0.18, 0.28], move: [[at, 0, 0, E.OUT], [at + 0.12, dot(p)[0] - dot(0)[0], dot(p)[1] - dot(0)[1]]] }, function () { k.dot(dot(0)[0], dot(0)[1], 43, { s: "text", sw: 4 }); });
    k.g("Example", { right: [0.08, 0.26, 40] }, function () { k.box(px, m, pw, h - m * 2, { f: "raised", s: "line", sw: 1.5, r: 20 }); });
    k.g("Example before", { fade: [0.16, 0.3], out: [at + 0.06, at + 0.16] }, function () { sample("primary"); });
    k.layer("After");
    k.g("Example after", { fade: [at + 0.04, at + 0.16] }, function () { sample(cols[p]); });
    k.cursor([[0.18, lw, h + 40], [at - 0.02, dot(p)[0] + 8, dot(p)[1] + 12], [at + 0.16, dot(p)[0] + 8, dot(p)[1] + 12], [at + 0.36, lw - 10, h + 40]], { click: at, style: "pointer" });
  });

  A({
    id: "micro-tag-input", name: "Typing Tags", cat: "cursor-micro", tags: ["tags", "chips", "input", "labels", "typing"], move: "pop", ease: "out", style: "Micro", dur: 2.6,
    desc: "Words are typed into a field and snap into colored tags one after another.",
    controls: [["labelText", "Label", "Topics"], ["tagsList", "Tags", "Design, Launch, Video"], ["hintText", "Hint", "Press Enter after each word"]]
  }, {
    w: 860, h: 300, enter: 0.22,
    best: "Editors, note apps and anything people organize themselves.",
    tip: "Up to four short tags, separated by commas. The space they need is worked out for you."
  }, function (k, c, w, h) {
    var m = 44, tags = parts(c.tagsList, 4, []), n = Math.max(1, tags.length), a0 = 0.2, step = 0.66 / n, x = m + 22, tone = ["primary", "s3", "secondary", "s5"], y = 160, xs = [], sz = 23;
    k.g("Label", { rise: [0.04, 0.2, 14] }, function () { k.text(c.labelText, m, 66, 28, { w: 700, mw: w - m * 2, n: "Text" }); });
    k.g("Field", { rise: [0.07, 0.23, 14] }, function () { k.box(m, 112, w - m * 2, 96, { f: "raised", s: "primary", sw: 2.5, r: 18 }); });
    tags.forEach(function (s, i) {
      var tw = Math.min(260, k.width(s, sz, { w: 600 })) + 72, a = a0 + i * step, b = a + step * 0.66;
      xs.push(x);
      k.g("Typed word " + (i + 1), { op: [[a - 0.001, 0, E.HOLD], [a, 100, E.HOLD], [b, 0]] }, function () { k.text(s, x + 22, y, sz, { w: 600, f: "body", mw: 260, fx: { do: "type", at: [a, b - 0.02] }, n: "Text" }); });
      k.g("Tag " + (i + 1), { pop: [b, b + 0.1, 70] }, function () { k.box(x, y - 27, tw, 54, { f: tone[i] + "/24", s: tone[i] + "/70", sw: 2, r: "pill" }); k.text(s, x + 22, y, sz, { w: 600, f: "body", mw: 260, n: "Text" }); k.icon("x", x + tw - 26, y, 17, { c: "muted", sw: 2.6 }); });
      x += tw + 14;
    });
    k.g("Hint", { fade: [0.14, 0.28] }, function () { k.text(c.hintText, m + 2, 246, 18, { c: "faint", mw: w - m * 2, n: "Text" }); });
    k.g("Caret", { fade: [a0 + 0.66, a0 + 0.68] }, function () { if (x < w - m - 30) { k.caret(x + 12, y, 34, {}); } });
  });

  A({
    id: "micro-otp-code", name: "One-Time Code", cat: "cursor-micro", tags: ["code", "verification", "2fa", "login", "security"], move: "pop", ease: "out", style: "Micro", pop: true, dur: 2.6,
    desc: "Six digits drop into their boxes one by one, all boxes turn green and the check is done.",
    controls: [["headline", "Headline", "Enter your code"], ["lineText", "Line", "We sent it to your phone"], ["codeText", "Code", "482915"], ["doneText", "Result", "Verified"]]
  }, {
    w: 800, h: 440, enter: 0.22,
    best: "Security features and login stories.",
    tip: "Four to six digits work. Let the green flash land together with a soft success sound."
  }, function (k, c, w, h) {
    var d = String(c.codeText || "").replace(/\s/g, "").slice(0, 6).split(""), n = Math.max(1, d.length), bw = 96, gap = 18, x0 = w / 2 - (n * bw + (n - 1) * gap) / 2, y = 176, a0 = 0.24, st = 0.42 / n, ok = 0.74;
    if (!d.length) { d = ["0"]; }
    k.g("Headline", { rise: [0.04, 0.2, 14] }, function () { k.text(c.headline, w / 2, 74, 34, { w: 700, al: "c", mw: w - 100, n: "Text" }); k.text(c.lineText, w / 2, 120, 19.5, { c: "muted", al: "c", mw: w - 100, n: "Line" }); });
    d.forEach(function (s, i) {
      var x = x0 + i * (bw + gap), a = a0 + i * st;
      k.g("Box " + (i + 1), { rise: [0.08 + i * 0.015, 0.24 + i * 0.015, 18] }, function () { k.box(x, y, bw, 118, { f: "raised", s: "line", sw: 2, r: 18 }); });
      k.g("Active " + (i + 1), { op: [[a - st * 0.6, 0, E.EVEN], [a - st * 0.4, 100, E.EVEN], [a + st * 0.4, 100, E.EVEN], [a + st * 0.6, 0]] }, function () { k.box(x, y, bw, 118, { s: "primary", sw: 4, r: 18 }); });
      k.g("Green " + (i + 1), { fade: [ok + i * 0.012, ok + 0.05 + i * 0.012], move: [[ok + i * 0.012, 0, 0, E.OUT], [ok + 0.05 + i * 0.012, 0, -10, E.INOUT], [ok + 0.14 + i * 0.012, 0, 0]] }, function () { k.box(x, y, bw, 118, { f: "success/18", s: "success", sw: 4, r: 18 }); });
      k.g("Digit " + (i + 1), { drop: [a, a + 0.09, 36] }, function () { k.text(s, x + bw / 2, y + 59, 58, { w: 700, al: "c", f: "mono", n: "Text" }); });
    });
    k.g("Hint", { fade: [0.18, 0.3], out: [ok, ok + 0.04] }, function () { k.text("No code? Send it again", w / 2, 354, 19, { c: "faint", al: "c", n: "Text" }); });
    k.g("Result", { pop: [ok + 0.08, ok + 0.22, 50] }, function () { k.pill(c.doneText, w / 2, 354, 23, { al: "c", f: "success", c: "white", icon: "check" }); });
  });

  A({
    id: "micro-skeleton-load", name: "Loading to Content", cat: "cursor-micro", tags: ["loading", "skeleton", "shimmer", "content", "card"], move: "pop", ease: "out", style: "Micro", dur: 2.6,
    desc: "Gray placeholder shapes shimmer while the page loads, then the real photo, title and text appear in their place.",
    controls: [["titleText", "Title", "Five ways to plan a calm launch"], ["bodyText", "Text", "A short guide for small teams who want fewer meetings and better releases."], ["authorText", "Author", "Priya Shah, 4 min read"]]
  }, {
    w: 900, h: 460, enter: 0.18,
    best: "Speed stories: it loads, and it is there.",
    tip: "Move the end of the loading part by dragging the keys of the gray shapes. Shorter loading feels faster."
  }, function (k, c, w, h) {
    var m = 36, ph = h - m * 2, tx = m + ph + 36, tw = w - tx - m, on = 0.56, gone = { op: [[0.02, 0, E.EVEN], [0.1, 100, E.EVEN], [on, 100, E.EVEN], [on + 0.09, 0]] };
    k.g("Gray shapes", gone, function () { k.box(m, m, ph, ph, { f: "raised2", r: 18 }); k.bars(tx, m + 24, [tw * 0.96, tw * 0.62], 32, 18, {}); k.bars(tx, m + 156, [tw, tw * 0.94, tw * 0.7], 17, 17, {}); k.dot(tx + 26, h - m - 34, 26, { f: "raised2" }); k.box(tx + 70, h - m - 43, 190, 18, { f: "raised2", r: "pill" }); });
    k.layer("Shimmer", { clip: [[0, m, m, w - m * 2, ph]] });
    [0, 1].forEach(function (i) { k.g("Shimmer " + (i + 1), { move: [[0.06 + i * 0.24, 0, 0, E.INOUT], [0.3 + i * 0.24, w + 420, 0]], op: gone.op }, function () { k.poly([[-300, h + 10], [-170, -10], [-20, -10], [-150, h + 10]], { f: k.pal.light ? "white/45" : "white/9", close: 1 }); }); });
    k.layer("Content");
    k.g("Photo", { fade: [on + 0.02, on + 0.14], scale: [[on + 0.02, 104, E.OUT], [on + 0.24, 100]] }, function () { k.photo(m, m, ph, ph, { r: 18 }); });
    k.g("Title", { rise: [on + 0.05, on + 0.22, 14] }, function () { k.title(c.titleText, tx, m + 66, tw, 40, { max: 2 }); });
    k.g("Text", { rise: [on + 0.08, on + 0.25, 14] }, function () { k.para(c.bodyText, tx, m + 164, tw, 21, { c: "muted", max: 3, lh: 1.5, n: "Text" }); });
    k.g("Author", { rise: [on + 0.11, on + 0.28, 14] }, function () { k.avatar(tx + 26, h - m - 34, 26, 2); k.text(c.authorText, tx + 70, h - m - 34, 19, { w: 600, f: "body", mw: tw - 80, n: "Text" }); });
  });
});
