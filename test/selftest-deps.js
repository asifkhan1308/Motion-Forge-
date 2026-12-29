/*
 * What core/selftest.js gets from the panel, for tests: the panel's own
 * payload builders (springs.js, curves.js) and a call() into a simulated host.
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

module.exports = function selfTestDeps(call) {
  const ctx = { window: {}, performance: { now: () => 0 } };
  ctx.window.MF = { ui: { el: () => ({}), round: (v, d) => Math.round(v * 10 ** d) / 10 ** d },
    easing: require("../core/easing.js"), spring: require("../core/spring.js"), presets: require("../core/presets.js"), rig: require("../core/rig.js") };
  vm.createContext(ctx);
  for (const f of ["springs.js", "curves.js"]) { vm.runInContext(fs.readFileSync(path.join(__dirname, "../panel/js", f), "utf8"), ctx); }
  const mods = Object.fromEntries(ctx.window.MF.modules.map((m) => [m.id, m]));
  const calls = [];
  return {
    calls,
    call: (fn, args) => { calls.push(fn); return call(fn, args || {}); },
    rig: ctx.window.MF.rig, spring: ctx.window.MF.spring, presets: ctx.window.MF.presets,
    saas: require("../core/saas.js"), composer: require("../core/composer.js"), expressions: require("../core/expressions.js"),
    springTargets: mods.springs._targets, curveTargets: mods.curves._targets, easePayload: mods.curves._payload
  };
};
