// ============================================================================
// ONETORIA MyWorld — [방탈출형 12층 화염 던전] 용의 둥지와 불의 무기 제작소
// 위치: 인도네시아 브로모 화산 (Mount Bromo, East Java · -7.9425, 112.9530)
// 독립 실내 던전 모드 (mode: "dragon_lair_interior") · 필드 스탯/스킬/장비 완전 동기화
// ============================================================================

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

// 12층 설계 데이터 (3개 구역 · 6종 방탈출 퍼즐 · T1~T12 불속성 몬스터)
const FLOOR_CONFIGS = [
  null, // 0F = 베이스캠프
  { floor: 1,  zone: 1, zoneName: "제1구역: 식어버린 재의 회랑", title: "1F · 재의 입구 회랑",       tier: 1,  mobName: "불씨 슬라임",       mobCount: 4, eggDrops: ["purple"],         puzzle: "brazier",  puzzleName: "꺼진 화로의 암호",        bg: ["#1c1917", "#292524"], accent: "#a855f7", gateImg: "gate_zone1.png", isDragon: false, baseSpriteIdx: 0 },
  { floor: 2,  zone: 1, zoneName: "제1구역: 식어버린 재의 회랑", title: "2F · 잠든 화로의 방",       tier: 2,  mobName: "화염 고블린",       mobCount: 4, eggDrops: ["purple","indigo"], puzzle: "brazier",  puzzleName: "꺼진 화로의 암호",        bg: ["#1e1b2e", "#2b1d2e"], accent: "#6366f1", gateImg: "gate_zone1.png", isDragon: false, baseSpriteIdx: 1 },
  { floor: 3,  zone: 1, zoneName: "제1구역: 식어버린 재의 회랑", title: "3F · 증기 배관 통로",       tier: 3,  mobName: "화염 임프",         mobCount: 5, eggDrops: ["indigo","blue"],   puzzle: "steam",    puzzleName: "수증기 파이프 연결",      bg: ["#17202a", "#1e293b"], accent: "#38bdf8", gateImg: "gate_zone1.png", isDragon: false, baseSpriteIdx: 2 },
  { floor: 4,  zone: 1, zoneName: "제1구역: 식어버린 재의 회랑", title: "4F · 냉각 증기실",          tier: 4,  mobName: "잿빛 화염박쥐",     mobCount: 5, eggDrops: ["blue"],           puzzle: "steam",    puzzleName: "수증기 파이프 연결",      bg: ["#132330", "#1e293b"], accent: "#0ea5e9", gateImg: "gate_zone1.png", isDragon: false, baseSpriteIdx: 3 },
  { floor: 5,  zone: 1, zoneName: "제1구역: 식어버린 재의 회랑", title: "5F · 회랑의 수호자실",      tier: 5,  mobName: "재의 하운드",       mobCount: 4, eggDrops: ["blue"],           puzzle: "steam",    puzzleName: "수증기 파이프 연결",      bg: ["#1f1722", "#2d1a28"], accent: "#38bdf8", gateImg: "gate_zone1.png", isDragon: false, baseSpriteIdx: 4, isZoneBoss: true },
  { floor: 6,  zone: 2, zoneName: "제2구역: 유황과 녹빛 불꽃의 용광로", title: "6F · 유황 침전 용광로", tier: 6,  mobName: "마그마 골렘",       mobCount: 4, eggDrops: ["green"],          puzzle: "scale",    puzzleName: "부식산과 용암 저울",      bg: ["#132219", "#1d3123"], accent: "#22c55e", gateImg: "gate_zone2.png", isDragon: false, baseSpriteIdx: 5 },
  { floor: 7,  zone: 2, zoneName: "제2구역: 유황과 녹빛 불꽃의 용광로", title: "7F · 녹염 부식 저장고", tier: 7,  mobName: "유황 오크 전사",    mobCount: 5, eggDrops: ["green"],          puzzle: "scale",    puzzleName: "부식산과 용암 저울",      bg: ["#162518", "#24341e"], accent: "#4ade80", gateImg: "gate_zone2.png", isDragon: false, baseSpriteIdx: 6 },
  { floor: 8,  zone: 2, zoneName: "제2구역: 유황과 녹빛 불꽃의 용광로", title: "8F · 천칭의 화염관",    tier: 8,  mobName: "화염 리자드맨",     mobCount: 5, eggDrops: ["green"],          puzzle: "scale",    puzzleName: "부식산과 용암 저울",      bg: ["#1b2615", "#2c3419"], accent: "#84cc16", gateImg: "gate_zone2.png", isDragon: false, baseSpriteIdx: 7 },
  { floor: 9,  zone: 2, zoneName: "제2구역: 유황과 녹빛 불꽃의 용광로", title: "9F · 황금빛 굴절의 회랑", tier: 9, mobName: "녹염 와이번",       mobCount: 4, eggDrops: ["yellow"],         puzzle: "prism",    puzzleName: "빛의 굴절 프리즘",        bg: ["#241f0e", "#352a12"], accent: "#eab308", gateImg: "gate_zone2.png", isDragon: true,  baseSpriteIdx: 8 },
  { floor: 10, zone: 2, zoneName: "제2구역: 유황과 녹빛 불꽃의 용광로", title: "10F · 용광로 군주의 방", tier: 10, mobName: "헬하운드 로드",     mobCount: 4, eggDrops: ["yellow"],         puzzle: "prism",    puzzleName: "빛의 굴절 프리즘",        bg: ["#2a1c0c", "#3b230f"], accent: "#facc15", gateImg: "gate_zone2.png", isDragon: false, baseSpriteIdx: 9, isZoneBoss: true },
  { floor: 11, zone: 3, zoneName: "제3구역: 심연의 용왕 둥지",   title: "11F · 용암 심연의 다리",    tier: 11, mobName: "이그니스 와이번",   mobCount: 3, eggDrops: ["orange"],         puzzle: "lava",     puzzleName: "용암 수위 조절과 징검다리", bg: ["#2b1109", "#431407"], accent: "#f97316", gateImg: "gate_zone3.png", isDragon: true,  baseSpriteIdx: 10, isZoneBoss: true },
  { floor: 12, zone: 3, zoneName: "제3구역: 심연의 용왕 둥지",   title: "12F · 고대 화염룡의 둥지",  tier: 12, mobName: "고대 화염룡의 분신", mobCount: 1, eggDrops: ["red"],            puzzle: "heartbeat", puzzleName: "심장 박동 동기화 봉인",   bg: ["#260707", "#450a0a"], accent: "#ef4444", gateImg: "gate_zone3.png", isDragon: true,  baseSpriteIdx: 11, isFinalBoss: true }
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
    vargas: loadImg(`${SPRITE_BASE}npc_vargas.png`),
    kain: loadImg(`${SPRITE_BASE}npc_kain.png`),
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
    return dl;
  }

  // Indoor runtime state
  const ROOM_W = 1100;
  const ROOM_H = 680;
  let currentFloor = 0; // 0 = Basecamp, 1..12 = Puzzle/Combat Floors
  let playerPos = { x: ROOM_W / 2, y: ROOM_H - 130, tx: null, ty: null, facing: 1, anim: "idle", attackUntil: 0, hurtUntil: 0 };
  let monsters = [];
  let cluesCollected = 0;
  let cluesRequired = 2;
  let puzzleSolved = false;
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
            <small>12F 방탈출 화염 던전 (T1~T12)</small>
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
            <div class="dl-stat-pill" title="보유 마정석">
              <img src="${SPRITE_BASE}magic_stone.png" alt="마정석" />
              <span>마정석 <b id="dlStoneCnt">0</b></span>
            </div>
            <button type="button" class="dl-btn dl-btn-gold" id="dlBtnVargas">🧙‍♂️ 바르가스</button>
            <button type="button" class="dl-btn dl-btn-cyan" id="dlBtnKain">⚒️ 카인 대장간</button>
            <button type="button" class="dl-btn" id="dlBtnBasecamp">🏕️ 입구 귀환</button>
            <button type="button" class="dl-btn dl-btn-exit" id="dlBtnExit">야외로 나가기</button>
          </div>
        </div>

        <div class="dl-egg-tray" id="dlEggTray"></div>

        <div class="dl-boss-bar" id="dlBossBar" style="display:none;">
          <div class="dl-boss-head">
            <span id="dlBossName">보스</span>
            <span id="dlBossHpTxt">0 / 0</span>
          </div>
          <div class="dl-boss-track"><div class="dl-boss-fill" id="dlBossFill"></div></div>
        </div>

        <div class="dl-side-panel">
          <div class="dl-side-title"><span>🔥 층 이동 (1~12F)</span><span id="dlUnlockedLbl">1/12F</span></div>
          <div class="dl-floor-grid" id="dlFloorGrid"></div>
          <div class="dl-mission-box" id="dlMissionBox"></div>
          <button type="button" class="dl-btn dl-btn-gold" id="dlActionBtn" style="width:100%;">🔥 퍼즐 장치 작동</button>
        </div>

        <div class="dl-hint-bar" id="dlHintBar">클릭 또는 WASD로 이동 · 1~5 스킬 사용 · 몬스터 처치 후 방탈출 퍼즐을 풀어 상층으로!</div>
      `;
      document.body.appendChild(stage);

      stage.querySelector("#dlBtnVargas").addEventListener("click", () => openVargasModal());
      stage.querySelector("#dlBtnKain").addEventListener("click", () => openKainModal());
      stage.querySelector("#dlBtnBasecamp").addEventListener("click", () => loadFloor(0));
      stage.querySelector("#dlBtnExit").addEventListener("click", () => exitLair());
      stage.querySelector("#dlActionBtn").addEventListener("click", () => handleContextualAction());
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
          <strong style="color:#fde047;font-size:15px;">인도네시아 브로모 화산 · 방탈출형 12층 화염 던전</strong>
          <p class="dl-npc-quote">
            1~12층의 불속성 몬스터(T1~T12)를 처치하고 방탈출 퍼즐을 풀어 <b>7가지 무지개 용의 알</b>을 모으세요.<br/>
            입구의 <b>알 감정사 바르가스</b>에게 [용의 비늘]로 교환한 뒤, <b>마정석 상인 카인</b>에게서
            <b>화염의 룬랜스</b> 또는 <b>드래곤 슬레이어</b>를 제작해 최종 화염 결계를 돌파하세요!
          </p>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px;font-size:12px;">
        <div class="dl-mission-box"><b>최고 도달 층</b><br/>${dl.maxUnlockedFloor}F / 12F (클리어 ${dl.clearCount || 0}회 ${dl.bestRank ? `· 최고 ${dl.bestRank}` : ""})</div>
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
  function loadFloor(floorNum) {
    const dl = ensurePlayerLairState();
    if (floorNum > 0 && floorNum > dl.maxUnlockedFloor) {
      showBanner(`${floorNum}층은 아직 봉인되어 있습니다. 이전 층의 방탈출 퍼즐을 먼저 풀어주세요.`, 2600);
      return;
    }
    currentFloor = floorNum;
    playerPos = { x: ROOM_W / 2, y: ROOM_H - 125, tx: null, ty: null, facing: 1, anim: "idle", attackUntil: 0, hurtUntil: 0 };
    monsters = [];
    particles = [];
    floatTexts = [];
    fxRings = [];
    cluesCollected = 0;
    puzzleSolved = floorNum === 0 || dl.clearedFloors.includes(floorNum);

    if (floorNum > 0) {
      const cfg = FLOOR_CONFIGS[floorNum];
      const base = getFieldTierStats(MONSTER_TEMPLATES, cfg.tier);
      cluesRequired = cfg.isFinalBoss ? 1 : Math.min(3, cfg.mobCount);
      for (let i = 0; i < cfg.mobCount; i++) {
        const isBoss = Boolean(cfg.isFinalBoss || (cfg.isZoneBoss && i === 0));
        // 필드 몬스터 티어 시스템(T1~T12)의 HP·ATK·DEF 100% 동일 동기화 (보스만 HP 배율)
        const multHp = cfg.isFinalBoss ? 1.8 : isBoss ? 1.4 : 1.0;
        const angle = (Math.PI * 2 * i) / Math.max(1, cfg.mobCount);
        const mx = cfg.isFinalBoss ? ROOM_W / 2 : ROOM_W / 2 + Math.cos(angle) * (170 + (i % 2) * 85);
        const my = cfg.isFinalBoss ? 245 : 275 + Math.sin(angle) * 110;
        monsters.push({
          id: `dl_m_${floorNum}_${i}`,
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
      if (!dl.metVargas && floorNum === 1) {
        showBanner("💡 팁: 몬스터를 처치해 [단서]와 [용의 알]을 얻고 중앙 퍼즐 장치를 작동하세요!", 3600);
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
    unlockedEl.textContent = `${dl.maxUnlockedFloor}/12F`;

    if (currentFloor === 0) {
      codeEl.textContent = "입구";
      titleEl.textContent = "용의 둥지 · 브로모 화산 입구 (0F)";
      goalEl.textContent = "알 감정사 바르가스 · 마정석 상인 카인 · 최종 화염 결계";
      missionEl.innerHTML = `<b>🏕️ 베이스캠프</b><br/>좌측 바르가스에게 알을 비늘로 교환하고, 우측 카인에게서 불의 무기를 제작해 하단 [화염 결계]를 돌파하세요!`;
      actionBtn.textContent = "🔥 최종 화염 결계 돌파 시도";
      actionBtn.disabled = false;
      bossBar.style.display = "none";
    } else {
      const cfg = FLOOR_CONFIGS[currentFloor];
      const alive = monsters.filter((m) => !m.dead).length;
      codeEl.textContent = `${currentFloor}F`;
      titleEl.textContent = `${cfg.title} (T${cfg.tier})`;
      goalEl.textContent = `${cfg.zoneName} · ${cfg.puzzleName}`;
      missionEl.innerHTML = puzzleSolved
        ? `<b>✅ ${currentFloor}F 봉인 해제 완료!</b><br/>상단 게이트로 이동하거나 버튼을 눌러 ${currentFloor < 12 ? `${currentFloor + 1}층으로 진입` : "입구로 귀환"}하세요.`
        : `<b>🧩 ${cfg.puzzleName}</b><br/>남은 몬스터: ${alive}마리 · 단서: ${cluesCollected}/${cluesRequired}<br/>단서를 모아 중앙 퍼즐 장치를 작동하세요.`;
      if (puzzleSolved) {
        actionBtn.textContent = currentFloor < 12 ? `🚪 ${currentFloor + 1}층으로 이동` : "🌀 입구(0F) 귀환 포탈";
        actionBtn.disabled = false;
      } else {
        actionBtn.textContent = cluesCollected >= cluesRequired ? `🧩 [${cfg.puzzleName}] 풀기` : `🔒 단서 수집 필요 (${cluesCollected}/${cluesRequired})`;
        actionBtn.disabled = cluesCollected < cluesRequired;
      }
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

    // 1..12F Grid
    const grid = document.getElementById("dlFloorGrid");
    grid.innerHTML = "";
    for (let f = 1; f <= 12; f++) {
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
      if (currentFloor < 12) loadFloor(currentFloor + 1);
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
    if (floor < 12 && dl.maxUnlockedFloor < floor + 1) dl.maxUnlockedFloor = floor + 1;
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
    if (floor === 12) {
      showBanner(`🎉 12층 최상층 봉인 해제! 보물고 보너스 [${eggInfo?.name}] 획득 & 입구 귀환 포탈 개방!`, 4500);
    } else {
      showBanner(`🔓 ${floor}층 퍼즐 해제! 보너스 [${eggInfo?.name}] 획득 · ${floor + 1}층 개방!`, 3600);
    }
  }

  function openFloorPuzzle(cfg) {
    const f = cfg.floor;
    if (cfg.puzzle === "brazier") {
      // 1~2F: 꺼진 화로의 암호 — 열기로 떠오른 룬 순서 맞추기
      const pool = ["ᚺ", "ᚱ", "ᛟ", "ᚦ", "ᛉ", "ᛞ"];
      const len = f === 1 ? 3 : 4;
      const seq = [];
      for (let i = 0; i < len; i++) seq.push(pool[(f * 2 + i * 3 + Math.floor(Math.random() * 6)) % pool.length]);
      let input = [];
      const box = openModal(`
        <div class="dl-modal-head">
          <h3>🔥 ${f}F 퍼즐 · 꺼진 화로의 암호</h3>
          <button type="button" class="dl-close-btn" data-dl-close>✕</button>
        </div>
        <div class="dl-puzzle-box">
          <p style="margin:0 0 10px;font-size:13px;color:#fed7aa;">보라·남색 용의 알을 화로에 올리자 껍질에서 붉은 룬 문자가 떠올랐습니다.<br/>아래 열기 룬 순서대로 화로의 문양을 누르세요!</p>
          <div style="text-align:center;font-size:28px;letter-spacing:14px;color:#fde047;text-shadow:0 0 14px #f97316;padding:10px;background:rgba(249,115,22,0.14);border-radius:10px;">
            ${seq.join(" ")}
          </div>
          <div id="dlRuneProg" style="text-align:center;margin-top:8px;font-size:13px;color:#86efac;">입력: (0 / ${len})</div>
          <div class="dl-rune-row" id="dlRuneBtns"></div>
        </div>
      `);
      const btnsEl = box.querySelector("#dlRuneBtns");
      const shuffled = [...pool].sort(() => Math.random() - 0.5);
      shuffled.forEach((sym) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "dl-rune-btn";
        b.textContent = sym;
        b.addEventListener("click", () => {
          if (sym === seq[input.length]) {
            input.push(sym);
            playTone?.(440 + input.length * 80, 0.08, "triangle", 0.09);
            box.querySelector("#dlRuneProg").textContent = `입력: ${input.join(" ")} (${input.length} / ${len})`;
            if (input.length === len) onPuzzleCleared(f);
          } else {
            input = [];
            playTone?.(160, 0.14, "sawtooth", 0.08);
            box.querySelector("#dlRuneProg").textContent = "⚠️ 룬 순서가 틀렸습니다! 처음부터 다시 입력하세요.";
          }
        });
        btnsEl.appendChild(b);
      });
    } else if (cfg.puzzle === "steam") {
      // 3~5F: 수증기 파이프 연결 — 목표 압력 구간 맞추기
      const targetMin = 60 + (f - 3) * 5;
      const targetMax = targetMin + 12;
      let psi = 25;
      const box = openModal(`
        <div class="dl-modal-head">
          <h3>💨 ${f}F 퍼즐 · 수증기 파이프 연결</h3>
          <button type="button" class="dl-close-btn" data-dl-close>✕</button>
        </div>
        <div class="dl-puzzle-box">
          <p style="margin:0 0 8px;font-size:13px;color:#fed7aa;">파란색 알의 냉기와 용암 열기 밸브를 조절해 증기 압력을 <b>${targetMin}~${targetMax} PSI</b> 녹색 구간에 맞추고 철문을 개방하세요!</p>
          <div style="font-size:20px;font-weight:900;text-align:center;color:#fde047;" id="dlPsiTxt">현재 압력: ${psi} PSI</div>
          <div class="dl-gauge-track">
            <div class="dl-gauge-zone" style="left:${targetMin}%;width:${targetMax - targetMin}%;"></div>
            <div class="dl-gauge-fill" id="dlPsiFill" style="width:${psi}%;"></div>
          </div>
          <div style="display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap;">
            <button type="button" class="dl-btn dl-btn-cyan" id="dlColdBtn">❄️ 파란 알 냉기 (-15 PSI)</button>
            <button type="button" class="dl-btn" id="dlHeatBtn">🔥 용암 열기 (+22 PSI)</button>
            <button type="button" class="dl-btn dl-btn-gold" id="dlValveOpenBtn">🔓 파이프 연결 & 개방</button>
          </div>
        </div>
      `);
      const syncPsi = () => {
        psi = Math.max(0, Math.min(100, psi));
        box.querySelector("#dlPsiTxt").textContent = `현재 압력: ${psi} PSI (목표 ${targetMin}~${targetMax})`;
        box.querySelector("#dlPsiFill").style.width = `${psi}%`;
      };
      box.querySelector("#dlColdBtn").addEventListener("click", () => { psi -= 15; playTone?.(320, 0.08, "sine", 0.08); syncPsi(); });
      box.querySelector("#dlHeatBtn").addEventListener("click", () => { psi += 22; playTone?.(520, 0.08, "sawtooth", 0.07); syncPsi(); });
      box.querySelector("#dlValveOpenBtn").addEventListener("click", () => {
        if (psi >= targetMin && psi <= targetMax) onPuzzleCleared(f);
        else showBanner(`압력이 맞지 않습니다! (${targetMin}~${targetMax} PSI 필요)`, 2000);
      });
    } else if (cfg.puzzle === "scale") {
      // 6~8F: 부식산과 용암 저울 — 녹슨 자물쇠 부식 + 천칭 무게 균형
      const targetWeight = 13 + (f - 6) * 4;
      let acidDone = false;
      let curWeight = 0;
      const box = openModal(`
        <div class="dl-modal-head">
          <h3>⚖️ ${f}F 퍼즐 · 부식산과 용암 저울</h3>
          <button type="button" class="dl-close-btn" data-dl-close>✕</button>
        </div>
        <div class="dl-puzzle-box">
          <p style="margin:0 0 10px;font-size:13px;color:#fed7aa;">1단계: 초록색 알의 유황 부식산으로 녹슨 자물쇠를 녹이세요.<br/>2단계: 용암 천칭에 무게를 올려 정확히 <b>${targetWeight} kg</b> 균형을 맞추세요!</p>
          <div style="text-align:center;margin-bottom:12px;">
            <button type="button" class="dl-btn dl-btn-gold" id="dlAcidBtn">🧪 1단계: 유황 부식산 붓기</button>
          </div>
          <div id="dlScaleArea" style="opacity:0.4;pointer-events:none;text-align:center;">
            <div style="font-size:18px;font-weight:900;color:#86efac;margin-bottom:10px;" id="dlWeightTxt">현재 무게: 0 kg / 목표: ${targetWeight} kg</div>
            <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
              <button type="button" class="dl-btn" data-w="2">+2 kg (유황석)</button>
              <button type="button" class="dl-btn" data-w="5">+5 kg (초록 알)</button>
              <button type="button" class="dl-btn" data-w="7">+7 kg (용암괴)</button>
              <button type="button" class="dl-btn dl-btn-exit" id="dlResetW">초기화</button>
            </div>
          </div>
        </div>
      `);
      box.querySelector("#dlAcidBtn").addEventListener("click", (e) => {
        acidDone = true;
        e.target.textContent = "✅ 녹슨 자물쇠 부식 완료!";
        e.target.disabled = true;
        const area = box.querySelector("#dlScaleArea");
        area.style.opacity = "1";
        area.style.pointerEvents = "auto";
        playTone?.(420, 0.12, "triangle", 0.08);
      });
      box.querySelectorAll("[data-w]").forEach((b) => {
        b.addEventListener("click", () => {
          if (!acidDone) return;
          curWeight += Number(b.dataset.w);
          box.querySelector("#dlWeightTxt").textContent = `현재 무게: ${curWeight} kg / 목표: ${targetWeight} kg`;
          if (curWeight === targetWeight) onPuzzleCleared(f);
          else if (curWeight > targetWeight) {
            curWeight = 0;
            playTone?.(160, 0.12, "sawtooth", 0.08);
            box.querySelector("#dlWeightTxt").textContent = `⚠️ 무게 초과! 초기화됨 (목표: ${targetWeight} kg)`;
          }
        });
      });
      box.querySelector("#dlResetW").addEventListener("click", () => {
        curWeight = 0;
        box.querySelector("#dlWeightTxt").textContent = `현재 무게: 0 kg / 목표: ${targetWeight} kg`;
      });
    } else if (cfg.puzzle === "prism") {
      // 9~10F: 빛의 굴절 프리즘 — 3개 거울 각도를 목표 각도에 맞추기
      const targets = f === 9 ? [90, 180, 270] : [135, 225, 315];
      const angles = [0, 45, 90];
      const box = openModal(`
        <div class="dl-modal-head">
          <h3>✨ ${f}F 퍼즐 · 빛의 굴절 프리즘</h3>
          <button type="button" class="dl-close-btn" data-dl-close>✕</button>
        </div>
        <div class="dl-puzzle-box">
          <p style="margin:0 0 12px;font-size:13px;color:#fed7aa;">노란색 알의 강렬한 황금빛을 3개의 거울 장치로 굴절시켜 숨겨진 전송 마법진을 밝히세요!<br/>각 거울을 클릭해 목표 각도(<b>${targets.join("° / ")}°</b>)에 맞추세요.</p>
          <div class="dl-rune-row" id="dlMirrorRow"></div>
          <div style="text-align:center;font-size:12px;color:#fde047;" id="dlPrismHint">거울 3개를 모두 황금빛으로 정렬하세요!</div>
        </div>
      `);
      const renderMirrors = () => {
        const row = box.querySelector("#dlMirrorRow");
        row.innerHTML = "";
        let matched = 0;
        angles.forEach((ang, idx) => {
          const ok = ang === targets[idx];
          if (ok) matched++;
          const b = document.createElement("button");
          b.type = "button";
          b.className = `dl-rune-btn ${ok ? "active" : ""}`;
          b.style.width = "110px";
          b.style.fontSize = "15px";
          b.innerHTML = `거울 ${idx + 1}<br/><b>${ang}°</b>`;
          b.addEventListener("click", () => {
            angles[idx] = (angles[idx] + 45) % 360;
            playTone?.(500 + idx * 90, 0.07, "sine", 0.08);
            renderMirrors();
          });
          row.appendChild(b);
        });
        if (matched === 3) onPuzzleCleared(f);
      };
      renderMirrors();
    } else if (cfg.puzzle === "lava") {
      // 11F: 용암 수위 조절과 징검다리
      let cooled = false;
      const order = [2, 5, 1, 4, 3];
      let step = 0;
      const box = openModal(`
        <div class="dl-modal-head">
          <h3>🌋 11F 퍼즐 · 용암 수위 조절과 징검다리</h3>
          <button type="button" class="dl-close-btn" data-dl-close>✕</button>
        </div>
        <div class="dl-puzzle-box">
          <p style="margin:0 0 10px;font-size:13px;color:#fed7aa;">주황색 알을 냉각 제단에 꽂아 용암 수위를 낮춘 뒤, 안전하게 식은 징검다리를 <b>${order.join(" → ")}</b> 순서대로 건너 열쇠를 획득하세요!</p>
          <div style="text-align:center;margin-bottom:12px;">
            <button type="button" class="dl-btn dl-btn-gold" id="dlCoolLavaBtn">🔥 냉각 제단에 주황 알 꽂기</button>
          </div>
          <div class="dl-rune-row" id="dlStepRow" style="opacity:0.38;pointer-events:none;"></div>
        </div>
      `);
      const row = box.querySelector("#dlStepRow");
      const renderSteps = () => {
        row.innerHTML = "";
        for (let i = 1; i <= 5; i++) {
          const done = order.indexOf(i) < step;
          const b = document.createElement("button");
          b.type = "button";
          b.className = `dl-rune-btn ${done ? "active" : ""}`;
          b.textContent = `${i}`;
          b.addEventListener("click", () => {
            if (!cooled) return;
            if (i === order[step]) {
              step++;
              playTone?.(440 + step * 70, 0.08, "triangle", 0.09);
              renderSteps();
              if (step === order.length) onPuzzleCleared(11);
            } else {
              step = 0;
              playTone?.(150, 0.14, "sawtooth", 0.09);
              showBanner("용암이 솟구쳤습니다! 징검다리 순서를 다시 확인하세요.", 2000);
              renderSteps();
            }
          });
          row.appendChild(b);
        }
      };
      renderSteps();
      box.querySelector("#dlCoolLavaBtn").addEventListener("click", (e) => {
        cooled = true;
        e.target.textContent = "✅ 용암 수위 하강 완료! 징검다리 출현";
        e.target.disabled = true;
        row.style.opacity = "1";
        row.style.pointerEvents = "auto";
      });
    } else {
      // 12F: 심장 박동 동기화 봉인 — 4개의 용 석상 순서 타격
      const pattern = [0, 2, 1, 3, 2];
      let curIdx = 0;
      const names = ["북쪽 용 석상", "동쪽 용 석상", "남쪽 용 석상", "서쪽 용 석상"];
      const box = openModal(`
        <div class="dl-modal-head">
          <h3>💓 12F 최종 퍼즐 · 심장 박동 동기화 봉인</h3>
          <button type="button" class="dl-close-btn" data-dl-close>✕</button>
        </div>
        <div class="dl-puzzle-box">
          <p style="margin:0 0 10px;font-size:13px;color:#fed7aa;">빨간색 알이 뛰는 심장 박동 리듬에 맞춰 4개의 용 석상을 순서대로 타격하세요!<br/>
          <b style="color:#fde047;">박동 순서: ${pattern.map((i) => names[i]).join(" → ")}</b></p>
          <div style="text-align:center;margin-bottom:10px;">
            <button type="button" class="dl-btn dl-btn-cyan" id="dlPlayPulseBtn">💓 심장 박동 리듬 재생</button>
            <span id="dlPulseStatus" style="margin-left:10px;font-size:12px;color:#86efac;">진행: 0 / ${pattern.length}</span>
          </div>
          <div class="dl-rune-row" id="dlStatueRow"></div>
        </div>
      `);
      const row = box.querySelector("#dlStatueRow");
      const btns = names.map((nm, idx) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "dl-rune-btn";
        b.style.width = "140px";
        b.style.fontSize = "13px";
        b.innerHTML = `🐉<br/>${nm}`;
        b.addEventListener("click", () => {
          if (idx === pattern[curIdx]) {
            curIdx++;
            playTone?.(360 + curIdx * 90, 0.1, "triangle", 0.11);
            box.querySelector("#dlPulseStatus").textContent = `진행: ${curIdx} / ${pattern.length}`;
            b.classList.add("active");
            setTimeout(() => b.classList.remove("active"), 260);
            if (curIdx === pattern.length) onPuzzleCleared(12);
          } else {
            curIdx = 0;
            playTone?.(130, 0.18, "sawtooth", 0.1);
            box.querySelector("#dlPulseStatus").textContent = "⚠️ 박동 불일치! 처음부터 다시 타격하세요.";
          }
        });
        row.appendChild(b);
        return b;
      });
      box.querySelector("#dlPlayPulseBtn").addEventListener("click", () => {
        pattern.forEach((statueIdx, stepI) => {
          setTimeout(() => {
            btns[statueIdx]?.classList.add("active");
            playTone?.(260 + statueIdx * 70, 0.12, "sine", 0.12);
            setTimeout(() => btns[statueIdx]?.classList.remove("active"), 320);
          }, stepI * 460);
        });
      });
    }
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
        <img src="${SPRITE_BASE}npc_vargas.png" alt="바르가스" />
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

  // ---------- 8. NPC 2: 마정석 상인 카인 (불의 무기 제작소) ----------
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

  function equipWeaponById(itemId) {
    if (!state.player) return false;
    if (getEquippedWeaponId() === itemId) return true;
    const inv = state.player.inventory || [];
    const found = inv.find((it) => it && (it.itemId === itemId || it.id === itemId));
    if (!found) return false;
    if (!found.uid) found.uid = `${itemId}_${Date.now()}`;
    if (!state.player.equipment) state.player.equipment = {};
    state.player.equipment.weapon = found.uid;
    updateHUD?.(); saveLocal?.(); syncProfileToSupabase?.();
    return true;
  }

  function openKainModal() {
    const dl = ensurePlayerLairState();
    const stones = Number(state.player?.consumables?.magicStone || 0);
    const hasLance = hasWeapon("flame_lance");
    const hasSlayer = hasWeapon("dragon_slayer");
    const eqId = getEquippedWeaponId();

    const box = openModal(`
      <div class="dl-modal-head">
        <h3>⚒️ 대장간 구역 · 마정석 상인 카인</h3>
        <button type="button" class="dl-close-btn" data-dl-close>✕</button>
      </div>
      <div class="dl-npc-hero">
        <img src="${SPRITE_BASE}npc_kain.png" alt="카인" />
        <div>
          <strong style="color:#fde047;">보유 재료: 🐉 용의 비늘 ${dl.scales}개 · 💎 마정석 ${stones.toLocaleString()}개</strong>
          <p class="dl-npc-quote">"바르가스 영감에게 비늘은 두둑이 챙겼나? 던전 곳곳에서 캐낸 마정석과 그 비늘을 내게 넘기면, 이 화염 결계를 단칼에 가를 최고의 무기를 벼려주지. 자, 어느 쪽을 택하겠나?"</p>
        </div>
      </div>

      <div class="dl-weapon-grid">
        <div class="dl-weapon-card">
          <div class="dl-weapon-top">
            <img src="${SPRITE_BASE}flame_rune_lance.png" alt="화염의 룬랜스" />
            <div>
              <strong style="font-size:15px;color:#fdba74;">화염의 룬랜스</strong>
              <div class="dl-weapon-tags" style="margin-top:4px;">
                <span class="dl-tag">전설 (돌파형)</span>
                <span class="dl-tag">방어 관통 50%</span>
              </div>
            </div>
          </div>
          <div style="font-size:12px;line-height:1.5;color:#fed7aa;">
            • 찌르기 특화, 방어 관통 50%<br/>
            • 출구의 <b>'단단한 화염 수정 결계'</b>를 단번에 꿰뚫어 탈출 가능 (A랭크)<br/>
            • 제작 비용: <b>용의 비늘 50개 + 마정석 10개</b>
          </div>
          <button type="button" class="dl-btn dl-btn-gold" id="dlCraftLanceBtn">
            ${eqId === "flame_lance" ? "✅ 현재 장착 중" : hasLance ? "⚔️ 보유 중 · 즉시 장착하기" : "⚒️ 제작하기 (비늘 50 + 마정석 10)"}
          </button>
        </div>

        <div class="dl-weapon-card mythic">
          <div class="dl-weapon-top">
            <img src="${SPRITE_BASE}dragon_slayer.png" alt="드래곤 슬레이어" />
            <div>
              <strong style="font-size:15px;color:#fde047;">드래곤 슬레이어</strong>
              <div class="dl-weapon-tags" style="margin-top:4px;">
                <span class="dl-tag gold">신화 (섬멸형)</span>
                <span class="dl-tag gold">광역 참격 · 용족 +200%</span>
              </div>
            </div>
          </div>
          <div style="font-size:12px;line-height:1.5;color:#fef08a;">
            • 광역 참격, 용족 추가 피해 200% (×3.0)<br/>
            • 탈출 직전 나타나는 <b>히든 수문장(T12 진정한 화염룡)</b>을 일격 처치하고 <b>진엔딩(S랭크)</b> 달성!<br/>
            • 제작 비용: <b>용의 비늘 100개 + 마정석 25개</b>
          </div>
          <button type="button" class="dl-btn dl-btn-gold" id="dlCraftSlayerBtn">
            ${eqId === "dragon_slayer" ? "✅ 현재 장착 중" : hasSlayer ? "⚔️ 보유 중 · 즉시 장착하기" : "⚒️ 제작하기 (비늘 100 + 마정석 25)"}
          </button>
        </div>
      </div>
    `);

    const craftOrEquip = async (itemId, scaleCost, stoneCost, label) => {
      if (hasWeapon(itemId)) {
        equipWeaponById(itemId);
        showBanner(`⚔️ [${label}]을(를) 장착했습니다! 이제 최종 화염 결계를 돌파하세요!`, 3000);
        openKainModal();
        return;
      }
      if (dl.scales < scaleCost) {
        showBanner(`용의 비늘이 부족합니다. (필요: ${scaleCost}개 / 보유: ${dl.scales}개)`, 2600);
        return;
      }
      if ((state.player?.consumables?.magicStone || 0) < stoneCost) {
        showBanner(`마정석이 부족합니다. (필요: ${stoneCost}개)`, 2600);
        return;
      }
      if (typeof spendMagicStoneViaCloud === "function") {
        const spent = await spendMagicStoneViaCloud(stoneCost, "rare_item_purchase");
        if (!spent?.ok) {
          showBanner(spent?.error || "마정석 차감에 실패했습니다.", 2800);
          return;
        }
      } else {
        state.player.consumables.magicStone = Math.max(0, (state.player.consumables.magicStone || 0) - stoneCost);
      }
      dl.scales -= scaleCost;
      if (!Array.isArray(state.player.inventory)) state.player.inventory = [];
      const uid = `${itemId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      state.player.inventory.push({ uid, itemId, enchant: 0 });
      equipWeaponById(itemId);
      renderHud();
      playTone?.(720, 0.22, "triangle", 0.13);
      showBanner(`🔥 전설의 무기 [${label}] 제작 및 장착 완료! 최종 출구 [화염 결계]로 향하세요!`, 4000);
      openKainModal();
    };

    box.querySelector("#dlCraftLanceBtn").addEventListener("click", () => craftOrEquip("flame_lance", 50, 10, "화염의 룬랜스"));
    box.querySelector("#dlCraftSlayerBtn").addEventListener("click", () => craftOrEquip("dragon_slayer", 100, 25, "드래곤 슬레이어"));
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
              <b>카인 대장간</b>에서 <b>화염의 룬랜스</b> 또는 <b>드래곤 슬레이어</b>를 제작해 장착하세요.
            </p>
          </div>
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end;">
          <button type="button" class="dl-btn dl-btn-gold" id="dlGoKainFromBarrier">⚒️ 카인 대장간 열기</button>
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

  // ---------- 11. Canvas Input & Render Loop ----------
  function bindCanvasEvents(canvas) {
    canvas.addEventListener("pointerdown", (e) => {
      if (mode !== "tower_interior") return;
      const rect = canvas.getBoundingClientRect();
      const sx = ((e.clientX - rect.left) / rect.width) * ROOM_W;
      const sy = ((e.clientY - rect.top) / rect.height) * ROOM_H;

      // Basecamp NPC / Gate click checks
      if (currentFloor === 0) {
        if (Math.hypot(sx - 260, sy - 330) < 78) { openVargasModal(); return; }
        if (Math.hypot(sx - 840, sy - 330) < 78) { openKainModal(); return; }
        if (Math.hypot(sx - ROOM_W / 2, sy - 165) < 88) {
          const dl = ensurePlayerLairState();
          loadFloor(Math.min(12, dl.maxUnlockedFloor));
          return;
        }
        if (Math.hypot(sx - ROOM_W / 2, sy - (ROOM_H - 72)) < 85) { openBarrierModal(); return; }
      } else {
        // Click monster -> attack or move toward
        const clickedMob = monsters.find((m) => !m.dead && Math.hypot(m.x - sx, m.y - sy) < (m.isBoss ? 68 : 48));
        if (clickedMob) {
          if (Math.hypot(clickedMob.x - playerPos.x, clickedMob.y - playerPos.y) <= 185) {
            const clsSkills = CLASS_SKILLS?.[state.player?.charClass] || [];
            castSkill(clsSkills[0] || "basic_slash");
            return;
          }
          playerPos.tx = clickedMob.x;
          playerPos.ty = clickedMob.y;
          return;
        }
        // Click center puzzle device
        if (!puzzleSolved && Math.hypot(sx - ROOM_W / 2, sy - 360) < 72) {
          handleContextualAction();
          return;
        }
        // Click top exit gate
        if (puzzleSolved && Math.hypot(sx - ROOM_W / 2, sy - 115) < 82) {
          handleContextualAction();
          return;
        }
      }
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
      playerPos.tx = null; playerPos.ty = null;
      if (dx !== 0) playerPos.facing = dx > 0 ? 1 : -1;
      if (now > playerPos.attackUntil) playerPos.anim = "run";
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
    const scaleX = canvas.width / ROOM_W;
    const scaleY = canvas.height / ROOM_H;
    g.save();
    g.scale(scaleX, scaleY);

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

      if (spriteImgs.vargas?.complete) g.drawImage(spriteImgs.vargas, 195, 275, 130, 105);
      drawLabel(g, 260, 395, "🧙‍♂️ 알 감정사 바르가스", "#fed7aa");

      if (spriteImgs.kain?.complete) g.drawImage(spriteImgs.kain, 775, 275, 135, 105);
      drawLabel(g, 840, 395, "⚒️ 마정석 상인 카인", "#7dd3fc");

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
      drawLabel(g, ROOM_W / 2, 174, puzzleSolved ? `🚪 ${currentFloor < 12 ? `${currentFloor + 1}F 개방됨` : "입구 귀환 포탈"}` : "🔒 봉인된 출구", puzzleSolved ? "#86efac" : "#fca5a5");

      // Center Puzzle Device
      const devImg = cfg.puzzle === "brazier" ? spriteImgs.brazier
        : cfg.puzzle === "steam" ? spriteImgs.lever
        : cfg.puzzle === "lava" ? spriteImgs.stepping
        : spriteImgs.altar;
      if (devImg?.complete) g.drawImage(devImg, ROOM_W / 2 - 58, 312, 116, 94);
      drawLabel(g, ROOM_W / 2, 418, puzzleSolved ? "✅ 퍼즐 해제됨" : `🧩 ${cfg.puzzleName}`, puzzleSolved ? "#86efac" : "#fde047");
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
