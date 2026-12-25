'use strict';

const CACHE = 'morse-trainer-v11';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './js/data.js',
  './js/core.js',
  './js/storage.js',
  './js/audio.js',
  './js/ui.js',
  './js/modes/alphabet.js',
  './js/modes/learn-listen.js',
  './js/modes/learn-icr.js',
  './js/modes/learn-headcopy.js',
  './js/modes/learn-read.js',
  './js/modes/learn-copy.js',
  './js/modes/learn-confusables.js',
  './js/modes/learn-words.js',
  './js/modes/learn-qso.js',
  './js/modes/learn-daily.js',
  './js/modes/learn.js',
  './js/modes/keyer.js',
  './js/modes/translator.js',
  './js/modes/progress.js',
  './js/modes/settings.js',
  './js/pwa.js',
  './js/app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, clone));
        }
        return res;
      });
    })
  );
});
