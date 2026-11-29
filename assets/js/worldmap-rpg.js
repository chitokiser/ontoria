// ONETORIA GPS Worldmap — Always-On Persistent RPG Engine (Supabase + jumper_v10 Sprites + OpenMMO Sync)
import { supabase, isConfigured } from "./supabase-init.js";

const ASSET_BASE = "../assets/images/worldmap/";

export const WEAPONS = {
  iron_bow:      { id: "iron_bow",      name: "철궁 (Iron Bow)",        atk: 40,  cost: 0,    icon: "🏹" },
  silver_bow:    { id: "silver_bow",    name: "실버 장궁",              atk: 110, cost: 450,  icon: "🏹" },
  flame_bow:     { id: "flame_bow",     name: "화염의 활",              atk: 220, cost: 1200, icon: "🔥" },
  dragon_bow:    { id: "dragon_bow",    name: "드래곤 슬레이어 활",     atk: 380, cost: 3000, icon: "🐉" },
  celestial_bow: { id: "celestial_bow", name: "천공의 원토리아 활",     atk: 620, cost: 7500, icon: "⚡" }
};

export const ARMORS = {
  leather_vest: { id: "leather_vest", name: "가죽 갑옷",       def: 10,  hp: 0,    cost: 0,    icon: "🧥" },
  knight_plate: { id: "knight_plate", name: "기사단 판금갑옷", def: 35,  hp: 350,  cost: 600,  icon: "🛡️" },
  dragon_scale: { id: "dragon_scale", name: "드래곤 비늘갑옷", def: 75,  hp: 900,  cost: 2200, icon: "🐉" },
  aegis_armor:  { id: "aegis_armor",  name: "이지스 성갑",     def: 140, hp: 1800, cost: 5500, icon: "👑" }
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
    name: "좀비 워커", hp: 260, exp: 110, gold: 65, gp: 10, dmg: 24, size: 50, fallback: "🧟",
    path: `${ASSET_BASE}monsters/zombie1/animation/`, pad: 0, start: 1,
    anims: { idle: { prefix: "Idle", frames: 4 }, walk: { prefix: "Walk", frames: 6 }, hit: { prefix: "Hurt", frames: 5 }, death: { prefix: "Dead", frames: 8 } }
  },
  pirate: {
    name: "해적 약탈자", hp: 320, exp: 145, gold: 85, gp: 14, dmg: 30, size: 52, fallback: "🏴‍☠️",
    path: `${ASSET_BASE}monsters/pirate/`, pad: 3, start: 0,
    anims: { idle: { prefix: "1_entity_000_IDLE_", frames: 6 }, walk: { prefix: "1_entity_000_WALK_", frames: 6 }, hit: { prefix: "1_entity_000_HURT_", frames: 6 }, death: { prefix: "1_entity_000_DIE_", frames: 6 } }
  },
  orc: {
    name: "오크 전사", hp: 420, exp: 190, gold: 110, gp: 18, dmg: 38, size: 62, fallback: "👹",
    path: `${ASSET_BASE}monsters/orc/`, pad: 3, start: 0,
    anims: { idle: { prefix: "ORK_01_IDLE_", frames: 6 }, walk: { prefix: "ORK_01_WALK_", frames: 6 }, hit: { prefix: "ORK_01_HURT_", frames: 6 }, death: { prefix: "ORK_01_DIE_", frames: 6 } }
  },
  orc2: {
    name: "오크 대장", hp: 580, exp: 260, gold: 155, gp: 24, dmg: 48, size: 64, fallback: "🪓",
    path: `${ASSET_BASE}monsters/orc2/`, pad: 3, start: 0,
    anims: { idle: { prefix: "ORK_02_IDLE_", frames: 6 }, walk: { prefix: "ORK_02_WALK_", frames: 6 }, hit: { prefix: "ORK_02_HURT_", frames: 6 }, death: { prefix: "ORK_02_DIE_", frames: 6 } }
  },
  troll: {
    name: "숲의 트롤", hp: 780, exp: 360, gold: 220, gp: 35, dmg: 60, size: 70, fallback: "🧌",
    path: `${ASSET_BASE}troll/PNG/Animation/Troll1/`, pad: 3, start: 0,
    anims: { idle: { prefix: "Idle_", frames: 10 }, walk: { prefix: "Walk_", frames: 10 }, hit: { prefix: "Hurt_", frames: 10 }, death: { prefix: "Dead_", frames: 10 } }
  },
  dragon: {
    name: "드래곤", hp: 1150, exp: 560, gold: 340, gp: 55, dmg: 76, isBoss: true, size: 72, fallback: "🐉",
    path: `${ASSET_BASE}monsters/dragon/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle", frames: 6 }, walk: { prefix: "fly", frames: 6 }, hit: { prefix: "attak", frames: 3 }, death: { prefix: "idle", frames: 6 } }
  },
  barkan: {
    name: "바르칸 (레이드 보스)", hp: 1650, exp: 840, gold: 520, gp: 85, dmg: 92, isBoss: true, size: 80, fallback: "😈",
    path: `${ASSET_BASE}monsters/barkan/`, pad: 3, start: 0,
    anims: { idle: { prefix: "idle_", frames: 6 }, walk: { prefix: "walk_", frames: 6 }, hit: { prefix: "hit_", frames: 3 }, death: { prefix: "death_", frames: 6 } }
  }
};

const MONSTER_KEYS = ["zombie1", "pirate", "orc", "orc2", "troll", "dragon", "barkan"];

// ============================================================
// Web Audio Combat Sound Engine
// ============================================================
let audioCtx = null;
let soundOn = localStorage.getItem("onetoria_wm_sound") !== "off";
function playTone(freq, dur = 0.08, type = "sine", vol = 0.12, delay = 0, slideTo = null) {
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
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(audioCtx.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

const SFX = {
  bow:       () => playTone(520, 0.07, "triangle", 0.11, 0, 210),
  lightning: () => { playTone(980, 0.06, "sawtooth", 0.12, 0, 260); playTone(740, 0.09, "square", 0.09, 0.05, 140); },
  ice:       () => { playTone(1180, 0.11, "sine", 0.11, 0, 820); playTone(1520, 0.12, "triangle", 0.08, 0.04); },
  fire:      () => { playTone(190, 0.18, "sawtooth", 0.14, 0, 70); playTone(320, 0.14, "triangle", 0.1, 0.04, 120); },
  whirlwind: () => { [320, 440, 560, 420].forEach((f, i) => playTone(f, 0.07, "sine", 0.09, i * 0.04)); },
  meteor:    () => { playTone(140, 0.32, "sawtooth", 0.18, 0, 40); playTone(85, 0.35, "square", 0.14, 0.06, 32); },
  kill:      () => { [523, 659, 784].forEach((f, i) => playTone(f, 0.1, "triangle", 0.11, i * 0.05)); },
  chest:     () => { [523, 659, 784, 1046].forEach((f, i) => playTone(f, 0.12, "sine", 0.13, i * 0.06)); },
  levelup:   () => { [523, 659, 784, 1046, 1318].forEach((f, i) => playTone(f, 0.15, "triangle", 0.14, i * 0.07)); },
  heal:      () => { playTone(440, 0.1, "sine", 0.1, 0, 660); playTone(660, 0.12, "sine", 0.1, 0.08, 880); },
  beep:      () => playTone(920, 0.05, "sine", 0.07)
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

function randNearby(lat, lng, minM = 28, maxM = 170) {
  const a = Math.random() * Math.PI * 2;
  const r = minM + Math.random() * (maxM - minM);
  return {
    lat: lat + (Math.cos(a) * r) / 111320,
    lng: lng + (Math.sin(a) * r) / (111320 * Math.cos((lat * Math.PI) / 180))
  };
}

export function initWorldmapRPG() {
  let startLat = 20.9808, startLng = 105.7745;
  const map = L.map("realMap", { zoomControl: false, attributionControl: false }).setView([startLat, startLng], 17);
  const googleStreet = L.tileLayer("https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}", { subdomains: "0123", maxZoom: 20 });
  const googleSat    = L.tileLayer("https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}", { subdomains: "0123", maxZoom: 20 });
  let isSat = false;
  googleStreet.addTo(map);

  const state = {
    authenticated: false,
    gpBalance: 0,
    dailyGpEarned: 0,
    dailyGpCap: 5000,
    openmmo: { linked: false, characterName: "", level: 1, atkBonus: 0, hpBonus: 0 },
    player: {
      lat: startLat, lng: startLng,
      char_name: "ONETORIA", rpg_level: 1, rpg_exp: 0,
      hp: 1000, max_hp: 1000, mp: 1000, max_mp: 1000,
      base_atk: 200, base_def: 15, gold: 500,
      equipped_weapon: "iron_bow", equipped_armor: "leather_vest",
      owned_gear: ["iron_bow", "leather_vest"],
      inventory: { seeds: 5, mines: 2, harbors: 1, heals: 10, stones: 30 },
      total_kills: 0, total_chests: 0, speedKmh: 0, anim: "idle", animUntil: 0
    },
    structures: [], // Persistent DB structures: { id, struct_type, lat, lng, last_harvest_at, marker }
    monsters: [],
    chests: []
  };

  let playerMarker = null;
  let animTick = 0;
  let skillCdUntil = {};
  let gpsWatchId = null;
  let detectorOn = false;
  let dirtySave = false;

  const $ = (id) => document.getElementById(id);
  const banner = (msg) => { $("topBanner").textContent = msg; };

  function totalAtk() {
    const w = WEAPONS[state.player.equipped_weapon]?.atk || 0;
    return state.player.base_atk + w + (state.openmmo.atkBonus || 0);
  }
  function totalDef() {
    return state.player.base_def + (ARMORS[state.player.equipped_armor]?.def || 0);
  }
  function totalMaxHp() {
    return state.player.max_hp + (ARMORS[state.player.equipped_armor]?.hp || 0) + (state.openmmo.hpBonus || 0);
  }
  function nextExpNeed() {
    return Math.round(1000 * Math.pow(1.35, state.player.rpg_level - 1));
  }

  function floatText(lat, lng, text, color = "#fde047") {
    const pt = map.latLngToContainerPoint([lat, lng]);
    const el = document.createElement("div");
    el.className = "float-txt";
    el.style.left = `${pt.x}px`;
    el.style.top = `${pt.y - 24}px`;
    el.style.color = color;
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 950);
  }

  function makeSpriteIcon(id, label, cfg, animName, plateCls = "", hpPct = null) {
    const url = frameUrl(cfg, animName, animTick);
    const hpHtml = hpPct !== null ? `<div class="wm-hp-bar"><div class="wm-hp-fill" style="width:${Math.max(0, hpPct)}%"></div></div>` : "";
    return L.divIcon({
      className: "",
      iconSize: [cfg.size + 16, cfg.size + 26],
      iconAnchor: [(cfg.size + 16) / 2, (cfg.size + 26) / 2],
      html: `
        <div class="wm-marker">
          ${hpHtml}
          <img id="spr_${id}" class="wm-sprite-img" src="${url}" width="${cfg.size}" height="${cfg.size}"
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

  function updateHUD() {
    const p = state.player;
    const mHp = totalMaxHp();
    const nExp = nextExpNeed();
    $("hudLv").textContent = `LV.${p.rpg_level}`;
    $("hudGold").textContent = `🪙 ${Number(p.gold).toLocaleString()}`;
    $("hudStone").textContent = `💎 ${p.inventory.stones || 0}`;
    $("hpBar").style.width = `${Math.max(0, (p.hp / mHp) * 100)}%`;
    $("mpBar").style.width = `${Math.max(0, (p.mp / p.max_mp) * 100)}%`;
    $("expBar").style.width = `${Math.min(100, (p.rpg_exp / nExp) * 100)}%`;
    $("hpTxt").textContent = `${Math.max(0, p.hp)}/${mHp}`;
    $("mpTxt").textContent = `${Math.max(0, p.mp)}/${p.max_mp}`;
    $("expTxt").textContent = `${p.rpg_exp}/${nExp}`;
    $("hudAtk").textContent = `⚔️${totalAtk()} 🛡️${totalDef()}`;
    $("hudSpd").textContent = `SPD ${p.speedKmh.toFixed(1)} km/h`;

    $("myGpVal").textContent = state.authenticated ? Number(state.gpBalance).toLocaleString() : "로그인 필요";
    $("dailyGpVal").textContent = `${Number(state.dailyGpEarned).toLocaleString()}/${Number(state.dailyGpCap).toLocaleString()}`;

    $("cntSeed").textContent = p.inventory.seeds || 0;
    $("cntMine").textContent = p.inventory.mines || 0;
    $("cntHeal").textContent = p.inventory.heals || 0;
    $("cntStone").textContent = p.inventory.stones || 0;
    $("soundBtn").textContent = soundOn ? "🔊" : "🔇";
  }

  function renderPlayer() {
    const p = state.player;
    const label = state.openmmo.linked ? `⚔️ ${state.openmmo.characterName}` : p.char_name;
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
    s.marker.on("click", (ev) => {
      L.DomEvent.stopPropagation(ev);
      harvestStructure(s);
    });
  }

  function spawnMonster() {
    const key = MONSTER_KEYS[Math.floor(Math.random() * MONSTER_KEYS.length)];
    const cfg = SPRITES[key];
    const pos = randNearby(state.player.lat, state.player.lng, 25, 180);
    const id = `m_${Math.random().toString(36).slice(2, 8)}`;
    const m = {
      id, key, cfg, name: cfg.name,
      hp: cfg.hp, maxHp: cfg.hp, exp: cfg.exp, gold: cfg.gold, gp: cfg.gp, dmg: cfg.dmg,
      lat: pos.lat, lng: pos.lng, anim: "idle", animUntil: 0, dead: false
    };
    m.marker = L.marker([m.lat, m.lng], {
      icon: makeSpriteIcon(id, cfg.name, cfg, "idle", cfg.isBoss ? "boss" : "", 100)
    }).addTo(map);
    m.marker.on("click", (ev) => {
      L.DomEvent.stopPropagation(ev);
      attackMonster(m, totalAtk(), "🏹", "#fde047", "bow");
    });
    state.monsters.push(m);
  }

  function spawnChest() {
    const pos = randNearby(state.player.lat, state.player.lng, 30, 165);
    const c = { id: Math.random().toString(36).slice(2, 8), lat: pos.lat, lng: pos.lng };
    c.marker = L.marker([c.lat, c.lng], { icon: makeObjIcon("🎁", "보물상자") }).addTo(map);
    c.marker.on("click", (ev) => {
      L.DomEvent.stopPropagation(ev);
      movePlayerTo(c.lat, c.lng);
    });
    state.chests.push(c);
  }

  function spawnField() {
    state.monsters.forEach((m) => m.marker && map.removeLayer(m.marker));
    state.chests.forEach((c) => c.marker && map.removeLayer(c.marker));
    state.monsters = [];
    state.chests = [];
    for (let i = 0; i < 9; i++) spawnMonster();
    for (let i = 0; i < 4; i++) spawnChest();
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

  async function saveToServer() {
    if (!state.authenticated || !supabase || !isConfigured || !dirtySave) return;
    dirtySave = false;
    const p = state.player;
    await supabase.rpc("worldmap_save_state", {
      p_state: {
        char_name: p.char_name,
        rpg_level: p.rpg_level,
        rpg_exp: p.rpg_exp,
        hp: p.hp,
        max_hp: p.max_hp,
        mp: p.mp,
        max_mp: p.max_mp,
        base_atk: p.base_atk,
        base_def: p.base_def,
        gold: p.gold,
        equipped_weapon: p.equipped_weapon,
        equipped_armor: p.equipped_armor,
        owned_gear: p.owned_gear,
        inventory: p.inventory,
        last_lat: p.lat,
        last_lng: p.lng,
        total_kills: p.total_kills,
        total_chests: p.total_chests
      }
    });
  }

  function animateArrow(toLat, toLng, color = "#fde047") {
    const line = L.polyline([[state.player.lat, state.player.lng], [toLat, toLng]], { color, weight: 3, dashArray: "6,6", opacity: 0.9 }).addTo(map);
    setTimeout(() => map.removeLayer(line), 220);
  }

  async function attackMonster(m, dmg, emoji, color, sfxName = "bow") {
    if (!m || m.dead) return;
    if (SFX[sfxName]) SFX[sfxName]();
    state.player.anim = "attack";
    state.player.animUntil = Date.now() + 500;
    animateArrow(m.lat, m.lng, color);

    const crit = Math.random() < 0.22;
    const finalDmg = Math.round(dmg * (crit ? 1.5 : 1));
    m.hp -= finalDmg;
    m.anim = "hit";
    m.animUntil = Date.now() + 450;
    floatText(m.lat, m.lng, `${crit ? "CRIT " : ""}-${finalDmg}`, crit ? "#f43f5e" : color);

    if (m.hp <= 0) {
      m.dead = true;
      m.anim = "death";
      SFX.kill();
      const p = state.player;
      p.gold += m.gold;
      p.rpg_exp += m.exp;
      p.total_kills++;
      while (p.rpg_exp >= nextExpNeed()) {
        p.rpg_exp -= nextExpNeed();
        p.rpg_level++;
        p.max_hp += 120;
        p.max_mp += 80;
        p.base_atk += 22;
        p.base_def += 4;
        p.hp = totalMaxHp();
        p.mp = p.max_mp;
        SFX.levelup();
        floatText(p.lat, p.lng, `LEVEL UP! Lv.${p.rpg_level}`, "#38bdf8");
      }
      dirtySave = true;
      const gp = await claimGp(`KILL_${m.key.toUpperCase()}`, m.gp, `${m.name} 처치`);
      floatText(m.lat, m.lng, `+${m.gold}G${gp ? ` · +${gp} GP` : ""}`, "#4ade80");
      banner(`${emoji} ${m.name} 처치! +${m.gold}G${gp ? ` · +${gp} GP 즉시 적립!` : ""}`);
      setTimeout(() => {
        if (m.marker) map.removeLayer(m.marker);
        state.monsters = state.monsters.filter((x) => x !== m);
        spawnMonster();
      }, 650);
    } else {
      m.marker.setIcon(makeSpriteIcon(m.id, m.name, m.cfg, "hit", m.cfg.isBoss ? "boss" : "", (m.hp / m.maxHp) * 100));
      const taken = Math.max(4, m.dmg - totalDef());
      state.player.hp = Math.max(0, state.player.hp - taken);
      if (state.player.hp <= 0) {
        state.player.hp = totalMaxHp();
        banner("💀 HP 소진! 자동 부활했습니다 (포션으로 회복하세요)");
      }
      dirtySave = true;
    }
    updateHUD();
  }

  function castMagic(kind) {
    const atk = totalAtk();
    const defs = {
      lightning: { mp: 15, dmg: atk * 1.45, range: 160, cd: 2000, aoe: false, color: "#facc15", emoji: "⚡" },
      ice:       { mp: 20, dmg: atk * 1.65, range: 175, cd: 3000, aoe: false, color: "#38bdf8", emoji: "❄️" },
      fire:      { mp: 30, dmg: atk * 2.15, range: 180, cd: 4000, aoe: false, color: "#f97316", emoji: "🔥" },
      whirlwind: { mp: 35, dmg: atk * 1.75, range: 200, cd: 5000, aoe: true,  color: "#10b981", emoji: "🌪️" },
      meteor:    { mp: 55, dmg: atk * 3.1,  range: 250, cd: 8000, aoe: true,  color: "#f43f5e", emoji: "☄️" }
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
    const ring = L.circle([state.player.lat, state.player.lng], { radius: sk.range, color: sk.color, fillOpacity: 0.15, weight: 2 }).addTo(map);
    setTimeout(() => map.removeLayer(ring), 450);

    (sk.aoe ? targets : [targets[0]]).forEach((m) => attackMonster(m, sk.dmg, sk.emoji, sk.color, kind));
    dirtySave = true;
    updateHUD();
  }

  function shootNearest() {
    const m = state.monsters
      .filter((x) => !x.dead)
      .sort((a, b) => distMeters(state.player.lat, state.player.lng, a.lat, a.lng) - distMeters(state.player.lat, state.player.lng, b.lat, b.lng))[0];
    if (m) attackMonster(m, totalAtk(), "🏹", "#fde047", "bow");
  }

  async function placeStructure(type) {
    const invKey = type === "TREE" ? "seeds" : type === "MINE" ? "mines" : "harbors";
    const label = type === "TREE" ? "🌳 돈나무" : type === "MINE" ? "⛏️ 금광" : "⚓ 항구";
    if ((state.player.inventory[invKey] || 0) <= 0) {
      banner(`${label} 설치권이 부족합니다! 상점(🛍️)에서 구매하세요.`);
      return;
    }
    if (!state.authenticated) {
      banner("🔒 영구 시설 설치 및 GP 수확은 로그인 후 이용할 수 있습니다.");
      return;
    }
    const { data } = await supabase.rpc("worldmap_place_structure", { p_type: type, p_lat: state.player.lat, p_lng: state.player.lng });
    if (!data?.ok) { banner(`⚠️ ${data?.error || "설치 실패"}`); return; }
    state.player.inventory[invKey]--;
    dirtySave = true;
    const s = data.structure;
    state.structures.unshift(s);
    renderStructureMarker(s);
    SFX.chest();
    banner(`${label} 영구 설치 완료! 클릭해서 골드와 GP를 수확하세요.`);
    updateHUD();
    saveToServer();
  }

  async function harvestStructure(s) {
    if (!state.authenticated) { banner("🔒 로그인 후 수확할 수 있습니다."); return; }
    const { data } = await supabase.rpc("worldmap_harvest_structure", { p_struct_id: s.id });
    if (!data?.ok) {
      banner(data?.error === "COOLDOWN" ? `⏳ ${data.waitSec}초 후 다시 수확할 수 있습니다.` : `⚠️ ${data?.error || "수확 오류"}`);
      return;
    }
    state.player.gold += Number(data.goldEarned || 0);
    state.gpBalance = Number(data.gpBalance ?? state.gpBalance);
    SFX.chest();
    floatText(s.lat, s.lng, `+${data.goldEarned}G · +${data.gpGranted} GP`, "#4ade80");
    banner(`✨ ${s.struct_type} 수확 완료! +${data.goldEarned}G · +${data.gpGranted} GP 적립!`);
    updateHUD();
  }

  async function checkChests() {
    for (const c of [...state.chests]) {
      if (distMeters(state.player.lat, state.player.lng, c.lat, c.lng) > 40) continue;
      map.removeLayer(c.marker);
      state.chests = state.chests.filter((x) => x !== c);
      const g = 140 + Math.floor(Math.random() * 140);
      const gpAmt = 25 + Math.floor(Math.random() * 30);
      state.player.gold += g;
      state.player.total_chests++;
      dirtySave = true;
      SFX.chest();
      const gp = await claimGp("TREASURE_CHEST", gpAmt, "보물상자 개봉");
      floatText(c.lat, c.lng, `🎁 +${g}G${gp ? ` · +${gp} GP` : ""}`, "#fde047");
      banner(`🎁 보물상자 발견! +${g}G${gp ? ` · +${gp} GP 즉시 적립!` : ""}`);
      spawnChest();
      updateHUD();
    }
  }

  function movePlayerTo(lat, lng) {
    state.player.lat = lat;
    state.player.lng = lng;
    state.player.anim = "walk";
    state.player.animUntil = Date.now() + 600;
    state.player.mp = Math.min(state.player.max_mp, state.player.mp + 15);
    dirtySave = true;
    renderPlayer();
    checkChests();
    updateHUD();
  }

  // Render Inventory / Gear / My Structures Modal
  function renderGearModal() {
    const p = state.player;
    $("gearSummary").innerHTML = `
      <strong>${state.openmmo.linked ? `⚔️ ${state.openmmo.characterName} (OpenMMO Lv.${state.openmmo.level} 연동)` : p.char_name}</strong><br>
      RPG Lv.${p.rpg_level} · 총 처치 ${p.total_kills}마리 · 보물상자 ${p.total_chests}개 · 공격력 <strong>${totalAtk()}</strong> · 방어력 <strong>${totalDef()}</strong>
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
          return `<div class="gear-row"><span>${ic}</span><button class="m-mini" data-harv="${s.id}">이동 &amp; 수확</button></div>`;
        }).join("")
      : `<div style="font-size:0.78rem; color:#94a3b8;">설치된 영구 시설이 없습니다. 하단 🌳/⛏️ 버튼으로 지도에 설치해 보세요!</div>`;
  }

  // Main Animation + Patrol + Detector Loop (6 FPS)
  setInterval(() => {
    animTick++;
    const now = Date.now();
    if (state.player.anim !== "idle" && now > state.player.animUntil) state.player.anim = "idle";
    const pImg = $("spr_player");
    if (pImg && pImg.style.display !== "none") pImg.src = frameUrl(SPRITES.player, state.player.anim, animTick);

    for (const m of state.monsters) {
      if (!m.dead && m.anim !== "idle" && now > m.animUntil) m.anim = "idle";
      const img = $(`spr_${m.id}`);
      if (img && img.style.display !== "none") img.src = frameUrl(m.cfg, m.anim, animTick);
      if (!m.dead && animTick % 6 === 0) {
        m.lat += (Math.random() - 0.5) * 0.00008;
        m.lng += (Math.random() - 0.5) * 0.00008;
        m.marker.setLatLng([m.lat, m.lng]);
      }
    }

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
      banner(`🧭 보물 탐지기 작동 중: 가장 가까운 보물상자까지 ${d}m!`);
    }
  }, 160);

  // Auto-save every 8s
  setInterval(saveToServer, 8000);

  // Load Persistent State from Supabase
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
        base_def: Number(dp.base_def || 15),
        gold: Number(dp.gold || 500),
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
        map.setView([dp.last_lat, dp.last_lng], 17);
      }

      state.structures = Array.isArray(data.structures) ? data.structures : [];
      state.structures.forEach(renderStructureMarker);
      banner(state.openmmo.linked
        ? `⚔️ OpenMMO [${state.openmmo.characterName} Lv.${state.openmmo.level}] 연동 완료! 상시 RPG GP 자동 적립 활성화`
        : `🗺️ 상시 RPG 접속 완료! 사냥·보물·돈나무·금광으로 GP가 실시간 적립됩니다.`);
    } else {
      banner("🗺️ 체험 모드 — 로그인하면 캐릭터·시설 영구 저장 및 사냥 시 실시간 GP 적립!");
    }
    renderPlayer();
    spawnField();
    updateHUD();
  }

  // Event Bindings
  map.on("click", (e) => movePlayerTo(e.latlng.lat, e.latlng.lng));
  window.addEventListener("keydown", (e) => {
    const step = 0.00018;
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
    state.player.hp = Math.min(totalMaxHp(), state.player.hp + 500);
    SFX.heal();
    floatText(state.player.lat, state.player.lng, "+500 HP", "#4ade80");
    dirtySave = true; updateHUD();
  });
  $("slotStone").addEventListener("click", () => {
    if ((state.player.inventory.stones || 0) <= 0) { banner("💎 Magic Stone 부족! 상점(🛍️)에서 구매하세요."); return; }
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
    banner(isSat ? "🛰️ 위성 지도 모드" : "🗺️ 일반 도로 지도 모드");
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
    banner("📡 실제 GPS 연결 중...");
    let first = true;
    gpsWatchId = navigator.geolocation.watchPosition(
      (pos) => {
        state.player.speedKmh = Math.max(0, (pos.coords.speed || 0) * 3.6);
        movePlayerTo(pos.coords.latitude, pos.coords.longitude);
        map.setView([pos.coords.latitude, pos.coords.longitude], 17);
        if (first) { first = false; spawnField(); }
      },
      () => { $("gpsBtn").classList.remove("active"); banner("📍 GPS 거부됨 — 터치로 이동하세요"); },
      { enableHighAccuracy: true }
    );
  });

  // Modals: Gear/Inventory & Shop
  $("openGearBtn").addEventListener("click", () => { renderGearModal(); $("gearModal").classList.add("open"); });
  $("closeGearBtn").addEventListener("click", () => $("gearModal").classList.remove("open"));
  $("openShopBtn").addEventListener("click", () => { $("shopGoldVal").textContent = `${state.player.gold.toLocaleString()} G`; $("shopModal").classList.add("open"); });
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
      if (s) { $("gearModal").classList.remove("open"); map.setView([s.lat, s.lng], 17); harvestStructure(s); }
    }
  });

  $("buyPotionsBtn").addEventListener("click", () => {
    if (state.player.gold < 120) { banner("골드 부족 (120 G 필요)"); return; }
    state.player.gold -= 120;
    state.player.inventory.heals = (state.player.inventory.heals || 0) + 5;
    state.player.inventory.stones = (state.player.inventory.stones || 0) + 10;
    dirtySave = true; SFX.chest(); $("shopGoldVal").textContent = `${state.player.gold.toLocaleString()} G`; updateHUD(); saveToServer();
  });
  $("buyStructBtn").addEventListener("click", () => {
    if (state.player.gold < 300) { banner("골드 부족 (300 G 필요)"); return; }
    state.player.gold -= 300;
    state.player.inventory.seeds = (state.player.inventory.seeds || 0) + 2;
    state.player.inventory.mines = (state.player.inventory.mines || 0) + 1;
    dirtySave = true; SFX.chest(); $("shopGoldVal").textContent = `${state.player.gold.toLocaleString()} G`; updateHUD(); saveToServer();
  });
  $("placeHarborBtn").addEventListener("click", () => {
    $("shopModal").classList.remove("open");
    placeStructure("HARBOR");
  });

  loadPersistentState();
}
