/* =====================================================================
   QuizScene
   A 5-question multiple choice quiz at the end of every level. Correct
   answers earn bonus Eco Points; wrong answers reveal the correct answer
   with a short explanation so players learn from mistakes.
   ===================================================================== */

import GameState from "../scripts/GameState.js";
import SaveManager from "../scripts/SaveManager.js";
import ScoreManager from "../scripts/ScoreManager.js";
import AudioManager from "../scripts/AudioManager.js";
import { QUIZ_BANK, LEVEL_BY_KEY, shuffle, clamp } from "../scripts/Utilities.js";
import { FONT, makeButton, makePanel } from "../scripts/Widgets.js";

const LETTERS = ["A", "B", "C", "D"];

export default class QuizScene extends Phaser.Scene {
  constructor() {
    super({ key: "Quiz" });
  }

  create(data) {
    this.levelKey = (data && data.levelKey) || "forest";
    const lvl = LEVEL_BY_KEY[this.levelKey];
    this.pass = lvl.quizPass || 80; // Mountain Quiz needs 60%; the rest need 80%.
    this.cameras.main.fadeIn(400);
    AudioManager.music("menu");

    const w = this.scale.width;
    const h = this.scale.height;

    // Background
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x1d5c43, 0x1d5c43, 0x2f7fb5, 0x2f7fb5, 1);
    bg.fillRect(0, 0, w, h);

    this.add
      .text(w / 2, 40, `ECO QUIZ  —  ${lvl.title.toUpperCase()}`, {
        fontFamily: FONT,
        fontSize: 26,
        color: "#ffffff",
        stroke: "#15302a",
        strokeThickness: 5,
      })
      .setOrigin(0.5);

    this.questions = shuffle(QUIZ_BANK[this.levelKey] || []).slice(0, 5);
    this.index = 0;
    this.correctCount = 0;
    this.answered = false;
    this.score = new ScoreManager();

    this.progressText = this.add
      .text(w / 2, 76, "Question 1 of 5", { fontFamily: FONT, fontSize: 16, color: "#f2d53f" })
      .setOrigin(0.5);

    // Question panel
    this.questionText = this.add
      .text(w / 2, 160, "", {
        fontFamily: FONT,
        fontSize: 22,
        color: "#ffffff",
        wordWrap: { width: 760 },
        align: "center",
        stroke: "#15302a",
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0);

    this.optionLayer = this.add.container(0, 0);
    this.explanationText = this.add
      .text(w / 2, h - 96, "", {
        fontFamily: FONT,
        fontSize: 15,
        color: "#d9e6e2",
        wordWrap: { width: 760 },
        align: "center",
      })
      .setOrigin(0.5, 0)
      .setAlpha(0);

    this._showQuestion();
  }

  _showQuestion() {
    this.answered = false;
    this.optionLayer.removeAll(true);
    this.explanationText.setAlpha(0);
    this.progressText.setText(`Question ${this.index + 1} of ${this.questions.length}`);

    const q = this.questions[this.index];
    this.questionText.setText(q.q);

    const w = this.scale.width;
    const optW = 380;
    const optH = 54;
    const x0 = w / 2 - optW - 14;
    const y0 = 230;

    q.options.forEach((opt, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = x0 + col * (optW + 28);
      const y = y0 + row * (optH + 18);
      this._makeOption(x, y, optW, optH, LETTERS[i], opt, i);
    });
  }

  _makeOption(x, y, w, h, letter, text, idx) {
    const c = this.add.container(x, y);
    const g = this.add.graphics();
    const draw = (fill, stroke, strokeColor) => {
      g.clear();
      g.fillStyle(fill, 1);
      g.fillRoundedRect(-w / 2, -h / 2, w, h, 10);
      g.lineStyle(2, strokeColor, 1);
      g.strokeRoundedRect(-w / 2, -h / 2, w, h, 10);
    };
    draw(0x15302a, 1, 0x7cc98a);

    c.add(g);
    c.add(
      this.add
        .text(-w / 2 + 26, 0, letter, { fontFamily: FONT, fontSize: 18, color: "#f2d53f" })
        .setOrigin(0.5)
    );
    c.add(
      this.add
        .text(-w / 2 + 46, 0, text, {
          fontFamily: FONT,
          fontSize: 15,
          color: "#ffffff",
          wordWrap: { width: w - 64 },
          align: "left",
        })
        .setOrigin(0, 0.5)
    );

    c.setSize(w, h);
    c.setInteractive(new Phaser.Geom.Rectangle(0, 0, w, h), Phaser.Geom.Rectangle.Contains);
    c.on("pointerover", () => {
      if (!this.answered) {
        draw(0x2e8b57, 1, 0xf2d53f);
        AudioManager.sfx("hover");
      }
    });
    c.on("pointerout", () => {
      if (!this.answered) draw(0x15302a, 1, 0x7cc98a);
    });
    c.on("pointerdown", () => {
      if (!this.answered) this._answer(idx);
    });
    this.optionLayer.add(c);
    this._optionBoxes = this._optionBoxes || [];
    this._optionBoxes.push({ c, draw, idx });
  }

  _answer(idx) {
    this.answered = true;
    const q = this.questions[this.index];
    const correct = idx === q.answer;
    const h = this.scale.height;

    this._optionBoxes.forEach((ob) => {
      ob.c.disableInteractive();
      if (ob.idx === q.answer) ob.draw(0x2e8b57, 2, 0x7cc98a); // correct = green
      else if (ob.idx === idx) ob.draw(0x8a3a3a, 2, 0xd94f4f); // wrong pick = red
      else ob.draw(0x15302a, 1, 0x555555);
    });

    if (correct) {
      this.correctCount++;
      this.score.addPoints(20, "quiz");
      AudioManager.sfx("quiz_ok");
      this.explanationText.setColor("#7cc98a");
      this.explanationText.setText(`✓ Correct! +20 points.\n${q.explain}`);
    } else {
      AudioManager.sfx("quiz_bad");
      this.explanationText.setColor("#ffb3b3");
      this.explanationText.setText(`✗ The correct answer is ${LETTERS[q.answer]}.\n${q.explain}`);
    }
    this.explanationText.setAlpha(1);

    const last = this.index === this.questions.length - 1;
    const btn = makeButton(this, this.scale.width / 2, h - 26, last ? "See Results" : "Next Question", () => this._next(), {
      w: 220,
      h: 40,
      large: GameState.settings.largeText ? 1.25 : 1,
    });
    this._nextButton = btn;
  }

  _next() {
    this._optionBoxes = [];
    this.index++;
    if (this._nextButton) {
      this._nextButton.destroy(true);
      this._nextButton = null;
    }
    if (this.index >= this.questions.length) {
      this._finish();
      return;
    }
    this._showQuestion();
  }

  _finish() {
    const percent = Math.round((this.correctCount / this.questions.length) * 100);
    const prev = GameState.quizScores[this.levelKey] || 0;
    GameState.quizScores[this.levelKey] = Math.max(prev, percent);
    if (percent >= this.pass) GameState.stats.quizzesPassed++;
    if (percent === 100) GameState.stats.perfectQuizzes++;

    // Unlock encyclopedia entry + gallery photo for this level
    const lvl = LEVEL_BY_KEY[this.levelKey];
    const sm = this.score;
    sm.unlockEncyclopedia(lvl.key);
    sm.unlockGallery(`g_${lvl.key}`);
    sm.checkAchievements({ quizPercent: percent });
    sm.earnBadge(`badge_${lvl.key}`);

    SaveManager.save();

    AudioManager.sfx("fanfare");
    const w = this.scale.width;
    this.optionLayer.removeAll(true);
    this.questionText.setText("");
    this.progressText.setText("");
    this.explanationText.setAlpha(0);

    const result = this.add.graphics();
    result.fillStyle(0x15302a, 0.95);
    result.fillRoundedRect(w / 2 - 240, 150, 480, 240, 16);
    result.lineStyle(2, percent >= 60 ? 0x7cc98a : 0xd94f4f, 1);
    result.strokeRoundedRect(w / 2 - 240, 150, 480, 240, 16);
    const passed = percent >= this.pass;

    this.add
      .text(w / 2, 200, `${percent}%  (${this.correctCount}/${this.questions.length})`, {
        fontFamily: FONT,
        fontSize: 44,
        color: passed ? "#7cc98a" : "#ff9a9a",
      })
      .setOrigin(0.5);
    this.add
      .text(w / 2, 260,       passed ? "Quiz passed! Great work, Eco Ranger!" : "Keep learning — try the quiz again!", {
        fontFamily: FONT,
        fontSize: 18,
        color: "#ffffff",
        align: "center",
        wordWrap: { width: 420 },
      })
      .setOrigin(0.5);
    this.add
      .text(w / 2, 320,       passed ? `Bonus +${Math.round(20 * this.correctCount)} points awarded.` : `You need ${this.pass}% to pass this quiz. Read the explanations and you'll get it next time.`, {
        fontFamily: FONT,
        fontSize: 14,
        color: "#f2d53f",
        align: "center",
        wordWrap: { width: 420 },
      })
      .setOrigin(0.5);

    const allDone = GameState.completedLevels.length >= 5;
    makeButton(this, w / 2, 366, allDone ? "See Final Results" : "Continue", () => {
      if (allDone) this.scene.start("Victory");
      else this.scene.start("LevelSelect");
    }, { w: 220, h: 44, large: GameState.settings.largeText ? 1.25 : 1 });
  }
}
