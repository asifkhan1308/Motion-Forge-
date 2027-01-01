/*
 * Template contents in After Effects, for the parts-*.test.js files: a SaaS
 * Kit template is applied through the real host scripts (CEP and UXP) to the
 * strict simulator in ae-sim.js, and what After Effects would show at several
 * moments is compared with what the panel's preview reads from the same build.
 */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const Sim = require("./ae-sim.js");
const S = require("../core/saas.js");
const P = require("../core/saas-parts.js");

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
        if (it.f) { close(val(child(body, "ADBE Vector Graphic - Fill"), "ADBE Vector Fill Color").slice(0, 3), it.f.slice(0, 3), 6e-4, w + " colour"); close(val(child(body, "ADBE Vector Graphic - Fill"), "ADBE Vector Fill Opacity"), it.f[3] * 100, 1e-6, w + " strength"); }
      });
    });
  }
  if (l.ck) {
    const m = L.find("ADBE Mask Parade").kids.find((x) => x.name === "Window"), v = Sim.evaluate(m.kids[0], t).vertices, dx = l.t === "t" ? l.x : 0, dy = l.t === "t" ? l.y : 0, q = at(l.ck), xs = v.map((p) => p[0] + dx), ys = v.map((p) => p[1] + dy);
    assert.equal(v.length, l.ck.r ? 8 : 4, where + " window corners");
    close([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], [q[0], q[1], Math.max(q[0], q[2]), Math.max(q[1], q[3])], 2.5, where + " window");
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

/* Runs an exported project script on its own, as File > Scripts does. */
function runScript(text, opts) {
  const sim = Sim.create(Object.assign({ fonts: FONTS, comp: false }, opts)), alerts = [], ctx = Object.assign({ alert: (m) => alerts.push(m) }, sim.globals);
  vm.createContext(ctx);
  /* ExtendScript has none of these. */
  vm.runInContext("JSON = undefined; ['map', 'forEach', 'filter', 'some', 'every', 'reduce', 'indexOf'].forEach(function (k) { delete Array.prototype[k]; });", ctx);
  vm.runInContext(text, ctx);
  assert.equal(sim.project.undo, 0, "closes its undo group");
  return { sim, alerts };
}
const kitOf = (items, more) => Object.assign({ compName: "Launch film", width: 1920, height: 1080, fps: 30, duration: 20, brand: S.defaultBrandTheme(), items }, more);

/* Templates with contents of their own. */
const BUILT = S.PRESETS.filter((p) => p.type !== "modifier");

/* Applies some of the templates (every of-th, from part on) one by one and checks each. */
function everyTemplate(kind, part, of, check) {
  BUILT.filter((p, i) => i % of === part).forEach((p) => {
    const h = open(kind), pay = payload(h, p.id, { motionBlur: true });
    assert.ok(pay.build, p.id + " has contents");
    const r = h.call("mfApplySaasPreset", pay), pre = precomps(h);
    assert.equal(pre.length, 1, p.id);
    assert.deepEqual(r.missingFonts, [], p.id);
    assert.equal(h.main.list.length, 1);
    assert.equal(h.main.list[0].name, "MF \u00B7 " + p.name);
    assert.equal(pre[0].parentFolder.name, "MotionForge Templates");
    assert.equal(new Set(pre[0].list.map((L) => L.name)).size, pre[0].list.length, p.id + ": layer names are unique");
    if (check) { check(h, pay, pre[0]); }
  });
}

/* Every template at one comp size: cards stay inside, full frames fill it. */
function everyTemplateAt(width, height) {
  BUILT.forEach((p) => {
    const h = open("cep", { comp: { width, height } }), pay = payload(h, p.id);
    h.call("mfApplySaasPreset", pay);
    const pre = precomps(h)[0], b = pay.build, scale = Sim.evaluate(h.main.list[0].find("ADBE Transform Group", "ADBE Scale"), 60)[0] / 100;
    if (b.full) { assert.deepEqual([pre.width, pre.height, scale], [width, height, 1], p.id); return; }
    assert.ok(b.w * scale <= width * 0.921 && b.h * scale <= height * 0.921, p.id + " fits " + width + "x" + height);
    assert.ok(scale <= 1.0001, p.id + " is never enlarged, so its shapes stay sharp");
  });
}

module.exports = { HOST, FONTS, BUILT, open, settingsOf, payload, precomps, close, compareLayer, compare, runScript, kitOf, everyTemplate, everyTemplateAt };
