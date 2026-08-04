# Ecosystem Adventure: Save Our Planet 🌍

An educational 2D browser game about environmental conservation, built with
**HTML5, CSS3, JavaScript (ES6)** and **Phaser 3**.

Travel to five endangered ecosystems, restore them one mission at a time, and
earn your official **Eco Ranger Certificate** by keeping the planet (and your
Eco Health) above 80%!

---

## 🎮 Features

- **Animated intro story** — six illustrated chapters with character
  portraits (Mother Earth & the Eco Ranger), typewriter dialogue, and an
  auto-transition into Level 1
- **5 playable ecosystems** — forest, coral sea, grassland, wetlands, mountains
- **Mission-based gameplay** — collect trash, plant trees/coral/grasses, clean
  polluted water, free trapped animals, stop illegal mining
- **5-question quizzes** after every level, with explanations for each answer
- **3 difficulty levels** (Easy / Medium / Hard) that change targets, timer and hazards
- **Eco Health + Energy system**, first-aid kits and water droplets
- **Procedural art & audio** — every sprite, sound and music loop is generated
  in code, so no external asset files are needed
- **Save & Continue** — progress is stored in your browser (localStorage),
  with mid-level checkpoints
- **Eco Library** — encyclopedia, achievements, photo gallery and a local leaderboard
- **Accessibility** — large-text and high-contrast modes, keyboard navigation
- **Win condition** — finish all 5 levels, score ≥80% on every quiz, keep
  overall Eco Health ≥80% → **Eco Ranger Certificate**

---

## 🕹 Controls

| Key | Action |
| --- | --- |
| `W A S D` / Arrow keys | Move |
| `SHIFT` | Run (uses Energy) |
| `SPACE` | Interact / plant / rescue |
| `ESC` | Pause |
| `F` | Toggle fullscreen |

**Touch / tablet:** on devices with a coarse pointer the game shows virtual
controls — a drag joystick on the left plus Action / Run / Inventory / Pause
buttons on the right. A hint tells you to rotate to landscape for the best
experience; the HUD automatically adapts on small screens.

---

## 🚀 How to Run

The game is a static website — no build step required. Use any of these:

### Option 1 — Local server (recommended)

```bash
npm start
```

or manually:

```bash
npx http-server . -p 8080
```

then open <http://localhost:8080>.

### Option 2 — Just open the file

Double-click `index.html`. Everything works from `file://` because Phaser 3.60
is included locally in `assets/lib/phaser.min.js` (with a CDN fallback).
Note: `localStorage` still works on `file://` in most browsers.

> A real browser is required (Phaser uses WebGL/Canvas and Web Audio).

---

## 🧪 Quality Checks

```bash
npm run check   # syntax-check every JS file (ES modules)
npm run smoke   # logic smoke tests (level data, quiz banks, mission, etc.)
npm run flow    # end-to-end headless browser test (needs Chrome/Edge + npm install)
```

- `npm run flow` boots the real game headless and walks the whole chain
  (menu → story → level select → forest gameplay → quiz → victory), then boots
  all five level scenes. Screenshots are saved to `flow-shots/` (gitignored).
- `npm run verify:hud` checks HUD, health milestones, scoring and pause in a
  live headless browser session.
- `node scripts/verify_touch.js` runs the same style of checks under a mobile
  (touch) viewport: virtual joystick movement, Action / Inventory / Pause
  buttons, and control repositioning after rotation.
- `flow.js` needs the `puppeteer-core` devDependency (`npm install`) and a
  local Chrome/Edge; it auto-detects the browser, or set `BROWSER_PATH`.

---

## ▲ Deploying

Static deploy, no build step. On **Vercel**, import the repo and the included
`vercel.json` / `.vercelignore` will serve the site as-is (with sensible cache
headers for the local Phaser lib). You can also drop the folder into any static
host (GitHub Pages, Netlify, etc.).

---

## 📁 Project Structure

```
ecosystem-adventure/
├── index.html              # HTML entry (loads Phaser + main.js)
├── style.css               # host page styling
├── main.js                 # Phaser.Game config + scene registry
├── package.json
├── assets/
│   └── lib/phaser.min.js   # local Phaser 3.60.0
├── scripts/
│   ├── GameState.js        # shared persistent + run state
│   ├── Utilities.js        # all game data (levels, quizzes, achievements...)
│   ├── TextureFactory.js   # procedural sprites/tiles/animations
│   ├── AudioManager.js     # Web Audio SFX / ambience / music
│   ├── SaveManager.js      # localStorage saves, checkpoints, leaderboard
│   ├── ScoreManager.js     # points, health, energy, achievements
│   ├── Inventory.js        # simple collected-item count map
│   ├── InventoryManager.js # reusable inventory: tools, select, events, checkpoints
│   ├── InventoryUI.js      # I-key inventory modal, tool chip, pickup animation
│   ├── Item.js             # item registry (tools + collectibles)
│   ├── Mission.js          # one objective: id, title, type, target, reward
│   ├── MissionManager.js   # tracks all objectives, events, completion
│   ├── MissionUI.js        # mission panel, +1 notifications, popups
│   ├── InteractiveObject.js# reusable SPACE-interactable wrapper (highlight, icon)
│   ├── InteractionManager.js# proximity detection, prompts, SPACE dispatch
│   ├── DialogueManager.js  # typewriter NPC dialogue + non-blocking info popups
│   ├── NotificationManager.js # queued non-overlapping slide-in notifications
│   ├── InteractiveContent.js # signboard texts + text-wrap helper
│   ├── Player.js           # Eco Ranger physics sprite
│   ├── Enemy.js            # non-violent environmental hazards
│   ├── Widgets.js          # reusable buttons/panels/sliders/toggles
│   ├── UI.js               # HUD, minimap, toasts, pause menu
│   ├── check.js            # dev: syntax checker
│   ├── smoke.js            # dev: logic smoke tests
│   └── flow.js             # dev: end-to-end headless browser test
└── scenes/
    ├── BootScene.js        # generates assets + loading screen
    ├── MainMenuScene.js    # title screen & navigation
    ├── StoryScene.js        # animated intro story (portraits, dialogue)
    ├── InfoScene.js        # how-to-play / objectives / credits / Eco Library
    ├── LevelSelectScene.js # difficulty + level cards
    ├── BaseLevel.js        # shared gameplay engine (all 5 levels)
    ├── ForestScene.js … MountainScene.js   # thin per-level scenes
    ├── QuizScene.js        # 5-question MCQ quiz
    ├── LevelCompleteScene.js
    ├── GameOverScene.js
    └── VictoryScene.js     # certificate / win-condition check
```

---

## 🌱 Learning Objectives

After playing, students should be able to:

- Explain what biodiversity is and why it matters
- Describe food chains and what happens when a link breaks
- Identify sources of pollution and how to reduce them
- Connect deforestation and mining to soil erosion and climate change
- Explain how wetlands, reefs and watersheds protect nature and people
- Recognise that every human action has an environmental consequence

---

## 🏆 Points & Win Condition

| Action | Points |
| --- | --- |
| Recycle an item | +15 |
| Plant / restore | +20 |
| Clean polluted water | +30 |
| Rescue an animal | +40 |
| Stop a mining drill | +25 |
| Remove an invasive plant | +15 |
| Complete all missions | +100 |
| Correct quiz answer | +20 |
| Wrong action | -10 |

Earn your certificate by completing **all 5 levels**, scoring **≥80% on every
quiz**, and keeping **overall Eco Health ≥80%**.

---

## ⚙ Settings & Accessibility

- Music / SFX volume sliders
- Fullscreen toggle
- Large Text mode
- High Contrast mode

---

## 🙌 Credits

Built with **Phaser 3**, **HTML5**, **CSS3** and **JavaScript (ES6)**.
All graphics, sounds and music are **generated procedurally** — no external
assets were harmed in the making of this game. 🌱

Course: *People and the Earth's Ecosystem*
