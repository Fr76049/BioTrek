// BioTrek hors connexion : garde la page et les photos déjà vues
const CACHE = "biotrek-v2";
const CORE = ["./", "manifest.webmanifest", "icon-192.png", "icon-512.png", "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js", "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => Promise.allSettled(CORE.map(url => cache.add(url)))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("biotrek-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const page = request.mode === "navigate";
  const picture = request.destination === "image" && /inaturalist|wikimedia/.test(url.hostname);
  const own = url.origin === location.origin || url.hostname === "unpkg.com";
  if (!page && !picture && !own) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const save = response => {
      if (response.ok || response.type === "opaque") cache.put(request, response.clone()).catch(() => {});
      return response;
    };
    if (picture) return (await cache.match(request)) || fetch(request).then(save);
    // page et fichiers du site : réseau d'abord, pour que les mises à jour arrivent
    try {
      return save(await fetch(request));
    } catch (error) {
      return (await cache.match(request)) || (page && await cache.match("./")) || Response.error();
    }
  })());
});
