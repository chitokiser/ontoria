// ============================================================
// 🔔 통합 글로벌 알림 (Single-Slot Priority Queue) & 스텝형 가이드 모달 (Global Notify · v0.448)
//  A. 단일 슬롯 우선순위 큐 (최대 1개만 노출, 다중 스택 금지):
//     - 우선순위: error(4) > warning(3) > success(2) > info(1)
//     - 동일 메시지 연속 발생 시 ×N 카운트 배지로 병합 (중복 적재 방지)
//     - 최소 노출 시간 1.6초 보장 + 상위 우선순위 진입 시 즉시 교체
//     - 4종 통일 디자인 시스템 테마: info(시안), success(에메랄드/골드), warning(앰버), error(크림슨)
//  B. 모바일 최적화 스텝형 튜토리얼/안내 모달 (openStepGuideModal):
//     - 하단 액션 버튼 최대 1개(다음 1/N · 확인), '다시 보지 않기'는 체크박스로 분리
//     - 최소 터치 높이 46px · 배경 터치(Backdrop Tap) 닫기 지원
// ============================================================

const PRIORITY = { error: 4, warning: 3, success: 2, info: 1 };
const MIN_DISPLAY_MS = 1600;
const MAX_QUEUE_SIZE = 12;

const THEME_META = {
  info:    { icon: "ℹ️", label: "안내" },
  success: { icon: "✅", label: "완료" },
  warning: { icon: "⚠️", label: "주의" },
  error:   { icon: "⛔", label: "오류" }
};

export function normalizeNotifyType(rawType, msg = "") {
  const t = String(rawType || "").toLowerCase();
  if (t === "err" || t === "error" || t === "danger") return "error";
  if (t === "warn" || t === "warning") return "warning";
  if (t === "ok" || t === "success" || t === "reward") return "success";
  if (t === "info") return "info";

  const s = String(msg || "");
  if (/[⛔❌]/.test(s) || /(연결 끊김|오류|실패|불가|거부|차단|권한이 없)/.test(s)) return "error";
  if (/[⚠️🔒⏳]/.test(s) || /(부족|주의|경보|위험|필요|대기|쿨다운|초과|없습니다)/.test(s)) return "warning";
  if (/[✅🎉🎁💰💸👑🎆🏆]/.test(s) || /(완료|성공|획득|구매|수령|저장|장착|승선|점령|달성|보상)/.test(s)) return "success";
  return "info";
}

function stripLeadingDuplicateIcon(msg) {
  return String(msg || "").trim();
}

export function initGlobalNotify() {
  if (window.__mwGlobalNotify) return window.__mwGlobalNotify;

  // 1) 통일 디자인 시스템 CSS 주입
  if (!document.getElementById("mwGlobalNotifyStyles")) {
    const st = document.createElement("style");
    st.id = "mwGlobalNotifyStyles";
    st.textContent = `
      #mwGlobalNotifyBanner {
        position: fixed;
        top: calc(12px + env(safe-area-inset-top));
        left: 50%;
        transform: translateX(-50%) translateY(-16px);
        z-index: 99999;
        width: min(460px, calc(100vw - 24px));
        min-height: 44px;
        padding: 10px 14px;
        border-radius: 12px;
        display: flex;
        align-items: center;
        gap: 10px;
        font-family: "Noto Sans KR", sans-serif;
        font-size: 12.5px;
        font-weight: 800;
        line-height: 1.4;
        letter-spacing: -0.15px;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.62);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        opacity: 0;
        pointer-events: none;
        cursor: pointer;
        transition: opacity 0.2s ease, transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
        border: 1px solid rgba(56, 189, 248, 0.45);
        border-left-width: 4px;
        background: rgba(12, 24, 44, 0.95);
        color: #e0f2fe;
      }
      #mwGlobalNotifyBanner.show {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
        pointer-events: auto;
      }
      #mwGlobalNotifyBanner.type-info {
        background: rgba(12, 26, 48, 0.95);
        border-color: rgba(56, 189, 248, 0.48);
        border-left-color: #38bdf8;
        color: #e0f2fe;
      }
      #mwGlobalNotifyBanner.type-success {
        background: rgba(6, 40, 32, 0.95);
        border-color: rgba(52, 211, 153, 0.55);
        border-left-color: #10b981;
        color: #d1fae5;
      }
      #mwGlobalNotifyBanner.type-warning {
        background: rgba(52, 30, 8, 0.95);
        border-color: rgba(251, 191, 36, 0.58);
        border-left-color: #f59e0b;
        color: #fef3c7;
      }
      #mwGlobalNotifyBanner.type-error {
        background: rgba(64, 12, 22, 0.96);
        border-color: rgba(244, 63, 94, 0.65);
        border-left-color: #ef4444;
        color: #ffe4e6;
      }
      .mw-gn-icon {
        font-size: 16px;
        line-height: 1;
        flex-shrink: 0;
      }
      .mw-gn-text {
        flex: 1;
        min-width: 0;
        word-break: keep-all;
        overflow-wrap: anywhere;
      }
      .mw-gn-badge {
        display: none;
        padding: 2px 7px;
        border-radius: 999px;
        font-family: "JetBrains Mono", monospace;
        font-size: 10.5px;
        font-weight: 900;
        background: rgba(255, 255, 255, 0.16);
        border: 1px solid rgba(255, 255, 255, 0.3);
        color: #fff;
        flex-shrink: 0;
      }
      .mw-gn-badge.show { display: inline-flex; align-items: center; }

      /* 스텝형 가이드/안내 모달 (모바일 최적화: 버튼 최대 1~2개, 46px 터치 영역) */
      #mwStepGuideModal {
        position: fixed; inset: 0; z-index: 1800;
        display: none; align-items: center; justify-content: center;
        background: rgba(4, 10, 22, 0.66); backdrop-filter: blur(5px);
        padding: calc(68px + env(safe-area-inset-top)) 12px calc(74px + env(safe-area-inset-bottom));
      }
      #mwStepGuideModal.open { display: flex; }
      .mw-sg-card {
        width: 100%;
        max-width: min(420px, calc(100vw - 24px));
        max-height: min(72dvh, calc(100dvh - 148px));
        overflow-y: auto;
        border-radius: 16px;
        padding: 16px 16px 14px;
        background: linear-gradient(160deg, #0d172a, #171130);
        border: 1.5px solid rgba(250, 204, 21, 0.55);
        box-shadow: 0 18px 48px rgba(0, 0, 0, 0.78);
        color: #f8fafc;
      }
      .mw-sg-title {
        font-size: 15px; font-weight: 900; color: #fde047; margin-bottom: 8px;
      }
      .mw-sg-body {
        font-size: 13px; line-height: 1.6; color: #e2e8f0;
        padding: 10px 12px; border-radius: 10px;
        background: rgba(4, 8, 18, 0.72); border: 1px solid rgba(255,255,255,0.1);
        margin-bottom: 10px;
      }
      .mw-sg-opt {
        display: flex; align-items: center; gap: 7px;
        font-size: 12px; color: #94a3b8; margin-bottom: 10px; cursor: pointer;
        user-select: none;
      }
      .mw-sg-opt input { width: 16px; height: 16px; accent-color: #facc15; }
      .mw-sg-actions {
        display: flex; gap: 10px;
      }
      .mw-sg-btn {
        flex: 1; min-height: 46px; padding: 10px 14px; border-radius: 11px;
        border: none; font-size: 13.5px; font-weight: 900; cursor: pointer;
        touch-action: manipulation;
      }
      .mw-sg-btn.primary {
        background: linear-gradient(135deg, #facc15, #d97706); color: #050a14;
      }
      .mw-sg-btn.secondary {
        background: rgba(255,255,255,0.1); color: #e2e8f0; border: 1px solid rgba(255,255,255,0.18);
      }

      /* 구형 frontToast는 통합 배너로 대체되므로 중복 표시 원천 방지 */
      #frontToast { display: none !important; }
    `;
    document.head.appendChild(st);
  }

  let bannerEl = document.getElementById("mwGlobalNotifyBanner");
  if (!bannerEl) {
    bannerEl = document.createElement("div");
    bannerEl.id = "mwGlobalNotifyBanner";
    bannerEl.setAttribute("role", "status");
    bannerEl.setAttribute("aria-live", "polite");
    bannerEl.innerHTML = `
      <span class="mw-gn-icon" id="mwGnIcon">ℹ️</span>
      <span class="mw-gn-text" id="mwGnText"></span>
      <span class="mw-gn-badge" id="mwGnBadge">×2</span>
    `;
    document.body.appendChild(bannerEl);
  }

  let current = null; // { msg, type, priority, duration, count, shownAt }
  const queue = [];
  let hideTimer = null;
  let swapTimer = null;

  function renderCurrent() {
    if (!current) {
      bannerEl.classList.remove("show");
      return;
    }
    const meta = THEME_META[current.type] || THEME_META.info;
    bannerEl.className = `type-${current.type} show`;
    bannerEl.querySelector("#mwGnIcon").textContent = meta.icon;
    bannerEl.querySelector("#mwGnText").textContent = current.msg;
    const badge = bannerEl.querySelector("#mwGnBadge");
    if (current.count > 1) {
      badge.textContent = `×${current.count}`;
      badge.classList.add("show");
    } else {
      badge.classList.remove("show");
    }
  }

  function scheduleNextAfterCurrent() {
    clearTimeout(hideTimer);
    clearTimeout(swapTimer);
    if (!current) return;

    const now = Date.now();
    const elapsed = now - current.shownAt;
    if (queue.length > 0) {
      const waitMs = Math.max(0, MIN_DISPLAY_MS - elapsed);
      swapTimer = setTimeout(() => {
        showNextFromQueue();
      }, waitMs);
    } else {
      const stayMs = Math.max(MIN_DISPLAY_MS, Number(current.duration) || 3400);
      hideTimer = setTimeout(() => {
        current = null;
        renderCurrent();
      }, Math.max(200, stayMs - elapsed));
    }
  }

  function popHighestPriority() {
    if (!queue.length) return null;
    let bestIdx = 0;
    for (let i = 1; i < queue.length; i++) {
      if (queue[i].priority > queue[bestIdx].priority) bestIdx = i;
    }
    return queue.splice(bestIdx, 1)[0];
  }

  function showNextFromQueue() {
    clearTimeout(hideTimer);
    clearTimeout(swapTimer);
    const next = popHighestPriority();
    if (!next) {
      current = null;
      renderCurrent();
      return;
    }
    current = { ...next, shownAt: Date.now() };
    renderCurrent();
    scheduleNextAfterCurrent();
  }

  bannerEl.onclick = () => {
    showNextFromQueue();
  };

  function push(msg, rawType = null, duration = 3400) {
    const text = stripLeadingDuplicateIcon(msg);
    if (!text) return;
    const type = normalizeNotifyType(rawType, text);
    const priority = PRIORITY[type] || 1;
    const dur = Math.min(5200, Math.max(MIN_DISPLAY_MS, Number(duration) || 3400));

    // 1) 현재 표시 중인 알림과 동일 메시지 → ×N 배지로 병합
    if (current && current.msg === text) {
      current.count += 1;
      current.shownAt = Date.now();
      current.duration = Math.max(current.duration, dur);
      renderCurrent();
      scheduleNextAfterCurrent();
      return;
    }

    // 2) 큐에 이미 동일 메시지가 대기 중 → 카운트 병합
    const dup = queue.find((q) => q.msg === text);
    if (dup) {
      dup.count += 1;
      dup.priority = Math.max(dup.priority, priority);
      return;
    }

    // 3) 현재 표시 중인 알림이 없으면 즉시 표시
    if (!current) {
      current = { msg: text, type, priority, duration: dur, count: 1, shownAt: Date.now() };
      renderCurrent();
      scheduleNextAfterCurrent();
      return;
    }

    // 4) 더 높은 우선순위(예: info 표시 중 error/warning 발생) → 즉시 선점 교체!
    if (priority > current.priority) {
      current = { msg: text, type, priority, duration: dur, count: 1, shownAt: Date.now() };
      renderCurrent();
      scheduleNextAfterCurrent();
      return;
    }

    // 5) 그 외에는 우선순위 큐에 적재 (최대 크기 제한, 오래된 저우선순위 항목 드롭)
    if (queue.length >= MAX_QUEUE_SIZE) {
      let dropIdx = 0;
      for (let i = 1; i < queue.length; i++) {
        if (queue[i].priority < queue[dropIdx].priority) dropIdx = i;
      }
      queue.splice(dropIdx, 1);
    }
    queue.push({ msg: text, type, priority, duration: dur, count: 1 });
    scheduleNextAfterCurrent();
  }

  // ---------- B. 스텝형 튜토리얼/안내 모달 (최대 1~2버튼 · 46px 터치 · 배경 터치 닫기) ----------
  let stepModalEl = null;
  function ensureStepModal() {
    if (stepModalEl) return stepModalEl;
    stepModalEl = document.createElement("div");
    stepModalEl.id = "mwStepGuideModal";
    stepModalEl.innerHTML = `
      <div class="mw-sg-card">
        <div class="mw-sg-title" id="mwSgTitle"></div>
        <div class="mw-sg-body" id="mwSgBody"></div>
        <label class="mw-sg-opt" id="mwSgDontShowWrap" style="display:none;">
          <input type="checkbox" id="mwSgDontShowChk" />
          <span>다시 보지 않기</span>
        </label>
        <div class="mw-sg-actions" id="mwSgActions"></div>
      </div>
    `;
    document.body.appendChild(stepModalEl);
    return stepModalEl;
  }

  function openStepGuideModal(opts = {}) {
    const {
      steps = [],
      storageKey = null,
      allowBackdropClose = true,
      cancelLabel = null,
      onComplete = null
    } = opts;
    if (!Array.isArray(steps) || steps.length === 0) return;
    if (storageKey && localStorage.getItem(storageKey) === "1") return;

    const el = ensureStepModal();
    let idx = 0;

    const close = (completed = false) => {
      const chk = el.querySelector("#mwSgDontShowChk");
      if (storageKey && chk?.checked) {
        try { localStorage.setItem(storageKey, "1"); } catch (_) {}
      }
      el.classList.remove("open");
      if (completed && typeof onComplete === "function") onComplete();
    };

    el.onclick = (e) => {
      if (allowBackdropClose && e.target === el) close(false);
    };

    const renderStep = () => {
      const s = steps[idx];
      const isLast = idx >= steps.length - 1;
      el.querySelector("#mwSgTitle").textContent = s.title || "안내";
      el.querySelector("#mwSgBody").innerHTML = s.html || "";
      const optWrap = el.querySelector("#mwSgDontShowWrap");
      optWrap.style.display = storageKey ? "flex" : "none";

      const act = el.querySelector("#mwSgActions");
      const nextText = isLast ? (s.confirmLabel || "확인") : `다음 (${idx + 1}/${steps.length})`;
      act.innerHTML = `
        ${cancelLabel ? `<button type="button" class="mw-sg-btn secondary" id="mwSgCancelBtn">${cancelLabel}</button>` : ""}
        <button type="button" class="mw-sg-btn primary" id="mwSgNextBtn">${nextText}</button>
      `;
      const cBtn = act.querySelector("#mwSgCancelBtn");
      if (cBtn) cBtn.onclick = () => close(false);
      act.querySelector("#mwSgNextBtn").onclick = () => {
        if (isLast) close(true);
        else { idx += 1; renderStep(); }
      };
    };

    renderStep();
    el.classList.add("open");
  }

  const api = {
    push,
    info:    (m, d) => push(m, "info", d),
    success: (m, d) => push(m, "success", d),
    warning: (m, d) => push(m, "warning", d),
    error:   (m, d) => push(m, "error", d),
    openStepGuideModal
  };
  window.__mwGlobalNotify = api;
  return api;
}
