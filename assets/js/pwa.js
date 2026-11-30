// ONETORIA PWA — 서비스워커 등록 · 앱 설치 · 일일 미션 웹 푸시 구독
// 사용법: 페이지 하단에 <script type="module" src="./assets/js/pwa.js"></script>
//   - [data-pwa-install] 요소 클릭 → 앱 설치 (안드로이드/PC: 설치 창, iOS: 홈 화면 추가 안내)
//   - [data-push-enable] 요소 클릭 → 미션 알림 켜기
//   - window.OnetoriaPWA 로 상태 조회, "onetoria:pwa" 이벤트로 상태 변경 알림

const INSTALL_DISMISS_KEY = "onetoria_pwa_install_dismissed_at";
const INSTALL_DISMISS_DAYS = 7;
const PUSH_FN = "/.netlify/functions";

const ua = navigator.userAgent || "";
const isIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isInAppBrowser = /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\//i.test(ua);

let deferredPrompt = null;
let swRegistration = null;

const state = {
  installed: false,
  canPrompt: false,
  ios: isIOS,
  pushSupported: "serviceWorker" in navigator && "PushManager" in window && "Notification" in window,
  pushPermission: "Notification" in window ? Notification.permission : "unsupported",
  pushSubscribed: false
};

function isStandalone() {
  return window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

function emit() {
  state.installed = isStandalone() || state.installed;
  state.canPrompt = !!deferredPrompt;
  state.pushPermission = "Notification" in window ? Notification.permission : "unsupported";
  document.documentElement.classList.toggle("pwa-standalone", isStandalone());
  window.dispatchEvent(new CustomEvent("onetoria:pwa", { detail: { ...state } }));
  syncButtons();
}

function toast(msg) {
  const el = document.getElementById("toast");
  if (el) {
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("show"), 3600);
  } else {
    console.info("[ONETORIA]", msg);
  }
}

/* ---------------- Service Worker ---------------- */
async function registerSW() {
  if (!("serviceWorker" in navigator)) return null;
  try {
    swRegistration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    navigator.serviceWorker.addEventListener("message", (e) => {
      if (e.data?.type === "PUSH_RESUBSCRIBE") subscribePush({ silent: true });
    });
    return swRegistration;
  } catch (err) {
    console.warn("SW register failed", err);
    return null;
  }
}

/* ---------------- Install ---------------- */
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPrompt = e;
  emit();
  maybeShowInstallFab();
});

window.addEventListener("appinstalled", () => {
  deferredPrompt = null;
  state.installed = true;
  hideInstallFab();
  toast("🎉 ONETORIA 앱이 설치되었습니다! 홈 화면에서 바로 실행하세요.");
  emit();
});

async function install() {
  if (isStandalone()) {
    toast("✅ 이미 앱으로 실행 중입니다.");
    return "installed";
  }
  if (deferredPrompt) {
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    deferredPrompt = null;
    emit();
    if (outcome === "accepted") hideInstallFab();
    return outcome;
  }
  openGuideSheet();
  return "guide";
}

function dismissedRecently() {
  try {
    const at = Number(localStorage.getItem(INSTALL_DISMISS_KEY) || 0);
    return at && Date.now() - at < INSTALL_DISMISS_DAYS * 86400000;
  } catch (_) {
    return false;
  }
}

function maybeShowInstallFab() {
  if (isStandalone() || dismissedRecently()) return;
  if (!deferredPrompt && !isIOS) return; // 설치 불가 브라우저에서는 띄우지 않음
  if (document.getElementById("pwaInstallFab")) return;
  const fab = document.createElement("div");
  fab.id = "pwaInstallFab";
  fab.className = "pwa-fab";
  fab.setAttribute("role", "dialog");
  fab.setAttribute("aria-label", "ONETORIA 앱 설치");
  fab.innerHTML = `
    <img src="/assets/icons/icon-192.png" alt="" class="pwa-fab-icon" />
    <div class="pwa-fab-text">
      <strong>ONETORIA 앱 설치</strong>
      <span>홈 화면에서 바로 실행 · 매일 미션 알림</span>
    </div>
    <button type="button" class="btn btn-gold btn-sm" data-pwa-install>설치</button>
    <button type="button" class="pwa-fab-close" aria-label="닫기">✕</button>`;
  document.body.appendChild(fab);
  fab.querySelector(".pwa-fab-close").addEventListener("click", () => {
    try { localStorage.setItem(INSTALL_DISMISS_KEY, String(Date.now())); } catch (_) { /* ignore */ }
    hideInstallFab();
  });
  requestAnimationFrame(() => fab.classList.add("show"));
}

function hideInstallFab() {
  document.getElementById("pwaInstallFab")?.remove();
}

function openGuideSheet(kind = "install") {
  document.getElementById("pwaGuideSheet")?.remove();
  const sheet = document.createElement("div");
  sheet.id = "pwaGuideSheet";
  sheet.className = "pwa-sheet-backdrop";
  let body;
  if (isInAppBrowser) {
    body = `<p>카카오톡·네이버·인스타그램 앱 안의 브라우저에서는 설치와 알림이 지원되지 않습니다.</p>
      <ol><li>오른쪽 위 <strong>⋮ / 공유</strong> 메뉴를 누르고</li><li><strong>다른 브라우저로 열기</strong> (Safari 또는 Chrome)를 선택한 뒤</li><li>다시 <strong>앱 설치</strong>를 눌러 주세요.</li></ol>`;
  } else if (isIOS) {
    body = `<p>iPhone · iPad 는 Safari 에서 홈 화면에 추가하면 앱처럼 실행${kind === "push" ? "되고 <strong>미션 알림을 받을 수 있습니다</strong> (iOS 16.4 이상)" : "됩니다"}.</p>
      <ol><li>Safari 아래쪽(또는 위쪽) <strong>공유 버튼 <span class="pwa-ios-share">⬆︎</span></strong> 누르기</li><li><strong>홈 화면에 추가</strong> 선택</li><li>오른쪽 위 <strong>추가</strong> → 홈 화면의 ONETORIA 아이콘으로 실행</li>${kind === "push" ? "<li>앱에서 <strong>🔔 미션 알림 켜기</strong>를 다시 누르기</li>" : ""}</ol>`;
  } else {
    body = `<p>이 브라우저에서는 자동 설치 창이 아직 준비되지 않았습니다.</p>
      <ol><li>Chrome · Edge · 삼성 인터넷의 <strong>⋮ 메뉴</strong>를 열고</li><li><strong>앱 설치</strong> 또는 <strong>홈 화면에 추가</strong>를 선택하세요.</li><li>주소창 오른쪽의 <strong>설치 아이콘(⊕)</strong>을 눌러도 됩니다.</li></ol>`;
  }
  sheet.innerHTML = `
    <div class="pwa-sheet" role="dialog" aria-modal="true" aria-labelledby="pwaSheetTitle">
      <div class="pwa-sheet-head">
        <img src="/assets/icons/icon-192.png" alt="" />
        <div><strong id="pwaSheetTitle">${kind === "push" ? "미션 알림을 받으려면 앱으로 설치하세요" : "ONETORIA 앱 설치 방법"}</strong><span>onetoria.netlify.app</span></div>
      </div>
      <div class="pwa-sheet-body">${body}</div>
      <button type="button" class="btn btn-gold" style="width:100%;" data-close>확인</button>
    </div>`;
  document.body.appendChild(sheet);
  const close = () => sheet.remove();
  sheet.addEventListener("click", (e) => { if (e.target === sheet || e.target.closest("[data-close]")) close(); });
}

/* ---------------- Web Push ---------------- */
function urlBase64ToUint8Array(base64) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

async function getAccessToken() {
  try {
    const { supabase } = await import("./supabase-init.js");
    if (!supabase) return "";
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || "";
  } catch (_) {
    return "";
  }
}

async function refreshPushState() {
  if (!state.pushSupported) return;
  const reg = swRegistration || (await navigator.serviceWorker.getRegistration("/"));
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  state.pushSubscribed = !!sub && Notification.permission === "granted";
  emit();
}

async function subscribePush({ silent = false } = {}) {
  if (!state.pushSupported) {
    if (isIOS && !isStandalone()) {
      openGuideSheet("push");
    } else if (!silent) {
      toast("이 브라우저는 알림을 지원하지 않습니다. Chrome · Edge · Safari(iOS 16.4+)를 이용해 주세요.");
    }
    return { ok: false, error: "UNSUPPORTED" };
  }
  if (isIOS && !isStandalone()) {
    if (!silent) openGuideSheet("push");
    return { ok: false, error: "IOS_NEEDS_INSTALL" };
  }

  const token = await getAccessToken();
  if (!token) {
    if (!silent) {
      toast("🔐 로그인 후 미션 알림을 켤 수 있습니다.");
      document.getElementById("authOpenBtn")?.click();
    }
    return { ok: false, error: "AUTH_REQUIRED" };
  }

  let permission = Notification.permission;
  if (permission === "default" && !silent) permission = await Notification.requestPermission();
  if (permission !== "granted") {
    if (!silent) {
      toast(permission === "denied"
        ? "🔕 알림이 차단되어 있습니다. 주소창의 🔒(사이트 설정)에서 알림을 '허용'으로 바꿔 주세요."
        : "알림 권한이 필요합니다.");
    }
    emit();
    return { ok: false, error: "PERMISSION_" + permission.toUpperCase() };
  }

  try {
    const reg = swRegistration || (await registerSW()) || (await navigator.serviceWorker.ready);
    const cfg = await fetch(`${PUSH_FN}/push-config`).then((r) => r.json());
    if (!cfg?.publicKey) throw new Error(cfg?.error || "VAPID 공개키가 서버에 설정되지 않았습니다.");

    let sub = await reg.pushManager.getSubscription();
    const appKey = urlBase64ToUint8Array(cfg.publicKey);
    if (sub && sub.options?.applicationServerKey) {
      const cur = new Uint8Array(sub.options.applicationServerKey);
      if (cur.length !== appKey.length || cur.some((b, i) => b !== appKey[i])) {
        await sub.unsubscribe();
        sub = null;
      }
    }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: appKey });

    const res = await fetch(`${PUSH_FN}/push-subscribe`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ subscription: sub.toJSON(), welcome: !silent })
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok || !out.ok) throw new Error(out.error || `HTTP ${res.status}`);

    state.pushSubscribed = true;
    emit();
    if (!silent) toast("🔔 미션 알림이 켜졌습니다! 확인 알림을 보냈어요.");
    return { ok: true };
  } catch (err) {
    if (!silent) toast(`알림 설정 실패: ${err.message || err}`);
    return { ok: false, error: String(err.message || err) };
  }
}

async function unsubscribePush() {
  try {
    const reg = swRegistration || (await navigator.serviceWorker.getRegistration("/"));
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    if (sub) {
      const token = await getAccessToken();
      await fetch(`${PUSH_FN}/push-subscribe`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ endpoint: sub.endpoint })
      }).catch(() => {});
      await sub.unsubscribe();
    }
    state.pushSubscribed = false;
    emit();
    toast("🔕 미션 알림을 껐습니다.");
  } catch (err) {
    toast(`알림 해제 실패: ${err.message || err}`);
  }
}

/* ---------------- Buttons ---------------- */
function syncButtons() {
  document.querySelectorAll("[data-pwa-install]").forEach((b) => {
    if (b.closest("#pwaInstallFab")) return;
    if (isStandalone() || state.installed) {
      b.textContent = b.dataset.installedLabel || "✅ 앱 설치됨";
      b.disabled = true;
    }
  });
  document.querySelectorAll("[data-push-enable]").forEach((b) => {
    if (state.pushSubscribed) {
      b.textContent = b.dataset.onLabel || "🔔 미션 알림 켜짐 (끄기)";
      b.dataset.pushOn = "1";
    } else {
      b.textContent = b.dataset.offLabel || "🔔 미션 알림 켜기";
      b.dataset.pushOn = "";
    }
  });
}

document.addEventListener("click", (e) => {
  const inst = e.target.closest("[data-pwa-install]");
  if (inst && !inst.disabled) {
    e.preventDefault();
    install();
    return;
  }
  const push = e.target.closest("[data-push-enable]");
  if (push) {
    e.preventDefault();
    if (push.dataset.pushOn) unsubscribePush();
    else subscribePush();
  }
});

window.OnetoriaPWA = {
  get state() { return { ...state, installed: isStandalone() || state.installed, canPrompt: !!deferredPrompt }; },
  install,
  enablePush: () => subscribePush(),
  disablePush: unsubscribePush,
  showInstallGuide: () => openGuideSheet("install"),
  sync: syncButtons
};

/* ---------------- Boot ---------------- */
(async () => {
  await registerSW();
  await refreshPushState();
  emit();
  // iOS 는 beforeinstallprompt 가 없으므로 방문 3초 후 안내 배너 표시
  if (isIOS && !isStandalone()) setTimeout(maybeShowInstallFab, 3000);
  // 이미 알림을 허용한 사용자는 로그인 상태에서 구독을 조용히 최신화 (서버 기록 유지)
  if (state.pushSupported && Notification.permission === "granted" && !state.pushSubscribed) {
    subscribePush({ silent: true });
  }
})();
