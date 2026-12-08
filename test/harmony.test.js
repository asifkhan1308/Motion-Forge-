"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const acorn = require("acorn");
const harmony = require("../core/harmony.js");

test("WCAG 2.1 luminance & contrast ratio math matches canonical W3C reference values", () => {
  assert.equal(harmony.contrastRatio("#FFFFFF", "#000000"), 21);
  assert.equal(harmony.contrastRatio("#000000", "#FFFFFF"), 21);
  assert.equal(harmony.contrastRatio("#5E6AD2", "#5E6AD2"), 1);

  /* #767676 on #FFFFFF is the canonical WCAG 2.1 AA boundary (~4.54:1) */
  const boundary = harmony.contrastRatio("#767676", "#FFFFFF");
  assert.ok(boundary >= 4.5 && boundary <= 4.6, `expected ~4.54, got ${boundary}`);
  assert.equal(harmony.wcagGrade(boundary).normalAA, true);
  assert.equal(harmony.wcagGrade(boundary).normalAAA, false);
  assert.equal(harmony.wcagGrade(boundary).label, "AA");

  /* #595959 on #FFFFFF is >= 7.0:1 (AAA) */
  const aaa = harmony.contrastRatio("#595959", "#FFFFFF");
  assert.ok(aaa >= 7.0, `expected >= 7.0, got ${aaa}`);
  assert.equal(harmony.wcagGrade(aaa).normalAAA, true);
  assert.equal(harmony.wcagGrade(aaa).label, "AAA");
});

test("ensureContrast remediates low-contrast foreground colors to meet AA (4.5:1) and AAA (7.0:1)", () => {
  const darkBg = "#14151A";
  const fixedAA = harmony.ensureContrast("#343A5E", darkBg, 4.5);
  assert.ok(harmony.contrastRatio(fixedAA, darkBg) >= 4.5, `expected >= 4.5, got ${harmony.contrastRatio(fixedAA, darkBg)}`);

  const fixedAAA = harmony.ensureContrast("#343A5E", darkBg, 7.0);
  assert.ok(harmony.contrastRatio(fixedAAA, darkBg) >= 7.0, `expected >= 7.0, got ${harmony.contrastRatio(fixedAAA, darkBg)}`);

  const lightBg = "#F8FAFC";
  const fixedLight = harmony.ensureContrast("#93C5FD", lightBg, 4.5);
  assert.ok(harmony.contrastRatio(fixedLight, lightBg) >= 4.5, `expected >= 4.5 on light bg, got ${harmony.contrastRatio(fixedLight, lightBg)}`);
});

test("analyzeProjectColors clusters near-duplicates, extracts dominant seed, detects polarity, and flags WCAG issues", () => {
  const analysis = harmony.analyzeProjectColors({
    compName: "CareOS Launch Comp",
    layerCount: 8,
    bgColor: "#F4F7FA",
    samples: [
      { hex: "#0D9488", role: "accent",  source: "control-accent", layerName: "CONTROLS · Primary", weight: 3.0 },
      { hex: "#0E9689", role: "accent",  source: "shape-fill",     layerName: "Button Fill",        weight: 2.0 },
      { hex: "#FFFFFF", role: "surface", source: "solid",          layerName: "Card Surface",       weight: 2.2 },
      { hex: "#B0BEC5", role: "text",    source: "text-fill",      layerName: "Low-Contrast Label", weight: 1.4 }
    ]
  });

  assert.equal(analysis.compName, "CareOS Launch Comp");
  assert.equal(analysis.projectMode, "light");
  assert.equal(analysis.seedHex, "#0D9488");
  /* #0D9488 and #0E9689 are perceptually near-identical (deltaE < 10) and must cluster */
  assert.equal(analysis.extracted.filter((c) => c.hex === "#0E9689").length, 0);
  assert.ok(analysis.issues.length >= 1, "expected contrast warning for #B0BEC5 text on #F4F7FA backdrop");
  assert.ok(analysis.issues[0].ratio < 4.5);
});

test("generatePalettes synthesizes 6 WCAG-compliant SaaS harmony palettes across Dark, Light, and Glass modes", () => {
  const modes = ["dark", "light", "glass"];
  for (const mode of modes) {
    const palettes = harmony.generatePalettes("#635BFF", { wcagTarget: "AA", surfaceMode: mode });
    assert.equal(palettes.length, 6);
    for (const p of palettes) {
      assert.equal(p.mode, mode);
      assert.equal(p.swatches.length, 5);
      const a = p.audit;
      assert.ok(a.textRatio >= 4.5, `${p.name} (${mode}) text ratio ${a.textRatio} < 4.5`);
      assert.ok(a.accentRatio >= 3.0, `${p.name} (${mode}) accent ratio ${a.accentRatio} < 3.0`);
      const mutedCheck = a.checks.find((c) => c.id === "mutedOnSurface");
      assert.ok(mutedCheck.ratio >= 4.5, `${p.name} (${mode}) muted ratio ${mutedCheck.ratio} < 4.5`);
      const inkCheck = a.checks.find((c) => c.id === "inkOnPrimary");
      assert.ok(inkCheck.ratio >= 4.5, `${p.name} (${mode}) button ink ratio ${inkCheck.ratio} < 4.5`);
    }
    const ultra = palettes.find((p) => p.harmonyId === "aaa-ultra");
    assert.ok(ultra.audit.textRatio >= 7.0, `Ultra AAA (${mode}) text ratio ${ultra.audit.textRatio} < 7.0`);
  }
});

test("simulateColorBlindness and autoFixPalette produce valid accessible outputs", () => {
  for (const mode of ["normal", "protanopia", "deuteranopia", "tritanopia"]) {
    const out = harmony.simulateColorBlindness("#E11D48", mode);
    assert.match(out, /^#[0-9A-F]{6}$/);
  }
  const broken = {
    name: "Broken Contrast",
    primaryColor: "#22242C",
    secondaryColor: "#262832",
    surfaceColor: "#14151A",
    surfaceLight: "#F8FAFC",
    textColor: "#2E303A",
    mutedText: "#2A2C36"
  };
  const before = harmony.auditPalette(broken);
  assert.ok(before.passedAA < before.total);

  const fixed = harmony.autoFixPalette(broken, "AAA");
  assert.ok(fixed.audit.textRatio >= 7.0);
  assert.ok(fixed.audit.accentRatio >= 4.5);
});

test("buildAeSwatchScript generates valid strict-ES3 ExtendScript and hostscript.jsx remains strict ES3", () => {
  const palettes = harmony.generatePalettes("#3ECF8E", { wcagTarget: "AA", surfaceMode: "dark" });
  const script = harmony.buildAeSwatchScript(palettes[0], { wcagTarget: "AA" });
  assert.doesNotThrow(() => acorn.parse(script, { ecmaVersion: 3 }));
  assert.ok(script.includes("MF_BRAND_CONTROLS"));
  assert.ok(script.includes("Primary Accent"));
  assert.ok(script.includes("Palette Guide"));

  const hostSrc = fs.readFileSync(path.join(__dirname, "..", "host", "hostscript.jsx"), "utf8");
  assert.doesNotThrow(() => acorn.parse(hostSrc, { ecmaVersion: 3 }));
  assert.ok(hostSrc.includes("function mfAnalyzeProjectColors()"));
});
