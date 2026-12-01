/**
 * ONETORIA Universal Fullscreen Controller
 * Adds crisp native Fullscreen API + mobile/iOS CSS viewport fallback
 * to every game page under /games/.
 */
(function () {
  if (window.__ONETORIA_FS_INIT__) return;
  window.__ONETORIA_FS_INIT__ = true;

  // 1. Inject universal fullscreen styles
  const style = document.createElement("style");
  style.textContent = `
    .onetoria-fs-btn {
      width: 33px; height: 32px; border-radius: 10px;
      border: 1px solid rgba(0, 229, 255, 0.45);
      background: rgba(10, 21, 41, 0.92); color: #fff; font-size: 0.92rem;
      cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
      transition: all 0.16s ease; flex-shrink: 0;
    }
    .onetoria-fs-btn:hover { border-color: #f5c542; color: #fde047; background: rgba(245, 197, 66, 0.18); }
    .onetoria-fs-float {
      position: fixed; right: 12px; bottom: 14px; z-index: 9500;
      padding: 8px 13px; border-radius: 999px;
      border: 1px solid rgba(0, 229, 255, 0.55);
      background: rgba(6, 14, 34, 0.88); color: #67e8f9;
      font-size: 0.76rem; font-weight: 800; font-family: 'Noto Sans KR', sans-serif;
      cursor: pointer; backdrop-filter: blur(6px);
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.55);
    }
    .onetoria-fs-exit {
      position: fixed; top: 12px; right: 12px; z-index: 100001;
      padding: 7px 13px; border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.28);
      background: rgba(5, 10, 24, 0.72); color: #f8fafc;
      font-size: 0.76rem; font-weight: 800; font-family: 'Noto Sans KR', sans-serif;
      cursor: pointer; backdrop-filter: blur(6px);
      opacity: 0.65; transition: opacity 0.18s, transform 0.18s, border-color 0.18s;
      display: none;
    }
    .onetoria-fs-exit:hover { opacity: 1; border-color: #f5c542; color: #fde047; transform: scale(1.04); }
    .onetoria-fs-exit.show { display: inline-flex; align-items: center; gap: 5px; }

    /* Native Fullscreen & Pseudo-Fullscreen container rules */
    .onetoria-fs-target:fullscreen,
    .onetoria-fs-target:-webkit-full-screen,
    .onetoria-fs-target.onetoria-pseudo-fs {
      position: fixed !important;
      inset: 0 !important;
      width: 100vw !important;
      height: 100dvh !important;
      max-width: none !important;
      max-height: none !important;
      margin: 0 !important;
      padding: 0 !important;
      border: 0 !important;
      border-radius: 0 !important;
      background: #040814 !important;
      z-index: 99990 !important;
      display: flex !important;
      flex-direction: column !important;
      align-items: center !important;
      justify-content: center !important;
      overflow: hidden !important;
      aspect-ratio: auto !important;
    }
    .onetoria-fs-target:fullscreen > canvas,
    .onetoria-fs-target:-webkit-full-screen > canvas,
    .onetoria-fs-target.onetoria-pseudo-fs > canvas {
      width: auto !important;
      height: auto !important;
      max-width: 100vw !important;
      max-height: 100dvh !important;
      object-fit: contain !important;
    }
    .onetoria-fs-target:fullscreen > iframe,
    .onetoria-fs-target:-webkit-full-screen > iframe,
    .onetoria-fs-target.onetoria-pseudo-fs > iframe {
      width: 100vw !important;
      height: 100dvh !important;
      border: 0 !important;
    }
    /* When whole shell/main enters fullscreen (2048, memory, bankpanic, worldmap) */
    main.onetoria-fs-target:fullscreen,
    main.onetoria-fs-target:-webkit-full-screen,
    main.onetoria-fs-target.onetoria-pseudo-fs {
      overflow-y: auto !important;
      justify-content: flex-start !important;
      align-items: stretch !important;
      padding: 12px 14px 48px !important;
    }
  `;
  document.head.appendChild(style);

  function findTarget() {
    // Fullscreen the whole game shell so external touch controls remain in the fullscreen document.
    const selectors = [
      "[data-onetoria-fs-root]",
      "#game",
      "main",
      "#stageWrap",
      ".stage-wrap",
      ".canvas-wrap",
      ".board-wrap",
      ".game-wrap",
      "#gameContainer"
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) return el;
    }
    return document.documentElement;
  }

  let targetEl = null;
  let pseudoActive = false;

  const exitBtn = document.createElement("button");
  exitBtn.type = "button";
  exitBtn.className = "onetoria-fs-exit";
  exitBtn.textContent = "✕ 전체화면 종료";

  function isNativeFs() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }

  function isAnyFs() {
    return isNativeFs() || pseudoActive;
  }

  function syncUi() {
    const active = isAnyFs();
    exitBtn.classList.toggle("show", active);
    if (active && targetEl && isNativeFs() && exitBtn.parentElement !== targetEl) {
      targetEl.appendChild(exitBtn);
    } else if (!isNativeFs() && exitBtn.parentElement !== document.body) {
      document.body.appendChild(exitBtn);
    }
    document.querySelectorAll(".onetoria-fs-btn, #btnFull").forEach((b) => {
      b.title = active ? "전체화면 종료 (ESC)" : "전체화면";
      b.setAttribute("aria-pressed", active ? "true" : "false");
    });
    // Notify WebGL / Three.js / Canvas games to recalculate viewport
    setTimeout(() => window.dispatchEvent(new Event("resize")), 60);
    setTimeout(() => window.dispatchEvent(new Event("resize")), 260);
  }

  async function enterFullscreen() {
    targetEl = findTarget();
    targetEl.classList.add("onetoria-fs-target");
    const req = targetEl.requestFullscreen || targetEl.webkitRequestFullscreen;
    if (req) {
      try {
        await req.call(targetEl);
        syncUi();
        return;
      } catch (_) {
        // Fallback to pseudo-fullscreen (e.g. iOS Safari or iframe policy)
      }
    }
    pseudoActive = true;
    targetEl.classList.add("onetoria-pseudo-fs");
    document.body.style.overflow = "hidden";
    syncUi();
  }

  async function exitFullscreen() {
    if (isNativeFs()) {
      const ex = document.exitFullscreen || document.webkitExitFullscreen;
      if (ex) {
        try { await ex.call(document); } catch (_) {}
      }
    }
    if (pseudoActive && targetEl) {
      pseudoActive = false;
      targetEl.classList.remove("onetoria-pseudo-fs");
      document.body.style.overflow = "";
    }
    syncUi();
  }

  function toggleFullscreen() {
    if (isAnyFs()) exitFullscreen();
    else enterFullscreen();
  }

  function mountControls() {
    document.body.appendChild(exitBtn);
    exitBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      exitFullscreen();
    });

    // If page already has #btnFull, upgrade it cleanly
    const existing = document.getElementById("btnFull");
    if (existing) {
      const clone = existing.cloneNode(true);
      existing.parentNode.replaceChild(clone, existing);
      clone.addEventListener("click", (e) => {
        e.preventDefault();
        toggleFullscreen();
      });
      return;
    }

    // Create button and place in .g-top-right, .g-top, or floating corner
    const topRight = document.querySelector(".g-top-right");
    const topBar = document.querySelector(".g-top");
    const topControls = topRight || (topBar && Array.from(topBar.children).find((child) => child.querySelector("button"))) || topBar;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.title = "전체화면";
    btn.setAttribute("aria-label", "전체화면 전환");

    if (topControls) {
      btn.className = "onetoria-fs-btn";
      btn.textContent = "⛶";
      topControls.insertBefore(btn, topControls.firstChild);
    } else {
      btn.className = "onetoria-fs-float";
      btn.textContent = "⛶ 전체화면";
      document.body.appendChild(btn);
    }

    btn.addEventListener("click", (e) => {
      e.preventDefault();
      toggleFullscreen();
    });
  }

  document.addEventListener("fullscreenchange", syncUi);
  document.addEventListener("webkitfullscreenchange", syncUi);
  window.addEventListener("keydown", (e) => {
    if (e.code === "Escape" && pseudoActive) {
      exitFullscreen();
    }
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountControls);
  } else {
    mountControls();
  }
})();

