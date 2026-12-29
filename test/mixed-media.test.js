"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const acorn = require("acorn");
const mm = require("../core/mixed-media.js");
const saas = require("../core/saas.js");

test("Mixed-Media Promo Reel defines all 13 voiceover beats with monotonic timing and 8-color WebWrapped palette", () => {
  assert.equal(mm.BEATS.length, 13);
  assert.ok(mm.TOTAL_DURATION > 35, `expected TOTAL_DURATION > 35s, got ${mm.TOTAL_DURATION}`);
  assert.equal(Object.keys(mm.PALETTE).length, 8);
  assert.equal(mm.PALETTE.purple, "#7A2BFF");
  assert.equal(mm.PALETTE.lime, "#C8FF1F");
  assert.equal(mm.PALETTE.pink, "#FF3D9A");
  assert.equal(mm.PALETTE.tangerine, "#FF7A1A");
  assert.equal(mm.PALETTE.blue, "#1E2BFF");
  assert.equal(mm.PALETTE.yellow, "#FFE01A");
  assert.equal(mm.PALETTE.ink, "#0B0B0F");
  assert.equal(mm.PALETTE.paper, "#F4F1EA");

  let prevStart = -1;
  for (let i = 0; i < mm.BEATS.length; i++) {
    const b = mm.BEATS[i];
    assert.ok(b.startTime > prevStart, `non-monotonic startTime at beat ${b.num}`);
    prevStart = b.startTime;
    assert.ok(b.duration > 1.5, `duration too short at beat ${b.num}`);
    assert.ok(b.voiceover && b.voiceover.length > 10, `missing voiceover at beat ${b.num}`);
    assert.ok(b.videoGenPrompt && b.videoGenPrompt.length > 60, `missing videoGenPrompt at beat ${b.num}`);
    const preset = saas.getPreset(b.id);
    assert.ok(preset, `beat ${b.id} must match a catalog preset in core/saas.js`);
    assert.equal(preset.category, "mixed-media");
  }
});

test("Mixed-Media Reel strictly alternates optical and kinetic transitions with targeted 12fps dual-framerate beats", () => {
  for (let i = 1; i < mm.BEATS.length; i++) {
    assert.notEqual(
      mm.BEATS[i].transitionClass,
      mm.BEATS[i - 1].transitionClass,
      `consecutive beats ${mm.BEATS[i - 1].num} and ${mm.BEATS[i].num} reused transitionClass ${mm.BEATS[i].transitionClass}`
    );
  }
  const dualBeats = mm.BEATS.filter((b) => b.dualFps);
  assert.ok(dualBeats.length >= 4, `expected at least 4 dual-fps 12fps cutout beats, got ${dualBeats.length}`);

  const atZero = mm.getBeatAtTime(0);
  assert.equal(atZero.beat.id, "mm-01-fluted-hook");
  const mid = mm.getBeatAtTime(mm.BEATS[6].startTime + 0.5);
  assert.equal(mid.beat.id, "mm-07-roast-shatter");
  assert.ok(mid.progress > 0 && mid.progress < 1);
  assert.equal(mm.getBeatById("mm-13-end-card").shortTitle, "End Card");
  assert.equal(mm.getBeatById("does-not-exist"), null);
});

test("the master kit holds all 13 scenes with their contents, cut end to end, and the voiceover as markers", () => {
  const kit = mm.masterKit({ width: 1080, height: 1920 });
  assert.deepEqual(kit.items.map((x) => x.presetId), mm.BEATS.map((b) => b.id));
  kit.items.forEach((x, i) => {
    assert.ok(x.build && x.build.full && x.build.w === 1080 && x.build.h === 1920, x.presetId + " fills the vertical frame");
    assert.equal(x.startTime, mm.BEATS[i].startTime);
    if (i) { assert.equal(kit.items[i - 1].endTime, x.startTime, "no gap before " + x.presetId); }
  });
  assert.equal(kit.items[12].endTime, mm.TOTAL_DURATION);
  assert.equal(kit.markers.length, 13);
  assert.ok(kit.markers.every((m, i) => m.comment.includes(mm.BEATS[i].voiceover)));
  /* The 12 fps and colour split switches reach the scenes. */
  const smooth = mm.masterKit({ dualFps: false, rgbSplit: false }), changed = kit.items.filter((x, i) => JSON.stringify(x.meta.settings.controls) !== JSON.stringify(smooth.items[i].meta.settings.controls));
  assert.ok(changed.length >= 2);
  assert.doesNotThrow(() => acorn.parse(mm.buildMasterAeProjectScript({}), { ecmaVersion: 3 }));
});

test("exportCondensedPrompts and exportCompStructureGuide include all 13 beats", () => {
  const prompts = mm.exportCondensedPrompts();
  const guide = mm.exportCompStructureGuide();
  for (const b of mm.BEATS) {
    assert.ok(prompts.includes(`Beat ${b.num}`), `missing Beat ${b.num} in condensed prompts`);
    assert.ok(prompts.includes(b.voiceover), `missing VO for Beat ${b.num}`);
    assert.ok(guide.includes(`${b.num} ${b.shortTitle}`), `missing scene ${b.num} in the comp structure guide`);
  }
  assert.ok(guide.includes("MF · Film Grain"));
});
