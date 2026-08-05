/* =====================================================================
   BaseLevel
   Shared gameplay scene used by all five ecosystems. Subclasses provide
   a LEVELS entry (theme, objectives, enemies, npc...); everything else —
   tilemap generation, player, enemies, collectibles, interactables,
   mission tracking, HUD, hazards, particles, audio and checkpoints — is
   implemented here to avoid duplicated code.
   ===================================================================== */

import GameState from "../scripts/GameState.js";
import SaveManager from "../scripts/SaveManager.js";
import AudioManager from "../scripts/AudioManager.js";
import ScoreManager, { ACTION_POINTS } from "../scripts/ScoreManager.js";
import EcosystemHealthManager from "../scripts/EcosystemHealthManager.js";
import StatisticsManager from "../scripts/StatisticsManager.js";
import HUDManager from "../scripts/HUDManager.js";
import MissionManager from "../scripts/MissionManager.js";
import MissionUI from "../scripts/MissionUI.js";
import Player from "../scripts/Player.js";
import Enemy from "../scripts/Enemy.js";
import InventoryManager from "../scripts/InventoryManager.js";
import InventoryUI from "../scripts/InventoryUI.js";
import InteractionManager from "../scripts/InteractionManager.js";
import DialogueManager from "../scripts/DialogueManager.js";
import NotificationManager from "../scripts/NotificationManager.js";
import { getSignboard, splitIntoLines } from "../scripts/InteractiveContent.js";
import { ITEMS, TOOL_FOR_ACTION } from "../scripts/Item.js";
import UI from "../scripts/UI.js";
import TouchControls from "../scripts/TouchControls.js";
import FullscreenManager from "../scripts/FullscreenManager.js";
import {
  DIFFICULTIES,
  mulberry32,
  clamp,
  choose,
  randInt,
  rand,
} from "../scripts/Utilities.js";

const TILE = 32;

// Plant spot definitions: how a planted object grows.
const PLANT_INFO = {
  tree: { sprout: "sprout", grown: "tree", label: "Plant a tree", inWater: false, points: 20 },
  coral: { sprout: "coral_sprout", grown: "coral", label: "Restore coral", inWater: true, points: 20 },
  grass_seed: { sprout: "grass_sprout", grown: "grass_plant", label: "Sow native seeds", inWater: false, points: 20 },
  native_grass_seed: { sprout: "grass_sprout", grown: "grass_plant", label: "Sow native grasses", inWater: false, points: 20 },
  lily: { sprout: "lily_sprout", grown: "lily", label: "Plant a water lily", inWater: true, points: 20 },
  pine: { sprout: "sprout", grown: "pine", label: "Plant a mountain pine", inWater: false, points: 20 },
};

// Rescue definitions: cage texture -> freed animal texture.
const RESCUE_INFO = {
  cage_fox: { free: "fox", label: "Free the fox" },
  cage_turtle: { free: "turtle", label: "Free the sea turtle" },
  cage_deer: { free: "deer", label: "Free the grazing animal" },
  cage_bird: { free: "bird", label: "Free the bird" },
  cage_lynx: { free: "lynx", label: "Free the lynx" },
  cage_frog: { free: "frog", label: "Free the frog" },
  cage_eagle: { free: "eagle", label: "Free the golden eagle" },
  cage_goat: { free: "mountain_goat", label: "Free the mountain goat" },
  cage_owl: { free: "owl", label: "Free the owl" },
};

// Interactable action configs
const ACTION_INFO = {
  clean: { label: "Clean the water", points: 30 },
  remove: { label: "Pull out the invasive plant", points: 15 },
  stop: { label: "Shut down the mining drill", points: 25 },
  report: { label: "Report the oil spill", points: 50 },
  repair: { label: "Repair the habitat", points: 25 },
  erosion: { label: "Stabilize the eroding slope", points: 25 },
  observe: { label: "Observe wildlife", points: 10 },
};

const NPC_TEXTURE = {
  forest: "npc_rosa",
  ocean: "npc_coral",
  grassland: "npc_sam",
  wetland: "npc_biologist",
  mountain: "npc_oak",
};

// Level key -> signboard topic for the info boards scattered around each level.
const SIGN_TOPIC = {
  forest: "forests",
  ocean: "oceans",
  grassland: "grasslands",
  wetland: "wetlands",
  mountain: "mountains",
};

const SPAWNS = {
  forest: { x: 480, y: 620 },
  ocean: { x: 520, y: 640 },
  grassland: { x: 480, y: 720 },
  wetland: { x: 420, y: 620 },
  mountain: { x: 420, y: 620 },
};

export default class BaseLevel extends Phaser.Scene {
  constructor(config) {
    super({ key: config.sceneKey });
    this.levelConfig = config;
  }

  init(data) {
    this.resumeRequested = !!(data && data.resume);
  }

  // ==================================================================
  // CREATE
  // ==================================================================
  create() {
    const lvl = this.levelConfig;
    const W = lvl.world.w;
    const H = lvl.world.h;
    this.W = W;
    this.H = H;
    this.diff = DIFFICULTIES[GameState.difficulty];
    this.timeLimit = this.diff.time;

    GameState.currentLevel = lvl;

    this.cameras.main.fadeIn(500);
    this.cameras.main.setBackgroundColor(lvl.bgColor);
    this.physics.world.setBounds(0, 0, W, H);

    // ---- Run state --------------------------------------------------
    if (!this.resumeRequested) {
      GameState.resetRun();
    }
    this._restoreCheckpoint();

    // ---- World building ---------------------------------------------
    this.rng = mulberry32(1337 + lvl.order * 777);
    this._generateMap();
    this._spawnDecor();

    // ---- Entities ---------------------------------------------------
    this.player = new Player(this, this.spawn.x, this.spawn.y);
    this.physics.world.addCollider(this.player, this.groundLayer);
    this.inventory = new InventoryManager();
    this.inventory.grantStartingTools(lvl);
    this.score = new ScoreManager({ onUpdate: () => this._refreshHud() });
    this.score.onAchievement = (a) => this.ui.toast(`🏆 Achievement: ${a.name}`, "#f2d53f");

    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.cameras.main.setBounds(0, 0, W, H);

    // ---- Mission ----------------------------------------------------
    this.mission = new MissionManager(lvl, this.diff.targetMult);
    this.mission.on("mission-complete", (m) => this._onMissionComplete(m));
    this.mission.on("all-complete", () => this._levelComplete());
    this._restoreMissionProgress();

    // ---- Pickups, interactables, enemies ----------------------------
    this._spawnPickups();
    this._spawnInteractables();
    this._spawnEnemies();
    this._spawnNpc();
    this._registerInteractions();
    this._spawnAmbientParticles();

    // ---- HUD --------------------------------------------------------
    this.ui = new UI(this);
    this.ui.setWorldSize(W, H);
    this.ui.buildHUD();

    // ---- Prompt 9 managers (health / stats / HUD) -------------------
    this.healthMgr = new EcosystemHealthManager({ start: 50 });
    this.healthMgr.on("milestone", (pct) => this.hud.notifyMilestone(pct));
    this.healthMgr.on("full", () => this._celebrateFullHealth());
    this.statsMgr = new StatisticsManager();
    this.statsMgr.start(lvl);

    this.hud = new HUDManager(this, { mission: this.mission, timeLimit: this.timeLimit, healthLabel: lvl.healthLabel });
    if (!this.resumeRequested) this.healthMgr.reset();
    else this.healthMgr.restore(GameState.ecoHealth);
    this.hud.refreshPoints();
    this.hud.setCurrentTool(this.inventory.selected ? this.inventory.selected.item.name : "");

    // Young trees: trampling a sprout costs Eco Points (Prompt 9).
    this.youngTrees = this.physics.add.group();

    // Mission panel + notifications (event-driven; refresh shows restored state)
    this.missionUI = new MissionUI(this, this.mission);
    this.missionUI.refresh();

    // Inventory UI (HUD current-tool chip + I-key modal). The bottom-left
    // HUD inventory bar in UI.js subscribes to inventory changes too.
    this.inventoryUI = new InventoryUI(this, this.inventory);
    this.inventory.on("change", () => this.ui._updateInventory());

    // ---- Input ------------------------------------------------------
    this.keys = this.input.keyboard.addKeys("W,A,S,D,UP,LEFT,DOWN,RIGHT,SHIFT,SPACE,ENTER,ESC,F,I,ONE,TWO,THREE,FOUR");

    // ---- Mobile virtual controls ------------------------------------
    if (TouchControls.isTouchDevice()) TouchControls.show();

    // ---- Audio ------------------------------------------------------
    AudioManager.ambience(lvl.ambience);
    AudioManager.music(lvl.music);

    // ---- Overlaps ---------------------------------------------------
    this.physics.add.overlap(this.player, this.pickups, this._onPickup, null, this);
    this.physics.add.overlap(this.player, this.enemyGroup, this._onHazardTouch, null, this);
    this.physics.add.overlap(this.player, this.youngTrees, this._onTrampleYoungTree, null, this);

    // ---- Timer ------------------------------------------------------
    this.autoSaveTimer = 0;
    this.time.delayedCall(0, () => this._saveCheckpoint());

    this.events.on("shutdown", () => {
      TouchControls.hide();
      if (this.hud) this.hud.destroy();
      if (this.missionUI) this.missionUI.destroy();
      if (this.inventoryUI) this.inventoryUI.destroy();
      if (this.dialogue) this.dialogue.destroy();
      if (this.notifications) this.notifications.destroy();
      if (this.interaction) this.interaction.destroy();
      AudioManager.stopAll();
    });

    // Intro
    this.ui.toast(lvl.intro, "#ffffff", 4200);
    this.ui.subtitle(lvl.intro, 4200);
  }

  // ==================================================================
  // UPDATE
  // ==================================================================
  update(time, delta) {
    const touch = TouchControls.consumePresses();
    if (this.isPaused) {
      this.player.setVelocity(0, 0);
      if (!this.levelDone && (Phaser.Input.Keyboard.JustDown(this.keys.ESC) || touch.pause)) this._togglePause();
      return;
    }

    // Typewriter + notification timers run every frame.
    if (this.dialogue) this.dialogue.update(time, delta);
    if (this.notifications) this.notifications.update(delta);

    // Blocking dialogue: only the dialogue consumes input while open.
    if (this.dialogue && this.dialogue.isOpen) {
      if (Phaser.Input.Keyboard.JustDown(this.keys.ENTER) || Phaser.Input.Keyboard.JustDown(this.keys.SPACE) || touch.interact) {
        this.dialogue.advance();
      } else if (Phaser.Input.Keyboard.JustDown(this.keys.ESC)) {
        this.dialogue.close();
      }
      if (this.dialogue.blocking) return;
    }

    // Inventory modal: I toggles, ESC closes first (else it pauses).
    if (this.inventoryUI) {
      if (Phaser.Input.Keyboard.JustDown(this.keys.I) || touch.inventory) {
        this.inventoryUI.toggle();
        return;
      }
      if (this.inventoryUI.isOpen() && Phaser.Input.Keyboard.JustDown(this.keys.ESC)) {
        this.inventoryUI.close();
        return;
      }
      this._handleToolHotkeys();
    }

    // Pause / fullscreen hotkeys
    if (Phaser.Input.Keyboard.JustDown(this.keys.ESC) || touch.pause) this._togglePause();
    if (Phaser.Input.Keyboard.JustDown(this.keys.F)) FullscreenManager.toggleFullscreen();

    // ---- Timer ------------------------------------------------------
    GameState.elapsedLevelTime += delta / 1000;
    const remaining = this.timeLimit - GameState.elapsedLevelTime;
    if (remaining <= 0) {
      this._gameOver("Time ran out. Earth needs you faster!");
      return;
    }

    // ---- Movement ---------------------------------------------------
    const input = this._getMoveInput(TouchControls.getHeld());
    const speedScale = this._tileSpeedScale(this.player.x, this.player.y);
    this.player.update(input, speedScale);

    // ---- Energy -----------------------------------------------------
    if (input.run) {
      GameState.energy = Math.max(0, GameState.energy - 13 * (delta / 1000));
    } else {
      GameState.energy = Math.min(GameState.maxEnergy, GameState.energy + 7 * (delta / 1000));
    }

    // ---- Enemies ----------------------------------------------------
    this.enemyGroup.getChildren().forEach((e) => e.update(this.player, delta));

    // ---- Interactions & prompts -------------------------------------
    const spaceJustDown = Phaser.Input.Keyboard.JustDown(this.keys.SPACE) || touch.interact;
    this._updateInteractPrompt(spaceJustDown);
    this.ui.updatePrompt(delta);

    // ---- Prompt 9 HUD + statistics ----------------------------------
    this.hud.update(delta);
    this.statsMgr.tick(delta / 1000);
    this.ui.updateMinimap(this.player.x, this.player.y);

    // ---- Checkpoint autosave ----------------------------------------
    this.autoSaveTimer += delta;
    if (this.autoSaveTimer > 8000) {
      this.autoSaveTimer = 0;
      this._saveCheckpoint();
    }
  }

  // ==================================================================
  // INPUT
  // ==================================================================
  _getMoveInput(touch = { x: 0, y: 0, run: false }) {
    const k = this.keys;
    const x = (k.D.isDown ? 1 : 0) - (k.A.isDown ? 1 : 0) + (k.RIGHT.isDown ? 1 : 0) - (k.LEFT.isDown ? 1 : 0) + touch.x;
    const y = (k.S.isDown ? 1 : 0) - (k.W.isDown ? 1 : 0) + (k.DOWN.isDown ? 1 : 0) - (k.UP.isDown ? 1 : 0) + touch.y;
    const run = (k.SHIFT.isDown || touch.run) && GameState.energy > 1;
    return { x: clamp(x, -1, 1), y: clamp(y, -1, 1), run };
  }

  // ==================================================================
  // MAP GENERATION
  // ==================================================================
  _generateMap() {
    const cols = Math.floor(this.W / TILE);
    const rows = Math.floor(this.H / TILE);
    const theme = this.levelConfig.groundTheme;
    const map = [];
    const rng = this.rng;

    // Fill base ground
    for (let r = 0; r < rows; r++) {
      const row = [];
      for (let c = 0; c < cols; c++) {
        row.push(rng() < 0.15 ? 1 : 0);
      }
      map.push(row);
    }

    // Water features
    if (theme === "ocean") {
      this._floodWater(map);
    } else if (theme === "forest") {
      this._addRiver(map, rows);
    } else if (theme === "wetland") {
      this._addPools(map, 42);
      this._addRiver(map, rows);
    } else if (theme === "grassland") {
      this._addPools(map, 6);
    } else if (theme === "mountain") {
      this._addLake(map, cols * 0.5, rows * 0.22, 6, 4);
    }

    // Paths
    this._addPaths(map, theme === "grassland" ? 22 : 10);

    // Solid obstacle clusters
    const solidCount = { forest: 26, ocean: 8, grassland: 22, wetland: 16, mountain: 40 }[theme];
    this._addSolidClusters(map, solidCount, theme);

    // Features
    for (let i = 0; i < cols * rows * 0.02; i++) {
      const c = randInt(1, cols - 2);
      const r = randInt(1, rows - 2);
      if (map[r][c] === 0) map[r][c] = 6;
    }

    this.mapData = map;
    this.map = this.make.tilemap({ data: map, tileWidth: TILE, tileHeight: TILE });
    const tileset = this.map.addTilesetImage("tileset", `tiles_${theme}`);
    this.groundLayer = this.map.createLayer(0, tileset, 0, 0);
    this.groundLayer.setCollision([5]);
    this.groundLayer.setDepth(0);

    // Obstacle visual decor over solid tiles
    this.obstacleTiles = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (map[r][c] === 5) this.obstacleTiles.push({ x: c, y: r });
      }
    }

    // Determine spawn (must be on land)
    let sp = SPAWNS[this.levelConfig.key];
    let p = this._ensureLand(sp.x, sp.y);
    this.spawn = p;

    // Pickup / interactable walkability
    this._inWater = (x, y) => {
      const t = this._tileAt(x, y);
      return t === 2;
    };
    this._walkable = (x, y, allowWater) => {
      const t = this._tileAt(x, y);
      if (t === 5) return false;
      if (t === 2) return allowWater;
      if (t === 3) return true;
      return true;
    };
  }

  _floodWater(map) {
    const cols = map[0].length;
    const rows = map.length;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) map[r][c] = 2;
    const islands = [
      { cx: 0.14, cy: 0.32, rx: 5, ry: 4 },
      { cx: 0.3, cy: 0.5, rx: 4, ry: 3 },
      { cx: 0.46, cy: 0.24, rx: 4, ry: 3 },
      { cx: 0.62, cy: 0.5, rx: 5, ry: 4 },
      { cx: 0.38, cy: 0.78, rx: 4, ry: 3 },
      { cx: 0.72, cy: 0.82, rx: 4, ry: 3 },
      { cx: 0.88, cy: 0.4, rx: 3, ry: 3 },
    ];
    islands.forEach((is) => {
      const cxc = Math.floor(is.cx * cols);
      const cyc = Math.floor(is.cy * rows);
      for (let r = Math.max(0, cyc - is.ry - 2); r <= Math.min(rows - 1, cyc + is.ry + 2); r++) {
        for (let c = Math.max(0, cxc - is.rx - 2); c <= Math.min(cols - 1, cxc + is.rx + 2); c++) {
          const d = Math.hypot((c - cxc) / is.rx, (r - cyc) / is.ry);
          if (d <= 1) map[r][c] = 0;
          else if (d <= 1.35) map[r][c] = 3;
        }
      }
    });
  }

  _addRiver(map, rows) {
    const cols = map[0].length;
    const mid = rows * 0.52;
    const amp = rows * 0.16;
    for (let c = 0; c < cols; c++) {
      const cy = mid + Math.sin(c * 0.08) * amp + Math.sin(c * 0.23) * amp * 0.4;
      const y0 = Math.round(cy);
      for (let d = -1; d <= 1; d++) {
        const r = y0 + d;
        if (r >= 0 && r < rows && map[r][c] !== 5) map[r][c] = 2;
      }
      for (const d of [-2, 2]) {
        const r = y0 + d;
        if (r >= 0 && r < rows && map[r][c] !== 5) map[r][c] = 3;
      }
    }
  }

  _addPools(map, count) {
    const cols = map[0].length;
    const rows = map.length;
    for (let i = 0; i < count; i++) {
      const cxc = randInt(3, cols - 4);
      const cyc = randInt(3, rows - 4);
      const rx = randInt(2, 4);
      const ry = randInt(2, 3);
      for (let r = Math.max(0, cyc - ry - 1); r <= Math.min(rows - 1, cyc + ry + 1); r++) {
        for (let c = Math.max(0, cxc - rx - 1); c <= Math.min(cols - 1, cxc + rx + 1); c++) {
          const d = Math.hypot((c - cxc) / rx, (r - cyc) / ry);
          if (d <= 1) map[r][c] = 2;
          else if (d <= 1.3) map[r][c] = 3;
        }
      }
    }
  }

  _addLake(map, cxc, cyc, rx, ry) {
    const cols = map[0].length;
    const rows = map.length;
    for (let r = Math.max(0, Math.round(cyc - ry - 2)); r <= Math.min(rows - 1, Math.round(cyc + ry + 2)); r++) {
      for (let c = Math.max(0, Math.round(cxc - rx - 2)); c <= Math.min(cols - 1, Math.round(cxc + rx + 2)); c++) {
        const d = Math.hypot((c - cxc) / rx, (r - cyc) / ry);
        if (d <= 1) map[r][c] = 2;
        else if (d <= 1.35) map[r][c] = 3;
      }
    }
  }

  _addPaths(map, clusters) {
    const cols = map[0].length;
    const rows = map.length;
    for (let i = 0; i < clusters; i++) {
      const c = randInt(4, cols - 5);
      const r = randInt(4, rows - 5);
      const w = randInt(2, 4);
      const h = randInt(2, 4);
      for (let rr = r; rr < Math.min(rows, r + h); rr++) {
        for (let cc = c; cc < Math.min(cols, c + w); cc++) {
          if (map[rr][cc] === 0) map[rr][cc] = 4;
        }
      }
    }
  }

  _addSolidClusters(map, count, theme) {
    const cols = map[0].length;
    const rows = map.length;
    let placed = 0;
    let tries = 0;
    while (placed < count && tries < 2000) {
      tries++;
      const c = randInt(3, cols - 4);
      const r = randInt(3, rows - 4);
      if (map[r][c] !== 0) continue;
      const size = theme === "mountain" ? randInt(1, 3) : randInt(1, 2);
      for (let rr = r - size; rr <= r + size; rr++) {
        for (let cc = c - size; cc <= c + size; cc++) {
          if (rr < 0 || rr >= rows || cc < 0 || cc >= cols) continue;
          if (map[rr][cc] === 0 && this.rng() < 0.7) map[rr][cc] = 5;
        }
      }
      placed++;
    }
  }

  _tileAt(x, y) {
    const t = this.map.getTileAtWorldXY(x, y, true, this.cameras.main, this.groundLayer);
    return t ? t.index : 0;
  }

  _ensureLand(x, y, allowWater = false) {
    let best = null;
    let bestD = Infinity;
    const tile = (xx, yy) => this._tileAt(xx, yy);
    for (let dx = -200; dx <= 200; dx += 32) {
      for (let dy = -200; dy <= 200; dy += 32) {
        const xx = clamp(x + dx, 40, this.W - 40);
        const yy = clamp(y + dy, 40, this.H - 40);
        const t = tile(xx, yy);
        if (t === 5) continue;
        if (t === 2 && !allowWater) continue;
        const d = dx * dx + dy * dy;
        if (d < bestD) {
          bestD = d;
          best = { x: xx, y: yy };
        }
      }
    }
    return best || { x, y };
  }

  _samplePositions(count, minDist, opts = {}) {
    const pts = [];
    let tries = 0;
    const allowWater = !!opts.allowWater;
    while (pts.length < count && tries < 5000) {
      tries++;
      const c = randInt(2, Math.floor(this.W / TILE) - 3);
      const r = randInt(2, Math.floor(this.H / TILE) - 3);
      const px = c * TILE + TILE / 2;
      const py = r * TILE + TILE / 2;
      if (!this._walkable(px, py, allowWater)) continue;
      if (Phaser.Math.Distance.Between(px, py, this.spawn.x, this.spawn.y) < 220) continue;
      if (pts.some((q) => Phaser.Math.Distance.Between(px, py, q.x, q.y) < minDist)) continue;
      pts.push({ x: px, y: py });
    }
    return pts;
  }

  // ==================================================================
  // DECOR
  // ==================================================================
  _spawnDecor() {
    const theme = this.levelConfig.groundTheme;
    const decoMap = {
      forest: ["tree_tall", "bush", "flower1", "flower2", "mushroom"],
      ocean: ["shell", "starfish", "rock"],
      grassland: ["grass_clump", "flower1", "flower2", "rock"],
      wetland: ["reeds", "cattail", "flower2", "bush"],
      mountain: ["rock", "tree_tall", "flower1"],
    };
    const deco = decoMap[theme] || ["tree_tall"];
    const rows = this.mapData.length;
    const cols = this.mapData[0].length;

    // Place visual on top of solid obstacle tiles
    this.obstacleTiles.forEach(({ x, y }) => {
      const img = this.add.image(x * TILE + TILE / 2, y * TILE + TILE / 2, theme === "mountain" ? "rock" : theme === "ocean" ? "rock" : choose(deco));
      img.setDepth(3);
      if (img.texture.key === "tree_tall") img.setDepth(3);
    });

    // Scatter decor on open tiles
    let placed = 0;
    let tries = 0;
    const target = { forest: 260, ocean: 120, grassland: 300, wetland: 240, mountain: 200 }[theme];
    while (placed < target && tries < 6000) {
      tries++;
      const c = randInt(1, cols - 2);
      const r = randInt(1, rows - 2);
      const t = this.mapData[r][c];
      if (theme === "ocean") {
        if (t !== 0 && t !== 3) continue;
      } else {
        if (t !== 0 && t !== 1) continue;
      }
      const key = choose(deco);
      const img = this.add.image(c * TILE + TILE / 2, r * TILE + TILE / 2, key);
      img.setDepth(2);
      if (this.rng() < 0.3) img.setScale(0.8 + this.rng() * 0.5);
      placed++;
    }
  }

  // ==================================================================
  // PICKUPS
  // ==================================================================
  _spawnPickups() {
    this.pickups = this.physics.add.group();
    const lvl = this.levelConfig;
    const trashTypes = lvl.pickups || [];
    const trashTarget = this.mission.objectives.find((o) => o.key === "trash");

    if (trashTarget && trashTypes.length) {
      const n = Math.max(trashTarget.target + 4, 12);
      const pts = this._samplePositions(n, 120);
      pts.forEach((p) => {
        const key = choose(trashTypes);
        this._makePickup(p.x, p.y, key, { kind: "trash", points: ACTION_POINTS.collect });
      });
    }

    // Aid / energy pickups
    const aids = this._samplePositions(3, 400);
    aids.forEach((p) => this._makePickup(p.x, p.y, "firstaid", { kind: "aid", points: 10 }));
    const drops = this._samplePositions(5, 260);
    drops.forEach((p) => this._makePickup(p.x, p.y, "droplet", { kind: "energy", points: 5 }));

    // Extra tree seeds so the plant objective can always be finished.
    const plantTarget = this.mission.objectives.find((o) => o.key === "plant");
    const seedCount = plantTarget ? Math.max(plantTarget.target + 2, 3) : 3;
    const seeds = this._samplePositions(seedCount, 300);
    seeds.forEach((p) => this._makePickup(p.x, p.y, "seed", { kind: "bonus", points: 5 }));

    // Hidden collectibles
    const secrets = this._samplePositions(2, 600);
    secrets.forEach((p) => this._makePickup(p.x, p.y, "sparkle", { kind: "secret", points: 50 }));

    // Eco fact cards (encyclopedia collectibles)
    const books = this._samplePositions(2, 700);
    books.forEach((p) => this._makePickup(p.x, p.y, "eco_book", { kind: "book", points: 10 }));
  }

  _makePickup(x, y, key, meta) {
    const img = this.pickups.create(x, y, key);
    img.setDepth(4);
    img.setData({ ...meta });
    this.tweens.add({ targets: img, y: img.y - 6, duration: 700 + Math.random() * 500, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    return img;
  }

  _onPickup(player, item) {
    const kind = item.getData("kind");
    const points = item.getData("points");
    const px = item.x;
    const py = item.y;
    // Trash can only be collected with the Trash Bag in hand.
    if (kind === "trash" && !this.inventory.has("trash_bag")) {
      this._needTool("trash_bag", "collect litter");
      return;
    }
    item.destroy();
    this._spawnBurst(px, py, "sparkle", 6);
    AudioManager.sfx("collect");
    const fly = (iconKey, name) => {
      if (this.inventoryUI) this.inventoryUI.flyToInventory(px, py, iconKey, name);
    };
    switch (kind) {
      case "trash": {
        this.inventory.add("recyclable", 1);
        fly(ITEMS.recyclable.icon, ITEMS.recyclable.name);
        this.score.bumpStat("itemsRecycled");
        const res = this.score.awardGoodAction(points || ACTION_POINTS.collect, "collect");
        this.hud.floatScore(px, py, `+${res.awarded}`, "#7cc98a");
        this.hud.setCombo(res.active, res.combo);
        this.mission.updateProgress("trash");
        this.notifications.notify("+1 Trash Collected", { color: "#7cc98a", icon: "bag" });
        break;
      }
      case "aid":
        this.score.changeHealth(25);
        this.ui.toast("First-aid kit: +25 Eco Health", "#7cc98a");
        break;
      case "energy":
        this.score.changeEnergy(25);
        this.ui.toast("Water droplet: +25 Energy", "#9fd4f0");
        break;
      case "secret":
        this.inventory.add("eco_coin", 1);
        fly(ITEMS.eco_coin.icon, ITEMS.eco_coin.name);
        this.score.addPoints(points);
        this.hud.floatScore(px, py, `+${points}`, "#f2d53f");
        this.ui.toast("Hidden collectible found! +50 Eco Coins", "#f2d53f");
        break;
      case "book":
        this.inventory.add("eco_book", 1);
        fly(ITEMS.eco_book.icon, ITEMS.eco_book.name);
        this.score.addPoints(points || 10);
        this.hud.floatScore(px, py, `+${points || 10}`, "#c2e39a");
        this.score.unlockEncyclopedia(this.levelConfig.key);
        this.ui.toast("Eco Fact Card collected — encyclopedia updated!", "#c2e39a");
        break;
      case "treasure":
        this.score.addPoints(points || 10, "collect");
        this.hud.floatScore(px, py, `+${points || 10}`, "#f2d53f");
        this.ui.toast(`Found: ${item.getData("name") || "Hidden treasure"} (+${points || 10})`, "#f2d53f");
        if (item.getData("encyc")) this.score.unlockEncyclopedia(item.getData("encyc"));
        break;
      case "badge":
        this.score.addPoints(points || 50, "collect");
        this.score.earnBadge(item.getData("badgeId") || "badge_beachcomber");
        this.hud.floatScore(px, py, `+${points || 50}`, "#f2d53f");
        this.ui.toast(`${item.getData("badgeName") || "Eco Badge"} earned!`, "#f2d53f");
        break;
      default: {
        this.score.addPoints(points || 5);
        this.inventory.add("tree_seed", 1);
        fly(ITEMS.tree_seed.icon, ITEMS.tree_seed.name);
        this.hud.floatScore(px, py, `+${points || 5}`, "#cfe3d8", 14);
      }
    }
    this._saveCheckpoint();
  }

  // ==================================================================
  // INTERACTABLES
  // ==================================================================
  _spawnInteractables() {
    this.interactables = [];
    const lvl = this.levelConfig;
    const ix = lvl.interactables || {};

    // Plant spots
    if (ix.plant) {
      const info = PLANT_INFO[ix.plant];
      const target = this.mission.objectives.find((o) => o.key === "plant");
      const n = target ? target.target + 2 : 8;
      const pts = this._samplePositions(n, 150, { allowWater: info.inWater });
      pts.forEach((p) => this._addInteractable(p.x, p.y, "plant", info));
    }

    // Rescue cages (single type, or an array of {texture, free, label, count})
    if (ix.rescue) {
      const target = this.mission.objectives.find((o) => o.key === "rescue");
      const entries = Array.isArray(ix.rescue)
        ? ix.rescue
        : [{ texture: ix.rescue, free: RESCUE_INFO[ix.rescue].free, label: RESCUE_INFO[ix.rescue].label, count: target ? target.target + 1 : 4 }];
      entries.forEach((entry) => {
        const info = { free: entry.free, label: entry.label, points: entry.points };
        const cnt = entry.count || 1;
        for (let i = 0; i < cnt; i++) {
          const pts = this._samplePositions(1, 220);
          if (!pts.length) continue;
          pts.forEach((p) => this._addInteractable(p.x, p.y, "rescue", info, entry.texture));
        }
      });
    }

    // Clean pools (wetland)
    if (ix.clean) {
      const target = this.mission.objectives.find((o) => o.key === "clean");
      const n = target ? target.target + 2 : 8;
      const pts = this._samplePositions(n, 180, { allowWater: true });
      pts.forEach((p) => this._addInteractable(p.x, p.y, "clean", ACTION_INFO.clean, "polluted"));
    }

    // Invasive plants (grassland)
    if (ix.remove) {
      const target = this.mission.objectives.find((o) => o.key === "remove");
      const n = target ? target.target + 2 : 10;
      const pts = this._samplePositions(n, 130);
      pts.forEach((p) => this._addInteractable(p.x, p.y, "remove", ACTION_INFO.remove, "invasive"));
    }

    // Mining drills (mountain)
    if (ix.stop) {
      const target = this.mission.objectives.find((o) => o.key === "stop");
      const n = target ? target.target + 1 : 5;
      const pts = this._samplePositions(n, 260);
      pts.forEach((p) => this._addInteractable(p.x, p.y, "stop", ACTION_INFO.stop, "drill"));
    }

    // Ocean patrol radio (ocean level)
    if (ix.report) {
      const target = this.mission.objectives.find((o) => o.key === "report");
      const n = target ? target.target : 1;
      const pts = this._samplePositions(n, 500);
      pts.forEach((p) => this._addInteractable(p.x, p.y, "report", ACTION_INFO.report, "radio"));
    }

    // Broken habitats to repair (grassland)
    if (ix.repair) {
      const target = this.mission.objectives.find((o) => o.key === "repair");
      const entries = Array.isArray(ix.repair)
        ? ix.repair
        : [{ texture: ix.repair, restored: "nest", label: ACTION_INFO.repair.label, count: target ? target.target + 1 : 4 }];
      entries.forEach((entry) => {
        const info = { restored: entry.restored, label: entry.label, points: entry.points || ACTION_INFO.repair.points };
        const cnt = entry.count || 1;
        for (let i = 0; i < cnt; i++) {
          const pts = this._samplePositions(1, 240);
          if (!pts.length) continue;
          pts.forEach((p) => this._addInteractable(p.x, p.y, "repair", info, entry.texture));
        }
      });
    }

    // Eroding slopes to stabilize (mountain)
    if (ix.erosion) {
      const target = this.mission.objectives.find((o) => o.key === "erosion");
      const entries = Array.isArray(ix.erosion)
        ? ix.erosion
        : [{ texture: ix.erosion, restored: "slope_restored", label: ACTION_INFO.erosion.label, count: target ? target.target + 2 : 8 }];
      entries.forEach((entry) => {
        const info = { restored: entry.restored, label: entry.label, points: entry.points || ACTION_INFO.erosion.points };
        const cnt = entry.count || 1;
        for (let i = 0; i < cnt; i++) {
          const pts = this._samplePositions(1, 180);
          if (!pts.length) continue;
          pts.forEach((p) => this._addInteractable(p.x, p.y, "erosion", info, entry.texture));
        }
      });
    }
  }

  _addInteractable(x, y, action, info, textureKey) {
    const obj = { x, y, action, info, used: false };
    obj.sprite = this.add.image(x, y, textureKey || "glow").setDepth(5);
    if (action === "plant") {
      // glow pad under the spot
      obj.sprite = this.add.image(x, y, "glow").setDepth(4).setAlpha(0.85);
      this.tweens.add({ targets: obj.sprite, alpha: 0.45, duration: 900, yoyo: true, repeat: -1 });
    } else if (action === "clean") {
      obj.sprite = this.add.image(x, y, "polluted").setDepth(5);
      this.tweens.add({ targets: obj.sprite, scaleX: 1.1, duration: 800, yoyo: true, repeat: -1 });
    } else if (action === "stop") {
      obj.sprite = this.add.image(x, y, "drill").setDepth(5);
    } else if (action === "report") {
      obj.sprite = this.add.image(x, y, "radio").setDepth(5);
      this.tweens.add({ targets: obj.sprite, y: y - 3, duration: 700, yoyo: true, repeat: -1 });
    } else if (action === "repair") {
      obj.sprite = this.add.image(x, y, textureKey).setDepth(5);
      this.tweens.add({ targets: obj.sprite, angle: 3, duration: 700, yoyo: true, repeat: -1 });
    } else if (action === "erosion") {
      obj.sprite = this.add.image(x, y, "eroded").setDepth(5);
      this.tweens.add({ targets: obj.sprite, angle: 2.5, duration: 750, yoyo: true, repeat: -1 });
    } else {
      obj.sprite = this.add.image(x, y, textureKey).setDepth(5);
    }
    // Floating label balloon is created on demand (sprite stays simple).
    this.interactables.push(obj);
  }

  _updateInteractPrompt(spaceJustDown) {
    // Unified proximity system: highlight nearest object + float its prompt.
    this.interaction.update(this.player.x, this.player.y);
    if (spaceJustDown && !this.interaction.locked) {
      if (!this.interaction.hasTarget) {
        this._wrongAction();
      } else {
        this.interaction.interact();
      }
    }
  }

  _doInteract(it) {
    const action = it.action;

    // Tool gating: some actions need a specific tool in the inventory.
    // Levels can override the tool per objective (see the ocean level config).
    const objDef = (this.levelConfig.objectives || []).find((o) => o.key === action);
    const requiredTool = (objDef && objDef.tool) || TOOL_FOR_ACTION[action];
    if (requiredTool && !this.inventory.has(requiredTool)) {
      const verb = (it.info && it.info.label ? it.info.label.toLowerCase() : action);
      this._needTool(requiredTool, verb);
      return false; // keep the interactable in the world
    }

    it.used = true;
    it.sprite.destroy();

    if (action === "plant") {
      const info = it.info;
      const sprout = this.add.image(it.x, it.y, info.sprout).setDepth(6).setScale(0.4);
      sprout.setData("young", true);
      this.youngTrees.add(sprout);
      this.tweens.add({
        targets: sprout,
        scale: 1,
        duration: 800,
        ease: "Back.easeOut",
        onComplete: () => {
          // The sprout may have been trampled while growing; destroying it
          // cancels the grow sequence, so bail out instead of touching it.
          if (!sprout.active) return;
          sprout.setTexture(info.grown);
          sprout.setData("young", false);
          this.youngTrees.remove(sprout);
          this.tweens.add({ targets: sprout, scaleX: 1.08, scaleY: 1.08, duration: 700, yoyo: true, repeat: -1 });
        },
      });
      this._spawnBurst(it.x, it.y, "sparkle", 10);
      this.inventory.remove(requiredTool, 1);
      const res = this.score.awardGoodAction(info.points || ACTION_POINTS.plant, "plant");
      this.hud.floatScore(it.x, it.y, `+${res.awarded}`, "#7cc98a");
      this.hud.setCombo(res.active, res.combo);
      this.score.bumpStat("treesPlanted");
      this.mission.updateProgress("plant");
      this.score.changeHealth(5);
      this.ui.toast(`🌱 ${info.label}! +${info.points}`, "#7cc98a");
      this.notifications.notify("+Tree Successfully Planted", { color: "#7cc98a", icon: "seed" });
      AudioManager.sfx("plant");
    } else if (action === "rescue") {
      const info = it.info;
      this.inventory.remove(requiredTool, 1);
      const animal = this.add.image(it.x, it.y, info.free).setDepth(6);
      this.tweens.add({
        targets: animal,
        y: it.y - 70,
        alpha: 0,
        angle: 360,
        duration: 1100,
        ease: "Quad.easeIn",
        onComplete: () => animal.destroy(),
      });
      this._spawnBurst(it.x, it.y, "sparkle", 12);
      const res = this.score.awardGoodAction(info.points || ACTION_POINTS.rescue, "rescue");
      this.hud.floatScore(it.x, it.y, `+${res.awarded}`, "#ffd2f0");
      this.hud.setCombo(res.active, res.combo);
      this.score.bumpStat("animalsRescued");
      this.mission.updateProgress("rescue");
      this.score.changeHealth(5);
      this.ui.toast(`🐾 ${info.label}! +${info.points}`, "#ffd2f0");
      this.notifications.notify("+Animal Rescued!", { color: "#ffd2f0", icon: "kit" });
      AudioManager.sfx("rescue");
    } else if (action === "clean") {
      this._spawnBurst(it.x, it.y, "bubble_particle", 14);
      this._spawnBurst(it.x, it.y, "sparkle", 8);
      const glow = this.add.image(it.x, it.y, "droplet").setDepth(5).setScale(0.4);
      this.tweens.add({ targets: glow, scale: 1.6, alpha: 0, duration: 900, onComplete: () => glow.destroy() });
      const res = this.score.awardGoodAction(it.info.points || ACTION_POINTS.clean, "clean");
      this.hud.floatScore(it.x, it.y, `+${res.awarded}`, "#9fd4f0");
      this.hud.setCombo(res.active, res.combo);
      this.mission.updateProgress("clean");
      this.ui.toast(`💧 ${it.info.label}! +${it.info.points}`, "#9fd4f0");
      AudioManager.sfx("clean");
    } else if (action === "remove") {
      const gone = this.add.image(it.x, it.y, "invasive").setDepth(5);
      this.tweens.add({ targets: gone, y: it.y - 30, alpha: 0, duration: 600, onComplete: () => gone.destroy() });
      this._spawnBurst(it.x, it.y, "sparkle", 8);
      const res = this.score.awardGoodAction(it.info.points || ACTION_POINTS.remove, "remove");
      this.hud.floatScore(it.x, it.y, `+${res.awarded}`, "#c2e39a");
      this.hud.setCombo(res.active, res.combo);
      this.mission.updateProgress("remove");
      this.score.changeHealth(5);
      this.ui.toast(`🌿 ${it.info.label}! +${it.info.points}`, "#c2e39a");
      AudioManager.sfx("clean");
    } else if (action === "repair") {
      // Repair a broken habitat: a restored sprite springs up in its place.
      const info = it.info;
      this.inventory.remove(requiredTool, 1);
      const restored = this.add.image(it.x, it.y, info.restored).setDepth(6).setScale(0.5);
      this.tweens.add({ targets: restored, scale: 1, duration: 700, ease: "Back.easeOut" });
      this.tweens.add({ targets: restored, angle: 3, duration: 900, yoyo: true, repeat: -1 });
      this._spawnBurst(it.x, it.y, "sparkle", 10);
      this._spawnBurst(it.x, it.y, "leaf_particle", 6);
      const res = this.score.awardGoodAction(info.points || ACTION_POINTS.repair, "repair");
      this.hud.floatScore(it.x, it.y, `+${res.awarded}`, "#c2e39a");
      this.hud.setCombo(res.active, res.combo);
      this.mission.updateProgress("repair");
      this.score.changeHealth(5);
      this.ui.toast(`🪺 ${info.label}! +${info.points}`, "#c2e39a");
      this.notifications.notify("+Habitat Repaired · +5 Eco Health", { color: "#c2e39a", icon: "habitat_repair_kit" });
      AudioManager.sfx("clean");
    } else if (action === "erosion") {
      // Stabilize an eroding slope: a restored slope springs up in its place.
      const info = it.info;
      this.inventory.remove(requiredTool, 1);
      const restored = this.add.image(it.x, it.y, info.restored).setDepth(6).setScale(0.5);
      this.tweens.add({ targets: restored, scale: 1, duration: 700, ease: "Back.easeOut" });
      this._spawnBurst(it.x, it.y, "dust_particle", 10);
      this._spawnBurst(it.x, it.y, "leaf_particle", 6);
      const res = this.score.awardGoodAction(info.points || ACTION_POINTS.erosion, "erosion");
      this.hud.floatScore(it.x, it.y, `+${res.awarded}`, "#c2a35a");
      this.hud.setCombo(res.active, res.combo);
      this.mission.updateProgress("erosion");
      this.score.changeHealth(5);
      this.ui.toast(`⛰ ${info.label}! +${info.points}`, "#c2a35a");
      this.notifications.notify("+Slope Stabilized · +5 Eco Health", { color: "#c2a35a", icon: "erosion_control_kit" });
      AudioManager.sfx("plant");
      if (this.onSlopeRestored) this.onSlopeRestored();
    } else if (action === "stop") {
      const drill = this.add.image(it.x, it.y, "drill").setDepth(5);
      this.tweens.add({
        targets: drill,
        angle: 20,
        duration: 120,
        yoyo: true,
        repeat: 3,
        onComplete: () => {
          this.tweens.add({ targets: drill, alpha: 0, y: it.y + 40, duration: 500, onComplete: () => drill.destroy() });
        },
      });
      this._spawnBurst(it.x, it.y, "bubble_particle", 10);
      const res = this.score.awardGoodAction(it.info.points || ACTION_POINTS.stop, "stop");
      this.hud.floatScore(it.x, it.y, `+${res.awarded}`, "#ffd2d2");
      this.hud.setCombo(res.active, res.combo);
      this.mission.updateProgress("stop");
      this.ui.toast(`⛏ ${it.info.label}! +${it.info.points}`, "#ffd2d2");
      AudioManager.sfx("clean");
      if (this.onMineStopped) this.onMineStopped();
    } else if (action === "report") {
      // Call the Ocean Patrol: radio waves burst out and the oil spill is logged.
      const wave = this.add.tileSprite(it.x, it.y - 8, 64, 24, "water_wave").setDepth(5).setAlpha(0.9);
      this.tweens.add({ targets: wave, scale: 1.9, alpha: 0, duration: 900, onComplete: () => wave.destroy() });
      this._spawnBurst(it.x, it.y, "bubble_particle", 12);
      this._spawnBurst(it.x, it.y, "sparkle", 8);
      const res = this.score.awardGoodAction(it.info.points || ACTION_POINTS.report, "report");
      this.hud.floatScore(it.x, it.y, `+${res.awarded}`, "#f2d53f");
      this.hud.setCombo(res.active, res.combo);
      this.mission.updateProgress("report");
      this.ui.toast(`📡 ${it.info.label}! +${it.info.points}`, "#f2d53f");
      this.notifications.notify("+Oil Spill Reported to the Ocean Patrol", { color: "#f2d53f", icon: "comm_device" });
      AudioManager.sfx("radio");
      if (this.onOilSpillReported) this.onOilSpillReported();
    }

    this._saveCheckpoint();
    return true;
  }

  // ==================================================================
  // REUSABLE INTERACTION SYSTEM (Prompt 8)
  // ==================================================================
  _registerInteractions() {
    this.interaction = new InteractionManager(this, {
      radius: 78,
      onPrompt: (obj) => this.ui.showPrompt(obj.x, obj.y, obj.label),
      onPromptHide: () => this.ui.forceHidePrompt(),
    });
    this.dialogue = new DialogueManager(this);
    this.notifications = new NotificationManager(this);

    // Mission action spots (existing _doInteract logic, no changes to the
    // mission system itself — just wrapped so prompts/highlights are unified).
    this._registerMissionInteractables();
    this._registerNpc();
    this._registerSigns();
    this._registerBins();
    this._registerChest();
  }

  _registerMissionInteractables() {
    this.interactables.forEach((it) => {
      this.interaction.add({
        x: it.x,
        y: it.y,
        radius: 78,
        label: it.info.label,
        sprite: it.sprite,
        depth: 5,
        canInteract: () => !it.used && (!it.canInteract || it.canInteract()),
        onInteract: () => this._doInteract(it),
      });
    });
  }

  _registerNpc() {
    if (!this.npc) return;
    this.interaction.add({
      x: this.npc.x,
      y: this.npc.y,
      radius: 78,
      label: `Talk to ${this.npcName}`,
      sprite: this.npc,
      depth: 7,
      oneShot: false,
      onInteract: () => this._talkToNpc(),
    });
  }

  _registerSigns() {
    const lvl = this.levelConfig;
    const topics = lvl.signs && lvl.signs.length ? lvl.signs : [SIGN_TOPIC[lvl.key]];
    const boards = topics.map((t) => getSignboard(t)).filter(Boolean);
    if (!boards.length) return;
    const pts = this._samplePositions(boards.length, 300);
    boards.forEach((sb, i) => {
      const p = pts[i];
      if (!p) return;
      const img = this.add.image(p.x, p.y, "sign").setDepth(5);
      this.interaction.add({
        x: p.x,
        y: p.y,
        radius: 72,
        label: "Read the sign",
        sprite: img,
        depth: 5,
        oneShot: false,
        onInteract: (o) => {
          this._readSign(sb, o);
          return true;
        },
      });
    });
  }

  _registerBins() {
    const pts = this._samplePositions(2, 460);
    pts.forEach((p) => {
      const img = this.add.image(p.x, p.y, "bin").setDepth(5);
      this.interaction.add({
        x: p.x,
        y: p.y,
        radius: 72,
        label: "Recycle at the bin",
        sprite: img,
        depth: 5,
        oneShot: false,
        onInteract: (obj) => this._useBin(obj),
      });
    });
  }

  _registerChest() {
    const pts = this._samplePositions(1, 680);
    if (!pts.length) return;
    const p = pts[0];
    const img = this.add.image(p.x, p.y, "chest").setDepth(5);
    this.interaction.add({
      x: p.x,
      y: p.y,
      radius: 76,
      label: "Open the chest",
      sprite: img,
      depth: 5,
      onInteract: (obj) => this._openChest(obj),
    });
  }

  /** NPC conversation via the reusable DialogueManager. */
  _talkToNpc() {
    const msg = this.levelConfig.npc.message || "Welcome, Eco Ranger!";
    this.interaction.setLocked(true);
    this.dialogue.openDialogue({
      name: this.npcName,
      textureKey: NPC_TEXTURE[this.levelConfig.key],
      lines: splitIntoLines(msg, 44),
      onClose: () => this.interaction.setLocked(false),
    });
  }

  /** Non-blocking educational popup for a signboard. First read earns +5. */
  _readSign(sb, obj) {
    this.dialogue.showInfo({ title: sb.title, lines: sb.lines });
    AudioManager.sfx("read");
    if (obj && !obj._signBonus) {
      obj._signBonus = true;
      this.statsMgr.recordSignRead();
      const res = this.score.awardGoodAction(ACTION_POINTS.sign, "sign");
      this.hud.floatScore(obj.x, obj.y, `+${res.awarded}`, "#c2e39a");
      this.hud.setCombo(res.active, res.combo);
    }
  }

  /** Recycle at a bin: small reward with a cooldown so it stays useful. */
  _useBin(obj) {
    if (this._binCooldown) return false;
    this._binCooldown = true;
    this.time.delayedCall(4000, () => (this._binCooldown = false));
    const res = this.score.awardGoodAction(ACTION_POINTS.recycle, "recycle");
    this.score.bumpStat("itemsRecycled");
    this.hud.floatScore(obj.x, obj.y, `+${res.awarded}`, "#7cc98a");
    this.hud.setCombo(res.active, res.combo);
    this.notifications.notify(`+1 Recycled (+${res.awarded} points)`, { color: "#7cc98a", icon: "bin" });
    AudioManager.sfx("bin");
    this._spawnBurst(obj.x, obj.y, "sparkle", 8);
    return true;
  }

  /** One-shot hidden chest reward. */
  _openChest(obj) {
    if (obj.sprite && obj.sprite.active) obj.sprite.setTexture("chest_open");
    this._spawnBurst(obj.x, obj.y, "sparkle", 14);
    this.score.addPoints(50);
    this.score.bumpStat("chestsOpened");
    this.inventory.add("eco_coin", 1);
    if (this.inventoryUI) this.inventoryUI.flyToInventory(obj.x, obj.y, ITEMS.eco_coin.icon, ITEMS.eco_coin.name);
    this.hud.floatScore(obj.x, obj.y, "+50", "#f2d53f");
    this.notifications.notify("+50 points · +1 Eco Coin", { color: "#f2d53f", icon: "eco_coin" });
    AudioManager.sfx("chest");
    return true;
  }

  _wrongAction() {
    if (this._wrongCooldown) return;
    this._wrongCooldown = true;
    this.time.delayedCall(1200, () => (this._wrongCooldown = false));
    this.score.addPoints(ACTION_POINTS.wrong, "wrong");
    this.score.resetCombo();
    if (this.hud) this.hud.setCombo(false, 0);
    this.hud.floatScore(this.player.x, this.player.y, `${ACTION_POINTS.wrong}`, "#ff9a9a", 16);
    this.ui.toast("Wrong action! Find a glowing spot.", "#ff9a9a");
    AudioManager.sfx("damage");
  }

  /**
   * Trampling a young sprout destroys it and costs Eco Points (Prompt 9).
   * Once a sprout has grown into a tree it is safe to walk through.
   */
  _onTrampleYoungTree(player, sprout) {
    if (!sprout || !sprout.active || !sprout.getData("young")) return;
    if (this._trampleCooldown) return;
    this._trampleCooldown = true;
    this.time.delayedCall(1500, () => (this._trampleCooldown = false));
    const x = sprout.x;
    const y = sprout.y;
    sprout.destroy();
    this.score.addPoints(ACTION_POINTS.destroy, "destroy");
    this.score.resetCombo();
    this.hud.setCombo(false, 0);
    this.hud.floatScore(x, y, `${ACTION_POINTS.destroy}`, "#ff9a9a", 18);
    this.ui.toast("You trampled a young tree! -20 Eco Points", "#ff9a9a");
    AudioManager.sfx("damage");
  }

  /** Confetti + leaf celebration when Eco Health first reaches 100%. */
  _celebrateFullHealth() {
    if (this._fullHealthCelebrated) return;
    this._fullHealthCelebrated = true;
    AudioManager.sfx("levelup");
    this._spawnBurst(this.player.x, this.player.y, "leaf_particle", 18);
    this._spawnBurst(this.player.x, this.player.y, "sparkle", 18);
    this.ui.toast("🌿 Eco Health fully restored — the ecosystem thrives!", "#7cc98a", 2600);
  }

  // ==================================================================
  // ENEMIES / HAZARDS
  // ==================================================================
  _spawnEnemies() {
    this.enemyGroup = this.physics.add.group();
    const lvl = this.levelConfig;
    const bounds = { minX: 0, minY: 0, maxX: this.W, maxY: this.H };
    (lvl.enemies || []).forEach((conf) => {
      const count = Math.round(conf.count * this.diff.enemyMult);
      for (let i = 0; i < count; i++) {
        const pts = this._samplePositions(1, 200);
        if (!pts.length) continue;
        const p = pts[0];
        const e = new Enemy(this, conf.type, p.x, p.y, {
          speed: conf.speed,
          range: conf.range,
          bounds,
        });
        this.physics.world.addCollider(e, this.groundLayer);
        this.enemyGroup.add(e);
      }
    });
  }

  _onHazardTouch(player, enemy) {
    // Damage is applied with a brief invulnerability window.
    if (this._invuln) return;
    this._invuln = true;
    this.time.delayedCall(900, () => (this._invuln = false));

    this.score.changeHealth(-this.diff.hazardDamage);
    this.score.resetCombo();
    if (this.hud) this.hud.setCombo(false, 0);
    AudioManager.sfx("damage");
    this.ui.toast(`⚠ Danger! Eco Health -${this.diff.hazardDamage}`, "#ff9a9a");
    this.ui.subtitle(`⚠ Danger! Eco Health -${this.diff.hazardDamage}`, 1800);
    this._spawnBurst(enemy.x, enemy.y, "sparkle", 6);

    // Small knockback away from the hazard
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const len = Math.hypot(dx, dy) || 1;
    player.setVelocity((dx / len) * 320, (dy / len) * 320);

    if (GameState.ecoHealth <= 0) {
      this._gameOver("Your Eco Health reached zero. Earth needs a rested Eco Ranger!");
    }
    this._saveCheckpoint();
  }

  // ==================================================================
  // NPC
  // ==================================================================
  _spawnNpc() {
    const lvl = this.levelConfig;
    const tex = NPC_TEXTURE[lvl.key];
    if (!tex) return;
    const spot = this._ensureLand(this.spawn.x + 130, this.spawn.y + 90);
    this.npc = this.add.image(spot.x, spot.y, tex).setDepth(7);
    this.npcMessage = lvl.npc.message;
    this.npcName = lvl.npc.name;
  }

  // ==================================================================
  // PARTICLES & AMBIENCE
  // ==================================================================
  _spawnBurst(x, y, key, count) {
    const e = this.add.particles(0, 0, key, {
      lifespan: 900,
      speed: { min: 40, max: 140 },
      scale: { start: 0.9, end: 0.1 },
      emitting: false,
    });
    e.setDepth(20);
    e.emitParticleAt(x, y, count);
    this.time.delayedCall(1100, () => e.destroy());
  }

  _spawnAmbientParticles() {
    // Respect reduced-motion / graphics-quality settings: ambient weather
    // and leaf particles are pure decoration, so low quality skips them
    // entirely and medium quality emits them more sparsely.
    const gfx = GameState.settings;
    if (gfx.reducedMotion || gfx.graphicsQuality === "low") return;
    const freqMul = gfx.graphicsQuality === "medium" ? 2.6 : 1;
    const kind = this.levelConfig.particles;
    const w = this.W;
    const h = this.H;
    if (kind === "leaves") {
      this.add
        .particles(0, 0, "leaf_particle", {
          x: { min: 0, max: w },
          y: { min: 0, max: 40 },
          lifespan: 16000,
          speedY: { min: 20, max: 50 },
          speedX: { min: -20, max: 20 },
          scale: { start: 0.8, end: 0.3 },
          alpha: { start: 0.5, end: 0 },
          frequency: Math.round(300 * freqMul),
        })
        .setDepth(1);
    } else if (kind === "sparkles") {
      this.add
        .particles(0, 0, "bubble_particle", {
          x: { min: 0, max: w },
          y: { min: h * 0.6, max: h },
          lifespan: 9000,
          speedY: { min: -60, max: -20 },
          scale: { start: 0.6, end: 0.2 },
          alpha: { start: 0.6, end: 0 },
          frequency: Math.round(400 * freqMul),
        })
        .setDepth(1);
    } else if (kind === "petals") {
      this.add
        .particles(0, 0, "petal_particle", {
          x: { min: 0, max: w },
          y: { min: 0, max: 40 },
          lifespan: 14000,
          speedY: { min: 25, max: 60 },
          speedX: { min: -30, max: 30 },
          angle: { min: -10, max: 10 },
          scale: { start: 0.9, end: 0.3 },
          alpha: { start: 0.8, end: 0.1 },
          frequency: Math.round(400 * freqMul),
        })
        .setDepth(1);
    } else if (kind === "rain") {
      this.add
        .particles(0, 0, "rain_particle", {
          x: { min: 0, max: w },
          y: { min: 0, max: 50 },
          lifespan: 900,
          speedY: { min: 700, max: 900 },
          speedX: { min: -40, max: -10 },
          scale: { start: 1, end: 1 },
          alpha: { start: 0.6, end: 0.4 },
          frequency: Math.max(30, Math.round(20 * freqMul)),
        })
        .setDepth(1);
    } else if (kind === "snow") {
      this.add
        .particles(0, 0, "snow_particle", {
          x: { min: 0, max: w },
          y: { min: 0, max: 40 },
          lifespan: 12000,
          speedY: { min: 20, max: 60 },
          speedX: { min: -15, max: 15 },
          scale: { start: 1, end: 0.5 },
          alpha: { start: 0.9, end: 0.4 },
          frequency: Math.round(220 * freqMul),
        })
        .setDepth(1);
    }
  }

  _tileSpeedScale(x, y) {
    const t = this._tileAt(x, y);
    if (t === 2) return 0.45; // deep water slows you
    if (t === 3) return 0.8; // shallow bank
    return 1;
  }

  // ==================================================================
  // CHECKPOINT / RESUME
  // ==================================================================
  _checkpointPayload() {
    const obj = {};
    this.mission.objectives.forEach((o) => (obj[o.key] = o.progress));
    return {
      levelKey: this.levelConfig.key,
      sceneKey: this.levelConfig.sceneKey,
      ecoPoints: GameState.ecoPoints,
      ecoHealth: GameState.ecoHealth,
      energy: GameState.energy,
      elapsedTime: GameState.elapsedLevelTime,
      inventory: GameState.inventory,
      selectedTool: GameState.selectedTool,
      objectiveProgress: obj,
      position: { x: this.player ? this.player.x : this.spawn.x, y: this.player ? this.player.y : this.spawn.y },
    };
  }

  _saveCheckpoint() {
    if (this.mission) SaveManager.saveCheckpoint(this._checkpointPayload());
  }

  _restoreCheckpoint() {
    if (!this.resumeRequested) return;
    const cp = SaveManager.loadCheckpoint();
    if (!cp || cp.levelKey !== this.levelConfig.key) return;
    GameState.ecoPoints = cp.ecoPoints || 0;
    GameState.ecoHealth = cp.ecoHealth !== undefined ? cp.ecoHealth : 50;
    GameState.energy = cp.energy !== undefined ? cp.energy : 100;
    GameState.elapsedLevelTime = cp.elapsedTime || 0;
    GameState.inventory = cp.inventory || {};
    GameState.selectedTool = cp.selectedTool || null;
  }

  _restoreMissionProgress() {
    if (!this.resumeRequested) return;
    const cp = SaveManager.loadCheckpoint();
    if (!cp || !cp.objectiveProgress) return;
    Object.entries(cp.objectiveProgress).forEach(([k, v]) => this.mission.setProgress(k, v));
    if (cp.position) {
      const p = this._ensureLand(cp.position.x, cp.position.y);
      this.resumeSpawn = p;
      if (this.player) this.player.setPosition(p.x, p.y);
    }
  }

  // ==================================================================
  // HUD REFRESH
  // ==================================================================
  _refreshHud() {
    if (!this.hud) return;
    this.hud.refreshPoints();
    if (this.healthMgr) this.healthMgr.sync();
    if (this.statsMgr) this.statsMgr.updateHighestHealth();
  }

  // ==================================================================
  // MISSION REWARD
  // ==================================================================
  /**
   * Called when a single objective completes: awards the mission's Eco
   * Point reward and plays a success sound (the popup is shown by the
   * MissionUI, which also listens to the manager events).
   */
  _onMissionComplete(m) {
    this.score.addPoints(m.reward, "mission");
    if (this.hud && this.player) this.hud.floatScore(this.player.x, this.player.y, `+${m.reward}`, "#f2d53f", 22);
    AudioManager.sfx("mission_ok");
    this._refreshHud();
  }

  // ==================================================================
  // INVENTORY TOOL HOTKEYS
  // ==================================================================
  _handleToolHotkeys() {
    const keyIds = ["ONE", "TWO", "THREE", "FOUR"];
    const legacy = { trash: "trash_bag", plant: "tree_seed", rescue: "rescue_kit", clean: "water_purification_kit", report: "communication_device" };
    const tools = [];
    (this.levelConfig.objectives || []).forEach((o) => {
      const t = o.tool || legacy[o.key] || TOOL_FOR_ACTION[o.type];
      if (t && ITEMS[t] && tools.indexOf(t) === -1) tools.push(t);
    });
    for (let i = 0; i < keyIds.length && i < tools.length; i++) {
      if (Phaser.Input.Keyboard.JustDown(this.keys[keyIds[i]])) {
        this._selectTool(tools[i]);
        return;
      }
    }
  }

  /** Select a tool by id (from the number hotkeys). */
  _selectTool(id) {
    const def = ITEMS[id];
    if (!def) return;
    if (!this.inventory.has(id)) {
      this.ui.toast(`You don't have a ${def.name} yet.`, "#ff9a9a");
      AudioManager.sfx("damage");
      return;
    }
    this.inventory.select(id);
    if (this.hud) this.hud.setCurrentTool(this.inventory.selected ? this.inventory.selected.item.name : "");
    AudioManager.sfx("click");
  }

  /** Show a cooldown-limited "you need a tool" message (-5 wrong tool). */
  _needTool(itemId, verb) {
    if (this._toolCooldown) return;
    this._toolCooldown = true;
    this.time.delayedCall(1400, () => (this._toolCooldown = false));
    const def = ITEMS[itemId];
    this.score.addPoints(ACTION_POINTS.wrong_tool, "wrong_tool");
    this.score.resetCombo();
    if (this.hud) this.hud.setCombo(false, 0);
    this.hud.floatScore(this.player.x, this.player.y, `${ACTION_POINTS.wrong_tool}`, "#ff9a9a", 16);
    this.ui.toast(`You need a ${def ? def.name : itemId} to ${verb}. -${-ACTION_POINTS.wrong_tool} points`, "#ff9a9a");
    AudioManager.sfx("damage");
  }

  // ==================================================================
  // PAUSE
  // ==================================================================
  _togglePause() {
    this.isPaused = !this.isPaused;
    AudioManager.sfx("click");
    if (this.isPaused) {
      this.ui.showPauseMenu({
        resume: () => {
          this._togglePause();
        },
        restart: () => {
          SaveManager.clearCheckpoint();
          this.scene.restart();
        },
        howto: () => {
          this.scene.start("Info", { mode: "howtoplay" });
        },
        quit: () => {
          this._saveCheckpoint();
          this.scene.start("MainMenu");
        },
        onSettingsChanged: () => this.ui.large = GameState.settings.largeText ? 1.25 : 1,
      });
    } else {
      this.ui.hidePauseMenu();
    }
  }

  // ==================================================================
  // LEVEL COMPLETE / GAME OVER
  // ==================================================================
  _levelComplete() {
    if (this.levelDone) return;
    this.levelDone = true;
    this.isPaused = true; // freeze the timer during the celebration
    SaveManager.clearCheckpoint();
    AudioManager.sfx("levelup");
    this.physics.pause();

    // Confetti celebration
    const confetti = this.add.particles(0, 0, "confetti_0", {
      x: { min: 0, max: this.scale.width },
      y: -20,
      lifespan: 3000,
      speedY: { min: 120, max: 260 },
      scale: { start: 1, end: 0.6 },
      frequency: 60,
    });
    confetti.setDepth(300);
    this.ui.toast("🎉 ALL MISSIONS COMPLETE!", "#f2d53f", 2500);

    // Mission completion bonus
    this.score.addPoints(100, "mission");
    this.score.bumpStat("levelsCompleted");
    const ratio = this.timeLimit > 0 ? (this.timeLimit - GameState.elapsedLevelTime) / this.timeLimit : 0;
    const extraCtx = typeof this._achievementContext === "function" ? this._achievementContext() : {};
    this.score.checkAchievements({ timeLeftRatio: ratio, ...extraCtx });

    // Level-specific achievements
    if (GameState.completedLevels.includes(this.levelConfig.key)) {
      // (already counted once)
    }

    this.time.delayedCall(1600, () => {
      this.scene.start("LevelComplete", {
        levelKey: this.levelConfig.key,
        points: GameState.ecoPoints,
        timeUsed: Math.round(GameState.elapsedLevelTime),
      });
    });
  }

  _gameOver(reason) {
    if (this.gameOverDone) return;
    this.gameOverDone = true;
    SaveManager.clearCheckpoint();
    AudioManager.sfx("gameover");
    this.cameras.main.fadeOut(600, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start("GameOver", { levelKey: this.levelConfig.key, reason });
    });
  }
}
