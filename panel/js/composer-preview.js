/*
 * MotionForge Composer: Advanced 60fps Canvas 2D Stage, Hover Thumbnail,
 * Slot Motion Curve, and Wingman Curve Renderer.
 *
 * Supports independent IN + Continuous FX + OUT slot rendering, full 2D/3D
 * transform physics (offsetX/Y/Z, scaleX/Y, rotateX/Y/Z, skewX, Gaussian blur,
 * posterizeFps, 5 easing modes + anticipation), and live editable stage mockups.
 */
(function (MF) {
  "use strict";

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  function rrect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawBackdrop(ctx, w, h, transparent) {
    if (transparent) {
      var sz = 10;
      for (var y = 0; y < h; y += sz) {
        for (var x = 0; x < w; x += sz) {
          ctx.fillStyle = ((x / sz + y / sz) % 2 === 0) ? "#191c24" : "#222632";
          ctx.fillRect(x, y, sz, sz);
        }
      }
      return;
    }
    var g = ctx.createRadialGradient(w * 0.5, h * 0.42, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    g.addColorStop(0, "#191d28");
    g.addColorStop(1, "#0d0f15");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(255,255,255,0.035)";
    ctx.lineWidth = 1;
    var step = w > 240 ? 28 : 18;
    ctx.beginPath();
    for (var gx = step; gx < w; gx += step) { ctx.moveTo(gx, 0); ctx.lineTo(gx, h); }
    for (var gy = step; gy < h; gy += step) { ctx.moveTo(0, gy); ctx.lineTo(w, gy); }
    ctx.stroke();
  }

  function renderSpecial(ctx, w, h, preset, tNorm, compact, accentColor) {
    var cx = w / 2, cy = h / 2;
    var u = clamp(tNorm, 0, 1);
    var easeOut = 1 - Math.pow(1 - u, 3);
    var id = preset.id;
    var ac = accentColor || "#818cf8";

    ctx.save();
    if (id === "ac-acc-burst-ring") {
      var rad = Math.min(w, h) * (0.12 + easeOut * 0.28);
      var alpha = clamp(1 - Math.max(0, u - 0.55) / 0.45, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = ac;
      ctx.lineWidth = compact ? 2 : 3;
      ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = compact ? 1.5 : 2.2;
      for (var i = 0; i < 10; i++) {
        var a = (i / 10) * Math.PI * 2;
        var r0 = rad * 0.72, r1 = rad * (1.15 + 0.15 * easeOut);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.stroke();
      }
    } else if (id === "ac-acc-sparkle-pop") {
      var pts = [[0, 0, 1], [-0.22, -0.18, 0.55], [0.24, 0.14, 0.65]];
      for (var s = 0; s < pts.length; s++) {
        var su = clamp((u - s * 0.1) / 0.75, 0, 1);
        var sc = Math.sin(su * Math.PI) * pts[s][2] * (compact ? 14 : 24);
        if (sc <= 0.5) { continue; }
        var sx = cx + pts[s][0] * w, sy = cy + pts[s][1] * h;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(su * 0.9);
        ctx.fillStyle = s === 0 ? "#c8ff1f" : (s === 1 ? "#38bdf8" : ac);
        ctx.beginPath();
        for (var k = 0; k < 8; k++) {
          var rr = k % 2 === 0 ? sc : sc * 0.28;
          var ang = (k / 8) * Math.PI * 2;
          if (k === 0) { ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr); }
          else { ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr); }
        }
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    } else if (id === "ac-acc-arrow-draw") {
      ctx.strokeStyle = ac;
      ctx.lineWidth = compact ? 2.2 : 3.4;
      ctx.lineCap = "round";
      var x0 = w * 0.24, y0 = h * 0.66, x1 = w * 0.72, y1 = h * 0.34;
      var qx = w * 0.44, qy = h * 0.28;
      var steps = Math.max(2, Math.floor(easeOut * 28));
      ctx.beginPath();
      for (var st = 0; st <= steps; st++) {
        var f = st / 28;
        var px = (1 - f) * (1 - f) * x0 + 2 * (1 - f) * f * qx + f * f * x1;
        var py = (1 - f) * (1 - f) * y0 + 2 * (1 - f) * f * qy + f * f * y1;
        if (st === 0) { ctx.moveTo(px, py); } else { ctx.lineTo(px, py); }
      }
      ctx.stroke();
      if (easeOut > 0.72) {
        ctx.beginPath();
        ctx.moveTo(x1 - 12, y1 - 2); ctx.lineTo(x1, y1); ctx.lineTo(x1 - 7, y1 + 11);
        ctx.stroke();
      }
    } else if (id === "ac-acc-check-draw") {
      var cr = Math.min(w, h) * 0.25;
      ctx.strokeStyle = "#22c55e";
      ctx.lineWidth = compact ? 2.5 : 4;
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.arc(cx, cy, cr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(easeOut * 1.2, 0, 1));
      ctx.stroke();
      var cu = clamp((u - 0.35) / 0.45, 0, 1);
      if (cu > 0) {
        ctx.beginPath();
        ctx.moveTo(cx - cr * 0.42, cy + cr * 0.02);
        ctx.lineTo(cx - cr * 0.42 + cr * 0.32 * Math.min(1, cu * 2), cy + cr * 0.02 + cr * 0.34 * Math.min(1, cu * 2));
        if (cu > 0.5) {
          var c2 = (cu - 0.5) * 2;
          ctx.lineTo(cx - cr * 0.1 + cr * 0.58 * c2, cy + cr * 0.36 - cr * 0.64 * c2);
        }
        ctx.stroke();
      }
    } else if (id === "ac-acc-lower-third") {
      var lx = w * 0.14, ly = h * 0.52;
      var bw = w * 0.68 * easeOut;
      ctx.fillStyle = ac;
      rrect(ctx, lx, ly - (compact ? 11 : 16), compact ? 4 : 6, compact ? 24 : 34, 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      rrect(ctx, lx + (compact ? 9 : 13), ly - (compact ? 10 : 14), bw * 0.72, compact ? 8 : 12, 3);
      ctx.fill();
      ctx.fillStyle = "rgba(148,163,184,0.75)";
      rrect(ctx, lx + (compact ? 9 : 13), ly + (compact ? 2 : 4), bw * 0.48, compact ? 6 : 9, 3);
      ctx.fill();
    } else if (id === "ac-acc-callout-pin") {
      var p1x = w * 0.32, p1y = h * 0.62, p2x = w * 0.5, p2y = h * 0.38, p3x = w * 0.76, p3y = h * 0.38;
      ctx.fillStyle = ac;
      ctx.beginPath(); ctx.arc(p1x, p1y, compact ? 4 : 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = ac; ctx.lineWidth = compact ? 1.6 : 2.2;
      ctx.beginPath(); ctx.moveTo(p1x, p1y);
      var seg1 = clamp(easeOut * 2, 0, 1);
      ctx.lineTo(p1x + (p2x - p1x) * seg1, p1y + (p2y - p1y) * seg1);
      if (easeOut > 0.5) {
        var seg2 = (easeOut - 0.5) * 2;
        ctx.lineTo(p2x + (p3x - p2x) * seg2, p2y);
      }
      ctx.stroke();
      if (easeOut > 0.7) {
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        rrect(ctx, p2x + 4, p2y - (compact ? 11 : 15), (p3x - p2x - 6), compact ? 7 : 10, 2);
        ctx.fill();
      }
    } else if (id === "ac-acc-speed-lines") {
      ctx.strokeStyle = "#f4f5f8";
      ctx.lineWidth = compact ? 1.4 : 2;
      for (var sl = 0; sl < 7; sl++) {
        var sy2 = h * (0.16 + sl * 0.11);
        var sx2 = -w * 0.2 + ((u * 1.4 + sl * 0.14) % 1.3) * w * 1.2;
        ctx.globalAlpha = 0.25 + (sl % 3) * 0.22;
        ctx.beginPath(); ctx.moveTo(sx2, sy2); ctx.lineTo(sx2 + w * 0.28, sy2); ctx.stroke();
      }
    } else if (id === "ac-acc-click-ripple") {
      for (var rp = 0; rp < 2; rp++) {
        var ru = clamp((u - rp * 0.18) / 0.8, 0, 1);
        ctx.globalAlpha = 1 - ru;
        ctx.strokeStyle = rp === 0 ? ac : "#38bdf8";
        ctx.lineWidth = compact ? 2 : 3;
        ctx.beginPath(); ctx.arc(cx, cy, ru * Math.min(w, h) * 0.36, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (id === "ac-cam-whip-pan") {
      var shift = Math.sin(u * Math.PI) * w * 0.45;
      ctx.fillStyle = ac;
      rrect(ctx, cx - w * 0.24 - shift, cy - h * 0.22, w * 0.48, h * 0.44, 8); ctx.fill();
      ctx.globalAlpha = 0.45 * Math.sin(u * Math.PI);
      ctx.fillStyle = "#ff3d9a";
      rrect(ctx, cx - w * 0.24 - shift + 10, cy - h * 0.22, w * 0.48, h * 0.44, 8); ctx.fill();
      ctx.fillStyle = "#38bdf8";
      rrect(ctx, cx - w * 0.24 - shift - 10, cy - h * 0.22, w * 0.48, h * 0.44, 8); ctx.fill();
    } else if (id === "ac-cam-optics-zoom") {
      var zf = 1 + Math.sin(u * Math.PI) * 0.55;
      ctx.translate(cx, cy); ctx.scale(zf, zf);
      ctx.strokeStyle = ac; ctx.lineWidth = 2;
      rrect(ctx, -w * 0.22, -h * 0.2, w * 0.44, h * 0.4, 10); ctx.stroke();
      ctx.fillStyle = "rgba(94,106,210,0.28)"; ctx.fill();
    } else if (id === "ac-cam-glitch-cut") {
      var gPow = Math.sin(u * Math.PI);
      for (var gs = 0; gs < 5; gs++) {
        var goff = (gs % 2 === 0 ? 1 : -1) * gPow * (compact ? 14 : 26);
        ctx.fillStyle = gs % 2 === 0 ? ac : "#38bdf8";
        ctx.fillRect(w * 0.2 + goff, h * (0.2 + gs * 0.12), w * 0.6, h * 0.08);
      }
    } else if (id === "ac-cam-luma-wipe") {
      var bands = 5;
      for (var b = 0; b < bands; b++) {
        var bu = clamp((u * 1.4) - b * 0.09, 0, 1);
        ctx.fillStyle = b % 2 === 0 ? ac : "#4f46e5";
        ctx.fillRect(0, (h / bands) * b, w * bu, h / bands + 1);
      }
    } else if (id === "ac-cam-film-flash") {
      var fl = Math.sin(u * Math.PI);
      var fg = ctx.createRadialGradient(cx, cy, 4, cx, cy, w * 0.65);
      fg.addColorStop(0, "rgba(255, 224, 130, " + (fl * 0.95) + ")");
      fg.addColorStop(0.55, "rgba(255, 122, 26, " + (fl * 0.6) + ")");
      fg.addColorStop(1, "rgba(11, 11, 15, 0)");
      ctx.fillStyle = fg; ctx.fillRect(0, 0, w, h);
    } else if (id === "ac-cam-split-curtain") {
      var open = easeOut * w * 0.55;
      ctx.fillStyle = ac;
      ctx.fillRect(0, 0, w / 2 - open * 0.85, h);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(w / 2 + open * 0.85, 0, w / 2, h);
    }
    ctx.restore();
  }

  function renderTextPreset(ctx, w, h, preset, f, u, compact, customHeadline, accentColor) {
    var word = compact ? "MOTION" : (customHeadline || "ANIMATION COMPOSER").toUpperCase();
    var chars = word.split("");
    var fontSize = compact ? 14 : Math.max(16, Math.min(26, Math.round(w / Math.max(10, word.length * 0.85))));
    ctx.save();
    ctx.font = "700 " + fontSize + "px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";

    var totalW = ctx.measureText(word).width;
    var tracking = preset.id === "ac-txt-tracking-snap" ? Math.abs(f) * (compact ? 10 : 18) : 0;
    var stepX = (totalW / Math.max(1, chars.length)) + tracking;
    var startX = w / 2 - (stepX * (chars.length - 1)) / 2;
    var cy = h / 2;

    if (preset.id === "ac-txt-typewriter") {
      var shown = Math.max(1, Math.round(clamp(u * 1.15, 0, 1) * chars.length));
      var txt = word.slice(0, shown);
      ctx.fillStyle = "#f4f5f8";
      ctx.fillText(txt, w / 2, cy);
      if (Math.floor(u * 12) % 2 === 0) {
        var tw = ctx.measureText(txt).width;
        ctx.fillStyle = accentColor || "#818cf8";
        ctx.fillRect(w / 2 + tw / 2 + 3, cy - fontSize * 0.5, 2.5, fontSize);
      }
      ctx.restore();
      return;
    }

    if (preset.id === "ac-txt-char-rise" || preset.id === "ac-txt-line-split") {
      ctx.beginPath();
      ctx.rect(0, cy - fontSize * 0.72, w, fontSize * 1.44);
      ctx.clip();
    }

    var glyphs = "X#9%K4M8@";
    for (var i = 0; i < chars.length; i++) {
      var cu = clamp((u - i * 0.022) / 0.58, 0, 1);
      var cf = MF.composer.evalOvershootOffset(cu, (preset.defaults && preset.defaults.overshoot) || 12);
      var ch = chars[i];
      if (preset.id === "ac-txt-glitch-decode" && cu < 0.75 && ch !== " ") {
        ch = glyphs[(i + Math.floor(u * 24)) % glyphs.length];
      }
      var x = startX + i * stepX;
      var dy = (preset.id === "ac-txt-tracking-snap" || preset.id === "ac-txt-kinetic-slam") ? 0 : cf * (compact ? 16 : 28);
      var sc = preset.id === "ac-txt-kinetic-slam" ? (1 + cf * 0.75) : (preset.id === "ac-txt-elastic-wave" ? (1 - cf * 0.35) : 1);
      var rot = preset.id === "ac-txt-ransom-12fps" ? ((i % 2 === 0 ? 1 : -1) * 0.08 * (1 + Math.abs(cf))) : 0;
      ctx.save();
      ctx.translate(x, cy + dy);
      ctx.rotate(rot);
      ctx.scale(sc, sc);
      ctx.globalAlpha = clamp(1 - Math.abs(cf) * 0.9, 0.08, 1);
      if (preset.id === "ac-txt-ransom-12fps" && ch !== " ") {
        ctx.fillStyle = i % 3 === 0 ? "#c8ff1f" : (i % 3 === 1 ? (accentColor || "#7a2bff") : "#f4f1ea");
        ctx.fillRect(-fontSize * 0.42, -fontSize * 0.58, fontSize * 0.84, fontSize * 1.16);
        ctx.fillStyle = i % 3 === 1 ? "#f4f1ea" : "#0b0b0f";
      } else {
        ctx.fillStyle = "#f4f5f8";
      }
      ctx.fillText(ch, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  function renderThumbnail(canvas, preset, timeSec) {
    if (!canvas || !preset) { return; }
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = canvas.clientWidth || 156;
    var h = canvas.clientHeight || 64;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    var ctx = canvas.getContext("2d");
    ctx.save();
    ctx.scale(dpr, dpr);
    drawBackdrop(ctx, w, h, false);

    var d = preset.defaults || {};
    var pFps = Number(d.posterizeFps) || 0;
    var tEff = pFps > 0 ? Math.floor((Number(timeSec) || 0) * pFps) / pFps : (Number(timeSec) || 0);
    var cycle = 1.6;
    var local = (tEff % cycle) / cycle;

    if (preset.kind === "accent" || preset.kind === "camera") {
      renderSpecial(ctx, w, h, preset, clamp(local * 1.25, 0, 1), true);
      ctx.restore();
      return;
    }

    if (preset.category === "text") {
      var tu = clamp(local / 0.68, 0, 1);
      var tf = MF.composer.evalCurveOffset(tu, d);
      renderTextPreset(ctx, w, h, preset, tf, tu, true);
      ctx.restore();
      return;
    }

    var cx = w / 2, cy = h / 2;
    var cw = w * 0.42, ch = h * 0.5;
    var dx = 0, dy = 0, sx = 1, sy = 1, rot = 0, alpha = 1, skewX = 0;

    if (preset.kind === "effect") {
      var tt = tEff;
      if (preset.id === "ac-fx-levitate") { dy = Math.sin(tt * 3.8) * 7; rot = Math.cos(tt * 3.8) * 0.04; }
      else if (preset.id === "ac-fx-wiggle-pos") { dx = Math.sin(tt * 6.5) * 6; dy = Math.cos(tt * 5.2) * 5; }
      else if (preset.id === "ac-fx-breathe") { sx = sy = 1 + Math.sin(tt * 3.2) * 0.1; }
      else if (preset.id === "ac-fx-pendulum") { rot = Math.sin(tt * 4.2) * 0.22; }
      else if (preset.id === "ac-fx-3d-hover") { skewX = Math.sin(tt * 3) * 0.16; sx = 1 - Math.abs(Math.sin(tt * 3)) * 0.12; }
      else if (preset.id === "ac-fx-pulse-beat") { var ph = (tt * 1.4) % 1; sx = sy = 1 + Math.exp(-ph * 8) * Math.sin(ph * Math.PI * 4) * 0.16; }
      else if (preset.id === "ac-fx-stopmotion-12") { dx = Math.sin(tt * 31) * 3; dy = Math.cos(tt * 23) * 2.5; rot = Math.sin(tt * 19) * 0.08; }
      else { dx = Math.sin(tt * 9) * 2; }
    } else {
      var u = clamp(local / 0.62, 0, 1);
      var f = MF.composer.evalCurveOffset(u, d);
      var dv = MF.composer.directionVector(d.direction || "up");
      var dist = (d.distance || 0) * 0.14;
      dx = (dv.dx * dist + (d.offsetX || 0) * 0.12) * f;
      dy = (dv.dy * dist + (d.offsetY || 0) * 0.12) * f;
      var scX = (d.scaleX != null ? d.scaleX : (d.scaleFrom != null ? d.scaleFrom : 100)) / 100;
      var scY = (d.scaleY != null ? d.scaleY : scX * 100) / 100;
      sx = 1 + (scX - 1) * f;
      sy = 1 + (scY - 1) * f;
      if (d.rotateY) { sx *= Math.max(0.08, Math.cos((d.rotateY * Math.PI / 180) * f)); skewX += f * 0.22; }
      if (d.rotateX) { sy *= Math.max(0.1, Math.cos((d.rotateX * Math.PI / 180) * f)); skewX += f * 0.16; }
      if (d.skewX) { skewX += (d.skewX * Math.PI / 180) * f; }
      rot = ((d.rotation || 0) * Math.PI / 180) * f;
      if (d.opacityFade !== false) { alpha = clamp(1 - Math.abs(f) * 0.88, 0.12, 1); }
    }

    ctx.save();
    ctx.translate(cx + dx, cy + dy);
    ctx.rotate(rot);
    if (skewX) { ctx.transform(1, 0, skewX, 1, 0, 0); }
    ctx.scale(sx, sy);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = preset.custom ? "#10b981" : (preset.threeD ? "#6366f1" : "#5e6ad2");
    rrect(ctx, -cw / 2, -ch / 2, cw, ch, 6);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    rrect(ctx, -cw * 0.32, -ch * 0.18, cw * 0.64, 4, 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    rrect(ctx, -cw * 0.32, ch * 0.08, cw * 0.42, 3, 1.5); ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  /* Helper: accumulate transform deltas for a single IN or OUT slot config */
  function accumulateSlotTransform(cfg, f, acc) {
    if (!cfg || Math.abs(f) < 0.0005) { return; }
    var dv = MF.composer.directionVector(cfg.direction || "up");
    var dist = (Number(cfg.distance) || 0) * 0.42;
    acc.dx += (dv.dx * dist + (Number(cfg.offsetX) || 0) * 0.35) * f;
    acc.dy += (dv.dy * dist + (Number(cfg.offsetY) || 0) * 0.35) * f;
    var zScale = 1 + ((Number(cfg.offsetZ) || 0) / 900) * f;
    var scX = (cfg.scaleX != null ? Number(cfg.scaleX) : (cfg.scaleFrom != null ? Number(cfg.scaleFrom) : 100)) / 100;
    var scY = (cfg.scaleY != null ? Number(cfg.scaleY) : scX * 100) / 100;
    acc.sx *= (1 + (scX - 1) * f) * Math.max(0.2, zScale);
    acc.sy *= (1 + (scY - 1) * f) * Math.max(0.2, zScale);
    acc.rot += ((Number(cfg.rotation) || 0) * Math.PI / 180) * f;
    if (cfg.rotateY) {
      var ryRad = (Number(cfg.rotateY) * Math.PI / 180) * f;
      acc.sx *= Math.max(0.05, Math.cos(ryRad));
      acc.skewX += Math.sin(ryRad) * 0.28;
    }
    if (cfg.rotateX) {
      var rxRad = (Number(cfg.rotateX) * Math.PI / 180) * f;
      acc.sy *= Math.max(0.06, Math.cos(rxRad));
      acc.skewX += Math.sin(rxRad) * 0.18;
    }
    if (cfg.skewX) {
      acc.skewX += ((Number(cfg.skewX) || 0) * Math.PI / 180) * f;
    }
    if (cfg.opacityFade !== false) {
      acc.alpha *= clamp(1 - Math.abs(f) * 0.94, 0.03, 1);
    }
    if (Number(cfg.blur) > 0) {
      acc.blur = Math.max(acc.blur, Number(cfg.blur) * 0.32 * Math.abs(f));
    }
  }

  /*
   * Renders the advanced live 60fps stage with independent IN + FX + OUT slots
   * and fully editable subject mockup (UI Card, Typography, Icon Badge, Split Media).
   */
  function renderStage(canvas, state) {
    if (!canvas || !state) { return; }
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = canvas.clientWidth || 380;
    var h = canvas.clientHeight || 200;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    var ctx = canvas.getContext("2d");
    ctx.save();
    ctx.scale(dpr, dpr);
    drawBackdrop(ctx, w, h, !!state.transparent);

    var stageCfg = state.stage || {};
    var accent = stageCfg.accentColor || "#818cf8";
    var preset = state.previewPreset;
    var rawT = Number(state.time) || 0;
    var stack = state.stack || {};
    var inCfg = stack.in && stack.in.enabled !== false && stack.in.presetId ? stack.in : null;
    var outCfg = stack.out && stack.out.enabled !== false && stack.out.presetId ? stack.out : null;
    var fxCfg = stack.fx && stack.fx.enabled !== false && stack.fx.presetId ? stack.fx : null;

    var pFps = Math.max(
      Number(inCfg && inCfg.posterizeFps) || 0,
      Number(outCfg && outCfg.posterizeFps) || 0,
      Number(fxCfg && fxCfg.posterizeFps) || 0
    );
    var t = pFps > 0 ? Math.floor(rawT * pFps) / pFps : rawT;
    var total = Number(state.totalDuration) || 3.4;
    var durIn = inCfg ? Math.max(0.1, Number(inCfg.duration) || 0.65) : 0.65;
    var durOut = outCfg ? Math.max(0.1, Number(outCfg.duration) || 0.65) : 0.65;
    var outStart = Math.max(durIn + 0.15, total - durOut);

    if (preset && (preset.kind === "accent" || preset.kind === "camera")) {
      renderSpecial(ctx, w, h, preset, clamp(t / Math.max(0.35, durIn), 0, 1), false, accent);
      ctx.restore();
      return;
    }

    var fIn = 0, fOut = 0, uIn = 1, uOut = 0;
    if (inCfg && t < durIn) {
      uIn = clamp(t / durIn, 0, 1);
      fIn = MF.composer.evalCurveOffset(uIn, inCfg);
    }
    if (outCfg && t > outStart) {
      uOut = clamp((t - outStart) / Math.max(0.05, total - outStart), 0, 1);
      fOut = MF.composer.evalCurveOffset(1 - uOut, outCfg);
    }

    var inP = inCfg ? MF.composer.getPreset(inCfg.presetId, state.customPresets) : null;
    var outP = outCfg ? MF.composer.getPreset(outCfg.presetId, state.customPresets) : null;
    var fxP = fxCfg ? MF.composer.getPreset(fxCfg.presetId, state.customPresets) : null;

    var activeTextPreset = (Math.abs(fOut) > Math.abs(fIn) ? outP : inP);
    if ((activeTextPreset && activeTextPreset.category === "text") || stageCfg.targetType === "typography") {
      var txP = (activeTextPreset && activeTextPreset.category === "text") ? activeTextPreset : { id: "ac-txt-char-rise", defaults: inCfg || {} };
      var uTxt = Math.abs(fOut) > Math.abs(fIn) ? (1 - uOut) : uIn;
      var fTxt = Math.abs(fOut) > Math.abs(fIn) ? fOut : fIn;
      renderTextPreset(ctx, w, h, txP, fTxt, uTxt, false, stageCfg.headline || "MotionForge Composer", accent);
      ctx.restore();
      return;
    }

    var acc = { dx: 0, dy: 0, sx: 1, sy: 1, rot: 0, skewX: 0, alpha: 1, blur: 0 };
    accumulateSlotTransform(inCfg, fIn, acc);
    accumulateSlotTransform(outCfg, fOut, acc);

    if (fxP && fxCfg) {
      var freq = Number(fxCfg.frequency) || fxP.defaults.frequency || 1.0;
      var amp = Number(fxCfg.amplitude) || fxP.defaults.amplitude || 12;
      if (fxP.id === "ac-fx-levitate") { acc.dy += Math.sin(t * freq * Math.PI * 2) * amp * 0.65; }
      else if (fxP.id === "ac-fx-wiggle-pos") { acc.dx += Math.sin(t * freq * 5.2) * amp * 0.5; acc.dy += Math.cos(t * freq * 4.1) * amp * 0.45; }
      else if (fxP.id === "ac-fx-breathe") { var bs = 1 + Math.sin(t * freq * Math.PI * 2) * (amp / 100); acc.sx *= bs; acc.sy *= bs; }
      else if (fxP.id === "ac-fx-pendulum") { acc.rot += Math.sin(t * freq * Math.PI * 2) * (amp * Math.PI / 180); }
      else if (fxP.id === "ac-fx-3d-hover") { acc.skewX += Math.sin(t * freq * Math.PI * 2) * 0.14; }
      else if (fxP.id === "ac-fx-pulse-beat") { var ph = (t * freq) % 1; var ps = 1 + Math.exp(-ph * 8) * Math.sin(ph * Math.PI * 4) * (amp / 90); acc.sx *= ps; acc.sy *= ps; }
      else if (fxP.id === "ac-fx-stopmotion-12") { var q = Math.floor(t * 12) / 12; acc.dx += Math.sin(q * 37) * amp * 0.4; acc.rot += Math.cos(q * 29) * 0.04; }
      else if (fxP.id === "ac-fx-chromatic-shimmer") { acc.dx += Math.sin(t * freq * 8) * 1.5; }
    }

    var ax = state.anchor ? state.anchor[0] : 0.5;
    var ay = state.anchor ? state.anchor[1] : 0.5;
    var targetType = stageCfg.targetType || "card";
    var cw = targetType === "badge" ? 130 : Math.min(212, w * 0.52);
    var ch = targetType === "badge" ? 74 : Math.min(114, h * 0.56);
    var rad = stageCfg.radius != null ? Number(stageCfg.radius) : 12;
    var px = (ax - 0.5) * cw, py = (ay - 0.5) * ch;
    var cx = w / 2, cy = h / 2;

    ctx.save();
    if (acc.blur > 0.4 && "filter" in ctx) {
      ctx.filter = "blur(" + Math.min(14, acc.blur).toFixed(1) + "px)";
    }
    ctx.translate(cx + acc.dx + px, cy + acc.dy + py);
    ctx.rotate(acc.rot);
    if (acc.skewX) { ctx.transform(1, 0, acc.skewX, 1, 0, 0); }
    ctx.scale(acc.sx, acc.sy);
    ctx.globalAlpha = clamp(acc.alpha, 0, 1);

    var lx0 = -cw / 2 - px, ly0 = -ch / 2 - py;
    var surfOp = stageCfg.surfaceOpacity != null ? Number(stageCfg.surfaceOpacity) : 0.94;

    ctx.shadowColor = "rgba(0,0,0,0.48)";
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = "rgba(26, 30, 42, " + clamp(surfOp, 0.2, 1) + ")";
    rrect(ctx, lx0, ly0, cw, ch, rad);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.35;
    ctx.stroke();

    if (targetType === "badge") {
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(lx0 + 28, ly0 + ch / 2, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#0b0c10";
      ctx.font = "700 13px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("★", lx0 + 28, ly0 + ch / 2 + 0.5);
      ctx.textAlign = "left";
      ctx.fillStyle = "#f4f5f8";
      ctx.font = "650 12px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText((stageCfg.headline || "Pro Rig").slice(0, 12), lx0 + 50, ly0 + ch / 2 - 6);
      ctx.fillStyle = "rgba(148,163,184,0.8)";
      ctx.font = "500 9.5px 'JetBrains Mono', monospace";
      ctx.fillText((stageCfg.subtitle || "60 FPS").slice(0, 12), lx0 + 50, ly0 + ch / 2 + 10);
    } else {
      ctx.fillStyle = accent;
      rrect(ctx, lx0 + 14, ly0 + 14, 34, 6, 3); ctx.fill();
      ctx.fillStyle = "#f4f5f8";
      ctx.font = "650 13px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText((stageCfg.headline || state.layerName || "Hero UI Card").slice(0, 22), lx0 + 14, ly0 + 39);
      ctx.fillStyle = "rgba(148,163,184,0.78)";
      ctx.font = "500 10.5px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText((stageCfg.subtitle || "Marker-driven non-destructive rig").slice(0, 30), lx0 + 14, ly0 + 56);
      ctx.fillStyle = "rgba(148,163,184,0.28)";
      rrect(ctx, lx0 + 14, ly0 + 68, cw - 34, 5, 2.5); ctx.fill();
      ctx.fillStyle = accent;
      rrect(ctx, lx0 + 14, ly0 + 68, (cw - 34) * 0.64, 5, 2.5); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      rrect(ctx, lx0 + 14, ly0 + ch - 27, 82, 15, 4); ctx.fill();
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "600 9px 'JetBrains Mono', monospace";
      ctx.fillText(pFps > 0 ? (pFps + " FPS CUTOUT") : "60 FPS MARKER", lx0 + 20, ly0 + ch - 16);
    }

    /* Anchor Point Crosshair */
    ctx.filter = "none";
    ctx.globalAlpha = 0.95;
    ctx.strokeStyle = "#f43f5e";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.moveTo(-9, 0); ctx.lineTo(9, 0);
    ctx.moveTo(0, -9); ctx.lineTo(0, 9);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
  }

  /* Live Motion Curve Graph for the currently edited IN/OUT slot */
  function renderSlotCurve(canvas, slotCfg, phase) {
    if (!canvas || !slotCfg) { return; }
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = canvas.clientWidth || 320;
    var h = canvas.clientHeight || 86;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    var ctx = canvas.getContext("2d");
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = "#0e1017";
    ctx.fillRect(0, 0, w, h);

    var padX = 14, padY = 18;
    var gw = w - padX * 2, gh = h - padY * 2;

    /* 0% and 100% reference lines (with headroom for overshoot & anticipation) */
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(padX, padY); ctx.lineTo(padX + gw, padY);
    ctx.moveTo(padX, padY + gh); ctx.lineTo(padX + gw, padY + gh);
    ctx.stroke();
    ctx.setLineDash([]);

    /* Plot sampled response progress = 1 - evalCurveOffset(u, slotCfg) */
    ctx.strokeStyle = "#818cf8";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    var steps = 64;
    for (var i = 0; i <= steps; i++) {
      var u = i / steps;
      var prog = 1 - MF.composer.evalCurveOffset(u, slotCfg);
      var x = padX + u * gw;
      var y = padY + (1 - prog) * gh;
      if (i === 0) { ctx.moveTo(x, y); } else { ctx.lineTo(x, y); }
    }
    ctx.stroke();

    /* Show Bezier control handles when in Custom Bezier mode */
    if (slotCfg.easingMode === "bezier" && Array.isArray(slotCfg.bezier)) {
      var b = slotCfg.bezier;
      var hx1 = padX + b[0] * gw, hy1 = padY + (1 - b[1]) * gh;
      var hx2 = padX + b[2] * gw, hy2 = padY + (1 - b[3]) * gh;
      ctx.strokeStyle = "rgba(56,189,248,0.5)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(padX, padY + gh); ctx.lineTo(hx1, hy1);
      ctx.moveTo(padX + gw, padY); ctx.lineTo(hx2, hy2);
      ctx.stroke();
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath(); ctx.arc(hx1, hy1, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(hx2, hy2, 4, 0, Math.PI * 2); ctx.fill();
    }

    /* Animated sample dot */
    var pu = clamp(Number(phase) || 0, 0, 1);
    var pVal = 1 - MF.composer.evalCurveOffset(pu, slotCfg);
    ctx.fillStyle = "#c8ff1f";
    ctx.beginPath();
    ctx.arc(padX + pu * gw, padY + (1 - pVal) * gh, 3.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function renderWingmanCurve(canvas, curve, phase) {
    if (!canvas || !curve) { return; }
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = canvas.clientWidth || 300;
    var h = canvas.clientHeight || 92;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    var ctx = canvas.getContext("2d");
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = "#101218";
    ctx.fillRect(0, 0, w, h);

    var pad = 16;
    var gw = w - pad * 2, gh = h - pad * 2;
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1;
    ctx.strokeRect(pad, pad, gw, gh);

    var x1 = pad + curve[0] * gw, y1 = pad + (1 - curve[1]) * gh;
    var x2 = pad + curve[2] * gw, y2 = pad + (1 - curve[3]) * gh;

    ctx.strokeStyle = "rgba(129, 140, 248, 0.45)";
    ctx.beginPath();
    ctx.moveTo(pad, pad + gh); ctx.lineTo(x1, y1);
    ctx.moveTo(pad + gw, pad); ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = "#818cf8";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(pad, pad + gh);
    ctx.bezierCurveTo(x1, y1, x2, y2, pad + gw, pad);
    ctx.stroke();

    ctx.fillStyle = "#38bdf8";
    ctx.beginPath(); ctx.arc(x1, y1, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x2, y2, 3.5, 0, Math.PI * 2); ctx.fill();

    var u = clamp(Number(phase) || 0, 0, 1);
    var mt = 1 - u;
    var bx = mt * mt * mt * pad + 3 * mt * mt * u * x1 + 3 * mt * u * u * x2 + u * u * u * (pad + gw);
    var by = mt * mt * mt * (pad + gh) + 3 * mt * mt * u * y1 + 3 * mt * u * u * y2 + u * u * u * pad;
    ctx.fillStyle = "#c8ff1f";
    ctx.beginPath(); ctx.arc(bx, by, 4, 0, Math.PI * 2); ctx.fill();

    ctx.restore();
  }

  window.MF = window.MF || {};
  MF.composerPreview = {
    renderThumbnail: renderThumbnail,
    renderStage: renderStage,
    renderSlotCurve: renderSlotCurve,
    renderWingmanCurve: renderWingmanCurve
  };
})(window.MF);
