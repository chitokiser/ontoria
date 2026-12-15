// ============================================================
// 🔧 범선 4부위 파츠 제작소 + 🚢 대항해 해상 무역 시스템 (Ocean Trade & Parts · v0.439)
import { OCEAN_BALANCE } from "./ocean-balance.js?v=0.502";
//  1) 범선 4부위 파츠 (돛 · 대포 · 선수상 · 선체):
//     - 해양 희귀 재료(🐙 크라켄 촉수 · 🐋 용연향 · 🏴‍☠️ 해적 금화주화) + 골드로 제작·장착
//     - 돛(순풍 가속/역풍 저항), 대포(ATK/사거리), 선수상(해양 피해/전리품), 선체(방어/적재량/위험해역 저항)
//  2) 대항해 해상 무역 & 시세 차익 루프:
//     - 내 항구 또는 NPC 자유 무역항에서 지역 특산물 선적 → 먼 항구로 항해해 매각 (거리 비례 최대 5배 수익!)
//     - 10분마다 실시간 시세 변동(85%~135%) + 화물 적재 중 해적선 격침 시 호위 보너스
// ============================================================

export const SHIP_PARTS_CATALOG = {
  sail: [
    {
      id: "sail_t1", slot: "sail", tier: 1, icon: "⛵", name: "강풍 캔버스 돛",
      costGold: 25000, mats: { whaleAmbergris: 3 },
      tailwindBonusPct: 15, headwindResist: 0.30,
      desc: "순풍 가속 +15% · 역풍 감속 30% 경감"
    },
    {
      id: "sail_t2", slot: "sail", tier: 2, icon: "🔮", name: "룬 마력 돛",
      costGold: 120000, mats: { whaleAmbergris: 10, pirateDoubloon: 5 },
      tailwindBonusPct: 30, headwindResist: 0.60,
      desc: "순풍 가속 +30% · 역풍 감속 60% 경감"
    },
    {
      id: "sail_t3", slot: "sail", tier: 3, icon: "🐉", name: "고대 용익 돛",
      costGold: 450000, mats: { whaleAmbergris: 25, krakenTentacle: 15 },
      tailwindBonusPct: 50, headwindResist: 1.0,
      desc: "순풍 가속 +50% · 역풍 감속 완전 무효"
    }
  ],
  cannon: [
    {
      id: "cannon_t1", slot: "cannon", tier: 1, icon: "💣", name: "철갑 속사포",
      costGold: 30000, mats: { pirateDoubloon: 4 },
      atkMult: 0.25, rangeBonusM: 15,
      desc: "범선 공격력 +25% · 대포 사거리 +15m"
    },
    {
      id: "cannon_t2", slot: "cannon", tier: 2, icon: "❄️", name: "빙결 서리포",
      costGold: 140000, mats: { krakenTentacle: 8, pirateDoubloon: 8 },
      atkMult: 0.55, rangeBonusM: 30,
      desc: "범선 공격력 +55% · 사거리 +30m · 적 빙결 감속"
    },
    {
      id: "cannon_t3", slot: "cannon", tier: 3, icon: "🔥", name: "심연 화염포",
      costGold: 500000, mats: { krakenTentacle: 20, whaleAmbergris: 15 },
      atkMult: 1.10, rangeBonusM: 50,
      desc: "범선 공격력 +110% · 사거리 +50m · 화염 폭격"
    }
  ],
  figurehead: [
    {
      id: "fig_t1", slot: "figurehead", tier: 1, icon: "🪽", name: "발키리 선수상",
      costGold: 28000, mats: { krakenTentacle: 3 },
      seaDmgMult: 0.20, lootBonusPct: 10,
      desc: "해양 몬스터·해적선 추가 피해 +20% · 전리품 +10%"
    },
    {
      id: "fig_t2", slot: "figurehead", tier: 2, icon: "🐙", name: "크라켄 선수상",
      costGold: 150000, mats: { krakenTentacle: 12, whaleAmbergris: 6 },
      seaDmgMult: 0.45, lootBonusPct: 22,
      desc: "해양 추가 피해 +45% · 전리품 +22%"
    },
    {
      id: "fig_t3", slot: "figurehead", tier: 3, icon: "👑", name: "고대 황금룡 선수상",
      costGold: 520000, mats: { krakenTentacle: 25, pirateDoubloon: 20 },
      seaDmgMult: 0.90, lootBonusPct: 35,
      desc: "해양 추가 피해 +90% · 전리품 골드 +35%"
    }
  ],
  hull: [
    {
      id: "hull_t1", slot: "hull", tier: 1, icon: "🪵", name: "참나무 이중 선체",
      costGold: 22000, mats: { pirateDoubloon: 3 },
      defMult: 0.25, cargoCap: 60, hazardResist: 0.25,
      desc: "범선 방어력 +25% · 화물 적재량 60상자 · 위험해역 저항 25%"
    },
    {
      id: "hull_t2", slot: "hull", tier: 2, icon: "🛡️", name: "강철 장갑 선체",
      costGold: 130000, mats: { pirateDoubloon: 10, whaleAmbergris: 8 },
      defMult: 0.60, cargoCap: 120, hazardResist: 0.60,
      desc: "범선 방어력 +60% · 화물 적재량 120상자 · 위험해역 저항 60%"
    },
    {
      id: "hull_t3", slot: "hull", tier: 3, icon: "💎", name: "오리할콘 대양 선체",
      costGold: 480000, mats: { krakenTentacle: 18, pirateDoubloon: 18 },
      defMult: 1.20, cargoCap: 200, hazardResist: 1.0,
      desc: "범선 방어력 +120% · 화물 적재량 200상자 · 위험해역 완전 면역"
    }
  ]
};

const SLOT_META = {
  sail:       { label: "돛 (풍향 가속)", icon: "⛵" },
  cannon:     { label: "대포 (화력·사거리)", icon: "💣" },
  figurehead: { label: "선수상 (해양 피해)", icon: "🪽" },
  hull:       { label: "선체 (방어·적재량)", icon: "🛡️" }
};

const MAT_LABELS = {
  krakenTentacle: "🐙 크라켄 촉수",
  whaleAmbergris: "🐋 용연향",
  pirateDoubloon: "🏴‍☠️ 해적 금화"
};

// NPC 자유 무역항 (내 항구가 1개뿐이어도 즉시 왕복 무역 가능!)
export const FREE_TRADE_PORTS = [
  { id: "port_jeju",     name: "제주 성산 자유무역항", icon: "🍊", lat: 33.4620, lng: 126.9420, region: "제주", goodId: "jeju_citrus" },
  { id: "port_busan",    name: "부산 남항 자유무역항", icon: "⚓", lat: 35.0950, lng: 129.0420, region: "대한해협", goodId: "korean_silk" },
  { id: "port_nagasaki", name: "나가사키 출도 무역항", icon: "🏺", lat: 32.7420, lng: 129.8650, region: "규슈", goodId: "kyushu_porcelain" },
  { id: "port_okinawa",  name: "나하 산호 무역항",     icon: "🌺", lat: 26.2150, lng: 127.6680, region: "류큐", goodId: "ryukyu_coral" },
  { id: "port_surabaya", name: "수라바야 향신료항",    icon: "🌶️", lat: -7.2050, lng: 112.7350, region: "인도네시아", goodId: "bromo_spice" },
  { id: "port_reykjavik",name: "레이캬비크 빙정항",    icon: "❄️", lat: 64.1550, lng: -21.9500, region: "아이슬란드", goodId: "iceland_ice" }
];

// 대형 무역 스케일 (단가 ×10 · 적재량 ×3 = 총 거래 규모 최대 30배 확대!)
export const TRADE_GOODS = {
  jeju_citrus:      { id: "jeju_citrus",      icon: "🍊", name: "제주 황금 감귤",   basePrice: 12000 },
  korean_silk:      { id: "korean_silk",      icon: "🧵", name: "고려 청자·비단",   basePrice: 18000 },
  kyushu_porcelain: { id: "kyushu_porcelain", icon: "🏺", name: "규슈 백자·녹차",   basePrice: 22000 },
  ryukyu_coral:     { id: "ryukyu_coral",     icon: "🌺", name: "류큐 붉은 산호",   basePrice: 28000 },
  bromo_spice:      { id: "bromo_spice",      icon: "🌶️", name: "브로모 화산 향신료", basePrice: 35000 },
  iceland_ice:      { id: "iceland_ice",      icon: "❄️", name: "심연 빙하 수정",   basePrice: 42000 }
};

export function findPartById(partId) {
  if (!partId) return null;
  for (const list of Object.values(SHIP_PARTS_CATALOG)) {
    const found = list.find((x) => x.id === partId);
    if (found) return found;
  }
  return null;
}

export function getShipPartBonuses(oceanState) {
  const eq = oceanState?.equippedParts || {};
  const sail = findPartById(eq.sail);
  const cannon = findPartById(eq.cannon);
  const fig = findPartById(eq.figurehead);
  const hull = findPartById(eq.hull);
  return {
    tailwindBonusPct: sail?.tailwindBonusPct || 0,
    headwindResist: sail?.headwindResist || 0,
    atkMult: cannon?.atkMult || 0,
    rangeBonusM: cannon?.rangeBonusM || 0,
    seaDmgMult: fig?.seaDmgMult || 0,
    lootBonusPct: fig?.lootBonusPct || 0,
    defMult: hull?.defMult || 0,
    cargoCap: hull?.cargoCap || 30, // 기본 적재량 30상자 (기존 10상자 → 3배, 단가 10배 = 거래규모 30배!)
    hazardResist: hull?.hazardResist || 0,
    equipped: { sail, cannon, figurehead: fig, hull }
  };
}

function getMarketRate(goodId, portKey) {
  // 10분마다 결정론적 시세 변동 (0.85 ~ 1.35)
  const bucket = Math.floor(Date.now() / 600000);
  let h = bucket * 31;
  const s = `${goodId}:${portKey}`;
  for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) % 9973;
  return 0.85 + (h % 51) / 100;
}

function getRegionGoodIdForCoords(lat, lng) {
  if (lat > 55) return "iceland_ice";
  if (lat < 10) return "bromo_spice";
  if (lat < 29) return "ryukyu_coral";
  if (lng > 129.3) return "kyushu_porcelain";
  if (lat > 34.4) return "korean_silk";
  return "jeju_citrus";
}

export function initOceanTradeAndParts(ctx) {
  const {
    state, map, L,
    distMeters, ensureOceanState,
    creditGp, queueGpDelta, updateHUD, saveLocal, syncProfileToSupabase,
    showBanner, notifyError, floatText, spawnBurst, SFX,
    oceanVoyageApi, oceanNavApi
  } = ctx;

  let modal = null;
  let activeTab = "trade"; // "trade" | "parts"
  const portMarkers = new Map();
  const portSellCooldowns = new Map(); // portId -> timestamp (3분 매각 쿨다운)

  function ensureTradeState() {
    const os = ensureOceanState(state.player);
    if (!os) return null;
    if (!os.ownedParts || !Array.isArray(os.ownedParts)) os.ownedParts = [];
    if (!os.equippedParts || typeof os.equippedParts !== "object") os.equippedParts = {};
    if (!Array.isArray(os.cargo)) os.cargo = []; // [{ goodId, qty, buyPrice, originLat, originLng, originName }]
    return os;
  }

  function getCargoUsed(os) {
    return (os?.cargo || []).reduce((s, c) => s + (Number(c.qty) || 0), 0);
  }

  function findNearbyPort(lat, lng, maxDistM = 450) {
    let best = null;
    let bestD = maxDistM;
    // 1) 내 항구들
    const myHarbors = (state.structures || []).filter((s) => s && s.type === "HARBOR" && s.ownerId === state.userId);
    myHarbors.forEach((h, idx) => {
      const d = distMeters(lat, lng, h.lat, h.lng);
      if (d <= bestD) {
        bestD = d;
        best = {
          id: h.id, name: `내 항구 #${idx + 1}`, icon: "⚓",
          lat: h.lat, lng: h.lng, isMine: true,
          goodId: getRegionGoodIdForCoords(h.lat, h.lng), distM: d
        };
      }
    });
    // 2) NPC 자유 무역항
    FREE_TRADE_PORTS.forEach((p) => {
      const d = distMeters(lat, lng, p.lat, p.lng);
      if (d <= bestD) {
        bestD = d;
        best = { ...p, isMine: false, distM: d };
      }
    });
    return best;
  }

  function renderFreePortMarkers() {
    if (!map || !L) return;
    FREE_TRADE_PORTS.forEach((p) => {
      if (portMarkers.has(p.id)) return;
      const html = `
        <div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;">
          <div style="font-size:24px;filter:drop-shadow(0 0 8px #facc15);">${p.icon}</div>
          <div style="font-size:10px;font-weight:900;color:#fef08a;background:rgba(10,18,34,0.9);padding:2px 7px;border-radius:999px;border:1px solid #facc15;white-space:nowrap;">⚓ ${p.name}</div>
        </div>
      `;
      const mk = L.marker([p.lat, p.lng], {
        icon: L.divIcon({ className: "", html, iconSize: [140, 44], iconAnchor: [70, 26] }),
        zIndexOffset: 710
      }).addTo(map);
      mk.on("click", (ev) => {
        L.DomEvent.stopPropagation(ev);
        const d = distMeters(state.pos.lat, state.pos.lng, p.lat, p.lng);
        if (d > 450) {
          oceanNavApi?.setWaypoint?.({ name: p.name, icon: p.icon, lat: p.lat, lng: p.lng, kind: "trade_port" });
          showBanner?.(`⚓ [${p.name}]까지 ${(d / 1000).toFixed(1)}km! 웨이포인트 항로선을 표시했습니다. 450m 이내 접근 시 무역 거래 가능!`, 4500);
          return;
        }
        openModal("trade");
      });
      portMarkers.set(p.id, mk);
    });
  }

  function ensureModal() {
    if (modal) return modal;
    modal = document.createElement("div");
    modal.id = "oceanTradePartsModal";
    modal.className = "modal-bg";
    modal.innerHTML = `
      <div class="modal-card" style="max-width:540px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
          <h3 style="margin:0;color:#fde047;">⛵ 대항해 무역 &amp; 범선 파츠 공방</h3>
          <button type="button" class="m-mini" id="otpCloseBtn">✕ 닫기</button>
        </div>
        <div style="display:flex;gap:6px;margin-bottom:10px;">
          <button type="button" class="m-btn" id="otpTabTrade" style="flex:1;padding:7px 6px;font-size:12px;">🚢 해상 무역소</button>
          <button type="button" class="m-btn" id="otpTabTutorial" style="flex:1;padding:7px 6px;font-size:12px;">📖 무역 튜토리얼</button>
          <button type="button" class="m-btn" id="otpTabParts" style="flex:1;padding:7px 6px;font-size:12px;">🔧 파츠 공방</button>
        </div>
        <div id="otpBody"></div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.onclick = (e) => { if (e.target === modal) modal.classList.remove("open"); };
    modal.querySelector("#otpCloseBtn").onclick = () => modal.classList.remove("open");
    modal.querySelector("#otpTabTrade").onclick = () => { activeTab = "trade"; renderModal(); };
    modal.querySelector("#otpTabTutorial").onclick = () => { activeTab = "tutorial"; renderModal(); };
    modal.querySelector("#otpTabParts").onclick = () => { activeTab = "parts"; renderModal(); };
    return modal;
  }

  function openModal(tab = "trade") {
    activeTab = tab;
    ensureModal();
    renderModal();
    modal.classList.add("open");
  }

  function calcSellUnitPrice(cargoItem, curLat, curLng, portId) {
    const good = TRADE_GOODS[cargoItem.goodId] || { basePrice: cargoItem.buyPrice || 1200 };
    const distKm = distMeters(cargoItem.originLat, cargoItem.originLng, curLat, curLng) / 1000;
    const rate = getMarketRate(cargoItem.goodId, portId);
    // 5km 미만 같은 항구 되팔기 시 85% 환불, 원거리 항해 시 최대 3.0배 (인플레이션 방지 밸런스)
    const distMult = distKm < 5
      ? OCEAN_BALANCE.TRADE_SAME_PORT_REFUND
      : Math.min(OCEAN_BALANCE.TRADE_MAX_DIST_MULT, 1.0 + (distKm / 60) * OCEAN_BALANCE.TRADE_DIST_SLOPE_PER_60KM);
    return {
      unitPrice: Math.round(good.basePrice * rate * distMult),
      distKm,
      distMult
    };
  }

  function renderModal() {
    const os = ensureTradeState();
    if (!os || !modal) return;
    const body = modal.querySelector("#otpBody");
    const tTrade = modal.querySelector("#otpTabTrade");
    const tTut = modal.querySelector("#otpTabTutorial");
    const tParts = modal.querySelector("#otpTabParts");
    tTrade.style.background = activeTab === "trade" ? "linear-gradient(135deg,#0284c7,#0369a1)" : "rgba(15,23,42,0.85)";
    tTrade.style.borderColor = activeTab === "trade" ? "#38bdf8" : "rgba(148,163,184,0.3)";
    if (tTut) {
      tTut.style.background = activeTab === "tutorial" ? "linear-gradient(135deg,#059669,#0d9488)" : "rgba(15,23,42,0.85)";
      tTut.style.borderColor = activeTab === "tutorial" ? "#34d399" : "rgba(148,163,184,0.3)";
    }
    tParts.style.background = activeTab === "parts" ? "linear-gradient(135deg,#b45309,#d97706)" : "rgba(15,23,42,0.85)";
    tParts.style.borderColor = activeTab === "parts" ? "#facc15" : "rgba(148,163,184,0.3)";

    const bonuses = getShipPartBonuses(os);
    const myGold = Math.floor(Number(state.gpBalance || 0));

    if (activeTab === "tutorial") {
      body.innerHTML = `
        <div class="info-box" style="border-color:#34d399;background:rgba(6,78,59,0.26);margin-bottom:8px;">
          <div style="font-size:13.5px;font-weight:900;color:#6ee7b7;margin-bottom:4px;">📖 초보자 대항해 무역 완전 가이드</div>
          <div style="font-size:11.5px;color:#e2e8f0;line-height:1.55;">
            한 번 출항으로 <b>수십만 ~ 수천만 골드</b>를 버는 해상 무역! 아래 4단계만 따라하면 누구나 쉽게 거상(巨商)이 될 수 있습니다.
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:7px;max-height:54vh;overflow-y:auto;padding-right:2px;">
          <div style="padding:9px 11px;border-radius:10px;background:rgba(15,23,42,0.86);border:1px solid rgba(56,189,248,0.45);">
            <div style="font-size:12px;font-weight:900;color:#7dd3fc;margin-bottom:3px;">1️⃣ 항구 반경 450m 안으로 접근하기</div>
            <div style="font-size:11px;color:#cbd5e1;line-height:1.5;">
              • 범선을 타고 <b>내 항구(⚓)</b> 또는 지도에 표시된 황금색 <b>NPC 자유 무역항</b>(제주·부산·나가사키·나하·수라바야·레이캬비크) 450m 이내로 다가가세요.<br/>
              • 항구를 클릭하면 <b>자동 항로선(웨이포인트)</b>이 지도에 그려져 길 잃을 걱정이 없습니다.
            </div>
          </div>
          <div style="padding:9px 11px;border-radius:10px;background:rgba(15,23,42,0.86);border:1px solid rgba(52,211,153,0.45);">
            <div style="font-size:12px;font-weight:900;color:#6ee7b7;margin-bottom:3px;">2️⃣ 특산물 대량 선적(구매)하기</div>
            <div style="font-size:11px;color:#cbd5e1;line-height:1.5;">
              • <b>[🚢 해상 무역소]</b> 탭에서 이 항구의 지역 특산물을 <b>+1 / +10 / +30 / 최대</b> 버튼으로 실으세요.<br/>
              • 시세는 <b>10분마다 85%~135%</b>로 바뀝니다. <b>시세가 95% 이하</b>로 쌀 때 사면 수익이 훨씬 커집니다!
            </div>
          </div>
          <div style="padding:9px 11px;border-radius:10px;background:rgba(15,23,42,0.86);border:1px solid rgba(250,204,21,0.45);">
            <div style="font-size:12px;font-weight:900;color:#fde047;margin-bottom:3px;">3️⃣ 먼 무역항으로 항해하기 (거리가 곧 돈!)</div>
            <div style="font-size:11px;color:#cbd5e1;line-height:1.5;">
              • 무역소 하단 <b>NPC 자유 무역항 목록</b>에서 먼 항구의 <b>[항로]</b> 버튼을 눌러 출항하세요.<br/>
              • <b>이동 거리에 비례해 매각가가 최대 3.0배(185km 이상)</b>까지 상승합니다.<br/>
              • 항해 중 강한 해적선·괴수를 만나면 하단 <b>[💨 후퇴]</b> 버튼으로 어그로를 끊고 안전하게 통과하세요!
            </div>
          </div>
          <div style="padding:9px 11px;border-radius:10px;background:rgba(15,23,42,0.86);border:1px solid rgba(192,132,252,0.45);">
            <div style="font-size:12px;font-weight:900;color:#e9d5ff;margin-bottom:3px;">4️⃣ 도착 후 매각 &amp; 거상 성장 꿀팁</div>
            <div style="font-size:11px;color:#cbd5e1;line-height:1.5;">
              • 목적지 항구 450m 이내 도착 후 <b>[매각]</b> 버튼을 누르면 즉시 골드가 정산됩니다. (주의: 출발지 5km 이내 되팔기는 85% 환불)<br/>
              • <b>🔧 선체 파츠</b>를 업그레이드하면 화물칸이 <b>30 → 60 → 120 → 200상자</b>까지 커집니다!<br/>
              • 💡 <b>예시 수익</b>: 감귤 30상자(약 36만G) 원거리 매각 → <b>최대 108만G+ (순이익 +72만G)</b> / T3 선체 200상자 만선 시 <b>회당 1,000만G+ 대박 수익!</b>
            </div>
          </div>
        </div>
        <button type="button" class="m-btn gold" id="otpGoTradeFromTutBtn" style="width:100%;margin-top:10px;font-weight:900;">🚢 바로 해상 무역 시작하기</button>
      `;
      const goBtn = body.querySelector("#otpGoTradeFromTutBtn");
      if (goBtn) goBtn.onclick = () => { activeTab = "trade"; renderModal(); };
      return;
    }

    if (activeTab === "trade") {
      const nearPort = Number.isFinite(state.pos?.lat) ? findNearbyPort(state.pos.lat, state.pos.lng, 450) : null;
      const used = getCargoUsed(os);
      const cap = bonuses.cargoCap;
      const freeSpace = Math.max(0, cap - used);

      let html = `
        <div class="info-box" style="border-color:#38bdf8;background:rgba(12,74,110,0.28);margin-bottom:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;">
            <strong style="color:#fde047;">📦 범선 화물칸: ${used} / ${cap} 상자</strong>
            <span style="color:#6ee7b7;">🪙 보유: ${myGold.toLocaleString()} G</span>
          </div>
          <div style="font-size:11px;color:#cbd5e1;margin-top:4px;line-height:1.5;">
            • 특산물을 선적해 <b>먼 항구로 운반할수록 최대 3배(185km+) 시세 차익</b>을 얻습니다! (항구당 매각 3분 쿨다운)<br/>
            • 현재 정박 항구: ${nearPort ? `<b style="color:#4ade80;">${nearPort.icon} ${nearPort.name}</b>` : `<b style="color:#fb7185;">항구 반경 450m 밖 (가까운 항구로 이동 필요)</b>`}
          </div>
        </div>
      `;

      // 선적(구매) 섹션
      if (nearPort) {
        const g = TRADE_GOODS[nearPort.goodId];
        const buyRate = getMarketRate(g.id, nearPort.id);
        const unitBuy = Math.round(g.basePrice * buyRate);
        const maxBuy = Math.min(freeSpace, Math.floor(myGold / Math.max(1, unitBuy)));
        html += `
          <div class="info-box" style="border-color:#34d399;background:rgba(6,78,59,0.24);margin-bottom:8px;">
            <div style="font-size:12.5px;font-weight:900;color:#6ee7b7;margin-bottom:4px;">🛒 이 항구 특산물 선적</div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <div style="font-size:12px;">
                <b>${g.icon} ${g.name}</b><br/>
                <small style="color:#cbd5e1;">현재 시세: <b style="color:#fde047;">${unitBuy.toLocaleString()}G/상자</b> (${Math.round(buyRate * 100)}%)</small>
              </div>
              <div style="display:flex;gap:4px;flex-wrap:wrap;">
                <button type="button" class="m-mini" id="otpBuy1Btn" ${maxBuy >= 1 ? "" : "disabled"}>+1</button>
                <button type="button" class="m-mini" id="otpBuy10Btn" ${maxBuy >= 10 ? "" : "disabled"}>+10</button>
                <button type="button" class="m-mini" id="otpBuy30Btn" ${maxBuy >= 30 ? "" : "disabled"}>+30</button>
                <button type="button" class="m-mini" id="otpBuyMaxBtn" style="border-color:#4ade80;color:#bbf7d0;" ${maxBuy >= 1 ? "" : "disabled"}>최대(${maxBuy})</button>
              </div>
            </div>
          </div>
        `;
      }

      // 보유 화물 매각 섹션
      html += `<div class="info-box" style="border-color:rgba(250,204,21,0.45);background:rgba(15,23,42,0.75);margin-bottom:8px;">
        <div style="font-size:12.5px;font-weight:900;color:#fde047;margin-bottom:6px;">💰 선적 중인 화물 (${os.cargo.length}종)</div>
        ${os.cargo.length === 0
          ? `<div style="font-size:11px;color:#94a3b8;">선적된 화물이 없습니다. 내 항구나 자유 무역항에서 특산물을 실어 보세요!</div>`
          : os.cargo.map((c, idx) => {
              const g = TRADE_GOODS[c.goodId] || { icon: "📦", name: c.goodId };
              const est = nearPort ? calcSellUnitPrice(c, nearPort.lat, nearPort.lng, nearPort.id) : null;
              const totalEst = est ? est.unitPrice * c.qty : 0;
              const profit = est ? totalEst - c.buyPrice * c.qty : 0;
              return `
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;border-radius:8px;background:rgba(30,41,59,0.8);margin-bottom:5px;font-size:11.5px;">
                  <div>
                    <b>${g.icon} ${g.name} × ${c.qty}상자</b> <small style="color:#94a3b8;">(출발: ${c.originName})</small><br/>
                    ${est
                      ? `<small style="color:#bae6fd;">이동 ${est.distKm.toFixed(1)}km (×${est.distMult.toFixed(2)}) → 매각가 <b style="color:#fde047;">${totalEst.toLocaleString()}G</b> (<span style="color:${profit >= 0 ? "#4ade80" : "#fb7185"};">${profit >= 0 ? "+" : ""}${profit.toLocaleString()}G</span>)</small>`
                      : `<small style="color:#94a3b8;">매입가 ${(c.buyPrice * c.qty).toLocaleString()}G · 먼 항구 도착 시 매각 가능</small>`}
                  </div>
                  <button type="button" class="m-mini otp-sell-btn" data-idx="${idx}" style="border-color:#facc15;color:#fef08a;" ${nearPort ? "" : "disabled"}>매각</button>
                </div>
              `;
            }).join("")}
      </div>`;

      // 추천 원거리 무역항 목록 (원클릭 웨이포인트 찍기!)
      html += `<div class="info-box" style="border-color:rgba(148,163,184,0.3);background:rgba(15,23,42,0.68);">
        <div style="font-size:12px;font-weight:800;color:#bae6fd;margin-bottom:5px;">🧭 NPC 자유 무역항 (원클릭 항로 지정)</div>
        <div style="display:flex;flex-direction:column;gap:4px;max-height:165px;overflow-y:auto;">
          ${FREE_TRADE_PORTS.map((p) => {
            const dKm = Number.isFinite(state.pos?.lat) ? (distMeters(state.pos.lat, state.pos.lng, p.lat, p.lng) / 1000) : 0;
            const estMult = dKm < 5 ? OCEAN_BALANCE.TRADE_SAME_PORT_REFUND : Math.min(OCEAN_BALANCE.TRADE_MAX_DIST_MULT, 1.0 + (dKm / 60) * OCEAN_BALANCE.TRADE_DIST_SLOPE_PER_60KM);
            return `<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 8px;border-radius:7px;background:rgba(30,41,59,0.7);font-size:11px;">
              <span>${p.icon} <b>${p.name}</b> <small style="color:#94a3b8;">(${dKm.toFixed(1)}km · 예상 ×${estMult.toFixed(1)})</small></span>
              <button type="button" class="m-mini otp-wp-port" data-pid="${p.id}" style="border-color:#38bdf8;color:#bae6fd;">항로</button>
            </div>`;
          }).join("")}
        </div>
      </div>`;

      body.innerHTML = html;

      // 구매 바인딩
      if (nearPort) {
        const g = TRADE_GOODS[nearPort.goodId];
        const unitBuy = Math.round(g.basePrice * getMarketRate(g.id, nearPort.id));
        const doBuy = (qty) => {
          if (qty <= 0) return;
          const totalCost = unitBuy * qty;
          if (state.gpBalance < totalCost) return notifyError?.("골드가 부족합니다!");
          if (getCargoUsed(os) + qty > bonuses.cargoCap) return notifyError?.("화물칸이 가득 찼습니다! 선체 파츠를 강화하면 적재량이 늘어납니다.");
          state.gpBalance = Math.max(0, Number(state.gpBalance || 0) - totalCost);
          queueGpDelta?.(-totalCost, "myworld_sea_trade_buy", `해상 무역 선적 (${g.name} ×${qty})`);
          const existing = os.cargo.find((c) => c.goodId === g.id && c.originName === nearPort.name);
          if (existing) existing.qty += qty;
          else os.cargo.push({ goodId: g.id, qty, buyPrice: unitBuy, originLat: nearPort.lat, originLng: nearPort.lng, originName: nearPort.name });
          SFX?.coin?.();
          showBanner?.(`📦 [${g.name} ×${qty}상자] 선적 완료! (-${totalCost.toLocaleString()}G) 먼 항구로 항해해 고수익 매각하세요!`, 4200, "ok");
          updateHUD?.();
          saveLocal?.();
          syncProfileToSupabase?.();
          renderModal();
        };
        const maxBuy = Math.min(freeSpace, Math.floor(myGold / Math.max(1, unitBuy)));
        const b1 = body.querySelector("#otpBuy1Btn"); if (b1) b1.onclick = () => doBuy(1);
        const b10 = body.querySelector("#otpBuy10Btn"); if (b10) b10.onclick = () => doBuy(10);
        const b30 = body.querySelector("#otpBuy30Btn"); if (b30) b30.onclick = () => doBuy(30);
        const bm = body.querySelector("#otpBuyMaxBtn"); if (bm) bm.onclick = () => doBuy(maxBuy);
      }

      // 매각 바인딩 (항구당 3분 쿨다운 적용)
      body.querySelectorAll(".otp-sell-btn").forEach((btn) => {
        btn.onclick = () => {
          if (!nearPort) return;
          const now = Date.now();
          const lastSell = portSellCooldowns.get(nearPort.id) || 0;
          if (now - lastSell < OCEAN_BALANCE.TRADE_SELL_COOLDOWN_MS) {
            const remSec = Math.ceil((OCEAN_BALANCE.TRADE_SELL_COOLDOWN_MS - (now - lastSell)) / 1000);
            return notifyError?.(`⏳ 이 항구 시세 정산 대기 중입니다! (${remSec}초 후 다시 매각 가능)`);
          }
          const idx = Number(btn.dataset.idx);
          const item = os.cargo[idx];
          if (!item) return;
          portSellCooldowns.set(nearPort.id, now);
          const est = calcSellUnitPrice(item, nearPort.lat, nearPort.lng, nearPort.id);
          const revenue = est.unitPrice * item.qty;
          const profit = revenue - item.buyPrice * item.qty;
          os.cargo.splice(idx, 1);
          creditGp?.(revenue, "myworld_sea_trade_sell", `해상 무역 매각 (${item.goodId} ×${item.qty})`);
          SFX?.enchantOk?.();
          spawnBurst?.(state.pos.lat, state.pos.lng, "#facc15", 90);
          floatText?.(state.pos.lat, state.pos.lng, `🚢 +${revenue.toLocaleString()}G`, "#fde047");
          showBanner?.(`💰 무역 매각 대성공! +${revenue.toLocaleString()}G (순이익 ${profit >= 0 ? "+" : ""}${profit.toLocaleString()}G · 이동 ${est.distKm.toFixed(1)}km)`, 5200, "ok");
          updateHUD?.();
          saveLocal?.();
          syncProfileToSupabase?.();
          renderModal();
        };
      });

      // 자유 무역항 웨이포인트
      body.querySelectorAll(".otp-wp-port").forEach((btn) => {
        btn.onclick = () => {
          const p = FREE_TRADE_PORTS.find((x) => x.id === btn.dataset.pid);
          if (!p) return;
          oceanNavApi?.setWaypoint?.({ name: p.name, icon: p.icon, lat: p.lat, lng: p.lng, kind: "trade_port" });
          modal.classList.remove("open");
        };
      });
    } else {
      // 🔧 범선 4부위 파츠 공방 탭
      const mats = os.materials || {};
      let html = `
        <div class="info-box" style="border-color:rgba(168,85,247,0.5);background:rgba(15,23,42,0.8);margin-bottom:8px;font-size:11.5px;">
          <div style="font-weight:900;color:#e9d5ff;margin-bottom:4px;">🌊 보유 해양 재료 &amp; 자금</div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <span>🪙 <b style="color:#fde047;">${myGold.toLocaleString()}G</b></span>
            <span>🐙 촉수 <b>${mats.krakenTentacle || 0}</b></span>
            <span>🐋 용연향 <b>${mats.whaleAmbergris || 0}</b></span>
            <span>🏴‍☠️ 금화 <b>${mats.pirateDoubloon || 0}</b></span>
          </div>
        </div>
      `;

      for (const [slot, list] of Object.entries(SHIP_PARTS_CATALOG)) {
        const sm = SLOT_META[slot];
        const eqId = os.equippedParts[slot];
        html += `<div style="margin-bottom:8px;">
          <div style="font-size:12px;font-weight:900;color:#7dd3fc;margin-bottom:4px;">${sm.icon} ${sm.label}</div>
          ${list.map((part) => {
            const owned = os.ownedParts.includes(part.id);
            const equipped = eqId === part.id;
            const matEntries = Object.entries(part.mats || {});
            const hasMats = matEntries.every(([k, req]) => (mats[k] || 0) >= req);
            const canCraft = !owned && myGold >= part.costGold && hasMats;
            const matTxt = matEntries.map(([k, req]) => `${MAT_LABELS[k]} ${mats[k] || 0}/${req}`).join(" · ");
            return `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 9px;border-radius:9px;background:rgba(30,41,59,0.78);border:1px solid ${equipped ? "#34d399" : "rgba(148,163,184,0.22)"};margin-bottom:4px;font-size:11px;">
                <div style="min-width:0;">
                  <div><b>${part.icon} ${part.name}</b> ${equipped ? `<span style="color:#4ade80;font-weight:900;">[장착 중]</span>` : ""}</div>
                  <div style="color:#bae6fd;font-size:10.5px;">${part.desc}</div>
                  ${!owned ? `<div style="color:#94a3b8;font-size:10px;">비용: 🪙${part.costGold.toLocaleString()}G · ${matTxt}</div>` : ""}
                </div>
                ${equipped
                  ? `<button type="button" class="m-mini" disabled style="border-color:#34d399;color:#6ee7b7;">장착됨</button>`
                  : owned
                    ? `<button type="button" class="m-mini otp-equip-part" data-pid="${part.id}" style="border-color:#38bdf8;color:#bae6fd;">장착</button>`
                    : `<button type="button" class="m-mini otp-craft-part" data-pid="${part.id}" style="border-color:#facc15;color:#fef08a;" ${canCraft ? "" : "disabled"}>제작</button>`}
              </div>
            `;
          }).join("")}
        </div>`;
      }

      body.innerHTML = html;

      body.querySelectorAll(".otp-craft-part").forEach((btn) => {
        btn.onclick = () => {
          const part = findPartById(btn.dataset.pid);
          if (!part) return;
          if (state.gpBalance < part.costGold) return notifyError?.("골드가 부족합니다!");
          for (const [k, req] of Object.entries(part.mats || {})) {
            if ((os.materials[k] || 0) < req) return notifyError?.(`${MAT_LABELS[k]} 재료가 부족합니다!`);
          }
          queueGpDelta?.(-part.costGold, "myworld_ship_part_craft", `범선 파츠 제작 (${part.name})`);
          for (const [k, req] of Object.entries(part.mats || {})) {
            os.materials[k] = Math.max(0, (os.materials[k] || 0) - req);
          }
          if (!os.ownedParts.includes(part.id)) os.ownedParts.push(part.id);
          os.equippedParts[part.slot] = part.id;
          SFX?.enchantOk?.();
          showBanner?.(`🔧 [${part.icon} ${part.name}] 제작 및 자동 장착 완료!`, 4600, "ok");
          oceanVoyageApi?.updateOceanHudBar?.();
          updateHUD?.();
          saveLocal?.();
          syncProfileToSupabase?.();
          renderModal();
        };
      });

      body.querySelectorAll(".otp-equip-part").forEach((btn) => {
        btn.onclick = () => {
          const part = findPartById(btn.dataset.pid);
          if (!part || !os.ownedParts.includes(part.id)) return;
          os.equippedParts[part.slot] = part.id;
          SFX?.coin?.();
          showBanner?.(`🔧 [${part.icon} ${part.name}] 장착 완료!`, 3200, "ok");
          oceanVoyageApi?.updateOceanHudBar?.();
          saveLocal?.();
          syncProfileToSupabase?.();
          renderModal();
        };
      });
    }
  }

  // NPC 자유 무역항 마커 초기화
  renderFreePortMarkers();

  return {
    openModal,
    getShipPartBonuses: () => getShipPartBonuses(state.player?.oceanState),
    getCargoSummary: () => {
      const os = ensureTradeState();
      return { used: getCargoUsed(os), cap: getShipPartBonuses(os).cargoCap };
    }
  };
}
