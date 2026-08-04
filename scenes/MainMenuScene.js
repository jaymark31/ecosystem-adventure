/* =====================================================================
   MainMenuScene
   Title screen with an animated nature background, the daily tip, and the
   main navigation (Play / Continue / Info / Eco Library / Settings / Exit).
   Keyboard navigation is supported (Arrow keys + Enter).
   ===================================================================== */

import GameState from "../scripts/GameState.js";
import SaveManager from "../scripts/SaveManager.js";
import AudioManager from "../scripts/AudioManager.js";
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
    this.focusIndex = 0;
    this._setFocus(0, this.buttons);

    this.events.once("shutdown", () => {
      this.keyboard.removeAllListeners("keydown-UP");
      this.keyboard.removeAllListeners("keydown-W");
      this.keyboard.removeAllListeners("keydown-DOWN");
      this.keyboard.removeAllListeners("keydown-S");
      this.keyboard.removeAllListeners("keydown-ENTER");
      this.keyboard.removeAllListeners("keydown-SPACE");
    });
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
    make("©  Credits", () => this._go("credits"));
    make("✕  Exit", () => this._exit());

    const hasCheck = !!SaveManager.loadCheckpoint();
    if (!hasCheck) {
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
    if (!GameState.hasSeenStory) {
      this.scene.start("Story");
    } else {
      this.scene.start("LevelSelect");
    }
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

    const panel = makePanel(this, w / 2, h / 2, 460, 430, { fill: 0x15302a, alpha: 0.97, stroke: C.greenLight });
    this.settingsLayer.add(panel);

    this.settingsLayer.add(
      this.add
        .text(w / 2, h / 2 - 188, "SETTINGS", {
          fontFamily: FONT,
          fontSize: 30,
          color: "#f2d53f",
        })
        .setOrigin(0.5)
    );

    let y = h / 2 - 120;
    const label = (txt) =>
      this.settingsLayer.add(
        this.add.text(w / 2 - 200, y, txt, { fontFamily: FONT, fontSize: 18, color: "#f7f1e3" }).setOrigin(0, 0.5)
      );

    label("Music Volume");
    const music = new Slider(this, w / 2 + 20, y + 34, 320, GameState.settings.music, (v) => {
      GameState.applySettings({ music: v });
      AudioManager.applyVolumes();
    });
    this.settingsLayer.add(music.container);
    y += 78;

    label("Sound Effects");
    const sfx = new Slider(this, w / 2 + 20, y + 34, 320, GameState.settings.sfx, (v) => {
      GameState.applySettings({ sfx: v });
      AudioManager.applyVolumes();
    });
    this.settingsLayer.add(sfx.container);
    y += 78;

    const toggles = [
      { label: "Fullscreen", key: "fullscreen" },
      { label: "Large Text", key: "largeText" },
      { label: "High Contrast", key: "highContrast" },
    ];
    toggles.forEach((t) => {
      label(t.label);
      const tg = makeToggle(this, w / 2 + 170, y + 8, !!GameState.settings[t.key], (val) => {
        GameState.applySettings({ [t.key]: val });
        if (t.key === "largeText") document.body.classList.toggle("large-text", val);
        if (t.key === "fullscreen") {
          if (val) this.scale.startFullscreen();
          else this.scale.stopFullscreen();
        }
      });
      this.settingsLayer.add(tg);
      y += 52;
    });

    const close = makeButton(this, w / 2, y + 34, "Done", () => this._toggleSettings(), {
      w: 180,
      h: 40,
      large: GameState.settings.largeText ? 1.25 : 1,
    });
    this.settingsLayer.add(close);
  }
}
