// Written by build.mjs from src/sw.js.
// Network first, so a new upload shows at once; the saved copy is used when there is no connection.
// Other apps on the same address keep their own caches: only names starting with sheet-stock- are ever touched.
const CACHE = 'sheet-stock-__VERSION__';
const FILES = [
  './',
  'index.html',
  'piece/',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'favicon-32.png',
  'apple-touch-icon.png',
];
// The barcode reader is big and its name changes with its version, so it is loaded once and kept through every update.
const READER = 'scanner-3.1.9.wasm';
const READERS = 'sheet-stock-reader-3.1.9';
const PATIENCE = 2500; // ms to wait on a weak signal before the saved copy answers

addEventListener('install', (e) =>
  e.waitUntil(
    // without it the app still works, so a failure here doesn't stop the update
    caches
      .open(READERS)
      .then(async (c) => (await c.match(READER)) || c.add(READER))
      .catch(() => {})
      .then(() => caches.open(CACHE))
      .then((c) => c.addAll(FILES.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => skipWaiting()),
  ),
);

addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((n) => n.startsWith('sheet-stock-') && ![CACHE, READERS].includes(n))
            .map((n) => caches.delete(n)),
        ),
      )
      .then(() => clients.claim()),
  ),
);

addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  if (request.url.endsWith('/' + READER))
    return e.respondWith(
      caches.open(READERS).then(async (c) => {
        const kept = await c.match(READER);
        if (kept) return kept;
        const r = await fetch(request);
        if (r.ok) await c.put(READER, r.clone());
        return r;
      }),
    );
  const page = request.mode === 'navigate';
  const saved = async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(request, { ignoreSearch: true })) || (page ? cache.match('./') : null);
  };
  const net = fetch(page ? new Request(request.url, { cache: 'no-cache' }) : request);
  // whatever arrives is stored for next time, even when the saved copy has already answered
  e.waitUntil(
    net
      .then(async (r) => {
        if (!r.ok) return;
        const copy = r.clone();
        await (await caches.open(CACHE)).put(request, copy);
      })
      .catch(() => {}),
  );
  const late = new Promise((ok) => setTimeout(ok, PATIENCE));
  e.respondWith(
    Promise.race([net, late])
      .catch(() => null)
      .then((r) => r || saved().then((c) => c || net)),
  );
});
