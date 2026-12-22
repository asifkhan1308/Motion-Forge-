# MotionForge launch plan

**Goal:** sell MotionForge to After Effects users, and make it good enough
that they recommend it.

## Where it stands

The code is well tested, but in a simulation only. Nobody has run it in After
Effects yet. There is no way to take money, no macOS installer, and nothing
public to show buyers.

## The path

| # | Step | Why it matters for money | Who |
|---|------|--------------------------|-----|
| 1 | **One-click self-test in After Effects.** It runs every MotionForge action on a scratch comp and writes a pass/fail report. | Turns "untested" into "tested on my machine" in 5 minutes. No refunds from crashes on day one. | Claude builds; **you run it once** and send the report |
| 2 | **Free and Pro editions with license keys.** The free tabs stay useful; Pro unlocks the rest with a key bought on Gumroad. | This is how money comes in. The free edition gets downloads; downloads turn into sales. | Claude builds; **you create the Gumroad product** |
| 3 | **macOS installer** (double-click, like Windows). | About half of motion designers use a Mac. | Claude |
| 4 | **Sales kit:** product page, screenshots, store text, pricing, launch posts. | People buy what they can see. | Claude drafts; **you publish** |
| 5 | **Release 0.3.0:** a free zip and a Pro zip, both with installers and a quick-start guide. | What you upload to the store. | Claude |
| 6 | **Launch:** Gumroad first, then aescripts.com (the biggest After Effects tool store), plus Reddit r/AfterEffects, X and YouTube shorts. | Reach. | **You** |

## Editions and price (defaults; change them in `core/product.js`)

| | Free | Pro |
|---|---|---|
| Layers toolkit (align, distribute, sequence, trim, null, rename) | ✓ all of it | ✓ |
| Springs | 2 presets + manual sliders | all presets, Bake |
| Curves | 4 presets + drawing your own | all presets |
| Library (save, import, export) | ✓ | ✓ |
| SaaS Kit, Composer, Promo Reel, Color Harmony, Expressions | preview only | ✓ |
| Price | $0 | **$29 at launch**, then $39 |

The whole Layers tab is free on purpose: it is useful every day, it gets
people to install the panel, and every time they open it they see the Pro
tabs.

## Your part, in order

1. Run `MotionForge Self-Test.jsx` in After Effects (File > Scripts > Run
   Script File) and send me the report it saves to your Desktop.
2. Create a Gumroad product called "MotionForge Pro" with **Generate license
   keys** on, and paste its product ID into `core/product.js`. The steps are
   in `docs/SELLING.md`.
3. Upload the Pro zip to Gumroad. Put the free zip and the product page up
   (GitHub Pages works and is free).
4. Post the launch texts in `docs/SELLING.md`.
