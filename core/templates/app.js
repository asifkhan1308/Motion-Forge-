/*
 * Phone screens: chat, banking, fitness, music, delivery and more.
 * Each entry is a new template: what the catalog shows, then what is inside.
 * Drawn with the kit in core/saas-parts.js: card pixels, origin top left,
 * motion times as fractions of the template's length.
 */
(function (root, factory) {
  factory(typeof window !== "undefined" && window.document ? window.MF.saasParts : require("../saas-parts.js"));
})(this, function (P) {
  "use strict";

  var A = P.add, E = P.EASE, W = 430, H = 880;

  function num(v, d) { v = Number(v); return isNaN(v) ? d : v; }
  function lim(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function info(o) { o.w = W; o.h = H; o.card = null; return o; }

  /* The phone every template here sits in. Returns its screen. */
  function screen(k, o) { var s; k.g("Phone", null, function () { s = k.phone(0, 0, k.w, k.h, o); }); s.b = s.y + s.h; s.m = s.x + 24; s.cw = s.w - 48; s.cx = s.x + s.w / 2; s.r = s.x + s.w - 24; return s; }

  /* Clock and signal for screens whose picture runs up behind them. */
  function status(k, s, col) {
    k.g("Status bar", null, function () {
      k.box(k.w / 2 - k.w * 0.14, s.y + k.w * 0.035, k.w * 0.28, k.w * 0.075, { f: "#0A0B0F", r: "pill" });
      k.text("9:41", s.x + k.w * 0.09, s.y + k.w * 0.072, k.w * 0.042, { w: 700, c: col, n: "Clock" });
      k.icon("wifi", s.x + s.w - k.w * 0.16, s.y + k.w * 0.07, k.w * 0.05, { c: col });
      k.box(s.x + s.w - k.w * 0.115, s.y + k.w * 0.052, k.w * 0.065, k.w * 0.034, { f: col, rr: k.w * 0.01 });
    });
  }
  function homeBar(k, s, col) { k.box(s.cx - 62, s.b - 14, 124, 5, { f: col || "text", r: "pill" }); }
  function tabBar(k, s, icons, on, at) {
    k.g("Tab bar", { rise: [at || 0.16, (at || 0.16) + 0.2, 26] }, function () {
      k.line(s.x + 1, s.b - 88, s.x + s.w - 1, s.b - 88, { s: "line", sw: 1.5, cap: 1 });
      icons.forEach(function (n, i) { k.icon(n, s.x + s.w * (i + 0.5) / icons.length, s.b - 54, 26, { c: i === on ? "primary" : "muted" }); });
      homeBar(k, s);
    });
  }

  /* Icon tile, title, detail and a value on the right: what phone lists are made of. */
  function row(k, x, y, w, h, o) {
    var t = Math.min(44, h - 22);
    if (o.f !== null) { k.box(x, y, w, h, { f: o.f || "raised", r: 18 }); } else { x -= 14; w += 28; }
    k.box(x + 14, y + h / 2 - t / 2, t, t, { f: o.c + "/20", r: 13 });
    k.icon(o.icon, x + 14 + t / 2, y + h / 2, t * 0.52, { c: o.c });
    k.text(o.title, x + 28 + t, y + h / 2 - (o.detail ? 11 : 0), 17, { w: 600, mw: w - t - 46 - (o.value ? 96 : 0), n: "Title" });
    if (o.detail) { k.text(o.detail, x + 28 + t, y + h / 2 + 13, 14.5, { c: "muted", mw: w - t - 46 - (o.value ? 96 : 0), n: "Detail" }); }
    if (o.value) { k.text(o.value, x + w - 16, y + h / 2, 16.5, { w: 700, al: "r", c: o.vc || "text", mw: 96, n: "Value" }); }
  }

  /* ---------- Talking ---------- */

  A({
    id: "app-chat", name: "Mobile Chat Thread", cat: "mobile-app", tags: ["chat", "messages", "phone", "conversation", "sms"], move: "rise", ease: "out", style: "Mobile", pop: true, dur: 3.2,
    desc: "A phone conversation that plays out: messages arrive one by one, typing dots, a photo and a read receipt.",
    controls: [["contactName", "Contact Name", "Maya Lin"], ["message1", "Message 1", "Hey! Did the new version ship?"], ["reply1", "Your Reply", "Yes, it went live an hour ago"], ["message2", "Message 2", "It looks amazing. Sending it to the whole team now"], ["reply2", "Last Reply", "That made my day"]]
  }, info({
    enter: 0.2,
    best: "Telling a story as a chat: a customer question, a launch, a support answer.",
    tip: "Bubbles grow with their text, so write whole sentences. The last reply arrives after the typing dots."
  }), function (k, c) {
    var s = screen(k), y = s.top + 98;
    function bubble(text, mine, at, name, tail) {
      var sz = 17, lines = P.wrap(text, 250, sz, 500, false, 3), bw = Math.max.apply(null, lines.map(function (t) { return k.width(t, sz); })) + 38, bh = lines.length * 23 + 22, x = mine ? s.r - bw : s.m, y0 = y;
      if (String(text).trim() === "") { return y0; }
      k.g(name, mine ? { right: [at, at + 0.1, 40] } : { left: [at, at + 0.1, 40] }, function () {
        k.box(x, y0, bw, bh, { f: mine ? "primary" : "raised2", r: mine ? [22, 22, 6, 22] : [22, 22, 22, 6] });
        k.text(lines, x + 19, y0 + 23, sz, { c: mine ? "on" : "text", lh: 23 / sz, n: "Message" });
        if (tail) { k.text(tail, s.r - 4, y0 + bh + 18, 13.5, { c: "muted", al: "r", n: "Receipt" }); }
      });
      y += bh + 12;
      return y0;
    }
    k.g("Chat header", { fade: [0.06, 0.16] }, function () {
      k.icon("chevl", s.m, s.top + 30, 22, { c: "primary" }); k.avatar(s.m + 46, s.top + 30, 23, 4); k.dot(s.m + 64, s.top + 46, 6.5, { f: "success", s: "solid", sw: 3 });
      k.text(c.contactName, s.m + 82, s.top + 20, 18, { w: 700, mw: 170, n: "Name" }); k.text("Online now", s.m + 82, s.top + 43, 14, { c: "muted", n: "Status" });
      k.icon("phonecall", s.r - 46, s.top + 30, 22, { c: "primary" }); k.icon("video", s.r - 8, s.top + 30, 24, { c: "primary" });
      k.line(s.x + 1, s.top + 70, s.x + s.w - 1, s.top + 70, { s: "line", sw: 1.5, cap: 1 });
    });
    bubble(c.message1, false, 0.14, "Message 1");
    bubble(c.reply1, true, 0.28, "Reply 1");
    var py = y;
    k.g("Photo message", { right: [0.38, 0.48, 40] }, function () { k.photo(s.r - 226, py, 226, 142, { r: 22 }); k.dot(s.r - 113, py + 71, 25, { f: "ink/55" }); k.icon("play", s.r - 111, py + 71, 22, { c: "white" }); });
    y += 154;
    py = y;
    bubble(c.message2, false, 0.54, "Message 2");
    k.g("Reaction", { pop: [0.68, 0.78, 0] }, function () { k.dot(s.m + 262, py + 2, 16, { f: "raised", s: "solid", sw: 4 }); k.dot(s.m + 262, py + 2, 15, { f: "solid" }); k.icon("heart", s.m + 262, py + 3, 17, { c: "danger" }); });
    py = y;
    k.g("Typing dots", { op: [[0.71, 0], [0.74, 100, E.EVEN], [0.83, 100, E.EVEN], [0.84, 0]] }, function () { k.box(s.r - 78, py, 78, 44, { f: "primary", r: [22, 22, 6, 22] }); [0, 1, 2].forEach(function (i) { k.dot(s.r - 55 + i * 16, py + 22, 4.5, { f: "on", an: { move: [[0.73 + i * 0.015, 0, 0], [0.76 + i * 0.015, 0, -6], [0.79 + i * 0.015, 0, 0]] } }); }); });
    bubble(c.reply2, true, 0.84, "Reply 2", "Read 9:41");
    k.g("Message box", { rise: [0.08, 0.2, 24] }, function () {
      k.icon("plus", s.m + 6, s.b - 56, 24, { c: "primary" }); k.box(s.m + 34, s.b - 78, s.cw - 86, 44, { s: "line", sw: 1.5, f: "raised", r: "pill" }); k.text("Message", s.m + 54, s.b - 56, 16, { c: "muted", n: "Placeholder" });
      k.dot(s.r - 20, s.b - 56, 21, { f: "primary" }); k.icon("up", s.r - 20, s.b - 56, 21, { c: "on", sw: 2.6 }); homeBar(k, s);
    });
  });

  A({
    id: "app-push-notification", name: "Push Notifications", cat: "mobile-app", tags: ["notification", "push", "lock screen", "alert", "phone"], move: "rise", ease: "bounce", style: "Mobile", pop: true, dur: 2.4,
    desc: "A lock screen where notifications drop in and stack up, yours on top.",
    controls: [["appName", "App Name", "Acme"], ["title", "Title", "Payment received"], ["body", "Message", "Northwind just paid invoice 1042: $4,200"], ["clock", "Clock", "9:41"]]
  }, info({
    enter: 0.22,
    best: "Showing that your product keeps people posted: sales, replies, alerts.",
    tip: "Your notification lands last and largest. The two behind it are set dressing: edit their words in the precomp."
  }), function (k, c) {
    var s;
    k.layer("Wallpaper", { theme: "dark" });
    s = screen(k, { time: false, f: "#0D1020" });
    k.g("Wallpaper", null, function () { k.dot(s.cx - 46, s.y + 610, 132, { f: "primary/30", an: { float: [14, -22, 3] } }); k.dot(s.cx + 74, s.y + 470, 112, { f: "secondary/24", an: { float: [-16, 18, 3.6] } }); k.dot(s.cx - 20, s.y + 330, 70, { f: "violet/22", an: { float: [12, 12, 2.8] } }); });
    status(k, s, "white");
    k.g("Clock", { rise: [0.06, 0.24, 20] }, function () { k.icon("lock", s.cx, s.y + 96, 24, { c: "white" }); k.text("Tuesday, 14 May", s.cx, s.y + 138, 20, { w: 600, al: "c", c: "white/85", n: "Date" }); k.text(c.clock, s.cx, s.y + 200, 92, { w: 700, al: "c", c: "white", mw: 330, n: "Time" }); });
    k.layer("Notifications", { shadow: 1, theme: "dark" });
    [["calendar", "Standup in 10 minutes", "Weekly sync with the design team", "cal", "warning", 0.24], ["chat", "Maya Lin", "The demo went really well!", "chat", "success", 0.4]].forEach(function (n, i) {
      k.g("Notification " + (i + 1), { drop: [n[5], n[5] + 0.18, 60], move: [[n[5], 0, -60, E.OUT], [n[5] + 0.18, 0, 0, E.EVEN], [0.56 - (i ? 0 : 0.16), 0, 0, E.INOUT], [0.7 - (i ? 0 : 0.16), 0, 0]] }, function () {
        var y = s.y + 478 + (1 - i) * 98;
        k.box(s.x + 16, y, s.w - 32, 86, { f: "#262A38", r: 22 }); k.box(s.x + 32, y + 21, 44, 44, { f: n[4], r: 12 }); k.icon(n[3], s.x + 54, y + 43, 24, { c: "white" });
        k.text(n[1], s.x + 90, y + 32, 16.5, { w: 700, c: "white", mw: 220, n: "Title" }); k.text(n[2], s.x + 90, y + 56, 15, { c: "white/75", mw: 262, n: "Message" }); k.text((14 - i * 6) + " min", s.x + s.w - 32, y + 32, 13.5, { c: "white/55", al: "r", n: "Age" });
      });
    });
    k.layer("Your notification", { shadow: 1, theme: "dark" });
    k.g("Your notification", { drop: [0.58, 0.8, 90] }, function () {
      var y = s.y + 338;
      k.box(s.x + 16, y, s.w - 32, 128, { f: "#30364A", s: "primary", sw: 2, r: 24 }); k.box(s.x + 34, y + 20, 34, 34, { f: "primary", r: 10 }); k.icon("bolt", s.x + 51, y + 37, 20, { c: "on" });
      k.text(c.appName, s.x + 80, y + 37, 15, { w: 600, c: "white/75", mw: 180, n: "App name" }); k.text("now", s.x + s.w - 36, y + 37, 14, { c: "white/60", al: "r", n: "Age" });
      k.text(c.title, s.x + 36, y + 72, 18, { w: 700, c: "white", mw: s.w - 74, n: "Title" }); k.text(c.body, s.x + 36, y + 99, 15.5, { c: "white/85", mw: s.w - 74, n: "Message" });
    });
    k.layer("Lock screen buttons", { theme: "dark" });
    k.g("Buttons", { fade: [0.1, 0.3] }, function () { k.dot(s.x + 62, s.b - 72, 27, { f: "white/14" }); k.icon("bolt", s.x + 62, s.b - 72, 24, { c: "white" }); k.dot(s.x + s.w - 62, s.b - 72, 27, { f: "white/14" }); k.icon("camera", s.x + s.w - 62, s.b - 72, 25, { c: "white" }); homeBar(k, s, "white"); });
  });

  A({
    id: "app-voice-call", name: "Incoming Call", cat: "mobile-app", tags: ["call", "phone", "ringing", "contact", "voice"], move: "pop", ease: "out", style: "Mobile", dur: 2.4, loop: true,
    desc: "A ringing phone: the caller's portrait with spreading rings, and accept and decline buttons.",
    controls: [["callerName", "Caller", "Priya Shah"], ["callerDetail", "Under the Name", "Northwind · mobile"], ["acceptLabel", "Accept Label", "Accept"], ["declineLabel", "Decline Label", "Decline"]]
  }, info({
    enter: 0.2,
    best: "Calling and support products, or a hook that makes viewers look up.",
    tip: "The rings and the green button keep pulsing for as long as the layer lasts. Place your own photo over the portrait in the precomp."
  }), function (k, c) {
    var s, cy;
    k.layer("Call screen", { theme: "dark" });
    s = screen(k, { time: false, f: "#0C1222" }); cy = s.y + 330;
    status(k, s, "white");
    k.g("Caller", { rise: [0.08, 0.28, 20] }, function () { k.text("Incoming call", s.cx, s.y + 112, 17, { c: "white/70", al: "c", w: 600, n: "Label" }); k.title(c.callerName, s.cx, s.y + 154, s.cw, 38, { al: "c", w: 700, c: "white", max: 1, n: "Name" }); k.text(c.callerDetail, s.cx, s.y + 194, 17, { c: "white/70", al: "c", mw: s.cw, n: "Detail" }); });
    [0, 1, 2].forEach(function (i) { k.g("Ring", { cycle: { at: -i * 0.8, back: 0, s: [[0, [100, 100], E.OUT], [2.4, [205, 205]]], o: [[0, 60, E.EVEN], [2.4, 0]] } }, function () { k.dot(s.cx, cy + 40, 84, { f: "primary/40" }); }); });
    k.g("Portrait", { pop: [0.12, 0.34, 60] }, function () { k.dot(s.cx, cy + 40, 88, { f: "#0C1222" }); k.avatar(s.cx, cy + 40, 82, 5); });
    k.g("Quick actions", { fade: [0.3, 0.46] }, function () { [["clock", "Remind me", -96], ["chat", "Message", 96]].forEach(function (a) { k.icon(a[0], s.cx + a[2], s.b - 250, 26, { c: "white" }); k.text(a[1], s.cx + a[2], s.b - 218, 15, { al: "c", c: "white/80", n: a[1] }); }); });
    k.g("Decline", { pop: [0.26, 0.44, 40] }, function () { k.dot(s.cx - 96, s.b - 130, 40, { f: "danger" }); k.icon("x", s.cx - 96, s.b - 130, 34, { c: "white", sw: 2.6 }); k.text(c.declineLabel, s.cx - 96, s.b - 70, 16, { al: "c", c: "white", w: 600, mw: 140, n: "Label" }); });
    k.g("Accept glow", { cycle: { at: 0, s: [[0, [100, 100], E.OUT], [1.2, [150, 150]]], o: [[0, 55, E.EVEN], [1.2, 0]] } }, function () { k.dot(s.cx + 96, s.b - 130, 40, { f: "success" }); });
    k.g("Accept", { pop: [0.32, 0.5, 40] }, function () { k.dot(s.cx + 96, s.b - 130, 40, { f: "success" }); k.icon("phonecall", s.cx + 96, s.b - 130, 34, { c: "white", sw: 2.4, an: { cycle: { at: 0.8, r: [[0, 0, E.INOUT], [0.08, -14, E.INOUT], [0.24, 14, E.INOUT], [0.4, -10, E.INOUT], [0.52, 0, E.EVEN], [1.2, 0]] } } }); k.text(c.acceptLabel, s.cx + 96, s.b - 70, 16, { al: "c", c: "white", w: 600, mw: 140, n: "Label" }); });
    k.g("Home bar", null, function () { homeBar(k, s, "white"); });
  });

  /* ---------- Money ---------- */

  A({
    id: "app-banking-home", name: "Banking App Home", cat: "mobile-app", tags: ["bank", "finance", "balance", "wallet", "transactions"], move: "rise", ease: "out", style: "Fintech", pop: true, dur: 2.6,
    desc: "A finance app opens: the balance counts up, quick actions pop in and payments fill the list.",
    controls: [["userName", "Name", "Maya"], ["balance", "Balance", "$24,860"], ["change", "Change Today", "+$1,240 today"], ["listTitle", "List Title", "Latest payments"]]
  }, info({
    enter: 0.24,
    best: "Fintech, expense and invoicing products.",
    tip: "The balance counts to whatever you type, currency sign included. Payment names and amounts are text layers in the precomp."
  }), function (k, c) {
    var s = screen(k);
    k.g("Greeting", { rise: [0.1, 0.26, 14] }, function () { k.avatar(s.m + 24, s.top + 34, 24, 0); k.text("Good morning", s.m + 62, s.top + 23, 14.5, { c: "muted", n: "Hello" }); k.text(c.userName, s.m + 62, s.top + 46, 20, { w: 700, mw: 200, n: "Name" }); k.icon("bell", s.r - 12, s.top + 34, 25, {}); k.dot(s.r - 4, s.top + 24, 6, { f: "danger", s: "solid", sw: 3 }); });
    k.g("Balance card", { pop: [0.16, 0.38, 88] }, function () {
      k.box(s.m, s.top + 82, s.cw, 190, { f: "primary", r: 26 }); k.box(s.r - 74, s.top + 106, 50, 36, { f: "on/24", r: 9 }); k.line(s.r - 74, s.top + 124, s.r - 24, s.top + 124, { s: "on/30", sw: 2, cap: 1 }); k.line(s.r - 49, s.top + 106, s.r - 49, s.top + 142, { s: "on/30", sw: 2, cap: 1 });
      k.text("Total balance", s.m + 24, s.top + 112, 16, { c: "on/80", w: 600, n: "Label" });
      k.text(c.balance, s.m + 24, s.top + 158, 46, { c: "on", w: 800, mw: s.cw - 60, fx: { do: "count", at: [0.24, 0.62] }, n: "Balance" });
      k.pill(c.change, s.m + 24, s.top + 206, 14.5, { f: "on/18", c: "on", icon: "up", n: "Change" });
      k.text("4821", s.r - 24, s.top + 246, 15, { c: "on/85", al: "r", f: "mono", n: "Card number" }); [0, 1, 2, 3].forEach(function (i) { k.dot(s.r - 100 + i * 10, s.top + 246, 2.6, { f: "on/85" }); });
    });
    k.list([["send", "Send"], ["download", "Request"], ["card", "Cards"], ["more", "More"]], "Quick action", { at: 0.3, step: 0.04, len: 0.18, in: "pop", d: 30 }, function (a, i) { var x = s.m + 36 + i * (s.cw - 72) / 3; k.dot(x, s.top + 322, 29, { f: "primary/16" }); k.icon(a[0], x, s.top + 322, 25, { c: "primary" }); k.text(a[1], x, s.top + 368, 14.5, { al: "c", w: 600, n: a[1] }); });
    k.g("List title", { fade: [0.4, 0.5] }, function () { k.text(c.listTitle, s.m, s.top + 414, 19, { w: 700, mw: 230, n: "Title" }); k.text("See all", s.r, s.top + 414, 15, { c: "primary", w: 600, al: "r", n: "Link" }); });
    k.list([["cart", "secondary", "Corner Market", "Groceries", "-$64.20"], ["trend", "success", "Salary", "Acme Inc.", "+$3,900"], ["bolt", "warning", "City Power", "Utilities", "-$82.00"], ["play", "violet", "Streamly", "Subscription", "-$11.99"]], "Payment", { at: 0.44, step: 0.06, len: 0.2, d: 24 }, function (r, i) {
      row(k, s.m, s.top + 440 + i * 64, s.cw, 58, { icon: r[0], c: r[1], title: r[2], detail: r[3], value: r[4], vc: r[4].charAt(0) === "+" ? "success" : "text", f: null });
    });
    tabBar(k, s, ["home", "chart", "card", "user"], 0);
  });

  /* ---------- Health and home ---------- */

  A({
    id: "app-fitness-rings", name: "Fitness Rings", cat: "mobile-app", tags: ["fitness", "health", "rings", "activity", "goal"], move: "rise", ease: "out", style: "Health", pop: true, dur: 2.6,
    desc: "Three activity rings close one after another, with the week's bars and today's workout below.",
    controls: [["title", "Title", "Activity"], ["movePct", "Move", 88, 0, 100, 1, "%"], ["exercisePct", "Exercise", 72, 0, 100, 1, "%"], ["standPct", "Stand", 94, 0, 100, 1, "%"], ["workout", "Workout", "Evening run"]]
  }, info({
    enter: 0.24,
    best: "Health, habit and goal-tracking apps.",
    tip: "Each ring has its own percentage. Rename Move, Exercise and Stand in the precomp to track anything else in threes."
  }), function (k, c) {
    var s = screen(k), cy = s.top + 226, rings = [["Move", num(c.movePct, 88), "primary", 118], ["Exercise", num(c.exercisePct, 72), "secondary", 88], ["Stand", num(c.standPct, 94), "s3", 58]];
    k.g("Header", { rise: [0.1, 0.26, 14] }, function () { k.text("Today", s.m, s.top + 20, 15, { c: "muted", n: "Day" }); k.text(c.title, s.m, s.top + 50, 30, { w: 700, mw: 260, n: "Title" }); k.avatar(s.r - 20, s.top + 38, 21, 2); });
    k.g("Rings", null, function () {
      rings.forEach(function (r, i) { k.dot(s.cx, cy, r[3], { s: r[2] + "/18", sw: 23 }); k.arc(s.cx, cy, r[3], 0, lim(r[1], 0.5, 100), { s: r[2], sw: 23, an: { draw: [0.18 + i * 0.07, 0.6 + i * 0.07, E.INOUT] } }); });
      k.icon("bolt", s.cx, cy, 34, { c: "text" });
    });
    k.list(rings, "Goal", { at: 0.3, step: 0.05, len: 0.2 }, function (r, i) { var x = s.m + i * (s.cw + 12) / 3, bw = (s.cw - 24) / 3; k.box(x, s.top + 372, bw, 86, { f: "raised", r: 18 }); k.dot(x + 20, s.top + 396, 6, { f: r[2] }); k.text(r[0], x + 33, s.top + 396, 14.5, { c: "muted", mw: bw - 42, n: "Name" }); k.text(r[1] + "%", x + 16, s.top + 432, 25, { w: 700, mw: bw - 28, fx: { do: "count", at: [0.3, 0.68] }, n: "Value" }); });
    k.g("This week", { rise: [0.42, 0.6, 20] }, function () {
      k.box(s.m, s.top + 474, s.cw, 128, { f: "raised", r: 20 }); k.text("This week", s.m + 18, s.top + 498, 15.5, { w: 600, n: "Title" }); k.text("5 of 7 days", s.r - 18, s.top + 498, 14.5, { c: "muted", al: "r", n: "Summary" });
      k.barChart(s.m + 14, s.top + 518, s.cw - 28, 48, [62, 88, 40, 96, 74, 100, 82], { at: 0.5, step: 0.03, len: 0.22, gap: 0.5, hi: 5, labels: ["M", "T", "W", "T", "F", "S", "S"], ly: 17, lsz: 13.5 });
    });
    k.g("Workout", { rise: [0.54, 0.72, 20] }, function () { row(k, s.m, s.top + 616, s.cw, 66, { icon: "heart", c: "danger", title: c.workout, detail: "5.2 km · 28 min", value: "312 kcal" }); });
    tabBar(k, s, ["target", "chart", "users", "user"], 0);
  });

  A({
    id: "app-smart-home", name: "Smart Home Control", cat: "mobile-app", tags: ["smart home", "iot", "thermostat", "toggle", "devices"], move: "rise", ease: "out", style: "Home", dur: 2.6,
    desc: "A room's thermostat dial sweeps to its temperature while lights, music and locks switch on.",
    controls: [["room", "Room", "Living room"], ["temperature", "Temperature", 21, 10, 32, 1, "°"], ["device1", "Device 1", "Ceiling lights"], ["device2", "Device 2", "Speakers"], ["device3", "Device 3", "Front door"]]
  }, info({
    enter: 0.24,
    best: "Connected devices, energy apps and anything with a dial.",
    tip: "The dial runs from 10 to 32 degrees. Switches flip on one after another: their labels are controls."
  }), function (k, c) {
    var s = screen(k), t = lim(num(c.temperature, 21), 10, 32), pct = (t - 10) / 22, cy = s.top + 238, r = 118, i, a, from = -37.5, span = 75;
    k.g("Header", { rise: [0.1, 0.26, 14] }, function () { k.text("Home", s.m, s.top + 20, 15, { c: "muted", n: "Section" }); k.text(c.room, s.m, s.top + 50, 28, { w: 700, mw: 270, n: "Room" }); k.dot(s.r - 20, s.top + 38, 21, { f: "raised" }); k.icon("plus", s.r - 20, s.top + 38, 22, {}); });
    k.g("Dial", null, function () {
      k.dot(s.cx, cy, r + 26, { f: "raised" });
      k.arc(s.cx, cy, r, from, from + span, { s: "raised2", sw: 18 }); k.arc(s.cx, cy, r, from, from + Math.max(1, span * pct), { s: "primary", sw: 18, an: { draw: [0.2, 0.62, E.INOUT] } });
      for (i = 0; i <= 20; i++) { a = (from + span * i / 20) / 100 * Math.PI * 2 - Math.PI / 2; k.line(s.cx + Math.cos(a) * 88, cy + Math.sin(a) * 88, s.cx + Math.cos(a) * 95, cy + Math.sin(a) * 95, { s: i % 5 ? "muted/40" : "muted", sw: 2.5 }); }
    });
    k.g("Knob", { spin: [0.2, 0.62, -span * pct * 3.6, 0, E.INOUT] }, function () { a = (from + span * pct) / 100 * Math.PI * 2 - Math.PI / 2; k.dot(s.cx + Math.cos(a) * r, cy + Math.sin(a) * r, 15, { f: "white", s: "primary", sw: 5 }); }, { pv: [s.cx, cy] });
    k.g("Temperature", { fade: [0.14, 0.28] }, function () { k.text(t + "°", s.cx + 6, cy - 6, 64, { w: 700, al: "c", fx: { do: "count", at: [0.2, 0.62], from: 10, ease: "inout" }, n: "Value" }); k.text("Heating", s.cx, cy + 42, 16, { c: "muted", al: "c", n: "Mode" }); });
    k.g("Dial buttons", { pop: [0.3, 0.46, 40] }, function () { k.dot(s.cx - 52, cy + 124, 24, { f: "raised", s: "line", sw: 1.5 }); k.dot(s.cx - 52, cy + 124, 24, { f: "solid", s: "line", sw: 1.5 }); k.icon("minus", s.cx - 52, cy + 124, 22, {}); k.dot(s.cx + 52, cy + 124, 24, { f: "primary" }); k.icon("plus", s.cx + 52, cy + 124, 22, { c: "on" }); });
    k.list([["sun", "warning", c.device1, "3 lamps · 80%"], ["vol", "violet", c.device2, "Evening mix"], ["lock", "success", c.device3, "Locked"]], "Device", { at: 0.36, step: 0.07, len: 0.2, d: 24 }, function (d, n, at) {
      var y = s.top + 424 + n * 86;
      k.box(s.m, y, s.cw, 74, { f: "raised", r: 20 }); k.box(s.m + 15, y + 15, 44, 44, { f: d[1] + "/20", r: 13 }); k.icon(d[0], s.m + 37, y + 37, 23, { c: d[1] });
      k.text(d[2], s.m + 74, y + 27, 17, { w: 600, mw: 190, n: "Device" }); k.text(d[3], s.m + 74, y + 51, 14.5, { c: "muted", n: "State" }); k.toggle(s.r - 70, y + 21, 54, 32, at + 0.18);
    });
    tabBar(k, s, ["home", "bolt", "clock", "gear"], 0);
  });

  A({
    id: "app-weather", name: "Weather App", cat: "mobile-app", tags: ["weather", "forecast", "temperature", "sun", "city"], move: "fade", ease: "out", style: "Weather", dur: 2.6,
    desc: "The sun rises behind a drifting cloud, the temperature counts up and the week's forecast slides in.",
    controls: [["city", "City", "Lisbon"], ["temperature", "Temperature", 24, -30, 50, 1, "°"], ["condition", "Condition", "Mostly sunny"], ["range", "High and Low", "High 27°  Low 18°"]]
  }, info({
    enter: 0.2,
    best: "Travel, events and local apps, or a mood shot for a location.",
    tip: "Hourly and daily figures are text layers in the precomp. The rays keep turning and the cloud keeps drifting."
  }), function (k, c) {
    var s = screen(k), i, t = Math.round(num(c.temperature, 24)), sx = s.cx + 52, sy = s.top + 96;
    k.g("Sun rays", { fade: [0.14, 0.32], turn: [16, 360] }, function () { for (i = 0; i < 12; i++) { var a = i * Math.PI / 6; k.line(sx + Math.cos(a) * 66, sy + Math.sin(a) * 66, sx + Math.cos(a) * 82, sy + Math.sin(a) * 82, { s: "warning", sw: 6 }); } }, { pv: [sx, sy] });
    k.g("Sun", { pop: [0.08, 0.32, 20] }, function () { k.dot(sx, sy, 50, { f: "warning" }); });
    k.g("Cloud", { left: [0.16, 0.42, 70], float: [16, 0, 3.4] }, function () { var f = k.pal.light ? "#D3DEEC" : "white"; k.dot(s.cx - 62, sy + 34, 32, { f: f }); k.dot(s.cx - 20, sy + 14, 44, { f: f }); k.dot(s.cx + 28, sy + 32, 32, { f: f }); k.box(s.cx - 94, sy + 26, 154, 40, { f: f, r: "pill" }); });
    k.g("Now", { rise: [0.18, 0.38, 20] }, function () {
      k.text(c.city, s.cx, s.top + 204, 24, { w: 700, al: "c", mw: s.cw, n: "City" }); k.text(t + "°", s.cx + 10, s.top + 272, 96, { w: 700, al: "c", fx: { do: "count", at: [0.2, 0.56] }, n: "Temperature" });
      k.text(c.condition, s.cx, s.top + 340, 18, { w: 600, al: "c", mw: s.cw, n: "Condition" }); k.text(c.range, s.cx, s.top + 366, 15.5, { c: "muted", al: "c", mw: s.cw, n: "High and low" });
    });
    k.g("Hourly", { rise: [0.34, 0.54, 22] }, function () {
      k.box(s.m, s.top + 392, s.cw, 108, { f: "raised", r: 20 });
      [["Now", "sun", 0], ["11", "sun", 1], ["12", "cloud", 2], ["13", "cloud", 3], ["14", "sun", 3], ["15", "sun", 2]].forEach(function (n, j) { var x = s.m + 32 + j * (s.cw - 64) / 5; k.text(n[0], x, s.top + 414, 14, { al: "c", c: "muted", n: "Hour " + n[0] }); k.icon(n[1], x, s.top + 446, 24, { c: n[1] === "sun" ? "warning" : "info" }); k.text((t + n[2]) + "°", x + 2, s.top + 478, 15.5, { al: "c", w: 700, n: "Temperature " + n[0] }); });
    });
    k.list([["Wed", "sun", 0.1, 0.8, 18, 27], ["Thu", "cloud", 0.0, 0.62, 17, 25], ["Fri", "sun", 0.2, 1, 19, 29], ["Sat", "bolt", 0.08, 0.5, 18, 23], ["Sun", "sun", 0.14, 0.72, 18, 26]], "Day", { at: 0.46, step: 0.05, len: 0.2 }, function (d, n, at) {
      var y = s.top + 532 + n * 40, bx = s.m + 152, bw = 142;
      k.text(d[0], s.m + 4, y, 16, { w: 600, n: "Day" }); k.icon(d[1], s.m + 74, y, 22, { c: d[1] === "sun" ? "warning" : (d[1] === "bolt" ? "violet" : "info") });
      k.text(d[4] + "°", s.m + 138, y, 15, { c: "muted", al: "r", n: "Low" }); k.box(bx, y - 4, bw, 8, { f: "raised2", r: "pill" }); k.box(bx + bw * d[2], y - 4, bw * (d[3] - d[2]), 8, { f: "warning", r: "pill", an: { growX: [at + 0.08, at + 0.3] } }); k.text(d[5] + "°", s.r, y, 15.5, { w: 700, al: "r", n: "High" });
    });
    k.g("Home bar", null, function () { homeBar(k, s); });
  });

  /* ---------- Media ---------- */

  A({
    id: "app-music-player", name: "Music Player", cat: "mobile-app", tags: ["music", "player", "audio", "podcast", "song"], move: "rise", ease: "out", style: "Media", pop: true, dur: 2.6, loop: true,
    desc: "Now playing: cover art, moving sound bars, a running progress bar and all the player controls.",
    controls: [["track", "Track", "Night Drive"], ["artist", "Artist", "The Coastline"], ["progressPct", "Progress", 42, 0, 100, 1, "%"], ["nextTrack", "Up Next", "Golden Hour"]]
  }, info({
    enter: 0.24,
    best: "Music, podcast and audio apps, or a soundtrack credit.",
    tip: "The sound bars never stop moving. Put your own cover over the art square in the precomp."
  }), function (k, c) {
    var s = screen(k), pct = lim(num(c.progressPct, 42), 2, 98), i, y = s.top + 64, art = s.cw;
    function mmss(t) { t = Math.round(t); return Math.floor(t / 60) + ":" + ("0" + t % 60).slice(-2); }
    k.g("Header", { fade: [0.1, 0.22] }, function () { k.icon("chevd", s.m + 8, s.top + 28, 24, {}); k.text("Now playing", s.cx, s.top + 28, 16, { w: 600, al: "c", c: "muted", n: "Title" }); k.icon("more", s.r - 10, s.top + 28, 24, {}); });
    k.g("Cover", { pop: [0.12, 0.34, 84] }, function () {
      k.box(s.m, y, art, art, { f: "#1B1440", r: 28 }); k.dot(s.cx, y + art * 0.52, art * 0.27, { f: "#FF7A59" }); k.dot(s.cx, y + art * 0.52, art * 0.27, { f: "#FFB258/60", an: { breathe: [70, 100, 1.4] } });
      for (i = 0; i < 6; i++) { k.box(s.m, y + art * (0.6 + i * 0.045), art, 4 + i * 2, { f: "#1B1440", rr: 0 }); }
      k._corners(s.m, y + art * 0.79, art, art * 0.21, [0, 0, 28, 28], { f: "#2B1D63" }); k.poly([[s.cx - 14, y + art * 0.79], [s.cx + 14, y + art * 0.79], [s.cx + 90, y + art], [s.cx - 90, y + art]], { f: "#4A34A5", close: 1 });
      k.line(s.cx, y + art * 0.82, s.cx, y + art * 0.97, { s: "#FFD27A", sw: 4, dash: [12, 12] });
    });
    k.g("Track", { rise: [0.24, 0.42, 18] }, function () { k.text(c.track, s.m, y + art + 38, 27, { w: 700, mw: s.cw - 60, n: "Track" }); k.text(c.artist, s.m, y + art + 72, 17.5, { c: "muted", mw: s.cw - 60, n: "Artist" }); });
    k.g("Like", { pop: [0.52, 0.68, 0] }, function () { k.icon("heart", s.r - 16, y + art + 46, 30, { c: "danger" }); });
    k.g("Sound bars", { fade: [0.3, 0.44] }, function () { for (i = 0; i < 32; i++) { var bh = 14 + (i * 37 % 23) + (i % 5) * 3, d = 0.34 + (i * 7 % 5) * 0.06; k.box(s.m + i * (s.cw - 5) / 31, y + art + 122 - bh / 2, 5, bh, { f: i / 31 * 100 <= pct ? "primary" : "raised2", r: "pill", an: { cycle: { at: -(i * 0.13 % 1), back: 1, s: [[0, [100, 36], E.SINE], [d, [100, 100], E.SINE]] } } }); } });
    k.g("Times", { fade: [0.34, 0.48] }, function () { k.text(mmss(214 * pct / 100), s.m, y + art + 160, 14, { c: "muted", f: "mono", n: "Elapsed" }); k.text("3:34", s.r, y + art + 160, 14, { c: "muted", f: "mono", al: "r", n: "Length" }); });
    k.g("Controls", { rise: [0.34, 0.52, 20] }, function () {
      var cy = y + art + 204;
      k.icon("refresh", s.m + 14, cy, 24, { c: "muted" }); k.icon("chevl", s.cx - 86, cy, 34, {}); k.icon("chevr", s.cx + 86, cy, 34, {}); k.icon("share", s.r - 14, cy, 24, { c: "muted" });
      k.dot(s.cx, cy, 36, { f: "primary" }); k.icon("pause", s.cx, cy, 34, { c: "on" });
    });
    k.g("Up next", { rise: [0.46, 0.64, 22] }, function () { row(k, s.m, s.b - 112, s.cw, 66, { icon: "play", c: "secondary", title: c.nextTrack, detail: "Up next", value: "4:02", vc: "muted" }); homeBar(k, s); });
  });

  A({
    id: "app-photo-feed", name: "Photo Feed Post", cat: "mobile-app", tags: ["social", "feed", "photo", "like", "post"], move: "rise", ease: "out", style: "Social", pop: true, dur: 2.6,
    desc: "A social post gets a double tap: a big heart pops over the photo and the likes count up.",
    controls: [["userName", "Account", "northwind.studio"], ["caption", "Caption", "New collection, out today"], ["likes", "Likes", "12,480 likes"], ["comment", "Top Comment", "Obsessed with this one"]]
  }, info({
    enter: 0.22,
    best: "Social media wins, creator tools and influencer campaigns.",
    tip: "Place your own picture over the Photo in the precomp. The heart lands at 45% of the length."
  }), function (k, c) {
    var s = screen(k), y = s.top + 166, ph = 330;
    k.g("Header", { fade: [0.08, 0.2] }, function () { k.text("Feed", s.m, s.top + 24, 26, { w: 800, n: "Title" }); k.icon("heart", s.r - 48, s.top + 24, 25, {}); k.icon("send", s.r - 10, s.top + 24, 24, {}); });
    k.list([0, 1, 2, 3, 4, 5], "Story", { at: 0.1, step: 0.03, len: 0.16, in: "pop", d: 40 }, function (n, i) { var x = s.x + 50 + i * 74; if (x + 28 < s.x + s.w) { k.dot(x, s.top + 82, 30, { s: i < 4 ? "pink" : "line", sw: 3 }); k.avatar(x, s.top + 82, 24, i + 1); } });
    k.g("Account", { rise: [0.18, 0.34, 12] }, function () { k.avatar(s.m + 16, y - 24, 17, 0); k.text(c.userName, s.m + 44, y - 24, 16, { w: 700, mw: 230, n: "Name" }); k.icon("more", s.r - 8, y - 24, 22, { c: "muted" }); });
    k.g("Photo", { fade: [0.16, 0.32] }, function () { k.photo(s.x, y, s.w, ph, { r: 0 }); });
    k.g("Buttons", { rise: [0.26, 0.42, 14] }, function () { k.icon("heart", s.m + 12, y + ph + 32, 27, {}); k.icon("chat", s.m + 58, y + ph + 32, 26, {}); k.icon("send", s.m + 104, y + ph + 32, 25, {}); k.icon("flag", s.r - 10, y + ph + 32, 25, {}); });
    k.g("Liked", { pop: [0.47, 0.6, 30] }, function () { k.box(s.m - 4, y + ph + 16, 32, 32, { f: "solid", rr: 0 }); k.icon("heart", s.m + 12, y + ph + 32, 29, { c: "danger" }); });
    k.g("Likes", { rise: [0.32, 0.48, 12] }, function () { k.text(c.likes, s.m, y + ph + 74, 17, { w: 700, mw: 260, fx: { do: "count", at: [0.46, 0.82] }, n: "Likes" }); k.text(c.caption, s.m, y + ph + 102, 16, { mw: s.cw, n: "Caption" }); });
    k.g("Comment", { rise: [0.68, 0.84, 16] }, function () { k.avatar(s.m + 13, y + ph + 138, 13, 5); k.text(c.comment, s.m + 36, y + ph + 138, 15, { c: "muted", mw: s.cw - 60, n: "Text" }); });
    tabBar(k, s, ["home", "search", "plus", "play", "user"], 0);
    k.layer("Big heart", {});
    k.g("Big heart", { scale: [[0.45, 0, E.BACK], [0.56, 100, E.EVEN], [0.68, 100, E.IN], [0.76, 124]], op: [[0.45, 0, E.EVEN], [0.47, 100, E.EVEN], [0.68, 100, E.IN], [0.76, 0]] }, function () { k.icon("heart", s.cx, y + ph / 2, 132, { c: "white", sw: 0 }); k.icon("heart", s.cx, y + ph / 2, 116, { c: "danger" }); });
  });

  /* ---------- Getting things ---------- */

  A({
    id: "app-map-delivery", name: "Live Delivery Map", cat: "mobile-app", tags: ["map", "delivery", "tracking", "route", "courier"], move: "rise", ease: "out", style: "Logistics", pop: true, dur: 3,
    desc: "The courier drives the route on a live map while the arrival card and its progress steps update.",
    controls: [["etaText", "Arrival", "Arriving in 8 min"], ["orderText", "Order", "Order 2418 · 3 items"], ["courier", "Courier", "Kenji"], ["placeText", "Address", "24 Harbour Street"]]
  }, info({
    enter: 0.2,
    best: "Delivery, ride and field-service apps.",
    tip: "The courier follows the drawn route from 20% to 85% of the length. Speed it up in the Timing tab."
  }), function (k, c) {
    var s, my, road = "raised2", route, i;
    s = screen(k, { time: false }); my = s.y; route = [[s.x + 74, my + 452], [s.x + 74, my + 330], [s.x + 212, my + 330], [s.x + 212, my + 196], [s.x + 318, my + 196], [s.x + 318, my + 118]];
    k.g("Map", { fade: [0.02, 0.16] }, function () {
      k.box(s.x, my, s.w, 520, { f: "raised", rr: k.pal.brutalist ? 0 : 49 });
      k.box(s.x + 232, my + 216, 128, 96, { f: "success/22", r: 16 }); k.poly([[s.x, my + 372], [s.x + 52, my + 386], [s.x + 52, my + 520], [s.x, my + 520]], { f: "info/24", close: 1 });
      [[92, 206, 98, 104], [92, 100, 98, 76], [232, 62, 64, 114], [338, 214, 46, 98], [92, 350, 98, 84], [232, 350, 128, 84]].forEach(function (b) { if (b[0] !== 338) { k.box(s.x + b[0], my + b[1], b[2], b[3], { f: "text/6", r: 10 }); } });
      [[74, 1, 74, 500], [212, 1, 212, 500], [318, 1, 318, 500]].forEach(function (l) { k.line(s.x + l[0], my + l[1], s.x + l[2], my + l[3], { s: road, sw: 18, cap: 1 }); });
      [84, 196, 330, 452].forEach(function (yy) { k.line(s.x + 1, my + yy, s.x + s.w - 1, my + yy, { s: road, sw: 18, cap: 1 }); });
    });
    k.g("Route", null, function () { k.poly(route, { s: "primary/35", sw: 8 }); k.poly(route, { s: "primary", sw: 8, an: { draw: [0.2, 0.85, E.EVEN] } }); });
    k.g("Destination", { drop: [0.12, 0.28, 40] }, function () { var x = route[5][0], y = route[5][1]; k.dot(x, y - 52, 21, { f: "text" }); k.poly([[x - 10, y - 36], [x + 10, y - 36], [x, y - 22]], { f: "text", close: 1 }); k.icon("home", x, y - 53, 22, { c: "solid" }); });
    (function () {
      var d = [0], tot = 0, last = route[5], mv;
      for (i = 1; i < route.length; i++) { tot += Math.abs(route[i][0] - route[i - 1][0]) + Math.abs(route[i][1] - route[i - 1][1]); d.push(tot); }
      mv = route.map(function (p, n) { return [0.2 + 0.65 * d[n] / tot, p[0] - last[0], p[1] - last[1], E.EVEN]; });
      k.g("Courier", { move: mv }, function () { k.dot(last[0], last[1], 32, { f: "primary/28", an: { breathe: [80, 112, 0.8] } }); k.dot(last[0], last[1], 20, { f: "primary", s: "white", sw: 4 }); k.icon("truck", last[0], last[1], 21, { c: "on" }); });
    })();
    status(k, s, "text");
    k.layer("Arrival card", { shadow: 1 });
    k.g("Card", { rise: [0.08, 0.28, 90] }, function () { k._corners(s.x, my + 484, s.w, s.h - 484, k.pal.brutalist ? [0, 0, 0, 0] : [30, 30, 49, 49], { f: "solid" }); k.box(s.cx - 22, my + 496, 44, 5, { f: "raised2", r: "pill" }); });
    k.g("Arrival", { rise: [0.18, 0.36, 24] }, function () { k.text(c.etaText, s.m, my + 540, 26, { w: 700, mw: s.cw, n: "Time" }); k.text(c.orderText, s.m, my + 571, 15.5, { c: "muted", mw: s.cw, n: "Order" }); });
    k.g("Steps", { fade: [0.26, 0.4] }, function () {
      var y = my + 612, x0 = s.m + 16, dx = (s.cw - 32) / 3;
      k.line(x0, y, x0 + dx * 3, y, { s: "raised2", sw: 5 }); k.line(x0, y, x0 + dx * 2.5, y, { s: "primary", sw: 5, an: { draw: [0.26, 0.85, E.EVEN] } });
      ["cart", "box", "truck", "home"].forEach(function (n, j) { k.dot(x0 + dx * j, y, 16, { f: "raised2", s: "solid", sw: 4 }); if (j < 3) { k.dot(x0 + dx * j, y, 16, { f: "primary", s: "solid", sw: 4, an: { pop: [0.28 + j * 0.2, 0.4 + j * 0.2, 0] } }); } k.icon(n, x0 + dx * j, y, 17, { c: j < 3 ? "on" : "muted" }); });
    });
    k.g("Courier card", { rise: [0.34, 0.52, 24] }, function () {
      var y = my + 648; k.box(s.m, y, s.cw, 78, { f: "raised", r: 20 }); k.avatar(s.m + 42, y + 39, 24, 3); k.text(c.courier + " has your order", s.m + 80, y + 28, 16.5, { w: 600, mw: 176, n: "Courier" }); k.icon("star", s.m + 88, y + 53, 15, { c: "warning" }); k.text("4.9 · 1,204 trips", s.m + 102, y + 53, 14.5, { c: "muted", n: "Rating" });
      k.dot(s.r - 34, y + 39, 23, { f: "success" }); k.icon("phonecall", s.r - 34, y + 39, 22, { c: "white" });
    });
    k.g("Address", { rise: [0.42, 0.6, 24] }, function () { k.icon("pin", s.m + 14, my + 760, 24, { c: "primary" }); k.text(c.placeText, s.m + 40, my + 760, 16.5, { w: 600, mw: s.cw - 60, n: "Address" }); homeBar(k, s); });
  });

  A({
    id: "app-product-page", name: "Shop Product Page", cat: "mobile-app", tags: ["shop", "product", "add to cart", "store", "ecommerce"], move: "rise", ease: "out", style: "Commerce", pop: true, dur: 2.8,
    desc: "A product page in a shopping app: the picture floats in, a colour is picked and the item lands in the bag.",
    controls: [["product", "Product", "Studio Headphones"], ["price", "Price", "$189"], ["buttonText", "Button", "Add to bag"], ["addedText", "After the Tap", "Added to bag"]]
  }, info({
    enter: 0.24,
    best: "Online shops and marketplaces, from picture to purchase in one shot.",
    tip: "Swap the headphones for your own cut-out picture in the precomp. The tap happens at 62% of the length."
  }), function (k, c) {
    var s = screen(k, { time: false }), py = s.y + 206, by = s.b - 96, tap = 0.62;
    k.g("Backdrop", { fade: [0.04, 0.2] }, function () { k.box(s.x, s.y, s.w, 400, { f: "primary/14", rr: k.pal.brutalist ? 0 : 49 }); k.box(s.x, s.y + 340, s.w, 60, { f: "primary/14", rr: 0 }); });
    k.g("Backdrop base", null, function () { k.box(s.x, s.y + 400, s.w, 40, { f: "solid", rr: 0 }); k.box(s.x, s.y + 340, s.w, 62, { f: "solid", r: [30, 30, 0, 0] }); });
    status(k, s, "text");
    k.g("Top buttons", { fade: [0.12, 0.26] }, function () { k.icon("left", s.m + 8, s.top + 24, 25, {}); k.icon("cart", s.r - 14, s.top + 24, 26, {}); });
    k.g("Headphones", { pop: [0.12, 0.38, 70], float: [0, -10, 1.6] }, function () {
      k.arc(s.cx, py + 22, 92, -25, 25, { s: "text", sw: 20 }); k.arc(s.cx, py + 22, 92, -14, 14, { s: "primary", sw: 20 });
      k.box(s.cx - 118, py + 4, 46, 96, { f: "text", r: 22 }); k.box(s.cx + 72, py + 4, 46, 96, { f: "text", r: 22 }); k.box(s.cx - 82, py + 12, 20, 80, { f: "primary", r: 10 }); k.box(s.cx + 62, py + 12, 20, 80, { f: "primary", r: 10 });
    });
    k.g("Page dots", { fade: [0.24, 0.36] }, function () { k.box(s.cx - 26, s.y + 322, 24, 7, { f: "primary", r: "pill" }); k.dot(s.cx + 10, s.y + 325.5, 3.5, { f: "muted" }); k.dot(s.cx + 24, s.y + 325.5, 3.5, { f: "muted" }); });
    k.g("Name and price", { rise: [0.22, 0.4, 18] }, function () { k.text("Acme Audio", s.m, s.y + 378, 15, { c: "muted", w: 600, n: "Maker" }); k.text(c.product, s.m, s.y + 409, 25, { w: 700, mw: s.cw - 100, n: "Product" }); k.text(c.price, s.r, s.y + 407, 27, { w: 800, al: "r", mw: 96, n: "Price" }); });
    k.g("Rating", { rise: [0.28, 0.44, 16] }, function () { k.stars(s.m, s.y + 446, 19, 5, 0.32); k.text("4.8 (2,140)", s.m + 124, s.y + 446, 15, { c: "muted", n: "Reviews" }); });
    k.g("Colours", { rise: [0.34, 0.5, 16] }, function () { k.text("Color", s.m, s.y + 494, 16, { w: 600, n: "Label" }); ["#2B2F3A", "primary", "warning", "#D9DCE3"].forEach(function (f, i) { k.dot(s.m + 18 + i * 48, s.y + 532, 15, { f: f }); }); });
    k.g("Picked colour", { move: [[0.42, -48, 0, E.INOUT], [0.52, 0, 0]], fade: [0.34, 0.42] }, function () { k.dot(s.m + 66, s.y + 532, 21, { s: "primary", sw: 3 }); });
    k.list([["truck", "Free delivery", "Tomorrow if you order today"], ["refresh", "30 day returns", "Send it back for free"], ["shield", "2 year warranty", "Repairs included"]], "Benefit", { at: 0.4, step: 0.05, len: 0.18 }, function (r, i) { row(k, s.m, s.y + 574 + i * 58, s.cw, 54, { icon: r[0], c: "primary", title: r[1], detail: r[2], f: null }); });
    k.g("Button", { rise: [0.3, 0.48, 30], press: tap }, function () { k.box(s.m, by, s.cw, 60, { f: "primary", r: 18 }); });
    k.g("Button text", { rise: [0.3, 0.48, 30], out: [tap + 0.03, tap + 0.07] }, function () { k.text(c.buttonText, s.cx, by + 30, 19, { w: 700, al: "c", c: "on", mw: s.cw - 40, n: "Label" }); });
    k.g("Added", { rise: [tap + 0.05, tap + 0.17, 14] }, function () { var tw = Math.min(s.cw - 90, k.width(c.addedText, 19, { w: 700 })); k.icon("check", s.cx - tw / 2 - 4, by + 30, 22, { c: "on", sw: 3 }); k.text(c.addedText, s.cx + 14, by + 30, 19, { w: 700, al: "c", c: "on", mw: s.cw - 90, n: "Label" }); });
    k.g("Bag count", { pop: [tap + 0.12, tap + 0.24, 0] }, function () { k.dot(s.r - 2, s.top + 12, 12, { f: "danger", s: "solid", sw: 2 }); k.text("1", s.r - 2, s.top + 12, 13.5, { w: 700, al: "c", c: "white", n: "Count" }); });
    k.g("Home bar", null, function () { homeBar(k, s); });
    k.cursor([[tap - 0.24, s.cx + 120, by - 120], [tap - 0.03, s.cx + 60, by + 34], [tap + 0.12, s.cx + 60, by + 34], [tap + 0.3, s.cx + 118, by - 40]], { click: tap, style: "ring", ring: 40, out: tap + 0.16 });
  });

  /* ---------- Starting out ---------- */

  A({
    id: "app-onboarding-swipe", name: "App Onboarding Swipe", cat: "mobile-app", tags: ["onboarding", "welcome", "swipe", "tour", "signup"], move: "rise", ease: "out", style: "Mobile", pop: true, dur: 3.4,
    desc: "Three welcome pages swipe past with their own artwork, then the button turns into Get started.",
    controls: [["title1", "Page 1", "Plan your week in minutes"], ["title2", "Page 2", "Share it with your team"], ["title3", "Page 3", "See what gets done"], ["buttonText", "Final Button", "Get started"]]
  }, info({
    enter: 0.18,
    best: "Introducing three benefits with the feel of a real first launch.",
    tip: "Keep the three headlines the same length for the smoothest swipe. Each page's artwork is its own group in the precomp."
  }), function (k, c) {
    var s = screen(k), sw1 = 0.34, sw2 = 0.64, L = 0.12, py = s.top + 40, by = s.b - 118;
    function pageMove(i) { var d = s.w; return [[sw1, d * i, 0, E.INOUT], [sw1 + L, d * (i - 1), 0, E.EVEN], [sw2, d * (i - 1), 0, E.INOUT], [sw2 + L, d * (i - 2), 0]]; }
    function page(i, name, draw) { k.g(name, { move: pageMove(i) }, function () { draw(s.cx, py + 176); k.title([c.title1, c.title2, c.title3][i], s.cx, py + 418, s.cw - 10, 32, { al: "c", w: 700, n: "Headline" }); k.para(["Drag tasks onto days and let reminders do the rest.", "Everyone sees the same plan, on every device.", "A simple report lands in your inbox each Friday."][i], s.cx, py + 480, s.cw - 40, 17, { al: "c", c: "muted", max: 2, n: "Text" }); }); }
    k.g("Skip", { fade: [0.1, 0.2] }, function () { k.text("Skip", s.r, s.top + 20, 16, { c: "muted", w: 600, al: "r", n: "Skip" }); });
    k.layer("Pages", { clip: [[0, s.x, s.top + 34, s.w, 560]] });
    page(0, "Page 1", function (x, y) { k.dot(x, y, 136, { f: "primary/14" }); k.box(x - 96, y - 92, 192, 184, { f: "solid", s: "line", sw: 2, r: 24 }); k._corners(x - 96, y - 92, 192, 48, [24, 24, 0, 0], { f: "primary" }); [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].forEach(function (n) { k.box(x - 78 + (n % 4) * 42, y - 26 + Math.floor(n / 4) * 38, 30, 26, { f: n === 5 || n === 10 ? "primary" : (n === 2 ? "secondary" : "raised2"), r: 7 }); }); });
    page(1, "Page 2", function (x, y) { k.dot(x, y, 136, { f: "secondary/14" }); [[-74, 34, 1], [74, 34, 3], [0, -58, 0]].forEach(function (a, i, all) { var b = all[(i + 1) % 3]; k.line(x + a[0], y + a[1], x + b[0], y + b[1], { s: "secondary/60", sw: 4, dash: [2, 12] }); }); [[-74, 34, 1], [74, 34, 3], [0, -58, 0]].forEach(function (a) { k.dot(x + a[0], y + a[1], 48, { f: "solid" }); k.avatar(x + a[0], y + a[1], 42, a[2]); }); });
    page(2, "Page 3", function (x, y) { k.dot(x, y, 136, { f: "success/14" }); k.box(x - 104, y - 78, 208, 156, { f: "solid", s: "line", sw: 2, r: 22 }); [44, 70, 58, 96, 84, 118].forEach(function (b, n) { k.box(x - 80 + n * 28, y + 54 - b, 18, b, { f: n === 5 ? "success" : "success/40", r: [5, 5, 0, 0] }); }); k.dot(x + 84, y - 70, 27, { f: "success" }); k.icon("check", x + 84, y - 70, 30, { c: "white", sw: 3 }); });
    k.layer("Bottom", {});
    k.g("Page dots", { fade: [0.1, 0.22] }, function () { [0, 1, 2].forEach(function (i) { k.dot(s.cx - 28 + i * 28, by - 36, 4.5, { f: "muted/50" }); }); });
    k.g("Current page", { fade: [0.1, 0.22], move: [[sw1, -56, 0, E.INOUT], [sw1 + L, -28, 0, E.EVEN], [sw2, -28, 0, E.INOUT], [sw2 + L, 0, 0]] }, function () { k.box(s.cx + 28 - 12, by - 40.5, 24, 9, { f: "primary", r: "pill" }); });
    k.g("Button", { rise: [0.12, 0.28, 26], press: 0.9 }, function () { k.box(s.m, by, s.cw, 60, { f: "primary", r: 18 }); });
    k.g("Next", { rise: [0.12, 0.28, 26], out: [sw2 + 0.02, sw2 + 0.06] }, function () { k.text("Next", s.cx - 8, by + 30, 19, { w: 700, al: "c", c: "on", n: "Label" }); k.icon("right", s.cx + 32, by + 30, 21, { c: "on", sw: 2.4 }); });
    k.g("Get started", { rise: [sw2 + 0.06, sw2 + 0.16, 14] }, function () { k.text(c.buttonText, s.cx, by + 30, 19, { w: 700, al: "c", c: "on", mw: s.cw - 40, n: "Label" }); });
    k.g("Home bar", null, function () { homeBar(k, s); });
  });

  A({
    id: "app-face-unlock", name: "Face Unlock Sign-In", cat: "mobile-app", tags: ["login", "security", "face", "biometric", "sign in"], move: "pop", ease: "out", style: "Security", dur: 2.6,
    desc: "A face scan sweeps, locks on with a tick and welcomes the person in.",
    controls: [["scanText", "While Scanning", "Looking for you"], ["welcomeText", "Welcome", "Welcome back, Maya"], ["detailText", "Under the Welcome", "Signed in securely"]]
  }, info({
    enter: 0.22,
    best: "Security, passwordless login and privacy features.",
    tip: "The scan finishes at 60% of the length: line up a sound effect with the tick."
  }), function (k, c) {
    var s = screen(k), cy = s.top + 236, q = 104, done = 0.6, arm = 44;
    k.g("App name", { fade: [0.08, 0.22] }, function () { k.box(s.cx - 24, s.top + 24, 48, 48, { f: "primary", r: 14 }); k.icon("shield", s.cx, s.top + 48, 27, { c: "on" }); });
    k.g("Frame", { pop: [0.12, 0.32, 78], scale: null }, function () {
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (d) { var x = s.cx + d[0] * q, y = cy + d[1] * q; k.poly([[x, y - d[1] * arm], [x, y - d[1] * 26, 0, 0, 0, d[1] * 14.4], [x - d[0] * 26, y, d[0] * 14.4, 0, 0, 0], [x - d[0] * arm, y]], { s: "primary", sw: 8 }); });
    });
    k.g("Face", { fade: [0.16, 0.3], out: [done, done + 0.06] }, function () { k.dot(s.cx - 34, cy - 26, 8, { f: "text" }); k.dot(s.cx + 34, cy - 26, 8, { f: "text" }); k.poly([[s.cx + 4, cy - 22], [s.cx + 4, cy + 12], [s.cx - 8, cy + 14]], { s: "text", sw: 7 }); k.curve([[s.cx - 34, cy + 40], [s.cx, cy + 56], [s.cx + 34, cy + 40]], { s: "text", sw: 7 }); });
    k.g("Scan line", { op: [[0.24, 0, E.EVEN], [0.27, 100, E.EVEN], [done - 0.04, 100, E.EVEN], [done, 0]], move: [[0.24, 0, -88, E.INOUT], [0.4, 0, 88, E.INOUT], [done, 0, -88]] }, function () { k.box(s.cx - 96, cy - 3, 192, 6, { f: "secondary", r: "pill" }); k.box(s.cx - 96, cy - 18, 192, 36, { f: "secondary/16", r: 10 }); });
    k.g("Match ring", { pop: [done + 0.02, done + 0.18, 40] }, function () { k.dot(s.cx, cy, 74, { f: "success/18" }); k.dot(s.cx, cy, 58, { f: "success" }); });
    k.g("Tick", null, function () { k.poly([[s.cx - 25, cy + 2], [s.cx - 7, cy + 20], [s.cx + 27, cy - 18]], { s: "white", sw: 11, an: { draw: [done + 0.05, done + 0.18] } }); });
    k.g("Scanning", { rise: [0.2, 0.34, 14], out: [done - 0.02, done + 0.04] }, function () { k.text(c.scanText, s.cx, cy + 172, 22, { w: 600, al: "c", mw: s.cw, n: "Text" }); k.text("Hold your phone in front of you", s.cx, cy + 206, 16, { c: "muted", al: "c", n: "Hint" }); });
    k.g("Welcome", { rise: [done + 0.06, done + 0.24, 20] }, function () { k.title(c.welcomeText, s.cx, cy + 174, s.cw, 28, { al: "c", w: 700, max: 1, n: "Text" }); k.text(c.detailText, s.cx, cy + 210, 16.5, { c: "muted", al: "c", mw: s.cw, n: "Detail" }); });
    k.g("Continue", { rise: [done + 0.16, done + 0.34, 24] }, function () { k.button("Continue", s.m, s.b - 136, s.cw, 58, { r: 18, sz: 18 }); });
    k.g("Use a passcode", { fade: [0.24, 0.38], out: [done, done + 0.06] }, function () { k.text("Use passcode instead", s.cx, s.b - 106, 16, { c: "primary", w: 600, al: "c", n: "Link" }); });
    k.g("Home bar", null, function () { homeBar(k, s); });
  });

  A({
    id: "app-calendar-day", name: "Mobile Day Planner", cat: "mobile-app", tags: ["calendar", "schedule", "planner", "events", "day"], move: "rise", ease: "out", style: "Productivity", dur: 2.6,
    desc: "A day view fills with coloured events while the red now line slides down the hours.",
    controls: [["monthText", "Month", "May 2026"], ["event1", "Event 1", "Design review"], ["event2", "Event 2", "Lunch with Kenji"], ["event3", "Event 3", "Launch call"], ["event4", "Event 4", "Gym"]]
  }, info({
    enter: 0.24,
    best: "Scheduling, booking and productivity apps.",
    tip: "Four events are controls. Their length on the timeline is the height of the block: stretch it in the precomp."
  }), function (k, c) {
    var s = screen(k), y0 = s.top + 196, hr = 62, ex = s.m + 58, ew = s.r - ex;
    k.g("Header", { rise: [0.1, 0.24, 14] }, function () { k.text(c.monthText, s.m, s.top + 26, 26, { w: 700, mw: 240, n: "Month" }); k.icon("search", s.r - 50, s.top + 26, 24, {}); k.dot(s.r - 8, s.top + 26, 17, { f: "primary" }); k.icon("plus", s.r - 8, s.top + 26, 19, { c: "on" }); });
    k.list([["M", 11], ["T", 12], ["W", 13], ["T", 14], ["F", 15], ["S", 16], ["S", 17]], "Weekday", { at: 0.14, step: 0.02, len: 0.14, d: 14 }, function (d, i) { var x = s.m + 20 + i * (s.cw - 40) / 6; k.text(d[0], x, s.top + 76, 14, { c: "muted", al: "c", n: "Letter" }); if (i === 3) { k.dot(x, s.top + 112, 21, { f: "primary" }); } k.text(String(d[1]), x, s.top + 112, 17, { w: i === 3 ? 700 : 500, al: "c", c: i === 3 ? "on" : "text", n: "Date" }); if (i === 1 || i === 4) { k.dot(x, s.top + 140, 3, { f: "secondary" }); } });
    k.g("Hours", { fade: [0.18, 0.32] }, function () { for (var i = 0; i < 8; i++) { k.text(((8 + i) < 10 ? "0" : "") + (8 + i) + ":00", s.m, y0 + i * hr, 14, { c: "muted", f: "mono", n: "Hour" }); k.line(ex - 6, y0 + i * hr, s.r, y0 + i * hr, { s: "line", sw: 1.5, cap: 1 }); } });
    k.list([[c.event1, 1, 1.5, "primary", "Studio 2 · 4 people"], [c.event2, 3.5, 1, "secondary", "Corner Cafe"], [c.event3, 5, 1, "violet", "Video call"], [c.event4, 6.25, 0.6, "success", ""]], "Event", { at: 0.3, step: 0.08, len: 0.18, in: "none" }, function (e, i, a, b) {
      var y = y0 + e[1] * hr, h = e[2] * hr - 5;
      k.box(ex, y, ew, h, { f: "solid", r: 12, an: { growY: [a, b, "t"] } }); k.box(ex, y, ew, h, { f: e[3] + "/22", r: 12, an: { growY: [a, b, "t"] } }); k.box(ex, y, 5, h, { f: e[3], r: [12, 0, 0, 12], an: { growY: [a, b, "t"] } });
      k.text(e[0], ex + 20, y + Math.min(22, h / 2), 16.5, { w: 600, mw: ew - 36, an: { fade: [a + 0.08, b] }, n: "Title" }); if (e[4]) { k.text(e[4], ex + 20, y + 44, 14, { c: "muted", mw: ew - 36, an: { fade: [a + 0.1, b + 0.02] }, n: "Place" }); }
    });
    k.g("Now line", { fade: [0.34, 0.44], move: [[0.36, 0, -70, E.INOUT], [0.9, 0, 0]] }, function () { k.line(ex, y0 + 4.72 * hr, s.r, y0 + 4.72 * hr, { s: "danger", sw: 2.5, cap: 1 }); k.dot(ex - 2, y0 + 4.72 * hr, 6.5, { f: "danger" }); });
    tabBar(k, s, ["cal", "check", "users", "gear"], 0);
  });

  A({
    id: "app-home-widgets", name: "Home Screen & Widgets", cat: "mobile-app", tags: ["home screen", "widget", "app icon", "badge", "ios"], move: "pop", ease: "bounce", style: "Mobile", pop: true, dur: 2.6,
    desc: "App icons pop onto a home screen, your widget draws its chart and your icon gets a badge.",
    controls: [["appName", "App Name", "Acme"], ["widgetTitle", "Widget Title", "Revenue today"], ["widgetValue", "Widget Number", "$4,820"], ["badge", "Badge", "3"]]
  }, info({
    enter: 0.2,
    best: "Announcing a mobile app, a widget or a new app icon.",
    tip: "Your app is the first icon under the widget. Drop your real icon artwork over it in the precomp."
  }), function (k, c) {
    var s, gx, gy, apps = [["cal", "#E5484D", "Calendar"], ["mail", "#3B82F6", "Mail"], ["camera", "#6B7280", "Camera"], ["pin", "#22A06B", "Maps"], ["chat", "#22C55E", "Chat"], ["image", "#F59E0B", "Photos"], ["cloud", "#38BDF8", "Weather"], ["clock", "#111827", "Clock"], ["cart", "#EC4899", "Shop"], ["book", "#8B5CF6", "Notes"], ["heart", "#F43F5E", "Health"]];
    k.layer("Home screen", { theme: "dark" });
    s = screen(k, { time: false, f: "#101632" }); gx = s.x + 62; gy = s.y + 336;
    k.g("Wallpaper", null, function () { k.dot(s.cx + 56, s.y + 290, 136, { f: "primary/32", an: { float: [-18, 20, 3.6] } }); k.dot(s.cx - 56, s.y + 610, 128, { f: "secondary/22", an: { float: [16, -18, 3] } }); });
    status(k, s, "white");
    k.g("Widget", { pop: [0.08, 0.28, 60] }, function () {
      k.box(s.x + 26, s.y + 84, s.w - 52, 190, { f: "#1B2140", r: 28 }); k.box(s.x + 46, s.y + 104, 32, 32, { f: "primary", r: 10 }); k.icon("bolt", s.x + 62, s.y + 120, 19, { c: "on" });
      k.text(c.widgetTitle, s.x + 90, s.y + 120, 16, { c: "white/75", w: 600, mw: 230, n: "Title" }); k.text(c.widgetValue, s.x + 46, s.y + 162, 36, { w: 700, c: "white", mw: 200, fx: { do: "count", at: [0.18, 0.56] }, n: "Number" }); k.pill("+18%", s.x + s.w - 46, s.y + 162, 15, { al: "r", f: "success/25", c: "success", n: "Change" });
      k.lineChart(s.x + 46, s.y + 192, s.w - 92, 62, [20, 28, 24, 40, 36, 58, 52, 76], { at: 0.22, len: 0.5, sw: 4, min: 0 });
    });
    k.g("Widget name", { fade: [0.2, 0.32] }, function () { k.text(c.appName, s.cx, s.y + 292, 14, { al: "c", c: "white", n: "Name" }); });
    k.list(["you"].concat(apps), "App", { at: 0.18, step: 0.022, len: 0.16, in: "pop", d: 0 }, function (a, i) {
      var x = gx + (i % 4) * 92, y = gy + 34 + Math.floor(i / 4) * 104, me = a === "you";
      k.box(x - 30, y - 30, 60, 60, { f: me ? "primary" : a[1], r: 16 }); k.icon(me ? "bolt" : a[0], x, y, 31, { c: me ? "on" : "white" }); k.text(me ? c.appName : a[2], x, y + 45, 13.5, { al: "c", c: "white", mw: 86, n: "Name" });
    });
    k.g("Badge", { pop: [0.66, 0.82, 0] }, function () { if (String(c.badge).trim()) { k.dot(gx + 27, gy + 7, 14, { f: "danger" }); k.text(c.badge, gx + 27, gy + 7, 15, { w: 700, al: "c", c: "white", mw: 22, n: "Count" }); } });
    k.g("Page dots", { fade: [0.3, 0.42] }, function () { [0, 1, 2].forEach(function (i) { k.dot(s.cx - 16 + i * 16, s.b - 138, 4, { f: i ? "white/40" : "white" }); }); });
    k.g("Dock", { rise: [0.12, 0.3, 60] }, function () {
      k.box(s.x + 16, s.b - 118, s.w - 32, 90, { f: "white/14", r: 30 });
      [["phone", "#22C55E"], ["globe", "#3B82F6"], ["send", "#10B981"], ["play", "#F43F5E"]].forEach(function (a, i) { k.box(gx + i * 92 - 30, s.b - 103, 60, 60, { f: a[1], r: 16 }); k.icon(a[0], gx + i * 92, s.b - 73, 31, { c: "white" }); }); homeBar(k, s, "white");
    });
  });
});
