/*
 * MotionForge core: SaaS Kit engine. Merges the template catalogs, what each
 * template contains (saas-parts.js and the contents files), brand themes,
 * motion settings, comp presets, search, schema validation and the payload
 * After Effects builds from.
 *
 * Pure JavaScript (UMD): works in CEP, UXP, browsers and Node tests.
 */
(function (root, factory) {
  /* In the panel each file in core/templates/ has its own script tag; in Node they load here. */
  if (!(typeof window !== "undefined" && window.document) && typeof require === "function") { require("./templates/index.js"); }
  var api = factory(
    (typeof window !== "undefined" && window.MF && window.MF.saasCatalog) || (typeof require === "function" ? require("./saas-catalog.js") : null),
    (typeof window !== "undefined" && window.MF && window.MF.easing) || (typeof require === "function" ? require("./easing.js") : null),
    (typeof window !== "undefined" && window.MF && window.MF.spring) || (typeof require === "function" ? require("./spring.js") : null),
    (typeof window !== "undefined" && window.MF && window.MF.saasParts) || (typeof require === "function" ? require("./saas-parts.js") : null),
    (typeof window !== "undefined" && window.MF && window.MF.safe) || (typeof require === "function" ? require("./safe.js") : null)
  );
  if (typeof window !== "undefined" && window.document) { window.MF = window.MF || {}; window.MF.saas = api; }
  else if (typeof module === "object" && module.exports) { module.exports = api; }
  else { root.MF = root.MF || {}; root.MF.saas = api; }
})(this, function (catalog, easingMod, springMod, partsMod, safe) {
  "use strict";

  var CATEGORIES = catalog ? catalog.CATEGORIES : [];
  var PRESETS = (catalog ? catalog.PRESETS : []).concat(catalog && partsMod ? partsMod.added.map(catalog.fromDef) : []);

  /* The panel opens on these: a hand-picked mix from every category, in this order. */
  var HIGHLIGHTS = [
    "ui-browser-pop", "data-chart-draw", "app-banking-home", "cta-pricing-tiers", "type-word-mask", "ai-chat-thread", "shop-payment-success", "social-lower-third-card",
    "ui-mobile-desktop", "micro-button-press", "data-kpi-counter", "collab-multi-cursors", "cta-launch-card", "app-chat", "bg-mesh-aura", "tr-liquid-morph",
    "ui-dashboard-home", "ai-prompt-submit", "social-subscribe-button", "data-donut-chart", "code-syntax-type", "type-gradient-shimmer", "shop-checkout-form", "cam-spotlight-box",
    "ui-theme-wipe", "app-map-delivery", "collab-kanban-move", "micro-command-palette", "cta-testimonial-card", "data-before-after", "tr-grid-mosaic", "ai-node-workflow",
    "app-push-notification", "type-kinetic-stomp", "code-cicd-pipeline", "social-post-card", "data-csv-bar-race", "shop-credit-card", "bg-aurora-ribbon", "cta-countdown-offer",
    "ui-macbook-open", "micro-toggle-flip", "code-edge-map", "collab-poll-vote", "ai-image-generate", "type-marker-highlight", "tr-iris-spotlight", "cta-end-lockup",
    "move-pop-in", "move-rise-up", "move-flip-in", "cam-auto-zoom", "sfx-notify-ding", "sfx-glass-whoosh", "mm-01-fluted-hook", "mm-13-end-card"
  ];
  PRESETS.forEach(function (p) {
    p.rank = HIGHLIGHTS.indexOf(p.id);
    p.popular = p.rank >= 0;
  });

  /* What a template contains also decides its size, its natural length and its written details. */
  PRESETS.forEach(function (p) {
    var d = partsMod ? partsMod.get(p.id) : null;
    if (!d) { return; }
    if (d.info.dur) { p.defaultDuration = d.info.dur; }
    p.supportsCsv = !!d.info.csv;
    p.defaultCsv = d.info.csv || "";
    if (d.fn && d.info.w) { p.keyframes.dimensions = [d.info.w, d.info.h]; }
    if (d.info.full) { p.keyframes.dimensions = [1920, 1080]; }
    p.bestFor = d.info.best || "";
    p.tip = d.info.tip || "";
  });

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
        if (isFinite(v)) { out.push({ label: cols[0].slice(0, 26), value: v }); }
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
      loopMode: "none",           /* "none" | "loop" | "ping-pong"; presets with loopDefault repeat inside their own contents */
      loop: false,
      responsiveTime: true,       /* Marker-driven Protected Regions */
      /* Motion & Physics */
      easingProfile: preset.easingProfile || "smooth-ease",
      curve: (preset.easing || [0.16, 1, 0.3, 1]).slice(),
      overshoot: preset.overshoot != null ? preset.overshoot : 2,
      anticipation: false,
      intensity: 1.0,
      staggerPct: 100,            /* how far apart list items come in, 100 = as designed; templates with a stagger control use that instead */
      staggerOrder: "forward",    /* "forward" | "reverse" | "center" | "random" */
      springStiffness: 220,
      springDamping: 20,
      springMass: 1.0,
      /* 3D Perspective, Camera Rig & Style */
      perspective: 900,
      tiltX: ctrl.tiltX != null ? ctrl.tiltX : 0,
      tiltY: ctrl.tiltY != null ? ctrl.tiltY : 0,
      rotateZ: 0,
      dofEnabled: preset.id === "cam-dof-3d-rig",
      autoFloat: ctrl.floatAmp != null,
      borderRadius: ctrl.borderRadius != null ? ctrl.borderRadius : brand.borderRadius,
      borderWidth: brand.mode === "brutalist" ? 2 : 1,
      shadowSoftness: brand.mode === "brutalist" ? 0 : 24,
      glowIntensity: 10,
      glassBlur: brand.mode === "glass",
      surfaceOpacity: brand.transparent ? 0.48 : (brand.mode === "glass" ? 0.66 : 0.94),
      transparentBg: !!brand.transparent,
      blendMode: "normal",        /* "normal" | "screen" | "lighten" | "overlay" */
      motionBlur: preset.type === "transition",
      shutterAngle: 180,
      /* Rigging, SFX & CSV Data Binding */
      includeSFX: preset.category === "sound-sfx",
      linkBrandRig: true,
      csvData: preset.supportsCsv ? (preset.defaultCsv || DEFAULT_CSV) : "",
      /* Brand & Dynamic Controls */
      brand: clone(brand),
      controls: ctrl
    };
  }

  /* Sets one control of a template. Tilt and corners are settings of the whole layer as well. */
  function setControl(settings, key, value) {
    settings.controls[key] = value;
    if (key === "tiltX" || key === "tiltY" || key === "borderRadius") { settings[key] = value; }
    return settings;
  }

  /* How far "Slow float" moves a layer up and down, in HD pixels. */
  function floatBy(settings) {
    var own = settings.controls && settings.controls.floatAmp;
    return own != null ? Math.max(0, Number(own) || 0) : 21.6;
  }

  /* ---------- Physics / Easing Evaluator ---------- */

  /* A spring and the time it takes to settle, which is slow to find and asked for on every frame. */
  var springs = {}, springCount = 0;
  function springOf(duration, bounce, mass) {
    var id = duration + "/" + bounce + "/" + mass, phys;
    if (!Object.prototype.hasOwnProperty.call(springs, id)) {
      if (springCount++ > 200) { springs = {}; springCount = 0; }
      phys = springMod.fromPerceptual({ duration: duration, bounce: bounce, mass: mass });
      springs[id] = { phys: phys, span: Math.max(0.25, springMod.settleTime(phys, 0)) };
    }
    return springs[id];
  }

  function evaluateProgress(settings, u) {
    if (u <= 0) { return 0; }
    if (u >= 1) { return 1; }
    var profId = settings.easingProfile || "smooth-ease";
    var curve = settings.curve || [0.16, 1, 0.3, 1];
    var dir = settings.speedDirection || "in";

    if (dir === "out" && easingMod && easingMod.reverse) {
      curve = easingMod.reverse(curve);
    }

    /* In + Out: the same move mirrored, so it starts as gently as it lands. */
    if (dir === "in-out") {
      var half = Object.assign({}, settings, { speedDirection: "in", anticipation: false });
      return u < 0.5 ? (1 - evaluateProgress(half, 1 - 2 * u)) / 2 : (1 + evaluateProgress(half, 2 * u - 1)) / 2;
    }

    var p;
    if ((profId === "snappy-spring" || profId === "bouncy" || profId === "elastic-pop") && springMod) {
      var bounce = profId === "elastic-pop" ? 0.46 : (profId === "bouncy" ? 0.34 : 0.14);
      bounce = Math.min(0.75, Math.max(0, bounce + (Number(settings.overshoot) || 0) * 0.035));
      var sp = springOf(Math.max(0.2, Number(settings.duration) || 0.8), bounce, Number(settings.springMass) || 1);
      var phys = sp.phys, tSpan = sp.span;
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

  /* ---------- The same progress as keyframes ---------- */

  /* The bezier that follows samples g (0-1 over 0-1) best; flat0 and flat1 say it starts or lands at rest. */
  function fitCurve(g, flat0, flat1) {
    var starts = [[0.16, 1, 0.3, 1], [0.45, 0, 0.55, 1], [0.6, 0.1, 0.8, 0.4]], best = null, bestErr = Infinity, n = g.length - 1;
    function read(x) { var i = Math.min(n - 1, Math.floor(x * n)); return g[i] + (g[i + 1] - g[i]) * (x * n - i); }
    function error(c) {
      var e = 0, j, s, m, x, y, px = 0, d;
      for (j = 1; j <= 30; j++) {
        s = j / 30; m = 1 - s;
        x = 3 * m * m * s * c[0] + 3 * m * s * s * c[2] + s * s * s;
        y = 3 * m * m * s * c[1] + 3 * m * s * s * c[3] + s * s * s;
        d = y - read(x);
        e += d * d * (x - px); px = x;
      }
      return e;
    }
    starts.forEach(function (c0) {
      var c = c0.slice(), step = 0.2, err, i, d, was, e;
      if (flat0) { c[1] = 0; }
      if (flat1) { c[3] = 1; }
      err = error(c);
      while (step > 0.002) {
        was = err;
        for (i = 0; i < 4; i++) {
          if ((i === 1 && flat0) || (i === 3 && flat1)) { continue; }
          for (d = -1; d <= 1; d += 2) {
            var next = c.slice();
            next[i] = i % 2 ? Math.max(-0.2, Math.min(1.6, next[i] + d * step)) : Math.max(0.01, Math.min(0.99, next[i] + d * step));
            e = error(next);
            if (e < err) { err = e; c = next; }
          }
        }
        if (err >= was - 1e-12) { step /= 2; }
      }
      if (err < bestErr) { bestErr = err; best = c; }
    });
    return best.map(function (v) { return Math.round(v * 1e4) / 1e4; });
  }

  var fitted = {}, fittedCount = 0;

  /*
   * evaluateProgress() as the stretches After Effects needs, one keyframe
   * apart: { u0, p0, u1, p1, c }, c being the curve in between. free turns
   * back where a spring, overshoot or anticipation does; held stops at its
   * end, for values that cannot go past it (opacity, blur).
   */
  function progressKeys(settings) {
    var id = JSON.stringify([settings.easingProfile, settings.curve, settings.speedDirection, settings.overshoot, settings.springMass, settings.duration, !!settings.anticipation]);
    var N = 480, f = [], i, turns = [0], last, a, b, out;
    if (Object.prototype.hasOwnProperty.call(fitted, id)) { return fitted[id]; }
    for (i = 0; i <= N; i++) { f.push(evaluateProgress(settings, i / N)); }
    for (i = 1; i < N; i++) {
      last = turns[turns.length - 1];
      if ((f[i] - f[i - 1]) * (f[i + 1] - f[i]) > 0 || f[i + 1] === f[i]) { continue; }
      /* Swings nobody can see are left out. */
      if (Math.abs(f[i] - f[last]) > 0.006 && Math.abs(f[i] - 1) > 0.003 && turns.length < 6) { turns.push(i); }
    }
    turns.push(N);
    function stretch(i0, i1, flat0, flat1) {
      var g = [], j, d = f[i1] - f[i0];
      for (j = i0; j <= i1; j++) { g.push((f[j] - f[i0]) / d); }
      return { u0: i0 / N, p0: f[i0], u1: i1 / N, p1: f[i1], c: fitCurve(g, flat0, flat1) };
    }
    if (turns.length === 2 && settings.speedDirection !== "in-out" && !/spring|bouncy|elastic/.test(settings.easingProfile || "") && !(Number(settings.overshoot) > 0)) {
      a = (settings.curve || [0.16, 1, 0.3, 1]).slice();
      if (settings.speedDirection === "out" && easingMod && easingMod.reverse) { a = easingMod.reverse(a); }
      out = [{ u0: 0, p0: 0, u1: 1, p1: 1, c: a }];
      out = { free: out, held: out };
    } else {
      out = { free: [], held: [] };
      for (i = 1; i < turns.length; i++) { out.free.push(stretch(turns[i - 1], turns[i], i > 1, i < turns.length - 1)); }
      for (a = 0; f[a + 1] <= 0; a++) { /* still behind the start */ }
      for (b = a + 1; b < N && f[b] < 0.9995; b++) { /* on the way */ }
      f[a] = 0; f[b] = 1;
      out.held.push(stretch(a, b, false, false));
    }
    if (fittedCount++ > 200) { fitted = {}; fittedCount = 0; }
    fitted[id] = out;
    return out;
  }

  /* One move made in stops + 1 goes, with a rest after each but the last. */
  function restingKeys(c, stops) {
    var n = stops + 1, go = 0.7 / n, rest = 0.3 / stops, out = [], i, t = 0;
    for (i = 1; i <= n; i++) {
      out.push({ u0: t, p0: (i - 1) / n, u1: i === n ? 1 : t + go, p1: i / n, c: c });
      t += go;
      if (i < n) { out.push({ u0: t, p0: i / n, u1: t + rest, p1: i / n, c: [0.33, 0, 0.67, 1] }); t += rest; }
    }
    return out;
  }

  /* The stretches one move of outerMotion() is keyed with. */
  function keysOf(move, settings) {
    var k = progressKeys(settings);
    return move.stops ? restingKeys(k.held[0].c, move.stops) : k[stopsAtEnd(move.prop) ? "held" : "free"];
  }

  /* Progress at u as those keyframes play it. */
  function progressAt(keys, u) {
    var i, k, fn;
    if (u <= keys[0].u0) { return keys[0].p0; }
    for (i = 0; i < keys.length; i++) {
      k = keys[i];
      if (u < k.u1) {
        fn = easingMod.cubicBezier(k.c[0], k.c[1], k.c[2], k.c[3]);
        return k.p0 + (k.p1 - k.p0) * fn((u - k.u0) / (k.u1 - k.u0));
      }
    }
    return keys[keys.length - 1].p1;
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
    if (typeof p.type !== "string" || !VALID_TYPES.hasOwnProperty(p.type)) {
      errors.push("type must be component, modifier, or transition.");
    }
    if (typeof p.defaultDuration !== "number" || !isFinite(p.defaultDuration) || p.defaultDuration < 0.05 || p.defaultDuration > 15) {
      errors.push("defaultDuration must be between 0.05 and 15 seconds.");
    }
    if (!Array.isArray(p.easing) || p.easing.length !== 4 || !p.easing.every(function (n) { return typeof n === "number" && isFinite(n); })) {
      errors.push("easing must be [x1, y1, x2, y2].");
    }
    if (p.controls != null) {
      if (!(p.controls instanceof Array)) { errors.push("controls must be an array."); }
      else {
        for (i = 0; i < p.controls.length; i++) {
          c = p.controls[i];
          if (!c || !safe.key(c.key) || typeof c.type !== "string" || !VALID_CTRL_TYPES.hasOwnProperty(c.type)) {
            errors.push("control[" + i + "] requires valid key and type.");
          }
        }
      }
    }
    return { ok: errors.length === 0, errors: errors };
  }

  var TRACKS = ["scale", "positionX", "positionY", "opacity", "rotateX", "rotateY", "rotateZ", "blur"];

  /* One end of a track: a number, "ctrl.key", "ctrl.key * 0.65", or a list of those. */
  function trackValue(v) {
    if (Array.isArray(v)) { return v.length && v.length <= 3 && v.every(function (x) { return !Array.isArray(x) && trackValue(x) != null; }) ? v.slice() : null; }
    return (typeof v === "number" && isFinite(v)) || (typeof v === "string" && /^ctrl\.[a-zA-Z]\w*(\s*\*\s*-?\d+(\.\d+)?)?$/.test(v)) ? v : null;
  }

  function importControl(c) {
    var out = { key: c.key, label: safe.text(c.label, 60, c.key), type: c.type }, opts;
    if (c.type === "slider") {
      out.min = safe.number(c.min, -1e5, 1e5, 0); out.max = Math.max(out.min + 0.01, safe.number(c.max, -1e5, 1e5, 100));
      out.step = safe.number(c.step, 0.001, 1e5, 1); out.unit = safe.text(c.unit, 8); out["default"] = safe.number(c["default"], out.min, out.max, out.min);
    } else if (c.type === "toggle") { out["default"] = c["default"] === true; }
    else {
      /* As written: a leading space or a line break can be part of the design. */
      out["default"] = typeof c["default"] === "string" ? c["default"].slice(0, 5000) : "";
      if (c.type === "select") {
        opts = (Array.isArray(c.options) ? c.options : []).map(function (o) { return safe.text(o, 60); }).filter(Boolean).slice(0, 50);
        out.options = opts.length ? opts : [out["default"] || "default"];
        out["default"] = safe.oneOf(out["default"], out.options, out.options[0]);
      }
    }
    return out;
  }

  /*
   * A template from a file, or from the list saved on this computer:
   * { ok, errors, preset }. preset has only known fields, each of the right
   * type, so a template from someone else cannot break the tab.
   */
  function importPreset(p) {
    var v = validatePreset(p), k, tracks = {}, out;
    if (!v.ok) { return v; }
    k = p.keyframes && typeof p.keyframes === "object" ? p.keyframes : {};
    TRACKS.forEach(function (name) {
      var t = k.tracks && k.tracks[name], o = {}, any = false;
      if (!t || typeof t !== "object") { return; }
      ["from", "to", "offsetFrom", "offsetTo"].forEach(function (end) { var x = trackValue(t[end]); if (x != null) { o[end] = x; any = true; } });
      if (any) { tracks[name] = o; }
    });
    out = {
      id: p.id, name: safe.text(p.name, 60, "Template"), category: safe.text(p.category, 40), type: p.type, aeType: safe.text(p.aeType, 20, "comp"),
      style: safe.text(p.style, 40, "SaaS"), popular: false, description: safe.text(p.description, 300),
      tags: (Array.isArray(p.tags) ? p.tags : []).map(function (t) { return safe.text(t, 30); }).filter(Boolean).slice(0, 20),
      defaultDuration: p.defaultDuration, easing: p.easing.slice(),
      easingProfile: safe.oneOf(p.easingProfile, EASING_PROFILES.map(function (e) { return e.id; }), "custom"),
      overshoot: safe.number(p.overshoot, 0, 100, 0), renderVariant: safe.id(p.renderVariant) || p.id,
      aspectRatios: ["16:9", "9:16", "1:1"], autoResize: p.autoResize === true, responsiveTime: p.responsiveTime !== false,
      supportsCsv: p.supportsCsv === true, defaultCsv: typeof p.defaultCsv === "string" ? p.defaultCsv.slice(0, 20000) : "",
      bestFor: safe.text(p.bestFor, 300), tip: safe.text(p.tip, 300), loopDefault: p.loopDefault === true,
      controls: (p.controls || []).slice(0, 60).map(importControl),
      keyframes: {
        aeLayerKind: safe.text(k.aeLayerKind, 40, p.type === "modifier" ? "modifier" : "shape-window"),
        dimensions: [0, 1].map(function (i) { return safe.number(k.dimensions && k.dimensions[i], 1, 8000, i ? 600 : 960); }),
        threeD: k.threeD === true, blurFrom: safe.number(k.blurFrom, 0, 200, 0), tracks: tracks
      }
    };
    if (safe.text(p.sfxKind, 20)) { out.sfxKind = safe.text(p.sfxKind, 20); }
    return { ok: true, errors: [], preset: out };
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

  function contentsOf(preset) { return partsMod ? partsMod.contentsFor(preset) : null; }

  /* How a template sits in the comp: behind everything, over a cut, or in its turn. */
  function roleOf(preset) {
    var c = contentsOf(preset);
    if (preset.category === "backgrounds") { return "background"; }
    return c && !c.isSample && c.info.mid != null ? "transition" : "scene";
  }

  /* Seconds the template really runs, Speed % included. */
  function effectiveDuration(preset, settings) {
    var d = Math.max(0.1, Number(settings.duration) || preset.defaultDuration || 0.8);
    return d * 100 / Math.max(25, Math.min(300, Number(settings.speedPct) || 100));
  }

  /* Part of that time the whole layer takes to arrive (0-1); what is inside can keep going after it. */
  function enterShare(preset) {
    var c = contentsOf(preset);
    if (!c || c.isSample) { return 1; }
    return c.info.enter != null ? c.info.enter : Math.max(0.25, Math.min(1, 0.75 / (c.info.dur || preset.defaultDuration || 0.8)));
  }

  /*
   * How far a layer has to move for the point at focus (percent of the frame)
   * to end up in the middle at this zoom, without letting its edges show.
   */
  function toMiddle(focus, zoom, frame) {
    return [frame.w, frame.h].map(function (size, i) {
      var s = zoom[i] / 100, room = Math.max(0, s - 1) * size / 2;
      return Math.max(-room, Math.min(room, -s * (focus[i] - 50) / 100 * size));
    });
  }

  /*
   * The moves of the whole layer: where each property starts and lands, and in
   * how many stops. No times, no easing. frame: { w, h, hang } from frameOf().
   */
  function outerMotion(preset, settings, frame) {
    var kf = preset.keyframes || {}, tr = kf.tracks || {}, out = [], c = contentsOf(preset), to;
    var intensity = Math.max(0.1, Math.min(2.5, Number(settings.intensity) || 1)), hang = (frame && frame.hang) || 0;
    function add(prop, from, to, spatial, stops) { out.push({ prop: prop, from: from, to: to, spatial: !!spatial, stops: stops || 0 }); }
    function num(v) { return resolveExprValue(v, settings); }
    /* Full-frame transitions move their own panels; the layer itself stays put. */
    if (c && c.info.full && c.info.mid != null) { return out; }

    if (tr.opacity) { add("opacity", tr.opacity.from, tr.opacity.to); }
    if (tr.scale && !(c && c.info.full)) { add("scale", tr.scale.from.map(num), tr.scale.to.map(num)); }
    if (tr.focus && tr.scale) {
      to = toMiddle(tr.focus.map(num), tr.scale.to.map(num), frame || { w: 1920, h: 1080 });
      if (Math.abs(to[0]) + Math.abs(to[1]) > 0.5) { add("positionOffset", [0, 0], to, true); }
    } else if ((tr.positionX || tr.positionY) && !(c && c.info.full)) {
      add("positionOffset",
        [tr.positionX ? num(tr.positionX.offsetFrom) * intensity : 0, (tr.positionY ? num(tr.positionY.offsetFrom) * intensity : 0) + hang],
        [tr.positionX ? num(tr.positionX.offsetTo) * intensity : 0, (tr.positionY ? num(tr.positionY.offsetTo) * intensity : 0) + hang],
        true, tr.stops ? Math.max(0, Math.min(6, Math.round(num(tr.stops)))) : 0);
    }
    var rxFrom = tr.rotateX ? resolveExprValue(tr.rotateX.from, settings) : Number(settings.tiltX) || 0;
    var rxTo = tr.rotateX ? resolveExprValue(tr.rotateX.to, settings) : 0;
    var ryFrom = tr.rotateY ? resolveExprValue(tr.rotateY.from, settings) : Number(settings.tiltY) || 0;
    var ryTo = tr.rotateY ? resolveExprValue(tr.rotateY.to, settings) : 0;
    var rzFrom = (tr.rotateZ ? resolveExprValue(tr.rotateZ.from, settings) : 0) + (Number(settings.rotateZ) || 0);
    if (Math.abs(rxFrom - rxTo) > 0.01) { add("rotateX", rxFrom * intensity, rxTo); }
    if (Math.abs(ryFrom - ryTo) > 0.01) { add("rotateY", ryFrom * intensity, ryTo); }
    if (Math.abs(rzFrom) > 0.01) { add("rotateZ", rzFrom * intensity, 0); }
    if (tr.blur) { add("blur", resolveExprValue(tr.blur.from, settings) * intensity, resolveExprValue(tr.blur.to, settings)); }
    return out;
  }

  function stopsAtEnd(prop) { return prop === "opacity" || prop === "blur"; }

  /* The same moves read at u (0-1 of the length), for the preview. frame: as for outerMotion. */
  function outerAt(preset, settings, u, frame) {
    var x = Math.max(0, Math.min(1, u / enterShare(preset))), p;
    var m = { opacity: 1, sx: 1, sy: 1, dx: 0, dy: 0, rx: 0, ry: 0, rz: 0, blur: 0 };
    outerMotion(preset, settings, frame).forEach(function (t) {
      p = progressAt(keysOf(t, settings), x);
      function v(i) { return t.from[i] + (t.to[i] - t.from[i]) * p; }
      var n = typeof t.from === "number" ? t.from + (t.to - t.from) * p : 0;
      if (t.prop === "opacity") { m.opacity = Math.max(0, Math.min(1, n / 100)); }
      else if (t.prop === "scale") { m.sx = v(0) / 100; m.sy = v(1) / 100; }
      else if (t.prop === "positionOffset") { m.dx = v(0); m.dy = v(1); }
      else if (t.prop === "rotateX") { m.rx = n; }
      else if (t.prop === "rotateY") { m.ry = n; }
      else if (t.prop === "rotateZ") { m.rz = n; }
      else if (t.prop === "blur") { m.blur = Math.max(0, n); }
    });
    return m;
  }

  /* How much a card is scaled so it sits comfortably in the comp: 1 in HD, whatever the orientation. */
  function fitScale(w, h, comp) {
    var W = Number(comp && comp.width) || 1920, H = Number(comp && comp.height) || 1080;
    return Math.min(Math.min(W, H) / 1080, 0.92 * W / w, 0.92 * H / h);
  }

  /* Comp pixels per HD pixel of a compiled template. A tall page only has to fit across. */
  function cardScale(b, comp) { return b.full ? b.sc : fitScale(b.w / b.sc, b.tall ? 1 : b.h / b.sc, comp); }

  /* A frame of w x h at px pixels per HD pixel, for outerMotion(); a tall page (b) hangs into it from the top. */
  function frameOf(w, h, px, b) {
    return { w: w / px, h: h / px, hang: b && b.tall ? (b.h / b.sc - h / px) / 2 + 60 : 0 };
  }

  /*
   * The compiled inside of a template: a full frame at the comp's own size, a
   * card at its HD size or, in a comp above HD, enlarged so it stays sharp.
   */
  function buildContents(preset, settings, comp) {
    var c = contentsOf(preset);
    if (!c) { return null; }
    var size = partsMod.sizeOf(preset, settings);
    var rows = preset.supportsCsv ? parseChartData(settings.csvData) : [], own = rows.length > 0 && String(settings.csvData).trim() !== preset.defaultCsv;
    return partsMod.build(preset, settings, { frame: comp, scale: size.full ? 1 : fitScale(size.w, size.tall ? 1 : size.h, comp), own: own, rows: rows.length ? rows : parseChartData(preset.defaultCsv) });
  }

  /* The moment that shows a template best as a still, 0-1 of its length. */
  function posterAt(preset) {
    var c = contentsOf(preset);
    if (!c) { return 1; }
    if (c.info.poster != null) { return c.info.poster; }
    return c.isSample ? 0.16 : (c.info.mid != null ? Math.max(0, c.info.mid - 0.16) : 1);
  }

  /*
   * How far into its template a layer is, a number of seconds after it began:
   * a loop plays, holds and starts over; ping-pong plays there and back with
   * half the hold at each end. The host writes the same as an expression.
   */
  function playTime(seconds, dur, loopMode, holdTime) {
    var t = Math.max(0, seconds), hold = Math.max(0.2, Number(holdTime) || 0.6);
    if (loopMode === "loop") { return t % (dur + hold); }
    if (loopMode !== "ping-pong") { return t; }
    t = t % (dur * 2 + hold);
    return t > dur + hold / 2 ? dur * 2 + hold - t : t;
  }

  /*
   * Where mfAutoSequenceSaas puts each layer, worked out the same way for the
   * preview. items: [{ role, startTime, duration, mid, fit, settings }] in list
   * order. Returns { starts, ends (null: untouched), duration }.
   */
  function planSequence(items, gap, compDuration) {
    var scenes = [], over = [], back = [], taken = [], cursor = 0, n, starts = [], ends = [], tail;
    gap = Math.max(0.05, Number(gap) || 0.35);
    items.forEach(function (it, i) {
      ends[i] = null;
      if (it.role === "background") { back.push(i); }
      else if (it.role === "transition") { over.push({ i: i, before: scenes.length, cut: 0 }); }
      else { scenes.push(i); }
    });
    if (scenes.length < 2 && over.length) {
      scenes = items.map(function (it, i) { return i; }).filter(function (i) { return items[i].role !== "background"; });
      over = [];
    }
    if (!scenes.length) { scenes = back; back = []; }
    n = scenes.length - 1;
    over.forEach(function (t) {
      for (var j = 1; j <= n && !t.cut; j++) { if (Math.abs(items[scenes[j]].startTime - (items[t.i].startTime + (items[t.i].mid || 0))) < 0.05) { t.cut = j; taken[j] = t; } }
    });
    over.forEach(function (t) {
      for (var j = 0, at; j < n && !t.cut; j++) {
        at = (Math.max(1, Math.min(n, t.before)) - 1 + j) % n + 1;
        if (!taken[at]) { t.cut = at; taken[at] = t; }
      }
    });
    scenes.forEach(function (i, k) {
      var it = items[i], hold = Number(it.settings && it.settings.holdTime);
      starts[i] = Math.round(cursor * 100) / 100;
      cursor = starts[i] + (it.fit == null ? Math.max(0.4, it.duration * 0.65) + gap : it.duration + (hold >= 0 ? hold : 0.6) + gap) + (taken[k + 1] ? items[taken[k + 1].i].mid || 0 : 0);
    });
    over.forEach(function (t) {
      if (t.cut) { starts[t.i] = Math.max(0, starts[scenes[t.cut]] - (items[t.i].mid || 0)); }
      else { starts[t.i] = cursor; cursor += items[t.i].duration; }
    });
    if (scenes.length) {
      tail = items[scenes[n]].fit == null ? 1.5 : 0.5;
      if (cursor + tail > compDuration) { compDuration = Math.ceil(cursor + tail); }
    }
    scenes.forEach(function (i, k) { if (items[i].fit != null && items[i].role !== "transition") { ends[i] = k < n ? starts[scenes[k + 1]] : compDuration; } });
    back.forEach(function (i) { starts[i] = 0; ends[i] = compDuration; });
    return { starts: starts, ends: ends, duration: compDuration };
  }

  function scaled(v, by) { return typeof v === "number" ? v * by : v.map(function (n) { return n * by; }); }

  function buildApplyPayload(preset, settings, dropOpts) {
    dropOpts = dropOpts || {};
    var dur = effectiveDuration(preset, settings);
    var delay = Math.max(0, Number(settings.delay) || 0);
    var startTime = Math.max(0, (Number(dropOpts.startTime) || 0) + delay);
    var kf = preset.keyframes || {};
    var mode = dropOpts.mode || (preset.type === "modifier" ? "modifier" : "component");
    var brand = settings.brand || defaultBrandTheme();
    var ctrl = settings.controls || {};

    var headline = ctrl.headline || ctrl.metricLabel || ctrl.toastTitle || ctrl.buttonLabel || ctrl.promptText || ctrl.urlText || ctrl.proPrice || preset.name;
    var subtext = ctrl.toastSub || ctrl.kpiTrend || ctrl.statusLabel || ctrl.wordsList || ctrl.subtext || "";

    var cont = contentsOf(preset);
    /* A modifier placed as a layer of its own comes with the sample its preview shows. */
    var build = mode !== "modifier" && cont ? buildContents(preset, settings, dropOpts.comp) : null;
    /* A transition dropped on a cut starts early, so it covers the screen right there. */
    if (dropOpts.onCut && build && build.mid != null) { startTime = Math.max(0, startTime - build.mid); }
    /* px: comp pixels per HD pixel, for moves; fit: what is left to scale the layer by once the contents are built. */
    var W = Number(dropOpts.comp && dropOpts.comp.width) || 1920, H = Number(dropOpts.comp && dropOpts.comp.height) || 1080;
    var px = build ? cardScale(build, dropOpts.comp) : Math.min(W, H) / 1080;
    var fit = !build || build.full ? 1 : Math.round(px / build.sc * 1e4) / 1e4;
    if (build) { delete build.css; }

    var enterDur = dur * enterShare(preset);
    var tracks = outerMotion(preset, settings, frameOf(W, H, px, build)).map(function (m) {
      if (px !== 1 && (m.prop === "positionOffset" || m.prop === "blur")) {
        m = Object.assign({}, m, { from: scaled(m.from, px), to: scaled(m.to, px) });
      }
      /* via: the keys in between, where a spring or an overshoot turns back. */
      var keys = keysOf(m, settings), n = keys.length;
      function value(p) { return typeof m.from === "number" ? m.from + (m.to - m.from) * p : m.from.map(function (v, i) { return v + (m.to[i] - v) * p; }); }
      function at(u) { return startTime + enterDur * u; }
      var eases = keys.map(function (k) {
        var v0 = value(k.p0), v1 = value(k.p1);
        return easingMod.toAeEase(k.c, typeof v0 === "number" ? v1 - v0 : v1.map(function (v, i) { return v - v0[i]; }), enterDur * (k.u1 - k.u0), m.spatial);
      });
      var t = { prop: m.prop, spatial: m.spatial, from: m.from, to: m.to, t0: at(keys[0].u0), t1: at(keys[n - 1].u1), outEase: eases[0].outEase, inEase: eases[n - 1].inEase };
      if (n > 1) { t.via = keys.slice(1).map(function (k, i) { return { t: at(k.u0), v: value(k.p0), inEase: eases[i].inEase, outEase: eases[i + 1].outEase }; }); }
      return t;
    });
    var tiltFrom = 0;
    tracks.forEach(function (t) { if (t.prop === "rotateX" || t.prop === "rotateY") { tiltFrom = Math.max(tiltFrom, Math.abs(t.from), Math.abs(t.to)); } });

    var use3D = !!((kf.threeD && !(build && build.full)) || tiltFrom > 0.01 || settings.dofEnabled);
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
      role: mode === "modifier" ? undefined : roleOf(preset),
      targetLayerIndex: dropOpts.targetLayerIndex || null,
      startTime: startTime,
      duration: Math.round(dur * 1000) / 1000,
      speedPct: speedPct,
      holdTime: Number(settings.holdTime) || 0.6,
      responsiveTime: settings.responsiveTime !== false,
      threeD: use3D,
      dofEnabled: !!settings.dofEnabled,
      autoFloat: !!settings.autoFloat,
      floatPx: Math.round(floatBy(settings) * px * 100) / 100,
      motionBlur: !!settings.motionBlur,
      shutterAngle: Number(settings.shutterAngle) || 180,
      glassBlur: !!settings.glassBlur,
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
      build: build,
      fit: fit,
      meta: { presetId: preset.id, settings: clone(settings) }
    };
  }

  /* ---------- Layers that are already in the comp ---------- */

  /* What After Effects needs to rebuild one of our layers with new settings. inst: an entry of mfGetSelection's saasLayers. */
  function updatePayload(inst, preset, settings, comp) {
    /* The stored start already includes the old delay; rebuild from the drop time. */
    var delay = Math.max(0, Number(inst.settings && inst.settings.delay) || 0);
    var p = buildApplyPayload(preset, settings, {
      mode: inst.mode, startTime: Math.max(0, (Number(inst.startTime) || 0) - delay), comp: comp,
      targetLayerIndex: inst.mode === "modifier" ? inst.layerIndex : null
    });
    p.instanceId = inst.instanceId;
    return p;
  }

  /* The same settings in another brand kit: colours, fonts, corners and surface. */
  /* A saved brand kit with every field it needs; a colour that is not one becomes the default's. */
  function importBrand(v) {
    var base = Object.assign({}, BRAND_THEMES[0], { transparent: false }), b = safe.like(v, base);
    Object.keys(base).forEach(function (k) { if (/^#/.test(base[k]) && !/^#[0-9a-f]{6}$/i.test(b[k])) { b[k] = base[k]; } });
    b.borderRadius = safe.number(b.borderRadius, 0, 200, base.borderRadius);
    return b;
  }

  function withBrand(settings, brand) {
    var st = clone(settings);
    st.brand = clone(brand);
    st.borderRadius = brand.borderRadius;
    st.glassBlur = brand.mode === "glass";
    st.surfaceOpacity = brand.transparent ? 0.48 : (brand.mode === "glass" ? 0.66 : 0.94);
    if (st.controls && "theme" in st.controls) { st.controls.theme = brand.mode; }
    if (st.controls && "borderRadius" in st.controls) { st.controls.borderRadius = brand.borderRadius; }
    return st;
  }

  function brandColors(brand) {
    return {
      primaryRgb: hexToRgb01(brand.primaryColor).concat([1]),
      secondaryRgb: hexToRgb01(brand.secondaryColor || "#38BDF8").concat([1]),
      surfaceRgb: hexToRgb01(brand.surfaceColor).concat([1]),
      surfaceLightRgb: hexToRgb01(brand.surfaceLight || "#FFFFFF").concat([1])
    };
  }

  /* Arguments of mfApplyBrandKitAll: the CONTROLS colours, and every template of the open comp in the new brand. */
  function brandPayload(brand, instances, comp, extraPresets) {
    var modes = { dark: 1, light: 2, glass: 3, brutalist: 4 }, updates = [];
    (instances || []).forEach(function (inst) {
      var p = inst.mode === "modifier" ? null : getPreset(inst.presetId, extraPresets);
      if (p) { updates.push(updatePayload(inst, p, withBrand(inst.settings && inst.settings.controls ? inst.settings : defaultSettings(p, brand), brand), comp)); }
    });
    return Object.assign(brandColors(brand), {
      brand: clone(brand),
      textRgb: hexToRgb01(brand.textColor).concat([1]),
      mutedRgb: hexToRgb01(brand.mutedText || "#94A3B8").concat([1]),
      borderRadius: brand.borderRadius != null ? Number(brand.borderRadius) : 14,
      themeModeNum: modes[brand.mode] || 1,
      updates: updates
    });
  }

  /*
   * A comp as a project of its own, for mfBuildAeProject and the exported
   * script. spec: { name, width, height, fps, duration, brand, transparentBg,
   * reduceProject, saveDialog }; instances: saasLayers entries, in play order.
   * A modifier follows the template it animates. Modifiers on the user's own
   * layers cannot travel; their names are in leftOut.
   */
  function projectKit(spec, instances, extraPresets) {
    var comp = { width: Number(spec.width) || 1920, height: Number(spec.height) || 1080 }, items = [], leftOut = [], used = [], brand = spec.brand || defaultBrandTheme(), bg;
    function add(inst) {
      var p = getPreset(inst.presetId, extraPresets), item;
      if (!p) { return; }
      item = updatePayload(inst, p, inst.settings || defaultSettings(p, brand), comp);
      delete item.instanceId;
      item.targetLayerIndex = null;
      if (Number(inst.endTime) > item.startTime) { item.endTime = Number(inst.endTime); }
      items.push(item);
    }
    instances.forEach(function (inst) {
      if (inst.mode === "modifier") { return; }
      add(inst);
      instances.forEach(function (m, i) { if (m.mode === "modifier" && m.layerIndex != null && m.layerIndex === inst.layerIndex) { used[i] = true; add(m); } });
    });
    instances.forEach(function (m, i) { if (m.mode === "modifier" && !used[i]) { leftOut.push(m.presetName || m.presetId); } });
    bg = brand.mode === "light" ? "#F2F4F8" : (brand.mode === "brutalist" ? "#09090B" : "#0B0C10");
    return Object.assign(brandColors(brand), {
      compName: spec.name || "MotionForge SaaS Kit",
      width: comp.width, height: comp.height, fps: Number(spec.fps) || 30, duration: Number(spec.duration) || 10,
      transparentBg: !!spec.transparentBg,
      brand: clone(brand),
      bgColor: hexToRgb01(bg),
      reduceProject: !!spec.reduceProject,
      saveAepDialog: spec.saveDialog !== false,
      items: items,
      leftOut: leftOut
    });
  }

  /* ---------- Written details, for the panel's Details section ---------- */

  /*
   * "What's inside", "Use it for", "Good to know" and what can be changed, for
   * any template. A modifier has no contents of its own: animates says what it
   * moves on the selected layer.
   */
  function details(preset, settings) {
    var c = contentsOf(preset), st = settings || defaultSettings(preset), b = null, own = [], texts = 0, moves = { opacity: "Opacity", scale: "Scale", positionOffset: "Position", rotateX: "Tilt", rotateY: "Turn", rotateZ: "Rotation", blur: "Blur" };
    if (c && !c.isSample) {
      b = buildContents(preset, st);
      own = partsMod.inside(b);
      b.layers.forEach(function (l) { if (l.t === "t") { texts++; } });
    }
    return {
      inside: own,
      layers: b ? b.layers.length : 0,
      textLayers: texts,
      size: b && !b.full ? [b.w, b.h] : null,
      full: !!(b && b.full),
      cutAt: b && b.mid != null ? b.mid : null,
      seconds: effectiveDuration(preset, st),
      loops: !!preset.loopDefault,
      staggers: !!(b && b.lists),
      data: !!preset.supportsCsv,
      animates: b ? [] : outerMotion(preset, st).map(function (m) { return moves[m.prop]; }).concat(st.autoFloat ? ["A slow float"] : [], st.dofEnabled ? ["A camera with depth of field"] : []),
      about: preset.description || "",
      bestFor: preset.bestFor || "",
      tip: preset.tip || "",
      change: (preset.controls || []).filter(function (k) { return k.key !== "tiltX" && k.key !== "tiltY" && k.key !== "borderRadius"; }).map(function (k) { return k.label; })
    };
  }

  /* Exports the declarative manifest.json schema for every template. */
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
          description: p.description || "",
          bestFor: p.bestFor || "",
          tip: p.tip || "",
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
    var words = q.split(/\s+/);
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
        var hay = (p.name + " " + (p.description || "") + " " + (p.bestFor || "") + " " + p.category + " " + p.type + " " + (p.style || "") + " " + (p.tags || []).join(" ")).toLowerCase();
        return words.every(function (w) { return hay.indexOf(w) >= 0; });
      });
    }

    if (cat !== "recent") {
      if (sortBy === "popular") {
        list.sort(function (a, b) { return (a.popular ? a.rank || 0 : 999) - (b.popular ? b.rank || 0 : 999); });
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
    parts: partsMod,
    evaluateProgress: evaluateProgress,
    validatePreset: validatePreset,
    importPreset: importPreset,
    importBrand: importBrand,
    buildApplyPayload: buildApplyPayload,
    buildContents: buildContents,
    contentsOf: contentsOf,
    playTime: playTime,
    posterAt: posterAt,
    roleOf: roleOf,
    planSequence: planSequence,
    effectiveDuration: effectiveDuration,
    outerAt: outerAt,
    setControl: setControl,
    floatBy: floatBy,
    cardScale: cardScale,
    frameOf: frameOf,
    updatePayload: updatePayload,
    withBrand: withBrand,
    brandPayload: brandPayload,
    projectKit: projectKit,
    details: details,
    exportManifest: exportManifest,
    filterPresets: filterPresets,
    hexToRgb01: hexToRgb01
  };
});
