// Cache-first app-shell service worker (same approach as the Darts app).
// Everything is static, so it's all cached up front and the app works fully
// offline — venue Wi-Fi only matters for AirPlay, not for calling.
//
// Bump CACHE_NAME on every deploy to bust old caches.
const CACHE_NAME = "crocs-bingo-v4";

const ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/styles.css",
  "./Images/logo.jpeg",
  "./js/app.js",
  "./js/state.js",
  "./js/game.js",
  "./js/calls.js",
  "./js/patterns.js",
  "./js/pattern-store.js",
  "./js/pattern-sync.js",
  "./js/github.js",
  "./js/util.js",
  "./js/i18n.js",
  "./js/settings.js",
  "./js/speech.js",
  "./js/wakelock.js",
  "./js/ui/render.js",
  "./js/ui/setup-view.js",
  "./js/ui/settings-panel.js",
  "./js/ui/caller-view.js",
  "./js/ui/gameover-view.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        // cache: "reload" so a new bucket never gets stale bytes from the
        // browser's HTTP cache; a non-OK response fails the install so the
        // old version keeps serving instead of caching an error page.
        Promise.all(
          ASSETS.map((url) =>
            fetch(url, { cache: "reload" }).then((response) => {
              if (!response.ok) throw new Error(`Failed to cache ${url}: ${response.status}`);
              return cache.put(url, response);
            })
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("crocs-bingo-") && key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  if (new URL(event.request.url).origin !== self.location.origin) return;
  const matchOptions = event.request.mode === "navigate" ? { ignoreSearch: true } : undefined;
  event.respondWith(
    caches.match(event.request, matchOptions).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      });
    })
  );
});
