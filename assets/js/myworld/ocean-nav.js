// ============================================================
// 🧭 요트 내비게이션 HUD · 풍향/풍속 · 항로선 · 심연 소나 · 오토파일럿 (Ocean Navigation Engine · v0.437)
import { getShipPartBonuses } from "./ocean-trade-parts.js?v=0.442";
import { OCEAN_BALANCE, grantOceanMagicStonesCapped } from "./ocean-balance.js?v=0.502";
//  - 4대 핵심 구성: 좌표/방위각 · 실시간 풍향/풍속(순풍 +20~40% / 역풍 감속) · 웨이포인트 항로선/ETA · 레이더 스캔 파동
//  - 범선 레벨 연동 진화:
//      Lv.1~9   : 기본 나침반 & 해류계 (좌표, 방위, 풍향/풍속, 항구/던전 웨이포인트)
//      Lv.10~19 : 초급 항해 레이더 (미탐험 던전·섬 방향 핑, 순풍 최적 곡선 항로 추천)
//      Lv.20~29 : 심연 음파 탐지기/소나 (난파선·보물상자·어비스 상인선 노란 점, 소용돌이·빙산·용암 해류 붉은 경보)
//      Lv.30+   : 자동 항해 오토파일럿 (Auto-Sail 풍향 자동 태킹 + 좌표 북마크 & 파티/길드 공유)
//  - Tab 단축키: 우측 상단 콤팩트 레이더 ↔ 중앙 반투명 대형 해도(Sea Chart) 토글
// ============================================================

const NAV_TIERS = [
  { tier: 1, minLv: 1,  maxLv: 9,  icon: "🧭", name: "기본 나침반 & 해류계",  short: "나침반",   color: "#38bdf8" },
  { tier: 2, minLv: 10, maxLv: 19, icon: "📡", name: "초급 항해 레이더",      short: "레이더",   color: "#a78bfa" },
  { tier: 3, minLv: 20, maxLv: 29, icon: "🔊", name: "심연 음파 탐지기(소나)", short: "심연 소나", color: "#fbbf24" },
  { tier: 4, minLv: 30, maxLv: 99, icon: "🤖", name: "자동 항해 오토파일럿",   short: "오토파일럿", color: "#34d399" }
];

const STATIC_WORLD_POIS = [
  { id: "poi_prison_abyss", name: "프리즌 어비스 입구", icon: "❄️", kind: "dungeon", lat: 64.9631, lng: -19.0208, region: "아이슬란드" },
  { id: "poi_dragon_lair",  name: "용의 둥지 (브로모 화산)", icon: "🌋", kind: "dungeon", lat: -7.9425, lng: 112.9530, region: "인도네시아" },
  { id: "poi_jeju_udo",     name: "우도 해안 (신규 섬)", icon: "🏝️", kind: "island", lat: 33.5042, lng: 126.9538, region: "제주 동해" },
  { id: "poi_tsushima",     name: "대마도 해협", icon: "🏝️", kind: "island", lat: 34.2020, lng: 129.2880, region: "대한해협" },
  { id: "poi_goto",         name: "고토 열도", icon: "🏝️", kind: "island", lat: 32.6950, lng: 128.8400, region: "동중국해" },
  { id: "poi_okinawa",      name: "오키나와 산호초", icon: "🏝️", kind: "island", lat: 26.2124, lng: 127.6809, region: "류큐 해역" }
];

const HIDDEN_OBJECT_TYPES = [
  { kind: "wreckage", icon: "🚢", name: "고대 난파선", gold: OCEAN_BALANCE.SONAR_REWARDS.wreckage.gold, stones: OCEAN_BALANCE.SONAR_REWARDS.wreckage.stones, desc: "침몰한 보물선 잔해" },
  { kind: "crate",    icon: "📦", name: "표류 보물상자", gold: OCEAN_BALANCE.SONAR_REWARDS.crate.gold, stones: OCEAN_BALANCE.SONAR_REWARDS.crate.stones, desc: "해류에 떠내려온 밀봉 상자" },
  { kind: "merchant", icon: "🏮", name: "어비스 특수 상인선", gold: OCEAN_BALANCE.SONAR_REWARDS.merchant.gold, stones: OCEAN_BALANCE.SONAR_REWARDS.merchant.stones, desc: "심연의 진귀한 보급품 거래" }
];

const HAZARD_TYPES = [
  { kind: "whirlpool", icon: "🌀", name: "심연 소용돌이", color: "#ef4444", radiusM: 180 },
  { kind: "iceberg",   icon: "🧊", name: "유빙·빙산 해역", color: "#38bdf8", radiusM: 170 },
  { kind: "lava_flow", icon: "🌋", name: "용암 해류 구역", color: "#f97316", radiusM: 190 }
];

const DIR_LABELS_8 = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
const DIR_LABELS_16 = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];

export function getNavTierMeta(shipLevel = 1) {
  const lv = Math.max(1, Math.floor(Number(shipLevel) || 1));
  for (let i = NAV_TIERS.length - 1; i >= 0; i--) {
    if (lv >= NAV_TIERS[i].minLv) return NAV_TIERS[i];
  }
  return NAV_TIERS[0];
}

function normDeg(d) {
  return ((d % 360) + 360) % 360;
}

function angleDiffDeg(a, b) {
  let d = Math.abs(normDeg(a) - normDeg(b));
  return d > 180 ? 360 - d : d;
}

function bearingDeg(lat1, lng1, lat2, lng2) {
  const dLat = lat2 - lat1;
  const dLng = (lng2 - lng1) * Math.cos(((lat1 + lat2) * 0.5 * Math.PI) / 180);
  if (Math.abs(dLat) < 1e-9 && Math.abs(dLng) < 1e-9) return 0;
  return normDeg((Math.atan2(dLng, dLat) * 180) / Math.PI);
}

function degToCompass8(deg) {
  return DIR_LABELS_8[Math.round(normDeg(deg) / 45) % 8];
}

function degToCompass16(deg) {
  return DIR_LABELS_16[Math.round(normDeg(deg) / 22.5) % 16];
}

function latLngToGridCoord(lat, lng) {
  // 커뮤니티 공유용 읽기 쉬운 정수 좌표 (X, Y) — 약 1km 격자 단위
  const x = Math.round(Number(lng || 0) * 100);
  const y = Math.round(Number(lat || 0) * 100);
  return { x, y };
}

function formatEta(sec) {
  if (!Number.isFinite(sec) || sec <= 0) return "--:--";
  if (sec > 3599) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return `${h}h ${String(m).padStart(2, "0")}m`;
  }
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatDist(m) {
  if (!Number.isFinite(m) || m < 0) return "0m";
  if (m >= 1000) return `${(m / 1000).toFixed(2)}km`;
  return `${Math.round(m).toLocaleString()}m`;
}

export function initOceanNav(ctx) {
  const {
    state, map, L,
    distMeters, ensureOceanState, calcShipStats,
    oceanVoyageApi, isMap3dWaterAt,
    creditGp, updateHUD, saveLocal, showBanner, notifyError, floatText, spawnBurst, SFX
  } = ctx;

  // 실시간 풍향/풍속 상태 (3분 주기로 부드럽게 변함)
  const wind = {
    dirDeg: 68,       // 바람이 불어가는 방향 (ENE = 68°)
    targetDeg: 68,
    level: 2,         // 1~3단
    knots: 14,        // 6~24 kts
    nextShiftAt: Date.now() + 90000
  };

  let headingDeg = 42;
  let lastPosLat = null;
  let lastPosLng = null;
  let radarSweepRad = 0;
  let largeChartOpen = false;
  let windFxEnabled = true;
  let autoSailOn = false;
  let activeWaypoint = null; // { name, icon, lat, lng, kind }
  let routeLine = null;
  let tackRouteLine = null;
  let waypointMarker = null;

  // Tier 3 (Lv.20+) 심연 소나: 숨겨진 해양 오브젝트 & 위험 해역
  const sonarObjects = new Map();  // id -> { id, kind, icon, name, lat, lng, gold, stones, claimed, marker }
  const hazardZones = new Map();   // id -> { id, kind, icon, name, lat, lng, radiusM, color, circle, lastWarnAt }
  let lastSonarSectorKey = "";
  let lastAutoSailTickAt = 0;
  let lastHudDomAt = 0;

  // DOM 요소
  let styleInjected = false;
  let hudWrap = null;
  let radarCanvas = null;
  let largeModal = null;
  let largeCanvas = null;
  let waypointPopup = null;
  let windCanvas = null;
  let windStreaks = [];

  function injectStyles() {
    if (styleInjected) return;
    styleInjected = true;
    const st = document.createElement("style");
    st.id = "oceanNavStyles";
    st.textContent = `
      #oceanWindCanvas {
        position: fixed; inset: 0; width: 100vw; height: 100dvh;
        pointer-events: none; z-index: 420; display: none;
      }
      #oceanNavHud {
        position: fixed; top: calc(108px + env(safe-area-inset-top)); right: calc(64px + env(safe-area-inset-right));
        z-index: 985; width: 224px; display: none; flex-direction: column; align-items: center;
        background: linear-gradient(165deg, rgba(10, 19, 36, 0.92), rgba(7, 13, 25, 0.95));
        border: 1.5px solid rgba(212, 175, 55, 0.72);
        border-radius: 16px; padding: 8px 9px 9px;
        box-shadow: 0 12px 32px rgba(0,0,0,0.68), inset 0 0 18px rgba(56,189,248,0.12);
        backdrop-filter: blur(10px); color: #f8fafc;
        font-family: "Noto Sans KR", sans-serif;
      }
      #oceanNavHud.collapsed { width: auto; padding: 6px 10px; }
      #oceanNavHud.collapsed .onav-body { display: none; }
      .onav-top {
        width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 4px;
        padding-bottom: 5px; border-bottom: 1px solid rgba(212,175,55,0.28); margin-bottom: 6px;
      }
      .onav-coord {
        font-family: "JetBrains Mono", monospace; font-size: 10.5px; font-weight: 800; color: #fde68a;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      }
      .onav-hdg-pill {
        font-family: "JetBrains Mono", monospace; font-size: 10px; font-weight: 900;
        padding: 2px 6px; border-radius: 999px;
        background: rgba(212,175,55,0.18); border: 1px solid rgba(212,175,55,0.65); color: #fef08a;
        flex-shrink: 0;
      }
      .onav-icon-btn {
        background: rgba(15,23,42,0.85); border: 1px solid rgba(148,163,184,0.35); color: #cbd5e1;
        border-radius: 6px; width: 22px; height: 22px; font-size: 11px; cursor: pointer;
        display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
      }
      .onav-icon-btn:hover { border-color: #facc15; color: #fde047; }
      .onav-body { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 6px; }
      .onav-radar-wrap {
        position: relative; width: 176px; height: 176px; display: flex; align-items: center; justify-content: center;
      }
      .onav-radar-wrap canvas { width: 176px; height: 176px; border-radius: 50%; cursor: pointer; }
      .onav-wind-pill {
        width: 100%; display: flex; align-items: center; justify-content: space-between;
        padding: 4px 8px; border-radius: 8px; font-size: 10.5px; font-weight: 800;
        background: rgba(12, 74, 110, 0.36); border: 1px solid rgba(56, 189, 248, 0.4);
        font-family: "JetBrains Mono", monospace;
      }
      .onav-stats {
        width: 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 4px;
        font-family: "JetBrains Mono", monospace; font-size: 10px;
      }
      .onav-stat-box {
        background: rgba(15,23,42,0.75); border: 1px solid rgba(148,163,184,0.22);
        border-radius: 7px; padding: 4px 6px; line-height: 1.35;
      }
      .onav-tier-row {
        width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 5px;
        font-size: 10px; padding: 3px 6px; border-radius: 7px;
        background: rgba(30,41,59,0.72); border: 1px solid rgba(212,175,55,0.3);
      }
      .onav-autosail-btn {
        font-size: 9.5px; font-weight: 900; padding: 2px 7px; border-radius: 999px; cursor: pointer;
        border: 1px solid #475569; background: rgba(15,23,42,0.9); color: #94a3b8;
      }
      .onav-autosail-btn.on {
        border-color: #34d399; background: rgba(16,185,129,0.28); color: #6ee7b7;
        box-shadow: 0 0 10px rgba(52,211,153,0.45);
      }
      .onav-btns {
        width: 100%; display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px;
      }
      .onav-act {
        display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px;
        padding: 5px 2px; border-radius: 8px; cursor: pointer;
        background: rgba(15,23,42,0.88); border: 1px solid rgba(212,175,55,0.36);
        color: #e2e8f0; font-size: 9.5px; font-weight: 800;
      }
      .onav-act:hover { border-color: #fde047; color: #fef08a; background: rgba(30,41,59,0.95); }
      .onav-act .ic { font-size: 13px; line-height: 1; }
      #oceanLargeChartModal {
        position: fixed; inset: 0; z-index: 1650; display: none; align-items: center; justify-content: center;
        background: rgba(4, 10, 22, 0.52); backdrop-filter: blur(5px); padding: 14px;
      }
      #oceanLargeChartModal.open { display: flex; }
      .onav-chart-card {
        width: min(560px, 96vw); max-height: 90dvh; overflow-y: auto;
        background: linear-gradient(160deg, rgba(10, 20, 38, 0.92), rgba(7, 14, 28, 0.95));
        border: 2px solid rgba(212, 175, 55, 0.8); border-radius: 18px; padding: 14px 16px;
        box-shadow: 0 20px 60px rgba(0,0,0,0.8), inset 0 0 28px rgba(56,189,248,0.12);
        color: #f8fafc;
      }
      #oceanWaypointPopup {
        position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
        z-index: 1680; width: min(380px, 92vw); max-height: 82dvh; overflow-y: auto;
        display: none; flex-direction: column; gap: 8px;
        background: rgba(10, 18, 34, 0.96); border: 1.5px solid #d4af37; border-radius: 16px;
        padding: 13px 14px; box-shadow: 0 18px 50px rgba(0,0,0,0.8); color: #f8fafc;
      }
      #oceanWaypointPopup.open { display: flex; }
      .onav-wp-item {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        padding: 7px 9px; border-radius: 9px; background: rgba(30,41,59,0.75);
        border: 1px solid rgba(148,163,184,0.22); font-size: 11.5px;
      }
      @media (max-width: 640px) {
        #oceanNavHud {
          top: calc(96px + env(safe-area-inset-top)); right: calc(54px + env(safe-area-inset-right));
          width: 176px; padding: 6px 7px;
        }
        .onav-radar-wrap, .onav-radar-wrap canvas { width: 142px; height: 142px; }
        .onav-stats { font-size: 9px; }
      }
    `;
    document.head.appendChild(st);
  }

  function ensureDom() {
    injectStyles();
    if (!windCanvas) {
      windCanvas = document.createElement("canvas");
      windCanvas.id = "oceanWindCanvas";
      document.body.appendChild(windCanvas);
      const resizeWind = () => {
        windCanvas.width = window.innerWidth;
        windCanvas.height = window.innerHeight;
      };
      resizeWind();
      window.addEventListener("resize", resizeWind);
      windStreaks = Array.from({ length: 34 }, () => ({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        len: 28 + Math.random() * 54,
        alpha: 0.12 + Math.random() * 0.24,
        speed: 0.7 + Math.random() * 0.8
      }));
    }

    if (!hudWrap) {
      hudWrap = document.createElement("div");
      hudWrap.id = "oceanNavHud";
      hudWrap.innerHTML = `
        <div class="onav-top">
          <span class="onav-coord" id="onavCoordTxt">[0, 0] · 대양</span>
          <span class="onav-hdg-pill" id="onavHdgTxt">N 000°</span>
          <button type="button" class="onav-icon-btn" id="onavCollapseBtn" title="접기/펼치기">▾</button>
        </div>
        <div class="onav-body">
          <div class="onav-radar-wrap">
            <canvas id="onavRadarCanvas" width="176" height="176" title="클릭 또는 Tab 키로 대형 해도 열기"></canvas>
          </div>
          <div class="onav-wind-pill" id="onavWindPill">
            <span>💨 14kts ENE</span>
            <span style="color:#4ade80;">순풍 +30%</span>
          </div>
          <div class="onav-stats">
            <div class="onav-stat-box">
              <div style="color:#94a3b8;font-size:9px;">ETA / 남은 거리</div>
              <div id="onavEtaTxt" style="color:#fde047;font-weight:900;">--:-- · 대기</div>
            </div>
            <div class="onav-stat-box">
              <div style="color:#94a3b8;font-size:9px;">실제 항속</div>
              <div id="onavSpdTxt" style="color:#6ee7b7;font-weight:900;">0 kts</div>
            </div>
          </div>
          <div class="onav-tier-row">
            <span id="onavTierBadge" style="color:#38bdf8;font-weight:800;">🧭 나침반 (Lv.1)</span>
            <button type="button" class="onav-autosail-btn" id="onavAutoSailBtn" title="범선 Lv.30+ 해금: 풍향 자동 계산 오토파일럿">AUTO OFF</button>
          </div>
          <div class="onav-btns">
            <button type="button" class="onav-act" id="onavBtnWp" title="목적지 웨이포인트 지정"><span class="ic">🧭</span><span>항로</span></button>
            <button type="button" class="onav-act" id="onavBtnCopy" title="좌표 공유 복사 / 북마크"><span class="ic">📍</span><span>좌표</span></button>
            <button type="button" class="onav-act" id="onavBtnWind" title="바다 바람결 효과 켜기/끄기"><span class="ic">💨</span><span>바람결</span></button>
            <button type="button" class="onav-act" id="onavBtnChart" title="반투명 대형 해도 (Tab)"><span class="ic">🗺️</span><span>해도</span></button>
          </div>
        </div>
      `;
      document.body.appendChild(hudWrap);
      radarCanvas = hudWrap.querySelector("#onavRadarCanvas");

      hudWrap.querySelector("#onavCollapseBtn").onclick = () => {
        hudWrap.classList.toggle("collapsed");
        hudWrap.querySelector("#onavCollapseBtn").textContent = hudWrap.classList.contains("collapsed") ? "▸" : "▾";
      };
      // 📱 모바일(<= 640px)에서는 지도 시야 확보를 위해 콤팩트 접힘 상태로 기본 시작 (터치로 즉시 펼치기)
      if (window.innerWidth <= 640) {
        hudWrap.classList.add("collapsed");
        hudWrap.querySelector("#onavCollapseBtn").textContent = "▸";
      }
      radarCanvas.onclick = () => toggleLargeChart();
      hudWrap.querySelector("#onavBtnChart").onclick = () => toggleLargeChart();
      hudWrap.querySelector("#onavBtnWp").onclick = () => openWaypointPopup();
      hudWrap.querySelector("#onavBtnCopy").onclick = () => shareCurrentCoord();
      hudWrap.querySelector("#onavBtnWind").onclick = () => {
        windFxEnabled = !windFxEnabled;
        showBanner?.(windFxEnabled ? "💨 바다 바람결 시각화 ON" : "💨 바다 바람결 시각화 OFF", 2200);
      };
      hudWrap.querySelector("#onavAutoSailBtn").onclick = () => toggleAutoSail();
    }

    if (!largeModal) {
      largeModal = document.createElement("div");
      largeModal.id = "oceanLargeChartModal";
      largeModal.innerHTML = `
        <div class="onav-chart-card">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;border-bottom:1px solid rgba(212,175,55,0.35);padding-bottom:8px;">
            <div>
              <strong style="color:#fde047;font-size:15px;">🗺️ 반투명 대양 해도 (Sea Chart)</strong>
              <span style="font-size:11px;color:#94a3b8;margin-left:6px;">[Tab 키로 즉시 토글]</span>
            </div>
            <button type="button" class="m-mini" id="onavCloseChartBtn">✕ 닫기</button>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:center;">
            <canvas id="onavLargeCanvas" width="300" height="300" style="width:280px;height:280px;border-radius:50%;border:2px solid rgba(212,175,55,0.75);box-shadow:0 0 28px rgba(56,189,248,0.22);"></canvas>
            <div style="flex:1;min-width:210px;display:flex;flex-direction:column;gap:8px;font-size:11.5px;">
              <div id="onavChartMeta" style="padding:8px 10px;border-radius:10px;background:rgba(15,23,42,0.8);border:1px solid rgba(56,189,248,0.35);line-height:1.6;"></div>
              <div id="onavChartEvolution" style="padding:8px 10px;border-radius:10px;background:rgba(15,23,42,0.8);border:1px solid rgba(212,175,55,0.35);line-height:1.55;"></div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="m-mini" id="onavChartWpBtn" style="flex:1;border-color:#38bdf8;color:#bae6fd;">🧭 웨이포인트 지정</button>
                <button type="button" class="m-mini" id="onavChartSaveBmBtn" style="flex:1;border-color:#facc15;color:#fef08a;">⭐ 현재 좌표 북마크</button>
              </div>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(largeModal);
      largeCanvas = largeModal.querySelector("#onavLargeCanvas");
      largeModal.onclick = (e) => { if (e.target === largeModal) toggleLargeChart(false); };
      largeModal.querySelector("#onavCloseChartBtn").onclick = () => toggleLargeChart(false);
      largeModal.querySelector("#onavChartWpBtn").onclick = () => { toggleLargeChart(false); openWaypointPopup(); };
      largeModal.querySelector("#onavChartSaveBmBtn").onclick = () => saveCurrentBookmark();
    }

    if (!waypointPopup) {
      waypointPopup = document.createElement("div");
      waypointPopup.id = "oceanWaypointPopup";
      document.body.appendChild(waypointPopup);
    }
  }

  // Tab 키로 대형 해도 토글 (입력창 포커스 중에는 무시)
  window.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    if (!oceanVoyageApi?.isSailing?.()) return;
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    e.preventDefault();
    toggleLargeChart();
  });

  function toggleLargeChart(forceVal) {
    ensureDom();
    largeChartOpen = typeof forceVal === "boolean" ? forceVal : !largeChartOpen;
    largeModal.classList.toggle("open", largeChartOpen);
    if (largeChartOpen) renderLargeChartMeta();
  }

  function getShipLevel() {
    return Math.max(1, Number(state.player?.oceanState?.shipLevel || 1));
  }

  // ---------- 풍향/풍속 물리 계산 (순풍 +20~40% / 측풍 +10~20% / 역풍 -10~25%) ----------
  function updateWind(now) {
    if (now >= wind.nextShiftAt) {
      wind.nextShiftAt = now + 75000 + Math.random() * 60000;
      wind.targetDeg = normDeg(wind.dirDeg + (Math.random() - 0.5) * 95);
      wind.level = 1 + Math.floor(Math.random() * 3); // 1~3단
      wind.knots = wind.level === 1 ? (6 + Math.floor(Math.random() * 5))
        : wind.level === 2 ? (12 + Math.floor(Math.random() * 6))
        : (18 + Math.floor(Math.random() * 7));
    }
    // 목표 풍향으로 부드럽게 회전
    let diff = ((wind.targetDeg - wind.dirDeg + 540) % 360) - 180;
    wind.dirDeg = normDeg(wind.dirDeg + diff * 0.02);
  }

  function getWindRelation(shipHeading = headingDeg) {
    const pb = getShipPartBonuses(state.player?.oceanState);
    const diff = angleDiffDeg(shipHeading, wind.dirDeg);
    const lvScale = wind.level === 1 ? 0.65 : wind.level === 2 ? 0.85 : 1.0;
    if (diff <= 55) {
      // 순풍 (뒤에서 밀어주는 바람): +20% ~ +40% (+ 돛 파츠 보너스)
      const bonus = Math.round((20 + (1 - diff / 55) * 20) * lvScale) + (pb.tailwindBonusPct || 0);
      return { kind: "tailwind", label: `순풍 +${bonus}%`, mult: 1 + bonus / 100, color: "#4ade80" };
    }
    if (diff <= 120) {
      // 측풍 (옆바람): +8% ~ +18% (+ 돛 파츠 절반 보너스)
      const bonus = Math.round((8 + (1 - Math.abs(diff - 85) / 35) * 10) * lvScale) + Math.round((pb.tailwindBonusPct || 0) * 0.4);
      return { kind: "beam", label: `측풍 +${bonus}%`, mult: 1 + bonus / 100, color: "#38bdf8" };
    }
    // 역풍 (정면 바람): -10% ~ -25% (돛 파츠 역풍 저항 적용)
    const rawPen = Math.round((10 + ((diff - 120) / 60) * 15) * lvScale);
    const pen = Math.max(0, Math.round(rawPen * (1 - (pb.headwindResist || 0))));
    return { kind: "headwind", label: pen > 0 ? `역풍 -${pen}%` : "역풍 무효", mult: Math.max(0.75, 1 - pen / 100), color: pen > 0 ? "#fb7185" : "#6ee7b7" };
  }

  function getWindSpeedMult() {
    if (!oceanVoyageApi?.isSailing?.()) return 1.0;
    const pb = getShipPartBonuses(state.player?.oceanState);
    let mult = getWindRelation(headingDeg).mult;
    // 위험 해역(소용돌이/빙산/용암 해류) 내부 진입 시 일시 감속 (선체 파츠 저항 적용)
    if (Number.isFinite(state.pos?.lat)) {
      for (const hz of hazardZones.values()) {
        if (distMeters(state.pos.lat, state.pos.lng, hz.lat, hz.lng) <= hz.radiusM) {
          const slow = 0.35 * (1 - (pb.hazardResist || 0));
          mult *= (1 - slow);
          break;
        }
      }
    }
    return mult;
  }

  // ---------- 웨이포인트 & 항로선 (Lv.10+ 순풍 최적 곡선 태킹 항로 포함) ----------
  function setWaypoint(wp) {
    activeWaypoint = wp ? { ...wp } : null;
    updateRouteVisuals();
    if (activeWaypoint) {
      showBanner?.(`🧭 웨이포인트 설정: ${activeWaypoint.icon || "📍"} ${activeWaypoint.name} (바다 위 항로선 표시)`, 3800, "ok");
    } else {
      autoSailOn = false;
      showBanner?.("🧭 웨이포인트 항로가 해제되었습니다.", 2200);
    }
    renderHudText();
  }

  function clearRouteVisuals() {
    if (routeLine) { try { map.removeLayer(routeLine); } catch (_) {} routeLine = null; }
    if (tackRouteLine) { try { map.removeLayer(tackRouteLine); } catch (_) {} tackRouteLine = null; }
    if (waypointMarker) { try { map.removeLayer(waypointMarker); } catch (_) {} waypointMarker = null; }
  }

  function computeOptimalTackPoint(lat1, lng1, lat2, lng2) {
    // 역풍일 때 바람과 65° 각도로 꺾어 측풍/순풍을 받는 중간 경유점 계산
    const midLat = (lat1 + lat2) * 0.5;
    const midLng = (lng1 + lng2) * 0.5;
    const dLat = lat2 - lat1;
    const dLng = lng2 - lng1;
    const perpLat = -dLng * 0.26;
    const perpLng = dLat * 0.26;
    const candA = { lat: midLat + perpLat, lng: midLng + perpLng };
    const candB = { lat: midLat - perpLat, lng: midLng - perpLng };
    const multA = getWindRelation(bearingDeg(lat1, lng1, candA.lat, candA.lng)).mult;
    const multB = getWindRelation(bearingDeg(lat1, lng1, candB.lat, candB.lng)).mult;
    return multA >= multB ? candA : candB;
  }

  function updateRouteVisuals() {
    if (!oceanVoyageApi?.isSailing?.() || !Number.isFinite(state.pos?.lat)) {
      clearRouteVisuals();
      return;
    }
    const targetLat = activeWaypoint?.lat ?? state.pos.targetLat;
    const targetLng = activeWaypoint?.lng ?? state.pos.targetLng;
    if (!Number.isFinite(targetLat) || !Number.isFinite(targetLng)) {
      clearRouteVisuals();
      return;
    }
    const start = [state.pos.lat, state.pos.lng];
    const end = [targetLat, targetLng];

    // 기본 반투명 빛의 항로선 (점선)
    if (!routeLine) {
      routeLine = L.polyline([start, end], {
        color: "#38bdf8", weight: 3, opacity: 0.78, dashArray: "8, 8", interactive: false
      }).addTo(map);
    } else {
      routeLine.setLatLngs([start, end]);
    }

    // Lv.10+ (초급 항해 레이더 이상): 역풍 시 순풍 최적 곡선 태킹 항로 추천!
    const navTier = getNavTierMeta(getShipLevel()).tier;
    const directBrg = bearingDeg(state.pos.lat, state.pos.lng, targetLat, targetLng);
    const directRel = getWindRelation(directBrg);
    const dM = distMeters(state.pos.lat, state.pos.lng, targetLat, targetLng);
    if (navTier >= 2 && directRel.kind === "headwind" && dM > 220) {
      const mid = computeOptimalTackPoint(state.pos.lat, state.pos.lng, targetLat, targetLng);
      const pts = [start, [mid.lat, mid.lng], end];
      if (!tackRouteLine) {
        tackRouteLine = L.polyline(pts, {
          color: "#facc15", weight: 2.5, opacity: 0.85, dashArray: "4, 7", interactive: false
        }).addTo(map);
      } else {
        tackRouteLine.setLatLngs(pts);
      }
    } else if (tackRouteLine) {
      try { map.removeLayer(tackRouteLine); } catch (_) {}
      tackRouteLine = null;
    }

    // 웨이포인트 마커
    if (activeWaypoint) {
      const html = `<div style="display:flex;flex-direction:column;align-items:center;pointer-events:none;">
        <div style="font-size:20px;filter:drop-shadow(0 0 8px #38bdf8);">${activeWaypoint.icon || "🧭"}</div>
        <div style="font-size:10px;font-weight:900;color:#fef08a;background:rgba(10,18,34,0.88);padding:1px 6px;border-radius:999px;border:1px solid #38bdf8;white-space:nowrap;">${activeWaypoint.name}</div>
      </div>`;
      if (!waypointMarker) {
        waypointMarker = L.marker(end, {
          icon: L.divIcon({ className: "", html, iconSize: [120, 42], iconAnchor: [60, 26] }),
          interactive: false, zIndexOffset: 760
        }).addTo(map);
      } else {
        waypointMarker.setLatLng(end);
      }
    } else if (waypointMarker) {
      try { map.removeLayer(waypointMarker); } catch (_) {}
      waypointMarker = null;
    }
  }

  // ---------- Tier 3 (Lv.20+) 심연 소나: 숨겨진 해양 오브젝트 & 위험 해역 ----------
  function clearSonarMapObjects() {
    for (const o of sonarObjects.values()) {
      if (o.marker) try { map.removeLayer(o.marker); } catch (_) {}
    }
    sonarObjects.clear();
    for (const h of hazardZones.values()) {
      if (h.circle) try { map.removeLayer(h.circle); } catch (_) {}
    }
    hazardZones.clear();
    lastSonarSectorKey = "";
  }

  function refreshSonarFeaturesAround(lat, lng) {
    const tier = getNavTierMeta(getShipLevel()).tier;
    if (tier < 3 || !oceanVoyageApi?.isSailing?.()) {
      if (sonarObjects.size || hazardZones.size) clearSonarMapObjects();
      return;
    }
    const secLat = Math.floor(lat * 25);
    const secLng = Math.floor(lng * 25);
    const secKey = `${secLat}:${secLng}`;
    if (secKey === lastSonarSectorKey) return;
    lastSonarSectorKey = secKey;

    // 너무 멀리 떨어진 이전 소나 객체 정리
    for (const [id, o] of sonarObjects.entries()) {
      if (o.claimed || distMeters(lat, lng, o.lat, o.lng) > 5500) {
        if (o.marker) try { map.removeLayer(o.marker); } catch (_) {}
        sonarObjects.delete(id);
      }
    }
    for (const [id, h] of hazardZones.entries()) {
      if (distMeters(lat, lng, h.lat, h.lng) > 5500) {
        if (h.circle) try { map.removeLayer(h.circle); } catch (_) {}
        hazardZones.delete(id);
      }
    }

    // 결정론적 시드로 현재 해역에 숨겨진 오브젝트 2개 + 위험 해역 1개 생성 (실제 바다 수면 위만!)
    const seedBase = Math.abs(secLat * 73856093 ^ secLng * 19349663) || 17;
    const rand = (k) => {
      const x = Math.sin(seedBase + k * 91.7) * 10000;
      return x - Math.floor(x);
    };

    for (let i = 0; i < 2; i++) {
      const id = `sonar_${secKey}_${i}`;
      if (sonarObjects.has(id)) continue;
      const ang = rand(i * 3 + 1) * Math.PI * 2;
      const distDeg = 0.0045 + rand(i * 3 + 2) * 0.011; // 약 500m ~ 1.7km
      const oLat = lat + Math.sin(ang) * distDeg;
      const oLng = lng + Math.cos(ang) * distDeg;
      if (typeof isMap3dWaterAt === "function" && isMap3dWaterAt(oLat, oLng) === false) continue;
      const tpl = HIDDEN_OBJECT_TYPES[Math.floor(rand(i * 3 + 3) * HIDDEN_OBJECT_TYPES.length)];
      const obj = { id, ...tpl, lat: oLat, lng: oLng, claimed: false, marker: null };
      const html = `<div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;">
        <div style="font-size:22px;filter:drop-shadow(0 0 10px #facc15);">${obj.icon}</div>
        <div style="font-size:9.5px;font-weight:900;color:#fef08a;background:rgba(10,18,34,0.88);padding:1px 6px;border-radius:999px;border:1px solid #facc15;white-space:nowrap;">${obj.name}</div>
      </div>`;
      obj.marker = L.marker([oLat, oLng], {
        icon: L.divIcon({ className: "", html, iconSize: [110, 42], iconAnchor: [55, 24] }),
        zIndexOffset: 740
      }).addTo(map);
      obj.marker.on("click", (ev) => {
        L.DomEvent.stopPropagation(ev);
        interactSonarObject(obj);
      });
      sonarObjects.set(id, obj);
    }

    const hzId = `hazard_${secKey}`;
    if (!hazardZones.has(hzId)) {
      const ang = rand(19) * Math.PI * 2;
      const distDeg = 0.006 + rand(20) * 0.010;
      const hLat = lat + Math.sin(ang) * distDeg;
      const hLng = lng + Math.cos(ang) * distDeg;
      if (!(typeof isMap3dWaterAt === "function" && isMap3dWaterAt(hLat, hLng) === false)) {
        const tpl = HAZARD_TYPES[Math.floor(rand(21) * HAZARD_TYPES.length)];
        const circle = L.circle([hLat, hLng], {
          radius: tpl.radiusM, color: tpl.color, weight: 1.8, dashArray: "6, 6",
          fillColor: tpl.color, fillOpacity: 0.14, interactive: false
        }).addTo(map);
        hazardZones.set(hzId, { id: hzId, ...tpl, lat: hLat, lng: hLng, circle, lastWarnAt: 0 });
      }
    }
  }

  function interactSonarObject(obj) {
    if (!obj || obj.claimed) return;
    const d = distMeters(state.pos.lat, state.pos.lng, obj.lat, obj.lng);
    if (d > 140) {
      setWaypoint({ name: obj.name, icon: obj.icon, lat: obj.lat, lng: obj.lng, kind: "sonar" });
      showBanner?.(`🔊 [${obj.name}]까지 ${formatDist(d)}! 140m 이내로 접근해 인양하세요.`, 3600);
      return;
    }
    obj.claimed = true;
    if (obj.marker) { try { map.removeLayer(obj.marker); } catch (_) {} obj.marker = null; }
    creditGp?.(obj.gold, "myworld_ocean_sonar", `심연 소나 인양 (${obj.name})`);
    const sCfg = OCEAN_BALANCE.SONAR_REWARDS?.[obj.kind];
    const rollStones = (sCfg?.stoneChance == null || Math.random() < sCfg.stoneChance) ? obj.stones : 0;
    const stRes = rollStones > 0 ? grantOceanMagicStonesCapped(state.player, rollStones) : { granted: 0, capped: false, dailyTotal: 0, dailyCap: OCEAN_BALANCE.DAILY_OCEAN_STONE_CAP };
    SFX?.enchantOk?.();
    spawnBurst?.(obj.lat, obj.lng, "#facc15", 95);
    floatText?.(obj.lat, obj.lng, `${obj.icon} +${obj.gold.toLocaleString()}G${stRes.granted > 0 ? ` · 💎+${stRes.granted}` : ""}`, "#fde047");
    showBanner?.(
      `🔊 심연 소나 인양 성공! [${obj.name}]에서 🪙${obj.gold.toLocaleString()}G${stRes.granted > 0 ? ` + 💎마정석 ${stRes.granted}개` : ""} 획득!${stRes.capped ? ` (오늘 해양 마정석 한도 ${stRes.dailyTotal}/${stRes.dailyCap} 달성)` : ""}`,
      5200,
      "ok"
    );
    if (activeWaypoint && activeWaypoint.lat === obj.lat && activeWaypoint.lng === obj.lng) {
      activeWaypoint = null;
      updateRouteVisuals();
    }
    updateHUD?.();
    saveLocal?.();
  }

  // ---------- Tier 4 (Lv.30+) 자동 항해 오토파일럿 & 북마크/좌표 공유 ----------
  function toggleAutoSail() {
    const lv = getShipLevel();
    if (lv < 30) {
      return notifyError?.(`🤖 자동 항해 오토파일럿은 범선 Lv.30 이상에서 해금됩니다! (현재 Lv.${lv})`);
    }
    if (!activeWaypoint) {
      openWaypointPopup();
      return showBanner?.("🧭 오토파일럿을 켜려면 먼저 목적지(웨이포인트)를 선택하세요!", 3400);
    }
    autoSailOn = !autoSailOn;
    showBanner?.(autoSailOn
      ? `🤖 [오토파일럿 ON] ${activeWaypoint.name}까지 풍향을 계산해 자동 항해합니다!`
      : "🤖 [오토파일럿 OFF] 수동 조타로 전환했습니다.", 3600, autoSailOn ? "ok" : undefined);
    renderHudText();
  }

  function saveCurrentBookmark() {
    const os = ensureOceanState(state.player);
    if (!os) return;
    if (getShipLevel() < 30) {
      return notifyError?.(`⭐ 좌표 북마크 저장은 범선 Lv.30 이상(오토파일럿)에서 해금됩니다! (현재 Lv.${getShipLevel()})`);
    }
    if (!Array.isArray(os.bookmarks)) os.bookmarks = [];
    const { x, y } = latLngToGridCoord(state.pos.lat, state.pos.lng);
    const name = prompt("북마크 이름을 입력하세요:", `해역 (${x}, ${y})`);
    if (!name || !name.trim()) return;
    os.bookmarks.push({
      id: `bm_${Date.now()}`,
      name: name.trim().slice(0, 20),
      icon: "⭐",
      lat: state.pos.lat,
      lng: state.pos.lng
    });
    saveLocal?.();
    showBanner?.(`⭐ 북마크 저장 완료: [${name.trim()}] (${x}, ${y})`, 3400, "ok");
  }

  function shareCurrentCoord() {
    const { x, y } = latLngToGridCoord(state.pos.lat, state.pos.lng);
    const dir = degToCompass8(headingDeg);
    const txt = `⛵ [마이월드 해상 좌표] (${x}, ${y}) · 방위 ${dir} ${Math.round(headingDeg)}° · GPS(${state.pos.lat.toFixed(4)}, ${state.pos.lng.toFixed(4)})`;
    try { navigator.clipboard?.writeText?.(txt); } catch (_) {}
    showBanner?.(`📋 파티/길드 공유용 좌표 복사 완료! ${txt}`, 4400, "ok");
  }

  function collectPois() {
    const tier = getNavTierMeta(getShipLevel()).tier;
    const list = [];
    // 🏆 활성 글로벌 해상 돌발 이벤트 보스 (항상 최상단 레이더 핑!)
    const evBoss = window.__mwGetActiveSeaEvent?.();
    if (evBoss && Number.isFinite(evBoss.lat)) {
      list.push({ id: `ev_${evBoss.id}`, name: `🏆 ${evBoss.name}`, icon: evBoss.icon, kind: "sea_event", lat: evBoss.lat, lng: evBoss.lng, color: evBoss.color || "#facc15" });
    }
    // 💀 현상수배 해적 (NPC 선장 + 해적 깃발 유저) 붉은 해골 핑
    const wantedPings = window.__mwGetWantedSeaPings?.() || [];
    wantedPings.forEach((wp) => list.push(wp));
    // 내 항구들 (항상 표시)
    const harbors = (state.structures || []).filter((s) => s && s.type === "HARBOR" && s.ownerId === state.userId);
    harbors.forEach((h, idx) => {
      list.push({ id: h.id, name: `내 항구 #${idx + 1}`, icon: "⚓", kind: "harbor", lat: h.lat, lng: h.lng, color: "#38bdf8" });
    });
    // 주요 던전 & 섬 (Lv.1~9: 던전 기본 / Lv.10+: 미탐험 섬 핑 추가)
    STATIC_WORLD_POIS.forEach((p) => {
      if (p.kind === "island" && tier < 2) return;
      list.push({ ...p, color: p.kind === "dungeon" ? "#c084fc" : "#34d399" });
    });
    // 보물지도 (보유 중)
    const os = ensureOceanState(state.player);
    (os?.treasureMaps || []).filter((m) => !m.claimed).forEach((m) => {
      list.push({ id: m.id, name: `보물섬: ${m.islandName}`, icon: "🗺️", kind: "treasure", lat: m.lat, lng: m.lng, color: "#fde047" });
    });
    // 북마크 (Lv.30+)
    if (tier >= 4 && Array.isArray(os?.bookmarks)) {
      os.bookmarks.forEach((bm) => list.push({ ...bm, kind: "bookmark", color: "#fde047" }));
    }
    return list;
  }

  function openWaypointPopup() {
    ensureDom();
    const pois = collectPois();
    const lv = getShipLevel();
    const rows = pois.map((p, idx) => {
      const d = Number.isFinite(state.pos?.lat) ? distMeters(state.pos.lat, state.pos.lng, p.lat, p.lng) : 0;
      const brg = Number.isFinite(state.pos?.lat) ? degToCompass8(bearingDeg(state.pos.lat, state.pos.lng, p.lat, p.lng)) : "";
      const { x, y } = latLngToGridCoord(p.lat, p.lng);
      return `<div class="onav-wp-item">
        <div style="min-width:0;">
          <div style="font-weight:800;color:#f8fafc;">${p.icon} ${p.name}</div>
          <div style="font-size:10px;color:#94a3b8;">(${x}, ${y}) · ${brg} 방향 · ${formatDist(d)}</div>
        </div>
        <button type="button" class="m-mini onav-pick-wp" data-idx="${idx}" style="border-color:#38bdf8;color:#bae6fd;flex-shrink:0;">항로 지정</button>
      </div>`;
    }).join("");

    waypointPopup.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;">
        <strong style="color:#fde047;font-size:14px;">🧭 웨이포인트 & 항로 설정</strong>
        <button type="button" class="m-mini" id="onavWpCloseBtn">✕</button>
      </div>
      <div style="font-size:11px;color:#cbd5e1;">목적지를 지정하면 바다 위에 항로선·남은 거리·ETA가 표시됩니다.${lv >= 10 ? " (Lv.10+ 역풍 시 황금색 순풍 태킹 항로 추천)" : ""}</div>
      <div style="display:flex;flex-direction:column;gap:5px;max-height:46dvh;overflow-y:auto;">${rows || `<div style="color:#94a3b8;font-size:11px;">등록된 항구/거점이 없습니다.</div>`}</div>
      <div style="display:flex;gap:6px;margin-top:4px;">
        ${activeWaypoint ? `<button type="button" class="m-mini" id="onavWpClearBtn" style="flex:1;border-color:#fb7185;color:#fecaca;">✕ 현재 항로 해제</button>` : ""}
        <button type="button" class="m-mini" id="onavWpBookmarkBtn" style="flex:1;border-color:#facc15;color:#fef08a;">⭐ 현재 위치 북마크 ${lv >= 30 ? "" : "(Lv.30)"}</button>
      </div>
    `;
    waypointPopup.classList.add("open");
    waypointPopup.querySelector("#onavWpCloseBtn").onclick = () => waypointPopup.classList.remove("open");
    waypointPopup.querySelectorAll(".onav-pick-wp").forEach((btn) => {
      btn.onclick = () => {
        const p = pois[Number(btn.dataset.idx)];
        if (p) setWaypoint(p);
        waypointPopup.classList.remove("open");
      };
    });
    const clr = waypointPopup.querySelector("#onavWpClearBtn");
    if (clr) clr.onclick = () => { setWaypoint(null); waypointPopup.classList.remove("open"); };
    waypointPopup.querySelector("#onavWpBookmarkBtn").onclick = () => saveCurrentBookmark();
  }

  // ---------- 레이더 캔버스 렌더링 (콤팩트 HUD + 대형 해도 공용) ----------
  function drawRadar(canvas, isLarge) {
    if (!canvas) return;
    const c = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const R = w / 2 - (isLarge ? 18 : 14);
    const tier = getNavTierMeta(getShipLevel()).tier;

    c.clearRect(0, 0, w, h);

    // 1. 심해 배경 원반
    const bg = c.createRadialGradient(cx, cy, 4, cx, cy, R);
    bg.addColorStop(0, "rgba(14, 58, 92, 0.88)");
    bg.addColorStop(0.7, "rgba(8, 28, 50, 0.92)");
    bg.addColorStop(1, "rgba(5, 14, 28, 0.98)");
    c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.fillStyle = bg; c.fill();

    // 2. 동심원 & 십자선
    c.strokeStyle = "rgba(56, 189, 248, 0.22)";
    c.lineWidth = 1;
    [0.33, 0.66, 1].forEach((f) => {
      c.beginPath(); c.arc(cx, cy, R * f, 0, Math.PI * 2); c.stroke();
    });
    c.beginPath();
    c.moveTo(cx - R, cy); c.lineTo(cx + R, cy);
    c.moveTo(cx, cy - R); c.lineTo(cx, cy + R);
    c.stroke();

    // 3. 회전 스캔 빔 (Sonar / Radar Pulse)
    const sweepGrad = c.createRadialGradient(cx, cy, 2, cx, cy, R);
    sweepGrad.addColorStop(0, "rgba(56, 189, 248, 0.34)");
    sweepGrad.addColorStop(1, "rgba(56, 189, 248, 0.03)");
    c.beginPath();
    c.moveTo(cx, cy);
    c.arc(cx, cy, R, radarSweepRad - 0.55, radarSweepRad);
    c.closePath();
    c.fillStyle = sweepGrad;
    c.fill();

    // 4. 골드 나침반 테두리 & 방위 눈금
    c.beginPath(); c.arc(cx, cy, R + 2, 0, Math.PI * 2);
    c.strokeStyle = "rgba(212, 175, 55, 0.85)"; c.lineWidth = isLarge ? 3 : 2; c.stroke();

    c.font = `900 ${isLarge ? 12 : 9.5}px "JetBrains Mono", monospace`;
    c.textAlign = "center"; c.textBaseline = "middle";
    [
      { lbl: "N", ang: -90, col: "#fde047" },
      { lbl: "E", ang: 0,   col: "#cbd5e1" },
      { lbl: "S", ang: 90,  col: "#cbd5e1" },
      { lbl: "W", ang: 180, col: "#cbd5e1" }
    ].forEach((d) => {
      const rad = (d.ang * Math.PI) / 180;
      c.fillStyle = d.col;
      c.fillText(d.lbl, cx + Math.cos(rad) * (R + (isLarge ? 11 : 8)), cy + Math.sin(rad) * (R + (isLarge ? 11 : 8)));
    });

    // 5. 외곽 풍향 벡터 호(Arc) + 화살표
    const windRad = ((wind.dirDeg - 90) * Math.PI) / 180;
    const rel = getWindRelation(headingDeg);
    c.beginPath();
    c.arc(cx, cy, R - 3, windRad - 0.55, windRad + 0.55);
    c.strokeStyle = rel.color; c.lineWidth = isLarge ? 4 : 3; c.stroke();
    const wx = cx + Math.cos(windRad) * (R - 3);
    const wy = cy + Math.sin(windRad) * (R - 3);
    c.beginPath(); c.arc(wx, wy, isLarge ? 4.5 : 3.5, 0, Math.PI * 2);
    c.fillStyle = "#ffffff"; c.fill();

    const radarRangeM = isLarge ? 6000 : 3000;
    const pLat = state.pos?.lat;
    const pLng = state.pos?.lng;

    if (Number.isFinite(pLat) && Number.isFinite(pLng)) {
      // 6. Tier 3 (Lv.20+) 위험 해역 붉은 경고 영역
      if (tier >= 3) {
        for (const hz of hazardZones.values()) {
          const d = distMeters(pLat, pLng, hz.lat, hz.lng);
          if (d > radarRangeM) continue;
          const bRad = ((bearingDeg(pLat, pLng, hz.lat, hz.lng) - 90) * Math.PI) / 180;
          const rr = (d / radarRangeM) * (R - 10);
          const hx = cx + Math.cos(bRad) * rr;
          const hy = cy + Math.sin(bRad) * rr;
          c.beginPath(); c.arc(hx, hy, isLarge ? 12 : 8, 0, Math.PI * 2);
          c.fillStyle = "rgba(239, 68, 68, 0.32)"; c.fill();
          c.strokeStyle = "#ef4444"; c.lineWidth = 1.4; c.stroke();
        }
        // 숨겨진 오브젝트 노란 점 (난파선·보물상자·어비스 상인선)
        for (const obj of sonarObjects.values()) {
          if (obj.claimed) continue;
          const d = distMeters(pLat, pLng, obj.lat, obj.lng);
          if (d > radarRangeM) continue;
          const bRad = ((bearingDeg(pLat, pLng, obj.lat, obj.lng) - 90) * Math.PI) / 180;
          const rr = (d / radarRangeM) * (R - 10);
          const ox = cx + Math.cos(bRad) * rr;
          const oy = cy + Math.sin(bRad) * rr;
          c.beginPath(); c.arc(ox, oy, isLarge ? 4.5 : 3.5, 0, Math.PI * 2);
          c.fillStyle = "#facc15"; c.fill();
          if (isLarge) {
            c.font = "700 9px 'Noto Sans KR', sans-serif";
            c.fillStyle = "#fef08a";
            c.fillText(obj.name, ox, oy - 9);
          }
        }
      }

      // 7. 주요 거점 방향 인디케이터 (시야 밖은 테두리에 방향 핑!)
      const pois = collectPois();
      pois.forEach((p) => {
        const d = distMeters(pLat, pLng, p.lat, p.lng);
        const bRad = ((bearingDeg(pLat, pLng, p.lat, p.lng) - 90) * Math.PI) / 180;
        const clamped = Math.min(1, d / radarRangeM);
        const rr = clamped * (R - 12);
        const px = cx + Math.cos(bRad) * rr;
        const py = cy + Math.sin(bRad) * rr;
        c.beginPath(); c.arc(px, py, clamped >= 1 ? (isLarge ? 4 : 3) : (isLarge ? 5 : 3.5), 0, Math.PI * 2);
        c.fillStyle = p.color || "#38bdf8"; c.fill();
        if (isLarge || d < radarRangeM * 0.95) {
          c.font = `${isLarge ? 12 : 9}px sans-serif`;
          c.fillText(p.icon, px, py - (isLarge ? 10 : 7));
        }
      });

      // 8. 웨이포인트 점선 항로 (레이더 내부)
      const wpLat = activeWaypoint?.lat ?? state.pos.targetLat;
      const wpLng = activeWaypoint?.lng ?? state.pos.targetLng;
      if (Number.isFinite(wpLat) && Number.isFinite(wpLng)) {
        const d = distMeters(pLat, pLng, wpLat, wpLng);
        const bRad = ((bearingDeg(pLat, pLng, wpLat, wpLng) - 90) * Math.PI) / 180;
        const rr = Math.min(1, d / radarRangeM) * (R - 10);
        const tx = cx + Math.cos(bRad) * rr;
        const ty = cy + Math.sin(bRad) * rr;
        c.save();
        c.setLineDash([4, 4]);
        c.strokeStyle = "#38bdf8"; c.lineWidth = 2;
        c.beginPath(); c.moveTo(cx, cy); c.lineTo(tx, ty); c.stroke();
        c.restore();
        c.beginPath(); c.arc(tx, ty, 4, 0, Math.PI * 2);
        c.fillStyle = "#fde047"; c.fill();
      }
    }

    // 9. 중앙 내 범선 선수(뱃머리) 아이콘
    c.save();
    c.translate(cx, cy);
    c.rotate((headingDeg * Math.PI) / 180);
    c.beginPath();
    c.moveTo(0, isLarge ? -12 : -9);
    c.lineTo(isLarge ? 8 : 6, isLarge ? 9 : 7);
    c.lineTo(0, isLarge ? 5 : 4);
    c.lineTo(isLarge ? -8 : -6, isLarge ? 9 : 7);
    c.closePath();
    c.fillStyle = "#fde047";
    c.strokeStyle = "#0f172a";
    c.lineWidth = 1.5;
    c.fill(); c.stroke();
    c.restore();
  }

  // ---------- 바다 수면 위 바람 결 파티클 ----------
  function drawWindStreaks() {
    if (!windCanvas) return;
    const show = Boolean(oceanVoyageApi?.isSailing?.() && windFxEnabled);
    windCanvas.style.display = show ? "block" : "none";
    if (!show) return;
    const c = windCanvas.getContext("2d");
    const w = windCanvas.width;
    const h = windCanvas.height;
    c.clearRect(0, 0, w, h);

    const rad = ((wind.dirDeg - 90) * Math.PI) / 180;
    const vx = Math.cos(rad) * (wind.knots * 0.42);
    const vy = Math.sin(rad) * (wind.knots * 0.42);

    c.lineCap = "round";
    for (const s of windStreaks) {
      s.x += vx * s.speed;
      s.y += vy * s.speed;
      if (s.x < -80) s.x = w + 40;
      if (s.x > w + 80) s.x = -40;
      if (s.y < -80) s.y = h + 40;
      if (s.y > h + 80) s.y = -40;

      c.strokeStyle = `rgba(224, 242, 254, ${s.alpha})`;
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(s.x, s.y);
      c.lineTo(s.x + Math.cos(rad) * s.len, s.y + Math.sin(rad) * s.len);
      c.stroke();
    }
  }

  function renderHudText() {
    if (!hudWrap) return;
    const lv = getShipLevel();
    const tierMeta = getNavTierMeta(lv);
    const { x, y } = latLngToGridCoord(state.pos?.lat, state.pos?.lng);
    const rel = getWindRelation(headingDeg);
    const baseSpeedMps = calcShipStats(lv).speedMps;
    const greenMult = Date.now() < (state.player?.greenBuffUntil || 0) ? 1.8 : 1.0;
    const effSpeedMps = baseSpeedMps * getWindSpeedMult() * greenMult;
    const effKnots = (effSpeedMps * 0.36).toFixed(1);

    hudWrap.querySelector("#onavCoordTxt").textContent = `[${x}, ${y}] · 대양 항해`;
    hudWrap.querySelector("#onavHdgTxt").textContent = `${degToCompass8(headingDeg)} ${String(Math.round(headingDeg)).padStart(3, "0")}°`;
    hudWrap.querySelector("#onavWindPill").innerHTML = `
      <span>💨 ${wind.knots}kts ${degToCompass16(wind.dirDeg)} (${wind.level}단)</span>
      <span style="color:${rel.color};">${rel.label}</span>
    `;

    const wpLat = activeWaypoint?.lat ?? state.pos?.targetLat;
    const wpLng = activeWaypoint?.lng ?? state.pos?.targetLng;
    if (Number.isFinite(wpLat) && Number.isFinite(wpLng) && Number.isFinite(state.pos?.lat)) {
      const remM = distMeters(state.pos.lat, state.pos.lng, wpLat, wpLng);
      const etaSec = remM / Math.max(1, effSpeedMps);
      hudWrap.querySelector("#onavEtaTxt").textContent = `${formatEta(etaSec)} · ${formatDist(remM)}`;
    } else {
      hudWrap.querySelector("#onavEtaTxt").textContent = "--:-- · 목적지 없음";
    }
    hudWrap.querySelector("#onavSpdTxt").textContent = `${effKnots} kts (${Math.round(effSpeedMps)}m/s)`;

    const tb = hudWrap.querySelector("#onavTierBadge");
    tb.style.color = tierMeta.color;
    tb.textContent = `${tierMeta.icon} ${tierMeta.short} (Lv.${lv})`;

    const ab = hudWrap.querySelector("#onavAutoSailBtn");
    ab.classList.toggle("on", autoSailOn && lv >= 30);
    ab.textContent = lv >= 30 ? (autoSailOn ? "AUTO ON" : "AUTO OFF") : "🔒 Lv.30";

    if (largeChartOpen) renderLargeChartMeta();
  }

  function renderLargeChartMeta() {
    if (!largeModal) return;
    const lv = getShipLevel();
    const tierMeta = getNavTierMeta(lv);
    const rel = getWindRelation(headingDeg);
    const { x, y } = latLngToGridCoord(state.pos?.lat, state.pos?.lng);
    const wpTxt = activeWaypoint
      ? `${activeWaypoint.icon} <b>${activeWaypoint.name}</b> (${formatDist(distMeters(state.pos.lat, state.pos.lng, activeWaypoint.lat, activeWaypoint.lng))})`
      : "미지정";

    largeModal.querySelector("#onavChartMeta").innerHTML = `
      <div>📍 현재 좌표: <b style="color:#fde047;">(${x}, ${y})</b> · 방위 <b>${degToCompass8(headingDeg)} ${Math.round(headingDeg)}°</b></div>
      <div>💨 실시간 풍향: <b>${degToCompass16(wind.dirDeg)} · ${wind.knots} kts (${wind.level}단)</b> — <b style="color:${rel.color};">${rel.label}</b></div>
      <div>🎯 웨이포인트: ${wpTxt}</div>
      <div>🔊 심연 소나 탐지: 숨겨진 오브젝트 <b style="color:#facc15;">${Array.from(sonarObjects.values()).filter((o) => !o.claimed).length}</b> · 위험 해역 <b style="color:#fb7185;">${hazardZones.size}</b></div>
    `;
    largeModal.querySelector("#onavChartEvolution").innerHTML = NAV_TIERS.map((t) => {
      const unlocked = lv >= t.minLv;
      return `<div style="color:${unlocked ? "#e2e8f0" : "#64748b"};">
        ${unlocked ? "✅" : "🔒"} <b style="color:${unlocked ? t.color : "#64748b"};">Lv.${t.minLv}${t.maxLv < 90 ? `~${t.maxLv}` : "+"} ${t.name}</b>
      </div>`;
    }).join("");
  }

  // ---------- 메인 틱 (myworld-app 게임 루프에서 호출) ----------
  function tick(now) {
    ensureDom();
    const sailing = Boolean(oceanVoyageApi?.isSailing?.());
    if (!sailing) {
      if (hudWrap && hudWrap.style.display !== "none") hudWrap.style.display = "none";
      if (windCanvas && windCanvas.style.display !== "none") windCanvas.style.display = "none";
      if (largeChartOpen) toggleLargeChart(false);
      if (waypointPopup?.classList.contains("open")) waypointPopup.classList.remove("open");
      autoSailOn = false;
      clearRouteVisuals();
      clearSonarMapObjects();
      return;
    }

    // 첫 출항 내비게이션 튜토리얼 1회 안내
    const os = ensureOceanState(state.player);
    if (os && !os.navTutorialSeen) {
      os.navTutorialSeen = true;
      saveLocal?.();
      showBanner?.("🧭 [요트 내비게이션] 우측 레이더에서 목적지 항로를 찍고 순풍(초록 화살표)을 타면 최대 +40% 가속! (Tab키: 대형 해도)", 7500, "ok");
    }

    if (hudWrap && hudWrap.style.display !== "flex") hudWrap.style.display = "flex";
    updateWind(now);

    // 선수 방위각(Heading) 갱신
    if (Number.isFinite(state.pos?.targetLat) && Number.isFinite(state.pos?.targetLng)) {
      if (distMeters(state.pos.lat, state.pos.lng, state.pos.targetLat, state.pos.targetLng) > 3) {
        headingDeg = bearingDeg(state.pos.lat, state.pos.lng, state.pos.targetLat, state.pos.targetLng);
      }
    } else if (lastPosLat !== null && distMeters(lastPosLat, lastPosLng, state.pos.lat, state.pos.lng) > 2) {
      headingDeg = bearingDeg(lastPosLat, lastPosLng, state.pos.lat, state.pos.lng);
    }
    lastPosLat = state.pos.lat;
    lastPosLng = state.pos.lng;

    // 웨이포인트 도착 체크
    if (activeWaypoint && distMeters(state.pos.lat, state.pos.lng, activeWaypoint.lat, activeWaypoint.lng) < 90) {
      showBanner?.(`🎯 웨이포인트 도착: ${activeWaypoint.icon || "🧭"} ${activeWaypoint.name}!`, 4000, "ok");
      SFX?.coin?.();
      activeWaypoint = null;
      autoSailOn = false;
    }

    // Tier 4 (Lv.30+) 오토파일럿 자동 항해 (역풍 시 자동 태킹 경유점 활용)
    if (autoSailOn && activeWaypoint && getShipLevel() >= 30 && now - lastAutoSailTickAt > 900) {
      lastAutoSailTickAt = now;
      const directBrg = bearingDeg(state.pos.lat, state.pos.lng, activeWaypoint.lat, activeWaypoint.lng);
      const dToWp = distMeters(state.pos.lat, state.pos.lng, activeWaypoint.lat, activeWaypoint.lng);
      if (getWindRelation(directBrg).kind === "headwind" && dToWp > 350) {
        const tack = computeOptimalTackPoint(state.pos.lat, state.pos.lng, activeWaypoint.lat, activeWaypoint.lng);
        state.pos.targetLat = tack.lat;
        state.pos.targetLng = tack.lng;
      } else {
        state.pos.targetLat = activeWaypoint.lat;
        state.pos.targetLng = activeWaypoint.lng;
      }
    }

    // Tier 3 (Lv.20+) 심연 소나 스캔 & 위험 해역 근접 경보
    refreshSonarFeaturesAround(state.pos.lat, state.pos.lng);
    if (getNavTierMeta(getShipLevel()).tier >= 3) {
      for (const hz of hazardZones.values()) {
        const d = distMeters(state.pos.lat, state.pos.lng, hz.lat, hz.lng);
        if (d < hz.radiusM + 80 && now - (hz.lastWarnAt || 0) > 12000) {
          hz.lastWarnAt = now;
          showBanner?.(`⚠️ [심연 소나 경보] 전방에 ${hz.icon} ${hz.name} 감지! 우회 항해를 권장합니다.`, 4200);
        }
      }
    }

    updateRouteVisuals();
    radarSweepRad = (radarSweepRad + 0.09) % (Math.PI * 2);
    drawRadar(radarCanvas, false);
    if (largeChartOpen) drawRadar(largeCanvas, true);
    drawWindStreaks();

    if (now - lastHudDomAt > 350) {
      lastHudDomAt = now;
      renderHudText();
    }
  }

  return {
    tick,
    getWindSpeedMult,
    getWindRelation,
    setWaypoint,
    toggleLargeChart,
    toggleAutoSail
  };
}
