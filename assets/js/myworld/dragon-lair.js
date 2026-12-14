// ============================================================================
// ONETORIA MyWorld — [방탈출형 12층 화염 던전] 용의 둥지와 불의 무기 제작소
// 위치: 인도네시아 브로모 화산 (Mount Bromo, East Java · -7.9425, 112.9530)
// 독립 실내 던전 모드 (mode: "tower_interior") · 필드 스탯/스킬/장비 완전 동기화
// + 11종 절차적 하드코어 방탈출 퍼즐 & 3티어 고대 힌트 문서 드롭 시스템
// ============================================================================

import { generateFloorPuzzleInstance, renderHardcorePuzzleModal } from "./dragon-puzzles.js?v=0.398";

const SPRITE_BASE = "../assets/images/monsters/dragon/sprites/";
const DRAGON_ANIM_BASE = "../assets/images/monsters/dragon/";

export const DRAGON_LAIR_LANDMARK = {
  id: "mount_bromo_dragon_lair",
  name: "용의 둥지와 불의 무기 제작소",
  enName: "DRAGON'S LAIR & FLAME FORGE",
  region: "INDONESIA · MOUNT BROMO",
  lat: -7.9425,
  lng: 112.9530,
  gateLat: -7.9434,
  gateLng: 112.9530,
  gateRadiusM: 100,
  landmarkImg: `${SPRITE_BASE}landmark_volcano.png`
};

// 7가지 무지개빛 용의 알 (온도 순: 차가움 -> 초고온)
export const DRAGON_EGGS = [
  { id: "purple", name: "보라색 알", color: "#a855f7", scales: 1,  zone: "1~5층",  tierHint: "T1~T2", temp: "120°C", img: `${SPRITE_BASE}egg_purple.png` },
  { id: "indigo", name: "남색 알",   color: "#6366f1", scales: 2,  zone: "1~5층",  tierHint: "T2~T3", temp: "240°C", img: `${SPRITE_BASE}egg_indigo.png` },
  { id: "blue",   name: "파란색 알", color: "#38bdf8", scales: 3,  zone: "1~5층",  tierHint: "T3~T5", temp: "420°C", img: `${SPRITE_BASE}egg_blue.png` },
  { id: "green",  name: "초록색 알", color: "#22c55e", scales: 5,  zone: "6~10층", tierHint: "T6~T8", temp: "680°C", img: `${SPRITE_BASE}egg_green.png` },
  { id: "yellow", name: "노란색 알", color: "#eab308", scales: 8,  zone: "6~10층", tierHint: "T9~T10", temp: "950°C", img: `${SPRITE_BASE}egg_yellow.png` },
  { id: "orange", name: "주황색 알", color: "#f97316", scales: 15, zone: "11~12층", tierHint: "T11",   temp: "1,400°C", img: `${SPRITE_BASE}egg_orange.png` },
  { id: "red",    name: "빨간색 알", color: "#ef4444", scales: 25, zone: "11~12층", tierHint: "T12",   temp: "2,200°C", img: `${SPRITE_BASE}egg_red.png` }
];

const RAINBOW_SET_BASE = 59;   // 1+2+3+5+8+15+25
const RAINBOW_SET_BONUS = 21;  // +21 = 총 80개
const RAINBOW_SET_TOTAL = 80;

// 바르가스 NPC가 알 교환 시 한 줄씩 알려주는 방탈출 히든 팁
const VARGAS_HINTS = [
  "💡 [1~2층 팁] 꺼진 화로에 보라·남색 알을 올리면 열기에 반응한 룬 문자 순서가 떠오른다네. 그 순서대로 누르게!",
  "💡 [3~5층 팁] 수증기 파이프는 파란 알의 냉기(-15 PSI)와 용암 밸브(+22 PSI)를 번갈아 조절해 녹색 안전 구간에 맞추게.",
  "💡 [6~8층 팁] 초록 알의 유황 부식산으로 녹슨 자물쇠를 녹인 뒤, 천칭의 추 조합을 목표 무게와 정확히 일치시키게.",
  "💡 [9~10층 팁] 노란 알의 황금빛 광선을 3개의 회전 거울로 굴절시켜 숨겨진 전송 마법진 좌표를 모두 비추게.",
  "💡 [11층 팁] 주황 알을 냉각 제단에 꽂으면 용암이 가라앉고, 식은 징검다리 숫자가 순서대로 빛난다네.",
  "💡 [12층 팁] 빨간 알의 심장 박동 펄스가 울리는 순서대로 4개의 용 석상을 타격하면 최상층 보물고가 열린다네!",
  "💡 [최종 비결] 7가지 무지개 알을 세트로 모으면 비늘 80개를 한 번에 얻는다네. 드래곤 슬레이어로 진정한 화염룡을 베어 보게!"
];

// 18층 설계 데이터 (3개 구역 × 6층 · 20종 랜덤 방탈출 퍼즐 · T1~T12 불속성 몬스터)
const MAX_LAIR_FLOOR = 18;
const FLOOR_CONFIGS = [
  null, // 0F = 베이스캠프
  { floor: 1,  zone: 1, zoneName: "제1구역: 식어버린 재의 회랑", title: "1F · 재의 입구 회랑",       tier: 1,  mobName: "불씨 슬라임",       mobCount: 4, eggDrops: ["purple"],          puzzle: "brazier",  puzzleName: "방탈출 퍼즐", bg: ["#1c1917", "#292524"], accent: "#a855f7", gateImg: "gate_zone1.png", isDragon: false },
  { floor: 2,  zone: 1, zoneName: "제1구역: 식어버린 재의 회랑", title: "2F · 잠든 화로의 방",       tier: 2,  mobName: "화염 고블린",       mobCount: 4, eggDrops: ["purple","indigo"], puzzle: "brazier",  puzzleName: "방탈출 퍼즐", bg: ["#1e1b2e", "#2b1d2e"], accent: "#6366f1", gateImg: "gate_zone1.png", isDragon: false },
  { floor: 3,  zone: 1, zoneName: "제1구역: 식어버린 재의 회랑", title: "3F · 증기 배관 통로",       tier: 3,  mobName: "화염 임프",         mobCount: 5, eggDrops: ["indigo","blue"],   puzzle: "steam",    puzzleName: "방탈출 퍼즐", bg: ["#17202a", "#1e293b"], accent: "#38bdf8", gateImg: "gate_zone1.png", isDragon: false },
  { floor: 4,  zone: 1, zoneName: "제1구역: 식어버린 재의 회랑", title: "4F · 냉각 증기실",          tier: 4,  mobName: "잿빛 화염박쥐",     mobCount: 5, eggDrops: ["blue"],            puzzle: "steam",    puzzleName: "방탈출 퍼즐", bg: ["#132330", "#1e293b"], accent: "#0ea5e9", gateImg: "gate_zone1.png", isDragon: false },
  { floor: 5,  zone: 1, zoneName: "제1구역: 식어버린 재의 회랑", title: "5F · 화염 마력관 통로",     tier: 5,  mobName: "재의 하운드",       mobCount: 4, eggDrops: ["blue"],            puzzle: "steam",    puzzleName: "방탈출 퍼즐", bg: ["#1f1722", "#2d1a28"], accent: "#38bdf8", gateImg: "gate_zone1.png", isDragon: false },
  { floor: 6,  zone: 1, zoneName: "제1구역: 식어버린 재의 회랑", title: "6F · 제1구역 수호자실",     tier: 6,  mobName: "재의 하운드 로드",  mobCount: 4, eggDrops: ["blue","green"],    puzzle: "steam",    puzzleName: "방탈출 퍼즐", bg: ["#241724", "#331a2c"], accent: "#38bdf8", gateImg: "gate_zone1.png", isDragon: false, isZoneBoss: true },
  { floor: 7,  zone: 2, zoneName: "제2구역: 유황과 녹빛 불꽃의 용광로", title: "7F · 유황 침전 용광로", tier: 6,  mobName: "마그마 골렘",       mobCount: 4, eggDrops: ["green"],           puzzle: "scale",    puzzleName: "방탈출 퍼즐", bg: ["#132219", "#1d3123"], accent: "#22c55e", gateImg: "gate_zone2.png", isDragon: false },
  { floor: 8,  zone: 2, zoneName: "제2구역: 유황과 녹빛 불꽃의 용광로", title: "8F · 녹염 부식 저장고", tier: 7,  mobName: "유황 오크 전사",    mobCount: 5, eggDrops: ["green"],           puzzle: "scale",    puzzleName: "방탈출 퍼즐", bg: ["#162518", "#24341e"], accent: "#4ade80", gateImg: "gate_zone2.png", isDragon: false },
  { floor: 9,  zone: 2, zoneName: "제2구역: 유황과 녹빛 불꽃의 용광로", title: "9F · 천칭의 화염관",    tier: 8,  mobName: "화염 리자드맨",     mobCount: 5, eggDrops: ["green"],           puzzle: "scale",    puzzleName: "방탈출 퍼즐", bg: ["#1b2615", "#2c3419"], accent: "#84cc16", gateImg: "gate_zone2.png", isDragon: false },
  { floor: 10, zone: 2, zoneName: "제2구역: 유황과 녹빛 불꽃의 용광로", title: "10F · 황금빛 굴절의 회랑", tier: 9, mobName: "녹염 와이번",       mobCount: 4, eggDrops: ["yellow"],          puzzle: "prism",    puzzleName: "방탈출 퍼즐", bg: ["#241f0e", "#352a12"], accent: "#eab308", gateImg: "gate_zone2.png", isDragon: true  },
  { floor: 11, zone: 2, zoneName: "제2구역: 유황과 녹빛 불꽃의 용광로", title: "11F · 연금술 첨탑 회랑",  tier: 9,  mobName: "황금 화염 리자드",  mobCount: 4, eggDrops: ["yellow"],          puzzle: "prism",    puzzleName: "방탈출 퍼즐", bg: ["#281e0c", "#3a2810"], accent: "#eab308", gateImg: "gate_zone2.png", isDragon: false },
  { floor: 12, zone: 2, zoneName: "제2구역: 유황과 녹빛 불꽃의 용광로", title: "12F · 용광로 군주의 방",  tier: 10, mobName: "헬하운드 로드",     mobCount: 4, eggDrops: ["yellow"],          puzzle: "prism",    puzzleName: "방탈출 퍼즐", bg: ["#2a1c0c", "#3b230f"], accent: "#facc15", gateImg: "gate_zone2.png", isDragon: false, isZoneBoss: true },
  { floor: 13, zone: 3, zoneName: "제3구역: 심연의 용왕 둥지",   title: "13F · 용암 징검다리 입구",  tier: 10, mobName: "심연 화염 골렘",    mobCount: 4, eggDrops: ["orange"],          puzzle: "lava",     puzzleName: "방탈출 퍼즐", bg: ["#2b130a", "#411608"], accent: "#f97316", gateImg: "gate_zone3.png", isDragon: false },
  { floor: 14, zone: 3, zoneName: "제3구역: 심연의 용왕 둥지",   title: "14F · 이그니스 둥지 회랑",  tier: 11, mobName: "이그니스 와이번",   mobCount: 3, eggDrops: ["orange"],          puzzle: "lava",     puzzleName: "방탈출 퍼즐", bg: ["#2b1109", "#431407"], accent: "#f97316", gateImg: "gate_zone3.png", isDragon: true  },
  { floor: 15, zone: 3, zoneName: "제3구역: 심연의 용왕 둥지",   title: "15F · 용언 석판의 방",      tier: 11, mobName: "고대 이그니스 드래곤", mobCount: 3, eggDrops: ["orange"],        puzzle: "lava",     puzzleName: "방탈출 퍼즐", bg: ["#2d0e08", "#451208"], accent: "#f97316", gateImg: "gate_zone3.png", isDragon: true,  isZoneBoss: true },
  { floor: 16, zone: 3, zoneName: "제3구역: 심연의 용왕 둥지",   title: "16F · 붉은 알의 봉인실",    tier: 12, mobName: "화염룡 친위대",     mobCount: 3, eggDrops: ["orange","red"],    puzzle: "heartbeat", puzzleName: "방탈출 퍼즐", bg: ["#2a0908", "#440d0a"], accent: "#ef4444", gateImg: "gate_zone3.png", isDragon: true  },
  { floor: 17, zone: 3, zoneName: "제3구역: 심연의 용왕 둥지",   title: "17F · 용왕의 전초 관문",    tier: 12, mobName: "심연의 비룡",       mobCount: 2, eggDrops: ["red"],             puzzle: "heartbeat", puzzleName: "방탈출 퍼즐", bg: ["#280807", "#450b0a"], accent: "#ef4444", gateImg: "gate_zone3.png", isDragon: true  },
  { floor: 18, zone: 3, zoneName: "제3구역: 심연의 용왕 둥지",   title: "18F · 고대 화염룡의 둥지",  tier: 12, mobName: "고대 화염룡의 분신", mobCount: 1, eggDrops: ["red"],             puzzle: "heartbeat", puzzleName: "심장 박동 동기화 봉인", bg: ["#260707", "#450a0a"], accent: "#ef4444", gateImg: "gate_zone3.png", isDragon: true,  isFinalBoss: true }
];

const FALLBACK_TIER_STATS = {
  1:  { hp: 5136,   atk: 305,  def: 80,   exp: 155,  gold: 100 },
  2:  { hp: 10448,  atk: 490,  def: 152,  exp: 247,  gold: 170 },
  3:  { hp: 19400,  atk: 766,  def: 268,  exp: 360,  gold: 255 },
  4:  { hp: 31800,  atk: 1100, def: 409,  exp: 510,  gold: 370 },
  5:  { hp: 50250,  atk: 1540, def: 584,  exp: 700,  gold: 520 },
  6:  { hp: 77600,  atk: 2138, def: 823,  exp: 920,  gold: 700 },
  7:  { hp: 118500, atk: 2868, def: 1123, exp: 1200, gold: 940 },
  8:  { hp: 172800, atk: 3742, def: 1498, exp: 1520, gold: 1240 },
  9:  { hp: 251571, atk: 4817, def: 1971, exp: 1900, gold: 1580 },
  10: { hp: 332400, atk: 5726, def: 2380, exp: 2350, gold: 1960 },
  11: { hp: 474000, atk: 7174, def: 3016, exp: 3200, gold: 2650 },
  12: { hp: 636750, atk: 8780, def: 3698, exp: 4500, gold: 3700 }
};

// 필드 MONSTER_TEMPLATES(객체)에서 해당 티어(T1~T12)의 정확한 평균 HP·ATK·DEF·EXP·Gold 추출 (프리즌 어비스와 100% 동일)
function getFieldTierStats(MONSTER_TEMPLATES, tier) {
  const t = Math.max(1, Math.min(12, Math.round(Number(tier) || 1)));
  if (MONSTER_TEMPLATES && typeof MONSTER_TEMPLATES === "object") {
    const allTier = Object.values(MONSTER_TEMPLATES).filter((m) => m && Number(m.tier) === t);
    const nonBoss = allTier.filter((m) => !m.isBoss);
    const list = nonBoss.length > 0 ? nonBoss : allTier;
    if (list.length > 0) {
      const avg = (k) => Math.round(list.reduce((s, m) => s + (Number(m[k]) || 0), 0) / list.length);
      return {
        tier: t,
        hp: avg("hp") || FALLBACK_TIER_STATS[t].hp,
        atk: avg("atk") || FALLBACK_TIER_STATS[t].atk,
        def: avg("def") || FALLBACK_TIER_STATS[t].def,
        exp: avg("exp") || FALLBACK_TIER_STATS[t].exp,
        gold: avg("gold") || avg("gp") || FALLBACK_TIER_STATS[t].gold,
        sampleSprite: list[0]?.sprite || list[0]?.img || null
      };
    }
  }
  return { tier: t, ...FALLBACK_TIER_STATS[t], sampleSprite: null };
}

export function initDragonLair(ctx) {
  const {
    state, map, L,
    SKILLS, CLASS_SKILLS, skillMpCost, ITEM_CATALOG, MONSTER_TEMPLATES,
    getEquippedWeaponMeta, calcStats, gainExp, creditGp,
    spendMagicStoneViaCloud, syncProfileToSupabase,
    trackMissionProgress, addCombatLog,
    updateHUD, saveLocal, showBanner, SFX, playTone, distMeters,
    getPlayerSpriteUrl, getPlayerAnimUrl, onWarpToGate
  } = ctx;

  let mode = "overworld"; // "overworld" | "tower_interior" (완전 독립 실내 던전 모드)
  let landmarkMarker = null;
  let gateLeashActive = false;
  let gateLeashCircle = null;

  // 실내 층 기둥(장애물 충돌 판정용)
  const ROOM_PILLARS = [
    { x: 255, y: 215, r: 28 },
    { x: 845, y: 215, r: 28 },
    { x: 255, y: 475, r: 28 },
    { x: 845, y: 475, r: 28 }
  ];

  // Image cache
  const imgCache = new Map();
  function loadImg(url) {
    if (!url) return null;
    if (imgCache.has(url)) return imgCache.get(url);
    const im = new Image();
    im.src = url;
    imgCache.set(url, im);
    return im;
  }

  // Preload dragon animations + key sprites
  const dragonIdleFrames = [0, 1, 2, 3, 4, 5].map((i) => loadImg(`${DRAGON_ANIM_BASE}idle00${i}.png`));
  const dragonFlyFrames  = [0, 1, 2, 3, 4, 5].map((i) => loadImg(`${DRAGON_ANIM_BASE}fly00${i}.png`));
  const dragonAtkFrames  = [0, 1, 2, 3, 4, 5].map((i) => loadImg(`${DRAGON_ANIM_BASE}attak00${i}.png`));
  const spriteImgs = {
    vargas: loadImg(`${SPRITE_BASE}npc_vargas_shop.png`),
    kain: loadImg(`${SPRITE_BASE}npc_kain_shop.png`),
    whelp: loadImg(`${SPRITE_BASE}npc_whelp.png`),
    gateEntrance: loadImg(`${SPRITE_BASE}gate_entrance.png`),
    gate1: loadImg(`${SPRITE_BASE}gate_zone1.png`),
    gate2: loadImg(`${SPRITE_BASE}gate_zone2.png`),
    gate3: loadImg(`${SPRITE_BASE}gate_zone3.png`),
    altar: loadImg(`${SPRITE_BASE}dragon_altar.png`),
    brazier: loadImg(`${SPRITE_BASE}brazier.png`),
    lever: loadImg(`${SPRITE_BASE}lever.png`),
    chest: loadImg(`${SPRITE_BASE}chest_flame.png`),
    stepping: loadImg(`${SPRITE_BASE}stepping_lava.png`)
  };

  // Persistent dungeon state on state.player.dragonLair
  function ensurePlayerLairState() {
    if (!state.player) return {
      eggs: { purple: 0, indigo: 0, blue: 0, green: 0, yellow: 0, orange: 0, red: 0 },
      scales: 0, maxUnlockedFloor: 1, clearedFloors: [],
      unlockedHints: 0, metVargas: false, clearCount: 0, bestRank: ""
    };
    if (!state.player.dragonLair) {
      state.player.dragonLair = {
        eggs: { purple: 0, indigo: 0, blue: 0, green: 0, yellow: 0, orange: 0, red: 0 },
        scales: 0, maxUnlockedFloor: 1, clearedFloors: [],
        unlockedHints: 0, metVargas: false, clearCount: 0, bestRank: ""
      };
    }
    const dl = state.player.dragonLair;
    if (!dl.eggs) dl.eggs = { purple: 0, indigo: 0, blue: 0, green: 0, yellow: 0, orange: 0, red: 0 };
    for (const e of DRAGON_EGGS) if (typeof dl.eggs[e.id] !== "number") dl.eggs[e.id] = 0;
    if (typeof dl.scales !== "number") dl.scales = 0;
    if (typeof dl.maxUnlockedFloor !== "number" || dl.maxUnlockedFloor < 1) dl.maxUnlockedFloor = 1;
    if (!Array.isArray(dl.clearedFloors)) dl.clearedFloors = [];
    if (typeof dl.unlockedHints !== "number") dl.unlockedHints = 0;
    if (!dl.floorKills || typeof dl.floorKills !== "object") dl.floorKills = {};
    if (!dl.floorHintTier || typeof dl.floorHintTier !== "object") dl.floorHintTier = {};
    return dl;
  }

  // Indoor runtime state
  const ROOM_W = 1100;
  const ROOM_H = 680;
  let currentFloor = 0; // 0 = Basecamp, 1..18 = Puzzle/Combat Floors
  let playerPos = { x: ROOM_W / 2, y: ROOM_H - 130, tx: null, ty: null, targetMobId: null, facing: 1, anim: "idle", attackUntil: 0, hurtUntil: 0 };
  let monsters = [];
  let cluesCollected = 0;
  let cluesRequired = 1;
  let puzzleSolved = false;
  let activePuzzleInstance = null;
  let particles = [];
  let floatTexts = [];
  let fxRings = [];
  let keysDown = {};
  let rafId = 0;
  let lastTs = 0;
  let tickCount = 0;
  let skillCooldowns = {};
  let activePuzzleState = null;

  // ---------- 1. Worldmap Volcano Landmark (Mount Bromo) ----------
  function isWithinGateRadius(lat, lng) {
    if (typeof distMeters !== "function") return true;
    return distMeters(lat, lng, DRAGON_LAIR_LANDMARK.lat, DRAGON_LAIR_LANDMARK.lng) <= DRAGON_LAIR_LANDMARK.gateRadiusM + 40;
  }

  function setGateLeash(active) {
    gateLeashActive = Boolean(active);
    if (!map || !L) return;
    if (gateLeashActive) {
      if (!gateLeashCircle) {
        gateLeashCircle = L.circle([DRAGON_LAIR_LANDMARK.lat, DRAGON_LAIR_LANDMARK.lng], {
          radius: DRAGON_LAIR_LANDMARK.gateRadiusM, color: "#f97316", weight: 2,
          dashArray: "6 6", fillColor: "#dc2626", fillOpacity: 0.08, interactive: false
        }).addTo(map);
      }
    } else if (gateLeashCircle) {
      try { map.removeLayer(gateLeashCircle); } catch (_) {}
      gateLeashCircle = null;
    }
  }

  function checkOutdoorMoveAllowed(destLat, destLng) {
    if (!gateLeashActive || isWithinGateRadius(destLat, destLng)) return true;
    showBanner("브로모 화산 용의 둥지 입구 반경 100m 이내에서만 이동할 수 있습니다. (이탈하려면 [수도] 워프를 사용하세요)", 3200);
    return false;
  }

  function mountWorldLandmark() {
    if (!map || !L || landmarkMarker) return;
    let embersHtml = "";
    for (let i = 0; i < 10; i++) {
      const dx = Math.round(((i % 5) - 2) * 16 + (i % 2 ? 4 : -4));
      const delay = (-(i * 0.36)).toFixed(2);
      const dur = (2.2 + (i % 4) * 0.5).toFixed(2);
      const sz = (2.6 + (i % 3) * 1.2).toFixed(1);
      embersHtml += `<i class="dl-ember-p" style="--dx:${dx}px;--del:${delay}s;--dur:${dur}s;--sz:${sz}px;"></i>`;
    }
    const icon = L.divIcon({
      className: "dl-landmark-wrap",
      html: `
        <div class="dl-landmark" title="Mount Bromo · 용의 둥지와 불의 무기 제작소 (1~12F)">
          <div class="dl-landmark-halo"></div>
          <img class="dl-landmark-img" src="${DRAGON_LAIR_LANDMARK.landmarkImg}" alt="Dragon's Lair" />
          <div class="dl-peak-smoke" aria-hidden="true">
            <span class="dl-smoke-wisp w1"></span>
            <span class="dl-smoke-wisp w2"></span>
            <span class="dl-smoke-wisp w3"></span>
            ${embersHtml}
          </div>
          <div class="dl-landmark-plate">
            <span class="dl-lp-region">${DRAGON_LAIR_LANDMARK.region}</span>
            <strong>용의 둥지 · 불의 제작소</strong>
            <small>18F 방탈출 화염 던전 (20종 퍼즐)</small>
          </div>
        </div>
      `,
      iconSize: [168, 218],
      iconAnchor: [84, 188]
    });
    landmarkMarker = L.marker([DRAGON_LAIR_LANDMARK.lat, DRAGON_LAIR_LANDMARK.lng], { icon, zIndexOffset: 905 }).addTo(map);
    landmarkMarker.on("click", (e) => {
      try { L.DomEvent.stopPropagation(e); } catch (_) {}
      openEntryModal();
    });
  }

  // ---------- 2. DOM Setup ----------
  function ensureDom() {
    if (!document.getElementById("dragonLairStage")) {
      const stage = document.createElement("div");
      stage.id = "dragonLairStage";
      stage.innerHTML = `
        <canvas id="dragonLairCanvas"></canvas>
        <div class="dl-top-hud">
          <div class="dl-floor-badge">
            <span class="dl-floor-code" id="dlFloorCode">입구</span>
            <div class="dl-floor-meta">
              <strong id="dlFloorTitle">용의 둥지 · 브로모 화산 입구</strong>
              <small id="dlFloorGoal">NPC 바르가스 & 카인 · 최종 화염 결계</small>
            </div>
          </div>
          <div class="dl-top-actions">
            <div class="dl-stat-pill" title="보유 용의 비늘">
              <img src="${SPRITE_BASE}dragon_scales.png" alt="비늘" />
              <span>비늘 <b id="dlScaleCnt">0</b></span>
            </div>
            <div class="dl-stat-pill dl-stone-pill" title="보유 마정석">
              <img src="${SPRITE_BASE}magic_stone.png" alt="마정석" />
              <span>마정석 <b id="dlStoneCnt">0</b></span>
            </div>
            <button type="button" class="dl-btn dl-btn-gold" id="dlBtnVargas">🧙‍♂️ 바르가스</button>
            <button type="button" class="dl-btn dl-btn-cyan" id="dlBtnKain">⚔️ 무기상인 카인</button>
            <button type="button" class="dl-btn" id="dlBtnBasecamp">🏕️ 입구</button>
            <button type="button" class="dl-btn dl-btn-exit" id="dlBtnExit">나가기</button>
          </div>
        </div>

        <div class="dl-egg-tray" id="dlEggTray"></div>

        <div class="dl-mobile-bar" id="dlMobileBar">
          <button type="button" class="dl-btn dl-btn-gold" id="dlMobActionBtn">🔥 결계 돌파</button>
          <button type="button" class="dl-btn" id="dlMobFloorsBtn">📋 층/미션</button>
          <button type="button" class="dl-btn" id="dlMobVargasBtn" title="알 감정사 바르가스">🧙‍♂️</button>
          <button type="button" class="dl-btn dl-btn-cyan" id="dlMobKainBtn" title="무기상인 카인">⚔️</button>
        </div>

        <div class="dl-boss-bar" id="dlBossBar" style="display:none;">
          <div class="dl-boss-head">
            <span id="dlBossName">보스</span>
            <span id="dlBossHpTxt">0 / 0</span>
          </div>
          <div class="dl-boss-track"><div class="dl-boss-fill" id="dlBossFill"></div></div>
        </div>

        <div class="dl-side-panel" id="dlSidePanel">
          <div class="dl-side-title"><span>🔥 층 이동 (1~18F)</span><span id="dlUnlockedLbl">1/18F</span></div>
          <div class="dl-floor-grid" id="dlFloorGrid"></div>
          <div class="dl-mission-box" id="dlMissionBox"></div>
          <button type="button" class="dl-btn dl-btn-gold" id="dlActionBtn" style="width:100%;">🔥 퍼즐 장치 작동</button>
          <button type="button" class="dl-btn" id="dlRespawnBtn" style="width:100%;display:none;">⚔️ 몬스터 추가 소환 (힌트 파밍)</button>
        </div>

        <div class="dl-hint-bar" id="dlHintBar">클릭/WASD 이동 · 1~5 스킬 · 두뇌파는 1마리 처치 후 바로 도전 / 파밍파는 사냥으로 3티어 힌트 문서 해금!</div>
      `;
      document.body.appendChild(stage);

      stage.querySelector("#dlBtnVargas").addEventListener("click", () => openVargasModal());
      stage.querySelector("#dlBtnKain").addEventListener("click", () => openKainModal());
      stage.querySelector("#dlBtnBasecamp").addEventListener("click", () => loadFloor(0));
      stage.querySelector("#dlBtnExit").addEventListener("click", () => exitLair());
      stage.querySelector("#dlActionBtn").addEventListener("click", () => handleContextualAction());
      stage.querySelector("#dlRespawnBtn").addEventListener("click", () => spawnFloorWave(currentFloor));
      stage.querySelector("#dlMobActionBtn").addEventListener("click", () => handleContextualAction());
      stage.querySelector("#dlMobVargasBtn").addEventListener("click", () => openVargasModal());
      stage.querySelector("#dlMobKainBtn").addEventListener("click", () => openKainModal());
      stage.querySelector("#dlMobFloorsBtn").addEventListener("click", () => {
        stage.querySelector("#dlSidePanel")?.classList.toggle("open");
      });
      bindCanvasEvents(stage.querySelector("#dragonLairCanvas"));
    }

    if (!document.getElementById("dlModalBackdrop")) {
      const bd = document.createElement("div");
      bd.id = "dlModalBackdrop";
      bd.className = "dl-modal-backdrop";
      bd.innerHTML = `<div class="dl-modal" id="dlModalBox"></div>`;
      bd.addEventListener("click", (e) => { if (e.target === bd) closeModal(); });
      document.body.appendChild(bd);
    }
  }

  function openModal(html) {
    ensureDom();
    const bd = document.getElementById("dlModalBackdrop");
    const box = document.getElementById("dlModalBox");
    box.innerHTML = html;
    bd.classList.add("open");
    box.querySelectorAll("[data-dl-close]").forEach((b) => b.addEventListener("click", closeModal));
    return box;
  }

  function closeModal() {
    const bd = document.getElementById("dlModalBackdrop");
    if (bd) bd.classList.remove("open");
    activePuzzleState = null;
  }

  // ---------- 3. Entry Modal & World Transition ----------
  function warpToBromoGate() {
    setGateLeash(true);
    if (typeof onWarpToGate === "function") {
      onWarpToGate(DRAGON_LAIR_LANDMARK.gateLat, DRAGON_LAIR_LANDMARK.gateLng, DRAGON_LAIR_LANDMARK.lat, DRAGON_LAIR_LANDMARK.lng);
    }
    showBanner("🌋 인도네시아 브로모 화산 [용의 둥지] 입구로 워프했습니다!", 3000);
  }

  function openEntryModal() {
    const dl = ensurePlayerLairState();
    const totalEggs = DRAGON_EGGS.reduce((s, e) => s + (dl.eggs[e.id] || 0), 0);
    const hasLance = hasWeapon("flame_lance");
    const hasSlayer = hasWeapon("dragon_slayer");
    const box = openModal(`
      <div class="dl-modal-head">
        <h3>🌋 용의 둥지와 불의 무기 제작소 (Mount Bromo)</h3>
        <button type="button" class="dl-close-btn" data-dl-close>✕</button>
      </div>
      <div class="dl-npc-hero">
        <img src="${DRAGON_LAIR_LANDMARK.landmarkImg}" alt="브로모 화산" style="width:116px;height:116px;" />
        <div>
          <strong style="color:#fde047;font-size:15px;">인도네시아 브로모 화산 · 방탈출형 18층 화염 던전</strong>
          <p class="dl-npc-quote">
            1~18층의 불속성 몬스터(T1~T12)를 처치하고 방탈출 퍼즐을 풀어 <b>7가지 무지개 용의 알</b>을 모으세요.<br/>
            입구의 <b>알 감정사 바르가스</b>에게 [용의 비늘]로 교환한 뒤, 우측의 <b>무기상인 카인</b>에게서
            <b>화염의 룬랜스</b> 또는 <b>드래곤 슬레이어</b>를 구매해 최종 화염 결계를 돌파하세요!
          </p>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px;font-size:12px;">
        <div class="dl-mission-box"><b>최고 도달 층</b><br/>${dl.maxUnlockedFloor}F / ${MAX_LAIR_FLOOR}F (클리어 ${dl.clearCount || 0}회 ${dl.bestRank ? `· 최고 ${dl.bestRank}` : ""})</div>
        <div class="dl-mission-box"><b>보유 알 / 용의 비늘</b><br/>🥚 ${totalEggs}개 · 🐉 비늘 ${dl.scales}개</div>
        <div class="dl-mission-box"><b>전설 불의 무기</b><br/>${hasSlayer ? "🐉 드래곤 슬레이어 보유" : hasLance ? "🔥 화염의 룬랜스 보유" : "미보유 (카인 대장간 제작)"}</div>
      </div>
      <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;">
        <button type="button" class="dl-btn" id="dlWarpBtn">🌋 브로모 화산 입구로 워프</button>
        <button type="button" class="dl-btn dl-btn-gold" id="dlEnterBtn">🔥 용의 둥지 입장 (실내 던전)</button>
      </div>
    `);
    box.querySelector("#dlWarpBtn").addEventListener("click", () => { closeModal(); warpToBromoGate(); });
    box.querySelector("#dlEnterBtn").addEventListener("click", () => { closeModal(); enterLair(); });
  }

  function enterLair() {
    if (!state.player?.created) {
      showBanner("캐릭터를 먼저 생성해 주세요.", 2500);
      return;
    }
    ensureDom();
    mode = "tower_interior";
    document.body.classList.add("tower-interior-mode");
    const stage = document.getElementById("dragonLairStage");
    stage.classList.add("active");
    loadFloor(0);
    if (!rafId) {
      lastTs = performance.now();
      rafId = requestAnimationFrame(loop);
    }
    playTone?.(220, 0.14, "sawtooth", 0.08);
    showBanner("🌋 브로모 화산 [용의 둥지와 불의 무기 제작소] 실내 던전에 입장했습니다!", 2800);
  }

  function exitLair() {
    mode = "overworld";
    closeModal();
    document.body.classList.remove("tower-interior-mode");
    const stage = document.getElementById("dragonLairStage");
    if (stage) stage.classList.remove("active");
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    warpToBromoGate();
    updateHUD?.();
    saveLocal?.();
    syncProfileToSupabase?.();
  }

  // ---------- 4. Floor Loading & Monster Spawning ----------
  function spawnFloorWave(floorNum) {
    if (floorNum <= 0) return;
    const cfg = FLOOR_CONFIGS[floorNum];
    const base = getFieldTierStats(MONSTER_TEMPLATES, cfg.tier);
    monsters = [];
    for (let i = 0; i < cfg.mobCount; i++) {
      const isBoss = Boolean(cfg.isFinalBoss || (cfg.isZoneBoss && i === 0));
      // 필드 몬스터 티어 시스템(T1~T12)의 HP·ATK·DEF 100% 동일 동기화 (보스만 HP 배율)
      const multHp = cfg.isFinalBoss ? 1.8 : isBoss ? 1.4 : 1.0;
      const angle = (Math.PI * 2 * i) / Math.max(1, cfg.mobCount);
      const mx = cfg.isFinalBoss ? ROOM_W / 2 : ROOM_W / 2 + Math.cos(angle) * (170 + (i % 2) * 85);
      const my = cfg.isFinalBoss ? 245 : 275 + Math.sin(angle) * 110;
      monsters.push({
        id: `dl_m_${floorNum}_${Date.now()}_${i}`,
        name: isBoss && !cfg.isFinalBoss ? `[정예] ${cfg.mobName}` : cfg.mobName,
        tier: cfg.tier,
        isBoss,
        isDragon: Boolean(cfg.isDragon),
        x: mx, y: my,
        hp: Math.round(base.hp * multHp),
        maxHp: Math.round(base.hp * multHp),
        atk: Math.round(base.atk),
        def: Math.round(base.def),
        exp: Math.round(base.exp * (isBoss ? 2.0 : 1.0)),
        gold: Math.round(base.gold * (isBoss ? 2.2 : 1.0)),
        eggDrops: cfg.eggDrops,
        spriteUrl: base.sampleSprite,
        atkCd: 0,
        hitFlash: 0,
        freezeUntil: 0,
        dead: false
      });
    }
    renderHud();
  }

  function loadFloor(floorNum) {
    const dl = ensurePlayerLairState();
    if (floorNum > 0 && floorNum > dl.maxUnlockedFloor) {
      showBanner(`${floorNum}층은 아직 봉인되어 있습니다. 이전 층의 방탈출 퍼즐을 먼저 풀어주세요.`, 2600);
      return;
    }
    currentFloor = floorNum;
    playerPos = { x: ROOM_W / 2, y: ROOM_H - 125, tx: null, ty: null, targetMobId: null, facing: 1, anim: "idle", attackUntil: 0, hurtUntil: 0 };
    document.getElementById("dlSidePanel")?.classList.remove("open");
    monsters = [];
    particles = [];
    floatTexts = [];
    fxRings = [];
    cluesCollected = 0;
    puzzleSolved = floorNum === 0 || dl.clearedFloors.includes(floorNum);
    activePuzzleInstance = floorNum > 0 ? generateFloorPuzzleInstance(floorNum, FLOOR_CONFIGS[floorNum].zone) : null;

    if (floorNum > 0) {
      cluesRequired = 1; // 두뇌파는 1마리 처치 후 즉시 하드코어 퍼즐 도전 가능!
      spawnFloorWave(floorNum);
      if (!puzzleSolved && activePuzzleInstance) {
        showBanner(`🎲 ${floorNum}F 랜덤 퍼즐 출제: [${activePuzzleInstance.title}] (시드 #${activePuzzleInstance.seed})`, 3400);
      }
    }
    renderHud();
  }

  // ---------- 5. HUD & Egg Tray Rendering ----------
  function renderHud() {
    const dl = ensurePlayerLairState();
    const codeEl = document.getElementById("dlFloorCode");
    const titleEl = document.getElementById("dlFloorTitle");
    const goalEl = document.getElementById("dlFloorGoal");
    const scaleEl = document.getElementById("dlScaleCnt");
    const stoneEl = document.getElementById("dlStoneCnt");
    const unlockedEl = document.getElementById("dlUnlockedLbl");
    const missionEl = document.getElementById("dlMissionBox");
    const actionBtn = document.getElementById("dlActionBtn");
    const bossBar = document.getElementById("dlBossBar");

    if (!codeEl) return;
    scaleEl.textContent = dl.scales.toLocaleString();
    stoneEl.textContent = Number(state.player?.consumables?.magicStone || 0).toLocaleString();
    unlockedEl.textContent = `${dl.maxUnlockedFloor}/${MAX_LAIR_FLOOR}F`;

    const respawnBtn = document.getElementById("dlRespawnBtn");
    const mobActionBtn = document.getElementById("dlMobActionBtn");
    if (currentFloor === 0) {
      codeEl.textContent = "입구";
      titleEl.textContent = "용의 둥지 · 브로모 화산 입구 (0F)";
      goalEl.textContent = "알 감정사 바르가스 · 무기상인 카인 · 최종 화염 결계";
      missionEl.innerHTML = `<b>🏕️ 베이스캠프</b><br/>좌측 바르가스에게 알을 비늘로 교환하고, 우측 <b>무기상인 카인</b>에게서 장비 구매 후 하단 [화염 결계]를 돌파하세요!`;
      actionBtn.textContent = "🔥 최종 화염 결계 돌파 시도";
      actionBtn.disabled = false;
      if (mobActionBtn) { mobActionBtn.textContent = "🔥 결계 돌파"; mobActionBtn.disabled = false; }
      if (respawnBtn) respawnBtn.style.display = "none";
      bossBar.style.display = "none";
    } else {
      const cfg = FLOOR_CONFIGS[currentFloor];
      const alive = monsters.filter((m) => !m.dead).length;
      const kills = dl.floorKills[currentFloor] || 0;
      const hTier = dl.floorHintTier[currentFloor] || 0;
      const pName = activePuzzleInstance?.title || cfg.puzzleName;
      codeEl.textContent = `${currentFloor}F`;
      titleEl.textContent = `${cfg.title} (T${cfg.tier})`;
      goalEl.textContent = `${cfg.zoneName} · 🎲 ${pName}`;
      missionEl.innerHTML = puzzleSolved
        ? `<b>✅ ${currentFloor}F 봉인 해제 완료!</b><br/>처치 ${kills}마리 · 힌트 ${hTier}/3단계<br/>상단 게이트로 ${currentFloor < MAX_LAIR_FLOOR ? `${currentFloor + 1}층 진입` : "입구 귀환"}!`
        : `<b>🧩 ${pName}</b><br/>남은 몬스터: ${alive} · 누적처치: ${kills}<br/>📜 힌트 문서: <b>${hTier}/3단계</b> (3/7/15킬 해금)`;
      if (puzzleSolved) {
        actionBtn.textContent = currentFloor < MAX_LAIR_FLOOR ? `🚪 ${currentFloor + 1}층으로 이동` : "🌀 입구(0F) 귀환 포탈";
        actionBtn.disabled = false;
        if (mobActionBtn) { mobActionBtn.textContent = currentFloor < MAX_LAIR_FLOOR ? `🚪 ${currentFloor + 1}F 이동` : "🌀 입구 귀환"; mobActionBtn.disabled = false; }
      } else {
        actionBtn.textContent = cluesCollected >= cluesRequired ? `🧩 [${pName}] 도전` : `🔒 몬스터 1마리 처치 후 도전`;
        actionBtn.disabled = cluesCollected < cluesRequired;
        if (mobActionBtn) { mobActionBtn.textContent = cluesCollected >= cluesRequired ? "🧩 퍼즐 도전" : "🔒 1킬 후 도전"; mobActionBtn.disabled = cluesCollected < cluesRequired; }
      }
      if (respawnBtn) respawnBtn.style.display = alive === 0 ? "block" : "none";
      const boss = monsters.find((m) => m.isBoss && !m.dead);
      if (boss) {
        bossBar.style.display = "block";
        document.getElementById("dlBossName").textContent = `🐉 T${boss.tier} ${boss.name}`;
        document.getElementById("dlBossHpTxt").textContent = `${boss.hp.toLocaleString()} / ${boss.maxHp.toLocaleString()}`;
        document.getElementById("dlBossFill").style.width = `${Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100))}%`;
      } else {
        bossBar.style.display = "none";
      }
    }

    // 7-Egg Rainbow Tray
    const tray = document.getElementById("dlEggTray");
    tray.innerHTML = DRAGON_EGGS.map((e) => {
      const cnt = dl.eggs[e.id] || 0;
      return `
        <div class="dl-egg-slot ${cnt > 0 ? "has" : ""}" title="${e.name} (${e.zone} · 비늘 ${e.scales}개)">
          <img src="${e.img}" alt="${e.name}" style="${cnt === 0 ? "opacity:0.35;filter:grayscale(0.7);" : ""}" />
          <span>${cnt}</span>
        </div>
      `;
    }).join("");

    // 1..18F Grid
    const grid = document.getElementById("dlFloorGrid");
    grid.innerHTML = "";
    for (let f = 1; f <= MAX_LAIR_FLOOR; f++) {
      const b = document.createElement("button");
      b.type = "button";
      const unlocked = f <= dl.maxUnlockedFloor;
      const cleared = dl.clearedFloors.includes(f);
      b.className = `dl-fl-btn ${unlocked ? "unlocked" : ""} ${currentFloor === f ? "current" : ""} ${cleared ? "cleared" : ""}`;
      b.textContent = `${f}F`;
      b.disabled = !unlocked;
      b.addEventListener("click", () => loadFloor(f));
      grid.appendChild(b);
    }
  }

  function handleContextualAction() {
    if (currentFloor === 0) {
      openBarrierModal();
      return;
    }
    if (puzzleSolved) {
      if (currentFloor < MAX_LAIR_FLOOR) loadFloor(currentFloor + 1);
      else loadFloor(0);
      return;
    }
    if (cluesCollected < cluesRequired) {
      showBanner(`먼저 몬스터를 처치해 단서를 ${cluesRequired}개 모아주세요!`, 2400);
      return;
    }
    openFloorPuzzle(FLOOR_CONFIGS[currentFloor]);
  }

  // ---------- 6. 6 Types of Escape-Room Puzzles ----------
  function onPuzzleCleared(floor) {
    const dl = ensurePlayerLairState();
    puzzleSolved = true;
    if (!dl.clearedFloors.includes(floor)) dl.clearedFloors.push(floor);
    if (floor < MAX_LAIR_FLOOR && dl.maxUnlockedFloor < floor + 1) dl.maxUnlockedFloor = floor + 1;
    // Bonus egg for solving puzzle
    const cfg = FLOOR_CONFIGS[floor];
    const bonusEggId = cfg.eggDrops[cfg.eggDrops.length - 1];
    dl.eggs[bonusEggId] = (dl.eggs[bonusEggId] || 0) + 1;
    const eggInfo = DRAGON_EGGS.find((e) => e.id === bonusEggId);
    closeModal();
    saveLocal?.();
    syncProfileToSupabase?.();
    renderHud();
    playTone?.(660, 0.16, "triangle", 0.12);
    setTimeout(() => playTone?.(880, 0.22, "triangle", 0.12), 140);
    if (floor === MAX_LAIR_FLOOR) {
      showBanner(`🎉 ${MAX_LAIR_FLOOR}층 최상층 봉인 해제! 보물고 보너스 [${eggInfo?.name}] 획득 & 입구 귀환 포탈 개방!`, 4500);
    } else {
      showBanner(`🔓 ${floor}층 퍼즐 해제! 보너스 [${eggInfo?.name}] 획득 · ${floor + 1}층 개방!`, 3600);
    }
  }

  function openFloorPuzzle(cfg) {
    const dl = ensurePlayerLairState();
    if (!activePuzzleInstance) activePuzzleInstance = generateFloorPuzzleInstance(cfg.floor, cfg.zone);
    const unlockedTier = dl.floorHintTier[cfg.floor] || 0;
    renderHardcorePuzzleModal({
      inst: activePuzzleInstance,
      unlockedTier,
      dlState: dl,
      openModal,
      closeModal,
      showBanner,
      playTone,
      onSolved: (floor, msg) => {
        if (msg) showBanner(`🎉 ${msg}`, 3400);
        onPuzzleCleared(floor);
      },
      onPenaltyHp: (pct, msg) => {
        const st = calcStats ? calcStats() : { maxHp: 1000 };
        const loss = Math.max(10, Math.round((st.maxHp || 1000) * pct));
        state.player.hp = Math.max(1, (state.player.hp || 100) - loss);
        playTone?.(140, 0.18, "sawtooth", 0.11);
        showBanner(msg, 3000);
        updateHUD?.();
      },
      onGreedTrapFail: () => {
        playTone?.(110, 0.35, "sawtooth", 0.14);
        showBanner("💀 함정 발동! 가짜 황금 알에 욕심을 부려 방이 봉쇄되고 1층으로 추락했습니다!", 4500);
        loadFloor(1);
      },
      onSudokuWrongRespawn: () => {
        spawnFloorWave(cfg.floor);
      }
    });
  }

  // ---------- 7. NPC 1: 알 감정사 바르가스 ----------
  function openVargasModal(customQuote = null) {
    const dl = ensurePlayerLairState();
    dl.metVargas = true;
    const canRainbowSet = DRAGON_EGGS.every((e) => (dl.eggs[e.id] || 0) >= 1);
    const totalAllScales = DRAGON_EGGS.reduce((s, e) => s + (dl.eggs[e.id] || 0) * e.scales, 0);
    const quote = customQuote || `"크흠, 또 무모한 모험가가 들어왔군. 이 던전의 불꽃은 일반 무기로는 흠집도 낼 수 없어. 층마다 도사리는 화염 몬스터를 꺾고 용의 알을 가져오게. 온도가 높은 붉은빛 알일수록 내가 귀한 용의 비늘을 두둑이 쳐주지."`;

    const tipsHtml = dl.unlockedHints > 0
      ? `<div class="dl-tip-list"><b>📜 바르가스의 방탈출 히든 팁 (${dl.unlockedHints}/${VARGAS_HINTS.length})</b><br/>${VARGAS_HINTS.slice(0, dl.unlockedHints).join("<br/>")}</div>`
      : `<div class="dl-tip-list">💡 알을 1개 이상 교환할 때마다 바르가스가 다음 구역 퍼즐의 결정적 힌트를 한 줄씩 알려줍니다.</div>`;

    const box = openModal(`
      <div class="dl-modal-head">
        <h3>🧙‍♂️ 입구 NPC · 알 감정사 바르가스</h3>
        <button type="button" class="dl-close-btn" data-dl-close>✕</button>
      </div>
      <div class="dl-npc-hero">
        <img src="${SPRITE_BASE}npc_vargas_shop.png" alt="바르가스" />
        <div>
          <strong style="color:#fde047;">보유 용의 비늘: ${dl.scales.toLocaleString()}개</strong>
          <p class="dl-npc-quote">${quote}</p>
        </div>
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
        <button type="button" class="dl-btn dl-btn-gold" id="dlRainbowBtn" ${canRainbowSet ? "" : "disabled"}>
          🌈 무지개 세트(7종 각 1개) 제출 → 비늘 ${RAINBOW_SET_TOTAL}개! (59 + 보너스 21)
        </button>
        <button type="button" class="dl-btn" id="dlSellAllEggsBtn" ${totalAllScales > 0 ? "" : "disabled"}>
          📦 보유 알 전부 교환 (+${totalAllScales} 비늘)
        </button>
      </div>

      <div class="dl-egg-table">
        ${DRAGON_EGGS.map((e) => {
          const cnt = dl.eggs[e.id] || 0;
          return `
            <div class="dl-egg-card">
              <img src="${e.img}" alt="${e.name}" />
              <div class="dl-egg-card-info">
                <strong style="color:${e.color};">${e.name} (${cnt}개)</strong>
                <small>${e.zone} · ${e.temp} · 개당 비늘 ${e.scales}개</small>
              </div>
              <button type="button" class="dl-btn" data-ex-egg="${e.id}" ${cnt > 0 ? "" : "disabled"} style="padding:5px 9px;">1개 교환</button>
            </div>
          `;
        }).join("")}
      </div>
      ${tipsHtml}
    `);

    const unlockNextHint = () => {
      if (dl.unlockedHints < VARGAS_HINTS.length) dl.unlockedHints++;
    };

    box.querySelector("#dlRainbowBtn")?.addEventListener("click", () => {
      if (!DRAGON_EGGS.every((e) => (dl.eggs[e.id] || 0) >= 1)) return;
      for (const e of DRAGON_EGGS) dl.eggs[e.id] -= 1;
      dl.scales += RAINBOW_SET_TOTAL;
      unlockNextHint();
      saveLocal?.(); syncProfileToSupabase?.(); renderHud();
      playTone?.(780, 0.2, "triangle", 0.12);
      openVargasModal(`"오오! 보라부터 붉은빛까지, 7가지 무지개 알을 모두 모아오다니! 이건 고대 용왕의 축복 그 자체로군. 약속대로 특별 보너스를 더해 용의 비늘 80개를 내어주겠네!"`);
    });

    box.querySelector("#dlSellAllEggsBtn")?.addEventListener("click", () => {
      let gained = 0;
      for (const e of DRAGON_EGGS) {
        const c = dl.eggs[e.id] || 0;
        if (c > 0) { gained += c * e.scales; dl.eggs[e.id] = 0; }
      }
      if (gained <= 0) return;
      dl.scales += gained;
      unlockNextHint();
      saveLocal?.(); syncProfileToSupabase?.(); renderHud();
      playTone?.(620, 0.14, "triangle", 0.1);
      openVargasModal(`"훌륭하군! 가져온 모든 알을 감정해 용의 비늘 ${gained}개를 지급했네. 다음 구역 힌트도 적어두었으니 확인하게."`);
    });

    box.querySelectorAll("[data-ex-egg]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const eid = btn.dataset.exEgg;
        const egg = DRAGON_EGGS.find((e) => e.id === eid);
        if (!egg || (dl.eggs[eid] || 0) < 1) return;
        dl.eggs[eid] -= 1;
        dl.scales += egg.scales;
        unlockNextHint();
        saveLocal?.(); syncProfileToSupabase?.(); renderHud();
        playTone?.(540, 0.1, "triangle", 0.09);
        openVargasModal(`"${egg.name}의 열기가 대단하군! 용의 비늘 ${egg.scales}개를 내어주지."`);
      });
    });
  }

  // ---------- 8. NPC 2: 무기상인 카인 (오른쪽 배치 · 용의 비늘 + 골드 상점) ----------
  const KAIN_SHOP_ITEMS = [
    {
      itemId: "flame_lance",
      name: "화염의 룬랜스",
      slot: "weapon",
      grade: "전설 (무기)",
      isMythic: false,
      scales: 1000,
      gold: 8000000,
      goldLabel: "800만 골드",
      img: `${SPRITE_BASE}flame_rune_lance.png`,
      tags: ["전설 (돌파형)", "방어 관통 50%"],
      desc: "• 찌르기 특화, 방어 관통 50%<br/>• 출구의 <b>'단단한 화염 수정 결계'</b>를 단번에 꿰뚫어 탈출 가능 (A랭크)"
    },
    {
      itemId: "dragon_slayer",
      name: "드래곤 슬레이어",
      slot: "weapon",
      grade: "신화 (무기)",
      isMythic: true,
      scales: 2000,
      gold: 25000000,
      goldLabel: "2,500만 골드",
      img: `${SPRITE_BASE}dragon_slayer.png`,
      tags: ["신화 (섬멸형)", "광역 참격 · 용족 +200%"],
      desc: "• 광역 참격, 용족 추가 피해 200% (×3.0)<br/>• <b>히든 수문장(T12 진정한 화염룡)</b>을 일격 처치하고 <b>진엔딩(S랭크)</b> 달성!"
    },
    {
      itemId: "earth_amulet",
      name: "대지의 부적",
      slot: "necklace",
      grade: "영웅 (목걸이)",
      isMythic: false,
      scales: 1000,
      gold: 6000000,
      goldLabel: "600만 골드",
      emoji: "🧿",
      tags: ["영웅 (목걸이)", "공+60 · 방+30 · HP+380 · MP+200"],
      desc: "• 대지의 기운이 깃든 고대 수호 부적<br/>• 캐릭터 목걸이 슬롯에 장착하여 전투력 대폭 상승"
    },
    {
      itemId: "rune_earring",
      name: "룬마력 귀걸이",
      slot: "earring",
      grade: "희귀 (귀걸이)",
      isMythic: false,
      scales: 500,
      gold: 3000000,
      goldLabel: "300만 골드",
      emoji: "✨",
      tags: ["희귀 (귀걸이)", "공+30 · 방+12 · HP+140 · MP+160"],
      desc: "• 고대 용의 룬 마력이 응축된 귀걸이<br/>• 캐릭터 귀걸이 슬롯(1/2)에 장착 가능"
    }
  ];

  function getEquippedWeaponId() {
    if (typeof getEquippedWeaponMeta === "function") {
      const m = getEquippedWeaponMeta(state.player);
      if (m?.id) return m.id;
    }
    const wVal = state.player?.equipment?.weapon;
    if (!wVal) return "";
    if (typeof wVal === "string") {
      const found = (state.player?.inventory || []).find((it) => it && it.uid === wVal);
      return found?.itemId || found?.id || "";
    }
    return wVal.itemId || wVal.id || "";
  }

  function hasWeapon(itemId) {
    if (!state.player) return false;
    if (getEquippedWeaponId() === itemId) return true;
    return Array.isArray(state.player.inventory) && state.player.inventory.some((it) => it && (it.itemId === itemId || it.id === itemId));
  }

  function isItemEquipped(itemId) {
    if (!state.player?.equipment) return false;
    const inv = state.player.inventory || [];
    for (const uid of Object.values(state.player.equipment)) {
      if (!uid) continue;
      if (typeof uid === "string") {
        const found = inv.find((it) => it && it.uid === uid);
        if (found && (found.itemId === itemId || found.id === itemId)) return true;
      } else if (uid.itemId === itemId || uid.id === itemId) {
        return true;
      }
    }
    return false;
  }

  function equipItemById(itemId, slotHint = "weapon") {
    if (!state.player) return false;
    const inv = state.player.inventory || [];
    const found = inv.find((it) => it && (it.itemId === itemId || it.id === itemId));
    if (!found) return false;
    if (!found.uid) found.uid = `${itemId}_${Date.now()}`;
    if (!state.player.equipment) state.player.equipment = {};
    const slot = ITEM_CATALOG?.[itemId]?.slot || slotHint || "weapon";
    if (slot === "earring") {
      const key = !state.player.equipment.earring1 ? "earring1" : (!state.player.equipment.earring2 ? "earring2" : "earring1");
      state.player.equipment[key] = found.uid;
    } else if (slot === "ring") {
      const key = !state.player.equipment.ring1 ? "ring1" : (!state.player.equipment.ring2 ? "ring2" : "ring1");
      state.player.equipment[key] = found.uid;
    } else {
      state.player.equipment[slot] = found.uid;
    }
    updateHUD?.(); saveLocal?.(); syncProfileToSupabase?.();
    return true;
  }

  function openKainModal() {
    const dl = ensurePlayerLairState();
    const playerGold = Number(state.player?.gold || 0);

    const cardsHtml = KAIN_SHOP_ITEMS.map((item) => {
      const owned = hasWeapon(item.itemId);
      const equipped = isItemEquipped(item.itemId);
      const canBuy = dl.scales >= item.scales && playerGold >= item.gold;
      const thumbHtml = item.img
        ? `<img src="${item.img}" alt="${item.name}" />`
        : `<div style="width:68px;height:68px;border-radius:14px;display:grid;place-items:center;font-size:36px;background:rgba(251,146,60,0.14);border:1px solid rgba(251,146,60,0.45);flex-shrink:0;">${item.emoji || "✨"}</div>`;
      return `
        <div class="dl-weapon-card ${item.isMythic ? "mythic" : ""}">
          <div class="dl-weapon-top">
            ${thumbHtml}
            <div>
              <strong style="font-size:15px;color:${item.isMythic ? "#fde047" : "#fdba74"};">${item.name}</strong>
              <div class="dl-weapon-tags" style="margin-top:4px;">
                ${item.tags.map((t) => `<span class="dl-tag ${item.isMythic ? "gold" : ""}">${t}</span>`).join("")}
              </div>
            </div>
          </div>
          <div style="font-size:12px;line-height:1.5;color:${item.isMythic ? "#fef08a" : "#fed7aa"};">
            ${item.desc}<br/>
            • 구매 비용: <b>용의 비늘 ${item.scales.toLocaleString()}개 + ${item.goldLabel}</b>
          </div>
          <div style="display:flex;gap:6px;margin-top:auto;">
            ${owned && !equipped ? `<button type="button" class="dl-btn dl-btn-cyan" data-kain-equip="${item.itemId}" style="flex:1;">⚔️ 즉시 장착</button>` : ""}
            <button type="button" class="dl-btn dl-btn-gold" data-kain-buy="${item.itemId}" style="flex:1;" ${!canBuy ? "disabled" : ""}>
              ${equipped ? `✅ 장착 중 (추가 구매)` : `🛒 구매 (비늘 ${item.scales.toLocaleString()} + ${item.goldLabel})`}
            </button>
          </div>
        </div>
      `;
    }).join("");

    const box = openModal(`
      <div class="dl-modal-head">
        <h3>⚔️ 무기상인 카인</h3>
        <button type="button" class="dl-close-btn" data-dl-close>✕</button>
      </div>
      <div class="dl-npc-hero">
        <img src="${SPRITE_BASE}npc_kain_shop.png" alt="무기상인 카인" />
        <div>
          <strong style="color:#fde047;">보유 재화: 🐉 용의 비늘 ${dl.scales.toLocaleString()}개 · 💰 ${playerGold.toLocaleString()} 골드</strong>
          <p class="dl-npc-quote">"바르가스 영감에게 용의 비늘은 두둑이 챙겼나? 비늘과 골드를 내게 가져오면, 화염 결계를 가를 전설의 무기와 고대 장신구를 내어주지. 자, 무엇이 필요한가?"</p>
        </div>
      </div>
      <div class="dl-weapon-grid">${cardsHtml}</div>
    `);

    box.querySelectorAll("[data-kain-equip]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = KAIN_SHOP_ITEMS.find((x) => x.itemId === btn.dataset.kainEquip);
        if (!item) return;
        equipItemById(item.itemId, item.slot);
        showBanner(`⚔️ [${item.name}]을(를) 장착했습니다!`, 2800);
        openKainModal();
      });
    });

    box.querySelectorAll("[data-kain-buy]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = KAIN_SHOP_ITEMS.find((x) => x.itemId === btn.dataset.kainBuy);
        if (!item) return;
        if (dl.scales < item.scales) {
          showBanner(`용의 비늘이 부족합니다. (필요: ${item.scales.toLocaleString()}개 / 보유: ${dl.scales.toLocaleString()}개)`, 2600);
          return;
        }
        const curGold = Number(state.player?.gold || 0);
        if (curGold < item.gold) {
          showBanner(`골드가 부족합니다. (필요: ${item.gold.toLocaleString()}G / 보유: ${curGold.toLocaleString()}G)`, 2600);
          return;
        }
        dl.scales -= item.scales;
        state.player.gold = curGold - item.gold;
        if (!Array.isArray(state.player.inventory)) state.player.inventory = [];
        const uid = `${item.itemId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        state.player.inventory.push({ uid, itemId: item.itemId, enchant: 0 });
        if (!isItemEquipped(item.itemId)) equipItemById(item.itemId, item.slot);
        updateHUD?.(); saveLocal?.(); syncProfileToSupabase?.(); renderHud();
        playTone?.(720, 0.22, "triangle", 0.13);
        showBanner(`🔥 [${item.name}] 구매 완료! (비늘 -${item.scales.toLocaleString()}, -${item.goldLabel})`, 3600);
        openKainModal();
      });
    });
  }

  // ---------- 9. Final Exit Barrier & A/S-Rank Endings ----------
  function openBarrierModal() {
    const dl = ensurePlayerLairState();
    const eqId = getEquippedWeaponId();
    const isSlayer = eqId === "dragon_slayer";
    const isLance = eqId === "flame_lance";

    if (!isLance && !isSlayer) {
      const box = openModal(`
        <div class="dl-modal-head">
          <h3>🔥 최종 출구 · 단단한 화염 수정 결계</h3>
          <button type="button" class="dl-close-btn" data-dl-close>✕</button>
        </div>
        <div class="dl-npc-hero">
          <img src="${SPRITE_BASE}gate_zone3.png" alt="화염 결계" />
          <div>
            <strong style="color:#fca5a5;">일반 무기로는 화염 결계에 흠집조차 낼 수 없습니다!</strong>
            <p class="dl-npc-quote">
              던전에서 용의 알을 모아 <b>바르가스</b>에게 [용의 비늘]로 교환한 뒤,<br/>
              우측의 <b>무기상인 카인</b>에게서 <b>화염의 룬랜스</b> 또는 <b>드래곤 슬레이어</b>를 구매해 장착하세요.
            </p>
          </div>
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end;">
          <button type="button" class="dl-btn dl-btn-gold" id="dlGoKainFromBarrier">⚔️ 무기상인 카인 열기</button>
          <button type="button" class="dl-btn" data-dl-close>닫기</button>
        </div>
      `);
      box.querySelector("#dlGoKainFromBarrier").addEventListener("click", () => openKainModal());
      return;
    }

    const goldReward = isSlayer ? 120000 : 45000;
    const expReward = isSlayer ? 85000 : 32000;
    const box = openModal(`
      <div class="dl-modal-head">
        <h3>${isSlayer ? "👑 진엔딩 (S랭크) · 진정한 화염룡 섬멸!" : "⚔️ 던전 클리어 (A랭크) · 화염 결계 돌파!"}</h3>
        <button type="button" class="dl-close-btn" data-dl-close>✕</button>
      </div>
      <div class="dl-npc-hero">
        <img src="${isSlayer ? `${SPRITE_BASE}dragon_slayer.png` : `${SPRITE_BASE}flame_rune_lance.png`}" alt="무기" />
        <div>
          <strong style="color:#fde047;font-size:15px;">
            ${isSlayer
              ? "드래곤 슬레이어의 신화적 참격이 히든 수문장 [T12 진정한 화염룡]을 일격에 양단했습니다!"
              : "화염의 룬랜스가 방어 관통 50%의 일격으로 [단단한 화염 수정 결계]를 단번에 꿰뚫었습니다!"}
          </strong>
          <p class="dl-npc-quote">
            ${isSlayer
              ? "브로모 화산의 심연이 잠잠해지고, 고대 용왕의 축복과 함께 전설적인 S랭크 진엔딩을 달성했습니다!"
              : "뜨거운 용암 장벽이 산산조각 나며 브로모 화산 바깥으로 향하는 탈출구가 열렸습니다!"}
          </p>
        </div>
      </div>
      <div class="dl-mission-box" style="margin-bottom:14px;">
        <b>🏆 클리어 보상</b><br/>
        • 골드: <b>+${goldReward.toLocaleString()} G</b><br/>
        • 경험치: <b>+${expReward.toLocaleString()} EXP</b><br/>
        • 등급 기록: <b>${isSlayer ? "S랭크 (진엔딩)" : "A랭크 (돌파 엔딩)"}</b>
      </div>
      <div style="display:flex;gap:10px;justify-content:flex-end;">
        <button type="button" class="dl-btn dl-btn-gold" id="dlClaimEndingBtn">🎉 보상 수령 & 브로모 화산 탈출!</button>
      </div>
    `);
    box.querySelector("#dlClaimEndingBtn").addEventListener("click", () => {
      dl.clearCount = (dl.clearCount || 0) + 1;
      if (isSlayer || !dl.bestRank) dl.bestRank = isSlayer ? "S랭크" : "A랭크";
      creditGp?.(goldReward, "dragon_lair_clear", `용의 둥지 ${isSlayer ? "S" : "A"}랭크 클리어`);
      gainExp?.(expReward);
      trackMissionProgress?.("dungeon_clear", 1);
      addCombatLog?.({ text: `🌋 용의 둥지 ${isSlayer ? "진엔딩(S랭크)" : "클리어(A랭크)"} 달성! +${goldReward.toLocaleString()}G`, kind: "loot" });
      playTone?.(880, 0.28, "triangle", 0.14);
      closeModal();
      exitLair();
    });
  }

  // ---------- 10. Combat & Skills (Synced with Field Skills 1~5) ----------
  function addFloat(x, y, text, color = "#fde047") {
    floatTexts.push({ x, y, text, color, life: 1.0 });
  }

  function dealDamageToMonster(m, rawDmg, isSkill = false, color = "#fb923c") {
    if (!m || m.dead) return;
    const eqId = getEquippedWeaponId();
    const armorPen = eqId === "flame_lance" ? 0.5 : 0;
    const dragonMult = (eqId === "dragon_slayer" && m.isDragon) ? 3.0 : 1.0;
    const effDef = Math.round((m.def || 0) * (1 - armorPen));
    const dmg = Math.max(10, Math.round((rawDmg - effDef * 0.45) * dragonMult));
    m.hp = Math.max(0, m.hp - dmg);
    m.hitFlash = 0.22;
    addFloat(m.x, m.y - 34, `${isSkill ? "💥" : ""}-${dmg.toLocaleString()}${dragonMult > 1 ? " (용족×3!)" : ""}`, color);
    fxRings.push({ x: m.x, y: m.y, r: 12, maxR: isSkill ? 64 : 36, color, life: 0.32 });

    if (m.hp <= 0) {
      m.dead = true;
      cluesCollected = Math.min(cluesRequired, cluesCollected + 1);
      const dl = ensurePlayerLairState();
      const eggId = m.eggDrops[Math.floor(Math.random() * m.eggDrops.length)];
      const dropQty = m.isBoss ? 2 : 1;
      dl.eggs[eggId] = (dl.eggs[eggId] || 0) + dropQty;
      const eggInfo = DRAGON_EGGS.find((e) => e.id === eggId);

      // 몬스터 사냥 연계: [고대 힌트 문서] 3티어 드롭 (2~3킬 룬 쪽지 / 7킬 정찰 일지 / 15킬·보스 해독 석판)
      const fk = (dl.floorKills[currentFloor] || 0) + 1;
      dl.floorKills[currentFloor] = fk;
      const prevTier = dl.floorHintTier[currentFloor] || 0;
      let nextTier = prevTier;
      if (prevTier < 3 && (m.isBoss || fk >= 15)) nextTier = 3;
      else if (prevTier < 2 && fk >= 7) nextTier = 2;
      else if (prevTier < 1 && (fk >= 3 || (fk >= 2 && Math.random() < 0.6))) nextTier = 1;
      if (nextTier > prevTier) {
        dl.floorHintTier[currentFloor] = nextTier;
        const docName = nextTier === 3 ? "📕 [용언 해독 석판]" : nextTier === 2 ? "📘 [불탄 정찰 일지]" : "📄 [찢어진 룬 쪽지]";
        addFloat(m.x, m.y - 74, `📜 ${docName} 획득!`, "#38bdf8");
        showBanner(`📜 ${currentFloor}F 힌트 문서 ${docName} 획득! 퍼즐 보드에 정답 단서가 자동 해독됩니다!`, 3600);
      }

      creditGp?.(m.gold, "dragon_lair_kill", `용의 둥지 ${m.name} 처치`);
      gainExp?.(m.exp);
      trackMissionProgress?.("kill", 1);
      addFloat(m.x, m.y - 54, `🥚 ${eggInfo?.name || "용의 알"} ×${dropQty}`, eggInfo?.color || "#fde047");
      addCombatLog?.({ text: `🐉 ${m.name} 처치! ${eggInfo?.name} ×${dropQty}, +${m.gold}G`, kind: "loot" });
      playTone?.(520, 0.12, "triangle", 0.1);
      saveLocal?.();
      renderHud();
    } else if (m.isBoss) {
      renderHud();
    }
  }

  function castSkill(skillId) {
    if (mode !== "tower_interior") return false;
    const now = performance.now();
    const sk = SKILLS?.[skillId];
    const st = calcStats ? calcStats() : { atk: 120, maxMp: 200, maxHp: 1000 };
    const cd = sk?.cd || 700;
    if (skillCooldowns[skillId] && now < skillCooldowns[skillId]) return true;
    const mpCost = sk && typeof skillMpCost === "function" ? skillMpCost(sk, st.maxMp || 200) : 0;
    if (mpCost > 0 && (state.player.mp || 0) < mpCost) {
      showBanner("MP가 부족합니다.", 1600);
      return true;
    }
    if (mpCost > 0) state.player.mp = Math.max(0, (state.player.mp || 0) - mpCost);
    skillCooldowns[skillId] = now + cd;
    playerPos.anim = "attack";
    playerPos.attackUntil = now + 380;

    if (sk?.kind === "heal") {
      const heal = Math.round((st.maxHp || 1000) * (sk.healPct || 0.3));
      state.player.hp = Math.min(st.maxHp || 1000, (state.player.hp || 0) + heal);
      addFloat(playerPos.x, playerPos.y - 40, `+${heal.toLocaleString()} HP`, "#4ade80");
      updateHUD?.();
      return true;
    }

    const eqId = getEquippedWeaponId();
    const mult = sk?.mult || 1.0;
    const rangePx = eqId === "dragon_slayer" ? 240 : Math.max(130, (sk?.radiusM || 25) * 6);
    const alive = monsters.filter((m) => !m.dead);
    if (!alive.length) return true;
    fxRings.push({ x: playerPos.x, y: playerPos.y, r: 20, maxR: rangePx * 0.72, color: sk?.color || "#f97316", life: 0.35 });
    playTone?.(300, 0.08, "sawtooth", 0.08);

    const targets = alive.filter((m) => Math.hypot(m.x - playerPos.x, m.y - playerPos.y) <= rangePx);
    const hitList = targets.length ? targets : [alive.sort((a, b) => Math.hypot(a.x - playerPos.x, a.y - playerPos.y) - Math.hypot(b.x - playerPos.x, b.y - playerPos.y))[0]];
    const isAoe = eqId === "dragon_slayer" || (sk?.radiusM || 0) >= 30;
    (isAoe ? hitList : [hitList[0]]).forEach((m) => {
      if (sk?.freezeMs) m.freezeUntil = now + sk.freezeMs;
      dealDamageToMonster(m, (st.atk || 100) * mult, mult > 1.2, sk?.color || "#fb923c");
    });
    updateHUD?.();
    return true;
  }

  // ---------- 11. Canvas Input & Render Loop (모바일·PC 균일 비율 뷰포트) ----------
  function getViewportTransform(canvas) {
    const w = canvas.width || window.innerWidth;
    const h = canvas.height || window.innerHeight;
    const isMobile = w <= 820;
    const padTop = isMobile ? 128 : 66;
    const padBottom = isMobile ? 168 : 138;
    const padX = isMobile ? 6 : 16;
    const availW = Math.max(200, w - padX * 2);
    const availH = Math.max(180, h - padTop - padBottom);
    const scale = Math.min(availW / ROOM_W, availH / ROOM_H);
    const offsetX = (w - ROOM_W * scale) * 0.5;
    const offsetY = padTop + (availH - ROOM_H * scale) * 0.5;
    return { scale, offsetX, offsetY, isMobile };
  }

  function bindCanvasEvents(canvas) {
    canvas.addEventListener("pointerdown", (e) => {
      if (mode !== "tower_interior") return;
      document.getElementById("dlSidePanel")?.classList.remove("open");
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
      const py = ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;
      const vp = getViewportTransform(canvas);
      const sx = (px - vp.offsetX) / vp.scale;
      const sy = (py - vp.offsetY) / vp.scale;
      const hitPad = vp.isMobile ? 22 : 0;

      // Basecamp NPC / Gate click checks
      if (currentFloor === 0) {
        if (Math.hypot(sx - 235, sy - 335) < 96 + hitPad) { openVargasModal(); return; }
        if (Math.hypot(sx - 865, sy - 335) < 96 + hitPad) { openKainModal(); return; }
        if (Math.hypot(sx - ROOM_W / 2, sy - 150) < 92 + hitPad) {
          const dl = ensurePlayerLairState();
          loadFloor(Math.min(MAX_LAIR_FLOOR, dl.maxUnlockedFloor));
          return;
        }
        if (Math.hypot(sx - ROOM_W / 2, sy - (ROOM_H - 72)) < 90 + hitPad) { openBarrierModal(); return; }
      } else {
        // Click monster -> attack or auto-approach & attack
        const clickedMob = monsters.find((m) => !m.dead && Math.hypot(m.x - sx, m.y - sy) < (m.isBoss ? 74 : 54) + hitPad);
        if (clickedMob) {
          if (Math.hypot(clickedMob.x - playerPos.x, clickedMob.y - playerPos.y) <= 195) {
            playerPos.targetMobId = null;
            const clsSkills = CLASS_SKILLS?.[state.player?.charClass] || [];
            castSkill(clsSkills[0] || "vk_slash");
            return;
          }
          playerPos.targetMobId = clickedMob.id;
          playerPos.tx = clickedMob.x;
          playerPos.ty = clickedMob.y;
          return;
        }
        // Click center puzzle device
        if (!puzzleSolved && Math.hypot(sx - ROOM_W / 2, sy - 360) < 78 + hitPad) {
          handleContextualAction();
          return;
        }
        // Click top exit gate
        if (puzzleSolved && Math.hypot(sx - ROOM_W / 2, sy - 115) < 86 + hitPad) {
          handleContextualAction();
          return;
        }
      }
      playerPos.targetMobId = null;
      playerPos.tx = Math.max(70, Math.min(ROOM_W - 70, sx));
      playerPos.ty = Math.max(95, Math.min(ROOM_H - 70, sy));
    });

    window.addEventListener("keydown", (e) => {
      if (mode !== "tower_interior") return;
      keysDown[e.key.toLowerCase()] = true;
    });
    window.addEventListener("keyup", (e) => {
      keysDown[e.key.toLowerCase()] = false;
    });
  }

  function resolvePillarCollision(pos) {
    if (currentFloor === 0) return;
    for (const p of ROOM_PILLARS) {
      const dx = pos.x - p.x;
      const dy = pos.y - p.y;
      const dist = Math.hypot(dx, dy);
      const minD = p.r + 18;
      if (dist > 0 && dist < minD) {
        pos.x = p.x + (dx / dist) * minD;
        pos.y = p.y + (dy / dist) * minD;
      }
    }
  }

  function update(dt, now) {
    tickCount++;
    const speed = 260;
    let dx = 0, dy = 0;
    if (keysDown["w"] || keysDown["arrowup"]) dy -= 1;
    if (keysDown["s"] || keysDown["arrowdown"]) dy += 1;
    if (keysDown["a"] || keysDown["arrowleft"]) dx -= 1;
    if (keysDown["d"] || keysDown["arrowright"]) dx += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      playerPos.x = Math.max(70, Math.min(ROOM_W - 70, playerPos.x + (dx / len) * speed * dt));
      playerPos.y = Math.max(95, Math.min(ROOM_H - 70, playerPos.y + (dy / len) * speed * dt));
      playerPos.tx = null; playerPos.ty = null; playerPos.targetMobId = null;
      if (dx !== 0) playerPos.facing = dx > 0 ? 1 : -1;
      if (now > playerPos.attackUntil) playerPos.anim = "run";
    } else if (playerPos.targetMobId) {
      const tm = monsters.find((m) => m.id === playerPos.targetMobId && !m.dead);
      if (!tm) {
        playerPos.targetMobId = null;
      } else {
        const mx = tm.x - playerPos.x;
        const my = tm.y - playerPos.y;
        const dist = Math.hypot(mx, my);
        if (dist <= 165) {
          playerPos.targetMobId = null;
          playerPos.tx = null; playerPos.ty = null;
          const clsSkills = CLASS_SKILLS?.[state.player?.charClass] || [];
          castSkill(clsSkills[0] || "vk_slash");
        } else {
          playerPos.x += (mx / dist) * speed * dt;
          playerPos.y += (my / dist) * speed * dt;
          if (Math.abs(mx) > 2) playerPos.facing = mx > 0 ? 1 : -1;
          if (now > playerPos.attackUntil) playerPos.anim = "run";
        }
      }
    } else if (playerPos.tx !== null && playerPos.ty !== null) {
      const mx = playerPos.tx - playerPos.x;
      const my = playerPos.ty - playerPos.y;
      const dist = Math.hypot(mx, my);
      if (dist < 8) {
        playerPos.tx = null; playerPos.ty = null;
        if (now > playerPos.attackUntil) playerPos.anim = "idle";
      } else {
        playerPos.x += (mx / dist) * speed * dt;
        playerPos.y += (my / dist) * speed * dt;
        if (Math.abs(mx) > 2) playerPos.facing = mx > 0 ? 1 : -1;
        if (now > playerPos.attackUntil) playerPos.anim = "run";
      }
    } else if (now > playerPos.attackUntil) {
      playerPos.anim = "idle";
    }
    resolvePillarCollision(playerPos);

    // Monster AI
    const st = calcStats ? calcStats() : { def: 50, maxHp: 1000 };
    for (const m of monsters) {
      if (m.dead) continue;
      if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - dt);
      if (now < m.freezeUntil) continue;
      const d = Math.hypot(playerPos.x - m.x, playerPos.y - m.y);
      if (d > 72 && d < 460) {
        const ms = m.isBoss ? 68 : 88;
        m.x += ((playerPos.x - m.x) / d) * ms * dt;
        m.y += ((playerPos.y - m.y) / d) * ms * dt;
      } else if (d <= 78 && now >= m.atkCd) {
        m.atkCd = now + (m.isBoss ? 1500 : 1800);
        const dmg = Math.max(5, Math.round(m.atk - (st.def || 0) * 0.4));
        state.player.hp = Math.max(1, (state.player.hp || 100) - dmg);
        playerPos.hurtUntil = now + 260;
        addFloat(playerPos.x, playerPos.y - 36, `-${dmg}`, "#f87171");
        if (state.player.hp <= 1) {
          state.player.hp = Math.round((st.maxHp || 1000) * 0.6);
          showBanner("⚠️ 치명상을 입어 입구 베이스캠프로 긴급 후퇴했습니다! (보유 알·비늘은 보존됩니다)", 3200);
          loadFloor(0);
          break;
        }
        updateHUD?.();
      }
    }

    // Ambient embers
    if (particles.length < 36) {
      particles.push({
        x: Math.random() * ROOM_W,
        y: ROOM_H + 10,
        vx: (Math.random() - 0.5) * 28,
        vy: -(35 + Math.random() * 65),
        sz: 2 + Math.random() * 3,
        life: 1
      });
    }
    particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * 0.28; });
    particles = particles.filter((p) => p.life > 0 && p.y > -20);

    floatTexts.forEach((ft) => { ft.y -= 36 * dt; ft.life -= dt * 0.9; });
    floatTexts = floatTexts.filter((ft) => ft.life > 0);

    fxRings.forEach((rg) => { rg.r += (rg.maxR - rg.r) * Math.min(1, dt * 10); rg.life -= dt; });
    fxRings = fxRings.filter((rg) => rg.life > 0);
  }

  function draw(now) {
    const canvas = document.getElementById("dragonLairCanvas");
    if (!canvas) return;
    if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    const g = canvas.getContext("2d");
    g.clearRect(0, 0, canvas.width, canvas.height);
    const vp = getViewportTransform(canvas);
    g.save();
    g.translate(vp.offsetX, vp.offsetY);
    g.scale(vp.scale, vp.scale);

    // Background volcanic chamber
    const cfg = currentFloor > 0 ? FLOOR_CONFIGS[currentFloor] : null;
    const bgGrad = g.createRadialGradient(ROOM_W / 2, ROOM_H / 2, 60, ROOM_W / 2, ROOM_H / 2, 680);
    bgGrad.addColorStop(0, cfg ? cfg.bg[1] : "#2c140e");
    bgGrad.addColorStop(1, cfg ? cfg.bg[0] : "#110605");
    g.fillStyle = bgGrad;
    g.fillRect(0, 0, ROOM_W, ROOM_H);

    // Stone floor tiles + lava cracks border
    g.strokeStyle = "rgba(249, 115, 22, 0.14)";
    g.lineWidth = 1.5;
    for (let x = 60; x <= ROOM_W - 60; x += 80) { g.beginPath(); g.moveTo(x, 70); g.lineTo(x, ROOM_H - 55); g.stroke(); }
    for (let y = 70; y <= ROOM_H - 55; y += 80) { g.beginPath(); g.moveTo(60, y); g.lineTo(ROOM_W - 60, y); g.stroke(); }

    g.strokeStyle = cfg ? cfg.accent : "#f97316";
    g.lineWidth = 4;
    g.strokeRect(56, 68, ROOM_W - 112, ROOM_H - 124);

    if (currentFloor === 0) {
      // Basecamp objects: Entrance Gate (top), Vargas (left), Kain (right), Flame Barrier (bottom)
      if (spriteImgs.gateEntrance?.complete) g.drawImage(spriteImgs.gateEntrance, ROOM_W / 2 - 90, 68, 180, 140);
      drawLabel(g, ROOM_W / 2, 220, "🔥 던전 진입 게이트 (클릭)", "#fde047");

      if (spriteImgs.vargas?.complete) g.drawImage(spriteImgs.vargas, 150, 248, 170, 168);
      drawLabel(g, 235, 430, "🧙‍♂️ 알 감정사 바르가스", "#fed7aa");

      if (spriteImgs.kain?.complete) g.drawImage(spriteImgs.kain, 780, 250, 170, 165);
      drawLabel(g, 865, 430, "⚔️ 무기상인 카인", "#7dd3fc");

      if (spriteImgs.gate3?.complete) g.drawImage(spriteImgs.gate3, ROOM_W / 2 - 78, ROOM_H - 150, 156, 118);
      drawLabel(g, ROOM_W / 2, ROOM_H - 22, "🔥 최종 출구 [화염 결계]", "#fca5a5");
    } else {
      // 화산암·용암 기둥 (충돌 장애물)
      for (const p of ROOM_PILLARS) {
        g.save();
        const pg = g.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.r + 6);
        pg.addColorStop(0, cfg.accent);
        pg.addColorStop(0.55, "#44403c");
        pg.addColorStop(1, "#1c1917");
        g.fillStyle = pg;
        g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
        g.strokeStyle = cfg.accent; g.lineWidth = 2; g.stroke();
        g.restore();
      }

      // Top Gate (locked until puzzleSolved)
      const gImg = cfg.zone === 1 ? spriteImgs.gate1 : cfg.zone === 2 ? spriteImgs.gate2 : spriteImgs.gate3;
      g.save();
      if (!puzzleSolved) g.filter = "grayscale(0.75) brightness(0.65)";
      if (gImg?.complete) g.drawImage(gImg, ROOM_W / 2 - 74, 46, 148, 118);
      g.restore();
      drawLabel(g, ROOM_W / 2, 174, puzzleSolved ? `🚪 ${currentFloor < MAX_LAIR_FLOOR ? `${currentFloor + 1}F 개방됨` : "입구 귀환 포탈"}` : "🔒 봉인된 출구", puzzleSolved ? "#86efac" : "#fca5a5");

      // Center Puzzle Device
      const devImg = cfg.puzzle === "brazier" ? spriteImgs.brazier
        : cfg.puzzle === "steam" ? spriteImgs.lever
        : cfg.puzzle === "lava" ? spriteImgs.stepping
        : spriteImgs.altar;
      if (devImg?.complete) g.drawImage(devImg, ROOM_W / 2 - 58, 312, 116, 94);
      drawLabel(g, ROOM_W / 2, 418, puzzleSolved ? "✅ 퍼즐 해제됨" : `🧩 ${activePuzzleInstance?.title || cfg.puzzleName}`, puzzleSolved ? "#86efac" : "#fde047");
    }

    // Monsters
    const frameIdx = Math.floor(now / 150) % 6;
    for (const m of monsters) {
      if (m.dead) continue;
      g.save();
      const sz = m.isBoss ? 112 : 76;
      if (m.isDragon) {
        const fr = (now < m.atkCd - 900 ? dragonAtkFrames : dragonFlyFrames)[frameIdx] || dragonIdleFrames[0];
        if (fr?.complete) g.drawImage(fr, m.x - sz / 2, m.y - sz / 2, sz, sz);
      } else {
        const sp = m.spriteUrl ? loadImg(m.spriteUrl) : null;
        g.filter = m.hitFlash > 0
          ? "brightness(2.2) saturate(2)"
          : "hue-rotate(-25deg) saturate(1.85) drop-shadow(0 0 10px #f97316)";
        if (sp?.complete && sp.naturalWidth > 0) {
          g.drawImage(sp, m.x - sz / 2, m.y - sz / 2, sz, sz);
        } else {
          g.fillStyle = "#ef4444";
          g.beginPath(); g.arc(m.x, m.y, sz * 0.34, 0, Math.PI * 2); g.fill();
        }
      }
      g.restore();

      // HP bar + name
      const bw = m.isBoss ? 96 : 64;
      g.fillStyle = "rgba(0,0,0,0.7)";
      g.fillRect(m.x - bw / 2, m.y - sz / 2 - 14, bw, 7);
      g.fillStyle = m.isBoss ? "#ef4444" : "#f97316";
      g.fillRect(m.x - bw / 2, m.y - sz / 2 - 14, bw * Math.max(0, m.hp / m.maxHp), 7);
      drawLabel(g, m.x, m.y + sz / 2 + 13, `T${m.tier} ${m.name}`, m.isBoss ? "#fde047" : "#fed7aa");
    }

    // Player character
    g.save();
    const pUrl = (typeof getPlayerAnimUrl === "function" ? getPlayerAnimUrl(playerPos.anim, Math.floor(tickCount / 6)) : null)
      || (typeof getPlayerSpriteUrl === "function" ? getPlayerSpriteUrl() : null);
    const pImg = pUrl ? loadImg(pUrl) : null;
    if (now < playerPos.hurtUntil) g.filter = "brightness(1.8) sepia(1) hue-rotate(-50deg)";
    g.translate(playerPos.x, playerPos.y);
    g.scale(playerPos.facing, 1);
    if (pImg?.complete && pImg.naturalWidth > 0) {
      g.drawImage(pImg, -36, -42, 72, 72);
    } else {
      g.fillStyle = "#fde047";
      g.beginPath(); g.arc(0, 0, 18, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    drawLabel(g, playerPos.x, playerPos.y - 46, `${state.player?.charName || "영주"} · LV.${state.player?.level || 1}`, "#fef08a");

    // FX rings & embers & floating damage/loot text
    for (const rg of fxRings) {
      g.strokeStyle = rg.color;
      g.globalAlpha = Math.max(0, rg.life * 2.5);
      g.lineWidth = 3;
      g.beginPath(); g.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2); g.stroke();
    }
    g.globalAlpha = 1;
    for (const p of particles) {
      g.fillStyle = `rgba(253, 186, 116, ${Math.max(0, p.life)})`;
      g.beginPath(); g.arc(p.x, p.y, p.sz, 0, Math.PI * 2); g.fill();
    }
    for (const ft of floatTexts) {
      g.globalAlpha = Math.max(0, ft.life);
      drawLabel(g, ft.x, ft.y, ft.text, ft.color);
    }
    g.globalAlpha = 1;
    g.restore();
  }

  function drawLabel(g, x, y, text, color) {
    g.font = "900 12px 'Noto Sans KR', sans-serif";
    g.textAlign = "center";
    g.lineWidth = 3.5;
    g.strokeStyle = "rgba(0,0,0,0.85)";
    g.strokeText(text, x, y);
    g.fillStyle = color;
    g.fillText(text, x, y);
  }

  function loop(ts) {
    if (mode !== "tower_interior") { rafId = 0; return; }
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    update(dt, ts);
    draw(ts);
    rafId = requestAnimationFrame(loop);
  }

  ensureDom();
  mountWorldLandmark();

  return {
    isActive: () => mode === "tower_interior",
    getMode: () => mode,
    getTowerPos: () => ({ x: playerPos.x, y: playerPos.y, floor: currentFloor }),
    isGateLeashActive: () => gateLeashActive,
    clearGateLeash: () => setGateLeash(false),
    checkOutdoorMoveAllowed,
    openEntryModal,
    warpToBromoGate,
    enterLair,
    exitLair,
    castSkill
  };
}
