/* =====================================================================
   FullscreenManager
   Thin, reusable wrapper around the browser Fullscreen API. Keeps the
   persisted GameState.settings.fullscreen flag in sync with the real
   browser state (important because ESC / F exit fullscreen without the
   game knowing), shows a small DOM notification on enter/exit, and emits
   a window "ec:fullscreenchange" event that UI (menu buttons, toggles)
   can listen to so their visuals never go stale.

   The notification is a DOM element, not a Phaser object, so it works
   from any scene (or none). All calls are guarded for non-browser
   environments so the module is safe to import in Node.
   ===================================================================== */

import GameState from "./GameState.js";

const ecFsHasWindow = typeof window !== "undefined";

let ecFsToast = null;
let ecFsToastTimer = null;

/** True when the browser supports the Fullscreen API. */
function ecFsSupported() {
  return ecFsHasWindow && typeof document !== "undefined" && !!document.documentElement.requestFullscreen;
}

/** True while an element of the page is actually fullscreen. */
export function isFullscreenActive() {
  return ecFsHasWindow && !!document.fullscreenElement;
}

/** Show a small, transient status pill (used for enter/exit notices). */
function notifyFullscreenToast(message) {
  if (!ecFsHasWindow) return;
  if (!ecFsToast) {
    ecFsToast = document.createElement("div");
    ecFsToast.id = "ec-fs-toast";
    ecFsToast.setAttribute("role", "status");
    document.body.appendChild(ecFsToast);
  }
  ecFsToast.textContent = message;
  ecFsToast.classList.add("show");
  if (ecFsToastTimer) clearTimeout(ecFsToastTimer);
  ecFsToastTimer = setTimeout(() => {
    ecFsToast.classList.remove("show");
    ecFsToastTimer = null;
  }, 1800);
}

/** Enter fullscreen (browser fullscreen, exits via ESC or the API). */
export function enterFullscreen() {
  if (!ecFsSupported()) {
    notifyFullscreenToast("Fullscreen is not supported on this device");
    return;
  }
  const req = document.documentElement.requestFullscreen();
  if (req && req.catch) req.catch(() => notifyFullscreenToast("Fullscreen was blocked by the browser"));
}

/** Leave fullscreen if the browser is in it. */
export function exitFullscreen() {
  if (!ecFsHasWindow || !document.exitFullscreen) return;
  if (document.fullscreenElement) document.exitFullscreen();
}

/** Toggle fullscreen on/off (used by menu buttons and the F key). */
export function toggleFullscreen() {
  if (isFullscreenActive()) exitFullscreen();
  else enterFullscreen();
}

/** Mirror the browser's fullscreen state back into GameState.settings. */
function syncFullscreenState() {
  const on = isFullscreenActive();
  if (GameState.settings.fullscreen !== on) GameState.settings.fullscreen = on;
}

/** Native fullscreenchange handler: sync state, toast, notify UI. */
function handleFullscreenChange() {
  syncFullscreenState();
  const on = isFullscreenActive();
  notifyFullscreenToast(on ? "Fullscreen on — press ESC to exit" : "Fullscreen off");
  if (ecFsHasWindow) {
    window.dispatchEvent(new CustomEvent("ec:fullscreenchange", { detail: { fullscreen: on } }));
  }
}

/** Wire up native listeners once (call after the Phaser game is created). */
export function initFullscreenManager() {
  if (!ecFsHasWindow) return;
  document.addEventListener("fullscreenchange", handleFullscreenChange);
  // Safari still uses the prefixed event.
  document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
  syncFullscreenState();
}

export default { isFullscreenActive, enterFullscreen, exitFullscreen, toggleFullscreen, initFullscreenManager };
