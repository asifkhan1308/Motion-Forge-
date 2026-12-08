/*
 * MotionForge core: Mixed-Media Promo Reel Engine ("WebWrapped × Pixflow").
 *
 * Encodes the 13-beat 60fps/12fps dual-framerate mixed-media SaaS promo film
 * ("WebWrapped — Your internet has a plot."), its color-blocked brand palette,
 * alternating optical/kinetic transition grammar, condensed video-gen prompts
 * (Higgsfield / Runway / Kling), and a strict-ES3 After Effects Master Comp
 * (.jsx -> .aep) generator complete with top Optical Texture Stack adjustment
 * layers and targeted posterizeTime(12) expressions.
 *
 * Pure JavaScript (UMD): works in CEP, UXP, browsers, and Node tests.
 */
(function (root, factory) {
  var api = factory();
  if (typeof window !== "undefined" && window.document) { window.MF = window.MF || {}; window.MF.mixedMedia = api; }
  else if (typeof module === "object" && module.exports) { module.exports = api; }
  else { root.MF = root.MF || {}; root.MF.mixedMedia = api; }
})(this, function () {
  "use strict";

  var PALETTE = {
    purple:    "#7A2BFF",
    lime:      "#C8FF1F",
    pink:      "#FF3D9A",
    tangerine: "#FF7A1A",
    blue:      "#1E2BFF",
    yellow:    "#FFE01A",
    ink:       "#0B0B0F",
    paper:     "#F4F1EA"
  };

  var REEL_BRAND = {
    id: "webwrapped-pop",
    name: "WebWrapped Pop",
    primaryColor: "#7A2BFF",
    secondaryColor: "#C8FF1F",
    surfaceColor: "#0B0B0F",
    surfaceLight: "#F4F1EA",
    textColor: "#F4F1EA",
    mutedText: "#A1A1AA",
    borderRadius: 12,
    fontFamily: "Archivo",
    headingFont: "Archivo",
    bodyFont: "Plus Jakarta Sans",
    mode: "dark"
  };

  /*
   * 13 beats strictly alternating optical cuts and kinetic wipes so no two
   * consecutive transitions reuse the same mechanic.
   */
  var BEATS = [
    {
      num: "01",
      id: "mm-01-fluted-hook",
      name: "01 · Hook — Fluted Glass Card",
      shortTitle: "Hook",
      duration: 2.6,
      bgHex: PALETTE.ink,
      accentHex: PALETTE.purple,
      secondaryHex: PALETTE.lime,
      textHex: PALETTE.paper,
      treatment: "Minimal Card Slideshow + Fluted Glass Effect",
      transitionClass: "optical",
      transitionName: "Fluted Glass Slide",
      dualFps: false,
      sfxKind: "whoosh",
      voiceover: "Your music app knows what you listen to.",
      headline: "MUSIC APP",
      subcopy: "NOW PLAYING · 482 MIN",
      videoGenPrompt: "60fps high-craft minimal SaaS motion design on deep ink black (#0b0b0f). Sleek floating audio player card with subtle animated equalizer waveform sliding behind a vertical strip of vertical ribbed fluted refraction glass. Heavy Archivo Black typography 'MUSIC APP' rises cleanly from baseline mask. Fine 35mm film grain, razor-sharp matte drop shadow, zero people, zero neon cyberpunk."
    },
    {
      num: "02",
      id: "mm-02-fisheye-ransom",
      name: "02 · Pivot — Fisheye & Ransom Collage",
      shortTitle: "Pivot",
      duration: 2.8,
      bgHex: PALETTE.lime,
      accentHex: PALETTE.ink,
      secondaryHex: PALETTE.purple,
      textHex: PALETTE.ink,
      treatment: "Fish Eye Lens + Ransom Letters Collage",
      transitionClass: "kinetic",
      transitionName: "35mm Film-Burn Flash",
      dualFps: true,
      sfxKind: "glitch",
      voiceover: "Your browser? It knows what you were up to.",
      headline: "UP TO",
      subcopy: "47 OPEN TABS · 02:14 AM",
      videoGenPrompt: "Hard 35mm film-burn flash cut into vibrant acid lime (#c8ff1f). Subtle fisheye barrel warp pulls a dense stack of crisp minimal browser tabs toward camera. Stop-motion 12fps magazine cutout ransom letters spelling 'UP TO' slam center-frame with choppy collage jitter against 60fps UI motion. Crisp matte ink shadows (#0b0b0f), fine grain, zero stock people."
    },
    {
      num: "03",
      id: "mm-03-brush-reveal",
      name: "03 · Reveal — Brush Wipe & Bold Title",
      shortTitle: "Reveal",
      duration: 2.2,
      bgHex: PALETTE.purple,
      accentHex: PALETTE.lime,
      secondaryHex: PALETTE.paper,
      textHex: PALETTE.paper,
      treatment: "Brush Stroke Transition + American Bold Titles",
      transitionClass: "optical",
      transitionName: "12fps Brush Wipe + RGB Split",
      dualFps: true,
      sfxKind: "subdrop",
      voiceover: "This is WebWrapped.",
      headline: "WEBWRAPPED",
      subcopy: "YOUR INTERNET HAS A PLOT",
      videoGenPrompt: "Expressive 12fps animated ink paint brush-stroke wipe clears the frame into full-bleed electric purple (#7a2bff). Edge-to-edge Archivo Extra-Expanded 900 typography 'WEBWRAPPED' slams in with a tight 1.5px horizontal RGB chromatic aberration settle and crisp acid lime (#c8ff1f) accent bar. Flagship editorial motion-design reel polish."
    },
    {
      num: "04",
      id: "mm-04-momentum-film",
      name: "04 · Story — Momentum 35mm Contact Sheet",
      shortTitle: "Story",
      duration: 3.4,
      bgHex: PALETTE.ink,
      accentHex: PALETTE.yellow,
      secondaryHex: PALETTE.lime,
      textHex: PALETTE.paper,
      treatment: "Momentum Slideshow Pack + Kodak/Fuji Film Frames",
      transitionClass: "kinetic",
      transitionName: "Whip-Pan Film Strip",
      dualFps: false,
      sfxKind: "tick",
      voiceover: "Your browsing history, turned into a 12-slide documentary about your life choices.",
      headline: "4,812 VISITS",
      subcopy: "KODAK 400TX · SLIDE 02 / 12",
      videoGenPrompt: "High-velocity 60fps whip-pan across a horizontal 12-slide reel framed as perforated Kodak/Fuji 35mm film contact sheets with glowing sprocket holes and amber frame numbers. Camera brakes with reverse optics bulge onto Slide 02 displaying bold odometer count-up '4,812 VISITS' on deep ink (#0b0b0f) with acid lime accents."
    },
    {
      num: "05",
      id: "mm-05-crt-alter-ego",
      name: "05 · Alter Ego — CRT Phosphor Typography",
      shortTitle: "Alter Ego",
      duration: 2.8,
      bgHex: PALETTE.pink,
      accentHex: PALETTE.ink,
      secondaryHex: PALETTE.yellow,
      textHex: PALETTE.paper,
      treatment: "CRT Typography Scene + Bold Brand Identity",
      transitionClass: "optical",
      transitionName: "Phosphor Scanline Glitch",
      dualFps: false,
      sfxKind: "glitch",
      voiceover: "Meet your internet alter ego.",
      headline: "THE MIDNIGHT PHILOSOPHER",
      subcopy: "65% DEEP DIVE · 35% SPIRAL",
      videoGenPrompt: "Fast CRT phosphor scanline glitch into full-bleed hot pink (#ff3d9a). Curved retro monitor scanlines briefly bloom over heavy 'THE MIDNIGHT PHILOSOPHER' title before snapping flat and razor-sharp. Two tactile ink & bright yellow (#ffe01a) percentage bars (65% / 35%) spring outward cleanly at 60fps."
    },
    {
      num: "06",
      id: "mm-06-award-tickets",
      name: "06 · Awards — Perforated Tickets & Stickers",
      shortTitle: "Awards",
      duration: 3.0,
      bgHex: PALETTE.paper,
      accentHex: PALETTE.purple,
      secondaryHex: PALETTE.tangerine,
      textHex: PALETTE.ink,
      treatment: "Tech Conference Tickets + Animated Stickers",
      transitionClass: "kinetic",
      transitionName: "Card Deal Cascade",
      dualFps: true,
      sfxKind: "pop",
      voiceover: "And collect awards you definitely didn't ask for.",
      headline: "SLEEP IS OPTIONAL",
      subcopy: "THE TAB COLLECTOR · CERTIFIED OVERTHINKER",
      videoGenPrompt: "Tactile off-white paper (#f4f1ea) desk surface. Three perforated tech-conference award tickets ('SLEEP IS OPTIONAL', 'THE TAB COLLECTOR', 'CERTIFIED OVERTHINKER') deal smoothly onto frame at 60fps with razor-sharp matte shadows, stamped by choppy 12fps bouncing retro starburst stickers in electric purple (#7a2bff) and acid lime (#c8ff1f)."
    },
    {
      num: "07",
      id: "mm-07-roast-shatter",
      name: "07 · Roast — Comic Selector & Broken Glass",
      shortTitle: "Roast",
      duration: 3.0,
      bgHex: PALETTE.tangerine,
      accentHex: PALETTE.ink,
      secondaryHex: PALETTE.yellow,
      textHex: PALETTE.ink,
      treatment: "Comic-Style Titles + Broken Glass Transition",
      transitionClass: "optical",
      transitionName: "Shattered Glass Fracture",
      dualFps: true,
      sfxKind: "subdrop",
      voiceover: "Pick your roast: gentle, sarcastic, or savage.",
      headline: "SAVAGE",
      subcopy: "GENTLE → SARCASTIC → SAVAGE",
      videoGenPrompt: "Macro zoom on a tactile segmented SaaS pill switching from 'GENTLE' (paper #f4f1ea) to 'SARCASTIC' (yellow #ffe01a) to 'SAVAGE'. On 'SAVAGE', polygonal broken glass shards fracture outward across the viewport with crisp refraction displacement, revealing vivid tangerine (#ff7a1a) and 12fps comic ransom 'SAVAGE' punchline."
    },
    {
      num: "08",
      id: "mm-08-punchline-crt",
      name: "08 · Punchline — Slammed Card & CRT Stamp",
      shortTitle: "Punchline",
      duration: 2.8,
      bgHex: PALETTE.tangerine,
      accentHex: PALETTE.ink,
      secondaryHex: PALETTE.lime,
      textHex: PALETTE.paper,
      treatment: "Title Card Package + CRT Timestamp",
      transitionClass: "kinetic",
      transitionName: "Impact Card Slam",
      dualFps: false,
      sfxKind: "pop",
      voiceover: "Sleep has filed a missing person report.",
      headline: "SLEEP HAS FILED A MISSING PERSON REPORT.",
      subcopy: "31% · 00:00–05:00",
      videoGenPrompt: "Bold tilted matte ink (#0b0b0f) label card slams center-screen over tangerine (#ff7a1a) with tight camera micro-shake and 1.5px RGB chromatic flash. Kinetic typography reveals 'SLEEP HAS FILED A MISSING PERSON REPORT.' while a glowing retro CRT camcorder timestamp blinks '31% · 00:00–05:00' in acid lime (#c8ff1f)."
    },
    {
      num: "09",
      id: "mm-09-proof-hud",
      name: "09 · Proof — 24h Radial Clock & HUD Split",
      shortTitle: "Proof",
      duration: 3.0,
      bgHex: PALETTE.blue,
      accentHex: PALETTE.lime,
      secondaryHex: PALETTE.paper,
      textHex: PALETTE.paper,
      treatment: "Infographic & HUD + Split Screen",
      transitionClass: "optical",
      transitionName: "Geometric HUD Wipe",
      dualFps: false,
      sfxKind: "tick",
      voiceover: "Every joke is built on a real number from your own history.",
      headline: "REAL NUMBERS ONLY",
      subcopy: "24H ACTIVITY · PEAK 01:40 AM",
      videoGenPrompt: "Crisp geometric HUD wipe into deep cobalt blue (#1e2bff). Split-screen editorial infographic: left half draws a luminous 24-hour radial activity clock graph with peak spike at 01:40 AM; right half locks precision HUD crosshairs onto a crisp acid lime (#c8ff1f) badge reading 'REAL NUMBERS ONLY'. 60fps silky data physics."
    },
    {
      num: "10",
      id: "mm-10-privacy-slicer",
      name: "10 · Privacy — URL Slicer & Frosted Glass",
      shortTitle: "Privacy",
      duration: 4.0,
      bgHex: PALETTE.yellow,
      accentHex: PALETTE.ink,
      secondaryHex: PALETTE.purple,
      textHex: PALETTE.ink,
      treatment: "Artistic Smooth Transitions + Glass Blur",
      transitionClass: "kinetic",
      transitionName: "Matte URL Slicer",
      dualFps: true,
      sfxKind: "click",
      voiceover: "And before you panic, it all runs on your device. No servers, no full web addresses, no search terms. Health sites? Hidden automatically.",
      headline: "google.com",
      subcopy: "0 SERVERS · NO FULL URLS · NO SEARCH TERMS",
      videoGenPrompt: "High-contrast bright yellow (#ffe01a) frame. A full browser URL pill slides through a crisp matte ink slicer blade trimming cleanly down to 'google.com'. Three bold rubber-stamp badges drop in at 12fps ('0 SERVERS', 'NO FULL URLS', 'NO SEARCH TERMS'). A 'HEALTH' card glides behind a heavy frosted glass refraction block and flips to 'PRIVATE'."
    },
    {
      num: "11",
      id: "mm-11-share-cards",
      name: "11 · Share — Fanned 2.5D Social Cards",
      shortTitle: "Share",
      duration: 3.0,
      bgHex: PALETTE.purple,
      accentHex: PALETTE.lime,
      secondaryHex: PALETTE.pink,
      textHex: PALETTE.paper,
      treatment: "Instagram Post Templates (9:16, 1:1, 4:5)",
      transitionClass: "optical",
      transitionName: "Parallax Depth Fan",
      dualFps: false,
      sfxKind: "whoosh",
      voiceover: "Then share the best bits. Your site names stay hidden, unless you say otherwise.",
      headline: "SITE NAMES: OFF",
      subcopy: "A Design & Creativity site",
      videoGenPrompt: "Electric purple (#7a2bff) canvas. Three crisp social share cards (9:16, 1:1, 4:5) cascade into a fanned 2.5D parallax arc with soft matte drop shadows. A tactile toggle switches to 'SITE NAMES: OFF', smoothly morphing a blurred domain bar into clean neutral copy 'A Design & Creativity site'."
    },
    {
      num: "12",
      id: "mm-12-cta-split",
      name: "12 · CTA — Diagonal Split Chrome & Zip Drop",
      shortTitle: "CTA",
      duration: 2.8,
      bgHex: PALETTE.ink,
      accentHex: PALETTE.lime,
      secondaryHex: PALETTE.paper,
      textHex: PALETTE.paper,
      treatment: "Dynamic Split Screen Template",
      transitionClass: "kinetic",
      transitionName: "Diagonal Divider Split",
      dualFps: false,
      sfxKind: "click",
      voiceover: "Add it to Chrome or drop your history file on the website.",
      headline: "ALLOW",
      subcopy: "DROP HISTORY.ZIP HERE",
      videoGenPrompt: "Dynamic diagonal animated divider splits deep ink (#0b0b0f) and warm paper (#f4f1ea). Left side: vector cursor depresses a bold acid lime Chrome extension 'ALLOW' button with crisp ripple. Right side: a tactile '.zip' export ticket drops smoothly into a dashed upload drop zone."
    },
    {
      num: "13",
      id: "mm-13-end-card",
      name: "13 · End Card — Logo Mask & Film Grain",
      shortTitle: "End Card",
      duration: 3.2,
      bgHex: PALETTE.ink,
      accentHex: PALETTE.lime,
      secondaryHex: PALETTE.purple,
      textHex: PALETTE.paper,
      treatment: "Simple Logo Reveal + Film End-Card",
      transitionClass: "optical",
      transitionName: "Hard Cut to Ink + Grain",
      dualFps: false,
      sfxKind: "chord",
      voiceover: "Your internet has a plot. Go read it.",
      headline: "WEBWRAPPED",
      subcopy: "Your internet has a plot.",
      videoGenPrompt: "Snap cut to deep ink (#0b0b0f). Heavy Archivo Extra-Expanded 'WEBWRAPPED' wordmark rises cleanly from an invisible baseline mask while a razor-sharp acid lime (#c8ff1f) underline sweeps across. Subtitle 'Your internet has a plot.' settles with fine 35mm film grain and a clean glowing 'GO READ IT →' CTA pill."
    }
  ];

  /* Precompute cumulative startTime & totalDuration */
  var TOTAL_DURATION = 0;
  for (var bi = 0; bi < BEATS.length; bi++) {
    BEATS[bi].startTime = Math.round(TOTAL_DURATION * 100) / 100;
    TOTAL_DURATION = Math.round((TOTAL_DURATION + BEATS[bi].duration) * 100) / 100;
  }

  function getBeatById(id) {
    for (var i = 0; i < BEATS.length; i++) {
      if (BEATS[i].id === id) { return BEATS[i]; }
    }
    return null;
  }

  function getBeatAtTime(sec) {
    var t = Math.max(0, Number(sec) || 0) % TOTAL_DURATION;
    for (var i = BEATS.length - 1; i >= 0; i--) {
      if (t >= BEATS[i].startTime) {
        return { beat: BEATS[i], index: i, localTime: t - BEATS[i].startTime, progress: Math.min(1, (t - BEATS[i].startTime) / BEATS[i].duration) };
      }
    }
    return { beat: BEATS[0], index: 0, localTime: 0, progress: 0 };
  }

  function hexToAeRgb(hex) {
    var s = String(hex || "#0B0B0F").replace(/^#/, "");
    if (s.length === 3) { s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2]; }
    var r = parseInt(s.slice(0, 2), 16) / 255;
    var g = parseInt(s.slice(2, 4), 16) / 255;
    var b = parseInt(s.slice(4, 6), 16) / 255;
    return [
      Math.round((isFinite(r) ? r : 0) * 10000) / 10000,
      Math.round((isFinite(g) ? g : 0) * 10000) / 10000,
      Math.round((isFinite(b) ? b : 0) * 10000) / 10000
    ];
  }

  function rgbLit(hex) {
    var c = hexToAeRgb(hex);
    return "[" + c[0] + ", " + c[1] + ", " + c[2] + "]";
  }

  function esc(str) {
    return '"' + String(str || "").replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r/g, "\\r").replace(/\n/g, "\\n") + '"';
  }

  /*
   * Generates a complete, strict-ES3 After Effects Master Comp ExtendScript (.jsx -> .aep)
   * with:
   *  - 60fps Master Comp (1920x1080 or 1080x1920)
   *  - Standardized CONTROLS Null with all 8 WebWrapped color tokens + Optical FX sliders
   *  - Top Optical Texture Stack (35mm Fine Grain 10%, Optics Compensation, Chromatic RGB Split 1.5px)
   *  - Voiceover Comp Markers synced to all 13 beats
   *  - 13 color-blocked beat precomps/groups with targeted posterizeTime(12) on stop-motion tactile layers
   */
  function buildMasterAeProjectScript(opts) {
    opts = opts || {};
    var width = Number(opts.width) || 1920;
    var height = Number(opts.height) || 1080;
    var fps = Number(opts.fps) || 60;
    var compName = String(opts.compName || "WebWrapped · 60fps Mixed-Media Master");
    var grainOpacity = opts.grainOpacity != null ? Number(opts.grainOpacity) : 10;
    var rgbSplitPx = opts.rgbSplitPx != null ? Number(opts.rgbSplitPx) : 1.5;
    var posterizeFps = Number(opts.posterizeFps) || 12;
    var saveDialog = opts.saveDialog !== false;

    var lines = [];
    lines.push("/*");
    lines.push(" * MotionForge Mixed-Media Promo Reel -> Native After Effects Project (.jsx -> .aep)");
    lines.push(" * Master: " + compName + " (" + width + "x" + height + " @ " + fps + "fps, Dual " + posterizeFps + "fps Cutouts)");
    lines.push(" * Strict ES3 ExtendScript (After Effects 2022–2026)");
    lines.push(" */");
    lines.push("(function () {");
    lines.push("  if (!app.project) { app.newProject(); }");
    lines.push("  app.beginUndoGroup(" + esc("MotionForge: Build " + compName) + ");");
    lines.push("  try {");
    lines.push("    var rootFolder = app.project.items.addFolder(\"_WebWrapped_MixedMedia_Kit\");");
    lines.push("    var beatsFolder = app.project.items.addFolder(\"01_Beats_60fps\");");
    lines.push("    beatsFolder.parentFolder = rootFolder;");
    lines.push("    var master = app.project.items.addComp(" + esc(compName) + ", " + width + ", " + height + ", 1, " + TOTAL_DURATION + ", " + fps + ");");
    lines.push("    master.parentFolder = rootFolder;");
    lines.push("    master.bgColor = " + rgbLit(PALETTE.ink) + ";");
    lines.push("    master.motionBlur = true;");
    lines.push("");
    lines.push("    /* Standardized CONTROLS Null — 8 WebWrapped Brand Tokens + Optical Texture Stack Sliders */");
    lines.push("    var ctrl = master.layers.addNull();");
    lines.push("    ctrl.name = \"CONTROLS\";");
    lines.push("    ctrl.guideLayer = true;");
    lines.push("    ctrl.comment = \"MF_BRAND_CONTROLS\";");
    lines.push("    var cFx = ctrl.property(\"ADBE Effect Parade\");");
    lines.push("    function addColor(name, rgb) { var e = cFx.addProperty(\"ADBE Color Control\"); e.name = name; e.property(1).setValue(rgb); }");
    lines.push("    function addSlider(name, val) { var e = cFx.addProperty(\"ADBE Slider Control\"); e.name = name; e.property(1).setValue(val); }");
    lines.push("    addColor(\"Electric Purple\", " + rgbLit(PALETTE.purple) + ");");
    lines.push("    addColor(\"Acid Lime\", " + rgbLit(PALETTE.lime) + ");");
    lines.push("    addColor(\"Hot Pink\", " + rgbLit(PALETTE.pink) + ");");
    lines.push("    addColor(\"Tangerine\", " + rgbLit(PALETTE.tangerine) + ");");
    lines.push("    addColor(\"Deep Blue\", " + rgbLit(PALETTE.blue) + ");");
    lines.push("    addColor(\"Bright Yellow\", " + rgbLit(PALETTE.yellow) + ");");
    lines.push("    addColor(\"Ink\", " + rgbLit(PALETTE.ink) + ");");
    lines.push("    addColor(\"Paper\", " + rgbLit(PALETTE.paper) + ");");
    lines.push("    addSlider(\"Posterize Cutout FPS\", " + posterizeFps + ");");
    lines.push("    addSlider(\"35mm Grain Amount (%)\", " + grainOpacity + ");");
    lines.push("    addSlider(\"Chromatic RGB Split (px)\", " + rgbSplitPx + ");");
    lines.push("    addSlider(\"Optics Whip-Pan Distortion\", 14);");
    lines.push("");

    lines.push("    function easeInOut(prop, t0, t1, v0, v1) {");
    lines.push("      prop.setValueAtTime(t0, v0);");
    lines.push("      prop.setValueAtTime(t1, v1);");
    lines.push("      try {");
    lines.push("        var k1 = prop.nearestKeyIndex(t0), k2 = prop.nearestKeyIndex(t1);");
    lines.push("        var n = prop.keyInTemporalEase(k1).length, oe = [], ie = [], i;");
    lines.push("        for (i = 0; i < n; i++) { oe.push(new KeyframeEase(0, 22)); ie.push(new KeyframeEase(0, 82)); }");
    lines.push("        prop.setInterpolationTypeAtKey(k1, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);");
    lines.push("        prop.setInterpolationTypeAtKey(k2, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);");
    lines.push("        prop.setTemporalEaseAtKey(k1, prop.keyInTemporalEase(k1), oe);");
    lines.push("        prop.setTemporalEaseAtKey(k2, ie, prop.keyOutTemporalEase(k2));");
    lines.push("      } catch (e) {}");
    lines.push("    }");
    lines.push("");

    /* Voiceover & Beat Markers on Master Comp */
    lines.push("    /* Synced Voiceover & Transition Markers */");
    lines.push("    var compMk = master.markerProperty;");
    for (var m = 0; m < BEATS.length; m++) {
      var bm = BEATS[m];
      lines.push("    try {");
      lines.push("      var mv" + m + " = new MarkerValue(" + esc(bm.num + " " + bm.shortTitle + " [" + bm.transitionName + "]: " + bm.voiceover) + ");");
      lines.push("      mv" + m + ".duration = " + bm.duration + ";");
      lines.push("      compMk.setValueAtTime(" + bm.startTime + ", mv" + m + ");");
      lines.push("    } catch (em" + m + ") {}");
    }
    lines.push("");

    /* Build each of the 13 Beat Precomps */
    for (var i = 0; i < BEATS.length; i++) {
      var b = BEATS[i];
      var cVar = "beatComp" + i;
      var lVar = "beatLayer" + i;
      lines.push("    /* Beat " + b.num + ": " + b.name + " (" + b.treatment + ") */");
      lines.push("    var " + cVar + " = app.project.items.addComp(" + esc("Beat_" + b.num + "_" + b.shortTitle.replace(/\s+/g, "")) + ", " + width + ", " + height + ", 1, " + b.duration + ", " + fps + ");");
      lines.push("    " + cVar + ".parentFolder = beatsFolder;");
      lines.push("    " + cVar + ".bgColor = " + rgbLit(b.bgHex) + ";");
      lines.push("    var bg" + i + " = " + cVar + ".layers.addSolid(" + rgbLit(b.bgHex) + ", " + esc("BG · " + b.bgHex) + ", " + width + ", " + height + ", 1, " + b.duration + ");");
      lines.push("    bg" + i + ".locked = true;");
      lines.push("    var card" + i + " = " + cVar + ".layers.addShape();");
      lines.push("    card" + i + ".name = " + esc("UI · " + b.treatment) + ";");
      lines.push("    (function (ly) {");
      lines.push("      var g = ly.property(\"ADBE Root Vectors Group\").addProperty(\"ADBE Vector Group\");");
      lines.push("      var v = g.property(\"ADBE Vectors Group\");");
      lines.push("      var r = v.addProperty(\"ADBE Vector Shape - Rect\");");
      lines.push("      r.property(\"ADBE Vector Rect Size\").setValue([" + Math.round(width * 0.62) + ", " + Math.round(height * 0.42) + "]);");
      lines.push("      r.property(\"ADBE Vector Rect Roundness\").setValue(18);");
      lines.push("      var fl = v.addProperty(\"ADBE Vector Graphic - Fill\");");
      lines.push("      fl.property(\"ADBE Vector Fill Color\").setValue(" + rgbLit(b.accentHex) + ");");
      lines.push("      var xf = ly.property(\"ADBE Transform Group\");");
      lines.push("      easeInOut(xf.property(\"ADBE Scale\"), 0, 0.45, [86, 86], [100, 100]);");
      lines.push("      easeInOut(xf.property(\"ADBE Opacity\"), 0, 0.25, 0, 100);");
      lines.push("    })(card" + i + ");");
      lines.push("    var txt" + i + " = " + cVar + ".layers.addText(" + esc(b.headline) + ");");
      lines.push("    txt" + i + ".name = " + esc("TITLE · " + b.headline) + ";");
      lines.push("    (function (ly) {");
      lines.push("      var tp = ly.property(\"ADBE Text Properties\").property(\"ADBE Text Document\");");
      lines.push("      var td = tp.value;");
      lines.push("      td.fontSize = " + Math.round(Math.min(width, height) * 0.088) + ";");
      lines.push("      td.fillColor = " + rgbLit(b.textHex) + ";");
      lines.push("      td.justification = ParagraphJustification.CENTER_JUSTIFY;");
      lines.push("      tp.setValue(td);");
      lines.push("      var xf = ly.property(\"ADBE Transform Group\");");
      lines.push("      easeInOut(xf.property(\"ADBE Position\"), 0, 0.42, [" + Math.round(width / 2) + ", " + Math.round(height / 2 + 54) + "], [" + Math.round(width / 2) + ", " + Math.round(height / 2) + "]);");
      if (b.dualFps) {
        lines.push("      /* Dual Frame-Rate Contrast: 12fps Stop-Motion Posterize strictly on tactile cutout/collage layer */");
        lines.push("      var rotP = xf.property(\"ADBE Rotate Z\");");
        lines.push("      if (rotP && rotP.canSetExpression) {");
        lines.push("        rotP.expression = " + esc("posterizeTime(" + posterizeFps + "); wiggle(6, 2.2);") + ";");
        lines.push("      }");
        lines.push("      var posP = xf.property(\"ADBE Position\");");
        lines.push("      if (posP && posP.canSetExpression) {");
        lines.push("        posP.expression = " + esc("posterizeTime(" + posterizeFps + "); value;") + ";");
        lines.push("      }");
      }
      lines.push("    })(txt" + i + ");");
      lines.push("    var " + lVar + " = master.layers.add(" + cVar + ");");
      lines.push("    " + lVar + ".startTime = " + b.startTime + ";");
      lines.push("    " + lVar + ".inPoint = " + b.startTime + ";");
      lines.push("    " + lVar + ".outPoint = " + Math.round((b.startTime + b.duration) * 100) / 100 + ";");
      lines.push("    " + lVar + ".motionBlur = true;");
      lines.push("    " + lVar + ".comment = " + esc("VO: " + b.voiceover + " | Transition: " + b.transitionName) + ";");
      lines.push("");
    }

    /* Top Optical Texture Stack Adjustment Layers */
    lines.push("    /* Top Optical Texture Stack (Adjustment Layers) */");
    lines.push("    var adjOptics = master.layers.addSolid([1, 1, 1], \"FX · Optics Compensation (Whip-Pan)\", " + width + ", " + height + ", 1, " + TOTAL_DURATION + ");");
    lines.push("    adjOptics.adjustmentLayer = true;");
    lines.push("    try {");
    lines.push("      var oc = adjOptics.property(\"ADBE Effect Parade\").addProperty(\"ADBE Optics Compensation\");");
    lines.push("      oc.property(2).setValue(1); /* Reverse Lens Distortion */");
    lines.push("      var fov = oc.property(1);");
    lines.push("      fov.setValueAtTime(0, 0);");
    lines.push("      fov.setValueAtTime(" + BEATS[1].startTime + ", 16);");
    lines.push("      fov.setValueAtTime(" + (BEATS[1].startTime + 0.35) + ", 0);");
    lines.push("      fov.setValueAtTime(" + BEATS[3].startTime + ", 14);");
    lines.push("      fov.setValueAtTime(" + (BEATS[3].startTime + 0.45) + ", 0);");
    lines.push("    } catch (eoc) {}");
    lines.push("");
    lines.push("    var adjRgb = master.layers.addSolid([1, 1, 1], \"FX · Chromatic RGB Split (" + rgbSplitPx + "px Impact)\", " + width + ", " + height + ", 1, " + TOTAL_DURATION + ");");
    lines.push("    adjRgb.adjustmentLayer = true;");
    lines.push("    try {");
    lines.push("      var sh = adjRgb.property(\"ADBE Effect Parade\").addProperty(\"ADBE Shift Channels\");");
    lines.push("      sh.name = \"MF RGB Split Hook\";");
    lines.push("    } catch (ergb) {}");
    lines.push("");
    lines.push("    var adjGrain = master.layers.addSolid([0.5, 0.5, 0.5], \"FX · 35mm Fine Grain (" + grainOpacity + "%)\", " + width + ", " + height + ", 1, " + TOTAL_DURATION + ");");
    lines.push("    adjGrain.adjustmentLayer = true;");
    lines.push("    try {");
    lines.push("      var gr = adjGrain.property(\"ADBE Effect Parade\").addProperty(\"ADBE Noise2\");");
    lines.push("      gr.name = \"MF 35mm Fine Grain\";");
    lines.push("      gr.property(1).setValue(" + grainOpacity + ");");
    lines.push("    } catch (egr) {}");
    lines.push("");
    lines.push("    ctrl.moveToBeginning();");
    lines.push("    master.openInViewer();");
    if (saveDialog) {
      lines.push("    app.project.saveWithDialog();");
    }
    lines.push("  } finally {");
    lines.push("    app.endUndoGroup();");
    lines.push("  }");
    lines.push("})();");
    return lines.join("\n") + "\n";
  }

  function exportCondensedPrompts() {
    var out = [
      "# WebWrapped × Pixflow — 13-Scene Video Generator Prompts (Higgsfield / Runway / Kling)",
      "# Global Look: 60fps silky SaaS UI + 12fps stop-motion cutouts/brush wipes/stickers, 35mm fine grain (10%), Archivo Extra-Expanded 900, vibrant color-blocked palette, zero stock people.",
      ""
    ];
    for (var i = 0; i < BEATS.length; i++) {
      var b = BEATS[i];
      out.push("## Beat " + b.num + " · " + b.shortTitle + " (" + b.startTime.toFixed(1) + "s–" + (b.startTime + b.duration).toFixed(1) + "s · " + b.bgHex + ")");
      out.push("VO: \"" + b.voiceover + "\"");
      out.push("Prompt: " + b.videoGenPrompt);
      out.push("");
    }
    return out.join("\n");
  }

  function exportCompStructureGuide() {
    var out = [
      "# Layered After Effects Comp Structure — WebWrapped 60fps Master",
      "Master Comp: WebWrapped_Master_60fps (1920x1080 or 1080x1920, 60fps, " + TOTAL_DURATION.toFixed(1) + "s)",
      "",
      "TOP STACK (Global Rig & Optical Texture Adjustment Layers):",
      "  01. [Guide Null]  CONTROLS (8 Brand Color Controls + Posterize FPS 12 + Grain 10% + RGB Split 1.5px)",
      "  02. [Adjustment]  FX · 35mm Fine Grain (Noise/Add Grain @ 8–12% opacity)",
      "  03. [Adjustment]  FX · Chromatic RGB Split (1.5px horizontal offset triggered on Beat 02, 03, 07, 08 impacts)",
      "  04. [Adjustment]  FX · Optics Compensation (Reverse Lens Distortion 10–18 keyframed on whip-pan cuts)",
      "",
      "SEQUENCED BEAT PRECOMPS (Alternating Optical Cuts & Kinetic Wipes):"
    ];
    for (var i = 0; i < BEATS.length; i++) {
      var b = BEATS[i];
      out.push("  " + b.num + ". Beat_" + b.num + "_" + b.shortTitle.replace(/\s+/g, "") +
        " [" + b.startTime.toFixed(2) + "s → " + (b.startTime + b.duration).toFixed(2) + "s] · " +
        b.bgHex + " · " + b.treatment +
        " · Cut: " + b.transitionName + " (" + b.transitionClass + ")" +
        (b.dualFps ? " · posterizeTime(12) on cutouts/stickers" : ""));
    }
    return out.join("\n");
  }

  return {
    PALETTE: PALETTE,
    REEL_BRAND: REEL_BRAND,
    BEATS: BEATS,
    TOTAL_DURATION: TOTAL_DURATION,
    getBeatById: getBeatById,
    getBeatAtTime: getBeatAtTime,
    buildMasterAeProjectScript: buildMasterAeProjectScript,
    exportCondensedPrompts: exportCondensedPrompts,
    exportCompStructureGuide: exportCompStructureGuide
  };
});
