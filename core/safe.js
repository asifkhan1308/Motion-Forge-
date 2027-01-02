/*
 * MotionForge core: what comes in from files, and what goes out as code.
 *
 * Preset files get shared between people, so nothing in one is trusted: every
 * importer copies the fields it knows, with the type and range it expects, and
 * drops the rest. Text that ends up in a script (.jsx) goes through literal()
 * or comment(), so a name can never become code.
 *
 * Pure JS (UMD).
 */
(function (root, factory) {
  var api = factory();
  if (typeof window !== "undefined" && window.document) { window.MF = window.MF || {}; window.MF.safe = api; }
  else { module.exports = api; }
})(this, function () {
  "use strict";

  var MAX_FILE = 5 * 1024 * 1024, MAX_ITEMS = 2000;

  /* ---------- Out: text inside a script ---------- */

  /* A value as an ES3 literal in plain ASCII: a .jsx file is read in the system's code page. */
  function literal(v) {
    return JSON.stringify(v === undefined ? null : v).replace(/[\u007f-\uffff]/g, function (ch) { return "\\u" + ("000" + ch.charCodeAt(0).toString(16)).slice(-4); });
  }

  /* Text for a block comment: one line of plain ASCII that cannot end the comment. */
  function comment(v) { return literal(String(v == null ? "" : v)).slice(1, -1).replace(/\*(?=\/)/g, "* "); }

  /* ---------- In: values from a file ---------- */

  /* Parses a file's text. Throws an Error with a sentence for the user. */
  function parse(text) {
    if (typeof text !== "string") { throw new Error("The file is empty."); }
    if (text.length > MAX_FILE) { throw new Error("The file is larger than 5 MB, so it is not a preset file."); }
    try { return JSON.parse(text); } catch (e) { throw new Error("File is not valid JSON."); }
  }

  /* One line of text without control characters, at most max long; fallback when it is not text or is empty. */
  function text(v, max, fallback) {
    var s = typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").trim().slice(0, max) : "";
    return s || (fallback === undefined ? "" : fallback);
  }

  function number(v, lo, hi, fallback) {
    return typeof v === "number" && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;
  }

  function oneOf(v, list, fallback) { return list.indexOf(v) >= 0 ? v : fallback; }

  function id(v) { return typeof v === "string" && /^[a-z0-9][a-z0-9-]{0,63}$/.test(v) ? v : null; }

  /* A name for a setting: a plain word, never one of JavaScript's own. */
  function key(v) { return typeof v === "string" && /^[a-zA-Z]\w{0,39}$/.test(v) && !(v in {}) ? v : null; }

  /* A copy of model in which every field that value has with the same type takes value's. */
  function like(value, model) {
    var out = {}, v = value && typeof value === "object" ? value : {};
    Object.keys(model).forEach(function (k) {
      var m = model[k], x = Object.prototype.hasOwnProperty.call(v, k) ? v[k] : undefined;
      if (Array.isArray(m)) { out[k] = Array.isArray(x) && x.length === m.length && x.every(function (n) { return typeof n === "number" && isFinite(n); }) ? x.slice() : m.slice(); }
      else if (typeof m === "number") { out[k] = number(x, -1e6, 1e6, m); }
      else if (typeof m === "string") { out[k] = text(x, 200, m); }
      else { out[k] = typeof x === typeof m ? x : m; }
    });
    return out;
  }

  return {
    MAX_ITEMS: MAX_ITEMS, literal: literal, comment: comment, parse: parse,
    text: text, number: number, oneOf: oneOf, id: id, key: key, like: like
  };
});
