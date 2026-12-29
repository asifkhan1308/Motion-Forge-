/*
 * MotionForge studio: Color Harmony & WCAG Accessibility Engine.
 *
 * Scans the active After Effects composition for real layer/effect colors,
 * diagnoses WCAG 2.1 contrast issues, generates 6 WCAG-compliant SaaS harmony
 * palettes (Analogous, Complementary, Split-Complementary, Triadic,
 * Monochromatic, Ultra AAA), previews them live on animated SaaS templates,
 * simulates color-vision deficiency, and applies palettes to SaaS Kit & AE.
 */
(function (MF) {
  "use strict";

  var el = MF.ui.el;
  var BRAND_KEY = "motionforge.saas.brand.v2";
  var SAVED_PALETTES_KEY = "motionforge.harmony.saved.v1";

  var PREVIEW_TEMPLATES = [
    { id: "ui-browser-pop",    label: "Browser Frame" },
    { id: "data-kpi-counter",  label: "KPI Counter" },
    { id: "ai-prompt-submit",  label: "AI Prompt" },
    { id: "cta-pricing-tiers", label: "Pricing Tiers" },
    { id: "bg-glass-prism",    label: "Glass Prism" }
  ];

  var PREVIEW_SCENES = [
    { id: "active",           label: "Active Comp Layers" },
    { id: "fintech-dark",     label: "Sample: Fintech Dark Comp" },
    { id: "healthtech-light", label: "Sample: HealthTech Light Comp" },
    { id: "ai-launch",        label: "Sample: AI Trailer Comp" }
  ];

  var CVD_MODES = [
    { id: "normal",       label: "Vision: Normal" },
    { id: "protanopia",   label: "Sim: Protanopia (Red-Blind)" },
    { id: "deuteranopia", label: "Sim: Deuteranopia (Green-Blind)" },
    { id: "tritanopia",   label: "Sim: Tritanopia (Blue-Blind)" }
  ];

  function readJson(key, fallback) {
    try { var raw = window.localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
    catch (e) { return fallback; }
  }
  function writeJson(key, val) {
    try { window.localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* ignore */ }
  }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    var ta = el("textarea", { value: text });
    ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }

  function mount(root, ctx) {
    var H = MF.harmony;
    var S = MF.saas;
    var P = MF.saasPreview;

    var savedPalettes = readJson(SAVED_PALETTES_KEY, []);

    var state = {
      scene: "active",
      wcagTarget: "AA",      /* "AA" | "AAA" */
      surfaceMode: "auto",   /* "auto" | "dark" | "light" | "glass" */
      cvdMode: "normal",     /* "normal" | "protanopia" | "deuteranopia" | "tritanopia" */
      scanning: false,
      scanError: null,
      analysis: null,
      seedHex: "#5E6AD2",
      customSeedActive: false,
      palettes: [],
      selectedId: null,
      activePalette: null,
      previewTemplateId: "ui-browser-pop",
      transparentPreview: false,
      stageTime: 0,
      lastTick: performance.now()
    };

    var raf = null;

    function displayColor(hex) {
      return state.cvdMode === "normal" ? H.normalizeHex(hex) : H.simulateColorBlindness(hex, state.cvdMode);
    }

    function buildBrandPayload(pal) {
      return {
        id: pal.id || ("harmony-" + Date.now().toString(36)),
        name: pal.name || "Harmony Palette",
        primaryColor: H.normalizeHex(pal.primaryColor, "#5E6AD2"),
        secondaryColor: H.normalizeHex(pal.secondaryColor, "#38BDF8"),
        surfaceColor: H.normalizeHex(pal.surfaceColor, "#14151A"),
        surfaceLight: H.normalizeHex(pal.surfaceLight, "#F8FAFC"),
        textColor: H.normalizeHex(pal.textColor, "#F4F5F8"),
        mutedText: H.normalizeHex(pal.mutedText, "#94A3B8"),
        borderRadius: Number(pal.borderRadius) || 14,
        fontFamily: pal.fontFamily || "Plus Jakarta Sans",
        headingFont: pal.headingFont || "Plus Jakarta Sans",
        bodyFont: pal.bodyFont || "DM Sans",
        mode: pal.mode || "dark",
        transparent: pal.mode === "glass" || !!pal.transparent
      };
    }

    function recomputePalettes(keepActiveId) {
      var seed = state.customSeedActive ? state.seedHex : (state.analysis ? state.analysis.seedHex : state.seedHex);
      state.seedHex = H.normalizeHex(seed, "#5E6AD2");
      var detectedMode = state.analysis ? state.analysis.projectMode : "dark";
      state.palettes = H.generatePalettes({ seedHex: state.seedHex, projectMode: detectedMode }, {
        wcagTarget: state.wcagTarget,
        surfaceMode: state.surfaceMode
      });
      var match = keepActiveId
        ? state.palettes.filter(function (p) { return p.harmonyId === keepActiveId || p.id === keepActiveId; })[0]
        : null;
      var chosen = match || state.palettes[0];
      state.selectedId = chosen ? chosen.id : null;
      state.activePalette = chosen ? clone(chosen) : null;
      if (state.activePalette) {
        state.transparentPreview = state.activePalette.mode === "glass";
      }
      syncSeedInputs();
      renderAnalysisStrip();
      renderPaletteGrid();
      renderInspector();
    }

    function scanProject(opts) {
      opts = opts || {};
      state.scanning = true;
      state.scanError = null;
      bScan.disabled = true;
      bScan.textContent = "Scanning…";
      renderAnalysisStrip();

      MF.host.call("mfAnalyzeProjectColors", { scene: state.scene }).then(function (scanData) {
        state.scanning = false;
        bScan.disabled = false;
        bScan.textContent = "Scan AE Project";
        state.analysis = H.analyzeProjectColors(scanData);
        if (!opts.keepCustomSeed) {
          state.customSeedActive = false;
          state.seedHex = state.analysis.seedHex;
        }
        recomputePalettes(state.activePalette ? state.activePalette.harmonyId : null);
        if (opts.notify) {
          MF.ui.toast("Analyzed " + state.analysis.compName + " (" + state.analysis.extracted.length + " colors detected)", "ok");
        }
      }).catch(function (err) {
        state.scanning = false;
        bScan.disabled = false;
        bScan.textContent = "Scan AE Project";
        state.scanError = err.message || "Could not scan project colors.";
        if (!state.analysis) {
          state.analysis = H.analyzeProjectColors({});
          recomputePalettes(null);
        } else {
          renderAnalysisStrip();
        }
        if (opts.notify) { MF.ui.toast(state.scanError, "bad"); }
      });
    }

    function applyPaletteToSaasKit(pal, syncAe) {
      if (!pal) { return; }
      var brandObj = buildBrandPayload(pal);
      writeJson(BRAND_KEY, brandObj);

      var done = function (syncedMsg) {
        MF.ui.toast((syncedMsg || ("Applied \"" + brandObj.name + "\" to SaaS Kit")), "ok");
        if (ctx && ctx.goto) {
          ctx.goto("saas", { kind: "brand", brand: brandObj });
        }
      };

      if (syncAe) {
        var sel = ctx.selection() || {}, comp = sel.comp || { width: 1920, height: 1080 };
        MF.host.call("mfApplyBrandKitAll", MF.saas.brandPayload(brandObj, sel.saasLayers, comp)).then(function (res) {
          var n = ((res && res.rebuilt) || 0) + ((res && res.updated) || 0);
          done(n > 0
            ? "\"" + brandObj.name + "\" is now on " + n + " MotionForge layer" + (n === 1 ? "" : "s")
            : "Applied \"" + brandObj.name + "\" to SaaS Kit Brand Kit");
        }).catch(function () {
          done("Applied \"" + brandObj.name + "\" to SaaS Kit Brand Kit");
        });
      } else {
        done("Applied \"" + brandObj.name + "\" to SaaS Kit Brand Kit");
      }
    }

    function saveCurrentPalette(pal) {
      if (!pal) { return; }
      var entry = clone(pal);
      entry.id = "saved-" + Date.now().toString(36);
      entry.savedAt = new Date().toISOString();
      savedPalettes.unshift(entry);
      if (savedPalettes.length > 16) { savedPalettes.pop(); }
      writeJson(SAVED_PALETTES_KEY, savedPalettes);
      renderSavedStrip();
      MF.ui.toast("Saved \"" + entry.name + "\" to custom palettes", "ok");
    }

    function downloadAeSwatchScript(pal) {
      if (!pal) { return; }
      var script = H.buildAeSwatchScript(pal, { wcagTarget: state.wcagTarget });
      var slug = String(pal.name || "harmony").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      MF.host.fs.saveDialog({
        suggestedName: "mf-palette-" + slug + ".jsx",
        text: script
      }).then(function (r) {
        if (r && r.saved) {
          MF.ui.toast("Downloaded AE Swatch & CONTROLS script (.jsx)", "ok");
        }
      }).catch(function (e) { MF.ui.toast(e.message, "bad"); });
    }

    /* ---------- Left Pane Controls ---------- */

    var bScan = el("button", {
      type: "button",
      class: "btn primary saas-btn-sm",
      onclick: function () { scanProject({ notify: true }); }
    }, ["Scan AE Project"]);

    var sceneSel = el("select", {
      class: "saas-select-mini",
      "aria-label": "Preview AE composition source",
      onchange: function () {
        state.scene = sceneSel.value;
        scanProject({ notify: true });
      }
    }, PREVIEW_SCENES.map(function (sc) { return el("option", { value: sc.id, text: sc.label }); }));
    sceneSel.value = state.scene;

    var wcagSeg = el("div", { class: "saas-seg", role: "group", "aria-label": "WCAG accessibility target" });
    function renderWcagSeg() {
      wcagSeg.textContent = "";
      [
        { id: "AA",  label: "WCAG AA (4.5:1)" },
        { id: "AAA", label: "WCAG AAA (7:1)" }
      ].forEach(function (opt) {
        wcagSeg.appendChild(el("button", {
          type: "button",
          class: "saas-seg-btn",
          "aria-pressed": String(state.wcagTarget === opt.id),
          onclick: function () {
            state.wcagTarget = opt.id;
            renderWcagSeg();
            recomputePalettes(state.activePalette ? state.activePalette.harmonyId : null);
          }
        }, [opt.label]));
      });
    }

    var modeSeg = el("div", { class: "saas-seg", role: "group", "aria-label": "Target surface polarity" });
    function renderModeSeg() {
      modeSeg.textContent = "";
      [
        { id: "auto",  label: "Auto" },
        { id: "dark",  label: "Dark" },
        { id: "light", label: "Light" },
        { id: "glass", label: "Glass" }
      ].forEach(function (opt) {
        modeSeg.appendChild(el("button", {
          type: "button",
          class: "saas-seg-btn",
          "aria-pressed": String(state.surfaceMode === opt.id),
          onclick: function () {
            state.surfaceMode = opt.id;
            renderModeSeg();
            recomputePalettes(state.activePalette ? state.activePalette.harmonyId : null);
          }
        }, [opt.label]));
      });
    }

    var cvdSel = el("select", {
      class: "saas-select-mini",
      "aria-label": "Color-vision deficiency simulation",
      onchange: function () {
        state.cvdMode = cvdSel.value;
        renderAnalysisStrip();
        renderPaletteGrid();
        renderInspector();
      }
    }, CVD_MODES.map(function (m) { return el("option", { value: m.id, text: m.label }); }));
    cvdSel.value = state.cvdMode;

    var seedColorInput = el("input", {
      type: "color",
      class: "harm-color-picker",
      "aria-label": "Custom harmony seed color",
      value: state.seedHex,
      oninput: function () {
        state.customSeedActive = true;
        state.seedHex = H.normalizeHex(seedColorInput.value, "#5E6AD2");
        recomputePalettes(state.activePalette ? state.activePalette.harmonyId : null);
      }
    });

    var seedHexInput = el("input", {
      type: "text",
      class: "harm-hex-input",
      "aria-label": "Seed hex code",
      value: state.seedHex,
      maxLength: 7,
      onchange: function () {
        var norm = H.normalizeHex(seedHexInput.value, null);
        if (norm) {
          state.customSeedActive = true;
          state.seedHex = norm;
          recomputePalettes(state.activePalette ? state.activePalette.harmonyId : null);
        } else {
          seedHexInput.value = state.seedHex;
        }
      }
    });

    function syncSeedInputs() {
      seedColorInput.value = state.seedHex;
      seedHexInput.value = state.seedHex;
    }

    /* ---------- Project Analysis Strip ---------- */

    var analysisEl = el("section", { class: "harm-analysis", "aria-label": "Extracted After Effects project colors" });

    function renderAnalysisStrip() {
      analysisEl.textContent = "";
      if (state.scanning && !state.analysis) {
        analysisEl.appendChild(el("div", { class: "harm-analysis-head" }, [
          el("span", { class: "harm-section-title", text: "Scanning After Effects composition…" })
        ]));
        return;
      }
      var a = state.analysis;
      if (!a) { return; }

      var healthClass = a.issues.length ? "harm-health warn" : "harm-health good";
      analysisEl.appendChild(el("div", { class: "harm-analysis-head" }, [
        el("div", { class: "harm-analysis-meta" }, [
          el("span", { class: "harm-section-title", text: a.compName }),
          el("span", { class: "harm-sep", "aria-hidden": "true", text: "·" }),
          el("span", { class: "harm-meta-dim", text: a.extracted.length + " extracted colors" }),
          el("span", { class: "harm-sep", "aria-hidden": "true", text: "·" }),
          el("span", { class: "harm-meta-dim", text: (a.projectMode === "light" ? "Light canvas" : "Dark canvas") }),
          el("span", { class: "harm-sep", "aria-hidden": "true", text: "·" }),
          el("span", { class: healthClass, text: a.projectHealth })
        ]),
        el("div", { class: "harm-seed-wrap" }, [
          el("span", { class: "harm-meta-dim", text: "Seed" }),
          seedColorInput,
          seedHexInput
        ])
      ]));

      if (state.scanError) {
        analysisEl.appendChild(el("div", { class: "harm-warning-line", text: state.scanError }));
      }

      /* Extracted color swatches row — click any project swatch to pivot harmony around it */
      var swatchRow = el("div", { class: "harm-extracted-row" });
      a.extracted.forEach(function (c) {
        var isSeed = H.normalizeHex(c.hex) === H.normalizeHex(state.seedHex);
        var shown = displayColor(c.hex);
        var chip = el("button", {
          type: "button",
          class: "harm-extracted-item" + (isSeed ? " is-seed" : ""),
          title: "Use " + c.hex + " (" + (c.layers[0] || c.role) + ") as harmony seed color",
          onclick: function () {
            state.customSeedActive = true;
            state.seedHex = H.normalizeHex(c.hex);
            recomputePalettes(state.activePalette ? state.activePalette.harmonyId : null);
          }
        }, [
          el("span", { class: "harm-swatch-box", style: "background:" + shown }),
          el("span", { class: "harm-extracted-info" }, [
            el("span", { class: "harm-mono-code", text: c.hex }),
            el("span", { class: "harm-extracted-sub", text: c.role + " · " + c.share + "%" })
          ])
        ]);
        swatchRow.appendChild(chip);
      });
      analysisEl.appendChild(swatchRow);

      /* Existing AE project contrast warnings (if any) */
      if (a.issues.length) {
        var issueBar = el("div", { class: "harm-issue-row" }, [
          el("span", { class: "harm-issue-text", text: "Project audit: " + a.issues[0].message }),
          el("button", {
            type: "button",
            class: "btn saas-btn-sm",
            onclick: function () {
              var aaaPal = state.palettes.filter(function (p) { return p.harmonyId === "aaa-ultra"; })[0] || state.palettes[0];
              if (aaaPal) {
                state.selectedId = aaaPal.id;
                state.activePalette = clone(aaaPal);
                renderPaletteGrid();
                renderInspector();
                MF.ui.toast("Selected WCAG AAA remediated palette — click Apply to SaaS Kit", "ok");
              }
            }
          }, ["Jump to AAA Fix"])
        ]);
        analysisEl.appendChild(issueBar);
      }
    }

    /* ---------- Suggested Palettes Grid ---------- */

    var paletteGridEl = el("div", { class: "harm-grid", role: "list", "aria-label": "WCAG suggested color palettes" });

    function renderPaletteGrid() {
      paletteGridEl.textContent = "";
      state.palettes.forEach(function (pal) {
        var isSelected = state.selectedId === pal.id;
        var a = pal.audit;
        var surf = displayColor(pal.surfaceColor);
        var prim = displayColor(pal.primaryColor);
        var sec = displayColor(pal.secondaryColor);
        var txt = displayColor(pal.textColor);
        var mut = displayColor(pal.mutedText);
        var ink = displayColor(a.buttonInk);

        /* Mini SaaS UI Card Specimen rendered inside each palette */
        var miniUi = el("div", {
          class: "harm-mini-ui",
          style: "background:" + surf + ";color:" + txt + ";border-color:" + (pal.mode === "light" ? "rgba(15,23,42,0.12)" : "rgba(255,255,255,0.10)")
        }, [
          el("div", { class: "harm-mini-top" }, [
            el("span", { class: "harm-mini-title", style: "color:" + txt, text: "Revenue MRR" }),
            el("span", { class: "harm-mini-delta", style: "color:" + sec, text: "+38.4%" })
          ]),
          el("div", { class: "harm-mini-sub", style: "color:" + mut, text: "Verified " + a.textRatio.toFixed(1) + ":1 body contrast" }),
          el("div", { class: "harm-mini-actions" }, [
            el("span", { class: "harm-mini-cta", style: "background:" + prim + ";color:" + ink, text: "Deploy" }),
            el("span", { class: "harm-mini-bar", style: "background:" + sec })
          ])
        ]);

        /* 5-Swatch Strip with click-to-copy */
        var swatchBar = el("div", { class: "harm-swatch-strip" });
        pal.swatches.forEach(function (sw) {
          var shownHex = displayColor(sw.hex);
          var btn = el("button", {
            type: "button",
            class: "harm-strip-seg",
            style: "background:" + shownHex,
            title: sw.label + " " + sw.hex + " (click to copy)",
            onclick: function (ev) {
              ev.stopPropagation();
              copyText(sw.hex).then(function () { MF.ui.toast("Copied " + sw.label + " " + sw.hex, "ok"); });
            }
          });
          swatchBar.appendChild(btn);
        });

        var gradeClass = a.level === "AAA" ? "harm-grade aaa" : (a.level === "AA" ? "harm-grade aa" : "harm-grade warn");

        var card = el("article", {
          class: "harm-card" + (isSelected ? " is-selected" : ""),
          role: "listitem",
          tabIndex: 0,
          onclick: function () {
            state.selectedId = pal.id;
            state.activePalette = clone(pal);
            state.transparentPreview = pal.mode === "glass";
            renderPaletteGrid();
            renderInspector();
          },
          onkeydown: function (ev) {
            if (ev.key === "Enter" || ev.key === " ") {
              ev.preventDefault();
              card.click();
            }
          }
        }, [
          el("div", { class: "harm-card-head" }, [
            el("div", { class: "harm-card-titles" }, [
              el("div", { class: "harm-card-name", text: pal.name }),
              el("div", { class: "harm-card-meta" }, [
                el("span", { text: pal.harmonyLabel }),
                el("span", { class: "harm-sep", "aria-hidden": "true", text: "·" }),
                el("span", { class: gradeClass, text: "WCAG " + a.level }),
                el("span", { class: "harm-sep", "aria-hidden": "true", text: "·" }),
                el("span", { class: "harm-mono-num", text: a.textRatio.toFixed(1) + ":1" })
              ])
            ])
          ]),
          miniUi,
          swatchBar,
          el("div", { class: "harm-card-foot" }, [
            el("span", { class: "harm-card-desc", text: pal.tagline }),
            el("div", { class: "harm-card-btns" }, [
              el("button", {
                type: "button",
                class: "btn saas-btn-sm",
                onclick: function (ev) { ev.stopPropagation(); saveCurrentPalette(pal); }
              }, ["Save"]),
              el("button", {
                type: "button",
                class: "btn primary saas-btn-sm",
                onclick: function (ev) { ev.stopPropagation(); applyPaletteToSaasKit(pal, true); }
              }, ["Apply"])
            ])
          ])
        ]);

        paletteGridEl.appendChild(card);
      });
    }

    /* ---------- Saved Custom Palettes Strip ---------- */

    var savedStripEl = el("div", { class: "harm-saved-strip" });

    function renderSavedStrip() {
      savedStripEl.textContent = "";
      if (!savedPalettes.length) { return; }
      savedStripEl.appendChild(el("div", { class: "harm-saved-head" }, [
        el("span", { class: "harm-section-title", text: "Saved Palettes" }),
        el("span", { class: "harm-meta-dim", text: savedPalettes.length + " saved" })
      ]));
      var row = el("div", { class: "harm-saved-row" });
      savedPalettes.forEach(function (sp, idx) {
        row.appendChild(el("div", { class: "harm-saved-item" }, [
          el("button", {
            type: "button",
            class: "harm-saved-load",
            onclick: function () {
              state.selectedId = sp.id;
              state.activePalette = clone(sp);
              state.activePalette.audit = H.auditPalette(state.activePalette);
              renderPaletteGrid();
              renderInspector();
            }
          }, [
            el("span", { class: "harm-saved-dots" }, [
              el("span", { class: "harm-mini-dot", style: "background:" + sp.surfaceColor }),
              el("span", { class: "harm-mini-dot", style: "background:" + sp.primaryColor }),
              el("span", { class: "harm-mini-dot", style: "background:" + sp.secondaryColor })
            ]),
            el("span", { class: "harm-saved-name", text: sp.name })
          ]),
          el("button", {
            type: "button",
            class: "harm-saved-del",
            title: "Remove saved palette",
            "aria-label": "Remove " + sp.name,
            onclick: function () {
              savedPalettes.splice(idx, 1);
              writeJson(SAVED_PALETTES_KEY, savedPalettes);
              renderSavedStrip();
            }
          }, ["×"])
        ]));
      });
      savedStripEl.appendChild(row);
    }

    /* ---------- Right Pane: Live SaaS Template Preview & WCAG Contrast Matrix ---------- */

    var previewCanvas = el("canvas", { class: "harm-stage-canvas", "aria-label": "Live SaaS template color harmony preview" });
    var previewTplSel = el("select", {
      class: "saas-select-mini",
      "aria-label": "Preview SaaS template",
      onchange: function () { state.previewTemplateId = previewTplSel.value; }
    }, PREVIEW_TEMPLATES.map(function (t) { return el("option", { value: t.id, text: t.label }); }));

    var inspectorBody = el("div", { class: "harm-inspector-body" });

    function renderInspector() {
      inspectorBody.textContent = "";
      var pal = state.activePalette;
      if (!pal) {
        inspectorBody.appendChild(el("div", { class: "harm-empty", text: "Select any suggested palette to inspect WCAG 2.1 contrast ratios and fine-tune tokens." }));
        return;
      }

      pal.audit = H.auditPalette(pal);
      var a = pal.audit;
      var gradeClass = a.level === "AAA" ? "harm-grade aaa" : (a.level === "AA" ? "harm-grade aa" : "harm-grade warn");

      /* Header + Primary Actions */
      inspectorBody.appendChild(el("div", { class: "harm-insp-head" }, [
        el("div", {}, [
          el("div", { class: "harm-insp-title", text: pal.name }),
          el("div", { class: "harm-card-meta" }, [
            el("span", { class: gradeClass, text: "WCAG " + a.level }),
            el("span", { class: "harm-sep", "aria-hidden": "true", text: "·" }),
            el("span", { class: "harm-mono-num", text: a.passedAA + "/" + a.total + " AA" }),
            el("span", { class: "harm-sep", "aria-hidden": "true", text: "·" }),
            el("span", { class: "harm-mono-num", text: a.passedAAA + "/" + a.total + " AAA" })
          ])
        ]),
        el("button", {
          type: "button",
          class: "btn saas-btn-sm",
          title: "Automatically adjust lightness to satisfy " + state.wcagTarget + " contrast targets",
          onclick: function () {
            state.activePalette = H.autoFixPalette(state.activePalette, state.wcagTarget);
            renderInspector();
            MF.ui.toast("Remediated palette to WCAG " + state.wcagTarget, "ok");
          }
        }, ["Auto-Fix " + state.wcagTarget])
      ]));

      /* Primary Export & Sync Actions */
      inspectorBody.appendChild(el("div", { class: "harm-action-bar" }, [
        el("button", {
          type: "button",
          class: "btn primary saas-btn-sm",
          onclick: function () { applyPaletteToSaasKit(state.activePalette, true); }
        }, ["Apply & Sync to AE"]),
        el("button", {
          type: "button",
          class: "btn saas-btn-sm",
          onclick: function () {
            copyText(H.exportCssVariables(state.activePalette)).then(function () {
              MF.ui.toast("Copied CSS custom properties", "ok");
            });
          }
        }, ["Copy CSS"]),
        el("button", {
          type: "button",
          class: "btn saas-btn-sm",
          onclick: function () { downloadAeSwatchScript(state.activePalette); }
        }, ["AE Swatch (.jsx)"])
      ]));

      /* Editable Token Swatches (6 Brand Kit tokens) */
      var tokenSection = el("div", { class: "harm-section" }, [
        el("div", { class: "harm-section-label", text: "Brand Kit Tokens (Live WCAG Audit)" })
      ]);
      var tokenGrid = el("div", { class: "harm-token-grid" });
      [
        { key: "primaryColor",   label: "Primary" },
        { key: "secondaryColor", label: "Secondary" },
        { key: "surfaceColor",   label: "Surface" },
        { key: "surfaceLight",   label: "Light Bg" },
        { key: "textColor",      label: "Text" },
        { key: "mutedText",      label: "Muted" }
      ].forEach(function (tok) {
        var val = H.normalizeHex(pal[tok.key], "#5E6AD2");
        var picker = el("input", {
          type: "color",
          class: "harm-token-picker",
          value: val,
          "aria-label": tok.label + " color",
          oninput: function () {
            state.activePalette[tok.key] = H.normalizeHex(picker.value, val);
            state.activePalette.swatches = [
              { key: "surfaceColor",   label: "Surface",   hex: state.activePalette.surfaceColor },
              { key: "primaryColor",   label: "Primary",   hex: state.activePalette.primaryColor },
              { key: "secondaryColor", label: "Secondary", hex: state.activePalette.secondaryColor },
              { key: "textColor",      label: "Text",      hex: state.activePalette.textColor },
              { key: "mutedText",      label: "Muted",     hex: state.activePalette.mutedText }
            ];
            renderInspector();
          }
        });
        tokenGrid.appendChild(el("label", { class: "harm-token-cell" }, [
          picker,
          el("span", { class: "harm-token-meta" }, [
            el("span", { class: "harm-token-name", text: tok.label }),
            el("span", { class: "harm-mono-code", text: val })
          ])
        ]));
      });
      tokenSection.appendChild(tokenGrid);
      inspectorBody.appendChild(tokenSection);

      /* WCAG 2.1 Pairwise Contrast Audit Table */
      var auditSection = el("div", { class: "harm-section" }, [
        el("div", { class: "harm-section-label", text: "WCAG 2.1 Pairwise Contrast Matrix" })
      ]);
      var table = el("div", { class: "harm-audit-table", role: "table", "aria-label": "WCAG contrast pairs" });
      a.checks.forEach(function (chk) {
        var statusCls = chk.passAAA ? "harm-grade aaa" : (chk.passAA ? "harm-grade aa" : "harm-grade fail");
        var statusTxt = chk.passAAA ? "AAA Pass" : (chk.passAA ? "AA Pass" : "Fail");
        table.appendChild(el("div", { class: "harm-audit-row", role: "row" }, [
          el("span", {
            class: "harm-audit-sample",
            style: "background:" + displayColor(chk.bg) + ";color:" + displayColor(chk.fg),
            text: "Aa"
          }),
          el("span", { class: "harm-audit-name", role: "cell", text: chk.label }),
          el("span", { class: "harm-mono-num harm-audit-ratio", role: "cell", text: chk.ratio.toFixed(2) + ":1" }),
          el("span", { class: statusCls + " harm-audit-status", role: "cell", text: statusTxt })
        ]));
      });
      auditSection.appendChild(table);
      inspectorBody.appendChild(auditSection);

      /* Color-Vision Deficiency Separation Metric */
      var cvd = a.cvdDistinction;
      inspectorBody.appendChild(el("div", { class: "harm-cvd-summary" }, [
        el("span", { class: "harm-meta-dim", text: "Accent CVD ΔE separation" }),
        el("span", { class: "harm-sep", "aria-hidden": "true", text: "·" }),
        el("span", { class: "harm-mono-num", text: "Protan " + cvd.protanopia }),
        el("span", { class: "harm-sep", "aria-hidden": "true", text: "·" }),
        el("span", { class: "harm-mono-num", text: "Deutan " + cvd.deuteranopia }),
        el("span", { class: "harm-sep", "aria-hidden": "true", text: "·" }),
        el("span", { class: "harm-mono-num", text: "Tritan " + cvd.tritanopia })
      ]));
    }

    /* ---------- Live Animated Template Preview Loop ---------- */

    function tick(now) {
      var dt = Math.min(0.1, (now - state.lastTick) / 1000);
      state.lastTick = now;
      state.stageTime = (state.stageTime + dt) % 4.0;

      if (previewCanvas.clientWidth > 0 && state.activePalette && P && S) {
        var preset = S.getPreset(state.previewTemplateId) || S.PRESETS[0];
        var rawBrand = buildBrandPayload(state.activePalette);
        var simBrand = state.cvdMode === "normal" ? rawBrand : Object.assign({}, rawBrand, {
          primaryColor: displayColor(rawBrand.primaryColor),
          secondaryColor: displayColor(rawBrand.secondaryColor),
          surfaceColor: displayColor(rawBrand.surfaceColor),
          surfaceLight: displayColor(rawBrand.surfaceLight),
          textColor: displayColor(rawBrand.textColor),
          mutedText: displayColor(rawBrand.mutedText)
        });
        var st = S.defaultSettings(preset, simBrand);
        P.renderStage(
          previewCanvas,
          { saasLayers: [{ presetId: preset.id, startTime: 0, visible: true, settings: st }] },
          state.stageTime,
          [],
          simBrand,
          { width: 1920, height: 1080, fps: 30, duration: 4 },
          { transparentBg: state.transparentPreview }
        );
      }

      raf = requestAnimationFrame(tick);
    }

    /* ---------- Assemble Workspace ---------- */

    var leftTools = [bScan];
    if (MF.host.kind === "preview") { leftTools.push(sceneSel); }

    var leftPane = el("section", { class: "harm-pane-left", "aria-label": "AE Project Color Harmony Analysis" }, [
      el("div", { class: "harm-toolbar" }, [
        el("div", { class: "harm-toolbar-group" }, leftTools),
        el("div", { class: "harm-toolbar-group" }, [wcagSeg, modeSeg, cvdSel])
      ]),
      analysisEl,
      savedStripEl,
      paletteGridEl
    ]);

    var rightPane = el("aside", { class: "harm-pane-right saas-pane-studio", "aria-label": "Live Template Preview and WCAG Audit" }, [
      el("div", { class: "saas-stage-card" }, [
        el("div", { class: "saas-stage-head" }, [
          el("span", { class: "saas-stage-title", text: "Live SaaS Template Preview" }),
          el("div", { class: "saas-stage-tools" }, [previewTplSel])
        ]),
        previewCanvas
      ]),
      inspectorBody
    ]);

    root.appendChild(el("div", { class: "harm-workspace" }, [leftPane, rightPane]));

    renderWcagSeg();
    renderModeSeg();
    renderSavedStrip();
    scanProject({ notify: false });
    raf = requestAnimationFrame(tick);

    return {
      onSelection: function () { /* user can click Scan AE Project any time without disrupting edits */ },
      apply: function () { if (state.activePalette) { applyPaletteToSaasKit(state.activePalette, true); } },
      unmount: function () { cancelAnimationFrame(raf); }
    };
  }

  MF.modules = MF.modules || [];
  MF.modules.push({ id: "harmony", label: "Color Harmony", mount: mount });
})(window.MF);
