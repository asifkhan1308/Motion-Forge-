"use strict";
/*
 * The main things people do, in a real browser, with the network switched off
 * and the page's security policy on. Needs Chrome, or CHROME_PATH:
 *   npm run test:browser
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const acorn = require("acorn");
const { chromium } = require("playwright-core");
const { createServer } = require("../../server.js");

const PANEL = path.join(__dirname, "../../panel/index.html");
const TABS = ["saas", "composer", "reel", "harmony", "springs", "curves", "expressions", "layers", "library"];
let browser, server, origin;

test.before(async () => {
  browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" });
  server = createServer();
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  origin = `http://127.0.0.1:${server.address().port}/panel/`;
});
test.after(async () => { await browser.close(); await new Promise((r) => server.close(r)); });

/* Opens the panel, runs fn, then fails on any page error, console error or request that left the computer. */
async function panel(url, fn, seed) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 }, acceptDownloads: true });
  const page = await context.newPage(), problems = [];
  page.on("pageerror", (e) => problems.push("error: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") problems.push("console: " + m.text()); });
  page.on("request", (r) => { if (/^https?:/.test(r.url()) && !r.url().startsWith(new URL(origin).origin + "/")) problems.push("outside request: " + r.url()); });
  if (seed) await page.addInitScript((s) => { if (!localStorage.getItem("seeded")) { localStorage.setItem("seeded", "1"); for (const k in s) localStorage.setItem(k, s[k]); } }, seed);
  await page.goto(url);
  await page.waitForSelector("#tabs .tab");
  const out = await fn(page);
  await context.close();
  assert.deepEqual(problems, []);
  return out;
}
async function download(page, act) {
  const [d] = await Promise.all([page.waitForEvent("download"), act()]);
  return fs.readFileSync(await d.path(), "utf8");
}
async function importFile(page, act, name, text) {
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), act()]);
  await chooser.setFiles({ name, mimeType: "application/json", buffer: Buffer.from(text) });
}

for (const [how, url] of [["as After Effects opens it (file://)", () => pathToFileURL(PANEL).href], ["from the preview server", () => origin]]) {
  test("every tab opens cleanly with its own fonts, " + how, () => panel(url(), async (page) => {
    for (const t of TABS) {
      await page.click("#tab-" + t);
      await page.waitForTimeout(120);
      assert.ok((await page.locator("#view").innerText()).length > 40, t);
    }
    const fonts = await page.evaluate(() => Promise.all(["700 12px Archivo", "500 12px 'JetBrains Mono'", "500 12px 'Plus Jakarta Sans'"].map((f) => document.fonts.load(f).then((l) => l.map((x) => x.status).join()))));
    for (const f of fonts) assert.match(f, /^loaded/);
  }));
}

test("find a template, add it, save the After Effects script", () => panel(origin, async (page) => {
  await page.click("#tab-saas");
  const before = await page.locator(".saas-card").count();
  await page.locator(".saas-search").pressSequentially("pricing");
  await page.waitForFunction((n) => { const c = document.querySelectorAll(".saas-card").length; return c > 0 && c !== n; }, before);
  const name = await page.locator(".saas-card-title").first().innerText();
  await page.locator(".saas-card .saas-add-btn").first().click();
  await page.waitForSelector(".saas-layer-row");
  assert.ok((await page.locator(".saas-layer-row").first().innerText()).includes(name));
  await page.click('.saas-insp-tab:has-text("Project")');
  const jsx = await download(page, () => page.click('button:has-text("Save After Effects Script")'));
  acorn.parse(jsx, { ecmaVersion: 3 });
  assert.ok(jsx.includes(JSON.stringify(name).slice(1, -1)));
}));

test("apply and export a Composer stack", () => panel(origin, async (page) => {
  await page.click("#tab-composer");
  await page.click('.cmp-apply-bar button:has-text("Apply Full Stack")');
  await page.waitForSelector("#toast:not([hidden])");
  assert.ok(!(await page.locator("#toast").getAttribute("class")).includes("bad"), await page.locator("#toast").innerText());
  acorn.parse(await download(page, () => page.click('button:has-text("Export .JSX")')), { ecmaVersion: 3 });
}));

test("damaged saved data and a hostile pack leave every tab working", () => {
  const junk = JSON.stringify([null, 5, { name: "a", defaults: 5 }, { id: "x", name: "x", category: {}, type: "component", controls: [null] }, { id: "e", name: "e", code: "v", params: [null, { key: "(a+" }] }]);
  const source = fs.readdirSync(path.join(__dirname, "../../panel/js")).filter((f) => f.endsWith(".js")).map((f) => fs.readFileSync(path.join(__dirname, "../../panel/js", f), "utf8")).join("\n");
  const keys = [...new Set([...source.matchAll(/"(motionforge\.[\w.]+)"/g)].map((m) => m[1]))].filter((k) => k !== "motionforge.tab");
  assert.ok(keys.length > 5);
  return Promise.all([junk, "{", "5", '{"id":5,"surfaceColor":null,"mode":[],"duration":"x"}'].map((v) => panel(origin, async (page) => {
    for (const t of TABS) { await page.click("#tab-" + t); await page.waitForTimeout(80); assert.ok((await page.locator("#view").innerText()).length > 40, t + " with " + v); }
  }, Object.fromEntries(keys.map((k) => [k, v])))));
});

test("the free edition shows the unlock card; a key opens Pro and removing it closes Pro", () => panel(origin + "?edition=free", async (page) => {
  await page.click("#tab-saas");
  assert.match(await page.locator(".pro-card").innerText(), /part of MotionForge Pro/);
  await page.click('.pro-card button:has-text("I have a key")');
  await page.fill(".lic-input", "99999999-00000000-00000000-00000000"); await page.click('button:has-text("Activate")');
  await page.waitForSelector("#toast.bad:not([hidden])");
  await page.click("#tab-saas"); assert.equal(await page.locator(".pro-card").count(), 1);
  await page.click("#tab-library");
  await page.fill(".lic-input", "11111111-00000000-00000000-00000000"); await page.click('button:has-text("Activate")');
  await page.waitForFunction(() => document.getElementById("edition").textContent === "Pro");
  await page.click("#tab-saas"); await page.waitForSelector(".saas-card");
  await page.click("#tab-library"); await page.click('button:has-text("Remove from this computer")');
  await page.click("#tab-saas"); assert.equal(await page.locator(".pro-card").count(), 1);
}));

test("importing a file that is not a preset file says so and changes nothing", () => panel(origin, async (page) => {
  await page.click("#tab-saas");
  const count = await page.locator(".saas-card").count();
  await importFile(page, () => page.locator('.saas-toolbar button:has-text("Import")').click(), "x.json", "{not json");
  await page.waitForSelector("#toast.bad:not([hidden])");
  assert.match(await page.locator("#toast").innerText(), /not valid JSON/);
  assert.equal(await page.locator(".saas-card").count(), count);
}));
