/*
 * MotionForge SaaS Kit — project scripts (.jsx).
 *
 * Export writes one self-contained script that builds a project in After
 * Effects without the panel: a comp with a CONTROLS layer for the brand
 * colours, a backdrop and every template with its full contents (text you can
 * retype, named shape groups, keyframes). It carries the very functions the
 * panel's host script uses (core/project-jsx.js), so both build the same thing.
 *
 * Pure JS (UMD). The script is ES3 and plain ASCII; tests run it in a strict
 * After Effects simulator and compare every template with its preview.
 */
(function (root, factory) {
  var inPage = typeof window !== "undefined" && window.document;
  var api = inPage ? factory(window.MF.saas, window.MF.projectJsx) : factory(require("./saas.js"), require("./project-jsx.js"));
  if (inPage) { window.MF.aeExport = api; } else { module.exports = api; }
})(this, function (saas, source) {
  "use strict";

  /* Text as an ES3 literal in plain ASCII: a .jsx file is read in the system's code page. */
  function literal(v) {
    return JSON.stringify(v).replace(/[\u007f-\uffff]/g, function (ch) { return "\\u" + ("000" + ch.charCodeAt(0).toString(16)).slice(-4); });
  }

  /* Data with a line per entry down to the layers of a template, so the file can be read and compared. */
  var OPEN = { items: 1, build: 1, layers: 1 };
  function layout(v, pad, open) {
    var inner = pad + "  ", list = Array.isArray(v);
    if (!open || !v || typeof v !== "object" || (list && !v.length)) { return literal(v === undefined ? null : v); }
    return (list ? "[" : "{") + "\n" + (list
      ? v.map(function (x) { return inner + layout(x, inner, open !== "layers"); })
      : Object.keys(v).filter(function (k) { return v[k] !== undefined; }).map(function (k) { return inner + literal(k) + ": " + layout(v[k], inner, OPEN[k] ? k : false); })
    ).join(",\n") + "\n" + pad + (list ? "]" : "}");
  }

  function rgb(hex) { return saas.hexToRgb01(hex).concat([1]); }

  /*
   * kit: { compName, width, height, fps, duration, brand, items: [payloads of
   *        buildApplyPayload, each with an optional endTime], transparentBg?,
   *        bgColor?, reduceProject?, saveAepDialog?, grain?, markers? }
   */
  function generateAeProjectScript(kit) {
    kit = kit || {};
    var brand = kit.brand || saas.defaultBrandTheme(), items = kit.items || [], name = String(kit.compName || "MotionForge SaaS Kit").slice(0, 80);
    var data = {
      compName: name,
      width: Math.max(320, Math.round(Number(kit.width) || 1920)),
      height: Math.max(320, Math.round(Number(kit.height) || 1080)),
      fps: Math.max(12, Math.min(120, Number(kit.fps) || 30)),
      duration: Math.max(2, Math.min(600, Number(kit.duration) || 10)),
      bgColor: kit.bgColor || (brand.mode === "light" ? [0.95, 0.96, 0.97] : [0.043, 0.047, 0.063]),
      transparentBg: !!kit.transparentBg,
      primaryRgb: rgb(brand.primaryColor), secondaryRgb: rgb(brand.secondaryColor || "#38BDF8"),
      surfaceRgb: rgb(brand.surfaceColor), surfaceLightRgb: rgb(brand.surfaceLight || "#FFFFFF"),
      reduceProject: !!kit.reduceProject,
      saveAepDialog: kit.saveAepDialog !== false,
      grain: Number(kit.grain) || 0,
      markers: kit.markers || [],
      items: items
    };
    var plain = literal(name).slice(1, -1).replace(/\*\//g, "* /");
    return [
      "/*",
      " * MotionForge project: " + plain,
      " *",
      " * In After Effects choose File > Scripts > Run Script File... and pick this file.",
      " * It adds the comp \"" + plain + "\" (" + data.width + "x" + data.height + ", " + items.length + " template" + (items.length === 1 ? "" : "s") + ") to the open project,",
      " * in a folder called \"MotionForge SaaS Kit\", and then asks where to save the project.",
      " * Every template is a comp you can open: retype its text layers, drag its keyframes,",
      " * or change the colours of the CONTROLS layer to recolour them all.",
      " */",
      "(function () {",
      "",
      source,
      "var kit = " + layout(data, "", true) + ";",
      "",
      "var made;",
      "try { made = mfBuildProject(kit); }",
      "catch (e) { alert(\"MotionForge could not finish this project.\\n\\n\" + (e && e.message ? e.message : String(e))); return; }",
      "if (made.missingFonts.length) {",
      "  alert(\"These fonts are not installed, so the text uses Arial for now: \" + made.missingFonts.join(\", \") + \".\\n\\nInstall them and run this script again to get the design from the preview.\");",
      "}",
      "",
      "})();",
      ""
    ].join("\n");
  }

  return { generateAeProjectScript: generateAeProjectScript };
});
