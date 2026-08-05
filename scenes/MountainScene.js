/* =====================================================================
   MountainScene - Level 5
   Objectives: stop illegal mining (survey drone from the overlooks),
   stabilize eroding slopes, plant native watershed trees and protect
   endangered wildlife. Learn about mountain ecosystems, watersheds,
   soil erosion, wildlife conservation and sustainable land management.

   Everything shared (map, player, HUD, missions, hazards, pickups) lives
   in BaseLevel; this file adds only mountain-flavoured content: the
   Old Oak story intro, drifting snow-glints, the mountain river with a
   waterfall and rope bridge, pine groves and rock outcrops, lynx /
   golden eagles / mountain goats / owls, drone overlooks (required to
   shut down the mines), caves, hidden collectibles, four extra
   characters and four random live events.
   ===================================================================== */

import BaseLevel from "./BaseLevel.js";
import AudioManager from "../scripts/AudioManager.js";
import GameState from "../scripts/GameState.js";
import { ACTION_POINTS } from "../scripts/ScoreManager.js";
import { splitIntoLines } from "../scripts/InteractiveContent.js";
import { LEVEL_BY_SCENE, clamp, randInt } from "../scripts/Utilities.js";

const MOUNTAIN_TILE = 32;

// The player must be standing within this distance of an overlook for the
// survey drone to reach a mining site (satisfies "use the drone from the
// overlooks" without blocking play).
const OVERLOOK_RADIUS = 320;

// Show the Old Oak intro at most once per game session.
let _mountainIntroShown = false;

export default class MountainScene extends BaseLevel {
  constructor() {
    super(LEVEL_BY_SCENE["MountainScene"]);
  }

  create() {
    super.create();

    this._minesStopped = 0;
    this._slopesStabilized = 0;

    // Drone overlooks gate the mining sites; they also teach + reward.
    this._spawnOverlooks();

    // The mountain river: waterfall, rope bridge and an info lookout.
    this._spawnMountainRiver();

    // Pines, rocks and sparkling mineral glints.
    this._spawnPineGroves();

    // Lynx, golden eagles, mountain goats and owls.
    this._spawnWildlife();

    // Caves on the slopes (one has a story to tell).
    this._spawnCaves();

    // Move the mines close to the overlooks so the drone mechanic works.
    this._retargetMines();

    // Hidden treasures, litter and the Peak Eco Badge.
    this._spawnCollectibles();

    // The four helpers of the mountains.
    this._spawnExtraNpcs();

    // Random live events: rock slide, poacher trap, meltwater rush, litter gust.
    this._eventTimers = [];
    this._scheduleEvents();

    // Ambient soundscape: bird calls, animal cries and high-peak wind.
    this._soundTimer = this.time.addEvent({ delay: 8000, loop: true, callback: () => this._ambientSound() });

    // Hooks so the base action handlers can count mountain achievements.
    this.onMineStopped = () => this._mineStopped();
    this.onSlopeRestored = () => {
      this._slopesStabilized++;
    };

    // One-time story intro from Old Oak (the Wise).
    if (!GameState.completedLevels.includes("mountain") && !_mountainIntroShown) {
      _mountainIntroShown = true;
      this.time.delayedCall(1400, () => this._showOakIntro());
    }

    this.events.once("shutdown", () => {
      this._eventTimers.forEach((t) => {
        if (t && t.remove) t.remove();
      });
      if (this._soundTimer) this._soundTimer.remove();
      if (this._rockTimer) this._rockTimer.remove();
      if (this._trapTimer) this._trapTimer.remove();
      if (this._rushTimer) this._rushTimer.remove();
      if (this._litterTimer) this._litterTimer.remove();
    });
  }

  update(time, delta) {
    super.update(time, delta);
    if (!this.player || !this.player.active || this.isPaused || this.levelDone) return;
    if (this.dialogue && this.dialogue.isOpen) return;
  }

  // ==================================================================
  // DRONE OVERLOOKS
  // ==================================================================
  _spawnOverlooks() {
    this._overlooks = [];
    const pts = this._samplePositions(4, 900);
    pts.forEach((p, i) => {
      const img = this.add.image(p.x, p.y, "overlook").setDepth(6);
      this._overlooks.push({ x: p.x, y: p.y });
      const bonus = { given: false };
      this.interaction.add({
        x: p.x,
        y: p.y,
        radius: 96,
        label: "Scan the valley with your drone",
        sprite: img,
        depth: 6,
        onInteract: () => {
          this.dialogue.showInfo({
            title: "The Valley Below",
            lines: [
              "From the overlook you launch your survey drone and watch the peaks below.",
              "The drone scans the mining sites from a safe distance — you can shut a mine down whenever you stand here.",
              "Each stabilized slope and planted pine feeds the watershed that supplies the towns downstream.",
            ],
          });
          AudioManager.sfx("radio");
          if (!bonus.given) {
            bonus.given = true;
            const res = this.score.awardGoodAction(ACTION_POINTS.observe, "observe");
            this.score.unlockEncyclopedia("watersheds");
            this.hud.floatScore(p.x, p.y, `+${res.awarded}`, "#c2e39a");
            this.hud.setCombo(res.active, res.combo);
            this.notifications.notify("+Encyclopedia: Watersheds", { color: "#c2e39a", icon: "environmental_survey_drone" });
          }
          return true;
        },
      });
    });
  }

  _nearestOverlook(x, y) {
    if (!this._overlooks || !this._overlooks.length) return Infinity;
    return Math.min(...this._overlooks.map((o) => Phaser.Math.Distance.Between(x, y, o.x, o.y)));
  }

  _canUseDroneAt(x, y) {
    // The drone can only be launched while standing on an overlook, and the
    // mine must be within the drone's reach of that same overlook.
    const p = this.player;
    if (!p) return false;
    return this._nearestOverlook(x, y) < OVERLOOK_RADIUS && this._nearestOverlook(p.x, p.y) < OVERLOOK_RADIUS;
  }

  /** Find the InteractiveObject wrapper registered for a mission target. */
  _interactionFor(it) {
    return (this.interaction.objects || []).find((o) => o.sprite === it.sprite) || null;
  }

  /** Pull every mining drill close to an overlook and gate it on the drone. */
  _retargetMines() {
    const mines = this.interactables.filter((it) => it.action === "stop" && !it.used);
    mines.forEach((it, i) => {
      const ov = this._overlooks[i % this._overlooks.length];
      if (!ov) return;
      const spot = this._spotNear(ov.x, ov.y, 70, 200);
      it.x = spot.x;
      it.y = spot.y;
      it.sprite.setPosition(spot.x, spot.y);
      it.canInteract = () => this._canUseDroneAt(it.x, it.y);
      it.info.label = "Launch drone & shut down the mine";
      const io = this._interactionFor(it);
      if (io) {
        io.x = spot.x;
        io.y = spot.y;
        io.label = it.info.label;
      }
    });
  }

  /** The drone flies out, scans and the mining site goes dark. */
  _mineStopped() {
    this._minesStopped++;
    const p = this.player;
    if (p) {
      const drone = this.add.image(p.x, p.y - 30, "environmental_survey_drone").setDepth(15).setScale(1.3);
      this.tweens.add({
        targets: drone,
        x: p.x + 60,
        y: p.y - 110,
        angle: 360,
        duration: 900,
        ease: "Quad.easeOut",
        onComplete: () => {
          this.tweens.add({ targets: drone, alpha: 0, y: p.y - 180, duration: 500, onComplete: () => drone.destroy() });
        },
      });
    }
    AudioManager.sfx("radio");
    this.ui.toast("🚁 Survey drone shut down the mining site!", "#ffd2d2");
  }

  // ==================================================================
  // ENVIRONMENT
  // ==================================================================
  _spawnMountainRiver() {
    const cx = this.W * 0.5;
    const cy = this.H * 0.22;
    const edge = this._ensureLand(cx, cy + 260);
    const fall = this.add.image(edge.x, edge.y, "waterfall").setDepth(2).setOrigin(0.5, 1);
    fall.setScale(1.3);

    const bridge = this.add.image(cx + 260, cy + 40, "bridge").setDepth(2);
    bridge.setFlipX(true);

    // Info lookout next to the waterfall.
    const bonus = { given: false };
    this.interaction.add({
      x: edge.x,
      y: edge.y,
      radius: 110,
      label: "View the mountain river",
      sprite: this.add.image(edge.x, edge.y - 40, "droplet").setDepth(5).setAlpha(0.9),
      depth: 5,
      onInteract: () => {
        this.dialogue.showInfo({
          title: "The Mountain River",
          lines: [
            "Snowmelt gathers on the peaks and tumbles over this waterfall into the valley below.",
            "The river is born here — a whole watershed starts from a single clean highland spring.",
            "Every slope we restore keeps this water clean for the towns that drink downstream.",
          ],
        });
        AudioManager.sfx("waterfall");
        if (!bonus.given) {
          bonus.given = true;
          const res = this.score.awardGoodAction(ACTION_POINTS.observe, "observe");
          this.score.unlockEncyclopedia("watersheds");
          this.hud.floatScore(edge.x, edge.y, `+${res.awarded}`, "#9fd4f0");
          this.hud.setCombo(res.active, res.combo);
          this.notifications.notify("+Encyclopedia: Watersheds", { color: "#9fd4f0", icon: "droplet" });
        }
        return true;
      },
    });
  }

  _spawnPineGroves() {
    // Scattered pines, rocks and mineral glints on walkable slopes.
    const pines = this._samplePositions(26, 140);
    pines.forEach((p) => {
      const g = this.add.image(p.x, p.y, "pine").setDepth(2);
      g.setScale(0.8 + Math.random() * 0.5);
    });
    const rocks = this._samplePositions(16, 240);
    rocks.forEach((p) => {
      const g = this.add.image(p.x, p.y, "rock").setDepth(2);
      g.setScale(0.9 + Math.random() * 0.7);
    });
    const minerals = this._samplePositions(8, 420);
    minerals.forEach((p) => {
      const g = this.add.image(p.x, p.y, "mineral").setDepth(2);
      g.setScale(0.8 + Math.random() * 0.4);
      this.tweens.add({ targets: g, alpha: 0.75, duration: 900 + Math.random() * 800, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    });
  }

  _spawnCaves() {
    const pts = this._samplePositions(2, 1100);
    pts.forEach((p, i) => {
      const img = this.add.image(p.x, p.y, "cave").setDepth(2);
      img.setOrigin(0.5, 1);
      if (i === 0) {
        const bonus = { given: false };
        this.interaction.add({
          x: p.x,
          y: p.y,
          radius: 100,
          label: "Explore the cave",
          sprite: img,
          depth: 2,
          onInteract: () => {
            this.dialogue.showInfo({
              title: "A High Cave",
              lines: [
                "Inside, cool air rises from deep springs that feed the mountain's streams.",
                "Bats and owls roost here, and their droppings fertilise the thin mountain soil.",
                "Protecting caves protects the hidden half of mountain biodiversity.",
              ],
            });
            AudioManager.sfx("read");
            if (!bonus.given) {
              bonus.given = true;
              const res = this.score.awardGoodAction(ACTION_POINTS.observe, "observe");
              this.hud.floatScore(p.x, p.y, `+${res.awarded}`, "#c2a35a");
              this.hud.setCombo(res.active, res.combo);
            }
            return true;
          },
        });
      }
    });
  }

  // ==================================================================
  // WILDLIFE
  // ==================================================================
  _spawnWildlife() {
    // Lynx prowl the lower slopes.
    this._lynxes = [];
    for (let i = 0; i < 3; i++) {
      const p = this._landSpot();
      if (!p) continue;
      const a = this.add.image(p.x, p.y, "lynx_0").setDepth(2);
      this._lynxes.push(a);
      this._wander(a, 60, 170);
    }

    // Mountain goats clamber the rocky outcrops.
    this._goats = [];
    for (let i = 0; i < 3; i++) {
      const p = this._landSpot();
      if (!p) continue;
      const a = this.add.image(p.x, p.y, "mountain_goat_0").setDepth(2);
      this._goats.push(a);
      this._wander(a, 70, 200);
    }

    // Owls watch from the pines.
    this._owls = [];
    for (let i = 0; i < 3; i++) {
      const p = this._landSpot();
      if (!p) continue;
      const a = this.add.image(p.x, p.y, "owl_0").setDepth(2);
      this._owls.push(a);
      this._wander(a, 40, 120);
    }

    // Golden eagles ride the thermals overhead (wing-flap flicker).
    this._eagles = [];
    for (let i = 0; i < 3; i++) {
      const b = this.add.image(-60, 60 + Math.random() * 180, "eagle_0").setDepth(8);
      b.setScale(0.9 + Math.random() * 0.5);
      this._eagles.push(b);
      this._flyEagle(b, i);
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

  _flyEagle(b, i) {
    if (!b || !b.active) return;
    this.tweens.add({
      targets: b,
      x: this.W + 60,
      duration: 24000 + Math.random() * 12000 + i * 4000,
      ease: "Linear",
      onComplete: () => {
        b.x = -60;
        b.y = 60 + Math.random() * 180;
        this._flyEagle(b, i);
      },
    });
    // Wing flap: alternate the two eagle frames.
    this.time.addEvent({
      delay: 320,
      loop: true,
      repeat: 60,
      callback: () => {
        if (!b || !b.active) return;
        b.setTexture(b.texture.key === "eagle_0" ? "eagle_1" : "eagle_0");
      },
    });
  }

  // ==================================================================
  // COLLECTIBLES
  // ==================================================================
  _spawnCollectibles() {
    const spots = this._samplePositions(6, 420);
    const defs = [
      { key: "mineral", name: "Sparkling Quartz Crystal", points: 25, encyc: "watersheds" },
      { key: "eco_coin", name: "Hidden Eco Coin", points: 25, encyc: "watersheds" },
      { key: "feather", name: "Golden Eagle Feather", points: 25, encyc: "watersheds" },
      { key: "mineral", name: "Mica Glint from the Ridge", points: 25, encyc: "watersheds" },
      { key: "eco_coin", name: "Alpine Springs Coin", points: 25, encyc: "watersheds" },
      { key: "feather", name: "Owl Down from the Pines", points: 25, encyc: "watersheds" },
    ];
    spots.forEach((p, i) => {
      const d = defs[i % defs.length];
      this._makePickup(p.x, p.y, d.key, { kind: "treasure", points: d.points, name: d.name, encyc: d.encyc });
    });

    // Litter blown onto the slopes (collect with the trash bag).
    const litter = this._samplePositions(10, 200);
    const litterKeys = ["plastic", "metal", "glass"];
    litter.forEach((p) => {
      const key = litterKeys[Math.floor(Math.random() * litterKeys.length)];
      this._makePickup(p.x, p.y, key, { kind: "trash", points: ACTION_POINTS.collect });
    });

    // The real prize: the Peak Eco Badge, high on a hidden ridge.
    const badge = this._samplePositions(1, 900);
    if (badge.length) {
      this._makePickup(badge[0].x, badge[0].y, "badge", { kind: "badge", points: 50, badgeId: "badge_peak", badgeName: "Peak Eco Badge" });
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
      this.time.addEvent({ delay: 17000, loop: true, callback: () => this._rockSlide() }),
      this.time.addEvent({ delay: 30000, loop: true, callback: () => this._poacherTrap() }),
      this.time.addEvent({ delay: 25000, loop: true, callback: () => this._meltwaterRush() }),
      this.time.addEvent({ delay: 20000, loop: true, callback: () => this._litterGust() })
    );
  }

  /** A rock slide blocks the trail — clear the rubble with the trash bag. */
  _rockSlide() {
    if (this.levelDone || this.isPaused || !this.player || this._rockEvent) return;
    const p = this._nearPlayer(320);
    if (!p) return;
    const img = this.add.image(p.x, p.y, "rock").setDepth(6).setScale(1.4);
    this.tweens.add({ targets: img, angle: 4, duration: 700, yoyo: true, repeat: -1 });
    const id = "rock_slide_" + Date.now();
    this.interaction.add({
      id,
      x: p.x,
      y: p.y,
      radius: 86,
      label: "Clear the rock slide",
      sprite: img,
      depth: 6,
      onInteract: () => {
        if (!this.inventory.has("trash_bag")) {
          this._needTool("trash_bag", "clear the rock slide");
          return false;
        }
        img.destroy();
        this.interaction.remove(id);
        this._spawnBurst(p.x, p.y, "dust_particle", 12);
        this._spawnBurst(p.x, p.y, "sparkle", 6);
        const res = this.score.awardGoodAction(ACTION_POINTS.collect, "collect");
        this.score.changeHealth(5);
        this.hud.floatScore(p.x, p.y, `+${res.awarded}`, "#c2a35a");
        this.hud.setCombo(res.active, res.combo);
        this.ui.toast("🪨 Rock slide cleared! Trail open again.", "#c2a35a");
        this.notifications.notify("+Rock slide cleared · +5 Eco Health", { color: "#c2a35a", icon: "trash_bag" });
        AudioManager.sfx("rockfall");
        this._clearEvent("_rockEvent", "_rockTimer");
        return true;
      },
    });
    this._rockEvent = { id };
    this.ui.toast("⚠ A rock slide has blocked the trail!", "#ff9a9a");
    this._rockTimer = this.time.delayedCall(22000, () => this._clearEvent("_rockEvent", "_rockTimer"));
  }

  /** A poacher trap snaps shut on a lynx — a live bonus rescue. */
  _poacherTrap() {
    if (this.levelDone || this.isPaused || !this.player || this._trapEvent) return;
    const rescue = this.mission.objectives.find((o) => o.key === "rescue");
    if (rescue && rescue.done) return;
    const p = this._nearPlayer(320);
    if (!p) return;
    const img = this.add.image(p.x, p.y, "cage_lynx").setDepth(6);
    const id = "poacher_trap_" + Date.now();
    this.interaction.add({
      id,
      x: p.x,
      y: p.y,
      radius: 84,
      label: "Free the trapped lynx",
      sprite: img,
      depth: 6,
      onInteract: () => {
        if (!this.inventory.has("mountain_rescue_kit")) {
          this._needTool("mountain_rescue_kit", "free the trapped lynx");
          return false;
        }
        this.inventory.remove("mountain_rescue_kit", 1);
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
        const res = this.score.awardGoodAction(60, "rescue");
        this.score.bumpStat("animalsRescued");
        this.score.changeHealth(10);
        this.mission.updateProgress("rescue");
        this.hud.floatScore(p.x, p.y, `+${res.awarded}`, "#ffd2f0");
        this.hud.setCombo(res.active, res.combo);
        this.ui.toast("🐾 Lynx freed from the poacher trap! +10 Eco Health", "#ffd2f0");
        this.notifications.notify("+Poacher trap disabled · +10 Eco Health", { color: "#ffd2f0", icon: "mountain_rescue_kit" });
        AudioManager.sfx("rescue");
        this.interaction.remove(id);
        this._clearEvent("_trapEvent", "_trapTimer");
        return true;
      },
    });
    this._trapEvent = { id };
    this.ui.toast("⚠ A poacher trap snapped shut nearby!", "#ff9a9a");
    this._trapTimer = this.time.delayedCall(30000, () => this._clearEvent("_trapEvent", "_trapTimer"));
  }

  /** Meltwater sweeps soil off a slope — stabilize it before it washes away. */
  _meltwaterRush() {
    if (this.levelDone || this.isPaused || !this.player || this._rushEvent) return;
    const erosion = this.mission.objectives.find((o) => o.key === "erosion");
    if (erosion && erosion.done) return;
    const p = this._nearPlayer(320);
    if (!p) return;
    const img = this.add.image(p.x, p.y, "eroded").setDepth(6);
    this.tweens.add({ targets: img, angle: 3, duration: 700, yoyo: true, repeat: -1 });
    const id = "meltwater_rush_" + Date.now();
    this.interaction.add({
      id,
      x: p.x,
      y: p.y,
      radius: 86,
      label: "Stabilize the rushing slope",
      sprite: img,
      depth: 6,
      onInteract: () => {
        if (!this.inventory.has("erosion_control_kit")) {
          this._needTool("erosion_control_kit", "stabilize the rushing slope");
          return false;
        }
        this.inventory.remove("erosion_control_kit", 1);
        img.destroy();
        this.interaction.remove(id);
        this._spawnBurst(p.x, p.y, "dust_particle", 10);
        this._spawnBurst(p.x, p.y, "leaf_particle", 6);
        const res = this.score.awardGoodAction(ACTION_POINTS.erosion, "erosion");
        this.score.changeHealth(5);
        this.mission.updateProgress("erosion");
        this._slopesStabilized++;
        this.hud.floatScore(p.x, p.y, `+${res.awarded}`, "#c2a35a");
        this.hud.setCombo(res.active, res.combo);
        this.ui.toast("⛰ Meltwater slope stabilized! +5 Eco Health", "#c2a35a");
        this.notifications.notify("+Slope stabilized · +5 Eco Health", { color: "#c2a35a", icon: "erosion_control_kit" });
        AudioManager.sfx("waterfall");
        this._clearEvent("_rushEvent", "_rushTimer");
        return true;
      },
    });
    this._rushEvent = { id };
    this.ui.toast("⚠ Meltwater is washing away a slope nearby!", "#ff9a9a");
    this._rushTimer = this.time.delayedCall(24000, () => this._clearEvent("_rushEvent", "_rushTimer"));
  }

  /** A gust of wind blows litter onto the trail — collect it quickly. */
  _litterGust() {
    if (this.levelDone || this.isPaused || !this.player || this._litterEvent) return;
    const p = this._nearPlayer(320);
    if (!p) return;
    const img = this.add.image(p.x, p.y, "plasticheap").setDepth(6);
    this.tweens.add({ targets: img, angle: 3, duration: 700, yoyo: true, repeat: -1 });
    const id = "litter_gust_" + Date.now();
    this.interaction.add({
      id,
      x: p.x,
      y: p.y,
      radius: 86,
      label: "Collect the wind-blown litter",
      sprite: img,
      depth: 6,
      onInteract: () => {
        if (!this.inventory.has("trash_bag")) {
          this._needTool("trash_bag", "collect the wind-blown litter");
          return false;
        }
        img.destroy();
        this.interaction.remove(id);
        this._spawnBurst(p.x, p.y, "dust_particle", 10);
        this._spawnBurst(p.x, p.y, "sparkle", 6);
        const res = this.score.awardGoodAction(ACTION_POINTS.collect, "collect");
        this.score.changeHealth(5);
        this.hud.floatScore(p.x, p.y, `+${res.awarded}`, "#f2d53f");
        this.hud.setCombo(res.active, res.combo);
        this.ui.toast("🧹 Wind-blown litter collected! +5 Eco Health", "#f2d53f");
        this.notifications.notify("+Litter collected · +5 Eco Health", { color: "#f2d53f", icon: "trash_bag" });
        AudioManager.sfx("collect");
        this._clearEvent("_litterEvent", "_litterTimer");
        return true;
      },
    });
    this._litterEvent = { id };
    this.ui.toast("⚠ Litter blew onto the trail — grab it quickly!", "#ff9a9a");
    this._litterTimer = this.time.delayedCall(20000, () => this._clearEvent("_litterEvent", "_litterTimer"));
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
  _showOakIntro() {
    if (this.levelDone || !this.dialogue) return;
    this.interaction.setLocked(true);
    this.dialogue.openDialogue({
      name: "Old Oak (the Wise)",
      textureKey: "npc_oak",
      finalButtonLabel: "Continue ▶",
      lines: [
        "Hail, Eco Ranger! I am Old Oak — the mountains have watched me grow for a hundred summers.",
        "Illegal miners are scarring our slopes, meltwater is washing the soil away and poachers are trapping the rare lynx, eagles, goats and owls.",
        "Stand on the overlooks to launch your survey drone and shut the mines down, then stabilize the eroding slopes with your Erosion Control Kit.",
        "Plant native pines to hold the watershed, free the trapped wildlife with your Mountain Rescue Kit — and remember, every slope we heal feeds the rivers below. The summits are counting on you!",
      ],
      onClose: () => this.interaction.setLocked(false),
    });
  }

  _ambientSound() {
    if (this.levelDone || this.isPaused || !this.player) return;
    const sounds = ["bird", "animal", "wind"];
    const pick = sounds[Math.floor(Math.random() * sounds.length)];
    if (Math.random() < 0.7) AudioManager.sfx(pick);
  }

  // ==================================================================
  // ACHIEVEMENT CONTEXT
  // ==================================================================
  _achievementContext() {
    return { minesStopped: this._minesStopped, slopesStabilized: this._slopesStabilized };
  }

  // ==================================================================
  // POSITION HELPERS
  // ==================================================================
  _landSpot() {
    for (let i = 0; i < 60; i++) {
      const x = randInt(2, Math.floor(this.W / MOUNTAIN_TILE) - 3) * MOUNTAIN_TILE + MOUNTAIN_TILE / 2;
      const y = randInt(2, Math.floor(this.H / MOUNTAIN_TILE) - 3) * MOUNTAIN_TILE + MOUNTAIN_TILE / 2;
      const t = this._tileAt(x, y);
      if (t === 0 || t === 3 || t === 4) return { x, y };
    }
    return this._ensureLand(this.spawn.x + 160, this.spawn.y);
  }

  _spotNear(x, y, minD, maxD) {
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = minD + Math.random() * (maxD - minD);
      const tx = clamp(x + Math.cos(a) * d, 60, this.W - 60);
      const ty = clamp(y + Math.sin(a) * d, 60, this.H - 60);
      if (this._walkable(tx, ty, false)) return { x: tx, y: ty };
    }
    return this._ensureLand(x + 120, y);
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
