/* Half of the templates in After Effects (see parts-helpers.js); in two files because the runner plays files side by side. */
"use strict";
const test = require("node:test");
const H = require("./parts-helpers.js");

test("cep: every template builds, and moves in After Effects exactly like its preview (1 of 2)", () => H.everyTemplate("cep", 0, 2, H.compare));
