"use strict";

var test = require("node:test");
var assert = require("node:assert/strict");
var acorn = require("acorn");
var E = require("../core/expressions.js");

test("built-in expression library has 14 valid entries across all categories", function () {
  assert.ok(E.BUILT_IN.length >= 14, "expected at least 14 built-in expressions");
  var seen = {};
  E.BUILT_IN.forEach(function (item) {
    assert.ok(!seen[item.id], "duplicate id: " + item.id);
    seen[item.id] = true;
    var v = E.validateExpression(item);
    assert.equal(v.ok, true, item.id + " failed validation: " + v.errors.join(", "));
  });
});

test("every built-in expression compiles to strict ES3 (both raw and with AE Slider Controls)", function () {
  E.BUILT_IN.forEach(function (item) {
    var raw = E.compileExpression(item, E.defaultParamsFor(item), { attachSliders: false });
    assert.ok(raw.expression.indexOf(E.HEADER_PREFIX) === 0);
    assert.equal(raw.sliders.length, 0);
    assert.doesNotThrow(function () {
      acorn.parse(raw.expression, { ecmaVersion: 3 });
    }, "ES3 parse failed for raw " + item.id);

    var linked = E.compileExpression(item, E.defaultParamsFor(item), { attachSliders: true });
    assert.equal(linked.sliders.length, (item.params || []).length);
    assert.doesNotThrow(function () {
      acorn.parse(linked.expression, { ecmaVersion: 3 });
    }, "ES3 parse failed for slider-linked " + item.id);
    if (linked.sliders.length > 0) {
      assert.ok(linked.expression.indexOf('effect("') >= 0, "expected Slider effect lookup for " + item.id);
    }
  });
});

test("evaluateCurve produces expected overshoot, elastic snap, and bezier endpoints", function () {
  var overshoot = E.BUILT_IN.find(function (x) { return x.id === "expr-inertial-overshoot"; });
  var elastic = E.BUILT_IN.find(function (x) { return x.id === "expr-elastic-snap"; });
  var backOut = E.BUILT_IN.find(function (x) { return x.id === "expr-back-out-overshoot"; });
  var expoOut = E.BUILT_IN.find(function (x) { return x.id === "expr-expo-out-saas"; });
  var bezier = E.BUILT_IN.find(function (x) { return x.id === "expr-cubic-bezier-custom"; });

  function peakOf(item) {
    var max = -Infinity;
    for (var i = 0; i <= 100; i++) {
      var y = E.evaluateCurve(item, i / 100);
      if (y > max) { max = y; }
    }
    return max;
  }

  assert.ok(peakOf(overshoot) > 1.02, "custom overshoot should exceed 1.0");
  assert.ok(peakOf(elastic) > 1.02, "elastic snap should exceed 1.0");
  assert.ok(peakOf(backOut) > 1.02, "back-out overshoot should exceed 1.0");
  assert.ok(peakOf(expoOut) <= 1.0001, "expo out should not overshoot 1.0");
  assert.equal(E.evaluateCurve(bezier, 0), 0);
  assert.equal(E.evaluateCurve(bezier, 1), 1);
});

test("custom expression creation, validation, and JSON pack import/export round-trip", function () {
  var custom = E.createCustom({
    name: "Snappy Pop",
    category: "overshoot",
    curveKind: "backOut",
    description: "Custom card pop-in",
    params: [{ key: "s", label: "Overshoot", min: 0.5, max: 4, step: 0.1, default: 2.1 }],
    code: "var s = {{s}};\nvalue;"
  });
  assert.equal(custom.builtIn, false);
  assert.equal(E.validateExpression(custom).ok, true);

  var packed = E.exportPack([custom], "2026-01-01T00:00:00.000Z");
  var imported = E.importPack(packed);
  assert.equal(imported.expressions.length, 1);
  assert.equal(imported.rejected.length, 0);
  assert.equal(imported.expressions[0].name, "Snappy Pop");

  var badJson = E.importPack("{not valid json");
  assert.equal(badJson.expressions.length, 0);
  assert.equal(badJson.rejected.length, 1);

  var invalidItem = E.validateExpression({ id: "BAD ID", name: "", code: "   " });
  assert.equal(invalidItem.ok, false);
  assert.ok(invalidItem.errors.length >= 2);
});
