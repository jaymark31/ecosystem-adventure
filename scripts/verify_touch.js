/* =====================================================================
   verify_touch.js
   Mobile verification for the responsive/touch build. Emulates a phone
   viewport, enters ForestScene and exercises the virtual joystick plus
   the Action / Inventory / Pause DOM buttons. Run with:
     node scripts/verify_touch.js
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
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml",
  ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav",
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
    args: ["--no-sandbox", "--disable-gpu", "--autoplay-policy=no-user-gesture-required"],
  });
  const page = await browser.newPage();
  await page.emulate({
    viewport: { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1",
  });

  const errors = [];
  page.on("pageerror", (err) => errors.push(`[pageerror] ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`[console.error] ${msg.text()}`);
  });

  await page.goto(url, { waitUntil: "load", timeout: 60000 });
  await sleep(3000);

  console.log("[1] touch device detected");
  const detected = await page.evaluate(async () => {
    window.GameState = (await import("/scripts/GameState.js")).default;
    return {
      touch: window.GameState.touch,
      hasControls: !!document.getElementById("touch-controls"),
    };
  });
  ok(detected.touch === true, `GameState.touch = ${detected.touch}`);
  ok(detected.hasControls, "touch-controls DOM injected");

  console.log("[2] enter ForestScene");
  await page.mouse.click(480, 225);
  await sleep(1500);
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press("Space");
    await sleep(110);
  }
  await sleep(2500);
  const inScene = await page.evaluate(() => {
    const s = window.game.scene.getScene("ForestScene");
    const root = document.getElementById("touch-controls");
    const joy = root && root.querySelector(".tc-joy");
    return {
      active: s && s.scene.isActive(),
      hidden: root ? root.classList.contains("hidden") : true,
      joyLeft: joy ? joy.style.left : "",
      joyTop: joy ? joy.style.top : "",
    };
  });
  ok(inScene.active, "ForestScene active");
  ok(!inScene.hidden, "touch controls visible in gameplay");
  ok(inScene.joyLeft !== "" && inScene.joyTop !== "", `joystick positioned (${inScene.joyLeft}, ${inScene.joyTop})`);
  await page.screenshot({ path: path.join(SHOT_DIR, "touch_01_level.png") });

  console.log("[3] joystick drag right -> player moves");
  const joyRect = await page.evaluate(() => {
    const r = document.querySelector(".tc-joy").getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 };
  });
  const x0 = await page.evaluate(() => window.game.scene.getScene("ForestScene").player.x);
  await page.touchscreen.touchStart(joyRect.x, joyRect.y);
  await page.touchscreen.touchMove(joyRect.x + joyRect.r * 0.85, joyRect.y);
  await sleep(900);
  await page.touchscreen.touchMove(joyRect.x, joyRect.y);
  await page.touchscreen.touchEnd();
  await sleep(300);
  const moved = await page.evaluate(() => ({
    x: window.game.scene.getScene("ForestScene").player.x,
  }));
  const dx = moved.x - x0;
  console.log(`    player.x ${x0} -> ${moved.x} (dx=${dx})`);
  ok(dx > 20, `joystick moved the player (dx=${Math.round(dx)}px)`);

  console.log("[4] action button (no target) -> wrong action toast");
  const beforeToast = await page.evaluate(() => {
    const sc = window.game.scene.getScene("ForestScene");
    sc.interactables.forEach((it) => {
      if (it.sprite) it.sprite.destroy();
      it.used = true;
    });
    return sc.ui.toastText.text;
  });
  const actRect = await page.evaluate(() => {
    const r = document.querySelector(".tc-action").getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  await page.touchscreen.touchStart(actRect.x, actRect.y);
  await page.touchscreen.touchEnd();
  await sleep(400);
  const afterToast = await page.evaluate(() => window.game.scene.getScene("ForestScene").ui.toastText.text);
  console.log(`    toast: "${beforeToast}" -> "${afterToast}"`);
  ok(afterToast.includes("Wrong action"), "action button reached the game input");

  console.log("[5] pause button toggles pause menu");
  const pauseRect = await page.evaluate(() => {
    const r = document.querySelector(".tc-pause").getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  await page.touchscreen.touchStart(pauseRect.x, pauseRect.y);
  await page.touchscreen.touchEnd();
  await sleep(400);
  const p1 = await page.evaluate(() => {
    const sc = window.game.scene.getScene("ForestScene");
    return { isPaused: sc.isPaused, pauseShown: sc.ui.pauseShown };
  });
  ok(p1.isPaused === true && p1.pauseShown === true, "pause menu opened");
  await page.screenshot({ path: path.join(SHOT_DIR, "touch_02_pause.png") });
  await page.touchscreen.touchStart(pauseRect.x, pauseRect.y);
  await page.touchscreen.touchEnd();
  await sleep(400);
  const p2 = await page.evaluate(() => {
    const sc = window.game.scene.getScene("ForestScene");
    return { isPaused: sc.isPaused, pauseShown: sc.ui.pauseShown };
  });
  ok(p2.isPaused === false && p2.pauseShown === false, "pause menu closed");

  console.log("[6] inventory button toggles inventory modal");
  const invRect = await page.evaluate(() => {
    const r = document.querySelector(".tc-inv").getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  await page.touchscreen.touchStart(invRect.x, invRect.y);
  await page.touchscreen.touchEnd();
  await sleep(400);
  const i1 = await page.evaluate(() => window.game.scene.getScene("ForestScene").inventoryUI.isOpen());
  ok(i1 === true, "inventory opened");
  await page.touchscreen.touchStart(invRect.x, invRect.y);
  await page.touchscreen.touchEnd();
  await sleep(400);
  const i2 = await page.evaluate(() => window.game.scene.getScene("ForestScene").inventoryUI.isOpen());
  ok(i2 === false, "inventory closed");

  console.log("[7] rotate to landscape -> controls reposition within canvas");
  await page.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await sleep(700);
  const rot = await page.evaluate(() => {
    const c = document.querySelector("#game-container canvas").getBoundingClientRect();
    const joy = document.querySelector(".tc-joy").getBoundingClientRect();
    const act = document.querySelector(".tc-action").getBoundingClientRect();
    const hidden = document.getElementById("touch-controls").classList.contains("hidden");
    return {
      hidden,
      joyIn: joy.left >= c.left - 5 && joy.bottom <= c.bottom + 5 && joy.left >= 0 && joy.top >= 0,
      actIn: act.right <= c.right + 5 && act.bottom <= c.bottom + 5 && act.left >= 0 && act.top >= 0,
      canvas: { w: Math.round(c.width), h: Math.round(c.height) },
      joy: { l: Math.round(joy.left), t: Math.round(joy.top) },
      act: { l: Math.round(act.left), t: Math.round(act.top) },
    };
  });
  console.log("    ", JSON.stringify(rot));
  ok(!rot.hidden, "controls still visible after rotation");
  ok(rot.joyIn, "joystick stays inside the canvas");
  ok(rot.actIn, "action button stays inside the canvas");
  await page.screenshot({ path: path.join(SHOT_DIR, "touch_03_landscape.png") });

  console.log("\n=== ERRORS ===");
  if (errors.length) errors.forEach((e) => console.log(e));
  else console.log("No page/console errors.");

  await browser.close();
  server.close();
  const failed = failures.length + errors.length;
  console.log(failed === 0 ? "\nALL TOUCH VERIFICATIONS PASSED." : `\n${failed} failure(s).`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
