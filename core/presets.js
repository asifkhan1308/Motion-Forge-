/*
 * MotionForge core: preset schema (v1), validation and built-in presets.
 * Presets are plain JSON so users can save, share, import and back them up.
 */
(function (root, factory) {
  var api = factory(typeof window !== "undefined" && window.document ? window.MF.safe : require("./safe.js"));
  /* Browser first: with CEP's --mixed-context the page also has Node's `module`. */
  if (typeof window !== "undefined" && window.document) { window.MF = window.MF || {}; window.MF.presets = api; }
  else if (typeof module === "object" && module.exports) { module.exports = api; }
  else { root.MF = root.MF || {}; root.MF.presets = api; }
})(this, function (safe) {
  "use strict";

  var SCHEMA_VERSION = 1;
  var MAX_PRESETS = safe.MAX_ITEMS;

  var RANGES = {
    spring: {
      duration: [0.05, 10],
      bounce: [-0.95, 0.95],
      velocity: [-20, 20],
      mass: [0.01, 100]
    },
    curve: { x: [0, 1], y: [-2, 3] }
  };

  var BUILT_IN = [
    { schemaVersion: 1, id: "spring-gentle", name: "Gentle", kind: "spring", category: "Springs", lite: true,
      params: { duration: 0.6, bounce: 0.1, velocity: 0 } },
    { schemaVersion: 1, id: "spring-snappy", name: "Snappy", kind: "spring", category: "Springs", lite: true,
      params: { duration: 0.35, bounce: 0.15, velocity: 0 } },
    { schemaVersion: 1, id: "spring-bouncy", name: "Bouncy", kind: "spring", category: "Springs", lite: false,
      params: { duration: 0.55, bounce: 0.45, velocity: 0 } },
    { schemaVersion: 1, id: "spring-settle", name: "Settle", kind: "spring", category: "Springs", lite: false,
      params: { duration: 0.8, bounce: 0, velocity: 0 } },
    { schemaVersion: 1, id: "spring-heavy", name: "Heavy", kind: "spring", category: "Springs", lite: false,
      params: { duration: 1.1, bounce: 0.05, velocity: 0 } },
    { schemaVersion: 1, id: "spring-flick", name: "Flick", kind: "spring", category: "Springs", lite: false,
      params: { duration: 0.45, bounce: 0.3, velocity: 4 } },
    { schemaVersion: 1, id: "spring-float", name: "Float", kind: "spring", category: "Springs", lite: false,
      params: { duration: 1.4, bounce: -0.3, velocity: 0 } }
  ];

  function inRange(v, r) { return typeof v === "number" && isFinite(v) && v >= r[0] && v <= r[1]; }

  function isObject(v) { return !!v && typeof v === "object" && !Array.isArray(v); }

  /* Settings of a template are merged over its own, so the nested ones must have the right shape. */
  function validSettings(st) {
    return st == null || (isObject(st) && (st.controls == null || isObject(st.controls)) && (st.brand == null || isObject(st.brand)) &&
      (st.duration == null || inRange(st.duration, [0, 600])) &&
      (st.curve == null || (Array.isArray(st.curve) && st.curve.length === 4 && st.curve.every(function (n) { return typeof n === "number" && isFinite(n); }))));
  }

  /* The known fields of a preset that passed validate(). */
  function clean(p) {
    var s = p.params, params = p.kind === "curve" ? { curve: s.curve.slice() } : (p.kind === "saas" ? { presetId: s.presetId, settings: s.settings || {} } : {});
    if (p.kind === "spring") { ["duration", "bounce", "velocity", "mass"].forEach(function (k) { if (s[k] != null) { params[k] = s[k]; } }); }
    return { schemaVersion: SCHEMA_VERSION, id: p.id, name: safe.text(p.name, 60, "Preset"), kind: p.kind, category: safe.text(p.category, 40, "My presets"), lite: p.lite === true, params: params };
  }

  /* Returns { ok, errors[] }. Never throws. */
  function validate(p) {
    var errors = [];
    if (!p || typeof p !== "object") { return { ok: false, errors: ["Preset is not an object."] }; }
    if (p.schemaVersion !== SCHEMA_VERSION) { errors.push("Unsupported schemaVersion: " + p.schemaVersion + "."); }
    if (typeof p.id !== "string" || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(p.id)) {
      errors.push("id must be 1-64 lowercase letters, digits or hyphens.");
    }
    if (typeof p.name !== "string" || !p.name.trim() || p.name.length > 60) {
      errors.push("name must be 1-60 characters.");
    }
    if (p.kind === "spring") {
      var s = p.params || {};
      if (!inRange(s.duration, RANGES.spring.duration)) { errors.push("duration must be 0.05-10 s."); }
      if (!inRange(s.bounce, RANGES.spring.bounce)) { errors.push("bounce must be -0.95 to 0.95."); }
      if (s.velocity != null && !inRange(s.velocity, RANGES.spring.velocity)) { errors.push("velocity must be -20 to 20."); }
      if (s.mass != null && !inRange(s.mass, RANGES.spring.mass)) { errors.push("mass must be 0.01-100."); }
    } else if (p.kind === "curve") {
      var c = p.params && p.params.curve;
      if (!Array.isArray(c) || c.length !== 4) { errors.push("curve must be [x1, y1, x2, y2]."); }
      else {
        if (!inRange(c[0], RANGES.curve.x) || !inRange(c[2], RANGES.curve.x)) { errors.push("curve x values must be 0-1."); }
        if (!inRange(c[1], RANGES.curve.y) || !inRange(c[3], RANGES.curve.y)) { errors.push("curve y values must be -2 to 3."); }
      }
    } else if (p.kind === "saas") {
      var sp = p.params || {};
      if (typeof sp.presetId !== "string" || !sp.presetId.trim()) { errors.push("saas preset requires presetId."); }
      if (!validSettings(sp.settings)) { errors.push("saas preset has damaged settings."); }
    } else {
      errors.push("kind must be spring, curve or saas.");
    }
    return { ok: errors.length === 0, errors: errors };
  }

  /* Library file for export/backup: { format, schemaVersion, exported, presets[] }. */
  function exportLibrary(presets, isoDate) {
    return JSON.stringify({
      format: "motionforge-presets",
      schemaVersion: SCHEMA_VERSION,
      exported: isoDate,
      presets: presets
    }, null, 2);
  }

  /* Parses a library file; keeps valid presets and reports the rest. */
  function importLibrary(text) {
    var data, kept = [], rejected = [], i, r;
    try { data = safe.parse(text); } catch (e) { return { presets: [], rejected: [{ index: -1, errors: [e.message] }] }; }
    if (!data || data.format !== "motionforge-presets" || !(data.presets instanceof Array)) {
      return { presets: [], rejected: [{ index: -1, errors: ["Not a MotionForge preset file."] }] };
    }
    if (data.schemaVersion > SCHEMA_VERSION) {
      return { presets: [], rejected: [{ index: -1, errors: ["This file was made by a newer MotionForge. Update to import it."] }] };
    }
    if (data.presets.length > MAX_PRESETS) {
      return { presets: [], rejected: [{ index: -1, errors: ["The file has more than " + MAX_PRESETS + " presets."] }] };
    }
    for (i = 0; i < data.presets.length; i++) {
      r = validate(data.presets[i]);
      if (r.ok) { kept.push(clean(data.presets[i])); } else { rejected.push({ index: i, errors: r.errors }); }
    }
    return { presets: kept, rejected: rejected };
  }

  return {
    SCHEMA_VERSION: SCHEMA_VERSION,
    BUILT_IN: BUILT_IN,
    validate: validate,
    exportLibrary: exportLibrary,
    importLibrary: importLibrary
  };
});
