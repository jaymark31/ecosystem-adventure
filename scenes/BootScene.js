/* =====================================================================
   BootScene
   The very first scene. Generates all textures/animations procedurally
   (via TextureFactory) while showing a loading panel with a random
   environmental fact, then transitions to the main menu.
   ===================================================================== */

import TextureFactory from "../scripts/TextureFactory.js";
import { randomFact, GAME_TITLE, GAME_VERSION } from "../scripts/Utilities.js";

const FONT = "'Comic Sans MS', 'Chalkboard SE', 'Comic Neue', 'Segoe UI', sans-serif";

export default class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: "Boot" });
  }

  create() {
    const w = this.scale.width;
    const h = this.scale.height;

    // Sky background
    this.add
      .rectangle(0, 0, w, h, 0x87ceeb)
      .setOrigin(0)
      .setDepth(-5);
    this.add
      .rectangle(0, h * 0.72, w, h * 0.28, 0x4f9e5c)
      .setOrigin(0)
      .setDepth(-5);

    // Title
    this.add
      .text(w / 2, h * 0.18, GAME_TITLE, {
        fontFamily: FONT,
        fontSize: 40,
        color: "#ffffff",
        stroke: "#15302a",
        strokeThickness: 6,
        align: "center",
      })
      .setOrigin(0.5);

    this.add
      .text(w / 2, h * 0.28, "Preparing your mission...", {
        fontFamily: FONT,
        fontSize: 18,
        color: "#f2d53f",
      })
      .setOrigin(0.5);

    // Loading bar
    const barW = 420;
    const barH = 26;
    const bx = w / 2 - barW / 2;
    const by = h * 0.46;
    const bg = this.add.graphics();
    bg.fillStyle(0x15302a, 0.85);
    bg.fillRoundedRect(bx, by, barW, barH, 12);
    this.loadingFill = this.add.graphics();
    this.loadingFill.fillStyle(0x7cc98a, 1);
    this.loadingFill.fillRoundedRect(bx + 4, by + 4, 0, barH - 8, 8);

    // Educational fact
    const fact = randomFact();
    this.add
      .text(w / 2, h * 0.62, `DID YOU KNOW?`, {
        fontFamily: FONT,
        fontSize: 18,
        color: "#f2d53f",
      })
      .setOrigin(0.5);
    this.add
      .text(w / 2, h * 0.7, fact, {
        fontFamily: FONT,
        fontSize: 16,
        color: "#ffffff",
        wordWrap: { width: barW + 80 },
        align: "center",
      })
      .setOrigin(0.5);

    this.add
      .text(w / 2, h - 20, `v${GAME_VERSION}`, {
        fontFamily: FONT,
        fontSize: 12,
        color: "#ffffff",
      })
      .setOrigin(0.5);

    // Small delay so the loading UI is visible, then generate everything.
    this.time.delayedCall(80, () => {
      const t0 = performance.now();
      TextureFactory.generateAll(this);
      // Fill the bar to indicate completion.
      this.loadingFill.fillRoundedRect(bx + 4, by + 4, barW - 8, barH - 8, 8);
      const ms = Math.round(performance.now() - t0);
      console.log(`[Ecosystem Adventure] Assets generated in ${ms}ms`);

      this.cameras.main.fadeOut(450, 0, 0, 0);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        this.scene.start("MainMenu");
      });
    });
  }
}
