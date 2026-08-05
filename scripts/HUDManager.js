/* =====================================================================
   HUDManager
   The Prompt 9 in-game HUD. Renders a fixed (scrollFactor 0) overlay with:

     - top-left:    level name · mission progress bar · eco points
     - top-right:   animated Eco Health bar (Red/Yellow/Green) · energy ·
                    current tool · "I" inventory hint
     - bottom-left: active objective
     - bottom-right: MM:SS timer · ESC pause hint

   Also provides the floating score texts (rise + fade + auto-remove),
   slide-in milestone notifications and the combo indicator. All visuals
   are rebuilt each level so replays start from a clean HUD.
   ===================================================================== */

import GameState from "./GameState.js";
import AudioManager from "./AudioManager.js";
import { PALETTE as C, formatTime, formatNumber, clamp } from "./Utilities.js";
import { HEALTH_TIERS } from "./EcosystemHealthManager.js";
import { FONT } from "./Widgets.js";

const BAR_W = 210;
const BAR_H = 13;

export default class HUDManager {
  /**
   * @param {Phaser.Scene} scene
   * @param {object} opts { mission: MissionManager|null, timeLimit: number }
   */
  constructor(scene, opts = {}) {
    this.scene = scene;
    this.mission = opts.mission || null;
    this.large = GameState.settings.largeText ? 1.25 : 1;
    this.w = scene.scale.width;
    this.h = scene.scale.height;
    this.timeLimit = opts.timeLimit !== undefined ? opts.timeLimit : 900;
    this.healthLabel = opts.healthLabel || "ECO HEALTH";
    this._displayHealth = GameState.ecoHealth;
    this._displayEnergy = GameState.energy;
    this._healthTier = null;
    this._lastBarDraw = -1;
    this._lastEnergyDraw = -1;
    this._lastProgress = -1;
    this._comboTimer = 0;
    this._milestoneQueue = [];

    this._build();
  }

  fs(n) {
    return Math.round(n * this.large);
  }

  // ==================================================================
  // Construction
  // ==================================================================
  _build() {
    const s = this.scene;
    const lvl = GameState.currentLevel;
    const touch = GameState.touch;

    // ---- Top bar ---------------------------------------------------
    this.topBar = s.add.graphics().setScrollFactor(0).setDepth(200);
    this.topBar.fillStyle(0x15302a, 0.82);
    this.topBar.fillRoundedRect(0, 0, this.w, 56, 0);

    const txt = (x, y, str, size, color, align = "left") => {
      const t = s.add
        .text(x, y, str, {
          fontFamily: FONT,
          fontSize: this.fs(size),
          color,
          align,
        })
        .setScrollFactor(0)
        .setDepth(201);
      if (align === "right") t.setOrigin(1, 0);
      return t;
    };

    // Left cluster: level name, eco points, mission progress.
    this.levelTitle = txt(14, 8, lvl ? `${lvl.order}. ${lvl.title}` : "", 13, "#f2d53f");
    s.add.image(16, 27, "star").setScrollFactor(0).setDepth(201).setScale(0.6);
    this.pointsText = txt(32, 19, "0 pts", 13, "#ffffff");
    this.progressBar = s.add.graphics().setScrollFactor(0).setDepth(201);
    this.progressText = txt(150, 40, "0%", 12, "#7cc98a");

    // Right cluster: health + energy bars, tool, inventory hint.
    const rightX = 600;
    txt(rightX, 7, this.healthLabel, 11, "#a8d5ba");
    this.healthBg = s.add.graphics().setScrollFactor(0).setDepth(201);
    this.healthFill = s.add.graphics().setScrollFactor(0).setDepth(202);
    this.healthText = txt(rightX + BAR_W / 2, 16, "50%", 12, "#ffffff");

    this.energyBg = s.add.graphics().setScrollFactor(0).setDepth(201);
    this.energyFill = s.add.graphics().setScrollFactor(0).setDepth(202);
    s.add.image(rightX - 9, 46, "bolt").setScrollFactor(0).setDepth(201).setScale(0.55);

    this.toolText = txt(this.w - 12, 9, "", 11, "#cfe3d8", "right");
    this.invHint = txt(this.w - 12, 40, touch ? "🎒 Inventory" : "Press I — Inventory", 11, "#a8d5ba", "right");

    this._drawHealthBar(true);
    this._drawEnergyBar(true);

    // ---- Bottom-left: active objective -----------------------------
    this.objectiveBg = s.add.graphics().setScrollFactor(0).setDepth(205);
    this.objectiveText = s.add
      .text(24, 0, "", { fontFamily: FONT, fontSize: this.fs(13), color: "#f7f1e3" })
      .setScrollFactor(0)
      .setDepth(206)
      .setOrigin(0, 0.5);
    this.objectiveLayer = s.add.container(12, this.h - (touch ? 148 : 24)).setScrollFactor(0).setDepth(206);
    this.objectiveLayer.add([this.objectiveBg, this.objectiveText]);
    this._updateObjective();

    // ---- Bottom-right: timer + pause hint --------------------------
    // On touch devices the timer moves up and the keyboard hint is hidden
    // so the on-screen Action/Inventory buttons stay clear of the HUD.
    this.timerText = txt(this.w - 12, this.h - (touch ? 118 : 34), "15:00", 26, "#ffffff", "right");
    const pauseHint = s.add
      .text(this.w - 12, this.h - 8, touch ? "⏸ Pause" : "ESC — Pause", { fontFamily: FONT, fontSize: this.fs(11), color: "#a8d5ba" })
      .setOrigin(1, 0.5)
      .setScrollFactor(0)
      .setDepth(206);
    if (touch) pauseHint.setVisible(false);

    // ---- Combo indicator (hidden until active) ---------------------
    this.comboText = s.add
      .text(this.w / 2, 98, "", {
        fontFamily: FONT,
        fontSize: this.fs(22),
        color: "#f2d53f",
        stroke: "#15302a",
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(260)
      .setAlpha(0);

    // ---- Milestone notification layer (right slide-in) -------------
    this.milestoneLayer = s.add.container(this.w + 20, 70).setScrollFactor(0).setDepth(250);
    this.milestoneLayer.setVisible(false);

    if (this.mission) {
      this._missionOff = this.mission.on("progress", () => this._updateObjective());
      this._missionDoneOff = this.mission.on("mission-complete", () => this._updateObjective());
    }
  }

  // ==================================================================
  // Bars
  // ==================================================================
  _drawHealthBar(force = false) {
    const hp = clamp(this._displayHealth / GameState.maxEcoHealth, 0, 1);
    const key = Math.round(this._displayHealth * 10);
    if (!force && key === this._lastBarDraw && this._healthTier === this._tierNow) return;
    this._lastBarDraw = key;
    this._tierNow = this._healthTier;

    const x = 600;
    const y = 18;
    const tier = this._healthTier || this._tierKey();

    this.healthBg.clear();
    this.healthBg.fillStyle(0x1b1b1b, 0.75);
    this.healthBg.fillRoundedRect(x, y, BAR_W, BAR_H, 7);
    this.healthFill.clear();
    this.healthFill.fillStyle(tier.color, 0.95);
    this.healthFill.fillRoundedRect(x, y, Math.max(0, BAR_W * hp), BAR_H, 7);
    this.healthFill.lineStyle(1, 0xffffff, 0.35);
    this.healthFill.strokeRoundedRect(x, y, Math.max(0, BAR_W * hp), BAR_H, 7);
    this.healthText.setText(`${Math.round(this._displayHealth)}%`);
  }

  _drawEnergyBar(force = false) {
    const en = clamp(this._displayEnergy / GameState.maxEnergy, 0, 1);
    const key = Math.round(this._displayEnergy * 10);
    if (!force && key === this._lastEnergyDraw) return;
    this._lastEnergyDraw = key;
    const x = 600;
    const y = 41;
    this.energyBg.clear();
    this.energyBg.fillStyle(0x1b1b1b, 0.75);
    this.energyBg.fillRoundedRect(x, y, BAR_W, 6, 3);
    this.energyFill.clear();
    this.energyFill.fillStyle(C.yellow, 0.9);
    this.energyFill.fillRoundedRect(x, y, Math.max(0, BAR_W * en), 6, 3);
  }

  _tierKey() {
    const p = (this._displayHealth / GameState.maxEcoHealth) * 100;
    if (p >= HEALTH_TIERS.green.min) return HEALTH_TIERS.green;
    if (p >= HEALTH_TIERS.yellow.min) return HEALTH_TIERS.yellow;
    return HEALTH_TIERS.red;
  }

  _drawProgress() {
    if (!this.mission) return;
    const pct = this.mission.getPercent();
    if (pct === this._lastProgress) return;
    this._lastProgress = pct;
    this.progressText.setText(`${pct}%`);
    this.progressBar.clear();
    const x = 14;
    const y = 42;
    this.progressBar.fillStyle(0x1b1b1b, 0.75);
    this.progressBar.fillRoundedRect(x, y, 126, 7, 4);
    this.progressBar.fillStyle(C.greenLight, 0.95);
    this.progressBar.fillRoundedRect(x, y, Math.max(0, 126 * clamp(pct / 100, 0, 1)), 7, 4);
  }

  // ==================================================================
  // Per-frame update
  // ==================================================================
  update(delta) {
    // Smoothly animate the health bar toward the real value.
    const targetHealth = GameState.ecoHealth;
    this._healthTier = this._tierKey();
    if (Math.abs(this._displayHealth - targetHealth) > 0.15) {
      this._displayHealth += (targetHealth - this._displayHealth) * Math.min(1, delta / 240);
      this._drawHealthBar();
    } else if (this._displayHealth !== targetHealth) {
      this._displayHealth = targetHealth;
      this._drawHealthBar(true);
    }

    // Same easing for the energy bar.
    const targetEnergy = GameState.energy;
    if (Math.abs(this._displayEnergy - targetEnergy) > 0.15) {
      this._displayEnergy += (targetEnergy - this._displayEnergy) * Math.min(1, delta / 240);
      this._drawEnergyBar();
    } else if (this._displayEnergy !== targetEnergy) {
      this._displayEnergy = targetEnergy;
      this._drawEnergyBar(true);
    }

    // Timer (remaining time, MM:SS). The scene stops calling update while
    // paused, so the timer naturally freezes with the game.
    const remaining = Math.max(0, this.timeLimit - GameState.elapsedLevelTime);
    this.timerText.setText(formatTime(remaining));
    this.timerText.setColor(remaining < 30 ? "#ff7b7b" : "#ffffff");

    this._drawProgress();

    // Combo countdown: fade the badge shortly after the last good action.
    if (this.comboText.alpha > 0) {
      this._comboTimer -= delta;
      if (this._comboTimer <= 0) this.comboText.setAlpha(0);
    }
  }

  /** Refresh the eco points shown in the top-left cluster. */
  refreshPoints() {
    this.pointsText.setText(`${formatNumber(GameState.ecoPoints)} pts`);
  }

  // ==================================================================
  // Active objective (bottom-left)
  // ==================================================================
  _updateObjective() {
    if (!this.mission) return;
    const m = this.mission.currentObjective;
    const allDone = this.mission.completed;
    const label = allDone ? "All missions complete!" : `▶ ${m ? m.label : ""}`;
    const sub = allDone || !m ? "" : `  (${Math.min(m.progress, m.required)}/${m.required})`;
    this.objectiveText.setText(label + sub);

    const b = this.objectiveText.getBounds();
    this.objectiveBg.clear();
    this.objectiveBg.fillStyle(0x15302a, 0.78);
    this.objectiveBg.fillRoundedRect(-10, -12, b.width + 20, b.height + 12, 9);
    this.objectiveBg.lineStyle(1, C.greenLight, 0.6);
    this.objectiveBg.strokeRoundedRect(-10, -12, b.width + 20, b.height + 12, 9);
  }

  // ==================================================================
  // Floating score text
  // ==================================================================
  /** Spawn a world-space "+N" text that rises, fades and removes itself. */
  floatScore(worldX, worldY, text, color = "#ffffff", size = 18) {
    const s = this.scene;
    const t = s.add
      .text(worldX, worldY - 26, text, {
        fontFamily: FONT,
        fontSize: this.fs(size),
        color,
        stroke: "#000000",
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(400);
    s.tweens.add({
      targets: t,
      y: worldY - 66,
      alpha: 0,
      duration: 1000,
      ease: "Quad.easeOut",
      onComplete: () => t.destroy(),
    });
  }

  // ==================================================================
  // Milestone notifications (slide-in)
  // ==================================================================
  notifyMilestone(pct) {
    this._milestoneQueue.push(pct);
    if (!this.milestoneLayer.visible) this._showNextMilestone();
  }

  _showNextMilestone() {
    const pct = this._milestoneQueue.shift();
    if (pct === undefined) {
      this.milestoneLayer.setVisible(false);
      return;
    }
    const s = this.scene;
    this.milestoneLayer.removeAll(true);
    this.milestoneLayer.setVisible(true);

    const full = pct >= 100;
    const msg = full ? "🌿 Ecosystem Fully Restored!" : `Ecosystem restored to ${pct}%`;
    const g = s.add.graphics();
    g.fillStyle(0x15302a, 0.92);
    g.fillRoundedRect(-120, -18, 240, 36, 10);
    g.lineStyle(2, full ? C.greenLight : C.yellow, 1);
    g.strokeRoundedRect(-120, -18, 240, 36, 10);
    const t = s.add
      .text(0, 0, msg, { fontFamily: FONT, fontSize: this.fs(15), color: full ? "#7cc98a" : "#f2d53f" })
      .setOrigin(0.5);
    this.milestoneLayer.add([g, t]);
    if (full) AudioManager.sfx("fanfare");

    this.milestoneLayer.setPosition(this.w + 140, 70);
    s.tweens.add({
      targets: this.milestoneLayer,
      x: this.w - 130,
      duration: 420,
      ease: "Back.easeOut",
      onComplete: () => {
        s.time.delayedCall(full ? 3000 : 2200, () => {
          s.tweens.add({
            targets: this.milestoneLayer,
            x: this.w + 140,
            alpha: 0,
            duration: 380,
            onComplete: () => {
              this.milestoneLayer.setAlpha(1);
              this._showNextMilestone();
            },
          });
        });
      },
    });
  }

  // ==================================================================
  // Combo indicator
  // ==================================================================
  setCombo(active, count) {
    if (!active) {
      this.comboText.setAlpha(0);
      return;
    }
    this.comboText.setText(`×2 COMBO  (${count})`);
    this.comboText.setAlpha(1);
    this.comboText.setScale(1);
    this.scene.tweens.add({
      targets: this.comboText,
      scale: 1.12,
      duration: 200,
      yoyo: true,
      ease: "Sine.easeOut",
    });
    this._comboTimer = 1400;
  }

  // ==================================================================
  // Tool / cleanup
  // ==================================================================
  setCurrentTool(name) {
    this.toolText.setText(name ? `Tool: ${name}` : "");
  }

  destroy() {
    if (this._missionOff) this._missionOff();
    if (this._missionDoneOff) this._missionDoneOff();
    if (this.topBar) this.topBar.destroy();
    if (this.objectiveLayer) this.objectiveLayer.destroy();
    if (this.milestoneLayer) this.milestoneLayer.destroy();
    if (this.comboText) this.comboText.destroy();
  }
}
