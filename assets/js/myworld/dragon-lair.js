// ============================================================================
// ONETORIA MyWorld — [방탈출형 12층 화염 던전] 용의 둥지와 불의 무기 제작소
// 위치: 인도네시아 브로모 화산 (Mount Bromo, East Java · -7.9425, 112.9530)
// 독립 실내 던전 모드 (mode: "tower_interior") · 필드 스탯/스킬/장비 완전 동기화
// + 11종 절차적 하드코어 방탈출 퍼즐 & 3티어 고대 힌트 문서 드롭 시스템
// ============================================================================

import { generateFloorPuzzleInstance, renderHardcorePuzzleModal } from "./dragon-puzzles.js?v=0.398";
import { createDungeon3dSprites, getDungeon3dKind, SPRITE_FOOT_FRAC, SPRITE_HEIGHT_FRAC } from "./dungeon-3d-sprites.js?v=0.557";

// 📏 v0.542 몬스터 크기 정규화 (유저 캐릭터 = 1.0)
const DL_PLAYER_VIS_H = 52;                                  // 유저 캐릭터 실제 키 (76px 이미지 × 캐릭터 비율 0.68)
const DL_MON_REL = { magma_slime: 0.75, lava_golem: 1.5 };   // 소형 0.6~0.8 · 대형 1.4~1.8

const SPRITE_BASE = "../assets/images/monsters/dragon/sprites/";
const DRAGON_ANIM_BASE = "../assets/images/monsters/dragon/";
const ROOM_BG_BASE = "../assets/images/monsters/dragon/rooms/";
const Q3D_MONSTER_BASE = "../assets/images/worldmap/monsters/q3d/";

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

// 18층 설계 데이터 (3개 구역 × 6층 · 20종 랜덤 방탈출 퍼즐 · T1~T12 불속성 몬스터 · 게임 폴더 q3d 실사 애니메이션)
const MAX_LAIR_FLOOR = 18;
const FLOOR_CONFIGS = [
  null, // 0F = 베이스캠프
  { floor: 1,  zone: 1, roomKey: "z1_hall",     q3dKey: "magma_slime",      zoneName: "제1구역: 식어버린 재의 회랑", title: "1F · 재의 입구 회랑",       tier: 1,  mobName: "불씨 슬라임",       mobCount: 4, eggDrops: ["purple"],          puzzle: "brazier",   puzzleName: "방탈출 퍼즐", bg: ["#1c1917", "#292524"], accent: "#a855f7", gateImg: "gate_zone1.png", isDragon: false },
  { floor: 2,  zone: 1, roomKey: "z1_hall",     q3dKey: "goblin",           zoneName: "제1구역: 식어버린 재의 회랑", title: "2F · 잠든 화로의 방",       tier: 2,  mobName: "화염 고블린",       mobCount: 4, eggDrops: ["purple","indigo"], puzzle: "brazier",   puzzleName: "방탈출 퍼즐", bg: ["#1e1b2e", "#2b1d2e"], accent: "#6366f1", gateImg: "gate_zone1.png", isDragon: false },
  { floor: 3,  zone: 1, roomKey: "z1_hall",     q3dKey: "kobold",           zoneName: "제1구역: 식어버린 재의 회랑", title: "3F · 증기 배관 통로",       tier: 3,  mobName: "화염 임프",         mobCount: 5, eggDrops: ["indigo","blue"],   puzzle: "steam",     puzzleName: "방탈출 퍼즐", bg: ["#17202a", "#1e293b"], accent: "#38bdf8", gateImg: "gate_zone1.png", isDragon: false },
  { floor: 4,  zone: 1, roomKey: "z1_fortress", q3dKey: "cave_bat",         zoneName: "제1구역: 식어버린 재의 회랑", title: "4F · 냉각 증기실",          tier: 4,  mobName: "잿빛 화염박쥐",     mobCount: 5, eggDrops: ["blue"],            puzzle: "steam",     puzzleName: "방탈출 퍼즐", bg: ["#132330", "#1e293b"], accent: "#0ea5e9", gateImg: "gate_zone1.png", isDragon: false },
  { floor: 5,  zone: 1, roomKey: "z1_fortress", q3dKey: "hellhound",        zoneName: "제1구역: 식어버린 재의 회랑", title: "5F · 화염 마력관 통로",     tier: 5,  mobName: "재의 하운드",       mobCount: 4, eggDrops: ["blue"],            puzzle: "steam",     puzzleName: "방탈출 퍼즐", bg: ["#1f1722", "#2d1a28"], accent: "#38bdf8", gateImg: "gate_zone1.png", isDragon: false },
  { floor: 6,  zone: 1, roomKey: "z1_fortress", q3dKey: "chimera",          zoneName: "제1구역: 식어버린 재의 회랑", title: "6F · 제1구역 수호자실",     tier: 6,  mobName: "재의 키메라 로드",  mobCount: 4, eggDrops: ["blue","green"],    puzzle: "steam",     puzzleName: "방탈출 퍼즐", bg: ["#241724", "#331a2c"], accent: "#38bdf8", gateImg: "gate_zone1.png", isDragon: false, isZoneBoss: true },
  { floor: 7,  zone: 2, roomKey: "z2_runes",    q3dKey: "lava_golem",       zoneName: "제2구역: 유황과 녹빛 불꽃의 용광로", title: "7F · 유황 침전 용광로", tier: 6,  mobName: "마그마 골렘",       mobCount: 4, eggDrops: ["green"],           puzzle: "scale",     puzzleName: "방탈출 퍼즐", bg: ["#132219", "#1d3123"], accent: "#22c55e", gateImg: "gate_zone2.png", isDragon: false },
  { floor: 8,  zone: 2, roomKey: "z2_runes",    q3dKey: "orc3",             zoneName: "제2구역: 유황과 녹빛 불꽃의 용광로", title: "8F · 녹염 부식 저장고", tier: 7,  mobName: "유황 오크 전사",    mobCount: 5, eggDrops: ["green"],           puzzle: "scale",     puzzleName: "방탈출 퍼즐", bg: ["#162518", "#24341e"], accent: "#4ade80", gateImg: "gate_zone2.png", isDragon: false },
  { floor: 9,  zone: 2, roomKey: "z2_runes",    q3dKey: "lizard_guard",     zoneName: "제2구역: 유황과 녹빛 불꽃의 용광로", title: "9F · 천칭의 화염관",    tier: 8,  mobName: "화염 리자드맨",     mobCount: 5, eggDrops: ["green"],           puzzle: "scale",     puzzleName: "방탈출 퍼즐", bg: ["#1b2615", "#2c3419"], accent: "#84cc16", gateImg: "gate_zone2.png", isDragon: false },
  { floor: 10, zone: 2, roomKey: "z2_crystals", q3dKey: "fire_wyvern",      zoneName: "제2구역: 유황과 녹빛 불꽃의 용광로", title: "10F · 용암수정의 회랑", tier: 9,  mobName: "화염 와이번",       mobCount: 4, eggDrops: ["yellow"],          puzzle: "prism",     puzzleName: "방탈출 퍼즐", bg: ["#241f0e", "#352a12"], accent: "#eab308", gateImg: "gate_zone2.png", isDragon: true  },
  { floor: 11, zone: 2, roomKey: "z2_crystals", q3dKey: "crystal_golem",    zoneName: "제2구역: 유황과 녹빛 불꽃의 용광로", title: "11F · 용암수정 첨탑실", tier: 9,  mobName: "용암수정 골렘",     mobCount: 4, eggDrops: ["yellow"],          puzzle: "prism",     puzzleName: "방탈출 퍼즐", bg: ["#281e0c", "#3a2810"], accent: "#eab308", gateImg: "gate_zone2.png", isDragon: false },
  { floor: 12, zone: 2, roomKey: "z2_crystals", q3dKey: "hellhound",        zoneName: "제2구역: 유황과 녹빛 불꽃의 용광로", title: "12F · 용광로 군주의 방", tier: 10, mobName: "헬하운드 로드",     mobCount: 4, eggDrops: ["yellow"],          puzzle: "prism",     puzzleName: "방탈출 퍼즐", bg: ["#2a1c0c", "#3b230f"], accent: "#facc15", gateImg: "gate_zone2.png", isDragon: false, isZoneBoss: true },
  { floor: 13, zone: 3, roomKey: "z3_throne",   q3dKey: "ancient_colossus", zoneName: "제3구역: 심연의 용왕 둥지",   title: "13F · 용암 징검다리 입구",  tier: 10, mobName: "심연 화염 거신",    mobCount: 4, eggDrops: ["orange"],          puzzle: "lava",      puzzleName: "방탈출 퍼즐", bg: ["#2b130a", "#411608"], accent: "#f97316", gateImg: "gate_zone3.png", isDragon: false },
  { floor: 14, zone: 3, roomKey: "z3_throne",   q3dKey: "fire_wyvern",      zoneName: "제3구역: 심연의 용왕 둥지",   title: "14F · 이그니스 둥지 회랑",  tier: 11, mobName: "이그니스 와이번",   mobCount: 3, eggDrops: ["orange"],          puzzle: "lava",      puzzleName: "방탈출 퍼즐", bg: ["#2b1109", "#431407"], accent: "#f97316", gateImg: "gate_zone3.png", isDragon: true  },
  { floor: 15, zone: 3, roomKey: "z3_throne",   q3dKey: "flame_phoenix",    zoneName: "제3구역: 심연의 용왕 둥지",   title: "15F · 용언 석판의 방",      tier: 11, mobName: "고대 화염 불사조",  mobCount: 3, eggDrops: ["orange"],          puzzle: "lava",      puzzleName: "방탈출 퍼즐", bg: ["#2d0e08", "#451208"], accent: "#f97316", gateImg: "gate_zone3.png", isDragon: true,  isZoneBoss: true },
  { floor: 16, zone: 3, roomKey: "z3_throne",   q3dKey: "abyss_knight",     zoneName: "제3구역: 심연의 용왕 둥지",   title: "16F · 붉은 알의 봉인실",    tier: 12, mobName: "화염룡 친위기사",   mobCount: 3, eggDrops: ["orange","red"],    puzzle: "heartbeat", puzzleName: "방탈출 퍼즐", bg: ["#2a0908", "#440d0a"], accent: "#ef4444", gateImg: "gate_zone3.png", isDragon: true  },
  { floor: 17, zone: 3, roomKey: "z3_throne",   q3dKey: "bone_drake",       zoneName: "제3구역: 심연의 용왕 둥지",   title: "17F · 용왕의 전초 관문",    tier: 12, mobName: "심연의 비룡",       mobCount: 2, eggDrops: ["red"],             puzzle: "heartbeat", puzzleName: "방탈출 퍼즐", bg: ["#280807", "#450b0a"], accent: "#ef4444", gateImg: "gate_zone3.png", isDragon: true  },
  { floor: 18, zone: 3, roomKey: "z3_throne",   q3dKey: "dragon_boss",      zoneName: "제3구역: 심연의 용왕 둥지",   title: "18F · 고대 화염룡의 둥지",  tier: 12, mobName: "고대 화염룡의 분신", mobCount: 1, eggDrops: ["red"],             puzzle: "heartbeat", puzzleName: "심장 박동 동기화 봉인", bg: ["#260707", "#450a0a"], accent: "#ef4444", gateImg: "gate_zone3.png", isDragon: true,  isFinalBoss: true }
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

  // 방별 배경·석재 바닥 스폰·용암 폭포/웅덩이·용암수정 좌표 메타 (1200×675 기준, 몬스터는 용암이 아닌 석재 바닥에만 배치)
  const ROOM_META = {
    basecamp: {
      img: "room_0f_basecamp.jpg",
      hasInnerMoat: false,
      falls: [],
      pools: [{ x: 600, y: 635, rx: 110, ry: 26 }, { x: 435, y: 340, rx: 16, ry: 52 }, { x: 765, y: 340, rx: 16, ry: 52 }],
      crystals: [{ x: 542, y: 125, r: 22 }, { x: 658, y: 125, r: 22 }, { x: 300, y: 220, r: 18 }, { x: 900, y: 220, r: 18 }],
      spawns: []
    },
    z1_hall: {
      img: "room_z1_hall.jpg",
      hasInnerMoat: false,
      falls: [{ x: 165, y1: 110, y2: 195 }, { x: 1038, y1: 100, y2: 190 }],
      pools: [{ x: 115, y: 310, rx: 45, ry: 120 }, { x: 1085, y: 310, rx: 45, ry: 120 }, { x: 100, y: 580, rx: 60, ry: 60 }, { x: 1100, y: 580, rx: 60, ry: 60 }],
      crystals: [{ x: 295, y: 255, r: 30 }, { x: 905, y: 255, r: 30 }, { x: 290, y: 515, r: 30 }, { x: 910, y: 515, r: 30 }],
      spawns: [{ x: 300, y: 260 }, { x: 900, y: 260 }, { x: 295, y: 505 }, { x: 905, y: 505 }, { x: 600, y: 215 }]
    },
    z1_fortress: {
      img: "room_z1_fortress.jpg",
      hasInnerMoat: true,
      falls: [{ x: 128, y1: 180, y2: 310 }, { x: 1072, y1: 180, y2: 310 }, { x: 330, y1: 85, y2: 175 }, { x: 870, y1: 85, y2: 175 }],
      pools: [{ x: 400, y: 390, rx: 42, ry: 40 }, { x: 800, y: 390, rx: 42, ry: 40 }, { x: 485, y: 495, rx: 44, ry: 28 }, { x: 715, y: 495, rx: 44, ry: 28 }],
      crystals: [{ x: 410, y: 125, r: 22 }, { x: 790, y: 125, r: 22 }, { x: 212, y: 450, r: 20 }, { x: 988, y: 450, r: 20 }],
      spawns: [{ x: 265, y: 375 }, { x: 935, y: 375 }, { x: 365, y: 510 }, { x: 835, y: 510 }, { x: 600, y: 220 }]
    },
    z2_runes: {
      img: "room_z2_runes.jpg",
      hasInnerMoat: true,
      falls: [{ x: 342, y1: 82, y2: 190 }, { x: 862, y1: 82, y2: 190 }, { x: 118, y1: 175, y2: 305 }, { x: 1082, y1: 175, y2: 305 }],
      pools: [{ x: 405, y: 395, rx: 44, ry: 42 }, { x: 795, y: 395, rx: 44, ry: 42 }, { x: 485, y: 495, rx: 46, ry: 28 }, { x: 715, y: 495, rx: 46, ry: 28 }],
      crystals: [{ x: 295, y: 270, r: 30 }, { x: 905, y: 270, r: 30 }, { x: 285, y: 515, r: 30 }, { x: 915, y: 515, r: 30 }],
      spawns: [{ x: 295, y: 275 }, { x: 905, y: 275 }, { x: 285, y: 510 }, { x: 915, y: 510 }, { x: 600, y: 210 }]
    },
    z2_crystals: {
      img: "room_z2_crystals.jpg",
      hasInnerMoat: true,
      isCrystalRoom: true,
      falls: [{ x: 345, y1: 82, y2: 190 }, { x: 858, y1: 82, y2: 190 }, { x: 122, y1: 175, y2: 305 }, { x: 1078, y1: 175, y2: 305 }],
      pools: [{ x: 405, y: 395, rx: 44, ry: 42 }, { x: 795, y: 395, rx: 44, ry: 42 }, { x: 485, y: 495, rx: 46, ry: 28 }, { x: 715, y: 495, rx: 46, ry: 28 }],
      crystals: [
        { x: 295, y: 225, r: 44, sparkle: true },
        { x: 905, y: 225, r: 44, sparkle: true },
        { x: 284, y: 472, r: 46, sparkle: true },
        { x: 916, y: 472, r: 46, sparkle: true },
        { x: 600, y: 330, r: 52, sparkle: true }
      ],
      spawns: [{ x: 385, y: 255 }, { x: 815, y: 255 }, { x: 380, y: 520 }, { x: 820, y: 520 }, { x: 600, y: 205 }]
    },
    z3_throne: {
      img: "room_z3_throne.jpg",
      hasInnerMoat: true,
      falls: [{ x: 342, y1: 82, y2: 192 }, { x: 858, y1: 82, y2: 192 }, { x: 120, y1: 175, y2: 305 }, { x: 1080, y1: 175, y2: 305 }],
      pools: [{ x: 405, y: 395, rx: 44, ry: 42 }, { x: 795, y: 395, rx: 44, ry: 42 }, { x: 485, y: 495, rx: 46, ry: 28 }, { x: 715, y: 495, rx: 46, ry: 28 }],
      crystals: [
        { x: 295, y: 268, r: 34, sparkle: true },
        { x: 905, y: 268, r: 34, sparkle: true },
        { x: 285, y: 510, r: 34, sparkle: true },
        { x: 915, y: 510, r: 34, sparkle: true }
      ],
      spawns: [{ x: 350, y: 265 }, { x: 850, y: 265 }, { x: 345, y: 515 }, { x: 855, y: 515 }, { x: 600, y: 215 }]
    }
  };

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

  // Preload 6 room backgrounds
  const roomBgImgs = {};
  for (const [k, meta] of Object.entries(ROOM_META)) {
    roomBgImgs[k] = loadImg(`${ROOM_BG_BASE}${meta.img}`);
  }

  // Lazy-load 6-frame animated q3d monster sprites from game folder
  const q3dAnimCache = new Map();
  function getQ3dAnim(q3dKey) {
    if (!q3dKey || q3dKey === "dragon_boss") return null;
    if (q3dAnimCache.has(q3dKey)) return q3dAnimCache.get(q3dKey);
    const base = `${Q3D_MONSTER_BASE}${q3dKey}/`;
    const pack = {
      idle: [0, 1, 2, 3, 4, 5].map((i) => loadImg(`${base}idle_00${i}.png`)),
      walk: [0, 1, 2, 3, 4, 5].map((i) => loadImg(`${base}walk_00${i}.png`)),
      attack: [0, 1, 2, 3, 4, 5].map((i) => loadImg(`${base}attack_00${i}.png`)),
      hit: [0, 1, 2].map((i) => loadImg(`${base}hit_00${i}.png`)),
      death: [0, 1, 2, 3, 4, 5].map((i) => loadImg(`${base}death_00${i}.png`))
    };
    q3dAnimCache.set(q3dKey, pack);
    return pack;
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

  // Indoor runtime state (1200×675 = 16:9 방 배경 아트 비율과 1:1 일치)
  const ROOM_W = 1200;
  const ROOM_H = 675;

  // 📱 v0.491 카메라: 모바일은 방 높이를 화면에 채우도록 자동 확대 + 캐릭터 추적 · 핀치/휠/버튼 확대
  const cam = { cx: ROOM_W / 2, cy: ROOM_H / 2, userZoom: null, snap: true };
  const ZOOM_MIN = 1, ZOOM_MAX = 3.4;
  // 🌋 필드 3D 몬스터와 동기화된 던전 몬스터 렌더러
  const sprites3d = createDungeon3dSprites();
  // 🕯️ 동적 조명 & 대기 효과
  const lightCanvas = document.createElement("canvas");
  lightCanvas.width = ROOM_W / 2;
  lightCanvas.height = ROOM_H / 2;
  const ambientEmbers = [];
  let lastDrawAt = 0;
  let currentFloor = 0; // 0 = Basecamp, 1..18 = Puzzle/Combat Floors
  let playerPos = { x: ROOM_W / 2, y: 465, tx: null, ty: null, targetMobId: null, facing: 1, anim: "idle", attackUntil: 0, hurtUntil: 0 };
  let monsters = [];
  let cluesCollected = 0;
  let cluesRequired = 1;
  let puzzleSolved = false;
  let activePuzzleInstance = null;
  let particles = [];
  let lavaParticles = [];
  let fireworks = [];
  let fireworkBanner = null;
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

        <div class="dl-zoom-ctrl" id="dlZoomCtrl">
          <button type="button" id="dlZoomIn" title="확대">＋</button>
          <button type="button" id="dlZoomOut" title="축소">－</button>
          <button type="button" id="dlZoomAuto" title="자동 맞춤 / 방 전체 보기">⤢</button>
        </div>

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

      stage.querySelector("#dlZoomIn").addEventListener("click", () => setLairZoom(getCurrentZoom() * 1.25));
      stage.querySelector("#dlZoomOut").addEventListener("click", () => setLairZoom(getCurrentZoom() / 1.25));
      stage.querySelector("#dlZoomAuto").addEventListener("click", () => {
        // 자동 맞춤 ↔ 방 전체 보기 전환
        cam.userZoom = cam.userZoom === null ? 1 : null;
      });
      if (!document.getElementById("dlZoomStyle")) {
        const zs = document.createElement("style");
        zs.id = "dlZoomStyle";
        zs.textContent = `
          .dl-zoom-ctrl { position: absolute; right: 10px; top: 50%; transform: translateY(-50%); z-index: 14; display: flex; flex-direction: column; gap: 6px; }
          .dl-zoom-ctrl button { width: 40px; height: 40px; border-radius: 12px; border: 1px solid rgba(251,146,60,0.55); background: rgba(18,8,8,0.82);
            color: #fed7aa; font-size: 20px; font-weight: 900; line-height: 1; box-shadow: 0 4px 12px rgba(0,0,0,0.55); cursor: pointer; }
          .dl-zoom-ctrl button:active { transform: scale(0.94); background: rgba(124,45,18,0.9); }
          @media (min-width: 821px) { .dl-zoom-ctrl button { width: 34px; height: 34px; font-size: 17px; } }
        `;
        document.head.appendChild(zs);
      }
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
            입구 좌측의 <b>알 감정사 바르가스</b>에게 [용의 비늘]로 교환한 뒤, 우측의 <b>무기상인 카인</b>에게서
            <b>화염의 룬랜스 · 드래곤 슬레이어 · 대지의 부적 · 룬마력 귀걸이</b>를 구매하세요!
          </p>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px;font-size:12px;">
        <div class="dl-mission-box"><b>최고 도달 층</b><br/>${dl.maxUnlockedFloor}F / ${MAX_LAIR_FLOOR}F</div>
        <div class="dl-mission-box"><b>보유 알 / 용의 비늘</b><br/>🥚 ${totalEggs}개 · 🐉 비늘 ${dl.scales.toLocaleString()}개</div>
        <div class="dl-mission-box"><b>전설 불의 무기</b><br/>${hasSlayer ? "🐉 드래곤 슬레이어 보유" : hasLance ? "🔥 화염의 룬랜스 보유" : "미보유 (무기상인 카인 구매)"}</div>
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
  function getActiveRoomKey() {
    if (currentFloor <= 0) return "basecamp";
    return FLOOR_CONFIGS[currentFloor]?.roomKey || "z1_hall";
  }

  function spawnFloorWave(floorNum) {
    if (floorNum <= 0) return;
    const cfg = FLOOR_CONFIGS[floorNum];
    const base = getFieldTierStats(MONSTER_TEMPLATES, cfg.tier);
    const meta = ROOM_META[cfg.roomKey || "z1_hall"] || ROOM_META.z1_hall;
    const spawns = meta.spawns && meta.spawns.length ? meta.spawns : [{ x: 300, y: 260 }, { x: 900, y: 260 }, { x: 295, y: 505 }, { x: 905, y: 505 }, { x: 600, y: 215 }];
    if (cfg.q3dKey && cfg.q3dKey !== "dragon_boss") getQ3dAnim(cfg.q3dKey);
    sprites3d.preload(cfg.q3dKey);
    sprites3d.prune(new Set());
    monsters = [];
    for (let i = 0; i < cfg.mobCount; i++) {
      const isBoss = Boolean(cfg.isFinalBoss || (cfg.isZoneBoss && i === 0));
      // 필드 몬스터 티어 시스템(T1~T12)의 HP·ATK·DEF 100% 동일 동기화 (보스만 HP 배율)
      const multHp = cfg.isFinalBoss ? 1.8 : isBoss ? 1.4 : 1.0;
      const spPt = cfg.isFinalBoss
        ? { x: ROOM_W / 2, y: 235 }
        : spawns[i % spawns.length];
      const jitterX = cfg.isFinalBoss ? 0 : ((i % 2 === 0 ? -1 : 1) * (10 + (i * 7) % 18));
      const jitterY = cfg.isFinalBoss ? 0 : ((i % 3 - 1) * 10);
      const pos = { x: spPt.x + jitterX, y: spPt.y + jitterY };
      clampToStoneFloor(pos, cfg.roomKey || "z1_hall");
      monsters.push({
        id: `dl_m_${floorNum}_${Date.now()}_${i}`,
        name: isBoss && !cfg.isFinalBoss ? `[정예] ${cfg.mobName}` : cfg.mobName,
        tier: cfg.tier,
        isBoss,
        isDragon: Boolean(cfg.isDragon),
        q3dKey: cfg.q3dKey || "magma_slime",
        x: pos.x, y: pos.y,
        facing: pos.x > ROOM_W / 2 ? -1 : 1,
        moving: false,
        hp: Math.round(base.hp * multHp),
        maxHp: Math.round(base.hp * multHp),
        atk: Math.round(base.atk),
        def: Math.round(base.def),
        exp: Math.round(base.exp * (isBoss ? 2.0 : 1.0)),
        gold: Math.round(base.gold * (isBoss ? 2.2 : 1.0)),
        eggDrops: cfg.eggDrops,
        spriteUrl: base.sampleSprite,
        atkCd: 0,
        atkAnimUntil: 0,
        hitFlash: 0,
        freezeUntil: 0,
        dead: false,
        deadAt: 0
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
    cam.snap = true;
    playerPos = { x: ROOM_W / 2, y: floorNum === 0 ? 455 : 555, tx: null, ty: null, targetMobId: null, facing: 1, anim: "idle", attackUntil: 0, hurtUntil: 0 };
    document.getElementById("dlSidePanel")?.classList.remove("open");
    monsters = [];
    particles = [];
    lavaParticles = [];
    fireworks = [];
    fireworkBanner = null;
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
      goalEl.textContent = "좌측 알 감정사 바르가스 · 우측 무기상인 카인";
      missionEl.innerHTML = `<b>🏕️ 베이스캠프</b><br/>좌측 바르가스에게 용의 알을 <b>용의 비늘</b>로 교환하고, 우측 <b>무기상인 카인</b>에게서 전설 장비와 장신구를 구매하세요!`;
      actionBtn.textContent = `🔥 던전 입장 (${dl.maxUnlockedFloor}F)`;
      actionBtn.disabled = false;
      if (mobActionBtn) { mobActionBtn.textContent = `🔥 ${dl.maxUnlockedFloor}F 입장`; mobActionBtn.disabled = false; }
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
      const dl = ensurePlayerLairState();
      loadFloor(Math.min(MAX_LAIR_FLOOR, dl.maxUnlockedFloor));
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
    setTimeout(() => playTone?.(1046, 0.28, "triangle", 0.12), 290);
    triggerFireworks(floor === MAX_LAIR_FLOOR ? `🎆 ${MAX_LAIR_FLOOR}F 최종 방탈출 성공! 🎆` : `🎆 ${floor}F 방탈출 성공! 🎆`);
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
      desc: "• 찌르기 특화, 방어 관통 50%<br/>• 공격력 +360 · 방어력 +25 · HP +320 · MP +100"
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
      desc: "• 광역 참격, 용족 추가 피해 200% (×3.0)<br/>• 공격력 +640 · 방어력 +45 · HP +650 · MP +180"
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
    },
    {
      itemId: "dragon_reins",
      name: "용고삐",
      slot: "mount",
      grade: "신화 (탈것)",
      isMythic: true,
      isDragonReins: true,
      scales: 5000,
      gold: 85000000,
      goldLabel: "8,500만 골드",
      emoji: "🐉",
      tags: ["신화 (탈것)", "시속 100km · 화염 공성"],
      desc: "• 전설의 드래곤을 소환해 탑승할 수 있는 고대 용고삐<br/>• 구매 즉시 해금되며 야외 하단 🐉 버튼으로 탑승 가능"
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
      const isReins = Boolean(item.isDragonReins);
      const owned = isReins ? Boolean(state.player?.hasDragonReins) : hasWeapon(item.itemId);
      const equipped = isReins ? owned : isItemEquipped(item.itemId);
      const canBuy = (!isReins || !owned) && dl.scales >= item.scales && playerGold >= item.gold;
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
            ${!isReins && owned && !equipped ? `<button type="button" class="dl-btn dl-btn-cyan" data-kain-equip="${item.itemId}" style="flex:1;">⚔️ 즉시 장착</button>` : ""}
            <button type="button" class="dl-btn dl-btn-gold" data-kain-buy="${item.itemId}" style="flex:1;" ${!canBuy ? "disabled" : ""}>
              ${isReins && owned ? `✅ 보유 중 (탑승 가능)` : equipped ? `✅ 장착 중 (추가 구매)` : `🛒 구매 (비늘 ${item.scales.toLocaleString()} + ${item.goldLabel})`}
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
          <p class="dl-npc-quote">"바르가스 영감에게 용의 비늘은 두둑이 챙겼나? 비늘과 골드를 내게 가져오면, 최고의 전설 무기와 고대 장신구를 내어주지. 자, 무엇이 필요한가?"</p>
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
        if (item.isDragonReins && state.player?.hasDragonReins) {
          showBanner("🐉 이미 용고삐를 보유하고 있습니다! 야외 하단 🐉 버튼으로 탑승하세요.", 2800);
          return;
        }
        dl.scales -= item.scales;
        state.player.gold = curGold - item.gold;
        if (item.isDragonReins) {
          state.player.hasDragonReins = true;
          updateHUD?.(); saveLocal?.(); syncProfileToSupabase?.(); renderHud();
          playTone?.(780, 0.28, "triangle", 0.14);
          showBanner(`🐉 [용고삐] 구매 완료! (비늘 -${item.scales.toLocaleString()}, -${item.goldLabel}) 야외 하단 🐉 버튼으로 드래곤에 탑승하세요!`, 4500);
          openKainModal();
          return;
        }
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

  // (구 엔딩 보상 정책 폐기: 용의 비늘 교환 → 입구 무기상인 카인 구매 방식으로 일원화)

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
      m.deadAt = performance.now();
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
    playerPos.attackUntil = now + 420; // 필드와 동일 공격 모션 길이

    const sLv = Math.max(1, Math.min(12, Math.floor(Number(state.player?.skillLevels?.[skillId] || 1))));
    const sScale = Number((1 + (sLv - 6) * 0.1).toFixed(2));

    if (sk?.kind === "heal") {
      const heal = Math.round((st.maxHp || 1000) * (sk.healPct || 0.3) * sScale);
      state.player.hp = Math.min(st.maxHp || 1000, (state.player.hp || 0) + heal);
      addFloat(playerPos.x, playerPos.y - 40, `+${heal.toLocaleString()} HP (Lv.${sLv})`, "#4ade80");
      updateHUD?.();
      return true;
    }

    const eqId = getEquippedWeaponId();
    const mult = (sk?.mult || 1.0) * sScale;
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
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const isMobile = w <= 820;
    const padTop = isMobile ? 112 : 66;
    const padBottom = isMobile ? 150 : 138;
    const padX = isMobile ? 0 : 16;
    const availW = Math.max(200, w - padX * 2);
    const availH = Math.max(180, h - padTop - padBottom);
    const fit = Math.min(availW / ROOM_W, availH / ROOM_H);
    // 모바일 세로 화면: 방 높이가 화면 높이를 채우도록 자동 확대 (가로로 긴 방은 캐릭터를 따라 스크롤)
    const autoZoom = isMobile ? Math.max(1, Math.min(2.8, (availH / ROOM_H) / fit * 0.96)) : 1;
    const zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, cam.userZoom ?? autoZoom));
    const scale = fit * zoom;
    const viewW = availW / scale, viewH = availH / scale;
    let cx = cam.cx, cy = cam.cy;
    cx = viewW >= ROOM_W ? ROOM_W / 2 : Math.max(viewW / 2, Math.min(ROOM_W - viewW / 2, cx));
    cy = viewH >= ROOM_H ? ROOM_H / 2 : Math.max(viewH / 2, Math.min(ROOM_H - viewH / 2, cy));
    const offsetX = padX + availW / 2 - cx * scale;
    const offsetY = padTop + availH / 2 - cy * scale;
    return { scale, offsetX, offsetY, isMobile, zoom, autoZoom };
  }

  function setLairZoom(z) {
    cam.userZoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));
  }
  function getCurrentZoom() {
    const c = document.getElementById("dragonLairCanvas");
    return c ? getViewportTransform(c).zoom : 1;
  }

  function bindCanvasEvents(canvas) {
    const handleTap = (e) => {
      if (mode !== "tower_interior") return;
      document.getElementById("dlSidePanel")?.classList.remove("open");
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const vp = getViewportTransform(canvas);
      const sx = (px - vp.offsetX) / vp.scale;
      const sy = (py - vp.offsetY) / vp.scale;
      const hitPad = vp.isMobile ? 22 : 0;

      // Basecamp NPC / Gate click checks (1200×675 room_0f_basecamp.jpg 좌표)
      if (currentFloor === 0) {
        if (Math.hypot(sx - 185, sy - 345) < 108 + hitPad) { openVargasModal(); return; }
        if (Math.hypot(sx - 1015, sy - 345) < 108 + hitPad) { openKainModal(); return; }
        if (Math.hypot(sx - ROOM_W / 2, sy - 115) < 98 + hitPad) {
          const dl = ensurePlayerLairState();
          loadFloor(Math.min(MAX_LAIR_FLOOR, dl.maxUnlockedFloor));
          return;
        }
        if (Math.hypot(sx - ROOM_W / 2, sy - 615) < 98 + hitPad) { exitLair(); return; }
      } else {
        // Click monster -> attack or auto-approach & attack
        const clickedMob = monsters.find((m) => !m.dead && Math.hypot(m.x - sx, m.y - sy) < (m.isBoss ? 78 : 58) + hitPad);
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
        // Click center puzzle device (중앙 제단/천구의)
        if (!puzzleSolved && Math.hypot(sx - ROOM_W / 2, sy - 360) < 88 + hitPad) {
          handleContextualAction();
          return;
        }
        // Click top exit gate (상단 출구 문)
        if (puzzleSolved && Math.hypot(sx - ROOM_W / 2, sy - 125) < 96 + hitPad) {
          handleContextualAction();
          return;
        }
      }
      playerPos.targetMobId = null;
      const dest = { x: sx, y: sy };
      clampToStoneFloor(dest, getActiveRoomKey());
      playerPos.tx = dest.x;
      playerPos.ty = dest.y;
    };

    // 탭(이동·공격·상호작용) vs 두 손가락 핀치 확대 구분
    const ptrs = new Map();
    let pinch = null;
    let pinchedThisGesture = false;
    canvas.addEventListener("pointerdown", (e) => {
      if (mode !== "tower_interior") return;
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() });
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      if (e.pointerType === "mouse") { handleTap(e); ptrs.delete(e.pointerId); return; }
      if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()];
        pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: getCurrentZoom() };
        pinchedThisGesture = true;
      }
    });
    canvas.addEventListener("pointermove", (e) => {
      const p = ptrs.get(e.pointerId);
      if (!p) return;
      p.x = e.clientX; p.y = e.clientY;
      if (pinch && ptrs.size >= 2) {
        const [a, b] = [...ptrs.values()];
        setLairZoom(pinch.z0 * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.d0));
      }
    });
    const endPtr = (e) => {
      const p = ptrs.get(e.pointerId);
      ptrs.delete(e.pointerId);
      if (ptrs.size < 2) pinch = null;
      if (!p) return;
      const moved = Math.hypot(e.clientX - p.sx, e.clientY - p.sy);
      if (!pinchedThisGesture && moved < 14 && e.type === "pointerup") handleTap(e);
      if (ptrs.size === 0) pinchedThisGesture = false;
    };
    canvas.addEventListener("pointerup", endPtr);
    canvas.addEventListener("pointercancel", endPtr);
    canvas.addEventListener("wheel", (e) => {
      if (mode !== "tower_interior") return;
      e.preventDefault();
      setLairZoom(getCurrentZoom() * Math.exp(-e.deltaY * 0.0015));
    }, { passive: false });

    window.addEventListener("keydown", (e) => {
      if (mode !== "tower_interior") return;
      keysDown[e.key.toLowerCase()] = true;
    });
    window.addEventListener("keyup", (e) => {
      keysDown[e.key.toLowerCase()] = false;
    });
  }

  // 용암 웅덩이·절벽을 피해 오직 석재 바닥 및 다리 위로만 이동하도록 보정
  function clampToStoneFloor(pos, roomKey = getActiveRoomKey()) {
    if (roomKey === "basecamp") {
      pos.x = Math.max(180, Math.min(1020, pos.x));
      pos.y = Math.max(185, Math.min(565, pos.y));
      return;
    }
    pos.x = Math.max(200, Math.min(1000, pos.x));
    pos.y = Math.max(190, Math.min(575, pos.y));
    const meta = ROOM_META[roomKey];
    if (meta?.hasInnerMoat) {
      // 중앙 제단 주변 대각선 4곳의 내부 용암 구덩이 회피 (동서남북 석재 다리는 자유 통행)
      const pits = [
        { x: 435, y: 318, r: 52 },
        { x: 765, y: 318, r: 52 },
        { x: 445, y: 458, r: 52 },
        { x: 755, y: 458, r: 52 }
      ];
      for (const pit of pits) {
        const dx = pos.x - pit.x;
        const dy = pos.y - pit.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0 && dist < pit.r) {
          pos.x = pit.x + (dx / dist) * pit.r;
          pos.y = pit.y + (dy / dist) * pit.r;
        }
      }
    }
  }

  // 방탈출 성공 멀티 폭죽 애니메이션 트리거
  function triggerFireworks(bannerText = "🎆 방탈출 성공! 🎆") {
    const palette = ["#fde047", "#fb923c", "#f43f5e", "#38bdf8", "#a855f7", "#4ade80", "#ffffff"];
    const now = performance.now();
    fireworkBanner = { text: bannerText, until: now + 3600, started: now };
    for (let b = 0; b < 9; b++) {
      const delay = b * 270;
      const tx = 220 + Math.random() * (ROOM_W - 440);
      const ty = 120 + Math.random() * 240;
      const baseColor = palette[b % palette.length];
      setTimeout(() => {
        if (mode !== "tower_interior") return;
        const count = 34;
        for (let i = 0; i < count; i++) {
          const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.2;
          const spd = 85 + Math.random() * 195;
          fireworks.push({
            x: tx, y: ty,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 20,
            color: i % 3 === 0 ? "#ffffff" : (i % 2 === 0 ? baseColor : palette[(b + 2) % palette.length]),
            sz: 2.4 + Math.random() * 3.0,
            life: 1.0,
            decay: 0.62 + Math.random() * 0.35,
            trail: []
          });
        }
        fxRings.push({ x: tx, y: ty, r: 10, maxR: 105, color: baseColor, life: 0.42 });
        playTone?.(520 + (b % 4) * 110, 0.08, "triangle", 0.06);
      }, delay);
    }
  }

  // 필드와 동일: 평소엔 걷기, 초록 물약(질주) 버프 중엔 달리기
  function moveAnimName() {
    return Date.now() < Number(state.player?.greenBuffUntil || 0) ? "run" : "walk";
  }

  function update(dt, now) {
    tickCount++;
    // v0.492: 걷기 애니메이션과 맞는 속도 (초록 물약 질주 시에만 빠르게)
    const speed = moveAnimName() === "run" ? 235 : 150;
    const roomKey = getActiveRoomKey();
    let dx = 0, dy = 0;
    if (keysDown["w"] || keysDown["arrowup"]) dy -= 1;
    if (keysDown["s"] || keysDown["arrowdown"]) dy += 1;
    if (keysDown["a"] || keysDown["arrowleft"]) dx -= 1;
    if (keysDown["d"] || keysDown["arrowright"]) dx += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      playerPos.x += (dx / len) * speed * dt;
      playerPos.y += (dy / len) * speed * dt;
      playerPos.tx = null; playerPos.ty = null; playerPos.targetMobId = null;
      if (dx !== 0) playerPos.facing = dx > 0 ? 1 : -1;
      if (now > playerPos.attackUntil) playerPos.anim = moveAnimName();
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
          if (now > playerPos.attackUntil) playerPos.anim = moveAnimName();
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
        if (now > playerPos.attackUntil) playerPos.anim = moveAnimName();
      }
    } else if (now > playerPos.attackUntil) {
      playerPos.anim = "idle";
    }
    clampToStoneFloor(playerPos, roomKey);

    // Monster AI (바닥 위에서 추적 및 근접 공격)
    const st = calcStats ? calcStats() : { def: 50, maxHp: 1000 };
    for (const m of monsters) {
      if (m.dead) continue;
      if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - dt);
      if (now < m.freezeUntil) { m.moving = false; continue; }
      const d = Math.hypot(playerPos.x - m.x, playerPos.y - m.y);
      if (Math.abs(playerPos.x - m.x) > 4) m.facing = playerPos.x >= m.x ? 1 : -1;
      if (d > 74 && d < 460) {
        const ms = m.isBoss ? 68 : 88;
        m.x += ((playerPos.x - m.x) / d) * ms * dt;
        m.y += ((playerPos.y - m.y) / d) * ms * dt;
        clampToStoneFloor(m, roomKey);
        m.moving = true;
      } else {
        m.moving = false;
        if (d <= 82 && now >= m.atkCd) {
          m.atkCd = now + (m.isBoss ? 1500 : 1800);
          m.atkAnimUntil = now + (getDungeon3dKind(m.q3dKey) ? 620 : 520);
          const dmg = Math.max(5, Math.round(m.atk - (st.def || 0) * 0.4));
          state.player.hp = Math.max(1, (state.player.hp || 100) - dmg);
          playerPos.hurtUntil = now + 280;
          if (now > playerPos.attackUntil) { playerPos.anim = "hit"; playerPos.attackUntil = now + 280; } // 필드와 동일 피격 모션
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
    }

    // Moving Lava Particles (용암 폭포 흐름 + 마그마 웅덩이 기포/불꽃)
    const rMeta = ROOM_META[roomKey] || ROOM_META.z1_hall;
    if (lavaParticles.length < 95) {
      for (const fl of (rMeta.falls || [])) {
        if (Math.random() < 0.55) {
          lavaParticles.push({
            kind: "fall",
            x: fl.x + (Math.random() - 0.5) * 20,
            y: fl.y1 + Math.random() * 14,
            yEnd: fl.y2,
            vx: (Math.random() - 0.5) * 14,
            vy: 95 + Math.random() * 75,
            sz: 2.5 + Math.random() * 3.8,
            life: 1.0
          });
        }
      }
      for (const pl of (rMeta.pools || [])) {
        if (Math.random() < 0.35) {
          const a = Math.random() * Math.PI * 2;
          const rr = Math.random();
          lavaParticles.push({
            kind: Math.random() < 0.45 ? "bubble" : "spark",
            x: pl.x + Math.cos(a) * pl.rx * rr,
            y: pl.y + Math.sin(a) * pl.ry * rr,
            vx: (Math.random() - 0.5) * 22,
            vy: -(16 + Math.random() * 44),
            sz: 2 + Math.random() * 4.5,
            life: 1.0
          });
        }
      }
    }
    for (const lp of lavaParticles) {
      lp.x += lp.vx * dt;
      lp.y += lp.vy * dt;
      if (lp.kind === "fall") {
        if (lp.y >= lp.yEnd) {
          lp.kind = "spark";
          lp.vy = -(30 + Math.random() * 45);
          lp.vx = (Math.random() - 0.5) * 55;
          lp.life = 0.55;
        } else {
          lp.life -= dt * 0.4;
        }
      } else {
        lp.life -= dt * (lp.kind === "bubble" ? 0.85 : 0.65);
      }
    }
    lavaParticles = lavaParticles.filter((lp) => lp.life > 0);

    // Ambient embers
    if (particles.length < 34) {
      particles.push({
        x: Math.random() * ROOM_W,
        y: ROOM_H + 10,
        vx: (Math.random() - 0.5) * 26,
        vy: -(32 + Math.random() * 62),
        sz: 1.8 + Math.random() * 2.8,
        life: 1
      });
    }
    particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * 0.28; });
    particles = particles.filter((p) => p.life > 0 && p.y > -20);

    // Fireworks update
    for (const fw of fireworks) {
      fw.trail.push({ x: fw.x, y: fw.y });
      if (fw.trail.length > 5) fw.trail.shift();
      fw.vx *= 0.985;
      fw.vy = fw.vy * 0.985 + 150 * dt;
      fw.x += fw.vx * dt;
      fw.y += fw.vy * dt;
      fw.life -= fw.decay * dt;
    }
    fireworks = fireworks.filter((fw) => fw.life > 0);

    floatTexts.forEach((ft) => { ft.y -= 36 * dt; ft.life -= dt * 0.9; });
    floatTexts = floatTexts.filter((ft) => ft.life > 0);

    fxRings.forEach((rg) => { rg.r += (rg.maxR - rg.r) * Math.min(1, dt * 10); rg.life -= dt; });
    fxRings = fxRings.filter((rg) => rg.life > 0);
  }

  function drawStarFlare(g, x, y, size, rot, color, alpha) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.globalAlpha = alpha;
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      g.lineTo(Math.cos(a) * size, Math.sin(a) * size);
      g.lineTo(Math.cos(a + Math.PI / 4) * (size * 0.22), Math.sin(a + Math.PI / 4) * (size * 0.22));
    }
    g.closePath();
    g.fill();
    g.restore();
  }

  function draw(now) {
    const canvas = document.getElementById("dragonLairCanvas");
    if (!canvas) return;
    // 고해상도 화면 선명하게 (DPR) — 좌표계는 CSS 픽셀 유지
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssW = window.innerWidth, cssH = window.innerHeight;
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }
    const g = canvas.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, cssW, cssH);
    const frameDt = lastDrawAt ? Math.min(0.05, (now - lastDrawAt) / 1000) : 0.016;
    lastDrawAt = now;
    // 카메라가 캐릭터를 부드럽게 따라감
    if (cam.snap) { cam.cx = playerPos.x; cam.cy = playerPos.y; cam.snap = false; }
    else {
      const k = Math.min(1, frameDt * 5);
      cam.cx += (playerPos.x - cam.cx) * k;
      cam.cy += (playerPos.y - 40 - cam.cy) * k;
    }
    const vp = getViewportTransform(canvas);
    g.save();
    g.translate(vp.offsetX, vp.offsetY);
    g.scale(vp.scale, vp.scale);

    // 1. Hand-crafted Volcanic Dungeon Room Background
    const cfg = currentFloor > 0 ? FLOOR_CONFIGS[currentFloor] : null;
    const roomKey = getActiveRoomKey();
    const rMeta = ROOM_META[roomKey] || ROOM_META.z1_hall;
    const bgImg = roomBgImgs[roomKey];
    if (bgImg?.complete && bgImg.naturalWidth > 0) {
      g.drawImage(bgImg, 0, 0, ROOM_W, ROOM_H);
    } else {
      const bgGrad = g.createRadialGradient(ROOM_W / 2, ROOM_H / 2, 60, ROOM_W / 2, ROOM_H / 2, 680);
      bgGrad.addColorStop(0, cfg ? cfg.bg[1] : "#2c140e");
      bgGrad.addColorStop(1, cfg ? cfg.bg[0] : "#110605");
      g.fillStyle = bgGrad;
      g.fillRect(0, 0, ROOM_W, ROOM_H);
    }

    // 2. Animated Lava Flow & Magma Pool Shimmer + Particles
    g.save();
    g.globalCompositeOperation = "lighter";
    for (let i = 0; i < (rMeta.pools || []).length; i++) {
      const pl = rMeta.pools[i];
      const pulse = 0.22 + 0.16 * Math.sin(now * 0.0032 + i * 1.4);
      const lg = g.createRadialGradient(pl.x, pl.y, 4, pl.x, pl.y, Math.max(pl.rx, pl.ry));
      lg.addColorStop(0, `rgba(254, 240, 138, ${pulse})`);
      lg.addColorStop(0.5, `rgba(249, 115, 22, ${pulse * 0.75})`);
      lg.addColorStop(1, "rgba(220, 38, 38, 0)");
      g.fillStyle = lg;
      g.beginPath();
      g.ellipse(pl.x, pl.y, pl.rx, pl.ry, 0, 0, Math.PI * 2);
      g.fill();
    }
    for (const lp of lavaParticles) {
      if (lp.kind === "fall") {
        g.strokeStyle = `rgba(254, 215, 102, ${Math.min(0.85, lp.life * 0.9)})`;
        g.lineWidth = lp.sz * 0.85;
        g.beginPath();
        g.moveTo(lp.x, lp.y - 14);
        g.lineTo(lp.x, lp.y);
        g.stroke();
      } else if (lp.kind === "bubble") {
        g.strokeStyle = `rgba(253, 224, 71, ${lp.life * 0.75})`;
        g.lineWidth = 1.6;
        g.beginPath();
        g.arc(lp.x, lp.y, lp.sz * (1.25 - lp.life * 0.5), 0, Math.PI * 2);
        g.stroke();
      } else {
        g.fillStyle = `rgba(254, 240, 138, ${lp.life * 0.9})`;
        g.beginPath();
        g.arc(lp.x, lp.y, lp.sz * 0.65, 0, Math.PI * 2);
        g.fill();
      }
    }

    // 3. Sparkling Lava Crystal & Brazier Glint Animation (용암수정 번쩍임)
    for (let i = 0; i < (rMeta.crystals || []).length; i++) {
      const cr = rMeta.crystals[i];
      const wave = 0.5 + 0.5 * Math.sin(now * 0.0045 + i * 1.55);
      const flash = Math.pow(0.5 + 0.5 * Math.sin(now * 0.0082 + i * 2.1), 4);
      const glowR = cr.r * (1.1 + wave * 0.35);
      const cg = g.createRadialGradient(cr.x, cr.y, 2, cr.x, cr.y, glowR);
      cg.addColorStop(0, `rgba(255, 251, 214, ${0.28 + flash * 0.55})`);
      cg.addColorStop(0.45, `rgba(251, 146, 60, ${0.18 + wave * 0.24})`);
      cg.addColorStop(1, "rgba(249, 115, 22, 0)");
      g.fillStyle = cg;
      g.beginPath(); g.arc(cr.x, cr.y, glowR, 0, Math.PI * 2); g.fill();
      if (cr.sparkle || rMeta.isCrystalRoom) {
        drawStarFlare(g, cr.x, cr.y - 8, 12 + flash * 24, now * 0.0012 + i, "#fef9c3", 0.35 + flash * 0.65);
        drawStarFlare(g, cr.x + Math.sin(now * 0.003 + i) * 14, cr.y - 18, 6 + wave * 9, -now * 0.002 + i, "#fde047", 0.25 + wave * 0.5);
      }
    }
    g.restore();

    // 3.5 🕯️ 동적 조명: 캐릭터 횃불·용암·수정·용암폭포만 밝고 나머지는 어둠 + 용암 열기 일렁임
    drawLairLighting(g, now, rMeta, cfg);

    // 4. Interactive Room Markers & Basecamp NPCs
    if (currentFloor === 0) {
      const pulse = 0.55 + 0.45 * Math.sin(now * 0.004);
      g.save();
      g.strokeStyle = `rgba(253, 224, 71, ${pulse})`;
      g.lineWidth = 2.5;
      g.beginPath(); g.ellipse(ROOM_W / 2, 130, 62, 22, 0, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = `rgba(248, 113, 113, ${pulse})`;
      g.beginPath(); g.ellipse(ROOM_W / 2, 610, 68, 22, 0, 0, Math.PI * 2); g.stroke();
      g.restore();

      drawLabel(g, ROOM_W / 2, 168, "🔥 던전 진입 게이트 (클릭)", "#fde047");

      if (spriteImgs.vargas?.complete) g.drawImage(spriteImgs.vargas, 102, 250, 166, 164);
      drawLabel(g, 185, 428, "🧙‍♂️ 알 감정사 바르가스", "#fed7aa");

      if (spriteImgs.kain?.complete) g.drawImage(spriteImgs.kain, 932, 252, 166, 162);
      drawLabel(g, 1015, 428, "⚔️ 무기상인 카인", "#7dd3fc");

      drawLabel(g, ROOM_W / 2, 650, "🚪 브로모 화산 야외 출구 (나가기)", "#fca5a5");
    } else {
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.005);
      // Top Gate highlight over painted gate
      g.save();
      g.strokeStyle = puzzleSolved ? `rgba(74, 222, 128, ${0.55 + pulse * 0.45})` : `rgba(248, 113, 113, ${0.35 + pulse * 0.3})`;
      g.lineWidth = puzzleSolved ? 3.5 : 2;
      g.beginPath(); g.ellipse(ROOM_W / 2, 132, 62, 24, 0, 0, Math.PI * 2); g.stroke();
      g.restore();
      drawLabel(g, ROOM_W / 2, 174, puzzleSolved ? `🚪 ${currentFloor < MAX_LAIR_FLOOR ? `${currentFloor + 1}F 개방됨 (클릭)` : "입구 귀환 포탈 (클릭)"}` : "🔒 봉인된 출구", puzzleSolved ? "#86efac" : "#fca5a5");

      // Center Puzzle Device highlight over painted central altar/astrolabe
      g.save();
      g.strokeStyle = puzzleSolved ? "rgba(74, 222, 128, 0.7)" : `rgba(250, 204, 21, ${0.45 + pulse * 0.55})`;
      g.lineWidth = 3;
      g.beginPath(); g.ellipse(ROOM_W / 2, 368, 66, 28, 0, 0, Math.PI * 2); g.stroke();
      g.restore();
      drawLabel(g, ROOM_W / 2, 414, puzzleSolved ? "✅ 퍼즐 해제됨" : `🧩 ${activePuzzleInstance?.title || cfg.puzzleName}`, puzzleSolved ? "#86efac" : "#fde047");
    }

    // 5. Monsters (게임 폴더 q3d 6프레임 실사 애니메이션 + 바닥 그림자 + 사망 연출)
    const frameIdx = Math.floor(now / 135) % 6;
    for (const m of monsters) {
      const deathElapsed = m.dead ? (now - (m.deadAt || 0)) : 0;
      if (m.dead && deathElapsed > 900) continue;

      // 📏 v0.542 크기 정규화: 유저 캐릭터 실제 키(76px × 0.68 ≈ 52px) = 1.0 기준
      //   불씨 슬라임 0.75(소형) · 마그마 골렘 1.5(대형) · 나머지 일반 몬스터·보스는 기존 크기 유지
      const monRel = m.isBoss ? null : DL_MON_REL[m.q3dKey];
      const sz = m.isBoss ? 128 : monRel ? Math.round(DL_PLAYER_VIS_H * monRel / 0.72) : 88;
      const footOff = m.isBoss ? 46 : 31;   // 몬스터 중심 → 발(그림자) 위치
      const kind3d = getDungeon3dKind(m.q3dKey);
      // 용암 몬스터 발밑 용암빛
      if (!m.dead && kind3d) {
        g.save();
        g.globalCompositeOperation = "lighter";
        const ug = g.createRadialGradient(m.x, m.y + footOff, 2, m.x, m.y + footOff, sz * 0.7);
        ug.addColorStop(0, `rgba(255, 140, 40, ${0.45 + 0.15 * Math.sin(now * 0.005 + m.x)})`);
        ug.addColorStop(1, "rgba(255, 80, 20, 0)");
        g.fillStyle = ug;
        g.beginPath(); g.ellipse(m.x, m.y + footOff, sz * 0.7, sz * 0.26, 0, 0, Math.PI * 2); g.fill();
        g.restore();
      }
      // Ground shadow
      if (!m.dead) {
        g.save();
        g.fillStyle = "rgba(0, 0, 0, 0.52)";
        g.beginPath();
        g.ellipse(m.x, m.y + footOff, sz * 0.34, sz * 0.13, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      g.save();
      if (m.dead) g.globalAlpha = Math.max(0, 1 - deathElapsed / 900);
      g.translate(m.x, m.y);
      if (m.facing < 0) g.scale(-1, 1);

      let fr = null;
      if (m.q3dKey === "dragon_boss") {
        fr = (now < m.atkAnimUntil ? dragonAtkFrames : dragonFlyFrames)[frameIdx] || dragonIdleFrames[0];
      } else {
        const pack = getQ3dAnim(m.q3dKey);
        if (pack) {
          if (m.dead) {
            const dIdx = Math.min(5, Math.floor(deathElapsed / 140));
            fr = pack.death[dIdx];
          } else if (m.hitFlash > 0) {
            fr = pack.hit[Math.floor(now / 90) % 3];
          } else if (now < m.atkAnimUntil) {
            fr = pack.attack[frameIdx];
          } else if (m.moving) {
            fr = pack.walk[frameIdx];
          } else {
            fr = pack.idle[frameIdx];
          }
        }
      }
      // 🌋 필드와 같은 3D 용암 유령 모델 (준비 전이면 기존 2D 스프라이트)
      let fr3d = null;
      let atkP = -1;
      if (kind3d) {
        if (now < m.atkAnimUntil) atkP = Math.max(0, Math.min(1, 1 - (m.atkAnimUntil - now) / 620));
        fr3d = sprites3d.frame(m.id, kind3d, atkP >= 0 ? "attack" : (m.moving ? "walk" : "idle"), now, atkP);
        // 내리찍는 순간(55%) 대상 위치에 충격파 + 불티
        if (atkP >= 0.55 && !m._smashFx) {
          m._smashFx = true;
          const tx = m.x + m.facing * 54, ty = m.y + 18;
          fxRings.push({ x: tx, y: ty, r: 10, maxR: 70, color: "#fb923c", life: 0.4 });
          for (let k = 0; k < 14; k++) particles.push({ x: tx, y: ty, vx: (Math.random() - 0.5) * 220, vy: -60 - Math.random() * 160, life: 0.6, sz: 2 + Math.random() * 2.5 });
        }
        if (atkP < 0) m._smashFx = false;
      }
      if (m.hitFlash > 0 && !m.dead) g.filter = "brightness(2.1) saturate(1.8)";
      else if (!m.dead && m.isBoss) g.filter = "drop-shadow(0 0 12px rgba(249,115,22,0.85))";

      if (fr3d) {
        // 실제 움직임 기준 틀: 발이 그림자 위에 정확히 서고 팔·머리가 잘리지 않음
        const H = DL_PLAYER_VIS_H * (monRel || 1.15);
        const D = H / SPRITE_HEIGHT_FRAC;
        const lunge = atkP >= 0 ? Math.sin(Math.PI * Math.max(0, Math.min(1, (atkP - 0.3) / 0.45))) * 16 : 0;
        g.drawImage(fr3d, -D / 2 + lunge, footOff - SPRITE_FOOT_FRAC * D, D, D);
      } else if (fr?.complete && fr.naturalWidth > 0) {
        g.drawImage(fr, -sz / 2, footOff + 4 - sz, sz, sz);   // 2D 프레임 발(아래 끝)을 그림자에 맞춤
      } else {
        const sp = m.spriteUrl ? loadImg(m.spriteUrl) : null;
        if (sp?.complete && sp.naturalWidth > 0) g.drawImage(sp, -sz / 2, footOff + 4 - sz, sz, sz);
        else { g.fillStyle = "#ef4444"; g.beginPath(); g.arc(0, 0, sz * 0.32, 0, Math.PI * 2); g.fill(); }
      }
      g.restore();

      if (!m.dead) {
        const bw = m.isBoss ? 102 : 68;
        // HP 바는 그려진 몬스터 머리 위, 이름표는 발 아래 (크기와 무관하게 몸에 붙음)
        const headY = m.y + (fr3d ? footOff - DL_PLAYER_VIS_H * (monRel || 1.15) * 1.05 : footOff + 4 - sz * 0.8);
        g.fillStyle = "rgba(0,0,0,0.75)";
        g.fillRect(m.x - bw / 2, headY - 12, bw, 7);
        g.fillStyle = m.isBoss ? "#ef4444" : "#f97316";
        g.fillRect(m.x - bw / 2, headY - 12, bw * Math.max(0, m.hp / m.maxHp), 7);
        drawLabel(g, m.x, m.y + footOff + 16, `T${m.tier} ${m.name}`, m.isBoss ? "#fde047" : "#fed7aa");
      }
    }

    // 6. Player character + ground shadow
    g.save();
    g.fillStyle = "rgba(0, 0, 0, 0.5)";
    g.beginPath();
    g.ellipse(playerPos.x, playerPos.y + 28, 24, 9, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();

    g.save();
    // 필드와 동일: 90ms 프레임 틱 · 같은 직업 스프라이트 함수
    const pUrl = (typeof getPlayerAnimUrl === "function" ? getPlayerAnimUrl(playerPos.anim, Math.floor(now / 90)) : null)
      || (typeof getPlayerSpriteUrl === "function" ? getPlayerSpriteUrl() : null);
    const pImg = pUrl ? loadImg(pUrl) : null;
    if (now < playerPos.hurtUntil) g.filter = "brightness(1.8) sepia(1) hue-rotate(-50deg)";
    g.translate(playerPos.x, playerPos.y);
    g.scale(playerPos.facing, 1);
    if (playerPos.anim === "idle") {
      // 필드의 대기 숨쉬기(alive-breathe)와 같은 미세한 상하 호흡
      const br = 1 + Math.sin(now * 0.0042) * 0.022;
      g.translate(0, 32);
      g.scale(1 / Math.sqrt(br), br);
      g.translate(0, -32);
    }
    if (pImg?.complete && pImg.naturalWidth > 0) {
      g.drawImage(pImg, -38, -44, 76, 76);
    } else {
      g.fillStyle = "#fde047";
      g.beginPath(); g.arc(0, 0, 18, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    drawLabel(g, playerPos.x, playerPos.y - 48, `${state.player?.charName || "영주"} · LV.${state.player?.level || 1}`, "#fef08a");

    // 7. FX rings, ambient embers, Fireworks celebration & floating text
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
    if (fireworks.length) {
      g.save();
      g.globalCompositeOperation = "lighter";
      for (const fw of fireworks) {
        const a = Math.max(0, Math.min(1, fw.life));
        if (fw.trail.length > 1) {
          g.strokeStyle = fw.color;
          g.globalAlpha = a * 0.45;
          g.lineWidth = fw.sz * 0.7;
          g.beginPath();
          g.moveTo(fw.trail[0].x, fw.trail[0].y);
          for (let i = 1; i < fw.trail.length; i++) g.lineTo(fw.trail[i].x, fw.trail[i].y);
          g.stroke();
        }
        g.globalAlpha = a;
        g.fillStyle = fw.color;
        g.beginPath(); g.arc(fw.x, fw.y, fw.sz, 0, Math.PI * 2); g.fill();
      }
      g.restore();
    }
    if (fireworkBanner && now < fireworkBanner.until) {
      const t = (now - fireworkBanner.started) / 1000;
      const fade = Math.min(1, (fireworkBanner.until - now) / 600);
      const sc = 1 + Math.sin(t * 7) * 0.04;
      g.save();
      g.translate(ROOM_W / 2, 235);
      g.scale(sc, sc);
      g.globalAlpha = fade;
      g.font = "900 34px 'Noto Sans KR', sans-serif";
      g.textAlign = "center";
      g.lineWidth = 7;
      g.strokeStyle = "rgba(15, 6, 4, 0.9)";
      g.strokeText(fireworkBanner.text, 0, 0);
      g.fillStyle = "#fde047";
      g.fillText(fireworkBanner.text, 0, 0);
      g.restore();
    }
    drawAmbientEmbers(g, now, frameDt, cfg);
    for (const ft of floatTexts) {
      g.globalAlpha = Math.max(0, ft.life);
      drawLabel(g, ft.x, ft.y, ft.text, ft.color);
    }
    g.globalAlpha = 1;
    g.restore();
  }

  // 🕯️ 동적 조명 (반해상도 라이트맵: 어둠을 깔고 광원 자리만 지움)
  function drawLairLighting(g, now, rMeta, cfg) {
    const lc = lightCanvas;
    const lg = lc.getContext("2d");
    const k = 0.5;
    const zone = cfg?.zone || 0;
    const dark = [0.26, 0.42, 0.5, 0.58][zone] ?? 0.45;
    lg.globalCompositeOperation = "source-over";
    lg.clearRect(0, 0, lc.width, lc.height);
    lg.fillStyle = `rgba(14, 5, 3, ${dark})`;
    lg.fillRect(0, 0, lc.width, lc.height);
    lg.globalCompositeOperation = "destination-out";
    const hole = (x, y, r, a) => {
      const gr = lg.createRadialGradient(x * k, y * k, 0, x * k, y * k, r * k);
      gr.addColorStop(0, `rgba(0,0,0,${a})`);
      gr.addColorStop(0.55, `rgba(0,0,0,${a * 0.6})`);
      gr.addColorStop(1, "rgba(0,0,0,0)");
      lg.fillStyle = gr;
      lg.beginPath(); lg.arc(x * k, y * k, r * k, 0, Math.PI * 2); lg.fill();
    };
    const flick = 0.93 + 0.07 * Math.sin(now * 0.013) * Math.sin(now * 0.0071);
    hole(playerPos.x, playerPos.y - 10, 255 * flick, 1);
    for (const pl of rMeta.pools || []) hole(pl.x, pl.y, Math.max(pl.rx, pl.ry) * 2.2 + 50, 0.9);
    for (const cr of rMeta.crystals || []) hole(cr.x, cr.y, cr.r * 4 + 20, 0.75);
    for (const f of rMeta.falls || []) hole(f.x, (f.y1 + f.y2) / 2, 95, 0.75);
    for (const m of monsters) if (!m.dead && getDungeon3dKind(m.q3dKey)) hole(m.x, m.y, 120, 0.65);
    if (currentFloor > 0) hole(ROOM_W / 2, 360, 140 + 10 * Math.sin(now * 0.002), 0.55);
    else { hole(185, 345, 150, 0.7); hole(1015, 345, 150, 0.7); hole(ROOM_W / 2, 140, 150, 0.6); }
    g.drawImage(lc, 0, 0, ROOM_W, ROOM_H);

    // 용암 위 열기 일렁임 (얇은 빛의 물결)
    g.save();
    g.globalCompositeOperation = "lighter";
    for (let i = 0; i < (rMeta.pools || []).length; i++) {
      const pl = rMeta.pools[i];
      for (let j = 0; j < 3; j++) {
        const yy = pl.y - pl.ry - 8 - j * 12 - ((now * 0.02 + j * 9 + i * 5) % 30);
        const a = 0.09 * (1 - j / 3);
        g.strokeStyle = `rgba(255, 190, 110, ${a})`;
        g.lineWidth = 2;
        g.beginPath();
        for (let x = -pl.rx; x <= pl.rx; x += 6) {
          const y = yy + Math.sin((x + now * 0.09 + j * 40) * 0.08) * 2.4;
          if (x === -pl.rx) g.moveTo(pl.x + x, y); else g.lineTo(pl.x + x, y);
        }
        g.stroke();
      }
    }
    g.restore();
  }

  // 🔥 떠오르는 불티와 재 (구역이 깊을수록 많이)
  function drawAmbientEmbers(g, now, dt, cfg) {
    const target = [26, 40, 60, 90][cfg?.zone || 0] ?? 40;
    while (ambientEmbers.length < target) {
      const hot = Math.random() < 0.7;
      ambientEmbers.push({
        x: Math.random() * ROOM_W, y: ROOM_H + Math.random() * 60,
        vx: (Math.random() - 0.5) * 14, vy: -(22 + Math.random() * 46),
        sz: hot ? 1.2 + Math.random() * 2.2 : 1.6 + Math.random() * 2.6,
        hot, life: 0, max: 5 + Math.random() * 7, ph: Math.random() * 6.28
      });
    }
    g.save();
    for (let i = ambientEmbers.length - 1; i >= 0; i--) {
      const e = ambientEmbers[i];
      e.life += dt;
      e.x += (e.vx + Math.sin(now * 0.0015 + e.ph) * 10) * dt;
      e.y += e.vy * dt;
      if (e.life > e.max || e.y < -20) { ambientEmbers.splice(i, 1); continue; }
      const f = e.life / e.max;
      const a = Math.min(1, e.life * 2) * (1 - f);
      if (e.hot) {
        g.globalCompositeOperation = "lighter";
        const fl = 0.6 + 0.4 * Math.sin(now * 0.02 + e.ph);
        g.fillStyle = `rgba(255, ${150 + Math.round(70 * fl)}, 60, ${a * 0.9})`;
        g.beginPath(); g.arc(e.x, e.y, e.sz, 0, Math.PI * 2); g.fill();
        g.fillStyle = `rgba(255, 120, 40, ${a * 0.18})`;
        g.beginPath(); g.arc(e.x, e.y, e.sz * 3.2, 0, Math.PI * 2); g.fill();
      } else {
        g.globalCompositeOperation = "source-over";
        g.fillStyle = `rgba(120, 110, 104, ${a * 0.45})`;
        g.beginPath(); g.arc(e.x, e.y, e.sz, 0, Math.PI * 2); g.fill();
      }
    }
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
