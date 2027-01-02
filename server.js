/*
 * Preview server: the panel in a normal browser, without After Effects.
 *   npm run dev            http://127.0.0.1:3000/panel/
 *   PORT=8080 npm run dev  another port
 * Only this computer can reach it. HOST=0.0.0.0 opens it to your network,
 * for instance to look at the panel on a phone.
 */
"use strict";
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

/* Nothing outside these folders is ever sent. */
const FOLDERS = ["panel", "core", "icons"];
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".png": "image/png", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8"
};
const HEADERS = { "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer", "Cache-Control": "no-cache" };

/* The file a request path names, or null when it is not one of ours. */
function resolve(urlPath) {
  let p;
  try { p = decodeURIComponent(urlPath); } catch (e) { return null; }
  if (p.includes("\0")) { return null; }
  const file = path.resolve(__dirname, "." + path.posix.normalize("/" + p.replace(/\\/g, "/")));
  const rel = path.relative(__dirname, file).split(path.sep);
  return FOLDERS.includes(rel[0]) && !rel.some((part) => part.startsWith(".")) ? file : null;
}

function handle(req, res) {
  const end = (status, headers, body) => { res.writeHead(status, Object.assign({}, HEADERS, headers)); res.end(body); };
  const urlPath = req.url.split(/[?#]/)[0];
  if (req.method !== "GET" && req.method !== "HEAD") { return end(405, { Allow: "GET, HEAD" }, "Method not allowed"); }
  if (urlPath === "/" || urlPath === "/panel") { return end(302, { Location: "/panel/" }); }
  if (urlPath === "/favicon.ico") { return end(204, {}); } /* browsers always ask */
  let file = resolve(urlPath);
  if (file && urlPath.endsWith("/")) { file = path.join(file, "index.html"); }
  const type = file && TYPES[path.extname(file)];
  if (!type) { return end(404, {}, "Not found"); }
  fs.readFile(file, (err, data) => err ? end(404, {}, "Not found") : end(200, { "Content-Type": type, "Content-Length": data.length }, req.method === "HEAD" ? undefined : data));
}

const createServer = () => http.createServer(handle);

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000, host = process.env.HOST || "127.0.0.1";
  createServer().listen(port, host, () => console.log(`MotionForge preview: http://${host}:${port}/panel/`));
}

module.exports = { createServer, resolve };
