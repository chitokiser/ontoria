// ============================================================
// ⛵ 항구 및 해양 탐험 · 해적선 전투 · 보물섬 시스템 (Ocean Voyage Engine · v0.374)
import { getShipPartBonuses } from "./ocean-trade-parts.js?v=0.507";
import { getDynamicMaxFieldTier, getDynamicOceanTierStats, grantOceanMagicStonesCapped } from "./ocean-balance.js?v=0.502";
//  - 범선 제작: 항구 보유 영주 · 💎 마정석 5,000개 · 전 해양 무제한 항해
//  - 범선 대포: 사거리 100m (실제 월드 거리 판정) · 골드로 대포 ATK / 선체 DEF·HP 별도 업그레이드
//  - 해양 전용 몬스터 (크라켄 · 대왕고래 · 카리브 해적선) T1~T12 바다 타일 전용 스폰
//  - 신규 대륙/육지 하선 시 미개척 지역 AI 영지 자동 생성 (기존 영지 점령 시스템 완벽 호환)
//  - 해안 해적(T7~T9) & 해상 해적선 격침 시 작은 섬 전용 보물지도 드롭 → 범선 탐험 → 보물 획득
// ============================================================

export const OCEAN_CONFIG = Object.freeze({
  SHIP_CRAFT_STONES: 5000,
  CANNON_RANGE_M: 100,
  CANNON_RELOAD_MS: 1600,
  SHIP_BASE_ATK: 3200,
  SHIP_BASE_DEF: 600,
  SHIP_BASE_HP: 30000,
  SHIP_ATK_PER_LV: 2400,
  SHIP_DEF_PER_LV: 520,
  SHIP_HP_PER_LV: 16000,
  SHIP_MAX_LEVEL: 35,
  SHIP_SPEED_MPS: 55,       // Lv.1 기본 항해 속도 (레벨당 +10 m/s 비례 증가 → Lv.35: 395 m/s)
  SHIP_SPEED_PER_LV: 10,
  UPGRADE_COST_GOLD: (lv) => lv <= 20
    ? Math.round(5000 * Math.pow(1.42, Math.max(0, lv - 1)))
    : Math.round(5000 * Math.pow(1.42, 19) * (1 + (lv - 20) * 0.18)),
  PIRATE_MAP_DROP_CHANCE: { 1: 0.25, 2: 0.38, 3: 0.55, ship: 0.35 },
  COASTAL_PIRATE_SPAWN_COUNT: 1,
  SEA_MOB_MAX_PER_TILE: 1,
  SEA_MOB_TILE_SPAWN_CHANCE: 0.10, // 바다 타일당 10% 확률(기존 대비 1/10 희귀 출현)
  OCEAN_IMG_ROOT: "../assets/images/worldmap/ocean/",
  BOAT_IMG_ROOT: "../assets/images/worldmap/boat/"
});

export const OCEAN_MOB_SPECIES = {
  kraken: {
    id: "kraken", name: "피스토사우루스", env: "깊은 바다",
    img: `${OCEAN_CONFIG.OCEAN_IMG_ROOT}kraken.svg`,
    hpMult: 1.25, atkMult: 1.12, defMult: 1.05, speedMps: 22,
    rareMat: "krakenTentacle", rareMatName: "🐙 크라켄 촉수"
  },
  whale: {
    id: "whale", name: "대왕고래", env: "외해",
    img: `${OCEAN_CONFIG.OCEAN_IMG_ROOT}whale.svg`,
    hpMult: 1.45, atkMult: 0.92, defMult: 1.22, speedMps: 26,
    rareMat: "whaleAmbergris", rareMatName: "🐋 용연향"
  },
  pirate_ship: {
    id: "pirate_ship", name: "카리브 해적선", env: "해안 및 해상",
    img: `${OCEAN_CONFIG.OCEAN_IMG_ROOT}pirate_ship.svg`,
    hpMult: 1.10, atkMult: 1.18, defMult: 1.00, speedMps: 30, isPirateShip: true,
    rareMat: "pirateDoubloon", rareMatName: "🏴‍☠️ 해적 금화주화"
  },
  abyss_jelly: {
    id: "abyss_jelly", name: "심연 해파리", env: "깊은 바다",
    img: "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
    hpMult: 0.95, atkMult: 1.08, defMult: 0.96, speedMps: 20,
    rareMat: "krakenTentacle", rareMatName: "🐙 크라켄 촉수"
  }
};

// 티어별 해양 몬스터 등급 (마정석 드롭 1/10 하향 · 확률형 1개 + 일일 해양 상한 통합 적용)
export function getOceanTierGrade(tier) {
  const t = Math.min(12, Math.max(1, Math.round(Number(tier) || 1)));
  if (t >= 10) return { key: "legend", label: "전설", color: "#f43f5e", size: 78, stoneChance: 0.35, stoneMax: 1 };
  if (t >= 7)  return { key: "high",   label: "고급", color: "#c084fc", size: 68, stoneChance: 0.22, stoneMax: 1 };
  if (t >= 4)  return { key: "elite",  label: "정예", color: "#38bdf8", size: 60, stoneChance: 0.12, stoneMax: 1 };
  return { key: "normal", label: "일반", color: "#94a3b8", size: 52, stoneChance: 0.05, stoneMax: 1 };
}

// 전 세계 실제 작은 보물섬 후보지 (대륙·일반 내륙 제외, 순수 해양 소도서만 엄선)
const SMALL_TREASURE_ISLANDS = [
  { name: "마라도 남단 암초", lat: 33.1165, lng: 126.2678, region: "제주 남해" },
  { name: "우도 동쪽 작은 만", lat: 33.5048, lng: 126.9552, region: "제주 동해" },
  { name: "울릉도 관음도", lat: 37.5446, lng: 130.9228, region: "동해" },
  { name: "독도 동도 해안", lat: 37.2400, lng: 131.8696, region: "동해 외해" },
  { name: "거문도 백도", lat: 34.0568, lng: 127.5844, region: "남해" },
  { name: "홍도 서쪽 소도", lat: 34.6820, lng: 125.1930, region: "서해 외해" },
  { name: "오키나와 케라마 소도", lat: 26.1975, lng: 127.3022, region: "동중국해" },
  { name: "미야코지마 산호섬", lat: 24.8350, lng: 125.2650, region: "류큐 해역" },
  { name: "팔라우 록아일랜드", lat: 7.1630, lng: 134.3790, region: "서태평양" },
  { name: "몰디브 마푸시 환초", lat: 3.9420, lng: 73.4900, region: "인도양" },
  { name: "세이셸 라디그 소도", lat: -4.3590, lng: 55.8380, region: "인도양" },
  { name: "보라보라 모투 섬", lat: -16.4940, lng: -151.7410, region: "남태평양" },
  { name: "산토리니 네아 카메니", lat: 36.4040, lng: 25.3960, region: "에게해" },
  { name: "카리브 토르투가 소도", lat: 20.0450, lng: -72.7900, region: "카리브해" },
  { name: "바하마 엑수마 케이", lat: 24.1850, lng: -76.4500, region: "카리브해" },
  { name: "버진아일랜드 노먼섬", lat: 18.3160, lng: -64.6100, region: "카리브해" },
  { name: "갈라파고스 바르톨로메", lat: -0.2830, lng: -90.5480, region: "동태평양" },
  { name: "아조레스 피코 소도", lat: 38.4700, lng: -28.4000, region: "대서양" },
  { name: "아이슬란드 베스트만 소도", lat: 63.4380, lng: -20.2680, region: "북대서양" },
  { name: "페로제도 미키네스 섬", lat: 62.1030, lng: -7.6440, region: "북대서양" }
];

export function ensureOceanState(player) {
  if (!player) return null;
  if (!player.oceanState || typeof player.oceanState !== "object") {
    player.oceanState = {
      hasShip: false,
      shipLevel: 1,
      shipHp: OCEAN_CONFIG.SHIP_BASE_HP,
      shipMaxHp: OCEAN_CONFIG.SHIP_BASE_HP,
      sailing: false,
      materials: { krakenTentacle: 0, whaleAmbergris: 0, pirateDoubloon: 0 },
      treasureMaps: []
    };
  }
  const os = player.oceanState;
  os.shipLevel = Math.max(1, Math.min(OCEAN_CONFIG.SHIP_MAX_LEVEL, Number(os.shipLevel || 1)));
  if (!os.materials || typeof os.materials !== "object") {
    os.materials = { krakenTentacle: 0, whaleAmbergris: 0, pirateDoubloon: 0 };
  }
  if (!Array.isArray(os.treasureMaps)) os.treasureMaps = [];
  const st = calcShipStats(os.shipLevel);
  if (!Number.isFinite(Number(os.shipHp)) || os.shipHp <= 0) os.shipHp = st.maxHp;
  // 캐릭터 스탯 연동 전(초기 로딩)에는 선체 기본 HP로 깎지 않음 → 저장된 HP 보존
  if (_ownPlayerStatsProvider) {
    os.shipMaxHp = st.maxHp;
    os.shipHp = Math.min(st.maxHp, os.shipHp);
  }
  return os;
}

export function getShipStageMeta(shipLevel = 1) {
  const lv = Math.max(1, Math.min(OCEAN_CONFIG.SHIP_MAX_LEVEL, Math.floor(Number(shipLevel) || 1)));
  if (lv >= 15) {
    return {
      stage: 4, name: "고대 용/빙하 함선", icon: "🐉❄️", nextLv: null,
      hull: "#1e3a5f", hullDark: "#0f172a", trim: "#fde047", sail: "#e0f2fe", sail2: "#38bdf8",
      aura: "rgba(56,189,248,0.92)", figurehead: "dragon",
      desc: "얼음·황금 장갑 선체와 고대 용 선수상이 탑재된 전설의 기함"
    };
  }
  if (lv >= 10) {
    return {
      stage: 3, name: "마법 룬 범선", icon: "🔮", nextLv: 15,
      hull: "#312e81", hullDark: "#1e1b4b", trim: "#38bdf8", sail: "#ddd6fe", sail2: "#a855f7",
      aura: "rgba(168,85,247,0.88)", figurehead: "rune",
      desc: "푸른 마력 룬이 새겨진 선체와 발광 마법 돛을 갖춘 고속 프리깃"
    };
  }
  if (lv >= 5) {
    return {
      stage: 2, name: "철갑선", icon: "🛡️", nextLv: 10,
      hull: "#334155", hullDark: "#0f172a", trim: "#f59e0b", sail: "#fecaca", sail2: "#dc2626",
      aura: "rgba(245,158,11,0.78)", figurehead: "iron",
      desc: "강철 장갑판과 붉은 전함 돛, 강철 충각으로 무장한 중장갑 전함"
    };
  }
  return {
    stage: 1, name: "목선", icon: "🪵", nextLv: 5,
    hull: "#92400e", hullDark: "#451a03", trim: "#d97706", sail: "#fef3c7", sail2: "#fde68a",
    aura: "rgba(56,189,248,0.65)", figurehead: "wood",
    desc: "참나무 선체와 범포 돛을 단 기본 대양 탐험 목선"
  };
}

export function getShipCondition(shipHp, maxHp) {
  const pct = Math.max(0, Math.min(100, Math.round((Number(shipHp || 0) / Math.max(1, Number(maxHp || 1))) * 100)));
  if (pct >= 85) return { pct, label: "최상", color: "#4ade80", icon: "🟢" };
  if (pct >= 50) return { pct, label: "양호", color: "#fde047", icon: "🟡" };
  return { pct, label: "수리 필요", color: "#fb7185", icon: "🔴" };
}

// ⚓ v0.482: 범선 ⇄ 캐릭터 공격력·방어력·HP 완전 동기화
//  - 호출부가 캐릭터 스탯·부품 상태를 넘기지 않아도 항상 "내 캐릭터 실시간 스탯(버프 포함) + 장착 부품"을 합산
//  - 조선소·업그레이드·피격 판정·스킬·공성 카드·HUD가 모두 같은 숫자를 사용
let _ownPlayerStatsProvider = null;
let _ownOceanStateProvider = null;
let _shipStatsReentry = false;
export function setShipStatsSyncProviders(playerStatsFn, oceanStateFn) {
  _ownPlayerStatsProvider = typeof playerStatsFn === "function" ? playerStatsFn : null;
  _ownOceanStateProvider = typeof oceanStateFn === "function" ? oceanStateFn : null;
}

export function calcShipStats(shipLevel = 1, playerStats = null, oceanState = null) {
  if ((playerStats == null || oceanState == null) && !_shipStatsReentry) {
    _shipStatsReentry = true;
    try {
      if (playerStats == null && _ownPlayerStatsProvider) playerStats = _ownPlayerStatsProvider();
      if (oceanState == null && _ownOceanStateProvider) oceanState = _ownOceanStateProvider();
    } catch (_) {
    } finally {
      _shipStatsReentry = false;
    }
  }
  const lv = Math.max(1, Math.min(OCEAN_CONFIG.SHIP_MAX_LEVEL, Math.floor(Number(shipLevel) || 1)));
  const pb = getShipPartBonuses(oceanState);
  const rawShipAtk = OCEAN_CONFIG.SHIP_BASE_ATK + (lv - 1) * OCEAN_CONFIG.SHIP_ATK_PER_LV;
  const rawShipDef = OCEAN_CONFIG.SHIP_BASE_DEF + (lv - 1) * OCEAN_CONFIG.SHIP_DEF_PER_LV;
  const playerAtk = Math.max(0, Math.round(Number(playerStats?.atk || 0)));
  const playerDef = Math.max(0, Math.round(Number(playerStats?.def || 0)));
  const playerMaxHp = Math.max(0, Math.round(Number(playerStats?.maxHp || 0)));
  const playerMaxMp = Math.max(0, Math.round(Number(playerStats?.maxMp || 0)));
  const atkMult = 1 + (pb.atkMult || 0) + (pb.seaDmgMult || 0);
  const defMult = 1 + (pb.defMult || 0);
  const baseAtk = Math.round(rawShipAtk * atkMult);
  const baseDef = Math.round(rawShipDef * defMult);
  // 캐릭터 + 범선 공격력/방어력 완전 합산 후 부품 강화 배율까지 실제 전투 성능에 100% 반영!
  const totalAtk = Math.round((rawShipAtk + playerAtk) * atkMult);
  const totalDef = Math.round((rawShipDef + playerDef) * defMult);
  const baseMaxHp = OCEAN_CONFIG.SHIP_BASE_HP + (lv - 1) * OCEAN_CONFIG.SHIP_HP_PER_LV;
  const totalMaxHp = Math.round((baseMaxHp + playerMaxHp) * (1 + (pb.defMult || 0) * 0.5));
  return {
    level: lv,
    stage: getShipStageMeta(lv),
    baseAtk,
    baseDef,
    playerAtk,
    playerDef,
    atk: totalAtk,
    def: totalDef,
    baseMaxHp,
    playerMaxHp,
    maxHp: totalMaxHp,
    maxMp: playerMaxMp,
    speedMps: OCEAN_CONFIG.SHIP_SPEED_MPS + (lv - 1) * OCEAN_CONFIG.SHIP_SPEED_PER_LV,
    maxRangeKm: lv * 30, // Lv.1 = 30km, Lv.2 = 60km, Lv.3 = 90km ... Lv.35 = 1050km
    goldPer100m: 100,    // 100m당 100골드 소비
    rangeM: OCEAN_CONFIG.CANNON_RANGE_M + pb.rangeBonusM,
    reloadMs: Math.max(950, OCEAN_CONFIG.CANNON_RELOAD_MS - (lv - 1) * 30),
    cargoCap: pb.cargoCap,
    nextCostGold: lv >= OCEAN_CONFIG.SHIP_MAX_LEVEL ? 0 : OCEAN_CONFIG.UPGRADE_COST_GOLD(lv)
  };
}

// v0.508: 범선 4단계 3D 외형 썸네일 (조선소·강화 미리보기용, 3D 모델 프리렌더)
export function getShipStageThumbUrl(shipLevel = 1) {
  const meta = getShipStageMeta(shipLevel);
  return `${OCEAN_CONFIG.OCEAN_IMG_ROOT}ship_stage${meta.stage}.webp?v=0.508`;
}
const SHIP_STAGE_STEPS = [
  { stage: 1, lv: 1, name: "목선", icon: "🪵" },
  { stage: 2, lv: 5, name: "철갑선", icon: "🛡️" },
  { stage: 3, lv: 10, name: "마법 룬 범선", icon: "🔮" },
  { stage: 4, lv: 15, name: "용/빙하 함선", icon: "🐉❄️" }
];
function renderShipEvolutionStrip(curLevel) {
  const cur = getShipStageMeta(curLevel).stage;
  return `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin-bottom:8px;">${SHIP_STAGE_STEPS.map((s) => {
    const done = s.stage <= cur, now = s.stage === cur;
    return `<div style="text-align:center;padding:4px 2px;border-radius:8px;border:1px solid ${now ? "#fde047" : done ? "rgba(56,189,248,0.5)" : "rgba(71,85,105,0.5)"};background:${now ? "rgba(250,204,21,0.12)" : "rgba(15,23,42,0.6)"};">
      <img src="${OCEAN_CONFIG.OCEAN_IMG_ROOT}ship_stage${s.stage}.webp?v=0.508" alt="" style="width:100%;max-width:74px;aspect-ratio:1;object-fit:contain;${done ? "" : "filter:grayscale(1) brightness(0.45);"}" />
      <div style="font-size:10px;font-weight:800;color:${now ? "#fde047" : done ? "#bae6fd" : "#64748b"};">${s.icon} ${s.name}</div>
      <div style="font-size:9.5px;color:${done ? "#94a3b8" : "#64748b"};">${done ? (now ? "현재 외형" : "해금") : `🔒 Lv.${s.lv}`}</div>
    </div>`;
  }).join("")}</div>`;
}

const _shipSvgCache = new Map();
export function getShipSpriteUrl(dir = "right", tick = 0, shipLevel = 1) {
  const meta = getShipStageMeta(shipLevel);
  const f = ((tick % 4) + 4) % 4;
  const bob = f === 1 ? -1.5 : f === 3 ? 1.5 : 0;
  const key = `${meta.stage}_${f}`;
  if (_shipSvgCache.has(key)) return _shipSvgCache.get(key);
  const bowOrn = meta.figurehead === "dragon"
    ? `<path d="M58 ${36 + bob} L68 ${28 + bob} L64 ${36 + bob} L70 ${33 + bob} L61 ${42 + bob} Z" fill="#38bdf8" stroke="#fde047" stroke-width="1.2"/><circle cx="64" cy="${32 + bob}" r="1.4" fill="#ffffff"/>`
    : meta.figurehead === "rune"
      ? `<polygon points="64,${30 + bob} 69,${36 + bob} 64,${42 + bob} 59,${36 + bob}" fill="#38bdf8" stroke="#e9d5ff" stroke-width="1.2"/>`
      : meta.figurehead === "iron"
        ? `<polygon points="56,${36 + bob} 69,${39 + bob} 56,${44 + bob}" fill="#94a3b8" stroke="#f59e0b" stroke-width="1"/>`
        : `<line x1="56" y1="${38 + bob}" x2="67" y2="${32 + bob}" stroke="#d97706" stroke-width="2.2" stroke-linecap="round"/>`;
  const hullDetail = meta.stage === 4
    ? `<path d="M18 ${45 + bob} L52 ${45 + bob}" stroke="#38bdf8" stroke-width="2.2" stroke-dasharray="5 3"/><circle cx="26" cy="${45 + bob}" r="2" fill="#fde047"/><circle cx="38" cy="${45 + bob}" r="2" fill="#fde047"/>`
    : meta.stage === 3
      ? `<path d="M18 ${45 + bob} L52 ${45 + bob}" stroke="#38bdf8" stroke-width="2" stroke-dasharray="3 4"/>`
      : meta.stage === 2
        ? `<rect x="17" y="${42 + bob}" width="36" height="5" rx="1.5" fill="#475569" stroke="#f59e0b" stroke-width="0.9"/>`
        : `<line x1="16" y1="${45 + bob}" x2="52" y2="${45 + bob}" stroke="#d97706" stroke-width="1.4"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 68" width="72" height="68">
    <ellipse cx="36" cy="56" rx="24" ry="5.5" fill="rgba(56,189,248,0.28)"/>
    <path d="M10 ${40 + bob} L58 ${40 + bob} L52 ${52 + bob} L16 ${52 + bob} Z" fill="${meta.hull}" stroke="${meta.trim}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M14 ${48 + bob} L54 ${48 + bob} L51 ${53 + bob} L17 ${53 + bob} Z" fill="${meta.hullDark}"/>
    ${hullDetail}
    ${bowOrn}
    <line x1="34" y1="${10 + bob}" x2="34" y2="${40 + bob}" stroke="${meta.trim}" stroke-width="2.6"/>
    <path d="M35 ${12 + bob} Q${52 + (f % 2)} ${24 + bob} 35 ${37 + bob} Z" fill="${meta.sail}" stroke="${meta.trim}" stroke-width="1.2"/>
    <path d="M33 ${15 + bob} Q${20 - (f % 2)} ${25 + bob} 33 ${36 + bob} Z" fill="${meta.sail2}" stroke="${meta.trim}" stroke-width="1.1"/>
    <polygon points="34,${8 + bob} 46,${11 + bob} 34,${14 + bob}" fill="${meta.trim}"/>
  </svg>`;
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  _shipSvgCache.set(key, url);
  return url;
}

export function initOceanVoyage(ctx) {
  const {
    state, map, L,
    TILE_ZOOM, latLngToTile, tileToBounds, parseTileKey, distMeters, randomPointInTile,
    MONSTER_TEMPLATES, ITEM_CATALOG,
    createTerritoryData, seedAiCastleDefenses, ensureTileMonsters, renderTerritoryTile,
    ensureSurroundingTerritories,
    syncTerritoryToDb, isSeaAdjacentTerritory, getCachedWaterPaths, isPointInWater,
    getDepthAtPoint, isMap3dWaterAt, purgeWaterStrandedLandMonsters,
    calcPlayerStats,
    creditGp, spendMagicStoneViaCloud, syncProfileToSupabase,
    updateHUD, saveLocal, showBanner, notifyError, floatText, spawnBurst, SFX,
    refreshPlayerMarker
  } = ctx;
  setShipStatsSyncProviders(
    typeof calcPlayerStats === "function" ? calcPlayerStats : null,
    () => state.player?.oceanState || null
  );

  const seaMobs = new Map(); // id -> mob
  const seaMarkers = new Map(); // id -> L.Marker
  const islandMarkers = new Map(); // mapId -> L.Marker
  let cannonRangeCircle = null;
  let anchoredShipMarker = null;
  let lastCannonAt = 0;
  let lastRetreatAt = 0;
  let retreatSafeUntil = 0;
  const RETREAT_COOLDOWN_MS = 15000;
  const RETREAT_SAFE_MS = 6000;
  let pendingSeaTargetId = null;
  let activeHarborId = null;
  let hudBar = null;

  function getFieldTierStats(tier) {
    const maxTier = getDynamicMaxFieldTier(MONSTER_TEMPLATES);
    const t = Math.max(1, Math.round(Number(tier) || maxTier));
    if (t >= maxTier) {
      // 최고 티어(T12) 이상은 동적 스케일링 엔진으로 자동 산출 (향후 T13·T15 추가 시 자동 업그레이드!)
      return getDynamicOceanTierStats(MONSTER_TEMPLATES, t - maxTier);
    }
    if (MONSTER_TEMPLATES) {
      const list = Object.values(MONSTER_TEMPLATES).filter((m) => m && Number(m.tier) === t);
      if (list.length) {
        const avg = (k) => Math.round(list.reduce((s, x) => s + (Number(x[k]) || 0), 0) / list.length);
        return { hp: avg("hp"), atk: avg("atk"), def: avg("def"), exp: avg("exp"), gold: avg("gold") };
      }
    }
    return getDynamicOceanTierStats(MONSTER_TEMPLATES, 0);
  }

  function isMyHarbor(s) {
    if (!s || s.type !== "HARBOR") return false;
    if (s.ownerId === state.userId || s.ownerId === "local_player") return true;
    return Boolean(s.tileKey && state.territories?.[s.tileKey]?.ownerId === state.userId);
  }

  function hasOwnedHarbor() {
    return (state.structures || []).some(isMyHarbor);
  }

  function getOwnedHarbor() {
    const mine = (state.structures || []).filter(isMyHarbor);
    if (!mine.length) return null;
    if (activeHarborId) {
      const exact = mine.find((h) => h.id === activeHarborId);
      if (exact) return exact;
    }
    // 클릭한 항구가 없으면 현재 유저 위치에서 가장 가까운 내 항구 선택!
    if (state.pos && Number.isFinite(state.pos.lat) && Number.isFinite(state.pos.lng)) {
      mine.sort((a, b) => distMeters(state.pos.lat, state.pos.lng, a.lat, a.lng) - distMeters(state.pos.lat, state.pos.lng, b.lat, b.lng));
    }
    return mine[0];
  }

  function isSailing() {
    return Boolean(state.player?.oceanState?.hasShip && state.player?.oceanState?.sailing);
  }

  // ---------- 1. 항구 조선소 (범선 제작 💎5,000 & 골드 업그레이드 & 출항/하선) ----------
  function ensureShipyardModal() {
    let modal = document.getElementById("oceanShipyardModal");
    if (modal) return modal;
    modal = document.createElement("div");
    modal.id = "oceanShipyardModal";
    modal.className = "modal-bg";
    modal.style.zIndex = "2650";
    modal.innerHTML = `
      <div class="modal-card" style="max-width:540px;width:94vw;max-height:86vh;overflow-y:auto;">
        <button type="button" class="modal-x-btn" id="osyCloseX" aria-label="닫기">✕</button>
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
          <img src="${OCEAN_CONFIG.BOAT_IMG_ROOT}ship_right_0.webp" alt="범선" style="width:52px;height:52px;object-fit:contain;filter:drop-shadow(0 0 10px rgba(56,189,248,0.75));" />
          <div>
            <h3 style="margin:0;font-size:16px;color:#7dd3fc;">⚓ 항구 조선소 · 범선 &amp; 해양 탐험</h3>
            <div style="font-size:11px;color:#94a3b8;">전 해양 무제한 항해 · 100m 대포 무장 · 신규 대륙 진출 · 보물섬 탐험</div>
          </div>
        </div>
        <div id="osyBody"></div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector("#osyCloseX").onclick = () => modal.classList.remove("open");
    modal.addEventListener("click", (e) => { if (e.target === modal) modal.classList.remove("open"); });
    return modal;
  }

  function openShipyardModal(harborStruct = null) {
    if (!state.player?.created) return showBanner?.("캐릭터 생성 후 이용할 수 있습니다.");
    if (harborStruct && harborStruct.id) activeHarborId = harborStruct.id;
    const modal = ensureShipyardModal();
    renderShipyardModal();
    modal.classList.add("open");
  }

  function renderShipyardModal() {
    const body = document.getElementById("osyBody");
    if (!body || !state.player) return;
    const os = ensureOceanState(state.player);
    const pStats = typeof calcPlayerStats === "function" ? calcPlayerStats() : null;
    const st = calcShipStats(os.shipLevel, pStats);
    const cond = getShipCondition(os.shipHp, st.maxHp);
    const harbor = getOwnedHarbor();
    const myStones = Math.floor(Number(state.player.consumables?.magicStone || 0));
    const myGold = Math.floor(Number(state.gpBalance || 0));
    const activeMaps = (os.treasureMaps || []).filter((m) => !m.claimed);

    let html = "";
    if (!os.hasShip) {
      const canCraft = Boolean(harbor) && myStones >= OCEAN_CONFIG.SHIP_CRAFT_STONES;
      html += `
        <div class="info-box" style="border-color:#38bdf8;background:rgba(12,74,110,0.32);">
          <div style="font-size:13px;font-weight:900;color:#bae6fd;margin-bottom:4px;">⛵ 대양 탐험 범선 건조 <span style="font-size:11px;color:#fde047;">(계정당 1척 한정)</span></div>
          <div style="font-size:11.5px;color:#cbd5e1;line-height:1.6;">
            • 제작 조건: 바다 인접 해안 영지 <b>⚓ 무역 항구</b> 보유 (${harbor ? "<b style='color:#4ade80;'>충족</b>" : "<b style='color:#fb7185;'>항구 필요</b>"})<br/>
            • 제작 비용: <b>💎 마정석 ${OCEAN_CONFIG.SHIP_CRAFT_STONES.toLocaleString()}개</b> (보유: 💎${myStones.toLocaleString()}개)<br/>
            • 동기화 전투력: <b>범선 + 내 공격력·방어력·스킬(1~5) 완전 동기화</b><br/>
            • 항해 거리 &amp; 연료: <b>Lv.1 = 내 항구에서 30km</b> (레벨당 +30km · 최대 1,050km) · <b>100m당 100골드</b><br/>
            • 요트 내비게이션 진화: <b>Lv.1 나침반 → Lv.10 레이더 → Lv.20 심연 소나 → Lv.30+ 오토파일럿</b><br/>
            • 4단계 외형 진화: <b>🪵 목선(Lv.1~4) → 🛡️ 철갑선(Lv.5~9) → 🔮 마법 룬 범선(Lv.10~14) → 🐉❄️ 고대 용/빙하 함선(Lv.15+)</b>
          </div>
          <button type="button" class="m-btn gold" id="osyCraftShipBtn" style="margin-top:10px;" ${canCraft ? "" : "disabled"}>
            ⛵ 범선 제작 (💎 마정석 ${OCEAN_CONFIG.SHIP_CRAFT_STONES.toLocaleString()}개)
          </button>
        </div>
      `;
    } else {
      const canUp = st.nextCostGold > 0 && myGold >= st.nextCostGold;
      const shipPreview = getShipStageThumbUrl(st.level);
      const shipPreviewFallback = getShipSpriteUrl("right", 0, st.level);
      const nextStageLv = st.stage?.nextLv || null;
      html += `
        <div class="info-box" style="border-color:#38bdf8;background:rgba(12,74,110,0.32);">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
            <img src="${shipPreview}" onerror="this.onerror=null;this.src='${shipPreviewFallback}'" alt="${st.stage.name}" style="width:92px;height:92px;object-fit:contain;filter:drop-shadow(0 0 10px ${st.stage.aura});flex-shrink:0;" />
            <div style="flex:1;min-width:0;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                <strong style="color:#fde047;font-size:14px;">${st.stage.icon} ${st.stage.name} · Lv.${st.level}</strong>
                <span style="font-size:11px;font-weight:800;color:${cond.color};">${cond.icon} 컨디션 ${cond.label} (${cond.pct}%)</span>
              </div>
              <div style="font-size:11px;color:#cbd5e1;margin-top:2px;">${st.stage.desc}</div>
              <div style="font-size:11px;color:#7dd3fc;margin-top:2px;">
                HP <b>${Math.round(os.shipHp).toLocaleString()} / ${st.maxHp.toLocaleString()}</b> · 속도 <b style="color:#6ee7b7;">${st.speedMps}m/s</b> · 반경 <b style="color:#fde047;">${st.maxRangeKm}km</b> · <b>100m당 100G</b>
              </div>
            </div>
          </div>
          ${renderShipEvolutionStrip(st.level)}
          ${nextStageLv ? `<div style="font-size:11px;color:#fde68a;margin:-2px 0 8px;">✨ Lv.${nextStageLv} 강화 시 외형 진화 (${Math.max(0, nextStageLv - st.level)}레벨 남음)</div>` : `<div style="font-size:11px;color:#fde68a;margin:-2px 0 8px;">🏆 최종 외형 · 고대 용/빙하 함선 달성</div>`}
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:8px;text-align:center;">
            <div style="padding:6px;border-radius:8px;background:rgba(15,23,42,0.75);"><small style="color:#94a3b8;">총 공격력 (동기화)</small><br/><b style="color:#fb923c;">${st.atk.toLocaleString()}</b><br/><small style="color:#64748b;">선박 ${st.baseAtk.toLocaleString()}+캐릭 ${st.playerAtk.toLocaleString()}</small></div>
            <div style="padding:6px;border-radius:8px;background:rgba(15,23,42,0.75);"><small style="color:#94a3b8;">총 방어력 (동기화)</small><br/><b style="color:#60a5fa;">${st.def.toLocaleString()}</b><br/><small style="color:#64748b;">선박 ${st.baseDef.toLocaleString()}+캐릭 ${st.playerDef.toLocaleString()}</small></div>
            <div style="padding:6px;border-radius:8px;background:rgba(15,23,42,0.75);"><small style="color:#94a3b8;">최대 항해 거리</small><br/><b style="color:#4ade80;">${st.maxRangeKm} km</b><br/><small style="color:#64748b;">대포·스킬 ${st.rangeM}m</small></div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${!os.sailing
              ? `<button type="button" class="m-btn gold" id="osySailBtn" style="flex:1;">⛵ 내 범선 타기 ${Number.isFinite(os.shipLat) ? "(정박 위치 승선)" : "(항구 첫 출항)"}</button>`
              : `<button type="button" class="m-btn" id="osyDisembarkBtn" style="flex:1;background:linear-gradient(135deg,#059669,#10b981);color:#fff;">🏝️ 현재 육지에 하선하기</button>`}
            ${st.nextCostGold > 0
              ? `<button type="button" class="m-btn" id="osyUpgradeBtn" style="flex:1;background:rgba(56,189,248,0.22);border-color:#38bdf8;color:#e0f2fe;" ${canUp ? "" : "disabled"}>⬆️ 범선 Lv.${st.level + 1} 강화 (${st.nextCostGold.toLocaleString()}G)</button>`
              : `<button type="button" class="m-btn" disabled style="flex:1;">🏆 최대 강화 Lv.${OCEAN_CONFIG.SHIP_MAX_LEVEL}</button>`}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
            <button type="button" class="m-btn" id="osyToggleSailFlagBtn" style="flex:1;background:${os.showFlagOnSail !== false ? "rgba(250,204,21,0.22)" : "rgba(30,41,59,0.75)"};border-color:${os.showFlagOnSail !== false ? "#facc15" : "#475569"};color:${os.showFlagOnSail !== false ? "#fef08a" : "#94a3b8"};">
              🚩 돛에 내 캐릭터 깃발 표시: <b>${os.showFlagOnSail !== false ? "ON" : "OFF"}</b>
            </button>
          </div>
          <div style="font-size:10.5px;color:#94a3b8;margin-top:6px;">
            💡 레벨업 시 항해 반경 <b>+30km</b> · 대포/선체 강화 · ${st.stage.nextLv ? `<b>Lv.${st.stage.nextLv}</b> 달성 시 다음 외형 진화!` : "최종 고대 용/빙하 함선 외형 달성!"} · 해상에서도 <b>1~5번 스킬</b> 사용 가능!
          </div>
        </div>
      `;
    }

    // 해양 희귀 재료 보유 현황
    html += `
      <div class="info-box" style="margin-top:8px;border-color:rgba(168,85,247,0.45);background:rgba(15,23,42,0.7);">
        <div style="font-size:12px;font-weight:800;color:#e9d5ff;margin-bottom:4px;">🌊 해양 희귀 전리품 재료</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;font-size:11.5px;color:#e2e8f0;">
          <span>🐙 크라켄 촉수 <b>${os.materials.krakenTentacle || 0}</b></span>
          <span>🐋 용연향 <b>${os.materials.whaleAmbergris || 0}</b></span>
          <span>🏴‍☠️ 해적 금화주화 <b>${os.materials.pirateDoubloon || 0}</b></span>
        </div>
      </div>
    `;

    // 보유 보물섬 보물지도 목록
    html += `
      <div class="info-box" style="margin-top:8px;border-color:rgba(250,204,21,0.45);background:rgba(15,23,42,0.7);">
        <div style="font-size:12px;font-weight:800;color:#fde047;margin-bottom:6px;">🗺️ 작은 섬 보물지도 (${activeMaps.length}장 보유)</div>
        ${activeMaps.length === 0
          ? `<div style="font-size:11px;color:#94a3b8;">해안 영지의 해적(T7~T9) 또는 해상 해적선을 격침하면 작은 섬 보물지도를 랜덤 획득합니다.</div>`
          : activeMaps.map((m) => `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:8px;background:rgba(30,41,59,0.75);margin-bottom:5px;">
                <div style="font-size:11.5px;color:#fef08a;">
                  <b>🏝️ ${m.islandName}</b> <small style="color:#94a3b8;">(${m.region} · ${m.lat.toFixed(3)}, ${m.lng.toFixed(3)})</small>
                </div>
                <button type="button" class="m-mini osy-focus-map" data-mid="${m.id}" style="border-color:#facc15;color:#fef08a;">📍 위치 보기</button>
              </div>
            `).join("")}
      </div>
    `;

    body.innerHTML = html;

    const flagToggleBtn = body.querySelector("#osyToggleSailFlagBtn");
    if (flagToggleBtn) {
      flagToggleBtn.onclick = () => {
        os.showFlagOnSail = os.showFlagOnSail === false ? true : false;
        saveState?.();
        notifySuccess?.(os.showFlagOnSail ? "🚩 내 함선 돛과 돛대에 캐릭터 깃발을 적용했습니다!" : "⛵ 함선 돛의 깃발 표시를 껐습니다.");
        openShipyardModal();
      };
    }

    const craftBtn = body.querySelector("#osyCraftShipBtn");
    if (craftBtn) {
      craftBtn.onclick = async () => {
        if (os.hasShip) return notifyError?.("⛵ 대양 탐험 범선은 유저 계정당 1척만 보유·제작할 수 있습니다!");
        if (!hasOwnedHarbor()) return notifyError?.("바다 인접 해안 영지에 ⚓ 항구를 먼저 건설하세요!");
        craftBtn.disabled = true;
        const spent = await spendMagicStoneViaCloud(OCEAN_CONFIG.SHIP_CRAFT_STONES, "structure_build");
        if (!spent.ok) { craftBtn.disabled = false; return notifyError?.(spent.error); }
        os.hasShip = true;
        os.shipLevel = 1;
        os.shipHp = calcShipStats(1).maxHp;
        SFX?.enchantOk?.();
        showBanner?.("⛵ 대양 탐험 범선 건조 완료! 이제 바다로 출항해 해양 몬스터·해적선과 전투하고 신규 대륙을 개척하세요!", 6000, "ok");
        updateHUD?.();
        saveLocal?.();
        syncProfileToSupabase?.();
        renderShipyardModal();
        updateOceanHudBar();
      };
    }

    const upBtn = body.querySelector("#osyUpgradeBtn");
    if (upBtn) {
      upBtn.onclick = () => {
        const curSt = calcShipStats(os.shipLevel);
        if (curSt.nextCostGold <= 0) return;
        if (Number(state.gpBalance || 0) < curSt.nextCostGold) {
          return notifyError?.(`골드가 부족합니다! (필요: ${curSt.nextCostGold.toLocaleString()}G)`);
        }
        state.gpBalance -= curSt.nextCostGold;
        const prevStage = getShipStageMeta(os.shipLevel).stage;
        os.shipLevel += 1;
        const newStageMeta = getShipStageMeta(os.shipLevel);
        const nextSt = calcShipStats(os.shipLevel);
        os.shipMaxHp = nextSt.maxHp;
        os.shipHp = nextSt.maxHp;
        SFX?.enchantOk?.();
        if (newStageMeta.stage > prevStage) {
          setTimeout(() => showBanner?.(`✨ 범선 외형 진화! ${newStageMeta.icon} ${newStageMeta.name} — ${newStageMeta.desc}`, 5200, "ok"), 900);
          SFX?.levelUp?.();
        }
        showBanner?.(`⬆️ 범선 Lv.${os.shipLevel} 강화 완료! (대포 ATK ${nextSt.atk.toLocaleString()} · 방어 ${nextSt.def.toLocaleString()} · HP ${nextSt.maxHp.toLocaleString()})`, 4500, "ok");
        updateHUD?.();
        saveLocal?.();
        syncProfileToSupabase?.();
        renderShipyardModal();
        updateOceanHudBar();
      };
    }

    const sailBtn = body.querySelector("#osySailBtn");
    if (sailBtn) {
      sailBtn.onclick = () => {
        document.getElementById("oceanShipyardModal")?.classList.remove("open");
        boardAndSetSail();
      };
    }

    const disBtn = body.querySelector("#osyDisembarkBtn");
    if (disBtn) {
      disBtn.onclick = () => {
        document.getElementById("oceanShipyardModal")?.classList.remove("open");
        attemptDisembark();
      };
    }

    body.querySelectorAll(".osy-focus-map").forEach((btn) => {
      btn.onclick = () => {
        const m = activeMaps.find((x) => x.id === btn.dataset.mid);
        if (!m) return;
        document.getElementById("oceanShipyardModal")?.classList.remove("open");
        try { map.setView([m.lat, m.lng], Math.max(map.getZoom(), 14), { animate: true }); } catch (_) {}
        showBanner?.(`🗺️ [${m.islandName}] 보물섬 위치로 지도를 이동했습니다! 범선으로 항해해 하선 후 보물상자를 여세요.`, 4800, "ok");
      };
    });
  }

  // ---------- 2. 출항 & 정박 & 하선 (범선은 절대 워프되지 않음!) ----------
  // ⚓ 항구·범선·캐릭터 겹침 방지: 항구(중앙) 기준으로 범선은 수면 방향(~55m), 캐릭터는 반대편 육지 방향(~42m)에 배치
  function computeHarborRespawnPoints(hb) {
    if (!hb || !Number.isFinite(hb.lat) || !Number.isFinite(hb.lng)) return null;
    const cosLat = Math.max(0.2, Math.cos((hb.lat * Math.PI) / 180));
    const offsetByMeters = (angleRad, meters) => ({
      lat: hb.lat + (Math.cos(angleRad) * meters) / 111320,
      lng: hb.lng + (Math.sin(angleRad) * meters) / (111320 * cosLat)
    });

    let shipAngle = Math.PI / 2; // 기본: 동쪽(바다)
    if (typeof isMap3dWaterAt === "function") {
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        const cand = offsetByMeters(ang, 58);
        if (isMap3dWaterAt(cand.lat, cand.lng) === true) {
          shipAngle = ang;
          break;
        }
      }
    }
    const shipPt = offsetByMeters(shipAngle, 58);

    // 캐릭터는 항구 반대편(육지 우선) ~42m 지점에 배치하여 항구·범선 클릭 간섭 완전 제거
    let playerAngle = shipAngle + Math.PI;
    if (typeof isMap3dWaterAt === "function") {
      const oppCand = offsetByMeters(playerAngle, 42);
      if (isMap3dWaterAt(oppCand.lat, oppCand.lng) === true) {
        for (let i = 0; i < 8; i++) {
          const ang = playerAngle + (i * Math.PI) / 4;
          const cand = offsetByMeters(ang, 42);
          if (isMap3dWaterAt(cand.lat, cand.lng) !== true) {
            playerAngle = ang;
            break;
          }
        }
      }
    }
    const playerPt = offsetByMeters(playerAngle, 42);
    return { shipPt, playerPt };
  }

  function renderAnchoredShipMarker() {
    const p = state.player;
    const os = p ? ensureOceanState(p) : null;
    const show = Boolean(os?.hasShip && !os.sailing && Number.isFinite(os.shipLat) && Number.isFinite(os.shipLng));
    if (!show) {
      if (anchoredShipMarker) {
        try { map.removeLayer(anchoredShipMarker); } catch (_) {}
        anchoredShipMarker = null;
      }
      return;
    }
    // 기존에 항구와 정확히 겹쳐 정박된 범선이 있으면 자동으로 수면 쪽 정박 위치로 살짝 분리
    const overlappingHarbor = (state.structures || []).find(
      (s) => isMyHarbor(s) && Number.isFinite(s.lat) && Number.isFinite(s.lng) && distMeters(os.shipLat, os.shipLng, s.lat, s.lng) < 22
    );
    if (overlappingHarbor) {
      const pts = computeHarborRespawnPoints(overlappingHarbor);
      if (pts?.shipPt) {
        os.shipLat = pts.shipPt.lat;
        os.shipLng = pts.shipPt.lng;
      }
    }
    const stMeta = getShipStageMeta(os.shipLevel || 1);
    const shipUrl = getShipSpriteUrl("right", 0, os.shipLevel || 1);
    const icon = L.divIcon({
      className: "",
      html: `
        <div class="wm-marker" style="cursor:pointer;pointer-events:auto;">
          <img class="wm-sprite-img" src="${shipUrl}" style="width:108px;height:100px;pointer-events:auto;filter:drop-shadow(0 0 10px ${stMeta.aura});opacity:${window.__mwIsShip3dActive?.() ? "0" : "0.95"};" alt="정박 중인 내 범선" />
          <div class="wm-name-plate" style="pointer-events:auto;cursor:pointer;border-color:${stMeta.trim};color:#fde047;background:rgba(7,20,38,0.94);">⚓ ${stMeta.icon} 내 범선 Lv.${os.shipLevel || 1} (클릭 승선)</div>
        </div>
      `,
      iconSize: [142, 120],
      iconAnchor: [71, 84]
    });
    if (!anchoredShipMarker) {
      anchoredShipMarker = L.marker([os.shipLat, os.shipLng], { icon, zIndexOffset: 820 }).addTo(map);
      anchoredShipMarker.on("click", (ev) => {
        try { L.DomEvent.stopPropagation(ev); } catch (_) {}
        boardMyShip();
      });
    } else {
      anchoredShipMarker.setLatLng([os.shipLat, os.shipLng]);
      anchoredShipMarker.setIcon(icon);
    }
  }

  function anchorShipBeforeWarp(silent = false) {
    const p = state.player;
    if (!p) return;
    const os = ensureOceanState(p);
    if (!os?.sailing) return;
    if (Number.isFinite(state.pos?.lat) && Number.isFinite(state.pos?.lng)) {
      os.shipLat = state.pos.lat;
      os.shipLng = state.pos.lng;
    }
    os.sailing = false;
    pendingSeaTargetId = null;
    updateCannonRangeVisual();
    updateOceanHudBar();
    renderAnchoredShipMarker();
    refreshPlayerMarker?.();
    if (!silent) {
      showBanner?.("⚓ 범선은 워프되지 않고 현재 바다 위치에 정박했습니다! [⛵ 내 범선 타기] 또는 바다 진입 시 원래 위치의 범선에 승선합니다.", 4800);
    }
    saveLocal?.();
    syncProfileToSupabase?.();
  }

  // ⚓ v0.488 범선 피해 통합: 범선 HP에는 캐릭터 HP가 합산돼 있으므로 피해도 캐릭터에게 같은 비율로 나눠 들어감
  //  - 캐릭터 몫 = 피해 × (캐릭터 최대 HP / 범선 최대 HP) · 범선 HP 0 또는 캐릭터 HP 0이면 침몰
  function applyShipDamage(dmg, sourceName = "", opts = {}) {
    const p = state.player;
    if (!p || !isSailing()) return { sunk: false, playerDmg: 0 };
    if (Date.now() < retreatSafeUntil) return { sunk: false, playerDmg: 0 };
    const os = ensureOceanState(p);
    const pStats = typeof calcPlayerStats === "function" ? calcPlayerStats() : null;
    const st = calcShipStats(os.shipLevel, pStats, os);
    const amount = Math.max(0, Math.round(Number(dmg) || 0));
    os.shipHp = Math.max(0, os.shipHp - amount);
    let playerDmg = 0;
    const pMax = Math.max(1, Number(pStats?.maxHp || 0));
    if (pStats && st.maxHp > 0) {
      playerDmg = Math.max(1, Math.round(amount * (pMax / st.maxHp)));
      p.hp = Math.max(0, Math.round(Number(p.hp || 0) - playerDmg));
      try { window.__mwOnSeaPlayerHurt?.(playerDmg, pMax); } catch (_) {}
    }
    updateHUD?.();
    updateOceanHudBar();
    const sunk = os.shipHp <= 0 || (pStats && p.hp <= 0);
    if (sunk && !opts.deferSink) sinkShip(sourceName);
    return { sunk, playerDmg };
  }

  // 💥 침몰: 침몰 지점에서 가장 가까운 내 항구로 범선이 예인되고 캐릭터도 그 항구로 귀환 → 그 자리에서 바로 재승선 가능
  function sinkShip(sourceName = "") {
    const p = state.player;
    if (!p) return;
    const os = ensureOceanState(p);
    const sinkLat = state.pos.lat, sinkLng = state.pos.lng;
    const mine = (state.structures || []).filter(isMyHarbor).filter((h) => Number.isFinite(h.lat) && Number.isFinite(h.lng));
    mine.sort((a, b) => distMeters(sinkLat, sinkLng, a.lat, a.lng) - distMeters(sinkLat, sinkLng, b.lat, b.lng));
    const hb = mine[0] || null;
    const pStats = typeof calcPlayerStats === "function" ? calcPlayerStats() : null;
    const st = calcShipStats(os.shipLevel, pStats, os);

    os.sailing = false;
    p.sailing = false;
    os.shipHp = Math.round(st.maxHp * 0.5);
    if (pStats) p.hp = Math.max(Number(p.hp || 0), Math.round(pStats.maxHp * 0.3));
    pendingSeaTargetId = null;
    if (hb) {
      activeHarborId = hb.id;
      const pts = computeHarborRespawnPoints(hb);
      os.shipLat = pts ? pts.shipPt.lat : hb.lat;
      os.shipLng = pts ? pts.shipPt.lng : hb.lng;
      state.pos.lat = pts ? pts.playerPt.lat : hb.lat;
      state.pos.lng = pts ? pts.playerPt.lng : hb.lng;
    } else {
      // 항구가 없으면 범선은 침몰 지점에 정박 상태로 남음
      os.shipLat = sinkLat;
      os.shipLng = sinkLng;
    }
    state.pos.targetLat = null;
    state.pos.targetLng = null;
    try { spawnBurst?.(sinkLat, sinkLng, "#38bdf8", 150); } catch (_) {}
    renderAnchoredShipMarker();
    updateCannonRangeVisual();
    refreshPlayerMarker?.();
    updateOceanHudBar();
    if (hb) {
      try { map.setView([hb.lat, hb.lng], Math.max(14, Math.min(16, map.getZoom())), { animate: true }); } catch (_) {}
      const hbName = hb.name || (state.territories?.[hb.tileKey]?.cityName ? `${state.territories[hb.tileKey].cityName} 항구` : "가장 가까운 내 항구");
      showBanner?.(`💥 ${sourceName ? `[${sourceName}]의 공격으로 ` : ""}범선이 침몰했습니다! 가장 가까운 ⚓ ${hbName}로 예인되었습니다 — [⛵ 내 범선 타기]로 여기서 바로 재출항할 수 있어요. (선체 HP 50% 복구)`, 6500);
    } else {
      showBanner?.(`💥 범선이 침몰했습니다! 내 항구가 없어 범선은 침몰 지점에 정박해 있습니다. 해안 영지에 ⚓ 항구를 건설하면 그곳에서 재출항할 수 있어요.`, 6500);
    }
    updateHUD?.();
    saveLocal?.();
    syncProfileToSupabase?.();
  }
  // 💨 해상 전투 긴급 후퇴 (어그로 해제 + 6초 이탈 보호 + 반대 방향 이탈 / HP 35% 이하 위급 시 항구 앞바다 긴급 귀환)
  function retreatFromSeaCombat() {
    const p = state.player;
    if (!p || !isSailing()) return false;
    const now = Date.now();
    const remCd = Math.ceil((lastRetreatAt + RETREAT_COOLDOWN_MS - now) / 1000);
    if (remCd > 0) {
      showBanner?.(`💨 후퇴 재사용 대기 중입니다. (${remCd}초 남음)`, 1800);
      return false;
    }

    const os = ensureOceanState(p);
    const pStats = typeof calcPlayerStats === "function" ? calcPlayerStats() : null;
    const st = calcShipStats(os.shipLevel, pStats, os);
    const cond = getShipCondition(os.shipHp, st.maxHp);

    lastRetreatAt = now;
    retreatSafeUntil = now + RETREAT_SAFE_MS;
    pendingSeaTargetId = null;

    // 주변 해양 몬스터/해적선 어그로·붙잡기 즉시 해제 + 9초간 재추격 방지
    let nearestThreat = null;
    let nearestD = Infinity;
    for (const m of seaMobs.values()) {
      if (m.dead) continue;
      const d = distMeters(state.pos.lat, state.pos.lng, m.lat, m.lng);
      if (d < 600) {
        if (m.aggro && d < nearestD) { nearestD = d; nearestThreat = m; }
        m.aggro = false;
        m.grappleUntil = 0;
        m.lungeUntil = 0;
        m.retreatIgnoreUntil = now + 9000;
      }
    }

    // 위급 상태(HP 35% 이하)이고 내 항구가 있으면 가장 가까운 내 항구 앞 안전한 수면으로 긴급 귀환!
    const mineHarbors = (state.structures || []).filter(isMyHarbor).filter((h) => Number.isFinite(h.lat) && Number.isFinite(h.lng));
    mineHarbors.sort((a, b) => distMeters(state.pos.lat, state.pos.lng, a.lat, a.lng) - distMeters(state.pos.lat, state.pos.lng, b.lat, b.lng));
    const nearestHarbor = mineHarbors[0] || null;

    if (cond.pct <= 35 && nearestHarbor) {
      const pts = computeHarborRespawnPoints(nearestHarbor);
      const safeLat = pts ? pts.shipPt.lat : nearestHarbor.lat;
      const safeLng = pts ? pts.shipPt.lng : nearestHarbor.lng;
      activeHarborId = nearestHarbor.id;
      os.shipLat = safeLat;
      os.shipLng = safeLng;
      state.pos.lat = safeLat;
      state.pos.lng = safeLng;
      state.pos.targetLat = null;
      state.pos.targetLng = null;
      try { map.setView([safeLat, safeLng], Math.max(14, Math.min(16, map.getZoom())), { animate: true }); } catch (_) {}
      spawnBurst?.(safeLat, safeLng, "#38bdf8", 120);
      floatText?.(safeLat, safeLng, "⚓ 항구 긴급 후퇴!", "#7dd3fc");
      showBanner?.("⚓ 선체 위급! 모든 적의 추격을 뿌리치고 가장 가까운 내 항구 앞바다로 긴급 후퇴했습니다! (6초간 피해 면제)", 4200, "ok");
    } else {
      // 일반 후퇴: 위협 반대 방향(또는 가장 가까운 항구 방향)으로 약 220m 자동 전속력 이탈
      const cosLat = Math.max(0.2, Math.cos((state.pos.lat * Math.PI) / 180));
      let escapeAngle = null;
      if (nearestThreat) {
        const dLat = state.pos.lat - nearestThreat.lat;
        const dLng = (state.pos.lng - nearestThreat.lng) * cosLat;
        escapeAngle = Math.atan2(dLng, dLat);
      } else if (nearestHarbor) {
        const dLat = nearestHarbor.lat - state.pos.lat;
        const dLng = (nearestHarbor.lng - state.pos.lng) * cosLat;
        escapeAngle = Math.atan2(dLng, dLat);
      } else {
        escapeAngle = Math.random() * Math.PI * 2;
      }
      const targetLat = state.pos.lat + (Math.cos(escapeAngle) * 220) / 111320;
      const targetLng = state.pos.lng + (Math.sin(escapeAngle) * 220) / (111320 * cosLat);
      state.pos.targetLat = targetLat;
      state.pos.targetLng = targetLng;
      spawnBurst?.(state.pos.lat, state.pos.lng, "#38bdf8", 95);
      floatText?.(state.pos.lat, state.pos.lng, "💨 전투 이탈 후퇴!", "#7dd3fc");
      showBanner?.("💨 전투 이탈 후퇴! 주변 적 어그로가 해제되고 6초간 반격 피해가 면제됩니다. (HP 35% 이하 시 항구 긴급 귀환)", 3800, "ok");
    }

    refreshPlayerMarker?.();
    updateOceanHudBar();
    saveLocal?.();
    return true;
  }

  window.__mwApplyShipDamage = (dmg, sourceName, opts) => applyShipDamage(dmg, sourceName, opts);
  window.__mwIsShipRetreating = () => Date.now() < retreatSafeUntil;
  window.__mwRetreatSeaCombat = retreatFromSeaCombat;

  function boardMyShip() {
    const p = state.player;
    const os = ensureOceanState(p);
    if (!os?.hasShip) return openShipyardModal();
    const hasAnchored = Number.isFinite(Number(os.shipLat)) && Number.isFinite(Number(os.shipLng));
    const harbor = getOwnedHarbor();
    if (!hasAnchored && !harbor && !os.sailing) return notifyError?.("첫 출항할 ⚓ 항구가 필요합니다.");

    // 범선은 절대 워프되지 않음! 기존 정박 위치가 있으면 유저가 그 범선 위치로 이동해 승선
    const targetLat = hasAnchored ? Number(os.shipLat) : harbor.lat;
    const targetLng = hasAnchored ? Number(os.shipLng) : harbor.lng;
    os.shipLat = targetLat;
    os.shipLng = targetLng;
    os.sailing = true;
    if (!hasAnchored) os.shipHp = calcShipStats(os.shipLevel).maxHp;
    p.mounted = false;
    p.dragonMounted = false;
    p.sailing = false;
    state.pos.lat = targetLat;
    state.pos.lng = targetLng;
    state.pos.targetLat = null;
    state.pos.targetLng = null;

    renderAnchoredShipMarker();
    refreshPlayerMarker?.();
    updateCannonRangeVisual();
    updateOceanHudBar();
    spawnOceanMobsAround(state.pos.lat, state.pos.lng);
    try { map.setView([state.pos.lat, state.pos.lng], Math.max(14, Math.min(16, map.getZoom())), { animate: true }); } catch (_) {}
    SFX?.conquer?.();
    showBanner?.(
      hasAnchored
        ? `⛵ 정박해 있던 내 범선(Lv.${os.shipLevel})에 승선했습니다! (범선은 원래 위치 유지)`
        : "⛵ 항구에서 첫 출항! 사거리 100m 내 해양 몬스터·해적선을 대포·스킬로 공격하세요!",
      4800,
      "ok"
    );
    updateHUD?.();
    saveLocal?.();
    syncProfileToSupabase?.();
  }

  function boardAndSetSail() {
    boardMyShip();
  }

  function attemptDisembark() {
    const p = state.player;
    const os = ensureOceanState(p);
    if (!os?.sailing) return;

    const lat = state.pos.lat;
    const lng = state.pos.lng;
    const tile = latLngToTile(lat, lng, TILE_ZOOM);
    const existing = state.territories[tile.key];

    // 1) 3D 벡터 맵 기반 정밀 섬/바다 판별 우선 적용!
    const vecWater = typeof isMap3dWaterAt === "function" ? isMap3dWaterAt(lat, lng) : null;
    if (vecWater === true) {
      return notifyError?.("🌊 바다(수면) 위에서는 하선할 수 없습니다! 섬이나 육지 해안으로 범선을 이동한 뒤 하선하세요.");
    }
    if (vecWater === null) {
      if (existing && existing.terrainType === "SEA") {
        return notifyError?.("🌊 깊은 바다 위에서는 하선할 수 없습니다! 육지나 섬 해안으로 범선을 이동한 뒤 하선하세요.");
      }
      const wPaths = getCachedWaterPaths?.(tile.key) || [];
      if (wPaths.length > 0 && isPointInWater?.(wPaths, lat, lng, 12)) {
        return notifyError?.("🌊 수면 위에서는 하선할 수 없습니다! 육지 쪽으로 조금 더 가까이 이동한 뒤 하선하세요.");
      }
    }

    // 2) 하선 완료 (범선은 하선한 현재 해안 위치에 그대로 정박 유지)
    os.shipLat = lat;
    os.shipLng = lng;
    os.sailing = false;
    pendingSeaTargetId = null;
    updateCannonRangeVisual();
    renderAnchoredShipMarker();
    refreshPlayerMarker?.();
    updateOceanHudBar();

    // 3) 보물섬 근처 하선 시 자동 보물 발견 체크!
    checkTreasureIslandClaim(lat, lng);

    // 4) 아직 개척되지 않은 신규 대륙/섬 육지라면 → 독립 AI 영지 자동 생성! (이미 있어도 즉시 렌더링/캐슬 보정)
    const pickDryCastlePoint = (dLat, dLng, bounds) => {
      if (typeof isMap3dWaterAt !== "function") return { lat: bounds.centerLat, lng: bounds.centerLng };
      if (isMap3dWaterAt(bounds.centerLat, bounds.centerLng) !== true) {
        return { lat: bounds.centerLat, lng: bounds.centerLng };
      }
      const offsets = [
        [0.00022, 0.00022], [-0.00022, 0.00022], [0.00022, -0.00022], [-0.00022, -0.00022],
        [0.00025, 0], [-0.00025, 0], [0, 0.00025], [0, -0.00025]
      ];
      for (const [dl, dg] of offsets) {
        if (isMap3dWaterAt(dLat + dl, dLng + dg) !== true) {
          return { lat: dLat + dl, lng: dLng + dg };
        }
      }
      return { lat: dLat, lng: dLng };
    };

    if (!existing) {
      const b = tileToBounds(tile.x, tile.y, TILE_ZOOM);
      const ownedCnt = Object.values(state.territories).filter((t) => t && t.ownerId === state.userId).length;
      const newTier = Math.min(12, Math.max(1, ownedCnt + 1));
      const aiTerr = createTerritoryData(b, {
        ownerId: null,
        ownerName: `신대륙 AI T${newTier} 수비군`,
        terrainType: "COASTAL",
        tier: newTier,
        cityName: `신대륙 해안 (${tile.x % 100}-${tile.y % 100})`
      });
      aiTerr.isOceanNewContinent = true;
      // 타일 중심이 바다일 수 있으므로 실제 상륙한 육지 지점 부근에 AI 캐슬 배치
      const dryPt = pickDryCastlePoint(lat, lng, b);
      aiTerr.castleLat = dryPt.lat;
      aiTerr.castleLng = dryPt.lng;
      state.territories[tile.key] = aiTerr;
      try { seedAiCastleDefenses?.(state, aiTerr, [], 0); } catch (_) {}
      try { renderTerritoryTile?.(tile.key); } catch (_) {}
      try { ensureSurroundingTerritories?.(lat, lng); } catch (_) {}
      try { ensureTileMonsters?.(tile.key); } catch (_) {}
      try { syncTerritoryToDb?.(tile.key); } catch (_) {}
      SFX?.enchantOk?.();
      showBanner?.(`🗺️ 신규 대륙 상륙! 미개척 영지 [${aiTerr.cityName} · T${newTier}]에 AI 영지가 생성되었습니다. 공격하여 점령할 수 있습니다!`, 6200, "ok");
    } else {
      existing.isOceanNewContinent = true;
      if (existing.terrainType === "SEA") existing.terrainType = "COASTAL";
      const cLat = existing.castleLat ?? existing.bounds?.centerLat;
      const cLng = existing.castleLng ?? existing.bounds?.centerLng;
      if (typeof isMap3dWaterAt === "function" && Number.isFinite(cLat) && isMap3dWaterAt(cLat, cLng) === true) {
        const dryPt = pickDryCastlePoint(lat, lng, existing.bounds || tileToBounds(tile.x, tile.y, TILE_ZOOM));
        existing.castleLat = dryPt.lat;
        existing.castleLng = dryPt.lng;
      }
      try { renderTerritoryTile?.(tile.key); } catch (_) {}
      try { ensureSurroundingTerritories?.(lat, lng); } catch (_) {}
      try { ensureTileMonsters?.(tile.key); } catch (_) {}
      showBanner?.(`⚓ [${existing.cityName || existing.tileKey}] 육지에 하선했습니다!`, 3600, "ok");
    }

    updateHUD?.();
    saveLocal?.();
    syncProfileToSupabase?.();
  }

  // ---------- 3. 해양 전용 몬스터 & 해적선 스폰 (바다 전용 · 동적 최고티어 T12+ 자동 스케일링) ----------
  function rollOceanTier(lat, lng) {
    // MONSTER_TEMPLATES 최고 티어(현재 T12) 이상으로 동적 출현! (향후 T13·T15 확장 시 자동 업그레이드)
    const maxTier = getDynamicMaxFieldTier(MONSTER_TEMPLATES);
    const r = Math.random();
    if (r < 0.15) return maxTier + 2; // 초전설 심해급 (현재 T14)
    if (r < 0.45) return maxTier + 1; // 전설 심해급 (현재 T13)
    return maxTier;                   // 최고 티어급 (현재 T12)
  }

  const seaTileRollCache = new Map(); // tileKey -> { rolledAt, allow } (타일당 3분 1회 10% 판정)

  function spawnOceanMobsForTile(tileKey, bounds, isCoastal = false) {
    const existingCount = [...seaMobs.values()].filter((m) => !m.dead && m.tileKey === tileKey).length;
    if (existingCount >= OCEAN_CONFIG.SEA_MOB_MAX_PER_TILE) return;

    // 🌊 희귀 출현 판정: 타일당 10% 확률(기존 대비 1/10), 3분간 동일 타일 재추첨 방지
    const now = Date.now();
    let rec = seaTileRollCache.get(tileKey);
    if (!rec || now - rec.rolledAt > 180000) {
      rec = { rolledAt: now, allow: Math.random() < (OCEAN_CONFIG.SEA_MOB_TILE_SPAWN_CHANCE ?? 0.10) };
      seaTileRollCache.set(tileKey, rec);
      if (seaTileRollCache.size > 300) seaTileRollCache.clear();
    }
    if (!rec.allow) return;

    const speciesKeys = ["kraken", "whale", "pirate_ship", "abyss_jelly"];
    for (let i = existingCount; i < OCEAN_CONFIG.SEA_MOB_MAX_PER_TILE; i++) {
      const spKey = speciesKeys[Math.floor(Math.random() * speciesKeys.length)];
      const sp = OCEAN_MOB_SPECIES[spKey];
      const tier = rollOceanTier(bounds.centerLat, bounds.centerLng);
      const base = getFieldTierStats(tier);
      const grade = getOceanTierGrade(tier);
      let pt = null;
      for (let tries = 0; tries < 28; tries++) {
        const cand = randomPointInTile(bounds, 0.08);
        // 🏝️ 3D 벡터 맵 기준 섬/육지 위에는 해양 몬스터·해적선 절대 스폰 금지!
        const vecWater = typeof isMap3dWaterAt === "function" ? isMap3dWaterAt(cand.lat, cand.lng) : null;
        if (vecWater === false) continue;
        if (vecWater === true || !isCoastal || (typeof getDepthAtPoint === "function" && getDepthAtPoint(cand.lat, cand.lng) === "deep")) {
          pt = cand;
          break;
        }
      }
      if (!pt) continue;
      const maxHp = Math.round(base.hp * sp.hpMult);
      const mob = {
        id: `sea_${tileKey}_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
        tileKey,
        species: spKey,
        name: `T${tier} ${grade.label} ${sp.name}`,
        tier,
        grade,
        isPirateShip: Boolean(sp.isPirateShip),
        lat: pt.lat,
        lng: pt.lng,
        homeLat: pt.lat,
        homeLng: pt.lng,
        hp: maxHp,
        maxHp,
        atk: Math.round(base.atk * sp.atkMult),
        def: Math.round(base.def * sp.defMult),
        goldReward: Math.round(base.gold * (tier >= 10 ? 3.5 : tier >= 7 ? 2.4 : 1.6)),
        speedMps: sp.speedMps,
        lastAtkAt: 0,
        aggro: false,
        dead: false
      };
      seaMobs.set(mob.id, mob);
      createSeaMobMarker(mob);
    }
  }

  function purgeOceanMobsForTile(tileKey) {
    for (const [id, m] of seaMobs.entries()) {
      if (m.tileKey !== tileKey) continue;
      const mk = seaMarkers.get(id);
      if (mk) { try { map.removeLayer(mk); } catch (_) {} seaMarkers.delete(id); }
      seaMobs.delete(id);
    }
  }

  function purgeOceanMobsExceptTile(keepTileKey) {
    for (const [id, m] of seaMobs.entries()) {
      if (m.tileKey === keepTileKey) continue;
      const mk = seaMarkers.get(id);
      if (mk) { try { map.removeLayer(mk); } catch (_) {} seaMarkers.delete(id); }
      seaMobs.delete(id);
    }
  }

  let lastOceanTileKey = null;

  function spawnOceanMobsAround(lat, lng) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const center = latLngToTile(lat, lng, TILE_ZOOM);
    const tk = center.key;
    lastOceanTileKey = tk;
    // 현재 유저가 서 있는 타일 외 다른 타일의 해양 몬스터·해적선은 즉시 제거 (현재 타일에만 표시)
    purgeOceanMobsExceptTile(tk);

    const sailing = isSailing();
    const terr = state.territories[tk];
    const b = terr?.bounds || tileToBounds(center.x, center.y, TILE_ZOOM);
    if (terr) {
      // 수심 데이터 로드 직후 물 위에 잘못 남아있던 육상 몬스터 즉시 제거!
      try { purgeWaterStrandedLandMonsters?.(tk); } catch (_) {}
      if (terr.terrainType === "SEA") {
        // 점령된 영지(캐슬/던전 영지 등) 내부에는 해적선·해양 몬스터를 스폰하지 않고 기존 객체도 정리
        if (terr.ownerId) {
          purgeOceanMobsForTile(tk);
        } else {
          spawnOceanMobsForTile(tk, b, false);
        }
      } else if (terr.terrainType === "COASTAL") {
        spawnOceanMobsForTile(tk, b, true);
      } else {
        // 육지/강/호수 타일에 잘못 남아있던 해양 몬스터·해적선 즉시 정리
        purgeOceanMobsForTile(tk);
      }
    } else if (sailing) {
      // AI 영지·캐슬이 없는 순수 공해(외해) 타일에도 현재 타일에만 해양 몬스터·해적선 스폰!
      spawnOceanMobsForTile(tk, b, false);
    }
  }

  function buildSeaMobIcon(m) {
    const sp = OCEAN_MOB_SPECIES[m.species] || OCEAN_MOB_SPECIES.kraken;
    const pct = Math.max(4, Math.min(100, Math.round((m.hp / Math.max(1, m.maxHp)) * 100)));
    const sz = m.grade.size;
    return L.divIcon({
      className: "ocean-mob-wrap",
      html: `
        <div style="display:flex;flex-direction:column;align-items:center;pointer-events:auto;cursor:pointer;">
          <div style="width:${Math.max(54, sz)}px;height:5px;background:rgba(2,6,23,0.85);border-radius:99px;overflow:hidden;margin-bottom:2px;border:1px solid rgba(125,211,252,0.4);">
            <div class="om-hp" style="width:${pct}%;height:100%;background:${m.grade.color};"></div>
          </div>
          <img class="${m.species === "whale" ? "ov-whale-2d-img" : m.species === "pirate_ship" ? "ov-pirate-2d-img" : m.species === "kraken" ? "ov-kraken-2d-img" : ""}" src="${sp.img}" alt="${m.name}" style="width:${sz}px;height:${sz}px;object-fit:contain;opacity:${(m.species === "whale" && window.__mwIsPliosaur3dActive?.()) || (m.species === "pirate_ship" && window.__mwIsPirate3dActive?.()) || (m.species === "kraken" && window.__mwIsKraken3dActive?.()) ? "0" : "1"};filter:drop-shadow(0 0 10px ${m.grade.color});" />
          <div style="margin-top:-2px;padding:2px 6px;border-radius:6px;background:rgba(2,6,23,0.88);border:1px solid ${m.grade.color};color:#f8fafc;font-size:10px;font-weight:900;white-space:nowrap;">
            ${m.name}
          </div>
        </div>
      `,
      iconSize: [sz + 24, sz + 26],
      iconAnchor: [(sz + 24) / 2, sz / 2 + 10]
    });
  }

  function createSeaMobMarker(m) {
    if (!map || !L) return;
    const mk = L.marker([m.lat, m.lng], { icon: buildSeaMobIcon(m), zIndexOffset: 520 }).addTo(map);
    mk.on("click", (e) => {
      try { L.DomEvent.stopPropagation(e); } catch (_) {}
      onSeaMobClick(m);
    });
    seaMarkers.set(m.id, mk);
  }

  function removeSeaMob(id) {
    seaMobs.delete(id);
    const mk = seaMarkers.get(id);
    if (mk) { try { map.removeLayer(mk); } catch (_) {} seaMarkers.delete(id); }
  }

  // ---------- 4. 범선 대포 전투 (100m 사거리 엄격 검증) ----------
  function onSeaMobClick(m) {
    if (!m || m.dead) return;
    if (!isSailing()) {
      return notifyError?.("⛵ 해양 몬스터와 해적선은 범선을 타고 출항한 상태에서만 대포로 공격할 수 있습니다!");
    }
    const d = distMeters(state.pos.lat, state.pos.lng, m.lat, m.lng);
    if (d > OCEAN_CONFIG.CANNON_RANGE_M) {
      pendingSeaTargetId = m.id;
      state.pos.targetLat = m.lat;
      state.pos.targetLng = m.lng;
      showBanner?.(`⛵ 사거리 밖 (${Math.round(d)}m / 대포 사거리 ${OCEAN_CONFIG.CANNON_RANGE_M}m) — 범선이 사거리 내로 접근합니다!`, 2400);
      return;
    }
    fireShipCannonAt(m);
  }

  // v0.482: 포탄 연출 일원화 → window.__mwTrigger3dCannonFire (3D 선체 반동 + HD 포격 이펙트 + 포성)
  function fireCannonballVisual(fromLat, fromLng, toLat, toLng, color = "#f97316", shooterKey = "me") {
    if (typeof window.__mwTrigger3dCannonFire === "function") {
      window.__mwTrigger3dCannonFire(fromLat, fromLng, toLat, toLng, color, shooterKey);
      return;
    }
    try {
      const a = map.latLngToContainerPoint([fromLat, fromLng]);
      const b = map.latLngToContainerPoint([toLat, toLng]);
      const el = document.createElement("img");
      el.src = `${OCEAN_CONFIG.OCEAN_IMG_ROOT}cannonball.svg`;
      el.style.cssText = `position:fixed;z-index:1500;width:22px;height:22px;pointer-events:none;left:${a.x}px;top:${a.y}px;transform:translate(-50%,-50%);transition:left 0.28s linear, top 0.28s linear;filter:drop-shadow(0 0 8px ${color});`;
      map.getContainer().appendChild(el);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        el.style.left = `${b.x}px`;
        el.style.top = `${b.y}px`;
      }));
      setTimeout(() => { el.remove(); spawnBurst?.(toLat, toLng, color, 65); }, 290);
    } catch (_) {}
  }

  function getNearestHarborDistM(lat, lng) {
    const harbors = (state.structures || []).filter((s) => s && s.type === "HARBOR" && s.ownerId === state.userId && Number.isFinite(s.lat) && Number.isFinite(s.lng));
    if (!harbors.length) return 0;
    let best = Infinity;
    for (const h of harbors) {
      const d = distMeters(lat, lng, h.lat, h.lng);
      if (d < best) best = d;
    }
    return Number.isFinite(best) ? best : 0;
  }

  function checkRangeAllowed(targetLat, targetLng) {
    const os = ensureOceanState(state.player);
    const maxKm = Math.max(1, Number(os.shipLevel || 1)) * 30;
    const curDistM = getNearestHarborDistM(state.pos.lat, state.pos.lng);
    const nextDistM = getNearestHarborDistM(targetLat, targetLng);
    const nextKm = nextDistM / 1000;
    // 이미 최대 반경 밖이더라도 항구 쪽으로 돌아오는 이동은 항상 허용!
    if (nextKm > maxKm && nextDistM > curDistM + 1) {
      return { ok: false, distKm: nextKm, maxKm, shipLevel: os.shipLevel || 1 };
    }
    return { ok: true, distKm: nextKm, maxKm, shipLevel: os.shipLevel || 1 };
  }

  function castOceanSkill(sk, effMult = 1.0, sScale = 1.0, sLv = 1) {
    if (!isSailing() || !sk) return false;
    const os = ensureOceanState(state.player);
    const pStats = typeof calcPlayerStats === "function" ? calcPlayerStats() : null;
    const st = calcShipStats(os.shipLevel, pStats);
    const now = Date.now();

    if (sk.kind === "heal") {
      const shipHeal = Math.round(st.maxHp * (sk.healPct || 0.25) * sScale);
      os.shipHp = Math.min(st.maxHp, os.shipHp + shipHeal);
      floatText?.(state.pos.lat, state.pos.lng, `⛵ +${shipHeal.toLocaleString()} 선체 HP`, "#4ade80");
      updateOceanHudBar();
      return true;
    }
    if (sk.kind === "buff") {
      updateOceanHudBar();
      return true;
    }

    const rangeM = Math.max(sk.radiusM || 35, st.rangeM);
    retreatSafeUntil = 0; // 공격 시 후퇴 보호 즉시 해제
    let hits = 0;
    for (const m of seaMobs.values()) {
      if (m.dead) continue;
      if (m.frozenUntil && now < m.frozenUntil) continue;
      const d = distMeters(state.pos.lat, state.pos.lng, m.lat, m.lng);
      if (d <= rangeM) {
        const isCrit = Math.random() < (pStats?.critChance || 0.18);
        const raw = st.atk * effMult * (isCrit ? 1.65 : 1.0);
        const dmg = Math.max(45, Math.round((raw - m.def * 0.4) * (0.92 + Math.random() * 0.16)));
        m.hp = Math.max(0, m.hp - dmg);
        m.aggro = true;
        if (m.species === "whale") { m.lungeAt = now; m.lungeUntil = now + 780; }
        if (sk.freezeMs) m.frozenUntil = now + sk.freezeMs;
        fireCannonballVisual(state.pos.lat, state.pos.lng, m.lat, m.lng, sk.color || "#38bdf8");
        floatText?.(m.lat, m.lng, `${sk.icon || "⚡"}${isCrit ? "CRIT " : ""}-${dmg.toLocaleString()}`, sk.color || "#fde047");
        if (m.hp <= 0) handleSeaMobKilled(m);
        else {
          const mk = seaMarkers.get(m.id);
          const hpEl = mk?.getElement()?.querySelector(".om-hp");
          if (hpEl) hpEl.style.width = `${Math.max(4, Math.round((m.hp / Math.max(1, m.maxHp)) * 100))}%`;
        }
        hits++;
      }
    }
    if (window.__mwAttackSeaEventBoss?.(effMult * sScale, sk.name || "⚡")) hits++;
    if (window.__mwAttackWantedSeaTarget?.(effMult * sScale, sk.name || "⚡")) hits++;
    return hits > 0;
  }

  function fireShipCannonAt(m) {
    if (!m || m.dead || !isSailing()) return;
    const os = ensureOceanState(state.player);
    const pStats = typeof calcPlayerStats === "function" ? calcPlayerStats() : null;
    const st = calcShipStats(os.shipLevel, pStats, os);
    const now = Date.now();
    if (now - lastCannonAt < st.reloadMs) return;

    const d = distMeters(state.pos.lat, state.pos.lng, m.lat, m.lng);
    if (d > st.rangeM) {
      showBanner?.(`⛔ 대포 사거리(${st.rangeM}m) 밖입니다! (현재 ${Math.round(d)}m)`);
      return;
    }

    lastCannonAt = now;
    retreatSafeUntil = 0; // 공격 시 후퇴 보호 즉시 해제
    const isCrit = Math.random() < (pStats?.critChance || 0.18);
    const raw = st.atk * (isCrit ? 1.65 : 1.0);
    const dmg = Math.max(40, Math.round((raw - m.def * 0.4) * (0.92 + Math.random() * 0.16)));
    m.hp = Math.max(0, m.hp - dmg);
    m.aggro = true;

    fireCannonballVisual(state.pos.lat, state.pos.lng, m.lat, m.lng, isCrit ? "#fde047" : "#f97316", "me");
    // 피해 숫자는 포탄이 떨어지는 순간에 표시
    setTimeout(() => floatText?.(m.lat, m.lng, `${isCrit ? "💥CRIT " : "💣"}-${dmg.toLocaleString()}`, isCrit ? "#fde047" : "#fb923c"), 420);

    if (m.hp <= 0) {
      handleSeaMobKilled(m);
    } else {
      const mk = seaMarkers.get(m.id);
      if (mk) {
        const hpEl = mk.getElement()?.querySelector(".om-hp");
        if (hpEl) hpEl.style.width = `${Math.max(4, Math.round((m.hp / m.maxHp) * 100))}%`;
      }
    }
  }

  function handleSeaMobKilled(m) {
    m.dead = true;
    if (pendingSeaTargetId === m.id) pendingSeaTargetId = null;
    const sp = OCEAN_MOB_SPECIES[m.species] || OCEAN_MOB_SPECIES.kraken;
    const os = ensureOceanState(state.player);
    const rewards = [];

    // 1) 골드 지급
    creditGp?.(m.goldReward, "ocean_hunt", `${m.name} 격파`);
    rewards.push(`🪙+${m.goldReward.toLocaleString()}G`);

    // 2) 마정석 드롭 (1/10 하향 · 확률형 1개 + 일일 해양 마정석 통합 상한 적용)
    const stChance = Number(m.grade?.stoneChance || 0);
    if (stChance > 0 && Math.random() < stChance) {
      const stRes = grantOceanMagicStonesCapped(state.player, 1);
      if (stRes.granted > 0) rewards.push(`💎마정석+${stRes.granted}`);
    }

    // 3) 해양 희귀 재료
    if (sp.rareMat && Math.random() < 0.65) {
      os.materials[sp.rareMat] = (os.materials[sp.rareMat] || 0) + 1;
      rewards.push(`${sp.rareMatName}+1`);
    }

    // 4) 해적선 격침 시 해적 장비 & 작은 섬 보물지도 드롭!
    if (m.isPirateShip) {
      const gearPool = Object.keys(ITEM_CATALOG || {}).filter((k) => {
        const g = ITEM_CATALOG[k];
        return g && (m.tier >= 7 ? (g.grade === "epic" || g.grade === "rare") : (g.grade === "rare" || g.grade === "common"));
      });
      if (gearPool.length && Math.random() < 0.25 && (state.player.inventory || []).length < 24) {
        const gid = gearPool[Math.floor(Math.random() * gearPool.length)];
        state.player.inventory.push({ uid: `sea_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, itemId: gid, enchant: 0 });
        rewards.push(`${ITEM_CATALOG[gid].icon}${ITEM_CATALOG[gid].name}`);
      }
      if (Math.random() < OCEAN_CONFIG.PIRATE_MAP_DROP_CHANCE.ship) {
        const tm = grantRandomSmallIslandTreasureMap("해상 해적선 격침");
        if (tm) rewards.push(`🗺️보물지도(${tm.islandName})`);
      }
    }

    spawnBurst?.(m.lat, m.lng, m.isPirateShip ? "#f43f5e" : "#38bdf8", 110);
    if (SFX?.kill) SFX.kill();
    showBanner?.(`🌊 [${m.name}] ${m.isPirateShip ? "격침!" : "토벌!"} ${rewards.join(" · ")}`, 5200, "ok");
    removeSeaMob(m.id);
    updateHUD?.();
    saveLocal?.();
    syncProfileToSupabase?.();
  }

  // ---------- 5. 작은 섬 보물지도 시스템 (해안 해적 T7~T9 & 해적선 드롭) ----------
  function grantRandomSmallIslandTreasureMap(sourceLabel = "해적 처치") {
    const os = ensureOceanState(state.player);
    if (!os) return null;
    const existingKeys = new Set([
      ...Object.keys(state.territories || {}),
      ...(os.treasureMaps || []).filter((x) => !x.claimed).map((x) => x.tileKey)
    ]);
    const candidates = SMALL_TREASURE_ISLANDS.filter((isl) => {
      const tk = latLngToTile(isl.lat, isl.lng, TILE_ZOOM).key;
      return !existingKeys.has(tk);
    });
    const pool = candidates.length ? candidates : SMALL_TREASURE_ISLANDS;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const tk = latLngToTile(pick.lat, pick.lng, TILE_ZOOM).key;
    const mapEntry = {
      id: `tmap_isl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      islandName: pick.name,
      region: pick.region,
      lat: pick.lat,
      lng: pick.lng,
      tileKey: tk,
      claimed: false,
      foundAt: Date.now(),
      source: sourceLabel
    };
    os.treasureMaps.push(mapEntry);
    renderTreasureIslandMarkers();
    showBanner?.(`🗺️ [보물지도 획득!] ${sourceLabel}에서 작은 섬 [${pick.name} (${pick.region})] 보물지도를 얻었습니다! 범선으로 탐험하세요!`, 6000, "ok");
    saveLocal?.();
    syncProfileToSupabase?.();
    return mapEntry;
  }

  function onPirateKilled(m) {
    if (!m?.tpl?.coastalPirate) return;
    const rank = m.tpl.pirateRank || 1;
    const chance = OCEAN_CONFIG.PIRATE_MAP_DROP_CHANCE[rank] || 0.25;
    if (Math.random() < chance) {
      grantRandomSmallIslandTreasureMap(m.tpl.name || "해안 해적");
    }
  }

  function renderTreasureIslandMarkers() {
    if (!map || !L || !state.player) return;
    const os = ensureOceanState(state.player);
    const activeIds = new Set();
    for (const tm of (os.treasureMaps || [])) {
      if (tm.claimed) continue;
      activeIds.add(tm.id);
      if (islandMarkers.has(tm.id)) continue;
      const icon = L.divIcon({
        className: "ocean-isl-wrap",
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;">
            <img src="${OCEAN_CONFIG.OCEAN_IMG_ROOT}treasure_island.svg" alt="보물섬" style="width:46px;height:46px;filter:drop-shadow(0 0 12px #facc15);" />
            <div style="padding:2px 6px;border-radius:6px;background:rgba(15,23,42,0.92);border:1px solid #facc15;color:#fef08a;font-size:10px;font-weight:900;white-space:nowrap;">
              🏝️ 보물섬: ${tm.islandName}
            </div>
          </div>
        `,
        iconSize: [110, 68],
        iconAnchor: [55, 34]
      });
      const mk = L.marker([tm.lat, tm.lng], { icon, zIndexOffset: 650 }).addTo(map);
      mk.on("click", (e) => {
        try { L.DomEvent.stopPropagation(e); } catch (_) {}
        claimTreasureIsland(tm);
      });
      islandMarkers.set(tm.id, mk);
    }
    for (const [id, mk] of islandMarkers.entries()) {
      if (!activeIds.has(id)) {
        try { map.removeLayer(mk); } catch (_) {}
        islandMarkers.delete(id);
      }
    }
  }

  function claimTreasureIsland(tm) {
    if (!tm || tm.claimed) return;
    const d = distMeters(state.pos.lat, state.pos.lng, tm.lat, tm.lng);
    if (d > 220) {
      return showBanner?.(`🏝️ [${tm.islandName}] 보물섬까지 ${Math.round(d)}m 남았습니다. 범선으로 가까이 접근해 하선 후 클릭하세요!`, 3600);
    }
    if (isSailing()) {
      return showBanner?.("🏝️ 보물섬에 도착했습니다! 먼저 [하선하기]를 눌러 섬에 상륙한 뒤 보물상자를 여세요.", 3800);
    }
    tm.claimed = true;
    const goldGain = 15000 + Math.floor(Math.random() * 15000);
    // 보물섬 마정석 1/10 하향 (55% 확률로 1개 + 일일 해양 마정석 상한 적용)
    const stRes = Math.random() < 0.55 ? grantOceanMagicStonesCapped(state.player, 1) : { granted: 0 };
    const stoneGain = stRes.granted || 0;
    creditGp?.(goldGain, "treasure_island", `보물섬 ${tm.islandName} 보물`);
    const os = ensureOceanState(state.player);
    os.materials.pirateDoubloon = (os.materials.pirateDoubloon || 0) + 3;

    // 희귀 장비 1종 보너스
    let gearTxt = "";
    const epicPool = Object.keys(ITEM_CATALOG || {}).filter((k) => ITEM_CATALOG[k]?.grade === "epic" || ITEM_CATALOG[k]?.grade === "rare");
    if (epicPool.length && (state.player.inventory || []).length < 24) {
      const gid = epicPool[Math.floor(Math.random() * epicPool.length)];
      state.player.inventory.push({ uid: `tisl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, itemId: gid, enchant: 0 });
      gearTxt = ` · ${ITEM_CATALOG[gid].icon}${ITEM_CATALOG[gid].name}`;
    }

    renderTreasureIslandMarkers();
    spawnBurst?.(tm.lat, tm.lng, "#facc15", 130);
    SFX?.enchantOk?.();
    showBanner?.(`🏴‍☠️✨ [${tm.islandName}] 숨겨진 보물 발견! 🪙+${goldGain.toLocaleString()}G${stoneGain > 0 ? ` · 💎마정석+${stoneGain}` : ""}${gearTxt} (보물지도 사용 완료)`, 7000, "ok");
    updateHUD?.();
    saveLocal?.();
    syncProfileToSupabase?.();
  }

  function checkTreasureIslandClaim(lat, lng) {
    const os = ensureOceanState(state.player);
    if (!os) return;
    for (const tm of (os.treasureMaps || [])) {
      if (!tm.claimed && distMeters(lat, lng, tm.lat, tm.lng) <= 220) {
        claimTreasureIsland(tm);
        break;
      }
    }
  }

  // ---------- 6. HUD 바 & 실시간 해양 시뮬레이션 틱 ----------
  function updateCannonRangeVisual() {
    if (!map || !L) return;
    if (isSailing()) {
      if (!cannonRangeCircle) {
        cannonRangeCircle = L.circle([state.pos.lat, state.pos.lng], {
          radius: OCEAN_CONFIG.CANNON_RANGE_M,
          color: "#38bdf8",
          weight: 1.8,
          dashArray: "5 5",
          fillColor: "#0ea5e9",
          fillOpacity: 0.06,
          interactive: false
        }).addTo(map);
      } else {
        cannonRangeCircle.setLatLng([state.pos.lat, state.pos.lng]);
      }
    } else if (cannonRangeCircle) {
      try { map.removeLayer(cannonRangeCircle); } catch (_) {}
      cannonRangeCircle = null;
    }
  }

  function updateOceanHudBar() {
    if (!state.player?.created) return;
    const os = ensureOceanState(state.player);
    if (!hudBar) {
      hudBar = document.createElement("div");
      hudBar.id = "oceanVoyageHud";
      hudBar.style.cssText = "position:fixed;bottom:84px;left:50%;transform:translateX(-50%);z-index:1120;display:none;align-items:center;gap:6px;padding:6px 10px;border-radius:12px;background:rgba(7,20,38,0.92);border:1.5px solid rgba(56,189,248,0.65);box-shadow:0 8px 22px rgba(0,0,0,0.55);font-size:11.5px;color:#e0f2fe;backdrop-filter:blur(6px);";
      document.body.appendChild(hudBar);
    }
    if (!os.sailing) {
      // 정박 중인 내 범선 근처(220m 이내)라면 1클릭 재승선·조선소 퀵바 표시 (항구/캐릭터 클릭 겹침 없이 바로 탑승!)
      const hasAnchored = Boolean(os.hasShip && Number.isFinite(Number(os.shipLat)) && Number.isFinite(Number(os.shipLng)) && Number.isFinite(state.pos?.lat));
      const dShip = hasAnchored ? distMeters(state.pos.lat, state.pos.lng, Number(os.shipLat), Number(os.shipLng)) : Infinity;
      if (hasAnchored && dShip <= 220) {
        const pStatsOff = typeof calcPlayerStats === "function" ? calcPlayerStats() : null;
        const stOff = calcShipStats(os.shipLevel, pStatsOff, os);
        const condOff = getShipCondition(os.shipHp, stOff.maxHp);
        hudBar.style.display = "flex";
        hudBar.style.flexWrap = "wrap";
        hudBar.style.justifyContent = "center";
        hudBar.style.maxWidth = "calc(100vw - 16px)";
        hudBar.innerHTML = `
          <span style="font-weight:900;color:#fde047;">⚓ 정박 범선 Lv.${stOff.level}</span>
          <span style="color:${condOff.color};">❤️${condOff.pct}%</span>
          <button type="button" class="m-mini" id="ovHudQuickBoardBtn" style="min-height:30px;padding:0 11px;border-color:#facc15;background:rgba(202,138,4,0.28);color:#fef08a;font-weight:900;">⛵ 범선 타기</button>
          <button type="button" class="m-mini" id="ovHudQuickShipyardBtn" style="min-height:30px;padding:0 9px;border-color:#38bdf8;color:#bae6fd;">⚓ 조선소</button>
        `;
        hudBar.querySelector("#ovHudQuickBoardBtn").onclick = () => boardMyShip();
        hudBar.querySelector("#ovHudQuickShipyardBtn").onclick = () => openShipyardModal();
        return;
      }
      hudBar.style.display = "none";
      return;
    }
    const pStats = typeof calcPlayerStats === "function" ? calcPlayerStats() : null;
    const st = calcShipStats(os.shipLevel, pStats, os);
    const cond = getShipCondition(os.shipHp, st.maxHp);
    const distKm = (getNearestHarborDistM(state.pos.lat, state.pos.lng) / 1000).toFixed(1);
    const cargoUsed = (os.cargo || []).reduce((s, c) => s + (Number(c.qty) || 0), 0);
    const nowHud = Date.now();
    const hasGreen = nowHud < (state.player?.greenBuffUntil || 0);
    const effSpeed = Math.round(st.speedMps * (hasGreen ? 1.8 : 1.0));
    const curMp = Math.round(Number(state.player?.mp || 0));
    const retreatCdSec = Math.max(0, Math.ceil((lastRetreatAt + RETREAT_COOLDOWN_MS - nowHud) / 1000));
    const isEmergencyHp = cond.pct <= 35;
    const retreatLabel = retreatCdSec > 0
      ? `💨 ${retreatCdSec}s`
      : (isEmergencyHp ? "⚓ 긴급귀환" : "💨 후퇴");
    const isMobileNarrow = window.innerWidth <= 768;
    const prevMenuOpen = Boolean(hudBar.querySelector("#ovHudMenuTray")?.dataset?.open === "1");
    hudBar.style.display = "flex";
    hudBar.style.flexWrap = "wrap";
    hudBar.style.justifyContent = "center";
    hudBar.style.maxWidth = "calc(100vw - 16px)";
    hudBar.innerHTML = `
      <span style="font-weight:900;color:#7dd3fc;">${st.stage.icon} ${isMobileNarrow ? `Lv.${st.level}` : `${st.stage.name} Lv.${st.level}`}</span>
      <span style="color:${cond.color};" title="범선+캐릭 동기화 HP">❤️${cond.pct}%</span>
      ${isMobileNarrow ? "" : `<span style="color:#38bdf8;" title="범선+캐릭 동기화 MP">💙${curMp.toLocaleString()}</span>`}
      ${isMobileNarrow ? "" : `<span>💨 <b style="color:${hasGreen ? "#4ade80" : "#6ee7b7"};">${effSpeed}m/s${hasGreen ? " 🧪×1.8" : ""}</b></span>`}
      <span>🧭 <b style="color:#fde047;">${distKm}</b>/${st.maxRangeKm}km</span>
      ${cargoUsed > 0 ? `<span style="color:#fef08a;">📦${cargoUsed}/${st.cargoCap}</span>` : ""}
      <button type="button" class="m-mini" id="ovHudFireBtn" style="min-height:28px;padding:0 8px;border-color:#fb923c;color:#fed7aa;">💣 대포</button>
      <button type="button" class="m-mini" id="ovHudRetreatBtn" ${retreatCdSec > 0 ? "disabled" : ""} style="min-height:28px;padding:0 8px;border-color:${isEmergencyHp ? "#f43f5e" : "#38bdf8"};background:${isEmergencyHp ? "rgba(190,18,60,0.35)" : "rgba(14,116,144,0.28)"};color:${isEmergencyHp ? "#fecdd3" : "#e0f2fe"};font-weight:900;" title="어그로 해제 + 6초 피해 면제 후퇴 (HP 35% 이하 시 항구 긴급 귀환)">${retreatLabel}</button>
      <button type="button" class="m-mini" id="ovHudDisembarkBtn" style="min-height:28px;padding:0 8px;border-color:#4ade80;color:#bbf7d0;">🏝️ 하선</button>
      ${isMobileNarrow ? `
        <div style="position:relative;display:inline-flex;">
          <button type="button" class="m-mini" id="ovHudMenuToggleBtn" style="min-height:28px;padding:0 9px;border-color:#facc15;color:#fef08a;font-weight:900;">⚓ 항해 메뉴 ${prevMenuOpen ? "▾" : "▴"}</button>
          <div id="ovHudMenuTray" data-open="${prevMenuOpen ? "1" : "0"}" style="display:${prevMenuOpen ? "grid" : "none"};position:absolute;bottom:36px;right:0;grid-template-columns:1fr 1fr;gap:6px;padding:8px;border-radius:12px;background:rgba(10,18,34,0.96);border:1.5px solid #d4af37;box-shadow:0 10px 28px rgba(0,0,0,0.75);min-width:206px;z-index:1100;">
            <button type="button" class="m-mini" id="ovHudShipyardBtn" style="min-height:36px;border-color:#38bdf8;color:#bae6fd;">⚓ 조선소</button>
            <button type="button" class="m-mini" id="ovHudTradeBtn" style="min-height:36px;border-color:#c084fc;color:#f3e8ff;">🚢 무역/파츠</button>
            <button type="button" class="m-mini" id="ovHudBountyBtn" style="min-height:36px;border-color:#ef4444;color:#fecaca;">🏴‍☠️ 현상수배</button>
            <button type="button" class="m-mini" id="ovHudChartBtn" style="min-height:36px;border-color:#facc15;color:#fef08a;">🗺️ 해도</button>
          </div>
        </div>
      ` : `
        <button type="button" class="m-mini" id="ovHudShipyardBtn" style="min-height:28px;padding:0 8px;border-color:#38bdf8;color:#bae6fd;">⚓ 조선소</button>
        <button type="button" class="m-mini" id="ovHudTradeBtn" style="min-height:28px;padding:0 8px;border-color:#c084fc;color:#f3e8ff;">🚢 무역/파츠</button>
        <button type="button" class="m-mini" id="ovHudBountyBtn" style="min-height:28px;padding:0 8px;border-color:#ef4444;color:#fecaca;">🏴‍☠️ 현상수배</button>
        <button type="button" class="m-mini" id="ovHudChartBtn" style="min-height:28px;padding:0 8px;border-color:#facc15;color:#fef08a;">🗺️ 해도</button>
      `}
    `;
    const menuToggle = hudBar.querySelector("#ovHudMenuToggleBtn");
    const menuTray = hudBar.querySelector("#ovHudMenuTray");
    if (menuToggle && menuTray) {
      menuToggle.onclick = () => {
        const nextOpen = menuTray.dataset.open !== "1";
        menuTray.dataset.open = nextOpen ? "1" : "0";
        menuTray.style.display = nextOpen ? "grid" : "none";
        menuToggle.textContent = `⚓ 항해 메뉴 ${nextOpen ? "▾" : "▴"}`;
      };
    }
    const closeTray = () => {
      if (menuTray) { menuTray.dataset.open = "0"; menuTray.style.display = "none"; }
      if (menuToggle) menuToggle.textContent = "⚓ 항해 메뉴 ▴";
    };
    hudBar.querySelector("#ovHudFireBtn").onclick = () => {
      let best = null, bestD = st.rangeM + 1;
      for (const m of seaMobs.values()) {
        if (m.dead) continue;
        const d = distMeters(state.pos.lat, state.pos.lng, m.lat, m.lng);
        if (d < bestD) { bestD = d; best = m; }
      }
      if (best) { fireShipCannonAt(best); return; }
      if (window.__mwAttackSeaEventBoss?.(1.0)) return;
      if (window.__mwAttackWantedSeaTarget?.(1.0)) return;
      showBanner?.(`💣 사거리 ${st.rangeM}m 이내에 해양 몬스터·해적선·이벤트 보스가 없습니다.`, 2200);
    };
    hudBar.querySelector("#ovHudRetreatBtn").onclick = () => { closeTray(); retreatFromSeaCombat(); };
    hudBar.querySelector("#ovHudDisembarkBtn").onclick = () => { closeTray(); attemptDisembark(); };
    hudBar.querySelector("#ovHudShipyardBtn").onclick = () => { closeTray(); openShipyardModal(); };
    hudBar.querySelector("#ovHudTradeBtn").onclick = () => { closeTray(); window.__mwOpenOceanTradeParts?.("trade"); };
    hudBar.querySelector("#ovHudBountyBtn").onclick = () => { closeTray(); window.__mwOpenOceanBounty?.(); };
    hudBar.querySelector("#ovHudChartBtn").onclick = () => { closeTray(); window.__mwToggleSeaChart?.(); };
  }

  function forceDisembark(silent = true) {
    const p = state.player;
    const os = p?.oceanState;
    if (!os || !os.sailing) return;
    os.sailing = false;
    pendingSeaTargetId = null;
    updateCannonRangeVisual();
    updateOceanHudBar();
    refreshPlayerMarker?.();
    if (!silent) showBanner?.("⚓ 범선에서 하선했습니다.", 2600);
    saveLocal?.();
  }

  let lastSpawnCheckAt = 0;
  let lastHudSyncAt = 0;
  function tick(dtSec) {
    if (!state.player?.created) return;
    const now = Date.now();
    renderTreasureIslandMarkers();

    // 🛡️ 안전 가드: 사망 상태(HP <= 0)이면 즉시 범선 자동 하선!
    // (항해 중 해안/인접 타일의 임시 LAND 판정으로 범선이 사라지던 버그 제거 — 육지 하선은 '🏝️ 하선' 버튼 또는 수도 워프/부활 시에만 실행)
    if (isSailing()) {
      const osNow = ensureOceanState(state.player);
      if (state.isDead || (state.player.hp || 0) <= 0) {
        forceDisembark(true);
        return;
      }
      // 🛡️ 워프 감지 가드: 수도/영지/GPS/던전 등으로 순간이동 시 범선은 절대 따라오지 않고 원래 위치에 정박!
      // (고레벨 Lv.20 범선 고속 항해 245m/s 및 일시적 프레임 지연으로 오작동하지 않도록 선박 속도 비례 임계치 + 육지 착지 판별 적용)
      if (Number.isFinite(osNow.shipLat) && Number.isFinite(osNow.shipLng) && Number.isFinite(state.pos?.lat)) {
        const jumpM = distMeters(state.pos.lat, state.pos.lng, osNow.shipLat, osNow.shipLng);
        const stGuard = calcShipStats(osNow.shipLevel);
        const maxNormalMoveM = Math.max(1200, stGuard.speedMps * Math.max(2, dtSec || 1) * 3.5);
        const stillOnWater = typeof isMap3dWaterAt === "function" && isMap3dWaterAt(state.pos.lat, state.pos.lng) === true;
        if (jumpM > maxNormalMoveM && (!stillOnWater || jumpM > 2500)) {
          osNow.sailing = false;
          pendingSeaTargetId = null;
          updateCannonRangeVisual();
          updateOceanHudBar();
          renderAnchoredShipMarker();
          refreshPlayerMarker?.();
          showBanner?.("⚓ 범선은 워프되지 않고 원래 바다 위치에 정박했습니다! 바다에 들어가거나 [⛵ 내 범선 타기]로 승선하세요.", 4800);
          saveLocal?.();
          return;
        }
      }
      if (Number.isFinite(state.pos?.lat) && Number.isFinite(state.pos?.lng)) {
        osNow.shipLat = state.pos.lat;
        osNow.shipLng = state.pos.lng;
      }
      // 새로고침(F5) 직후나 항해 중에도 하선/대포/조선소 HUD 바가 항상 즉시 보이도록 보장 + 거리(km) 1.5초마다 갱신
      if (!hudBar || hudBar.style.display === "none" || now - lastHudSyncAt > 1500) {
        lastHudSyncAt = now;
        updateOceanHudBar();
      }
    } else {
      renderAnchoredShipMarker();
      if (now - lastHudSyncAt > 1000) {
        lastHudSyncAt = now;
        updateOceanHudBar();
      }
    }

    const curTk = Number.isFinite(state.pos?.lat) && Number.isFinite(state.pos?.lng)
      ? latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM).key
      : null;
    if ((curTk && curTk !== lastOceanTileKey) || now - lastSpawnCheckAt > 4000) {
      lastSpawnCheckAt = now;
      spawnOceanMobsAround(state.pos.lat, state.pos.lng);
    }

    updateCannonRangeVisual();
    if (!isSailing()) return;

    const os = ensureOceanState(state.player);
    const pStats = typeof calcPlayerStats === "function" ? calcPlayerStats() : null;
    const st = calcShipStats(os.shipLevel, pStats);

    // 자동 사거리 진입 시 대포 발사
    if (pendingSeaTargetId) {
      const tm = seaMobs.get(pendingSeaTargetId);
      if (!tm || tm.dead) pendingSeaTargetId = null;
      else if (distMeters(state.pos.lat, state.pos.lng, tm.lat, tm.lng) <= OCEAN_CONFIG.CANNON_RANGE_M) {
        state.pos.targetLat = null;
        state.pos.targetLng = null;
        fireShipCannonAt(tm);
      }
    }

    // 해양 몬스터 & 해적선 AI (항해 중인 범선과 교전)
    for (const m of seaMobs.values()) {
      if (m.dead) continue;
      if (m.frozenUntil && now < m.frozenUntil) continue;
      if (m.retreatIgnoreUntil && now < m.retreatIgnoreUntil) continue;
      const d = distMeters(state.pos.lat, state.pos.lng, m.lat, m.lng);
      if (m.isPirateShip && d < 220 && now >= retreatSafeUntil) m.aggro = true;
      if (m.aggro && d > 85 && d < 450) {
        const stepM = m.speedMps * dtSec;
        const ratio = Math.min(1, stepM / Math.max(1, d));
        m.lat += (state.pos.lat - m.lat) * ratio;
        m.lng += (state.pos.lng - m.lng) * ratio;
        seaMarkers.get(m.id)?.setLatLng?.([m.lat, m.lng]);
      }
      if (m.aggro && now >= retreatSafeUntil && d <= (m.species === "whale" ? 145 : 120) && now - m.lastAtkAt > (m.species === "whale" ? 2000 : 2200)) {
        m.lastAtkAt = now;
        // 합산 방어력(캐릭터+범선) 85% 실제 반영 + 방어 비율 감쇄
        const dmg = Math.max(Math.round(m.atk * 0.12), Math.round(m.atk - st.def * 0.85));
        const hitRes = applyShipDamage(dmg, m.name, { deferSink: true });
        if (m.species === "whale") {
          // 🐋 플리오사우루스(대왕고래)가 수면 위로 솟구쳐 범선을 향해 돌진 반격!
          m.lungeAt = now;
          m.lungeUntil = now + 820;
          spawnBurst?.(m.lat, m.lng, "#38bdf8", 85);
          spawnBurst?.(state.pos.lat, state.pos.lng, "#7dd3fc", 95);
          floatText?.(state.pos.lat, state.pos.lng, `🐋 돌진 반격! -${dmg.toLocaleString()}`, "#fb7185");
        } else if (m.species === "kraken") {
          // 🦕 피스토사우루스가 수면 위로 솟구쳐 범선을 향해 돌진 물기 공격!
          m.grappleAt = now;
          m.grappleUntil = now + 1350;
          window.__mwTriggerKrakenWrap?.(1350);
          spawnBurst?.(state.pos.lat, state.pos.lng, "#38bdf8", 110);
          floatText?.(state.pos.lat, state.pos.lng, `🦕 피스토사우루스 물기 공격! -${dmg.toLocaleString()}`, "#38bdf8");
        } else {
          fireCannonballVisual(m.lat, m.lng, state.pos.lat, state.pos.lng, "#ef4444", m.id);
          floatText?.(state.pos.lat, state.pos.lng, `⛵ -${dmg.toLocaleString()}`, "#fb7185");
        }
        updateOceanHudBar();
        if (hitRes.sunk) sinkShip(m.name);
      }
    }
  }

  return {
    openShipyardModal,
    boardAndSetSail,
    boardMyShip,
    anchorShipBeforeWarp,
    attemptDisembark,
    applyShipDamage,
    retreatFromSeaCombat,
    sinkShip,
    forceDisembark,
    isSailing,
    hasShip: () => Boolean(state.player?.oceanState?.hasShip),
    onPirateKilled,
    castOceanSkill,
    checkRangeAllowed,
    getNearestHarborDistM,
    spawnOceanMobsAround,
    purgeOceanMobsForTile,
    renderTreasureIslandMarkers,
    updateOceanHudBar,
    getActiveSeaMobs: () => Array.from(seaMobs.values()).filter((m) => !m.dead),
    tick
  };
}
