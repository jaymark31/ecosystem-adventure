/* =====================================================================
   WetlandScene - Level 4
   Objectives: clean polluted water pools, rescue trapped wetland animals,
   restore aquatic plants and remove waste. Learn about wetland
   ecosystems, water filtration, flood prevention and migratory birds.

   Everything shared (map, player, HUD, missions, hazards, pickups) lives
   in BaseLevel; this file adds only wetland-flavoured content: the
   Wildlife Researcher story intro, drifting mist and reeds, water birds
   and dragonflies, observation towers for the wildlife camera, hidden
   collectibles, four extra characters and four random live events.
   ===================================================================== */

import BaseLevel from "./BaseLevel.js";
import AudioManager from "../scripts/AudioManager.js";
import GameState from "../scripts/GameState.js";
import { ACTION_POINTS } from "../scripts/ScoreManager.js";
import { splitIntoLines } from "../scripts/InteractiveContent.js";
import { LEVEL_BY_SCENE, clamp, randInt } from "../scripts/Utilities.js";

const WETLAND_TILE = 32;

// Show the Wildlife Researcher intro at most once per game session.
let _wetlandIntroShown = false;

export default class WetlandScene extends BaseLevel {
  constructor() {
    super(LEVEL_BY_SCENE["WetlandScene"]);
  }

  create() {
    super.create();

    // Drifting mist, swaying reeds, lily pads and soft marsh light.
    this._spawnMist();
    this._spawnReeds();
    this._spawnLilyPads();
    this._spawnMarshLight();

    // Ducks, herons, frogs, dragonflies and migrating flocks.
    this._spawnWildlife();

    // Observation towers for the wildlife camera.
    this._spawnTowers();

    // Hidden collectibles (feathers, samples, journal, photo, eco badge).
    this._spawnCollectibles();

    // The four helpers of the marsh.
    this._spawnExtraNpcs();

    // Random live events: toxic seep, injured duck, migrating flock, litter wash.
    this._eventTimers = [];
    this._scheduleEvents();

    // Ambient soundscape: frogs, ducks, birds and distant animals.
    this._soundTimer = this.time.addEvent({ delay: 9000, loop: true, callback: () => this._ambientSound() });

    // One-time story intro from the Wildlife Researcher.
    if (!GameState.completedLevels.includes("wetland") && !_wetlandIntroShown) {
      _wetlandIntroShown = true;
      this.time.delayedCall(1400, () => this._showResearcherIntro());
    }

    this.events.once("shutdown", () => {
      this._eventTimers.forEach((t) => {
        if (t && t.remove) t.remove();
      });
      if (this._soundTimer) this._soundTimer.remove();
      if (this._seepTimer) this._seepTimer.remove();
      if (this._duckTimer) this._duckTimer.remove();
      if (this._flockTimer) this._flockTimer.remove();
      if (this._washTimer) this._washTimer.remove();
    });
  }

  update(time, delta) {
    super.update(time, delta);

    // Mist banks drift gently across the marsh.
    if (this._mist) {
      this._mist.forEach((m) => {
        m.wv.tilePositionX += m.speed * (delta / 1000);
      });
    }

    if (!this.player || !this.player.active || this.isPaused || this.levelDone) return;
    if (this.dialogue && this.dialogue.isOpen) return;
    this._ripplesOnWater(delta);
  }

  // ==================================================================
  // ENVIRONMENT
  // ==================================================================
  _spawnMist() {
    this._mist = [];
    const bands = [0.14, 0.32, 0.5, 0.7, 0.88];
    bands.forEach((frac, i) => {
      const wv = this.add
        .tileSprite(0, this.H * frac, this.W, 32, "mist")
        .setOrigin(0, 0.5)
        .setDepth(8)
        .setAlpha(0.3);
      wv.tileScaleX = 1.4;
      this._mist.push({ wv, speed: 10 + i * 4 });
    });
  }

  _spawnReeds() {
    const pts = this._samplePositions(46, 120, { allowWater: true });
    pts.forEach((p) => {
      const key = Math.random() < 0.5 ? "reeds" : "cattail";
      const g = this.add.image(p.x, p.y, key).setDepth(2);
      g.setScale(0.8 + Math.random() * 0.5);
      this.tweens.add({
        targets: g,
        angle: 3 + Math.random() * 2,
        duration: 1600 + Math.random() * 1400,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    });
  }

  _spawnLilyPads() {
    const pts = this._samplePositions(30, 200, { allowWater: true });
    pts.forEach((p) => {
      if (this._tileAt(p.x, p.y) !== 2) return;
      const pad = this.add.image(p.x, p.y, "lily").setDepth(1.5);
      pad.setScale(0.7 + Math.random() * 0.6);
      this.tweens.add({
        targets: pad,
        angle: 5 + Math.random() * 4,
        duration: 2600 + Math.random() * 2000,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    });
  }

  _spawnMarshLight() {
    const pts = this._samplePositions(14, 260, { allowWater: true });
    pts.forEach((p) => {
      const glow = this.add.circle(p.x, p.y, 26, 0xbfe8d0, 0.06);
      glow.setDepth(0.6);
      this.tweens.add({
        targets: glow,
        scale: 1.3,
        alpha: 0.02,
        duration: 2400 + Math.random() * 1600,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    });
  }

  _ripplesOnWater(delta) {
    const t = this._tileAt(this.player.x, this.player.y);
    if (t !== 2) {
      this._rippleAcc = 0;
      return;
    }
    this._rippleAcc = (this._rippleAcc || 0) + delta;
    if (this._rippleAcc > 300) {
      this._rippleAcc = 0;
      this._spawnBurst(this.player.x + (Math.random() - 0.5) * 10, this.player.y + 12, "bubble_particle", 3);
    }
  }

  // ==================================================================
  // WILDLIFE
  // ==================================================================
  _spawnWildlife() {
    // Ducks glide across the pools.
    this._ducks = [];
    for (let i = 0; i < 6; i++) {
      const p = this._waterSpot();
      if (!p) continue;
      const a = this.add.image(p.x, p.y, "duck_0").setDepth(2);
      a.setScale(0.9 + Math.random() * 0.4);
      this._ducks.push(a);
      this._wanderWater(a, 60, 180);
    }

    // Herons wade along the banks.
    this._herons = [];
    for (let i = 0; i < 4; i++) {
      const p = this._landSpot();
      if (!p) continue;
      const a = this.add.image(p.x, p.y, "heron_0").setDepth(2);
      this._herons.push(a);
      this._wander(a, 50, 140);
    }

    // Frogs hop between the pools.
    this._frogs = [];
    for (let i = 0; i < 5; i++) {
      const p = this._landSpot();
      if (!p) continue;
      const r = this.add.image(p.x, p.y, "frog_0").setDepth(2);
      this._frogs.push(r);
      this._hop(r);
    }

    // Dragonflies dart over the water.
    this._dragonflies = [];
    for (let i = 0; i < 5; i++) {
      const p = this._waterSpot();
      if (!p) continue;
      const b = this.add.image(p.x, p.y, "dragonfly_0").setDepth(2.5);
      this._dragonflies.push(b);
      this._dart(b);
    }

    // Migrating flocks pass overhead.
    this._flocks = [];
    for (let i = 0; i < 3; i++) {
      const b = this.add.image(-60, 60 + Math.random() * 160, "migratory_bird_0").setDepth(8);
      b.setScale(0.9 + Math.random() * 0.4);
      this._flocks.push(b);
      this._flyFlock(b);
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

  _wanderWater(img, minD, maxD) {
    if (!img || !img.active) return;
    for (let i = 0; i < 30; i++) {
      const tx = clamp(img.x + (Math.random() - 0.5) * 2 * maxD, 60, this.W - 60);
      const ty = clamp(img.y + (Math.random() - 0.5) * 2 * maxD, 60, this.H - 60);
      if (this._tileAt(tx, ty) !== 2) continue;
      const dist = Math.max(minD, Phaser.Math.Distance.Between(img.x, img.y, tx, ty));
      img.setFlipX(tx < img.x);
      this.tweens.add({
        targets: img,
        x: tx,
        y: ty,
        duration: 1200 + dist * 7,
        ease: "Sine.easeInOut",
        onComplete: () => this._wanderWater(img, minD, maxD),
      });
      return;
    }
    this._wander(img, minD, maxD);
  }

  _hop(r) {
    if (!r || !r.active) return;
    const tx = clamp(r.x + (Math.random() - 0.5) * 160, 60, this.W - 60);
    const ty = clamp(r.y + (Math.random() - 0.5) * 160, 60, this.H - 60);
    r.setFlipX(tx < r.x);
    this.tweens.add({
      targets: r,
      x: tx,
      y: ty - 6,
      duration: 500,
      ease: "Quad.easeOut",
      onComplete: () => {
        this.tweens.add({
          targets: r,
          y: ty,
          duration: 300,
          ease: "Bounce.easeIn",
          onComplete: () => this.time.delayedCall(900 + Math.random() * 1500, () => this._hop(r)),
        });
      },
    });
  }

  _dart(b) {
    if (!b || !b.active) return;
    const p = this._waterSpot();
    const tx = p ? p.x : clamp(b.x + (Math.random() - 0.5) * 200, 60, this.W - 60);
    const ty = p ? p.y : clamp(b.y + (Math.random() - 0.5) * 200, 60, this.H - 60);
    b.setFlipX(tx < b.x);
    this.tweens.add({
      targets: b,
      x: tx,
      y: ty,
      duration: 500 + Math.random() * 400,
      ease: "Sine.easeInOut",
      onComplete: () => this._dart(b),
    });
  }

  _flyFlock(b) {
    this.tweens.add({
      targets: b,
      x: this.W + 60,
      duration: 26000 + Math.random() * 14000,
      ease: "Linear",
      onComplete: () => {
        b.x = -60;
        b.y = 60 + Math.random() * 160;
        this._flyFlock(b);
      },
    });
  }

  // ==================================================================
  // OBSERVATION TOWERS (Wildlife Camera)
  // ==================================================================
  _spawnTowers() {
    const SPECIES = [
      {
        title: "A Flock of Migrating Ducks",
        lines: [
          "From the tower you watch a V of ducks touch down — refuelling after a thousand-kilometre flight.",
          "Wetlands are the rest stops that keep migratory journeys possible.",
        ],
        encyc: "migratorybirds",
      },
      {
        title: "Herons & Dragonflies",
        lines: [
          "A heron stands motionless in the shallows while dragonflies zip between the reeds.",
          "Every ripple in this marsh hides frogs, fish and insects that the birds rely on.",
        ],
        encyc: "wetlandwildlife",
      },
    ];
    const pts = this._samplePositions(2, 700, { allowWater: true });
    pts.forEach((p, i) => {
      const def = SPECIES[i % SPECIES.length];
      const img = this.add.image(p.x, p.y, "tower").setDepth(6);
      const bonus = { given: false };
      this.interaction.add({
        x: p.x,
        y: p.y,
        radius: 90,
        label: "Climb & photograph wildlife",
        sprite: img,
        depth: 6,
        onInteract: () => {
          if (!this.inventory.has("wildlife_observation_camera")) {
            this._needTool("wildlife_observation_camera", "photograph wildlife");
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
            this.notifications.notify("+Encyclopedia entry unlocked", { color: "#c2e39a", icon: "wildlife_observation_camera" });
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
    const spots = this._samplePositions(6, 420, { allowWater: true });
    const defs = [
      { key: "feather", name: "Feather of a Migratory Bird", points: 25, encyc: "migratorybirds" },
      { key: "plant_sample", name: "Aquatic Plant Sample", points: 25, encyc: "wetlandplants" },
      { key: "journal", name: "Water Quality Journal", points: 30, encyc: "waterfiltration" },
      { key: "photo", name: "Heron Rookery Photo", points: 30, encyc: "wetlandwildlife" },
      { key: "feather", name: "Marsh Wren Feather", points: 25, encyc: "wetlandwildlife" },
      { key: "plant_sample", name: "Reed Bed Specimen", points: 25, encyc: "wetlandplants" },
    ];
    spots.forEach((p, i) => {
      const d = defs[i % defs.length];
      this._makePickup(p.x, p.y, d.key, { kind: "treasure", points: d.points, name: d.name, encyc: d.encyc });
    });

    // The real prize: the Wetland Eco Badge, hidden deep in the marsh.
    const badge = this._samplePositions(1, 800, { allowWater: true });
    if (badge.length) {
      this._makePickup(badge[0].x, badge[0].y, "badge", { kind: "badge", points: 50, badgeId: "badge_wetland", badgeName: "Wetland Eco Badge" });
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
      this.time.addEvent({ delay: 18000, loop: true, callback: () => this._toxicSeep() }),
      this.time.addEvent({ delay: 29000, loop: true, callback: () => this._injuredDuck() }),
      this.time.addEvent({ delay: 24000, loop: true, callback: () => this._migratingFlocks() }),
      this.time.addEvent({ delay: 33000, loop: true, callback: () => this._litterWash() })
    );
  }

  /** Toxic waste seeps into a pool — a bonus "clean" task. */
  _toxicSeep() {
    if (this.levelDone || this.isPaused || !this.player || this._seepEvent) return;
    const clean = this.mission.objectives.find((o) => o.key === "clean");
    if (clean && clean.done) return;
    const p = this._nearWater(280);
    if (!p) return;
    const img = this.add.image(p.x, p.y, "polluted").setDepth(6);
    this.tweens.add({ targets: img, scaleX: 1.1, duration: 800, yoyo: true, repeat: -1 });
    const id = "toxic_seep_" + Date.now();
    this.interaction.add({
      id,
      x: p.x,
      y: p.y,
      radius: 82,
      label: "Purify the polluted pool",
      sprite: img,
      depth: 6,
      onInteract: () => {
        if (!this.inventory.has("water_purification_kit")) {
          this._needTool("water_purification_kit", "purify the polluted pool");
          return false;
        }
        img.destroy();
        this.interaction.remove(id);
        this._spawnBurst(p.x, p.y, "bubble_particle", 14);
        this._spawnBurst(p.x, p.y, "sparkle", 8);
        const res = this.score.awardGoodAction(ACTION_POINTS.clean, "clean");
        this.score.changeHealth(5);
        this.mission.updateProgress("clean");
        this.hud.floatScore(p.x, p.y, `+${res.awarded}`, "#9fd4f0");
        this.hud.setCombo(res.active, res.combo);
        this.ui.toast("💧 Polluted pool purified! +5 Eco Health", "#9fd4f0");
        AudioManager.sfx("clean");
        this._clearEvent("_seepEvent", "_seepTimer");
        return true;
      },
    });
    this._seepEvent = { id };
    this._seepTimer = this.time.delayedCall(25000, () => this._clearEvent("_seepEvent", "_seepTimer"));
  }

  /** A live rescue: an injured duck that needs the Rescue Kit. */
  _injuredDuck() {
    if (this.levelDone || this.isPaused || !this.player || this._duckEvent) return;
    const rescue = this.mission.objectives.find((o) => o.key === "rescue");
    if (rescue && rescue.done) return;
    const p = this._nearPlayer(320);
    if (!p) return;
    const img = this.add.image(p.x, p.y, "duck_0").setDepth(6).setScale(0.95);
    const id = "injured_duck_" + Date.now();
    this.interaction.add({
      id,
      x: p.x,
      y: p.y,
      radius: 82,
      label: "Help the injured duck",
      sprite: img,
      depth: 6,
      onInteract: () => {
        if (!this.inventory.has("rescue_kit")) {
          this._needTool("rescue_kit", "help the injured duck");
          return false;
        }
        this.inventory.remove("rescue_kit", 1);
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
        this._spawnBurst(p.x, p.y, "bubble_particle", 8);
        const res = this.score.awardGoodAction(60, "rescue");
        this.score.bumpStat("animalsRescued");
        this.score.changeHealth(10);
        this.mission.updateProgress("rescue");
        this.hud.floatScore(p.x, p.y, `+${res.awarded}`, "#ffd2f0");
        this.hud.setCombo(res.active, res.combo);
        this.ui.toast("🦆 Injured duck saved! +10 Eco Health", "#ffd2f0");
        this.notifications.notify("+Injured Duck Rescued", { color: "#ffd2f0", icon: "rescue_kit" });
        AudioManager.sfx("duck");
        this.interaction.remove(id);
        this._clearEvent("_duckEvent", "_duckTimer");
        return true;
      },
    });
    this._duckEvent = { id };
    this._duckTimer = this.time.delayedCall(30000, () => this._clearEvent("_duckEvent", "_duckTimer"));
  }

  /** A passing flock of migratory birds — photograph it for a bonus. */
  _migratingFlocks() {
    if (this.levelDone || this.isPaused || !this.player || this._flockEvent) return;
    const p = this._nearPlayer(300);
    if (!p) return;
    const img = this.add.image(p.x, p.y, "migratory_bird_0").setDepth(6).setScale(0.95);
    const id = "migrating_flock_" + Date.now();
    this.interaction.add({
      id,
      x: p.x,
      y: p.y,
      radius: 86,
      label: "Photograph the passing flock",
      sprite: img,
      depth: 6,
      onInteract: () => {
        if (!this.inventory.has("wildlife_observation_camera")) {
          this._needTool("wildlife_observation_camera", "photograph the passing flock");
          return false;
        }
        this._spawnBurst(p.x, p.y, "sparkle", 10);
        const res = this.score.awardGoodAction(ACTION_POINTS.observe, "observe");
        this.score.unlockEncyclopedia("migratorybirds");
        this.score.changeHealth(5);
        this.hud.floatScore(p.x, p.y, `+${res.awarded}`, "#c2e39a");
        this.hud.setCombo(res.active, res.combo);
        this.ui.toast("📷 Migrating flock photographed! +5 Eco Health", "#c2e39a");
        this.dialogue.showInfo({
          title: "A Flock on the Move",
          lines: [
            "You snap a flock of ducks high above the marsh, wings beating in formation.",
            "These birds fly thousands of kilometres every year — and your wetland is their halfway hotel.",
          ],
        });
        AudioManager.sfx("read");
        this.interaction.remove(id);
        this._clearEvent("_flockEvent", "_flockTimer");
        return true;
      },
    });
    this._flockEvent = { id };
    this._flockTimer = this.time.delayedCall(22000, () => this._clearEvent("_flockEvent", "_flockTimer"));
  }

  /** A tangle of plastic washes into the marsh — clear it with the trash bag. */
  _litterWash() {
    if (this.levelDone || this.isPaused || !this.player || this._washEvent) return;
    const p = this._nearWater(300);
    if (!p) return;
    const img = this.add.image(p.x, p.y, "plasticheap").setDepth(6);
    this.tweens.add({ targets: img, angle: 3, duration: 700, yoyo: true, repeat: -1 });
    const id = "litter_wash_" + Date.now();
    this.interaction.add({
      id,
      x: p.x,
      y: p.y,
      radius: 86,
      label: "Clear the washed-up plastic",
      sprite: img,
      depth: 6,
      onInteract: () => {
        if (!this.inventory.has("trash_bag")) {
          this._needTool("trash_bag", "clear the washed-up plastic");
          return false;
        }
        img.destroy();
        this.interaction.remove(id);
        this._spawnBurst(p.x, p.y, "dust_particle", 10);
        this._spawnBurst(p.x, p.y, "sparkle", 6);
        const res = this.score.awardGoodAction(ACTION_POINTS.collect, "collect");
        this.score.changeHealth(5);
        this.mission.updateProgress("trash");
        this.hud.floatScore(p.x, p.y, `+${res.awarded}`, "#f2d53f");
        this.hud.setCombo(res.active, res.combo);
        this.ui.toast("🧹 Plastic cleared from the marsh! +5 Eco Health", "#f2d53f");
        this.notifications.notify("+Washed-up plastic cleared", { color: "#f2d53f", icon: "trash_bag" });
        AudioManager.sfx("collect");
        this._clearEvent("_washEvent", "_washTimer");
        return true;
      },
    });
    this._washEvent = { id };
    this.ui.toast("⚠ Plastic waste washed into the marsh — clear it quickly!", "#ff9a9a");
    this._washTimer = this.time.delayedCall(20000, () => this._clearEvent("_washEvent", "_washTimer"));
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
  _showResearcherIntro() {
    if (this.levelDone || !this.dialogue) return;
    this.interaction.setLocked(true);
    this.dialogue.openDialogue({
      name: "Wildlife Researcher",
      textureKey: "npc_researcher",
      finalButtonLabel: "Continue ▶",
      lines: [
        "Welcome to the Sacred Wetlands, Eco Ranger! I'm the Wildlife Researcher — I track the birds, frogs and dragonflies that live here.",
        "Great work restoring the grasslands! Our wetlands are now in danger — toxic waste and litter are poisoning the water, and animals are getting trapped.",
        "Clean the murky pools with your Water Purification Kit, plant aquatic plants with your Aquatic Plant Kit and free the trapped animals with your Rescue Kit.",
        "Climb the towers to photograph rare birds with your observation camera — and watch for toxic seepage and drifting litter. The marsh is counting on you!",
      ],
      onClose: () => this.interaction.setLocked(false),
    });
  }

  _ambientSound() {
    if (this.levelDone || this.isPaused || !this.player) return;
    const sounds = ["frog", "duck", "bird", "animal"];
    const pick = sounds[Math.floor(Math.random() * sounds.length)];
    if (Math.random() < 0.7) AudioManager.sfx(pick);
  }

  // ==================================================================
  // POSITION HELPERS
  // ==================================================================
  _landSpot() {
    for (let i = 0; i < 60; i++) {
      const x = randInt(2, Math.floor(this.W / WETLAND_TILE) - 3) * WETLAND_TILE + WETLAND_TILE / 2;
      const y = randInt(2, Math.floor(this.H / WETLAND_TILE) - 3) * WETLAND_TILE + WETLAND_TILE / 2;
      const t = this._tileAt(x, y);
      if (t === 0 || t === 3 || t === 4) return { x, y };
    }
    return this._ensureLand(this.spawn.x + 160, this.spawn.y);
  }

  _waterSpot() {
    for (let i = 0; i < 60; i++) {
      const x = randInt(2, Math.floor(this.W / WETLAND_TILE) - 3) * WETLAND_TILE + WETLAND_TILE / 2;
      const y = randInt(2, Math.floor(this.H / WETLAND_TILE) - 3) * WETLAND_TILE + WETLAND_TILE / 2;
      if (this._tileAt(x, y) === 2) return { x, y };
    }
    return null;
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

  _nearWater(maxD) {
    for (let i = 0; i < 50; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = 140 + Math.random() * maxD;
      const x = clamp(this.player.x + Math.cos(a) * d, 60, this.W - 60);
      const y = clamp(this.player.y + Math.sin(a) * d, 60, this.H - 60);
      if (this._tileAt(x, y) === 2) return { x, y };
    }
    return null;
  }
}
