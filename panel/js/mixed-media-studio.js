/*
 * MotionForge studio: Mixed-Media Promo Reel ("WebWrapped × Pixflow").
 *
 * Interactive 60fps/12fps dual-framerate 13-beat promo film player, storyboard
 * sequencer, condensed scene-by-scene AI video prompt generator (Higgsfield /
 * Runway / Kling), and the whole reel as an After Effects project: 13 editable
 * scenes, voiceover markers and film grain.
 */
(function (MF) {
  "use strict";

  var el = MF.ui.el;
  var BRAND_KEY = "motionforge.saas.brand.v2";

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

  function formatTc60(sec) {
    sec = Math.max(0, Number(sec) || 0);
    var totalFrames = Math.round(sec * 60);
    var f = totalFrames % 60;
    var totalSec = Math.floor(totalFrames / 60);
    var s = totalSec % 60;
    var m = Math.floor(totalSec / 60);
    var pad = function (n) { return n < 10 ? "0" + n : String(n); };
    return pad(m) + ":" + pad(s) + ":" + pad(f);
  }

  function mount(root, ctx) {
    var MM = MF.mixedMedia;
    var P = MF.saasPreview;

    var state = {
      playing: true,
      loopSingle: false,
      aspect: "16:9",       /* "16:9" | "9:16" */
      dualFps: true,        /* 12fps posterize on cutouts/brush/stickers */
      grain: true,          /* 8% film grain over everything */
      rgbSplit: true,       /* colour split on the hard hits */
      sfx: false,
      time: 0,
      activeBeatIdx: 0,
      lastTick: performance.now(),
      lastBeatTriggered: -1
    };

    var raf = null;
    var beatCards = [];

    function currentResolution() {
      return state.aspect === "9:16"
        ? { width: 1080, height: 1920, ratio: 9 / 16 }
        : { width: 1920, height: 1080, ratio: 16 / 9 };
    }

    /* The three switches, as the shared reel builder wants them. */
    function reelOptions(res) {
      return { dualFps: state.dualFps, rgbSplit: state.rgbSplit, comp: { width: res.width, height: res.height } };
    }

    function missingFonts(res) {
      return res && res.missingFonts && res.missingFonts.length ? " Not installed: " + res.missingFonts.join(", ") + "." : "";
    }

    function exportMasterAe() {
      var res = currentResolution(), opts = {
        compName: "WebWrapped · Promo Reel (" + state.aspect + ")",
        width: res.width,
        height: res.height,
        fps: 60,
        grain: state.grain ? 8 : 0,
        dualFps: state.dualFps,
        rgbSplit: state.rgbSplit
      };
      if (MF.host.kind !== "preview") {
        MF.ui.toast("Building the 13 scenes. This can take a minute.", "ok");
        opts.saveDialog = false;
        MF.host.call("mfBuildAeProject", MM.masterKit(opts)).then(function (r) {
          MF.ui.toast("Built “" + r.compName + "” with " + r.layers + " scenes." + missingFonts(r), missingFonts(r) ? "warn" : "ok");
          if (ctx && ctx.refresh) { ctx.refresh(); }
        }).catch(function (e) { MF.ui.toast(e.message, "bad"); });
        return;
      }
      MF.host.fs.saveDialog({
        suggestedName: "webwrapped-promo-reel-" + state.aspect.replace(":", "x") + ".jsx",
        text: MM.buildMasterAeProjectScript(opts)
      }).then(function (r) {
        if (r && r.saved) {
          MF.ui.toast("Saved the reel. In After Effects: File › Scripts › Run Script File.", "ok");
        }
      }).catch(function (e) { MF.ui.toast(e.message, "bad"); });
    }

    /* Adds beats one after another to the open comp, with the reel's words, colours and lengths. */
    function dropBeats(beats) {
      var sel = ctx && ctx.selection && ctx.selection(), res = (sel && sel.comp) || currentResolution(), fonts = {}, failed = [];
      return beats.reduce(function (chain, beat) {
        return chain.then(function () {
          return MF.host.call("mfApplySaasPreset", MM.beatPayload(beat, reelOptions(res))).then(function (r) {
            ((r && r.missingFonts) || []).forEach(function (n) { fonts[n] = true; });
          }).catch(function (e) { failed.push(e.message); });
        });
      }, Promise.resolve()).then(function () {
        if (failed.length === beats.length) { throw new Error(failed[0]); }
        return { added: beats.length - failed.length, missingFonts: Object.keys(fonts) };
      });
    }

    function loadAllBeatsToSaasKit() {
      /* The SaaS Kit tab opens with the reel's colours. */
      try { window.localStorage.setItem(BRAND_KEY, JSON.stringify(MM.REEL_BRAND)); } catch (e) {}
      var ready = MF.host.kind === "preview"
        ? MF.host.call("mfClearSaasLayers", {}).catch(function () {})
        : Promise.resolve();

      ready.then(function () { return dropBeats(MM.BEATS); }).then(function (r) {
        if (ctx && ctx.refresh) { ctx.refresh(); }
        MF.ui.toast("Added " + r.added + " of 13 scenes to the timeline." + missingFonts(r), missingFonts(r) || r.added < 13 ? "warn" : "ok");
        if (ctx && ctx.goto) { ctx.goto("saas", { kind: "brand", brand: MM.REEL_BRAND }); }
      }).catch(function (e) { MF.ui.toast(e.message, "bad"); });
    }

    /* ---------- Top Toolbar Controls ---------- */

    var aspectSeg = el("div", { class: "saas-seg", role: "group", "aria-label": "Master aspect ratio" });
    function renderAspectSeg() {
      aspectSeg.textContent = "";
      [
        { id: "16:9", label: "16:9 Landscape" },
        { id: "9:16", label: "9:16 Vertical" }
      ].forEach(function (opt) {
        aspectSeg.appendChild(el("button", {
          type: "button",
          class: "saas-seg-btn",
          "aria-pressed": String(state.aspect === opt.id),
          onclick: function () { state.aspect = opt.id; renderAspectSeg(); }
        }, [opt.label]));
      });
    }

    function makeToggle(label, getVal, setVal, title) {
      var btn = el("button", {
        type: "button",
        class: "saas-seg-btn saas-sfx-btn",
        "aria-pressed": String(getVal()),
        title: title,
        onclick: function () {
          setVal(!getVal());
          btn.setAttribute("aria-pressed", String(getVal()));
        }
      }, [label]);
      return btn;
    }

    var bDualFps = makeToggle("12fps Cutouts", function () { return state.dualFps; }, function (v) { state.dualFps = v; }, "Cutouts, brush wipes and stickers move at 12 frames a second; everything else stays smooth");
    var bGrain = makeToggle("35mm Grain", function () { return state.grain; }, function (v) { state.grain = v; }, "8% film grain over the whole reel, on one adjustment layer");
    var bRgb = makeToggle("RGB Split", function () { return state.rgbSplit; }, function (v) { state.rgbSplit = v; }, "Red and blue edges that snap together on the hard hits");
    var bBeatSfx = makeToggle("Beat SFX", function () { return state.sfx; }, function (v) { state.sfx = v; }, "Play synthesized beat transition sound cues on cut");

    var bExportMaster = el("button", {
      type: "button",
      class: "btn primary saas-btn-sm",
      onclick: exportMasterAe
    }, [MF.host.kind === "preview" ? "Export AE Project (.jsx)" : "Build Reel in After Effects"]);

    var bLoadAll = el("button", {
      type: "button",
      class: "btn saas-btn-sm",
      onclick: loadAllBeatsToSaasKit
    }, ["Load 13 Beats to Timeline"]);

    var bCopyPrompts = el("button", {
      type: "button",
      class: "btn saas-btn-sm",
      title: "Copy all 13 condensed scene prompts formatted for Higgsfield, Runway, or Kling",
      onclick: function () {
        copyText(MM.exportCondensedPrompts()).then(function () {
          MF.ui.toast("Copied all 13 condensed video-gen prompts (Higgsfield / Runway / Kling)", "ok");
        });
      }
    }, ["Copy 13 Video Prompts"]);

    var bCopyCompSpec = el("button", {
      type: "button",
      class: "btn saas-btn-sm",
      title: "Copy how the After Effects project is laid out, scene by scene",
      onclick: function () {
        copyText(MM.exportCompStructureGuide()).then(function () {
          MF.ui.toast("Copied the layout of the After Effects project", "ok");
        });
      }
    }, ["Copy AE Structure"]);

    /* ---------- Color-Block Brand Strip ---------- */

    var swatchList = [
      { name: "Electric Purple", hex: MM.PALETTE.purple },
      { name: "Acid Lime",       hex: MM.PALETTE.lime },
      { name: "Hot Pink",        hex: MM.PALETTE.pink },
      { name: "Tangerine",       hex: MM.PALETTE.tangerine },
      { name: "Deep Blue",       hex: MM.PALETTE.blue },
      { name: "Bright Yellow",   hex: MM.PALETTE.yellow },
      { name: "Ink",             hex: MM.PALETTE.ink },
      { name: "Paper",           hex: MM.PALETTE.paper }
    ];
    var paletteBar = el("div", { class: "mm-palette-bar", "aria-label": "WebWrapped 8-color brand palette" },
      swatchList.map(function (sw) {
        return el("button", {
          type: "button",
          class: "mm-swatch-btn",
          title: "Copy " + sw.name + " (" + sw.hex + ")",
          onclick: function () {
            copyText(sw.hex).then(function () { MF.ui.toast("Copied " + sw.name + " " + sw.hex, "ok"); });
          }
        }, [
          el("span", { class: "mm-swatch-chip", style: "background:" + sw.hex }),
          el("span", { class: "mm-swatch-name", text: sw.name }),
          el("span", { class: "harm-mono-code", text: sw.hex })
        ]);
      })
    );

    /* ---------- 13-Beat Storyboard Grid ---------- */

    var beatGridEl = el("div", { class: "mm-beat-grid", role: "list", "aria-label": "13-beat WebWrapped promo storyboard" });

    function jumpToBeat(idx) {
      var b = MM.BEATS[idx];
      if (!b) { return; }
      state.activeBeatIdx = idx;
      state.time = b.startTime + 0.01;
      state.lastBeatTriggered = idx;
      highlightActiveBeat();
      renderBeatInspector();
    }

    function buildBeatGrid() {
      beatGridEl.textContent = "";
      beatCards = [];
      MM.BEATS.forEach(function (b, idx) {
        var card = el("article", {
          class: "mm-beat-card" + (idx === state.activeBeatIdx ? " is-active" : ""),
          role: "listitem",
          tabIndex: 0,
          onclick: function () { jumpToBeat(idx); },
          onkeydown: function (ev) {
            if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); jumpToBeat(idx); }
          }
        }, [
          el("div", { class: "mm-beat-bar", style: "background:" + b.bgHex }, [
            el("span", { class: "mm-beat-bar-accent", style: "background:" + b.accentHex })
          ]),
          el("div", { class: "mm-beat-head" }, [
            el("span", { class: "mm-beat-title", text: b.num + " · " + b.shortTitle }),
            el("span", { class: "harm-mono-num mm-beat-time", text: b.startTime.toFixed(1) + "s · " + b.duration.toFixed(1) + "s" })
          ]),
          el("div", { class: "mm-beat-meta" }, [
            el("span", { text: b.transitionName }),
            el("span", { class: "harm-sep", "aria-hidden": "true", text: "·" }),
            el("span", { text: b.dualFps ? "60fps + 12fps Cutouts" : "60fps UI" })
          ]),
          el("div", { class: "mm-beat-vo", text: "\"" + b.voiceover + "\"" }),
          el("div", { class: "mm-beat-foot" }, [
            el("span", { class: "mm-beat-treat", text: b.treatment }),
            el("button", {
              type: "button",
              class: "btn saas-btn-xs",
              title: "Copy condensed video generator prompt for Beat " + b.num,
              onclick: function (ev) {
                ev.stopPropagation();
                copyText(b.videoGenPrompt).then(function () {
                  MF.ui.toast("Copied Beat " + b.num + " video prompt", "ok");
                });
              }
            }, ["Prompt"])
          ])
        ]);
        beatCards.push(card);
        beatGridEl.appendChild(card);
      });
    }

    function highlightActiveBeat() {
      for (var i = 0; i < beatCards.length; i++) {
        beatCards[i].classList.toggle("is-active", i === state.activeBeatIdx);
      }
    }

    /* ---------- Right Pane: Live 60fps Promo Player & Beat Inspector ---------- */

    var stageCanvas = el("canvas", { class: "mm-stage-canvas", "aria-label": "WebWrapped 60fps mixed-media promo reel player" });
    var voCaptionEl = el("div", { class: "mm-vo-caption", text: "\"" + MM.BEATS[0].voiceover + "\"" });
    var tcLabel = el("span", { class: "saas-tc", text: "00:00:00" });

    var bPlay = el("button", {
      type: "button",
      class: "btn saas-btn-sm",
      onclick: function () {
        state.playing = !state.playing;
        state.lastTick = performance.now();
        bPlay.textContent = state.playing ? "Pause" : "Play";
      }
    }, ["Pause"]);

    var bLoopBeat = el("button", {
      type: "button",
      class: "saas-seg-btn saas-sfx-btn",
      "aria-pressed": "false",
      title: "Loop only the currently selected beat",
      onclick: function () {
        state.loopSingle = !state.loopSingle;
        bLoopBeat.setAttribute("aria-pressed", String(state.loopSingle));
        bLoopBeat.textContent = state.loopSingle ? "Loop Beat" : "Full Reel";
      }
    }, ["Full Reel"]);

    var scrubRange = el("input", {
      type: "range",
      min: "0",
      max: String(MM.TOTAL_DURATION),
      step: "0.02",
      value: "0",
      class: "saas-scrub",
      "aria-label": "Promo reel timeline scrubber",
      oninput: function () {
        state.playing = false;
        bPlay.textContent = "Play";
        state.time = parseFloat(scrubRange.value) || 0;
        var hit = MM.getBeatAtTime(state.time);
        if (hit.index !== state.activeBeatIdx) {
          state.activeBeatIdx = hit.index;
          highlightActiveBeat();
          renderBeatInspector();
        }
      }
    });

    var inspectorEl = el("div", { class: "mm-inspector" });

    function renderBeatInspector() {
      inspectorEl.textContent = "";
      var b = MM.BEATS[state.activeBeatIdx] || MM.BEATS[0];
      voCaptionEl.textContent = "\"" + b.voiceover + "\"";

      inspectorEl.appendChild(el("div", { class: "harm-insp-head" }, [
        el("div", {}, [
          el("div", { class: "harm-insp-title", text: b.name }),
          el("div", { class: "harm-card-meta" }, [
            el("span", { text: b.treatment }),
            el("span", { class: "harm-sep", "aria-hidden": "true", text: "·" }),
            el("span", { class: "harm-mono-num", text: b.bgHex })
          ])
        ]),
        el("button", {
          type: "button",
          class: "btn saas-btn-sm",
          onclick: function () {
            dropBeats([b]).then(function (r) {
              if (ctx && ctx.refresh) { ctx.refresh(); }
              MF.ui.toast("Added beat " + b.num + " at " + formatTc60(b.startTime) + "." + missingFonts(r), missingFonts(r) ? "warn" : "ok");
            }).catch(function (e) { MF.ui.toast(e.message, "bad"); });
          }
        }, ["+ Drop Beat"])
      ]));

      /* AE Polish Spec */
      inspectorEl.appendChild(el("div", { class: "mm-spec-grid" }, [
        el("div", { class: "mm-spec-row" }, [
          el("span", { class: "harm-meta-dim", text: "Transition" }),
          el("span", { class: "mm-spec-val", text: b.transitionName + " (" + b.transitionClass + ")" })
        ]),
        el("div", { class: "mm-spec-row" }, [
          el("span", { class: "harm-meta-dim", text: "Frame Rate" }),
          el("span", { class: "harm-mono-num mm-spec-val", text: b.dualFps ? "60fps UI + 12fps Posterize Cutouts" : "60fps Smooth UI" })
        ]),
        el("div", { class: "mm-spec-row" }, [
          el("span", { class: "harm-meta-dim", text: "Timecode" }),
          el("span", { class: "harm-mono-num mm-spec-val", text: formatTc60(b.startTime) + " → " + formatTc60(b.startTime + b.duration) })
        ])
      ]));

      /* Condensed Video-Gen Prompt Box */
      var promptBox = el("textarea", {
        class: "mm-prompt-box",
        rows: 5,
        readOnly: true,
        "aria-label": "Condensed video generator prompt for Beat " + b.num
      });
      promptBox.value = b.videoGenPrompt;

      inspectorEl.appendChild(el("div", { class: "harm-section" }, [
        el("div", { class: "harm-insp-head" }, [
          el("span", { class: "harm-section-label", text: "Scene Prompt (Higgsfield / Runway / Kling)" }),
          el("button", {
            type: "button",
            class: "btn saas-btn-xs",
            onclick: function () {
              copyText(b.videoGenPrompt).then(function () {
                MF.ui.toast("Copied Beat " + b.num + " video-gen prompt", "ok");
              });
            }
          }, ["Copy"])
        ]),
        promptBox
      ]));
    }

    /* ---------- 60fps Animation Loop ---------- */

    function tick(now) {
      var dt = Math.min(0.1, (now - state.lastTick) / 1000);
      state.lastTick = now;

      if (state.playing) {
        if (state.loopSingle) {
          var sb = MM.BEATS[state.activeBeatIdx];
          var local = ((state.time - sb.startTime) + dt) % sb.duration;
          if (local < 0) { local = 0; }
          state.time = sb.startTime + local;
        } else {
          state.time = (state.time + dt) % MM.TOTAL_DURATION;
        }
      }

      var hit = MM.getBeatAtTime(state.time);
      if (hit.index !== state.activeBeatIdx) {
        state.activeBeatIdx = hit.index;
        highlightActiveBeat();
        renderBeatInspector();
      }
      if (state.sfx && state.playing && hit.index !== state.lastBeatTriggered) {
        state.lastBeatTriggered = hit.index;
        if (P.playSfx) { P.playSfx(hit.beat.sfxKind); }
      }

      scrubRange.value = state.time.toFixed(2);
      tcLabel.textContent = formatTc60(state.time);

      if (stageCanvas.clientWidth > 0 && P.renderMixedMedia) {
        var res = currentResolution();
        var canvasH = Math.max(190, Math.round((stageCanvas.clientWidth || 360) * 9 / 16));
        var f = MF.ui.fitCanvas(stageCanvas, canvasH);
        var c = f.ctx, W = f.w, H = f.h;
        c.fillStyle = "#07070A";
        c.fillRect(0, 0, W, H);

        var frameW = W, frameH = H;
        if (W / H > res.ratio) { frameH = H - 8; frameW = Math.round(frameH * res.ratio); }
        else { frameW = W - 8; frameH = Math.round(frameW / res.ratio); }
        var fx0 = Math.round((W - frameW) / 2), fy0 = Math.round((H - frameH) / 2);

        c.save();
        c.beginPath(); c.rect(fx0, fy0, frameW, frameH); c.clip();
        c.translate(fx0, fy0);
        P.renderMixedMedia(
          c, frameW, frameH, hit.beat.id, hit.progress, hit.localTime,
          { headline: hit.beat.headline, subcopy: hit.beat.subcopy, posterizeFps: 12 },
          {
            disableDualFps: !state.dualFps,
            grainAmount: state.grain ? 0.8 : 0,
            rgbSplit: state.rgbSplit ? 1.0 : 0
          }
        );
        c.restore();

        c.strokeStyle = "rgba(255,255,255,0.16)";
        c.lineWidth = 1;
        c.strokeRect(fx0 + 0.5, fy0 + 0.5, frameW - 1, frameH - 1);
      }

      raf = requestAnimationFrame(tick);
    }

    /* ---------- Assemble Workspace ---------- */

    var leftPane = el("section", { class: "mm-pane-left", "aria-label": "13-Beat Mixed-Media Storyboard" }, [
      el("div", { class: "harm-toolbar" }, [
        el("div", { class: "harm-toolbar-group" }, [bExportMaster, bLoadAll, bCopyPrompts, bCopyCompSpec]),
        el("div", { class: "harm-toolbar-group" }, [aspectSeg, bDualFps, bGrain, bRgb, bBeatSfx])
      ]),
      paletteBar,
      beatGridEl
    ]);

    var rightPane = el("aside", { class: "mm-pane-right saas-pane-studio", "aria-label": "Live 60fps Promo Player and Scene Prompt" }, [
      el("div", { class: "saas-stage-card" }, [
        el("div", { class: "saas-stage-head" }, [
          el("span", { class: "saas-stage-title", text: "WebWrapped · 60fps / 12fps Master" }),
          el("div", { class: "saas-stage-tools" }, [bLoopBeat])
        ]),
        stageCanvas,
        voCaptionEl,
        el("div", { class: "saas-transport" }, [bPlay, scrubRange, tcLabel])
      ]),
      inspectorEl
    ]);

    root.appendChild(el("div", { class: "mm-workspace" }, [leftPane, rightPane]));

    renderAspectSeg();
    buildBeatGrid();
    renderBeatInspector();
    raf = requestAnimationFrame(tick);

    return {
      onSelection: function () {},
      apply: exportMasterAe,
      unmount: function () { cancelAnimationFrame(raf); }
    };
  }

  MF.modules = MF.modules || [];
  MF.modules.push({ id: "reel", label: "Promo Reel", mount: mount });
})(window.MF);
