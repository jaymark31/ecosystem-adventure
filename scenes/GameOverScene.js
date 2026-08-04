/* =====================================================================
   GameOverScene
   Shown when Eco Health reaches zero or the timer runs out.
   ===================================================================== */

import GameState from "../scripts/GameState.js";
import SaveManager from "../scripts/SaveManager.js";
import AudioManager from "../scripts/AudioManager.js";
import { LEVEL_BY_KEY } from "../scripts/Utilities.js";
import { FONT, makeButton } from "../scripts/Widgets.js";

export default class GameOverScene extends Phaser.Scene {
  constructor() {
    super({ key: "GameOver" });
  }

  create(data) {
    this.cameras.main.fadeIn(400);
    AudioManager.music("gameover");
    const w = this.scale.width;
    const h = this.scale.height;
    const lvl = LEVEL_BY_KEY[data.levelKey];

    const bg = this.add.graphics();
    bg.fillGradientStyle(0x1b1b1b, 0x1b1b1b, 0x3a2a2a, 0x3a2a2a, 1);
    bg.fillRect(0, 0, w, h);

    // Smoke particles
    this.add.particles(0, 0, "bubble_particle", {
      x: { min: 0, max: w },
      y: h,
      lifespan: 6000,
      speedY: { min: -60, max: -20 },
      scale: { start: 1.4, end: 0.3 },
      alpha: { start: 0.25, end: 0 },
      frequency: 300,
    });

    this.add
      .text(w / 2, h * 0.26, "ECOSYSTEM IN DANGER", {
        fontFamily: FONT,
        fontSize: 46,
        color: "#ff9a9a",
        stroke: "#3a1a1a",
        strokeThickness: 8,
      })
      .setOrigin(0.5);

    this.add
      .text(w / 2, h * 0.38, data.reason || "Your Eco Health reached zero.", {
        fontFamily: FONT,
        fontSize: 20,
        color: "#ffffff",
        align: "center",
        wordWrap: { width: 620 },
      })
      .setOrigin(0.5);

    this.add
      .text(w / 2, h * 0.46, `Level: ${lvl ? lvl.title : ""}`, {
        fontFamily: FONT,
        fontSize: 16,
        color: "#f2d53f",
      })
      .setOrigin(0.5);

    // Tip
    this.add
      .text(w / 2, h * 0.54, "Remember: every action counts. Take a breath,\nlearn from the ecosystem, and try again!", {
        fontFamily: FONT,
        fontSize: 15,
        color: "#d9e6e2",
        align: "center",
      })
      .setOrigin(0.5);

    SaveManager.clearCheckpoint();

    makeButton(this, w / 2, h * 0.68, "↻ Try Again", () => {
      this.scene.start(data.levelKey ? LEVEL_BY_KEY[data.levelKey].sceneKey : "ForestScene");
    }, { w: 240, h: 48, large: GameState.settings.largeText ? 1.25 : 1 });

    makeButton(this, w / 2, h * 0.68 + 64, "Main Menu", () => this.scene.start("MainMenu"), {
      w: 200,
      h: 44,
      large: GameState.settings.largeText ? 1.25 : 1,
      color: 0x2f7fb5,
    });

    this.add
      .text(w / 2, h - 20, "Eco Health reached 0%  •  Time ran out", {
        fontFamily: FONT,
        fontSize: 12,
        color: "#888888",
      })
      .setOrigin(0.5);
  }
}
