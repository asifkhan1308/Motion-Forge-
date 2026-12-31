"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const acorn = require("acorn");
const saas = require("../core/saas.js");
const aeExport = require("../core/ae-export.js");
const presets = require("../core/presets.js");

test("SaaS Kit catalog ships its declarative templates across 17 categories with manifest metadata", () => {
  const total = saas.PRESETS.length;
  assert.equal(saas.CATEGORIES.length, 17);
  assert.equal(total, 300);
  assert.equal(saas.THEME_MODES.length, 4);
  assert.ok(saas.BRAND_THEMES.some((b) => b.id === "crystal-alpha" && b.transparent === true), "expected crystal-alpha transparent brand kit");
  assert.ok(saas.BRAND_THEMES.some((b) => b.id === "webwrapped-pop" && b.primaryColor === "#7A2BFF"), "expected webwrapped-pop brand kit");
  const cats = new Set(saas.CATEGORIES.map((c) => c.id));
  assert.ok(cats.has("transitions"), "expected transitions category");
  assert.ok(cats.has("sound-sfx"), "expected sound-sfx category");
  assert.ok(cats.has("mixed-media"), "expected mixed-media category");
  const ids = new Set();
  let popularCount = 0;
  for (const p of saas.PRESETS) {
    assert.ok(!ids.has(p.id), `duplicate id ${p.id}`);
    ids.add(p.id);
    assert.ok(cats.has(p.category), `unknown category ${p.category}`);
    const v = saas.validatePreset(p);
    assert.deepEqual(v.errors, [], `invalid preset ${p.id}: ${v.errors.join(", ")}`);
    assert.ok(Array.isArray(p.tags) && p.tags.length >= 2, `tags on ${p.id}`);
    assert.ok(Array.isArray(p.controls) && p.controls.length >= 1, `controls on ${p.id}`);
    assert.ok(typeof p.aepPath === "string" && p.aepPath.endsWith(".aep"), `aepPath on ${p.id}`);
    assert.ok(typeof p.sfxPath === "string" && p.sfxPath.endsWith(".wav"), `sfxPath on ${p.id}`);
    assert.ok(Array.isArray(p.aspectRatios) && p.aspectRatios.includes("16:9") && p.aspectRatios.includes("9:16"), `aspectRatios on ${p.id}`);
    if (p.popular) { popularCount++; }
  }
  assert.equal(popularCount, 56, "every highlighted id is a real template");
  saas.CATEGORIES.forEach((c) => assert.ok(saas.PRESETS.some((p) => p.popular && p.category === c.id), c.id + " has a highlight"));

  const transitionsList = saas.filterPresets(saas.PRESETS, { category: "transitions" });
  assert.ok(transitionsList.length >= 10);
  const sfxList = saas.filterPresets(saas.PRESETS, { category: "sound-sfx" });
  assert.ok(sfxList.length >= 8);
  const bgList = saas.filterPresets(saas.PRESETS, { category: "backgrounds" });
  assert.ok(bgList.length >= 14);
  const mmList = saas.filterPresets(saas.PRESETS, { category: "mixed-media" });
  assert.equal(mmList.length, 13);

  const manifest = saas.exportManifest();
  assert.equal(manifest.count, total);
  assert.equal(manifest.templates.length, total);
  assert.ok(manifest.templates.some((t) => t.id === "ai-prompt-bar-v1"));
  assert.ok(manifest.templates.some((t) => t.id === "tr-glass-wipe"));
  assert.ok(manifest.templates.some((t) => t.id === "sfx-glass-whoosh"));
  assert.ok(manifest.templates.some((t) => t.id === "mm-01-fluted-hook"));
  assert.ok(manifest.templates.some((t) => t.id === "mm-13-end-card"));
});

test("parseChartData parses both CSV and JSON payloads for data-driven templates", () => {
  const fromCsv = saas.parseChartData("Month,ARR\nJan, 42\nFeb, 68\nMar, 115");
  assert.equal(fromCsv.length, 3);
  assert.equal(fromCsv[0].label, "Jan");
  assert.equal(fromCsv[2].value, 115);

  const fromJson = saas.parseChartData('[{"label":"Q1","value":120},{"label":"Q2","value":240}]');
  assert.equal(fromJson.length, 2);
  assert.equal(fromJson[1].label, "Q2");
  assert.equal(fromJson[1].value, 240);
});

test("SaaS presets avoid linear easing and support non-linear spring/bezier & anticipation evaluation", () => {
  for (const p of saas.PRESETS) {
    const [x1, y1, x2, y2] = p.easing;
    assert.ok(!(Math.abs(x1 - y1) < 1e-6 && Math.abs(x2 - y2) < 1e-6), `linear easing on ${p.id}`);
  }
  const preset = saas.getPreset("ui-browser-pop");
  const st = saas.defaultSettings(preset);
  assert.equal(saas.evaluateProgress(st, 0), 0);
  assert.equal(saas.evaluateProgress(st, 1), 1);
  const mid = saas.evaluateProgress(st, 0.4);
  assert.ok(mid > 0.5, `snappy entrance should accelerate early, got ${mid}`);

  st.anticipation = true;
  const earlyWithAnt = saas.evaluateProgress(st, 0.08);
  st.anticipation = false;
  const earlyNoAnt = saas.evaluateProgress(st, 0.08);
  assert.ok(earlyWithAnt < earlyNoAnt, "anticipation should dip progress early");
});

test("SaaS schema validator rejects malformed custom JSON presets", () => {
  assert.equal(saas.validatePreset(null).ok, false);
  const bad = saas.validatePreset({ id: "Bad ID", name: "", category: "", type: "invalid", defaultDuration: 99, easing: [0, 1] });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.length >= 5);
});

test("filtering supports popular tab, search query, categories, type filter, sorting, favorites and recent ordering", () => {
  const pop = saas.filterPresets(saas.PRESETS, { category: "popular" });
  assert.ok(pop.length >= 35 && pop.every((p) => p.popular));
  assert.deepEqual(pop.slice(0, 3).map((p) => p.id), ["ui-browser-pop", "data-chart-draw", "app-banking-home"], "highlights keep their hand-picked order");

  const kpi = saas.filterPresets(saas.PRESETS, { query: "kpi" });
  assert.ok(kpi.some((p) => p.id === "data-kpi-counter"));

  const aiList = saas.filterPresets(saas.PRESETS, { category: "ai-workflows" });
  assert.equal(aiList.length, 19);

  const mods = saas.filterPresets(saas.PRESETS, { type: "modifier" });
  assert.ok(mods.length >= 9 && mods.every((p) => p.type === "modifier"));

  const byName = saas.filterPresets(saas.PRESETS, { sort: "name" });
  assert.ok(byName[0].name.localeCompare(byName[1].name) <= 0);

  const byDur = saas.filterPresets(saas.PRESETS, { sort: "duration" });
  assert.ok(byDur[0].defaultDuration <= byDur[byDur.length - 1].defaultDuration);

  const favs = saas.filterPresets(saas.PRESETS, { category: "favorites", favorites: { "ui-browser-pop": true, "bg-bento-reveal": true } });
  assert.deepEqual(favs.map((p) => p.id).sort(), ["bg-bento-reveal", "ui-browser-pop"]);

  const rec = saas.filterPresets(saas.PRESETS, { category: "recent", recents: ["type-typewriter", "micro-cursor-click"] });
  assert.deepEqual(rec.map((p) => p.id), ["type-typewriter", "micro-cursor-click"]);
});

test("buildApplyPayload compiles component and modifier tracks with synced brand colors and advanced FX", () => {
  const brand = saas.BRAND_THEMES.find((b) => b.id === "stripe-indigo");
  const browser = saas.getPreset("ui-browser-pop");
  const st = saas.defaultSettings(browser, brand);
  st.duration = 0.9;
  st.delay = 0.2;
  st.rotateZ = 6;
  st.loopMode = "ping-pong";
  const payload = saas.buildApplyPayload(browser, st, { mode: "component", startTime: 1.0 });
  assert.equal(payload.mode, "component");
  assert.equal(payload.startTime, 1.2);
  assert.equal(payload.threeD, true);
  assert.equal(payload.loopMode, "ping-pong");
  assert.equal(payload.colors.primaryHex, brand.primaryColor);
  assert.ok(payload.tracks.some((t) => t.prop === "scale" && t.outEase.length >= 1));
  assert.ok(payload.tracks.some((t) => t.prop === "rotateZ" && t.from === 6 && t.to === 0));

  const blur = saas.getPreset("type-blur-sharp");
  const modPayload = saas.buildApplyPayload(blur, saas.defaultSettings(blur, brand), { mode: "modifier", startTime: 0.5, targetLayerIndex: 1 });
  assert.equal(modPayload.mode, "modifier");
  assert.equal(modPayload.targetLayerIndex, 1);
  assert.ok(modPayload.tracks.some((t) => t.prop === "blur" && t.from === 12 && t.to === 0));
});

/* What the exported script builds is tested in parts-host.test.js, in the After Effects simulator. */
test("payloads carry the switches the host needs, and the script says how to run it", () => {
  const alphaBrand = saas.BRAND_THEMES.find((b) => b.id === "crystal-alpha"), tr = saas.getPreset("tr-glass-wipe");
  const st = Object.assign(saas.defaultSettings(tr, alphaBrand), { transparentBg: true, surfaceOpacity: 0.45, blendMode: "screen" });
  const item = saas.buildApplyPayload(tr, st, { mode: "component", startTime: 0 });
  assert.equal(item.transparentBg, true);
  assert.equal(item.surfaceOpacity, 0.45);
  assert.equal(item.blendMode, "screen");
  const script = aeExport.generateAeProjectScript({ compName: "Crystal Alpha Overlay", width: 1920, height: 1080, fps: 60, duration: 8, brand: alphaBrand, transparentBg: true, reduceProject: true, items: [item] });
  assert.doesNotThrow(() => acorn.parse(script, { ecmaVersion: 3 }));
  assert.match(script, /File > Scripts > Run Script File/);
  const kit = JSON.parse(script.slice(script.indexOf("var kit = ") + 10, script.indexOf(";\n\nvar made;")));
  assert.deepEqual([kit.fps, kit.transparentBg, kit.reduceProject, kit.items[0].blendMode], [60, true, true, "screen"]);
  assert.ok(kit.items[0].build.layers.length > 1);
});

test("an applied layer is rebuilt from its drop time, in any brand kit", () => {
  const p = saas.getPreset("ui-browser-pop"), st = Object.assign(saas.defaultSettings(p), { delay: 0.5 });
  const inst = { instanceId: "i1", mode: "component", presetId: p.id, startTime: 2.5, layerIndex: 3, settings: st };
  const again = saas.updatePayload(inst, p, Object.assign({}, st, { delay: 1 }), { width: 1920, height: 1080 });
  assert.deepEqual([again.instanceId, again.startTime], ["i1", 3], "the old delay goes, the new one counts from the same drop time");

  const light = saas.BRAND_THEMES.find((b) => b.mode === "light"), mod = { instanceId: "i2", mode: "modifier", presetId: "type-blur-sharp", startTime: 1, layerIndex: 5, settings: saas.defaultSettings(saas.getPreset("type-blur-sharp")) };
  const kit = saas.brandPayload(light, [inst, mod], { width: 1080, height: 1920 });
  assert.equal(kit.themeModeNum, 2);
  assert.deepEqual(kit.updates.map((u) => u.instanceId), ["i1"], "a modifier has no colours to change");
  assert.equal(kit.updates[0].meta.settings.brand.primaryColor, light.primaryColor);
  assert.equal(kit.updates[0].startTime, 2.5);
  assert.equal(st.brand.mode, "dark", "the settings passed in stay as they were");
});

test("a project kit keeps each modifier behind the template it moves and says what stays behind", () => {
  const make = (id, more) => Object.assign({ instanceId: id, presetId: id, presetName: saas.getPreset(id).name, mode: "component", startTime: 0, settings: saas.defaultSettings(saas.getPreset(id)) }, more);
  const kit = saas.projectKit({ name: "Promo", width: 1080, height: 1920, fps: 25, duration: 12, brand: saas.defaultBrandTheme() }, [
    make("ui-browser-pop", { layerIndex: 4 }), make("data-kpi-counter", { layerIndex: 2, startTime: 3, endTime: 7.5 }),
    make("type-blur-sharp", { mode: "modifier", layerIndex: 4, startTime: 1 }), make("cam-auto-zoom", { mode: "modifier", layerIndex: 9 })
  ]);
  assert.deepEqual(kit.items.map((i) => i.presetId), ["ui-browser-pop", "type-blur-sharp", "data-kpi-counter"]);
  assert.equal(kit.items[2].endTime, 7.5);
  assert.deepEqual(kit.leftOut, [saas.getPreset("cam-auto-zoom").name]);
  assert.deepEqual([kit.compName, kit.width, kit.height, kit.fps, kit.duration], ["Promo", 1080, 1920, 25, 12]);
});

test("a transition dropped at the playhead covers the cut right there", () => {
  const tr = saas.getPreset("tr-glass-wipe"), st = saas.defaultSettings(tr);
  const p = saas.buildApplyPayload(tr, st, { mode: "component", startTime: 4, onCut: true });
  assert.ok(Math.abs(p.startTime + p.build.mid - 4) < 1e-6);
  const scene = saas.getPreset("ui-browser-pop");
  assert.equal(saas.buildApplyPayload(scene, saas.defaultSettings(scene), { mode: "component", startTime: 4, onCut: true }).startTime, 4);
});

test("Stagger and Stagger order change when list items come in", () => {
  const p = saas.getPreset("ui-browser-pop"), base = saas.defaultSettings(p);
  const starts = (more) => {
    const b = saas.buildContents(p, Object.assign({}, base, more), { width: 1920, height: 1080 });
    assert.equal(b.lists, true);
    return b.layers.filter((l) => l.t === "t" && /^Roadmap row \d+\/0$/.test(l.id)).map((l) => l.k.o.k[0][0]);
  };
  const normal = starts({}), wide = starts({ staggerPct: 200 }), back = starts({ staggerOrder: "reverse" }), none = starts({ staggerPct: 0 });
  assert.ok(normal.length >= 4 && normal.every((t, i) => !i || t > normal[i - 1]));
  assert.ok(wide[1] - wide[0] > normal[1] - normal[0]);
  assert.deepEqual(back, normal.slice().reverse());
  assert.ok(none.every((t) => t === none[0]));
  assert.deepEqual(starts({ staggerOrder: "random" }), starts({ staggerOrder: "random" }));
});

test("core/presets accepts saved kind: saas entries for library export/import", () => {
  const entry = {
    schemaVersion: 1,
    id: "user-browser-pop-1",
    name: "Browser Pop (Linear)",
    kind: "saas",
    category: "My presets",
    lite: true,
    params: { presetId: "ui-browser-pop", settings: saas.defaultSettings(saas.getPreset("ui-browser-pop")) }
  };
  assert.equal(presets.validate(entry).ok, true);
  const exported = presets.exportLibrary([entry], "2026-12-07T00:00:00Z");
  const imported = presets.importLibrary(exported);
  assert.equal(imported.presets.length, 1);
  assert.equal(imported.presets[0].id, entry.id);
});
