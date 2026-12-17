// Farmers Universe lightweight PWA Service Worker
// - Cross-origin APIs (api.farmersuniverse.com, Coinset, MintGarden, WalletConnect) are NEVER intercepted.
// - HTML navigations use Network-First so deployments are live immediately.
// - Immutable Vite build assets (/assets/*) and PWA icons use Cache-First.
const CACHE_NAME = "fu-pwa-v1";
const PRECACHE_URLS = [
  "/",
  "/manifest.webmanifest",
  "/favicon.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Never intercept cross-origin requests (API, Coinset, MintGarden, WalletConnect, etc.)
  if (url.origin !== self.location.origin) return;

  // Never cache heavy static datasets or NFT media
  if (
    url.pathname === "/farmers_universe_V1_whitelist.json" ||
    url.pathname.startsWith("/nft-media/") ||
    url.pathname.startsWith("/metadata/")
  ) {
    return;
  }

  // HTML page navigations: Network-First (always fresh after deploy, offline fallback to cached shell)
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && url.pathname === "/") {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("/", copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match("/"))
    );
    return;
  }

  // Immutable Vite hashed bundles & PWA icons: Cache-First
  if (
    url.pathname.startsWith("/assets/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/favicon.png" ||
    url.pathname.startsWith("/images/tokens/")
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        });
      })
    );
  }
});
