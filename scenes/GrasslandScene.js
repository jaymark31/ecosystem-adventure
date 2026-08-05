/* =====================================================================
   GrasslandScene - Level 3
   Objectives: remove invasive plants, sow native grasses, protect the
   grazing herds and repair their nests and burrows.

   Everything shared (map, player, HUD, missions, hazards, pickups) lives
   in BaseLevel; this file adds only grassland-flavoured content: the
   Marine Biologist story intro, rolling hills, swaying grass, ambient
   wildlife, observation towers, hidden collectibles, three extra
   characters and four random live events.
   ===================================================================== */

import BaseLevel from "./BaseLevel.js";
import AudioManager from "../scripts/AudioManager.js";
import GameState from "../scripts/GameState.js";
import { ACTION_POINTS } from "../scripts/ScoreManager.js";
import { splitIntoLines } from "../scripts/InteractiveContent.js";
import { LEVEL_BY_SCENE, clamp, randInt } from "../scripts/Utilities.js";

const GRASS_TILE = 32;

// Show the Marine Biologist intro at most once per game session.
let _grasslandIntroShown = false;

export default class GrasslandScene extends BaseLevel {
  constructor() {
    super(LEVEL_BY_SCENE["GrasslandScene"]);
  }

  create() {
    super.create();

    // Rolling hills, drifting wind, swaying grass and fences.
    this._spawnHills();
    this._spawnWindStreaks();
    this._spawnTallGrass();
    this._spawnFences();

    // Grazing herds, rabbits, birds and butterflies.
    this._spawnWildlife();

    // Binoculars observation towers.
    this._spawnTowers();

    // Hidden collectibles (tracks, samples, journal, photo, eco badge).
    this._spawnCollectibles();

    // The three helpers of the golden plains.
    this._spawnExtraNpcs();

    // Random live events: invasive spread, injured rabbit, nest building, grass fire.
    this._eventTimers = [];
    this._scheduleEvents();

    // Ambient soundscape: wind gusts, birds, insects, distant animals.
    this._soundTimer = this.time.addEvent({ delay: 9000, loop: true, callback: () => this._ambientSound() });

    // One-time story intro from the Marine Biologist.
    if (!GameState.completedLevels.includes("grassland") && !_grasslandIntroShown) {
      _grasslandIntroShown = true;
      this.time.delayedCall(1400, () => this._showMarineIntro());
    }

    this.events.once("shutdown", () => {
      this._eventTimers.forEach((t) => {
        if (t && t.remove) t.remove();
      });
      if (this._soundTimer) this._soundTimer.remove();
      if (this._fireTimer) this._fireTimer.remove();
      if (this._spreadTimer) this._spreadTimer.remove();
      if (this._nestTimer) this._nestTimer.remove();
      if (this._rabbitTimer) this._rabbitTimer.remove();
    });
  }

  update(time, delta) {
    super.update(time, delta);

    // Wind streaks drift gently across the plains.
    if (this._windStreaks) {
      this._windStreaks.forEach((s) => {
        s.wv.tilePositionX += s.speed * (delta / 1000);
      });
    }

    if (!this.player || !this.player.active || this.isPaused || this.levelDone) return;
    if (this.dialogue && this.dialogue.isOpen) return;
    this._dustOnPaths(delta);
  }

  // ==================================================================
  // ENVIRONMENT
  // ==================================================================
  _spawnHills() {
    const hills = [
      { cx: 0.18, cy: 0.3, rx: 900, ry: 120 },
      { cx: 0.5, cy: 0.16, rx: 700, ry: 90 },
      { cx: 0.82, cy: 0.26, rx: 1000, ry: 130 },
      { cx: 0.3, cy: 0.78, rx: 800, ry: 100 },
      { cx: 0.68, cy: 0.7, rx: 900, ry: 110 },
      { cx: 0.5, cy: 0.55, rx: 1100, ry: 140 },
    ];
    hills.forEach((h, i) => {
      const g = this.add.graphics();
      g.fillStyle(i % 2 === 0 ? 0x9ccb5a : 0x8dbb52, 0.16);
      g.fillEllipse(h.cx * this.W, h.cy * this.H, h.rx, h.ry);
      g.setDepth(0.5);
    });
  }

  _spawnWindStreaks() {
    this._windStreaks = [];
    const bands = [0.12, 0.3, 0.5, 0.72, 0.9];
    bands.forEach((frac, i) => {
      const wv = this.add
        .tileSprite(0, this.H * frac, this.W, 24, "wind_streak")
        .setOrigin(0, 0.5)
        .setDepth(8)
        .setAlpha(0.35);
      wv.tileScaleX = 1.2;
      this._windStreaks.push({ wv, speed: 12 + i * 6 });
    });
  }

  _spawnTallGrass() {
    const pts = this._samplePositions(40, 140);
    pts.forEach((p) => {
      const g = this.add.image(p.x, p.y, "tallgrass").setDepth(2);
      g.setScale(0.8 + Math.random() * 0.5);
      this.tweens.add({
        targets: g,
        angle: 4 + Math.random() * 3,
        duration: 1400 + Math.random() * 1200,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    });
  }

  _spawnFences() {
    const pts = this._samplePositions(10, 320);
    pts.forEach((p) => this.add.image(p.x, p.y, "fence").setDepth(2));
  }

  _dustOnPaths(delta) {
    const t = this._tileAt(this.player.x, this.player.y);
    if (t !== 4) {
      this._dustAcc = 0;
      return;
    }
    this._dustAcc = (this._dustAcc || 0) + delta;
    if (this._dustAcc > 240) {
      this._dustAcc = 0;
      this._spawnBurst(this.player.x + (Math.random() - 0.5) * 10, this.player.y + 12, "dust_particle", 3);
    }
  }

  // ==================================================================
  // WILDLIFE
  // ==================================================================
  _spawnWildlife() {
    // Grazing herds (deer + bison) roam the plains.
    this._herd = [];
    for (let i = 0; i < 6; i++) {
      const p = this._landSpot();
      if (!p) continue;
      const key = i % 2 === 0 ? "deer" : "bison";
      const a = this.add.image(p.x, p.y, key).setDepth(2);
      a.setScale(0.9 + Math.random() * 0.4);
      this._herd.push(a);
      this._wander(a, 60, 180);
    }

    // Rabbits hop about the meadow.
    this._rabbits = [];
    for (let i = 0; i < 5; i++) {
      const p = this._landSpot();
      if (!p) continue;
      const r = this.add.image(p.x, p.y, "rabbit").setDepth(2);
      this._rabbits.push(r);
      this._wander(r, 40, 120);
    }

    // Birds circle overhead.
    this._birds = [];
    for (let i = 0; i < 4; i++) {
      const b = this.add.image(-50, 70 + Math.random() * 180, "bird").setDepth(8);
      b.setScale(0.8 + Math.random() * 0.4);
      this._birds.push(b);
      this._flyBird(b);
    }

    // Butterflies flutter between flowers.
    this._butterflies = [];
    for (let i = 0; i < 6; i++) {
      const p = this._landSpot();
      if (!p) continue;
      const b = this.add.image(p.x, p.y, "butterfly").setDepth(2.5);
      this._butterflies.push(b);
      this._flutter(b);
    }
  }

  _wander(img, minD, maxD) {
    if (!img || !img.active) return;
    const tx = clamp(img.x + (Math.random() - 0.5) * 2 * maxD, 60, this.W - 60);
    const ty = clamp(img.y + (Math.random() - 0.5) * 2 * maxD, 60, this.H - 60);
    const dist = Math.max(minD, Phaser.Math.Distance.Between(img.x, img.y, tx, ty));
    img.setFlipX(tx < img.x);
    this.tweens.add({
      targets: img,
      x: tx,
      y: ty,
      duration: 1500 + dist * 6,
      ease: "Sine.easeInOut",
      onComplete: () => this._wander(img, minD, maxD),
    });
  }

  _flyBird(b) {
    this.tweens.add({
      targets: b,
      x: this.W + 60,
      duration: 24000 + Math.random() * 14000,
      ease: "Linear",
      onComplete: () => {
        b.x = -60;
        b.y = 70 + Math.random() * 180;
        this._flyBird(b);
      },
    });
  }

  _flutter(b) {
    const p = this._landSpot();
    const tx = p ? p.x : clamp(b.x + (Math.random() - 0.5) * 120, 60, this.W - 60);
    const ty = p ? p.y : clamp(b.y + (Math.random() - 0.5) * 120, 60, this.H - 60);
    b.setFlipX(tx < b.x);
    this.tweens.add({
      targets: b,
      x: tx,
      y: ty,
      duration: 900 + Math.random() * 900,
      ease: "Sine.easeInOut",
      onComplete: () => this._flutter(b),
    });
  }

  // ==================================================================
  // OBSERVATION TOWERS (Binoculars)
  // ==================================================================
  _spawnTowers() {
    const SPECIES = [
      {
        title: "A Bison Herd",
        lines: [
          "Bison are the grassland's gardeners — their grazing trims old grass and their hooves churn the soil.",
          "From the tower you watch the herd move like a golden river across the plain.",
        ],
        encyc: "grasslandhealth",
      },
      {
        title: "Songbirds & Butterflies",
        lines: [
          "From the tower you spot swallows swooping for insects and butterflies dancing over the wildflowers.",
          "Every flower and bird plays a role in the grassland's web of life.",
        ],
        encyc: "grasslandwildflowers",
      },
    ];
    const pts = this._samplePositions(2, 700);
    pts.forEach((p, i) => {
      const def = SPECIES[i % SPECIES.length];
      const img = this.add.image(p.x, p.y, "tower").setDepth(6);
      const bonus = { given: false };
      this.interaction.add({
        x: p.x,
        y: p.y,
        radius: 90,
        label: "Climb & observe wildlife",
        sprite: img,
        depth: 6,
        onInteract: () => {
          if (!this.inventory.has("binoculars")) {
            this._needTool("binoculars", "observe wildlife");
            return false;
          }
          this.dialogue.showInfo({ title: def.title, lines: def.lines });
          AudioManager.sfx("read");
          if (!bonus.given) {
            bonus.given = true;
            const res = this.score.awardGoodAction(ACTION_POINTS.observe, "observe");
            this.score.unlockEncyclopedia(def.encyc);
            this.hud.floatScore(p.x, p.y, `+${res.awarded}`, "#c2e39a");
            this.hud.setCombo(res.active, res.combo);
            this.notifications.notify("+Encyclopedia entry unlocked", { color: "#c2e39a", icon: "binoculars" });
          }
          return true;
        },
      });
    });
  }

  // ==================================================================
  // COLLECTIBLES
  // ==================================================================
  _spawnCollectibles() {
    const spots = this._samplePositions(6, 420);
    const defs = [
      { key: "tracks", name: "Animal Tracks", points: 25, encyc: "grasslandtracks" },
      { key: "plant_sample", name: "Native Plant Sample", points: 25, encyc: "nativespecies" },
      { key: "journal", name: "Field Journal", points: 30, encyc: "grasslandhealth" },
      { key: "photo", name: "Rare Flower Photo", points: 30, encyc: "grasslandwildflowers" },
      { key: "tracks", name: "Fox Pugmarks", points: 25, encyc: "grasslandtracks" },
      { key: "plant_sample", name: "Wildflower Specimen", points: 25, encyc: "nativespecies" },
    ];
    spots.forEach((p, i) => {
      const d = defs[i % defs.length];
      this._makePickup(p.x, p.y, d.key, { kind: "treasure", points: d.points, name: d.name, encyc: d.encyc });
    });

    // The real prize: the Grassland Eco Badge, tucked away in the meadow.
    const badge = this._samplePositions(1, 800);
    if (badge.length) {
      this._makePickup(badge[0].x, badge[0].y, "badge", { kind: "badge", points: 50, badgeId: "badge_grassland", badgeName: "Grassland Eco Badge" });
    }
  }

  // ==================================================================
  // EXTRA NPCS
  // ==================================================================
  _spawnExtraNpcs() {
    const npcs = this.levelConfig.npcs || [];
    npcs.forEach((def, i) => {
      const pts = this._samplePositions(1, 380);
      if (!pts.length) return;
      const p = pts[0];
      const img = this.add.image(p.x, p.y, def.texture).setDepth(7);
      this.tweens.add({
        targets: img,
        y: p.y - 3,
        duration: 1200 + i * 200,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
      this.interaction.add({
        x: p.x,
        y: p.y,
        radius: 80,
        label: `Talk to ${def.name}`,
        sprite: img,
        depth: 7,
        oneShot: false,
        onInteract: () => {
          this.interaction.setLocked(true);
          this.dialogue.openDialogue({
            name: def.name,
            textureKey: def.texture,
            lines: splitIntoLines(def.message, 44),
            onClose: () => this.interaction.setLocked(false),
          });
        },
      });
    });
  }

  // ==================================================================
  // RANDOM EVENTS
  // ==================================================================
  _scheduleEvents() {
    this._eventTimers.push(
      this.time.addEvent({ delay: 18000, loop: true, callback: () => this._invasiveSpread() }),
      this.time.addEvent({ delay: 28000, loop: true, callback: () => this._injuredRabbit() }),
      this.time.addEvent({ delay: 23000, loop: true, callback: () => this._nestBuilding() }),
      this.time.addEvent({ delay: 32000, loop: true, callback: () => this._grassFire() })
    );
  }

  /** Invasive weeds spreading across the meadow — a bonus "remove" task. */
  _invasiveSpread() {
    if (this.levelDone || this.isPaused || !this.player || this._spreadEvent) return;
    const remove = this.mission.objectives.find((o) => o.key === "remove");
    if (remove && remove.done) return;
    const p = this._nearPlayer(280);
    if (!p) return;
    const img = this.add.image(p.x, p.y, "invasive").setDepth(6);
    const id = "invasive_spread_" + Date.now();
    this.interaction.add({
      id,
      x: p.x,
      y: p.y,
      radius: 82,
      label: "Pull out the invasive weeds",
      sprite: img,
      depth: 6,
      onInteract: () => {
        img.destroy();
        this.interaction.remove(id);
        this._spawnBurst(p.x, p.y, "sparkle", 8);
        const res = this.score.awardGoodAction(ACTION_POINTS.remove, "remove");
        this.score.changeHealth(5);
        this.mission.updateProgress("remove");
        this.hud.floatScore(p.x, p.y, `+${res.awarded}`, "#c2e39a");
        this.hud.setCombo(res.active, res.combo);
        this.ui.toast("🌿 Invasive weeds removed! +5 Eco Health", "#c2e39a");
        AudioManager.sfx("clean");
        this._clearEvent("_spreadEvent", "_spreadTimer");
        return true;
      },
    });
    this._spreadEvent = { id };
    this._spreadTimer = this.time.delayedCall(25000, () => this._clearEvent("_spreadEvent", "_spreadTimer"));
  }

  /** A live rescue: an injured rabbit that needs the Habitat Repair Kit. */
  _injuredRabbit() {
    if (this.levelDone || this.isPaused || !this.player || this._rabbitEvent) return;
    const rescue = this.mission.objectives.find((o) => o.key === "rescue");
    if (rescue && rescue.done) return;
    const p = this._nearPlayer(320);
    if (!p) return;
    const img = this.add.image(p.x, p.y, "rabbit").setDepth(6).setScale(0.95);
    const id = "injured_rabbit_" + Date.now();
    this.interaction.add({
      id,
      x: p.x,
      y: p.y,
      radius: 82,
      label: "Help the injured rabbit",
      sprite: img,
      depth: 6,
      onInteract: () => {
        if (!this.inventory.has("habitat_repair_kit")) {
          this._needTool("habitat_repair_kit", "help the injured rabbit");
          return false;
        }
        this.inventory.remove("habitat_repair_kit", 1);
        this.tweens.add({
          targets: img,
          y: p.y - 70,
          alpha: 0,
          angle: 360,
          duration: 1100,
          ease: "Quad.easeIn",
          onComplete: () => img.destroy(),
        });
        this._spawnBurst(p.x, p.y, "sparkle", 14);
        this._spawnBurst(p.x, p.y, "leaf_particle", 8);
        const res = this.score.awardGoodAction(60, "rescue");
        this.score.bumpStat("animalsRescued");
        this.score.changeHealth(10);
        this.mission.updateProgress("rescue");
        this.hud.floatScore(p.x, p.y, `+${res.awarded}`, "#ffd2f0");
        this.hud.setCombo(res.active, res.combo);
        this.ui.toast("🐇 Injured rabbit saved! +10 Eco Health", "#ffd2f0");
        this.notifications.notify("+Injured Rabbit Rescued", { color: "#ffd2f0", icon: "habitat_repair_kit" });
        AudioManager.sfx("rescue");
        this.interaction.remove(id);
        this._clearEvent("_rabbitEvent", "_rabbitTimer");
        return true;
      },
    });
    this._rabbitEvent = { id };
    this._rabbitTimer = this.time.delayedCall(30000, () => this._clearEvent("_rabbitEvent", "_rabbitTimer"));
  }

  /** A bird building a nest — observe it with the binoculars for a bonus. */
  _nestBuilding() {
    if (this.levelDone || this.isPaused || !this.player || this._nestEvent) return;
    const p = this._nearPlayer(300);
    if (!p) return;
    const img = this.add.image(p.x, p.y, "bird").setDepth(6).setScale(0.9);
    const id = "nest_building_" + Date.now();
    this.interaction.add({
      id,
      x: p.x,
      y: p.y,
      radius: 82,
      label: "Watch the bird build a nest",
      sprite: img,
      depth: 6,
      onInteract: () => {
        if (!this.inventory.has("binoculars")) {
          this._needTool("binoculars", "watch the nest-building");
          return false;
        }
        this._spawnBurst(p.x, p.y, "leaf_particle", 8);
        const res = this.score.awardGoodAction(ACTION_POINTS.observe, "observe");
        this.score.unlockEncyclopedia("grasslandhealth");
        this.score.changeHealth(5);
        this.hud.floatScore(p.x, p.y, `+${res.awarded}`, "#c2e39a");
        this.hud.setCombo(res.active, res.combo);
        this.ui.toast("🪺 Nest-building spotted! +5 Eco Health", "#c2e39a");
        this.dialogue.showInfo({
          title: "A Nest in the Making",
          lines: [
            "The little bird weaves dry grass into a snug cup high in the meadow.",
            "A safe nest means chicks can hatch — every repaired habitat helps families like this one.",
          ],
        });
        AudioManager.sfx("read");
        this.interaction.remove(id);
        this._clearEvent("_nestEvent", "_nestTimer");
        return true;
      },
    });
    this._nestEvent = { id };
    this._nestTimer = this.time.delayedCall(22000, () => this._clearEvent("_nestEvent", "_nestTimer"));
  }

  /** A small grass fire requiring early reporting — non-dangerous. */
  _grassFire() {
    if (this.levelDone || this.isPaused || !this.player || this._fireEvent) return;
    const p = this._nearPlayer(300);
    if (!p) return;
    const img = this.add.image(p.x, p.y, "fire_0").setDepth(6);
    this.tweens.add({ targets: img, alpha: 0.75, duration: 500, yoyo: true, repeat: -1 });
    const id = "grass_fire_" + Date.now();
    this.interaction.add({
      id,
      x: p.x,
      y: p.y,
      radius: 86,
      label: "Stomp out the small grass fire",
      sprite: img,
      depth: 6,
      onInteract: () => {
        img.destroy();
        this.interaction.remove(id);
        this._spawnBurst(p.x, p.y, "dust_particle", 12);
        this._spawnBurst(p.x, p.y, "sparkle", 6);
        const res = this.score.awardGoodAction(ACTION_POINTS.report, "report");
        this.score.changeHealth(5);
        this.hud.floatScore(p.x, p.y, `+${res.awarded}`, "#f2d53f");
        this.hud.setCombo(res.active, res.combo);
        this.ui.toast("🔥 Small grass fire put out! +5 Eco Health", "#f2d53f");
        this.notifications.notify("+Grass fire reported & extinguished", { color: "#f2d53f", icon: "fire_0" });
        AudioManager.sfx("clean");
        this._clearEvent("_fireEvent", "_fireTimer");
        return true;
      },
    });
    this._fireEvent = { id };
    this.ui.toast("⚠ A small grass fire broke out nearby — put it out quickly!", "#ff9a9a");
    this._fireTimer = this.time.delayedCall(20000, () => this._clearEvent("_fireEvent", "_fireTimer"));
  }

  _clearEvent(eventKey, timerKey) {
    const e = this[eventKey];
    if (e) {
      this.interaction.remove(e.id);
      this[eventKey] = null;
    }
    if (this[timerKey]) {
      this[timerKey].remove();
      this[timerKey] = null;
    }
  }

  // ==================================================================
  // STORY INTRO + SOUNDSCAPE
  // ==================================================================
  _showMarineIntro() {
    if (this.levelDone || !this.dialogue) return;
    this.interaction.setLocked(true);
    this.dialogue.openDialogue({
      name: "Marine Biologist",
      textureKey: "npc_biologist",
      finalButtonLabel: "Continue ▶",
      lines: [
        "Welcome to the golden grassland, Eco Ranger! I'm the Marine Biologist — I study how life moves between land and sea.",
        "Invasive plants are stealing the meadow, grazing herds are in trouble and the nests and burrows are falling apart.",
        "Rip out the invaders, sow native grasses with your Native Plant Kit and repair habitats with the Habitat Repair Kit.",
        "Climb the towers to observe wildlife with your binoculars — and put out any small grass fires. The plains are counting on you!",
      ],
      onClose: () => this.interaction.setLocked(false),
    });
  }

  _ambientSound() {
    if (this.levelDone || this.isPaused || !this.player) return;
    const sounds = ["bird", "insect", "wind", "animal"];
    const pick = sounds[Math.floor(Math.random() * sounds.length)];
    if (Math.random() < 0.7) AudioManager.sfx(pick);
  }

  // ==================================================================
  // POSITION HELPERS
  // ==================================================================
  _landSpot() {
    for (let i = 0; i < 60; i++) {
      const x = randInt(2, Math.floor(this.W / GRASS_TILE) - 3) * GRASS_TILE + GRASS_TILE / 2;
      const y = randInt(2, Math.floor(this.H / GRASS_TILE) - 3) * GRASS_TILE + GRASS_TILE / 2;
      const t = this._tileAt(x, y);
      if (t === 0 || t === 3 || t === 4) return { x, y };
    }
    return this._ensureLand(this.spawn.x + 160, this.spawn.y);
  }

  _nearPlayer(maxD) {
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = 140 + Math.random() * maxD;
      const x = clamp(this.player.x + Math.cos(a) * d, 60, this.W - 60);
      const y = clamp(this.player.y + Math.sin(a) * d, 60, this.H - 60);
      if (this._walkable(x, y, false)) return { x, y };
    }
    return null;
  }
}
