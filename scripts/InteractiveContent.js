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
  wetlands: {
    title: "Wetlands",
    color: "#9ecfe0",
    lines: [
      "Wetlands act like natural sponges — they absorb floodwater and release it slowly.",
      "Wetland plants and soil filter pollutants out of the water.",
      "They are vital rest stops for birds migrating across the world.",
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
