# Selling MotionForge

Everything you need to go from this repository to money in your account. The
code side is done; this is your side. Budget one afternoon.

## 0. Before you sell: test it in After Effects (20 minutes)

Nobody has run MotionForge inside After Effects yet. Do this first, on your
own machine, because a broken first sale costs more than a late launch.

1. `npm run release`, then install from `dist/MotionForge-<version>.zip`
   (double-click **Install MotionForge.cmd** or **Install MotionForge.command**).
2. Open After Effects, then **Window › Extensions › MotionForge**.
3. **Library tab › Run self-test.** It runs every feature in a scratch comp
   and gives a PASS/FAIL report. All green: go on. Any red: save the report
   and bring it back to a coding session; it says exactly what broke.
4. Click through each tab once on a real comp of yours.

Do it on Windows and, if you can borrow one, a Mac.

## 1. Gumroad: two products, one download (30 minutes)

Make a free Gumroad account at gumroad.com. You get paid to your bank or
PayPal; Gumroad takes 10% plus card fees and handles VAT and sales tax for you.

**Product 1: MotionForge (free)**

- New product › Digital product. Name: `MotionForge`.
- Price: `0+` (pay what you want, minimum 0). People can still tip, and every
  download gives you an email address for the launch of Pro and updates.
- URL slug: `motionforge`.
- Content: upload `dist/MotionForge-<version>.zip`.
- Description and thumbnail: from [Store listing](#3-store-listing) below.

**Product 2: MotionForge Pro**

- New product › Digital product. Name: `MotionForge Pro`.
- Price: `29`. Optional: set a "regular" price later by raising it to 39
  after launch week (say so in the launch posts: urgency sells).
- URL slug: `motionforge-pro`.
- Content: upload the same zip.
- **Content › License key: turn on "Generate a unique license key per sale".**
  Gumroad then shows the product's **product ID** in that License key
  section (if not, it is in the product's URL on the edit page). Copy it.
- Settings › Refund policy: 14 days (the page promises this; change both if
  you choose otherwise).

**Connect the app to the store**

1. Open `core/product.js` and paste the product ID into `store.productId`.
   Check `buyUrl` and `freeUrl` match your two product URLs
   (`https://<you>.gumroad.com/l/motionforge-pro` and `.../l/motionforge`),
   and put a support address in `supportEmail`.
2. Rebuild (`npm run release`) and upload the new zip to **both** products.
3. Test it: buy your own Pro product (then refund yourself from Gumroad's
   Sales page), paste the key from the receipt in **Library › License**, and
   see the Pro tabs open. Try a made-up key too: it must be refused.

Until you paste the product ID, every build is a **developer build**: all Pro
tabs are open (that is how you test them in step 0), the header badge says
**Dev**, and `npm run release` prints a warning. Never upload a build that
printed that warning; once the ID is in, the badge says **Free** until a key
is activated.

## 2. The product page (optional, 15 minutes)

Gumroad's own product page is enough to start. If you want your own site,
`site/` is a finished one-page site with real screenshots:

- Replace the two Gumroad links (search `data-store` in `site/index.html`).
- Host it free: drag the `site` folder onto app.netlify.com/drop, or push it
  to a GitHub Pages branch. Add your own domain later.

Screenshots for the store are in `site/shots/` (800 × 1520, the real panel
at retina size). Use `saas.jpg` as the cover; it shows the most.

## 3. Store listing

**Name:** MotionForge Pro: springs, curves and SaaS animation for After Effects

**One-liner (Gumroad summary, social bios):**
Spring physics, keyframe curves, layer tools and 300 SaaS animation presets,
in one After Effects panel.

**Description:**

> Motion that feels right, without hand-tuning keyframes.
>
> MotionForge is a panel for After Effects 2022 and later (Windows and macOS).
>
> **Free edition**
> - Springs: set duration and bounce, get real spring physics on any property.
> - Curves: draw an ease and write it as native keyframe ease.
> - Layers: align, distribute, stagger, trim, null at center, bulk rename.
>
> **Pro adds**
> - SaaS Kit: 300 animations for product and launch videos — dashboards, app
>   screens, charts, checkouts, AI chats, titles, backgrounds, sounds and
>   transitions — built from real, editable layers in your brand colors.
> - Composer: 54 in, effect and out animations you stack on any layer.
> - Expressions: 14 tested expressions with linked sliders.
> - Color Harmony: reads your comp's colors and fixes WCAG contrast.
> - Promo Reel: builds a 13-beat promo video's master comp.
> - Every spring and curve preset, and Bake springs to keyframes.
>
> Everything stays as ordinary keyframes and expressions: anyone can open
> your project without MotionForge.
>
> One payment, two computers, 14-day refund. Install: extract, double-click
> the installer, restart After Effects.

The full list of templates, with what each one is for, is in
[`docs/TEMPLATES.md`](TEMPLATES.md). It is also in the zip, so buyers get it.

**Other companies' names.** A few templates and themes carry product names
that belong to others (for example "MacBook Pro Lid Reveal", "iPhone Pro 3D
Showcase", "Loom Camera PiP Bubble" and themes such as "Stripe" or "Linear").
Describing a style is common, but a neutral name ("Laptop Lid Reveal") is the
safer choice in something you sell. Decide before the first sale.

## 4. Price

- **$29 launch, $39 after.** Comparable single-purpose After Effects scripts
  sell for $20–$60; MotionForge replaces three or four of them.
- Don't start lower: it's easy to run a sale, hard to raise a price.
- Later: a team license (5 seats, $99) once someone asks for one.

The panel reads price and device count from `core/product.js`; the site and
the listing above have them written in, so change all three together.

## 5. Launch posts

Post the free edition, not the sales pitch: people share free tools, and the
Pro upgrade is one click away inside the panel. Attach `site/demo.mp4` (a
30-second tour of the real panel, 1280 × 720, captioned, no sound) or, better,
your own screen recording of a spring applied in After Effects: motion people
buy with their eyes. Use it as the Gumroad cover video too.

**Reddit — r/AfterEffects, r/motiondesign** (read each subreddit's
self-promotion rules first; post as a maker, answer every comment)

> **I made a free After Effects panel for spring physics, curves and layer chores**
>
> I got tired of hand-tuning overshoot keyframes, so I built MotionForge.
> You set duration and bounce, it puts a real spring on Position, Scale,
> Rotation, anything with two keyframes. It also writes cubic-bezier ease as
> native keyframe ease, and does the boring layer stuff (align, distribute,
> stagger, trim, null at center).
>
> Free, Windows and Mac, AE 2022+: <free link>
>
> There's a paid Pro with 300 SaaS/UI animation presets for product videos,
> but the free part is the whole spring/curve/layer toolkit, no time limit.
> Feedback very welcome, especially bugs.

**X / Threads / Bluesky**

> I built an After Effects panel that does spring physics properly.
> Duration + bounce → live spring on any property. Free.
> Also: curves, align/distribute, stagger, bulk rename.
> Pro adds 300 SaaS animation presets for launch videos.
> <link> [video]

**LinkedIn** (aim at people who make product videos)

> If you make SaaS launch videos in After Effects, I made something for you.
> MotionForge has 300 ready animations — browser frames, dashboards, phone
> mockups — that take your brand colors in one click, plus a free spring and
> curve toolkit. <link>

**Where else:** the r/AfterEffects weekly showcase thread, motion-design
Discord servers (ask a moderator first), Product Hunt once you have ten happy
users who can upvote and comment on day one. Bigger later: aescripts +
aeplugins, the main After Effects marketplace; they review submissions and take
a larger cut but bring steady buyers.

## 6. After launch

- Answer every message within a day. Ask anyone with a problem to run
  **Run self-test** and send the report.
- Watch which free users upgrade; ask a few what made them buy, and use their
  words in the description.
- Post one short video a week of one feature. Each is a reason to share again.
- Ship updates to both Gumroad products; Gumroad emails buyers for you
  ("Send update" on the product).

## Your decisions, already filled in with defaults

These are promises on the page and in the listing. Change any of them, but
change them everywhere (`site/index.html`, this file, `core/product.js`):

| Decision | Default |
|---|---|
| Price | $29 launch, $39 regular |
| Computers per key | 2 |
| Refund window | 14 days |
| Updates included | every 0.x release |
| After Effects 2026 (UXP) version | free for Pro owners when it ships |
