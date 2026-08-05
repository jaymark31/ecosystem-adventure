/* =====================================================================
   Ecosystem Adventure - Save Our Planet
   Entry point: builds the Phaser.Game instance and wires up all scenes.
   ===================================================================== */

import { GAME_VERSION, GAME_TITLE } from "./scripts/Utilities.js";
import SaveManager from "./scripts/SaveManager.js";
import GameState from "./scripts/GameState.js";
import TouchControls from "./scripts/TouchControls.js";
import DisplayManager from "./scripts/DisplayManager.js";
import FullscreenManager from "./scripts/FullscreenManager.js";

import BootScene from "./scenes/BootScene.js";
import MainMenuScene from "./scenes/MainMenuScene.js";
import InfoScene from "./scenes/InfoScene.js";
import StoryScene from "./scenes/StoryScene.js";
import LevelSelectScene from "./scenes/LevelSelectScene.js";
import ForestScene from "./scenes/ForestScene.js";
import OceanScene from "./scenes/OceanScene.js";
import GrasslandScene from "./scenes/GrasslandScene.js";
import WetlandScene from "./scenes/WetlandScene.js";
import MountainScene from "./scenes/MountainScene.js";
import QuizScene from "./scenes/QuizScene.js";
import LevelCompleteScene from "./scenes/LevelCompleteScene.js";
import GameOverScene from "./scenes/GameOverScene.js";
import VictoryScene from "./scenes/VictoryScene.js";

// Restore persisted settings (music volume, sfx volume, etc.) before the
// game boots so audio and UI reflect the player's preferences immediately.
SaveManager.load();

// Pick a default graphics quality from the device capabilities — but only
// until the player chooses one manually (GameState.settings.graphicsAuto
// flips to false when they do). Tables → medium, phones → low, desktop → high.
if (GameState.settings.graphicsAuto) {
  GameState.applySettings({ graphicsQuality: DisplayManager.detectGraphicsQuality() });
}

document.title = `${GAME_TITLE} v${GAME_VERSION}`;

// Sync accessibility CSS classes on <body> so every screen inherits them.
function applyGameAccessibility() {
  const s = GameState.settings;
  document.body.classList.toggle("large-text", !!s.largeText);
  document.body.classList.toggle("high-contrast", !!s.highContrast);
  document.body.classList.toggle("colorblind", !!s.colorBlind);
  document.body.classList.toggle("reduced-motion", !!s.reducedMotion);
  document.body.classList.toggle("subtitles", !!s.subtitles);
  const el = document.documentElement;
  el.dataset.graphics = s.graphicsQuality || "high";
}
applyGameAccessibility();
window.applyGameAccessibility = applyGameAccessibility;
window.GameState = GameState;

// ---------------------------------------------------------------------
// Global error overlay (scene crashes, unhandled errors, module failures)
// ---------------------------------------------------------------------
function showFatalError(message) {
  let box = document.getElementById("ec-error-box");
  if (!box) {
    box = document.createElement("div");
    box.id = "ec-error-box";
    box.innerHTML =
      "<h2>Something went wrong</h2>" +
      "<p id=\"ec-error-msg\"></p>" +
      "<button type=\"button\" id=\"ec-error-reload\">Reload game</button>";
    document.body.appendChild(box);
  }
  box.querySelector("#ec-error-msg").textContent = message;
  box.style.display = "flex";
}
window.addEventListener("error", (e) => {
  if (e && e.message && /(script error|uncaught)/i.test(e.message)) {
    showFatalError(e.message + (e.filename ? "\n" + e.filename : ""));
  }
});
window.addEventListener("unhandledrejection", (e) => {
  if (e && e.reason && e.reason instanceof Error) showFatalError(e.reason.message);
});

// ---------------------------------------------------------------------
// Phaser configuration
// ---------------------------------------------------------------------
const config = {
  type: Phaser.AUTO,
  parent: "game-container",
  width: 960,
  height: 600,
  backgroundColor: "#87ceeb",
  title: GAME_TITLE,
  version: GAME_VERSION,
  pixelArt: false,
  roundPixels: false,
  fps: { target: 60, smoothStep: true },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    min: { width: 480, height: 300 },
    max: { width: 1920, height: 1080 },
  },
  physics: {
    default: "arcade",
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false,
    },
  },
  scene: [
    BootScene,
    MainMenuScene,
    InfoScene,
    StoryScene,
    LevelSelectScene,
    ForestScene,
    OceanScene,
    GrasslandScene,
    WetlandScene,
    MountainScene,
    QuizScene,
    LevelCompleteScene,
    GameOverScene,
    VictoryScene,
  ],
};

// Expose the instance so tools/console can inspect it during development.
window.game = new Phaser.Game(config);

// Wire up display helpers (device classes, rotate prompt, resize events)
// and the fullscreen manager (state sync + enter/exit notifications).
DisplayManager.initDisplayManager(window.game);
FullscreenManager.initFullscreenManager();

// Surface Phaser-level failures (bad scene boot, asset errors, etc.)
window.game.events.on(Phaser.Core.Events.ERROR, (err) => {
  if (err && err.message) showFatalError(err.message);
});

// Enter fullscreen at boot if the player enabled it previously.
if (GameState.settings.fullscreen) FullscreenManager.enterFullscreen();

// Reposition the virtual touch controls whenever Phaser resizes the canvas
// (e.g. device rotation / window resize) so they always match the play area.
TouchControls.bindGame(window.game);
