/* 오프라인 캐시 (네트워크 우선, 실패 시 캐시) */
const CACHE = "jjakkung-v6";
const FILES = ["./", "index.html", "css/style.css", "fonts/PretendardVariable.woff2", "icons/icon.svg", "manifest.webmanifest",
  "js/util.js", "js/store.js", "js/engine.js", "js/seatmap.js", "js/ui.js", "js/game.js", "js/app.js",
  "js/pages/home.js", "js/pages/room.js", "js/pages/plan.js", "js/pages/rotation.js", "js/pages/bus.js", "js/pages/teams.js", "js/pages/roles.js", "js/pages/teacher.js", "js/pages/data.js", "js/pages/help.js", "js/version.js", "help/shots.js"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request).then((r) => r || caches.match("index.html"))));
});
