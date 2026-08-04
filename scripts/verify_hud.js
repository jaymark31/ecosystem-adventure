/* =====================================================================
   verify_hud.js
   Browser verification for Prompt 9 (Eco Points, Eco Health, HUD,
   Statistics). Boots the real game, enters ForestScene and exercises the
   new HUD/health/stats managers plus the ESC pause toggle. Run with:
     node scripts/verify_hud.js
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

  // Grab the shared GameState singleton via dynamic import (same module
  // graph as main.js) so evaluates can read/mutate shared run state.
  await page.evaluate(async () => {
    window.GameState = (await import("/scripts/GameState.js")).default;
  });

  const clickGame = async (gx, gy) => {
    const rect = await page.evaluate(() => {
      const c = document.querySelector("#game-container canvas");
      const r = c.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height };
    });
    await page.mouse.click(rect.x + (gx / 960) * rect.w, rect.y + (gy / 600) * rect.h);
  };

  const sc = () =>
    page.evaluate(() => {
      const g = window.game;
      const s = g.scene.getScene("ForestScene");
      return {
        active: s && s.scene.isActive(),
        hasHud: !!(s && s.hud),
        hasHealthMgr: !!(s && s.healthMgr),
        hasStatsMgr: !!(s && s.statsMgr),
      };
    });

  console.log("[1] enter ForestScene");
  await clickGame(480, 225);
  await sleep(1200);
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press("Space");
    await sleep(110);
  }
  await sleep(2500);
  const s1 = await sc();
  ok(s1.active && s1.hasHud && s1.hasHealthMgr && s1.hasStatsMgr, "ForestScene active with hud/healthMgr/statsMgr");

  console.log("[2] HUD initial state");
  const hud = await page.evaluate(() => {
    const sc2 = window.game.scene.getScene("ForestScene");
    const h = sc2.hud;
    return {
      points: h.pointsText.text,
      health: h.healthText.text,
      timer: h.timerText.text,
      obj: h.objectiveText.text,
      tool: h.toolText.text,
      healthVal: h._displayHealth,
    };
  });
  console.log("    hud:", JSON.stringify(hud));
  ok(hud.health === "50%" && hud.healthVal === 50, "health bar shows 50%");
  ok(/pts/.test(hud.points), "points text renders");
  ok(/\d+:\d\d/.test(hud.timer), "timer renders MM:SS");
  ok(hud.obj.length > 0, "objective panel populated");
  await page.screenshot({ path: path.join(GAME_DIR, "flow-shots", "hud_01_initial.png") });

  console.log("[3] statsMgr accumulates play time");
  await sleep(2500);
  const playTime = await page.evaluate(() => window.GameState.stats.playTime || 0);
  ok(playTime > 0, `playTime accumulated (${playTime}s)`);

  console.log("[4] health restore -> milestone 75 + tier green");
  const after = await page.evaluate(() => {
    const sc2 = window.game.scene.getScene("ForestScene");
    sc2.score.changeHealth(25);
    return {
      health: window.GameState.ecoHealth,
      tier: sc2.healthMgr.tier,
      m75: sc2.healthMgr._reachedMilestones.has(75),
      layerVisible: sc2.hud.milestoneLayer.visible,
    };
  });
  console.log("    ", JSON.stringify(after));
  ok(after.health === 75 && after.tier === "green", "75% reached, green tier");
  ok(after.m75, "milestone 75 marked reached");
  ok(after.layerVisible, "milestone notification slides in");

  console.log("[5] full health -> celebration + milestone 100");
  const full = await page.evaluate(() => {
    const sc2 = window.game.scene.getScene("ForestScene");
    sc2.score.changeHealth(500);
    return {
      health: window.GameState.ecoHealth,
      m100: sc2.healthMgr._reachedMilestones.has(100),
      celebrated: sc2._fullHealthCelebrated,
      tier: sc2.healthMgr.tier,
    };
  });
  ok(full.health === 100 && full.m100 && full.celebrated && full.tier === "green", "100% -> full celebration fired");
  await sleep(600);
  await page.screenshot({ path: path.join(GAME_DIR, "flow-shots", "hud_02_full.png") });

  console.log("[6] float score text renders");
  const floats = await page.evaluate(() => {
    const sc2 = window.game.scene.getScene("ForestScene");
    sc2.hud.floatScore(300, 300, "+10", "#7cc98a");
    const found = [];
    sc2.children.list.forEach((o) => {
      if (o && o.text === "+10") found.push(o.y);
    });
    return found;
  });
  ok(floats.length === 1, "floatScore creates a world text");

  console.log("[7] trample young tree -> -20 + combo reset");
  const trample = await page.evaluate(() => {
    const sc2 = window.game.scene.getScene("ForestScene");
    const fake = sc2.add.image(400, 300, "sprout").setData("young", true);
    sc2.youngTrees.add(fake);
    sc2.score.awardGoodAction(10, "collect"); // combo 1
    sc2.score.awardGoodAction(10, "collect"); // combo 2
    const afterAward = window.GameState.ecoPoints;
    sc2._onTrampleYoungTree(sc2.player, fake);
    return {
      destroyed: !fake.active,
      delta: window.GameState.ecoPoints - afterAward,
      combo: sc2.score.combo,
      comboActive: sc2.score.comboActive,
    };
  });
  console.log("    ", JSON.stringify(trample));
  ok(trample.destroyed, "young tree destroyed");
  ok(trample.delta === -20, "-20 points applied");
  ok(trample.combo === 0 && !trample.comboActive, "combo reset");

  console.log("[8] combo badge activates");
  const combo = await page.evaluate(() => {
    const sc2 = window.game.scene.getScene("ForestScene");
    sc2.hud.setCombo(false, 0);
    const a = sc2.score.awardGoodAction(10, "collect");
    const b = sc2.score.awardGoodAction(10, "collect");
    const c = sc2.score.awardGoodAction(10, "collect");
    sc2.hud.setCombo(c.active, c.combo);
    return { active: c.active, combo: c.combo, alpha: sc2.hud.comboText.alpha, text: sc2.hud.comboText.text };
  });
  ok(combo.active && combo.combo === 3 && combo.alpha > 0, `combo badge shown (${combo.text})`);

  console.log("[9] wrong action penalty + never-negative");
  const wrong = await page.evaluate(() => {
    const sc2 = window.game.scene.getScene("ForestScene");
    sc2.score.addPoints(0);
    sc2.score.resetCombo();
    sc2._wrongAction();
    sc2._wrongAction(); // second is throttled by cooldown
    return { points: window.GameState.ecoPoints };
  });
  console.log("    points now:", wrong.points);
  ok(wrong.points >= 0, "eco points never negative");

  console.log("[10] pause opens + closes (held ESC press)");
  const pressHold = async (key, ms = 250) => {
    await page.keyboard.down(key);
    await sleep(ms);
    await page.keyboard.up(key);
    await sleep(200);
  };
  await pressHold("Escape");
  const paused = await page.evaluate(() => {
    const sc2 = window.game.scene.getScene("ForestScene");
    return { isPaused: sc2.isPaused, pauseShown: sc2.ui.pauseShown };
  });
  await page.screenshot({ path: path.join(SHOT_DIR, "hud_03_pause.png") });
  ok(paused.isPaused === true && paused.pauseShown === true, `ESC hold opens pause menu (isPaused=${paused.isPaused}, pauseShown=${paused.pauseShown})`);
  await pressHold("Escape");
  const resumed = await page.evaluate(() => {
    const sc2 = window.game.scene.getScene("ForestScene");
    return { isPaused: sc2.isPaused, pauseShown: sc2.ui.pauseShown };
  });
  ok(resumed.isPaused === false && resumed.pauseShown === false, `ESC hold closes pause menu (isPaused=${resumed.isPaused}, pauseShown=${resumed.pauseShown})`);

  console.log("\n=== ERRORS ===");
  if (errors.length) errors.forEach((e) => console.log(e));
  else console.log("No page/console errors.");

  await browser.close();
  server.close();
  const failed = failures.length + errors.length;
  console.log(failed === 0 ? "\nALL HUD VERIFICATIONS PASSED." : `\n${failed} failure(s).`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error("Harness failed:", e);
  process.exit(2);
});
