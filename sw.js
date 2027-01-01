// TabiNote Service Worker — Network-First Auto-Update (for iOS Home Screen PWA) + Offline Fallback
const CACHE_NAME = 'tabinote-pwa-v58';
const STATIC_ASSETS = [
  './',
  './index.html',
  './tailwind.css',
  './styles.css',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './js/icons.js',
  './js/countries.js',
  './js/app.js',
  './js/data.js',
  './js/api.js',
  './js/collab.js',
  './js/print.js',
  './js/firebase-config.js',
  './js/firebase-cloud.js',
  './templates/itinerary-import-template.csv'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        STATIC_ASSETS.map((url) =>
          fetch(new Request(url, { cache: 'reload' }))
            .then((res) => (res.ok ? cache.put(url, res) : null))
            .catch(() => null)
        )
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Allow app UI to request immediate activation
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const accept = request.headers.get('accept') || '';
  if (accept.includes('text/event-stream')) return;

  const url = new URL(request.url);
  if (
    url.hostname.endsWith('firebasedatabase.app') ||
    url.hostname.endsWith('firebaseio.com') ||
    url.hostname.endsWith('firestore.googleapis.com') ||
    url.hostname.endsWith('firebasestorage.googleapis.com') ||
    url.hostname.endsWith('cloudfunctions.net') ||
    url.hostname.endsWith('run.app') ||
    url.hostname.endsWith('identitytoolkit.googleapis.com') ||
    url.hostname.endsWith('securetoken.googleapis.com') ||
    url.hostname.endsWith('supabase.co')
  ) {
    return;
  }

  const isSameOrigin = url.origin === self.location.origin;

  // Network-first for both same-origin app shell and external APIs:
  // Always pulls newest GitHub Pages release when online; falls back to cache when offline.
  event.respondWith(
    fetch(isSameOrigin ? new Request(request, { cache: 'no-cache' }) : request)
      .then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return res;
      })
      .catch(() => caches.match(request).then((cached) => cached || (request.mode === 'navigate' ? caches.match('./index.html') : undefined)))
  );
});
