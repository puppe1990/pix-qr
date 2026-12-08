const CACHE = 'pix-qr-auth-v11';
const PRECACHE = [
  '/assets/tokens.css',
  '/assets/app.css',
  '/assets/charge-ticket.css',
  '/lib/pix-key.js',
  '/lib/pix-payload.js',
  '/lib/export-gradient.js',
  '/lib/receipt-export.js',
  '/lib/save-png.js',
  '/lib/pwa.js',
  '/script.js',
  '/favicon.svg',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
  '/fonts/ibm-plex-sans-400.woff2',
  '/fonts/ibm-plex-sans-500.woff2',
  '/fonts/ibm-plex-mono-400.woff2',
  '/fonts/instrument-serif-400.woff2',
  'https://cdn.jsdelivr.net/npm/qrcode/build/qrcode.min.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') {
    return;
  }

  if (!request.url.startsWith('http')) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request));
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) {
        return cached;
      }

      return fetch(request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
