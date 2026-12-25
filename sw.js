/* =================================================================
   vhf Dental Selector — V3.1 — Service worker (mode hors ligne)
   Stratégie "réseau d'abord" : on essaie toujours la version en ligne
   (pour avoir les catalogues à jour) et on se rabat sur le cache
   si le réseau est indisponible.
   ================================================================= */

// Changer ce nom à chaque nouvelle version pour forcer la mise à jour du cache
const CACHE_NAME = 'vhf-v38';

// Fichiers mis en cache dès l'installation
const APP_FILES = [
  './',
  './index.html',
  './styles.css',
  './liquid.css',
  './app.js',
  './machines.json',
  './parts.json',
  './tools.json',
  './photos/E3.webp',
  './photos/E4.webp',
  './photos/E5.webp',
  './photos/K5-plus.webp',
  './photos/N4-plus.webp',
  './photos/R5.webp',
  './photos/S5.webp',
  './icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png',
  './manifest.webmanifest'
];

// Installation : on télécharge les fichiers de l'application
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(APP_FILES))
  );
  self.skipWaiting();
});

// Activation : on supprime les anciens caches (V2.x)
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))
    )
  );
  self.clients.claim();
});

// Requêtes : réseau d'abord, cache en secours
self.addEventListener('fetch', event => {
  const request = event.request;

  // On ne gère que les lectures (GET) sur notre propre site
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;

  event.respondWith(
    fetch(request)
      .then(response => {
        // On garde une copie fraîche dans le cache
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        return response;
      })
      .catch(() => caches.match(request, { ignoreSearch: true }))
  );
});
