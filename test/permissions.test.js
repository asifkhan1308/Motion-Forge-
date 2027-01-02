"use strict";
/* What the plugin may do, and what the repository must never hold. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
function walk(dir) {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}

test("the CEP panel gets Node and no other switch", () => {
  assert.deepEqual([...read("CSXS/manifest.xml").matchAll(/<Parameter>([^<]+)<\/Parameter>/g)].map((m) => m[1]), ["--enable-nodejs"]);
});

test("the UXP plugin asks for the license check, https links and files the user picks, nothing else", () => {
  assert.deepEqual(JSON.parse(read("manifest.json")).requiredPermissions, {
    localFileSystem: "request", network: { domains: ["https://api.gumroad.com"] }, launchProcess: { schemes: ["https"], extensions: [] }
  });
});

test("the page's security policy allows its own scripts and one address", () => {
  const html = read("panel/index.html"), csp = /Content-Security-Policy" content="([^"]+)"/.exec(html)[1];
  const rules = Object.fromEntries(csp.split(";").map((r) => r.trim().split(/ (.*)/s)));
  assert.equal(rules["default-src"], "'none'");
  assert.equal(rules["script-src"], "'self' file:");
  assert.equal(rules["connect-src"], "https://api.gumroad.com");
  assert.ok(html.indexOf("Content-Security-Policy") < html.indexOf("<link"), "before anything loads");
  assert.ok(!/<script(?![^>]*\bsrc=)/.test(html) && !/\son[a-z]+="/.test(html), "no inline code");
});

test("the panel loads nothing from the internet and never builds HTML or code from text", () => {
  for (const f of walk("panel").filter((f) => /\.(js|css|html)$/.test(f))) {
    const s = read(f);
    assert.ok(!/@import|url\(\s*["']?https?:|src="https?:/.test(s), f + " loads a remote file");
    if (f.startsWith(path.join("panel", "js"))) assert.ok(!/\.innerHTML|\.outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function\(/.test(s), f);
  }
});

test("CI runs with read access, keeps no token, and pins everything it downloads", () => {
  const ci = read(".github/workflows/ci.yml");
  assert.match(ci, /^permissions:\n {2}contents: read$/m);
  const uses = [...ci.matchAll(/uses: (\S+)/g)].map((m) => m[1]);
  for (const u of uses) assert.match(u, /@[0-9a-f]{40}$/, u);
  assert.equal(uses.filter((u) => u.startsWith("actions/checkout@")).length, [...ci.matchAll(/persist-credentials: false/g)].length);
  assert.ok(!/\/(master|main)\//.test(ci), "a download follows a moving branch");
  assert.match(ci, /Get-FileHash \$tool -Algorithm SHA256/);
});

test("no key, certificate or token is in the repository, and .gitignore keeps them out", () => {
  const files = ["core", "panel", "host", "scripts", "install", "test", "docs", "site", "CSXS", ".github"].flatMap(walk)
    .concat("server.js", "package.json", "manifest.json", "README.md");
  const SECRET = /-----BEGIN [A-Z ]*PRIVATE KEY|\bAKIA[0-9A-Z]{16}\b|\bgh[pousr]_[A-Za-z0-9]{30,}|\bsk_live_\w+|\bxox[abprs]-[\w-]{10,}|\bAIza[\w-]{35}/;
  for (const f of files) {
    assert.ok(!/(^|[\\/])\.env(\.|$)|\.(p12|pfx|pem|key)$/.test(f), f);
    if (/\.(js|jsx|json|html|css|md|yml|xml|ps1|sh|cmd|command)$/.test(f)) assert.ok(!SECRET.test(read(f)), f);
  }
  for (const line of [".env", "*.p12", "*.pem", "*.key", "*.zxp"]) assert.ok(read(".gitignore").split("\n").includes(line), line);
});
