/* =====================================================================
   Inventory
   Tracks collected items during a level. Items are stored as a simple
   count map, e.g. { plastic: 3, seed: 2 }.
   ===================================================================== */

import GameState from "./GameState.js";

export default class Inventory {
  constructor() {
    this.items = GameState.inventory;
  }

  /** Add `qty` of an item type. Returns the new count. */
  add(item, qty = 1) {
    this.items[item] = (this.items[item] || 0) + qty;
    return this.items[item];
  }

  /** Remove `qty` of an item. Returns true if enough were available. */
  remove(item, qty = 1) {
    if (!this.has(item, qty)) return false;
    this.items[item] -= qty;
    if (this.items[item] <= 0) delete this.items[item];
    return true;
  }

  has(item, qty = 1) {
    return (this.items[item] || 0) >= qty;
  }

  count(item) {
    return this.items[item] || 0;
  }

  /** Total number of item "units" held. */
  get size() {
    return Object.values(this.items).reduce((a, b) => a + b, 0);
  }

  /** All item types currently held. */
  list() {
    return Object.entries(this.items).filter(([, n]) => n > 0);
  }
}
