/* =====================================================================
   StatisticsManager
   Tracks the lifetime statistics behind the game (Prompt 9) and records
   level results. All values are stored on the shared GameState.stats /
   GameState.bestLevelTime so they survive saving and are shown on the
   Statistics screen and the level-completion summary.

   Handles:
     - real-time play time accumulation,
     - the highest single-run Eco Health ever achieved,
     - educational sign reads,
     - fastest completion time per level.
   ===================================================================== */

import GameState from "./GameState.js";

export default class StatisticsManager {
  constructor() {
    this.levelKey = null;
  }

  /** Called when a level starts. */
  start(levelConfig) {
    this.levelKey = levelConfig ? levelConfig.key : null;
  }

  /**
   * Accumulate lifetime play time. Call from the scene update loop with
   * the delta in seconds (only while the game is actually playing).
   */
  tick(deltaSeconds) {
    if (!deltaSeconds || deltaSeconds <= 0) return;
    GameState.stats.playTime = (GameState.stats.playTime || 0) + deltaSeconds;
  }

  /** Keep the lifetime "highest Eco Health" up to date. */
  updateHighestHealth() {
    if (GameState.ecoHealth > (GameState.stats.highestHealth || 0)) {
      GameState.stats.highestHealth = GameState.ecoHealth;
    }
  }

  /** Record a sign read (first-time bonus is scored by the scene). */
  recordSignRead() {
    GameState.stats.signsRead = (GameState.stats.signsRead || 0) + 1;
  }

  /** Generic stat bump (proxy for ScoreManager.bumpStat). */
  bumpStat(key, amount = 1) {
    GameState.stats[key] = (GameState.stats[key] || 0) + amount;
  }

  /**
   * Record a finished level: updates the fastest completion time for the
   * current level key (keeps the best one across replays).
   */
  recordLevelResult({ timeUsed }) {
    if (!this.levelKey) return;
    const prev = GameState.bestLevelTime[this.levelKey];
    if (prev === undefined || timeUsed < prev) {
      GameState.bestLevelTime[this.levelKey] = timeUsed;
      GameState.stats.fastest = timeUsed;
    }
  }

  /**
   * A snapshot of the current run, used by the completion screen summary.
   */
  snapshot() {
    return {
      points: GameState.ecoPoints,
      health: GameState.ecoHealth,
      timeUsed: Math.round(GameState.elapsedLevelTime || 0),
      treesPlanted: GameState.stats.treesPlanted || 0,
      itemsRecycled: GameState.stats.itemsRecycled || 0,
      animalsRescued: GameState.stats.animalsRescued || 0,
      signsRead: GameState.stats.signsRead || 0,
    };
  }

  /** Lifetime totals for the Statistics screen. */
  lifetime() {
    return {
      totalEcoPoints: GameState.totalEcoPoints || 0,
      treesPlanted: GameState.stats.treesPlanted || 0,
      itemsRecycled: GameState.stats.itemsRecycled || 0,
      animalsRescued: GameState.stats.animalsRescued || 0,
      signsRead: GameState.stats.signsRead || 0,
      playTime: GameState.stats.playTime || 0,
      levelsCompleted: GameState.stats.levelsCompleted || 0,
      highestHealth: GameState.stats.highestHealth || 0,
    };
  }
}
