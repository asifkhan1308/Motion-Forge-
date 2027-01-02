# MotionForge 0.4.1

## Start here

MotionForge is an After Effects panel that adds **springs** and **custom easing
curves** to your keyframes, and keeps your favourite settings as presets.

| You want to… | Do this |
| --- | --- |
| Try the panel without After Effects | Open `panel/index.html` in Chrome (preview mode, sample data) |
| Install it in After Effects 2022–2025 on Windows | Extract the release zip, double-click **Install MotionForge.cmd** ([details](#cep-panel-after-effects-2022-and-later)) |
| Install it in After Effects 2022–2025 on macOS | Double-click the release zip, then **Install MotionForge.command** ([details](#cep-panel-after-effects-2022-and-later)) |
| Install it in After Effects 2026 | [UXP plugin](#uxp-plugin-after-effects-2026-draft): load `manifest.json` in UXP Developer Tool |
| See every template and what it is for | [`docs/TEMPLATES.md`](docs/TEMPLATES.md) (in the release zip: `TEMPLATES.md`) |
| Check that it works | In the panel: **Library › Run self-test** (30 seconds), then the [test checklist](#test-checklist-in-after-effects) |
| Sell it | [`docs/SELLING.md`](docs/SELLING.md): Gumroad setup, listing, launch posts; product page in `site/` |
| Change the code | `npm install && npm test`, then read [How it is built](#how-it-is-built) |

Everyday use, once the panel is open:

1. Select a property with two or more keyframes (for example Position).
2. **Springs** tab: pick a preset or drag Duration and Bounce, then **Apply spring**
   (or Ctrl/Cmd + Enter). **Bake** turns it into plain keyframes; **Remove** undoes it.
3. **Curves** tab: select neighbouring keyframes, shape the curve, **Apply curve**.
4. **Save** keeps the current spring or curve; **Library** lists, exports and imports them.

Every action is one Edit > Undo step, and anything MotionForge cannot change
(locked layer, missing keyframes, your own expression) is skipped with the reason shown.

## What is in this release

MotionForge for After Effects 2022 and later. It runs as a CEP panel, and the
same folder also loads as a UXP plugin for After Effects 2026 (a draft, not yet
tested in After Effects). This release ships the shell every future studio
plugs into, plus three studios:

- **Springs.** Physical spring rigs on any keyframed property. Duration and bounce,
  or mass, stiffness and damping, with a live preview, settle time in frames and
  overshoot. Output is an expression driven by four Slider Controls per property
  (for example "MF Position Stiffness"), so it stays editable in Effect Controls
  without MotionForge installed and springs on different properties never
  interfere. Bake turns it into plain keyframes; Remove returns to your original
  keyframes. Works on Position (including separated X/Y/Z), Scale, Rotation,
  Opacity and any other keyframable number or vector property.
- **Curves.** Draw, pick or **read** a cubic Bezier and apply it to the selected
  keyframes as native After Effects ease. Read copies the ease already on two
  neighbouring keyframes. Shift snaps a handle to a 0.05 grid; Alt mirrors the
  other handle. No expression, so it stays editable in the Graph Editor.
- **Layers.** A toolkit for the selected layers, each action one Edit > Undo
  step: align (edges or centers, to the selection or the comp) and distribute
  (even centers or even gaps) using each layer's visible box, keyframed
  Position included; sequence in time (stagger by a step, or end to end with an
  overlap, in selection or stack order, from the first layer or the playhead);
  trim to the keyframes (with padding), the work area or the comp; add a null at
  the selection's center and parent to it; batch rename with find and replace,
  prefix, suffix and `#` numbering, with a live preview. Locked, 3D and
  parented layers are skipped with the reason shown.
- **Library.** Your saved presets plus the built-in springs, kept in
  `<user data>/MotionForge/presets.json` (under UXP, in the plugin's own data
  folder). Export and import as plain JSON files.

The panel takes its colours from After Effects' own interface brightness.

## Install for testing (unsigned, developer mode)

### CEP panel (After Effects 2022 and later)

**Windows, the quick way.**

1. Get the files: the release zip (`dist/MotionForge-<version>.zip` from
   `npm run release`), or a clone of this repository.
2. Zip only: right-click it, choose **Extract All**, and open the extracted folder.
3. Double-click **Install MotionForge.cmd** (in a clone it is in `install\`).
   If Windows SmartScreen warns about a downloaded file, choose
   **More info > Run anyway**.
4. Restart After Effects and open **Window > Extensions > MotionForge**.

The installer needs no administrator rights and changes only your Windows user:

- It turns on `PlayerDebugMode` for `CSXS.9` to `CSXS.13`, which Adobe requires
  for any panel that is not a signed `.zxp`.
- It copies the panel to `%APPDATA%\Adobe\CEP\extensions\com.asifkhan.motionforge`,
  replacing an older copy only once the new one is complete. Your saved presets
  live elsewhere and are kept.
- It warns if another MotionForge folder is installed, and never deletes that
  folder itself (it could be your working copy of the code).

Run it again to update. **Uninstall MotionForge.cmd** removes the panel and
leaves your presets and the unsigned-panels setting alone.

**macOS, the quick way.**

1. Double-click the release zip; Finder extracts it next to the zip.
2. In the extracted folder, double-click **Install MotionForge.command**
   (in a clone it is in `install/`). The first time, macOS may say it cannot
   verify the file: right-click it, choose **Open**, then **Open** again.
3. Restart After Effects and open **Window > Extensions > MotionForge**.

It does the same as the Windows installer, for your macOS user and without an
administrator password: `defaults write com.adobe.CSXS.9`…`13 PlayerDebugMode 1`,
then a copy to `~/Library/Application Support/Adobe/CEP/extensions/com.asifkhan.motionforge`,
swapped in only once complete, with the download's quarantine mark cleared.
**Uninstall MotionForge.command** removes it again.

**By hand (either system, without the installer).**

1. **Allow unsigned panels.**
   - Windows: open `regedit`, go to `HKEY_CURRENT_USER\Software\Adobe\CSXS.11`
     (create the key if it is missing) and add a String value `PlayerDebugMode` = `1`.
   - macOS: in Terminal, run `defaults write com.adobe.CSXS.11 PlayerDebugMode 1`.
   - If After Effects uses a newer CEP runtime, repeat with `CSXS.12` (and `CSXS.13`).
2. **Copy this whole folder** (the one containing `CSXS`, `panel`, `core`, `host`)
   into the CEP extensions folder:
   - Windows: `C:\Users\<you>\AppData\Roaming\Adobe\CEP\extensions\`
   - macOS: `~/Library/Application Support/Adobe/CEP/extensions/`
3. Restart After Effects and open **Window > Extensions > MotionForge**.

Upgrading from 0.1.0: delete the old MotionForge folder first. Springs made with
0.1.0 keep working, and Remove/Bake still clean up their shared sliders.

To see console output while testing, open `http://localhost:8092` in Chrome
while the panel is open (enabled by the `.debug` file).

### UXP plugin (After Effects 2026, draft)

Use this if the CEP panel does not appear in After Effects 2026 (one developer
report says 2026 ignores the CEP folders), or to test the UXP version.

1. Install **UXP Developer Tool** from the Creative Cloud desktop app. When it
   asks, turn on Developer Mode.
2. Start After Effects.
3. In UXP Developer Tool choose **Add Plugin**, select `manifest.json` in this
   folder, then **Load**. Use **Debug** there to see console output.

The CEP panel and the UXP plugin share one code base and one folder: CEP reads
`CSXS/manifest.xml`, UXP reads `manifest.json`. Run the checklist below in both,
plus items 23–27.

Opening `panel/index.html` in a normal browser runs **preview mode** with a sample
selection, so the UI can be checked without After Effects.

## Test checklist in After Effects

Please report back on each line (a screenshot of anything odd helps):

1. [ ] Panel opens; the top bar shows the comp name, frame rate and selection.
2. [ ] Select a layer's Position with 2 keyframes → Springs says "Applies to 1 property".
3. [ ] Apply spring → the layer moves with a spring; four sliders named after the property (`MF Position Mass`, `… Stiffness`, `… Damping`, `… Speed`) appear in Effect Controls.
4. [ ] Change Stiffness or Damping in Effect Controls → the motion updates.
5. [ ] Move the second keyframe in time → the spring follows, with no jump.
6. [ ] Edit > Undo removes the whole apply in one step.
7. [ ] Remove → original keyframe motion comes back; sliders disappear.
8. [ ] Apply again, then Bake → one keyframe per frame, no expression, no sliders.
9. [ ] Scale and a 1D property (Rotation or Opacity) take a spring correctly.
10. [ ] A locked layer is skipped with the reason shown.
11. [ ] Curves: select 2+ neighbouring keyframes → Apply curve → Graph Editor shows the curve.
12. [ ] Curves on Position with Back In Out → warning that overshoot was flattened on Position.
13. [ ] Save a preset, find it in Library, export it, delete it, import the file back.
14. [ ] File > Save, close and reopen the project → springs still play.
15. [ ] Both expression engines: File > Project Settings > Expressions, try JavaScript and Legacy ExtendScript.
16. [ ] Spring Position and Scale on one layer with different settings → each keeps its own motion and sliders.
17. [ ] Separate Position's dimensions, select Position → X and Y Position are listed and take springs.
18. [ ] Curves > Read on two keyframes you eased by hand in the Graph Editor → the editor shows that curve.
19. [ ] Preferences > Appearance > Brightness: drag it → the panel recolours to match.
20. [ ] Restart After Effects → saved presets are still in Library.
21. [ ] Apply a spring, lower its Stiffness in Effect Controls a lot, then Bake → the baked motion settles smoothly with no jump at the end.
22. [ ] If you have a non-English After Effects: a spring plays (no expression error).

UXP plugin only (After Effects 2026):

23. [ ] UXP Developer Tool loads the plugin and the panel opens with no error message. If it says "scripting DOM is not reachable", send me the names it lists.
24. [ ] The Springs preview and the Curves editor draw (they use a canvas, which UXP supports only in part).
25. [ ] Items 3–11 behave the same as in the CEP panel.
26. [ ] Export… and Import… open the system file dialogs; a saved preset is still there after restarting After Effects.
27. [ ] Item 19 (brightness) recolours the panel.

SaaS Kit timeline (CEP panel, then UXP):

28. [ ] Drop two components and one modifier on a layer of your own → the Timeline Stack lists all three; the modifier shows "Mod".
29. [ ] Change a slider in the inspector of a dropped item → its keyframes update about a third of a second after you stop; Edit > Undo goes back one step.
30. [ ] Row buttons on a component: hide, move up and down, duplicate (a copy appears 0.45 s later), remove. On a modifier, hide and duplicate explain why they don't apply.
31. [ ] Remove the modifier → your layer stays, with your own keyframes; only the modifier's keyframes go.
32. [ ] Auto-Sequence → components play one after another; the comp grows if needed; the modifier stays put.
33. [ ] Clear → MotionForge's layers are gone, your layer and its keyframes remain; Edit > Undo brings everything back.
34. [ ] Change the comp size, frame rate or name in the panel → the active comp changes; dragging the stage scrubber moves the After Effects playhead.
35. [ ] Layers tab: select three shape or text layers of different sizes, one scaled and one rotated. Align Left, then Middle → their visible edges and centers line up, as in After Effects' Align panel. Edit > Undo takes back one click each.
36. [ ] Give one of them Position keyframes, align again → the whole motion path shifts; nothing else about the animation changes.
37. [ ] Space centers ↔ and Equal gaps ↕ with three or more layers → the outer two stay put; with two selected, the buttons are off.
38. [ ] Sequence: stagger 0.1 s in the order you clicked, then End to end with 0.25 s overlap, Top to bottom → layers move whole (keyframes and trims with them).
39. [ ] Trim to keyframes with 5 frames padding → each layer starts and ends 5 frames outside its first and last keyframe; a layer with no keyframes is skipped with a reason.
40. [ ] Add null at center with Parent on → a null appears just above the top selected layer at the middle of the selection, and the layers follow it when you move it, without jumping.
41. [ ] Batch rename "Card ##" → the preview and the result match (Card 01, Card 02 … top to bottom); a locked layer keeps its name.
42. [ ] Try a layer that is 3D, parented or locked, and a camera → each is skipped with its reason in the message; the rest still change.

## How it is built

```
CSXS/manifest.xml      CEP panel for After Effects 22.0+ (AEFT)
manifest.json          UXP plugin for After Effects 26.0+ (draft)
core/                  pure JavaScript, no After Effects calls
  safe.js              checks what comes in from files; makes text safe inside a script
  spring.js            closed-form damped spring + keyframe chaining
  easing.js            cubic Bezier, curve presets, conversion to AE ease
  sequence.js          seeded random and stagger timing (used by the Sequence studio next)
  presets.js           preset schema v1, validation, import/export
  rig.js               builds the spring expression from spring.js itself
  layertools.js        Layers tab rename preview and sequence sketch (same rules as the host)
host/hostscript.jsx    the only code that touches the project (ExtendScript, ES3); edit this one
host/aehost.js         GENERATED from hostscript.jsx for UXP (npm run gen:uxp); do not edit
panel/                 UI shell and studios (Springs, Curves, Layers, Library, …)
  js/host.js           MF.host: the one bridge studios use; picks a backend at load
  js/util.js           saved settings, clipboard, timecode, form posts: shared by every tab
  fonts/               the three typefaces, with their licenses
  js/backends/         cep.js, uxp.js, preview.js: everything runtime-specific
test/                  automated tests: npm install && npm test
test/browser/          the main user flows in real Chrome: npm run test:browser
server.js              npm run dev: the panel in a browser at http://127.0.0.1:3000/panel/
scripts/build.js       npm run build -> clean dist/ ready for ZXP signing or UXP packaging
scripts/gen-aehost.js  writes host/aehost.js from host/hostscript.jsx
```

Studios never name CEP or UXP APIs; they call `MF.host` (project calls, theme,
files), so adding or dropping a runtime touches one backend file.

The spring expression is generated from the same functions the preview runs,
so the preview is what renders. Tests check it against an independent physics
simulation, run it frame by frame against the preview, parse it as ES3 for the
legacy engine, and run the host adapter against a mock of the After Effects
scripting API.

## Build and sign

```
npm install
npm run release        # tests, then build
```

`dist/MotionForge-<version>/` holds only what ships (no `.debug`, tests or dev
files) and is checked for missing files and matching versions. The build prints
the `ZXPSignCmd` commands to turn it into a signed `.zxp` (CEP). For UXP, load
the same folder in UXP Developer Tool and use **Package** to make a `.ccx`.

### Continuous integration

Every push and pull request runs `.github/workflows/ci.yml` on GitHub:

- **Tests and release zip** (Linux): `npm test`, the main user flows in Chrome,
  then the build; the zip is
  saved as the `MotionForge-zip` artifact of the run.
- **Windows installer and signed .zxp**: unzips the release, runs
  `install-windows.ps1` in Windows PowerShell 5.1, checks the files and the
  unsigned-extensions registry keys, reinstalls, uninstalls, then signs the
  folder with Adobe's `ZXPSignCmd` and verifies it. The `.zxp` is saved as the
  `MotionForge-zxp-windows` artifact (Actions tab → the run → Artifacts).
- **macOS installer**: runs `Install MotionForge.command` from the zip,
  checks the files and `PlayerDebugMode`, reinstalls and uninstalls.
- **Live Gumroad license API check**: asks Gumroad's real license API about
  a made-up key and checks that `core/license.js` reads the answer as "not a
  MotionForge Pro key".

The `.zxp` is signed with a fresh self-signed certificate unless you add two
repository secrets: `ZXP_CERT_P12_BASE64` (your `.p12`, base64) and
`ZXP_CERT_PASSWORD`. Set the `GUMROAD_PRODUCT_ID` variable once the product
exists so the Gumroad check asks about your real product. The double-click
installers stay the recommended route: Adobe notes that signed `.zxp` files
can open blank in some 2025 apps unless unsigned extensions are allowed, which
the installers do.

## Changes in 0.4.1

A clean-up, security and speed release. No feature was added or removed.

- **Safer sharing.** Preset, expression and template files from other people are
  checked field by field when you import them, and again when the panel loads
  what it saved. A name inside a shared Composer pack could run its own code in
  the exported `.jsx`; that is fixed, along with files that could stop a tab
  from opening.
- **Opens at once, also offline.** The fonts ship with the panel (SIL Open Font
  License, `panel/fonts/`), so nothing is loaded from the internet. The only
  address the panel contacts is Gumroad's license check.
- **Less work in the background.** Paused previews are no longer redrawn, the
  template list and search are faster, and the panel no longer queues up
  selection checks while After Effects is busy.
- **Copy buttons tell the truth.** Some said "Copied" when the clipboard was not
  available; now they fall back to another way or say so.
- **Fewer permissions.** The CEP panel no longer mixes Node into the page
  (`--mixed-context`), and a content security policy allows its own files only.

## Changes in 0.4.0

- **300 templates in the SaaS Kit**, up from 149. New: mobile app screens,
  social and video titles, shopping and payments, moves for your own layers,
  and many more charts, AI, code, team, typography, background, transition and
  sound templates.
- **Templates now arrive with their contents.** Applying one used to make a
  plain card with a title. Now it builds a precomp with every window, row,
  chart, icon and cursor as shape and text layers, each with its own
  keyframes, in your brand colors and fonts. The same parts draw the preview in
  the panel, so what you see is what After Effects gets.
- **Details for every template.** A Details tab says what it shows, when to use
  it, what is inside, how long it runs, what you can change, and one tip.
  `docs/TEMPLATES.md` holds the same for all of them; `npm run gen` rewrites it
  from the catalog, and tests and the build fail if it is stale.
- **Every control does something.** A test changes each control of each
  template and checks that the result changes.
- **Transitions cover the frame at the cut** and carry a "Cut here" marker.
- **Your own numbers:** charts and price tables read rows you paste in, and
  labels, scales and totals follow.
- **Six new sounds** in the panel (ding, riser, typing, shutter, swipe, coin),
  each saved as a `.wav` on request.

## Changes in 0.3.0

- **Free and Pro editions.** Free: Layers, Springs (2 presets and your own
  settings), Curves (4 presets and your own), Library. Pro adds SaaS Kit,
  Composer, Promo Reel, Color Harmony, Expressions, every preset and Bake. A
  Gumroad license key unlocks Pro in the same download (**Library › License**);
  it is checked weekly and works offline for 30 days. Settings in
  `core/product.js`. Until a Gumroad product ID is set there, the build is a
  developer build with every tab open (badge **Dev**; the build warns), so it
  can be tested in After Effects first. Browser preview shows Pro; open it
  with `?edition=free` to try the free edition against a pretend store.
- **Self-test.** **Library › Run self-test** runs every MotionForge action in a
  scratch comp, shows PASS/FAIL per step, and gives a report to copy or save.
  It removes only what it made.
- **macOS installer.** **Install MotionForge.command**, the same as the
  Windows one.
- **Fix: SaaS Kit showed thin lines instead of templates** in a docked panel;
  the cards collapsed to 2 px. The grid now keeps its cards and, in a narrow
  panel, the panel scrolls instead of the library covering the stage.
- **Fix: Composer's anchor point to center** failed on layers with keyframed
  Position and moved rotated layers. It now shifts every keyframe and turns the
  offset with the layer's rotation; parented layers are skipped for
  center-in-comp.
- Sales kit: `site/` product page with real screenshots, `docs/SELLING.md`.

## Changes in 0.2.1

- **New Layers tab:** align, distribute, sequence, trim, null at center and
  batch rename for the selected layers (checklist 35–42). The rename preview
  uses the same rules as the host; a test keeps them identical.

- **Non-English After Effects:** spring rigs now read their sliders by index
  instead of by the English name "Slider", so they work in every language.
  Rigs made with 0.2.0 keep working in English; apply again to update them.
- **Bake after editing sliders:** Bake used the panel's settle time as its tail,
  so a spring softened in Effect Controls could be cut off and jump to its end
  value. Bake now keeps sampling until the motion has settled (at most 30 s past
  the tail).
- **Failed apply:** if After Effects rejects the expression, the property gets
  back the expression it had before (your own, or an older spring) and the
  sliders made for the failed rig are removed.
- **Re-apply over a 0.1 rig:** the rig moves to its own named sliders and the
  shared `MF Spring …` sliders are removed once nothing reads them.
- **One host source.** `host/aehost.js` (UXP) is now generated from
  `host/hostscript.jsx` (CEP) by `npm run gen:uxp`, so the two cannot drift:
  edit `hostscript.jsx`, regenerate, commit both. Tests and the build fail
  if `aehost.js` is stale. This brought the UXP host up to date with the
  SaaS Kit import (asset-folder reuse), Composer accents, project build,
  brand kit and anchor-point code, which had fallen behind.
- Every host test now runs against both hosts, and a test checks that both
  give the same answer to every host call.
- **SaaS Kit timeline works in After Effects.** The panel called ten host
  functions that existed only in the browser preview, so in After Effects its
  Timeline Stack stayed empty and hide, reorder, duplicate, live update,
  Auto-Sequence, Clear and the comp settings did nothing or failed silently.
  They now exist in both hosts:
  - Each dropped item is recorded in its layer's comment (`MF_SAAS:`), with
    the time windows its keyframes cover. Several modifiers can share one
    layer; before, a second one overwrote the first.
  - Removing a modifier deletes only its own keyframes, never the layer or
    your keyframes. Removing by layer number refuses any layer MotionForge
    did not create (before, it deleted whatever layer had that number).
  - Hide, reorder and duplicate work on component layers; on a modifier they
    say why not. Live updates rewrite the item's keyframes as one undo step.
  - Undo and Redo point to Edit > Undo in After Effects, which already holds
    each MotionForge action as one step.
  - Row buttons and Auto-Sequence now show the host's error instead of
    failing silently.
  - A test checks that every host function the panel calls exists.
- **Windows installer.** `install\Install MotionForge.cmd` sets up unsigned
  panels and copies MotionForge for your user in one double-click; the release
  zip carries it beside the extension folder, so it is not part of what gets
  signed. The build checks that the installer files are plain ASCII with CRLF
  line endings, as Windows PowerShell 5.1 and `cmd.exe` need.

## Known limits in 0.4.1

- A spring moves Position in a straight line between keyframes; curved motion
  paths are ignored while the rig is on.
- Bake cannot be undone except with Edit > Undo; there is no Unbake yet.
- Not yet run inside After Effects. The self-test and the checklist above
  are the first real test.
- Licensing is a deterrent, not copy protection: the panel is plain
  JavaScript. It keeps honest buyers honest and makes buying the easy path.
- The Windows installer was tested with PowerShell 7 on Linux, with the
  registry faked, and checked by hand for Windows PowerShell 5.1. Its first
  run on a real Windows machine is part of that test.
- The macOS installer was tested with bash on Linux, with `defaults`,
  `xattr` and `pgrep` faked. Its first run on a real Mac is part of that test.
- Layers: align and distribute work on 2D layers without a parent and measure
  at the playhead; 3D and parented layers are skipped for now. A Position with
  an active expression is skipped rather than fought.
- UXP is a draft. The app id `AEFT` and minimum version 26.0 in `manifest.json`
  are unconfirmed, and preset saves under UXP are not crash-safe yet (CEP writes
  a temporary file and renames it; UXP writes in place).
