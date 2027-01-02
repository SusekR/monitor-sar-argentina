// Lets the page open without signal (ADR 0002). It keeps a copy of each file of the page and
// uses it only when the network fails or takes too long, so a new version is seen at once.
// The Snapshot is not kept here but by the page itself (lib/load.js), which says how old it is.

const CACHE = 'monitor-sar-page';
const PATIENCE_MS = 4000;
// After one failure the rest of the page comes from the copy, without waiting for each file.
const REST_MS = 30_000;

// Every file the page needs; test/offline.test.js checks that none is missing.
const FILES = [
  './',
  'app.js',
  'emblema-enlace.png',
  'icono-180.png',
  'icono-pestana.png',
  'logo-sar.png',
  'map.js',
  'map/map.json',
  'motion.js',
  'sources.js',
  'styles.css',
  'lib/age.js',
  'lib/chart.js',
  'lib/evacuation.js',
  'lib/filter.js',
  'lib/focus.js',
  'lib/format.js',
  'lib/gauge.js',
  'lib/groups.js',
  'lib/icons.js',
  'lib/links.js',
  'lib/load.js',
  'lib/names.js',
  'lib/notice.js',
  'lib/outlook.js',
  'lib/places.js',
  'lib/prefectura.js',
  'lib/ranking.js',
  'lib/status.js',
  'lib/trend.js',
  'vendor/daisyui.css',
  'vendor/inter.woff2',
  'vendor/leaflet.css',
  'vendor/leaflet.js',
  'vendor/motion-mini.js',
];

let restUntil = 0;

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'no-cache' })))),
  );
});

self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.endsWith('/data/snapshot.json')) return;
  event.respondWith(answer(event));
});

async function answer(event) {
  const { request } = event;
  const cache = await caches.open(CACHE);
  const key = request.mode === 'navigate' ? './' : request;
  const saved = await cache.match(key, { ignoreSearch: true });

  const fresh = fetch(request).then((response) => {
    if (response.ok) event.waitUntil(cache.put(key, response.clone()).catch(() => {}));
    return response;
  });
  if (!saved) return fresh;
  // Late or failed, the network still leaves its copy for the next time.
  event.waitUntil(fresh.catch(() => {}));
  if (Date.now() < restUntil) return saved;

  let timer;
  const late = new Promise((resolve) => (timer = setTimeout(resolve, PATIENCE_MS)));
  const response = await Promise.race([fresh.catch(() => null), late]);
  clearTimeout(timer);
  if (response?.ok) return response;
  restUntil = Date.now() + REST_MS;
  return saved;
}
