"use strict";

const express = require("express");
const path = require("node:path");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

app.use("/panel", express.static(path.join(__dirname, "panel")));
app.use("/core", express.static(path.join(__dirname, "core")));
app.use("/icons", express.static(path.join(__dirname, "icons")));

app.get("/", (_req, res) => {
  res.redirect("/panel/");
});

app.listen(PORT, HOST, () => {
  console.log(`MotionForge preview server listening on http://${HOST}:${PORT}/panel/`);
});
