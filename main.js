/* =====================================================================
   Ecosystem Adventure - Save Our Planet
   Entry point: builds the Phaser.Game instance and wires up all scenes.
   ===================================================================== */

import { GAME_VERSION, GAME_TITLE } from "./scripts/Utilities.js";
import SaveManager from "./scripts/SaveManager.js";
import GameState from "./scripts/GameState.js";
import TouchControls from "./scripts/TouchControls.js";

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

document.title = `${GAME_TITLE} v${GAME_VERSION}`;

// Inject the large-text accessibility class as soon as possible.
if (GameState.settings.largeText) {
  document.body.classList.add("large-text");
}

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

// Reposition the virtual touch controls whenever Phaser resizes the canvas
// (e.g. device rotation / window resize) so they always match the play area.
TouchControls.bindGame(window.game);
