// Keep cache names scoped so other project sites on the same origin are unaffected.
const prefix = "fieldcast:" + self.registration.scope + ":";
const cacheName = prefix + "1.0.0";
const shell = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./app/main.mjs",
  "./app/store.mjs",
  "./app/sources.mjs",
  "./app/screens.mjs",
  "./app/ui.mjs",
  "./app/charts.mjs",
  "./app/radar.mjs",
  "./app/style.css",
  "./app/terrain.svg",
  "./vendor/leaflet.min.js",
  "./vendor/leaflet.css",
  "./icons/icon192.png",
  "./icons/icon512.png",
  "./icons/apple.png",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(cacheName)
      .then((c) => c.addAll(shell))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((n) => n.startsWith(prefix) && n !== cacheName)
            .map((n) => caches.delete(n)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
const assets = new Set(
  shell.map((path) => new URL(path, self.registration.scope).href),
);
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || !assets.has(e.request.url)) return;
  e.respondWith(
    caches
      .open(cacheName)
      .then(async (c) => (await c.match(e.request)) || fetch(e.request)),
  );
});
