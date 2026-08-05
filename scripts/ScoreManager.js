/* =====================================================================
   ScoreManager
   Central place for every gameplay action that changes score, health,
   energy, statistics or unlocks achievements. It mutates the shared
   GameState and notifies the HUD through a callback.

   Award table (points, Prompt 9):
     Collect trash     +10
     Recycle item      +15
     Plant             +20
     Clean water       +30
     Rescue animal     +30
     Stop mining       +25
     Remove invader    +15
     Read a sign       +5  (first time only, scored by the scene)
     Complete mission  +100
     Wrong action      -10
     Wrong tool        -5
     Destroy a tree    -20
   Points can never go below zero.
   ===================================================================== */

import GameState from "./GameState.js";
import SaveManager from "./SaveManager.js";
import AudioManager from "./AudioManager.js";
import { ACHIEVEMENTS, clamp } from "./Utilities.js";

export const ACTION_POINTS = {
  collect: 10,
  recycle: 15,
  plant: 20,
  clean: 30,
  rescue: 30,
  stop: 25,
  remove: 15,
  report: 50,
  repair: 25,
  erosion: 25,
  observe: 10,
  sign: 5,
  mission: 100,
  wrong: -10,
  wrong_tool: -5,
  destroy: -20,
};

// Optional combo mechanic: after 3 consecutive good actions the next ones
// score ×2 with a flat +20 bonus until the chain resets (wrong action or
// a short period of inactivity).
export const COMBO_THRESHOLD = 3;
export const COMBO_BONUS = 20;
export const COMBO_WINDOW_MS = 6000;

export default class ScoreManager {
  /**
   * @param {object} opts { onUpdate: ()=>void }
   */
  constructor(opts = {}) {
    this.onUpdate = opts.onUpdate || null;
    this.combo = 0;
    this.comboActive = false;
    this._lastGoodAt = 0;
  }

  _changed() {
    if (this.onUpdate) this.onUpdate();
  }

  /** Add (or subtract) eco points, respecting the difficulty bonus. */
  addPoints(raw, reason = "", opts = {}) {
    const bonus = GameState.difficulty === "easy" ? 1 : GameState.difficulty === "medium" ? 1.25 : 1.5;
    let total = Math.round(raw * bonus);
    if (opts.x2) total *= 2;
    GameState.ecoPoints += total;
    GameState.totalEcoPoints += total;
    // Eco points never go negative.
    GameState.ecoPoints = Math.max(0, GameState.ecoPoints);
    GameState.totalEcoPoints = Math.max(0, GameState.totalEcoPoints);
    this._changed();
    return total;
  }

  // ------------------------------------------------------------------
  // Combo (optional ×2 chain)
  // ------------------------------------------------------------------

  /**
   * Register a good action and update the combo chain.
   * @returns {{combo:number, active:boolean, bonus:number}}
   */
  goodAction() {
    const now = Date.now();
    if (now - this._lastGoodAt > COMBO_WINDOW_MS) this.combo = 0;
    this._lastGoodAt = now;
    this.combo += 1;
    this.comboActive = this.combo >= COMBO_THRESHOLD;
    return { combo: this.combo, active: this.comboActive, bonus: this.comboActive ? COMBO_BONUS : 0 };
  }

  /** Break the combo chain (wrong action / inactivity). */
  resetCombo() {
    this.combo = 0;
    this.comboActive = false;
  }

  isComboActive() {
    return this.comboActive;
  }

  /**
   * Score a good eco action with combo support baked in.
   * @returns {{awarded:number, combo:number, active:boolean, bonus:number}}
   */
  awardGoodAction(basePoints, reason = "") {
    const ga = this.goodAction();
    const awarded = this.addPoints(basePoints + (ga.active ? ga.bonus : 0), reason, { x2: ga.active });
    return { awarded, combo: ga.combo, active: ga.active, bonus: ga.bonus };
  }

  changeHealth(delta) {
    GameState.ecoHealth = clamp(GameState.ecoHealth + delta, 0, GameState.maxEcoHealth);
    this._changed();
    return GameState.ecoHealth;
  }

  changeEnergy(delta) {
    GameState.energy = clamp(GameState.energy + delta, 0, GameState.maxEnergy);
    this._changed();
    return GameState.energy;
  }

  // ------------------------------------------------------------------
  // Statistics (for achievements / encyclopedia)
  // ------------------------------------------------------------------
  bumpStat(key, amount = 1) {
    GameState.stats[key] = (GameState.stats[key] || 0) + amount;
  }

  // ------------------------------------------------------------------
  // Achievements
  // ------------------------------------------------------------------
  unlockAchievement(id) {
    if (GameState.achievements.includes(id)) return;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return;
    GameState.achievements.push(id);
    if (!GameState.achievementDates[id]) {
      const d = new Date();
      const pad = (n) => String(n).padStart(2, "0");
      GameState.achievementDates[id] = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    }
    AudioManager.sfx("achievement");
    // Toast notification is raised by the scene via a callback.
    if (this.onAchievement) this.onAchievement(def);
    SaveManager.save();
  }

  /**
   * Evaluate all achievements. Pass optional context like
   * { timeLeftRatio, quizPercent } for level-completion checks.
   */
  checkAchievements(ctx = {}) {
    const s = GameState.stats;
    const allLevelsDone = GameState.completedLevels.length >= 5;

    if (allLevelsDone) this.unlockAchievement("ecoranger");
    if (s.treesPlanted >= 50) this.unlockAchievement("plant_50");
    if (s.animalsRescued >= 10) this.unlockAchievement("rescue_10");
    if (s.itemsRecycled >= 100) this.unlockAchievement("recycle_100");
    if (ctx.quizPercent === 100) this.unlockAchievement("perfect_quiz");
    if (ctx.timeLeftRatio !== undefined && ctx.timeLeftRatio > 0.6) this.unlockAchievement("speedster");
    if (ctx.minesStopped >= 3) this.unlockAchievement("mine_stopper");
    if (ctx.slopesStabilized >= 6) this.unlockAchievement("slope_guardian");

    // Per-level achievements
    if (GameState.completedLevels.includes("forest")) this.unlockAchievement("first_forest");
    if (GameState.completedLevels.includes("ocean")) this.unlockAchievement("blue_ocean");
    if (GameState.completedLevels.includes("grassland")) this.unlockAchievement("golden_grass");
    if (GameState.completedLevels.includes("wetland")) this.unlockAchievement("marsh_guardian");
    if (GameState.completedLevels.includes("mountain")) this.unlockAchievement("peak_protector");
  }

  /** Unlock encyclopedia entries when conditions are met. */
  unlockEncyclopedia(id) {
    if (GameState.encyclopedia.includes(id)) return;
    GameState.encyclopedia.push(id);
    SaveManager.save();
  }

  unlockGallery(id) {
    if (GameState.gallery.includes(id)) return;
    GameState.gallery.push(id);
    SaveManager.save();
  }

  earnBadge(id) {
    if (GameState.badges.includes(id)) return;
    GameState.badges.push(id);
    SaveManager.save();
  }
}
