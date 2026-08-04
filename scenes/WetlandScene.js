/* =====================================================================
   WetlandScene - Level 4
   Objectives: clean polluted water, rescue migratory birds, restore
   aquatic plants. Learn about wetlands, water purification, flood control.
   ===================================================================== */

import BaseLevel from "./BaseLevel.js";
import { LEVEL_BY_SCENE } from "../scripts/Utilities.js";

export default class WetlandScene extends BaseLevel {
  constructor() {
    super(LEVEL_BY_SCENE["WetlandScene"]);
  }
}
