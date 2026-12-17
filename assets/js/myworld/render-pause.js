// ============================================================
// ⏸️ 마이월드 화면 렌더 일시정지 (v0.539 · 적용자: Claude)
// 3D 당구처럼 WebGL을 쓰는 미니게임을 iframe으로 띄워 둔 동안, 뒤쪽 마이월드의
// requestAnimationFrame 루프(지도 3D 모델·날씨·섬 효과·카지노 룰렛 등)를 전부 멈춘다.
//  - 각 모듈을 고치지 않고, 이 페이지(window)의 requestAnimationFrame 호출을 붙잡아 두었다가
//    재개할 때 한 번에 다시 넘겨준다. iframe 안의 게임은 자기 window의 것을 쓰므로 영향 없음.
//  - 모바일 GPU 발열·튕김을 줄이는 목적. setInterval 로 도는 가벼운 작업(사운드 믹서 등)은 그대로.
// ============================================================

const nativeRaf = window.requestAnimationFrame.bind(window);
const nativeCaf = window.cancelAnimationFrame.bind(window);
let pauseDepth = 0;
const held = new Map();
let heldId = 1e9;

if (!window.__mwRafPatched) {
  window.__mwRafPatched = true;
  window.requestAnimationFrame = function (cb) {
    if (pauseDepth === 0) return nativeRaf(cb);
    const id = ++heldId;
    held.set(id, cb);
    return id;
  };
  window.cancelAnimationFrame = function (id) {
    if (held.delete(id)) return;
    nativeCaf(id);
  };
}

export function pauseMainRender() {
  pauseDepth++;
}

export function resumeMainRender() {
  if (pauseDepth === 0) return;
  pauseDepth--;
  if (pauseDepth > 0 || held.size === 0) return;
  const cbs = [...held.values()];
  held.clear();
  nativeRaf((t) => {
    for (const cb of cbs) {
      try { cb(t); } catch (e) { console.error("resumed frame callback failed", e); }
    }
  });
}

export function isMainRenderPaused() {
  return pauseDepth > 0;
}
