/* Library module: your saved presets and the built-in springs; import, export, delete. */
(function (MF) {
  "use strict";
  var el = MF.ui.el;

  function describe(p) {
    if (p.kind === "spring") {
      return "spring · " + MF.ui.round(p.params.duration, 2) + " s · bounce " + MF.ui.round(p.params.bounce, 2) +
        (p.params.velocity ? " · speed " + MF.ui.round(p.params.velocity, 1) : "");
    }
    if (p.kind === "saas") {
      var st = p.params.settings || {};
      return "saas · " + p.params.presetId + (st.duration ? " · " + MF.ui.round(st.duration, 2) + " s" : "");
    }
    return "curve · " + p.params.curve.map(function (v) { return MF.ui.round(v, 2); }).join(", ");
  }

  function mount(root, ctx) {
    var mine = el("ul", { class: "lib-list" });
    var builtIn = el("ul", { class: "lib-list" });

    function item(p, user) {
      var dest = p.kind === "spring" ? "springs" : (p.kind === "saas" ? "saas" : "curves");
      return el("li", { class: "lib-item" }, [
        el("div", { class: "meta" }, [el("div", { class: "name", text: p.name }), el("div", { class: "sub", text: describe(p) })]),
        el("button", { class: "btn", type: "button", onclick: function () { ctx.goto(dest, p); } }, ["Use"]),
        user ? el("button", { class: "btn", type: "button", "aria-label": "Delete " + p.name, onclick: function () {
          MF.store.remove(p.id); MF.ui.toast("Deleted “" + p.name + "”.", "ok");
        } }, ["Delete"]) : null
      ]);
    }

    function render() {
      var list = MF.store.load();
      mine.textContent = "";
      if (!list.length) { mine.appendChild(el("li", { class: "empty", text: "No saved presets yet. Use Save in Springs or Curves." })); }
      list.forEach(function (p) { mine.appendChild(item(p, true)); });
      builtIn.textContent = "";
      MF.presets.BUILT_IN.forEach(function (p) { builtIn.appendChild(item(p, false)); });
    }

    var lic = MF.license ? MF.license.section() : null;
    if (lic) { root.appendChild(lic); }
    root.appendChild(el("div", { class: "section" }, [el("div", { class: "section-title", text: "My presets" }), mine]));
    root.appendChild(el("div", { class: "section" }, [el("div", { class: "section-title", text: "Built-in springs" }), builtIn]));
    root.appendChild(el("p", { class: "hint", text: "Saved in " + MF.store.location() + ". Export files are plain JSON (format motionforge-presets, schema v1) to share with a team or keep as a backup." }));
    if (MF.selfTestSection) { root.appendChild(MF.selfTestSection()); }
    root.appendChild(el("div", { class: "actions" }, [
      el("button", { class: "btn", type: "button", onclick: MF.store.importFile }, ["Import…"]),
      el("button", { class: "btn", type: "button", onclick: MF.store.exportFile }, ["Export all…"])
    ]));

    render();
    var unsub = MF.store.onChange(render);
    return { onSelection: function () {}, unmount: function () { unsub(); if (lic && lic._unmount) { lic._unmount(); } } };
  }

  MF.modules = MF.modules || [];
  MF.modules.push({ id: "library", label: "Library", mount: mount });
})(window.MF);
