/*
 * Matches the panel to After Effects' interface colour.
 * Asks MF.host.theme for the current background and subscribes for
 * changes, so the panel follows Preferences > Appearance (brightness)
 * and updates live when the user changes it.
 */
(function (MF) {
  "use strict";

  function clamp(v) { return Math.max(0, Math.min(255, Math.round(v))); }
  function rgb(c) { return "rgb(" + clamp(c[0]) + ", " + clamp(c[1]) + ", " + clamp(c[2]) + ")"; }
  function shift(c, amt) { return [c[0] + amt, c[1] + amt, c[2] + amt]; }
  function luma(c) { return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255; }

  /* Token set for a background colour [r, g, b] (0-255). */
  function tokensFor(bg) {
    var light = luma(bg) > 0.55;
    var dir = light ? -1 : 1;
    return {
      "--bg": rgb(bg),
      "--surface": rgb(shift(bg, dir * 8)),
      "--surface-2": rgb(shift(bg, dir * 16)),
      "--line": rgb(shift(bg, dir * 26)),
      "--line-strong": rgb(shift(bg, dir * 44)),
      "--text": light ? "#1d1d1f" : "#dcdcde",
      "--text-dim": light ? "#4a4a50" : "#8e8e94",
      "--text-faint": light ? "#6a6a70" : "#66666c",
      "--accent": light ? "#b9761f" : "#e3a857",
      "--accent-ink": light ? "#ffffff" : "#1f1608",
      "--accent-soft": light ? "rgba(185, 118, 31, 0.14)" : "rgba(227, 168, 87, 0.14)",
      "--fade": "rgba(" + clamp(bg[0]) + ", " + clamp(bg[1]) + ", " + clamp(bg[2]) + ", 0)"
    };
  }

  function apply(tokens) {
    var root = document.documentElement, k;
    for (k in tokens) { if (tokens.hasOwnProperty(k)) { root.style.setProperty(k, tokens[k]); } }
    if (MF.theme && MF.theme.onChange) { MF.theme.onChange(); }
  }

  function fromHost() {
    var t = MF.host.theme.read();
    if (t && t.bg) { apply(tokensFor(t.bg)); }
  }

  function init() {
    fromHost();
    MF.host.theme.onChange(fromHost);
  }

  MF.theme = { init: init, tokensFor: tokensFor, onChange: null };
})(window.MF);
