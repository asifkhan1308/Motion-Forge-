/*
 * Video titles and social media pieces: lower thirds, captions, posts, end screens.
 * Overlays fill the frame but draw only themselves, so they sit on your footage in
 * wide, square and tall comps alike.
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
  /* Overlays are drawn on a 1080 square in the middle of the frame; F gives the frame's real edges and safe margins. */
  function overlay(o) { o.full = true; o.over = true; o.stage = [1080, 1080]; o.pad = 0; o.enter = 0.01; if (o.poster == null) { o.poster = 0.55; } return o; }
  function edges(k) {
    var l = (k.w - k.fw) / 2, t = (k.h - k.fh) / 2, tall = k.fh > k.fw * 1.2;
    return { l: l, t: t, r: l + k.fw, b: t + k.fh, w: k.fw, h: k.fh, cx: k.w / 2, cy: k.h / 2, tall: tall, mx: tall ? 64 : 110, my: tall ? 300 : 96 };
  }

  /* ---------- Names on screen ---------- */

  A({
    id: "social-lower-third-bar", name: "Lower Third Bar", cat: "social-titles", tags: ["lower third", "name", "interview", "title", "video"], move: "fade", ease: "out", style: "Broadcast", pop: true, dur: 5,
    desc: "An accent bar grows, the name and job title slide out from behind it, hold, and slide away again.",
    controls: [["personName", "Name", "Maya Lin"], ["roleText", "Job Title", "Head of Product, Acme"], ["side", "Side", ["left", "right"]]]
  }, overlay({
    best: "Interviews, testimonials and talking heads: who is speaking, and why they matter.",
    tip: "It leaves by itself in the last half second. For a longer hold, raise Duration in the Timing tab. Side moves it to the other corner."
  }), function (k, c) {
    var F = edges(k), right = c.side === "right", d = right ? -1 : 1, room = F.w - F.mx * 2 - 20, nw = Math.min(room, k.width(c.personName, 56, { w: 800 }) + 68), rw = Math.min(room, k.width(c.roleText, 30, { w: 600 }) + 60), y = F.b - F.my - 158, x = right ? F.r - F.mx : F.l + F.mx;
    function slide(w, a) { return { move: [[a, -d * w, 0, E.OUT], [a + 0.1, 0, 0, E.EVEN], [0.9, 0, 0, E.IN], [0.96, -d * w, 0]] }; }
    k.layer("Panels", { clip: [[0, right ? x - 1400 : x, y - 4, 1400, 170]] });
    k.g("Name", slide(nw + 40, 0.035), function () { k.box(right ? x - 12 - nw : x + 12, y, nw, 94, { f: "solid", r: right ? [10, 0, 0, 0] : [0, 10, 0, 0] }); k.text(c.personName, right ? x - 46 : x + 46, y + 47, 56, { w: 800, al: right ? "r" : "l", mw: nw - 60, n: "Name" }); });
    k.g("Job title", slide(rw + 40, 0.065), function () { k.box(right ? x - 12 - rw : x + 12, y + 94, rw, 60, { f: "primary", r: right ? [0, 0, 0, 10] : [0, 0, 10, 0] }); k.text(c.roleText, right ? x - 46 : x + 46, y + 124, 30, { w: 600, c: "on", al: right ? "r" : "l", mw: rw - 54, n: "Job title" }); });
    k.layer("Accent", {});
    k.g("Accent bar", { scale: [[0, [100, 0], E.OUT], [0.06, [100, 100], E.EVEN], [0.94, [100, 100], E.IN], [0.99, [100, 0]]] }, function () { k.box(right ? x - 12 : x, y, 12, 154, { f: "secondary", rr: 0 }); });
  });

  A({
    id: "social-lower-third-card", name: "Lower Third Card", cat: "social-titles", tags: ["lower third", "speaker", "handle", "avatar", "video"], move: "fade", ease: "out", style: "Creator", pop: true, dur: 5,
    desc: "A rounded name card with a portrait; the line under the name swaps from the job title to a handle.",
    controls: [["personName", "Name", "Devon Park"], ["roleText", "First Line", "Founder, Northwind"], ["handleText", "Second Line", "@devonpark"]]
  }, overlay({
    best: "Creator videos, podcasts and webinars where people should find the speaker afterwards.",
    tip: "Drop a photo over the Portrait in the precomp. The second line replaces the first halfway through."
  }), function (k, c) {
    var F = edges(k), w = Math.min(F.w - F.mx * 2, Math.max(k.width(c.personName, 42, { w: 700 }), k.width(c.roleText, 26), k.width(c.handleText, 26) + 34) + 196), x = F.l + F.mx, y = F.b - F.my - 136;
    k.layer("Card", { shadow: 1 });
    k.g("Card", { pop: [0, 0.07, 70], leave: [0.92, 0.98, -40, 0, E.IN], out: [0.93, 0.98] }, function () { k.box(x + 40, y, w - 40, 136, { f: "solid", s: "line", sw: 1.5, r: 30 }); }, { pv: [x + 70, y + 68] });
    k.g("Portrait", { pop: [0.015, 0.09, 0], out: [0.92, 0.97] }, function () { k.dot(x + 74, y + 68, 74, { f: "primary" }); k.avatar(x + 74, y + 68, 66, 1); });
    k.g("Name", { left: [0.04, 0.12, 30], out: [0.91, 0.95] }, function () { k.text(c.personName, x + 170, y + 48, 42, { w: 700, mw: w - 196, n: "Name" }); });
    k.g("Job title", { left: [0.055, 0.14, 30], op: null, out: [0.46, 0.5] }, function () { k.text(c.roleText, x + 170, y + 95, 26, { c: "muted", mw: w - 196, n: "Text" }); });
    k.g("Handle", { rise: [0.5, 0.57, 16], out: [0.91, 0.95] }, function () { k.icon("user", x + 182, y + 94, 26, { c: "primary" }); k.text(c.handleText, x + 204, y + 95, 26, { c: "primary", w: 600, mw: w - 230, n: "Text" }); });
  });

  A({
    id: "social-speaker-tag", name: "Speaker Tag", cat: "social-titles", tags: ["speaker", "podcast", "call", "microphone", "name"], move: "fade", ease: "out", style: "Podcast", dur: 4, loop: true,
    desc: "A small name tag with a live microphone meter that keeps moving while someone talks.",
    controls: [["personName", "Name", "Priya Shah"], ["detailText", "Detail", "Guest"], ["corner", "Corner", ["bottom left", "bottom right", "top left", "top right"]]]
  }, overlay({
    best: "Podcasts, panels and split-screen calls: one tag per person.",
    tip: "The meter loops for as long as the layer lasts. Duplicate the layer and change Corner for each speaker."
  }), function (k, c) {
    var F = edges(k), cn = String(c.corner), w = Math.min(F.w - F.mx * 2, k.width(c.personName, 32, { w: 700 }) + k.width(c.detailText, 24) + 214), x = /right/.test(cn) ? F.r - F.mx * 0.6 - w : F.l + F.mx * 0.6, y = /top/.test(cn) ? F.t + F.my * 0.8 : F.b - F.my * 0.8 - 76;
    k.layer("Tag", { shadow: 1 });
    k.g("Tag", { pop: [0, 0.1, 60] }, function () {
      k.box(x, y, w, 76, { f: "solid", s: "line", sw: 1.5, r: "pill" }); k.dot(x + 38, y + 38, 28, { f: "primary" }); k.icon("mic", x + 38, y + 38, 30, { c: "on", sw: 2.2 });
      [18, 34, 26, 40, 22].forEach(function (h, i) { k.box(x + 82 + i * 11, y + 38 - h / 2, 6, h, { f: "success", r: "pill", an: { cycle: { at: -(i * 0.21), back: 1, s: [[0, [100, 28], E.SINE], [0.22 + (i * 3 % 4) * 0.07, [100, 100], E.SINE]] } } }); });
      k.text(c.personName, x + 152, y + 39, 32, { w: 700, mw: 420, n: "Name" }); k.text(c.detailText, x + w - 32, y + 39, 24, { c: "muted", al: "r", mw: 260, n: "Detail" });
    });
  });

  A({
    id: "social-location-tag", name: "Location Tag", cat: "social-titles", tags: ["location", "place", "travel", "pin", "city"], move: "fade", ease: "out", style: "Travel", dur: 4.5,
    desc: "A pin drops with a ripple and the place name unfolds beside it, then folds away.",
    controls: [["placeName", "Place", "Lisbon, Portugal"], ["detailText", "Detail", "38.72° N  9.14° W"]]
  }, overlay({
    best: "Travel films, events and case studies that jump between places.",
    tip: "Move the whole layer to point at a spot on your footage: the pin's tip is the anchor of the design."
  }), function (k, c) {
    var F = edges(k), x = F.l + F.mx + 40, y = F.b - F.my - 90, w = Math.min(F.w - F.mx * 2 - 110, Math.max(k.width(c.placeName, 46, { w: 800 }), k.width(c.detailText, 25, { f: "mono" })) + 76);
    k.g("Ripple", null, function () { [0, 0.05].forEach(function (d) { k.oval(x, y + 78, 180, 64, { s: "primary", sw: 5, an: { op: [[0.07 + d, 0, E.EVEN], [0.08 + d, 90, E.OUT], [0.28 + d, 0]], scale: [[0.07 + d, 10, E.OUT], [0.28 + d, 100]] } }); }); });
    k.layer("Pin", { shadow: 1 });
    k.g("Pin", { move: [[0, 0, -260, E.IN], [0.07, 0, 0, E.OUT], [0.1, 0, -26, E.IN], [0.13, 0, 0]], fade: [0, 0.03], out: [0.93, 0.98] }, function () { k.poly([[x, y + 78, 0, 0, 0, 0], [x - 48, y - 6, 0, 42, 0, -27], [x, y - 54, -27, 0, 27, 0], [x + 48, y - 6, 0, -27, 0, 42]], { f: "primary", close: 1 }); k.dot(x, y - 6, 19, { f: "white" }); });
    k.layer("Label", { shadow: 1, clip: [[0, x + 62, y - 80, 1400, 200]] });
    k.g("Label", { move: [[0.1, -w - 40, 0, E.OUT], [0.2, 0, 0, E.EVEN], [0.88, 0, 0, E.IN], [0.94, -w - 40, 0]] }, function () { k.box(x + 70, y - 50, w, 126, { f: "solid", r: 18 }); k.text(c.placeName, x + 106, y - 4, 46, { w: 800, mw: w - 68, n: "Place" }); k.text(c.detailText, x + 106, y + 44, 25, { c: "muted", f: "mono", mw: w - 68, n: "Detail" }); });
  });

  /* ---------- Asking for a follow ---------- */

  A({
    id: "social-subscribe-button", name: "Subscribe Button & Bell", cat: "social-titles", tags: ["subscribe", "channel", "bell", "button", "creator"], move: "fade", ease: "out", style: "Creator", pop: true, dur: 4.5,
    desc: "A channel bar pops up, the cursor hits Subscribe, the button turns and the bell rings.",
    controls: [["channelName", "Channel", "Acme Studio"], ["countText", "Under the Name", "248K subscribers"], ["buttonText", "Button", "Subscribe"], ["doneText", "After the Click", "Subscribed"]]
  }, overlay({
    best: "The reminder every channel needs, 20 seconds into the video.",
    tip: "The click lands at 38% of the length. Change the four texts and it works for Follow, Join or Sign up too."
  }), function (k, c) {
    var F = edges(k), click = 0.38, bw = Math.max(k.width(c.buttonText, 30, { w: 700 }) + 70, k.width(c.doneText, 30, { w: 700 }) + 118), w = Math.min(F.w - 80, 190 + Math.max(k.width(c.channelName, 36, { w: 700 }), k.width(c.countText, 24)) + bw), x = F.cx - w / 2, y = F.b - F.my - 130, bx = x + w - bw - 26, by = y + 29;
    k.layer("Bar", { shadow: 1 });
    k.g("Bar", { rise: [0, 0.08, 150], leave: [0.9, 0.97, 0, 190, E.IN], out: [0.93, 0.97] }, function () { k.box(x, y, w, 130, { f: "solid", s: "line", sw: 1.5, r: "pill" }); k.avatar(x + 66, y + 65, 46, 0); k.text(c.channelName, x + 132, y + 48, 36, { w: 700, mw: bx - x - 150, n: "Channel" }); k.text(c.countText, x + 132, y + 88, 24, { c: "muted", mw: bx - x - 150, n: "Count" }); });
    k.g("Button after", { rise: [0, 0.08, 150], leave: [0.9, 0.97, 0, 190, E.IN], out: [0.93, 0.97] }, function () { k.box(bx, by, bw, 72, { f: "raised2", r: "pill" }); });
    k.g("Subscribed", { rise: [click + 0.03, click + 0.09, 20], leave: [0.9, 0.97, 0, 190, E.IN], out: [0.93, 0.97] }, function () { k.text(c.doneText, bx + bw / 2 + 20, by + 36, 30, { w: 700, al: "c", mw: bw - 90, n: "Label" }); });
    k.g("Bell", { pop: [click + 0.04, click + 0.1, 0], rot: [[click + 0.1, 0, E.INOUT], [click + 0.12, 22, E.INOUT], [click + 0.15, -20, E.INOUT], [click + 0.18, 16, E.INOUT], [click + 0.21, -10, E.INOUT], [click + 0.24, 0]], leave: [0.9, 0.97, 0, 190, E.IN], out: [0.93, 0.97] }, function () { k.icon("bell", bx + 46, by + 36, 36, { sw: 2.2 }); }, { pv: [bx + 46, by + 20] });
    k.g("Button", { rise: [0, 0.08, 150], press: click, out: [click + 0.02, click + 0.05] }, function () { k.box(bx, by, bw, 72, { f: "danger", r: "pill" }); k.text(c.buttonText, bx + bw / 2, by + 36, 30, { w: 700, al: "c", c: "white", mw: bw - 40, n: "Label" }); });
    k.cursor([[0.18, F.cx + 260, F.b - 20], [click - 0.03, bx + bw * 0.62, by + 48], [click + 0.1, bx + bw * 0.62, by + 48], [click + 0.26, bx + bw * 0.9, by + 200]], { click: click, style: "pointer", size: 1.5, ring: 54, out: click + 0.18 });
  });

  A({
    id: "social-follow-card", name: "Profile Follow Card", cat: "social-titles", tags: ["profile", "follow", "social", "followers", "bio"], move: "pop", ease: "out", style: "Social", pop: true, dur: 2.8,
    desc: "A profile fills in, the follower count rolls up and the Follow button flips to Following.",
    controls: [["userName", "Name", "Priya Shah"], ["handleText", "Handle", "@priyabuilds"], ["bioText", "Bio", "Designing calmer tools for busy teams. New video every Tuesday."], ["followers", "Followers", "128K"], ["buttonText", "Button", "Follow"]]
  }, {
    w: 620, h: 700, enter: 0.24,
    best: "Growing an account: the last shot of a reel, or an influencer introduction.",
    tip: "The button is pressed at 66% of the length. Use a real cover picture by placing it above the Cover group."
  }, function (k, c, w, h) {
    var press = 0.66, r = k.cr;
    k.g("Cover", { fade: [0.06, 0.2] }, function () { k._corners(0, 0, w, 200, [r, r, 0, 0], { f: "primary/36" }); k.curve([[0, 140], [130, 92], [260, 132], [400, 76], [520, 118], [w, 84]], { base: 200, f: "primary/50" }); k.dot(w - 120, 60, 26, { f: "warning/90" }); });
    k.g("Portrait", { pop: [0.12, 0.3, 40] }, function () { k.dot(106, 206, 76, { f: "solid" }); k.avatar(106, 206, 67, 5); });
    k.g("Name", { rise: [0.2, 0.36, 18] }, function () { var t = k.width(c.userName, 36, { w: 700 }); k.text(c.userName, 40, 324, 36, { w: 700, mw: w - 130, n: "Name" }); k.dot(Math.min(w - 60, 40 + t + 26), 325, 14, { f: "info" }); k.icon("check", Math.min(w - 60, 40 + t + 26), 325, 18, { c: "white", sw: 3.2 }); k.text(c.handleText, 40, 364, 21, { c: "muted", mw: w - 90, n: "Handle" }); });
    k.g("Bio", { rise: [0.26, 0.42, 18] }, function () { k.para(c.bioText, 40, 412, w - 80, 21, { lh: 1.45, max: 2, n: "Bio" }); });
    k.list([[c.followers, "Followers"], ["312", "Posts"], ["8.4M", "Views"]], "Number", { at: 0.32, step: 0.05, len: 0.18 }, function (s, i, a) { var x = 40 + i * 186; k.box(x, 486, 168, 92, { f: "raised", s: "line", sw: 1.5, r: 16 }); k.text(s[0], x + 84, 518, 29, { w: 700, al: "c", mw: 144, fx: { do: "count", at: [a, 0.64] }, n: "Value" }); k.text(s[1], x + 84, 554, 17, { c: "muted", al: "c", n: "Label" }); });
    k.g("Button", { rise: [0.4, 0.56, 22], press: press }, function () { k.box(40, 604, w - 178, 62, { f: "raised2", r: "pill" }); });
    k.g("Following", { rise: [press + 0.05, press + 0.17, 14] }, function () { k.icon("check", 40 + (w - 178) / 2 - 66, 635, 24, { c: "success", sw: 3 }); k.text("Following", 40 + (w - 178) / 2 + 14, 635, 22, { w: 700, al: "c", n: "Label" }); });
    k.g("Follow", { rise: [0.4, 0.56, 22], press: press, out: [press + 0.02, press + 0.06] }, function () { k.box(40, 604, w - 178, 62, { f: "primary", r: "pill" }); k.text(c.buttonText, 40 + (w - 178) / 2, 635, 22, { w: 700, al: "c", c: "on", mw: w - 230, n: "Label" }); });
    k.g("Message", { rise: [0.44, 0.6, 22] }, function () { k.dot(w - 84, 635, 31, { s: "line", sw: 2, f: "raised" }); k.icon("mail", w - 84, 635, 26, {}); });
    k.cursor([[press - 0.22, w - 60, h + 30], [press - 0.03, 280, 648], [press + 0.1, 280, 648], [press + 0.26, 380, 700]], { click: press, style: "pointer", out: press + 0.18 });
  });

  A({
    id: "social-end-screen", name: "Video End Screen", cat: "social-titles", tags: ["end screen", "outro", "subscribe", "next video", "youtube"], move: "fade", ease: "out", style: "Creator", pop: true, dur: 5,
    desc: "A closing frame with a thank-you line, two slots for the next videos and a subscribe circle.",
    controls: [["headline", "Headline", "Thanks for watching"], ["video1", "Video 1 Label", "Watch next"], ["video2", "Video 2 Label", "Best for you"], ["buttonText", "Subscribe Label", "Subscribe"]]
  }, {
    full: true, stage: [1080, 1080], pad: 0, enter: 0.04, poster: 0.7,
    best: "The last 5 to 20 seconds of a channel video, with room for clickable cards.",
    tip: "Line up your platform's video and subscribe elements with the frames. The background keeps drifting while the screen holds."
  }, function (k, c) {
    var F = edges(k), vw = F.tall ? F.w - 280 : Math.min(560, (F.w - 560) / 2), vh = vw * 9 / 16, y = F.tall ? F.cy - vh - 80 : F.cy - vh / 2 + 70, xs = F.tall ? [F.cx - vw / 2, F.cx - vw / 2] : [F.l + 110, F.r - 110 - vw], ys = F.tall ? [y, y + vh + 90] : [y, y], sy = F.tall ? F.b - 270 : F.cy + 50, sx = F.cx;
    k.bleed("Backdrop", "bg");
    k.g("Glow", null, function () { k.dot(F.l + 200, F.t + 180, 380, { f: "primary/16", an: { float: [120, 60, 6] } }); k.dot(F.r - 200, F.b - 160, 420, { f: "secondary/12", an: { float: [-120, -70, 7] } }); });
    k.g("Headline", { rise: [0.04, 0.16, 40] }, function () { k.title(c.headline, F.cx, F.t + (F.tall ? 260 : 150), F.w - 160, 84, { al: "c", w: 800, n: "Headline" }); });
    k.list([[c.video1, "primary"], [c.video2, "secondary"]], "Video slot", { at: 0.12, step: 0.05, len: 0.14, in: "pop", d: 80 }, function (v, i) {
      k.box(xs[i], ys[i], vw, vh, { f: "solid", s: v[1], sw: 4, r: 22 }); k.photo(xs[i] + 10, ys[i] + 10, vw - 20, vh - 20, { r: 16, c: v[1] }); k.dot(xs[i] + vw / 2, ys[i] + vh / 2, 42, { f: "ink/60" }); k.icon("play", xs[i] + vw / 2 + 3, ys[i] + vh / 2, 40, { c: "white" });
      k.text(v[0], xs[i] + vw / 2, ys[i] + vh + 44, 34, { w: 700, al: "c", mw: vw, n: "Label" });
    });
    k.g("Subscribe rings", { cycle: { at: 0, s: [[0, [100, 100], E.OUT], [1.8, [150, 150]]], o: [[0, 60, E.EVEN], [1.8, 0]] } }, function () { k.dot(sx, sy, 92, { f: "danger/60" }); });
    k.g("Subscribe", { pop: [0.24, 0.36, 0] }, function () { k.dot(sx, sy, 92, { f: "danger", s: "white", sw: 6 }); k.icon("bell", sx, sy, 76, { c: "white" }); k.text(c.buttonText, sx, sy + 134, 30, { w: 700, al: "c", mw: 300, n: "Label" }); });
  });

  /* ---------- Posts ---------- */

  function postLines(c) { return P.wrap(c.postText, 652, 29, 500, false, 5); }
  A({
    id: "social-post-card", name: "Social Post Card", cat: "social-titles", tags: ["post", "social", "tweet", "thread", "likes"], move: "rise", ease: "out", style: "Social", pop: true, dur: 2.8,
    desc: "A text post as a clean card: author, message, picture and reply, repost and like counts that climb.",
    controls: [["userName", "Name", "Kenji Ito"], ["handleText", "Handle", "@kenjiito"], ["postText", "Post", "We moved our whole team to Acme last week. Setup took nine minutes and nobody asked a single question."], ["likes", "Likes", "4,218"], ["showPhoto", "Picture", true]]
  }, {
    size: function (c) { return [760, 250 + postLines(c).length * 43 + (c.showPhoto === false ? 0 : 326)]; }, enter: 0.24,
    best: "Praise from real customers, launch announcements and hot takes.",
    tip: "Always use posts people really wrote. The card grows with the text, up to five lines."
  }, function (k, c, w, h) {
    var L = postLines(c), y = 150, py = y + L.length * 43 + 6, pic = c.showPhoto !== false, fy = h - 56;
    k.g("Author", { rise: [0.1, 0.26, 16] }, function () { var t = Math.min(400, k.width(c.userName, 27, { w: 700 })); k.avatar(82, 76, 36, 3); k.text(c.userName, 136, 62, 27, { w: 700, mw: 400, n: "Name" }); k.dot(136 + t + 22, 63, 12, { f: "info" }); k.icon("check", 136 + t + 22, 63, 16, { c: "white", sw: 3.2 }); k.text(c.handleText + " · 2h", 136, 95, 21, { c: "muted", mw: 420, n: "Handle" }); k.icon("more", w - 60, 70, 28, { c: "muted" }); });
    k.g("Post", null, function () { k.text(L, 46, y, 29, { lh: 43 / 29, mw: w - 92, fx: { do: "in", at: [0.18, 0.52], by: "l", dy: 18 }, n: "Text" }); });
    if (pic) { k.g("Picture", { pop: [0.34, 0.54, 92] }, function () { k.photo(46, py, w - 92, 304, { r: 20 }); }); }
    k.g("Line", { fade: [0.3, 0.44] }, function () { k.line(46, fy - 38, w - 46, fy - 38, { s: "line", sw: 1.5, cap: 1 }); });
    k.list([["chat", "184", "muted"], ["refresh", "920", "success"], ["heart", c.likes, "danger"], ["share", "", "muted"]], "Action", { at: 0.38, step: 0.05, len: 0.16 }, function (a, i, s) { var x = 62 + i * 186; k.icon(a[0], x, fy, 26, { c: a[2] }); if (a[1]) { k.text(a[1], x + 28, fy, 22, { c: "muted", w: 600, mw: 130, fx: { do: "count", at: [s + 0.06, 0.86] }, n: "Count" }); } });
  });

  A({
    id: "social-quote-post", name: "Square Quote Post", cat: "social-titles", tags: ["quote", "square", "instagram", "post", "text"], move: "pop", ease: "out", style: "Editorial", dur: 3,
    desc: "A square quote graphic: oversized marks, words that fade up one by one, and a signed footer.",
    controls: [["quoteText", "Quote", "Make the thing you wish existed, then give it away."], ["author", "Author", "Maya Lin"], ["brandText", "Footer", "acme.com"]]
  }, {
    w: 900, h: 900, enter: 0.22,
    best: "Feeds that need something to stop on: a thought, a lesson, a customer's words.",
    tip: "Two to four lines look best. In a square comp, scale the layer up until the card fills the frame."
  }, function (k, c, w, h) {
    k.g("Shapes", null, function () { k.dot(w - 96, 132, 70, { f: "primary/22", an: { float: [-14, 20, 3] } }); k.dot(w - 170, 90, 32, { f: "secondary/40", an: { float: [18, 10, 2.4] } }); });
    k.g("Quote marks", { pop: [0.08, 0.26, 30] }, function () { [0, 104].forEach(function (d) { k.dot(112 + d, 206, 40, { f: "primary" }); k.poly([[72 + d, 206], [72 + d, 168, 0, 30, 0, -46], [140 + d, 96, -44, 8, 0, 0], [146 + d, 128, 0, 0, -26, 8], [114 + d, 170, 4, -20, 0, 0]], { f: "primary", close: 1 }); }); });
    var t; k.g("Quote", null, function () { t = k.title(c.quoteText, 72, 490, w - 144, 88, { w: 800, max: 5, lh: 1.18, fx: { do: "in", at: [0.16, 0.66], by: "w", dy: 26, op: 0 }, n: "Text" }); });
    k.g("Rule", null, function () { k.line(72, h - 170, w - 72, h - 170, { s: "line", sw: 2, cap: 1, an: { draw: [0.5, 0.72, E.INOUT] } }); });
    k.g("Author", { rise: [0.6, 0.78, 22] }, function () { k.avatar(108, h - 98, 36, 0); k.text(c.author, 164, h - 98, 30, { w: 700, mw: 380, n: "Name" }); });
    k.g("Footer", { rise: [0.66, 0.84, 22] }, function () { k.text(c.brandText, w - 72, h - 98, 24, { c: "muted", al: "r", mw: 300, n: "Text" }); });
  });

  A({
    id: "social-comment-highlight", name: "Pinned Comment", cat: "social-titles", tags: ["comment", "viewer", "reply", "question", "creator"], move: "fade", ease: "out", style: "Creator", dur: 4.5,
    desc: "A viewer's comment pops onto your video, gets its likes and tucks away when you have answered it.",
    controls: [["userName", "Viewer", "devon.codes"], ["commentText", "Comment", "How do you get the shadow that soft? Asking for my whole team"], ["likes", "Likes", "1,204"], ["place", "Place", ["bottom", "top"]]]
  }, overlay({
    best: "Answering questions on camera in shorts and reels.",
    tip: "Keep the comment under two lines on tall videos. Place puts it above or below your face."
  }), function (k, c) {
    var F = edges(k), w = Math.min(F.w - 120, 860), sz = 34, L = P.wrap(c.commentText, w - 210, sz, 500, false, 3), h = 104 + L.length * 46, x = F.cx - w / 2, y = c.place === "top" ? F.t + (F.tall ? 260 : 90) : F.b - (F.tall ? 420 : 90) - h;
    k.layer("Comment", { shadow: 1 });
    k.g("Comment", { pop: [0, 0.09, 72], out: [0.93, 0.98], shrink: null }, function () {
      k.box(x, y, w, h, { f: "solid", s: "line", sw: 1.5, r: 34 }); k.avatar(x + 72, y + 74, 38, 2); k.text(c.userName, x + 134, y + 50, 25, { c: "muted", w: 600, mw: 420, n: "Viewer" }); k.text(L, x + 134, y + 94, sz, { lh: 46 / sz, mw: w - 210, w: 600, n: "Comment" });
    });
    k.g("Likes", { pop: [0.14, 0.22, 0], out: [0.93, 0.98] }, function () { k.icon("heart", x + w - 56, y + 60, 34, { c: "danger" }); });
    k.g("Like count", { fade: [0.12, 0.18], out: [0.93, 0.98] }, function () { k.text(c.likes, x + w - 56, y + 100, 21, { c: "muted", w: 600, al: "c", mw: 92, fx: { do: "count", at: [0.16, 0.46] }, n: "Count" }); });
  });

  A({
    id: "social-poll-sticker", name: "Story Poll Sticker", cat: "social-titles", tags: ["poll", "vote", "story", "sticker", "question"], move: "pop", ease: "bounce", style: "Social", dur: 2.6,
    desc: "A question with two answers: the bars race to their share and the winner gets a tick.",
    controls: [["question", "Question", "Which one would you ship?"], ["optionA", "Answer A", "Version one"], ["optionB", "Answer B", "Version two"], ["percentA", "Answer A", 68, 0, 100, 1, "%"]]
  }, {
    w: 720, h: 470, enter: 0.24,
    best: "Stories, community posts and quick proof of what people prefer.",
    tip: "Only Answer A has a slider: B gets the rest, so the two always add up to 100."
  }, function (k, c, w, h) {
    var a = lim(Math.round(num(c.percentA, 68)), 0, 100), win = a >= 50 ? 0 : 1;
    k.g("Question", { rise: [0.1, 0.28, 20] }, function () { k.title(c.question, w / 2, 92, w - 90, 40, { al: "c", w: 800, n: "Text" }); });
    k.list([[c.optionA, a, "primary"], [c.optionB, 100 - a, "secondary"]], "Answer", { at: 0.22, step: 0.08, len: 0.2 }, function (o, i, at) {
      var y = 168 + i * 118, bw = w - 90;
      k.box(45, y, bw, 96, { f: "raised", s: i === win ? o[2] : "line", sw: i === win ? 3 : 1.5, r: 22 });
      k.box(48, y + 3, Math.max(44, (bw - 6) * o[1] / 100), 90, { f: o[2] + (i === win ? "/38" : "/20"), r: 20, an: { growX: [at + 0.14, at + 0.46] } });
      k.text(o[0], 78, y + 48, 29, { w: 700, mw: bw - 210, n: "Answer" }); k.text(o[1] + "%", w - 74, y + 48, 34, { w: 800, al: "r", fx: { do: "count", at: [at + 0.14, at + 0.46] }, n: "Share" });
      if (i === win) { k.dot(48, y + 2, 21, { f: "success", an: { pop: [0.76, 0.9, 0] } }); k.poly([[39, y + 3], [46, y + 10], [58, y - 5]], { s: "white", sw: 5, an: { draw: [0.82, 0.92] } }); }
    });
    k.g("Votes", { fade: [0.5, 0.66] }, function () { k.text("12,480 votes · 6 hours left", w / 2, h - 38, 19, { c: "muted", al: "c", n: "Text" }); });
  });

  /* ---------- Watching and listening ---------- */

  A({
    id: "social-video-frame", name: "Video Player Page", cat: "social-titles", tags: ["video", "player", "youtube", "views", "channel"], move: "rise", ease: "out", style: "Creator", pop: true, dur: 3,
    desc: "A video page with a running progress bar, title, views, channel row and buttons.",
    controls: [["videoTitle", "Title", "We rebuilt our app in 30 days"], ["channelName", "Channel", "Acme Studio"], ["viewsText", "Views", "1,204,880 views"], ["progressPct", "Progress", 64, 5, 100, 1, "%"]]
  }, {
    w: 1040, h: 800, enter: 0.24,
    best: "Showing off a video that did well, or teasing one inside another.",
    tip: "Drop your clip into the precomp above the Picture group and it plays inside the frame."
  }, function (k, c, w, h) {
    var vh = 560, pct = lim(num(c.progressPct, 64), 5, 100) / 100, bx = 34, bw = w - 68;
    function mmss(t) { t = Math.round(t); return Math.floor(t / 60) + ":" + ("0" + t % 60).slice(-2); }
    k.g("Picture", null, function () { k.photo(0, 0, w, vh, { r: 0 }); k._corners(0, 0, w, vh, [k.cr, k.cr, 0, 0], { f: "ink/0" }); });
    k.g("Shade", null, function () { k.box(0, vh - 88, w, 88, { f: "ink/45", rr: 0 }); });
    k.g("Play badge", { pop: [0.1, 0.24, 50], out: [0.34, 0.42], zoom: null }, function () { k.dot(w / 2, vh / 2, 66, { f: "ink/65" }); k.icon("play", w / 2 + 5, vh / 2, 62, { c: "white" }); });
    k.g("Progress", null, function () { k.box(bx, vh - 72, bw, 8, { f: "white/35", r: "pill" }); k.box(bx, vh - 72, bw * pct, 8, { f: "danger", r: "pill", an: { growX: [0.2, 0.96] } }); k.dot(bx + bw * pct, vh - 68, 11, { f: "danger", an: { move: [[0.2, -bw * pct, 0, E.OUT], [0.96, 0, 0]] } }); });
    k.g("Player buttons", { fade: [0.1, 0.24] }, function () { k.icon("pause", bx + 14, vh - 34, 28, { c: "white" }); k.icon("vol", bx + 62, vh - 34, 27, { c: "white" }); k.text(mmss(600 * pct) + " / 10:00", bx + 94, vh - 34, 19, { c: "white", f: "mono", n: "Time" }); k.icon("gear", w - bx - 62, vh - 34, 26, { c: "white" }); k.icon("video", w - bx - 14, vh - 34, 27, { c: "white" }); });
    k.g("Title", { rise: [0.22, 0.38, 18] }, function () { k.title(c.videoTitle, 34, vh + 56, w - 68, 36, { w: 700, max: 1, n: "Title" }); k.text(c.viewsText, 34, vh + 100, 21, { c: "muted", mw: 400, fx: { do: "count", at: [0.28, 0.8] }, n: "Views" }); });
    k.g("Channel", { rise: [0.3, 0.46, 18] }, function () { k.avatar(66, h - 72, 32, 0); k.text(c.channelName, 114, h - 84, 24, { w: 700, mw: 260, n: "Name" }); k.text("248K subscribers", 114, h - 54, 18, { c: "muted", n: "Subscribers" }); k.button("Subscribe", 400, h - 100, 164, 54, { f: "text", c: "solid", r: 27, sz: 20 }); });
    k.list([["thumb", "64K"], ["share", "Share"], ["download", "Save"]], "Action", { at: 0.36, step: 0.05, len: 0.16, in: "pop", d: 60 }, function (a, i) { k.pill(a[1], w - 34 - (2 - i) * 138, h - 73, 20, { al: "r", f: "raised", s: "line", icon: a[0], width: 126, h: 54, n: "Label" }); });
  });

  A({
    id: "social-podcast-wave", name: "Podcast Audiogram", cat: "social-titles", tags: ["podcast", "audio", "waveform", "episode", "sound"], move: "pop", ease: "out", style: "Podcast", pop: true, dur: 3, loop: true,
    desc: "A podcast clip with cover art, a waveform that never stops moving and a caption under it.",
    controls: [["showName", "Show", "The Build Log"], ["episodeTitle", "Episode", "How we got our first 1,000 customers"], ["captionText", "Caption", "We gave it away for free. That was the whole plan."], ["episodeNo", "Episode Label", "Episode 42"]]
  }, {
    w: 1000, h: 580, enter: 0.22,
    best: "Turning a podcast quote into something people can watch.",
    tip: "The wave is drawn, not measured from sound. Put your audio on the layer below and trim both to the same length."
  }, function (k, c, w, h) {
    var i, n = 46, x0 = 46, cw = w - 92;
    k.g("Cover", { pop: [0.08, 0.26, 70] }, function () { k.box(46, 46, 214, 214, { f: "primary", r: 26 }); k.dot(153, 140, 62, { f: "on/14" }); k.dot(153, 140, 40, { f: "on/20" }); k.icon("mic", 153, 140, 66, { c: "on" }); k.text(c.showName, 153, 232, 18, { w: 700, c: "on", al: "c", mw: 190, n: "Show on cover" }); });
    k.g("Titles", { rise: [0.14, 0.32, 20] }, function () { k.pill(c.episodeNo, 294, 72, 18, { f: "primary/18", c: "primary", n: "Episode label" }); k.title(c.episodeTitle, 294, 150, w - 340, 42, { w: 800, lh: 1.16, n: "Episode" }); k.text(c.showName + " · 38 min", 294, 236, 21, { c: "muted", mw: w - 340, n: "Details" }); });
    k.g("Wave", { fade: [0.2, 0.34] }, function () { for (i = 0; i < n; i++) { var bh = 26 + (i * 53 % 61) + (i % 7) * 7, d = 0.3 + (i * 11 % 6) * 0.07; k.box(x0 + i * (cw - 10) / (n - 1), 364 - bh / 2, 10, bh, { f: i < n * 0.45 ? "primary" : "primary/35", r: "pill", an: { cycle: { at: -(i * 0.17 % 1.3), back: 1, s: [[0, [100, 30], E.SINE], [d, [100, 100], E.SINE]] } } }); } });
    k.g("Caption", null, function () { k.box(46, h - 122, cw, 76, { f: "raised", s: "line", sw: 1.5, r: 18, an: { rise: [0.28, 0.44, 18] } }); k.text(c.captionText, w / 2, h - 84, 26, { w: 600, al: "c", mw: cw - 50, fx: { do: "in", at: [0.38, 0.86], by: "w", dy: 8 }, n: "Text" }); });
  });

  A({
    id: "social-caption-karaoke", name: "Karaoke Captions", cat: "social-titles", tags: ["captions", "subtitles", "reels", "words", "shorts"], move: "fade", ease: "out", style: "Creator", pop: true, dur: 4,
    desc: "Two caption lines where a coloured box jumps from word to word as they are spoken.",
    controls: [["line1", "First Caption", "Stop paying for tools"], ["line2", "Second Caption", "your team never opens"], ["place", "Place", ["bottom", "middle", "top"]]]
  }, overlay({
    poster: 0.3,
    best: "Shorts, reels and ads that play without sound.",
    tip: "Words share the length evenly. To match a voice, set Duration to the length of the sentence, then slide word layers in the precomp."
  }), function (k, c) {
    var F = edges(k), pages = [c.line1, c.line2].map(function (s) { return String(s).split(/\s+/).filter(function (x) { return x; }); }).filter(function (p) { return p.length; }), total = pages.reduce(function (n, p) { return n + p.length; }, 0), sz = F.tall ? 86 : 78, room = F.w - (F.tall ? 120 : 360), gap = sz * 0.34, cy = c.place === "top" ? F.t + (F.tall ? 380 : 190) : (c.place === "middle" ? F.cy : F.b - (F.tall ? 560 : 190)), t = 0, step = 0.94 / Math.max(1, total);
    pages.forEach(function (words, pi) {
      var rows = [[]], x = 0, wide = [], from = 0.02 + t * step, to = 0.02 + (t + words.length) * step, last = pi === pages.length - 1;
      words.forEach(function (word) { var ww = k.width(word, sz, { w: 800 }); if (x > 0 && x + ww > room) { rows.push([]); x = 0; } rows[rows.length - 1].push([word, x, ww]); x += ww + gap; wide[rows.length - 1] = x - gap; });
      rows.forEach(function (row, ri) {
        k.layer("Backing " + (pi + 1), { shadow: 1 });
        k.g("Backing", { op: [[from - 0.001, 0, E.EVEN], [from + 0.012, 100, E.EVEN]].concat(last ? [] : [[to - 0.012, 100, E.EVEN], [to, 0]]) }, function () { k.box(F.cx - wide[ri] / 2 - sz * 0.42, cy + (ri - (rows.length - 1) / 2) * sz * 1.36 - sz * 0.78, wide[ri] + sz * 0.84, sz * 1.56, { f: "#0B0D12/72", r: 26 }); });
        row.forEach(function (o) {
          var a = 0.02 + t * step, b = a + step, y = cy + (ri - (rows.length - 1) / 2) * sz * 1.36, left = F.cx - wide[ri] / 2 + o[1], quick = Math.min(0.03, step * 0.4);
          k.layer("Word " + (t + 1), {});
          k.g("Box " + (t + 1), { op: [[a - 0.001, 0, E.EVEN], [a + 0.008, 100, E.EVEN], [b - 0.008, 100, E.EVEN], [b, last && t === total - 1 ? 100 : 0]], scale: [[a, 70, E.BACK], [a + quick, 100]] }, function () { k.box(left - sz * 0.2, y - sz * 0.62, o[2] + sz * 0.4, sz * 1.24, { f: "primary", r: 18 }); });
          k.g("Word " + (t + 1), { op: [[from - 0.001, 0, E.EVEN], [from + 0.012, 100, E.EVEN]].concat(last ? [] : [[to - 0.012, 100, E.EVEN], [to, 0]]), scale: [[a, 100, E.OUT], [a + quick, 108, E.INOUT], [b, 100]] }, function () { k.text(o[0], left + o[2] / 2, y, sz, { w: 800, al: "c", c: "white", mw: room, n: "Text" }); });
          t++;
        });
      });
    });
  });

  A({
    id: "social-countdown-live", name: "Going Live Countdown", cat: "social-titles", tags: ["countdown", "live", "stream", "premiere", "timer"], move: "pop", ease: "out", style: "Broadcast", pop: true, dur: 6,
    desc: "Five seconds tick down inside a closing ring, then the screen flips to a pulsing LIVE badge.",
    controls: [["headline", "Headline", "We go live in"], ["liveText", "Live Badge", "LIVE"], ["titleText", "Stream Title", "Acme launch event"], ["viewers", "Viewers", "2,418 watching"]]
  }, {
    w: 700, h: 640, enter: 0.06, poster: 0.4,
    best: "Streams, premieres and launch videos that start on a beat.",
    tip: "At 6 seconds each number lasts exactly one second. Keep the length at 6 s, or cut the music to it."
  }, function (k, c, w) {
    var cx = w / 2, cy = 330, one = 1 / 6, live = one * 5, i;
    k.g("Headline", { rise: [0.01, 0.05, 20], out: [live - 0.005, live + 0.015] }, function () { k.text(c.headline, cx, 92, 36, { w: 700, al: "c", mw: w - 80, n: "Text" }); });
    k.g("Ring track", { out: [live, live + 0.03] }, function () { k.dot(cx, cy, 160, { s: "raised2", sw: 20 }); });
    k.g("Ring", { out: [live, live + 0.03] }, function () { k.arc(cx, cy, 160, 0, 100, { s: "primary", sw: 20, an: { draw: [0, live, E.EVEN] } }); });
    for (i = 0; i < 5; i++) { k.g("Number " + (5 - i), { op: [[Math.max(0, i * one - 0.001), i ? 0 : 100, E.EVEN], [i * one + 0.012, 100, E.EVEN], [(i + 1) * one - 0.022, 100, E.EVEN], [(i + 1) * one, 0]], scale: [[i * one, 150, E.OUT], [i * one + 0.05, 100, E.EVEN], [(i + 1) * one - 0.022, 100, E.IN], [(i + 1) * one, 60]] }, (function (n) { return function () { k.text(String(n), cx, cy, 190, { w: 800, al: "c", n: "Digit" }); }; })(5 - i)); }
    k.g("Live rings", { op: [[live, 0, E.EVEN], [live + 0.01, 100]] }, function () { [0, 0.8].forEach(function (d) { k.box(cx - 170, cy - 110, 340, 130, { s: "danger", sw: 6, r: "pill", an: { cycle: { at: live * 6 + d - 1.6, s: [[0, [100, 100], E.OUT], [1.6, [136, 168]]], o: [[0, 70, E.EVEN], [1.6, 0]] } } }); }); });
    k.g("Live badge", { pop: [live, live + 0.05, 40] }, function () { k.box(cx - 170, cy - 110, 340, 130, { f: "danger", r: "pill" }); k.dot(cx - 104, cy - 45, 17, { f: "white", an: { cycle: { at: live * 6, back: 1, o: [[0, 100, E.SINE], [0.5, 30, E.SINE]] } } }); k.text(c.liveText, cx + 30, cy - 45, 68, { w: 800, al: "c", c: "white", mw: 210, n: "Text" }); });
    k.g("Stream title", { rise: [live + 0.03, live + 0.09, 24] }, function () { k.title(c.titleText, cx, cy + 106, w - 90, 40, { w: 800, al: "c", max: 1, n: "Title" }); k.icon("eye", cx - k.width(c.viewers, 24) / 2 - 24, cy + 162, 26, { c: "muted" }); k.text(c.viewers, cx + 4, cy + 162, 24, { c: "muted", al: "c", mw: w - 140, n: "Viewers" }); });
  });

  A({
    id: "social-progress-chapters", name: "Chapter Progress Bar", cat: "social-titles", tags: ["chapters", "progress", "tutorial", "steps", "timeline"], move: "fade", ease: "out", style: "Education", dur: 8,
    desc: "A segmented bar along the top that fills chapter by chapter while the chapter title changes.",
    controls: [["chapter1", "Chapter 1", "The problem"], ["chapter2", "Chapter 2", "How it works"], ["chapter3", "Chapter 3", "Results"], ["chapter4", "Chapter 4", "Try it yourself"]]
  }, overlay({
    poster: 0.4,
    best: "Tutorials and long explainers: viewers stay when they can see what is coming.",
    tip: "Set Duration to the length of your video in the Timing tab. Leave a chapter empty to use fewer."
  }), function (k, c) {
    var F = edges(k), ch = [c.chapter1, c.chapter2, c.chapter3, c.chapter4].filter(function (s) { return String(s).trim(); }), n = Math.max(1, ch.length), x = F.l + F.mx * 0.7, w = F.w - F.mx * 1.4, y = F.t + (F.tall ? 150 : 60), g = 12, sw = (w - g * (n - 1)) / n;
    k.layer("Bar", { shadow: 1 });
    ch.forEach(function (s, i) { var a = i / n, b = (i + 1) / n; k.g("Segment " + (i + 1), { op: [[0, 0], [0.02, 100]] }, function () { k.box(x + i * (sw + g), y, sw, 12, { f: "#94A3B8/55", r: "pill" }); k.box(x + i * (sw + g), y, sw, 12, { f: "primary", r: "pill", an: { growX: [a, b, "l"], scale: [[a, [0, 100], E.EVEN], [b, [100, 100]]] } }); }); });
    ch.forEach(function (s, i) {
      var a = i / n, b = (i + 1) / n, tw = Math.min(w - 90, k.width(s, 32, { w: 700 }));
      k.g("Chapter " + (i + 1), { op: [[Math.max(0, a), 0, E.OUT], [a + 0.025, 100, E.EVEN]].concat(i < n - 1 ? [[b - 0.02, 100, E.IN], [b, 0]] : []), move: [[a, 0, 18, E.OUT], [a + 0.035, 0, 0]] }, function () { k.box(x, y + 30, tw + 116, 66, { f: "solid", s: "line", sw: 1.5, r: "pill" }); k.dot(x + 34, y + 63, 22, { f: "primary" }); k.text(String(i + 1), x + 34, y + 63, 24, { w: 800, al: "c", c: "on", n: "Number" }); k.text(s, x + 74, y + 63, 32, { w: 700, mw: w - 90, n: "Title" }); });
    });
  });

  A({
    id: "social-breaking-ticker", name: "News Ticker", cat: "social-titles", tags: ["ticker", "news", "headline", "crawl", "breaking"], move: "fade", ease: "out", style: "Broadcast", dur: 4, loop: true,
    desc: "A broadcast bar along the bottom with a label, a headline and a line of news that keeps scrolling.",
    controls: [["labelText", "Label", "LAUNCH DAY"], ["headline", "Headline", "Acme 3.0 is out now"], ["tickerText", "Scrolling Text", "Dashboards load twice as fast  ·  New mobile app  ·  Free for teams of five  ·  Doors open Friday 10:00"], ["speed", "Seconds Across", 14, 6, 40, 1, "s"]]
  }, overlay({
    best: "Parody news, match days, launch days and event recaps.",
    tip: "The text crosses the screen in the seconds you set, then starts again. Raise it for longer news."
  }), function (k, c) {
    var F = edges(k), h2 = 62, h1 = 104, y = F.b - (F.tall ? 330 : 70) - h2 - h1, lw = Math.min(F.w * 0.42, k.width(c.labelText, 36, { w: 800 }) + 76), tw = k.width(c.tickerText, 28, { w: 600 }) * 1.08, s = lim(num(c.speed, 14), 3, 120), way = F.w + tw;
    k.layer("Bars", { shadow: 1 });
    k.g("Headline bar", { move: [[0, -F.w, 0, E.OUT], [0.14, 0, 0]] }, function () { k.box(F.l, y, F.w, h1, { f: "solid", rr: 0 }); });
    k.g("Ticker bar", { move: [[0.05, F.w, 0, E.OUT], [0.19, 0, 0]] }, function () { k.box(F.l, y + h1, F.w, h2, { f: "primary", rr: 0 }); });
    k.g("Label", { left: [0.1, 0.22, 60] }, function () { k.box(F.l + (F.tall ? 0 : 70), y, lw, h1, { f: "danger", rr: 0 }); k.text(c.labelText, F.l + (F.tall ? 0 : 70) + lw / 2, y + h1 / 2, 36, { w: 800, al: "c", c: "white", mw: lw - 40, n: "Text" }); });
    k.g("Headline", { rise: [0.16, 0.3, 26] }, function () { k.text(c.headline, F.l + (F.tall ? 0 : 70) + lw + 40, y + h1 / 2, 44, { w: 800, mw: F.w - lw - (F.tall ? 70 : 180), n: "Text" }); });
    k.layer("Scrolling text", { clip: [[0, F.l, y + h1, F.w, h2]] });
    k.g("Scrolling text", { fade: [0.12, 0.22], cycle: { at: -s * 0.32, p: [[0, [F.w, 0], E.EVEN], [s, [F.w - way, 0]]] } }, function () { k.text(c.tickerText, F.l, y + h1 + h2 / 2, 28, { w: 600, c: "on", n: "Text" }); });
  });

  A({
    id: "social-logo-reveal", name: "Logo Reveal", cat: "social-titles", tags: ["logo", "intro", "brand", "ident", "opener"], move: "fade", ease: "out", style: "Brand", pop: true, dur: 2.6,
    desc: "Four pieces spin in and lock into your mark, a ring bursts, then the name and tagline follow.",
    controls: [["brandName", "Name", "Acme"], ["tagline", "Tagline", "Work, without the busywork"], ["layout", "Layout", ["side by side", "stacked"]]]
  }, {
    size: function (c) { return c.layout === "stacked" ? [900, 620] : [Math.max(760, Math.min(1500, 330 + P.textWidth(String(c.brandName), 150, 800))), 380]; }, card: null, enter: 0.02,
    best: "Channel intros, video openers and the final frame of an ad.",
    tip: "Paste your own logo above the Mark group in the precomp and hide the pieces: the timing still fits."
  }, function (k, c, w, h) {
    var st = c.layout === "stacked", m = 200, cx = st ? w / 2 : 150, cy = st ? 180 : h / 2, q = m / 2, lock = 0.34, tx = st ? w / 2 : 290, tw = w - (st ? 80 : 310), r = k.pal.brutalist ? 0 : 52, al = st ? "c" : "l";
    [[-1, -1, "primary", [r, 0, 0, 0], -90], [1, -1, "secondary", [0, r, 0, 0], 90], [1, 1, "primary", [0, 0, r, 0], -90], [-1, 1, "secondary", [0, 0, 0, r], 90]].forEach(function (p, i) {
      k.g("Piece " + (i + 1), { fade: [i * 0.02, 0.08 + i * 0.02], move: [[i * 0.02, p[0] * 220, p[1] * 150, E.OUT], [lock, 0, 0]], rot: [[i * 0.02, p[4], E.OUT], [lock, 0]] }, function () { k._corners(p[0] < 0 ? cx - q : cx, p[1] < 0 ? cy - q : cy, q, q, p[3], { f: p[2] }); });
    });
    k.g("Burst", { op: [[lock - 0.02, 0, E.EVEN], [lock, 80, E.OUT], [lock + 0.26, 0]], scale: [[lock - 0.02, 60, E.OUT], [lock + 0.26, 100]] }, function () { k.dot(cx, cy, 168, { s: "primary", sw: 7 }); for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4 + 0.39; k.dot(cx + Math.cos(a) * 150, cy + Math.sin(a) * 150, 7, { f: i % 2 ? "secondary" : "primary" }); } });
    k.g("Mark", { fade: [lock - 0.03, lock + 0.02], scale: [[lock - 0.02, 84, E.BACK], [lock + 0.14, 100]] }, function () { k.box(cx - q, cy - q, m, m, { f: "primary", rr: r }); k.icon("bolt", cx, cy, 122, { c: "on" }); });
    k.g("Name", null, function () { k.text(c.brandName, tx, st ? cy + 200 : cy - (String(c.tagline).trim() ? 26 : 0), st ? 120 : 150, { w: 800, al: al, mw: tw, fx: { do: "in", at: [lock + 0.02, 0.68], by: "c", dy: 60, op: 0 }, n: "Text" }); });
    k.g("Tagline", { rise: [0.62, 0.84, 24] }, function () { k.text(c.tagline, st ? w / 2 : tx + 6, st ? cy + 300 : cy + 84, 34, { c: "muted", al: al, mw: tw, n: "Text" }); });
  });
});
