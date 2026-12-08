/*
 * MotionForge core: Color Harmony & WCAG 2.1 Accessibility Engine.
 *
 * Analyzes colors extracted from an After Effects composition (comp backdrop,
 * solids, shape fills/strokes, text fills, and CONTROLS Color Control effects),
 * audits contrast ratios against WCAG 2.1 AA (4.5:1 / 3:1) and AAA (7.0:1 / 4.5:1),
 * simulates color-vision deficiency (Protanopia, Deuteranopia, Tritanopia),
 * and synthesizes harmonious, WCAG-compliant SaaS Brand Kit palettes.
 *
 * Pure JavaScript (UMD): works in CEP, UXP, browsers, and Node tests.
 */
(function (root, factory) {
  var api = factory();
  if (typeof window !== "undefined" && window.document) { window.MF = window.MF || {}; window.MF.harmony = api; }
  else if (typeof module === "object" && module.exports) { module.exports = api; }
  else { root.MF = root.MF || {}; root.MF.harmony = api; }
})(this, function () {
  "use strict";

  /* ---------- Color Parsing & Conversions ---------- */

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function normalizeHex(input, fallback) {
    if (Array.isArray(input) && input.length >= 3) {
      var scale = (input[0] <= 1 && input[1] <= 1 && input[2] <= 1) ? 255 : 1;
      return rgbToHex([
        Math.round(clamp(Number(input[0]) * scale, 0, 255)),
        Math.round(clamp(Number(input[1]) * scale, 0, 255)),
        Math.round(clamp(Number(input[2]) * scale, 0, 255))
      ]);
    }
    var s = String(input || "").trim().replace(/^#/, "");
    if (/^[0-9a-fA-F]{3}$/.test(s)) {
      s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    }
    if (!/^[0-9a-fA-F]{6}$/.test(s)) {
      return fallback || "#5E6AD2";
    }
    return "#" + s.toUpperCase();
  }

  function hexToRgb(hex) {
    var h = normalizeHex(hex, "#5E6AD2").slice(1);
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16)
    ];
  }

  function rgbToHex(rgb) {
    function part(n) {
      var s = Math.round(clamp(Number(n) || 0, 0, 255)).toString(16).toUpperCase();
      return s.length < 2 ? "0" + s : s;
    }
    return "#" + part(rgb[0]) + part(rgb[1]) + part(rgb[2]);
  }

  function hexToAeRgb(hex) {
    var c = hexToRgb(hex);
    return [
      Math.round((c[0] / 255) * 10000) / 10000,
      Math.round((c[1] / 255) * 10000) / 10000,
      Math.round((c[2] / 255) * 10000) / 10000
    ];
  }

  function rgbToHsl(rgb) {
    var r = clamp(rgb[0], 0, 255) / 255;
    var g = clamp(rgb[1], 0, 255) / 255;
    var b = clamp(rgb[2], 0, 255) / 255;
    var max = Math.max(r, g, b);
    var min = Math.min(r, g, b);
    var h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) { h = (g - b) / d + (g < b ? 6 : 0); }
      else if (max === g) { h = (b - r) / d + 2; }
      else { h = (r - g) / d + 4; }
      h *= 60;
    }
    return [((h % 360) + 360) % 360, s * 100, l * 100];
  }

  function hslToRgb(hsl) {
    var h = (((Number(hsl[0]) || 0) % 360) + 360) % 360;
    var s = clamp(Number(hsl[1]) || 0, 0, 100) / 100;
    var l = clamp(Number(hsl[2]) || 0, 0, 100) / 100;
    if (s === 0) {
      var gray = Math.round(l * 255);
      return [gray, gray, gray];
    }
    function hue2rgb(p, q, t) {
      if (t < 0) { t += 1; }
      if (t > 1) { t -= 1; }
      if (t < 1 / 6) { return p + (q - p) * 6 * t; }
      if (t < 1 / 2) { return q; }
      if (t < 2 / 3) { return p + (q - p) * (2 / 3 - t) * 6; }
      return p;
    }
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    var p = 2 * l - q;
    var hk = h / 360;
    return [
      Math.round(hue2rgb(p, q, hk + 1 / 3) * 255),
      Math.round(hue2rgb(p, q, hk) * 255),
      Math.round(hue2rgb(p, q, hk - 1 / 3) * 255)
    ];
  }

  function hexToHsl(hex) { return rgbToHsl(hexToRgb(hex)); }
  function hslToHex(hsl) { return rgbToHex(hslToRgb(hsl)); }

  function srgbToLinear(c255) {
    var v = clamp(c255, 0, 255) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  }

  function rgbToLab(rgb) {
    var r = srgbToLinear(rgb[0]);
    var g = srgbToLinear(rgb[1]);
    var b = srgbToLinear(rgb[2]);
    var x = (r * 0.4124564 + g * 0.3575761 + b * 0.1804375) / 0.95047;
    var y = (r * 0.2126729 + g * 0.7151522 + b * 0.0721750) / 1.00000;
    var z = (r * 0.0193339 + g * 0.1191920 + b * 0.9503041) / 1.08883;
    function f(t) { return t > 0.008856 ? Math.pow(t, 1 / 3) : (7.787 * t) + (16 / 116); }
    var fx = f(x), fy = f(y), fz = f(z);
    return [(116 * fy) - 16, 500 * (fx - fy), 200 * (fy - fz)];
  }

  function deltaE(hexA, hexB) {
    var a = rgbToLab(hexToRgb(hexA));
    var b = rgbToLab(hexToRgb(hexB));
    var dl = a[0] - b[0], da = a[1] - b[1], db = a[2] - b[2];
    return Math.sqrt(dl * dl + da * da + db * db);
  }

  /* ---------- WCAG 2.1 Luminance, Contrast & Remediation ---------- */

  function relativeLuminance(hexOrRgb) {
    var rgb = Array.isArray(hexOrRgb) ? hexOrRgb : hexToRgb(hexOrRgb);
    var R = srgbToLinear(rgb[0]);
    var G = srgbToLinear(rgb[1]);
    var B = srgbToLinear(rgb[2]);
    return 0.2126 * R + 0.7152 * G + 0.0722 * B;
  }

  function contrastRatio(hexA, hexB) {
    var la = relativeLuminance(hexA);
    var lb = relativeLuminance(hexB);
    var lighter = Math.max(la, lb);
    var darker = Math.min(la, lb);
    return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
  }

  function wcagGrade(ratio) {
    var r = Number(ratio) || 1;
    var normalAAA = r >= 7.0;
    var normalAA = r >= 4.5;
    var largeAAA = r >= 4.5;
    var largeAA = r >= 3.0;
    var uiAA = r >= 3.0;
    var label = normalAAA ? "AAA" : (normalAA ? "AA" : (largeAA ? "AA Large" : "Fail"));
    return {
      ratio: Math.round(r * 100) / 100,
      normalAA: normalAA,
      normalAAA: normalAAA,
      largeAA: largeAA,
      largeAAA: largeAAA,
      uiAA: uiAA,
      label: label
    };
  }

  /*
   * Adjusts fgHex lightness (and gently tapers saturation only if needed at
   * extremes) so that contrastRatio(result, bgHex) >= targetRatio while staying
   * as close as possible to the original hue and lightness.
   */
  function ensureContrast(fgHex, bgHex, targetRatio, opts) {
    opts = opts || {};
    var fg = normalizeHex(fgHex, "#5E6AD2");
    var bg = normalizeHex(bgHex, "#14151A");
    var target = Math.max(1.5, Math.min(18, Number(targetRatio) || 4.5));
    if (contrastRatio(fg, bg) >= target) { return fg; }

    var bgLum = relativeLuminance(bg);
    var fgHsl = hexToHsl(fg);
    var preferLighter = opts.direction === "lighter" ? true
      : (opts.direction === "darker" ? false : bgLum < 0.22);

    function searchDirection(goLighter) {
      var lo = goLighter ? fgHsl[2] : 0;
      var hi = goLighter ? 100 : fgHsl[2];
      var extreme = hslToHex([fgHsl[0], fgHsl[1], goLighter ? 98 : 4]);
      if (contrastRatio(extreme, bg) < target) {
        /* Try lower saturation near pure white/black for very high targets */
        var extremeNeutral = hslToHex([fgHsl[0], Math.min(fgHsl[1], 18), goLighter ? 99 : 2]);
        if (contrastRatio(extremeNeutral, bg) < target) { return null; }
      }
      var best = null;
      for (var iter = 0; iter < 18; iter++) {
        var mid = (lo + hi) / 2;
        var sat = fgHsl[1];
        if (mid > 92 || mid < 8) { sat = Math.min(sat, 30); }
        var cand = hslToHex([fgHsl[0], sat, mid]);
        if (contrastRatio(cand, bg) >= target) {
          best = cand;
          if (goLighter) { hi = mid; } else { lo = mid; }
        } else {
          if (goLighter) { lo = mid; } else { hi = mid; }
        }
      }
      return best;
    }

    var res = searchDirection(preferLighter);
    if (res) { return res; }
    res = searchDirection(!preferLighter);
    if (res) { return res; }
    return bgLum < 0.25 ? "#FFFFFF" : "#0A0B0F";
  }

  function bestInkFor(bgHex, minRatio) {
    var target = Number(minRatio) || 4.5;
    var cWhite = contrastRatio("#FFFFFF", bgHex);
    var cDark = contrastRatio("#0B0D14", bgHex);
    if (cWhite >= cDark && cWhite >= target) { return "#FFFFFF"; }
    if (cDark >= target) { return "#0B0D14"; }
    return cWhite >= cDark ? "#FFFFFF" : "#0B0D14";
  }

  /* ---------- Color Vision Deficiency (CVD) Simulation ---------- */

  var CVD_MATRICES = {
    normal: [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1]
    ],
    protanopia: [
      [0.56667, 0.43333, 0.00000],
      [0.55833, 0.44167, 0.00000],
      [0.00000, 0.24167, 0.75833]
    ],
    deuteranopia: [
      [0.62500, 0.37500, 0.00000],
      [0.70000, 0.30000, 0.00000],
      [0.00000, 0.30000, 0.70000]
    ],
    tritanopia: [
      [0.95000, 0.05000, 0.00000],
      [0.00000, 0.43333, 0.56667],
      [0.00000, 0.47500, 0.52500]
    ]
  };

  function simulateColorBlindness(hex, mode) {
    var m = CVD_MATRICES[mode || "normal"];
    if (!m || mode === "normal") { return normalizeHex(hex); }
    var rgb = hexToRgb(hex);
    return rgbToHex([
      rgb[0] * m[0][0] + rgb[1] * m[0][1] + rgb[2] * m[0][2],
      rgb[0] * m[1][0] + rgb[1] * m[1][1] + rgb[2] * m[1][2],
      rgb[0] * m[2][0] + rgb[1] * m[2][1] + rgb[2] * m[2][2]
    ]);
  }

  /* ---------- Palette WCAG Audit ---------- */

  function auditPalette(palette) {
    var p = palette || {};
    var surface = normalizeHex(p.surfaceColor, "#14151A");
    var surfaceLight = normalizeHex(p.surfaceLight, "#F8FAFC");
    var primary = normalizeHex(p.primaryColor, "#5E6AD2");
    var secondary = normalizeHex(p.secondaryColor, "#38BDF8");
    var text = normalizeHex(p.textColor, "#F4F5F8");
    var muted = normalizeHex(p.mutedText, "#94A3B8");
    var buttonInk = bestInkFor(primary, 4.5);

    var checks = [
      { id: "textOnSurface",      label: "Body Text on Surface",     fg: text,      bg: surface,      minAA: 4.5, minAAA: 7.0, kind: "text" },
      { id: "mutedOnSurface",     label: "Muted Text on Surface",    fg: muted,     bg: surface,      minAA: 4.5, minAAA: 7.0, kind: "text" },
      { id: "primaryOnSurface",   label: "Primary Accent on Surface",fg: primary,   bg: surface,      minAA: 3.0, minAAA: 4.5, kind: "ui" },
      { id: "inkOnPrimary",       label: "Button Ink on Primary",    fg: buttonInk, bg: primary,      minAA: 4.5, minAAA: 7.0, kind: "text" },
      { id: "secondaryOnSurface", label: "Secondary on Surface",     fg: secondary, bg: surface,      minAA: 3.0, minAAA: 4.5, kind: "ui" },
      { id: "primaryOnLight",     label: "Primary on Light Surface", fg: primary,   bg: surfaceLight, minAA: 3.0, minAAA: 4.5, kind: "ui" }
    ];

    var passedAA = 0, passedAAA = 0;
    var detailed = checks.map(function (c) {
      var ratio = contrastRatio(c.fg, c.bg);
      var grade = wcagGrade(ratio);
      var okAA = ratio >= c.minAA;
      var okAAA = ratio >= c.minAAA;
      if (okAA) { passedAA++; }
      if (okAAA) { passedAAA++; }
      return {
        id: c.id,
        label: c.label,
        fg: c.fg,
        bg: c.bg,
        kind: c.kind,
        minAA: c.minAA,
        minAAA: c.minAAA,
        ratio: ratio,
        grade: grade.label,
        passAA: okAA,
        passAAA: okAAA
      };
    });

    var cvdDistinction = {
      protanopia: Math.round(deltaE(simulateColorBlindness(primary, "protanopia"), simulateColorBlindness(secondary, "protanopia")) * 10) / 10,
      deuteranopia: Math.round(deltaE(simulateColorBlindness(primary, "deuteranopia"), simulateColorBlindness(secondary, "deuteranopia")) * 10) / 10,
      tritanopia: Math.round(deltaE(simulateColorBlindness(primary, "tritanopia"), simulateColorBlindness(secondary, "tritanopia")) * 10) / 10
    };

    var level = passedAAA === checks.length ? "AAA"
      : (passedAA === checks.length ? "AA" : (passedAA >= 4 ? "AA Partial" : "Needs Fix"));

    return {
      checks: detailed,
      passedAA: passedAA,
      passedAAA: passedAAA,
      total: checks.length,
      level: level,
      buttonInk: buttonInk,
      textRatio: detailed[0].ratio,
      accentRatio: detailed[2].ratio,
      cvdDistinction: cvdDistinction
    };
  }

  /* ---------- AE Project Color Analyzer ---------- */

  function classifyRole(hex, sourceHint) {
    var hsl = hexToHsl(hex);
    var lum = relativeLuminance(hex);
    if (sourceHint === "comp-bg") { return "canvas"; }
    if (sourceHint === "control-accent" || sourceHint === "primary") { return "accent"; }
    if (sourceHint === "text-fill") { return "text"; }
    if (hsl[1] >= 28 && hsl[2] >= 18 && hsl[2] <= 84) { return "accent"; }
    if (lum < 0.08 || lum > 0.85) { return sourceHint === "solid" ? "surface" : "neutral"; }
    return hsl[1] >= 16 ? "accent" : "surface";
  }

  function analyzeProjectColors(scan) {
    scan = scan || {};
    var rawSamples = Array.isArray(scan.samples) ? scan.samples.slice() : [];
    if (scan.bgColor) {
      rawSamples.unshift({
        hex: normalizeHex(scan.bgColor, "#11131A"),
        role: "canvas",
        source: "comp-bg",
        layerName: scan.compName || "Composition Background",
        weight: 2.2
      });
    }

    /* Fallback seed when project has no colored layers yet */
    var isEmptyProject = rawSamples.length === 0;
    if (isEmptyProject) {
      rawSamples = [
        { hex: "#14151A", role: "canvas", source: "default", layerName: "Composition Backdrop", weight: 2.0 },
        { hex: "#5E6AD2", role: "accent", source: "default", layerName: "Default Accent", weight: 3.0 },
        { hex: "#F4F5F8", role: "text",   source: "default", layerName: "Default Text", weight: 1.5 }
      ];
    }

    /* Cluster perceptually near-identical colors (deltaE < 10) */
    var clusters = [];
    for (var i = 0; i < rawSamples.length; i++) {
      var s = rawSamples[i];
      if (!s) { continue; }
      var hex = normalizeHex(s.hex || s.rgb, null);
      if (!hex) { continue; }
      var weight = Math.max(0.25, Number(s.weight) || 1);
      var role = s.role || classifyRole(hex, s.source);
      var merged = false;
      for (var j = 0; j < clusters.length; j++) {
        if (deltaE(clusters[j].hex, hex) < 10) {
          clusters[j].weight += weight;
          clusters[j].count += 1;
          if (s.layerName && clusters[j].layers.indexOf(s.layerName) === -1 && clusters[j].layers.length < 4) {
            clusters[j].layers.push(s.layerName);
          }
          if (role === "accent" && clusters[j].role !== "accent") { clusters[j].role = "accent"; }
          merged = true;
          break;
        }
      }
      if (!merged) {
        clusters.push({
          hex: hex,
          hsl: hexToHsl(hex),
          luminance: Math.round(relativeLuminance(hex) * 1000) / 1000,
          role: role,
          source: s.source || "layer",
          weight: weight,
          count: 1,
          layers: s.layerName ? [s.layerName] : []
        });
      }
    }

    clusters.sort(function (a, b) { return b.weight - a.weight; });
    var totalWeight = clusters.reduce(function (acc, c) { return acc + c.weight; }, 0) || 1;
    clusters.forEach(function (c) {
      c.share = Math.round((c.weight / totalWeight) * 100);
    });

    /* Identify canvas / background, dominant accent seed, and text color */
    var canvasCluster = clusters.filter(function (c) { return c.source === "comp-bg" || c.role === "canvas"; })[0] || clusters[0];
    var accentCandidates = clusters.filter(function (c) {
      return c.hsl[1] >= 22 && c.hsl[2] >= 14 && c.hsl[2] <= 88;
    });
    accentCandidates.sort(function (a, b) {
      var scoreA = a.weight * (0.5 + a.hsl[1] / 100) * (a.role === "accent" ? 1.4 : 1);
      var scoreB = b.weight * (0.5 + b.hsl[1] / 100) * (b.role === "accent" ? 1.4 : 1);
      return scoreB - scoreA;
    });

    var seedCluster = accentCandidates[0] || clusters[0];
    var seedHex = seedCluster ? seedCluster.hex : "#5E6AD2";
    /* If the project is strictly monochrome, keep a crisp indigo-slate accent hue derived gently */
    var isMonochrome = accentCandidates.length === 0;
    var canvasHex = canvasCluster ? canvasCluster.hex : "#14151A";
    var projectMode = relativeLuminance(canvasHex) > 0.42 ? "light" : "dark";

    /* Audit existing AE project pairs for accessibility issues */
    var textClusters = clusters.filter(function (c) { return c.role === "text" || c.source === "text-fill"; });
    var projectIssues = [];
    if (textClusters.length) {
      textClusters.forEach(function (tc) {
        var r = contrastRatio(tc.hex, canvasHex);
        if (r < 4.5) {
          projectIssues.push({
            kind: "text",
            fg: tc.hex,
            bg: canvasHex,
            ratio: r,
            message: "Text " + tc.hex + " on backdrop " + canvasHex + " is " + r.toFixed(2) + ":1 (below WCAG AA 4.5:1)"
          });
        }
      });
    }
    if (seedCluster && seedCluster.hex !== canvasHex) {
      var accentR = contrastRatio(seedCluster.hex, canvasHex);
      if (accentR < 3.0) {
        projectIssues.push({
          kind: "accent",
          fg: seedCluster.hex,
          bg: canvasHex,
          ratio: accentR,
          message: "Primary accent " + seedCluster.hex + " on backdrop " + canvasHex + " is " + accentR.toFixed(2) + ":1 (below WCAG UI 3.0:1)"
        });
      }
    }

    return {
      compName: scan.compName || "Active Composition",
      layerCount: Number(scan.layerCount) || rawSamples.length,
      isEmpty: isEmptyProject,
      isMonochrome: isMonochrome,
      projectMode: projectMode,
      canvasHex: canvasHex,
      seedHex: seedHex,
      seedHsl: hexToHsl(seedHex),
      extracted: clusters.slice(0, 8),
      issues: projectIssues,
      projectHealth: projectIssues.length === 0 ? "Passing AA" : (projectIssues.length + " Contrast Warning" + (projectIssues.length === 1 ? "" : "s"))
    };
  }

  /* ---------- Harmony Palette Synthesizer (WCAG AA / AAA) ---------- */

  function shiftHue(hue, deg) { return (((hue + deg) % 360) + 360) % 360; }

  function buildSurfacePair(baseHue, mode) {
    if (mode === "light") {
      return {
        surfaceColor: hslToHex([baseHue, 14, 98]),
        surfaceLight: "#FFFFFF",
        textSeed: hslToHex([baseHue, 24, 11]),
        mutedSeed: hslToHex([baseHue, 14, 38])
      };
    }
    if (mode === "glass") {
      return {
        surfaceColor: hslToHex([baseHue, 24, 11]),
        surfaceLight: hslToHex([baseHue, 20, 97]),
        textSeed: hslToHex([baseHue, 18, 96]),
        mutedSeed: hslToHex([baseHue, 16, 70])
      };
    }
    /* dark */
    return {
      surfaceColor: hslToHex([baseHue, 20, 9]),
      surfaceLight: hslToHex([baseHue, 16, 97]),
      textSeed: hslToHex([baseHue, 14, 96]),
      mutedSeed: hslToHex([baseHue, 14, 68])
    };
  }

  var HARMONY_SPECS = [
    {
      id: "analogous",
      name: "Analogous Flow",
      short: "Analogous",
      tagline: "Cohesive +32° harmonic pair for modern Linear/Stripe product UI.",
      secondaryOffset: 32,
      satBoost: 4,
      radius: 14
    },
    {
      id: "complementary",
      name: "Complementary Contrast",
      short: "Complementary",
      tagline: "Opposing 180° secondary accent for high-intent CTAs and highlights.",
      secondaryOffset: 180,
      satBoost: 6,
      radius: 14
    },
    {
      id: "split-complementary",
      name: "Split-Complementary",
      short: "Split-Comp",
      tagline: "Balanced 150° focal contrast without visual harshness.",
      secondaryOffset: 150,
      satBoost: 2,
      radius: 16
    },
    {
      id: "triadic",
      name: "Triadic Data Suite",
      short: "Triadic",
      tagline: "120° color separation ideal for KPI charts, workflows, and multi-series UI.",
      secondaryOffset: 120,
      satBoost: 8,
      radius: 12
    },
    {
      id: "monochromatic",
      name: "Monochromatic Precision",
      short: "Monochrome",
      tagline: "Single-hue tonal architecture inspired by Apple & Vercel product films.",
      secondaryOffset: 0,
      satBoost: -18,
      radius: 10
    },
    {
      id: "aaa-ultra",
      name: "Ultra Accessible AAA",
      short: "WCAG AAA",
      tagline: "Strict 7:1+ body text and 4.5:1+ accents engineered for maximum broadcast legibility.",
      secondaryOffset: 195,
      satBoost: 0,
      forceAAA: true,
      radius: 12
    }
  ];

  function synthesizeOnePalette(seedHex, spec, opts) {
    opts = opts || {};
    var seed = normalizeHex(seedHex, "#5E6AD2");
    var hsl = hexToHsl(seed);
    var baseHue = hsl[1] < 10 ? 232 : hsl[0];
    var baseSat = hsl[1] < 10 ? 64 : clamp(hsl[1] + (spec.satBoost || 0), 28, 90);
    var mode = (opts.surfaceMode && opts.surfaceMode !== "auto") ? opts.surfaceMode : (opts.detectedMode || "dark");
    var isAAA = !!spec.forceAAA || opts.wcagTarget === "AAA";

    var textMin = isAAA ? 7.2 : 4.8;
    var mutedMin = isAAA ? 7.0 : 4.6;
    var accentMin = isAAA ? 4.6 : 3.4;

    var surfaces = buildSurfacePair(baseHue, mode);
    var surfaceColor = surfaces.surfaceColor;
    var surfaceLight = surfaces.surfaceLight;

    /* Primary & secondary starting hues */
    var primaryLightness = mode === "light" ? clamp(hsl[2], 30, 46) : clamp(hsl[2], 56, 72);
    var primaryRaw = hslToHex([baseHue, baseSat, primaryLightness]);
    var primaryColor = ensureContrast(primaryRaw, surfaceColor, accentMin);

    /* Ensure button ink on primary also meets AA (>= 4.5) */
    var inkRatio = contrastRatio(bestInkFor(primaryColor, 4.5), primaryColor);
    if (inkRatio < 4.5) {
      /* Gently shift primary lightness away from mid-50% gray zone so white or dark ink hits >= 4.5:1 */
      var pHsl = hexToHsl(primaryColor);
      var darkCand = ensureContrast(hslToHex([pHsl[0], pHsl[1], 42]), "#FFFFFF", 4.6, { direction: "darker" });
      var lightCand = ensureContrast(hslToHex([pHsl[0], pHsl[1], 68]), "#0B0D14", 4.6, { direction: "lighter" });
      if (contrastRatio(lightCand, surfaceColor) >= accentMin) { primaryColor = lightCand; }
      else if (contrastRatio(darkCand, surfaceColor) >= accentMin) { primaryColor = darkCand; }
    }

    var secHue = shiftHue(baseHue, spec.secondaryOffset);
    var secSat = spec.id === "monochromatic" ? clamp(baseSat * 0.55, 18, 48) : clamp(baseSat, 42, 88);
    var secLight = spec.id === "monochromatic"
      ? (mode === "light" ? 28 : 80)
      : (mode === "light" ? 36 : 66);
    var secondaryRaw = hslToHex([secHue, secSat, secLight]);
    var secondaryColor = ensureContrast(secondaryRaw, surfaceColor, accentMin);

    var textColor = ensureContrast(surfaces.textSeed, surfaceColor, Math.max(textMin, 10.0));
    var mutedText = ensureContrast(surfaces.mutedSeed, surfaceColor, mutedMin);

    /* Ensure primary also reads clearly on surfaceLight for light-variant templates */
    if (mode === "light" && contrastRatio(primaryColor, surfaceLight) < accentMin) {
      primaryColor = ensureContrast(primaryColor, surfaceLight, accentMin, { direction: "darker" });
    }

    var palette = {
      id: "harmony-" + spec.id + "-" + seed.slice(1).toLowerCase(),
      harmonyId: spec.id,
      harmonyLabel: spec.short,
      name: spec.name,
      tagline: spec.tagline,
      seedHex: seed,
      mode: mode,
      transparent: mode === "glass",
      primaryColor: primaryColor,
      secondaryColor: secondaryColor,
      surfaceColor: surfaceColor,
      surfaceLight: surfaceLight,
      textColor: textColor,
      mutedText: mutedText,
      borderRadius: spec.radius,
      fontFamily: "Plus Jakarta Sans",
      headingFont: "Plus Jakarta Sans",
      bodyFont: "DM Sans",
      swatches: [
        { key: "surfaceColor",   label: "Surface",   hex: surfaceColor },
        { key: "primaryColor",   label: "Primary",   hex: primaryColor },
        { key: "secondaryColor", label: "Secondary", hex: secondaryColor },
        { key: "textColor",      label: "Text",      hex: textColor },
        { key: "mutedText",      label: "Muted",     hex: mutedText }
      ]
    };

    palette.audit = auditPalette(palette);
    return palette;
  }

  function generatePalettes(analysisOrSeed, opts) {
    opts = opts || {};
    var seedHex = typeof analysisOrSeed === "string"
      ? normalizeHex(analysisOrSeed, "#5E6AD2")
      : normalizeHex(analysisOrSeed && analysisOrSeed.seedHex, "#5E6AD2");
    var detectedMode = (analysisOrSeed && typeof analysisOrSeed === "object" && analysisOrSeed.projectMode) || "dark";
    var runOpts = {
      wcagTarget: opts.wcagTarget === "AAA" ? "AAA" : "AA",
      surfaceMode: opts.surfaceMode || "auto",
      detectedMode: detectedMode
    };
    return HARMONY_SPECS.map(function (spec) {
      return synthesizeOnePalette(seedHex, spec, runOpts);
    });
  }

  /* Auto-remediates any user-edited palette to meet AA or AAA cleanly */
  function autoFixPalette(palette, wcagTarget) {
    var p = Object.assign({}, palette);
    var isAAA = wcagTarget === "AAA";
    var textTarget = isAAA ? 7.2 : 4.7;
    var accentTarget = isAAA ? 4.6 : 3.2;
    p.surfaceColor = normalizeHex(p.surfaceColor, "#14151A");
    p.surfaceLight = normalizeHex(p.surfaceLight, "#F8FAFC");
    p.textColor = ensureContrast(p.textColor || "#F4F5F8", p.surfaceColor, Math.max(textTarget, 9.5));
    p.mutedText = ensureContrast(p.mutedText || "#94A3B8", p.surfaceColor, textTarget);
    p.primaryColor = ensureContrast(p.primaryColor || "#5E6AD2", p.surfaceColor, accentTarget);
    p.secondaryColor = ensureContrast(p.secondaryColor || "#38BDF8", p.surfaceColor, accentTarget);
    if (contrastRatio(bestInkFor(p.primaryColor, 4.5), p.primaryColor) < 4.5) {
      var ph = hexToHsl(p.primaryColor);
      var candLight = ensureContrast(hslToHex([ph[0], ph[1], 72]), "#0B0D14", 4.6, { direction: "lighter" });
      var candDark = ensureContrast(hslToHex([ph[0], ph[1], 38]), "#FFFFFF", 4.6, { direction: "darker" });
      if (contrastRatio(candLight, p.surfaceColor) >= accentTarget) { p.primaryColor = candLight; }
      else if (contrastRatio(candDark, p.surfaceColor) >= accentTarget) { p.primaryColor = candDark; }
    }
    p.swatches = [
      { key: "surfaceColor",   label: "Surface",   hex: p.surfaceColor },
      { key: "primaryColor",   label: "Primary",   hex: p.primaryColor },
      { key: "secondaryColor", label: "Secondary", hex: p.secondaryColor },
      { key: "textColor",      label: "Text",      hex: p.textColor },
      { key: "mutedText",      label: "Muted",     hex: p.mutedText }
    ];
    p.audit = auditPalette(p);
    return p;
  }

  /* ---------- Strict ES3 After Effects Swatch & Brand Controls Script ---------- */

  function escEs3(str) {
    return '"' + String(str || "").replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r/g, "\\r").replace(/\n/g, "\\n") + '"';
  }

  function aeRgbLit(hex) {
    var c = hexToAeRgb(hex);
    return "[" + c[0] + ", " + c[1] + ", " + c[2] + "]";
  }

  function buildAeSwatchScript(palette, opts) {
    opts = opts || {};
    var p = autoFixPalette(palette || {}, opts.wcagTarget || "AA");
    var audit = p.audit;
    var lines = [];
    lines.push("/*");
    lines.push(" * MotionForge Color Harmony Palette -> After Effects Swatch Guide & Brand Controls");
    lines.push(" * Palette: " + (p.name || "Accessible SaaS Palette") + " (" + audit.level + " · " + audit.passedAA + "/" + audit.total + " AA)");
    lines.push(" */");
    lines.push("(function () {");
    lines.push("  var comp = app.project ? app.project.activeItem : null;");
    lines.push("  if (!comp || !(comp instanceof CompItem)) {");
    lines.push("    comp = app.project.items.addComp(" + escEs3("MF · " + (p.name || "Color Harmony")) + ", 1920, 1080, 1, 10, 30);");
    lines.push("  }");
    lines.push("  app.beginUndoGroup(" + escEs3("MotionForge: Apply Harmony Palette " + (p.name || "")) + ");");
    lines.push("  try {");
    lines.push("    var ctrl = null, i;");
    lines.push("    for (i = 1; i <= comp.numLayers; i++) {");
    lines.push("      if (comp.layer(i).name === \"CONTROLS\" || comp.layer(i).comment === \"MF_BRAND_CONTROLS\") { ctrl = comp.layer(i); break; }");
    lines.push("    }");
    lines.push("    if (!ctrl) {");
    lines.push("      ctrl = comp.layers.addNull();");
    lines.push("      ctrl.name = \"CONTROLS\";");
    lines.push("      ctrl.guideLayer = true;");
    lines.push("      ctrl.comment = \"MF_BRAND_CONTROLS\";");
    lines.push("    }");
    lines.push("    var fx = ctrl.property(\"ADBE Effect Parade\");");
    lines.push("    function setColorCtrl(name, rgb) {");
    lines.push("      var e = fx.property(name);");
    lines.push("      if (!e) { e = fx.addProperty(\"ADBE Color Control\"); e.name = name; }");
    lines.push("      e.property(1).setValue(rgb);");
    lines.push("    }");
    lines.push("    setColorCtrl(\"Primary Accent\", " + aeRgbLit(p.primaryColor) + ");");
    lines.push("    setColorCtrl(\"Secondary Accent\", " + aeRgbLit(p.secondaryColor) + ");");
    lines.push("    setColorCtrl(\"Surface Dark\", " + aeRgbLit(p.surfaceColor) + ");");
    lines.push("    setColorCtrl(\"Surface Light\", " + aeRgbLit(p.surfaceLight) + ");");
    lines.push("    setColorCtrl(\"Text Primary\", " + aeRgbLit(p.textColor) + ");");
    lines.push("    setColorCtrl(\"Muted Text\", " + aeRgbLit(p.mutedText) + ");");
    lines.push("    var guide = comp.layers.addShape();");
    lines.push("    guide.name = " + escEs3("MF · Palette Guide (" + (p.name || "Harmony") + ")") + ";");
    lines.push("    guide.guideLayer = true;");
    lines.push("    guide.property(\"ADBE Transform Group\").property(\"ADBE Position\").setValue([240, 88]);");
    lines.push("    var contents = guide.property(\"ADBE Root Vectors Group\");");
    var swatches = [
      { label: "Surface", hex: p.surfaceColor },
      { label: "Primary", hex: p.primaryColor },
      { label: "Secondary", hex: p.secondaryColor },
      { label: "Text", hex: p.textColor },
      { label: "Muted", hex: p.mutedText }
    ];
    for (var s = 0; s < swatches.length; s++) {
      var xOff = (s - 2) * 86;
      lines.push("    (function () {");
      lines.push("      var g = contents.addProperty(\"ADBE Vector Group\");");
      lines.push("      g.name = " + escEs3(swatches[s].label + " " + swatches[s].hex) + ";");
      lines.push("      var v = g.property(\"ADBE Vectors Group\");");
      lines.push("      var r = v.addProperty(\"ADBE Vector Shape - Rect\");");
      lines.push("      r.property(\"ADBE Vector Rect Size\").setValue([72, 44]);");
      lines.push("      r.property(\"ADBE Vector Rect Roundness\").setValue(8);");
      lines.push("      var f = v.addProperty(\"ADBE Vector Graphic - Fill\");");
      lines.push("      f.property(\"ADBE Vector Fill Color\").setValue(" + aeRgbLit(swatches[s].hex) + ");");
      lines.push("      g.property(\"ADBE Vector Transform Group\").property(\"ADBE Vector Position\").setValue([" + xOff + ", 0]);");
      lines.push("    })();");
    }
    lines.push("  } finally {");
    lines.push("    app.endUndoGroup();");
    lines.push("  }");
    lines.push("})();");
    return lines.join("\n");
  }

  function exportCssVariables(palette) {
    var p = palette || {};
    return [
      ":root {",
      "  /* MotionForge Color Harmony — " + (p.name || "Accessible Palette") + " */",
      "  --mf-primary: " + normalizeHex(p.primaryColor, "#5E6AD2") + ";",
      "  --mf-secondary: " + normalizeHex(p.secondaryColor, "#38BDF8") + ";",
      "  --mf-surface: " + normalizeHex(p.surfaceColor, "#14151A") + ";",
      "  --mf-surface-light: " + normalizeHex(p.surfaceLight, "#F8FAFC") + ";",
      "  --mf-text: " + normalizeHex(p.textColor, "#F4F5F8") + ";",
      "  --mf-muted: " + normalizeHex(p.mutedText, "#94A3B8") + ";",
      "  --mf-radius: " + (Number(p.borderRadius) || 14) + "px;",
      "}"
    ].join("\n");
  }

  return {
    HARMONY_SPECS: HARMONY_SPECS,
    normalizeHex: normalizeHex,
    hexToRgb: hexToRgb,
    rgbToHex: rgbToHex,
    hexToAeRgb: hexToAeRgb,
    rgbToHsl: rgbToHsl,
    hslToRgb: hslToRgb,
    hexToHsl: hexToHsl,
    hslToHex: hslToHex,
    rgbToLab: rgbToLab,
    deltaE: deltaE,
    relativeLuminance: relativeLuminance,
    contrastRatio: contrastRatio,
    wcagGrade: wcagGrade,
    ensureContrast: ensureContrast,
    bestInkFor: bestInkFor,
    simulateColorBlindness: simulateColorBlindness,
    auditPalette: auditPalette,
    analyzeProjectColors: analyzeProjectColors,
    generatePalettes: generatePalettes,
    autoFixPalette: autoFixPalette,
    buildAeSwatchScript: buildAeSwatchScript,
    exportCssVariables: exportCssVariables
  };
});
