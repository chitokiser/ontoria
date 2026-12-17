// 🏛️ 리스본 코메르시우 광장 · 거래소 광장 (v0.552)
//  - 실제 광장(Praça do Comércio · 38.7075, -9.1364) 위치·방향·크기에 맞춰 원근 보정한 광장 그림을 지도에 고정
//    (그림은 위성 z18 메르카토르 픽셀 공간으로 미리 변환됨 → 줌 z 에서 가로 SAT_W·2^(z-18) px)
//  - 건물에 마우스를 올리면 해당 건물 외곽 라인만 빛남(평소엔 꺼짐) · 터치는 탭 순간 반짝인 뒤 입장
//  - 건물 클릭 → 모달이 아닌 전체 화면 거래소 페이지 (장비물품 / 영지·섬 매매 / 금거래소 준비 중)

export const TRADE_PLAZA = {
  id: "lisbon_trade_plaza",
  name: "코메르시우 거래소 광장",
  // 그림 왼쪽 위 / 오른쪽 아래 경계 (위성 z18 픽셀 경계와 정확히 일치)
  nw: [38.709039121596554, -9.13800048828125],
  se: [38.70657937034415, -9.13519287109375],
  satW: 524, // z18 기준 가로 px
  satH: 589,
  statue: [38.707565, -9.136475], // 기마상(분수) 중심
  warp: [38.70731, -9.136473], // 워프 도착: 분수 남쪽 광장 바닥
  base: "../assets/images/worldmap/plaza/trade_plaza.webp?v=0.552"
};

const IMG = "../assets/images/worldmap/plaza/";
// 건물별 정보 · 판정 다각형(그림 비율 좌표 0~1) · 이름표 위치
export const PLAZA_HALLS = {
  equip: {
    key: "equip", glow: "west", color: "#fb923c", glowRgb: "251,146,60",
    icon: "⚔️", title: "장비물품거래소", en: "ARMORY & GOODS EXCHANGE",
    desc: "모험가들이 장비와 물품을 사고파는 서쪽 상점가",
    hero: IMG + "hall_equip.webp?v=0.552",
    tag: [0.215, 0.6],
    hit: [[0.05, 0.422], [0.108, 0.404], [0.162, 0.415], [0.221, 0.47], [0.254, 0.556], [0.291, 0.66], [0.336, 0.763], [0.35, 0.816], [0.322, 0.838], [0.243, 0.837], [0.213, 0.782], [0.148, 0.636], [0.086, 0.532]]
  },
  land: {
    key: "land", glow: "east", color: "#facc15", glowRgb: "250,204,21",
    icon: "🏰", title: "영지·섬매매거래소", en: "TERRITORY & ISLAND EXCHANGE",
    desc: "영지와 섬의 소유권을 거래하는 동쪽 성채 등기소",
    hero: IMG + "hall_land.webp?v=0.552",
    tag: [0.875, 0.44],
    hit: [[0.793, 0.243], [0.868, 0.222], [0.906, 0.243], [0.918, 0.357], [0.948, 0.433], [0.947, 0.498], [0.961, 0.558], [0.97, 0.634], [0.924, 0.652], [0.877, 0.642], [0.863, 0.606], [0.839, 0.594], [0.826, 0.52], [0.805, 0.48], [0.78, 0.395], [0.798, 0.335]]
  },
  gold: {
    key: "gold", glow: "north", color: "#38bdf8", glowRgb: "56,189,248",
    icon: "🪙", title: "금거래소", en: "GOLD EXCHANGE", soon: true,
    desc: "시계탑 아래 왕립 금 거래소 — 추후 구현 예정",
    hero: IMG + "hall_gold.webp?v=0.552",
    tag: [0.45, 0.35],
    hit: [[0.279, 0.38], [0.238, 0.211], [0.277, 0.179], [0.369, 0.148], [0.362, 0.085], [0.384, 0.017], [0.432, 0.077], [0.449, 0.131], [0.549, 0.094], [0.597, 0.097], [0.623, 0.294], [0.531, 0.319], [0.283, 0.382]]
  }
};

// 광장 그림 바닥 외곽(그림 비율 좌표) — 기차 등이 이 안으로 들어오면 숨김 (v0.553)
const PLAZA_FOOTPRINT = [[0.823,0.035],[0.752,0.037],[0.747,0.060],[0.692,0.041],[0.538,0.106],[0.441,0.114],[0.376,0.000],[0.358,0.161],[0.137,0.209],[0.111,0.262],[0.057,0.255],[0.051,0.281],[0.000,0.292],[0.000,0.336],[0.312,0.999],[0.376,0.999],[0.514,0.949],[0.515,0.922],[0.740,0.864],[0.791,0.879],[0.999,0.830],[0.978,0.764],[0.999,0.663],[0.960,0.642],[0.949,0.493],[0.893,0.370],[0.908,0.300]];
export function isInTradePlaza(lat, lng) {
  const T = TRADE_PLAZA;
  if (!(lat <= T.nw[0] && lat >= T.se[0] && lng >= T.nw[1] && lng <= T.se[1])) return false;
  const x = (lng - T.nw[1]) / (T.se[1] - T.nw[1]), y = (T.nw[0] - lat) / (T.nw[0] - T.se[0]);
  let c = false;
  for (let i = 0, j = PLAZA_FOOTPRINT.length - 1; i < PLAZA_FOOTPRINT.length; j = i++) {
    const [xi, yi] = PLAZA_FOOTPRINT[i], [xj, yj] = PLAZA_FOOTPRINT[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
// 🧱 공용 가림 판정: 대형 오브젝트 그림 안에 있는 이동체(기차 등)를 숨길 때 사용
export function registerMapOccluder(fn) {
  const w = window;
  if (!Array.isArray(w.__mwOccluders)) w.__mwOccluders = [];
  if (!w.__mwOccluders.includes(fn)) w.__mwOccluders.push(fn);
  if (!w.__mwIsOccluded) w.__mwIsOccluded = (lat, lng) => { try { return w.__mwOccluders.some((f) => f(lat, lng)); } catch (_) { return false; } };
}

export function getTradePlazaWarpPoint() {
  return { lat: TRADE_PLAZA.warp[0], lng: TRADE_PLAZA.warp[1] };
}

let styleInjected = false;
function injectStyle() {
  if (styleInjected) return;
  styleInjected = true;
  const css = document.createElement("style");
  css.textContent = `
    .tp-wrap { background: none !important; border: none !important; }
    .tp-plaza { position: relative; width: 100%; height: 100%; pointer-events: none; }
    .tp-plaza > img { position: absolute; inset: 0; width: 100%; height: 100%; user-select: none; -webkit-user-drag: none; }
    .tp-plaza > img.tp-base { filter: drop-shadow(0 6px 10px rgba(0,0,0,0.45)); }
    .tp-plaza > img.tp-glow { opacity: 0; transition: opacity .22s ease, filter .22s ease; }
    .tp-plaza.hot-equip > img.tp-glow-west,
    .tp-plaza.hot-land > img.tp-glow-east,
    .tp-plaza.hot-gold > img.tp-glow-north { opacity: 1; animation: tpPulse 1.6s ease-in-out infinite; }
    .tp-plaza.hot-equip > img.tp-glow-west { --tpg: 251,146,60; }
    .tp-plaza.hot-land > img.tp-glow-east { --tpg: 250,204,21; }
    .tp-plaza.hot-gold > img.tp-glow-north { --tpg: 56,189,248; }
    @keyframes tpPulse {
      0%,100% { filter: drop-shadow(0 0 3px rgba(var(--tpg),.95)) drop-shadow(0 0 9px rgba(var(--tpg),.55)); }
      50% { filter: drop-shadow(0 0 5px rgba(var(--tpg),1)) drop-shadow(0 0 16px rgba(var(--tpg),.8)); }
    }
    .tp-plaza svg { position: absolute; inset: 0; z-index: 1; width: 100%; height: 100%; pointer-events: none; overflow: visible; }
    .tp-plaza svg polygon { fill: rgba(0,0,0,0); stroke: none; pointer-events: all; cursor: pointer; }
    .tp-tag { position: absolute; z-index: 2; transform: translate(-50%, -50%); pointer-events: auto; cursor: pointer;
      display: flex; flex-direction: column; align-items: center; gap: 1px; padding: 5px 13px 6px;
      border-radius: 10px; white-space: nowrap; font-family: 'Noto Sans KR', sans-serif;
      background: linear-gradient(180deg, rgba(15,23,42,.92), rgba(30,22,8,.9));
      border: 1px solid rgba(var(--tc),.55);
      box-shadow: 0 6px 18px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.08), 0 0 0 1px rgba(0,0,0,.4);
      transition: transform .2s cubic-bezier(.22,1,.36,1), box-shadow .2s ease, border-color .2s ease; }
    .tp-tag::before, .tp-tag::after { content: ""; position: absolute; top: 50%; width: 6px; height: 6px; margin-top: -3px;
      background: rgb(var(--tc)); transform: rotate(45deg); box-shadow: 0 0 6px rgba(var(--tc),.9); }
    .tp-tag::before { left: -4px; } .tp-tag::after { right: -4px; }
    .tp-tag b { font-size: 12.5px; font-weight: 900; letter-spacing: .02em;
      background: linear-gradient(180deg, #fff7d6 0%, rgb(var(--tc)) 85%); -webkit-background-clip: text; background-clip: text; color: transparent;
      filter: drop-shadow(0 1px 1px rgba(0,0,0,.8)); }
    .tp-tag small { font: 800 7.5px 'JetBrains Mono', monospace; letter-spacing: .22em; color: rgba(var(--tc),.75); }
    .tp-tag em { font-style: normal; font-size: 8.5px; font-weight: 800; color: #cbd5e1; padding: 0 6px; border-radius: 99px;
      background: rgba(148,163,184,.18); border: 1px solid rgba(148,163,184,.35); margin-top: 1px; }
    .tp-tag.hot { transform: translate(-50%, -50%) scale(1.08); border-color: rgba(var(--tc),1);
      box-shadow: 0 8px 22px rgba(0,0,0,.6), 0 0 18px rgba(var(--tc),.55), inset 0 1px 0 rgba(255,255,255,.12); }
    .tp-plaza.no-tags .tp-tag { display: none; }
    .tp-plaza.compact .tp-tag { padding: 3px 9px 4px; border-radius: 8px; }
    .tp-plaza.compact .tp-tag small { display: none; }
    .tp-plaza.compact .tp-tag b { font-size: 10.5px; }
    .tp-plaza.compact .tp-tag em { font-size: 7.5px; }

    /* ── 전체 화면 거래소 페이지 ── */
    #marketModal.tp-page { padding: 0; place-items: stretch; background: #05070d; backdrop-filter: none;
      animation: tpPageIn .32s cubic-bezier(.22,1,.36,1); }
    @keyframes tpPageIn { from { opacity: 0; transform: scale(1.03); } to { opacity: 1; transform: none; } }
    #marketModal.tp-page .modal-card { max-width: none; width: 100vw; height: 100vh; height: 100dvh; max-height: none;
      border-radius: 0; border: none; padding: 0; display: flex; flex-direction: column; overflow: hidden;
      background: radial-gradient(120% 60% at 50% 0%, rgba(var(--tc),.10), transparent 60%), linear-gradient(180deg, #0b1120, #070a12); }
    #marketModal.tp-page .modal-card > h3, #marketModal.tp-page #closeMarketBtn, #marketModal.tp-page .modal-x-btn { display: none !important; }
    #marketModal.tp-page #marketTabs { margin: 10px 16px 0; }
    #marketModal.tp-land #marketTabs { display: none; }
    #marketModal.tp-equip #marketTabs [data-mkt="territory"] { display: none; }
    #marketModal.tp-page #marketModalBody { flex: 1; max-height: none !important; padding: 10px 16px calc(18px + env(safe-area-inset-bottom)); }
    .tp-head { position: relative; flex: none; display: flex; align-items: flex-end; gap: 14px; min-height: 132px;
      padding: calc(12px + env(safe-area-inset-top)) 16px 14px; overflow: hidden; border-bottom: 1px solid rgba(var(--tc),.35); }
    .tp-head .tp-hero { position: absolute; inset: 0; background-size: cover; background-position: center 35%;
      filter: saturate(1.1) brightness(.55); transform: scale(1.06); }
    .tp-head::after { content: ""; position: absolute; inset: 0;
      background: linear-gradient(180deg, rgba(5,7,13,.15) 0%, rgba(5,7,13,.55) 55%, rgba(7,10,18,.98) 100%); }
    .tp-head > * { position: relative; z-index: 1; }
    .tp-back { position: absolute !important; top: calc(10px + env(safe-area-inset-top)); left: 12px; z-index: 2 !important;
      display: inline-flex; align-items: center; gap: 6px; padding: 7px 13px; border-radius: 99px; cursor: pointer;
      font: 800 12px 'Noto Sans KR', sans-serif; color: #f8fafc; background: rgba(15,23,42,.72);
      border: 1px solid rgba(255,255,255,.18); backdrop-filter: blur(6px); }
    .tp-back:hover { border-color: rgba(var(--tc),.8); }
    .tp-crest { width: 54px; height: 54px; flex: none; display: grid; place-items: center; font-size: 26px; border-radius: 14px;
      background: linear-gradient(160deg, rgba(var(--tc),.28), rgba(15,23,42,.9)); border: 1px solid rgba(var(--tc),.6);
      box-shadow: 0 0 22px rgba(var(--tc),.35); }
    .tp-ttl { min-width: 0; }
    .tp-ttl small { display: block; font: 800 9.5px 'JetBrains Mono', monospace; letter-spacing: .28em; color: rgba(var(--tc),.85); }
    .tp-ttl h2 { margin: 2px 0 2px; font: 900 clamp(20px, 5.4vw, 28px)/1.15 'Noto Sans KR', sans-serif;
      background: linear-gradient(180deg, #fffbeb, rgb(var(--tc))); -webkit-background-clip: text; background-clip: text; color: transparent; }
    .tp-ttl p { margin: 0; font-size: 11.5px; color: #cbd5e1; }
    #tpGoldPage { position: fixed; inset: 0; z-index: 2000; display: none; flex-direction: column; background: #05070d; overflow: auto; }
    #tpGoldPage.open { display: flex; animation: tpPageIn .32s cubic-bezier(.22,1,.36,1); }
    .tp-soon { margin: 22px auto; max-width: 460px; width: calc(100% - 32px); text-align: center; padding: 22px 18px; border-radius: 16px;
      background: linear-gradient(160deg, rgba(56,189,248,.10), rgba(15,23,42,.9)); border: 1px solid rgba(56,189,248,.35); color: #e2e8f0; }
    .tp-soon .tp-badge { display: inline-block; padding: 4px 12px; border-radius: 99px; font-size: 11px; font-weight: 900; letter-spacing: .08em;
      color: #0b1120; background: linear-gradient(90deg, #7dd3fc, #fde68a); margin-bottom: 10px; }
    .tp-soon h4 { margin: 0 0 6px; font-size: 17px; font-weight: 900; color: #fde68a; }
    .tp-soon p { margin: 0; font-size: 12.5px; line-height: 1.6; color: #94a3b8; }
  `;
  document.head.appendChild(css);
}

const rgbOf = (h) => h.glowRgb;

export function initTradePlaza({ map, L, openMarketModal, showBanner } = {}) {
  if (!map || !L) return null;
  injectStyle();
  registerMapOccluder(isInTradePlaza);
  const T = TRADE_PLAZA;
  let marker = null;

  function iconPx() {
    const k = Math.pow(2, map.getZoom() - 18);
    return [Math.round(T.satW * k), Math.round(T.satH * k)];
  }
  function buildIcon() {
    const [w, h] = iconPx();
    const polys = Object.values(PLAZA_HALLS)
      .map((hl) => `<polygon data-hall="${hl.key}" points="${hl.hit.map(([x, y]) => `${Math.round(x * 1000)},${Math.round(y * 1000)}`).join(" ")}"/>`)
      .join("");
    const tags = Object.values(PLAZA_HALLS)
      .map((hl) => `<div class="tp-tag" data-hall="${hl.key}" style="left:${hl.tag[0] * 100}%;top:${hl.tag[1] * 100}%;--tc:${rgbOf(hl)}">
          <small>${hl.en}</small><b>${hl.icon} ${hl.title}</b>${hl.soon ? "<em>추후 구현 예정</em>" : ""}</div>`)
      .join("");
    return L.divIcon({
      className: "tp-wrap",
      html: `<div class="tp-plaza${map.getZoom() < 17 ? " no-tags" : map.getZoom() < 18 ? " compact" : ""}">
        <img class="tp-base" src="${T.base}" alt="${T.name}" draggable="false" />
        <img class="tp-glow tp-glow-west" src="${IMG}trade_plaza_glow_west.webp?v=0.552" alt="" draggable="false" />
        <img class="tp-glow tp-glow-east" src="${IMG}trade_plaza_glow_east.webp?v=0.552" alt="" draggable="false" />
        <img class="tp-glow tp-glow-north" src="${IMG}trade_plaza_glow_north.webp?v=0.552" alt="" draggable="false" />
        <svg viewBox="0 0 1000 1000" preserveAspectRatio="none">${polys}</svg>
        ${tags}
      </div>`,
      iconSize: [w, h],
      iconAnchor: [0, 0]
    });
  }

  let hot = null;
  function setHot(key) {
    if (hot === key) return;
    hot = key;
    const root = marker?.getElement()?.querySelector(".tp-plaza");
    if (!root) return;
    for (const k of Object.keys(PLAZA_HALLS)) root.classList.toggle(`hot-${k}`, k === key);
    root.querySelectorAll(".tp-tag").forEach((t) => t.classList.toggle("hot", t.dataset.hall === key));
  }

  function bind() {
    const el = marker?.getElement();
    if (!el) return;
    hot = null;
    el.querySelectorAll("[data-hall]").forEach((n) => {
      const key = n.dataset.hall;
      n.addEventListener("mouseenter", () => setHot(key));
      n.addEventListener("mouseleave", () => setHot(null));
      n.addEventListener("click", (e) => {
        try { L.DomEvent.stop(e); } catch (_) {}
        setHot(key);
        // 터치 기기: 라인이 잠깐 빛난 뒤 입장
        const coarse = window.matchMedia?.("(hover: none)")?.matches;
        setTimeout(() => { openHall(key); setHot(null); }, coarse ? 320 : 120);
      });
      try { L.DomEvent.disableClickPropagation(n); L.DomEvent.disableScrollPropagation?.(n); } catch (_) {}
    });
  }

  function updateVisibility() {
    const el = marker?.getElement();
    if (!el) return;
    el.style.display = map.getZoom() >= 14 ? "" : "none";
  }
  function rebuild() {
    if (!marker) return;
    marker.setIcon(buildIcon());
    bind();
    updateVisibility();
  }

  marker = L.marker(T.nw, { icon: buildIcon(), zIndexOffset: -900, keyboard: false, riseOnHover: false, interactive: false }).addTo(map);
  bind();
  updateVisibility();
  map.on("zoomend", rebuild);

  // ── 전체 화면 거래소 페이지 ──
  const headHtml = (hl) => `
    <div class="tp-hero" style="background-image:url('${hl.hero}')"></div>
    <button type="button" class="tp-back" data-tp-back>← 광장으로</button>
    <div class="tp-crest">${hl.icon}</div>
    <div class="tp-ttl"><small>${hl.en}</small><h2>${hl.title}</h2><p>${hl.desc}</p></div>`;

  function closePages() {
    const mm = document.getElementById("marketModal");
    if (mm?.classList.contains("tp-page")) mm.classList.remove("open");
    document.getElementById("tpGoldPage")?.classList.remove("open");
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && (document.getElementById("tpGoldPage")?.classList.contains("open") || document.getElementById("marketModal")?.classList.contains("tp-page"))) closePages();
  });

  function openGoldPage(hl) {
    let pg = document.getElementById("tpGoldPage");
    if (!pg) {
      pg = document.createElement("div");
      pg.id = "tpGoldPage";
      document.body.appendChild(pg);
      pg.addEventListener("click", (e) => { if (e.target.closest("[data-tp-back]")) closePages(); });
    }
    pg.style.setProperty("--tc", rgbOf(hl));
    pg.innerHTML = `<div class="tp-head">${headHtml(hl)}</div>
      <div class="tp-soon"><span class="tp-badge">COMING SOON · 추후 구현 예정</span>
        <h4>🪙 왕립 금거래소 준비 중</h4>
        <p>시계탑 아래 금고에서 골드와 금(金)을 사고파는 거래소가 곧 문을 엽니다.<br>오픈 소식은 공지로 알려드릴게요.</p></div>`;
    pg.classList.add("open");
  }

  function openHall(key) {
    const hl = PLAZA_HALLS[key];
    if (!hl) return;
    if (hl.soon) { openGoldPage(hl); return; }
    const mm = document.getElementById("marketModal");
    const card = mm?.querySelector(".modal-card");
    if (!mm || !card || typeof openMarketModal !== "function") { showBanner?.("거래소를 열 수 없습니다."); return; }
    let head = card.querySelector(".tp-head");
    if (!head) {
      head = document.createElement("div");
      head.className = "tp-head";
      card.insertBefore(head, card.firstChild);
      head.addEventListener("click", (e) => { if (e.target.closest("[data-tp-back]")) closePages(); });
    }
    head.innerHTML = headHtml(hl);
    mm.classList.remove("tp-equip", "tp-land");
    mm.classList.add("tp-page", `tp-${key}`);
    mm.style.setProperty("--tc", rgbOf(hl));
    openMarketModal(key === "land" ? "territory" : "browse");
  }

  // 거래소 모달이 닫히면 페이지 모드 해제 (다른 곳에서 열 때는 기존 모달 그대로)
  const mm = document.getElementById("marketModal");
  if (mm && "MutationObserver" in window) {
    new MutationObserver(() => {
      if (!mm.classList.contains("open") && mm.classList.contains("tp-page")) {
        mm.classList.remove("tp-page", "tp-equip", "tp-land");
        mm.querySelector(".tp-head")?.remove();
      }
    }).observe(mm, { attributes: true, attributeFilter: ["class"] });
  }

  return {
    getMarker: () => marker,
    openHall,
    focus: (zoom) => map.setView(T.statue, zoom ?? 18, { animate: true })
  };
}
