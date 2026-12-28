const CACHE_NAME = 'my-vocab-pwa-v3';
const NAV_TIMEOUT_MS = 1000;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

function isImmutableStaticAsset(url) {
  return (
    url.pathname.includes('/_expo/static/') ||
    /\.(?:js|css|woff2?|ttf|otf|png|jpg|jpeg|svg|ico|webp)$/i.test(url.pathname)
  );
}

function fetchWithTimeout(request, timeoutMs) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), timeoutMs);
    fetch(request)
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

function saveToCache(request, response) {
  if (response && response.status === 200 && response.type === 'basic') {
    const clone = response.clone();
    caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
  }
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // 1) 정적 해시 에셋(JS/CSS/폰트/아이콘): Cache-First + 백그라운드 갱신 (0ms 즉시 로드)
  if (event.request.mode !== 'navigate' && isImmutableStaticAsset(url)) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        const networkFetch = fetch(event.request)
          .then((res) => {
            saveToCache(event.request, res);
            return res;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
    return;
  }

  // 2) HTML 진입 문서: 1초 타임아웃 Network-First + 캐시 폴백 (구 HTML/신 JS 불일치 방지 + 빠른 부팅)
  event.respondWith(
    fetchWithTimeout(event.request, NAV_TIMEOUT_MS)
      .then((response) => {
        saveToCache(event.request, response);
        return response;
      })
      .catch(() =>
        caches.match(event.request).then((cached) => {
          if (cached) {
            // 백그라운드에서 최신 HTML 조용히 갱신
            fetch(event.request)
              .then((fresh) => saveToCache(event.request, fresh))
              .catch(() => {});
            return cached;
          }
          return fetch(event.request);
        })
      )
  );
});
