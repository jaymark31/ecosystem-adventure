/* =====================================================================
   LevelCompleteScene
   Reward screen shown when all missions of a level are complete. Records
   progress (best score, unlocks, achievements), then offers the quiz.
   ===================================================================== */

import GameState from "../scripts/GameState.js";
import SaveManager from "../scripts/SaveManager.js";
import ScoreManager from "../scripts/ScoreManager.js";
import StatisticsManager from "../scripts/StatisticsManager.js";
import AudioManager from "../scripts/AudioManager.js";
import { LEVEL_BY_KEY, LEVELS, PALETTE as C, randomFact, formatNumber } from "../scripts/Utilities.js";
import { FONT, makeButton, makePanel } from "../scripts/Widgets.js";

export default class LevelCompleteScene extends Phaser.Scene {
  constructor() {
    super({ key: "LevelComplete" });
  }

  create(data) {
    this.levelKey = data.levelKey;
    const lvl = LEVEL_BY_KEY[this.levelKey];
    const lvlIndex = LEVELS.findIndex((l) => l.key === this.levelKey);
    this.cameras.main.fadeIn(400);
    AudioManager.music("victory");
    AudioManager.sfx("fanfare");

    const w = this.scale.width;
    const h = this.scale.height;

    // ---- Record progress --------------------------------------------
    const sm = new ScoreManager();
    if (!GameState.completedLevels.includes(this.levelKey)) {
      GameState.completedLevels.push(this.levelKey);
    }
    GameState.bestScores[this.levelKey] = Math.max(GameState.bestScores[this.levelKey] || 0, data.points || 0);
    GameState.stats.healthSum = (GameState.stats.healthSum || 0) + GameState.ecoHealth;
    GameState.stats.healthRuns = (GameState.stats.healthRuns || 0) + 1;
    // Unlock the next level
    const next = LEVELS[lvlIndex + 1];
    if (next && !GameState.unlockedLevels.includes(next.key)) {
      GameState.unlockedLevels.push(next.key);
    }
    sm.unlockEncyclopedia(lvl.key);
    sm.unlockGallery(`g_${lvl.key}`);
    sm.earnBadge(`badge_${lvl.key}`);
    sm.checkAchievements();
    // Record the level result (fastest completion time per level).
    const statsMgr = new StatisticsManager();
    statsMgr.start(lvl);
    statsMgr.recordLevelResult({ timeUsed: data.timeUsed || 0 });
    const bestTime = GameState.bestLevelTime[this.levelKey];
    const isFastest = bestTime === (data.timeUsed || 0);
    SaveManager.save();
    SaveManager.clearCheckpoint();

    // ---- Background --------------------------------------------------
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x2e8b57, 0x2e8b57, 0x1d5c43, 0x1d5c43, 1);
    bg.fillRect(0, 0, w, h);

    // Confetti rain
    this.add.particles(0, 0, "confetti_1", {
      x: { min: 0, max: w },
      y: -20,
      lifespan: 3200,
      speedY: { min: 120, max: 260 },
      speedX: { min: -40, max: 40 },
      scale: { start: 1, end: 0.6 },
      frequency: 70,
    });

    // Title
    this.add
      .text(w / 2, 70, "ECOSYSTEM RESTORED!", {
        fontFamily: FONT,
        fontSize: 44,
        color: "#f2d53f",
        stroke: "#15302a",
        strokeThickness: 8,
      })
      .setOrigin(0.5);
    this.add
      .text(w / 2, 116, `${lvl.order}. ${lvl.completeTitle || lvl.title + " — Restored!"}`, {
        fontFamily: FONT,
        fontSize: 24,
        color: "#ffffff",
      })
      .setOrigin(0.5);

    // Stats panel
    makePanel(this, w / 2, 262, 460, 236, { fill: 0x15302a, alpha: 0.92, stroke: C.greenLight });
    const stat = (y, label, value, color = "#ffffff") => {
      this.add
        .text(w / 2 - 180, y, label, { fontFamily: FONT, fontSize: 17, color: "#d9e6e2" })
        .setOrigin(0, 0.5);
      this.add
        .text(w / 2 + 180, y, value, { fontFamily: FONT, fontSize: 17, color })
        .setOrigin(1, 0.5);
    };
    stat(196, "Eco Points Earned", formatNumber(data.points), "#f2d53f");
    stat(228, "Final Eco Health", `${Math.round(GameState.ecoHealth)}%`, GameState.ecoHealth >= 80 ? "#7cc98a" : "#ff9a9a");
    stat(260, "Time Used", this._fmt(data.timeUsed), "#9fd4f0");
    stat(292, "Fastest Time", this._fmt(bestTime) + (isFastest ? " ★" : ""), "#7cc98a");
    stat(324, "Completion", "100%", "#7cc98a");
    stat(356, "Mission Complete Bonus", "+100", "#f2d53f");

    // Learning topics
    this.add
      .text(w / 2, 398, "You learned about:  " + lvl.learn.join("  ·  "), {
        fontFamily: FONT,
        fontSize: 15,
        color: "#f2d53f",
        align: "center",
      })
      .setOrigin(0.5);

    // Fact
    this.add
      .text(w / 2, 430, randomFact(), {
        fontFamily: FONT,
        fontSize: 13,
        color: "#d9e6e2",
        align: "center",
        wordWrap: { width: 720 },
      })
      .setOrigin(0.5);

    // Buttons
    makeButton(this, w / 2 - 120, 470, "📝 Take the Quiz", () => this.scene.start("Quiz", { levelKey: this.levelKey }), {
      w: 220,
      h: 48,
      large: GameState.settings.largeText ? 1.25 : 1,
    });
    makeButton(this, w / 2 + 120, 470, "Main Menu", () => this.scene.start("MainMenu"), {
      w: 180,
      h: 44,
      large: GameState.settings.largeText ? 1.25 : 1,
      color: C.greenDark,
    });
    if (GameState.presentationMode) {
      makeButton(this, w / 2 - 105, 526, "↻ Replay Level", () => this.scene.start(lvl.sceneKey), {
        w: 190,
        h: 40,
        large: GameState.settings.largeText ? 1.25 : 1,
        color: C.greenDark,
      });
      makeButton(this, w / 2 + 105, 526, "⏭ Skip Quiz", () => this.scene.start("LevelSelect"), {
        w: 180,
        h: 40,
        large: GameState.settings.largeText ? 1.25 : 1,
      });
      this.add
        .text(w / 2, 496, "🎓 Presentation Mode — progress is not saved.", {
          fontFamily: FONT,
          fontSize: 12,
          color: "#f2d53f",
          stroke: "#15302a",
          strokeThickness: 3,
        })
        .setOrigin(0.5);
    } else {
      makeButton(this, w / 2, 526, "↻ Replay Level", () => this.scene.start(lvl.sceneKey), {
        w: 190,
        h: 40,
        large: GameState.settings.largeText ? 1.25 : 1,
        color: C.greenDark,
      });
    }

    // Save leaderboard entry
    SaveManager.addLeaderboardEntry({ name: "Eco Ranger", points: data.points || 0, level: lvl.title });
  }

  _fmt(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  }
}
