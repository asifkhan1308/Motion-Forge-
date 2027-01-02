# MotionForge launch plan

**Goal:** sell MotionForge to After Effects users, and make it good enough
that they recommend it.

## Where it stands (0.4.1)

| # | Step | Status |
|---|------|--------|
| 1 | **Self-test in After Effects.** Library tab › Run self-test runs every MotionForge action in a scratch comp and gives a PASS/FAIL report to copy or save. | Built. **You run it once.** |
| 2 | **Free and Pro editions.** A Gumroad license key unlocks Pro inside the same download; checked weekly, works offline for 30 days. | Built. **You create the Gumroad products.** |
| 3 | **macOS installer**, double-click like Windows. | Built. |
| 4 | **Sales kit:** product page `site/`, real screenshots `site/shots/`, store text, pricing and launch posts in `docs/SELLING.md`. | Written. **You publish.** |
| 5 | **Release 0.4.1:** 300 detailed templates, audited for security and speed, one zip with both installers; free and Pro are the same download. | Built by `npm run release`. |
| 6 | **Launch:** Gumroad, then Reddit, X, LinkedIn; aescripts later. | **You.** |

Found and fixed on the way: the SaaS Kit template grid showed thin lines
instead of cards in a docked panel, and centering an anchor point moved
keyframed or rotated layers.

The code is well tested, but in a simulation of After Effects. The self-test
is the first real run; do it before the first sale.

## Editions and price (defaults; change them in `core/product.js`)

| | Free | Pro |
|---|---|---|
| Layers toolkit (align, distribute, sequence, trim, null, rename) | ✓ all of it | ✓ |
| Springs | 2 presets + manual sliders | all 7 presets, Bake |
| Curves | 4 presets + drawing your own | all 15 presets |
| Library (save, import, export) and self-test | ✓ | ✓ |
| SaaS Kit, Composer, Promo Reel, Color Harmony, Expressions | an unlock card | ✓ |
| Price | $0 | **$29 at launch**, then $39 |

The whole Layers tab is free on purpose: it is useful every day, it gets
people to install the panel, and every time they open it they see the Pro
tabs.

## Your part, in order

The details for each step are in [`docs/SELLING.md`](SELLING.md).

1. `npm run release`, install the zip, open MotionForge in After Effects and
   press **Library › Run self-test**. All green: go on. Any red: save the
   report and bring it to a coding session.
2. Create two Gumroad products, "MotionForge" ($0+) and "MotionForge Pro"
   ($29, license keys on). Paste the Pro product ID into `core/product.js`,
   rebuild, upload the zip to both.
3. Buy your own Pro once and activate the key, to see it work end to end.
4. Optional: put `site/` online (Netlify Drop or GitHub Pages).
5. Post the launch texts from `docs/SELLING.md`.
