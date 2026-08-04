/* =====================================================================
   UI
   General overlay helpers used inside levels:
     - toast messages (top-centre)
     - floating interact prompt (world space)
     - minimap (top-right)
     - HUD inventory bar (bottom-left)
     - the pause menu with settings sliders

   The main Prompt 9 HUD (health, points, timer, objective) is rendered by
   HUDManager. All elements here use scrollFactor(0) so they stay fixed to
   the screen while the camera follows the player.
   ===================================================================== */

import GameState from "./GameState.js";
import AudioManager from "./AudioManager.js";
import { PALETTE as C } from "./Utilities.js";
import { FONT, makeButton, Slider, makeToggle } from "./Widgets.js";
import { ITEMS } from "./Item.js";

const WORLD_DEFAULT = { w: 3200, h: 2000 };

export default class UI {
  constructor(scene) {
    this.scene = scene;
    this.w = scene.scale.width;
    this.h = scene.scale.height;
    this.large = GameState.settings.largeText ? 1.25 : 1;
    this.worldSize = WORLD_DEFAULT;
    this.toastTween = null;
    this.pauseShown = false;
  }

  setWorldSize(w, h) {
    this.worldSize = { w, h };
  }

  fs(n) {
    return Math.round(n * this.large);
  }

  // ==================================================================
  // HUD (non-HUDManager elements)
  // ==================================================================
  buildHUD() {
    const s = this.scene;

    const txt = (x, y, str, size, color) => {
      return s.add
        .text(x, y, str, { fontFamily: FONT, fontSize: this.fs(size), color })
        .setScrollFactor(0)
        .setDepth(210);
    };

    // ---------------- Inventory bar (bottom-left) ----------------
    this.inventoryPanel = s.add.container(12, this.h - 56).setScrollFactor(0).setDepth(205);

    // ---------------- Minimap ----------------
    // Placed below the current-tool chip (which occupies the top-right corner).
    this.minimap = s.add.graphics().setScrollFactor(0).setDepth(205);
    this.minimapX = this.w - 165;
    this.minimapY = 104;

    // ---------------- Toast ----------------
    this.toastText = txt(0, 70, "", 20, "#f7f1e3").setOrigin(0.5, 0);
    this.toastText.setAlpha(0);
    this.toastText.setX(this.w / 2);

    // ---------------- Floating prompt (world space) ----------------
    this.promptText = s.add
      .text(0, 0, "", { fontFamily: FONT, fontSize: this.fs(16), color: "#ffffff", stroke: "#000000", strokeThickness: 3 })
      .setDepth(300);
    this.promptText.setVisible(false);
    this.promptTimer = 0;

    this._updateInventory();
    this._drawMinimap(this.scene.player ? this.scene.player.x : 0, this.scene.player ? this.scene.player.y : 0);
  }

  _updateInventory() {
    this.inventoryPanel.removeAll(true);
    // Render only items we know about (safe against old saves with
    // texture-name keys from before the item registry existed).
    const entries = Object.entries(GameState.inventory)
      .filter(([id, n]) => n > 0 && ITEMS[id]);
    if (entries.length === 0) return;
    const bg = this.scene.add.graphics();
    bg.fillStyle(0x15302a, 0.72);
    bg.fillRoundedRect(0, 0, entries.length * 34 + 12, 40, 10);
    this.inventoryPanel.add(bg);
    entries.forEach(([id, n], i) => {
      const icon = this.scene.add.image(20 + i * 34, 20, ITEMS[id].icon).setScale(0.7);
      const num = this.scene.add
        .text(20 + i * 34 + 9, 27, `x${n}`, { fontFamily: FONT, fontSize: this.fs(11), color: "#ffffff" })
        .setOrigin(0.5, 0.5);
      this.inventoryPanel.add([icon, num]);
    });
  }

  _drawMinimap(px, py) {
    const g = this.minimap;
    const size = 145;
    g.clear();
    g.fillStyle(0x15302a, 0.78);
    g.fillRoundedRect(this.minimapX, this.minimapY, size, size, 8);
    g.lineStyle(1, 0x7cc98a, 0.5);
    g.strokeRoundedRect(this.minimapX, this.minimapY, size, size, 8);

    const sx = this.worldSize.w > 0 ? size / this.worldSize.w : 0;
    const sy = this.worldSize.h > 0 ? size / this.worldSize.h : 0;
    // Player dot
    g.fillStyle(0x7cc98a, 1);
    g.fillCircle(this.minimapX + px * sx, this.minimapY + py * sy, 4);
    // Objective markers
    if (this.scene.interactables) {
      g.fillStyle(0xf2d53f, 0.9);
      this.scene.interactables.forEach((it) => {
        if (!it.sprite || !it.sprite.active) return;
        g.fillCircle(this.minimapX + it.sprite.x * sx, this.minimapY + it.sprite.y * sy, 2);
      });
    }
  }

  updateMinimap(px, py) {
    this._drawMinimap(px, py);
  }

  /** Show a short, fading toast message near the top of the screen. */
  toast(message, color = "#f7f1e3", dur = 2200) {
    this.toastText.setText(message);
    this.toastText.setColor(color);
    if (this.toastTween) this.toastTween.stop();
    this.toastText.setAlpha(1);
    this.toastTween = this.scene.tweens.add({
      targets: this.toastText,
      alpha: 0,
      delay: dur,
      duration: 500,
    });
  }

  /** Move the floating "Press SPACE" prompt above a world position. */
  showPrompt(worldX, worldY, message = "Press SPACE") {
    this.promptText.setText(message);
    this.promptText.setPosition(worldX, worldY - 34);
    this.promptText.setVisible(true);
    this.promptTimer = 1.0;
  }

  hidePrompt() {
    if (this.promptTimer <= 0) this.promptText.setVisible(false);
  }

  /** Immediately remove the prompt (used when a target leaves range). */
  forceHidePrompt() {
    this.promptTimer = 0;
    this.promptText.setVisible(false);
  }

  updatePrompt(delta) {
    if (this.promptTimer > 0) {
      this.promptTimer -= delta / 1000;
      if (this.promptTimer <= 0) this.promptText.setVisible(false);
    }
  }

  // ==================================================================
  // Pause menu + settings
  // ==================================================================
  showPauseMenu(handlers) {
    if (this.pauseShown) return;
    this.pauseShown = true;
    const s = this.scene;
    this.pauseLayer = s.add.container(0, 0).setScrollFactor(0).setDepth(400);

    const dim = s.add.graphics();
    dim.fillStyle(0x000000, 0.6);
    dim.fillRect(0, 0, this.w, this.h);
    this.pauseLayer.add(dim);

    const panel = s.add.graphics();
    panel.fillStyle(0x15302a, 0.95);
    panel.fillRoundedRect(this.w / 2 - 190, 40, 380, this.h - 120, 14);
    panel.lineStyle(2, C.greenLight, 0.8);
    panel.strokeRoundedRect(this.w / 2 - 190, 40, 380, this.h - 120, 14);
    this.pauseLayer.add(panel);

    const title = s.add
      .text(this.w / 2, 62, "PAUSED", { fontFamily: FONT, fontSize: this.fs(30), color: "#f2d53f" })
      .setOrigin(0.5, 0);
    this.pauseLayer.add(title);

    const buttons = [
      { label: "Resume", cb: handlers.resume },
      { label: "Restart Level", cb: handlers.restart },
      { label: "Settings", cb: () => this._toggleSettings(handlers) },
      { label: "How to Play", cb: handlers.howto },
      { label: "Main Menu", cb: handlers.quit },
    ];
    buttons.forEach((b, i) => {
      const btn = makeButton(this.scene, this.w / 2, 120 + i * 52, b.label, b.cb, {
        w: 240,
        h: 40,
        large: this.large,
      });
      this.pauseLayer.add(btn);
    });
  }

  _toggleSettings(handlers) {
    if (this.settingsShown) {
      this.settingsShown = false;
      if (this.settingsLayer) this.settingsLayer.destroy(true);
      return;
    }
    this.settingsShown = true;
    const s = this.scene;
    this.settingsLayer = s.add.container(0, 0).setScrollFactor(0).setDepth(410);
    const panel = s.add.graphics();
    panel.fillStyle(0x0e1f1a, 0.98);
    panel.fillRoundedRect(this.w / 2 - 240, 40, 480, this.h - 110, 14);
    panel.lineStyle(2, C.greenLight, 0.8);
    panel.strokeRoundedRect(this.w / 2 - 240, 40, 480, this.h - 110, 14);
    this.settingsLayer.add(panel);

    const title = s.add
      .text(this.w / 2, 62, "SETTINGS", { fontFamily: FONT, fontSize: this.fs(28), color: "#f2d53f" })
      .setOrigin(0.5, 0);
    this.settingsLayer.add(title);

    let y = 110;
    const mkLabel = (text) => {
      const t = s.add.text(this.w / 2 - 210, y, text, { fontFamily: FONT, fontSize: this.fs(18), color: "#f7f1e3" });
      this.settingsLayer.add(t);
      return t;
    };
    const mkSlider = (key, startVal) => {
      mkLabel(key === "music" ? "Music Volume" : "Sound Effects");
      const slider = new Slider(s, this.w / 2, y + 34, 300, startVal, (v) => {
        GameState.applySettings({ [key]: v });
        AudioManager.applyVolumes();
      });
      this.settingsLayer.add(slider.container);
      y += 72;
    };

    mkSlider("music", GameState.settings.music);
    mkSlider("sfx", GameState.settings.sfx);

    // Toggles
    const toggles = [
      { label: "Fullscreen", key: "fullscreen" },
      { label: "Large Text", key: "largeText" },
      { label: "High Contrast", key: "highContrast" },
    ];
    toggles.forEach((t) => {
      mkLabel(t.label);
      const on = !!GameState.settings[t.key];
      const box = makeToggle(this.scene, this.w / 2 + 150, y + 12, on, (val) => {
        GameState.applySettings({ [t.key]: val });
        if (t.key === "largeText") document.body.classList.toggle("large-text", val);
        if (t.key === "fullscreen") {
          if (val) s.scale.startFullscreen();
          else s.scale.stopFullscreen();
        }
        handlers.onSettingsChanged && handlers.onSettingsChanged();
      });
      this.settingsLayer.add(box);
      y += 48;
    });

    const close = makeButton(this.scene, this.w / 2, y + 20, "Close", () => this._toggleSettings(handlers), {
      w: 180,
      h: 38,
      large: this.large,
    });
    this.settingsLayer.add(close);
  }

  hidePauseMenu() {
    this.pauseShown = false;
    if (this.pauseLayer) this.pauseLayer.destroy(true);
    this.pauseLayer = null;
    if (this.settingsLayer) this.settingsLayer.destroy(true);
    this.settingsLayer = null;
    this.settingsShown = false;
  }
}
