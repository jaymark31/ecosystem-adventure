/* =====================================================================
   InventoryManager
   A richer, reusable inventory layer built on top of GameState.inventory
   (the canonical count map). It adds item metadata, a selectable active
   tool, consumption safety and change events so UI can react automatically.

   Storage: quantities live in GameState.inventory so the existing
   checkpoint / save machinery keeps working unchanged.
   ===================================================================== */

import GameState from "./GameState.js";
import { ITEMS } from "./Item.js";

export default class InventoryManager {
  constructor() {
    this.items = GameState.inventory; // { itemId: qty } canonical store
    this._listeners = { change: [], select: [] };
  }

  // ------------------------------------------------------------------
  // Events
  // ------------------------------------------------------------------
  on(event, fn) {
    if (this._listeners[event]) this._listeners[event].push(fn);
    return this;
  }

  _emit(event, ...args) {
    (this._listeners[event] || []).forEach((fn) => fn(...args));
  }

  // ------------------------------------------------------------------
  // Querying
  // ------------------------------------------------------------------
  /** Number of `id` held (0 if none). */
  count(id) {
    return this.items[id] || 0;
  }

  /** True when at least `qty` of `id` are held. */
  has(id, qty = 1) {
    return this.count(id) >= qty;
  }

  /** Total number of item units held. */
  get size() {
    return Object.values(this.items).reduce((a, b) => a + b, 0);
  }

  /** All held items as `{ id, item, qty }`, ignoring unknown ids. */
  list() {
    return Object.entries(this.items)
      .filter(([id, qty]) => qty > 0 && ITEMS[id])
      .map(([id, qty]) => ({ id, item: ITEMS[id], qty }));
  }

  /** The currently selected active tool, or null. */
  get selected() {
    const id = GameState.selectedTool;
    if (!id || !this.has(id)) return null;
    return { id, item: ITEMS[id], qty: this.count(id) };
  }

  // ------------------------------------------------------------------
  // Mutations
  // ------------------------------------------------------------------
  /** Add `qty` of `id`. Returns true if the id is known. */
  add(id, qty = 1) {
    if (!ITEMS[id]) return false;
    this.items[id] = this.count(id) + qty;
    this._emit("change", id, qty);
    return true;
  }

  /** Remove `qty` of `id`. Returns false when not enough are held. */
  remove(id, qty = 1) {
    if (!this.has(id, qty)) return false;
    this.items[id] = this.count(id) - qty;
    if (this.items[id] <= 0) {
      delete this.items[id];
      if (GameState.selectedTool === id) GameState.selectedTool = null;
    }
    this._emit("change", id, -qty);
    return true;
  }

  /** Select `id` as the active tool. Pass null to deselect. */
  select(id) {
    if (id && !this.has(id)) return false;
    GameState.selectedTool = id;
    this._emit("select", id);
    return true;
  }

  // ------------------------------------------------------------------
  // Convenience helpers
  // ------------------------------------------------------------------
  /** Grant up to `qty` without going below what the player already has. */
  ensure(id, qty) {
    if (this.count(id) < qty) this.add(id, qty - this.count(id));
  }

  /**
   * Grant the starting tools for a level, based on its objectives.
   * Each objective may declare its own `tool` (and `startingQty`); the
   * legacy objective-key mapping below keeps older level configs working.
   * Auto-selects the first available tool when nothing is selected.
   */
  grantStartingTools(levelConfig) {
    const legacy = {
      trash: ["trash_bag", 1],
      plant: ["tree_seed", 5],
      rescue: ["rescue_kit", 3],
      clean: ["water_bucket", 1],
      report: ["communication_device", 1],
    };
    const grants = {};
    (levelConfig.objectives || []).forEach((o) => {
      const tool = o.tool || (legacy[o.key] && legacy[o.key][0]);
      if (!tool) return;
      const qty = o.tool ? o.startingQty || 1 : legacy[o.key][1];
      grants[tool] = Math.max(grants[tool] || 0, qty);
    });
    (levelConfig.bonusTools || []).forEach((t) => {
      if (t && t.id) grants[t.id] = Math.max(grants[t.id] || 0, t.qty || 1);
    });
    Object.entries(grants).forEach(([id, qty]) => this.ensure(id, qty));
    if (!GameState.selectedTool || !this.has(GameState.selectedTool)) {
      const first = this.list().find((e) => e.item.tool);
      if (first) GameState.selectedTool = first.id;
    }
  }

  // ------------------------------------------------------------------
  // Checkpoint helpers (plain data, no events on restore)
  // ------------------------------------------------------------------
  toCheckpointData() {
    return { inventory: GameState.inventory, selectedTool: GameState.selectedTool };
  }
}
