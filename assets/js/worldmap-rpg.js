// ONETORIA GPS Worldmap — 500m Hunting Radius, Tiered Monsters (ATK/DEF), Punchy Combat Feel & 2-Way OpenMMO Sync
import { supabase, isConfigured } from "./supabase-init.js";
import { initTerritory } from "./worldmap-territory.js?v=20261202";

const ASSET_BASE = "../assets/images/";
const HUNT_RADIUS_M = 500;

export const WEAPONS = {
  iron_bow:      { id: "iron_bow",      name: "철궁 (Iron Bow)",    atk: 65,  cost: 0,    icon: "🏹" },
  silver_bow:    { id: "silver_bow",    name: "실버 장궁",          atk: 155, cost: 450,  icon: "🏹" },
  flame_bow:     { id: "flame_bow",     name: "화염의 활",          atk: 290, cost: 1200, icon: "🔥" },
  dragon_bow:    { id: "dragon_bow",    name: "드래곤 슬레이어 활", atk: 480, cost: 3000, icon: "🐉" },
  celestial_bow: { id: "celestial_bow", name: "천공의 원토리아 활", atk: 760, cost: 7500, icon: "⚡" }
};

export const ARMORS = {
  leather_vest: { id: "leather_vest", name: "가죽 갑옷",       def: 18,  hp: 0,    cost: 0,    icon: "🧥" },
  knight_plate: { id: "knight_plate", name: "기사단 판금갑옷", def: 55,  hp: 450,  cost: 600,  icon: "🛡️" },
  dragon_scale: { id: "dragon_scale", name: "드래곤 비늘갑옷", def: 110, hp: 1100, cost: 2200, icon: "🐉" },
  aegis_armor:  { id: "aegis_armor",  name: "이지스 성갑",     def: 195, hp: 2200, cost: 5500, icon: "👑" }
};

export const SPRITES = {
  player: {
    path: `${ASSET_BASE}knight/_PNG/1_KNIGHT/`, size: 58, fallback: "🧙", pad: 3, start: 0,
    anims: {
      idle:   { prefix: "Knight_01__IDLE_",   frames: 10 },
      walk:   { prefix: "Knight_01__WALK_",   frames: 10 },
      attack: { prefix: "Knight_01__ATTACK_", frames: 10 },
      hit:    { prefix: "Knight_01__HURT_",   frames: 10 }
    }
  },
  zombie1: {
    tier: 1, name: "T1 좀비 워커", hp: 650, atk: 45, def: 15, exp: 120, gold: 75, gp: 12, size: 50, fallback: "🧟",
    path: `${ASSET_BASE}monsters/zombie1/animation/`, pad: 0, start: 1,
    anims: { idle: { prefix: "Idle", frames: 4 }, walk: { prefix: "Walk", frames: 6 }, attack: { prefix: "Attack", frames: 6 }, hit: { prefix: "Hurt", frames: 5 }, death: { prefix: "Dead", frames: 8 } }
  },
  pirate: {
    tier: 1, name: "T1 해적 약탈자", hp: 900, atk: 62, def: 25, exp: 165, gold: 105, gp: 16, size: 52, fallback: "🏴‍☠️",
    path: `${ASSET_BASE}monsters/pirate/`, pad: 3, start: 0,
    anims: { idle: { prefix: "1_entity_000_IDLE_", frames: 6 }, walk: { prefix: "1_entity_000_WALK_", frames: 6 }, attack: { prefix: "1_entity_000_ATTACK_", frames: 6 }, hit: { prefix: "1_entity_000_HURT_", frames: 6 }, death: { prefix: "1_entity_000_DIE_", frames: 6 } }
  },
  orc: {
    tier: 2, name: "T2 오크 전사", hp: 1500, atk: 98, def: 48, exp: 250, gold: 160, gp: 24, size: 62, fallback: "👹",
    path: `${ASSET_BASE}monsters/orc/`, pad: 3, start: 0,
    anims: { idle: { prefix: "ORK_01_IDLE_", frames: 6 }, walk: { prefix: "ORK_01_WALK_", frames: 6 }, attack: { prefix: "ORK_01_ATTAK_", frames: 6 }, hit: { prefix: "ORK_01_HURT_", frames: 6 }, death: { prefix: "ORK_01_DIE_", frames: 6 } }
  },
  orc2: {
    tier: 2, name: "T2 오크 대장", hp: 2300, atk: 135, def: 70, exp: 360, gold: 230, gp: 34, size: 64, fallback: "🪓",
    path: `${ASSET_BASE}monsters/orc2/`, pad: 3, start: 0,
    anims: { idle: { prefix: "ORK_02_IDLE_", frames: 6 }, walk: { prefix: "ORK_02_WALK_", frames: 6 }, attack: { prefix: "ORK_02_ATTAK_", frames: 6 }, hit: { prefix: "ORK_02_HURT_", frames: 6 }, death: { prefix: "ORK_02_DIE_", frames: 6 } }
  },
  troll: {
    tier: 3, name: "T3 숲의 트롤", hp: 3800, atk: 190, def: 105, exp: 560, gold: 360, gp: 52, size: 72, fallback: "🧌",
    path: `${ASSET_BASE}troll/PNG/Animation/Troll1/`, pad: 3, start: 0,
    anims: { idle: { prefix: "Idle_", frames: 10 }, walk: { prefix: "Walk_", frames: 10 }, attack: { prefix: "Attack_", frames: 10 }, hit: { prefix: "Hurt_", frames: 10 }, death: { prefix: "Dead_", frames: 10 } }
  },
  dragon: {
    tier: 4, name: "T4 드래곤 BOSS", hp: 6800, atk: 265, def: 155, exp: 980, gold: 650, gp: 95, isBoss: true, size: 76, fallback: "🐉",
    path: `${ASSET_BASE}monsters/dragon/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle", frames: 6 }, walk: { prefix: "fly", frames: 6 }, attack: { prefix: "attak", frames: 6 }, hit: { prefix: "attak", frames: 3 }, death: { prefix: "idle", frames: 6 } }
  },
  barkan: {
    tier: 5, name: "T5 바르칸 RAID", hp: 12500, atk: 370, def: 230, exp: 1800, gold: 1200, gp: 180, isBoss: true, size: 84, fallback: "😈",
    path: `${ASSET_BASE}monsters/barkan/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, attack: { prefix: "attack_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  }
};

const TIER_POOL = ["zombie1", "zombie1", "pirate", "pirate", "orc", "orc", "orc2", "orc2", "troll", "troll", "dragon", "barkan"];

// ============================================================
// Layered Punchy Web Audio Combat SFX
// ============================================================
let audioCtx = null;
let soundOn = localStorage.getItem("onetoria_wm_sound") !== "off";
function playTone(freq, dur = 0.08, type = "sine", vol = 0.14, delay = 0, slideTo = null) {
  if (!soundOn) return;
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
  }
  if (audioCtx.state === "suspended") audioCtx.resume();
  const t = audioCtx.currentTime + delay;
  const o = audioCtx.createOscillator(), g = audioCtx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(28, slideTo), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(audioCtx.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

const SFX = {
  bow:       () => { playTone(620, 0.05, "triangle", 0.13, 0, 220); playTone(140, 0.08, "sawtooth", 0.14, 0.03, 55); },
  crit:      () => { playTone(880, 0.07, "sawtooth", 0.16, 0, 320); playTone(120, 0.14, "square", 0.18, 0.02, 42); },
  lightning: () => { playTone(1150, 0.07, "sawtooth", 0.16, 0, 220); playTone(180, 0.18, "square", 0.16, 0.04, 48); },
  ice:       () => { playTone(1320, 0.12, "sine", 0.14, 0, 880); playTone(1760, 0.14, "triangle", 0.1, 0.05, 1100); },
  fire:      () => { playTone(220, 0.22, "sawtooth", 0.18, 0, 62); playTone(380, 0.16, "triangle", 0.13, 0.04, 110); },
  whirlwind: () => { [320, 480, 640, 420].forEach((f, i) => playTone(f, 0.08, "sawtooth", 0.11, i * 0.04)); },
  meteor:    () => { playTone(160, 0.36, "sawtooth", 0.22, 0, 36); playTone(95, 0.42, "square", 0.18, 0.05, 28); },
  hurt:      () => { playTone(160, 0.12, "sawtooth", 0.15, 0, 75); },
  kill:      () => { [523, 659, 784, 1046].forEach((f, i) => playTone(f, 0.11, "triangle", 0.13, i * 0.05)); },
  // 타워 발사음 (bestclubvn /merchants)
  towerShot: () => { playTone(900, 0.04, "square", 0.12, 0, 600); playTone(600, 0.07, "sawtooth", 0.1, 0.02, 300); playTone(180, 0.18, "square", 0.08, 0.05); },
  cannonShot:() => { playTone(90, 0.5, "sine", 0.4, 0, 28); playTone(130, 0.28, "sawtooth", 0.2, 0, 38); },
  cannonHit: () => { playTone(75, 0.35, "sine", 0.35, 0, 28); playTone(180, 0.22, "sawtooth", 0.14, 0, 40); },
  chest:     () => { [523, 659, 784, 1046].forEach((f, i) => playTone(f, 0.12, "sine", 0.14, i * 0.06)); },
  levelup:   () => { [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => playTone(f, 0.16, "triangle", 0.15, i * 0.07)); },
  heal:      () => { playTone(440, 0.1, "sine", 0.12, 0, 660); playTone(660, 0.12, "sine", 0.12, 0.08, 880); },
  beep:      () => playTone(920, 0.05, "sine", 0.08)
};

function frameUrl(cfg, stateName, tick) {
  const anim = cfg.anims[stateName] || cfg.anims.idle;
  const n = cfg.start + (tick % anim.frames);
  return `${cfg.path}${anim.prefix}${cfg.pad > 0 ? String(n).padStart(cfg.pad, "0") : n}.png`;
}

function distMeters(lat1, lng1, lat2, lng2) {
  const dLat = (lat2 - lat1) * 111320;
  const dLng = (lng2 - lng1) * 111320 * Math.cos((lat1 * Math.PI) / 180);
  return Math.hypot(dLat, dLng);
}

function randRing(lat, lng, minM, maxM) {
  const a = Math.random() * Math.PI * 2;
  const r = minM + Math.random() * (maxM - minM);
  return {
    lat: lat + (Math.cos(a) * r) / 111320,
    lng: lng + (Math.sin(a) * r) / (111320 * Math.cos((lat * Math.PI) / 180))
  };
}

export function initWorldmapRPG() {
  let startLat = 20.9808, startLng = 105.7745;
  const map = L.map("realMap", { zoomControl: false, attributionControl: false }).setView([startLat, startLng], 16);
  const googleStreet = L.tileLayer("https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}", { subdomains: "0123", maxZoom: 20 });
  const googleSat    = L.tileLayer("https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}", { subdomains: "0123", maxZoom: 20 });
  let isSat = false;
  googleStreet.addTo(map);

  const state = {
    authenticated: false,
    gpBalance: 0,
    dailyGpEarned: 0,
    dailyGpCap: 5000,
    openmmo: { linked: false, characterName: "", level: 1, xp: 0, gold: 0, atkBonus: 0, hpBonus: 0 },
    player: {
      lat: startLat, lng: startLng,
      gpsAnchorLat: startLat, gpsAnchorLng: startLng,
      char_name: "ONETORIA", rpg_level: 1, rpg_exp: 0,
      hp: 1000, max_hp: 1000, mp: 1000, max_mp: 1000,
      base_atk: 200, base_def: 20, gold: 500,
      equipped_weapon: "iron_bow", equipped_armor: "leather_vest",
      owned_gear: ["iron_bow", "leather_vest"],
      inventory: { seeds: 5, mines: 2, harbors: 1, heals: 10, stones: 30 },
      total_kills: 0, total_chests: 0, speedKmh: 0, anim: "idle", animUntil: 0
    },
    structures: [],
    monsters: [],
    chests: []
  };

  let playerMarker = null;
  let huntRadiusCircle = null;
  let animTick = 0;
  let comboCount = 0;
  let lastHitAt = 0;
  let skillCdUntil = {};
  let gpsWatchId = null;
  let detectorOn = false;
  let dirtySave = false;
  let territory = null;

  const $ = (id) => document.getElementById(id);
  const banner = (msg) => { $("topBanner").textContent = msg; };

  function screenShake(heavy = false) {
    const cls = heavy ? "shake-lg" : "shake-sm";
    document.body.classList.remove("shake-sm", "shake-lg");
    void document.body.offsetWidth;
    document.body.classList.add(cls);
    setTimeout(() => document.body.classList.remove(cls), heavy ? 290 : 170);
  }

  function spawnBurst(lat, lng, color, px = 72) {
    const pt = map.latLngToContainerPoint([lat, lng]);
    const el = document.createElement("div");
    el.className = "vfx-burst";
    el.style.left = `${pt.x}px`;
    el.style.top = `${pt.y}px`;
    el.style.width = `${px}px`;
    el.style.height = `${px}px`;
    el.style.background = `radial-gradient(circle, ${color} 0%, transparent 70%)`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 380);
  }

  function effectiveLevel() {
    return state.openmmo.linked ? Math.max(state.openmmo.level, state.player.rpg_level) : state.player.rpg_level;
  }
  function totalAtk() {
    const lv = effectiveLevel();
    const w = WEAPONS[state.player.equipped_weapon]?.atk || 0;
    return state.player.base_atk + (lv - 1) * 28 + w;
  }
  function totalDef() {
    const lv = effectiveLevel();
    return state.player.base_def + (lv - 1) * 6 + (ARMORS[state.player.equipped_armor]?.def || 0);
  }
  function totalMaxHp() {
    const lv = effectiveLevel();
    return state.player.max_hp + (lv - 1) * 140 + (ARMORS[state.player.equipped_armor]?.hp || 0);
  }
  function nextExpNeed() {
    return Math.round(500 * Math.pow(1.25, effectiveLevel() - 1));
  }

  function floatText(lat, lng, text, color = "#fde047", big = false) {
    const pt = map.latLngToContainerPoint([lat, lng]);
    const el = document.createElement("div");
    el.className = "float-txt";
    el.style.left = `${pt.x}px`;
    el.style.top = `${pt.y - 26}px`;
    el.style.color = color;
    if (big) el.style.fontSize = "19px";
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 950);
  }

  function makeSpriteIcon(id, label, cfg, animName, plateCls = "", hpPct = null, imgExtraCls = "") {
    const url = frameUrl(cfg, animName, animTick);
    const hpHtml = hpPct !== null ? `<div class="wm-hp-bar"><div class="wm-hp-fill" style="width:${Math.max(0, hpPct)}%"></div></div>` : "";
    return L.divIcon({
      className: "",
      iconSize: [cfg.size + 18, cfg.size + 28],
      iconAnchor: [(cfg.size + 18) / 2, (cfg.size + 28) / 2],
      html: `
        <div class="wm-marker">
          ${hpHtml}
          <img id="spr_${id}" class="wm-sprite-img ${imgExtraCls}" src="${url}" width="${cfg.size}" height="${cfg.size}"
               onerror="this.style.display='none';this.nextElementSibling.style.display='block';" />
          <span class="wm-fallback-emoji" style="display:none;">${cfg.fallback}</span>
          <span class="wm-name-plate ${plateCls}">${label}</span>
        </div>
      `
    });
  }

  function makeObjIcon(emoji, label, cls = "") {
    return L.divIcon({
      className: "",
      iconSize: [54, 54],
      iconAnchor: [27, 27],
      html: `<div class="wm-marker"><span class="wm-fallback-emoji">${emoji}</span><span class="wm-name-plate ${cls}">${label}</span></div>`
    });
  }

  function drawHuntZone() {
    if (huntRadiusCircle) map.removeLayer(huntRadiusCircle);
    huntRadiusCircle = L.circle([state.player.gpsAnchorLat, state.player.gpsAnchorLng], {
      radius: HUNT_RADIUS_M,
      color: "#00e5ff",
      weight: 1.5,
      dashArray: "8,8",
      fillColor: "#00e5ff",
      fillOpacity: 0.04,
      interactive: false
    }).addTo(map);
  }

  function updateHUD() {
    const p = state.player;
    const lv = effectiveLevel();
    const mHp = totalMaxHp();
    const nExp = nextExpNeed();
    $("hudLv").textContent = state.openmmo.linked ? `⚔️LV.${lv}` : `LV.${lv}`;
    $("hudGold").textContent = `🪙 ${Number(p.gold).toLocaleString()}`;
    $("hudStone").textContent = `💎 ${p.inventory.stones || 0}`;
    $("hpBar").style.width = `${Math.max(0, (p.hp / mHp) * 100)}%`;
    $("mpBar").style.width = `${Math.max(0, (p.mp / p.max_mp) * 100)}%`;
    $("expBar").style.width = `${Math.min(100, (p.rpg_exp / nExp) * 100)}%`;
    $("hpTxt").textContent = `${Math.max(0, p.hp)}/${mHp}`;
    $("mpTxt").textContent = `${Math.max(0, p.mp)}/${p.max_mp}`;
    $("expTxt").textContent = `${p.rpg_exp}/${nExp}`;
    $("hudAtk").textContent = `⚔️${totalAtk()} 🛡️${totalDef()}`;
    $("hudSpd").textContent = `500m · ${p.speedKmh.toFixed(1)}km/h`;

    $("myGpVal").textContent = state.authenticated ? Number(state.gpBalance).toLocaleString() : "로그인 필요";
    $("dailyGpVal").textContent = `${Number(state.dailyGpEarned).toLocaleString()}/${Number(state.dailyGpCap).toLocaleString()}`;
    $("cntSeed").textContent = territory?.legacyCount("TREE") ?? (p.inventory.seeds || 0);
    $("cntMine").textContent = territory?.legacyCount("MINE") ?? (p.inventory.mines || 0);
    $("cntHeal").textContent = p.inventory.heals || 0;
    $("cntStone").textContent = p.inventory.stones || 0;
    $("soundBtn").textContent = soundOn ? "🔊" : "🔇";
  }

  function renderPlayer() {
    const p = state.player;
    const label = state.openmmo.linked ? `⚔️ ${state.openmmo.characterName} Lv.${effectiveLevel()}` : `${p.char_name} Lv.${effectiveLevel()}`;
    const icon = makeSpriteIcon("player", label, SPRITES.player, p.anim, "player", null);
    if (!playerMarker) {
      playerMarker = L.marker([p.lat, p.lng], { icon, zIndexOffset: 650 }).addTo(map);
    } else {
      playerMarker.setLatLng([p.lat, p.lng]);
      playerMarker.setIcon(icon);
    }
  }

  function renderStructureMarker(s) {
    if (s.marker) map.removeLayer(s.marker);
    const meta = s.struct_type === "TREE" ? ["🌳", "내 돈나무"] : s.struct_type === "MINE" ? ["⛏️", "내 금광"] : ["⚓", "내 항구"];
    s.marker = L.marker([s.lat, s.lng], { icon: makeObjIcon(meta[0], meta[1], "player") }).addTo(map);
    s.marker.on("click", (ev) => { L.DomEvent.stopPropagation(ev); manageStructure(s); });
    territory.decorate(s);
  }

  function manageStructure(s) {
    if (territory.isReady()) territory.openStruct(s.id);
    else harvestStructure(s);
  }

  function spawnRaider(s) {
    const cfg = SPRITES.zombie1;
    const pos = randRing(s.lat, s.lng, 55, 75);
    const id = `r_${Math.random().toString(36).slice(2, 8)}`;
    const m = {
      id, key: "zombie1", cfg, tier: 1, name: "👹 습격대", raid: s.id,
      hp: 1400, maxHp: 1400, atk: 0, def: 15, exp: 80, gold: 40, gp: 0,
      lat: pos.lat, lng: pos.lng, anim: "walk", animUntil: 0, frozenUntil: 0, aggro: false, lastAtkAt: 0, dead: false
    };
    m.marker = L.marker([m.lat, m.lng], { icon: makeSpriteIcon(id, m.name, cfg, "walk", "boss", 100) }).addTo(map);
    m.marker.on("click", (ev) => { L.DomEvent.stopPropagation(ev); attackMonster(m, totalAtk(), "🏹", "#fde047", "bow", 0); });
    state.monsters.push(m);
  }

  // 몬스터 난이도 배율 (체력·공격력). 방어력·보상은 SPRITES 값 그대로
  const MONSTER_POWER = 5;

  function spawnMonster() {
    const key = TIER_POOL[Math.floor(Math.random() * TIER_POOL.length)];
    const cfg = SPRITES[key];
    // Higher-tier bosses spawn further out within the 500m GPS hunting zone
    const minM = cfg.tier >= 4 ? 180 : cfg.tier === 3 ? 110 : 35;
    const maxM = cfg.tier >= 4 ? 480 : cfg.tier === 3 ? 380 : 260;
    const pos = randRing(state.player.gpsAnchorLat, state.player.gpsAnchorLng, minM, maxM);
    const id = `m_${Math.random().toString(36).slice(2, 8)}`;
    const m = {
      id, key, cfg, tier: cfg.tier, name: cfg.name,
      hp: cfg.hp * MONSTER_POWER, maxHp: cfg.hp * MONSTER_POWER, atk: cfg.atk * MONSTER_POWER, def: cfg.def,
      exp: cfg.exp, gold: cfg.gold, gp: cfg.gp,
      lat: pos.lat, lng: pos.lng,
      anim: "idle", animUntil: 0, frozenUntil: 0, aggro: false, lastAtkAt: 0, dead: false
    };
    m.marker = L.marker([m.lat, m.lng], {
      icon: makeSpriteIcon(id, `${cfg.name} (방${cfg.def})`, cfg, "idle", `t${cfg.tier}`, 100)
    }).addTo(map);
    m.marker.on("click", (ev) => {
      L.DomEvent.stopPropagation(ev);
      attackMonster(m, totalAtk(), "🏹", "#fde047", "bow", 0);
    });
    state.monsters.push(m);
  }

  function spawnChest() {
    const pos = randRing(state.player.gpsAnchorLat, state.player.gpsAnchorLng, 40, 440);
    const c = { id: Math.random().toString(36).slice(2, 8), lat: pos.lat, lng: pos.lng };
    c.marker = L.marker([c.lat, c.lng], { icon: makeObjIcon("🎁", "보물상자") }).addTo(map);
    c.marker.on("click", (ev) => { L.DomEvent.stopPropagation(ev); movePlayerTo(c.lat, c.lng); });
    state.chests.push(c);
  }

  function spawnField() {
    state.monsters.filter((m) => !m.raid).forEach((m) => m.marker && map.removeLayer(m.marker));
    state.chests.forEach((c) => c.marker && map.removeLayer(c.marker));
    state.monsters = state.monsters.filter((m) => m.raid);
    state.chests = [];
    drawHuntZone();
    for (let i = 0; i < 16; i++) spawnMonster();
    for (let i = 0; i < 5; i++) spawnChest();
  }

  async function claimGp(source, amount, memo) {
    if (!state.authenticated || !supabase || !isConfigured) return 0;
    const { data } = await supabase.rpc("worldmap_claim_gp", { p_source: source, p_gp: amount, p_memo: memo });
    if (data?.ok) {
      state.gpBalance = Number(data.gpBalance ?? state.gpBalance);
      state.dailyGpEarned = Number(data.dailyGpEarned ?? state.dailyGpEarned);
      state.dailyGpCap = Number(data.dailyGpCap ?? state.dailyGpCap);
      updateHUD();
      return Number(data.gpGranted || 0);
    }
    return 0;
  }

  async function syncMmoTwoWay(xpGain, goldGain) {
    if (!state.authenticated || !supabase || !isConfigured) return;
    const { data } = await supabase.rpc("worldmap_sync_mmo_progress", { p_xp_gain: xpGain, p_gold_gain: goldGain });
    if (data?.linked) {
      state.openmmo.linked = true;
      state.openmmo.characterName = data.characterName;
      state.openmmo.level = Number(data.level || state.openmmo.level);
      state.openmmo.xp = Number(data.xp || 0);
      state.openmmo.gold = Number(data.gold || 0);
    }
  }

  // 골드를 바꾸는 서버 호출은 한 번에 하나씩
  let serverQueue = Promise.resolve();
  function exclusive(fn) {
    const run = serverQueue.then(fn);
    serverQueue = run.catch((e) => console.warn("worldmap rpc", e));
    return serverQueue;
  }

  let savedGold = null; // 서버가 알고 있는 골드

  function applyServerGold(delta) {
    state.player.gold += delta;
    savedGold += delta;
  }

  const saveToServer = () => exclusive(flushSave);

  async function flushSave() {
    if (!state.authenticated || !supabase || !isConfigured || !dirtySave) return;
    dirtySave = false;
    const p = state.player;
    const sentGold = p.gold;
    const { data, error } = await supabase.rpc("worldmap_save_state", {
      p_state: {
        gold_delta: sentGold - savedGold,
        char_name: p.char_name, rpg_level: p.rpg_level, rpg_exp: p.rpg_exp,
        hp: p.hp, max_hp: p.max_hp, mp: p.mp, max_mp: p.max_mp,
        base_atk: p.base_atk, base_def: p.base_def, gold: p.gold,
        equipped_weapon: p.equipped_weapon, equipped_armor: p.equipped_armor,
        owned_gear: p.owned_gear, inventory: p.inventory,
        last_lat: p.lat, last_lng: p.lng, total_kills: p.total_kills, total_chests: p.total_chests
      }
    });
    if (error || !data?.ok) { dirtySave = true; return; }
    const serverGold = data.gold === undefined ? sentGold : Number(data.gold);
    p.gold += serverGold - sentGold; // 하루 한도로 잘린 만큼 반영
    savedGold = serverGold;
    if (serverGold !== sentGold) updateHUD();
  }

  function animateProjectile(toLat, toLng, color) {
    const line = L.polyline([[state.player.lat, state.player.lng], [toLat, toLng]], { color, weight: 4, dashArray: "8,6", opacity: 0.95 }).addTo(map);
    setTimeout(() => map.removeLayer(line), 200);
  }

  async function attackMonster(m, rawPower, emoji, color, sfxName = "bow", armorPen = 0, freezeMs = 0) {
    if (!m || m.dead) return;
    const dAnchor = distMeters(state.player.gpsAnchorLat, state.player.gpsAnchorLng, m.lat, m.lng);
    if (dAnchor > HUNT_RADIUS_M + 20) {
      banner(`⚠️ 내 GPS 반경 ${HUNT_RADIUS_M}m 밖의 몬스터입니다! (${Math.round(dAnchor)}m)`);
      return;
    }

    const now = Date.now();
    comboCount = (now - lastHitAt <= 2800) ? Math.min(20, comboCount + 1) : 1;
    lastHitAt = now;
    const comboMult = 1 + Math.min(comboCount - 1, 10) * 0.04;

    // Real Monster DEF mitigation formula
    const effDef = Math.max(0, m.def * (1 - armorPen));
    const baseDmg = Math.max(18, rawPower - effDef * 0.85);
    const crit = Math.random() < 0.25;
    const finalDmg = Math.round(baseDmg * comboMult * (0.92 + Math.random() * 0.16) * (crit ? 1.75 : 1));

    if (crit) { SFX.crit(); screenShake(true); }
    else { if (SFX[sfxName]) SFX[sfxName](); if (sfxName === "meteor" || sfxName === "fire") screenShake(true); else screenShake(false); }

    state.player.anim = "attack";
    state.player.animUntil = now + 450;
    animateProjectile(m.lat, m.lng, crit ? "#f43f5e" : color);
    spawnBurst(m.lat, m.lng, crit ? "#f43f5e" : color, crit ? 96 : 64);

    m.hp -= finalDmg;
    m.aggro = true;
    m.anim = "hit";
    m.animUntil = now + 420;
    if (freezeMs > 0) m.frozenUntil = now + freezeMs;

    // Knockback jitter + hit flash
    const sprEl = $(`spr_${m.id}`);
    if (sprEl) {
      sprEl.classList.add("hit-flash");
      setTimeout(() => sprEl.classList.remove("hit-flash"), 140);
    }

    floatText(
      m.lat, m.lng,
      `${crit ? "💥CRIT " : ""}-${finalDmg}${freezeMs ? " ❄️" : ""}`,
      crit ? "#f43f5e" : color,
      crit
    );

    if (m.hp <= 0) {
      m.dead = true;
      m.anim = "death";
      SFX.kill();
      screenShake(m.tier >= 4);
      const p = state.player;
      p.gold += m.gold;
      p.rpg_exp += m.exp;
      p.total_kills++;

      while (p.rpg_exp >= nextExpNeed()) {
        p.rpg_exp -= nextExpNeed();
        p.rpg_level++;
        p.hp = totalMaxHp();
        p.mp = p.max_mp;
        SFX.levelup();
        floatText(p.lat, p.lng, `🎉 LEVEL UP! Lv.${effectiveLevel()}`, "#38bdf8", true);
      }
      dirtySave = true;

      // Parallel: Credit ONETORIA GP + Sync XP & Gold back to OpenMMO 3D character!
      const [gp] = await Promise.all([
        claimGp(`KILL_T${m.tier}_${m.key.toUpperCase()}`, m.gp, `${m.name} 처치`),
        syncMmoTwoWay(m.exp, m.gold)
      ]);
      floatText(m.lat, m.lng, `+${m.gold}G · +${m.exp}XP${gp ? ` · +${gp}GP` : ""}`, "#4ade80", m.tier >= 4);
      banner(`${emoji} ${m.name} 처치! (${comboCount}콤보) +${m.gold}G · +${m.exp}XP${gp ? ` · +${gp} GP` : ""}`);
      setTimeout(() => {
        if (m.marker) map.removeLayer(m.marker);
        state.monsters = state.monsters.filter((x) => x !== m);
        if (!m.raid) spawnMonster();
      }, 650);
    } else {
      const frozen = now < m.frozenUntil;
      m.marker.setIcon(makeSpriteIcon(
        m.id, `${frozen ? "❄️" : ""}${m.name} (방${m.def})`, m.cfg, "hit", `t${m.tier}`, (m.hp / m.maxHp) * 100, frozen ? "frozen" : ""
      ));
      dirtySave = true;
    }
    updateHUD();
  }

  function castMagic(kind) {
    const atk = totalAtk();
    const defs = {
      lightning: { mp: 18, dmg: atk * 1.65, pen: 0.45, range: 260, cd: 2000, aoe: false, freeze: 0,    color: "#facc15", emoji: "⚡" },
      ice:       { mp: 22, dmg: atk * 1.45, pen: 0.25, range: 280, cd: 3200, aoe: false, freeze: 4000, color: "#38bdf8", emoji: "❄️" },
      fire:      { mp: 32, dmg: atk * 2.35, pen: 0.35, range: 290, cd: 4200, aoe: false, freeze: 0,    color: "#f97316", emoji: "🔥" },
      whirlwind: { mp: 38, dmg: atk * 1.85, pen: 0.30, range: 300, cd: 5200, aoe: true,  freeze: 0,    color: "#10b981", emoji: "🌪️" },
      meteor:    { mp: 60, dmg: atk * 3.40, pen: 0.60, range: 500, cd: 8500, aoe: true,  freeze: 0,    color: "#f43f5e", emoji: "☄️" }
    };
    const sk = defs[kind];
    if (!sk) return;
    const now = Date.now();
    if (now < (skillCdUntil[kind] || 0)) return;
    if (state.player.mp < sk.mp) { banner("MP 부족! 💎 Magic Stone으로 회복하세요."); return; }

    const targets = state.monsters
      .filter((m) => !m.dead && distMeters(state.player.lat, state.player.lng, m.lat, m.lng) <= sk.range)
      .sort((a, b) => distMeters(state.player.lat, state.player.lng, a.lat, a.lng) - distMeters(state.player.lat, state.player.lng, b.lat, b.lng));

    if (!targets.length) { banner(`${sk.emoji} 사거리(${sk.range}m) 내 몬스터가 없습니다!`); return; }

    state.player.mp -= sk.mp;
    skillCdUntil[kind] = now + sk.cd;
    const ring = L.circle([state.player.lat, state.player.lng], { radius: sk.range, color: sk.color, fillOpacity: 0.16, weight: 2.5 }).addTo(map);
    setTimeout(() => map.removeLayer(ring), 450);

    (sk.aoe ? targets : [targets[0]]).forEach((m) => attackMonster(m, sk.dmg, sk.emoji, sk.color, kind, sk.pen, sk.freeze));
    dirtySave = true;
    updateHUD();
  }

  function shootNearest() {
    const m = state.monsters
      .filter((x) => !x.dead && distMeters(state.player.gpsAnchorLat, state.player.gpsAnchorLng, x.lat, x.lng) <= HUNT_RADIUS_M)
      .sort((a, b) => distMeters(state.player.lat, state.player.lng, a.lat, a.lng) - distMeters(state.player.lat, state.player.lng, b.lat, b.lng))[0];
    if (m) attackMonster(m, totalAtk(), "🏹", "#fde047", "bow", 0.1);
  }

  async function placeStructure(type) {
    const invKey = type === "TREE" ? "seeds" : type === "MINE" ? "mines" : "harbors";
    const label = type === "TREE" ? "🌳 돈나무" : type === "MINE" ? "⛏️ 금광" : "⚓ 항구";
    if (state.authenticated && territory.isReady()) { territory.placeLegacy(type); return; }
    if ((state.player.inventory[invKey] || 0) <= 0) { banner(`${label} 설치권 부족! 상점(🛍️)에서 구매하세요.`); return; }
    if (!state.authenticated) { banner("🔒 로그인 후 영구 시설을 설치할 수 있습니다."); return; }
    const { data } = await supabase.rpc("worldmap_place_structure", { p_type: type, p_lat: state.player.lat, p_lng: state.player.lng });
    if (!data?.ok) { banner(`⚠️ ${data?.error || "설치 실패"}`); return; }
    state.player.inventory[invKey]--;
    dirtySave = true;
    state.structures.unshift(data.structure);
    renderStructureMarker(data.structure);
    SFX.chest();
    banner(`${label} 영구 설치 완료!`);
    territory.sync();
    updateHUD();
    saveToServer();
  }

  async function harvestStructure(s) {
    if (!state.authenticated) { banner("🔒 로그인 후 수확할 수 있습니다."); return; }
    const { data } = await supabase.rpc("worldmap_harvest_structure", { p_struct_id: s.id });
    if (!data?.ok) {
      banner(data?.error === "COOLDOWN" ? `⏳ ${data.waitSec}초 후 다시 수확 가능합니다.` : `⚠️ ${data?.error || "수확 오류"}`);
      return;
    }
    state.player.gold += Number(data.goldEarned || 0);
    state.gpBalance = Number(data.gpBalance ?? state.gpBalance);
    SFX.chest();
    floatText(s.lat, s.lng, `+${data.goldEarned}G · +${data.gpGranted}GP`, "#4ade80");
    banner(`✨ ${s.struct_type} 수확 완료! +${data.goldEarned}G · +${data.gpGranted} GP`);
    updateHUD();
  }

  async function checkChests() {
    for (const c of [...state.chests]) {
      if (distMeters(state.player.lat, state.player.lng, c.lat, c.lng) > 45) continue;
      map.removeLayer(c.marker);
      state.chests = state.chests.filter((x) => x !== c);
      const g = 160 + Math.floor(Math.random() * 160);
      const gpAmt = 25 + Math.floor(Math.random() * 30);
      state.player.gold += g;
      state.player.total_chests++;
      dirtySave = true;
      SFX.chest();
      const gp = await claimGp("TREASURE_CHEST", gpAmt, "보물상자 개봉");
      floatText(c.lat, c.lng, `🎁 +${g}G${gp ? ` · +${gp}GP` : ""}`, "#fde047", true);
      banner(`🎁 보물상자 개봉! +${g}G${gp ? ` · +${gp} GP` : ""}`);
      spawnChest();
      updateHUD();
    }
  }

  function movePlayerTo(lat, lng) {
    // Allow walking anywhere inside the 500m GPS hunting circle
    const d = distMeters(state.player.gpsAnchorLat, state.player.gpsAnchorLng, lat, lng);
    if (d > HUNT_RADIUS_M) {
      const ratio = HUNT_RADIUS_M / d;
      lat = state.player.gpsAnchorLat + (lat - state.player.gpsAnchorLat) * ratio;
      lng = state.player.gpsAnchorLng + (lng - state.player.gpsAnchorLng) * ratio;
      banner(`📍 내 GPS 반경 ${HUNT_RADIUS_M}m 경계에 도달했습니다!`);
    }
    state.player.lat = lat;
    state.player.lng = lng;
    state.player.anim = "walk";
    state.player.animUntil = Date.now() + 550;
    state.player.mp = Math.min(state.player.max_mp, state.player.mp + 15);
    dirtySave = true;
    renderPlayer();
    checkChests();
    updateHUD();
  }

  function renderGearModal() {
    const p = state.player;
    $("gearSummary").innerHTML = `
      <strong>${state.openmmo.linked ? `⚔️ ${state.openmmo.characterName} (OpenMMO Lv.${state.openmmo.level} 양방향 동기화)` : p.char_name}</strong><br>
      통합 Lv.${effectiveLevel()} · 처치 ${p.total_kills}마리 · 보물 ${p.total_chests}개 · 공격력 <strong>${totalAtk()}</strong> · 방어력 <strong>${totalDef()}</strong>
    `;
    $("gearList").innerHTML = [
      ...Object.values(WEAPONS).map((w) => {
        const owned = p.owned_gear.includes(w.id);
        const eq = p.equipped_weapon === w.id;
        return `<div class="gear-row"><span>${w.icon} <strong>${w.name}</strong> <small>+${w.atk} ATK</small></span>
          <button class="m-mini ${eq ? "eq" : ""}" data-buy-w="${w.id}">${eq ? "장착 중" : owned ? "장착" : `${w.cost} G`}</button></div>`;
      }),
      ...Object.values(ARMORS).map((a) => {
        const owned = p.owned_gear.includes(a.id);
        const eq = p.equipped_armor === a.id;
        return `<div class="gear-row"><span>${a.icon} <strong>${a.name}</strong> <small>+${a.def} DEF · +${a.hp} HP</small></span>
          <button class="m-mini ${eq ? "eq" : ""}" data-buy-a="${a.id}">${eq ? "장착 중" : owned ? "장착" : `${a.cost} G`}</button></div>`;
      })
    ].join("");
    $("myStructsList").innerHTML = state.structures.length
      ? state.structures.map((s) => {
          const ic = s.struct_type === "TREE" ? "🌳 돈나무" : s.struct_type === "MINE" ? "⛏️ 금광" : "⚓ 항구";
          return `<div class="gear-row"><span>${ic}</span><button class="m-mini" data-harv="${s.id}">이동 &amp; 관리</button></div>`;
        }).join("")
      : `<div style="font-size:0.78rem; color:#94a3b8;">설치된 영구 시설이 없습니다.</div>`;
  }

  // Main Animation + Monster AI Chase & Counter-Attack Loop (6 FPS)
  setInterval(() => {
    animTick++;
    const now = Date.now();
    if (state.player.anim !== "idle" && now > state.player.animUntil) state.player.anim = "idle";
    const pImg = $("spr_player");
    if (pImg && pImg.style.display !== "none") pImg.src = frameUrl(SPRITES.player, state.player.anim, animTick);

    for (const m of state.monsters) {
      if (m.dead) continue;
      const frozen = now < m.frozenUntil;
      if (m.anim !== "idle" && now > m.animUntil) m.anim = "idle";
      const img = $(`spr_${m.id}`);
      if (img && img.style.display !== "none") {
        img.src = frameUrl(m.cfg, frozen ? "idle" : m.anim, animTick);
        img.classList.toggle("frozen", frozen);
      }

      if (m.raid) { territory.step(m, now); continue; }

      if (!frozen) {
        const dPlayer = distMeters(state.player.lat, state.player.lng, m.lat, m.lng);
        // Aggro chase & counter-attack!
        if (m.aggro || dPlayer < 65) {
          if (dPlayer > 28) {
            const step = 0.000045;
            m.lat += Math.sign(state.player.lat - m.lat) * step;
            m.lng += Math.sign(state.player.lng - m.lng) * step;
            m.anim = "walk";
            m.marker.setLatLng([m.lat, m.lng]);
          } else if (now - m.lastAtkAt >= 1800) {
            m.lastAtkAt = now;
            m.anim = "attack";
            m.animUntil = now + 500;
            const dmgTaken = Math.max(8, Math.round(m.atk - totalDef() * 0.75));
            state.player.hp = Math.max(0, state.player.hp - dmgTaken);
            state.player.anim = "hit";
            state.player.animUntil = now + 350;
            SFX.hurt();
            floatText(state.player.lat, state.player.lng, `-${dmgTaken}`, "#f43f5e");
            if (state.player.hp <= 0) {
              state.player.hp = totalMaxHp();
              state.monsters.forEach((x) => { x.aggro = false; });
              banner("💀 HP 소진! 시작 지점에서 부활했습니다 (포션·장비 강화 추천)");
            }
            dirtySave = true;
            updateHUD();
          }
        } else if (animTick % 6 === 0) {
          m.lat += (Math.random() - 0.5) * 0.00008;
          m.lng += (Math.random() - 0.5) * 0.00008;
          m.marker.setLatLng([m.lat, m.lng]);
        }
      }
    }

    territory.tick(now);

    document.querySelectorAll("[data-magic]").forEach((b) => {
      const left = Math.max(0, (skillCdUntil[b.dataset.magic] || 0) - now);
      b.classList.toggle("cd", left > 0);
      const txt = b.querySelector(".slot-cd-txt");
      if (txt) txt.textContent = left > 0 ? `${(left / 1000).toFixed(1)}` : "";
    });

    if (detectorOn && animTick % 8 === 0 && state.chests.length) {
      const nearest = [...state.chests].sort((a, b) => distMeters(state.player.lat, state.player.lng, a.lat, a.lng) - distMeters(state.player.lat, state.player.lng, b.lat, b.lng))[0];
      const d = Math.round(distMeters(state.player.lat, state.player.lng, nearest.lat, nearest.lng));
      SFX.beep();
      banner(`🧭 보물 탐지기: 가장 가까운 보물상자까지 ${d}m!`);
    }
  }, 160);

  setInterval(saveToServer, 8000);

  async function loadPersistentState() {
    if (!isConfigured || !supabase) {
      renderPlayer(); spawnField(); updateHUD(); return;
    }
    const { data } = await supabase.rpc("worldmap_load_state");
    if (data?.authenticated && data.player) {
      state.authenticated = true;
      state.gpBalance = Number(data.gpBalance || 0);
      state.dailyGpCap = Number(data.dailyGpCap || 5000);
      state.dailyGpEarned = Number(data.player.daily_gp_earned || 0);
      state.openmmo = data.openmmo || { linked: false };

      const dp = data.player;
      Object.assign(state.player, {
        char_name: dp.char_name || "ONETORIA",
        rpg_level: Number(dp.rpg_level || 1),
        rpg_exp: Number(dp.rpg_exp || 0),
        hp: Number(dp.hp || 1000),
        max_hp: Number(dp.max_hp || 1000),
        mp: Number(dp.mp || 1000),
        max_mp: Number(dp.max_mp || 1000),
        base_atk: Number(dp.base_atk || 200),
        base_def: Number(dp.base_def || 20),
        gold: Number(dp.gold ?? 500),
        equipped_weapon: dp.equipped_weapon || "iron_bow",
        equipped_armor: dp.equipped_armor || "leather_vest",
        owned_gear: Array.isArray(dp.owned_gear) ? dp.owned_gear : ["iron_bow", "leather_vest"],
        inventory: dp.inventory || { seeds: 5, mines: 2, harbors: 1, heals: 10, stones: 30 },
        total_kills: Number(dp.total_kills || 0),
        total_chests: Number(dp.total_chests || 0)
      });
      if (dp.last_lat && dp.last_lng) {
        state.player.lat = dp.last_lat;
        state.player.lng = dp.last_lng;
        state.player.gpsAnchorLat = dp.last_lat;
        state.player.gpsAnchorLng = dp.last_lng;
        map.setView([dp.last_lat, dp.last_lng], 16);
      }

      savedGold = state.player.gold;
      territory.setItems(data.items);
      state.structures = Array.isArray(data.structures) ? data.structures : [];
      state.structures.forEach(renderStructureMarker);
      banner(state.openmmo.linked
        ? `⚔️ OpenMMO [${state.openmmo.characterName} Lv.${effectiveLevel()}] 양방향 동기화! 반경 500m T1~T5 몬스터 사냥`
        : `🗺️ 반경 500m GPS 사냥터 활성화! T1~T5 몬스터·보스를 처치해 GP와 EXP를 획득하세요.`);
    } else {
      banner("🗺️ 체험 모드 (반경 500m) — 로그인하면 OpenMMO 캐릭터 연동 및 GP 즉시 적립!");
    }
    renderPlayer();
    spawnField();
    updateHUD();
    territory.sync();
  }

  territory = initTerritory({
    map, L, supabase, state, banner, floatText, makeObjIcon, makeSpriteIcon, updateHUD, attackMonster, totalAtk,
    exclusive, flushSave, applyServerGold, renderStructureMarker, spawnRaider, distMeters,
    huntRadius: HUNT_RADIUS_M, sfx: SFX
  });

  map.on("click", (e) => movePlayerTo(e.latlng.lat, e.latlng.lng));
  window.addEventListener("keydown", (e) => {
    const step = 0.00022;
    if (e.key === "ArrowUp" || e.key === "w") movePlayerTo(state.player.lat + step, state.player.lng);
    else if (e.key === "ArrowDown" || e.key === "s") movePlayerTo(state.player.lat - step, state.player.lng);
    else if (e.key === "ArrowLeft" || e.key === "a") movePlayerTo(state.player.lat, state.player.lng - step);
    else if (e.key === "ArrowRight" || e.key === "d") movePlayerTo(state.player.lat, state.player.lng + step);
    else if (e.key === " ") { e.preventDefault(); shootNearest(); }
  });

  document.querySelectorAll("[data-magic]").forEach((b) => b.addEventListener("click", () => castMagic(b.dataset.magic)));
  $("slotBow").addEventListener("click", shootNearest);
  $("autoBowBtn").addEventListener("click", shootNearest);
  $("slotSeed").addEventListener("click", () => placeStructure("TREE"));
  $("slotMine").addEventListener("click", () => placeStructure("MINE"));
  $("slotHeal").addEventListener("click", () => {
    if ((state.player.inventory.heals || 0) <= 0) { banner("💚 포션 부족! 상점(🛍️)에서 구매하세요."); return; }
    state.player.inventory.heals--;
    state.player.hp = Math.min(totalMaxHp(), state.player.hp + 600);
    SFX.heal();
    floatText(state.player.lat, state.player.lng, "+600 HP", "#4ade80");
    dirtySave = true; updateHUD();
  });
  $("slotStone").addEventListener("click", () => {
    if ((state.player.inventory.stones || 0) <= 0) { banner("💎 Magic Stone 부족!"); return; }
    state.player.inventory.stones--;
    state.player.mp = Math.min(state.player.max_mp, state.player.mp + 500);
    SFX.heal();
    floatText(state.player.lat, state.player.lng, "+500 MP", "#38bdf8");
    dirtySave = true; updateHUD();
  });

  $("radarBtn").addEventListener("click", () => {
    detectorOn = !detectorOn;
    $("radarBtn").classList.toggle("active", detectorOn);
    banner(detectorOn ? "🧭 보물 탐지기 ON!" : "🧭 보물 탐지기 OFF");
  });
  $("soundBtn").addEventListener("click", () => {
    soundOn = !soundOn;
    localStorage.setItem("onetoria_wm_sound", soundOn ? "on" : "off");
    updateHUD();
  });
  $("layerBtn").addEventListener("click", () => {
    isSat = !isSat;
    if (isSat) { map.removeLayer(googleStreet); googleSat.addTo(map); }
    else { map.removeLayer(googleSat); googleStreet.addTo(map); }
  });

  $("gpsBtn").addEventListener("click", () => {
    if (!navigator.geolocation) { banner("GPS 미지원 브라우저"); return; }
    if (gpsWatchId) {
      navigator.geolocation.clearWatch(gpsWatchId);
      gpsWatchId = null;
      $("gpsBtn").classList.remove("active");
      banner("📍 가상 이동 모드");
      return;
    }
    $("gpsBtn").classList.add("active");
    banner("📡 실제 GPS 연결 중 (반경 500m 사냥터 생성)...");
    let first = true;
    gpsWatchId = navigator.geolocation.watchPosition(
      (pos) => {
        state.player.speedKmh = Math.max(0, (pos.coords.speed || 0) * 3.6);
        state.player.gpsAnchorLat = pos.coords.latitude;
        state.player.gpsAnchorLng = pos.coords.longitude;
        state.player.lat = pos.coords.latitude;
        state.player.lng = pos.coords.longitude;
        map.setView([state.player.lat, state.player.lng], 16);
        renderPlayer();
        if (first) { first = false; spawnField(); }
        else drawHuntZone();
        checkChests();
        updateHUD();
      },
      () => { $("gpsBtn").classList.remove("active"); banner("📍 GPS 거부됨 — 터치 이동 사용"); },
      { enableHighAccuracy: true }
    );
  });

  $("openGearBtn").addEventListener("click", () => { renderGearModal(); $("gearModal").classList.add("open"); });
  $("closeGearBtn").addEventListener("click", () => $("gearModal").classList.remove("open"));
  $("openShopBtn").addEventListener("click", () => { $("shopGoldVal").textContent = `${state.player.gold.toLocaleString()} G`; territory.renderShop(); $("shopModal").classList.add("open"); });
  $("closeShopBtn").addEventListener("click", () => $("shopModal").classList.remove("open"));

  $("gearModal").addEventListener("click", (e) => {
    const bw = e.target.closest("[data-buy-w]");
    const ba = e.target.closest("[data-buy-a]");
    const hv = e.target.closest("[data-harv]");
    const p = state.player;
    if (bw) {
      const w = WEAPONS[bw.dataset.buyW];
      if (!p.owned_gear.includes(w.id)) {
        if (p.gold < w.cost) { banner(`골드 부족 (${w.cost} G 필요)`); return; }
        p.gold -= w.cost; p.owned_gear.push(w.id);
      }
      p.equipped_weapon = w.id; dirtySave = true; SFX.chest();
      renderGearModal(); updateHUD(); saveToServer();
    } else if (ba) {
      const a = ARMORS[ba.dataset.buyA];
      if (!p.owned_gear.includes(a.id)) {
        if (p.gold < a.cost) { banner(`골드 부족 (${a.cost} G 필요)`); return; }
        p.gold -= a.cost; p.owned_gear.push(a.id);
      }
      p.equipped_armor = a.id; p.hp = totalMaxHp(); dirtySave = true; SFX.chest();
      renderGearModal(); updateHUD(); saveToServer();
    } else if (hv) {
      const s = state.structures.find((x) => x.id === hv.dataset.harv);
      if (s) { $("gearModal").classList.remove("open"); map.setView([s.lat, s.lng], 16); manageStructure(s); }
    }
  });

  $("buyPotionsBtn").addEventListener("click", () => {
    if (state.player.gold < 120) { banner("골드 부족 (120 G 필요)"); return; }
    state.player.gold -= 120;
    state.player.inventory.heals = (state.player.inventory.heals || 0) + 5;
    state.player.inventory.stones = (state.player.inventory.stones || 0) + 10;
    dirtySave = true; SFX.chest(); $("shopGoldVal").textContent = `${state.player.gold.toLocaleString()} G`; updateHUD(); saveToServer();
  });
  $("placeHarborBtn").addEventListener("click", () => {
    $("shopModal").classList.remove("open");
    placeStructure("HARBOR");
  });

  loadPersistentState();
}
