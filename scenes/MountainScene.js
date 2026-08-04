/* =====================================================================
   MountainScene - Level 5
   Objectives: stop illegal mining, plant mountain pines, protect
   endangered wildlife. Learn about soil erosion, watersheds and mountain
   biodiversity.
   ===================================================================== */

import BaseLevel from "./BaseLevel.js";
import { LEVEL_BY_SCENE } from "../scripts/Utilities.js";

export default class MountainScene extends BaseLevel {
  constructor() {
    super(LEVEL_BY_SCENE["MountainScene"]);
  }
}
