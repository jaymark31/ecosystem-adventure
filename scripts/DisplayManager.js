/* =====================================================================
   DisplayManager
   Device/capability detection + presentation helpers that stay separate
   from gameplay logic:

     - hasCoarseTouch()   -> is this a touch-primary (mobile) device?
     - getDeviceKind()    -> "phone" | "tablet" | "desktop"
     - detectGraphicsQuality() -> sensible default based on the device
     - applyDeviceClasses()    -> ec-touch / ec-phone / ec-tablet CSS classes
     - rotate overlay          -> friendly "rotate your device" prompt on
                                 touch devices in portrait; hides itself
                                 automatically when landscape returns.

   Also re-broadcasts Phaser's Scale-Manager resize as a window
   "ec:resize" CustomEvent for any DOM UI (e.g. virtual controls) that
   wants to follow canvas size changes. Safe to import in Node.
   ===================================================================== */

const ecDmHasWindow = typeof window !== "undefined";

/** True for coarse-pointer / touch-primary devices (phones, tablets). */
export function hasCoarseTouch() {
  if (!ecDmHasWindow) return false;
  try {
    if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) return true;
    if (window.matchMedia && window.matchMedia("(hover: none)").matches) return true;
  } catch (_) {
    /* older browsers: fall back to ontouchstart */
  }
  return "ontouchstart" in window && navigator.maxTouchPoints > 0;
}

/** "phone" | "tablet" | "desktop" based on input + screen size. */
export function getDeviceKind() {
  if (!ecDmHasWindow) return "desktop";
  if (!hasCoarseTouch()) return "desktop";
  const w = Math.min(screen.width, screen.height);
  if (w >= 768) return "tablet";
  return "phone";
}

/**
 * Choose a sensible default graphics quality. A player who has already
 * picked a quality manually is never overridden (main.js only calls this
 * while GameState.settings.graphicsAuto is true).
 */
export function detectGraphicsQuality() {
  if (!ecDmHasWindow) return "high";
  // Low-memory devices always drop to low.
  if (navigator.deviceMemory && navigator.deviceMemory <= 2) return "low";
  const kind = getDeviceKind();
  if (kind === "desktop") {
    // Weak desktop CPUs (e.g. older laptops) get a lighter profile too.
    if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) return "medium";
    return "high";
  }
  if (kind === "phone") return "low";
  return "medium"; // tablets
}

/** Mirror the device profile onto <body> for CSS hooks. */
export function applyDeviceClasses() {
  if (!ecDmHasWindow) return;
  const body = document.body;
  const kind = getDeviceKind();
  body.classList.toggle("ec-touch", hasCoarseTouch());
  body.classList.toggle("ec-phone", kind === "phone");
  body.classList.toggle("ec-tablet", kind === "tablet");
  body.classList.toggle("ec-desktop", kind === "desktop");
}

// ---------------------------------------------------------------------
// Rotate / orientation overlay (touch devices in portrait)
// ---------------------------------------------------------------------
let ecRotateOverlay = null;
let ecRotateDismissed = false;

function isPortraitNow() {
  try {
    if (window.matchMedia && window.matchMedia("(orientation: portrait)").matches) return true;
  } catch (_) {
    /* fall through */
  }
  return window.innerHeight > window.innerWidth;
}

function updateRotateOverlay() {
  if (!ecRotateOverlay) return;
  const show = hasCoarseTouch() && isPortraitNow() && !ecRotateDismissed;
  ecRotateOverlay.classList.toggle("show", show);
}

function buildRotateOverlay() {
  if (!ecDmHasWindow || ecRotateOverlay) return;
  const wrap = document.createElement("div");
  wrap.id = "ec-rotate-overlay";
  wrap.innerHTML =
    '<div class="ro-card">' +
    '<div class="ro-icon" aria-hidden="true">🔄</div>' +
    '<div class="ro-title">Rotate your device</div>' +
    '<div class="ro-text">Landscape mode gives you the best view of this game. Flip your device sideways to continue.</div>' +
    '<button type="button" id="ec-rotate-dismiss">Continue anyway</button>' +
    "</div>";
  document.body.appendChild(wrap);
  ecRotateOverlay = wrap;
  const btn = wrap.querySelector("#ec-rotate-dismiss");
  if (btn) btn.addEventListener("click", () => {
    ecRotateDismissed = true;
    updateRotateOverlay();
  });
  window.addEventListener("resize", updateRotateOverlay);
  window.addEventListener("orientationchange", updateRotateOverlay);
  updateRotateOverlay();
}

/**
 * Wire up device classes, the rotate overlay and scale/resize
 * broadcasting. Call once after `new Phaser.Game(config)`.
 * @param {Phaser.Game} game
 */
export function initDisplayManager(game) {
  if (!ecDmHasWindow) return;
  applyDeviceClasses();
  buildRotateOverlay();
  if (game && game.scale && game.scale.on) {
    game.scale.on("resize", () => {
      const d = game.scale.displaySize || {};
      window.dispatchEvent(new CustomEvent("ec:resize", { detail: { width: d.width, height: d.height } }));
    });
  }
}

export default { hasCoarseTouch, getDeviceKind, detectGraphicsQuality, applyDeviceClasses, initDisplayManager };
