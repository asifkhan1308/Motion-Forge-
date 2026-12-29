/*
 * Template contents in After Effects: every SaaS Kit template is applied
 * through the real host scripts (CEP and UXP) to the strict simulator in
 * ae-sim.js, and what After Effects would show at several moments is compared
 * with what the panel's preview reads from the same build.
 */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const Sim = require("./ae-sim.js");
const S = require("../core/saas.js");
const P = require("../core/saas-parts.js");
const ST = require("../core/selftest.js");
const selfTestDeps = require("./selftest-deps.js");

const HOST = fs.readFileSync(path.join(__dirname, "../host/hostscript.jsx"), "utf8");
const UXP = fs.readFileSync(path.join(__dirname, "../host/aehost.js"), "utf8");
const FONTS = ["PlusJakartaSans-Medium", "PlusJakartaSans-Bold", "PlusJakartaSans-SemiBold", "PlusJakartaSans-ExtraBold", "PlusJakartaSans-Regular", "JetBrainsMono-Regular", "JetBrainsMono-Medium", "JetBrainsMono-Bold", "DMSans-Regular", "DMSans-Medium", "DMSans-SemiBold", "DMSans-Bold", "DMSans-ExtraBold"];

function open(kind, opts) {
  const sim = Sim.create(Object.assign({ fonts: FONTS }, opts)), ctx = Object.assign({}, sim.globals);
  vm.createContext(ctx);
  if (kind === "uxp") {
    ctx.module = { exports: {} };
    ctx.require = () => { throw new Error("no aftereffects module in tests"); };
    vm.runInContext(UXP, ctx);
  } else { vm.runInContext(HOST, ctx); }
  const raw = (fn, args) => (kind === "uxp"
    ? JSON.parse(JSON.stringify(ctx.module.exports[fn](JSON.parse(JSON.stringify(args || {})))))
    : JSON.parse(ctx[fn](encodeURIComponent(JSON.stringify(args || {})))));
  const call = (fn, args) => {
    const r = raw(fn, args);
    assert.equal(r.ok, true, fn + ": " + r.error);
    assert.equal(sim.project.undo, 0, fn + " closes its undo group");
    return r.data;
  };
  return { kind, sim, raw, call, get main() { return sim.active; } };
}

const settingsOf = (p, patch) => Object.assign(S.defaultSettings(p), patch || {});
function payload(h, id, patch, opts) {
  const p = S.getPreset(id);
  assert.ok(p, id);
  return S.buildApplyPayload(p, settingsOf(p, patch), Object.assign({ mode: "component", startTime: 0, comp: h.main }, opts));
}
const precomps = (h) => h.sim.project.items.filter((i) => i.kind === "comp" && i !== h.main);
const close = (a, b, eps, what) => {
  const x = Array.isArray(a) ? a : [a], y = Array.isArray(b) ? b : [b];
  y.forEach((v, i) => assert.ok(Math.abs(x[i] - v) <= eps, what + ": After Effects " + JSON.stringify(a) + ", preview " + JSON.stringify(b)));
};

/* Compares one built layer with its compiled part at time t. */
function compareLayer(L, l, comp, b, t, where) {
  const at = (tr) => P.at(tr, t, t), read = (...m) => Sim.evaluate(L.find(...m), t);
  const child = (n, m) => n.kids.find((k) => k.match === m), val = (n, m) => Sim.evaluate(child(n, m), t);
  const k = l.k || {}, X = "ADBE Transform Group";
  if (l.t === "t") {
    const a = l.a == null ? 1 : l.a, cx = comp.width / 2 + l.px, cy = comp.height / 2 + l.py, move = k.p ? at(k.p) : [0, 0];
    close(read(X, "ADBE Position").slice(0, 2), [cx + move[0], cy + move[1]], 0.06, where + " position");
    close(read(X, "ADBE Scale").slice(0, 2), k.s ? at(k.s) : [100, 100], 0.15, where + " scale");
    close(read(X, "ADBE Rotate Z"), k.r ? at(k.r) : 0, 0.05, where + " rotation");
    close(read(X, "ADBE Opacity"), (k.o ? at(k.o) : 100) * a, 0.2, where + " opacity");
    if (!l.like) { assert.equal(read("ADBE Text Properties", "ADBE Text Document").text, P.wordsAt(l, t, t), where + " words"); }
    const anims = L.find("ADBE Text Properties", "ADBE Text Animators").kids, fx = (l.fx || []).filter((f) => !/count|type/.test(f.d));
    assert.equal(anims.length, fx.length, where + " animators");
    fx.forEach((f, i) => {
      const u = f.t1 > f.t0 ? Math.min(1, Math.max(0, (t - f.t0) / (f.t1 - f.t0))) : 1, props = child(anims[i], "ADBE Text Animator Properties"), sel = child(anims[i], "ADBE Text Selectors").kids[0];
      if (f.d === "in") { close(val(sel, "ADBE Text Percent Offset"), -100 + 200 * u, 0.01, where + " reveal"); }
      if (f.d === "out") { close(val(sel, "ADBE Text Percent Offset"), 100 - 200 * u, 0.01, where + " leave"); }
      if (f.d === "sweep") { const v = f.lp && t > f.t1 ? ((t - f.t0) / (f.t1 - f.t0)) % 1 : u; close(val(sel, "ADBE Text Percent Offset"), -f.wd + (100 + f.wd) * v, 0.01, where + " shine"); }
      if (f.d === "track") { close(val(props, "ADBE Text Tracking Amount"), f.from * Math.pow(1 - u, 3), 1.2, where + " spacing"); }
    });
  } else {
    const root = L.find("ADBE Root Vectors Group").kids;
    assert.equal(root.length, l.g.length, where + " groups");
    const sameMove = (tg, e, w) => {
      const q = e.k || {}, mv = q.p ? at(q.p) : [0, 0];
      close(val(tg, "ADBE Vector Position"), [(e.px || 0) + mv[0], (e.py || 0) + mv[1]], 0.06, w + " position");
      close(val(tg, "ADBE Vector Anchor"), [e.px || 0, e.py || 0], 1e-6, w + " anchor");
      close(val(tg, "ADBE Vector Scale"), q.s ? at(q.s) : [100, 100], 0.15, w + " scale");
      close(val(tg, "ADBE Vector Rotation"), q.r ? at(q.r) : 0, 0.05, w + " rotation");
      close(val(tg, "ADBE Vector Group Opacity"), q.o ? at(q.o) : 100, 0.2, w + " opacity");
    };
    l.g.forEach((g, gi) => {
      const vg = root[l.g.length - 1 - gi], inner = child(vg, "ADBE Vectors Group"), gw = where + " / " + g.n;
      assert.equal(vg.name, g.n);
      sameMove(child(vg, "ADBE Vector Transform Group"), g, gw);
      g.i.forEach((it, ii) => {
        const sub = inner.kids[g.i.length - 1 - ii], alone = sub.match !== "ADBE Vector Group", body = alone ? inner : child(sub, "ADBE Vectors Group"), q = it.k || {}, w = gw + " #" + ii;
        if (!alone) { sameMove(child(sub, "ADBE Vector Transform Group"), Object.assign({ px: 0, py: 0 }, it), w); }
        else { assert.ok(!q.p && !q.s && !q.r && !q.o, w + " moves but has no group of its own"); }
        const trim = child(body, "ADBE Vector Filter - Trim");
        if (q.te || q.ts || it.tr) {
          close(val(trim, "ADBE Vector Trim End"), q.te ? at(q.te) : (it.tr ? it.tr[1] : 100), 0.2, w + " drawn to");
          close(val(trim, "ADBE Vector Trim Start"), q.ts ? at(q.ts) : (it.tr ? it.tr[0] : 0), 0.2, w + " drawn from");
        } else { assert.ok(!trim, w + " trim"); }
        assert.equal(body.kids.filter((n) => /Shape - /.test(n.match)).length, it.q.length, w + " paths");
        assert.equal(!!child(body, "ADBE Vector Graphic - Fill"), !!it.f, w + " fill");
        assert.equal(!!child(body, "ADBE Vector Graphic - Stroke"), !!it.st, w + " line");
        assert.equal(body.kids.filter((n) => /Repeater/.test(n.match)).length, it.rp ? it.rp.filter((r) => r[0] > 1).length : 0, w + " copies");
        if (it.f) { close(val(child(body, "ADBE Vector Graphic - Fill"), "ADBE Vector Fill Color").slice(0, 3), it.f.slice(0, 3), 1e-9, w + " colour"); close(val(child(body, "ADBE Vector Graphic - Fill"), "ADBE Vector Fill Opacity"), it.f[3] * 100, 1e-6, w + " strength"); }
      });
    });
  }
  if (l.ck) {
    const m = L.find("ADBE Mask Parade").kids.find((x) => x.name === "Window"), v = Sim.evaluate(m.kids[0], t).vertices, dx = l.t === "t" ? l.x : 0, dy = l.t === "t" ? l.y : 0, q = at(l.ck);
    close([v[0][0] + dx, v[0][1] + dy, v[2][0] + dx, v[2][1] + dy], [q[0], q[1], Math.max(q[0], q[2]), Math.max(q[1], q[3])], 2.5, where + " window");
  }
}

function compare(h, pay, comp) {
  const b = pay.build;
  assert.equal(comp.list.length, b.layers.length, pay.presetId + " layers");
  [0, 0.04, 0.11, 0.18, 0.27, 0.36, 0.45, 0.52, 0.63, 0.74, 0.88, 1, 1.4].forEach((u) => {
    if (b.mid != null && u > 1) { return; }
    b.layers.forEach((l, i) => {
      const L = comp.list[b.layers.length - 1 - i];
      assert.equal(L.name, l.n);
      compareLayer(L, l, comp, b, u * b.dur, pay.presetId + " / " + l.n + " at " + (u * b.dur).toFixed(2) + " s");
    });
  });
}

const BUILT = S.PRESETS.filter((p) => p.type !== "modifier");

for (const kind of ["cep", "uxp"]) {
  test(kind + ": every template builds, and moves in After Effects exactly like its preview", () => {
    BUILT.forEach((p) => {
      const h = open(kind), pay = payload(h, p.id, { motionBlur: true });
      assert.ok(pay.build, p.id + " has contents");
      const r = h.call("mfApplySaasPreset", pay), pre = precomps(h);
      assert.equal(pre.length, 1, p.id);
      assert.deepEqual(r.missingFonts, [], p.id);
      assert.equal(h.main.list.length, 1);
      assert.equal(h.main.list[0].name, "MF · " + p.name);
      assert.equal(pre[0].parentFolder.name, "MotionForge Templates");
      assert.equal(new Set(pre[0].list.map((L) => L.name)).size, pre[0].list.length, p.id + ": layer names are unique");
      if (kind === "cep") { compare(h, pay, pre[0]); }
    });
  });
}

test("templates hold in a vertical, a square and a 4K comp: cards stay inside, full frames fill it", () => {
  [[1080, 1920], [1080, 1080], [3840, 2160]].forEach(([width, height]) => {
    BUILT.forEach((p) => {
      const h = open("cep", { comp: { width, height } }), pay = payload(h, p.id);
      h.call("mfApplySaasPreset", pay);
      const pre = precomps(h)[0], b = pay.build, scale = Sim.evaluate(h.main.list[0].find("ADBE Transform Group", "ADBE Scale"), 60)[0] / 100;
      if (b.full) { assert.deepEqual([pre.width, pre.height, scale], [width, height, 1], p.id); return; }
      assert.ok(b.w * scale <= width * 0.921 && b.h * scale <= height * 0.921, p.id + " fits " + width + "x" + height);
      assert.ok(scale <= 1.0001, p.id + " is never enlarged, so its shapes stay sharp");
    });
  });
});

test("contents that move in a 4K comp still match their preview", () => {
  ["ui-browser-pop", "data-kpi-counter", "type-word-mask", "tr-glass-wipe", "bg-mesh-aura", "micro-cursor-click"].forEach((id) => {
    const h = open("cep", { comp: { width: 3840, height: 2160 } }), pay = payload(h, id);
    h.call("mfApplySaasPreset", pay);
    compare(h, pay, precomps(h)[0]);
  });
});

test("the whole layer arrives like the preview says, from the drop time", () => {
  ["ui-browser-pop", "ui-modal-sheet", "data-toast-stack", "cta-launch-card"].forEach((id) => {
    const h = open("cep"), p = S.getPreset(id), st = settingsOf(p), pay = S.buildApplyPayload(p, st, { mode: "component", startTime: 2, comp: h.main });
    h.call("mfApplySaasPreset", pay);
    const L = h.main.list[0], T = (m, t) => Sim.evaluate(L.find("ADBE Transform Group", m), t), dur = S.effectiveDuration(p, st);
    [0.02, 0.1, 0.2, 0.35, 0.6, 1].forEach((u) => {
      const m = S.outerAt(p, st, u), t = 2 + u * dur;
      close(T("ADBE Opacity", t), m.opacity * 100, 0.6, id + " opacity");
      close(T("ADBE Scale", t).slice(0, 2), [m.sx * 100, m.sy * 100], 0.6, id + " scale");
      close(T("ADBE Position", t).slice(0, 2), [960 + m.dx, 540 + m.dy], 0.6, id + " position");
    });
  });
});

test("updating keeps parts that did not change, words typed in After Effects and layers you added", () => {
  const h = open("cep"), p = S.getPreset("data-kpi-counter"), st = settingsOf(p);
  const made = h.call("mfApplySaasPreset", S.buildApplyPayload(p, st, { mode: "component", startTime: 1, comp: h.main }));
  const pre = precomps(h)[0], names = pre.list.map((L) => L.name);
  const texts = pre.list.filter((L) => L.kind === "text"), first = texts[texts.length - 1];
  /* Someone retypes a label and adds a note of their own. */
  const edited = texts.find((L) => !L.find("ADBE Text Properties", "ADBE Text Document").expression && L !== first);
  const doc = edited.api.property("ADBE Text Properties").property("ADBE Text Document"), td = doc.value;
  td.text = "Typed by hand"; doc.setValue(td);
  const note = pre.api.layers.addText("My note"); note.moveToEnd();
  const keep = pre.list.slice();

  const again = (s2) => { const a = S.buildApplyPayload(p, s2, { mode: "component", startTime: 1, comp: h.main }); a.instanceId = made.instance.instanceId; a.settings = s2; return h.call("mfUpdateSaasLayer", a); };
  again(st);
  assert.deepEqual(pre.list, keep, "nothing changed, nothing was rebuilt");
  const st2 = JSON.parse(JSON.stringify(st));
  st2.duration = st.duration * 1.5;
  again(st2);
  assert.equal(precomps(h).length, 1);
  assert.deepEqual(pre.list.map((L) => L.name).filter((n) => n !== "My note"), names, "same layers in the same order");
  assert.ok(pre.list.some((L) => L.name === "My note"), "the note is still there");
  const now = pre.list.find((L) => L.name === edited.name);
  assert.notEqual(now, edited, "rebuilt for the new timing");
  assert.equal(now.find("ADBE Text Properties", "ADBE Text Document").value.text, "Typed by hand");
  assert.equal(h.main.list.length, 1);
});

for (const kind of ["cep", "uxp"]) {
  test(kind + ": the panel's live update keeps the drop time when the delay changes", () => {
    const h = open(kind), p = S.getPreset("ui-browser-pop"), st = settingsOf(p, { delay: 0.2 });
    const made = h.call("mfApplySaasPreset", S.buildApplyPayload(p, st, { mode: "component", startTime: 2, comp: h.main }));
    close(made.instance.startTime, 2.2, 1e-9, "start");
    /* What syncActiveInstance in panel/js/saas.js sends. */
    const inst = h.call("mfGetSelection").saasLayers[0], next = Object.assign({}, st, { delay: 0.5 });
    const args = S.buildApplyPayload(p, next, { mode: inst.mode, startTime: Math.max(0, inst.startTime - Math.max(0, Number(inst.settings.delay) || 0)), comp: h.main });
    args.instanceId = inst.instanceId; args.settings = next;
    const r = h.call("mfUpdateSaasLayer", args), L = h.main.list[0], keys = L.find("ADBE Transform Group", "ADBE Opacity").keys;
    close(r.instance.startTime, 2.5, 1e-9, "drop at 2 s plus the new delay of 0.5 s, not 2.7 s");
    close(L.start, 2.5, 1e-9, "the contents start there too");
    assert.ok(keys.length && keys.every((k) => k.t > 2.499), "the old keys at 2.2 s are gone");
  });

  test(kind + ": the self-test runs every step and leaves the project as it was", async () => {
    const h = open(kind), items = () => h.sim.project.items.map((i) => i.name);
    h.sim.app.project.items.addFolder("Your folder");
    h.main.api.layers.addSolid([1, 0, 0], "MF logo", 200, 200, 1, 5);
    const was = items(), seen = [], deps = selfTestDeps((fn, a) => { const r = h.raw(fn, a); assert.equal(h.sim.project.undo, 0, fn + " closes its undo group"); return r.ok ? Promise.resolve(r.data) : Promise.reject(new Error(fn + ": " + r.error)); });
    const report = await ST.run(deps, { cleanup: true, onStep: (r) => seen.push(r.id) });
    assert.deepEqual(report.results.filter((r) => !r.ok).map((r) => r.name + ": " + r.detail), []);
    assert.equal(report.passed, report.total);
    assert.deepEqual(seen, ST.steps(deps).map((s) => s.id), "steps report in order");
    for (const fn of ["mfApplySpring", "mfLtRename", "mfApplySaasPreset", "mfSelfTestParts", "mfComposerApply"]) { assert.ok(deps.calls.includes(fn), fn); }
    assert.deepEqual(items(), was, "your folder and solid stay, everything the test made is gone");
    const text = ST.format(report, { panel: "0.3.0", host: kind, ae: "24.0", os: "test" });
    assert.match(text, new RegExp("Result: " + report.total + " of " + report.total + " passed"));
    assert.doesNotMatch(text, /FAIL/);
  });
}

test("a failing check names what it found, and the other steps still run", async () => {
  const run = async (tamper) => {
    const h = open("cep"), deps = selfTestDeps((fn, a) => { const r = h.raw(fn, a); return r.ok ? Promise.resolve(tamper(fn, r.data) || r.data) : Promise.reject(new Error(fn + ": " + r.error)); });
    const report = await ST.run(deps, { cleanup: true }), bad = report.results.filter((r) => !r.ok);
    assert.equal(report.passed, report.total - 1);
    return bad[0].id + ": " + bad[0].detail;
  };
  assert.match(await run((fn, d) => (fn === "mfLtRename" ? Object.assign({}, d, { names: ["Oops"] }) : null)), /^rename: .*names are Oops/);
  /* A layer that is 5 px off, and words that differ, in the middle of a move. */
  assert.match(await run((fn, d) => { if (fn === "mfSelfTestParts") { d.looks[1][2].v[0][1] += 5; } }), /^saas-contents: .+ > .+: x is .+ at .+ s, expected /);
  assert.match(await run((fn, d) => { if (fn === "mfSelfTestParts") { d.looks[1].filter((r) => r.w)[0].w = "Oops"; } }), /^saas-contents: .+ says "Oops" at .+ s, expected "/);
});

test("text changed in the panel replaces words typed in After Effects for that layer only", () => {
  const h = open("cep"), p = S.getPreset("ui-tooltip-callout"), st = settingsOf(p);
  const key = p.controls.find((c) => c.type === "text").key;
  const made = h.call("mfApplySaasPreset", S.buildApplyPayload(p, st, { mode: "component", startTime: 0, comp: h.main })), pre = precomps(h)[0];
  const wordsOf = () => pre.list.filter((L) => L.kind === "text").map((L) => L.find("ADBE Text Properties", "ADBE Text Document").value.text);
  const L = pre.list.find((x) => x.kind === "text" && x.find("ADBE Text Properties", "ADBE Text Document").value.text.replace(/\r/g, " ") === st.controls[key]);
  assert.ok(L, "the control's words are a text layer");
  const doc = L.api.property("ADBE Text Properties").property("ADBE Text Document"), td = doc.value;
  td.text = "By hand"; doc.setValue(td);
  const st2 = JSON.parse(JSON.stringify(st)); st2.controls[key] = "From the panel";
  const a = S.buildApplyPayload(p, st2, { mode: "component", startTime: 0, comp: h.main }); a.instanceId = made.instance.instanceId; a.settings = st2;
  h.call("mfUpdateSaasLayer", a);
  assert.ok(wordsOf().some((s) => s.replace(/\r/g, " ") === "From the panel"));
  assert.ok(!wordsOf().includes("By hand"));
});

test("a template whose card grows keeps its layers centred", () => {
  const h = open("cep"), p = S.PRESETS.find((x) => { const d = P.get(x.id); return d && d.info.size && x.type !== "modifier"; }), st = settingsOf(p);
  const made = h.call("mfApplySaasPreset", S.buildApplyPayload(p, st, { mode: "component", startTime: 0, comp: h.main })), pre = precomps(h)[0];
  const st2 = JSON.parse(JSON.stringify(st)), key = p.controls.find((c) => c.type === "text").key;
  st2.controls[key] = "A much longer line of words than there was before";
  const a = S.buildApplyPayload(p, st2, { mode: "component", startTime: 0, comp: h.main }); a.instanceId = made.instance.instanceId; a.settings = st2;
  h.call("mfUpdateSaasLayer", a);
  assert.equal(pre.width, 2 * Math.ceil((a.build.w + 2 * a.build.pad) / 2));
  compare(h, a, pre);
});

test("a copy has contents of its own; removing layers takes their precomps and the empty folder along", () => {
  const h = open("cep");
  const a = h.call("mfApplySaasPreset", payload(h, "cta-launch-card")), dup = h.call("mfDuplicateSaasLayer", { instanceId: a.instance.instanceId });
  assert.equal(precomps(h).length, 2);
  assert.notEqual(h.main.list[0].source, h.main.list[1].source);
  h.call("mfRemoveSaasLayer", { instanceId: dup.instance.instanceId });
  assert.equal(precomps(h).length, 1);
  assert.ok(h.sim.project.items.some((i) => i.kind === "folder"));
  h.call("mfRemoveSaasLayer", { instanceId: a.instance.instanceId });
  assert.deepEqual(h.sim.project.items.map((i) => i.name), ["Main"], "the project is as it was");
});

test("a layer copied with After Effects' own Duplicate gets its own contents before it changes", () => {
  const h = open("cep"), p = S.getPreset("micro-button-press"), st = settingsOf(p);
  const a = h.call("mfApplySaasPreset", payload(h, p.id));
  h.main.list[0].api.duplicate();
  const pay = payload(h, p.id, { duration: st.duration + 0.6 }); pay.instanceId = a.instance.instanceId; pay.settings = st;
  h.call("mfUpdateSaasLayer", pay);
  assert.equal(precomps(h).length, 2, "the other copy keeps the old contents");
});

test("clear removes every template and gives modified layers back as they were", () => {
  const h = open("cep"), mine = h.main.api.layers.addText("Mine");
  mine.property("ADBE Transform Group").property("ADBE Position").setValue([400, 300]);
  mine.property("ADBE Transform Group").property("ADBE Opacity").setValue(80);
  h.call("mfApplySaasPreset", payload(h, "bg-mesh-aura"));
  h.call("mfApplySaasPreset", payload(h, "ui-card-stack"));
  S.PRESETS.filter((p) => p.type === "modifier").forEach((p) => {
    h.call("mfApplySaasPreset", S.buildApplyPayload(p, S.defaultSettings(p), { mode: "modifier", startTime: 1, targetLayerIndex: mine.index, comp: h.main }));
  });
  assert.equal(mine.threeDLayer, true, "tilting modifiers need the 3D switch");
  const r = h.call("mfClearSaasLayers");
  assert.equal(r.removed, 2 + S.PRESETS.filter((p) => p.type === "modifier").length);
  assert.deepEqual(h.sim.project.items.map((i) => i.name), ["Main"]);
  const T = mine.property("ADBE Transform Group");
  assert.deepEqual([T.property("ADBE Position").value, T.property("ADBE Opacity").value, T.property("ADBE Scale").value], [[400, 300, 0], 80, [100, 100, 100]]);
  assert.equal(T.property("ADBE Position").numKeys, 0);
  assert.equal(mine.property("ADBE Effect Parade").numProperties, 0, "no blur effect left behind");
  assert.equal(mine.threeDLayer, false);
  assert.equal(mine.comment, "");
});

test("modifiers work from the size and opacity a layer has", () => {
  const h = open("cep"), mine = h.main.api.layers.addText("Mine"), T = mine.property("ADBE Transform Group"), p = S.getPreset("ui-isometric-float");
  T.property("ADBE Scale").setValue([50, 50]); T.property("ADBE Opacity").setValue(60);
  const st = S.defaultSettings(p), pay = S.buildApplyPayload(p, st, { mode: "modifier", startTime: 1, targetLayerIndex: 1, comp: h.main });
  h.call("mfApplySaasPreset", pay);
  const dur = S.effectiveDuration(p, st);
  [0.1, 0.3, 0.6, 1].forEach((u) => {
    const m = S.outerAt(p, st, u);
    close(T.property("ADBE Scale").valueAtTime(1 + u * dur, false).slice(0, 2), [m.sx * 50, m.sy * 50], 0.5, "scale");
    close(T.property("ADBE Opacity").valueAtTime(1 + u * dur, false), m.opacity * 60, 0.5, "opacity");
  });
});

test("a background goes behind your layers, but above a backdrop that would hide it", () => {
  const h = open("cep");
  h.main.api.layers.addSolid([0, 0, 0], "Backdrop", 1920, 1080, 1, 12).locked = true;
  h.main.api.layers.addText("Title");
  h.call("mfApplySaasPreset", payload(h, "ui-browser-pop"));
  h.call("mfApplySaasPreset", payload(h, "bg-aurora-ribbon"));
  h.call("mfApplySaasPreset", payload(h, "bg-dot-matrix"));
  assert.deepEqual(h.main.list.map((L) => L.name), ["MF · " + S.getPreset("ui-browser-pop").name, "Title", "MF · " + S.getPreset("bg-dot-matrix").name, "MF · " + S.getPreset("bg-aurora-ribbon").name, "Backdrop"]);
});

test("auto-sequence plays scenes in the order they were added, cuts under transitions, backgrounds behind", () => {
  const h = open("cep");
  const order = ["bg-mesh-aura", "ui-browser-pop", "tr-glass-wipe", "data-kpi-counter", "cta-end-lockup", "tr-iris-spotlight"];
  order.forEach((id) => h.call("mfApplySaasPreset", payload(h, id)));
  const names = order.map((id) => "MF · " + S.getPreset(id).name), by = (id) => h.main.list.find((L) => L.name === "MF · " + S.getPreset(id).name);
  const list = () => h.call("mfGetSelection").saasLayers;
  const items = () => list().map((x) => { const L = h.main.list[x.layerIndex - 1], rec = JSON.parse(L.comment.slice(8)).items[0]; return Object.assign({}, rec, { layer: L }); });
  assert.deepEqual(list().map((x) => x.layerName), names, "the list starts with what was added first");
  const plan = S.planSequence(items(), 0.35, h.main.duration), before = items();
  const r = h.call("mfAutoSequenceSaas", { gap: 0.35 });
  assert.equal(r.sequenced, 6);
  assert.equal(r.duration, plan.duration);
  before.forEach((x, i) => {
    close(x.layer.start, plan.starts[i], 1e-6, x.presetId + " start");
    if (plan.ends[i] != null) { close(x.layer.outP, plan.ends[i], 1e-6, x.presetId + " end"); }
  });
  const [a, b, c] = [by("ui-browser-pop"), by("data-kpi-counter"), by("cta-end-lockup")];
  assert.ok(a.start === 0 && a.outP === b.start && b.outP === c.start && c.outP === r.duration, "each scene ends where the next begins");
  [["tr-glass-wipe", b], ["tr-iris-spotlight", c]].forEach(([id, next]) => {
    const T = by(id), mark = T.find("ADBE Marker").keys.find((k) => k.v.comment === "Cut here");
    close(mark.t, next.start, 1e-6, id + " covers the cut");
    assert.ok(h.main.list.indexOf(T) < Math.min(...[a, b, c].map((L) => h.main.list.indexOf(L))), id + " is above the scenes");
  });
  const bg = by("bg-mesh-aura");
  assert.ok(bg.start === 0 && bg.outP === r.duration && bg.source.duration >= r.duration && h.main.list.indexOf(bg) === h.main.list.length - 1);
  /* Again: nothing moves. */
  const was = h.main.list.map((L) => [L.name, L.start, L.outP]);
  h.call("mfAutoSequenceSaas", { gap: 0.35 });
  assert.deepEqual(h.main.list.map((L) => [L.name, L.start, L.outP]), was);
});

test("the sequence planner and the host agree on odd mixes too", () => {
  [["tr-glass-wipe", "ui-browser-pop"], ["bg-mesh-aura", "bg-dot-matrix"], ["tr-glass-wipe", "tr-iris-spotlight"], ["ui-browser-pop", "data-kpi-counter", "tr-glass-wipe", "tr-iris-spotlight", "tr-blinds-slat"], ["tr-zoom-portal", "ui-browser-pop", "ui-card-stack", "ui-modal-sheet"]].forEach((ids) => {
    const h = open("cep");
    ids.forEach((id) => h.call("mfApplySaasPreset", payload(h, id)));
    const layers = h.main.list.slice().reverse(), items = layers.map((L) => JSON.parse(L.comment.slice(8)).items[0]);
    const plan = S.planSequence(items, 0.35, h.main.duration), r = h.call("mfAutoSequenceSaas", { gap: 0.35 });
    assert.equal(r.duration, plan.duration, ids.join());
    layers.forEach((L, i) => close(L.start, plan.starts[i], 1e-6, ids.join() + " / " + L.name));
  });
});

test("a brand change on the CONTROLS layer recolours templates that are already built", () => {
  const h = open("cep");
  const items = ["cta-launch-card", "bg-mesh-aura", "data-chart-draw"].map((id) => payload(h, id));
  const r = h.call("mfBuildAeProject", { compName: "Kit", width: 1920, height: 1080, fps: 30, duration: 10, primaryRgb: [1, 0, 0, 1], secondaryRgb: [0, 1, 0, 1], surfaceRgb: [0, 0, 0, 1], surfaceLightRgb: [1, 1, 1, 1], textRgb: [1, 1, 1, 1], mutedRgb: [0.5, 0.5, 0.5, 1], items });
  assert.equal(r.layers, 3);
  const kit = h.sim.comp("Kit"), names = kit.list.map((L) => L.name);
  assert.equal(names[0], "CONTROLS");
  assert.equal(names[names.length - 1], "MF · Studio Backdrop");
  assert.equal(names[names.length - 2], "MF · " + S.getPreset("bg-mesh-aura").name, "the background is behind the other templates");
  let linked = 0;
  const reds = () => {
    let n = 0;
    precomps(h).filter((c) => c !== kit).forEach((c) => c.list.forEach((L) => L.each((nd) => {
      if (!/Color$|Fill-0002$/.test(nd.match) || !nd.expression) { return; }
      linked++;
      if (JSON.stringify(Sim.evaluate(nd, 1).slice(0, 3)) === "[0.2,0.4,0.6]") { n++; }
    })));
    return n;
  };
  assert.equal(reds(), 0);
  assert.ok(linked > 10, "brand colours are linked");
  const ctl = kit.list[0].api.property("ADBE Effect Parade").property("Primary Accent");
  ctl.property(1).setValue([0.2, 0.4, 0.6, 1]);
  assert.ok(reds() > 5, "they follow the control");
});

test("without a CONTROLS layer nothing is linked, and a project without it still shows its own colours", () => {
  const h = open("cep");
  h.call("mfApplySaasPreset", payload(h, "cta-launch-card"));
  precomps(h)[0].list.forEach((L) => L.each((n) => { if (/Color$/.test(n.match)) { assert.equal(n.expression, ""); } }));
});

test("fonts: the first installed one is used, and what is missing is named once", () => {
  const h = open("cep", { fonts: ["Inter-Bold", "Inter-Medium", "Inter-Regular", "Inter-SemiBold", "Inter-ExtraBold", "Menlo-Regular", "Menlo-Bold"] });
  const r = h.call("mfApplySaasPreset", payload(h, "ui-browser-pop"));
  assert.ok(r.missingFonts.includes("PlusJakartaSans"));
  assert.equal(new Set(r.missingFonts).size, r.missingFonts.length);
  const used = new Set(precomps(h)[0].list.filter((L) => L.kind === "text").map((L) => L.find("ADBE Text Properties", "ADBE Text Document").value._doc.font));
  used.forEach((f) => assert.match(f, /^(Inter|Menlo)/));
  /* Before After Effects 24 there is no list to ask; whatever sticks is used. */
  const old = open("cep", { fonts: null });
  assert.equal(old.call("mfApplySaasPreset", payload(old, "ui-browser-pop")).missingFonts.length, 0);
});

test("a build stays small enough to send in one call", () => {
  const h = open("cep");
  BUILT.forEach((p) => assert.ok(encodeURIComponent(JSON.stringify(payload(h, p.id))).length < 120000, p.id));
});
