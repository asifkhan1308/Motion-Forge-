"use strict";
/* Files from other people: nothing in one may run as code or break a tab. */
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const safe = require("../core/safe.js");
const composer = require("../core/composer.js");
const expressions = require("../core/expressions.js");
const presets = require("../core/presets.js");
const saas = require("../core/saas.js");
const aeExport = require("../core/ae-export.js");

const ATTACKS = ["x */ PWN(); /*", "x\n*/ PWN(); /*", "\"); PWN(); (\"", "\\\"); PWN(); //", "\u2028PWN();\u2029", "*\u0000/ PWN(); /*", "**/ PWN(); /**"];

/* Runs an exported script as After Effects would, without a project, and says whether the planted call ran. */
function runsPlanted(code) {
  let ran = false;
  const ctx = { app: { project: null, beginUndoGroup() {}, endUndoGroup() {} }, CompItem: function () {}, alert() {}, PWN() { ran = true; } };
  vm.runInNewContext(code, ctx);
  return ran;
}

test("literal and comment give plain ASCII that reads back as the same text", () => {
  for (const s of ATTACKS.concat("Café 日本 🎬", "a\\b", "")) {
    const lit = safe.literal(s);
    assert.match(lit, /^[\x20-\x7e]*$/);
    assert.equal(vm.runInNewContext(lit), s);
    const c = safe.comment(s);
    assert.match(c, /^[\x20-\x7e]*$/);
    assert.ok(!c.includes("*/"), c);
  }
  assert.equal(safe.literal(undefined), "null");
});

test("a shared Composer pack cannot put code into the exported script", () => {
  for (const evil of ATTACKS) {
    const base = composer.createCustomPreset("ok", composer.createSlotConfig(composer.PRESETS[0]));
    const hostile = { ...base, name: evil, id: "evil", sfx: evil, desc: evil, defaults: Object.fromEntries(Object.keys(base.defaults).map((k) => [k, evil])) };
    /* Once through the importer, and once around it: the exporter has to be safe by itself. */
    for (const p of [composer.importCustomPack(JSON.stringify({ presets: [hostile] }))[0], { ...base, name: evil }]) {
      const payload = composer.buildStackPayload({ in: { ...composer.createSlotConfig(p), presetId: p.id } }, { customPresets: [p] });
      payload.presetName = evil; payload.slot = evil; payload.engineMode = evil;
      assert.equal(runsPlanted(composer.exportStandaloneJsx(payload)), false, JSON.stringify(evil));
    }
  }
});

test("a comp name cannot put code into the SaaS Kit script", () => {
  for (const evil of ATTACKS) assert.equal(runsPlanted(aeExport.generateAeProjectScript({ compName: evil, items: [] })), false, JSON.stringify(evil));
});

/* Every value a damaged or hostile file might hold where something else is expected. */
const JUNK = [null, 5, -1, NaN, "text", "", true, [], {}, [null], { length: 4 }, "x".repeat(1e5), { __proto__: null, a: 1 }];

/* item with each of its fields, one at a time, replaced by each junk value. */
function* damaged(item) {
  for (const k of Object.keys(item)) for (const j of JUNK) yield { ...item, [k]: j };
  for (const j of JUNK) yield j;
}

test("damaged Composer presets are repaired or left out, and every one that stays can be used", () => {
  const good = composer.createCustomPreset("Mine", composer.createSlotConfig(composer.PRESETS[0]), { in: composer.createSlotConfig(composer.PRESETS[1]) });
  let kept = 0;
  for (const bad of damaged(good)) {
    for (const p of composer.importCustomPack({ presets: [bad] })) {
      kept++;
      assert.ok(p.name.length <= 48 && composer.CATEGORIES.some((c) => c.id === p.category));
      composer.filterPresets([p], { query: "mine" });
      for (const slot of ["in", "out", "fx"]) composer.exportStandaloneJsx(composer.buildStackPayload({ [slot]: { ...composer.createSlotConfig(p), presetId: p.id } }, { customPresets: [p] }));
    }
  }
  assert.ok(kept > 50);
  assert.throws(() => composer.importCustomPack("{"), /not valid JSON/);
  assert.throws(() => composer.importCustomPack("{}"), /Invalid Composer/);
});

test("damaged expressions are rejected with a reason, and every one that stays compiles", () => {
  const good = expressions.createCustom({ name: "Mine", code: "{{s}}*value", params: [{ key: "s", label: "S", min: 0, max: 2, step: 0.1, default: 1 }] });
  for (const bad of damaged(good)) {
    const r = expressions.importPack({ expressions: [bad] });
    assert.equal(r.expressions.length + r.rejected.length, 1);
    for (const x of r.expressions) assert.equal(typeof expressions.compileExpression(x).expression, "string");
  }
  for (const key of ["(a+", "__proto__", "constructor", "a b", ""]) {
    assert.equal(expressions.importPack({ expressions: [{ ...good, params: [{ key }] }] }).expressions.length, 0, key);
  }
});

test("damaged library presets are rejected, unknown fields are dropped", () => {
  const good = { schemaVersion: presets.SCHEMA_VERSION || 1, id: "a", name: "A", kind: "curve", category: "x", params: { curve: [0, 0, 1, 1] } };
  assert.equal(presets.validate(good).ok, true);
  for (const curve of [{ length: 4, 0: 0, 1: 0, 2: 1, 3: 1 }, [0, 0, 1], [0, 0, 1, "1"], null]) assert.equal(presets.validate({ ...good, params: { curve } }).ok, false);
  for (const settings of [5, [], { controls: 5 }, { brand: [] }, { curve: [1] }, { duration: "long" }]) {
    assert.equal(presets.validate({ ...good, kind: "saas", params: { presetId: "x", settings } }).ok, false, JSON.stringify(settings));
  }
  const [p] = presets.importLibrary(JSON.stringify({ schemaVersion: good.schemaVersion, format: "motionforge-presets", presets: [{ ...good, extra: "<img>" }] })).presets;
  assert.deepEqual(p.params, good.params); assert.ok(!("extra" in p));
});

test("damaged SaaS templates are repaired or rejected, and every one that stays draws and compiles", () => {
  const good = JSON.parse(JSON.stringify(saas.PRESETS[0]));
  for (const bad of damaged(good)) {
    const r = saas.importPreset(bad);
    if (!r.ok) { assert.ok(r.errors.length); continue; }
    const st = saas.defaultSettings(r.preset, saas.defaultBrandTheme());
    saas.details(r.preset, st);
    saas.filterPresets([r.preset], { query: "browser", category: "all", type: "all", sort: "name", favorites: {}, recents: [] });
  }
});

test("every built-in template and preset passes its own importer unchanged where it matters", () => {
  for (const p of saas.PRESETS) {
    const r = saas.importPreset(JSON.parse(JSON.stringify(p)));
    assert.equal(r.ok, true, p.id + ": " + r.errors);
    assert.deepEqual(r.preset.controls, p.controls.map((c) => (c.type === "slider" ? { unit: "", ...c } : { ...c })), p.id);
    const moves = JSON.parse(JSON.stringify(p.keyframes.tracks || {})); delete moves.focus; delete moves.stops;
    assert.deepEqual(r.preset.keyframes.tracks, moves, p.id + " tracks");
    for (const k of ["id", "name", "category", "type", "description", "defaultDuration", "easing", "easingProfile", "overshoot", "renderVariant"]) assert.deepEqual(r.preset[k], p[k], p.id + " " + k);
  }
  const all = composer.importCustomPack({ presets: JSON.parse(JSON.stringify(composer.PRESETS)) });
  assert.equal(all.length, composer.PRESETS.length);
  all.forEach((p, i) => assert.deepEqual(composer.createSlotConfig(p), composer.createSlotConfig(composer.PRESETS[i]), p.id));
});

test("a file larger than 5 MB is refused before it is read", () => {
  assert.throws(() => safe.parse('"' + "x".repeat(6e6) + '"'), /larger than 5 MB/);
  assert.match(expressions.importPack('"' + "x".repeat(6e6) + '"').rejected[0].errors[0], /larger than 5 MB/);
});

test("a damaged brand kit still has every colour; a good one is kept", () => {
  for (const b of saas.BRAND_THEMES) assert.deepEqual(saas.importBrand(b), { transparent: false, ...b });
  for (const bad of damaged(saas.BRAND_THEMES[0])) {
    const b = saas.importBrand(bad);
    for (const k of ["primaryColor", "secondaryColor", "surfaceColor", "surfaceLight", "textColor", "mutedText"]) assert.match(b[k], /^#[0-9a-f]{6}$/i);
  }
});
