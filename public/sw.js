/* Kuizz service worker: offline-friendly static caching + Web Push notifications. */
const CACHE = "kuizz-v2";
const PRECACHE = ["/", "/play", "/tv", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // never cache API routes / SSE streams
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    // cache-first for build assets and icons
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(request, copy));
            }
            return res;
          })
      )
    );
    return;
  }
  // network-first for everything else, offline fallback to the cached shell
  event.respondWith(
    fetch(request).catch(async () =>
      (await caches.match(request)) || (await caches.match(url.pathname)) || (await caches.match("/"))
    )
  );
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const from = data.from || "Quelqu'un";
  const title = data.type === "challenge" ? "⚔️ Défi reçu" : "Kuizz";
  const body = data.type === "challenge"
    ? `${from} te défie en duel !${data.config?.numQuestions ? ` (${data.config.numQuestions} questions)` : ""}`
    : data.body || "Nouveau défi sur Kuizz";
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: `challenge-${from}`,
      renotify: true,
      data: { url: data.url || "/" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/";
  event.waitUntil(
    clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((list) => {
        for (const client of list) {
          if ("focus" in client) {
            client.navigate(url);
            return client.focus();
          }
        }
        return clients.openWindow(url);
      })
  );
});
