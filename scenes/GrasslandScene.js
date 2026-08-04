/* =====================================================================
   GrasslandScene - Level 3
   Objectives: remove invasive plants, protect grazing animals, restore
   native grasses. Learn about food chains and habitat conservation.
   ===================================================================== */

import BaseLevel from "./BaseLevel.js";
import { LEVEL_BY_SCENE } from "../scripts/Utilities.js";

export default class GrasslandScene extends BaseLevel {
  constructor() {
    super(LEVEL_BY_SCENE["GrasslandScene"]);
  }
}
