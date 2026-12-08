var CACHE_NAME = 'hk-staycation-v3';

var PRECACHE_URLS = [
  './',
  './index.html',
  './discovery-bay.html',
  './manifest.webmanifest',
  './assets/shared.css',
  './assets/index.css',
  './assets/discovery-bay.css',
  './assets/shared.js',
  './assets/index.js',
  './assets/discovery-bay.js',
  './assets/icon.svg',
  './assets/icon-192.png',
  './photos/01-auberge.webp',
  './photos/02-context-db-north-plaza.webp',
  './photos/03-white-chapel.webp',
  './photos/03b-love-lock-promenade.webp',
  './photos/04-tai-pak-playground.webp',
  './photos/04b-tai-pak-beach.webp',
  './photos/05-sam-pak-wan.webp',
  './photos/06-db-plaza.webp',
  './photos/06b-ddeck-pizzaexpress.webp',
  './photos/07-db-ice-rink.webp',
  './photos/08-hkdl-main-street.webp',
  './photos/09-frozen-ever-after.webp',
  './photos/10-db-north-clock-tower.webp',
  './photos/11-db-lookout-panorama.webp',
  './photos/12-db-shaded-tree-path.webp',
  './photos/13-db-plaza-indoor.webp',
  './photos/14-auberge-lobby.webp',
  './photos/15-peng-chau-kaito.webp'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(PRECACHE_URLS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (key) {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
          return Promise.resolve();
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  var isHtml = req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/');

  if (isHtml) {
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(req, copy);
          });
        }
        return res;
      }).catch(function () {
        return caches.match(req).then(function (cached) {
          return cached || caches.match('./discovery-bay.html') || caches.match('./index.html');
        });
      })
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(function (cached) {
      if (cached) return cached;
      return fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(req, copy);
          });
        }
        return res;
      });
    })
  );
});
