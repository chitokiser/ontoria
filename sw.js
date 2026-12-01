/* ONETORIA Service Worker — PWA 설치 · 오프라인 대비 · 일일 미션 웹 푸시 */
const VERSION = "onetoria-v3";
const SHELL_CACHE = `${VERSION}-shell`;
const RUNTIME_CACHE = `${VERSION}-runtime`;

const SHELL_FILES = [
  "/",
  "/index.html",
  "/games.html",
  "/tournaments.html",
  "/mypage.html",
  "/offline.html",
  "/assets/css/style.css",
  "/assets/css/onut-bank-dashboard.css",
  "/assets/js/onut-bank-dashboard.js",
  "/assets/js/pwa.js",
  "/assets/icons/icon-192.png",
  "/assets/icons/icon-512.png",
  "/manifest.webmanifest"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) => Promise.allSettled(SHELL_FILES.map((url) => cache.add(new Request(url, { cache: "reload" })))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // 같은 사이트만 처리 (Supabase · RPC · CDN · 지갑 등은 항상 네트워크)
  if (url.origin !== self.location.origin) return;
  // Netlify 함수, 게임 에셋(용량 큼)은 캐시하지 않음
  if (url.pathname.startsWith("/.netlify/") || url.pathname.startsWith("/assets/games/") || url.pathname.startsWith("/games/") || url.pathname.startsWith("/billiards-game/")) return;

  // 페이지: 네트워크 우선 → 실패 시 캐시 → 오프라인 페이지
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(RUNTIME_CACHE).then((c) => c.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(async () => (await caches.match(req, { ignoreSearch: true })) || (await caches.match("/offline.html")))
    );
    return;
  }

  // CSS / JS: 네트워크 우선 (배포 즉시 최신 코드), 오프라인일 때만 캐시
  if (/\.(css|js|mjs|webmanifest)$/i.test(url.pathname)) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(RUNTIME_CACHE).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // 이미지 / 아이콘 / 폰트: 캐시 우선, 뒤에서 갱신
  if (/\.(png|jpg|jpeg|webp|svg|gif|woff2?)$/i.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const network = fetch(req)
          .then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(RUNTIME_CACHE).then((c) => c.put(req, copy)).catch(() => {});
            }
            return res;
          })
          .catch(() => cached);
        return cached || network;
      })
    );
  }
});

/* ---------------- Web Push ---------------- */
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (_) {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "ONETORIA 오늘의 미션";
  const options = {
    body: data.body || "오늘의 미션을 완료하고 GP · EXP 보상을 받으세요!",
    icon: "/assets/icons/icon-192.png",
    badge: "/assets/icons/badge-96.png",
    tag: data.tag || "onetoria-daily-mission",
    renotify: true,
    data: { url: data.url || "/mypage.html#dailyMissionCard" },
    actions: [{ action: "open", title: "미션 보기" }]
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/mypage.html#dailyMissionCard", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if (new URL(w.url).origin === self.location.origin && "focus" in w) {
          w.navigate(target).catch(() => {});
          return w.focus();
        }
      }
      return self.clients.openWindow(target);
    })
  );
});

// 브라우저가 구독을 갱신한 경우 서버에 새 구독을 다시 등록하도록 열린 페이지에 알림
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then((wins) => wins.forEach((w) => w.postMessage({ type: "PUSH_RESUBSCRIBE" })))
  );
});
