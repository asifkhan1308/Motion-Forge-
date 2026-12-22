/*
 * Self-test section (shown in the Library tab). Runs core/selftest.js with the
 * panel's own payload builders, in a scratch comp, and shows a report to copy
 * or save and send.
 */
(function (MF) {
  "use strict";
  var el = MF.ui.el;

  function deps() {
    var mods = {};
    (MF.modules || []).forEach(function (m) { mods[m.id] = m; });
    return {
      call: function (fn, args) { return MF.host.call(fn, args); },
      rig: MF.rig, spring: MF.spring, presets: MF.presets, saas: MF.saas, composer: MF.composer, expressions: MF.expressions,
      springTargets: mods.springs._targets, curveTargets: mods.curves._targets, easePayload: mods.curves._payload
    };
  }

  function env(aeVersion) {
    return {
      date: new Date().toISOString(), panel: MF.host.version, host: MF.host.kind, ae: aeVersion || "?",
      os: (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "?"
    };
  }

  /* Builds the section; returns its root element. */
  function section() {
    var inAE = MF.host.kind === "ae-cep" || MF.host.kind === "ae-uxp";
    var cleanBox = el("input", { type: "checkbox", checked: true });
    var list = el("ul", { class: "st-list", "aria-live": "polite" });
    var out = el("textarea", { class: "st-report", readonly: "readonly", rows: "8", "aria-label": "Self-test report" });
    var copyBtn = el("button", { class: "btn", type: "button", disabled: true, onclick: copy }, ["Copy report"]);
    var saveBtn = el("button", { class: "btn", type: "button", disabled: true, onclick: save }, ["Save report…"]);
    var runBtn = el("button", { class: "btn primary", type: "button", disabled: !inAE, onclick: run }, ["Run self-test"]);
    var summary = el("div", { class: "st-summary" });
    out.style.display = "none";

    function copy() {
      out.select();
      try { document.execCommand("copy"); MF.ui.toast("Report copied. Paste it into a message.", "ok"); } catch (e) { MF.ui.toast("Select the report and copy it.", "warn"); }
    }
    function save() {
      MF.host.fs.saveDialog({ title: "Save self-test report", suggestedName: "MotionForge-self-test.txt", extensions: ["txt"], text: out.value })
        .then(function (r) { if (r && r.saved) { MF.ui.toast("Saved " + (r.path || "the report") + ".", "ok"); } });
    }
    function run() {
      runBtn.disabled = true; copyBtn.disabled = true; saveBtn.disabled = true;
      list.textContent = ""; summary.textContent = "Running… keep After Effects in front until it finishes.";
      out.style.display = "none";
      var aeVersion;
      MF.host.call("mfPing").then(function (p) { aeVersion = p.appVersion; }, function () {}).then(function () {
        return MF.selfTest.run(deps(), {
          cleanup: cleanBox.checked,
          onStep: function (r, n, total) {
            list.appendChild(el("li", { class: r.ok ? "pass" : "fail" }, [
              el("b", { text: r.ok ? "✓ " : "✗ " }), r.name, el("span", { class: "why", text: " — " + r.detail })
            ]));
            summary.textContent = "Running… " + n + " of " + total;
          }
        });
      }).then(function (report) {
        out.value = MF.selfTest.format(report, env(aeVersion));
        out.style.display = "";
        var all = report.passed === report.total;
        summary.textContent = all ? "All " + report.total + " checks passed. MotionForge works in this After Effects."
          : report.passed + " of " + report.total + " checks passed. Copy the report and send it to support.";
        summary.className = "st-summary " + (all ? "pass" : "fail");
        MF.ui.toast(summary.textContent, all ? "ok" : "warn");
      }).catch(function (e) {
        summary.textContent = "The self-test could not run: " + e.message;
        summary.className = "st-summary fail";
      }).then(function () {
        runBtn.disabled = false; copyBtn.disabled = !out.value; saveBtn.disabled = !out.value;
      });
    }

    return el("div", { class: "section st-section" }, [
      el("div", { class: "section-title", text: "Check MotionForge" }),
      el("p", { class: "hint", text: inAE
        ? "Runs every MotionForge action in a scratch comp called “MotionForge Self-Test” (about 30 seconds). Your own comps are not touched."
        : "The self-test runs inside After Effects. Open MotionForge from Window > Extensions." }),
      el("label", { class: "check" }, [cleanBox, "Remove the test comp afterwards"]),
      el("div", { class: "lt-row" }, [runBtn]),
      summary, list, out,
      el("div", { class: "tool-row" }, [copyBtn, saveBtn])
    ]);
  }

  MF.selfTestSection = section;
})(window.MF);
