/* =====================================================================
   Player
   The Eco Ranger character: an Arcade physics sprite with walk/run
   movement, facing direction and animation.
   ===================================================================== */

import AudioManager from "./AudioManager.js";

export default class Player extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y) {
    super(scene, x, y, "player_0");
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setCollideWorldBounds(true);
    this.body.setSize(22, 18);
    this.body.setOffset(5, 12);
    this.setDepth(10);

    this.speed = 180; // walk speed (px/s)
    this.runSpeed = 300; // run speed (px/s)
    this.facing = 1; // 1 = right, -1 = left (for flipX)
    this.dirX = 0; // last non-zero horizontal direction (-1|0|1)
    this.dirY = -1; // last non-zero vertical direction (-1|0|1)
    this.currentSpeed = 0; // actual px/s applied this frame
    this.isRunning = false;
    this.isMoving = false;
    this._stepAccum = 0;
  }

  /** Name of the direction the player is currently facing. */
  get facingName() {
    if (Math.abs(this.dirX) > Math.abs(this.dirY)) return this.dirX > 0 ? "right" : "left";
    return this.dirY > 0 ? "down" : "up";
  }

  /** Label used by the HUD speed readout. */
  get speedName() {
    if (!this.isMoving) return "Idle";
    return this.isRunning ? "Running" : "Walking";
  }

  /**
   * Advance the player based on input.
   * @param {{x:number, y:number, run:boolean}} input normalised input vector.
   * @param {number} speedScale applied e.g. when wading through water.
   */
  update(input, speedScale = 1) {
    this.isRunning = input.run;
    this.isMoving = input.x !== 0 || input.y !== 0;

    const base = this.isRunning ? this.runSpeed : this.speed;
    const spd = base * speedScale;

    // Normalise diagonal movement so it isn't faster than straight lines.
    let nx = input.x;
    let ny = input.y;
    if (nx !== 0 && ny !== 0) {
      nx *= 0.7071;
      ny *= 0.7071;
    }
    this.setVelocity(nx * spd, ny * spd);
    this.currentSpeed = this.isMoving ? spd : 0;

    // Facing + animation
    if (this.isMoving) {
      if (nx < 0) this.facing = -1;
      else if (nx > 0) this.facing = 1;
      if (nx !== 0) this.dirX = nx > 0 ? 1 : -1;
      if (ny !== 0) this.dirY = ny > 0 ? 1 : -1;
      this.setFlipX(this.facing === -1);
      if (this.anims.currentAnim && this.anims.currentAnim.key !== "walk") {
        this.anims.play("walk", true);
      } else if (!this.anims.currentAnim) {
        this.anims.play("walk", true);
      }

      // Quiet footstep sound, throttled.
      this._stepAccum += this.scene.game.loop.delta;
      if (this._stepAccum > 380) {
        this._stepAccum = 0;
        if (this.isRunning) AudioManager.sfx("step");
      }
    } else {
      if (this.anims.currentAnim && this.anims.currentAnim.key !== "idle") {
        this.anims.play("idle", true);
      } else if (!this.anims.currentAnim) {
        this.anims.play("idle", true);
      }
    }
  }
}
