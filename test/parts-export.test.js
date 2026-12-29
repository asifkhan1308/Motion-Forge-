/* Every template in the UXP host and in an exported script (see parts-helpers.js). */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const H = require("./parts-helpers.js");
const E = require("../core/ae-export.js");

test("uxp: every template builds", () => H.everyTemplate("uxp", 0, 1));

test("an exported project script builds every template like its preview, without the panel", () => {
  const h = H.open("cep");
  for (let i = 0; i < H.BUILT.length; i += 30) {
    const some = H.BUILT.slice(i, i + 30), items = some.map((p, k) => H.payload(h, p.id, null, { startTime: k * 0.5 }));
    const { sim, alerts } = H.runScript(E.generateAeProjectScript(H.kitOf(items)));
    assert.deepEqual(alerts, []);
    const kit = sim.comp("Launch film");
    assert.equal(kit.list.length, some.length + 2);
    assert.equal(kit.list[0].name, "CONTROLS");
    assert.equal(kit.list[kit.list.length - 1].name, "MF · Studio Backdrop");
    assert.equal(sim.project.saved, true, "asks where to save");
    items.forEach((pay) => {
      const L = kit.list.find((x) => x.name === "MF · " + pay.presetName);
      assert.equal(L.start, pay.startTime);
      assert.equal(L.source.parentFolder.name, "MotionForge Templates");
      if (i === 0) { H.compare(h, pay, L.source); } else { assert.equal(L.source.list.length, pay.build.layers.length, pay.presetId); }
    });
  }
});
