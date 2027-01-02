/*
 * MotionForge template contents: what is INSIDE each SaaS Kit template.
 *
 * A template's contents are a function that draws with a small kit (boxes,
 * icons, text, charts, device frames) in card pixels, origin at the card's
 * top left. The kit compiles that into one "build": a plain list of shape and
 * text layers with keyframes in seconds. Three places read the same build:
 *   - the live host makes an editable precomp from it (host/hostscript.jsx)
 *   - the exported .jsx makes the same precomp in a new project
 *   - the panel draws it on a canvas, so the preview is what you get
 *
 * build:  { v, name, w, h, pad, sc, dur, full, mid?, curves, fonts, css, layers }
 *   sc: how much larger than its HD size it was compiled, so a 4K comp gets crisp layers
 * layer:  { id, sig, n, t: "s" | "t", px, py, k?, bl?, sh? } back to front, plus
 *   shape: g: [{ n, px, py, k?, i: [item] }]
 *   text:  s, x, y, sz, lh, al, c, a, ff, ls, mw?, fx?, mk?, like? (follows that layer's words)
 *   both:  ck? = { k: [[seconds, [left, top, right, bottom], curveIndex]], r? }, a window that wipes them in (r: corner radius)
 * item:   { q: [path], f?, st?, sw?, cp?, da?, tr?, rp?, tk?, tl?, k?, px, py }
 *   tk, tl: the brand colour its fill and its line use (primary, secondary, surface, light)
 * path:   { s: "r", x, y, w, h, r } | { s: "o", x, y, w, h } | { s: "p", v: [[x, y, inX, inY, outX, outY]], cl }
 * k:      { o | s | p | r | te | ts: { k: [[seconds, value, curveIndex]], lp?: "c" cycle | "p" ping-pong } }
 * Everything is centred on the card. o is 0-100, s is percent, p is an offset.
 *
 * Pure JS (UMD), no DOM: runs in the panel, in Node tests and in UXP.
 */
(function (root, factory) {
  var inPage = typeof window !== "undefined" && window.document;
  var easing = inPage ? (window.MF && window.MF.easing) : (typeof require === "function" ? require("./easing.js") : null);
  var api = factory(easing);
  if (inPage) { window.MF = window.MF || {}; window.MF.saasParts = api; }
  else if (typeof module === "object" && module.exports) { module.exports = api; }
  else { root.MF = root.MF || {}; root.MF.saasParts = api; }
})(this, function (easing) {
  "use strict";

  /* Curves a key can ease with on its way to the next key. */
  var CURVES = [
    [0.16, 1, 0.3, 1],                /* 0 out: fast start, long settle (default) */
    [0.65, 0, 0.35, 1],               /* 1 in and out */
    [0.3333, 0.3333, 0.6667, 0.6667], /* 2 even speed */
    [0.5, 0, 0.75, 0],                /* 3 in: leaves the screen */
    [0.33, 1, 0.68, 1],               /* 4 soft out: fades */
    [0.7, 0, 0.2, 1],                 /* 5 whip */
    [0.34, 1.4, 0.64, 1],             /* 6 overshoot: scale and rotation only */
    [0.37, 0, 0.63, 1],               /* 7 sine: idle loops */
    [0.11, 0, 0.5, 0],                /* 8 go: speeds up into a cut */
    [0.5, 1, 0.89, 1],                /* 9 stop: slows down out of it, at the speed 8 ends with */
    "hold"                            /* 10 hold: jumps, for stop-motion and blinking */
  ];
  var OUT = 0, INOUT = 1, EVEN = 2, IN = 3, SOFT = 4, WHIP = 5, BACK = 6, SINE = 7, GO = 8, STOP = 9, HOLD = 10;

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function r2(n) { return Math.round(n * 100) / 100; }
  function r3(n) { return Math.round(n * 1000) / 1000; }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  /* ---------- Colours ---------- */

  function hexRgb(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || "").trim()), n;
    if (!m) { return null; }
    n = parseInt(m[1], 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  function lum(c) {
    function ch(v) { return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    return 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2]);
  }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

  /* Theme colours for one instance, with the same dark / light / glass / brutalist rules everywhere. */
  function palette(settings) {
    settings = settings || {};
    var b = settings.brand || {};
    var mode = (settings.controls && settings.controls.theme) || b.mode || "dark";
    var brutalist = mode === "brutalist", light = mode === "light";
    var glass = !brutalist && (mode === "glass" || !!settings.glassBlur);
    var primary = hexRgb(b.primaryColor) || hexRgb("#5E6AD2");
    var secondary = hexRgb(b.secondaryColor) || hexRgb("#38BDF8");
    var W = [1, 1, 1], INK = hexRgb("#0F172A");
    var alpha = settings.surfaceOpacity != null ? clamp(Number(settings.surfaceOpacity), 0.12, 1) : (glass ? 0.58 : 0.94);
    var surface = brutalist ? hexRgb("#111114") : (light ? (hexRgb(b.surfaceLight) || W) : (hexRgb(b.surfaceColor) || hexRgb("#14151A")));
    var text = brutalist ? W : (light ? hexRgb("#15171E") : (hexRgb(b.textColor) || hexRgb("#F4F5F8")));
    var bg = brutalist ? hexRgb("#09090B") : (light ? hexRgb("#F2F4F8") : hexRgb("#0B0C10"));
    /* An accent as light as the theme's text (Vercel Mono) or as dark as it needs a contrasting label. */
    var tone = light ? INK : W;
    var radius = brutalist ? 0 : Number(settings.borderRadius != null ? settings.borderRadius : (b.borderRadius != null ? b.borderRadius : 14));
    if (!isFinite(radius)) { radius = 14; }
    return {
      mode: mode, light: light, glass: glass, brutalist: brutalist,
      radius: radius,
      rk: brutalist ? 0 : clamp(radius / 14, 0.2, 1.7),
      borderWidth: brutalist ? Math.max(2, clamp(Number(settings.borderWidth) || 1, 1, 4)) : clamp(Number(settings.borderWidth != null ? settings.borderWidth : 1) || 0.5, 0.5, 4),
      shadow: brutalist ? 0 : Math.max(0, Number(settings.shadowSoftness != null ? settings.shadowSoftness : 24) || 0),
      glow: brutalist ? 0 : clamp(Number(settings.glowIntensity) || 0, 0, 48),
      tokens: {
        primary: primary.concat(1), secondary: secondary.concat(1),
        on: (lum(primary) > 0.42 ? hexRgb("#0B0C10") : W).concat(1),
        onsec: (lum(secondary) > 0.42 ? hexRgb("#0B0C10") : W).concat(1),
        surface: surface.concat(glass && !light ? Math.min(alpha, 0.72) : alpha),
        solid: surface.concat(1),
        raised: tone.concat(light ? 0.045 : 0.065),
        raised2: tone.concat(light ? 0.085 : 0.12),
        line: (brutalist ? primary : tone).concat(brutalist ? 0.55 : (light ? 0.13 : 0.13)),
        edge: (brutalist ? primary : tone).concat(brutalist ? 1 : (light ? 0.14 : (glass ? 0.22 : 0.13))),
        text: text.concat(1),
        muted: (brutalist ? W : (light ? hexRgb("#15171E") : (hexRgb(b.mutedText) || hexRgb("#94A3B8")))).concat(brutalist ? 0.68 : (light ? 0.56 : 1)),
        faint: text.concat(light ? 0.34 : 0.32),
        bg: bg.concat(1),
        ink: hexRgb("#0B0C10").concat(1), white: W.concat(1), black: [0, 0, 0, 1],
        success: hexRgb(light ? "#16A34A" : "#22C55E").concat(1),
        warning: hexRgb(light ? "#D97706" : "#F59E0B").concat(1),
        danger: hexRgb(light ? "#DC2626" : "#F43F5E").concat(1),
        info: hexRgb(light ? "#2563EB" : "#60A5FA").concat(1),
        violet: hexRgb(light ? "#7C3AED" : "#A78BFA").concat(1),
        pink: hexRgb(light ? "#DB2777" : "#F472B6").concat(1),
        /* Chart series after primary and secondary, in this fixed order. */
        s3: hexRgb(light ? "#D97706" : "#F59E0B").concat(1), s4: hexRgb(light ? "#7C3AED" : "#A78BFA").concat(1), s5: hexRgb(light ? "#DB2777" : "#F472B6").concat(1),
        kw: hexRgb(light ? "#7C3AED" : "#C4B5FD").concat(1),
        str: hexRgb(light ? "#15803D" : "#86EFAC").concat(1),
        num: hexRgb(light ? "#C2410C" : "#FDBA74").concat(1),
        fn: hexRgb(light ? "#1D4ED8" : "#93C5FD").concat(1),
        com: hexRgb(light ? "#94A3B8" : "#64748B").concat(1)
      }
    };
  }

  /* "primary", "primary/20" (percent of its own opacity), "#FF5F56", "white/7". */
  function color(spec, pal) {
    var m, base, a = 1;
    if (!spec) { return null; }
    if (typeof spec !== "string") { return spec; }
    m = /^([^\/]+)(?:\/([\d.]+))?$/.exec(spec);
    if (!m) { throw new Error("Bad colour \"" + spec + "\""); }
    base = m[1].charAt(0) === "#" ? (hexRgb(m[1]) && hexRgb(m[1]).concat(1)) : pal.tokens[m[1]];
    if (!base) { throw new Error("Unknown colour \"" + spec + "\""); }
    if (m[2] != null) { a = Number(m[2]) / 100; }
    return [r3(base[0]), r3(base[1]), r3(base[2]), r3(clamp(base[3] * a, 0, 1))];
  }

  /* ---------- Text measuring (an estimate, so layouts work without a font) ---------- */

  var WIDTHS = (function () {
    var w = {}, i, wide = " !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~";
    var v = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015,
      667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333,
      556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
    for (i = 0; i < wide.length; i++) { w[wide.charAt(i)] = v[i]; }
    w["\u00B7"] = 300; w["\u2026"] = 1000; w["\u2014"] = 1000; w["\u2013"] = 556; w["\u2019"] = 222; w["\u201C"] = 333; w["\u201D"] = 333; w["\u2022"] = 350; w["\u00D7"] = 584;
    return w;
  })();

  function textWidth(s, size, weight, mono, tracking) {
    var i, sum = 0, ch;
    s = String(s);
    if (mono) { sum = s.length * 600; }
    else {
      for (i = 0; i < s.length; i++) { ch = WIDTHS[s.charAt(i)]; sum += ch == null ? 900 : ch; }
      sum *= 1.06 * (weight >= 800 ? 1.07 : (weight >= 600 ? 1.035 : 1));
    }
    return (sum + s.length * (tracking || 0)) * size / 1000;
  }

  function wrap(s, width, size, weight, mono, maxLines) {
    var words = String(s).split(/\s+/), lines = [], cur = "", i, next;
    for (i = 0; i < words.length; i++) {
      next = cur ? cur + " " + words[i] : words[i];
      if (cur && textWidth(next, size, weight, mono) > width) { lines.push(cur); cur = words[i]; }
      else { cur = next; }
    }
    if (cur) { lines.push(cur); }
    if (maxLines && lines.length > maxLines) {
      lines[maxLines - 1] = lines.slice(maxLines - 1).join(" ");
      lines = lines.slice(0, maxLines);
    }
    return lines;
  }

  /* ---------- Fonts ---------- */

  var STYLE = { 400: ["Regular"], 500: ["Medium"], 600: ["SemiBold", "Semibold", "DemiBold"], 700: ["Bold"], 800: ["ExtraBold", "Heavy"], 900: ["Black", "Heavy"] };

  /* The families a brand uses: h headings, b body text, m code. */
  function familiesOf(brand) {
    brand = brand || {};
    return { m: "JetBrains Mono", h: brand.headingFont || brand.fontFamily || "Plus Jakarta Sans", b: brand.bodyFont || brand.fontFamily || "Plus Jakarta Sans" };
  }
  function roleOf(size, weight, f) { return f === "mono" ? "m" : (f === "body" ? "b" : (f === "head" || size >= 30 || weight >= 700 ? "h" : "b")); }
  function fixedWidth(family) { return /mono|code|courier/i.test(family || ""); }

  /* PostScript names to try, best first; Arial and Courier New are on every Windows and Mac. */
  function fontNames(family, weight) {
    var base = String(family || "").replace(/[^A-Za-z0-9]/g, ""), out = [], i, st = STYLE[weight] || STYLE[400], heavy = weight >= 600;
    if (base) {
      for (i = 0; i < st.length; i++) { out.push(base + "-" + st[i]); }
      if (heavy && weight !== 700) { out.push(base + "-Bold"); }
      if (weight === 500) { out.push(base + "-Regular"); }
    }
    if (fixedWidth(family)) {
      return out.concat(heavy ? ["Menlo-Bold", "Consolas-Bold", "CourierNewPS-BoldMT"] : ["Menlo-Regular", "Consolas", "CourierNewPSMT"]);
    }
    return out.concat(heavy ? ["Inter-Bold", "Arial-BoldMT"] : ["Inter-Regular", "ArialMT"]);
  }

  /* ---------- Icons, on a 24 px grid ----------
   * l: open line, L: closed line, B: closed curve through [x, y, inX, inY, outX, outY],
   * c: circle, r: rounded rect; a trailing "f" fills instead of strokes. */
  var ICONS = {
    check: [["l", 5, 12.5, 10, 17.5, 19, 7]],
    x: [["l", 6, 6, 18, 18], ["l", 18, 6, 6, 18]],
    plus: [["l", 12, 5, 12, 19], ["l", 5, 12, 19, 12]],
    minus: [["l", 5, 12, 19, 12]],
    right: [["l", 5, 12, 19, 12], ["l", 13, 6, 19, 12, 13, 18]],
    left: [["l", 19, 12, 5, 12], ["l", 11, 6, 5, 12, 11, 18]],
    up: [["l", 12, 19, 12, 5], ["l", 6, 11, 12, 5, 18, 11]],
    down: [["l", 12, 5, 12, 19], ["l", 6, 13, 12, 19, 18, 13]],
    upright: [["l", 7, 17, 17, 7], ["l", 9, 7, 17, 7, 17, 15]],
    chevr: [["l", 9, 5, 16, 12, 9, 19]],
    chevl: [["l", 15, 5, 8, 12, 15, 19]],
    chevd: [["l", 5, 9, 12, 16, 19, 9]],
    chevu: [["l", 5, 15, 12, 8, 19, 15]],
    search: [["c", 10.5, 10.5, 6.5], ["l", 15.5, 15.5, 20, 20]],
    bell: [["l", 5, 17, 19, 17, 17, 14, 17, 10, 15.5, 6.5, 12, 5, 8.5, 6.5, 7, 10, 7, 14, 5, 17], ["l", 10, 20, 14, 20]],
    user: [["c", 12, 8, 4], ["l", 4.5, 20, 6, 16.5, 9, 15, 15, 15, 18, 16.5, 19.5, 20]],
    users: [["c", 9, 8.5, 3.5], ["l", 2.5, 19, 4, 15.5, 6.5, 14.5, 11.5, 14.5, 14, 15.5, 15.5, 19], ["l", 15.5, 5.5, 18, 7.5, 18, 10, 15.5, 12], ["l", 18.5, 14.8, 20.5, 16, 21.5, 19]],
    lock: [["r", 5, 11, 14, 9, 2], ["l", 8, 11, 8, 8, 9.2, 5.2, 12, 4, 14.8, 5.2, 16, 8, 16, 11]],
    play: [["Lf", 7, 4.5, 19.5, 12, 7, 19.5]],
    pause: [["rf", 6.5, 5, 4, 14, 1], ["rf", 13.5, 5, 4, 14, 1]],
    heart: [["Bf", [12, 7.4, 1.9, -4.4, -1.9, -4.4], [3, 8.9, 0, -5.6, 0, 4.9], [12, 20.2, -3.2, -2.8, 3.2, -2.8], [21, 8.9, 0, 4.9, 0, -5.6]]],
    star: [["Lf", 12, 3, 14.7, 8.9, 21, 9.6, 16.3, 13.9, 17.6, 20.2, 12, 17, 6.4, 20.2, 7.7, 13.9, 3, 9.6, 9.3, 8.9]],
    gear: [["c", 12, 12, 3.2], ["c", 12, 12, 7], ["l", 12, 2.5, 12, 5], ["l", 12, 19, 12, 21.5], ["l", 2.5, 12, 5, 12], ["l", 19, 12, 21.5, 12], ["l", 5.3, 5.3, 7, 7], ["l", 17, 17, 18.7, 18.7], ["l", 5.3, 18.7, 7, 17], ["l", 17, 7, 18.7, 5.3]],
    mail: [["r", 3, 5.5, 18, 13, 2], ["l", 4, 7.5, 12, 13.5, 20, 7.5]],
    cart: [["l", 2.5, 4, 5.5, 4, 8, 15, 18, 15, 20.5, 7.5, 6.3, 7.5], ["c", 9.5, 19, 1.4], ["c", 16.5, 19, 1.4]],
    home: [["l", 3.5, 11.5, 12, 4.5, 20.5, 11.5], ["l", 6, 10, 6, 19.5, 18, 19.5, 18, 10]],
    chart: [["l", 5, 20, 5, 12], ["l", 12, 20, 12, 5], ["l", 19, 20, 19, 9]],
    trend: [["l", 3, 17, 9, 11, 13, 14.5, 21, 6.5], ["l", 15.5, 6.5, 21, 6.5, 21, 12]],
    bolt: [["Lf", 13, 2.5, 4.5, 14, 11, 14, 10, 21.5, 19.5, 9.5, 13, 9.5]],
    mic: [["r", 9, 3, 6, 11, 3], ["l", 5.5, 11, 6.5, 15, 9, 17, 12, 17.6, 15, 17, 17.5, 15, 18.5, 11], ["l", 12, 17.6, 12, 21]],
    send: [["L", 3.5, 11, 20.5, 3.5, 14, 20.5, 11, 13.5], ["l", 11, 13.5, 20.5, 3.5]],
    cloud: [["l", 7, 18.5, 4.5, 17.5, 3.2, 15, 4, 12, 7, 10.8, 8, 7.8, 11, 6, 14.5, 6.6, 16.6, 9.4, 19.4, 10.4, 20.8, 13, 20.2, 16, 17.5, 18.5, 7, 18.5]],
    code: [["l", 8, 6.5, 2.5, 12, 8, 17.5], ["l", 16, 6.5, 21.5, 12, 16, 17.5]],
    term: [["l", 5, 7, 10, 12, 5, 17], ["l", 12, 18, 19, 18]],
    file: [["l", 14, 3, 6, 3, 6, 21, 18, 21, 18, 7, 14, 3, 14, 7, 18, 7]],
    folder: [["L", 3, 6, 9, 6, 11, 8.5, 21, 8.5, 21, 19, 3, 19]],
    image: [["r", 3, 4.5, 18, 15, 2], ["c", 8.5, 9.5, 1.6], ["l", 3.5, 17.5, 9.5, 12.5, 13, 15.5, 16.5, 11.5, 20.5, 16]],
    cal: [["r", 3.5, 5, 17, 15.5, 2], ["l", 3.5, 10, 20.5, 10], ["l", 8, 3, 8, 6.5], ["l", 16, 3, 16, 6.5]],
    copy: [["r", 14.5, 14.5, 11, 11, 2.5], ["l", 5.5, 15.5, 4, 15.5, 4, 4, 15.5, 4, 15.5, 5.5]],
    clock: [["c", 12, 12, 8.5], ["l", 12, 7, 12, 12, 15.5, 14]],
    globe: [["c", 12, 12, 8.5], ["l", 3.5, 12, 20.5, 12], ["l", 12, 3.5, 8.6, 8, 8.6, 16, 12, 20.5, 15.4, 16, 15.4, 8, 12, 3.5]],
    link: [["l", 10, 14, 14, 10], ["l", 8.5, 10.5, 5, 14, 5, 17.5, 6.8, 19.2, 10, 19, 13.5, 15.5], ["l", 10.5, 8.5, 14, 5, 17.4, 4.8, 19.2, 6.6, 19, 10, 15.5, 13.5]],
    download: [["l", 12, 4, 12, 15], ["l", 7, 10.5, 12, 15.5, 17, 10.5], ["l", 4.5, 19.5, 19.5, 19.5]],
    upload: [["l", 12, 16, 12, 5], ["l", 7, 9.5, 12, 4.5, 17, 9.5], ["l", 4.5, 19.5, 19.5, 19.5]],
    trash: [["l", 4, 7, 20, 7], ["l", 6, 7, 7, 20, 17, 20, 18, 7], ["l", 9, 7, 9, 4, 15, 4, 15, 7]],
    edit: [["L", 4, 20, 5, 15.5, 16, 4.5, 19.5, 8, 8.5, 19]],
    eye: [["l", 2.5, 12, 6, 7.8, 12, 6, 18, 7.8, 21.5, 12, 18, 16.2, 12, 18, 6, 16.2, 2.5, 12], ["c", 12, 12, 2.8]],
    filter: [["l", 4, 6.5, 20, 6.5], ["l", 7, 12, 17, 12], ["l", 10, 17.5, 14, 17.5]],
    grid: [["r", 4, 4, 6.5, 6.5, 1], ["r", 13.5, 4, 6.5, 6.5, 1], ["r", 4, 13.5, 6.5, 6.5, 1], ["r", 13.5, 13.5, 6.5, 6.5, 1]],
    menu: [["l", 4, 7, 20, 7], ["l", 4, 12, 20, 12], ["l", 4, 17, 20, 17]],
    more: [["cf", 5.5, 12, 1.7], ["cf", 12, 12, 1.7], ["cf", 18.5, 12, 1.7]],
    phone: [["r", 7, 2.5, 10, 19, 2.5], ["l", 10.5, 18.5, 13.5, 18.5]],
    video: [["r", 2.5, 6.5, 13, 11, 2], ["l", 15.5, 11, 21.5, 7.5, 21.5, 16.5, 15.5, 13]],
    camera: [["r", 3, 7, 18, 12.5, 2], ["c", 12, 13, 3.6], ["l", 8, 7, 9.5, 4.5, 14.5, 4.5, 16, 7]],
    chat: [["l", 4, 5, 20, 5, 20, 16, 11, 16, 6.5, 20, 6.5, 16, 4, 16, 4, 5]],
    pin: [["l", 12, 21, 6.2, 13.6, 5.2, 10, 6.6, 6, 9, 4, 12, 3.4, 15, 4, 17.4, 6, 18.8, 10, 17.8, 13.6, 12, 21], ["c", 12, 9.8, 2.4]],
    tag: [["L", 3.5, 4, 12.5, 4, 21, 12.5, 13, 20.5, 3.5, 12], ["c", 8, 8.4, 1.2]],
    gift: [["r", 3.5, 9, 17, 11.5, 1], ["l", 12, 9, 12, 20.5], ["l", 3.5, 13, 20.5, 13], ["l", 12, 9, 8, 7.5, 7.5, 4.5, 10, 4.5, 12, 9, 14, 4.5, 16.5, 4.5, 16, 7.5, 12, 9]],
    card: [["r", 2.5, 5, 19, 14, 2.5], ["l", 2.5, 10, 21.5, 10], ["l", 6, 15, 10, 15]],
    dollar: [["l", 12, 3, 12, 21], ["l", 16.5, 7.5, 14.5, 6, 9.5, 6, 7.5, 8, 8.5, 11, 15.5, 13, 16.5, 16, 14.5, 18, 9.5, 18, 7.2, 16.2]],
    shield: [["L", 12, 3, 19.5, 6, 19, 13, 16.5, 17.5, 12, 21, 7.5, 17.5, 5, 13, 4.5, 6]],
    db: [["o", 12, 6, 15, 5], ["l", 4.5, 6, 4.5, 18, 7, 20, 12, 20.6, 17, 20, 19.5, 18, 19.5, 6], ["l", 4.5, 12, 7, 14, 12, 14.6, 17, 14, 19.5, 12]],
    server: [["r", 3.5, 4, 17, 6.5, 1.5], ["r", 3.5, 13.5, 17, 6.5, 1.5], ["cf", 7.5, 7.25, 1], ["cf", 7.5, 16.75, 1]],
    cpu: [["r", 6, 6, 12, 12, 2], ["r", 9.5, 9.5, 5, 5, 0.6], ["l", 9.5, 2.8, 9.5, 6], ["l", 14.5, 2.8, 14.5, 6], ["l", 9.5, 18, 9.5, 21.2], ["l", 14.5, 18, 14.5, 21.2], ["l", 2.8, 9.5, 6, 9.5], ["l", 2.8, 14.5, 6, 14.5], ["l", 18, 9.5, 21.2, 9.5], ["l", 18, 14.5, 21.2, 14.5]],
    branch: [["c", 6.5, 5.5, 2.2], ["c", 6.5, 18.5, 2.2], ["c", 17.5, 8, 2.2], ["l", 6.5, 7.7, 6.5, 16.3], ["l", 17.5, 10.2, 16.5, 12.6, 13.5, 13.4, 9, 13.6, 6.5, 16.3]],
    box: [["L", 12, 3, 20, 7.5, 20, 16.5, 12, 21, 4, 16.5, 4, 7.5], ["l", 4, 7.5, 12, 12, 20, 7.5], ["l", 12, 12, 12, 21]],
    layers: [["L", 12, 3.5, 21, 8.5, 12, 13.5, 3, 8.5], ["l", 3, 13, 12, 18, 21, 13]],
    refresh: [["l", 19.5, 8, 17, 5.4, 13.5, 4, 9.6, 4.4, 6.4, 6.6, 4.4, 10, 4.2, 13], ["l", 20, 3.8, 19.5, 8, 15.4, 8], ["l", 4.5, 16, 7, 18.6, 10.5, 20, 14.4, 19.6, 17.6, 17.4, 19.6, 14, 19.8, 11], ["l", 4, 20.2, 4.5, 16, 8.6, 16]],
    cmd: [["r", 8, 8, 8, 8, 0], ["c", 6, 6, 2.2], ["c", 18, 6, 2.2], ["c", 6, 18, 2.2], ["c", 18, 18, 2.2]],
    spark: [["Lf", 12, 2.5, 14, 10, 21.5, 12, 14, 14, 12, 21.5, 10, 14, 2.5, 12, 10, 10]],
    sun: [["c", 12, 12, 4], ["l", 12, 2.5, 12, 5], ["l", 12, 19, 12, 21.5], ["l", 2.5, 12, 5, 12], ["l", 19, 12, 21.5, 12], ["l", 5.3, 5.3, 7, 7], ["l", 17, 17, 18.7, 18.7], ["l", 5.3, 18.7, 7, 17], ["l", 17, 7, 18.7, 5.3]],
    moon: [["l", 20, 14, 17, 15.2, 13.4, 14.6, 10.4, 12, 9.3, 8.4, 10, 4, 6, 6.6, 4, 11, 4.8, 15.6, 8, 19, 12.4, 20.2, 16.8, 18.6, 20, 14]],
    wifi: [["l", 2.8, 9.2, 7, 6.4, 12, 5.4, 17, 6.4, 21.2, 9.2], ["l", 6, 13, 9, 11.2, 12, 10.6, 15, 11.2, 18, 13], ["cf", 12, 17.5, 1.6]],
    share: [["c", 6, 12, 2.4], ["c", 17.5, 6, 2.4], ["c", 17.5, 18, 2.4], ["l", 8.2, 10.9, 15.3, 7.1], ["l", 8.2, 13.1, 15.3, 16.9]],
    book: [["l", 6.5, 3.5, 17.5, 3.5, 17.5, 20.5, 12, 16, 6.5, 20.5, 6.5, 3.5]],
    flag: [["l", 5.5, 21, 5.5, 4, 18.5, 4, 15.5, 8.5, 18.5, 13, 5.5, 13]],
    truck: [["l", 2.5, 16.5, 2.5, 6, 14, 6, 14, 16.5], ["l", 14, 9.5, 18, 9.5, 21.5, 13, 21.5, 16.5, 19.5, 16.5], ["l", 9, 16.5, 15, 16.5], ["c", 6.8, 17.2, 2], ["c", 17.3, 17.2, 2]],
    vol: [["Lf", 3.5, 9, 7.5, 9, 12, 5, 12, 19, 7.5, 15, 3.5, 15], ["l", 15.5, 9, 16.8, 12, 15.5, 15], ["l", 18.3, 6.5, 20.5, 12, 18.3, 17.5]],
    phonecall: [["l", 5, 4, 9, 4, 10.5, 8.5, 8, 10.2, 10, 13.6, 13.6, 15.8, 15.4, 13.4, 20, 15, 20, 19, 17.5, 20.4, 12, 18.8, 6.6, 14.6, 3.8, 9, 3.6, 5.6, 5, 4]],
    inbox: [["l", 3.5, 13, 6, 5, 18, 5, 20.5, 13, 20.5, 19.5, 3.5, 19.5, 3.5, 13, 8.5, 13, 10, 15.8, 14, 15.8, 15.5, 13, 20.5, 13]],
    target: [["c", 12, 12, 8.5], ["c", 12, 12, 4.8], ["cf", 12, 12, 1.5]],
    key: [["c", 8, 15.5, 4.2], ["l", 11, 12.5, 19.5, 4], ["l", 16, 7.5, 19, 10.5]],
    warn: [["L", 12, 4, 21.5, 20, 2.5, 20], ["l", 12, 10, 12, 14.5], ["cf", 12, 17.3, 0.9]],
    info: [["c", 12, 12, 8.5], ["l", 12, 11, 12, 16.5], ["cf", 12, 7.8, 1]],
    smile: [["c", 12, 12, 8.5], ["cf", 9, 10, 1.1], ["cf", 15, 10, 1.1], ["l", 8, 14.2, 9.6, 15.8, 12, 16.4, 14.4, 15.8, 16, 14.2]],
    thumb: [["l", 7.5, 11, 11, 4, 13, 4.6, 13.6, 6.4, 13, 10, 19, 10, 20, 11.5, 18.6, 18.4, 17, 20, 7.5, 20, 7.5, 11], ["l", 3.8, 11, 7.5, 11, 7.5, 20, 3.8, 20, 3.8, 11]],
    rocket: [["l", 9, 15, 8, 12, 10.5, 7, 15, 4, 20, 4, 20, 9, 17, 13.5, 12, 16, 9, 15], ["l", 8.6, 10.6, 5, 11, 3.6, 13.6, 8, 12.8], ["l", 13.4, 15.4, 13, 19, 10.4, 20.4, 11.2, 16], ["c", 14.8, 9.2, 1.6]],
    puzzle: [["l", 4, 8, 9, 8, 9, 5.6, 10.6, 4, 12.4, 4, 14, 5.6, 14, 8, 19, 8, 19, 13, 16.8, 13, 15.4, 14.4, 15.4, 16, 16.8, 17.4, 19, 17.4, 19, 20.5, 4, 20.5, 4, 8]]
  };
  var FULL_CIRCLE = 0.5523;

  /* ---------- Motion: short names for the moves the templates use ----------
   * Times are fractions of the template's length (0 to 1).
   *   fade [a, b]            out [a, b]
   *   rise | drop | left | right [a, b, distance]   slide in with a fade
   *   slide [a, b, dx, dy]   slide in without a fade     leave [a, b, dx, dy]  slide out
   *   pop [a, b, from]       zoom [a, b, from]           shrink [a, b, to]
   *   growX [a, b, "l" | "c" | "r"]    growY [a, b, "b" | "c" | "t"]
   *   press at               spin [a, b, fromDeg, toDeg]
   *   move | scale | rot | op  [[at, value..., curve], ...]   explicit keys
   *   float [dx, dy, seconds]  pulse [low, high, seconds]  turn [seconds]  idle loops
   *   draw [a, b]   erase [a, b]   lines only: draw on / draw off */
  function tracksOf(an, dur) {
    var T = {}, name, v, a, b, d;
    function put(p, keys, lp) {
      if (T[p]) { T[p].k = T[p].k.concat(keys).sort(function (x, y) { return x[0] - y[0]; }); }
      else { T[p] = { k: keys }; }
      if (lp) { T[p].lp = lp; }
    }
    function fadeIn(x, y) { put("o", [[x, 0, SOFT], [y, 100]]); }
    function slideIn(dx, dy) { put("p", [[a, [dx, dy], OUT], [b, [0, 0]]]); }
    /* { at: start, p|s|r|o|te|ts: [[seconds, value, curve], ...] } that repeats for ever */
    function cycle(c) {
      ["p", "s", "r", "o", "te", "ts"].forEach(function (q) {
        if (c[q]) { put(q, c[q].map(function (k) { return [((c.at || 0) + k[0]) / dur, q === "s" && !(k[1] instanceof Array) ? [k[1], k[1]] : k[1], k[2] == null ? EVEN : k[2]]; }), c.back ? "p" : "c"); }
      });
    }
    if (!an) { return null; }
    for (name in an) {
      if (!has(an, name) || an[name] == null || (an[name] instanceof Array && !an[name].length)) { continue; }
      v = an[name]; a = v[0]; b = v[1]; d = v[2];
      if (name === "fade") { fadeIn(a, b); }
      else if (name === "out") { put("o", [[a, 100, SOFT], [b, 0]]); }
      else if (name === "rise") { fadeIn(a, a + (b - a) * 0.55); slideIn(0, d == null ? 26 : d); }
      else if (name === "drop") { fadeIn(a, a + (b - a) * 0.55); slideIn(0, -(d == null ? 26 : d)); }
      else if (name === "left") { fadeIn(a, a + (b - a) * 0.55); slideIn(-(d == null ? 30 : d), 0); }
      else if (name === "right") { fadeIn(a, a + (b - a) * 0.55); slideIn(d == null ? 30 : d, 0); }
      else if (name === "slide") { put("p", [[a, [v[2] || 0, v[3] || 0], v[4] == null ? OUT : v[4]], [b, [0, 0]]]); }
      else if (name === "leave") { put("p", [[a, [0, 0], v[4] == null ? IN : v[4]], [b, [v[2] || 0, v[3] || 0]]]); }
      else if (name === "pop") { fadeIn(a, a + (b - a) * 0.4); put("s", [[a, [d == null ? 78 : d, d == null ? 78 : d], BACK], [b, [100, 100]]]); }
      else if (name === "zoom") { fadeIn(a, a + (b - a) * 0.5); put("s", [[a, [d == null ? 90 : d, d == null ? 90 : d], OUT], [b, [100, 100]]]); }
      else if (name === "shrink") { put("s", [[a, [100, 100], INOUT], [b, [d || 0, d || 0]]]); }
      else if (name === "growX") { put("s", [[a, [0, 100], OUT], [b, [100, 100]]]); }
      else if (name === "growY") { put("s", [[a, [100, 0], OUT], [b, [100, 100]]]); }
      else if (name === "press") { put("s", [[v, [100, 100], INOUT], [v + 0.045, [93, 93], OUT], [Math.min(1, v + 0.13), [100, 100]]]); }
      else if (name === "spin") { put("r", [[a, v[2] || 0, v[4] == null ? OUT : v[4]], [b, v[3] || 0]]); }
      else if (name === "move") { put("p", v.map(function (k) { return [k[0], [k[1], k[2]], k[3] == null ? INOUT : k[3]]; })); }
      else if (name === "scale") { put("s", v.map(function (k) { return [k[0], k[1] instanceof Array ? k[1] : [k[1], k[1]], k[2] == null ? OUT : k[2]]; })); }
      else if (name === "rot") { put("r", v.map(function (k) { return [k[0], k[1], k[2] == null ? OUT : k[2]]; })); }
      else if (name === "op") { put("o", v.map(function (k) { return [k[0], k[1], k[2] == null ? SOFT : k[2]]; })); }
      else if (name === "float") { put("p", [[0, [0, 0], SINE], [v[2] / dur, [v[0], v[1]], SINE]], "p"); }
      else if (name === "pulse") { put("o", [[0, v[1], SINE], [v[2] / dur, v[0], SINE]], "p"); }
      else if (name === "breathe") { put("s", [[0, [v[0], v[0]], SINE], [v[2] / dur, [v[1], v[1]], SINE]], "p"); }
      else if (name === "turn") { put("r", [[0, 0, EVEN], [v[0] / dur, v[1] || 360, EVEN]], "c"); }
      else if (name === "drift") { put("p", [[0, [0, 0], EVEN], [v[2] / dur, [v[0], v[1]], EVEN]], "c"); }
      else if (name === "cycle") { cycle(v); }
      else if (name === "run") { /* a dash that travels along a line, over and over: [seconds, length in %, start] */
        a = (v[2] || 0) / dur; b = v[0] / dur; d = (v[1] || 20) / 100;
        put("te", [[a, 0, EVEN], [a + b * (1 - d), 100, EVEN], [a + b, 100, EVEN]], "c"); put("ts", [[a, 0, EVEN], [a + b * d, 0, EVEN], [a + b, 100, EVEN]], "c");
      }
      else if (name === "draw") { put("te", [[a, 0, d == null ? OUT : d], [b, 100]]); }
      else if (name === "erase") { put("ts", [[a, 0, d == null ? OUT : d], [b, 100]]); }
      else { throw new Error("Unknown motion \"" + name + "\""); }
    }
    return T;
  }

  /* Pivot a grow or scale happens around: [fx, fy] as fractions of the bounds. */
  function pivotOf(an) {
    var e;
    if (!an) { return [0.5, 0.5]; }
    if (an.growX) { e = an.growX[2] || "l"; return [e === "l" ? 0 : (e === "r" ? 1 : 0.5), 0.5]; }
    if (an.growY) { e = an.growY[2] || "b"; return [0.5, e === "t" ? 0 : (e === "b" ? 1 : 0.5)]; }
    return [0.5, 0.5];
  }

  /* ---------- The kit a template draws with ---------- */

  function Kit(def, settings, env) {
    this.def = def;
    this.set = settings;
    this.c = settings.controls || {};
    this.w = env.w; this.h = env.h;
    this.fw = env.fw || env.w; this.fh = env.fh || env.h;
    this.dur = env.dur;
    this.pal = env.pal;
    this.families = familiesOf(settings.brand);
    this.rows = env.rows || [];
    this.own = !!env.own;
    this.levels = [];
    this.unit = null;
    this.names = {};
    this.layer("Contents");
  }

  var K = Kit.prototype;

  /* Everything drawn after this sits above everything drawn before it, text included.
   * o.theme: "light" or "dark" whatever the brand's own mode is.
   * o.shadow: a soft shadow under it. o.clip: [[at, x, y, w, h], ...] shows only
   * what is inside a window that can move (keep text in it still while it does). */
  K.layer = function (name, o) {
    this.level = { n: name, o: o || {}, units: [] };
    this.levels.push(this.level);
    this.unit = null;
    return this;
  };

  /* Colour over the whole frame, whatever its shape. */
  K.bleed = function (name, color, an) {
    var k = this, x = (k.w - k.fw) / 2, y = (k.h - k.fh) / 2;
    return this.g(name, an, function () { k.box(x - 4, y - 4, k.fw + 8, k.fh + 8, { f: color, rr: 0 }); });
  };

  /* A named group that moves as one: name shows in After Effects and in "What's inside". */
  K.g = function (name, an, fn, o) {
    var prev = this.unit, n = name, i = 2, u;
    while (this.names[n]) { n = name + " " + i++; }
    this.names[n] = 1;
    u = { n: n, an: an || null, parts: [], o: o || {} };
    this.level.units.push(u);
    this.unit = u;
    fn.call(this, this);
    this.unit = prev && this.level.units.indexOf(prev) >= 0 ? prev : null;
    return u;
  };

  K._push = function (p) {
    if (!this.unit) { this.g("Details", null, function () {}); this.unit = this.level.units[this.level.units.length - 1]; }
    this.unit.parts.push(p);
    return p;
  };

  /* Which item of a list comes in when: 0 is first. Random is the same every time. */
  function turns(n, order) {
    var out = [], i, j, t, seed = 62;
    for (i = 0; i < n; i++) { out.push(order === "reverse" ? n - 1 - i : (order === "center" ? Math.floor(Math.abs(i - (n - 1) / 2)) : i)); }
    if (order === "random") {
      for (i = n - 1; i > 0; i--) { seed = (seed * 16807) % 2147483647; j = seed % (i + 1); t = out[i]; out[i] = out[j]; out[j] = t; }
    }
    return out;
  }

  /*
   * Repeats a group for each item, one after the other: o = { at, step, len, in, d }.
   * The panel's Stagger and Stagger order settings work here.
   */
  K.list = function (items, name, o, fn) {
    var self = this, n = items.length, at = o.at == null ? 0.3 : o.at, len = o.len || 0.3, step = (o.step == null ? 0.06 : o.step) * this.stagger.by, room, turn = turns(n, this.stagger.order);
    room = 1 - at - len;
    if (n > 1) { this.lists = true; }
    if (n > 1 && step * (n - 1) > room) { step = Math.max(0, room / (n - 1)); }
    items.forEach(function (it, i) {
      var an = {}, a = at + step * turn[i];
      if (o.in !== "none") { an[o.in || "rise"] = [a, Math.min(1, a + len), o.d]; }
      self.g(name + (n > 1 ? " " + (i + 1) : ""), an, function (k) { fn.call(k, it, i, a, Math.min(1, a + len)); }, o.o);
    });
    return this;
  };

  /* Corner radius for inner parts, following the panel's Corner Radius setting. */
  K.r = function (r) { return r2((r || 0) * this.pal.rk); };

  K._paint = function (o, p) {
    p.f = o.f; p.st = o.s; p.sw = o.sw; p.a = o.a; p.cp = o.cap; p.da = o.dash; p.tr = o.tr; p.an = o.an; p.rp = o.rp && (o.rp.length > 1 ? o.rp : [o.rp[0], [1, 0, 0]]); p.pv = o.pv;
    return this._push(p);
  };

  /* Rounded rectangle; r may be [topLeft, topRight, bottomRight, bottomLeft]. "pill" follows the height. */
  K.box = function (x, y, w, h, o) {
    var r, self = this;
    o = o || {};
    if (o.r === "pill") { r = this.pal.brutalist ? 0 : Math.min(w, h) / 2; }
    else if (o.r instanceof Array) { return this._corners(x, y, w, h, o.r.map(function (v) { return self.r(v); }), o); }
    else { r = o.rr != null ? o.rr : this.r(o.r); }
    return this._paint(o, { q: { s: "r", x: x + w / 2, y: y + h / 2, w: w, h: h, r: Math.min(r, w / 2, h / 2) }, b: [x, y, x + w, y + h] });
  };

  K._corners = function (x, y, w, h, r, o) {
    var k = 1 - FULL_CIRCLE, v = [], m = Math.min(w, h) / 2;
    r = r.map(function (n) { return Math.min(n, m); });
    function pt(px, py, ix, iy, ox, oy) { v.push([px, py, ix, iy, ox, oy]); }
    if (r[0]) { pt(x, y + r[0], 0, 0, 0, -r[0] * (1 - k)); pt(x + r[0], y, -r[0] * (1 - k), 0, 0, 0); } else { pt(x, y, 0, 0, 0, 0); }
    if (r[1]) { pt(x + w - r[1], y, 0, 0, r[1] * (1 - k), 0); pt(x + w, y + r[1], 0, -r[1] * (1 - k), 0, 0); } else { pt(x + w, y, 0, 0, 0, 0); }
    if (r[2]) { pt(x + w, y + h - r[2], 0, 0, 0, r[2] * (1 - k)); pt(x + w - r[2], y + h, r[2] * (1 - k), 0, 0, 0); } else { pt(x + w, y + h, 0, 0, 0, 0); }
    if (r[3]) { pt(x + r[3], y + h, 0, 0, -r[3] * (1 - k), 0); pt(x, y + h - r[3], 0, r[3] * (1 - k), 0, 0); } else { pt(x, y + h, 0, 0, 0, 0); }
    return this._paint(o, { q: { s: "p", v: v, cl: 1 }, b: [x, y, x + w, y + h] });
  };

  K.oval = function (cx, cy, w, h, o) {
    return this._paint(o || {}, { q: { s: "o", x: cx, y: cy, w: w, h: h }, b: [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2] });
  };
  K.dot = function (cx, cy, r, o) { return this.oval(cx, cy, r * 2, r * 2, o); };

  /* Part of a circle's outline; from and to are percent, clockwise from the top. */
  K.arc = function (cx, cy, r, from, to, o) {
    var v = [], n, i, a, st, q, tx, ty;
    o = o || {};
    if (o.cap == null) { o.cap = 2; }
    if (from < 0 || to > 100) { /* over 12 o'clock: a path of its own, since a trim cannot start below zero */
      n = Math.max(1, Math.ceil((to - from) / 12.5)); st = (to - from) / n * Math.PI / 50; q = 4 / 3 * Math.tan(st / 4) * r;
      for (i = 0; i <= n; i++) {
        a = from * Math.PI / 50 - Math.PI / 2 + st * i; tx = -Math.sin(a) * q; ty = Math.cos(a) * q;
        v.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, i ? -tx : 0, i ? -ty : 0, i < n ? tx : 0, i < n ? ty : 0]);
      }
      return this._paint(o, { q: { s: "p", v: v, cl: 0 }, b: bounds(v) });
    }
    o.tr = [from, to];
    return this.oval(cx, cy, r * 2, r * 2, o);
  };

  function bounds(v) {
    var b = [1e9, 1e9, -1e9, -1e9];
    v.forEach(function (p) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); });
    return b;
  }

  /* Straight-sided shape or line through points [[x, y], ...]. o.close fills it in. */
  K.poly = function (pts, o) {
    var v = pts.map(function (p) { return [p[0], p[1], p[2] || 0, p[3] || 0, p[4] || 0, p[5] || 0]; });
    o = o || {};
    if (!o.close && o.cap == null) { o.cap = 2; }
    return this._paint(o, { q: { s: "p", v: v, cl: o.close ? 1 : 0 }, b: bounds(v) });
  };
  K.line = function (x1, y1, x2, y2, o) { o = o || {}; if (!o.s) { o.s = "line"; } if (o.sw == null) { o.sw = 2; } return this.poly([[x1, y1], [x2, y2]], o); };

  /* Smooth line through points. o.base closes it down to that y, for area charts and hills. */
  function smooth(pts, tension) {
    var n = pts.length, t = tension == null ? 0.36 : tension;
    return pts.map(function (p, i) {
      var a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = (b[0] - a[0]) * t / 2, dy = (b[1] - a[1]) * t / 2;
      if (i === 0) { dx = (b[0] - p[0]) * t; dy = (b[1] - p[1]) * t; }
      if (i === n - 1) { dx = (p[0] - a[0]) * t; dy = (p[1] - a[1]) * t; }
      return [p[0], p[1], i === 0 ? 0 : -dx, i === 0 ? 0 : -dy, i === n - 1 ? 0 : dx, i === n - 1 ? 0 : dy];
    });
  }
  K.curve = function (pts, o) {
    var v = smooth(pts, (o || {}).tension), n = v.length;
    o = o || {};
    if (o.base != null) {
      v.push([pts[n - 1][0], o.base, 0, 0, 0, 0], [pts[0][0], o.base, 0, 0, 0, 0]);
      return this._paint(o, { q: { s: "p", v: v, cl: 1 }, b: bounds(v) });
    }
    if (o.cap == null) { o.cap = 2; }
    return this._paint(o, { q: { s: "p", v: v, cl: 0 }, b: bounds(v) });
  };

  /* An icon centred on (cx, cy). o: c colour, sw line weight on the 24 px grid, an motion */
  K.icon = function (name, cx, cy, size, o) {
    var def = ICONS[name], s = size / 24, self = this;
    o = o || {};
    if (!def) { throw new Error("Unknown icon \"" + name + "\""); }
    def.forEach(function (d) {
      var t = d[0], fill = t.length > 1, i, v = [], p = { an: o.an, a: o.a, pv: o.pv || [cx, cy] }, X = function (n) { return cx + (n - 12) * s; }, Y = function (n) { return cy + (n - 12) * s; };
      if (fill) { p.f = o.c || "text"; } else { p.s = o.c || "text"; p.sw = r2(Math.max(1, (o.sw || 2) * s)); p.cap = 2; }
      if (t.charAt(0) === "c") { self.dot(X(d[1]), Y(d[2]), d[3] * s, p); return; }
      if (t.charAt(0) === "o") { self.oval(X(d[1]), Y(d[2]), d[3] * s, d[4] * s, p); return; }
      if (t.charAt(0) === "r") { p.rr = (d[5] || 0) * s; self.box(X(d[1]), Y(d[2]), d[3] * s, d[4] * s, p); return; }
      if (t.charAt(0) === "B") { p.close = true; self.poly(d.slice(1).map(function (q) { return [X(q[0]), Y(q[1]), q[2] * s, q[3] * s, q[4] * s, q[5] * s]; }), p); return; }
      for (i = 1; i < d.length; i += 2) { v.push([X(d[i]), Y(d[i + 1])]); }
      if (t.charAt(0) === "L") { p.close = true; }
      self.poly(v, p);
    });
    return this;
  };

  /* Dots or tiles in a grid, one shape repeated: cheap even with thousands of copies. */
  K.grid = function (x, y, cols, rows, dx, dy, size, o) {
    o = o || {};
    o.rp = [[cols, dx, 0], [rows, 0, dy]];
    if (o.square) { o.rr = o.rr || 0; return this.box(x - size / 2, y - size / 2, size, size, o); }
    return this.oval(x, y, size, size, o);
  };

  /*
   * Text. x is the left edge, centre or right edge depending on o.al; y is the
   * middle of the first line's capitals. o: c colour, w weight, al "c" | "r",
   * mw widest it may get (the font shrinks to fit), f "mono", ls letter spacing
   * in thousandths, lh line height, up capitals, fx text motion, an motion
   */
  K.text = function (s, x, y, size, o) {
    var lines, mono, w, wide, al, x0, lh;
    o = o || {};
    lines = s instanceof Array ? s : String(s == null ? "" : s).split(/\r\n|\r|\n/);
    lines = lines.map(function (t) { return o.up ? String(t).toUpperCase() : String(t); });
    if (!lines.join("").trim()) { return null; }
    w = o.w || 500; mono = this._fixed(size, w, o.f); al = o.al === "c" ? 1 : (o.al === "r" ? 2 : 0); lh = o.lh || 1.28;
    wide = Math.max.apply(null, lines.map(function (t) { return textWidth(t, size, w, mono, o.ls); }));
    if (o.mw) { wide = Math.min(wide, o.mw); }
    x0 = al === 1 ? x - wide / 2 : (al === 2 ? x - wide : x);
    return this._push({
      t: 1, s: lines.join("\r"), x: x, y: y, sz: size, lh: lh, al: al, c: o.c || "text", a: o.a, w: w,
      ff: roleOf(size, w, o.f),
      ls: o.ls || 0, mw: o.mw || 0, fx: o.fx, an: o.an, n: o.n, mk: o.mask, pv: o.pv, like: o.like,
      b: [x0, y - size * 0.5, x0 + wide, y + size * 0.5 + (lines.length - 1) * lh * size]
    });
  };

  /*
   * How text wraps to a width in the brand's own font, at most o.max lines: long
   * text gets smaller until it fits. Returns { size, lines }.
   */
  K.fit = function (s, width, size, o) {
    var lines, sz = size, w, i;
    o = o || {}; w = o.w || 500;
    for (i = 0; i < 9; i++) {
      lines = wrap(s, width, sz, w, this._fixed(sz, w, o.f));
      if (!o.max || lines.length <= o.max) { return { size: sz, lines: lines }; }
      sz *= 0.92;
    }
    return { size: sz, lines: wrap(s, width, sz, w, this._fixed(sz, w, o.f), o.max) };
  };

  /* Text wrapped to a width, y is the first line. Returns the number of lines. */
  K.para = function (s, x, y, width, size, o) {
    var fit;
    o = o || {};
    fit = this.fit(s, width * 0.96, size, o);
    o.mw = width;
    this.text(fit.lines, x, y, fit.size, o);
    return fit.lines.length;
  };

  /*
   * A headline that always fits: one line if it can, otherwise two, centred on y.
   * Returns { size, lines, width } as laid out. o as in text(); o.max lines (default 2)
   */
  K.title = function (s, x, y, width, size, o) {
    var lines, sz = size, wide, i, w, self = this;
    o = o || {}; w = o.w || 800;
    s = o.up ? String(s).toUpperCase() : String(s);
    lines = [s];
    if (textWidth(s, size, w, this._fixed(size, w, o.f), o.ls) > width) {
      for (i = 0; i < 8; i++) {
        lines = wrap(s, width, sz, w, this._fixed(sz, w, o.f));
        if (lines.length <= (o.max || 2)) { break; }
        sz *= 0.9;
      }
      if (lines.length > (o.max || 2)) { lines = wrap(s, width, sz, w, this._fixed(sz, w, o.f), o.max || 2); }
    }
    o.lh = o.lh || 1.1; o.w = w; o.mw = width;
    wide = Math.min(width, Math.max.apply(null, lines.map(function (t) { return textWidth(t, sz, w, self._fixed(sz, w, o.f), o.ls); })));
    this.text(lines, x, y - (lines.length - 1) * o.lh * sz / 2, sz, o);
    return { size: sz, lines: lines, width: wide, height: sz + (lines.length - 1) * o.lh * sz };
  };

  /* Is text of this size and weight set in a fixed-width font? The brand's own fonts can be one. */
  K._fixed = function (size, weight, f) { return fixedWidth(this.families[roleOf(size, weight, f)]); };

  /* Width the engine expects this text to take. */
  K.width = function (s, size, o) { var w; o = o || {}; w = o.w || 500; return textWidth(s, size, w, this._fixed(size, w, o.f), o.ls); };

  /* ---------- Bigger pieces ---------- */

  /* A person: coloured circle with a head and shoulders, or initials. */
  var FACES = ["primary", "secondary", "success", "warning", "pink", "violet", "info", "danger"];
  K.avatar = function (cx, cy, r, i, o) {
    var col, k = r;
    o = o || {};
    col = o.c || FACES[(i || 0) % FACES.length];
    this.dot(cx, cy, r, { f: col, an: o.an, s: o.ring, sw: o.rw || 3 });
    if (o.txt) { this.text(o.txt, cx, cy, r * 0.8, { w: 700, al: "c", c: "white", an: o.an, n: "Initials" }); return this; }
    this.dot(cx, cy - k * 0.22, k * 0.3, { f: "white/92", an: o.an, pv: [cx, cy] });
    this.poly([[cx - k * 0.56, cy + k * 0.76, 0, 0, k * 0.02, -k * 0.34], [cx, cy + k * 0.2, -k * 0.34, 0, k * 0.34, 0], [cx + k * 0.56, cy + k * 0.76, -k * 0.02, -k * 0.34, -k * 0.3, k * 0.24], [cx - k * 0.56, cy + k * 0.76, k * 0.3, k * 0.24, 0, 0]], { f: "white/92", close: 1, an: o.an, pv: [cx, cy] });
    return this;
  };

  /* A picture stand-in: sky, sun and hills. Swap it for your own footage in After Effects. */
  K.photo = function (x, y, w, h, o) {
    var r, tone, q, v;
    o = o || {};
    r = this.r(o.r == null ? 10 : o.r); tone = o.c || "primary"; q = r * FULL_CIRCLE;
    this.box(x, y, w, h, { f: tone + "/30", rr: r, an: o.an });
    this.dot(x + w * (o.sx || 0.74), y + h * 0.32, Math.min(w, h) * 0.11, { f: (o.c2 || "warning") + "/90", an: o.an });
    v = smooth([[x, y + h * 0.66], [x + w * 0.2, y + h * 0.46], [x + w * 0.42, y + h * 0.6], [x + w * 0.64, y + h * 0.42], [x + w * 0.84, y + h * 0.58], [x + w, y + h * 0.5]]);
    return this.poly(v.concat([[x + w, y + h - r, 0, 0, 0, q], [x + w - r, y + h, q, 0, 0, 0], [x + r, y + h, 0, 0, -q, 0], [x, y + h - r, 0, q, 0, 0]]), { f: tone + "/35", an: o.an, close: 1 });
  };

  /* Label in a filled rounded box, sized to its text. Returns the width. */
  K.pill = function (s, x, y, size, o) {
    var w, h, tw, left;
    o = o || {};
    h = o.h || size * 1.9; tw = this.width(s, size, { w: o.w || 600, ls: o.ls }); w = o.width || Math.max(h, tw + (o.pad == null ? size * 1.5 : o.pad) + (o.dot || o.icon ? size * 1.15 : 0));
    left = o.al === "c" ? x - w / 2 : (o.al === "r" ? x - w : x);
    this.box(left, y - h / 2, w, h, { f: o.f || "raised2", s: o.s, sw: o.sw || 1.5, r: o.r || "pill", an: o.an });
    if (o.dot) { this.dot(left + size * 1.02, y, size * 0.27, { f: o.dot, an: o.an }); }
    if (o.icon) { this.icon(o.icon, left + size * 1.12, y, size * 1.12, { c: o.c || "text", sw: 2.4, an: o.an }); }
    this.text(s, left + w / 2 + (o.dot || o.icon ? size * 0.52 : 0), y, size, { w: o.w || 600, al: "c", c: o.c || "text", mw: w - size * 0.7, ls: o.ls, an: o.an, up: o.up, n: o.n || "Label" });
    return w;
  };

  K.button = function (s, x, y, w, h, o) {
    o = o || {};
    this.box(x, y, w, h, { f: o.f || "primary", s: o.s, sw: o.sw || 1.5, r: o.r || 10, an: o.an });
    if (o.icon) { this.icon(o.icon, x + h * 0.5, y + h / 2, h * 0.4, { c: o.c || "on", sw: 2.2, an: o.an }); }
    this.text(s, x + w / 2 + (o.icon ? h * 0.18 : 0), y + h / 2, o.sz || Math.round(h * 0.36), { w: 700, al: "c", c: o.c || "on", mw: w - h * (o.icon ? 1.1 : 0.5), an: o.an, n: "Button label" });
    return this;
  };

  /* Placeholder lines of copy, where real words would only be noise. */
  K.bars = function (x, y, widths, h, gap, o) {
    var self = this;
    o = o || {};
    widths.forEach(function (w, i) { self.box(x, y + i * (h + gap), w, h, { f: o.f || "raised2", r: "pill", an: o.an }); });
    return this;
  };

  /* Window header with traffic lights; o.url draws an address bar, o.title a title. */
  K.chrome = function (x, y, w, h, o) {
    var r, uw, self = this;
    o = o || {};
    r = o.rr == null ? this.cr : o.rr;
    this._corners(x, y, w, h, [r, r, 0, 0], { f: "raised" }, true);
    this.line(x, y + h, x + w, y + h, { s: "line", sw: 1.5, cap: 1 });
    ["#FF5F56", "#FFBD2E", "#27C93F"].forEach(function (c, i) { self.dot(x + h * 0.55 + i * h * 0.42, y + h / 2, h * 0.13, { f: c }); });
    if (o.url) {
      uw = Math.min(w * 0.5, 520);
      this.box(x + w / 2 - uw / 2, y + h * 0.2, uw, h * 0.6, { f: "raised", r: 8 });
      this.icon("lock", x + w / 2 - uw / 2 + h * 0.36, y + h / 2, h * 0.32, { c: "muted" });
      this.text(o.url, x + w / 2 + h * 0.1, y + h / 2, h * 0.32, { c: "muted", al: "c", mw: uw - h * 1.1, n: "Address" });
    }
    if (o.title) { this.text(o.title, x + w / 2, y + h / 2, h * 0.34, { c: "muted", al: "c", w: 600, mw: w * 0.5, n: "Window title" }); }
    return this;
  };

  /* Phone body and screen. Returns the screen rectangle. */
  K.phone = function (x, y, w, h, o) {
    var b = w * 0.035, r = w * 0.15, br = this.pal.brutalist;
    o = o || {};
    this.box(x, y, w, h, { f: "#0A0B0F", s: "#3A3F4B", sw: Math.max(2, w * 0.008), rr: br ? 0 : r });
    this.box(x + b, y + b, w - b * 2, h - b * 2, { f: o.f || "solid", rr: br ? 0 : r - b });
    this.box(x + w / 2 - w * 0.14, y + b + w * 0.035, w * 0.28, w * 0.075, { f: "#0A0B0F", r: "pill" });
    if (o.time !== false) {
      this.text("9:41", x + b + w * 0.09, y + b + w * 0.072, w * 0.042, { w: 700, n: "Clock" });
      this.icon("wifi", x + w - b - w * 0.16, y + b + w * 0.07, w * 0.05, {});
      this.box(x + w - b - w * 0.115, y + b + w * 0.052, w * 0.065, w * 0.034, { f: "text", rr: w * 0.01 });
    }
    return { x: x + b, y: y + b, w: w - b * 2, h: h - b * 2, top: y + b + w * 0.15 };
  };

  /* Laptop: screen on a slim base. Returns the screen rectangle. */
  K.laptop = function (x, y, w, h) {
    var sw = w * 0.84, sh = h * 0.9, sx = x + (w - sw) / 2, b = sw * 0.016, br = this.pal.brutalist;
    this.box(sx, y, sw, sh, { f: "#0A0B0F", s: "#3A3F4B", sw: 2.5, rr: br ? 0 : 22 });
    this.box(sx + b, y + b, sw - b * 2, sh - b * 2.4, { f: "solid", rr: br ? 0 : 12 });
    this.dot(x + w / 2, y + b * 0.5, 2.5, { f: "#3A3F4B" });
    this._corners(x, y + sh, w, h * 0.055, br ? [0, 0, 0, 0] : [3, 3, 26, 26], { f: "#C5CAD3" });
    this._corners(x + w * 0.43, y + sh, w * 0.14, h * 0.018, br ? [0, 0, 0, 0] : [0, 0, 9, 9], { f: "#8C93A1" });
    return { x: sx + b, y: y + b, w: sw - b * 2, h: sh - b * 2.4 };
  };

  /* App navigation down the left side. o: name, items [[icon, label]], on index */
  K.sidebar = function (x, y, w, h, o) {
    var self = this, rh = o.rh || 44, r = o.rr == null ? this.cr : o.rr;
    this._corners(x, y, w, h, [o.top ? r : 0, 0, 0, r], { f: "raised" }, true);
    this.line(x + w, y, x + w, y + h, { s: "line", sw: 1.5, cap: 1 });
    this.box(x + 18, y + 18, 30, 30, { f: "primary", r: 8 });
    this.icon("bolt", x + 33, y + 33, 17, { c: "on" });
    if (w > 110) { this.text(o.name || "Acme", x + 60, y + 33, 17, { w: 700, mw: w - 74, n: "Workspace" }); }
    o.items.forEach(function (it, i) {
      var yy = y + 72 + i * rh, on = i === (o.on || 0);
      if (on) { self.box(x + 12, yy, w - 24, rh - 8, { f: "primary/18", r: 8 }); }
      self.icon(it[0], x + 32, yy + (rh - 8) / 2, 18, { c: on ? "primary" : "muted" });
      if (w > 110) { self.text(it[1], x + 52, yy + (rh - 8) / 2, 15.5, { c: on ? "text" : "muted", w: on ? 600 : 500, mw: w - 66, n: it[1] }); }
    });
    return this;
  };

  /* Vertical bars. o: at, step, len for the growth; hi index drawn in full colour; labels under */
  K.barChart = function (x, y, w, h, vals, o) {
    var self = this, n = vals.length, max = Math.max.apply(null, vals.concat(1e-6)), gap, bw, at, len, step;
    o = o || {};
    gap = w / n * (o.gap == null ? 0.38 : o.gap); bw = w / n - gap; at = o.at == null ? 0.35 : o.at; len = o.len || 0.35;
    step = Math.min(o.step == null ? 0.05 : o.step, n > 1 ? Math.max(0, (1 - at - len) / (n - 1)) : 0);
    vals.forEach(function (v, i) {
      var bh = Math.max(4, h * Math.max(0, v) / max), bx = x + i * (w / n) + gap / 2, a = at + i * step, on = o.hi == null || o.hi === i;
      self.box(bx, y + h - bh, bw, bh, { f: on ? (o.f || "primary") : (o.f2 || "primary/35"), r: [6, 6, 0, 0], an: { growY: [a, a + len] } });
      if (o.labels && o.labels[i] != null) { self.text(o.labels[i], bx + bw / 2, y + h + (o.ly || 22), o.lsz || 14, { c: "muted", al: "c", mw: w / n - 4, n: "Axis " + o.labels[i] }); }
    });
    return this;
  };

  /* Line chart that draws itself, with an optional soft area under it. Returns the points. */
  K.lineChart = function (x, y, w, h, vals, o) {
    var lo, hi, pts, a, b;
    o = o || {};
    lo = o.min == null ? Math.min.apply(null, vals) * 0.85 : o.min; hi = o.max == null ? Math.max.apply(null, vals) : o.max;
    a = o.at == null ? 0.3 : o.at; b = Math.min(1, a + (o.len || 0.55));
    pts = vals.map(function (v, i) { return [x + w * i / Math.max(1, vals.length - 1), y + h - h * (v - lo) / Math.max(1e-6, hi - lo)]; });
    if (o.area !== false) { this.curve(pts, { base: y + h, f: (o.c || "primary") + "/16", an: { fade: [a + (b - a) * 0.45, b] } }); }
    this.curve(pts, { s: o.c || "primary", sw: o.sw || 4, an: { draw: [a, b, INOUT] }, dash: null });
    if (o.end !== false) { this.dot(pts[pts.length - 1][0], pts[pts.length - 1][1], (o.sw || 4) * 1.7, { f: o.c || "primary", s: "solid", sw: 3, an: { pop: [b - 0.06, Math.min(1, b + 0.1), 0] } }); }
    return pts;
  };

  /* The rows to draw: everything the user pasted, or n rows of the template's sample data. */
  K.data = function (n) {
    var rows = this.rows, out = [], i, r;
    if (this.own || !n || !rows.length) { return rows; }
    for (i = 0; i < n; i++) { r = rows[i % rows.length]; out.push(i < rows.length ? r : { label: "P" + (i + 1), value: Math.round(r.value * (1 + 0.12 * Math.floor(i / rows.length))) }); }
    return out;
  };

  /* Horizontal rules behind a chart, with optional value labels on the left. */
  K.rules = function (x, y, w, h, n, labels) {
    var i, yy;
    for (i = 0; i <= n; i++) {
      yy = y + h * i / n;
      this.line(x, yy, x + w, yy, { s: "line/70", sw: 1.5, cap: 1 });
      if (labels && labels[i] != null) { this.text(labels[i], x - 14, yy, 13, { c: "muted", al: "r", n: "Scale " + labels[i] }); }
    }
    return this;
  };

  K.toggle = function (x, y, w, h, at, on) {
    var r = h / 2, pad = h * 0.13, a = at == null ? null : at, d = w - h;
    if (a == null) {
      this.box(x, y, w, h, { f: on ? "primary" : "raised2", r: "pill" });
      this.dot(on ? x + w - r : x + r, y + r, r - pad, { f: "white" });
      return this;
    }
    this.box(x, y, w, h, { f: "raised2", r: "pill" });
    this.box(x, y, w, h, { f: "primary", r: "pill", an: on === false ? { out: [a, a + 0.14] } : { fade: [a, a + 0.14] } });
    if (on === false) { this.dot(x + r, y + r, r - pad, { f: "white", an: { move: [[a, d, 0, OUT], [a + 0.2, 0, 0]] } }); }
    else { this.dot(x + w - r, y + r, r - pad, { f: "white", an: { move: [[a, -d, 0, OUT], [a + 0.2, 0, 0]] } }); }
    return this;
  };

  K.checkbox = function (x, y, s, at) {
    this.box(x, y, s, s, { s: "muted/70", sw: 2, r: s * 0.28 });
    if (at == null) { return this; }
    this.box(x, y, s, s, { f: "primary", r: s * 0.28, an: { pop: [at, at + 0.14, 40] } });
    this.poly([[x + s * 0.25, y + s * 0.52], [x + s * 0.44, y + s * 0.7], [x + s * 0.76, y + s * 0.32]], { s: "on", sw: s * 0.12, an: { draw: [at + 0.05, at + 0.18] } });
    return this;
  };

  K.stars = function (x, y, size, n, at) {
    var i;
    for (i = 0; i < n; i++) { this.icon("star", x + size / 2 + i * size * 1.18, y, size, { c: "warning", an: at == null ? null : { pop: [Math.min(0.86, at + i * 0.045), Math.min(1, at + i * 0.045 + 0.14), 0] } }); }
    return this;
  };

  /* A lattice that reads as a QR code (not a scannable one). */
  K.qr = function (x, y, s, o) {
    var n = 21, c = s / n, i, j, self = this, seed = 7, col = (o && o.c) || "ink";
    function eye(ex, ey) {
      self.box(x + ex * c + c / 2, y + ey * c + c / 2, c * 6, c * 6, { s: col, sw: c, rr: 0 });
      self.box(x + (ex + 2) * c, y + (ey + 2) * c, c * 3, c * 3, { f: col, rr: 0 });
    }
    for (j = 0; j < n; j++) {
      for (i = 0; i < n; i++) {
        seed = (seed * 1103515245 + 12345) % 2147483648;
        if ((i < 8 && j < 8) || (i > 12 && j < 8) || (i < 8 && j > 12)) { continue; }
        if (seed / 2147483648 > 0.53) { this.box(x + i * c, y + j * c, c * 1.02, c * 1.02, { f: col, rr: 0 }); }
      }
    }
    eye(0, 0); eye(14, 0); eye(0, 14);
    return this;
  };

  /* Round-ended bar that fills to pct of its width. */
  K.progress = function (x, y, w, h, pct, o) {
    o = o || {};
    this.box(x, y, w, h, { f: o.f2 || "raised2", r: "pill" });
    if (pct > 0) { this.box(x, y, Math.max(h, w * Math.min(100, pct) / 100), h, { f: o.f || "primary", r: "pill", an: o.at == null ? null : { growX: [o.at, Math.min(1, o.at + (o.len || 0.4)), "l"] } }); }
    return this;
  };

  /* Ring made of slices. segs: [[percent, colour], ...]; each slice draws itself after the last. */
  K.donut = function (cx, cy, r, sw, segs, o) {
    var self = this, from = 0, n = segs.length, at, len;
    o = o || {};
    at = o.at == null ? 0.25 : o.at; len = o.len || 0.55;
    if (o.track !== false) { this.dot(cx, cy, r, { s: "raised2", sw: sw }); }
    segs.forEach(function (s) {
      var to = from + s[0], gap = n > 1 ? 0.9 : 0;
      self.arc(cx, cy, r, from + gap, Math.max(from + gap + 0.2, to - gap), { s: s[1], sw: sw, cap: o.cap == null ? 1 : o.cap, an: { draw: [at + len * from / 100, at + len * to / 100, n > 1 ? EVEN : INOUT] } });
      from = to;
    });
    return this;
  };

  /* Label above a value box, like a form field. o: ph placeholder look, icon, fx text motion */
  K.field = function (x, y, w, h, label, value, o) {
    o = o || {};
    if (label) { this.text(label, x, y - 16, o.lsz || 15, { c: "muted", w: 600, n: label }); }
    this.box(x, y, w, h, { f: "raised", s: o.on ? "primary" : "line", sw: o.on ? 2.5 : 1.5, r: 10 });
    if (o.icon) { this.icon(o.icon, x + h * 0.5, y + h / 2, h * 0.4, { c: "muted" }); }
    if (value) { this.text(value, x + (o.icon ? h * 0.86 : h * 0.34), y + h / 2, o.sz || h * 0.36, { c: o.ph ? "muted" : "text", mw: w - h * (o.icon ? 1.2 : 0.7), fx: o.fx, f: o.f, n: (label || "Field") + " value" }); }
    return this;
  };

  /* Small card with a label, a number that counts up and a change pill. */
  K.stat = function (x, y, w, h, label, value, delta, o) {
    var at;
    o = o || {}; at = o.at == null ? 0.3 : o.at;
    this.box(x, y, w, h, { f: "raised", s: "line", sw: 1.5, r: 12 });
    this.text(label, x + 20, y + 28, o.lsz || 16, { c: "muted", mw: w - 40, n: "Label" });
    this.text(value, x + 20, y + h - (delta ? 40 : 34), o.sz || 30, { w: 700, mw: w - 40, fx: { do: "count", at: [at, Math.min(1, at + 0.45)] }, n: "Value" });
    if (delta) { this.pill(delta, x + w - 18, y + 28, 13.5, { al: "r", f: (o.down ? "danger" : "success") + "/18", c: o.down ? "danger" : "success", n: "Change" }); }
    return this;
  };

  /* Colour dot and label, for chart legends. */
  K.legend = function (x, y, items, o) {
    var self = this;
    o = o || {};
    items.forEach(function (it, i) {
      var xx = o.row ? x + i * o.row : x, yy = o.row ? y : y + i * (o.dy || 34);
      self.box(xx, yy - 6, 12, 12, { f: it[0], r: 4 });
      self.text(it[1], xx + 22, yy, o.sz || 15.5, { c: o.c || "muted", mw: o.mw, n: it[1] });
      if (it[2] != null) { self.text(it[2], x + (o.vx || 180), yy, o.sz || 15.5, { w: 700, al: "r", n: it[1] + " value" }); }
    });
    return this;
  };

  /* A thin upright caret that blinks. */
  K.caret = function (x, y, h, o) {
    this.box(x, y - h / 2, Math.max(2, h * 0.09), h, { f: (o && o.c) || "primary", rr: 1, an: { op: [[0, 100, EVEN], [0.12, 100, EVEN], [0.125, 0, EVEN], [0.25, 0, EVEN], [0.255, 100, EVEN], [0.38, 100, EVEN], [0.385, 0, EVEN], [0.5, 0, EVEN], [0.505, 100, EVEN], [0.63, 100, EVEN], [0.635, 0, EVEN], [0.75, 0, EVEN], [0.755, 100, EVEN], [1, 100]] } });
    return this;
  };

  /*
   * The mouse pointer, on its own layer above everything.
   * path: [[at, x, y, curve?], ...]; o.click: when it clicks (a ring spreads from it),
   * o.style "pointer" | "ring", o.ring ring radius, o.dip size in percent while pressed,
   * o.out when it fades away
   */
  K.cursor = function (path, o) {
    var last = path[path.length - 1], x = last[1], y = last[2], s, clicks;
    o = o || {};
    s = (o.size || 1) * 1.7; clicks = o.click == null ? [] : (o.click instanceof Array ? o.click : [o.click]);
    this.layer("Cursor", { cursor: 1 });
    clicks.forEach(function (at, i) {
      var p = path.filter(function (q) { return q[0] <= at + 0.001; }).pop() || path[0];
      this.g("Click ring" + (clicks.length > 1 ? " " + (i + 1) : ""), { op: [[at, 0, EVEN], [at + 0.02, 70, SOFT], [Math.min(1, at + 0.2), 0]], scale: [[at, 20, OUT], [Math.min(1, at + 0.2), 100]] }, function (k) {
        k.dot(p[1], p[2], (o.ring || 30), { s: "primary", sw: 4 });
      });
    }, this);
    this.g("Cursor", {
      move: path.map(function (q) { return [q[0], q[1] - x, q[2] - y, q[3] == null ? INOUT : q[3]]; }),
      op: [[Math.max(0, path[0][0] - 0.04), 0, SOFT], [path[0][0] + 0.05, 100, EVEN]].concat(o.out ? [[o.out, 100, SOFT], [Math.min(1, o.out + 0.08), 0]] : []),
      scale: clicks.length ? [].concat.apply([], clicks.map(function (at) { return [[Math.max(0, at - 0.03), 100, INOUT], [at + 0.02, o.dip || 84, OUT], [Math.min(1, at + 0.1), 100]]; })) : null
    }, function (k) {
      if (o.style === "ring") { k.dot(x, y, 19.5, { s: "ink/30", sw: 3 }); k.dot(x, y, 16, { f: "white/35", s: "white", sw: 4 }); return; }
      if (o.style === "pointer") {
        k.poly([[8, 1], [11, 1], [12, 3], [12, 9], [18, 10.5], [20, 13], [19, 20], [17, 24], [9, 24], [3.5, 16.5], [4, 14.5], [6, 14], [7, 15], [7, 3]].map(function (p) { return [x + (p[0] - 9.5) * s, y + (p[1] - 1) * s]; }), { f: "white", s: "ink", sw: 1.5 * s, close: 1 });
        return;
      }
      k.poly([[0, 0], [0, 15], [4.2, 11.4], [7.4, 17], [9.8, 15.6], [6.6, 10.2], [11.6, 9.6]].map(function (p) { return [x + p[0] * s, y + p[1] * s]; }), { f: "white", s: "ink", sw: 1.3 * s, close: 1 });
    }, { pv: [x, y] });
    return this;
  };

  /*
   * A block of code in a monospaced font. Each colour is one text layer that
   * spells its own words and leaves spaces for the others, so the block stays a
   * handful of editable layers and everything lines up in any monospaced font.
   * Marks: ^k keyword, ^s string, ^n number, ^f function, ^c comment, ^d dimmed, ^p accent, ^t text
   */
  var CODE = { t: "text", k: "kw", s: "str", n: "num", f: "fn", c: "com", d: "muted", p: "primary", g: "success", r: "danger" };
  K.code = function (lines, x, y, size, o) {
    var cls = {}, long = 0, rows = [], self = this;
    o = o || {};
    lines.forEach(function (ln, li) {
      var cur = "t", i, ch, col = 0;
      rows[li] = [];
      for (i = 0; i < ln.length; i++) {
        ch = ln.charAt(i);
        if (ch === "^" && has(CODE, ln.charAt(i + 1))) { cur = ln.charAt(i + 1); i++; continue; }
        rows[li][col++] = [ch, cur];
        if (ch !== " ") { cls[cur] = 1; }
      }
      long = Math.max(long, col);
    });
    Object.keys(cls).forEach(function (c) {
      var out = rows.map(function (row) {
        var s = row.map(function (cell) { return cell[1] === c ? cell[0] : " "; }).join("");
        return o.fx ? s : s.replace(/\s+$/, "");
      });
      self.text(out, x, y, size, { f: "mono", c: CODE[c], w: 500, lh: o.lh || 1.6, fx: o.fx, an: o.an, mw: o.mw, n: "Code · " + CODE[c] });
    });
    return { w: long * size * 0.6, h: lines.length * size * (o.lh || 1.6) };
  };

  /* ---------- Compiling ---------- */

  function hash(s) {
    var h = 2166136261, i;
    for (i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h + (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24)) >>> 0; }
    return h.toString(36);
  }

  /* Every length in a build times s. Lists that parts may share are copied, not changed in place. */
  function resize(layers, s) {
    var round;
    function n(v) { return r2(v * s); }
    function keys(k) { if (k && k.p) { k.p.k = k.p.k.map(function (q) { return [q[0], [n(q[1][0]), n(q[1][1])]].concat(q.slice(2)); }); } }
    layers.forEach(function (l) {
      l.px = n(l.px); l.py = n(l.py); keys(l.k);
      if (l.bl) { l.bl = n(l.bl); }
      if (l.sh) { l.sh = l.sh.map(function (q) { return { c: q.c, a: q.a, y: n(q.y), b: n(q.b) }; }); }
      if (l.ck) {
        round = l.ck.r;
        l.ck = { k: l.ck.k.map(function (q) { return [q[0], q[1].map(n)].concat(q.slice(2)); }) };
        if (round) { l.ck.r = n(round); }
      }
      if (l.t === "t") {
        l.x = n(l.x); l.y = n(l.y); l.sz = n(l.sz);
        if (l.mw) { l.mw = n(l.mw); }
        (l.fx || []).forEach(function (f) { if (f.dx) { f.dx = n(f.dx); } if (f.dy) { f.dy = n(f.dy); } if (f.bl) { f.bl = n(f.bl); } });
        return;
      }
      l.g.forEach(function (g) {
        g.px = n(g.px); g.py = n(g.py); keys(g.k);
        g.i.forEach(function (it) {
          if (it.px != null) { it.px = n(it.px); it.py = n(it.py); }
          keys(it.k);
          if (it.sw) { it.sw = n(it.sw); }
          if (it.da) { it.da = it.da.map(n); }
          if (it.rp) { it.rp = it.rp.map(function (q) { return [q[0], n(q[1]), n(q[2])]; }); }
          it.q.forEach(function (q) {
            if (q.s === "p") { q.v = q.v.map(function (v) { return v.map(n); }); return; }
            q.x = n(q.x); q.y = n(q.y); q.w = n(q.w); q.h = n(q.h);
            if (q.r) { q.r = n(q.r); }
          });
        });
      });
    });
  }

  function compile(kit, env) {
    var pal = kit.pal, cx = kit.w / 2, cy = kit.h / 2, dur = kit.dur, layers = [], fonts = {}, css = {}, brand = kit.set.brand || {};
    var families = familiesOf(brand);

    function keysOut(T, own) {
      var out = {}, any = false, p;
      if (!T) { return null; }
      for (p in T) {
        if (!has(T, p) || ((p === "te" || p === "ts") !== !!own)) { continue; }
        any = true;
        out[p] = { k: T[p].k.map(function (k) {
          var v = k[1] instanceof Array ? [r2(k[1][0]), r2(k[1][1])] : r2(k[1]), row = [r3(clamp(k[0], T[p].lp ? -1e6 : 0, T[p].lp ? 1e6 : 1) * dur), v];
          if (k[2]) { row.push(k[2]); }
          return row;
        }) };
        if (T[p].lp) { out[p].lp = T[p].lp; }
      }
      return any ? out : null;
    }
    function relPath(q) {
      if (q.s === "p") { return { s: "p", cl: q.cl, v: q.v.map(function (p) { return [r2(p[0] - cx), r2(p[1] - cy), r2(p[2]), r2(p[3]), r2(p[4]), r2(p[5])]; }) }; }
      if (q.s === "r") { return { s: "r", x: r2(q.x - cx), y: r2(q.y - cy), w: r2(q.w), h: r2(q.h), r: r2(q.r) }; }
      return { s: "o", x: r2(q.x - cx), y: r2(q.y - cy), w: r2(q.w), h: r2(q.h) };
    }
    function grow(b, c) { return b ? [Math.min(b[0], c[0]), Math.min(b[1], c[1]), Math.max(b[2], c[2]), Math.max(b[3], c[3])] : c.slice(); }
    function pivot(b, an, pv) {
      var f;
      if (pv) { return [r2(pv[0] - cx), r2(pv[1] - cy)]; }
      f = pivotOf(an);
      return [r2(b[0] + (b[2] - b[0]) * f[0] - cx), r2(b[1] + (b[3] - b[1]) * f[1] - cy)];
    }
    function paint(c, a) { var p = color(c, pal); if (p && a != null) { p[3] = r3(p[3] * a); } return p; }
    /* Which colour of the brand rig a colour is, at whatever strength. */
    function token(spec) {
      var m = typeof spec === "string" ? /^(primary|secondary|surface|solid|line|edge)(\/|$)/.exec(spec) : null;
      if (!m) { return null; }
      if (m[1] === "line" || m[1] === "edge") { return pal.brutalist ? "primary" : null; }
      if (m[1] === "surface" || m[1] === "solid") { return pal.brutalist ? null : (pal.light ? "light" : "surface"); }
      return m[1];
    }
    function tag(it, f, st) {
      var a = it.f ? token(f) : null, b = it.st ? token(st) : null;
      if (a) { it.tk = a; }
      if (b) { it.tl = b; }
      return it;
    }

    function item(p) {
      var T = tracksOf(p.an, dur), it = { q: [relPath(p.q)] }, move, trim, pv;
      if (p.f) { it.f = paint(p.f, p.a); }
      if (p.st && p.sw !== 0) { it.st = paint(p.st, p.a); it.sw = r2(p.sw == null ? 2 : p.sw); if (p.cp) { it.cp = p.cp; } if (p.da) { it.da = p.da; } }
      if (p.tr) { it.tr = [r2(p.tr[0]), r2(p.tr[1])]; }
      if (p.rp) { it.rp = p.rp; }
      tag(it, p.f, p.st);
      move = keysOut(T, false); trim = keysOut(T, true);
      if (trim && it.tr && trim.te) { trim.te.k = trim.te.k.map(function (k) { return [k[0], r2(it.tr[0] + (it.tr[1] - it.tr[0]) * k[1] / 100)].concat(k.slice(2)); }); }
      if (move || trim) { it.k = move || {}; if (trim) { if (trim.te) { it.k.te = trim.te; } if (trim.ts) { it.k.ts = trim.ts; } } }
      if (move) { pv = pivot(p.b, p.an, p.pv); it.px = pv[0]; it.py = pv[1]; }
      return it;
    }
    function samePaint(a, b) {
      if (a.k || b.k || a.rp || b.rp || a.tr || b.tr) { return false; }
      return JSON.stringify([a.f, a.st, a.sw, a.cp, a.da, a.tk, a.tl]) === JSON.stringify([b.f, b.st, b.sw, b.cp, b.da, b.tk, b.tl]);
    }
    function textLayer(u, p, uT, ub, idx) {
      var T = {}, own = tracksOf(p.an, dur), k, wkey = p.ff + p.w, l, usesUnit = false, pv;
      for (k in uT) { if (has(uT, k)) { T[k] = uT[k]; usesUnit = true; } }
      if (own) { for (k in own) { if (has(own, k)) { T[k] = own[k]; } } }
      if (!fonts[wkey]) {
        fonts[wkey] = fontNames(families[p.ff], p.w);
        css[wkey] = [families[p.ff], p.w];
      }
      pv = usesUnit && !own ? pivot(ub, u.an, u.o.pv) : pivot(p.b, p.an || u.an, p.pv || (usesUnit ? u.o.pv : null));
      l = {
        id: u.n + "/" + idx, n: u.n + (p.n && p.n !== u.n ? " · " + p.n : ""), t: "t", s: p.s,
        x: r2(p.x - cx), y: r2(p.y - cy + p.sz * 0.355), sz: r2(p.sz), lh: p.lh, al: p.al, c: paint(p.c), a: r3(paint(p.c)[3] * (p.a == null ? 1 : p.a)),
        ff: wkey, ls: p.ls, px: pv[0], py: pv[1]
      };
      l.c = l.c.slice(0, 3);
      if (token(p.c)) { l.tk = token(p.c); }
      if (p.mw) { l.mw = r2(p.mw); }
      if (p.mk) { l.mk = 1; }
      if (p.like) { l.like = p.like; }
      if (p.fx) { l.fx = (p.fx instanceof Array ? p.fx : [p.fx]).map(function (f) { return fxOut(f, p); }); }
      k = keysOut(T, false);
      if (k) { l.k = k; }
      return l;
    }
    function fxOut(f, p) {
      var o = { d: f.do, t0: r3(clamp(f.at[0], 0, 1) * dur), t1: r3(clamp(f.at[1], 0, 1) * dur) };
      if (f.do === "type") { o.caret = f.caret === false ? 0 : 1; }
      if (f.do === "count") { o.from = f.from || 0; o.e = f.ease === "inout" ? 1 : (f.ease === "even" ? 2 : 0); }
      if (f.do === "in" || f.do === "out") { o.by = f.by || "w"; o.dx = f.dx || 0; o.dy = f.dy == null ? r2(p.sz * 0.6) : f.dy; o.sc = f.scale == null ? 100 : f.scale; o.bl = f.blur || 0; o.rot = f.rot || 0; o.op = f.op == null ? 0 : f.op; }
      if (f.do === "sweep") { o.c = paint(f.c || "primary").slice(0, 3); o.wd = f.width || 30; if (f.loop) { o.lp = "c"; } }
      if (f.do === "track") { o.from = f.from || 0; }
      return o;
    }
    function shapeLayer(id, name, units, o) {
      var g = [];
      units.forEach(function (e) {
        var its = [], pv, k, grp;
        e.shapes.forEach(function (p) {
          var it = item(p), last = its[its.length - 1];
          if (last && samePaint(last, it)) { last.q.push(it.q[0]); } else { its.push(it); }
        });
        pv = pivot(e.b, e.u.an, e.u.o.pv);
        grp = { n: e.u.n, px: pv[0], py: pv[1], i: its };
        k = keysOut(e.T, false);
        if (k) { grp.k = k; }
        g.push(grp);
      });
      var l = { id: id, n: name, t: "s", px: 0, py: 0, g: g };
      if (o && o.bl) { l.bl = r2(o.bl); }
      if (o && o.sh) { l.sh = o.sh; }
      return l;
    }

    /* The card itself. */
    if (env.card) {
      (function () {
        var c = env.card, w = kit.w, h = kit.h, r = c.r == null ? Math.min(pal.radius * 1.5, h / 2) : (c.r === "pill" ? (pal.brutalist ? 0 : h / 2) : c.r), its = [], sh = [];
        function rect(x, y, ww, hh, rr) { return [{ s: "r", x: r2(x), y: r2(y), w: r2(ww), h: r2(hh), r: r2(rr) }]; }
        if (pal.brutalist) { its.push(tag({ q: rect(10, 10, w, h, 0), f: paint("primary") }, "primary")); }
        var line = c.s === null ? null : (c.s || (pal.glow > 14 ? "primary/60" : "edge")), face = { q: rect(0, 0, w, h, r), f: paint(c.f || "surface") };
        if (line) { face.st = paint(line); face.sw = r2(pal.borderWidth * 1.5); }
        its.push(tag(face, c.f || "surface", line));
        if (pal.glass && !c.flat) {
          its.push({ q: [{ s: "p", cl: 0, v: [[r2(-w / 2 + r), r2(-h / 2 + 1.5), 0, 0, 0, 0], [r2(w / 2 - r), r2(-h / 2 + 1.5), 0, 0, 0, 0]] }], st: [1, 1, 1, 0.28], sw: 2 });
        }
        if (pal.shadow > 0) { sh.push({ c: [0, 0, 0], a: pal.light ? 0.16 : 0.42, y: r2(pal.shadow * 0.7), b: r2(pal.shadow * 2.4) }); }
        if (pal.glow > 8) { var gc = color("primary", pal); sh.push({ c: gc.slice(0, 3), a: r3(Math.min(0.5, pal.glow / 60)), y: 0, b: r2(pal.glow * 4) }); }
        layers.push({ id: "card", n: "Card", t: "s", px: 0, py: 0, g: [{ n: "SaaS Surface", px: 0, py: 0, i: its }], sh: sh.length ? sh : undefined });
        if (!sh.length) { delete layers[layers.length - 1].sh; }
      })();
    }

    kit.levels.forEach(function (lv, li) {
      var plain = [], texts = [], first = layers.length, ck = null, part = 0;
      pal = lv.o.theme ? palette({ brand: brand, controls: { theme: lv.o.theme }, borderRadius: kit.set.borderRadius }) : kit.pal;
      if (lv.o.clip) {
        ck = { k: lv.o.clip.map(function (q) {
          return [r3(clamp(q[0], 0, 1) * dur), [r2(q[1] - cx), r2(q[2] - cy), r2(q[1] + q[3] - cx), r2(q[2] + q[4] - cy)], q[5] == null ? INOUT : q[5]];
        }) };
        if (lv.o.cr > 0) { ck.r = r2(lv.o.cr); }
      }
      function flush() {
        if (!plain.length) { return; }
        part++;
        layers.push(shapeLayer("shapes:" + li + (part > 1 ? ":" + part : ""), (li === 0 && !kit.full ? "Shapes" : lv.n + (lv.n === "Cursor" ? "" : " \u00B7 Shapes")) + (part > 1 ? " " + part : ""), plain,
          part > 1 ? null : (lv.o.shadow ? { sh: [{ c: [0, 0, 0], a: pal.light ? 0.2 : 0.5, y: 22, b: 70 }] } : (lv.o.cursor ? { sh: [{ c: [0, 0, 0], a: 0.4, y: 5, b: 14 }] } : null))));
        plain = [];
      }
      lv.units.forEach(function (u) {
        var T = tracksOf(u.an, dur), b = null, shapes = [], e;
        if (!u.parts.length) { return; }
        u.parts.forEach(function (p) { b = grow(b, p.b); if (!p.t) { shapes.push(p); } });
        if (T && (T.te || T.ts)) { throw new Error("draw/erase belong on a line, not on the group \"" + u.n + "\""); }
        e = { u: u, T: T, b: b, shapes: shapes };
        if (shapes.length) {
          /* A blurred group is a layer of its own, between what was drawn before and after it. */
          if (u.o.blur) { flush(); layers.push(shapeLayer("blur:" + u.n, u.n, [e], { bl: u.o.blur })); }
          else { plain.push(e); }
        }
        u.parts.filter(function (p) { return p.t; }).forEach(function (p, ti) { texts.push(textLayer(u, p, T || {}, b, ti)); });
      });
      flush();
      texts.forEach(function (t) { layers.push(t); });
      if (ck) { for (; first < layers.length; first++) { layers[first].ck = ck; } }
    });

    /* No two layers share a name: "Label", "Label 2", "Label 3". */
    var names = {};
    layers.forEach(function (l) {
      var base = l.n, n = 1;
      while (has(names, l.n)) { l.n = base + " " + (++n); }
      names[l.n] = 1;
    });
    /* A text that copies another one's words follows it by name in After Effects. */
    layers.forEach(function (l) {
      var src = l.like && layers.filter(function (m) { return m.id === l.like + "/0"; })[0];
      if (src) { l.like = src.n; } else { delete l.like; }
    });
    if (env.sc !== 1) { resize(layers, env.sc); }
    layers.forEach(function (l) { l.sig = hash(JSON.stringify(l) + dur); });
    return {
      v: 1, name: env.name, w: env.outW, h: env.outH, pad: Math.ceil(env.pad * env.sc), sc: env.sc, dur: r3(dur), full: env.full ? 1 : 0, mid: env.mid == null ? undefined : r3(env.mid * dur),
      curves: CURVES, fonts: fonts, css: css, layers: layers
    };
  }

  /* ---------- Registry ---------- */

  var REG = {}, SAMPLES = {};

  /*
   * What a template looks like inside.
   * info: { w, h, card, enter, full, mid, pad, best, tip, sample }
   *   enter  part of the length the whole card takes to arrive (0-1, default 1)
   *   full   fills the comp instead of sitting on a card
   *   stage  [w, h] with full: the drawing area, fitted into the comp whatever its
   *          shape; k.fw and k.fh are the whole frame around it, k.bleed() covers it
   *   mid    transitions: when the screen is fully covered (0-1), where your cut goes
   *   sample modifiers: which stand-in the preview moves; nothing is added in After Effects
   *   size   function (controls) -> [w, h], for cards that follow the length of their copy
   *   over   an overlay: the preview shows it on top of a sample shot
   *   dur    natural length in seconds; best and tip: the written details
   */
  function define(id, info, fn) {
    if (REG[id]) { throw new Error("Contents for \"" + id + "\" are defined twice"); }
    REG[id] = { id: id, info: info, fn: fn || null };
  }
  /* A new template: catalog entry and contents in one place. See fromDef() in saas-catalog.js. */
  var ADDED = [];
  function add(entry, info, fn) { ADDED.push(entry); define(entry.id, info, fn); }
  function sample(id, info, fn) { SAMPLES[id] = { id: id, info: info, fn: fn }; }
  function get(id) { return has(REG, id) ? REG[id] : null; }

  function contentsFor(preset) {
    var d = get(preset.id) || (preset.renderVariant && get(preset.renderVariant));
    if (!d && has(SAMPLES, preset.id)) { d = SAMPLES[preset.id]; }
    if (!d) { return null; }
    if (d.fn) { return d; }
    return d.info.sample && SAMPLES[d.info.sample] ? { id: d.id, info: d.info, fn: SAMPLES[d.info.sample].fn, base: SAMPLES[d.info.sample].info, isSample: true } : null;
  }

  function durationOf(preset, settings) {
    var d = Math.max(0.1, Number(settings && settings.duration) || preset.defaultDuration || 0.8);
    return d * 100 / clamp(Number(settings && settings.speedPct) || 100, 25, 300);
  }

  /* { w, h, full } of a template's card (in HD pixels) or, for a full frame, that it fills the comp. */
  function sizeOf(preset, settings) {
    var d = contentsFor(preset), info, sz;
    if (!d) { return null; }
    info = d.isSample ? d.base : d.info;
    sz = info.full ? [1920, 1080] : (info.size ? info.size((settings && settings.controls) || {}) : [info.w, info.h]);
    return { w: Math.round(sz[0]), h: Math.round(sz[1]), full: !!info.full, tall: !!info.tall };
  }

  /*
   * Compiles a template. opts: { frame: { width, height } } sizes full-frame
   * templates to the comp, scale: how much larger than HD to compile a card,
   * rows: parsed chart data.
   * Returns null when there is nothing inside to build.
   */
  function build(preset, settings, opts) {
    var d = contentsFor(preset), info, full, w, h, kit, env, fr, sz, sc, out;
    if (!d) { return null; }
    opts = opts || {};
    info = d.isSample ? d.base : d.info; full = !!info.full; fr = opts.frame || {};
    sz = info.size ? info.size((settings && settings.controls) || {}) : [info.w, info.h];
    w = full ? Math.round(Number(fr.width) || 1920) : Math.round(sz[0]); h = full ? Math.round(Number(fr.height) || 1080) : Math.round(sz[1]);
    /* Full frames are designed on an HD frame (or on their stage) and sized to the comp; cards only ever grow. */
    sc = !full ? Math.max(1, Number(opts.scale) || 1) : (info.stage ? Math.min(w / info.stage[0], h / info.stage[1]) : Math.min(w, h) / 1080);
    sc = Math.round(sc * 1e5) / 1e5 || 1;
    env = {
      w: !full ? w : (info.stage ? info.stage[0] : Math.round(w / sc)), h: !full ? h : (info.stage ? info.stage[1] : Math.round(h / sc)),
      fw: full ? Math.ceil(w / sc - 0.01) : w, fh: full ? Math.ceil(h / sc - 0.01) : h, outW: full ? w : Math.round(w * sc), outH: full ? h : Math.round(h * sc), sc: sc,
      dur: durationOf(preset, settings), pal: palette(settings), rows: opts.rows, own: opts.own, name: preset.name, full: full, mid: d.info.mid,
      pad: full ? 0 : (info.pad == null ? 130 : info.pad), card: full || info.card === null ? null : (info.card || {})
    };
    kit = new Kit(d, settings, env);
    kit.full = full;
    /* A template with a Stagger control of its own reads that one itself. */
    kit.stagger = { by: kit.c.stagger != null || !settings || settings.staggerPct == null ? 1 : clamp(Number(settings.staggerPct) / 100, 0, 4), order: settings && settings.staggerOrder };
    kit.cr = env.card && env.card.r != null ? (env.card.r === "pill" ? h / 2 : env.card.r) : Math.min(env.pal.radius * 1.5, h / 2);
    d.fn.call(kit, kit, kit.c, kit.w, kit.h);
    out = compile(kit, env);
    if (kit.lists) { out.lists = true; }
    if (info.tall) { out.tall = true; }
    return out;
  }

  /* "Row 1", "Row 2", "Row 3" -> [["Row", 3]], in drawing order, for the panel's What's inside. */
  function inside(b) {
    var seen = {}, out = [];
    function add(n) {
      var base = n.replace(/\s+\d+$/, "");
      if (/^(Card|SaaS Surface|Details)$/.test(base)) { return; }
      if (seen[base]) { seen[base].ids[n] = 1; seen[base].n = Object.keys(seen[base].ids).length; return; }
      seen[base] = { name: base, n: 1, ids: {} };
      seen[base].ids[n] = 1;
      out.push(seen[base]);
    }
    b.layers.forEach(function (l) {
      if (l.t === "t") { add(l.id.replace(/\/\d+$/, "")); }
      else { l.g.forEach(function (g) { add(g.n); }); }
    });
    return out.map(function (e) { return { name: e.name, count: e.n }; });
  }

  /* ---------- Reading keyframes back (for the canvas preview) ---------- */

  var fns = CURVES.map(function (c) { return c === "hold" ? function () { return 0; } : easing ? easing.cubicBezier(c[0], c[1], c[2], c[3]) : function (x) { return x; }; });

  /* Value of a track at t seconds; loops use lt, the time since the start without a stop. */
  function at(track, t, lt) {
    var k = track.k, n = k.length, i, a, b, p, span, m;
    if (track.lp && n > 1) {
      span = k[n - 1][0] - k[0][0];
      t = lt == null ? t : lt;
      if (span > 0 && t > k[n - 1][0]) {
        m = (t - k[0][0]) / span;
        t = track.lp === "c" ? k[0][0] + (m % 1) * span : k[0][0] + (Math.floor(m) % 2 ? 1 - (m % 1) : m % 1) * span;
      }
    }
    if (n === 1 || t <= k[0][0]) { return k[0][1]; }
    if (t >= k[n - 1][0]) { return k[n - 1][1]; }
    for (i = 0; i < n - 1 && t >= k[i + 1][0]; i++) { /* find the segment */ }
    a = k[i]; b = k[i + 1];
    p = b[0] - a[0] > 1e-6 ? fns[a[2] || 0]((t - a[0]) / (b[0] - a[0])) : 1;
    if (a[1] instanceof Array) { return a[1].map(function (v, j) { return v + (b[1][j] - v) * p; }); }
    return a[1] + (b[1] - a[1]) * p;
  }

  /* ---------- Small helpers every template file shares ---------- */

  function num(v, d) { v = Number(v); return isNaN(v) ? d : v; }
  function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
  function unit(w, h) { return Math.min(w, h) / 1080; }
  /* The same "random" 0-1 number for n every time. */
  function noise(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function mmss(t) { t = Math.round(t); return Math.floor(t / 60) + ":" + ("0" + t % 60).slice(-2); }
  /* The number in "$1,240.50" or "1,283 likes". */
  function amount(s, d) { var m = /-?[\d,]*\.?\d+/.exec(String(s)); return m ? Number(m[0].replace(/,/g, "")) : d; }
  /* "One, Two, Three" -> ["One", "Two", "Three"], at most n, filled up from d. */
  function list(s, n, d) {
    var a = String(s == null ? "" : s).split(",").map(function (x) { return x.trim(); }).filter(Boolean);
    while (a.length < n && d && d[a.length]) { a.push(d[a.length]); }
    return a.slice(0, n);
  }
  /* "Maya Lin \u00B7 VP Design" -> ["Maya Lin", "VP Design"] */
  function fields(s, d) {
    var a = String(s == null ? "" : s).split(/\s*[\u00B7|]\s*/).filter(function (x) { return x !== ""; });
    return a.length ? a : [d || ""];
  }
  /* Glyphs that many fonts do not have are drawn as icons instead. */
  function plain(s) { return String(s == null ? "" : s).replace(/[\u2190-\u21FF\u2713\u2714\u2705]/g, "").replace(/\s+$/, "").replace(/^\s+/, ""); }

  /* 12480 -> "12,480" and 12480 -> "12.5K", for values that come from pasted data. */
  function comma(v) {
    var w = String(Math.round(Math.abs(v)));
    while (/^(\d+)(\d{3})/.test(w)) { w = w.replace(/^(\d+)(\d{3})/, "$1,$2"); }
    return (v < 0 ? "-" : "") + w;
  }
  function short(v) {
    var a = Math.abs(v), u = a >= 1e9 ? [1e9, "B"] : (a >= 1e6 ? [1e6, "M"] : (a >= 1e4 ? [1e3, "K"] : [1, ""])), n = a / u[0], t;
    t = u[0] === 1 ? (n % 1 ? String(Math.round(n * 10) / 10) : comma(n)) : String(n >= 100 ? Math.round(n) : Math.round(n * 10) / 10);
    return (v < 0 ? "-" : "") + t + u[1];
  }

  /* The number inside "$48,290" counted up to p (0-1), keeping its prefix, commas and decimals. */
  function countText(s, p, from) {
    var m = /[0-9][0-9,]*(\.[0-9]+)?/.exec(s), d, end, w, out;
    if (!m) { return s; }
    d = m[1] ? m[1].length - 1 : 0;
    end = parseFloat(m[0].replace(/,/g, ""));
    w = (from + (end - from) * p).toFixed(d).split(".");
    if (m[0].indexOf(",") >= 0) { while (/^(-?\d+)(\d{3})/.test(w[0])) { w[0] = w[0].replace(/^(-?\d+)(\d{3})/, "$1,$2"); } }
    out = w[0] + (w[1] ? "." + w[1] : "");
    return s.substr(0, m.index) + out + s.substr(m.index + m[0].length);
  }

  /* The words a text layer shows at t while it counts or types. lt: as in at(), for the blinking caret. */
  function wordsAt(l, t, lt) {
    var s = l.s, fx = l.fx || [], i, f, u, n;
    for (i = 0; i < fx.length; i++) {
      f = fx[i]; u = f.t1 > f.t0 ? clamp((t - f.t0) / (f.t1 - f.t0), 0, 1) : 1;
      if (f.d === "count") { s = countText(s, f.e === 2 ? u : (f.e === 1 ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(2 - 2 * u, 3) / 2) : 1 - Math.pow(1 - u, 3)), f.from); }
      if (f.d === "type") {
        n = Math.round(u * s.length);
        s = s.substr(0, n) + (f.caret && (n < s.length ? t >= f.t0 - 0.4 : Math.floor((lt == null ? t : lt) * 2.2) % 2 === 0) ? "|" : "");
      }
    }
    return s;
  }

  /*
   * What every layer of a build shows at t, from the top layer down, as the
   * self-test reads it back from After Effects: a text layer is
   * { n, v: [[opacity, x, y, scale, rotation]], w: words }, a shape layer has
   * one row in v per group, the top one first. x and y count from the middle.
   */
  function look(b, t) {
    function row(e, x, y, a) {
      var k = e.k || {}, m = k.p ? at(k.p, t, t) : [0, 0];
      return [(k.o ? at(k.o, t, t) : 100) * a, x + m[0], y + m[1], k.s ? at(k.s, t, t)[0] : 100, k.r ? at(k.r, t, t) : 0];
    }
    return b.layers.map(function (l) {
      if (l.t === "t") { return { n: l.n, v: [row(l, l.px, l.py, l.a == null ? 1 : l.a)], w: wordsAt(l, t, t) }; }
      return { n: l.n, v: l.g.map(function (g) { return row(g, g.px || 0, g.py || 0, 1); }).reverse() };
    }).reverse();
  }

  return {
    CURVES: CURVES, EASE: { OUT: OUT, INOUT: INOUT, EVEN: EVEN, IN: IN, SOFT: SOFT, WHIP: WHIP, BACK: BACK, SINE: SINE, GO: GO, STOP: STOP, HOLD: HOLD },
    define: define, add: add, added: ADDED, sample: sample, get: get, contentsFor: contentsFor, samples: SAMPLES,
    build: build, sizeOf: sizeOf, inside: inside, palette: palette, color: color,
    at: at, wordsAt: wordsAt, look: look, countText: countText, textWidth: textWidth, wrap: wrap, mix: mix, comma: comma, short: short,
    num: num, lim: clamp, sum: sum, unit: unit, noise: noise, mmss: mmss, amount: amount, list: list, fields: fields, plain: plain
  };
});
