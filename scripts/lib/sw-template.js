// Service worker: the site keeps working without a network after the first
// visit. Written by scripts/build-pages.mjs, which fills in the three values
// below. Pages always come from the network when there is one, so a new
// version shows on the next visit; files come from the cache of this version.
const BASE = '__BASE__';
const VERSION = '__VERSION__';
const PRECACHE = __PRECACHE__;

// Every site on the same host shares one cache storage: the name carries the
// base path, and only caches of this site are ever deleted.
const PREFIX = `kit:${BASE}:`;
const CACHE = PREFIX + VERSION;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE.map((path) => new Request(BASE + path, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return;

  if (request.mode === 'navigate') {
    // Any address of the site can start from the saved front page: the app
    // reads the address and shows the right card.
    event.respondWith(
      fetch(request).catch(async () => (await caches.match(BASE, { cacheName: CACHE })) ?? Response.error()),
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const saved = await cache.match(request);
      if (saved) return saved;
      // A file this version has not saved yet is asked of the host, past the browser's own cache: that
      // may hold the file of the version before, and a version saves what the host answers. The browser
      // names what it holds, so a file that did not change costs no body.
      let response;
      try {
        response = await fetch(request, { cache: 'no-cache' });
      } catch {
        // The host cannot be reached: what the browser itself still holds is shown, and is not saved.
        return fetch(request);
      }
      if (response.ok) cache.put(request, response.clone());
      return response;
    }),
  );
});
