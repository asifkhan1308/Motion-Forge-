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

    if (b.full) { s = w / b.w; }
    else if (comp) { s = MF.saas.fitScale(b.w, b.h, comp) * w / comp.width; }
    else { s = Math.min(w * 0.9 / b.w, h * 0.86 / b.h, w / 560); }

    /* Transitions and overlays are shown on top of a sample shot, the way they are used. */
    var over = MF.saas.contentsOf(preset).info.over;
    if ((b.mid != null || over) && !comp) { drawScene(c, w, h, settings, b.mid != null && t >= b.mid, frame); }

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

    {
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

  /* ---------- Promo reel ---------- */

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

  /*
   * One scene of the promo reel, for the Promo Reel tab. controls: headline,
   * subcopy, posterizeFps; opts: disableDualFps, rgbSplit (0 or 1), grainAmount.
   */
  function renderMixedMedia(c, w, h, id, u, tSec, controls, opts) {
    var preset = MF.saas.getPreset(id), st;
    if (!preset) { return; }
    opts = opts || {};
    st = MF.saas.defaultSettings(preset, MF.mixedMedia && MF.mixedMedia.REEL_BRAND);
    st.controls = Object.assign({}, st.controls, controls);
    if (opts.disableDualFps) { st.controls.posterizeFps = 60; }
    if (opts.rgbSplit != null && !Number(opts.rgbSplit)) { st.controls.rgbSplit = 0; }
    renderPreset(c, w, h, preset, st, tSec, { u: u, comp: w >= h ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 }, skipPostFX: true });
    drawMmGrain(c, w, h, tSec, opts.grainAmount != null ? Number(opts.grainAmount) : 0.85);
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
