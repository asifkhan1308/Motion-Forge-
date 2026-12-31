/*
 * What is inside the UI window and device mockup templates.
 * Drawn with the kit in core/saas-parts.js: card pixels, origin top left,
 * motion times as fractions of the template's length.
 */
(function (root, factory) {
  factory(typeof window !== "undefined" && window.document ? window.MF.saasParts : require("../saas-parts.js"));
})(this, function (P) {
  "use strict";

  var D = P.define, E = P.EASE;

  /* A small product dashboard, reused inside device frames. at: when it starts to fill in. */
  function dashboard(k, x, y, w, h, o) {
    var m = o.m || 24, cw, at = o.at == null ? 0.3 : o.at, top = y + m;
    k.g(o.n || "Dashboard header", { rise: [at, at + 0.2, 14] }, function () {
      k.text(o.title || "Overview", x + m, top + 12, o.tz || 26, { w: 700, mw: w * 0.5, n: "Page title" });
      k.pill(o.range || "Last 30 days", x + w - m, top + 12, o.ps || 14, { al: "r", f: "raised", s: "line", c: "muted", icon: "cal" });
    });
    cw = (w - m * 2 - 32) / 3;
    k.list(o.stats || [["Revenue", "$48,290", "+12%"], ["Active users", "9,184", "+8%"], ["Churn", "1.4%", "-0.3%"]], "Stat card", { at: at + 0.06, step: 0.05, len: 0.24, d: 18 }, function (s, i, a) {
      k.stat(x + m + i * (cw + 16), top + 44, cw, o.sh || 104, s[0], s[1], cw > 170 ? s[2] : null, { at: a, sz: o.vs || 28, lsz: o.ls || 15 });
    });
    k.g("Chart panel", { rise: [at + 0.14, at + 0.38, 18] }, function () {
      var cy = top + 44 + (o.sh || 104) + 16, ch = y + h - m - cy;
      k.box(x + m, cy, w - m * 2, ch, { f: "raised", s: "line", sw: 1.5, r: 12 });
      k.text(o.chart || "Revenue", x + m + 20, cy + 26, o.ls ? o.ls + 1 : 16, { w: 600, n: "Chart title" });
      k.rules(x + m + 20, cy + 52, w - m * 2 - 40, ch - 76, 3);
      k.lineChart(x + m + 20, cy + 52, w - m * 2 - 40, ch - 76, [18, 26, 23, 38, 34, 52, 49, 68, 84], { at: at + 0.22, len: 0.45, sw: 3.5, min: 0 });
    });
  }

  D("ui-browser-pop", {
    w: 1040, h: 650, dur: 2.2, enter: 0.36,
    best: "Opening shot of a product tour: the app window arrives and fills itself in.",
    tip: "Type your real address in URL Bar. To show your own product, drop a screenshot into the precomp above the Shapes layer."
  }, function (k, c, w, h) {
    k.g("Browser bar", null, function () { k.chrome(0, 0, w, 54, { url: c.urlText }); });
    k.g("Sidebar", { left: [0.16, 0.4, 26] }, function () {
      k.sidebar(0, 55, 212, h - 55, { name: "Acme", on: 1, items: [["home", "Home"], ["target", "Roadmap"], ["inbox", "Inbox"], ["chart", "Reports"], ["users", "Team"], ["gear", "Settings"]] });
    });
    k.g("Page header", { rise: [0.22, 0.44, 18] }, function () {
      k.text("Roadmap", 248, 100, 30, { w: 700, n: "Page title" });
      k.text("18 items · updated just now", 248, 134, 16, { c: "muted", n: "Summary" });
      k.button("New item", w - 176, 88, 140, 44, { icon: "plus", sz: 16 });
    });
    k.list([
      ["success", "Single sign-on for teams", "Shipped", "success", 0], ["primary", "Realtime comments", "In progress", "primary", 1],
      ["primary", "Usage-based billing", "In progress", "primary", 2], ["warning", "Mobile push alerts", "In review", "warning", 3], ["muted", "Audit log export", "Planned", "muted", 4]
    ], "Roadmap row", { at: 0.32, step: 0.055, len: 0.26 }, function (r, i, a, b) {
      var y = 168 + i * 90;
      k.box(248, y, w - 284, 76, { f: "raised", s: "line", sw: 1.5, r: 12 });
      k.dot(282, y + 38, 11, { s: r[0], sw: 3 });
      if (i === 0) { k.poly([[277, y + 38], [281, y + 42], [288, y + 34]], { s: r[0], sw: 2.5 }); }
      k.text(r[1], 310, y + 30, 19, { w: 600, mw: 360, n: "Title" });
      k.text("Core platform · Q" + (1 + i % 4), 310, y + 54, 14.5, { c: "muted", n: "Detail" });
      k.pill(r[2], w - 112, y + 38, 14.5, { al: "r", f: r[3] + "/18", c: r[3], n: "Status" });
      k.avatar(w - 72, y + 38, 18, r[4]);
    });
  });

  D("ui-split-screen", {
    w: 1100, h: 620, dur: 2, enter: 0.36,
    best: "Before-and-after moments: the messy old way against your product.",
    tip: "Divider Position sets where the two halves meet. Swap either side for your own screenshots inside the precomp."
  }, function (k, c, w, h) {
    var sx = w * (Number(c.splitPos) || 50) / 100, r = k.cr;
    k.g("Before view", { fade: [0, 0.2] }, function () {
      var i, j;
      k._corners(0, 0, w, 62, [r, r, 0, 0], { f: "raised" }, true);
      for (i = 0; i < 7; i++) { k.line(0, 62 + i * 80, w, 62 + i * 80, { s: "line", sw: 1.5, cap: 1 }); }
      for (j = 1; j < 9; j++) { k.line(j * 122, 62, j * 122, h, { s: "line", sw: 1.5, cap: 1 }); }
      for (i = 0; i < 6; i++) {
        for (j = 0; j < 8; j++) {
          if ((i * 3 + j * 5) % 4 !== 3) { k.box(j * 122 + 16, 94 + i * 80, 40 + ((i * 37 + j * 53) % 50), 13, { f: "raised2", r: "pill" }); }
        }
      }
      k.box(122, 222, 122, 80, { s: "danger", sw: 3, rr: 0 });
      k.box(366, 382, 122, 80, { f: "danger/14", rr: 0 });
      k.text("Q3_report_FINAL_v7.xlsx", 26, 32, 18, { c: "muted", w: 600, n: "File name" });
      k.text("#REF!", 305, 422, 19, { c: "danger", al: "c", w: 700, n: "Error" });
      k.text("???", 183, 262, 19, { c: "danger", al: "c", w: 700, n: "Error" });
    });
    k.layer("After view", { clip: [[0.12, w, 0, 0, h], [0.62, sx, 0, w - sx, h, E.INOUT]] });
    k.g("After backdrop", null, function () { k.box(0, 0, w, h, { f: "solid", rr: r }); });
    k.g("After view", null, function () {
      var x = sx + 34, ww = w - sx - 68, half = (ww - 18) / 2;
      k.text("Quarterly report", x, 52, 26, { w: 700, mw: ww - 110, n: "Title" });
      k.pill("Live", x + ww, 52, 14, { al: "r", f: "success/18", c: "success", dot: "success" });
      k.box(x, 94, half, 128, { f: "raised", s: "line", sw: 1.5, r: 12 });
      k.box(x + half + 18, 94, half, 128, { f: "raised", s: "line", sw: 1.5, r: 12 });
      k.text("Revenue", x + 22, 124, 16, { c: "muted", n: "Label" });
      k.text("$1.24M", x + 22, 176, 36, { w: 700, mw: half - 40, n: "Value" });
      k.text("Margin", x + half + 40, 124, 16, { c: "muted", n: "Label" });
      k.text("71%", x + half + 40, 176, 36, { w: 700, mw: half - 40, n: "Value" });
      k.box(x, 240, ww, 300, { f: "raised", s: "line", sw: 1.5, r: 12 });
      k.text("Growth by month", x + 22, 270, 16, { w: 600, n: "Chart title" });
    });
    k.g("After chart", null, function () {
      k.barChart(sx + 56, 300, w - sx - 112, 190, [34, 42, 40, 56, 63, 78, 92], { at: 0.4, step: 0.035, len: 0.3, hi: 6, labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul"] });
    });
    k.layer("Divider", { shadow: 1 });
    k.g("Divider", { move: [[0.12, w - sx, 0], [0.62, 0, 0]], fade: [0.1, 0.16] }, function () {
      k.box(sx - 2, 0, 4, h, { f: c.dividerGlow === false ? "text" : "primary", rr: 0 });
      k.dot(sx, h / 2, 27, { f: c.dividerGlow === false ? "text" : "primary" });
      k.poly([[sx - 6, h / 2 - 8], [sx - 14, h / 2], [sx - 6, h / 2 + 8]], { s: c.dividerGlow === false ? "solid" : "on", sw: 3.5 });
      k.poly([[sx + 6, h / 2 - 8], [sx + 14, h / 2], [sx + 6, h / 2 + 8]], { s: c.dividerGlow === false ? "solid" : "on", sw: 3.5 });
    });
    k.g("Before label", { pop: [0.62, 0.84] }, function () { k.pill(c.leftLabel, 28, h - 40, 18, { f: "ink/82", c: "white" }); });
    k.g("After label", { pop: [0.68, 0.9] }, function () { k.pill(c.rightLabel, w - 28, h - 40, 18, { al: "r", f: "primary", c: "on" }); });
  });

  D("ui-mobile-desktop", {
    w: 1160, h: 690, card: null, dur: 2.2, enter: 0.3,
    best: "Showing that your product works everywhere: the desktop app with its phone version in front.",
    tip: "Phone Offset nudges the phone up or down. Stagger Delay is the gap between the two devices."
  }, function (k, c, w, h) {
    var ww = 1000, wh = 620, gap = Math.min(0.3, (Number(c.stagger) || 0.14)), px = w - 292, py = 86 + (Number(c.overlap) || 0) * 0.5, s;
    k.g("Desktop window", null, function () {
      k.box(0, 0, ww, wh, { f: "solid", s: "edge", sw: 2, rr: k.cr });
      k.chrome(0, 0, ww, 52, { url: "app.acme.co" });
    });
    k.g("Sidebar", { left: [0.14, 0.36, 22] }, function () { k.sidebar(0, 53, 196, wh - 53, { items: [["home", "Overview"], ["chart", "Reports"], ["users", "Customers"], ["card", "Billing"], ["gear", "Settings"]] }); });
    dashboard(k, 196, 53, ww - 196, wh - 53, { at: 0.2 });
    k.layer("Phone", { shadow: 1 });
    k.g("Phone", { rise: [0.12 + gap, 0.42 + gap, 90] }, function () {
      s = k.phone(px, py, 280, 580);
      k.text("Today", s.x + 20, s.top + 24, 24, { w: 700, n: "Screen title" });
      k.avatar(s.x + s.w - 34, s.top + 24, 15, 2);
      k.box(s.x + 16, s.top + 54, s.w - 32, 112, { f: "primary", r: 16 });
      k.text("Revenue", s.x + 34, s.top + 80, 14.5, { c: "on/75", n: "Card label" });
      k.text("$48,290", s.x + 34, s.top + 114, 30, { w: 700, c: "on", fx: { do: "count", at: [0.34 + gap, 0.76 + gap] }, n: "Card value" });
      k.text("+12% this month", s.x + 34, s.top + 146, 13.5, { c: "on/75", n: "Card detail" });
      k.barChart(s.x + 20, s.top + 186, s.w - 40, 96, [30, 48, 40, 62, 55, 80, 96], { at: 0.4 + gap, len: 0.24, step: 0.02, hi: 6 });
      [["success", "check", "Payment received", "$420"], ["info", "user", "New customer", "Maya"], ["warning", "bell", "Plan renews", "2 days"]].forEach(function (r, i) {
        var y = s.top + 320 + i * 54;
        k.box(s.x + 20, y - 18, 36, 36, { f: r[0] + "/20", r: 10 });
        k.icon(r[1], s.x + 38, y, 18, { c: r[0] });
        k.text(r[2], s.x + 68, y, 14.5, { w: 600, mw: 112, n: r[2] });
        k.text(r[3], s.x + s.w - 20, y, 14, { c: "muted", al: "r", n: "Amount" });
      });
    });
  });

  D("ui-macbook-open", {
    w: 1180, h: 700, card: null, dur: 2.2, enter: 0.42,
    best: "A hero shot of a web app on a laptop, for landing pages and launch films.",
    tip: "Hinge Angle is how far the screen tips back before it settles. App Title names the window."
  }, function (k, c, w, h) {
    var s;
    k.g("Laptop", null, function () { s = k.laptop(0, 0, w, h); });
    k.g("App bar", { fade: [0.12, 0.3] }, function () {
      k.text(c.urlText, s.x + s.w / 2, s.y + 26, 16, { c: "muted", al: "c", w: 600, mw: 420, n: "App title" });
      k.line(s.x, s.y + 48, s.x + s.w, s.y + 48, { s: "line", sw: 1.5, cap: 1 });
      ["#FF5F56", "#FFBD2E", "#27C93F"].forEach(function (col, i) { k.dot(s.x + 28 + i * 20, s.y + 25, 6.5, { f: col }); });
    });
    k.g("Sidebar", { left: [0.18, 0.4, 22] }, function () { k.sidebar(s.x, s.y + 49, 190, s.h - 49, { name: "Studio", rr: 12, items: [["grid", "Projects"], ["chart", "Insights"], ["users", "People"], ["folder", "Files"], ["gear", "Settings"]] }); });
    dashboard(k, s.x + 190, s.y + 49, s.w - 190, s.h - 49, { at: 0.24, title: "Projects", range: "This quarter", stats: [["Active", "24", "+4"], ["On time", "92%", "+6%"], ["Hours saved", "318", "+41"]], chart: "Work completed", m: 22 });
  });

  D("ui-iphone-tilt", {
    w: 430, h: 880, card: null, dur: 2.2, enter: 0.38,
    best: "Mobile app showcases and app store clips.",
    tip: "Works well as a trio: duplicate it twice, offset the start times and set Yaw Sweep to opposite values."
  }, function (k, c, w, h) {
    var s;
    k.g("Phone", null, function () { s = k.phone(0, 0, w, h); });
    k.g("Screen header", { rise: [0.2, 0.42, 16] }, function () {
      k.text("Good morning", s.x + 28, s.top + 22, 17, { c: "muted", n: "Greeting" });
      k.text(c.headline, s.x + 28, s.top + 56, 32, { w: 700, mw: s.w - 110, n: "Screen title" });
      k.avatar(s.x + s.w - 48, s.top + 42, 22, 1);
    });
    k.g("Sync card", { pop: [0.28, 0.54, 90] }, function () {
      k.box(s.x + 24, s.top + 104, s.w - 48, 214, { f: "primary", r: 24 });
      k.dot(s.x + s.w / 2, s.top + 188, 46, { f: "on/14" });
      k.arc(s.x + s.w / 2, s.top + 188, 46, 0, 100, { s: "on", sw: 6, an: { draw: [0.36, 0.8, E.INOUT] } });
      k.icon("cloud", s.x + s.w / 2, s.top + 188, 40, { c: "on" });
      k.text("Everything is in sync", s.x + s.w / 2, s.top + 268, 19, { w: 700, c: "on", al: "c", n: "Status" });
      k.text("3 devices · just now", s.x + s.w / 2, s.top + 294, 15, { c: "on/75", al: "c", n: "Status detail" });
    });
    k.list([["phone", "This phone", "Synced", "success"], ["image", "Camera roll", "1,204 items", "info"], ["file", "Documents", "86 files", "warning"], ["lock", "Passwords", "Locked", "violet"]], "Sync row", { at: 0.42, step: 0.05, len: 0.24, d: 22 }, function (r, i) {
      var y = s.top + 338 + i * 80;
      k.box(s.x + 24, y, s.w - 48, 68, { f: "raised", r: 18 });
      k.box(s.x + 38, y + 14, 40, 40, { f: r[3] + "/20", r: 12 });
      k.icon(r[0], s.x + 58, y + 34, 21, { c: r[3] });
      k.text(r[1], s.x + 94, y + 34, 17, { w: 600, n: r[1] });
      k.text(r[2], s.x + s.w - 42, y + 34, 14.5, { c: "muted", al: "r", n: "Detail" });
    });
    k.g("Tab bar", { rise: [0.3, 0.5, 30] }, function () {
      ["home", "search", "bell", "user"].forEach(function (n, i) { k.icon(n, s.x + s.w * (0.17 + i * 0.22), s.y + s.h - 48, 26, { c: i === 0 ? "primary" : "muted" }); });
      k.box(s.x + s.w / 2 - 62, s.y + s.h - 14, 124, 5, { f: "text", r: "pill" });
    });
  });

  D("ui-sidebar-collapse", {
    w: 1040, h: 640, dur: 2, enter: 0.3,
    best: "Showing a focus mode or a roomier layout inside your app.",
    tip: "Collapsed % is how wide the sidebar stays. Workspace names it before it closes."
  }, function (k, c, w, h) {
    var full = 260, slim = Math.max(74, Math.min(150, w * (Number(c.sidebarRatio) || 24) / 100 * 0.32)), a = 0.42, b = 0.7, items = [["home", "Home"], ["inbox", "Inbox"], ["chart", "Reports"], ["users", "Customers"], ["card", "Billing"], ["gear", "Settings"]];
    k.g("Sidebar panel", null, function () {
      k.box(0, 0, slim, h, { f: "raised", rr: k.cr, an: { scale: [[a, [full / slim * 100, 100], E.INOUT], [b, [100, 100]]] }, pv: [0, h / 2] });
    });
    k.g("Sidebar icons", null, function () {
      k.box(18, 22, 40, 40, { f: "primary", r: 11 });
      k.icon("bolt", 38, 42, 22, { c: "on" });
      k.box(14, 92, 48, 46, { f: "primary/20", r: 11 });
      items.forEach(function (it, i) { k.icon(it[0], 38, 115 + i * 56, 23, { c: i === 0 ? "primary" : "muted" }); });
    });
    k.g("Sidebar labels", { out: [a, a + 0.14], leave: [a, b, -36, 0, E.INOUT] }, function () {
      k.text(c.urlText, 74, 42, 20, { w: 700, mw: 170, n: "Workspace" });
      items.forEach(function (it, i) { k.text(it[1], 74, 115 + i * 56, 17.5, { c: i === 0 ? "text" : "muted", w: i === 0 ? 600 : 500, n: it[1] }); });
    });
    k.g("Page header", { move: [[a, full - slim, 0], [b, 0, 0]] }, function () {
      k.text("Home", slim + 40, 54, 30, { w: 700, n: "Page title" });
      k.text("Your week at a glance", slim + 40, 90, 17, { c: "muted", n: "Page subtitle" });
    });
    k.g("Header button", null, function () { k.button("Invite", w - 156, 36, 116, 44, { icon: "plus", sz: 16 }); });
    k.list([["Revenue", "$48,290", "+12%"], ["Signups", "1,284", "+31%"], ["NPS", "68", "+5"]], "Stat card", { at: a, step: 0.03, in: "none" }, function (s, i) {
      var x0 = slim + 40, W1 = w - x0 - 40, W0 = w - full - 80, g = 20, cw = (W1 - g * 2) / 3, c0 = (W0 - g * 2) / 3, dx = (full + 40 + i * (c0 + g)) - (x0 + i * (cw + g)), sx = c0 / cw * 100;
      k.box(x0 + i * (cw + g), 128, cw, 126, { f: "raised", s: "line", sw: 1.5, r: 14, an: { move: [[a, dx, 0], [b, 0, 0]], scale: [[a, [sx, 100], E.INOUT], [b, [100, 100]]] }, pv: [x0 + i * (cw + g), 190] });
      k.text(s[0], x0 + i * (cw + g) + 24, 164, 16.5, { c: "muted", an: { move: [[a, dx, 0], [b, 0, 0]] }, n: s[0] });
      k.text(s[1], x0 + i * (cw + g) + 24, 212, 34, { w: 700, an: { move: [[a, dx, 0], [b, 0, 0]] }, n: s[0] + " value" });
    });
    k.g("Chart panel", { scale: [[a, [(w - full - 80) / (w - slim - 80) * 100, 100], E.INOUT], [b, [100, 100]]] }, function () {
      var x0 = slim + 40, W1 = w - x0 - 40;
      k.box(x0, 274, W1, h - 314, { f: "raised", s: "line", sw: 1.5, r: 14 });
      k.rules(x0 + 30, 316, W1 - 60, h - 396, 3);
      k.lineChart(x0 + 30, 316, W1 - 60, h - 396, [22, 30, 27, 44, 40, 58, 66, 61, 88], { at: 0.12, len: 0.4, sw: 4, min: 0 });
    }, { pv: [w - 40, 400] });
    k.cursor([[0.16, 420, 470], [0.36, 34, 48]], { click: 0.39 });
  });

  /* The same page twice, once per theme, with a window sweeping the second one in. */
  function themedPage(k, w, h, suffix, an) {
    k.g("Page " + suffix, an, function () {
      k.box(0, 0, w, h, { f: "solid", rr: k.cr });
      k.sidebar(0, 0, 210, h, { name: "Acme", top: 1, items: [["home", "Home"], ["chat", "Messages"], ["cal", "Calendar"], ["file", "Documents"], ["gear", "Settings"]] });
      k.text("Good morning, Maya", 250, 62, 30, { w: 700, n: "Greeting" });
      k.text("Thursday · 4 meetings, 12 tasks", 250, 98, 17, { c: "muted", n: "Summary" });
      k.box(250, 134, 370, 232, { f: "raised", s: "line", sw: 1.5, r: 14 });
      k.text("Focus time", 276, 166, 17, { c: "muted", n: "Card title" });
      k.text("4h 20m", 276, 208, 38, { w: 700, n: "Card value" });
      k.barChart(276, 246, 318, 96, [40, 62, 38, 74, 90, 56, 82], { at: -1, len: 0.01, step: 0, hi: 4 });
      k.box(640, 134, w - 680, 232, { f: "raised", s: "line", sw: 1.5, r: 14 });
      k.text("Next up", 666, 166, 17, { c: "muted", n: "Card title" });
      [["primary", "Design review", "10:30"], ["success", "Customer call", "13:00"], ["warning", "Sprint demo", "15:45"]].forEach(function (r, i) {
        k.box(666, 194 + i * 54, 5, 36, { f: r[0], r: "pill" });
        k.text(r[1], 686, 212 + i * 54, 18, { w: 600, mw: 210, n: "Event" });
        k.text(r[2], w - 66, 212 + i * 54, 16, { c: "muted", al: "r", n: "Time" });
      });
      k.box(250, 386, w - 290, h - 426, { f: "raised", s: "line", sw: 1.5, r: 14 });
      [["Send pricing update", true], ["Review onboarding copy", true], ["Plan Q4 launch", false]].forEach(function (r, i) {
        k.box(276, 410 + i * 56, 26, 26, r[1] ? { f: "primary", r: 7 } : { s: "muted", sw: 2, r: 7 });
        if (r[1]) { k.icon("check", 289, 423 + i * 56, 18, { c: "on", sw: 3 }); }
        k.text(r[0], 320, 423 + i * 56, 18, { c: r[1] ? "muted" : "text", w: 500, n: "Task" });
      });
    });
  }
  D("ui-theme-wipe", {
    w: 1080, h: 640, dur: 2, enter: 0.32,
    best: "Announcing dark mode, or showing that every screen has two themes.",
    tip: "From Theme and To Theme name the two looks. The sweep is an animated mask on the second page's layers, so you can retime it inside the precomp."
  }, function (k, c, w, h) {
    var lightFirst = !/dark/i.test(String(c.leftLabel));
    k.layer("First theme", { theme: lightFirst ? "light" : "dark" });
    themedPage(k, w, h, "(first theme)", { out: [0.89, 0.93] });
    k.layer("Second theme", { theme: lightFirst ? "dark" : "light", clip: [[0.3, 0, 0, 0, h], [0.88, 0, 0, w, h, E.INOUT]] });
    themedPage(k, w, h, "(second theme)");
    k.layer("Sweep");
    k.g("Sweep line", { move: [[0.3, -w, 0], [0.88, 0, 0]], op: [[0.28, 0], [0.33, 100], [0.84, 100], [0.92, 0]] }, function () {
      k.box(w - 4, 0, 5, h, { f: "primary", rr: 0 });
      k.dot(w - 2, h / 2, 30, { f: "primary" });
      k.icon(lightFirst ? "moon" : "sun", w - 2, h / 2, 30, { c: "on" });
    });
    k.g("First label", { op: [[0.1, 0], [0.2, 100], [0.4, 100], [0.5, 0]] }, function () { k.pill(c.leftLabel, w - 32, 44, 18, { al: "r", icon: lightFirst ? "sun" : "moon", f: "ink/85", c: "white" }); });
    k.g("Second label", { pop: [0.84, 1] }, function () { k.pill(c.rightLabel, w - 32, 44, 18, { al: "r", icon: lightFirst ? "moon" : "sun", f: "primary", c: "on" }); });
  });

  D("ui-modal-sheet", {
    w: 700, h: 500, dur: 2, enter: 0.34,
    best: "A decisive in-app moment: publish, confirm or upgrade.",
    tip: "Put it over a screen recording and add a dark solid at 50% under it for the dimmed background."
  }, function (k, c, w, h) {
    k.g("Header", { rise: [0.14, 0.36, 16] }, function () {
      k.box(40, 40, 60, 60, { f: "primary/20", r: 16 });
      k.icon("rocket", 70, 70, 32, { c: "primary" });
      k.text(c.headline, 122, 58, 27, { w: 700, mw: w - 200, n: "Title" });
      k.text("Goes live for 2,418 customers", 122, 90, 17, { c: "muted", n: "Subtitle" });
      k.icon("x", w - 52, 58, 22, { c: "muted" });
    });
    k.list([["All 128 checks passed", 0.34], ["Release notes written", 0.42], ["Rollback plan ready", 0.5]], "Checklist item", { at: 0.24, step: 0.05, len: 0.24, d: 16 }, function (r, i) {
      var y = 138 + i * 72;
      k.box(40, y, w - 80, 58, { f: "raised", s: "line", sw: 1.5, r: 12 });
      k.checkbox(60, y + 16, 26, r[1]);
      k.text(r[0], 104, y + 29, 18.5, { w: 500, n: "Item" });
    });
    k.g("Buttons", { rise: [0.36, 0.58, 16] }, function () {
      k.button("Cancel", 40, h - 112, 160, 60, { f: "raised2", c: "text", sz: 19 });
      k.button(c.buttonLabel, 216, h - 112, w - 256, 60, { sz: 20, an: { press: 0.8 } });
    });
    k.cursor([[0.5, w - 60, h + 60], [0.76, w - 220, h - 74]], { click: 0.8, style: "pointer" });
  });

  D("ui-app-dock", {
    w: 860, h: 250, card: null, dur: 1.8, enter: 0.4,
    best: "Introducing a desktop app, or a playful way to list your products.",
    tip: "Active App picks the icon that jumps. Rename the tooltip inside the precomp to match your product."
  }, function (k, c, w, h) {
    var n = 7, act = Math.max(1, Math.min(6, Math.round(Number(c.activeIndex) || 4))) - 1, st = Math.min(0.06, Number(c.stagger) || 0.05), gap = 112, x0 = w / 2 - (n - 1) * gap / 2, y = 176;
    var apps = [["mail", "info"], ["cal", "danger"], ["chat", "success"], ["bolt", "primary"], ["chart", "warning"], ["image", "pink"], ["folder", "violet"]];
    k.g("Dock", { rise: [0, 0.26, 60] }, function () { k.box(20, 112, w - 40, 128, { f: "solid/82", s: "edge", sw: 2, r: 32 }); });
    k.list(apps, "App icon", { at: 0.08, step: st, len: 0.26, in: "pop", d: 40 }, function (a, i) {
      var hot = i === act, near = Math.abs(i - act) === 1, up = hot ? 44 : (near ? 14 : 0), sc = hot ? 128 : (near ? 112 : 100), x = x0 + i * gap;
      var an = up ? { move: [[0.5, 0, 0], [0.62, 0, -up * 1.25, E.INOUT], [0.76, 0, -up * 0.92, E.INOUT], [0.86, 0, -up]], scale: [[0.5, 100, E.OUT], [0.66, sc]] } : null;
      k.box(x - 40, y - 40, 80, 80, { f: a[1], r: 21, an: an, pv: [x, y + 40] });
      k.icon(a[0], x, y, 40, { c: a[1] === "primary" ? "on" : "white", sw: 2.1, an: an, pv: [x, y + 40] });
    });
    k.g("Running dot", { pop: [0.7, 0.86, 0] }, function () { k.dot(x0 + act * gap, 229, 4.5, { f: "text" }); });
    k.g("Tooltip", { pop: [0.72, 0.94, 60] }, function () {
      var x = x0 + act * gap, names = ["Mail", "Calendar", "Messages", "Launchpad", "Reports", "Studio"], tw = k.width(names[act], 19, { w: 600 }) + 40;
      k.box(x - tw / 2, 14, tw, 42, { f: "solid", s: "edge", sw: 1.5, r: 11 });
      k.poly([[x - 8, 55], [x, 64], [x + 8, 55]], { f: "solid", close: 1 });
      k.text(names[act], x, 35, 19, { w: 600, al: "c", n: "App name" });
    });
  });

  D("ui-browser-tabs", {
    w: 1040, h: 650, dur: 2.4, enter: 0.3,
    best: "Moving between two parts of your product in one shot.",
    tip: "The first page fades out as the cursor clicks the second tab. Both pages are separate layers in the precomp."
  }, function (k, c, w, h) {
    var tabs = [["chart", "Overview"], ["users", "Audience"], ["bolt", "Automations"]], tw = 232, sw = 0.5;
    k.g("Tab strip", null, function () {
      k._corners(0, 0, w, 56, [k.cr, k.cr, 0, 0], { f: "raised" }, true);
      ["#FF5F56", "#FFBD2E", "#27C93F"].forEach(function (col, i) { k.dot(30 + i * 23, 28, 7.5, { f: col }); });
    });
    k.g("Active tab", { move: [[sw, -tw, 0], [sw + 0.14, 0, 0]] }, function () { k._corners(110 + tw, 9, tw - 8, 48, [11, 11, 0, 0], { f: "solid" }); });
    k.g("Tab labels", null, function () {
      tabs.forEach(function (t, i) {
        k.icon(t[0], 134 + i * tw, 33, 19, { c: "muted" });
        k.text(t[1], 156 + i * tw, 33, 17, { w: 600, n: t[1] + " tab" });
        k.icon("x", 110 + (i + 1) * tw - 30, 33, 14, { c: "muted" });
      });
      k.icon("plus", 110 + 3 * tw + 14, 33, 18, { c: "muted" });
    });
    k.g("Address bar", null, function () {
      k.line(0, 112, w, 112, { s: "line", sw: 1.5, cap: 1 });
      ["left", "right", "refresh"].forEach(function (n, i) { k.icon(n, 34 + i * 34, 84, 18, { c: i === 1 ? "faint" : "muted" }); });
      k.box(130, 67, w - 190, 34, { f: "raised", r: 9 });
      k.icon("lock", 152, 84, 15, { c: "muted" });
      k.text(c.urlText, 170, 84, 16, { c: "muted", mw: 560, n: "Address" });
      k.icon("more", w - 32, 84, 20, { c: "muted" });
    });
    k.g("Overview page", { out: [sw + 0.02, sw + 0.1] }, function () {
      k.text("Overview", 40, 156, 28, { w: 700, n: "Title" });
      [["Visitors", "84,120", "+18%"], ["Signups", "3,902", "+24%"], ["Conversion", "4.6%", "+0.8%"]].forEach(function (s, i) {
        k.stat(40 + i * 324, 192, 308, 118, s[0], s[1], s[2], { at: 0.1 });
      });
      k.box(40, 330, w - 80, h - 370, { f: "raised", s: "line", sw: 1.5, r: 14 });
      k.lineChart(70, 370, w - 140, h - 450, [30, 42, 38, 55, 52, 70, 66, 90], { at: 0.12, len: 0.3, min: 0 });
    });
    k.g("Audience title", { rise: [sw + 0.1, sw + 0.28, 16] }, function () {
      k.text("Audience", 40, 156, 28, { w: 700, n: "Title" });
      k.pill("12,480 people", w - 40, 156, 15, { al: "r", f: "raised", s: "line", c: "muted" });
    });
    k.list([["Maya Lin", "Design lead", "Active now", 0], ["Devon Park", "Engineer", "2 min ago", 1], ["Priya Shah", "Marketing", "1 hour ago", 2], ["Tom Weber", "Finance", "Yesterday", 3], ["Aisha Bello", "Support", "Yesterday", 4]], "Person row", { at: sw + 0.14, step: 0.035, len: 0.22, d: 18 }, function (r, i) {
      var y = 194 + i * 86;
      k.box(40, y, w - 80, 72, { f: "raised", s: "line", sw: 1.5, r: 12 });
      k.avatar(82, y + 36, 21, r[3]);
      k.text(r[0], 120, y + 36, 19, { w: 600, mw: 220, n: "Name" });
      k.text(r[1], 400, y + 36, 17, { c: "muted", mw: 180, n: "Role" });
      k.text(r[2], 620, y + 36, 17, { c: i ? "muted" : "success", n: "Last seen" });
      k.icon("chevr", w - 72, y + 36, 18, { c: "muted" });
    });
    k.cursor([[0.18, 640, 420], [sw - 0.05, 418, 40]], { click: sw });
  });

  D("ui-ipad-stage", {
    w: 1080, h: 760, card: null, dur: 2.2, enter: 0.38,
    best: "Design, drawing and planning apps on a tablet.",
    tip: "Screen Label names the app. The canvas shapes are ordinary shape groups, so replace them with your own artwork."
  }, function (k, c, w, h) {
    var b = 26, x = b, y = b, ww = w - b * 2, hh = h - b * 2, br = k.pal.brutalist;
    k.g("Tablet", null, function () {
      k.box(0, 0, w, h, { f: "#0A0B0F", s: "#3A3F4B", sw: 3, rr: br ? 0 : 46 });
      k.box(x, y, ww, hh, { f: "solid", rr: br ? 0 : 22 });
      k.dot(w / 2, b / 2, 3.5, { f: "#3A3F4B" });
    });
    k.g("Toolbar", { drop: [0.14, 0.34, 20] }, function () {
      k.icon("chevl", x + 30, y + 34, 20, { c: "primary" });
      k.text(c.urlText, x + 54, y + 34, 21, { w: 700, mw: 280, n: "App title" });
      ["edit", "layers", "image", "share"].forEach(function (n, i) { k.icon(n, x + ww - 190 + i * 46, y + 34, 23, { c: i === 0 ? "primary" : "muted" }); });
      k.line(x, y + 68, x + ww, y + 68, { s: "line", sw: 1.5, cap: 1 });
    });
    k.g("Canvas grid", { fade: [0.16, 0.36] }, function () { k.grid(x + 30, y + 100, 25, 19, 30, 30, 3, { f: "raised2" }); });
    k.g("Artwork circle", { pop: [0.26, 0.5, 40] }, function () { k.dot(x + 290, y + 330, 142, { f: "primary" }); });
    k.g("Artwork block", { pop: [0.34, 0.58, 40] }, function () { k.box(x + 340, y + 250, 260, 260, { f: "secondary/88", r: 40 }); });
    k.g("Artwork curve", null, function () { k.curve([[x + 110, y + 560], [x + 250, y + 470], [x + 420, y + 580], [x + 560, y + 430], [x + 700, y + 480]], { s: "warning", sw: 13, an: { draw: [0.46, 0.8, E.INOUT] } }); });
    k.g("Selection frame", { fade: [0.62, 0.74] }, function () {
      k.box(x + 336, y + 246, 268, 268, { s: "info", sw: 2.5, rr: 0 });
      [[336, 246], [604, 246], [336, 514], [604, 514]].forEach(function (p) { k.box(x + p[0] - 6, y + p[1] - 6, 12, 12, { f: "white", s: "info", sw: 2.5, rr: 2 }); });
    });
    k.g("Layers panel", { right: [0.24, 0.48, 50] }, function () {
      k._corners(x + ww - 268, y + 69, 268, hh - 69, [0, 0, 15, 0], { f: "raised" });
      k.text("Layers", x + ww - 244, y + 104, 18, { w: 700, n: "Panel title" });
    });
    k.list([["edit", "Curve", "warning"], ["grid", "Block", "secondary"], ["target", "Circle", "primary"], ["image", "Backdrop", "muted"]], "Layer row", { at: 0.34, step: 0.05, len: 0.22, in: "right" }, function (r, i) {
      var yy = y + 134 + i * 62;
      if (i === 1) { k.box(x + ww - 256, yy, 244, 52, { f: "primary/18", r: 10 }); }
      k.box(x + ww - 244, yy + 10, 32, 32, { f: r[2] + "/28", r: 8 });
      k.icon(r[0], x + ww - 228, yy + 26, 17, { c: r[2] });
      k.text(r[1], x + ww - 198, yy + 26, 17, { w: 500, n: r[1] });
      k.icon("eye", x + ww - 34, yy + 26, 18, { c: "muted" });
    });
    k.g("Color swatches", { rise: [0.5, 0.72, 20] }, function () {
      k.text("Color", x + ww - 244, y + 418, 18, { w: 700, n: "Swatches title" });
      ["primary", "secondary", "warning", "success", "pink", "danger", "violet", "text"].forEach(function (col, i) { k.dot(x + ww - 224 + (i % 4) * 56, y + 464 + Math.floor(i / 4) * 54, 19, { f: col }); });
    });
  });

  D("ui-card-stack", {
    w: 900, h: 620, card: null, dur: 2.2, enter: 0.3,
    best: "Multi-step flows such as checkout, onboarding or approvals.",
    tip: "Card Stagger controls how far apart the three windows arrive. The front window's texts are all separate layers."
  }, function (k, c, w, h) {
    var st = Math.max(0.03, Math.min(0.14, Number(c.stagger) || 0.08)), W = 760, H = 480, a = 0.06;
    function panel(x, y, i, label) {
      k.box(x, y, W, H, { f: "solid", s: "edge", sw: 2, rr: k.cr });
      k.text(label, x + 34, y + 28, 17, { c: "muted", w: 600, n: "Step" });
    }
    k.g("Back window", { rise: [a, a + 0.28, 70] }, function () { panel(140, 0, 0, "1 · Cart"); });
    k.layer("Middle window", { shadow: 1 });
    k.g("Middle window", { rise: [a + st, a + st + 0.28, 80] }, function () { panel(70, 62, 1, "2 · Delivery"); });
    k.layer("Front window", { shadow: 1 });
    k.g("Front window", { rise: [a + st * 2, a + st * 2 + 0.3, 90] }, function () {
      k.box(0, 126, W, H, { f: "solid", s: "edge", sw: 2, rr: k.cr });
      k.text(c.headline, 38, 176, 28, { w: 700, mw: 420, n: "Title" });
      k.pill("Step 3 of 3", W - 38, 176, 15, { al: "r", f: "primary/18", c: "primary" });
    });
    k.g("Payment form", { rise: [0.36, 0.58, 18] }, function () {
      k.field(38, 246, 420, 56, "Card number", "4242 4242 4242 4242", { icon: "card", on: 1, fx: { do: "type", at: [0.44, 0.74] } });
      k.field(38, 346, 200, 56, "Expires", "08 / 29", {});
      k.field(258, 346, 200, 56, "Security code", "•••", {});
    });
    k.g("Order summary", { rise: [0.42, 0.64, 18] }, function () {
      k.box(490, 216, 232, 218, { f: "raised", r: 14 });
      [["Team plan", "$96"], ["Extra seats", "$24"], ["Tax", "$12"]].forEach(function (r, i) {
        k.text(r[0], 510, 250 + i * 38, 16, { c: "muted", n: r[0] });
        k.text(r[1], 702, 250 + i * 38, 16, { al: "r", w: 600, n: r[0] + " price" });
      });
      k.line(510, 362, 702, 362, { s: "line", sw: 1.5 });
      k.text("Total", 510, 394, 19, { w: 700, n: "Total" });
      k.text("$132", 702, 394, 24, { w: 700, al: "r", n: "Total price" });
    });
    k.g("Pay button", { rise: [0.5, 0.72, 18] }, function () {
      k.button("Pay $132", 38, 460, W - 76, 64, { sz: 21, icon: "lock", an: { press: 0.86 } });
      k.text("Secured with 256-bit encryption", W / 2, 562, 15, { c: "muted", al: "c", n: "Footnote" });
    });
  });

  D("ui-loom-bubble", {
    w: 380, h: 470, card: null, dur: 1.8, enter: 0.4,
    best: "Marking where your webcam recording sits, with a recording badge and name tag.",
    tip: "Put your webcam clip above the Portrait group inside the precomp and mask it to the circle."
  }, function (k, c, w) {
    var x = w / 2, y = 190, r = 150;
    k.g("Portrait", { pop: [0, 0.34, 40] }, function () {
      k.dot(x, y, r, { f: "primary" });
      k.dot(x, y - 34, 50, { f: "white/92" });
      k.poly([[x - 92, y + 106, 0, 0, 10, -62], [x, y + 34, -56, 0, 56, 0], [x + 92, y + 106, -10, -62, -44, 36], [x - 92, y + 106, 44, 36, 0, 0]], { f: "white/92", close: 1 });
    });
    k.g("Ring", null, function () {
      if (c.showRing !== false) {
        k.dot(x, y, r + 14, { s: "raised2", sw: 7 });
        k.arc(x, y, r + 14, 0, 72, { s: "secondary", sw: 7, an: { draw: [0.2, 0.9, E.INOUT] } });
      }
    });
    k.layer("Badges", { shadow: 1 });
    k.g("Recording badge", { pop: [0.34, 0.56, 50] }, function () {
      k.box(x + 44, 26, 104, 42, { f: "ink", r: "pill" });
      k.dot(x + 68, 47, 7, { f: "danger", an: { pulse: [25, 100, 0.6] } });
      k.text("0:42", x + 84, 47, 19, { w: 700, c: "white", n: "Timer" });
    });
    k.g("Name tag", { rise: [0.42, 0.66, 22] }, function () {
      k.pill(c.headline, x, 366, 21, { al: "c", f: "solid", s: "edge", h: 50, n: "Name" });
    });
    k.g("Controls", { rise: [0.52, 0.76, 18] }, function () {
      [["mic", "text"], ["pause", "white"], ["video", "text"]].forEach(function (b, i) {
        k.dot(x - 74 + i * 74, 434, i === 1 ? 28 : 23, { f: i === 1 ? "danger" : "solid", s: i === 1 ? null : "edge" });
        k.icon(b[0], x - 74 + i * 74, 434, i === 1 ? 26 : 21, { c: b[1] });
      });
    });
  });

  D("ui-tooltip-callout", {
    size: function (c) { return [Math.max(260, P.textWidth(c.headline, 23, 600) + 118), 78]; }, pad: 90, dur: 1.4, enter: 0.5,
    best: "Pointing at one control in a screen recording.",
    tip: "The box grows with your text. Move the layer so the small arrow touches what you are explaining."
  }, function (k, c, w, h) {
    k.g("Pointer", null, function () { k.poly([[w / 2 - 13, h - 1], [w / 2, h + 14], [w / 2 + 13, h - 1]], { f: "solid", close: 1 }); });
    k.g("Icon", { pop: [0.24, 0.5, 30] }, function () {
      k.dot(42, h / 2, 20, { f: "primary" });
      k.icon("spark", 42, h / 2, 21, { c: "on" });
    });
    k.g("Message", { left: [0.3, 0.62, 16] }, function () { k.text(c.headline, 78, h / 2, 23, { w: 600, mw: w - 104, n: "Text" }); });
    k.layer("Target");
    k.g("Target ring", { op: [[0.5, 0], [0.62, 100]] }, function () {
      k.dot(w / 2, h + 38, 9, { f: "primary" });
      k.dot(w / 2, h + 38, 19, { s: "primary/60", sw: 3, an: { breathe: [80, 125, 0.7] } });
    });
  });
});
