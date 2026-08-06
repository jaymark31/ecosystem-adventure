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
  in code, so no external asset files are needed. (Optional: drop a photo at
  `assets/images/character.jpg` and the game crops the face and puts it on the
  player character's head over a moving cartoon body — see below)
- **Save & Continue** — progress is stored in your browser (localStorage),
  with mid-level checkpoints
- **Eco Library** — searchable encyclopedia (with categories & progress),
  achievements with unlock dates, statistics, photo gallery, best-scores table
  and a credits screen
- **Accessibility** — large-text, high-contrast, reduced-motion and
  colorblind-palette modes, on-screen subtitles for audio cues, keyboard
  navigation with focus states
- **Expanded settings** — Master / Music / SFX volume sliders, graphics-quality
  presets (Low / Medium / High) and audio-driven gameplay tweaks, all persisted
- **Presentation Mode** 🎓 — one-click demo mode: everything unlocked with
  artificial starting score/health, progress never saved or overwritten
- **Polished loading screen** — animated globe logo, tweened progress bar and
  cycling eco-facts while textures are generated
- **Save & error hardening** — versioned saves, corruption-safe loading, a
  full-screen error overlay with reload, and responsive scaling (480→1920 wide)
- **Fully responsive + fullscreen** — Phaser FIT scaling with auto-centering on
  every screen; fullscreen toggles on the main menu, in Settings, in the pause
  menu, via the in-game `F` key and via a mobile fullscreen button; enter/exit
  notifications; a "rotate your device" prompt on portrait phones; the post-level
  **quiz is a DOM overlay with a CSS Grid** (1 column on phones, 2×2 on
  tablet/laptop/desktop) so all four answers stay fully visible from 320px
  phones up to ultrawide displays
- **Auto graphics quality** — tablets default to Medium, phones to Low,
  desktops to High (Manual Low / Medium / High still available in Settings)
- **Win condition** — finish all 5 levels, score ≥80% on every quiz, keep
  overall Eco Health ≥80% → **Eco Ranger Certificate**

---

## 🕹 Controls

| Key | Action |
| --- | --- |
| `W A S D` / Arrow keys | Move |
| `SHIFT` | Run (uses Energy) |
| `SPACE` | Interact / plant / rescue |
| `ESC` | Pause (in-game) / exit fullscreen |
| `F` | Toggle fullscreen |

**Touch / tablet:** on devices with a coarse pointer the game shows virtual
controls — a drag joystick on the left plus Action / Run / Inventory / Pause
and Fullscreen buttons on the right. In portrait, a friendly "rotate your
device" prompt appears and disappears automatically once you rotate to
landscape; the HUD adapts on small screens. Entering/exiting fullscreen shows
a small on-screen notice.

---

## 🧑🌾 Custom Character

The player is an Eco Ranger drawn procedurally. To put **your own face** on the
character instead:

1. Save a photo of a face as `assets/images/character.jpg`
2. Regenerate the bundle: `npm run bundle`
3. Refresh the game — it automatically finds the face (skin-tone detection),
   crops it to a circle, and keeps the walking/running cartoon body.

If no face is detected (or the file is missing) the game falls back to the
default procedural ranger, so it's safe to remove.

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

Double-click `index.html`. Phaser 3.60 is included locally in
`assets/lib/phaser.min.js` (with a CDN fallback).

`index.html` loads the game as a single classic script,
`assets/bundle.js`. This works everywhere — double-clicked from disk
(`file://`), hosted on any static site, or behind any cache — because there
are no ES modules to mix or block. To load the ES modules instead (development),
open `index.html?dev` (e.g. `http://localhost:8080/?dev`).

`assets/bundle.js` is generated from the source modules — after editing game
code, regenerate it with:

```bash
npm run bundle
```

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
- `npm run verify:grassland` / `verify:wetland` / `verify:mountain` boot the
  named ecosystem directly and check its level-specific content: tools,
  objectives, extra NPCs, wildlife, signboards, random events and unique
  mechanics (e.g. drone-gated mining near overlooks in the mountains).
- `node scripts/verify_touch.js` runs the same style of checks under a mobile
  (touch) viewport: virtual joystick movement, Action / Inventory / Pause
  buttons, and control repositioning after rotation.
- `npm run verify:pwa` verifies the installable-app build: manifest + icons are
  served, the service worker precaches the app shell, and the game still boots
  with the network switched off.
- `flow.js` / the `verify:*` scripts need the `puppeteer-core` devDependency
  (`npm install`) and a local Chrome/Edge; they auto-detect the browser, or
  set `BROWSER_PATH`.

---

## ▲ Deploying

Static deploy, no build step. On **Vercel**, import the repo and the included
`vercel.json` / `.vercelignore` will serve the site as-is (with sensible cache
headers for the local Phaser lib). You can also drop the folder into any static
host (GitHub Pages, Netlify, etc.).

---

## 📲 Installable App (PWA)

The game is a **Progressive Web App** — once it's hosted on any HTTPS site
(Vercel, GitHub Pages, Netlify, …), visitors can **install** it so it launches
fullscreen like a native app and even works **fully offline**:

- **Android / Chrome / Edge / desktop:** click the *Install* (⊕) icon in the
  address bar, or the "Install app" option in the browser menu.
- **iOS Safari:** tap **Share → Add to Home Screen**.
- Installed icon comes from `assets/icons/` (procedurally generated, no image
  assets needed); the page has a web app manifest (`manifest.webmanifest`) and
  a service worker (`sw.js`) that precaches the whole app shell.

Regenerate the icons after tweaking the design with:

```bash
npm run icons
```

> The service worker caches the app shell at install time and refreshes it
> whenever `VERSION` in `sw.js` is bumped, so game updates require a new
> version number there. Saves still live in `localStorage` and work offline.

---

## 📁 Project Structure

```
ecosystem-adventure/
├── index.html              # HTML entry (loads Phaser + bundle.js; ?dev = ES modules)
├── style.css               # host page styling
├── main.js                 # Phaser.Game config + scene registry
├── manifest.webmanifest    # PWA manifest (installable app metadata + icons)
├── sw.js                   # PWA service worker (offline app-shell cache)
├── package.json
├── assets/
│   ├── bundle.js           # generated single-file build (npm run bundle)
│   ├── icons/              # generated PWA icons (npm run icons)
│   ├── images/             # optional character.jpg (custom player face)
│   └── lib/phaser.min.js   # local Phaser 3.60.0
├── scripts/
│   ├── GameState.js        # shared persistent + run state
│   ├── DisplayManager.js   # device detection, auto graphics quality, rotate prompt
│   ├── FullscreenManager.js# fullscreen API wrapper + enter/exit notifications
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
│   ├── flow.js             # dev: end-to-end headless browser test
│   ├── bundle.js           # dev: builds assets/bundle.js from the source modules
│   ├── gen-icons.js        # dev: generates the PWA icons (npm run icons)
│   └── verify_*.js         # dev: per-feature headless browser tests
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

Available from the **⚙ Settings** button on the main menu, and a matching
panel in the pause menu:

- **Volume sliders** — Master, Music and SFX (music also crossfades between
  themes)
- **Graphics quality** — Low / Medium / High. A sensible default is chosen
  automatically from the device (desktop → High, tablet → Medium, phone →
  Low) until you pick one yourself; Low skips decorative ambient particles
- **Fullscreen** — toggle from the main menu (top-right button), the Settings
  panel, the pause menu, the mobile fullscreen button, or press `F`
- **Large Text** mode — larger HUD/game font
- **High Contrast** mode — stronger borders and outline for buttons/links
- **Colorblind Palette** mode — palette-shifted ecosystem art
- **Reduced Motion** mode — disables animations, tweens and ambient particles
- **Subtitles** — on-screen captions for narration and hazard cues
- **Reset Progress** — wipes save data, checkpoints and settings

**Presentation Mode** 🎓 (main menu) launches a demo run where every level is
unlocked and the stats are staged for showing off the game. Nothing is saved
and your real progress is left untouched.

## 🙌 Credits

Built with **Phaser 3**, **HTML5**, **CSS3** and **JavaScript (ES6)**.
All graphics, sounds and music are **generated procedurally** — no external
assets were harmed in the making of this game. 🌱

Course: *People and the Earth's Ecosystem*
