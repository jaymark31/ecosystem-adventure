/* =====================================================================
   QuizScene
   A 5-question multiple choice quiz at the end of every level. Correct
   answers earn bonus Eco Points; wrong answers reveal the correct answer
   with a short explanation so players learn from mistakes.

   The quiz renders as a DOM overlay (CSS Grid + fluid units) instead of
   in-canvas text, so the four answer choices stay fully visible and
   reflow automatically across every device size and orientation.
   ===================================================================== */

import GameState from "../scripts/GameState.js";
import SaveManager from "../scripts/SaveManager.js";
import ScoreManager from "../scripts/ScoreManager.js";
import AudioManager from "../scripts/AudioManager.js";
import { QUIZ_BANK, LEVEL_BY_KEY, shuffle } from "../scripts/Utilities.js";

const LETTERS = ["A", "B", "C", "D"];
const ANSWER_COUNT = 4;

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

    this.questions = shuffle(QUIZ_BANK[this.levelKey] || []).slice(0, 5);
    this.index = 0;
    this.correctCount = 0;
    this.answered = false;
    this.score = new ScoreManager();

    this._buildDom(lvl.title);
    this._showQuestion();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this._destroyDom());
  }

  // ------------------------------------------------------------------
  // DOM construction
  // ------------------------------------------------------------------

  _destroyDom() {
    const el = document.getElementById("ec-quiz");
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }

  _buildDom(title) {
    this._destroyDom();

    const root = document.createElement("div");
    root.className = "ec-quiz";
    root.id = "ec-quiz";
    document.body.appendChild(root);

    const inner = document.createElement("div");
    inner.className = "ec-quiz-inner";
    root.appendChild(inner);

    const head = document.createElement("h1");
    head.className = "ec-quiz-title";
    head.textContent = `ECO QUIZ — ${title.toUpperCase()}`;
    inner.appendChild(head);

    this._progress = document.createElement("div");
    this._progress.className = "ec-quiz-progress";
    inner.appendChild(this._progress);

    this._question = document.createElement("div");
    this._question.className = "ec-quiz-question";
    inner.appendChild(this._question);

    this._answers = document.createElement("div");
    this._answers.className = "ec-quiz-answers";
    this._answers.setAttribute("role", "group");
    this._answers.setAttribute("aria-label", "Answer choices");
    inner.appendChild(this._answers);

    this._answerEls = [];
    for (let i = 0; i < ANSWER_COUNT; i++) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ec-answer";
      b.dataset.idx = String(i);

      const letter = document.createElement("span");
      letter.className = "ec-answer-letter";
      letter.textContent = LETTERS[i];

      const text = document.createElement("span");
      text.className = "ec-answer-text";

      b.appendChild(letter);
      b.appendChild(text);
      b.addEventListener("pointerenter", () => {
        if (!this.answered) AudioManager.sfx("hover");
      });
      b.addEventListener("click", () => this._answer(i));
      this._answers.appendChild(b);
      this._answerEls.push(b);
    }

    const foot = document.createElement("div");
    foot.className = "ec-quiz-foot";
    inner.appendChild(foot);

    this._explanation = document.createElement("p");
    this._explanation.className = "ec-quiz-explanation";
    foot.appendChild(this._explanation);

    this._nextBtn = document.createElement("button");
    this._nextBtn.type = "button";
    this._nextBtn.className = "ec-quiz-next";
    this._nextBtn.hidden = true;
    this._nextBtn.addEventListener("click", () => this._next());
    foot.appendChild(this._nextBtn);
  }

  // ------------------------------------------------------------------
  // Question flow
  // ------------------------------------------------------------------

  _showQuestion() {
    this.answered = false;
    this._progress.textContent = `Question ${this.index + 1} of ${this.questions.length}`;
    const q = this.questions[this.index];
    this._question.textContent = q.q;
    this._explanation.textContent = "";
    this._explanation.className = "ec-quiz-explanation";
    this._nextBtn.hidden = true;

    this._answerEls.forEach((el, i) => {
      el.querySelector(".ec-answer-text").textContent = q.options[i];
      el.disabled = false;
      el.classList.remove("correct", "wrong", "dim");
    });
  }

  _answer(idx) {
    if (this.answered) return;
    this.answered = true;
    const q = this.questions[this.index];
    const correct = idx === q.answer;

    this._answerEls.forEach((el, i) => {
      el.disabled = true;
      if (i === q.answer) el.classList.add("correct"); // correct = green
      else if (i === idx) el.classList.add("wrong"); // wrong pick = red
      else el.classList.add("dim");
    });

    if (correct) {
      this.correctCount++;
      this.score.addPoints(20, "quiz");
      AudioManager.sfx("quiz_ok");
      this._explanation.classList.add("correct");
      this._explanation.textContent = `✓ Correct! +20 points.\n${q.explain}`;
    } else {
      AudioManager.sfx("quiz_bad");
      this._explanation.classList.add("wrong");
      this._explanation.textContent = `✗ The correct answer is ${LETTERS[q.answer]}.\n${q.explain}`;
    }

    const last = this.index === this.questions.length - 1;
    this._nextBtn.textContent = last ? "See Results" : "Next Question";
    this._nextBtn.hidden = false;
    this._nextBtn.focus();
  }

  _next() {
    this.index++;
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

    const passed = percent >= this.pass;
    const allDone = GameState.completedLevels.length >= 5;

    const inner = document.querySelector("#ec-quiz .ec-quiz-inner");
    if (!inner) return;
    inner.classList.add("ec-quiz-results");
    inner.textContent = "";

    const pct = document.createElement("div");
    pct.className = "ec-quiz-result-percent";
    pct.style.color = passed ? "#7cc98a" : "#ff9a9a";
    pct.textContent = `${percent}%  (${this.correctCount}/${this.questions.length})`;

    const msg = document.createElement("div");
    msg.className = "ec-quiz-result-msg";
    msg.textContent = passed
      ? "Quiz passed! Great work, Eco Ranger!"
      : "Keep learning — try the quiz again!";

    const note = document.createElement("div");
    note.className = "ec-quiz-result-note";
    note.textContent = passed
      ? `Bonus +${Math.round(20 * this.correctCount)} points awarded.`
      : `You need ${this.pass}% to pass this quiz. Read the explanations and you'll get it next time.`;

    const cont = document.createElement("button");
    cont.type = "button";
    cont.className = "ec-quiz-next";
    cont.textContent = allDone ? "See Final Results" : "Continue";
    cont.addEventListener("click", () => {
      if (allDone) this.scene.start("Victory");
      else this.scene.start("LevelSelect");
    });

    inner.append(pct, msg, note, cont);
  }
}
