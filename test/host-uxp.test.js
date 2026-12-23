"use strict";
/*
 * Runs every host.test.js scenario against the generated UXP host
 * (host/aehost.js), and checks aehost.js is current with
 * scripts/gen-aehost.js. host.test.js itself compares both hosts' answers.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

process.env.MF_HOST_KIND = "uxp";
require("./host.test.js");

test("aehost.js is generated from hostscript.jsx and up to date (npm run gen:uxp)", () => {
  const { generate, lf } = require("../scripts/gen-aehost.js");
  assert.equal(lf(fs.readFileSync(path.join(__dirname, "../host/aehost.js"), "utf8")), generate());
});

test("every host function the panel calls exists in the host", () => {
  const dir = path.join(__dirname, "../panel/js");
  const files = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { walk(p); } else if (/\.js$/.test(e.name)) { files.push(p); }
    }
  })(dir);
  const called = new Set();
  for (const f of files) {
    for (const m of fs.readFileSync(f, "utf8").matchAll(/["'`](mf[A-Z][A-Za-z]+)["'`]/g)) { called.add(m[1]); }
  }
  const host = new Set(Object.keys(require("../host/aehost.js")));
  assert.ok(called.size > 20, "found the panel's calls");
  assert.deepEqual([...called].filter((n) => !host.has(n)).sort(), [], "the panel calls these, but no host has them");
});
