// Network Lab's offline worker. It only reads: when the network does not answer, it
// answers from the copy that the pages saved in this browser (manuals.mjs,
// keepOffline). Online, every request goes to the network as before, so the learner
// always gets the published course. Today the copy holds the manual reader and the
// manual pages only; the lessons and their routers still need a connection.
const SCOPE = new URL('./', self.location).pathname;
const CACHE = `network-lab:${SCOPE}:manuals`;
// A lesson's machine is never in the copy: leave those requests alone.
const MACHINE = /\/lessons\/[^/]+\/(?:lab\.bin\.gz|v86\.wasm|libv86\.js|seabios\.bin|vgabios\.bin)$/;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE) || MACHINE.test(url.pathname)) return;
  event.respondWith(fetch(request).catch(async error => {
    const cache = await caches.open(CACHE);
    // The reader's page is one file for every ?page=, and a style or script was saved
    // with the version that the page named.
    const hit = await cache.match(request) ?? await cache.match(request, {ignoreSearch: true});
    if (hit) return hit;
    throw error;
  }));
});
