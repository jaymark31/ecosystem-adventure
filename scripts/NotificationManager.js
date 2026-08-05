/* =====================================================================
   NotificationManager
   Queued, non-overlapping slide-in notifications. Each notification is a
   small pill that slides in from the right, holds for a while, then fades
   out. Newest notifications sit at the bottom of a vertical stack that
   never overlaps; extra messages wait in a queue until a slot frees.

   All elements use scrollFactor(0) so they stay fixed to the screen.
   ===================================================================== */

import { FONT } from "./Widgets.js";

const MAX_VISIBLE = 5;
const NOTIFY_SLOT_H = 44;
const W_MAX = 340;

export default class NotificationManager {
  constructor(scene) {
    this.scene = scene;
    this.w = scene.scale.width;
    this.h = scene.scale.height;
    this.baseY = this.h - 66;
    this.items = [];
    this.pending = [];
  }

  /**
   * Queue a notification.
   * @param {string} text
   * @param {object} opts { color, icon (texture key), duration (ms) }
   */
  notify(text, opts = {}) {
    this.pending.push({
      text: String(text),
      color: opts.color || "#ffffff",
      icon: opts.icon || null,
      duration: opts.duration || 2600,
    });
    this._process();
  }

  clear() {
    this.pending = [];
    this.items.forEach((n) => n.container.destroy());
    this.items = [];
  }

  destroy() {
    this.clear();
  }

  // ------------------------------------------------------------------
  // Internals
  // ------------------------------------------------------------------
  _process() {
    while (this.pending.length && this.items.length < MAX_VISIBLE) {
      this._spawn(this.pending.shift());
    }
  }

  _spawn(cfg) {
    const s = this.scene;
    const iconW = cfg.icon ? 30 : 0;
    const tw = Math.min(W_MAX + iconW, Math.max(190 + iconW, cfg.text.length * 7.5 + 64 + iconW));

    const container = s.add.container(0, 0).setScrollFactor(0).setDepth(260);

    const g = s.add.graphics();
    g.fillStyle(0x15302a, 0.92);
    g.fillRoundedRect(-tw / 2, -NOTIFY_SLOT_H / 2, tw, NOTIFY_SLOT_H, NOTIFY_SLOT_H / 2);
    g.lineStyle(2, 0x7cc98a, 0.7);
    g.strokeRoundedRect(-tw / 2, -NOTIFY_SLOT_H / 2, tw, NOTIFY_SLOT_H, NOTIFY_SLOT_H / 2);
    container.add(g);

    if (cfg.icon) {
      container.add(s.add.image(-tw / 2 + 16, 0, cfg.icon).setScale(0.55));
    }

    const t = s.add
      .text(iconW ? iconW / 2 : 0, 0, cfg.text, {
        fontFamily: FONT,
        fontSize: 13,
        color: cfg.color,
        align: "center",
      })
      .setOrigin(0.5, 0.5);
    container.add(t);

    const item = {
      container,
      duration: cfg.duration,
      life: 0,
      state: "in",
      targetY: 0,
      y: 0,
      gone: false,
    };
    this.items.unshift(item); // newest sits at the bottom of the stack

    container.setPosition(this.w + 160, this.baseY);
    container.setAlpha(0);
    s.tweens.add({
      targets: container,
      x: this.w / 2,
      alpha: 1,
      duration: 300,
      ease: "Back.easeOut",
      onComplete: () => {
        item.state = "hold";
      },
    });

    this._layout();
  }

  _layout() {
    this.items.forEach((it, i) => {
      const ty = this.baseY - i * NOTIFY_SLOT_H;
      if (it.y !== ty) {
        it.y = ty;
        this.scene.tweens.add({ targets: it.container, y: ty, duration: 260, ease: "Quad.easeOut" });
      }
    });
  }

  update(delta) {
    if (!this.items.length) return;

    for (const it of this.items) {
      if (it.state === "hold") {
        it.life += delta;
        if (it.life >= it.duration) {
          it.state = "out";
          this.scene.tweens.add({
            targets: it.container,
            alpha: 0,
            x: this.w / 2 - 60,
            duration: 320,
            ease: "Quad.easeIn",
            onComplete: () => {
              it.gone = true;
            },
          });
        }
      }
    }

    if (this.items.some((n) => n.gone)) {
      this.items.forEach((n) => {
        if (n.gone) n.container.destroy();
      });
      this.items = this.items.filter((n) => !n.gone);
      this._layout();
      this._process();
    }
  }
}
