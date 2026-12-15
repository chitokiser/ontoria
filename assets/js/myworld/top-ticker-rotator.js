// ============================================================
// 📢 상단 공지 배너 순환 로테이터 (Top Ticker Rotator · v0.444)
//  - 월드 보스(#worldBossBar), 클럽 OPEN(#nightclubLivePill), 해상 돌발(#oceanEventTickerBar),
//    글로벌 장비 광고(#globalAdBar)가 동시에 떠도 겹치지 않고 5초씩 하나씩 돌아가며 표시!
//  - 마우스 오버 중에는 클릭 편의를 위해 자동 전환 일시 정지
// ============================================================

const TICKER_SPECS = [
  { id: "worldBossBar",        isActive: (el) => el.classList.contains("open") },
  { id: "nightclubLivePill",   isActive: (el) => el.classList.contains("show") },
  { id: "oceanEventTickerBar", isActive: (el) => el.style.display !== "none" && el.innerHTML.trim().length > 0 },
  { id: "mainStationTickerBar",isActive: (el) => el.style.display !== "none" && el.innerHTML.trim().length > 0 },
  { id: "globalAdBar",         isActive: (el) => el.classList.contains("open") }
];

const ROTATE_MS = 5000;

export function initTopTickerRotator() {
  if (document.getElementById("mwTickerRotatorStyle")) return;
  const st = document.createElement("style");
  st.id = "mwTickerRotatorStyle";
  st.textContent = `
    .mw-ticker-hidden { display: none !important; }
    #worldBossBar, #globalAdBar, #nightclubLivePill, #oceanEventTickerBar, #mainStationTickerBar {
      top: calc(54px + env(safe-area-inset-top)) !important;
    }
  `;
  document.head.appendChild(st);

  let currentId = null;
  let lastSwitchAt = 0;
  let hoverPaused = false;
  const boundHover = new WeakSet();

  function bindHoverGuard(el) {
    if (!el || boundHover.has(el)) return;
    boundHover.add(el);
    el.addEventListener("mouseenter", () => { hoverPaused = true; });
    el.addEventListener("mouseleave", () => { hoverPaused = false; });
  }

  function tick() {
    const now = Date.now();
    // 시설 배치 모드(#placeBar)가 열려 있으면 공지 배너는 모두 잠시 숨김
    const placeBar = document.getElementById("placeBar");
    const placeActive = Boolean(placeBar && placeBar.classList.contains("open"));

    const active = [];
    for (const spec of TICKER_SPECS) {
      const el = document.getElementById(spec.id);
      if (!el) continue;
      bindHoverGuard(el);
      if (!placeActive && spec.isActive(el)) {
        active.push({ id: spec.id, el });
      } else {
        el.classList.remove("mw-ticker-hidden");
        if (placeActive) el.classList.add("mw-ticker-hidden");
      }
    }

    if (active.length <= 1) {
      active.forEach((a) => a.el.classList.remove("mw-ticker-hidden"));
      currentId = active[0]?.id || null;
      lastSwitchAt = now;
      return;
    }

    let idx = active.findIndex((a) => a.id === currentId);
    if (idx === -1) {
      idx = 0;
      currentId = active[0].id;
      lastSwitchAt = now;
    } else if (!hoverPaused && now - lastSwitchAt >= ROTATE_MS) {
      idx = (idx + 1) % active.length;
      currentId = active[idx].id;
      lastSwitchAt = now;
    }

    active.forEach((a, i) => {
      if (i === idx) a.el.classList.remove("mw-ticker-hidden");
      else a.el.classList.add("mw-ticker-hidden");
    });
  }

  setInterval(tick, 450);
  tick();
}
