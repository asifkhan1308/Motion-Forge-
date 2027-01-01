/*
 * More AI, developer and teamwork scenes: chats, image making, notes, merges,
 * status pages, roadmaps, votes, boards.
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
  function widest(k, f, w) { return Math.max.apply(null, f.lines.map(function (t) { return k.width(t, f.size, { w: w || 500 }); })); }
  /* A round tick that pops in. */
  function tick(k, cx, cy, r, at, col) {
    k.dot(cx, cy, r, { f: col || "success", an: { pop: [at, at + 0.1, 20] } });
    k.poly([[cx - r * 0.45, cy + r * 0.05], [cx - r * 0.12, cy + r * 0.38], [cx + r * 0.5, cy - r * 0.35]], { s: "white", sw: Math.max(2.4, r * 0.22), an: { draw: [at + 0.03, at + 0.12] } });
  }
  /* A turning ring that is visible from a to b. */
  function spinner(k, name, cx, cy, r, a, b, col) { k.g(name, { op: [[a, 0, E.EVEN], [a + 0.02, 100, E.EVEN], [b - 0.02, 100, E.EVEN], [b, 0]], turn: [0.8] }, function () { k.arc(cx, cy, r, 0, 72, { s: col || "primary", sw: Math.max(3, r * 0.26) }); }, { pv: [cx, cy] }); }
  function heading(k, s, m, y, mw) { k.g("Title", { rise: [0.03, 0.18, 16] }, function () { k.text(s, m, y, 31, { w: 700, mw: mw, n: "Text" }); }); }

  /* ---------- AI ---------- */

  A({
    id: "ai-chat-thread", name: "AI Chat", cat: "ai-workflows", tags: ["ai", "chat", "assistant", "conversation", "answer"], move: "rise", ease: "out", style: "AI", pop: true, dur: 3.6,
    desc: "A question goes out, the assistant thinks for a moment and writes its answer, followed by two suggestions to go on.",
    controls: [["botName", "Assistant", "Acme AI"], ["questionText", "Question", "Which customers should I call first today?"], ["answerText", "Answer", "Start with Northwind and Bluebird. Both opened the offer twice this week and their trials end on Friday."], ["chipsList", "Suggestions", "Write the email, Show the list"]]
  }, {
    w: 980, h: 660, enter: 0.14,
    best: "Showing an AI feature as a conversation anyone understands.",
    tip: "Keep the answer to two or three sentences. Slide the answer's text layer later for a longer thinking pause."
  }, function (k, c, w, h) {
    var m = 44, q = k.fit(c.questionText, 520, 23, { max: 3 }), a = k.fit(c.answerText, w - m * 2 - 90, 24, { max: 5 }), qw = widest(k, q) + 52, qh = q.lines.length * 32 + 34, y1 = 128, y2 = y1 + qh + 44, y3 = y2 + 48 + a.lines.length * 36, x = m;
    k.g("Header", { fade: [0.03, 0.16] }, function () { k.dot(m + 20, 56, 20, { f: "primary" }); k.icon("spark", m + 20, 56, 23, { c: "on" }); k.text(c.botName, m + 54, 56, 23, { w: 700, mw: 500, n: "Name" }); k.icon("more", w - m - 12, 56, 26, { c: "muted" }); k.line(0, 98, w, 98, { cap: 1, sw: 1.5 }); });
    k.g("Question", { pop: [0.12, 0.26, 60] }, function () { k.box(w - m - qw, y1, qw, qh, { f: "primary", r: [20, 20, 5, 20] }); k.text(q.lines, w - m - qw + 26, y1 + 33, q.size, { c: "on", lh: 32 / q.size, mw: 540, n: "Text" }); }, { pv: [w - m, y1 + qh] });
    k.g("Assistant", { fade: [0.28, 0.36] }, function () { k.dot(m + 20, y2 + 14, 20, { f: "primary/20" }); k.icon("spark", m + 20, y2 + 14, 23, { c: "primary" }); });
    k.g("Thinking", { fade: [0.3, 0.34], out: [0.42, 0.45] }, function () { [0, 1, 2].forEach(function (i) { k.dot(m + 74 + i * 22, y2 + 14, 7, { f: "muted", an: { cycle: { at: -(0.4 - i * 0.13), back: 1, p: [[0, [0, 4], E.SINE], [0.34, [0, -4], E.SINE]] } } }); }); });
    k.g("Answer", { fade: [0.44, 0.46] }, function () { k.text(a.lines, m + 64, y2 + 14, a.size, { lh: 36 / a.size, mw: w - m * 2 - 60, fx: { do: "type", at: [0.45, 0.8] }, n: "Text" }); });
    k.g("Suggestions", { rise: [0.8, 0.94, 18] }, function () { x = m + 64; parts(c.chipsList, 3, []).forEach(function (s) { x += k.pill(s, x, y3, 18.5, { f: "raised", s: "primary/60", h: 48, n: s }) + 14; }); });
    k.g("Input", { rise: [0.06, 0.2, 20] }, function () { k.box(m, h - 104, w - m * 2, 66, { f: "raised", s: "line", sw: 1.5, r: 18 }); k.text("Ask anything", m + 28, h - 71, 20, { c: "faint", n: "Hint" }); k.dot(w - m - 36, h - 71, 22, { f: "primary" }); k.icon("up", w - m - 36, h - 71, 24, { c: "on", sw: 2.6 }); });
  });

  A({
    id: "ai-image-generate", name: "AI Image Maker", cat: "ai-workflows", tags: ["ai", "image", "generate", "picture", "variations"], move: "pop", ease: "out", style: "AI", pop: true, dur: 3.4,
    desc: "A description is typed, four gray frames shimmer, and one after another the pictures appear; the best one is picked.",
    controls: [["promptText", "Description", "A calm lake at sunrise, soft colors"], ["buttonLabel", "Button", "Create"], ["pickNumber", "Pick", 2, 1, 4, 1]]
  }, {
    w: 1080, h: 640, enter: 0.14,
    best: "Creative tools and any \u201Ctype it, get it\u201D story.",
    tip: "Put your real pictures over the four frames in the precomp. Pick chooses the one that gets the frame at the end."
  }, function (k, c, w, h) {
    var m = 40, gw = (w - m * 2 - 54) / 4, y = 176, gh = h - y - 86, tone = [["primary", "warning"], ["secondary", "warning"], ["s5", "s3"], ["s4", "pink"]], p = Math.round(lim(num(c.pickNumber, 2), 1, 4)) - 1;
    k.g("Description box", { rise: [0.03, 0.17, 16] }, function () { k.box(m, m, w - m * 2, 92, { f: "raised", s: "primary", sw: 2.5, r: 20 }); k.icon("spark", m + 44, m + 46, 32, { c: "primary" }); });
    k.g("Description", null, function () { k.text(c.promptText, m + 80, m + 46, 25, { mw: w - m * 2 - 280, fx: { do: "type", at: [0.1, 0.3] }, n: "Text" }); });
    k.g("Button", { rise: [0.05, 0.19, 16], press: 0.33 }, function () { k.button(c.buttonLabel, w - m - 162, m + 16, 146, 60, { f: "primary", c: "on", sz: 21, r: 14 }); });
    tone.forEach(function (t, i) {
      var x = m + i * (gw + 18), a = 0.48 + i * 0.07;
      k.g("Frame " + (i + 1), { pop: [0.35 + i * 0.02, 0.45 + i * 0.02, 90] }, function () { k.box(x, y, gw, gh, { f: "raised2", r: 18, an: { op: [[0.44, 100, E.SINE], [0.5, 55, E.SINE], [0.56, 100]] } }); });
      k.g("Picture " + (i + 1), { fade: [a, a + 0.14] }, function () { k.box(x, y, gw, gh, { f: "solid", r: 18 }); k.photo(x, y, gw, gh, { r: 18, c: t[0], c2: t[1], sx: 0.3 + i * 0.15 }); });
    });
    k.layer("Pick");
    k.g("Pick frame", { pop: [0.86, 0.96, 94] }, function () { var x = m + p * (gw + 18); k.box(x - 4, y - 4, gw + 8, gh + 8, { s: "primary", sw: 6, r: 21 }); k.dot(x + gw - 28, y + 28, 19, { f: "primary" }); k.icon("check", x + gw - 28, y + 28, 21, { c: "on", sw: 3 }); });
    k.g("Count", { fade: [0.72, 0.84] }, function () { k.text("4 pictures ready", m + 4, h - 42, 20, { c: "muted", n: "Text" }); });
    k.cursor([[0.1, w * 0.7, h + 40], [0.31, w - m - 80, m + 56], [0.4, w - m - 80, m + 56], [0.82, m + p * (gw + 18) + gw * 0.5, y + gh * 0.6], [0.99, m + p * (gw + 18) + gw * 0.5, y + gh * 0.6]], { click: [0.33, 0.84], style: "pointer" });
  });

  A({
    id: "ai-search-answer", name: "Answer with Sources", cat: "ai-workflows", tags: ["ai", "search", "sources", "answer", "knowledge"], move: "rise", ease: "out", style: "AI", dur: 3.2,
    desc: "A question in the search bar, three documents found, and one clear answer that says where it comes from.",
    controls: [["questionText", "Question", "How many vacation days do I get?"], ["answerText", "Answer", "You get 28 days a year. Unused days move to March of the next year."], ["sourcesList", "Sources", "Team handbook, Vacation policy, Welcome guide"]]
  }, {
    w: 1000, h: 640, enter: 0.14,
    best: "Company search and knowledge tools: trust comes from the sources.",
    tip: "Up to three sources, separated by commas. The small numbers in the answer card match them."
  }, function (k, c, w, h) {
    var m = 44, src = parts(c.sourcesList, 3, []), sw = (w - m * 2 - 36) / 3, a = k.fit(c.answerText, w - m * 2 - 68, 29, { w: 600, max: 4 });
    k.g("Search bar", { rise: [0.03, 0.17, 16] }, function () { k.box(m, m, w - m * 2, 84, { f: "raised", s: "primary", sw: 2.5, r: "pill" }); k.icon("search", m + 46, m + 42, 30, { c: "primary" }); });
    k.g("Question", null, function () { k.text(c.questionText, m + 82, m + 42, 26, { mw: w - m * 2 - 130, fx: { do: "type", at: [0.1, 0.32] }, n: "Text" }); });
    k.g("Sources label", { fade: [0.34, 0.44] }, function () { k.text("Sources", m + 4, 172, 18, { c: "muted", w: 600, n: "Text" }); });
    k.list(src, "Source", { at: 0.36, step: 0.05, len: 0.16, d: 20 }, function (s, i) { var x = m + i * (sw + 18); k.box(x, 200, sw, 96, { f: "raised", s: "line", sw: 1.5, r: 16 }); k.icon(["book", "file", "globe"][i], x + 38, 248, 29, { c: "primary" }); k.text(s, x + 68, 248, 19, { w: 600, mw: sw - 118, n: "Name" }); k.dot(x + sw - 26, 226, 13, { f: "raised2" }); k.text(String(i + 1), x + sw - 26, 226, 15, { al: "c", w: 700, c: "muted", n: "Number" }); });
    k.g("Answer card", { rise: [0.52, 0.66, 24] }, function () { k.box(m, 324, w - m * 2, h - 324 - m, { f: "primary/12", s: "primary/50", sw: 2, r: 20 }); k.icon("spark", m + 44, 368, 28, { c: "primary" }); k.text("Answer", m + 72, 368, 19, { w: 700, n: "Label" }); });
    k.g("Answer", null, function () { k.text(a.lines, m + 34, 424, a.size, { w: 600, f: "body", lh: 1.42, mw: w - m * 2 - 60, fx: { do: "in", by: "w", at: [0.6, 0.88], dy: 14 }, n: "Text" }); });
    k.g("Source numbers", { pop: [0.88, 0.98, 50] }, function () { src.forEach(function (s, i) { k.dot(m + 48 + i * 40, h - m - 34, 14, { f: "primary/30" }); k.text(String(i + 1), m + 48 + i * 40, h - m - 34, 15, { al: "c", w: 700, n: "Number" }); }); });
  });

  A({
    id: "ai-autocomplete", name: "Smart Text Completion", cat: "ai-workflows", tags: ["ai", "autocomplete", "writing", "suggest", "tab key"], move: "pop", ease: "out", style: "AI", dur: 2.8,
    desc: "A sentence is started, gray text suggests the rest, one press of Tab and it is written.",
    controls: [["typedText", "Typed Part", "Thanks for your message."], ["ghostText", "Suggested Part", "I will send you the new offer by Friday."], ["keyLabel", "Key", "Tab"]]
  }, {
    w: 1040, h: 440, enter: 0.16,
    best: "Writing tools, mail and support replies.",
    tip: "Suggested Part is worked out to sit on its own line, so both parts can be edited without moving anything."
  }, function (k, c, w, h) {
    var m = 52, t = k.fit(c.typedText, w - m * 2 - 20, 38, { max: 1 }), g = k.fit(c.ghostText, w - m * 2 - 20, 38, { max: 2 }), at = 0.66, y = 150;
    k.g("Toolbar", { fade: [0.04, 0.18] }, function () { ["edit", "link", "image", "smile"].forEach(function (s, i) { k.icon(s, m + 14 + i * 48, 58, 25, { c: "muted" }); }); k.pill("Assistant on", w - m, 58, 16.5, { al: "r", f: "primary/18", icon: "spark" }); k.line(0, 98, w, 98, { cap: 1, sw: 1.5 }); });
    k.g("Typed", null, function () { k.text(t.lines, m, y, t.size, { mw: w - m * 2, fx: { do: "type", at: [0.12, 0.38] }, n: "Text" }); });
    k.g("Suggestion", { fade: [0.42, 0.5], out: [at, at + 0.03] }, function () { k.text(g.lines, m, y + 60, g.size, { c: "faint", lh: 1.4, mw: w - m * 2, n: "Text" }); });
    k.g("Accepted", null, function () { k.text(g.lines, m, y + 60, g.size, { lh: 1.4, mw: w - m * 2, fx: { do: "in", by: "w", at: [at, at + 0.16], dy: 0 }, n: "Text" }); });
    k.g("Key", { pop: [0.46, 0.56, 60], move: [[at - 0.03, 0, 0, E.OUT], [at, 0, 8, E.OUT], [at + 0.05, 0, 0]] }, function () { k.box(m, h - 104, 116, 60, { f: "raised2", s: "edge", sw: 2, r: 13 }); k.text(c.keyLabel, m + 58, h - 74, 22, { w: 700, al: "c", mw: 100, n: "Key" }); });
    k.g("Key note", { fade: [0.5, 0.6] }, function () { k.text("to accept", m + 138, h - 74, 21, { c: "muted", n: "Text" }); });
    k.g("Done", { pop: [at + 0.16, at + 0.28, 50] }, function () { k.pill("Written in 2 seconds", w - m, h - 74, 19, { al: "r", f: "success/18", c: "success", icon: "bolt" }); });
  });

  A({
    id: "ai-meeting-notes", name: "Meeting Notes by AI", cat: "ai-workflows", tags: ["ai", "meeting", "notes", "summary", "tasks"], move: "rise", ease: "out", style: "AI", pop: true, dur: 3.4,
    desc: "A recording runs on the left; on the right the summary and the to-dos write themselves.",
    controls: [["meetingTitle", "Meeting", "Weekly planning"], ["summaryText", "Summary", "The launch moves to June 12. The new pricing page goes live one day earlier."], ["tasksList", "To-dos", "Maya updates the plan, Devon books the studio, Priya writes the post"]]
  }, {
    w: 1160, h: 640, enter: 0.14,
    best: "Meeting tools, note apps and \u201Cnever write minutes again\u201D.",
    tip: "Up to three to-dos, separated by commas. The sound bars keep moving for as long as the layer lasts."
  }, function (k, c, w, h) {
    var lw = 380, x = lw + 46, rw = w - x - 46, i, tasks = parts(c.tasksList, 3, []);
    k.g("Recording side", { fade: [0.02, 0.14] }, function () { k._corners(0, 0, lw, h, [k.cr, 0, 0, k.cr], { f: "raised" }); k.text(c.meetingTitle, 38, 64, 26, { w: 700, mw: lw - 76, n: "Meeting" }); k.dot(46, 108, 6.5, { f: "danger", an: { pulse: [30, 100, 0.7] } }); k.text("Recording", 64, 108, 18, { c: "muted", n: "State" }); });
    k.g("Sound bars", { fade: [0.08, 0.2] }, function () { for (i = 0; i < 19; i++) { k.box(40 + i * 16, 180, 8, 130, { f: "primary", r: "pill", an: { cycle: { at: -((i * 0.31) % 0.9), back: 1, s: [[0, [100, 12 + (i * 13) % 22], E.SINE], [0.34 + (i * 7 % 5) * 0.05, [100, 46 + (i * 31) % 54], E.SINE]] } } }); } });
    k.list([["Maya", "Let us move the launch"], ["Devon", "June 12 works for me"], ["Priya", "Then pricing goes first"]], "Line", { at: 0.16, step: 0.1, len: 0.16, d: 18 }, function (r, i) { var y = 386 + i * 82; k.avatar(58, y, 21, i); k.text(r[0], 92, y - 13, 16, { c: "muted", n: "Speaker" }); k.text(r[1], 92, y + 13, 18.5, { mw: lw - 116, n: "Words" }); });
    k.g("Notes title", { rise: [0.2, 0.34, 16] }, function () { k.icon("spark", x + 14, 64, 28, { c: "primary" }); k.text("Summary", x + 42, 64, 25, { w: 700, n: "Text" }); });
    k.g("Summary", null, function () { var f = k.fit(c.summaryText, rw, 24, { max: 4 }); k.text(f.lines, x, 122, f.size, { lh: 1.5, mw: rw, fx: { do: "in", by: "w", at: [0.32, 0.62], dy: 12 }, n: "Text" }); });
    k.g("Tasks title", { rise: [0.58, 0.7, 16] }, function () { k.icon("check", x + 14, 312, 28, { c: "success", sw: 2.8 }); k.text("To-dos", x + 42, 312, 25, { w: 700, n: "Text" }); });
    k.list(tasks, "To-do", { at: 0.62, step: 0.08, len: 0.16, d: 20 }, function (s, i) { var y = 350 + i * 84; k.box(x, y, rw, 68, { f: "raised", s: "line", sw: 1.5, r: 14 }); k.box(x + 22, y + 21, 26, 26, { s: "muted/70", sw: 2.2, r: 8 }); k.text(s, x + 68, y + 34, 20, { w: 600, mw: rw - 140, n: "Text" }); k.avatar(x + rw - 38, y + 34, 18, i); });
  });

  A({
    id: "ai-translate-cards", name: "One Text, Many Languages", cat: "ai-workflows", tags: ["ai", "translate", "languages", "global", "local"], move: "pop", ease: "out", style: "AI", dur: 2.8,
    desc: "One sentence in the middle sends out lines, and three cards answer in other languages.",
    controls: [["sourceText", "Text", "Welcome back"], ["languagesList", "Languages", "Spanish, French, German"], ["translatedList", "Translations", "Bienvenido de nuevo, Bon retour, Willkommen zurück"]]
  }, {
    w: 1240, h: 620, card: null, enter: 0.06,
    best: "Going international, subtitles and support in every language.",
    tip: "Type your own translations; the template does not translate for you."
  }, function (k, c, w, h) {
    var la = parts(c.languagesList, 3, ["Spanish", "French", "German"]), tr = parts(c.translatedList, 3, ["", "", ""]), cw = 390, x2 = w - cw - 10, cy = h / 2;
    k.layer("Source", { shadow: 1 });
    k.g("Source card", { pop: [0, 0.18, 70] }, function () { k.box(10, cy - 96, 440, 192, { f: "solid", s: "primary", sw: 3, r: 24 }); k.text("English", 46, cy - 52, 19, { c: "muted", w: 600, n: "Language" }); k.title(c.sourceText, 46, cy + 18, 370, 42, { w: 700 }); });
    k.layer("Lines");
    la.forEach(function (s, i) { var y = 100 + i * 210; k.g("Line " + (i + 1), null, function () { k.poly([[450, cy, 0, 0, 170, 0], [x2, y, -170, 0, 0, 0]], { s: "primary/60", sw: 4, an: { draw: [0.18 + i * 0.05, 0.42 + i * 0.05, E.INOUT] } }); }); });
    k.g("Hub", { pop: [0.2, 0.34, 30] }, function () { k.dot(620, cy, 40, { f: "primary" }); k.icon("globe", 620, cy, 44, { c: "on" }); });
    k.layer("Translations", { shadow: 1 });
    la.forEach(function (s, i) { var y = 100 + i * 210, a = 0.4 + i * 0.06; k.g("Card " + (i + 1), { pop: [a, a + 0.18, 70] }, function () { k.box(x2, y - 80, cw, 160, { f: "solid", s: "line", sw: 2, r: 22 }); k.text(s, x2 + 32, y - 38, 19, { c: "muted", w: 600, mw: cw - 60, n: "Language" }); }); k.g("Words " + (i + 1), null, function () { if (tr[i]) { var f = k.fit(tr[i], cw - 60, 33, { w: 700, max: 1 }); k.text(f.lines, x2 + 32, y + 18, f.size, { w: 700, mw: cw - 56, fx: { do: "type", at: [a + 0.12, a + 0.34], caret: false }, n: "Text" }); } }); });
  });

  A({
    id: "ai-agent-tasks", name: "AI Works Through a List", cat: "ai-workflows", tags: ["ai", "agent", "tasks", "automation", "steps"], move: "rise", ease: "out", style: "AI", pop: true, dur: 3.6,
    desc: "You give one instruction; the assistant plans the steps, works on each with a spinner and ticks them off.",
    controls: [["goalText", "Instruction", "Prepare the report for Monday"], ["stepsList", "Steps", "Collect the sales numbers, Compare with last month, Draw three charts, Write the summary"], ["doneText", "Result", "Report ready"]]
  }, {
    w: 900, h: 700, enter: 0.14,
    best: "Automation: people see what happens and in which order.",
    tip: "Two to five steps, separated by commas. The working time is shared evenly between them."
  }, function (k, c, w, h) {
    var m = 46, st = parts(c.stepsList, 5, ["Start"]), n = st.length, a0 = 0.26, d = 0.54 / n, rh = Math.min(94, (h - 204 - 120) / n);
    k.g("Instruction", { rise: [0.03, 0.17, 18] }, function () { k.box(m, m, w - m * 2, 96, { f: "primary/14", s: "primary/60", sw: 2, r: 20 }); k.dot(m + 48, m + 48, 26, { f: "primary" }); k.icon("spark", m + 48, m + 48, 29, { c: "on" }); k.text(c.goalText, m + 94, m + 48, 24, { w: 700, mw: w - m * 2 - 120, n: "Text" }); });
    k.g("Track", null, function () { k.line(m + 32, 186 + rh / 2, m + 32, 186 + rh * (n - 0.5), { s: "raised2", sw: 5, an: { draw: [0.14, 0.3] } }); });
    k.list(st, "Step", { at: 0.12, step: 0.03, len: 0.16, d: 18 }, function (s, i) { var y = 186 + i * rh + rh / 2, b = a0 + (i + 1) * d; k.dot(m + 32, y, 21, { f: "solid", s: "raised2", sw: 4 }); tick(k, m + 32, y, 23, b - 0.02); k.text(s, m + 82, y, 22, { w: 600, mw: 500, n: "Text" }); k.text("done", w - m, y, 18, { c: "success", w: 600, al: "r", an: { fade: [b, b + 0.05] }, n: "Done" }); });
    st.forEach(function (s, i) { var y = 186 + i * rh + rh / 2, a = a0 + i * d; spinner(k, "Working " + (i + 1), m + 32, y, 21, a, a + d); k.g("Working label " + (i + 1), { op: [[a, 0, E.EVEN], [a + 0.02, 100, E.EVEN], [a + d - 0.03, 100, E.EVEN], [a + d - 0.01, 0]] }, function () { k.text("working", w - m, y, 18, { c: "muted", al: "r", n: "Text" }); }); });
    k.g("Result", { rise: [0.83, 0.96, 26] }, function () { k.box(m, h - 110, w - m * 2, 74, { f: "success/16", s: "success/50", sw: 2, r: 18 }); k.icon("file", m + 42, h - 73, 30, { c: "success" }); k.text(c.doneText, m + 76, h - 73, 23, { w: 700, mw: w - m * 2 - 220, n: "Text" }); k.text("Open", w - m - 26, h - 73, 19, { w: 700, al: "r", c: "success", n: "Link" }); });
  });

  A({
    id: "ai-data-question", name: "Ask Your Data", cat: "ai-workflows", tags: ["ai", "data", "chart", "question", "analytics"], move: "rise", ease: "out", style: "AI", dur: 3.2,
    desc: "A plain question is typed, and the answer comes as a chart with the winner highlighted and one sentence.",
    controls: [["questionText", "Question", "Which city grew fastest?"], ["answerText", "Answer", "Lisbon leads with 84 new customers this month."]]
  }, {
    w: 1000, h: 680, enter: 0.14, csv: "Berlin, 41\nParis, 52\nMadrid, 38\nLisbon, 84\nOslo, 47",
    best: "Analytics products that answer in plain words.",
    tip: "Paste up to eight rows as \u201Cname, number\u201D. The highest bar is highlighted by itself; adapt the sentence to match."
  }, function (k, c, w, h) {
    var m = 44, rows = k.data().slice(0, 8), hi = 0;
    rows.forEach(function (r, i) { if (r.value > rows[hi].value) { hi = i; } });
    k.g("Question bar", { rise: [0.03, 0.17, 16] }, function () { k.box(m, m, w - m * 2, 82, { f: "raised", s: "primary", sw: 2.5, r: 20 }); k.icon("spark", m + 42, m + 41, 30, { c: "primary" }); });
    k.g("Question", null, function () { k.text(c.questionText, m + 78, m + 41, 25, { mw: w - m * 2 - 120, fx: { do: "type", at: [0.1, 0.32] }, n: "Text" }); });
    k.g("Chart panel", { rise: [0.36, 0.5, 26] }, function () { k.box(m, 154, w - m * 2, 376, { f: "raised", s: "line", sw: 1.5, r: 20 }); });
    k.g("Chart", { fade: [0.4, 0.46] }, function () { var ch = 236, y = 226, max = Math.max.apply(null, rows.map(function (r) { return r.value; }).concat(1)), bw = (w - m * 2 - 72) / Math.max(1, rows.length); k.barChart(m + 36, y, w - m * 2 - 72, ch, rows.map(function (r) { return r.value; }), { hi: hi, at: 0.44, len: 0.24, step: 0.02, labels: rows.map(function (r) { return r.label; }), lsz: 18, ly: 30 }); rows.forEach(function (r, i) { k.text(P.comma(r.value), m + 36 + bw * i + bw / 2, y + ch - ch * Math.max(0, r.value) / max - 22, 20, { w: 700, al: "c", c: i === hi ? "text" : "muted", an: { fade: [0.62 + i * 0.02, 0.7 + i * 0.02] }, n: "Value" }); }); });
    k.g("Answer", { rise: [0.74, 0.9, 20] }, function () { k.dot(m + 26, h - 92, 24, { f: "primary/20" }); k.icon("spark", m + 26, h - 92, 27, { c: "primary" }); k.para(c.answerText, m + 68, h - 92, w - m * 2 - 80, 25, { w: 600, max: 2, n: "Text" }); });
  });

  /* ---------- Code ---------- */

  A({
    id: "code-pr-merge", name: "Review and Merge", cat: "code-devops", tags: ["merge", "review", "branch", "checks", "developer"], move: "rise", ease: "out", style: "Code", pop: true, dur: 3,
    desc: "Checks turn green one after another, a teammate approves, the merge button is pressed and the change is in.",
    controls: [["changeTitle", "Change", "Faster search on large accounts"], ["checksList", "Checks", "Tests, Code style, Security scan"], ["reviewerName", "Reviewer", "Devon"], ["doneText", "Result", "Merged into main"]]
  }, {
    w: 960, h: 680, enter: 0.14,
    best: "Developer tools and release stories.",
    tip: "Up to four checks, separated by commas. They finish one by one before the button becomes active."
  }, function (k, c, w, h) {
    var m = 44, ch = parts(c.checksList, 4, ["Tests"]), n = ch.length, rh = 68, y0 = 178, at = 0.76, by = h - 118;
    k.g("Change", { rise: [0.03, 0.18, 16] }, function () { k.dot(m + 28, 74, 28, { f: "success/18" }); k.icon("branch", m + 28, 74, 32, { c: "success" }); k.text(c.changeTitle, m + 78, 60, 27, { w: 700, mw: w - m * 2 - 90, n: "Title" }); k.text("+128 lines, 9 removed, 4 files", m + 78, 98, 18, { c: "muted", n: "Detail" }); });
    k.g("Checks panel", { fade: [0.08, 0.22] }, function () { k.box(m, y0 - 24, w - m * 2, rh * n + 40, { f: "raised", s: "line", sw: 1.5, r: 18 }); });
    k.list(ch, "Check", { at: 0.1, step: 0.03, len: 0.16, d: 14 }, function (s, i) { var y = y0 + i * rh + rh / 2 - 4, b = 0.28 + i * 0.09; k.dot(m + 46, y, 14, { s: "raised2", sw: 4 }); tick(k, m + 46, y, 16, b); k.text(s, m + 82, y, 21, { w: 600, mw: 460, n: "Name" }); k.text(["42 s", "8 s", "1 min", "15 s"][i], w - m - 30, y, 18, { c: "muted", al: "r", an: { fade: [b, b + 0.06] }, n: "Time" }); });
    ch.forEach(function (s, i) { spinner(k, "Running " + (i + 1), m + 46, y0 + i * rh + rh / 2 - 4, 14, 0.16, 0.29 + i * 0.09, "warning"); });
    k.g("Approval", { rise: [0.3 + n * 0.09, 0.42 + n * 0.09, 18] }, function () { var y = y0 + n * rh + 56; k.avatar(m + 34, y, 24, 1); k.text(c.reviewerName + " approved this change", m + 76, y, 21, { w: 600, mw: 560, n: "Text" }); k.pill("Approved", w - m, y, 17, { al: "r", f: "success/18", c: "success", icon: "check" }); });
    k.g("Button waiting", { fade: [0.12, 0.26], out: [0.62, 0.66] }, function () { k.box(m, by, w - m * 2, 74, { f: "raised2", r: 16 }); k.text("Waiting for checks", w / 2, by + 37, 22, { w: 600, al: "c", c: "muted", n: "Text" }); });
    k.g("Merge button", { fade: [0.62, 0.66], press: at, out: [at + 0.07, at + 0.11] }, function () { k.button("Merge", m, by, w - m * 2, 74, { f: "success", c: "white", sz: 23, r: 16 }); });
    k.layer("Merged");
    k.g("Merged", { pop: [at + 0.09, at + 0.21, 80] }, function () { k.box(m, by, w - m * 2, 74, { f: "violet", r: 16 }); k.text(c.doneText, w / 2 + 18, by + 37, 23, { w: 700, al: "c", c: "white", mw: 560, n: "Text" }); k.icon("branch", w / 2 - Math.min(560, k.width(c.doneText, 23, { w: 700 })) / 2 - 14, by + 37, 30, { c: "white" }); });
    k.cursor([[0.44, w * 0.8, h + 40], [at - 0.02, w / 2 + 60, by + 48], [at + 0.06, w / 2 + 60, by + 48], [0.99, w + 40, h - 220]], { click: at, style: "pointer" });
  });

  A({
    id: "code-status-page", name: "Status Page", cat: "code-devops", tags: ["status", "uptime", "services", "online", "reliability"], move: "rise", ease: "out", style: "Code", dur: 2.8,
    desc: "A green banner says everything works; below it each service shows its last weeks as small bars.",
    controls: [["bannerText", "Banner", "All systems working"], ["servicesList", "Services", "Website, App, Payments, Messages"], ["uptimeText", "Uptime", "99.98%"]]
  }, {
    w: 1000, h: 680, enter: 0.14,
    best: "Reliability claims and trust sections.",
    tip: "Up to four services, separated by commas. One yellow bar in the second row keeps it believable; recolor it if you like."
  }, function (k, c, w, h) {
    var m = 44, s = parts(c.servicesList, 4, ["Website"]), n = s.length, y0 = 176, rh = (h - y0 - 24) / n, N = 44, bw = (w - m * 2) / N;
    k.g("Banner", { rise: [0.03, 0.18, 18] }, function () { k.box(m, m, w - m * 2, 96, { f: "success/18", s: "success/60", sw: 2, r: 20 }); k.text(c.bannerText, m + 96, m + 48, 27, { w: 700, mw: 480, n: "Text" }); k.text(c.uptimeText, w - m - 34, m + 48, 27, { w: 700, al: "r", mw: 220, fx: { do: "count", at: [0.14, 0.56], from: 90 }, n: "Uptime" }); tick(k, m + 50, m + 48, 24, 0.12); });
    s.forEach(function (t, i) {
      var y = y0 + i * rh, a = 0.16 + i * 0.09;
      k.g("Service " + (i + 1), { rise: [a, a + 0.16, 18] }, function () { k.text(t, m, y + 22, 21, { w: 600, mw: 420, n: "Name" }); k.dot(w - m - Math.max(0, k.width("Online", 18)) - 18, y + 22, 6, { f: "success" }); k.text("Online", w - m, y + 22, 18, { c: "muted", al: "r", n: "State" }); });
      k.g("Bars " + (i + 1), null, function () { var j; for (j = 0; j < 4; j++) { k.box(m + j * bw * 11, y + 46, bw * 0.62, 42, { f: "success", r: 4, rp: [[11, bw, 0]], an: { growY: [a + 0.06 + j * 0.05, a + 0.24 + j * 0.05] } }); } if (i === 1) { k.box(m + bw * 27, y + 46, bw * 0.62, 42, { f: "warning", r: 4, an: { growY: [a + 0.16, a + 0.34] } }); } });
    });
  });

  A({
    id: "code-deploy-log", name: "Deploy Log", cat: "code-devops", tags: ["deploy", "log", "terminal", "build", "release"], move: "rise", ease: "out", style: "Code", dur: 3,
    desc: "Lines of a build run through a terminal window; the bar fills and the new address is online.",
    controls: [["projectName", "Project", "acme-web"], ["addressText", "Address", "acme.example"], ["secondsText", "Build Time", "38 seconds"]]
  }, {
    w: 1080, h: 640, enter: 0.14,
    best: "Hosting, platforms and launch-day moments.",
    tip: "The log is one block of text per color. Edit any line in the precomp and the colors stay lined up."
  }, function (k, c, w, h) {
    var m = 40, u = 0.72;
    k.g("Window bar", { fade: [0.02, 0.12] }, function () { k.chrome(0, 0, w, 56, { title: c.projectName, rr: k.cr }); });
    k.g("Log", null, function () { k.code(["^d$ ^tship ^n" + c.projectName, "^dGetting the newest version", "^g\u2713 ^t214 packages installed", "^g\u2713 ^tChecked 86 files", "^g\u2713 ^tBuilt in ^n" + c.secondsText, "^g\u2713 ^tCopied to 12 regions"], m, 108, 23, { mw: w - m * 2, lh: 1.9, fx: { do: "in", by: "l", at: [0.1, 0.66], dy: 8 } }); });
    k.g("Bar", { fade: [0.1, 0.2] }, function () { k.progress(m, 396, w - m * 2, 14, 100, { f: "primary", at: 0.14, len: u - 0.14 }); k.box(m, 396, w - m * 2, 14, { f: "success", r: "pill", an: { fade: [u, u + 0.05] } }); });
    k.g("Online", { rise: [u + 0.02, u + 0.18, 28] }, function () { k.box(m, 440, w - m * 2, 152, { f: "success/14", s: "success/55", sw: 2, r: 20 }); k.dot(m + 78, 516, 36, { f: "success" }); k.icon("rocket", m + 78, 516, 40, { c: "white" }); k.text("Your site is online", m + 142, 494, 28, { w: 700, n: "Text" }); k.icon("lock", m + 152, 540, 20, { c: "muted" }); k.text(c.addressText, m + 174, 540, 21, { f: "mono", c: "muted", mw: 420, n: "Address" }); k.pill("Live", w - m - 34, 516, 19, { al: "r", f: "success", c: "white", dot: "white" }); });
  });

  A({
    id: "code-api-request", name: "Request and Response", cat: "code-devops", tags: ["api", "request", "response", "json", "developer"], move: "rise", ease: "out", style: "Code", pop: true, dur: 3,
    desc: "A request on the left is sent, a dot travels to the right and the answer appears with its time.",
    controls: [["methodText", "Method", "POST"], ["pathText", "Path", "/v1/payments"], ["statusText", "Status", "200 OK"], ["timeText", "Time", "84 ms"]]
  }, {
    w: 1240, h: 580, enter: 0.14,
    best: "API products: how little it takes.",
    tip: "Edit the code lines in the precomp. They are plain text in a monospaced font."
  }, function (k, c, w, h) {
    var m = 40, pw = (w - m * 2 - 110) / 2, x2 = m + pw + 110, y = 128, ph = h - y - m, at = 0.42;
    k.g("Address bar", { rise: [0.03, 0.17, 16] }, function () { k.box(m, 34, w - m * 2, 68, { f: "raised", s: "line", sw: 1.5, r: 16 }); var x = m + 18 + k.pill(c.methodText, m + 14, 68, 18, { f: "primary", c: "on", r: 9, h: 42 }); k.text(c.pathText, x + 14, 68, 22, { f: "mono", mw: 600, n: "Path" }); });
    k.g("Send button", { rise: [0.05, 0.19, 16], press: at - 0.06 }, function () { k.button("Send", w - m - 126, 44, 112, 48, { f: "primary", c: "on", sz: 19, r: 11 }); });
    [["Request", m, 0.08], ["Response", x2, 0.14]].forEach(function (p) { k.g(p[0] + " panel", { rise: [p[2], p[2] + 0.16, 20] }, function () { k.box(p[1], y, pw, ph, { f: "raised", s: "line", sw: 1.5, r: 18 }); k.text(p[0], p[1] + 28, y + 36, 19, { c: "muted", w: 600, n: "Label" }); }); });
    k.g("Request code", null, function () { k.code(["^t{", "  ^k\"amount\"^t: ^n4900^t,", "  ^k\"currency\"^t: ^s\"usd\"^t,", "  ^k\"customer\"^t: ^s\"maya\"", "^t}"], m + 28, y + 92, 22, { mw: pw - 50, lh: 1.85, fx: { do: "in", by: "l", at: [0.16, 0.36], dy: 8 } }); });
    k.g("Path", { fade: [0.1, 0.22] }, function () { k.line(m + pw + 12, y + ph / 2, x2 - 12, y + ph / 2, { s: "line", sw: 4, dash: [2, 11] }); });
    k.g("Moving dot", { op: [[at - 0.04, 0, E.EVEN], [at - 0.03, 100, E.EVEN], [at + 0.13, 100, E.EVEN], [at + 0.15, 0]], move: [[at - 0.04, 0, 0, E.INOUT], [at + 0.14, 86, 0]] }, function () { k.dot(m + pw + 12, y + ph / 2, 12, { f: "primary" }); });
    k.g("Status", { pop: [at + 0.16, at + 0.27, 50] }, function () { var tw = k.pill(c.statusText, x2 + pw - 24, y + 36, 17, { al: "r", f: "success/18", c: "success", dot: "success" }); k.text(c.timeText, x2 + pw - 40 - tw, y + 36, 18, { c: "muted", al: "r", mw: 110, n: "Time" }); });
    k.g("Response code", null, function () { k.code(["^t{", "  ^k\"id\"^t: ^s\"pay_7Q2x\"^t,", "  ^k\"status\"^t: ^s\"paid\"^t,", "  ^k\"receipt\"^t: ^ptrue", "^t}"], x2 + 28, y + 92, 22, { mw: pw - 50, lh: 1.85, fx: { do: "in", by: "l", at: [at + 0.18, at + 0.42], dy: 8 } }); });
    k.cursor([[0.16, w - 200, h + 40], [at - 0.08, w - m - 60, 76], [at + 0.04, w - m - 60, 76], [at + 0.24, w + 40, 200]], { click: at - 0.06, style: "pointer" });
  });

  A({
    id: "code-schema-tables", name: "Database Tables", cat: "code-devops", tags: ["database", "tables", "schema", "relations", "sql"], move: "pop", ease: "out", style: "Code", dur: 2.8,
    desc: "Three tables appear with their columns, then lines connect the fields that belong together.",
    controls: [["tableOne", "Table 1", "customers"], ["tableTwo", "Table 2", "orders"], ["tableThree", "Table 3", "products"]]
  }, {
    w: 1280, h: 620, card: null, enter: 0.05,
    best: "Backends, databases and \u201Chow it fits together\u201D.",
    tip: "Columns and types are normal text layers. Lines are shape paths; move a table and drag their ends along."
  }, function (k, c, w, h) {
    var tw = 340, tb = [[c.tableOne, 10, 60, [["id", "key"], ["name", "text"], ["email", "text"], ["created", "date"]], "primary"], [c.tableTwo, w / 2 - tw / 2, 190, [["id", "key"], ["customer_id", "link"], ["product_id", "link"], ["total", "number"]], "secondary"], [c.tableThree, w - tw - 10, 60, [["id", "key"], ["title", "text"], ["price", "number"], ["stock", "number"]], "s3"]], rh = 58;
    k.layer("Links");
    k.g("Links", null, function () { var a = [10 + tw, 60 + 74 + rh / 2], b = [w / 2 - tw / 2, 190 + 74 + rh * 1.5], d = [w - tw - 10, 60 + 74 + rh / 2], e = [w / 2 + tw / 2, 190 + 74 + rh * 2.5]; k.poly([[a[0], a[1], 0, 0, 70, 0], [b[0], b[1], -70, 0, 0, 0]], { s: "primary", sw: 4.5, an: { draw: [0.5, 0.72, E.INOUT] } }); k.poly([[d[0], d[1], 0, 0, -70, 0], [e[0], e[1], 70, 0, 0, 0]], { s: "s3", sw: 4.5, an: { draw: [0.6, 0.82, E.INOUT] } }); });
    tb.forEach(function (t, i) {
      var a = 0.02 + i * 0.09, x = t[1], y = t[2], th = 74 + rh * 4 + 10;
      k.layer("Table " + (i + 1), { shadow: 1 });
      k.g("Table " + (i + 1), { pop: [a, a + 0.2, 80] }, function () {
        k.box(x, y, tw, th, { f: "solid", s: "line", sw: 2, rr: k.pal.brutalist ? 0 : 20 }); k._corners(x, y, tw, 66, k.pal.brutalist ? [0, 0, 0, 0] : [20, 20, 0, 0], { f: t[4] + "/28" }); k.icon("db", x + 36, y + 33, 28, { c: t[4] }); k.text(t[0], x + 66, y + 33, 22, { w: 700, mw: tw - 90, n: "Name" });
        t[3].forEach(function (f, j) { var yy = y + 74 + rh * j + rh / 2; if (j) { k.line(x + 24, yy - rh / 2, x + tw - 24, yy - rh / 2, { cap: 1, sw: 1.5 }); } if (f[1] === "key" || f[1] === "link") { k.icon(f[1], x + 38, yy, 19, { c: f[1] === "key" ? "warning" : "primary" }); } else { k.dot(x + 38, yy, 4.5, { f: "muted" }); } });
        k.text(t[3].map(function (f) { return f[0]; }), x + 64, y + 74 + rh / 2, 19, { f: "mono", lh: rh / 19, mw: 190, n: "Columns" }); k.text(t[3].map(function (f) { return f[1]; }), x + tw - 26, y + 74 + rh / 2, 17, { c: "muted", al: "r", lh: rh / 17, n: "Types" });
      });
    });
  });

  A({
    id: "code-feature-flag", name: "Feature Rollout", cat: "code-devops", tags: ["feature flag", "rollout", "toggle", "release", "percent"], move: "pop", ease: "out", style: "Code", dur: 2.8,
    desc: "A switch goes on, a slider moves up and the little people below get the new feature share by share.",
    controls: [["flagName", "Feature", "New checkout"], ["rolloutPct", "Rollout", 60, 0, 100, 5, "%"]]
  }, {
    w: 960, h: 600, enter: 0.16,
    best: "Safe releases: a little first, then everyone.",
    tip: "Rollout sets the slider, the number and how many of the forty dots light up."
  }, function (k, c, w, h) {
    var m = 48, p = lim(num(c.rolloutPct, 60), 0, 100), bw = w - m * 2, a = 0.36, b = 0.78, on = Math.round(40 * p / 100), st = bw / 20;
    k.g("Header", { rise: [0.03, 0.18, 16] }, function () { k.box(m, 44, 68, 68, { f: "primary/18", r: 18 }); k.icon("flag", m + 34, 78, 35, { c: "primary" }); k.text(c.flagName, m + 92, 64, 28, { w: 700, mw: 520, n: "Name" }); k.text("Shown to some of your users", m + 92, 100, 18, { c: "muted", n: "Line" }); });
    k.g("Switch", { rise: [0.06, 0.21, 16] }, function () { k.toggle(w - m - 88, 53, 88, 50, 0.26); });
    k.g("Slider", { fade: [0.1, 0.24] }, function () { k.box(m, 226, bw, 16, { f: "raised2", r: "pill" }); if (p > 0) { k.box(m, 226, Math.max(16, bw * p / 100), 16, { f: "primary", r: "pill", an: { growX: [a, b, "l"] } }); } });
    k.g("Handle", { fade: [0.1, 0.24], move: [[a, -bw * p / 100, 0, E.OUT], [b, 0, 0]] }, function () { k.dot(m + bw * p / 100, 234, 20, { f: "white", s: "primary", sw: 5 }); });
    k.g("Percent", { rise: [0.12, 0.27, 14] }, function () { k.text("Rollout", m, 178, 20, { c: "muted", n: "Label" }); k.text(Math.round(p) + "%", w - m, 178, 32, { w: 700, al: "r", fx: { do: "count", at: [a, b] }, n: "Number" }); });
    k.g("People off", { fade: [0.16, 0.32] }, function () { k.dot(m + st / 2, 330, 14, { f: "raised2", rp: [[20, st, 0], [2, 0, 58]] }); });
    k.g("People on", null, function () { var i; for (i = 0; i < on; i++) { (function (i) { var t = a + (b - a) * 0.86 * i / Math.max(1, on); k.dot(m + st / 2 + (i % 20) * st, 330 + Math.floor(i / 20) * 58, 15, { f: "success", an: { pop: [t, t + 0.08, 30] } }); })(i); } });
    k.g("People note", { fade: [0.7, 0.84] }, function () { k.icon("users", m + 14, h - 116, 27, { c: "muted" }); k.text(on + " of 40 test groups see it", m + 42, h - 116, 21, { c: "muted", n: "Text" }); k.pill("No errors", w - m, h - 116, 18, { al: "r", f: "success/18", c: "success", icon: "check" }); });
    k.g("Bottom line", { fade: [0.1, 0.24] }, function () { k.line(m, h - 70, w - m, h - 70, { cap: 1, sw: 1.5 }); k.text("Turn it off again at any time", m, h - 38, 17.5, { c: "faint", n: "Text" }); });
  });

  A({
    id: "code-test-runner", name: "Tests Turn Green", cat: "code-devops", tags: ["tests", "quality", "passed", "terminal", "green"], move: "rise", ease: "out", style: "Code", dur: 2.6,
    desc: "Test groups run one after another and turn green while the counter climbs to the full number.",
    controls: [["suitesList", "Test Groups", "Login, Search, Checkout, Reports, Email"], ["totalText", "Total", "275 passed"]]
  }, {
    w: 860, h: 660, enter: 0.14,
    best: "Quality and stability messages for technical viewers.",
    tip: "Up to six groups, separated by commas. Total is counted up from zero, so begin it with the number."
  }, function (k, c, w, h) {
    var m = 44, s = parts(c.suitesList, 6, ["Login"]), n = s.length, y0 = 136, rh = Math.min(78, (h - y0 - 144) / n), d = 0.56 / n, cnt = [48, 61, 72, 39, 55, 44];
    heading(k, "Test run", m, 68, 400);
    k.g("Watch", { fade: [0.06, 0.18] }, function () { k.pill("Running", w - m, 68, 17, { al: "r", f: "warning/20", dot: "warning", an: { out: [0.76, 0.8] } }); });
    k.list(s, "Group", { at: 0.06, step: 0.025, len: 0.16, d: 14 }, function (t, i) { var y = y0 + i * rh + rh / 2, b = 0.18 + (i + 1) * d; k.box(m, y - rh / 2 + 5, w - m * 2, rh - 10, { f: "raised", r: 13 }); k.box(m, y - rh / 2 + 5, w - m * 2, rh - 10, { f: "success/12", r: 13, an: { growX: [b - d * 0.8, b, "l"] } }); k.dot(m + 36, y, 13, { s: "muted/60", sw: 3 }); tick(k, m + 36, y, 15, b - 0.01); k.text(t, m + 70, y, 20.5, { w: 600, mw: 420, n: "Name" }); k.text(cnt[i] + " tests", w - m - 24, y, 18, { c: "muted", al: "r", n: "Count" }); });
    k.g("Total", { rise: [0.1, 0.26, 16] }, function () { k.text(c.totalText, m, h - 74, 42, { w: 800, mw: w - m * 2 - 230, fx: { do: "count", at: [0.18, 0.76], ease: "even" }, n: "Text" }); });
    k.g("All green", { pop: [0.8, 0.94, 50] }, function () { k.pill("All green", w - m, h - 74, 23, { al: "r", f: "success", c: "white", icon: "check" }); });
  });

  A({
    id: "code-architecture", name: "System Diagram", cat: "code-devops", tags: ["architecture", "diagram", "system", "servers", "flow"], move: "pop", ease: "out", style: "Code", dur: 3, loop: true,
    desc: "Boxes for app, server, database and more appear, lines connect them and small signals keep running along.",
    controls: [["nodesList", "Boxes", "App, Gateway, Server, Database, Storage, Email"]]
  }, {
    w: 1320, h: 620, card: null, enter: 0.05,
    best: "Explaining how a product works under the hood.",
    tip: "Six names, separated by commas: start, middle, then the four parts behind it. The signals never stop."
  }, function (k, c, w, h) {
    var s = parts(c.nodesList, 6, ["App", "Gateway", "Server", "Database", "Storage", "Email"]), bw = 236, bh = 118, cy = h / 2, P0 = [[bw / 2 + 10, cy], [430, cy], [800, 130], [w - bw / 2 - 10, 130], [800, h - 130], [w - bw / 2 - 10, h - 130]], ic = ["phone", "globe", "server", "db", "folder", "mail"], tn = ["primary", "secondary", "s3", "s4", "s5", "primary"], L = [[0, 1], [1, 2], [2, 3], [1, 4], [4, 5]];
    k.layer("Lines");
    L.forEach(function (q, i) {
      var a = P0[q[0]], b = P0[q[1]], x1 = a[0] + bw / 2, x2 = b[0] - bw / 2, d = (x2 - x1) * 0.5, v = [[x1, a[1], 0, 0, d, 0], [x2, b[1], -d, 0, 0, 0]], t = 0.18 + i * 0.09;
      k.g("Line " + (i + 1), null, function () { k.poly(v, { s: "muted/50", sw: 4, an: { draw: [t, t + 0.18, E.INOUT] } }); });
      k.g("Signal " + (i + 1), { fade: [t + 0.18, t + 0.24] }, function () { k.poly(v, { s: "primary", sw: 6, an: { run: [1.3, 22, i * 0.2] } }); });
    });
    P0.forEach(function (p, i) {
      var a = [0, 0.1, 0.2, 0.32, 0.26, 0.4][i];
      k.layer("Box " + (i + 1), { shadow: 1 });
      k.g("Box " + (i + 1), { pop: [a, a + 0.18, 60] }, function () { k.box(p[0] - bw / 2, p[1] - bh / 2, bw, bh, { f: "solid", s: tn[i] + "/70", sw: 3, r: 22 }); k.box(p[0] - bw / 2 + 20, p[1] - 30, 60, 60, { f: tn[i] + "/22", r: 16 }); k.icon(ic[i], p[0] - bw / 2 + 50, p[1], 32, { c: tn[i] }); k.text(s[i], p[0] - bw / 2 + 98, p[1], 23, { w: 700, mw: bw - 112, n: "Name" }); });
    });
  });

  /* ---------- Teamwork ---------- */

  A({
    id: "collab-roadmap", name: "Product Roadmap", cat: "social-collab", tags: ["roadmap", "plan", "quarters", "milestones", "strategy"], move: "rise", ease: "out", style: "Team", pop: true, dur: 3,
    desc: "Now, Next and Later: cards drop into three columns while the first ones already fill with progress.",
    controls: [["boardTitle", "Title", "Roadmap"], ["columnsList", "Columns", "Now, Next, Later"], ["nowItems", "First Column", "New editor, Faster search"], ["nextItems", "Second Column", "Mobile app, Team folders"], ["laterItems", "Third Column", "Voice notes, Public pages"]]
  }, {
    w: 1160, h: 600, enter: 0.14,
    best: "Investor updates, changelogs and community news.",
    tip: "Up to three entries per column, separated by commas."
  }, function (k, c, w, h) {
    var m = 40, gap = 20, cw = (w - m * 2 - gap * 2) / 3, cols = parts(c.columnsList, 3, ["Now", "Next", "Later"]), tn = ["primary", "secondary", "s3"], n = 0;
    heading(k, c.boardTitle, m, 62, 640);
    cols.forEach(function (t, i) {
      var x = m + i * (cw + gap), it = parts([c.nowItems, c.nextItems, c.laterItems][i], 3, []);
      k.g("Column " + (i + 1), { rise: [0.06 + i * 0.05, 0.22 + i * 0.05, 24] }, function () { k.box(x, 108, cw, h - 108 - m, { f: "raised", r: 20 }); k.dot(x + 32, 146, 7.5, { f: tn[i] }); k.text(t, x + 52, 146, 21, { w: 700, mw: cw - 120, n: "Name" }); k.text(String(it.length), x + cw - 28, 146, 18, { c: "muted", al: "r", n: "Count" }); });
      it.forEach(function (s, j) { var a = 0.26 + n * 0.06, y = 184 + j * 132; n++; k.g("Card " + n, { drop: [a, a + 0.18, 50] }, function () { k.box(x + 16, y, cw - 32, 116, { f: "solid", r: 15 }); k.box(x + 16, y, cw - 32, 116, { f: "raised2", s: "line", sw: 1.5, r: 15 }); k.text(s, x + 38, y + 36, 20, { w: 600, mw: cw - 80, n: "Text" }); if (i === 0) { k.progress(x + 38, y + 74, cw - 140, 10, [72, 38, 15][j], { at: 0.68, len: 0.26 }); k.avatar(x + cw - 54, y + 78, 17, j); } else { k.bars(x + 38, y + 72, [cw * 0.4], 12, 0, {}); k.avatar(x + cw - 54, y + 78, 17, j + i); } }); });
    });
  });

  A({
    id: "collab-task-list", name: "Shared Task List", cat: "social-collab", tags: ["tasks", "todo", "team", "checklist", "assign"], move: "rise", ease: "out", style: "Team", dur: 2.8,
    desc: "A team list with faces and dates; the first tasks are ticked off one after another.",
    controls: [["listTitle", "Title", "This week"], ["tasksList", "Tasks", "Send the offer to Northwind, Record the demo, Plan the team day, Update the price page"], ["doneCount", "Tasks Done", 2, 0, 5, 1]]
  }, {
    w: 900, h: 620, enter: 0.14,
    best: "To-do apps, project tools and everyday teamwork.",
    tip: "Up to five tasks, separated by commas. Tasks Done ticks them from the top."
  }, function (k, c, w, h) {
    var m = 44, s = parts(c.tasksList, 5, []), n = Math.max(1, s.length), dn = Math.round(lim(num(c.doneCount, 2), 0, n)), y0 = 126, rh = Math.min(108, (h - y0 - 36) / n), day = ["Today", "Today", "Tomorrow", "Friday", "Friday"], tn = ["danger", "danger", "warning", "muted", "muted"];
    heading(k, c.listTitle, m, 68, 500);
    k.g("Faces", { rise: [0.05, 0.2, 14] }, function () { [0, 1, 2].forEach(function (i) { k.avatar(w - m - 22 - i * 34, 68, 22, i, { ring: "solid", rw: 3 }); }); });
    k.list(s, "Task", { at: 0.08, step: 0.04, len: 0.18, d: 20 }, function (t, i) {
      var y = y0 + i * rh, cy = y + rh / 2 - 6, a = 0.42 + i * 0.44 / Math.max(1, dn), tw = Math.min(w - m * 2 - 300, k.width(t, 21, { w: 600 }));
      k.box(m, y, w - m * 2, rh - 14, { f: "raised", s: "line", sw: 1.5, r: 16 }); k.dot(m + 38, cy, 15, { s: "muted/70", sw: 3 });
      if (i < dn) { tick(k, m + 38, cy, 17, a); k.line(m + 74, cy + 1, m + 80 + tw, cy + 1, { s: "muted", sw: 2.5, an: { draw: [a + 0.03, a + 0.14] } }); }
      k.text(t, m + 76, cy, 21, { w: 600, mw: w - m * 2 - 300, n: "Text" }); k.text(day[i], w - m - 84, cy, 17.5, { c: tn[i] === "muted" ? "muted" : "text", al: "r", n: "Date" }); k.dot(w - m - 96 - k.width(day[i], 17.5), cy, 5, { f: tn[i] }); k.avatar(w - m - 42, cy, 20, i);
    });
  });

  A({
    id: "collab-poll-vote", name: "Team Poll", cat: "social-collab", tags: ["poll", "vote", "decision", "team", "options"], move: "pop", ease: "out", style: "Team", pop: true, dur: 2.8,
    desc: "A question with options; votes come in as small faces, the bars grow and one option wins.",
    controls: [["questionText", "Question", "Where should the team day be?"], ["optionsList", "Options", "By the lake, In the city, In the mountains"], ["votesList", "Votes", "3, 1, 6"]]
  }, {
    w: 880, h: 600, enter: 0.16,
    best: "Community features and quick decisions.",
    tip: "Votes belongs to Options in the same order. The highest number wins and turns green."
  }, function (k, c, w, h) {
    var m = 46, o = parts(c.optionsList, 4, ["Yes", "No"]), v = String(c.votesList || "").split(",").map(function (x) { return Math.max(0, parseInt(x, 10) || 0); }), n = o.length, y0 = 144, rh = Math.min(128, (h - y0 - 70) / n), tot = 0, best = 0, face = 0;
    o.forEach(function (t, i) { v[i] = v[i] || 0; tot += v[i]; if (v[i] > v[best]) { best = i; } });
    k.g("Question", { rise: [0.03, 0.18, 16] }, function () { k.title(c.questionText, m, 74, w - m * 2, 32, { w: 700 }); });
    k.list(o, "Option", { at: 0.1, step: 0.05, len: 0.18, d: 18 }, function (t, i) {
      var y = y0 + i * rh, bh = rh - 18, pct = tot ? Math.round(100 * v[i] / tot) : 0, bw = (w - m * 2) * pct / 100, j, f = Math.min(6, v[i]);
      k.box(m, y, w - m * 2, bh, { f: "raised", s: i === best ? "success/60" : "line", sw: 2, r: 18 }); if (bw > 4) { k.box(m, y, bw, bh, { f: (i === best ? "success" : "primary") + "/28", r: 18, an: { growX: [0.34, 0.74, "l"] } }); }
      k.text(t, m + 30, y + bh / 2, 22, { w: 600, mw: 340, n: "Option" }); k.text(pct + "%", w - m - 28, y + bh / 2, 25, { w: 700, al: "r", fx: { do: "count", at: [0.34, 0.74] }, n: "Percent" });
      for (j = 0; j < f; j++) { k.avatar(w - m - 126 - (f - 1 - j) * 27, y + bh / 2, 18, face++, { ring: "solid", rw: 3, an: { pop: [0.34 + j * 0.06, 0.46 + j * 0.06, 20] } }); }
    });
    k.g("Total", { fade: [0.76, 0.88] }, function () { k.text(tot + " votes", m, h - 40, 19, { c: "muted", n: "Text" }); k.pill("Decided", w - m, h - 42, 18, { al: "r", f: "success/18", c: "success", icon: "check" }); });
  });

  A({
    id: "collab-standup-cards", name: "Daily Check-in", cat: "social-collab", tags: ["standup", "daily", "check-in", "update", "remote"], move: "rise", ease: "out", style: "Team", dur: 2.8,
    desc: "Three people share what they are doing today; their cards arrive one by one with a mood symbol.",
    controls: [["headline", "Title", "Good morning, team"], ["namesList", "People", "Maya, Devon, Priya"], ["updatesList", "Updates", "Finishing the new home page, Calling five customers, Editing the launch video"]]
  }, {
    w: 1240, h: 540, card: null, enter: 0.05,
    best: "Remote teams and \u201Cno more status meetings\u201D.",
    tip: "Updates belongs to People in the same order. Around five words per update read best."
  }, function (k, c, w, h) {
    var p = parts(c.namesList, 3, ["Maya"]), u = parts(c.updatesList, 3, []), n = p.length, cw = 392, gap = (w - cw * 3) / 2, x0 = w / 2 - (n * cw + (n - 1) * gap) / 2;
    k.g("Title", { rise: [0, 0.2, 30] }, function () { k.title(c.headline, w / 2, 56, w - 60, 60, { al: "c", max: 1 }); });
    p.forEach(function (s, i) { var x = x0 + i * (cw + gap), a = 0.16 + i * 0.14; k.layer("Card " + (i + 1), { shadow: 1 }); k.g("Card " + (i + 1), { rise: [a, a + 0.24, 70], rot: [[a, i % 2 ? 4 : -4, E.OUT], [a + 0.24, 0]] }, function () { k.box(x, 144, cw, 372, { f: "solid", s: "line", sw: 2, r: 26 }); k.avatar(x + 66, 218, 38, i); k.text(s, x + 122, 206, 26, { w: 700, mw: 170, n: "Name" }); k.text("Today", x + 122, 238, 18, { c: "muted", n: "Day" }); k.icon(["smile", "bolt", "star"][i], x + cw - 50, 218, 34, { c: "warning" }); k.line(x + 32, 284, x + cw - 32, 284, { cap: 1, sw: 2 }); if (u[i]) { k.para(u[i], x + 34, 336, cw - 68, 27, { w: 600, max: 3, lh: 1.36, n: "Update" }); } k.pill("On track", x + 34, 474, 17, { f: "success/18", c: "success", dot: "success" }); }); });
  });

  A({
    id: "collab-whiteboard", name: "Whiteboard with Notes", cat: "social-collab", tags: ["whiteboard", "sticky notes", "brainstorm", "ideas", "workshop"], move: "fade", ease: "out", style: "Team", pop: true, dur: 3,
    desc: "Sticky notes land on a dotted board, two cursors with names move around and a circle marks the best idea.",
    controls: [["ideasList", "Notes", "Shorter sign-up, Weekly tips, Dark mode, Invite a friend, Better search"], ["pickNumber", "Best Idea", 4, 1, 5, 1], ["nameOne", "Cursor 1", "Maya"], ["nameTwo", "Cursor 2", "Kenji"]]
  }, {
    w: 1240, h: 700, enter: 0.1,
    best: "Workshops, idea tools and creative teamwork.",
    tip: "Up to five notes, separated by commas. Best Idea chooses the circled one."
  }, function (k, c, w, h) {
    var s = parts(c.ideasList, 5, ["Idea"]), at = [[70, 70, -4], [340, 150, 3], [640, 56, -2], [500, 390, 4], [900, 260, -3]], tn = ["warning", "s5", "secondary", "success", "s4"], p = Math.min(s.length, Math.round(lim(num(c.pickNumber, 4), 1, 5))) - 1, q = at[p], S = 228;
    k.g("Dots", { fade: [0, 0.12] }, function () { k.grid(40, 40, 29, 16, 41.4, 41.4, 3.4, { f: "muted/35" }); });
    s.forEach(function (t, i) { var o = at[i], a = 0.08 + i * 0.09; k.layer("Note " + (i + 1), { shadow: 1 }); k.g("Note " + (i + 1), { pop: [a, a + 0.16, 130], rot: [[a, o[2] * 4, E.OUT], [a + 0.16, o[2]]] }, function () { var f = k.fit(t, S - 44, 28, { w: 700, max: 4 }); k.box(o[0], o[1], S, S, { f: tn[i], rr: 6 }); k.text(f.lines, o[0] + 24, o[1] + 50, f.size, { w: 700, c: "black", lh: 1.28, mw: S - 40, n: "Text" }); k.box(o[0] + 24, o[1] + S - 38, 74, 9, { f: "black/25", rr: 4 }); }); });
    k.layer("Circle");
    k.g("Circle", null, function () { var cx = q[0] + S / 2, cy = q[1] + S / 2; k.arc(cx, cy, S * 0.76, -4, 101, { s: "danger", sw: 8, an: { draw: [0.7, 0.88, E.INOUT] } }); });
    [[c.nameOne, "primary", [[0.1, 900, 620], [0.34, 420, 560], [0.68, q[0] + 230, q[1] + 20], [0.96, q[0] + 252, q[1] + 236]]], [c.nameTwo, "pink", [[0.16, 200, 600], [0.5, 860, 180], [0.8, 1010, 560], [0.99, 960, 520]]]].forEach(function (r, i) {
      var path = r[2], e = path[path.length - 1], x = e[1], y = e[2], tw = Math.min(200, k.width(r[0], 19, { w: 700 })) + 30;
      k.layer("Cursor " + (i + 1), { shadow: 1 });
      k.g("Cursor " + (i + 1), { fade: [path[0][0] - 0.04, path[0][0]], move: path.map(function (z) { return [z[0], z[1] - x, z[2] - y, E.INOUT]; }) }, function () { k.poly([[x, y], [x, y + 32], [x + 9, y + 24], [x + 23, y + 23]], { f: r[1], s: "white", sw: 2.5, close: 1 }); k.box(x + 20, y + 32, tw, 40, { f: r[1], r: 11 }); k.text(r[0], x + 20 + tw / 2, y + 52, 19, { w: 700, al: "c", c: "white", mw: 200, n: "Name" }); });
    });
  });

  A({
    id: "collab-mention-notify", name: "Someone Mentions You", cat: "social-collab", tags: ["mention", "notification", "comment", "message", "reply"], move: "pop", ease: "out", style: "Team", dur: 2.6,
    desc: "A comment with your name marked in color is written, and a moment later the note about it pops up.",
    controls: [["authorName", "From", "Maya"], ["mentionName", "Mentioned", "Kenji"], ["messageText", "Comment", "can you check the last slide?"], ["noticeText", "Notice", "Maya mentioned you"]]
  }, {
    w: 980, h: 520, card: null, enter: 0.05,
    best: "Showing how fast the right person knows.",
    tip: "Write Comment without the name; the name is added in front of it by itself."
  }, function (k, c, w, h) {
    var nm = "@" + c.mentionName, nw = Math.min(260, k.width(nm, 28, { w: 700 })), f = k.fit(c.messageText, 640 - nw, 28, { max: 1 });
    k.layer("Comment", { shadow: 1 });
    k.g("Comment", { pop: [0, 0.18, 80] }, function () { k.box(10, 200, 860, 240, { f: "solid", s: "line", sw: 2, r: 26 }); k.avatar(76, 266, 36, 0); k.text(c.authorName, 130, 254, 25, { w: 700, mw: 380, n: "From" }); k.text("just now", 130, 286, 18, { c: "muted", n: "Time" }); });
    k.g("Name mark", { fade: [0.24, 0.32] }, function () { k.box(38, 342, nw + 28, 50, { f: "primary/24", r: 12 }); k.text(nm, 52, 367, 28, { w: 700, c: "primary", mw: 260, n: "Name" }); });
    k.g("Comment text", null, function () { k.text(f.lines, 52 + nw + 28, 367, f.size, { mw: 780 - nw, fx: { do: "type", at: [0.3, 0.56] }, n: "Text" }); });
    k.layer("Notice", { shadow: 1 });
    k.g("Notice", { drop: [0.62, 0.8, 90] }, function () { k.box(470, 40, 500, 116, { f: "primary", r: 24 }); k.dot(534, 98, 34, { f: "on/20" }); k.text(c.noticeText, 590, 84, 24, { w: 700, c: "on", mw: 350, n: "Text" }); k.text("Tap to answer", 590, 118, 18, { c: "on/80", n: "Line" }); });
    k.g("Bell", { fade: [0.66, 0.72], rot: [[0.74, 0, E.SINE], [0.78, 18, E.SINE], [0.83, -15, E.SINE], [0.88, 9, E.SINE], [0.94, 0]] }, function () { k.icon("bell", 534, 98, 36, { c: "on", pv: [534, 82] }); }, { pv: [534, 82] });
  });

  A({
    id: "collab-goals", name: "Team Goals", cat: "social-collab", tags: ["goals", "okr", "progress", "quarter", "team"], move: "rise", ease: "out", style: "Team", dur: 2.6,
    desc: "Goals with owner and progress rings that fill up; finished ones turn green.",
    controls: [["pageTitle", "Title", "Goals this quarter"], ["goalsList", "Goals", "Launch in three countries, Answer in under one hour, Hire two designers"], ["percentsList", "Percent", "72, 100, 45"]]
  }, {
    w: 940, h: 600, enter: 0.14,
    best: "Planning tools, all-hands meetings and yearly reviews.",
    tip: "Percent belongs to Goals in the same order. 100 turns the ring green."
  }, function (k, c, w, h) {
    var m = 46, s = parts(c.goalsList, 4, []), n = Math.max(1, s.length), v = String(c.percentsList || "").split(",").map(function (x) { return lim(parseFloat(x) || 0, 0, 100); }), y0 = 128, rh = Math.min(146, (h - y0 - 26) / n);
    heading(k, c.pageTitle, m, 70, w - m * 2);
    k.list(s, "Goal", { at: 0.08, step: 0.07, len: 0.2, d: 22 }, function (t, i, a) { var y = y0 + i * rh, bh = rh - 18, cy = y + bh / 2, p = v[i] || 0, full = p >= 100, R = Math.min(40, bh * 0.36); k.box(m, y, w - m * 2, bh, { f: "raised", s: "line", sw: 1.5, r: 20 }); k.dot(m + 68, cy, R, { s: "raised2", sw: 10 }); if (p > 0) { k.arc(m + 68, cy, R, 0, p, { s: full ? "success" : "primary", sw: 10, an: { draw: [a + 0.1, Math.min(1, a + 0.5)] } }); } k.text(Math.round(p) + "%", m + 68, cy, 17, { w: 700, al: "c", fx: { do: "count", at: [a + 0.1, Math.min(1, a + 0.5)] }, n: "Percent" }); k.text(t, m + 134, cy - 14, 22, { w: 600, mw: w - m * 2 - 270, n: "Goal" }); k.text(full ? "Reached" : "On the way", m + 134, cy + 18, 17.5, { c: full ? "success" : "muted", n: "State" }); k.avatar(w - m - 52, cy, 24, i); });
  });
});
