/* =====================================================================
   verify_wetland.js
   Targeted browser verification for Prompt 13 (Level 4 – Wetland).
   Boots the real game straight into WetlandScene and checks the
   level-specific content: story intro (Wildlife Researcher + Continue),
   4 objectives, 3 new tools, WETLAND HEALTH label, interactables,
   extra NPCs, wildlife, signboards, towers/collectibles and the 4
   random events.

   Run with:  node scripts/verify_wetland.js
   ===================================================================== */

import puppeteer from "puppeteer-core";
import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const GAME_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SHOT_DIR = path.join(GAME_DIR, "flow-shots");

const CANDIDATES = [
  process.env.BROWSER_PATH,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
].filter(Boolean);
const executable = CANDIDATES.find((p) => fs.existsSync(p));
if (!executable) {
  console.error("No Chrome/Edge found.");
  process.exit(2);
}

const MIME = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".png": "image/png",
};
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]);
  if (p === "/") p = "/index.html";
  const file = path.join(GAME_DIR, p);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404);
    res.end("not found");
    return;
  }
  res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const failures = [];
const ok = (cond, msg) => {
  if (cond) console.log(`  ok  ${msg}`);
  else {
    failures.push(msg);
    console.log(`FAIL  ${msg}`);
  }
};

async function main() {
  if (!fs.existsSync(SHOT_DIR)) fs.mkdirSync(SHOT_DIR);
  await new Promise((r) => server.listen(0, r));
  const url = `http://localhost:${server.address().port}/`;
  const browser = await puppeteer.launch({
    executablePath: executable,
    headless: "new",
    args: ["--no-sandbox", "--disable-gpu", "--autoplay-policy=no-user-gesture-required", "--window-size=1000,700"],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 960, height: 640 });

  const errors = [];
  page.on("pageerror", (err) => errors.push(`[pageerror] ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`[console.error] ${msg.text()}`);
  });

  await page.goto(url, { waitUntil: "load", timeout: 60000 });
  await sleep(3000);

  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "load" });
  await sleep(2000);

  // Grab the shared GameState singleton via dynamic import (same module
  // graph as main.js) so evaluates can read/mutate shared run state.
  await page.evaluate(async () => {
    window.GameState = (await import("/scripts/GameState.js")).default;
  });

  // Boot WetlandScene directly.
  await page.evaluate(() => window.game.scene.start("WetlandScene"));
  await sleep(3500);

  console.log("[1] boot");
  const boot = await page.evaluate(() => {
    const s = window.game.scene.getScene("WetlandScene");
    return s && s.scene.isActive()
      ? {
          active: s.scene.isActive(),
          player: !!(s.player && s.player.active),
          healthLabel: s.hud ? s.hud.healthLabel : null,
          world: s.W + "x" + s.H,
          introShown: !!s._wetlandIntroShown,
        }
      : null;
  });
  console.log("    ", JSON.stringify(boot));
  ok(boot && boot.active && boot.player, "WetlandScene active with player");
  ok(boot && boot.healthLabel === "WETLAND HEALTH", 'HUD health label is "WETLAND HEALTH"');
  ok(boot && boot.world === "3000x3000", "world is 3000x3000");
  await page.screenshot({ path: path.join(SHOT_DIR, "wetland_01_boot.png") });

  console.log("[2] tools granted");
  const tools = await page.evaluate(() => {
    const s = window.game.scene.getScene("WetlandScene");
    return {
      water_purification_kit: s.inventory.count("water_purification_kit"),
      aquatic_plant_kit: s.inventory.count("aquatic_plant_kit"),
      rescue_kit: s.inventory.count("rescue_kit"),
      wildlife_observation_camera: s.inventory.count("wildlife_observation_camera"),
      selected: s.inventory.selected ? s.inventory.selected.item.name : "none",
    };
  });
  console.log("    ", JSON.stringify(tools));
  ok(tools.water_purification_kit >= 6, "water_purification_kit granted (>=6)");
  ok(tools.aquatic_plant_kit >= 8, "aquatic_plant_kit granted (>=8)");
  ok(tools.rescue_kit >= 6, "rescue_kit granted (>=6)");
  ok(tools.wildlife_observation_camera === 1, "wildlife camera granted via bonusTools");

  console.log("[3] mission objectives (targets)");
  const obj = await page.evaluate(() => {
    const s = window.game.scene.getScene("WetlandScene");
    const map = {};
    s.mission.objectives.forEach((o) => (map[o.key] = { req: o.required, progress: o.progress, reward: o.reward }));
    return map;
  });
  console.log("    ", JSON.stringify(obj));
  ok(obj.clean && obj.clean.req === 6, "clean target 6");
  ok(obj.plant && obj.plant.req === 8, "plant target 8");
  ok(obj.rescue && obj.rescue.req === 6, "rescue target 6");
  ok(obj.trash && obj.trash.req === 15, "trash target 15");

  console.log("[4] interactables by action");
  const ix = await page.evaluate(() => {
    const s = window.game.scene.getScene("WetlandScene");
    const byAction = {};
    s.interactables.forEach((it) => {
      if (!it.used) byAction[it.action] = (byAction[it.action] || 0) + 1;
    });
    const labels = {};
    s.interaction.objects.forEach((o) => {
      if (o.label) labels[o.label] = (labels[o.label] || 0) + 1;
    });
    return { byAction, labels };
  });
  console.log("    actions:", JSON.stringify(ix.byAction));
  ok(ix.byAction.clean >= 6, "clean interactables (>=6)");
  ok(ix.byAction.plant >= 8, "plant interactables (>=8)");
  ok(ix.byAction.rescue >= 6, "rescue interactables (>=6)");

  console.log("[5] extra NPCs + signboards");
  ok(ix.labels["Talk to Wetland Conservation Officer"] === 1, "Conservation Officer present");
  ok(ix.labels["Talk to Bird Watcher"] === 1, "Bird Watcher present");
  ok(ix.labels["Talk to Environmental Volunteer"] === 1, "Environmental Volunteer present");
  ok(ix.labels["Talk to Local Fisher"] === 1, "Local Fisher present");
  ok((ix.labels["Read the sign"] || 0) === 5, "5 educational signboards");

  console.log("[6] wildlife");
  const wild = await page.evaluate(() => {
    const s = window.game.scene.getScene("WetlandScene");
    return {
      ducks: s._ducks ? s._ducks.length : 0,
      herons: s._herons ? s._herons.length : 0,
      frogs: s._frogs ? s._frogs.length : 0,
      dragonflies: s._dragonflies ? s._dragonflies.length : 0,
      flocks: s._flocks ? s._flocks.length : 0,
      mist: s._mist ? s._mist.length : 0,
    };
  });
  console.log("    ", JSON.stringify(wild));
  ok(wild.ducks === 6, "6 ducks");
  ok(wild.herons === 4, "4 herons");
  ok(wild.frogs === 5, "5 frogs");
  ok(wild.dragonflies === 5, "5 dragonflies");
  ok(wild.flocks === 3, "3 migrating flocks");
  ok(wild.mist === 5, "5 mist bands");

  console.log("[7] collectibles (treasures + eco badge)");
  const col = await page.evaluate(() => {
    const s = window.game.scene.getScene("WetlandScene");
    let treasure = 0;
    let badge = 0;
    s.pickups.getChildren().forEach((p) => {
      const k = p.getData("kind");
      if (k === "treasure") treasure++;
      if (k === "badge") badge++;
    });
    const towers = (s.interaction.objects.filter((o) => o.label === "Climb & photograph wildlife") || []).length;
    return { treasure, badge, towers };
  });
  console.log("    ", JSON.stringify(col));
  ok(col.treasure === 6, "6 hidden treasure collectibles");
  ok(col.badge === 1, "1 Wetland Eco Badge");
  ok(col.towers === 2, "2 observation towers");

  console.log("[8] Wildlife Researcher story intro (Continue button)");
  const intro = await page.evaluate(() => {
    const s = window.game.scene.getScene("WetlandScene");
    const d = s.dialogue;
    const open = !!(d && d.isOpen);
    const finalLabel = open ? d.finalLabel : null;
    let name = null;
    if (open && d.layer) {
      const hit = d.layer.list.find((o) => o.text && typeof o.text === "string" && o.text.includes("Wildlife Researcher"));
      if (hit) name = hit.text;
    }
    return { open, finalLabel, name };
  });
  console.log("    ", JSON.stringify(intro));
  ok(intro.open, "intro dialogue opens");
  ok(intro.name === "Wildlife Researcher", "speaker is the Wildlife Researcher");
  ok(intro.finalLabel === "Continue ▶", "final button label is Continue ▶");

  // Advance to the last line and confirm the button shows "Continue ▶",
  // then close the intro so the test can drive gameplay.
  const lastLine = await page.evaluate(() => {
    const s = window.game.scene.getScene("WetlandScene");
    const d = s.dialogue;
    if (!d.isOpen) return null;
    let guard = 0;
    while (d.isOpen && d.index < d.lines.length - 1 && guard++ < 20) {
      d._shown = d._full.length;
      d.advance();
    }
    const label = d.isOpen && d.nextBtn ? d.nextBtn._label.text : null;
    d.close();
    return { label, lines: d.lines.length };
  });
  console.log("    ", JSON.stringify(lastLine));
  ok(lastLine && lastLine.lines === 4, "intro has 4 lines");
  ok(lastLine && lastLine.label === "Continue ▶", "last-line button shows Continue ▶");
  await page.screenshot({ path: path.join(SHOT_DIR, "wetland_02_intro.png") });

  console.log("[9] clean action works");
  const clean = await page.evaluate(() => {
    const s = window.game.scene.getScene("WetlandScene");
    const it = s.interactables.find((x) => x.action === "clean" && !x.used);
    const before = {
      kits: s.inventory.count("water_purification_kit"),
      progress: s.mission.objectives.find((o) => o.key === "clean").progress,
      points: window.GameState.ecoPoints,
    };
    const result = s._doInteract(it);
    return {
      result,
      used: it.used,
      kits: s.inventory.count("water_purification_kit"),
      progress: s.mission.objectives.find((o) => o.key === "clean").progress,
      points: window.GameState.ecoPoints,
      before,
    };
  });
  ok(clean.result === true && clean.used, "clean interactable consumed");
  ok(clean.kits === clean.before.kits, "water_purification_kit not over-consumed");
  ok(clean.progress === clean.before.progress + 1, "clean mission progress +1");
  ok(clean.points > clean.before.points, "clean points awarded");

  console.log("[10] tower observe with wildlife camera");
  const observe = await page.evaluate(() => {
    const s = window.game.scene.getScene("WetlandScene");
    const tower = s.interaction.objects.find((o) => o.label === "Climb & photograph wildlife" && !o.used);
    const before = {
      encyc: window.GameState.encyclopedia.length,
      points: window.GameState.ecoPoints,
    };
    const handled = tower.onInteract(tower);
    return {
      handled,
      encyc: window.GameState.encyclopedia.length,
      points: window.GameState.ecoPoints,
      before,
    };
  });
  ok(observe.handled === true, "tower observe handled");
  ok(observe.encyc === observe.before.encyc + 1, "encyclopedia entry unlocked");
  ok(observe.points > observe.before.points, "+10 observe points awarded");

  console.log("[11] random events");
  const events = await page.evaluate(() => {
    const s = window.game.scene.getScene("WetlandScene");
    const out = {};
    // The scene's own loop timers may already have fired an event; reset the
    // per-event state so each manual trigger below is deterministic.
    s._seepEvent = null;
    s._duckEvent = null;
    s._flockEvent = null;
    s._washEvent = null;
    for (const t of ["_seepTimer", "_duckTimer", "_flockTimer", "_washTimer"]) {
      if (s[t]) { s[t].remove(); s[t] = null; }
    }
    const findWater = () => {
      for (let i = 0; i < 300; i++) {
        const x = 100 + Math.random() * (s.W - 200);
        const y = 100 + Math.random() * (s.H - 200);
        if (s._tileAt(x, y) === 2) return { x, y };
      }
      return null;
    };
    const water = findWater();
    if (water) {
      s.player.x = water.x;
      s.player.y = water.y;
    }

    s._toxicSeep();
    out.seep = s.interaction.objects.some((o) => /toxic_seep/.test(o.id || ""));
    const seep = s.interaction.objects.find((o) => /toxic_seep/.test(o.id || ""));
    if (seep) {
      const hp = window.GameState.ecoHealth;
      const pr = s.mission.objectives.find((o) => o.key === "clean").progress;
      seep.onInteract(seep);
      out.seepHandled = !s.interaction.objects.some((o) => o.id === seep.id);
      out.seepHealth = window.GameState.ecoHealth - hp;
      out.seepProgress = s.mission.objectives.find((o) => o.key === "clean").progress - pr;
    }

    s._injuredDuck();
    out.duck = s.interaction.objects.some((o) => /injured_duck/.test(o.id || ""));
    const duck = s.interaction.objects.find((o) => /injured_duck/.test(o.id || ""));
    if (duck) {
      const hp = window.GameState.ecoHealth;
      const pr = s.mission.objectives.find((o) => o.key === "rescue").progress;
      duck.onInteract(duck);
      out.duckHandled = !s.interaction.objects.some((o) => o.id === duck.id);
      out.duckHealth = window.GameState.ecoHealth - hp;
      out.duckProgress = s.mission.objectives.find((o) => o.key === "rescue").progress - pr;
    }

    s._migratingFlocks();
    out.flock = s.interaction.objects.some((o) => /migrating_flock/.test(o.id || ""));
    const flock = s.interaction.objects.find((o) => /migrating_flock/.test(o.id || ""));
    if (flock) {
      const before = window.GameState.encyclopedia.length;
      flock.onInteract(flock);
      out.flockHandled = !s.interaction.objects.some((o) => o.id === flock.id);
      out.flockEncyc = window.GameState.encyclopedia.length - before;
      out.flockInfo = !!(s.dialogue.isOpen && s.dialogue.lines.join(" ").includes("halfway hotel"));
      s.dialogue.close();
    }

    s._litterWash();
    out.wash = s.interaction.objects.some((o) => /litter_wash/.test(o.id || ""));
    const wash = s.interaction.objects.find((o) => /litter_wash/.test(o.id || ""));
    if (wash) {
      const hp = window.GameState.ecoHealth;
      const pr = s.mission.objectives.find((o) => o.key === "trash").progress;
      wash.onInteract(wash);
      out.washHandled = !s.interaction.objects.some((o) => o.id === wash.id);
      out.washHealth = window.GameState.ecoHealth - hp;
      out.washProgress = s.mission.objectives.find((o) => o.key === "trash").progress - pr;
    }

    return out;
  });
  console.log("    ", JSON.stringify(events));
  ok(events.seep && events.seepHandled && events.seepHealth === 5 && events.seepProgress === 1, "toxic seep event: +5 health, +1 clean");
  ok(events.duck && events.duckHandled && events.duckHealth === 10 && events.duckProgress === 1, "injured duck event: +10 health, +1 rescue");
  ok(events.flock && events.flockHandled && events.flockInfo, "migrating flock event: photograph + info popup");
  ok(events.wash && events.washHandled && events.washHealth === 5 && events.washProgress === 1, "litter wash event: +5 health, +1 trash");

  console.log("\n=== ERRORS ===");
  if (errors.length) errors.forEach((e) => console.log(e));
  else console.log("No page/console errors.");

  await browser.close();
  server.close();
  const failed = failures.length + errors.length;
  console.log(failed === 0 ? "\nALL WETLAND VERIFICATIONS PASSED." : `\n${failed} failure(s).`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error("Harness failed:", e);
  process.exit(2);
});
