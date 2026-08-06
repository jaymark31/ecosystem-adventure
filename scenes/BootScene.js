/* =====================================================================
   BootScene
   The very first scene. Generates all textures/animations procedurally
   (via TextureFactory) while showing a loading panel with a random
   environmental fact, then transitions to the main menu.
   ===================================================================== */

import TextureFactory from "../scripts/TextureFactory.js";
import GameState from "../scripts/GameState.js";
import { randomFact, GAME_TITLE, GAME_VERSION } from "../scripts/Utilities.js";

const BOOT_FONT = "'Comic Sans MS', 'Chalkboard SE', 'Comic Neue', 'Segoe UI', sans-serif";

export default class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: "Boot" });
  }

  create() {
    const w = this.scale.width;
    const h = this.scale.height;
    const reduced = GameState.settings.reducedMotion;

    // Sky background
    this.add
      .rectangle(0, 0, w, h, 0x87ceeb)
      .setOrigin(0)
      .setDepth(-5);
    this.add
      .rectangle(0, h * 0.72, w, h * 0.28, 0x4f9e5c)
      .setOrigin(0)
      .setDepth(-5);

    // Animated logo: gently pulsing globe
    const globe = this.add
      .text(w / 2, h * 0.2, "🌍", { fontFamily: BOOT_FONT, fontSize: 64 })
      .setOrigin(0.5);
    if (!reduced) {
      this.tweens.add({
        targets: globe,
        scale: { from: 0.9, to: 1.1 },
        duration: 900,
        ease: "Sine.easeInOut",
        yoyo: true,
        repeat: -1,
      });
    }

    // Title
    this.add
      .text(w / 2, h * 0.33, GAME_TITLE, {
        fontFamily: BOOT_FONT,
        fontSize: 40,
        color: "#ffffff",
        stroke: "#15302a",
        strokeThickness: 6,
        align: "center",
      })
      .setOrigin(0.5);

    this.add
      .text(w / 2, h * 0.43, "Preparing your mission...", {
        fontFamily: BOOT_FONT,
        fontSize: 18,
        color: "#f2d53f",
      })
      .setOrigin(0.5);

    // Loading bar (fills left to right with a tween)
    const barW = 420;
    const barH = 26;
    const bx = w / 2 - barW / 2;
    const by = h * 0.52;
    const bg = this.add.graphics();
    bg.fillStyle(0x15302a, 0.85);
    bg.fillRoundedRect(bx, by, barW, barH, 12);
    this.loadingFill = this.add.graphics();
    this.loadingFill.fillStyle(0x7cc98a, 1);
    this.loadingFill.fillRoundedRect(bx + 4, by + 4, barW - 8, barH - 8, 8);
    if (reduced) {
      this.loadingFill.scaleX = 1;
    } else {
      this.loadingFill.scaleX = 0;
      this.tweens.add({ targets: this.loadingFill, scaleX: 1, duration: 1400, ease: "Sine.easeIn" });
    }

    // Rotating educational facts
    this.add
      .text(w / 2, h * 0.66, "DID YOU KNOW?", {
        fontFamily: BOOT_FONT,
        fontSize: 18,
        color: "#f2d53f",
      })
      .setOrigin(0.5);
    this.tipText = this.add
      .text(w / 2, h * 0.74, randomFact(), {
        fontFamily: BOOT_FONT,
        fontSize: 16,
        color: "#ffffff",
        wordWrap: { width: barW + 80 },
        align: "center",
      })
      .setOrigin(0.5);
    if (!reduced) {
      this.time.addEvent({ delay: 2600, loop: true, callback: () => this._cycleFact() });
    }

    this.add
      .text(w / 2, h - 20, `v${GAME_VERSION}`, {
        fontFamily: BOOT_FONT,
        fontSize: 12,
        color: "#ffffff",
      })
      .setOrigin(0.5);

    // Load the player portrait (assets/images/character.jpg) if present; the
    // TextureFactory swaps the cartoon head for the photo face when it exists.
    this.load.image("player_photo", "assets/images/character.jpg");

    // Small delay so the loading UI is visible, then generate everything.
    this.load.once(Phaser.Loader.Events.COMPLETE, () => {
      this.time.delayedCall(120, () => {
        const t0 = performance.now();
        TextureFactory.generateAll(this);
        // Fill the bar to indicate completion.
        if (this.loadingFill) this.loadingFill.scaleX = 1;
        const ms = Math.round(performance.now() - t0);
        console.log(`[Ecosystem Adventure] Assets generated in ${ms}ms`);

        // Give the bar/fact a moment to be seen before leaving.
        this.time.delayedCall(260, () => {
          this.cameras.main.fadeOut(450, 0, 0, 0);
          this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
            this.scene.start("MainMenu");
          });
        });
      });
    });
    this.load.start();
  }

  _cycleFact() {
    if (!this.tipText) return;
    this.tipText.setText(randomFact());
    this.tipText.setAlpha(0);
    this.tweens.add({ targets: this.tipText, alpha: 1, duration: 400 });
  }
}
