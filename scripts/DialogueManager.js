/* =====================================================================
   DialogueManager
   Reusable dialogue + info-popup UI.

   - openDialogue(config): a blocking conversation with a portrait
     placeholder, typewriter text, Next / Close buttons and SPACE / ENTER
     (or ESC) to advance. While open the gameplay scene is expected to
     stop player input.
   - showInfo(config): a lightweight, NON-blocking educational popup
     (used by signboards). The game keeps running underneath; SPACE or
     the Close button dismisses it.

   The manager renders everything into one scrollFactor(0) layer so it
   stays fixed to the screen above the world.
   ===================================================================== */

import AudioManager from "./AudioManager.js";
import { FONT, makePanel, makeButton } from "./Widgets.js";

const TYPE_DELAY = 18; // ms per character

export default class DialogueManager {
  constructor(scene) {
    this.scene = scene;
    this.layer = null;
    this.open = false;
    this.blocking = false;
    this.lines = [];
    this.index = 0;
    this.typing = false;
    this.onClose = null;

    this.bodyText = null;
    this.nextBtn = null;
    this._full = "";
    this._shown = 0;
    this._charTimer = 0;
    this.finalLabel = null;
  }

  get isOpen() {
    return this.open;
  }

  // ------------------------------------------------------------------
  // Public API
  // ------------------------------------------------------------------
  /** Open a blocking NPC conversation. */
  openDialogue(config = {}) {
    this.close();
    this.blocking = config.blocking !== false;
    this.lines = config.lines && config.lines.length ? config.lines.slice() : ["..."];
    this.index = 0;
    this.onClose = config.onClose || null;
    this.finalLabel = config.finalButtonLabel || null;
    this._build({ name: config.name || "???", textureKey: config.textureKey || null });
    this.open = true;
    this._startLine(0);
    AudioManager.sfx("talk");
  }

  /** Open a non-blocking educational popup (signboards, info boards). */
  showInfo(config = {}) {
    this.close();
    this.blocking = false;
    this.lines = config.lines && config.lines.length ? [config.lines.join("\n")] : ["..."];
    this.index = 0;
    this.onClose = config.onClose || null;
    this._build({ title: config.title || "Did you know?", textureKey: null, info: true });
    this.open = true;
    this._startLine(0, true);
  }

  /**
   * Advance the conversation: finish the current typed line, move to the
   * next line, or close when the last line is reached.
   */
  advance() {
    if (!this.open) return;
    if (this.typing) {
      this._shown = this._full.length;
      this.bodyText.setText(this._full);
      this.typing = false;
      this._updateButton();
      return;
    }
    if (this.index < this.lines.length - 1) {
      this._startLine(this.index + 1);
      AudioManager.sfx("click");
    } else {
      this.close();
    }
  }

  close() {
    if (!this.open) return;
    this.open = false;
    this.typing = false;
    this.finalLabel = null;
    if (this.layer) {
      this.layer.destroy(true);
      this.layer = null;
    }
    const cb = this.onClose;
    this.onClose = null;
    if (cb) cb();
  }

  destroy() {
    this.close();
  }

  // ------------------------------------------------------------------
  // Typing
  // ------------------------------------------------------------------
  update(time, delta) {
    if (!this.open || !this.typing) return;
    this._charTimer += delta;
    let advanced = false;
    while (this._charTimer >= TYPE_DELAY && this._shown < this._full.length) {
      this._charTimer -= TYPE_DELAY;
      this._shown++;
      advanced = true;
    }
    if (advanced) this.bodyText.setText(this._full.slice(0, this._shown));
    if (this._shown >= this._full.length) {
      this.typing = false;
      this._updateButton();
    }
  }

  _startLine(index, instant = false) {
    this.index = index;
    this._full = this.lines[index] || "";
    this._shown = instant ? this._full.length : 0;
    this.typing = !instant && this._full.length > 0;
    this._charTimer = 0;
    if (this.bodyText) this.bodyText.setText(this._full.slice(0, this._shown));
    this._updateButton();
  }

  _updateButton() {
    if (!this.nextBtn || !this.nextBtn.active) return;
    const isLast = this.index >= this.lines.length - 1;
    this.nextBtn._label.setText(isLast ? (this.finalLabel || "Close") : "Next ▸");
  }

  // ------------------------------------------------------------------
  // Layout
  // ------------------------------------------------------------------
  _build({ name, textureKey, title, info }) {
    const s = this.scene;
    const w = s.scale.width;
    const h = s.scale.height;

    this.layer = s.add.container(0, 0).setScrollFactor(0).setDepth(350);

    if (info) {
      this._buildInfo(title);
      return;
    }
    this._buildDialogue(name, textureKey);
  }

  _buildDialogue(name, textureKey) {
    const s = this.scene;
    const w = s.scale.width;
    const h = s.scale.height;
    const cx = w / 2;
    const cy = h - 150;
    const bw = 680;
    const bh = 190;

    // Dim behind the conversation.
    const dim = s.add.graphics();
    dim.fillStyle(0x000000, 0.35);
    dim.fillRect(0, 0, w, h);
    this.layer.add(dim);

    // Semi-transparent box.
    this.layer.add(makePanel(s, cx, cy, bw, bh, { fill: 0x15302a, alpha: 0.92, stroke: 0x7cc98a }));

    // Portrait placeholder (circle frame + the NPC sprite scaled up).
    const px = cx - bw / 2 + 78;
    const py = cy;
    const pR = 44;
    const pBg = s.add.graphics();
    pBg.fillStyle(0x1f5c3b, 1);
    pBg.fillCircle(px, py, pR);
    pBg.lineStyle(3, 0x7cc98a, 1);
    pBg.strokeCircle(px, py, pR);
    this.layer.add(pBg);
    if (textureKey && s.textures.exists(textureKey)) {
      this.layer.add(s.add.image(px, py, textureKey).setScale((pR * 2) / 36));
    } else {
      this.layer.add(s.add.text(px, py, "?", { fontFamily: FONT, fontSize: 34, color: "#7cc98a" }).setOrigin(0.5));
    }

    // Name.
    this.layer.add(
      s.add
        .text(cx - bw / 2 + 140, cy - bh / 2 + 16, name, {
          fontFamily: FONT,
          fontSize: 18,
          color: "#f2d53f",
          fontStyle: "bold",
        })
        .setOrigin(0, 0)
    );

    // Body (typewriter target).
    this.bodyText = s.add
      .text(cx - bw / 2 + 140, cy - bh / 2 + 48, "", {
        fontFamily: FONT,
        fontSize: 15,
        color: "#f7f1e3",
        lineSpacing: 5,
        wordWrap: { width: bw - 300 },
      })
      .setOrigin(0, 0);
    this.layer.add(this.bodyText);

    // Hint + button.
    this.layer.add(
      s.add
        .text(cx - bw / 2 + 140, cy + bh / 2 - 26, "SPACE / ENTER to continue · ESC to close", {
          fontFamily: FONT,
          fontSize: 12,
          color: "#a8d5ba",
        })
        .setOrigin(0, 0)
    );
    this.nextBtn = makeButton(s, cx + bw / 2 - 100, cy + bh / 2 - 28, "Next ▸", () => this.advance(), {
      w: 120,
      h: 34,
      fontSize: 14,
    });
    this.layer.add(this.nextBtn);
  }

  _buildInfo(title) {
    const s = this.scene;
    const w = s.scale.width;
    const cx = w / 2;
    const cy = 128;
    const bw = 620;
    const bh = 156;

    // Small non-blocking popup near the top of the screen.
    this.layer.add(makePanel(s, cx, cy, bw, bh, { fill: 0x15302a, alpha: 0.94, stroke: 0xf2d53f }));

    this.layer.add(
      s.add
        .text(cx, cy - bh / 2 + 20, `📖 ${title}`, { fontFamily: FONT, fontSize: 18, color: "#f2d53f", fontStyle: "bold" })
        .setOrigin(0.5, 0)
    );

    this.bodyText = s.add
      .text(cx, cy - bh / 2 + 52, "", {
        fontFamily: FONT,
        fontSize: 14,
        color: "#f7f1e3",
        align: "center",
        lineSpacing: 4,
        wordWrap: { width: bw - 60 },
      })
      .setOrigin(0.5, 0);
    this.layer.add(this.bodyText);

    this.layer.add(
      s.add
        .text(cx, cy + bh / 2 - 24, "Press SPACE to close", {
          fontFamily: FONT,
          fontSize: 12,
          color: "#a8d5ba",
          fontStyle: "italic",
        })
        .setOrigin(0.5)
    );
    this.nextBtn = makeButton(s, cx + bw / 2 - 70, cy + bh / 2 - 34, "Close", () => this.close(), {
      w: 90,
      h: 30,
      fontSize: 13,
    });
    this.layer.add(this.nextBtn);
  }
}
