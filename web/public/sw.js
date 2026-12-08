/* The hub, offline.
 *
 * This service worker keeps a copy of what it takes to open the hub without a
 * connection: the page shell, the app's code and styles, the fonts, and the
 * answers to the few requests the hub makes while it boots and while private
 * messages are read. With it, the hub opens on a plane or in a dead spot and
 * shows the conversations as they were the last time it had a connection.
 * Replies written then are kept by the page (see lib/outbox.ts) and sent when
 * the connection is back; nothing in here sends anything.
 *
 * Two rules decide every request:
 *   - code, styles, fonts and pictures: the copy on the device first, the
 *     network only when there is none. Their addresses carry a hash, so a
 *     copy is never stale.
 *   - the page and the hub's data: the network first, and the copy on the
 *     device only when the network is not there. The copy is refreshed on
 *     every successful answer, so it is at most as old as the last visit.
 * Anything else (posting, uploads, other API calls) is left alone.
 *
 * The copies live in the browser of the person signed in, on their own
 * device, like the page itself does; signing out clears them.
 */
const CACHE = 'gg-hub-offline-v1';
const SHELL = '/__shell__';

const ASSET = [/^\/assets\//, /^\/logo\.webp$/, /^\/icon-[\w-]+\.png$/, /^\/apple-touch-icon\.png$/, /^\/covers\//, /^\/icons8\//, /^\/home-screen-[\w-]+\.gif$/];
const FONT_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']);
/* What the hub asks for as it boots and as the private messages are read. */
const DATA = [
  /^\/api\/auth\/me$/,
  /^\/api\/hub\/export$/,
  /^\/api\/(admin|student)\/messages(\/.*)?$/,
  /^\/(data|keys|resources|subjects|papers)\.json$/,
  /^\/subjects\/[\w-]+\/(data|keys)\.json$/,
];
const matches = (list, path) => list.some((re) => re.test(path));

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
/* Signing out: forget everything kept here. */
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'clear') event.waitUntil(caches.delete(CACHE));
});

/* A copy served because the network was not there carries a header the page
   can read, so it can say that what is shown may be out of date. */
const offline = async (response) => {
  const headers = new Headers(response.headers);
  headers.set('X-Hub-Offline', '1');
  return new Response(await response.blob(), { status: response.status, statusText: response.statusText, headers });
};

const networkFirst = async (request, key) => {
  const cache = await caches.open(CACHE);
  try {
    const fresh = await fetch(request);
    if (fresh.ok) cache.put(key, fresh.clone());
    return fresh;
  } catch (error) {
    const kept = await cache.match(key);
    if (kept) return offline(kept);
    throw error;
  }
};

const cacheFirst = async (request) => {
  const cache = await caches.open(CACHE);
  const kept = await cache.match(request);
  if (kept) return kept;
  const fresh = await fetch(request);
  if (fresh.ok || fresh.type === 'opaque') cache.put(request, fresh.clone());
  return fresh;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const own = url.origin === self.location.origin;

  /* The mock oral rooms are pages of their own, not the hub: left to the
     browser, so one of them is never kept as the hub's offline shell. */
  if (request.mode === 'navigate' && own && url.pathname.startsWith('/mock-oral/')) return;
  if (request.mode === 'navigate' && own) {
    event.respondWith(networkFirst(request, SHELL));
    return;
  }
  if (own && matches(ASSET, url.pathname)) {
    event.respondWith(cacheFirst(request));
    return;
  }
  if (!own && FONT_HOSTS.has(url.hostname)) {
    event.respondWith(cacheFirst(request));
    return;
  }
  if (own && matches(DATA, url.pathname)) {
    event.respondWith(networkFirst(request, request));
  }
});
