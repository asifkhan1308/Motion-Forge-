"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const acorn = require("acorn");
const saas = require("../core/saas.js");
const aeExport = require("../core/ae-export.js");
const presets = require("../core/presets.js");

test("SaaS Kit catalog ships 149 declarative templates (>=112) across 13 categories with manifest metadata", () => {
  assert.equal(saas.CATEGORIES.length, 13);
  assert.ok(saas.PRESETS.length >= 145, `expected >= 145 presets, got ${saas.PRESETS.length}`);
  assert.equal(saas.PRESETS.length, 149);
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
  assert.ok(popularCount >= 40, `expected >= 40 popular templates, got ${popularCount}`);

  const transitionsList = saas.filterPresets(saas.PRESETS, { category: "transitions" });
  assert.equal(transitionsList.length, 10);
  const sfxList = saas.filterPresets(saas.PRESETS, { category: "sound-sfx" });
  assert.equal(sfxList.length, 8);
  const bgList = saas.filterPresets(saas.PRESETS, { category: "backgrounds" });
  assert.equal(bgList.length, 14);
  const mmList = saas.filterPresets(saas.PRESETS, { category: "mixed-media" });
  assert.equal(mmList.length, 13);

  const manifest = saas.exportManifest();
  assert.equal(manifest.count, 149);
  assert.equal(manifest.templates.length, 149);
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

  const kpi = saas.filterPresets(saas.PRESETS, { query: "kpi" });
  assert.ok(kpi.some((p) => p.id === "data-kpi-counter"));

  const aiList = saas.filterPresets(saas.PRESETS, { category: "ai-workflows" });
  assert.equal(aiList.length, 11);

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

test("aeExport generates valid strict-ES3 ExtendScript (.jsx -> .aep) with CONTROLS Null, sourceRectAtTime, Responsive Time, 3D Camera & reduceProject", () => {
  const brand = saas.BRAND_THEMES.find((b) => b.id === "linear-obsidian");
  const p1 = saas.getPreset("ui-browser-pop");
  const p2 = saas.getPreset("micro-badge-pill");
  const p3 = saas.getPreset("data-csv-bar-race");
  const s1 = saas.defaultSettings(p1, brand); s1.dofEnabled = true; s1.cursorTrack = true; s1.autoFloat = true;
  const s2 = saas.defaultSettings(p2, brand); s2.autoResize = true;
  const s3 = saas.defaultSettings(p3, brand); s3.csvData = "Jan, 40\nFeb, 85\nMar, 130";
  const items = [
    saas.buildApplyPayload(p1, s1, { mode: "component", startTime: 0 }),
    saas.buildApplyPayload(p2, s2, { mode: "component", startTime: 0.6 }),
    saas.buildApplyPayload(p3, s3, { mode: "component", startTime: 1.4 })
  ];
  const script = aeExport.generateAeProjectScript({
    compName: "Linear Launch Trailer",
    width: 1920,
    height: 1080,
    fps: 60,
    duration: 12,
    brand: brand,
    reduceProject: true,
    saveAepDialog: true,
    items: items
  });

  /* Must parse as strict ES3 so After Effects ExtendScript accepts it cleanly */
  assert.doesNotThrow(() => acorn.parse(script, { ecmaVersion: 3 }));
  assert.ok(script.includes("_SaaS_Kit_Assets"));
  assert.ok(script.includes('"CONTROLS"'));
  assert.ok(script.includes("Theme Mode"));
  assert.ok(script.includes("sourceRectAtTime"));
  assert.ok(script.includes("in_start"));
  assert.ok(script.includes("MF · 3D Camera"));
  assert.ok(script.includes("MF · Cursor Target"));
  assert.ok(script.includes("DATA · "));
  assert.ok(script.includes("app.project.reduceProject"));
  assert.ok(script.includes("app.project.saveWithDialog()"));
  assert.ok(script.includes("KeyframeEase"));
  assert.ok(script.includes("MF · Browser Frame Pop-In"));
});

test("aeExport supports Transparent Alpha mode, Surface Opacity & Glass Blur controls, Blend Mode, and SFX Cue guide layers (strict ES3)", () => {
  const alphaBrand = saas.BRAND_THEMES.find((b) => b.id === "crystal-alpha");
  const tr = saas.getPreset("tr-glass-wipe");
  const sfx = saas.getPreset("sfx-glass-whoosh");
  const sTr = saas.defaultSettings(tr, alphaBrand);
  sTr.transparentBg = true;
  sTr.surfaceOpacity = 0.45;
  sTr.glassBlurPx = 22;
  sTr.blendMode = "screen";
  const sSfx = saas.defaultSettings(sfx, alphaBrand);
  sSfx.transparentBg = true;

  const items = [
    saas.buildApplyPayload(tr, sTr, { mode: "component", startTime: 0 }),
    saas.buildApplyPayload(sfx, sSfx, { mode: "component", startTime: 0.4 })
  ];
  assert.equal(items[0].transparentBg, true);
  assert.equal(items[0].surfaceOpacity, 0.45);
  assert.equal(items[0].glassBlurPx, 22);
  assert.equal(items[0].blendMode, "screen");

  const script = aeExport.generateAeProjectScript({
    compName: "Crystal Alpha Overlay",
    width: 1920,
    height: 1080,
    fps: 60,
    duration: 8,
    brand: alphaBrand,
    transparentBg: true,
    items: items
  });

  assert.doesNotThrow(() => acorn.parse(script, { ecmaVersion: 3 }));
  assert.ok(script.includes("Surface Opacity (%)"));
  assert.ok(script.includes("Glass Blur (px)"));
  assert.ok(script.includes("bgLayer.guideLayer = true;"));
  assert.ok(script.includes("bgLayer.enabled = false;"));
  assert.ok(script.includes("BlendingMode.SCREEN"));
  assert.ok(script.includes("MF_SFX_CUE:"));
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
