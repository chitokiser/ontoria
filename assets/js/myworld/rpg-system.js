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
  flame_lance:      { id: "flame_lance",      slot: "weapon", weaponKind: "melee", rangeM: 2,  name: "화염의 룬 랜스",   grade: "epic",     atk: 310, def: 20, hp: 250,  mp: 80,  costGp: 9000,  bossDropOnly: true, icon: "🔥" },
  elven_longbow:    { id: "elven_longbow",    slot: "weapon", weaponKind: "bow",   rangeM: 30, name: "엘프의 명궁 (30m)", grade: "epic",    atk: 295, def: 15, hp: 200,  mp: 60,  costGp: 9500,  bossDropOnly: true, icon: "🏹" },
  dragon_slayer:    { id: "dragon_slayer",    slot: "weapon", weaponKind: "melee", rangeM: 2,  name: "드래곤 슬레이어",  grade: "legend",   atk: 540, def: 35, hp: 500,  mp: 150, costGp: 22000, bossDropOnly: true, icon: "🐉" },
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

export const SKILLS = {
  slash:     { id: "slash",     name: "발키리 베기",   icon: "⚔️", mp: 0,  cd: 700,  mult: 1.0,  radiusM: 25, color: "#fde047" },
  lightning: { id: "lightning", name: "천둥 창격",     icon: "⚡", mp: 35, cd: 3200, mult: 1.85, radiusM: 40, color: "#38bdf8" },
  ice:       { id: "ice",       name: "빙결 폭풍",     icon: "❄️", mp: 45, cd: 5000, mult: 1.45, radiusM: 45, color: "#67e8f9", freezeMs: 3200 },
  fire:      { id: "fire",      name: "화염 폭발",     icon: "🔥", mp: 60, cd: 6000, mult: 2.35, radiusM: 48, color: "#f97316" },
  meteor:    { id: "meteor",    name: "발할라 메테오", icon: "☄️", mp: 95, cd: 10000, mult: 3.5, radiusM: 50, color: "#f43f5e" }
};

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

export function expForLevel(level) {
  return Math.floor(350 * Math.pow(level, 1.45));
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
  const finalAtk = Math.round(baseAtk * atkMult);

  return {
    baseAtk: Math.round(baseAtk),
    atk: finalAtk,
    levelAtk,
    levelDmgMult,
    eqAtk,
    def: Math.round(def * wm),
    baseDef: Math.round(def),
    atkMult,
    walkMult: wm,
    maxHp: Math.round(maxHp),
    maxMp: Math.round(maxMp),
    critChance,
    spellPower,
    isGpsLocalBuff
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

  return {
    ok: true,
    success: false,
    destroyed: false,
    newLevel: item.enchant || 0,
    gpSpent: info.gpCost,
    msg: `🛡️ 강화 실패! 보호 주문서로 [${meta.name} +${item.enchant || 0}]의 파괴를 막았습니다.`
  };
}
