/* PatoCOPAR offline copy. build.py --web fills in patocopar-9.5.2-e2c1a1b1b6 (the version plus a short fingerprint of the app), so a new app file means a new cache.
   This file only touches Cache Storage. It never reads or changes localStorage or IndexedDB, so saved answers are never affected. */
const PREFIX = "patocopar-";
const CACHE = "patocopar-9.5.2-e2c1a1b1b6";
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./apple-touch-icon.png", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", e => {
  /* no skipWaiting here: the page shows "New version ready" and the student taps Update */
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", e => {
  if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : "" }; }
  const title = d.title || "PatoCOPAR";
  const body = d.body || "Open PatoCOPAR to view your latest update.";
  const tag = d.tag || "pato_push";
  e.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag,
      renotify: true,
      icon: "./icon-192.png",
      badge: "./icon-192.png",
      data: { url: "./" }
    })
  );
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
      for (const c of list) { if ("focus" in c) return c.focus(); }
      if (self.clients.openWindow) return self.clients.openWindow("./");
    })
  );
});

self.addEventListener("fetch", e => {
  const r = e.request;
  const u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== self.location.origin) return; /* fonts and other sites go straight to the network */
  if (u.pathname.endsWith(".apk") || u.pathname.endsWith(".bin")) return; /* 3.8 / 6.0: Android APK & OTA bundles always come from the server */
  if (/\/(video|voice)\//.test(u.pathname)) return; /* 9.5.2: a video is asked for in pieces, which the cache can not answer; the app keeps the voice itself */
  if (u.pathname.endsWith("/version.json")) return; /* "Check for update" must always ask the server, never the cache; it is not in FILES either */
  e.respondWith(
    caches.match(r, { ignoreSearch: true }).then(hit => {
      if (hit) return hit;
      return fetch(r).catch(() => (r.mode === "navigate" ? caches.match("./index.html") : Response.error()));
    })
  );
});
