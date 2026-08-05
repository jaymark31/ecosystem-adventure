/* =====================================================================
   MissionUI
   Renders the mission panel fixed to the left edge of the screen, shows
   small "+1" progress notifications whenever an objective advances and
   displays a "Mission Complete!" popup with the mission reward when an
   objective finishes. Subscribes to MissionManager events so the panel
   always reflects the live state without manual refreshes.
   ===================================================================== */

import GameState from "./GameState.js";
import { PALETTE as C } from "./Utilities.js";
import { FONT, makePanel } from "./Widgets.js";

// Short, per-type labels used by the "+1" progress notifications. Add new
// mission types here (plus an objective def in the level config) to extend.
const NOTIFY_LABELS = {
  collect: "Trash Collected",
  trash: "Trash Collected",
  plant: "Tree Planted",
  rescue: "Animal Rescued!",
  clean: "Pool Cleaned",
  remove: "Invasive Removed",
  stop: "Drill Stopped",
  report: "Oil Spill Reported",
  reach: "Destination Reached!",
  talk: "NPC Spoken To",
};

const PANEL_X = 12;
const PANEL_Y = 102;
const PANEL_W = 236;

export default class MissionUI {
  /**
   * @param {Phaser.Scene} scene
   * @param {MissionManager} manager
   */
  constructor(scene, manager) {
    this.scene = scene;
    this.manager = manager;
    this.large = GameState.settings.largeText ? 1.25 : 1;
    this.chips = [];
    this.popup = null;
    this._offs = [];

    this._build();
    this._offs.push(
      manager.on("progress", (m, info) => {
        this.refresh();
        if (!info.completedNow) this.notify(m);
      }),
      manager.on("mission-complete", (m) => {
        this.refresh();
        this.showMissionComplete(m);
      })
    );
  }

  fs(n) {
    return Math.round(n * this.large);
  }

  // ------------------------------------------------------------------
  // Panel
  // ------------------------------------------------------------------
  _build() {
    const s = this.scene;
    const rows = Math.max(1, this.manager.missions.length);
    this.panelH = 30 + rows * 40;
    this.container = s.add.container(PANEL_X, PANEL_Y).setScrollFactor(0).setDepth(205);

    const bg = s.add.graphics();
    bg.fillStyle(0x15302a, 0.72);
    bg.fillRoundedRect(0, 0, PANEL_W, this.panelH, 10);
    this.container.add(bg);

    const title = s.add.text(12, 6, "MISSIONS", { fontFamily: FONT, fontSize: this.fs(14), color: "#f2d53f" });
    this.container.add(title);

    this.rows = [];
    this.manager.missions.forEach((m, i) => {
      const y = 34 + i * 40;
      const check = s.add
        .text(24, y, "○", { fontFamily: FONT, fontSize: this.fs(18), color: "#ffffff" })
        .setOrigin(0.5, 0.5);
      const label = s.add
        .text(38, y, m.label, {
          fontFamily: FONT,
          fontSize: this.fs(12),
          color: "#f7f1e3",
          wordWrap: { width: 128 },
        })
        .setOrigin(0, 0.5);
      const count = s.add
        .text(PANEL_W - 12, y, `${m.progress}/${m.required}`, { fontFamily: FONT, fontSize: this.fs(12), color: "#7cc98a" })
        .setOrigin(1, 0.5);
      this.container.add([check, label, count]);
      this.rows.push({ check, label, count, mission: m });
    });
  }

  /** Redraw every row from the current mission state. */
  refresh() {
    if (!this.rows) return;
    this.rows.forEach((r) => {
      const m = r.mission;
      r.check.setText(m.done ? "✓" : "○");
      r.check.setColor(m.done ? "#7cc98a" : "#ffffff");
      r.label.setColor(m.done ? "#7cc98a" : "#f7f1e3");
      r.count.setText(m.done ? `${m.required}/${m.required} ✓` : `${m.progress}/${m.required}`);
    });
  }

  // ------------------------------------------------------------------
  // Progress notifications
  // ------------------------------------------------------------------
  notify(m) {
    const label = NOTIFY_LABELS[m.key] || NOTIFY_LABELS[m.type] || m.label;
    const text = label.endsWith("!") ? label : `+1 ${label}`;
    const baseY = PANEL_Y + this.panelH + 10;

    // Nudge existing chips upward so newer ones sit at the bottom.
    this.chips.forEach((c) => {
      this.scene.tweens.add({ targets: c, y: c.y - 28, duration: 250 });
    });

    const chip = this.scene.add
      .text(PANEL_X + 2, baseY, text, {
        fontFamily: FONT,
        fontSize: this.fs(13),
        color: "#7cc98a",
        backgroundColor: "#15302a",
        padding: { x: 8, y: 4 },
      })
      .setScrollFactor(0)
      .setDepth(210)
      .setAlpha(0);
    this.scene.tweens.add({ targets: chip, alpha: 1, duration: 180 });
    this.scene.tweens.add({
      targets: chip,
      alpha: 0,
      delay: 2000,
      duration: 400,
      onComplete: () => chip.destroy(),
    });
    this.chips.push(chip);
    if (this.chips.length > 4) {
      const old = this.chips.shift();
      old.destroy();
    }
  }

  // ------------------------------------------------------------------
  // Mission Complete popup
  // ------------------------------------------------------------------
  showMissionComplete(m) {
    if (this.popup) this.popup.destroy(true);
    const s = this.scene;
    const w = s.scale.width;
    const h = s.scale.height;

    const layer = s.add.container(0, 0).setDepth(500);
    const dim = s.add.graphics();
    dim.fillStyle(0x000000, 0.55);
    dim.fillRect(0, 0, w, h);
    layer.add(dim);

    const panel = makePanel(s, w / 2, h / 2, 400, 190, { fill: 0x15302a, alpha: 0.97, stroke: C.greenLight });
    layer.add(panel);

    layer.add(
      s.add
        .text(w / 2, h / 2 - 64, "MISSION COMPLETE!", { fontFamily: FONT, fontSize: this.fs(26), color: "#7cc98a" })
        .setOrigin(0.5)
    );
    layer.add(s.add.text(w / 2, h / 2 - 26, "✔", { fontFamily: FONT, fontSize: 44, color: "#7cc98a" }).setOrigin(0.5));
    layer.add(
      s.add
        .text(w / 2, h / 2 + 10, m.title, {
          fontFamily: FONT,
          fontSize: this.fs(18),
          color: "#ffffff",
          align: "center",
          wordWrap: { width: 340 },
        })
        .setOrigin(0.5)
    );
    layer.add(
      s.add
        .text(w / 2, h / 2 + 46, `Reward: +${m.reward} Eco Points`, {
          fontFamily: FONT,
          fontSize: this.fs(16),
          color: "#f2d53f",
        })
        .setOrigin(0.5)
    );

    layer.setScale(0.8);
    layer.setAlpha(0);
    s.tweens.add({ targets: layer, scale: 1, alpha: 1, duration: 220, ease: "Back.easeOut" });
    s.time.delayedCall(2400, () => {
      if (layer && layer.active) {
        s.tweens.add({ targets: layer, alpha: 0, y: -14, duration: 300, onComplete: () => layer.destroy(true) });
      }
    });
    this.popup = layer;
  }

  /** Unsubscribe from the manager and clean up all rendered elements. */
  destroy() {
    this._offs.forEach((off) => off && off());
    this._offs = [];
    if (this.container) this.container.destroy(true);
    if (this.popup) this.popup.destroy(true);
    this.rows = null;
  }
}
