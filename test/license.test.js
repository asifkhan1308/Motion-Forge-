"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("../core/license.js");
const product = Object.assign({}, require("../core/product.js"), { store: { productId: "PROD123" } });
const DAY = L.DAY, T0 = Date.UTC(2027, 0, 1);
const KEY = "85DB562A-C11D4B06-A2335A6B-8C079166";

test("keys are normalized; anything else is refused before any network call", () => {
  assert.equal(L.normalizeKey(" 85db562a-c11d4b06-a2335a6b-8c079166 \n"), KEY);
  assert.equal(L.normalizeKey("85DB562A - C11D4B06 - A2335A6B - 8C079166"), KEY);
  for (const bad of ["", null, "hello", "85DB562A-C11D4B06-A2335A6B", "85DB562A-C11D4B06-A2335A6B-8C07916Z", KEY + "-00000000"]) {
    assert.equal(L.normalizeKey(bad), null, String(bad));
  }
});

test("the verify request carries the product id, the key and whether to count this computer", () => {
  assert.deepEqual(L.verifyRequest(product, KEY, true), { url: "https://api.gumroad.com/v2/licenses/verify",
    fields: { product_id: "PROD123", license_key: KEY, increment_uses_count: "true" } });
  assert.equal(L.verifyRequest(product, KEY, false).fields.increment_uses_count, "false");
});

test("Gumroad answers become plain reasons, and say whether to give up", () => {
  const good = { success: true, uses: 1, purchase: { email: "buyer@example.com", refunded: false } };
  assert.deepEqual(L.interpret(200, good, product, true), { ok: true, email: "buyer@example.com", uses: 1 });
  const cases = [
    [404, { success: false, message: "That license does not exist for the provided product." }, true, /not a MotionForge Pro key/],
    [200, { success: true, uses: 1, purchase: { refunded: true } }, true, /refunded/],
    [200, { success: true, uses: 1, purchase: { disputed: true } }, true, /disputed/],
    [200, { success: true, uses: 1, purchase: { subscription_cancelled_at: "2027-01-01" } }, true, /subscription/],
    [200, { success: true, uses: 3, purchase: {} }, true, /already active on 2 computers/],
    [503, { success: false, message: "busy" }, false, /not answering/],
    [0, null, false, /internet connection/]
  ];
  for (const [status, body, permanent, re] of cases) {
    const r = L.interpret(status, body, product, true);
    assert.equal(r.ok, false); assert.equal(r.permanent, permanent, JSON.stringify(body)); assert.match(r.reason, re);
  }
  assert.equal(L.interpret(200, { success: true, uses: 9, purchase: {} }, product, false).ok, true, "a background check never counts as a new computer");
});

test("Pro works between checks, keeps working offline for the grace period, then pauses", () => {
  const rec = { key: KEY, email: "a@b.c", activatedAt: T0, checkedAt: T0 };
  assert.deepEqual(L.state(null, product, T0), { pro: false, status: "free", message: "Free edition." });
  assert.equal(L.state(rec, product, T0 + 6 * DAY).status, "pro");
  assert.equal(L.needsCheck(rec, product, T0 + 6 * DAY), false);
  const due = L.state(rec, product, T0 + 10 * DAY);
  assert.deepEqual([due.pro, due.status, due.daysLeft], [true, "check-due", 20]);
  assert.equal(L.needsCheck(rec, product, T0 + 10 * DAY), true);
  const lapsed = L.state(rec, product, T0 + 31 * DAY);
  assert.deepEqual([lapsed.pro, lapsed.status], [false, "lapsed"]);
  assert.match(lapsed.message, /Check key/);
});

test("a failed check only revokes when the failure is permanent", () => {
  const rec = { key: KEY, email: "a@b.c", activatedAt: T0, checkedAt: T0 };
  assert.equal(L.afterCheck(rec, { ok: false, permanent: false, reason: "offline" }, T0 + 9 * DAY), rec, "offline keeps the record");
  const ok = L.afterCheck(rec, { ok: true, email: "a@b.c" }, T0 + 9 * DAY);
  assert.deepEqual([ok.checkedAt, ok.activatedAt, ok.revoked], [T0 + 9 * DAY, T0, undefined]);
  const gone = L.afterCheck(rec, { ok: false, permanent: true, reason: "refunded" }, T0 + 9 * DAY);
  assert.deepEqual([L.state(gone, product, T0 + 9 * DAY).pro, L.state(gone, product, T0 + 9 * DAY).message], [false, "refunded"]);
  assert.equal(L.needsCheck(gone, product, T0 + 99 * DAY), false, "a revoked key is not checked again in the background");
});

test("what Free can and cannot use", () => {
  const free = L.state(null, product, T0), pro = L.state({ key: KEY, checkedAt: T0 }, product, T0);
  for (const id of ["layers", "springs", "curves", "library"]) assert.equal(L.tabLocked(id, free, product), false, id);
  for (const id of ["saas", "composer", "reel", "harmony", "expressions"]) {
    assert.equal(L.tabLocked(id, free, product), true, id);
    assert.equal(L.tabLocked(id, pro, product), false, id);
  }
  assert.equal(L.featureLocked("bake", free, product), true);
  assert.equal(L.featureLocked("bake", pro, product), false);
  const presets = require("../core/presets.js").BUILT_IN, curves = require("../core/easing.js").PRESETS;
  assert.ok(presets.some((p) => !L.presetLocked(p, free)) && presets.some((p) => L.presetLocked(p, free)), "some springs free, some Pro");
  assert.ok(curves.some((p) => !L.presetLocked(p, free)) && curves.some((p) => L.presetLocked(p, free)), "some curves free, some Pro");
  assert.equal(L.presetLocked({ id: "mine", kind: "spring" }, free), false, "your own presets are never locked");
  assert.ok(presets.every((p) => !L.presetLocked(p, pro)));
  assert.equal(presets[0].lite, true, "the default spring is free, so Springs opens unlocked");
});

test("every Pro tab has a pitch and exists in the panel", () => {
  const fs = require("node:fs"), path = require("node:path");
  const src = fs.readdirSync(path.join(__dirname, "../panel/js")).filter((f) => f.endsWith(".js")).map((f) => fs.readFileSync(path.join(__dirname, "../panel/js", f), "utf8")).join("\n");
  for (const id of product.proTabs) {
    assert.ok(new RegExp('MF\\.modules\\.push\\(\\{\\s*id: "' + id + '"').test(src), id + " is a tab");
    assert.ok(product.pitch[id] && product.pitch[id].length, id + " has a pitch");
  }
});

test("a build without a store product ID is a developer build with everything open", () => {
  const dev = Object.assign({}, product, { store: { productId: "" } });
  const st = L.state(null, dev, T0);
  assert.deepEqual([st.pro, st.status], [true, "dev"]);
  assert.match(st.message, /product ID/);
  assert.equal(L.tabLocked("saas", st, dev), false);
  const shipped = require("../core/product.js");
  assert.equal(L.state(null, shipped, T0).status === "dev", !shipped.store.productId, "dev exactly when product.js has no product ID");
});
