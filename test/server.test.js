"use strict";
/* The preview server over real HTTP. */
const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { createServer, resolve } = require("../server.js");

let server, port;
test.before(() => new Promise((done) => { server = createServer().listen(0, "127.0.0.1", () => { port = server.address().port; done(); }); }));
test.after(() => new Promise((done) => server.close(done)));

/* node:http sends the path as written; fetch would tidy "../" away first. */
const get = (path, method = "GET") => new Promise((ok, fail) => {
  const rq = http.request({ host: "127.0.0.1", port, path, method, agent: false }, (res) => {
    let body = ""; res.setEncoding("utf8"); res.on("data", (c) => (body += c)); res.on("end", () => ok({ status: res.statusCode, headers: res.headers, body }));
  });
  rq.on("error", fail); rq.end();
});

test("the panel and everything it links to is served with the right type", async () => {
  const page = await get("/panel/");
  assert.equal(page.status, 200);
  assert.match(page.headers["content-type"], /^text\/html/);
  const refs = [...page.body.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => new URL(m[1], "http://x/panel/").pathname);
  assert.ok(refs.length > 40);
  for (const r of await Promise.all(refs.map((p) => get(p).then((x) => ({ p, ...x }))))) {
    assert.equal(r.status, 200, r.p);
    assert.match(r.headers["content-type"], r.p.endsWith(".css") ? /^text\/css/ : /^text\/javascript/, r.p);
  }
  assert.match((await get("/panel/fonts/archivo-latin-wght-normal.woff2")).headers["content-type"], /^font\/woff2/);
});

test("nothing outside the panel's folders is served, however the path is written", async () => {
  const paths = ["/package.json", "/server.js", "/.git/config", "/.env", "/test/server.test.js", "/host/hostscript.jsx", "/panel/../package.json", "/panel/%2e%2e/package.json",
    "/panel/..%2fpackage.json", "/panel/..%5cpackage.json", "/panel/....//package.json", "/../../../../etc/passwd", "/panel/%00", "/panel/%E0%A4%A", "//etc/passwd", "/panel/.hidden.js", "/panel/js/"];
  for (const p of paths) assert.equal((await get(p)).status, 404, p);
  assert.equal(resolve("/panel/js/app.js").endsWith("app.js"), true);
});

test("the start page redirects, other methods are refused, every answer carries the safety headers", async () => {
  const home = await get("/");
  assert.equal(home.status, 302); assert.equal(home.headers.location, "/panel/");
  for (const m of ["POST", "PUT", "DELETE"]) assert.equal((await get("/panel/", m)).status, 405, m);
  const head = await get("/panel/", "HEAD");
  assert.equal(head.status, 200); assert.equal(head.body, "");
  for (const r of [home, head, await get("/nope")]) {
    assert.equal(r.headers["x-content-type-options"], "nosniff");
    assert.equal(r.headers["x-frame-options"], "DENY");
    assert.equal(r.headers["access-control-allow-origin"], undefined);
  }
});
