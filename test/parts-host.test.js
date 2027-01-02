/*
 * How SaaS Kit templates behave in After Effects once they are in the comp:
 * updating, copying, clearing, sequencing, brand colours, loops and exports.
 * parts-helpers.js explains the setup; parts-every-*.test.js go through every
 * template.
 */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const Sim = require("./ae-sim.js");
const S = require("../core/saas.js");
const P = require("../core/saas-parts.js");
const ST = require("../core/selftest.js");
const E = require("../core/ae-export.js");
const MM = require("../core/mixed-media.js");
const selfTestDeps = require("./selftest-deps.js");
const { HOST, FONTS, BUILT, open, settingsOf, payload, precomps, close, compare, runScript, kitOf } = require("./parts-helpers.js");

test("contents that move in a 4K comp still match their preview", () => {
  ["ui-browser-pop", "data-kpi-counter", "type-word-mask", "tr-glass-wipe", "bg-mesh-aura", "micro-cursor-click"].forEach((id) => {
    const h = open("cep", { comp: { width: 3840, height: 2160 } }), pay = payload(h, id);
    h.call("mfApplySaasPreset", pay);
    compare(h, pay, precomps(h)[0]);
  });
});

test("the whole layer arrives like the preview says, from the drop time", () => {
  ["ui-browser-pop", "ui-modal-sheet", "data-toast-stack", "cta-launch-card", "cam-parallax-scroll"].forEach((id) => {
    const h = open("cep"), p = S.getPreset(id), st = settingsOf(p), pay = S.buildApplyPayload(p, st, { mode: "component", startTime: 2, comp: h.main });
    h.call("mfApplySaasPreset", pay);
    const L = h.main.list[0], T = (m, t) => Sim.evaluate(L.find("ADBE Transform Group", m), t), dur = S.effectiveDuration(p, st);
    [0.02, 0.1, 0.2, 0.35, 0.6, 1].forEach((u) => {
      const px = S.cardScale(pay.build, h.main), m = S.outerAt(p, st, u, S.frameOf(1920, 1080, px, pay.build)), t = 2 + u * dur;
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
    const text = ST.format(report, { panel: "0.4.1", host: kind, ae: "24.0", os: "test" });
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

test("camera moves take your layer where the preview shows, in any size of comp", () => {
  [[1920, 1080], [1080, 1920], [3840, 2160]].forEach(([width, height]) => {
    ["cam-auto-zoom", "cam-crop-zoom", "cam-ken-burns", "cam-parallax-scroll", "ui-isometric-float"].forEach((id) => {
      const h = open("cep", { comp: { width, height } }), mine = h.main.api.layers.addText("Mine"), T = mine.property("ADBE Transform Group"), p = S.getPreset(id), px = Math.min(width, height) / 1080;
      const st = settingsOf(p, { autoFloat: false }), home = T.property("ADBE Position").value.slice(0, 2);
      h.call("mfApplySaasPreset", S.buildApplyPayload(p, st, { mode: "modifier", startTime: 1, targetLayerIndex: 1, comp: h.main }));
      const dur = S.effectiveDuration(p, st);
      [0, 0.12, 0.3, 0.45, 0.7, 1].forEach((u) => {
        const m = S.outerAt(p, st, u, { w: width / px, h: height / px });
        close(T.property("ADBE Position").valueAtTime(1 + u * dur, false).slice(0, 2), [home[0] + m.dx * px, home[1] + m.dy * px], 1.2 * px, id + " position at " + u);
        close(T.property("ADBE Scale").valueAtTime(1 + u * dur, false).slice(0, 2), [m.sx * 100, m.sy * 100], 0.5, id + " scale at " + u);
      });
    });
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

/* ---------- Loop, float and the other switches ---------- */

/* Where the layer and its contents are at comp time t. */
const outer = (L, m, t) => Sim.evaluate(L.find("ADBE Transform Group", m), t);
const innerTime = (L, t) => (L.remap ? Sim.evaluate(L.remap, t) : t - L.start);

for (const kind of ["cep", "uxp"]) {
  test(kind + ": loop and ping-pong repeat the layer and its contents exactly like the preview", () => {
    ["loop", "ping-pong"].forEach((loopMode) => {
      const h = open(kind), p = S.getPreset("ui-modal-sheet"), st = settingsOf(p, { loopMode, holdTime: 0.8 }), dur = S.effectiveDuration(p, st);
      const pay = S.buildApplyPayload(p, st, { mode: "component", startTime: 1.5, comp: h.main }), made = h.call("mfApplySaasPreset", pay), L = h.main.list[0];
      assert.equal(L.outP, h.main.duration, "it goes on to the end of the comp");
      for (let t = 1.5; t < 11.9; t += 0.37) {
        const u = S.playTime(t - 1.5, dur, loopMode, 0.8), m = S.outerAt(p, st, Math.min(1, u / dur));
        close(innerTime(L, t), u, 1e-3, loopMode + " contents at " + t);
        close(outer(L, "ADBE Opacity", t), m.opacity * 100, 0.6, loopMode + " opacity at " + t);
        close(outer(L, "ADBE Position", t).slice(0, 2), [960 + m.dx, 540 + m.dy], 0.6, loopMode + " position at " + t);
      }
      /* Off again: no expression, no time remapping, the same keyframes. */
      const off = Object.assign({}, st, { loopMode: "none" }), a = S.buildApplyPayload(p, off, { mode: "component", startTime: 1.5, comp: h.main });
      a.instanceId = made.instance.instanceId; a.settings = off;
      h.call("mfUpdateSaasLayer", a);
      assert.equal(L.remap, null);
      L.each((n) => { if (n.spec.vt) { assert.equal(n.expression || "", "", n.match); } });
      close(outer(L, "ADBE Opacity", 9), 100, 1e-6, "it stays after its entrance");
    });
  });

  test(kind + ": floating moves a layer up and down around where it is, and stops cleanly", () => {
    const h = open(kind), p = S.getPreset("ui-browser-pop"), st = settingsOf(p, { autoFloat: true });
    const made = h.call("mfApplySaasPreset", S.buildApplyPayload(p, st, { mode: "component", startTime: 2, comp: h.main })), L = h.main.list[0];
    [4, 4.7, 6.1].forEach((t) => close(outer(L, "ADBE Position", t).slice(0, 2), [960, 540 + Math.sin((t - 2) * 2.6) * 1080 * 0.02], 0.01, "float at " + t));
    h.call("mfRemoveSaasLayer", { instanceId: made.instance.instanceId });
    /* On a layer of yours, next to another modifier that animates the same property. */
    const mine = h.main.api.layers.addText("Mine"), at = () => mine.property("ADBE Transform Group").property("ADBE Position");
    const float = S.getPreset("ui-isometric-float"), fst = settingsOf(float, { autoFloat: true });
    const one = h.call("mfApplySaasPreset", S.buildApplyPayload(float, fst, { mode: "modifier", startTime: 0, targetLayerIndex: 1, comp: h.main }));
    close(at().valueAtTime(5, false).slice(0, 2), [960, 540 + Math.sin(5 * 2.6) * fst.controls.floatAmp], 0.01, "your layer floats by its Float Distance");
    h.call("mfRemoveSaasLayer", { instanceId: one.instance.instanceId });
    assert.equal(at().expression, "");
    assert.deepEqual(at().value.slice(0, 2), [960, 540]);
    /* An expression of yours is never replaced. */
    at().expression = "value + [10, 0];";
    h.call("mfApplySaasPreset", S.buildApplyPayload(float, fst, { mode: "modifier", startTime: 0, targetLayerIndex: 1, comp: h.main }));
    assert.equal(at().expression, "value + [10, 0];");
  });

  test(kind + ": blend mode, camera with depth of field and the protected entrance", () => {
    const h = open(kind), M = h.sim.globals.BlendingMode, p = S.getPreset("data-kpi-counter"), st = settingsOf(p, { blendMode: "screen", dofEnabled: true });
    const made = h.call("mfApplySaasPreset", S.buildApplyPayload(p, st, { mode: "component", startTime: 0, comp: h.main })), L = h.main.list.find((x) => x.kind === "av");
    assert.equal(L.blendingMode, M.SCREEN);
    assert.equal(L.threeD, true, "a camera only sees 3D layers");
    const cams = () => h.main.list.filter((x) => x.kind === "camera"), opt = (n) => Sim.evaluate(cams()[0].find("ADBE Camera Options Group", n), 0);
    assert.equal(cams().length, 1);
    assert.equal(opt("ADBE Camera Depth of Field"), 1);
    assert.equal(opt("ADBE Camera Focus Distance"), opt("ADBE Camera Zoom"), "layers at depth 0 are sharp");
    const intro = precomps(h)[0].marks.keys;
    assert.equal(intro.length, 1);
    assert.deepEqual([intro[0].t, intro[0].v.comment, intro[0].v.protectedRegion], [0, "Intro", true]);
    close(intro[0].v.duration, S.effectiveDuration(p, st), 1e-3, "it covers the entrance");
    /* A second one shares the camera, and one of yours is left alone. */
    const two = h.call("mfApplySaasPreset", payload(h, "ui-browser-pop", { dofEnabled: true }));
    assert.equal(cams().length, 1);
    h.call("mfRemoveSaasLayer", { instanceId: two.instance.instanceId });
    assert.equal(cams().length, 1, "still needed");
    const off = Object.assign({}, st, { blendMode: "normal", dofEnabled: false, responsiveTime: false }), a = S.buildApplyPayload(p, off, { mode: "component", startTime: 0, comp: h.main });
    a.instanceId = made.instance.instanceId; a.settings = off;
    h.call("mfUpdateSaasLayer", a);
    assert.equal(L.blendingMode, M.NORMAL);
    assert.equal(cams().length, 0, "the camera goes with the last template that asked for it");
    assert.equal(precomps(h)[0].marks.keys.length, 0);
    /* A mode picked by hand in the Timeline survives an update. */
    L.api.blendingMode = M.ADD;
    h.call("mfUpdateSaasLayer", a);
    assert.equal(L.blendingMode, M.ADD);
    h.main.api.layers.addCamera("Mine", [960, 540]);
    h.call("mfApplySaasPreset", payload(h, "ui-browser-pop", { dofEnabled: true }));
    assert.deepEqual(cams().map((c) => c.name), ["Mine"]);
  });
}

test("syncing the brand rebuilds the templates of the open comp in one undo step, and keeps typed words", () => {
  const h = open("cep"), ids = ["cta-launch-card", "data-chart-draw"], brand = Object.assign({}, S.defaultBrandTheme(), { primaryColor: "#FF3355" });
  const made = ids.map((id) => h.call("mfApplySaasPreset", payload(h, id)).instance);
  const updates = made.map((x) => { const p = S.getPreset(x.presetId), st = Object.assign({}, x.settings, { brand }); return Object.assign(S.buildApplyPayload(p, st, { mode: "component", startTime: x.startTime, comp: h.main }), { instanceId: x.instanceId, settings: st }); });
  const steps = h.sim.project.undoNames.length, r = h.call("mfApplyBrandKitAll", { primaryRgb: [1, 0.2, 1 / 3, 1], updates: updates.concat([{ instanceId: "gone", presetName: "Deleted one", tracks: [] }]) });
  assert.equal(h.sim.project.undoNames.length, steps + 1);
  assert.equal(r.rebuilt, 2);
  assert.equal(r.skipped.length, 1);
  updates.forEach((u, i) => {
    const c = h.main.list.find((L) => L.name === "MF · " + S.getPreset(ids[i]).name).source;
    compare(h, u, c);
    let red = 0;
    c.list.forEach((L) => L.each((n) => { if (n.match === "ADBE Vector Fill Color" && JSON.stringify(Sim.evaluate(n, 1).slice(0, 2).map((v) => Math.round(v * 100))) === "[100,20]") { red++; } }));
    assert.ok(red, ids[i] + " shows the new colour");
  });
});

/* ---------- Exported projects ---------- */

test("an exported project keeps its switches: transparency, modifiers, end times, missing fonts", () => {
  const h = open("cep"), mod = S.getPreset("ui-isometric-float");
  const float = S.buildApplyPayload(mod, S.defaultSettings(mod), { mode: "modifier", startTime: 1 });
  const items = [float, Object.assign(payload(h, "ui-browser-pop"), { endTime: 4 }), float, payload(h, "cta-end-lockup", null, { startTime: 4 })];
  const { sim, alerts } = runScript(E.generateAeProjectScript(kitOf(items, { transparentBg: true, saveAepDialog: false })), { fonts: ["Arial-BoldMT", "ArialMT"] });
  const kit = sim.comp("Launch film"), L = kit.list.find((x) => x.name === "MF · Browser Frame Pop-In"), back = kit.list[kit.list.length - 1];
  assert.ok(back.guide && !back.enabled, "the backdrop is not rendered");
  assert.equal(sim.project.saved, undefined);
  assert.equal(L.outP, 4);
  assert.deepEqual(JSON.parse(L.comment.slice(8)).items.map((x) => x.mode), ["component", "modifier"], "the modifier animates the template before it");
  assert.equal(kit.list.length, 4, "a modifier without a template before it makes no empty card");
  assert.equal(alerts.length, 1);
  assert.match(alerts[0], /not installed.*PlusJakartaSans/s);
});

test("the exported promo reel plays its 13 scenes end to end, with grain and the voiceover as markers", () => {
  const { sim, alerts } = runScript(MM.buildMasterAeProjectScript({ compName: "Reel" }), { fonts: null }), reel = sim.comp("Reel");
  assert.deepEqual(alerts, []);
  assert.equal(reel.duration, MM.TOTAL_DURATION);
  assert.deepEqual(reel.marks.keys.map((k) => k.t), MM.BEATS.map((b) => b.startTime));
  assert.deepEqual(reel.list.map((L) => L.name).slice(0, 2), ["CONTROLS", "MF · Film Grain"]);
  const grain = reel.list[1].find("ADBE Effect Parade").kids[0];
  assert.equal(grain.match, "ADBE Noise2");
  assert.equal(Sim.evaluate(grain.kids[0], 0), 8);
  MM.BEATS.forEach((b) => {
    const L = reel.list.find((x) => x.name === "MF · " + S.getPreset(b.id).name);
    close([L.start, L.outP], [b.startTime, b.startTime + b.duration], 1e-3, b.id);
    assert.ok(L.source.list.length > 2, b.id + " has its contents");
  });
});

test("an exported script is plain ASCII ES3 whatever the words are, and names what stopped it", () => {
  const h = open("cep"), st = settingsOf(S.getPreset("type-word-mask")), key = S.getPreset("type-word-mask").controls.find((c) => c.type === "text").key;
  st.controls[key] = "Größer */ 日本 \u2028 </script> \"quoted\" \\ 🎉";
  const text = E.generateAeProjectScript(kitOf([S.buildApplyPayload(S.getPreset("type-word-mask"), st, { startTime: 0, comp: h.main })], { compName: "Größer */ 日本" }));
  assert.doesNotMatch(text, /[^\x00-\x7f]/);
  assert.doesNotThrow(() => require("acorn").parse(text, { ecmaVersion: 3 }));
  const { sim } = runScript(text), words = [];
  sim.project.items.filter((i) => i.kind === "comp" && i.name !== "Größer */ 日本").forEach((c) => c.list.forEach((L) => { if (L.kind === "text") { words.push(L.find("ADBE Text Properties", "ADBE Text Document").value.text); } }));
  assert.ok(sim.comp("Größer */ 日本"));
  assert.match(words.join(" ").replace(/\r/g, " "), /日本.*🎉/s, "in " + JSON.stringify(words));
  assert.match(runScript(E.generateAeProjectScript(kitOf([], { width: 99999 }))).alerts[0], /^MotionForge could not finish this project\.\n\nComp width 99999/);
});

test("the copy of the host code inside exported scripts is up to date", () => {
  const gen = require("../scripts/gen-project-jsx.js");
  assert.equal(gen.lf(fs.readFileSync(path.join(__dirname, "../core/project-jsx.js"), "utf8")), gen.generate(), "run npm run gen:jsx");
  assert.doesNotMatch(HOST, /[^\x00-\x7f]/, "After Effects reads a .jsx in the system's code page: write \\uXXXX");
});
