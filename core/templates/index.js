/* Loads every template file in Node (tests, build scripts). The panel uses script tags instead. */
"use strict";
module.exports = ["ui", "micro", "type", "data", "scene", "product", "team", "reel", "app", "social", "shop"].map(function (n) { return require("./" + n + ".js"); });
