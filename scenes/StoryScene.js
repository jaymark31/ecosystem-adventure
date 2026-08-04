/* =====================================================================
   StoryScene
   Animated intro for the game. Six illustrated chapters told by two
   characters (Mother Earth and the Eco Ranger) with portrait busts,
   a typewriter dialogue box, Next / Skip buttons, crossfading background
   illustrations, and an automatic transition into Level 1 when the
   story is over.
   ===================================================================== */

import GameState from "../scripts/GameState.js";
import SaveManager from "../scripts/SaveManager.js";
import AudioManager from "../scripts/AudioManager.js";
import { FONT, makeButton } from "../scripts/Widgets.js";

const W = 960;
const H = 600;

// Each chapter: who speaks, which portrait to show, which background
// illustration to display, and the line of dialogue.
const CHAPTERS = [
  {
    speaker: "Mother Earth",
    portrait: "earth",
    bg: "paradise",
    line: "Long ago our planet was alive and in perfect balance — forests swayed, oceans shimmered, and every creature had a home.",
  },
  {
    speaker: "Mother Earth",
    portrait: "earth",
    bg: "crisis",
    line: "But over the years, pollution, deforestation, and climate change pushed nature to the brink.",
  },
  {
    speaker: "Mother Earth",
    portrait: "earth",
    bg: "crisis",
    line: "Forests are falling. Oceans fill with plastic. Rivers run grey. Birds, fish and animals are losing their homes.",
  },
  {
    speaker: "Mother Earth",
    portrait: "earth",
    bg: "dark",
    line: "Earth is calling for help. She needs someone brave — a protector who will travel the world and heal every ecosystem.",
  },
  {
    speaker: "Eco Ranger",
    portrait: "ranger",
    bg: "paradise",
    line: "That's me! I am the newest Eco Ranger, and I'm ready to restore nature. One mission at a time!",
  },
  {
    speaker: "Eco Ranger",
    portrait: "ranger",
    bg: "mission",
    line: "Five endangered ecosystems await — forest, coral sea, grassland, wetlands, and mountains. Let's go!",
  },
];

const BG_COLORS = {
  paradise: [0x7ec8e3, 0xfdf6d8],
  crisis: [0x52525c, 0x2b2b33],
  dark: [0x0b1026, 0x1d3557],
  mission: [0x1b3b5c, 0x2f6d8a],
};

export default class StoryScene extends Phaser.Scene {
  constructor() {
    super({ key: "Story" });
  }

  create() {
    this.cameras.main.fadeIn(600);
    AudioManager.music("menu");

    this.chapterIndex = 0;
    this.lineFinished = false;
    this._finished = false;
    this._bgCache = {};
    this._bgContainer = null;

    // ---- Background illustration (crossfaded per chapter) ------------
    this._showBackground(CHAPTERS[0].bg, 0);

    // Bottom vignette so the dialogue stays readable over the art
    const vignette = this.add.graphics().setScrollFactor(0).setDepth(1);
    vignette.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 1);
    vignette.fillRect(0, 0, W, H);
    vignette.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0.5);
    vignette.fillRect(0, 130, W, H - 130);
    vignette.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0.82);
    vignette.fillRect(0, 200, W, H - 200);

    // ---- Portrait (left side) ----------------------------------------
    this._buildPortrait();

    // ---- Dialogue panel (right side) ----------------------------------
    this._buildDialogue();

    // ---- Chapter progress ---------------------------------------------
    this.progressText = this.add
      .text(24, 18, `Chapter 1 / ${CHAPTERS.length}`, {
        fontFamily: FONT,
        fontSize: 15,
        color: "#ffffff",
        backgroundColor: "rgba(0,0,0,0.45)",
        padding: { x: 10, y: 5 },
      })
      .setScrollFactor(0)
      .setDepth(5);

    // ---- Click-to-advance zone ----------------------------------------
    // A transparent full-screen zone advances the story when clicked.
    // It is created BEFORE the buttons, so with topOnly input the buttons
    // take precedence and never double-fire the advance.
    this.advanceZone = this.add
      .rectangle(W / 2, H / 2, W, H, 0xffffff, 0.001)
      .setInteractive({ useHandCursor: true })
      .setScrollFactor(0)
      .setDepth(4);
    this.advanceZone.on("pointerdown", () => this._advance());

    // ---- Buttons ------------------------------------------------------
    this.skipBtn = makeButton(this, W - 96, 40, "✕ Skip", () => this._finish(), {
      w: 150,
      h: 40,
      fontSize: 15,
      color: 0x15302a,
      hoverColor: 0x2b4a3f,
    }).setDepth(5);

    this.nextBtn = makeButton(this, W - 120, H - 44, "Next ▶", () => this._advance(), {
      w: 190,
      h: 44,
      fontSize: 17,
      color: 0x2e8b57,
      hoverColor: 0x1f6b3f,
    }).setDepth(5);

    // ---- Hints ---------------------------------------------------------
    this.hintText = this.add
      .text(W - 320, H - 30, "SPACE / click to continue", {
        fontFamily: FONT,
        fontSize: 13,
        color: "#cfe3dc",
      })
      .setOrigin(0.5, 0.5)
      .setDepth(5);

    // ---- Input ---------------------------------------------------------
    this.input.keyboard.on("keydown-SPACE", () => this._advance());
    this.input.keyboard.on("keydown-ENTER", () => this._advance());
    this.input.keyboard.on("keydown-F", () => {
      this.scale.toggleFullscreen();
    });

    this._typeLine();
  }

  // ==================================================================
  // Background illustrations
  // ==================================================================
  _showBackground(kind, prevKind) {
    if (this._bgCache[kind]) {
      this._setBackground(this._bgCache[kind]);
      return;
    }
    const c = this._buildBackground(kind);
    this._bgCache[kind] = c;
    this._setBackground(c);
  }

  _setBackground(container) {
    if (this._bgContainer === container) return;
    if (this._bgContainer) {
      this.tweens.add({
        targets: this._bgContainer,
        alpha: 0,
        duration: 400,
        onComplete: () => this._bgContainer.destroy(),
      });
    }
    container.setAlpha(0);
    this.tweens.add({ targets: container, alpha: 1, duration: 500 });
    this._bgContainer = container;
  }

  _buildBackground(kind) {
    const c = this.add.container(0, 0).setScrollFactor(0).setDepth(0);
    const g = this.add.graphics();

    const [top, bottom] = BG_COLORS[kind];
    g.fillGradientStyle(top, top, bottom, bottom, 1);
    g.fillRect(0, 0, W, H);

    if (kind === "paradise") this._bgParadise(c, g);
    else if (kind === "crisis") this._bgCrisis(c, g);
    else if (kind === "dark") this._bgDark(c, g);
    else if (kind === "mission") this._bgMission(c, g);

    c.add(g);
    this._twinkleStars(kind, c);
    return c;
  }

  /** Scatter a few copies of an image texture across a band of the screen. */
  _scatter(container, key, count, opts = {}) {
    const rng = (a, b) => a + Math.random() * (b - a);
    for (let i = 0; i < count; i++) {
      const img = this.add
        .image(rng(40, W - 40), opts.y !== undefined ? opts.y : rng(340, H - 30), key)
        .setScale(opts.scale ? rng(opts.scale[0], opts.scale[1]) : rng(1.4, 2.2))
        .setDepth(opts.depth || 0.5);
      if (opts.flip !== undefined) img.setFlipX(true);
      container.add(img);
    }
  }

  _bgParadise(c, g) {
    // sun
    g.fillStyle(0xffe68a, 0.45);
    g.fillCircle(820, 90, 64);
    g.fillStyle(0xffd23f, 0.9);
    g.fillCircle(820, 90, 44);
    // distant mountains
    g.fillStyle(0x8fb35f, 0.85);
    g.fillTriangle(-20, 320, 190, 140, 420, 320);
    g.fillTriangle(300, 320, 520, 180, 760, 320);
    g.fillTriangle(620, 320, 800, 150, 980, 320);
    // rolling hills
    g.fillStyle(0x6fae3f, 0.9);
    g.fillEllipse(170, 330, 500, 150);
    g.fillEllipse(780, 335, 540, 160);
    g.fillStyle(0x57a864, 0.95);
    g.fillEllipse(480, 350, 660, 150);
    // ground + river
    g.fillStyle(0x4f9e5c);
    g.fillRect(0, 350, W, H - 350);
    g.fillStyle(0x3f9fd0);
    g.fillEllipse(500, 480, 760, 100);
    g.fillStyle(0x7fd0ec, 0.7);
    g.fillEllipse(500, 478, 600, 40);
    // trees, bushes, flowers
    this._scatter(c, "tree", 9, { y: 380, scale: [2.4, 3.4] });
    this._scatter(c, "pine", 6, { y: 300, scale: [1.6, 2.2] });
    this._scatter(c, "bush", 6, { y: 360, scale: [1.8, 2.4] });
    this._scatter(c, "flower1", 5, { y: 380, scale: [1.6, 2.2] });
    this._scatter(c, "flower2", 4, { y: 400, scale: [1.6, 2.2] });
    // clouds
    for (let i = 0; i < 3; i++) {
      const cl = this.add.image(80 + i * 300, 70 + (i % 2) * 40, "cloud_deco").setScale(1.1).setDepth(0.4);
      container_cloud_tween(this, cl, i);
      c.add(cl);
    }
    // drifting cloud helper
    function container_cloud_tween(scene, img, i) {
      scene.tweens.add({
        targets: img,
        x: img.x + 40,
        duration: 4000 + i * 1200,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    }
    // floating leaves
    this._sparkleField(c, 6);
  }

  _bgCrisis(c, g) {
    // grey smog
    g.fillStyle(0xffffff, 0.06);
    g.fillEllipse(160, 60, 400, 90);
    g.fillEllipse(760, 90, 460, 100);
    g.fillStyle(0xffd23f, 0.22);
    g.fillCircle(810, 80, 40);
    // factory silhouettes
    g.fillStyle(0x3a3a44);
    g.fillRect(60, 250, 130, 110);
    g.fillRect(70, 300, 40, 60);
    g.fillRect(140, 290, 40, 70);
    g.fillRect(225, 260, 90, 100);
    g.fillRect(250, 220, 22, 80);
    // smoke
    const smokeCols = [0x6f6f78, 0x585862, 0x45454e];
    smokeCols.forEach((col, i) => {
      g.fillStyle(col, 0.7);
      g.fillCircle(261, 200 - i * 34, 16 + i * 7);
      g.fillCircle(248, 210 - i * 34, 12 + i * 5);
    });
    // dead / cut trees
    g.fillStyle(0x6b6b74);
    g.fillRect(420, 250, 10, 60);
    g.fillRect(470, 270, 10, 40);
    g.fillStyle(0x8a8a94);
    g.fillEllipse(425, 250, 16, 6);
    g.fillEllipse(475, 270, 16, 6);
    g.fillStyle(0x4b4b54);
    g.fillRect(520, 240, 12, 70);
    // grey ground
    g.fillStyle(0x56565f);
    g.fillRect(0, 310, W, H - 310);
    g.fillStyle(0x494952, 0.9);
    g.fillEllipse(300, 330, 700, 60);
    // litter
    this._scatter(c, "plastic", 6, { y: 340, scale: [1.6, 2.2] });
    this._scatter(c, "bag", 5, { y: 350, scale: [1.6, 2.2] });
    this._scatter(c, "metal", 4, { y: 330, scale: [1.5, 2] });
    this._scatter(c, "paper", 4, { y: 340, scale: [1.5, 2] });
    // toxic pool
    const pool = this.add.image(760, 470, "toxic").setScale(4).setDepth(0.6);
    c.add(pool);
    const oglow = this.add.image(160, 470, "oilspill").setScale(4).setDepth(0.6);
    c.add(oglow);
    // falling ash / rain particles
    this._sparkleField(c, 10, 0x9aa0a8);
  }

  _bgDark(c, g) {
    // stars
    for (let i = 0; i < 90; i++) {
      g.fillStyle(0xffffff, Math.random() * 0.8 + 0.2);
      g.fillCircle(Math.random() * W, Math.random() * H * 0.7, Math.random() * 1.6 + 0.5);
    }
    // dark mountain silhouettes
    g.fillStyle(0x0a1220);
    g.fillTriangle(-30, 330, 200, 150, 430, 330);
    g.fillTriangle(320, 330, 560, 170, 810, 330);
    g.fillTriangle(700, 330, 880, 200, 990, 330);
    g.fillStyle(0x07101c);
    g.fillRect(0, 320, W, H - 320);
    // glowing Earth in the distance
    g.fillStyle(0x3f9fd0, 0.4);
    g.fillCircle(700, 200, 95);
    g.fillStyle(0x2f7fb5);
    g.fillCircle(700, 200, 70);
    g.fillStyle(0x2e8b57);
    g.fillEllipse(690, 205, 46, 34);
    g.fillStyle(0xf7f1e3, 0.6);
    g.fillEllipse(760, 185, 24, 9);
    // lightning flash (tweened alpha by the scene)
    const flash = this.add
      .rectangle(0, 0, W, H, 0xffffff, 0)
      .setOrigin(0)
      .setDepth(0.6)
      .setAlpha(0);
    c.add(flash);
    this.time.addEvent({
      delay: 2600,
      loop: true,
      callback: () => {
        this.tweens.add({ targets: flash, alpha: { from: 0.7, to: 0 }, duration: 260, yoyo: false });
      },
    });
    this._sparkleField(c, 8, 0xf2d53f);
  }

  _bgMission(c, g) {
    // soft stars
    for (let i = 0; i < 40; i++) {
      g.fillStyle(0xffffff, Math.random() * 0.5 + 0.2);
      g.fillCircle(Math.random() * W, Math.random() * 140, Math.random() * 1.4 + 0.5);
    }
    const biomes = [
      { key: "tree", label: "Forest", icon: "tree" },
      { key: "coral", label: "Coral Sea", icon: "coral" },
      { key: "grass", label: "Grassland", icon: "grass" },
      { key: "lily", label: "Wetlands", icon: "lily" },
      { key: "pine", label: "Mountains", icon: "pine" },
    ];
    const cardW = 128;
    const gap = 30;
    const total = biomes.length * cardW + (biomes.length - 1) * gap;
    let x = W / 2 - total / 2 + cardW / 2;
    biomes.forEach((b, i) => {
      const cx = x;
      x += cardW + gap;
      // card panel
      const card = this.add.graphics().setDepth(0.5);
      card.fillStyle(0x0f2438, 0.9);
      card.fillRoundedRect(cx - cardW / 2, 150, cardW, 200, 14);
      card.lineStyle(3, 0x7cc98a, 1);
      card.strokeRoundedRect(cx - cardW / 2, 150, cardW, 200, 14);
      c.add(card);
      // number badge
      const num = this.add
        .text(cx, 178, `${i + 1}`, {
          fontFamily: FONT,
          fontSize: 18,
          color: "#15302a",
          backgroundColor: "#f2d53f",
          padding: { x: 8, y: 2 },
        })
        .setOrigin(0.5)
        .setDepth(0.6);
      c.add(num);
      // icon
      const icon = this.add.image(cx, 250, b.icon).setScale(2.6).setDepth(0.6);
      c.add(icon);
      this.tweens.add({ targets: icon, y: 250, scaleX: 2.7, scaleY: 2.7, duration: 1600, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      // label
      const lbl = this.add
        .text(cx, 320, b.label, {
          fontFamily: FONT,
          fontSize: 17,
          color: "#ffffff",
          align: "center",
          wordWrap: { width: cardW - 16 },
        })
        .setOrigin(0.5)
        .setDepth(0.6);
      c.add(lbl);
    });
    // title ribbon
    const ribbon = this.add.graphics().setDepth(0.5);
    ribbon.fillStyle(0x2e8b57, 0.95);
    ribbon.fillRoundedRect(W / 2 - 200, 86, 400, 46, 22);
    c.add(ribbon);
    const title = this.add
      .text(W / 2, 109, "MISSION: HEAL THE EARTH", {
        fontFamily: FONT,
        fontSize: 22,
        color: "#ffffff",
      })
      .setOrigin(0.5)
      .setDepth(0.6);
    c.add(title);
  }

  /** Tiny drifting light dots to keep the background alive. */
  _sparkleField(container, count, color) {
    for (let i = 0; i < count; i++) {
      const s = this.add
        .image(Math.random() * W, Math.random() * H, "sparkle")
        .setScale(Math.random() * 0.9 + 0.3)
        .setAlpha(0)
        .setDepth(0.9)
        .setTint(color || 0xffffff);
      container.add(s);
      this.tweens.add({
        targets: s,
        alpha: { from: 0, to: 0.7 },
        y: s.y - 20,
        duration: 1400 + Math.random() * 1600,
        delay: Math.random() * 1500,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    }
  }

  /** Twinkle the star dots that were drawn directly onto the graphics. */
  _twinkleStars(kind, container) {
    if (kind !== "dark") return;
    // The stars are baked into the graphics; add a few animated ones on top.
    this._sparkleField(container, 6, 0xffffff);
  }

  // ==================================================================
  // Portrait
  // ==================================================================
  _buildPortrait() {
    this.portraitWrap = this.add.container(0, 0).setScrollFactor(0).setDepth(3);

    const frame = this.add.graphics();
    frame.fillStyle(0x15302a, 0.95);
    frame.fillRoundedRect(40, 180, 220, 260, 18);
    frame.lineStyle(4, 0x7cc98a, 1);
    frame.strokeRoundedRect(40, 180, 220, 260, 18);
    this.portraitWrap.add(frame);

    // circular avatar ring
    const ring = this.add.graphics();
    ring.fillStyle(0xf7f1e3, 1);
    ring.fillCircle(150, 300, 92);
    ring.lineStyle(5, 0x2e8b57, 1);
    ring.strokeCircle(150, 300, 92);
    this.portraitWrap.add(ring);

    // the portrait sprite itself (animated while talking)
    this.portrait = this.add.sprite(150, 300, "portrait_earth_0").setScale(1.1);
    this.portraitWrap.add(this.portrait);

    // name plate
    this.namePlate = this.add.graphics();
    this.portraitWrap.add(this.namePlate);
    this.portraitName = this.add
      .text(150, 408, "", {
        fontFamily: FONT,
        fontSize: 20,
        color: "#f2d53f",
        align: "center",
        wordWrap: { width: 200 },
      })
      .setOrigin(0.5);
    this.portraitWrap.add(this.portraitName);

    // gentle idle bob
    this.tweens.add({
      targets: this.portrait,
      y: 296,
      duration: 1900,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
  }

  _setPortrait(key, name) {
    const base = key === "ranger" ? "portrait_ranger" : "portrait_earth";
    this.portrait.setTexture(base + "_0");
    this.portraitName.setText(name);
    this.namePlate.clear();
    this.namePlate.fillStyle(0x2e8b57, 1);
    this.namePlate.fillRoundedRect(60, 378, 180, 40, 20);
    this.namePlate.lineStyle(3, 0xf2d53f, 1);
    this.namePlate.strokeRoundedRect(60, 378, 180, 40, 20);
  }

  // ==================================================================
  // Dialogue box
  // ==================================================================
  _buildDialogue() {
    const dlg = this.add.graphics().setScrollFactor(0).setDepth(2);
    dlg.fillStyle(0xffffff, 0.95);
    dlg.fillRoundedRect(270, 200, 660, 250, 18);
    dlg.lineStyle(4, 0x2e8b57, 1);
    dlg.strokeRoundedRect(270, 200, 660, 250, 18);
    // little speaker triangle pointing at the portrait
    dlg.fillStyle(0xffffff, 0.95);
    dlg.fillTriangle(270, 300, 236, 275, 270, 250);
    dlg.lineStyle(4, 0x2e8b57, 1);
    dlg.lineBetween(270, 300, 236, 275);
    dlg.lineBetween(236, 275, 270, 250);

    this.dialogueText = this.add
      .text(300, 232, "", {
        fontFamily: FONT,
        fontSize: 24,
        color: "#15302a",
        wordWrap: { width: 600 },
        lineSpacing: 8,
      })
      .setScrollFactor(0)
      .setDepth(3);

    // blinking "keep going" arrow that appears once a line is fully typed
    this.arrow = this.add
      .text(902, 418, "▼", {
        fontFamily: FONT,
        fontSize: 22,
        color: "#2e8b57",
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(3)
      .setAlpha(0);
    this.tweens.add({
      targets: this.arrow,
      alpha: { from: 0, to: 1 },
      duration: 600,
      yoyo: true,
      repeat: -1,
    });
  }

  // ==================================================================
  // Story flow
  // ==================================================================
  _typeLine() {
    const chapter = CHAPTERS[this.chapterIndex];
    this.lineFinished = false;
    this.arrow.setAlpha(0);

    // swap portrait + background for this chapter
    this._setPortrait(chapter.portrait, chapter.speaker);
    this._showBackground(chapter.bg, this.chapterIndex > 0 ? CHAPTERS[this.chapterIndex - 1].bg : null);
    this.progressText.setText(`Chapter ${this.chapterIndex + 1} / ${CHAPTERS.length}`);

    const talkKey = chapter.portrait === "ranger" ? "talk_ranger" : "talk_earth";
    this.portrait.play(talkKey, true);

    const line = chapter.line;
    this.dialogueText.setText("");
    this.typeTween = this.tweens.addCounter({
      from: 0,
      to: line.length,
      duration: 30 * line.length,
      onUpdate: (t) => {
        this.dialogueText.setText(line.slice(0, Math.round(t.getValue())));
      },
      onComplete: () => {
        this.lineFinished = true;
        this.portrait.stop();
        this.portrait.setFrame(0);
        this.arrow.setAlpha(1);
        this.nextBtn.setAlpha(1);
        AudioManager.sfx("hover");
        this._scheduleAutoFinish();
      },
    });
  }

  _scheduleAutoFinish() {
    const isLast = this.chapterIndex >= CHAPTERS.length - 1;
    this.nextBtn._label.setText(isLast ? "Start Mission ▶" : "Next ▶");
    if (isLast && !this._autoTimer) {
      // "Automatically proceed to Level 1 after the story"
      this.hintText.setText("Auto-starting Level 1…");
      this._autoTimer = this.time.delayedCall(3200, () => this._finish());
    }
  }

  _advance() {
    if (this._finished) return;
    if (this.typeTween && this.typeTween.isPlaying()) {
      // Complete the current line instantly.
      this.typeTween.complete();
      return;
    }
    if (this._autoTimer) {
      this.time.removeEvent(this._autoTimer);
      this._autoTimer = null;
    }
    if (this.chapterIndex >= CHAPTERS.length - 1) {
      this._finish();
      return;
    }
    AudioManager.sfx("click");
    this.chapterIndex++;
    this._typeLine();
  }

  _finish() {
    if (this._finished) return;
    this._finished = true;
    GameState.hasSeenStory = true;
    SaveManager.save();
    AudioManager.sfx("click");

    this.cameras.main.fadeOut(500);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      // After the story, drop the player straight into Level 1 (Forest).
      this.scene.start("ForestScene");
    });
  }
}
