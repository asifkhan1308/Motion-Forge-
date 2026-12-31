#!/usr/bin/env node
/*
 * Builds a clean, signable extension folder:
 *   dist/MotionForge-<version>/      ready for ZXPSignCmd
 *   dist/MotionForge-<version>.zip   unsigned, for manual install and testing:
 *                                    the folder plus the Windows and macOS
 *                                    installers (install/), beside the folder
 *                                    so it is not part of what gets signed.
 *
 * Copies only what ships (CSXS, panel, core, host, icons, README) and
 * leaves out .debug, tests, scripts, node_modules and package files.
 * Fails the build if versions disagree, a file the panel or manifest
 * references is missing, the host script is not ES3, or a dev file leaks in.
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..");
const SHIP = ["CSXS", "manifest.json", "panel", "core", "host", "icons", "README.md"];
const NEVER = [".debug", "test", "scripts", "node_modules", "package.json", "package-lock.json", ".git", ".gitignore", "dist"];

function fail(msg) { console.error("build failed: " + msg); process.exit(1); }
function read(rel) { return fs.readFileSync(path.join(ROOT, rel), "utf8"); }

/* ---------- Version must agree everywhere ---------- */
const pkg = JSON.parse(read("package.json"));
const manifest = read("CSXS/manifest.xml");
const versions = {
  "package.json": pkg.version,
  "manifest bundle": (manifest.match(/ExtensionBundleVersion="([^"]+)"/) || [])[1],
  "manifest extension": (manifest.match(/<Extension Id="[^"]+" Version="([^"]+)"/) || [])[1],
  "host script": (read("host/hostscript.jsx").match(/MF_HOST_VERSION = "([^"]+)"/) || [])[1],
  "uxp host script": (read("host/aehost.js").match(/MF_HOST_VERSION = "([^"]+)"/) || [])[1],
  "panel bridge": (read("panel/js/host.js").match(/HOST_VERSION = "([^"]+)"/) || [])[1],
  "uxp manifest": (JSON.parse(read("manifest.json")).version)
};
const distinct = [...new Set(Object.values(versions))];
if (distinct.length !== 1 || !distinct[0]) {
  fail("versions disagree: " + Object.entries(versions).map(([k, v]) => `${k}=${v}`).join(", "));
}
const VERSION = distinct[0];

/* ---------- Host scripts must parse ---------- */
try { require("acorn").parse(read("host/hostscript.jsx"), { ecmaVersion: 3 }); }
catch (e) { fail("host/hostscript.jsx is not valid ES3: " + e.message); }
try { require("acorn").parse(read("host/aehost.js"), { ecmaVersion: 2020 }); }
catch (e) { fail("host/aehost.js does not parse: " + e.message); }
const gen = require("./gen-aehost.js");
if (gen.lf(read("host/aehost.js")) !== gen.generate()) {
  fail("host/aehost.js is out of date with host/hostscript.jsx: run npm run gen:uxp");
}
if (gen.lf(read("core/project-jsx.js")) !== require("./gen-project-jsx.js").generate()) {
  fail("core/project-jsx.js is out of date with host/hostscript.jsx: run npm run gen:jsx");
}

const guide = require("./gen-template-guide.js");
if (gen.lf(read("docs/TEMPLATES.md")) !== guide.build()) {
  fail("docs/TEMPLATES.md is out of date with the templates: run npm run gen:guide");
}

/* ---------- Copy ---------- */
const OUT = path.join(ROOT, "dist", "MotionForge-" + VERSION);
fs.rmSync(path.join(ROOT, "dist"), { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

function copy(rel) {
  const src = path.join(ROOT, rel), dst = path.join(OUT, rel);
  const st = fs.statSync(src);
  if (st.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const name of fs.readdirSync(src)) {
      if (name.startsWith(".")) continue; // .DS_Store and friends
      copy(path.join(rel, name));
    }
  } else {
    fs.copyFileSync(src, dst);
  }
}
SHIP.forEach(copy);
fs.writeFileSync(path.join(ROOT, "dist", "TEMPLATES.md"), guide.build()); // beside the installers, for the buyer

/* ---------- Verify the output ---------- */
function walk(dir, base = "") {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? walk(path.join(dir, d.name), path.join(base, d.name)) : [path.join(base, d.name)]);
}
const files = walk(OUT);
for (const f of files) {
  if (NEVER.some((n) => f === n || f.startsWith(n + path.sep))) fail("dev file leaked into dist: " + f);
}

const exists = (rel) => fs.existsSync(path.join(OUT, rel));
const html = fs.readFileSync(path.join(OUT, "panel/index.html"), "utf8");
const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => path.normalize(path.join("panel", m[1])));
const manifestRefs = [...manifest.matchAll(/>\.\/([^<]+)</g)].map((m) => path.normalize(m[1]));
for (const r of refs.concat(manifestRefs)) {
  if (!exists(r)) fail("missing file referenced by the panel or manifest: " + r);
}

/* ---------- Installers (Windows and macOS), beside the extension folder ---------- */
const INSTALLER = fs.readdirSync(path.join(ROOT, "install")).filter((n) => /\.(cmd|ps1|command|sh)$/.test(n));
for (const n of ["Install MotionForge.cmd", "Uninstall MotionForge.cmd", "install-windows.ps1",
  "Install MotionForge.command", "Uninstall MotionForge.command", "install-macos.sh"]) {
  if (!INSTALLER.includes(n)) fail("install/" + n + " is missing");
}
for (const n of INSTALLER) {
  const src = path.join(ROOT, "install", n), text = fs.readFileSync(src, "latin1");
  if (/[^\x00-\x7f]/.test(text)) fail("install/" + n + " must be plain ASCII");
  if (/\.(cmd|ps1)$/.test(n)) {
    if (/(^|[^\r])\n/.test(text)) fail("install/" + n + " must use CRLF line endings (cmd.exe needs them)");
  } else if (/\r/.test(text)) {
    fail("install/" + n + " must use LF line endings (bash on macOS fails on CRLF)");
  }
  fs.copyFileSync(src, path.join(ROOT, "dist", n));
  /* macOS runs .command files only when they are executable; zip keeps this bit. */
  if (/\.(command|sh)$/.test(n)) fs.chmodSync(path.join(ROOT, "dist", n), 0o755);
}

/* ---------- Zip (unsigned) ---------- */
let zipped = false;
try {
  execFileSync("zip", ["-qr", "MotionForge-" + VERSION + ".zip", "MotionForge-" + VERSION, "TEMPLATES.md"].concat(INSTALLER), { cwd: path.join(ROOT, "dist") });
  zipped = true;
} catch (e) { /* zip not installed: the folder is still ready to sign */ }

/* ---------- Edition ---------- */
const PRODUCT = require(path.join(ROOT, "core/product.js"));
const DEV_BUILD = !PRODUCT.store.productId;

const bytes = files.reduce((n, f) => n + fs.statSync(path.join(OUT, f)).size, 0);
console.log(`MotionForge ${VERSION}: ${files.length} files, ${(bytes / 1024).toFixed(1)} KB -> dist/MotionForge-${VERSION}/`);
if (zipped) console.log(`Unsigned zip: dist/MotionForge-${VERSION}.zip (extract, then double-click "Install MotionForge.cmd" on Windows or "Install MotionForge.command" on a Mac)`);
if (DEV_BUILD) {
  console.log("\n!! DEVELOPER BUILD: core/product.js has no store.productId, so every Pro tab is open.");
  console.log("!! Fine for testing in After Effects. Do not sell this zip: see docs/SELLING.md, step 1.");
} else {
  console.log("Store connected (product " + PRODUCT.store.productId + "): free edition until a Pro key is activated.");
}
console.log("\nSign for distribution (Adobe's ZXPSignCmd):");
console.log("  ZXPSignCmd -selfSignedCert IN Maharashtra \"Asif Khan\" MotionForge <password> cert.p12   # once");
console.log(`  ZXPSignCmd -sign dist/MotionForge-${VERSION} dist/MotionForge-${VERSION}.zxp cert.p12 <password> -tsa http://timestamp.digicert.com`);
console.log("\nPackage for UXP: in UXP Developer Tool, Add Plugin -> dist/MotionForge-" + VERSION + "/manifest.json, then Package (.ccx).");
