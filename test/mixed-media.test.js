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

test("buildMasterAeProjectScript emits strict-ES3 ExtendScript with CONTROLS Null, 13 Beat Precomps, posterizeTime(12), and Optical Texture Stack", () => {
  const script = mm.buildMasterAeProjectScript({
    width: 1920,
    height: 1080,
    fps: 60,
    posterizeFps: 12,
    grainOpacity: 10,
    rgbSplitPx: 1.5,
    saveDialog: true
  });

  /* Must parse as strict ES3 for After Effects ExtendScript */
  assert.doesNotThrow(() => acorn.parse(script, { ecmaVersion: 3 }));
  assert.ok(script.includes("_WebWrapped_MixedMedia_Kit"));
  assert.ok(script.includes('"CONTROLS"'));
  assert.ok(script.includes("posterizeTime(12)"));
  assert.ok(script.includes("FX · Optics Compensation"));
  assert.ok(script.includes("FX · Chromatic RGB Split"));
  assert.ok(script.includes("FX · 35mm Fine Grain"));
  assert.ok(script.includes("app.project.saveWithDialog()"));
  for (const b of mm.BEATS) {
    assert.ok(script.includes(`Beat_${b.num}_`), `missing beat comp for ${b.num}`);
  }
});

test("exportCondensedPrompts and exportCompStructureGuide include all 13 beats", () => {
  const prompts = mm.exportCondensedPrompts();
  const guide = mm.exportCompStructureGuide();
  for (const b of mm.BEATS) {
    assert.ok(prompts.includes(`Beat ${b.num}`), `missing Beat ${b.num} in condensed prompts`);
    assert.ok(prompts.includes(b.voiceover), `missing VO for Beat ${b.num}`);
    assert.ok(guide.includes(`Beat_${b.num}_`), `missing Beat_${b.num} in comp structure guide`);
  }
  assert.ok(guide.includes("FX · 35mm Fine Grain"));
  assert.ok(guide.includes("posterizeTime(12)"));
});
