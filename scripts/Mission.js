/* =====================================================================
   Mission
   Represents ONE objective inside a level. It tracks its own progress
   toward a required amount and holds the reward (Eco Points) earned when
   completed. Each level defines its own mission list; the MissionManager
   drives these instances and never hardcodes level-specific logic.
   ===================================================================== */

export default class Mission {
  /**
   * @param {object} def        Mission definition from the level config:
   *   { key, title?, label, description?, type, icon?, baseTarget|target,
   *     points?, reward? }
   * @param {number} targetMult Difficulty multiplier applied to the target.
   */
  constructor(def, targetMult = 1) {
    const required = Math.max(1, Math.round((def.baseTarget ?? def.target ?? 1) * targetMult));

    this.id = def.key; // unique id within the level
    this.key = def.key; // alias so scene handlers can find it
    this.title = def.title || def.label || def.key; // full mission title
    this.label = def.label || def.title || this.title; // short panel label
    this.description = def.description || def.label || ""; // longer text
    this.type = def.type || "collect"; // collect|plant|rescue|clean|remove|stop|reach|talk|quiz
    this.icon = def.icon || "sparkle";
    this.required = required; // how many actions are needed
    this.target = required; // alias used by shared spawn code
    this.reward = def.reward ?? 100; // Eco Points awarded on completion
    this.points = def.points ?? 0; // per-action points (informational)
    this.progress = 0; // current progress
    this.done = false; // completion status
  }

  /**
   * Advance progress. Returns true when this crosses the required amount.
   * @param {number} amount
   */
  add(amount = 1) {
    if (this.done) return false;
    this.progress = Math.min(this.required, this.progress + amount);
    if (this.progress >= this.required) {
      this.done = true;
      return true;
    }
    return false;
  }

  /**
   * Restore saved progress (used when resuming a checkpoint).
   * @param {number} value
   */
  setProgress(value) {
    this.progress = Math.min(this.required, Math.max(0, value));
    if (this.progress >= this.required) this.done = true;
  }

  /** Percentage of this single mission completed (0-100). */
  getPercent() {
    if (!this.required) return this.done ? 100 : 0;
    return Math.round((Math.min(this.progress, this.required) / this.required) * 100);
  }
}
