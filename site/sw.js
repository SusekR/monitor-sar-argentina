// Lets the Monitor open with no signal (issue 14). Everything of the page's
// own is asked for from the network first, so a working connection always
// gets the newest page and Snapshot; when the network fails or takes too
// long, the copy saved on the phone is used instead. Saved Snapshots are
// marked with a header so the page can say it is showing saved data.
// Map images from other sites (base map, CONAE, Copernicus, IGN) are not
// saved; the page says when they cannot load.

const CACHE = 'monitor-sar-v1';
const NETWORK_WAIT_MS = 4000;
const SAVED_HEADER = 'x-monitor-guardado';

const APP_FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'styles.css',
  'app.js',
  'map.js',
  'detail.js',
  'notices-view.js',
  'lib/age.js',
  'lib/chart.js',
  'lib/corridor.js',
  'lib/forecast-html.js',
  'lib/forecast.js',
  'lib/format.js',
  'lib/html.js',
  'lib/icons.js',
  'lib/ign.js',
  'lib/names.js',
  'lib/notices.js',
  'lib/rain.js',
  'lib/ranking.js',
  'lib/renabap.js',
  'lib/status.js',
  'lib/trend-html.js',
  'lib/trend.js',
  'vendor/leaflet/leaflet.js',
  'vendor/leaflet/leaflet.css',
  'vendor/leaflet/images/layers.png',
  'vendor/leaflet/images/layers-2x.png',
];

const scope = () => self.registration.scope;

// 'snapshot', 'page' (any other file of the Monitor's own) or null (leave alone).
function kindOf(url) {
  const { origin, pathname } = new URL(url);
  const base = new URL(scope());
  if (origin !== base.origin || !pathname.startsWith(base.pathname)) return null;
  return pathname.slice(base.pathname.length) === 'data/snapshot.json' ? 'snapshot' : 'page';
}

self.offline = { APP_FILES, kindOf };

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then(async (cache) => {
        await cache.addAll(APP_FILES.map((path) => new Request(new URL(path, scope()), { cache: 'reload' })));
        // The Snapshot too, so one visit is enough to open without signal.
        await cache.add(new Request(new URL('data/snapshot.json', scope()), { cache: 'reload' })).catch(() => {});
      })
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

async function fromNetworkFirst(request, kind) {
  const cache = await caches.open(CACHE);
  // The Snapshot is asked for with a ?t= to get past caches; it is saved
  // under its plain address.
  const key = kind === 'snapshot' ? new URL('data/snapshot.json', scope()).href : request;
  try {
    const response = await Promise.race([
      fetch(request),
      new Promise((_, reject) => setTimeout(() => reject(new Error('sin respuesta')), NETWORK_WAIT_MS)),
    ]);
    if (response.ok) await cache.put(key, response.clone());
    return response;
  } catch (error) {
    const saved = await cache.match(key, { ignoreSearch: kind === 'page' });
    if (!saved) throw error;
    if (kind !== 'snapshot') return saved;
    const headers = new Headers(saved.headers);
    headers.set(SAVED_HEADER, '1');
    return new Response(await saved.blob(), { status: saved.status, headers });
  }
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const kind = kindOf(event.request.url);
  if (!kind) return;
  event.respondWith(fromNetworkFirst(event.request, kind));
});
