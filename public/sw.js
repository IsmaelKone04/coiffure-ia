/* Service worker de CoiffureIA.
 *
 * Objectifs : (1) ne pas retélécharger à chaque visite le WASM MediaPipe (~10 Mo) et les modèles (~1 Mo),
 * (2) garder l'interface utilisable hors connexion une fois visitée. La génération, elle, exige le réseau.
 *
 * Si vous modifiez un fichier de /models ou /mediapipe (leur nom ne change pas), incrémentez VERSION.
 */
const VERSION = "v1";
const PREFIX = "coiffureia-";
const SHELL_CACHE = `${PREFIX}shell-${VERSION}`;
const ASSET_CACHE = `${PREFIX}assets-${VERSION}`;
const OFFLINE_URL = "/offline.html";

// Ressources volumineuses ou immuables : servies depuis le cache d'abord.
const CACHE_FIRST = ["/models/", "/mediapipe/", "/_next/static/", "/icons/"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll([OFFLINE_URL, "/icons/icon-192.png"]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith(PREFIX) && name !== SHELL_CACHE && name !== ASSET_CACHE)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function cacheFirst(request) {
  const cache = await caches.open(ASSET_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  // Seules les réponses complètes sont gardées (pas les 206 partielles ni les erreurs).
  if (response.status === 200) cache.put(request, response.clone());
  return response;
}

async function networkFirstPage(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const response = await fetch(request);
    if (response.status === 200) cache.put(request, response.clone());
    return response;
  } catch {
    return (await cache.match(request)) ?? (await cache.match("/")) ?? (await cache.match(OFFLINE_URL)) ?? Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Jamais d'interception de l'API (photos de l'utilisateur) ni des ressources d'un autre site.
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(request));
  } else if (CACHE_FIRST.some((prefix) => url.pathname.startsWith(prefix))) {
    event.respondWith(cacheFirst(request));
  }
});
