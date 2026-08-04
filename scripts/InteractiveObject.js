/* =====================================================================
   InteractiveObject
   Reusable wrapper for anything the player can interact with using SPACE.
   It owns the world-space sprite, the interaction radius, a floating
   interaction icon, a proximity highlight (glowing ring + slight enlarge)
   and the callback that runs when the player activates the object.

   Instances are created and polled by an InteractionManager; keep the
   object simple so scenes just supply data and callbacks.
   ===================================================================== */

export default class InteractiveObject {
  /**
   * @param {Phaser.Scene} scene
   * @param {object} config
   *   { id, x, y, radius, label, icon, sprite, spriteKey, depth,
   *     onInteract(obj) -> bool|undefined, canInteract() -> bool,
   *     onEnter, onExit, oneShot }
   */
  constructor(scene, config = {}) {
    this.scene = scene;
    this.id = config.id || null;
    this.x = config.x;
    this.y = config.y;
    this.radius = config.radius || 70;
    this.label = config.label || "Interact";
    this.iconKey = config.icon || "interact_icon";
    this.sprite = config.sprite || null;
    this.spriteKey = config.spriteKey || null;
    this.depth = config.depth !== undefined ? config.depth : 5;
    this.onInteract = config.onInteract || null;
    this.canInteract = config.canInteract || (() => true);
    this.onEnter = config.onEnter || null;
    this.onExit = config.onExit || null;
    this.oneShot = config.oneShot !== false;

    if (!this.sprite && this.spriteKey) {
      this.sprite = scene.add.image(this.x, this.y, this.spriteKey).setDepth(this.depth);
    }

    this.highlight = null;
    this._highlightPulse = null;
    this.iconObj = null;
    this.near = false;
    this.used = false;
    this.active = true;
  }

  /** True while this object can still be interacted with in the world. */
  get inWorld() {
    return this.active && !this.used && this.sprite && this.sprite.active;
  }

  /** Drop the object: hide its effects and remove it from interaction. */
  deactivate() {
    this.active = false;
    this._hideHighlight();
    this._hideIcon();
  }

  /**
   * Toggle the "player is in range" state. Hides or shows the highlight
   * ring and the floating interaction icon above the object.
   */
  setNear(near) {
    if (this.near === near) return;
    this.near = near;
    if (near) {
      this._showHighlight();
      this._showIcon();
      if (this.onEnter) this.onEnter(this);
    } else {
      this._hideHighlight();
      this._hideIcon();
      if (this.onExit) this.onExit(this);
    }
  }

  /**
   * Run the object's interaction. Returns true when the action was
   * handled (and, for one-shot objects, marks it used), false when the
   * action was refused (e.g. a required tool is missing).
   */
  activate() {
    if (!this.active || this.used) return false;
    if (!this.canInteract()) return false;
    const result = this.onInteract ? this.onInteract(this) : true;
    if (result === false) return false;
    if (this.oneShot) {
      this.used = true;
      this.active = false;
      this.setNear(false);
    }
    return true;
  }

  destroy() {
    this.deactivate();
    if (this.sprite && this.sprite.active) this.sprite.destroy();
  }

  // ------------------------------------------------------------------
  // Visual helpers
  // ------------------------------------------------------------------
  _showHighlight() {
    const s = this.scene;
    if (!this.highlight && s.textures.exists("glow")) {
      const ring = s.add.image(this.x, this.y + 8, "glow").setDepth(this.depth).setScale(1.15).setAlpha(0);
      ring.setTint(0xf2d53f);
      this.highlight = ring;
      this._highlightPulse = s.tweens.add({
        targets: ring,
        alpha: 0.6,
        scale: 1.35,
        duration: 650,
        yoyo: true,
        repeat: -1,
      });
    } else if (this.highlight) {
      this.highlight.setVisible(true);
    }

    // Slight enlarge of the sprite itself while highlighted.
    if (this.sprite && this.sprite.active) {
      this._baseScale = { x: this.sprite.scaleX || 1, y: this.sprite.scaleY || 1 };
      s.tweens.add({ targets: this.sprite, scaleX: this._baseScale.x * 1.08, scaleY: this._baseScale.y * 1.08, duration: 180, yoyo: true, ease: "Sine.easeOut" });
    }
  }

  _hideHighlight() {
    if (this._highlightPulse) {
      this._highlightPulse.stop();
      this._highlightPulse = null;
    }
    if (this.highlight) {
      this.highlight.destroy();
      this.highlight = null;
    }
    if (this.sprite && this.sprite.active && this._baseScale) {
      this.scene.tweens.add({
        targets: this.sprite,
        scaleX: this._baseScale.x,
        scaleY: this._baseScale.y,
        duration: 180,
      });
    }
  }

  _showIcon() {
    const s = this.scene;
    if (this.iconObj) {
      this.iconObj.setVisible(true);
      return;
    }
    if (!s.textures.exists(this.iconKey)) return;
    this.iconObj = s.add
      .image(this.x, this.y - 26, this.iconKey)
      .setDepth(20)
      .setScale(0.6);
    s.tweens.add({ targets: this.iconObj, y: this.y - 30, duration: 550, yoyo: true, repeat: -1 });
  }

  _hideIcon() {
    if (this.iconObj) {
      this.iconObj.destroy();
      this.iconObj = null;
    }
  }
}
