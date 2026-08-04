/* =====================================================================
   TouchControls
   Mobile-friendly virtual controls for gameplay. Detects coarse-pointer /
   touch devices and, when active, overlays a DOM joystick plus Action,
   Run, Inventory and Pause buttons on top of the Phaser canvas.

   The game reads the current joystick state with getHeld() and consumes
   one-shot button presses with consumePresses() every frame. Pure
   keyboard play is untouched. Safe to import in Node (detection guarded).
   ===================================================================== */

import GameState from "./GameState.js";

const hasWindow = typeof window !== "undefined";

function detectTouch() {
  if (!hasWindow) return false;
  try {
    if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) return true;
    if (window.matchMedia && window.matchMedia("(hover: none)").matches) return true;
  } catch (_) {
    /* older browsers: fall back to ontouchstart */
  }
  return "ontouchstart" in window && navigator.maxTouchPoints > 0;
}

const TOUCH = detectTouch();
if (hasWindow) GameState.touch = TOUCH;

const JOY_R = 52; // joystick radius in unscaled px
const held = { x: 0, y: 0, run: false };
const presses = { interact: false, inventory: false, pause: false };

let root = null;
let joyZone = null;
let joyKnob = null;
let joyPointer = null;

export function isTouchDevice() {
  return TOUCH;
}

export function getHeld() {
  if (!TOUCH) return { x: 0, y: 0, run: false };
  return held;
}

export function consumePresses() {
  if (!TOUCH) return { interact: false, inventory: false, pause: false };
  const out = { ...presses };
  presses.interact = false;
  presses.inventory = false;
  presses.pause = false;
  return out;
}

function readSafe(prop, fallback) {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(prop).trim();
  const m = raw.match(/-?\d+(\.\d+)?/);
  return m ? parseFloat(m[0]) : fallback;
}

function positionControls() {
  if (!root) return;
  const canvas = document.querySelector("#game-container canvas");
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return;
  const s = Math.max(0.72, Math.min(1.3, Math.min(rect.width, rect.height) / 600));
  root.style.setProperty("--tc", s);
  const padX = 16 + readSafe("--ea-safe-x", 0);
  const padB = 18 + readSafe("--ea-safe-b", 0);
  const el = (sel) => root.querySelector(sel);
  el(".tc-joy").style.left = `${rect.left + padX + JOY_R * s}px`;
  el(".tc-joy").style.top = `${rect.bottom - padB - JOY_R * s}px`;
  el(".tc-action").style.left = `${rect.right - padX - 72 * s}px`;
  el(".tc-action").style.top = `${rect.bottom - padB - 72 * s}px`;
  el(".tc-run").style.left = `${rect.right - padX - 152 * s}px`;
  el(".tc-run").style.top = `${rect.bottom - padB - 72 * s}px`;
  el(".tc-inv").style.left = `${rect.right - padX - 72 * s}px`;
  el(".tc-inv").style.top = `${rect.bottom - padB - 156 * s}px`;
  el(".tc-pause").style.left = `${rect.right - padX - 152 * s}px`;
  el(".tc-pause").style.top = `${rect.bottom - padB - 156 * s}px`;
}

export function show() {
  if (!TOUCH || !hasWindow) return;
  if (!root) build();
  if (root) {
    root.classList.remove("hidden");
    document.body.classList.add("touch-controls-on");
    positionControls();
  }
}

export function hide() {
  if (!hasWindow || !root) return;
  root.classList.add("hidden");
  document.body.classList.remove("touch-controls-on");
}

export function bindGame(game) {
  if (!hasWindow || !game || !game.scale || !root) return;
  game.scale.on("resize", positionControls);
}

function prevent(el) {
  el.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });
  el.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
  el.addEventListener("contextmenu", (e) => e.preventDefault());
}

function build() {
  root = document.createElement("div");
  root.id = "touch-controls";
  root.className = "hidden";
  root.innerHTML =
    '<div class="tc-joy" aria-hidden="true">' +
    '<div class="tc-joy-base"></div>' +
    '<div class="tc-joy-knob"></div></div>' +
    '<button class="tc-btn tc-action" type="button" aria-label="Action">🌱</button>' +
    '<button class="tc-btn tc-run" type="button" aria-label="Run">⚡</button>' +
    '<button class="tc-btn tc-inv" type="button" aria-label="Inventory">🎒</button>' +
    '<button class="tc-btn tc-pause" type="button" aria-label="Pause">⏸</button>';
  document.body.appendChild(root);

  const s = Math.max(0.72, Math.min(1.3, Math.min(window.innerWidth, window.innerHeight) / 600));
  root.style.setProperty("--tc", s);

  joyZone = root.querySelector(".tc-joy");
  joyKnob = root.querySelector(".tc-joy-knob");
  prevent(joyZone);

  const radius = () => JOY_R * s;
  const centerOf = () => {
    const r = joyZone.getBoundingClientRect();
    return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
  };
  const setKnob = (dx, dy) => {
    joyKnob.style.transform = `translate(calc(${dx}px - 50%), calc(${dy}px - 50%))`;
  };

  const onDown = (e) => {
    if (joyPointer !== null) return;
    joyPointer = e.pointerId;
    try {
      joyZone.setPointerCapture(e.pointerId);
    } catch (_) {
      /* capture is best-effort */
    }
    e.preventDefault();
    setKnob(0, 0);
  };
  const onMove = (e) => {
    if (joyPointer !== e.pointerId) return;
    e.preventDefault();
    const { cx, cy } = centerOf();
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const len = Math.hypot(dx, dy);
    const R = radius();
    if (len > R) {
      dx = (dx / len) * R;
      dy = (dy / len) * R;
    }
    held.x = dx / R;
    held.y = dy / R;
    setKnob(dx, dy);
  };
  const onUp = (e) => {
    if (joyPointer !== e.pointerId) return;
    joyPointer = null;
    held.x = 0;
    held.y = 0;
    setKnob(0, 0);
  };

  joyZone.addEventListener("pointerdown", onDown);
  joyZone.addEventListener("pointermove", onMove);
  joyZone.addEventListener("pointerup", onUp);
  joyZone.addEventListener("pointercancel", onUp);
  joyZone.addEventListener("lostpointercapture", onUp);

  const bindTap = (el, onTap) => {
    prevent(el);
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      onTap();
    });
  };
  const bindHold = (el, setVal) => {
    prevent(el);
    const on = (e) => {
      e.preventDefault();
      setVal(true);
    };
    const off = () => setVal(false);
    el.addEventListener("pointerdown", on);
    el.addEventListener("pointerup", off);
    el.addEventListener("pointercancel", off);
    el.addEventListener("pointerleave", off);
  };

  bindTap(root.querySelector(".tc-action"), () => {
    presses.interact = true;
  });
  bindTap(root.querySelector(".tc-inv"), () => {
    presses.inventory = true;
  });
  bindTap(root.querySelector(".tc-pause"), () => {
    presses.pause = true;
  });
  bindHold(root.querySelector(".tc-run"), (v) => {
    held.run = v;
  });

  window.addEventListener("resize", positionControls);
  window.addEventListener("orientationchange", positionControls);

  const hint = document.createElement("div");
  hint.id = "tc-rotate-hint";
  hint.textContent = "🔁 Rotate your device for a bigger view";
  document.body.appendChild(hint);
  const updateHint = () => {
    let portrait = false;
    try {
      portrait = window.matchMedia("(orientation: portrait)").matches;
    } catch (_) {
      portrait = window.innerHeight > window.innerWidth;
    }
    hint.style.display = portrait ? "block" : "none";
  };
  window.addEventListener("resize", updateHint);
  window.addEventListener("orientationchange", updateHint);
  updateHint();
  setTimeout(() => {
    if (hint.parentNode) hint.parentNode.removeChild(hint);
  }, 6000);
  hint.addEventListener("click", () => {
    if (hint.parentNode) hint.parentNode.removeChild(hint);
  });
}

if (TOUCH && hasWindow) {
  build();
}

export default { isTouchDevice, getHeld, consumePresses, show, hide, bindGame };
