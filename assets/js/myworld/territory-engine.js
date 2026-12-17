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
    1: { path: `${IMG_ROOT}worldmap/guards/spearman/` },
    2: { path: `${IMG_ROOT}worldmap/guards/berserker/` },
    3: { path: `${IMG_ROOT}worldmap/guards/paladin/` },
    4: { path: `${IMG_ROOT}worldmap/guards/captain/` }
  },
  castle: encodeURI(`${IMG_ROOT}towers/중세 판타지 성채 게임 아이콘.png`) + "?v=2",
  cathedral: `${IMG_ROOT}worldmap/shops/cathedral.png`,
  nightclub: `${IMG_ROOT}worldmap/shops/colosseum_club_arena.webp?v=0.314`,
  rareMerchant: `${IMG_ROOT}worldmap/shops/rare_merchant.png`,
  goldMine: `${IMG_ROOT}worldmap/shops/gold.png`,
  shop: `${IMG_ROOT}shops/shop2.png`,
  archerTower: `${IMG_ROOT}towers/tower.png`,
  cannonTower: `${IMG_ROOT}towers/tower2.png`,
  harbor: `${IMG_ROOT}worldmap/shops/dock.png?v=0.505`,
  cornFarm: `${IMG_ROOT}worldmap/shops/corn_farm.png?v=0.549`,
  oilRig: `${IMG_ROOT}worldmap/shops/oil_rig.png?v=0.545`,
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
  // === TIER 1 (Lv.1~5) ===
  goblin: {
    tier: 1, name: "T1 고블린 척후병", hp: 4500, atk: 280, def: 70, exp: 140, gold: 90, gp: 12, size: 44,
    path: `${IMG_ROOT}worldmap/monsters/q3d/goblin/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  kobold: {
    tier: 1, name: "T1 코볼트 약탈자", hp: 5800, atk: 330, def: 90, exp: 170, gold: 110, gp: 15, size: 44,
    path: `${IMG_ROOT}worldmap/monsters/q3d/kobold/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // === TIER 2 (Lv.6~10) ===
  hobgoblin: {
    tier: 2, name: "T2 홉고블린 투사", hp: 9500, atk: 460, def: 140, exp: 230, gold: 155, gp: 20, size: 48,
    path: `${IMG_ROOT}worldmap/monsters/q3d/hobgoblin/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  skeleton: {
    tier: 2, name: "T2 해골 병사", hp: 11500, atk: 520, def: 165, exp: 260, gold: 180, gp: 24, size: 50,
    path: `${IMG_ROOT}worldmap/monsters/q3d/skeleton/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // === TIER 3 (Lv.11~15) ===
  orc: {
    tier: 3, name: "T3 오크 전사", hp: 18000, atk: 720, def: 250, exp: 340, gold: 240, gp: 30, size: 56,
    path: `${IMG_ROOT}worldmap/monsters/q3d/orc/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  gnoll: {
    tier: 3, name: "T3 놀 추적자", hp: 21000, atk: 810, def: 285, exp: 380, gold: 270, gp: 35, size: 48,
    path: `${IMG_ROOT}worldmap/monsters/openmmo/gnoll/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // === TIER 4 (Lv.16~20) ===
  floating_eye: {
    tier: 4, name: "T4 부유 눈", hp: 30000, atk: 1050, def: 390, exp: 480, gold: 340, gp: 42, size: 44,
    path: `${IMG_ROOT}worldmap/monsters/openmmo/floating_eye/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  pirate: {
    tier: 4, name: "T4 해골 도적", hp: 34000, atk: 1150, def: 430, exp: 530, gold: 380, gp: 48, size: 54,
    path: `${IMG_ROOT}worldmap/monsters/q3d/pirate/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // === TIER 5 (Lv.21~25) ===
  forgotten_dead: {
    tier: 5, name: "T5 망자 주술사", hp: 48000, atk: 1480, def: 560, exp: 650, gold: 460, gp: 58, size: 56,
    path: `${IMG_ROOT}worldmap/monsters/q3d/forgotten_dead/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  bugbear: {
    tier: 5, name: "T5 용암 유령", hp: 54000, atk: 1620, def: 620, exp: 720, gold: 520, gp: 66, size: 52,
    path: `${IMG_ROOT}worldmap/monsters/openmmo/bugbear/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // === TIER 6 (Lv.26~30) ===
  pirate2: {
    tier: 6, name: "T6 푸른 악마", hp: 74000, atk: 2050, def: 790, exp: 860, gold: 620, gp: 78, size: 60,
    path: `${IMG_ROOT}worldmap/monsters/q3d/pirate2/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // === 해안 인접 영지 전용 카리브 해적 (T7~T9 · assets/images/worldmap/monsters/pirate, pirate2, pirate3) ===
  coastal_pirate1: {
    tier: 7, name: "T7 일반 해적", hp: 118500, atk: 2868, def: 1123, exp: 1200, gold: 940, gp: 118, size: 58,
    coastalPirate: true, pirateRank: 1,
    path: `${IMG_ROOT}worldmap/monsters/pirate/`, pad: 3, start: 0,
    anims: { idle: { prefix: "1_entity_000_IDLE_", frames: 6 }, walk: { prefix: "1_entity_000_WALK_", frames: 6 }, attack: { prefix: "1_entity_000_ATTACK_", frames: 6 }, hit: { prefix: "1_entity_000_HURT_", frames: 6 }, death: { prefix: "1_entity_000_DIE_", frames: 6 } }
  },
  coastal_pirate2: {
    tier: 8, name: "T8 정예 해적", hp: 172800, atk: 3742, def: 1498, exp: 1520, gold: 1240, gp: 155, size: 62,
    coastalPirate: true, pirateRank: 2,
    path: `${IMG_ROOT}worldmap/monsters/pirate2/`, pad: 3, start: 0,
    anims: { idle: { prefix: "2_entity_000_IDLE_", frames: 6 }, walk: { prefix: "2_entity_000_WALK_", frames: 6 }, attack: { prefix: "2_entity_000_ATTACK_", frames: 6 }, hit: { prefix: "2_entity_000_HURT_", frames: 6 }, death: { prefix: "2_entity_000_DIE_", frames: 6 } }
  },
  coastal_pirate3: {
    tier: 9, name: "T9 해적 대장", hp: 251571, atk: 4817, def: 1971, exp: 1900, gold: 1580, gp: 198, size: 68,
    coastalPirate: true, pirateRank: 3,
    path: `${IMG_ROOT}worldmap/monsters/pirate3/`, pad: 3, start: 0,
    anims: { idle: { prefix: "3_3-PIRATE_IDLE_", frames: 6 }, walk: { prefix: "3_3-PIRATE_WALK_", frames: 6 }, attack: { prefix: "3_3-PIRATE_ATTACK_", frames: 6 }, hit: { prefix: "3_3-PIRATE_HURT_", frames: 6 }, death: { prefix: "3_3-PIRATE_DIE_", frames: 6 } }
  },
  orc2: {
    tier: 6, name: "T6 오크 대장", hp: 82000, atk: 2220, def: 860, exp: 940, gold: 690, gp: 88, size: 62,
    path: `${IMG_ROOT}worldmap/monsters/q3d/orc2/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // === TIER 7 (Lv.31~35) ===
  thief_king: {
    tier: 7, name: "T7 그림자 도적왕", hp: 112000, atk: 2750, def: 1080, exp: 1120, gold: 840, gp: 105, size: 60,
    path: `${IMG_ROOT}worldmap/monsters/q3d/thief_king/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  cursed_miner: {
    tier: 7, name: "T7 저주받은 해골 기사", hp: 124000, atk: 2950, def: 1160, exp: 1220, gold: 930, gp: 118, size: 60,
    path: `${IMG_ROOT}worldmap/monsters/q3d/cursed_miner/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // === TIER 8 (Lv.36~40) ===
  ogre: {
    tier: 8, name: "T8 오우거 군주", hp: 165000, atk: 3600, def: 1450, exp: 1450, gold: 1120, gp: 140, size: 58,
    path: `${IMG_ROOT}worldmap/monsters/openmmo/ogre/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  orc3: {
    tier: 8, name: "T8 붉은 악마 군주", hp: 182000, atk: 3880, def: 1560, exp: 1580, gold: 1250, gp: 156, size: 68,
    path: `${IMG_ROOT}worldmap/monsters/q3d/orc3/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // === TIER 9 (Lv.41~45) ===
  troll_warrior: {
    tier: 9, name: "T9 설원 예티", hp: 240000, atk: 4650, def: 1900, exp: 1850, gold: 1480, gp: 185, size: 72,
    path: `${IMG_ROOT}worldmap/monsters/q3d/troll_warrior/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  troll: {
    tier: 9, name: "T9 고대 공룡수", hp: 265000, atk: 4980, def: 2050, exp: 2020, gold: 1640, gp: 205, size: 74,
    path: `${IMG_ROOT}worldmap/monsters/q3d/troll/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // === TIER 10 (Lv.46~50 · Boss) ===
  troll_warlord: {
    tier: 10, name: "T10 빙결 트롤 군주", hp: 350000, atk: 5950, def: 2480, exp: 2400, gold: 1960, gp: 245, size: 56, isBoss: true,
    path: `${IMG_ROOT}worldmap/troll/PNG/Animation/Troll3/`, pad: 3, start: 0,
    anims: { idle: { prefix: "Idle_", frames: 10 }, walk: { prefix: "Run_", frames: 10 }, attack: { prefix: "Attack_", frames: 10 }, hit: { prefix: "Hurt_", frames: 10 }, death: { prefix: "Dead_", frames: 10 } }
  },
  terraclash: {
    tier: 10, name: "T10 테라클래시", hp: 390000, atk: 6400, def: 2680, exp: 2650, gold: 2200, gp: 275, size: 52, isBoss: true,
    path: `${IMG_ROOT}worldmap/monsters/terraclash/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // === TIER 11 (Lv.51~55 · Boss) ===
  dragon: {
    tier: 11, name: "T11 고대 드래곤", hp: 520000, atk: 7600, def: 3200, exp: 3200, gold: 2650, gp: 330, size: 84, isBoss: true,
    // Sketchfab "Black Dragon with idle animation" 3D 렌더 (assets/images/worldmap/monsters/dragon_black/CREDITS.md)
    path: `${IMG_ROOT}worldmap/monsters/dragon_black/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 8 }, walk: { prefix: "idle_", frames: 8 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "idle_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  shadow_master: {
    tier: 11, name: "T11 그림자 군주", hp: 600000, atk: 8300, def: 3520, exp: 3600, gold: 3050, gp: 380, size: 58, isBoss: true,
    path: `${IMG_ROOT}worldmap/monsters/shadow_master/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // === v0.152 복원: 에셋이 풍부한 기존 2D 몬스터 (새 3D 몬스터와 함께 스폰) ===
  zombie_walker: {
    tier: 5, name: "T5 잊혀진 망자", hp: 48000, atk: 1480, def: 560, exp: 650, gold: 460, gp: 58, size: 44,
    path: `${IMG_ROOT}worldmap/monsters/zombie1/animation/`, pad: 0, start: 1,
    anims: { idle: { prefix: "Idle", frames: 4 }, walk: { prefix: "Walk", frames: 6 }, attack: { prefix: "Attack", frames: 6 }, hit: { prefix: "Hurt", frames: 5 }, death: { prefix: "Dead", frames: 8 } }
  },
  zombie_miner: {
    tier: 7, name: "T7 저주받은 광부 망령", hp: 124000, atk: 2950, def: 1160, exp: 1220, gold: 930, gp: 118, size: 48,
    path: `${IMG_ROOT}worldmap/monsters/Zombie3/animation/`, pad: 0, start: 1,
    anims: { idle: { prefix: "Idle", frames: 4 }, walk: { prefix: "Walk", frames: 6 }, attack: { prefix: "Attack", frames: 5 }, hit: { prefix: "Hurt", frames: 5 }, death: { prefix: "Dead", frames: 8 } }
  },
  troll_brute: {
    tier: 9, name: "T9 전투 트롤", hp: 240000, atk: 4650, def: 1900, exp: 1850, gold: 1480, gp: 185, size: 54,
    path: `${IMG_ROOT}worldmap/troll/PNG/Animation/Troll2/`, pad: 3, start: 0,
    anims: { idle: { prefix: "Idle_", frames: 10 }, walk: { prefix: "Walk_", frames: 10 }, attack: { prefix: "Attack_", frames: 10 }, hit: { prefix: "Hurt_", frames: 10 }, death: { prefix: "Dead_", frames: 10 } }
  },
  troll_giant: {
    tier: 9, name: "T9 거대 트롤", hp: 265000, atk: 4980, def: 2050, exp: 2020, gold: 1640, gp: 205, size: 50,
    path: `${IMG_ROOT}worldmap/troll/PNG/Animation/Troll1/`, pad: 3, start: 0,
    anims: { idle: { prefix: "Idle_", frames: 10 }, walk: { prefix: "Walk_", frames: 10 }, attack: { prefix: "Attack_", frames: 10 }, hit: { prefix: "Hurt_", frames: 10 }, death: { prefix: "Dead_", frames: 10 } }
  },
  // === TIER 12 (Lv.56+ · 최종 Boss) ===
  barkan: {
    tier: 12, name: "T12 바르칸 군주", hp: 850000, atk: 10500, def: 4400, exp: 4800, gold: 4000, gp: 500, size: 64, isBoss: true,
    path: `${IMG_ROOT}worldmap/monsters/barkan/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // === v0.348 신규 몬스터 36종 (티어별 3종 · Claude가 Blender로 직접 모델링·렌더 · assets/images/worldmap/monsters/q3d/CREDITS.md) ===
  // role: 날렵(체력↓ 공격↑) · 균형 · 탱커(체력·방어↑ 공격↓) — 드롭은 기존과 동일하게 티어별 rollMonsterDrop(tier)
  // T10~T12는 레이드 보스가 아닌 필드 정예(isBoss 없음): 해당 티어 레이드 보스보다 약하게 설정
  // T1
  mushling: {
    tier: 1, name: "T1 버섯 꼬마", hp: 4140, atk: 340, def: 65, exp: 140, gold: 90, gp: 12, size: 42,
    path: `${IMG_ROOT}worldmap/monsters/q3d/mushling/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  dew_slime: {
    tier: 1, name: "T1 이슬 슬라임", hp: 6090, atk: 270, def: 95, exp: 175, gold: 115, gp: 15, size: 42,
    path: `${IMG_ROOT}worldmap/monsters/q3d/dew_slime/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  horn_rabbit: {
    tier: 1, name: "T1 뿔토끼", hp: 5150, atk: 305, def: 80, exp: 155, gold: 100, gp: 14, size: 42,
    path: `${IMG_ROOT}worldmap/monsters/q3d/horn_rabbit/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // T2
  bog_frog: {
    tier: 2, name: "T2 늪개구리 창병", hp: 10500, atk: 490, def: 150, exp: 245, gold: 170, gp: 22, size: 48,
    path: `${IMG_ROOT}worldmap/monsters/q3d/bog_frog/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  cave_bat: {
    tier: 2, name: "T2 동굴 박쥐", hp: 8740, atk: 535, def: 125, exp: 230, gold: 155, gp: 20, size: 46,
    path: `${IMG_ROOT}worldmap/monsters/q3d/cave_bat/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  stumpling: {
    tier: 2, name: "T2 그루터기 정령", hp: 12000, atk: 445, def: 180, exp: 270, gold: 185, gp: 25, size: 46,
    path: `${IMG_ROOT}worldmap/monsters/q3d/stumpling/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // T3
  boar_brute: {
    tier: 3, name: "T3 멧돼지 투사", hp: 22000, atk: 700, def: 310, exp: 390, gold: 280, gp: 36, size: 54,
    path: `${IMG_ROOT}worldmap/monsters/q3d/boar_brute/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  horn_beetle: {
    tier: 3, name: "T3 투구 딱정벌레", hp: 19500, atk: 765, def: 270, exp: 360, gold: 255, gp: 32, size: 50,
    path: `${IMG_ROOT}worldmap/monsters/q3d/horn_beetle/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  magma_slime: {
    tier: 3, name: "T3 용암 슬라임", hp: 16500, atk: 835, def: 225, exp: 340, gold: 240, gp: 30, size: 48,
    path: `${IMG_ROOT}worldmap/monsters/q3d/magma_slime/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // T4
  dire_wolf: {
    tier: 4, name: "T4 그림자 늑대", hp: 27500, atk: 1180, def: 350, exp: 480, gold: 340, gp: 42, size: 54,
    path: `${IMG_ROOT}worldmap/monsters/q3d/dire_wolf/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  spore_shaman: {
    tier: 4, name: "T4 포자 주술사", hp: 32000, atk: 1100, def: 410, exp: 505, gold: 360, gp: 45, size: 52,
    path: `${IMG_ROOT}worldmap/monsters/q3d/spore_shaman/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  crystal_golem: {
    tier: 4, name: "T4 수정 골렘", hp: 35500, atk: 1020, def: 465, exp: 545, gold: 390, gp: 49, size: 56,
    path: `${IMG_ROOT}worldmap/monsters/q3d/crystal_golem/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // T5
  wraith_knight: {
    tier: 5, name: "T5 망령 창기사", hp: 44000, atk: 1670, def: 505, exp: 650, gold: 460, gp: 60, size: 56,
    path: `${IMG_ROOT}worldmap/monsters/q3d/wraith_knight/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  lizard_guard: {
    tier: 5, name: "T5 도마뱀 방패병", hp: 56500, atk: 1440, def: 670, exp: 740, gold: 535, gp: 70, size: 54,
    path: `${IMG_ROOT}worldmap/monsters/q3d/lizard_guard/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  venom_spider: {
    tier: 5, name: "T5 맹독 거미", hp: 51000, atk: 1550, def: 590, exp: 685, gold: 490, gp: 60, size: 54,
    path: `${IMG_ROOT}worldmap/monsters/q3d/venom_spider/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // T6
  bull_brute: {
    tier: 6, name: "T6 황소 투사", hp: 86000, atk: 1990, def: 930, exp: 970, gold: 710, gp: 90, size: 62,
    path: `${IMG_ROOT}worldmap/monsters/q3d/bull_brute/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  storm_raven: {
    tier: 6, name: "T6 폭풍 까마귀", hp: 68000, atk: 2290, def: 710, exp: 860, gold: 620, gp: 80, size: 56,
    path: `${IMG_ROOT}worldmap/monsters/q3d/storm_raven/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  frost_wisp: {
    tier: 6, name: "T6 서리 정령", hp: 78000, atk: 2140, def: 825, exp: 900, gold: 655, gp: 85, size: 54,
    path: `${IMG_ROOT}worldmap/monsters/q3d/frost_wisp/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // T7
  lava_golem: {
    tier: 7, name: "T7 용암 골렘", hp: 130000, atk: 2670, def: 1250, exp: 1260, gold: 960, gp: 120, size: 64,
    path: `${IMG_ROOT}worldmap/monsters/q3d/lava_golem/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  gargoyle: {
    tier: 7, name: "T7 석상 가고일", hp: 103000, atk: 3040, def: 970, exp: 1120, gold: 840, gp: 105, size: 60,
    path: `${IMG_ROOT}worldmap/monsters/q3d/gargoyle/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  bog_toad_king: {
    tier: 7, name: "T7 늪지 왕두꺼비", hp: 118000, atk: 2850, def: 1120, exp: 1170, gold: 885, gp: 110, size: 62,
    path: `${IMG_ROOT}worldmap/monsters/q3d/bog_toad_king/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // T8
  black_knight: {
    tier: 8, name: "T8 흑철 기사", hp: 174000, atk: 3740, def: 1500, exp: 1520, gold: 1180, gp: 150, size: 64,
    path: `${IMG_ROOT}worldmap/monsters/q3d/black_knight/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  fire_wyvern: {
    tier: 8, name: "T8 화염 와이번", hp: 152000, atk: 4000, def: 1300, exp: 1450, gold: 1120, gp: 140, size: 68,
    path: `${IMG_ROOT}worldmap/monsters/q3d/fire_wyvern/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  abyss_jelly: {
    tier: 8, name: "T8 심연 해파리", hp: 191000, atk: 3490, def: 1680, exp: 1630, gold: 1290, gp: 160, size: 60,
    seaOnly: true,
    path: `${IMG_ROOT}worldmap/monsters/q3d/abyss_jelly/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // T9
  ancient_colossus: {
    tier: 9, name: "T9 고대 수호 석상", hp: 278000, atk: 4510, def: 2210, exp: 2080, gold: 1690, gp: 210, size: 72,
    path: `${IMG_ROOT}worldmap/monsters/q3d/ancient_colossus/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  hellhound: {
    tier: 9, name: "T9 지옥 사냥개", hp: 221000, atk: 5130, def: 1710, exp: 1850, gold: 1480, gp: 185, size: 66,
    path: `${IMG_ROOT}worldmap/monsters/q3d/hellhound/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  void_sorcerer: {
    tier: 9, name: "T9 공허 마도사", hp: 252000, atk: 4820, def: 1980, exp: 1940, gold: 1560, gp: 195, size: 66,
    path: `${IMG_ROOT}worldmap/monsters/q3d/void_sorcerer/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // T10
  storm_giant: {
    tier: 10, name: "T10 해골 기사", hp: 341000, atk: 5090, def: 2520, exp: 2320, gold: 1910, gp: 235, size: 74,
    path: `${IMG_ROOT}worldmap/monsters/q3d/storm_giant/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  bone_drake: {
    tier: 10, name: "T10 홍염 봉황", hp: 271000, atk: 5770, def: 1960, exp: 2100, gold: 1720, gp: 215, size: 72,
    path: `${IMG_ROOT}worldmap/monsters/q3d/bone_drake/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  iron_scorpion: {
    tier: 10, name: "T10 강철 전갈", hp: 310000, atk: 5420, def: 2260, exp: 2180, gold: 1780, gp: 220, size: 70,
    path: `${IMG_ROOT}worldmap/monsters/q3d/iron_scorpion/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // T11
  flame_phoenix: {
    tier: 11, name: "T11 화염 불사조", hp: 368000, atk: 7110, def: 2430, exp: 2650, gold: 2200, gp: 275, size: 72,
    path: `${IMG_ROOT}worldmap/monsters/q3d/flame_phoenix/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  frost_giant: {
    tier: 11, name: "T11 서리 거인 검사", hp: 462000, atk: 6210, def: 3130, exp: 2940, gold: 2470, gp: 310, size: 76,
    path: `${IMG_ROOT}worldmap/monsters/q3d/frost_giant/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  chimera: {
    tier: 11, name: "T11 키메라", hp: 420000, atk: 6650, def: 2800, exp: 2750, gold: 2300, gp: 290, size: 74,
    path: `${IMG_ROOT}worldmap/monsters/q3d/chimera/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // T13 (Aetherion Nemesis — The Violet Seraph 3D)
  abyss_knight: {
    tier: 13, name: "T13 심연 기사단장", hp: 1150000, atk: 12800, def: 5200, exp: 5600, gold: 4800, gp: 620, size: 84,
    path: `${IMG_ROOT}worldmap/monsters/q3d/abyss_knight/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // T14 비행 정예 (Alkonost Claw 3D · 공중 날갯짓 추격 + 급강하 발톱 강습)
  alkonost: {
    tier: 14, name: "T14 폭풍발톱 알코노스트", hp: 1650000, atk: 15800, def: 6400, exp: 7500, gold: 6000, gp: 730, size: 80,
    path: `${IMG_ROOT}worldmap/monsters/q3d/harpy_chief/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // T15 고정형 필드 수호자 (Light Monster 3D · 제자리 고정 원거리 광선 반격)
  light_monster: {
    tier: 15, name: "T15 광휘의 수호자", hp: 2400000, atk: 19500, def: 7800, exp: 9800, gold: 7500, gp: 850, size: 74,
    stationary: true, attackRangeM: 45,
    path: `${IMG_ROOT}worldmap/monsters/q3d/abyss_knight/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  elder_treant: {
    tier: 12, name: "T12 고대 수목왕", hp: 630000, atk: 7660, def: 3890, exp: 3760, gold: 3190, gp: 395, size: 80,
    path: `${IMG_ROOT}worldmap/monsters/q3d/elder_treant/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  // ❄️ 겨울 기후대(|lat| >= 33°) & 프리즌 어비스 전용 3D 빙결 몬스터 5종 (winterOnly: true → 열대/적도 일반 풀 제외)
  frostbear: {
    tier: 8, name: "T8 설호 검희", hp: 172000, atk: 3760, def: 1500, exp: 1540, gold: 1220, gp: 152, size: 74, // v0.557: T4 → T8, 새 모델(언월도 여우귀 전사)에 맞춰 이름 변경
    winterOnly: true,
    path: `${IMG_ROOT}worldmap/monsters/q3d/frost_giant/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  ice_golem: {
    tier: 7, name: "T7 빙결 아이스 골렘", hp: 128000, atk: 2980, def: 1220, exp: 1280, gold: 1020, gp: 125, size: 80,
    winterOnly: true,
    path: `${IMG_ROOT}worldmap/monsters/q3d/crystal_golem/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  ice_elemental: {
    tier: 10, name: "T10 빙결 대정령", hp: 355000, atk: 6050, def: 2520, exp: 2550, gold: 2120, gp: 265, size: 82,
    winterOnly: true,
    path: `${IMG_ROOT}worldmap/monsters/q3d/frost_wisp/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  icy_dragon: {
    tier: 11, name: "T11 아이스 드래곤", hp: 495000, atk: 7450, def: 3150, exp: 3450, gold: 2850, gp: 355, size: 86,
    winterOnly: true,
    path: `${IMG_ROOT}worldmap/monsters/q3d/bone_drake/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  ice_king: {
    tier: 12, name: "T12 아이스 킹", hp: 685000, atk: 9200, def: 3920, exp: 4900, gold: 4050, gp: 505, size: 88,
    winterOnly: true,
    path: `${IMG_ROOT}worldmap/monsters/q3d/wraith_knight/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  },
  harpy_chief: {
    tier: 12, name: "T12 하피 족장", hp: 497000, atk: 8760, def: 3020, exp: 3400, gold: 2850, gp: 355, size: 78,
    path: `${IMG_ROOT}worldmap/monsters/q3d/harpy_chief/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  }
};

// 📈 v0.355 몬스터 난이도 상향 — 완만한 다항식 곡선: 기준 스탯(T1 평균) × T^1.45
//   단, 어떤 티어·스탯도 지금보다 약해지지 않도록 max(현재값, 곡선값)을 적용한다.
//   곡선이 현재 티어 평균보다 높을 때만 그 티어 몬스터 전체를 같은 배율로 올려 개체별 역할(날렵·균형·탱커) 차이는 유지.
//   결과(티어 평균): 공격력 T2 490→833 · T6 2,138→4,098 · T12 8,780→11,197 / 방어력 T2~T5 상승 / HP T2~T5 상승, 고티어 HP는 현재 유지.
export const MONSTER_STAT_CURVE_EXP = 1.45;
(function applyMonsterStatCurve(templates) {
  const STATS = ["hp", "atk", "def"];
  const byTier = {};
  Object.values(templates).forEach((tpl) => {
    if (!tpl || tpl.isBoss || !Number.isFinite(Number(tpl.tier))) return;
    (byTier[tpl.tier] ||= []).push(tpl);
  });
  const avgOf = (list, k) => list.reduce((s, t) => s + (Number(t[k]) || 0), 0) / Math.max(1, list.length);
  const base = Object.fromEntries(STATS.map((k) => [k, avgOf(byTier[1] || [], k)]));
  const tierMult = {};
  Object.entries(byTier).forEach(([tier, list]) => {
    const curve = Math.pow(Number(tier), MONSTER_STAT_CURVE_EXP);
    tierMult[tier] = Object.fromEntries(STATS.map((k) => {
      const avg = avgOf(list, k);
      return [k, avg > 0 ? Math.max(1, (base[k] * curve) / avg) : 1];
    }));
  });
  Object.values(templates).forEach((tpl) => {
    if (!tpl || tpl.isBoss) return; // 레이드 보스는 별도 체력(서버) 기준 — 손대지 않음
    const mult = tierMult[tpl.tier];
    if (!mult) return;
    STATS.forEach((k) => {
      if (Number(tpl[k]) > 0 && mult[k] > 1) tpl[k] = Math.round((tpl[k] * mult[k]) / 10) * 10;
    });
  });
})(MONSTER_TEMPLATES);

// v0.348: 티어별 신규 몬스터 3종 추가 (T10~T12는 필드 정예 — 레이드 보스는 isBoss 필터로 계속 필드 스폰 제외)
export const TIER_MONSTERS = {
  1:  ["goblin", "kobold", "mushling", "dew_slime", "horn_rabbit"],
  2:  ["hobgoblin", "skeleton", "bog_frog", "cave_bat", "stumpling"],
  3:  ["orc", "gnoll", "boar_brute", "horn_beetle", "magma_slime"],
  4:  ["floating_eye", "pirate", "dire_wolf", "spore_shaman", "crystal_golem"],
  5:  ["forgotten_dead", "bugbear", "zombie_walker", "wraith_knight", "lizard_guard", "venom_spider"],
  6:  ["pirate2", "orc2", "bull_brute", "storm_raven", "frost_wisp"],
  7:  ["thief_king", "cursed_miner", "zombie_miner", "lava_golem", "gargoyle", "bog_toad_king"],
  8:  ["ogre", "orc3", "black_knight", "fire_wyvern"],
  9:  ["troll_warrior", "troll", "troll_brute", "troll_giant", "ancient_colossus", "hellhound", "void_sorcerer"],
  10: ["troll_warlord", "terraclash", "storm_giant", "bone_drake", "iron_scorpion"],
  11: ["dragon", "shadow_master", "flame_phoenix", "frost_giant", "chimera"],
  12: ["barkan", "elder_treant", "harpy_chief"],
  13: ["abyss_knight"],
  14: ["alkonost"],
  15: ["light_monster"]
};

// v0.350: 신규 36종은 기존 몬스터와 "섞여서" 나오도록 — 티어마다 기존 몬스터 50% · 신규 50%
//   T10~T12 필드는 원래 순찰하던 T9 기존 몬스터(트롤·예티 계열)와 신규 정예가 반반
export const NEW_MONSTER_KEYS = new Set([
  "mushling", "dew_slime", "horn_rabbit", "bog_frog", "cave_bat", "stumpling",
  "boar_brute", "horn_beetle", "magma_slime", "dire_wolf", "spore_shaman", "crystal_golem",
  "wraith_knight", "lizard_guard", "venom_spider", "bull_brute", "storm_raven", "frost_wisp",
  "lava_golem", "gargoyle", "bog_toad_king", "black_knight", "fire_wyvern", "abyss_jelly",
  "ancient_colossus", "hellhound", "void_sorcerer", "storm_giant", "bone_drake", "iron_scorpion",
  "flame_phoenix", "frost_giant", "chimera", "abyss_knight", "elder_treant", "harpy_chief"
]);

// 유저 레벨(Lv.1~65+) 기준 적정 몬스터 중심 티어 (5레벨당 1티어: Lv.1~5→T1, Lv.46~50→T10, Lv.61+→T13)
export function getPlayerLevelMonsterTier(playerLevel) {
  const lv = Math.max(1, Math.floor(Number(playerLevel) || 1));
  return Math.max(1, Math.min(13, Math.ceil(lv / 5)));
}

// 영지 성(캐슬) 레벨(Lv.1~10) 기준 적정 몬스터 중심 티어 & 최대 티어
// Lv.1→T1, Lv.2→T2(T1~T3), ..., Lv.9→T9(T8~T10), Lv.10(만렙 성)→T11(T10~T15 정예 + 고정 수호자 골고루)
export function getCastleLevelMonsterTier(castleLevel) {
  const lv = Math.max(1, Math.min(MAX_CASTLE_LEVEL, Math.floor(Number(castleLevel) || 1)));
  if (lv >= MAX_CASTLE_LEVEL) return { centerTier: 11, maxBandTier: 15 };
  return { centerTier: lv, maxBandTier: Math.min(13, lv + 1) };
}

export function pickFieldMonsterKey(tier, existingKeys = [], maxAllowedTier = null) {
  const t = Math.min(15, Math.max(1, Math.round(Number(tier) || 1)));
  const fieldOf = (tt) => (TIER_MONSTERS[tt] || []).filter((k) => MONSTER_TEMPLATES[k] && !MONSTER_TEMPLATES[k].isBoss && !MONSTER_TEMPLATES[k].seaOnly && !MONSTER_TEMPLATES[k].winterOnly);

  // 레벨 적정 중심 티어(t)를 기준으로 주변 티어([t-1, t, t+1])를 골고루 혼합해 단조로운 단일 몹 리스폰 방지
  const capTier = Math.min(15, Math.max(t, Number(maxAllowedTier) || (t + 1)));
  const bandTiers = t === 1
    ? [1]
    : Array.from(new Set([
        Math.max(1, t - 1),
        t,
        Math.min(capTier, t + 1),
        ...(t >= 10 && capTier >= 12 ? [12] : []),
        ...(t >= 10 && capTier >= 13 ? [13] : []),
        ...(t >= 10 && capTier >= 14 ? [14] : []),
        ...(t >= 10 && capTier >= 15 ? [15] : [])
      ]));

  // 밴드 내 모든 비보스 필드 몬스터 수집 (중복 제거)
  const allCandidates = Array.from(new Set(bandTiers.flatMap((tt) => fieldOf(tt))));
  if (!allCandidates.length) return "goblin";

  // 현재 영지에 이미 스폰된 몬스터 빈도를 집계해, 아직 안 나온(또는 가장 적은) 몬스터를 우선 균등 배치!
  const counts = new Map();
  for (const k of (existingKeys || [])) {
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  let minCount = Infinity;
  for (const k of allCandidates) {
    const c = counts.get(k) || 0;
    if (c < minCount) minCount = c;
  }
  const leastUsed = allCandidates.filter((k) => (counts.get(k) || 0) === minCount);

  // 기존 몬스터와 신규 몬스터가 자연스럽게 섞이도록 균등 선택
  const oldPool = leastUsed.filter((k) => !NEW_MONSTER_KEYS.has(k));
  const newPool = leastUsed.filter((k) => NEW_MONSTER_KEYS.has(k));
  const usePool = (oldPool.length && newPool.length)
    ? (Math.random() < 0.55 ? newPool : oldPool)
    : leastUsed;
  return usePool[Math.floor(Math.random() * usePool.length)];
}

export const MAX_TOWERS_PER_TILE = 20;

// 영지당 건설 제한 및 비용 (골드) — 전체 물가 ×10 상향 · 타워 영지당 합산 20개 이하(사거리 30m)
export const STRUCTURE_SPECS = {
  TREE:          { type: "TREE",          name: "돈나무 묘목",     icon: "🌳", maxPerTile: 50, costGp: 1000,  gpPerMin: 0,   goldPerMin: 0,   desc: "1,000 골드 묘목 식재 시 기존 모든 돈나무가 +50 골드씩 성장 (최대 10,000 골드 수확 · 수확 후 나무 삭제)" },
  MINE:          { type: "MINE",          name: "금광",            icon: "⛏️", maxPerTile: 4,  costGp: 5000,  gpPerMin: 6.5, goldPerMin: 140, desc: "매장량 5,000~500,000 골드 랜덤 · 광부 최대 20명 (1인 하루 1/2000 채굴)" },
  HARBOR:        { type: "HARBOR",        name: "무역 항구",       icon: "⚓", maxPerTile: 2,  costGp: 8000,  gpPerMin: 0,   goldPerMin: 0,   desc: "분당 고정수익 없음 · 신규 항구/선박 건조 시 금액의 1/10 골드가 기존 항구 배당으로 누적!" },
  ARCHER:        { type: "ARCHER",        name: "아처 타워",       icon: "🏹", maxPerTile: 20, costGp: 3000,  gpPerMin: 0,   goldPerMin: 0,   dmg: 180, cooldownMs: 1800, rangeM: 30, desc: "사거리 30m 원거리 사격 (방어 타워 영지당 합산 최대 20개)" },
  CANNON:        { type: "CANNON",        name: "캐논 타워",       icon: "💣", maxPerTile: 20, costGp: 4500,  gpPerMin: 0,   goldPerMin: 0,   dmg: 520, cooldownMs: 3600, rangeM: 30, desc: "사거리 30m 광역 포격 (방어 타워 영지당 합산 최대 20개)" },
  GUARD:         { type: "GUARD",         name: "창기병 경비대",   icon: "🛡️", maxPerTile: 6,  costGp: 3500,  gpPerMin: 0,   goldPerMin: 0,   dmg: 145, cooldownMs: 1400, rangeM: 180, desc: "균형형 창기병 — 영지 수비 및 공성 원정 참전" },
  GUARD_AXE:     { type: "GUARD_AXE",     name: "광전사",     icon: "🪓", maxPerTile: 4,  costGp: 5000,  gpPerMin: 0,   goldPerMin: 0,   dmg: 225, cooldownMs: 1450, rangeM: 180, desc: "고화력 광전사 — 적 경비병·몬스터 분쇄 특화" },
  GUARD_PALADIN: { type: "GUARD_PALADIN", name: "성기사 근위대",   icon: "⚔️", maxPerTile: 4,  costGp: 6500,  gpPerMin: 0,   goldPerMin: 0,   dmg: 195, cooldownMs: 1350, rangeM: 180, desc: "최상위 체력 중장갑 성기사 — 공성 선봉 탱커" },
  MOBILE_CANNON: { type: "MOBILE_CANNON", name: "이동식 대포",     icon: "💣", maxPerTile: 4,  costGp: 9000,  magicStoneCost: 30, gpPerMin: 0,   goldPerMin: 0,   dmg: 760, cooldownMs: 2800, rangeM: 150, capitalOnly: true, desc: "[본진 전용 · 💎마정석 30개 필수(사냥 전용)] 공성 시 자동 출동해 150m 거리에서 포탄 발사 (성 피해 ×1.8)" },
  CATAPULT:      { type: "CATAPULT",      name: "공성용 투석기",   icon: "🪨", maxPerTile: 3,  costGp: 12000, magicStoneCost: 50, gpPerMin: 0,   goldPerMin: 0,   dmg: 1080, cooldownMs: 3600, rangeM: 100, capitalOnly: true, desc: "[본진 전용 · 💎마정석 50개 필수(사냥 전용)] 공성 시 100m 원거리에서 불타는 거석 투척 (성 피해 ×2.5)" },
  CATHEDRAL:     { type: "CATHEDRAL",     name: "성당",            icon: "⛪", maxPerTile: 1,  costGp: 0, magicStoneCost: 50000, gpPerMin: 0, goldPerMin: 0, desc: "[영지당 1개 · 💎마정석 50,000개] 유저가 5,000 골드 기부 시 5분간 공격력·방어력 ×1.2 축복 (수익 10%=500골드 영주 세금) · 5일 1회 💀 바르칸 군주 소환" },
  STREETLIGHT:   { type: "STREETLIGHT",   name: "가로등",          icon: "🏮", maxPerTile: 30, costGp: 0, magicStoneCost: 50,    lightRadiusM: 10, gpPerMin: 0, goldPerMin: 0, desc: "[영지당 최대 30개 · 💎마정석 50개] 내 영지에 가로등을 설치하면 밤에 반경 10m를 환하게 밝혀줍니다" },
  NIGHTCLUB:     { type: "NIGHTCLUB",     name: "콜로세움 나이트클럽", icon: "🪩", maxPerTile: 1, costGp: 0, magicStoneCost: 500000, gpPerMin: 0, goldPerMin: 0, desc: "[영지당 1개 · 💎마정석 500,000개] 밤 22:00~새벽 06:00 영업 · 레이저·사이킥·쥬피터 조명 · 입장료 💎50 · 동일 스탯 PvP(승리당 풀 5%×연승) · 칵테일(1,000골드: 공↑/방↓) · 몬스터 DJ 영주 플레이리스트" },
  CORN_FARM:     { type: "CORN_FARM",     name: "옥수수 농장",     icon: "🌽", maxPerTile: 4,  costGp: 0, gpPerMin: 0, goldPerMin: 0, adminOnly: true, desc: "[관리자 설치 전용 · 영지 거래 시 소유권 이전] 농장 1개당 1일 500~1,000kg 랜덤 자동 생산 (추후 농산물 거래소에서 골드 판매 가능)" },
  WINDMILL:      { type: "WINDMILL",      name: "농장 풍차 (풍력발전소)", icon: "🌬️", maxPerTile: 2, costGp: 200000, gpPerMin: 25, goldPerMin: 0, farmOnly: true, desc: "[옥수수 농장 영지 전용 · 영지당 최대 2기 · 200,000 골드] 내 섬과 동일한 3D 회전 풍차! 시간당 1,500 골드(분당 +25 골드) 자동 생산" },
  OIL_RIG:       { type: "OIL_RIG",       name: "두바이유 시추선", icon: "🛢️", maxPerTile: 2,  costGp: 0, gpPerMin: 0, goldPerMin: 0, adminOnly: true, seaAllowed: true, desc: "[관리자 설치 전용 · 바다 설치 가능 · 영지 거래 시 소유권 이전] 시추선 1개당 1일 두바이유 30,000~70,000배럴 랜덤 자동 생산 (추후 원자재 거래소에서 골드 판매 가능)" }
};

// ⛪ 성당 기부 축복 상수 (v0.234)
export const CATHEDRAL_DONATE_GOLD = 5000;
export const CATHEDRAL_TAX_RATE = 0.10;
export const CATHEDRAL_BLESS_DURATION_MS = 5 * 60 * 1000; // 5분
export const CATHEDRAL_BLESS_MULT = 1.2;

// 영주 소환 레이드 보스 5종 사양 (A~E)
export const LORD_RAID_BOSS_SPECS = [
  { key: "troll_warlord", code: "A", icon: "❄️", name: "빙결 트롤 군주", condLabel: "영지 내 돈나무 50개 보유", cooldownDays: 1, stoneCost: 50,  entryFeeGold: 1000,  maxHp: 4000000 },
  { key: "terraclash",    code: "B", icon: "🌋", name: "테라클래시",     condLabel: "잔여 매장량 100만 이상 금광 1개 이상", cooldownDays: 2, stoneCost: 100, entryFeeGold: 2000,  maxHp: 4500000 },
  { key: "dragon",        code: "C", icon: "🔥", name: "고대 드래곤",    condLabel: "Lv.10 아처 타워 10개 이상 보유", cooldownDays: 3, stoneCost: 200, entryFeeGold: 4000,  maxHp: 5000000 },
  { key: "shadow_master", code: "D", icon: "🌑", name: "그림자 군주",    condLabel: "Lv.10 캐논 타워 10개 이상 보유", cooldownDays: 4, stoneCost: 400, entryFeeGold: 8000,  maxHp: 5500000 },
  { key: "barkan",        code: "E", icon: "💀", name: "바르칸 군주",    condLabel: "영지 내 ⛪ 성당 1개 소유", cooldownDays: 5, stoneCost: 800, entryFeeGold: 16000, maxHp: 6000000 }
];

// 희귀 아이템 판매 상인 NPC (💎 마정석 전용 가격표 — 골드 구매 불가) · v0.227: 운영자 요청으로 전 품목 ×10
export const RARE_MERCHANT_STONE_PRICES = {
  wool_cape:       400,
  cross_belt:      600,
  ruby_ring:       700,
  rune_earring:    800,
  plate_gauntlets: 900,
  valkyrie_boots:  1400,
  shadow_cloak:    1500,
  earth_amulet:    1600,
  flame_lance:     1800,
  elven_longbow:   1900,
  valhalla_crown:  2100,
  imperial_signet: 3200,
  mirror_shield:   3400,
  aegis_armor:     3800,
  dragon_slayer:   4500,
  valhalla_bow:    4600
};

// 돈나무 성장 정책:
// - 신규 영지 점령으로 자동 설치되는 기본 돈나무는 기존 나무를 성장시키지 않음
// - 나를 포함한 누군가가 상점에서 1,000 골드로 새 돈나무 묘목을 구매할 때마다 기존 나무가 +50 골드씩 성장 (최대 10,000 골드)
export const MINE_RESERVE_MIN_GP = 5000;
export const MINE_RESERVE_MAX_GP = 1500000; // 100만 이상 대형 금광 출현 지원 (테라클래시 소환 조건)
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

function isOwnedOrInMyTerritory(state, s, myOwnerId) {
  if (!s || s.isAiDefense) return false;
  return s.ownerId === myOwnerId || state.territories?.[s.tileKey]?.ownerId === myOwnerId;
}

export function hireMinerOnMine(state, structId, myOwnerId) {
  const s = state.structures.find((x) => x.id === structId && x.type === "MINE" && isOwnedOrInMyTerritory(state, x, myOwnerId));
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
  // v0.289: 공성장비·경비병 체력(방어력) 10배 상향
  if (t === "GUARD_AXE") {
    return { level: lv, dmg: 225 + (lv - 1) * 95, maxHp: 17500 + (lv - 1) * 6500, upgradeCostGp: lv >= MAX_GUARD_LEVEL ? 0 : 2600 + lv * 1800, visualTier: 2 };
  }
  if (t === "GUARD_PALADIN") {
    return { level: lv, dmg: 195 + (lv - 1) * 85, maxHp: 26000 + (lv - 1) * 9000, upgradeCostGp: lv >= MAX_GUARD_LEVEL ? 0 : 3200 + lv * 2000, visualTier: 3 };
  }
  // v0.334: 아군 공성장비(이동식 대포·투석기) 공격력·체력(방어력) 2배 상향
  if (t === "MOBILE_CANNON") {
    return { level: lv, dmg: 760 + (lv - 1) * 290, maxHp: 36000 + (lv - 1) * 12000, upgradeCostGp: lv >= MAX_GUARD_LEVEL ? 0 : 4000 + lv * 2500, visualTier: 0 };
  }
  if (t === "CATAPULT") {
    return { level: lv, dmg: 1080 + (lv - 1) * 400, maxHp: 44000 + (lv - 1) * 14000, upgradeCostGp: lv >= MAX_GUARD_LEVEL ? 0 : 5000 + lv * 3000, visualTier: 0 };
  }
  return {
    level: lv,
    dmg: 145 + (lv - 1) * 75,
    maxHp: 14000 + (lv - 1) * 5500,
    upgradeCostGp: lv >= MAX_GUARD_LEVEL ? 0 : 2000 + lv * 1500,
    visualTier: lv >= 7 ? 3 : lv >= 4 ? 2 : 1
  };
}

export function getGuardFrameUrl(level, animName, tick, guardType = "GUARD") {
  const tier = guardType === "ROYAL_CAPTAIN"
    ? 4
    : guardType === "GUARD_PALADIN"
      ? 3
      : guardType === "GUARD_AXE"
        ? 2
        : (level >= 7 ? 3 : level >= 4 ? 2 : 1);
  const g = ASSETS.guardTiers[tier] || ASSETS.guardTiers[1];
  const counts = { idle: 4, walk: 8, attack: 6, hit: 4 };
  const key = counts[animName] ? animName : "idle";
  const count = counts[key];
  const n = String(((tick % count) + count) % count).padStart(2, "0");
  return `${g.path}${key}_${n}.webp`;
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
    // v0.289: 타워 체력(방어력) 10배 상향
    base = {
      level: lv,
      dmg: Math.round((spec.dmg || 220) * (1 + (lv - 1) * 0.28)),
      maxHp: 160000 + (lv - 1) * 55000,
      upgradeCostGp: lv >= MAX_GUARD_LEVEL ? 0 : 2800 + lv * 2000,
      visualTier: lv >= 7 ? 3 : lv >= 4 ? 2 : 1
    };
  } else {
    // ARCHER tower (v0.289: 체력 10배 상향)
    base = {
      level: lv,
      dmg: Math.round((spec.dmg || 110) * (1 + (lv - 1) * 0.28)),
      maxHp: 120000 + (lv - 1) * 42000,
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
  const idx = state.structures.findIndex((x) => x.id === structId && isOwnedOrInMyTerritory(state, x, myOwnerId));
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
  1:  ["leather_boots", "leather_gloves", "moon_earring"],
  2:  ["winged_helm", "silver_necklace", "wooden_shield"],
  3:  ["iron_leggings", "wooden_shield", "winged_helm"],
  4:  ["hunter_bow", "silver_halberd", "iron_leggings"],
  5:  ["hunter_bow", "silver_halberd", "raven_shield"],
  6:  ["paladin_plate", "raven_shield", "plate_greaves"],
  // v0.355: 💎 희귀 상인(마정석 NPC) 판매 16종은 필드 드랍에서 제외 → T7 이상은 상점 판매품이 아닌 희귀 장비로 교체
  7:  ["paladin_plate", "plate_greaves", "raven_shield", "iron_mail"],
  8:  ["paladin_plate", "plate_greaves", "raven_shield", "silver_halberd", "hunter_bow"],
  9:  ["paladin_plate", "plate_greaves", "raven_shield", "silver_halberd", "hunter_bow", "iron_mail"],
  10: ["paladin_plate", "plate_greaves", "raven_shield", "silver_halberd", "hunter_bow", "iron_mail"],
  11: ["paladin_plate", "plate_greaves", "raven_shield", "silver_halberd", "hunter_bow", "iron_mail"],
  12: ["paladin_plate", "plate_greaves", "raven_shield", "silver_halberd", "hunter_bow", "iron_mail"]
};
// 안전장치: 나중에 표를 고치다 상인 판매품이 섞여 들어와도 필드 드랍에서는 빠지도록 걸러 둠
Object.keys(DROP_GEAR_BY_TIER).forEach((t) => {
  DROP_GEAR_BY_TIER[t] = DROP_GEAR_BY_TIER[t].filter((gid) => !(gid in RARE_MERCHANT_STONE_PRICES));
});
// v0.355: 필드 완제품(장비) 드랍률 1/4 축소
const FIELD_GEAR_DROP_SCALE = 0.25;

const BONUS_GOLD_TOKEN_BY_TIER = [0, 20, 34, 52, 74, 102, 138, 185, 245, 325, 430, 580, 850];

export function rollMonsterDrop(tier = 1, isBoss = false) {
  const t = Math.min(12, Math.max(1, Math.round(Number(tier) || 1)));
  const drops = { potions: 0, bonusGpToken: 0, magicStones: 0, weaponScrolls: 0, armorScrolls: 0, protectScrolls: 0, gearId: null, isBossRare: false };

  // 1) ❤️ HP 회복 빨간 물약: 과잉 공급 방지 밸런스 조정 (v0.156)
  //    T1 18% 1개 → T12 40% 1~2개 (상점 구매와 사냥 수급 균형 유지)
  if (Math.random() < Math.min(0.40, 0.16 + t * 0.02)) {
    drops.potions = (t >= 8 && Math.random() < 0.35) ? 2 : 1;
  }
  // 2) 바닥 보너스 골드 토큰: 티어별 지수 비례 보상 (T1 ~20골드 → T12 ~850골드)
  if (Math.random() < Math.min(0.85, 0.34 + t * 0.04)) {
    const baseToken = BONUS_GOLD_TOKEN_BY_TIER[t] || 20;
    drops.bonusGpToken = Math.round(baseToken * (0.8 + Math.random() * 0.45));
  }
  // 3) 💎 마정석 드롭 (오직 필드 T3 이상 몬스터 사냥 전용): 티어 비례 5% / 10% / 15%
  if (t >= 3) {
    const stoneProb = t >= 9 ? 0.15 : t >= 6 ? 0.10 : 0.05;
    if (Math.random() < stoneProb) drops.magicStones = 1;
  }
  // 4) 📜 무기·갑옷 마법서 드롭 (상점 판매 불가 · 오직 필드 T5 이상 몬스터 사냥 전용): 티어 비례 5% / 10% / 15%
  if (t >= 5) {
    const scrollProb = t >= 10 ? 0.15 : t >= 7 ? 0.10 : 0.05;
    if (Math.random() < scrollProb) drops.weaponScrolls = 1;
    if (Math.random() < scrollProb) drops.armorScrolls = 1;
  }
  // 5) ✨ 인챈트 보호 주문서 (상점 판매 불가 · 오직 필드 T8 이상 몬스터 사냥 전용): 티어 비례 0.5% / 1% / 1.5% (v0.288 1/10 조정)
  if (t >= 8) {
    const protectProb = t >= 11 ? 0.015 : t >= 9 ? 0.01 : 0.005;
    if (Math.random() < protectProb) drops.protectScrolls = 1;
  }
  // 6) 장비 드롭 (v0.252): 상위 티어(희귀·영웅·전설)일수록 드롭 확률을 대폭 낮춰 희소성·경제 밸런스 유지
  //    T1~T3(일반): 8%/8%/7%, T4~T8(희귀): 6%/5%/4.5%/4%/3.5%, T9~T10(영웅): 2.0%/1.5%, T11~T12(전설): 1.0%/0.8%
  //    v0.355: 위 확률 전체 ×1/4 (T1 2% → T12 0.2%) · 보스 처치 시 희귀 상인 판매품(BOSS_RAID_DROP_GEAR) 바닥 드랍 폐지
  //    (상인 판매품은 💎 희귀 상인 구매 · 월드보스 보상 추첨으로만 획득)
  const GEAR_DROP_CHANCE_BY_TIER = [0, 0.08, 0.08, 0.07, 0.06, 0.05, 0.045, 0.04, 0.035, 0.02, 0.015, 0.01, 0.008];
  if (Math.random() < (GEAR_DROP_CHANCE_BY_TIER[t] || 0.05) * FIELD_GEAR_DROP_SCALE) {
    const pool = DROP_GEAR_BY_TIER[t] || DROP_GEAR_BY_TIER[1];
    if (pool.length) drops.gearId = pool[Math.floor(Math.random() * pool.length)];
  }
  return drops;
}
export const TREE_PURCHASE_COST_GP = 1000;
export const TREE_GROWTH_PER_PURCHASE_GP = 50; // (구 상수 호환용 · 현재는 1000 ÷ 기존 전체 나무 수 균등 분배)
export const TREE_MAX_GROWTH_GP = 10000; // 돈나무 수확 상한선 10,000 골드
export const HARBOR_GROWTH_PER_BUILD_GP = 1500;
const TREE_STAGE_GROWTH_GP = [0, 300, 700, 1200, 2000, 3000, 4200, 5500, 7000, 8500, 10000];

/**
 * 신규 돈나무 1그루(1,000 골드) 식재 시 기존 모든 나무에 (1,000 ÷ 기존 나무 수) 골드 균등 분배.
 * 1,000그루 초과 시 소수점으로 정확히 누적(수확 시에만 소수점 이하 삭감).
 */
export function calcTreePoolRangeGp(fromOrder, toOrder) {
  const from = Math.max(1, Math.floor(Number(fromOrder || 0)));
  const to = Math.max(from, Math.floor(Number(toOrder || 0)));
  if (to <= from) return 0;
  const diff = to - from;
  if (diff <= 5000) {
    let sum = 0;
    for (let k = from; k < to; k++) sum += TREE_PURCHASE_COST_GP / k;
    return sum;
  }
  return TREE_PURCHASE_COST_GP * (Math.log(to) - Math.log(from) + 0.5 * (1 / from - 1 / to));
}

export const MAX_SHIPS_PER_HARBOR = 20;
export const TRADE_SHIP_COST_GP = 3000;
export const FISHING_BOAT_COST_GP = 1800;
export const MAX_CASTLE_LEVEL = 10;
// 레벨별 건물 이미지 (Lv1~10, Kenney Castle Kit CC0 렌더) — 적용자: Claude (v0.141)
//  kind: "castle" | "archer" | "cannon"  →  assets/images/worldmap/levels/{kind}_lv{N}.webp
export function getLevelBuildingImage(kind, level = 1) {
  const lv = Math.max(1, Math.min(10, Math.floor(Number(level) || 1)));
  // v0.490: T1 캐슬 이미지 교체(나무 방책 전초 요새) — 캐시 무효화용 버전
  return `${IMG_ROOT}worldmap/levels/${kind}_lv${lv}.webp?v=0.490`;
}
// 레벨이 오를수록 지도 아이콘도 조금씩 커지도록 (Lv1 = 1.0 → Lv10 = maxScale)
export function getLevelBuildingScale(level = 1, maxScale = 1.3) {
  const lv = Math.max(1, Math.min(10, Math.floor(Number(level) || 1)));
  return 1 + (maxScale - 1) * (lv - 1) / 9;
}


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
  let rawGrowthGp = 0;
  let afterCount = 0;
  const plantOrder = typeof treeOrOrder === "object" ? (treeOrOrder?.plantOrder || 0) : (treeOrOrder || 0);
  afterCount = Math.max(0, (globalTreeCount || 0) - plantOrder);
  const orderGrowth = calcTreePoolRangeGp(plantOrder, globalTreeCount || 0);
  if (treeOrOrder && typeof treeOrOrder === "object" && treeOrOrder.startPoolPerTree != null && globalTreePoolPerTree !== null) {
    const startPool = Number(treeOrOrder.startPoolPerTree);
    const poolGrowth = Math.max(0, Number(globalTreePoolPerTree || 0) - startPool);
    rawGrowthGp = Math.min(TREE_MAX_GROWTH_GP, Math.max(poolGrowth, orderGrowth));
  } else {
    rawGrowthGp = Math.min(TREE_MAX_GROWTH_GP, orderGrowth);
  }
  // 1,000그루 초과 시 소수점 누적 보존 (수확 시 getTreeHarvestValueGp에서 Math.floor로 소수점 이하 삭감)
  const growthGp = Number(rawGrowthGp.toFixed(4));
  let stage = 1;
  for (let i = TREE_STAGE_GROWTH_GP.length - 1; i >= 0; i--) {
    if (growthGp >= TREE_STAGE_GROWTH_GP[i]) {
      stage = i + 1;
      break;
    }
  }
  const valueMult = Number((growthGp / TREE_PURCHASE_COST_GP).toFixed(2));
  const nextNeedGp = stage < 11 ? Math.max(0, Number((TREE_STAGE_GROWTH_GP[stage] - growthGp).toFixed(2))) : 0;
  return { stage, afterCount, growthGp, valueMult, nextNeedGp, img: ASSETS.treeStage(stage) };
}

export function getTreeHarvestValueGp(tree, globalTreeCount, globalTreePoolPerTree = 0) {
  const evo = getTreeEvolution(tree, globalTreeCount, globalTreePoolPerTree);
  const idStr = String(tree?.id || "");
  const isFree = Boolean(tree?.isStarterFree) || idStr.startsWith("init_") || idStr.startsWith("st_auto_") || idStr.startsWith("rival_");
  // 배당 풀(90% ÷ N) 균등분배 방식: 누적 배당금(최대 10,000 골드)만 수확하여 인플레이션·무한복사 원천 차단!
  // v0.205 🦥 돈나무 도둑에게 당한 만큼 가치 하락 (tree.thiefLossPct, 최대 40%)
  const lossPct = Math.max(0, Math.min(40, Number(tree?.thiefLossPct || 0)));
  const harvestGp = Math.floor(Math.min(TREE_MAX_GROWTH_GP, evo.growthGp) * (1 - lossPct / 100));
  return {
    baseGp: 0,
    growthGp: evo.growthGp,
    harvestGp,
    isFree,
    evo
  };
}

export function harvestMoneyTreeById(state, structId, myOwnerId) {
  const idx = state.structures.findIndex((x) => x.id === structId && x.type === "TREE" && isOwnedOrInMyTerritory(state, x, myOwnerId));
  if (idx === -1) return { ok: false, error: "수확할 내 돈나무를 찾을 수 없습니다." };
  const s = state.structures[idx];
  const info = getTreeHarvestValueGp(s, state.globalTreeCount, state.globalTreePoolPerTree || 0);
  if (info.harvestGp <= 0) {
    return { ok: false, error: `아직 수확 가능한 골드(1 골드 이상)가 누적되지 않았습니다! (현재 누적: ${info.growthGp.toFixed(2)} 골드 · 수확 시 소수점 이하 삭감)` };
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
 * 플레이어가 보유한 영지 수에 따라 다음 AI 영지의 몬스터 티어 결정 (T1 ~ T12)
 * 수도 1개 보유 = 주변 T1 -> T1 점령(2개) = T2 -> T2 점령(3개) = T3 ... 차례대로 T12까지 해금
 */
export function getNextAiTier(ownedTerritoryCount) {
  return Math.min(13, Math.max(1, ownedTerritoryCount || 1));
}

/**
 * 영지 점령 후 플레이어 이동 가능 여부 판정:
 * - 내가 보유한 영지 내부 OR 내 영지와 8방향 인접한 영지
 * - 아직 보유 영지가 0개일 때는 현재 GPS 시작 영지 내부에서만 이동 가능
 */
export function canMoveToTile(targetTileKey, territories, myOwnerId, gpsTileKey, playerTileKey = null, isAdmin = false, guildAllyIds = null, raidTileKey = null, rallyTileKey = null) {
  if (isAdmin) return true; // 관리자는 지구상 모든 영지에 무제한 접근 가능
  if (raidTileKey) {
    if (targetTileKey === raidTileKey) return true;
    const rTile = parseTileKey(raidTileKey);
    const tTile = parseTileKey(targetTileKey);
    // 레이드 보스가 타일 경계 부근에 있어도 레이드 현장 및 인접 타일에서 자유 이동·전투 가능
    if (rTile && tTile && isAdjacentTile(rTile, tTile) && playerTileKey) {
      const pTile = parseTileKey(playerTileKey);
      if (playerTileKey === raidTileKey || (pTile && isAdjacentTile(rTile, pTile))) {
        return true;
      }
    }
  }
  if (rallyTileKey) {
    if (targetTileKey === rallyTileKey) return true;
    const gTile = parseTileKey(rallyTileKey);
    const tTile = parseTileKey(targetTileKey);
    // 길드 공성 소환을 수락해 워프한 현장에서도 자유 이동·합동 공성 가능
    if (gTile && tTile && isAdjacentTile(gTile, tTile) && playerTileKey) {
      const pTile = parseTileKey(playerTileKey);
      if (playerTileKey === rallyTileKey || (pTile && isAdjacentTile(gTile, pTile))) {
        return true;
      }
    }
  }
  // 🎫 기차 이벤트 해외 진출 거점(미점령 AI T1): 내 영지와 떨어져 있어도 이동·공성 가능 (v0.526)
  const tgtTerr = territories[targetTileKey];
  if (tgtTerr && tgtTerr.isTrainFoothold && !tgtTerr.ownerId) return true;
  const targetOwnerId = territories[targetTileKey]?.ownerId;
  if (guildAllyIds && targetOwnerId && guildAllyIds.has(targetOwnerId)) {
    return true; // 🤝 길드(연맹) 동맹 영지는 어디서든 무료 자유 이동!
  }
  const myTiles = Object.values(territories).filter((t) => t.ownerId === myOwnerId);
  if (myTiles.length === 0) {
    if (targetTileKey === gpsTileKey || (playerTileKey && targetTileKey === playerTileKey)) return true;
    // 처음 접속한 초보자도 GPS 시작 타일 주변 8방향 타일로 자유 이동해 AI T1 영지를 골라 점령 가능!
    const target = parseTileKey(targetTileKey);
    if (gpsTileKey && isAdjacentTile(parseTileKey(gpsTileKey), target)) return true;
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
  1:  24000,
  2:  190000,
  3:  280000,
  4:  390000,
  5:  520000,
  6:  680000,
  7:  880000,
  8:  1120000,
  9:  1420000,
  10: 1780000,
  11: 2200000,
  12: 2800000
};

export function getAiDifficultyScale(ownedTerritoryCount = 0) {
  if (ownedTerritoryCount <= 1) return 1; // 수도(1개) 주변 T1 AI 영지는 기본(×1)
  const n = ownedTerritoryCount;
  return n * n; // 2개 보유(T2) ×4, 3개(T3) ×9, 4개(T4) ×16 ... 제곱 상승
}

export const AI_CASTLE_DEFENSE_BY_TIER = {
  1:  { archers: 2, cannons: 0, guards: 3, guardHp: 1800,  guardAtk: 120, towerDmg: 110 },
  2:  { archers: 2, cannons: 0, guards: 3, guardHp: 2800,  guardAtk: 165, towerDmg: 145 },
  3:  { archers: 2, cannons: 1, guards: 4, guardHp: 4200,  guardAtk: 220, towerDmg: 185 },
  4:  { archers: 2, cannons: 1, guards: 4, guardHp: 6000,  guardAtk: 285, towerDmg: 230 },
  5:  { archers: 3, cannons: 1, guards: 5, guardHp: 8400,  guardAtk: 360, towerDmg: 285 },
  6:  { archers: 3, cannons: 1, guards: 5, guardHp: 11500, guardAtk: 440, towerDmg: 345 },
  7:  { archers: 3, cannons: 2, guards: 6, guardHp: 15200, guardAtk: 530, towerDmg: 410 },
  8:  { archers: 3, cannons: 2, guards: 6, guardHp: 19800, guardAtk: 630, towerDmg: 485 },
  9:  { archers: 4, cannons: 2, guards: 7, guardHp: 25500, guardAtk: 750, towerDmg: 570 },
  10: { archers: 4, cannons: 3, guards: 7, guardHp: 32500, guardAtk: 890, towerDmg: 670 },
  11: { archers: 5, cannons: 3, guards: 8, guardHp: 41000, guardAtk: 1050, towerDmg: 790 },
  12: { archers: 5, cannons: 4, guards: 9, guardHp: 52000, guardAtk: 1280, towerDmg: 950 }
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
  // 사정거리(아처 70m / 캐논 95m)에 맞춰 성 바로 주변에 밀착 방어 진형 배치!
  const archerR = 0.00034; // 성 중심 약 36~38m 링 (아처 사거리 70m로 성 전체 커버)
  const cannonR = 0.00046; // 성 중심 약 48~51m 링 (캐논 사거리 95m로 성 및 접근로 커버)
  const guardR = 0.00028;  // 성문 바로 앞 약 30m 근접 수비 링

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
      lat: cLat + Math.cos(ang) * archerR,
      lng: cLng + Math.sin(ang) * archerR,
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
      lat: cLat + Math.cos(ang) * cannonR,
      lng: cLng + Math.sin(ang) * cannonR,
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
export const MAX_TERRITORIES_PER_USER = 20;

export function getOwnedTerritoryCount(territories, myOwnerId) {
  if (!territories || !myOwnerId) return 0;
  return Object.values(territories).filter((t) => t && t.ownerId === myOwnerId).length;
}

export function isTerritoryLimitReached(territories, myOwnerId, isAdmin = false, extraOwnedCount = 0) {
  if (isAdmin) return false;
  return (getOwnedTerritoryCount(territories, myOwnerId) + Math.max(0, Number(extraOwnedCount || 0))) >= MAX_TERRITORIES_PER_USER;
}

export function applyConquest(state, tileKey, myOwnerId, myName) {
  const terr = state.territories[tileKey];
  if (!terr) return null;

  const prevOwnedCount = getOwnedTerritoryCount(state.territories, myOwnerId);
  if (terr.ownerId !== myOwnerId && !state.isAdmin && prevOwnedCount >= MAX_TERRITORIES_PER_USER) {
    return null;
  }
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
 * 바다와 인접한 해안 영지인지 판정 (강/하천/호수/내륙/바다 자체 타일은 불가!)
 */
export function isSeaAdjacentTerritory(terr, territories = null) {
  if (!terr) return false;
  if (terr.terrainType === "SEA" || terr.terrainType === "RIVER" || terr.terrainType === "LAKE") return false;
  if (terr.terrainType === "COASTAL") return true;
  if (territories && Number.isFinite(terr.x) && Number.isFinite(terr.y)) {
    const z = terr.z || TILE_ZOOM;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        if (!dx && !dy) continue;
        const nb = territories[`${z}:${terr.x + dx}:${terr.y + dy}`];
        if (nb && nb.terrainType === "SEA") return true;
      }
    }
  }
  return false;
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

  if (spec.adminOnly && !state.isAdmin) {
    return { ok: false, error: `${spec.icon} ${spec.name}은(는) 관리자만 설치할 수 있습니다!` };
  }

  if (spec.farmOnly) {
    const hasFarm = (state.structures || []).some((s) => s && s.tileKey === tileKey && s.type === "CORN_FARM");
    if (!hasFarm) {
      return { ok: false, error: `${spec.icon} ${spec.name}은(는) 옥수수 농장이 있는 내 영지에서만 설치할 수 있습니다!` };
    }
  }

  // 🌊 바다 타일에는 해상 전용 시설(시추선 등 seaAllowed) 외 모든 육상 시설물 설치 차단!
  if (terr.terrainType === "SEA" && !spec.seaAllowed) {
    return { ok: false, error: "🌊 바다 타일에는 육상 시설물·건축물·돈나무·타워를 설치할 수 없습니다!" };
  }

  if (spec.capitalOnly && !terr.isCapital) {
    return { ok: false, error: `${spec.name}은(는) 내 본진(수도) 영지에서만 생산할 수 있습니다!` };
  }

  if (structType === "HARBOR") {
    if (!isSeaAdjacentTerritory(terr, state.territories)) {
      if (terr.terrainType === "RIVER" || terr.terrainType === "LAKE") {
        return { ok: false, error: "⚓ 강·하천·호수에는 항구를 건설할 수 없습니다. 반드시 바다와 인접한 해안 영지에만 건설하세요!" };
      }
      return { ok: false, error: "⚓ 항구는 바다와 인접한 해안 영지에서만 건설할 수 있습니다. (내륙 불가)" };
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
    // 신규 돈나무 1그루(1,000 골드) 식재 시 기존 모든 나무에 (1,000 ÷ 기존 전체 나무 수) 골드 균등 분배 (1,000그루 초과 시 소수점 누적)
    const prevTreeCount = Math.max(1, Number(state.globalTreeCount || 0));
    const addPerTree = TREE_PURCHASE_COST_GP / prevTreeCount;
    state.globalTreePoolPerTree = Number(state.globalTreePoolPerTree || 0) + addPerTree;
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
      if (s.collapsed) continue; // v0.205 🪨 갱도 붕괴: 광부 구출 전까지 채굴 중지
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
