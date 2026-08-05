/* =====================================================================
   smoke.js
   Lightweight runtime smoke test for the non-Phaser modules. Verifies
   level configs, quiz banks, mission/inventory/score logic and save data
   integrity. Run with:  node scripts/smoke.js
   ===================================================================== */

import {
  LEVELS,
  QUIZ_BANK,
  FACTS,
  DIFFICULTIES,
  ENCYCLOPEDIA,
  ACHIEVEMENTS,
  shuffle,
  formatTime,
  mulberry32,
} from "./Utilities.js";
import GameState from "./GameState.js";
import Mission from "./Mission.js";
import MissionManager from "./MissionManager.js";
import Inventory from "./Inventory.js";
import InventoryManager from "./InventoryManager.js";
import { ITEMS, TOOL_FOR_ACTION } from "./Item.js";
import { SIGNBOARDS, getSignboard, splitIntoLines } from "./InteractiveContent.js";
import ScoreManager, { ACTION_POINTS, COMBO_BONUS } from "./ScoreManager.js";
import EcosystemHealthManager from "./EcosystemHealthManager.js";
import StatisticsManager from "./StatisticsManager.js";

// Minimal localStorage stub (SaveManager reads it via GameState-less path).
globalThis.localStorage = {
  _d: {},
  getItem(k) {
    return this._d[k] || null;
  },
  setItem(k, v) {
    this._d[k] = String(v);
  },
  removeItem(k) {
    delete this._d[k];
  },
};

let failures = 0;
const ok = (cond, msg) => {
  if (cond) console.log(`  ok  ${msg}`);
  else {
    failures++;
    console.log(`FAIL  ${msg}`);
  }
};

console.log("[1] Level configs");
for (const lvl of LEVELS) {
  ok(Array.isArray(lvl.objectives) && lvl.objectives.length >= 2, `${lvl.key}: objectives`);
  ok(Array.isArray(lvl.enemies) && lvl.enemies.length, `${lvl.key}: enemies`);
  ok(typeof lvl.world.w === "number" && typeof lvl.world.h === "number", `${lvl.key}: world size`);
  for (const o of lvl.objectives) {
    ok(["collect", "plant", "rescue", "clean", "remove", "stop", "report", "repair", "erosion"].includes(o.type), `${lvl.key}.${o.key}: valid type`);
    ok(typeof o.baseTarget === "number" && o.baseTarget > 0, `${lvl.key}.${o.key}: baseTarget`);
  }
}

console.log("[2] Quiz banks");
for (const key of LEVELS.map((l) => l.key)) {
  ok(QUIZ_BANK[key] && QUIZ_BANK[key].length >= 5, `${key}: >=5 questions`);
  for (const q of QUIZ_BANK[key]) {
    ok(q.options.length === 4, `${key}: 4 options`);
    ok(typeof q.answer === "number" && q.answer >= 0 && q.answer < 4, `${key}: valid answer index`);
    ok(typeof q.explain === "string" && q.explain.length > 0, `${key}: explanation`);
  }
}
ok(FACTS.length >= 10, "facts list");

console.log("[3] Difficulty scaling");
for (const d of Object.values(DIFFICULTIES)) {
  ok(d.time > 0 && d.targetMult >= 1 && d.hazardDamage > 0, `${d.label} config`);
}

console.log("[4] MissionManager");
GameState.currentLevel = LEVELS[0];
const mm = new MissionManager(LEVELS[0], 1.5);
ok(mm.objectives[0].target === Math.round(LEVELS[0].objectives[0].baseTarget * 1.5), "target scaling");
ok(mm.objectives[0].id === "trash" && mm.objectives[0].reward > 0, "mission fields (id/reward)");
ok(mm.objectives[0].title && mm.objectives[0].type === "collect", "mission fields (title/type)");
for (let i = 0; i < mm.objectives[0].target; i++) mm.updateProgress("trash");
ok(mm.objectives[0].done, "trash objective completes");
ok(mm.getPercent() > 0 && mm.getPercent() < 100, "percent partial");
mm.setProgress("plant", 999);
ok(mm.objectives[1].done, "setProgress clamps & completes");

// Mission class: single objective lifecycle
const single = new Mission(LEVELS[0].objectives[0], 1);
ok(single.add() === false && single.progress === 1, "Mission.add advances");
ok(single.getPercent() > 0, "Mission.getPercent");

// all-complete event fires when every objective is finished
let allFired = false;
const mm2 = new MissionManager(LEVELS[0], 1);
mm2.on("all-complete", () => (allFired = true));
mm2.objectives.forEach((o) => mm2.setProgress(o.key, o.target + 99));
ok(allFired, "all-complete event fires");
ok(mm2.toCheckpointData().trash === mm2.objectives[0].target, "checkpoint serialization");

console.log("[5] Inventory");
const inv = new Inventory();
inv.add("plastic", 3);
ok(inv.count("plastic") === 3, "add");
ok(inv.has("plastic", 2), "has");
ok(inv.remove("plastic", 2) === true && inv.count("plastic") === 1, "remove");
ok(inv.remove("plastic", 5) === false, "cannot over-remove");
ok(inv.size === 1, "size");

console.log("[5b] InventoryManager & Item registry");
GameState.resetRun();
const im = new InventoryManager();
ok(im.size === 0 && im.list().length === 0, "empty inventory");
ok(im.add("tree_seed", 3) === true, "add known item");
ok(im.add("ghost_item", 1) === false, "reject unknown item");
ok(im.count("tree_seed") === 3 && im.has("tree_seed", 2), "count/has");
ok(im.remove("tree_seed", 1) === true && im.count("tree_seed") === 2, "remove");
ok(im.remove("tree_seed", 99) === false, "cannot over-remove");
let changeEvents = 0;
let selectEvents = 0;
im.on("change", () => changeEvents++);
im.on("select", () => selectEvents++);
im.add("eco_coin", 1);
ok(changeEvents === 1, "change event fires");
ok(im.select("eco_coin") === true, "select tool");
ok(GameState.selectedTool === "eco_coin" && selectEvents === 1, "selectedTool persisted");
ok(im.selected && im.selected.id === "eco_coin", "selected getter");
ok(im.select("water_bucket") === false, "cannot select missing item");
ok(im.remove("eco_coin", 1) === true && GameState.selectedTool === null, "select cleared when depleted");
// Item metadata integrity
for (const [id, def] of Object.entries(ITEMS)) {
  ok(def.name && def.icon && def.description && def.purpose, `item meta: ${id}`);
  ok(typeof def.consumable === "boolean", `item consumable flag: ${id}`);
}
ok(TOOL_FOR_ACTION.plant === "tree_seed" && TOOL_FOR_ACTION.rescue === "rescue_kit", "tool gating map");
// grantStartingTools based on forest objectives (trash/plant/rescue)
GameState.resetRun();
const im2 = new InventoryManager();
im2.grantStartingTools(LEVELS[0]);
ok(im2.count("trash_bag") === 1, "trash bag granted for trash level");
ok(im2.count("tree_seed") >= 5, "tree seeds granted for plant level");
ok(im2.count("rescue_kit") >= 3, "rescue kit granted for rescue level");
ok(GameState.selectedTool === "trash_bag", "auto-selects first tool");
// grantStartingTools based on grassland objectives (remove/plant/rescue/repair)
GameState.resetRun();
const im3 = new InventoryManager();
im3.grantStartingTools(LEVELS.find((l) => l.key === "grassland"));
ok(im3.count("native_plant_kit") >= 8, "native plant kit granted for grassland plant level");
ok(im3.count("habitat_repair_kit") >= 9, "habitat repair kit covers rescue + repair targets");
ok(im3.count("binoculars") === 1, "binoculars granted via bonusTools");
// grantStartingTools based on wetland objectives (clean/plant/rescue/trash)
GameState.resetRun();
const im4 = new InventoryManager();
im4.grantStartingTools(LEVELS.find((l) => l.key === "wetland"));
ok(im4.count("water_purification_kit") >= 6, "water purification kit granted for wetland clean level");
ok(im4.count("aquatic_plant_kit") >= 8, "aquatic plant kit granted for wetland plant level");
ok(im4.count("rescue_kit") >= 6, "rescue kit granted for wetland rescue level");
ok(im4.count("wildlife_observation_camera") === 1, "wildlife camera granted via bonusTools");

console.log("[5c] InteractiveContent (signboards & text helpers)");
ok(getSignboard("forests") !== null && getSignboard("recycling") !== null, "known topics resolve");
ok(getSignboard("nope") === null, "unknown topic is null (safe)");
for (const [topic, sb] of Object.entries(SIGNBOARDS)) {
  ok(typeof sb.title === "string" && sb.title.length > 0, `${topic}: title`);
  ok(Array.isArray(sb.lines) && sb.lines.length >= 2, `${topic}: lines`);
  for (const line of sb.lines) ok(typeof line === "string" && line.length > 10, `${topic}: line text`);
}
const wrapped = splitIntoLines("one two three four five six", 8);
ok(wrapped.length > 1 && wrapped.every((l) => l.length <= 8), "splitIntoLines respects maxChars");
ok(splitIntoLines("")[0] === "", "splitIntoLines handles empty input");
ok(Array.isArray(splitIntoLines("a".repeat(300), 20)) && splitIntoLines("a".repeat(300), 20).length > 1, "splitIntoLines long text");

console.log("[6] ScoreManager (pure parts)");
GameState.resetRun();
const sm = new ScoreManager();
ok(GameState.ecoHealth === 50, "fresh level starts at 50% health");
sm.addPoints(100);
ok(GameState.ecoPoints === 100, "addPoints base");
sm.changeHealth(-30);
ok(GameState.ecoHealth === 20, "health damage from 50");
sm.changeHealth(500);
ok(GameState.ecoHealth === 100, "health clamped");
sm.changeEnergy(-1000);
ok(GameState.energy === 0, "energy clamped");
sm.bumpStat("treesPlanted", 5);
ok(GameState.stats.treesPlanted === 5, "stats");
// Never-negative points
GameState.resetRun();
sm.addPoints(-100);
ok(GameState.ecoPoints === 0 && GameState.totalEcoPoints === 0, "points clamped at 0");
// Award table (Prompt 9)
ok(ACTION_POINTS.collect === 10 && ACTION_POINTS.recycle === 15 && ACTION_POINTS.plant === 20, "award table: collect/recycle/plant");
ok(ACTION_POINTS.clean === 30 && ACTION_POINTS.rescue === 30 && ACTION_POINTS.stop === 25, "award table: clean/rescue/stop");
ok(ACTION_POINTS.remove === 15 && ACTION_POINTS.sign === 5 && ACTION_POINTS.mission === 100, "award table: remove/sign/mission");
ok(ACTION_POINTS.wrong === -10 && ACTION_POINTS.wrong_tool === -5 && ACTION_POINTS.destroy === -20, "penalty values");
// Combo chain (Date.now-based window, calls are instantaneous here)
GameState.resetRun();
const sm2 = new ScoreManager();
const c1 = sm2.awardGoodAction(ACTION_POINTS.collect, "collect");
ok(c1.awarded === 10 && c1.combo === 1 && c1.active === false, "combo step 1");
sm2.awardGoodAction(ACTION_POINTS.plant, "plant");
const c3 = sm2.awardGoodAction(ACTION_POINTS.rescue, "rescue");
ok(c3.combo === 3 && c3.active === true, "combo activates at 3");
ok(c3.awarded === (ACTION_POINTS.rescue + COMBO_BONUS) * 2, "combo awards (base+20) x2");
sm2.resetCombo();
ok(!sm2.isComboActive() && sm2.combo === 0, "resetCombo clears chain");
GameState.resetRun();

console.log("[6b] Ecosystem Health Manager (Prompt 9)");
const ehm = new EcosystemHealthManager();
ok(ehm.startValue === 50, "default start 50%");
ehm.reset();
ok(GameState.ecoHealth === 50, "reset sets 50%");
let milestones = [];
let fullFired = 0;
let tiers = [];
ehm.on("milestone", (p) => milestones.push(p));
ehm.on("full", () => fullFired++);
ehm.on("tier", (k) => tiers.push(k));
ehm.restore(30);
ok(GameState.ecoHealth === 30, "restore(30) applies checkpoint value");
ok(ehm.percent === 30 && ehm.tier === "red", "30% is red tier");
GameState.ecoHealth = 75;
ehm.sync();
ok(milestones.includes(75), "milestone 75 fires on recovery");
GameState.ecoHealth = 100;
ehm.sync();
ok(milestones.includes(100), "milestone 100 fires");
ok(fullFired === 1, "full event fires exactly once");
ok(tiers.includes("green"), "green tier emitted");
GameState.ecoHealth = 80;
ehm.sync();
ok(milestones.filter((m) => m === 100).length === 1, "milestones not re-fired");
GameState.ecoHealth = 30;
ehm.sync();
ok(ehm.tier === "red", "back to red tier");
GameState.resetRun();

console.log("[6c] StatisticsManager (Prompt 9)");
GameState.currentLevel = LEVELS[0];
const stm = new StatisticsManager();
stm.start(LEVELS[0]);
ok(GameState.stats.playTime === 0, "play time starts at 0");
stm.tick(61);
ok(GameState.stats.playTime === 61, "tick accumulates play time");
stm.tick(-5);
ok(GameState.stats.playTime === 61, "negative delta ignored");
GameState.ecoHealth = 80;
stm.updateHighestHealth();
ok(GameState.stats.highestHealth === 80, "highest health tracked");
stm.recordSignRead();
ok(GameState.stats.signsRead === 1, "sign read counted");
stm.recordLevelResult({ timeUsed: 95 });
ok(GameState.bestLevelTime.forest === 95 && GameState.stats.fastest === 95, "first result recorded");
stm.recordLevelResult({ timeUsed: 70 });
ok(GameState.bestLevelTime.forest === 70 && GameState.stats.fastest === 70, "faster result replaces best");
stm.recordLevelResult({ timeUsed: 120 });
ok(GameState.bestLevelTime.forest === 70, "slower result keeps best");
const snap = stm.snapshot();
ok(snap.health === 80 && snap.timeUsed === 0, "snapshot reflects current run");
ok(stm.lifetime().highestHealth === 80, "lifetime() exposes totals");
GameState.resetRun();

console.log("[7] Helpers");
ok(shuffle([1, 2, 3]).length === 3, "shuffle");
ok(formatTime(65) === "01:05", "formatTime");
const rng = mulberry32(42);
const a = rng();
ok(a >= 0 && a < 1 && rng() !== a, "seeded rng deterministic");

console.log("[8] Encyclopedia / achievements integrity");
for (const e of ENCYCLOPEDIA) ok(typeof e.text === "string" && e.text.length > 10, `encyclopedia: ${e.id}`);
for (const ac of ACHIEVEMENTS) ok(ac.id && ac.name, `achievement: ${ac.id}`);

console.log(failures === 0 ? "\nAll smoke tests passed." : `\n${failures} failure(s).`);
process.exit(failures === 0 ? 0 : 1);
