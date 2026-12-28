// Replaces the game's service worker while the game is closed. An installed copy keeps
// running from its cache until it installs this one, which it does by itself on the start
// screen (src/app/appUpdate.ts), never in the middle of a round. This worker then removes the
// cached game and itself, so the next load comes from the network: the page in this folder.
// The child's progress is in IndexedDB and is NOT touched: it is back when the game reopens.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // caches are per origin, and on github.io other apps share it: only this app's own
      // (workbox ends their names with the scope)
      const own = (await caches.keys()).filter((key) => key.endsWith(self.registration.scope));
      await Promise.all(own.map((key) => caches.delete(key)));
      await self.registration.unregister();
    })(),
  );
});
