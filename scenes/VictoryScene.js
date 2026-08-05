/* =====================================================================
   VictoryScene
   Shown once all five ecosystems are complete. If the winning conditions
   are met (all levels done, every quiz passed at its own threshold —
   80% for the first four levels, 60% for the Mountain Quiz — and overall
   Eco Health >= 80%) the player receives the official Eco Ranger
   certificate. Otherwise it shows exactly what still needs work, with
   buttons to retake quizzes.
   ===================================================================== */

import GameState from "../scripts/GameState.js";
import SaveManager from "../scripts/SaveManager.js";
import ScoreManager from "../scripts/ScoreManager.js";
import AudioManager from "../scripts/AudioManager.js";
import { PALETTE as C, LEVELS, formatNumber } from "../scripts/Utilities.js";
import { FONT, makeButton, makePanel } from "../scripts/Widgets.js";

export default class VictoryScene extends Phaser.Scene {
  constructor() {
    super({ key: "Victory" });
  }

  create() {
    this.cameras.main.fadeIn(500);
    const w = this.scale.width;
    const h = this.scale.height;

    const sm = new ScoreManager();
    sm.checkAchievements();
    SaveManager.save();

    const allDone = GameState.completedLevels.length >= 5;
    const quizPass = (l) => (GameState.quizScores[l.key] || 0) >= (l.quizPass || 80);
    const quizzes = LEVELS.every(quizPass);
    const avgHealth = GameState.stats.healthRuns
      ? (GameState.stats.healthSum || 0) / GameState.stats.healthRuns
      : 0;
    this.won = allDone && quizzes && avgHealth >= 80;

    AudioManager.music(this.won ? "victory" : "menu");

    // Background
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x2f7fb5, 0x2f7fb5, 0x1d5c43, 0x1d5c43, 1);
    bg.fillRect(0, 0, w, h);

    // Confetti if won
    if (this.won) {
      this.add.particles(0, 0, "confetti_2", {
        x: { min: 0, max: w },
        y: -20,
        lifespan: 3500,
        speedY: { min: 140, max: 280 },
        speedX: { min: -50, max: 50 },
        scale: { start: 1, end: 0.6 },
        frequency: 50,
      });
    }

    this.add
      .text(w / 2, 46, this.won ? "🏅 MISSION COMPLETE 🏅" : "JOURNEY IN PROGRESS", {
        fontFamily: FONT,
        fontSize: 40,
        color: "#f2d53f",
        stroke: "#15302a",
        strokeThickness: 8,
      })
      .setOrigin(0.5);

    if (this.won) {
      this._showCertificate(w, h);
    } else {
      this._showProgress(w, h, allDone, quizzes, avgHealth);
    }
  }

  _showCertificate(w, h) {
    // Decorative certificate
    const cert = this.add.graphics();
    cert.fillStyle(0xf7f1e3, 1);
    cert.fillRoundedRect(w / 2 - 320, 90, 640, 360, 14);
    cert.lineStyle(6, 0xf4a261, 1);
    cert.strokeRoundedRect(w / 2 - 310, 100, 620, 340, 10);
    cert.lineStyle(2, 0xc86b2e, 0.8);
    cert.strokeRoundedRect(w / 2 - 300, 110, 600, 320, 8);

    this.add
      .text(w / 2, 138, "★  CERTIFICATE OF EXCELLENCE  ★", {
        fontFamily: FONT,
        fontSize: 26,
        color: "#c86b2e",
      })
      .setOrigin(0.5);

    this.add
      .text(w / 2, 178, "This certifies that", { fontFamily: FONT, fontSize: 17, color: "#15302a" })
      .setOrigin(0.5);

    this.add
      .text(w / 2, 216, "ECO RANGER", {
        fontFamily: FONT,
        fontSize: 40,
        color: "#2e8b57",
        stroke: "#1f5c3b",
        strokeThickness: 2,
      })
      .setOrigin(0.5);

    this.add
      .text(
        w / 2,
        258,
        "has successfully restored Earth's ecosystems and demonstrated an\n" +
          "understanding of environmental conservation. Every positive action\n" +
          "contributes to a healthier planet.",
        {
          fontFamily: FONT,
          fontSize: 17,
          color: "#15302a",
          align: "center",
          lineSpacing: 6,
        }
      )
      .setOrigin(0.5);

    this.add
      .text(w / 2, 386, `Total Eco Points: ${formatNumber(GameState.totalEcoPoints)}   •   Levels: ${GameState.completedLevels.length}/5   •   Average Eco Health: ${Math.round(this._avgHealth())}%`, {
        fontFamily: FONT,
        fontSize: 14,
        color: "#2f7fb5",
      })
      .setOrigin(0.5);

    makeButton(this, w / 2 - 130, 470, "Main Menu", () => this.scene.start("MainMenu"), {
      w: 220,
      h: 46,
      large: GameState.settings.largeText ? 1.25 : 1,
    });
    makeButton(this, w / 2 + 130, 470, "Start Over", () => this._resetAndRestart(), {
      w: 200,
      h: 46,
      large: GameState.settings.largeText ? 1.25 : 1,
      color: C.greenDark,
    });
  }

  _showProgress(w, h, allDone, quizzes, avgHealth) {
    makePanel(this, w / 2, 260, 560, 320, { fill: 0x15302a, alpha: 0.92, stroke: C.greenLight });

    const row = (y, label, ok) => {
      this.add
        .text(w / 2 - 240, y, `${ok ? "✓" : "✗"}  ${label}`, {
          fontFamily: FONT,
          fontSize: 16,
          color: ok ? "#7cc98a" : "#ff9a9a",
          align: "center",
          wordWrap: { width: 480 },
        })
        .setOrigin(0, 0.5);
    };

    this.add
      .text(w / 2, 120, "Almost there, Eco Ranger! To earn your certificate you need:", {
        fontFamily: FONT,
        fontSize: 17,
        color: "#ffffff",
        align: "center",
        wordWrap: { width: 600 },
      })
      .setOrigin(0.5);

    row(172, `Complete all 5 ecosystems (${GameState.completedLevels.length}/5)`, allDone);
    row(206, `Pass every quiz (${LEVELS.filter((l) => (GameState.quizScores[l.key] || 0) >= (l.quizPass || 80)).length}/5 — 80% each, 60% for the Mountain Quiz)`, quizzes);
    row(240, `Keep overall Eco Health above 80% (${Math.round(avgHealth)}%)`, avgHealth >= 80);

    // Quiz scores + retake buttons
    let y = 290;
    LEVELS.forEach((l) => {
      const s = GameState.quizScores[l.key];
      const pass = l.quizPass || 80;
      const ok = (s || 0) >= pass;
      this.add
        .text(w / 2 - 220, y, `${l.title}:  ${s !== undefined ? s + "%" : "—"}`, {
          fontFamily: FONT,
          fontSize: 14,
          color: ok ? "#7cc98a" : "#ff9a9a",
        })
        .setOrigin(0, 0.5);
      if (!ok && GameState.completedLevels.includes(l.key)) {
        makeButton(this, w / 2 + 220, y, "Retake", () => this.scene.start("Quiz", { levelKey: l.key }), {
          w: 90,
          h: 28,
          large: 1,
          fontSize: 12,
          color: C.greenDark,
        });
      }
      y += 26;
    });

    makeButton(this, w / 2 - 130, 470, "Main Menu", () => this.scene.start("MainMenu"), {
      w: 220,
      h: 46,
      large: GameState.settings.largeText ? 1.25 : 1,
    });
    makeButton(this, w / 2 + 130, 470, "Play Levels", () => this.scene.start("LevelSelect"), {
      w: 200,
      h: 46,
      large: GameState.settings.largeText ? 1.25 : 1,
      color: C.greenDark,
    });
  }

  _avgHealth() {
    return GameState.stats.healthRuns ? (GameState.stats.healthSum || 0) / GameState.stats.healthRuns : 0;
  }

  _resetAndRestart() {
    SaveManager.clearSave();
    GameState.resetProgress();
    SaveManager.save();
    this.scene.start("Story");
  }
}
