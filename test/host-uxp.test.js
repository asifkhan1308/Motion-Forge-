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
  const { generate } = require("../scripts/gen-aehost.js");
  assert.equal(fs.readFileSync(path.join(__dirname, "../host/aehost.js"), "utf8"), generate());
});
