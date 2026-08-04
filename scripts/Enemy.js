/* =====================================================================
   Enemy
   Non-violent environmental hazards. Each type has its own behaviour:
   wandering hazard blobs (pollution cloud, oil spill, toxic waste) drift
   around their anchor, while "active" threats (illegal loggers, miners,
   wildfire) chase the player when close.

   Touching any enemy reduces Eco Health (handled by the level scene).
   ===================================================================== */

export default class Enemy extends Phaser.Physics.Arcade.Sprite {
  /**
   * @param {Phaser.Scene} scene
   * @param {string} type   'logger'|'miner'|'cloud'|'oilspill'|'plasticheap'|'fire'|'toxic'|'vine'
   * @param {number} x
   * @param {number} y
   * @param {object} opts   { speed, range, chaseRadius }
   */
  constructor(scene, type, x, y, opts = {}) {
    const tex = type === "fire" ? "fire_0" : type === "logger" ? "logger_0" : type === "miner" ? "miner_0" : type;
    super(scene, x, y, tex);
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.type = type;
    this.setDepth(9);
    this.setCollideWorldBounds(true);
    this.body.setSize(22, 18);
    this.body.setOffset(5, 12);

    this.anchor = { x, y };
    this.speed = opts.speed || 50;
    this.range = opts.range || 300;
    this.chaseRadius = opts.chaseRadius || 170;
    this.bounds = opts.bounds || { minX: 40, minY: 40, maxX: 2000, maxY: 1200 };

    this.angle = Math.random() * Math.PI * 2;
    this.wanderTimer = 0;
    this.pulse = Math.random() * 100;

    // Animated types
    const anims = ["logger", "miner", "fire"];
    if (anims.includes(type)) {
      this.anims.play(type, true);
      if (type === "fire") this.setScale(1.3);
    } else if (type === "toxic" || type === "oilspill") {
      this.setScale(1.25);
    }
  }

  update(player, time) {
    this.pulse += 0.05;
    // Gentle bobbing so hazards feel alive.
    this.setAlpha(0.9 + Math.sin(this.pulse) * 0.08);

    const dist = player
      ? Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y)
      : Infinity;

    let tx = this.x;
    let ty = this.y;

    if (this.type === "fire" || this.type === "logger" || this.type === "miner") {
      // Active threats chase the player when close.
      if (dist < this.chaseRadius) {
        tx = player.x;
        ty = player.y;
      } else {
        this._wander(time);
        return;
      }
    } else {
      this._wander(time);
      return;
    }

    const dx = tx - this.x;
    const dy = ty - this.y;
    const len = Math.hypot(dx, dy) || 1;
    this.setVelocity((dx / len) * this.speed, (dy / len) * this.speed);

    if (this.type === "logger" || this.type === "miner") {
      this.setFlipX(dx < 0);
    }
  }

  /** Roam within `range` of the anchor point. */
  _wander(time) {
    this.wanderTimer -= time;
    if (this.wanderTimer <= 0) {
      this.wanderTimer = 1500 + Math.random() * 2500;
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * this.range;
      this._target = {
        x: Phaser.Math.Clamp(this.anchor.x + Math.cos(a) * r, this.bounds.minX, this.bounds.maxX),
        y: Phaser.Math.Clamp(this.anchor.y + Math.sin(a) * r, this.bounds.minY, this.bounds.maxY),
      };
    }

    if (this._target) {
      const dx = this._target.x - this.x;
      const dy = this._target.y - this.y;
      const len = Math.hypot(dx, dy);
      if (len < 12) {
        this.setVelocity(0, 0);
      } else {
        this.setVelocity((dx / len) * this.speed * 0.6, (dy / len) * this.speed * 0.6);
      }
    }
  }
}
