/* =====================================================================
   MainMenuScene
   Title screen with an animated nature background, the daily tip, and the
   main navigation (Play / Continue / Info / Eco Library / Settings / Exit).
   Keyboard navigation is supported (Arrow keys + Enter).
   ===================================================================== */

import GameState from "../scripts/GameState.js";
import SaveManager from "../scripts/SaveManager.js";
import AudioManager from "../scripts/AudioManager.js";
import FullscreenManager from "../scripts/FullscreenManager.js";
import { PALETTE as C, choose, FACTS, GAME_VERSION } from "../scripts/Utilities.js";
import { FONT, makeButton, makePanel, Slider, makeToggle } from "../scripts/Widgets.js";

export default class MainMenuScene extends Phaser.Scene {
  constructor() {
    super({ key: "MainMenu" });
  }

  create() {
    this.cameras.main.fadeIn(500);
    AudioManager.unlock();
    AudioManager.ambience("forest");
    AudioManager.music("menu");

    this._buildBackground();
    this._buildTitle();
    this._buildButtons();
    this._buildFullscreenButton();

    // First interaction unlocks audio fully (some browsers defer).
    this.input.once("pointerdown", () => AudioManager.unlock());

    // Keyboard navigation
    this.keyboard = this.input.keyboard;
    this.keyboard.on("keydown-UP", () => this._nav(-1));
    this.keyboard.on("keydown-W", () => this._nav(-1));
    this.keyboard.on("keydown-DOWN", () => this._nav(1));
    this.keyboard.on("keydown-S", () => this._nav(1));
    this.keyboard.on("keydown-ENTER", () => this._activate());
    this.keyboard.on("keydown-SPACE", () => this._activate());
    this.keyboard.on("keydown-F", () => FullscreenManager.toggleFullscreen());
    this.focusIndex = 0;
    this._setFocus(0, this.buttons);

    // Keep the corner button + settings toggle in sync with the real
    // browser fullscreen state (ESC / F can change it behind our back).
    this._onFsChange = (e) => {
      const on = e.detail.fullscreen;
      this.fsBtn._label.setText(on ? "⛶  Exit Fullscreen" : "⛶  Fullscreen");
      if (this.fsToggle) this.fsToggle.setValue(on);
    };
    window.addEventListener("ec:fullscreenchange", this._onFsChange);

    this.events.once("shutdown", () => {
      this.keyboard.removeAllListeners("keydown-UP");
      this.keyboard.removeAllListeners("keydown-W");
      this.keyboard.removeAllListeners("keydown-DOWN");
      this.keyboard.removeAllListeners("keydown-S");
      this.keyboard.removeAllListeners("keydown-ENTER");
      this.keyboard.removeAllListeners("keydown-SPACE");
      this.keyboard.removeAllListeners("keydown-F");
      if (this._onFsChange) window.removeEventListener("ec:fullscreenchange", this._onFsChange);
    });
  }

  /** Compact fullscreen toggle pinned to the top-right of the menu. */
  _buildFullscreenButton() {
    const w = this.scale.width;
    const btn = makeButton(this, w - 86, 40, "⛶  Fullscreen", () => FullscreenManager.toggleFullscreen(), {
      w: 150,
      h: 34,
      large: 1,
      fontSize: 13,
    });
    btn.setDepth(500);
    this.fsBtn = btn;
  }

  // ==================================================================
  // Background
  // ==================================================================
  _buildBackground() {
    const w = this.scale.width;
    const h = this.scale.height;

    // Sky
    const sky = this.add.graphics();
    sky.fillGradientStyle(0x8fd3e8, 0x8fd3e8, 0xdff3f7, 0xdff3f7, 1);
    sky.fillRect(0, 0, w, h);

    // Sun
    const sun = this.add.graphics();
    sun.fillStyle(0xf2d53f, 0.9);
    sun.fillCircle(w - 130, 90, 44);
    sun.fillStyle(0xfff3b0, 0.35);
    sun.fillCircle(w - 130, 90, 70);
    this.tweens.add({ targets: sun, scaleX: 1.05, scaleY: 1.05, duration: 2200, yoyo: true, repeat: -1 });

    // Drifting clouds
    this.clouds = [];
    for (let i = 0; i < 3; i++) {
      const c = this.add.image(-100 - i * 150, 60 + i * 55, "cloud_deco").setAlpha(0.85);
      const speed = 18 + i * 7;
      this.clouds.push(c);
      this.tweens.add({
        targets: c,
        x: w + 160,
        duration: (w + 260) * (1 / speed) * 50,
        repeat: -1,
        delay: i * 900,
      });
    }

    // Rolling hills (two layers)
    const hillsFar = this.add.graphics();
    hillsFar.fillStyle(0x7cc98a, 0.9);
    hillsFar.fillEllipse(200, h + 60, 700, 260);
    hillsFar.fillEllipse(760, h + 90, 760, 300);
    const hillsNear = this.add.graphics();
    hillsNear.fillStyle(0x3d8a52, 1);
    hillsNear.fillEllipse(90, h + 80, 800, 320);
    hillsNear.fillEllipse(820, h + 60, 760, 300);

    // Silhouette trees
    const trees = this.add.graphics();
    trees.fillStyle(0x2e6b3a, 1);
    [60, 120, 250, 700, 830, 900].forEach((x) => {
      trees.fillRect(x, h - 150, 10, 60);
      trees.fillEllipse(x + 5, h - 150, 46, 36);
    });

    // Falling leaves
    this.add
      .particles(0, 0, "leaf_particle", {
        x: { min: 0, max: w },
        y: -20,
        lifespan: 14000,
        speedY: { min: 25, max: 70 },
        speedX: { min: -25, max: 15 },
        scale: { start: 0.9, end: 0.35 },
        alpha: { start: 0.9, end: 0.15 },
        frequency: 260,
      })
      .setDepth(2);
  }

  _buildTitle() {
    const w = this.scale.width;
    this.add
      .text(w / 2, 92, "ECOSYSTEM ADVENTURE", {
        fontFamily: FONT,
        fontSize: 52,
        color: "#ffffff",
        stroke: "#15302a",
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setShadow(2, 4, "rgba(0,0,0,0.4)", 4);
    this.add
      .text(w / 2, 138, "SAVE OUR PLANET", {
        fontFamily: FONT,
        fontSize: 30,
        color: "#f2d53f",
        stroke: "#15302a",
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    this.add
      .text(w / 2, 168, "People and the Earth's Ecosystem", {
        fontFamily: FONT,
        fontSize: 15,
        color: "#ffffff",
        stroke: "#15302a",
        strokeThickness: 4,
      })
      .setOrigin(0.5);
  }

  _buildButtons() {
    const w = this.scale.width;
    const cx = w / 2;
    let y = 210;
    const gap = 50;
    const make = (label, cb, opts) => {
      const btn = makeButton(this, cx, y, label, cb, { w: 250, h: 42, large: GameState.settings.largeText ? 1.25 : 1.1, ...opts });
      this.buttons.push(btn);
      y += gap;
      return btn;
    };

    this.buttons = [];

    make("▶  Play", () => this._play());
    make("↻  Continue", () => this._continue());
    make("?  How to Play", () => this._go("howtoplay"));
    make("★  Learning Objectives", () => this._go("objectives"));
    make("📖  Eco Library", () => this._go("library"));
    make("⚙  Settings", () => this._toggleSettings());
    make("🎓  Presentation Mode", () => this._presentationToggle(), GameState.presentationMode ? { color: C.green, stroke: C.yellow } : {});
    make("©  Credits", () => this._go("credits"));
    make("✕  Exit", () => this._exit());

    const hasCheck = !!SaveManager.loadCheckpoint();
    if (!hasCheck || GameState.presentationMode) {
      this.buttons[1]._setHover(false);
      this.buttons[1].setAlpha(0.55);
      this.buttons[1].disableInteractive();
    }

    this.add
      .text(w / 2, this.scale.height - 16, "Tip of the day: " + choose(FACTS), {
        fontFamily: FONT,
        fontSize: 13,
        color: "#ffffff",
        wordWrap: { width: 620 },
        align: "center",
        stroke: "#15302a",
        strokeThickness: 3,
      })
      .setOrigin(0.5, 1);

    this.add
      .text(w / 2, this.scale.height - 6, `v${GAME_VERSION}`, {
        fontFamily: FONT,
        fontSize: 10,
        color: "#ffffff",
      })
      .setOrigin(0.5, 1);
  }

  _buildTip() {
    // Tip text is drawn inside _buildButtons (bottom of screen).
  }

  // ==================================================================
  // Navigation
  // ==================================================================
  _play() {
    AudioManager.sfx("click");
    SaveManager.clearCheckpoint();
    if (!GameState.hasSeenStory && !GameState.presentationMode) {
      this.scene.start("Story");
    } else {
      this.scene.start("LevelSelect");
    }
  }

  // ==================================================================
  // Presentation Mode
  // ==================================================================
  _presentationToggle() {
    if (GameState.presentationMode) this._exitPresentation();
    else this._enterPresentation();
  }

  _enterPresentation() {
    GameState.presentationMode = true;
    GameState.resetRun();
    SaveManager.clearCheckpoint();
    AudioManager.sfx("levelup");
    this.scene.start("LevelSelect");
  }

  _exitPresentation() {
    GameState.presentationMode = false;
    // Restore the real (non-presentation) progress into memory.
    SaveManager.load();
    AudioManager.sfx("click");
    this.scene.start("MainMenu");
  }

  _continue() {
    const cp = SaveManager.loadCheckpoint();
    if (!cp || !cp.sceneKey) {
      AudioManager.sfx("quiz_bad");
      this._toast("No saved checkpoint found. Start a new game!");
      return;
    }
    AudioManager.sfx("click");
    this.scene.start(cp.sceneKey, { resume: true });
  }

  _go(mode) {
    AudioManager.sfx("click");
    this.scene.start("Info", { mode });
  }

  _exit() {
    AudioManager.sfx("click");
    try {
      window.close();
    } catch (e) {
      /* fall through */
    }
    this._toast("Please close this browser tab to exit the game.");
  }

  _nav(dir) {
    const list = this.buttons.filter((b) => b.active && b.input && b.input.enabled);
    if (!list.length) return;
    const idx = (this.focusIndex + dir + list.length) % list.length;
    this._setFocus(idx, list);
  }

  _setFocus(i, list) {
    this.focusIndex = i;
    list.forEach((b, idx) => b._setFocused(idx === i));
    AudioManager.sfx("hover");
  }

  _activate() {
    const list = this.buttons.filter((b) => b.active && b.input && b.input.enabled);
    const b = list[this.focusIndex % list.length];
    if (b) {
      AudioManager.sfx("click");
      // Re-invoke the button's click by emitting pointerdown.
      b.emit("pointerdown");
    }
  }

  _toast(msg) {
    const txt = this.add
      .text(this.scale.width / 2, 196, msg, {
        fontFamily: FONT,
        fontSize: 15,
        color: "#ffd2d2",
        stroke: "#15302a",
        strokeThickness: 4,
        align: "center",
      })
      .setOrigin(0.5)
      .setDepth(500)
      .setAlpha(1);
    this.time.delayedCall(2200, () => txt.destroy());
  }

  // ==================================================================
  // Settings overlay
  // ==================================================================
  _toggleSettings() {
    if (this.settingsLayer) {
      this.settingsLayer.destroy(true);
      this.settingsLayer = null;
      return;
    }
    const s = this;
    const w = this.scale.width;
    const h = this.scale.height;
    this.settingsLayer = this.add.container(0, 0).setDepth(600);
    const dim = this.add.graphics();
    dim.fillStyle(0x000000, 0.6);
    dim.fillRect(0, 0, w, h);
    this.settingsLayer.add(dim);

    const panel = makePanel(this, w / 2, h / 2, 520, 560, { fill: 0x15302a, alpha: 0.97, stroke: C.greenLight });
    this.settingsLayer.add(panel);

    this.settingsLayer.add(
      this.add
        .text(w / 2, 46, "SETTINGS", {
          fontFamily: FONT,
          fontSize: 30,
          color: "#f2d53f",
        })
        .setOrigin(0.5)
    );

    let y = 96;
    const label = (txt) =>
      this.settingsLayer.add(
        this.add.text(w / 2 - 220, y, txt, { fontFamily: FONT, fontSize: 18, color: "#f7f1e3" }).setOrigin(0, 0.5)
      );
    const addSlider = (txt, key) => {
      label(txt);
      const slider = new Slider(this, w / 2 + 20, y + 32, 320, GameState.settings[key], (v) => {
        GameState.applySettings({ [key]: v });
        AudioManager.applyVolumes();
        SaveManager.save();
      });
      this.settingsLayer.add(slider.container);
      y += 62;
    };

    addSlider("Master Volume", "masterVolume");
    addSlider("Music Volume", "music");
    addSlider("Sound Effects", "sfx");

    label("Graphics Quality");
    ["low", "medium", "high"].forEach((q, i) => {
      const active = (GameState.settings.graphicsQuality || "high") === q;
      const btn = makeButton(this, w / 2 - 115 + i * 120, y + 30, q[0].toUpperCase() + q.slice(1), () => {
        GameState.applySettings({ graphicsQuality: q, graphicsAuto: false });
        if (window.applyGameAccessibility) window.applyGameAccessibility();
        this._rebuildSettings();
      }, {
        w: 104,
        h: 30,
        large: 1,
        fontSize: 13,
        color: active ? C.green : C.greenDark,
        stroke: active ? C.yellow : 0x555555,
      });
      this.settingsLayer.add(btn);
    });
    y += 58;

    // Toggles in two columns to keep the panel compact.
    const rows = [
      ["Fullscreen", "fullscreen", 0],
      ["Large Text", "largeText", 1],
      ["High Contrast", "highContrast", 0],
      ["Colorblind Palette", "colorBlind", 1],
      ["Reduced Motion", "reducedMotion", 0],
      ["Subtitles", "subtitles", 1],
    ];
    const colX = [w / 2 - 220, w / 2 + 10];
    rows.forEach(([txt, key, col]) => {
      this.settingsLayer.add(
        this.add.text(colX[col], y + 6, txt, { fontFamily: FONT, fontSize: 15, color: "#f7f1e3" }).setOrigin(0, 0.5)
      );
      const initial = key === "fullscreen" ? FullscreenManager.isFullscreenActive() : !!GameState.settings[key];
      const tg = makeToggle(this, colX[col] + 175, y + 6, initial, (val) => {
        if (key === "fullscreen") {
          // Let the FullscreenManager drive the real API call; the native
          // fullscreenchange event keeps GameState + this toggle in sync.
          FullscreenManager.toggleFullscreen();
          SaveManager.save();
          return;
        }
        GameState.applySettings({ [key]: val });
        if (window.applyGameAccessibility) window.applyGameAccessibility();
        SaveManager.save();
      });
      this.settingsLayer.add(tg);
      if (key === "fullscreen") this.fsToggle = tg;
      y += 46;
    });

    const done = makeButton(this, w / 2 - 100, y + 26, "Done", () => this._toggleSettings(), {
      w: 170,
      h: 40,
      large: GameState.settings.largeText ? 1.25 : 1,
    });
    this.settingsLayer.add(done);

    const reset = makeButton(this, w / 2 + 100, y + 26, "Reset Progress", () => this._confirmReset(), {
      w: 190,
      h: 40,
      large: GameState.settings.largeText ? 1.25 : 1,
      color: C.greenDark,
    });
    this.settingsLayer.add(reset);
  }

  /** Re-open the settings panel (after graphics-quality changes). */
  _rebuildSettings() {
    if (this.settingsLayer) {
      this.settingsLayer.destroy(true);
      this.settingsLayer = null;
    }
    this._toggleSettings();
  }

  /** Ask for confirmation before wiping all progress. */
  _confirmReset() {
    const w = this.scale.width;
    const h = this.scale.height;
    this.confirmLayer = this.add.container(0, 0).setDepth(650);
    const dim = this.add.graphics();
    dim.fillStyle(0x000000, 0.75);
    dim.fillRect(0, 0, w, h);
    this.confirmLayer.add(dim);

    makePanel(this, w / 2, h / 2, 460, 210, { fill: 0x15302a, alpha: 0.98, stroke: 0xd94f4f });
    this.confirmLayer.add(
      this.add
        .text(w / 2, h / 2 - 70, "Reset all progress?", {
          fontFamily: FONT,
          fontSize: 24,
          color: "#f2d53f",
        })
        .setOrigin(0.5)
    );
    this.confirmLayer.add(
      this.add
        .text(w / 2, h / 2 - 32, "This permanently wipes your levels, points, " + "\nachievements and settings. This cannot be undone!", {
          fontFamily: FONT,
          fontSize: 14,
          color: "#ffd2d2",
          align: "center",
          wordWrap: { width: 420 },
        })
        .setOrigin(0.5, 0)
    );

    const cancel = makeButton(this, w / 2 - 105, h / 2 + 60, "Cancel", () => {
      this.confirmLayer.destroy(true);
      this.confirmLayer = null;
    }, { w: 170, h: 42, large: GameState.settings.largeText ? 1.25 : 1 });
    this.confirmLayer.add(cancel);

    const yes = makeButton(this, w / 2 + 105, h / 2 + 60, "Yes, Reset", () => {
      SaveManager.clearSave();
      GameState.resetProgress();
      SaveManager.save();
      AudioManager.sfx("damage");
      if (this.settingsLayer) {
        this.settingsLayer.destroy(true);
        this.settingsLayer = null;
      }
      this.confirmLayer.destroy(true);
      this.confirmLayer = null;
      this._toast("Progress reset. Enjoy your new journey!");
      this.scene.restart();
    }, { w: 170, h: 42, large: GameState.settings.largeText ? 1.25 : 1, color: 0x8a3a3a });
    this.confirmLayer.add(yes);
  }
}
