/* =====================================================================
   SaveManager
   Persists progress, settings, checkpoints and the local leaderboard to
   localStorage. All reads/writes go through the shared GameState object.
   ===================================================================== */

import GameState from "./GameState.js";

const SAVE_KEY = "eco_adventure_save_v1";
const CHECKPOINT_KEY = "eco_adventure_checkpoint_v1";
const LEADER_KEY = "eco_adventure_leaderboard_v1";
const SCHEMA_VERSION = 2;

export default class SaveManager {
  /** Persist all progression fields of GameState. */
  static save() {
    // Presentation Mode is intentionally non-persistent.
    if (GameState.presentationMode) return;
    try {
      const data = {
        version: SCHEMA_VERSION,
        unlockedLevels: GameState.unlockedLevels,
        completedLevels: GameState.completedLevels,
        quizScores: GameState.quizScores,
        bestScores: GameState.bestScores,
        totalEcoPoints: GameState.totalEcoPoints,
        achievements: GameState.achievements,
        achievementDates: GameState.achievementDates,
        encyclopedia: GameState.encyclopedia,
        gallery: GameState.gallery,
        badges: GameState.badges,
        hasSeenStory: GameState.hasSeenStory,
        bestLevelTime: GameState.bestLevelTime,
        stats: GameState.stats,
        difficulty: GameState.difficulty,
        settings: GameState.settings,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch (e) {
      console.warn("Save failed:", e);
    }
  }

  /** Load saved progression into GameState (safe against missing keys). */
  static load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      for (const key of ["unlockedLevels", "completedLevels", "achievements", "encyclopedia", "gallery", "badges"]) {
        if (Array.isArray(data[key])) {
          GameState[key] = data[key].filter((v) => typeof v === "string");
        }
      }
      for (const key of ["quizScores", "bestScores", "bestLevelTime", "achievementDates"]) {
        if (data[key] && typeof data[key] === "object") GameState[key] = data[key];
      }
      if (typeof data.totalEcoPoints === "number") GameState.totalEcoPoints = data.totalEcoPoints;
      if (typeof data.hasSeenStory === "boolean") GameState.hasSeenStory = data.hasSeenStory;
      if (typeof data.difficulty === "string") GameState.difficulty = data.difficulty;
      if (data.stats && typeof data.stats === "object") {
        for (const k of Object.keys(GameState.stats)) {
          const v = data.stats[k];
          if (typeof v === "number" && isFinite(v)) GameState.stats[k] = v;
        }
      }
      if (data.settings && typeof data.settings === "object") GameState.applySettings(data.settings);
      return true;
    } catch (e) {
      console.warn("Load failed:", e);
      return false;
    }
  }

  static hasSave() {
    try {
      return !!localStorage.getItem(SAVE_KEY);
    } catch (e) {
      return false;
    }
  }

  /** Wipe all progress (used by the "New Game" option). */
  static clearSave() {
    try {
      localStorage.removeItem(SAVE_KEY);
      localStorage.removeItem(CHECKPOINT_KEY);
    } catch (e) {
      /* ignore */
    }
  }

  /** Persist the current checkpoint so "Continue" resumes mid-level. */
  static saveCheckpoint(checkpoint) {
    if (GameState.presentationMode) return;
    try {
      localStorage.setItem(CHECKPOINT_KEY, JSON.stringify(checkpoint));
    } catch (e) {
      /* ignore */
    }
  }

  static loadCheckpoint() {
    try {
      const raw = localStorage.getItem(CHECKPOINT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  static clearCheckpoint() {
    try {
      localStorage.removeItem(CHECKPOINT_KEY);
    } catch (e) {
      /* ignore */
    }
  }

  // ------------------------------------------------------------------
  // Local leaderboard
  // ------------------------------------------------------------------
  static getLeaderboard() {
    try {
      const raw = localStorage.getItem(LEADER_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  /** Add a score entry and return the sorted top-10 list. */
  static addLeaderboardEntry(entry) {
    if (GameState.presentationMode) return SaveManager.getLeaderboard();
    const list = SaveManager.getLeaderboard();
    list.push({
      name: entry.name || "Eco Ranger",
      points: entry.points || 0,
      level: entry.level || "",
      date: new Date().toLocaleDateString(),
    });
    list.sort((a, b) => b.points - a.points);
    const top = list.slice(0, 10);
    try {
      localStorage.setItem(LEADER_KEY, JSON.stringify(top));
    } catch (e) {
      /* ignore */
    }
    return top;
  }
}
