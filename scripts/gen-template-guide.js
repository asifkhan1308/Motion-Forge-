/*
 * Writes docs/TEMPLATES.md, the guide to every SaaS Kit template, from the
 * catalog itself: node scripts/gen-template-guide.js
 */
"use strict";
const fs = require("fs");
const path = require("path");
const S = require("../core/saas.js");

const FILE = path.join(__dirname, "..", "docs", "TEMPLATES.md");

function clean(s) { return String(s == null ? "" : s).replace(/\|/g, "/").replace(/\s+/g, " ").trim(); }
function anchor(s) { return s.toLowerCase().replace(/[^\w\s-]/g, "").replace(/\s/g, "-"); }

function control(c) {
  if (c.type === "select") { return c.label + " (" + c.options.join(", ") + ")"; }
  if (c.type === "toggle") { return c.label + " (on or off)"; }
  if (c.type === "slider") { return c.label + " (" + c.min + " to " + c.max + (c.unit ? " " + (c.unit === "deg" ? "degrees" : c.unit) : "") + ")"; }
  return c.label;
}

function entry(p) {
  const d = S.details(p, S.defaultSettings(p)), facts = [Math.round(d.seconds * 10) / 10 + " s"], out = ["### " + clean(p.name), "", clean(p.description), ""];
  if (p.type === "modifier") { facts.push("moves the layer you have selected"); }
  else if (d.cutAt != null) { facts.push("full frame, cut goes on the marker"); }
  else if (d.full) { facts.push("full frame"); }
  if (d.textLayers) { facts.push(d.textLayers + " editable text layer" + (d.textLayers === 1 ? "" : "s")); }
  if (d.loops) { facts.push("keeps moving"); }
  out.push("- **Use it for:** " + clean(d.bestFor));
  if (d.inside.length) { out.push("- **Inside:** " + clean(d.inside.map((x) => (x.count > 1 ? x.count + " × " : "") + x.name).join(", "))); }
  if (d.animates.length) { out.push("- **Animates:** " + clean(d.animates.join(", "))); }
  out.push("- **Controls:** " + clean(p.controls.map(control).join(" · ")) + (d.data ? " · your own numbers in the chart data box" : ""));
  out.push("- **Tip:** " + clean(d.tip));
  out.push("- **Facts:** " + facts.join(" · "));
  return out.join("\n");
}

function build() {
  const out = ["# Template guide", "", "All " + S.PRESETS.length + " templates of the SaaS Kit: what each one shows, when to use it, what is inside and what you can change. The same details are in the panel under **SaaS Kit → Details**.", "",
    "Every template takes the colors and fonts of your brand kit. Times are the starting length; change them in the Timing tab.", ""];
  const cats = S.CATEGORIES.map((c) => ({ c, list: S.PRESETS.filter((p) => p.category === c.id) }));
  cats.forEach(({ c, list }) => out.push("- [" + c.label + "](#" + anchor(c.label) + ") (" + list.length + ")"));
  cats.forEach(({ c, list }) => { out.push("", "## " + c.label, "", list.map(entry).join("\n\n")); });
  return out.join("\n") + "\n";
}

if (require.main === module) {
  fs.writeFileSync(FILE, build());
  console.log("Wrote docs/TEMPLATES.md (" + S.PRESETS.length + " templates)");
}

module.exports = { build, FILE };
