/* =====================================================================
   verify_grassland.js
   Targeted browser verification for Prompt 12 (Level 3 – Grassland).
   Boots the real game straight into GrasslandScene and checks the
   level-specific content: story intro (Marine Biologist + Continue),
   4 objectives, 3 new tools, health label, interactables, extra NPCs,
   wildlife, signboards, towers/collectibles and the 4 random events.

   Run with:  node scripts/verify_grassland.js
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

  // Boot GrasslandScene directly.
  await page.evaluate(() => window.game.scene.start("GrasslandScene"));
  await sleep(3500);

  const sc = () =>
    page.evaluate(() => {
      const s = window.game.scene.getScene("GrasslandScene");
      return s && s.scene.isActive() ? s : null;
    });

  console.log("[1] boot");
  const boot = await page.evaluate(() => {
    const s = window.game.scene.getScene("GrasslandScene");
    return s && s.scene.isActive()
      ? {
          active: s.scene.isActive(),
          player: !!(s.player && s.player.active),
          healthLabel: s.hud ? s.hud.healthLabel : null,
          world: s.W + "x" + s.H,
          introShown: !!s._grasslandIntroShown,
        }
      : null;
  });
  console.log("    ", JSON.stringify(boot));
  ok(boot && boot.active && boot.player, "GrasslandScene active with player");
  ok(boot && boot.healthLabel === "GRASSLAND HEALTH", 'HUD health label is "GRASSLAND HEALTH"');
  ok(boot && boot.world === "3200x3000", "world is 3200x3000");
  await page.screenshot({ path: path.join(SHOT_DIR, "grassland_01_boot.png") });

  console.log("[2] tools granted");
  const tools = await page.evaluate(() => {
    const s = window.game.scene.getScene("GrasslandScene");
    return {
      native_plant_kit: s.inventory.count("native_plant_kit"),
      habitat_repair_kit: s.inventory.count("habitat_repair_kit"),
      binoculars: s.inventory.count("binoculars"),
      selected: s.inventory.selected ? s.inventory.selected.item.name : "none",
    };
  });
  console.log("    ", JSON.stringify(tools));
  ok(tools.native_plant_kit >= 10, "native_plant_kit granted (>=10)");
  ok(tools.habitat_repair_kit >= 9, "habitat_repair_kit covers rescue+repair (>=9)");
  ok(tools.binoculars === 1, "binoculars granted via bonusTools");

  console.log("[3] mission objectives (targets)");
  const obj = await page.evaluate(() => {
    const s = window.game.scene.getScene("GrasslandScene");
    const map = {};
    s.mission.objectives.forEach((o) => (map[o.key] = { req: o.required, progress: o.progress, reward: o.reward }));
    return map;
  });
  console.log("    ", JSON.stringify(obj));
  ok(obj.remove && obj.remove.req === 10, "remove target 10");
  ok(obj.plant && obj.plant.req === 8, "plant target 8");
  ok(obj.rescue && obj.rescue.req === 5, "rescue target 5");
  ok(obj.repair && obj.repair.req === 4, "repair target 4");

  console.log("[4] interactables by action");
  const ix = await page.evaluate(() => {
    const s = window.game.scene.getScene("GrasslandScene");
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
  ok(ix.byAction.remove >= 10, "remove interactables (>=10)");
  ok(ix.byAction.plant >= 8, "plant interactables (>=8)");
  ok(ix.byAction.rescue >= 5, "rescue interactables (>=5)");
  ok(ix.byAction.repair === 4, "repair interactables (==4)");

  console.log("[5] extra NPCs + main NPC");
  ok(ix.labels["Talk to Researcher River"] === 1, "Researcher River present");
  ok(ix.labels["Talk to Farmer Fern"] === 1, "Farmer Fern present");
  ok(ix.labels["Talk to Guide Gaia"] === 1, "Guide Gaia present");
  ok(ix.labels["Talk to Savanna Sam"] === 1, "Savanna Sam (main NPC) present");
  ok((ix.labels["Read the sign"] || 0) === 5, "5 educational signboards");

  console.log("[6] wildlife");
  const wild = await page.evaluate(() => {
    const s = window.game.scene.getScene("GrasslandScene");
    return {
      herd: s._herd ? s._herd.length : 0,
      rabbits: s._rabbits ? s._rabbits.length : 0,
      birds: s._birds ? s._birds.length : 0,
      butterflies: s._butterflies ? s._butterflies.length : 0,
      wind: s._windStreaks ? s._windStreaks.length : 0,
    };
  });
  console.log("    ", JSON.stringify(wild));
  ok(wild.herd === 6, "6 grazing herd animals");
  ok(wild.rabbits === 5, "5 rabbits");
  ok(wild.birds === 4, "4 birds");
  ok(wild.butterflies === 6, "6 butterflies");
  ok(wild.wind === 5, "5 wind streak bands");

  console.log("[7] collectibles (treasures + eco badge)");
  const col = await page.evaluate(() => {
    const s = window.game.scene.getScene("GrasslandScene");
    let treasure = 0;
    let badge = 0;
    s.pickups.getChildren().forEach((p) => {
      const k = p.getData("kind");
      if (k === "treasure") treasure++;
      if (k === "badge") badge++;
    });
    const towers = (s.interaction.objects.filter((o) => o.label === "Climb & observe wildlife") || []).length;
    return { treasure, badge, towers };
  });
  console.log("    ", JSON.stringify(col));
  ok(col.treasure === 6, "6 hidden treasure collectibles");
  ok(col.badge === 1, "1 Grassland Eco Badge");
  ok(col.towers === 2, "2 observation towers");

  console.log("[8] Marine Biologist story intro (Continue button)");
  const intro = await page.evaluate(() => {
    const s = window.game.scene.getScene("GrasslandScene");
    const d = s.dialogue;
    const open = !!(d && d.isOpen);
    const finalLabel = open ? d.finalLabel : null;
    let name = null;
    if (open && d.layer) {
      const hit = d.layer.list.find((o) => o.text && typeof o.text === "string" && o.text.includes("Marine Biologist"));
      if (hit) name = hit.text;
    }
    return { open, finalLabel, name };
  });
  console.log("    ", JSON.stringify(intro));
  ok(intro.open, "intro dialogue opens");
  ok(intro.name === "Marine Biologist", "speaker is the Marine Biologist");
  ok(intro.finalLabel === "Continue ▶", "final button label is Continue ▶");

  // Advance to the last line and confirm the button shows "Continue ▶",
  // then close the intro so the test can drive gameplay.
  const lastLine = await page.evaluate(() => {
    const s = window.game.scene.getScene("GrasslandScene");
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
  await page.screenshot({ path: path.join(SHOT_DIR, "grassland_02_intro.png") });

  console.log("[9] repair action works");
  const repair = await page.evaluate(() => {
    const s = window.game.scene.getScene("GrasslandScene");
    const it = s.interactables.find((x) => x.action === "repair" && !x.used);
    const before = {
      kits: s.inventory.count("habitat_repair_kit"),
      health: window.GameState.ecoHealth,
      progress: s.mission.objectives.find((o) => o.key === "repair").progress,
      points: window.GameState.ecoPoints,
    };
    const result = s._doInteract(it);
    return {
      result,
      used: it.used,
      kits: s.inventory.count("habitat_repair_kit"),
      health: window.GameState.ecoHealth,
      progress: s.mission.objectives.find((o) => o.key === "repair").progress,
      points: window.GameState.ecoPoints,
      before,
    };
  });
  ok(repair.result === true && repair.used, "repair interactable consumed");
  ok(repair.kits === repair.before.kits - 1, "one habitat_repair_kit consumed");
  ok(repair.progress === repair.before.progress + 1, "repair mission progress +1");
  ok(repair.health === repair.before.health + 5, "+5 Eco Health on repair");
  ok(repair.points > repair.before.points, "repair points awarded");

  console.log("[10] tower observe with binoculars");
  const observe = await page.evaluate(() => {
    const s = window.game.scene.getScene("GrasslandScene");
    const tower = s.interaction.objects.find((o) => o.label === "Climb & observe wildlife" && !o.used);
    const before = {
      encyc: window.GameState.encyclopedia.length,
      points: window.GameState.ecoPoints,
      health: window.GameState.ecoHealth,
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
    const s = window.game.scene.getScene("GrasslandScene");
    const out = {};

    s._invasiveSpread();
    out.spread = s.interaction.objects.some((o) => /invasive_spread/.test(o.id || ""));
    const spread = s.interaction.objects.find((o) => /invasive_spread/.test(o.id || ""));
    if (spread) {
      const hp = window.GameState.ecoHealth;
      const pr = s.mission.objectives.find((o) => o.key === "remove").progress;
      spread.onInteract(spread);
      out.spreadHandled = !s.interaction.objects.some((o) => o.id === spread.id);
      out.spreadHealth = window.GameState.ecoHealth - hp;
      out.spreadProgress = s.mission.objectives.find((o) => o.key === "remove").progress - pr;
    }

    s._injuredRabbit();
    out.rabbit = s.interaction.objects.some((o) => /injured_rabbit/.test(o.id || ""));
    const rabbit = s.interaction.objects.find((o) => /injured_rabbit/.test(o.id || ""));
    if (rabbit) {
      const hp = window.GameState.ecoHealth;
      const pr = s.mission.objectives.find((o) => o.key === "rescue").progress;
      rabbit.onInteract(rabbit);
      out.rabbitHandled = !s.interaction.objects.some((o) => o.id === rabbit.id);
      out.rabbitHealth = window.GameState.ecoHealth - hp;
      out.rabbitProgress = s.mission.objectives.find((o) => o.key === "rescue").progress - pr;
    }

    s._nestBuilding();
    out.nest = s.interaction.objects.some((o) => /nest_building/.test(o.id || ""));
    const nest = s.interaction.objects.find((o) => /nest_building/.test(o.id || ""));
    if (nest) {
      nest.onInteract(nest);
      out.nestHandled = !s.interaction.objects.some((o) => o.id === nest.id);
      out.nestInfo = !!(s.dialogue.isOpen && s.dialogue.lines.join(" ").includes("snug cup"));
      s.dialogue.close();
    }

    s._grassFire();
    out.fire = s.interaction.objects.some((o) => /grass_fire/.test(o.id || ""));
    const fire = s.interaction.objects.find((o) => /grass_fire/.test(o.id || ""));
    if (fire) {
      const hp = window.GameState.ecoHealth;
      fire.onInteract(fire);
      out.fireHandled = !s.interaction.objects.some((o) => o.id === fire.id);
      out.fireHealth = window.GameState.ecoHealth - hp;
    }

    return out;
  });
  console.log("    ", JSON.stringify(events));
  ok(events.spread && events.spreadHandled && events.spreadHealth === 5 && events.spreadProgress === 1, "invasive spread event: +5 health, +1 remove");
  ok(events.rabbit && events.rabbitHandled && events.rabbitHealth === 10 && events.rabbitProgress === 1, "injured rabbit event: +10 health, +1 rescue");
  ok(events.nest && events.nestHandled && events.nestInfo, "nest-building event: observes + info popup");
  ok(events.fire && events.fireHandled && events.fireHealth === 5, "grass fire event: +5 health");

  console.log("\n=== ERRORS ===");
  if (errors.length) errors.forEach((e) => console.log(e));
  else console.log("No page/console errors.");

  await browser.close();
  server.close();
  const failed = failures.length + errors.length;
  console.log(failed === 0 ? "\nALL GRASSLAND VERIFICATIONS PASSED." : `\n${failed} failure(s).`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error("Harness failed:", e);
  process.exit(2);
});
