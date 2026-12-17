// ============================================================
// 🔍 해적 카지노 방 확대/이동 (v0.537 · 적용자: Claude)
//  - 모바일: 두 손가락 핀치로 확대·축소, 한 손가락 드래그로 이동
//  - PC: 마우스 휠 확대·축소, 드래그로 이동
//  - 오른쪽 ＋ / － / ⤢(맞춤) 버튼
//  - 세로 화면에서는 자동으로 2.2×까지 확대 (16:9 방이 가운데 띠처럼 작게 보이던 문제)
// 확대 상태에서 드래그한 뒤 손을 떼면, 그 동작이 테이블·출구 클릭으로 처리되지 않도록 막는다.
// ============================================================

const ZOOM_MIN = 1;
const ZOOM_MAX = 4;
const AUTO_MAX = 2.2;

export function initCasinoZoom(stage, { getRoomEl, onZoomChange } = {}) {
  if (!stage) return { reset() {}, refresh() {}, getZoom: () => 1 };

  if (!document.getElementById("pcZoomStyle")) {
    const st = document.createElement("style");
    st.id = "pcZoomStyle";
    st.textContent = `
      #pcRoom, #pcRoom2, #pcRoom3, #pcRoom4 { touch-action: none; transform-origin: 50% 50%; will-change: transform; }
      #pcStage.pc-zooming #pcRoom, #pcStage.pc-zooming #pcRoom2, #pcStage.pc-zooming #pcRoom3, #pcStage.pc-zooming #pcRoom4 { transition: none !important; }
      #pcStage.pc-panning, #pcStage.pc-panning * { cursor: grabbing !important; }
      .pc-zoom-ctrl { position: absolute; right: 10px; top: 50%; transform: translateY(-50%); z-index: 4; display: flex; flex-direction: column; gap: 6px; }
      .pc-zoom-ctrl button { width: 42px; height: 42px; border-radius: 12px; border: 1px solid rgba(250,204,21,0.6); background: rgba(20,12,4,0.82);
        color: #fde68a; font-size: 20px; font-weight: 900; cursor: pointer; box-shadow: 0 4px 12px rgba(0,0,0,0.55); display: grid; place-items: center; padding: 0; }
      .pc-zoom-ctrl button:active { transform: scale(0.94); background: rgba(120,53,15,0.92); }
      .pc-zoom-lbl { font: 900 10px 'JetBrains Mono', monospace; color: #fde68a; text-align: center; text-shadow: 0 1px 2px #000; }
      @media (min-width: 821px) { .pc-zoom-ctrl button { width: 36px; height: 36px; font-size: 18px; } }
    `;
    document.head.appendChild(st);
  }

  const ctrl = document.createElement("div");
  ctrl.className = "pc-zoom-ctrl";
  ctrl.innerHTML = `
    <button type="button" data-z="in" title="확대" aria-label="확대">＋</button>
    <button type="button" data-z="out" title="축소" aria-label="축소">－</button>
    <button type="button" data-z="fit" title="화면 맞춤 / 방 전체 보기" aria-label="화면 맞춤">⤢</button>
    <div class="pc-zoom-lbl" id="pcZoomLbl">1.0×</div>
  `;
  stage.appendChild(ctrl);

  // userZoom === null 이면 자동(세로 화면 높이 채우기)
  const cam = { z: 1, x: 0, y: 0, userZoom: null };

  const room = () => getRoomEl?.() || null;
  function baseSize() {
    const el = room();
    if (!el) return { w: window.innerWidth, h: window.innerHeight };
    return { w: el.offsetWidth || window.innerWidth, h: el.offsetHeight || window.innerHeight };
  }
  function autoZoom() {
    const { h } = baseSize();
    const vh = window.innerHeight;
    // 방이 화면 높이의 80%보다 작으면(세로 모바일) 높이를 채우도록 확대
    // 높이를 다 채우면(약 3.9×) 방의 1/4만 보여 테이블이 잘리므로 2.2×까지만 (나머지는 드래그로 이동)
    if (h > 0 && h < vh * 0.8) return Math.min(AUTO_MAX, vh / h);
    return 1;
  }
  function clampPan() {
    const { w, h } = baseSize();
    const mx = Math.max(0, (w * cam.z - window.innerWidth) / 2);
    const my = Math.max(0, (h * cam.z - window.innerHeight) / 2);
    cam.x = Math.max(-mx, Math.min(mx, cam.x));
    cam.y = Math.max(-my, Math.min(my, cam.y));
  }
  let lastReportedZ = 1;
  function apply() {
    clampPan();
    const el = room();
    if (el) el.style.transform = `translate(-50%, -50%) translate(${cam.x.toFixed(1)}px, ${cam.y.toFixed(1)}px) scale(${cam.z.toFixed(4)})`;
    const lbl = document.getElementById("pcZoomLbl");
    if (lbl) lbl.textContent = `${cam.z.toFixed(1)}×`;
    if (Math.abs(cam.z - lastReportedZ) > 0.05) { lastReportedZ = cam.z; try { onZoomChange?.(cam.z); } catch (_) {} }
  }
  // 화면 좌표(cx, cy)를 고정점으로 확대
  function zoomAt(newZ, cx = window.innerWidth / 2, cy = window.innerHeight / 2) {
    newZ = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, newZ));
    const ox = cx - window.innerWidth / 2, oy = cy - window.innerHeight / 2;
    const k = newZ / cam.z;
    cam.x = ox - (ox - cam.x) * k;
    cam.y = oy - (oy - cam.y) * k;
    cam.z = newZ;
    cam.userZoom = newZ;
    apply();
  }
  function reset() {
    // 다른 방의 남은 transform 정리
    ["pcRoom", "pcRoom2", "pcRoom3", "pcRoom4"].forEach((id) => { const e = document.getElementById(id); if (e && e !== room()) e.style.transform = ""; });
    cam.userZoom = null;
    cam.z = autoZoom();
    cam.x = 0; cam.y = 0;
    apply();
  }
  function refresh() {
    if (cam.userZoom === null) cam.z = autoZoom();
    apply();
  }

  ctrl.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-z]");
    if (!b) return;
    e.stopPropagation();
    const k = b.dataset.z;
    if (k === "in") zoomAt(cam.z * 1.3);
    else if (k === "out") zoomAt(cam.z / 1.3);
    else {
      // 자동 맞춤 ↔ 방 전체(1×) 전환
      const auto = autoZoom();
      if (cam.userZoom === null && auto > 1.01) { cam.userZoom = 1; cam.z = 1; cam.x = 0; cam.y = 0; apply(); }
      else reset();
    }
  });
  ["pointerdown", "touchstart"].forEach((t) => ctrl.addEventListener(t, (e) => e.stopPropagation()));

  // ---------- 포인터: 핀치 확대 + 드래그 이동 ----------
  const ptrs = new Map();
  let pinch = null;
  let drag = null;
  let suppressClickUntil = 0;
  const inRoom = (e) => {
    const el = room();
    if (!el || !el.contains(e.target)) return false;
    // 방 위에 떠 있는 버튼·입력칸은 건드리지 않음
    return !e.target.closest("button, input, select, textarea, a, .pc-modal, .pc-card");
  };

  stage.addEventListener("pointerdown", (e) => {
    if (!inRoom(e)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: cam.z };
      drag = null;
      stage.classList.add("pc-zooming");
    } else if (ptrs.size === 1) {
      drag = { sx: e.clientX, sy: e.clientY, x0: cam.x, y0: cam.y, moved: false };
    }
  });
  stage.addEventListener("pointermove", (e) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && ptrs.size >= 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      zoomAt(pinch.z0 * (d / pinch.d0), (a.x + b.x) / 2, (a.y + b.y) / 2);
      suppressClickUntil = Date.now() + 400;
      e.preventDefault();
      return;
    }
    if (drag) {
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.moved && Math.hypot(dx, dy) < 8) return;
      if (cam.z <= 1.001) return; // 확대 안 된 상태: 이동할 곳 없음
      drag.moved = true;
      stage.classList.add("pc-panning", "pc-zooming");
      cam.x = drag.x0 + dx;
      cam.y = drag.y0 + dy;
      apply();
      e.preventDefault();
    }
  });
  const endPtr = (e) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = null;
    if (ptrs.size === 0) {
      if (drag?.moved) suppressClickUntil = Date.now() + 350;
      drag = null;
      stage.classList.remove("pc-panning", "pc-zooming");
    }
  };
  stage.addEventListener("pointerup", endPtr);
  stage.addEventListener("pointercancel", endPtr);
  stage.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") endPtr(e); });
  // 드래그·핀치 직후의 클릭은 무시 (테이블이 열리거나 출구로 이동하지 않도록)
  stage.addEventListener("click", (e) => {
    if (Date.now() < suppressClickUntil && room()?.contains(e.target)) { e.stopPropagation(); e.preventDefault(); }
  }, true);

  // PC 마우스 휠
  stage.addEventListener("wheel", (e) => {
    if (!inRoom(e)) return;
    e.preventDefault();
    zoomAt(cam.z * (e.deltaY < 0 ? 1.12 : 1 / 1.12), e.clientX, e.clientY);
  }, { passive: false });

  // iOS 사파리 제스처(페이지 확대) 차단 — 방 확대로 대신 처리
  ["gesturestart", "gesturechange"].forEach((t) => stage.addEventListener(t, (e) => e.preventDefault()));

  window.addEventListener("resize", () => { if (stage.classList.contains("open")) refresh(); });

  return { reset, refresh, getZoom: () => cam.z };
}
