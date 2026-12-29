/* Loads every template file in Node (tests, build scripts). The panel uses script tags instead. */
"use strict";
module.exports = ["ui", "micro", "type"].map(function (n) { return require("./" + n + ".js"); });
