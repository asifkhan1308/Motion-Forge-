"use strict";
/* The panel's own layer between the tabs and After Effects: storage, license, CEP and selection polling. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const plain = (x) => JSON.parse(JSON.stringify(x));
const tick = () => new Promise((r) => setImmediate(r));

function storage(seed) {
  const m = new Map(Object.entries(seed || {}));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), has: (k) => m.has(k) };
}

/* A page with no Node globals, as the manifest sets it up. */
function load(files, win, globals) {
  const window = { MF: {}, localStorage: storage(), ...win };
  const ctx = vm.createContext({ window, URL, setTimeout, clearTimeout, performance, navigator: {}, ...globals });
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(__dirname, "../panel/js", f), "utf8"), ctx);
  return window.MF;
}

/* ---------- util ---------- */

test("saved values survive, damaged ones fall back", () => {
  const localStorage = storage({ bad: "{", text: '"x"', list: "[1]" });
  const U = load(["util.js"], { localStorage }).util;
  assert.deepEqual(plain(U.readJson("bad", [])), []);
  assert.deepEqual(plain(U.readJson("text", [])), [], "a list was expected");
  assert.deepEqual(plain(U.readJson("list", [])), [1]);
  assert.deepEqual(plain(U.readJson("list", { a: 1 })), { a: 1 }, "an object was expected"); assert.equal(U.readJson("list", "grid"), "grid");
  assert.equal(U.readJson("none", "d"), "d");
  assert.equal(U.writeJson("list", null), true); assert.equal(localStorage.has("list"), false);
  const broken = load(["util.js"], { localStorage: { getItem() { throw new Error("off"); }, setItem() { throw new Error("off"); } } }).util;
  assert.equal(broken.readJson("a", 7), 7); assert.equal(broken.writeJson("a", 1), false);
});

test("timecodes count frames at the comp's rate", () => {
  const U = load(["util.js"]).util;
  assert.equal(U.timecode(2.5, 30), "00:02:15");
  assert.equal(U.timecode(61, 24), "01:01:00");
  assert.equal(U.timecode(59.999, 30), "01:00:00");
  assert.equal(U.timecode(-3, 30), "00:00:00"); assert.equal(U.timecode("x", 0), "00:00:00");
});

test("copyText says honestly whether the text reached the clipboard", async () => {
  const doc = (ok) => ({ createElement: () => ({ style: {}, focus() {}, select() {}, remove() {} }), body: { appendChild() {} }, execCommand: () => ok });
  const run = (ok, clipboard) => load(["util.js"], {}, { document: doc(ok), navigator: clipboard ? { clipboard } : {} }).util.copyText("t");
  assert.equal(await run(true), true);
  assert.equal(await run(false), false);
  assert.equal(await run(false, { writeText: async () => {} }), true);
  assert.equal(await run(true, { writeText: async () => { throw new Error("denied"); } }), true, "falls back to a selection");
});

test("forms go out encoded and over https only", async () => {
  const sent = [];
  const U = load(["util.js"], {}, { fetch: async (url, o) => { sent.push([url, o.body]); return { status: 200, text: async () => '{"a":1}' }; } }).util;
  assert.deepEqual(plain(await U.postForm("https://x.test/v", { k: "a&b=c é" })), { status: 200, body: { a: 1 } });
  assert.deepEqual(sent, [["https://x.test/v", "k=a%26b%3Dc%20%C3%A9"]]);
  for (const url of ["http://x.test", "file:///etc/passwd", "javascript:alert(1)", "https:", ""]) assert.equal((await U.postForm(url, {})).status, 0, url);
  assert.equal(sent.length, 1);
});

/* ---------- CEP ---------- */

function cep(extra) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mf-"));
  const log = { scripts: [], opened: [], reply: '{"ok":true,"data":{"n":1}}' };
  function CSInterface() {
    this.evalScript = (s, cb) => { log.scripts.push(s); cb(log.reply); };
    this.getSystemPath = () => dir;
  }
  const win = { __adobe_cep__: {}, cep_node: { require }, cep: { util: { openURLInDefaultBrowser: (u) => log.opened.push(u) } }, ...extra };
  const MF = load(["util.js", "backends/cep.js"], win, { CSInterface, SystemPath: { USER_DATA: "u" } });
  return { b: MF.backends.cep(), log, dir };
}

test("CEP keeps files and checks licenses with cep_node alone, without Node's globals", async () => {
  const { b, dir } = cep();
  const f = b.fs.userDataFile("presets.json");
  assert.equal(f.read(), null);
  assert.equal(f.write("[1]").ok, true);
  assert.equal(f.read(), "[1]");
  assert.deepEqual(fs.readdirSync(path.join(dir, "MotionForge")), ["presets.json"], "no temporary file left");
  fs.rmSync(dir, { recursive: true });

  const sent = {};
  const https = { request(o, cb) {
    sent.o = o;
    return { on() {}, end(body) { sent.body = body; const h = {}; cb({ statusCode: 200, setEncoding() {}, on: (n, fn) => (h[n] = fn) }); h.data('{"success":true}'); h.end(); } };
  } };
  const r = await cep({ cep_node: { require: (n) => (n === "https" ? https : require(n)) } }).b.net.postForm("https://api.gumroad.com/v2/licenses/verify", { k: "é 1" });
  assert.deepEqual(plain(r), { status: 200, body: { success: true } });
  assert.equal(sent.o.hostname, "api.gumroad.com");
  assert.equal(sent.o.headers["Content-Length"], Buffer.byteLength(sent.body));
});

test("CEP runs only MotionForge's host functions, and arguments cannot leave their string", async () => {
  const { b, log } = cep();
  const evil = '"); app.quit(); ("\u2028\\';
  assert.deepEqual(plain(await b.callProject("mfPing", { a: evil })), { n: 1 });
  const arg = /^mfPing\("([^"]*)"\)$/.exec(log.scripts[0]);
  assert.ok(arg); assert.deepEqual(JSON.parse(decodeURIComponent(arg[1])), { a: evil });
  for (const fn of ["app.quit", 'mfPing("");app.quit', "eval", ""]) await assert.rejects(b.callProject(fn), /Unknown host call/);
  assert.equal(log.scripts.length, 1);
  log.reply = '{"ok":false,"error":"No comp"}'; await assert.rejects(b.callProject("mfPing"), /No comp/);
  log.reply = "EvalScript error."; await assert.rejects(b.callProject("mfPing"), /did not answer/);
});

test("links open only when they are https", () => {
  const { b, log } = cep();
  for (const u of ["https://gumroad.com/l/x", "file:///C:/Windows/system32/calc.exe", "javascript:alert(1)", "http://x.test"]) b.openURL(u);
  assert.deepEqual(log.opened, ["https://gumroad.com/l/x"]);
});

test("without After Effects there is no CEP backend", () => {
  assert.equal(load(["util.js", "backends/cep.js"], {}).backends.cep(), null);
});

/* ---------- License: free and Pro ---------- */

const KEY = "85DB562A-C11D4B06-A2335A6B-8C079166";
function license(answer, localStorage) {
  const calls = [];
  const window = { localStorage: localStorage || storage(), MF: {
    ui: { el: () => ({}) }, licenseRules: require("../core/license.js"),
    product: { ...require("../core/product.js"), store: { productId: "P1", buyUrl: "https://gumroad.com/l/x" } },
    host: { kind: "ae-cep", openURL() {}, net: { postForm: async (url, f) => { calls.push(f); return answer(); } } }
  } };
  const MF = load(["util.js", "license.js"], window);
  return { L: MF.license, calls, window };
}
const PAID = { status: 200, body: { success: true, uses: 1, purchase: { email: "buyer@example.com" } } };

test("the free edition locks every Pro tab and feature, and a key from the store opens them", async () => {
  const P = require("../core/product.js"), { L, calls, window } = license(() => PAID);
  for (const t of P.proTabs) assert.equal(L.tabLocked(t), true, t);
  for (const t of ["springs", "curves", "layers", "library"]) assert.equal(L.tabLocked(t), false, t);
  assert.equal(L.featureLocked("bake"), true);
  await assert.rejects(L.activate("nonsense"), /does not look like a license key/);
  assert.equal(calls.length, 0, "a malformed key never reaches the network");
  let told = 0; L.onChange(() => told++);
  assert.equal((await L.activate(KEY.toLowerCase())).pro, true);
  assert.equal(calls[0].increment_uses_count, "true"); assert.equal(told, 1);
  for (const t of P.proTabs) assert.equal(L.tabLocked(t), false, t);
  const again = license(() => PAID, window.localStorage);
  assert.equal(again.L.isPro(), true, "still Pro after the panel reopens"); assert.equal(again.calls.length, 0);
  again.L.remove(); assert.equal(again.L.isPro(), false);
});

test("a refused key unlocks nothing, a refunded one locks again, no internet changes nothing", async () => {
  const no = license(() => ({ status: 404, body: { success: false } }));
  await assert.rejects(no.L.activate(KEY)); assert.equal(no.L.isPro(), false);
  let answer = PAID;
  const { L, calls } = license(() => answer);
  await L.activate(KEY);
  answer = { status: 0, body: null }; await assert.rejects(L.check(), /internet/); assert.equal(L.isPro(), true);
  answer = { status: 200, body: { success: true, uses: 1, purchase: { refunded: true } } };
  assert.equal((await L.check()).pro, false);
  assert.equal(calls[2].increment_uses_count, "false", "a check does not use up a computer");
});

test("an edited or damaged license record is not Pro", () => {
  for (const rec of ["{", "5", "[]", '{"key":5}', '{"key":"x"}', "{}"]) assert.equal(license(() => PAID, storage({ "motionforge.license.v1": rec })).L.isPro(), false, rec);
});

/* ---------- Selection polling ---------- */

test("the panel never asks for the selection while an answer is on its way, and waits longer after a slow one", async () => {
  const el = () => ({ appendChild() {}, setAttribute() {}, addEventListener() {}, children: [], classList: { toggle() {} } });
  const asked = [], timers = [], on = {};
  let now = 0;
  const document = { hidden: false, getElementById: el, createTextNode: () => ({}), addEventListener: (n, fn) => (on[n] = fn) };
  load(["app.js"], { MF: { ui: { el, toast() {}, round: (v) => v }, theme: { init() {} }, modules: [{ id: "layers", label: "L", mount: () => ({}) }, { id: "saas", label: "S", mount: () => ({}) }],
    host: { kind: "ae-cep", handshake: async () => null, call: () => new Promise((r) => asked.push(r)) } } },
  { document, performance: { now: () => now }, setTimeout: (fn, ms) => timers.push({ fn, ms }), clearTimeout() {} });
  assert.equal(asked.length, 1, "once at start");
  asked[0]({ comp: null }); await tick();
  assert.equal(timers.length, 1); assert.equal(timers[0].ms, 900);
  timers[0].fn(); assert.equal(asked.length, 2);
  await tick(); assert.equal(timers.length, 1, "no further call is planned until this one is answered");
  now = 400; asked[1]({ comp: null }); await tick(); await tick();
  assert.equal(timers[1].ms, 4000, "0.4 s to answer: 4 s until the next");
  document.hidden = true; on.visibilitychange();
  document.hidden = false; on.visibilitychange(); assert.equal(asked.length, 3, "asks at once when it is shown again");
});
