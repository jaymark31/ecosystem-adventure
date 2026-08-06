/* =====================================================================
   flow.js
   Dev-only end-to-end browser smoke test. Boots the real game headless
   and walks the whole chain: Main Menu -> Story -> Level 1 (Forest) ->
   gameplay (walk + pause) -> mission complete -> Level Complete -> Quiz
   (answer 5) -> Level Select -> Victory -> Game Over, then boots every
   one of the five level scenes to confirm they render.

   Requires puppeteer-core (devDependency) and a local Chrome/Edge.

   Usage:
     npm run flow                       # auto-detect browser
     BROWSER_PATH=C:\...\chrome.exe npm run flow

   Exits non-zero if any step or page error occurs.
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
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].filter(Boolean);

const executable = CANDIDATES.find((p) => fs.existsSync(p));
if (!executable) {
  console.error("No Chrome/Edge found. Set BROWSER_PATH to the browser executable.");
  process.exit(2);
}

const MIME = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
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

async function main() {
  if (!fs.existsSync(SHOT_DIR)) fs.mkdirSync(SHOT_DIR);
  await new Promise((r) => server.listen(0, r));
  const url = `http://localhost:${server.address().port}/`;

  console.log(`Serving ${GAME_DIR} via ${executable}`);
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

  const step = async (name, fn) => {
    try {
      await fn();
      console.log(`OK   ${name}`);
    } catch (e) {
      errors.push(`[step ${name}] ${e.message}`);
      console.log(`FAIL ${name}: ${e.message}`);
    }
  };

  const curScene = () =>
    page.evaluate(() => {
      const g = window.game;
      return g ? g.scene.getScenes(true).map((s) => s.scene.key).join(",") : "none";
    });

  const expectScene = async (name) => {
    const scene = await curScene();
    if (!scene.includes(name)) throw new Error(`expected ${name}, got ${scene}`);
  };

  // Map game-space coordinates (960x600 world) to page coordinates via the canvas rect.
  const clickGame = async (gx, gy) => {
    const rect = await page.evaluate(() => {
      const c = document.querySelector("#game-container canvas");
      const r = c.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height };
    });
    await page.mouse.click(rect.x + (gx / 960) * rect.w, rect.y + (gy / 600) * rect.h);
  };

  const shot = (name) => page.screenshot({ path: path.join(SHOT_DIR, name) });

  await step("main menu active", async () => expectScene("MainMenu"));
  await shot("flow_01_mainmenu.png");

  await step("click Play -> Story", async () => {
    await clickGame(480, 225);
    await sleep(1500);
    await expectScene("Story");
  });

  await step("skip story (14 x Space) -> Level 1 (ForestScene)", async () => {
    for (let i = 0; i < 14; i++) {
      await page.keyboard.press("Space");
      await sleep(120);
    }
    await sleep(3000);
    await expectScene("ForestScene");
  });
  await shot("flow_02_storyskip_forest.png");

  await step("gameplay tick (walk)", async () => {
    await page.keyboard.down("KeyD");
    await sleep(1200);
    await page.keyboard.up("KeyD");
    await sleep(400);
    const p = await page.evaluate(() => {
      const g = window.game;
      const sc = g.scene.getScene("ForestScene");
      return sc && sc.player ? { x: Math.round(sc.player.x), y: Math.round(sc.player.y) } : null;
    });
    console.log("  player pos:", JSON.stringify(p));
    if (!p) throw new Error("no player object");
  });

  await step("pause opens + closes", async () => {
    await page.keyboard.down("Escape");
    await sleep(250);
    await page.keyboard.up("Escape");
    await sleep(400);
    const p1 = await page.evaluate(() => {
      const sc = window.game.scene.getScene("ForestScene");
      return sc && { isPaused: sc.isPaused, pauseShown: sc.ui.pauseShown };
    });
    if (!p1 || !p1.isPaused || !p1.pauseShown) throw new Error(`pause did not open (${JSON.stringify(p1)})`);
    await shot("flow_04_pause.png");
    await page.keyboard.down("Escape");
    await sleep(250);
    await page.keyboard.up("Escape");
    await sleep(400);
    const p2 = await page.evaluate(() => {
      const sc = window.game.scene.getScene("ForestScene");
      return sc && { isPaused: sc.isPaused, pauseShown: sc.ui.pauseShown };
    });
    if (!p2 || p2.isPaused || p2.pauseShown) throw new Error(`pause did not close (${JSON.stringify(p2)})`);
  });

  await step("mission completion -> LevelComplete", async () => {
    await page.evaluate(() => {
      const sc = window.game.scene.getScene("ForestScene");
      sc.mission.objectives.forEach((o) => sc.mission.setProgress(o.key, o.target + 99));
    });
    await sleep(2800);
    await expectScene("LevelComplete");
  });
  await shot("flow_05_levelcomplete.png");

  await step("take quiz -> Quiz", async () => {
    await clickGame(360, 470);
    await sleep(1500);
    await expectScene("Quiz");
  });
  await shot("flow_06_quiz.png");

  await step("answer all 5 (option A), finish -> LevelSelect", async () => {
    for (let i = 0; i < 5; i++) {
      await page.waitForSelector(".ec-quiz .ec-answer", { timeout: 5000 });
      await page.click('.ec-quiz .ec-answer[data-idx="0"]');
      await sleep(400);
      await page.waitForSelector(".ec-quiz .ec-quiz-next:not([hidden])", { timeout: 5000 });
      await page.click(".ec-quiz .ec-quiz-next");
      await sleep(400);
    }
    await sleep(600);
    await page.waitForSelector(".ec-quiz .ec-quiz-next", { timeout: 5000 });
    await page.click(".ec-quiz .ec-quiz-next");
    await sleep(1200);
    await expectScene("LevelSelect");
  });

  await step("force all levels done -> Victory (won)", async () => {
    await page.evaluate(() => {
      localStorage.setItem("eco_adventure_save_v1", JSON.stringify({
        unlockedLevels: ["forest", "ocean", "grassland", "wetland", "mountain"],
        completedLevels: ["forest", "ocean", "grassland", "wetland", "mountain"],
        quizScores: { forest: 100, ocean: 100, grassland: 100, wetland: 100, mountain: 100 },
        bestScores: { forest: 1000 },
        totalEcoPoints: 5000,
        achievements: [],
        encyclopedia: [],
        gallery: [],
        badges: [],
        hasSeenStory: true,
        bestLevelTime: {},
        stats: { treesPlanted: 0, animalsRescued: 0, itemsRecycled: 0, levelsCompleted: 5, quizzesPassed: 5, perfectQuizzes: 5, fastest: false, healthSum: 500, healthRuns: 5 },
        difficulty: "easy",
        settings: {},
      }));
    });
    await page.reload({ waitUntil: "load" });
    await sleep(3000);
    await page.evaluate(() => {
      window.game.scene.start("Victory");
    });
    await sleep(1500);
    await expectScene("Victory");
  });
  await shot("flow_07_victory.png");

  await step("GameOver scene renders", async () => {
    await page.evaluate(() => {
      window.game.scene.start("GameOver", { levelKey: "forest", reason: "Test reason" });
    });
    await sleep(1200);
    await expectScene("GameOver");
  });
  await shot("flow_08_gameover.png");

  await step("all 5 level scenes boot (player present)", async () => {
    const scenes = [
      ["ForestScene", "forest"],
      ["OceanScene", "ocean"],
      ["GrasslandScene", "grassland"],
      ["WetlandScene", "wetland"],
      ["MountainScene", "mountain"],
    ];
    for (const [sceneKey, levelKey] of scenes) {
      await page.evaluate((sk) => {
        const g = window.game;
        g.scene.getScenes(true).forEach((s) => {
          if (s.scene.key !== sk) g.scene.stop(s.scene.key);
        });
        g.scene.start(sk);
      }, sceneKey);
      await sleep(2000);
      const p = await page.evaluate((sk) => {
        const sc = window.game.scene.getScene(sk);
        return sc && sc.scene.isActive() && sc.player
          ? { scene: sc.scene.key, x: Math.round(sc.player.x), y: Math.round(sc.player.y) }
          : null;
      }, sceneKey);
      console.log(`  ${sceneKey}:`, JSON.stringify(p));
      if (!p || !p.scene.includes(sceneKey)) throw new Error(`${sceneKey} failed to boot`);
      await shot(`flow_09_${levelKey}.png`);
    }
  });

  console.log("\n=== ERRORS ===");
  if (errors.length) {
    errors.forEach((e) => console.log(e));
    console.log(`\n${errors.length} error(s) found.`);
  } else {
    console.log("No page/console errors across the full flow.");
  }

  await browser.close();
  server.close();
  process.exit(errors.length ? 1 : 0);
}

main().catch((e) => {
  console.error("Harness failed:", e);
  process.exit(2);
});
