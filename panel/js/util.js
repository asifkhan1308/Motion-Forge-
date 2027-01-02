/*
 * MF.util: helpers every tab shares. Saved JSON in the panel's local storage,
 * the clipboard, timecodes and form posts. No DOM building here (see ui.js).
 */
(function () {
  "use strict";

  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

  function parseJson(text) { try { return JSON.parse(text); } catch (e) { return null; } }

  function kind(v) { return Array.isArray(v) ? "list" : v === null ? "null" : typeof v; }

  /* A saved value, or fallback when there is none, it is damaged, or it is not the kind of value the fallback is. */
  function readJson(key, fallback) {
    var v = null;
    try { v = parseJson(window.localStorage.getItem(key)); } catch (e) { /* storage unavailable */ }
    return v == null || (fallback != null && kind(v) !== kind(fallback)) ? fallback : v;
  }

  /* Saves a value; null removes it. False when the panel has no storage. */
  function writeJson(key, val) {
    try {
      if (val === null) { window.localStorage.removeItem(key); } else { window.localStorage.setItem(key, JSON.stringify(val)); }
      return true;
    } catch (e) { return false; }
  }

  function copyWithSelection(text) {
    var ta = document.createElement("textarea"), ok = false;
    ta.value = text;
    ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus(); ta.select();
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    ta.remove();
    return !!ok;
  }

  /* Resolves true when the text is on the clipboard. Never rejects. */
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return copyWithSelection(text); });
    }
    return Promise.resolve(copyWithSelection(text));
  }

  /* 2.5 s at 30 fps -> "00:02:15" */
  function timecode(sec, fps) {
    fps = fps || 30;
    var whole = Math.round(fps), frames = Math.round(Math.max(0, Number(sec) || 0) * fps), total = Math.floor(frames / whole);
    function pad(n) { return n < 10 ? "0" + n : String(n); }
    return pad(Math.floor(total / 60)) + ":" + pad(total % 60) + ":" + pad(frames % whole);
  }

  /* Links and license checks go out over https only. */
  function isHttps(url) { return /^https:\/\/[a-z0-9]/i.test(String(url)); }

  function formBody(fields) {
    return Object.keys(fields).map(function (k) { return encodeURIComponent(k) + "=" + encodeURIComponent(fields[k]); }).join("&");
  }

  /* POSTs a form with fetch; resolves { status, body } with body parsed JSON or null. Never rejects. */
  function postForm(url, fields) {
    if (!isHttps(url)) { return Promise.resolve({ status: 0, body: null }); }
    return fetch(url, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: formBody(fields) })
      .then(function (r) { return r.text().then(function (t) { return { status: r.status, body: parseJson(t) }; }); })
      .then(null, function () { return { status: 0, body: null }; });
  }

  window.MF = window.MF || {};
  window.MF.util = {
    clone: clone, clamp: clamp, parseJson: parseJson, readJson: readJson, writeJson: writeJson,
    copyText: copyText, timecode: timecode, isHttps: isHttps, formBody: formBody, postForm: postForm
  };
})();
