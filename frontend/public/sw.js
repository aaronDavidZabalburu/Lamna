/* ==========================================================================
   Lamna AI v2 — Service Worker minimalista y seguro
   - Nunca cachea /api/**, /oauth2/** ni /login/** (ni métodos != GET)
   - Network-first para navegación HTML
   - Cache-first para assets estáticos (/assets/ e /icons/)
   ========================================================================== */

const CACHE_NAME = 'lamna-static-v4';

const PRECACHE_URLS = [
  '/manifest.json',
  '/favicon.svg?v=4',
  '/icons/logo-movil.svg?v=4',
  '/icons/logo-transparente.svg?v=4',
  '/icons/icon-192.png?v=4',
  '/icons/icon-512.png?v=4',
  '/icons/apple-touch-icon.png?v=4',
];

const EXCLUDED_PREFIXES = ['/api/', '/oauth2/', '/login'];
const STATIC_CACHE_PREFIXES = ['/assets/', '/icons/'];

function isExcludedPath(pathname) {
  return (
    pathname === '/api' ||
    pathname === '/oauth2' ||
    pathname === '/login' ||
    EXCLUDED_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  );
}

function isStaticAsset(pathname) {
  return (
    STATIC_CACHE_PREFIXES.some((prefix) => pathname.startsWith(prefix)) ||
    pathname === '/favicon.svg?v=4' ||
    pathname === '/manifest.json'
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);

  // Solo gestionar peticiones del mismo origen
  if (url.origin !== self.location.origin) {
    return;
  }

  // Nunca interceptar ni cachear rutas privadas, APIs ni autenticación OAuth2
  if (isExcludedPath(url.pathname)) {
    return;
  }

  // Navegación HTML -> Network-first con fallback a caché solo si existe
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('/index.html').then((res) => res || Response.error())),
    );
    return;
  }

  // Assets estáticos (/assets/, /icons/, favicon, manifest) -> Cache-first
  if (isStaticAsset(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) {
          return cached;
        }
        return fetch(request).then((networkResponse) => {
          if (networkResponse && networkResponse.ok && networkResponse.type === 'basic') {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
          }
          return networkResponse;
        });
      }),
    );
  }
});
