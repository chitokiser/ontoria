// PRISON ABYSS (프리즌 어비스) — 독립 실내 던전 엔진 v4 (v0.368 · 필드 완전 동기화)
// ESCAPE THE DUNGEON. DEFEAT THE BOSS. CLAIM THE POT.
// - 위치: Iceland · Henry5 영주의 프리즌어비스 영지 (15:14728:8489) · 입구 반경 100m 이동 제한
// - 몬스터 티어 필드 동기화: 1F = T1, 2F = T2 (NF = TN · MONSTER_TEMPLATES 기준 스탯/방어/경험치/티어 배지)
// - 보물상자·금화·마정석·물약·강화서·장비 필드 완전 동기화 (creditGp + syncProfileToSupabase 마정석 클라우드 동기화)
// - 스킬 효과·버프(_skillBuff)·정탄·마법력·사운드·VFX 필드 완전 동기화 + 무료 CC BY 3.0 던전 오브젝트 에셋 적용

import { createShuffledDeck, evaluateBestHand, compareHands, cardHtml } from "./poker-eval.js?v=0.360";
import { createDungeon3dSprites, getDungeon3dKind, SPRITE_FOOT_FRAC, SPRITE_HEIGHT_FRAC } from "./dungeon-3d-sprites.js?v=0.542";

export const FROZEN_ABYSS_LANDMARK = Object.freeze({
  id: "frozen_abyss",
  region: "Iceland",
  ownerName: "Henry5",
  cityName: "프리즌어비스",
  tileKey: "15:14728:8489",
  name: "Prison Abyss",
  nameKo: "프리즌 어비스",
  entranceName: "Abyss Gate",
  // Henry5 프리즌어비스 영지(15:14728:8489) 내 중앙 캐슬과 겹치지 않도록 북동쪽 약 206m 지점에 배치
  lat: 65.17735,
  lng: -18.18460,
  gateRadiusM: 100,
  maxFloor: 12,
  towerImg: "../assets/images/worldmap/dungeons/frozen_abyss_tower.png"
});

const JACKPOT_STORAGE_KEY = "onetoria_prison_abyss_jackpot_v1";

// 무료 CC BY 3.0 던전 오브젝트 에셋 (Game-icons.net) + 필드 보물상자/아이템 스프라이트
const ABYSS_IMG_ROOT = "../assets/images/worldmap/dungeons/abyss/";
const ABYSS_PROP_SPRITES = {
  ice_pillar:     `${ABYSS_IMG_ROOT}ice_pillar.svg`,
  frozen_altar:   `${ABYSS_IMG_ROOT}frozen_altar.svg`,
  abyss_portal:   `${ABYSS_IMG_ROOT}abyss_portal.svg`,
  blue_brazier:   `${ABYSS_IMG_ROOT}blue_brazier.svg`,
  prison_cage:    `${ABYSS_IMG_ROOT}prison_cage.svg`,
  ice_statue:     `${ABYSS_IMG_ROOT}ice_statue.svg`,
  hanging_chains: `${ABYSS_IMG_ROOT}hanging_chains.svg`,
  frost_trap:     `${ABYSS_IMG_ROOT}frost_trap.svg`,
  frozen_skull:   `${ABYSS_IMG_ROOT}frozen_skull.svg`,
  gothic_gate:    `${ABYSS_IMG_ROOT}gothic_gate.svg`,
  abyss_merchant: "../assets/images/worldmap/abyss_merchant_ice.png"
};

const ABYSS_ROOM_BGS = {
  east: "../assets/images/worldmap/abyss_rooms/room_ice_east.jpg?v=0.494",
  west: "../assets/images/worldmap/abyss_rooms/room_ice_west.jpg?v=0.494",
  all:  "../assets/images/worldmap/abyss_rooms/room_ice_all.jpg?v=0.494"
};
// 🏰 층별 방 디자인 (v0.538): 1F는 위 얼음방 3종, 2F~10F는 층마다 다른 테마 방, 11F는 9번, 12F(최상층)는 옥좌방(8번)
const ABYSS_FLOOR_ROOM_FILE = { 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, 10: 10, 11: 9, 12: 8 };
// 방 그림 번호별 중앙 마법진 빛 색 [중심, 가장자리] (RGB)
const ABYSS_ROOM_GLOW = {
  2: [[224, 242, 254], [56, 189, 248]], 3: [[233, 213, 255], [139, 92, 246]], 4: [[204, 251, 241], [45, 212, 191]],
  5: [[220, 252, 231], [74, 222, 128]], 6: [[237, 233, 254], [167, 139, 250]], 7: [[236, 252, 203], [163, 230, 53]],
  8: [[243, 232, 255], [168, 85, 247]], 9: [[237, 233, 254], [139, 92, 246]], 10: [[243, 232, 255], [192, 132, 252]]
};
function abyssFloorRoomBg(floor) {
  const n = ABYSS_FLOOR_ROOM_FILE[floor];
  return n ? `../assets/images/worldmap/abyss_rooms/room_floor_${String(n).padStart(2, "0")}.webp?v=0.538` : null;
}

const FIELD_CHEST_FRAMES = Array.from({ length: 8 }, (_, i) => `../assets/images/worldmap/treasure/chest_00${i}.png`);
const FIELD_ITEM_ROOT = "../assets/images/worldmap/item/";
const FIELD_ITEM_SPRITES = {
  gold:          `${FIELD_ITEM_ROOT}coins.png`,
  magicStone:    `${FIELD_ITEM_ROOT}gem.png`,
  hpPotion:      `${FIELD_ITEM_ROOT}hp.png`,
  mpPotion:      `${FIELD_ITEM_ROOT}mp.png`,
  weaponScroll:  `${FIELD_ITEM_ROOT}scroll.png`,
  armorScroll:   `${FIELD_ITEM_ROOT}scroll.png`,
  protectScroll: `${FIELD_ITEM_ROOT}scroll.png`,
  weapon:        `${FIELD_ITEM_ROOT}sword.png`,
  armor:         `${FIELD_ITEM_ROOT}armor.png`,
  helmet:        `${FIELD_ITEM_ROOT}helmets.png`,
  shield:        `${FIELD_ITEM_ROOT}shield.png`,
  ring:          `${FIELD_ITEM_ROOT}rings.PNG`,
  boots:         `${FIELD_ITEM_ROOT}boots.png`,
  gear:          `${FIELD_ITEM_ROOT}box.png`,
  iceCrystal:    `${ABYSS_IMG_ROOT}ice_pillar.svg`,
  frozenSoul:    `${ABYSS_IMG_ROOT}frozen_altar.svg`,
  abyssHeart:    `${ABYSS_IMG_ROOT}abyss_portal.svg`
};

const MONSTER_SPRITES = {
  yeti:          { dir: "q3d/frost_giant",   size: 86 },
  yeti_lord:     { dir: "q3d/frost_giant",   size: 120 },
  wolf:          { dir: "q3d/dire_wolf",     size: 72 },
  wisp:          { dir: "q3d/frost_wisp",    size: 68 },
  golem:         { dir: "q3d/crystal_golem", size: 88 },
  skeleton:      { dir: "q3d/skeleton",      size: 74 },
  knight:        { dir: "q3d/abyss_knight",  size: 94 },
  boss:          { dir: "q3d/wraith_knight", size: 126 },
  // 3D GLB 고티어 몬스터 (로드 전 2D 폴백 경로 포함)
  gnoll_knight:  { dir: "q3d/skeleton",      size: 92,  is3d: true },
  light_monster: { dir: "q3d/frost_wisp",    size: 98,  is3d: true },
  ogre_lord:     { dir: "q3d/frost_giant",   size: 108, is3d: true },
  chimera:       { dir: "q3d/crystal_golem", size: 112, is3d: true },
  storm_giant:   { dir: "q3d/abyss_knight",  size: 112, is3d: true },
  solus_knight:  { dir: "q3d/wraith_knight", size: 118, is3d: true },
  alkonost_claw: { dir: "q3d/wraith_knight", size: 122, is3d: true },
  ice_golem:     { dir: "q3d/crystal_golem", size: 130, is3d: true },
  ice_elemental: { dir: "q3d/frost_giant",   size: 136, is3d: true },
  ice_king:      { dir: "q3d/wraith_knight", size: 146, is3d: true },
  icy_dragon:    { dir: "q3d/bone_drake",    size: 140, is3d: true },
  frostbear:     { dir: "q3d/frost_giant",   size: 102, is3d: true }
};

// 📏 v0.542 몬스터 크기 정규화: 유저 캐릭터 실제 키(이미지 62px × 캐릭터 비율 0.68 ≈ 42px)를 1.0으로
//   소형 0.6~0.8 · 일반 0.9~1.2 · 정예/대형 1.4~1.8 · 보스 2.0~2.5 (엔티티 비례 가이드)
const ABYSS_PLAYER_VIS_H = 42;
const ABYSS_SPRITE_VIS_FRAC = 0.75;   // 2D q3d 프레임 안에서 몬스터가 차지하는 높이 비율(실측 0.70~0.84)
const ABYSS_MON_REL = {
  wolf: 0.85, wisp: 0.8, skeleton: 1.0, yeti: 1.2, golem: 1.4, knight: 1.15,
  frostbear: 1.2, gnoll_knight: 1.1, light_monster: 1.0, ogre_lord: 1.5, chimera: 1.45, storm_giant: 1.3,
  solus_knight: 1.15, alkonost_claw: 1.2, ice_golem: 1.5, ice_elemental: 1.35, ice_king: 1.6, icy_dragon: 1.6
};
function abyssMonVisH(m) {
  if (m.isBoss || m.kind === "boss" || m.kind === "yeti_lord") return ABYSS_PLAYER_VIS_H * 2.3;
  let rel = ABYSS_MON_REL[m.kind] || 1.1;
  if (m.rank === "elite") rel *= 1.2;
  else if (m.rank === "danger") rel *= 1.3;
  return ABYSS_PLAYER_VIS_H * Math.min(1.8, rel);
}

// 몬스터 종족별 HP/보상 배율 (공격력·방어력은 필드 T1~T14 티어와 동기화!)
const ARCHETYPE_MULT = {
  wolf:          { hp: 0.90, pot: 1.0,  exp: 0.95 },
  wisp:          { hp: 0.92, pot: 1.1,  exp: 1.05 },
  skeleton:      { hp: 0.96, pot: 1.0,  exp: 1.0  },
  yeti:          { hp: 1.06, pot: 1.2,  exp: 1.1  },
  golem:         { hp: 1.12, pot: 1.3,  exp: 1.18 },
  knight:        { hp: 1.35, pot: 1.8,  exp: 1.5  },
  gnoll_knight:  { hp: 1.18, pot: 1.45, exp: 1.28 },
  light_monster: { hp: 1.25, pot: 1.65, exp: 1.42 },
  ogre_lord:     { hp: 1.38, pot: 1.95, exp: 1.60 },
  chimera:       { hp: 1.44, pot: 2.15, exp: 1.72 },
  storm_giant:   { hp: 1.52, pot: 2.40, exp: 1.88 },
  solus_knight:  { hp: 1.65, pot: 2.80, exp: 2.10 },
  alkonost_claw: { hp: 1.72, pot: 3.10, exp: 2.25 },
  ice_golem:     { hp: 2.25, pot: 4.80, exp: 3.80 },
  ice_elemental: { hp: 2.40, pot: 5.80, exp: 4.50 },
  ice_king:      { hp: 2.85, pot: 7.50, exp: 6.00 },
  icy_dragon:    { hp: 2.50, pot: 6.20, exp: 4.90 },
  frostbear:     { hp: 1.24, pot: 1.55, exp: 1.35 },
  yeti_lord:     { hp: 2.20, pot: 4.5,  exp: 3.5  },
  boss:          { hp: 2.25, pot: 5.2,  exp: 4.0  }
};

// 1F~12F 층별 몬스터 진화 로스터 (층이 올라갈수록 일반/정예/위험방 몬스터의 종족·3D 모델·티어가 단계적으로 상승!)
const FLOOR_MONSTER_POOLS = {
  1:  { normal: [["skeleton", "서리 해골 병사"], ["wolf", "설원 서리 늑대"], ["yeti", "설원 예티"]], elite: ["golem", "빙결 수정 골렘"], danger: ["knight", "서리 기사단장"] },
  2:  { normal: [["wolf", "설원 서리 늑대"], ["yeti", "설원 예티"], ["golem", "빙결 수정 골렘"]], elite: ["wisp", "블리자드 정령"], danger: ["knight", "서리 기사단장"] },
  3:  { normal: [["frostbear", "흑빙 프로스트베어"], ["gnoll_knight", "서리 놀 기사"], ["golem", "빙결 수정 골렘"]], elite: ["frostbear", "광폭 흑빙 프로스트베어"], danger: ["knight", "서리 기사단장"] },
  4:  { normal: [["frostbear", "혹한 흑빙 프로스트베어"], ["gnoll_knight", "서리 놀 기사"], ["golem", "빙정 수호 골렘"]], elite: ["knight", "서리 폭풍 기사"], danger: ["frostbear", "빙벽 흑빙 프로스트베어"] },
  5:  { normal: [["frostbear", "암흑 흑빙 프로스트베어"], ["knight", "서리 폭풍 기사"], ["gnoll_knight", "암흑 놀 기사"]], elite: ["frostbear", "광란의 흑빙 베어"], danger: ["light_monster", "얼어붙은 빛의 망령"] },
  6:  { normal: [["light_monster", "얼어붙은 빛의 망령"], ["frostbear", "동결 감옥 흑빙 베어"], ["knight", "동결 감옥 간수"]], elite: ["light_monster", "심연 광휘 망령"], danger: ["ogre_lord", "서리 오우거 로드"] },
  7:  { normal: [["light_monster", "고대 룬 망령"], ["ogre_lord", "서리 오우거 로드"], ["frostbear", "룬 각인 흑빙 베어"]], elite: ["ogre_lord", "룬 각인 오우거"], danger: ["chimera", "빙결 키메라"] },
  8:  { normal: [["ogre_lord", "자수정 오우거 로드"], ["chimera", "빙결 키메라"], ["frostbear", "자수정 흑빙 베어"]], elite: ["chimera", "쌍두 서리 키메라"], danger: ["storm_giant", "심연 해골 기사"] },
  9:  { normal: [["chimera", "칠흑 빙결 키메라"], ["storm_giant", "심연 해골 기사"], ["frostbear", "칠흑 흑빙 프로스트베어"]], elite: ["storm_giant", "혹한 해골 군단장"], danger: ["solus_knight", "심연 기사단장"] },
  10: { normal: [["storm_giant", "절대 지배 해골 기사"], ["solus_knight", "심연 기사단장"], ["frostbear", "심연 흑빙 프로스트베어"]], elite: ["solus_knight", "빙결 흑기사단장"], danger: ["icy_dragon", "혹한 아이스 드래곤"] },
  11: { normal: [["solus_knight", "영겁의 심연 기사"], ["alkonost_claw", "폭풍발톱 알코노스트"], ["frostbear", "영겁의 흑빙 베어"]], elite: ["icy_dragon", "서리 비룡"], danger: ["icy_dragon", "절대영도 아이스 드래곤"] },
  12: { normal: [["solus_knight", "아이스 킹 친위기사"], ["icy_dragon", "왕좌의 아이스 드래곤"], ["frostbear", "왕좌의 흑빙 프로스트베어"]], elite: ["icy_dragon", "심연의 빙결룡"], danger: ["ice_elemental", "왕좌 수호 빙결 대정령"] }
};

// 1F~12F (T1~T14) 층별 비주얼 테마 & 보스 정의 (고층 보스는 3D GLB 보스로 진화!)
const FLOOR_BOSS_DEFS = {
  1:  { kind: "yeti_lord",     name: "고대 설원 예티 군주 (1F 보스)" },
  2:  { kind: "boss",          name: "빙결의 감시자 (2F 보스)" },
  3:  { kind: "gnoll_knight",  name: "수정 빙하 놀 대장군 (3F 보스)" },
  4:  { kind: "ice_golem",     name: "서리 빙결 골렘 군주 (4F T5 보스)" },
  5:  { kind: "ice_golem",     name: "혹한의 수정 골렘 대장군 (5F T6 보스)" },
  6:  { kind: "ice_golem",     name: "동결 감옥 빙결 거신 (6F T7 보스)" },
  7:  { kind: "ice_golem",     name: "고대 룬 아이스 골렘 (7F T8 보스)" },
  8:  { kind: "ice_golem",     name: "자수정 빙결 골렘 로드 (8F T9 보스)" },
  9:  { kind: "ice_elemental", name: "칠흑의 빙결 정령왕 (9F T10 보스)" },
  10: { kind: "ice_elemental", name: "심연 빙결 대정령 군주 (10F T11 보스)" },
  11: { kind: "icy_dragon",    name: "절대 영도의 아이스 드래곤 (11F T12 보스)" },
  12: { kind: "ice_king",      name: "아이스 킹 · 절대 영도의 군주 (12F T14 최종 보스)" }
};

const FLOOR_BAND_PALETTES = [
  // 1~2F: 청회색 · 차가운 고성
  { bg: "#09121e", floorBase: "#162334", floorAlt: "#1c2c40", wallTop: "#2f4157", wallFace: "#1c2a3c", wallEdge: "#60a5fa", mood: "청회색 · 차가운 고성" },
  // 3~4F: 아이스 블루 · 수정과 빙하
  { bg: "#071426", floorBase: "#12263f", floorAlt: "#183354", wallTop: "#2a4768", wallFace: "#162d48", wallEdge: "#7dd3fc", mood: "아이스 블루 · 수정과 빙하" },
  // 5~6F: 다크 블루 · 위험과 공포
  { bg: "#050b18", floorBase: "#0d1b33", floorAlt: "#132544", wallTop: "#1e3256", wallFace: "#0f1e38", wallEdge: "#3b82f6", mood: "다크 블루 · 위험과 공포" },
  // 7~8F: 보라색 + 블루 · 고대 마법
  { bg: "#0c081c", floorBase: "#1a1438", floorAlt: "#231b4a", wallTop: "#362869", wallFace: "#1f1742", wallEdge: "#a78bfa", mood: "보라+블루 · 고대 마법" },
  // 9~10F: 블랙 + 빙청색 · 심연과 절대 지배
  { bg: "#03060c", floorBase: "#0a1320", floorAlt: "#0f1c2e", wallTop: "#1a2f45", wallFace: "#0d1826", wallEdge: "#22d3ee", mood: "블랙+빙청 · 심연과 지배" },
  // 11~12F: 칠흑 + 크림슨 빙청 · 절대 영도의 왕좌
  { bg: "#07030b", floorBase: "#150c1f", floorAlt: "#1e112c", wallTop: "#38183c", wallFace: "#1b0d24", wallEdge: "#f43f5e", mood: "심연 크림슨 · 절대 영도" }
];

const FLOOR_TITLES = [
  "", "얼어붙은 대미궁", "빙결의 대성당", "수정 빙하 회랑", "푸른 빙벽 요새",
  "심연의 암흑 회랑", "공포의 동결 감옥", "고대 룬 마법 회랑", "자수정 성소 심층",
  "칠흑의 심연 전초", "절대 지배의 회랑", "영겁의 빙결 지옥", "아이스 킹의 심연 왕좌"
];

// v0.508: 층 → 필드 스탯 티어 (필드 기준 Lv.40 = T8 → 1F부터 Lv.40 이상이 원활하게)
// 1~2F T8 · 3~4F T9 · 5~6F T10 · 7~8F T11 · 9F T12 · 10F T13 · 11~12F T14 (보스는 +1, 최대 T14)
export function abyssFloorTier(fl) {
  const f = Math.min(12, Math.max(1, Math.round(Number(fl) || 1)));
  return Math.min(14, f <= 8 ? 7 + Math.ceil(f / 2) : f + 3);
}
export const ABYSS_RECOMMENDED_LEVEL = 40;

const FLOOR_THEMES = {};
for (let fl = 1; fl <= 12; fl++) {
  const pal = FLOOR_BAND_PALETTES[Math.min(FLOOR_BAND_PALETTES.length - 1, Math.floor((fl - 1) / 2))];
  FLOOR_THEMES[fl] = {
    floor: fl,
    tier: fl,
    code: `${fl}F`,
    tierCode: `T${abyssFloorTier(fl)}`,
    title: FLOOR_TITLES[fl] || `${fl}F 심연 구역`,
    subtitle: `T${abyssFloorTier(fl)} · ${pal.mood} (10구역 + 보스방)`,
    ...pal,
    roomW: fl >= 7 ? 1140 : fl >= 3 ? 1120 : 1080,
    roomH: fl >= 7 ? 780 : fl >= 3 ? 760 : 740
  };
}

// 필드 MONSTER_TEMPLATES에서 해당 티어(T1~T14)의 정확한 평균 스탯(HP·ATK·DEF·EXP·Gold)을 동적 추출
function getFieldTierBaseline(tier, templates) {
  const t = Math.min(14, Math.max(1, Math.round(Number(tier) || 1)));
  if (templates && typeof templates === "object") {
    const allTier = Object.values(templates).filter((m) => m && Number(m.tier) === t);
    const nonBoss = allTier.filter((m) => !m.isBoss);
    const list = nonBoss.length > 0 ? nonBoss : allTier;
    if (list.length > 0) {
      const avg = (k) => Math.round(list.reduce((s, x) => s + (Number(x[k]) || 0), 0) / list.length);
      return { tier: t, hp: avg("hp"), atk: avg("atk"), def: avg("def"), exp: avg("exp"), gp: avg("gp"), gold: avg("gold") };
    }
    // T13·T14처럼 템플릿 최고 티어를 초과하는 고층 보스/위험방은 최고 티어 기준 지수 스케일링
    if (t > 12) {
      const base12 = getFieldTierBaseline(12, templates);
      const diff = t - 12;
      return {
        tier: t,
        hp: Math.round(base12.hp * Math.pow(1.34, diff)),
        atk: Math.round(base12.atk * Math.pow(1.24, diff)),
        def: Math.round(base12.def * Math.pow(1.22, diff)),
        exp: Math.round(base12.exp * Math.pow(1.32, diff)),
        gp: Math.round((base12.gp || 460) * Math.pow(1.28, diff)),
        gold: Math.round((base12.gold || 3700) * Math.pow(1.30, diff))
      };
    }
  }
  const FALLBACK = [
    null,
    { hp: 5136, atk: 305, def: 80, exp: 155, gp: 14, gold: 100 },
    { hp: 10448, atk: 490, def: 152, exp: 247, gp: 22, gold: 170 },
    { hp: 19400, atk: 766, def: 268, exp: 360, gp: 32, gold: 255 },
    { hp: 31800, atk: 1100, def: 409, exp: 510, gp: 46, gold: 370 },
    { hp: 50250, atk: 1540, def: 584, exp: 700, gp: 65, gold: 520 },
    { hp: 77600, atk: 2138, def: 823, exp: 920, gp: 88, gold: 700 },
    { hp: 118500, atk: 2868, def: 1123, exp: 1200, gp: 118, gold: 940 },
    { hp: 172800, atk: 3742, def: 1498, exp: 1520, gp: 155, gold: 1240 },
    { hp: 251571, atk: 4817, def: 1971, exp: 1900, gp: 198, gold: 1580 },
    { hp: 332400, atk: 5726, def: 2380, exp: 2350, gp: 245, gold: 1960 },
    { hp: 474000, atk: 7174, def: 3016, exp: 3200, gp: 330, gold: 2650 },
    { hp: 636750, atk: 8780, def: 3698, exp: 4500, gp: 460, gold: 3700 },
    { hp: 853245, atk: 10887, def: 4512, exp: 5940, gp: 589, gold: 4810 },
    { hp: 1143348, atk: 13500, def: 5504, exp: 7840, gp: 754, gold: 6253 }
  ];
  return { tier: t, ...(FALLBACK[t] || FALLBACK[1]) };
}

function loadJackpot() {
  try {
    const v = Number(localStorage.getItem(JACKPOT_STORAGE_KEY));
    return Number.isFinite(v) && v >= 5000 ? Math.floor(v) : 25000;
  } catch (_) { return 25000; }
}
function saveJackpot(val) {
  try { localStorage.setItem(JACKPOT_STORAGE_KEY, String(Math.max(5000, Math.floor(val)))); } catch (_) {}
}

function emptyLootVault() {
  return {
    iceCrystal: 0, frozenSoul: 0, abyssHeart: 0,
    magicStone: 0, hpPotion: 0, mpPotion: 0,
    weaponScroll: 0, armorScroll: 0, protectScroll: 0,
    gears: []
  };
}
function mergeLootVaults(a, b) {
  return {
    iceCrystal:    (a.iceCrystal || 0) + (b.iceCrystal || 0),
    frozenSoul:    (a.frozenSoul || 0) + (b.frozenSoul || 0),
    abyssHeart:    (a.abyssHeart || 0) + (b.abyssHeart || 0),
    magicStone:    (a.magicStone || 0) + (b.magicStone || 0),
    hpPotion:      (a.hpPotion || 0) + (b.hpPotion || 0),
    mpPotion:      (a.mpPotion || 0) + (b.mpPotion || 0),
    weaponScroll:  (a.weaponScroll || 0) + (b.weaponScroll || 0),
    armorScroll:   (a.armorScroll || 0) + (b.armorScroll || 0),
    protectScroll: (a.protectScroll || 0) + (b.protectScroll || 0),
    gears: [...(a.gears || []), ...(b.gears || [])]
  };
}
function halfLootVault(v) {
  const gears = v.gears || [];
  return {
    iceCrystal:    Math.ceil((v.iceCrystal || 0) * 0.5),
    frozenSoul:    Math.ceil((v.frozenSoul || 0) * 0.5),
    abyssHeart:    Math.ceil((v.abyssHeart || 0) * 0.5),
    magicStone:    Math.ceil((v.magicStone || 0) * 0.5),
    hpPotion:      Math.ceil((v.hpPotion || 0) * 0.5),
    mpPotion:      Math.ceil((v.mpPotion || 0) * 0.5),
    weaponScroll:  Math.ceil((v.weaponScroll || 0) * 0.5),
    armorScroll:   Math.ceil((v.armorScroll || 0) * 0.5),
    protectScroll: Math.ceil((v.protectScroll || 0) * 0.5),
    gears: gears.slice(0, Math.ceil(gears.length * 0.5))
  };
}
function formatLootVaultText(v) {
  const parts = [];
  if (v.magicStone) parts.push(`💎마정석 ${v.magicStone}`);
  if (v.hpPotion) parts.push(`❤️물약 ${v.hpPotion}`);
  if (v.mpPotion) parts.push(`💙MP ${v.mpPotion}`);
  const scr = (v.weaponScroll || 0) + (v.armorScroll || 0) + (v.protectScroll || 0);
  if (scr) parts.push(`📜주문서 ${scr}`);
  if (v.gears?.length) parts.push(`🎒장비 ${v.gears.length}`);
  if (v.iceCrystal) parts.push(`❄️IC ${v.iceCrystal}`);
  if (v.frozenSoul) parts.push(`👻FS ${v.frozenSoul}`);
  if (v.abyssHeart) parts.push(`💜AH ${v.abyssHeart}`);
  return parts.length ? parts.join(" · ") : "없음";
}

function makeMob(id, name, kind, x, y, tierBase, extra = {}) {
  const mult = ARCHETYPE_MULT[kind] || ARCHETYPE_MULT.yeti;
  const maxHp = Math.round(tierBase.hp * mult.hp);
  // 필드 몬스터 티어 시스템(T1~T12)의 공격력·방어력을 100% 동일하게 적용!
  const atk = Math.round(tierBase.atk);
  const def = Math.round(tierBase.def);
  const exp = Math.round(tierBase.exp * mult.exp);
  // 던전 자금풀(Pot): 필드 골드 보상보다 고위험 고보상 배율 적용
  const potGold = Math.round(Math.max(180, (tierBase.gold || 100) * 3.2) * mult.pot);
  return {
    id, name, kind, x, y,
    tier: tierBase.tier,
    hp: maxHp, maxHp,
    atk, def, potGold, exp,
    r: extra.isBoss || kind === "boss" || kind === "yeti_lord" ? 36 : kind === "knight" || kind === "golem" ? 28 : 22,
    speed: kind === "wolf" ? 132 : kind === "wisp" ? 116 : (extra.isBoss || kind === "boss") ? 98 : 88,
    facing: 1, anim: "idle", animUntil: 0,
    dead: false, hitFlash: 0, frozenUntil: 0,
    knockX: 0, knockY: 0,
    lastAtkAt: 0, lastSkillAt: 0, telegraph: null,
    ...extra
  };
}

function createRoomDef(id, gx, gy, name, doors, opts = {}) {
  return {
    id, gx, gy, name, doors,
    pillars: opts.pillars || [
      { x: 260, y: 210, r: 24, kind: "crystal" },
      { x: 820, y: 210, r: 24, kind: "crystal" },
      { x: 260, y: 530, r: 24, kind: "crystal" },
      { x: 820, y: 530, r: 24, kind: "crystal" }
    ],
    decors: opts.decors || [],
    traps: opts.traps || [],
    props: opts.props || [],
    monsters: opts.monsters || [],
    visited: false,
    cleared: opts.cleared || false,
    revealedType: false,
    roomType: opts.roomType || "normal", // "start" | "card" | "danger" | "treasure" | "altar" | "boss"
    cardReward: null,
    tag: opts.tag || ""
  };
}

function buildFloorLabyrinth(floorNum, templates) {
  const floorTier = Math.min(12, Math.max(1, Number(floorNum) || 1)); // 층별 3D 몬스터 로스터 키
  const statTier = abyssFloorTier(floorNum);                          // 실제 스탯 티어 (Lv.40 = 1F)
  const tierBase = getFieldTierBaseline(statTier, templates);
  const dangerTierBase = getFieldTierBaseline(Math.min(14, statTier + 1), templates);
  const bossTierNum = Math.min(14, statTier + 1);
  const bossTierBase = getFieldTierBaseline(bossTierNum, templates);
  const pool = FLOOR_MONSTER_POOLS[floorTier] || FLOOR_MONSTER_POOLS[12];
  const deck = createShuffledDeck();
  const rooms = {};
  const add = (r) => { rooms[r.id] = r; };

  // 입구 전실 (안전) + 10개 탐험 방 + 숨겨진 최종 보스 방 (카드 7장 완성 시 북쪽 문 개방!)
  const fPfx = `f${floorNum}`;
  const tTag = `T${statTier}`;
  add(createRoomDef(`${fPfx}_gate`, 0, 0, `${floorNum}F (${tTag}) Abyss Gate 전실`, { N: `${fPfx}_r1` }, {
    roomType: "start", cleared: true, tag: "start",
    decors: [
      { kind: "blue_brazier", x: 430, y: 120, size: 48, light: true },
      { kind: "blue_brazier", x: 650, y: 120, size: 48, light: true },
      { kind: "ice_statue", x: 150, y: 170, size: 64 },
      { kind: "ice_statue", x: 930, y: 170, size: 64, flip: true },
      { kind: "hanging_chains", x: 150, y: 590, size: 46 },
      { kind: "hanging_chains", x: 930, y: 590, size: 46 }
    ],
    props: [
      { id: `${fPfx}_portal`, kind: "portal", x: 540, y: 615, r: 38, label: "중도 포기 포털 (자금풀→잭팟)" },
      { id: `${fPfx}_merchant`, kind: "merchant", x: 845, y: 370, r: 58, label: "어비스 상인 (특별 장비 교환)" }
    ]
  }));

  const roomSpecs = [
    { key: "r1", gx: 0, gy: -1, name: "얼어붙은 중앙 회랑", doors: { S: `${fPfx}_gate`, W: `${fPfx}_r2`, E: `${fPfx}_r5`, N: `${fPfx}_r8` }, mobs: [["skeleton", "서리 해골 병사"], ["wolf", "설원 서리 늑대"]], decors: [{ kind: "blue_brazier", x: 140, y: 120, size: 46, light: true }, { kind: "blue_brazier", x: 940, y: 120, size: 46, light: true }, { kind: "frozen_skull", x: 160, y: 610, size: 40 }] },
    { key: "r2", gx: -1, gy: -1, name: "설원 예티 소굴", doors: { E: `${fPfx}_r1`, W: `${fPfx}_r3`, N: `${fPfx}_r4` }, mobs: [["yeti", "설원 예티"], ["yeti", "설원 예티"]], decors: [{ kind: "frozen_skull", x: 170, y: 150, size: 44 }, { kind: "frozen_skull", x: 900, y: 580, size: 42 }, { kind: "hanging_chains", x: 920, y: 140, size: 44 }] },
    { key: "r3", gx: -2, gy: -1, name: "버려진 얼음 무기고", doors: { E: `${fPfx}_r2` }, mobs: [["golem", "빙결 수정 골렘"], ["skeleton", "서리 해골 병사"]], chest: true, decors: [{ kind: "prison_cage", x: 155, y: 165, size: 58 }, { kind: "blue_brazier", x: 740, y: 140, size: 46, light: true }, { kind: "hanging_chains", x: 155, y: 575, size: 46 }] },
    { key: "r4", gx: -1, gy: -2, name: "깨진 빙하 회랑", doors: { S: `${fPfx}_r2`, E: `${fPfx}_r8`, N: `${fPfx}_r9` }, traps: [{ x: 540, y: 370, r: 44 }], mobs: [["wisp", "블리자드 정령"], ["yeti", "설원 예티"]], decors: [{ kind: "blue_brazier", x: 150, y: 140, size: 46, light: true }, { kind: "frozen_skull", x: 920, y: 600, size: 42 }] },
    { key: "r5", gx: 1, gy: -1, name: "서리 늑대 사냥터", doors: { W: `${fPfx}_r1`, E: `${fPfx}_r6`, N: `${fPfx}_r7` }, mobs: [["wolf", "설원 서리 늑대"], ["wolf", "설원 서리 늑대"], ["wolf", "설원 서리 늑대"]], decors: [{ kind: "frozen_skull", x: 180, y: 580, size: 44 }, { kind: "frozen_skull", x: 890, y: 160, size: 40 }] },
    { key: "r6", gx: 2, gy: -1, name: "고대 빙결 제단실", doors: { W: `${fPfx}_r5`, N: `${fPfx}_r10` }, altar: true, mobs: [["golem", "빙결 수정 골렘"]], decors: [{ kind: "ice_statue", x: 380, y: 260, size: 62 }, { kind: "ice_statue", x: 700, y: 260, size: 62, flip: true }, { kind: "blue_brazier", x: 380, y: 470, size: 46, light: true }, { kind: "blue_brazier", x: 700, y: 470, size: 46, light: true }] },
    { key: "r7", gx: 1, gy: -2, name: "망령의 서리 묘실", doors: { S: `${fPfx}_r5`, W: `${fPfx}_r8` }, traps: [{ x: 540, y: 290, r: 40 }], mobs: [["wisp", "블리자드 정령"], ["skeleton", "서리 해골 병사"]], decors: [{ kind: "prison_cage", x: 910, y: 170, size: 58 }, { kind: "frozen_skull", x: 170, y: 170, size: 44 }, { kind: "hanging_chains", x: 910, y: 570, size: 46 }] },
    { key: "r8", gx: 0, gy: -2, name: "심연의 교차로", doors: { S: `${fPfx}_r1`, W: `${fPfx}_r4`, E: `${fPfx}_r7`, N: `${fPfx}_boss` }, mobs: [["yeti", "설원 예티"], ["golem", "빙결 수정 골렘"]], decors: [{ kind: "ice_statue", x: 410, y: 115, size: 64 }, { kind: "ice_statue", x: 670, y: 115, size: 64, flip: true }, { kind: "blue_brazier", x: 340, y: 120, size: 46, light: true }, { kind: "blue_brazier", x: 740, y: 120, size: 46, light: true }] },
    { key: "r9", gx: -1, gy: -3, name: "얼어붙은 감옥", doors: { S: `${fPfx}_r4` }, danger: true, mobs: [["knight", "서리 기사단장"], ["yeti", "설원 예티"]], chest: true, decors: [{ kind: "prison_cage", x: 155, y: 160, size: 62 }, { kind: "prison_cage", x: 155, y: 560, size: 62 }, { kind: "hanging_chains", x: 540, y: 120, size: 50 }, { kind: "blue_brazier", x: 920, y: 560, size: 48, light: true }, { kind: "frozen_skull", x: 320, y: 590, size: 42 }] },
    { key: "r10", gx: 2, gy: -2, name: "수정 보물고", doors: { S: `${fPfx}_r6` }, mobs: [["wisp", "블리자드 정령"], ["yeti", "설원 예티"]], chest: true, decors: [{ kind: "blue_brazier", x: 740, y: 145, size: 46, light: true }, { kind: "ice_statue", x: 165, y: 165, size: 62 }, { kind: "hanging_chains", x: 920, y: 565, size: 46 }] }
  ];

  // 10개 방 중 무작위 7개 방에 포커 카드 1장씩 배치!
  const cardIndices = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (let i = cardIndices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cardIndices[i], cardIndices[j]] = [cardIndices[j], cardIndices[i]];
  }
  const cardRoomSet = new Set(cardIndices.slice(0, 7));

  roomSpecs.forEach((sp, idx) => {
    const id = `${fPfx}_${sp.key}`;
    const props = [];
    if (sp.altar) props.push({ id: `${id}_altar`, kind: "altar", x: 540, y: 370, r: 36, usedAt: 0, label: "얼음 제단 (한기 제거 · HP/MP 회복)" });
    if (sp.chest) props.push({
      id: `${id}_chest`, kind: "chest", isDangerChest: Boolean(sp.danger), x: 840, y: 210, r: 28, opened: false, openedAt: 0,
      label: sp.danger ? `위험 방 황금 보물상자 (${tTag})` : `얼음 보물상자 (${tTag})`,
      reward: {
        potGold: Math.round((sp.danger ? 1400 : 750) * (1 + (floorNum - 1) * 0.45)),
        iceCrystal: (sp.danger ? 2 : 1) + Math.floor(floorNum / 3),
        frozenSoul: (sp.danger ? 1 : (floorNum >= 2 ? 1 : 0)) + Math.floor(floorNum / 4),
        abyssHeart: (sp.danger && floorNum >= 3) || floorNum >= 7 ? 1 : 0,
        magicStoneChance: Math.min(0.95, (sp.danger ? 0.5 : 0.25) + (floorNum - 1) * 0.08),
        magicStoneMax: sp.danger && floorNum >= 2 ? Math.min(4, 1 + Math.floor(floorNum / 3)) : (floorNum >= 6 ? 2 : 1),
        hpPotion: sp.danger ? 2 : 1,
        mpPotion: 1,
        scrollChance: Math.min(0.8, (sp.danger ? 0.45 : 0.18) + (floorNum - 1) * 0.05),
        bonusTool: sp.danger ? "clairvoyance" : null
      }
    });
    // 층별 진화 로스터 적용: 일반방=floorTier, 깊은/위험방=floorTier+1(최대 T13)으로 단계 상승!
    const roomTierBase = sp.danger ? dangerTierBase : tierBase;
    const mobs = sp.mobs.map((_, mi) => {
      let pick;
      if (sp.danger && mi === 0) {
        pick = pool.danger;
      } else if ((sp.chest || sp.altar || sp.key === "r8") && mi === 0) {
        pick = pool.elite;
      } else {
        pick = pool.normal[(idx + mi) % pool.normal.length];
      }
      const [kind, nm] = pick;
      const mob = makeMob(`${id}_m${mi}`, nm, kind, 400 + mi * 170, 280 + (mi % 2) * 140, roomTierBase);
      mob.rank = pick === pool.danger ? "danger" : pick === pool.elite ? "elite" : "normal"; // 크기 등급 (v0.542)
      return mob;
    });
    const hasCard = cardRoomSet.has(idx);
    const rm = createRoomDef(id, sp.gx, sp.gy, sp.name, sp.doors, {
      decors: sp.decors || [],
      traps: sp.traps || [],
      props,
      monsters: mobs,
      roomType: sp.danger ? "danger" : sp.altar ? "altar" : sp.chest ? "treasure" : "normal",
      tag: hasCard ? "card" : sp.danger ? "danger" : sp.altar ? "altar" : sp.chest ? "treasure" : ""
    });
    if (hasCard) rm.cardReward = deck.pop();
    add(rm);
  });

  // 최종 보스 방 (카드 7장 수집 전까지 잠김!) — 층 보스는 층 기본 티어보다 +1~+2 상위 티어 적용!
  const bDef = FLOOR_BOSS_DEFS[floorNum] || { kind: "boss", name: `심연 수호자 (${floorNum}F 보스)` };
  const bossName = String(bDef.name).replace(/T\d+/, `T${bossTierNum}`);
  const bossMob = makeMob(`${fPfx}_boss_m`, bossName, bDef.kind, 550, 310, bossTierBase, { isBoss: true });

  add(createRoomDef(`${fPfx}_boss`, 0, -3, `${floorNum}F (${tTag}) 최종 보스 성소`, { S: `${fPfx}_r8` }, {
    roomType: "boss", tag: "boss",
    decors: [
      { kind: "ice_statue", x: 180, y: 170, size: 74 },
      { kind: "ice_statue", x: 900, y: 170, size: 74, flip: true },
      { kind: "blue_brazier", x: 350, y: 140, size: 52, light: true },
      { kind: "blue_brazier", x: 730, y: 140, size: 52, light: true },
      { kind: "prison_cage", x: 170, y: 560, size: 64 },
      { kind: "prison_cage", x: 910, y: 560, size: 64 },
      { kind: "frozen_skull", x: 350, y: 580, size: 46 },
      { kind: "frozen_skull", x: 730, y: 580, size: 46 }
    ],
    monsters: [bossMob]
  }));

  // 텍사스 홀덤: 보스 전용 비공개 홀카드 2장 (나머지 5장은 플레이어가 3~7번째로 찾은 공용 커뮤니티 5장과 공유!)
  const bossHoleCards = [deck.pop(), deck.pop()];

  return {
    theme: FLOOR_THEMES[floorNum] || FLOOR_THEMES[12],
    tier: statTier,
    startRoomId: `${fPfx}_gate`,
    bossRoomId: `${fPfx}_boss`,
    rooms,
    bossHoleCards,
    dangerLevel: 1,
    roomMoves: 0
  };
}

export function initFrozenAbyss(ctx) {
  const {
    state, supabase, map, L, SKILLS, CLASS_SKILLS, skillMpCost,
    ITEM_CATALOG, MONSTER_TEMPLATES, rollMonsterDrop, getEquippedWeaponMeta,
    calcStats, gainExp, creditGp, spendMagicStoneViaCloud, syncProfileToSupabase, flushGpDeltaToDb, onGoldSynced,
    trackMissionProgress, addCombatLog,
    updateHUD, saveLocal, showBanner,
    SFX, playTone, distMeters, getPlayerSpriteUrl, getPlayerAnimUrl, onWarpToGate
  } = ctx;

  // 🪙 v0.525: 포커 배팅은 골드로 일원화 — 층별 고정 배팅 단위 1 = 1,000골드 (1F=1만G · 2F=2만G · 3F=4만G …)
  const GOLD_PER_UNIT = 1000;
  const gU = (u) => `${(Math.round(Number(u) || 0) * GOLD_PER_UNIT).toLocaleString()}G`;
  // 족보별 글로벌 공유 잭팟 지급 비율 (다른 유저들도 함께 적립한 공용 자금풀)
  const JACKPOT_PAYOUT_TIERS = {
    5: { pct: 10,  name: "플러쉬" },
    6: { pct: 20,  name: "풀하우스" },
    7: { pct: 30,  name: "포카드" },
    8: { pct: 50,  name: "스트레이트 플러쉬" },
    9: { pct: 100, name: "로얄 스트레이트 플러쉬" }
  };

  let mode = "overworld";
  const dungeon3d = createDungeon3dSprites({ theme: "ice" });
  let currentFloor = 1;
  let floorLab = null;
  let currentRoom = null;
  let towerPos = { x: 540, y: 520, floor: 1, roomId: "f1_gate", facing: 1, vx: 0 };
  let moveTarget = null;
  let targetMobId = null;
  let rafId = null;
  let lastFrameTs = 0;
  let particles = [], vfxList = [], floatNums = [], projectiles = [], footsteps = [], lootFlies = [];
  let shakeUntil = 0, shakeAmp = 0;
  let keysDown = new Set();

  // PRISON ABYSS 핵심 런 상태: 글로벌 공유 잭팟 + 층 자금풀(Pot) + 임시 아이템 보관함 + 포커 카드 7장
  let abyssJackpot = loadJackpot();
  let lastJackpotWinner = null;
  let floorPot = 0;
  let carryPot = 0;
  let floorBetStone = 0; // 카드 2~5장 구간에서 층당 딱 1회 배팅 (1F=10, 2F=20, 3F=40...)
  let floorBetDone = false;
  let pendingLoot = emptyLootVault();
  let carryLoot = emptyLootVault();
  let collectedCards = [];
  let tools = { detector: 2, clairvoyance: 2, sealScroll: 2 };
  let pokerResolved = false;

  async function fetchGlobalJackpot() {
    if (!supabase) return abyssJackpot;
    try {
      const { data, error } = await supabase.rpc("get_prison_abyss_jackpot");
      if (!error && data?.ok && Number.isFinite(Number(data.pool_gold))) {
        abyssJackpot = Math.max(0, Math.floor(Number(data.pool_gold)));
        saveJackpot(abyssJackpot);
        if (data.last_winner_name && Number(data.last_winner_payout) > 0) {
          lastJackpotWinner = {
            name: data.last_winner_name,
            hand: data.last_winner_hand || "",
            payout: Math.floor(Number(data.last_winner_payout))
          };
        }
        const jpEl = document.getElementById("faEntryJackpot");
        if (jpEl) jpEl.textContent = `${abyssJackpot.toLocaleString()} G`;
        const winEl = document.getElementById("faEntryLastWinner");
        if (winEl && lastJackpotWinner) {
          winEl.textContent = `최근 당첨: ${lastJackpotWinner.name} · ${lastJackpotWinner.hand} (+${lastJackpotWinner.payout.toLocaleString()} G)`;
          winEl.style.display = "block";
        }
        const miniEl = document.getElementById("faJackpotMini");
        if (miniEl) miniEl.textContent = `글로벌 잭팟 ${abyssJackpot.toLocaleString()}G`;
      }
    } catch (_) {}
    return abyssJackpot;
  }

  async function contributeGlobalJackpot(amount, reason = "forfeit") {
    const add = Math.max(0, Math.floor(Number(amount) || 0));
    if (add <= 0) return abyssJackpot;
    abyssJackpot += add;
    saveJackpot(abyssJackpot);
    if (supabase && state.authenticated) {
      try {
        const { data, error } = await supabase.rpc("contribute_prison_abyss_jackpot", {
          p_amount: add,
          p_reason: reason,
          p_char_name: state.player?.charName || "영주"
        });
        if (!error && data?.ok && Number.isFinite(Number(data.pool_gold))) {
          abyssJackpot = Math.max(0, Math.floor(Number(data.pool_gold)));
          saveJackpot(abyssJackpot);
        }
      } catch (_) {}
    }
    const miniEl = document.getElementById("faJackpotMini");
    if (miniEl) miniEl.textContent = `글로벌 잭팟 ${abyssJackpot.toLocaleString()}G`;
    return abyssJackpot;
  }

  async function claimGlobalJackpot(handCat) {
    const tier = JACKPOT_PAYOUT_TIERS[handCat];
    if (!tier) return { payout: 0, pct: 0, handName: "" };
    if (supabase && state.authenticated) {
      try {
        const { data, error } = await supabase.rpc("claim_prison_abyss_jackpot", {
          p_hand_cat: handCat,
          p_char_name: state.player?.charName || "영주"
        });
        if (!error && data?.ok) {
          const payout = Math.max(0, Math.floor(Number(data.payout || 0)));
          if (Number.isFinite(Number(data.pool_gold))) {
            abyssJackpot = Math.max(0, Math.floor(Number(data.pool_gold)));
            saveJackpot(abyssJackpot);
          }
          return { payout, pct: tier.pct, handName: tier.name };
        }
      } catch (_) {}
    }
    // 오프라인/비로그인 폴백
    const payout = Math.floor((abyssJackpot * tier.pct) / 100);
    abyssJackpot = Math.max(0, abyssJackpot - payout);
    saveJackpot(abyssJackpot);
    return { payout, pct: tier.pct, handName: tier.name };
  }

  let playerAnim = { attackUntil: 0, attackAngle: 0, attackColor: "#fde047", lungeX: 0, lungeY: 0, hurtUntil: 0, castUntil: 0, castColor: "#38bdf8", walkCycle: 0, lastStepAt: 0 };
  let frostbite = 0;
  let hitLog = [];
  let hurtFx = { born: 0, until: 0, amt: 0, ang: null };
  let hudMaxHp = 0, hpTrail = 0, hpTrailHoldUntil = 0;
  let slowUntil = 0;
  let roomTransitionLock = false;

  const imgCache = new Map();
  function getCachedImg(url) {
    if (!url) return null;
    let img = imgCache.get(url);
    if (!img) { img = new Image(); img.src = url; imgCache.set(url, img); }
    return img;
  }

  function spawnLootFly(x, y, iconKey, count = 1) {
    const url = FIELD_ITEM_SPRITES[iconKey] || FIELD_ITEM_SPRITES.gear;
    const now = performance.now();
    for (let i = 0; i < Math.min(4, count); i++) {
      lootFlies.push({
        sx: x + (Math.random() - 0.5) * 34,
        sy: y + (Math.random() - 0.5) * 24,
        url,
        born: now + i * 70,
        ttl: 620
      });
    }
  }

  let landmarkMarker = null;
  let gateLeashCircle = null;
  let gateLeashActive = false;

  function ensureAbyssBag() {
    if (!state.player) return { iceCrystal: 0, frozenSoul: 0, abyssHeart: 0 };
    if (!state.player.abyssMaterials) state.player.abyssMaterials = { iceCrystal: 0, frozenSoul: 0, abyssHeart: 0 };
    return state.player.abyssMaterials;
  }

  function isWithinGateRadius(lat, lng) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
    const d = typeof distMeters === "function"
      ? distMeters(lat, lng, FROZEN_ABYSS_LANDMARK.lat, FROZEN_ABYSS_LANDMARK.lng)
      : Math.hypot((lat - FROZEN_ABYSS_LANDMARK.lat) * 111320, (lng - FROZEN_ABYSS_LANDMARK.lng) * 111320 * Math.cos(FROZEN_ABYSS_LANDMARK.lat * Math.PI / 180));
    return d <= FROZEN_ABYSS_LANDMARK.gateRadiusM;
  }

  function setGateLeash(active) {
    gateLeashActive = Boolean(active);
    if (!map || !L) return;
    if (gateLeashActive) {
      if (!gateLeashCircle) {
        gateLeashCircle = L.circle([FROZEN_ABYSS_LANDMARK.lat, FROZEN_ABYSS_LANDMARK.lng], {
          radius: FROZEN_ABYSS_LANDMARK.gateRadiusM, color: "#38bdf8", weight: 2,
          dashArray: "6 6", fillColor: "#0ea5e9", fillOpacity: 0.08, interactive: false
        }).addTo(map);
      }
    } else if (gateLeashCircle) {
      try { map.removeLayer(gateLeashCircle); } catch (_) {}
      gateLeashCircle = null;
    }
  }

  function checkOutdoorMoveAllowed(destLat, destLng) {
    if (!gateLeashActive || isWithinGateRadius(destLat, destLng)) return true;
    showBanner("프리즌 어비스 입구 반경 100m 이내에서만 이동할 수 있습니다. (이탈하려면 우측 [수도] 워프를 사용하세요)", 3200);
    return false;
  }

  // ---------- 1. Worldmap Giant Landmark ----------
  function mountWorldLandmark() {
    if (!map || !L || landmarkMarker) return;
    let mistParticlesHtml = "";
    for (let i = 0; i < 12; i++) {
      const dx = Math.round(((i % 6) - 2.5) * 14 + (i % 2 ? 5 : -5));
      const delay = (-(i * 0.42)).toFixed(2);
      const dur = (2.8 + (i % 4) * 0.55).toFixed(2);
      const sz = (2.5 + (i % 3) * 1.4).toFixed(1);
      mistParticlesHtml += `<i class="fa-mist-p" style="--dx:${dx}px;--del:${delay}s;--dur:${dur}s;--sz:${sz}px;"></i>`;
    }
    const icon = L.divIcon({
      className: "fa-landmark-wrap",
      html: `
        <div class="fa-landmark" title="Iceland Henry5 영지 · PRISON ABYSS (Abyss Gate)">
          <div class="fa-landmark-halo"></div>
          <img class="fa-landmark-img" src="${FROZEN_ABYSS_LANDMARK.towerImg}" alt="Prison Abyss" />
          <div class="fa-peak-mist" aria-hidden="true">
            <span class="fa-peak-glow"></span>
            <span class="fa-mist-ring r1"></span>
            <span class="fa-mist-ring r2"></span>
            <span class="fa-mist-wisp w1"></span>
            <span class="fa-mist-wisp w2"></span>
            <span class="fa-mist-wisp w3"></span>
            <span class="fa-mist-wisp w4"></span>
            ${mistParticlesHtml}
          </div>
          <div class="fa-landmark-plate">
            <span class="fa-lp-region">ICELAND · ${FROZEN_ABYSS_LANDMARK.ownerName} 영지</span>
            <strong>PRISON ABYSS</strong>
            <small>Abyss Gate · 포커 던전 1~12F (T8~T14) · 권장 Lv.40+</small>
          </div>
        </div>
      `,
      iconSize: [210, 270], iconAnchor: [105, 236]
    });
    landmarkMarker = L.marker([FROZEN_ABYSS_LANDMARK.lat, FROZEN_ABYSS_LANDMARK.lng], { icon, zIndexOffset: 900 }).addTo(map);
    landmarkMarker.on("click", (e) => { try { L.DomEvent.stopPropagation(e); } catch (_) {} openEntryModal(); });
  }

  // ---------- 2. DOM Setup ----------
  function ensureDom() {
    if (!document.getElementById("towerStage")) {
      const stage = document.createElement("div");
      stage.id = "towerStage";
      stage.innerHTML = `
        <canvas id="towerCanvas"></canvas>
        <div class="fa-top-hud">
          <div class="fa-floor-badge">
            <span class="fa-floor-code" id="faFloorCode">1F</span>
            <div class="fa-floor-meta">
              <strong id="faFloorTitle">PRISON ABYSS · 입구 전실</strong>
              <small id="faFloorGoal">카드 0/7 · 위험도 Lv.1</small>
            </div>
          </div>
          <div class="fa-top-actions">
            <div class="fa-pot-pill" title="몬스터 사냥으로 쌓이는 층 자금풀 (최종 보스전 후 확정)">
              <span>자금풀</span><b id="faPotVal">0 G</b>
              <small id="faJackpotMini">잭팟 25,000G</small>
            </div>
            <div class="fa-cold-pill" title="혹한 게이지 (수정 기둥/제단 근처에서 회복)">
              <span>혹한</span>
              <div class="fa-cold-track"><div class="fa-cold-fill" id="faColdFill"></div></div>
            </div>
            <button type="button" class="fa-btn" id="faBetBtn" style="background:linear-gradient(135deg,#0284c7,#7c3aed);border-color:rgba(125,211,252,0.7);color:#fff;font-weight:900;" title="텍사스 홀덤 배팅: 카드 2~5장일 때 층당 딱 1회 골드 배팅 (1F=1만G, 2F=2만G, 3F=4만G... · 포커 승리 시 2배 / 안전 보상 시 소멸)">⏳ 배팅대기 (2장~)</button>
            <button type="button" class="fa-btn fa-btn-exit" id="faExitBtn">포기/나가기</button>
          </div>
        </div>

        <div class="fa-card-tray" id="faCardTray"></div>

        <div class="fa-tools-bar" id="faToolsBar">
          <button type="button" class="fa-tool-btn" id="faToolClair" title="인접 미탐험 방의 정체(카드/위험)를 미니맵에 공개">투시 <b id="faCntClair">2</b></button>
          <button type="button" class="fa-tool-btn" id="faToolDetect" title="남은 카드 방의 방향을 탐지">탐지 <b id="faCntDetect">2</b></button>
          <button type="button" class="fa-tool-btn" id="faToolSeal" title="현재 방 함정 무효화 & 한기 완전 제거">봉인해제 <b id="faCntSeal">2</b></button>
        </div>

        <div class="fa-minimap-box">
          <canvas id="faMinimapCanvas" width="144" height="122"></canvas>
          <div class="fa-minimap-lbl" id="faMinimapLbl">탐험 지도 (? 미탐험)</div>
        </div>

        <div class="fa-boss-bar" id="faBossBar" style="display:none;">
          <div class="fa-boss-head">
            <span id="faBossName">최종 보스</span>
            <span id="faBossHpTxt">0 / 0</span>
          </div>
          <div class="fa-boss-track"><div class="fa-boss-fill" id="faBossFill"></div></div>
        </div>

        <div class="fa-room-banner" id="faRoomBanner"></div>
        <div class="fa-hint-bar">10개 방 탐험 → 포커 카드 7장 수집 → 보스 처치 → 운명의 포커 승부!</div>
      `;
      document.body.appendChild(stage);
      stage.querySelector("#faBetBtn").addEventListener("click", () => openStoneBetModal());
      stage.querySelector("#faExitBtn").addEventListener("click", () => abandonTower());
      stage.querySelector("#faToolClair").addEventListener("click", () => useClairvoyance());
      stage.querySelector("#faToolDetect").addEventListener("click", () => useDetector());
      stage.querySelector("#faToolSeal").addEventListener("click", () => useSealScroll());
      bindCanvasInputs(stage.querySelector("#towerCanvas"));
    }

    if (!document.getElementById("faMerchantModal")) {
      const mm = document.createElement("div");
      mm.id = "faMerchantModal";
      mm.className = "fa-modal-backdrop";
      mm.innerHTML = `
        <div class="fa-modal" style="max-width:680px;max-height:88vh;display:flex;flex-direction:column;">
          <div class="fa-modal-head">
            <h3>🕯️ 프리즌 어비스 입구 상인 · 특별 장비 교환소</h3>
            <button type="button" class="fa-close" id="faMerchCloseBtn">✕</button>
          </div>
          <div style="padding:14px 16px;overflow-y:auto;font-size:13px;color:#e0f2fe;">
            <div style="display:flex;align-items:center;gap:14px;padding:10px 12px;border-radius:12px;background:rgba(139,92,246,0.14);border:1px solid rgba(167,139,250,0.4);margin-bottom:12px;">
              <img src="../assets/images/worldmap/abyss_merchant_ice.png" alt="어비스 상인" style="width:92px;height:92px;object-fit:contain;flex-shrink:0;" />
              <div>
                <strong style="color:#e9d5ff;font-size:14px;">"어비스의 심연에서 모은 결정과 영혼을 가져왔군…"</strong>
                <div id="faMerchWallet" style="margin-top:6px;font-size:12px;line-height:1.6;color:#bae6fd;"></div>
              </div>
            </div>
            <div id="faMerchGrid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:10px;"></div>
            <div id="faMerchMsg" style="min-height:20px;margin-top:10px;font-size:12.5px;font-weight:800;color:#fca5a5;"></div>
          </div>
        </div>
      `;
      document.body.appendChild(mm);
      mm.addEventListener("click", (e) => { if (e.target === mm) mm.classList.remove("open"); });
      mm.querySelector("#faMerchCloseBtn").addEventListener("click", () => mm.classList.remove("open"));
    }

    if (!document.getElementById("faBetModal")) {
      const bm = document.createElement("div");
      bm.id = "faBetModal";
      bm.className = "fa-modal-backdrop";
      bm.innerHTML = `
        <div class="fa-modal" style="max-width:440px;">
          <div class="fa-modal-head">
            <h3>🪙 프리즌 어비스 골드 배팅</h3>
            <button type="button" class="fa-close" id="faBetCloseBtn">✕</button>
          </div>
          <div style="padding:14px 16px;font-size:13px;line-height:1.55;color:#e0f2fe;">
            <div style="padding:10px 12px;border-radius:10px;background:rgba(14,165,233,0.14);border:1px solid rgba(56,189,248,0.4);margin-bottom:12px;">
              <div>현재 카드: <b id="faBetCardCnt" style="color:#fde047;">0 / 7</b> (<b>2장~5장 이하</b>일 때 <b>층당 딱 1회</b> 배팅)</div>
              <div>보유 골드: <b id="faBetMyStone" style="color:#7dd3fc;">0</b> G</div>
              <div>이번 층 고정 배팅액: <b id="faBetFixedVal" style="color:#fde047;">10,000G</b> → 포커 승리 시 <b id="faBetWinVal" style="color:#4ade80;">20,000G</b> (×2배)</div>
            </div>
            <div style="font-size:12px;color:#fca5a5;margin-bottom:12px;">
              ⚠️ <b>텍사스 홀덤 규칙:</b> 처음 2장은 <b>내 홀카드</b>, 뒤에 나오는 5장은 <b>보스와 공유하는 공용 카드</b>입니다.<br/>
              카드 <b>5장 이하</b>에서 <b>층당 1회</b>만 배팅 가능(1F=1만G · 2F=2만G · 3F=4만G · 4F=8만G...)하며,<br/>
              <b>[B. 운명의 포커] 승리 시 2배</b> · <b>[A. 안전한 보상] / 패배 / 포기 시 배팅 골드 소멸</b>됩니다!
            </div>
            <button type="button" class="fa-btn" id="faBetSingleBtn" style="width:100%;background:linear-gradient(135deg,#0284c7,#7c3aed);color:#fff;font-weight:900;padding:12px 0;font-size:14px;">🪙 10,000G 배팅하기 (층당 1회)</button>
            <div id="faBetMsg" style="min-height:18px;margin-top:8px;font-size:12px;font-weight:800;color:#fca5a5;"></div>
          </div>
        </div>
      `;
      document.body.appendChild(bm);
      bm.addEventListener("click", (e) => { if (e.target === bm) bm.classList.remove("open"); });
      bm.querySelector("#faBetCloseBtn").addEventListener("click", () => bm.classList.remove("open"));
      bm.querySelector("#faBetSingleBtn").addEventListener("click", () => placeStoneBet());
    }

    if (!document.getElementById("faPokerModal")) {
      const pm = document.createElement("div");
      pm.id = "faPokerModal";
      pm.className = "modal-bg";
      pm.style.zIndex = "3200";
      pm.innerHTML = `
        <div class="modal-card fa-poker-card">
          <div class="fa-poker-head">
            <span class="fa-poker-tag">FINAL BOSS DEFEATED · CLAIM THE POT</span>
            <h3 id="faPokerTitle">운명의 포커 테이블</h3>
          </div>
          <div class="fa-poker-pot-box" id="faPokerPotBox"></div>
          <div class="fa-poker-section">
            <div class="fa-ps-lbl">보스 홀카드 (2장) <small id="faBossHandLbl">(뒷면 2장 비공개 · 포커 승부 시 공개)</small></div>
            <div class="fa-card-row" id="faBossCardRow"></div>
          </div>
          <div class="fa-poker-section">
            <div class="fa-ps-lbl">공용 커뮤니티 카드 (보스와 공유하는 5장)</div>
            <div class="fa-card-row" id="faCommunityCardRow"></div>
          </div>
          <div class="fa-poker-section">
            <div class="fa-ps-lbl">내 홀카드 (2장 + 공용 5장 중 최선 5장) <b id="faPlayerHandLbl"></b></div>
            <div class="fa-card-row" id="faPlayerCardRow"></div>
          </div>
          <div class="fa-poker-result" id="faPokerResult" style="display:none;"></div>
          <div class="fa-fate-grid" id="faFateBtns">
            <button type="button" class="fa-fate-btn fate-safe" id="faFateSafe">
              <strong>A. 안전한 보상</strong>
              <small>승부 없이 자금풀·아이템 50% 확보 (나머지 잭팟 귀속)</small>
            </button>
            <button type="button" class="fa-fate-btn fate-poker" id="faFatePoker">
              <strong>B. 운명의 포커</strong>
              <small>승리 시 100% + 플러쉬10%~로티플100% 공유 잭팟 · 패배 시 전액 몰수</small>
            </button>
            <button type="button" class="fa-fate-btn fate-bank" id="faFateBank">
              <strong id="faFateBankTitle">C. 보상 적립 후 다음 층</strong>
              <small>승부 없이 100% 보관한 채 다음 티어 층 도전</small>
            </button>
          </div>
          <button type="button" class="m-btn gold" id="faPokerContinueBtn" style="display:none;margin-top:10px;">계속하기</button>
        </div>
      `;
      document.body.appendChild(pm);
      pm.querySelector("#faFateSafe").onclick = () => resolveFate("safe");
      pm.querySelector("#faFatePoker").onclick = () => resolveFate("poker");
      pm.querySelector("#faFateBank").onclick = () => resolveFate("bank");
    }

    if (!document.getElementById("faLoadingCurtain")) {
      const c = document.createElement("div");
      c.id = "faLoadingCurtain";
      c.innerHTML = `<div class="fa-load-card"><div class="fa-load-ring"></div><div class="fa-load-sub" id="faLoadSub"></div><div class="fa-load-title" id="faLoadTitle"></div></div>`;
      document.body.appendChild(c);
    }

    if (!document.getElementById("frozenAbyssModal")) {
      const modal = document.createElement("div");
      modal.id = "frozenAbyssModal";
      modal.className = "modal-bg";
      modal.innerHTML = `
        <div class="modal-card fa-entry-card">
          <button type="button" class="modal-x-btn" id="faModalCloseX" aria-label="닫기">✕</button>
          <div class="fa-entry-hero">
            <img src="${FROZEN_ABYSS_LANDMARK.towerImg}" alt="Prison Abyss" />
            <div class="fa-entry-head">
              <span class="fa-entry-tag">ICELAND · ${FROZEN_ABYSS_LANDMARK.ownerName} 프리즌어비스 영지</span>
              <h3>PRISON ABYSS · Abyss Gate</h3>
              <p>10개 방 탐험 → 사냥 자금풀 적립 → 포커 카드 7장 수집 → 최종 보스 처치 후 <b>운명의 포커</b>로 보상을 확정하세요!</p>
            </div>
          </div>
          <div class="fa-jackpot-banner">
            <span>전 유저 공유 프리즌 어비스 누적 잭팟</span>
            <strong id="faEntryJackpot">25,000 G</strong>
          </div>
          <div id="faEntryLastWinner" style="display:none;font-size:11px;color:#fde047;text-align:center;margin:-4px 0 6px;font-weight:700;"></div>
          <div style="font-size:10.5px;color:#bae6fd;background:rgba(15,23,42,0.72);border:1px solid rgba(56,189,248,0.28);border-radius:8px;padding:6px 8px;margin-bottom:6px;line-height:1.5;text-align:center;">
            <b style="color:#fde047;">🎰 포커 승리 잭팟 보상표</b><br/>
            플러쉬 <b>10%</b> · 풀하우스 <b>20%</b> · 포카드 <b>30%</b> · 스트레이트 플러쉬 <b>50%</b> · 로얄 스트레이트 플러쉬 <b style="color:#f43f5e;">100%</b>
          </div>
          <div class="fa-entry-rewards" id="faEntryRewards"></div>
          <div style="margin:8px 0 6px;display:flex;align-items:center;gap:8px;justify-content:space-between;">
            <label for="faFloorSelect" style="font-size:12px;font-weight:800;color:#bae6fd;white-space:nowrap;">🎯 입장 층 (필드 티어 동기화)</label>
            <select id="faFloorSelect" style="flex:1;min-height:34px;padding:4px 8px;border-radius:8px;background:#0f172a;color:#fef08a;border:1px solid rgba(56,189,248,0.55);font-weight:800;font-size:12px;">
              ${Array.from({ length: FROZEN_ABYSS_LANDMARK.maxFloor }, (_, i) => {
                const fl = i + 1;
                return `<option value="${fl}">${fl}F · T${abyssFloorTier(fl)} 몬스터 &amp; 보스 (${FLOOR_TITLES[fl] || `${fl}층`})</option>`;
              }).join("")}
            </select>
          </div>
          <div class="fa-gate-status" id="faGateStatus"></div>
          <div class="fa-entry-btns">
            <button type="button" class="m-btn gold" id="faWarpGateBtn">Abyss Gate 입구로 워프 (반경 100m 제한)</button>
            <button type="button" class="m-btn gold" id="faEnterBtn" style="display:none;">PRISON ABYSS 들어가기</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
      modal.querySelector("#faModalCloseX").onclick = () => modal.classList.remove("open");
      modal.addEventListener("click", (e) => { if (e.target === modal) modal.classList.remove("open"); });
      modal.querySelector("#faWarpGateBtn").onclick = () => { modal.classList.remove("open"); warpToAbyssGateEntrance(); };
      modal.querySelector("#faEnterBtn").onclick = () => {
        const selFloor = Math.max(1, Math.min(FROZEN_ABYSS_LANDMARK.maxFloor, Number(document.getElementById("faFloorSelect")?.value || 1)));
        modal.classList.remove("open");
        enterTower(selFloor);
      };
    }
  }

  function warpToAbyssGateEntrance() {
    if (!state.player?.created) { showBanner("캐릭터 생성 후 워프할 수 있습니다."); return; }
    const gateLat = FROZEN_ABYSS_LANDMARK.lat - 0.00026;
    const gateLng = FROZEN_ABYSS_LANDMARK.lng;
    setGateLeash(true);
    onWarpToGate?.(gateLat, gateLng, FROZEN_ABYSS_LANDMARK.lat, FROZEN_ABYSS_LANDMARK.lng);
    showBanner("Iceland Henry5 영지 · Abyss Gate 입구에 도착! (입구 반경 100m 제한 · 타워를 클릭해 입장하세요)", 5000, "ok");
  }

  function openEntryModal() {
    ensureDom();
    fetchGlobalJackpot();
    const bag = ensureAbyssBag();
    const jpEl = document.getElementById("faEntryJackpot");
    if (jpEl) jpEl.textContent = `${abyssJackpot.toLocaleString()} G`;
    const rewEl = document.getElementById("faEntryRewards");
    if (rewEl) {
      rewEl.innerHTML = `
        <div class="fa-rew-chip"><span>❄️ 아이스 크리스탈</span><b>${bag.iceCrystal || 0}</b></div>
        <div class="fa-rew-chip"><span>👻 Frozen Soul</span><b>${bag.frozenSoul || 0}</b></div>
        <div class="fa-rew-chip"><span>💜 어비스 하트</span><b>${bag.abyssHeart || 0}</b></div>
      `;
    }
    const atGate = isWithinGateRadius(state.pos?.lat, state.pos?.lng);
    document.getElementById("faWarpGateBtn").style.display = atGate ? "none" : "block";
    document.getElementById("faEnterBtn").style.display = atGate ? "block" : "none";
    document.getElementById("faGateStatus").textContent = atGate
      ? "Abyss Gate 입구(100m 내)에 위치해 있습니다. 중도 포기·사망 시 자금풀은 잭팟에 적립됩니다."
      : "먼저 Abyss Gate 입구로 워프한 뒤 입장하세요. (입구 반경 100m 이내 이동 제한)";
    document.getElementById("frozenAbyssModal")?.classList.add("open");
  }

  // ---------- 3. Dungeon Consumables (지도 봉인해제 · 투시 · 탐지 연계 정책) ----------
  let mapPeekTimer = null;
  function triggerTempMapPeek(ms) {
    if (!floorLab || floorLab.mapUnsealed) return;
    floorLab.mapPeekUntil = Date.now() + ms;
    drawMinimap();
    if (mapPeekTimer) clearTimeout(mapPeekTimer);
    mapPeekTimer = setTimeout(() => {
      if (floorLab && !floorLab.mapUnsealed) drawMinimap();
    }, ms + 80);
  }

  function useClairvoyance() {
    if (mode !== "tower_interior" || !currentRoom || !floorLab || tools.clairvoyance <= 0) return;
    tools.clairvoyance -= 1;
    let cnt = 0;
    const dirKo = { N: "북", S: "남", W: "서", E: "동" };
    const summary = [];
    for (const [dKey, nextId] of Object.entries(currentRoom.doors || {})) {
      const nr = floorLab.rooms[nextId];
      if (nr && !nr.visited) {
        nr.revealedType = true;
        cnt += 1;
        const tag = nr.cardReward ? "🃏카드" : nr.roomType === "danger" ? "⚠️위험" : nr.roomType === "boss" ? "👑보스" : "일반";
        summary.push(`${dirKo[dKey] || dKey}:${tag}`);
      }
    }
    if (!floorLab.mapUnsealed && cnt > 0) triggerTempMapPeek(8000);
    if (playTone) playTone(520, 0.2, "sine", 0.1, 0, 780);
    const peekNote = !floorLab.mapUnsealed ? " (8초 임시 투시 · 영구 개방은 [봉인해제])" : "";
    showBanner(cnt > 0 ? `🔮 투시 발동! [${summary.join(" / ")}]${peekNote}` : "인접한 미탐험 방이 없습니다.", 3800, "ok");
    refreshFloorHud();
    drawMinimap();
  }

  function useDetector() {
    if (mode !== "tower_interior" || !currentRoom || !floorLab || tools.detector <= 0) return;
    tools.detector -= 1;
    const cardRooms = Object.values(floorLab.rooms).filter((r) => r.cardReward && !r.cleared);
    if (cardRooms.length === 0) {
      showBanner("모든 카드가 수집되었습니다! 심연의 교차로 북쪽 최종 보스 방으로 향하세요.", 3400, "ok");
    } else {
      cardRooms.sort((a, b) => Math.hypot(a.gx - currentRoom.gx, a.gy - currentRoom.gy) - Math.hypot(b.gx - currentRoom.gx, b.gy - currentRoom.gy));
      const nearest = cardRooms[0];
      const dx = nearest.gx - currentRoom.gx, dy = nearest.gy - currentRoom.gy;
      const dirTxt = `${dy < 0 ? "북" : dy > 0 ? "남" : ""}${dx > 0 ? "동" : dx < 0 ? "서" : ""}` || "현재 구역";
      nearest.revealedType = true;
      if (!floorLab.mapUnsealed) triggerTempMapPeek(6000);
      const peekNote = !floorLab.mapUnsealed ? " (6초 레이더 표시)" : "";
      showBanner(`🧭 탐지석 공명! 가장 가까운 카드 방은 [${dirTxt}쪽 · ${nearest.name}] 방향입니다!${peekNote}`, 4000, "ok");
    }
    if (playTone) playTone(440, 0.18, "triangle", 0.1, 0, 660);
    refreshFloorHud();
    drawMinimap();
  }

  function useSealScroll() {
    if (mode !== "tower_interior" || !currentRoom || !floorLab || tools.sealScroll <= 0) return;
    tools.sealScroll -= 1;
    const wasSealed = !floorLab.mapUnsealed;
    floorLab.mapUnsealed = true;
    floorLab.mapPeekUntil = 0;
    currentRoom.traps = [];
    frostbite = 0;
    slowUntil = 0;
    addVfx("ring", towerPos.x, towerPos.y, "#c084fc", 95);
    addFloat(towerPos.x, towerPos.y - 34, wasSealed ? "탐험 지도 봉인 해제 · 한기 정화!" : "함정 무효화 · 한기 제거!", "#e879f9", true);
    if (wasSealed) {
      showBanner("📜 봉인해제 발동! 현재 층의 [탐험 지도]가 개방되고 함정·한기가 정화되었습니다!", 3800, "ok");
    }
    if (SFX?.heal) SFX.heal();
    refreshFloorHud();
    drawMinimap();
  }

  // ---------- 4. Floor & Zone Flow ----------
  function showLoading(sub, title, durationMs, onMid) {
    const c = document.getElementById("faLoadingCurtain");
    if (!c) { onMid?.(); return; }
    document.getElementById("faLoadSub").textContent = sub;
    document.getElementById("faLoadTitle").textContent = title;
    c.classList.add("show");
    setTimeout(() => {
      onMid?.();
      setTimeout(() => c.classList.remove("show"), Math.max(200, durationMs * 0.42));
    }, Math.max(200, durationMs * 0.58));
  }

  function flashRoomBanner(text) {
    const b = document.getElementById("faRoomBanner");
    if (!b) return;
    b.textContent = text;
    b.classList.add("show");
    clearTimeout(b._t);
    b._t = setTimeout(() => b.classList.remove("show"), 2000);
  }

  // ---------- 4-B. 입구 NPC 어비스 상인 (특별 재료 + 골드 → 전설 장비 6종) ----------
  const ABYSS_MERCHANT_SHOP = [
    { itemId: "valhalla_bow",   name: "발할라 신궁",      matKey: "abyssHeart", matLabel: "💜 어비스 하트",     matCost: 2000, goldCost: 26000000 },
    { itemId: "aegis_armor",    name: "이지스 발키리 갑주", matKey: "iceCrystal", matLabel: "❄️ 아이스 크리스탈", matCost: 2000, goldCost: 18000000 },
    { itemId: "valhalla_crown", name: "발할라 왕관",      matKey: "frozenSoul", matLabel: "👻 프리즌 소울",     matCost: 2000, goldCost: 1000000  },
    { itemId: "valkyrie_boots", name: "발키리 강철 장화",  matKey: "frozenSoul", matLabel: "👻 프리즌 소울",     matCost: 1000, goldCost: 4000000  },
    { itemId: "mirror_shield",  name: "거울 방패",        matKey: "iceCrystal", matLabel: "❄️ 아이스 크리스탈", matCost: 3000, goldCost: 4000000  },
    { itemId: "shadow_cloak",   name: "그림자 망토",      matKey: "iceCrystal", matLabel: "❄️ 아이스 크리스탈", matCost: 1000, goldCost: 5000000  }
  ];

  function openAbyssMerchantModal() {
    ensureDom();
    const mm = document.getElementById("faMerchantModal");
    if (!mm) return;
    const bag = ensureAbyssBag();
    const curGold = Math.max(0, Math.floor(Number(state.gpBalance ?? state.player?.gold ?? 0)));
    mm.querySelector("#faMerchWallet").innerHTML = `
      ❄️ 아이스 크리스탈: <b style="color:#7dd3fc;">${(bag.iceCrystal || 0).toLocaleString()}개</b> ·
      👻 프리즌 소울: <b style="color:#c4b5fd;">${(bag.frozenSoul || 0).toLocaleString()}개</b> ·
      💜 어비스 하트: <b style="color:#f472b6;">${(bag.abyssHeart || 0).toLocaleString()}개</b><br/>
      💰 보유 골드: <b style="color:#fde047;">${curGold.toLocaleString()} G</b>
    `;
    const grid = mm.querySelector("#faMerchGrid");
    grid.innerHTML = "";
    const msgEl = mm.querySelector("#faMerchMsg");
    msgEl.textContent = "";

    for (const offer of ABYSS_MERCHANT_SHOP) {
      const meta = ITEM_CATALOG?.[offer.itemId] || {};
      const haveMat = Number(bag[offer.matKey] || 0);
      const canBuy = haveMat >= offer.matCost && curGold >= offer.goldCost;
      const card = document.createElement("div");
      card.style.cssText = "padding:11px 12px;border-radius:12px;background:rgba(15,23,42,0.85);border:1px solid rgba(125,211,252,0.32);display:flex;flex-direction:column;gap:6px;";
      const statsTxt = [
        meta.atk ? `ATK +${meta.atk}` : "",
        meta.def ? `DEF +${meta.def}` : "",
        meta.hp ? `HP +${meta.hp}` : "",
        meta.mp ? `MP +${meta.mp}` : ""
      ].filter(Boolean).join(" · ");
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="font-size:14px;color:#fde047;">${meta.icon || "⚔️"} ${offer.name}</strong>
          <span style="font-size:10.5px;padding:2px 7px;border-radius:999px;background:rgba(139,92,246,0.28);color:#e9d5ff;font-weight:800;">${(meta.grade || "legend").toUpperCase()}</span>
        </div>
        <div style="font-size:11px;color:#94a3b8;">${statsTxt || "어비스 특별 장비"}</div>
        <div style="font-size:12px;color:#e0f2fe;">
          필요: <b>${offer.matLabel} ${offer.matCost.toLocaleString()}개</b> <span style="color:${haveMat >= offer.matCost ? "#86efac" : "#fca5a5"};">(보유 ${haveMat.toLocaleString()})</span><br/>
          골드: <b style="color:#fde047;">${offer.goldCost.toLocaleString()} G</b>
        </div>
      `;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "fa-btn";
      btn.style.cssText = `margin-top:4px;width:100%;padding:8px 0;font-weight:900;background:${canBuy ? "linear-gradient(135deg,#0284c7,#7c3aed)" : "rgba(51,65,85,0.65)"};color:#fff;`;
      btn.textContent = canBuy ? `🛒 ${offer.name} 구매하기` : "재료 또는 골드 부족";
      btn.disabled = !canBuy;
      btn.addEventListener("click", () => {
        const bNow = ensureAbyssBag();
        const gNow = Math.max(0, Math.floor(Number(state.gpBalance ?? state.player?.gold ?? 0)));
        if ((bNow[offer.matKey] || 0) < offer.matCost) { msgEl.textContent = `${offer.matLabel}이(가) 부족합니다.`; return; }
        if (gNow < offer.goldCost) { msgEl.textContent = "보유 골드가 부족합니다."; return; }
        if (!Array.isArray(state.player.inventory)) state.player.inventory = [];
        if (state.player.inventory.length >= 40) { msgEl.textContent = "인벤토리가 가득 찼습니다 (최대 40칸)."; return; }

        bNow[offer.matKey] -= offer.matCost;
        if (typeof state.gpBalance === "number") state.gpBalance = Math.max(0, state.gpBalance - offer.goldCost);
        if (typeof state.player.gold === "number") state.player.gold = Math.max(0, state.player.gold - offer.goldCost);
        try { creditGp?.(-offer.goldCost, "abyss_merchant_buy", `어비스 상인 ${offer.name} 구매`); } catch (_) {}

        const uid = `abyss_shop_${offer.itemId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        state.player.inventory.push({ uid, itemId: offer.itemId, enchant: 0 });
        if (SFX?.enchantOk) SFX.enchantOk();
        else if (playTone) playTone(680, 0.2, "triangle", 0.13, 0, 960);
        updateHUD?.();
        saveLocal?.();
        try { syncProfileToSupabase?.(); } catch (_) {}
        showBanner(`🎉 어비스 상인에게 [${offer.name}] 구매 완료! 인벤토리에 지급되었습니다.`, 4200, "ok");
        openAbyssMerchantModal();
      });
      card.appendChild(btn);
      grid.appendChild(card);
    }
    mm.classList.add("open");
  }

  function loadFloor(floorNum) {
    currentFloor = floorNum;
    floorLab = buildFloorLabyrinth(floorNum, MONSTER_TEMPLATES);
    floorPot = 0;
    floorBetStone = 0;
    floorBetDone = false;
    pendingLoot = emptyLootVault();
    collectedCards = [];
    pokerResolved = false;
    frostbite = 0;
    enterRoom(floorLab.startRoomId, "center", false);
  }

  function getFloorFixedBet(floorNum = currentFloor) {
    return 10 * Math.pow(2, Math.max(0, Math.min(11, Math.floor(Number(floorNum) || 1) - 1)));
  }

  function openStoneBetModal() {
    if (mode !== "tower_interior" || !floorLab) return;
    const fixedAmt = getFloorFixedBet(currentFloor);
    if (floorBetDone) {
      showBanner(`✅ ${currentFloor}F 배팅 완료! (배팅액: ${gU(floorBetStone)} · 층당 1회만 배팅 가능 · 포커 승리 시 ${gU(floorBetStone * 2)})`, 3400);
      return;
    }
    if (collectedCards.length < 2) {
      showBanner(`⏳ 내 홀카드 2장을 먼저 받아야 배팅할 수 있습니다! (현재 ${collectedCards.length}/7장 · 2~5장 구간 1회 배팅)`, 3200);
      return;
    }
    if (collectedCards.length > 5) {
      showBanner(`🔒 카드 5장 이하까지만 배팅할 수 있습니다! (현재 ${collectedCards.length}/7장 · 배팅 마감)`, 3400);
      return;
    }
    const bm = document.getElementById("faBetModal");
    if (!bm) return;
    const myGold = Math.max(0, Math.floor(Number(state.gpBalance || 0)));
    bm.querySelector("#faBetCardCnt").textContent = `${collectedCards.length} / 7 (${currentFloor}F 고정 ${gU(fixedAmt)})`;
    bm.querySelector("#faBetMyStone").textContent = myGold.toLocaleString();
    bm.querySelector("#faBetFixedVal").textContent = gU(fixedAmt);
    bm.querySelector("#faBetWinVal").textContent = gU(fixedAmt * 2);
    const btn = bm.querySelector("#faBetSingleBtn");
    btn.textContent = `🪙 ${gU(fixedAmt)} 배팅하기 (층당 1회)`;
    btn.disabled = false;
    bm.querySelector("#faBetMsg").textContent = "";
    bm.classList.add("open");
  }

  async function placeStoneBet() {
    const bm = document.getElementById("faBetModal");
    if (!bm) return;
    const msgEl = bm.querySelector("#faBetMsg");
    if (floorBetDone) {
      msgEl.style.color = "#fca5a5";
      msgEl.textContent = "✅ 이번 층은 이미 배팅을 완료했습니다 (층당 딱 1회).";
      return;
    }
    if (collectedCards.length < 2 || collectedCards.length > 5) {
      msgEl.style.color = "#fca5a5";
      msgEl.textContent = "🔒 내 홀카드 2장을 받은 뒤 5장 이하일 때만 배팅할 수 있습니다.";
      return;
    }
    const amt = getFloorFixedBet(currentFloor);
    const btn = bm.querySelector("#faBetSingleBtn");
    btn.disabled = true;
    msgEl.style.color = "#7dd3fc";
    msgEl.textContent = "⏳ 서버에서 골드 배팅 처리 중...";
    try {
      let ok = false;
      if (supabase && state.authenticated) {
        try { await flushGpDeltaToDb?.(true); } catch (_) {}
        const have = Math.floor(Number(state.gpBalance || 0));
        if (have < amt * GOLD_PER_UNIT) { msgEl.style.color = "#fca5a5"; msgEl.textContent = `골드가 부족합니다. (필요 ${gU(amt)})`; btn.disabled = false; return; }
        const reqId = (typeof crypto !== "undefined" && crypto.randomUUID) ? crypto.randomUUID()
          : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => { const r = (Math.random() * 16) | 0; return (ch === "x" ? r : (r & 0x3) | 0x8).toString(16); });
        const { data, error } = await supabase.rpc("myworld_prison_abyss_bet_gold", { p_amount: amt, p_request_id: reqId });
        if (Number.isFinite(Number(data?.goldBalance))) onGoldSynced?.(Number(data.goldBalance));
        if (error || !data?.ok) {
          msgEl.style.color = "#fca5a5";
          msgEl.textContent = data?.error === "INSUFFICIENT_GOLD" ? "서버 골드가 부족합니다." : (data?.error || error?.message || "골드 배팅 실패");
          btn.disabled = false;
          return;
        }
        ok = true;
      } else {
        msgEl.style.color = "#fca5a5"; msgEl.textContent = "로그인 후 배팅할 수 있습니다."; btn.disabled = false; return;
      }
      if (ok) {
        floorBetStone = amt;
        floorBetDone = true;
        if (playTone) playTone(580, 0.14, "triangle", 0.12, 0, 820);
        refreshFloorHud();
        updateHUD?.();
        saveLocal?.();
        bm.classList.remove("open");
        showBanner(`🪙 ${currentFloor}F ${gU(amt)} 배팅 완료! (포커 승리 시 ${gU(amt * 2)} 획득!)`, 4000, "ok");
      }
    } catch (_) {
      btn.disabled = false;
    }
  }

  async function payoutStoneBet(amount, reason = "prison_abyss_poker_win") {
    // v0.525: 🪙 골드 지급 (단위 × 1,000골드, 최근 4시간 배팅의 2배 이내만 서버가 허용)
    const pay = Math.max(0, Math.floor(Number(amount) || 0));
    if (pay <= 0) return { ok: true, payout: 0 };
    if (!supabase || !state.authenticated) return { ok: false, error: "AUTH_REQUIRED" };
    try {
      const reqId = (typeof crypto !== "undefined" && crypto.randomUUID) ? crypto.randomUUID()
        : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => { const r = (Math.random() * 16) | 0; return (ch === "x" ? r : (r & 0x3) | 0x8).toString(16); });
      try { await flushGpDeltaToDb?.(true); } catch (_) {}
      const { data, error } = await supabase.rpc("myworld_prison_abyss_bet_payout_gold", { p_amount: pay, p_request_id: reqId, p_reason: reason });
      if (!error && data?.ok) {
        if (Number.isFinite(Number(data.goldBalance))) onGoldSynced?.(Number(data.goldBalance));
        updateHUD?.();
        saveLocal?.();
        return { ok: true, payout: pay, payoutGold: pay * GOLD_PER_UNIT };
      }
      return { ok: false, error: data?.error || error?.message || "PAYOUT_ERROR" };
    } catch (err) {
      return { ok: false, error: err?.message || "NETWORK_ERROR" };
    }
  }

  function enterRoom(roomId, fromDir = "center", withFade = true) {
    if (!floorLab || !floorLab.rooms[roomId]) return;
    // 보스 방은 카드 7장 완성 전 잠김!
    if (roomId === floorLab.bossRoomId && collectedCards.length < 7) {
      showBanner(`최종 보스 방이 봉인되어 있습니다! 포커 카드 7장을 먼저 모으세요 (${collectedCards.length}/7)`, 3200);
      moveTarget = null;
      return;
    }

    const apply = () => {
      const firstVisit = !floorLab.rooms[roomId].visited;
      currentRoom = floorLab.rooms[roomId];
      currentRoom.visited = true;
      if (firstVisit && currentRoom.roomType !== "start") {
        floorLab.roomMoves += 1;
        floorLab.dangerLevel = Math.min(5, 1 + Math.floor(floorLab.roomMoves / 3));
      }
      const th = floorLab.theme;
      const cx = th.roomW / 2, cy = Math.round(th.roomH * 0.54);
      let sx = cx, sy = Math.round(th.roomH * 0.73);
      if (fromDir === "N") { sx = cx; sy = Math.round(th.roomH * 0.32); }
      else if (fromDir === "S") { sx = cx; sy = Math.round(th.roomH * 0.76); }
      else if (fromDir === "W") { sx = Math.round(th.roomW * 0.22); sy = cy; }
      else if (fromDir === "E") { sx = Math.round(th.roomW * 0.78); sy = cy; }

      // 방 진입 시 난간 밖이나 내부 구덩이에 놓인 몬스터가 없도록 안전한 석재 바닥으로 자동 보정
      const alive3dIds = new Set();
      for (const m of currentRoom.monsters) {
        if (!m.dead && !isWalkable(m.x, m.y, Math.max(12, m.r * 0.6), true)) {
          const safe = snapToSafeFloor(m.x, m.y, Math.max(12, m.r * 0.6));
          m.x = safe.x; m.y = safe.y;
        }
        if (!m.dead && getDungeon3dKind(m.kind)) {
          alive3dIds.add(m.id);
          dungeon3d.preload(m.kind);
        }
      }
      for (const pr of currentRoom.props || []) {
        if (pr.kind === "chest") {
          alive3dIds.add(pr.id);
          dungeon3d.preload("treasure_chest");
        }
      }
      dungeon3d.prune(alive3dIds);

      towerPos = { x: sx, y: sy, floor: currentFloor, roomId, facing: 1, vx: 0 };
      moveTarget = null;
      targetMobId = null;
      vfxList = []; floatNums = []; projectiles = []; footsteps = []; lootFlies = [];
      particles = [];
      for (let i = 0; i < 55; i++) {
        particles.push({ x: Math.random() * th.roomW, y: Math.random() * th.roomH, vx: -16 - Math.random() * 24, vy: 18 + Math.random() * 28, sz: 1.5 + Math.random() * 2.5, a: 0.22 + Math.random() * 0.55 });
      }
      refreshFloorHud();
      drawMinimap();
      flashRoomBanner(`${th.code} · ${currentRoom.name}`);
    };

    if (!withFade) { apply(); return; }
    roomTransitionLock = true;
    const stage = document.getElementById("towerStage");
    stage?.classList.add("fa-zone-fade");
    if (playTone) playTone(280, 0.12, "sine", 0.08, 0, 420);
    setTimeout(() => {
      apply();
      setTimeout(() => { stage?.classList.remove("fa-zone-fade"); roomTransitionLock = false; }, 150);
    }, 170);
  }

  function enterTower(startFloor = 1) {
    if (!state.player?.created) { showBanner("캐릭터 생성 후 입장할 수 있습니다."); return; }
    if (!isWithinGateRadius(state.pos?.lat, state.pos?.lng)) { showBanner("Abyss Gate 입구 반경 100m 이내에서만 입장할 수 있습니다."); return; }
    if (state.isDead || state.player.hp <= 0) { showBanner("부활 후 입장할 수 있습니다."); return; }
    if ((state.player?.level || 1) < ABYSS_RECOMMENDED_LEVEL) {
      showBanner(`⚠️ 프리즌 어비스 권장 레벨은 Lv.${ABYSS_RECOMMENDED_LEVEL}+ 입니다 (${startFloor}F = 필드 T${abyssFloorTier(startFloor)} 몬스터). 매우 위험합니다!`, 4200);
    }
    ensureDom();
    fetchGlobalJackpot();
    carryPot = 0;
    carryLoot = emptyLootVault();
    tools = { detector: 2, clairvoyance: 2, sealScroll: 2 };
    showLoading(`PRISON ABYSS · ${startFloor}F (T${abyssFloorTier(startFloor)})`, "10개 방 랜덤 배치 · 포커 덱 셔플 중...", 780, () => {
      mode = "tower_interior";
      document.body.classList.add("tower-interior-mode");
      document.getElementById("towerStage")?.classList.add("open");
      loadFloor(startFloor);
      startLoop();
      if (playTone) playTone(260, 0.22, "sine", 0.12, 0, 520);
      showBanner(`PRISON ABYSS ${startFloor}F (T${abyssFloorTier(startFloor)}) 입장! 10개 방을 탐험해 포커 카드 7장을 모으세요.`, 4200, "ok");
    });
  }

  function abandonTower(reason = null) {
    if (mode !== "tower_interior") return;
    const lostPot = floorPot + carryPot;
    if (lostPot > 0) {
      contributeGlobalJackpot(lostPot, reason ? "death_forfeit" : "abandon_forfeit");
    }
    const lostBet = floorBetStone;
    floorPot = 0; carryPot = 0; floorBetStone = 0; floorBetDone = false;
    pendingLoot = emptyLootVault();
    carryLoot = emptyLootVault();
    document.getElementById("faBetModal")?.classList.remove("open");
    exitTowerCore(reason || (lostPot > 0 || lostBet > 0
      ? `중도 포기! 미확정 자금풀 ${lostPot.toLocaleString()}G 잭팟 적립${lostBet > 0 ? ` · 배팅 골드 ${gU(lostBet)} 소멸` : ""}`
      : "Abyss Gate 입구로 복귀했습니다."));
  }

  function exitTowerCore(msg) {
    showLoading("ABYSS GATE · RETURN", "아이슬란드 Abyss Gate 입구로 복귀 중...", 560, () => {
      stopLoop();
      mode = "overworld";
      keysDown.clear();
      document.getElementById("faPokerModal")?.classList.remove("open");
      document.body.classList.remove("tower-interior-mode");
      document.getElementById("towerStage")?.classList.remove("open");
      try { map?.invalidateSize(); } catch (_) {}
      setGateLeash(true);
      onWarpToGate?.(FROZEN_ABYSS_LANDMARK.lat - 0.00026, FROZEN_ABYSS_LANDMARK.lng, FROZEN_ABYSS_LANDMARK.lat, FROZEN_ABYSS_LANDMARK.lng);
      updateHUD?.();
      saveLocal?.();
      if (msg) showBanner(msg, 5200, "ok");
    });
  }

  // ---------- 5. Final Boss Defeated → Poker Table & 3 Fates ----------
  async function openBossPokerTable() {
    if (!floorLab) return;
    pokerResolved = false;
    const modal = document.getElementById("faPokerModal");
    if (!modal) return;
    await fetchGlobalJackpot();
    const totalPot = floorPot + carryPot;
    const totalLoot = mergeLootVaults(pendingLoot, carryLoot);
    const playerHole2 = collectedCards.slice(0, 2);
    const community5 = collectedCards.slice(2, 7);
    const pBest = evaluateBestHand([...playerHole2, ...community5]);
    const jpTier = JACKPOT_PAYOUT_TIERS[pBest.cat] || null;
    const jpHint = jpTier
      ? ` · 🔥 ${jpTier.name} 승리 시 글로벌 잭팟 ${jpTier.pct}% (+${Math.floor(abyssJackpot * jpTier.pct / 100).toLocaleString()}G)!`
      : " (플러쉬 10% · 풀하우스 20% · 포카드 30% · 스플 50% · 로티플 100%)";

    document.getElementById("faPokerTitle").textContent = `${currentFloor}F (T${floorLab.tier}) 최종 보스 격파 · 텍사스 홀덤`;
    document.getElementById("faPokerPotBox").innerHTML = `
      <div><span>누적 자금풀 (POT)</span><b>${totalPot.toLocaleString()} G</b></div>
      <div><span>보관 아이템</span><b>${formatLootVaultText(totalLoot)}</b></div>
      <div><span>전 유저 공유 잭팟</span><b>${abyssJackpot.toLocaleString()} G</b></div>
      ${floorBetStone > 0 ? `<div><span>🪙 골드 배팅</span><b style="color:#fde047;">${gU(floorBetStone)} (포커 승리 시 +${gU(floorBetStone * 2)} / 안전보상 시 소멸)</b></div>` : ""}
    `;
    document.getElementById("faBossHandLbl").textContent = "(비공개 2장 · 공용 5장과 조합해 판정)";
    document.getElementById("faBossCardRow").innerHTML = floorLab.bossHoleCards.map((c) => cardHtml(c, true)).join("");
    const commRow = document.getElementById("faCommunityCardRow");
    if (commRow) commRow.innerHTML = community5.map((c) => cardHtml(c, false)).join("");
    document.getElementById("faPlayerHandLbl").textContent = `→ ${pBest.name}${jpHint}`;
    document.getElementById("faPlayerCardRow").innerHTML = playerHole2.map((c) => cardHtml(c, false)).join("");

    const resEl = document.getElementById("faPokerResult");
    resEl.style.display = "none";
    resEl.className = "fa-poker-result";
    document.getElementById("faFateBtns").style.display = "grid";
    const canNext = currentFloor < FROZEN_ABYSS_LANDMARK.maxFloor;
    document.getElementById("faFateBank").style.display = canNext ? "block" : "none";
    const bankTitle = document.getElementById("faFateBankTitle");
    if (bankTitle && canNext) bankTitle.textContent = `C. 보상 적립 후 ${currentFloor + 1}F (T${abyssFloorTier(currentFloor + 1)})`;
    document.getElementById("faPokerContinueBtn").style.display = "none";

    modal.classList.add("open");
  }

  function grantLootToPlayer(goldAmt, lootObj) {
    // 1) 필드 골드 완전 동기화 (creditGp -> state.gpBalance + gpJournal -> DB)
    if (goldAmt > 0) {
      try { creditGp?.(goldAmt, "prison_abyss_reward", `프리즌 어비스 ${currentFloor}F 보상`); } catch (_) {}
      state.player.gold = (state.player.gold || 0) + goldAmt;
    }
    // 2) 필드 소모품 & 마정석 완전 동기화 (state.player.consumables)
    if (!state.player.consumables) state.player.consumables = {};
    const c = state.player.consumables;
    for (const k of ["magicStone", "hpPotion", "mpPotion", "weaponScroll", "armorScroll", "protectScroll"]) {
      const add = Number(lootObj?.[k] || 0);
      if (add > 0) c[k] = (c[k] || 0) + add;
    }
    // 3) 필드 장비 인벤토리 완전 동기화 (state.player.inventory)
    if (Array.isArray(lootObj?.gears) && lootObj.gears.length > 0) {
      if (!Array.isArray(state.player.inventory)) state.player.inventory = [];
      const usedUids = new Set([...state.player.inventory.map((x) => x?.uid), ...Object.values(state.player.equipment || {})].filter(Boolean));
      for (const g of lootObj.gears) {
        if (!g?.itemId || (ITEM_CATALOG && !ITEM_CATALOG[g.itemId])) continue;
        if (state.player.inventory.length >= 40) break;
        let uid = `abyss_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        while (usedUids.has(uid)) uid = `abyss_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        usedUids.add(uid);
        state.player.inventory.push({ uid, itemId: g.itemId, enchant: g.enchant || 0 });
      }
    }
    // 4) 어비스 특수 재료
    const bag = ensureAbyssBag();
    bag.iceCrystal += lootObj.iceCrystal || 0;
    bag.frozenSoul += lootObj.frozenSoul || 0;
    bag.abyssHeart += lootObj.abyssHeart || 0;

    updateHUD?.();
    saveLocal?.();
    // 5) 마정석·골드·인벤토리 즉시 클라우드 동기화 (마이페이지 마정석 반영!)
    try { syncProfileToSupabase?.(); } catch (_) {}
  }

  async function resolveFate(choice) {
    if (pokerResolved || !floorLab) return;
    pokerResolved = true;
    const totalPot = floorPot + carryPot;
    const totalLoot = mergeLootVaults(pendingLoot, carryLoot);
    const resEl = document.getElementById("faPokerResult");
    const contBtn = document.getElementById("faPokerContinueBtn");
    document.getElementById("faFateBtns").style.display = "none";

    let nextAction = () => {
      document.getElementById("faPokerModal")?.classList.remove("open");
      if (currentFloor < FROZEN_ABYSS_LANDMARK.maxFloor) {
        const nf = currentFloor + 1;
        const nTitle = FLOOR_TITLES[nf] || `${nf}층`;
        showLoading(`PRISON ABYSS · ${currentFloor}F → ${nf}F (T${abyssFloorTier(nf)})`, `${nf}F ${nTitle} (T${abyssFloorTier(nf)}) 진입 중...`, 780, () => {
          loadFloor(nf);
          showBanner(`PRISON ABYSS ${nf}F (T${abyssFloorTier(nf)}) 시작! 새로운 10개 방에서 7장의 카드를 모으세요.`, 4200, "ok");
        });
      } else {
        exitTowerCore(`PRISON ABYSS 12F (T12) 완전 정복! Abyss Gate 입구로 귀환했습니다.`);
      }
    };

    if (choice === "safe") {
      // A. 안전 보상: 50% 확보, 나머지 50% 전 유저 공유 잭팟 귀속 + 배팅 골드 소멸!
      const halfPot = Math.floor(totalPot * 0.5);
      const halfLoot = halfLootVault(totalLoot);
      const lostBet = floorBetStone;
      floorBetStone = 0;
      await contributeGlobalJackpot(totalPot - halfPot, "safe_half");
      grantLootToPlayer(halfPot, halfLoot);
      floorPot = 0; carryPot = 0;
      pendingLoot = emptyLootVault();
      carryLoot = emptyLootVault();

      resEl.className = "fa-poker-result safe";
      resEl.innerHTML = `<strong>안전한 보상 확정!</strong><span>+${halfPot.toLocaleString()} G · ${formatLootVaultText(halfLoot)} 획득 (나머지 50% 공유 잭팟 적립${lostBet > 0 ? ` · <b style="color:#fca5a5;">배팅 골드 ${gU(lostBet)} 소멸</b>` : ""})</span>`;
      if (SFX?.drop) SFX.drop();
    } else if (choice === "bank" && currentFloor < FROZEN_ABYSS_LANDMARK.maxFloor) {
      // C. 전부 보관 후 다음 층 진입 (포커 승부 미진행으로 해당 층 배팅 소멸)
      const lostBet = floorBetStone;
      floorBetStone = 0;
      carryPot = totalPot;
      carryLoot = totalLoot;
      floorPot = 0;
      pendingLoot = emptyLootVault();
      resEl.className = "fa-poker-result safe";
      resEl.innerHTML = `<strong>보상 전액 보관 완료!</strong><span>${carryPot.toLocaleString()} G 및 [${formatLootVaultText(carryLoot)}]을 적립한 상태로 ${currentFloor + 1}F (T${abyssFloorTier(currentFloor + 1)})에 도전합니다!${lostBet > 0 ? ` (<b style="color:#fca5a5;">포커 미도전으로 배팅 ${lostBet.toLocaleString()}💎 소멸</b>)` : ""}</span>`;
      if (playTone) playTone(440, 0.2, "triangle", 0.12, 0, 660);
    } else {
      // B. 운명의 포커 승부! 텍사스 홀덤: 보스 홀카드 2장 공개 + 공용 5장 공유 판정!
      const curBet = floorBetStone;
      floorBetStone = 0; floorBetDone = false;
      const playerHole2 = collectedCards.slice(0, 2);
      const community5 = collectedCards.slice(2, 7);
      const bossHole2 = floorLab.bossHoleCards;
      document.getElementById("faBossCardRow").innerHTML = bossHole2.map((c) => cardHtml(c, false)).join("");
      const pBest = evaluateBestHand([...playerHole2, ...community5]);
      const bBest = evaluateBestHand([...bossHole2, ...community5]);
      document.getElementById("faBossHandLbl").textContent = `→ ${bBest.name} (홀카드 2장 + 공용 5장 중 최선 5장)`;
      const cmp = compareHands(pBest, bBest);

      if (cmp > 0) {
        // 족보별 글로벌 공유 잭팟 지급 + 골드 배팅 2배 지급!
        const jpRes = await claimGlobalJackpot(pBest.cat);
        const jpBonus = jpRes.payout || 0;
        let betWinTxt = "";
        if (curBet > 0) {
          const winPay = curBet * 2;
          const pRes = await payoutStoneBet(winPay, "prison_abyss_poker_win");
          if (pRes.ok) {
            betWinTxt = ` · <b style="color:#7dd3fc;">🪙 배팅 2배 수익 +${gU(winPay)} 획득!</b>`;
            showBanner(`🪙 [PRISON ABYSS 포커 승리!] 배팅 2배 수익 +${gU(winPay)} 획득!!`, 6000, "ok");
          }
        }
        grantLootToPlayer(totalPot + jpBonus, totalLoot);
        resEl.className = "fa-poker-result win";
        if (jpBonus > 0) {
          resEl.innerHTML = `<strong>🎰 잭팟 대박! 운명의 포커 승리! (${pBest.name} vs ${bBest.name})</strong><span>자금풀 ${totalPot.toLocaleString()}G + 글로벌 잭팟 ${jpRes.pct}% (${jpRes.handName}: +${jpBonus.toLocaleString()}G) & [${formatLootVaultText(totalLoot)}] 100% 획득!${betWinTxt}</span>`;
          showBanner(`🎰 [PRISON ABYSS 잭팟!] ${jpRes.handName}로 글로벌 잭팟 ${jpRes.pct}% (+${jpBonus.toLocaleString()}G) 획득!!`, 6500, "ok");
        } else {
          resEl.innerHTML = `<strong>운명의 포커 승리! (${pBest.name} vs ${bBest.name})</strong><span>자금풀 ${totalPot.toLocaleString()}G & [${formatLootVaultText(totalLoot)}] 100% 획득!${betWinTxt}</span>`;
        }
        if (SFX?.drop) SFX.drop();
      } else if (cmp === 0) {
        const drawPot = Math.floor(totalPot * 0.75);
        let betDrawTxt = "";
        if (curBet > 0) {
          const pRes = await payoutStoneBet(curBet, "prison_abyss_poker_draw");
          if (pRes.ok) betDrawTxt = ` · 🪙 배팅 원금 ${gU(curBet)} 반환`;
        }
        grantLootToPlayer(drawPot, totalLoot);
        await contributeGlobalJackpot(totalPot - drawPot, "poker_draw");
        resEl.className = "fa-poker-result safe";
        resEl.innerHTML = `<strong>무승부! (${pBest.name} = ${bBest.name})</strong><span>자금풀 75%(${drawPot.toLocaleString()}G) 및 [${formatLootVaultText(totalLoot)}] 확보! (25% 공유 잭팟 적립${betDrawTxt})</span>`;
      } else {
        await contributeGlobalJackpot(totalPot, "poker_loss");
        resEl.className = "fa-poker-result lose";
        resEl.innerHTML = `<strong>운명의 포커 패배... (${pBest.name} vs ${bBest.name})</strong><span>자금풀 ${totalPot.toLocaleString()}G가 전 유저 공유 어비스 잭팟으로 귀속되었습니다!${curBet > 0 ? ` (<b style="color:#fca5a5;">배팅 골드 ${gU(curBet)} 소멸</b>)` : ""}</span>`;
        if (playTone) playTone(150, 0.35, "sawtooth", 0.12, 0, 75);
      }
      floorPot = 0; carryPot = 0;
      pendingLoot = emptyLootVault();
      carryLoot = emptyLootVault();
    }

    resEl.style.display = "block";
    contBtn.style.display = "block";
    const nextFl = currentFloor + 1;
    contBtn.textContent = currentFloor < FROZEN_ABYSS_LANDMARK.maxFloor ? `${nextFl}F (T${abyssFloorTier(nextFl)}) ${FLOOR_TITLES[nextFl] || "다음 층"}으로 이동 →` : "Abyss Gate 입구로 귀환";
    contBtn.onclick = nextAction;
  }

  // ---------- 6. HUD & Minimap ----------
  function refreshFloorHud() {
    if (!floorLab || !currentRoom) return;
    document.getElementById("faFloorCode").textContent = `${floorLab.theme.code}·T${floorLab.tier}`;
    document.getElementById("faFloorTitle").textContent = `${floorLab.theme.code} (T${floorLab.tier}) · ${currentRoom.name}`;
    const goalEl = document.getElementById("faFloorGoal");
    const bossOpen = collectedCards.length >= 7;
    goalEl.textContent = bossOpen
      ? `카드 7/7 완성! 심연의 교차로 북쪽 T${floorLab.tier} 보스 방 개방`
      : `카드 ${collectedCards.length}/7 수집 · 필드 T${floorLab.tier} 공·방 동기화`;
    goalEl.classList.toggle("cleared", bossOpen);

    document.getElementById("faPotVal").textContent = `${(floorPot + carryPot).toLocaleString()} G`;
    document.getElementById("faJackpotMini").textContent = `잭팟 ${abyssJackpot.toLocaleString()}G`;
    const betBtn = document.getElementById("faBetBtn");
    if (betBtn) {
      const cLen = collectedCards.length;
      const fixedAmt = getFloorFixedBet(currentFloor);
      const canBet = !floorBetDone && cLen >= 2 && cLen <= 5;
      betBtn.textContent = floorBetDone
        ? `✅ 배팅완료 (${gU(floorBetStone)})`
        : cLen < 2
          ? `⏳ 배팅대기 (${cLen}/2장~)`
          : cLen > 5
            ? `🔒 배팅마감`
            : `🪙 ${gU(fixedAmt)} 배팅 (1회)`;
      betBtn.style.opacity = canBet ? "1" : "0.72";
    }
    document.getElementById("faCntClair").textContent = tools.clairvoyance;
    document.getElementById("faCntDetect").textContent = tools.detector;
    document.getElementById("faCntSeal").textContent = tools.sealScroll;

    // 7-slot Texas Hold'em Card Tray (내 홀카드 2장 | 공용 커뮤니티 5장)
    const tray = document.getElementById("faCardTray");
    if (tray) {
      let html = `<div class="fa-ct-meta"><span>내카드</span><b>${Math.min(2, collectedCards.length)}/2</b></div>`;
      for (let i = 0; i < 2; i++) html += cardHtml(collectedCards[i], !collectedCards[i]);
      html += `<div class="fa-ct-meta" style="margin-left:6px;border-left:1px solid rgba(56,189,248,0.4);padding-left:6px;"><span>공용</span><b>${Math.max(0, collectedCards.length - 2)}/5</b></div>`;
      for (let i = 2; i < 7; i++) html += cardHtml(collectedCards[i], !collectedCards[i]);
      tray.innerHTML = html;
    }

    const coldFill = document.getElementById("faColdFill");
    if (coldFill) {
      coldFill.style.width = `${Math.round(frostbite)}%`;
      coldFill.classList.toggle("warn", frostbite >= 75);
    }

    const boss = currentRoom.monsters.find((m) => m.isBoss && !m.dead);
    const bar = document.getElementById("faBossBar");
    if (bar) {
      if (boss) {
        bar.style.display = "block";
        document.getElementById("faBossName").textContent = boss.name;
        document.getElementById("faBossHpTxt").textContent = `${Math.max(0, Math.round(boss.hp)).toLocaleString()} / ${boss.maxHp.toLocaleString()}`;
        document.getElementById("faBossFill").style.width = `${Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100))}%`;
      } else {
        bar.style.display = "none";
      }
    }
  }

  function drawMinimap() {
    const cv = document.getElementById("faMinimapCanvas");
    const lbl = document.getElementById("faMinimapLbl");
    if (!cv || !floorLab || !currentRoom) return;
    const g = cv.getContext("2d");
    const w = cv.width, h = cv.height;
    g.clearRect(0, 0, w, h);
    g.fillStyle = "rgba(6, 14, 28, 0.92)";
    g.fillRect(0, 0, w, h);

    const isUnsealed = Boolean(floorLab.mapUnsealed);
    const isPeeking = !isUnsealed && Number(floorLab.mapPeekUntil || 0) > Date.now();
    if (lbl) {
      lbl.textContent = isUnsealed
        ? "탐험 지도 (C카드 / !위험)"
        : isPeeking
          ? "🔮 임시 투시·탐지 중..."
          : "🔒 지도 봉인됨 ([봉인해제])";
    }

    // 기본 봉인 상태: [봉인해제]를 누르기 전까지 지도 숨김 (단, 투시/탐지 임시 투영 또는 카드 7장 완성 보스 핑은 예외)
    if (!isUnsealed && !isPeeking) {
      const grad = g.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, 68);
      grad.addColorStop(0, "rgba(56, 189, 248, 0.22)");
      grad.addColorStop(1, "rgba(6, 14, 28, 0.95)");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "rgba(125, 211, 252, 0.35)";
      g.lineWidth = 1.4;
      g.setLineDash([4, 4]);
      g.beginPath(); g.arc(w / 2, h / 2 - 8, 28, 0, Math.PI * 2); g.stroke();
      g.setLineDash([]);
      g.fillStyle = "#bae6fd";
      g.font = "900 18px sans-serif";
      g.textAlign = "center";
      g.fillText("🔒", w / 2, h / 2 - 2);
      g.fillStyle = "#e0f2fe";
      g.font = "800 10px 'Noto Sans KR', sans-serif";
      g.fillText("심연의 얼음 봉인", w / 2, h / 2 + 22);
      g.fillStyle = "#fde047";
      g.font = "800 9.5px 'Noto Sans KR', sans-serif";
      g.fillText(collectedCards.length >= 7 ? "👑 보스 방 개방됨!" : "[봉인해제]로 지도 개방", w / 2, h / 2 + 37);
      return;
    }

    const rooms = Object.values(floorLab.rooms);
    const cellW = 22, cellH = 18;
    const ox = w / 2 - cellW / 2, oy = h - 24;

    if (isUnsealed) {
      g.strokeStyle = "rgba(125, 211, 252, 0.45)";
      g.lineWidth = 2;
      for (const r of rooms) {
        if (!r.visited) continue;
        const rx = ox + r.gx * 26 + cellW / 2, ry = oy + r.gy * 24 + cellH / 2;
        for (const nid of Object.values(r.doors || {})) {
          const nr = floorLab.rooms[nid];
          if (!nr) continue;
          g.beginPath(); g.moveTo(rx, ry); g.lineTo(ox + nr.gx * 26 + cellW / 2, oy + nr.gy * 24 + cellH / 2); g.stroke();
        }
      }
    }

    const adj = new Set();
    for (const r of rooms) {
      if (!r.visited) continue;
      for (const nid of Object.values(r.doors || {})) {
        const nr = floorLab.rooms[nid];
        if (nr && !nr.visited) adj.add(nr.id);
      }
    }

    for (const r of rooms) {
      const x = ox + r.gx * 26, y = oy + r.gy * 24;
      const showBoss = r.id === floorLab.bossRoomId && collectedCards.length >= 7;
      const isCur = r.id === currentRoom.id;
      // 임시 투시/탐지 모드일 때는 현재 위치 + 투시/탐지로 밝혀진 방 + 보스 방만 표시
      if (isPeeking && !isCur && !r.revealedType && !showBoss) continue;

      if ((isUnsealed && r.visited) || isCur || showBoss) {
        g.fillStyle = isCur ? "#facc15" : r.roomType === "boss" ? "#dc2626" : r.cleared ? "#1e3a5f" : "#334155";
        g.strokeStyle = isCur ? "#fef9c3" : showBoss ? "#fde047" : "#7dd3fc";
        g.lineWidth = isCur || showBoss ? 1.8 : 1;
        g.fillRect(x, y, cellW, cellH); g.strokeRect(x, y, cellW, cellH);
        if (r.roomType === "boss") {
          g.fillStyle = "#fef08a"; g.font = "900 9px sans-serif"; g.textAlign = "center";
          g.fillText("B", x + cellW / 2, y + 12);
        }
      } else if ((isUnsealed && adj.has(r.id)) || r.revealedType) {
        g.fillStyle = r.revealedType && r.cardReward ? "rgba(124, 58, 237, 0.78)" : r.revealedType && r.roomType === "danger" ? "rgba(185, 28, 28, 0.72)" : "rgba(30, 41, 59, 0.72)";
        g.strokeStyle = r.revealedType ? "#fde047" : "rgba(148, 163, 184, 0.45)";
        g.lineWidth = 1;
        g.fillRect(x, y, cellW, cellH); g.strokeRect(x, y, cellW, cellH);
        g.fillStyle = "#f8fafc"; g.font = "900 9.5px sans-serif"; g.textAlign = "center";
        g.fillText(r.revealedType ? (r.cardReward ? "C" : r.roomType === "danger" ? "!" : "·") : "?", x + cellW / 2, y + 12.5);
      }
    }
  }

  // ---------- 7. Collision, Combat, Room Clear & Card Drop ----------
  // 중앙 무교량 개방형 팔각 석재 바닥 전체 자유 통행 허용 (발끝 y+12 기준 · 기존 중앙 4개 구덩이 차단 완전 제거!)
  function isWalkable(x, y, r = 16, isMonster = false) {
    if (!floorLab || !currentRoom) return false;
    const th = floorLab.theme;
    const rx = x / th.roomW;
    const ry = (y + 12) / th.roomH;

    // 1) 동·서·남·북 개방 포털로 이어지는 통로 (넉넉한 폭으로 걸림 없이 통과 허용)
    let onDoorBridge = false;
    if (!isMonster) {
      if (currentRoom.doors.N && Math.abs(rx - 0.5) <= 0.075 && ry >= 0.12 && ry <= 0.34) onDoorBridge = true;
      else if (currentRoom.doors.S && Math.abs(rx - 0.5) <= 0.075 && ry >= 0.78 && ry <= 0.94) onDoorBridge = true;
      else if (currentRoom.doors.W && Math.abs(ry - 0.555) <= 0.068 && rx >= 0.04 && rx <= 0.22) onDoorBridge = true;
      else if (currentRoom.doors.E && Math.abs(ry - 0.555) <= 0.068 && rx >= 0.78 && rx <= 0.96) onDoorBridge = true;
    }

    if (!onDoorBridge) {
      // 2) 바깥 팔각 석재 바닥 경계 (중앙 전면 개방, 4모서리 대각선 외벽만 자연스럽게 제한)
      const minX = 0.14, maxX = 0.86, minY = 0.28, maxY = 0.84, bevel = 0.12;
      if (rx < minX || rx > maxX || ry < minY || ry > maxY) return false;
      if ((rx - minX) + (ry - minY) < bevel) return false;
      if ((maxX - rx) + (ry - minY) < bevel) return false;
      if ((rx - minX) + (maxY - ry) < bevel) return false;
      if ((maxX - rx) + (maxY - ry) < bevel) return false;
    }

    // 3) 수정 기둥 받침대만 가볍게 충돌 처리 (이동 걸림 최소화)
    const padR = Math.max(8, r * 0.6);
    for (const p of currentRoom.pillars) if (Math.hypot(x - p.x, y - p.y) < p.r * 0.65 + padR) return false;
    return true;
  }

  function snapToSafeFloor(x, y, r = 16) {
    if (!floorLab) return { x, y };
    const th = floorLab.theme;
    const candidates = [
      [0.29, 0.41], [0.71, 0.41], [0.29, 0.71], [0.71, 0.71],
      [0.50, 0.55], [0.50, 0.37], [0.50, 0.74], [0.25, 0.55], [0.75, 0.55]
    ];
    let best = { x: th.roomW * 0.5, y: th.roomH * 0.55 }, bestD = Infinity;
    for (const [cx, cy] of candidates) {
      const px = th.roomW * cx, py = th.roomH * cy;
      if (!isWalkable(px, py, r, true)) continue;
      const d = Math.hypot(px - x, py - y);
      if (d < bestD) { bestD = d; best = { x: px, y: py }; }
    }
    return best;
  }

  function tryMoveEntity(ent, dx, dy, r = 16, isMonster = false) {
    if (isWalkable(ent.x + dx, ent.y + dy, r, isMonster)) { ent.x += dx; ent.y += dy; return true; }
    let moved = false;
    if (Math.abs(dx) > 0.01 && isWalkable(ent.x + dx, ent.y, r, isMonster)) { ent.x += dx; moved = true; }
    if (Math.abs(dy) > 0.01 && isWalkable(ent.x, ent.y + dy, r, isMonster)) { ent.y += dy; moved = true; }
    return moved;
  }

  function checkDoorwayTransition() {
    if (roomTransitionLock || !currentRoom || !floorLab) return;
    const th = floorLab.theme, cx = th.roomW / 2, cy = Math.round(th.roomH * 0.54);
    if (currentRoom.doors.N && Math.abs(towerPos.x - cx) < 58 && towerPos.y < Math.round(th.roomH * 0.21)) enterRoom(currentRoom.doors.N, "S", true);
    else if (currentRoom.doors.S && Math.abs(towerPos.x - cx) < 58 && towerPos.y > Math.round(th.roomH * 0.86)) enterRoom(currentRoom.doors.S, "N", true);
    else if (currentRoom.doors.W && Math.abs(towerPos.y - cy) < 58 && towerPos.x < Math.round(th.roomW * 0.11)) enterRoom(currentRoom.doors.W, "E", true);
    else if (currentRoom.doors.E && Math.abs(towerPos.y - cy) < 58 && towerPos.x > Math.round(th.roomW * 0.89)) enterRoom(currentRoom.doors.E, "W", true);
  }

  function addFloat(x, y, text, color = "#fde047", big = false) {
    floatNums.push({ x, y, text, color, big, born: performance.now(), ttl: 920 });
  }
  function addVfx(kind, x, y, color, radius = 72, angle = 0) {
    const ttl = kind === "meteor" ? 760 : kind === "lightning" ? 420 : kind === "ice" ? 600 : kind === "fire" ? 620 : kind === "slash_arc" ? 280 : kind === "buff_circle" ? 750 : 420;
    vfxList.push({ kind, x, y, color, radius, angle, born: performance.now(), ttl });
  }
  function triggerShake(amp = 6, ms = 240) {
    shakeAmp = Math.max(shakeAmp, amp);
    shakeUntil = Math.max(shakeUntil, performance.now() + ms);
  }

  function handleMonsterKilled(m) {
    m.dead = true;
    // 핵심 규칙: 골드를 직접 지급하지 않고 층 자금풀(floorPot)에 적립!
    const potMult = currentRoom?.roomType === "danger" ? 2.0 : 1.0;
    const fieldDrops = typeof rollMonsterDrop === "function" ? rollMonsterDrop(m.tier || currentFloor, Boolean(m.isBoss)) : {};
    const addPot = Math.round((m.potGold + (fieldDrops.bonusGpToken || 0)) * potMult);
    floorPot += addPot;
    state.player.totalKills = (state.player.totalKills || 0) + 1;

    // 필드 드롭 테이블 결과 → 임시 보관함(Loot Vault)에 적립 (포커/안전보상 확정 시 실제 인벤/마정석 동기화!)
    const lootTags = [];
    spawnLootFly(m.x, m.y, "gold", m.isBoss ? 4 : 2);
    if (fieldDrops.potions > 0) { pendingLoot.hpPotion += fieldDrops.potions; lootTags.push(`❤️물약+${fieldDrops.potions}`); spawnLootFly(m.x, m.y, "hpPotion", 1); }
    if (fieldDrops.magicStones > 0) { pendingLoot.magicStone += fieldDrops.magicStones; lootTags.push(`💎마정석+${fieldDrops.magicStones}`); spawnLootFly(m.x, m.y, "magicStone", 1); }
    if (fieldDrops.weaponScrolls > 0) { pendingLoot.weaponScroll += fieldDrops.weaponScrolls; lootTags.push(`📜무기서+${fieldDrops.weaponScrolls}`); spawnLootFly(m.x, m.y, "weaponScroll", 1); }
    if (fieldDrops.armorScrolls > 0) { pendingLoot.armorScroll += fieldDrops.armorScrolls; lootTags.push(`🛡️갑옷서+${fieldDrops.armorScrolls}`); spawnLootFly(m.x, m.y, "armorScroll", 1); }
    if (fieldDrops.protectScrolls > 0) { pendingLoot.protectScroll += fieldDrops.protectScrolls; lootTags.push(`✨보호서+${fieldDrops.protectScrolls}`); spawnLootFly(m.x, m.y, "protectScroll", 1); }
    if (fieldDrops.gearId && (!ITEM_CATALOG || ITEM_CATALOG[fieldDrops.gearId])) {
      pendingLoot.gears.push({ itemId: fieldDrops.gearId, enchant: 0 });
      const meta = ITEM_CATALOG?.[fieldDrops.gearId];
      lootTags.push(`${meta?.icon || "🎒"}${meta?.name || "장비"}`);
      spawnLootFly(m.x, m.y, meta?.slot || "gear", 1);
    }
    // 위험 방 정예(knight) 처치 시 마정석 추가 확률 (층 비례)
    if (m.kind === "knight" && Math.random() < Math.min(0.95, 0.35 + (currentFloor - 1) * 0.08)) {
      pendingLoot.magicStone += 1;
      lootTags.push("💎마정석+1");
      spawnLootFly(m.x, m.y, "magicStone", 1);
    }

    // 프리즌 어비스 특별 아이템 드롭: ❄️아이스 크리스탈 / 👻Frozen Soul / 💜어비스 하트
    const icChance = Math.min(0.85, 0.32 + (currentFloor - 1) * 0.05);
    if (Math.random() < icChance) {
      const icAmt = currentFloor >= 7 ? 2 : 1;
      pendingLoot.iceCrystal += icAmt;
      lootTags.push(`❄️아이스 크리스탈+${icAmt}`);
      spawnLootFly(m.x, m.y, "iceCrystal", 1);
    }
    const fsChance = Math.min(0.65, 0.14 + (currentFloor - 1) * 0.045 + (m.kind === "knight" ? 0.25 : 0));
    if (Math.random() < fsChance) {
      pendingLoot.frozenSoul += 1;
      lootTags.push("👻Frozen Soul+1");
      spawnLootFly(m.x, m.y, "frozenSoul", 1);
    }
    const ahChance = Math.min(0.35, (currentFloor >= 2 ? 0.04 + (currentFloor - 2) * 0.025 : 0.015) + (m.kind === "knight" ? 0.12 : 0));
    if (Math.random() < ahChance) {
      pendingLoot.abyssHeart += 1;
      lootTags.push("💜어비스 하트+1");
      spawnLootFly(m.x, m.y, "abyssHeart", 1);
      showBanner(`💜 희귀 특별 아이템 [어비스 하트] 득템! (보관함 적립)`, 3600, "ok");
    }

    let lvUp = 0;
    try { lvUp = gainExp?.(m.exp) || 0; } catch (_) {}
    if (lvUp > 0) showBanner(`🎉 레벨업! LV.${state.player.level} 달성! (자유 스탯 포인트 +${lvUp * 5})`, 4200, "ok");

    try { trackMissionProgress?.("kill", 1); trackMissionProgress?.("loot", 1); } catch (_) {}
    try {
      addCombatLog?.({
        category: "kill", icon: "❄️",
        title: `[어비스 T${m.tier || currentFloor}] ${m.name} 처치`,
        detail: `자금풀 +${addPot.toLocaleString()}G · +${m.exp} EXP${lootTags.length ? ` · ${lootTags.join(" ")}` : ""}`
      });
    } catch (_) {}

    addFloat(m.x, m.y - 26, `+${addPot.toLocaleString()}G → 자금풀`, "#fde047", true);
    if (lootTags.length) addFloat(m.x, m.y - 46, lootTags.slice(0, 2).join(" "), "#67e8f9", false);
    if (SFX?.kill) SFX.kill(); else if (SFX?.drop) SFX.drop();

    // 방 클리어 체크
    const allDead = currentRoom.monsters.every((x) => x.dead);
    if (allDead && !currentRoom.cleared) {
      currentRoom.cleared = true;
      if (currentRoom.roomType === "boss") {
        // 최종 보스 확정 마정석 & 특별 아이템(아이스 크리스탈 / Frozen Soul / 어비스 하트) 보관
        const bossStones = Math.min(8, 1 + Math.floor(currentFloor * 0.6));
        const bossIc = 2 + currentFloor;
        const bossFs = 1 + Math.floor((currentFloor + 1) / 2);
        const bossAh = currentFloor >= 2 ? Math.max(1, Math.floor(currentFloor / 3)) : 1;
        pendingLoot.magicStone += bossStones;
        pendingLoot.hpPotion += 2;
        pendingLoot.mpPotion += 1;
        pendingLoot.iceCrystal += bossIc;
        pendingLoot.frozenSoul += bossFs;
        pendingLoot.abyssHeart += bossAh;
        spawnLootFly(m.x, m.y, "magicStone", Math.min(3, bossStones));
        spawnLootFly(m.x, m.y, "iceCrystal", 1);
        spawnLootFly(m.x, m.y, "frozenSoul", 1);
        spawnLootFly(m.x, m.y, "abyssHeart", 1);
        addFloat(m.x, m.y - 64, `보스 전리품! 💎+${bossStones} ❄️+${bossIc} 👻+${bossFs} 💜+${bossAh}`, "#e879f9", true);
        refreshFloorHud();
        setTimeout(() => openBossPokerTable(), 620);
        return;
      }
      if (currentRoom.cardReward) {
        const card = currentRoom.cardReward;
        currentRoom.cardReward = null;
        collectedCards.push(card);
        addFloat(towerPos.x, towerPos.y - 52, `카드 획득! ${card.label}${card.sym} (${collectedCards.length}/7)`, "#e879f9", true);
        if (collectedCards.length >= 7) {
          showBanner(`포커 카드 7장 완성! [심연의 교차로] 북쪽 최종 보스 방 입구가 열렸습니다!`, 5000, "ok");
          if (playTone) playTone(523, 0.3, "triangle", 0.14, 0, 1046);
        } else {
          showBanner(`방 클리어! 포커 카드 [${card.label}${card.sym}] 획득 (${collectedCards.length}/7)`, 3400, "ok");
        }
      } else {
        const bonusPot = currentRoom.roomType === "danger" ? 1200 : 400;
        floorPot += bonusPot;
        pendingLoot.iceCrystal += 1;
        showBanner(`방 클리어! (카드 없음 · 자금풀 +${bonusPot.toLocaleString()}G & Ice Crystal +1 보관)`, 3200);
      }
      drawMinimap();
    }
    updateHUD?.();
    refreshFloorHud();
  }

  function castSkill(skillId) {
    if (mode !== "tower_interior" || !currentRoom || !state.player?.created) return false;
    const sk = SKILLS[skillId];
    if (!sk || state.player.hp <= 0) return false;
    const allowed = CLASS_SKILLS[state.player.charClass] || CLASS_SKILLS.valkyrie_knight;
    if (!allowed.includes(skillId)) return false;

    const now = Date.now();
    if ((state.skillCooldowns[skillId] || 0) > now) return true;
    const dNow = calcStats();
    const mpCost = skillMpCost(sk, dNow.maxMp);
    if (state.player.mp < mpCost) { showBanner(`💧 MP가 부족합니다! (${sk.name}: MP ${mpCost.toLocaleString()} 필요)`); return true; }

    const isMagicSkill = Boolean(sk.magic || sk.mpPct > 0);
    // 활 장착 시 화살 소모 동기화 (비마법 공격일 때 필드와 동일)
    const wepMeta = typeof getEquippedWeaponMeta === "function" ? getEquippedWeaponMeta(state.player) : null;
    if (sk.kind !== "heal" && sk.kind !== "buff" && !isMagicSkill && wepMeta?.weaponKind === "bow") {
      if ((state.player.consumables?.arrow || 0) <= 0) {
        showBanner("🏹 화살이 부족합니다! 상점에서 화살을 보충하거나 근접 무기로 교체하세요.");
        return true;
      }
      state.player.consumables.arrow -= 1;
    }

    state.player.mp -= mpCost;
    const braveMult = now < (state.player.braveBuffUntil || 0) ? 0.5 : 1.0;
    state.skillCooldowns[skillId] = now + Math.round(sk.cd * braveMult);

    const sLv = Math.max(1, Math.min(12, Math.floor(Number(state.player?.skillLevels?.[skillId] || 1))));
    const sScale = Number((1 + (sLv - 6) * 0.1).toFixed(2));

    const perfNow = performance.now();
    // 💖 회복 / 📯 버프 스킬 — 필드와 동일하게 state.player._skillBuff 사용!
    if (sk.kind === "heal" || sk.kind === "buff") {
      playerAnim.castUntil = perfNow + 480;
      playerAnim.castColor = sk.color || "#4ade80";
      if (sk.kind === "heal") {
        const healAmt = Math.round(dNow.maxHp * (sk.healPct || 0.25) * sScale);
        state.player.hp = Math.min(dNow.maxHp, state.player.hp + healAmt);
        addFloat(towerPos.x, towerPos.y - 34, `+${healAmt.toLocaleString()} HP (Lv.${sLv})`, "#4ade80", true);
      } else if (sk.buff) {
        const atkB = sk.buff.atk ? Number((1 + (sk.buff.atk - 1) * sScale).toFixed(3)) : 1;
        const defB = sk.buff.def ? Number((1 + (sk.buff.def - 1) * sScale).toFixed(3)) : 1;
        state.player._skillBuff = { id: sk.id, atk: atkB, def: defB, until: now + (sk.buff.ms || 8000) };
        addFloat(towerPos.x, towerPos.y - 34, `${sk.icon || "📯"} ${sk.name} Lv.${sLv}!`, sk.color || "#fde047", true);
        showBanner(`${sk.icon || "📯"} ${sk.name} Lv.${sLv} — ${sk.desc || "버프 발동"}`, 2600, "ok");
      }
      addVfx("buff_circle", towerPos.x, towerPos.y, sk.color || "#4ade80", 88);
      if (SFX?.heal) SFX.heal();
      updateHUD?.();
      return true;
    }

    const fx = sk.fx || "slash";
    const rangePx = Math.max(145, (sk.radiusM || 30) * 5.2);
    let target = currentRoom.monsters.find((m) => m.id === targetMobId && !m.dead);
    if (!target || Math.hypot(target.x - towerPos.x, target.y - towerPos.y) > rangePx + 140) {
      let best = null, bestD = rangePx + 130;
      for (const m of currentRoom.monsters) {
        if (m.dead) continue;
        const d = Math.hypot(m.x - towerPos.x, m.y - towerPos.y);
        if (d < bestD) { bestD = d; best = m; }
      }
      target = best;
    }

    const ang = target ? Math.atan2(target.y - towerPos.y, target.x - towerPos.x) : (towerPos.facing >= 0 ? 0 : Math.PI);
    towerPos.facing = Math.cos(ang) >= 0 ? 1 : -1;
    playerAnim.attackUntil = perfNow + Math.round(340 * braveMult);
    playerAnim.attackAngle = ang;
    playerAnim.attackColor = sk.color || "#fde047";
    playerAnim.lungeX = Math.cos(ang) * 18;
    playerAnim.lungeY = Math.sin(ang) * 18;
    if (fx !== "slash") { playerAnim.castUntil = perfNow + 420; playerAnim.castColor = sk.color || "#38bdf8"; }

    const cx = target ? target.x : towerPos.x + Math.cos(ang) * 78;
    const cy = target ? target.y : towerPos.y + Math.sin(ang) * 78;
    const hitRadius = Math.max(92, (sk.radiusM || 25) * 3.3);

    // 필드와 동일한 스킬 사운드 & 스킬별 VFX 재생
    if (SFX && typeof SFX[fx] === "function") SFX[fx]();
    else if (playTone) playTone(fx === "meteor" ? 130 : 340, 0.13, "sawtooth", 0.1, 0, 95);

    if (fx === "slash") {
      addVfx("slash_arc", towerPos.x + Math.cos(ang) * 28, towerPos.y + Math.sin(ang) * 28, sk.color || "#fde047", 58, ang);
    } else {
      addVfx("buff_circle", towerPos.x, towerPos.y, sk.color || "#38bdf8", 68);
      addVfx(fx, cx, cy, sk.color || "#38bdf8", hitRadius, ang);
      if (fx === "meteor") triggerShake(10, 420);
      else if (fx === "fire") triggerShake(6, 240);
    }

    // 정령탄(Soulshot) ×1.5 동기화
    let ssMult = 1.0;
    if (state.player.soulshotEnabled !== false && (state.player.consumables?.soulshot || 0) > 0) {
      state.player.consumables.soulshot -= 1;
      ssMult = 1.5;
    }

    let hitCount = 0;
    for (const m of currentRoom.monsters) {
      if (m.dead) continue;
      if (Math.hypot(m.x - cx, m.y - cy) <= hitRadius + m.r) {
        const isCrit = Math.random() < (dNow.critChance || 0.12);
        // 필드 damageMonster()와 완전히 동일한 데미지 공식 + 스킬 레벨(Lv.6 = 100%) 동기화!
        const raw = dNow.atk * (sk.mult || 1) * sScale * ssMult * (isMagicSkill ? (dNow.spellPower || 1) : 1.0) * (isCrit ? 1.65 : 1.0);
        const dmg = Math.max(15, Math.round((raw - (m.def || 0) * 0.45) * (0.92 + Math.random() * 0.16)));
        m.hp -= dmg;
        m.hitFlash = perfNow + 160;
        // 넉백 & 타격 스파크
        const kLen = Math.max(1, Math.hypot(m.x - towerPos.x, m.y - towerPos.y));
        m.knockX = ((m.x - towerPos.x) / kLen) * (isCrit ? 14 : 8);
        m.knockY = ((m.y - towerPos.y) / kLen) * (isCrit ? 14 : 8);
        addVfx("impact", m.x, m.y, isMagicSkill ? "#a5b4fc" : (isCrit ? "#fde047" : "#fecaca"), isCrit ? 48 : 30);
        if (isCrit) {
          if (SFX?.crit) SFX.crit();
          triggerShake(4, 150);
        }
        if (sk.freezeMs) m.frozenUntil = now + sk.freezeMs;
        addFloat(m.x + (Math.random() - 0.5) * 20, m.y - 26, isCrit ? `CRITICAL! -${dmg.toLocaleString()}` : `-${dmg.toLocaleString()}`, isCrit ? "#fde047" : "#f8fafc", isCrit);
        hitCount += 1;
        if (m.hp <= 0) handleMonsterKilled(m);
      }
    }
    if (hitCount === 0 && target) moveTarget = { x: target.x, y: target.y };
    updateHUD?.();
    refreshFloorHud();
    return true;
  }

  function interactProp(p) {
    if (!p) return;
    if (p.kind === "portal") { abandonTower(); return; }
    if (p.kind === "merchant") { openAbyssMerchantModal(); return; }
    if (p.kind === "altar") {
      frostbite = 0;
      const now = Date.now();
      if (now - (p.usedAt || 0) < 12000) { showBanner("얼음 제단의 푸른 불꽃이 한기를 녹였습니다."); return; }
      p.usedAt = now;
      const d = calcStats();
      state.player.mp = Math.min(d.maxMp, state.player.mp + Math.round(d.maxMp * 0.7));
      state.player.hp = Math.min(d.maxHp, state.player.hp + Math.round(d.maxHp * 0.5));
      addVfx("buff_circle", p.x, p.y, "#7dd3fc", 95);
      addFloat(towerPos.x, towerPos.y - 34, "한기 제거 · HP/MP 회복!", "#7dd3fc", true);
      if (SFX?.heal) SFX.heal();
      updateHUD?.(); refreshFloorHud();
      return;
    }
    if (p.kind === "chest" && !p.opened) {
      p.opened = true;
      p.openedAt = performance.now();
      const r = p.reward || {};
      const gotParts = [];
      if (r.potGold) {
        floorPot += r.potGold;
        gotParts.push(`🪙+${r.potGold.toLocaleString()}G`);
        spawnLootFly(p.x, p.y, "gold", 3);
      }
      // 마정석 드롭 판정 (필드 동기화)
      if (r.magicStoneChance && Math.random() < r.magicStoneChance) {
        const msCnt = r.magicStoneMax > 1 && Math.random() < 0.45 ? 2 : 1;
        pendingLoot.magicStone += msCnt;
        gotParts.push(`💎마정석+${msCnt}`);
        spawnLootFly(p.x, p.y, "magicStone", msCnt);
      }
      // 필드 물약 & 강화 주문서
      if (r.hpPotion) { pendingLoot.hpPotion += r.hpPotion; gotParts.push(`❤️물약+${r.hpPotion}`); spawnLootFly(p.x, p.y, "hpPotion", 1); }
      if (r.mpPotion) { pendingLoot.mpPotion += r.mpPotion; spawnLootFly(p.x, p.y, "mpPotion", 1); }
      if (r.scrollChance && Math.random() < r.scrollChance) {
        if (Math.random() < 0.5) { pendingLoot.weaponScroll += 1; gotParts.push("📜무기서+1"); }
        else { pendingLoot.armorScroll += 1; gotParts.push("🛡️갑옷서+1"); }
        spawnLootFly(p.x, p.y, "weaponScroll", 1);
      }
      // 필드 장비 드롭 판정 (보물상자는 티어 드롭 2회 굴림!)
      if (typeof rollMonsterDrop === "function") {
        const d1 = rollMonsterDrop(floorLab?.tier || currentFloor, false);
        const d2 = rollMonsterDrop(floorLab?.tier || currentFloor, false);
        const gearId = d1?.gearId || d2?.gearId;
        if (gearId && (!ITEM_CATALOG || ITEM_CATALOG[gearId])) {
          pendingLoot.gears.push({ itemId: gearId, enchant: 0 });
          const meta = ITEM_CATALOG?.[gearId];
          gotParts.push(`${meta?.icon || "🎒"}${meta?.name || "장비"}`);
          spawnLootFly(p.x, p.y, meta?.slot || "gear", 1);
        }
      }
      // 어비스 특별 아이템 (아이스 크리스탈 / Frozen Soul / 어비스 하트) + 탐험 도구
      if (r.iceCrystal) { pendingLoot.iceCrystal += r.iceCrystal; gotParts.push(`❄️아이스 크리스탈+${r.iceCrystal}`); spawnLootFly(p.x, p.y, "iceCrystal", 1); }
      if (r.frozenSoul) { pendingLoot.frozenSoul += r.frozenSoul; gotParts.push(`👻Frozen Soul+${r.frozenSoul}`); spawnLootFly(p.x, p.y, "frozenSoul", 1); }
      if (r.abyssHeart) { pendingLoot.abyssHeart += r.abyssHeart; gotParts.push(`💜어비스 하트+${r.abyssHeart}`); spawnLootFly(p.x, p.y, "abyssHeart", 1); }
      if (r.bonusTool && tools[r.bonusTool] !== undefined) tools[r.bonusTool] += 1;

      addVfx("buff_circle", p.x, p.y, p.isDangerChest ? "#fde047" : "#38bdf8", 95);
      addFloat(p.x, p.y - 30, gotParts.slice(0, 3).join(" · ") || "보물상자 개봉!", "#fde047", true);
      showBanner(`🎁 ${p.label} 개봉! [${gotParts.join(" · ")}] → 보관함 적립`, 3800, "ok");
      if (SFX?.drop) SFX.drop();
      refreshFloorHud();
    }
  }

  // ---------- 8. Inputs & Loop ----------
  function bindCanvasInputs(canvas) {
    canvas.addEventListener("pointerdown", (e) => {
      if (mode !== "tower_interior" || !currentRoom || roomTransitionLock) return;
      const rect = canvas.getBoundingClientRect();
      const wx = e.clientX - rect.left + (towerPos.x - rect.width / 2);
      const wy = e.clientY - rect.top + (towerPos.y - rect.height / 2);

      for (const m of currentRoom.monsters) {
        if (!m.dead && Math.hypot(wx - m.x, wy - m.y) <= m.r + 26) {
          targetMobId = m.id;
          if (Math.hypot(m.x - towerPos.x, m.y - towerPos.y) <= 155) {
            castSkill((CLASS_SKILLS[state.player?.charClass] || CLASS_SKILLS.valkyrie_knight)[0]);
          } else moveTarget = { x: m.x, y: m.y };
          return;
        }
      }
      for (const p of currentRoom.props) {
        if (Math.hypot(wx - p.x, wy - p.y) <= p.r + 22) {
          if (Math.hypot(towerPos.x - p.x, towerPos.y - p.y) <= p.r + 68) interactProp(p);
          else moveTarget = { x: p.x, y: p.y, interactPropId: p.id };
          return;
        }
      }
      moveTarget = { x: wx, y: wy };
      addVfx("tap", wx, wy, "#7dd3fc", 22);
    });
    window.addEventListener("keydown", (e) => {
      if (mode !== "tower_interior") return;
      const tag = (e.target?.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea") return;
      if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
        keysDown.add(e.code); moveTarget = null;
      } else if (e.code === "KeyF" && currentRoom) {
        const nearProp = currentRoom.props.find((p) => Math.hypot(towerPos.x - p.x, towerPos.y - p.y) <= p.r + 75);
        if (nearProp) { e.preventDefault(); interactProp(nearProp); }
      }
    });
    window.addEventListener("keyup", (e) => { keysDown.delete(e.code); });
  }

  function startLoop() {
    stopLoop(); lastFrameTs = performance.now();
    const tick = (ts) => {
      if (mode !== "tower_interior") return;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastFrameTs) / 1000));
      lastFrameTs = ts;
      updateSim(dt, ts); renderFrame(ts);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  }
  function stopLoop() { if (rafId) { cancelAnimationFrame(rafId); rafId = null; } }

  function updateSim(dt, ts) {
    if (!currentRoom || !floorLab || !state.player) return;
    const now = Date.now();
    const moveSpeed = 245 * (now < (state.player.greenBuffUntil || 0) ? 1.5 : 1) * (frostbite >= 80 ? 0.78 : 1) * (now < slowUntil ? 0.55 : 1);

    let vx = 0, vy = 0;
    if (keysDown.has("KeyW") || keysDown.has("ArrowUp")) vy -= 1;
    if (keysDown.has("KeyS") || keysDown.has("ArrowDown")) vy += 1;
    if (keysDown.has("KeyA") || keysDown.has("ArrowLeft")) vx -= 1;
    if (keysDown.has("KeyD") || keysDown.has("ArrowRight")) vx += 1;

    let isMoving = false;
    if (vx !== 0 || vy !== 0) {
      const len = Math.hypot(vx, vy);
      vx = (vx / len) * moveSpeed * dt; vy = (vy / len) * moveSpeed * dt;
      if (vx !== 0) towerPos.facing = vx >= 0 ? 1 : -1;
      isMoving = tryMoveEntity(towerPos, vx, vy, 16);
    } else if (moveTarget) {
      const dx = moveTarget.x - towerPos.x, dy = moveTarget.y - towerPos.y, dist = Math.hypot(dx, dy);
      if (dist <= 12) {
        const pid = moveTarget.interactPropId; moveTarget = null;
        if (pid) { const p = currentRoom.props.find((x) => x.id === pid); if (p) interactProp(p); }
      } else {
        const step = Math.min(dist, moveSpeed * dt);
        const mx = (dx / dist) * step, my = (dy / dist) * step;
        if (mx !== 0) towerPos.facing = mx >= 0 ? 1 : -1;
        isMoving = tryMoveEntity(towerPos, mx, my, 16);
        if (!isMoving) moveTarget = null;
      }
    }
    towerPos.vx = isMoving ? 1 : 0;
    if (isMoving) {
      playerAnim.walkCycle += dt * 11;
      if (ts - playerAnim.lastStepAt > 170) { playerAnim.lastStepAt = ts; footsteps.push({ x: towerPos.x, y: towerPos.y + 14, born: ts, ttl: 550 }); }
      checkDoorwayTransition();
    }
    playerAnim.lungeX *= Math.pow(0.001, dt);
    playerAnim.lungeY *= Math.pow(0.001, dt);

    let nearWarmth = currentRoom.pillars.some((pl) => pl.kind === "crystal" && Math.hypot(towerPos.x - pl.x, towerPos.y - pl.y) < 110)
      || currentRoom.props.some((pr) => pr.kind === "altar" && Math.hypot(towerPos.x - pr.x, towerPos.y - pr.y) < 110)
      || (currentRoom.decors || []).some((dc) => dc.light && Math.hypot(towerPos.x - dc.x, towerPos.y - dc.y) < 105);
    frostbite = nearWarmth ? Math.max(0, frostbite - 24 * dt) : Math.min(100, frostbite + (currentFloor === 2 ? 3.0 : 2.0) * dt);

    for (const tr of currentRoom.traps || []) {
      if (Math.hypot(towerPos.x - tr.x, towerPos.y - tr.y) < tr.r && now > slowUntil + 800) {
        slowUntil = now + 2200;
        addFloat(towerPos.x, towerPos.y - 30, "서리 함정 · 이동 둔화!", "#7dd3fc", false);
      }
    }
    for (const p of currentRoom.props) {
      if (p.kind === "chest" && !p.opened && Math.hypot(towerPos.x - p.x, towerPos.y - p.y) < p.r + 24) interactProp(p);
    }

    const dStats = calcStats();
    // 필드 몬스터 티어(T1~T12) 공격력·방어력 100% 동일 적용 (임의 배율 증폭 없음)
    const dangerMult = 1.0;
    for (const m of currentRoom.monsters) {
      if (m.knockX || m.knockY) {
        m.knockX *= Math.pow(0.0005, dt);
        m.knockY *= Math.pow(0.0005, dt);
      }
      if (m.dead || m.frozenUntil > now) { if (m.windupAt) m.windupAt = 0; continue; }
      const dx = towerPos.x - m.x, dy = towerPos.y - m.y, dist = Math.hypot(dx, dy);
      if (dx !== 0) m.facing = dx >= 0 ? 1 : -1;

      // 근접 공격 예고(윈드업): 붉은 경고 후 타격 — 범위 밖으로 피하면 회피!
      if (m.windupAt) {
        if (ts >= m.windupAt) {
          m.windupAt = 0;
          if (dist <= m.r + 48) {
            addVfx("slash_arc", towerPos.x, towerPos.y, m.isBoss ? "#f43f5e" : "#fb7185", 46, Math.atan2(dy, dx));
            applyPlayerDamage(Math.round(m.atk * dangerMult), dStats.def, m.name, m.x, m.y);
          } else {
            addFloat(towerPos.x, towerPos.y - 40, "회피!", "#a7f3d0", true);
          }
        }
        continue;
      }

      if (m.telegraph) {
        if (ts >= m.telegraph.fireAt) {
          const tg = m.telegraph; m.telegraph = null;
          addVfx("ice", tg.x, tg.y, "#38bdf8", tg.r);
          if (Math.hypot(towerPos.x - tg.x, towerPos.y - tg.y) <= tg.r + 14) applyPlayerDamage(Math.round(m.atk * 1.45 * dangerMult), dStats.def, `${m.name} · 서리 파동`, tg.x, tg.y);
        }
        continue;
      }
      if (m.isBoss && dist < 360 && now - m.lastSkillAt > 4600) {
        m.lastSkillAt = now; m.anim = "attack"; m.animUntil = ts + 450; m.atkDur = 450;
        if (Math.random() < 0.55) {
          m.telegraph = { x: towerPos.x, y: towerPos.y, r: 105, born: ts, fireAt: ts + 1100 };
          addFloat(m.x, m.y - 44, "서리 파동 시전!", "#7dd3fc", true);
          continue;
        } else {
          const len = Math.max(1, dist);
          projectiles.push({ x: m.x, y: m.y, vx: (dx / len) * 350, vy: (dy / len) * 350, dmg: Math.round(m.atk * 1.2 * dangerMult), born: ts, ttl: 1800, src: `${m.name} · 빙결 창` });
        }
      }
      if (dist < 380 && dist > m.r + 24) {
        m.anim = "walk"; tryMoveEntity(m, (dx / dist) * m.speed * dt, (dy / dist) * m.speed * dt, m.r * 0.65, true);
      } else if (dist <= m.r + 30 && now - m.lastAtkAt > (m.isBoss ? 1200 : 1400)) {
        m.lastAtkAt = now; m.anim = "attack"; m.animUntil = ts + 640; m.atkDur = 640;
        m.windupBorn = ts; m.windupAt = ts + (m.isBoss ? 420 : 340);
      } else if (ts > m.animUntil) m.anim = "idle";
    }

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i]; pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      if (ts - pr.born > pr.ttl || !isWalkable(pr.x, pr.y, 4)) { projectiles.splice(i, 1); continue; }
      if (Math.hypot(pr.x - towerPos.x, pr.y - towerPos.y) < 22) {
        applyPlayerDamage(pr.dmg, dStats.def, pr.src || "빙결 창", pr.x - pr.vx * 0.05, pr.y - pr.vy * 0.05);
        addVfx("ice", pr.x, pr.y, "#7dd3fc", 42); projectiles.splice(i, 1);
      }
    }

    hudMaxHp = dStats.maxHp || hudMaxHp;
    if (state.player.mp < dStats.maxMp) state.player.mp = Math.min(dStats.maxMp, state.player.mp + dStats.maxMp * (nearWarmth ? 0.045 : 0.016) * dt);
    const th = floorLab.theme;
    for (const pt of particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; if (pt.x < 0) pt.x += th.roomW; if (pt.y > th.roomH) pt.y -= th.roomH; }

    const coldFill = document.getElementById("faColdFill");
    if (coldFill) { coldFill.style.width = `${Math.round(frostbite)}%`; coldFill.classList.toggle("warn", frostbite >= 75); }

    document.querySelectorAll(".skill-dock [data-skill]").forEach((btn) => {
      const id = btn.dataset.skill;
      const rem = Math.max(0, (state.skillCooldowns[id] || 0) - now);
      const cdEl = btn.querySelector(".slot-cd-txt");
      if (rem > 0) { btn.classList.add("cd"); if (cdEl) cdEl.textContent = (rem / 1000).toFixed(1); }
      else btn.classList.remove("cd");
    });
  }

  function applyPlayerDamage(rawAtk, def, srcName, srcX = null, srcY = null) {
    // calcStats()가 이미 _skillBuff.def 및 성당 축복을 반영하므로 필드와 동일하게 def * 0.45 적용
    const dmg = Math.max(8, Math.round(rawAtk - def * 0.45));
    const d = calcStats();
    const maxHp = Math.max(1, d.maxHp || hudMaxHp || 1);
    hudMaxHp = maxHp;
    const before = state.player.hp;
    state.player.hp = Math.max(0, state.player.hp - dmg);
    const ratio = Math.min(1, dmg / maxHp);
    const nowTs = performance.now();
    playerAnim.hurtUntil = nowTs + 320;
    hpTrail = Math.max(hpTrail, before);
    hpTrailHoldUntil = nowTs + 450;
    hitLog.push({ src: srcName || "알 수 없는 공격", dmg, at: Date.now(), hpAfter: state.player.hp, maxHp });
    if (hitLog.length > 16) hitLog.shift();

    // 피격 방향 · 화면 붉은 플래시 · 넉백 · 강도 비례 흔들림
    let ang = null;
    if (srcX != null && srcY != null) {
      ang = Math.atan2(srcY - towerPos.y, srcX - towerPos.x);
      const kb = 8 + ratio * 60;
      tryMoveEntity(towerPos, -Math.cos(ang) * kb, -Math.sin(ang) * kb, 16);
    }
    hurtFx = { born: nowTs, until: nowTs + 520, amt: Math.min(1, 0.4 + ratio * 7), ang };
    triggerShake(5 + Math.min(14, ratio * 90), 200 + Math.min(220, ratio * 1400));
    addFloat(towerPos.x + (Math.random() - 0.5) * 18, towerPos.y - 40, `-${dmg.toLocaleString()}`, ratio >= 0.08 ? "#f43f5e" : "#fb7185", true);
    if (ratio >= 0.08) addFloat(towerPos.x, towerPos.y - 62, `💥 ${srcName}`, "#fecaca", false);
    if (playTone) {
      playTone(150 - Math.min(60, ratio * 400), 0.12, "square", 0.12, 0, 70);
      playTone(90, 0.16, "sawtooth", 0.07, 0.03, 50);
    }
    if (navigator.vibrate && ratio >= 0.05) { try { navigator.vibrate(Math.min(120, 30 + ratio * 600)); } catch (_) {} }

    const hpPct = state.player.hp / maxHp;
    if (hpPct < 0.3 && before / maxHp >= 0.3 && state.player.hp > 0) {
      showBanner(`⚠️ HP ${Math.round(hpPct * 100)}%! 6번 물약을 쓰거나 몬스터에게서 떨어지세요 (최근 피격: ${srcName})`, 3200);
      if (playTone) { playTone(880, 0.1, "square", 0.08, 0, 660); playTone(880, 0.1, "square", 0.08, 0.18, 660); }
    }
    updateHUD?.();
    if (state.player.hp <= 0) {
      const recap = buildDeathRecap(srcName, dmg, maxHp);
      state.player.hp = Math.max(100, Math.round(maxHp * 0.3));
      const lost = floorPot + carryPot;
      abandonTower(`${srcName}에게 사망! 미확정 자금풀 ${lost.toLocaleString()}G가 프리즌 어비스 잭팟에 적립되었습니다.`);
      setTimeout(() => showDeathRecap(recap, lost), 900);
    }
  }

  function buildDeathRecap(killer, killDmg, maxHp) {
    const nowMs = Date.now();
    const recent = hitLog.filter((h) => nowMs - h.at <= 15000);
    const bySrc = new Map();
    for (const h of recent) {
      const cur = bySrc.get(h.src) || { src: h.src, total: 0, hits: 0 };
      cur.total += h.dmg; cur.hits += 1; bySrc.set(h.src, cur);
    }
    const sources = [...bySrc.values()].sort((a, b) => b.total - a.total);
    const total = recent.reduce((s2, h) => s2 + h.dmg, 0);
    const span = recent.length ? Math.max(1, (nowMs - recent[0].at) / 1000) : 1;
    const def = calcStats().def || 0;
    return {
      killer, killDmg, maxHp, total, span, sources, def,
      last: recent.slice(-6).reverse(),
      floor: currentFloor, tier: floorLab?.tier || currentFloor,
      level: state.player?.level || 1
    };
  }

  function showDeathRecap(rc, lostPot) {
    let el = document.getElementById("faDeathRecap");
    if (!el) {
      el = document.createElement("div");
      el.id = "faDeathRecap";
      el.style.cssText = "position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:rgba(2,6,18,0.72);backdrop-filter:blur(3px);";
      document.body.appendChild(el);
    }
    const dps = Math.round(rc.total / rc.span);
    const tips = [];
    if (rc.level < rc.tier * 5) tips.push(`이 층(T${rc.tier})의 적정 레벨은 Lv.${rc.tier * 5}+ 입니다. 필드에서 성장 후 도전하세요.`);
    if (rc.sources.length >= 2) tips.push("여러 몬스터에게 동시에 둘러싸였습니다. 한 마리씩 끌어내 싸우세요.");
    if (rc.killDmg >= rc.maxHp * 0.2) tips.push("한 방 피해가 매우 큽니다. 붉은 경고 원/서리 파동이 보이면 범위 밖으로 피하세요.");
    tips.push("HP 50% 이하에서 6번(빨간 물약)을 쓰고, 얼음 제단·푸른 화로 근처에서 회복하세요.");
    const row = (h) => `<div style="display:flex;justify-content:space-between;gap:10px;padding:3px 0;border-bottom:1px solid rgba(148,163,184,0.15);"><span style="color:#fecaca;">${h.src}</span><b style="color:#f87171;font-family:monospace;">-${h.dmg.toLocaleString()}</b></div>`;
    el.innerHTML = `
      <div style="width:min(420px,92vw);background:linear-gradient(160deg,#1a0b14,#0b1220);border:1px solid rgba(244,63,94,0.55);border-radius:16px;box-shadow:0 0 40px rgba(244,63,94,0.35);padding:18px 18px 14px;color:#e2e8f0;font-family:'Noto Sans KR',sans-serif;">
        <div style="font-size:20px;font-weight:900;color:#f43f5e;text-align:center;">💀 사망 원인 분석</div>
        <div style="text-align:center;font-size:12px;color:#94a3b8;margin:4px 0 12px;">${rc.floor}F (T${rc.tier}) · 내 레벨 Lv.${rc.level} · 방어력 ${rc.def.toLocaleString()}</div>
        <div style="background:rgba(244,63,94,0.12);border-radius:10px;padding:10px;margin-bottom:10px;">
          <div style="font-size:13px;">결정타: <b style="color:#fda4af;">${rc.killer}</b> <b style="color:#f87171;">-${rc.killDmg.toLocaleString()}</b> (최대 HP의 ${Math.round((rc.killDmg / rc.maxHp) * 100)}%)</div>
          <div style="font-size:12px;color:#cbd5e1;margin-top:4px;">최근 ${rc.span.toFixed(1)}초간 받은 피해 ${rc.total.toLocaleString()} · 초당 ${dps.toLocaleString()}</div>
        </div>
        <div style="font-size:12px;font-weight:800;color:#fca5a5;margin-bottom:4px;">공격한 몬스터</div>
        ${rc.sources.slice(0, 4).map((x) => `<div style="display:flex;justify-content:space-between;font-size:12px;padding:2px 0;"><span>${x.src} ×${x.hits}</span><b style="font-family:monospace;color:#fb7185;">${x.total.toLocaleString()}</b></div>`).join("")}
        <div style="font-size:12px;font-weight:800;color:#fca5a5;margin:10px 0 4px;">마지막 피격 기록</div>
        <div style="font-size:12px;max-height:130px;overflow:auto;">${rc.last.map(row).join("")}</div>
        <div style="font-size:12px;color:#fde68a;margin-top:10px;line-height:1.55;">${tips.map((t) => `💡 ${t}`).join("<br>")}</div>
        ${lostPot > 0 ? `<div style="font-size:11px;color:#94a3b8;margin-top:8px;">미확정 자금풀 ${lostPot.toLocaleString()}G → 잭팟 적립</div>` : ""}
        <button type="button" id="faDeathRecapOk" style="margin-top:12px;width:100%;padding:10px 0;border-radius:10px;border:1px solid rgba(244,63,94,0.6);background:linear-gradient(135deg,#be123c,#7c3aed);color:#fff;font-weight:900;font-size:14px;cursor:pointer;">확인</button>
      </div>`;
    el.style.display = "flex";
    el.querySelector("#faDeathRecapOk")?.addEventListener("click", () => { el.style.display = "none"; });
    hitLog = [];
  }

  // ---------- 9. Canvas Renderer ----------
  function renderFrame(ts) {
    const canvas = document.getElementById("towerCanvas");
    if (!canvas || !currentRoom || !floorLab) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth, h = window.innerHeight;
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr); canvas.height = Math.floor(h * dpr);
    }
    const g = canvas.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    const th = floorLab.theme;
    g.fillStyle = th.bg; g.fillRect(0, 0, w, h);
    g.save();
    let shkX = 0, shkY = 0;
    if (shakeUntil > ts) {
      const rem = (shakeUntil - ts) / 300;
      shkX = (Math.random() - 0.5) * shakeAmp * Math.min(1.5, rem + 0.3);
      shkY = (Math.random() - 0.5) * shakeAmp * Math.min(1.5, rem + 0.3);
    } else {
      shakeAmp = 0;
    }
    g.translate(-(towerPos.x - w / 2) + shkX, -(towerPos.y - h / 2) + shkY);

    // 1. Hand-crafted Frozen Abyss Room Background (방향별 3종 배경 매핑 + 층별 심연 색감 보정)
    const bgVariant = (currentRoom.doors.E && !currentRoom.doors.W) ? "east"
      : (currentRoom.doors.W && !currentRoom.doors.E) ? "west"
      : "all";
    const floorBgUrl = abyssFloorRoomBg(currentFloor);
    if (currentFloor < FROZEN_ABYSS_LANDMARK.maxFloor) getCachedImg(abyssFloorRoomBg(currentFloor + 1)); // 다음 층 방 그림 미리 받기
    let bgImg = floorBgUrl ? getCachedImg(floorBgUrl) : null;
    const floorArtReady = Boolean(bgImg && bgImg.complete && bgImg.naturalWidth > 0);
    if (!floorArtReady) bgImg = getCachedImg(ABYSS_ROOM_BGS[bgVariant]); // 층 전용 방 그림 로딩 전엔 얼음방으로
    const hasBgArt = Boolean(bgImg && bgImg.complete && bgImg.naturalWidth > 0);
    if (hasBgArt) {
      g.drawImage(bgImg, 0, 0, th.roomW, th.roomH);
      // 심층(3F~12F)으로 갈수록 은은한 푸른/보라 심연 색감 오버레이 (층 전용 그림은 이미 테마 색이라 생략)
      if (currentFloor >= 3 && !floorArtReady) {
        const tint = currentFloor >= 9 ? "rgba(15, 10, 38, 0.24)"
          : currentFloor >= 7 ? "rgba(49, 18, 92, 0.18)"
          : currentFloor >= 5 ? "rgba(12, 32, 74, 0.16)"
          : "rgba(14, 116, 144, 0.08)";
        g.fillStyle = tint;
        g.fillRect(0, 0, th.roomW, th.roomH);
      }
    } else {
      g.fillStyle = th.wallFace; g.fillRect(14, 14, th.roomW - 28, th.roomH - 28);
      g.fillStyle = th.wallTop; g.fillRect(14, 14, th.roomW - 28, 38);
      const pad = 54, tile = 48;
      g.fillStyle = th.floorBase; g.fillRect(pad, pad, th.roomW - pad * 2, th.roomH - pad * 2);
      g.fillStyle = th.floorAlt;
      for (let tx = pad; tx < th.roomW - pad; tx += tile) {
        for (let ty = pad; ty < th.roomH - pad; ty += tile) {
          if (((Math.floor(tx / tile) + Math.floor(ty / tile)) & 1) === 0) {
            g.fillRect(tx, ty, Math.min(tile, th.roomW - pad - tx), Math.min(tile, th.roomH - pad - ty));
          }
        }
      }
      g.strokeStyle = "rgba(125,211,252,0.22)"; g.lineWidth = 2;
      g.strokeRect(pad, pad, th.roomW - pad * 2, th.roomH - pad * 2);
    }

    // 2. 얼음 수정 반짝임(Ice Crystal Sparkle) + 중앙 서리 마법진 + 얼음 폭포 냉기 흐름
    const drawIceStar = (sx, sy, sz, rot, col, alpha) => {
      g.save();
      g.translate(sx, sy); g.rotate(rot); g.globalAlpha = alpha;
      g.fillStyle = col;
      g.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        g.lineTo(Math.cos(a) * sz, Math.sin(a) * sz);
        g.lineTo(Math.cos(a + Math.PI / 4) * (sz * 0.2), Math.sin(a + Math.PI / 4) * (sz * 0.2));
      }
      g.closePath(); g.fill();
      g.restore();
    };
    if (hasBgArt) {
      g.save();
      g.globalCompositeOperation = "lighter";
      const rw = th.roomW, rh = th.roomH;
      // 중앙 서리 별빛 마법진 맥동
      const medPulse = 0.22 + 0.16 * Math.sin(ts * 0.003);
      // 층 전용 방 그림이면 그 방 마법진 색으로, 1F 얼음방은 기존 하늘색
      const [gIn, gOut] = (floorArtReady && ABYSS_ROOM_GLOW[ABYSS_FLOOR_ROOM_FILE[currentFloor]]) || [[224, 242, 254], [56, 189, 248]];
      const medY = floorArtReady ? 0.535 : 0.55;
      const medG = g.createRadialGradient(rw * 0.5, rh * medY, 8, rw * 0.5, rh * medY, rw * 0.16);
      medG.addColorStop(0, `rgba(${gIn.join(",")}, ${medPulse * 1.1})`);
      medG.addColorStop(0.55, `rgba(${gOut.join(",")}, ${medPulse * 0.65})`);
      medG.addColorStop(1, `rgba(${gOut.join(",")}, 0)`);
      g.fillStyle = medG;
      g.beginPath(); g.ellipse(rw * 0.5, rh * medY, rw * 0.16, rh * 0.12, 0, 0, Math.PI * 2); g.fill();

      // 얼음 수정 군집 반짝임 포인트 (방 타입별 무너진 수정·구덩이 수정·코너 수정)
      const crystalSpots = [
        [0.33, 0.59, 34], [0.67, 0.59, 34], [0.43, 0.42, 22], [0.57, 0.42, 22],
        [0.45, 0.19, 20], [0.55, 0.19, 20], [0.50, 0.55, 28]
      ];
      if (bgVariant === "east") crystalSpots.push([0.09, 0.55, 42], [0.13, 0.58, 28]);
      else if (bgVariant === "west") crystalSpots.push([0.90, 0.55, 42], [0.85, 0.58, 28], [0.06, 0.90, 36], [0.94, 0.90, 36]);
      else crystalSpots.push([0.06, 0.90, 38], [0.94, 0.90, 38], [0.22, 0.78, 24], [0.78, 0.78, 24]);

      // 얼음 수정 반짝임은 1F 얼음방 그림 위치에 맞춘 것이라 층 전용 방에서는 생략
      if (!floorArtReady) for (let i = 0; i < crystalSpots.length; i++) {
        const [rx, ry, cr] = crystalSpots[i];
        const cxp = rw * rx, cyp = rh * ry;
        const wave = 0.5 + 0.5 * Math.sin(ts * 0.0042 + i * 1.6);
        const glint = Math.pow(0.5 + 0.5 * Math.sin(ts * 0.0078 + i * 2.3), 4);
        const cg = g.createRadialGradient(cxp, cyp, 2, cxp, cyp, cr * (0.95 + wave * 0.35));
        cg.addColorStop(0, `rgba(240, 249, 255, ${0.24 + glint * 0.58})`);
        cg.addColorStop(0.5, `rgba(125, 211, 252, ${0.14 + wave * 0.22})`);
        cg.addColorStop(1, "rgba(56, 189, 248, 0)");
        g.fillStyle = cg;
        g.beginPath(); g.arc(cxp, cyp, cr * (0.95 + wave * 0.35), 0, Math.PI * 2); g.fill();
        drawIceStar(cxp, cyp - 4, 8 + glint * 22, ts * 0.0011 + i, "#ffffff", 0.3 + glint * 0.7);
        drawIceStar(cxp + Math.sin(ts * 0.0028 + i) * 12, cyp - 12, 4 + wave * 8, -ts * 0.0018 + i, "#bae6fd", 0.22 + wave * 0.45);
      }

      // 얼음 폭포 흐르는 물줄기 & 냉기 물보라 파티클
      const falls = [[0.10, 0.25, 0.43], [0.27, 0.14, 0.28], [0.73, 0.14, 0.28], [0.90, 0.25, 0.43]];
      // 물줄기 위치도 1F 얼음방 그림 기준이라 층 전용 방에서는 생략 (그림 속 폭포가 있음)
      if (!floorArtReady) for (let f = 0; f < falls.length; f++) {
        const [fx, fy1, fy2] = falls[f];
        for (let k = 0; k < 5; k++) {
          const prog = ((ts * 0.00055 + f * 0.23 + k * 0.2) % 1);
          const sx = rw * fx + Math.sin(ts * 0.003 + k * 2 + f) * 7;
          const sy = rh * (fy1 + (fy2 - fy1) * prog);
          g.strokeStyle = `rgba(224, 242, 254, ${Math.sin(prog * Math.PI) * 0.55})`;
          g.lineWidth = 2.2;
          g.beginPath(); g.moveTo(sx, sy - 14); g.lineTo(sx, sy + 4); g.stroke();
        }
        // 폭포 하단 냉기 안개 물보라
        const spPulse = 0.22 + 0.14 * Math.sin(ts * 0.005 + f * 1.7);
        const mg = g.createRadialGradient(rw * fx, rh * fy2, 4, rw * fx, rh * fy2, 46);
        mg.addColorStop(0, `rgba(224, 242, 254, ${spPulse})`);
        mg.addColorStop(1, "rgba(125, 211, 252, 0)");
        g.fillStyle = mg;
        g.beginPath(); g.ellipse(rw * fx, rh * fy2, 46, 22, 0, 0, Math.PI * 2); g.fill();
      }
      g.restore();
    }

    // Doorways: 얼음 냉기 회오리 포털 (Ice Frost Vortex Portal)
    const cx = th.roomW / 2, cy = th.roomH / 2, glow = 0.68 + 0.32 * Math.sin(ts * 0.004);
    const drawDoor = (x, y, dw, dh, nextId, lp) => {
      const isBossDoor = nextId === floorLab.bossRoomId;
      const locked = isBossDoor && collectedCards.length < 7;
      const nextRm = floorLab.rooms[nextId];
      const dcx = x + dw / 2, dcy = y + dh / 2;
      const baseR = 36;
      const coreCol = isBossDoor ? (locked ? "#fb7185" : "#fde047") : "#e0f2fe";
      const midCol  = isBossDoor ? (locked ? "#e11d48" : "#f59e0b") : "#38bdf8";
      const outerRgba = isBossDoor
        ? (locked ? "rgba(244,63,94,0)" : "rgba(250,204,21,0)")
        : "rgba(14,165,233,0)";
      const innerRgba = isBossDoor
        ? (locked ? `rgba(251,113,133,${0.48 * glow})` : `rgba(254,240,138,${0.62 * glow})`)
        : `rgba(186,230,253,${0.56 * glow})`;

      g.save();
      g.globalCompositeOperation = "lighter";
      // 1) 냉기 소용돌이 발광 베이스
      const vg = g.createRadialGradient(dcx, dcy, 3, dcx, dcy, baseR * 1.45);
      vg.addColorStop(0, innerRgba);
      vg.addColorStop(0.52, isBossDoor ? (locked ? "rgba(225,29,72,0.22)" : "rgba(245,158,11,0.28)") : "rgba(56,189,248,0.26)");
      vg.addColorStop(1, outerRgba);
      g.fillStyle = vg;
      g.beginPath(); g.arc(dcx, dcy, baseR * 1.45, 0, Math.PI * 2); g.fill();

      // 2) 회전하는 얼음 냉기 회오리 나선 줄기 (4줄기 + 역회전 내부 나선)
      const spin = ts * (locked ? 0.0014 : 0.0036);
      g.save();
      g.translate(dcx, dcy);
      for (let arm = 0; arm < 4; arm++) {
        const startA = spin + (arm * Math.PI) / 2;
        g.strokeStyle = arm % 2 === 0 ? coreCol : midCol;
        g.lineWidth = arm % 2 === 0 ? 2.8 : 2.1;
        g.lineCap = "round";
        g.globalAlpha = 0.72 * glow;
        g.beginPath();
        for (let step = 0; step <= 14; step++) {
          const t = step / 14;
          const ang = startA + t * 2.55;
          const rad = 4 + (1 - t) * (baseR * 1.05);
          const px = Math.cos(ang) * rad;
          const py = Math.sin(ang) * rad;
          if (step === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
        g.stroke();
      }
      // 역회전 내부 소용돌이 링
      g.rotate(-spin * 1.4);
      g.strokeStyle = coreCol;
      g.lineWidth = 1.8;
      g.globalAlpha = 0.85;
      g.setLineDash([9, 7]);
      g.beginPath(); g.arc(0, 0, baseR * 0.56, 0, Math.PI * 2); g.stroke();
      g.setLineDash([]);

      // 3) 회오리 주변을 맴도는 얼음 결정 파편 6개
      for (let s = 0; s < 6; s++) {
        const sa = spin * 1.35 + (s * Math.PI * 2) / 6;
        const sr = baseR * (0.72 + 0.25 * Math.sin(ts * 0.005 + s));
        const sx = Math.cos(sa) * sr, sy = Math.sin(sa) * sr;
        g.fillStyle = s % 2 === 0 ? "#ffffff" : coreCol;
        g.globalAlpha = 0.85;
        g.save(); g.translate(sx, sy); g.rotate(sa + Math.PI / 2);
        g.beginPath(); g.moveTo(6, 0); g.lineTo(-2.5, 2.5); g.lineTo(-2.5, -2.5); g.closePath(); g.fill();
        g.restore();
      }
      // 중심 냉기 코어 별빛
      drawIceStar(0, 0, 10 + 5 * glow, spin * 0.8, "#ffffff", 0.9);
      g.restore();
      g.restore();

      // 4) 가독성 높은 통로 라벨 (네모 박스 없이 깔끔한 외곽선 텍스트)
      const txt = isBossDoor
        ? (locked ? `🔒 최종 보스 방 (${collectedCards.length}/7)` : "👑 최종 보스 성소 입장!")
        : (nextRm?.visited ? nextRm.name : "미탐험 얼음 통로");
      g.save();
      g.font = "900 11.5px 'Noto Sans KR', sans-serif"; g.textAlign = "center";
      g.lineWidth = 3.6; g.strokeStyle = "rgba(2, 8, 22, 0.92)";
      g.strokeText(txt, lp.x, lp.y);
      g.fillStyle = isBossDoor ? (locked ? "#fda4af" : "#fef08a") : "#e0f2fe";
      g.fillText(txt, lp.x, lp.y);
      g.restore();
    };
    const doorCy = Math.round(th.roomH * 0.54);
    if (currentRoom.doors.N) drawDoor(cx - 58, Math.round(th.roomH * 0.08), 116, 44, currentRoom.doors.N, { x: cx, y: Math.round(th.roomH * 0.18) });
    if (currentRoom.doors.S) drawDoor(cx - 58, Math.round(th.roomH * 0.89), 116, 44, currentRoom.doors.S, { x: cx, y: Math.round(th.roomH * 0.86) });
    if (currentRoom.doors.W) drawDoor(Math.round(th.roomW * 0.03), doorCy - 58, 44, 116, currentRoom.doors.W, { x: Math.round(th.roomW * 0.12), y: doorCy + 4 });
    if (currentRoom.doors.E) drawDoor(Math.round(th.roomW * 0.93), doorCy - 58, 44, 116, currentRoom.doors.E, { x: Math.round(th.roomW * 0.88), y: doorCy + 4 });

    // Frost Rune Traps (실감나는 균열 얼음 룬 함정 + 서리 가시 + 냉기 안개)
    for (const tr of currentRoom.traps || []) {
      const trPulse = 0.65 + 0.35 * Math.sin(ts * 0.005 + tr.x * 0.01);
      g.save();
      g.translate(tr.x, tr.y);
      const tg = g.createRadialGradient(0, 0, 4, 0, 0, tr.r * 1.2);
      tg.addColorStop(0, `rgba(186,230,253,${0.26 * trPulse})`);
      tg.addColorStop(0.65, `rgba(56,189,248,${0.18 * trPulse})`);
      tg.addColorStop(1, "rgba(14,116,144,0)");
      g.fillStyle = tg;
      g.beginPath(); g.arc(0, 0, tr.r * 1.2, 0, Math.PI * 2); g.fill();
      // 바닥 얼음 균열 + 회전 룬 링
      g.strokeStyle = `rgba(125,211,252,${0.7 * trPulse})`;
      g.lineWidth = 2;
      g.beginPath(); g.ellipse(0, 0, tr.r, tr.r * 0.72, 0, 0, Math.PI * 2); g.stroke();
      g.save();
      g.scale(1, 0.72);
      g.rotate(ts * 0.0011);
      g.setLineDash([7, 5]);
      g.strokeStyle = "#e0f2fe";
      g.lineWidth = 1.6;
      g.beginPath(); g.arc(0, 0, tr.r * 0.68, 0, Math.PI * 2); g.stroke();
      g.setLineDash([]);
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        g.strokeStyle = "rgba(186,230,253,0.55)";
        g.beginPath(); g.moveTo(Math.cos(a) * 8, Math.sin(a) * 8); g.lineTo(Math.cos(a) * tr.r * 0.92, Math.sin(a) * tr.r * 0.92); g.stroke();
      }
      g.restore();
      // 가장자리 날카로운 얼음 가시 결정 4개
      for (let s = 0; s < 4; s++) {
        const a = (s * Math.PI) / 2 + 0.4;
        const sx = Math.cos(a) * tr.r * 0.74, sy = Math.sin(a) * tr.r * 0.52;
        g.fillStyle = "#bae6fd";
        g.beginPath(); g.moveTo(sx, sy - 11); g.lineTo(sx - 4, sy + 2); g.lineTo(sx + 4, sy + 2); g.closePath(); g.fill();
        g.fillStyle = "#0284c7";
        g.beginPath(); g.moveTo(sx, sy - 11); g.lineTo(sx + 4, sy + 2); g.lineTo(sx, sy + 2); g.closePath(); g.fill();
      }
      g.restore();
    }

    // Room Atmospheric Decors (배경 아트가 없을 때만 구 SVG 장식 렌더 — 배경 아트에 이미 석상·사슬·감옥 포함)
    const pulse = 0.85 + 0.15 * Math.sin(ts * 0.004);
    if (!hasBgArt) for (const dc of currentRoom.decors || []) {
      const sz = dc.size || 48;
      if (dc.light) {
        const flicker = 0.88 + 0.12 * Math.sin(ts * 0.012 + dc.x);
        const rg = g.createRadialGradient(dc.x, dc.y, 4, dc.x, dc.y, 92 * flicker);
        rg.addColorStop(0, "rgba(96,165,250,0.34)");
        rg.addColorStop(0.6, "rgba(56,189,248,0.12)");
        rg.addColorStop(1, "rgba(56,189,248,0)");
        g.fillStyle = rg; g.beginPath(); g.arc(dc.x, dc.y, 92, 0, Math.PI * 2); g.fill();
      }
      g.save();
      g.fillStyle = "rgba(2,6,18,0.5)";
      g.beginPath(); g.ellipse(dc.x, dc.y + sz * 0.34, sz * 0.42, sz * 0.18, 0, 0, Math.PI * 2); g.fill();
      const dImg = getCachedImg(ABYSS_PROP_SPRITES[dc.kind]);
      if (dImg && dImg.complete && dImg.naturalWidth > 0) {
        g.translate(dc.x, dc.y);
        if (dc.flip) g.scale(-1, 1);
        g.globalAlpha = dc.kind === "hanging_chains" ? 0.78 : 0.92;
        g.drawImage(dImg, -sz / 2, -sz / 2, sz, sz);
      }
      g.restore();
    }

    for (let i = footsteps.length - 1; i >= 0; i--) {
      const f = footsteps[i], p = (ts - f.born) / f.ttl;
      if (p >= 1) { footsteps.splice(i, 1); continue; }
      g.fillStyle = `rgba(186,230,253,${(1 - p) * 0.35})`;
      g.beginPath(); g.arc(f.x, f.y, 4 + p * 8, 0, Math.PI * 2); g.fill();
    }
    for (const p of currentRoom.props) drawProp(g, p, ts);

    // Crystal Pillars (다면체 3D 음영 얼음 수정 기둥 군집 + 석재 받침 + 반짝이는 별빛 플레어)
    for (let pi = 0; pi < currentRoom.pillars.length; pi++) {
      const pl = currentRoom.pillars[pi];
      const glint = Math.pow(0.5 + 0.5 * Math.sin(ts * 0.007 + pi * 1.9), 4);
      const rg = g.createRadialGradient(pl.x, pl.y, 6, pl.x, pl.y, 118 * pulse);
      rg.addColorStop(0, `rgba(186,230,253,${0.26 + glint * 0.34})`); rg.addColorStop(1, "rgba(56,189,248,0)");
      g.fillStyle = rg; g.beginPath(); g.arc(pl.x, pl.y, 118, 0, Math.PI * 2); g.fill();

      g.save();
      g.translate(pl.x, pl.y);
      // 바닥 투사 그림자 + 서리 낀 석재 받침대
      g.fillStyle = "rgba(2,6,18,0.72)";
      g.beginPath(); g.ellipse(4, 15, pl.r + 8, pl.r * 0.52, 0, 0, Math.PI * 2); g.fill();
      const baseG = g.createLinearGradient(-pl.r, 0, pl.r, 16);
      baseG.addColorStop(0, "#334155"); baseG.addColorStop(0.5, "#1e293b"); baseG.addColorStop(1, "#0f172a");
      g.fillStyle = baseG;
      g.beginPath(); g.ellipse(0, 10, pl.r * 0.92, pl.r * 0.44, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "rgba(125,211,252,0.45)"; g.lineWidth = 1.2; g.stroke();

      // 보조 측면 수정 파편 2개
      const drawShard = (ox, oy, w, h, tilt) => {
        g.save();
        g.translate(ox, oy);
        g.rotate(tilt);
        // 왼쪽 밝은 면
        const lg = g.createLinearGradient(-w, -h, 0, 0);
        lg.addColorStop(0, "#f0f9ff"); lg.addColorStop(0.45, "#7dd3fc"); lg.addColorStop(1, "#0284c7");
        g.fillStyle = lg;
        g.beginPath(); g.moveTo(0, -h); g.lineTo(-w, -h * 0.25); g.lineTo(-w * 0.72, 4); g.lineTo(0, 8); g.closePath(); g.fill();
        // 오른쪽 음영 면
        const dg = g.createLinearGradient(0, -h, w, 0);
        dg.addColorStop(0, "#bae6fd"); dg.addColorStop(0.5, "#0369a1"); dg.addColorStop(1, "#0c4a6e");
        g.fillStyle = dg;
        g.beginPath(); g.moveTo(0, -h); g.lineTo(w, -h * 0.28); g.lineTo(w * 0.72, 4); g.lineTo(0, 8); g.closePath(); g.fill();
        // 중앙 능선 하이라이트
        g.strokeStyle = "rgba(255,255,255,0.75)"; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(0, -h); g.lineTo(0, 7); g.stroke();
        g.restore();
      };
      drawShard(-13, 6, 9, 32, -0.26);
      drawShard(14, 7, 8, 28, 0.28);
      drawShard(0, 6, 14, 52, 0.02);
      g.restore();

      drawIceStar(pl.x - 2, pl.y - 36, 7 + glint * 18, ts * 0.0014 + pi, "#ffffff", 0.38 + glint * 0.62);
    }

    for (const m of currentRoom.monsters) {
      if (!m.dead && m.telegraph) {
        const tg = m.telegraph, prog = Math.min(1, (ts - tg.born) / Math.max(1, tg.fireAt - tg.born));
        g.fillStyle = `rgba(56,189,248,${0.12 + prog * 0.24})`; g.beginPath(); g.arc(tg.x, tg.y, tg.r, 0, Math.PI * 2); g.fill();
        g.strokeStyle = "#7dd3fc"; g.lineWidth = 2.5; g.beginPath(); g.arc(tg.x, tg.y, tg.r * prog, 0, Math.PI * 2); g.stroke();
      }
    }
    // 근접 공격 예고: 붉은 원이 차오르면 타격 (그 전에 빠지면 회피)
    for (const m of currentRoom.monsters) {
      if (m.dead || !m.windupAt) continue;
      const prog = Math.min(1, Math.max(0, (ts - (m.windupBorn || ts)) / Math.max(1, m.windupAt - (m.windupBorn || ts))));
      const rr = m.r + 48;
      g.save();
      g.fillStyle = `rgba(244,63,94,${0.10 + prog * 0.22})`;
      g.beginPath(); g.ellipse(m.x, m.y + 10, rr, rr * 0.55, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "rgba(254,202,202,0.9)"; g.lineWidth = 2;
      g.beginPath(); g.ellipse(m.x, m.y + 10, rr * prog, rr * 0.55 * prog, 0, 0, Math.PI * 2); g.stroke();
      g.font = "900 22px 'Noto Sans KR', sans-serif"; g.textAlign = "center";
      g.lineWidth = 4; g.strokeStyle = "rgba(0,0,0,0.85)"; g.strokeText("!", m.x, m.y - m.r - 30);
      g.fillStyle = "#f43f5e"; g.fillText("!", m.x, m.y - m.r - 30);
      g.restore();
    }
    for (const m of currentRoom.monsters) if (!m.dead) drawMonster(g, m, ts);
    for (const pr of projectiles) {
      g.fillStyle = "#e0f2fe"; g.shadowColor = "#38bdf8"; g.shadowBlur = 12;
      g.beginPath(); g.arc(pr.x, pr.y, 7, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0;
    }
    drawPlayer(g, ts);

    // Flying field item drops (coins, magicStone gem, potions, scrolls, gear)
    for (let i = lootFlies.length - 1; i >= 0; i--) {
      const lf = lootFlies[i];
      if (ts < lf.born) continue;
      const p = (ts - lf.born) / lf.ttl;
      if (p >= 1) { lootFlies.splice(i, 1); continue; }
      const ease = p * p;
      const lx = lf.sx + (towerPos.x - lf.sx) * ease;
      const ly = lf.sy + (towerPos.y - 18 - lf.sy) * ease - Math.sin(p * Math.PI) * 44;
      const lImg = getCachedImg(lf.url);
      if (lImg && lImg.complete && lImg.naturalWidth > 0) {
        g.save();
        g.globalAlpha = 1 - p * 0.35;
        const lsz = 26 * (1 - p * 0.35);
        g.drawImage(lImg, lx - lsz / 2, ly - lsz / 2, lsz, lsz);
        g.restore();
      }
    }

    // Field-synced Skill VFX (slash_arc, lightning, ice, fire, meteor, buff_circle, impact)
    for (let i = vfxList.length - 1; i >= 0; i--) {
      const v = vfxList[i], p = (ts - v.born) / v.ttl;
      if (p >= 1) { vfxList.splice(i, 1); continue; }
      g.save(); g.globalAlpha = 1 - p;
      if (v.kind === "slash_arc") {
        g.translate(v.x, v.y); g.rotate(v.angle);
        const sweep = -1.1 + p * 2.2;
        g.strokeStyle = v.color; g.lineWidth = 7 * (1 - p * 0.5); g.lineCap = "round";
        g.shadowColor = v.color; g.shadowBlur = 14;
        g.beginPath(); g.arc(0, 0, v.radius * (0.7 + p * 0.35), sweep - 0.75, sweep + 0.45); g.stroke();
        g.strokeStyle = "#ffffff"; g.lineWidth = 2.5;
        g.beginPath(); g.arc(0, 0, v.radius * (0.7 + p * 0.35), sweep - 0.45, sweep + 0.35); g.stroke();
      } else if (v.kind === "lightning") {
        // 다중 낙뢰 + 충격파 링 (필드 fxSkillCast lightning 동기화)
        g.strokeStyle = "#ffffff"; g.shadowColor = v.color || "#38bdf8"; g.shadowBlur = 18;
        for (let b = 0; b < 3; b++) {
          const ox = (b - 1) * v.radius * 0.38;
          g.lineWidth = b === 1 ? 4.5 : 2.5;
          g.beginPath();
          let bx = v.x + ox, by = v.y - 190;
          g.moveTo(bx, by);
          for (let s = 1; s <= 5; s++) {
            bx = v.x + ox + (Math.sin(s * 9.7 + b * 4 + v.born) * 20);
            by = v.y - 190 + (190 * s) / 5;
            g.lineTo(bx, by);
          }
          g.stroke();
        }
        g.strokeStyle = v.color || "#38bdf8"; g.lineWidth = 3.5;
        g.beginPath(); g.arc(v.x, v.y, v.radius * (0.35 + p * 0.75), 0, Math.PI * 2); g.stroke();
      } else if (v.kind === "ice") {
        // 12방향 빙결 파편 + 서리 노바 링 (필드 fxSkillCast ice 동기화)
        g.strokeStyle = v.color || "#67e8f9"; g.lineWidth = 3.5;
        g.beginPath(); g.arc(v.x, v.y, v.radius * (0.25 + p * 0.85), 0, Math.PI * 2); g.stroke();
        g.fillStyle = "rgba(103,232,249,0.22)"; g.fill();
        g.fillStyle = "#e0f2fe";
        for (let s = 0; s < 12; s++) {
          const a = (s / 12) * Math.PI * 2 + p * 0.4;
          const dist = v.radius * (0.2 + p * 0.85);
          const sx = v.x + Math.cos(a) * dist, sy = v.y + Math.sin(a) * dist;
          g.save(); g.translate(sx, sy); g.rotate(a);
          g.beginPath(); g.moveTo(10, 0); g.lineTo(-4, 4); g.lineTo(-4, -4); g.closePath(); g.fill();
          g.restore();
        }
      } else if (v.kind === "fire") {
        // 화염 노바 + 상승 잔불 (필드 fxSkillCast fire 동기화)
        const rg = g.createRadialGradient(v.x, v.y, 4, v.x, v.y, v.radius * (0.35 + p * 0.8));
        rg.addColorStop(0, "rgba(254,240,138,0.7)"); rg.addColorStop(0.5, "rgba(249,115,22,0.45)"); rg.addColorStop(1, "rgba(239,68,68,0)");
        g.fillStyle = rg; g.beginPath(); g.arc(v.x, v.y, v.radius * (0.35 + p * 0.8), 0, Math.PI * 2); g.fill();
        g.fillStyle = "#fde047";
        for (let e = 0; e < 10; e++) {
          const a = (e / 10) * Math.PI * 2 + v.born;
          const ex = v.x + Math.cos(a) * v.radius * 0.65 * p;
          const ey = v.y + Math.sin(a) * v.radius * 0.45 * p - p * 48;
          g.beginPath(); g.arc(ex, ey, 3.5 * (1 - p * 0.5), 0, Math.PI * 2); g.fill();
        }
      } else if (v.kind === "meteor") {
        // 낙하 운석 → 폭발 균열 + 파편 (필드 fxSkillCast meteor 동기화)
        if (p < 0.35) {
          const mp = p / 0.35;
          const mx = v.x + (1 - mp) * 140, my = v.y - (1 - mp) * 240;
          g.strokeStyle = "#fb923c"; g.lineWidth = 10; g.lineCap = "round";
          g.beginPath(); g.moveTo(mx + 45, my - 75); g.lineTo(mx, my); g.stroke();
          g.fillStyle = "#fef08a"; g.shadowColor = "#f43f5e"; g.shadowBlur = 22;
          g.beginPath(); g.arc(mx, my, 18, 0, Math.PI * 2); g.fill();
        } else {
          const ep = (p - 0.35) / 0.65;
          g.globalAlpha = 1 - ep;
          const rg = g.createRadialGradient(v.x, v.y, 8, v.x, v.y, v.radius * (0.4 + ep * 0.8));
          rg.addColorStop(0, "rgba(254,240,138,0.85)"); rg.addColorStop(0.5, "rgba(244,63,94,0.5)"); rg.addColorStop(1, "rgba(244,63,94,0)");
          g.fillStyle = rg; g.beginPath(); g.arc(v.x, v.y, v.radius * (0.4 + ep * 0.8), 0, Math.PI * 2); g.fill();
          g.strokeStyle = "#fde047"; g.lineWidth = 4;
          g.beginPath(); g.arc(v.x, v.y, v.radius * (0.3 + ep * 0.85), 0, Math.PI * 2); g.stroke();
          g.fillStyle = "#fb923c";
          for (let d = 0; d < 14; d++) {
            const a = (d / 14) * Math.PI * 2;
            g.beginPath(); g.arc(v.x + Math.cos(a) * v.radius * ep * 1.05, v.y + Math.sin(a) * v.radius * ep * 0.9, 4 * (1 - ep * 0.6), 0, Math.PI * 2); g.fill();
          }
        }
      } else if (v.kind === "buff_circle") {
        // 발밑 시전 마법진 (회전 룬 링)
        g.translate(v.x, v.y + 10);
        g.strokeStyle = v.color || "#4ade80"; g.lineWidth = 2.6; g.setLineDash([10, 6]);
        g.rotate(p * 2.5);
        g.beginPath(); g.arc(0, 0, v.radius * (0.55 + p * 0.45), 0, Math.PI * 2); g.stroke();
        g.setLineDash([]);
      } else if (v.kind === "impact") {
        // 타격 방사형 스파크 (필드 fxImpact 동기화)
        g.strokeStyle = v.color || "#fde047"; g.lineWidth = 2.4;
        for (let s = 0; s < 7; s++) {
          const a = (s / 7) * Math.PI * 2 + v.born;
          const r1 = v.radius * 0.25, r2 = v.radius * (0.4 + p * 0.8);
          g.beginPath(); g.moveTo(v.x + Math.cos(a) * r1, v.y + Math.sin(a) * r1); g.lineTo(v.x + Math.cos(a) * r2, v.y + Math.sin(a) * r2); g.stroke();
        }
      } else {
        g.strokeStyle = v.color; g.lineWidth = 3.5;
        g.beginPath(); g.arc(v.x, v.y, v.radius * (0.3 + p * 0.85), 0, Math.PI * 2); g.stroke();
        g.fillStyle = v.color; g.globalAlpha = (1 - p) * 0.22; g.fill();
      }
      g.restore();
    }
    for (let i = floatNums.length - 1; i >= 0; i--) {
      const fn = floatNums[i], p = (ts - fn.born) / fn.ttl;
      if (p >= 1) { floatNums.splice(i, 1); continue; }
      g.save(); g.globalAlpha = 1 - p;
      g.font = fn.big ? "900 15px 'Noto Sans KR', sans-serif" : "800 13px 'JetBrains Mono', monospace";
      g.textAlign = "center"; g.strokeStyle = "rgba(0,0,0,0.88)"; g.lineWidth = 3;
      g.strokeText(fn.text, fn.x, fn.y - p * 36); g.fillStyle = fn.color; g.fillText(fn.text, fn.x, fn.y - p * 36);
      g.restore();
    }
    // 실감나는 냉기 안개(Frost Mist) + 반짝이는 얼음 결정 파티클
    g.save();
    g.globalCompositeOperation = "lighter";
    for (let m = 0; m < 7; m++) {
      const mx = ((ts * (0.018 + m * 0.003) + m * 210) % (th.roomW + 240)) - 120;
      const my = th.roomH * (0.18 + (m % 5) * 0.17) + Math.sin(ts * 0.0012 + m * 1.7) * 26;
      const mr = 95 + (m % 3) * 38;
      const mg = g.createRadialGradient(mx, my, 6, mx, my, mr);
      mg.addColorStop(0, "rgba(186, 230, 253, 0.11)");
      mg.addColorStop(0.55, "rgba(56, 189, 248, 0.05)");
      mg.addColorStop(1, "rgba(14, 165, 233, 0)");
      g.fillStyle = mg;
      g.beginPath(); g.ellipse(mx, my, mr * 1.45, mr * 0.55, 0, 0, Math.PI * 2); g.fill();
    }
    for (let idx = 0; idx < particles.length; idx++) {
      const pt = particles[idx];
      const twinkle = 0.55 + 0.45 * Math.sin(ts * 0.008 + idx * 1.3);
      if (idx % 4 === 0) {
        drawIceStar(pt.x, pt.y, pt.sz * 2.6, ts * 0.002 + idx, "#e0f2fe", pt.a * twinkle);
      } else {
        g.globalAlpha = pt.a * twinkle;
        g.fillStyle = idx % 2 === 0 ? "#e0f2fe" : "#7dd3fc";
        g.beginPath(); g.arc(pt.x, pt.y, pt.sz, 0, Math.PI * 2); g.fill();
      }
    }
    g.restore();
    g.globalAlpha = 1; g.restore();

    const vig = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.26, w / 2, h / 2, Math.max(w, h) * 0.72);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, frostbite >= 75 ? "rgba(14,65,110,0.76)" : "rgba(3,8,18,0.7)");
    g.fillStyle = vig; g.fillRect(0, 0, w, h);

    // 피격 붉은 플래시 + 피격 방향 표시 + 저체력 심장박동 경고
    const maxHpNow = Math.max(1, hudMaxHp || 1);
    const hpPctNow = Math.max(0, Math.min(1, (state.player?.hp || 0) / maxHpNow));
    let redA = 0;
    if (hurtFx.until > ts) redA = hurtFx.amt * Math.pow((hurtFx.until - ts) / Math.max(1, hurtFx.until - hurtFx.born), 1.4) * 0.62;
    if (hpPctNow < 0.3) redA = Math.max(redA, (0.18 + (0.3 - hpPctNow) * 1.1) * (0.55 + 0.45 * Math.abs(Math.sin(ts * 0.0062))));
    if (redA > 0.01) {
      const rv = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.22, w / 2, h / 2, Math.max(w, h) * 0.66);
      rv.addColorStop(0, "rgba(190,18,60,0)");
      rv.addColorStop(1, `rgba(190,18,60,${Math.min(0.75, redA)})`);
      g.fillStyle = rv; g.fillRect(0, 0, w, h);
    }
    if (hurtFx.until > ts && hurtFx.ang != null) {
      const k = (hurtFx.until - ts) / Math.max(1, hurtFx.until - hurtFx.born);
      const rad = Math.min(w, h) * 0.3;
      g.save(); g.translate(w / 2, h / 2); g.rotate(hurtFx.ang);
      g.globalAlpha = Math.min(1, k * 1.4);
      g.strokeStyle = "#f43f5e"; g.lineWidth = 7; g.lineCap = "round";
      g.shadowColor = "#f43f5e"; g.shadowBlur = 18;
      g.beginPath(); g.arc(0, 0, rad, -0.42, 0.42); g.stroke();
      g.fillStyle = "#fecaca";
      g.beginPath(); g.moveTo(rad + 22, 0); g.lineTo(rad + 6, -9); g.lineTo(rad + 6, 9); g.closePath(); g.fill();
      g.restore();
    }
  }

  function drawProp(g, p, ts) {
    g.save();
    if (p.kind === "portal") {
      // 실감나는 고대 석조 룬 아치 + 이중 역회전 냉기 포털
      const ang = ts * 0.0028;
      const rg = g.createRadialGradient(p.x, p.y, 6, p.x, p.y, 58);
      rg.addColorStop(0, "rgba(224,242,254,0.92)"); rg.addColorStop(0.5, "rgba(56,189,248,0.45)"); rg.addColorStop(1, "rgba(14,116,144,0)");
      g.fillStyle = rg; g.beginPath(); g.arc(p.x, p.y, 58, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(2,6,18,0.65)";
      g.beginPath(); g.ellipse(p.x, p.y + 24, 34, 12, 0, 0, Math.PI * 2); g.fill();
      // 석조 룬 링
      g.strokeStyle = "#1e293b"; g.lineWidth = 9;
      g.beginPath(); g.arc(p.x, p.y, 31, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = "#7dd3fc"; g.lineWidth = 2.2; g.setLineDash([7, 6]);
      g.save(); g.translate(p.x, p.y); g.rotate(ang);
      g.beginPath(); g.arc(0, 0, 31, 0, Math.PI * 2); g.stroke();
      g.rotate(-ang * 2.2);
      g.strokeStyle = "#e0f2fe"; g.lineWidth = 1.8;
      g.beginPath(); g.arc(0, 0, 20, 0, Math.PI * 2); g.stroke();
      g.setLineDash([]);
      const coreG = g.createRadialGradient(0, 0, 2, 0, 0, 22);
      coreG.addColorStop(0, "#ffffff"); coreG.addColorStop(0.5, "rgba(56,189,248,0.85)"); coreG.addColorStop(1, "rgba(12,74,110,0.4)");
      g.fillStyle = coreG; g.beginPath(); g.arc(0, 0, 22, 0, Math.PI * 2); g.fill();
      g.restore();
    } else if (p.kind === "merchant") {
      const rg = g.createRadialGradient(p.x, p.y, 8, p.x, p.y, 76);
      rg.addColorStop(0, "rgba(192,132,252,0.45)"); rg.addColorStop(0.6, "rgba(56,189,248,0.18)"); rg.addColorStop(1, "rgba(15,23,42,0)");
      g.fillStyle = rg; g.beginPath(); g.arc(p.x, p.y, 76, 0, Math.PI * 2); g.fill();
      const img = getCachedImg(ABYSS_PROP_SPRITES.abyss_merchant);
      if (img && img.complete && img.naturalWidth > 0) {
        g.drawImage(img, p.x - 62, p.y - 68, 124, 124);
      } else {
        g.fillStyle = "#581c87"; g.beginPath(); g.arc(p.x, p.y, 32, 0, Math.PI * 2); g.fill();
      }
      g.font = "900 12px 'Noto Sans KR', sans-serif"; g.textAlign = "center";
      g.lineWidth = 3.5; g.strokeStyle = "rgba(0,0,0,0.88)";
      g.strokeText("🕯️ 어비스 상인 (클릭)", p.x, p.y - 72);
      g.fillStyle = "#e9d5ff";
      g.fillText("🕯️ 어비스 상인 (클릭)", p.x, p.y - 72);
    } else if (p.kind === "altar") {
      // 실감나는 고딕 석조 얼음 제단 + 공중 부유 수정 오브 + 치유 빛줄기
      const floatY = Math.sin(ts * 0.0035) * 5;
      const rg = g.createRadialGradient(p.x, p.y - 8, 6, p.x, p.y, 68);
      rg.addColorStop(0, "rgba(186,230,253,0.6)"); rg.addColorStop(0.55, "rgba(56,189,248,0.22)"); rg.addColorStop(1, "rgba(56,189,248,0)");
      g.fillStyle = rg; g.beginPath(); g.arc(p.x, p.y, 68, 0, Math.PI * 2); g.fill();
      // 바닥 회전 룬 마법진
      g.save(); g.translate(p.x, p.y + 12); g.scale(1, 0.55); g.rotate(ts * 0.0012);
      g.strokeStyle = "rgba(125,211,252,0.72)"; g.lineWidth = 2; g.setLineDash([8, 5]);
      g.beginPath(); g.arc(0, 0, 44, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
      g.restore();
      // 계단식 석조 제단 본체
      g.fillStyle = "rgba(2,6,18,0.7)";
      g.beginPath(); g.ellipse(p.x, p.y + 20, 34, 13, 0, 0, Math.PI * 2); g.fill();
      const pedG = g.createLinearGradient(p.x - 24, p.y - 10, p.x + 24, p.y + 18);
      pedG.addColorStop(0, "#475569"); pedG.addColorStop(0.5, "#1e3a5f"); pedG.addColorStop(1, "#0f172a");
      g.fillStyle = pedG;
      g.fillRect(p.x - 26, p.y + 4, 52, 13);
      g.fillRect(p.x - 19, p.y - 12, 38, 17);
      g.strokeStyle = "#7dd3fc"; g.lineWidth = 1.4;
      g.strokeRect(p.x - 19, p.y - 12, 38, 17);
      // 부유하는 얼음 성수 수정 오브
      const orbG = g.createRadialGradient(p.x - 3, p.y - 29 + floatY, 2, p.x, p.y - 26 + floatY, 13);
      orbG.addColorStop(0, "#ffffff"); orbG.addColorStop(0.45, "#7dd3fc"); orbG.addColorStop(1, "#0284c7");
      g.fillStyle = orbG;
      g.beginPath(); g.arc(p.x, p.y - 26 + floatY, 12, 0, Math.PI * 2); g.fill();
      // 상승 치유 빛 입자
      g.fillStyle = "rgba(224,242,254,0.75)";
      for (let k = 0; k < 4; k++) {
        const prog = ((ts * 0.0008 + k * 0.25) % 1);
        const px = p.x + Math.sin(ts * 0.003 + k * 2) * 16;
        const py = p.y + 6 - prog * 46;
        g.beginPath(); g.arc(px, py, 2.2 * (1 - prog * 0.5), 0, Math.PI * 2); g.fill();
      }
    } else if (p.kind === "chest") {
      // 3D PBR 보물상자 (treasure_chest.glb · CC-BY-4.0 by Mike) 오프스크린 WebGL 실시간 렌더!
      const isDanger = Boolean(p.isDangerChest);
      const glowCol = isDanger ? "rgba(250,204,21,0.52)" : "rgba(56,189,248,0.48)";
      const openElapsed = p.opened ? Math.max(0, ts - (p.openedAt || 0)) : -1;
      const openProg = p.opened && openElapsed < 700 ? openElapsed / 700 : -1;

      if (!p.opened) {
        const pulseC = 0.8 + 0.2 * Math.sin(ts * 0.005);
        const rg = g.createRadialGradient(p.x, p.y - 4, 4, p.x, p.y, 58 * pulseC);
        rg.addColorStop(0, glowCol); rg.addColorStop(0.55, isDanger ? "rgba(245,158,11,0.18)" : "rgba(14,165,233,0.16)"); rg.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = rg; g.beginPath(); g.arc(p.x, p.y, 58 * pulseC, 0, Math.PI * 2); g.fill();
      } else if (openProg >= 0) {
        // 개봉 순간 황금 빛기둥 연출!
        const beamAlpha = Math.sin(openProg * Math.PI) * 0.85;
        const bg = g.createLinearGradient(p.x, p.y + 8, p.x, p.y - 110);
        bg.addColorStop(0, `rgba(254,240,138,${beamAlpha})`);
        bg.addColorStop(0.5, `rgba(250,204,21,${beamAlpha * 0.45})`);
        bg.addColorStop(1, "rgba(250,204,21,0)");
        g.fillStyle = bg;
        g.fillRect(p.x - 24, p.y - 110, 48, 118);
      }
      g.fillStyle = "rgba(2,6,18,0.7)";
      g.beginPath(); g.ellipse(p.x, p.y + 19, 30, 11, 0, 0, Math.PI * 2); g.fill();

      const chestAnim = p.opened ? "opened" : (isDanger ? "danger" : "idle");
      const chest3d = dungeon3d.frame(p.id, "treasure_chest", chestAnim, ts, openProg);
      if (chest3d) {
        const drawSz = 98;
        g.save();
        if (p.opened) g.filter = "brightness(0.68) saturate(0.6)";
        else if (!isDanger) g.filter = "drop-shadow(0 0 8px rgba(56,189,248,0.55))";
        else g.filter = "drop-shadow(0 0 11px rgba(250,204,21,0.75))";
        g.drawImage(chest3d, p.x - drawSz / 2, p.y + 20 - drawSz * SPRITE_FOOT_FRAC, drawSz, drawSz);
        g.restore();
      } else {
        const frame = p.opened ? Math.min(7, Math.floor(((ts - (p.openedAt || 0)) / 450) * 7)) : 0;
        const cImg = getCachedImg(FIELD_CHEST_FRAMES[frame]);
        if (cImg && cImg.complete && cImg.naturalWidth > 0) {
          g.save();
          if (!p.opened && !isDanger) g.filter = "hue-rotate(170deg) saturate(1.15) brightness(1.08)";
          else if (p.opened) g.filter = "brightness(0.75) saturate(0.7)";
          g.drawImage(cImg, p.x - 30, p.y - 32, 60, 60);
          g.restore();
        }
      }
      // 미개봉 보물상자 주변 황금/얼음 반짝임 먼지
      if (!p.opened) {
        g.fillStyle = isDanger ? "#fef08a" : "#bae6fd";
        for (let s = 0; s < 4; s++) {
          const prog = ((ts * 0.0009 + s * 0.25) % 1);
          const sx = p.x + Math.sin(ts * 0.003 + s * 1.9) * 24;
          const sy = p.y + 6 - prog * 40;
          g.globalAlpha = Math.sin(prog * Math.PI) * 0.9;
          g.beginPath(); g.arc(sx, sy, 2.2, 0, Math.PI * 2); g.fill();
        }
        g.globalAlpha = 1;
      }
    }
    g.font = "800 11px 'Noto Sans KR', sans-serif"; g.textAlign = "center";
    g.lineWidth = 3; g.strokeStyle = "rgba(2,6,18,0.9)";
    const pLabel = p.opened ? `${p.label} (완료)` : p.label;
    g.strokeText(pLabel, p.x, p.y + p.r + 18);
    g.fillStyle = p.kind === "chest" && p.isDangerChest && !p.opened ? "#fef08a" : "#e0f2fe";
    g.fillText(pLabel, p.x, p.y + p.r + 18);
    g.restore();
  }

  function drawMonster(g, m, ts) {
    const isHit = m.hitFlash > ts, isFrozen = m.frozenUntil > Date.now();
    const spec = MONSTER_SPRITES[m.kind] || MONSTER_SPRITES.yeti;
    const animKey = m.anim === "attack" ? "attack" : m.anim === "walk" ? "walk" : "idle";
    const mx = m.x + (m.knockX || 0);
    const my = m.y + (m.knockY || 0);
    g.save();
    g.fillStyle = "rgba(0,0,0,0.62)"; g.beginPath(); g.ellipse(mx, my + m.r * 0.72, m.r * 0.95, m.r * 0.36, 0, 0, Math.PI * 2); g.fill();
    if (m.id === targetMobId) { g.strokeStyle = "#fde047"; g.lineWidth = 2; g.beginPath(); g.ellipse(mx, my + m.r * 0.65, m.r + 8, m.r * 0.45 + 4, 0, 0, Math.PI * 2); g.stroke(); }

    const kind3d = getDungeon3dKind(m.kind);
    // v0.542: 공격 진행도(0~1)를 넘겨 3D 몬스터가 예비→타격→회복 동작을 하도록
    const atkProg = m.anim === "attack" && ts < (m.animUntil || 0) ? Math.max(0, Math.min(1, 1 - (m.animUntil - ts) / (m.atkDur || 640))) : -1;
    const frame3d = kind3d ? dungeon3d.frame(m.id, kind3d, animKey, ts, atkProg) : null;
    const visH = abyssMonVisH(m);
    const spr2d = visH / ABYSS_SPRITE_VIS_FRAC;
    if (frame3d) {
      const targetH = visH;
      const drawSz = targetH / SPRITE_HEIGHT_FRAC;
      const footY = my + m.r * 0.74;
      g.save();
      g.translate(mx, footY);
      if (m.facing < 0) g.scale(-1, 1);
      if (isHit) g.filter = "brightness(2.2)";
      else if (isFrozen) g.filter = "hue-rotate(170deg) brightness(1.3)";
      else if (m.isBoss) g.filter = "drop-shadow(0 0 14px rgba(250,204,21,0.85))";
      g.drawImage(frame3d, -drawSz / 2, -drawSz * SPRITE_FOOT_FRAC, drawSz, drawSz);
      g.restore();
    } else {
      const frameIdx = Math.floor(ts / 140) % 6;
      const img = getCachedImg(`../assets/images/worldmap/monsters/${spec.dir}/${animKey}_00${frameIdx}.png`);
      if (img && img.complete && img.naturalWidth > 0) {
        g.save(); g.translate(mx, my);
        if (m.facing < 0) g.scale(-1, 1);
        if (isHit) g.filter = "brightness(2.4)";
        else if (isFrozen) g.filter = "hue-rotate(170deg) brightness(1.3)";
        else if (m.isBoss) g.filter = "drop-shadow(0 0 12px rgba(250,204,21,0.85))";
        g.drawImage(img, -spr2d / 2, -spr2d * 0.62, spr2d, spr2d);
        g.restore();
      } else {
        g.fillStyle = isHit ? "#fff" : "#38bdf8"; g.beginPath(); g.arc(mx, my, m.r, 0, Math.PI * 2); g.fill();
      }
    }

    // HP 바·이름표는 그려진 몬스터 머리 위 (크기 정규화에 맞춰 위치 계산)
    const headY = frame3d ? (my + m.r * 0.74 - visH) : (my - spr2d * 0.62 + spr2d * 0.12);
    const bw = Math.max(54, m.r * 2.2), bx = mx - bw / 2, by = Math.min(my - m.r - 10, headY - 10);
    g.fillStyle = "rgba(2,6,18,0.85)"; g.fillRect(bx, by, bw, 5);
    g.fillStyle = m.isBoss ? "#f43f5e" : (m.tier >= 10 ? "#f59e0b" : m.tier >= 7 ? "#a855f7" : "#38bdf8");
    g.fillRect(bx, by, bw * Math.max(0, m.hp / m.maxHp), 5);

    // 층별 티어 배지(T1~T14) 색상 등급화 + 네임플레이트
    const tierNum = Number(m.tier || currentFloor);
    const tierTxt = `T${tierNum}`;
    const label = `${tierTxt} ${m.name}`;
    g.font = m.isBoss ? "900 12px 'Noto Sans KR', sans-serif" : "800 10.5px 'Noto Sans KR', sans-serif";
    const tw = g.measureText(label).width;
    const pillX = mx - tw / 2 - 8, pillY = by - 18, pillW = tw + 16, pillH = 15;
    const pillBg = m.isBoss ? "rgba(159,18,57,0.9)"
      : tierNum >= 12 ? "rgba(127,29,29,0.88)"
      : tierNum >= 9  ? "rgba(120,53,15,0.88)"
      : tierNum >= 6  ? "rgba(88,28,135,0.86)"
      : tierNum >= 3  ? "rgba(30,58,138,0.86)"
      : "rgba(15,23,42,0.86)";
    const pillStroke = m.isBoss ? "#fde047"
      : tierNum >= 12 ? "#fb7185"
      : tierNum >= 9  ? "#facc15"
      : tierNum >= 6  ? "#c084fc"
      : tierNum >= 3  ? "#7dd3fc"
      : "#94a3b8";
    g.fillStyle = pillBg;
    g.strokeStyle = pillStroke;
    g.lineWidth = 1.1;
    g.fillRect(pillX, pillY, pillW, pillH); g.strokeRect(pillX, pillY, pillW, pillH);
    g.textAlign = "center"; g.fillStyle = m.isBoss || tierNum >= 9 ? "#fef08a" : "#f1f5f9";
    g.fillText(label, mx, by - 6.5);
    g.restore();
  }

  function drawPlayer(g, ts) {
    const isAtk = playerAnim.attackUntil > ts, isHurt = playerAnim.hurtUntil > ts, isCast = playerAnim.castUntil > ts, isWalk = towerPos.vx !== 0;
    const px = towerPos.x + playerAnim.lungeX + (isHurt ? Math.sin(ts * 0.09) * 4 : 0);
    const py = towerPos.y + playerAnim.lungeY;
    g.save();
    if (isCast) { g.strokeStyle = playerAnim.castColor; g.lineWidth = 2.2; g.beginPath(); g.ellipse(px, py + 16, 30, 12, 0, 0, Math.PI * 2); g.stroke(); }
    g.fillStyle = "rgba(0,0,0,0.62)"; g.beginPath(); g.ellipse(px, py + 18, 18, 7, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = isHurt ? "#fb7185" : "rgba(250,204,21,0.72)"; g.lineWidth = 1.6;
    g.beginPath(); g.ellipse(px, py + 17, 21, 8.5, 0, 0, Math.PI * 2); g.stroke();

    const animState = isAtk ? "attack" : isWalk ? "walk" : "idle";
    let url = null;
    try { url = getPlayerAnimUrl?.(animState, Math.floor(ts / 110)) || getPlayerSpriteUrl?.(); } catch (_) {}
    const img = getCachedImg(url);
    if (img && img.complete && img.naturalWidth > 0) {
      g.save(); g.translate(px, py);
      if (towerPos.facing < 0) g.scale(-1, 1);
      const bob = isWalk ? Math.abs(Math.sin(playerAnim.walkCycle)) * -5 : Math.sin(ts * 0.005) * 1.8;
      g.rotate(isAtk ? 0.16 : isWalk ? Math.sin(playerAnim.walkCycle) * 0.05 : 0);
      if (isHurt) g.filter = "brightness(1.8) sepia(1) hue-rotate(-50deg) saturate(4)";
      g.drawImage(img, -30, -40 + bob, 60, 62);
      g.restore();
    } else {
      g.fillStyle = isHurt ? "#fb7185" : "#facc15"; g.beginPath(); g.arc(px, py, 16, 0, Math.PI * 2); g.fill();
    }
    g.font = "900 11px 'Noto Sans KR', sans-serif"; g.textAlign = "center"; g.fillStyle = "#fef08a";
    g.fillText(`${state.player?.charName || "영주"} · LV.${state.player?.level || 1}`, px, py - 56);
    // 머리 위 HP 바 (피해량만큼 흰 잔상이 늦게 줄어듦)
    const mh = Math.max(1, hudMaxHp || 1), hpNow = Math.max(0, state.player?.hp || 0);
    if (ts > hpTrailHoldUntil) hpTrail = Math.max(hpNow, hpTrail - mh * 0.9 * (1 / 60));
    if (hpTrail < hpNow) hpTrail = hpNow;
    const bw = 58, bh = 6, bx = px - bw / 2, by = py - 50;
    const pct = Math.min(1, hpNow / mh), tp = Math.min(1, hpTrail / mh);
    g.fillStyle = "rgba(2,6,18,0.85)"; g.fillRect(bx - 1.5, by - 1.5, bw + 3, bh + 3);
    g.fillStyle = "rgba(255,255,255,0.85)"; g.fillRect(bx, by, bw * tp, bh);
    g.fillStyle = pct < 0.3 ? "#ef4444" : pct < 0.6 ? "#f59e0b" : "#22c55e"; g.fillRect(bx, by, bw * pct, bh);
    if (pct < 0.3 && Math.sin(ts * 0.012) > 0) { g.strokeStyle = "#fecaca"; g.lineWidth = 1.2; g.strokeRect(bx - 1.5, by - 1.5, bw + 3, bh + 3); }
    g.restore();
  }

  ensureDom();
  mountWorldLandmark();
  fetchGlobalJackpot();

  return {
    isActive: () => mode === "tower_interior",
    getMode: () => mode,
    getTowerPos: () => ({ ...towerPos }),
    isGateLeashActive: () => gateLeashActive,
    clearGateLeash: () => setGateLeash(false),
    checkOutdoorMoveAllowed,
    openEntryModal,
    warpToAbyssGateEntrance,
    enterTower,
    exitTower: abandonTower,
    castSkill
  };
}
