/*
 * MF.license: which edition is running, activating and checking a Pro key,
 * and the unlock card shown in place of a Pro tab. The rules live in
 * core/license.js; the store settings in core/product.js.
 *
 * Browser preview shows every Pro tab, unless the page is opened with
 * ?edition=free, which runs the real rules against a pretend store
 * (see panel/js/backends/preview.js).
 */
(function (MF) {
  "use strict";
  var el = MF.ui.el, R = MF.licenseRules, P = MF.product;
  var STORE_KEY = "motionforge.license.v1";
  var listeners = [];
  var preview = MF.host.kind === "preview" || MF.host.kind === "none";
  var previewFree = preview && /[?&]edition=free\b/.test(String(window.location && window.location.search));
  /* ?edition=free in a browser runs the real rules against the pretend store, which needs a product ID. */
  if (previewFree && !P.store.productId) {
    P = Object.assign({}, P, { store: Object.assign({}, P.store, { productId: "preview-store" }) });
  }

  function load() {
    try { return JSON.parse(window.localStorage.getItem(STORE_KEY)) || null; } catch (e) { return null; }
  }
  function save(rec) {
    try {
      if (rec) { window.localStorage.setItem(STORE_KEY, JSON.stringify(rec)); } else { window.localStorage.removeItem(STORE_KEY); }
    } catch (e) { /* storage unavailable: Pro lasts until the panel closes */ }
    memory = rec;
    listeners.slice().forEach(function (fn) { try { fn(state()); } catch (e2) { /* a listener's problem */ } });
  }
  var memory = load();

  function state() {
    if (preview && !previewFree) { return { pro: true, status: "preview", message: "Preview mode shows every Pro tab. Open with ?edition=free to try the free edition." }; }
    return R.state(memory, P, Date.now());
  }

  function verify(key, increment) {
    var rq = R.verifyRequest(P, key, increment);
    return MF.host.net.postForm(rq.url, rq.fields).then(function (res) { return R.interpret(res.status, res.body, P, increment); });
  }

  /* Resolves with the new state, or rejects with a plain reason. */
  function activate(raw) {
    var key = R.normalizeKey(raw);
    if (!key) { return Promise.reject(new Error("That does not look like a license key. It is four groups of eight letters and numbers, like 85DB562A-C11D4B06-A2335A6B-8C079166, in your Gumroad receipt.")); }
    if (!P.store.productId && !preview) { return Promise.reject(new Error("This copy of MotionForge has no store connection yet, so keys cannot be activated. Download the latest version from your Gumroad receipt.")); }
    return verify(key, true).then(function (r) {
      if (!r.ok) { throw new Error(r.reason); }
      var now = Date.now();
      save({ key: key, email: r.email, activatedAt: now, checkedAt: now });
      return state();
    });
  }

  /* Re-checks the saved key without counting a new computer. */
  function check() {
    if (!memory || !memory.key) { return Promise.resolve(state()); }
    var before = memory;
    return verify(before.key, false).then(function (r) {
      save(R.afterCheck(before, r, Date.now()));
      if (!r.ok && !r.permanent) { throw new Error(r.reason); }
      return state();
    });
  }

  function remove() { save(null); }
  function buy() { MF.host.openURL(P.store.buyUrl); }
  function onChange(fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (x) { return x !== fn; }); }; }

  function locked(kind, x) {
    var st = state();
    if (kind === "tab") { return R.tabLocked(x, st, P); }
    if (kind === "feature") { return R.featureLocked(x, st, P); }
    return R.presetLocked(x, st);
  }

  /* The card shown instead of a Pro tab. */
  function unlockCard(mod, ctx) {
    var points = P.pitch[mod.id] || [];
    return el("div", { class: "pro-card" }, [
      el("div", { class: "pro-badge", text: "PRO" }),
      el("h2", { text: mod.label + " is part of MotionForge Pro" }),
      el("ul", {}, points.map(function (t) { return el("li", { text: t }); })),
      el("p", { class: "pro-price", text: "One payment of " + P.price.launch + " at launch (then " + P.price.regular + "). Works on " + P.maxDevices + " computers. Springs, Curves and Layers stay free." }),
      el("div", { class: "tool-row" }, [
        el("button", { class: "btn primary", type: "button", onclick: buy }, ["Get Pro"]),
        el("button", { class: "btn", type: "button", onclick: function () { ctx.goto("library"); } }, ["I have a key"])
      ])
    ]);
  }

  /* The License section at the top of the Library tab. */
  function section() {
    var box = el("div", { class: "section lic-section" });
    var input, busy = false;
    function render() {
      var st = state();
      box.textContent = "";
      box.appendChild(el("div", { class: "section-title", text: "License" }));
      box.appendChild(el("p", { class: "lic-status " + (st.pro ? "pro" : "free"), text: st.message }));
      if (st.status === "preview" || st.status === "dev") { return; }
      if (memory && memory.key && !memory.revoked) {
        box.appendChild(el("p", { class: "hint", text: "Key " + memory.key.slice(0, 8) + "-••••••••-••••••••-" + memory.key.slice(-8) + (memory.checkedAt ? " · last confirmed " + new Date(memory.checkedAt).toLocaleDateString() : "") }));
        box.appendChild(el("div", { class: "tool-row" }, [
          el("button", { class: "btn", type: "button", onclick: function () { run(check, "Key confirmed."); } }, ["Check key"]),
          el("button", { class: "btn", type: "button", title: "Frees this computer's copy. To move the key to a new computer, contact support.",
            onclick: function () { remove(); MF.ui.toast("Removed the key from this computer. MotionForge is back to the free edition.", "ok"); } }, ["Remove from this computer"])
        ]));
        return;
      }
      input = el("input", { type: "text", class: "lt-input lic-input", placeholder: "Paste your license key", "aria-label": "License key", spellcheck: "false",
        onkeydown: function (e) { if (e.key === "Enter") { go(); } } });
      box.appendChild(el("div", { class: "lic-row" }, [input, el("button", { class: "btn", type: "button", onclick: go }, ["Activate"])]));
      box.appendChild(el("div", { class: "tool-row" }, [
        el("button", { class: "btn primary", type: "button", onclick: buy }, ["Get Pro — " + P.price.launch])
      ]));
      box.appendChild(el("p", { class: "hint", text: "Pro unlocks SaaS Kit, Composer, Promo Reel, Color Harmony, Expressions, every spring and curve preset, and Bake. One payment, " + P.maxDevices + " computers." }));
    }
    function go() { run(function () { return activate(input.value); }, "MotionForge Pro is active. Thank you!"); }
    function run(fn, okMsg) {
      if (busy) { return; }
      busy = true;
      fn().then(function () { MF.ui.toast(okMsg, "ok"); }, function (e) { MF.ui.toast(e.message, "bad"); })
        .then(function () { busy = false; render(); });
    }
    render();
    var off = onChange(render);
    box._unmount = off;
    return box;
  }

  /* Quietly re-check a saved key when it is due. */
  if (!preview && R.needsCheck(memory, P, Date.now())) { setTimeout(function () { check().catch(function () {}); }, 4000); }

  MF.license = {
    state: state, isPro: function () { return state().pro; }, activate: activate, check: check, remove: remove, buy: buy, onChange: onChange,
    tabLocked: function (id) { return locked("tab", id); },
    featureLocked: function (name) { return locked("feature", name); },
    presetLocked: function (p) { return locked("preset", p); },
    unlockCard: unlockCard, section: section
  };
})(window.MF);
