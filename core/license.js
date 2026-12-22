/*
 * MotionForge core: license rules, with no network and no storage, so they
 * can be tested. panel/js/license.js does the talking and the saving.
 *
 * A license record is { key, email, activatedAt, checkedAt, revoked?, reason? }
 * with times in milliseconds. This is a deterrent, not DRM: it keeps honest
 * people honest and makes buying the easy path.
 */
(function (root, factory) {
  var api = factory();
  if (typeof window !== "undefined" && window.document) { window.MF = window.MF || {}; window.MF.licenseRules = api; }
  else if (typeof module === "object" && module.exports) { module.exports = api; }
  else { root.MF = root.MF || {}; root.MF.licenseRules = api; }
})(this, function () {
  "use strict";

  var DAY = 86400000;
  var GUMROAD_VERIFY = "https://api.gumroad.com/v2/licenses/verify";

  /* Gumroad keys look like 85DB562A-C11D4B06-A2335A6B-8C079166. Spaces and case do not matter. */
  function normalizeKey(raw) {
    var k = String(raw || "").replace(/\s+/g, "").toUpperCase();
    return /^[A-F0-9]{8}(-[A-F0-9]{8}){3}$/.test(k) ? k : null;
  }

  /* The request that checks a key. increment counts this computer as an activation. */
  function verifyRequest(product, key, increment) {
    return {
      url: GUMROAD_VERIFY,
      fields: { product_id: product.store.productId, license_key: key, increment_uses_count: increment ? "true" : "false" }
    };
  }

  /*
   * What Gumroad's answer means. Returns { ok: true, email, uses } or
   * { ok: false, reason, permanent }. permanent: the key will never work
   * (unknown, refunded, too many computers); otherwise try again later.
   */
  function interpret(status, body, product, increment) {
    if (!body || typeof body !== "object") {
      return { ok: false, permanent: false, reason: "The store did not answer (" + (status || "no connection") + "). Check your internet connection and try again." };
    }
    if (!body.success) {
      if (status === 404 || /does not exist/i.test(String(body.message || ""))) {
        return { ok: false, permanent: true, reason: "That key is not a MotionForge Pro key. Copy it again from your Gumroad receipt." };
      }
      if (status >= 500 || !status) { return { ok: false, permanent: false, reason: "The store is not answering right now. Try again in a few minutes." }; }
      return { ok: false, permanent: false, reason: String(body.message || "The store refused the key.") };
    }
    var p = body.purchase || {};
    if (p.refunded) { return { ok: false, permanent: true, reason: "This purchase was refunded, so the key no longer works." }; }
    if (p.chargebacked || p.disputed) { return { ok: false, permanent: true, reason: "This purchase is disputed, so the key is paused. Contact support." }; }
    if (p.subscription_ended_at || p.subscription_cancelled_at || p.subscription_failed_at) {
      return { ok: false, permanent: true, reason: "The subscription for this key has ended." };
    }
    var uses = Number(body.uses) || 0;
    if (increment && uses > product.maxDevices) {
      return { ok: false, permanent: true, reason: "This key is already active on " + product.maxDevices + " computers. Remove it from one of them, or contact support to move it." };
    }
    return { ok: true, email: String(p.email || ""), uses: uses };
  }

  /*
   * Where a record stands at time now:
   * { pro, status: "dev" | "free" | "pro" | "check-due" | "lapsed" | "revoked", message, daysLeft }
   * With no store product ID the build is a developer build: everything is
   * open, so it can be tested in After Effects before the store exists.
   */
  function state(record, product, now) {
    if (!product.store || !product.store.productId) {
      return { pro: true, status: "dev", message: "Developer build: the store is not connected (no product ID in core/product.js), so every Pro tab is open. Connect it before you sell." };
    }
    if (!record || !record.key) { return { pro: false, status: "free", message: "Free edition." }; }
    if (record.revoked) { return { pro: false, status: "revoked", message: record.reason || "This key no longer works." }; }
    var age = (now - (record.checkedAt || 0)) / DAY;
    if (age <= product.recheckDays) { return { pro: true, status: "pro", message: "Pro" + (record.email ? ", licensed to " + record.email : "") + "." }; }
    if (age <= product.graceDays) {
      return { pro: true, status: "check-due", daysLeft: Math.ceil(product.graceDays - age),
        message: "Pro. MotionForge could not reach the store to confirm your key; it keeps working offline for " + Math.ceil(product.graceDays - age) + " more days." };
    }
    return { pro: false, status: "lapsed", message: "Pro is paused: your key has not been confirmed for " + product.graceDays + " days. Connect to the internet and press Check key." };
  }

  /* After a check: the new record. A failed check that may be temporary keeps the old record. */
  function afterCheck(record, result, now) {
    if (result.ok) { return { key: record.key, email: result.email || record.email || "", activatedAt: record.activatedAt || now, checkedAt: now }; }
    if (result.permanent) { return { key: record.key, email: record.email || "", activatedAt: record.activatedAt, checkedAt: record.checkedAt, revoked: true, reason: result.reason }; }
    return record;
  }

  function needsCheck(record, product, now) {
    return !!(record && record.key && !record.revoked && (now - (record.checkedAt || 0)) / DAY > product.recheckDays);
  }

  function tabLocked(id, st, product) { return !st.pro && product.proTabs.indexOf(id) >= 0; }
  function featureLocked(name, st, product) { return !st.pro && product.proFeatures.indexOf(name) >= 0; }
  /* Built-in presets carry lite: true when they are free. Your own presets are always yours. */
  function presetLocked(preset, st) { return !st.pro && !!preset && preset.lite === false; }

  return {
    normalizeKey: normalizeKey, verifyRequest: verifyRequest, interpret: interpret, state: state,
    afterCheck: afterCheck, needsCheck: needsCheck, tabLocked: tabLocked, featureLocked: featureLocked,
    presetLocked: presetLocked, GUMROAD_VERIFY: GUMROAD_VERIFY, DAY: DAY
  };
});
