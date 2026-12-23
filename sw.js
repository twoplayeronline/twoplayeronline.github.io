const THUMB_CACHE = 'tpo-thumbs-v1';
const ASSET_CACHE = 'tpo-assets-v1';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== THUMB_CACHE && k !== ASSET_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Cache-First for immutable thumbnails & icons (0ms repeat load)
  if (
    url.pathname.includes('/assets/thumbs/') ||
    url.pathname.endsWith('/assets/icon.png') ||
    url.pathname.endsWith('/assets/two-player-games-unblocked.jpg') ||
    url.pathname.endsWith('/favicon.png')
  ) {
    event.respondWith(
      caches.open(THUMB_CACHE).then((cache) =>
        cache.match(req).then((cached) => {
          if (cached) return cached;
          return fetch(req).then((res) => {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          });
        })
      )
    );
    return;
  }

  // Stale-While-Revalidate for CSS, JS, and games.json
  if (
    url.pathname.endsWith('/assets/style.css') ||
    url.pathname.endsWith('/assets/app.js') ||
    url.pathname.endsWith('/assets/games.json')
  ) {
    event.respondWith(
      caches.open(ASSET_CACHE).then((cache) =>
        cache.match(req).then((cached) => {
          const networkFetch = fetch(req).then((res) => {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          });
          return cached || networkFetch;
        })
      )
    );
  }
});
