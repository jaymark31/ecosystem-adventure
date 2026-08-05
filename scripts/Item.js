/* =====================================================================
   Item
   Static registry of every item that can live in the player's inventory.
   Each entry describes how the item is shown in the HUD / inventory modal,
   whether it is a "tool" (selectable active item) and whether it is
   consumed when used.

   The registry keeps the InventoryManager and UI free of per-item logic:
   add a new entry here and the whole inventory system picks it up.
   ===================================================================== */

export const ITEMS = {
  // ----- Tools (selectable active items) ------------------------------
  trash_bag: {
    name: "Trash Bag",
    icon: "bag",
    tool: true,
    consumable: false,
    description: "A sturdy reusable bag for gathering litter.",
    purpose: "Required to collect trash and recyclables. Never runs out.",
  },
  tree_seed: {
    name: "Tree Seeds",
    icon: "seed",
    tool: true,
    consumable: true,
    description: "Seeds for planting native trees and coral.",
    purpose: "Required to plant trees. Consumed with each tree planted.",
  },
  rescue_kit: {
    name: "Animal Rescue Kit",
    icon: "kit",
    tool: true,
    consumable: true,
    description: "Bandages and gentle-care supplies for hurt animals.",
    purpose: "Required to rescue trapped animals. Consumed with each rescue.",
  },
  water_bucket: {
    name: "Water Bucket",
    icon: "water_bucket",
    tool: true,
    consumable: true,
    description: "A bucket of fresh, clean water.",
    purpose: "Required to restore dry or polluted water spots.",
  },
  coral_restoration_kit: {
    name: "Coral Restoration Kit",
    icon: "coral_kit",
    tool: true,
    consumable: true,
    description: "Frames, glue and baby coral fragments for rebuilding reefs.",
    purpose: "Required to restore coral reefs. Consumed with each reef restored.",
  },
  marine_rescue_kit: {
    name: "Marine Rescue Kit",
    icon: "marine_kit",
    tool: true,
    consumable: true,
    description: "Safe netting and gentle-care supplies for sea animals.",
    purpose: "Required to free trapped sea animals. Consumed with each rescue.",
  },
  communication_device: {
    name: "Communication Device",
    icon: "comm_device",
    tool: true,
    consumable: false,
    description: "A waterproof radio that calls the Ocean Patrol.",
    purpose: "Required to report oil spills. Never runs out.",
  },
  native_plant_kit: {
    name: "Native Plant Kit",
    icon: "native_plant_kit",
    tool: true,
    consumable: true,
    description: "Native grass seeds and rich soil for sowing healthy grassland.",
    purpose: "Required to sow native grasses. Consumed with each planting.",
  },
  habitat_repair_kit: {
    name: "Habitat Repair Kit",
    icon: "habitat_repair_kit",
    tool: true,
    consumable: true,
    description: "Twine, stakes and soft bedding for mending nests and burrows.",
    purpose: "Required to free trapped herds and repair habitats. Consumed with each use.",
  },
  binoculars: {
    name: "Binoculars",
    icon: "binoculars",
    tool: true,
    consumable: false,
    description: "Strong lenses for observing wildlife from a safe distance.",
    purpose: "Required to observe wildlife from the towers. Never runs out.",
  },
  water_purification_kit: {
    name: "Water Purification Kit",
    icon: "water_purification_kit",
    tool: true,
    consumable: true,
    description: "Filters, tablets and a net for scrubbing murky wetland water.",
    purpose: "Required to clean polluted water pools. Consumed with each pool cleaned.",
  },
  aquatic_plant_kit: {
    name: "Aquatic Plant Kit",
    icon: "aquatic_plant_kit",
    tool: true,
    consumable: true,
    description: "Water lilies, cattails and rich pond soil for replanting the marsh.",
    purpose: "Required to plant aquatic plants. Consumed with each planting.",
  },
  wildlife_observation_camera: {
    name: "Wildlife Observation Camera",
    icon: "wildlife_observation_camera",
    tool: true,
    consumable: false,
    description: "A long-lens camera for photographing rare wetland wildlife.",
    purpose: "Required to photograph wildlife from the towers. Never runs out.",
  },
  erosion_control_kit: {
    name: "Erosion Control Kit",
    icon: "erosion_control_kit",
    tool: true,
    consumable: true,
    description: "Native ground cover, straw mats and stakes that bind bare mountain soil.",
    purpose: "Required to stabilize eroding slopes. Consumed with each slope restored.",
  },
  mountain_rescue_kit: {
    name: "Mountain Rescue Kit",
    icon: "mountain_rescue_kit",
    tool: true,
    consumable: true,
    description: "Climbing rope, warm blankets and gentle-care supplies for high-altitude animals.",
    purpose: "Required to free endangered mountain wildlife. Consumed with each rescue.",
  },
  environmental_survey_drone: {
    name: "Survey Drone",
    icon: "environmental_survey_drone",
    tool: true,
    consumable: false,
    description: "A solar-powered drone that scans and safely shuts down illegal mining sites.",
    purpose: "Required to stop mining operations from the overlooks. Never runs out.",
  },

  // ----- Collectibles (non-tools) --------------------------------------
  recyclable: {
    name: "Recyclable Waste",
    icon: "plastic",
    tool: false,
    consumable: false,
    description: "Litter collected for the recycling centre.",
    purpose: "Every piece recycled keeps the ecosystem clean.",
  },
  eco_coin: {
    name: "Eco Coin",
    icon: "eco_coin",
    tool: false,
    consumable: false,
    description: "A shiny token earned for extra-good eco work.",
    purpose: "Bonus currency found hidden in the wild.",
  },
  eco_book: {
    name: "Eco Fact Card",
    icon: "eco_book",
    tool: false,
    consumable: false,
    description: "A collectible card full of nature facts.",
    purpose: "Unlocks an encyclopedia entry for this habitat.",
  },
};

/** Tool item id used for each mission action (or null if none required).
 *  Levels may override the tool for a specific objective via the objective's
 *  `tool` field (see the ocean LEVELS entry). */
export const TOOL_FOR_ACTION = {
  plant: "tree_seed",
  rescue: "rescue_kit",
  clean: "water_bucket",
  report: "communication_device",
  repair: "habitat_repair_kit",
  observe: "binoculars",
};

/** Returns the item definition, or null for unknown ids (old saves). */
export function getItem(id) {
  return ITEMS[id] || null;
}
