/* =====================================================================
   ForestScene - Level 1
   Objectives: collect trash, plant trees, rescue animals. Learn about
   deforestation, biodiversity and reforestation.
   ===================================================================== */

import BaseLevel from "./BaseLevel.js";
import { LEVEL_BY_SCENE } from "../scripts/Utilities.js";

export default class ForestScene extends BaseLevel {
  constructor() {
    super(LEVEL_BY_SCENE["ForestScene"]);
  }
}
