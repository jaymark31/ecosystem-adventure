/* =====================================================================
   InventoryUI
   Presents the reusable inventory to the player:

   - A small "current tool" chip in the top-right corner of the HUD.
   - A full inventory modal opened with I / closed with I or ESC, listing
     every item with name, quantity and a "Selected item" info panel.
   - Hotkey highlighting (keys 1-4 map to specific tools).
   - A pick-up animation that flies the collected icon down to the HUD
     inventory bar with a fading "+1 …" notification.

   All elements use scrollFactor(0) and live on a high depth so they stay
   fixed to the screen above the world.
   ===================================================================== */

import GameState from "./GameState.js";
import AudioManager from "./AudioManager.js";
import { ITEMS } from "./Item.js";
import { FONT, makePanel } from "./Widgets.js";

const SLOT_W = 250;
const SLOT_H = 46;
const MAX_SLOTS = 7;

export default class InventoryUI {
  constructor(scene, manager) {
    this.scene = scene;
    this.manager = manager;
    this.w = scene.scale.width;
    this.h = scene.scale.height;
    this.open = false;

    // HUD chip (top-right, below the top bar).
    this._buildToolChip();

    // Modal (hidden until opened).
    this.modal = scene.add.container(0, 0).setScrollFactor(0).setDepth(240);
    this.modal.setVisible(false);
    this._rebuildModal();

    // Keep the chip + modal in sync with inventory changes.
    manager.on("change", () => {
      this._updateToolChip();
      if (this.open) this._rebuildModal();
    });
    manager.on("select", () => {
      this._updateToolChip();
      if (this.open) this._rebuildModal();
    });

    this._updateToolChip();
  }

  // ==================================================================
  // HUD current-tool chip (top-right)
  // ==================================================================
  _buildToolChip() {
    const s = this.scene;
    this.toolChip = s.add.container(0, 0).setScrollFactor(0).setDepth(206);
    const g = s.add.graphics();
    g.fillStyle(0x15302a, 0.85);
    g.fillRoundedRect(this.w - 204, 60, 192, 34, 10);
    this.toolChipBg = g;
    this.toolChipIcon = s.add.image(this.w - 192, 77, "sparkle").setScale(0.6);
    this.toolChipText = s.add
      .text(this.w - 181, 77, "", { fontFamily: FONT, fontSize: 13, color: "#f7f1e3" })
      .setOrigin(0, 0.5);
    this.toolChip.add([g, this.toolChipIcon, this.toolChipText]);
    this.toolChip.setVisible(false);
  }

  _updateToolChip() {
    const sel = this.manager.selected;
    if (!sel) {
      this.toolChip.setVisible(false);
      return;
    }
    this.toolChip.setVisible(true);
    this.toolChipIcon.setTexture(sel.item.icon);
    this.toolChipText.setText(`${sel.item.name} (${sel.qty})`);
  }

  // ==================================================================
  // Modal inventory
  // ==================================================================
  toggle() {
    if (this.open) this.close();
    else this.openModal();
  }

  isOpen() {
    return this.open;
  }

  openModal() {
    this.open = true;
    AudioManager.sfx("click");
    this._rebuildModal();
    this.modal.setVisible(true);
    this.modal.setAlpha(0);
    this.scene.tweens.add({ targets: this.modal, alpha: 1, duration: 140 });
  }

  close() {
    this.open = false;
    AudioManager.sfx("click");
    this.modal.setVisible(false);
  }

  _rebuildModal() {
    this.modal.removeAll(true);
    const cx = this.w / 2;
    const cy = this.h / 2;

    // Dim overlay (blocks clicks to the world behind).
    const dim = this.scene.add.graphics();
    dim.fillStyle(0x000000, 0.45);
    dim.fillRect(0, 0, this.w, this.h);
    dim.setInteractive(new Phaser.Geom.Rectangle(0, 0, this.w, this.h), Phaser.Geom.Rectangle.Contains);
    this.modal.add(dim);

    // Panel.
    const pw = 540;
    const ph = 400;
    this.modal.add(makePanel(this.scene, cx, cy, pw, ph, { stroke: 0x7cc98a }));

    // Title.
    this.modal.add(
      this.scene.add
        .text(cx, cy - 180, "INVENTORY", { fontFamily: FONT, fontSize: 24, color: "#7cc98a" })
        .setOrigin(0.5)
    );
    this.modal.add(
      this.scene.add
        .text(cx, cy - 158, "Press I or ESC to close · keys 1-4 switch tools", {
          fontFamily: FONT,
          fontSize: 12,
          color: "#a8d5ba",
        })
        .setOrigin(0.5)
    );

    // Item slots (left column).
    const rows = this.manager.list();
    const selectedId = GameState.selectedTool;
    for (let i = 0; i < MAX_SLOTS; i++) {
      const rowY = cy - 132 + i * 52;
      const entry = rows[i];
      const row = this._makeSlotRow(cx - 190, rowY, entry || null, selectedId);
      this.modal.add(row.container);
    }

    // Selected-item info panel (right column).
    this._buildInfoPanel(cx + 165, cy - 40, selectedId);
  }

  _makeSlotRow(x, y, entry, selectedId) {
    const s = this.scene;
    const container = s.add.container(x, y);
    const g = s.add.graphics();

    if (!entry) {
      g.fillStyle(0x1b1b1b, 0.4);
      g.fillRoundedRect(0, 0, SLOT_W, SLOT_H, 8);
      const empty = s.add
        .text(14, SLOT_H / 2, "Empty slot", { fontFamily: FONT, fontSize: 14, color: "#6b8578", fontStyle: "italic" })
        .setOrigin(0, 0.5);
      container.add([g, empty]);
      return { container };
    }

    const isSelected = entry.id === selectedId;
    if (isSelected) {
      g.fillStyle(0x2e8b57, 0.55);
      g.fillRoundedRect(0, 0, SLOT_W, SLOT_H, 8);
      g.lineStyle(2, 0x7cc98a, 1);
      g.strokeRoundedRect(0, 0, SLOT_W, SLOT_H, 8);
    } else {
      g.fillStyle(0x15302a, 0.6);
      g.fillRoundedRect(0, 0, SLOT_W, SLOT_H, 8);
    }

    const icon = s.add.image(22, SLOT_H / 2, entry.item.icon).setScale(0.75);
    const name = s.add
      .text(42, 10, entry.item.name, { fontFamily: FONT, fontSize: 15, color: "#ffffff" })
      .setOrigin(0, 0);
    const desc = s.add
      .text(42, 27, entry.item.description, {
        fontFamily: FONT,
        fontSize: 11,
        color: "#a8d5ba",
        wordWrap: { width: SLOT_W - 90 },
      })
      .setOrigin(0, 0);
    const qty = s.add
      .text(SLOT_W - 10, SLOT_H / 2, `x${entry.qty}`, { fontFamily: FONT, fontSize: 15, color: "#f2d53f" })
      .setOrigin(1, 0.5);

    container.add([g, icon, name, desc, qty]);
    if (entry.item.tool) {
      container.setSize(SLOT_W, SLOT_H);
      container.setInteractive(new Phaser.Geom.Rectangle(0, 0, SLOT_W, SLOT_H), Phaser.Geom.Rectangle.Contains);
      container.on("pointerover", () => {
        g.clear();
        g.fillStyle(isSelected ? 0x2e8b57 : 0x1f5c3b, isSelected ? 0.75 : 0.7);
        g.fillRoundedRect(0, 0, SLOT_W, SLOT_H, 8);
        if (isSelected) {
          g.lineStyle(2, 0x7cc98a, 1);
          g.strokeRoundedRect(0, 0, SLOT_W, SLOT_H, 8);
        }
      });
      container.on("pointerout", () => {
        g.clear();
        if (isSelected) {
          g.fillStyle(0x2e8b57, 0.55);
          g.fillRoundedRect(0, 0, SLOT_W, SLOT_H, 8);
          g.lineStyle(2, 0x7cc98a, 1);
          g.strokeRoundedRect(0, 0, SLOT_W, SLOT_H, 8);
        } else {
          g.fillStyle(0x15302a, 0.6);
          g.fillRoundedRect(0, 0, SLOT_W, SLOT_H, 8);
        }
      });
      container.on("pointerdown", () => {
        this.manager.select(entry.id);
      });
    }
    return { container };
  }

  _buildInfoPanel(x, y, selectedId) {
    const s = this.scene;
    const def = ITEMS[selectedId];
    const sel = selectedId ? this.manager.count(selectedId) : 0;

    this.modal.add(makePanel(s, x, y, 210, 280, { fill: 0x0f2420, alpha: 0.7, stroke: 0x4fae6d, radius: 10 }));

    this.modal.add(
      s.add.text(x, y - 124, "SELECTED", { fontFamily: FONT, fontSize: 12, color: "#7cc98a" }).setOrigin(0.5)
    );

    if (!def) {
      this.modal.add(
        s.add
          .text(x, y, "Click an item on the left to inspect it.", {
            fontFamily: FONT,
            fontSize: 13,
            color: "#a8d5ba",
            align: "center",
            wordWrap: { width: 180 },
          })
          .setOrigin(0.5)
      );
      return;
    }

    this.modal.add(s.add.image(x, y - 84, def.icon).setScale(1.2));
    this.modal.add(
      s.add.text(x, y - 34, def.name, { fontFamily: FONT, fontSize: 17, color: "#ffffff" }).setOrigin(0.5)
    );
    this.modal.add(
      s.add.text(x, y - 12, `In inventory: x${sel}`, { fontFamily: FONT, fontSize: 13, color: "#f2d53f" }).setOrigin(0.5)
    );
    this.modal.add(
      s.add
        .text(x, y + 30, def.description, {
          fontFamily: FONT,
          fontSize: 12,
          color: "#cfe3d8",
          align: "center",
          wordWrap: { width: 180 },
        })
        .setOrigin(0.5)
    );
    this.modal.add(
      s.add
        .text(x, y + 88, `Purpose:\n${def.purpose}`, {
          fontFamily: FONT,
          fontSize: 12,
          color: "#a8d5ba",
          align: "center",
          wordWrap: { width: 180 },
        })
        .setOrigin(0.5)
    );
    if (!def.tool) {
      this.modal.add(
        s.add
          .text(x, y + 122, "Collectible", { fontFamily: FONT, fontSize: 11, color: "#f2d53f", fontStyle: "italic" })
          .setOrigin(0.5)
      );
    }
  }

  // ==================================================================
  // Pick-up feedback: fly the icon down to the HUD inventory bar.
  // ==================================================================
  flyToInventory(worldX, worldY, iconKey, name) {
    const s = this.scene;
    const cam = s.cameras.main;
    // Convert world coords to screen coords (camera scroll + zoom).
    const startX = (worldX - cam.scrollX) * cam.zoom;
    const startY = (worldY - cam.scrollY) * cam.zoom;
    const targetX = 12 + 20;
    const targetY = this.h - 56 + 20;

    const img = s.add.image(startX, startY, iconKey).setScrollFactor(0).setDepth(300).setScale(0.7);
    s.tweens.add({
      targets: img,
      x: targetX,
      y: targetY,
      scale: 0.22,
      alpha: 0.7,
      duration: 520,
      ease: "Quad.easeIn",
      onComplete: () => img.destroy(),
    });

    // Fading "+1 …" notification.
    const note = s.add
      .text(targetX + 16, targetY - 6, `+1 ${name}`, {
        fontFamily: FONT,
        fontSize: 13,
        color: "#7cc98a",
        stroke: "#000000",
        strokeThickness: 3,
      })
      .setScrollFactor(0)
      .setDepth(301)
      .setOrigin(0, 0.5);
    s.tweens.add({
      targets: note,
      y: targetY - 28,
      alpha: 0,
      duration: 900,
      ease: "Quad.easeOut",
      onComplete: () => note.destroy(),
    });
  }

  // ==================================================================
  // Cleanup
  // ==================================================================
  destroy() {
    this.toolChip.destroy();
    this.modal.destroy();
  }
}
