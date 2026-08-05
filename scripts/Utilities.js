/* =====================================================================
   Utilities
   Shared constants, level configurations, quiz banks, facts, achievements,
   encyclopedia entries and small helper functions used across the game.

   All game data lives here so gameplay scenes stay focused on behaviour.
   ===================================================================== */

export const GAME_TITLE = "Ecosystem Adventure: Save Our Planet";
export const GAME_VERSION = "1.0.0";

// ---------------------------------------------------------------------
// Colour palette
// Chosen to be friendly for common colour-vision deficiencies: hues are
// separated (blue-green / orange) with strong lightness contrast and the
// UI always pairs colour with a shape / icon, never colour alone.
// ---------------------------------------------------------------------
export const PALETTE = {
  green: 0x2e8b57,
  greenDark: 0x1f5c3b,
  greenLight: 0x7cc98a,
  orange: 0xf4a261,
  orangeDark: 0xc86b2e,
  blue: 0x2f7fb5,
  blueDark: 0x1b4f73,
  yellow: 0xf2d53f,
  red: 0xd94f4f,
  brown: 0x8a5a2b,
  cream: 0xf7f1e3,
  dark: 0x15302a,
  water: 0x2f9ed6,
  waterDeep: 0x1e6f9f,
  sand: 0xe7d7a1,
  snow: 0xeef5f8,
  rock: 0x8d8d92,
  trash: 0x9aa7ad,
  toxic: 0x9bd64f,
};

// ---------------------------------------------------------------------
// Difficulty settings
// ---------------------------------------------------------------------
export const DIFFICULTIES = {
  easy: {
    label: "Easy",
    targetMult: 1,
    time: 900,
    hazardDamage: 5,
    enemyMult: 1,
    scoreBonus: 1,
    color: 0x2e8b57,
  },
  medium: {
    label: "Medium",
    targetMult: 1.2,
    time: 720,
    hazardDamage: 7,
    enemyMult: 1.35,
    scoreBonus: 1.25,
    color: 0xf4a261,
  },
  hard: {
    label: "Hard",
    targetMult: 1.5,
    time: 540,
    hazardDamage: 10,
    enemyMult: 1.75,
    scoreBonus: 1.5,
    color: 0xd94f4f,
  },
};

// ---------------------------------------------------------------------
// Level definitions for all five ecosystems.
// Each entry drives the shared BaseLevel scene (objectives, hazards,
// theme, audio and decorations).
// ---------------------------------------------------------------------
export const LEVELS = [
  {
    key: "forest",
    sceneKey: "ForestScene",
    order: 1,
    title: "The Whispering Forest",
    subtitle: "Level 1",
    bgColor: "#8fd3e8",
    groundTheme: "forest",
    learn: ["Deforestation", "Biodiversity", "Reforestation"],
    intro:
      "A thriving forest is being littered with trash and logged illegally. " +
      "Its animals are trapped and trees are vanishing. Restore this woodland!",
    npc: {
      name: "Ranger Rosa",
      x: 5,
      y: 4,
      message:
        "Welcome, Eco Ranger! This forest is losing its balance. Pick up the " +
        "trash, plant new trees on the glowing patches, and free the trapped " +
        "animals. Watch out for illegal loggers!",
    },
    world: { w: 3200, h: 2000 },
    objectives: [
      { key: "trash", label: "Collect trash items", baseTarget: 15, type: "collect", icon: "plastic", points: 15 },
      { key: "plant", label: "Plant new trees", baseTarget: 10, type: "plant", icon: "tree", points: 20 },
      { key: "rescue", label: "Rescue trapped animals", baseTarget: 3, type: "rescue", icon: "fox", points: 40 },
    ],
    pickups: ["plastic", "glass", "paper", "metal"],
    interactables: { plant: "tree", rescue: "cage_fox" },
    enemies: [
      { type: "logger", count: 3, speed: 60, range: 260 },
      { type: "cloud", count: 2, speed: 45, range: 320 },
    ],
    ambience: "forest",
    music: "forest",
    particles: "leaves",
    fact: "One mature tree can absorb about 22 kilograms of carbon dioxide every year.",
  },
  {
    key: "ocean",
    sceneKey: "OceanScene",
    order: 2,
    title: "The Coral Sea",
    subtitle: "Level 2",
    bgColor: "#5cc2e8",
    groundTheme: "ocean",
    learn: ["Marine ecosystems", "Plastic pollution", "Coral reefs", "Ocean biodiversity", "Sustainable fishing"],
    healthLabel: "OCEAN HEALTH",
    intro:
      "The ocean is drowning in plastic. Sea turtles are tangled in nets, an " +
      "oil spill threatens the reef, and the corals are turning white. Dive in " +
      "and restore the blue heart of the planet!",
    npc: {
      name: "Captain Coral",
      x: 5,
      y: 4,
      message:
        "Ahoy, Eco Ranger! Remove the plastic from the sea, free the sea turtles, " +
        "fish and seabirds from the nets, plant coral on the glowing reef patches, " +
        "and report the oil spill to the Ocean Patrol with your Communication Device. " +
        "Avoid the drifting spills!",
    },
    world: { w: 3200, h: 2000 },
    objectives: [
      {
        key: "trash",
        title: "Clean Up Plastic Waste",
        label: "Remove plastic waste",
        baseTarget: 15,
        type: "collect",
        icon: "plastic",
        points: 15,
        reward: 150,
        tool: "trash_bag",
      },
      {
        key: "rescue",
        title: "Rescue Trapped Sea Animals",
        label: "Rescue sea animals",
        baseTarget: 5,
        type: "rescue",
        icon: "turtle",
        points: 40,
        reward: 200,
        tool: "marine_rescue_kit",
        startingQty: 5,
      },
      {
        key: "plant",
        title: "Restore Coral Reefs",
        label: "Restore coral reefs",
        baseTarget: 5,
        type: "plant",
        icon: "coral",
        points: 40,
        reward: 200,
        tool: "coral_restoration_kit",
        startingQty: 5,
      },
      {
        key: "report",
        title: "Report the Oil Spill",
        label: "Report the oil spill",
        baseTarget: 1,
        type: "report",
        icon: "comm_device",
        points: 50,
        reward: 100,
        tool: "communication_device",
      },
    ],
    pickups: ["plastic", "bag", "ring"],
    interactables: {
      plant: "coral",
      rescue: [
        { texture: "cage_turtle", free: "turtle", label: "Free the sea turtle", points: 40, count: 2 },
        { texture: "cage_fish", free: "fish", label: "Free the sea fish", points: 40, count: 2 },
        { texture: "cage_seabird", free: "seabird", label: "Free the seabird", points: 40, count: 1 },
      ],
      report: "radio",
    },
    signs: ["plastic_pollution", "coral_reefs", "food_chains", "ocean_biodiversity", "sustainable_fishing"],
    npcs: [
      {
        name: "Dr. Waverly",
        texture: "npc_biologist",
        message:
          "I study the reef. Corals are living animals — when the water warms they " +
          "stress out and lose their algae, turning white. Restoring reefs also " +
          "protects the shore from storms.",
      },
      {
        name: "Lifeguard Leo",
        texture: "npc_lifeguard",
        message:
          "I keep swimmers safe, but lately I'm rescuing more animals than people! " +
          "Plastic rings and nets are the worst — they trap everything. Thanks for " +
          "helping clean the sea.",
      },
      {
        name: "Fisher Fenn",
        texture: "npc_fisher",
        message:
          "Sustainable fishing means taking only what we need and letting the sea " +
          "recover. An oil spill would ruin our fishing grounds for years — that's " +
          "why reporting it matters.",
      },
      {
        name: "Volunteer Vera",
        texture: "npc_volunteer",
        message:
          "Every weekend we pick up beach trash before it reaches the waves. Small " +
          "actions add up — thousands of tiny hands can clear an entire beach!",
      },
    ],
    enemies: [
      { type: "oilspill", count: 3, speed: 40, range: 300 },
      { type: "plasticheap", count: 2, speed: 50, range: 260 },
    ],
    ambience: "ocean",
    music: "ocean",
    particles: "sparkles",
    fact: "Coral reefs cover less than 1% of the ocean floor yet support about 25% of all marine species.",
  },
  {
    key: "grassland",
    sceneKey: "GrasslandScene",
    order: 3,
    title: "The Golden Grassland",
    completeTitle: "Grassland Restored!",
    subtitle: "Level 3",
    bgColor: "#bfe3a8",
    groundTheme: "grassland",
    healthLabel: "GRASSLAND HEALTH",
    learn: ["Grassland ecosystems", "Food chains", "Native vs invasive species", "Biodiversity", "Sustainable land management"],
    intro:
      "Invasive plants are crowding out the native grasses, grazing animals are in " +
      "danger and their homes are falling apart. Rip out the invaders, sow native " +
      "grasses, protect the herds and repair the nests and burrows!",
    npc: {
      name: "Savanna Sam",
      x: 5,
      y: 4,
      message:
        "Howdy, Eco Ranger! Rip out those spiky invasive weeds, sow native grasses " +
        "with your Native Plant Kit, free the grazing herds and rebuild the broken " +
        "nests and burrows with the Habitat Repair Kit. Spot wildlife with your " +
        "binoculars from the towers — and put out any small grass fires you find!",
    },
    world: { w: 3200, h: 3000 },
    objectives: [
      {
        key: "remove",
        title: "Remove Invasive Plants",
        label: "Remove invasive plants",
        baseTarget: 10,
        type: "remove",
        icon: "invasive",
        points: 15,
        reward: 150,
      },
      {
        key: "plant",
        title: "Plant Native Grasses",
        label: "Sow native grasses",
        baseTarget: 8,
        type: "plant",
        icon: "grass",
        points: 20,
        reward: 180,
        tool: "native_plant_kit",
        startingQty: 10,
      },
      {
        key: "rescue",
        title: "Protect Grazing Animals",
        label: "Protect grazing animals",
        baseTarget: 5,
        type: "rescue",
        icon: "deer",
        points: 30,
        reward: 200,
        tool: "habitat_repair_kit",
        startingQty: 12,
      },
      {
        key: "repair",
        title: "Repair Animal Habitats",
        label: "Repair animal habitats",
        baseTarget: 4,
        type: "repair",
        icon: "nest",
        points: 25,
        reward: 150,
        tool: "habitat_repair_kit",
        startingQty: 8,
      },
    ],
    bonusTools: [{ id: "binoculars", qty: 1 }],
    pickups: [],
    interactables: {
      plant: "native_grass_seed",
      rescue: [
        { texture: "cage_deer", free: "deer", label: "Free the trapped deer", points: 30, count: 3 },
        { texture: "cage_rabbit", free: "rabbit", label: "Free the trapped rabbit", points: 30, count: 3 },
      ],
      remove: "invasive",
      repair: [
        { texture: "nest_broken", restored: "nest", label: "Repair the bird nest", points: 25, count: 2 },
        { texture: "burrow_collapsed", restored: "burrow", label: "Rebuild the rabbit burrow", points: 25, count: 2 },
      ],
    },
    signs: ["grasslands", "foodchains", "native_invasive", "biodiversity", "sustainable_land"],
    npcs: [
      {
        name: "Researcher River",
        texture: "npc_biologist",
        message:
          "I'm studying how deep grass roots lock away carbon. Every native grass " +
          "you sow stores a little more carbon in the soil — that's how a healthy " +
          "grassland helps cool the whole planet.",
      },
      {
        name: "Farmer Fern",
        texture: "npc_farmer",
        message:
          "Invasive weeds crowd out the native grass my grazing animals need. Pull " +
          "them out and mend the fences and shelters — a healthy pasture feeds " +
          "everyone, people and herds alike!",
      },
      {
        name: "Guide Gaia",
        texture: "npc_guide",
        message:
          "Look for animal tracks and rare flowers as you roam. Climb the observation " +
          "towers and use your binoculars to spot species across the plains — every " +
          "creature here has its own story to tell.",
      },
    ],
    enemies: [
      { type: "fire", count: 2, speed: 55, range: 300 },
      { type: "vine", count: 2, speed: 40, range: 280 },
    ],
    ambience: "wind",
    music: "grassland",
    particles: "leaves",
    fact: "Grasslands are home to lions, elephants, bison and billions of grazing animals — and their deep roots store huge amounts of carbon.",
  },
  {
    key: "wetland",
    sceneKey: "WetlandScene",
    order: 4,
    title: "The Sacred Wetlands",
    subtitle: "Level 4",
    bgColor: "#9ecfe0",
    groundTheme: "wetland",
    healthLabel: "WETLAND HEALTH",
    completeTitle: "Wetlands Restored!",
    learn: ["Wetland ecosystems", "Water purification", "Flood prevention", "Migratory birds", "Wetland biodiversity"],
    intro:
      "The wetlands filter our water and protect us from floods, but toxic waste " +
      "and litter are poisoning them. Clean the murky pools with your Water " +
      "Purification Kit, plant aquatic plants, free the trapped animals and clear " +
      "away the waste!",
    npc: {
      name: "Willow the Wren",
      x: 5,
      y: 4,
      message:
        "Cheep-cheep! This wetland is sick. Clean the murky pools with your Water " +
        "Purification Kit, plant water lilies, free my trapped friends and clear " +
        "away the litter. Use your observation camera at the towers to photograph " +
        "the rare birds — and avoid the toxic waste!",
    },
    world: { w: 3000, h: 3000 },
    objectives: [
      {
        key: "clean",
        title: "Clean Polluted Water",
        label: "Clean polluted water pools",
        baseTarget: 6,
        type: "clean",
        icon: "droplet",
        points: 30,
        reward: 180,
        tool: "water_purification_kit",
        startingQty: 8,
      },
      {
        key: "plant",
        title: "Plant Aquatic Plants",
        label: "Restore aquatic plants",
        baseTarget: 8,
        type: "plant",
        icon: "lily",
        points: 20,
        reward: 180,
        tool: "aquatic_plant_kit",
        startingQty: 10,
      },
      {
        key: "rescue",
        title: "Rescue Trapped Wetland Animals",
        label: "Rescue wetland animals",
        baseTarget: 6,
        type: "rescue",
        icon: "turtle",
        points: 40,
        reward: 220,
        tool: "rescue_kit",
        startingQty: 7,
      },
      {
        key: "trash",
        title: "Remove Waste from the Wetland",
        label: "Remove wetland waste",
        baseTarget: 15,
        type: "collect",
        icon: "plastic",
        points: 15,
        reward: 150,
        tool: "trash_bag",
      },
    ],
    bonusTools: [{ id: "wildlife_observation_camera", qty: 1 }],
    pickups: ["plastic", "bag", "glass"],
    interactables: {
      plant: "lily",
      clean: "polluted",
      rescue: [
        { texture: "cage_turtle", free: "turtle", label: "Free the trapped turtle", points: 40, count: 2 },
        { texture: "cage_bird", free: "bird", label: "Free the trapped bird", points: 40, count: 2 },
        { texture: "cage_frog", free: "frog", label: "Free the trapped frog", points: 40, count: 2 },
      ],
    },
    signs: ["wetland_ecosystems", "water_filtration", "flood_prevention", "migratory_birds", "wetland_biodiversity"],
    npcs: [
      {
        name: "Wetland Conservation Officer",
        texture: "npc_biologist",
        message:
          "I patrol these pools every day. Wetlands filter our drinking water and " +
          "shield towns from floods — losing them would be a disaster for people " +
          "and wildlife alike. Every pool you clean helps!",
      },
      {
        name: "Bird Watcher",
        texture: "npc_guide",
        message:
          "Look up! Flocks of ducks, herons and cranes stop here to rest on their " +
          "long migrations. Photograph them with your observation camera from the " +
          "towers — and keep the water clean so they keep coming back.",
      },
      {
        name: "Environmental Volunteer",
        texture: "npc_volunteer",
        message:
          "After heavy rain, plastic washes straight into the marsh. We pick up " +
          "litter every weekend, but there's always more. Grab your trash bag and " +
          "help us give the wetland a clean bill of health!",
      },
      {
        name: "Local Fisher",
        texture: "npc_fisher",
        message:
          "I've fished these waters my whole life. When the wetland is healthy, the " +
          "fish thrive and the town thrives too. Polluted water poisons the fish — " +
          "and the people who eat them. Thank you for caring for our marsh.",
      },
    ],
    enemies: [
      { type: "toxic", count: 3, speed: 42, range: 300 },
      { type: "cloud", count: 1, speed: 40, range: 320 },
    ],
    ambience: "water",
    music: "wetland",
    particles: "rain",
    fact: "Wetlands act like giant natural sponges and kidneys — they filter pollutants and absorb floodwaters, and one acre can hold up to a million gallons of floodwater.",
  },
  {
    key: "mountain",
    sceneKey: "MountainScene",
    order: 5,
    title: "The Mountain Peaks",
    subtitle: "Level 5",
    quizPass: 60, // the Mountain Quiz only needs 60% to count as passed
    bgColor: "#aebfd8",
    groundTheme: "mountain",
    healthLabel: "MOUNTAIN HEALTH",
    completeTitle: "Peaks Restored!",
    learn: ["Mountain ecosystems", "Watersheds", "Soil erosion", "Wildlife conservation", "Sustainable land management"],
    intro:
      "Illegal miners are carving scars into the high peaks and the mountain forests " +
      "that guard our watersheds are vanishing. Use your survey drone to shut down " +
      "the mining sites, stabilize the eroding slopes, plant native pines and free " +
      "the endangered wildlife. The summits are counting on you!",
    npc: {
      name: "Old Oak (the Wise)",
      x: 5,
      y: 4,
      message:
        "Hail, Eco Ranger. Shut down those mining drills with your survey drone, " +
        "stabilize the eroding slopes with your Erosion Control Kit and plant mountain " +
        "pines on the bare slopes. Free the endangered lynx, eagles and owls from the " +
        "poacher traps. Beware the toxic seepage!",
    },
    world: { w: 3500, h: 3500 },
    objectives: [
      {
        key: "stop",
        title: "Stop Illegal Mining",
        label: "Stop illegal mining sites",
        baseTarget: 3,
        type: "stop",
        icon: "drill",
        points: 25,
        reward: 200,
        tool: "environmental_survey_drone",
        startingQty: 1,
      },
      {
        key: "erosion",
        title: "Prevent Soil Erosion",
        label: "Stabilize eroding slopes",
        baseTarget: 6,
        type: "erosion",
        icon: "eroded",
        points: 25,
        reward: 220,
        tool: "erosion_control_kit",
        startingQty: 12,
      },
      {
        key: "plant",
        title: "Restore the Watershed",
        label: "Plant native watershed trees",
        baseTarget: 10,
        type: "plant",
        icon: "pine",
        points: 20,
        reward: 200,
        tool: "tree_seed",
        startingQty: 12,
      },
      {
        key: "rescue",
        title: "Protect Endangered Wildlife",
        label: "Rescue endangered animals",
        baseTarget: 5,
        type: "rescue",
        icon: "lynx",
        points: 40,
        reward: 250,
        tool: "mountain_rescue_kit",
        startingQty: 12,
      },
    ],
    pickups: ["plastic", "metal", "glass"],
    interactables: {
      plant: "pine",
      stop: "drill",
      erosion: "eroded",
      rescue: [
        { texture: "cage_lynx", free: "lynx", label: "Free the trapped lynx", points: 40, count: 3 },
        { texture: "cage_eagle", free: "eagle", label: "Free the trapped golden eagle", points: 40, count: 3 },
        { texture: "cage_goat", free: "mountain_goat", label: "Free the trapped mountain goat", points: 40, count: 2 },
        { texture: "cage_owl", free: "owl", label: "Free the trapped owl", points: 40, count: 2 },
      ],
    },
    bonusTools: [{ id: "trash_bag", qty: 1 }],
    signs: ["mountains", "watersheds", "soil_erosion", "sustainable_forestry", "endangered_species", "responsible_mining"],
    npcs: [
      {
        name: "Park Ranger",
        texture: "npc_researcher",
        message:
          "These peaks are home to lynx, golden eagles and mountain goats. Every tree " +
          "we plant holds the soil and keeps our watersheds clean — the towns below " +
          "drink the water these slopes collect.",
      },
      {
        name: "Glacier Scientist",
        texture: "npc_biologist",
        message:
          "I study the ice and snow on the summits. Warmer weather and bare slopes " +
          "mean more erosion and less clean meltwater. Erosion Control Kits and native " +
          "pines are our best tools against the scars.",
      },
      {
        name: "Mountain Volunteer",
        texture: "npc_volunteer",
        message:
          "We carry out the trash that careless hikers leave behind and repair trails. " +
          "Grab your trash bag and rescue kit — every piece of litter and every freed " +
          "animal keeps this fragile peak alive.",
      },
      {
        name: "Summit Guide",
        texture: "npc_guide",
        message:
          "I've guided climbers up these slopes for years. When the miners move in, " +
          "the wildlife disappears and the rivers turn brown. Use your survey drone " +
          "from the overlooks to scan the mines safely, then shut them down!",
      },
    ],
    enemies: [
      { type: "miner", count: 3, speed: 58, range: 300 },
      { type: "toxic", count: 2, speed: 40, range: 320 },
    ],
    ambience: "mountain",
    music: "mountain",
    particles: "snow",
    fact: "Mountain forests hold the soil and feed rivers downstream — one mountain watershed can supply water to millions of people.",
  },
];

// Convenience lookups
export const LEVEL_BY_KEY = {};
export const LEVEL_BY_SCENE = {};
for (const lvl of LEVELS) {
  LEVEL_BY_KEY[lvl.key] = lvl;
  LEVEL_BY_SCENE[lvl.sceneKey] = lvl;
}

// ---------------------------------------------------------------------
// Educational facts (shown on loading screens and menus)
// ---------------------------------------------------------------------
export const FACTS = [
  "One mature tree can absorb approximately 22 kilograms of carbon dioxide each year.",
  "Coral reefs support about 25% of marine species.",
  "Recycling paper helps reduce the need to cut down trees.",
  "Wetlands filter pollution and can hold back floodwaters.",
  "Forests cover about 31% of Earth's land surface.",
  "Plastic can take up to 500 years to decompose in nature.",
  "A single straw can travel thousands of kilometres into the ocean.",
  "Grasslands store almost 30% of the world's soil carbon.",
  "Cutting down forests increases soil erosion and carbon in the air.",
  "Every action you take — planting, recycling, cleaning — adds to a healthier Earth.",
  "Sea turtles are vital to ocean ecosystems; they keep seagrass beds healthy.",
  "Mountain glaciers store fresh water that billions of people depend on.",
  "Biodiversity means variety of life — plants, animals, fungi and microbes.",
  "A food chain shows who eats whom; if one link disappears, the chain can break.",
  "Climate change is caused mainly by greenhouse gases from human activities.",
  "Burning coal, oil and gas adds carbon dioxide that traps heat in our atmosphere.",
];

// ---------------------------------------------------------------------
// Quiz question banks (5 random questions are drawn from each level bank)
// Each question: { q, options[4], answer: index, explain }
// ---------------------------------------------------------------------
export const QUIZ_BANK = {
  forest: [
    {
      q: "Why are forests important for the planet?",
      options: ["They produce oxygen and store carbon", "They only provide wood", "They cause erosion", "They remove all water"],
      answer: 0,
      explain: "Trees release oxygen and absorb carbon dioxide, making forests vital lungs of the planet.",
    },
    {
      q: "What is deforestation?",
      options: ["Planting more trees", "The clearing of forests for other uses", "A type of tree disease", "Protecting wildlife"],
      answer: 1,
      explain: "Deforestation is the large-scale removal of forests, which destroys habitats and releases stored carbon.",
    },
    {
      q: "Biodiversity refers to...",
      options: ["Only the number of animals", "The variety of life in an area", "The height of trees", "The colour of plants"],
      answer: 1,
      explain: "Biodiversity is the variety of plants, animals, fungi and microorganisms living in an ecosystem.",
    },
    {
      q: "Which of these best helps restore a damaged forest?",
      options: ["Replanting native trees", "Burning the undergrowth", "Cutting all old trees", "Draining the rivers"],
      answer: 0,
      explain: "Reforestation with native species restores habitats, soil and carbon storage.",
    },
    {
      q: "How does forest loss affect the climate?",
      options: ["It cools the Earth", "It releases stored carbon, warming the climate", "It has no effect", "It produces oxygen"],
      answer: 1,
      explain: "When forests are cut or burned, the carbon they stored is released as carbon dioxide, a greenhouse gas.",
    },
    {
      q: "Why do animals need connected forest corridors?",
      options: ["To migrate and find food", "To build nests", "To stay in one place", "To slow their growth"],
      answer: 0,
      explain: "Corridors let animals travel safely between habitats, boosting genetic diversity and survival.",
    },
  ],
  ocean: [
    {
      q: "Where does most ocean plastic pollution come from?",
      options: ["Land-based waste carried to the sea", "Whales", "Salt", "Seagrass"],
      answer: 0,
      explain: "Most marine litter enters the ocean from rivers and coastlines carrying land-based waste.",
    },
    {
      q: "Why are coral reefs so important?",
      options: ["They protect coasts and support 25% of marine life", "They make the water salty", "They are only tourist attractions", "They cool the ocean"],
      answer: 0,
      explain: "Reefs shelter thousands of species and shield coastlines from waves and storms.",
    },
    {
      q: "What causes coral bleaching?",
      options: ["Sea turtles eating coral", "Warm water and stress", "Too many fish", "Rainfall"],
      answer: 1,
      explain: "Rising ocean temperatures stress corals, making them expel their algae and turn white — often fatally.",
    },
    {
      q: "How long can plastic persist in the ocean?",
      options: ["A few days", "One year", "Up to hundreds of years", "It dissolves instantly"],
      answer: 2,
      explain: "Plastic can take up to 500 years to break down, harming wildlife for centuries.",
    },
    {
      q: "Which of these helps protect sea turtles?",
      options: ["Reducing plastic waste", "Catching them", "Feeding them bread", "Removing seagrass"],
      answer: 0,
      explain: "Less plastic means fewer turtles tangled in debris or mistaking bags for jellyfish.",
    },
    {
      q: "Why do we call the ocean Earth's blue lung?",
      options: ["It produces most of our oxygen", "It is blue", "It swallows ships", "It has no life"],
      answer: 0,
      explain: "Marine phytoplankton produce about half of the oxygen we breathe.",
    },
  ],
  grassland: [
    {
      q: "What is a food chain in a grassland?",
      options: ["Grass → herbivore → predator", "Predator → herbivore → grass", "Grass → rock → water", "Sun → rock → soil"],
      answer: 0,
      explain: "Energy flows from plants to herbivores to predators — each link depends on the one below.",
    },
    {
      q: "Why do deep grassland roots matter for the climate?",
      options: ["They store carbon in the soil", "They grow flowers", "They attract bees only", "They break rocks"],
      answer: 0,
      explain: "Grassland soils store huge amounts of carbon, helping regulate the climate.",
    },
    {
      q: "What is an invasive species?",
      options: ["A native plant", "A species that spreads and harms its new ecosystem", "A harmless insect", "A migratory bird"],
      answer: 1,
      explain: "Invasive species have no natural enemies in their new home and can outcompete native life.",
    },
    {
      q: "Why do grazing animals help the grassland?",
      options: ["They trample everything", "Their grazing trims grass and fertilises soil", "They eat all seeds", "They dig up roots"],
      answer: 1,
      explain: "Moderate grazing keeps grasses healthy and returns nutrients to the soil through dung.",
    },
    {
      q: "What happens if the herbivore link of a food chain disappears?",
      options: ["Nothing changes", "Plants grow wild and predators starve", "Predators get more food", "The chain gets longer"],
      answer: 1,
      explain: "Without herbivores, plants overgrow and predators lose their prey — the whole chain can break.",
    },
    {
      q: "How can people protect grassland habitats?",
      options: ["Prevent habitat conversion and invasive species", "Burn all the grass", "Fence every animal in", "Drain the soil"],
      answer: 0,
      explain: "Conserving intact grassland and controlling invaders protects the species that live there.",
    },
    {
      q: "Why is biodiversity important for a grassland?",
      options: ["Different species make the ecosystem stronger and more resilient", "Only one species should dominate", "Biodiversity makes grass grow slower", "Animals matter more than plants"],
      answer: 0,
      explain: "A rich mix of plants and animals keeps the food web stable — if one species struggles, others can fill its role.",
    },
  ],
  wetland: [
    {
      q: "Why are wetlands important?",
      options: ["They filter water and control floods", "They create pollution", "They destroy forests", "None of the above"],
      answer: 0,
      explain: "Wetlands act as natural filters and sponges, cleaning water and absorbing floodwater.",
    },
    {
      q: "Which of these is a wetland?",
      options: ["A swamp", "A desert", "A glacier", "A volcano"],
      answer: 0,
      explain: "Swamps, marshes, bogs and fens are all types of wetlands.",
    },
    {
      q: "Why do migratory birds stop at wetlands?",
      options: ["To rest and feed on long journeys", "To build cities", "To sunbathe", "To drink soda"],
      answer: 0,
      explain: "Wetlands are vital rest stops with food and shelter for birds migrating across continents.",
    },
    {
      q: "How do wetlands help clean our drinking water?",
      options: ["Plants and soil trap pollutants", "They add chemicals", "They boil water", "They freeze bacteria"],
      answer: 0,
      explain: "Wetland plants and microbes absorb and filter contaminants from the water.",
    },
    {
      q: "What mainly threatens wetlands today?",
      options: ["Drainage and pollution", "Too many birds", "Rainfall", "Sunshine"],
      answer: 0,
      explain: "Draining wetlands for farms and cities, plus pollution, has destroyed over half the world's wetlands.",
    },
    {
      q: "Flood control is helped by wetlands because they...",
      options: ["Absorb and slowly release floodwater", "Push water away", "Heat the water", "Turn water into ice"],
      answer: 0,
      explain: "Wetland soils soak up heavy rain and release it slowly, reducing flood peaks downstream.",
    },
  ],
  mountain: [
    {
      q: "Why are mountain forests important for watersheds?",
      options: ["They hold soil and feed rivers with clean water", "They block all water", "They drain lakes", "They create salt"],
      answer: 0,
      explain: "Mountain forests stabilise soil and regulate water flow into rivers that supply people below.",
    },
    {
      q: "What causes soil erosion on mountains?",
      options: ["Cutting forests and mining", "Planting trees", "Snowfall", "Bird migration"],
      answer: 0,
      explain: "Removing trees and mining expose the soil, so rain washes it down the slopes.",
    },
    {
      q: "Why is mountain biodiversity unique?",
      options: ["Different altitudes host different species", "Mountains have no life", "Species are all the same", "Only insects live there"],
      answer: 0,
      explain: "As altitude changes, temperature and vegetation change, creating many distinct habitats.",
    },
    {
      q: "How do miners harm mountain rivers?",
      options: ["Tailings and waste pollute the water", "They add oxygen", "They cool the rivers", "They attract fish"],
      answer: 0,
      explain: "Mining waste can wash heavy metals and silt into rivers, poisoning water far downstream.",
    },
    {
      q: "What is a watershed?",
      options: ["The area of land that drains into a river", "A type of tree", "A mountain peak", "A kind of cloud"],
      answer: 0,
      explain: "A watershed collects rain and snowmelt and funnels it into rivers and lakes.",
    },
    {
      q: "How can people reduce mountain soil erosion?",
      options: ["Reforestation and terracing", "Clearing more slopes", "Building dirt roads everywhere", "Burning forests"],
      answer: 0,
      explain: "Tree roots bind the soil; terraces slow runoff and let water soak into the ground.",
    },
    {
      q: "Why do scientists protect endangered mountain wildlife?",
      options: ["Every species plays a role in the ecosystem", "Because animals are expensive", "So tourists can photograph them", "To keep slopes clear"],
      answer: 0,
      explain: "Predators like lynx and eagles keep prey balanced, while pollinators and seed-spreaders keep the forest growing.",
    },
    {
      q: "What is sustainable land management?",
      options: ["Using land without destroying it for the future", "Mining every mountain", "Paving all the slopes", "Building more roads on peaks"],
      answer: 0,
      explain: "Sustainable land management balances human needs with the land's ability to recover for future generations.",
    },
  ],
};

// ---------------------------------------------------------------------
// Achievements
// ---------------------------------------------------------------------
export const ACHIEVEMENTS = [
  { id: "first_forest", name: "Forest Friend", desc: "Complete the forest level", icon: "tree" },
  { id: "blue_ocean", name: "Ocean Hero", desc: "Complete the ocean level", icon: "turtle" },
  { id: "golden_grass", name: "Grassland Guardian", desc: "Complete the grassland level", icon: "deer" },
  { id: "marsh_guardian", name: "Wetland Warden", desc: "Complete the wetland level", icon: "bird" },
  { id: "peak_protector", name: "Summit Saver", desc: "Complete the mountain level", icon: "pine" },
  { id: "mine_stopper", name: "Mining Over", desc: "Shut down every illegal mining site", icon: "drill" },
  { id: "slope_guardian", name: "Slope Guardian", desc: "Stabilize every eroding slope", icon: "eroded" },
  { id: "ecoranger", name: "True Eco Ranger", desc: "Finish the entire journey", icon: "badge" },
  { id: "plant_50", name: "Green Thumb", desc: "Plant 50 trees/plants across all levels", icon: "sapling" },
  { id: "rescue_10", name: "Wildlife Rescuer", desc: "Rescue 10 animals across all levels", icon: "fox" },
  { id: "recycle_100", name: "Recycling Pro", desc: "Collect 100 recyclable items", icon: "metal" },
  { id: "perfect_quiz", name: "Bright Mind", desc: "Score 100% on any quiz", icon: "quiz" },
  { id: "speedster", name: "Speedy Ranger", desc: "Finish a level with over 60% of the time left", icon: "clock" },
];

// ---------------------------------------------------------------------
// Encyclopedia entries (unlocked as the player progresses)
// ---------------------------------------------------------------------
export const ENCYCLOPEDIA = [
  { id: "forest", topic: "Forests", img: "tree", unlock: (gs) => gs.completedLevels.includes("forest"), text: "Forests are dense areas of trees that produce oxygen, store carbon, shelter biodiversity and regulate rainfall." },
  { id: "ocean", topic: "Oceans", img: "turtle", unlock: (gs) => gs.completedLevels.includes("ocean"), text: "Oceans cover 71% of Earth, produce half our oxygen and are home to the largest and most diverse habitats." },
  { id: "grassland", topic: "Grasslands", img: "deer", unlock: (gs) => gs.completedLevels.includes("grassland"), text: "Open plains covered in grasses and wildflowers, home to grazing herds and huge stores of soil carbon." },
  { id: "wetland", topic: "Wetlands", img: "bird", unlock: (gs) => gs.completedLevels.includes("wetland"), text: "Water-saturated lands that filter pollution, control floods and host countless birds and amphibians." },
  { id: "mountain", topic: "Mountains", img: "pine", unlock: (gs) => gs.completedLevels.includes("mountain"), text: "High-altitude landscapes whose forests guard watersheds and whose slopes host unique biodiversity." },
  { id: "biodiversity", topic: "Biodiversity", img: "fox", unlock: () => true, text: "The variety of life on Earth. Every species plays a role — losing one can ripple through the whole web." },
  { id: "foodchain", topic: "Food Chains", img: "deer", unlock: () => true, text: "Energy flows from the sun to plants, to herbivores, to predators. Break a link and the chain collapses." },
  { id: "pollution", topic: "Pollution", img: "cloud", unlock: () => true, text: "Harmful substances in land, air and water. Trash, chemicals and emissions damage ecosystems and health." },
  { id: "climate", topic: "Climate Change", img: "cloud", unlock: () => true, text: "Rising temperatures caused by greenhouse gases like carbon dioxide trap heat and change the planet's climate." },
  { id: "recycling", topic: "Recycling", img: "plastic", unlock: () => true, text: "Turning used materials into new products saves resources, energy and reduces landfill waste." },
  { id: "coralreefs", topic: "Coral Reefs", img: "coral", unlock: (gs) => gs.completedLevels.includes("ocean"), text: "Living structures built by tiny animals that support 25% of marine species and protect coastlines." },
  { id: "watersheds", topic: "Watersheds", img: "droplet", unlock: (gs) => gs.completedLevels.includes("mountain"), text: "The land area that drains rainwater into rivers and lakes — healthy watersheds mean clean water." },
  { id: "erosion", topic: "Soil Erosion", img: "rock", unlock: (gs) => gs.completedLevels.includes("mountain"), text: "When wind and water carry away soil, often after forests are cut or land is mined." },
  { id: "sustainability", topic: "Sustainable Living", img: "metal", unlock: () => true, text: "Meeting today's needs without harming the ability of future generations to meet theirs." },
  { id: "grasslandtracks", topic: "Animal Tracking", img: "tracks", unlock: () => true, text: "Tracks tell the story of a meadow — every hoof mark and paw print reveals which animals passed by and what they were doing." },
  { id: "nativespecies", topic: "Native Grassland Species", img: "grass", unlock: () => true, text: "Native grasses and wildflowers are perfectly adapted to their home — they feed grazing herds, shelter insects and hold the soil with deep roots." },
  { id: "grasslandwildflowers", topic: "Grassland Wildflowers", img: "flower1", unlock: () => true, text: "Wildflowers are the grassland's jewel — their pollen and nectar feed the bees and butterflies that help every plant reproduce." },
  { id: "grasslandhealth", topic: "Grassland Health", img: "nest", unlock: () => true, text: "A healthy grassland has diverse plants, thriving herds and nests full of chicks. Restoring habitats and controlling invaders keeps it in balance." },
  { id: "wetlandplants", topic: "Aquatic Plants", img: "lily", unlock: () => true, text: "Water lilies, reeds and cattails anchor the wetland soil, shelter baby fish and quietly filter nutrients out of the water." },
  { id: "waterfiltration", topic: "Water Filtration", img: "droplet", unlock: () => true, text: "Wetland plants and microbes trap pollutants and excess nutrients, so the water that leaves a marsh is cleaner than the water that entered it." },
  { id: "migratorybirds", topic: "Migratory Birds", img: "bird", unlock: () => true, text: "Ducks, herons and cranes travel thousands of kilometres each year, relying on wetlands as safe rest stops full of food and fresh water." },
  { id: "wetlandwildlife", topic: "Wetland Wildlife", img: "turtle", unlock: () => true, text: "Frogs, turtles, dragonflies and wading birds all depend on the wetland — a single pool can shelter hundreds of species." },
  { id: "deforestation", topic: "Deforestation", img: "tree", unlock: (gs) => gs.completedLevels.includes("forest"), text: "When forests are cleared for timber or farmland, homes vanish, soil washes away and the air loses a natural cleaner. The forest level shows why reforestation matters." },
  { id: "reforestation", topic: "Reforestation", img: "tree", unlock: (gs) => gs.completedLevels.includes("forest"), text: "Planting trees restores habitat, rebuilds soil and draws carbon back out of the air. Every seed you plant in the game is a step toward a greener planet." },
  { id: "plasticpollution", topic: "Plastic Pollution", img: "plastic", unlock: (gs) => gs.completedLevels.includes("ocean"), text: "Plastic bags, bottles and packaging end up in the sea, where animals eat them or get tangled. Picking up litter and recycling keeps it out of the ocean." },
  { id: "overfishing", topic: "Sustainable Fishing", img: "turtle", unlock: (gs) => gs.completedLevels.includes("ocean"), text: "Catching fish faster than they can reproduce empties the seas. Fishing only what we need lets fish populations recover and keeps the food web intact." },
  { id: "invasivespecies", topic: "Invasive Species", img: "grass", unlock: (gs) => gs.completedLevels.includes("grassland"), text: "Non-native plants and animals that spread quickly can crowd out the natives. Removing invaders lets the original grassland community thrive again." },
  { id: "sustainablefarming", topic: "Sustainable Farming", img: "flower1", unlock: (gs) => gs.completedLevels.includes("grassland"), text: "Farming that works with nature — rotating crops, planting cover crops and limiting chemicals — keeps soil rich, water clean and wildflowers blooming." },
  { id: "cleanwater", topic: "Clean Water", img: "droplet", unlock: (gs) => gs.completedLevels.includes("wetland"), text: "Clean water is life. Wetlands, rivers and aquifers filter and store it, and what we dump on land often ends up in the water we drink." },
  { id: "habitatrestoration", topic: "Habitat Restoration", img: "nest", unlock: () => true, text: "Repairing a damaged home for wildlife — rebuilding nests, replanting plants and cleaning pollution — helps whole ecosystems bounce back." },
  { id: "renewableenergy", topic: "Renewable Energy", img: "cloud", unlock: (gs) => gs.completedLevels.includes("mountain"), text: "Sun, wind and water can power our world without burning fossil fuels. Clean energy means fewer emissions and fresher mountain air." },
  { id: "ecoranger", topic: "The Eco Ranger", img: "fox", unlock: () => true, text: "You! An Eco Ranger protects ecosystems one action at a time — planting, cleaning, rescuing and sharing what they know with others." },
];

// ---------------------------------------------------------------------
// Gallery photos (unlocked with levels / special events)
// ---------------------------------------------------------------------
export const GALLERY = [
  { id: "g_forest", title: "The Restored Forest", caption: "Trees breathe life back into the hills.", hue: "forest" },
  { id: "g_ocean", title: "The Clean Blue Sea", caption: "Coral glows again under the waves.", hue: "ocean" },
  { id: "g_grassland", title: "Golden Grasslands", caption: "Herds graze on native grasses.", hue: "grassland" },
  { id: "g_wetland", title: "The Living Wetlands", caption: "Birds return to the filtering pools.", hue: "wetland" },
  { id: "g_mountain", title: "Peaks in the Sun", caption: "Pines cling to the restored slopes.", hue: "mountain" },
];

// ---------------------------------------------------------------------
// Small helper functions
// ---------------------------------------------------------------------
export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function rand(min, max) {
  return min + Math.random() * (max - min);
}

export function randInt(min, max) {
  return Math.floor(rand(min, max + 1));
}

export function choose(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function formatTime(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export function formatNumber(n) {
  return Math.round(n).toLocaleString();
}

/** Deterministic pseudo-random generator so level layouts stay stable. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Grab a random fact for loading screens. */
export function randomFact() {
  return choose(FACTS);
}
