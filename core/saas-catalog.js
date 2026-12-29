/*
 * MotionForge SaaS Kit: the first set of templates and the factory every
 * template goes through. Entries are plain data: name, category, controls and
 * how the whole layer moves. What is inside each one lives in core/templates/.
 */
(function (root, factory) {
  var api = factory();
  if (typeof window !== "undefined" && window.document) { window.MF = window.MF || {}; window.MF.saasCatalog = api; }
  else if (typeof module === "object" && module.exports) { module.exports = api; }
  else { root.MF = root.MF || {}; root.MF.saasCatalog = api; }
})(this, function () {
  "use strict";

  var CATEGORIES = [
    { id: "ui-mockups",   label: "UI Windows & Device Mockups", shortLabel: "UI Windows" },
    { id: "cursor-micro", label: "Cursor & Micro-Interactions", shortLabel: "Cursor & UI" },
    { id: "typography",   label: "Typography & Kinetic Headlines", shortLabel: "Typography" },
    { id: "data-charts",  label: "Data, Charts & Metrics", shortLabel: "Data & KPI" },
    { id: "camera-focus", label: "Camera, Zoom & Spotlight", shortLabel: "Camera & Zoom" },
    { id: "backgrounds",  label: "Backgrounds & Ambient", shortLabel: "Backgrounds" },
    { id: "transitions",  label: "Transitions & Wipes", shortLabel: "Transitions" },
    { id: "sound-sfx",    label: "Sound SFX & Audio Cues", shortLabel: "Sound SFX" },
    { id: "ai-workflows", label: "AI & Automation Flows", shortLabel: "AI Flows" },
    { id: "pricing-cta",  label: "Pricing, Launch & CTAs", shortLabel: "Pricing & CTA" },
    { id: "code-devops",  label: "Code, API & DevOps", shortLabel: "Code & DevOps" },
    { id: "social-collab",label: "Collaboration & Multiplayer", shortLabel: "Multiplayer" },
    { id: "mobile-app",   label: "Mobile App Screens", shortLabel: "Mobile App" },
    { id: "social-titles",label: "Social & Video Titles", shortLabel: "Social & Titles" },
    { id: "commerce",     label: "Shopping & Payments", shortLabel: "Commerce" },
    { id: "mixed-media",  label: "Mixed-Media Promo Reel", shortLabel: "Mixed-Media" }
  ];

  function inferSfx(category, type, id) {
    if (id.indexOf("sub-drop") >= 0) { return { path: "sfx/sub-drop-impact.wav", kind: "subdrop" }; }
    if (id.indexOf("glitch") >= 0) { return { path: "sfx/glitch-zip.wav", kind: "glitch" }; }
    if (id.indexOf("chord") >= 0) { return { path: "sfx/success-chord.wav", kind: "chord" }; }
    if (id.indexOf("whoosh") >= 0) { return { path: "sfx/glass-whoosh.wav", kind: "whoosh" }; }
    if (id.indexOf("pop") >= 0 && category === "sound-sfx") { return { path: "sfx/soft-pop.wav", kind: "pop" }; }
    if (id.indexOf("click") >= 0 && category === "sound-sfx") { return { path: "sfx/micro-click.wav", kind: "click" }; }
    if (id.indexOf("chime") >= 0 || category === "ai-workflows" || id.indexOf("typewriter") >= 0) { return { path: "sfx/typing-sparkle.wav", kind: "sparkle" }; }
    if (id.indexOf("tick") >= 0 || category === "data-charts") { return { path: "sfx/tick-metric.wav", kind: "tick" }; }
    if (type === "transition" || category === "camera-focus" || category === "transitions") { return { path: "sfx/whoosh-soft.wav", kind: "whoosh" }; }
    if (category === "cursor-micro") { return { path: "sfx/ui-click.wav", kind: "click" }; }
    return { path: "sfx/pop-chime.wav", kind: "pop" };
  }

  /* Every entry goes through here, so all of them carry the full manifest schema. */
  function tpl(id, name, category, type, style, popular, dur, easing, profile, overshoot, tags, desc, renderVariant, controls, keyframes, extra) {
    var sfx = inferSfx(category, type, id);
    var aeType = category === "backgrounds" ? "background" : (category === "sound-sfx" ? "sfx" : (type === "component" ? "comp" : type));
    var autoResize = /button|toast|tooltip|badge|comment|prompt|toggle|bubble|pill|callout/i.test(id + " " + name);
    var supportsCsv = category === "data-charts" || category === "pricing-cta" || /chart|kpi|csv|funnel|donut|metric/i.test(id);
    var out = {
      id: id,
      name: name,
      category: category,
      type: type,
      aeType: aeType,
      style: style,
      popular: !!popular,
      tags: tags,
      description: desc,
      defaultDuration: dur,
      easing: easing,
      easingProfile: profile,
      overshoot: overshoot,
      renderVariant: renderVariant || id,
      aepPath: "templates/" + category + "/" + id + ".aep",
      previewPath: "previews/" + id + ".webm",
      previewAsset: "previews/" + id + ".json",
      sfxPath: sfx.path,
      sfxKind: sfx.kind,
      aspectRatios: ["16:9", "9:16", "1:1"],
      autoResize: autoResize,
      responsiveTime: true,
      supportsCsv: supportsCsv,
      controls: controls,
      keyframes: keyframes
    };
    if (extra && extra.loopDefault) { out.loopDefault = true; }
    return out;
  }

  var E_OUT = [0.16, 1, 0.3, 1];
  var E_APPLE = [0.22, 1, 0.36, 1];
  var E_BOUNCE = [0.34, 1.38, 0.64, 1];
  var E_WHIP = [0.7, 0, 0.2, 1];
  var E_SINE = [0.37, 0, 0.63, 1];

  var PRESETS = [
    /* ==================== 1. UI WINDOWS & DEVICE MOCKUPS (14) ==================== */
    tpl("ui-browser-pop", "Browser Frame Pop-In", "ui-mockups", "component", "Linear", true, 0.8, E_OUT, "snappy-spring", 3,
      ["saas", "window", "3d", "macos", "browser"], "Minimal macOS browser window scaling up with soft 3D perspective tilt.", "ui-browser-pop",
      [
        { key: "urlText", label: "URL Bar", type: "text", default: "app.acme.co/roadmap" },
        { key: "tiltX", label: "3D Tilt X", type: "slider", min: -30, max: 30, step: 1, unit: "deg", default: 12 },
        { key: "tiltY", label: "3D Tilt Y", type: "slider", min: -30, max: 30, step: 1, unit: "deg", default: -8 },
        { key: "borderRadius", label: "Corner Radius", type: "slider", min: 0, max: 32, step: 1, unit: "px", default: 14 },
        { key: "theme", label: "Surface", type: "select", options: ["dark", "light", "glass"], default: "dark" }
      ],
      { aeLayerKind: "shape-window", dimensions: [960, 600], threeD: true, tracks: { scale: { from: [86, 86, 100], to: [100, 100, 100] }, positionY: { offsetFrom: 48, offsetTo: 0 }, opacity: { from: 0, to: 100 }, rotateX: { from: "ctrl.tiltX", to: 0 }, rotateY: { from: "ctrl.tiltY", to: 0 } } }
    ),
    tpl("ui-isometric-float", "3D Isometric Card Float", "ui-mockups", "modifier", "Stripe", true, 1.0, E_OUT, "smooth-ease", 2,
      ["3d", "float", "isometric", "card", "loop"], "Dashboard card entering with pitch/yaw tilt and gentle floating idle loop.", "ui-isometric-float",
      [
        { key: "tiltX", label: "Pitch X", type: "slider", min: -35, max: 35, step: 1, unit: "deg", default: 18 },
        { key: "tiltY", label: "Yaw Y", type: "slider", min: -35, max: 35, step: 1, unit: "deg", default: -16 },
        { key: "floatAmp", label: "Float Distance", type: "slider", min: 2, max: 36, step: 1, unit: "px", default: 12 },
        { key: "borderRadius", label: "Corner Radius", type: "slider", min: 0, max: 32, step: 1, unit: "px", default: 16 }
      ],
      { aeLayerKind: "modifier", threeD: true, tracks: { scale: { from: [92, 92, 100], to: [100, 100, 100] }, positionY: { offsetFrom: 34, offsetTo: 0 }, rotateX: { from: "ctrl.tiltX", to: "ctrl.tiltX * 0.65" }, rotateY: { from: "ctrl.tiltY", to: "ctrl.tiltY * 0.65" }, opacity: { from: 0, to: 100 } } },
      { loopDefault: true }
    ),
    tpl("ui-split-screen", "Split-Screen Slide", "ui-mockups", "transition", "Vercel", true, 0.9, E_OUT, "smooth-ease", 0,
      ["split", "compare", "divider", "before-after"], "Two UI views sliding in from opposite sides with animated comparison divider.", "ui-split-screen",
      [
        { key: "splitPos", label: "Divider Position", type: "slider", min: 20, max: 80, step: 1, unit: "%", default: 50 },
        { key: "leftLabel", label: "Left Label", type: "text", default: "Before" },
        { key: "rightLabel", label: "Right Label", type: "text", default: "After" },
        { key: "dividerGlow", label: "Divider Glow", type: "toggle", default: true }
      ],
      { aeLayerKind: "shape-split", dimensions: [1100, 620], tracks: { positionX: { offsetFrom: -140, offsetTo: 0 }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("ui-mobile-desktop", "Mobile + Desktop Cascade", "ui-mockups", "component", "Apple", true, 0.95, E_OUT, "snappy-spring", 3,
      ["responsive", "mobile", "desktop", "stagger", "device"], "Staggered entrance pairing a desktop dashboard and floating mobile app preview.", "ui-mobile-desktop",
      [
        { key: "stagger", label: "Stagger Delay", type: "slider", min: 0.04, max: 0.4, step: 0.02, unit: "s", default: 0.14 },
        { key: "overlap", label: "Phone Offset", type: "slider", min: -40, max: 40, step: 2, unit: "px", default: 16 },
        { key: "borderRadius", label: "Corner Radius", type: "slider", min: 4, max: 28, step: 1, unit: "px", default: 16 }
      ],
      { aeLayerKind: "shape-cascade", dimensions: [1080, 640], threeD: true, tracks: { scale: { from: [90, 90, 100], to: [100, 100, 100] }, positionY: { offsetFrom: 56, offsetTo: 0 }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("ui-macbook-open", "MacBook Pro Lid Reveal", "ui-mockups", "component", "Apple", true, 1.0, E_APPLE, "apple-focus", 1,
      ["laptop", "macbook", "hardware", "3d", "mockup"], "Sleek aluminum laptop bezel hinging upward into crisp product focus.", "device-laptop",
      [
        { key: "urlText", label: "App Title", type: "text", default: "Workspace Studio" },
        { key: "tiltX", label: "Hinge Angle", type: "slider", min: 5, max: 40, step: 1, unit: "deg", default: 22 }
      ],
      { aeLayerKind: "shape-window", dimensions: [1040, 640], threeD: true, tracks: { scale: { from: [88, 88, 100], to: [100, 100, 100] }, rotateX: { from: "ctrl.tiltX", to: 0 }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("ui-iphone-tilt", "iPhone Pro 3D Showcase", "ui-mockups", "component", "Apple", true, 0.9, E_OUT, "snappy-spring", 2,
      ["iphone", "mobile", "3d", "device", "ios"], "Minimal bezel phone mockup rotating smoothly from side profile to front view.", "device-phone",
      [
        { key: "headline", label: "Screen Title", type: "text", default: "Instant Sync" },
        { key: "tiltY", label: "Yaw Sweep", type: "slider", min: -35, max: 35, step: 1, unit: "deg", default: 24 }
      ],
      { aeLayerKind: "shape-window", dimensions: [420, 820], threeD: true, tracks: { scale: { from: [84, 84, 100], to: [100, 100, 100] }, rotateY: { from: "ctrl.tiltY", to: 0 }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("ui-sidebar-collapse", "SaaS Sidebar Collapse", "ui-mockups", "component", "Linear", false, 0.75, E_OUT, "smooth-ease", 0,
      ["sidebar", "navigation", "layout", "dashboard"], "App sidebar smoothly collapsing to expand the primary workspace canvas.", "ui-sidebar",
      [
        { key: "urlText", label: "Workspace", type: "text", default: "Acme Corp" },
        { key: "sidebarRatio", label: "Collapsed %", type: "slider", min: 10, max: 35, step: 1, unit: "%", default: 24 }
      ],
      { aeLayerKind: "shape-window", dimensions: [980, 600], tracks: { scale: { from: [96, 96], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("ui-theme-wipe", "Dark / Light Mode Wipe", "ui-mockups", "transition", "Vercel", true, 0.95, E_APPLE, "apple-focus", 0,
      ["dark-mode", "light-mode", "theme", "wipe", "compare"], "Diagonal luminance sweep transforming a SaaS UI between light and dark themes.", "ui-theme-wipe",
      [
        { key: "leftLabel", label: "From Theme", type: "text", default: "Light" },
        { key: "rightLabel", label: "To Theme", type: "text", default: "Dark" }
      ],
      { aeLayerKind: "shape-split", dimensions: [1040, 620], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("ui-modal-sheet", "Glass Modal Sheet Pop", "ui-mockups", "component", "Raycast", false, 0.65, E_OUT, "snappy-spring", 3,
      ["modal", "dialog", "glass", "overlay", "popup"], "Frosted glass dialog springing into view over a subtly dimmed workspace.", "ui-modal",
      [
        { key: "headline", label: "Modal Title", type: "text", default: "Publish Release v2.4" },
        { key: "buttonLabel", label: "CTA Label", type: "text", default: "Confirm" }
      ],
      { aeLayerKind: "shape-window", dimensions: [640, 400], tracks: { scale: { from: [90, 90], to: [100, 100] }, positionY: { offsetFrom: 24, offsetTo: 0 }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("ui-app-dock", "macOS Dock Icon Bounce", "ui-mockups", "component", "Apple", false, 0.85, E_BOUNCE, "bouncy", 4,
      ["dock", "macos", "icons", "launcher", "bounce"], "Floating glass dock with magnification wave and active app indicator.", "ui-dock",
      [
        { key: "activeIndex", label: "Active App", type: "slider", min: 1, max: 6, step: 1, default: 4 },
        { key: "stagger", label: "Wave Stagger", type: "slider", min: 0.02, max: 0.14, step: 0.01, unit: "s", default: 0.05 }
      ],
      { aeLayerKind: "shape-window", dimensions: [680, 120], tracks: { positionY: { offsetFrom: 64, offsetTo: 0 }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("ui-browser-tabs", "Multi-Tab Browser Switch", "ui-mockups", "component", "Arc", false, 0.85, E_OUT, "smooth-ease", 0,
      ["tabs", "browser", "switch", "navigation"], "Active browser tab gliding smoothly with cross-fading viewport content.", "ui-browser-pop",
      [
        { key: "urlText", label: "Active URL", type: "text", default: "analytics.acme.dev" },
        { key: "tiltX", label: "3D Tilt X", type: "slider", min: -20, max: 20, step: 1, unit: "deg", default: 6 }
      ],
      { aeLayerKind: "shape-window", dimensions: [960, 600], tracks: { scale: { from: [94, 94], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("ui-ipad-stage", "iPad Landscape Frame", "ui-mockups", "component", "Apple", false, 0.9, E_APPLE, "apple-focus", 1,
      ["ipad", "tablet", "device", "landscape"], "Ultra-thin tablet frame rising with crisp specular bevel highlight.", "device-laptop",
      [
        { key: "urlText", label: "Screen Label", type: "text", default: "Canvas Pro" },
        { key: "tiltX", label: "Tilt X", type: "slider", min: -25, max: 25, step: 1, unit: "deg", default: 10 }
      ],
      { aeLayerKind: "shape-window", dimensions: [960, 660], threeD: true, tracks: { scale: { from: [89, 89, 100], to: [100, 100, 100] }, rotateX: { from: "ctrl.tiltX", to: 0 }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("ui-card-stack", "Layered Glass Window Stack", "ui-mockups", "component", "Stripe", true, 0.95, E_OUT, "snappy-spring", 3,
      ["stack", "cards", "depth", "parallax", "glass"], "Three tiered SaaS cards fanning out along Z-depth with soft drop shadows.", "ui-card-stack",
      [
        { key: "headline", label: "Front Card", type: "text", default: "Checkout Flow" },
        { key: "stagger", label: "Card Stagger", type: "slider", min: 0.04, max: 0.2, step: 0.01, unit: "s", default: 0.08 }
      ],
      { aeLayerKind: "shape-window", dimensions: [840, 520], threeD: true, tracks: { scale: { from: [88, 88, 100], to: [100, 100, 100] }, positionY: { offsetFrom: 42, offsetTo: 0 }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("ui-loom-bubble", "Loom Camera PiP Bubble", "ui-mockups", "component", "Loom", true, 0.75, E_BOUNCE, "bouncy", 4,
      ["loom", "webcam", "pip", "avatar", "walkthrough"], "Circular presenter bubble popping into the corner with live speaking ring.", "ui-loom-bubble",
      [
        { key: "headline", label: "Speaker Name", type: "text", default: "Alex · Product" },
        { key: "showRing", label: "Audio Ring", type: "toggle", default: true }
      ],
      { aeLayerKind: "shape-window", dimensions: [240, 240], tracks: { scale: { from: [40, 40], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),

    /* ==================== 2. CURSOR & MICRO-INTERACTIONS (12) ==================== */
    tpl("micro-cursor-click", "Smooth Cursor Click", "cursor-micro", "component", "Loom", true, 0.9, E_APPLE, "smooth-ease", 2,
      ["cursor", "click", "ripple", "bezier", "pointer"], "Vector cursor gliding on a curved Bézier path with press dip and ripple ring.", "micro-cursor-click",
      [
        { key: "cursorStyle", label: "Cursor Style", type: "select", options: ["pointer", "mac-arrow", "ring"], default: "mac-arrow" },
        { key: "rippleSize", label: "Ripple Radius", type: "slider", min: 14, max: 64, step: 2, unit: "px", default: 32 },
        { key: "arcHeight", label: "Path Arc", type: "slider", min: -60, max: 60, step: 2, unit: "px", default: -26 },
        { key: "clickDip", label: "Press Scale", type: "slider", min: 0.75, max: 0.95, step: 0.01, default: 0.86 }
      ],
      { aeLayerKind: "shape-cursor", dimensions: [120, 120], tracks: { positionX: { offsetFrom: -180, offsetTo: 0 }, positionY: { offsetFrom: 90, offsetTo: 0 }, scale: { from: [100, 100], to: [88, 88] } } }
    ),
    tpl("micro-toggle-flip", "Toggle Switch Flip", "cursor-micro", "component", "Apple", true, 0.55, E_BOUNCE, "bouncy", 4,
      ["toggle", "switch", "ui", "state", "micro"], "Precision pill switch flipping Off to On with smooth color fill and spring thumb.", "micro-toggle-flip",
      [
        { key: "labelText", label: "Setting Label", type: "text", default: "Auto-deploy previews" },
        { key: "initialState", label: "Start State", type: "select", options: ["off-to-on", "on-to-off"], default: "off-to-on" },
        { key: "switchScale", label: "Scale", type: "slider", min: 0.7, max: 1.6, step: 0.05, default: 1.0 }
      ],
      { aeLayerKind: "shape-toggle", dimensions: [360, 88], tracks: { scale: { from: [94, 94], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("micro-button-press", "Button Hover & Press", "cursor-micro", "component", "Stripe", true, 1.3, E_OUT, "snappy-spring", 3,
      ["button", "cta", "sheen", "spinner", "loading"], "Primary CTA with cursor hover, specular sheen sweep, press compression and spinner.", "micro-button-press",
      [
        { key: "buttonLabel", label: "Button Label", type: "text", default: "Deploy to Production" },
        { key: "showSpinner", label: "Loading State", type: "toggle", default: true },
        { key: "sheenSweep", label: "Specular Sheen", type: "toggle", default: true },
        { key: "borderRadius", label: "Corner Radius", type: "slider", min: 4, max: 24, step: 1, unit: "px", default: 10 }
      ],
      { aeLayerKind: "shape-button", dimensions: [360, 84], tracks: { scale: { from: [94, 94], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("micro-command-palette", "Command Palette (⌘K)", "cursor-micro", "component", "Linear", true, 0.75, E_OUT, "snappy-spring", 2,
      ["command", "search", "modal", "menu", "raycast"], "Search modal popping into focus with staggered command rows and active highlight.", "micro-command-palette",
      [
        { key: "queryText", label: "Search Query", type: "text", default: "Create new release…" },
        { key: "stagger", label: "Row Stagger", type: "slider", min: 0.02, max: 0.16, step: 0.01, unit: "s", default: 0.05 },
        { key: "activeIndex", label: "Highlight Row", type: "slider", min: 1, max: 4, step: 1, default: 2 },
        { key: "borderRadius", label: "Corner Radius", type: "slider", min: 6, max: 24, step: 1, unit: "px", default: 14 }
      ],
      { aeLayerKind: "shape-palette", dimensions: [640, 380], tracks: { scale: { from: [94, 94], to: [100, 100] }, positionY: { offsetFrom: 18, offsetTo: 0 }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("micro-drag-reorder", "Drag-and-Drop Card Reorder", "cursor-micro", "component", "Linear", true, 1.2, E_OUT, "snappy-spring", 2,
      ["drag", "reorder", "list", "kanban", "cursor"], "Cursor lifting a list card with elevated shadow while neighboring rows smoothly shift.", "micro-drag-reorder",
      [
        { key: "headline", label: "Dragged Item", type: "text", default: "Ship SSO v2" },
        { key: "liftTilt", label: "Lift Angle", type: "slider", min: -8, max: 8, step: 1, unit: "deg", default: 3 }
      ],
      { aeLayerKind: "shape-window", dimensions: [540, 360], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("micro-checkbox-cascade", "Multi-Select Checkbox Cascade", "cursor-micro", "component", "Notion", false, 0.9, E_BOUNCE, "bouncy", 3,
      ["checkbox", "checklist", "tasks", "stagger", "done"], "Task checkboxes ticking off sequentially with stroke-draw checkmarks.", "micro-checkbox",
      [
        { key: "headline", label: "Checklist Title", type: "text", default: "Launch Checklist" },
        { key: "stagger", label: "Tick Stagger", type: "slider", min: 0.04, max: 0.25, step: 0.01, unit: "s", default: 0.1 }
      ],
      { aeLayerKind: "shape-window", dimensions: [440, 280], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("micro-context-menu", "Right-Click Context Menu", "cursor-micro", "component", "Figma", false, 0.65, E_OUT, "snappy-spring", 2,
      ["menu", "popover", "dropdown", "actions"], "Context menu anchoring from cursor click with active row hover highlight.", "micro-command-palette",
      [
        { key: "queryText", label: "Menu Header", type: "text", default: "Quick Actions" },
        { key: "activeIndex", label: "Active Row", type: "slider", min: 1, max: 4, step: 1, default: 1 }
      ],
      { aeLayerKind: "shape-palette", dimensions: [320, 280], tracks: { scale: { from: [86, 86], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("micro-keycap-press", "Keyboard Shortcut Keycap (⌘K)", "cursor-micro", "component", "Raycast", true, 0.7, E_BOUNCE, "bouncy", 4,
      ["keyboard", "shortcut", "keycap", "hotkey", "3d"], "Tactile mechanical keycaps depressing with accent edge illumination.", "micro-keycap",
      [
        { key: "keyA", label: "Modifier Key", type: "text", default: "⌘" },
        { key: "keyB", label: "Action Key", type: "text", default: "K" }
      ],
      { aeLayerKind: "shape-button", dimensions: [260, 120], tracks: { scale: { from: [90, 90], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("micro-slider-scrub", "Precision Slider Scrub", "cursor-micro", "component", "Figma", false, 1.1, E_APPLE, "smooth-ease", 0,
      ["slider", "range", "value", "control"], "Interactive parameter slider gliding with live tabular numeric tooltip.", "micro-slider",
      [
        { key: "labelText", label: "Parameter", type: "text", default: "Opacity" },
        { key: "targetPct", label: "End Value", type: "slider", min: 10, max: 100, step: 1, unit: "%", default: 84 }
      ],
      { aeLayerKind: "shape-progress", dimensions: [420, 110], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("micro-copy-confirm", "Copy-to-Clipboard Morph", "cursor-micro", "component", "Vercel", false, 0.9, E_OUT, "snappy-spring", 3,
      ["copy", "clipboard", "check", "morph", "snippet"], "Copy icon morphing into an emerald check with confirmation label.", "micro-button-press",
      [
        { key: "buttonLabel", label: "Copied Label", type: "text", default: "Copied API Key" },
        { key: "showSpinner", label: "Morph State", type: "toggle", default: false }
      ],
      { aeLayerKind: "shape-button", dimensions: [320, 74], tracks: { scale: { from: [94, 94], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("micro-reaction-burst", "Feedback Reaction Pop", "cursor-micro", "component", "Loom", false, 0.85, E_BOUNCE, "bouncy", 5,
      ["reaction", "burst", "feedback", "celebrate"], "Cluster of floating approval counters popping up above a UI card.", "micro-reaction",
      [
        { key: "headline", label: "Count Label", type: "text", default: "+24" },
        { key: "spread", label: "Burst Spread", type: "slider", min: 15, max: 60, step: 5, unit: "px", default: 36 }
      ],
      { aeLayerKind: "shape-button", dimensions: [280, 160], tracks: { scale: { from: [70, 70], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("micro-dropdown-pick", "Filter Dropdown Select", "cursor-micro", "component", "Stripe", false, 0.85, E_OUT, "snappy-spring", 2,
      ["dropdown", "select", "filter", "form"], "Select trigger opening a crisp option list and locking onto the chosen filter.", "micro-command-palette",
      [
        { key: "queryText", label: "Selected Filter", type: "text", default: "Status: Production" },
        { key: "activeIndex", label: "Chosen Row", type: "slider", min: 1, max: 3, step: 1, default: 2 }
      ],
      { aeLayerKind: "shape-palette", dimensions: [380, 260], tracks: { scale: { from: [94, 94], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),

    /* ==================== 3. TYPOGRAPHY & KINETIC HEADLINES (12) ==================== */
    tpl("type-word-mask", "Word-by-Word Mask Reveal", "typography", "component", "Linear", true, 0.85, E_OUT, "smooth-ease", 0,
      ["text", "headline", "mask", "stagger", "editorial"], "Clean baseline slide-up clipped cleanly inside an invisible overflow mask.", "type-word-mask",
      [
        { key: "headline", label: "Headline", type: "text", default: "Ship products at lightspeed" },
        { key: "stagger", label: "Word Stagger", type: "slider", min: 0.02, max: 0.2, step: 0.01, unit: "s", default: 0.06 },
        { key: "slideDist", label: "Baseline Rise", type: "slider", min: 12, max: 80, step: 2, unit: "px", default: 36 }
      ],
      { aeLayerKind: "text", tracks: { positionY: { offsetFrom: 36, offsetTo: 0 }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("type-blur-sharp", "Blur-to-Sharp Fade", "typography", "modifier", "Apple", true, 0.75, E_APPLE, "apple-focus", 0,
      ["blur", "focus", "linear", "apple", "fade"], "Resolves from Gaussian blur and slight scale-down into razor-sharp focus.", "type-blur-sharp",
      [
        { key: "headline", label: "Preview Text", type: "text", default: "Built for modern teams" },
        { key: "blurAmount", label: "Start Blur", type: "slider", min: 4, max: 36, step: 1, unit: "px", default: 12 },
        { key: "startScale", label: "Start Scale", type: "slider", min: 92, max: 118, step: 1, unit: "%", default: 106 }
      ],
      { aeLayerKind: "modifier", blurFrom: "ctrl.blurAmount", tracks: { scale: { from: [106, 106], to: [100, 100] }, opacity: { from: 0, to: 100 }, blur: { from: "ctrl.blurAmount", to: 0 } } }
    ),
    tpl("type-gradient-shimmer", "Gradient Shimmer Headline", "typography", "component", "Vercel", true, 1.4, E_APPLE, "smooth-ease", 0,
      ["gradient", "shimmer", "metallic", "headline", "hero"], "Animated metallic accent shimmer sweeping across crisp display typography.", "type-gradient-shimmer",
      [
        { key: "headline", label: "Headline", type: "text", default: "Next-Gen Motion" },
        { key: "shimmerWidth", label: "Beam Width", type: "slider", min: 15, max: 60, step: 1, unit: "%", default: 32 },
        { key: "shimmerAngle", label: "Sweep Angle", type: "slider", min: -45, max: 45, step: 1, unit: "deg", default: 18 }
      ],
      { aeLayerKind: "text", tracks: { opacity: { from: 0, to: 100 }, scale: { from: [97, 97], to: [100, 100] } } },
      { loopDefault: true }
    ),
    tpl("type-typewriter", "Typewriter + Blinking Caret", "typography", "component", "OpenAI", true, 1.4, E_OUT, "smooth-ease", 0,
      ["typewriter", "prompt", "input", "search", "caret"], "Input-bar typing animation with realistic rhythm and blinking cursor caret.", "type-typewriter",
      [
        { key: "promptText", label: "Typed Text", type: "text", default: "Summarize Q4 ARR growth" },
        { key: "showInputBox", label: "Input Chrome", type: "toggle", default: true },
        { key: "caretBlink", label: "Blink Caret", type: "toggle", default: true }
      ],
      { aeLayerKind: "text", tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("type-rotating-word", "Rotating Feature Word", "typography", "component", "Stripe", true, 1.6, E_OUT, "snappy-spring", 3,
      ["slot", "rotate", "words", "value-prop", "kinetic"], "Vertical slot-machine swap cycling value propositions cleanly in place.", "type-rotating-word",
      [
        { key: "prefixText", label: "Static Prefix", type: "text", default: "Build" },
        { key: "wordsList", label: "Cycle Words", type: "text", default: "faster, smarter, cleaner" },
        { key: "holdRatio", label: "Hold Time", type: "slider", min: 0.3, max: 0.85, step: 0.05, default: 0.65 }
      ],
      { aeLayerKind: "text", tracks: { positionY: { offsetFrom: 28, offsetTo: 0 }, opacity: { from: 0, to: 100 } } },
      { loopDefault: true }
    ),
    tpl("type-tracking-expand", "Cinematic Tracking Expand", "typography", "component", "Apple", false, 1.0, E_APPLE, "apple-focus", 0,
      ["tracking", "kerning", "cinematic", "title"], "Tightly kerned display headline opening gracefully with subtle opacity fade.", "type-tracking",
      [
        { key: "headline", label: "Headline", type: "text", default: "PRECISION ENGINE" },
        { key: "spread", label: "Letter Spread", type: "slider", min: 2, max: 18, step: 1, unit: "px", default: 8 }
      ],
      { aeLayerKind: "text", tracks: { scale: { from: [94, 94], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("type-marker-highlight", "Accent Marker Sweep", "typography", "component", "Notion", true, 0.8, E_OUT, "smooth-ease", 0,
      ["highlight", "marker", "underline", "emphasis"], "Crisp accent highlight bar wiping behind a key product phrase.", "type-highlight",
      [
        { key: "headline", label: "Phrase", type: "text", default: "10x faster workflows" },
        { key: "barHeight", label: "Highlight Fill", type: "slider", min: 15, max: 100, step: 5, unit: "%", default: 45 }
      ],
      { aeLayerKind: "text", tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("type-kinetic-stomp", "Kinetic Stomp Callout", "typography", "component", "Framer", true, 0.55, E_BOUNCE, "bouncy", 4,
      ["stomp", "bold", "impact", "promo", "fast"], "High-impact scale slam settling tightly for punchy launch video beats.", "type-stomp",
      [
        { key: "headline", label: "Impact Word", type: "text", default: "ZERO LATENCY" },
        { key: "startScale", label: "Slam Scale", type: "slider", min: 120, max: 200, step: 5, unit: "%", default: 155 }
      ],
      { aeLayerKind: "text", tracks: { scale: { from: [155, 155], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("type-cli-stream", "Terminal CLI Output Stream", "typography", "component", "Vercel", false, 1.3, E_OUT, "smooth-ease", 0,
      ["terminal", "cli", "console", "logs", "mono"], "Monospace command lines streaming in with status checkmarks.", "code-terminal",
      [
        { key: "promptText", label: "Command", type: "text", default: "npx motionforge deploy" },
        { key: "subtext", label: "Result", type: "text", default: "Ready in 420ms" }
      ],
      { aeLayerKind: "text", tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("type-pull-quote", "Editorial Pull-Quote Reveal", "typography", "component", "Stripe", false, 0.95, E_APPLE, "apple-focus", 0,
      ["quote", "testimonial", "editorial", "serif"], "Refined customer quote rising softly with attribution line fade.", "type-word-mask",
      [
        { key: "headline", label: "Quote", type: "text", default: "“Cut our launch production by 80%.”" },
        { key: "stagger", label: "Word Stagger", type: "slider", min: 0.02, max: 0.14, step: 0.01, unit: "s", default: 0.05 }
      ],
      { aeLayerKind: "text", tracks: { positionY: { offsetFrom: 24, offsetTo: 0 }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("type-caption-pop", "Dynamic Captions Pop", "typography", "component", "Loom", true, 0.7, E_BOUNCE, "bouncy", 3,
      ["captions", "subtitles", "shorts", "reels", "word"], "Active-word highlighted captions tuned for social product demos.", "type-highlight",
      [
        { key: "headline", label: "Caption Line", type: "text", default: "Watch your metrics update live" },
        { key: "barHeight", label: "Box Fill", type: "slider", min: 60, max: 100, step: 5, unit: "%", default: 95 }
      ],
      { aeLayerKind: "text", tracks: { scale: { from: [90, 90], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("type-changelog-stamp", "Changelog Version Stamp", "typography", "component", "Linear", false, 0.75, E_OUT, "snappy-spring", 2,
      ["changelog", "release", "version", "announcement"], "Clean release version header revealing with hairline date divider.", "type-tracking",
      [
        { key: "headline", label: "Release Label", type: "text", default: "RELEASE 3.0 · SPRING" },
        { key: "spread", label: "Tracking", type: "slider", min: 2, max: 12, step: 1, unit: "px", default: 6 }
      ],
      { aeLayerKind: "text", tracks: { positionY: { offsetFrom: 20, offsetTo: 0 }, opacity: { from: 0, to: 100 } } }
    ),

    /* ==================== 4. DATA, CHARTS & METRICS (12) ==================== */
    tpl("data-kpi-counter", "Animated Counter (KPI Card)", "data-charts", "component", "Stripe", true, 1.1, E_OUT, "smooth-ease", 2,
      ["kpi", "metric", "counter", "revenue", "trend"], "Tabular metric rolling up with ease-out deceleration and green trend indicator.", "data-kpi-counter",
      [
        { key: "metricLabel", label: "Metric Title", type: "text", default: "Monthly Recurring Revenue" },
        { key: "kpiPrefix", label: "Prefix", type: "text", default: "$" },
        { key: "kpiValue", label: "Target Value", type: "slider", min: 10, max: 999, step: 1, default: 284 },
        { key: "kpiSuffix", label: "Suffix", type: "text", default: "K" },
        { key: "kpiTrend", label: "Trend Label", type: "text", default: "+142%" }
      ],
      { aeLayerKind: "shape-kpi", dimensions: [420, 210], tracks: { scale: { from: [93, 93], to: [100, 100] }, positionY: { offsetFrom: 24, offsetTo: 0 }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("data-chart-draw", "Bar & Line Chart Draw", "data-charts", "component", "Stripe", true, 1.1, E_OUT, "snappy-spring", 2,
      ["chart", "graph", "bars", "line", "analytics"], "Staggered bar rise paired with animated trend stroke and glowing endpoint dot.", "data-chart-draw",
      [
        { key: "chartTitle", label: "Chart Title", type: "text", default: "Active Workspaces" },
        { key: "barCount", label: "Bar Count", type: "slider", min: 4, max: 10, step: 1, default: 7 },
        { key: "stagger", label: "Bar Stagger", type: "slider", min: 0.02, max: 0.15, step: 0.01, unit: "s", default: 0.05 },
        { key: "showLine", label: "Overlay Line", type: "toggle", default: true }
      ],
      { aeLayerKind: "shape-chart", dimensions: [560, 300], tracks: { scale: { from: [95, 95], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("data-progress-ring", "Progress Ring / Linear Bar", "data-charts", "component", "Apple", true, 1.0, E_OUT, "bouncy", 4,
      ["progress", "ring", "bar", "milestone", "check"], "Smooth completion arc or bar finishing with a snappy milestone checkmark pop.", "data-progress-ring",
      [
        { key: "variant", label: "Style", type: "select", options: ["ring", "linear"], default: "ring" },
        { key: "targetPct", label: "Target %", type: "slider", min: 25, max: 100, step: 1, unit: "%", default: 100 },
        { key: "statusLabel", label: "Label", type: "text", default: "Sync complete" }
      ],
      { aeLayerKind: "shape-progress", dimensions: [320, 220], tracks: { scale: { from: [92, 92], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("data-toast-stack", "Live Notification Toast Stack", "data-charts", "component", "Linear", true, 1.25, E_OUT, "snappy-spring", 3,
      ["toast", "alert", "notification", "stack", "realtime"], "Floating SaaS alerts sliding in smoothly while pushing earlier toasts down.", "data-toast-stack",
      [
        { key: "toastTitle", label: "Top Alert", type: "text", default: "Deployment live" },
        { key: "toastSub", label: "Subtitle", type: "text", default: "production · 142ms" },
        { key: "stackCount", label: "Alert Count", type: "slider", min: 2, max: 4, step: 1, default: 3 }
      ],
      { aeLayerKind: "shape-toast", dimensions: [420, 240], tracks: { positionX: { offsetFrom: 72, offsetTo: 0 }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("data-area-sparkline", "Revenue Area Sparkline", "data-charts", "component", "Stripe", true, 1.0, E_OUT, "smooth-ease", 0,
      ["sparkline", "area", "revenue", "growth", "curve"], "Gradient-filled growth curve tracing left-to-right with live cursor tooltip.", "data-area",
      [
        { key: "metricLabel", label: "Metric", type: "text", default: "Net Volume" },
        { key: "kpiValue", label: "Peak Value", type: "slider", min: 50, max: 999, step: 5, default: 640 }
      ],
      { aeLayerKind: "shape-chart", dimensions: [560, 280], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("data-conversion-funnel", "Conversion Funnel Cascade", "data-charts", "component", "Amplitude", false, 1.1, E_OUT, "snappy-spring", 2,
      ["funnel", "conversion", "growth", "stages"], "Horizontal funnel bars extending sequentially with drop-off percentages.", "data-funnel",
      [
        { key: "metricLabel", label: "Funnel Name", type: "text", default: "Activation Funnel" },
        { key: "stagger", label: "Stage Stagger", type: "slider", min: 0.04, max: 0.18, step: 0.01, unit: "s", default: 0.08 }
      ],
      { aeLayerKind: "shape-chart", dimensions: [540, 320], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("data-donut-chart", "Segmented Donut Breakdown", "data-charts", "component", "Stripe", false, 1.0, E_OUT, "smooth-ease", 1,
      ["donut", "pie", "allocation", "segments"], "Multi-arc radial chart sweeping cleanly around a central tabular total.", "data-donut",
      [
        { key: "metricLabel", label: "Center Label", type: "text", default: "$1.2M" },
        { key: "segments", label: "Segments", type: "slider", min: 3, max: 5, step: 1, default: 4 }
      ],
      { aeLayerKind: "shape-progress", dimensions: [360, 360], tracks: { scale: { from: [90, 90], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("data-activity-feed", "Real-Time Activity Stream", "data-charts", "component", "Linear", false, 1.2, E_OUT, "snappy-spring", 2,
      ["feed", "events", "log", "realtime", "stream"], "Timestamped workspace events sliding into an audit log card.", "data-toast-stack",
      [
        { key: "toastTitle", label: "Latest Event", type: "text", default: "Webhook verified · 200 OK" },
        { key: "stackCount", label: "Rows", type: "slider", min: 2, max: 4, step: 1, default: 3 }
      ],
      { aeLayerKind: "shape-toast", dimensions: [480, 280], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("data-latency-gauge", "Latency Speed Gauge", "data-charts", "component", "Vercel", true, 0.9, E_OUT, "snappy-spring", 3,
      ["gauge", "latency", "speed", "performance", "ms"], "Semicircular telemetry arc sweeping to a crisp sub-20ms latency readout.", "data-gauge",
      [
        { key: "kpiValue", label: "Latency (ms)", type: "slider", min: 4, max: 120, step: 1, unit: "ms", default: 14 },
        { key: "metricLabel", label: "Label", type: "text", default: "Global P95" }
      ],
      { aeLayerKind: "shape-progress", dimensions: [360, 240], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("data-cohort-heatmap", "Cohort Retention Heatmap", "data-charts", "component", "Mixpanel", false, 1.1, E_OUT, "smooth-ease", 0,
      ["heatmap", "cohort", "retention", "matrix"], "Grid cells illuminating diagonally by intensity to showcase retention strength.", "data-heatmap",
      [
        { key: "cols", label: "Columns", type: "slider", min: 5, max: 10, step: 1, default: 7 },
        { key: "rows", label: "Rows", type: "slider", min: 3, max: 6, step: 1, default: 4 }
      ],
      { aeLayerKind: "shape-chart", dimensions: [560, 300], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("data-mrr-waterfall", "MRR Growth Waterfall", "data-charts", "component", "Stripe", false, 1.15, E_OUT, "snappy-spring", 2,
      ["waterfall", "mrr", "finance", "saas"], "Stepped expansion, contraction and net-new MRR bars animating in order.", "data-chart-draw",
      [
        { key: "chartTitle", label: "Title", type: "text", default: "Net MRR Bridge" },
        { key: "barCount", label: "Steps", type: "slider", min: 4, max: 8, step: 1, default: 6 },
        { key: "showLine", label: "Trend Line", type: "toggle", default: false }
      ],
      { aeLayerKind: "shape-chart", dimensions: [580, 300], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("data-uptime-bars", "99.99% Uptime Status Strip", "data-charts", "component", "Vercel", true, 0.95, E_OUT, "smooth-ease", 0,
      ["uptime", "status", "sla", "reliability", "bars"], "30-day operational status bars lighting up green left-to-right.", "data-uptime",
      [
        { key: "headline", label: "Service Name", type: "text", default: "API Edge · 99.99%" },
        { key: "barCount", label: "Days", type: "slider", min: 14, max: 30, step: 2, default: 24 }
      ],
      { aeLayerKind: "shape-progress", dimensions: [620, 140], tracks: { opacity: { from: 0, to: 100 } } }
    ),

    /* ==================== 5. CAMERA, ZOOM & SPOTLIGHT FOCUS (10) ==================== */
    tpl("cam-auto-zoom", "Smooth Auto-Zoom & Pan", "camera-focus", "modifier", "Loom", true, 0.9, E_APPLE, "apple-focus", 0,
      ["camera", "zoom", "pan", "vignette", "focus"], "Eased push-in toward a target UI coordinate with soft vignette framing.", "cam-auto-zoom",
      [
        { key: "zoomScale", label: "Zoom Level", type: "slider", min: 115, max: 240, step: 5, unit: "%", default: 165 },
        { key: "focusX", label: "Focus X", type: "slider", min: 15, max: 85, step: 1, unit: "%", default: 62 },
        { key: "focusY", label: "Focus Y", type: "slider", min: 15, max: 85, step: 1, unit: "%", default: 42 },
        { key: "vignette", label: "Vignette", type: "slider", min: 0, max: 0.85, step: 0.05, default: 0.45 }
      ],
      { aeLayerKind: "modifier", tracks: { scale: { from: [100, 100], to: ["ctrl.zoomScale", "ctrl.zoomScale"] }, positionX: { offsetFrom: 0, offsetTo: -110 }, positionY: { offsetFrom: 0, offsetTo: 50 } } }
    ),
    tpl("cam-spotlight-box", "Spotlight Highlight Box", "camera-focus", "component", "Linear", true, 0.8, E_OUT, "smooth-ease", 0,
      ["spotlight", "cutout", "highlight", "dim", "callout"], "Dimming scrim with a rounded glowing cutout that tracks an active UI region.", "cam-spotlight-box",
      [
        { key: "dimOpacity", label: "Scrim Dim", type: "slider", min: 0.2, max: 0.85, step: 0.05, default: 0.62 },
        { key: "boxWidth", label: "Cutout Width", type: "slider", min: 20, max: 70, step: 2, unit: "%", default: 42 },
        { key: "glowBoost", label: "Edge Glow", type: "slider", min: 0, max: 24, step: 1, unit: "px", default: 12 }
      ],
      { aeLayerKind: "shape-spotlight", dimensions: [1920, 1080], tracks: { opacity: { from: 0, to: 100 }, scale: { from: [108, 108], to: [100, 100] } } }
    ),
    tpl("cam-parallax-scroll", "Parallax Scroll Simulation", "camera-focus", "modifier", "Framer", true, 1.6, E_APPLE, "smooth-ease", 0,
      ["scroll", "parallax", "webpage", "demo", "vertical"], "Automatic smooth vertical webpage scroll with eased inspection stops.", "cam-parallax-scroll",
      [
        { key: "scrollDist", label: "Scroll Travel", type: "slider", min: 80, max: 600, step: 10, unit: "px", default: 280 },
        { key: "stops", label: "Pause Stops", type: "slider", min: 1, max: 3, step: 1, default: 2 },
        { key: "parallaxDepth", label: "Parallax Depth", type: "slider", min: 0, max: 1, step: 0.05, default: 0.35 }
      ],
      { aeLayerKind: "modifier", tracks: { positionY: { offsetFrom: 0, offsetTo: -280 } } }
    ),
    tpl("cam-whip-pan", "3D Tilt Whip-Pan Transition", "camera-focus", "transition", "Apple", true, 0.65, E_WHIP, "crisp-exit", 2,
      ["whip", "transition", "3d", "perspective", "cut"], "Fast perspective rotation whipping cleanly from one product screen to the next.", "cam-whip-pan",
      [
        { key: "direction", label: "Direction", type: "select", options: ["left", "right", "up"], default: "left" },
        { key: "tiltY", label: "Whip Angle", type: "slider", min: 10, max: 45, step: 1, unit: "deg", default: 26 },
        { key: "motionBlur", label: "Motion Blur", type: "toggle", default: true }
      ],
      { aeLayerKind: "modifier", threeD: true, tracks: { positionX: { offsetFrom: 420, offsetTo: 0 }, rotateY: { from: "ctrl.tiltY", to: 0 }, scale: { from: [92, 92, 100], to: [100, 100, 100] } } }
    ),
    tpl("cam-loupe-magnify", "Circular Loupe Magnifier", "camera-focus", "component", "Apple", true, 0.9, E_OUT, "snappy-spring", 2,
      ["loupe", "magnifier", "zoom", "inspect", "lens"], "Glass circular zoom lens gliding over micro-UI details with crisp rim.", "cam-loupe",
      [
        { key: "lensSize", label: "Lens Diameter", type: "slider", min: 22, max: 52, step: 2, unit: "%", default: 34 },
        { key: "zoomFactor", label: "Magnification", type: "slider", min: 1.3, max: 2.5, step: 0.1, unit: "x", default: 1.8 }
      ],
      { aeLayerKind: "shape-spotlight", dimensions: [420, 420], tracks: { scale: { from: [60, 60], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("cam-rack-focus", "Rack-Focus Depth Shift", "camera-focus", "modifier", "Apple", false, 0.9, E_APPLE, "apple-focus", 0,
      ["focus", "dof", "blur", "camera", "cinematic"], "Shallow depth-of-field blur pulling sharply from foreground to background.", "type-blur-sharp",
      [
        { key: "headline", label: "Focus Plane", type: "text", default: "Depth of Field" },
        { key: "blurAmount", label: "Blur Depth", type: "slider", min: 6, max: 32, step: 1, unit: "px", default: 16 }
      ],
      { aeLayerKind: "modifier", tracks: { blur: { from: "ctrl.blurAmount", to: 0 }, scale: { from: [104, 104], to: [100, 100] } } }
    ),
    tpl("cam-diagonal-cut", "Diagonal Slide Transition", "camera-focus", "transition", "Framer", false, 0.7, E_WHIP, "crisp-exit", 1,
      ["diagonal", "slide", "transition", "motion"], "Crisp angled push transition carrying momentum across product scenes.", "cam-whip-pan",
      [
        { key: "direction", label: "Direction", type: "select", options: ["left", "right"], default: "left" },
        { key: "tiltY", label: "Angle", type: "slider", min: 5, max: 30, step: 1, unit: "deg", default: 14 }
      ],
      { aeLayerKind: "modifier", tracks: { positionX: { offsetFrom: 340, offsetTo: 0 }, positionY: { offsetFrom: 140, offsetTo: 0 } } }
    ),
    tpl("cam-flyover-orbit", "3D Perspective Flyover", "camera-focus", "modifier", "Linear", true, 1.3, E_APPLE, "apple-focus", 0,
      ["orbit", "flyover", "3d", "camera", "hero"], "Sweeping 3D camera arc gliding across an angled SaaS product showcase.", "ui-isometric-float",
      [
        { key: "tiltX", label: "Pitch Arc", type: "slider", min: -30, max: 30, step: 1, unit: "deg", default: 22 },
        { key: "tiltY", label: "Orbit Yaw", type: "slider", min: -35, max: 35, step: 1, unit: "deg", default: -24 },
        { key: "floatAmp", label: "Drift", type: "slider", min: 4, max: 24, step: 1, unit: "px", default: 8 }
      ],
      { aeLayerKind: "modifier", threeD: true, tracks: { rotateX: { from: "ctrl.tiltX", to: 4 }, rotateY: { from: "ctrl.tiltY", to: 0 }, scale: { from: [86, 86, 100], to: [100, 100, 100] } } }
    ),
    tpl("cam-crop-zoom", "Frame Crop Push-In", "camera-focus", "modifier", "Loom", false, 0.85, E_OUT, "smooth-ease", 0,
      ["crop", "frame", "zoom", "punch-in"], "Clean punch-in framing onto a feature panel without harsh jumps.", "cam-auto-zoom",
      [
        { key: "zoomScale", label: "Zoom", type: "slider", min: 110, max: 200, step: 5, unit: "%", default: 140 },
        { key: "focusX", label: "Target X", type: "slider", min: 20, max: 80, step: 1, unit: "%", default: 50 },
        { key: "focusY", label: "Target Y", type: "slider", min: 20, max: 80, step: 1, unit: "%", default: 50 },
        { key: "vignette", label: "Vignette", type: "slider", min: 0, max: 0.6, step: 0.05, default: 0.25 }
      ],
      { aeLayerKind: "modifier", tracks: { scale: { from: [100, 100], to: ["ctrl.zoomScale", "ctrl.zoomScale"] } } }
    ),
    tpl("cam-ken-burns", "Subtle Ken Burns Drift", "camera-focus", "modifier", "Apple", false, 2.4, E_SINE, "smooth-ease", 0,
      ["drift", "slow", "pan", "subtle", "ambient"], "Ultra-smooth micro scale drift keeping hero screenshots alive.", "cam-auto-zoom",
      [
        { key: "zoomScale", label: "End Scale", type: "slider", min: 104, max: 130, step: 2, unit: "%", default: 112 },
        { key: "focusX", label: "Pan X", type: "slider", min: 35, max: 65, step: 1, unit: "%", default: 54 },
        { key: "focusY", label: "Pan Y", type: "slider", min: 35, max: 65, step: 1, unit: "%", default: 48 },
        { key: "vignette", label: "Vignette", type: "slider", min: 0, max: 0.4, step: 0.05, default: 0.1 }
      ],
      { aeLayerKind: "modifier", tracks: { scale: { from: [100, 100], to: ["ctrl.zoomScale", "ctrl.zoomScale"] } } }
    ),

    /* ==================== 6. BACKGROUNDS & AMBIENT ELEMENTS (10) ==================== */
    tpl("bg-dot-matrix", "Animated Grid / Dot Matrix", "backgrounds", "component", "Vercel", true, 2.2, E_APPLE, "smooth-ease", 0,
      ["grid", "dots", "background", "technical", "radial"], "Drifting technical dot-grid plane with soft radial edge falloff.", "bg-dot-matrix",
      [
        { key: "pattern", label: "Pattern", type: "select", options: ["dots", "grid"], default: "dots" },
        { key: "spacing", label: "Grid Spacing", type: "slider", min: 10, max: 32, step: 2, unit: "px", default: 16 },
        { key: "driftSpeed", label: "Drift Speed", type: "slider", min: 0.2, max: 2.5, step: 0.1, default: 1.0 }
      ],
      { aeLayerKind: "shape-grid", dimensions: [1920, 1080], tracks: { opacity: { from: 0, to: 100 } } },
      { loopDefault: true }
    ),
    tpl("bg-mesh-aura", "Mesh Gradient Aura", "backgrounds", "component", "Stripe", true, 2.8, E_SINE, "smooth-ease", 0,
      ["mesh", "gradient", "aura", "ambient", "glow"], "Slow-drifting layered spotlight blobs framing dark or glass SaaS UI cards.", "bg-mesh-aura",
      [
        { key: "blobCount", label: "Aura Orbs", type: "slider", min: 2, max: 4, step: 1, default: 3 },
        { key: "auraSpread", label: "Softness", type: "slider", min: 20, max: 80, step: 2, unit: "%", default: 52 },
        { key: "auraOpacity", label: "Intensity", type: "slider", min: 0.15, max: 0.85, step: 0.05, default: 0.45 }
      ],
      { aeLayerKind: "shape-aura", dimensions: [1920, 1080], tracks: { opacity: { from: 0, to: 100 } } },
      { loopDefault: true }
    ),
    tpl("bg-bento-reveal", "Bento Grid Reveal", "backgrounds", "component", "Apple", true, 1.05, E_OUT, "snappy-spring", 3,
      ["bento", "grid", "tiles", "stagger", "apple"], "Asymmetric multi-tile feature bento assembling with staggered spring physics.", "bg-bento-reveal",
      [
        { key: "stagger", label: "Tile Stagger", type: "slider", min: 0.03, max: 0.18, step: 0.01, unit: "s", default: 0.07 },
        { key: "tileGap", label: "Tile Gap", type: "slider", min: 4, max: 16, step: 1, unit: "px", default: 8 },
        { key: "borderRadius", label: "Corner Radius", type: "slider", min: 4, max: 24, step: 1, unit: "px", default: 12 }
      ],
      { aeLayerKind: "shape-bento", dimensions: [1200, 680], tracks: { scale: { from: [92, 92], to: [100, 100] }, positionY: { offsetFrom: 32, offsetTo: 0 }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("bg-horizon-grid", "3D Perspective Horizon Plane", "backgrounds", "component", "Linear", true, 2.4, E_SINE, "smooth-ease", 0,
      ["horizon", "3d", "grid", "floor", "depth"], "Infinite receding perspective grid receding cleanly into atmospheric fog.", "bg-horizon",
      [
        { key: "driftSpeed", label: "Flow Speed", type: "slider", min: 0.2, max: 2.5, step: 0.1, default: 1.0 },
        { key: "horizonY", label: "Horizon Height", type: "slider", min: 25, max: 60, step: 2, unit: "%", default: 42 }
      ],
      { aeLayerKind: "shape-grid", dimensions: [1920, 1080], threeD: true, tracks: { opacity: { from: 0, to: 100 } } },
      { loopDefault: true }
    ),
    tpl("bg-aurora-ribbon", "Aurora Wave Ribbon", "backgrounds", "component", "Stripe", false, 2.6, E_SINE, "smooth-ease", 0,
      ["aurora", "ribbon", "wave", "silk", "gradient"], "Flowing silk-like gradient bands undulating behind product headlines.", "bg-aurora",
      [
        { key: "waveAmp", label: "Wave Height", type: "slider", min: 10, max: 50, step: 2, unit: "px", default: 26 },
        { key: "auraOpacity", label: "Opacity", type: "slider", min: 0.2, max: 0.85, step: 0.05, default: 0.55 }
      ],
      { aeLayerKind: "shape-aura", dimensions: [1920, 1080], tracks: { opacity: { from: 0, to: 100 } } },
      { loopDefault: true }
    ),
    tpl("bg-radial-pulse", "Radial Sonar Pulse Rings", "backgrounds", "component", "Vercel", false, 2.0, E_OUT, "smooth-ease", 0,
      ["rings", "pulse", "sonar", "radar", "ambient"], "Concentric hairline circles expanding outward from a central hero element.", "bg-rings",
      [
        { key: "ringCount", label: "Ring Count", type: "slider", min: 3, max: 7, step: 1, default: 5 },
        { key: "driftSpeed", label: "Pulse Speed", type: "slider", min: 0.4, max: 2.0, step: 0.1, default: 1.0 }
      ],
      { aeLayerKind: "shape-grid", dimensions: [1080, 1080], tracks: { opacity: { from: 0, to: 100 } } },
      { loopDefault: true }
    ),
    tpl("bg-spotlight-beam", "Top-Down Spotlight Beam", "backgrounds", "component", "Linear", true, 1.8, E_APPLE, "apple-focus", 0,
      ["beam", "cone", "spotlight", "stage", "lighting"], "Architectural volumetric light cone illuminating the center stage.", "bg-beam",
      [
        { key: "beamWidth", label: "Beam Spread", type: "slider", min: 25, max: 80, step: 2, unit: "%", default: 48 },
        { key: "auraOpacity", label: "Intensity", type: "slider", min: 0.15, max: 0.75, step: 0.05, default: 0.4 }
      ],
      { aeLayerKind: "shape-aura", dimensions: [1920, 1080], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("bg-circuit-lines", "Geometric Data Traces", "backgrounds", "component", "Vercel", false, 2.0, E_OUT, "smooth-ease", 0,
      ["circuit", "traces", "lines", "data", "tech"], "Orthogonal technical pathways with travelling light pulses.", "bg-circuit",
      [
        { key: "traceCount", label: "Traces", type: "slider", min: 3, max: 8, step: 1, default: 5 },
        { key: "driftSpeed", label: "Pulse Speed", type: "slider", min: 0.4, max: 2.5, step: 0.1, default: 1.2 }
      ],
      { aeLayerKind: "shape-grid", dimensions: [1920, 1080], tracks: { opacity: { from: 0, to: 100 } } },
      { loopDefault: true }
    ),
    tpl("bg-glass-orbs", "Floating Soft Glass Spheres", "backgrounds", "component", "Apple", false, 2.6, E_SINE, "smooth-ease", 0,
      ["orbs", "spheres", "bokeh", "soft", "ambient"], "Subtle translucent spheres drifting slowly in parallax depth.", "bg-mesh-aura",
      [
        { key: "blobCount", label: "Orb Count", type: "slider", min: 2, max: 4, step: 1, default: 4 },
        { key: "auraSpread", label: "Orb Size", type: "slider", min: 24, max: 65, step: 2, unit: "%", default: 36 },
        { key: "auraOpacity", label: "Opacity", type: "slider", min: 0.15, max: 0.65, step: 0.05, default: 0.35 }
      ],
      { aeLayerKind: "shape-aura", dimensions: [1920, 1080], tracks: { opacity: { from: 0, to: 100 } } },
      { loopDefault: true }
    ),
    tpl("bg-grain-vignette", "Studio Vignette & Hairline Frame", "backgrounds", "component", "Linear", false, 0.8, E_APPLE, "apple-focus", 0,
      ["vignette", "frame", "film", "polish", "overlay"], "Darker corners and a fine frame with corner marks, laid over your shot.", "cam-spotlight-box",
      [
        { key: "dimOpacity", label: "Vignette Dim", type: "slider", min: 0.15, max: 0.65, step: 0.05, default: 0.35 },
        { key: "boxWidth", label: "Frame Width", type: "slider", min: 60, max: 90, step: 2, unit: "%", default: 82 },
        { key: "glowBoost", label: "Edge Glow", type: "slider", min: 0, max: 12, step: 1, unit: "px", default: 4 }
      ],
      { aeLayerKind: "background-rig", tracks: { opacity: { from: 0, to: 100 } } }
    ),

    /* ==================== 7. AI & AUTOMATION FLOWS (10) ==================== */
    tpl("ai-prompt-submit", "AI Prompt Bar Submit", "ai-workflows", "component", "OpenAI", true, 1.3, E_OUT, "snappy-spring", 2,
      ["ai", "prompt", "chat", "input", "submit"], "Glowing AI prompt bar typing a query and firing the send button.", "ai-prompt",
      [
        { key: "promptText", label: "Prompt Query", type: "text", default: "Generate Q3 forecast chart" },
        { key: "glowBoost", label: "Border Glow", type: "slider", min: 0, max: 24, step: 2, unit: "px", default: 12 }
      ],
      { aeLayerKind: "shape-window", dimensions: [780, 120], tracks: { scale: { from: [94, 94], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("ai-stream-response", "Streaming AI Response Card", "ai-workflows", "component", "OpenAI", true, 1.5, E_OUT, "smooth-ease", 0,
      ["ai", "streaming", "tokens", "answer", "card"], "Structured AI output lines streaming in smoothly with subtle shimmer skeleton.", "ai-stream",
      [
        { key: "headline", label: "Response Header", type: "text", default: "Revenue grew +38% QoQ" },
        { key: "lines", label: "Output Lines", type: "slider", min: 2, max: 5, step: 1, default: 4 }
      ],
      { aeLayerKind: "shape-window", dimensions: [680, 320], tracks: { positionY: { offsetFrom: 20, offsetTo: 0 }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("ai-node-workflow", "Automation Node Graph", "ai-workflows", "component", "Linear", true, 1.35, E_OUT, "snappy-spring", 2,
      ["workflow", "nodes", "automation", "zapier", "graph"], "Connected workflow nodes lighting up sequentially as a data packet travels.", "ai-nodes",
      [
        { key: "headline", label: "Trigger Node", type: "text", default: "Webhook" },
        { key: "subtext", label: "Action Node", type: "text", default: "Sync CRM" }
      ],
      { aeLayerKind: "shape-chart", dimensions: [880, 360], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("ai-reasoning-steps", "Agent Reasoning Timeline", "ai-workflows", "component", "OpenAI", true, 1.4, E_OUT, "smooth-ease", 0,
      ["agent", "steps", "reasoning", "thinking", "progress"], "Step-by-step agent checklist resolving from active spinner to emerald ticks.", "micro-checkbox",
      [
        { key: "headline", label: "Agent Status", type: "text", default: "Analyzing 12 sources…" },
        { key: "stagger", label: "Step Stagger", type: "slider", min: 0.05, max: 0.25, step: 0.01, unit: "s", default: 0.12 }
      ],
      { aeLayerKind: "shape-window", dimensions: [520, 300], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("ai-voice-wave", "Voice Assistant Waveform", "ai-workflows", "component", "Apple", true, 1.6, E_SINE, "smooth-ease", 0,
      ["voice", "audio", "waveform", "assistant", "bars"], "Responsive multi-bar voice equalizer pulsing smoothly to speech cadence.", "ai-wave",
      [
        { key: "barCount", label: "Wave Bars", type: "slider", min: 9, max: 25, step: 2, default: 17 },
        { key: "waveAmp", label: "Amplitude", type: "slider", min: 20, max: 90, step: 5, unit: "%", default: 68 }
      ],
      { aeLayerKind: "shape-chart", dimensions: [540, 180], tracks: { opacity: { from: 0, to: 100 } } },
      { loopDefault: true }
    ),
    tpl("ai-magic-rewrite", "Inline AI Rewrite Sweep", "ai-workflows", "component", "Notion", false, 1.2, E_OUT, "smooth-ease", 0,
      ["rewrite", "polish", "text", "beam", "notion"], "Luminous sweep scanning across draft copy and transforming it cleanly.", "type-gradient-shimmer",
      [
        { key: "headline", label: "Polished Copy", type: "text", default: "Refined automatically" },
        { key: "shimmerWidth", label: "Scan Beam", type: "slider", min: 15, max: 50, step: 2, unit: "%", default: 28 }
      ],
      { aeLayerKind: "text", tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("ai-doc-scan", "Document PDF Scan Extract", "ai-workflows", "component", "Stripe", true, 1.3, E_APPLE, "smooth-ease", 0,
      ["document", "ocr", "scan", "invoice", "extract"], "Laser scan bar gliding down an invoice card and extracting structured fields.", "ai-scan",
      [
        { key: "headline", label: "Doc Type", type: "text", default: "Invoice #4092" },
        { key: "subtext", label: "Extracted", type: "text", default: "$14,800.00" }
      ],
      { aeLayerKind: "shape-window", dimensions: [460, 560], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("ai-smart-tags", "Auto-Classify Tag Cascade", "ai-workflows", "component", "Linear", false, 0.9, E_BOUNCE, "bouncy", 3,
      ["tags", "classify", "triage", "labels", "stagger"], "Incoming ticket card automatically receiving prioritized triage labels.", "ai-stream",
      [
        { key: "headline", label: "Item Title", type: "text", default: "Priority · Billing · Enterprise" },
        { key: "lines", label: "Fields", type: "slider", min: 2, max: 4, step: 1, default: 3 }
      ],
      { aeLayerKind: "shape-window", dimensions: [520, 220], tracks: { scale: { from: [94, 94], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("ai-agent-handoff", "Multi-Agent Pipeline Handoff", "ai-workflows", "component", "OpenAI", false, 1.4, E_OUT, "snappy-spring", 2,
      ["agents", "handoff", "orchestration", "pipeline"], "Three specialized agent tiles passing context across glowing connectors.", "ai-nodes",
      [
        { key: "headline", label: "Agent A", type: "text", default: "Research" },
        { key: "subtext", label: "Agent B", type: "text", default: "Synthesize" }
      ],
      { aeLayerKind: "shape-chart", dimensions: [920, 340], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("ai-token-meter", "Tokens / Sec Speed Counter", "ai-workflows", "component", "Vercel", false, 1.0, E_OUT, "smooth-ease", 1,
      ["tokens", "speed", "benchmark", "llm", "kpi"], "Live tabular benchmark card showcasing inference throughput speed.", "data-kpi-counter",
      [
        { key: "metricLabel", label: "Benchmark", type: "text", default: "Inference Throughput" },
        { key: "kpiPrefix", label: "Prefix", type: "text", default: "" },
        { key: "kpiValue", label: "Tokens/s", type: "slider", min: 40, max: 999, step: 10, default: 420 },
        { key: "kpiSuffix", label: "Unit", type: "text", default: " tok/s" },
        { key: "kpiTrend", label: "Delta", type: "text", default: "3.4x faster" }
      ],
      { aeLayerKind: "shape-kpi", dimensions: [440, 210], tracks: { scale: { from: [93, 93], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),

    /* ==================== 8. PRICING, LAUNCH & CTAS (10) ==================== */
    tpl("cta-pricing-tiers", "3-Tier Pricing Table Pop", "pricing-cta", "component", "Stripe", true, 1.0, E_OUT, "snappy-spring", 3,
      ["pricing", "plans", "saas", "tiers", "popular"], "Starter, Pro (highlighted), and Enterprise cards rising with staggered focus.", "cta-pricing",
      [
        { key: "proPrice", label: "Pro Price", type: "text", default: "$49" },
        { key: "stagger", label: "Tier Stagger", type: "slider", min: 0.04, max: 0.18, step: 0.01, unit: "s", default: 0.08 }
      ],
      { aeLayerKind: "shape-bento", dimensions: [1180, 620], tracks: { positionY: { offsetFrom: 44, offsetTo: 0 }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("cta-billing-toggle", "Monthly / Annual Savings Flip", "pricing-cta", "component", "Stripe", true, 0.75, E_BOUNCE, "bouncy", 3,
      ["billing", "annual", "discount", "toggle", "pricing"], "Billing cadence switch flipping to Annual while the price smoothly recalculates.", "micro-toggle-flip",
      [
        { key: "labelText", label: "Savings Label", type: "text", default: "Annual · Save 20%" },
        { key: "initialState", label: "Direction", type: "select", options: ["off-to-on", "on-to-off"], default: "off-to-on" },
        { key: "switchScale", label: "Scale", type: "slider", min: 0.8, max: 1.5, step: 0.05, default: 1.0 }
      ],
      { aeLayerKind: "shape-toggle", dimensions: [440, 96], tracks: { scale: { from: [94, 94], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("cta-launch-card", "Launch Day Announcement Card", "pricing-cta", "component", "Linear", true, 0.85, E_OUT, "snappy-spring", 3,
      ["launch", "announcement", "product", "hero", "release"], "High-contrast product launch hero card with subtle radial accent glow.", "cta-hero",
      [
        { key: "headline", label: "Launch Title", type: "text", default: "Introducing V2.0" },
        { key: "buttonLabel", label: "CTA", type: "text", default: "Start Free Trial" }
      ],
      { aeLayerKind: "shape-window", dimensions: [880, 440], tracks: { scale: { from: [90, 90], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("cta-waitlist-input", "Waitlist Email Capture", "pricing-cta", "component", "Vercel", false, 1.1, E_OUT, "snappy-spring", 2,
      ["waitlist", "email", "signup", "input", "launch"], "Minimal email field filling automatically and submitting into confirmation state.", "ai-prompt",
      [
        { key: "promptText", label: "Email Sample", type: "text", default: "founder@acme.io" },
        { key: "glowBoost", label: "Focus Glow", type: "slider", min: 0, max: 20, step: 2, unit: "px", default: 10 }
      ],
      { aeLayerKind: "shape-window", dimensions: [680, 110], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("cta-logo-marquee", "Enterprise Trust Logo Strip", "pricing-cta", "component", "Stripe", true, 2.2, E_SINE, "smooth-ease", 0,
      ["logos", "marquee", "trust", "customers", "social-proof"], "Seamless horizontal marquee of monochrome enterprise customer marks.", "cta-marquee",
      [
        { key: "headline", label: "Section Label", type: "text", default: "Trusted by high-velocity teams" },
        { key: "driftSpeed", label: "Scroll Speed", type: "slider", min: 0.4, max: 2.5, step: 0.1, default: 1.0 }
      ],
      { aeLayerKind: "shape-window", dimensions: [1400, 180], tracks: { opacity: { from: 0, to: 100 } } },
      { loopDefault: true }
    ),
    tpl("cta-testimonial-card", "Customer Testimonial Slide", "pricing-cta", "component", "Linear", false, 0.9, E_OUT, "smooth-ease", 1,
      ["testimonial", "review", "customer", "quote", "card"], "Executive quote card gliding in with clean avatar and role attribution.", "cta-testimonial",
      [
        { key: "headline", label: "Quote", type: "text", default: "“Best motion workflow we've shipped.”" },
        { key: "subtext", label: "Author", type: "text", default: "Maya Lin · VP Design" }
      ],
      { aeLayerKind: "shape-window", dimensions: [680, 260], tracks: { positionX: { offsetFrom: 48, offsetTo: 0 }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("cta-feature-matrix", "Feature Comparison Checkmarks", "pricing-cta", "component", "Notion", false, 1.1, E_OUT, "snappy-spring", 2,
      ["comparison", "matrix", "features", "table"], "Clean comparison grid highlighting advantages with staggered emerald checks.", "micro-checkbox",
      [
        { key: "headline", label: "Column Title", type: "text", default: "Pro vs Legacy" },
        { key: "stagger", label: "Row Stagger", type: "slider", min: 0.04, max: 0.18, step: 0.01, unit: "s", default: 0.08 }
      ],
      { aeLayerKind: "shape-window", dimensions: [760, 420], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("cta-trial-banner", "Free Trial Hero Banner", "pricing-cta", "component", "Framer", true, 0.85, E_OUT, "snappy-spring", 3,
      ["banner", "cta", "trial", "conversion", "outro"], "Full-width outro card with bold value proposition and shimmering CTA button.", "cta-hero",
      [
        { key: "headline", label: "Headline", type: "text", default: "Try free for 14 days" },
        { key: "buttonLabel", label: "Button", type: "text", default: "Get Started" }
      ],
      { aeLayerKind: "shape-window", dimensions: [1100, 380], tracks: { scale: { from: [92, 92], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("cta-qr-download", "QR Code Mobile Download", "pricing-cta", "component", "Apple", false, 0.85, E_OUT, "snappy-spring", 2,
      ["qr", "mobile", "download", "scan", "outro"], "Precision QR frame popping up alongside App Store / Play download cue.", "cta-qr",
      [
        { key: "headline", label: "Caption", type: "text", default: "Scan to try mobile" },
        { key: "subtext", label: "Sublabel", type: "text", default: "iOS & Android" }
      ],
      { aeLayerKind: "shape-window", dimensions: [420, 460], tracks: { scale: { from: [86, 86], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("cta-end-lockup", "End-Card Brand Lockup", "pricing-cta", "component", "Apple", true, 1.0, E_APPLE, "apple-focus", 0,
      ["outro", "logo", "lockup", "end-card", "brand"], "Minimal logo mark + brand wordmark + URL resolving cleanly for video outros.", "cta-lockup",
      [
        { key: "headline", label: "Brand Name", type: "text", default: "MotionForge" },
        { key: "urlText", label: "Website URL", type: "text", default: "motionforge.app" }
      ],
      { aeLayerKind: "text", tracks: { scale: { from: [94, 94], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),

    /* ==================== 9. CODE, API & DEVOPS (9) ==================== */
    tpl("code-syntax-type", "Syntax Code Editor Typing", "code-devops", "component", "Vercel", true, 1.5, E_OUT, "smooth-ease", 0,
      ["code", "editor", "syntax", "sdk", "developer"], "Minimal IDE window typing syntax-highlighted TypeScript SDK code line-by-line.", "code-editor",
      [
        { key: "urlText", label: "Filename", type: "text", default: "deploy.ts" },
        { key: "promptText", label: "Code Line", type: "text", default: "await sdk.publish({ edge: true })" }
      ],
      { aeLayerKind: "shape-window", dimensions: [880, 440], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("code-git-diff", "Git Diff Green / Red Reveal", "code-devops", "component", "Linear", true, 1.0, E_OUT, "snappy-spring", 1,
      ["git", "diff", "pr", "code", "review"], "Pull request diff lines highlighting removed red and added green changes.", "code-diff",
      [
        { key: "urlText", label: "File Path", type: "text", default: "src/engine.ts" },
        { key: "subtext", label: "Diff Stats", type: "text", default: "+42 -8" }
      ],
      { aeLayerKind: "shape-window", dimensions: [820, 400], tracks: { positionY: { offsetFrom: 24, offsetTo: 0 }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("code-cicd-pipeline", "CI/CD Pipeline All-Green", "code-devops", "component", "Vercel", true, 1.3, E_OUT, "snappy-spring", 2,
      ["cicd", "deploy", "pipeline", "build", "devops"], "Build → Test → Edge Deploy stages completing sequentially in green.", "ai-nodes",
      [
        { key: "headline", label: "Stage 1", type: "text", default: "Build" },
        { key: "subtext", label: "Stage 2", type: "text", default: "Production" }
      ],
      { aeLayerKind: "shape-chart", dimensions: [860, 260], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("code-api-json", "API JSON Response Inspector", "code-devops", "component", "Stripe", true, 1.1, E_OUT, "smooth-ease", 0,
      ["api", "json", "rest", "response", "200"], "200 OK REST endpoint card revealing structured JSON payload keys.", "code-editor",
      [
        { key: "urlText", label: "Endpoint", type: "text", default: "POST /v1/charges · 200 OK" },
        { key: "promptText", label: "Payload", type: "text", default: "{ status: \"succeeded\", ms: 18 }" }
      ],
      { aeLayerKind: "shape-window", dimensions: [760, 380], tracks: { scale: { from: [95, 95], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("code-npm-install", "CLI Install Progress Bar", "code-devops", "component", "Vercel", false, 1.3, E_OUT, "smooth-ease", 0,
      ["npm", "cli", "install", "terminal", "progress"], "Dark terminal executing an install command with smooth progress completion.", "code-terminal",
      [
        { key: "promptText", label: "CLI Command", type: "text", default: "npm i @acme/sdk" },
        { key: "subtext", label: "Done Message", type: "text", default: "Installed in 0.8s" }
      ],
      { aeLayerKind: "shape-window", dimensions: [760, 280], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("code-edge-map", "Global Edge Latency Nodes", "code-devops", "component", "Vercel", true, 1.6, E_SINE, "smooth-ease", 0,
      ["edge", "cdn", "global", "network", "nodes"], "Distributed edge regions pinging across a minimal dotted globe matrix.", "code-edge",
      [
        { key: "headline", label: "Regions Label", type: "text", default: "35 Edge Regions · 12ms" },
        { key: "driftSpeed", label: "Pulse Speed", type: "slider", min: 0.5, max: 2.0, step: 0.1, default: 1.0 }
      ],
      { aeLayerKind: "shape-grid", dimensions: [1100, 560], tracks: { opacity: { from: 0, to: 100 } } },
      { loopDefault: true }
    ),
    tpl("code-webhook-stream", "Webhook Event Payload Stream", "code-devops", "component", "Stripe", false, 1.2, E_OUT, "snappy-spring", 2,
      ["webhook", "events", "api", "stripe", "stream"], "Live webhook deliveries firing into a developer dashboard with status codes.", "data-toast-stack",
      [
        { key: "toastTitle", label: "Event Name", type: "text", default: "invoice.paid · 200" },
        { key: "stackCount", label: "Events", type: "slider", min: 2, max: 4, step: 1, default: 3 }
      ],
      { aeLayerKind: "shape-toast", dimensions: [460, 260], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("code-container-scale", "Auto-Scaling Cluster Pods", "code-devops", "component", "Vercel", false, 1.0, E_OUT, "snappy-spring", 3,
      ["scale", "pods", "containers", "cloud", "grid"], "Compute nodes spinning up cleanly in a responsive bento cluster.", "bg-bento-reveal",
      [
        { key: "stagger", label: "Node Stagger", type: "slider", min: 0.03, max: 0.15, step: 0.01, unit: "s", default: 0.06 },
        { key: "tileGap", label: "Gap", type: "slider", min: 4, max: 14, step: 1, unit: "px", default: 8 }
      ],
      { aeLayerKind: "shape-bento", dimensions: [760, 420], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("code-sdk-snippet", "One-Line SDK Copy Bar", "code-devops", "component", "Stripe", false, 0.9, E_OUT, "snappy-spring", 2,
      ["sdk", "snippet", "copy", "install", "bar"], "Compact developer install bar with one-click copy flash feedback.", "type-typewriter",
      [
        { key: "promptText", label: "Snippet", type: "text", default: "curl -fsSL https://get.acme.dev | sh" },
        { key: "showInputBox", label: "Show Bar", type: "toggle", default: true }
      ],
      { aeLayerKind: "shape-window", dimensions: [760, 92], tracks: { opacity: { from: 0, to: 100 } } }
    ),

    /* ==================== 10. COLLABORATION & MULTIPLAYER (9) ==================== */
    tpl("collab-multi-cursors", "Live Multiplayer Cursors", "social-collab", "component", "Figma", true, 1.6, E_SINE, "smooth-ease", 0,
      ["multiplayer", "cursors", "figma", "collab", "live"], "Named teammate cursors gliding smoothly together across a shared canvas.", "collab-cursors",
      [
        { key: "nameA", label: "User 1", type: "text", default: "Sarah" },
        { key: "nameB", label: "User 2", type: "text", default: "Devon" },
        { key: "nameC", label: "User 3", type: "text", default: "Kenji" }
      ],
      { aeLayerKind: "shape-cursor", dimensions: [960, 540], tracks: { opacity: { from: 0, to: 100 } } },
      { loopDefault: true }
    ),
    tpl("collab-comment-pin", "Comment Thread Pin Drop", "social-collab", "component", "Figma", true, 0.85, E_BOUNCE, "bouncy", 4,
      ["comment", "pin", "thread", "feedback", "review"], "Annotation pin popping onto a UI element and expanding into a live reply.", "collab-comment",
      [
        { key: "headline", label: "Author", type: "text", default: "Elena" },
        { key: "subtext", label: "Comment", type: "text", default: "Love the new spring curve!" }
      ],
      { aeLayerKind: "shape-window", dimensions: [420, 180], tracks: { scale: { from: [80, 80], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("collab-avatar-stack", "Team Avatar Presence Stack", "social-collab", "component", "Linear", false, 0.75, E_BOUNCE, "bouncy", 3,
      ["avatars", "presence", "team", "members", "stack"], "Overlapping teammate portraits popping into the header toolbar.", "collab-avatars",
      [
        { key: "memberCount", label: "Extra Count", type: "text", default: "+12" },
        { key: "stagger", label: "Pop Stagger", type: "slider", min: 0.03, max: 0.14, step: 0.01, unit: "s", default: 0.06 }
      ],
      { aeLayerKind: "shape-window", dimensions: [320, 96], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("collab-slack-alert", "Team Chat Release Alert", "social-collab", "component", "Linear", true, 0.9, E_OUT, "snappy-spring", 3,
      ["slack", "integration", "alert", "channel", "bot"], "Formatted Slack channel notification card sliding cleanly into view.", "data-toast-stack",
      [
        { key: "toastTitle", label: "Channel", type: "text", default: "#releases · Shipped v2.4" },
        { key: "stackCount", label: "Messages", type: "slider", min: 2, max: 3, step: 1, default: 2 }
      ],
      { aeLayerKind: "shape-toast", dimensions: [500, 220], tracks: { positionX: { offsetFrom: 60, offsetTo: 0 }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("collab-kanban-move", "Kanban Ticket Done Move", "social-collab", "component", "Linear", true, 1.2, E_OUT, "snappy-spring", 2,
      ["kanban", "board", "ticket", "sprint", "linear"], "Issue card gliding smoothly from In Progress column into Done.", "collab-kanban",
      [
        { key: "headline", label: "Ticket Title", type: "text", default: "MF-104 · Export AE" },
        { key: "subtext", label: "Target Col", type: "text", default: "Done" }
      ],
      { aeLayerKind: "shape-window", dimensions: [880, 440], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("collab-calendar-book", "Calendar Slot Booking", "social-collab", "component", "Cal.com", true, 1.0, E_OUT, "snappy-spring", 3,
      ["calendar", "booking", "schedule", "meeting", "slot"], "Time-slot block snapping onto a weekly schedule grid with confirmed check.", "collab-calendar",
      [
        { key: "headline", label: "Meeting Title", type: "text", default: "Product Demo · 10:30" },
        { key: "subtext", label: "Duration", type: "text", default: "30m" }
      ],
      { aeLayerKind: "shape-window", dimensions: [680, 420], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("collab-team-invite", "Team Role Invite Pop", "social-collab", "component", "Notion", false, 0.85, E_OUT, "snappy-spring", 2,
      ["invite", "roles", "permissions", "share", "modal"], "Share popover adding a new collaborator and assigning Editor permissions.", "ui-modal",
      [
        { key: "headline", label: "Dialog Title", type: "text", default: "Invite to MotionForge" },
        { key: "buttonLabel", label: "Action", type: "text", default: "Send Invite" }
      ],
      { aeLayerKind: "shape-window", dimensions: [560, 340], tracks: { scale: { from: [92, 92], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("collab-live-coedit", "Live Document Co-Edit", "social-collab", "component", "Notion", false, 1.4, E_OUT, "smooth-ease", 0,
      ["document", "coedit", "cursor", "selection", "notion"], "Shared doc highlighting a sentence with a collaborator caret typing live.", "collab-cursors",
      [
        { key: "nameA", label: "Editor 1", type: "text", default: "Nora" },
        { key: "nameB", label: "Editor 2", type: "text", default: "Liam" },
        { key: "nameC", label: "Editor 3", type: "text", default: "Priya" }
      ],
      { aeLayerKind: "shape-window", dimensions: [760, 440], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("collab-approval-stamp", "PR / Design Approval Badge", "social-collab", "component", "Linear", false, 0.7, E_BOUNCE, "bouncy", 4,
      ["approved", "review", "signoff", "check", "ship"], "Crisp Approved status card snapping cleanly onto a completed milestone.", "data-progress-ring",
      [
        { key: "variant", label: "Style", type: "select", options: ["ring", "linear"], default: "ring" },
        { key: "targetPct", label: "Progress %", type: "slider", min: 50, max: 100, step: 1, unit: "%", default: 100 },
        { key: "statusLabel", label: "Label", type: "text", default: "Approved to ship" }
      ],
      { aeLayerKind: "shape-progress", dimensions: [320, 220], tracks: { scale: { from: [86, 86], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("ai-prompt-bar-v1", "AI Prompt Input & Generate", "ai-workflows", "component", "OpenAI", true, 1.35, E_OUT, "snappy-spring", 3,
      ["ai", "prompt", "typing", "saas", "glow"], "Auto-resizing AI prompt bar with typing cursor, sparkle CTA button, and glow rig.", "ai-prompt",
      [
        { key: "promptText", label: "Prompt Text", type: "text", default: "Build Q4 revenue dashboard" },
        { key: "buttonLabel", label: "Button Label", type: "text", default: "Generate" },
        { key: "typingSpeed", label: "Typing Speed", type: "slider", min: 0.5, max: 2.5, step: 0.1, unit: "x", default: 1.0 }
      ],
      { aeLayerKind: "shape-window", dimensions: [760, 116], threeD: true, tracks: { scale: { from: [93, 93, 100], to: [100, 100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("ui-tooltip-callout", "Auto-Resize Tooltip Callout", "ui-mockups", "component", "Linear", true, 0.65, E_BOUNCE, "bouncy", 3,
      ["tooltip", "callout", "auto-resize", "sourceRect", "label"], "Expression-driven sourceRectAtTime() tooltip pill that adapts dynamically to any text length.", "collab-comment",
      [
        { key: "headline", label: "Tooltip Text", type: "text", default: "Auto-resizes to any copy" },
        { key: "borderRadius", label: "Corner Radius", type: "slider", min: 4, max: 24, step: 1, unit: "px", default: 10 }
      ],
      { aeLayerKind: "shape-toast", dimensions: [360, 74], tracks: { scale: { from: [82, 82], to: [100, 100] }, positionY: { offsetFrom: 16, offsetTo: 0 }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("data-csv-bar-race", "CSV Data-Bound Bar Chart", "data-charts", "component", "Stripe", true, 1.2, E_OUT, "snappy-spring", 2,
      ["csv", "json", "chart", "data-driven", "bars"], "Paste CSV or JSON rows to animate live product metrics with responsive margins.", "data-chart-draw",
      [
        { key: "chartTitle", label: "Chart Title", type: "text", default: "Quarterly ARR ($K)" },
        { key: "barCount", label: "Bars", type: "slider", min: 4, max: 10, step: 1, default: 6 },
        { key: "showLine", label: "Trend Overlay", type: "toggle", default: true }
      ],
      { aeLayerKind: "shape-chart", dimensions: [640, 340], tracks: { scale: { from: [94, 94], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("cam-dof-3d-rig", "3D Camera & Cursor Target Rig", "camera-focus", "modifier", "Apple", true, 1.1, E_APPLE, "apple-focus", 0,
      ["3d", "camera", "dof", "cursor-target", "float"], "3D perspective pitch/yaw rig with Depth of Field, idle float loop and Cursor Tracking Null.", "ui-isometric-float",
      [
        { key: "tiltX", label: "Pitch (X)", type: "slider", min: -30, max: 30, step: 1, unit: "deg", default: 16 },
        { key: "tiltY", label: "Yaw (Y)", type: "slider", min: -30, max: 30, step: 1, unit: "deg", default: -14 },
        { key: "floatAmp", label: "Float Amp", type: "slider", min: 0, max: 24, step: 1, unit: "px", default: 10 }
      ],
      { aeLayerKind: "modifier", threeD: true, tracks: { rotateX: { from: "ctrl.tiltX", to: 4 }, rotateY: { from: "ctrl.tiltY", to: -4 }, scale: { from: [90, 90, 100], to: [100, 100, 100] } } }
    ),
    tpl("micro-badge-pill", "Auto-Resize Feature Badge", "cursor-micro", "component", "Vercel", true, 0.6, E_BOUNCE, "bouncy", 4,
      ["badge", "pill", "auto-resize", "announcement", "tag"], "Compact announcement badge with automatic sourceRectAtTime() padding and shimmer sweep.", "micro-button-press",
      [
        { key: "buttonLabel", label: "Badge Copy", type: "text", default: "New · v3.0 Engine" },
        { key: "sheenSweep", label: "Sheen Sweep", type: "toggle", default: true },
        { key: "showSpinner", label: "Pulse State", type: "toggle", default: false }
      ],
      { aeLayerKind: "shape-button", dimensions: [280, 62], tracks: { scale: { from: [78, 78], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("cta-brutalist-card", "High-Contrast Brutalist Launch", "pricing-cta", "component", "Framer", true, 0.75, E_OUT, "snappy-spring", 3,
      ["brutalist", "launch", "contrast", "cta", "bold"], "Hard-edged high-contrast Swiss/brutalist launch announcement card with offset shadow.", "cta-hero",
      [
        { key: "headline", label: "Launch Headline", type: "text", default: "BUILT FOR SPEED" },
        { key: "buttonLabel", label: "CTA Label", type: "text", default: "START FREE" }
      ],
      { aeLayerKind: "shape-window", dimensions: [820, 440], tracks: { scale: { from: [90, 90], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),

    /* ==================== 11. ADVANCED TRANSPARENT & GLASS BACKGROUNDS (+4) ==================== */
    tpl("bg-glass-prism", "Transparent Glass Prism Ribs", "backgrounds", "component", "Apple", true, 2.6, E_SINE, "smooth-ease", 0,
      ["transparent", "glass", "prism", "refraction", "alpha", "background"], "Translucent frosted optical ribs refracting subtle brand light over an alpha canvas.", "bg-glass-prism",
      [
        { key: "ribCount", label: "Prism Ribs", type: "slider", min: 5, max: 18, step: 1, default: 11 },
        { key: "driftSpeed", label: "Light Drift", type: "slider", min: 0.3, max: 2.5, step: 0.1, default: 1.0 },
        { key: "auraOpacity", label: "Glass Opacity", type: "slider", min: 0.15, max: 0.9, step: 0.05, default: 0.55 }
      ],
      { aeLayerKind: "shape-aura", dimensions: [1920, 1080], tracks: { opacity: { from: 0, to: 100 } } },
      { loopDefault: true }
    ),
    tpl("bg-particle-bokeh", "Floating Alpha Light Particles", "backgrounds", "component", "Linear", true, 3.0, E_SINE, "smooth-ease", 0,
      ["particles", "bokeh", "transparent", "alpha", "ambient", "depth"], "Multi-depth translucent luminous dust motes drifting smoothly for transparent overlays.", "bg-particle-bokeh",
      [
        { key: "particleCount", label: "Particles", type: "slider", min: 10, max: 40, step: 2, default: 22 },
        { key: "driftSpeed", label: "Float Speed", type: "slider", min: 0.2, max: 2.5, step: 0.1, default: 1.0 },
        { key: "auraOpacity", label: "Brightness", type: "slider", min: 0.2, max: 0.95, step: 0.05, default: 0.65 }
      ],
      { aeLayerKind: "shape-aura", dimensions: [1920, 1080], tracks: { opacity: { from: 0, to: 100 } } },
      { loopDefault: true }
    ),
    tpl("bg-wave-contour", "Topographic Vector Contours", "backgrounds", "component", "Vercel", true, 2.8, E_SINE, "smooth-ease", 0,
      ["contour", "topographic", "lines", "vector", "transparent", "background"], "Precision flowing isoline wave field rendered with hairline alpha strokes.", "bg-wave-contour",
      [
        { key: "lineCount", label: "Contour Lines", type: "slider", min: 5, max: 16, step: 1, default: 10 },
        { key: "waveAmp", label: "Wave Depth", type: "slider", min: 8, max: 44, step: 2, unit: "px", default: 22 },
        { key: "driftSpeed", label: "Flow Speed", type: "slider", min: 0.3, max: 2.2, step: 0.1, default: 1.0 }
      ],
      { aeLayerKind: "shape-grid", dimensions: [1920, 1080], tracks: { opacity: { from: 0, to: 100 } } },
      { loopDefault: true }
    ),
    tpl("bg-studio-checker", "Translucent Glass Stage Frame", "backgrounds", "component", "Raycast", false, 1.2, E_OUT, "smooth-ease", 0,
      ["transparent", "glass", "stage", "backdrop", "alpha", "frame"], "Alpha-ready frosted glass stage container with specular rim light for screen overlays.", "bg-studio-checker",
      [
        { key: "auraOpacity", label: "Glass Tint", type: "slider", min: 0.12, max: 0.85, step: 0.05, default: 0.42 },
        { key: "borderRadius", label: "Corner Radius", type: "slider", min: 0, max: 32, step: 1, unit: "px", default: 18 }
      ],
      { aeLayerKind: "shape-window", dimensions: [1480, 840], tracks: { scale: { from: [96, 96], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),

    /* ==================== 12. TRANSITIONS & WIPES (10) ==================== */
    tpl("tr-glass-wipe", "Frosted Glass Curtain Wipe", "transitions", "transition", "Apple", true, 0.75, E_OUT, "smooth-ease", 0,
      ["transition", "glass", "wipe", "transparent", "frosted", "alpha"], "Translucent frosted glass sheet sweeping cleanly across the frame with a specular edge glint.", "tr-glass-wipe",
      [
        { key: "direction", label: "Direction", type: "select", options: ["left-to-right", "right-to-left", "bottom-up"], default: "left-to-right" },
        { key: "edgeGlow", label: "Edge Glint", type: "slider", min: 0, max: 28, step: 2, unit: "px", default: 14 },
        { key: "frostOpacity", label: "Glass Frost", type: "slider", min: 0.25, max: 0.95, step: 0.05, default: 0.62 }
      ],
      { aeLayerKind: "shape-split", dimensions: [1920, 1080], tracks: { positionX: { offsetFrom: -960, offsetTo: 960 }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("tr-iris-spotlight", "Circular Iris Reveal", "transitions", "transition", "Linear", true, 0.8, E_APPLE, "apple-focus", 0,
      ["transition", "iris", "circle", "matte", "reveal", "alpha"], "Expanding radial alpha matte unveiling the incoming scene from a focal point.", "tr-iris-spotlight",
      [
        { key: "originX", label: "Origin X", type: "slider", min: 15, max: 85, step: 5, unit: "%", default: 50 },
        { key: "originY", label: "Origin Y", type: "slider", min: 15, max: 85, step: 5, unit: "%", default: 50 },
        { key: "ringGlow", label: "Rim Highlight", type: "toggle", default: true }
      ],
      { aeLayerKind: "shape-spotlight", dimensions: [1920, 1080], tracks: { scale: { from: [8, 8], to: [135, 135] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("tr-blinds-slat", "Venetian Glass Slats Sweep", "transitions", "transition", "Vercel", true, 0.85, E_OUT, "snappy-spring", 1,
      ["transition", "slats", "blinds", "stagger", "wipe", "transparent"], "Staggered translucent architectural louvers rotating smoothly to reveal the next cut.", "tr-blinds-slat",
      [
        { key: "slatCount", label: "Slats", type: "slider", min: 4, max: 14, step: 1, default: 8 },
        { key: "stagger", label: "Slat Stagger", type: "slider", min: 0.02, max: 0.12, step: 0.01, unit: "s", default: 0.04 }
      ],
      { aeLayerKind: "shape-split", dimensions: [1920, 1080], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("tr-liquid-morph", "Liquid Elastic Curtain", "transitions", "transition", "Stripe", true, 0.9, E_BOUNCE, "bouncy", 3,
      ["transition", "liquid", "curve", "elastic", "wave", "wipe"], "Organic curved wave curtain stretching elastically across the composition.", "tr-liquid-morph",
      [
        { key: "curveDepth", label: "Wave Bulge", type: "slider", min: 10, max: 65, step: 5, unit: "%", default: 35 },
        { key: "direction", label: "Direction", type: "select", options: ["left-to-right", "right-to-left"], default: "left-to-right" }
      ],
      { aeLayerKind: "shape-split", dimensions: [1920, 1080], tracks: { positionX: { offsetFrom: -700, offsetTo: 0 }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("tr-zoom-portal", "Warp Zoom Through Portal", "transitions", "transition", "Framer", true, 0.65, E_WHIP, "crisp-exit", 0,
      ["transition", "zoom", "warp", "portal", "speed", "cut"], "High-velocity exponential zoom push-through with radial optical streak lines.", "tr-zoom-portal",
      [
        { key: "zoomDepth", label: "Warp Depth", type: "slider", min: 140, max: 320, step: 10, unit: "%", default: 220 },
        { key: "streakLines", label: "Speed Streaks", type: "toggle", default: true }
      ],
      { aeLayerKind: "modifier", threeD: true, tracks: { scale: { from: [100, 100, 100], to: [240, 240, 100] }, opacity: { from: 100, to: 0 } } }
    ),
    tpl("tr-glitch-slice", "Digital RGB Slice Cut", "transitions", "transition", "Vercel", true, 0.45, E_WHIP, "crisp-exit", 0,
      ["transition", "glitch", "slice", "rgb", "devops", "fast"], "Crisp horizontal scanline displacement with subtle RGB chromatic split for snappy cuts.", "tr-glitch-slice",
      [
        { key: "slices", label: "Slice Bands", type: "slider", min: 4, max: 14, step: 1, default: 7 },
        { key: "rgbSplit", label: "RGB Split", type: "slider", min: 2, max: 20, step: 1, unit: "px", default: 8 }
      ],
      { aeLayerKind: "modifier", tracks: { positionX: { offsetFrom: 48, offsetTo: 0 }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("tr-shutter-split", "Dual Cinema Shutter Split", "transitions", "transition", "Apple", false, 0.7, E_OUT, "smooth-ease", 0,
      ["transition", "shutter", "split", "cinema", "blades", "alpha"], "Symmetrical top and bottom frosted glass shutters parting smoothly from center.", "tr-shutter-split",
      [
        { key: "angle", label: "Blade Angle", type: "slider", min: -20, max: 20, step: 1, unit: "deg", default: 0 },
        { key: "edgeGlow", label: "Seam Glow", type: "toggle", default: true }
      ],
      { aeLayerKind: "shape-split", dimensions: [1920, 1080], tracks: { positionY: { offsetFrom: 0, offsetTo: -540 }, opacity: { from: 100, to: 0 } } }
    ),
    tpl("tr-card-flip-3d", "3D Glass Card Flip Transition", "transitions", "transition", "Stripe", true, 0.85, E_OUT, "snappy-spring", 2,
      ["transition", "3d", "flip", "card", "perspective", "glass"], "Perspective 180° Y-axis glass card flip transitioning seamlessly between two UI screens.", "tr-card-flip-3d",
      [
        { key: "axis", label: "Flip Axis", type: "select", options: ["horizontal", "vertical"], default: "horizontal" },
        { key: "tiltY", label: "Flip Sweep", type: "slider", min: 90, max: 180, step: 15, unit: "deg", default: 180 }
      ],
      { aeLayerKind: "shape-window", dimensions: [1280, 720], threeD: true, tracks: { rotateY: { from: -90, to: 0 }, scale: { from: [86, 86, 100], to: [100, 100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("tr-fade-blur-dissolve", "Gaussian Optical Dissolve", "transitions", "transition", "Apple", false, 0.75, E_APPLE, "apple-focus", 0,
      ["transition", "blur", "dissolve", "optical", "apple", "smooth"], "Silky optical defocus cross-dissolve resolving softly into sharp focus.", "tr-fade-blur-dissolve",
      [
        { key: "blurAmount", label: "Peak Blur", type: "slider", min: 8, max: 42, step: 2, unit: "px", default: 22 },
        { key: "scaleBump", label: "Micro Zoom", type: "slider", min: 0, max: 14, step: 1, unit: "%", default: 6 }
      ],
      { aeLayerKind: "modifier", tracks: { blur: { from: "ctrl.blurAmount", to: 0 }, opacity: { from: 0, to: 100 }, scale: { from: [106, 106], to: [100, 100] } } }
    ),
    tpl("tr-grid-mosaic", "Staggered Bento Tile Wipe", "transitions", "transition", "Linear", true, 0.85, E_OUT, "snappy-spring", 2,
      ["transition", "mosaic", "grid", "tiles", "bento", "stagger"], "Diagonal wave of translucent grid tiles scaling cleanly to reveal the next view.", "tr-grid-mosaic",
      [
        { key: "cols", label: "Columns", type: "slider", min: 3, max: 8, step: 1, default: 5 },
        { key: "rows", label: "Rows", type: "slider", min: 2, max: 5, step: 1, default: 3 }
      ],
      { aeLayerKind: "shape-bento", dimensions: [1920, 1080], tracks: { scale: { from: [0, 0], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),

    /* ==================== 13. SOUND SFX & AUDIO CUES (8) ==================== */
    tpl("sfx-glass-whoosh", "Silky Glass Whoosh SFX", "sound-sfx", "component", "Apple", true, 0.45, E_OUT, "smooth-ease", 0,
      ["sfx", "sound", "audio", "whoosh", "transition", "wav"], "Airy filtered glass sweep synthesized live for transitions, panels and camera pans.", "sfx-wave",
      [
        { key: "pitchHz", label: "Sweep Pitch", type: "slider", min: 140, max: 680, step: 10, unit: "Hz", default: 280 },
        { key: "volume", label: "Gain", type: "slider", min: 10, max: 100, step: 5, unit: "%", default: 80 }
      ],
      { aeLayerKind: "sfx-cue", dimensions: [420, 96], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("sfx-soft-pop", "Tactile UI Bubble Pop SFX", "sound-sfx", "component", "Linear", true, 0.25, E_BOUNCE, "bouncy", 3,
      ["sfx", "sound", "audio", "pop", "bubble", "notification", "wav"], "Crisp warm pitch-bent pop tuned for tooltips, toast alerts and card appearances.", "sfx-wave",
      [
        { key: "pitchHz", label: "Base Pitch", type: "slider", min: 220, max: 880, step: 10, unit: "Hz", default: 380 },
        { key: "volume", label: "Gain", type: "slider", min: 10, max: 100, step: 5, unit: "%", default: 85 }
      ],
      { aeLayerKind: "sfx-cue", dimensions: [420, 96], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("sfx-micro-click", "Mechanical Switch Click SFX", "sound-sfx", "component", "Raycast", true, 0.15, E_OUT, "snappy-spring", 0,
      ["sfx", "sound", "audio", "click", "cursor", "toggle", "wav"], "Short damped transient click designed for cursor taps, toggles and ⌘K menus.", "sfx-wave",
      [
        { key: "pitchHz", label: "Snap Tone", type: "slider", min: 450, max: 1600, step: 25, unit: "Hz", default: 860 },
        { key: "volume", label: "Gain", type: "slider", min: 10, max: 100, step: 5, unit: "%", default: 80 }
      ],
      { aeLayerKind: "sfx-cue", dimensions: [420, 96], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("sfx-ai-chime", "AI Sparkle Shimmer Chime", "sound-sfx", "component", "OpenAI", true, 0.6, E_APPLE, "apple-focus", 0,
      ["sfx", "sound", "audio", "ai", "sparkle", "chime", "wav"], "Crystalline 3-note harmonic arpeggio signaling AI prompt completion or generation.", "sfx-wave",
      [
        { key: "pitchHz", label: "Root Note", type: "slider", min: 440, max: 1100, step: 20, unit: "Hz", default: 660 },
        { key: "volume", label: "Gain", type: "slider", min: 10, max: 100, step: 5, unit: "%", default: 75 }
      ],
      { aeLayerKind: "sfx-cue", dimensions: [420, 96], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("sfx-metric-tick", "KPI Counter Tick Burst", "sound-sfx", "component", "Stripe", true, 0.35, E_OUT, "snappy-spring", 0,
      ["sfx", "sound", "audio", "tick", "counter", "data", "wav"], "Rapid precision clockwork ticks synchronized to rolling KPI counters and charts.", "sfx-wave",
      [
        { key: "pitchHz", label: "Tick Pitch", type: "slider", min: 600, max: 1800, step: 50, unit: "Hz", default: 1050 },
        { key: "volume", label: "Gain", type: "slider", min: 10, max: 100, step: 5, unit: "%", default: 70 }
      ],
      { aeLayerKind: "sfx-cue", dimensions: [420, 96], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("sfx-deep-sub-drop", "Cinematic Sub Impact Drop", "sound-sfx", "component", "Linear", true, 0.75, E_WHIP, "crisp-exit", 0,
      ["sfx", "sound", "audio", "sub", "bass", "impact", "launch", "wav"], "Clean low-end sine sub-drop adding weight to hero logo reveals and launch headlines.", "sfx-wave",
      [
        { key: "pitchHz", label: "Start Hz", type: "slider", min: 70, max: 180, step: 5, unit: "Hz", default: 120 },
        { key: "volume", label: "Gain", type: "slider", min: 10, max: 100, step: 5, unit: "%", default: 90 }
      ],
      { aeLayerKind: "sfx-cue", dimensions: [420, 96], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("sfx-glitch-zip", "Digital Glitch Transition Zip", "sound-sfx", "component", "Vercel", false, 0.35, E_WHIP, "crisp-exit", 0,
      ["sfx", "sound", "audio", "glitch", "zip", "cyber", "wav"], "Fast stepped FM modulation zip crafted for slice cuts and terminal code reveals.", "sfx-wave",
      [
        { key: "pitchHz", label: "Carrier Hz", type: "slider", min: 260, max: 1200, step: 20, unit: "Hz", default: 540 },
        { key: "volume", label: "Gain", type: "slider", min: 10, max: 100, step: 5, unit: "%", default: 75 }
      ],
      { aeLayerKind: "sfx-cue", dimensions: [420, 96], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("sfx-success-chord", "Launch Success Harmonic Chord", "sound-sfx", "component", "Stripe", true, 0.85, E_APPLE, "apple-focus", 0,
      ["sfx", "sound", "audio", "chord", "success", "checkout", "wav"], "Warm glass major-9th swell resolving cleanly on payment confirmations and CTAs.", "sfx-wave",
      [
        { key: "pitchHz", label: "Root Hz", type: "slider", min: 220, max: 520, step: 10, unit: "Hz", default: 330 },
        { key: "volume", label: "Gain", type: "slider", min: 10, max: 100, step: 5, unit: "%", default: 80 }
      ],
      { aeLayerKind: "sfx-cue", dimensions: [420, 96], tracks: { opacity: { from: 0, to: 100 } } }
    ),

    /* ==================== 13. MIXED-MEDIA PROMO REEL · PIXFLOW × WEBWRAPPED (13) ==================== */
    tpl("mm-01-fluted-hook", "Fluted Glass Audio Hook", "mixed-media", "component", "Pixflow", true, 2.6, E_APPLE, "apple-focus", 1,
      ["mixed-media", "fluted-glass", "refraction", "audio", "webwrapped", "pixflow"], "Minimalist floating audio card & waveform behind sliding vertical fluted refraction glass.", "mm-01-fluted-hook",
      [
        { key: "headline", label: "Title", type: "text", default: "MUSIC APP" },
        { key: "subcopy", label: "Meta Label", type: "text", default: "NOW PLAYING · 482 MIN" },
        { key: "ribCount", label: "Glass Ribs", type: "slider", min: 6, max: 24, step: 1, default: 14 }
      ],
      { aeLayerKind: "shape-window", dimensions: [1120, 640], tracks: { positionY: { offsetFrom: 44, offsetTo: 0 }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("mm-02-fisheye-ransom", "Fisheye Tabs & 12fps Ransom Cutout", "mixed-media", "component", "Pixflow", true, 2.8, E_BOUNCE, "bouncy", 4,
      ["mixed-media", "fisheye", "ransom", "collage", "12fps", "webwrapped"], "Film-burn flash into fisheye-bulged browser tabs with choppy 12fps ransom-letter cutout punchline.", "mm-02-fisheye-ransom",
      [
        { key: "headline", label: "Cutout Word", type: "text", default: "UP TO" },
        { key: "subcopy", label: "Tab Stat", type: "text", default: "47 OPEN TABS · 02:14 AM" },
        { key: "posterizeFps", label: "Cutout FPS", type: "slider", min: 8, max: 24, step: 1, unit: "fps", default: 12 }
      ],
      { aeLayerKind: "shape-window", dimensions: [1280, 720], tracks: { scale: { from: [116, 116], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("mm-03-brush-reveal", "12fps Brush Wipe & Bold Lockup", "mixed-media", "transition", "Pixflow", true, 2.2, E_WHIP, "snappy-spring", 3,
      ["mixed-media", "brush-stroke", "wipe", "rgb-split", "bold-title", "webwrapped"], "Raw 12fps animated ink brush wipe revealing edge-to-edge Archivo 900 title with RGB chromatic split.", "mm-03-brush-reveal",
      [
        { key: "headline", label: "Hero Wordmark", type: "text", default: "WEBWRAPPED" },
        { key: "subcopy", label: "Tagline", type: "text", default: "YOUR INTERNET HAS A PLOT" },
        { key: "rgbSplit", label: "RGB Split", type: "slider", min: 0, max: 6, step: 0.5, unit: "px", default: 2 }
      ],
      { aeLayerKind: "text", dimensions: [1480, 420], tracks: { scale: { from: [122, 122], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("mm-04-momentum-film", "Momentum 35mm Film Contact Sheet", "mixed-media", "component", "Pixflow", true, 3.4, E_OUT, "snappy-spring", 2,
      ["mixed-media", "35mm", "film", "whip-pan", "odometer", "slideshow"], "High-velocity whip-pan through perforated 35mm contact sheets locking onto an odometer visit counter.", "mm-04-momentum-film",
      [
        { key: "headline", label: "Counter Value", type: "text", default: "4,812 VISITS" },
        { key: "subcopy", label: "Film Edge Stamp", type: "text", default: "FILM 400 · SLIDE 02 / 12" }
      ],
      { aeLayerKind: "shape-window", dimensions: [1400, 760], tracks: { positionX: { offsetFrom: 420, offsetTo: 0 }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("mm-05-crt-alter-ego", "CRT Phosphor Typography & Hybrid Bars", "mixed-media", "component", "Pixflow", true, 2.8, E_OUT, "snappy-spring", 3,
      ["mixed-media", "crt", "scanlines", "phosphor", "typography", "webwrapped"], "Hot Pink phosphor scanline glitch resolving razor-sharp with spring-out percentage identity bars.", "mm-05-crt-alter-ego",
      [
        { key: "headline", label: "Alter Ego", type: "text", default: "THE MIDNIGHT PHILOSOPHER" },
        { key: "subcopy", label: "Split Ratio", type: "text", default: "65% DEEP DIVE · 35% SPIRAL" }
      ],
      { aeLayerKind: "shape-window", dimensions: [1240, 680], tracks: { scale: { from: [94, 94], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("mm-06-award-tickets", "Perforated Award Tickets & 12fps Stickers", "mixed-media", "component", "Pixflow", true, 3.0, E_BOUNCE, "bouncy", 4,
      ["mixed-media", "tickets", "stickers", "collage", "12fps", "paper"], "Three perforated event-ticket award cards dealt onto Paper with 12fps bouncing retro starburst stickers.", "mm-06-award-tickets",
      [
        { key: "headline", label: "Hero Award", type: "text", default: "SLEEP IS OPTIONAL" },
        { key: "subcopy", label: "Secondary Awards", type: "text", default: "THE TAB COLLECTOR · CERTIFIED OVERTHINKER" }
      ],
      { aeLayerKind: "shape-window", dimensions: [1280, 680], tracks: { positionY: { offsetFrom: 64, offsetTo: 0 }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("mm-07-roast-shatter", "Comic Roast Pill & Shattered Glass Cut", "mixed-media", "transition", "Pixflow", true, 3.0, E_WHIP, "bouncy", 4,
      ["mixed-media", "shatter", "broken-glass", "comic", "transition", "webwrapped"], "Macro segmented roast selector cycling Gentle → Sarcastic → Savage with polygonal shattered glass break.", "mm-07-roast-shatter",
      [
        { key: "headline", label: "Impact Word", type: "text", default: "SAVAGE" },
        { key: "subcopy", label: "Pill Modes", type: "text", default: "GENTLE · SARCASTIC · SAVAGE" }
      ],
      { aeLayerKind: "shape-window", dimensions: [1280, 720], tracks: { scale: { from: [90, 90], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("mm-08-punchline-crt", "Slammed Title Card & CRT Camcorder Stamp", "mixed-media", "component", "Pixflow", true, 2.8, E_OUT, "snappy-spring", 3,
      ["mixed-media", "title-card", "crt", "timestamp", "camera-shake"], "Tilted Ink punchline card slamming center-frame with micro-shake and blinking CRT camcorder timestamp.", "mm-08-punchline-crt",
      [
        { key: "headline", label: "Punchline", type: "text", default: "SLEEP HAS FILED A MISSING PERSON REPORT." },
        { key: "subcopy", label: "CRT Timestamp", type: "text", default: "31% · 00:00–05:00" }
      ],
      { aeLayerKind: "shape-window", dimensions: [1180, 560], tracks: { scale: { from: [128, 128], to: [100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("mm-09-proof-hud", "24h Radial Clock & Geometric HUD Split", "mixed-media", "component", "Pixflow", true, 3.0, E_APPLE, "smooth-ease", 1,
      ["mixed-media", "hud", "radial-clock", "infographic", "split-screen"], "Deep Blue split-screen pairing a glowing 24-hour radial activity clock with HUD data crosshairs.", "mm-09-proof-hud",
      [
        { key: "headline", label: "Proof Badge", type: "text", default: "REAL NUMBERS ONLY" },
        { key: "subcopy", label: "Clock Peak", type: "text", default: "24H ACTIVITY · PEAK 01:40 AM" }
      ],
      { aeLayerKind: "shape-window", dimensions: [1320, 700], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("mm-10-privacy-slicer", "URL Matte Slicer & Frosted Glass Privacy", "mixed-media", "component", "Pixflow", true, 4.0, E_OUT, "snappy-spring", 2,
      ["mixed-media", "privacy", "glass-blur", "slicer", "stamps", "yellow"], "Bright Yellow privacy sequence: matte URL slicer, 12fps stamp drops, and frosted-glass HEALTH redaction.", "mm-10-privacy-slicer",
      [
        { key: "headline", label: "Trimmed Domain", type: "text", default: "example.com" },
        { key: "subcopy", label: "Privacy Stamps", type: "text", default: "0 SERVERS · NO FULL URLS · NO SEARCH TERMS" }
      ],
      { aeLayerKind: "shape-window", dimensions: [1280, 700], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("mm-11-share-cards", "Fanned 2.5D Social Cards & Redact Toggle", "mixed-media", "component", "Pixflow", true, 3.0, E_OUT, "snappy-spring", 3,
      ["mixed-media", "instagram", "social-cards", "parallax", "toggle", "purple"], "Electric Purple fanned 2.5D social share cards (9:16, 1:1, 4:5) with tactile site-name privacy toggle.", "mm-11-share-cards",
      [
        { key: "headline", label: "Toggle State", type: "text", default: "SITE NAMES: OFF" },
        { key: "subcopy", label: "Redacted Label", type: "text", default: "A Design & Creativity site" }
      ],
      { aeLayerKind: "shape-window", dimensions: [1280, 720], threeD: true, tracks: { scale: { from: [90, 90, 100], to: [100, 100, 100] }, opacity: { from: 0, to: 100 } } }
    ),
    tpl("mm-12-cta-split", "Diagonal Split: Allow Button & File Drop", "mixed-media", "component", "Pixflow", true, 2.8, E_OUT, "snappy-spring", 2,
      ["mixed-media", "split-screen", "diagonal", "chrome", "cta", "drop-zone"], "Animated diagonal divider: a permission box with a pressed button on one side, a file landing in a drop zone on the other.", "mm-12-cta-split",
      [
        { key: "headline", label: "Left CTA", type: "text", default: "ALLOW" },
        { key: "subcopy", label: "Right Drop Label", type: "text", default: "DROP HISTORY.ZIP" }
      ],
      { aeLayerKind: "shape-window", dimensions: [1360, 740], tracks: { opacity: { from: 0, to: 100 } } }
    ),
    tpl("mm-13-end-card", "Film End-Card & Acid Lime Mask Reveal", "mixed-media", "component", "Pixflow", true, 3.2, E_APPLE, "apple-focus", 1,
      ["mixed-media", "end-card", "logo-reveal", "film-grain", "webwrapped"], "Ink end-card with baseline mask wordmark reveal, Acid Lime underline sweep, micro film grain & CTA.", "mm-13-end-card",
      [
        { key: "headline", label: "Wordmark", type: "text", default: "WEBWRAPPED" },
        { key: "subcopy", label: "Subtitle", type: "text", default: "Your internet has a plot." }
      ],
      { aeLayerKind: "text", dimensions: [1280, 520], tracks: { positionY: { offsetFrom: 48, offsetTo: 0 }, opacity: { from: 0, to: 100 } } }
    )
  ];

  /* ---------- Templates defined next to their contents (core/templates/) ---------- */

  /* How a whole card can arrive. Contents then animate on their own. */
  var MOVES = {
    pop: { opacity: { from: 0, to: 100 }, scale: { from: [88, 88], to: [100, 100] }, positionY: { offsetFrom: 24, offsetTo: 0 } },
    rise: { opacity: { from: 0, to: 100 }, positionY: { offsetFrom: 56, offsetTo: 0 } },
    drop: { opacity: { from: 0, to: 100 }, positionY: { offsetFrom: -56, offsetTo: 0 } },
    left: { opacity: { from: 0, to: 100 }, positionX: { offsetFrom: -120, offsetTo: 0 } },
    right: { opacity: { from: 0, to: 100 }, positionX: { offsetFrom: 120, offsetTo: 0 } },
    slam: { opacity: { from: 0, to: 100 }, scale: { from: [140, 140], to: [100, 100] } },
    tilt: { opacity: { from: 0, to: 100 }, scale: { from: [90, 90, 100], to: [100, 100, 100] }, positionY: { offsetFrom: 40, offsetTo: 0 }, rotateX: { from: 14, to: 0 }, rotateY: { from: -12, to: 0 } },
    fade: { opacity: { from: 0, to: 100 } }
  };
  var CURVES = { out: E_OUT, apple: E_APPLE, bounce: E_BOUNCE, whip: E_WHIP, sine: E_SINE };
  var PROFILES = { out: "smooth-ease", apple: "apple-focus", bounce: "bouncy", whip: "smooth-ease", sine: "smooth-ease" };

  /*
   * { id, name, cat, tags, desc, controls: [[key, label, default, ...]], move,
   *   ease, type, style, pop, tracks, over }
   * Control shorthand by default value: text -> text, true/false -> toggle,
   * number -> slider [key, label, value, min, max, step, unit], array -> select [key, label, options]
   */
  function fromDef(d) {
    var controls = (d.controls || []).map(function (c) {
      if (c[2] instanceof Array) { return { key: c[0], label: c[1], type: "select", options: c[2], default: c[2][0] }; }
      if (typeof c[2] === "boolean") { return { key: c[0], label: c[1], type: "toggle", default: c[2] }; }
      if (typeof c[2] === "number") { return { key: c[0], label: c[1], type: "slider", default: c[2], min: c[3], max: c[4], step: c[5] || 1, unit: c[6] || "" }; }
      return { key: c[0], label: c[1], type: "text", default: c[2] };
    });
    var type = d.type || "component", ease = d.ease || "out", tracks = d.tracks || MOVES[d.move || "pop"];
    return tpl(d.id, d.name, d.cat, type, d.style || "SaaS", !!d.pop, d.dur || 2, CURVES[ease], PROFILES[ease], d.over == null ? (ease === "bounce" ? 4 : 2) : d.over,
      d.tags, d.desc, d.id, controls,
      { aeLayerKind: type === "modifier" ? "modifier" : "shape-window", dimensions: [960, 600], threeD: !!(tracks.rotateX || tracks.rotateY), tracks: tracks },
      { loopDefault: !!d.loop });
  }

  return {
    CATEGORIES: CATEGORIES,
    PRESETS: PRESETS,
    fromDef: fromDef
  };
});
