/* =====================================================================
   LevelSelectScene
   Lets the player pick which ecosystem to restore. Levels unlock in
   order. Difficulty is chosen here before starting.
   ===================================================================== */

import GameState from "../scripts/GameState.js";
import AudioManager from "../scripts/AudioManager.js";
import { PALETTE as C, LEVELS, DIFFICULTIES } from "../scripts/Utilities.js";
import { FONT, makeButton, makePanel } from "../scripts/Widgets.js";

const ART_PALETTES = {
  forest: ["#7cc98a", "#4f9e5c", "#2e8b57", "#8fd3e8"],
  ocean: ["#5cc2e8", "#2f9ed6", "#1e6f9f", "#e7d7a1"],
  grassland: ["#b2d16c", "#8cab48", "#f2d53f", "#8fd3e8"],
  wetland: ["#96a85e", "#4a8f9c", "#8cc9d4", "#8fd3e8"],
  mountain: ["#a6b1ac", "#70747a", "#ffffff", "#aebfd8"],
};

export default class LevelSelectScene extends Phaser.Scene {
  constructor() {
    super({ key: "LevelSelect" });
  }

  create() {
    this.cameras.main.fadeIn(400);
    AudioManager.music("menu");
    const w = this.scale.width;
    const h = this.scale.height;

    // Background
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x3d8a52, 0x3d8a52, 0x1d5c43, 0x1d5c43, 1);
    bg.fillRect(0, 0, w, h);

    this.add
      .text(w / 2, 44, "CHOOSE AN ECOSYSTEM", {
        fontFamily: FONT,
        fontSize: 34,
        color: "#ffffff",
        stroke: "#15302a",
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    // Back
    makeButton(this, 70, 44, "← Menu", () => this.scene.start("MainMenu"), {
      w: 110,
      h: 36,
      large: 1,
      color: C.greenDark,
    });

    // Difficulty selector
    this.add
      .text(w / 2, 108, "Difficulty:", { fontFamily: FONT, fontSize: 16, color: "#f7f1e3" })
      .setOrigin(1, 0.5);
    DIFFICULTIES;
    const diffKeys = ["easy", "medium", "hard"];
    this.diffButtons = {};
    diffKeys.forEach((key, i) => {
      const d = DIFFICULTIES[key];
      const btn = makeButton(this, w / 2 + 16 + i * 150, 108, d.label, () => this._setDifficulty(key), {
        w: 136,
        h: 34,
        large: 1,
        fontSize: 16,
        color: GameState.difficulty === key ? d.color : C.greenDark,
      });
      this.diffButtons[key] = btn;
    });

    // Level cards
    const cardW = 172;
    const cardH = 250;
    const total = LEVELS.length * cardW + (LEVELS.length - 1) * 14;
    let x0 = w / 2 - total / 2;
    const y0 = 150;

    LEVELS.forEach((lvl, i) => {
      this._makeCard(x0 + i * (cardW + 14), y0, cardW, cardH, lvl, i);
    });

    this.add
      .text(w / 2, h - 14, "Tip: complete a level to unlock the next one.", {
        fontFamily: FONT,
        fontSize: 13,
        color: "#d9e6e2",
      })
      .setOrigin(0.5);

    if (GameState.presentationMode) {
      this.add
        .text(w / 2, 78, "🎓 PRESENTATION MODE — every ecosystem is unlocked · progress is not saved", {
          fontFamily: FONT,
          fontSize: 12,
          color: "#f2d53f",
          stroke: "#15302a",
          strokeThickness: 3,
        })
        .setOrigin(0.5);
    }
  }

  _setDifficulty(key) {
    GameState.difficulty = key;
    AudioManager.sfx("click");
    for (const k in this.diffButtons) {
      const btn = this.diffButtons[k];
      btn._setHover(false);
      const d = DIFFICULTIES[k];
      btn._focusRing && btn._focusRing.clear();
      // Recolour: easiest way is to redraw via hover callback
      btn.emit("pointerout");
      btn.setAlpha(k === key ? 1 : 0.7);
    }
    this.diffButtons[key].setAlpha(1);
  }

  _makeCard(x, y, cardW, cardH, lvl, idx) {
    const w = this.scale.width;
    const unlocked = GameState.presentationMode || GameState.unlockedLevels.includes(lvl.key);
    const completed = GameState.completedLevels.includes(lvl.key);
    const c = this.add.container(x, y);

    const bg = this.add.graphics();
    bg.fillStyle(0x15302a, 0.92);
    bg.fillRoundedRect(0, 0, cardW, cardH, 12);
    bg.lineStyle(2, completed ? C.yellow : unlocked ? C.greenLight : 0x555555, 1);
    bg.strokeRoundedRect(0, 0, cardW, cardH, 12);
    c.add(bg);

    // Art strip
    const art = this.add.graphics();
    const pal = ART_PALETTES[lvl.groundTheme] || ART_PALETTES.forest;
    art.fillStyle(Phaser.Display.Color.HexStringToColor(pal[3]).color, 1);
    art.fillRect(0, 0, cardW, 64);
    art.fillStyle(Phaser.Display.Color.HexStringToColor(pal[0]).color, 1);
    art.fillEllipse(cardW * 0.5, 50, cardW * 0.8, 46);
    art.fillStyle(Phaser.Display.Color.HexStringToColor(pal[1]).color, 1);
    art.fillEllipse(cardW * 0.2, 64, cardW * 0.6, 44);
    art.fillStyle(Phaser.Display.Color.HexStringToColor(pal[2]).color, 1);
    art.fillEllipse(cardW * 0.8, 70, cardW * 0.5, 36);
    c.add(art);

    c.add(
      this.add
        .text(cardW / 2, 78, lvl.title, {
          fontFamily: FONT,
          fontSize: 15,
          color: "#f2d53f",
          align: "center",
          wordWrap: { width: cardW - 12 },
        })
        .setOrigin(0.5, 0)
    );

    c.add(
      this.add
        .text(cardW / 2, 126, lvl.learn.join(" · "), {
          fontFamily: FONT,
          fontSize: 11,
          color: "#d9e6e2",
          align: "center",
          wordWrap: { width: cardW - 16 },
        })
        .setOrigin(0.5, 0)
    );

    // Score info
    const best = GameState.bestScores[lvl.key];
    const quiz = GameState.quizScores[lvl.key];
    c.add(
      this.add
        .text(cardW / 2, 206, [
          best !== undefined ? `Best: ${best.toLocaleString()} pts` : "Not played yet",
          quiz !== undefined ? `Quiz: ${quiz}%` : "",
        ].filter(Boolean).join("\n"), {
          fontFamily: FONT,
          fontSize: 11,
          color: "#7cc98a",
          align: "center",
        })
        .setOrigin(0.5)
    );

    if (completed) {
      c.add(this.add.image(cardW - 14, 12, "badge").setScale(0.6));
    }

    // Locked overlay
    if (!unlocked) {
      const lock = this.add.graphics();
      lock.fillStyle(0x000000, 0.6);
      lock.fillRoundedRect(0, 0, cardW, cardH, 12);
      c.add(lock);
      c.add(this.add.text(cardW / 2, cardH / 2 - 10, "🔒", { fontSize: 30 }).setOrigin(0.5));
      c.add(
        this.add
          .text(cardW / 2, cardH / 2 + 22, "Complete the previous level", {
            fontFamily: FONT,
            fontSize: 11,
            color: "#ffffff",
            align: "center",
            wordWrap: { width: cardW - 16 },
          })
          .setOrigin(0.5)
      );
      c.setAlpha(0.85);
    }

    // Interactivity
    c.setSize(cardW, cardH);
    c.setInteractive(new Phaser.Geom.Rectangle(0, 0, cardW, cardH), Phaser.Geom.Rectangle.Contains);
    c.on("pointerover", () => {
      if (unlocked) {
        c.setScale(1.04);
        AudioManager.sfx("hover");
      }
    });
    c.on("pointerout", () => c.setScale(1));
    c.on("pointerdown", () => {
      AudioManager.sfx("click");
      if (!unlocked) {
        AudioManager.sfx("quiz_bad");
        this._toast("This ecosystem is locked. Complete the previous level first!");
        return;
      }
      this.scene.start(lvl.sceneKey, { difficulty: GameState.difficulty });
    });

    // Progress fill at the bottom
    if (unlocked && !completed) {
      const g = this.add.graphics();
      g.fillStyle(0x7cc98a, 0.2);
      g.fillRoundedRect(0, cardH - 26, cardW, 26, 0);
      g.fillStyle(0x7cc98a, 0.9);
      g.fillRoundedRect(0, cardH - 26, cardW * 0.2, 26, 0);
      c.add(g);
      c.add(
        this.add.text(cardW / 2, cardH - 13, "NEW", {
          fontFamily: FONT,
          fontSize: 12,
          color: "#15302a",
        }).setOrigin(0.5)
      );
    }
  }

  _toast(msg) {
    const txt = this.add
      .text(this.scale.width / 2, 250, msg, {
        fontFamily: FONT,
        fontSize: 16,
        color: "#ffd2d2",
        stroke: "#15302a",
        strokeThickness: 4,
        align: "center",
      })
      .setOrigin(0.5)
      .setDepth(500);
    this.time.delayedCall(2200, () => txt.destroy());
  }
}
