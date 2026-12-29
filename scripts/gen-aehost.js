#!/usr/bin/env node
/*
 * Generates host/aehost.js (UXP) from host/hostscript.jsx (CEP).
 *
 * hostscript.jsx is the single source of truth for everything that touches
 * the After Effects project. Edit it, then run `npm run gen:uxp`. The test
 * suite and the build both fail if host/aehost.js is out of date.
 *
 * What changes between the two runtimes, and nothing else:
 *   - RPC functions take a plain args object instead of a URI-encoded JSON
 *     string, and check the scripting DOM is reachable first (mfAssertHost)
 *   - mfOk / mfFail return objects instead of JSON strings
 *   - MFJSON (ExtendScript has no JSON) becomes the native JSON
 *   - After Effects globals (app, CompItem, File, ...) are read through the
 *     AE bindings, resolved once from require("aftereffects") or globals
 *   - `new File(p)` goes through mfFile(p), which reports "no such file"
 *     where UXP has no ExtendScript File, so callers take their fallback
 *   - every RPC function is exported with module.exports
 *
 * Usage: node scripts/gen-aehost.js           write host/aehost.js
 *        node scripts/gen-aehost.js --check   exit 1 if it is out of date
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const acorn = require("acorn");

const ROOT = path.join(__dirname, "..");
const SRC = path.join(ROOT, "host/hostscript.jsx");
const OUT = path.join(ROOT, "host/aehost.js");

/* After Effects / ExtendScript globals the host script may use. */
const HOST_GLOBALS = [
  "app", "CompItem", "FolderItem", "TextLayer", "ShapeLayer", "CameraLayer", "LightLayer", "SolidSource",
  "KeyframeEase", "PropertyType", "PropertyValueType", "KeyframeInterpolationType",
  "MarkerValue", "ImportOptions", "ImportAsType", "File", "Shape", "MaskMode", "ParagraphJustification", "BlendingMode"
];
/* What every call needs; the rest are only needed by the calls that use them. */
const REQUIRED = ["app", "CompItem", "KeyframeEase", "PropertyType", "PropertyValueType", "KeyframeInterpolationType"];
/* Replaced by the UXP versions in the header. */
const DROP = new Set(["MFJSON", "mfOk", "mfFail", "mfArgs"]);
const JS_BUILTINS = new Set(("Math String Number Array Object Error TypeError RangeError isFinite isNaN parseInt parseFloat " +
  "decodeURIComponent encodeURIComponent undefined RegExp Date Infinity NaN Boolean arguments JSON").split(" "));

/* Calls the panel makes by name ("mfPing", "mfGetSelection", ...). */
function panelCalls() {
  const dir = path.join(ROOT, "panel/js"), names = new Set();
  (function walk(d) {
    for (const f of fs.readdirSync(d)) {
      const p = path.join(d, f);
      if (fs.statSync(p).isDirectory()) { walk(p); continue; }
      if (!f.endsWith(".js")) { continue; }
      for (const m of fs.readFileSync(p, "utf8").matchAll(/["'](mf[A-Z][A-Za-z0-9]*)["']/g)) { names.add(m[1]); }
    }
  })(dir);
  return names;
}

function walk(node, visit, parent) {
  if (!node || typeof node.type !== "string") { return; }
  visit(node, parent);
  for (const k of Object.keys(node)) {
    const v = node[k];
    if (Array.isArray(v)) { v.forEach((c) => walk(c, visit, node)); }
    else if (v && typeof v.type === "string") { walk(v, visit, node); }
  }
}

/* Line endings do not count: a Windows checkout has CRLF, the generated file LF. */
function lf(text) { return text.replace(/\r\n/g, "\n"); }

function generate() {
  const src = lf(fs.readFileSync(SRC, "utf8"));
  const ast = acorn.parse(src, { ecmaVersion: 3, ranges: true });
  const edits = [];                       /* [start, end, text] */
  const declared = new Set();
  const topFns = new Map();               /* name -> node */

  walk(ast, (n) => {
    if (n.type === "FunctionDeclaration") { declared.add(n.id.name); n.params.forEach((p) => declared.add(p.name)); }
    if (n.type === "FunctionExpression") { n.params.forEach((p) => declared.add(p.name)); }
    if (n.type === "VariableDeclarator") { declared.add(n.id.name); }
    if (n.type === "CatchClause") { declared.add(n.param.name); }
  });
  for (const g of HOST_GLOBALS) {
    if (declared.has(g)) { throw new Error(`hostscript.jsx declares "${g}", which is also an After Effects global`); }
  }

  /* Top level: drop the CEP-only helpers, remember the functions. */
  for (const st of ast.body) {
    if (st.type === "FunctionDeclaration") {
      topFns.set(st.id.name, st);
      if (DROP.has(st.id.name)) { edits.push([st.start, st.end, ""]); }
    } else if (st.type === "VariableDeclaration" && st.declarations.length === 1 && DROP.has(st.declarations[0].id.name)) {
      edits.push([st.start, st.end, ""]);
    }
  }
  const dropped = (pos) => edits.some(([s, e, t]) => t === "" && pos >= s && pos < e);

  /* Identifiers: host globals -> AE.x, MFJSON -> JSON, `new File(` -> mfFile(. Anything else undeclared is an error. */
  const unknown = new Set();
  walk(ast, (n, parent) => {
    if (dropped(n.start)) { return; }
    if (n.type === "NewExpression" && n.callee.type === "Identifier" && n.callee.name === "File") {
      edits.push([n.start, n.callee.end, "mfFile"]);
      n.callee._handled = true;
      return;
    }
    /* `x instanceof CompItem` -> mfIs(x, "CompItem"): false, not a TypeError, when UXP lacks that class. */
    if (n.type === "BinaryExpression" && n.operator === "instanceof" && n.right.type === "Identifier" && HOST_GLOBALS.includes(n.right.name)) {
      edits.push([n.start, n.left.start, "mfIs("]);
      edits.push([n.left.end, n.end, ", " + JSON.stringify(n.right.name) + ")"]);
      n.right._handled = true;
      return;
    }
    if (n.type !== "Identifier" || n._handled) { return; }
    if (parent && parent.type === "MemberExpression" && parent.property === n && !parent.computed) { return; }
    if (parent && parent.type === "Property" && parent.key === n) { return; }
    if (n.name === "MFJSON") { edits.push([n.start, n.end, "JSON"]); return; }
    if (HOST_GLOBALS.includes(n.name)) { edits.push([n.start, n.end, "AE." + n.name]); return; }
    if (!declared.has(n.name) && !JS_BUILTINS.has(n.name)) { unknown.add(n.name); }
  });
  if (unknown.size) { throw new Error("hostscript.jsx uses globals the UXP port does not bind: " + [...unknown].join(", ")); }

  /* RPC functions. */
  const calls = panelCalls();
  const rpc = [];
  for (const [name, fn] of topFns) {
    if (DROP.has(name)) { continue; }
    const takesArgs = fn.params.length === 1 && fn.params[0].name === "encoded";
    if (!takesArgs && !(fn.params.length === 0 && calls.has(name))) { continue; }
    rpc.push(name);
    const body = fn.body.body;
    if (!takesArgs) {
      edits.push([fn.body.start + 1, fn.body.start + 1, "\n  try { mfAssertHost(); } catch (eHost) { return mfFail(mfErr(eHost)); }"]);
      continue;
    }
    edits.push([fn.params[0].start, fn.params[0].end, "args"]);
    let converted = false;
    for (const st of body) {
      if (st.type === "VariableDeclaration") {
        const keep = st.declarations.filter((d) => d.id.name !== "args");
        if (keep.length === st.declarations.length) { continue; }
        edits.push([st.start, st.end, keep.length ? "var " + keep.map((d) => src.slice(d.start, d.end)).join(", ") + ";" : ""]);
      }
      if (st.type === "TryStatement" && /args\s*=\s*mfArgs\(encoded\)/.test(src.slice(st.block.start, st.block.end))) {
        edits.push([st.start, st.end, "try { mfAssertHost(); } catch (e) { return mfFail(mfErr(e)); }\n  args = args || {};"]);
        converted = true;
      }
    }
    if (!converted) { throw new Error(name + " takes `encoded` but never calls mfArgs(encoded)"); }
    walk(fn.body, (n) => {
      if (n.type === "Identifier" && n.name === "encoded" && !edits.some(([s, e]) => n.start >= s && n.start < e)) {
        throw new Error(name + " uses `encoded` outside mfArgs(encoded)");
      }
    });
  }

  /* Apply edits back to front. */
  edits.sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  let body = src;
  for (const [s, e, t] of edits) { body = body.slice(0, s) + t + body.slice(e); }
  /* The source header comment describes ExtendScript; the generated header replaces it. */
  body = body.slice(body.indexOf("\nvar MF_HOST_VERSION") + 1).replace(/\n{3,}/g, "\n\n");

  const out = HEADER(rpc) + body.trimEnd() + "\n\nmodule.exports = {\n" +
    rpc.map((n) => "  " + n + ": " + n + ",").join("\n") + "\n  _VERSION: MF_HOST_VERSION\n};\n";
  acorn.parse(out, { ecmaVersion: 2020 });
  return out;
}

function HEADER() {
  return `/*
 * GENERATED FILE: do not edit. Edit host/hostscript.jsx, then run
 * \`npm run gen:uxp\` (scripts/gen-aehost.js). Tests and the build fail
 * when this file is out of date.
 *
 * MotionForge host adapter for the UXP runtime (After Effects 2026+).
 * The same functions as hostscript.jsx, called directly by
 * panel/js/backends/uxp.js instead of through CSInterface.evalScript:
 *   - arguments arrive as plain objects, not URI-encoded JSON strings
 *   - results are returned as { ok, data } / { ok: false, error } objects
 *   - native JSON replaces the ES3 MFJSON shim
 *   - module.exports lists every RPC function for the UXP backend
 *
 * Everything that reaches the AE scripting DOM (app, CompItem, Property,
 * KeyframeEase, ...) is funnelled through the \`AE\` bindings resolved
 * once at the top. If your AE/UXP build names them differently, adjust
 * them in scripts/gen-aehost.js and nothing else needs to change.
 */
"use strict";

/* ---------- Host DOM bindings ---------- */
/*
 * UXP for After Effects exposes the scripting DOM through the
 * "aftereffects" module and/or as script globals, depending on the
 * build. Try the module first, fall back to globals. If the core
 * bindings miss, every call fails with a reason naming what is missing.
 */
var AE = (function () {
  var m = null;
  try { m = require("aftereffects"); } catch (e) { /* not available in this build */ }
  var g = (typeof globalThis !== "undefined") ? globalThis : {};
  function pick(name) { return (m && m[name]) || g[name]; }
  return {
${HOST_GLOBALS.map((n) => `    ${n}: pick(${JSON.stringify(n)})`).join(",\n")}
  };
})();

function mfAssertHost() {
  var missing = [];
  var need = ${JSON.stringify(REQUIRED).replace(/,/g, ", ")};
  for (var i = 0; i < need.length; i++) { if (!AE[need[i]]) { missing.push(need[i]); } }
  if (missing.length) { throw new Error("After Effects scripting DOM is not reachable (missing: " + missing.join(", ") + "). Check this plugin's UXP manifest permissions."); }
}

/* ExtendScript's File where it exists; elsewhere a file that is never there, so callers take their fallback. */
function mfFile(p) { return AE.File ? new AE.File(p) : { exists: false, fsName: String(p) }; }

/* instanceof against an After Effects class that this UXP build may not expose. */
function mfIs(x, name) { var C = AE[name]; return typeof C === "function" && x instanceof C; }

function mfOk(data) { return { ok: true, data: data === undefined ? {} : data }; }
function mfFail(msg) { return { ok: false, error: String(msg) }; }

`;
}

if (require.main === module) {
  const out = generate();
  if (process.argv.includes("--check")) {
    const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8") : "";
    if (lf(cur) !== out) { console.error("host/aehost.js is out of date: run npm run gen:uxp"); process.exit(1); }
    console.log("host/aehost.js is up to date");
  } else {
    fs.writeFileSync(OUT, out);
    console.log("Wrote host/aehost.js from host/hostscript.jsx");
  }
}

module.exports = { generate, lf };
