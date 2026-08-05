/* =====================================================================
   InteractiveContent
   Static content for the reusable interaction system: educational
   signboard texts (shown via a non-blocking info popup when the player
   reads a sign) plus a small text-wrapping helper.

   Keep content here so gameplay scenes never hard-code prose.
   ===================================================================== */

export const SIGNBOARDS = {
  forests: {
    title: "Forests",
    color: "#7cc98a",
    lines: [
      "Trees breathe in carbon dioxide and release the oxygen we need to live.",
      "A single mature tree can absorb about 22 kg of CO₂ every year.",
      "Forests shelter most of Earth's land species and hold the soil in place.",
    ],
  },
  oceans: {
    title: "Oceans",
    color: "#9fd4f0",
    lines: [
      "The ocean covers 71% of Earth and produces about half of our oxygen.",
      "Most plastic in the sea starts on land and flows in through rivers.",
      "Plastic can take up to 500 years to break down — turtles often mistake bags for food.",
    ],
  },
  grasslands: {
    title: "Grasslands",
    color: "#d6e58f",
    lines: [
      "Grasslands store huge amounts of carbon in their deep roots.",
      "Grazing animals keep grasses healthy and return nutrients to the soil.",
      "Invasive vines can choke out the native plants that herds and insects need.",
    ],
  },
  foodchains: {
    title: "Grassland Food Chains",
    color: "#f2d53f",
    lines: [
      "Energy flows through the meadow: grass → grazing herd → predator.",
      "Break one link and the whole chain wobbles — lose the grass and the herds go hungry.",
      "Everything, from the tiniest beetle to the tallest predator, depends on the sun's energy.",
    ],
  },
  native_invasive: {
    title: "Native vs Invasive Species",
    color: "#7cc98a",
    lines: [
      "Native species evolved with their home and keep it in balance.",
      "Invasive species arrive without natural enemies and spread fast.",
      "Invasive plants steal light, water and space — that's why we pull them out.",
    ],
  },
  sustainable_land: {
    title: "Sustainable Land Management",
    color: "#c2a35a",
    lines: [
      "Grazing, planting and fire control must be balanced so the land can recover.",
      "Restoring native grasses and mending habitats helps nature heal itself.",
      "Healthy soil means cleaner air, clean water and food for generations to come.",
    ],
  },
  wetlands: {
    title: "Wetlands",
    color: "#9ecfe0",
    lines: [
      "Wetlands act like natural sponges — they absorb floodwater and release it slowly.",
      "Wetland plants and soil filter pollutants out of the water.",
      "They are vital rest stops for birds migrating across the world.",
    ],
  },
  wetland_ecosystems: {
    title: "Wetland Ecosystems",
    color: "#9ecfe0",
    lines: [
      "Marshes, swamps and bogs are all wetlands — land that is soaked with water for at least part of the year.",
      "They are among the most productive ecosystems on Earth, packed with more life per hectare than many forests.",
      "Healthy wetlands clean our water, buffer floods and give shelter to countless plants and animals.",
    ],
  },
  water_filtration: {
    title: "Water Filtration",
    color: "#9fd4f0",
    lines: [
      "Wetland plants and microbes trap silt, nutrients and pollutants as water flows through.",
      "That is why marshes are often called nature's kidneys — they filter the water we drink.",
      "Cleaning polluted pools helps the whole wetland filter fresh water again.",
    ],
  },
  flood_prevention: {
    title: "Flood Prevention",
    color: "#8fd4d0",
    lines: [
      "Wetland soil soaks up heavy rain like a giant sponge.",
      "Stored water is released slowly, so flood peaks downstream shrink.",
      "Draining wetlands removes that sponge — which is why floods have worsened in many regions.",
    ],
  },
  migratory_birds: {
    title: "Migratory Birds",
    color: "#cfe0ee",
    lines: [
      "Every year ducks, herons and cranes fly thousands of kilometres between summer and winter homes.",
      "Wetlands are crucial rest stops where they refuel on insects, fish and plants.",
      "Lose the wetlands and entire migrating flocks have nowhere safe to land.",
    ],
  },
  wetland_biodiversity: {
    title: "Wetland Biodiversity",
    color: "#7cc98a",
    lines: [
      "Frogs, turtles, dragonflies, fish and wading birds all share the wetland.",
      "Each species has a job — dragonflies eat pests, frogs control insects and birds spread seeds.",
      "A diverse wetland is a strong wetland, able to bounce back from disturbances.",
    ],
  },
  mountains: {
    title: "Mountains",
    color: "#cfe0ee",
    lines: [
      "Mountain forests hold the soil and feed rivers with clean water.",
      "Mining scars the slopes and washes harmful waste downstream.",
      "Different altitudes host different species — that makes mountain life so rich.",
    ],
  },
  biodiversity: {
    title: "Biodiversity",
    color: "#f2d53f",
    lines: [
      "Biodiversity is the variety of plants, animals, fungi and microbes.",
      "Every species plays a role — losing one can ripple through the whole web.",
      "The more diverse an ecosystem, the stronger and more resilient it is.",
    ],
  },
  recycling: {
    title: "Recycling",
    color: "#7cc98a",
    lines: [
      "Recycling turns used materials into new products.",
      "It saves resources and energy and keeps waste out of landfills and oceans.",
      "Reduce and reuse first — recycling comes third!",
    ],
  },
  climate: {
    title: "Climate Change",
    color: "#f4a261",
    lines: [
      "Burning coal, oil and gas releases carbon dioxide that traps heat.",
      "A warmer planet means melting ice, rising seas and wilder weather.",
      "Planting trees, saving energy and recycling all help cool the climate.",
    ],
  },
  water: {
    title: "Water Conservation",
    color: "#9fd4f0",
    lines: [
      "Fresh water is precious — less than 3% of Earth's water is fresh.",
      "Wetlands and mountain forests filter and store the water we drink.",
      "Turn off taps, fix leaks and avoid pollution to protect our water.",
    ],
  },
  plastic_pollution: {
    title: "Plastic Pollution",
    color: "#9fd4f0",
    lines: [
      "Around 8 million tonnes of plastic reach the ocean every year.",
      "Plastic can take up to 500 years to break down into tiny pieces.",
      "Turtles mistake bags for jellyfish, and rings and nets trap sea life.",
    ],
  },
  coral_reefs: {
    title: "Coral Reefs",
    color: "#ff9fd0",
    lines: [
      "Coral reefs cover less than 1% of the ocean floor but shelter 25% of marine species.",
      "They protect coastlines by absorbing wave energy from storms.",
      "Warm, stressed water makes corals lose their algae and turn white — coral bleaching.",
    ],
  },
  food_chains: {
    title: "Marine Food Chains",
    color: "#f2d53f",
    lines: [
      "In the sea, energy flows from tiny plankton up through fish, to seals, dolphins and whales.",
      "Break one link — like overfishing the small fish — and the whole chain suffers.",
      "Plastic pieces can be eaten by plankton, letting pollution climb the food chain.",
    ],
  },
  ocean_biodiversity: {
    title: "Ocean Biodiversity",
    color: "#7cc98a",
    lines: [
      "The ocean is home to more than a million known species and many more to discover.",
      "Mangroves, seagrass meadows and reefs are nursery grounds for young sea life.",
      "Protecting habitats keeps the ocean's web of life strong and healthy.",
    ],
  },
  sustainable_fishing: {
    title: "Sustainable Fishing",
    color: "#8fd4d0",
    lines: [
      "Sustainable fishing takes only what the sea can regrow.",
      "Avoiding overfishing and by-catch lets fish populations recover.",
      "Fishing responsibly means seafood for us AND a healthy ocean for the future.",
    ],
  },
  watersheds: {
    title: "Watersheds",
    color: "#9fd4f0",
    lines: [
      "A watershed is the entire land area that drains rain and snow into one river system.",
      "Mountain forests act like sponges — they soak up rainfall and release clean water slowly.",
      "Downhill towns drink the water these slopes collect, so a healthy peak means clean taps below.",
    ],
  },
  soil_erosion: {
    title: "Soil Erosion",
    color: "#c2a35a",
    lines: [
      "Bare, exposed slopes lose their soil to rain, wind and gravity.",
      "Mining strips away the vegetation that binds the earth with its roots.",
      "Erosion Control Kits and native trees hold the soil and stop rivers from turning brown.",
    ],
  },
  sustainable_forestry: {
    title: "Sustainable Forestry",
    color: "#7cc98a",
    lines: [
      "Forests can be harvested — but only at a rate they can regrow.",
      "Protecting old trees keeps soil in place and shelters rare wildlife.",
      "Native pines are replanted on cleared slopes to restore the watershed for good.",
    ],
  },
  endangered_species: {
    title: "Endangered Species",
    color: "#ffd2d2",
    lines: [
      "A species is endangered when so few remain that it could vanish.",
      "The mountain lynx, golden eagle, owl and mountain goat all face poaching and habitat loss.",
      "Every rescued animal is a step toward keeping this rare alpine web of life intact.",
    ],
  },
  responsible_mining: {
    title: "Responsible Mining",
    color: "#d9d2b8",
    lines: [
      "Mining can destroy fragile alpine habitats and pollute rivers with waste.",
      "Strong rules and safe techniques reduce the scars left on the land.",
      "Shutting down illegal mining lets the mountain slopes heal and recover.",
    ],
  },
};

/** True when `topic` has a signboard entry (safe lookup). */
export function getSignboard(topic) {
  return SIGNBOARDS[topic] || null;
}

/**
 * Split a block of text into lines no longer than `maxChars`.
 * Long words are hard-broken so no line can exceed the limit.
 * Returns an array of strings (always at least one entry).
 */
export function splitIntoLines(text, maxChars = 48) {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  if (!words.length) return [""];
  const lines = [];
  let cur = "";
  const push = (chunk) => {
    if (!cur) cur = chunk;
    else {
      lines.push(cur);
      cur = chunk;
    }
  };
  for (let w of words) {
    while (w.length > maxChars) {
      if (cur) {
        lines.push(cur);
        cur = "";
      }
      lines.push(w.slice(0, maxChars));
      w = w.slice(maxChars);
    }
    if (!w) continue;
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > maxChars) {
      push(w);
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}
