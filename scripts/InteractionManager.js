/* =====================================================================
   InteractionManager
   Reusable proximity-interaction system. Owns a list of InteractiveObject
   instances, finds the nearest one to the player each frame, highlights it
   and raises the floating prompt, then dispatches a single activation on
   SPACE. While `locked` (a dialogue or info popup is open) nothing is
   highlighted and no interaction is dispatched.

   Scene-specific behaviour is supplied through callbacks so the manager
   itself stays generic.
   ===================================================================== */

import InteractiveObject from "./InteractiveObject.js";

export default class InteractionManager {
  /**
   * @param {Phaser.Scene} scene
   * @param {object} opts
   *   { radius, onPrompt(obj), onPromptHide(), onInteractMiss() }
   */
  constructor(scene, opts = {}) {
    this.scene = scene;
    this.objects = [];
    this.current = null;
    this.locked = false;
    this.radius = opts.radius || 75;
    this.onPrompt = opts.onPrompt || null;
    this.onPromptHide = opts.onPromptHide || null;
    this.onInteractMiss = opts.onInteractMiss || null;
  }

  // ------------------------------------------------------------------
  // Registration
  // ------------------------------------------------------------------
  /** Create + register an InteractiveObject. Returns the wrapper. */
  add(config) {
    const obj = new InteractiveObject(this.scene, config);
    this.objects.push(obj);
    return obj;
  }

  /** Register an already-built InteractiveObject wrapper. */
  addObject(obj) {
    if (!obj || this.objects.includes(obj)) return obj;
    this.objects.push(obj);
    return obj;
  }

  /** Remove a registered object by id. Returns true when removed. */
  remove(id) {
    const i = this.objects.findIndex((o) => o.id === id);
    if (i < 0) return false;
    const obj = this.objects[i];
    obj.deactivate();
    this.objects.splice(i, 1);
    if (this.current === obj) {
      this.current = null;
      if (this.onPromptHide) this.onPromptHide();
    }
    return true;
  }

  clear() {
    this.objects.forEach((o) => o.deactivate());
    this.objects = [];
    this.current = null;
  }

  /** Block/unblock interactions (e.g. while a dialogue is open). */
  setLocked(v) {
    this.locked = !!v;
    if (this.locked && this.current) {
      this.current.setNear(false);
      this.current = null;
      if (this.onPromptHide) this.onPromptHide();
    }
  }

  setRadius(r) {
    this.radius = r;
  }

  // ------------------------------------------------------------------
  // Per-frame update + dispatch
  // ------------------------------------------------------------------
  update(playerX, playerY) {
    if (this.locked) {
      if (this.current) {
        this.current.setNear(false);
        this.current = null;
        if (this.onPromptHide) this.onPromptHide();
      }
      return;
    }

    let best = null;
    let bestD = this.radius;
    for (const o of this.objects) {
      if (!o.inWorld) {
        o.deactivate();
        continue;
      }
      const r = o.radius || this.radius;
      const d = Phaser.Math.Distance.Between(playerX, playerY, o.x, o.y);
      if (d < r && d < bestD) {
        bestD = d;
        best = o;
      }
    }

    if (best !== this.current) {
      if (this.current) this.current.setNear(false);
      this.current = best;
      if (this.current) {
        this.current.setNear(true);
      } else if (this.onPromptHide) {
        this.onPromptHide();
      }
    }

    // Keep the prompt pinned to the target (resets the UI timer each frame).
    if (this.current && this.onPrompt) this.onPrompt(this.current);
  }

  /** Player pressed SPACE: activate the highlighted target, if any. */
  interact() {
    if (this.locked) return false;
    if (!this.current) {
      if (this.onInteractMiss) this.onInteractMiss();
      return false;
    }
    return this.current.activate();
  }

  /** True when the player is currently standing near a target. */
  get hasTarget() {
    return !!this.current && !this.locked;
  }

  destroy() {
    this.clear();
  }
}
