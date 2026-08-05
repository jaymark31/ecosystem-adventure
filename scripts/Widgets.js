/* =====================================================================
   Widgets
   Reusable UI building blocks (buttons, panels, sliders, toggles) shared
   by the menus, HUD and pause screen. Keeps look-and-feel consistent and
   avoids duplicated UI code across scenes.
   ===================================================================== */

import AudioManager from "./AudioManager.js";
import GameState from "./GameState.js";
import { PALETTE as C, clamp } from "./Utilities.js";

export const FONT = "'Comic Sans MS', 'Chalkboard SE', 'Comic Neue', 'Segoe UI', sans-serif";

/** Rounded button with hover sound/colour + gentle hover scale. Returns a container. */
export function makeButton(scene, x, y, label, cb, opts = {}) {
  const w = opts.w || 220;
  const h = opts.h || 44;
  const large = opts.large !== undefined ? opts.large : 1.25;
  const fs = opts.fontSize || Math.round(18 * large);
  const baseColor = opts.color || C.green;
  const stroke = opts.stroke !== undefined ? opts.stroke : 0x7cc98a;
  const hoverColor = opts.hoverColor || C.greenDark;
  const reduced = GameState.settings.reducedMotion;

  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  const draw = (fill, sline) => {
    g.clear();
    g.fillStyle(fill, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    if (sline) {
      g.lineStyle(2, sline, 1);
      g.strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    }
  };
  draw(baseColor, stroke);

  const t = scene.add.text(0, 0, label, { fontFamily: FONT, fontSize: fs, color: "#ffffff" }).setOrigin(0.5);
  c.add([g, t]);
  c.setSize(w, h);
  c._label = t;
  c.setInteractive(new Phaser.Geom.Rectangle(0, 0, w, h), Phaser.Geom.Rectangle.Contains);

  c._setHover = (on) => draw(on ? hoverColor : baseColor, on ? C.yellow : stroke);
  const pulse = (toScale) => {
    if (c._disabled || reduced) return;
    scene.tweens.killTweensOf(c);
    scene.tweens.add({ targets: c, scale: toScale, duration: 120, ease: "Sine.easeOut" });
  };
  c.on("pointerover", () => {
    if (c._disabled) return;
    c._setHover(true);
    pulse(1.06);
    AudioManager.sfx("hover");
  });
  c.on("pointerout", () => {
    c._setHover(false);
    pulse(1);
  });
  c.on("pointerdown", () => {
    if (c._disabled) return;
    AudioManager.sfx("click");
    if (cb) cb();
  });

  /** Disable/enable the button (dimmed, non-interactive). */
  c.setDisabled = (on) => {
    c._disabled = on;
    if (on) {
      c.setAlpha(0.45);
      c.disableInteractive();
      c._setHover(false);
    } else {
      c.setAlpha(1);
      c.setInteractive(new Phaser.Geom.Rectangle(0, 0, w, h), Phaser.Geom.Rectangle.Contains);
    }
  };

  // Keyboard "focus" glow indicator
  c._focusRing = scene.add.graphics();
  c.add(c._focusRing);
  c._setFocused = (on) => {
    c._focusRing.clear();
    if (on) {
      c._focusRing.lineStyle(3, C.yellow, 1);
      c._focusRing.strokeRoundedRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, (h + 8) / 2);
    }
  };
  return c;
}

/** Semi-transparent rounded panel. Returns a Graphics object. */
export function makePanel(scene, x, y, w, h, opts = {}) {
  const g = scene.add.graphics();
  g.fillStyle(opts.fill !== undefined ? opts.fill : 0x15302a, opts.alpha !== undefined ? opts.alpha : 0.85);
  g.fillRoundedRect(x - w / 2, y - h / 2, w, h, opts.radius || 14);
  if (opts.stroke !== undefined) {
    g.lineStyle(2, opts.stroke, 1);
    g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, opts.radius || 14);
  }
  return g;
}

/** Horizontal volume slider. */
export class Slider {
  constructor(scene, x, y, width, value, onChange, large = 1) {
    this.scene = scene;
    this.value = value;
    this.onChange = onChange;
    this.container = scene.add.container(x, y);
    this.width = width;

    this.track = scene.add.graphics();
    this.fill = scene.add.graphics();
    this.knob = scene.add.graphics();
    this.track.fillStyle(0x1b1b1b, 0.9);
    this.track.fillRoundedRect(-width / 2, -5, width, 10, 5);
    this.container.add([this.track, this.fill, this.knob]);
    this._draw();

    const hitH = large * 26;
    this.container.setSize(width, hitH);
    this.container.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, width, hitH),
      Phaser.Geom.Rectangle.Contains
    );
    this.container.on("pointerdown", (p) => this._setFromPointer(p));
    this.container.on("pointermove", (p) => {
      if (p.isDown) this._setFromPointer(p);
    });
  }

  _setFromPointer(p) {
    const local = p.x - this.container.x;
    const v = clamp((local + this.width / 2) / this.width, 0, 1);
    this.value = v;
    this._draw();
    if (this.onChange) this.onChange(v);
  }

  _draw() {
    this.fill.clear();
    this.fill.fillStyle(0x7cc98a, 0.95);
    this.fill.fillRoundedRect(-this.width / 2, -5, this.width * this.value, 10, 5);
    this.knob.clear();
    this.knob.fillStyle(0xf2d53f, 1);
    this.knob.fillCircle(-this.width / 2 + this.width * this.value, 0, 8);
  }
}

/** Simple on/off toggle. Returns an image container with a tint. */
export function makeToggle(scene, x, y, value, onChange, large = 1) {
  const img = scene.add
    .image(x, y, "badge")
    .setScale(value ? 1 : 0.9)
    .setTint(value ? C.greenLight : 0x777777)
    .setInteractive({ useHandCursor: true });
  img.on("pointerdown", () => {
    const next = !value;
    value = next;
    img.setScale(next ? 1 : 0.9);
    img.setTint(next ? C.greenLight : 0x777777);
    AudioManager.sfx("click");
    onChange(next);
  });
  // Allow external code (e.g. the FullscreenManager change event) to
  // refresh the visual without a tap, so it never goes stale.
  img.setValue = (next) => {
    value = !!next;
    img.setScale(value ? 1 : 0.9);
    img.setTint(value ? C.greenLight : 0x777777);
  };
  return img;
}
