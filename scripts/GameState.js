/* =====================================================================
   GameState
   A single shared state object used by every scene and manager. It holds
   the persistent (save-able) progress plus ephemeral run data.

   The object is intentionally a plain singleton module so scenes can
   import it without prop drilling through the Phaser scene graph.
   ===================================================================== */

const GameState = {
  // ----- Persistent progress (written to localStorage) ----------------
  unlockedLevels: ["forest"], // keys of levels the player may enter
  completedLevels: [], // keys fully completed (mission + quiz)
  quizScores: {}, // levelKey -> percentage (0-100)
  bestScores: {}, // levelKey -> highest eco points for that level
  totalEcoPoints: 0, // lifetime points earned (for leaderboard / stats)
  achievements: [], // achievement ids unlocked
  achievementDates: {}, // achievement id -> unlock date string (yyyy-mm-dd)
  encyclopedia: [], // encyclopedia entry ids unlocked
  gallery: [], // gallery photo ids unlocked
  badges: [], // eco badge ids earned
  hasSeenStory: false,
  bestLevelTime: {}, // levelKey -> fastest completion seconds
  stats: {
    treesPlanted: 0,
    animalsRescued: 0,
    itemsRecycled: 0,
    levelsCompleted: 0,
    quizzesPassed: 0,
    perfectQuizzes: 0,
    fastest: false,
    signsRead: 0, // lifetime number of educational signs read
    playTime: 0, // lifetime seconds played inside levels
    highestHealth: 0, // highest single-run Eco Health achieved
  },

  // ----- Settings (persisted) -----------------------------------------
  settings: {
    masterVolume: 1, // master gain 0-1 (multiplied over all audio)
    music: 0.55, // background music volume 0-1
    sfx: 0.8, // sound effects volume 0-1
    fullscreen: false,
    largeText: false,
    highContrast: false,
    colorBlind: false, // colorblind-friendly palette + labels
    reducedMotion: false, // reduce camera shake / particles
    subtitles: false, // show text captions for audio cues
    graphicsQuality: "high", // "low" | "medium" | "high"
    graphicsAuto: true, // true until the player picks a quality manually
    tutorial: true,
  },

  // ----- Ephemeral run data (not persisted, reset on new run) ---------
  currentLevel: null, // level config of the level being played
  touch: false, // device capability flag (set by TouchControls at boot)
  ecoPoints: 0, // points earned in the current level
  ecoHealth: 50, // Eco Health 0-100 (levels start at 50%)
  maxEcoHealth: 100,
  energy: 100, // Energy 0-100 (spent running)
  maxEnergy: 100,
  elapsedLevelTime: 0,
  difficulty: "easy",
  inventory: {},
  selectedTool: null, // id of the active inventory tool
  checkpoint: null, // { levelKey, objectiveProgress, position, ... }
  presentationMode: false, // True in Presentation Mode (never persisted)

  /**
   * Reset all ephemeral run data for a fresh level.
   */
  resetRun() {
    this.ecoPoints = 0;
    this.ecoHealth = 50;
    this.energy = 100;
    this.elapsedLevelTime = 0;
    this.inventory = {};
    this.selectedTool = null;
    this.checkpoint = null;
  },

  /**
   * Wipe all persistent progress (used by "Start Over").
   */
  resetProgress() {
    this.unlockedLevels = ["forest"];
    this.completedLevels = [];
    this.quizScores = {};
    this.bestScores = {};
    this.totalEcoPoints = 0;
    this.achievements = [];
    this.achievementDates = {};
    this.encyclopedia = [];
    this.gallery = [];
    this.badges = [];
    this.hasSeenStory = false;
    this.bestLevelTime = {};
    this.stats = {
      treesPlanted: 0,
      animalsRescued: 0,
      itemsRecycled: 0,
      levelsCompleted: 0,
      quizzesPassed: 0,
      perfectQuizzes: 0,
      fastest: false,
      signsRead: 0,
      playTime: 0,
      highestHealth: 0,
    };
    this.resetRun();
  },

  /**
   * Merge partial settings over the defaults (used on load / user edits).
   * Unknown or malformed keys are ignored so a corrupted save can never
   * inject junk values into the game.
   * @param {object} next
   */
  applySettings(next) {
    const allowed = new Set(Object.keys(this.settings));
    const volumes = new Set(["masterVolume", "music", "sfx"]);
    for (const key of Object.keys(next || {})) {
      if (!allowed.has(key)) continue;
      const val = next[key];
      if (volumes.has(key)) {
        if (typeof val === "number" && isFinite(val)) this.settings[key] = Math.min(1, Math.max(0, val));
      } else if (key === "graphicsQuality") {
        if (["low", "medium", "high"].includes(val)) this.settings[key] = val;
      } else if (typeof val === "boolean") {
        this.settings[key] = val;
      }
    }
    return this.settings;
  },
};

export default GameState;
