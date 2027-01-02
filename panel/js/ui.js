/* Small DOM helpers shared by every module view. */
(function (MF) {
  "use strict";

  function el(tag, attrs, children) {
    var node = document.createElement(tag), k;
    attrs = attrs || {};
    for (k in attrs) {
      if (!attrs.hasOwnProperty(k) || attrs[k] == null || attrs[k] === false) { continue; }
      if (k === "class") { node.className = attrs[k]; }
      else if (k === "text") { node.textContent = attrs[k]; }
      else if (k.indexOf("on") === 0) { node.addEventListener(k.slice(2), attrs[k]); }
      else { node.setAttribute(k, attrs[k] === true ? "" : attrs[k]); }
    }
    (children || []).forEach(function (c) {
      if (c == null || c === false) { return; }
      node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return node;
  }

  function round(v, d) { var m = Math.pow(10, d); return Math.round(v * m) / m; }

  /*
   * Labelled slider with a synced numeric field.
   * opts: { id, label, min, max, step, value, decimals, unit, onInput(v) }
   * Typed values may go beyond the slider range (clamped to hardMin/hardMax).
   */
  function slider(opts) {
    var dec = opts.decimals == null ? 2 : opts.decimals;
    var hardMin = opts.hardMin == null ? opts.min : opts.hardMin;
    var hardMax = opts.hardMax == null ? opts.max : opts.hardMax;
    var range = el("input", { type: "range", id: opts.id, min: opts.min, max: opts.max, step: opts.step, "aria-label": opts.label });
    var num = el("input", { class: "num", type: "text", inputmode: "decimal", "aria-label": opts.label + (opts.unit ? " (" + opts.unit + ")" : "") });
    function show(v) {
      range.value = Math.min(opts.max, Math.max(opts.min, v));
      num.value = round(v, dec) + (opts.unit ? " " + opts.unit : "");
    }
    range.addEventListener("input", function () { var v = parseFloat(range.value); show(v); opts.onInput(v); });
    function commit() {
      var v = parseFloat(String(num.value).replace(/[^0-9.\-eE]/g, ""));
      if (!isFinite(v)) { show(parseFloat(range.value)); return; }
      v = Math.min(hardMax, Math.max(hardMin, v));
      show(v); opts.onInput(v);
    }
    num.addEventListener("change", commit);
    num.addEventListener("keydown", function (e) { if (e.key === "Enter") { commit(); num.blur(); } });
    show(opts.value);
    var row = el("div", { class: "control" }, [el("label", { for: opts.id, text: opts.label }), range, num]);
    row.set = show;
    return row;
  }

  var toastTimer = null;
  function toast(msg, kind) {
    var t = document.getElementById("toast");
    t.textContent = msg;
    t.className = "toast" + (kind ? " " + kind : "");
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, kind === "bad" ? 9000 : 5500);
  }

  /* Copies text and says so, or says that it could not (plus what to do instead). */
  function copy(text, done, instead) {
    return MF.util.copyText(text).then(function (ok) {
      toast(ok ? done : "The clipboard is not available here." + (instead ? " " + instead : ""), ok ? "ok" : "warn");
      return ok;
    });
  }

  /* Turns a host result into one plain sentence. */
  function report(verb, count, singular, plural, skipped) {
    var msg = count === 0 ? "Nothing changed." : verb + " " + count + " " + (count === 1 ? singular : plural) + ".";
    if (skipped && skipped.length) {
      msg += " Skipped " + skipped.map(function (s) { return s.name + " (" + s.reason + ")"; }).join("; ") + ".";
    }
    return msg;
  }

  /* Canvas sized for the device pixel ratio. Returns a 2D context in CSS pixels. */
  function fitCanvas(canvas, cssHeight) {
    var dpr = window.devicePixelRatio || 1;
    var w = canvas.clientWidth || canvas.parentNode.clientWidth;
    if (canvas.style.height !== cssHeight + "px") { canvas.style.height = cssHeight + "px"; }
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(cssHeight * dpr);
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: w, h: cssHeight };
  }

  /*
   * For a picture that is redrawn every frame: returns changed(canvas, inputs),
   * true when it would look different from last time, so a paused preview costs
   * nothing. inputs is everything the picture is drawn from. The size, the
   * theme and fonts that finish loading are watched here.
   */
  function redrawGuard() {
    var last = null;
    return function (canvas, inputs) {
      var key = [canvas.clientWidth, window.devicePixelRatio, document.documentElement.getAttribute("style"), document.fonts ? document.fonts.status : "", JSON.stringify(inputs)].join("|");
      if (key === last) { return false; }
      last = key;
      return true;
    };
  }

  function css(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

  MF.ui = { el: el, slider: slider, toast: toast, copy: copy, report: report, fitCanvas: fitCanvas, redrawGuard: redrawGuard, round: round, css: css };
})(window.MF);
