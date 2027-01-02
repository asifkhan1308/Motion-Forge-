/*
 * Panel shell. Every studio registers itself in MF.modules as
 * { id, label, mount(root, ctx) -> { onSelection, apply?, use?, unmount } }.
 * This release ships Springs, Curves and Library; later studios (Text,
 * Sequence, Captions, Assets, Audio, AI) register the same way and get the
 * same selection bar, tab, preset store and host bridge.
 */
(function (MF) {
  "use strict";
  var el = MF.ui.el;

  var tabs = document.getElementById("tabs");
  var view = document.getElementById("view");
  var selBar = document.getElementById("sel");

  var selection = null, selectionKey = "", current = null, currentId = null, polling = null;

  var ctx = {
    selection: function () { return selection; },
    refresh: function () { poll(true); },
    goto: function (id, preset) { show(id); if (preset && current && current.use) { current.use(preset); } }
  };

  function show(id) {
    var mod = MF.modules.filter(function (m) { return m.id === id; })[0];
    if (!mod) { return; }
    if (current && current.unmount) { current.unmount(); }
    view.textContent = "";
    currentId = id;
    Array.prototype.forEach.call(tabs.children, function (t) { t.setAttribute("aria-selected", String(t.dataset.id === id)); t.tabIndex = t.dataset.id === id ? 0 : -1; });
    view.setAttribute("aria-labelledby", "tab-" + id);
    view.className = "view-" + id;
    if (MF.license && MF.license.tabLocked(id)) {
      view.appendChild(MF.license.unlockCard(mod, ctx));
      current = { onSelection: function () {}, unmount: function () {} };
    } else {
      current = mod.mount(view, ctx);
    }
    try { window.localStorage.setItem("motionforge.tab", id); } catch (e) { /* storage unavailable */ }
  }

  function buildTabs() {
    MF.modules.forEach(function (m) {
      tabs.appendChild(el("button", {
        class: "tab", role: "tab", id: "tab-" + m.id, type: "button", "data-id": m.id,
        onclick: function () { show(m.id); }
      }, [m.label, el("span", { class: "tab-pro", text: "PRO", "aria-label": "(Pro)" })]));
    });
    markLocked();
    tabs.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") { return; }
      var ids = MF.modules.map(function (m) { return m.id; });
      var i = ids.indexOf(currentId) + (e.key === "ArrowRight" ? 1 : -1);
      show(ids[(i + ids.length) % ids.length]);
      document.getElementById("tab-" + currentId).focus();
    });
  }

  /* Pro tabs show a small PRO mark in the free edition. */
  function markLocked() {
    Array.prototype.forEach.call(tabs.children, function (t) {
      t.classList.toggle("locked", !!(MF.license && MF.license.tabLocked(t.dataset.id)));
    });
    var badge = document.getElementById("edition");
    if (badge && MF.license) {
      var st = MF.license.state();
      badge.textContent = st.status === "dev" ? "Dev" : st.pro ? "Pro" : "Free";
      badge.className = "edition " + (st.status === "dev" ? "dev" : st.pro ? "pro" : "free");
      badge.title = st.message;
    }
  }

  function describeSelection(s) {
    if (!s || !s.comp) { return { text: "Open a composition", ok: false }; }
    var nl = s.layers.length, np = s.props.length;
    var bits = [s.comp.name, MF.ui.round(s.comp.fps, 3) + " fps"];
    if (!nl) { bits.push("nothing selected"); }
    else {
      bits.push(nl + " layer" + (nl === 1 ? "" : "s"));
      if (np) { bits.push(np + " propert" + (np === 1 ? "y" : "ies")); }
    }
    return { text: bits.join(" · "), ok: nl > 0 };
  }

  function renderSelBar() {
    var d = describeSelection(selection);
    selBar.textContent = "";
    if (MF.host.kind === "preview") { selBar.appendChild(el("span", { class: "mode", text: "Preview mode" })); }
    selBar.appendChild(document.createTextNode(d.text));
    selBar.className = "sel" + (d.ok ? " ok" : "");
    selBar.title = MF.host.kind === "preview" ? "Opened outside After Effects: showing a sample selection." : d.text;
  }

  function poll(force) {
    return MF.host.call("mfGetSelection").then(function (s) {
      var key = JSON.stringify(s);
      if (!force && key === selectionKey) { return; }
      selectionKey = key;
      selection = s;
      renderSelBar();
      if (current && current.onSelection) { current.onSelection(selection); }
    }).catch(function (e) { selBar.textContent = e.message; selBar.className = "sel"; });
  }

  /*
   * Asks for the selection again 0.9 s after the last answer, never while one
   * is still on its way: After Effects answers late during a render, and calls
   * would queue up behind it. A slow answer also makes the next wait longer.
   */
  function pollAgain(wait) {
    polling = setTimeout(function () {
      var asked = performance.now();
      poll().then(function () { if (polling) { pollAgain(Math.min(9000, Math.max(900, (performance.now() - asked) * 10))); } });
    }, wait);
  }
  function startPolling() { if (!polling) { pollAgain(900); } }
  function stopPolling() { clearTimeout(polling); polling = null; }
  document.addEventListener("visibilitychange", function () { if (document.hidden) { stopPolling(); } else { poll(); startPolling(); } });

  /* Ctrl/Cmd + Enter applies the current studio's main action. */
  document.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && current && current.apply) { e.preventDefault(); current.apply(); }
  });

  buildTabs();
  var edition = document.getElementById("edition");
  if (edition) { edition.onclick = function () { show("library"); }; }
  if (MF.license) { MF.license.onChange(function () { markLocked(); if (currentId) { show(currentId); } }); }
  MF.theme.onChange = function () { if (current && current.redraw) { current.redraw(); } };
  MF.theme.init();
  MF.host.handshake().then(function (problem) { if (problem) { MF.ui.toast(problem, "bad"); } });
  /* Pro opens on SaaS Kit; the free edition on Layers, its most useful free tab. */
  var first = MF.license && !MF.license.isPro() ? "layers" : "saas";
  var start = first;
  try { start = window.localStorage.getItem("motionforge.tab") || start; } catch (e) { /* storage unavailable */ }
  show(MF.modules.some(function (m) { return m.id === start; }) ? start : first);
  poll(true);
  startPolling();
})(window.MF);
