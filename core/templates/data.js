/*
 * What is inside the data and chart templates. The numbers come from the
 * CSV box: each template's own sample is its default (info.csv).
 */
(function (root, factory) {
  factory(typeof window !== "undefined" && window.document ? window.MF.saasParts : require("../saas-parts.js"));
})(this, function (P) {
  "use strict";

  var D = P.define, E = P.EASE;

  function vals(rows) { return rows.map(function (r) { return Number(r.value) || 0; }); }
  function names(rows) { return rows.map(function (r) { return r.label; }); }
  function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
  function top(a) { return Math.max.apply(null, a.concat(1e-6)); }
  /* A round top for a scale at or above v, and how many even steps to cut it into. */
  function scale(v) {
    var m = Math.pow(10, Math.floor(Math.log(Math.max(1e-6, v)) / Math.LN10)), n = v / m, s = [[1, 5], [1.2, 4], [1.5, 3], [2, 4], [2.5, 5], [3, 3], [4, 4], [5, 5], [6, 3], [8, 4], [10, 5]], i;
    for (i = 0; i < s.length - 1; i++) { if (n <= s[i][0] + 1e-9) { break; } }
    return { max: s[i][0] * m, n: s[i][1] };
  }
  function scaleLabels(max, n) { var out = [], i; for (i = 0; i <= n; i++) { out.push(P.short(max * (n - i) / n)); } return out; }

  D("data-kpi-counter", {
    w: 640, h: 390, dur: 2.2, enter: 0.3, csv: "Week 1, 38\nWeek 2, 46\nWeek 3, 43\nWeek 4, 58\nWeek 5, 66\nWeek 6, 81\nWeek 7, 78\nWeek 8, 104",
    best: "The headline number of a results video: revenue, users, savings.",
    tip: "Prefix, Target Value and Suffix are separate controls, so the count works for $284K, 99.9% or 12x. The small bars follow the chart data box."
  }, function (k, c, w, h) {
    var v = vals(k.data()), down = /^\s*[-\u2212]/.test(c.kpiTrend), n = v.length;
    k.g("Label", { rise: [0.08, 0.3, 14] }, function () {
      k.box(36, 34, 52, 52, { f: "primary/20", r: 14 });
      k.icon("trend", 62, 60, 28, { c: "primary" });
      k.text(c.metricLabel, 106, 60, 22, { c: "muted", w: 600, mw: 330, n: "Text" });
    });
    k.g("Change", { pop: [0.62, 0.82, 60] }, function () { k.pill(c.kpiTrend, w - 36, 60, 21, { al: "r", f: (down ? "danger" : "success") + "/18", c: down ? "danger" : "success", icon: down ? "down" : "up", n: "Text" }); });
    k.g("Number", { rise: [0.12, 0.36, 24] }, function () {
      k.text(c.kpiPrefix + (Math.abs(c.kpiValue) >= 10000 ? P.comma(c.kpiValue) : c.kpiValue) + c.kpiSuffix, 34, 178, 116, { w: 800, mw: w - 70, fx: { do: "count", at: [0.16, 0.74] }, n: "Text" });
    });
    k.g("Caption", { fade: [0.5, 0.7] }, function () { k.text("compared with last year", 38, 262, 19, { c: "muted", n: "Text" }); });
    k.g("Trend bars", null, function () { k.barChart(36, 290, w - 72, 68, v, { at: 0.26, step: 0.04, len: 0.3, gap: 0.24, hi: n - 1 }); });
  });

  D("data-chart-draw", {
    w: 960, h: 600, dur: 2.2, enter: 0.28, csv: "Jan, 420\nFeb, 560\nMar, 510\nApr, 740\nMay, 690\nJun, 920\nJul, 1180",
    best: "Growth over time: bars rise one by one and the trend line follows.",
    tip: "Paste your own months in the chart data box. Labels, scale and total update by themselves."
  }, function (k, c, w, h) {
    var rows = k.data(Math.max(3, Math.min(12, Math.round(Number(c.barCount) || 7)))), v = vals(rows), n = v.length, sc = scale(top(v)), max = sc.max, st = Math.min(0.08, Number(c.stagger) || 0.05), x = 92, y = 162, cw = w - x - 44, ch = h - y - 84, step = cw / n;
    k.g("Header", { rise: [0.06, 0.26, 16] }, function () {
      k.text(c.chartTitle, 40, 50, 28, { w: 700, mw: 480, n: "Title" });
      k.text(rows[0].label + " to " + rows[n - 1].label, 40, 88, 18, { c: "muted", n: "Period" });
      k.text(P.comma(v[n - 1]), w - 40, 52, 36, { w: 700, al: "r", fx: { do: "count", at: [0.3, 0.86] }, n: "Latest value" });
      k.text("latest", w - 40, 90, 17, { c: "muted", al: "r", n: "Latest caption" });
    });
    k.g("Scale", { fade: [0.1, 0.3] }, function () { k.rules(x, y, cw, ch, sc.n, scaleLabels(max, sc.n)); });
    k.g("Bars", null, function () {
      v.forEach(function (val, i) {
        var bh = Math.max(4, ch * Math.max(0, val) / max), bw = step * 0.56, a = 0.2 + i * Math.min(st, 0.4 / n);
        k.box(x + i * step + (step - bw) / 2, y + ch - bh, bw, bh, { f: i === n - 1 ? "primary" : "primary/42", r: [7, 7, 0, 0], an: { growY: [a, a + 0.34] } });
        k.text(rows[i].label, x + i * step + step / 2, y + ch + 28, 16.5, { c: "muted", al: "c", mw: step - 4, n: "Label " + rows[i].label });
      });
    });
    if (c.showLine !== false && n > 1) {
      k.layer("Trend line");
      k.g("Trend line", null, function () {
        var pts = v.map(function (val, i) { return [x + i * step + step / 2, y + ch - ch * Math.max(0, val) / max]; });
        k.curve(pts, { s: "secondary", sw: 4.5, an: { draw: [0.42, 0.86, E.INOUT] } });
        pts.forEach(function (p, i) { k.dot(p[0], p[1], i === n - 1 ? 9 : 6, { f: "secondary", s: "solid", sw: 3, an: { pop: [0.44 + 0.38 * i / n, 0.58 + 0.38 * i / n, 0] } }); });
      });
    }
  });

  D("data-progress-ring", {
    size: function (c) { return c.variant === "linear" ? [760, 220] : [460, 500]; }, dur: 1.9, enter: 0.3,
    best: "Uploads, syncs, goals: anything that fills up and finishes.",
    tip: "Style switches between a ring and a straight bar. At 100% a check mark appears."
  }, function (k, c, w, h) {
    var pct = Math.max(0, Math.min(100, Number(c.targetPct) == null ? 100 : Number(c.targetPct))), full = pct >= 100;
    if (c.variant === "linear") {
      k.g("Label", { fade: [0.08, 0.28] }, function () { k.text(c.statusLabel, 44, 66, 27, { w: 700, mw: 420, n: "Text" }); });
      k.g("Percent", { fade: [0.1, 0.3] }, function () { k.text(Math.round(pct) + "%", w - 44, 66, 40, { w: 800, al: "r", fx: { do: "count", at: [0.18, 0.8], ease: "inout" }, n: "Text" }); });
      k.g("Bar", { fade: [0.08, 0.26] }, function () {
        k.box(44, 122, w - 88, 26, { f: "raised2", r: "pill" });
        if (pct > 0) { k.box(44, 122, Math.max(26, (w - 88) * pct / 100), 26, { f: "primary", r: "pill", an: { scale: [[0.18, [1, 100], E.INOUT], [0.8, [100, 100]]] }, pv: [44, 135] }); }
      });
      k.g("Detail", { rise: [0.5, 0.72, 10] }, function () { k.text(full ? "All files are up to date" : "Working on the rest", 44, 182, 18, { c: "muted", n: "Text" }); });
      return;
    }
    k.g("Ring", null, function () {
      k.dot(w / 2, 200, 140, { s: "raised2", sw: 26 });
      if (pct > 0) { k.arc(w / 2, 200, 140, 0, Math.min(99.99, pct), { s: "primary", sw: 26, an: { draw: [0.12, 0.78, E.INOUT] } }); }
    });
    k.g("Percent", { zoom: [0.08, 0.32, 80] }, function () { k.text(Math.round(pct) + "%", w / 2, 200, 78, { w: 800, al: "c", fx: { do: "count", at: [0.12, 0.78], ease: "inout" }, n: "Text" }); });
    k.g("Status", { rise: [0.62, 0.84, 16] }, function () {
      var tw = Math.min(330, k.width(c.statusLabel, 26, { w: 700 }));
      k.dot(w / 2 - tw / 2 - 8, 424, 17, { f: full ? "success" : "primary" });
      if (full) { k.poly([[w / 2 - tw / 2 - 16, 424], [w / 2 - tw / 2 - 10, 430], [w / 2 - tw / 2 + 1, 417]], { s: "white", sw: 3.6, an: { draw: [0.8, 0.94] } }); }
      else { k.icon("refresh", w / 2 - tw / 2 - 8, 424, 19, { c: "on" }); }
      k.text(c.statusLabel, w / 2 + 22, 424, 26, { w: 700, al: "c", mw: 330, n: "Text" });
    });
  });

  D("data-toast-stack", {
    size: function (c) { return [620, Math.max(1, Math.min(5, Math.round(Number(c.stackCount) || 3))) * 116 - 16]; }, card: null, dur: 2.2, enter: 0.22,
    best: "Good news piling up: deploys, payments, sign-ups.",
    tip: "Top Alert and Subtitle change the newest one, on top. The others are text layers in the precomp."
  }, function (k, c, w) {
    var n = Math.max(1, Math.min(5, Math.round(Number(c.stackCount) || 3))), rows = [["check", "success", c.toastTitle, c.toastSub, "now"], ["card", "primary", "Payment received", "Northwind · $4,800", "1m"], ["users", "info", "3 new teammates joined", "Design workspace", "4m"], ["star", "warning", "New five-star review", "App store · 4.9 average", "9m"], ["shield", "violet", "Security scan passed", "0 issues found", "12m"]].slice(0, n), i;
    for (i = n - 1; i >= 0; i--) {
      (function (r, idx, a) {
        k.layer("Toast " + (idx + 1), { shadow: 1 });
        k.g("Toast " + (idx + 1), { slide: [a, a + 0.26, 120, 0, E.OUT] }, function () {
          var y = idx * 116;
          k.box(0, y, w, 100, { f: "solid", s: "edge", sw: 1.5, r: 18 });
          k.box(20, y + 22, 56, 56, { f: r[1] + "/20", r: 16 });
          k.icon(r[0], 48, y + 50, 30, { c: r[1], sw: 2.4 });
          k.text(r[2], 96, y + 36, 23, { w: 700, mw: w - 190, n: "Title" });
          k.text(r[3], 96, y + 68, 18.5, { c: "muted", mw: w - 190, n: "Detail" });
          k.text(r[4], w - 26, y + 36, 17, { c: "muted", al: "r", n: "Time" });
        });
      })(rows[i], i, 0.04 + (n - 1 - i) * Math.min(0.16, 0.5 / n));
    }
  });

  D("data-area-sparkline", {
    w: 900, h: 480, dur: 2, enter: 0.3, csv: "Mon, 420\nTue, 455\nWed, 441\nThu, 498\nFri, 530\nSat, 572\nSun, 640",
    best: "A calm revenue or volume chart that draws itself behind a big number.",
    tip: "The value counts up while the line draws. Paste daily numbers in the chart data box to match your story."
  }, function (k, c, w, h) {
    var rows = k.data(), v = vals(rows), n = v.length, lo = Math.min.apply(null, v) * 0.82, ch, d = v[0] ? Math.round((v[n - 1] / v[0] - 1) * 100) : 0, pts;
    k.g("Header", { rise: [0.06, 0.28, 18] }, function () {
      k.text(c.metricLabel, 40, 52, 22, { c: "muted", w: 600, mw: 420, n: "Label" });
      k.text("$" + P.comma(Number(c.kpiValue) || 0) + "K", 38, 118, 68, { w: 800, mw: 480, fx: { do: "count", at: [0.14, 0.78] }, n: "Value" });
      k.pill((d >= 0 ? "+" : "") + d + "%", w - 40, 56, 20, { al: "r", f: (d < 0 ? "danger" : "success") + "/18", c: d < 0 ? "danger" : "success", icon: d < 0 ? "down" : "up", n: "Change" });
      k.text("last " + n + " days", w - 40, 104, 17, { c: "muted", al: "r", n: "Period" });
    });
    ch = h - 180 - 66;
    k.g("Rules", { fade: [0.1, 0.3] }, function () { k.rules(40, 180, w - 80, ch, 3); });
    k.g("Area chart", null, function () { pts = k.lineChart(40, 180, w - 80, ch, v, { at: 0.18, len: 0.62, sw: 5, min: lo }); });
    k.g("Days", { fade: [0.24, 0.44] }, function () { rows.forEach(function (r, i) { k.text(r.label, i === 0 ? 40 : (i === n - 1 ? w - 40 : pts[i][0]), h - 32, 16.5, { c: "muted", al: i === 0 ? null : (i === n - 1 ? "r" : "c"), mw: 90, n: "Label " + r.label }); }); });
  });

  D("data-conversion-funnel", {
    w: 980, h: 600, dur: 2.2, enter: 0.26, csv: "Visited, 12480\nSigned up, 5116\nActivated, 2807\nInvited team, 1244\nUpgraded, 486",
    best: "Showing where people drop off, or how much your product improved it.",
    tip: "One row per step in the chart data box, biggest first. Percentages are worked out for you."
  }, function (k, c, w) {
    var rows = k.data().slice(0, 6), v = vals(rows), n = rows.length, st = Math.min(0.1, Number(c.stagger) || 0.08), rh = 440 / n, bw = w - 80 - 210 - 170, x = 250;
    k.g("Header", { rise: [0.06, 0.26, 16] }, function () {
      k.text(c.metricLabel, 40, 52, 28, { w: 700, mw: 520, n: "Title" });
      k.pill((v[0] ? Math.round(v[n - 1] / v[0] * 1000) / 10 : 0) + "% overall", w - 40, 52, 18, { al: "r", f: "primary/18", c: "text", icon: "filter", n: "Overall" });
    });
    k.list(rows, "Step", { at: 0.16, step: st, len: 0.26, in: "left", d: 26 }, function (r, i, a) {
      var y = 112 + i * rh, hh = rh - 16, ww = Math.max(16, bw * v[i] / top(v)), pct = i && v[i - 1] ? Math.round(v[i] / v[i - 1] * 100) : 100;
      k.text(r.label, 40, y + hh / 2, 20.5, { w: 600, mw: 196, n: "Name" });
      k.box(x, y, bw, hh, { f: "raised", r: 10 });
      k.box(x, y, ww, hh, { f: "primary/" + Math.round(100 - i * 62 / Math.max(1, n - 1)), r: 10, an: { growX: [a + 0.04, a + 0.36, "l"] } });
      k.text(P.comma(v[i]), w - 40, y + hh / 2 - (i ? 11 : 0), 24, { w: 700, al: "r", mw: 150, fx: { do: "count", at: [a + 0.04, a + 0.4] }, n: "Value" });
      if (i) { k.text(pct + "% continue", w - 40, y + hh / 2 + 16, 15.5, { c: "muted", al: "r", n: "Rate" }); }
    });
  });

  D("data-donut-chart", {
    w: 900, h: 500, dur: 2, enter: 0.28, csv: "Enterprise, 46\nTeam, 28\nStarter, 17\nAdd-ons, 9",
    best: "Where the money, time or traffic comes from.",
    tip: "Up to five slices from the chart data box; anything after that is grouped as Other. Center Label is the text in the middle."
  }, function (k, c, w) {
    var all = k.own ? k.data() : k.data().slice(0, Math.max(2, Math.min(5, Math.round(Number(c.segments) || 4)))), rows, total, cols = ["primary", "secondary", "s3", "s4", "s5"];
    rows = all.length > 5 ? all.slice(0, 4).concat([{ label: "Other", value: sum(vals(all.slice(4))) }]) : all;
    total = sum(vals(rows)) || 1;
    k.g("Donut", null, function () { k.donut(240, 250, 148, 46, rows.map(function (r, i) { return [r.value / total * 100, cols[i]]; }), { at: 0.12, len: 0.6, cap: 1 }); });
    k.g("Center", { zoom: [0.1, 0.34, 80] }, function () {
      k.text(c.metricLabel, 240, 240, 48, { w: 800, al: "c", mw: 210, fx: { do: "count", at: [0.12, 0.72], ease: "even" }, n: "Total" });
      k.text("total", 240, 284, 19, { c: "muted", al: "c", n: "Caption" });
    });
    k.g("Title", { rise: [0.1, 0.32, 16] }, function () { k.text("Revenue by plan", 470, 82, 27, { w: 700, mw: 380, n: "Text" }); });
    k.list(rows, "Legend row", { at: 0.24, step: 0.08, len: 0.26, in: "right", d: 30 }, function (r, i) {
      var y = 142 + i * 66;
      k.box(470, y - 11, 22, 22, { f: cols[i], r: 7 });
      k.text(r.label, 508, y, 21, { w: 600, mw: 230, n: "Name" });
      k.text(Math.round(r.value / total * 100) + "%", w - 44, y, 24, { w: 700, al: "r", n: "Share" });
      k.line(470, y + 33, w - 44, y + 33, { s: "line", sw: 1.5 });
    });
  });

  D("data-activity-feed", {
    size: function (c) { return [760, 104 + Math.max(2, Math.min(6, Math.round(Number(c.stackCount) || 3))) * 92]; }, dur: 2.2, enter: 0.24,
    best: "Proof that things are happening right now in your product.",
    tip: "Rows sets how many events are shown. The first line is Latest Event."
  }, function (k, c, w) {
    var n = Math.max(2, Math.min(6, Math.round(Number(c.stackCount) || 3))), rows = [["check", "success", c.toastTitle, "api.acme.co", "now"], ["users", "info", "Maya invited 4 teammates", "Design workspace", "12s"], ["card", "primary", "Invoice paid by Northwind", "$1,240.00", "38s"], ["branch", "violet", "Main branch deployed", "Build 2481", "1m"], ["chat", "s3", "New reply in Roadmap", "Devon Park", "2m"], ["key", "danger", "API key rotated", "Production", "4m"]].slice(0, n);
    k.g("Header", { fade: [0.06, 0.24] }, function () {
      k.text("Live activity", 36, 50, 26, { w: 700, n: "Title" });
      k.dot(w - 96, 50, 7, { f: "success", an: { pulse: [30, 100, 0.7] } });
      k.text("Live", w - 78, 50, 18, { c: "success", w: 600, n: "Live" });
      k.line(0, 90, w, 90, { s: "line", sw: 1.5, cap: 1 });
    });
    k.g("Timeline", null, function () { if (n > 1) { k.line(63, 142, 63, 142 + (n - 1) * 92, { s: "line", sw: 2.5, an: { draw: [0.2, 0.9, E.INOUT] } }); } });
    k.list(rows, "Event", { at: 0.14, step: Math.min(0.14, 0.62 / n), len: 0.24, in: "drop", d: 30 }, function (r, i) {
      var y = 142 + i * 92;
      k.dot(63, y, 27, { f: "solid" });
      k.dot(63, y, 25, { f: r[1] + "/22" });
      k.icon(r[0], 63, y, 25, { c: r[1] });
      k.text(r[2], 112, y - 13, 21, { w: 600, mw: w - 240, n: "Text" });
      k.text(r[3], 112, y + 17, 17, { c: "muted", mw: w - 240, n: "Detail" });
      k.text(r[4], w - 36, y - 13, 17, { c: "muted", al: "r", n: "Time" });
    });
  });

  D("data-latency-gauge", {
    w: 640, h: 520, dur: 1.9, enter: 0.3, csv: "Frankfurt, 11\nVirginia, 14\nSingapore, 19",
    best: "Speed claims: a needle settling low on the dial says it faster than a chart.",
    tip: "Latency (ms) is the reading on a 0 to 100 scale. The three regions come from the chart data box."
  }, function (k, c, w) {
    var v = Math.max(0, Math.min(100, Number(c.kpiValue) || 0)), cx = w / 2, cy = 262, r = 186, i, a, sw = 240, st = -210, rows = k.data().slice(0, 3);
    function ang(p) { return (st + sw * p / 100) * Math.PI / 180; }
    function pt(p, rr) { return [cx + Math.cos(ang(p)) * rr, cy + Math.sin(ang(p)) * rr]; }
    function arcAt(from, to, o) { k.arc(cx, cy, r, (st + 90 + sw * from / 100) / 3.6, (st + 90 + sw * to / 100) / 3.6, o); }
    k.g("Dial", { fade: [0.04, 0.24] }, function () {
      arcAt(0, 100, { s: "raised2", sw: 24, cap: 2 });
      for (i = 0; i <= 10; i++) { a = pt(i * 10, r - 34); k.line(a[0], a[1], pt(i * 10, r - (i % 5 ? 44 : 54))[0], pt(i * 10, r - (i % 5 ? 44 : 54))[1], { s: "muted/70", sw: i % 5 ? 2.5 : 4 }); }
    });
    k.g("Reading", null, function () { if (v > 0) { arcAt(0, v, { s: v > 70 ? "danger" : (v > 40 ? "warning" : "success"), sw: 24, cap: 2, an: { draw: [0.2, 0.78, E.INOUT] } }); } });
    k.g("Scale", { fade: [0.12, 0.32] }, function () {
      k.text("0", pt(0, r)[0], pt(0, r)[1] + 38, 18, { c: "muted", al: "c", n: "Low" });
      k.text("100", pt(100, r)[0], pt(100, r)[1] + 38, 18, { c: "muted", al: "c", n: "High" });
    });
    k.g("Needle", { spin: [0.2, 0.78, sw * (0 - v) / 100, 0, E.INOUT] }, function () {
      var tip = pt(v, r - 62), t1 = ang(v) + Math.PI / 2;
      k.poly([[cx + Math.cos(t1) * 8, cy + Math.sin(t1) * 8], tip, [cx - Math.cos(t1) * 8, cy - Math.sin(t1) * 8]], { f: "text", close: 1 });
    }, { pv: [cx, cy] });
    k.g("Hub", null, function () { k.dot(cx, cy, 16, { f: "text", s: "solid", sw: 5 }); });
    k.g("Value", { rise: [0.24, 0.46, 16] }, function () {
      k.text(P.short(v) + " ms", cx, cy + 86, 52, { w: 800, al: "c", fx: { do: "count", at: [0.2, 0.78], ease: "inout" }, n: "Number" });
      k.text(c.metricLabel, cx, cy + 128, 20, { c: "muted", al: "c", w: 600, mw: 300, n: "Label" });
    });
    k.list(rows, "Region", { at: 0.44, step: 0.07, len: 0.26 }, function (row, j) {
      var cw = (w - 80 - 28) / rows.length, x = 40 + j * (cw + 14);
      k.box(x, 424, cw, 64, { f: "raised", s: "line", sw: 1.5, r: 12 });
      k.text(row.label, x + 18, 456, 17, { c: "muted", mw: cw - 90, n: "Name" });
      k.text(P.short(row.value) + " ms", x + cw - 16, 456, 18, { w: 700, al: "r", n: "Value" });
    });
  });

  D("data-cohort-heatmap", {
    size: function (c) { return [1000, 190 + Math.max(2, Math.min(8, Math.round(Number(c.rows) || 4))) * 66]; }, dur: 2, enter: 0.26,
    best: "Retention, usage by hour, anything with two directions at once.",
    tip: "Columns and Rows change the grid. Each column of numbers is one text layer, so a whole week is quick to edit."
  }, function (k, c, w) {
    var cols = Math.max(3, Math.min(10, Math.round(Number(c.cols) || 7))), rows = Math.max(2, Math.min(8, Math.round(Number(c.rows) || 4))), months = ["January", "February", "March", "April", "May", "June", "July", "August"], x = 200, y = 146, cw = (w - x - 40) / cols, i, j, m = [];
    for (j = 0; j < rows; j++) { m.push([]); for (i = 0; i < cols; i++) { m[j].push(i > cols - 1 - Math.max(0, j - (rows - 4)) && rows > 3 && i > cols - 4 && j > rows - 4 ? null : Math.round((100 - (i ? 28 - j * 3 : 0)) * Math.pow(0.9 + j * 0.008, i))); } }
    k.g("Header", { rise: [0.06, 0.26, 14] }, function () {
      k.text("Retention by signup month", 40, 50, 26, { w: 700, n: "Title" });
      k.text("Share of users still active", w - 40, 50, 17, { c: "muted", al: "r", n: "Caption" });
    });
    k.g("Columns", { fade: [0.12, 0.3] }, function () { for (i = 0; i < cols; i++) { k.text("Week " + i, x + cw * (i + 0.5), 110, 16.5, { c: "muted", al: "c", mw: cw - 6, n: "Week " + i }); } });
    k.g("Rows", { fade: [0.12, 0.3] }, function () { for (j = 0; j < rows; j++) { k.text(months[j], 40, y + j * 66 + 29, 18.5, { w: 600, mw: 150, n: months[j] }); } });
    for (i = 0; i < cols; i++) {
      (function (col, a) {
        k.g("Week " + col, { pop: [a, a + 0.24, 70] }, function () {
          for (var q = 0; q < rows; q++) {
            if (m[q][col] == null) { k.box(x + col * cw + 3, y + q * 66 + 3, cw - 6, 54, { s: "line", sw: 1.5, r: 9 }); }
            else { k.box(x + col * cw + 3, y + q * 66 + 3, cw - 6, 54, { f: "primary/" + Math.round(10 + 82 * Math.pow(m[q][col] / 100, 1.6)), r: 9 }); }
          }
          k.text(m.map(function (r) { return r[col] == null ? " " : r[col] + "%"; }), x + (col + 0.5) * cw, y + 30, 19, { w: 600, al: "c", c: "text", lh: 66 / 19, n: "Numbers" });
        });
      })(i, 0.16 + i * Math.min(0.09, 0.56 / cols));
    }
  });

  D("data-mrr-waterfall", {
    w: 1000, h: 600, dur: 2.3, enter: 0.26, csv: "Start, 184\nNew, 42\nExpansion, 31\nContraction, -9\nChurn, -14\nEnd, 234",
    best: "Explaining how a number got from A to B, step by step.",
    tip: "Use minus signs for losses in the chart data box. The first and last rows are drawn as totals."
  }, function (k, c, w, h) {
    var rows = k.data().slice(0, 10), n = rows.length, v = vals(rows), run = 0, lo = [], hi = [], max, x = 40, y = 140, cw = w - 80, ch = h - y - 78, step = cw / n, tops = [];
    if (!k.own) { rows = rows.slice(0, Math.max(3, Math.min(6, Math.round(Number(c.barCount) || 6)))); if (rows.length < 6) { rows[rows.length - 1] = { label: "End", value: 0 }; } n = rows.length; v = vals(rows); step = cw / n; }
    rows.forEach(function (r, i) {
      if (i === 0) { lo.push(0); hi.push(v[0]); run = v[0]; }
      else if (i === n - 1) { lo.push(0); hi.push(run); }
      else { lo.push(Math.min(run, run + v[i])); hi.push(Math.max(run, run + v[i])); run += v[i]; }
    });
    max = top(hi) * 1.12;
    k.g("Header", { rise: [0.06, 0.26, 14] }, function () {
      k.text(c.chartTitle, 40, 50, 27, { w: 700, mw: 480, n: "Title" });
      k.legend(w - 330, 50, [["primary", "Total"], ["success", "Gain"], ["danger", "Loss"]], { row: 112, sz: 17 });
    });
    k.g("Baseline", { fade: [0.1, 0.28] }, function () { k.line(x, y + ch, x + cw, y + ch, { s: "line", sw: 2, cap: 1 }); });
    rows.forEach(function (r, i) {
      var a = 0.16 + i * Math.min(0.1, 0.56 / n), bw = step * 0.62, bx = x + i * step + (step - bw) / 2, yt = y + ch - ch * hi[i] / max, bh = Math.max(5, ch * (hi[i] - lo[i]) / max), total = i === 0 || i === n - 1, up = v[i] >= 0;
      tops.push([bx, bw, total ? yt : (up ? yt : yt + bh)]);
      k.g("Step " + (i + 1), null, function () {
        k.box(bx, yt, bw, bh, { f: total ? "primary" : (up ? "success" : "danger"), r: 6, an: { growY: [a, a + 0.26, total || up ? "b" : "t"] } });
        k.text(total ? "$" + P.short(hi[i]) + "K" : (up ? "+" : "-") + "$" + P.short(Math.abs(v[i])) + "K", bx + bw / 2, yt - 22, 20, { w: 700, al: "c", mw: step, an: { rise: [a + 0.12, a + 0.3, 12] }, n: "Value" });
        k.text(r.label, bx + bw / 2, y + ch + 30, 17, { c: "muted", al: "c", mw: step - 6, an: { fade: [a, a + 0.2] }, n: "Label" });
        if (i < n - 1 && c.showLine !== false) { k.line(bx + bw, total ? yt : (up ? yt : yt + bh), bx + step, total ? yt : (up ? yt : yt + bh), { s: "muted/70", sw: 2, dash: [6, 5], an: { fade: [a + 0.2, a + 0.32] } }); }
      });
    });
  });

  D("data-uptime-bars", {
    w: 1040, h: 230, dur: 1.9, enter: 0.3,
    best: "Trust: status pages, reliability claims, security pages.",
    tip: "Days sets how many bars are shown. One amber day keeps it believable."
  }, function (k, c, w) {
    var n = Math.max(8, Math.min(60, Math.round(Number(c.barCount) || 24))), x = 40, cw = w - 80, step = cw / n, bad = Math.round(n * 0.66), i, chunk = Math.ceil(n / 8), parts = String(c.headline).split("\u00B7");
    k.g("Header", { rise: [0.06, 0.28, 14] }, function () {
      k.dot(52, 52, 10, { f: "success", an: { pulse: [45, 100, 0.9] } });
      k.text(parts[0].trim(), 76, 52, 26, { w: 700, mw: 420, n: "Service" });
      k.text((parts[1] || "99.99%").trim() + " uptime", w - 40, 52, 25, { w: 700, al: "r", mw: 360, fx: { do: "count", at: [0.12, 0.66], from: 90 }, n: "Uptime" });
    });
    for (i = 0; i < n; i += chunk) {
      (function (from, a) {
        k.g("Days " + (from + 1), null, function () {
          for (var j = from; j < Math.min(n, from + chunk); j++) { k.box(x + j * step + step * 0.14, 94, step * 0.72, 66, { f: j === bad ? "warning" : "success", r: Math.min(6, step * 0.2), an: { growY: [a + (j - from) * 0.012, a + 0.24 + (j - from) * 0.012] } }); }
        });
      })(i, 0.14 + 0.5 * i / n);
    }
    k.g("Footer", { fade: [0.5, 0.7] }, function () {
      k.text(n + " days ago", x, 194, 17, { c: "muted", n: "From" });
      k.text("All systems operational", w / 2, 194, 17, { c: "success", w: 600, al: "c", n: "Status" });
      k.text("Today", w - 40, 194, 17, { c: "muted", al: "r", n: "To" });
    });
  });

  D("data-csv-bar-race", {
    w: 1080, h: 640, dur: 2.8, enter: 0.22, csv: "Acme, 128\nNorthwind, 104\nGlobex, 91\nInitech, 76\nUmbra, 58\nHooli, 41",
    best: "Market comparisons where your row overtakes everyone.",
    tip: "The first row in the chart data box is you: it starts last, climbs to its place and keeps your brand color."
  }, function (k, c, w) {
    var rows = k.own ? k.data().slice(0, 8) : k.data(Math.max(3, Math.min(8, Math.round(Number(c.barCount) || 6)))), n = rows.length, v = vals(rows), mx = top(v), rh = Math.min(96, 500 / n), x = 240, bw = w - x - 150, y = 112, order, mine = 0, a = 0.4, b = 0.74;
    order = rows.map(function (r, i) { return i; }).sort(function (p, q) { return v[q] - v[p]; });
    k.g("Header", { rise: [0.05, 0.2, 14] }, function () {
      k.text(c.chartTitle, 40, 52, 28, { w: 700, mw: 620, n: "Title" });
      k.pill("Live ranking", w - 40, 52, 17, { al: "r", f: "raised", s: "line", c: "muted", dot: "success" });
    });
    if (c.showLine !== false) { k.g("Guides", { fade: [0.08, 0.24] }, function () { for (var i = 0; i <= 4; i++) { k.line(x + bw * i / 4, y - 8, x + bw * i / 4, y + n * rh - 10, { s: "line", sw: 1.5, cap: 1 }); } }); }
    order.concat().reverse().forEach(function (id) {
      var end = order.indexOf(id), start = id === mine ? n - 1 : (end > order.indexOf(mine) ? end - 1 : end), yy = y + end * rh, hh = rh - 18, me = id === mine, ww = Math.max(20, bw * v[id] / mx), sFrom = me ? 26 : 74, dy = (start - end) * rh;
      k.g(rows[id].label, { fade: [0.1 + start * 0.03, 0.26 + start * 0.03], move: dy ? [[a, 0, dy, E.INOUT], [b, 0, 0]] : null }, function () {
        k.text(rows[id].label, x - 22, yy + hh / 2, 21, { w: me ? 700 : 500, c: me ? "text" : "muted", al: "r", mw: 190, n: "Name" });
        k.box(x, yy, ww, hh, { f: me ? "primary" : "muted/45", r: 9, an: { scale: [[0.14, [2, 100], E.OUT], [a - 0.04, [sFrom, 100], E.EVEN], [a, [sFrom, 100], E.INOUT], [b, [100, 100]]] }, pv: [x, yy + hh / 2] });
        k.text(P.short(v[id]), x + ww + 16, yy + hh / 2, 23, { w: 700, fx: { do: "count", at: [a, b], from: v[id] * sFrom / 100, ease: "inout" }, an: { move: [[0.14, -ww * 0.98, dy, E.OUT], [a - 0.04, -ww * (1 - sFrom / 100), dy, E.EVEN], [a, -ww * (1 - sFrom / 100), dy, E.INOUT], [b, 0, 0]] }, n: "Value" });
      });
    });
  });
});
