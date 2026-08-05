/* =====================================================================
   verify_mountain.js
   Targeted browser verification for Prompt 14 (Level 5 – Mountain).
   Boots the real game straight into MountainScene and checks the
   level-specific content: story intro (Old Oak + Continue), 4 objectives
   (stop / erosion / plant / rescue), 3 new tools, MOUNTAIN HEALTH label,
   drone-gated mining sites near overlooks, extra NPCs, wildlife,
   signboards, collectibles and the 4 random events.

   Run with:  node scripts/verify_mountain.js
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

  // Boot MountainScene directly.
  await page.evaluate(() => window.game.scene.start("MountainScene"));
  await sleep(4000);

  console.log("[1] boot");
  const boot = await page.evaluate(() => {
    const s = window.game.scene.getScene("MountainScene");
    return s && s.scene.isActive()
      ? {
          active: s.scene.isActive(),
          player: !!(s.player && s.player.active),
          healthLabel: s.hud ? s.hud.healthLabel : null,
          world: s.W + "x" + s.H,
          introShown: !!s._mountainIntroShown,
        }
      : null;
  });
  console.log("    ", JSON.stringify(boot));
  ok(boot && boot.active && boot.player, "MountainScene active with player");
  ok(boot && boot.healthLabel === "MOUNTAIN HEALTH", 'HUD health label is "MOUNTAIN HEALTH"');
  ok(boot && boot.world === "3500x3500", "world is 3500x3500");
  await page.screenshot({ path: path.join(SHOT_DIR, "mountain_01_boot.png") });

  console.log("[2] tools granted");
  const tools = await page.evaluate(() => {
    const s = window.game.scene.getScene("MountainScene");
    return {
      environmental_survey_drone: s.inventory.count("environmental_survey_drone"),
      erosion_control_kit: s.inventory.count("erosion_control_kit"),
      tree_seed: s.inventory.count("tree_seed"),
      mountain_rescue_kit: s.inventory.count("mountain_rescue_kit"),
      trash_bag: s.inventory.count("trash_bag"),
      selected: s.inventory.selected ? s.inventory.selected.item.name : "none",
    };
  });
  console.log("    ", JSON.stringify(tools));
  ok(tools.environmental_survey_drone === 1, "survey drone granted (exactly 1)");
  ok(tools.erosion_control_kit >= 6, "erosion_control_kit granted (>=6)");
  ok(tools.tree_seed >= 10, "tree_seed granted (>=10)");
  ok(tools.mountain_rescue_kit >= 5, "mountain_rescue_kit granted (>=5)");
  ok(tools.trash_bag === 1, "trash bag granted via bonusTools");

  console.log("[3] mission objectives (targets)");
  const obj = await page.evaluate(() => {
    const s = window.game.scene.getScene("MountainScene");
    const map = {};
    s.mission.objectives.forEach((o) => (map[o.key] = { req: o.required, progress: o.progress, reward: o.reward }));
    return map;
  });
  console.log("    ", JSON.stringify(obj));
  ok(obj.stop && obj.stop.req === 3, "stop target 3");
  ok(obj.erosion && obj.erosion.req === 6, "erosion target 6");
  ok(obj.plant && obj.plant.req === 10, "plant target 10");
  ok(obj.rescue && obj.rescue.req === 5, "rescue target 5");

  console.log("[4] interactables by action");
  const ix = await page.evaluate(() => {
    const s = window.game.scene.getScene("MountainScene");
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
  ok(ix.byAction.stop >= 3, "mining drills interactables (>=3)");
  ok(ix.byAction.erosion >= 6, "erosion interactables (>=6)");
  ok(ix.byAction.plant >= 10, "plant interactables (>=10)");
  ok(ix.byAction.rescue >= 10, "rescue cages (>=10, covers hard difficulty)");

  console.log("[5] extra NPCs + signboards");
  ok(ix.labels["Talk to Park Ranger"] === 1, "Park Ranger present");
  ok(ix.labels["Talk to Glacier Scientist"] === 1, "Glacier Scientist present");
  ok(ix.labels["Talk to Mountain Volunteer"] === 1, "Mountain Volunteer present");
  ok(ix.labels["Talk to Summit Guide"] === 1, "Summit Guide present");
  ok((ix.labels["Read the sign"] || 0) === 6, "6 educational signboards");

  console.log("[6] wildlife + overlooks");
  const wild = await page.evaluate(() => {
    const s = window.game.scene.getScene("MountainScene");
    return {
      lynxes: s._lynxes ? s._lynxes.length : 0,
      eagles: s._eagles ? s._eagles.length : 0,
      goats: s._goats ? s._goats.length : 0,
      owls: s._owls ? s._owls.length : 0,
      overlooks: s._overlooks ? s._overlooks.length : 0,
    };
  });
  console.log("    ", JSON.stringify(wild));
  ok(wild.lynxes === 3, "3 lynxes");
  ok(wild.eagles === 3, "3 golden eagles");
  ok(wild.goats === 3, "3 mountain goats");
  ok(wild.owls === 3, "3 owls");
  ok(wild.overlooks === 4, "4 drone overlooks");

  console.log("[7] collectibles (treasures + peak eco badge)");
  const col = await page.evaluate(() => {
    const s = window.game.scene.getScene("MountainScene");
    let treasure = 0;
    let badge = 0;
    s.pickups.getChildren().forEach((p) => {
      const k = p.getData("kind");
      if (k === "treasure") treasure++;
      if (k === "badge") badge++;
    });
    return { treasure, badge };
  });
  console.log("    ", JSON.stringify(col));
  ok(col.treasure === 6, "6 hidden treasure collectibles");
  ok(col.badge === 1, "1 Peak Eco Badge");

  console.log("[8] Old Oak story intro (Continue button)");
  const intro = await page.evaluate(() => {
    const s = window.game.scene.getScene("MountainScene");
    const d = s.dialogue;
    const open = !!(d && d.isOpen);
    const finalLabel = open ? d.finalLabel : null;
    let name = null;
    if (open && d.layer) {
      const hit = d.layer.list.find((o) => o.text && typeof o.text === "string" && o.text.includes("Old Oak"));
      if (hit) name = hit.text;
    }
    return { open, finalLabel, name };
  });
  console.log("    ", JSON.stringify(intro));
  ok(intro.open, "intro dialogue opens");
  ok(intro.name === "Old Oak (the Wise)", "speaker is Old Oak");
  ok(intro.finalLabel === "Continue ▶", "final button label is Continue ▶");

  // Advance to the last line and confirm the button shows "Continue ▶",
  // then close the intro so the test can drive gameplay.
  const lastLine = await page.evaluate(() => {
    const s = window.game.scene.getScene("MountainScene");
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
  await page.screenshot({ path: path.join(SHOT_DIR, "mountain_02_intro.png") });

  console.log("[9] erosion action works");
  const erosion = await page.evaluate(() => {
    const s = window.game.scene.getScene("MountainScene");
    const it = s.interactables.find((x) => x.action === "erosion" && !x.used);
    const before = {
      kits: s.inventory.count("erosion_control_kit"),
      progress: s.mission.objectives.find((o) => o.key === "erosion").progress,
      slopes: s._slopesStabilized,
      points: window.GameState.ecoPoints,
    };
    const result = s._doInteract(it);
    return {
      result,
      used: it.used,
      kits: s.inventory.count("erosion_control_kit"),
      progress: s.mission.objectives.find((o) => o.key === "erosion").progress,
      slopes: s._slopesStabilized,
      points: window.GameState.ecoPoints,
      before,
    };
  });
  ok(erosion.result === true && erosion.used, "erosion interactable consumed");
  ok(erosion.kits === erosion.before.kits - 1, "erosion_control_kit consumed by 1");
  ok(erosion.progress === erosion.before.progress + 1, "erosion mission progress +1");
  ok(erosion.slopes === erosion.before.slopes + 1, "onSlopeRestored hook fired (+1 slope)");
  ok(erosion.points > erosion.before.points, "erosion points awarded");

  console.log("[10] mining stop is drone-gated near overlooks");
  const mines = await page.evaluate(() => {
    const s = window.game.scene.getScene("MountainScene");
    const list = s.interactables.filter((it) => it.action === "stop" && !it.used).map((it) => {
      const ov = s._overlooks;
      const nearest = ov.length ? Math.min(...ov.map((o) => Phaser.Math.Distance.Between(it.x, it.y, o.x, o.y))) : Infinity;
      return {
        x: Math.round(it.x),
        y: Math.round(it.y),
        nearOverlook: nearest < 320,
        gated: typeof it.canInteract === "function",
      };
    });
    const it = s.interactables.find((x) => x.action === "stop" && !x.used);
    const far = it ? it.canInteract() : null;
    const ov = s._overlooks[0];
    s.player.x = ov.x;
    s.player.y = ov.y;
    const near = it ? it.canInteract() : null;
    s.player.x = s.spawn.x;
    s.player.y = s.spawn.y;
    return { list, far, near };
  });
  console.log("    ", JSON.stringify(mines));
  ok(mines.list.length >= 3, "mining drills present");
  ok(mines.list.every((m) => m.nearOverlook), "every mine sits within drone range of an overlook");
  ok(mines.list.every((m) => m.gated), "every mine is gated by canInteract");
  ok(mines.far === false, "mine NOT interactable far from an overlook");
  ok(mines.near === true, "mine interactable when player stands on an overlook");

  console.log("[11] stop action works from an overlook");
  const stop = await page.evaluate(() => {
    const s = window.game.scene.getScene("MountainScene");
    const ov = s._overlooks[0];
    const it = s.interactables.find((x) => x.action === "stop" && !x.used);
    s.player.x = ov.x;
    s.player.y = ov.y;
    const before = {
      mines: s._minesStopped,
      progress: s.mission.objectives.find((o) => o.key === "stop").progress,
      points: window.GameState.ecoPoints,
    };
    const result = s._doInteract(it);
    return {
      result,
      used: it.used,
      mines: s._minesStopped,
      progress: s.mission.objectives.find((o) => o.key === "stop").progress,
      points: window.GameState.ecoPoints,
      before,
    };
  });
  ok(stop.result === true && stop.used, "mining drill shut down");
  ok(stop.mines === stop.before.mines + 1, "onMineStopped hook fired (+1 mine)");
  ok(stop.progress === stop.before.progress + 1, "stop mission progress +1");
  ok(stop.points > stop.before.points, "stop points awarded");

  console.log("[12] random events");
  const events = await page.evaluate(() => {
    const s = window.game.scene.getScene("MountainScene");
    const out = {};
    const placePlayer = () => {
      s.player.x = s.spawn.x + 160;
      s.player.y = s.spawn.y + 160;
    };
    placePlayer();

    s._rockSlide();
    out.rock = s.interaction.objects.some((o) => /rock_slide/.test(o.id || ""));
    const rock = s.interaction.objects.find((o) => /rock_slide/.test(o.id || ""));
    if (rock) {
      const hp = window.GameState.ecoHealth;
      rock.onInteract(rock);
      out.rockHandled = !s.interaction.objects.some((o) => o.id === rock.id);
      out.rockHealth = window.GameState.ecoHealth - hp;
    }

    s._poacherTrap();
    out.trap = s.interaction.objects.some((o) => /poacher_trap/.test(o.id || ""));
    const trap = s.interaction.objects.find((o) => /poacher_trap/.test(o.id || ""));
    if (trap) {
      const hp = window.GameState.ecoHealth;
      const pr = s.mission.objectives.find((o) => o.key === "rescue").progress;
      trap.onInteract(trap);
      out.trapHandled = !s.interaction.objects.some((o) => o.id === trap.id);
      out.trapHealth = window.GameState.ecoHealth - hp;
      out.trapProgress = s.mission.objectives.find((o) => o.key === "rescue").progress - pr;
    }

    s._meltwaterRush();
    out.rush = s.interaction.objects.some((o) => /meltwater_rush/.test(o.id || ""));
    const rush = s.interaction.objects.find((o) => /meltwater_rush/.test(o.id || ""));
    if (rush) {
      const hp = window.GameState.ecoHealth;
      const pr = s.mission.objectives.find((o) => o.key === "erosion").progress;
      rush.onInteract(rush);
      out.rushHandled = !s.interaction.objects.some((o) => o.id === rush.id);
      out.rushHealth = window.GameState.ecoHealth - hp;
      out.rushProgress = s.mission.objectives.find((o) => o.key === "erosion").progress - pr;
    }

    s._litterGust();
    out.gust = s.interaction.objects.some((o) => /litter_gust/.test(o.id || ""));
    const gust = s.interaction.objects.find((o) => /litter_gust/.test(o.id || ""));
    if (gust) {
      const hp = window.GameState.ecoHealth;
      gust.onInteract(gust);
      out.gustHandled = !s.interaction.objects.some((o) => o.id === gust.id);
      out.gustHealth = window.GameState.ecoHealth - hp;
    }

    return out;
  });
  console.log("    ", JSON.stringify(events));
  ok(events.rock && events.rockHandled && events.rockHealth === 5, "rock slide event: +5 health");
  ok(events.trap && events.trapHandled && events.trapHealth === 10 && events.trapProgress === 1, "poacher trap event: +10 health, +1 rescue");
  ok(events.rush && events.rushHandled && events.rushHealth === 5 && events.rushProgress === 1, "meltwater rush event: +5 health, +1 erosion");
  ok(events.gust && events.gustHandled && events.gustHealth === 5, "litter gust event: +5 health");

  console.log("[13] mountain quiz pass threshold");
  const quiz = await page.evaluate(async () => {
    const L = (await import("/scripts/Utilities.js")).LEVELS;
    const lvl = L.find((l) => l.key === "mountain");
    return { quizPass: lvl ? lvl.quizPass : null };
  });
  console.log("    ", JSON.stringify(quiz));
  ok(quiz.quizPass === 60, "mountain quiz pass threshold is 60%");

  console.log("\n=== ERRORS ===");
  if (errors.length) errors.forEach((e) => console.log(e));
  else console.log("No page/console errors.");

  await browser.close();
  server.close();
  const failed = failures.length + errors.length;
  console.log(failed === 0 ? "\nALL MOUNTAIN VERIFICATIONS PASSED." : `\n${failed} failure(s).`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error("Harness failed:", e);
  process.exit(2);
});
