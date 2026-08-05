/* =====================================================================
   OceanScene - Level 2
   Objectives: remove plastic waste, rescue trapped sea animals, restore
   coral reefs and report the oil spill to the Ocean Patrol.

   Everything shared (map, player, HUD, missions, hazards, pickups) lives
   in BaseLevel; this file adds only ocean-flavoured content: the Forest
   Ranger story intro, animated waves, ambient sea life, hidden ocean
   collectibles, four extra characters and random live events.
   ===================================================================== */

import BaseLevel from "./BaseLevel.js";
import Enemy from "../scripts/Enemy.js";
import AudioManager from "../scripts/AudioManager.js";
import GameState from "../scripts/GameState.js";
import { ACTION_POINTS } from "../scripts/ScoreManager.js";
import { splitIntoLines } from "../scripts/InteractiveContent.js";
import { LEVEL_BY_SCENE, choose, clamp, randInt } from "../scripts/Utilities.js";

const OCEAN_TILE = 32;

// Show the Forest Ranger intro at most once per game session.
let _oceanIntroShown = false;

export default class OceanScene extends BaseLevel {
  constructor() {
    super(LEVEL_BY_SCENE["OceanScene"]);
  }

  create() {
    super.create();

    // Sea surface shimmer + ambient reef life.
    this._spawnWaves();
    this._spawnAmbientLife();

    // Hidden beachcomber treasures (shells, journal, photo, eco badge).
    this._spawnCollectibles();

    // The four helpers of the Coral Sea (Dr. Waverly, Leo, Fenn, Vera).
    this._spawnExtraNpcs();

    // Random live events: drifting plastic, injured turtles, oil leaks.
    this._eventTimers = [];
    this._scheduleEvents();

    // Splash when the ranger wades into the water.
    this._wasInWater = this._inWater(this.player.x, this.player.y);

    // Extra reward the moment the oil spill is reported.
    this.onOilSpillReported = () => this._oilSpillReported();

    // One-time story intro from the Forest Ranger.
    if (!GameState.completedLevels.includes("ocean") && !_oceanIntroShown) {
      _oceanIntroShown = true;
      this.time.delayedCall(1400, () => this._showForestIntro());
    }

    this.events.once("shutdown", () => {
      this._eventTimers.forEach((t) => {
        if (t && t.remove) t.remove();
      });
      if (this._turtleTimer) this._turtleTimer.remove();
      if (this._leakTimer) this._leakTimer.remove();
    });
  }

  update(time, delta) {
    super.update(time, delta);

    // Rolling wave bands.
    if (this._waveBands) {
      this._waveBands.forEach((b) => {
        b.wv.tilePositionX += b.speed * (delta / 1000);
      });
    }

    // Splash effect when entering the water.
    if (!this.player || !this.player.active || this.isPaused || this.levelDone) return;
    const inWater = this._inWater(this.player.x, this.player.y);
    if (inWater && !this._wasInWater) {
      this._spawnBurst(this.player.x, this.player.y, "bubble_particle", 10);
      this._spawnBurst(this.player.x, this.player.y, "sparkle", 4);
      AudioManager.sfx("splash");
      this.hud.floatScore(this.player.x, this.player.y, "splash!", "#9fd4f0");
    }
    this._wasInWater = inWater;
  }

  // ==================================================================
  // WAVES
  // ==================================================================
  _spawnWaves() {
    this._waveBands = [];
    const bands = [0.16, 0.38, 0.6, 0.84];
    bands.forEach((frac, i) => {
      const wv = this.add
        .tileSprite(0, this.H * frac, this.W, 18, "water_wave")
        .setOrigin(0, 0.5)
        .setDepth(0.55)
        .setAlpha(0.22);
      wv.tileScaleX = 1.5;
      this._waveBands.push({ wv, speed: 9 + i * 5 });
    });
  }

  // ==================================================================
  // AMBIENT LIFE
  // ==================================================================
  _spawnAmbientLife() {
    // Fish drifting through the open water.
    this._fish = [];
    for (let i = 0; i < 9; i++) {
      const p = this._waterSpot();
      if (!p) continue;
      const f = this.add.image(p.x, p.y, "fish").setDepth(1.5);
      f.setScale(0.9 + Math.random() * 0.6);
      this._fish.push(f);
      this._swimFish(f);
    }

    // Seabirds gliding across the sky.
    this._seabirds = [];
    for (let i = 0; i < 4; i++) {
      const b = this.add.image(-50, 70 + Math.random() * 140, "seabird").setDepth(8);
      b.setScale(0.8 + Math.random() * 0.4);
      this._seabirds.push(b);
      this._flyBird(b);
    }

    // Crabs scuttling on the sand.
    this._crabs = [];
    for (let i = 0; i < 5; i++) {
      const p = this._landSpot();
      if (!p) continue;
      const c = this.add.image(p.x, p.y, "crab").setDepth(2);
      this._crabs.push(c);
      this.tweens.add({
        targets: c,
        x: c.x + 14,
        duration: 900 + Math.random() * 700,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    }
  }

  _swimFish(f) {
    const dir = Math.random() < 0.5 ? 1 : -1;
    f.setFlipX(dir < 0);
    this.tweens.add({
      targets: f,
      x: f.x + dir * (90 + Math.random() * 90),
      y: f.y + (Math.random() - 0.5) * 40,
      duration: 1600 + Math.random() * 1000,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
      onStart: () => f.setFlipX(dir < 0),
      onYoyo: () => f.setFlipX(dir > 0),
      onRepeat: () => f.setFlipX(dir > 0),
    });
  }

  _flyBird(b) {
    this.tweens.add({
      targets: b,
      x: this.W + 60,
      duration: 26000 + Math.random() * 14000,
      ease: "Linear",
      onComplete: () => {
        b.x = -60;
        b.y = 70 + Math.random() * 140;
        this._flyBird(b);
      },
    });
  }

  // ==================================================================
  // COLLECTIBLES
  // ==================================================================
  _spawnCollectibles() {
    const spots = this._samplePositions(6, 420, { allowWater: true });
    const defs = [
      { key: "shell", name: "Golden Seashell", points: 25 },
      { key: "starfish", name: "Sea Star", points: 25 },
      { key: "journal", name: "Captain's Journal", points: 30 },
      { key: "photo", name: "Old Underwater Photo", points: 30 },
      { key: "shell", name: "Pearl Shell", points: 25 },
      { key: "starfish", name: "Beachcomber Starfish", points: 25 },
    ];
    spots.forEach((p, i) => {
      const d = defs[i % defs.length];
      this._makePickup(p.x, p.y, d.key, { kind: "treasure", points: d.points, name: d.name });
    });

    // The real prize: the Ocean Eco Badge, tucked away in the water.
    const badge = this._samplePositions(1, 800, { allowWater: true });
    if (badge.length) {
      this._makePickup(badge[0].x, badge[0].y, "badge", { kind: "badge", points: 50 });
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
      this.time.addEvent({ delay: 14000, loop: true, callback: () => this._driftingPlastic() }),
      this.time.addEvent({ delay: 26000, loop: true, callback: () => this._injuredTurtle() }),
      this.time.addEvent({ delay: 20000, loop: true, callback: () => this._oilLeak() })
    );
  }

  /** Extra plastic washed in on the tide — bonus trash pickups. */
  _driftingPlastic() {
    if (this.levelDone || this.isPaused || !this.player) return;
    if (Math.random() > 0.6) return;
    const n = 1 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) {
      const p = this._waterSpotNearPlayer(260);
      if (!p) return;
      this._makePickup(p.x, p.y, choose(["plastic", "bag", "ring"]), {
        kind: "trash",
        points: ACTION_POINTS.collect,
      });
    }
    AudioManager.sfx("notification");
    this.ui.toast("Drifting plastic washed in — grab it!", "#7cc98a");
  }

  /** A live rescue: an injured turtle that needs the Marine Rescue Kit. */
  _injuredTurtle() {
    if (this.levelDone || this.isPaused || !this.player || this._turtleEvent) return;
    const rescue = this.mission.objectives.find((o) => o.key === "rescue");
    if (rescue && rescue.progress >= rescue.target) return;
    const p = this._waterSpotNearPlayer(340);
    if (!p) return;
    const img = this.add.image(p.x, p.y, "turtle").setDepth(6).setScale(0.9);
    const id = "injured_turtle_" + Date.now();
    this.interaction.add({
      id,
      x: p.x,
      y: p.y,
      radius: 82,
      label: "Rescue the injured turtle",
      sprite: img,
      depth: 6,
      onInteract: () => {
        if (!this.inventory.has("marine_rescue_kit")) {
          this._needTool("marine_rescue_kit", "rescue the injured turtle");
          return false;
        }
        this._rescueInjuredTurtle(img, p);
        return true;
      },
    });
    this._turtleEvent = { id };
    this._turtleTimer = this.time.delayedCall(30000, () => this._clearTurtleEvent());
  }

  _rescueInjuredTurtle(img, p) {
    this.inventory.remove("marine_rescue_kit", 1);
    this.tweens.add({
      targets: img,
      y: p.y - 70,
      alpha: 0,
      angle: 360,
      duration: 1100,
      ease: "Quad.easeIn",
      onComplete: () => img.destroy(),
    });
    this._spawnBurst(p.x, p.y, "bubble_particle", 14);
    this._spawnBurst(p.x, p.y, "sparkle", 8);
    const res = this.score.awardGoodAction(60, "rescue");
    this.score.bumpStat("animalsRescued");
    this.score.changeHealth(10);
    this.mission.updateProgress("rescue");
    this.hud.floatScore(p.x, p.y, `+${res.awarded}`, "#ffd2f0");
    this.hud.setCombo(res.active, res.combo);
    this.ui.toast("🐢 Injured turtle saved! +10 Eco Health", "#ffd2f0");
    this.notifications.notify("+Injured Turtle Rescued", { color: "#ffd2f0", icon: "marine_kit" });
    AudioManager.sfx("rescue");
    this.interaction.remove(this._turtleEvent ? this._turtleEvent.id : null);
    if (this._turtleTimer) {
      this._turtleTimer.remove();
      this._turtleTimer = null;
    }
    this._turtleEvent = null;
  }

  _clearTurtleEvent() {
    if (!this._turtleEvent) return;
    this.interaction.remove(this._turtleEvent.id);
    this._turtleEvent = null;
    this._turtleTimer = null;
  }

  /** A sudden oil leak: a temporary drifting hazard near the player. */
  _oilLeak() {
    if (this.levelDone || this.isPaused || !this.player || this._leak) return;
    const p = this._waterSpotNearPlayer(320);
    if (!p) return;
    const leak = new Enemy(this, "oilspill", p.x, p.y, {
      speed: 55,
      range: 220,
      bounds: { minX: 0, minY: 0, maxX: this.W, maxY: this.H },
    });
    this.enemyGroup.add(leak);
    this._leak = leak;
    this.ui.toast("⚠ Oil leak spotted nearby — steer clear!", "#ff9a9a");
    this.notifications.notify("Oil leak!", { color: "#ff9a9a", icon: "oilspill" });
    this._leakTimer = this.time.delayedCall(14000, () => {
      if (this._leak && this._leak.active) {
        this.enemyGroup.remove(this._leak);
        this._leak.destroy();
      }
      this._leak = null;
    });
  }

  // ==================================================================
  // STORY INTRO + REPORT REWARD
  // ==================================================================
  _showForestIntro() {
    if (this.levelDone || !this.dialogue) return;
    this.interaction.setLocked(true);
    this.dialogue.openDialogue({
      name: "Forest Ranger",
      textureKey: "npc_rosa",
      lines: [
        "Great work in the forest, Eco Ranger! The trees are thriving again.",
        "Now the Coral Sea needs you. Plastic, nets and an oil spill are hurting the reef.",
        "Clean the water, free the trapped animals, restore the corals and report the oil spill with your Communication Device.",
        "Mind the drifting spills — and keep an eye out for injured turtles. Good luck!"
      ],
      onClose: () => this.interaction.setLocked(false),
    });
  }

  _oilSpillReported() {
    AudioManager.sfx("fanfare");
    this.score.changeHealth(15);
    this.hud.floatScore(this.player.x, this.player.y, "+15 Eco Health", "#7cc98a");
    this.ui.toast("📡 The Ocean Patrol is on its way! +15 Eco Health", "#7cc98a", 2800);
    this.notifications.notify("Patrol dispatched to the spill!", { color: "#7cc98a", icon: "comm_device" });
  }

  // ==================================================================
  // POSITION HELPERS
  // ==================================================================
  _waterSpot() {
    for (let i = 0; i < 40; i++) {
      const x = randInt(3, Math.floor(this.W / OCEAN_TILE) - 4) * OCEAN_TILE + OCEAN_TILE / 2;
      const y = randInt(3, Math.floor(this.H / OCEAN_TILE) - 4) * OCEAN_TILE + OCEAN_TILE / 2;
      if (this._tileAt(x, y) === 2) return { x, y };
    }
    return { x: this.spawn.x + 200, y: this.spawn.y };
  }

  _landSpot() {
    for (let i = 0; i < 60; i++) {
      const x = randInt(2, Math.floor(this.W / OCEAN_TILE) - 3) * OCEAN_TILE + OCEAN_TILE / 2;
      const y = randInt(2, Math.floor(this.H / OCEAN_TILE) - 3) * OCEAN_TILE + OCEAN_TILE / 2;
      const t = this._tileAt(x, y);
      if (t === 0 || t === 3) return { x, y };
    }
    return this._ensureLand(this.spawn.x + 160, this.spawn.y);
  }

  _waterSpotNearPlayer(maxD) {
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = 120 + Math.random() * maxD;
      const x = clamp(this.player.x + Math.cos(a) * d, 60, this.W - 60);
      const y = clamp(this.player.y + Math.sin(a) * d, 60, this.H - 60);
      if (this._tileAt(x, y) === 2) return { x, y };
    }
    return null;
  }
}
