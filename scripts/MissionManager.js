/* =====================================================================
   MissionManager
   Loads a level's mission list, tracks progress in real time, notifies
   listeners of every change and detects when all missions are complete.
   All mission logic lives here so scenes only wire callbacks. The module
   is fully reusable: each level simply provides its own objectives list.

   Events (subscribe with .on()):
     "progress"         (mission, { amount, completedNow })
     "mission-complete" (mission)
     "all-complete"     ()
   ===================================================================== */

import Mission from "./Mission.js";

export default class MissionManager {
  /**
   * @param {object} levelConfig The LEVELS entry (has an objectives list).
   * @param {number} targetMult  Difficulty multiplier for objective targets.
   */
  constructor(levelConfig, targetMult = 1) {
    this._listeners = {};
    this.missions = [];
    this.completed = false;
    this.load(levelConfig, targetMult);
  }

  /** (Re)load the mission list for a level. */
  load(levelConfig, targetMult = 1) {
    this.missions = (levelConfig.objectives || []).map((def) => new Mission(def, targetMult));
    this.completed = false;
    return this;
  }

  /** Compatibility alias used by shared spawn/HUD code. */
  get objectives() {
    return this.missions;
  }

  byKey(key) {
    return this.missions.find((m) => m.key === key) || null;
  }

  /**
   * Advance a mission's progress and emit the relevant events so the UI
   * and scene can react immediately (no manual refreshes needed).
   * @returns {Mission|null} the updated mission (null if unknown/done).
   */
  updateProgress(key, amount = 1) {
    const m = this.byKey(key);
    if (!m || m.done) return m;
    const completedNow = m.add(amount);
    this._emit("progress", m, { amount, completedNow });
    if (completedNow) this._emit("mission-complete", m);
    this._checkAll();
    return m;
  }

  /**
   * Restore saved progress (checkpoint resume). Silent except that it can
   * still trigger "all-complete" if the checkpoint already finished every
   * mission (awards are NOT re-issued for restored missions).
   */
  setProgress(key, value) {
    const m = this.byKey(key);
    if (!m) return;
    m.setProgress(value);
    this._checkAll();
  }

  _checkAll() {
    if (!this.completed && this.missions.length && this.missions.every((m) => m.done)) {
      this.completed = true;
      this._emit("all-complete");
    }
  }

  /** Overall level progress percentage (0-100). */
  getPercent() {
    const total = this.missions.reduce((a, m) => a + m.required, 0);
    if (!total) return 0;
    const done = this.missions.reduce((a, m) => a + Math.min(m.progress, m.required), 0);
    return Math.round((done / total) * 100);
  }

  /** First mission not yet complete (or the last one, when all are done). */
  get currentObjective() {
    return this.missions.find((m) => !m.done) || this.missions[this.missions.length - 1] || null;
  }

  // ------------------------------------------------------------------
  // Checkpoint persistence helpers
  // ------------------------------------------------------------------

  /** { missionKey: progress } — all that is needed to resume a level. */
  toCheckpointData() {
    const data = {};
    this.missions.forEach((m) => (data[m.key] = m.progress));
    return data;
  }

  restoreCheckpointData(data) {
    if (!data) return;
    Object.entries(data).forEach(([k, v]) => this.setProgress(k, v));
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
