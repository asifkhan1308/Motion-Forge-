/*
 * MotionForge core: SaaS Kit engine — merges the 108-template declarative catalog,
 * brand theme tokens, advanced motion/3D/FX settings, comp resolution presets,
 * sorting/filtering, schema validation, and After Effects payload compilation.
 *
 * Pure JavaScript (UMD): works in CEP, UXP, browsers and Node tests.
 */
(function (root, factory) {
  var api = factory(
    (typeof window !== "undefined" && window.MF && window.MF.saasCatalog) || (typeof require === "function" ? require("./saas-catalog.js") : null),
    (typeof window !== "undefined" && window.MF && window.MF.easing) || (typeof require === "function" ? require("./easing.js") : null),
    (typeof window !== "undefined" && window.MF && window.MF.spring) || (typeof require === "function" ? require("./spring.js") : null),
    (typeof window !== "undefined" && window.MF && window.MF.sequence) || (typeof require === "function" ? require("./sequence.js") : null)
  );
  if (typeof window !== "undefined" && window.document) { window.MF = window.MF || {}; window.MF.saas = api; }
  else if (typeof module === "object" && module.exports) { module.exports = api; }
  else { root.MF = root.MF || {}; root.MF.saas = api; }
})(this, function (catalog, easingMod, springMod, seqMod) {
  "use strict";

  var CATEGORIES = catalog ? catalog.CATEGORIES : [];
  var PRESETS = catalog ? catalog.PRESETS : [];

  /* Composition resolution / aspect ratio presets for AE Project export & stage preview */
  var COMP_PRESETS = [
    { id: "hd-16-9",     label: "16:9 HD (1920×1080)",     width: 1920, height: 1080, aspect: 16 / 9 },
    { id: "uhd-16-9",    label: "4K UHD (3840×2160)",      width: 3840, height: 2160, aspect: 16 / 9 },
    { id: "vertical-9",  label: "9:16 Vertical (1080×1920)", width: 1080, height: 1920, aspect: 9 / 16 },
    { id: "square-1-1",  label: "1:1 Square (1080×1080)",  width: 1080, height: 1080, aspect: 1 }
  ];

  /* Never linear: curated non-linear motion profiles for SaaS product videos. */
  var EASING_PROFILES = [
    { id: "snappy-spring", label: "Snappy Spring", kind: "spring", curve: [0.16, 1, 0.3, 1], spring: { duration: 0.45, bounce: 0.16 } },
    { id: "smooth-ease",   label: "Smooth Ease",   kind: "bezier", curve: [0.16, 1, 0.3, 1] },
    { id: "apple-focus",   label: "Apple Resolve", kind: "bezier", curve: [0.22, 1, 0.36, 1] },
    { id: "bouncy",        label: "Bouncy",        kind: "spring", curve: [0.34, 1.38, 0.64, 1], spring: { duration: 0.55, bounce: 0.36 } },
    { id: "elastic-pop",   label: "Elastic Pop",   kind: "spring", curve: [0.28, 1.52, 0.54, 1], spring: { duration: 0.6, bounce: 0.48 } },
    { id: "crisp-exit",    label: "Crisp Exit",    kind: "bezier", curve: [0.7, 0, 0.84, 0] },
    { id: "custom",        label: "Custom Cubic-Bezier", kind: "bezier", curve: [0.16, 1, 0.3, 1] }
  ];

  var THEME_MODES = [
    { id: "dark",      label: "Dark Mode" },
    { id: "light",     label: "Light Mode" },
    { id: "glass",     label: "Frosted Glass" },
    { id: "brutalist", label: "High-Contrast Brutalist" }
  ];

  /* One-click Global Brand Kit presets synced across every template and AE project. */
  var BRAND_THEMES = [
    { id: "linear-obsidian", name: "Linear Obsidian", primaryColor: "#5E6AD2", secondaryColor: "#38BDF8", surfaceColor: "#14151A", surfaceLight: "#F8FAFC", textColor: "#F4F5F8", mutedText: "#94A3B8", borderRadius: 14, fontFamily: "Plus Jakarta Sans", headingFont: "Plus Jakarta Sans", bodyFont: "DM Sans", mode: "dark" },
    { id: "stripe-indigo",   name: "Stripe Indigo",   primaryColor: "#635BFF", secondaryColor: "#00D4FF", surfaceColor: "#0F172A", surfaceLight: "#FFFFFF", textColor: "#F8FAFC", mutedText: "#94A3B8", borderRadius: 16, fontFamily: "Plus Jakarta Sans", headingFont: "Plus Jakarta Sans", bodyFont: "DM Sans", mode: "glass" },
    { id: "vercel-mono",     name: "Vercel Mono",     primaryColor: "#EDEDED", secondaryColor: "#71717A", surfaceColor: "#0B0B0C", surfaceLight: "#FAFAFA", textColor: "#FAFAFA", mutedText: "#A1A1AA", borderRadius: 10, fontFamily: "Plus Jakarta Sans", headingFont: "Plus Jakarta Sans", bodyFont: "JetBrains Mono", mode: "dark" },
    { id: "apple-alabaster", name: "Apple Light",     primaryColor: "#0071E3", secondaryColor: "#34C759", surfaceColor: "#FFFFFF", surfaceLight: "#FFFFFF", textColor: "#1D1D1F", mutedText: "#6E6E73", borderRadius: 18, fontFamily: "Plus Jakarta Sans", headingFont: "SF Pro Display", bodyFont: "Plus Jakarta Sans", mode: "light" },
    { id: "emerald-pulse",   name: "Supabase Green",  primaryColor: "#3ECF8E", secondaryColor: "#22D3EE", surfaceColor: "#111615", surfaceLight: "#F2FBF7", textColor: "#F2FBF7", mutedText: "#86A69B", borderRadius: 12, fontFamily: "Plus Jakarta Sans", headingFont: "Plus Jakarta Sans", bodyFont: "JetBrains Mono", mode: "dark" },
    { id: "crystal-alpha",   name: "Crystal Alpha",   primaryColor: "#38BDF8", secondaryColor: "#818CF8", surfaceColor: "#141824", surfaceLight: "#F8FAFC", textColor: "#F8FAFC", mutedText: "#94A3B8", borderRadius: 16, fontFamily: "Plus Jakarta Sans", headingFont: "Plus Jakarta Sans", bodyFont: "DM Sans", mode: "glass", transparent: true },
    { id: "webwrapped-pop",  name: "WebWrapped Pop",  primaryColor: "#7A2BFF", secondaryColor: "#C8FF1F", surfaceColor: "#0B0B0F", surfaceLight: "#F4F1EA", textColor: "#F4F1EA", mutedText: "#A1A1AA", borderRadius: 12, fontFamily: "Archivo",           headingFont: "Archivo",           bodyFont: "Plus Jakarta Sans", mode: "dark" },
    { id: "brutalist-volt",  name: "Brutalist Volt",  primaryColor: "#E3A857", secondaryColor: "#F43F5E", surfaceColor: "#121212", surfaceLight: "#FFFFFF", textColor: "#FFFFFF", mutedText: "#A3A3A3", borderRadius: 2,  fontFamily: "JetBrains Mono",    headingFont: "JetBrains Mono",    bodyFont: "Plus Jakarta Sans", mode: "brutalist" }
  ];

  var FONT_FAMILIES = [
    "Archivo",
    "Plus Jakarta Sans",
    "DM Sans",
    "Manrope",
    "SF Pro Display",
    "JetBrains Mono"
  ];

  var DEFAULT_CSV = "Jan, 38\nFeb, 52\nMar, 49\nApr, 74\nMay, 68\nJun, 92\nJul, 118";

  function clone(obj) { return JSON.parse(JSON.stringify(obj)); }

  function getPreset(id, extraPresets) {
    var list = PRESETS.concat(extraPresets || []), i;
    for (i = 0; i < list.length; i++) {
      if (list[i].id === id) { return list[i]; }
    }
    return null;
  }

  function defaultBrandTheme() { return clone(BRAND_THEMES[0]); }

  /* Parses pasted CSV ("Label, Value") or JSON (array of numbers or {label, value}) for Charts & KPIs. */
  function parseChartData(raw) {
    if (!raw || typeof raw !== "string") { return []; }
    var text = raw.trim();
    if (!text) { return []; }
    if (text[0] === "[" || text[0] === "{") {
      try {
        var parsed = JSON.parse(text);
        var arr = Array.isArray(parsed) ? parsed : (parsed.data || parsed.rows || []);
        if (Array.isArray(arr)) {
          return arr.map(function (item, idx) {
            if (typeof item === "number") { return { label: "P" + (idx + 1), value: item }; }
            if (item && typeof item === "object") {
              return { label: String(item.label || item.name || item.x || ("P" + (idx + 1))), value: Number(item.value != null ? item.value : (item.y || 0)) || 0 };
            }
            return null;
          }).filter(Boolean).slice(0, 12);
        }
      } catch (e) { /* fall through to CSV parser */ }
    }
    var lines = text.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    var out = [];
    for (var i = 0; i < lines.length && out.length < 12; i++) {
      var cols = lines[i].split(/[,\t;]+/).map(function (s) { return s.trim(); });
      if (cols.length >= 2) {
        var v = parseFloat(cols[1].replace(/[^0-9.\-]/g, ""));
        if (isFinite(v)) { out.push({ label: cols[0].slice(0, 14), value: v }); }
      } else if (cols.length === 1) {
        var v1 = parseFloat(cols[0].replace(/[^0-9.\-]/g, ""));
        if (isFinite(v1)) { out.push({ label: "P" + (out.length + 1), value: v1 }); }
      }
    }
    return out;
  }

  function defaultSettings(preset, brand) {
    brand = brand || defaultBrandTheme();
    var ctrl = {}, i, c;
    for (i = 0; i < (preset.controls || []).length; i++) {
      c = preset.controls[i];
      ctrl[c.key] = c.default;
    }
    if (ctrl.borderRadius == null) { ctrl.borderRadius = brand.borderRadius; }
    if (ctrl.theme == null) { ctrl.theme = brand.mode; }
    return {
      /* Timing & Responsive Design – Time */
      duration: preset.defaultDuration || 0.8,
      speedPct: 100,
      delay: 0,
      holdTime: 0.6,
      speedDirection: "in",       /* "in" | "out" | "in-out" */
      loopMode: preset.loopDefault ? "loop" : "none", /* "none" | "loop" | "ping-pong" */
      loop: !!preset.loopDefault,
      responsiveTime: true,       /* Marker-driven Protected Regions */
      /* Motion & Physics */
      easingProfile: preset.easingProfile || "smooth-ease",
      curve: (preset.easing || [0.16, 1, 0.3, 1]).slice(),
      overshoot: preset.overshoot != null ? preset.overshoot : 2,
      anticipation: false,
      intensity: 1.0,
      stagger: ctrl.stagger != null ? ctrl.stagger : 0.06,
      staggerFrames: 2,
      staggerOrder: "forward",    /* "forward" | "reverse" | "center" | "random" */
      springStiffness: 220,
      springDamping: 20,
      springMass: 1.0,
      /* 3D Perspective, Camera Rig & Style */
      perspective: 900,
      tiltX: ctrl.tiltX != null ? ctrl.tiltX : 0,
      tiltY: ctrl.tiltY != null ? ctrl.tiltY : 0,
      rotateZ: 0,
      dofEnabled: false,
      autoFloat: preset.id === "ui-isometric-float" || preset.id === "cam-dof-3d-rig",
      cursorTrack: preset.id === "cam-dof-3d-rig",
      borderRadius: ctrl.borderRadius != null ? ctrl.borderRadius : brand.borderRadius,
      borderWidth: brand.mode === "brutalist" ? 2 : 1,
      shadowSoftness: brand.mode === "brutalist" ? 0 : 24,
      glowIntensity: 10,
      glassBlur: brand.mode === "glass",
      glassBlurPx: brand.mode === "glass" ? 16 : 0,
      surfaceOpacity: brand.transparent ? 0.48 : (brand.mode === "glass" ? 0.66 : 0.94),
      transparentBg: !!brand.transparent,
      blendMode: "normal",        /* "normal" | "screen" | "lighten" | "overlay" */
      motionBlur: preset.type === "transition",
      shutterAngle: 180,
      vignetteFX: false,
      grainFX: false,
      /* Rigging, SFX, Auto-Resize & CSV Data Binding */
      autoResize: preset.autoResize !== false,
      includeSFX: preset.category === "sound-sfx",
      linkBrandRig: true,
      csvData: preset.supportsCsv ? DEFAULT_CSV : "",
      /* Brand & Dynamic Controls */
      brand: clone(brand),
      controls: ctrl
    };
  }

  /* ---------- Physics / Easing Evaluator ---------- */

  function evaluateProgress(settings, u) {
    if (u <= 0) { return 0; }
    if (u >= 1) { return 1; }
    var profId = settings.easingProfile || "smooth-ease";
    var curve = settings.curve || [0.16, 1, 0.3, 1];
    var dir = settings.speedDirection || "in";

    if (dir === "out" && easingMod && easingMod.reverse) {
      curve = easingMod.reverse(curve);
    }

    var p;
    if ((profId === "snappy-spring" || profId === "bouncy" || profId === "elastic-pop") && springMod) {
      var bounce = profId === "elastic-pop" ? 0.46 : (profId === "bouncy" ? 0.34 : 0.14);
      bounce = Math.min(0.75, Math.max(0, bounce + (Number(settings.overshoot) || 0) * 0.035));
      var phys = springMod.fromPerceptual({
        duration: Math.max(0.2, Number(settings.duration) || 0.8),
        bounce: bounce,
        mass: Number(settings.springMass) || 1
      });
      var tSpan = Math.max(0.25, springMod.settleTime(phys, 0));
      p = springMod.progress(phys, 0, u * tSpan);
      if (dir === "out") { p = 1 - springMod.progress(phys, 0, (1 - u) * tSpan); }
    } else if (easingMod) {
      var fn = easingMod.cubicBezier(curve[0], curve[1], curve[2], curve[3]);
      p = fn(u);
      var ov = Math.max(0, Math.min(10, Number(settings.overshoot) || 0)) / 100;
      if (ov > 0 && p > 0.35 && p < 1) {
        p += Math.sin((p - 0.35) / 0.65 * Math.PI) * ov;
      }
    } else {
      p = 1 - Math.pow(1 - u, 3);
    }

    if (settings.anticipation && u < 0.2) {
      p -= Math.sin((u / 0.2) * Math.PI) * 0.08;
    }
    return p;
  }

  /* ---------- Declarative JSON Schema Validation ---------- */

  var VALID_TYPES = { component: true, modifier: true, transition: true };
  var VALID_CTRL_TYPES = { slider: true, select: true, text: true, toggle: true, color: true };

  function validatePreset(p) {
    var errors = [], i, c;
    if (!p || typeof p !== "object") { return { ok: false, errors: ["Preset must be a JSON object."] }; }
    if (typeof p.id !== "string" || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(p.id)) {
      errors.push("id must be 1-64 lowercase letters, digits or hyphens.");
    }
    if (typeof p.name !== "string" || !p.name.trim() || p.name.length > 60) {
      errors.push("name must be 1-60 characters.");
    }
    if (typeof p.category !== "string" || !p.category.trim()) {
      errors.push("category is required.");
    }
    if (!VALID_TYPES[p.type]) {
      errors.push("type must be component, modifier, or transition.");
    }
    if (typeof p.defaultDuration !== "number" || !isFinite(p.defaultDuration) || p.defaultDuration < 0.05 || p.defaultDuration > 15) {
      errors.push("defaultDuration must be between 0.05 and 15 seconds.");
    }
    if (!(p.easing instanceof Array) || p.easing.length !== 4) {
      errors.push("easing must be [x1, y1, x2, y2].");
    }
    if (p.controls != null) {
      if (!(p.controls instanceof Array)) { errors.push("controls must be an array."); }
      else {
        for (i = 0; i < p.controls.length; i++) {
          c = p.controls[i];
          if (!c || typeof c.key !== "string" || !VALID_CTRL_TYPES[c.type]) {
            errors.push("control[" + i + "] requires valid key and type.");
          }
        }
      }
    }
    return { ok: errors.length === 0, errors: errors };
  }

  /* ---------- After Effects Host Payload Compiler ---------- */

  function hexToRgb01(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || "").trim());
    if (!m) { return [0.37, 0.42, 0.82]; }
    var n = parseInt(m[1], 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function resolveExprValue(spec, settings) {
    if (typeof spec === "number") { return spec; }
    if (typeof spec === "string" && spec.indexOf("ctrl.") === 0) {
      var rest = spec.slice(5);
      var mul = 1;
      if (rest.indexOf("*") >= 0) {
        var parts = rest.split("*");
        rest = parts[0].trim();
        mul = parseFloat(parts[1]) || 1;
      }
      var v = settings.controls && settings.controls[rest] != null ? settings.controls[rest] : settings[rest];
      return (Number(v) || 0) * mul;
    }
    return Number(spec) || 0;
  }

  function buildApplyPayload(preset, settings, dropOpts) {
    dropOpts = dropOpts || {};
    var dur = Math.max(0.1, Number(settings.duration) || preset.defaultDuration || 0.8);
    var delay = Math.max(0, Number(settings.delay) || 0);
    var startTime = Math.max(0, (Number(dropOpts.startTime) || 0) + delay);
    var curve = (settings.curve || preset.easing || [0.16, 1, 0.3, 1]).slice();
    if (settings.speedDirection === "out" && easingMod && easingMod.reverse) {
      curve = easingMod.reverse(curve);
    }

    var intensity = Math.max(0.1, Math.min(2.5, Number(settings.intensity) || 1));
    var kf = preset.keyframes || {};
    var tr = kf.tracks || {};
    var mode = dropOpts.mode || (preset.type === "modifier" ? "modifier" : "component");
    var brand = settings.brand || defaultBrandTheme();
    var ctrl = settings.controls || {};

    var headline = ctrl.headline || ctrl.metricLabel || ctrl.toastTitle || ctrl.buttonLabel || ctrl.promptText || ctrl.urlText || ctrl.proPrice || preset.name;
    var subtext = ctrl.toastSub || ctrl.kpiTrend || ctrl.statusLabel || ctrl.wordsList || ctrl.subtext || "";

    var tracks = [];
    function addTrack(propName, fromVal, toVal, spatial) {
      var delta = typeof fromVal === "number"
        ? toVal - fromVal
        : toVal.map(function (v, idx) { return v - fromVal[idx]; });
      var ease = easingMod ? easingMod.toAeEase(curve, delta, dur, !!spatial) : { outEase: [{ speed: 0, influence: 16 }], inEase: [{ speed: 0, influence: 70 }] };
      tracks.push({
        prop: propName,
        spatial: !!spatial,
        from: fromVal,
        to: toVal,
        t0: startTime,
        t1: startTime + dur,
        outEase: ease.outEase,
        inEase: ease.inEase
      });
    }

    if (tr.opacity) { addTrack("opacity", tr.opacity.from, tr.opacity.to, false); }
    if (tr.scale) {
      var sf = tr.scale.from.map(function (v) { return resolveExprValue(v, settings); });
      var st = tr.scale.to.map(function (v) { return resolveExprValue(v, settings); });
      var ov = Math.max(0, Math.min(10, Number(settings.overshoot) || 0));
      addTrack("scale", sf, st, false);
      if (ov > 0 && st.length >= 2) { tracks[tracks.length - 1].overshoot = ov; }
    }
    if (tr.positionX || tr.positionY) {
      var dx0 = tr.positionX ? resolveExprValue(tr.positionX.offsetFrom, settings) * intensity : 0;
      var dx1 = tr.positionX ? resolveExprValue(tr.positionX.offsetTo, settings) * intensity : 0;
      var dy0 = tr.positionY ? resolveExprValue(tr.positionY.offsetFrom, settings) * intensity : 0;
      var dy1 = tr.positionY ? resolveExprValue(tr.positionY.offsetTo, settings) * intensity : 0;
      addTrack("positionOffset", [dx0, dy0], [dx1, dy1], true);
    }
    var rxFrom = tr.rotateX ? resolveExprValue(tr.rotateX.from, settings) : Number(settings.tiltX) || 0;
    var rxTo   = tr.rotateX ? resolveExprValue(tr.rotateX.to, settings)   : 0;
    var ryFrom = tr.rotateY ? resolveExprValue(tr.rotateY.from, settings) : Number(settings.tiltY) || 0;
    var ryTo   = tr.rotateY ? resolveExprValue(tr.rotateY.to, settings)   : 0;
    var rzFrom = Number(settings.rotateZ) || 0;
    if (Math.abs(rxFrom - rxTo) > 0.01) { addTrack("rotateX", rxFrom * intensity, rxTo, false); }
    if (Math.abs(ryFrom - ryTo) > 0.01) { addTrack("rotateY", ryFrom * intensity, ryTo, false); }
    if (Math.abs(rzFrom) > 0.01) { addTrack("rotateZ", rzFrom * intensity, 0, false); }
    if (tr.blur) {
      var bFrom = resolveExprValue(tr.blur.from, settings) * intensity;
      addTrack("blur", bFrom, resolveExprValue(tr.blur.to, settings), false);
    }

    var use3D = !!(kf.threeD || Math.abs(rxFrom) > 0.01 || Math.abs(ryFrom) > 0.01 || settings.dofEnabled || settings.cursorTrack);
    var parsedData = settings.csvData ? parseChartData(settings.csvData) : [];
    var speedPct = Math.max(25, Math.min(300, Number(settings.speedPct) || 100));

    return {
      presetId: preset.id,
      presetName: preset.name,
      category: preset.category,
      presetType: preset.type,
      aeType: preset.aeType || (preset.type === "component" ? "comp" : preset.type),
      style: preset.style || "SaaS",
      aepPath: preset.aepPath || ("templates/" + preset.category + "/" + preset.id + ".aep"),
      sfxPath: preset.sfxPath || "sfx/pop-chime.wav",
      sfxKind: preset.sfxKind || "pop",
      includeSFX: !!settings.includeSFX,
      engineMode: dropOpts.engineMode || "procedural",
      mode: mode,
      targetLayerIndex: dropOpts.targetLayerIndex || null,
      startTime: startTime,
      duration: Math.round((dur * (100 / speedPct)) * 1000) / 1000,
      speedPct: speedPct,
      holdTime: Number(settings.holdTime) || 0.6,
      responsiveTime: settings.responsiveTime !== false,
      autoResize: settings.autoResize !== false,
      snapMode: dropOpts.snapMode || "playhead",
      threeD: use3D,
      dofEnabled: !!settings.dofEnabled,
      autoFloat: !!settings.autoFloat,
      cursorTrack: !!settings.cursorTrack,
      motionBlur: !!settings.motionBlur,
      shutterAngle: Number(settings.shutterAngle) || 180,
      glassBlur: !!settings.glassBlur,
      glassBlurPx: Number(settings.glassBlurPx != null ? settings.glassBlurPx : (settings.glassBlur ? 16 : 0)),
      surfaceOpacity: Number(settings.surfaceOpacity != null ? settings.surfaceOpacity : 0.94),
      transparentBg: !!settings.transparentBg,
      blendMode: settings.blendMode || "normal",
      shadowSoftness: Number(settings.shadowSoftness) != null ? Number(settings.shadowSoftness) : 24,
      glowIntensity: Number(settings.glowIntensity) || 10,
      borderWidth: Number(settings.borderWidth) || 1,
      borderRadius: Number(settings.borderRadius) != null ? Number(settings.borderRadius) : (brand.borderRadius || 14),
      loop: !!settings.loop || settings.loopMode === "loop" || settings.loopMode === "ping-pong",
      loopMode: settings.loopMode || (settings.loop ? "loop" : "none"),
      linkBrandRig: settings.linkBrandRig !== false,
      layerKind: kf.aeLayerKind || "shape-window",
      dimensions: kf.dimensions || [720, 420],
      headline: headline,
      subtext: subtext,
      parsedData: parsedData,
      colors: {
        primary: hexToRgb01(brand.primaryColor),
        secondary: hexToRgb01(brand.secondaryColor || "#38BDF8"),
        surface: hexToRgb01(brand.surfaceColor),
        surfaceLight: hexToRgb01(brand.surfaceLight || "#FFFFFF"),
        text: hexToRgb01(brand.textColor),
        muted: hexToRgb01(brand.mutedText || "#94A3B8"),
        primaryHex: brand.primaryColor,
        secondaryHex: brand.secondaryColor || "#38BDF8",
        surfaceHex: brand.surfaceColor,
        textHex: brand.textColor,
        mode: brand.mode || "dark"
      },
      fontFamily: brand.fontFamily || brand.headingFont || "Plus Jakarta Sans",
      headingFont: brand.headingFont || brand.fontFamily || "Plus Jakarta Sans",
      bodyFont: brand.bodyFont || brand.fontFamily || "DM Sans",
      tracks: tracks,
      meta: { presetId: preset.id, settings: clone(settings) }
    };
  }

  /* Exports the declarative manifest.json schema for all 114+ templates. */
  function exportManifest(extraPresets) {
    var all = PRESETS.concat(extraPresets || []);
    return {
      schemaVersion: 2,
      name: "SaaS Kit",
      count: all.length,
      categories: CATEGORIES,
      templates: all.map(function (p) {
        var textFields = [], colors = ["primaryAccent", "surfaceBg"], sliders = ["cornerRadius", "tilt3D"], toggles = ["darkMode", "enableSFX"];
        (p.controls || []).forEach(function (c) {
          if (c.type === "text") { textFields.push(c.key); }
          else if (c.type === "slider") { sliders.push(c.key); }
          else if (c.type === "toggle") { toggles.push(c.key); }
        });
        return {
          id: p.id,
          name: p.name,
          category: p.category,
          type: p.aeType || (p.type === "component" ? "comp" : p.type),
          aepPath: p.aepPath,
          previewPath: p.previewPath,
          sfxPath: p.sfxPath,
          aspectRatios: p.aspectRatios || ["16:9", "9:16", "1:1"],
          tags: p.tags || [],
          controls: {
            textFields: textFields,
            colors: colors,
            sliders: sliders,
            toggles: toggles
          }
        };
      })
    };
  }

  /* ---------- Search, Category, Popular & Sorting ---------- */

  function filterPresets(allPresets, opts) {
    opts = opts || {};
    var q = String(opts.query || "").trim().toLowerCase();
    var cat = opts.category || "all";
    var type = opts.type || "all";
    var sortBy = opts.sort || "popular";
    var favs = opts.favorites || {};
    var recents = opts.recents || [];

    var list = allPresets.slice();
    if (cat === "popular") {
      list = list.filter(function (p) { return !!p.popular; });
    } else if (cat === "favorites") {
      list = list.filter(function (p) { return !!favs[p.id]; });
    } else if (cat === "recent") {
      var order = {};
      recents.forEach(function (id, idx) { order[id] = idx; });
      list = list.filter(function (p) { return order[p.id] != null; })
        .sort(function (a, b) { return order[a.id] - order[b.id]; });
    } else if (cat !== "all") {
      list = list.filter(function (p) { return p.category === cat; });
    }

    if (type !== "all") {
      list = list.filter(function (p) { return p.type === type; });
    }

    if (q) {
      list = list.filter(function (p) {
        var hay = (p.name + " " + (p.description || "") + " " + p.category + " " + p.type + " " + (p.style || "") + " " + (p.tags || []).join(" ")).toLowerCase();
        return hay.indexOf(q) >= 0;
      });
    }

    if (cat !== "recent") {
      if (sortBy === "popular") {
        list.sort(function (a, b) { return (b.popular ? 1 : 0) - (a.popular ? 1 : 0); });
      } else if (sortBy === "name") {
        list.sort(function (a, b) { return a.name.localeCompare(b.name); });
      } else if (sortBy === "duration") {
        list.sort(function (a, b) { return (a.defaultDuration || 0) - (b.defaultDuration || 0); });
      } else if (sortBy === "category") {
        list.sort(function (a, b) { return a.category.localeCompare(b.category) || a.name.localeCompare(b.name); });
      }
    }

    return list;
  }

  function staggerOffsets(count, stagger, order) {
    if (seqMod && seqMod.offsets) {
      return seqMod.offsets(count, { stagger: stagger || 0.06, order: order || "forward" });
    }
    var out = [], i;
    for (i = 0; i < count; i++) { out.push(i * (stagger || 0.06)); }
    return out;
  }

  return {
    CATEGORIES: CATEGORIES,
    COMP_PRESETS: COMP_PRESETS,
    EASING_PROFILES: EASING_PROFILES,
    THEME_MODES: THEME_MODES,
    BRAND_THEMES: BRAND_THEMES,
    FONT_FAMILIES: FONT_FAMILIES,
    PRESETS: PRESETS,
    getPreset: getPreset,
    defaultBrandTheme: defaultBrandTheme,
    defaultSettings: defaultSettings,
    parseChartData: parseChartData,
    evaluateProgress: evaluateProgress,
    validatePreset: validatePreset,
    buildApplyPayload: buildApplyPayload,
    exportManifest: exportManifest,
    filterPresets: filterPresets,
    staggerOffsets: staggerOffsets,
    hexToRgb01: hexToRgb01
  };
});
