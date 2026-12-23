/* Carnet de beats - Copyright (c) 2026 Pace Gregory. Tous droits réservés. */
'use strict';

const CACHE = 'carnetbeats-v5';
const FILES = ['./', 'index.html', 'app.css', 'app.js', 'midi.js', 'pwa.js', 'cloud.js', 'lame.min.js',
    'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
    event.waitUntil(caches.keys()
        .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
        .then(() => self.clients.claim())); 
});

// réseau d'abord (les mises à jour arrivent), cache si hors ligne
self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET' || !event.request.url.startsWith(self.location.origin)
        || new URL(event.request.url).pathname.startsWith('/dav')) {
        return;
    }
    event.respondWith(fetch(event.request)
        .then((response) => {
            if (response.ok) {
                const copy = response.clone();
                caches.open(CACHE).then((cache) => cache.put(event.request, copy));
            }
            return response;
        })
        .catch(() => caches.match(event.request, { ignoreSearch: true })));
});
