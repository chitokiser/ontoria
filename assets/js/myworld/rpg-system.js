// 마이월드 (My World) — OpenMMO-Inspired RPG System
// 참고: https://github.com/Julian-adv/OpenMMO (캐릭터 생성, 레벨업/스탯, 인벤토리, +15 인챈트)

export const VALKYRIE_CLASSES = {
  valkyrie_knight: {
    id: "valkyrie_knight",
    name: "발키리",
    role: "공성 · 근접 밸런스 특화",
    desc: "강력한 체력과 방어력으로 캐슬 공성전과 영지 방어에 뛰어납니다.",
    baseStats: { str: 14, dex: 10, vit: 15, int: 8 },
    icon: "⚔️",
    spriteKind: "valkyrie",
    maleImg: "../assets/images/worldmap/hero/0.png",
    femaleImg: "../assets/images/worldmap/valkyrie/valkyrie_idle_000.png"
  },
  paladin_knight: {
    id: "paladin_knight",
    name: "기사",
    role: "중갑 돌격 · 최전방 탱커",
    desc: "강철 갑옷과 높은 생명력으로 적의 공세를 버티며 전선을 돌파합니다.",
    baseStats: { str: 16, dex: 9, vit: 17, int: 6 },
    icon: "🛡️",
    spriteKind: "knight",
    maleImg: "../assets/images/knight/_PNG/3_KNIGHT/Knight_03__IDLE_000.png",
    femaleImg: "../assets/images/knight/_PNG/1_KNIGHT/Knight_01__IDLE_000.png"
  },
  cleric_priest: {
    id: "cleric_priest",
    name: "사제",
    role: "신성 치유 · 마법 방어 특화",
    desc: "풍부한 마나와 신성 마법으로 지속 전투와 회복 효율이 탁월합니다.",
    baseStats: { str: 8, dex: 10, vit: 13, int: 18 },
    icon: "✨",
    spriteKind: "hero",
    maleImg: "../assets/images/worldmap/hero/2.png",
    femaleImg: "../assets/images/worldmap/hero/5.png"
  },
  bard_minstrel: {
    id: "bard_minstrel",
    name: "음유시인",
    role: "치명타 · 신속·원거리 활 특화",
    desc: "높은 민첩과 치명타율로 활·정탄 연계 화력과 기동력이 압도적입니다.",
    baseStats: { str: 11, dex: 18, vit: 10, int: 12 },
    icon: "🎵",
    spriteKind: "hero",
    maleImg: "../assets/images/worldmap/hero/4.png",
    femaleImg: "../assets/images/worldmap/hero/7.png"
  },
  valkyrie_ranger: {
    id: "valkyrie_ranger",
    name: "레인저",
    role: "치명타 · 고속 사냥 특화",
    desc: "높은 민첩과 치명타 확률로 몬스터 토벌과 활 사냥 속도가 빠릅니다.",
    baseStats: { str: 12, dex: 16, vit: 10, int: 9 },
    icon: "🏹",
    spriteKind: "valkyrie",
    maleImg: "../assets/images/worldmap/hero/1.png",
    femaleImg: "../assets/images/worldmap/valkyrie/valkyrie_idle_000.png"
  },
  valkyrie_mage: {
    id: "valkyrie_mage",
    name: "아크메이지",
    role: "광역 마법 · 스킬 극대화",
    desc: "강력한 지능과 마나로 다수의 적과 타 유저 수비대를 제압합니다.",
    baseStats: { str: 8, dex: 10, vit: 10, int: 19 },
    icon: "🔮",
    spriteKind: "valkyrie",
    maleImg: "../assets/images/worldmap/hero/3.png",
    femaleImg: "../assets/images/worldmap/valkyrie/valkyrie_idle_000.png"
  }
};

export const ITEM_CATALOG = {
  // Weapons (Sword / Spear — 2m melee, Bow — 30m ranged!) — 물가 ×10 상향 · 보스 전용 16종 상점 제외
  valkyrie_spear:   { id: "valkyrie_spear",   slot: "weapon", weaponKind: "melee", rangeM: 2,  name: "발키리 강철 창",   grade: "common",   atk: 75,  def: 0,  hp: 0,    mp: 0,   costGp: 0,     icon: "🔱" },
  hunter_bow:       { id: "hunter_bow",       slot: "weapon", weaponKind: "bow",   rangeM: 30, name: "사냥꾼의 장궁 (30m)", grade: "rare",  atk: 145, def: 5,  hp: 80,   mp: 0,   costGp: 3000,  icon: "🏹" },
  silver_halberd:   { id: "silver_halberd",   slot: "weapon", weaponKind: "melee", rangeM: 2,  name: "은빛 할버드",      grade: "rare",     atk: 165, def: 10, hp: 100,  mp: 0,   costGp: 3500,  icon: "⚔️" },
  flame_lance:      { id: "flame_lance",      slot: "weapon", weaponKind: "melee", rangeM: 2,  name: "화염의 룬 랜스",   grade: "legend",   atk: 360, def: 25, hp: 320,  mp: 100, costGp: 9000,  bossDropOnly: true, armorPenPct: 50, icon: "🔥", desc: "찌르기 특화 · 방어 관통 50% · 용의 둥지 화염 수정 결계 돌파" },
  elven_longbow:    { id: "elven_longbow",    slot: "weapon", weaponKind: "bow",   rangeM: 30, name: "엘프의 명궁 (30m)", grade: "epic",    atk: 295, def: 15, hp: 200,  mp: 60,  costGp: 9500,  bossDropOnly: true, icon: "🏹" },
  dragon_slayer:    { id: "dragon_slayer",    slot: "weapon", weaponKind: "melee", rangeM: 2,  name: "드래곤 슬레이어",  grade: "mythic",   atk: 640, def: 45, hp: 650,  mp: 180, costGp: 22000, bossDropOnly: true, aoeSlash: true, dragonDmgMult: 3.0, icon: "🐉", desc: "광역 참격 · 용족 추가 피해 200% · 진정한 화염룡 일격 처치(S랭크)" },
  valhalla_bow:     { id: "valhalla_bow",     slot: "weapon", weaponKind: "bow",   rangeM: 30, name: "발할라 신궁 (30m)", grade: "legend",  atk: 520, def: 28, hp: 420,  mp: 140, costGp: 23000, bossDropOnly: true, icon: "🏹" },
  // Armors
  iron_mail:        { id: "iron_mail",        slot: "armor",  name: "강철 흉갑",        grade: "common",   atk: 0,   def: 22, hp: 150,  mp: 0,   costGp: 0,     icon: "🦺" },
  paladin_plate:    { id: "paladin_plate",    slot: "armor",  name: "성기사 판금갑옷",  grade: "rare",     atk: 15,  def: 62, hp: 550,  mp: 50,  costGp: 4000,  icon: "🛡️" },
  aegis_armor:      { id: "aegis_armor",      slot: "armor",  name: "이지스 발키리 갑주", grade: "legend", atk: 45,  def: 155, hp: 1400, mp: 180, costGp: 18000, bossDropOnly: true, icon: "👑" },
  // Helmets
  winged_helm:      { id: "winged_helm",      slot: "helmet", name: "날개 투구",        grade: "common",   atk: 12,  def: 14, hp: 120,  mp: 40,  costGp: 1800,  icon: "🪖" },
  valhalla_crown:   { id: "valhalla_crown",   slot: "helmet", name: "발할라 왕관",      grade: "epic",     atk: 65,  def: 55, hp: 480,  mp: 220, costGp: 11000, bossDropOnly: true, icon: "👑" },
  // 목걸이 · 귀걸이 · 장갑 · 망토 · 방패 · 허리띠 · 각반 · 신발 · 반지 (OpenMMO 장비칸)
  silver_necklace:  { id: "silver_necklace",  slot: "necklace", name: "은빛 수호 목걸이", grade: "common", atk: 10,  def: 6,  hp: 90,   mp: 60,  costGp: 1600,  icon: "📿" },
  earth_amulet:     { id: "earth_amulet",     slot: "necklace", name: "대지의 부적",     grade: "epic",   atk: 60,  def: 30, hp: 380,  mp: 200, costGp: 10000, bossDropOnly: true, icon: "🧿" },
  moon_earring:     { id: "moon_earring",     slot: "earring",  name: "달빛 귀걸이",     grade: "common", atk: 8,   def: 4,  hp: 50,   mp: 70,  costGp: 1400,  icon: "🌙" },
  rune_earring:     { id: "rune_earring",     slot: "earring",  name: "룬 마력 귀걸이",  grade: "rare",   atk: 30,  def: 12, hp: 140,  mp: 160, costGp: 3800,  bossDropOnly: true, icon: "✨" },
  leather_gloves:   { id: "leather_gloves",   slot: "gloves",   name: "가죽 장갑",       grade: "common", atk: 12,  def: 10, hp: 60,   mp: 0,   costGp: 1500,  icon: "🧤" },
  plate_gauntlets:  { id: "plate_gauntlets",  slot: "gloves",   name: "판금 건틀릿",     grade: "rare",   atk: 35,  def: 30, hp: 180,  mp: 0,   costGp: 4200,  bossDropOnly: true, icon: "🥊" },
  wool_cape:        { id: "wool_cape",        slot: "cloak",    name: "모직 망토",       grade: "common", atk: 0,   def: 12, hp: 100,  mp: 30,  costGp: 1500,  bossDropOnly: true, icon: "🧣" },
  shadow_cloak:     { id: "shadow_cloak",     slot: "cloak",    name: "그림자 망토",     grade: "epic",   atk: 40,  def: 45, hp: 360,  mp: 120, costGp: 9800,  bossDropOnly: true, icon: "🦇" },
  wooden_shield:    { id: "wooden_shield",    slot: "shield",   name: "나무 방패",       grade: "common", atk: 0,   def: 25, hp: 120,  mp: 0,   costGp: 1700,  icon: "🛡️" },
  raven_shield:     { id: "raven_shield",     slot: "shield",   name: "까마귀 문장 방패", grade: "rare",  atk: 10,  def: 60, hp: 320,  mp: 0,   costGp: 4500,  icon: "🛡️" },
  mirror_shield:    { id: "mirror_shield",    slot: "shield",   name: "거울 방패",       grade: "legend", atk: 40,  def: 130, hp: 900, mp: 150, costGp: 17000, bossDropOnly: true, icon: "🪞" },
  cross_belt:       { id: "cross_belt",       slot: "belt",     name: "십자 장식 허리띠", grade: "rare",  atk: 15,  def: 18, hp: 200,  mp: 40,  costGp: 3000,  bossDropOnly: true, icon: "🎗️" },
  iron_leggings:    { id: "iron_leggings",    slot: "greaves",  name: "강철 각반",       grade: "common", atk: 0,   def: 20, hp: 130,  mp: 0,   costGp: 1700,  icon: "🦵" },
  plate_greaves:    { id: "plate_greaves",    slot: "greaves",  name: "판금 각반",       grade: "rare",   atk: 10,  def: 48, hp: 300,  mp: 0,   costGp: 4300,  icon: "🦿" },
  leather_boots:    { id: "leather_boots",    slot: "boots",    name: "가죽 장화",       grade: "common", atk: 5,   def: 10, hp: 70,   mp: 0,   costGp: 1400,  icon: "👢" },
  valkyrie_boots:   { id: "valkyrie_boots",   slot: "boots",    name: "발키리 강철 장화", grade: "epic",  atk: 30,  def: 40, hp: 300,  mp: 80,  costGp: 9000,  bossDropOnly: true, icon: "🥾" },
  ruby_ring:        { id: "ruby_ring",        slot: "ring",   name: "루비 힘의 반지",   grade: "rare",     atk: 55,  def: 10, hp: 180,  mp: 60,  costGp: 3200,  bossDropOnly: true, icon: "💍" },
  imperial_signet:  { id: "imperial_signet",  slot: "ring",   name: "제국 영주의 인장", grade: "legend",   atk: 140, def: 45, hp: 600,  mp: 260, costGp: 16000, bossDropOnly: true, icon: "💎" }
};

// ⚔️ 직업별 스킬 (v0.166) — 5슬롯: [기본기, 스킬2, 스킬3, 스킬4, 궁극기]
//  fx: 화면 효과 계열(slash·lightning·ice·fire·meteor) · kind: "attack"(기본) | "heal" | "buff"
//  mpPct: 최대 MP 대비 소모 비율(%) — 레벨이 올라도 스킬 남발이 어렵도록 최대 MP에 비례해 소모
//  mult: 공격력 배율 · radiusM: 범위 · freezeMs: 빙결/기절 · cd: 재사용 대기(ms)
export const SKILLS = {
  // 발키리 — 공성 · 근접 밸런스
  vk_slash:   { id: "vk_slash",   name: "발키리 베기",     icon: "⚔️", fx: "slash",     mpPct: 0,  cd: 700,   mult: 1.0,  radiusM: 25, color: "#fde047" },
  vk_spear:   { id: "vk_spear",   name: "천둥 창격",       icon: "⚡", fx: "lightning", mpPct: 12, cd: 4000,  mult: 1.9,  radiusM: 35, color: "#38bdf8" },
  vk_bash:    { id: "vk_bash",    name: "방패 돌진",       icon: "🛡️", fx: "slash",     mpPct: 14, cd: 6000,  mult: 1.5,  radiusM: 22, color: "#e2e8f0", freezeMs: 1500, desc: "적을 1.5초 기절" },
  vk_cry:     { id: "vk_cry",     name: "전장의 함성",     icon: "📯", fx: "buff", kind: "buff", mpPct: 18, cd: 20000, buff: { atk: 1.35, ms: 8000 }, color: "#facc15", desc: "8초간 공격력 ×1.35" },
  vk_meteor:  { id: "vk_meteor",  name: "발할라 메테오",   icon: "☄️", fx: "meteor",    mpPct: 38, cd: 14000, mult: 3.6,  radiusM: 50, color: "#f43f5e", siegeMult: 1.5, desc: "성채·방어시설에 피해 ×1.5" },
  // 기사 — 중갑 돌격 · 탱커
  pk_slash:   { id: "pk_slash",   name: "강철 베기",       icon: "🗡️", fx: "slash",     mpPct: 0,  cd: 750,   mult: 1.05, radiusM: 22, color: "#cbd5e1" },
  pk_quake:   { id: "pk_quake",   name: "대지 강타",       icon: "🪨", fx: "fire",      mpPct: 12, cd: 4500,  mult: 1.7,  radiusM: 32, color: "#a16207" },
  pk_wall:    { id: "pk_wall",    name: "철벽 방어",       icon: "🏰", fx: "buff", kind: "buff", mpPct: 16, cd: 18000, buff: { def: 2.0, ms: 6000 }, color: "#94a3b8", desc: "6초간 방어력 ×2" },
  pk_taunt:   { id: "pk_taunt",   name: "도발의 외침",     icon: "📢", fx: "ice",       mpPct: 18, cd: 9000,  mult: 1.2,  radiusM: 40, color: "#fbbf24", freezeMs: 2500, desc: "주변 적 2.5초 기절" },
  pk_judge:   { id: "pk_judge",   name: "성검 심판",       icon: "⚜️", fx: "lightning", mpPct: 35, cd: 14000, mult: 3.2,  radiusM: 40, color: "#fde68a" },
  // 사제 — 신성 치유 · 마법
  cp_smite:   { id: "cp_smite",   name: "신성 일격",       icon: "✨", fx: "slash",     mpPct: 0,  cd: 750,   mult: 0.95, radiusM: 25, color: "#fef9c3", magic: true },
  cp_heal:    { id: "cp_heal",    name: "치유의 빛",       icon: "💖", fx: "heal", kind: "heal", mpPct: 22, cd: 10000, healPct: 0.3, color: "#4ade80", desc: "최대 HP의 30% 회복" },
  cp_flash:   { id: "cp_flash",   name: "정화의 섬광",     icon: "🌟", fx: "lightning", mpPct: 12, cd: 4000,  mult: 1.7,  radiusM: 40, color: "#fde047", magic: true },
  cp_bless:   { id: "cp_bless",   name: "신의 축복",       icon: "🙏", fx: "buff", kind: "buff", mpPct: 18, cd: 22000, buff: { atk: 1.25, def: 1.25, ms: 10000 }, color: "#fef08a", desc: "10초간 공격·방어 ×1.25" },
  cp_heaven:  { id: "cp_heaven",  name: "천상의 심판",     icon: "🕊️", fx: "meteor",    mpPct: 36, cd: 14000, mult: 3.2,  radiusM: 55, color: "#fefce8", magic: true },
  // 음유시인 — 활 · 치명타 · 신속
  bm_shot:    { id: "bm_shot",    name: "속사",            icon: "🎯", fx: "slash",     mpPct: 0,  cd: 600,   mult: 0.95, radiusM: 30, color: "#a7f3d0" },
  bm_rain:    { id: "bm_rain",    name: "화살비",          icon: "🏹", fx: "lightning", mpPct: 12, cd: 4000,  mult: 1.6,  radiusM: 45, color: "#86efac" },
  bm_discord: { id: "bm_discord", name: "불협화음",        icon: "🎶", fx: "ice",       mpPct: 15, cd: 7000,  mult: 1.3,  radiusM: 40, color: "#c4b5fd", freezeMs: 2000, magic: true, desc: "적을 2초 묶음" },
  bm_song:    { id: "bm_song",    name: "전투의 노래",     icon: "🎵", fx: "buff", kind: "buff", mpPct: 18, cd: 20000, buff: { atk: 1.3, ms: 10000 }, color: "#f0abfc", desc: "10초간 공격력 ×1.3" },
  bm_storm:   { id: "bm_storm",   name: "폭풍의 선율",     icon: "🌪️", fx: "lightning", mpPct: 36, cd: 14000, mult: 3.3,  radiusM: 50, color: "#a78bfa", magic: true },
  // 레인저 — 고속 사냥 · 치명타
  vr_aim:     { id: "vr_aim",     name: "정조준 사격",     icon: "🎯", fx: "slash",     mpPct: 0,  cd: 650,   mult: 1.0,  radiusM: 30, color: "#bbf7d0" },
  vr_pierce:  { id: "vr_pierce",  name: "관통 화살",       icon: "🏹", fx: "lightning", mpPct: 12, cd: 4000,  mult: 2.0,  radiusM: 40, color: "#4ade80" },
  vr_trap:    { id: "vr_trap",    name: "덫 설치",         icon: "🪤", fx: "ice",       mpPct: 14, cd: 8000,  mult: 1.1,  radiusM: 30, color: "#a3e635", freezeMs: 3000, desc: "적을 3초 묶음" },
  vr_poison:  { id: "vr_poison",  name: "독화살",          icon: "🧪", fx: "fire",      mpPct: 18, cd: 7000,  mult: 2.4,  radiusM: 35, color: "#84cc16" },
  vr_hawk:    { id: "vr_hawk",    name: "매의 눈 폭격",    icon: "🦅", fx: "meteor",    mpPct: 36, cd: 14000, mult: 3.4,  radiusM: 45, color: "#22c55e" },
  // 아크메이지 — 광역 마법
  vm_bolt:    { id: "vm_bolt",    name: "마력탄",          icon: "🔮", fx: "slash",     mpPct: 0,  cd: 750,   mult: 0.9,  radiusM: 30, color: "#c4b5fd", magic: true },
  vm_ice:     { id: "vm_ice",     name: "빙결 폭풍",       icon: "❄️", fx: "ice",       mpPct: 14, cd: 5000,  mult: 1.5,  radiusM: 45, color: "#67e8f9", freezeMs: 3200, magic: true },
  vm_fire:    { id: "vm_fire",    name: "화염 폭발",       icon: "🔥", fx: "fire",      mpPct: 18, cd: 6000,  mult: 2.4,  radiusM: 48, color: "#f97316", magic: true },
  vm_chain:   { id: "vm_chain",   name: "연쇄 번개",       icon: "⚡", fx: "lightning", mpPct: 16, cd: 5000,  mult: 2.0,  radiusM: 55, color: "#38bdf8", magic: true },
  vm_meteor:  { id: "vm_meteor",  name: "메테오 스톰",     icon: "☄️", fx: "meteor",    mpPct: 40, cd: 15000, mult: 4.0,  radiusM: 55, color: "#f43f5e", magic: true }
};

export const CLASS_SKILLS = {
  valkyrie_knight: ["vk_slash", "vk_spear", "vk_bash", "vk_cry", "vk_meteor"],
  paladin_knight:  ["pk_slash", "pk_quake", "pk_wall", "pk_taunt", "pk_judge"],
  cleric_priest:   ["cp_smite", "cp_heal", "cp_flash", "cp_bless", "cp_heaven"],
  bard_minstrel:   ["bm_shot", "bm_rain", "bm_discord", "bm_song", "bm_storm"],
  valkyrie_ranger: ["vr_aim", "vr_pierce", "vr_trap", "vr_poison", "vr_hawk"],
  valkyrie_mage:   ["vm_bolt", "vm_ice", "vm_fire", "vm_chain", "vm_meteor"]
};

export function getClassSkills(classId) {
  return (CLASS_SKILLS[classId] || CLASS_SKILLS.valkyrie_knight).map((id) => SKILLS[id]);
}

/** 스킬 MP 소모량: 최대 MP의 mpPct% (최소 1) — 기본기는 0 */
export function skillMpCost(sk, maxMp) {
  if (!sk || !sk.mpPct) return 0;
  return Math.max(1, Math.round((Number(maxMp) || 0) * sk.mpPct / 100));
}

// ⚡ 유저 스킬 레벨업 시스템 (v0.415)
//  - 처음 시작 시 모든 스킬 Lv.1, 기존 스킬 강도 = Lv.6 기준(100%)
//  - 레벨업 비용 공식: 기존 스킬레벨 × 100 마정석 (Lv.1→2: 100, Lv.2→3: 200, ... Lv.11→12: 1,100)
export const SKILL_BASE_LEVEL = 6;
export const SKILL_MAX_LEVEL = 12;

export function getSkillLevel(player, skillId) {
  const raw = Number(player?.skillLevels?.[skillId] || 1);
  if (!Number.isFinite(raw)) return 1;
  return Math.max(1, Math.min(SKILL_MAX_LEVEL, Math.floor(raw)));
}

export function getSkillLevelUpCost(currentLevel) {
  const lv = Math.max(1, Math.floor(Number(currentLevel) || 1));
  return lv * 100;
}

/** 현재 스킬 강도(Lv.6 = 1.00배 기준): Lv.1 = 0.50배 → Lv.6 = 1.00배 → Lv.12 = 1.60배 */
export function getSkillPowerScale(level) {
  const lv = Math.max(1, Math.min(SKILL_MAX_LEVEL, Math.floor(Number(level) || 1)));
  return Number((1 + (lv - SKILL_BASE_LEVEL) * 0.1).toFixed(2));
}

// ❤️ 빨간 물약: 레벨·최대 HP와 무관하게 고정량 회복 (v0.166)
export const HP_POTION_HEAL = 2500;
export const MP_POTION_HEAL = 200;

/**
 * OpenMMO 스타일 레벨별 필요 경험치
 */
// 장착 칸 (반지·귀걸이는 2칸)
export const EQUIP_SLOTS = ["weapon", "helmet", "armor", "necklace", "earring1", "earring2", "gloves", "cloak", "shield", "belt", "greaves", "boots", "ring1", "ring2"];
const SLOT_KEYS = { ring: ["ring1", "ring2"], earring: ["earring1", "earring2"] };

export function normalizeEquipment(player) {
  if (!player) return {};
  const eq = player.equipment || (player.equipment = {});
  if (eq.ring !== undefined) {
    if (!eq.ring1 && eq.ring) eq.ring1 = eq.ring;
    delete eq.ring;
  }
  for (const k of EQUIP_SLOTS) if (eq[k] === undefined) eq[k] = null;
  return eq;
}

export function isEquipped(player, uid) {
  return !!uid && Object.values(player?.equipment || {}).includes(uid);
}

export function unequipItem(player, uid) {
  const eq = normalizeEquipment(player);
  for (const k of Object.keys(eq)) if (eq[k] === uid) eq[k] = null;
}

/** 장비 장착. 반지·귀걸이는 빈 칸 우선, 둘 다 차 있으면 첫 칸을 교체. 장착한 칸 이름 반환 */
export function equipItem(player, uid, preferKey = null) {
  const item = (player?.inventory || []).find((x) => x.uid === uid);
  const meta = item ? ITEM_CATALOG[item.itemId] : null;
  if (!meta) return null;
  const eq = normalizeEquipment(player);
  if (isEquipped(player, uid)) return Object.keys(eq).find((k) => eq[k] === uid);
  const keys = SLOT_KEYS[meta.slot] || [meta.slot];
  const key = (preferKey && keys.includes(preferKey)) ? preferKey : (keys.find((k) => !eq[k]) || keys[0]);
  eq[key] = uid;
  return key;
}

// v0.356: 레벨업 곡선 상향 — 하루 만에 Lv.100 도달 방지
//   이전: 350 × Lv^1.45  →  현재: 35 × Lv^2.7
//   Lv.5 0.7배 · Lv.10 1.8배 · Lv.40 10배 · Lv.64 18배 · Lv.99 31배 (Lv.100까지 누적 약 21배)
export const EXP_CURVE_VERSION = 2;
export function expForLevel(level) {
  return Math.floor(35 * Math.pow(Math.max(1, level), 2.7));
}
function legacyExpForLevel(level) {
  return Math.floor(350 * Math.pow(Math.max(1, level), 1.45));
}

/**
 * 구 곡선으로 쌓은 레벨을 누적 경험치 기준으로 새 곡선에 맞춰 다시 계산 (1회).
 * - 누적 EXP = Σ 구곡선(1..level-1) + 현재 exp
 * - 레벨이 내려가면 스탯 분배를 직업 기본값으로 초기화하고 포인트(레벨×5)를 돌려줌
 * @returns {{changed:boolean, oldLevel:number, newLevel:number}}
 */
export function migrateExpCurve(player) {
  const res = { changed: false, oldLevel: 0, newLevel: 0 };
  if (!player || !player.created) return res;
  if (Number(player.expCurveV || 0) >= EXP_CURVE_VERSION) return res;
  const oldLevel = Math.max(1, Math.floor(Number(player.level) || 1));
  let total = Math.max(0, Number(player.exp) || 0);
  for (let L = 1; L < oldLevel; L++) total += legacyExpForLevel(L);
  let level = 1;
  while (level < 9999 && total >= expForLevel(level)) {
    total -= expForLevel(level);
    level += 1;
  }
  player.expCurveV = EXP_CURVE_VERSION;
  res.oldLevel = oldLevel;
  res.newLevel = level;
  if (level === oldLevel) { player.exp = Math.floor(total); return res; }
  player.level = level;
  player.exp = Math.floor(total);
  if (level < oldLevel) {
    const cls = VALKYRIE_CLASSES[player.charClass] || VALKYRIE_CLASSES.valkyrie_knight;
    player.stats = { ...cls.baseStats };
    player.statPoints = 5 * level; // 생성 5 + 레벨업마다 5
  } else {
    player.statPoints = (Number(player.statPoints) || 0) + 5 * (level - oldLevel); // 저레벨은 새 곡선이 더 빨라 오를 수 있음
  }
  const d = calcDerivedStats(player, false);
  player.hp = Math.min(Number(player.hp) || d.maxHp, d.maxHp);
  player.mp = Math.min(Number(player.mp) || d.maxMp, d.maxMp);
  res.changed = true;
  return res;
}

/**
 * 신규 캐릭터 초기 상태 생성
 */
export function createNewCharacter(charName, classId = "valkyrie_knight", gender = "female") {
  const cls = VALKYRIE_CLASSES[classId] || VALKYRIE_CLASSES.valkyrie_knight;
  const starterWeapon = { uid: "eq_w_1", itemId: "valkyrie_spear", enchant: 0 };
  const starterArmor  = { uid: "eq_a_1", itemId: "iron_mail", enchant: 0 };

  const player = {
    created: true,
    charName: (charName || "발키리").trim().slice(0, 14) || "발키리",
    charClass: cls.id,
    gender: gender === "male" ? "male" : "female",
    level: 1,
    exp: 0,
    expCurveV: EXP_CURVE_VERSION,
    statPoints: 5,
    stats: { ...cls.baseStats },
    hp: 1200,
    mp: 600,
    gold: 1000,
    equipment: {
      weapon: starterWeapon.uid,
      armor: starterArmor.uid,
      helmet: null,
      necklace: null,
      earring1: null,
      earring2: null,
      gloves: null,
      cloak: null,
      shield: null,
      belt: null,
      greaves: null,
      boots: null,
      ring1: null,
      ring2: null
    },
    inventory: [starterWeapon, starterArmor],
    consumables: {
      hpPotion: 10,        // ❤️ 빨간 물약 (기본 시작 10개 · 상점 구매/사냥 드롭으로 조달)
      mpPotion: 5,         // 💙 파란 물약 (1회 200 MP 보충 · 상점 판매)
      greenPotion: 3,      // 🧪 초록 물약 (60초간 이동속도 1.8배)
      magicStone: 0,       // 💎 마정석 (몬스터 사냥 전용 획득 · 사망 부활 10개 / 공성 병기 제작 필수)
      weaponScroll: 8,     // 📜 무기 마법서 (무기 업그레이드)
      armorScroll: 8,      // 🛡️ 갑옷 마법서 (방어구/장신구 업그레이드)
      protectScroll: 1,    // ✨ 희귀 자원: 시작 1장만
      soulshot: 50,        // ⚡ 정탄 (1 골드/개 · 공격 시 1개 소모 · 피해 ×1.5 + 폭발 연출)
      arrow: 100           // 🏹 화살 (활 장착 시 30m 사격 · 1발 소모)
    },
    soulshotEnabled: true,
    hasHorseReins: false,  // 🐴 OpenMMO 말고삐 보유 여부 (탑승 시 속도 ×3)
    mounted: false,        // 현재 말 탑승 상태
    greenBuffUntil: 0,     // 초록 물약 가속 종료 시각 (ms)
    flagPreset: "🚩",
    flagImage: null,       // 유저가 직접 업로드한 커스텀 깃발 이미지 (DataURL)
    totalKills: 0,
    totalConquests: 0
  };
  const d = calcDerivedStats(player, false);
  player.hp = d.maxHp;
  player.mp = d.maxMp;
  return player;
}

/**
 * 인챈트 단계별 스탯 보정 배율 (+1당 +16% 증가)
 */
export function getEnchantMultiplier(enchant = 0) {
  return 1 + enchant * 0.16;
}

/**
 * 장비 인스턴스의 실제 능력치 반환
 */
export function getEquippedWeaponMeta(player) {
  const uid = player?.equipment?.weapon;
  if (!uid || !Array.isArray(player?.inventory)) return null;
  const invItem = player.inventory.find((x) => x.uid === uid);
  return invItem ? ITEM_CATALOG[invItem.itemId] || null : null;
}

export function getItemEffectiveStats(invItem) {
  if (!invItem) return { atk: 0, def: 0, hp: 0, mp: 0 };
  const base = ITEM_CATALOG[invItem.itemId];
  if (!base) return { atk: 0, def: 0, hp: 0, mp: 0 };
  const mult = getEnchantMultiplier(invItem.enchant || 0);
  return {
    atk: Math.round(base.atk * mult),
    def: Math.round(base.def * mult),
    hp:  Math.round(base.hp * mult),
    mp:  Math.round(base.mp * mult)
  };
}

/**
 * 캐릭터 최종 전투 능력치 계산 (스탯 + 장비/인챈트 + GPS 현장 2배 버프)
 */
export function calcDerivedStats(player, isGpsLocalBuff = false, walkMult = 1) {
  // walkMult: 🚶 도보 원정 모드 배율(1~4) — 공격력·방어력 모두 적용, GPS 2배와는 중복되지 않고 큰 쪽 적용
  const s = player.stats || { str: 10, dex: 10, vit: 10, int: 10 };
  let eqAtk = 0, eqDef = 0, eqHp = 0, eqMp = 0;

  normalizeEquipment(player);
  for (const slot of EQUIP_SLOTS) {
    const uid = player.equipment?.[slot];
    if (!uid) continue;
    const item = (player.inventory || []).find((x) => x.uid === uid);
    if (!item) continue;
    const st = getItemEffectiveStats(item);
    eqAtk += st.atk;
    eqDef += st.def;
    eqHp  += st.hp;
    eqMp  += st.mp;
  }

  // 레벨 중심 밸런싱 (Lv.1~10→T1, Lv.11~20→T2, Lv.21~30→T3, Lv.31~40→T4, Lv.41+→T5 적정)
  const lv = Math.max(1, Number(player.level || 1));
  const levelAtk = lv * 55 + Math.round(lv * lv * 3.5);
  const levelDef = lv * 18 + Math.round(lv * lv * 1.2);
  const levelHp = lv * 220 + Math.round(lv * lv * 12);
  const levelDmgMult = 1 + (lv - 1) * 0.035;

  const baseAtk = Math.round((45 + levelAtk + s.str * 6 + s.dex * 2 + Math.round(eqAtk * 0.55)) * levelDmgMult);
  const def = 15 + levelDef + s.vit * 4 + Math.round(eqDef * 0.65);
  const maxHp = 750 + levelHp + s.vit * 35 + eqHp;
  const maxMp = 350 + lv * 45 + s.int * 28 + eqMp;
  const critChance = Math.min(0.65, 0.08 + s.dex * 0.012);
  const spellPower = 1 + s.int * 0.025 + (lv - 1) * 0.02;
  const wm = Math.max(1, Math.min(4, Number(walkMult) || 1));
  const atkMult = Math.max(isGpsLocalBuff ? 2 : 1, wm);
  // 스킬 버프(전장의 함성·철벽 방어·신의 축복 등) — 지속 시간 동안만 적용
  const sb = player._skillBuff && player._skillBuff.until > Date.now() ? player._skillBuff : null;
  const buffAtk = sb?.atk || 1;
  const buffDef = sb?.def || 1;
  // ⛪ 성당의 축복 (5분간 공격력·방어력 1.2배 · v0.234)
  const cathLeftMs = Math.max(0, Number(player.cathedralBlessingUntil || 0) - Date.now());
  const cathedralBlessActive = cathLeftMs > 0;
  const cathMult = cathedralBlessActive ? 1.2 : 1;
  const finalAtk = Math.round(baseAtk * atkMult * buffAtk * cathMult);

  return {
    baseAtk: Math.round(baseAtk),
    atk: finalAtk,
    levelAtk,
    levelDmgMult,
    eqAtk,
    def: Math.round(def * wm * buffDef * cathMult),
    baseDef: Math.round(def),
    atkMult,
    walkMult: wm,
    maxHp: Math.round(maxHp),
    maxMp: Math.round(maxMp),
    critChance,
    spellPower,
    isGpsLocalBuff,
    skillBuff: sb,
    cathedralBlessActive,
    cathedralBlessLeftMs: cathLeftMs
  };
}

/**
 * 경험치 획득 및 자동 레벨업 처리
 */
export function gainExp(player, amount) {
  player.exp = (player.exp || 0) + Math.max(0, Math.round(amount));
  let leveledUp = 0;
  while (player.exp >= expForLevel(player.level)) {
    player.exp -= expForLevel(player.level);
    player.level += 1;
    player.statPoints = (player.statPoints || 0) + 5;
    leveledUp += 1;
  }
  if (leveledUp > 0) {
    // 레벨업마다 ❤️ 빨간 물약 +3 (HP/MP 완충과 별도 소량 지급)
    if (!player.consumables) player.consumables = {};
    player.consumables.hpPotion = (player.consumables.hpPotion || 0) + 3 * leveledUp;
    const d = calcDerivedStats(player, false);
    player.hp = d.maxHp;
    player.mp = d.maxMp;
  }
  return leveledUp;
}

/**
 * 스탯 포인트 배분
 */
export function allocateStat(player, statKey) {
  if (!["str", "dex", "vit", "int"].includes(statKey)) return false;
  if ((player.statPoints || 0) <= 0) return false;
  player.statPoints -= 1;
  player.stats[statKey] = (player.stats[statKey] || 10) + 1;
  const d = calcDerivedStats(player, false);
  if (statKey === "vit") player.hp = Math.min(d.maxHp, player.hp + 45);
  if (statKey === "int") player.mp = Math.min(d.maxMp, player.mp + 28);
  return true;
}

/**
 * 인챈트(강화) 확률 및 비용 계산 (+0 -> +15)
 * - 무기(weapon): 안전 인챈트 +5까지 100%, +6부터 확률 점차 하락 & 실패 시 파괴(증발)
 * - 갑옷/방어구(armor/helmet/ring): 안전 인챈트 +3까지 100%, +4부터 확률 점차 하락 & 실패 시 파괴(증발)
 */
const WEAPON_RISKY_RATES = [0.65, 0.50, 0.38, 0.28, 0.20, 0.15, 0.11, 0.08, 0.06, 0.04]; // +6 .. +15
const ARMOR_RISKY_RATES  = [0.65, 0.50, 0.38, 0.28, 0.20, 0.15, 0.11, 0.08, 0.06, 0.05, 0.04, 0.03]; // +4 .. +15

export function getEnchantInfo(currentLevel = 0, slot = "weapon") {
  const isWeapon = slot === "weapon";
  const safeLimit = isWeapon ? 5 : 3;
  const next = currentLevel + 1;
  if (currentLevel >= 15) return { max: true, safe: false, safeLimit, rate: 0, stoneCost: 0, gpCost: 0 };

  let rate = 1.0;
  let safe = true;
  if (next > safeLimit) {
    safe = false;
    const idx = next - safeLimit - 1;
    const table = isWeapon ? WEAPON_RISKY_RATES : ARMOR_RISKY_RATES;
    rate = table[Math.min(table.length - 1, Math.max(0, idx))];
  }

  return {
    max: false,
    safe,
    safeLimit,
    next,
    rate,
    stoneCost: 1 + Math.floor(currentLevel / 3),
    gpCost: (30 + currentLevel * 25) * 10
  };
}

/**
 * 유저 사망 시 레벨에 비례한 경험치 하락 계산 (5% + Lv*1.5%, 최대 35%)
 */
export function applyDeathPenalty(player) {
  const need = expForLevel(player.level);
  const ratio = Math.min(0.35, 0.05 + player.level * 0.015);
  const loss = Math.round(need * ratio);
  const actualLoss = Math.min(player.exp || 0, loss);
  player.exp = Math.max(0, (player.exp || 0) - actualLoss);
  return { loss: actualLoss, ratioPct: Math.round(ratio * 100) };
}

/**
 * 불필요한 장비 아이템 상점 매각 (장착 중이 아닌 아이템만 매각 가능)
 */
export function getSellPriceGp(invItem) {
  const meta = ITEM_CATALOG[invItem?.itemId];
  if (!meta) return 20;
  const base = Math.max(40, Math.round((meta.costGp || 120) * 0.45));
  return base + (invItem.enchant || 0) * 35;
}

export function sellInventoryItem(player, itemUid) {
  const equippedUids = Object.values(player.equipment || {});
  if (equippedUids.includes(itemUid)) {
    return { ok: false, error: "장착 중인 장비는 먼저 해제하거나 다른 장비를 장착한 뒤 매각하세요." };
  }
  const idx = (player.inventory || []).findIndex((x) => x.uid === itemUid);
  if (idx === -1) return { ok: false, error: "아이템을 찾을 수 없습니다." };
  const [item] = player.inventory.splice(idx, 1);
  const gp = getSellPriceGp(item);
  const meta = ITEM_CATALOG[item.itemId];
  return { ok: true, gp, itemName: meta?.name || "아이템" };
}

/**
 * 장비 인챈트 실행 (무기 안전 +5 / 갑옷 안전 +3, 초과 실패 시 장비 영구 파괴·증발!)
 */
export function attemptEnchant(player, itemUid, gpBalance, useProtect = false) {
  const idx = (player.inventory || []).findIndex((x) => x.uid === itemUid);
  if (idx === -1) return { ok: false, error: "장비를 찾을 수 없습니다." };
  const item = player.inventory[idx];
  const meta = ITEM_CATALOG[item.itemId];
  const slot = meta?.slot || "weapon";
  const isWeapon = slot === "weapon";
  const scrollKey = isWeapon ? "weaponScroll" : "armorScroll";
  const scrollLabel = isWeapon ? "무기 마법서" : "갑옷 마법서";

  const info = getEnchantInfo(item.enchant || 0, slot);
  if (info.max) return { ok: false, error: "이미 최대 강화(+15)에 도달했습니다." };

  const scrolls = player.consumables?.[scrollKey] || 0;
  if (scrolls < info.stoneCost) return { ok: false, error: `${scrollLabel}가 부족합니다. (필요: ${info.stoneCost}장)` };
  if (gpBalance < info.gpCost) return { ok: false, error: `골드가 부족합니다. (필요: ${info.gpCost} 골드)` };
  if (useProtect && !info.safe && (player.consumables?.protectScroll || 0) < 1) {
    return { ok: false, error: "보호 주문서가 부족합니다." };
  }

  player.consumables[scrollKey] -= info.stoneCost;
  if (useProtect && !info.safe) player.consumables.protectScroll -= 1;

  const success = Math.random() < info.rate;
  if (success) {
    item.enchant = (item.enchant || 0) + 1;
    return {
      ok: true,
      success: true,
      destroyed: false,
      newLevel: item.enchant,
      gpSpent: info.gpCost,
      msg: `✨ ${scrollLabel} 강화 성공! [${meta.name} +${item.enchant}] 달성!`
    };
  }

  // 안전 구간 초과 실패 시: 보호 주문서 미사용이면 장비 영구 파괴(증발)!
  if (!info.safe && !useProtect) {
    player.inventory.splice(idx, 1);
    unequipItem(player, item.uid);
    return {
      ok: true,
      success: false,
      destroyed: true,
      newLevel: 0,
      gpSpent: info.gpCost,
      msg: `💥 강화 실패! [${meta.name} +${item.enchant || 0}]이(가) 찬란한 빛을 내며 증발(파괴)했습니다!`
    };
  }

  // 보호 주문서 사용 시: 장비 파괴(증발)는 막되 강화 수치는 +0으로 초기화!
  const prevLv = item.enchant || 0;
  item.enchant = 0;
  return {
    ok: true,
    success: false,
    destroyed: false,
    resetToZero: true,
    newLevel: 0,
    gpSpent: info.gpCost,
    msg: `🛡️ 강화 실패! 보호 주문서로 [${meta.name}]의 파괴는 막았으나 강화가 +${prevLv} → +0으로 초기화되었습니다.`
  };
}
