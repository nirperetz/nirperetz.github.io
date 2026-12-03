// aninir service worker: makes the site installable and usable offline.
//
// - The home page and its thumbnails are cached at install, so the app opens offline.
// - Pages (navigations) are network-first, so a deploy shows up on the next launch;
//   offline they come from the cache.
// - Everything else is stale-while-revalidate: served from the cache instantly and
//   refreshed in the background, so each project works offline once it has been opened.
//
// Bump VERSION only to force-drop everything cached (e.g. after removing files).

const VERSION = 'v1';
const CACHE = `aninir-${VERSION}`;
const NAV_TIMEOUT_MS = 3000;

const PRECACHE = [
  '/',
  '/manifest.webmanifest',
  '/favicon.ico',
  '/style/stylesheet.css',
  '/js/jquery-1.js',
  '/js/theme.js',
  '/js/script.js',
  '/img/logo01.png',
  '/img/logo02.png',
  '/img/app/apple-touch-icon.png',
  '/img/app/icon-192.png',
  '/img/redundancy.png',
  '/img/banners.png',
  '/img/corridor.gif',
  '/img/cubism.png',
  '/img/sketches2.png',
  '/img/island.gif',
  '/img/panorama.png',
  '/img/dancer.gif',
  '/img/iMac-Flat-Mockup.jpg',
  '/img/table.png',
  '/img/thumbWalk.png',
  '/img/spotit.png',
  '/img/id.png',
];

// Cross-origin hosts whose responses are worth keeping offline (web fonts).
const CACHEABLE_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('aninir-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || request.headers.has('range')) return; // let media seeking hit the network

  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin && !CACHEABLE_HOSTS.has(url.hostname)) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(event, request));
  } else {
    event.respondWith(staleWhileRevalidate(event, request));
  }
});

async function networkFirst(event, request) {
  const cache = await caches.open(CACHE);
  const network = fetch(request).then((res) => {
    if (isCacheable(res)) event.waitUntil(cache.put(request, clean(res.clone())));
    return res;
  });
  network.catch(() => {}); // a late failure after the timeout is already handled below

  try {
    return await Promise.race([network, timeout(NAV_TIMEOUT_MS)]);
  } catch {
    // Slow or offline: answer from the cache, but still let a slow network win if nothing is cached.
    const cached = (await cache.match(request)) ?? (await cache.match(homeFor(request)));
    return cached ?? network;
  }
}

async function staleWhileRevalidate(event, request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  const network = fetch(request).then((res) => {
    if (isCacheable(res)) return cache.put(request, res.clone()).then(() => res);
    return res;
  });

  if (cached) {
    event.waitUntil(network.catch(() => {}));
    return cached;
  }
  return network;
}

function isCacheable(res) {
  return res.status === 200 || res.type === 'opaque';
}

// Safari refuses a redirected response for a navigation, so store a plain copy.
function clean(res) {
  if (!res.redirected) return res;
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: res.headers });
}

// The project pages link home as "index.html"; offline, that is the cached "/".
function homeFor(request) {
  const { pathname } = new URL(request.url);
  return pathname.endsWith('/index.html') ? pathname.slice(0, -'index.html'.length) : '/';
}

function timeout(ms) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms));
}
