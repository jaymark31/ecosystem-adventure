/* =====================================================================
   EcosystemHealthManager
   Gameplay logic for the Eco Health system (Prompt 9). Health always
   lives in GameState.ecoHealth (0-100) so checkpoints, the score hub and
   the completion scene keep using the same single source of truth.

   This manager adds the layer on top:
     - levels start at 50% health (not full),
     - the health value is mapped to a colour tier
       (Red 0-39% / Yellow 40-69% / Green 70-100%),
     - milestone events fire when health is restored through
       25 / 50 / 75 / 100%,
     - a one-time "full" celebration event when 100% is reached.

   Events (subscribe with .on()):
     "tier"       (tierKey, tierInfo)   colour tier changed
     "milestone"  (percent)             25 / 50 / 75 / 100 reached
     "full"       ()                    Eco Health reached 100%
   ===================================================================== */

import GameState from "./GameState.js";
import { clamp } from "./Utilities.js";

export const HEALTH_TIERS = {
  red: { min: 0, max: 39, color: 0xd94f4f, label: "Critical" },
  yellow: { min: 40, max: 69, color: 0xf2d53f, label: "At Risk" },
  green: { min: 70, max: 100, color: 0x7cc98a, label: "Thriving" },
};

export const HEALTH_MILESTONES = [25, 50, 75, 100];

export default class EcosystemHealthManager {
  /**
   * @param {object} opts { start = 50 }
   */
  constructor(opts = {}) {
    this.start = opts.start !== undefined ? opts.start : 50;
    this._listeners = {};
    this._reachedMilestones = new Set();
    this._fullCelebrated = false;
    this._tier = null;
  }

  /** Start health (per Prompt 9, 50% unless overridden). */
  get startValue() {
    return this.start;
  }

  /** Begin a fresh level: set health to the starting value and clear flags. */
  reset() {
    GameState.ecoHealth = clamp(this.start, 0, GameState.maxEcoHealth);
    this._reachedMilestones = new Set();
    this._fullCelebrated = false;
    this._tier = null;
    // Milestones at or below the starting health are already "reached" so
    // only real recovery milestones (e.g. 75%, 100%) notify the player.
    HEALTH_MILESTONES.forEach((m) => {
      if (GameState.ecoHealth >= m) this._reachedMilestones.add(m);
    });
    this.sync();
    return GameState.ecoHealth;
  }

  /**
   * Restore health from a checkpoint value (Continue flow). Same as reset()
   * but seeds GameState.ecoHealth from the saved value instead of the
   * starting value.
   */
  restore(value) {
    GameState.ecoHealth = clamp(value !== undefined ? value : this.start, 0, GameState.maxEcoHealth);
    this._reachedMilestones = new Set();
    this._fullCelebrated = false;
    this._tier = null;
    HEALTH_MILESTONES.forEach((m) => {
      if (GameState.ecoHealth >= m) this._reachedMilestones.add(m);
    });
    this.sync();
    return GameState.ecoHealth;
  }

  /** Current health value (0-100). */
  get value() {
    return GameState.ecoHealth;
  }

  /** Health as a percentage of the maximum. */
  get percent() {
    return Math.round((GameState.ecoHealth / GameState.maxEcoHealth) * 100);
  }

  /** Tier key for the current health: "red" | "yellow" | "green". */
  get tier() {
    const p = this.percent;
    if (p >= HEALTH_TIERS.green.min) return "green";
    if (p >= HEALTH_TIERS.yellow.min) return "yellow";
    return "red";
  }

  get tierInfo() {
    return HEALTH_TIERS[this.tier];
  }

  /** Colour (hex) for the current health tier. */
  tierColor() {
    return HEALTH_TIERS[this.tier].color;
  }

  /**
   * Evaluate the current health and emit any tier/milestone/full events.
   * Call this whenever GameState.ecoHealth changes (the scene wires it to
   * the ScoreManager update hook).
   */
  sync() {
    const pct = this.percent;
    const tier = this.tier;
    if (tier !== this._tier) {
      this._tier = tier;
      this._emit("tier", tier, HEALTH_TIERS[tier]);
    }
    for (const m of HEALTH_MILESTONES) {
      if (pct >= m && !this._reachedMilestones.has(m)) {
        this._reachedMilestones.add(m);
        this._emit("milestone", m);
      }
    }
    if (pct >= 100 && !this._fullCelebrated) {
      this._fullCelebrated = true;
      this._emit("full");
    }
    return pct;
  }

  // ------------------------------------------------------------------
  // Tiny event emitter
  // ------------------------------------------------------------------
  on(event, fn) {
    if (!this._listeners[event]) this._listeners[event] = [];
    this._listeners[event].push(fn);
    return () => {
      const arr = this._listeners[event];
      if (!arr) return;
      const i = arr.indexOf(fn);
      if (i >= 0) arr.splice(i, 1);
    };
  }

  _emit(event, ...args) {
    (this._listeners[event] || []).slice().forEach((fn) => fn(...args));
  }
}
