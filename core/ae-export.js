/*
 * MotionForge SaaS Kit — After Effects Project Builder (.jsx -> .aep generator).
 *
 * Generates a self-contained, strict ES3 ExtendScript (.jsx) file that builds
 * a complete, editable After Effects composition & standalone .aep project:
 *   - Routes assets into an organized "_SaaS_Kit_Assets" project folder
 *   - Builds a standardized "CONTROLS" Master Null (Essential Properties / Brand Kit)
 *     with 4-mode theme switcher (Dark, Light, Frosted Glass, High-Contrast Brutalist)
 *   - Auto-resizing sourceRectAtTime() layouts for buttons, badges, toasts & tooltips
 *   - Responsive Design – Time markers (in_start, in_end, out_start, out_end)
 *   - Multi-aspect scale-to-fit auto-reframe expressions (16:9 / 9:16 / 1:1)
 *   - Optional 3D Camera with Depth of Field, Auto-Float Loop & Cursor Target Null
 *   - Embedded CSV/JSON data layer for Charts & KPIs + Smart SFX cue pairing
 *   - Optional app.project.reduceProject([comp]) + app.project.saveWithDialog() (.aep)
 *
 * Pure JS (UMD): verified strict ES3 with acorn in automated tests.
 */
(function (root, factory) {
  var api = factory(
    (typeof window !== "undefined" && window.MF && window.MF.saas) || (typeof require === "function" ? require("./saas.js") : null)
  );
  if (typeof window !== "undefined" && window.document) { window.MF = window.MF || {}; window.MF.aeExport = api; }
  else if (typeof module === "object" && module.exports) { module.exports = api; }
  else { root.MF = root.MF || {}; root.MF.aeExport = api; }
})(this, function (saas) {
  "use strict";

  function escStr(s) { return JSON.stringify(String(s == null ? "" : s)); }
  function num(v, fallback) { v = Number(v); return isFinite(v) ? Math.round(v * 10000) / 10000 : fallback; }
  function rgbLiteral(arr) { arr = arr || [0.37, 0.42, 0.82]; return "[" + num(arr[0], 0.37) + ", " + num(arr[1], 0.42) + ", " + num(arr[2], 0.82) + ", 1]"; }
  function rgb3Literal(arr) { arr = arr || [0.37, 0.42, 0.82]; return "[" + num(arr[0], 0.37) + ", " + num(arr[1], 0.42) + ", " + num(arr[2], 0.82) + "]"; }
  function themeIndex(mode) {
    if (mode === "light") { return 2; }
    if (mode === "glass") { return 3; }
    if (mode === "brutalist") { return 4; }
    return 1;
  }

  function generateAeProjectScript(kit) {
    kit = kit || {};
    var compName = String(kit.compName || "SaaS Kit Launch").slice(0, 60);
    var width = Math.max(320, Math.round(Number(kit.width) || 1920));
    var height = Math.max(320, Math.round(Number(kit.height) || 1080));
    var fps = Math.max(12, Math.min(120, Number(kit.fps) || 30));
    var duration = Math.max(2, Math.min(120, Number(kit.duration) || 10));
    var brand = kit.brand || (saas ? saas.defaultBrandTheme() : {
      primaryColor: "#5E6AD2", secondaryColor: "#38BDF8",
      surfaceColor: "#14151A", surfaceLight: "#FFFFFF",
      textColor: "#F4F5F8", mutedText: "#94A3B8",
      borderRadius: 14, mode: "dark"
    });
    var primaryRgb = saas ? saas.hexToRgb01(brand.primaryColor) : [0.37, 0.42, 0.82];
    var secondaryRgb = saas ? saas.hexToRgb01(brand.secondaryColor || "#38BDF8") : [0.22, 0.74, 0.97];
    var surfaceDarkRgb = saas ? saas.hexToRgb01(brand.surfaceColor) : [0.08, 0.08, 0.1];
    var surfaceLightRgb = saas ? saas.hexToRgb01(brand.surfaceLight || "#FFFFFF") : [1, 1, 1];
    var textRgb = saas ? saas.hexToRgb01(brand.textColor) : [0.96, 0.96, 0.97];
    var mutedRgb = saas ? saas.hexToRgb01(brand.mutedText || "#94A3B8") : [0.58, 0.64, 0.72];
    var bgRgb = brand.mode === "light" ? [0.95, 0.96, 0.97] : [0.043, 0.047, 0.063];
    var items = kit.items || [];
    var savePrompt = kit.saveAepDialog !== false;
    var reduceProject = !!kit.reduceProject;

    var needsCamera = false;
    var needsCursorNull = false;
    for (var ci = 0; ci < items.length; ci++) {
      if (items[ci].dofEnabled || items[ci].threeD) { needsCamera = true; }
      if (items[ci].cursorTrack) { needsCursorNull = true; }
    }

    var lines = [];
    lines.push("/*");
    lines.push(" * SaaS Kit — After Effects Project Builder (.jsx -> .aep)");
    lines.push(" * Run in After Effects (2024+): File > Scripts > Run Script File...");
    lines.push(" * Creates _SaaS_Kit_Assets, CONTROLS Null, sourceRectAtTime() auto-resize,");
    lines.push(" * Responsive Time markers, 4-theme switcher, 3D Camera & optional .aep export.");
    lines.push(" */");
    lines.push("(function () {");
    lines.push("  if (!app.project) { app.newProject(); }");
    lines.push("  app.beginUndoGroup(" + escStr("SaaS Kit: Build " + compName) + ");");
    lines.push("  try {");
    lines.push("    var rootFolder = app.project.items.addFolder(\"_SaaS_Kit_Assets\");");
    lines.push("    var comp = app.project.items.addComp(" + escStr(compName) + ", " + width + ", " + height + ", 1, " + num(duration, 10) + ", " + num(fps, 30) + ");");
    lines.push("    comp.parentFolder = rootFolder;");
    lines.push("    comp.bgColor = " + rgb3Literal(bgRgb) + ";");
    lines.push("    comp.shutterAngle = 180;");
    lines.push("");
    lines.push("    /* Helper: eased two-keyframe track with AE KeyframeEase */");
    lines.push("    function mfWriteTrack(prop, t0, t1, v0, v1, outEase, inEase, loopMode) {");
    lines.push("      var k1, k2, need, oe, ie, i;");
    lines.push("      if (!prop || !prop.canVaryOverTime) { return; }");
    lines.push("      prop.setValueAtTime(t0, v0);");
    lines.push("      prop.setValueAtTime(t1, v1);");
    lines.push("      k1 = prop.nearestKeyIndex(t0);");
    lines.push("      k2 = prop.nearestKeyIndex(t1);");
    lines.push("      try {");
    lines.push("        need = prop.keyInTemporalEase(k1).length;");
    lines.push("        if (outEase && outEase.length === need) {");
    lines.push("          oe = [];");
    lines.push("          for (i = 0; i < outEase.length; i++) { oe.push(new KeyframeEase(outEase[i].speed, Math.max(0.1, Math.min(100, outEase[i].influence)))); }");
    lines.push("          prop.setInterpolationTypeAtKey(k1, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);");
    lines.push("          prop.setTemporalEaseAtKey(k1, prop.keyInTemporalEase(k1), oe);");
    lines.push("        }");
    lines.push("        if (inEase && inEase.length === need) {");
    lines.push("          ie = [];");
    lines.push("          for (i = 0; i < inEase.length; i++) { ie.push(new KeyframeEase(inEase[i].speed, Math.max(0.1, Math.min(100, inEase[i].influence)))); }");
    lines.push("          prop.setInterpolationTypeAtKey(k2, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);");
    lines.push("          prop.setTemporalEaseAtKey(k2, ie, prop.keyOutTemporalEase(k2));");
    lines.push("        }");
    lines.push("      } catch (e) {}");
    lines.push("      if (prop.canSetExpression) {");
    lines.push("        if (loopMode === \"ping-pong\") { prop.expression = 'loopOut(\"pingpong\")'; }");
    lines.push("        else if (loopMode === \"loop\") { prop.expression = 'loopOut(\"cycle\")'; }");
    lines.push("      }");
    lines.push("    }");
    lines.push("");
    lines.push("    /* Standardized CONTROLS Null (Essential Properties / Global Brand Kit) */");
    lines.push("    var ctrlNull = comp.layers.addNull();");
    lines.push("    ctrlNull.name = \"CONTROLS\";");
    lines.push("    ctrlNull.guideLayer = true;");
    lines.push("    ctrlNull.comment = \"MF_BRAND_CONTROLS\";");
    lines.push("    var cFx = ctrlNull.property(\"ADBE Effect Parade\");");
    lines.push("    function addColorCtrl(name, rgb) {");
    lines.push("      var e = cFx.addProperty(\"ADBE Color Control\"); e.name = name; e.property(1).setValue(rgb);");
    lines.push("    }");
    lines.push("    function addSliderCtrl(name, val) {");
    lines.push("      var e = cFx.addProperty(\"ADBE Slider Control\"); e.name = name; e.property(1).setValue(val);");
    lines.push("    }");
    lines.push("    addColorCtrl(\"Primary Accent\", " + rgbLiteral(primaryRgb) + ");");
    lines.push("    addColorCtrl(\"Secondary Accent\", " + rgbLiteral(secondaryRgb) + ");");
    lines.push("    addColorCtrl(\"Surface Dark\", " + rgbLiteral(surfaceDarkRgb) + ");");
    lines.push("    addColorCtrl(\"Surface Light\", " + rgbLiteral(surfaceLightRgb) + ");");
    lines.push("    addColorCtrl(\"Text Primary\", " + rgbLiteral(textRgb) + ");");
    lines.push("    addColorCtrl(\"Muted Text\", " + rgbLiteral(mutedRgb) + ");");
    lines.push("    /* Theme Mode: 1=Dark, 2=Light, 3=Frosted Glass, 4=High-Contrast Brutalist */");
    lines.push("    addSliderCtrl(\"Theme Mode\", " + themeIndex(brand.mode) + ");");
    lines.push("    addSliderCtrl(\"Global Corner Radius\", " + num(brand.borderRadius, 14) + ");");
    lines.push("    addSliderCtrl(\"Shadow Softness\", 24);");
    lines.push("    addSliderCtrl(\"Glow Intensity\", 10);");
    lines.push("    addSliderCtrl(\"Surface Opacity (%)\", " + Math.round((kit.surfaceOpacity != null ? Number(kit.surfaceOpacity) : (brand.mode === "glass" ? 0.62 : 0.94)) * 100) + ");");
    lines.push("    addSliderCtrl(\"Glass Blur (px)\", " + (kit.glassBlurPx != null ? Number(kit.glassBlurPx) : (brand.mode === "glass" ? 16 : 0)) + ");");
    lines.push("    addSliderCtrl(\"Animation Speed (%)\", 100);");
    lines.push("");
    lines.push("    /* Backdrop Solid linked to Theme Mode" + (kit.transparentBg ? " (Guide Layer for Transparent Alpha Export)" : "") + " */");
    lines.push("    var bgLayer = comp.layers.addSolid(" + rgb3Literal(bgRgb) + ", \"MF · Studio Backdrop\", " + width + ", " + height + ", 1, " + num(duration, 10) + ");");
    if (kit.transparentBg) {
      lines.push("    bgLayer.guideLayer = true;");
      lines.push("    bgLayer.enabled = false;");
    }
    lines.push("    bgLayer.locked = true;");
    lines.push("");

    if (needsCamera) {
      lines.push("    /* 3D Perspective Camera Rig with Depth of Field */");
      lines.push("    var cam = comp.layers.addCamera(\"MF · 3D Camera\", [" + Math.round(width / 2) + ", " + Math.round(height / 2) + "]);");
      lines.push("    try {");
      lines.push("      cam.property(\"ADBE Camera Options Group\").property(\"ADBE Camera Depth of Field\").setValue(1);");
      lines.push("      cam.property(\"ADBE Camera Options Group\").property(\"ADBE Camera Aperture\").setValue(24);");
      lines.push("    } catch (ecam) {}");
      lines.push("");
    }

    if (needsCursorNull) {
      lines.push("    /* Cursor Tracking Target Null */");
      lines.push("    var cursorTarget = comp.layers.addNull();");
      lines.push("    cursorTarget.name = \"MF · Cursor Target\";");
      lines.push("    cursorTarget.threeDLayer = true;");
      lines.push("    cursorTarget.guideLayer = true;");
      lines.push("");
    }

    var themeFillExpr = 'var m = Math.round(thisComp.layer("CONTROLS").effect("Theme Mode")("Slider")); (m === 2) ? thisComp.layer("CONTROLS").effect("Surface Light")("Color") : thisComp.layer("CONTROLS").effect("Surface Dark")("Color");';
    var themeStrokeExpr = 'var m = Math.round(thisComp.layer("CONTROLS").effect("Theme Mode")("Slider")); (m === 4) ? [1, 1, 1, 1] : thisComp.layer("CONTROLS").effect("Primary Accent")("Color");';
    var autoReframeScaleExpr = 'var base = value; var ref = Math.min(thisComp.width / 1920, thisComp.height / 1080); [base[0] * Math.max(0.55, ref), base[1] * Math.max(0.55, ref)]';

    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var v = "L" + i;
      var dims = it.dimensions || [720, 420];
      var scaleW = Math.min(width / 1920, height / 1080);
      var rw = Math.round(dims[0] * Math.max(0.55, Math.min(1, scaleW)));
      var rh = Math.round(dims[1] * Math.max(0.55, Math.min(1, scaleW)));
      var layerName = "MF · " + (it.presetName || "SaaS Layer");
      var t0 = num(it.startTime, 0);
      var dur = num(it.duration, 0.8);
      var tEnd = num(t0 + dur, 0.8);

      lines.push("    /* Layer " + (i + 1) + ": " + (it.presetName || it.presetId) + " (" + it.mode + ") */");

      /* Optional embedded CSV/JSON Data Source layer */
      if (it.parsedData && it.parsedData.length) {
        lines.push("    var " + v + "_data = comp.layers.addText(" + escStr(JSON.stringify(it.parsedData)) + ");");
        lines.push("    " + v + "_data.name = " + escStr("DATA · " + (it.presetName || it.presetId)) + ";");
        lines.push("    " + v + "_data.guideLayer = true; " + v + "_data.enabled = false;");
      }

      if (it.layerKind === "text") {
        lines.push("    var " + v + " = comp.layers.addText(" + escStr(it.headline || it.presetName) + ");");
        lines.push("    (function (ly) {");
        lines.push("      var tp = ly.property(\"ADBE Text Properties\").property(\"ADBE Text Document\");");
        lines.push("      var td = tp.value;");
        lines.push("      td.fontSize = " + Math.round(64 * Math.max(0.55, Math.min(1, scaleW))) + ";");
        lines.push("      td.fillColor = " + rgb3Literal((it.colors && it.colors.text) || textRgb) + ";");
        lines.push("      td.justification = ParagraphJustification.CENTER_JUSTIFY;");
        lines.push("      tp.setValue(td);");
        lines.push("    })(" + v + ");");
      } else {
        /* If autoResize is enabled, also build a paired text label so sourceRectAtTime() resizes the shape box! */
        var txtVar = v + "_txt";
        if (it.autoResize) {
          lines.push("    var " + txtVar + " = comp.layers.addText(" + escStr(it.headline || it.presetName) + ");");
          lines.push("    " + txtVar + ".name = " + escStr(layerName + " Label") + ";");
          lines.push("    " + txtVar + ".inPoint = " + t0 + ";");
          lines.push("    (function (tl) {");
          lines.push("      var tp = tl.property(\"ADBE Text Properties\").property(\"ADBE Text Document\");");
          lines.push("      var td = tp.value; td.fontSize = 36; td.fillColor = " + rgb3Literal((it.colors && it.colors.text) || textRgb) + "; td.justification = ParagraphJustification.CENTER_JUSTIFY; tp.setValue(td);");
          lines.push("      var ap = tl.property(\"ADBE Transform Group\").property(\"ADBE Anchor Point\");");
          lines.push("      if (ap.canSetExpression) { ap.expression = 'var r = sourceRectAtTime(time, false); [r.left + r.width / 2, r.top + r.height / 2];'; }");
          lines.push("    })(" + txtVar + ");");
        }

        lines.push("    var " + v + " = comp.layers.addShape();");
        lines.push("    (function (ly) {");
        lines.push("      var rootV = ly.property(\"ADBE Root Vectors Group\");");
        lines.push("      var grp = rootV.addProperty(\"ADBE Vector Group\"); grp.name = \"SaaS Card Surface\";");
        lines.push("      var vec = grp.property(\"ADBE Vectors Group\");");
        lines.push("      var rect = vec.addProperty(\"ADBE Vector Shape - Rect\");");
        lines.push("      var rsz = rect.property(\"ADBE Vector Rect Size\");");
        lines.push("      rsz.setValue([" + rw + ", " + rh + "]);");
        if (it.autoResize) {
          lines.push("      if (rsz.canSetExpression) { rsz.expression = 'var r = thisComp.layer(" + escStr(layerName + " Label") + ").sourceRectAtTime(time, false); [Math.max(" + rw + ", r.width + 64), Math.max(" + rh + ", r.height + 36)];'; }");
        }
        lines.push("      var rr = rect.property(\"ADBE Vector Rect Roundness\");");
        lines.push("      rr.setValue(" + num(it.borderRadius, 14) + ");");
        if (it.linkBrandRig !== false) {
          lines.push("      if (rr.canSetExpression) { rr.expression = 'var m = Math.round(thisComp.layer(\"CONTROLS\").effect(\"Theme Mode\")(\"Slider\")); (m === 4) ? 0 : thisComp.layer(\"CONTROLS\").effect(\"Global Corner Radius\")(\"Slider\");'; }");
        }
        lines.push("      var fl = vec.addProperty(\"ADBE Vector Graphic - Fill\");");
        lines.push("      var flc = fl.property(\"ADBE Vector Fill Color\");");
        lines.push("      flc.setValue(" + rgbLiteral((it.colors && it.colors.surface) || surfaceDarkRgb) + ");");
        if (it.linkBrandRig !== false) {
          lines.push("      if (flc.canSetExpression) { flc.expression = " + escStr(themeFillExpr) + "; }");
          lines.push("      var flo = fl.property(\"ADBE Vector Fill Opacity\");");
          lines.push("      if (flo && flo.canSetExpression) { flo.expression = 'Math.max(10, Math.min(100, thisComp.layer(\"CONTROLS\").effect(\"Surface Opacity (%)\")(\"Slider\")))'; }");
        } else {
          lines.push("      try { fl.property(\"ADBE Vector Fill Opacity\").setValue(" + Math.round((it.surfaceOpacity != null ? Number(it.surfaceOpacity) : 0.94) * 100) + "); } catch (eflo) {}");
        }
        lines.push("      var st = vec.addProperty(\"ADBE Vector Graphic - Stroke\");");
        lines.push("      var stc = st.property(\"ADBE Vector Stroke Color\");");
        lines.push("      stc.setValue(" + rgbLiteral((it.colors && it.colors.primary) || primaryRgb) + ");");
        if (it.linkBrandRig !== false) {
          lines.push("      if (stc.canSetExpression) { stc.expression = " + escStr(themeStrokeExpr) + "; }");
        }
        lines.push("      st.property(\"ADBE Vector Stroke Width\").setValue(" + num(it.borderWidth, 1.5) + ");");
        if (it.shadowSoftness > 0) {
          lines.push("      var fx = ly.property(\"ADBE Effect Parade\");");
          lines.push("      if (fx.canAddProperty(\"ADBE Drop Shadow\")) {");
          lines.push("        var sh = fx.addProperty(\"ADBE Drop Shadow\"); sh.name = \"MF SaaS Shadow\";");
          lines.push("        try { sh.property(\"ADBE Drop Shadow-0002\").setValue(90); sh.property(\"ADBE Drop Shadow-0004\").setValue(18); sh.property(\"ADBE Drop Shadow-0005\").setValue(" + num(it.shadowSoftness, 24) + "); } catch (es) {}");
          lines.push("      }");
        }
        lines.push("    })(" + v + ");");
        if (it.autoResize) {
          lines.push("    " + txtVar + ".parent = " + v + ";");
        }
      }

      lines.push("    " + v + ".name = " + escStr(layerName) + ";");
      lines.push("    " + v + ".inPoint = " + t0 + ";");
      lines.push("    " + v + ".startTime = 0;");
      if (it.layerKind === "sfx-cue") {
        lines.push("    " + v + ".guideLayer = true;");
        lines.push("    " + v + ".comment = " + escStr("MF_SFX_CUE:" + (it.sfxPath || "sfx/ui-click.wav")) + ";");
      }
      if (it.blendMode && it.blendMode !== "normal") {
        var bmMap = { screen: "BlendingMode.SCREEN", lighten: "BlendingMode.LIGHTEN", overlay: "BlendingMode.OVERLAY" };
        if (bmMap[it.blendMode]) {
          lines.push("    try { " + v + ".blendingMode = " + bmMap[it.blendMode] + "; } catch (ebm) {}");
        }
      }
      if (it.threeD) { lines.push("    " + v + ".threeDLayer = true;"); }
      if (it.motionBlur) { lines.push("    " + v + ".motionBlur = true;"); }

      /* Responsive Design – Time (Protected Regions / Layer Markers) */
      if (it.responsiveTime !== false) {
        lines.push("    try {");
        lines.push("      var mk = " + v + ".property(\"ADBE Marker\");");
        lines.push("      mk.setValueAtTime(" + t0 + ", new MarkerValue(\"in_start\"));");
        lines.push("      mk.setValueAtTime(" + tEnd + ", new MarkerValue(\"in_end\"));");
        lines.push("      mk.setValueAtTime(" + num(Math.max(tEnd + 0.5, duration - dur), duration - 0.8) + ", new MarkerValue(\"out_start\"));");
        lines.push("      mk.setValueAtTime(" + num(duration, 10) + ", new MarkerValue(\"out_end\"));");
        lines.push("    } catch (em) {}");
      }

      /* Smart SFX Pairing Marker Cue */
      if (it.includeSFX) {
        lines.push("    try { " + v + ".property(\"ADBE Marker\").setValueAtTime(" + t0 + ", new MarkerValue(" + escStr("SFX: " + (it.sfxPath || "sfx/ui-click.wav")) + ")); } catch (esfx) {}");
      }

      /* Emit tracks + Auto-Float Idle Loop & Aspect Auto-Reframe */
      var tracks = it.tracks || [];
      if (tracks.length || it.autoFloat) {
        lines.push("    (function (ly) {");
        lines.push("      var xf = ly.property(\"ADBE Transform Group\");");
        for (var j = 0; j < tracks.length; j++) {
          var tr = tracks[j];
          var lm = escStr(it.loopMode || "none");
          var oe = JSON.stringify(tr.outEase || []);
          var ie = JSON.stringify(tr.inEase || []);
          if (tr.prop === "opacity") {
            lines.push("      mfWriteTrack(xf.property(\"ADBE Opacity\"), " + num(tr.t0, t0) + ", " + num(tr.t1, tEnd) + ", " + num(tr.from, 0) + ", " + num(tr.to, 100) + ", " + oe + ", " + ie + ", " + lm + ");");
          } else if (tr.prop === "scale") {
            var s0 = it.threeD ? tr.from : [tr.from[0], tr.from[1]];
            var s1 = it.threeD ? tr.to : [tr.to[0], tr.to[1]];
            lines.push("      mfWriteTrack(xf.property(\"ADBE Scale\"), " + num(tr.t0, t0) + ", " + num(tr.t1, tEnd) + ", " + JSON.stringify(s0) + ", " + JSON.stringify(s1) + ", " + oe + ", " + ie + ", " + lm + ");");
          } else if (tr.prop === "positionOffset") {
            var cx = Math.round(width / 2), cy = Math.round(height / 2);
            var p0 = it.threeD ? [cx + tr.from[0], cy + tr.from[1], 0] : [cx + tr.from[0], cy + tr.from[1]];
            var p1 = it.threeD ? [cx + tr.to[0], cy + tr.to[1], 0] : [cx + tr.to[0], cy + tr.to[1]];
            lines.push("      mfWriteTrack(xf.property(\"ADBE Position\"), " + num(tr.t0, t0) + ", " + num(tr.t1, tEnd) + ", " + JSON.stringify(p0) + ", " + JSON.stringify(p1) + ", " + oe + ", " + ie + ", " + lm + ");");
          } else if (tr.prop === "rotateX" && it.threeD) {
            lines.push("      mfWriteTrack(xf.property(\"ADBE Rotate X\"), " + num(tr.t0, t0) + ", " + num(tr.t1, tEnd) + ", " + num(tr.from, 0) + ", " + num(tr.to, 0) + ", " + oe + ", " + ie + ", " + lm + ");");
          } else if (tr.prop === "rotateY" && it.threeD) {
            lines.push("      mfWriteTrack(xf.property(\"ADBE Rotate Y\"), " + num(tr.t0, t0) + ", " + num(tr.t1, tEnd) + ", " + num(tr.from, 0) + ", " + num(tr.to, 0) + ", " + oe + ", " + ie + ", " + lm + ");");
          } else if (tr.prop === "rotateZ") {
            lines.push("      mfWriteTrack(xf.property(\"ADBE Rotate Z\"), " + num(tr.t0, t0) + ", " + num(tr.t1, tEnd) + ", " + num(tr.from, 0) + ", " + num(tr.to, 0) + ", " + oe + ", " + ie + ", " + lm + ");");
          } else if (tr.prop === "blur") {
            lines.push("      var bFx = ly.property(\"ADBE Effect Parade\");");
            lines.push("      if (bFx.canAddProperty(\"ADBE Gaussian Blur 2\")) {");
            lines.push("        var bl = bFx.addProperty(\"ADBE Gaussian Blur 2\"); bl.name = \"MF SaaS Blur\";");
            lines.push("        mfWriteTrack(bl.property(1), " + num(tr.t0, t0) + ", " + num(tr.t1, tEnd) + ", " + num(tr.from, 12) + ", " + num(tr.to, 0) + ", " + oe + ", " + ie + ", " + lm + ");");
            lines.push("      }");
          }
        }
        if (it.autoFloat) {
          lines.push("      var posP = xf.property(\"ADBE Position\");");
          lines.push("      if (posP && posP.canSetExpression) { posP.expression = 'value + [0, Math.sin(time * 2.4) * 12]'; }");
        }
        if (!it.threeD) {
          lines.push("      var scP = xf.property(\"ADBE Scale\");");
          lines.push("      if (scP && scP.canSetExpression && scP.expression === \"\") { scP.expression = " + escStr(autoReframeScaleExpr) + "; }");
        }
        lines.push("    })(" + v + ");");
      }

      lines.push("    " + v + ".moveBefore(bgLayer);");
      lines.push("");
    }

    lines.push("    ctrlNull.moveToBeginning();");
    lines.push("    comp.openInViewer();");
    if (reduceProject) {
      lines.push("    try { app.project.reduceProject([comp]); } catch (er) {}");
    }
    if (savePrompt) {
      lines.push("    app.project.saveWithDialog();");
    }
    lines.push("  } finally {");
    lines.push("    app.endUndoGroup();");
    lines.push("  }");
    lines.push("})();");
    return lines.join("\n") + "\n";
  }

  return {
    generateAeProjectScript: generateAeProjectScript
  };
});
