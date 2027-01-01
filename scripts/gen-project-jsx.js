/*
 * Writes core/project-jsx.js: the part of host/hostscript.jsx that builds a
 * whole project (mfBuildProject and everything it calls), as text. Export puts
 * it into the project scripts it writes, so a script run on another machine
 * builds exactly what the panel builds inside After Effects.
 *
 *   node scripts/gen-project-jsx.js           write the file
 *   node scripts/gen-project-jsx.js --check   fail if it is out of date
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const acorn = require("acorn");
const { lf } = require("./gen-aehost.js");

const ROOT = path.join(__dirname, "..");
const SRC = path.join(ROOT, "host/hostscript.jsx");
const OUT = path.join(ROOT, "core/project-jsx.js");
const ENTRY = "mfBuildProject";

/* Every identifier below a node, whatever its role: a few functions too many do no harm. */
function namesIn(node, out) {
  if (!node || typeof node !== "object") { return out; }
  if (Array.isArray(node)) { node.forEach((n) => namesIn(n, out)); return out; }
  if (node.type === "Identifier") { out.add(node.name); }
  for (const k of Object.keys(node)) { if (k !== "type" && node[k] && typeof node[k] === "object") { namesIn(node[k], out); } }
  return out;
}

/* The declarations mfBuildProject needs, in the order of the host script, with the comment above each. */
function source() {
  const src = lf(fs.readFileSync(SRC, "utf8")), comments = [];
  const tree = acorn.parse(src, { ecmaVersion: 3, onComment: comments });
  const byName = new Map(), parts = [];
  for (const n of tree.body) {
    if (n.type === "FunctionDeclaration") { parts.push({ n, names: [n.id.name] }); }
    else if (n.type === "VariableDeclaration") { parts.push({ n, names: n.declarations.map((d) => d.id.name) }); }
  }
  parts.forEach((p) => p.names.forEach((name) => byName.set(name, p)));
  const queue = [byName.get(ENTRY)];
  if (!queue[0]) { throw new Error("hostscript.jsx has no " + ENTRY); }
  while (queue.length) {
    const p = queue.pop();
    if (p.used) { continue; }
    p.used = true;
    for (const name of namesIn(p.n, new Set())) { const q = byName.get(name); if (q && !q.used) { queue.push(q); } }
  }
  const out = parts.filter((p) => p.used).map((p) => {
    const c = comments.find((k) => k.type === "Block" && k.end <= p.n.start && !src.slice(k.end, p.n.start).trim() && src.slice(k.end, p.n.start).split("\n").length === 2);
    return src.slice(c ? c.start : p.n.start, p.n.end);
  }).join("\n\n") + "\n";
  if (/[^\x00-\x7f]/.test(out)) { throw new Error("hostscript.jsx must be plain ASCII"); }
  return out;
}

function generate() {
  return "/* Generated from host/hostscript.jsx by scripts/gen-project-jsx.js (npm run gen:jsx). Do not edit. */\n" +
    "(function (root, factory) {\n" +
    "  if (typeof window !== \"undefined\" && window.document) { window.MF = window.MF || {}; window.MF.projectJsx = factory(); }\n" +
    "  else { module.exports = factory(); }\n" +
    "})(this, function () {\n  return [\n" +
    source().replace(/\n$/, "").split("\n").map((l) => "    " + JSON.stringify(l)).join(",\n") +
    "\n  ].join(\"\\n\") + \"\\n\";\n});\n";
}

if (require.main === module) {
  const out = generate();
  if (process.argv.includes("--check")) {
    if (!fs.existsSync(OUT) || lf(fs.readFileSync(OUT, "utf8")) !== out) { console.error("core/project-jsx.js is out of date: run npm run gen:jsx"); process.exit(1); }
    console.log("core/project-jsx.js is up to date");
  } else {
    fs.writeFileSync(OUT, out);
    console.log("Wrote core/project-jsx.js from host/hostscript.jsx");
  }
}

module.exports = { generate, source, lf };
