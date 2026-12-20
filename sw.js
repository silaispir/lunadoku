// Offline support: network first (so updates arrive), cache as fallback.
const CACHE = "lunadoku-v12";
const SHELL = [
  "./", "index.html", "styles.css", "manifest.webmanifest",
  "src/app.js", "src/sudoku.js", "src/levels.js", "src/regions.js", "src/regions-data.js", "src/sudoku-data.js", "src/sprites.js", "src/audio.js", "src/ads.js", "src/bot.js", "src/bot-worker.js",
  "fonts/pixelify-sans-latin-400-normal.woff2", "fonts/pixelify-sans-latin-700-normal.woff2",
  "fonts/pixelify-sans-latin-ext-400-normal.woff2", "fonts/pixelify-sans-latin-ext-700-normal.woff2",
  "fonts/lunadoku-digits-400.woff2", "fonts/lunadoku-digits-700.woff2",
  "icons/icon-192.png", "icons/icon-512.png", "icons/favicon-32.png", "icons/apple-touch-icon.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true })),
  );
});
