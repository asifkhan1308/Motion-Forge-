/*
 * What every SaaS Kit template has to live up to, checked over the whole
 * catalog: each control does something, motion runs forward in time, words
 * can be read.
 */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");

const S = require("../core/saas.js");
const P = require("../core/saas-parts.js");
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

test("every template has its details written, and they name its real controls", () => {
  const known = new Set(), wrong = [];
  S.PRESETS.forEach((p) => p.controls.forEach((c) => { if (/[a-z)] [A-Z(]/.test(c.label)) { known.add(c.label); } }));
  S.PRESETS.forEach((p) => {
    const d = S.details(p), own = p.controls.map((c) => c.label), overlaps = (a) => own.some((o) => o.includes(a) || a.includes(o));
    [["description", d.about, 15], ["best for", d.bestFor, 15], ["tip", d.tip, 25]].forEach(([what, text, min]) => {
      if (text.length < min || !/[.!?]$/.test(text)) { wrong.push(p.id + " " + what + ": " + JSON.stringify(text)); }
      if (/B\u00E9zier|sourceRect|Expression-driven|undefined|\bNaN\b/i.test(text)) { wrong.push(p.id + " " + what + " is not plain language"); }
    });
    known.forEach((label) => { if (d.tip.includes(label) && !overlaps(label) && !(label === "Tilt X" && /Style tab/.test(d.tip))) { wrong.push(p.id + " tip names " + label + ", which it does not have"); } });
    if (d.tip.includes("chart data box") && !d.data) { wrong.push(p.id + " tip promises a data box"); }
    if (p.type !== "modifier" ? !d.inside.length || !d.layers : !d.animates.length) { wrong.push(p.id + " does not say what is inside"); }
    if (!(d.seconds > 0)) { wrong.push(p.id + " has no length"); }
  });
  assert.deepEqual(wrong, []);
});

test("no two templates share a name or a description", () => {
  ["name", "description"].forEach((key) => {
    const seen = {};
    S.PRESETS.forEach((p) => { const k = p[key].toLowerCase(); assert.ok(!seen[k], p.id + " and " + seen[k] + " have the same " + key); seen[k] = p.id; });
  });
});

test("the still picture on a card shows the template's words, large enough to read", () => {
  const wrong = [], oneByOne = ["social-countdown-live", "social-progress-chapters", "type-word-stack", "type-countdown-321"];
  S.PRESETS.forEach((p) => {
    const st = S.defaultSettings(p), b = S.buildContents(p, st, HD), at = S.posterAt(p, st);
    assert.ok(at > 0 && at <= 1, p.id + " poster at " + at);
    if (!b || p.type === "modifier" || b.mid != null) { return; }
    const texts = b.layers.filter((l) => l.t === "t"), seen = P.look(b, at * b.dur).filter((x) => x.w != null && x.v[0][0] > 50);
    if (texts.length && seen.length < (oneByOne.includes(p.id) ? 1 : texts.length * 0.5)) { wrong.push(p.id + " shows " + seen.length + " of " + texts.length + " texts at " + at); }
    texts.forEach((l) => { if (l.sz < (/Clock/.test(l.n) ? 11 : 13)) { wrong.push(p.id + " text " + l.n + " is " + l.sz + " px"); } });
  });
  assert.deepEqual(wrong, []);
});

test("the template guide in docs is up to date", () => {
  const guide = require("../scripts/gen-template-guide.js"), text = require("node:fs").readFileSync(guide.FILE, "utf8").replace(/\r\n/g, "\n");
  assert.ok(text === guide.build(), "run npm run gen");
  assert.equal((text.match(/^### /gm) || []).length, S.PRESETS.length);
});

test("the panel can play and save every sound the templates use", () => {
  const src = require("node:fs").readFileSync(require("node:path").join(__dirname, "..", "panel", "js", "saas-preview.js"), "utf8");
  const from = src.indexOf("  var SFX_SECONDS"), to = src.indexOf("  function buildSfxWavBlob");
  assert.ok(from > 0 && to > from);
  const make = new Function("clamp", src.slice(from, to) + "; return sfxSamples;")((v, lo, hi) => Math.max(lo, Math.min(hi, v)));
  const seen = {};
  S.PRESETS.filter((p) => p.category === "sound-sfx").forEach((p) => {
    assert.ok(!seen[p.sfxKind], p.id + " sounds the same as " + seen[p.sfxKind]);
    seen[p.sfxKind] = p.id;
    p.controls.filter((c) => c.key === "pitchHz").forEach((c) => [c.min, c.default, c.max].forEach((hz) => {
      const s = make(p.sfxKind, { pitchHz: hz, volume: 80 }, 44100), peak = s.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
      assert.ok(s.every(isFinite) && peak > 0.15 && peak < 0.985, p.id + " at " + hz + " Hz peaks at " + peak);
      assert.ok(Math.abs(s[s.length - 1]) < 0.06, p.id + " ends without a click");
    }));
  });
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
