/*
 * MotionForge core: product and store settings. The one file to edit when
 * you set up the store, change the price or move a tab between editions.
 */
(function (root, factory) {
  var api = factory();
  if (typeof window !== "undefined" && window.document) { window.MF = window.MF || {}; window.MF.product = api; }
  else if (typeof module === "object" && module.exports) { module.exports = api; }
  else { root.MF = root.MF || {}; root.MF.product = api; }
})(this, function () {
  "use strict";
  return {
    name: "MotionForge",
    store: {
      provider: "gumroad",
      /* Gumroad: product page > Content > License key > "product_id". Empty = Pro cannot be activated yet. */
      productId: "",
      /* The Pro product page (license key + download). */
      buyUrl: "https://gumroad.com/l/motionforge-pro",
      /* The free product page ($0+, same download). */
      freeUrl: "https://gumroad.com/l/motionforge",
      supportEmail: ""
    },
    price: { launch: "$29", regular: "$39" },
    /* A key works on this many computers (Gumroad counts activations). */
    maxDevices: 2,
    /* Pro checks its key quietly every recheckDays, and keeps working offline for graceDays. */
    recheckDays: 7,
    graceDays: 30,
    /* Tabs that need Pro. Every other tab is free. */
    proTabs: ["saas", "composer", "reel", "harmony", "expressions"],
    /* Single features inside free tabs that need Pro. */
    proFeatures: ["bake"],
    /* What each Pro tab does, for the unlock card. */
    pitch: {
      saas: ["149 SaaS and UI animations: components, modifiers and transitions", "Brand colors on every MotionForge layer in one click", "Builds a whole SaaS Kit comp with brand controls"],
      composer: ["54 in, effect and out animations, stacked on any layer", "Center anchor points and stagger layers precisely", "Export your stacks as a standalone .jsx"],
      reel: ["A 13-beat promo film: player, storyboard and sequencer", "Builds the 60 fps master comp in After Effects", "Scene-by-scene AI video prompts (Higgsfield, Runway, Kling)"],
      harmony: ["Reads your comp's colors and checks WCAG contrast", "6 accessible palettes, with a color-blindness preview", "Applies a palette to your SaaS Kit layers"],
      expressions: ["14 tested expressions: overshoot, elastic, easing, bounce, loops", "Sliders to tune each one, linked for you", "Save your own expressions next to them"]
    }
  };
});
