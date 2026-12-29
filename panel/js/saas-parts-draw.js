/*
 * Draws a compiled template (core/saas-parts.js) on a 2D canvas, the same
 * layers and keyframes the After Effects host builds, so a preview shows what
 * lands in the comp. The caller moves the origin to the card's centre and
 * scales one unit to one card pixel.
 */
(function (MF) {
  "use strict";

  var P = MF.saasParts;

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function css(c, a) {
    return "rgba(" + Math.round(c[0] * 255) + "," + Math.round(c[1] * 255) + "," + Math.round(c[2] * 255) + "," + clamp((c[3] == null ? 1 : c[3]) * (a == null ? 1 : a), 0, 1).toFixed(3) + ")";
  }

  /* ---------- Paths ---------- */

  function trace(c, q) {
    var i, a, b, r;
    if (q.s === "o") { c.moveTo(q.x, q.y - q.h / 2); c.ellipse(q.x, q.y, Math.max(0, q.w / 2), Math.max(0, q.h / 2), 0, -Math.PI / 2, Math.PI * 1.5); return; }
    if (q.s === "r") {
      r = Math.max(0, Math.min(q.r || 0, q.w / 2, q.h / 2));
      a = q.x - q.w / 2; b = q.y - q.h / 2;
      if (!r) { c.rect(a, b, q.w, q.h); return; }
      c.moveTo(a + r, b);
      c.arcTo(a + q.w, b, a + q.w, b + q.h, r);
      c.arcTo(a + q.w, b + q.h, a, b + q.h, r);
      c.arcTo(a, b + q.h, a, b, r);
      c.arcTo(a, b, a + q.w, b, r);
      c.closePath();
      return;
    }
    if (!q.v.length) { return; }
    c.moveTo(q.v[0][0], q.v[0][1]);
    for (i = 1; i < q.v.length; i++) { segment(c, q.v[i - 1], q.v[i]); }
    if (q.cl) { segment(c, q.v[q.v.length - 1], q.v[0]); c.closePath(); }
  }
  function segment(c, a, b) {
    if (!a[4] && !a[5] && !b[2] && !b[3]) { c.lineTo(b[0], b[1]); return; }
    c.bezierCurveTo(a[0] + a[4], a[1] + a[5], b[0] + b[2], b[1] + b[3], b[0], b[1]);
  }

  /* The part of a path between two percentages of its length, for Trim Paths. */
  function traceTrim(c, q, from, to) {
    var pts = [], i, j, v, a, b, u, w, len = [0], total, L0, L1, started = false;
    if (from > to) { i = from; from = to; to = i; }
    from = clamp(from, 0, 100) / 100; to = clamp(to, 0, 100) / 100;
    if (to - from <= 0.0005) { return; }
    if (q.s === "o") {
      c.ellipse(q.x, q.y, Math.max(0, q.w / 2), Math.max(0, q.h / 2), 0, -Math.PI / 2 + Math.PI * 2 * from, -Math.PI / 2 + Math.PI * 2 * to);
      return;
    }
    if (q.s === "r") { v = [[q.x + q.w / 2, q.y - q.h / 2], [q.x + q.w / 2, q.y + q.h / 2], [q.x - q.w / 2, q.y + q.h / 2], [q.x - q.w / 2, q.y - q.h / 2]].map(function (p) { return [p[0], p[1], 0, 0, 0, 0]; }); }
    else { v = q.v.slice(); }
    if (q.s === "r" || q.cl) { v.push(v[0]); }
    pts.push([v[0][0], v[0][1]]);
    for (i = 1; i < v.length; i++) {
      a = v[i - 1]; b = v[i];
      if (!a[4] && !a[5] && !b[2] && !b[3]) { pts.push([b[0], b[1]]); continue; }
      for (j = 1; j <= 14; j++) {
        u = j / 14; w = 1 - u;
        pts.push([
          w * w * w * a[0] + 3 * w * w * u * (a[0] + a[4]) + 3 * w * u * u * (b[0] + b[2]) + u * u * u * b[0],
          w * w * w * a[1] + 3 * w * w * u * (a[1] + a[5]) + 3 * w * u * u * (b[1] + b[3]) + u * u * u * b[1]
        ]);
      }
    }
    for (i = 1; i < pts.length; i++) { len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
    total = len[len.length - 1]; L0 = total * from; L1 = total * to;
    for (i = 1; i < pts.length; i++) {
      if (len[i] < L0 || len[i - 1] > L1 || len[i] === len[i - 1]) { continue; }
      if (!started) { u = clamp((L0 - len[i - 1]) / (len[i] - len[i - 1]), 0, 1); c.moveTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u); started = true; }
      u = clamp((L1 - len[i - 1]) / (len[i] - len[i - 1]), 0, 1);
      c.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u);
    }
  }

  /* ---------- Transforms ---------- */

  /* Applies keyed position, rotation and scale around the pivot; returns the opacity (0-1). */
  function move(c, k, px, py, t, lt) {
    var o = 1, v;
    if (!k) { return 1; }
    if (k.o) { o = clamp(P.at(k.o, t, lt) / 100, 0, 1); }
    if (k.p) { v = P.at(k.p, t, lt); c.translate(v[0], v[1]); }
    if (k.r || k.s) {
      c.translate(px, py);
      if (k.r) { c.rotate(P.at(k.r, t, lt) * Math.PI / 180); }
      if (k.s) { v = P.at(k.s, t, lt); c.scale(v[0] / 100 || 0.0001, v[1] / 100 || 0.0001); }
      c.translate(-px, -py);
    }
    return o;
  }

  function scaleOf(c) {
    var m = c.getTransform ? c.getTransform() : null;
    return m ? Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1 : 1;
  }

  /* ---------- Shapes ---------- */

  function drawItem(c, it, t, lt, alpha) {
    var o, i, j, n, ts = 0, te = 100, trimmed = !!it.tr || (it.k && (it.k.te || it.k.ts));
    c.save();
    o = alpha * move(c, it.k, it.px, it.py, t, lt);
    if (o <= 0.002) { c.restore(); return; }
    if (it.tr) { ts = it.tr[0]; te = it.tr[1]; }
    if (it.k && it.k.te) { te = P.at(it.k.te, t, lt); }
    if (it.k && it.k.ts) { ts = P.at(it.k.ts, t, lt); }
    c.beginPath();
    n = it.rp || [[1, 0, 0], [1, 0, 0]];
    for (j = 0; j < n[1][0]; j++) {
      for (i = 0; i < n[0][0]; i++) {
        if (it.rp) { c.save(); c.translate(i * n[0][1] + j * n[1][1], i * n[0][2] + j * n[1][2]); }
        it.q.forEach(function (q) { if (trimmed) { traceTrim(c, q, ts, te); } else { trace(c, q); } });
        if (it.rp) { c.restore(); }
      }
    }
    if (it.f) { c.fillStyle = css(it.f, o); c.fill(); }
    if (it.st) {
      c.strokeStyle = css(it.st, o); c.lineWidth = it.sw;
      c.lineCap = it.cp === 2 ? "round" : "butt"; c.lineJoin = it.cp === 2 ? "round" : "miter";
      if (it.da) { c.setLineDash(it.da); }
      c.stroke();
      if (it.da) { c.setLineDash([]); }
    }
    c.restore();
  }

  /* Only the shadow of a group's first filled shape: the shape itself is drawn far off canvas. */
  function dropShadow(c, g, sh, t, lt, alpha) {
    var far = 20000, s = scaleOf(c), it = null, i, o;
    for (i = 0; i < g.i.length && !it; i++) { if (g.i[i].f && !g.i[i].rp) { it = g.i[i]; } }
    if (!it) { return; }
    for (i = 0; i < sh.length; i++) {
      c.save();
      o = alpha * move(c, g.k, g.px, g.py, t, lt);
      o *= move(c, it.k, it.px, it.py, t, lt) * Math.min(1, it.f[3] * 1.15);
      c.shadowColor = css(sh[i].c, sh[i].a * o);
      c.shadowBlur = sh[i].b * s;
      c.shadowOffsetX = far; c.shadowOffsetY = sh[i].y * s;
      /* The offset is in canvas pixels, whatever the transform: undo it in card units. */
      var m = c.getTransform ? c.getTransform() : null;
      if (m) { c.setTransform(m.a, m.b, m.c, m.d, m.e - far, m.f); } else { c.translate(-far / s, 0); }
      c.beginPath();
      it.q.slice(0, 1).forEach(function (q) { trace(c, q); });
      c.fillStyle = "#000"; c.fill();
      c.restore();
    }
  }

  /* A blurred oval: a radial fade, far cheaper than a canvas filter. */
  function drawGlow(c, l, t, lt, alpha) {
    l.g.forEach(function (g) {
      c.save();
      var o = alpha * move(c, g.k, g.px, g.py, t, lt);
      g.i.forEach(function (it) {
        c.save();
        var oo = o * move(c, it.k, it.px, it.py, t, lt), q = it.q[0], gr, rx, ry, col = it.f || it.st;
        if (oo <= 0.002 || !col) { c.restore(); return; }
        if (q.s === "o" && it.f) {
          rx = q.w / 2 + l.bl * 1.1; ry = q.h / 2 + l.bl * 1.1;
          c.translate(q.x, q.y); c.scale(1, ry / rx);
          gr = c.createRadialGradient(0, 0, 0, 0, 0, rx);
          gr.addColorStop(0, css(col, oo)); gr.addColorStop(clamp((rx - l.bl * 2) / rx, 0.12, 0.8), css(col, oo * 0.82));
          gr.addColorStop(clamp((rx - l.bl) / rx, 0.35, 0.92), css(col, oo * 0.36)); gr.addColorStop(1, css(col, 0));
          c.fillStyle = gr; c.beginPath(); c.arc(0, 0, rx, 0, Math.PI * 2); c.fill();
        } else {
          if (typeof c.filter === "string") { c.filter = "blur(" + (l.bl * 0.5 * scaleOf(c)).toFixed(2) + "px)"; }
          drawItem(c, Object.assign({}, it, { k: null }), t, lt, oo);
        }
        c.restore();
      });
      c.restore();
    });
  }

  function drawShapes(c, l, t, lt, alpha) {
    if (l.bl) { drawGlow(c, l, t, lt, alpha); return; }
    l.g.forEach(function (g) {
      c.save();
      if (l.sh) { dropShadow(c, g, l.sh, t, lt, alpha); }
      var o = alpha * move(c, g.k, g.px, g.py, t, lt);
      if (o > 0.002) { g.i.forEach(function (it) { drawItem(c, it, t, lt, o); }); }
      c.restore();
    });
  }

  /* ---------- Text ---------- */

  function spaced(c, s, x, y, ls) {
    var i;
    if (!ls) { c.fillText(s, x, y); return; }
    if ("letterSpacing" in c) { c.letterSpacing = ls + "px"; c.fillText(s, x, y); c.letterSpacing = "0px"; return; }
    for (i = 0; i < s.length; i++) { c.fillText(s.charAt(i), x, y); x += c.measureText(s.charAt(i)).width + ls; }
  }
  function widthOf(c, s, ls) { return c.measureText(s).width + s.length * (ls || 0); }

  function ease3(u) { u = clamp(u, 0, 1); return 1 - Math.pow(1 - u, 3); }
  function inout3(u) { return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(2 - 2 * u, 3) / 2; }

  function drawText(c, b, l, t, lt, alpha) {
    var s = l.s, fam = b.css[l.ff], size = l.sz, ls, lines, widest = 0, o, fxs = l.fx || [], reveal = null, sweep = null, caret = "", step, i;
    var stack = '"' + fam[0] + '", ' + (/mono/i.test(fam[0]) ? "ui-monospace, Menlo, Consolas, monospace" : "system-ui, -apple-system, sans-serif");
    c.save();
    o = alpha * move(c, l.k, l.px, l.py, t, lt) * l.a;
    if (o <= 0.002) { c.restore(); return; }
    ls = (l.ls || 0) / 1000 * size;
    c.textAlign = "left"; c.textBaseline = "alphabetic";
    c.font = fam[1] + " " + size + "px " + stack;
    lines = s.split("\r");
    if (l.mw) {
      for (i = 0; i < lines.length; i++) { widest = Math.max(widest, widthOf(c, lines[i], ls)); }
      if (widest > l.mw) { size *= l.mw / widest; ls *= l.mw / widest; c.font = fam[1] + " " + size + "px " + stack; }
    }
    for (i = 0; i < fxs.length; i++) {
      var f = fxs[i], u = f.t1 > f.t0 ? clamp((t - f.t0) / (f.t1 - f.t0), 0, 1) : 1;
      if (f.d === "count") { s = P.countText(s, f.e === 2 ? u : (f.e === 1 ? inout3(u) : ease3(u)), f.from); }
      else if (f.d === "type") {
        step = Math.round(u * s.length);
        if (f.caret && (step < s.length ? t >= f.t0 - 0.4 : Math.floor((lt == null ? t : lt) * 2.2) % 2 === 0)) { caret = "|"; }
        s = s.substr(0, step) + caret;
      }
      else if (f.d === "in" && u < 1) { reveal = { f: f, off: -1 + 2 * u }; }
      else if (f.d === "out" && u > 0) { reveal = { f: f, off: 1 - 2 * u }; }
      else if (f.d === "sweep") { sweep = { f: f, u: f.lp && f.t1 > f.t0 ? (((lt == null ? t : lt) - f.t0) / (f.t1 - f.t0)) % 1 : u }; }
      else if (f.d === "track") { ls += f.from / 1000 * size * (1 - ease3(u)); }
    }
    if (s !== l.s) { lines = s.split("\r"); }
    c.fillStyle = css(l.c, o);

    var lead = l.lh * size, widths = lines.map(function (ln) { return widthOf(c, ln, ls); });
    function left(i) { return l.al === 1 ? l.x - (widths[i] - ls) / 2 : (l.al === 2 ? l.x - widths[i] + ls : l.x); }

    if (l.mk) {
      var ww = Math.max.apply(null, widths.concat(1)), x0 = l.al === 1 ? l.x - ww / 2 : (l.al === 2 ? l.x - ww : l.x);
      c.beginPath(); c.rect(x0 - size * 0.1, l.y - size * 0.92, ww + size * 0.2, size * 1.2 + (lines.length - 1) * lead); c.clip();
    }

    if (reveal) { drawReveal(c, l, lines, left, lead, size, ls, reveal, o); }
    else { lines.forEach(function (ln, i) { if (ln) { spaced(c, ln, left(i), l.y + i * lead, ls); } }); }

    if (sweep && sweep.u > 0 && sweep.u < 1) {
      var wMax = Math.max.apply(null, widths.concat(1)), lx = l.al === 1 ? l.x - wMax / 2 : (l.al === 2 ? l.x - wMax : l.x), bw = wMax * sweep.f.wd / 100, mid = lx - bw / 2 + (wMax + bw) * sweep.u;
      var gr = c.createLinearGradient(mid - bw / 2, 0, mid + bw / 2, 0);
      gr.addColorStop(0, css(sweep.f.c, 0)); gr.addColorStop(0.5, css(sweep.f.c, o)); gr.addColorStop(1, css(sweep.f.c, 0));
      c.fillStyle = gr;
      lines.forEach(function (ln, i) { if (ln) { spaced(c, ln, left(i), l.y + i * lead, ls); } });
    }
    c.restore();
  }

  /* Words, characters or lines arriving one after another, like a text animator with a ramp selector. */
  function drawReveal(c, l, lines, left, lead, size, ls, reveal, alpha) {
    var f = reveal.f, units = [], n = 0;
    lines.forEach(function (ln, li) {
      var re = f.by === "c" ? /\S/g : (f.by === "l" ? /\S.*\S|\S/g : /\S+/g), m;
      while ((m = re.exec(ln)) !== null) { units.push([m[0], left(li) + widthOf(c, ln.substr(0, m.index), ls), l.y + li * lead]); }
    });
    n = units.length;
    units.forEach(function (u, i) {
      var amt = clamp((i + 0.5) / n - reveal.off, 0, 1), w, blur;
      if (amt >= 0.999 && f.op === 0) { return; }
      c.save();
      c.globalAlpha *= 1 - amt * (1 - f.op / 100);
      c.translate(u[1] + f.dx * amt, u[2] + f.dy * amt);
      if (f.rot || f.sc !== 100) {
        w = widthOf(c, u[0], ls);
        c.translate(w / 2, 0);
        if (f.rot) { c.rotate(f.rot * amt * Math.PI / 180); }
        if (f.sc !== 100) { w = 1 + (f.sc / 100 - 1) * amt; c.scale(w, w); }
        c.translate(-widthOf(c, u[0], ls) / 2, 0);
      }
      blur = f.bl * amt * scaleOf(c) * 0.5;
      if (blur > 0.3 && typeof c.filter === "string") { c.filter = "blur(" + blur.toFixed(1) + "px)"; }
      spaced(c, u[0], 0, 0, ls);
      c.restore();
    });
  }

  /* ---------- Entry ---------- */

  /* t: seconds into the template. opts: { alpha, loopT } where loopT keeps running for idle loops. */
  function draw(c, b, t, opts) {
    opts = opts || {};
    var a = opts.alpha == null ? 1 : opts.alpha, lt = opts.loopT;
    b.layers.forEach(function (l) {
      var q;
      if (l.ck) {
        q = P.at(l.ck, t, lt);
        if (q[2] <= q[0] || q[3] <= q[1]) { return; }
        c.save(); c.beginPath(); c.rect(q[0], q[1], q[2] - q[0], q[3] - q[1]); c.clip();
      }
      if (l.t === "t") { drawText(c, b, l, t, lt, a); } else { drawShapes(c, l, t, lt, a); }
      if (l.ck) { c.restore(); }
    });
  }

  MF.saasPartsDraw = { draw: draw, css: css };
})(window.MF);
