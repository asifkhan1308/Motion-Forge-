/*
 * Live check of the Gumroad license API against core/license.js: sends one
 * verify request with a key that cannot exist and checks that interpret()
 * reads Gumroad's real answer as "not a MotionForge key, give up".
 * Run in CI (network needed): node scripts/check-gumroad.js
 * With GUMROAD_PRODUCT_ID set it uses your real product, so it also proves
 * the product ID is right (an unknown product answers differently).
 */
"use strict";
const L = require("../core/license.js");
const product = Object.assign({}, require("../core/product.js"));
product.store = Object.assign({}, product.store, { productId: process.env.GUMROAD_PRODUCT_ID || "motionforge-contract-check" });

(async () => {
  const rq = L.verifyRequest(product, "00000000-00000000-00000000-00000000", false);
  const res = await fetch(rq.url, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(rq.fields) });
  const text = await res.text();
  let body = null;
  try { body = JSON.parse(text); } catch (e) { /* not JSON */ }
  console.log("Gumroad answered HTTP " + res.status + ": " + text.slice(0, 300));
  const r = L.interpret(res.status, body, product, false);
  console.log("MotionForge reads it as:", JSON.stringify(r));
  if (r.ok || !r.permanent || !/not a MotionForge Pro key/.test(r.reason)) {
    console.error("MISMATCH: a key that cannot exist must read as permanently not a MotionForge key.");
    process.exit(1);
  }
  console.log("OK: Gumroad's answer and core/license.js agree.");
})().catch((e) => { console.error("Could not reach Gumroad: " + e.message); process.exit(1); });
