/*
 * What every SaaS Kit template has to live up to, checked over the whole
 * catalog: each control does something, motion runs forward in time, words
 * can be read.
 */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");

const S = require("../core/saas.js");
const HD = { width: 1920, height: 1080 };

/* Everything about a template that After Effects is told, for one set of settings. */
function told(p, st) {
  const mode = p.type === "modifier" ? "modifier" : "component", y = S.buildApplyPayload(p, st, { mode, startTime: 0, comp: HD });
  return JSON.stringify([y.tracks, y.build, y.threeD, y.autoFloat && y.floatPx, mode === "modifier" ? S.buildContents(p, st, HD) : null]);
}

test("every control of every template changes what you see", () => {
  const idle = [];
  S.PRESETS.forEach((p) => {
    const before = told(p, S.defaultSettings(p));
    p.controls.forEach((c) => {
      const tries = c.type === "slider" ? [c.min, c.max] : c.type === "toggle" ? [!c.default] : c.type === "select" ? c.options : [/^[\d.,\s-]+,[\d.,\s-]+$/.test(c.default) && c.default.split(",").length > 2 ? "9, 4, 31, 7" : "Something else 7"];
      if (!tries.some((v) => told(p, S.setControl(S.defaultSettings(p), c.key, v)) !== before)) { idle.push(p.id + " / " + c.label); }
    });
  });
  assert.deepEqual(idle, []);
});

test("motion keys run forward in time and hold real numbers, in every shape of comp", () => {
  const wrong = [];
  function tracks(k, where) {
    Object.keys(k || {}).forEach((q) => {
      const t = k[q];
      if (!t || !t.k) { return; }
      t.k.forEach((key, i) => {
        if (i && key[0] < t.k[i - 1][0] - 1e-9) { wrong.push(where + " " + q + " goes back from " + t.k[i - 1][0] + " to " + key[0]); }
        if (![key[0]].concat(key[1]).every((v) => isFinite(v))) { wrong.push(where + " " + q + " holds " + JSON.stringify(key)); }
      });
    });
  }
  [HD, { width: 1080, height: 1920 }, { width: 1080, height: 1080 }].forEach((comp) => {
    S.PRESETS.forEach((p) => {
      const b = S.buildContents(p, S.defaultSettings(p), comp);
      if (!b) { return; }
      b.layers.forEach((l) => {
        const at = p.id + " / " + l.n;
        tracks(l.k, at);
        if (l.ck) { tracks({ window: l.ck }, at); }
        if (l.t !== "t") { l.g.forEach((g) => { tracks(g.k, at + " / " + g.n); g.i.forEach((it, i) => tracks(it.k, at + " / " + g.n + " #" + i)); }); }
      });
    });
  });
  assert.deepEqual(wrong, []);
});

test("a zoom brings its focus point to the middle, and never shows the edge of the layer", () => {
  const frame = { w: 1920, h: 1080 };
  ["cam-auto-zoom", "cam-crop-zoom", "cam-ken-burns"].forEach((id) => {
    const p = S.getPreset(id);
    [[62, 42], [50, 50], [0, 100], [100, 0]].forEach(([fx, fy]) => {
      const st = S.setControl(S.setControl(S.defaultSettings(p), "focusX", fx), "focusY", fy), end = S.outerAt(p, st, 1, frame);
      const point = [(fx - 50) / 100 * frame.w * end.sx + end.dx, (fy - 50) / 100 * frame.h * end.sy + end.dy], room = [(end.sx - 1) * frame.w / 2, (end.sy - 1) * frame.h / 2];
      [0.1, 0.3, 0.6, 1].forEach((u) => {
        const m = S.outerAt(p, st, u, frame);
        assert.ok(Math.abs(m.dx) <= (m.sx - 1) * frame.w / 2 + 1e-6 && Math.abs(m.dy) <= (m.sy - 1) * frame.h / 2 + 1e-6, id + " covers the frame at " + u);
      });
      [0, 1].forEach((i) => {
        const moved = Math.abs([end.dx, end.dy][i]);
        assert.ok(Math.abs(point[i]) < 0.01 || Math.abs(moved - room[i]) < 0.01, id + " focus " + [fx, fy] + " ends at " + point);
      });
    });
  });
});

test("a scroll travels its distance in even steps and rests in between", () => {
  const p = S.getPreset("cam-parallax-scroll"), at = (stops, u) => S.outerAt(p, S.setControl(S.setControl(S.defaultSettings(p), "stops", stops), "scrollDist", 900), u).dy;
  assert.equal(at(0, 1), -900);
  assert.equal(at(2, 0), 0);
  assert.equal(at(2, 1), -900);
  const rests = [];
  for (let u = 0.01; u < 1; u += 0.01) { if (Math.abs(at(2, u) - at(2, u - 0.01)) < 1e-9) { rests.push(Math.round(at(2, u))); } }
  assert.deepEqual([...new Set(rests)], [-300, -600]);
  assert.ok(rests.length >= 20, "each rest is long enough to read something");
});
