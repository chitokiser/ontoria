// 마이월드 (My World) — Territory Conquest, Economy, Money Tree Evolution, Miners, Guards, Towers & Trade Ships
import {
  tileToBounds,
  parseTileKey,
  isAdjacentTile,
  randomPointInTile,
  distMeters,
  TERRAIN_META
} from "./tile-math.js";

export const IMG_ROOT = "../assets/images/";

export const ASSETS = {
  valkyrie: {
    path: `${IMG_ROOT}worldmap/valkyrie/`,
    size: 62,
    pad: 3,
    start: 0,
    anims: {
      idle:   { prefix: "valkyrie_idle_",   frames: 6 },
      walk:   { prefix: "valkyrie_walk_",   frames: 6 },
      run:    { prefix: "valkyrie_run_",    frames: 6 },
      attack: { prefix: "valkyrie_attack_", frames: 6 },
      hit:    { prefix: "valkyrie_hurt_",   frames: 4 },
      die:    { prefix: "valkyrie_die_",    frames: 6 }
    }
  },
  miner: {
    base: `${IMG_ROOT}worldmap/villager/Zombie_Villager_1/PNG/PNG Sequences/`,
    size: 40,
    anims: {
      idle: { folder: "Idle",    prefix: "0_Zombie_Villager_Idle_",    frames: 18 },
      walk: { folder: "Walking", prefix: "0_Zombie_Villager_Walking_", frames: 18 },
      mine: { folder: "Slashing", prefix: "0_Zombie_Villager_Slashing_", frames: 12 }
    }
  },
  guard: {
    path: `${IMG_ROOT}knight/_PNG/1_KNIGHT/`,
    size: 48,
    pad: 3,
    start: 0,
    anims: {
      idle:   { prefix: "Knight_01__IDLE_",   frames: 10 },
      walk:   { prefix: "Knight_01__WALK_",   frames: 10 },
      attack: { prefix: "Knight_01__ATTACK_", frames: 10 },
      hit:    { prefix: "Knight_01__HURT_",   frames: 10 }
    }
  },
  guardTiers: {
    1: { path: `${IMG_ROOT}knight/_PNG/1_KNIGHT/`, num: "01" },
    2: { path: `${IMG_ROOT}knight/_PNG/2_KNIGHT/`, num: "02" },
    3: { path: `${IMG_ROOT}knight/_PNG/3_KNIGHT/`, num: "03" }
  },
  castle: encodeURI(`${IMG_ROOT}towers/중세 판타지 성채 게임 아이콘.png`) + "?v=2",
  goldMine: `${IMG_ROOT}worldmap/shops/gold.png`,
  shop: `${IMG_ROOT}shops/shop2.png`,
  archerTower: `${IMG_ROOT}towers/tower.png`,
  cannonTower: `${IMG_ROOT}towers/tower2.png`,
  harbor: `${IMG_ROOT}worldmap/shops/dock.png`,
  ships: [1, 2, 3, 4].map((n) => `${IMG_ROOT}worldmap/shops/ship/${n}.png`),
  horseReins: `${IMG_ROOT}worldmap/mounts/horse_reins.png`,
  warhorse: `${IMG_ROOT}worldmap/mounts/warhorse.png`,
  mountedValkyrie: [
    `${IMG_ROOT}worldmap/mounts/mounted_valkyrie_1.png`,
    `${IMG_ROOT}worldmap/mounts/mounted_valkyrie_2.png`
  ],
  mobileCannon: `${IMG_ROOT}worldmap/mounts/mobile_cannon.png`,
  catapult: `${IMG_ROOT}worldmap/mounts/catapult.png`,
  treeStage: (stage) => `${IMG_ROOT}worldmap/tree/${Math.max(1, Math.min(11, stage))}.png`
};

export const MONSTER_TEMPLATES = {
  goblin: {
    tier: 1, name: "T1 고블린 척후병", hp: 5500, atk: 340, def: 90, exp: 160, gold: 100, gp: 14, size: 34,
    path: `${IMG_ROOT}worldmap/monsters/goblin/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  kobold: {
    tier: 1, name: "T1 코볼트 약탈자", hp: 7200, atk: 410, def: 120, exp: 190, gold: 120, gp: 16, size: 36,
    path: `${IMG_ROOT}worldmap/monsters/kobold/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  orc: {
    tier: 2, name: "T2 오크 전사", hp: 24000, atk: 980, def: 380, exp: 380, gold: 250, gp: 28, size: 58,
    path: `${IMG_ROOT}worldmap/monsters/orc/`, pad: 3, start: 0,
    anims: { idle: { prefix: "ORK_01_IDLE_", frames: 6 }, walk: { prefix: "ORK_01_WALK_", frames: 6 }, attack: { prefix: "ORK_01_ATTAK_", frames: 6 }, hit: { prefix: "ORK_01_HURT_", frames: 6 }, death: { prefix: "ORK_01_DIE_", frames: 6 } }
  },
  hobgoblin: {
    tier: 2, name: "T2 홉고블린 투사", hp: 22500, atk: 940, def: 360, exp: 360, gold: 240, gp: 26, size: 48,
    path: `${IMG_ROOT}worldmap/monsters/openmmo/hobgoblin/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 1 }, walk: { prefix: "idle_", frames: 1 }, attack: { prefix: "idle_", frames: 1 }, hit: { prefix: "idle_", frames: 1 }, death: { prefix: "idle_", frames: 1 } }
  },
  skeleton: {
    tier: 2, name: "T2 해골 병사", hp: 25000, atk: 1020, def: 400, exp: 400, gold: 265, gp: 29, size: 46,
    path: `${IMG_ROOT}worldmap/monsters/skeleton/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  gnoll: {
    tier: 2, name: "T2 놀 추적자", hp: 26000, atk: 1050, def: 410, exp: 410, gold: 270, gp: 30, size: 48,
    path: `${IMG_ROOT}worldmap/monsters/openmmo/gnoll/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 1 }, walk: { prefix: "idle_", frames: 1 }, attack: { prefix: "idle_", frames: 1 }, hit: { prefix: "idle_", frames: 1 }, death: { prefix: "idle_", frames: 1 } }
  },
  floating_eye: {
    tier: 2, name: "T2 부유 눈", hp: 27000, atk: 1180, def: 390, exp: 430, gold: 280, gp: 31, size: 44,
    path: `${IMG_ROOT}worldmap/monsters/openmmo/floating_eye/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 1 }, walk: { prefix: "idle_", frames: 1 }, attack: { prefix: "idle_", frames: 1 }, hit: { prefix: "idle_", frames: 1 }, death: { prefix: "idle_", frames: 1 } }
  },
  pirate: {
    tier: 2, name: "T2 해적 돌격대", hp: 28000, atk: 1120, def: 440, exp: 440, gold: 290, gp: 32, size: 40,
    path: `${IMG_ROOT}worldmap/monsters/pirate/`, pad: 3, start: 0,
    anims: { idle: { prefix: "1_entity_000_IDLE_", frames: 6 }, walk: { prefix: "1_entity_000_WALK_", frames: 6 }, attack: { prefix: "1_entity_000_ATTACK_", frames: 6 }, hit: { prefix: "1_entity_000_HURT_", frames: 6 }, death: { prefix: "1_entity_000_DIE_", frames: 6 } }
  },
  forgotten_dead: {
    tier: 2, name: "T2 잊혀진 망자", hp: 29500, atk: 1160, def: 450, exp: 445, gold: 290, gp: 32, size: 44,
    path: `${IMG_ROOT}worldmap/monsters/zombie1/animation/`, pad: 0, start: 1,
    anims: { idle: { prefix: "Idle", frames: 4 }, walk: { prefix: "Walk", frames: 6 }, attack: { prefix: "Attack", frames: 6 }, hit: { prefix: "Hurt", frames: 5 }, death: { prefix: "Dead", frames: 8 } }
  },
  bugbear: {
    tier: 2, name: "T2 버그베어 집행자", hp: 30500, atk: 1200, def: 470, exp: 450, gold: 295, gp: 33, size: 52,
    path: `${IMG_ROOT}worldmap/monsters/openmmo/bugbear/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 1 }, walk: { prefix: "idle_", frames: 1 }, attack: { prefix: "idle_", frames: 1 }, hit: { prefix: "idle_", frames: 1 }, death: { prefix: "idle_", frames: 1 } }
  },
  pirate2: {
    tier: 2, name: "T2 해적 선장", hp: 32000, atk: 1260, def: 490, exp: 460, gold: 300, gp: 34, size: 42,
    path: `${IMG_ROOT}worldmap/monsters/pirate2/`, pad: 3, start: 0,
    anims: { idle: { prefix: "2_entity_000_IDLE_", frames: 6 }, walk: { prefix: "2_entity_000_WALK_", frames: 6 }, attack: { prefix: "2_entity_000_ATTACK_", frames: 6 }, hit: { prefix: "2_entity_000_HURT_", frames: 6 }, death: { prefix: "2_entity_000_DIE_", frames: 6 } }
  },
  orc2: {
    tier: 3, name: "T3 오크 대장", hp: 75000, atk: 2350, def: 950, exp: 760, gold: 500, gp: 52, size: 64,
    path: `${IMG_ROOT}worldmap/monsters/orc2/`, pad: 3, start: 0,
    anims: { idle: { prefix: "ORK_02_IDLE_", frames: 6 }, walk: { prefix: "ORK_02_WALK_", frames: 6 }, attack: { prefix: "ORK_02_ATTAK_", frames: 6 }, hit: { prefix: "ORK_02_HURT_", frames: 6 }, death: { prefix: "ORK_02_DIE_", frames: 6 } }
  },
  thief_king: {
    tier: 3, name: "T3 도적왕", hp: 78000, atk: 2480, def: 980, exp: 790, gold: 520, gp: 54, size: 46,
    path: `${IMG_ROOT}worldmap/monsters/pirate3/`, pad: 3, start: 0,
    anims: { idle: { prefix: "3_3-PIRATE_IDLE_", frames: 6 }, walk: { prefix: "3_3-PIRATE_WALK_", frames: 6 }, attack: { prefix: "3_3-PIRATE_ATTACK_", frames: 6 }, hit: { prefix: "3_3-PIRATE_HURT_", frames: 6 }, death: { prefix: "3_3-PIRATE_DIE_", frames: 6 } }
  },
  cursed_miner: {
    tier: 3, name: "T3 저주받은 광부 망령", hp: 82000, atk: 2580, def: 1010, exp: 810, gold: 530, gp: 55, size: 48,
    path: `${IMG_ROOT}worldmap/monsters/Zombie3/animation/`, pad: 0, start: 1,
    anims: { idle: { prefix: "Idle", frames: 4 }, walk: { prefix: "Walk", frames: 6 }, attack: { prefix: "Attack", frames: 5 }, hit: { prefix: "Hurt", frames: 5 }, death: { prefix: "Dead", frames: 8 } }
  },
  ogre: {
    tier: 3, name: "T3 오우거 군주", hp: 84000, atk: 2520, def: 1040, exp: 820, gold: 540, gp: 56, size: 58,
    path: `${IMG_ROOT}worldmap/monsters/openmmo/ogre/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 1 }, walk: { prefix: "idle_", frames: 1 }, attack: { prefix: "idle_", frames: 1 }, hit: { prefix: "idle_", frames: 1 }, death: { prefix: "idle_", frames: 1 } }
  },
  orc3: {
    tier: 3, name: "T3 강철 오크 군주", hp: 88000, atk: 2650, def: 1080, exp: 860, gold: 560, gp: 58, size: 68,
    path: `${IMG_ROOT}worldmap/monsters/orc3/`, pad: 3, start: 0,
    anims: { idle: { prefix: "ORK_03_IDLE_", frames: 6 }, walk: { prefix: "ORK_03_WALK_", frames: 6 }, attack: { prefix: "ORK_03_ATTAK_", frames: 6 }, hit: { prefix: "ORK_03_HURT_", frames: 6 }, death: { prefix: "ORK_03_DIE_", frames: 6 } }
  },
  troll_warrior: {
    tier: 3, name: "T3 전투 트롤", hp: 94000, atk: 2800, def: 1140, exp: 900, gold: 590, gp: 61, size: 54,
    path: `${IMG_ROOT}worldmap/troll/PNG/Animation/Troll2/`, pad: 3, start: 0,
    anims: { idle: { prefix: "Idle_", frames: 10 }, walk: { prefix: "Walk_", frames: 10 }, attack: { prefix: "Attack_", frames: 10 }, hit: { prefix: "Hurt_", frames: 10 }, death: { prefix: "Dead_", frames: 10 } }
  },
  troll: {
    tier: 3, name: "T3 거대 트롤", hp: 102000, atk: 2950, def: 1200, exp: 950, gold: 620, gp: 64, size: 50,
    path: `${IMG_ROOT}worldmap/troll/PNG/Animation/Troll1/`, pad: 3, start: 0,
    anims: { idle: { prefix: "Idle_", frames: 10 }, walk: { prefix: "Walk_", frames: 10 }, attack: { prefix: "Attack_", frames: 10 }, hit: { prefix: "Hurt_", frames: 10 }, death: { prefix: "Dead_", frames: 10 } }
  },
  troll_warlord: {
    tier: 3, name: "T3 빙결 트롤 군주", hp: 108000, atk: 3100, def: 1260, exp: 990, gold: 650, gp: 67, size: 56,
    path: `${IMG_ROOT}worldmap/troll/PNG/Animation/Troll3/`, pad: 3, start: 0,
    anims: { idle: { prefix: "Idle_", frames: 10 }, walk: { prefix: "Run_", frames: 10 }, attack: { prefix: "Attack_", frames: 10 }, hit: { prefix: "Hurt_", frames: 10 }, death: { prefix: "Dead_", frames: 10 } }
  },
  terraclash: {
    tier: 4, name: "T4 테라클래시", hp: 240000, atk: 4800, def: 1950, exp: 1400, gold: 920, gp: 90, size: 52, isBoss: true,
    path: `${IMG_ROOT}worldmap/monsters/terraclash/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  dragon: {
    tier: 4, name: "T4 고대 드래곤", hp: 310000, atk: 5600, def: 2250, exp: 1750, gold: 1120, gp: 110, size: 84, isBoss: true,
    // Sketchfab "Black Dragon with idle animation" 3D 렌더 (assets/images/worldmap/monsters/dragon_black/CREDITS.md)
    path: `${IMG_ROOT}worldmap/monsters/dragon_black/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 8 }, walk: { prefix: "idle_", frames: 8 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "idle_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  shadow_master: {
    tier: 5, name: "T5 그림자 군주", hp: 580000, atk: 8400, def: 3400, exp: 2700, gold: 1800, gp: 170, size: 58, isBoss: true,
    path: `${IMG_ROOT}worldmap/monsters/shadow_master/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  barkan: {
    tier: 5, name: "T5 바르칸 군주", hp: 720000, atk: 9600, def: 3850, exp: 3100, gold: 2100, gp: 200, size: 62, isBoss: true,
    path: `${IMG_ROOT}worldmap/monsters/barkan/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  }
};

export const TIER_MONSTERS = {
  1: ["goblin", "kobold"],
  2: ["orc", "hobgoblin", "skeleton", "gnoll", "floating_eye", "pirate", "forgotten_dead", "bugbear", "pirate2"],
  3: ["orc2", "thief_king", "cursed_miner", "ogre", "orc3", "troll_warrior", "troll", "troll_warlord"],
  4: ["terraclash", "dragon"],
  5: ["shadow_master", "barkan"]
};

export const MAX_TOWERS_PER_TILE = 20;

// 영지당 건설 제한 및 비용 (골드) — 전체 물가 ×10 상향 · 타워 영지당 합산 20개 이하(사거리 30m)
export const STRUCTURE_SPECS = {
  TREE:          { type: "TREE",          name: "돈나무 묘목",     icon: "🌳", maxPerTile: 50, costGp: 1000,  gpPerMin: 0,   goldPerMin: 0,   desc: "1,000 골드 묘목 구매 시 90%(900 골드)를 기존 모든 돈나무에 1/N 균등 배당(10% 소각 · 최대 10,000 골드 상한) · 수확 시 골드 획득 및 나무 삭제!" },
  MINE:          { type: "MINE",          name: "금광",            icon: "⛏️", maxPerTile: 4,  costGp: 5000,  gpPerMin: 6.5, goldPerMin: 140, desc: "매장량 5,000~500,000 골드 랜덤 · 광부 최대 20명 (1인 하루 1/2000 채굴)" },
  HARBOR:        { type: "HARBOR",        name: "무역 항구",       icon: "⚓", maxPerTile: 2,  costGp: 8000,  gpPerMin: 0,   goldPerMin: 0,   desc: "분당 고정수익 없음 · 신규 항구/선박 건조 시 금액의 1/10 골드가 기존 항구 배당으로 누적!" },
  ARCHER:        { type: "ARCHER",        name: "아처 타워",       icon: "🏹", maxPerTile: 20, costGp: 3000,  gpPerMin: 0,   goldPerMin: 0,   dmg: 180, cooldownMs: 1800, rangeM: 30, desc: "사거리 30m 원거리 사격 (방어 타워 영지당 합산 최대 20개)" },
  CANNON:        { type: "CANNON",        name: "캐논 타워",       icon: "💣", maxPerTile: 20, costGp: 4500,  gpPerMin: 0,   goldPerMin: 0,   dmg: 520, cooldownMs: 3600, rangeM: 30, desc: "사거리 30m 광역 포격 (방어 타워 영지당 합산 최대 20개)" },
  GUARD:         { type: "GUARD",         name: "창기병 경비대",   icon: "🛡️", maxPerTile: 6,  costGp: 3500,  gpPerMin: 0,   goldPerMin: 0,   dmg: 145, cooldownMs: 1400, rangeM: 180, desc: "균형형 창기병 — 영지 수비 및 공성 원정 참전" },
  GUARD_AXE:     { type: "GUARD_AXE",     name: "도끼 광전사",     icon: "🪓", maxPerTile: 4,  costGp: 5000,  gpPerMin: 0,   goldPerMin: 0,   dmg: 225, cooldownMs: 1450, rangeM: 180, desc: "고화력 도끼 기사 — 적 경비병·몬스터 분쇄 특화" },
  GUARD_PALADIN: { type: "GUARD_PALADIN", name: "성기사 근위대",   icon: "⚔️", maxPerTile: 4,  costGp: 6500,  gpPerMin: 0,   goldPerMin: 0,   dmg: 195, cooldownMs: 1350, rangeM: 180, desc: "최상위 체력 중장갑 성기사 — 공성 선봉 탱커" },
  MOBILE_CANNON: { type: "MOBILE_CANNON", name: "이동식 대포",     icon: "💣", maxPerTile: 4,  costGp: 9000,  magicStoneCost: 30, gpPerMin: 0,   goldPerMin: 0,   dmg: 380, cooldownMs: 2800, rangeM: 150, capitalOnly: true, desc: "[본진 전용 · 💎마정석 30개 필수(사냥 전용)] 공성 시 자동 출동해 150m 거리에서 포탄 발사 (성 피해 ×1.8)" },
  CATAPULT:      { type: "CATAPULT",      name: "공성용 투석기",   icon: "🪨", maxPerTile: 3,  costGp: 12000, magicStoneCost: 50, gpPerMin: 0,   goldPerMin: 0,   dmg: 540, cooldownMs: 3600, rangeM: 100, capitalOnly: true, desc: "[본진 전용 · 💎마정석 50개 필수(사냥 전용)] 공성 시 100m 원거리에서 불타는 거석 투척 (성 피해 ×2.5)" }
};

// 돈나무 성장 정책:
// - 신규 영지 점령으로 자동 설치되는 기본 돈나무는 기존 나무를 성장시키지 않음
// - 나를 포함한 누군가가 상점에서 10,000 골드로 새 돈나무 묘목을 구매할 때마다 기존 나무가 +1,000 골드씩 성장
export const MINE_RESERVE_MIN_GP = 5000;
export const MINE_RESERVE_MAX_GP = 500000;
export const MAX_MINERS_PER_MINE = 20;
export const MINER_HIRE_COST_GP = 2500;
export const MINER_DAILY_FRACTION = 1 / 2000; // 광부 1명당 하루 매장량의 1/2000 채굴

export function rollMineReserveGp() {
  // 5,000 ~ 500,000 골드 랜덤 매장량 (100 골드 단위 반올림)
  const raw = MINE_RESERVE_MIN_GP + Math.random() * (MINE_RESERVE_MAX_GP - MINE_RESERVE_MIN_GP);
  return Math.round(raw / 100) * 100;
}

export function calcMineRates(mineStruct) {
  const maxRes = Number(mineStruct.reserveMaxGp || 50000);
  const remRes = Math.max(0, Number(mineStruct.reserveRemainGp ?? maxRes));
  const miners = Math.max(1, Math.min(MAX_MINERS_PER_MINE, Number(mineStruct.miners || 1)));
  const perMinerDailyGp = maxRes * MINER_DAILY_FRACTION;
  const totalDailyGp = remRes > 0 ? perMinerDailyGp * miners : 0;
  const gpPerMin = totalDailyGp / 1440;
  return { maxRes, remRes, miners, perMinerDailyGp, totalDailyGp, gpPerMin };
}

export function hireMinerOnMine(state, structId, myOwnerId) {
  const s = state.structures.find((x) => x.id === structId && x.type === "MINE" && x.ownerId === myOwnerId);
  if (!s) return { ok: false, error: "내 금광을 찾을 수 없습니다." };
  const cur = s.miners || 1;
  if (cur >= MAX_MINERS_PER_MINE) return { ok: false, error: `광부는 금광당 최대 ${MAX_MINERS_PER_MINE}명까지 고용할 수 있습니다.` };
  if (state.gpBalance < MINER_HIRE_COST_GP) return { ok: false, error: `골드가 부족합니다. (필요: ${MINER_HIRE_COST_GP} 골드)` };
  state.gpBalance -= MINER_HIRE_COST_GP;
  s.miners = cur + 1;
  return { ok: true, miners: s.miners, costGp: MINER_HIRE_COST_GP };
}

export const MAX_GUARD_LEVEL = 10;

export const UNIT_TYPES = ["GUARD", "GUARD_AXE", "GUARD_PALADIN", "MOBILE_CANNON", "CATAPULT"];

export function isAllyCombatUnit(type) {
  return UNIT_TYPES.includes(type);
}

export function getGuardStats(guardStruct) {
  const lv = Math.max(1, Math.min(MAX_GUARD_LEVEL, Number(guardStruct?.level || 1)));
  const t = guardStruct?.type || "GUARD";
  if (t === "GUARD_AXE") {
    return { level: lv, dmg: 225 + (lv - 1) * 95, maxHp: 1750 + (lv - 1) * 650, upgradeCostGp: lv >= MAX_GUARD_LEVEL ? 0 : 2600 + lv * 1800, visualTier: 2 };
  }
  if (t === "GUARD_PALADIN") {
    return { level: lv, dmg: 195 + (lv - 1) * 85, maxHp: 2600 + (lv - 1) * 900, upgradeCostGp: lv >= MAX_GUARD_LEVEL ? 0 : 3200 + lv * 2000, visualTier: 3 };
  }
  if (t === "MOBILE_CANNON") {
    return { level: lv, dmg: 380 + (lv - 1) * 145, maxHp: 1800 + (lv - 1) * 600, upgradeCostGp: lv >= MAX_GUARD_LEVEL ? 0 : 4000 + lv * 2500, visualTier: 0 };
  }
  if (t === "CATAPULT") {
    return { level: lv, dmg: 540 + (lv - 1) * 200, maxHp: 2200 + (lv - 1) * 700, upgradeCostGp: lv >= MAX_GUARD_LEVEL ? 0 : 5000 + lv * 3000, visualTier: 0 };
  }
  return {
    level: lv,
    dmg: 145 + (lv - 1) * 75,
    maxHp: 1400 + (lv - 1) * 550,
    upgradeCostGp: lv >= MAX_GUARD_LEVEL ? 0 : 2000 + lv * 1500,
    visualTier: lv >= 7 ? 3 : lv >= 4 ? 2 : 1
  };
}

export function getGuardFrameUrl(level, animName, tick, guardType = "GUARD") {
  const tier = guardType === "GUARD_PALADIN" ? 3 : guardType === "GUARD_AXE" ? 2 : (level >= 7 ? 3 : level >= 4 ? 2 : 1);
  const g = ASSETS.guardTiers[tier] || ASSETS.guardTiers[1];
  const mapAnim = { idle: "IDLE", walk: "WALK", attack: "ATTACK", hit: "HURT" }[animName] || "IDLE";
  const n = String(tick % 10).padStart(3, "0");
  return `${g.path}Knight_${g.num}__${mapAnim}_${n}.png`;
}

export function isUpgradeableCombatStructure(type) {
  return type === "ARCHER" || type === "CANNON" || isAllyCombatUnit(type);
}

export function getCombatStructureStats(s) {
  const type = typeof s === "string" ? s : s?.type;
  const lv = Math.max(1, Math.min(MAX_GUARD_LEVEL, Number(s?.level || 1)));
  const spec = STRUCTURE_SPECS[type] || { costGp: 300, dmg: 100 };
  let base;
  if (isAllyCombatUnit(type)) {
    base = getGuardStats(s);
  } else if (type === "CANNON") {
    base = {
      level: lv,
      dmg: Math.round((spec.dmg || 220) * (1 + (lv - 1) * 0.28)),
      maxHp: 16000 + (lv - 1) * 5500,
      upgradeCostGp: lv >= MAX_GUARD_LEVEL ? 0 : 2800 + lv * 2000,
      visualTier: lv >= 7 ? 3 : lv >= 4 ? 2 : 1
    };
  } else {
    // ARCHER tower
    base = {
      level: lv,
      dmg: Math.round((spec.dmg || 110) * (1 + (lv - 1) * 0.28)),
      maxHp: 12000 + (lv - 1) * 4200,
      upgradeCostGp: lv >= MAX_GUARD_LEVEL ? 0 : 2000 + lv * 1500,
      visualTier: lv >= 7 ? 3 : lv >= 4 ? 2 : 1
    };
  }
  const curHp = typeof s === "object" && s?.hp !== undefined ? s.hp : base.maxHp;
  const isWreck = Boolean(typeof s === "object" && s?.isWreck);
  // 공성장비·경비병 수리비는 기존 대비 10배 상향 (타워는 기존 비율 유지)
  const repairMult = isAllyCombatUnit(type) ? 10 : 1;
  const repairCostGp = isWreck
    ? Math.max(40 * repairMult, Math.round((spec.costGp || 300) * 0.35 * repairMult))
    : curHp < base.maxHp
      ? Math.max(20 * repairMult, Math.round((spec.costGp || 300) * 0.30 * repairMult * (1 - curHp / base.maxHp)))
      : 0;
  const summonCostGp = Math.max(10, Math.round((spec.costGp || 300) * 0.1));
  return { ...base, repairCostGp, summonCostGp, isWreck };
}

export function upgradeCombatStructureById(state, structId, myOwnerId) {
  const s = state.structures.find((x) => x.id === structId && isUpgradeableCombatStructure(x.type) && x.ownerId === myOwnerId);
  if (!s) return { ok: false, error: "내 타워/병력/공성 병기를 찾을 수 없습니다." };
  if (s.isWreck) return { ok: false, error: "파손된 시설은 먼저 수리한 뒤 업그레이드할 수 있습니다." };
  const st = getCombatStructureStats(s);
  if (st.level >= MAX_GUARD_LEVEL) return { ok: false, error: `이미 최대 레벨(Lv.${MAX_GUARD_LEVEL})입니다.` };
  if (state.gpBalance < st.upgradeCostGp) return { ok: false, error: `골드가 부족합니다. (필요: ${st.upgradeCostGp.toLocaleString()} 골드)` };
  state.gpBalance -= st.upgradeCostGp;
  s.level = st.level + 1;
  const nextSt = getCombatStructureStats(s);
  s.dmg = nextSt.dmg;
  s.maxHp = nextSt.maxHp;
  s.hp = nextSt.maxHp;
  return { ok: true, newLevel: s.level, costGp: st.upgradeCostGp, stats: nextSt };
}

export function repairCombatStructureById(state, structId, myOwnerId) {
  const s = state.structures.find((x) => x.id === structId && isUpgradeableCombatStructure(x.type) && x.ownerId === myOwnerId);
  if (!s) return { ok: false, error: "수리할 내 타워/병기를 찾을 수 없습니다." };
  const st = getCombatStructureStats(s);
  if (!s.isWreck && (s.hp === undefined || s.hp >= st.maxHp)) {
    return { ok: false, error: "이미 최대 내구도 상태입니다." };
  }
  const cost = st.repairCostGp;
  if (state.gpBalance < cost) return { ok: false, error: `수리 골드가 부족합니다. (필요: ${cost.toLocaleString()} 골드)` };
  state.gpBalance -= cost;
  s.isWreck = false;
  s.wreckHp = null;
  s.wreckMaxHp = null;
  s.maxHp = st.maxHp;
  s.hp = st.maxHp;
  s.dmg = st.dmg;
  return { ok: true, costGp: cost, stats: st };
}

export function upgradeGuardById(state, structId, myOwnerId) {
  return upgradeCombatStructureById(state, structId, myOwnerId);
}

export function deleteStructureById(state, structId, myOwnerId) {
  const idx = state.structures.findIndex((x) => x.id === structId && x.ownerId === myOwnerId);
  if (idx === -1) return { ok: false, error: "내 시설물만 삭제할 수 있습니다." };
  const [removed] = state.structures.splice(idx, 1);
  return { ok: true, removed };
}

/**
 * 몬스터 처치 드롭 테이블 (물약 · 골드 토큰 · 강화석 · 보호주문서 · 장비 아이템)
 * - 보스급 레이드 몬스터(T4~T5 isBoss) 전용 희귀 16종 장비는 상점 구매 불가 · 보스 처치 시 낮은 확률로만 드롭!
 */
export const BOSS_RAID_DROP_GEAR = [
  "flame_lance",
  "elven_longbow",
  "dragon_slayer",
  "valhalla_bow",
  "aegis_armor",
  "valhalla_crown",
  "earth_amulet",
  "rune_earring",
  "plate_gauntlets",
  "wool_cape",
  "shadow_cloak",
  "mirror_shield",
  "cross_belt",
  "valkyrie_boots",
  "ruby_ring",
  "imperial_signet"
];

const DROP_GEAR_BY_TIER = {
  1: ["winged_helm", "silver_necklace", "moon_earring", "leather_gloves", "leather_boots"],
  2: ["silver_halberd", "hunter_bow", "wooden_shield", "iron_leggings"],
  3: ["paladin_plate", "raven_shield", "plate_greaves"],
  4: ["paladin_plate", "raven_shield", "plate_greaves"],
  5: ["paladin_plate", "raven_shield", "plate_greaves"]
};

export function rollMonsterDrop(tier = 1, isBoss = false) {
  const drops = { potions: 0, bonusGpToken: 0, magicStones: 0, weaponScrolls: 0, armorScrolls: 0, protectScrolls: 0, gearId: null, isBossRare: false };
  if (Math.random() < 0.38) drops.potions = 1 + (tier >= 3 ? 1 : 0);
  if (Math.random() < 0.34) drops.bonusGpToken = Math.round((12 + tier * 18) * (0.8 + Math.random() * 0.5));
  if (Math.random() < 0.35) drops.magicStones = 1 + (tier >= 3 ? 1 : 0); // 💎 마정석 드롭
  if (Math.random() < 0.22) drops.weaponScrolls = 1;                     // 📜 무기 마법서 드롭
  if (Math.random() < 0.22) drops.armorScrolls = 1;                      // 🛡️ 갑옷 마법서 드롭
  if (tier >= 2 && Math.random() < 0.08 + tier * 0.02) drops.protectScrolls = 1;
  // 보스급 레이드 몬스터(T4~T5) 사냥 시 낮은 확률(T4 5%, T5 8%)로 보스 전용 희귀 16종 장비 드롭!
  if (isBoss && Math.random() < (tier >= 5 ? 0.08 : 0.05)) {
    drops.gearId = BOSS_RAID_DROP_GEAR[Math.floor(Math.random() * BOSS_RAID_DROP_GEAR.length)];
    drops.isBossRare = true;
  } else if (Math.random() < 0.12 + tier * 0.02) {
    const pool = DROP_GEAR_BY_TIER[Math.min(5, Math.max(1, tier))] || DROP_GEAR_BY_TIER[1];
    drops.gearId = pool[Math.floor(Math.random() * pool.length)];
  }
  return drops;
}
export const TREE_PURCHASE_COST_GP = 1000;
export const TREE_POOL_SHARE_RATE = 0.9; // 판매액 90%(900 골드)를 기존 나무 수(N)로 균등 배당, 10%(100 골드) 소각
export const TREE_GROWTH_PER_PURCHASE_GP = 900;
export const TREE_MAX_GROWTH_GP = 10000; // 돈나무 수확 상한선 10,000 골드
export const HARBOR_GROWTH_PER_BUILD_GP = 1500;
const TREE_STAGE_GROWTH_GP = [0, 300, 700, 1200, 2000, 3000, 4200, 5500, 7000, 8500, 10000];

export const MAX_SHIPS_PER_HARBOR = 20;
export const TRADE_SHIP_COST_GP = 3000;
export const FISHING_BOAT_COST_GP = 1800;
export const MAX_CASTLE_LEVEL = 10;

export function getCastleUpgradeCostGp(castleLevel = 1) {
  if (castleLevel >= MAX_CASTLE_LEVEL) return 0;
  return (500 + castleLevel * 400) * 10;
}

export function upgradeCastleOnTile(state, tileKey, myOwnerId) {
  const terr = state.territories[tileKey];
  if (!terr || terr.ownerId !== myOwnerId) return { ok: false, error: "내가 점령한 영지의 성만 업그레이드할 수 있습니다." };
  const lv = terr.castleLevel || 1;
  if (lv >= MAX_CASTLE_LEVEL) return { ok: false, error: `이미 캐슬 최대 레벨(Lv.${MAX_CASTLE_LEVEL})입니다.` };
  const cost = getCastleUpgradeCostGp(lv);
  if (state.gpBalance < cost) return { ok: false, error: `골드가 부족합니다! (필요: ${cost.toLocaleString()} 골드 / 보유: ${Math.floor(state.gpBalance).toLocaleString()} 골드)` };
  state.gpBalance -= cost;
  terr.castleLevel = lv + 1;
  terr.castleMaxHp = (terr.castleMaxHp || 120000) + 60000;
  terr.castleHp = terr.castleMaxHp;
  return { ok: true, newLevel: terr.castleLevel, newMaxHp: terr.castleMaxHp, costGp: cost };
}

export function buildBoatAtHarbor(state, structId, boatKind, myOwnerId) {
  const s = state.structures.find((x) => x.id === structId && x.type === "HARBOR" && x.ownerId === myOwnerId);
  if (!s) return { ok: false, error: "내 무역항을 찾을 수 없습니다." };
  const terr = state.territories[s.tileKey];
  const terrainType = terr?.terrainType || "LAND";

  // 막혀있는 호수(LAKE)는 무역선 생성 불가 (고깃배만 가능)
  if (boatKind === "trade" && terrainType === "LAKE") {
    return { ok: false, error: "막혀있는 호수에서는 무역선을 건조할 수 없습니다! 고깃배만 건조 가능합니다." };
  }

  const tradeCount = s.tradeShips || 0;
  const fishCount = s.fishingBoats || 0;
  if (tradeCount + fishCount >= MAX_SHIPS_PER_HARBOR) {
    return { ok: false, error: `항구당 선박(무역선+고깃배)은 최대 ${MAX_SHIPS_PER_HARBOR}대까지 건조할 수 있습니다.` };
  }

  const cost = boatKind === "trade" ? TRADE_SHIP_COST_GP : FISHING_BOAT_COST_GP;
  if (state.gpBalance < cost) {
    return { ok: false, error: `골드가 부족합니다! (필요: ${cost.toLocaleString()} 골드 / 보유: ${Math.floor(state.gpBalance).toLocaleString()} 골드)` };
  }

  state.gpBalance -= cost;
  if (boatKind === "trade") s.tradeShips = tradeCount + 1;
  else s.fishingBoats = fishCount + 1;

  // 선박 건조 금액의 1/10 골드가 기존 무역항 배당 풀(globalHarborPoolGp)에 누적 성장!
  const dividendAdd = Math.round(cost * 0.1);
  state.globalHarborPoolGp = (state.globalHarborPoolGp || 0) + dividendAdd;

  return { ok: true, costGp: cost, dividendAdd, tradeShips: s.tradeShips || 0, fishingBoats: s.fishingBoats || 0 };
}

export function getHarborEvolution(harborStartPoolGp, globalHarborPoolGp, claimedPoolGp = 0) {
  const startPool = Number(harborStartPoolGp || 0);
  const curPool = Number(globalHarborPoolGp || 0);
  const totalGrowthGp = Math.max(0, Math.round(curPool - startPool));
  const claimableGp = Math.max(0, Math.round(totalGrowthGp - Number(claimedPoolGp || 0)));
  return { totalGrowthGp, claimableGp };
}

export function getTreeEvolution(treeOrOrder, globalTreeCount, globalTreePoolPerTree = null) {
  let growthGp = 0;
  let afterCount = 0;
  if (treeOrOrder && typeof treeOrOrder === "object" && globalTreePoolPerTree !== null) {
    const startPool = Number(treeOrOrder.startPoolPerTree ?? globalTreePoolPerTree ?? 0);
    growthGp = Math.min(TREE_MAX_GROWTH_GP, Math.max(0, Math.floor(Number(globalTreePoolPerTree || 0) - startPool)));
    afterCount = Math.max(0, (globalTreeCount || 0) - (treeOrOrder.plantOrder || 0));
  } else {
    const plantOrder = typeof treeOrOrder === "object" ? (treeOrOrder?.plantOrder || 0) : (treeOrOrder || 0);
    afterCount = Math.max(0, (globalTreeCount || 0) - plantOrder);
    growthGp = Math.min(TREE_MAX_GROWTH_GP, afterCount * 100);
  }
  let stage = 1;
  for (let i = TREE_STAGE_GROWTH_GP.length - 1; i >= 0; i--) {
    if (growthGp >= TREE_STAGE_GROWTH_GP[i]) {
      stage = i + 1;
      break;
    }
  }
  const valueMult = Number((growthGp / TREE_PURCHASE_COST_GP).toFixed(2));
  const nextNeedGp = stage < 11 ? TREE_STAGE_GROWTH_GP[stage] - growthGp : 0;
  return { stage, afterCount, growthGp, valueMult, nextNeedGp, img: ASSETS.treeStage(stage) };
}

export function getTreeHarvestValueGp(tree, globalTreeCount, globalTreePoolPerTree = 0) {
  const evo = getTreeEvolution(tree, globalTreeCount, globalTreePoolPerTree);
  const idStr = String(tree?.id || "");
  const isFree = Boolean(tree?.isStarterFree) || idStr.startsWith("init_") || idStr.startsWith("st_auto_") || idStr.startsWith("rival_");
  // 배당 풀(90% ÷ N) 균등분배 방식: 누적 배당금(최대 10,000 골드)만 수확하여 인플레이션·무한복사 원천 차단!
  const harvestGp = Math.min(TREE_MAX_GROWTH_GP, evo.growthGp);
  return {
    baseGp: 0,
    growthGp: evo.growthGp,
    harvestGp,
    isFree,
    evo
  };
}

export function harvestMoneyTreeById(state, structId, myOwnerId) {
  const idx = state.structures.findIndex((x) => x.id === structId && x.type === "TREE" && x.ownerId === myOwnerId);
  if (idx === -1) return { ok: false, error: "수확할 내 돈나무를 찾을 수 없습니다." };
  const s = state.structures[idx];
  const info = getTreeHarvestValueGp(s, state.globalTreeCount, state.globalTreePoolPerTree || 0);
  if (info.harvestGp <= 0) {
    return { ok: false, error: "아직 누적된 배당 골드가 없습니다! (새 돈나무 1,000 골드가 심어질 때마다 900 골드가 기존 나무들에 1/N 균등 배당됩니다)" };
  }
  state.structures.splice(idx, 1);
  return { ok: true, ...info, removed: s };
}

export function getSpriteFrameUrl(cfg, animName, tick) {
  const anim = cfg.anims[animName] || cfg.anims.idle;
  const n = (cfg.start || 0) + (tick % anim.frames);
  const num = cfg.pad > 0 ? String(n).padStart(cfg.pad, "0") : String(n);
  return `${cfg.path}${anim.prefix}${num}.png`;
}

export function getMinerFrameUrl(animName, tick) {
  const anim = ASSETS.miner.anims[animName] || ASSETS.miner.anims.idle;
  const n = tick % anim.frames;
  return encodeURI(`${ASSETS.miner.base}${anim.folder}/${anim.prefix}${String(n).padStart(3, "0")}.png`);
}

/**
 * 플레이어가 보유한 영지 수에 따라 다음 AI 영지의 몬스터 티어 결정
 * 첫 영지 = T1 (쉬움) -> 이후 점진적 상승 T2 -> T3 -> T4 -> T5
 */
export function getNextAiTier(ownedTerritoryCount) {
  if (ownedTerritoryCount <= 0) return 1;
  if (ownedTerritoryCount <= 2) return 2;
  if (ownedTerritoryCount <= 4) return 3;
  if (ownedTerritoryCount <= 6) return 4;
  return 5;
}

/**
 * 영지 점령 후 플레이어 이동 가능 여부 판정:
 * - 내가 보유한 영지 내부 OR 내 영지와 8방향 인접한 영지
 * - 아직 보유 영지가 0개일 때는 현재 GPS 시작 영지 내부에서만 이동 가능
 */
export function canMoveToTile(targetTileKey, territories, myOwnerId, gpsTileKey, playerTileKey = null, isAdmin = false, guildAllyIds = null) {
  if (isAdmin) return true; // 관리자는 지구상 모든 영지에 무제한 접근 가능
  const targetOwnerId = territories[targetTileKey]?.ownerId;
  if (guildAllyIds && targetOwnerId && guildAllyIds.has(targetOwnerId)) {
    return true; // 🤝 길드(연맹) 동맹 영지는 어디서든 무료 자유 이동!
  }
  const myTiles = Object.values(territories).filter((t) => t.ownerId === myOwnerId);
  if (myTiles.length === 0) {
    if (targetTileKey === gpsTileKey || (playerTileKey && targetTileKey === playerTileKey)) return true;
    // 보유 영지가 없는 초보자가 타 유저 영지에서 시작한 경우: 해당 영주의 모든 영지(수도 포함)를 자유롭게 이동해 T1 사냥터로 갈 수 있음!
    const hostOwnerId = territories[gpsTileKey]?.ownerId || (playerTileKey ? territories[playerTileKey]?.ownerId : null);
    if (hostOwnerId && hostOwnerId !== myOwnerId && targetOwnerId === hostOwnerId) {
      return true;
    }
    return false;
  }
  if (targetOwnerId === myOwnerId) return true;
  if (targetTileKey === gpsTileKey) return true; // 내 실제 GPS 위치 영지에서는 언제든 활동 가능
  const target = parseTileKey(targetTileKey);
  return myTiles.some((mt) => isAdjacentTile(parseTileKey(mt.tileKey), target));
}

/**
 * 영지 초기 생성 (AI 영지 또는 시뮬레이션 타 유저 영지)
 * 캐슬 기본 체력 10배 상향 + 2번째 AI 영지부터 보유 영지 수에 따라 제곱(n²) 난이도 적용
 */
export const AI_CASTLE_HP_BY_TIER = {
  1: 120000,
  2: 280000,
  3: 550000,
  4: 950000,
  5: 1600000
};

export function getAiDifficultyScale(ownedTerritoryCount = 0) {
  if (ownedTerritoryCount <= 0) return 1; // 최초 1번째 AI 영지는 쉬움(×1)
  const n = ownedTerritoryCount + 1;
  return n * n; // 2번째 ×4, 3번째 ×9, 4번째 ×16, 5번째 ×25 ... 제곱 상승
}

export const AI_CASTLE_DEFENSE_BY_TIER = {
  1: { archers: 2, cannons: 0, guards: 3, guardHp: 1800,  guardAtk: 120, towerDmg: 110 },
  2: { archers: 2, cannons: 1, guards: 4, guardHp: 3800,  guardAtk: 210, towerDmg: 180 },
  3: { archers: 3, cannons: 1, guards: 5, guardHp: 7200,  guardAtk: 320, towerDmg: 270 },
  4: { archers: 3, cannons: 2, guards: 6, guardHp: 13000, guardAtk: 460, towerDmg: 380 },
  5: { archers: 4, cannons: 3, guards: 7, guardHp: 22000, guardAtk: 650, towerDmg: 520 }
};

export function createTerritoryData(bounds, options = {}) {
  const {
    ownerId = null,
    ownerName = "AI 수비군",
    isCapital = false,
    terrainType = "LAND",
    tier = 1,
    isRivalPlayer = false,
    ownedCount = 0
  } = options;

  const aiScale = (!ownerId && !isRivalPlayer) ? getAiDifficultyScale(ownedCount) : 1;
  const castleMaxHp = isRivalPlayer
    ? 120000 + tier * 80000
    : Math.round((AI_CASTLE_HP_BY_TIER[tier] || 120000) * aiScale);

  return {
    tileKey: bounds.key,
    z: bounds.z,
    x: bounds.x,
    y: bounds.y,
    bounds,
    ownerId,
    ownerName,
    isCapital,
    isRivalPlayer,
    terrainType,
    tier,
    aiDifficultyScale: aiScale,
    castleHp: castleMaxHp,
    castleMaxHp,
    castleLevel: 1,
    conqueredAt: ownerId ? Date.now() : null
  };
}

/**
 * 주인이 없는 AI 성 주변에 기본 수비 타워(아처/캐논)와 성 수비 경비병(Knight) 자동 배치
 */
export function seedAiCastleDefenses(state, terr, waterPaths = [], ownedCount = 0) {
  if (!terr || terr.ownerId !== null) return;
  const alreadySeeded = state.structures.some((s) => s.tileKey === terr.tileKey && s.isAiDefense);
  if (alreadySeeded) return;

  const cfg = AI_CASTLE_DEFENSE_BY_TIER[terr.tier] || AI_CASTLE_DEFENSE_BY_TIER[1];
  const aiScale = terr.aiDifficultyScale || getAiDifficultyScale(ownedCount);
  const atkScale = Math.max(1, Math.round(Math.sqrt(aiScale)));
  const b = terr.bounds || tileToBounds(terr.x, terr.y, terr.z || 15);
  const cLat = terr.castleLat ?? b.centerLat;
  const cLng = terr.castleLng ?? b.centerLng;
  const towerR = 0.00105; // 성 주변 약 105m 링
  const guardR = 0.0007;

  const totalTowers = cfg.archers + cfg.cannons;
  let idx = 0;
  for (let i = 0; i < cfg.archers; i++, idx++) {
    const ang = (idx * Math.PI * 2) / Math.max(1, totalTowers) + Math.PI / 4;
    const archerHp = Math.round(18000 * terr.tier * aiScale);
    state.structures.push({
      id: `aidef_${terr.tileKey}_a_${i}`,
      tileKey: terr.tileKey,
      ownerId: "ai_garrison",
      isAiDefense: true,
      type: "ARCHER",
      lat: cLat + Math.cos(ang) * towerR,
      lng: cLng + Math.sin(ang) * towerR,
      hp: archerHp,
      maxHp: archerHp,
      dmg: Math.round(cfg.towerDmg * atkScale),
      level: terr.tier,
      createdAt: Date.now()
    });
  }
  for (let i = 0; i < cfg.cannons; i++, idx++) {
    const ang = (idx * Math.PI * 2) / Math.max(1, totalTowers) + Math.PI / 4;
    const cannonHp = Math.round(26000 * terr.tier * aiScale);
    state.structures.push({
      id: `aidef_${terr.tileKey}_c_${i}`,
      tileKey: terr.tileKey,
      ownerId: "ai_garrison",
      isAiDefense: true,
      type: "CANNON",
      lat: cLat + Math.cos(ang) * towerR,
      lng: cLng + Math.sin(ang) * towerR,
      hp: cannonHp,
      maxHp: cannonHp,
      dmg: Math.round(cfg.towerDmg * 1.75 * atkScale),
      level: terr.tier,
      createdAt: Date.now()
    });
  }
  for (let i = 0; i < cfg.guards; i++) {
    const ang = (i * Math.PI * 2) / Math.max(1, cfg.guards);
    const gHp = Math.round(cfg.guardHp * aiScale);
    state.structures.push({
      id: `aidef_${terr.tileKey}_g_${i}`,
      tileKey: terr.tileKey,
      ownerId: "ai_garrison",
      isAiDefense: true,
      type: "GUARD",
      lat: cLat + Math.cos(ang) * guardR,
      lng: cLng + Math.sin(ang) * guardR,
      hp: gHp,
      maxHp: gHp,
      dmg: Math.round(cfg.guardAtk * atkScale),
      level: terr.tier,
      createdAt: Date.now()
    });
  }
}

/**
 * 점령 완료 처리:
 * - AI 영지 점령 시: 소유자 각인 + 첫 영지면 수도 지정 + 기본 돈나무 5그루 & 금광 1개 자동 설치
 * - 타 유저 영지 점령 시: 소유자 변경 + 영지 내 모든 시설/자원 소유권을 새로운 영주로 이전!
 */
export function applyConquest(state, tileKey, myOwnerId, myName) {
  const terr = state.territories[tileKey];
  if (!terr) return null;

  const prevOwnedCount = Object.values(state.territories).filter((t) => t.ownerId === myOwnerId).length;
  const isFirst = prevOwnedCount === 0;
  const wasOtherPlayer = Boolean(terr.ownerId && terr.ownerId !== myOwnerId);

  terr.ownerId = myOwnerId;
  terr.ownerName = myName;
  terr.isRivalPlayer = false;
  terr.isCapital = isFirst ? true : false;
  terr.castleMaxHp = Math.max(terr.castleMaxHp, 120000);
  terr.castleHp = terr.castleMaxHp;
  terr.conqueredAt = Date.now();

  let transferredCount = 0;
  if (wasOtherPlayer) {
    // 타 유저 영지 내 모든 자원/시설 소유권 이전
    state.structures.forEach((s) => {
      if (s.tileKey === tileKey) {
        s.ownerId = myOwnerId;
        transferredCount += 1;
      }
    });
  } else {
    // AI 영지 점령 시 기존 AI 수비 타워/경비병 제거
    state.structures = state.structures.filter((s) => !(s.tileKey === tileKey && s.isAiDefense));
    // 무료 돈나무 5그루 + 금광 1개는 최초 첫 영지(본진/수도) 점령 시에만 지급!
    // 이미 영지가 있는 유저가 다른 지역에서 AI 영지를 추가 점령할 때는 무료 지급하지 않음.
    const existingOnTile = state.structures.filter((s) => s.tileKey === tileKey);
    if (isFirst && existingOnTile.length === 0) {
      const b = terr.bounds || tileToBounds(terr.x, terr.y, terr.z);
      const latR = (b.north - b.south) * 0.22;
      const lngR = (b.east - b.west) * 0.22;
      const currentPurchasedOrder = state.globalTreeCount || 0;
      for (let i = 0; i < 5; i++) {
        const ang = (i * Math.PI * 2) / 5;
        state.structures.push({
          id: `st_${Date.now()}_t_${i}_${Math.random().toString(36).slice(2, 6)}`,
          tileKey,
          ownerId: myOwnerId,
          type: "TREE",
          lat: (terr.castleLat ?? b.centerLat) + Math.cos(ang) * latR,
          lng: (terr.castleLng ?? b.centerLng) + Math.sin(ang) * lngR,
          plantOrder: currentPurchasedOrder,
          startPoolPerTree: Number(state.globalTreePoolPerTree || 0),
          level: 1,
          createdAt: Date.now()
        });
      }
      const starterRes = rollMineReserveGp();
      state.structures.push({
        id: `st_${Date.now()}_m_${Math.random().toString(36).slice(2, 6)}`,
        tileKey,
        ownerId: myOwnerId,
        type: "MINE",
        lat: (terr.castleLat ?? b.centerLat) - latR * 0.85,
        lng: (terr.castleLng ?? b.centerLng) + lngR * 0.85,
        reserveMaxGp: starterRes,
        reserveRemainGp: starterRes,
        miners: 1,
        level: 1,
        createdAt: Date.now()
      });
    }
  }

  return {
    isFirst,
    wasOtherPlayer,
    transferredCount,
    territory: terr
  };
}

/**
 * 시설 건설 가능 여부 검사 및 생성
 */
export function buildStructureOnTile(state, tileKey, structType, lat, lng, myOwnerId) {
  const terr = state.territories[tileKey];
  if (!terr || terr.ownerId !== myOwnerId) {
    return { ok: false, error: "내가 점령한 영지에서만 건설할 수 있습니다." };
  }
  const spec = STRUCTURE_SPECS[structType];
  if (!spec) return { ok: false, error: "알 수 없는 시설입니다." };

  if (spec.capitalOnly && !terr.isCapital) {
    return { ok: false, error: `${spec.name}은(는) 내 본진(수도) 영지에서만 생산할 수 있습니다!` };
  }

  if (structType === "HARBOR") {
    const tMeta = TERRAIN_META[terr.terrainType] || TERRAIN_META.LAND;
    if (!tMeta.canHarbor) {
      return { ok: false, error: "항구는 바다(해안) 또는 강에 인접한 영지에서만 건설할 수 있습니다." };
    }
  }

  if (structType === "ARCHER" || structType === "CANNON") {
    const totalTowers = state.structures.filter((s) => s.tileKey === tileKey && !s.isAiDefense && (s.type === "ARCHER" || s.type === "CANNON")).length;
    if (totalTowers >= MAX_TOWERS_PER_TILE) {
      return { ok: false, error: `방어 타워(아처+캐논)는 한 영지당 최대 ${MAX_TOWERS_PER_TILE}개까지 설치할 수 있습니다.` };
    }
  }

  const sameCount = state.structures.filter((s) => s.tileKey === tileKey && s.type === structType).length;
  if (sameCount >= spec.maxPerTile) {
    return { ok: false, error: `${spec.name}은(는) 한 영지당 최대 ${spec.maxPerTile}개까지 설치할 수 있습니다.` };
  }

  if (state.gpBalance < spec.costGp) {
    return { ok: false, error: `골드가 부족합니다. (필요: ${spec.costGp.toLocaleString()} 골드)` };
  }

  const needStones = Number(spec.magicStoneCost || 0);
  if (needStones > 0) {
    const curStones = Number(state.player?.consumables?.magicStone || 0);
    if (curStones < needStones) {
      return { ok: false, error: `💎 마정석이 부족합니다! (필요: ${needStones}개 / 보유: ${curStones}개 · 몬스터 사냥으로만 획득 가능)` };
    }
  }

  state.gpBalance -= spec.costGp;
  if (needStones > 0) {
    if (!state.player.consumables) state.player.consumables = {};
    state.player.consumables.magicStone = Math.max(0, Number(state.player.consumables.magicStone || 0) - needStones);
  }

  const b = terr.bounds || tileToBounds(terr.x, terr.y, terr.z);
  const pt = (lat && lng) ? { lat, lng } : randomPointInTile(b, 0.18);

  let plantOrder = null;
  let startPoolPerTree = null;
  let harborStartPoolGp = null;
  if (structType === "TREE") {
    // 배당 풀 90%(900 골드) ÷ 기존 살아있는 돈나무 수(N) 균등분배 (10% 소각)
    const activeTrees = state.structures.filter((x) => x.type === "TREE").length;
    const poolDist = Math.round(spec.costGp * TREE_POOL_SHARE_RATE);
    if (activeTrees > 0) {
      state.globalTreePoolPerTree = Number(state.globalTreePoolPerTree || 0) + (poolDist / activeTrees);
    }
    state.globalTreeCount = (state.globalTreeCount || 0) + 1;
    plantOrder = state.globalTreeCount;
    startPoolPerTree = Number(state.globalTreePoolPerTree || 0);
  } else if (structType === "HARBOR") {
    // 새 무역항 개설 시 금액의 1/10 골드가 기존 무역항 배당 풀에 누적!
    const dividendAdd = Math.round(spec.costGp * 0.1);
    state.globalHarborPoolGp = (state.globalHarborPoolGp || 0) + dividendAdd;
    harborStartPoolGp = state.globalHarborPoolGp;
  }

  const mineRes = structType === "MINE" ? rollMineReserveGp() : null;
  const combatInit = isUpgradeableCombatStructure(structType) ? getCombatStructureStats({ type: structType, level: 1 }) : null;
  const newStruct = {
    id: `st_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    tileKey,
    ownerId: myOwnerId,
    type: structType,
    lat: pt.lat,
    lng: pt.lng,
    plantOrder,
    startPoolPerTree,
    harborStartPoolGp,
    harborClaimedGp: 0,
    ...(structType === "MINE" ? { reserveMaxGp: mineRes, reserveRemainGp: mineRes, miners: 1 } : {}),
    ...(combatInit ? { hp: combatInit.maxHp, maxHp: combatInit.maxHp, dmg: combatInit.dmg, isWreck: false } : {}),
    level: 1,
    createdAt: Date.now()
  };
  state.structures.push(newStruct);

  return { ok: true, structure: newStruct, costGp: spec.costGp, magicStoneCost: needStones };
}

/**
 * 전체 영지의 분당 골드 / 골드 생산량 계산
 */
export function calcIncomePerMinute(state, myOwnerId) {
  let gpPerMin = 0;
  let goldPerMin = 0;
  let treeCount = 0;
  let mineCount = 0;
  let harborCount = 0;

  for (const s of state.structures) {
    if (s.ownerId !== myOwnerId) continue;
    const spec = STRUCTURE_SPECS[s.type];
    if (!spec) continue;

    const terr = state.territories[s.tileKey];
    const lakeBonus = terr?.terrainType === "LAKE" ? 1.1 : 1.0;

    if (s.type === "TREE") {
      // 돈나무는 자동 분당 수익 없음 — 직접 수확(harvest)해야 골드를 획득하고 수확 후 나무 삭제!
      treeCount += 1;
    } else if (s.type === "MINE") {
      mineCount += 1;
      const mr = calcMineRates(s);
      gpPerMin += mr.gpPerMin * lakeBonus;
      goldPerMin += (mr.gpPerMin * 22) * lakeBonus;
    } else if (s.type === "HARBOR") {
      // 무역항 분당 무조건 수익 완전 제거! 신규 무역항/선박 건조 금액의 1/10 골드가 배당으로 누적
      harborCount += 1;
    }
  }

  return {
    gpPerMin: Number(gpPerMin.toFixed(1)),
    goldPerMin: Math.round(goldPerMin),
    treeCount,
    mineCount,
    harborCount
  };
}

/**
 * 인접 시뮬레이션 타 유저 영지 시드 (초기 플레이 시 PvP 영지 점령/자원 인수 체험용)
 */
export function seedRivalTerritory(state, bounds, rivalId, rivalName, tier = 2) {
  if (state.territories[bounds.key]) return;
  const terr = createTerritoryData(bounds, {
    ownerId: rivalId,
    ownerName: rivalName,
    terrainType: "LAND",
    tier,
    isRivalPlayer: true
  });
  state.territories[bounds.key] = terr;

  // 타 유저 영지에는 돈나무 4그루, 금광 1개, 아처타워 1개, 경비대 2명이 배치되어 있음
  const latR = (bounds.north - bounds.south) * 0.2;
  const lngR = (bounds.east - bounds.west) * 0.2;
  // 타 유저 영지 시드 돈나무도 globalTreeCount를 임의로 올리지 않음
  const curOrder = state.globalTreeCount || 0;
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI * 2) / 4;
    state.structures.push({
      id: `rival_${bounds.key}_t_${i}`,
      tileKey: bounds.key,
      ownerId: rivalId,
      type: "TREE",
      lat: bounds.centerLat + Math.cos(ang) * latR,
      lng: bounds.centerLng + Math.sin(ang) * lngR,
      plantOrder: curOrder,
      level: 1,
      createdAt: Date.now() - 3600000
    });
  }
  state.structures.push({
    id: `rival_${bounds.key}_m_1`,
    tileKey: bounds.key,
    ownerId: rivalId,
    type: "MINE",
    lat: bounds.centerLat + latR * 0.7,
    lng: bounds.centerLng - lngR * 0.7,
    level: 1,
    createdAt: Date.now() - 3600000
  });
  state.structures.push({
    id: `rival_${bounds.key}_a_1`,
    tileKey: bounds.key,
    ownerId: rivalId,
    type: "ARCHER",
    lat: bounds.centerLat - latR * 0.6,
    lng: bounds.centerLng + lngR * 0.6,
    level: 1,
    createdAt: Date.now() - 3600000
  });
  state.structures.push({
    id: `rival_${bounds.key}_g_1`,
    tileKey: bounds.key,
    ownerId: rivalId,
    type: "GUARD",
    lat: bounds.centerLat - latR * 0.4,
    lng: bounds.centerLng - lngR * 0.4,
    level: 1,
    createdAt: Date.now() - 3600000
  });
}

export { distMeters };
