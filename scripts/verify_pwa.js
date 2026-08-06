/* =====================================================================
   verify_pwa.js
   PWA verification: serves the game over HTTP, checks the manifest and
   icons are reachable, waits for the service worker to install/activate,
   then reloads the page with the network OFF and confirms the game still
   boots from the service-worker cache. Run with:
     node scripts/verify_pwa.js
   ===================================================================== */

import puppeteer from "puppeteer-core";
import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const GAME_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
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
  ".webmanifest": "application/manifest+json", ".json": "application/json",
  ".png": "image/png", ".svg": "image/svg+xml",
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
  await new Promise((r) => server.listen(0, r));
  const url = `http://localhost:${server.address().port}/`;

  const browser = await puppeteer.launch({
    executablePath: executable,
    headless: "new",
    args: ["--no-sandbox", "--disable-gpu", "--autoplay-policy=no-user-gesture-required"],
  });
  const page = await browser.newPage();

  const errors = [];
  page.on("pageerror", (err) => errors.push(`[pageerror] ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`[console.error] ${msg.text()}`);
  });

  // 1. First visit: everything loads from the network and the SW registers.
  await page.goto(url, { waitUntil: "load", timeout: 60000 });
  await page.waitForFunction(() => window.game && window.game.isBooted, { timeout: 60000 });
  await sleep(1500);

  const manifest = await page.evaluate(() => {
    const link = document.querySelector('link[rel="manifest"]');
    return link ? link.getAttribute("href") : null;
  });
  ok(manifest === "manifest.webmanifest", "index.html links the manifest");

  const swState = await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) return "unsupported";
    const reg = await navigator.serviceWorker.ready;
    return (reg.active && reg.active.state) || "none";
  });
  ok(swState === "activated", `service worker active (state=${swState})`);

  // 2. Manifest and icons are served correctly.
  const fetched = await Promise.all(
    ["manifest.webmanifest", "assets/icons/icon-192.png", "assets/icons/icon-512.png"].map((p) =>
      fetch(url + p).then(async (r) => [p, r.status, r.headers.get("content-type")])
    )
  );
  for (const [p, status, type] of fetched) {
    ok(status === 200, `${p} served (${type})`);
  }

  // 3. The precache contains the app shell.
  const cached = await page.evaluate(async () => {
    const keys = await caches.keys();
    const cache = await caches.open(keys[0]);
    const paths = (await cache.keys()).map((r) => new URL(r.url).pathname);
    return { keys, paths };
  });
  ok(
    cached.paths.some((p) => p.endsWith("index.html")) && cached.paths.some((p) => p.endsWith("bundle.js")),
    `app shell precached (${cached.paths.length} entries)`
  );

  // 4. Offline reload: the game must boot with no network at all.
  const cdp = await page.createCDPSession();
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0,
  });
  await page.goto(url, { waitUntil: "load", timeout: 60000 }).catch(() => {});
  await page.waitForFunction(() => window.game && window.game.isBooted, { timeout: 60000 }).catch(() => {});
  await sleep(2000);

  const booted = await page.evaluate(() => {
    const canvas = document.querySelector("#game-container canvas");
    return { hasCanvas: !!canvas, hasGame: !!(window.game && window.game.isBooted) };
  });
  ok(booted.hasCanvas && booted.hasGame, "game boots from cache while offline");

  ok(errors.length === 0, `no page/console errors (${errors.length})`);
  for (const e of errors) console.log("      ", e);

  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  });
  await browser.close();
  server.close();

  if (failures.length) {
    console.error(`\n${failures.length} check(s) failed.`);
    process.exit(1);
  }
  console.log("\nAll PWA checks passed.");
}

main();
