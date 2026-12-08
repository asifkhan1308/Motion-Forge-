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
    current = mod.mount(view, ctx);
    try { window.localStorage.setItem("motionforge.tab", id); } catch (e) { /* storage unavailable */ }
  }

  function buildTabs() {
    MF.modules.forEach(function (m) {
      tabs.appendChild(el("button", {
        class: "tab", role: "tab", id: "tab-" + m.id, type: "button", "data-id": m.id,
        onclick: function () { show(m.id); }
      }, [m.label]));
    });
    tabs.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") { return; }
      var ids = MF.modules.map(function (m) { return m.id; });
      var i = ids.indexOf(currentId) + (e.key === "ArrowRight" ? 1 : -1);
      show(ids[(i + ids.length) % ids.length]);
      document.getElementById("tab-" + currentId).focus();
    });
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
    MF.host.call("mfGetSelection").then(function (s) {
      var key = JSON.stringify(s);
      if (!force && key === selectionKey) { return; }
      selectionKey = key;
      selection = s;
      renderSelBar();
      if (current && current.onSelection) { current.onSelection(selection); }
    }).catch(function (e) { selBar.textContent = e.message; selBar.className = "sel"; });
  }

  function startPolling() { if (!polling) { polling = setInterval(poll, 900); } }
  function stopPolling() { clearInterval(polling); polling = null; }
  document.addEventListener("visibilitychange", function () { if (document.hidden) { stopPolling(); } else { poll(); startPolling(); } });

  /* Ctrl/Cmd + Enter applies the current studio's main action. */
  document.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && current && current.apply) { e.preventDefault(); current.apply(); }
  });

  buildTabs();
  MF.theme.onChange = function () { if (current && current.redraw) { current.redraw(); } };
  MF.theme.init();
  MF.host.handshake().then(function (problem) { if (problem) { MF.ui.toast(problem, "bad"); } });
  var start = "saas";
  try { start = window.localStorage.getItem("motionforge.tab") || start; } catch (e) { /* storage unavailable */ }
  show(MF.modules.some(function (m) { return m.id === start; }) ? start : "saas");
  poll(true);
  startPolling();
})(window.MF);
