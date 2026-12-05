/* Alehulish Service Worker v2 — Offline App Shell, Background SOS Sync & Privacy-Safe Worker Push */
const SHELL_CACHE = "alehulish-shell-v2";
const RUNTIME_CACHE = "alehulish-runtime-v2";
const FONT_CACHE = "alehulish-fonts-v2";
const VALID_CACHES = new Set([SHELL_CACHE, RUNTIME_CACHE, FONT_CACHE]);

const APP_SHELL_ASSETS = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/icons/icon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
];

function notifyClients(payload) {
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const bc = new BroadcastChannel("alehulish-sw");
      bc.postMessage(payload);
      bc.close();
    }
  } catch {
    // Ignore BroadcastChannel errors
  }

  return self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
    for (const client of clients) {
      client.postMessage(payload);
    }
  });
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(APP_SHELL_ASSETS))
      .catch(() => {})
  );
  // Note: Do not force skipWaiting() here so active SOS flows are never interrupted mid-session.
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => !VALID_CACHES.has(k)).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
      .then(() => notifyClients({ type: "SW_ACTIVATED", version: SHELL_CACHE }))
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

function isFontRequest(url) {
  return (
    url.origin === "https://fonts.googleapis.com" ||
    url.origin === "https://fonts.gstatic.com"
  );
}

function isCacheableStaticAsset(url) {
  return (
    url.pathname.startsWith("/assets/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest" ||
    url.pathname === "/favicon.ico" ||
    url.pathname.endsWith(".js") ||
    url.pathname.endsWith(".css") ||
    url.pathname.endsWith(".svg") ||
    url.pathname.endsWith(".png") ||
    url.pathname.endsWith(".webp") ||
    url.pathname.endsWith(".woff2")
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Google Fonts: stale-while-revalidate so offline views never block on fonts
  if (isFontRequest(url)) {
    event.respondWith(
      caches.open(FONT_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          const networkFetch = fetch(request)
            .then((response) => {
              if (response && response.ok) {
                cache.put(request, response.clone()).catch(() => {});
              }
              return response;
            })
            .catch(() => cached || new Response("", { status: 200 }));
          return cached || networkFetch;
        })
      )
    );
    return;
  }

  // Only handle same-origin requests from here; never cache dynamic API / Firebase calls
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/sw.js" || url.pathname.startsWith("/api/")) return;

  // Navigation requests (including deep links /?action=sos, /?action=voice, /?screen=support):
  // Network-first with offline fallback to cached /index.html
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const clone = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put("/index.html", clone)).catch(() => {});
          }
          return response;
        })
        .catch(() =>
          caches.match("/index.html").then((cached) => cached || caches.match("/"))
        )
    );
    return;
  }

  // Vite /assets/*, icons, and static bundles: stale-while-revalidate
  if (isCacheableStaticAsset(url)) {
    event.respondWith(
      caches.open(RUNTIME_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          const networkFetch = fetch(request)
            .then((response) => {
              if (response && response.ok) {
                cache.put(request, response.clone()).catch(() => {});
              }
              return response;
            })
            .catch(() => cached);
          return cached || networkFetch;
        })
      )
    );
  }
});

/* --- Background Sync for Offline SOS Queue --- */
self.addEventListener("sync", (event) => {
  if (event.tag === "alehulish-sos-sync") {
    event.waitUntil(
      notifyClients({
        type: "SOS_SYNC_FLUSH",
        tag: event.tag,
        timestamp: Date.now(),
      })
    );
  }
});

/* --- Privacy-Safe Push Notifications (Future FCM-Ready) --- */
function parsePushPayload(data) {
  if (!data) return {};
  try {
    return data.json();
  } catch {
    try {
      return { body: data.text() };
    } catch {
      return {};
    }
  }
}

self.addEventListener("push", (event) => {
  const payload = parsePushPayload(event.data);
  const neutralMode = payload.neutralMode !== false && payload.type !== "worker_offer";

  let title = "Daily Reminder";
  let body = "Check your scheduled note.";
  let url = "/";

  if (!neutralMode && payload.type === "worker_offer") {
    // Strict privacy invariant: coarse area + approx distance + request ID ONLY.
    // Never include survivor full name, exact GPS pin, phone number, or DV notes.
    const requestId = String(payload.requestId || "NEW").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 16);
    const coarseArea = String(payload.area || "Nearby area").slice(0, 40);
    const dist = payload.distanceKm ? `~${Number(payload.distanceKm).toFixed(1)} km` : "Nearby";
    title = `Assistance Offer (${requestId})`;
    body = `${coarseArea} · ${dist}`;
    url = "/?role=worker&action=incoming";
  }

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: payload.type === "worker_offer" ? "alehulish-worker-offer" : "alehulish-reminder",
      data: { url },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) {
          client.focus();
          client.postMessage({ type: "NOTIFICATION_NAVIGATE", url: targetUrl });
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
