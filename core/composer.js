/*
 * MotionForge core: Advanced Composer Engine (inspired by Animation Composer, evolved).
 *
 * Features:
 *  - 54 built-in presets across 6 categories + unlimited Custom User Presets & Composite Recipes
 *  - Independent per-slot editing for IN transition, Continuous FX, and OUT transition
 *  - Full 2D/3D motion physics matrix: Offset X/Y/Z, Scale X/Y, Rotate X/Y/Z, Skew X,
 *    Gaussian Blur, Anticipation, Overshoot, Posterize FPS (0/12/15/24), and 5 Easing Modes
 *    (Spring Overshoot, Expo Snap, Back Anticipation, Elastic Bounce, Custom Cubic-Bezier)
 *  - Dual-Engine Compiler: Non-Destructive Marker Rig (MF IN / MF OUT) OR Pure Keyframes (.aep)
 *  - Live Expression Override support + Strict-ES3 Standalone .JSX Exporter
 *  - Anchor Point Mover (9-grid), Transition Shifter (4 cascade orders), Keyframe Wingman
 *
 * Pure UMD JavaScript: works in CEP, UXP, browsers, and Node tests.
 */
(function (root, factory) {
  var api = factory(typeof window !== "undefined" && window.document ? window.MF.safe : require("./safe.js"));
  if (typeof window !== "undefined" && window.document) { window.MF = window.MF || {}; window.MF.composer = api; }
  else if (typeof module === "object" && module.exports) { module.exports = api; }
  else { root.MF = root.MF || {}; root.MF.composer = api; }
})(this, function (safe) {
  "use strict";

  var CATEGORIES = [
    { id: "all",        label: "All Presets" },
    { id: "tr-2d",      label: "2D Transitions" },
    { id: "tr-3d",      label: "3D Transitions" },
    { id: "text",       label: "Text Animators" },
    { id: "effects",    label: "Effects" },
    { id: "accents",    label: "Precomps & Accents" },
    { id: "camera",     label: "Camera & Cuts" }
  ];

  var DIRECTIONS = [
    { id: "up",    label: "Up",    dx: 0,  dy: 1 },
    { id: "down",  label: "Down",  dx: 0,  dy: -1 },
    { id: "left",  label: "Left",  dx: 1,  dy: 0 },
    { id: "right", label: "Right", dx: -1, dy: 0 }
  ];

  var EASING_MODES = [
    { id: "spring",  label: "Spring Overshoot" },
    { id: "expo",    label: "Expo Snap" },
    { id: "back",    label: "Back Anticipation" },
    { id: "elastic", label: "Elastic Bounce" },
    { id: "bezier",  label: "Custom Bezier" }
  ];

  function def(id, name, category, kind, opts) {
    opts = opts || {};
    var slotSupport = kind === "effect" ? ["effect"] : (kind === "accent" || kind === "camera" ? ["insert"] : ["in", "out", "both"]);
    var dir = opts.direction || "up";
    var dist = opts.distance != null ? opts.distance : 160;
    var sc = opts.scaleFrom != null ? opts.scaleFrom : 100;
    var rot = opts.rotation != null ? opts.rotation : 0;
    var is3d = !!opts.threeD;
    var isFlipY = is3d && (id.indexOf("flip-y") >= 0 || id.indexOf("door") >= 0 || id.indexOf("orbit") >= 0);
    return {
      id: id,
      name: name,
      category: category,
      kind: kind,
      slotSupport: opts.slotSupport || slotSupport,
      popular: !!opts.popular,
      threeD: is3d,
      sfx: opts.sfx || "whoosh",
      desc: opts.desc || "",
      motion: opts.motion || id,
      defaults: {
        duration: opts.duration != null ? opts.duration : 0.65,
        distance: dist,
        offsetX: opts.offsetX != null ? opts.offsetX : 0,
        offsetY: opts.offsetY != null ? opts.offsetY : 0,
        offsetZ: opts.offsetZ != null ? opts.offsetZ : (is3d && id === "ac-3d-z-fly" ? -420 : 0),
        overshoot: opts.overshoot != null ? opts.overshoot : 18,
        anticipation: opts.anticipation != null ? opts.anticipation : 0,
        direction: dir,
        scaleFrom: sc,
        scaleX: opts.scaleX != null ? opts.scaleX : (id === "ac-2d-squash-stretch" ? 135 : sc),
        scaleY: opts.scaleY != null ? opts.scaleY : (id === "ac-2d-squash-stretch" ? 60 : sc),
        scaleLinked: id !== "ac-2d-squash-stretch",
        rotation: is3d ? 0 : rot,
        rotateX: opts.rotateX != null ? opts.rotateX : (is3d && !isFlipY ? rot : 0),
        rotateY: opts.rotateY != null ? opts.rotateY : (is3d && isFlipY ? rot : 0),
        skewX: opts.skewX != null ? opts.skewX : 0,
        blur: opts.blur != null ? opts.blur : 0,
        opacityFade: opts.opacityFade !== false,
        motionBlur: true,
        includeSfx: true,
        easingMode: opts.easingMode || ((opts.overshoot || 0) > 28 ? "elastic" : ((opts.overshoot || 0) > 0 ? "spring" : "expo")),
        bezier: opts.bezier || [0.16, 1, 0.3, 1],
        posterizeFps: opts.posterizeFps != null ? opts.posterizeFps : ((id === "ac-txt-ransom-12fps" || id === "ac-fx-stopmotion-12") ? 12 : 0),
        frequency: opts.frequency != null ? opts.frequency : 1.4,
        amplitude: opts.amplitude != null ? opts.amplitude : 16,
        stagger: opts.stagger != null ? opts.stagger : 0.04
      }
    };
  }

  var PRESETS = [
    /* --- 2D Transitions (12) --- */
    def("ac-2d-overshoot-slide", "Overshoot Slide", "tr-2d", "transition", {
      popular: true, sfx: "whoosh", distance: 180, overshoot: 28, duration: 0.65,
      desc: "Signature crisp slide with elastic overshoot settle."
    }),
    def("ac-2d-elastic-pop", "Elastic Pop Scale", "tr-2d", "transition", {
      popular: true, sfx: "pop", distance: 0, scaleFrom: 0, overshoot: 36, duration: 0.7,
      desc: "Bouncy zero-to-100% pop with natural spring decay."
    }),
    def("ac-2d-smooth-glide", "Smooth Expo Glide", "tr-2d", "transition", {
      popular: true, sfx: "whoosh", distance: 150, overshoot: 0, duration: 0.55,
      desc: "Zero-overshoot exponential slide for editorial UI."
    }),
    def("ac-2d-swing-drop", "Pendulum Swing Drop", "tr-2d", "transition", {
      sfx: "pop", distance: 110, rotation: -18, overshoot: 32, duration: 0.75,
      desc: "Drops in from top anchor with damped rotational swing."
    }),
    def("ac-2d-blur-zoom", "Blur Zoom Impact", "tr-2d", "transition", {
      popular: true, sfx: "subdrop", distance: 0, scaleFrom: 145, blur: 28, overshoot: 8, duration: 0.55,
      desc: "Zooms down from 145% while optical blur snaps sharp."
    }),
    def("ac-2d-squash-stretch", "Squash & Stretch Pop", "tr-2d", "transition", {
      popular: true, sfx: "pop", distance: 90, scaleFrom: 45, overshoot: 38, duration: 0.72,
      desc: "Cartoon-crisp non-uniform X/Y squash into clean settle."
    }),
    def("ac-2d-whip-slide", "Whip Pan Slide", "tr-2d", "transition", {
      sfx: "whoosh", distance: 420, blur: 36, skewX: 16, overshoot: 10, direction: "left", duration: 0.42,
      desc: "High-velocity directional whip with directional motion blur."
    }),
    def("ac-2d-mask-unfold", "Mask Curtain Unfold", "tr-2d", "transition", {
      popular: true, sfx: "click", distance: 40, overshoot: 0, opacityFade: false, duration: 0.58,
      desc: "Clean vector wipe expanding outward from center seam."
    }),
    def("ac-2d-arc-swoop", "Curved Arc Swoop", "tr-2d", "transition", {
      sfx: "whoosh", distance: 200, rotation: -12, overshoot: 16, duration: 0.68,
      desc: "Follows a graceful curved Bezier path into final rest."
    }),
    def("ac-2d-corner-pivot", "Corner Hinge Reveal", "tr-2d", "transition", {
      sfx: "tick", distance: 0, rotation: -26, scaleFrom: 82, overshoot: 22, duration: 0.62,
      desc: "Pivots crisply around the bottom-left anchor hinge."
    }),
    def("ac-2d-snap-fade", "Micro Scale Fade", "tr-2d", "transition", {
      sfx: "click", distance: 26, scaleFrom: 94, overshoot: 0, duration: 0.38,
      desc: "Restrained Linear/Apple-style 6% scale + opacity settle."
    }),
    def("ac-2d-double-bounce", "Double-Beat Bounce", "tr-2d", "transition", {
      sfx: "pop", distance: 140, scaleFrom: 70, overshoot: 44, duration: 0.82,
      desc: "Energetic two-peak rebound ideal for badges and callouts."
    }),

    /* --- 3D Transitions (10) --- */
    def("ac-3d-flip-x", "3D Flip Up (X-Axis)", "tr-3d", "transition", {
      popular: true, threeD: true, sfx: "whoosh", rotation: -78, distance: 70, overshoot: 24, duration: 0.7,
      desc: "Rotates forward along X-axis with elastic perspective settle."
    }),
    def("ac-3d-flip-y", "3D Card Turn (Y-Axis)", "tr-3d", "transition", {
      popular: true, threeD: true, sfx: "whoosh", rotation: -85, distance: 60, overshoot: 20, duration: 0.68,
      desc: "Swivels around vertical Y-axis like a physical product card."
    }),
    def("ac-3d-perspective-door", "Perspective Door Swing", "tr-3d", "transition", {
      threeD: true, sfx: "tick", rotation: 72, distance: 0, overshoot: 28, duration: 0.78,
      desc: "Hinged edge door opening into 3D space with damped bounce."
    }),
    def("ac-3d-z-fly", "Z-Depth Camera Fly", "tr-3d", "transition", {
      popular: true, threeD: true, sfx: "subdrop", distance: 320, scaleFrom: 48, blur: 18, overshoot: 12, duration: 0.65,
      desc: "Emerges from deep Z-space into crisp foreground focus."
    }),
    def("ac-3d-isometric-tilt", "Isometric Pitch Reveal", "tr-3d", "transition", {
      popular: true, threeD: true, sfx: "whoosh", rotateX: 32, rotateY: -28, distance: 110, scaleFrom: 88, overshoot: 14, duration: 0.72,
      desc: "Enters pitched on X & Y axes then locks flat to viewer."
    }),
    def("ac-3d-origami-unfold", "Origami 3D Unfold", "tr-3d", "transition", {
      threeD: true, sfx: "click", rotation: -90, scaleFrom: 78, overshoot: 18, duration: 0.74,
      desc: "Unfolds from a razor-thin 90° plane with crisp shadow."
    }),
    def("ac-3d-spiral-swivel", "Spiral Z-Swivel", "tr-3d", "transition", {
      threeD: true, sfx: "whoosh", rotateY: 48, rotation: -18, distance: 140, scaleFrom: 65, overshoot: 24, duration: 0.75,
      desc: "Combined Y-turn and Z-spin landing smoothly on mark."
    }),
    def("ac-3d-tumble-drop", "Tumbling 3D Drop", "tr-3d", "transition", {
      threeD: true, sfx: "pop", rotateX: -55, rotateY: 22, distance: 190, overshoot: 34, duration: 0.8,
      desc: "Falls from above with playful multi-axis tilt and bounce."
    }),
    def("ac-3d-horizon-rise", "Horizon Floor Rise", "tr-3d", "transition", {
      threeD: true, sfx: "whoosh", rotateX: 62, distance: 130, overshoot: 10, duration: 0.66,
      desc: "Lifts cleanly up from a tilted floor horizon plane."
    }),
    def("ac-3d-orbit-reveal", "Orbital Arc Reveal", "tr-3d", "transition", {
      threeD: true, sfx: "whoosh", rotation: 40, distance: 220, scaleFrom: 76, overshoot: 14, duration: 0.72,
      desc: "Sweeps along a 3D orbital arc around the center axis."
    }),

    /* --- Text Animators (10) --- */
    def("ac-txt-char-rise", "Per-Character Mask Rise", "text", "transition", {
      popular: true, sfx: "tick", distance: 56, overshoot: 12, stagger: 0.035, duration: 0.75,
      desc: "Characters rise sequentially from a clean baseline mask."
    }),
    def("ac-txt-word-cascade", "Word Stagger Cascade", "text", "transition", {
      popular: true, sfx: "whoosh", distance: 72, overshoot: 22, stagger: 0.07, duration: 0.8,
      desc: "Each word drops in with individual spring overshoot."
    }),
    def("ac-txt-tracking-snap", "Cinematic Tracking Snap", "text", "transition", {
      popular: true, sfx: "whoosh", distance: 0, blur: 10, overshoot: 0, duration: 0.7,
      desc: "Wide letter-spacing contracts tightly into crisp alignment."
    }),
    def("ac-txt-typewriter", "Live Typewriter Cursor", "text", "transition", {
      popular: true, sfx: "click", distance: 0, opacityFade: false, stagger: 0.045, duration: 0.85,
      desc: "Stepped character reveal led by a blinking terminal caret."
    }),
    def("ac-txt-elastic-wave", "Elastic Baseline Wave", "text", "transition", {
      sfx: "pop", distance: 64, scaleFrom: 60, overshoot: 36, stagger: 0.04, duration: 0.82,
      desc: "Playful vertical wave rippling across every letter."
    }),
    def("ac-txt-blur-evaporate", "Optical Blur Dissolve", "text", "transition", {
      sfx: "whoosh", distance: 18, blur: 24, overshoot: 0, stagger: 0.03, duration: 0.7,
      desc: "Letters focus out of soft optical blur in random order."
    }),
    def("ac-txt-kinetic-slam", "Kinetic Impact Slam", "text", "transition", {
      popular: true, sfx: "subdrop", distance: 0, scaleFrom: 185, overshoot: 24, duration: 0.48,
      desc: "Heavy bold title slams down with micro-rebound impact."
    }),
    def("ac-txt-line-split", "Masked Line Split", "text", "transition", {
      sfx: "click", distance: 48, opacityFade: false, overshoot: 0, duration: 0.62,
      desc: "Two lines emerge cleanly from a central horizontal divider."
    }),
    def("ac-txt-glitch-decode", "Cipher Glitch Decode", "text", "transition", {
      sfx: "glitch", distance: 12, overshoot: 0, stagger: 0.03, duration: 0.72,
      desc: "Scrambles through glyphs before locking onto target copy."
    }),
    def("ac-txt-ransom-12fps", "12fps Cutout Pop", "text", "transition", {
      popular: true, sfx: "pop", distance: 32, rotation: -8, overshoot: 20, posterizeFps: 12, duration: 0.6,
      desc: "Stop-motion posterizeTime(12) tactile magazine letter pop."
    }),

    /* --- Continuous Effects (8) --- */
    def("ac-fx-levitate", "Levitate Float Loop", "effects", "effect", {
      popular: true, sfx: "chord", frequency: 0.65, amplitude: 14, duration: 2.0,
      desc: "Weightless sinusoidal vertical float with subtle tilt."
    }),
    def("ac-fx-wiggle-pos", "Organic Position Wiggle", "effects", "effect", {
      popular: true, sfx: "click", frequency: 1.4, amplitude: 16, duration: 2.0,
      desc: "Smooth handheld drift driven by slider-linked wiggle."
    }),
    def("ac-fx-breathe", "Subtle Scale Breathe", "effects", "effect", {
      sfx: "chord", frequency: 0.55, amplitude: 6, duration: 2.0,
      desc: "Gentle 97%–103% breathing pulse for hero UI mockups."
    }),
    def("ac-fx-pendulum", "Magnetic Pendulum", "effects", "effect", {
      sfx: "tick", frequency: 0.9, amplitude: 11, duration: 2.0,
      desc: "Continuous damped rock around the top anchor point."
    }),
    def("ac-fx-3d-hover", "3D Gyro Hover Tilt", "effects", "effect", {
      popular: true, threeD: true, sfx: "chord", frequency: 0.5, amplitude: 12, duration: 2.0,
      desc: "Slow Lissajous pitch/yaw drift for glass SaaS cards."
    }),
    def("ac-fx-pulse-beat", "Heartbeat Elastic Pulse", "effects", "effect", {
      sfx: "pop", frequency: 1.25, amplitude: 10, duration: 1.6,
      desc: "Rhythmic double-thump scale emphasis for CTA buttons."
    }),
    def("ac-fx-stopmotion-12", "12fps Hand-Drawn Jitter", "effects", "effect", {
      popular: true, sfx: "tick", frequency: 12, amplitude: 5, posterizeFps: 12, duration: 2.0,
      desc: "Posterized 12fps micro-rotation & offset for collage feel."
    }),
    def("ac-fx-chromatic-shimmer", "Chromatic Pulse Shimmer", "effects", "effect", {
      sfx: "glitch", frequency: 2.2, amplitude: 8, duration: 1.8,
      desc: "Subtle periodic RGB edge flash & specular sheen pass."
    }),

    /* --- Precomps & Accents (8) --- */
    def("ac-acc-burst-ring", "Geometric Burst Ring", "accents", "accent", {
      popular: true, sfx: "pop", duration: 0.55, scaleFrom: 20, overshoot: 15,
      desc: "Expanding radial stroke rays + concentric circle accent."
    }),
    def("ac-acc-sparkle-pop", "4-Point Sparkle Pop", "accents", "accent", {
      popular: true, sfx: "chord", duration: 0.65, scaleFrom: 0, overshoot: 28,
      desc: "Crisp geometric star cluster popping with staggered rotation."
    }),
    def("ac-acc-arrow-draw", "Trim-Path Arrow Callout", "accents", "accent", {
      popular: true, sfx: "whoosh", duration: 0.6, overshoot: 0,
      desc: "Curved vector arrow drawing cleanly onto any UI target."
    }),
    def("ac-acc-check-draw", "Success Checkmark Ring", "accents", "accent", {
      sfx: "pop", duration: 0.62, overshoot: 24,
      desc: "Circular trim-path seal with snappy vector check stroke."
    }),
    def("ac-acc-lower-third", "Minimal Lower Third", "accents", "accent", {
      popular: true, sfx: "whoosh", duration: 0.72, distance: 120, overshoot: 10,
      desc: "Two-tone editorial accent bar + auto-masked title lockup."
    }),
    def("ac-acc-callout-pin", "HUD Target Callout Pin", "accents", "accent", {
      sfx: "tick", duration: 0.68, overshoot: 12,
      desc: "Animated elbow leader line with crisp dot anchor & label."
    }),
    def("ac-acc-speed-lines", "Kinetic Speed Lines", "accents", "accent", {
      sfx: "whoosh", duration: 0.45, overshoot: 0,
      desc: "Directional comic/editorial motion streaks for emphasis."
    }),
    def("ac-acc-click-ripple", "Cursor Click Ripple", "accents", "accent", {
      popular: true, sfx: "click", duration: 0.52, overshoot: 0,
      desc: "Dual concentric touch/click rings fading cleanly outward."
    }),

    /* --- Camera & Cuts (6) --- */
    def("ac-cam-whip-pan", "Whip Pan Cut (RGB)", "camera", "camera", {
      popular: true, sfx: "whoosh", duration: 0.4, blur: 40, direction: "left",
      desc: "Adjustment-layer directional whip with subtle chromatic split."
    }),
    def("ac-cam-optics-zoom", "Optical Zoom Push", "camera", "camera", {
      popular: true, sfx: "subdrop", duration: 0.48, scaleFrom: 135, blur: 24,
      desc: "Reverse-lens optics bulge zoom seamlessly bridging cuts."
    }),
    def("ac-cam-glitch-cut", "Scanline Glitch Cut", "camera", "camera", {
      sfx: "glitch", duration: 0.34, blur: 8,
      desc: "3-frame horizontal slice displacement with RGB phosphor flash."
    }),
    def("ac-cam-luma-wipe", "Geometric Luma Wipe", "camera", "camera", {
      sfx: "whoosh", duration: 0.55,
      desc: "Multi-band staggered Venetian wipe across full frame."
    }),
    def("ac-cam-film-flash", "35mm Film-Burn Flash", "camera", "camera", {
      popular: true, sfx: "subdrop", duration: 0.36,
      desc: "Warm amber halation exposure flash between hard scene cuts."
    }),
    def("ac-cam-split-curtain", "Diagonal Split Curtain", "camera", "camera", {
      sfx: "whoosh", duration: 0.52,
      desc: "Two crisp opposing matte blades parting along a 18° diagonal."
    })
  ];

  var WINGMAN_PRESETS = [
    { id: "smooth",    label: "Smooth",    inInf: 72, outInf: 45, curve: [0.45, 0, 0.28, 1] },
    { id: "snappy",    label: "Snappy",    inInf: 88, outInf: 20, curve: [0.16, 1, 0.3, 1] },
    { id: "punchy",    label: "Punchy",    inInf: 92, outInf: 75, curve: [0.75, 0, 0.12, 1] },
    { id: "expo-out",  label: "Expo Out",  inInf: 95, outInf: 12, curve: [0.12, 1, 0.2, 1] },
    { id: "expo-in",   label: "Expo In",   inInf: 15, outInf: 92, curve: [0.8, 0, 0.88, 0] },
    { id: "linear",    label: "Linear",    inInf: 0.1, outInf: 0.1, curve: [0, 0, 1, 1] }
  ];

  var ANCHOR_POINTS = [
    { id: "tl", label: "Top Left",      ax: 0,   ay: 0 },
    { id: "tc", label: "Top Center",    ax: 0.5, ay: 0 },
    { id: "tr", label: "Top Right",     ax: 1,   ay: 0 },
    { id: "ml", label: "Middle Left",   ax: 0,   ay: 0.5 },
    { id: "mc", label: "Center",        ax: 0.5, ay: 0.5 },
    { id: "mr", label: "Middle Right",  ax: 1,   ay: 0.5 },
    { id: "bl", label: "Bottom Left",   ax: 0,   ay: 1 },
    { id: "bc", label: "Bottom Center", ax: 0.5, ay: 1 },
    { id: "br", label: "Bottom Right",  ax: 1,   ay: 1 }
  ];

  function clone(v) { return JSON.parse(JSON.stringify(v)); }

  function getPreset(id, customList) {
    var i;
    if (Array.isArray(customList)) {
      for (i = 0; i < customList.length; i++) {
        if (customList[i].id === id) { return customList[i]; }
      }
    }
    for (i = 0; i < PRESETS.length; i++) {
      if (PRESETS[i].id === id) { return PRESETS[i]; }
    }
    return null;
  }

  function createSlotConfig(preset) {
    var d = (preset && preset.defaults) || {};
    return {
      presetId: preset ? preset.id : "ac-2d-overshoot-slide",
      enabled: true,
      duration: d.duration != null ? Number(d.duration) : 0.65,
      distance: d.distance != null ? Number(d.distance) : 160,
      offsetX: d.offsetX != null ? Number(d.offsetX) : 0,
      offsetY: d.offsetY != null ? Number(d.offsetY) : 0,
      offsetZ: d.offsetZ != null ? Number(d.offsetZ) : 0,
      overshoot: d.overshoot != null ? Number(d.overshoot) : 18,
      anticipation: d.anticipation != null ? Number(d.anticipation) : 0,
      direction: d.direction || "up",
      scaleFrom: d.scaleFrom != null ? Number(d.scaleFrom) : 100,
      scaleX: d.scaleX != null ? Number(d.scaleX) : (d.scaleFrom != null ? Number(d.scaleFrom) : 100),
      scaleY: d.scaleY != null ? Number(d.scaleY) : (d.scaleFrom != null ? Number(d.scaleFrom) : 100),
      scaleLinked: d.scaleLinked !== false,
      rotation: d.rotation != null ? Number(d.rotation) : 0,
      rotateX: d.rotateX != null ? Number(d.rotateX) : 0,
      rotateY: d.rotateY != null ? Number(d.rotateY) : 0,
      skewX: d.skewX != null ? Number(d.skewX) : 0,
      blur: d.blur != null ? Number(d.blur) : 0,
      opacityFade: d.opacityFade !== false,
      motionBlur: d.motionBlur !== false,
      includeSfx: d.includeSfx !== false,
      easingMode: d.easingMode || "spring",
      bezier: Array.isArray(d.bezier) && d.bezier.length === 4 ? d.bezier.slice() : [0.16, 1, 0.3, 1],
      posterizeFps: Number(d.posterizeFps) || 0,
      frequency: d.frequency != null ? Number(d.frequency) : 1.0,
      amplitude: d.amplitude != null ? Number(d.amplitude) : 14
    };
  }

  function filterPresets(list, opts) {
    opts = opts || {};
    var cat = opts.category || "all";
    var q = String(opts.query || "").trim().toLowerCase();
    var favs = opts.favorites || {};
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      if (cat === "popular" && !p.popular) { continue; }
      if (cat === "favorites" && !favs[p.id]) { continue; }
      if (cat === "custom" && !p.custom) { continue; }
      if (cat !== "all" && cat !== "popular" && cat !== "favorites" && cat !== "custom" && p.category !== cat) { continue; }
      if (q) {
        var hay = (p.id + " " + p.name + " " + p.desc + " " + p.category + " " + p.kind).toLowerCase();
        if (hay.indexOf(q) < 0) { continue; }
      }
      out.push(p);
    }
    return out;
  }

  function directionVector(dirId) {
    for (var i = 0; i < DIRECTIONS.length; i++) {
      if (DIRECTIONS[i].id === dirId) { return { dx: DIRECTIONS[i].dx, dy: DIRECTIONS[i].dy }; }
    }
    return { dx: 0, dy: 1 };
  }

  /* Newton-Raphson cubic-bezier Y(x) evaluator for Custom Bezier easing mode */
  function evalCubicBezier(u, c) {
    if (u <= 0) { return 0; }
    if (u >= 1) { return 1; }
    var x1 = c[0], y1 = c[1], x2 = c[2], y2 = c[3];
    var t = u;
    for (var i = 0; i < 6; i++) {
      var mt = 1 - t;
      var x = 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t;
      var dx = 3 * mt * mt * x1 + 6 * mt * t * (x2 - x1) + 3 * t * t * (1 - x2);
      if (Math.abs(dx) < 1e-6) { break; }
      t = Math.max(0, Math.min(1, t - (x - u) / dx));
    }
    var m = 1 - t;
    return 3 * m * m * t * y1 + 3 * m * t * t * y2 + t * t * t;
  }

  /*
   * Legacy & core overshoot evaluator: factor goes 1 (full offset) -> 0 (resting).
   */
  function evalOvershootOffset(u, overshootPct) {
    if (u <= 0) { return 1; }
    if (u >= 1) { return 0; }
    var ov = Math.max(0, Math.min(60, Number(overshootPct) || 0)) / 100;
    if (ov <= 0.001) {
      return Math.pow(2, -10 * u) * (1 - u);
    }
    var freq = 1.45 + ov * 1.3;
    var decay = 6.2 - ov * 2.2;
    return Math.exp(-decay * u) * Math.cos(u * freq * Math.PI * 2);
  }

  /*
   * Advanced Motion Curve Evaluator supporting all 5 Easing Modes + Anticipation dip.
   * Returns offset factor f where f(0)=1 (full offset) and f(1)=0 (at rest).
   */
  function evalCurveOffset(u, cfg) {
    if (u <= 0) { return 1; }
    if (u >= 1) { return 0; }
    cfg = cfg || {};
    var mode = cfg.easingMode || "spring";
    var ant = Math.max(0, Math.min(35, Number(cfg.anticipation) || 0)) / 100;
    var f;
    if (mode === "expo") {
      f = Math.pow(2, -10 * u) * (1 - u);
    } else if (mode === "back") {
      var c1 = 1.70158 + (Number(cfg.overshoot) || 18) * 0.05;
      var c3 = c1 + 1;
      var progress = 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
      f = 1 - progress;
    } else if (mode === "elastic") {
      var ov = Math.max(8, Math.min(60, Number(cfg.overshoot) || 32)) / 100;
      f = Math.exp(-(4.5 - ov * 1.6) * u) * Math.cos(u * (2.2 + ov * 2.0) * Math.PI * 2);
    } else if (mode === "bezier") {
      var bz = Array.isArray(cfg.bezier) && cfg.bezier.length === 4 ? cfg.bezier : [0.16, 1, 0.3, 1];
      f = 1 - evalCubicBezier(u, bz);
    } else {
      f = evalOvershootOffset(u, cfg.overshoot != null ? cfg.overshoot : 18);
    }
    /* Optional early anticipation wind-up (pulls slightly further back before launching) */
    if (ant > 0.001 && u < 0.28) {
      f += Math.sin((u / 0.28) * Math.PI) * ant * 0.65;
    }
    return f;
  }

  function computeLayerShift(layerCount, opts) {
    opts = opts || {};
    var n = Math.max(0, Math.floor(Number(layerCount) || 0));
    var stepFrames = Math.max(0, Number(opts.stepFrames != null ? opts.stepFrames : 3));
    var fps = Math.max(1, Number(opts.fps) || 30);
    var baseTime = Number(opts.baseTime) || 0;
    var order = opts.order || "forward";
    var stepSec = stepFrames / fps;
    var indices = [];
    var i;
    for (i = 0; i < n; i++) { indices.push(i); }

    if (order === "reverse") {
      indices.reverse();
    } else if (order === "center") {
      var mid = (n - 1) / 2;
      indices.sort(function (a, b) {
        var da = Math.abs(a - mid), db = Math.abs(b - mid);
        return da === db ? a - b : da - db;
      });
    } else if (order === "random") {
      var seed = Number(opts.seed) || 42;
      for (i = indices.length - 1; i > 0; i--) {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        var j = seed % (i + 1);
        var tmp = indices[i]; indices[i] = indices[j]; indices[j] = tmp;
      }
    }

    var offsets = new Array(n);
    for (i = 0; i < indices.length; i++) {
      offsets[indices[i]] = Math.round((baseTime + i * stepSec) * 10000) / 10000;
    }
    return {
      order: order,
      stepFrames: stepFrames,
      stepSec: Math.round(stepSec * 10000) / 10000,
      totalSpan: n > 1 ? Math.round((n - 1) * stepSec * 10000) / 10000 : 0,
      startTimes: offsets
    };
  }

  function computeAnchorMove(rect, currentAnchor, currentPos, scale, ax, ay) {
    rect = rect || { left: 0, top: 0, width: 400, height: 240 };
    currentAnchor = currentAnchor || [0, 0];
    currentPos = currentPos || [960, 540];
    scale = scale || [100, 100];
    var newAx = rect.left + rect.width * ax;
    var newAy = rect.top + rect.height * ay;
    var dx = (newAx - currentAnchor[0]) * (scale[0] / 100);
    var dy = (newAy - currentAnchor[1]) * (scale[1] / 100);
    var newAnchor = [Math.round(newAx * 100) / 100, Math.round(newAy * 100) / 100];
    var newPos = [Math.round((currentPos[0] + dx) * 100) / 100, Math.round((currentPos[1] + dy) * 100) / 100];
    if (currentAnchor.length > 2) { newAnchor.push(currentAnchor[2]); }
    if (currentPos.length > 2) { newPos.push(currentPos[2]); }
    return { anchor: newAnchor, position: newPos };
  }

  function wingmanToCurve(intensity, bias) {
    var k = Math.max(1, Math.min(99, Number(intensity != null ? intensity : 72)));
    var b = Math.max(-50, Math.min(50, Number(bias || 0)));
    var outInf = Math.max(0.1, Math.min(99, k * (1 - b / 100)));
    var inInf = Math.max(0.1, Math.min(99, k * (1 + b / 100)));
    var x1 = Math.round((outInf / 100) * 0.9 * 100) / 100;
    var x2 = Math.round((1 - (inInf / 100) * 0.9) * 100) / 100;
    return {
      inInfluence: Math.round(inInf * 10) / 10,
      outInfluence: Math.round(outInf * 10) / 10,
      curve: [x1, 0, x2, 1]
    };
  }

  /* Strict-ES3 helper chunk shared by marker-driven expressions */
  function es3EaseBlock(mode, bz, ant) {
    var c = Array.isArray(bz) && bz.length === 4 ? bz : [0.16, 1, 0.3, 1];
    var antVal = Math.max(0, Math.min(35, Number(ant) || 0)) / 100;
    return [
      "function mfEase(u, ov) {",
      "  if (u <= 0) { return 1; }",
      "  if (u >= 1) { return 0; }",
      "  var f;",
      mode === "expo"
        ? "  f = Math.pow(2, -10 * u) * (1 - u);"
        : (mode === "back"
          ? "  var c1 = 1.70158 + ov * 5; var c3 = c1 + 1; f = -(c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2));"
          : (mode === "elastic"
            ? "  f = Math.exp(-(4.5 - ov * 1.6) * u) * Math.cos(u * (2.2 + ov * 2.0) * Math.PI * 2);"
            : (mode === "bezier"
              ? "  var t = u; var it; for (it = 0; it < 5; it++) { var mt = 1 - t; var x = 3 * mt * mt * t * " + c[0] + " + 3 * mt * t * t * " + c[2] + " + t * t * t; var dx = 3 * mt * mt * " + c[0] + " + 6 * mt * t * " + (c[2] - c[0]) + " + 3 * t * t * " + (1 - c[2]) + "; if (Math.abs(dx) < 0.0001) { break; } t = Math.max(0, Math.min(1, t - (x - u) / dx)); } var m = 1 - t; f = 1 - (3 * m * m * t * " + c[1] + " + 3 * m * t * t * " + c[3] + " + t * t * t);"
              : "  if (ov <= 0.01) { f = Math.pow(2, -10 * u) * (1 - u); } else { var fr = 1.45 + ov * 1.3; var dc = 6.2 - ov * 2.2; f = Math.exp(-dc * u) * Math.cos(u * fr * Math.PI * 2); }"))),
      antVal > 0.001 ? ("  if (u < 0.28) { f += Math.sin((u / 0.28) * Math.PI) * " + (antVal * 0.65).toFixed(4) + "; }") : "",
      "  return f;",
      "}"
    ].filter(Boolean).join("\n");
  }

  /*
   * Strict-ES3 Marker-Driven Expression builder for single slot or combined IN + FX + OUT stack.
   */
  function buildMarkerExpression(propKey, opts) {
    opts = opts || {};
    var slot = opts.slot || "in";
    var dir = directionVector(opts.direction || "up");
    var pFps = Number(opts.posterizeFps) || ((opts.presetId === "ac-txt-ransom-12fps" || opts.presetId === "ac-fx-stopmotion-12") ? 12 : 0);
    var header = pFps > 0 ? ("posterizeTime(" + pFps + ");\n") : "";

    var lines = [
      header + "/* MotionForge Composer — Non-Destructive Marker Rig (" + propKey + ") */",
      es3EaseBlock(opts.easingMode || "spring", opts.bezier, opts.anticipation),
      "function mfFindMarker(tag, fallback) {",
      "  var mk = thisLayer.marker; var i;",
      "  for (i = 1; i <= mk.numKeys; i++) {",
      "    if (mk.key(i).comment === tag) { return mk.key(i).time; }",
      "  }",
      "  return fallback;",
      "}",
      "var dIn = Math.max(0.05, effect(\"MF Composer · In Duration\")(1));",
      "var dOut = Math.max(0.05, effect(\"MF Composer · Out Duration\")(1));",
      "var ov = Math.max(0, Math.min(60, effect(\"MF Composer · Overshoot (%)\")(1))) / 100;",
      "var tInEnd = mfFindMarker(\"MF IN\", inPoint + dIn);",
      "var tOutStart = mfFindMarker(\"MF OUT\", outPoint - dOut);",
      "var fIn = " + (slot === "out" ? "0" : "(time < tInEnd ? mfEase((time - inPoint) / Math.max(0.05, tInEnd - inPoint), ov) : 0)") + ";",
      "var fOut = " + (slot === "in" ? "0" : "(time > tOutStart ? mfEase(1 - (time - tOutStart) / Math.max(0.05, outPoint - tOutStart), ov) : 0)") + ";",
      "var f = Math.abs(fIn) >= Math.abs(fOut) ? fIn : fOut;"
    ];

    if (propKey === "position") {
      lines.push("var dist = effect(\"MF Composer · Distance\")(1);");
      lines.push("var ox = (" + dir.dx + " * dist + " + (Number(opts.offsetX) || 0) + ") * f;");
      lines.push("var oy = (" + dir.dy + " * dist + " + (Number(opts.offsetY) || 0) + ") * f;");
      lines.push("var oz = " + (Number(opts.offsetZ) || 0) + " * f;");
      lines.push("value.length > 2 ? [value[0] + ox, value[1] + oy, value[2] + oz] : [value[0] + ox, value[1] + oy];");
    } else if (propKey === "scale") {
      var scX = opts.scaleX != null ? Number(opts.scaleX) : (opts.scaleFrom != null ? Number(opts.scaleFrom) : 100);
      var scY = opts.scaleY != null ? Number(opts.scaleY) : scX;
      lines.push("var scFrom = effect(\"MF Composer · Scale From (%)\")(1);");
      lines.push("var ratioY = " + (scX > 0 ? (scY / scX).toFixed(4) : "1") + ";");
      lines.push("var kx = (scFrom / 100 - 1) * f;");
      lines.push("var ky = ((scFrom * ratioY) / 100 - 1) * f;");
      lines.push("var sx = value[0] * (1 + kx); var sy = value[1] * (1 + ky);");
      lines.push("value.length > 2 ? [sx, sy, value[2]] : [sx, sy];");
    } else if (propKey === "rotation" || propKey === "rotateX" || propKey === "rotateY") {
      lines.push("var rot = effect(\"MF Composer · Rotation (deg)\")(1);");
      lines.push("value + rot * f;");
    } else if (propKey === "opacity") {
      lines.push("var aIn = " + (slot === "out" ? "1" : "linear(time, inPoint, Math.min(tInEnd, inPoint + dIn * 0.6), 0, 1)") + ";");
      lines.push("var aOut = " + (slot === "in" ? "1" : "linear(time, Math.max(tOutStart, outPoint - dOut * 0.6), outPoint, 1, 0)") + ";");
      lines.push("value * aIn * aOut;");
    } else if (propKey === "blur") {
      lines.push("var bl = effect(\"MF Composer · Blur (px)\")(1);");
      lines.push("Math.max(0, bl * Math.abs(f));");
    }
    return lines.join("\n");
  }

  function buildEffectExpression(presetId) {
    if (presetId === "ac-fx-levitate") {
      return [
        "/* MotionForge Composer · Levitate Float */",
        "var freq = effect(\"MF Effect · Frequency\")(1);",
        "var amp = effect(\"MF Effect · Amplitude\")(1);",
        "var dy = Math.sin(time * freq * Math.PI * 2) * amp;",
        "value.length > 2 ? [value[0], value[1] + dy, value[2]] : [value[0], value[1] + dy];"
      ].join("\n");
    }
    if (presetId === "ac-fx-wiggle-pos") {
      return [
        "/* MotionForge Composer · Organic Wiggle */",
        "var freq = effect(\"MF Effect · Frequency\")(1);",
        "var amp = effect(\"MF Effect · Amplitude\")(1);",
        "wiggle(freq, amp);"
      ].join("\n");
    }
    if (presetId === "ac-fx-breathe") {
      return [
        "/* MotionForge Composer · Subtle Breathe */",
        "var freq = effect(\"MF Effect · Frequency\")(1);",
        "var amp = effect(\"MF Effect · Amplitude\")(1);",
        "var s = 1 + (Math.sin(time * freq * Math.PI * 2) * amp) / 100;",
        "value.length > 2 ? [value[0] * s, value[1] * s, value[2]] : [value[0] * s, value[1] * s];"
      ].join("\n");
    }
    if (presetId === "ac-fx-pendulum") {
      return [
        "/* MotionForge Composer · Magnetic Pendulum */",
        "var freq = effect(\"MF Effect · Frequency\")(1);",
        "var amp = effect(\"MF Effect · Amplitude\")(1);",
        "value + Math.sin(time * freq * Math.PI * 2) * amp;"
      ].join("\n");
    }
    if (presetId === "ac-fx-3d-hover") {
      return [
        "/* MotionForge Composer · 3D Gyro Hover */",
        "var freq = effect(\"MF Effect · Frequency\")(1);",
        "var amp = effect(\"MF Effect · Amplitude\")(1);",
        "value + Math.sin(time * freq * Math.PI * 2) * amp;"
      ].join("\n");
    }
    if (presetId === "ac-fx-pulse-beat") {
      return [
        "/* MotionForge Composer · Heartbeat Elastic Pulse */",
        "var freq = effect(\"MF Effect · Frequency\")(1);",
        "var amp = effect(\"MF Effect · Amplitude\")(1);",
        "var ph = (time * freq) % 1;",
        "var beat = Math.exp(-ph * 9) * Math.sin(ph * Math.PI * 4);",
        "var s = 1 + (beat * amp) / 100;",
        "value.length > 2 ? [value[0] * s, value[1] * s, value[2]] : [value[0] * s, value[1] * s];"
      ].join("\n");
    }
    if (presetId === "ac-fx-stopmotion-12") {
      return [
        "/* MotionForge Composer · 12fps Hand-Drawn Jitter */",
        "posterizeTime(12);",
        "var amp = effect(\"MF Effect · Amplitude\")(1);",
        "wiggle(12, amp);"
      ].join("\n");
    }
    return [
      "/* MotionForge Composer · Continuous Motion */",
      "var freq = effect(\"MF Effect · Frequency\")(1);",
      "var amp = effect(\"MF Effect · Amplitude\")(1);",
      "wiggle(freq, amp);"
    ].join("\n");
  }

  function buildApplyPayload(preset, settings, slot) {
    if (!preset) { return null; }
    settings = settings || {};
    var d = preset.defaults || {};
    var activeSlot = slot || (preset.kind === "effect" ? "effect" : (preset.kind === "transition" ? "in" : "insert"));
    var engineMode = settings.engineMode === "keyframes" ? "keyframes" : "marker-rig";
    var scFrom = Number(settings.scaleFrom != null ? settings.scaleFrom : d.scaleFrom);
    if (!isFinite(scFrom)) { scFrom = 100; }
    var scX = Number(settings.scaleX != null ? settings.scaleX : scFrom);
    var scY = Number(settings.scaleY != null ? settings.scaleY : scFrom);
    var cfg = {
      durationIn: Number(settings.durationIn != null ? settings.durationIn : (settings.duration != null ? settings.duration : d.duration)) || 0.65,
      durationOut: Number(settings.durationOut != null ? settings.durationOut : (settings.duration != null ? settings.duration : d.duration)) || 0.65,
      distance: Number(settings.distance != null ? settings.distance : d.distance) || 0,
      offsetX: Number(settings.offsetX != null ? settings.offsetX : d.offsetX) || 0,
      offsetY: Number(settings.offsetY != null ? settings.offsetY : d.offsetY) || 0,
      offsetZ: Number(settings.offsetZ != null ? settings.offsetZ : d.offsetZ) || 0,
      overshoot: Number(settings.overshoot != null ? settings.overshoot : d.overshoot) || 0,
      anticipation: Number(settings.anticipation != null ? settings.anticipation : d.anticipation) || 0,
      direction: settings.direction || d.direction || "up",
      scaleFrom: scFrom,
      scaleX: isFinite(scX) ? scX : scFrom,
      scaleY: isFinite(scY) ? scY : scFrom,
      rotation: Number(settings.rotation != null ? settings.rotation : d.rotation) || 0,
      rotateX: Number(settings.rotateX != null ? settings.rotateX : d.rotateX) || 0,
      rotateY: Number(settings.rotateY != null ? settings.rotateY : d.rotateY) || 0,
      skewX: Number(settings.skewX != null ? settings.skewX : d.skewX) || 0,
      blur: Number(settings.blur != null ? settings.blur : d.blur) || 0,
      opacityFade: settings.opacityFade != null ? !!settings.opacityFade : d.opacityFade !== false,
      motionBlur: settings.motionBlur !== false,
      includeSfx: settings.includeSfx !== false,
      easingMode: settings.easingMode || d.easingMode || "spring",
      bezier: Array.isArray(settings.bezier) ? settings.bezier.slice() : (d.bezier || [0.16, 1, 0.3, 1]),
      posterizeFps: Number(settings.posterizeFps != null ? settings.posterizeFps : d.posterizeFps) || 0,
      frequency: Number(settings.frequency != null ? settings.frequency : d.frequency) || 1.2,
      amplitude: Number(settings.amplitude != null ? settings.amplitude : d.amplitude) || 14
    };

    var expressions = {};
    var sliders = [];
    if (preset.kind === "effect") {
      sliders = [
        { name: "MF Effect · Frequency", value: cfg.frequency },
        { name: "MF Effect · Amplitude", value: cfg.amplitude }
      ];
      var fxProp = (preset.id === "ac-fx-breathe" || preset.id === "ac-fx-pulse-beat")
        ? "scale"
        : (preset.id === "ac-fx-pendulum" ? "rotation" : (preset.id === "ac-fx-3d-hover" ? "rotateY" : "position"));
      expressions[fxProp] = buildEffectExpression(preset.id);
    } else if (preset.kind === "transition") {
      var primaryRot = preset.threeD ? (cfg.rotateY || cfg.rotateX || cfg.rotation) : cfg.rotation;
      sliders = [
        { name: "MF Composer · In Duration", value: cfg.durationIn },
        { name: "MF Composer · Out Duration", value: cfg.durationOut },
        { name: "MF Composer · Distance", value: cfg.distance },
        { name: "MF Composer · Overshoot (%)", value: cfg.overshoot },
        { name: "MF Composer · Scale From (%)", value: cfg.scaleX },
        { name: "MF Composer · Rotation (deg)", value: primaryRot },
        { name: "MF Composer · Blur (px)", value: cfg.blur }
      ];
      var exprOpts = Object.assign({}, cfg, { slot: activeSlot, presetId: preset.id });
      if (cfg.distance !== 0 || cfg.offsetX !== 0 || cfg.offsetY !== 0 || cfg.offsetZ !== 0) {
        expressions.position = buildMarkerExpression("position", exprOpts);
      }
      if (cfg.scaleX !== 100 || cfg.scaleY !== 100) {
        expressions.scale = buildMarkerExpression("scale", exprOpts);
      }
      if (cfg.rotation !== 0) { expressions.rotation = buildMarkerExpression("rotation", exprOpts); }
      if (cfg.rotateX !== 0) { expressions.rotateX = buildMarkerExpression("rotateX", exprOpts); }
      if (cfg.rotateY !== 0) { expressions.rotateY = buildMarkerExpression("rotateY", exprOpts); }
      if (cfg.opacityFade) { expressions.opacity = buildMarkerExpression("opacity", exprOpts); }
      if (cfg.blur > 0) { expressions.blur = buildMarkerExpression("blur", exprOpts); }
    }

    /* Apply any user-edited custom expression overrides */
    if (settings.expressionOverrides && typeof settings.expressionOverrides === "object") {
      for (var ek in settings.expressionOverrides) {
        if (Object.prototype.hasOwnProperty.call(settings.expressionOverrides, ek) && settings.expressionOverrides[ek]) {
          expressions[ek] = String(settings.expressionOverrides[ek]);
        }
      }
    }

    return {
      presetId: preset.id,
      presetName: preset.name,
      category: preset.category,
      kind: preset.kind,
      slot: activeSlot,
      engineMode: engineMode,
      threeD: !!(preset.threeD || cfg.rotateX || cfg.rotateY || cfg.offsetZ),
      sfx: preset.sfx || "whoosh",
      settings: cfg,
      directionVec: directionVector(cfg.direction),
      sliders: sliders,
      expressions: expressions
    };
  }

  /*
   * Multi-Slot Stack Compiler: compiles INDEPENDENT IN + FX + OUT slots into one
   * unified After Effects rig payload (strict ES3 expressions + sliders + markers).
   */
  function buildStackPayload(stack, opts) {
    stack = stack || {};
    opts = opts || {};
    var customList = opts.customPresets || [];
    var inSlot = stack.in && stack.in.enabled !== false && stack.in.presetId ? stack.in : null;
    var outSlot = stack.out && stack.out.enabled !== false && stack.out.presetId ? stack.out : null;
    var fxSlot = stack.fx && stack.fx.enabled !== false && stack.fx.presetId ? stack.fx : null;

    var inP = inSlot ? getPreset(inSlot.presetId, customList) : null;
    var outP = outSlot ? getPreset(outSlot.presetId, customList) : null;
    var fxP = fxSlot ? getPreset(fxSlot.presetId, customList) : null;

    var durIn = inSlot ? Math.max(0.08, Number(inSlot.duration) || 0.65) : 0.65;
    var durOut = outSlot ? Math.max(0.08, Number(outSlot.duration) || 0.65) : 0.65;
    var pFps = Math.max(Number(inSlot && inSlot.posterizeFps) || 0, Number(outSlot && outSlot.posterizeFps) || 0, Number(fxSlot && fxSlot.posterizeFps) || 0);
    var header = pFps > 0 ? ("posterizeTime(" + pFps + ");\n") : "";
    var threeD = Boolean(
      (inP && inP.threeD) || (outP && outP.threeD) || (fxP && fxP.threeD) ||
      (inSlot && (inSlot.rotateX || inSlot.rotateY || inSlot.offsetZ)) ||
      (outSlot && (outSlot.rotateX || outSlot.rotateY || outSlot.offsetZ))
    );

    var sliders = [
      { name: "MF Composer · In Duration", value: durIn },
      { name: "MF Composer · Out Duration", value: durOut },
      { name: "MF Composer · In Overshoot (%)", value: inSlot ? Number(inSlot.overshoot) || 0 : 0 },
      { name: "MF Composer · Out Overshoot (%)", value: outSlot ? Number(outSlot.overshoot) || 0 : 0 }
    ];
    if (fxSlot) {
      sliders.push({ name: "MF Effect · Frequency", value: Number(fxSlot.frequency) || 1.0 });
      sliders.push({ name: "MF Effect · Amplitude", value: Number(fxSlot.amplitude) || 12 });
    }

    var inDir = directionVector(inSlot ? inSlot.direction : "up");
    var outDir = directionVector(outSlot ? outSlot.direction : "down");

    var inOx = inSlot ? (inDir.dx * (Number(inSlot.distance) || 0) + (Number(inSlot.offsetX) || 0)) : 0;
    var inOy = inSlot ? (inDir.dy * (Number(inSlot.distance) || 0) + (Number(inSlot.offsetY) || 0)) : 0;
    var inOz = inSlot ? (Number(inSlot.offsetZ) || 0) : 0;
    var outOx = outSlot ? (outDir.dx * (Number(outSlot.distance) || 0) + (Number(outSlot.offsetX) || 0)) : 0;
    var outOy = outSlot ? (outDir.dy * (Number(outSlot.distance) || 0) + (Number(outSlot.offsetY) || 0)) : 0;
    var outOz = outSlot ? (Number(outSlot.offsetZ) || 0) : 0;

    function stackHeader(propLabel) {
      return [
        header + "/* MotionForge Composer Stack (" + propLabel + ") */",
        es3EaseBlock(inSlot ? inSlot.easingMode : "spring", inSlot ? inSlot.bezier : null, inSlot ? inSlot.anticipation : 0).replace("function mfEase", "function mfEaseIn"),
        es3EaseBlock(outSlot ? outSlot.easingMode : "spring", outSlot ? outSlot.bezier : null, outSlot ? outSlot.anticipation : 0).replace("function mfEase", "function mfEaseOut"),
        "function mfFindMarker(tag, fb) { var mk = thisLayer.marker; var i; for (i = 1; i <= mk.numKeys; i++) { if (mk.key(i).comment === tag) { return mk.key(i).time; } } return fb; }",
        "var dIn = Math.max(0.05, effect(\"MF Composer · In Duration\")(1));",
        "var dOut = Math.max(0.05, effect(\"MF Composer · Out Duration\")(1));",
        "var ovIn = Math.max(0, Math.min(60, effect(\"MF Composer · In Overshoot (%)\")(1))) / 100;",
        "var ovOut = Math.max(0, Math.min(60, effect(\"MF Composer · Out Overshoot (%)\")(1))) / 100;",
        "var tInEnd = mfFindMarker(\"MF IN\", inPoint + dIn);",
        "var tOutStart = mfFindMarker(\"MF OUT\", outPoint - dOut);",
        "var fIn = " + (inSlot ? "(time < tInEnd ? mfEaseIn((time - inPoint) / Math.max(0.05, tInEnd - inPoint), ovIn) : 0)" : "0") + ";",
        "var fOut = " + (outSlot ? "(time > tOutStart ? mfEaseOut(1 - (time - tOutStart) / Math.max(0.05, outPoint - tOutStart), ovOut) : 0)" : "0") + ";"
      ];
    }

    var expressions = {};

    /* Position */
    var fxPos = fxP && (fxP.id === "ac-fx-levitate" || fxP.id === "ac-fx-wiggle-pos" || fxP.id === "ac-fx-stopmotion-12");
    if (inOx || inOy || inOz || outOx || outOy || outOz || fxPos) {
      var pLines = stackHeader("position");
      pLines.push("var dx = " + inOx + " * fIn + " + outOx + " * fOut;");
      pLines.push("var dy = " + inOy + " * fIn + " + outOy + " * fOut;");
      pLines.push("var dz = " + inOz + " * fIn + " + outOz + " * fOut;");
      if (fxP && fxP.id === "ac-fx-levitate") {
        pLines.push("dy += Math.sin(time * effect(\"MF Effect · Frequency\")(1) * Math.PI * 2) * effect(\"MF Effect · Amplitude\")(1);");
      } else if (fxP && (fxP.id === "ac-fx-wiggle-pos" || fxP.id === "ac-fx-stopmotion-12")) {
        pLines.push("var w = wiggle(effect(\"MF Effect · Frequency\")(1), effect(\"MF Effect · Amplitude\")(1));");
        pLines.push("dx += w[0] - value[0]; dy += w[1] - value[1];");
      }
      pLines.push("value.length > 2 ? [value[0] + dx, value[1] + dy, value[2] + dz] : [value[0] + dx, value[1] + dy];");
      expressions.position = pLines.join("\n");
    }

    /* Scale */
    var inSx = inSlot ? (Number(inSlot.scaleX) - 100) / 100 : 0;
    var inSy = inSlot ? (Number(inSlot.scaleY) - 100) / 100 : 0;
    var outSx = outSlot ? (Number(outSlot.scaleX) - 100) / 100 : 0;
    var outSy = outSlot ? (Number(outSlot.scaleY) - 100) / 100 : 0;
    var fxScale = fxP && (fxP.id === "ac-fx-breathe" || fxP.id === "ac-fx-pulse-beat");
    if (inSx || inSy || outSx || outSy || fxScale) {
      var sLines = stackHeader("scale");
      sLines.push("var kx = 1 + " + inSx.toFixed(4) + " * fIn + " + outSx.toFixed(4) + " * fOut;");
      sLines.push("var ky = 1 + " + inSy.toFixed(4) + " * fIn + " + outSy.toFixed(4) + " * fOut;");
      if (fxP && fxP.id === "ac-fx-breathe") {
        sLines.push("var bs = 1 + (Math.sin(time * effect(\"MF Effect · Frequency\")(1) * Math.PI * 2) * effect(\"MF Effect · Amplitude\")(1)) / 100; kx *= bs; ky *= bs;");
      } else if (fxP && fxP.id === "ac-fx-pulse-beat") {
        sLines.push("var ph = (time * effect(\"MF Effect · Frequency\")(1)) % 1; var bp = 1 + (Math.exp(-ph * 9) * Math.sin(ph * Math.PI * 4) * effect(\"MF Effect · Amplitude\")(1)) / 100; kx *= bp; ky *= bp;");
      }
      sLines.push("value.length > 2 ? [value[0] * kx, value[1] * ky, value[2]] : [value[0] * kx, value[1] * ky];");
      expressions.scale = sLines.join("\n");
    }

    /* Rotation Z, X, Y */
    var inRz = inSlot ? (Number(inSlot.rotation) || 0) : 0;
    var outRz = outSlot ? (Number(outSlot.rotation) || 0) : 0;
    var fxRz = fxP && fxP.id === "ac-fx-pendulum";
    if (inRz || outRz || fxRz) {
      var rzLines = stackHeader("rotation");
      rzLines.push("var dr = " + inRz + " * fIn + " + outRz + " * fOut;");
      if (fxRz) { rzLines.push("dr += Math.sin(time * effect(\"MF Effect · Frequency\")(1) * Math.PI * 2) * effect(\"MF Effect · Amplitude\")(1);"); }
      rzLines.push("value + dr;");
      expressions.rotation = rzLines.join("\n");
    }

    var inRx = inSlot ? (Number(inSlot.rotateX) || 0) : 0;
    var outRx = outSlot ? (Number(outSlot.rotateX) || 0) : 0;
    if (inRx || outRx) {
      var rxLines = stackHeader("rotateX");
      rxLines.push("value + " + inRx + " * fIn + " + outRx + " * fOut;");
      expressions.rotateX = rxLines.join("\n");
    }

    var inRy = inSlot ? (Number(inSlot.rotateY) || 0) : 0;
    var outRy = outSlot ? (Number(outSlot.rotateY) || 0) : 0;
    var fxRy = fxP && fxP.id === "ac-fx-3d-hover";
    if (inRy || outRy || fxRy) {
      var ryLines = stackHeader("rotateY");
      ryLines.push("var dyR = " + inRy + " * fIn + " + outRy + " * fOut;");
      if (fxRy) { ryLines.push("dyR += Math.sin(time * effect(\"MF Effect · Frequency\")(1) * Math.PI * 2) * effect(\"MF Effect · Amplitude\")(1);"); }
      ryLines.push("value + dyR;");
      expressions.rotateY = ryLines.join("\n");
    }

    /* Opacity */
    if ((inSlot && inSlot.opacityFade) || (outSlot && outSlot.opacityFade)) {
      var oLines = stackHeader("opacity");
      oLines.push("var aIn = " + (inSlot && inSlot.opacityFade ? "linear(time, inPoint, Math.min(tInEnd, inPoint + dIn * 0.6), 0, 1)" : "1") + ";");
      oLines.push("var aOut = " + (outSlot && outSlot.opacityFade ? "linear(time, Math.max(tOutStart, outPoint - dOut * 0.6), outPoint, 1, 0)" : "1") + ";");
      oLines.push("value * aIn * aOut;");
      expressions.opacity = oLines.join("\n");
    }

    /* Gaussian Blur */
    var inBl = inSlot ? (Number(inSlot.blur) || 0) : 0;
    var outBl = outSlot ? (Number(outSlot.blur) || 0) : 0;
    if (inBl > 0 || outBl > 0) {
      var bLines = stackHeader("blur");
      bLines.push("Math.max(0, " + inBl + " * Math.abs(fIn) + " + outBl + " * Math.abs(fOut));");
      expressions.blur = bLines.join("\n");
    }

    /* Custom expression overrides */
    if (opts.expressionOverrides && typeof opts.expressionOverrides === "object") {
      for (var ok in opts.expressionOverrides) {
        if (Object.prototype.hasOwnProperty.call(opts.expressionOverrides, ok) && opts.expressionOverrides[ok]) {
          expressions[ok] = String(opts.expressionOverrides[ok]);
        }
      }
    }

    var labelBits = [];
    if (inP) { labelBits.push("IN:" + inP.name); }
    if (fxP) { labelBits.push("FX:" + fxP.name); }
    if (outP) { labelBits.push("OUT:" + outP.name); }

    return {
      presetId: "mf-custom-stack",
      presetName: labelBits.length ? labelBits.join(" + ") : "Composer Stack",
      category: "custom",
      kind: "transition",
      slot: (inSlot && outSlot) ? "both" : (inSlot ? "in" : (outSlot ? "out" : "effect")),
      engineMode: opts.engineMode === "keyframes" ? "keyframes" : "marker-rig",
      threeD: threeD,
      sfx: (inP && inP.sfx) || (outP && outP.sfx) || "whoosh",
      settings: {
        durationIn: durIn,
        durationOut: durOut,
        distance: inSlot ? inSlot.distance : (outSlot ? outSlot.distance : 0),
        scaleFrom: inSlot ? inSlot.scaleX : 100,
        opacityFade: Boolean((inSlot && inSlot.opacityFade) || (outSlot && outSlot.opacityFade)),
        motionBlur: Boolean((inSlot && inSlot.motionBlur !== false) || (outSlot && outSlot.motionBlur !== false)),
        includeSfx: Boolean((inSlot && inSlot.includeSfx !== false) || (outSlot && outSlot.includeSfx !== false)),
        posterizeFps: pFps
      },
      directionVec: inDir,
      sliders: sliders,
      expressions: expressions
    };
  }

  /* Custom User Preset Creation & Pack Validation */
  function createCustomPreset(name, slotCfg, stackRecipe) {
    var cleanName = String(name || "Custom Motion").trim().slice(0, 48) || "Custom Motion";
    var id = "custom-" + cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Date.now().toString(36).slice(-4);
    var base = clone(slotCfg || createSlotConfig(PRESETS[0]));
    return {
      id: id,
      name: cleanName,
      category: "tr-2d",
      kind: "transition",
      custom: true,
      slotSupport: ["in", "out", "both"],
      popular: false,
      threeD: Boolean(base.rotateX || base.rotateY || base.offsetZ),
      sfx: base.sfx || "whoosh",
      desc: stackRecipe ? "Saved multi-slot IN + FX + OUT recipe." : "Custom edited transition preset.",
      defaults: base,
      recipe: stackRecipe ? clone(stackRecipe) : null
    };
  }

  function exportCustomPack(customList) {
    return JSON.stringify({
      schema: "motionforge.composer.pack.v1",
      exportedAt: new Date().toISOString(),
      presets: Array.isArray(customList) ? customList : []
    }, null, 2);
  }

  var SLOT_MODEL = createSlotConfig(null), SLOT_NAMES = ["in", "out", "both", "effect", "insert"];
  function ids(list) { return list.map(function (x) { return x.id; }); }

  /* A slot's settings as createSlotConfig makes them, whatever the file said. */
  function importSlot(v) {
    var c = safe.like(v, SLOT_MODEL);
    c.direction = safe.oneOf(c.direction, ids(DIRECTIONS), SLOT_MODEL.direction);
    c.easingMode = safe.oneOf(c.easingMode, ids(EASING_MODES), SLOT_MODEL.easingMode);
    return c;
  }

  /*
   * The presets of a pack, or of the list saved on this computer. Only known
   * fields come through, so a pack from someone else cannot break the tab or
   * carry text that matters to a script. Throws when it is not a pack.
   */
  function importCustomPack(json) {
    var parsed = typeof json === "string" ? safe.parse(json) : json, seen = {};
    if (!parsed || !Array.isArray(parsed.presets)) { throw new Error("Invalid Composer preset pack JSON."); }
    return parsed.presets.slice(0, safe.MAX_ITEMS).map(function (p, i) {
      var name = p && safe.text(p.name, 48), id = p && safe.id(p.id), r = p && p.recipe, slots;
      if (!name || !p.defaults || typeof p.defaults !== "object") { return null; }
      if (!id || seen[id]) { id = "custom-" + i + "-" + Date.now().toString(36); }
      seen[id] = true;
      slots = (Array.isArray(p.slotSupport) ? p.slotSupport : []).filter(function (x) { return SLOT_NAMES.indexOf(x) >= 0; });
      return {
        id: id, name: name, custom: true, popular: false, threeD: p.threeD === true,
        category: safe.oneOf(p.category, ids(CATEGORIES), "tr-2d"),
        kind: safe.oneOf(p.kind, ["transition", "effect", "accent", "camera"], "transition"),
        slotSupport: slots.length ? slots : ["in", "out", "both"],
        sfx: safe.text(p.sfx, 20, "whoosh"), desc: safe.text(p.desc, 200, "Custom edited transition preset."), motion: safe.text(p.motion, 40),
        defaults: importSlot(p.defaults),
        recipe: r && typeof r === "object" ? { in: r.in ? importSlot(r.in) : null, fx: r.fx ? importSlot(r.fx) : null, out: r.out ? importSlot(r.out) : null } : null
      };
    }).filter(Boolean);
  }

  function exportStandaloneJsx(payload) {
    payload = payload || {};
    function esc(s) { return safe.literal(String(s || "")); }
    var lines = [
      "/*",
      " * MotionForge Composer: Standalone After Effects Script (.jsx)",
      " * Rig: " + safe.comment(payload.presetName || "Custom") + " (" + safe.comment(payload.slot || "both") + ", " + safe.comment(payload.engineMode || "marker-rig") + ")",
      " * Strict ES3 ExtendScript (After Effects 2022 and later)",
      " */",
      "(function () {",
      "  var comp = app.project && app.project.activeItem;",
      "  if (!(comp instanceof CompItem) || !comp.selectedLayers.length) {",
      "    alert(\"Open a composition and select at least one layer first.\");",
      "    return;",
      "  }",
      "  app.beginUndoGroup(" + esc("MotionForge Composer: " + (payload.presetName || "Preset")) + ");",
      "  try {",
      "    function ensureSlider(layer, name, val) {",
      "      var fx = layer.property(\"ADBE Effect Parade\");",
      "      var e = fx.property(name) || fx.addProperty(\"ADBE Slider Control\");",
      "      e.name = name; e.property(1).setValue(val);",
      "    }",
      "    var i, layer, xf, mk, p;",
      "    for (i = 0; i < comp.selectedLayers.length; i++) {",
      "      layer = comp.selectedLayers[i];",
      "      if (layer.locked) { continue; }"
    ];
    if (payload.threeD) {
      lines.push("      try { layer.threeDLayer = true; } catch (e3) {}");
    }
    if (payload.settings && payload.settings.motionBlur) {
      lines.push("      try { layer.motionBlur = true; } catch (emb) {}");
    }
    var sliders = payload.sliders || [];
    for (var s = 0; s < sliders.length; s++) {
      lines.push("      ensureSlider(layer, " + esc(sliders[s].name) + ", " + Number(sliders[s].value) + ");");
    }
    if (payload.kind === "transition" && payload.engineMode === "marker-rig") {
      lines.push("      mk = layer.property(\"ADBE Marker\");");
      if (payload.slot === "in" || payload.slot === "both") {
        lines.push("      mk.setValueAtTime(layer.inPoint + " + Number(payload.settings.durationIn || 0.65) + ", new MarkerValue(\"MF IN\"));");
      }
      if (payload.slot === "out" || payload.slot === "both") {
        lines.push("      mk.setValueAtTime(Math.max(layer.inPoint + 0.1, layer.outPoint - " + Number(payload.settings.durationOut || 0.65) + "), new MarkerValue(\"MF OUT\"));");
      }
    }
    lines.push("      xf = layer.property(\"ADBE Transform Group\");");
    var ex = payload.expressions || {};
    var map = {
      position: "ADBE Position",
      scale: "ADBE Scale",
      rotation: "ADBE Rotate Z",
      rotateX: "ADBE Rotate X",
      rotateY: "ADBE Rotate Y",
      opacity: "ADBE Opacity"
    };
    for (var k in map) {
      if (Object.prototype.hasOwnProperty.call(map, k) && ex[k]) {
        lines.push("      p = xf.property(" + esc(map[k]) + ");");
        lines.push("      if (p && p.canSetExpression) { p.expression = " + esc(ex[k]) + "; p.expressionEnabled = true; }");
      }
    }
    if (ex.blur) {
      lines.push("      try {");
      lines.push("        var bl = layer.property(\"ADBE Effect Parade\").property(\"MF Composer Blur\") || layer.property(\"ADBE Effect Parade\").addProperty(\"ADBE Gaussian Blur 2\");");
      lines.push("        bl.name = \"MF Composer Blur\";");
      lines.push("        bl.property(1).expression = " + esc(ex.blur) + ";");
      lines.push("      } catch (ebl) {}");
    }
    lines.push("    }");
    lines.push("  } finally {");
    lines.push("    app.endUndoGroup();");
    lines.push("  }");
    lines.push("})();");
    return lines.join("\n") + "\n";
  }

  return {
    CATEGORIES: CATEGORIES,
    DIRECTIONS: DIRECTIONS,
    EASING_MODES: EASING_MODES,
    PRESETS: PRESETS,
    WINGMAN_PRESETS: WINGMAN_PRESETS,
    ANCHOR_POINTS: ANCHOR_POINTS,
    getPreset: getPreset,
    createSlotConfig: createSlotConfig,
    filterPresets: filterPresets,
    directionVector: directionVector,
    evalOvershootOffset: evalOvershootOffset,
    evalCurveOffset: evalCurveOffset,
    computeLayerShift: computeLayerShift,
    computeAnchorMove: computeAnchorMove,
    wingmanToCurve: wingmanToCurve,
    buildMarkerExpression: buildMarkerExpression,
    buildEffectExpression: buildEffectExpression,
    buildApplyPayload: buildApplyPayload,
    buildStackPayload: buildStackPayload,
    createCustomPreset: createCustomPreset,
    exportCustomPack: exportCustomPack,
    importCustomPack: importCustomPack,
    exportStandaloneJsx: exportStandaloneJsx
  };
});
