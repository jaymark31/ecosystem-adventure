/* =====================================================================
   sw.js — Ecosystem Adventure service worker.
   Makes the game installable and playable fully offline once visited.

   Strategy:
   - Precache the whole app shell (page, styles, bundle, local Phaser,
     manifest + icons) at install time.
   - Navigation: network-first, fall back to the cached page offline.
   - Other same-origin GETs: cache-first, filling the cache as you go.

   After shipping game updates, bump VERSION so the new bundle is fetched
   and old caches are cleaned up on the next visit.
   ===================================================================== */

const VERSION = "1.2.0";
const CACHE = `ecosystem-adventure-${VERSION}`;

const PRECACHE = [
  "./",
  "./index.html",
  "./style.css",
  "./assets/bundle.js",
  "./assets/lib/phaser.min.js",
  "./assets/images/character.jpg",
  "./manifest.webmanifest",
  "./assets/icons/icon-32.png",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/icon-maskable-192.png",
  "./assets/icons/icon-maskable-512.png",
  "./assets/icons/apple-touch-icon-180.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() =>
          caches
            .match(request)
            .then((hit) => hit || caches.match("./index.html"))
        )
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.status === 200) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
