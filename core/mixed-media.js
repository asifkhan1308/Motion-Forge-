/*
 * MotionForge core: Mixed-Media Promo Reel Engine ("WebWrapped × Pixflow").
 *
 * Encodes the 13-beat 60fps/12fps dual-framerate mixed-media SaaS promo film
 * ("WebWrapped — Your internet has a plot."), its color-blocked brand palette,
 * alternating optical/kinetic transition grammar, condensed video-gen prompts
 * (Higgsfield / Runway / Kling), and the whole reel as an After Effects
 * project built from the 13 "mixed-media" templates of the SaaS Kit.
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
      subcopy: "FILM 400 · SLIDE 02 / 12",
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
      headline: "example.com",
      subcopy: "0 SERVERS · NO FULL URLS · NO SEARCH TERMS",
      videoGenPrompt: "High-contrast bright yellow (#ffe01a) frame. A full browser URL pill slides through a crisp matte ink slicer blade trimming cleanly down to 'example.com'. Three bold rubber-stamp badges drop in at 12fps ('0 SERVERS', 'NO FULL URLS', 'NO SEARCH TERMS'). A 'HEALTH' card glides behind a heavy frosted glass refraction block and flips to 'PRIVATE'."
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

  /* The SaaS Kit, once the whole panel is loaded. */
  function kitModule(name, file) {
    return typeof window !== "undefined" && window.document ? window.MF[name] : require(file);
  }

  /*
   * One beat as a SaaS Kit template with the reel's words, brand and length.
   * opts: { dualFps: false for smooth cutouts, rgbSplit: false without colour split }
   */
  function beatSettings(beat, opts) {
    var S = kitModule("saas", "./saas.js"), preset = S.getPreset(beat.id), st = S.defaultSettings(preset, REEL_BRAND);
    st.duration = beat.duration;
    st.controls.headline = beat.headline;
    st.controls.subcopy = beat.subcopy;
    if (opts && opts.dualFps === false) { st.controls.posterizeFps = 60; }
    if (opts && opts.rgbSplit === false) { st.controls.rgbSplit = 0; }
    return st;
  }

  /* What After Effects gets for one beat: in at its start, out when the next begins. */
  function beatPayload(beat, opts) {
    var S = kitModule("saas", "./saas.js");
    var p = S.buildApplyPayload(S.getPreset(beat.id), beatSettings(beat, opts), { mode: "component", startTime: beat.startTime, comp: opts && opts.comp });
    p.endTime = Math.round((beat.startTime + beat.duration) * 1000) / 1000;
    return p;
  }

  /*
   * The whole reel as a project: all 13 scenes with their full contents, the
   * voiceover as comp markers, and film grain as one adjustment layer.
   * opts: { width, height, fps, compName, dualFps, rgbSplit, grain (percent), saveDialog }
   */
  function masterKit(opts) {
    opts = opts || {};
    var S = kitModule("saas", "./saas.js"), comp = { width: Number(opts.width) || 1920, height: Number(opts.height) || 1080 }, ink = hexToAeRgb(PALETTE.ink);
    return {
      compName: String(opts.compName || "WebWrapped \u00b7 Promo Reel"),
      width: comp.width, height: comp.height, fps: Number(opts.fps) || 60, duration: TOTAL_DURATION,
      brand: REEL_BRAND, bgColor: ink,
      primaryRgb: S.hexToRgb01(REEL_BRAND.primaryColor).concat([1]), secondaryRgb: S.hexToRgb01(REEL_BRAND.secondaryColor).concat([1]),
      surfaceRgb: S.hexToRgb01(REEL_BRAND.surfaceColor).concat([1]), surfaceLightRgb: S.hexToRgb01(REEL_BRAND.surfaceLight).concat([1]),
      grain: opts.grain != null ? Number(opts.grain) : 8,
      markers: BEATS.map(function (b) { return { t: b.startTime, duration: b.duration, comment: b.num + " " + b.shortTitle + ": " + b.voiceover }; }),
      saveAepDialog: opts.saveDialog !== false,
      items: BEATS.map(function (b) { return beatPayload(b, { dualFps: opts.dualFps, rgbSplit: opts.rgbSplit, comp: comp }); })
    };
  }

  function buildMasterAeProjectScript(opts) {
    return kitModule("aeExport", "./ae-export.js").generateAeProjectScript(masterKit(opts));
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
      "# WebWrapped promo reel: how the After Effects project is laid out",
      "Main comp: 1920x1080 or 1080x1920, 60 fps, " + TOTAL_DURATION.toFixed(1) + " s",
      "",
      "From the top layer down:",
      "  CONTROLS           guide layer with the brand colours the scenes follow",
      "  MF \u00b7 Film Grain    adjustment layer with noise over everything",
      "  13 scenes          one comp each, with every part on its own named layer",
      "  Comp markers       the voiceover line of each scene",
      "",
      "Scenes:"
    ];
    BEATS.forEach(function (b) {
      out.push("  " + b.num + " " + b.shortTitle + "  " + b.startTime.toFixed(2) + " to " + (b.startTime + b.duration).toFixed(2) + " s  " + b.bgHex + "  " + b.treatment + ", in by " + b.transitionName + (b.dualFps ? ", cutouts at 12 fps" : ""));
    });
    return out.join("\n");
  }

  return {
    PALETTE: PALETTE,
    REEL_BRAND: REEL_BRAND,
    BEATS: BEATS,
    TOTAL_DURATION: TOTAL_DURATION,
    getBeatById: getBeatById,
    getBeatAtTime: getBeatAtTime,
    beatSettings: beatSettings,
    beatPayload: beatPayload,
    masterKit: masterKit,
    buildMasterAeProjectScript: buildMasterAeProjectScript,
    exportCondensedPrompts: exportCondensedPrompts,
    exportCompStructureGuide: exportCompStructureGuide
  };
});
