const CACHE_PREFIX = 'plum-divination-v2-stable-';
const CACHE_NAME = 'plum-divination-v2-stable-xg005-corr09';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './assets/tortoise_shell_ink.webp',
  './assets/coin_front.png',
  './assets/coin_back.png',
  './vendor/react.production.min.js',
  './vendor/react-dom.production.min.js',
  './vendor/babel.min.js',
  './vendor/tailwindcss.js',
  './vendor/cnchar.min.js',
  './vendor/cnchar.trad.min.js',
  './vendor/unihan_strokes_supplement.js',
  './gua_data.js',
  './zhouyi_yao_ci.js',
  './shaoyong_plum.jpg',
  './邵康節.png'
];

// Install Event - Force fresh fetch of all V2 assets into versioned cache before skipWaiting
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.all(
        ASSETS.map((assetUrl) =>
          fetch(new Request(assetUrl, { cache: 'reload' })).then((res) => {
            if (!res || !res.ok) {
              throw new Error(`預快取資源失敗: ${assetUrl}`);
            }
            return cache.put(assetUrl, res);
          })
        )
      );
    }).then(() => self.skipWaiting())
  );
});

// Activate Event - Strictly clean up ONLY old V2 caches, never touching original V1 (plum-divination-v27) or other caches
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if ((key.startsWith(CACHE_PREFIX) || key.startsWith('plum-divination-xg004-')) && key !== CACHE_NAME) {
            return caches.delete(key);
          }
          return Promise.resolve();
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch Event - Strictly match ONLY from current CACHE_NAME; bypass MP4 and Gemini API
self.addEventListener('fetch', (e) => {
  if (!e.request.url.startsWith('http') || e.request.method !== 'GET') return;

  if (e.request.url.endsWith('.mp4') || e.request.url.includes('.mp4')) {
    e.respondWith(fetch(e.request));
    return;
  }

  if (e.request.url.includes('generativelanguage.googleapis.com')) {
    e.respondWith(fetch(e.request));
    return;
  }

  e.respondWith(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.match(e.request, { ignoreVary: true }).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }
        return cache.match(e.request.url, { ignoreVary: true }).then((byUrlResponse) => {
          if (byUrlResponse) {
            return byUrlResponse;
          }
          return fetch(e.request).then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200 && e.request.url.includes('fonts.gstatic.com')) {
              const responseToCache = networkResponse.clone();
              cache.put(e.request, responseToCache);
            }
            return networkResponse;
          }).catch(() => {
            if (e.request.mode === 'navigate') {
              return cache.match('./index.html');
            }
            return undefined;
          });
        });
      });
    })
  );
});
