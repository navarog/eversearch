// Written instead of the service worker when a game sets `offline: false`:
// browsers that still have the old worker fetch this one, which removes the
// site's caches and itself.
const PREFIX = 'kit:__BASE__:';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith(PREFIX)).map((key) => caches.delete(key))))
      .then(() => self.registration.unregister()),
  );
});
