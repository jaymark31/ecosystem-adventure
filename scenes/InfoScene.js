/* =====================================================================
    InfoScene
    A generic informational screen reused for several menu entries:
      - howtoplay   controls & tips
      - objectives  learning objectives of the game
      - credits     acknowledgements
      - library     encyclopedia / achievements / gallery / leaderboard / statistics
      - statistics  lifetime progress stats (Eco Points, actions, play time)


   Content is rendered into a scrollable panel (mouse wheel / keys).
   ===================================================================== */

import GameState from "../scripts/GameState.js";
import SaveManager from "../scripts/SaveManager.js";
import AudioManager from "../scripts/AudioManager.js";
import { PALETTE as C, LEVELS, ENCYCLOPEDIA, ACHIEVEMENTS, GALLERY, formatNumber } from "../scripts/Utilities.js";
import { FONT, makeButton, makePanel } from "../scripts/Widgets.js";

export default class InfoScene extends Phaser.Scene {
  constructor() {
    super({ key: "Info" });
  }

  create(data) {
    this.mode = (data && data.mode) || "howtoplay";
    this.encSearch = "";
    this.encCat = "All";
    this.cameras.main.fadeIn(400);
    AudioManager.music(this.mode === "credits" ? "mountain" : "menu");

    const w = this.scale.width;
    const h = this.scale.height;

    // Background
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x2f7fb5, 0x2f7fb5, 0x1d5c43, 0x1d5c43, 1);
    bg.fillRect(0, 0, w, h);
    this.add.particles(0, 0, "leaf_particle", {
      x: { min: 0, max: w },
      y: -20,
      lifespan: 12000,
      speedY: { min: 20, max: 55 },
      scale: { start: 0.7, end: 0.3 },
      alpha: { start: 0.5, end: 0.1 },
      frequency: 700,
    });

    const titles = {
      howtoplay: "HOW TO PLAY",
      objectives: "LEARNING OBJECTIVES",
      credits: "CREDITS",
      library: "ECO LIBRARY",
      statistics: "MY STATISTICS",
    };
    this.add
      .text(w / 2, 40, titles[this.mode] || "INFO", {
        fontFamily: FONT,
        fontSize: 34,
        color: "#ffffff",
        stroke: "#15302a",
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    // Back button
    makeButton(this, w - 90, 40, "← Back", () => this.scene.start("MainMenu"), {
      w: 120,
      h: 38,
      large: GameState.settings.largeText ? 1.25 : 1,
      color: C.greenDark,
    });

    // Library tabs
    if (this.mode === "library") {
      const tabs = [
        ["Encyclopedia", "encyclopedia"],
        ["Achievements", "achievements"],
        ["Gallery", "gallery"],
        ["Leaderboard", "leaderboard"],
        ["Statistics", "statistics"],
      ];
      this.subMode = "encyclopedia";
      tabs.forEach(([label, key], i) => {
        const btn = makeButton(this, w / 2 - 352 + i * 176, 84, label, () => {
          this.subMode = key;
          this.scrollY = 0;
          this.content.y = 0;
          this._renderContent();
        }, {
          w: 168,
          h: 32,
          large: 1,
          fontSize: 14,
          color: i === 0 ? C.green : C.greenDark,
        });
        this.add.existing(btn);
        this.tabButtons = this.tabButtons || [];
        this.tabButtons.push(btn);
      });
    }

    // Scroll panel
    this.panelTop = 96;
    this.panelBottom = h - 16;
    const mask = this.make.graphics().fillStyle(0xffffff).fillRect(8, this.panelTop, w - 16, this.panelBottom - this.panelTop);
    this.content = this.add.container(0, 0);
    this.maskRect = this.add.graphics();
    this.maskRect.fillStyle(0xffffff);
    this.maskRect.fillRect(8, this.panelTop, w - 16, this.panelBottom - this.panelTop);
    this.content.setMask(this.maskRect.createGeometryMask());

    // Scrolling
    this.scrollY = 0;
    this.input.on("wheel", (pointer, gameObjects, deltaX, deltaY) => {
      this._scroll(deltaY > 0 ? 1 : -1);
    });
    this.input.keyboard.on("keydown-UP", () => this._scroll(1));
    this.input.keyboard.on("keydown-DOWN", () => this._scroll(-1));
    this.input.keyboard.on("keydown", this._onKeyDown, this);

    this._renderContent();
  }

  /** Type-to-search for the encyclopedia tab. */
  _onKeyDown(event) {
    if (this.mode !== "library" || this.subMode !== "encyclopedia") return;
    const k = event.key;
    if (k === "Escape") {
      if (this.encSearch) {
        this.encSearch = "";
        this._renderContent();
      }
      return;
    }
    if (k === "Backspace") {
      this.encSearch = this.encSearch.slice(0, -1);
      this._renderContent();
      return;
    }
    if (k === "Enter" || k.length !== 1) return;
    this.encSearch = (this.encSearch + k).slice(0, 30);
    this._renderContent();
  }

  /** Category bucket for an encyclopedia entry id. */
  _encCat(id) {
    if (["forest", "ocean", "grassland", "wetland", "mountain"].includes(id)) return "Ecosystems";
    if (["coralreefs", "watersheds", "erosion", "waterfiltration", "cleanwater"].includes(id)) return "Water & Soil";
    if (["grasslandtracks", "nativespecies", "grasslandwildflowers", "grasslandhealth"].includes(id)) return "Grasslands";
    if (["wetlandplants", "migratorybirds", "wetlandwildlife"].includes(id)) return "Wetlands";
    return "Concepts";
  }

  _scroll(dir) {
    const step = 60;
    this.scrollY = Phaser.Math.Clamp(this.scrollY + dir * step, -this.maxScroll, 0);
    this.content.y = this.scrollY;
  }

  // ==================================================================
  // Content builders
  // ==================================================================
  _renderContent() {
    this.content.removeAll(true);
    let y = this.panelTop + 20;
    const w = this.scale.width;

    const addText = (str, { x = 40, size = 15, color = "#ffffff", width = w - 80, align = "left", bold = false } = {}) => {
      const t = this.add.text(x, y, str, {
        fontFamily: FONT,
        fontSize: size,
        color,
        wordWrap: { width },
        align,
      });
      if (bold) t.setStyle({ stroke: "#000000", strokeThickness: 2 });
      this.content.add(t);
      y += t.height + 10;
      return t;
    };

    const addDivider = () => {
      const g = this.add.graphics();
      g.lineStyle(1, 0xffffff, 0.4);
      g.lineBetween(40, y, w - 40, y);
      this.content.add(g);
      y += 16;
    };

    const renderStats = () => {
      const s = GameState.stats;
      const row = (label, value, color = "#ffffff") => {
        const t1 = this.add.text(40, y, label, { fontFamily: FONT, fontSize: 15, color: "#d9e6e2" });
        this.content.add(t1);
        const t2 = this.add.text(w - 40, y, value, { fontFamily: FONT, fontSize: 15, color });
        t2.setOrigin(1, 0);
        this.content.add(t2);
        y += 28;
      };
      const fmtDur = (sec) => {
        sec = Math.round(sec || 0);
        const h = Math.floor(sec / 3600);
        const m = Math.floor((sec % 3600) / 60);
        const s2 = sec % 60;
        if (h > 0) return `${h}h ${m}m`;
        if (m > 0) return `${m}m ${String(s2).padStart(2, "0")}s`;
        return `${s2}s`;
      };
      const fmtTime = (sec) => {
        sec = Math.round(sec || 0);
        return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
      };
      addText("LIFETIME PROGRESS", { size: 18, color: "#f2d53f" });

      // Stat cards
      const cards = [
        ["Eco Points", formatNumber(GameState.totalEcoPoints), "#f2d53f"],
        ["Levels Done", `${GameState.completedLevels.length}/${LEVELS.length}`, "#7cc98a"],
        ["Trees Planted", formatNumber(s.treesPlanted || 0), "#7cc98a"],
        ["Items Recycled", formatNumber(s.itemsRecycled || 0), "#7cc98a"],
        ["Animals Rescued", formatNumber(s.animalsRescued || 0), "#ffd2f0"],
        ["Time Played", fmtDur(s.playTime || 0), "#9fd4f0"],
      ];
      const cardW = (w - 80 - 24) / 3;
      const cardH = 64;
      const gap = 12;
      cards.forEach(([label, value, color], i) => {
        const col = i % 3;
        const rowi = Math.floor(i / 3);
        const x = 40 + col * (cardW + gap) + cardW / 2;
        const yy = y + rowi * (cardH + gap) + cardH / 2;
        this.content.add(makePanel(this, x, yy, cardW, cardH, { fill: 0x15302a, alpha: 0.85, stroke: 0x7cc98a }));
        this.content.add(
          this.add.text(x, yy - 11, value, { fontFamily: FONT, fontSize: 22, color }).setOrigin(0.5)
        );
        this.content.add(
          this.add.text(x, yy + 15, label.toUpperCase(), { fontFamily: FONT, fontSize: 10, color: "#d9e6e2" }).setOrigin(0.5)
        );
      });
      y += 2 * (cardH + gap) + 24;
      addDivider();

      addText("BEST SCORES BY LEVEL", { size: 18, color: "#f2d53f" });
      LEVELS.forEach((lvl) => {
        const pts = GameState.bestScores[lvl.key];
        const time = GameState.bestLevelTime[lvl.key] !== undefined ? `  (${fmtTime(GameState.bestLevelTime[lvl.key])})` : "";
        row(`${lvl.order}. ${lvl.title}`, pts !== undefined ? `${formatNumber(pts)} pts${time}` : "—", pts !== undefined ? "#f2d53f" : "#777777");
      });
      addText("Tip: keep Eco Health above 80% and read every sign for bonus points!", { size: 13, color: "#7cc98a" });
    };

    // Shared completion progress bar (mutates y)
    const addProgress = (cur, total) => {
      const pct = total ? Math.min(1, cur / total) : 0;
      const barW = w - 80;
      const bh = 14;
      const by = y + 6;
      const bg = this.add.graphics();
      bg.fillStyle(0x15302a, 0.9);
      bg.fillRoundedRect(40, by, barW, bh, 7);
      const fill = this.add.graphics();
      fill.fillStyle(pct >= 1 ? 0xf2d53f : 0x7cc98a, 1);
      fill.fillRoundedRect(40, by, Math.max(bh, barW * pct), bh, 7);
      this.content.add([bg, fill]);
      y = by + bh + 16;
    };

    const renderEncyclopedia = () => {
      const all = ENCYCLOPEDIA;
      const unlockedCount = all.filter((e) => e.unlock(GameState) || GameState.encyclopedia.includes(e.id)).length;
      addText(`ENCYCLOPEDIA  (${unlockedCount}/${all.length} unlocked)`, { size: 18, color: "#f2d53f" });
      addProgress(unlockedCount, all.length);
      addText("Tip: just type to search — press Escape to clear.", { size: 12, color: "#9fd4f0" });

      // Search box
      const boxY = y;
      const box = this.add.graphics();
      box.fillStyle(0x15302a, 0.9);
      box.fillRoundedRect(40, boxY, 240, 30, 8);
      box.lineStyle(1, 0x7cc98a, 0.8);
      box.strokeRoundedRect(40, boxY, 240, 30, 8);
      this.content.add(box);
      const boxText = this.add
        .text(52, boxY + 15, `🔍 ${this.encSearch || "Search..."}${this.encSearch ? "▌" : ""}`, {
          fontFamily: FONT,
          fontSize: 14,
          color: this.encSearch ? "#ffffff" : "#8fa3a0",
        })
        .setOrigin(0, 0.5);
      this.content.add(boxText);
      y = boxY + 34;

      // Category chips
      const cats = ["All", "Ecosystems", "Water & Soil", "Concepts", "Grasslands", "Wetlands"];
      let cx = 40;
      const chipY = y + 12;
      cats.forEach((cat) => {
        const active = this.encCat === cat;
        const chip = makeButton(this, cx + 70, chipY, cat, () => {
          this.encCat = cat;
          this._renderContent();
        }, { w: 140, h: 24, large: 1, fontSize: 12, color: active ? C.green : C.greenDark, stroke: active ? C.yellow : 0x555555 });
        this.content.add(chip);
        cx += 148;
      });
      y = chipY + 20;

      const query = this.encSearch.trim().toLowerCase();
      const filtered = all.filter((e) => {
        if (this.encCat !== "All" && this._encCat(e.id) !== this.encCat) return false;
        if (query && !(e.topic + " " + e.text).toLowerCase().includes(query)) return false;
        return true;
      });

      if (filtered.length === 0) {
        addText("No matching entries.", { size: 15, color: "#ffd2d2" });
      }

      filtered.forEach((e) => {
        const unlocked = e.unlock(GameState) || GameState.encyclopedia.includes(e.id);
        if (!unlocked) {
          addText(`🔒 ${e.topic}`, { size: 15, color: "#999999" });
          addText("Complete the related level to unlock this entry.", { x: 56, size: 12, color: "#777777" });
          addDivider();
          return;
        }
        this.content.add(this.add.image(44, y + 12, e.img).setScale(0.8));
        addText(`${e.topic}`, { x: 72, size: 16, color: "#f2d53f" });
        addText(e.text, { x: 72, width: w - 120 });
        addDivider();
      });
    };

    const renderAchievements = () => {
      const got = GameState.achievements.length;
      addText(`ACHIEVEMENTS  (${got}/${ACHIEVEMENTS.length} earned)`, { size: 18, color: "#f2d53f" });
      addProgress(got, ACHIEVEMENTS.length);
      const groups = [
        ["Levels", ["first_forest", "blue_ocean", "golden_grass", "marsh_guardian", "peak_protector", "ecoranger"]],
        ["Eco Actions", ["plant_50", "rescue_10", "recycle_100"]],
        ["Skills & Mastery", ["perfect_quiz", "speedster", "mine_stopper", "slope_guardian"]],
      ];
      groups.forEach(([gname, ids]) => {
        addText(gname.toUpperCase(), { size: 15, color: "#f2d53f" });
        ids.forEach((id) => {
          const a = ACHIEVEMENTS.find((x) => x.id === id);
          if (!a) return;
          const unlocked = GameState.achievements.includes(id);
          const rowY = y;
          this.content.add(this.add.image(44, rowY + 10, a.icon).setScale(0.75).setTint(unlocked ? 0xffffff : 0x555555));
          this.content.add(
            this.add.text(72, rowY, `${unlocked ? "✓" : "○"} ${a.name}`, {
              fontFamily: FONT,
              fontSize: 15,
              color: unlocked ? "#7cc98a" : "#999999",
            }).setOrigin(0, 0)
          );
          if (unlocked && GameState.achievementDates[id]) {
            this.content.add(
              this.add.text(w - 40, rowY, `Earned ${GameState.achievementDates[id]}`, {
                fontFamily: FONT,
                fontSize: 12,
                color: "#9fd4f0",
              }).setOrigin(1, 0)
            );
          }
          y = rowY + 26;
          addText(a.desc, { x: 72, size: 12, color: unlocked ? "#d9f0e2" : "#777777" });
          addDivider();
        });
      });
    };

    const addPhoto = (entry) => {
      const cardW = w - 80;
      const unlocked = GameState.gallery.includes(entry.id);
      const g = this.add.graphics();
      if (unlocked) this._drawSceneArt(g, entry.hue, cardW, 100);
      else {
        g.fillStyle(0x222222, 0.9);
        g.fillRoundedRect(0, 0, cardW, 100, 10);
        const lock = this.add.text(cardW / 2, 38, "🔒", { fontFamily: FONT, fontSize: 30 }).setOrigin(0.5);
        this.content.add(lock);
      }
      g.lineStyle(2, 0xffffff, 0.6);
      g.strokeRoundedRect(0, 0, cardW, 100, 10);
      this.content.add(g);
      y += 108;
      if (unlocked) {
        addText(entry.title, { x: 40, size: 16, color: "#f2d53f" });
        addText(entry.caption, { x: 40, size: 14, color: "#d9e6e2" });
        addDivider();
      } else {
        addText("Locked - complete a level to unlock this photo!", { x: 40, size: 13, color: "#ffd2d2" });
        addDivider();
      }
    };

    switch (this.mode) {
      case "howtoplay":
        addText("YOUR GOAL", { size: 18, color: "#f2d53f" });
        addText(
          "Travel through five endangered ecosystems — Forest, Ocean, Grassland, Wetland and Mountain. " +
          "In each one, complete every mission before the timer runs out: collect litter, plant trees, " +
          "clean polluted pools, rescue trapped animals, stop illegal mining, repair habitats and report " +
          "oil spills. Restore the ecosystem, pass the quiz, and earn your Eco Ranger certificate!"
        );
        addDivider();
        addText("CONTROLS", { size: 18, color: "#f2d53f" });
        [
          ["W A S D / Arrow Keys", "Move your Eco Ranger"],
          ["SHIFT", "Run (uses Energy)"],
          ["SPACE", "Interact with a glowing spot (plant / rescue / clean / repair)"],
          ["1 2 3 4", "Select tools from your kit instantly"],
          ["I", "Open your inventory"],
          ["ESC", "Pause the game"],
          ["ENTER", "Confirm / advance"],
          ["F", "Toggle fullscreen"],
        ].forEach(([k, v]) => {
          addText(`${k}   —   ${v}`, { x: 56, size: 15 });
        });
        addText("On touch devices, an on-screen joystick and buttons appear automatically.", { x: 56, size: 13, color: "#9fd4f0" });
        addDivider();
        addText("TOOLS & INTERACTIONS", { size: 18, color: "#f2d53f" });
        addText(
          "Every action needs the right tool — you start each level with the full kit (trash bag, seeds, " +
          "rescue kit, purification kit and more). Walk to a glowing spot and press SPACE to act. If you " +
          "lack the needed tool you'll see a hint and lose a few points, so check your inventory (I) first."
        );
        addText(
          "Collectible books add entries to your Eco Library, and the hidden chest holds a bonus. " +
          "Press SPACE on the same spot again to confirm multi-step actions."
        );
        addDivider();
        addText("ECO HEALTH & ENERGY", { size: 18, color: "#f2d53f" });
        addText(
          "You start each level at 50% Eco Health with full Energy. Restoring the ecosystem is how you " +
          "heal: planting, cleaning and rescuing push Eco Health back toward 100%. First-aid kits restore " +
          "25 health and water droplets restore 25 energy. Running and moving through deep water drain energy."
        );
        addText(
          "Health milestones at 25 / 50 / 75 / 100% reward your progress, and a big celebration waits at " +
          "100% — keep your ecosystem thriving!"
        );
        addDivider();
        addText("HAZARDS & DANGER", { size: 18, color: "#f2d53f" });
        addText(
          "Pollution clouds, illegal loggers, oil spills and mining drills reduce your Eco Health on " +
          "contact. After a hit you get a short protection window — use it to escape. If Eco Health reaches " +
          "zero, it's Game Over (you can restart the level)."
        );
        addDivider();
        addText("POINTS, COMBOS & REWARDS", { size: 18, color: "#f2d53f" });
        addText(
          "Chain good actions quickly to build a combo and multiply your points. Wrong actions reset the " +
          "combo and cost points. Read signboards for +5 points and bonus eco facts, recycle litter at a " +
          "bin for a small reward, and open the hidden chest for +50."
        );
        addDivider();
        addText("CHECKPOINTS & SAVING", { size: 18, color: "#f2d53f" });
        addText(
          "Your progress is saved automatically. If you leave a level, you can resume from your last " +
          "checkpoint — the game remembers your health, energy, points, inventory and mission progress."
        );
        addDivider();
        addText("QUIZ & VICTORY", { size: 18, color: "#f2d53f" });
        addText(
          "Complete all missions to unlock a 5-question quiz that tests what you learned. Each correct " +
          "answer earns bonus points. Finish all five levels, score 80% or higher on every quiz and keep " +
          "your overall health above 80% to earn your Eco Ranger certificate and win the game!"
        );
        addDivider();
        addText("DIFFICULTY", { size: 18, color: "#f2d53f" });
        addText(
          "Easy: gentle targets and a long timer. Medium: more objectives, less time. " +
          "Hard: lots more pollution, a short timer and even more objectives."
        );
        addDivider();
        addText("TIPS", { size: 18, color: "#f2d53f" });
        [
          "Keep an eye on the timer — the mission list shows what is still left to do.",
          "Grab trash bags and seeds early; trash and plant targets are always the biggest missions.",
          "Run on clear paths, not through water, to conserve energy.",
          "Read every sign — each one teaches a fact and gives bonus points.",
          "A full Eco Health bar makes the level-complete screen much more rewarding.",
        ].forEach((t) => addText(`• ${t}`, { x: 56, size: 14, color: "#d9f0e2" }));
        break;

      case "objectives":
        addText("LEARNING OBJECTIVES", { size: 18, color: "#f2d53f" });
        addText(
          "After playing this game, students should be able to:"
        );
        addText("• Explain what biodiversity is and why it matters.", { x: 56 });
        addText("• Describe food chains and what happens when a link breaks.", { x: 56 });
        addText("• Identify sources of pollution and how to reduce them.", { x: 56 });
        addText("• Connect deforestation and mining to soil erosion and climate change.", { x: 56 });
        addText("• Explain how wetlands, reefs and watersheds protect both nature and people.", { x: 56 });
        addText("• Recognise that every human action has an environmental consequence.", { x: 56 });
        addDivider();
        addText("ECOSYSTEM OBJECTIVES BY LEVEL", { size: 18, color: "#f2d53f" });
        [
          [
            "1. The Whispering Forest",
            [
              "Describe the causes and effects of deforestation.",
              "Explain why forests are biodiversity hotspots.",
              "Demonstrate how reforestation restores a habitat.",
            ],
          ],
          [
            "2. The Crystal Ocean",
            [
              "Describe ocean biodiversity and coral reef ecosystems.",
              "Identify sources of plastic and oil pollution in the sea.",
              "Explain how recycling and reporting spills help marine life.",
              "Understand why sustainable fishing matters.",
            ],
          ],
          [
            "3. The Golden Grassland",
            [
              "Trace energy flow through a grassland food chain.",
              "Distinguish native species from invasive species.",
              "Explain how land management keeps grassland healthy.",
            ],
          ],
          [
            "4. The Emerald Wetland",
            [
              "Explain how wetlands filter water — nature's kidneys.",
              "Describe how wetlands prevent floods.",
              "Identify migratory birds that depend on wetlands.",
              "Recognise the role of aquatic plants in a marsh.",
            ],
          ],
          [
            "5. The Stone Mountain",
            [
              "Explain what a watershed is and why it matters.",
              "Connect deforestation and mining to soil erosion.",
              "Describe how slope stabilization protects water sources.",
              "Understand high-altitude wildlife conservation.",
            ],
          ],
        ].forEach(([title, items]) => {
          addText(title, { size: 16, color: "#f2d53f" });
          items.forEach((it) => addText(`• ${it}`, { x: 56, size: 14, color: "#d9f0e2" }));
          y += 6;
        });
        addDivider();
        addText("ATTITUDES & VALUES", { size: 18, color: "#f2d53f" });
        addText(
          "Beyond facts, the game builds environmental stewardship. After playing, students should:"
        );
        addText("• Feel responsibility for the health of their local environment.", { x: 56 });
        addText("• Value small daily actions: recycling, saving water and energy.", { x: 56 });
        addText("• Be willing to share what they learned with family and friends.", { x: 56 });
        addText("• Understand that real-world change begins with individuals.", { x: 56 });
        break;

      case "credits":
        addText("CREDITS", { size: 18, color: "#f2d53f" });
        addText("Ecosystem Adventure: Save Our Planet");
        addText("An educational game for the course", { x: 40 });
        addText("People and the Earth's Ecosystem", { x: 40, size: 16, color: "#f2d53f" });
        addDivider();
        addText("Game Design, Programming & Art", { size: 16, color: "#f2d53f" });
        addText("Jay Mark Bernal & the Ecosystem Adventure Team");
        addDivider();
        addText("Built with Phaser 3, HTML5, CSS3 and JavaScript (ES6).", { size: 14 });
        addText("All graphics, sounds and music are generated procedurally.", { size: 14 });
        addText("No external assets were harmed in the making of this game. 🌱", { size: 14 });
        addDivider();
        addText("Special thanks to everyone who keeps our planet green. 💚", { size: 14, color: "#7cc98a" });
        break;

      case "library":
        if (this.subMode === "encyclopedia") renderEncyclopedia();
        else if (this.subMode === "achievements") renderAchievements();
        else if (this.subMode === "gallery") {
          const got = GameState.gallery.length;
          addText(`PHOTO GALLERY  (${got}/${GALLERY.length} photos)`, { size: 18, color: "#f2d53f" });
          GALLERY.forEach((g) => addPhoto(g));
        } else if (this.subMode === "leaderboard") {
          // Leaderboard
          const scores = SaveManager.getLeaderboard();
          addText("LOCAL LEADERBOARD  (Top 10)", { size: 18, color: "#f2d53f" });
          if (scores.length === 0) {
            addText("No scores yet. Complete a level to set a high score!", { size: 15 });
          } else {
            scores.forEach((e, i) => {
              addText(
                `${i + 1}.  ${e.name}  —  ${e.points.toLocaleString()} pts  (${e.level})  ${e.date}`,
                { x: 56, size: 14, color: i === 0 ? "#f2d53f" : "#ffffff" }
              );
            });
          }
          addDivider();
          addText("Your lifetime total: " + GameState.totalEcoPoints.toLocaleString() + " Eco Points", { size: 15, color: "#7cc98a" });
        } else if (this.subMode === "statistics") {
          renderStats();
        }
        break;

      case "statistics":
        renderStats();
        break;

      default:
        addText("Nothing to see here!");
    }

    this.maxScroll = Math.max(0, y - (this.panelBottom - this.panelTop) - 20);
  }

  _drawSceneArt(g, hue, w, h) {
    const palettes = {
      forest: ["#7cc98a", "#4f9e5c", "#2e8b57", "#8fd3e8"],
      ocean: ["#5cc2e8", "#2f9ed6", "#1e6f9f", "#e7d7a1"],
      grassland: ["#b2d16c", "#8cab48", "#f2d53f", "#8fd3e8"],
      wetland: ["#96a85e", "#4a8f9c", "#8cc9d4", "#8fd3e8"],
      mountain: ["#a6b1ac", "#70747a", "#ffffff", "#aebfd8"],
    };
    const [light, mid, dark, sky] = palettes[hue] || palettes.forest;
    g.fillStyle(Phaser.Display.Color.HexStringToColor(sky).color, 1);
    g.fillRect(0, 0, w, h);
    g.fillStyle(Phaser.Display.Color.HexStringToColor(light).color, 1);
    g.fillEllipse(w * 0.5, h * 0.55, w * 0.7, h * 0.5);
    g.fillStyle(Phaser.Display.Color.HexStringToColor(mid).color, 1);
    g.fillEllipse(w * 0.2, h * 0.7, w * 0.6, h * 0.5);
    g.fillStyle(Phaser.Display.Color.HexStringToColor(dark).color, 1);
    g.fillEllipse(w * 0.8, h * 0.85, w * 0.6, h * 0.5);
    // sun
    g.fillStyle(0xf2d53f, 0.9);
    g.fillCircle(w * 0.85, 24, 12);
  }
}
