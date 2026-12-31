/*
 * More charts and more typography: comparisons, rankings, goals, plans,
 * chapter cards, counted lists, countdowns.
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
  function parts(s, n, d) {
    var a = String(s == null ? "" : s).split(",").map(function (x) { return x.trim(); }).filter(Boolean);
    while (a.length < n && d && d[a.length]) { a.push(d[a.length]); }
    return a.slice(0, n);
  }
  /* "20, 34, 51" -> [20, 34, 51]; d when there are fewer than two numbers in it. */
  function nums(s, n, d) {
    var a = String(s == null ? "" : s).split(",").map(function (x) { return parseFloat(x); }).filter(function (x) { return !isNaN(x); }).slice(0, n);
    return a.length > 1 ? a : d;
  }
  function amount(s, d) { var m = /-?[\d,]*\.?\d+/.exec(String(s)); return m ? Number(m[0].replace(/,/g, "")) : d; }
  function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }

  /* ---------- Charts ---------- */

  A({
    id: "data-line-compare", name: "This Year vs Last Year", cat: "data-charts", tags: ["line chart", "comparison", "growth", "year", "trend"], move: "rise", ease: "out", style: "Data", pop: true, dur: 2.8,
    desc: "Last year is drawn first as a dashed line, then this year runs past it and its lead is called out.",
    controls: [["chartTitle", "Title", "Monthly revenue"], ["seriesA", "This Year", "This year"], ["valuesA", "This Year Values", "24, 31, 38, 36, 49, 61, 74, 92"], ["seriesB", "Last Year", "Last year"], ["valuesB", "Last Year Values", "22, 25, 29, 33, 35, 40, 44, 48"], ["leadText", "Call-out", "+92%"]]
  }, {
    w: 1100, h: 640, enter: 0.18,
    best: "Growth stories: one glance shows how far you have come.",
    tip: "Type both rows of numbers separated by commas, up to twelve each. They share one scale, so the gap is honest."
  }, function (k, c, w, h) {
    var m = 48, a = nums(c.valuesA, 12, [24, 31, 38, 36, 49, 61, 74, 92]), b = nums(c.valuesB, 12, [22, 25, 29, 33, 35, 40, 44, 48]), hi = Math.max.apply(null, a.concat(b)) * 1.08, x = m, y = 176, cw = w - m * 2 - 130, ch = h - 176 - 96, pa, pb;
    k.g("Title", { rise: [0.04, 0.2, 16] }, function () { k.text(c.chartTitle, m, 66, 32, { w: 700, mw: 560, n: "Text" }); });
    k.g("Legend", { rise: [0.08, 0.24, 16] }, function () { var x2 = m + 46 + k.width(c.seriesA, 18) + 44; k.line(m, 118, m + 30, 118, { s: "primary", sw: 5 }); k.text(c.seriesA, m + 44, 118, 18, { c: "muted", mw: 300, n: "This year" }); k.line(x2, 118, x2 + 30, 118, { s: "muted", sw: 4, dash: [7, 7], cap: 1 }); k.text(c.seriesB, x2 + 44, 118, 18, { c: "muted", mw: 300, n: "Last year" }); });
    k.g("Grid", { fade: [0.08, 0.24] }, function () { k.rules(x, y, w - m * 2, ch, 4); a.forEach(function (v, i) { k.text(String(i + 1), x + cw * i / (a.length - 1), y + ch + 34, 16, { c: "muted", al: "c", n: "Month " + (i + 1) }); }); });
    k.g("Last year", { fade: [0.18, 0.4] }, function () { pb = b.map(function (v, i) { return [x + cw * i / (b.length - 1), y + ch - ch * v / hi]; }); k.curve(pb, { s: "muted", sw: 3.5, dash: [9, 9] }); });
    k.g("This year", null, function () { pa = k.lineChart(x, y, cw, ch, a, { min: 0, max: hi, at: 0.34, len: 0.42, sw: 6 }); });
    k.g("Lead", { fade: [0.76, 0.86] }, function () { var p = pa[pa.length - 1], q = pb[pb.length - 1], x2 = p[0] + 26; k.line(x2, p[1] + 4, x2, q[1] - 4, { s: "success", sw: 3 }); k.line(x2 - 8, p[1] + 4, x2 + 8, p[1] + 4, { s: "success", sw: 3 }); k.line(x2 - 8, q[1] - 4, x2 + 8, q[1] - 4, { s: "success", sw: 3 }); k.text(c.leadText, x2 + 18, (p[1] + q[1]) / 2, 25, { w: 700, mw: 96, n: "Text" }); });
  });

  A({
    id: "data-leaderboard", name: "Leaderboard", cat: "data-charts", tags: ["ranking", "leaderboard", "top", "scores", "winner"], move: "rise", ease: "out", style: "Data", pop: true, dur: 2.8,
    desc: "Names are ranked with bars and points; the list builds from last place up and the winner gets a gold frame.",
    controls: [["boardTitle", "Title", "Top teams this month"], ["unitText", "Unit", "points"]]
  }, {
    w: 900, h: 660, enter: 0.18, csv: "Northwind, 1840\nBluebird, 1620\nLumen Labs, 1390\nPaper Kite, 1120\nOak Street, 860",
    best: "Sales contests, app rankings, survey winners.",
    tip: "Paste up to six rows as \u201Cname, number\u201D in any order. They are sorted for you."
  }, function (k, c, w, h) {
    var m = 44, rows = k.data().slice(0, 6).sort(function (a, b) { return b.value - a.value; }), n = Math.max(1, rows.length), max = Math.max.apply(null, rows.map(function (r) { return r.value; }).concat(1)), rh = Math.min(104, (h - 122 - 30) / n);
    k.g("Title", { rise: [0.04, 0.2, 16] }, function () { k.text(c.boardTitle, m, 68, 32, { w: 700, mw: w - m * 2, n: "Text" }); });
    rows.forEach(function (r, i) {
      var y = 122 + i * rh, a = 0.12 + (n - 1 - i) * 0.09, cy = y + rh / 2, bx = m + 146, bw = w - m * 2 - 146 - 170;
      k.g("Place " + (i + 1), { rise: [a, a + 0.18, 24] }, function () {
        if (i === 0) { k.box(m - 12, y + 4, w - m * 2 + 24, rh - 8, { f: "warning/12", s: "warning/50", sw: 2, r: 16 }); }
        k.dot(m + 24, cy, 23, { f: i === 0 ? "warning" : "raised2" }); k.text(String(i + 1), m + 24, cy, 20, { w: 800, al: "c", c: i === 0 ? "black" : "muted", n: "Place" });
        k.avatar(m + 92, cy, 25, i, { txt: String(r.label).charAt(0).toUpperCase() });
        k.text(r.label, bx, cy - 15, 20, { w: 600, mw: bw, n: "Name" });
        k.progress(bx, cy + 10, bw, 11, 100 * Math.max(0, r.value) / max, { f: i === 0 ? "warning" : "primary", at: a + 0.06, len: 0.24 });
        k.text(P.comma(r.value), w - m - 8, cy - 10, 25, { w: 700, al: "r", fx: { do: "count", at: [a + 0.04, Math.min(1, a + 0.3)] }, n: "Points" }); k.text(c.unitText, w - m - 8, cy + 18, 15.5, { c: "muted", al: "r", mw: 140, n: "Unit" });
      });
    });
  });

  A({
    id: "data-stat-row", name: "Three Big Numbers", cat: "data-charts", tags: ["stats", "numbers", "kpi", "counter", "results"], move: "rise", ease: "out", style: "Data", pop: true, dur: 2.2,
    desc: "Three large numbers count up side by side, each with a symbol and a short line below.",
    controls: [["numbersList", "Numbers", "12K, 98%, 4.9"], ["labelsList", "Labels", "Active teams, Would recommend it, Average rating"]]
  }, {
    w: 1500, h: 420, card: null, enter: 0.1,
    best: "The proof moment in the middle of a product video.",
    tip: "Write the numbers the way they should look: 12K, 98%, $4.2M. Only the digits count up."
  }, function (k, c, w, h) {
    var v = parts(c.numbersList, 3, ["12K", "98%", "4.9"]), l = parts(c.labelsList, 3, ["", "", ""]), cw = w / 3, ic = ["users", "heart", "star"];
    v.forEach(function (s, i) {
      var a = 0.03 + i * 0.1, cx = cw * i + cw / 2, big = Math.min(136, 136 * (cw - 50) / Math.max(1, k.width(s, 136, { w: 800 })));
      if (i) { k.g("Divider " + i, null, function () { k.line(cw * i, 90, cw * i, h - 90, { s: "muted/40", sw: 2.5, cap: 1, an: { draw: [a, a + 0.3] } }); }); }
      k.g("Number " + (i + 1), { rise: [a, a + 0.3, 40] }, function () {
        k.dot(cx, 62, 36, { f: "primary/20" }); k.icon(ic[i], cx, 62, 36, { c: "primary" });
        k.text(s, cx, 206, big, { w: 800, al: "c", fx: { do: "count", at: [a + 0.05, a + 0.6] }, n: "Number" });
        if (l[i]) { k.text(l[i], cx, 336, 31, { c: "muted", al: "c", mw: cw - 40, n: "Label" }); }
      });
    });
  });

  A({
    id: "data-stacked-bars", name: "Stacked Bars", cat: "data-charts", tags: ["stacked", "bar chart", "breakdown", "channels", "parts"], move: "rise", ease: "out", style: "Data", dur: 2.8,
    desc: "Columns grow in three layers, so people see the total and what it is made of at the same time.",
    controls: [["chartTitle", "Title", "Sales by channel"], ["seriesNames", "Parts", "Website, Shops, Partners"], ["valuesA", "Bottom Values", "20, 24, 27, 33, 38, 44"], ["valuesB", "Middle Values", "12, 13, 17, 16, 21, 25"], ["valuesC", "Top Values", "6, 8, 9, 13, 14, 19"], ["labelsList", "Labels", "Jan, Feb, Mar, Apr, May, Jun"]]
  }, {
    w: 1040, h: 660, enter: 0.18,
    best: "Where the money, the traffic or the time comes from.",
    tip: "Keep the same amount of numbers in all three rows. The legend uses the names you type in Parts."
  }, function (k, c, w, h) {
    var m = 48, A1 = nums(c.valuesA, 8, [20, 24, 27, 33, 38, 44]), n = A1.length, B1 = nums(c.valuesB, 8, [12, 13, 17, 16, 21, 25]), C1 = nums(c.valuesC, 8, [6, 8, 9, 13, 14, 19]), names = parts(c.seriesNames, 3, ["Website", "Shops", "Partners"]), labels = parts(c.labelsList, 8, []), y = 166, ch = h - y - 86, tot = A1.map(function (v, i) { return v + (B1[i] || 0) + (C1[i] || 0); }), max = Math.max.apply(null, tot.concat(1)) * 1.1, cw = (w - m * 2) / n, bw = Math.min(100, cw * 0.62), tones = ["primary", "secondary", "s3"], lx = m;
    k.g("Title", { rise: [0.04, 0.2, 16] }, function () { k.text(c.chartTitle, m, 66, 32, { w: 700, mw: w - m * 2, n: "Text" }); });
    k.g("Legend", { rise: [0.08, 0.24, 16] }, function () { names.forEach(function (s, i) { k.dot(lx + 8, 114, 7.5, { f: tones[i] }); k.text(s, lx + 26, 114, 18, { c: "muted", mw: 240, n: s }); lx += 26 + Math.min(240, k.width(s, 18)) + 34; }); });
    k.g("Grid", { fade: [0.08, 0.22] }, function () { k.rules(m, y, w - m * 2, ch, 4); });
    A1.forEach(function (v, i) {
      var x = m + cw * i + (cw - bw) / 2, base = y + ch, a = 0.18 + i * 0.05;
      k.g("Column " + (i + 1), null, function () {
        [v, B1[i] || 0, C1[i] || 0].forEach(function (q, s) {
          var bh = Math.max(0, ch * q / max), t = a + s * 0.12;
          if (bh < 3) { return; }
          k.box(x, base - bh, bw, bh - 3, { f: tones[s], r: s === 2 ? [7, 7, 0, 0] : 0, an: { growY: [t, t + 0.2] } }); base -= bh;
        });
        k.text(String(Math.round(tot[i] * 10) / 10), x + bw / 2, base - 22, 19, { w: 700, al: "c", an: { fade: [a + 0.38, a + 0.46] }, n: "Total" });
        if (labels[i]) { k.text(labels[i], x + bw / 2, y + ch + 32, 17, { c: "muted", al: "c", mw: cw - 6, n: "Label" }); }
      });
    });
  });

  A({
    id: "data-goal-tracker", name: "Goal Thermometer", cat: "data-charts", tags: ["goal", "target", "fundraising", "progress", "milestone"], move: "pop", ease: "out", style: "Data", dur: 2.6,
    desc: "A bar fills toward a goal past two milestones; the amount counts along and a flag marks the target.",
    controls: [["goalTitle", "Title", "Road to 10,000 customers"], ["currentText", "Now", "8,400"], ["goalText", "Goal", "10,000"], ["noteText", "Note", "Only 1,600 to go"]]
  }, {
    w: 1080, h: 420, enter: 0.2,
    best: "Fundraising, launches and yearly goals.",
    tip: "The bar is worked out from Now and Goal. Reach or pass the goal and it turns green."
  }, function (k, c, w, h) {
    var m = 56, g = Math.max(1e-6, amount(c.goalText, 100)), f = lim(amount(c.currentText, 0) / g, 0, 1), full = f >= 1, y = 246, bw = w - m * 2, tone = full ? "success" : "primary", fx = m + Math.max(44, bw * f), a = 0.24, b = 0.8;
    k.g("Title", { rise: [0.04, 0.2, 16] }, function () { k.text(c.goalTitle, m, 74, 31, { w: 700, mw: 640, n: "Text" }); });
    k.g("Goal", { rise: [0.08, 0.24, 16] }, function () { k.text(c.goalText, w - m, 78, 31, { w: 700, al: "r", mw: 260, n: "Goal" }); k.icon("flag", w - m - Math.min(260, k.width(c.goalText, 31, { w: 700 })) - 28, 78, 30, { c: "warning" }); });
    k.g("Track", { fade: [0.08, 0.22] }, function () { k.box(m, y - 22, bw, 44, { f: "raised2", r: "pill" }); });
    k.g("Fill", null, function () { k.box(m, y - 22, fx - m, 44, { f: tone, r: "pill", an: { growX: [a, b, "l"] } }); });
    [0.25, 0.5, 0.75].forEach(function (q, i) { k.g("Milestone " + (i + 1), { fade: [0.12 + i * 0.03, 0.26 + i * 0.03] }, function () { k.dot(m + bw * q, y, 5, { f: "text/70" }); k.text(Math.round(q * 100) + "%", m + bw * q, y + 52, 17, { c: "muted", al: "c", n: "Text" }); }); });
    k.g("Amount", { fade: [a, a + 0.08], move: [[a, -(fx - m) * 0.92, 0, E.OUT], [b, 0, 0]] }, function () { var tw = k.width(c.currentText, 26, { w: 700 }) + 44, x = lim(fx - tw / 2, m, w - m - tw); k.box(x, y - 96, tw, 52, { f: tone, r: 12 }); k.poly([[fx - 14, y - 46], [fx + 6, y - 46], [fx - 4, y - 34]], { f: tone, close: 1 }); k.text(c.currentText, x + tw / 2, y - 70, 26, { w: 700, al: "c", c: full ? "white" : "on", fx: { do: "count", at: [a, b] }, n: "Number" }); });
    k.g("Note", { rise: [0.78, 0.94, 14] }, function () { k.text(c.noteText, w / 2, h - 52, 22, { c: "muted", al: "c", mw: bw, n: "Text" }); });
  });

  A({
    id: "data-before-after", name: "Before and After", cat: "data-charts", tags: ["before after", "comparison", "improvement", "faster", "result"], move: "rise", ease: "out", style: "Data", pop: true, dur: 2.4,
    desc: "Two bars tell the story: the old way in gray, the new way in color, and the difference as one big number.",
    controls: [["chartTitle", "Title", "Time to close the books"], ["beforeLabel", "Before Label", "Before"], ["beforeText", "Before Value", "14 days"], ["afterLabel", "After Label", "With Acme"], ["afterText", "After Value", "3 days"], ["resultText", "Result", "4.6x faster"]]
  }, {
    w: 1080, h: 560, enter: 0.18,
    best: "Case studies and the \u201Cwhy switch\u201D moment.",
    tip: "Bar lengths follow the two values, so use the same unit in both. Result is free text: 4.6x faster, 78% less."
  }, function (k, c, w, h) {
    var m = 56, a = Math.abs(amount(c.beforeText, 14)), b = Math.abs(amount(c.afterText, 3)), max = Math.max(a, b, 1e-6), full = w - m * 2 - 200;
    k.g("Title", { rise: [0.04, 0.2, 16] }, function () { k.text(c.chartTitle, m, 72, 32, { w: 700, mw: w - m * 2, n: "Text" }); });
    [[c.beforeLabel, c.beforeText, a, "muted/55", 0.16], [c.afterLabel, c.afterText, b, "primary", 0.42]].forEach(function (r, i) {
      var y = 168 + i * 128, bw = Math.max(14, full * r[2] / max), t = r[4];
      k.g(i ? "After" : "Before", { rise: [t - 0.04, t + 0.12, 14] }, function () { k.text(r[0], m, y - 28, 20, { c: "muted", w: 600, mw: 400, n: "Label" }); });
      k.g(i ? "After bar" : "Before bar", null, function () { k.box(m, y, bw, 62, { f: r[3], r: [6, 12, 12, 6], an: { growX: [t, t + 0.3, "l"] } }); k.text(r[1], m + bw + 22, y + 31, 27, { w: 700, mw: 190, an: { left: [t + 0.2, t + 0.34, 20] }, n: "Value" }); });
    });
    k.g("Result", { pop: [0.74, 0.92, 60] }, function () { var tw = Math.min(700, k.width(c.resultText, 40, { w: 800 })); k.box(m, h - 118, tw + 118, 78, { f: "success/18", r: 20 }); k.icon("bolt", m + 46, h - 79, 40, { c: "success" }); k.text(c.resultText, m + 84, h - 79, 40, { w: 800, mw: 700, n: "Text" }); });
  });

  A({
    id: "data-survey-bars", name: "Survey Results", cat: "data-charts", tags: ["survey", "poll", "answers", "percent", "research"], move: "rise", ease: "out", style: "Data", dur: 2.6,
    desc: "A question with its answers as bars; the most chosen one is highlighted in color.",
    controls: [["questionText", "Question", "What slows your team down most?"], ["footText", "Small Print", "Example data, 420 answers"]]
  }, {
    w: 1040, h: 640, enter: 0.18, csv: "Too many meetings, 46\nLooking for files, 27\nWaiting for approval, 18\nOther, 9",
    best: "Reports, research posts and problem scenes.",
    tip: "Paste up to six answers as \u201Canswer, percent\u201D. Say in Small Print where your numbers come from."
  }, function (k, c, w, h) {
    var m = 52, rows = k.data().slice(0, 6), n = Math.max(1, rows.length), best = 0, y0 = 158, rh = Math.min(106, (h - y0 - 74) / n), max = Math.max.apply(null, rows.map(function (r) { return r.value; }).concat(1));
    rows.forEach(function (r, i) { if (r.value > rows[best].value) { best = i; } });
    k.g("Question", { rise: [0.04, 0.2, 16] }, function () { k.title(c.questionText, m, 76, w - m * 2, 35, { w: 700 }); });
    k.list(rows, "Answer", { at: 0.14, step: 0.07, len: 0.18, d: 18 }, function (r, i, a) {
      var y = y0 + i * rh, bw = w - m * 2 - 110;
      k.text(r.label, m, y + 18, 20, { w: 600, mw: bw, n: "Answer" }); k.box(m, y + 38, bw, 28, { f: "raised", r: 8 }); k.box(m, y + 38, Math.max(10, bw * Math.max(0, r.value) / max), 28, { f: i === best ? "primary" : "muted/50", r: 8, an: { growX: [a + 0.06, Math.min(1, a + 0.36), "l"] } });
      k.text(r.value + "%", w - m, y + 52, 26, { w: 700, al: "r", fx: { do: "count", at: [a + 0.06, Math.min(1, a + 0.36)] }, n: "Percent" });
    });
    k.g("Small print", { fade: [0.6, 0.76] }, function () { k.text(c.footText, m, h - 38, 16, { c: "faint", mw: w - m * 2, n: "Text" }); });
  });

  A({
    id: "data-pictogram", name: "9 out of 10 People", cat: "data-charts", tags: ["pictogram", "people", "ratio", "icons", "share"], move: "pop", ease: "out", style: "Data", pop: true, dur: 2.4,
    desc: "Ten little people pop in and most of them light up: a share that needs no chart to be understood.",
    controls: [["peopleCount", "Lit People", 9, 0, 10, 1], ["bigText", "Big Text", "9 out of 10"], ["lineText", "Line", "teams stay after the free trial"]]
  }, {
    w: 1160, h: 460, card: null, enter: 0.08,
    best: "Turning a percentage into something people remember.",
    tip: "Lit People only colors the figures; write the matching number in Big Text yourself."
  }, function (k, c, w, h) {
    var n = Math.round(lim(num(c.peopleCount, 9), 0, 10)), st = 104, x0 = w / 2 - st * 4.5;
    function person(x, col) { k.dot(x, 62, 26, { f: col, pv: [x, 110] }); k.box(x - 34, 98, 68, 92, { f: col, r: [34, 34, 14, 14], pv: [x, 110] }); }
    k.list([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], "Person", { at: 0.02, step: 0.02, len: 0.18, in: "pop", d: 40 }, function (q, i) { person(x0 + i * st, "raised2"); });
    k.list([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].slice(0, n), "Lit person", { at: 0.3, step: 0.035, len: 0.14, in: "pop", d: 70 }, function (q, i) { person(x0 + i * st, "primary"); });
    k.g("Big text", { rise: [0.42, 0.64, 30] }, function () { k.title(c.bigText, w / 2, 294, w - 60, 100, { al: "c", max: 1 }); });
    k.g("Line", { rise: [0.52, 0.74, 24] }, function () { k.text(c.lineText, w / 2, 398, 35, { c: "muted", al: "c", mw: w - 60, n: "Text" }); });
  });

  A({
    id: "data-gantt-timeline", name: "Project Timeline", cat: "data-charts", tags: ["gantt", "timeline", "plan", "project", "schedule"], move: "rise", ease: "out", style: "Data", dur: 3,
    desc: "Tasks stretch out over eight weeks like a project plan while a line for today moves across them.",
    controls: [["planTitle", "Title", "Launch plan"], ["tasksList", "Tasks", "Research, Design, Build, Testing, Launch"], ["todayWeek", "Today (Week)", 5, 1, 8, 0.5]]
  }, {
    w: 1180, h: 640, enter: 0.18,
    best: "Project tools, agencies and \u201Chow we work\u201D scenes.",
    tip: "Up to six tasks, separated by commas. Drag the ends of a bar in the precomp to change how long a task takes."
  }, function (k, c, w, h) {
    var m = 44, items = parts(c.tasksList, 6, []), n = Math.max(1, items.length), x0 = 270, cw = (w - x0 - m) / 8, y0 = 172, rh = Math.min(92, (h - y0 - 30) / n), span = [[0, 2], [1.2, 2.4], [2.6, 3.2], [4.8, 1.8], [6.4, 1.4], [7, 1]], tone = ["primary", "secondary", "s3", "s4", "s5", "primary"], tx = x0 + cw * lim(num(c.todayWeek, 5), 0, 8);
    k.g("Title", { rise: [0.03, 0.18, 16] }, function () { k.text(c.planTitle, m, 66, 32, { w: 700, mw: 620, n: "Text" }); });
    k.g("Weeks", { fade: [0.08, 0.22] }, function () { var i; for (i = 0; i < 8; i++) { k.text("W" + (i + 1), x0 + cw * i + cw / 2, 108, 17, { c: "muted", al: "c", n: "Week " + (i + 1) }); k.line(x0 + cw * i, 152, x0 + cw * i, h - 30, { sw: 1.5, cap: 1 }); } });
    k.list(items, "Task", { at: 0.1, step: 0.05, len: 0.18, d: 16 }, function (s, i, a) {
      var y = y0 + i * rh, s0 = span[i], bx = x0 + cw * s0[0], bw = cw * s0[1], done = lim((tx - bx) / bw, 0, 1);
      k.text(s, m, y + rh / 2, 20, { w: 600, mw: 210, n: "Name" });
      k.box(bx, y + 14, bw, rh - 28, { f: tone[i] + "/35", r: 12, an: { growX: [a + 0.05, a + 0.3, "l"] } });
      if (done > 0.04) { k.box(bx, y + 14, bw * done, rh - 28, { f: tone[i], r: 12, an: { growX: [0.62, 0.9, "l"] } }); }
    });
    k.layer("Today");
    k.g("Today line", { fade: [0.54, 0.6], move: [[0.54, x0 - tx, 0, E.INOUT], [0.9, 0, 0]] }, function () { k.line(tx, 160, tx, h - 26, { s: "danger", sw: 3.5 }); k.pill("Today", tx, 150, 15.5, { al: "c", f: "danger", c: "white" }); });
  });

  A({
    id: "data-live-counter", name: "Live Counter", cat: "data-charts", tags: ["live", "counter", "real time", "odometer", "visitors"], move: "pop", ease: "out", style: "Data", dur: 2.6, loop: true,
    desc: "A big number races up next to a blinking live dot, with a row of moving bars underneath.",
    controls: [["labelText", "Label", "Messages sent today"], ["numberText", "Number", "2,481,960"], ["liveText", "Live Tag", "Live"]]
  }, {
    w: 980, h: 500, enter: 0.2,
    best: "Scale: how much happens on your platform right now.",
    tip: "The number stops at your value, the bars keep moving for as long as the layer lasts."
  }, function (k, c, w, h) {
    var m = 52, i, n = 28, st = (w - m * 2) / n;
    k.g("Live tag", { rise: [0.04, 0.2, 14] }, function () { var tw = Math.min(180, k.width(c.liveText, 19, { w: 700 })); k.box(m, 42, tw + 62, 44, { f: "danger/18", r: "pill" }); k.dot(m + 25, 64, 7.5, { f: "danger", an: { pulse: [30, 100, 0.6] } }); k.text(c.liveText, m + 44, 64, 19, { w: 700, mw: 180, n: "Text" }); });
    k.g("Label", { rise: [0.08, 0.24, 14] }, function () { k.text(c.labelText, m, 132, 25, { c: "muted", mw: w - m * 2, n: "Text" }); });
    k.g("Number", { rise: [0.1, 0.28, 24] }, function () { var sz = Math.min(142, 142 * (w - m * 2) / Math.max(1, k.width(c.numberText, 142, { w: 800 }))); k.text(c.numberText, m, 240, sz, { w: 800, fx: { do: "count", at: [0.12, 0.94] }, n: "Text" }); });
    k.g("Bars", { fade: [0.2, 0.36] }, function () { for (i = 0; i < n; i++) { k.box(m + i * st, 350, st * 0.6, 100, { f: "primary" + (i % 4 === 3 ? "" : "/55"), r: 4, pv: [m + i * st + st * 0.3, 450], an: { cycle: { at: -((i * 0.37) % 1), back: 1, s: [[0, [100, 22 + (i * 17) % 30], E.SINE], [0.5 + (i * 7 % 5) * 0.09, [100, 62 + (i * 29) % 38], E.SINE]] } } }); } });
  });

  /* ---------- Typography ---------- */

  A({
    id: "type-split-lines", name: "Split Headline", cat: "typography", tags: ["split", "headline", "reveal", "two lines", "impact"], move: "fade", ease: "out", style: "Type", pop: true, dur: 2,
    desc: "Two lines slide in from opposite sides and meet at a bar that opens between them.",
    controls: [["lineOne", "Top Line", "Less busywork."], ["lineTwo", "Bottom Line", "More good work."], ["slideDist", "Travel", 260, 40, 600, 10, "px"]]
  }, {
    w: 1500, h: 460, card: null, enter: 0.06,
    best: "Contrast lines: old and new, problem and answer.",
    tip: "Keep both lines about the same length. Travel sets how far each one slides."
  }, function (k, c, w, h) {
    var d = num(c.slideDist, 260);
    k.g("Bar", null, function () { k.box(w / 2 - 300, h / 2 - 4, 600, 8, { f: "primary", r: "pill", an: { growX: [0, 0.3, "c"] } }); });
    k.g("Top line", { left: [0.12, 0.52, d] }, function () { k.title(c.lineOne, w / 2, h / 2 - 104, w - 40, 136, { al: "c", max: 1 }); });
    k.g("Bottom line", { right: [0.2, 0.6, d] }, function () { k.title(c.lineTwo, w / 2, h / 2 + 104, w - 40, 136, { al: "c", max: 1, c: "primary" }); });
  });

  A({
    id: "type-line-by-line", name: "Text Block, Line by Line", cat: "typography", tags: ["paragraph", "lines", "statement", "story", "reveal"], move: "fade", ease: "out", style: "Type", dur: 3,
    desc: "A longer thought appears one line at a time, each sharpening out of a soft blur.",
    controls: [["bodyText", "Text", "We started with one simple idea: planning should take minutes, not meetings. So we built the tool we always wanted."], ["alignMode", "Align", ["left", "center"]]]
  }, {
    w: 1400, h: 560, card: null, enter: 0.05,
    best: "Mission statements, story openers and voice-over text.",
    tip: "About 20 to 30 words read best. Longer text gets smaller so that it always fits in five lines."
  }, function (k, c, w, h) {
    var f = k.fit(c.bodyText, w - 20, 68, { w: 700, max: 5 }), mid = c.alignMode === "center", lh = f.size * 1.32;
    k.g("Text", null, function () { k.text(f.lines, mid ? w / 2 : 0, h / 2 - (f.lines.length - 1) * lh / 2, f.size, { w: 700, al: mid ? "c" : "l", lh: 1.32, mw: w, fx: { do: "in", by: "l", at: [0, 0.8], dy: f.size * 0.5, blur: 14 }, n: "Text" }); });
  });

  A({
    id: "type-boxed-words", name: "Boxed Words", cat: "typography", tags: ["boxes", "words", "labels", "bold", "blocks"], move: "fade", ease: "out", style: "Type", pop: true, dur: 1.8,
    desc: "Every word lands in its own colored box with a slight tilt, like stickers on a wall.",
    controls: [["phraseText", "Words", "Made for teams that ship"], ["tiltDeg", "Tilt", 4, 0, 12, 1, "deg"]]
  }, {
    w: 1500, h: 440, card: null, enter: 0.05,
    best: "Playful brands, social posts and energetic openers.",
    tip: "Three to eight words. Set Tilt to 0 for a clean, straight look."
  }, function (k, c, w, h) {
    var ws = String(c.phraseText || "").split(/\s+/).filter(Boolean).slice(0, 8), sz = 100, rows, tilt = num(c.tiltDeg, 4), tones = [["primary", "on"], ["text", "bg"], ["raised2", "text"], ["secondary", "onsec"]], i = 0;
    function lay() { var x = 0; rows = [[]]; ws.forEach(function (s) { var b = k.width(s, sz, { w: 800 }) + sz * 0.6; if (x + b > w && x > 0) { rows.push([]); x = 0; } rows[rows.length - 1].push([s, b]); x += b + sz * 0.16; }); }
    lay();
    while (sz > 40 && (rows.length > 2 || rows.some(function (r) { return sum(r.map(function (q) { return q[1]; })) > w; }))) { sz *= 0.92; lay(); }
    rows.forEach(function (r, ri) {
      var tot = sum(r.map(function (q) { return q[1]; })) + (r.length - 1) * sz * 0.16, x = w / 2 - tot / 2, y = h / 2 + (ri - (rows.length - 1) / 2) * sz * 1.72;
      r.forEach(function (q) { var a = 0.02 + i * 0.09, t = tones[i % 4], cx = x + q[1] / 2, end = tilt * (i % 2 ? 1 : -1) * 0.6; k.layer("Word " + (i + 1)); k.g("Word " + (i + 1), { pop: [a, a + 0.24, 40], rot: [[a, end * 4, E.OUT], [a + 0.24, end]] }, function () { if (t[0] === "raised2") { k.box(x, y - sz * 0.72, q[1], sz * 1.44, { f: "solid", r: 16 }); } k.box(x, y - sz * 0.72, q[1], sz * 1.44, { f: t[0], r: 16 }); k.text(q[0], cx, y, sz, { w: 800, al: "c", c: t[1], n: "Text" }); }); x += q[1] + sz * 0.16; i++; });
    });
  });

  A({
    id: "type-number-list", name: "Numbered List", cat: "typography", tags: ["list", "steps", "numbers", "reasons", "points"], move: "fade", ease: "out", style: "Type", pop: true, dur: 3,
    desc: "A headline and up to four numbered points that arrive one after another.",
    controls: [["headline", "Headline", "Three reasons to switch"], ["itemsList", "Points", "Set up in ten minutes, Works with your tools, No yearly contract"]]
  }, {
    w: 1300, h: 760, card: null, enter: 0.05,
    best: "Explainers, tips and talking points.",
    tip: "Separate the points with commas. Match each point to your voice-over by sliding its layers in the precomp."
  }, function (k, c, w, h) {
    var it = parts(c.itemsList, 4, []), n = Math.max(1, it.length), rh = Math.min(170, (h - 180) / n), st = Math.min(0.2, 0.6 / n);
    k.g("Headline", { rise: [0, 0.2, 40] }, function () { k.title(c.headline, 0, 60, w, 88, { max: 1 }); });
    it.forEach(function (s, i) { var a = 0.16 + i * st, y = 180 + i * rh + rh / 2; k.g("Point " + (i + 1), { left: [a, a + 0.2, 60] }, function () { k.box(0, y - 48, 96, 96, { f: i ? "primary/22" : "primary", r: 24 }); k.text(String(i + 1), 48, y, 50, { w: 800, al: "c", c: i ? "text" : "on", n: "Number" }); k.text(s, 132, y, 52, { w: 600, mw: w - 140, n: "Text" }); }); });
  });

  A({
    id: "type-big-number", name: "One Huge Number", cat: "typography", tags: ["number", "huge", "counter", "impact", "fact"], move: "fade", ease: "out", style: "Type", pop: true, dur: 2.2,
    desc: "A giant number counts up over a soft glow, with one line to explain it.",
    controls: [["numberText", "Number", "10x"], ["lineText", "Line", "faster than doing it by hand"]]
  }, {
    w: 1400, h: 680, card: null, enter: 0.05,
    best: "One fact that should stick.",
    tip: "Short numbers get the biggest: 10x, 98%, $4M. Hold the frame for a second after it stops."
  }, function (k, c, w, h) {
    var sz = Math.min(400, 400 * (w - 40) / Math.max(1, k.width(c.numberText, 400, { w: 800 })));
    k.g("Glow", { fade: [0, 0.4], breathe: [94, 106, 2.2] }, function () { k.oval(w / 2, 270, 980, 440, { f: "primary/30" }); }, { blur: 150 });
    k.g("Number", { zoom: [0, 0.5, 70] }, function () { k.text(c.numberText, w / 2, 260, sz, { w: 800, al: "c", fx: { do: "count", at: [0.04, 0.66] }, n: "Text" }); });
    k.g("Line", { rise: [0.44, 0.7, 34] }, function () { k.title(c.lineText, w / 2, 570, w - 80, 56, { al: "c", w: 600, c: "muted", max: 2 }); });
  });

  A({
    id: "type-question-answer", name: "Question, then Answer", cat: "typography", tags: ["question", "answer", "hook", "faq", "problem"], move: "fade", ease: "out", style: "Type", dur: 3,
    desc: "A question types itself in, moves up and fades back, and the answer steps in underneath.",
    controls: [["questionText", "Question", "Still copying numbers by hand?"], ["answerText", "Answer", "Let Acme do it."]]
  }, {
    w: 1500, h: 520, card: null, enter: 0.05,
    best: "The first three seconds: name the problem, then the way out.",
    tip: "Keep the answer shorter than the question; it hits harder."
  }, function (k, c, w, h) {
    k.g("Question", { move: [[0.5, 0, 108, E.INOUT], [0.66, 0, 0]], op: [[0.5, 100, E.EVEN], [0.66, 48]] }, function () { k.title(c.questionText, w / 2, h / 2 - 108, w - 40, 88, { al: "c", w: 700, fx: { do: "type", at: [0.03, 0.4] } }); });
    k.g("Answer", { rise: [0.6, 0.8, 70] }, function () { k.title(c.answerText, w / 2, h / 2 + 92, w - 40, 144, { al: "c", c: "primary", max: 1 }); });
  });

  A({
    id: "type-chapter-card", name: "Chapter Card", cat: "typography", tags: ["chapter", "section", "title", "part", "divider"], move: "fade", ease: "out", style: "Type", dur: 2.4,
    desc: "A large number, a thin line and a chapter title: a calm divider between two parts of a video.",
    controls: [["chapterNumber", "Number", "02"], ["kickerText", "Small Line", "Chapter two"], ["headline", "Title", "How it works"]]
  }, {
    w: 1500, h: 480, card: null, enter: 0.05,
    best: "Longer videos, courses and webinars.",
    tip: "Use the same card for every chapter and change only the three texts; it gives the video a rhythm."
  }, function (k, c, w, h) {
    var nw = Math.min(480, k.width(c.chapterNumber, 330, { w: 800 }));
    k.g("Number", { left: [0, 0.34, 70] }, function () { k.text(c.chapterNumber, 0, h / 2, 330, { w: 800, c: "primary", mw: 480, n: "Text" }); });
    k.g("Line", null, function () { k.line(nw + 56, 70, nw + 56, h - 70, { s: "muted/60", sw: 4, an: { draw: [0.14, 0.46] } }); });
    k.g("Small line", { rise: [0.24, 0.46, 24] }, function () { k.text(c.kickerText, nw + 112, h / 2 - 92, 36, { c: "muted", w: 600, mw: w - nw - 120, n: "Text" }); });
    k.g("Title", { rise: [0.3, 0.56, 44] }, function () { k.title(c.headline, nw + 112, h / 2 + 34, w - nw - 120, 118, { max: 2 }); });
  });

  A({
    id: "type-underline-draw", name: "Hand-drawn Underline", cat: "typography", tags: ["underline", "hand drawn", "scribble", "emphasis", "headline"], move: "fade", ease: "out", style: "Type", pop: true, dur: 2,
    desc: "The headline rises in and a loose pen stroke underlines its last words.",
    controls: [["headline", "Headline", "Work that feels light"], ["lineColor", "Stroke Color", ["primary", "secondary", "warning"]], ["strokeSize", "Stroke Size", 14, 6, 28, 1, "px"]]
  }, {
    w: 1500, h: 380, card: null, enter: 0.05,
    best: "Friendly brands and any headline with one key word.",
    tip: "The stroke sits under the last two words. Its path is a normal shape path, so you can redraw it by hand."
  }, function (k, c, w, h) {
    var r, last, tw, x, y, sw = num(c.strokeSize, 14);
    k.g("Headline", null, function () { r = k.title(c.headline, w / 2, h / 2 - 20, w - 20, 138, { al: "c", max: 2, fx: { do: "in", by: "w", at: [0, 0.5], dy: 70 } }); });
    last = String(r.lines[r.lines.length - 1]); tw = Math.min(w - 20, k.width(last, r.size, { w: 800 }));
    x = w / 2 + tw / 2; tw = Math.min(tw, k.width(last.split(" ").slice(-2).join(" "), r.size, { w: 800 })); y = h / 2 - 20 + r.height / 2 + r.size * 0.12;
    k.g("Pen stroke", null, function () { k.poly([[x - tw - 6, y + 16, 0, 0, tw * 0.24, -26], [x - tw * 0.4, y + 2, -tw * 0.14, -4, tw * 0.2, 4], [x + 10, y - 2, -tw * 0.1, 0, 30, 6], [x - tw * 0.55, y + 32, tw * 0.2, -10, 0, 0]], { s: c.lineColor, sw: sw, an: { draw: [0.44, 0.84, E.INOUT] } }); });
  });

  A({
    id: "type-word-stack", name: "Word Stack", cat: "typography", tags: ["stack", "repeat", "echo", "bold", "poster"], move: "fade", ease: "out", style: "Type", dur: 2.2, loop: true,
    desc: "One word stacked five times: the middle one is solid, its echoes drift sideways above and below.",
    controls: [["wordText", "Word", "LAUNCH"], ["driftDist", "Drift", 60, 0, 200, 5, "px"]]
  }, {
    w: 1500, h: 820, card: null, enter: 0.05,
    best: "Posters, event openers and music-driven cuts.",
    tip: "One short word in capitals works best. Set Drift to 0 for a still poster."
  }, function (k, c, w, h) {
    var sz = Math.min(190, 190 * (w - 200) / Math.max(1, k.width(c.wordText, 190, { w: 800 }))), st = sz * 0.86, d = num(c.driftDist, 60);
    [-2, 2, -1, 1, 0].forEach(function (q, i) { var a = Math.abs(q) * 0.1; k.g(q ? "Echo " + (i + 1) : "Main word", { rise: [a, a + 0.3, q ? -q * st : 40], op: null }, function () { k.text(c.wordText, w / 2, h / 2 + q * st, sz, { w: 800, al: "c", c: q ? (Math.abs(q) === 1 ? "primary/45" : "primary/18") : "text", an: q ? { float: [d * (q % 2 ? 1 : -1), 0, 1.6] } : null, n: "Text" }); }); });
  });

  A({
    id: "type-definition", name: "Dictionary Entry", cat: "typography", tags: ["definition", "dictionary", "word", "meaning", "explain"], move: "fade", ease: "out", style: "Type", dur: 2.8,
    desc: "A word, how it is spoken and what it means, set like an entry in a dictionary.",
    controls: [["wordText", "Word", "flow"], ["soundText", "Spoken", "[floh] noun"], ["meaningText", "Meaning", "The state in which work feels easy because everything you need is already there."]]
  }, {
    w: 1300, h: 560, card: null, enter: 0.05,
    best: "Naming a new idea, a feature or a feeling.",
    tip: "Write the meaning in your own voice; a small joke works well here."
  }, function (k, c, w, h) {
    k.g("Side line", null, function () { k.line(6, 40, 6, h - 40, { s: "primary", sw: 9, an: { draw: [0, 0.34] } }); });
    k.g("Word", { rise: [0.08, 0.32, 44] }, function () { k.title(c.wordText, 64, 110, w - 80, 158, { max: 1 }); });
    k.g("Spoken", { fade: [0.24, 0.42] }, function () { k.text(c.soundText, 68, 238, 38, { c: "muted", f: "mono", mw: w - 90, n: "Text" }); });
    k.g("Meaning", null, function () { var f = k.fit(c.meaningText, w - 90, 52, { w: 500, max: 4 }); k.text(f.lines, 66, 338, f.size, { w: 500, lh: 1.36, mw: w - 70, fx: { do: "in", by: "l", at: [0.34, 0.8], dy: 30 }, n: "Text" }); });
  });

  A({
    id: "type-ticker-tape", name: "Ticker Tape", cat: "typography", tags: ["ticker", "marquee", "news", "scroll", "band"], move: "fade", ease: "out", style: "Type", dur: 3, loop: true,
    desc: "Two bands of repeating text cross the whole frame in opposite directions, slightly tilted.",
    controls: [["textOne", "Band 1", "New season"], ["textTwo", "Band 2", "Out now"], ["tiltDeg", "Tilt", 4, 0, 14, 1, "deg"], ["loopSec", "Seconds per Round", 6, 2, 20, 0.5, "s"]]
  }, {
    full: 1, enter: 0.05,
    best: "Sales, drops, events: loud and hard to miss.",
    tip: "The bands loop for as long as the layer lasts. A higher number of seconds makes them calmer."
  }, function (k, c, w, h) {
    var fw = k.fw, fh = k.fh, cx = w / 2, cy = h / 2, sz = Math.min(fw, fh) * 0.085, len = Math.sqrt(fw * fw + fh * fh) + 200, tilt = num(c.tiltDeg, 4), sec = Math.max(1, num(c.loopSec, 6));
    [[c.textTwo, 1, "text", "bg"], [c.textOne, -1, "primary", "on"]].forEach(function (b, i) {
      var unit = String(b[0] || "").trim() + "   \u2022   ", uw = Math.max(sz, k.width(unit.replace(/ /g, "\u00A0"), sz, { w: 800 })), n = Math.min(24, Math.ceil(len / uw) + 2), s = "", j, y = cy + b[1] * sz * 0.95, a = i * 0.08, ang = tilt * -b[1];
      for (j = 0; j < n; j++) { s += unit; }
      k.layer("Band " + (2 - i));
      k.g("Band " + (2 - i), { rot: [[0, ang, E.EVEN], [0.01, ang]], slide: [a, a + 0.34, b[1] * -len, 0, E.OUT] }, function () { k.box(cx - len / 2 - 100, y - sz * 0.8, len + 200, sz * 1.6, { f: b[2], rr: 0, pv: [cx, y] }); k.text(s.replace(/ /g, "\u00A0"), cx, y, sz, { w: 800, al: "c", c: b[3], an: { fade: [a + 0.12, a + 0.26], drift: [uw * b[1] * Math.cos(ang * Math.PI / 180), uw * b[1] * Math.sin(ang * Math.PI / 180), sec] }, n: "Text" }); }, { pv: [cx, y] });
    });
  });

  A({
    id: "type-countdown-321", name: "3, 2, 1 Countdown", cat: "typography", tags: ["countdown", "3 2 1", "start", "intro", "timer"], move: "fade", ease: "out", style: "Type", pop: true, dur: 4,
    desc: "3, 2, 1 with a ring that empties each second, then your word bursts in.",
    controls: [["finalText", "Last Word", "GO!"], ["startNumber", "Start At", 3, 2, 5, 1]]
  }, {
    w: 900, h: 700, card: null, enter: 0.03,
    best: "Launches, live streams and challenge videos.",
    tip: "Each number lasts one beat. Set Duration to the start number plus one and every beat is exactly one second."
  }, function (k, c, w, h) {
    var n = Math.round(lim(num(c.startNumber, 3), 2, 5)), st = 1 / (n + 1), cx = w / 2, cy = h / 2, i;
    k.g("Ring track", { fade: [0, 0.05], out: [n * st - 0.02, n * st + 0.03] }, function () { k.dot(cx, cy, 270, { s: "raised2", sw: 20 }); });
    for (i = 0; i < n; i++) {
      (function (i) {
        var a = i * st, b = a + st;
        k.g("Ring " + (n - i), { op: [[a, 0, E.HOLD], [a + 0.004, 100, E.HOLD], [b - 0.004, 0]] }, function () { k.arc(cx, cy, 270, 0, 100, { s: "primary", sw: 20, an: { erase: [a, b - 0.01, E.EVEN] } }); });
        k.g("Number " + (n - i), { op: [[a, 0, E.EVEN], [a + st * 0.12, 100, E.EVEN], [b - st * 0.16, 100, E.EVEN], [b, 0]], scale: [[a, 160, E.OUT], [a + st * 0.3, 100, E.EVEN], [b - st * 0.16, 100, E.IN], [b, 70]] }, function () { k.text(String(n - i), cx, cy, 310, { w: 800, al: "c", n: "Text" }); });
      })(i);
    }
    k.g("Burst", { op: [[n * st, 0, E.EVEN], [n * st + 0.01, 90, E.OUT], [n * st + st * 0.6, 0]], scale: [[n * st, 30, E.OUT], [n * st + st * 0.6, 130]] }, function () { k.dot(cx, cy, 260, { s: "secondary", sw: 26 }); });
    k.g("Last word", { pop: [n * st, n * st + st * 0.4, 30] }, function () { k.title(c.finalText, cx, cy, w, 280, { al: "c", max: 1, c: "primary" }); });
  });
});
