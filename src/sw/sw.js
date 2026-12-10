// Service worker: stores the game's files on the player's device.
// First visit downloads them once; later visits load them from the device (fast, works offline).
// vite.config.ts fills in the file map ({ path: contentHash }) and the build version at build time.

const MANIFEST = __MANIFEST__;
const VERSION = '__VERSION__';
const CACHE = 'mcc-files';

const scope = new URL(self.registration.scope);

/** Cache key that changes when the file's content changes, e.g. assets/chad/idle.png?v=ab12cd34ef */
function keyFor(url) {
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return null;
  let path = url.pathname.slice(scope.pathname.length);
  if (path === '') path = 'index.html';
  const hash = MANIFEST[path];
  return hash ? new URL(`${path}?v=${hash}`, scope).href : null;
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

/**
 * The page's own files (code, styles, fonts, icons) load before this worker takes control,
 * so store them after activating. Usually served from the browser's HTTP cache, so no second
 * download. Game images are stored as the game requests them.
 */
async function storeShell(cache) {
  const shell = Object.keys(MANIFEST).filter((p) => !(p.startsWith('assets/') && p.endsWith('.png')));
  await Promise.allSettled(
    shell.map(async (path) => {
      const key = keyFor(new URL(path, scope));
      if (!key || (await cache.match(key))) return;
      const res = await fetch(new URL(path, scope));
      if (res.ok) await cache.put(key, res);
    }),
  );
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // Take control first, so the game's downloads on this visit are stored too.
      await self.clients.claim();
      // Drop files from older deploys whose content changed or that no longer exist.
      const valid = new Set(Object.entries(MANIFEST).map(([p, h]) => new URL(`${p}?v=${h}`, scope).href));
      const cache = await caches.open(CACHE);
      const keys = await cache.keys();
      await Promise.all(keys.filter((req) => !valid.has(req.url)).map((req) => cache.delete(req)));
      await storeShell(cache);
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'version') event.source?.postMessage({ version: VERSION });
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // The page itself: try the network first so new deploys show up, fall back to the device copy offline.
  if (req.mode === 'navigate') {
    const key = keyFor(new URL('index.html', scope));
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && key) {
            const copy = res.clone();
            void caches.open(CACHE).then((c) => c.put(key, copy));
          }
          return res;
        })
        .catch(async () => (key && (await caches.match(key))) || Response.error()),
    );
    return;
  }

  const key = keyFor(url);
  if (!key) return; // not a game file (e.g. GitHub API): let the browser handle it

  // Game files: device copy first, network only if missing.
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(key);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) await cache.put(key, res.clone());
      return res;
    })(),
  );
});
