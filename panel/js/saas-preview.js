/*
 * MotionForge SaaS preview: draws SaaS Kit templates on a 2D canvas (hover
 * cards, list thumbnails and the multi-aspect stage). Templates with contents
 * (core/saas-parts.js) are drawn from the very layers After Effects builds;
 * the mixed-media reel has its own drawing code. Also synthesizes the UI sounds.
 */
(function (MF) {
  "use strict";

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function parseHex(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ""));
    if (!m) { return [94, 106, 210]; }
    var n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function rgba(hex, a) {
    var c = parseHex(hex);
    return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + clamp(a, 0, 1) + ")";
  }

  function rrect(c, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, Math.min(Math.abs(w), Math.abs(h)) / 2));
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function paletteFor(settings) {
    var b = (settings && settings.brand) || MF.saas.defaultBrandTheme();
    var mode = (settings && settings.controls && settings.controls.theme) || b.mode || "dark";
    var light = mode === "light";
    var brutalist = mode === "brutalist";
    var glass = !brutalist && (mode === "glass" || !!(settings && settings.glassBlur));
    var primary = b.primaryColor || "#5E6AD2";
    var secondary = b.secondaryColor || "#38BDF8";
    var surfAlpha = settings && settings.surfaceOpacity != null
      ? clamp(Number(settings.surfaceOpacity), 0.12, 1)
      : (glass ? 0.58 : 0.94);
    var bg = brutalist ? "#09090B" : (light ? "#F2F4F8" : "#0B0C10");
    var surf = brutalist
      ? rgba("#111114", surfAlpha)
      : (light ? rgba(b.surfaceLight || "#FFFFFF", surfAlpha) : rgba(b.surfaceColor, glass ? Math.min(surfAlpha, 0.72) : surfAlpha));
    var surf2 = brutalist ? "#1E1E24" : (light ? "rgba(15,23,42,0.06)" : "rgba(255,255,255,0.07)");
    var text = brutalist ? "#FFFFFF" : (light ? "#15171E" : b.textColor);
    var dim = brutalist ? "rgba(255,255,255,0.68)" : (light ? "rgba(21,23,30,0.52)" : (b.mutedText || "rgba(244,245,248,0.54)"));
    var border = brutalist ? primary : (light ? "rgba(15,23,42,0.14)" : (glass ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.13)"));
    var font = '"' + (b.headingFont || b.fontFamily || "Plus Jakarta Sans") + '", system-ui, -apple-system, sans-serif';
    var mono = '"JetBrains Mono", ui-monospace, Menlo, monospace';
    var bw = Number(settings && settings.borderWidth != null ? settings.borderWidth : 1);
    var glow = Number(settings && settings.glowIntensity != null ? settings.glowIntensity : 0);
    var glassBlurPx = Number(settings && settings.glassBlurPx != null ? settings.glassBlurPx : (glass ? 16 : 0));
    return {
      bg: bg, surf: surf, surf2: surf2, text: text, dim: dim, border: border, primary: primary, secondary: secondary,
      font: font, mono: mono, light: light, glass: glass, brutalist: brutalist,
      surfAlpha: surfAlpha, glassBlurPx: clamp(glassBlurPx, 0, 36),
      borderWidth: brutalist ? Math.max(2, clamp(bw, 1, 4)) : clamp(bw, 0.5, 4),
      glow: brutalist ? 0 : clamp(glow, 0, 48),
      radius: brutalist ? 0 : (Number(settings && settings.borderRadius != null ? settings.borderRadius : b.borderRadius) || 12)
    };
  }

  function drawCheckerboard(c, w, h, light) {
    var sz = Math.max(6, Math.round(Math.min(w, h) / 14));
    var a = light ? "#E4E7EE" : "#15171D";
    var b = light ? "#F5F7FA" : "#1E212B";
    c.fillStyle = a;
    c.fillRect(0, 0, w, h);
    c.fillStyle = b;
    for (var y = 0; y < h; y += sz) {
      for (var x = ((Math.floor(y / sz) % 2) * sz); x < w; x += sz * 2) {
        c.fillRect(x, y, sz, sz);
      }
    }
  }

  function drawBackdrop(c, w, h, pal, checkerAlpha) {
    if (checkerAlpha) {
      drawCheckerboard(c, w, h, pal.light);
      return;
    }
    c.fillStyle = pal.bg;
    c.fillRect(0, 0, w, h);
    if (pal.brutalist) {
      c.strokeStyle = "rgba(255,255,255,0.05)";
      c.lineWidth = 1;
      for (var gx = 16; gx < w; gx += 20) { c.beginPath(); c.moveTo(gx, 0); c.lineTo(gx, h); c.stroke(); }
      for (var gy = 16; gy < h; gy += 20) { c.beginPath(); c.moveTo(0, gy); c.lineTo(w, gy); c.stroke(); }
      return;
    }
    var g = c.createRadialGradient(w * 0.5, h * 0.15, 2, w * 0.5, h * 0.5, w * 0.74);
    g.addColorStop(0, rgba(pal.primary, pal.light ? 0.10 : 0.16));
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }

  function drawCardSurface(c, x, y, w, h, r, pal, shadowSoft) {
    var rad = pal.brutalist ? 0 : r;
    c.save();
    if (pal.brutalist) {
      c.fillStyle = pal.primary;
      c.fillRect(x + 4, y + 4, w, h);
    } else if (pal.glow > 1) {
      c.shadowColor = rgba(pal.primary, 0.5);
      c.shadowBlur = pal.glow * 0.7;
    } else if (shadowSoft > 0) {
      c.shadowColor = pal.light ? "rgba(15,23,42,0.12)" : "rgba(0,0,0,0.48)";
      c.shadowBlur = shadowSoft * 0.7;
      c.shadowOffsetY = shadowSoft * 0.28;
    }
    rrect(c, x, y, w, h, rad);
    c.fillStyle = pal.surf;
    c.fill();
    c.restore();

    if (pal.glass && !pal.brutalist) {
      var sheen = c.createLinearGradient(x, y, x + w * 0.7, y + h);
      var boost = clamp(0.10 + (pal.glassBlurPx || 12) * 0.004, 0.1, 0.24);
      sheen.addColorStop(0, "rgba(255,255,255," + boost.toFixed(3) + ")");
      sheen.addColorStop(0.45, "rgba(255,255,255,0.03)");
      sheen.addColorStop(1, "rgba(255,255,255,0.06)");
      rrect(c, x, y, w, h, rad);
      c.fillStyle = sheen;
      c.fill();
      /* Subtle specular top edge highlight */
      c.save();
      c.strokeStyle = "rgba(255,255,255,0.28)";
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x + rad, y + 0.75);
      c.lineTo(x + w - rad, y + 0.75);
      c.stroke();
      c.restore();
    }

    rrect(c, x + 0.5, y + 0.5, Math.max(1, w - 1), Math.max(1, h - 1), rad);
    c.strokeStyle = pal.brutalist ? pal.border : (pal.glow > 8 ? rgba(pal.primary, 0.55) : pal.border);
    c.lineWidth = pal.borderWidth || 1;
    c.stroke();
  }

  function applyTilt(c, cx, cy, txDeg, tyDeg, scaleX, scaleY, rzDeg) {
    var rx = clamp(txDeg || 0, -45, 45) * Math.PI / 180;
    var ry = clamp(tyDeg || 0, -45, 45) * Math.PI / 180;
    c.translate(cx, cy);
    if (rzDeg) { c.rotate(clamp(rzDeg, -60, 60) * Math.PI / 180); }
    c.transform(
      Math.cos(ry) * (scaleX || 1),
      Math.sin(ry) * 0.16,
      -Math.sin(rx) * 0.16,
      Math.cos(rx) * (scaleY || 1),
      0, 0
    );
  }

  function phase(tSec, dur, loop, loopMode, holdTime) {
    dur = Math.max(0.25, dur || 0.8);
    var hold = Math.max(0.2, holdTime != null ? Number(holdTime) : 0.65);
    if (loopMode === "ping-pong") {
      var ppCycle = dur * 2 + hold;
      var localPP = tSec % ppCycle;
      if (localPP <= dur) { return clamp(localPP / dur, 0, 1); }
      if (localPP <= dur + hold * 0.5) { return 1; }
      return clamp(1 - (localPP - dur - hold * 0.5) / dur, 0, 1);
    }
    var cycle = dur + (loop ? hold : 0.85);
    return clamp((tSec % cycle) / dur, 0, 1);
  }

  function drawCursorIcon(c, x, y, s, pal, style) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    if (style === "ring") {
      c.beginPath(); c.arc(0, 0, 7, 0, Math.PI * 2);
      c.fillStyle = rgba(pal.primary, 0.25); c.fill();
      c.lineWidth = 1.8; c.strokeStyle = pal.primary; c.stroke();
    } else {
      c.shadowColor = "rgba(0,0,0,0.45)"; c.shadowBlur = 6; c.shadowOffsetY = 2;
      c.beginPath();
      c.moveTo(0, 0); c.lineTo(0, 15); c.lineTo(4.2, 11.4); c.lineTo(7.4, 17); c.lineTo(9.8, 15.6); c.lineTo(6.6, 10.2); c.lineTo(11.6, 9.6);
      c.closePath();
      c.fillStyle = pal.light ? "#15171E" : "#FFFFFF";
      c.fill();
      c.lineWidth = 1.2; c.strokeStyle = pal.light ? "#FFFFFF" : "#111216"; c.stroke();
    }
    c.restore();
  }

  function applyPostFX(c, w, h, settings, pal) {
    if (!settings) { return; }
    if (settings.dofEnabled) {
      var dg = c.createRadialGradient(w / 2, h / 2, w * 0.28, w / 2, h / 2, w * 0.74);
      dg.addColorStop(0, "rgba(0,0,0,0)");
      dg.addColorStop(1, "rgba(6,8,14,0.34)");
      c.fillStyle = dg; c.fillRect(0, 0, w, h);
    }
    if (settings.vignetteFX) {
      var vg = c.createRadialGradient(w / 2, h / 2, w * 0.24, w / 2, h / 2, w * 0.7);
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(1, "rgba(0,0,0,0.42)");
      c.fillStyle = vg; c.fillRect(0, 0, w, h);
    }
    if (settings.cursorTrack && pal) {
      var rx = w * 0.78, ry = h * 0.24, rr = 6;
      c.save();
      c.strokeStyle = rgba(pal.primary, 0.78);
      c.lineWidth = 1;
      c.beginPath(); c.arc(rx, ry, rr, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(rx - 10, ry); c.lineTo(rx - 3, ry); c.moveTo(rx + 3, ry); c.lineTo(rx + 10, ry);
      c.moveTo(rx, ry - 10); c.lineTo(rx, ry - 3); c.moveTo(rx, ry + 3); c.lineTo(rx, ry + 10); c.stroke();
      c.restore();
    }
    if (settings.grainFX) {
      c.fillStyle = "rgba(255,255,255,0.035)";
      for (var gi = 0; gi < 42; gi++) {
        var gx = ((gi * 97 + 17) % 100) / 100 * w;
        var gy = ((gi * 53 + 29) % 100) / 100 * h;
        c.fillRect(gx, gy, 1.5, 1.5);
      }
    }
  }

  /* ---------- Templates with contents ---------- */

  /* Compiling a template takes about a millisecond; the last few hundred are kept. */
  var compiled = {}, compiledKeys = [];
  function contentsFor(preset, settings, frame) {
    var key = preset.id + "|" + frame.width + "x" + frame.height + "|" + JSON.stringify([settings.controls, settings.brand, settings.duration, settings.speedPct, settings.csvData, settings.borderRadius, settings.borderWidth, settings.shadowSoftness, settings.glowIntensity, settings.glassBlur, settings.surfaceOpacity]);
    if (!compiled[key]) {
      compiled[key] = MF.saas.buildContents(preset, settings, frame);
      compiledKeys.push(key);
      if (compiledKeys.length > 420) { delete compiled[compiledKeys.shift()]; }
    }
    return compiled[key];
  }

  /* The two shots a transition cuts between, so its effect can be judged on its own. */
  function drawScene(c, w, h, settings, second, frame) {
    var b = contentsFor({ id: second ? "scene-b" : "scene-a", name: "Scene", defaultDuration: 1 }, { controls: {}, brand: settings.brand, duration: 1 }, frame);
    c.save();
    c.translate(w / 2, h / 2); c.scale(w / b.w, h / b.h);
    MF.saasPartsDraw.draw(c, b, 1, {});
    c.restore();
  }

  function renderContents(c, w, h, preset, settings, tSec, u, opts) {
    var comp = opts.comp, wide = w >= h;
    var frame = comp || (wide ? { width: 1920, height: Math.round(1920 * h / w) } : { width: 1080, height: Math.round(1080 * h / w) });
    var b = contentsFor(preset, settings, frame), t = u * b.dur, lt = Math.max(t, tSec), m = MF.saas.outerAt(preset, settings, u), s;

    if (b.full) { s = w / frame.width; }
    else if (comp) { s = MF.saas.fitScale(b.w, b.h, comp) * w / comp.width; }
    else { s = Math.min(w * 0.9 / b.w, h * 0.86 / b.h, w / 560); }

    if (b.mid != null && !comp) { drawScene(c, w, h, settings, t >= b.mid, frame); }

    c.save();
    c.translate(w / 2 + m.dx * s, h / 2 + m.dy * s);
    if (settings.autoFloat) { c.translate(0, Math.sin(tSec * 2.6) * h * 0.02); }
    applyTilt(c, 0, 0, m.rx, m.ry, m.sx, m.sy, m.rz);
    c.scale(s, s);
    if (m.blur > 0.4 && typeof c.filter === "string") { c.filter = "blur(" + (m.blur * s * 0.6).toFixed(1) + "px)"; }
    MF.saasPartsDraw.draw(c, b, t, { alpha: m.opacity, loopT: lt });
    c.restore();
  }

  /* ---------- One template ---------- */

  function renderPreset(c, w, h, preset, settings, tSec, opts) {
    opts = opts || {};
    settings = settings || {};
    var pal = paletteFor(settings);
    var ctrl = settings.controls || {};
    var dur = MF.saas.effectiveDuration(preset, settings);
    var u = opts.u != null ? clamp(opts.u, 0, 1) : phase(tSec, dur, settings.loop, settings.loopMode, settings.holdTime);
    var p = MF.saas.evaluateProgress(settings, u);
    var sh = settings.shadowSoftness != null ? settings.shadowSoftness * (w / 320) : 14;
    var rad = pal.brutalist ? 0 : clamp(pal.radius * (w / 340), 3, 22);
    var rz = Number(settings.rotateZ) || 0;
    var id = preset.renderVariant || preset.id;
    var cont = MF.saas.contentsOf(preset);

    if (!opts.transparentBg) {
      var showAlphaGrid = !!(opts.checkerAlpha || settings.transparentBg);
      drawBackdrop(c, w, h, pal, showAlphaGrid);
    }

    c.save();
    if (settings.blendMode && settings.blendMode !== "normal") {
      try { c.globalCompositeOperation = settings.blendMode; } catch (ebm) {}
    }
    if (cont) {
      renderContents(c, w, h, preset, settings, tSec, u, opts);
      c.restore();
      if (!opts.skipPostFX) { applyPostFX(c, w, h, settings, pal); }
      return;
    }
    if (settings.autoFloat) {
      c.translate(0, Math.sin(tSec * 2.6) * (h * 0.028));
    }
    if (rz) {
      c.translate(w / 2, h / 2);
      c.rotate(clamp(rz, -45, 45) * Math.PI / 180 * lerp(1, 0, p));
      c.translate(-w / 2, -h / 2);
    }

    if (id && id.indexOf("mm-") === 0) {
      renderMixedMedia(c, w, h, id, u, p, tSec, ctrl, pal, opts);

    } else {
      var fw3 = w * 0.64, fh3 = h * 0.54;
      var scF = lerp(0.88, 1, p);
      c.globalAlpha = clamp(u * 2, 0, 1);
      c.translate(w / 2, h / 2 + lerp(16, 0, p)); c.scale(scF, scF);
      drawCardSurface(c, -fw3 / 2, -fh3 / 2, fw3, fh3, rad, pal, sh);
      c.fillStyle = pal.text; c.font = "600 " + Math.max(9, Math.round(w * 0.048)) + "px " + pal.font;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(String(preset.name || "SaaS Template").slice(0, 22), 0, 0);
    }

    c.restore();
    if (!opts.skipPostFX) { applyPostFX(c, w, h, settings, pal); }
  }

  /* ---------- Pixflow × WebWrapped Mixed-Media Renderer (60fps UI + 12fps Cutouts) ---------- */
  var MM_COL = {
    purple: "#7A2BFF", lime: "#C8FF1F", pink: "#FF3D9A", tangerine: "#FF7A1A",
    blue: "#1E2BFF", yellow: "#FFE01A", ink: "#0B0B0F", paper: "#F4F1EA"
  };

  function drawMmGrain(c, w, h, tSec, amount) {
    if (amount <= 0) { return; }
    var step = Math.floor(tSec * 24);
    var count = Math.min(180, Math.round((w * h) / 650));
    c.save();
    for (var i = 0; i < count; i++) {
      var s1 = Math.sin((i + 1) * 12.9898 + step * 78.233) * 43758.5453;
      var s2 = Math.sin((i + 1) * 93.9898 + step * 19.191) * 24634.6345;
      var gx = (s1 - Math.floor(s1)) * w;
      var gy = (s2 - Math.floor(s2)) * h;
      c.fillStyle = (i % 2 === 0) ? "rgba(255,255,255," + (amount * 0.14).toFixed(3) + ")" : "rgba(0,0,0," + (amount * 0.18).toFixed(3) + ")";
      c.fillRect(gx, gy, 1.3, 1.3);
    }
    c.restore();
  }

  function drawMmStarburst(c, cx, cy, rOut, rIn, pts, fill, rot) {
    c.save();
    c.translate(cx, cy);
    c.rotate(rot);
    c.beginPath();
    for (var i = 0; i < pts * 2; i++) {
      var r = i % 2 === 0 ? rOut : rIn;
      var a = (i / (pts * 2)) * Math.PI * 2;
      if (i === 0) { c.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      else { c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    }
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    c.strokeStyle = MM_COL.ink;
    c.lineWidth = 1.4;
    c.stroke();
    c.restore();
  }

  function drawMmRgbText(c, text, x, y, fontStr, fill, splitPx) {
    c.font = fontStr;
    c.textAlign = "center";
    c.textBaseline = "middle";
    if (splitPx > 0.25) {
      c.save();
      c.globalCompositeOperation = "screen";
      c.fillStyle = "rgba(255, 50, 110, 0.72)";
      c.fillText(text, x - splitPx, y);
      c.fillStyle = "rgba(40, 230, 255, 0.72)";
      c.fillText(text, x + splitPx, y);
      c.restore();
    }
    c.fillStyle = fill;
    c.fillText(text, x, y);
  }

  function renderMixedMedia(c, w, h, id, u, p, tSec, ctrl, pal, opts) {
    opts = opts || {};
    var fDisplay = '"Archivo", "Plus Jakarta Sans", system-ui, sans-serif';
    var fMono = pal.mono || '"JetBrains Mono", monospace';
    var fps12 = Math.max(6, Number(ctrl.posterizeFps) || 12);
    var t12 = opts.disableDualFps ? tSec : (Math.floor(tSec * fps12) / fps12);
    var u12 = opts.disableDualFps ? u : (Math.floor(u * 18) / 18);
    var grainAmt = opts.grainAmount != null ? Number(opts.grainAmount) : 0.85;
    var rgbBoost = opts.rgbSplit != null ? Number(opts.rgbSplit) : 1.0;
    var headline = String(ctrl.headline || "");
    var subcopy = String(ctrl.subcopy || "");

    /* Helper: solid color block backdrop unless alpha-transparent */
    function fillBlock(hex) {
      if (!opts.transparentBg) {
        c.fillStyle = hex;
        c.fillRect(0, 0, w, h);
      }
    }

    if (id === "mm-01-fluted-hook") {
      fillBlock(MM_COL.ink);
      /* Minimalist floating audio card */
      var cw = w * 0.54, ch = h * 0.44, cx0 = w * 0.23, cy0 = h * 0.22 + lerp(16, 0, p);
      c.save();
      c.shadowColor = "rgba(0,0,0,0.55)"; c.shadowBlur = 18; c.shadowOffsetY = 8;
      rrect(c, cx0, cy0, cw, ch, 10); c.fillStyle = "#16161D"; c.fill();
      c.restore();
      rrect(c, cx0, cy0, cw, ch, 10); c.strokeStyle = "rgba(244,241,234,0.15)"; c.lineWidth = 1; c.stroke();
      /* Album square + waveform */
      rrect(c, cx0 + 10, cy0 + 10, ch - 20, ch - 20, 6);
      var ag = c.createLinearGradient(cx0 + 10, cy0 + 10, cx0 + ch - 10, cy0 + ch - 10);
      ag.addColorStop(0, MM_COL.purple); ag.addColorStop(1, MM_COL.pink);
      c.fillStyle = ag; c.fill();
      var wx0 = cx0 + ch, ww = cw - ch - 12;
      for (var wi = 0; wi < 14; wi++) {
        var bh = (0.25 + 0.65 * Math.abs(Math.sin(tSec * 5.2 + wi * 0.65))) * (ch * 0.42);
        c.fillStyle = wi % 3 === 0 ? MM_COL.lime : MM_COL.paper;
        rrect(c, wx0 + wi * (ww / 14), cy0 + ch * 0.56 - bh / 2, Math.max(2, ww / 14 - 2), bh, 1.5);
        c.fill();
      }
      /* Sliding vertical strip of ribbed fluted refraction glass */
      var stripW = w * 0.26;
      var stripX = lerp(-stripW * 0.4, w * 0.64, u);
      var ribs = clamp(Math.round(Number(ctrl.ribCount) || 14), 6, 24);
      c.save();
      c.beginPath(); c.rect(stripX, 0, stripW, h); c.clip();
      c.fillStyle = "rgba(244,241,234,0.06)"; c.fillRect(stripX, 0, stripW, h);
      var rw = stripW / ribs;
      for (var ri = 0; ri < ribs; ri++) {
        var rx = stripX + ri * rw;
        var rg = c.createLinearGradient(rx, 0, rx + rw, 0);
        rg.addColorStop(0, "rgba(255,255,255,0.22)");
        rg.addColorStop(0.45, "rgba(122,43,255,0.08)");
        rg.addColorStop(1, "rgba(0,0,0,0.34)");
        c.fillStyle = rg; c.fillRect(rx, 0, rw, h);
      }
      c.restore();
      /* Baseline mask reveal title */
      c.save();
      c.beginPath(); c.rect(0, h * 0.72, w, h * 0.22); c.clip();
      c.fillStyle = MM_COL.paper;
      c.font = "900 " + Math.max(12, Math.round(w * 0.085)) + "px " + fDisplay;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(headline || "MUSIC APP", w / 2, h * 0.81 + lerp(h * 0.16, 0, p));
      c.restore();

    } else if (id === "mm-02-fisheye-ransom") {
      fillBlock(MM_COL.lime);
      /* Film-burn flash on entry */
      if (u < 0.14) {
        c.fillStyle = "rgba(255, 122, 26, " + ((1 - u / 0.14) * 0.85).toFixed(2) + ")";
        c.fillRect(0, 0, w, h);
      }
      /* Fisheye bulged stack of chaotic browser tabs */
      var tabTitles = ["wikipedia.org/wiki/Existential", "flight deals 2am", "why does my knee click", "figma.com/file/final_v9", "reddit r/mechanicalkeyboards"];
      var bulge = 1 + 0.14 * Math.sin(p * Math.PI * 0.7);
      c.save();
      c.translate(w / 2, h / 2); c.scale(bulge, bulge); c.translate(-w / 2, -h / 2);
      for (var ti = 0; ti < tabTitles.length; ti++) {
        var ty = h * 0.14 + ti * (h * 0.145);
        var tx = w * 0.1 + ((ti % 2 === 0 ? -1 : 1) * w * 0.05 * (1 - p * 0.3));
        var tw = w * 0.78, th = h * 0.15;
        var curveRot = (ti - 2) * 0.038;
        c.save();
        c.translate(tx + tw / 2, ty + th / 2); c.rotate(curveRot);
        c.fillStyle = MM_COL.ink; rrect(c, -tw / 2 + 3, -th / 2 + 3, tw, th, 6); c.fill();
        c.fillStyle = MM_COL.paper; rrect(c, -tw / 2, -th / 2, tw, th, 6); c.fill();
        c.strokeStyle = MM_COL.ink; c.lineWidth = 1.4; c.stroke();
        c.fillStyle = MM_COL.ink; c.font = "600 " + Math.max(7, Math.round(w * 0.032)) + "px " + fMono;
        c.textAlign = "left"; c.textBaseline = "middle";
        c.fillText("×  " + tabTitles[ti], -tw / 2 + 8, 0);
        c.restore();
      }
      c.restore();
      /* Choppy 12fps ransom-letter magazine cutouts ("UP TO") */
      var word = (headline || "UP TO").toUpperCase();
      var chars = word.split("");
      var boxW = Math.min(w * 0.14, (w * 0.78) / Math.max(1, chars.length));
      var startX = (w - boxW * chars.length) / 2;
      var cutCols = [MM_COL.ink, MM_COL.purple, MM_COL.pink, MM_COL.paper, MM_COL.tangerine];
      var cutInk = [MM_COL.lime, MM_COL.paper, MM_COL.ink, MM_COL.ink, MM_COL.paper];
      var step12 = Math.floor(t12 * 12);
      for (var ci = 0; ci < chars.length; ci++) {
        if (chars[ci] === " ") { continue; }
        var jx = Math.sin(step12 * 7.3 + ci * 11) * 2.5;
        var jy = Math.cos(step12 * 5.1 + ci * 13) * 2.8;
        var rot = Math.sin(step12 * 3.7 + ci * 5) * 0.16 + (ci % 2 === 0 ? -0.08 : 0.09);
        var scR = u12 < 0.2 ? lerp(0.5, 1.08, u12 / 0.2) : 1;
        c.save();
        c.translate(startX + ci * boxW + boxW / 2 + jx, h * 0.52 + jy);
        c.rotate(rot); c.scale(scR, scR);
        c.fillStyle = MM_COL.ink; c.fillRect(-boxW * 0.44 + 3, -boxW * 0.5 + 3, boxW * 0.88, boxW);
        c.fillStyle = cutCols[ci % cutCols.length]; c.fillRect(-boxW * 0.44, -boxW * 0.5, boxW * 0.88, boxW);
        c.fillStyle = cutInk[ci % cutInk.length];
        c.font = "900 " + Math.max(12, Math.round(boxW * 0.68)) + "px " + fDisplay;
        c.textAlign = "center"; c.textBaseline = "middle";
        c.fillText(chars[ci], 0, 1);
        c.restore();
      }

    } else if (id === "mm-03-brush-reveal") {
      /* Raw 12fps brush stroke wipe clearing into Electric Purple */
      var wipe12 = clamp(u12 / 0.36, 0, 1);
      fillBlock(wipe12 > 0.4 ? MM_COL.purple : MM_COL.lime);
      if (wipe12 > 0 && wipe12 < 0.99) {
        c.save();
        c.fillStyle = MM_COL.purple;
        c.fillRect(0, 0, w * wipe12, h);
        c.strokeStyle = MM_COL.ink;
        c.lineCap = "round";
        for (var bs = 0; bs < 5; bs++) {
          var by = h * (0.14 + bs * 0.18);
          c.lineWidth = h * 0.17;
          c.beginPath();
          c.moveTo(-20, by + Math.sin(bs * 3) * 10);
          c.lineTo(w * clamp(wipe12 * 1.25 - bs * 0.05, 0, 1.15), by - Math.cos(bs * 2) * 8);
          c.stroke();
        }
        c.restore();
      }
      var titleU = clamp((u - 0.24) / 0.38, 0, 1);
      var tp = MF.saas.evaluateProgress({ easingProfile: "snappy-spring", overshoot: 3 }, titleU);
      var scB = lerp(1.38, 1.0, tp);
      var splitPx = (titleU < 0.7 ? (1 - titleU) * 4.5 : 0.6) * rgbBoost;
      c.save();
      c.translate(w / 2, h * 0.48); c.scale(scB, scB);
      drawMmRgbText(c, headline || "WEBWRAPPED", 0, 0, "900 " + Math.max(14, Math.round(w * 0.115)) + "px " + fDisplay, MM_COL.paper, splitPx);
      c.restore();
      /* Acid Lime underline accent */
      var ulW = w * 0.66 * clamp(tp, 0, 1);
      c.fillStyle = MM_COL.lime;
      c.fillRect((w - ulW) / 2, h * 0.62, ulW, Math.max(3, h * 0.025));
      c.fillStyle = MM_COL.paper;
      c.font = "700 " + Math.max(7, Math.round(w * 0.032)) + "px " + fMono;
      c.textAlign = "center";
      c.fillText(subcopy || "YOUR INTERNET HAS A PLOT", w / 2, h * 0.73);

    } else if (id === "mm-04-momentum-film") {
      fillBlock(MM_COL.ink);
      /* Horizontal 35mm Kodak/Fuji contact sheet whip-pan locking onto Slide 02 */
      var panE = clamp(u / 0.52, 0, 1);
      var panP = 1 - Math.pow(1 - panE, 4);
      var slideW = w * 0.74, gapW = w * 0.06;
      var offsetX = lerp((slideW + gapW) * 2.2, 0, panP);
      /* Sprocket rail top & bottom */
      c.fillStyle = "#181820";
      c.fillRect(0, 0, w, h * 0.14);
      c.fillRect(0, h * 0.86, w, h * 0.14);
      for (var sp = -2; sp < 14; sp++) {
        var sx = ((sp * (w / 10) - (offsetX % (w / 10))) + w) % (w + w / 10) - w / 10;
        rrect(c, sx, h * 0.035, w * 0.045, h * 0.07, 2); c.fillStyle = MM_COL.ink; c.fill();
        rrect(c, sx, h * 0.895, w * 0.045, h * 0.07, 2); c.fill();
      }
      /* 3 Contact sheet slides visible during whip-pan */
      var slideCols = [MM_COL.purple, MM_COL.ink, MM_COL.pink];
      for (var si = -1; si <= 1; si++) {
        var fx = (w - slideW) / 2 + si * (slideW + gapW) + offsetX;
        rrect(c, fx, h * 0.17, slideW, h * 0.66, 6);
        c.fillStyle = slideCols[si + 1]; c.fill();
        c.strokeStyle = si === 0 ? MM_COL.lime : "rgba(244,241,234,0.22)";
        c.lineWidth = si === 0 ? 2 : 1; c.stroke();
        if (si === 0) {
          var countU = clamp((u - 0.35) / 0.5, 0, 1);
          var countNum = Math.round(4812 * (1 - Math.pow(1 - countU, 3)));
          c.fillStyle = MM_COL.lime;
          c.font = "900 " + Math.max(14, Math.round(w * 0.105)) + "px " + fDisplay;
          c.textAlign = "center"; c.textBaseline = "middle";
          c.fillText(countNum.toLocaleString() + " VISITS", fx + slideW / 2, h * 0.48);
          c.fillStyle = MM_COL.yellow;
          c.font = "700 " + Math.max(7, Math.round(w * 0.03)) + "px " + fMono;
          c.fillText(subcopy || "KODAK 400TX · SLIDE 02 / 12", fx + slideW / 2, h * 0.68);
        }
      }

    } else if (id === "mm-05-crt-alter-ego") {
      fillBlock(MM_COL.pink);
      var glitchPhase = u < 0.32;
      var split5 = (glitchPhase ? 3.5 : 0.4) * rgbBoost;
      /* Curved CRT title snapping flat */
      drawMmRgbText(c, "THE MIDNIGHT", w / 2, h * 0.28, "900 " + Math.max(12, Math.round(w * 0.088)) + "px " + fDisplay, MM_COL.paper, split5);
      drawMmRgbText(c, "PHILOSOPHER", w / 2, h * 0.44, "900 " + Math.max(12, Math.round(w * 0.088)) + "px " + fDisplay, MM_COL.ink, split5 * 0.6);
      /* Hybrid percentage bars (65% / 35%) springing outward */
      var barU = clamp((u - 0.28) / 0.45, 0, 1);
      var bp = MF.saas.evaluateProgress({ easingProfile: "snappy-spring", overshoot: 3 }, barU);
      var barW = w * 0.78, barX = w * 0.11, barY = h * 0.63, barH = h * 0.15;
      var wLeft = barW * 0.65 * clamp(bp, 0.02, 1);
      var wRight = barW * 0.35 * clamp(bp, 0.02, 1);
      rrect(c, barX, barY, wLeft - 2, barH, 5); c.fillStyle = MM_COL.ink; c.fill();
      rrect(c, barX + wLeft + 2, barY, wRight - 2, barH, 5); c.fillStyle = MM_COL.yellow; c.fill();
      c.font = "800 " + Math.max(8, Math.round(w * 0.038)) + "px " + fMono;
      c.textAlign = "left"; c.textBaseline = "middle";
      if (wLeft > 24) { c.fillStyle = MM_COL.lime; c.fillText("65%", barX + 8, barY + barH / 2); }
      if (wRight > 24) { c.fillStyle = MM_COL.ink; c.fillText("35%", barX + wLeft + 8, barY + barH / 2); }
      /* CRT Phosphor scanlines overlay fading as typography snaps razor-sharp */
      var scanAlpha = glitchPhase ? 0.28 : 0.07;
      c.fillStyle = "rgba(11,11,15," + scanAlpha + ")";
      for (var sy = 0; sy < h; sy += 3) { c.fillRect(0, sy, w, 1); }

    } else if (id === "mm-06-award-tickets") {
      fillBlock(MM_COL.paper);
      var awards = [
        { title: "SLEEP IS OPTIONAL", color: MM_COL.purple, ink: MM_COL.paper, rot: -0.09, ox: -w * 0.22, oy: h * 0.04 },
        { title: "THE TAB COLLECTOR", color: MM_COL.lime,   ink: MM_COL.ink,   rot: 0.04,  ox: 0,         oy: -h * 0.04 },
        { title: "CERTIFIED OVERTHINKER", color: MM_COL.ink, ink: MM_COL.yellow, rot: 0.10, ox: w * 0.22, oy: h * 0.06 }
      ];
      for (var ai = 0; ai < awards.length; ai++) {
        var au = clamp((u - ai * 0.16) / 0.42, 0, 1);
        var ap = MF.saas.evaluateProgress({ easingProfile: "bouncy", overshoot: 3 }, au);
        if (au <= 0) { continue; }
        var aw = w * 0.36, ah = h * 0.44;
        c.save();
        c.translate(w / 2 + awards[ai].ox, h * 0.52 + awards[ai].oy + lerp(h * 0.5, 0, ap));
        c.rotate(awards[ai].rot);
        /* Crisp matte shadow */
        c.fillStyle = MM_COL.ink; rrect(c, -aw / 2 + 4, -ah / 2 + 4, aw, ah, 8); c.fill();
        /* Ticket body */
        c.fillStyle = awards[ai].color; rrect(c, -aw / 2, -ah / 2, aw, ah, 8); c.fill();
        c.strokeStyle = MM_COL.ink; c.lineWidth = 1.5; c.stroke();
        /* Perforated side notches */
        c.fillStyle = MM_COL.paper;
        c.beginPath(); c.arc(-aw / 2, 0, 5, 0, Math.PI * 2); c.arc(aw / 2, 0, 5, 0, Math.PI * 2); c.fill();
        c.setLineDash([3, 3]); c.strokeStyle = rgba(awards[ai].ink, 0.45);
        c.beginPath(); c.moveTo(-aw / 2 + 7, 0); c.lineTo(aw / 2 - 7, 0); c.stroke(); c.setLineDash([]);
        c.fillStyle = awards[ai].ink;
        c.font = "900 " + Math.max(7, Math.round(w * 0.032)) + "px " + fDisplay;
        c.textAlign = "center"; c.textBaseline = "middle";
        c.fillText(awards[ai].title.slice(0, 16), 0, -ah * 0.22);
        c.font = "700 " + Math.max(6, Math.round(w * 0.025)) + "px " + fMono;
        c.fillText("AWARD #0" + (ai + 1), 0, ah * 0.26);
        c.restore();
      }
      /* 12fps bouncing starburst sticker */
      if (u12 > 0.38) {
        var stStep = Math.floor(t12 * 12);
        var stScale = 0.92 + (stStep % 2) * 0.14;
        drawMmStarburst(c, w * 0.78, h * 0.24, w * 0.095 * stScale, w * 0.052 * stScale, 10, MM_COL.tangerine, stStep * 0.22);
        c.fillStyle = MM_COL.ink; c.font = "900 " + Math.max(7, Math.round(w * 0.028)) + "px " + fDisplay;
        c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("WOW", w * 0.78, h * 0.24);
      }

    } else if (id === "mm-07-roast-shatter") {
      var modeIdx = u < 0.3 ? 0 : (u < 0.6 ? 1 : 2);
      var bgs7 = [MM_COL.paper, MM_COL.yellow, MM_COL.tangerine];
      fillBlock(bgs7[modeIdx]);
      /* Macro segmented pill */
      var pw7 = w * 0.78, ph7 = h * 0.26, px7 = (w - pw7) / 2, py7 = (h - ph7) / 2;
      c.fillStyle = MM_COL.ink; rrect(c, px7 + 4, py7 + 4, pw7, ph7, ph7 / 2); c.fill();
      c.fillStyle = "#16161E"; rrect(c, px7, py7, pw7, ph7, ph7 / 2); c.fill();
      var segW7 = (pw7 - 8) / 3;
      var activeX = px7 + 4 + modeIdx * segW7;
      c.fillStyle = modeIdx === 2 ? MM_COL.lime : (modeIdx === 1 ? MM_COL.yellow : MM_COL.paper);
      rrect(c, activeX, py7 + 4, segW7, ph7 - 8, (ph7 - 8) / 2); c.fill();
      var labels7 = ["GENTLE", "SARCASTIC", "SAVAGE"];
      c.font = "900 " + Math.max(8, Math.round(w * 0.036)) + "px " + fDisplay;
      c.textAlign = "center"; c.textBaseline = "middle";
      for (var li = 0; li < 3; li++) {
        c.fillStyle = li === modeIdx ? MM_COL.ink : MM_COL.paper;
        c.fillText(labels7[li], px7 + 4 + (li + 0.5) * segW7, py7 + ph7 / 2);
      }
      /* Polygonal shattered glass fracture on SAVAGE */
      if (modeIdx === 2) {
        var shU = clamp((u - 0.6) / 0.25, 0, 1);
        c.save();
        c.strokeStyle = "rgba(255,255,255,0.85)"; c.lineWidth = 1.6;
        var rays = 10;
        for (var rj = 0; rj < rays; rj++) {
          var ang = (rj / rays) * Math.PI * 2 + 0.2;
          var len = Math.max(w, h) * 0.65 * shU;
          c.beginPath(); c.moveTo(w * 0.72, h * 0.5);
          c.lineTo(w * 0.72 + Math.cos(ang) * len * 0.45, h * 0.5 + Math.sin(ang) * len * 0.45);
          c.lineTo(w * 0.72 + Math.cos(ang + 0.08) * len, h * 0.5 + Math.sin(ang + 0.08) * len);
          c.stroke();
        }
        c.restore();
      }

    } else if (id === "mm-08-punchline-crt") {
      fillBlock(MM_COL.tangerine);
      var slamU = clamp(u / 0.28, 0, 1);
      var shake = slamU >= 0.8 && u < 0.52 ? Math.sin(u * 95) * (1 - (u - 0.22) / 0.3) * 4 : 0;
      var sc8 = lerp(1.45, 1, Math.min(1, slamU * 1.15));
      c.save();
      c.translate(w / 2 + shake, h * 0.52 - shake * 0.5);
      c.rotate(-0.045); c.scale(sc8, sc8);
      var cw8 = w * 0.80, ch8 = h * 0.46;
      c.fillStyle = "rgba(0,0,0,0.35)"; rrect(c, -cw8 / 2 + 5, -ch8 / 2 + 6, cw8, ch8, 8); c.fill();
      c.fillStyle = MM_COL.ink; rrect(c, -cw8 / 2, -ch8 / 2, cw8, ch8, 8); c.fill();
      drawMmRgbText(c, "SLEEP HAS FILED A", 0, -ch8 * 0.16, "900 " + Math.max(10, Math.round(w * 0.056)) + "px " + fDisplay, MM_COL.paper, (u < 0.45 ? 2.2 : 0.4) * rgbBoost);
      drawMmRgbText(c, "MISSING PERSON REPORT.", 0, ch8 * 0.18, "900 " + Math.max(9, Math.round(w * 0.048)) + "px " + fDisplay, MM_COL.lime, (u < 0.45 ? 1.8 : 0.3) * rgbBoost);
      c.restore();
      /* Blinking CRT camcorder corner stamp */
      var blink = Math.floor(tSec * 4) % 2 === 0;
      c.fillStyle = MM_COL.ink; rrect(c, w * 0.52, h * 0.08, w * 0.42, h * 0.13, 4); c.fill();
      c.fillStyle = blink ? MM_COL.lime : MM_COL.yellow;
      c.font = "700 " + Math.max(7, Math.round(w * 0.032)) + "px " + fMono;
      c.textAlign = "right"; c.textBaseline = "middle";
      c.fillText((blink ? "● " : "  ") + (subcopy || "31% · 00:00–05:00"), w * 0.91, h * 0.145);

    } else if (id === "mm-09-proof-hud") {
      fillBlock(MM_COL.blue);
      /* Split screen HUD divider */
      c.strokeStyle = "rgba(244,241,234,0.28)"; c.lineWidth = 1;
      c.beginPath(); c.moveTo(w * 0.5, h * 0.1); c.lineTo(w * 0.5, h * 0.9); c.stroke();
      /* Left: glowing 24-hour radial activity clock graph */
      var rcx = w * 0.26, rcy = h * 0.5, rr = Math.min(w * 0.19, h * 0.32);
      c.strokeStyle = "rgba(244,241,234,0.22)"; c.lineWidth = 1;
      c.beginPath(); c.arc(rcx, rcy, rr, 0, Math.PI * 2); c.stroke();
      for (var hr = 0; hr < 24; hr++) {
        var ang9 = (hr / 24) * Math.PI * 2 - Math.PI / 2;
        var amp9 = (hr >= 0 && hr <= 4) ? 0.95 : (0.25 + 0.35 * Math.abs(Math.sin(hr * 1.1)));
        var len9 = rr * 0.45 * amp9 * clamp(p, 0.05, 1);
        c.strokeStyle = (hr >= 0 && hr <= 4) ? MM_COL.lime : "rgba(244,241,234,0.55)";
        c.lineWidth = (hr >= 0 && hr <= 4) ? 2.5 : 1.3;
        c.beginPath();
        c.moveTo(rcx + Math.cos(ang9) * (rr * 0.52), rcy + Math.sin(ang9) * (rr * 0.52));
        c.lineTo(rcx + Math.cos(ang9) * (rr * 0.52 + len9), rcy + Math.sin(ang9) * (rr * 0.52 + len9));
        c.stroke();
      }
      c.fillStyle = MM_COL.paper; c.font = "700 " + Math.max(7, Math.round(w * 0.032)) + "px " + fMono;
      c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("24H", rcx, rcy);
      /* Right: HUD crosshairs & Lime REAL NUMBERS ONLY badge */
      var rx9 = w * 0.75, ry9 = h * 0.5;
      c.strokeStyle = "rgba(200,255,31,0.5)"; c.lineWidth = 1;
      c.beginPath(); c.moveTo(rx9 - 16, ry9 - 26); c.lineTo(rx9 + 16, ry9 - 26); c.moveTo(rx9, ry9 - 38); c.lineTo(rx9, ry9 - 14); c.stroke();
      var bw9 = w * 0.40, bh9 = h * 0.18;
      rrect(c, rx9 - bw9 / 2, ry9 - bh9 / 2, bw9, bh9, bh9 / 2);
      c.fillStyle = MM_COL.lime; c.fill();
      c.fillStyle = MM_COL.ink; c.font = "900 " + Math.max(7, Math.round(w * 0.03)) + "px " + fDisplay;
      c.fillText(headline || "REAL NUMBERS ONLY", rx9, ry9);

    } else if (id === "mm-10-privacy-slicer") {
      fillBlock(MM_COL.yellow);
      /* URL bar sliced cleanly down to google.com */
      var sliceP = clamp(u / 0.38, 0, 1);
      var ux10 = w * 0.1, uy10 = h * 0.16, uw10 = w * 0.8, uh10 = h * 0.18;
      var keepW = lerp(uw10, uw10 * 0.36, sliceP);
      rrect(c, ux10, uy10, keepW, uh10, 6); c.fillStyle = MM_COL.ink; c.fill();
      c.fillStyle = MM_COL.paper; c.font = "700 " + Math.max(8, Math.round(w * 0.036)) + "px " + fMono;
      c.textAlign = "left"; c.textBaseline = "middle";
      c.fillText(sliceP > 0.65 ? (headline || "google.com") : "google.com/search?q=why+am+i+awake", ux10 + 10, uy10 + uh10 / 2);
      /* Slicer blade line */
      c.strokeStyle = MM_COL.pink; c.lineWidth = 2;
      c.beginPath(); c.moveTo(ux10 + keepW + 2, uy10 - 6); c.lineTo(ux10 + keepW + 2, uy10 + uh10 + 6); c.stroke();
      /* 12fps Privacy Stamps */
      var stamps = ["0 SERVERS", "NO FULL URLS", "NO SEARCH TERMS"];
      for (var sti = 0; sti < stamps.length; sti++) {
        if (u12 < 0.25 + sti * 0.12) { continue; }
        var sx10 = w * (0.19 + sti * 0.31), sy10 = h * 0.50;
        c.save(); c.translate(sx10, sy10); c.rotate((sti - 1) * 0.06);
        rrect(c, -w * 0.14, -h * 0.08, w * 0.28, h * 0.16, 4);
        c.fillStyle = MM_COL.ink; c.fill();
        c.fillStyle = MM_COL.lime; c.font = "800 " + Math.max(6, Math.round(w * 0.025)) + "px " + fMono;
        c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(stamps[sti], 0, 0);
        c.restore();
      }
      /* HEALTH card sliding behind frosted glass block -> PRIVATE */
      var privP = clamp((u - 0.52) / 0.35, 0, 1);
      var hx10 = w * 0.16, hy10 = h * 0.68, hw10 = w * 0.68, hh10 = h * 0.20;
      rrect(c, hx10, hy10, hw10, hh10, 6);
      c.fillStyle = privP > 0.5 ? "rgba(11,11,15,0.88)" : MM_COL.paper; c.fill();
      c.strokeStyle = MM_COL.ink; c.lineWidth = 1.4; c.stroke();
      c.fillStyle = privP > 0.5 ? MM_COL.lime : MM_COL.ink;
      c.font = "900 " + Math.max(8, Math.round(w * 0.036)) + "px " + fDisplay;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(privP > 0.5 ? "PRIVATE · AUTO-HIDDEN" : "HEALTH SITES", hx10 + hw10 / 2, hy10 + hh10 / 2);

    } else if (id === "mm-11-share-cards") {
      fillBlock(MM_COL.purple);
      var cards11 = [
        { label: "9:16", color: MM_COL.pink,   ox: -w * 0.22, rot: -0.14 },
        { label: "4:5",  color: MM_COL.yellow, ox: w * 0.22,  rot: 0.14 },
        { label: "1:1",  color: MM_COL.ink,    ox: 0,         rot: 0 }
      ];
      for (var ci11 = 0; ci11 < cards11.length; ci11++) {
        var cw11 = w * 0.30, ch11 = h * 0.56;
        c.save();
        c.translate(w / 2 + cards11[ci11].ox * p, h * 0.44);
        c.rotate(cards11[ci11].rot * p);
        c.fillStyle = "rgba(0,0,0,0.4)"; rrect(c, -cw11 / 2 + 4, -ch11 / 2 + 5, cw11, ch11, 8); c.fill();
        c.fillStyle = cards11[ci11].color; rrect(c, -cw11 / 2, -ch11 / 2, cw11, ch11, 8); c.fill();
        c.fillStyle = ci11 === 1 ? MM_COL.ink : MM_COL.paper;
        c.font = "800 " + Math.max(7, Math.round(w * 0.032)) + "px " + fMono;
        c.textAlign = "center"; c.textBaseline = "middle";
        c.fillText(cards11[ci11].label, 0, -ch11 * 0.22);
        if (ci11 === 2) {
          c.fillStyle = u > 0.48 ? MM_COL.lime : "rgba(244,241,234,0.22)";
          rrect(c, -cw11 * 0.4, 2, cw11 * 0.8, 16, 4); c.fill();
          c.fillStyle = u > 0.48 ? MM_COL.ink : MM_COL.paper;
          c.font = "700 " + Math.max(6, Math.round(w * 0.022)) + "px " + fMono;
          c.fillText(u > 0.48 ? "Design & Creativity" : "████████.com", 0, 10);
        }
        c.restore();
      }
      /* Tactile SITE NAMES: OFF toggle bar */
      rrect(c, w * 0.22, h * 0.77, w * 0.56, h * 0.14, 14); c.fillStyle = MM_COL.ink; c.fill();
      c.fillStyle = MM_COL.lime; c.font = "800 " + Math.max(7, Math.round(w * 0.03)) + "px " + fMono;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(u > 0.48 ? "SITE NAMES: OFF" : "SITE NAMES: ON", w / 2, h * 0.84);

    } else if (id === "mm-12-cta-split") {
      /* Diagonal animated divider splitting Ink & Paper */
      var splitSlide = lerp(0.18, 0, p);
      if (!opts.transparentBg) {
        c.fillStyle = MM_COL.ink; c.fillRect(0, 0, w, h);
        c.fillStyle = MM_COL.paper;
        c.beginPath();
        c.moveTo(w * (0.58 + splitSlide), 0); c.lineTo(w, 0); c.lineTo(w, h); c.lineTo(w * (0.42 + splitSlide), h);
        c.closePath(); c.fill();
      }
      /* Left: Chrome ALLOW button depress + ripple */
      var clickP = clamp((u - 0.32) / 0.25, 0, 1);
      var bScale = clickP > 0 && clickP < 0.5 ? 0.91 : 1;
      c.save(); c.translate(w * 0.26, h * 0.5); c.scale(bScale, bScale);
      rrect(c, -w * 0.16, -h * 0.11, w * 0.32, h * 0.22, 8); c.fillStyle = MM_COL.lime; c.fill();
      c.fillStyle = MM_COL.ink; c.font = "900 " + Math.max(9, Math.round(w * 0.045)) + "px " + fDisplay;
      c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(headline || "ALLOW", 0, 0);
      if (clickP > 0.2) {
        c.strokeStyle = rgba(MM_COL.lime, 1 - clickP); c.lineWidth = 2;
        c.beginPath(); c.arc(0, 0, clickP * w * 0.18, 0, Math.PI * 2); c.stroke();
      }
      c.restore();
      /* Right: .zip ticket dropping into dashed drop zone */
      var dzX = w * 0.58, dzY = h * 0.28, dzW = w * 0.32, dzH = h * 0.44;
      c.save(); c.setLineDash([4, 4]); c.strokeStyle = MM_COL.ink; c.lineWidth = 1.6;
      rrect(c, dzX, dzY, dzW, dzH, 8); c.stroke(); c.setLineDash([]);
      var dropY = lerp(dzY - h * 0.3, dzY + dzH * 0.32, p);
      rrect(c, dzX + dzW * 0.16, dropY, dzW * 0.68, dzH * 0.38, 6);
      c.fillStyle = MM_COL.purple; c.fill();
      c.fillStyle = MM_COL.paper; c.font = "800 " + Math.max(7, Math.round(w * 0.032)) + "px " + fMono;
      c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("history.zip", dzX + dzW / 2, dropY + dzH * 0.19);
      c.restore();

    } else {
      /* mm-13-end-card: Ink film end-card with baseline mask & Acid Lime sweep */
      fillBlock(MM_COL.ink);
      c.save();
      c.beginPath(); c.rect(0, h * 0.22, w, h * 0.28); c.clip();
      drawMmRgbText(c, headline || "WEBWRAPPED", w / 2, h * 0.37 + lerp(h * 0.24, 0, p), "900 " + Math.max(14, Math.round(w * 0.11)) + "px " + fDisplay, MM_COL.paper, (1 - p) * 2 * rgbBoost);
      c.restore();
      var ul13 = w * 0.62 * clamp((u - 0.15) / 0.45, 0, 1);
      c.fillStyle = MM_COL.lime; c.fillRect((w - ul13) / 2, h * 0.51, ul13, Math.max(3, h * 0.022));
      c.fillStyle = rgba(MM_COL.paper, clamp((u - 0.25) / 0.35, 0, 1));
      c.font = "500 " + Math.max(8, Math.round(w * 0.038)) + "px " + pal.font;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(subcopy || "Your internet has a plot.", w / 2, h * 0.63);
      var ctaA = clamp((u - 0.45) / 0.3, 0, 1);
      if (ctaA > 0) {
        c.save(); c.globalAlpha = ctaA;
        rrect(c, w * 0.31, h * 0.73, w * 0.38, h * 0.15, 14);
        c.fillStyle = MM_COL.lime; c.fill();
        c.fillStyle = MM_COL.ink; c.font = "900 " + Math.max(8, Math.round(w * 0.033)) + "px " + fDisplay;
        c.fillText("GO READ IT →", w / 2, h * 0.805);
        c.restore();
      }
    }

    drawMmGrain(c, w, h, tSec, grainAmt);
  }

  /* Renders a live multi-layer composition stage with aspect ratio framing (16:9, 9:16, 1:1) and optional alpha checkerboard. */
  function renderStage(canvas, compState, timeSec, allPresets, activeBrand, compSpec, stageOpts) {
    stageOpts = stageOpts || {};
    var f = MF.ui.fitCanvas(canvas, Math.max(176, Math.round((canvas.clientWidth || 320) * 9 / 16)));
    var c = f.ctx, W = f.w, H = f.h;
    var basePal = paletteFor({ brand: activeBrand || MF.saas.defaultBrandTheme() });
    var showAlpha = !!stageOpts.transparentBg;

    /* Outer letterbox canvas */
    c.fillStyle = "#08090C";
    c.fillRect(0, 0, W, H);

    var targetW = (compSpec && compSpec.width) || 1920;
    var targetH = (compSpec && compSpec.height) || 1080;
    var targetAspect = targetW / targetH;
    var frameW = W, frameH = H;
    if (W / H > targetAspect) { frameH = H - 8; frameW = Math.round(frameH * targetAspect); }
    else { frameW = W - 8; frameH = Math.round(frameW / targetAspect); }
    var fx0 = Math.round((W - frameW) / 2);
    var fy0 = Math.round((H - frameH) / 2);

    c.save();
    c.beginPath(); c.rect(fx0, fy0, frameW, frameH); c.clip();
    c.translate(fx0, fy0);

    drawBackdrop(c, frameW, frameH, basePal, showAlpha);
    c.strokeStyle = "rgba(255,255,255,0.08)"; c.lineWidth = 1;
    c.strokeRect(6.5, 6.5, frameW - 13, frameH - 13);

    var layers = (compState && compState.saasLayers) ? compState.saasLayers : [];
    var visibleLayers = layers.filter(function (L) { return L.visible !== false; });
    if (!visibleLayers.length) {
      var cw = frameW * 0.58, ch = frameH * 0.48;
      var emptyPal = showAlpha ? Object.assign({}, basePal, { glass: true, surf: rgba(basePal.light ? "#FFFFFF" : "#141620", 0.52) }) : basePal;
      drawCardSurface(c, (frameW - cw) / 2, (frameH - ch) / 2, cw, ch, 12, emptyPal, 16);
      c.fillStyle = basePal.dim; c.font = "500 10.5px " + basePal.font;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText((showAlpha ? "Alpha Transparent · " : "") + "Drop any of " + (allPresets ? allPresets.length : MF.saas.PRESETS.length) + " templates", frameW / 2, frameH / 2);
    } else {
      for (var i = 0; i < visibleLayers.length; i++) {
        var L = visibleLayers[i];
        var preset = MF.saas.getPreset(L.presetId, allPresets);
        if (!preset) { continue; }
        var localT = timeSec - (Number(L.startTime) || 0);
        if (localT < 0) { continue; }
        var dur = MF.saas.effectiveDuration(preset, L.settings || {});
        var u = phase(localT, dur, L.settings && L.settings.loop, L.settings && L.settings.loopMode, L.settings && L.settings.holdTime);
        if (!L.settings || (!L.settings.loop && L.settings.loopMode !== "ping-pong")) {
          u = clamp(localT / dur, 0, 1);
        }
        renderPreset(c, frameW, frameH, preset, L.settings, localT, { u: clamp(u, 0, 1), transparentBg: showAlpha || i > 0, comp: { width: targetW, height: targetH } });
      }
    }
    c.restore();

    /* Crisp composition frame border */
    c.strokeStyle = showAlpha ? "rgba(56,189,248,0.4)" : "rgba(255,255,255,0.14)";
    c.lineWidth = 1;
    c.strokeRect(fx0 + 0.5, fy0 + 0.5, frameW - 1, frameH - 1);
  }

  /* Synthesized 8-voice SaaS UI Sound SFX engine via Web Audio API (zero external files). */
  var audioCtx = null;
  function playSfx(kind, opts) {
    opts = opts || {};
    var vol = clamp(Number(opts.volume != null ? opts.volume : 0.8) / (opts.volume > 1 ? 100 : 1), 0.05, 1);
    var pitch = Number(opts.pitchHz) || 0;
    try {
      var Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) { return; }
      if (!audioCtx) { audioCtx = new Ctor(); }
      if (audioCtx.state === "suspended") { audioCtx.resume(); }
      var now = audioCtx.currentTime;
      var master = audioCtx.createGain();
      master.gain.setValueAtTime(vol * 0.22, now);
      master.connect(audioCtx.destination);

      if (kind === "whoosh") {
        var bufLen = Math.round(audioCtx.sampleRate * 0.34);
        var noiseBuf = audioCtx.createBuffer(1, bufLen, audioCtx.sampleRate);
        var ch = noiseBuf.getChannelData(0);
        for (var ni = 0; ni < bufLen; ni++) { ch[ni] = (Math.random() * 2 - 1) * Math.sin((ni / bufLen) * Math.PI); }
        var src = audioCtx.createBufferSource(); src.buffer = noiseBuf;
        var flt = audioCtx.createBiquadFilter(); flt.type = "bandpass"; flt.Q.setValueAtTime(2.6, now);
        var f0 = pitch || 280;
        flt.frequency.setValueAtTime(f0, now);
        flt.frequency.exponentialRampToValueAtTime(f0 * 4.2, now + 0.16);
        flt.frequency.exponentialRampToValueAtTime(f0 * 1.4, now + 0.33);
        var gW = audioCtx.createGain();
        gW.gain.setValueAtTime(0.01, now); gW.gain.linearRampToValueAtTime(0.8, now + 0.12); gW.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        src.connect(flt); flt.connect(gW); gW.connect(master);
        src.start(now); src.stop(now + 0.35);
      } else if (kind === "sparkle") {
        var rootF = pitch || 660;
        [1, 1.25, 1.5, 2].forEach(function (mul, idx) {
          var o = audioCtx.createOscillator(), g = audioCtx.createGain();
          o.type = "sine"; o.frequency.setValueAtTime(rootF * mul, now + idx * 0.055);
          g.gain.setValueAtTime(0.001, now + idx * 0.055);
          g.gain.linearRampToValueAtTime(0.32, now + idx * 0.055 + 0.015);
          g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.24);
          o.connect(g); g.connect(master);
          o.start(now + idx * 0.055); o.stop(now + idx * 0.055 + 0.26);
        });
      } else if (kind === "chord") {
        var cRoot = pitch || 330;
        [1, 1.25, 1.5, 1.875, 2.25].forEach(function (mul) {
          var o = audioCtx.createOscillator(), g = audioCtx.createGain();
          o.type = "triangle"; o.frequency.setValueAtTime(cRoot * mul, now);
          g.gain.setValueAtTime(0.001, now);
          g.gain.linearRampToValueAtTime(0.18, now + 0.06);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
          o.connect(g); g.connect(master);
          o.start(now); o.stop(now + 0.68);
        });
      } else if (kind === "subdrop") {
        var oS = audioCtx.createOscillator(), gS = audioCtx.createGain();
        oS.type = "sine";
        oS.frequency.setValueAtTime(pitch || 120, now);
        oS.frequency.exponentialRampToValueAtTime(34, now + 0.55);
        gS.gain.setValueAtTime(0.95, now);
        gS.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
        oS.connect(gS); gS.connect(master);
        oS.start(now); oS.stop(now + 0.65);
      } else if (kind === "glitch") {
        var gBase = pitch || 540;
        for (var gi = 0; gi < 6; gi++) {
          var oG = audioCtx.createOscillator(), gG = audioCtx.createGain();
          oG.type = "square";
          oG.frequency.setValueAtTime(gBase * (0.6 + ((gi * 37) % 10) * 0.18), now + gi * 0.032);
          gG.gain.setValueAtTime(0.22, now + gi * 0.032);
          gG.gain.exponentialRampToValueAtTime(0.001, now + gi * 0.032 + 0.028);
          oG.connect(gG); gG.connect(master);
          oG.start(now + gi * 0.032); oG.stop(now + gi * 0.032 + 0.03);
        }
      } else if (kind === "tick") {
        var tBase = pitch || 1050;
        [0, 0.055, 0.11, 0.165].forEach(function (off, idx) {
          var oT = audioCtx.createOscillator(), gT = audioCtx.createGain();
          oT.type = "sine";
          oT.frequency.setValueAtTime(tBase * (1 + idx * 0.08), now + off);
          oT.frequency.exponentialRampToValueAtTime(tBase * 0.5, now + off + 0.032);
          gT.gain.setValueAtTime(0.32, now + off);
          gT.gain.exponentialRampToValueAtTime(0.001, now + off + 0.036);
          oT.connect(gT); gT.connect(master);
          oT.start(now + off); oT.stop(now + off + 0.04);
        });
      } else if (kind === "pop") {
        var pBase = pitch || 380;
        var oP = audioCtx.createOscillator(), gP = audioCtx.createGain();
        oP.type = "sine";
        oP.frequency.setValueAtTime(pBase, now);
        oP.frequency.exponentialRampToValueAtTime(pBase * 1.9, now + 0.075);
        gP.gain.setValueAtTime(0.55, now);
        gP.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        oP.connect(gP); gP.connect(master);
        oP.start(now); oP.stop(now + 0.13);
      } else {
        var cBase = pitch || 860;
        var oC = audioCtx.createOscillator(), gC = audioCtx.createGain();
        oC.type = "sine";
        oC.frequency.setValueAtTime(cBase, now);
        oC.frequency.exponentialRampToValueAtTime(cBase * 0.42, now + 0.036);
        gC.gain.setValueAtTime(0.5, now);
        gC.gain.exponentialRampToValueAtTime(0.001, now + 0.042);
        oC.connect(gC); gC.connect(master);
        oC.start(now); oC.stop(now + 0.048);
      }
    } catch (e) { /* audio optional */ }
  }

  /* Procedural 16-bit PCM WAV synthesizer so users can export real .wav SFX assets for After Effects. */
  function buildSfxWavBlob(kind, opts) {
    opts = opts || {};
    var sr = 44100;
    var dur = kind === "chord" ? 0.72 : (kind === "subdrop" ? 0.65 : (kind === "sparkle" ? 0.48 : (kind === "whoosh" ? 0.38 : 0.24)));
    var len = Math.round(sr * dur);
    var samples = new Float32Array(len);
    var pitch = Number(opts.pitchHz) || 0;
    var vol = clamp(Number(opts.volume != null ? opts.volume : 0.85) / (opts.volume > 1 ? 100 : 1), 0.1, 1);

    for (var i = 0; i < len; i++) {
      var t = i / sr;
      var u = i / len;
      var s = 0;
      if (kind === "whoosh") {
        var envW = Math.sin(u * Math.PI);
        var noise = Math.sin(i * 12.9898) * 43758.5453;
        noise = (noise - Math.floor(noise)) * 2 - 1;
        var sweep = Math.sin(2 * Math.PI * ((pitch || 260) * (1 + u * 2.5)) * t);
        s = (noise * 0.45 + sweep * 0.35) * envW * envW;
      } else if (kind === "sparkle") {
        var rF = pitch || 660;
        var notes = [1, 1.25, 1.5, 2];
        for (var n = 0; n < notes.length; n++) {
          var nt = t - n * 0.055;
          if (nt >= 0) { s += Math.sin(2 * Math.PI * rF * notes[n] * nt) * Math.exp(-nt * 12) * 0.28; }
        }
      } else if (kind === "chord") {
        var cF = pitch || 330;
        var chNotes = [1, 1.25, 1.5, 1.875, 2.25];
        var envC = Math.min(1, t / 0.05) * Math.exp(-t * 4.2);
        for (var cn = 0; cn < chNotes.length; cn++) {
          s += Math.sin(2 * Math.PI * cF * chNotes[cn] * t) * 0.2 * envC;
        }
      } else if (kind === "subdrop") {
        var fSub = (pitch || 120) * Math.pow(0.28, u);
        s = Math.sin(2 * Math.PI * fSub * t) * Math.exp(-t * 4.5);
      } else if (kind === "glitch") {
        var stepIdx = Math.floor(t / 0.032);
        var fGl = (pitch || 540) * (0.6 + ((stepIdx * 37) % 10) * 0.18);
        s = (Math.sin(2 * Math.PI * fGl * t) >= 0 ? 0.4 : -0.4) * Math.exp(-(t % 0.032) * 55) * (1 - u);
      } else if (kind === "tick") {
        var tSlot = Math.floor(t / 0.055);
        var lt = t - tSlot * 0.055;
        if (tSlot < 4) { s = Math.sin(2 * Math.PI * ((pitch || 1050) * (1 + tSlot * 0.08)) * lt) * Math.exp(-lt * 85) * 0.65; }
      } else if (kind === "pop") {
        var fPop = (pitch || 380) * (1 + Math.min(1, t / 0.08) * 0.9);
        s = Math.sin(2 * Math.PI * fPop * t) * Math.exp(-t * 28) * 0.8;
      } else {
        var fClk = (pitch || 860) * Math.exp(-t * 22);
        s = Math.sin(2 * Math.PI * fClk * t) * Math.exp(-t * 75) * 0.85;
      }
      samples[i] = clamp(s * vol, -0.98, 0.98);
    }

    var buf = new ArrayBuffer(44 + len * 2);
    var dv = new DataView(buf);
    function writeStr(off, str) { for (var k = 0; k < str.length; k++) { dv.setUint8(off + k, str.charCodeAt(k)); } }
    writeStr(0, "RIFF");
    dv.setUint32(4, 36 + len * 2, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    dv.setUint32(16, 16, true);
    dv.setUint16(20, 1, true);
    dv.setUint16(22, 1, true);
    dv.setUint32(24, sr, true);
    dv.setUint32(28, sr * 2, true);
    dv.setUint16(32, 2, true);
    dv.setUint16(34, 16, true);
    writeStr(36, "data");
    dv.setUint32(40, len * 2, true);
    for (var j = 0; j < len; j++) {
      dv.setInt16(44 + j * 2, Math.round(samples[j] * 32767), true);
    }
    return new Blob([buf], { type: "audio/wav" });
  }

  MF.saasPreview = {
    renderPreset: renderPreset,
    renderMixedMedia: renderMixedMedia,
    renderStage: renderStage,
    playSfx: playSfx,
    buildSfxWavBlob: buildSfxWavBlob
  };
})(window.MF);
