/* Every template in other comps than HD (see parts-helpers.js). */
"use strict";
const test = require("node:test");
const H = require("./parts-helpers.js");

[[1080, 1920, "vertical"], [1080, 1080, "square"], [3840, 2160, "4K"]].forEach(([width, height, name]) => {
  test("templates hold in a " + name + " comp: cards stay inside, full frames fill it", () => H.everyTemplateAt(width, height));
});
