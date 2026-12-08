/*
 * MotionForge SaaS Preview Engine: crisp, lightweight Canvas 2D renderer for
 * all 114+ SaaS Kit templates (hover cards, list thumbnails & multi-aspect stage).
 * Uses MF.saas.evaluateProgress (cubic-bezier, anticipation & spring physics),
 * 4-mode reactive brand tokens (Dark, Light, Glass, Brutalist), live CSV/JSON
 * data binding, and synthesized Web Audio UI SFX.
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

  /* ---------- Preset Renderer (all 114+ templates via renderVariant) ---------- */

  function renderPreset(c, w, h, preset, settings, tSec, opts) {
    opts = opts || {};
    var pal = paletteFor(settings);
    var ctrl = (settings && settings.controls) || {};
    var speedMul = clamp((Number(settings && settings.speedPct) || 100) / 100, 0.25, 2.5);
    var dur = ((settings && settings.duration) || preset.defaultDuration || 0.8) / speedMul;
    var u = opts.u != null ? clamp(opts.u, 0, 1) : phase(tSec, dur, settings && settings.loop, settings && settings.loopMode, settings && settings.holdTime);
    var p = MF.saas.evaluateProgress(settings || {}, u);
    var sh = (settings && settings.shadowSoftness != null) ? settings.shadowSoftness * (w / 320) : 14;
    var rad = pal.brutalist ? 0 : clamp(pal.radius * (w / 340), 3, 22);
    var rz = Number(settings && settings.rotateZ) || 0;
    var id = preset.renderVariant || preset.id;
    var mb = !!(settings && settings.motionBlur);
    var csvRows = (settings && settings.csvData && MF.saas && MF.saas.parseChartData) ? MF.saas.parseChartData(settings.csvData) : [];

    if (!opts.transparentBg) {
      var showAlphaGrid = !!(opts.checkerAlpha || (settings && settings.transparentBg));
      drawBackdrop(c, w, h, pal, showAlphaGrid);
    }

    c.save();
    if (settings && settings.blendMode && settings.blendMode !== "normal") {
      try { c.globalCompositeOperation = settings.blendMode; } catch (ebm) {}
    }
    if (settings && settings.autoFloat && id !== "ui-isometric-float") {
      c.translate(0, Math.sin(tSec * 2.6) * (h * 0.028));
    }
    if (rz && id !== "ui-browser-pop" && id !== "ui-isometric-float") {
      c.translate(w / 2, h / 2);
      c.rotate(clamp(rz, -45, 45) * Math.PI / 180 * lerp(1, 0, p));
      c.translate(-w / 2, -h / 2);
    }

    if (id === "ui-browser-pop") {
      var bw = w * 0.72, bh = h * 0.68;
      var sc = lerp(0.84, 1, p);
      var dy = lerp(h * 0.14, 0, p);
      var tx = lerp(ctrl.tiltX != null ? ctrl.tiltX : 12, 0, p);
      var ty = lerp(ctrl.tiltY != null ? ctrl.tiltY : -8, 0, p);
      c.globalAlpha = clamp(u * 2.2, 0, 1);
      applyTilt(c, w * 0.5, h * 0.5 + dy, tx, ty, sc, sc, lerp(rz, 0, p));
      drawCardSurface(c, -bw / 2, -bh / 2, bw, bh, rad, pal, sh);
      var barH = Math.max(12, bh * 0.19);
      c.strokeStyle = pal.border; c.lineWidth = 1;
      c.beginPath(); c.moveTo(-bw / 2, -bh / 2 + barH); c.lineTo(bw / 2, -bh / 2 + barH); c.stroke();
      var dotY = -bh / 2 + barH * 0.5, dotR = Math.max(1.8, w * 0.011);
      ["#FF5F56", "#FFBD2E", "#27C93F"].forEach(function (col, idx) {
        c.fillStyle = col; c.beginPath(); c.arc(-bw / 2 + 8 + idx * (dotR * 3.1), dotY, dotR, 0, Math.PI * 2); c.fill();
      });
      var urlW = bw * 0.48, urlH = barH * 0.56;
      rrect(c, -urlW / 2, dotY - urlH / 2, urlW, urlH, urlH * 0.5);
      c.fillStyle = pal.surf2; c.fill();
      c.fillStyle = pal.dim; c.font = "500 " + Math.max(6, Math.round(w * 0.032)) + "px " + pal.mono;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(String(ctrl.urlText || "app.linear.app").slice(0, 20), 0, dotY + 0.5);
      var px = -bw / 2 + bw * 0.07, py = -bh / 2 + barH + bh * 0.1;
      rrect(c, px, py, bw * 0.24, bh * 0.58, rad * 0.45); c.fillStyle = pal.surf2; c.fill();
      rrect(c, px + bw * 0.29, py, bw * 0.57, bh * 0.25, rad * 0.45); c.fillStyle = rgba(pal.primary, 0.24); c.fill();
      rrect(c, px + bw * 0.29, py + bh * 0.32, bw * 0.27, bh * 0.26, rad * 0.45); c.fillStyle = pal.surf2; c.fill();
      rrect(c, px + bw * 0.59, py + bh * 0.32, bw * 0.27, bh * 0.26, rad * 0.45); c.fillStyle = pal.surf2; c.fill();

    } else if (id === "ui-isometric-float") {
      var cw = w * 0.60, ch = h * 0.56;
      var bob = Math.sin(tSec * 2.8) * (Number(ctrl.floatAmp || 12) * (h / 260));
      var sc2 = lerp(0.88, 1, p);
      var tx2 = (ctrl.tiltX != null ? ctrl.tiltX : 18) * lerp(1.3, 0.85, p);
      var ty2 = (ctrl.tiltY != null ? ctrl.tiltY : -16) * lerp(1.3, 0.85, p);
      c.globalAlpha = clamp(u * 2.5, 0, 1);
      applyTilt(c, w * 0.5, h * 0.5 + bob + lerp(18, 0, p), tx2, ty2, sc2, sc2, rz);
      drawCardSurface(c, -cw / 2 + 5, -ch / 2 + 7, cw, ch, rad, pal, 0);
      drawCardSurface(c, -cw / 2, -ch / 2, cw, ch, rad, pal, sh);
      rrect(c, -cw / 2 + 10, -ch / 2 + 10, cw * 0.34, 5, 2.5); c.fillStyle = pal.primary; c.fill();
      rrect(c, -cw / 2 + 10, -ch / 2 + 20, cw * 0.62, 4, 2); c.fillStyle = pal.surf2; c.fill();
      rrect(c, -cw / 2 + 10, -ch / 2 + 28, cw * 0.45, 4, 2); c.fillStyle = pal.surf2; c.fill();
      rrect(c, -cw / 2 + 10, ch / 2 - 18, cw - 20, 8, 3); c.fillStyle = rgba(pal.primary, 0.24); c.fill();

    } else if (id === "ui-split-screen") {
      var splitPct = lerp(0.15, (Number(ctrl.splitPos) || 50) / 100, p);
      var sx = w * splitPct;
      var pad = w * 0.08, fw = w - pad * 2, fh = h * 0.72, fy = (h - fh) / 2;
      c.save();
      rrect(c, pad, fy, fw, fh, rad); c.clip();
      drawCardSurface(c, pad - lerp(26, 0, p), fy, fw, fh, rad, pal, 0);
      c.fillStyle = pal.surf2; c.fillRect(pad, fy, sx - pad, fh);
      c.fillStyle = rgba(pal.primary, 0.16); c.fillRect(sx, fy, pad + fw - sx, fh);
      c.fillStyle = pal.dim; c.font = "600 " + Math.max(7, Math.round(w * 0.04)) + "px " + pal.font;
      c.textAlign = "left"; c.fillText(String(ctrl.leftLabel || "Before"), pad + 8, fy + 15);
      c.textAlign = "right"; c.fillStyle = pal.text; c.fillText(String(ctrl.rightLabel || "After"), pad + fw - 8, fy + 15);
      for (var r = 0; r < 3; r++) {
        rrect(c, pad + 8, fy + 24 + r * 12, fw * 0.34, 6, 2.5); c.fillStyle = pal.border; c.fill();
        rrect(c, sx + 8, fy + 24 + r * 12, fw * 0.34, 6, 2.5); c.fillStyle = rgba(pal.primary, 0.42); c.fill();
      }
      if (ctrl.dividerGlow !== false) { c.shadowColor = pal.primary; c.shadowBlur = 10; }
      c.strokeStyle = pal.primary; c.lineWidth = 2;
      c.beginPath(); c.moveTo(sx, fy); c.lineTo(sx, fy + fh); c.stroke();
      c.shadowBlur = 0;
      c.fillStyle = pal.primary; c.beginPath(); c.arc(sx, fy + fh / 2, Math.max(3.5, w * 0.022), 0, Math.PI * 2); c.fill();
      c.restore();
      rrect(c, pad + 0.5, fy + 0.5, fw - 1, fh - 1, rad); c.strokeStyle = pal.border; c.stroke();

    } else if (id === "ui-mobile-desktop") {
      var pDesk = MF.saas.evaluateProgress(settings || {}, clamp(u * 1.15, 0, 1));
      var pMob = MF.saas.evaluateProgress(settings || {}, clamp((u - 0.18) / 0.82, 0, 1));
      var dw = w * 0.62, dh = h * 0.60, dx0 = w * 0.11, dy0 = h * 0.16 + lerp(22, 0, pDesk);
      c.globalAlpha = clamp(pDesk * 1.6, 0, 1);
      drawCardSurface(c, dx0, dy0, dw, dh, rad, pal, sh);
      rrect(c, dx0 + 8, dy0 + 10, dw * 0.38, 6, 2.5); c.fillStyle = pal.primary; c.fill();
      rrect(c, dx0 + 8, dy0 + 21, dw - 16, dh - 30, rad * 0.45); c.fillStyle = pal.surf2; c.fill();
      var mw = w * 0.25, mh = h * 0.64;
      var mx = w * 0.64 + (Number(ctrl.overlap || 16) * (w / 600));
      var my = h * 0.22 + lerp(28, 0, pMob);
      c.globalAlpha = clamp(pMob * 1.6, 0, 1);
      drawCardSurface(c, mx, my, mw, mh, rad * 1.05, pal, sh * 1.1);
      rrect(c, mx + mw * 0.32, my + 4, mw * 0.36, 2.5, 1.2); c.fillStyle = pal.border; c.fill();
      rrect(c, mx + 5, my + 12, mw - 10, mh * 0.35, rad * 0.4); c.fillStyle = rgba(pal.primary, 0.28); c.fill();
      rrect(c, mx + 5, my + 16 + mh * 0.35, mw - 10, mh * 0.3, rad * 0.4); c.fillStyle = pal.surf2; c.fill();

    } else if (id === "device-laptop") {
      var lw0 = w * 0.64, lh0 = h * 0.50;
      var lidTilt = lerp(38, 0, p);
      c.globalAlpha = clamp(u * 2.4, 0, 1);
      applyTilt(c, w * 0.5, h * 0.47, lidTilt, lerp(-10, 0, p), lerp(0.86, 1, p), lerp(0.65, 1, p));
      drawCardSurface(c, -lw0 / 2, -lh0 / 2, lw0, lh0, rad * 0.7, pal, sh);
      rrect(c, -lw0 / 2 + 6, -lh0 / 2 + 6, lw0 - 12, lh0 - 12, rad * 0.4);
      c.fillStyle = rgba(pal.primary, 0.16); c.fill();
      rrect(c, -lw0 * 0.32, -lh0 * 0.14, lw0 * 0.64, lh0 * 0.28, 4); c.fillStyle = pal.surf2; c.fill();
      c.restore(); c.save();
      /* Aluminum deck base */
      rrect(c, w * 0.12, h * 0.74, w * 0.76, Math.max(5, h * 0.065), 3);
      c.fillStyle = pal.light ? "#CBD5E1" : "#2D313D"; c.fill();
      rrect(c, w * 0.42, h * 0.74, w * 0.16, 2.5, 1); c.fillStyle = pal.primary; c.fill();

    } else if (id === "device-phone") {
      var pw0 = w * 0.30, ph0 = h * 0.78;
      var scP = lerp(0.82, 1, p);
      c.globalAlpha = clamp(u * 2.4, 0, 1);
      applyTilt(c, w * 0.5, h * 0.5 + lerp(16, 0, p), lerp(14, 0, p), lerp(-22, 6, p), scP, scP);
      drawCardSurface(c, -pw0 / 2, -ph0 / 2, pw0, ph0, rad * 1.1, pal, sh);
      /* Dynamic island */
      rrect(c, -pw0 * 0.2, -ph0 / 2 + 5, pw0 * 0.4, 4, 2); c.fillStyle = "#000000"; c.fill();
      /* App UI blocks */
      rrect(c, -pw0 / 2 + 6, -ph0 / 2 + 15, pw0 - 12, ph0 * 0.34, rad * 0.5); c.fillStyle = rgba(pal.primary, 0.32); c.fill();
      rrect(c, -pw0 / 2 + 6, -ph0 / 2 + 20 + ph0 * 0.34, pw0 - 12, ph0 * 0.18, rad * 0.4); c.fillStyle = pal.surf2; c.fill();
      rrect(c, -pw0 / 2 + 6, -ph0 / 2 + 24 + ph0 * 0.52, pw0 - 12, ph0 * 0.18, rad * 0.4); c.fillStyle = pal.surf2; c.fill();

    } else if (id === "ui-sidebar") {
      var sw0 = w * 0.80, sh0 = h * 0.72, sx0 = (w - sw0) / 2, sy0 = (h - sh0) / 2;
      drawCardSurface(c, sx0, sy0, sw0, sh0, rad, pal, sh * 0.7);
      var railW = lerp(sw0 * 0.14, sw0 * 0.34, p);
      c.save(); rrect(c, sx0 + 1, sy0 + 1, sw0 - 2, sh0 - 2, rad); c.clip();
      c.fillStyle = pal.surf2; c.fillRect(sx0, sy0, railW, sh0);
      c.strokeStyle = pal.border; c.beginPath(); c.moveTo(sx0 + railW, sy0); c.lineTo(sx0 + railW, sy0 + sh0); c.stroke();
      for (var si0 = 0; si0 < 4; si0++) {
        rrect(c, sx0 + 6, sy0 + 10 + si0 * 14, Math.max(6, railW - 12), 7, 3);
        c.fillStyle = si0 === 1 ? pal.primary : pal.border; c.fill();
      }
      rrect(c, sx0 + railW + 10, sy0 + 12, sw0 - railW - 20, sh0 * 0.34, rad * 0.45); c.fillStyle = rgba(pal.primary, 0.22); c.fill();
      rrect(c, sx0 + railW + 10, sy0 + 18 + sh0 * 0.34, sw0 - railW - 20, sh0 * 0.38, rad * 0.45); c.fillStyle = pal.surf2; c.fill();
      c.restore();

    } else if (id === "ui-theme-wipe") {
      var tw0 = w * 0.78, th0 = h * 0.70, tx0 = (w - tw0) / 2, ty0 = (h - th0) / 2;
      c.save(); rrect(c, tx0, ty0, tw0, th0, rad); c.clip();
      /* Dark half */
      c.fillStyle = "#121319"; c.fillRect(tx0, ty0, tw0, th0);
      rrect(c, tx0 + 10, ty0 + 14, tw0 * 0.5, 10, 4); c.fillStyle = rgba(pal.primary, 0.5); c.fill();
      rrect(c, tx0 + 10, ty0 + 30, tw0 - 20, th0 - 42, 6); c.fillStyle = "rgba(255,255,255,0.07)"; c.fill();
      /* Expanding diagonal/radial light theme wipe */
      var wipeR = lerp(0, Math.hypot(tw0, th0) * 1.05, p);
      c.beginPath(); c.arc(tx0 + tw0 * 0.85, ty0 + th0 * 0.2, wipeR, 0, Math.PI * 2); c.clip();
      c.fillStyle = "#F8FAFC"; c.fillRect(tx0, ty0, tw0, th0);
      rrect(c, tx0 + 10, ty0 + 14, tw0 * 0.5, 10, 4); c.fillStyle = pal.primary; c.fill();
      rrect(c, tx0 + 10, ty0 + 30, tw0 - 20, th0 - 42, 6); c.fillStyle = "#E2E8F0"; c.fill();
      c.restore();
      rrect(c, tx0 + 0.5, ty0 + 0.5, tw0 - 1, th0 - 1, rad); c.strokeStyle = pal.border; c.stroke();

    } else if (id === "ui-modal") {
      /* Dimmed background cards */
      drawCardSurface(c, w * 0.1, h * 0.14, w * 0.8, h * 0.72, rad, pal, 0);
      c.fillStyle = "rgba(0,0,0," + (0.55 * clamp(u * 2, 0, 1)).toFixed(2) + ")";
      c.fillRect(0, 0, w, h);
      var mw0 = w * 0.62, mh0 = h * 0.58;
      var scM = lerp(0.86, 1, p);
      c.translate(w / 2, h / 2 + lerp(14, 0, p)); c.scale(scM, scM);
      c.globalAlpha = clamp(u * 2.5, 0, 1);
      drawCardSurface(c, -mw0 / 2, -mh0 / 2, mw0, mh0, rad, pal, sh * 1.2);
      rrect(c, -mw0 / 2 + 12, -mh0 / 2 + 12, mw0 * 0.5, 7, 3); c.fillStyle = pal.text; c.fill();
      rrect(c, -mw0 / 2 + 12, -mh0 / 2 + 25, mw0 - 24, 5, 2.5); c.fillStyle = pal.surf2; c.fill();
      rrect(c, -mw0 / 2 + 12, mh0 / 2 - 22, mw0 - 24, 14, 4); c.fillStyle = pal.primary; c.fill();

    } else if (id === "ui-dock") {
      var dw0 = w * 0.76, dh0 = h * 0.28, dx1 = (w - dw0) / 2, dy1 = h * 0.60 + lerp(22, 0, p);
      drawCardSurface(c, dx1, dy1, dw0, dh0, rad, pal, sh);
      var nIcons = 5, activeWave = u * (nIcons - 1);
      for (var di = 0; di < nIcons; di++) {
        var distI = Math.abs(di - activeWave);
        var bump = Math.max(0, 1 - distI * 0.9);
        var isz = Math.min(dh0 * 0.62, dw0 / (nIcons + 2)) * (1 + bump * 0.45);
        var ix = dx1 + dw0 * ((di + 0.5) / nIcons);
        var iy = dy1 + dh0 * 0.5 - bump * 7;
        rrect(c, ix - isz / 2, iy - isz / 2, isz, isz, isz * 0.28);
        c.fillStyle = bump > 0.35 ? pal.primary : pal.surf2; c.fill();
      }

    } else if (id === "ui-card-stack") {
      for (var ci0 = 2; ci0 >= 0; ci0--) {
        var cp = MF.saas.evaluateProgress(settings || {}, clamp((u - (2 - ci0) * 0.12) / 0.7, 0, 1));
        var spreadX = lerp(0, (ci0 - 1) * w * 0.18, cp);
        var rotA = lerp(0, (ci0 - 1) * 9, cp);
        c.save();
        c.translate(w / 2 + spreadX, h * 0.54 + Math.abs(ci0 - 1) * 4);
        c.rotate(rotA * Math.PI / 180);
        drawCardSurface(c, -w * 0.22, -h * 0.28, w * 0.44, h * 0.56, rad * 0.85, pal, sh * 0.6);
        rrect(c, -w * 0.17, -h * 0.20, w * 0.34, h * 0.16, 4);
        c.fillStyle = ci0 === 1 ? rgba(pal.primary, 0.36) : pal.surf2; c.fill();
        c.restore();
      }

    } else if (id === "ui-loom-bubble") {
      drawCardSurface(c, w * 0.08, h * 0.12, w * 0.84, h * 0.76, rad, pal, sh * 0.4);
      rrect(c, w * 0.14, h * 0.22, w * 0.48, h * 0.14, 4); c.fillStyle = pal.surf2; c.fill();
      rrect(c, w * 0.14, h * 0.42, w * 0.66, h * 0.32, 6); c.fillStyle = rgba(pal.primary, 0.18); c.fill();
      var br = Math.min(w, h) * 0.18 * lerp(0.2, 1, p);
      var bx0 = w * 0.24, by0 = h * 0.70;
      c.save();
      c.shadowColor = pal.primary; c.shadowBlur = 12;
      c.beginPath(); c.arc(bx0, by0, br, 0, Math.PI * 2);
      c.fillStyle = pal.surf; c.fill();
      c.lineWidth = 2.5; c.strokeStyle = pal.primary; c.stroke();
      c.shadowBlur = 0;
      /* Avatar silhouette */
      c.fillStyle = pal.text;
      c.beginPath(); c.arc(bx0, by0 - br * 0.16, br * 0.26, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(bx0, by0 + br * 0.52, br * 0.45, Math.PI, 0); c.fill();
      c.restore();

    } else if (id === "micro-cursor-click") {
      var tw = w * 0.44, th = h * 0.26;
      var clickU = clamp((u - 0.58) / 0.16, 0, 1);
      var clickDip = clickU > 0 && clickU < 1 ? Math.sin(clickU * Math.PI) : 0;
      var btnScale = 1 - clickDip * (1 - (Number(ctrl.clickDip) || 0.86)) * 0.5;
      c.save();
      c.translate(w / 2, h / 2); c.scale(btnScale, btnScale);
      drawCardSurface(c, -tw / 2, -th / 2, tw, th, rad * 0.7, pal, sh * 0.5);
      rrect(c, -tw / 2 + 2, -th / 2 + 2, tw - 4, th - 4, rad * 0.6);
      c.fillStyle = rgba(pal.primary, 0.22 + (u > 0.55 ? 0.25 : 0)); c.fill();
      c.fillStyle = pal.text; c.font = "600 " + Math.max(8, Math.round(w * 0.044)) + "px " + pal.font;
      c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("Publish", 0, 0.5);
      c.restore();
      var moveU = clamp(u / 0.58, 0, 1);
      var mp = MF.saas.evaluateProgress(settings || {}, moveU);
      var x0 = w * 0.16, y0 = h * 0.82, x2 = w * 0.54, y2 = h * 0.52;
      var cx1 = (x0 + x2) / 2 + w * 0.08, cy1 = (y0 + y2) / 2 + (Number(ctrl.arcHeight) || -26) * (h / 140);
      var inv = 1 - mp;
      var curX = inv * inv * x0 + 2 * inv * mp * cx1 + mp * mp * x2;
      var curY = inv * inv * y0 + 2 * inv * mp * cy1 + mp * mp * y2;
      c.strokeStyle = rgba(pal.primary, 0.28); c.setLineDash([3, 3]); c.lineWidth = 1;
      c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx1, cy1, x2, y2); c.stroke(); c.setLineDash([]);
      if (u > 0.6) {
        var rp = clamp((u - 0.6) / 0.38, 0, 1);
        var maxR = (Number(ctrl.rippleSize) || 32) * (w / 240);
        c.beginPath(); c.arc(x2, y2, lerp(3, maxR, rp), 0, Math.PI * 2);
        c.strokeStyle = rgba(pal.primary, (1 - rp) * 0.85); c.lineWidth = 2; c.stroke();
      }
      var curScale = (w / 220) * (1 - clickDip * (1 - (Number(ctrl.clickDip) || 0.86)));
      drawCursorIcon(c, curX, curY, curScale, pal, ctrl.cursorStyle);

    } else if (id === "micro-toggle-flip") {
      var flipP = ctrl.initialState === "on-to-off" ? 1 - p : p;
      var cardW = w * 0.78, cardH = h * 0.42;
      drawCardSurface(c, (w - cardW) / 2, (h - cardH) / 2, cardW, cardH, rad, pal, sh * 0.6);
      c.fillStyle = pal.text; c.font = "500 " + Math.max(8, Math.round(w * 0.044)) + "px " + pal.font;
      c.textAlign = "left"; c.textBaseline = "middle";
      c.fillText(String(ctrl.labelText || "Auto-deploy").slice(0, 18), (w - cardW) / 2 + 12, h / 2);
      var swScale = Number(ctrl.switchScale) || 1;
      var sw = Math.max(26, w * 0.18) * swScale, shh = sw * 0.54;
      var sx00 = (w + cardW) / 2 - sw - 12, sy00 = h / 2 - shh / 2;
      rrect(c, sx00, sy00, sw, shh, shh / 2);
      c.fillStyle = flipP > 0.05 ? rgba(pal.primary, clamp(flipP, 0.25, 1)) : pal.surf2; c.fill();
      c.strokeStyle = pal.border; c.lineWidth = 1; c.stroke();
      var knobR = shh * 0.38;
      var kx = lerp(sx00 + knobR + 3, sx00 + sw - knobR - 3, clamp(flipP, -0.05, 1.05));
      c.fillStyle = "#FFFFFF"; c.beginPath(); c.arc(kx, h / 2, knobR, 0, Math.PI * 2); c.fill();

    } else if (id === "micro-button-press") {
      var bw2 = w * 0.68, bh2 = h * 0.34;
      var pressDip = (u > 0.48 && u < 0.68) ? Math.sin(((u - 0.48) / 0.2) * Math.PI) : 0;
      var bsc = 1 - pressDip * 0.07;
      c.save();
      c.translate(w / 2, h / 2); c.scale(bsc, bsc);
      rrect(c, -bw2 / 2, -bh2 / 2, bw2, bh2, rad * 0.7);
      c.fillStyle = pal.primary; c.fill();
      if (ctrl.sheenSweep !== false) {
        c.save(); rrect(c, -bw2 / 2, -bh2 / 2, bw2, bh2, rad * 0.7); c.clip();
        var shX = lerp(-bw2, bw2, clamp(u * 1.6, 0, 1));
        var sg = c.createLinearGradient(shX - 24, -bh2 / 2, shX + 24, bh2 / 2);
        sg.addColorStop(0, "rgba(255,255,255,0)"); sg.addColorStop(0.5, "rgba(255,255,255,0.34)"); sg.addColorStop(1, "rgba(255,255,255,0)");
        c.fillStyle = sg; c.fillRect(-bw2 / 2, -bh2 / 2, bw2, bh2);
        c.restore();
      }
      c.fillStyle = "#FFFFFF"; c.font = "600 " + Math.max(8, Math.round(w * 0.044)) + "px " + pal.font;
      c.textAlign = "center"; c.textBaseline = "middle";
      if (ctrl.showSpinner !== false && u > 0.62) {
        var ang = (u - 0.62) * Math.PI * 6;
        c.strokeStyle = "#FFFFFF"; c.lineWidth = 2; c.beginPath();
        c.arc(-bw2 * 0.26, 0, Math.max(4, bh2 * 0.22), ang, ang + Math.PI * 1.35); c.stroke();
        c.fillText("Deploying…", 8, 0.5);
      } else {
        c.fillText(String(ctrl.buttonLabel || "Deploy to Production").slice(0, 22), 0, 0.5);
      }
      c.restore();
      var cm = MF.saas.evaluateProgress(settings || {}, clamp(u / 0.45, 0, 1));
      drawCursorIcon(c, lerp(w * 0.85, w * 0.62, cm), lerp(h * 0.88, h * 0.58, cm), (w / 240) * (1 - pressDip * 0.14), pal, "mac-arrow");

    } else if (id === "micro-command-palette") {
      var pw = w * 0.76, ph = h * 0.76;
      var psc = lerp(0.92, 1, p), pdy = lerp(12, 0, p);
      c.globalAlpha = clamp(u * 2.5, 0, 1);
      c.translate(w / 2, h / 2 + pdy); c.scale(psc, psc);
      drawCardSurface(c, -pw / 2, -ph / 2, pw, ph, rad, pal, sh);
      var rowH = ph * 0.24;
      c.strokeStyle = pal.border; c.beginPath(); c.moveTo(-pw / 2, -ph / 2 + rowH); c.lineTo(pw / 2, -ph / 2 + rowH); c.stroke();
      c.fillStyle = pal.dim; c.font = "500 " + Math.max(7, Math.round(w * 0.036)) + "px " + pal.font;
      c.textAlign = "left"; c.textBaseline = "middle";
      c.fillText("⌘K  " + String(ctrl.queryText || "Create new release…").slice(0, 20), -pw / 2 + 9, -ph / 2 + rowH / 2);
      var items = ["Deploy preview", "Invite team", "Switch workspace"];
      var activeIdx = clamp((Number(ctrl.activeIndex) || 2) - 1, 0, 2);
      for (var ci = 0; ci < 3; ci++) {
        var ip = MF.saas.evaluateProgress(settings || {}, clamp((u - 0.12 - ci * 0.1) / 0.65, 0, 1));
        var ry = -ph / 2 + rowH + 5 + ci * ((ph - rowH - 10) / 3);
        var rh = (ph - rowH - 16) / 3;
        c.save(); c.globalAlpha = clamp(ip * 1.4, 0, 1);
        if (ci === activeIdx) {
          rrect(c, -pw / 2 + 5, ry + lerp(5, 0, ip), pw - 10, rh, rad * 0.4);
          c.fillStyle = rgba(pal.primary, 0.24); c.fill();
        }
        c.fillStyle = ci === activeIdx ? pal.text : pal.dim;
        c.fillText(items[ci], -pw / 2 + 12, ry + rh / 2 + lerp(5, 0, ip));
        c.restore();
      }

    } else if (id === "micro-drag-reorder") {
      var rw0 = w * 0.72, rh0 = h * 0.19, rx0 = (w - rw0) / 2;
      var lift = Math.sin(clamp(u, 0, 1) * Math.PI);
      for (var ri = 0; ri < 3; ri++) {
        var baseY = h * 0.20 + ri * (rh0 + 6);
        var curY0 = baseY;
        if (ri === 0) { curY0 = lerp(baseY, h * 0.20 + (rh0 + 6), p); }
        else if (ri === 1) { curY0 = lerp(baseY, h * 0.20, p); }
        c.save();
        if (ri === 0) {
          c.translate(w / 2, curY0 + rh0 / 2);
          c.scale(1 + lift * 0.05, 1 + lift * 0.05);
          drawCardSurface(c, -rw0 / 2, -rh0 / 2, rw0, rh0, rad * 0.6, pal, sh * (1 + lift));
          rrect(c, -rw0 / 2 + 6, -3, 18, 6, 3); c.fillStyle = pal.primary; c.fill();
          c.restore();
        } else {
          drawCardSurface(c, rx0, curY0, rw0, rh0, rad * 0.6, pal, sh * 0.3);
          rrect(c, rx0 + 6, curY0 + rh0 / 2 - 3, 18, 6, 3); c.fillStyle = pal.surf2; c.fill();
          c.restore();
        }
      }

    } else if (id === "micro-checkbox") {
      var cw0 = w * 0.76, ch0 = h * 0.42;
      drawCardSurface(c, (w - cw0) / 2, (h - ch0) / 2, cw0, ch0, rad, pal, sh * 0.5);
      var bx = (w - cw0) / 2 + 14, by = h / 2 - 9, bsz = 18;
      rrect(c, bx, by, bsz, bsz, 5);
      c.fillStyle = p > 0.2 ? pal.primary : pal.surf2; c.fill();
      if (p > 0.25) {
        var ckP = clamp((p - 0.25) / 0.75, 0, 1);
        c.strokeStyle = "#FFFFFF"; c.lineWidth = 2.2; c.lineCap = "round"; c.beginPath();
        c.moveTo(bx + 4, by + 9.5);
        c.lineTo(bx + 4 + 4 * Math.min(1, ckP * 2), by + 9.5 + 3.5 * Math.min(1, ckP * 2));
        if (ckP > 0.5) { c.lineTo(bx + 8 + 6 * ((ckP - 0.5) * 2), by + 13 - 7 * ((ckP - 0.5) * 2)); }
        c.stroke();
      }
      c.fillStyle = pal.text; c.font = "500 " + Math.max(8, Math.round(w * 0.042)) + "px " + pal.font;
      c.textAlign = "left"; c.textBaseline = "middle";
      c.fillText(String(ctrl.labelText || "Enable SSO").slice(0, 18), bx + 26, h / 2);

    } else if (id === "micro-keycap") {
      var keys = ["⌘", "K"];
      var press = (u > 0.35 && u < 0.75) ? Math.sin(((u - 0.35) / 0.4) * Math.PI) : 0;
      keys.forEach(function (k, ki) {
        var kw0 = w * 0.22, kh0 = h * 0.42;
        var kx0 = w * 0.5 + (ki === 0 ? -kw0 - 6 : 6);
        var ky0 = (h - kh0) / 2 + press * 4;
        /* Keycap depth shadow */
        rrect(c, kx0, ky0 + 4 - press * 2, kw0, kh0, rad * 0.6); c.fillStyle = rgba(pal.primary, 0.35); c.fill();
        drawCardSurface(c, kx0, ky0, kw0, kh0, rad * 0.6, pal, sh * 0.4);
        c.fillStyle = press > 0.3 ? pal.primary : pal.text;
        c.font = "700 " + Math.max(12, Math.round(w * 0.08)) + "px " + pal.mono;
        c.textAlign = "center"; c.textBaseline = "middle";
        c.fillText(k, kx0 + kw0 / 2, ky0 + kh0 / 2);
      });

    } else if (id === "micro-slider") {
      var sw3 = w * 0.72, sx3 = (w - sw3) / 2, sy3 = h * 0.54;
      rrect(c, sx3, sy3 - 3, sw3, 6, 3); c.fillStyle = pal.surf2; c.fill();
      var fillW = sw3 * clamp(p, 0.08, 0.92);
      rrect(c, sx3, sy3 - 3, fillW, 6, 3); c.fillStyle = pal.primary; c.fill();
      var hx = sx3 + fillW;
      c.fillStyle = "#FFFFFF"; c.beginPath(); c.arc(hx, sy3, 6.5, 0, Math.PI * 2); c.fill();
      c.strokeStyle = pal.primary; c.lineWidth = 2; c.stroke();
      /* Floating numeric pill readout */
      rrect(c, hx - 16, sy3 - 26, 32, 16, 4); c.fillStyle = pal.primary; c.fill();
      c.fillStyle = "#FFFFFF"; c.font = "700 " + Math.max(7, Math.round(w * 0.036)) + "px " + pal.mono;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(Math.round(p * 100) + "%", hx, sy3 - 18);

    } else if (id === "micro-reaction") {
      var pillW = w * 0.52, pillH = h * 0.30;
      drawCardSurface(c, (w - pillW) / 2, h * 0.52, pillW, pillH, pillH / 2, pal, sh * 0.5);
      c.fillStyle = pal.text; c.font = "700 " + Math.max(9, Math.round(w * 0.048)) + "px " + pal.mono;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText("★  " + (24 + Math.round(p * 12)), w / 2, h * 0.52 + pillH / 2);
      for (var pi = 0; pi < 5; pi++) {
        var pu = clamp((u - pi * 0.1) / 0.7, 0, 1);
        var px3 = w / 2 + Math.sin(pi * 1.9) * (w * 0.16) * pu;
        var py3 = h * 0.52 - pu * h * 0.36;
        c.globalAlpha = clamp((1 - pu) * 1.5, 0, 1);
        c.fillStyle = pi % 2 === 0 ? pal.primary : "#22C55E";
        c.beginPath(); c.arc(px3, py3, 3.2, 0, Math.PI * 2); c.fill();
      }

    } else if (id === "type-word-mask") {
      var words = String(ctrl.headline || preset.name || "Ship products at lightspeed").split(/\s+/);
      var fs = Math.max(11, Math.round(w * 0.072));
      c.font = "700 " + fs + "px " + pal.font;
      c.textBaseline = "alphabetic";
      var totalW = 0, widths = [], spW = c.measureText(" ").width;
      words.forEach(function (wd) { var mw2 = c.measureText(wd).width; widths.push(mw2); totalW += mw2 + spW; });
      totalW -= spW;
      var startX = (w - Math.min(totalW, w * 0.88)) / 2, baseY = h * 0.56;
      var lineH = fs * 1.3;
      c.save();
      c.beginPath(); c.rect(0, baseY - lineH * 0.95, w, lineH * 1.05); c.clip();
      var cx2 = startX;
      var scaleFit = totalW > w * 0.88 ? (w * 0.88) / totalW : 1;
      if (scaleFit < 1) { c.font = "700 " + Math.max(9, Math.round(fs * scaleFit)) + "px " + pal.font; }
      words.forEach(function (wd, wi) {
        var wu = clamp((u - wi * 0.09) / 0.65, 0, 1);
        var wp = MF.saas.evaluateProgress(settings || {}, wu);
        c.globalAlpha = clamp(wp * 1.5, 0, 1);
        c.fillStyle = wi === words.length - 1 ? pal.primary : pal.text;
        c.fillText(wd, cx2, baseY + lerp(lineH, 0, wp));
        cx2 += (widths[wi] + spW) * scaleFit;
      });
      c.restore();
      c.strokeStyle = pal.border; c.beginPath(); c.moveTo(w * 0.14, baseY + 6); c.lineTo(w * 0.86, baseY + 6); c.stroke();

    } else if (id === "type-blur-sharp") {
      var text2 = String(ctrl.headline || preset.name || "Built for modern teams");
      var blurPx = lerp(Number(ctrl.blurAmount) || 12, 0, p) * (w / 320);
      var sc3 = lerp((Number(ctrl.startScale) || 106) / 100, 1, p);
      c.save();
      c.translate(w / 2, h / 2); c.scale(sc3, sc3);
      c.globalAlpha = clamp(p * 1.35, 0, 1);
      if (typeof c.filter === "string") { c.filter = blurPx > 0.3 ? "blur(" + blurPx.toFixed(1) + "px)" : "none"; }
      c.fillStyle = pal.text;
      c.font = "700 " + Math.max(10, Math.round(w * 0.064)) + "px " + pal.font;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(text2.slice(0, 26), 0, 0);
      c.restore();

    } else if (id === "type-gradient-shimmer") {
      var hl = String(ctrl.headline || preset.name || "Next-Gen Motion");
      var fs2 = Math.max(12, Math.round(w * 0.082));
      c.font = "800 " + fs2 + "px " + pal.font;
      c.textAlign = "center"; c.textBaseline = "middle";
      var sweep = lerp(-w * 0.35, w * 1.35, u);
      var bw3 = w * ((Number(ctrl.shimmerWidth) || 32) / 100);
      var grad = c.createLinearGradient(sweep - bw3, 0, sweep + bw3, h * 0.25);
      grad.addColorStop(0, pal.dim); grad.addColorStop(0.45, pal.primary); grad.addColorStop(0.55, "#FFFFFF"); grad.addColorStop(1, pal.dim);
      c.fillStyle = grad;
      c.fillText(hl.slice(0, 20), w / 2, h / 2);

    } else if (id === "type-typewriter") {
      var prompt = String(ctrl.promptText || "Summarize Q4 ARR growth");
      var chars = Math.round(clamp(u / 0.8, 0, 1) * prompt.length);
      var shown = prompt.slice(0, chars);
      var ibw = w * 0.84, ibh = h * 0.36;
      if (ctrl.showInputBox !== false) { drawCardSurface(c, (w - ibw) / 2, (h - ibh) / 2, ibw, ibh, rad * 0.75, pal, sh * 0.5); }
      var fs3 = Math.max(8, Math.round(w * 0.044));
      c.font = "500 " + fs3 + "px " + pal.mono;
      c.textAlign = "left"; c.textBaseline = "middle"; c.fillStyle = pal.text;
      var tx3 = (w - ibw) / 2 + 10;
      c.fillText(shown, tx3, h / 2);
      var blinkOn = ctrl.caretBlink === false || Math.floor(tSec * 2.4) % 2 === 0 || u < 0.8;
      if (blinkOn) {
        var tw2 = c.measureText(shown).width;
        c.fillStyle = pal.primary; c.fillRect(tx3 + tw2 + 2, h / 2 - fs3 * 0.6, 2, fs3 * 1.2);
      }

    } else if (id === "type-rotating-word") {
      var words2 = String(ctrl.wordsList || "faster, smarter, cleaner").split(",").map(function (s) { return s.trim(); }).filter(Boolean);
      if (!words2.length) { words2 = ["faster", "smarter", "cleaner"]; }
      var slotIdx = Math.floor(u * words2.length) % words2.length;
      var nextIdx = (slotIdx + 1) % words2.length;
      var frac = (u * words2.length) % 1;
      var hold = Number(ctrl.holdRatio) || 0.65;
      var transU = frac > hold ? (frac - hold) / (1 - hold) : 0;
      var tp = MF.saas.evaluateProgress(settings || {}, transU);
      var fs4 = Math.max(11, Math.round(w * 0.072));
      c.font = "700 " + fs4 + "px " + pal.font;
      c.textBaseline = "middle";
      var pre = String(ctrl.prefixText || "Build") + " ";
      var preW = c.measureText(pre).width;
      var slotX = w * 0.18 + preW;
      c.textAlign = "left"; c.fillStyle = pal.text; c.fillText(pre, w * 0.18, h / 2);
      c.save();
      c.beginPath(); c.rect(slotX - 4, h / 2 - fs4 * 0.72, w - slotX, fs4 * 1.44); c.clip();
      c.fillStyle = pal.primary;
      c.globalAlpha = 1 - tp; c.fillText(words2[slotIdx], slotX, h / 2 - tp * fs4 * 1.2);
      c.globalAlpha = tp; c.fillText(words2[nextIdx], slotX, h / 2 + (1 - tp) * fs4 * 1.2);
      c.restore();

    } else if (id === "type-tracking") {
      var labelT = String(ctrl.headline || "MOTIONFORGE").toUpperCase().slice(0, 14);
      var fsT = Math.max(10, Math.round(w * 0.068));
      var spT = lerp(w * 0.045, w * 0.008, p);
      c.font = "700 " + fsT + "px " + pal.font;
      c.fillStyle = pal.text; c.textAlign = "center"; c.textBaseline = "middle";
      c.globalAlpha = clamp(u * 2.2, 0, 1);
      var totalTW = (labelT.length - 1) * spT + c.measureText(labelT).width;
      var curX0 = (w - totalTW) / 2;
      for (var li0 = 0; li0 < labelT.length; li0++) {
        var chW = c.measureText(labelT[li0]).width;
        c.fillText(labelT[li0], curX0 + chW / 2, h / 2);
        curX0 += chW + spT;
      }

    } else if (id === "type-highlight") {
      var hlTxt = String(ctrl.headline || "10x Faster Workflow").slice(0, 22);
      var fsH = Math.max(11, Math.round(w * 0.064));
      c.font = "700 " + fsH + "px " + pal.font;
      var mwH = c.measureText(hlTxt).width + 14;
      rrect(c, (w - mwH) / 2, h / 2 - fsH * 0.65, mwH * clamp(p, 0, 1), fsH * 1.3, 4);
      c.fillStyle = rgba(pal.primary, 0.34); c.fill();
      c.fillStyle = pal.text; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(hlTxt, w / 2, h / 2);

    } else if (id === "type-stomp") {
      var stompWords = ["DESIGN", "ANIMATE", "SHIP"];
      var idxS = Math.floor(u * stompWords.length) % stompWords.length;
      var locS = (u * stompWords.length) % 1;
      var scS = lerp(1.32, 1.0, MF.saas.evaluateProgress(settings || {}, clamp(locS * 2.2, 0, 1)));
      c.translate(w / 2, h / 2); c.scale(scS, scS);
      c.font = "800 " + Math.max(14, Math.round(w * 0.12)) + "px " + pal.font;
      c.fillStyle = idxS === 2 ? pal.primary : pal.text;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(stompWords[idxS], 0, 0);

    } else if (id === "data-kpi-counter") {
      var kw = w * 0.74, kh = h * 0.62, kx00 = (w - kw) / 2, ky00 = (h - kh) / 2 + lerp(12, 0, p);
      c.globalAlpha = clamp(u * 2.4, 0, 1);
      drawCardSurface(c, kx00, ky00, kw, kh, rad, pal, sh);
      var kpiLabel = (csvRows.length && csvRows[csvRows.length - 1].label) ? (String(ctrl.metricLabel || "Metric") + " · " + csvRows[csvRows.length - 1].label) : String(ctrl.metricLabel || "Monthly Recurring Revenue");
      c.fillStyle = pal.dim; c.font = "500 " + Math.max(7, Math.round(w * 0.036)) + "px " + pal.font;
      c.textAlign = "left"; c.textBaseline = "top";
      c.fillText(kpiLabel.slice(0, 26), kx00 + 10, ky00 + 9);
      var targetNum = csvRows.length ? csvRows[csvRows.length - 1].value : (Number(ctrl.kpiValue) || 284);
      var currNum = Math.round(lerp(0, targetNum, clamp(p, 0, 1.02)));
      c.fillStyle = pal.text; c.font = "700 " + Math.max(14, Math.round(w * 0.11)) + "px " + pal.mono;
      c.textBaseline = "bottom";
      c.fillText(String(ctrl.kpiPrefix || "$") + currNum + String(ctrl.kpiSuffix || "K"), kx00 + 10, ky00 + kh - 8);
      c.fillStyle = "#22C55E"; c.font = "600 " + Math.max(7, Math.round(w * 0.042)) + "px " + pal.mono;
      c.textAlign = "right"; c.fillText(String(ctrl.kpiTrend || "+142%"), kx00 + kw - 10, ky00 + kh - 12);

    } else if (id === "data-chart-draw") {
      var chw = w * 0.80, chh = h * 0.68, chx = (w - chw) / 2, chy = (h - chh) / 2;
      drawCardSurface(c, chx, chy, chw, chh, rad, pal, sh * 0.6);
      var hasCsv = csvRows.length >= 2;
      var count = hasCsv ? clamp(csvRows.length, 2, 12) : clamp(Math.round(Number(ctrl.barCount) || 7), 4, 10);
      var heights = [0.32, 0.48, 0.42, 0.65, 0.58, 0.82, 0.94, 0.78, 0.88, 0.96];
      if (hasCsv) {
        var maxV = 1;
        for (var mv = 0; mv < count; mv++) { if (csvRows[mv].value > maxV) { maxV = csvRows[mv].value; } }
        heights = [];
        for (var nv = 0; nv < count; nv++) { heights.push(clamp(csvRows[nv].value / maxV, 0.08, 1)); }
      }
      var padX = 12, padB = hasCsv ? 16 : 10, padT = 16;
      var plotW = chw - padX * 2, plotH = chh - padB - padT;
      var gap = 4, barW = (plotW - gap * (count - 1)) / count;
      var pts = [];
      for (var bi = 0; bi < count; bi++) {
        var bu = clamp((u - bi * 0.06) / 0.55, 0, 1);
        var bp = MF.saas.evaluateProgress(settings || {}, bu);
        var bh3 = plotH * heights[bi % heights.length] * clamp(bp, 0, 1.04);
        var bx3 = chx + padX + bi * (barW + gap);
        var by3 = chy + chh - padB - bh3;
        rrect(c, bx3, by3, barW, Math.max(2, bh3), pal.brutalist ? 0 : 2.5);
        c.fillStyle = bi === count - 1 ? pal.primary : rgba(pal.primary, 0.35); c.fill();
        if (hasCsv && w >= 180) {
          c.fillStyle = pal.dim;
          c.font = "500 " + Math.max(6, Math.round(w * 0.024)) + "px " + pal.mono;
          c.textAlign = "center"; c.textBaseline = "bottom";
          c.fillText(String(csvRows[bi].label || "").slice(0, 4), bx3 + barW / 2, chy + chh - 3);
        }
        pts.push([bx3 + barW / 2, by3]);
      }
      if (ctrl.showLine !== false && pts.length > 1) {
        var drawCount = clamp(u * 1.25, 0, 1) * (pts.length - 1);
        c.strokeStyle = pal.primary; c.lineWidth = 1.8; c.beginPath();
        c.moveTo(pts[0][0], pts[0][1] - 3);
        var lastPt = pts[0];
        for (var li = 1; li < pts.length; li++) {
          if (li <= drawCount) { c.lineTo(pts[li][0], pts[li][1] - 3); lastPt = pts[li]; }
          else if (li - 1 < drawCount) {
            var frac2 = drawCount - (li - 1);
            var ix2 = lerp(pts[li - 1][0], pts[li][0], frac2), iy2 = lerp(pts[li - 1][1], pts[li][1], frac2);
            c.lineTo(ix2, iy2 - 3); lastPt = [ix2, iy2];
          }
        }
        c.stroke();
        c.shadowColor = pal.primary; c.shadowBlur = 8;
        c.fillStyle = "#FFFFFF"; c.beginPath(); c.arc(lastPt[0], lastPt[1] - 3, 2.8, 0, Math.PI * 2); c.fill();
        c.shadowBlur = 0;
      }

    } else if (id === "data-progress-ring") {
      var pct = clamp((Number(ctrl.targetPct) || 100) / 100, 0.1, 1) * clamp(p, 0, 1);
      if (ctrl.variant === "linear") {
        var lw = w * 0.76, lh = 9, lx = (w - lw) / 2, ly = h * 0.52;
        rrect(c, lx, ly, lw, lh, 4.5); c.fillStyle = pal.surf2; c.fill();
        rrect(c, lx, ly, Math.max(lh, lw * pct), lh, 4.5); c.fillStyle = pal.primary; c.fill();
        c.fillStyle = pal.text; c.font = "600 " + Math.max(8, Math.round(w * 0.044)) + "px " + pal.mono;
        c.textAlign = "left"; c.fillText(String(ctrl.statusLabel || "Sync complete"), lx, ly - 8);
        c.textAlign = "right"; c.fillText(Math.round(pct * 100) + "%", lx + lw, ly - 8);
      } else {
        var radR = Math.min(w, h) * 0.28;
        c.lineWidth = Math.max(4, w * 0.028); c.lineCap = "round";
        c.strokeStyle = pal.surf2; c.beginPath(); c.arc(w / 2, h / 2, radR, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = pal.primary; c.beginPath();
        c.arc(w / 2, h / 2, radR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct); c.stroke();
        if (pct > 0.96) {
          var ck = clamp((u - 0.72) / 0.25, 0, 1);
          var ckp = MF.saas.evaluateProgress(settings || {}, ck);
          c.save(); c.translate(w / 2, h / 2); c.scale(ckp, ckp);
          c.strokeStyle = "#22C55E"; c.lineWidth = 2.4; c.beginPath();
          c.moveTo(-radR * 0.34, 0); c.lineTo(-radR * 0.08, radR * 0.26); c.lineTo(radR * 0.38, -radR * 0.24); c.stroke();
          c.restore();
        } else {
          c.fillStyle = pal.text; c.font = "700 " + Math.max(9, Math.round(w * 0.056)) + "px " + pal.mono;
          c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(Math.round(pct * 100) + "%", w / 2, h / 2);
        }
      }

    } else if (id === "data-toast-stack") {
      var nToasts = clamp(Math.round(Number(ctrl.stackCount) || 3), 2, 4);
      var tw3 = w * 0.74, th3 = h * 0.22, tx4 = (w - tw3) / 2;
      var titles = [String(ctrl.toastTitle || "Deployment live"), "Invoice paid · $2,400", "24 tests passed", "New team seat added"];
      for (var ti = 0; ti < nToasts; ti++) {
        var tu = clamp((u - ti * 0.18) / 0.45, 0, 1);
        var tp2 = MF.saas.evaluateProgress(settings || {}, tu);
        if (tu <= 0) { continue; }
        var pushDown = 0;
        for (var tj = ti + 1; tj < nToasts; tj++) {
          var nextU = clamp((u - tj * 0.18) / 0.45, 0, 1);
          pushDown += MF.saas.evaluateProgress(settings || {}, nextU) * (th3 + 5);
        }
        var ty4 = h * 0.14 + pushDown;
        var slideX = lerp(w * 0.3, 0, tp2);
        c.save(); c.globalAlpha = clamp(tp2 * 1.4, 0, 1);
        drawCardSurface(c, tx4 + slideX, ty4, tw3, th3, rad * 0.7, pal, sh * 0.5);
        c.fillStyle = ti === nToasts - 1 ? "#22C55E" : pal.primary;
        c.beginPath(); c.arc(tx4 + slideX + 10, ty4 + th3 / 2, 3, 0, Math.PI * 2); c.fill();
        c.fillStyle = pal.text; c.font = "600 " + Math.max(7, Math.round(w * 0.036)) + "px " + pal.font;
        c.textAlign = "left"; c.textBaseline = "middle";
        c.fillText(titles[(nToasts - 1 - ti) % titles.length].slice(0, 22), tx4 + slideX + 19, ty4 + th3 / 2);
        c.restore();
      }

    } else if (id === "data-area") {
      var aw = w * 0.80, ah = h * 0.66, ax = (w - aw) / 2, ay = (h - ah) / 2;
      drawCardSurface(c, ax, ay, aw, ah, rad, pal, sh * 0.5);
      var vals = [0.75, 0.62, 0.68, 0.44, 0.49, 0.24, 0.16];
      if (csvRows.length >= 2) {
        var maxA = 1;
        for (var ma = 0; ma < csvRows.length; ma++) { if (csvRows[ma].value > maxA) { maxA = csvRows[ma].value; } }
        vals = csvRows.slice(0, 12).map(function (r) { return clamp(1 - (r.value / maxA) * 0.88, 0.08, 0.92); });
      }
      c.save(); rrect(c, ax + 6, ay + 6, aw - 12, ah - 12, rad * 0.5); c.clip();
      var clipW = (aw - 12) * clamp(p, 0.05, 1);
      c.beginPath(); c.rect(ax + 6, ay, clipW, ah); c.clip();
      c.beginPath(); c.moveTo(ax + 8, ay + ah - 8);
      for (var vi = 0; vi < vals.length; vi++) {
        c.lineTo(ax + 8 + (aw - 16) * (vi / (vals.length - 1)), ay + 10 + (ah - 20) * vals[vi]);
      }
      c.lineTo(ax + aw - 8, ay + ah - 8); c.closePath();
      var ag = c.createLinearGradient(0, ay, 0, ay + ah);
      ag.addColorStop(0, rgba(pal.primary, 0.45)); ag.addColorStop(1, rgba(pal.primary, 0.02));
      c.fillStyle = ag; c.fill();
      c.beginPath();
      for (var vi2 = 0; vi2 < vals.length; vi2++) {
        var pxa = ax + 8 + (aw - 16) * (vi2 / (vals.length - 1)), pya = ay + 10 + (ah - 20) * vals[vi2];
        if (vi2 === 0) { c.moveTo(pxa, pya); } else { c.lineTo(pxa, pya); }
      }
      c.strokeStyle = pal.primary; c.lineWidth = 2; c.stroke();
      c.restore();

    } else if (id === "data-funnel") {
      var steps = [0.84, 0.66, 0.48, 0.30];
      if (csvRows.length >= 2) {
        var maxF = 1;
        for (var mf = 0; mf < Math.min(4, csvRows.length); mf++) { if (csvRows[mf].value > maxF) { maxF = csvRows[mf].value; } }
        steps = csvRows.slice(0, 4).map(function (r) { return clamp(r.value / maxF, 0.16, 0.94); });
      }
      for (var fi = 0; fi < steps.length; fi++) {
        var fp = MF.saas.evaluateProgress(settings || {}, clamp((u - fi * 0.12) / 0.55, 0, 1));
        var fwf = w * 0.72 * steps[fi] * clamp(fp, 0.05, 1);
        var fyf = h * 0.16 + fi * (h * 0.18);
        rrect(c, (w - fwf) / 2, fyf, fwf, h * 0.13, pal.brutalist ? 0 : 4);
        c.fillStyle = rgba(pal.primary, 0.9 - fi * 0.18); c.fill();
      }

    } else if (id === "data-donut") {
      var dr = Math.min(w, h) * 0.28;
      var segs = [0.42, 0.28, 0.18, 0.12];
      if (csvRows.length >= 2) {
        var sumD = 0;
        var sliceD = csvRows.slice(0, 4);
        for (var sd = 0; sd < sliceD.length; sd++) { sumD += Math.max(0.01, sliceD[sd].value); }
        segs = sliceD.map(function (r) { return Math.max(0.01, r.value) / sumD; });
      }
      var cols = [pal.primary, pal.secondary, "#22C55E", "#F59E0B"];
      var a0 = -Math.PI / 2;
      c.lineWidth = Math.max(7, w * 0.05);
      for (var si2 = 0; si2 < segs.length; si2++) {
        var span = Math.PI * 2 * segs[si2] * clamp(p, 0, 1);
        c.strokeStyle = cols[si2 % cols.length]; c.beginPath();
        c.arc(w / 2, h / 2, dr, a0, a0 + Math.max(0.02, span - 0.06)); c.stroke();
        a0 += span;
      }

    } else if (id === "data-gauge") {
      var gr = Math.min(w, h) * 0.32, gy = h * 0.64;
      c.lineWidth = Math.max(6, w * 0.036); c.lineCap = "round";
      c.strokeStyle = pal.surf2; c.beginPath(); c.arc(w / 2, gy, gr, Math.PI, 0); c.stroke();
      c.strokeStyle = pal.primary; c.beginPath(); c.arc(w / 2, gy, gr, Math.PI, Math.PI + Math.PI * 0.88 * clamp(p, 0, 1)); c.stroke();
      c.fillStyle = pal.text; c.font = "700 " + Math.max(12, Math.round(w * 0.085)) + "px " + pal.mono;
      c.textAlign = "center"; c.textBaseline = "bottom";
      c.fillText(String(Math.round(98 * clamp(p, 0, 1))), w / 2, gy + 2);

    } else if (id === "data-heatmap") {
      var colsN = 8, rowsN = 4, cell = Math.min((w * 0.72) / colsN, (h * 0.56) / rowsN);
      var oxH = (w - colsN * cell) / 2, oyH = (h - rowsN * cell) / 2;
      for (var hr = 0; hr < rowsN; hr++) {
        for (var hc = 0; hc < colsN; hc++) {
          var hu = clamp((u - (hc + hr * 0.6) * 0.04) / 0.45, 0, 1);
          var intensity = ((hc * 7 + hr * 13) % 5 + 1) / 5;
          rrect(c, oxH + hc * cell + 2, oyH + hr * cell + 2, cell - 4, cell - 4, 2.5);
          c.fillStyle = rgba(pal.primary, intensity * hu * 0.9); c.fill();
        }
      }

    } else if (id === "data-uptime") {
      var uw = w * 0.80, uh = h * 0.44, ux = (w - uw) / 2, uy = (h - uh) / 2;
      drawCardSurface(c, ux, uy, uw, uh, rad, pal, sh * 0.5);
      var bars = 18, bwU = (uw - 20) / bars;
      for (var ui = 0; ui < bars; ui++) {
        var upU = clamp((u - ui * 0.03) / 0.35, 0, 1);
        rrect(c, ux + 10 + ui * bwU + 1, uy + uh * 0.44, Math.max(2, bwU - 3), uh * 0.36 * upU, 1.5);
        c.fillStyle = ui === 11 ? "#F59E0B" : "#22C55E"; c.fill();
      }
      c.fillStyle = "#22C55E"; c.font = "700 " + Math.max(7, Math.round(w * 0.036)) + "px " + pal.mono;
      c.textAlign = "right"; c.fillText("99.99% UP", ux + uw - 10, uy + 14);

    } else if (id === "cam-auto-zoom") {
      var zMax = (Number(ctrl.zoomScale) || 165) / 100;
      var z = lerp(1, zMax, p);
      var fx = (Number(ctrl.focusX) || 62) / 100, fy2 = (Number(ctrl.focusY) || 42) / 100;
      c.save();
      c.translate(w / 2, h / 2); c.scale(z, z); c.translate(-w * lerp(0.5, fx, p), -h * lerp(0.5, fy2, p));
      drawCardSurface(c, w * 0.12, h * 0.14, w * 0.76, h * 0.72, rad, pal, sh * 0.4);
      rrect(c, w * 0.16, h * 0.22, w * 0.24, h * 0.56, rad * 0.5); c.fillStyle = pal.surf2; c.fill();
      rrect(c, w * 0.44, h * 0.24, w * 0.38, h * 0.26, rad * 0.5); c.fillStyle = rgba(pal.primary, 0.26); c.fill();
      rrect(c, w * 0.44, h * 0.55, w * 0.38, h * 0.22, rad * 0.5); c.fillStyle = pal.surf2; c.fill();
      c.restore();
      var vig = (Number(ctrl.vignette) || 0.45) * p;
      var vg = c.createRadialGradient(w / 2, h / 2, w * 0.18, w / 2, h / 2, w * 0.65);
      vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0," + vig.toFixed(2) + ")");
      c.fillStyle = vg; c.fillRect(0, 0, w, h);

    } else if (id === "cam-spotlight-box") {
      drawCardSurface(c, w * 0.1, h * 0.14, w * 0.8, h * 0.72, rad, pal, 0);
      rrect(c, w * 0.15, h * 0.24, w * 0.3, h * 0.52, 6); c.fillStyle = pal.surf2; c.fill();
      rrect(c, w * 0.5, h * 0.24, w * 0.34, h * 0.24, 6); c.fillStyle = rgba(pal.primary, 0.3); c.fill();
      rrect(c, w * 0.5, h * 0.53, w * 0.34, h * 0.23, 6); c.fillStyle = pal.surf2; c.fill();
      var sw2 = w * ((Number(ctrl.boxWidth) || 42) / 100), sh2 = h * 0.34;
      var sx2 = lerp(w * 0.14, w * 0.48, p), sy2 = h * 0.22;
      c.save();
      c.beginPath(); c.rect(0, 0, w, h);
      rrect(c, sx2, sy2, sw2, sh2, rad * 0.7);
      c.fillStyle = "rgba(0,0,0," + ((Number(ctrl.dimOpacity) || 0.62) * clamp(u * 2, 0, 1)).toFixed(2) + ")";
      c.fill("evenodd");
      c.shadowColor = pal.primary; c.shadowBlur = Number(ctrl.glowBoost) || 12;
      rrect(c, sx2, sy2, sw2, sh2, rad * 0.7);
      c.strokeStyle = pal.primary; c.lineWidth = 2; c.stroke();
      c.restore();

    } else if (id === "cam-parallax-scroll") {
      var fw2 = w * 0.72, fh2 = h * 0.74, fx3 = (w - fw2) / 2, fy3 = (h - fh2) / 2;
      drawCardSurface(c, fx3, fy3, fw2, fh2, rad, pal, sh * 0.5);
      c.save(); rrect(c, fx3 + 1, fy3 + 1, fw2 - 2, fh2 - 2, rad); c.clip();
      var scrollY = lerp(0, fh2 * 0.9, p);
      for (var si = 0; si < 5; si++) {
        var blockY = fy3 + 10 + si * (fh2 * 0.38) - scrollY;
        rrect(c, fx3 + 10, blockY, fw2 - 20, fh2 * 0.28, rad * 0.5);
        c.fillStyle = si % 2 === 0 ? rgba(pal.primary, 0.24) : pal.surf2; c.fill();
      }
      rrect(c, fx3 + fw2 - 5, fy3 + 8 + p * (fh2 - 34), 3, 18, 1.5); c.fillStyle = pal.primary; c.fill();
      c.restore();

    } else if (id === "cam-whip-pan") {
      var dirSign = ctrl.direction === "right" ? -1 : 1;
      var angle = (Number(ctrl.tiltY) || 26);
      var whip = Math.sin(u * Math.PI);
      var dxA = -p * w * 1.15 * dirSign;
      var dxB = (1 - p) * w * 1.15 * dirSign;
      var drawScreen = function (ox, accent) {
        c.save();
        applyTilt(c, w / 2 + ox, h / 2, 0, whip * angle * dirSign, 1 - whip * 0.12, 1 - whip * 0.06);
        if (mb && whip > 0.15) { c.globalAlpha = 0.72; }
        drawCardSurface(c, -w * 0.34, -h * 0.30, w * 0.68, h * 0.60, rad, pal, sh * 0.5);
        rrect(c, -w * 0.28, -h * 0.20, w * 0.56, h * 0.40, rad * 0.5);
        c.fillStyle = accent ? rgba(pal.primary, 0.3) : pal.surf2; c.fill();
        c.restore();
      };
      drawScreen(dxA, false);
      drawScreen(dxB, true);

    } else if (id === "cam-loupe") {
      drawCardSurface(c, w * 0.12, h * 0.16, w * 0.76, h * 0.68, rad, pal, 0);
      rrect(c, w * 0.18, h * 0.26, w * 0.64, h * 0.14, 4); c.fillStyle = pal.surf2; c.fill();
      rrect(c, w * 0.18, h * 0.48, w * 0.42, h * 0.24, 4); c.fillStyle = rgba(pal.primary, 0.24); c.fill();
      var lx0 = lerp(w * 0.32, w * 0.64, p), ly0 = lerp(h * 0.58, h * 0.42, p), lr = Math.min(w, h) * 0.22;
      c.save();
      c.beginPath(); c.arc(lx0, ly0, lr, 0, Math.PI * 2); c.clip();
      c.fillStyle = pal.surf; c.fillRect(lx0 - lr, ly0 - lr, lr * 2, lr * 2);
      rrect(c, lx0 - lr * 0.7, ly0 - lr * 0.4, lr * 1.4, lr * 0.8, 5); c.fillStyle = rgba(pal.primary, 0.5); c.fill();
      c.restore();
      c.strokeStyle = pal.primary; c.lineWidth = 2.5;
      c.beginPath(); c.arc(lx0, ly0, lr, 0, Math.PI * 2); c.stroke();

    } else if (id === "bg-dot-matrix") {
      var sp = Math.max(8, (Number(ctrl.spacing) || 16) * (w / 240));
      var drift = (tSec * 14 * (Number(ctrl.driftSpeed) || 1)) % sp;
      for (var gx = -sp; gx < w + sp; gx += sp) {
        for (var gy = -sp; gy < h + sp; gy += sp) {
          var px2 = gx + drift, py2 = gy + drift * 0.5;
          var dist = Math.hypot((px2 - w / 2) / (w * 0.55), (py2 - h / 2) / (h * 0.62));
          var alpha = clamp(1 - dist, 0, 1) * 0.65;
          if (alpha <= 0.02) { continue; }
          if (ctrl.pattern === "grid") {
            c.strokeStyle = rgba(pal.primary, alpha * 0.45); c.lineWidth = 1; c.strokeRect(px2, py2, sp, sp);
          } else {
            c.fillStyle = rgba(pal.primary, alpha); c.beginPath(); c.arc(px2, py2, 1.5, 0, Math.PI * 2); c.fill();
          }
        }
      }

    } else if (id === "bg-mesh-aura") {
      var nOrbs = clamp(Math.round(Number(ctrl.blobCount) || 3), 2, 4);
      var spread = ((Number(ctrl.auraSpread) || 52) / 100) * w * 0.68;
      var op = Number(ctrl.auraOpacity) || 0.45;
      var orbColors = [pal.primary, "#38BDF8", "#A78BFA", "#34D399"];
      for (var oi = 0; oi < nOrbs; oi++) {
        var ang2 = tSec * (0.7 + oi * 0.25) + oi * 2.1;
        var ox2 = w * (0.5 + Math.cos(ang2) * 0.26);
        var oy2 = h * (0.5 + Math.sin(ang2 * 1.1) * 0.22);
        var og = c.createRadialGradient(ox2, oy2, 2, ox2, oy2, spread);
        og.addColorStop(0, rgba(orbColors[oi % orbColors.length], op));
        og.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = og; c.fillRect(0, 0, w, h);
      }
      drawCardSurface(c, w * 0.22, h * 0.26, w * 0.56, h * 0.48, rad, pal, sh * 0.5);

    } else if (id === "bg-bento-reveal") {
      var pad2 = w * 0.1, bw4 = w - pad2 * 2, bh4 = h - h * 0.22, by4 = h * 0.11;
      var gap2 = Math.max(3, (Number(ctrl.tileGap) || 8) * (w / 320));
      var tiles = [
        { x: 0, y: 0, w: 0.58, h: 0.54, accent: true },
        { x: 0.58, y: 0, w: 0.42, h: 0.54, accent: false },
        { x: 0, y: 0.54, w: 0.36, h: 0.46, accent: false },
        { x: 0.36, y: 0.54, w: 0.64, h: 0.46, accent: false }
      ];
      tiles.forEach(function (tile, idx) {
        var tu2 = clamp((u - idx * 0.11) / 0.58, 0, 1);
        var tp3 = MF.saas.evaluateProgress(settings || {}, tu2);
        var tx5 = pad2 + tile.x * bw4 + (tile.x > 0 ? gap2 / 2 : 0);
        var ty5 = by4 + tile.y * bh4 + (tile.y > 0 ? gap2 / 2 : 0) + lerp(14, 0, tp3);
        var tw4 = tile.w * bw4 - (tile.x > 0 || tile.w < 1 ? gap2 / 2 : 0);
        var th4 = tile.h * bh4 - (tile.y > 0 || tile.h < 1 ? gap2 / 2 : 0);
        c.save(); c.globalAlpha = clamp(tp3 * 1.5, 0, 1);
        drawCardSurface(c, tx5, ty5, tw4, th4, rad * 0.7, pal, sh * 0.3);
        if (tile.accent) {
          rrect(c, tx5 + 5, ty5 + 5, tw4 - 10, th4 - 10, rad * 0.45);
          c.fillStyle = rgba(pal.primary, 0.22); c.fill();
        }
        c.restore();
      });

    } else if (id === "bg-horizon") {
      var hy = h * 0.48;
      c.strokeStyle = rgba(pal.primary, 0.45); c.lineWidth = 1;
      for (var hl0 = 0; hl0 < 7; hl0++) {
        var yH = hy + Math.pow(((hl0 / 7 + (tSec * 0.25) % 1) % 1), 1.8) * (h - hy);
        c.beginPath(); c.moveTo(0, yH); c.lineTo(w, yH); c.stroke();
      }
      for (var vl0 = -4; vl0 <= 4; vl0++) {
        c.beginPath(); c.moveTo(w / 2 + vl0 * w * 0.06, hy); c.lineTo(w / 2 + vl0 * w * 0.34, h); c.stroke();
      }

    } else if (id === "bg-aurora") {
      for (var bi0 = 0; bi0 < 3; bi0++) {
        c.beginPath();
        for (var xA = 0; xA <= w; xA += 12) {
          var yA = h * (0.36 + bi0 * 0.14) + Math.sin(xA * 0.02 + tSec * 1.8 + bi0 * 1.4) * (h * 0.12);
          if (xA === 0) { c.moveTo(xA, yA); } else { c.lineTo(xA, yA); }
        }
        c.strokeStyle = rgba(bi0 === 1 ? "#38BDF8" : pal.primary, 0.45);
        c.lineWidth = Math.max(8, h * 0.14); c.stroke();
      }

    } else if (id === "bg-rings") {
      for (var ri0 = 0; ri0 < 4; ri0++) {
        var rFrac = ((ri0 / 4 + tSec * 0.35) % 1);
        c.strokeStyle = rgba(pal.primary, (1 - rFrac) * 0.7); c.lineWidth = 1.6;
        c.beginPath(); c.arc(w / 2, h / 2, rFrac * Math.min(w, h) * 0.56, 0, Math.PI * 2); c.stroke();
      }
      c.fillStyle = pal.primary; c.beginPath(); c.arc(w / 2, h / 2, 4, 0, Math.PI * 2); c.fill();

    } else if (id === "bg-beam") {
      var bxB = w * 0.18, byB = h * 0.18, bwB = w * 0.64, bhB = h * 0.64;
      drawCardSurface(c, bxB, byB, bwB, bhB, rad, pal, sh * 0.5);
      var perim = (bwB + bhB) * 2;
      var distB = ((tSec * 120) % perim);
      var bpx = bxB, bpy = byB;
      if (distB < bwB) { bpx = bxB + distB; bpy = byB; }
      else if (distB < bwB + bhB) { bpx = bxB + bwB; bpy = byB + (distB - bwB); }
      else if (distB < bwB * 2 + bhB) { bpx = bxB + bwB - (distB - bwB - bhB); bpy = byB + bhB; }
      else { bpx = bxB; bpy = byB + bhB - (distB - bwB * 2 - bhB); }
      c.shadowColor = pal.primary; c.shadowBlur = 14;
      c.fillStyle = pal.primary; c.beginPath(); c.arc(bpx, bpy, 4.5, 0, Math.PI * 2); c.fill();
      c.shadowBlur = 0;

    } else if (id === "bg-circuit") {
      c.strokeStyle = rgba(pal.primary, 0.25); c.lineWidth = 1.4;
      var paths = [[[0.1, 0.3], [0.4, 0.3], [0.5, 0.5], [0.9, 0.5]], [[0.15, 0.72], [0.45, 0.72], [0.55, 0.5], [0.85, 0.25]]];
      paths.forEach(function (ptsC, piC) {
        c.beginPath();
        ptsC.forEach(function (pt, idxC) { if (idxC === 0) { c.moveTo(pt[0] * w, pt[1] * h); } else { c.lineTo(pt[0] * w, pt[1] * h); } });
        c.stroke();
        var seg = ((tSec * 0.8 + piC * 0.4) % 1) * (ptsC.length - 1);
        var i0 = Math.floor(seg), f0 = seg - i0, i1 = Math.min(ptsC.length - 1, i0 + 1);
        var pxC = lerp(ptsC[i0][0], ptsC[i1][0], f0) * w, pyC = lerp(ptsC[i0][1], ptsC[i1][1], f0) * h;
        c.fillStyle = pal.primary; c.beginPath(); c.arc(pxC, pyC, 3.2, 0, Math.PI * 2); c.fill();
      });

    } else if (id === "ai-prompt") {
      var apw = w * 0.82, aph = h * 0.42, apx = (w - apw) / 2, apy = (h - aph) / 2;
      drawCardSurface(c, apx, apy, apw, aph, rad, pal, sh);
      c.strokeStyle = pal.primary; c.lineWidth = 1.6;
      rrect(c, apx + 0.5, apy + 0.5, apw - 1, aph - 1, rad); c.stroke();
      var txtA = String(ctrl.promptText || "Generate SaaS launch deck…");
      var visA = txtA.slice(0, Math.round(clamp(u * 1.25, 0, 1) * txtA.length));
      c.fillStyle = pal.text; c.font = "500 " + Math.max(8, Math.round(w * 0.04)) + "px " + pal.font;
      c.textAlign = "left"; c.textBaseline = "middle";
      c.fillText("✦  " + visA, apx + 10, h / 2);
      rrect(c, apx + apw - 26, apy + aph / 2 - 9, 18, 18, 5); c.fillStyle = pal.primary; c.fill();

    } else if (id === "ai-stream") {
      var asw = w * 0.78, ash = h * 0.68, asx = (w - asw) / 2, asy = (h - ash) / 2;
      drawCardSurface(c, asx, asy, asw, ash, rad, pal, sh * 0.6);
      var widthsS = [0.76, 0.84, 0.62, 0.70];
      for (var si3 = 0; si3 < widthsS.length; si3++) {
        var su = clamp((u - si3 * 0.16) / 0.35, 0, 1);
        rrect(c, asx + 12, asy + 14 + si3 * 13, (asw - 24) * widthsS[si3] * su, 6, 3);
        c.fillStyle = si3 === 0 ? pal.primary : pal.surf2; c.fill();
      }

    } else if (id === "ai-nodes") {
      var nodes = [[0.2, 0.5], [0.5, 0.28], [0.5, 0.72], [0.8, 0.5]];
      var edges = [[0, 1], [0, 2], [1, 3], [2, 3]];
      edges.forEach(function (e, ei) {
        var a = nodes[e[0]], b = nodes[e[1]];
        c.strokeStyle = rgba(pal.primary, 0.4); c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(a[0] * w, a[1] * h); c.lineTo(b[0] * w, b[1] * h); c.stroke();
        var puN = (tSec * 1.1 + ei * 0.25) % 1;
        c.fillStyle = "#FFFFFF"; c.beginPath();
        c.arc(lerp(a[0] * w, b[0] * w, puN), lerp(a[1] * h, b[1] * h, puN), 2.5, 0, Math.PI * 2); c.fill();
      });
      nodes.forEach(function (n, ni) {
        drawCardSurface(c, n[0] * w - 13, n[1] * h - 10, 26, 20, 6, pal, sh * 0.3);
        c.fillStyle = ni === 3 ? "#22C55E" : pal.primary;
        c.beginPath(); c.arc(n[0] * w, n[1] * h, 3.5, 0, Math.PI * 2); c.fill();
      });

    } else if (id === "ai-wave") {
      var barsW = 11, gapW = 5, bwW = (w * 0.66 - gapW * (barsW - 1)) / barsW;
      var oxW = (w - (barsW * bwW + (barsW - 1) * gapW)) / 2;
      for (var wi0 = 0; wi0 < barsW; wi0++) {
        var amp = 0.22 + 0.68 * Math.abs(Math.sin(tSec * 4.5 + wi0 * 0.65)) * Math.sin((wi0 + 0.5) / barsW * Math.PI);
        var bhW = h * 0.62 * amp;
        rrect(c, oxW + wi0 * (bwW + gapW), (h - bhW) / 2, bwW, bhW, bwW / 2);
        c.fillStyle = wi0 === 5 ? "#FFFFFF" : pal.primary; c.fill();
      }

    } else if (id === "ai-scan") {
      var scw = w * 0.72, sch = h * 0.68, scx = (w - scw) / 2, scy = (h - sch) / 2;
      drawCardSurface(c, scx, scy, scw, sch, rad, pal, sh * 0.5);
      for (var li2 = 0; li2 < 4; li2++) {
        rrect(c, scx + 12, scy + 12 + li2 * 13, scw - 24, 6, 3); c.fillStyle = pal.surf2; c.fill();
      }
      var scanY = lerp(scy + 6, scy + sch - 6, (Math.sin(tSec * 3) + 1) / 2);
      c.shadowColor = pal.primary; c.shadowBlur = 10;
      c.strokeStyle = pal.primary; c.lineWidth = 2;
      c.beginPath(); c.moveTo(scx + 4, scanY); c.lineTo(scx + scw - 4, scanY); c.stroke();
      c.shadowBlur = 0;

    } else if (id === "cta-pricing") {
      for (var pi0 = 0; pi0 < 3; pi0++) {
        var puP = MF.saas.evaluateProgress(settings || {}, clamp((u - pi0 * 0.1) / 0.6, 0, 1));
        var cwP = w * 0.24, chP = h * (pi0 === 1 ? 0.66 : 0.54);
        var cxP = w * 0.12 + pi0 * (cwP + w * 0.02);
        var cyP = (h - chP) / 2 + lerp(18, 0, puP);
        c.save(); c.globalAlpha = clamp(puP * 1.4, 0, 1);
        drawCardSurface(c, cxP, cyP, cwP, chP, rad * 0.7, pal, pi0 === 1 ? sh : sh * 0.3);
        if (pi0 === 1) { rrect(c, cxP + 4, cyP + 5, cwP - 8, 8, 3); c.fillStyle = pal.primary; c.fill(); }
        rrect(c, cxP + 5, cyP + chP - 15, cwP - 10, 9, 3); c.fillStyle = pi0 === 1 ? pal.primary : pal.surf2; c.fill();
        c.restore();
      }

    } else if (id === "cta-hero") {
      c.globalAlpha = clamp(u * 2.2, 0, 1);
      c.fillStyle = pal.text; c.font = "800 " + Math.max(12, Math.round(w * 0.082)) + "px " + pal.font;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(String(ctrl.headline || "Ship 10x Faster").slice(0, 18), w / 2, h * 0.38 + lerp(12, 0, p));
      var bwH = w * 0.44, bhH = h * 0.24;
      rrect(c, (w - bwH) / 2, h * 0.56 + lerp(14, 0, p), bwH, bhH, bhH * 0.38);
      c.fillStyle = pal.primary; c.fill();
      c.fillStyle = "#FFFFFF"; c.font = "600 " + Math.max(8, Math.round(w * 0.042)) + "px " + pal.font;
      c.fillText("Get Started →", w / 2, h * 0.56 + bhH / 2 + lerp(14, 0, p));

    } else if (id === "cta-marquee") {
      var logos = ["LINEAR", "STRIPE", "VERCEL", "LOOM", "FIGMA"];
      var stepM = w * 0.36;
      var shiftM = (tSec * 42) % (logos.length * stepM);
      c.font = "700 " + Math.max(9, Math.round(w * 0.052)) + "px " + pal.mono;
      c.textAlign = "center"; c.textBaseline = "middle";
      for (var mi = -1; mi < logos.length + 2; mi++) {
        var lxM = mi * stepM - shiftM;
        if (lxM < -stepM || lxM > w + stepM) { continue; }
        rrect(c, lxM - stepM * 0.38, h * 0.35, stepM * 0.76, h * 0.30, 6);
        c.fillStyle = pal.surf2; c.fill();
        c.fillStyle = pal.dim; c.fillText(logos[((mi % logos.length) + logos.length) % logos.length], lxM, h * 0.50);
      }

    } else if (id === "cta-testimonial") {
      var qw = w * 0.78, qh = h * 0.62, qx = (w - qw) / 2, qy = (h - qh) / 2 + lerp(14, 0, p);
      c.globalAlpha = clamp(u * 2.2, 0, 1);
      drawCardSurface(c, qx, qy, qw, qh, rad, pal, sh);
      c.fillStyle = "#F59E0B"; c.font = "700 " + Math.max(8, Math.round(w * 0.046)) + "px " + pal.font;
      c.textAlign = "left"; c.fillText("★★★★★", qx + 12, qy + 18);
      rrect(c, qx + 12, qy + 26, qw - 24, 6, 3); c.fillStyle = pal.text; c.fill();
      rrect(c, qx + 12, qy + 36, qw * 0.62, 6, 3); c.fillStyle = pal.surf2; c.fill();
      c.fillStyle = pal.primary; c.beginPath(); c.arc(qx + 18, qy + qh - 14, 6, 0, Math.PI * 2); c.fill();

    } else if (id === "cta-qr") {
      var qsz = Math.min(w, h) * 0.56;
      var qx0 = (w - qsz) / 2, qy0 = (h - qsz) / 2;
      c.save(); c.translate(w / 2, h / 2); c.scale(lerp(0.8, 1, p), lerp(0.8, 1, p));
      drawCardSurface(c, -qsz / 2, -qsz / 2, qsz, qsz, rad * 0.7, pal, sh);
      var mN = 5, cs = (qsz - 14) / mN;
      for (var qr = 0; qr < mN; qr++) {
        for (var qc = 0; qc < mN; qc++) {
          if ((qr + qc) % 2 === 0 || (qr === 0 && qc === 0) || (qr === 4 && qc === 4)) {
            c.fillStyle = (qr === 2 && qc === 2) ? pal.primary : pal.text;
            c.fillRect(-qsz / 2 + 7 + qc * cs + 1, -qsz / 2 + 7 + qr * cs + 1, cs - 2, cs - 2);
          }
        }
      }
      c.restore();

    } else if (id === "cta-lockup") {
      var rL = Math.min(w, h) * 0.16;
      var scL = lerp(0.5, 1, p);
      c.translate(w / 2, h / 2); c.scale(scL, scL);
      rrect(c, -w * 0.28, -rL, rL * 2, rL * 2, rL * 0.5); c.fillStyle = pal.primary; c.fill();
      c.fillStyle = pal.text; c.font = "800 " + Math.max(12, Math.round(w * 0.082)) + "px " + pal.font;
      c.textAlign = "left"; c.textBaseline = "middle";
      c.fillText("MotionForge", -w * 0.28 + rL * 2 + 10, 0);

    } else if (id === "code-editor") {
      var ew = w * 0.80, eh = h * 0.70, ex = (w - ew) / 2, ey = (h - eh) / 2;
      drawCardSurface(c, ex, ey, ew, eh, rad, pal, sh * 0.6);
      var codeLines = [
        { c: pal.primary, w: 0.45 },
        { c: "#38BDF8", w: 0.68 },
        { c: "#22C55E", w: 0.52 },
        { c: pal.dim, w: 0.36 }
      ];
      for (var ci2 = 0; ci2 < codeLines.length; ci2++) {
        var cu = clamp((u - ci2 * 0.14) / 0.38, 0, 1);
        rrect(c, ex + 12 + (ci2 > 0 && ci2 < 3 ? 10 : 0), ey + 14 + ci2 * 13, (ew - 34) * codeLines[ci2].w * cu, 6, 2.5);
        c.fillStyle = codeLines[ci2].c; c.fill();
      }

    } else if (id === "code-diff") {
      var dwD = w * 0.80, dhD = h * 0.68, dxD = (w - dwD) / 2, dyD = (h - dhD) / 2;
      drawCardSurface(c, dxD, dyD, dwD, dhD, rad, pal, sh * 0.6);
      rrect(c, dxD + 8, dyD + 14, (dwD - 16) * clamp(u * 2, 0, 1), 15, 3);
      c.fillStyle = "rgba(239,68,68,0.24)"; c.fill();
      rrect(c, dxD + 8, dyD + 34, (dwD - 16) * clamp((u - 0.2) * 2, 0, 1), 15, 3);
      c.fillStyle = "rgba(34,197,94,0.28)"; c.fill();
      c.fillStyle = "#EF4444"; c.font = "700 " + Math.max(7, Math.round(w * 0.036)) + "px " + pal.mono;
      c.textAlign = "left"; c.fillText("- legacyEase()", dxD + 14, dyD + 24);
      c.fillStyle = "#22C55E"; c.fillText("+ springPhysics()", dxD + 14, dyD + 44);

    } else if (id === "code-terminal") {
      var twT = w * 0.80, thT = h * 0.66, txT = (w - twT) / 2, tyT = (h - thT) / 2;
      drawCardSurface(c, txT, tyT, twT, thT, rad, pal, sh * 0.6);
      c.fillStyle = "#22C55E"; c.font = "600 " + Math.max(7, Math.round(w * 0.036)) + "px " + pal.mono;
      c.textAlign = "left"; c.fillText("$ npx deploy --prod", txT + 10, tyT + 18);
      rrect(c, txT + 10, tyT + 28, (twT - 20) * clamp(p, 0.05, 1), 6, 3); c.fillStyle = pal.primary; c.fill();
      if (u > 0.65) {
        c.fillStyle = "#22C55E"; c.fillText("✓ Live in 1.2s", txT + 10, tyT + 48);
      }

    } else if (id === "code-edge") {
      var ptsE = [[0.18, 0.52], [0.46, 0.30], [0.76, 0.42], [0.62, 0.72]];
      for (var ei0 = 0; ei0 < ptsE.length; ei0++) {
        var aE = ptsE[ei0], bE = ptsE[(ei0 + 1) % ptsE.length];
        c.strokeStyle = rgba(pal.primary, 0.38); c.lineWidth = 1.4;
        c.beginPath(); c.moveTo(aE[0] * w, aE[1] * h); c.lineTo(bE[0] * w, bE[1] * h); c.stroke();
        c.fillStyle = pal.primary; c.beginPath(); c.arc(aE[0] * w, aE[1] * h, 4, 0, Math.PI * 2); c.fill();
      }
      var pulseE = (tSec * 1.4) % 1;
      c.strokeStyle = rgba(pal.primary, 1 - pulseE); c.lineWidth = 1.5;
      c.beginPath(); c.arc(ptsE[1][0] * w, ptsE[1][1] * h, 4 + pulseE * 14, 0, Math.PI * 2); c.stroke();

    } else if (id === "collab-cursors") {
      var cursors = [
        { name: "Alex", col: pal.primary, x0: 0.2, y0: 0.7, x1: 0.46, y1: 0.36 },
        { name: "Maya", col: "#22C55E", x0: 0.82, y0: 0.72, x1: 0.64, y1: 0.56 }
      ];
      cursors.forEach(function (cr) {
        var cxC = lerp(cr.x0, cr.x1, p) * w, cyC = lerp(cr.y0, cr.y1, p) * h;
        drawCursorIcon(c, cxC, cyC, w / 250, pal, "mac-arrow");
        rrect(c, cxC + 8, cyC + 8, 34, 14, 4); c.fillStyle = cr.col; c.fill();
        c.fillStyle = "#FFFFFF"; c.font = "600 8px " + pal.font; c.textAlign = "center"; c.textBaseline = "middle";
        c.fillText(cr.name, cxC + 25, cyC + 15);
      });

    } else if (id === "collab-comment") {
      var cwC = w * 0.72, chC = h * 0.44;
      c.translate(w / 2, h / 2 + lerp(14, 0, p)); c.scale(lerp(0.86, 1, p), lerp(0.86, 1, p));
      drawCardSurface(c, -cwC / 2, -chC / 2, cwC, chC, rad, pal, sh);
      c.fillStyle = pal.primary; c.beginPath(); c.arc(-cwC / 2 + 16, 0, 7, 0, Math.PI * 2); c.fill();
      c.fillStyle = pal.text; c.font = "600 " + Math.max(8, Math.round(w * 0.04)) + "px " + pal.font;
      c.textAlign = "left"; c.textBaseline = "middle";
      c.fillText("Looks crisp — ship it!", -cwC / 2 + 28, 0);

    } else if (id === "collab-avatars") {
      var colsA = [pal.primary, "#38BDF8", "#22C55E", "#F59E0B"];
      for (var ai = 0; ai < colsA.length; ai++) {
        var ap = MF.saas.evaluateProgress(settings || {}, clamp((u - ai * 0.12) / 0.5, 0, 1));
        var axA = w * 0.30 + ai * (w * 0.12);
        c.save(); c.translate(axA, h / 2); c.scale(ap, ap);
        c.beginPath(); c.arc(0, 0, Math.min(w, h) * 0.16, 0, Math.PI * 2);
        c.fillStyle = colsA[ai]; c.fill();
        c.lineWidth = 2; c.strokeStyle = pal.bg; c.stroke();
        c.restore();
      }

    } else if (id === "collab-kanban") {
      var kCols = 3, kwK = w * 0.24, khK = h * 0.68;
      for (var kc = 0; kc < kCols; kc++) {
        var kxK = w * 0.11 + kc * (kwK + w * 0.03);
        drawCardSurface(c, kxK, h * 0.16, kwK, khK, rad * 0.6, pal, 0);
      }
      var cardX = lerp(w * 0.13, w * 0.13 + (kwK + w * 0.03), p);
      var liftK = Math.sin(clamp(u, 0, 1) * Math.PI) * 6;
      drawCardSurface(c, cardX, h * 0.28 - liftK, kwK - w * 0.04, h * 0.22, 4, pal, sh);
      rrect(c, cardX + 4, h * 0.33 - liftK, kwK * 0.5, 4, 2); c.fillStyle = pal.primary; c.fill();

    } else if (id === "collab-calendar") {
      var calW = w * 0.76, calH = h * 0.68, calX = (w - calW) / 2, calY = (h - calH) / 2;
      drawCardSurface(c, calX, calY, calW, calH, rad, pal, sh * 0.5);
      for (var rowC = 0; rowC < 3; rowC++) {
        c.strokeStyle = pal.border; c.beginPath();
        c.moveTo(calX + 8, calY + 16 + rowC * 16); c.lineTo(calX + calW - 8, calY + 16 + rowC * 16); c.stroke();
      }
      rrect(c, calX + 12, calY + 18, (calW - 24) * 0.72 * clamp(p, 0.1, 1), 12, 4);
      c.fillStyle = pal.primary; c.fill();
      rrect(c, calX + 26, calY + 34, (calW - 38) * 0.65 * clamp(p, 0.1, 1), 12, 4);
      c.fillStyle = "#22C55E"; c.fill();

    } else if (id === "bg-glass-prism") {
      var ribs = clamp(Math.round(ctrl.ribCount || 11), 5, 18);
      var driftG = (Number(ctrl.driftSpeed) || 1) * tSec;
      var opaG = clamp(Number(ctrl.auraOpacity != null ? ctrl.auraOpacity : 0.55), 0.15, 0.9);
      var ribW = w / ribs;
      for (var ri = 0; ri < ribs; ri++) {
        var rxG = ri * ribW;
        var wave = 0.5 + 0.5 * Math.sin(ri * 0.75 + driftG * 1.6);
        var gradR = c.createLinearGradient(rxG, 0, rxG + ribW, 0);
        gradR.addColorStop(0, "rgba(255,255,255,0)");
        gradR.addColorStop(0.35, rgba(ri % 2 === 0 ? pal.primary : pal.secondary, opaG * 0.36 * wave));
        gradR.addColorStop(0.55, "rgba(255,255,255," + (0.14 * opaG * wave).toFixed(3) + ")");
        gradR.addColorStop(1, "rgba(255,255,255,0)");
        c.fillStyle = gradR;
        c.fillRect(rxG, 0, ribW, h);
        c.strokeStyle = "rgba(255,255,255," + (0.08 * opaG).toFixed(3) + ")";
        c.lineWidth = 1;
        c.beginPath(); c.moveTo(rxG + 0.5, 0); c.lineTo(rxG + 0.5, h); c.stroke();
      }

    } else if (id === "bg-particle-bokeh") {
      var countP = clamp(Math.round(ctrl.particleCount || 22), 10, 40);
      var spdP = Number(ctrl.driftSpeed) || 1;
      var opaP = clamp(Number(ctrl.auraOpacity != null ? ctrl.auraOpacity : 0.65), 0.2, 0.95);
      for (var pi = 0; pi < countP; pi++) {
        var seed = (pi + 1) * 37.7;
        var pxP = ((Math.sin(seed) * 0.5 + 0.5) * w + tSec * spdP * (8 + (pi % 5) * 4)) % (w + 24) - 12;
        var pyP = ((Math.cos(seed * 1.3) * 0.5 + 0.5) * h - tSec * spdP * (5 + (pi % 4) * 3) + h * 10) % (h + 24) - 12;
        var prP = 2 + (pi % 4) * (w * 0.012);
        var pg = c.createRadialGradient(pxP, pyP, 0, pxP, pyP, prP * 2.2);
        var pCol = pi % 3 === 0 ? pal.secondary : pal.primary;
        pg.addColorStop(0, rgba(pCol, opaP * 0.72));
        pg.addColorStop(0.5, rgba(pCol, opaP * 0.22));
        pg.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = pg;
        c.beginPath(); c.arc(pxP, pyP, prP * 2.2, 0, Math.PI * 2); c.fill();
      }

    } else if (id === "bg-wave-contour") {
      var lCount = clamp(Math.round(ctrl.lineCount || 10), 5, 16);
      var wAmp = (Number(ctrl.waveAmp) || 22) * (h / 180);
      var wSpd = Number(ctrl.driftSpeed) || 1;
      for (var li = 0; li < lCount; li++) {
        var baseY = (li + 1) / (lCount + 1) * h;
        c.beginPath();
        for (var xi = 0; xi <= 32; xi++) {
          var ux = xi / 32;
          var wy = baseY + Math.sin(ux * 5.2 + tSec * wSpd * 1.4 + li * 0.55) * wAmp * 0.45
            + Math.cos(ux * 2.8 - tSec * wSpd * 0.9 + li * 0.3) * wAmp * 0.25;
          if (xi === 0) { c.moveTo(ux * w, wy); } else { c.lineTo(ux * w, wy); }
        }
        c.strokeStyle = rgba(li % 2 === 0 ? pal.primary : pal.secondary, 0.22 + (li / lCount) * 0.36);
        c.lineWidth = li === Math.floor(lCount / 2) ? 1.5 : 1;
        c.stroke();
      }

    } else if (id === "bg-studio-checker") {
      var frW = w * 0.82, frH = h * 0.74;
      var fx = (w - frW) / 2, fy = (h - frH) / 2;
      var scB = lerp(0.94, 1, p);
      c.translate(w / 2, h / 2); c.scale(scB, scB); c.translate(-w / 2, -h / 2);
      var gPal = Object.assign({}, pal, { glass: true, surf: rgba(pal.light ? "#FFFFFF" : pal.bg, clamp(Number(ctrl.auraOpacity || 0.42), 0.12, 0.85)) });
      drawCardSurface(c, fx, fy, frW, frH, rad, gPal, sh * 0.7);
      c.fillStyle = pal.dim; c.font = "500 " + Math.max(8, Math.round(w * 0.036)) + "px " + pal.mono;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText("ALPHA GLASS STAGE", w / 2, h / 2);

    } else if (id === "tr-glass-wipe") {
      var dirW = ctrl.direction || "left-to-right";
      var fOpa = clamp(Number(ctrl.frostOpacity != null ? ctrl.frostOpacity : 0.62), 0.2, 0.95);
      /* Scene A & Scene B preview blocks */
      drawCardSurface(c, w * 0.14, h * 0.22, w * 0.72, h * 0.56, rad, pal, 0);
      c.fillStyle = pal.dim; c.font = "600 " + Math.max(8, Math.round(w * 0.04)) + "px " + pal.font;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(p < 0.5 ? "SCENE A" : "SCENE B", w / 2, h / 2);

      var sheetW = w * 0.42;
      var posW = dirW === "right-to-left" ? lerp(w + sheetW * 0.4, -sheetW * 1.1, p) : lerp(-sheetW * 1.1, w + sheetW * 0.4, p);
      c.save();
      if (dirW === "bottom-up") {
        var posH = lerp(h + h * 0.3, -h * 0.65, p);
        var vgW = c.createLinearGradient(0, posH, 0, posH + h * 0.5);
        vgW.addColorStop(0, rgba(pal.primary, fOpa * 0.75));
        vgW.addColorStop(0.5, "rgba(255,255,255," + (fOpa * 0.42).toFixed(3) + ")");
        vgW.addColorStop(1, "rgba(255,255,255,0)");
        c.fillStyle = vgW; c.fillRect(0, posH, w, h * 0.5);
        c.fillStyle = pal.primary; c.fillRect(0, posH, w, 2);
      } else {
        var hgW = c.createLinearGradient(posW, 0, posW + sheetW, 0);
        hgW.addColorStop(0, "rgba(255,255,255,0)");
        hgW.addColorStop(0.45, "rgba(255,255,255," + (fOpa * 0.36).toFixed(3) + ")");
        hgW.addColorStop(0.85, rgba(pal.primary, fOpa * 0.65));
        hgW.addColorStop(1, "rgba(255,255,255,0)");
        c.fillStyle = hgW; c.fillRect(posW, 0, sheetW, h);
        c.strokeStyle = "rgba(255,255,255,0.8)"; c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(posW + sheetW * 0.85, 0); c.lineTo(posW + sheetW * 0.85, h); c.stroke();
      }
      c.restore();

    } else if (id === "tr-iris-spotlight") {
      var ox = (Number(ctrl.originX || 50) / 100) * w;
      var oy = (Number(ctrl.originY || 50) / 100) * h;
      var maxR = Math.hypot(w, h) * 0.65;
      var curR = Math.max(4, maxR * p);
      c.save();
      c.beginPath(); c.arc(ox, oy, curR, 0, Math.PI * 2); c.clip();
      var irG = c.createLinearGradient(0, 0, w, h);
      irG.addColorStop(0, rgba(pal.primary, 0.35));
      irG.addColorStop(1, rgba(pal.secondary, 0.25));
      c.fillStyle = irG; c.fillRect(0, 0, w, h);
      drawCardSurface(c, w * 0.22, h * 0.26, w * 0.56, h * 0.48, rad, pal, 0);
      c.restore();
      if (ctrl.ringGlow !== false) {
        c.strokeStyle = pal.primary; c.lineWidth = 2;
        c.beginPath(); c.arc(ox, oy, curR, 0, Math.PI * 2); c.stroke();
      }

    } else if (id === "tr-blinds-slat") {
      var slats = clamp(Math.round(ctrl.slatCount || 8), 4, 14);
      var slW = w / slats;
      for (var si = 0; si < slats; si++) {
        var sp = clamp((p * 1.45) - (si / slats) * 0.45, 0, 1);
        var openW = slW * (1 - sp);
        if (openW > 0.5) {
          c.fillStyle = rgba(si % 2 === 0 ? pal.primary : pal.secondary, 0.28 + 0.35 * (1 - sp));
          c.fillRect(si * slW, 0, openW, h);
          c.strokeStyle = "rgba(255,255,255,0.22)";
          c.strokeRect(si * slW + 0.5, 0.5, Math.max(1, openW - 1), h - 1);
        }
      }

    } else if (id === "tr-liquid-morph") {
      var bulge = (Number(ctrl.curveDepth || 35) / 100) * w * Math.sin(p * Math.PI);
      var edgeX = ctrl.direction === "right-to-left" ? lerp(w, 0, p) : lerp(0, w, p);
      c.beginPath();
      if (ctrl.direction === "right-to-left") {
        c.moveTo(w, 0); c.lineTo(edgeX, 0);
        c.quadraticCurveTo(edgeX - bulge, h * 0.5, edgeX, h);
        c.lineTo(w, h);
      } else {
        c.moveTo(0, 0); c.lineTo(edgeX, 0);
        c.quadraticCurveTo(edgeX + bulge, h * 0.5, edgeX, h);
        c.lineTo(0, h);
      }
      c.closePath();
      var lgM = c.createLinearGradient(0, 0, w, h);
      lgM.addColorStop(0, rgba(pal.primary, 0.72));
      lgM.addColorStop(1, rgba(pal.secondary, 0.58));
      c.fillStyle = lgM; c.fill();
      c.strokeStyle = "rgba(255,255,255,0.45)"; c.lineWidth = 1.5; c.stroke();

    } else if (id === "tr-zoom-portal") {
      var zDepth = (Number(ctrl.zoomDepth || 220) / 100);
      var zSc = lerp(0.55, zDepth, p);
      c.save();
      c.translate(w / 2, h / 2); c.scale(zSc, zSc);
      c.globalAlpha = clamp(1 - Math.abs(p - 0.5) * 1.4, 0.15, 1);
      drawCardSurface(c, -w * 0.28, -h * 0.28, w * 0.56, h * 0.56, rad, pal, 0);
      c.restore();
      if (ctrl.streakLines !== false) {
        c.strokeStyle = rgba(pal.primary, 0.45 * Math.sin(p * Math.PI));
        c.lineWidth = 1.2;
        for (var stI = 0; stI < 12; stI++) {
          var ang = (stI / 12) * Math.PI * 2;
          c.beginPath();
          c.moveTo(w / 2 + Math.cos(ang) * w * 0.18, h / 2 + Math.sin(ang) * h * 0.18);
          c.lineTo(w / 2 + Math.cos(ang) * w * 0.52, h / 2 + Math.sin(ang) * h * 0.52);
          c.stroke();
        }
      }

    } else if (id === "tr-glitch-slice") {
      var slN = clamp(Math.round(ctrl.slices || 7), 4, 14);
      var rgbSp = (Number(ctrl.rgbSplit || 8) / 2) * Math.sin(p * Math.PI);
      var bandH = h / slN;
      for (var giS = 0; giS < slN; giS++) {
        var jitter = Math.sin(giS * 7.3 + p * 18) * w * 0.12 * Math.sin(p * Math.PI);
        c.fillStyle = rgba("#38BDF8", 0.35);
        c.fillRect(w * 0.14 + jitter - rgbSp, giS * bandH + 2, w * 0.72, Math.max(2, bandH - 4));
        c.fillStyle = rgba("#F43F5E", 0.35);
        c.fillRect(w * 0.14 + jitter + rgbSp, giS * bandH + 2, w * 0.72, Math.max(2, bandH - 4));
        c.fillStyle = pal.surf;
        c.fillRect(w * 0.14 + jitter, giS * bandH + 2, w * 0.72, Math.max(2, bandH - 4));
      }

    } else if (id === "tr-shutter-split") {
      var gapS = h * 0.52 * p;
      c.fillStyle = rgba(pal.primary, 0.25);
      c.fillRect(w * 0.15, h * 0.2, w * 0.7, h * 0.6);
      /* Top & Bottom frosted blades parting */
      c.fillStyle = pal.surf;
      c.fillRect(0, 0, w, Math.max(0, h * 0.5 - gapS));
      c.fillRect(0, Math.min(h, h * 0.5 + gapS), w, Math.max(0, h * 0.5 - gapS));
      if (ctrl.edgeGlow !== false && gapS < h * 0.48) {
        c.fillStyle = pal.primary;
        c.fillRect(0, h * 0.5 - gapS - 1.5, w, 2);
        c.fillRect(0, h * 0.5 + gapS - 0.5, w, 2);
      }

    } else if (id === "tr-card-flip-3d") {
      var flipDeg = lerp(-180, 0, p);
      var cosF = Math.cos(flipDeg * Math.PI / 180);
      var cwF = w * 0.64, chF = h * 0.58;
      c.save();
      c.translate(w / 2, h / 2);
      if (ctrl.axis === "vertical") { c.scale(1, Math.max(0.06, Math.abs(cosF))); }
      else { c.scale(Math.max(0.06, Math.abs(cosF)), 1); }
      drawCardSurface(c, -cwF / 2, -chF / 2, cwF, chF, rad, pal, sh * 0.6);
      c.fillStyle = cosF < 0 ? pal.secondary : pal.primary;
      rrect(c, -cwF * 0.34, -chF * 0.2, cwF * 0.68, chF * 0.14, 3); c.fill();
      c.fillStyle = pal.text; c.font = "600 " + Math.max(8, Math.round(w * 0.042)) + "px " + pal.font;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(cosF < 0 ? "FRONT VIEW" : "NEXT VIEW", 0, chF * 0.14);
      c.restore();

    } else if (id === "tr-fade-blur-dissolve") {
      var peak = Math.sin(p * Math.PI);
      var zoomB = 1 + (Number(ctrl.scaleBump || 6) / 100) * peak;
      c.save();
      c.translate(w / 2, h / 2); c.scale(zoomB, zoomB);
      c.globalAlpha = clamp(1 - peak * 0.45, 0.2, 1);
      drawCardSurface(c, -w * 0.32, -h * 0.28, w * 0.64, h * 0.56, rad, pal, sh + peak * 24);
      c.fillStyle = pal.text; c.font = "600 " + Math.max(8, Math.round(w * 0.042)) + "px " + pal.font;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(p < 0.5 ? "FOCUS A" : "FOCUS B", 0, 0);
      c.restore();

    } else if (id === "tr-grid-mosaic") {
      var colsM = clamp(Math.round(ctrl.cols || 5), 3, 8);
      var rowsM = clamp(Math.round(ctrl.rows || 3), 2, 5);
      var twM = (w - 16) / colsM, thM = (h - 16) / rowsM;
      for (var rm = 0; rm < rowsM; rm++) {
        for (var cm = 0; cm < colsM; cm++) {
          var diag = (rm + cm) / Math.max(1, rowsM + colsM - 2);
          var tpM = clamp((p * 1.5) - diag * 0.5, 0, 1);
          var scM = lerp(0.05, 1, tpM);
          var cxM = 8 + cm * twM + twM / 2;
          var cyM = 8 + rm * thM + thM / 2;
          c.save();
          c.translate(cxM, cyM); c.scale(scM, scM);
          rrect(c, -twM * 0.44, -thM * 0.44, twM * 0.88, thM * 0.88, 3);
          c.fillStyle = rgba((rm + cm) % 2 === 0 ? pal.primary : pal.secondary, 0.25 + 0.55 * tpM);
          c.fill();
          c.strokeStyle = "rgba(255,255,255,0.22)"; c.lineWidth = 1; c.stroke();
          c.restore();
        }
      }

    } else if (id === "sfx-wave") {
      var kindSfx = preset.sfxKind || "pop";
      var cardW = w * 0.86, cardH = h * 0.62;
      var sx0 = (w - cardW) / 2, sy0 = (h - cardH) / 2;
      drawCardSurface(c, sx0, sy0, cardW, cardH, rad, pal, sh * 0.5);

      var bars = 26;
      var innerX = sx0 + 12, innerW = cardW - 24;
      var barW = Math.max(2, (innerW / bars) - 2);
      var midY = sy0 + cardH * 0.54;
      var maxAmp = cardH * 0.34;
      for (var bi = 0; bi < bars; bi++) {
        var bu = bi / (bars - 1);
        var env = 0.2;
        if (kindSfx === "whoosh") { env = Math.sin(bu * Math.PI); }
        else if (kindSfx === "pop" || kindSfx === "click") { env = Math.exp(-bu * 5.2); }
        else if (kindSfx === "subdrop") { env = Math.exp(-bu * 2.2) * (0.65 + 0.35 * Math.cos(bu * 18)); }
        else if (kindSfx === "sparkle" || kindSfx === "chord") { env = Math.sin(Math.min(1, bu * 1.4) * Math.PI) * (0.65 + 0.35 * Math.sin(bu * 26)); }
        else if (kindSfx === "tick") { env = (bi % 4 === 0 ? 1 : 0.16) * (1 - bu * 0.35); }
        else if (kindSfx === "glitch") { env = ((bi * 7) % 5) / 5 * Math.sin(bu * Math.PI); }
        var pulse = Math.abs(bu - u) < 0.08 ? 1.25 : 1;
        var bhS = Math.max(3, env * maxAmp * 2 * pulse * (0.75 + 0.25 * Math.sin(bi * 2.1 + tSec * 4)));
        c.fillStyle = bu <= u ? pal.primary : rgba(pal.text, 0.22);
        rrect(c, innerX + bi * (innerW / bars), midY - bhS / 2, barW, bhS, 1.5);
        c.fill();
      }
      /* Playhead needle */
      var needleX = innerX + u * innerW;
      c.strokeStyle = pal.secondary; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(needleX, sy0 + 8); c.lineTo(needleX, sy0 + cardH - 8); c.stroke();

      c.fillStyle = pal.dim;
      c.font = "600 " + Math.max(7, Math.round(w * 0.032)) + "px " + pal.mono;
      c.textAlign = "left"; c.textBaseline = "top";
      c.fillText((kindSfx.toUpperCase()) + " · " + (ctrl.pitchHz || 440) + "Hz", sx0 + 10, sy0 + 6);

    } else if (id && id.indexOf("mm-") === 0) {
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
      c.fillText((showAlpha ? "Alpha Transparent · " : "") + "Drop any of " + (allPresets ? allPresets.length : 136) + " templates", frameW / 2, frameH / 2);
    } else {
      for (var i = 0; i < visibleLayers.length; i++) {
        var L = visibleLayers[i];
        var preset = MF.saas.getPreset(L.presetId, allPresets);
        if (!preset) { continue; }
        var localT = timeSec - (Number(L.startTime) || 0);
        if (localT < 0) { continue; }
        var spMul = clamp((Number(L.settings && L.settings.speedPct) || 100) / 100, 0.25, 2.5);
        var dur = ((L.settings && L.settings.duration) || preset.defaultDuration || 0.8) / spMul;
        var u = phase(localT, dur, L.settings && L.settings.loop, L.settings && L.settings.loopMode, L.settings && L.settings.holdTime);
        if (!L.settings || (!L.settings.loop && L.settings.loopMode !== "ping-pong")) {
          u = clamp(localT / dur, 0, 1);
        }
        renderPreset(c, frameW, frameH, preset, L.settings, localT, { u: clamp(u, 0, 1), transparentBg: showAlpha || i > 0 });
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
