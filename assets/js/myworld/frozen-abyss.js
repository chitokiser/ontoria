// PRISON ABYSS (프리즌 어비스) — 독립 실내 던전 엔진 v3 (v0.360)
// ESCAPE THE DUNGEON. DEFEAT THE BOSS. CLAIM THE POT.
// - 위치: Iceland · Henry5 영주의 프리즌어비스 영지 (15:14728:8489) · 입구 반경 100m 이동 제한
// - 10개 방 랜덤 카드 수집 (6/6 완성 시 최종 보스 방 개방) + 자금풀(Pot) / 아이템 보관함(Loot Vault) 분리
// - 최종 보스 처치 → 보스 7장(5공개+2비공개) vs 플레이어 6장 포커 대결 & 세 가지 운명 선택 (A 안전보상 / B 운명의 포커 / C 적립 후 다음 층)
// - 중도 포기 · 사망 · 포커 패배 시 미확정 자금풀 전액 → 프리즌 어비스 잭팟 적립

import { createShuffledDeck, evaluateBestHand, compareHands, cardHtml } from "./poker-eval.js?v=0.360";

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
  maxFloor: 2,
  towerImg: "../assets/images/worldmap/dungeons/frozen_abyss_tower.png"
});

const JACKPOT_STORAGE_KEY = "onetoria_prison_abyss_jackpot_v1";

const MONSTER_SPRITES = {
  yeti:      { dir: "q3d/frost_giant",   size: 86 },
  yeti_lord: { dir: "q3d/frost_giant",   size: 120 },
  wolf:      { dir: "q3d/dire_wolf",     size: 72 },
  wisp:      { dir: "q3d/frost_wisp",    size: 68 },
  golem:     { dir: "q3d/crystal_golem", size: 88 },
  skeleton:  { dir: "q3d/skeleton",      size: 74 },
  knight:    { dir: "q3d/abyss_knight",  size: 94 },
  boss:      { dir: "q3d/wraith_knight", size: 126 }
};

const FLOOR_THEMES = {
  1: {
    floor: 1, code: "1F", title: "얼어붙은 대미궁", subtitle: "청회색 · 차가운 고성 (10구역 + 보스방)",
    bg: "#09121e", floorBase: "#162334", floorAlt: "#1c2c40",
    wallTop: "#2f4157", wallFace: "#1c2a3c", wallEdge: "#60a5fa",
    roomW: 1080, roomH: 740
  },
  2: {
    floor: 2, code: "2F", title: "빙결의 대성당 심층", subtitle: "아이스 블루 · 수정과 빙하의 전초 (10구역 + 보스방)",
    bg: "#071426", floorBase: "#12263f", floorAlt: "#183354",
    wallTop: "#2a4768", wallFace: "#162d48", wallEdge: "#7dd3fc",
    roomW: 1120, roomH: 760
  }
};

function loadJackpot() {
  try {
    const v = Number(localStorage.getItem(JACKPOT_STORAGE_KEY));
    return Number.isFinite(v) && v >= 5000 ? Math.floor(v) : 25000;
  } catch (_) { return 25000; }
}
function saveJackpot(val) {
  try { localStorage.setItem(JACKPOT_STORAGE_KEY, String(Math.max(5000, Math.floor(val)))); } catch (_) {}
}

function makeMob(id, name, kind, x, y, baseHp, baseAtk, potGold, exp, scale, extra = {}) {
  const maxHp = Math.round(baseHp * scale);
  return {
    id, name, kind, x, y,
    hp: maxHp, maxHp,
    atk: Math.round(baseAtk * (0.85 + scale * 0.15)),
    potGold, exp,
    r: kind === "boss" || kind === "yeti_lord" ? 36 : kind === "knight" || kind === "golem" ? 28 : 22,
    speed: kind === "wolf" ? 132 : kind === "wisp" ? 116 : kind === "boss" ? 98 : 88,
    facing: 1, anim: "idle", animUntil: 0,
    dead: false, hitFlash: 0, frozenUntil: 0,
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

function buildFloorLabyrinth(floorNum, playerLevel = 1) {
  const s = Math.max(1, 1 + (playerLevel - 1) * 0.12) * (floorNum === 2 ? 1.38 : 1.0);
  const deck = createShuffledDeck();
  const rooms = {};
  const add = (r) => { rooms[r.id] = r; };

  // 입구 전실 (안전) + 10개 탐험 방 + 숨겨진 최종 보스 방 (카드 6장 완성 시 북쪽 문 개방!)
  const fPfx = floorNum === 1 ? "f1" : "f2";
  add(createRoomDef(`${fPfx}_gate`, 0, 0, `${floorNum}F Abyss Gate 전실`, { N: `${fPfx}_r1` }, {
    roomType: "start", cleared: true, tag: "start",
    props: [{ id: `${fPfx}_portal`, kind: "portal", x: 540, y: 615, r: 38, label: "중도 포기 포털 (자금풀→잭팟)" }]
  }));

  const roomSpecs = [
    { key: "r1", gx: 0, gy: -1, name: "얼어붙은 중앙 회랑", doors: { S: `${fPfx}_gate`, W: `${fPfx}_r2`, E: `${fPfx}_r5`, N: `${fPfx}_r8` }, mobs: [["skeleton", "서리 해골 병사", 950, 56, 320], ["wolf", "설원 서리 늑대", 900, 62, 340]] },
    { key: "r2", gx: -1, gy: -1, name: "설원 예티 소굴", doors: { E: `${fPfx}_r1`, W: `${fPfx}_r3`, N: `${fPfx}_r4` }, mobs: [["yeti", "설원 예티", 1550, 78, 520], ["yeti", "설원 예티", 1550, 78, 520]] },
    { key: "r3", gx: -2, gy: -1, name: "버려진 얼음 무기고", doors: { E: `${fPfx}_r2` }, mobs: [["golem", "빙결 수정 골렘", 1950, 84, 650], ["skeleton", "서리 해골 병사", 950, 58, 320]], chest: true },
    { key: "r4", gx: -1, gy: -2, name: "깨진 빙하 회랑", doors: { S: `${fPfx}_r2`, E: `${fPfx}_r8`, N: `${fPfx}_r9` }, traps: [{ x: 540, y: 370, r: 44 }], mobs: [["wisp", "블리자드 정령", 1200, 76, 440], ["yeti", "설원 예티", 1600, 80, 540]] },
    { key: "r5", gx: 1, gy: -1, name: "서리 늑대 사냥터", doors: { W: `${fPfx}_r1`, E: `${fPfx}_r6`, N: `${fPfx}_r7` }, mobs: [["wolf", "설원 서리 늑대", 920, 64, 350], ["wolf", "설원 서리 늑대", 920, 64, 350], ["wolf", "설원 서리 늑대", 920, 64, 350]] },
    { key: "r6", gx: 2, gy: -1, name: "고대 빙결 제단실", doors: { W: `${fPfx}_r5`, N: `${fPfx}_r10` }, altar: true, mobs: [["golem", "빙결 수정 골렘", 1900, 82, 620]] },
    { key: "r7", gx: 1, gy: -2, name: "망령의 서리 묘실", doors: { S: `${fPfx}_r5`, W: `${fPfx}_r8` }, traps: [{ x: 540, y: 290, r: 40 }], mobs: [["wisp", "블리자드 정령", 1250, 78, 460], ["skeleton", "서리 해골 병사", 1020, 60, 350]] },
    { key: "r8", gx: 0, gy: -2, name: "심연의 교차로", doors: { S: `${fPfx}_r1`, W: `${fPfx}_r4`, E: `${fPfx}_r7`, N: `${fPfx}_boss` }, mobs: [["yeti", "설원 예티", 1650, 82, 560], ["golem", "빙결 수정 골렘", 2000, 86, 680]] },
    { key: "r9", gx: -1, gy: -3, name: "얼어붙은 감옥", doors: { S: `${fPfx}_r4` }, danger: true, mobs: [["knight", "서리 기사단장", 2800, 108, 1250], ["yeti", "설원 예티", 1700, 84, 780]], chest: true },
    { key: "r10", gx: 2, gy: -2, name: "수정 보물고", doors: { S: `${fPfx}_r6` }, mobs: [["wisp", "블리자드 정령", 1300, 80, 480], ["yeti", "설원 예티", 1650, 82, 560]], chest: true }
  ];

  // 10개 방 중 무작위 6개 방에 포커 카드 1장씩 배치!
  const cardIndices = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (let i = cardIndices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cardIndices[i], cardIndices[j]] = [cardIndices[j], cardIndices[i]];
  }
  const cardRoomSet = new Set(cardIndices.slice(0, 6));

  roomSpecs.forEach((sp, idx) => {
    const id = `${fPfx}_${sp.key}`;
    const props = [];
    if (sp.altar) props.push({ id: `${id}_altar`, kind: "altar", x: 540, y: 370, r: 36, usedAt: 0, label: "얼음 제단 (한기 제거 · HP/MP 회복)" });
    if (sp.chest) props.push({
      id: `${id}_chest`, kind: "chest", x: 840, y: 210, r: 26, opened: false,
      label: sp.danger ? "위험 방 황금 상자" : "얼음 보물 상자",
      reward: { potGold: sp.danger ? 1400 : 750, iceCrystal: sp.danger ? 3 : 2, frozenSoul: 1, abyssHeart: 0, bonusTool: sp.danger ? "clairvoyance" : null }
    });
    const mobs = sp.mobs.map(([kind, nm, hp, atk, pg], mi) =>
      makeMob(`${id}_m${mi}`, nm, kind, 400 + mi * 170, 280 + (mi % 2) * 140, hp, atk, Math.round(pg * (floorNum === 2 ? 1.5 : 1)), Math.round(pg * 0.45), s)
    );
    const hasCard = cardRoomSet.has(idx);
    const rm = createRoomDef(id, sp.gx, sp.gy, sp.name, sp.doors, {
      traps: sp.traps || [],
      props,
      monsters: mobs,
      roomType: sp.danger ? "danger" : sp.altar ? "altar" : sp.chest ? "treasure" : "normal",
      tag: hasCard ? "card" : sp.danger ? "danger" : sp.altar ? "altar" : sp.chest ? "treasure" : ""
    });
    if (hasCard) rm.cardReward = deck.pop();
    add(rm);
  });

  // 최종 보스 방 (카드 6장 수집 전까지 잠김!)
  const bossMob = floorNum === 1
    ? makeMob(`${fPfx}_boss_m`, "고대 설원 예티 군주 (1F 최종 보스)", "yeti_lord", 540, 310, 5200, 128, 3200, 1200, s, { isBoss: true })
    : makeMob(`${fPfx}_boss_m`, "빙결의 감시자 (2F 최종 보스)", "boss", 560, 310, 9200, 172, 6500, 2400, s, { isBoss: true });

  add(createRoomDef(`${fPfx}_boss`, 0, -3, `${floorNum}F 최종 보스 성소`, { S: `${fPfx}_r8` }, {
    roomType: "boss", tag: "boss",
    monsters: [bossMob]
  }));

  // 보스의 7장 카드 미리 분배 (5장 공개 + 2장 비공개)
  const bossCards = [deck.pop(), deck.pop(), deck.pop(), deck.pop(), deck.pop(), deck.pop(), deck.pop()];

  return {
    theme: FLOOR_THEMES[floorNum],
    startRoomId: `${fPfx}_gate`,
    bossRoomId: `${fPfx}_boss`,
    rooms,
    bossCards,
    dangerLevel: 1,
    roomMoves: 0
  };
}

export function initFrozenAbyss(ctx) {
  const {
    state, map, L, SKILLS, CLASS_SKILLS, skillMpCost,
    calcStats, gainExp, updateHUD, saveLocal, showBanner,
    SFX, playTone, distMeters, getPlayerSpriteUrl, getPlayerAnimUrl, onWarpToGate
  } = ctx;

  let mode = "overworld";
  let currentFloor = 1;
  let floorLab = null;
  let currentRoom = null;
  let towerPos = { x: 540, y: 520, floor: 1, roomId: "f1_gate", facing: 1, vx: 0 };
  let moveTarget = null;
  let targetMobId = null;
  let rafId = null;
  let lastFrameTs = 0;
  let particles = [], vfxList = [], floatNums = [], projectiles = [], footsteps = [];
  let keysDown = new Set();

  // PRISON ABYSS 핵심 런 상태: 자금풀(Pot) + 임시 아이템 보관함(Loot Vault) + 포커 카드 6장 + 탐험 소모품
  let abyssJackpot = loadJackpot();
  let floorPot = 0;
  let carryPot = 0;
  let pendingLoot = { iceCrystal: 0, frozenSoul: 0, abyssHeart: 0 };
  let carryLoot = { iceCrystal: 0, frozenSoul: 0, abyssHeart: 0 };
  let collectedCards = [];
  let tools = { detector: 2, clairvoyance: 2, sealScroll: 2 };
  let pokerResolved = false;

  let playerAnim = { attackUntil: 0, attackAngle: 0, attackColor: "#fde047", lungeX: 0, lungeY: 0, hurtUntil: 0, castUntil: 0, castColor: "#38bdf8", walkCycle: 0, lastStepAt: 0 };
  let frostbite = 0;
  let slowUntil = 0;
  let roomTransitionLock = false;

  const imgCache = new Map();
  function getCachedImg(url) {
    if (!url) return null;
    let img = imgCache.get(url);
    if (!img) { img = new Image(); img.src = url; imgCache.set(url, img); }
    return img;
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
    const icon = L.divIcon({
      className: "fa-landmark-wrap",
      html: `
        <div class="fa-landmark" title="Iceland Henry5 영지 · PRISON ABYSS (Abyss Gate)">
          <div class="fa-landmark-halo"></div>
          <img class="fa-landmark-img" src="${FROZEN_ABYSS_LANDMARK.towerImg}" alt="Prison Abyss" />
          <div class="fa-landmark-plate">
            <span class="fa-lp-region">ICELAND · ${FROZEN_ABYSS_LANDMARK.ownerName} 영지</span>
            <strong>PRISON ABYSS</strong>
            <small>Abyss Gate · 포커 던전 1~2F</small>
          </div>
        </div>
      `,
      iconSize: [154, 210], iconAnchor: [77, 182]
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
              <small id="faFloorGoal">카드 0/6 · 위험도 Lv.1</small>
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
        <div class="fa-hint-bar">10개 방 탐험 → 포커 카드 6장 수집 → 보스 처치 → 운명의 포커 승부!</div>
      `;
      document.body.appendChild(stage);
      stage.querySelector("#faExitBtn").addEventListener("click", () => abandonTower());
      stage.querySelector("#faToolClair").addEventListener("click", () => useClairvoyance());
      stage.querySelector("#faToolDetect").addEventListener("click", () => useDetector());
      stage.querySelector("#faToolSeal").addEventListener("click", () => useSealScroll());
      bindCanvasInputs(stage.querySelector("#towerCanvas"));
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
            <div class="fa-ps-lbl">보스의 카드 <small id="faBossHandLbl">(앞면 5장 공개 · 뒷면 2장 비공개)</small></div>
            <div class="fa-card-row" id="faBossCardRow"></div>
          </div>
          <div class="fa-poker-section">
            <div class="fa-ps-lbl">내 수집 카드 (6장 중 최선 5장) <b id="faPlayerHandLbl"></b></div>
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
              <small>승리 시 100% + 잭팟 보너스 · 패배 시 전액 잭팟 몰수</small>
            </button>
            <button type="button" class="fa-fate-btn fate-bank" id="faFateBank">
              <strong>C. 보상 적립 후 2F</strong>
              <small>승부 없이 100% 보관한 채 다음 층 도전</small>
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
              <p>10개 방 탐험 → 사냥 자금풀 적립 → 포커 카드 6장 수집 → 최종 보스 처치 후 <b>운명의 포커</b>로 보상을 확정하세요!</p>
            </div>
          </div>
          <div class="fa-jackpot-banner">
            <span>현재 프리즌 어비스 누적 잭팟</span>
            <strong id="faEntryJackpot">25,000 G</strong>
          </div>
          <div class="fa-entry-rewards" id="faEntryRewards"></div>
          <div class="fa-gate-status" id="faGateStatus"></div>
          <div class="fa-entry-btns">
            <button type="button" class="m-btn gold" id="faWarpGateBtn">Abyss Gate 입구로 워프 (반경 100m 제한)</button>
            <button type="button" class="m-btn gold" id="faEnterBtn" style="display:none;">PRISON ABYSS 들어가기 (1F)</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
      modal.querySelector("#faModalCloseX").onclick = () => modal.classList.remove("open");
      modal.addEventListener("click", (e) => { if (e.target === modal) modal.classList.remove("open"); });
      modal.querySelector("#faWarpGateBtn").onclick = () => { modal.classList.remove("open"); warpToAbyssGateEntrance(); };
      modal.querySelector("#faEnterBtn").onclick = () => { modal.classList.remove("open"); enterTower(1); };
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
    const bag = ensureAbyssBag();
    const jpEl = document.getElementById("faEntryJackpot");
    if (jpEl) jpEl.textContent = `${abyssJackpot.toLocaleString()} G`;
    const rewEl = document.getElementById("faEntryRewards");
    if (rewEl) {
      rewEl.innerHTML = `
        <div class="fa-rew-chip"><span>Ice Crystal</span><b>${bag.iceCrystal || 0}</b></div>
        <div class="fa-rew-chip"><span>Frozen Soul</span><b>${bag.frozenSoul || 0}</b></div>
        <div class="fa-rew-chip"><span>Abyss Heart</span><b>${bag.abyssHeart || 0}</b></div>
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

  // ---------- 3. Dungeon Consumables ----------
  function useClairvoyance() {
    if (mode !== "tower_interior" || !currentRoom || tools.clairvoyance <= 0) return;
    tools.clairvoyance -= 1;
    let cnt = 0;
    for (const nextId of Object.values(currentRoom.doors || {})) {
      const nr = floorLab.rooms[nextId];
      if (nr && !nr.visited) { nr.revealedType = true; cnt += 1; }
    }
    if (playTone) playTone(520, 0.2, "sine", 0.1, 0, 780);
    showBanner(cnt > 0 ? `투시의 수정 발동! 인접 미탐험 방 ${cnt}곳의 정체(카드/위험)를 미니맵에 공개했습니다.` : "인접한 미탐험 방이 없습니다.", 3200, "ok");
    refreshFloorHud();
    drawMinimap();
  }

  function useDetector() {
    if (mode !== "tower_interior" || !currentRoom || tools.detector <= 0) return;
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
      showBanner(`탐지석 공명! 가장 가까운 카드 방은 [${dirTxt}쪽 · ${nearest.name}] 방향입니다!`, 3800, "ok");
    }
    if (playTone) playTone(440, 0.18, "triangle", 0.1, 0, 660);
    refreshFloorHud();
    drawMinimap();
  }

  function useSealScroll() {
    if (mode !== "tower_interior" || !currentRoom || tools.sealScroll <= 0) return;
    tools.sealScroll -= 1;
    currentRoom.traps = [];
    frostbite = 0;
    slowUntil = 0;
    addVfx("ring", towerPos.x, towerPos.y, "#c084fc", 95);
    addFloat(towerPos.x, towerPos.y - 34, "함정 무효화 · 한기 제거!", "#e879f9", true);
    if (SFX?.heal) SFX.heal();
    refreshFloorHud();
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

  function loadFloor(floorNum) {
    currentFloor = floorNum;
    floorLab = buildFloorLabyrinth(floorNum, state.player?.level || 1);
    floorPot = 0;
    pendingLoot = { iceCrystal: 0, frozenSoul: 0, abyssHeart: 0 };
    collectedCards = [];
    pokerResolved = false;
    frostbite = 0;
    enterRoom(floorLab.startRoomId, "center", false);
  }

  function enterRoom(roomId, fromDir = "center", withFade = true) {
    if (!floorLab || !floorLab.rooms[roomId]) return;
    // 보스 방은 카드 6장 완성 전 잠김!
    if (roomId === floorLab.bossRoomId && collectedCards.length < 6) {
      showBanner(`최종 보스 방이 봉인되어 있습니다! 포커 카드 6장을 먼저 모으세요 (${collectedCards.length}/6)`, 3200);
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
      const cx = th.roomW / 2, cy = th.roomH / 2;
      let sx = cx, sy = cy;
      if (fromDir === "N") { sx = cx; sy = 118; }
      else if (fromDir === "S") { sx = cx; sy = th.roomH - 118; }
      else if (fromDir === "W") { sx = 128; sy = cy; }
      else if (fromDir === "E") { sx = th.roomW - 128; sy = cy; }
      else { sx = cx; sy = th.roomH - 190; }

      towerPos = { x: sx, y: sy, floor: currentFloor, roomId, facing: 1, vx: 0 };
      moveTarget = null;
      targetMobId = null;
      vfxList = []; floatNums = []; projectiles = []; footsteps = [];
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
    ensureDom();
    carryPot = 0;
    carryLoot = { iceCrystal: 0, frozenSoul: 0, abyssHeart: 0 };
    tools = { detector: 2, clairvoyance: 2, sealScroll: 2 };
    showLoading("PRISON ABYSS · 1F", "10개 방 랜덤 배치 · 포커 덱 셔플 중...", 780, () => {
      mode = "tower_interior";
      document.body.classList.add("tower-interior-mode");
      document.getElementById("towerStage")?.classList.add("open");
      loadFloor(startFloor);
      startLoop();
      if (playTone) playTone(260, 0.22, "sine", 0.12, 0, 520);
      showBanner("PRISON ABYSS 1F 입장! 10개 방을 탐험해 포커 카드 6장을 모으세요.", 4200, "ok");
    });
  }

  function abandonTower(reason = null) {
    if (mode !== "tower_interior") return;
    const lostPot = floorPot + carryPot;
    if (lostPot > 0) {
      abyssJackpot += lostPot;
      saveJackpot(abyssJackpot);
    }
    floorPot = 0; carryPot = 0;
    pendingLoot = { iceCrystal: 0, frozenSoul: 0, abyssHeart: 0 };
    carryLoot = { iceCrystal: 0, frozenSoul: 0, abyssHeart: 0 };
    exitTowerCore(reason || (lostPot > 0
      ? `중도 포기! 미확정 자금풀 ${lostPot.toLocaleString()}G가 프리즌 어비스 잭팟(총 ${abyssJackpot.toLocaleString()}G)에 적립되었습니다.`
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
  function openBossPokerTable() {
    if (!floorLab) return;
    pokerResolved = false;
    const modal = document.getElementById("faPokerModal");
    if (!modal) return;
    const totalPot = floorPot + carryPot;
    const totalLoot = {
      iceCrystal: pendingLoot.iceCrystal + carryLoot.iceCrystal,
      frozenSoul: pendingLoot.frozenSoul + carryLoot.frozenSoul,
      abyssHeart: pendingLoot.abyssHeart + carryLoot.abyssHeart
    };
    const pBest = evaluateBestHand(collectedCards);

    document.getElementById("faPokerTitle").textContent = `${currentFloor}F 최종 보스 격파 · 세 가지 운명`;
    document.getElementById("faPokerPotBox").innerHTML = `
      <div><span>누적 자금풀 (POT)</span><b>${totalPot.toLocaleString()} G</b></div>
      <div><span>보관 아이템</span><b>IC ${totalLoot.iceCrystal} · FS ${totalLoot.frozenSoul} · AH ${totalLoot.abyssHeart}</b></div>
      <div><span>어비스 잭팟</span><b>${abyssJackpot.toLocaleString()} G</b></div>
    `;
    document.getElementById("faBossHandLbl").textContent = "(앞면 5장 공개 · 뒷면 2장 비공개)";
    document.getElementById("faBossCardRow").innerHTML = floorLab.bossCards.map((c, idx) => cardHtml(c, idx >= 5)).join("");
    document.getElementById("faPlayerHandLbl").textContent = `→ ${pBest.name}`;
    document.getElementById("faPlayerCardRow").innerHTML = collectedCards.map((c) => cardHtml(c, false)).join("");

    const resEl = document.getElementById("faPokerResult");
    resEl.style.display = "none";
    resEl.className = "fa-poker-result";
    document.getElementById("faFateBtns").style.display = "grid";
    document.getElementById("faFateBank").style.display = currentFloor < FROZEN_ABYSS_LANDMARK.maxFloor ? "block" : "none";
    document.getElementById("faPokerContinueBtn").style.display = "none";

    modal.classList.add("open");
  }

  function grantLootToPlayer(goldAmt, lootObj) {
    if (goldAmt > 0) state.player.gold = (state.player.gold || 0) + goldAmt;
    const bag = ensureAbyssBag();
    bag.iceCrystal += lootObj.iceCrystal || 0;
    bag.frozenSoul += lootObj.frozenSoul || 0;
    bag.abyssHeart += lootObj.abyssHeart || 0;
    updateHUD?.();
    saveLocal?.();
  }

  function resolveFate(choice) {
    if (pokerResolved || !floorLab) return;
    pokerResolved = true;
    const totalPot = floorPot + carryPot;
    const totalLoot = {
      iceCrystal: pendingLoot.iceCrystal + carryLoot.iceCrystal,
      frozenSoul: pendingLoot.frozenSoul + carryLoot.frozenSoul,
      abyssHeart: pendingLoot.abyssHeart + carryLoot.abyssHeart
    };
    const resEl = document.getElementById("faPokerResult");
    const contBtn = document.getElementById("faPokerContinueBtn");
    document.getElementById("faFateBtns").style.display = "none";

    let nextAction = () => {
      document.getElementById("faPokerModal")?.classList.remove("open");
      if (currentFloor < FROZEN_ABYSS_LANDMARK.maxFloor) {
        const nf = currentFloor + 1;
        showLoading(`PRISON ABYSS · ${currentFloor}F → ${nf}F`, `${nf}F 빙결의 대성당 심층 진입 중...`, 780, () => {
          loadFloor(nf);
          showBanner(`PRISON ABYSS ${nf}F 시작! 새로운 10개 방에서 6장의 카드를 모으세요.`, 4200, "ok");
        });
      } else {
        exitTowerCore("PRISON ABYSS 2F 정복 완료! Abyss Gate 입구로 귀환했습니다.");
      }
    };

    if (choice === "safe") {
      // A. 안전 보상: 50% 확보, 나머지 50% 잭팟 귀속
      const halfPot = Math.floor(totalPot * 0.5);
      const halfLoot = {
        iceCrystal: Math.ceil(totalLoot.iceCrystal * 0.5),
        frozenSoul: Math.ceil(totalLoot.frozenSoul * 0.5),
        abyssHeart: Math.ceil(totalLoot.abyssHeart * 0.5)
      };
      abyssJackpot += (totalPot - halfPot);
      saveJackpot(abyssJackpot);
      grantLootToPlayer(halfPot, halfLoot);
      floorPot = 0; carryPot = 0;
      pendingLoot = { iceCrystal: 0, frozenSoul: 0, abyssHeart: 0 };
      carryLoot = { iceCrystal: 0, frozenSoul: 0, abyssHeart: 0 };

      resEl.className = "fa-poker-result safe";
      resEl.innerHTML = `<strong>안전한 보상 확정!</strong><span>+${halfPot.toLocaleString()} G · IC +${halfLoot.iceCrystal} · FS +${halfLoot.frozenSoul} · AH +${halfLoot.abyssHeart} 획득 (나머지 50% 잭팟 적립)</span>`;
      if (SFX?.drop) SFX.drop();
    } else if (choice === "bank" && currentFloor < FROZEN_ABYSS_LANDMARK.maxFloor) {
      // C. 전부 보관 후 2F 진입
      carryPot = totalPot;
      carryLoot = { ...totalLoot };
      floorPot = 0;
      pendingLoot = { iceCrystal: 0, frozenSoul: 0, abyssHeart: 0 };
      resEl.className = "fa-poker-result safe";
      resEl.innerHTML = `<strong>보상 전액 보관 완료!</strong><span>${carryPot.toLocaleString()} G와 아이템을 적립한 상태로 2F 대성당에 도전합니다!</span>`;
      if (playTone) playTone(440, 0.2, "triangle", 0.12, 0, 660);
    } else {
      // B. 운명의 포커 승부! 보스 뒷면 2장 공개!
      document.getElementById("faBossCardRow").innerHTML = floorLab.bossCards.map((c) => cardHtml(c, false)).join("");
      const pBest = evaluateBestHand(collectedCards);
      const bBest = evaluateBestHand(floorLab.bossCards);
      document.getElementById("faBossHandLbl").textContent = `→ ${bBest.name} (7장 중 최선 5장)`;
      const cmp = compareHands(pBest, bBest);

      if (cmp > 0) {
        const jpBonus = Math.floor(abyssJackpot * 0.15);
        abyssJackpot = Math.max(5000, abyssJackpot - jpBonus);
        saveJackpot(abyssJackpot);
        grantLootToPlayer(totalPot + jpBonus, totalLoot);
        resEl.className = "fa-poker-result win";
        resEl.innerHTML = `<strong>운명의 포커 승리! (${pBest.name} vs ${bBest.name})</strong><span>자금풀 ${totalPot.toLocaleString()}G + 잭팟 보너스 ${jpBonus.toLocaleString()}G & 보관 아이템 100% 획득!</span>`;
        if (SFX?.drop) SFX.drop();
      } else if (cmp === 0) {
        const drawPot = Math.floor(totalPot * 0.75);
        grantLootToPlayer(drawPot, totalLoot);
        abyssJackpot += (totalPot - drawPot);
        saveJackpot(abyssJackpot);
        resEl.className = "fa-poker-result safe";
        resEl.innerHTML = `<strong>무승부! (${pBest.name} = ${bBest.name})</strong><span>자금풀 75%(${drawPot.toLocaleString()}G) 및 보관 아이템 확보!</span>`;
      } else {
        abyssJackpot += totalPot;
        saveJackpot(abyssJackpot);
        resEl.className = "fa-poker-result lose";
        resEl.innerHTML = `<strong>운명의 포커 패배... (${pBest.name} vs ${bBest.name})</strong><span>자금풀 ${totalPot.toLocaleString()}G와 임시 보관 아이템이 모두 어비스 잭팟으로 귀속되었습니다!</span>`;
        if (playTone) playTone(150, 0.35, "sawtooth", 0.12, 0, 75);
      }
      floorPot = 0; carryPot = 0;
      pendingLoot = { iceCrystal: 0, frozenSoul: 0, abyssHeart: 0 };
      carryLoot = { iceCrystal: 0, frozenSoul: 0, abyssHeart: 0 };
    }

    resEl.style.display = "block";
    contBtn.style.display = "block";
    contBtn.textContent = currentFloor < FROZEN_ABYSS_LANDMARK.maxFloor ? "2F 빙결의 대성당으로 이동 →" : "Abyss Gate 입구로 귀환";
    contBtn.onclick = nextAction;
  }

  // ---------- 6. HUD & Minimap ----------
  function refreshFloorHud() {
    if (!floorLab || !currentRoom) return;
    document.getElementById("faFloorCode").textContent = floorLab.theme.code;
    document.getElementById("faFloorTitle").textContent = `${floorLab.theme.code} · ${currentRoom.name}`;
    const goalEl = document.getElementById("faFloorGoal");
    const bossOpen = collectedCards.length >= 6;
    goalEl.textContent = bossOpen
      ? `카드 6/6 완성! 심연의 교차로 북쪽 보스 방 개방 · 위험도 Lv.${floorLab.dangerLevel}`
      : `카드 ${collectedCards.length}/6 수집 · 위험도 Lv.${floorLab.dangerLevel} (몬스터 ATK +${(floorLab.dangerLevel - 1) * 10}%)`;
    goalEl.classList.toggle("cleared", bossOpen);

    document.getElementById("faPotVal").textContent = `${(floorPot + carryPot).toLocaleString()} G`;
    document.getElementById("faJackpotMini").textContent = `잭팟 ${abyssJackpot.toLocaleString()}G`;
    document.getElementById("faCntClair").textContent = tools.clairvoyance;
    document.getElementById("faCntDetect").textContent = tools.detector;
    document.getElementById("faCntSeal").textContent = tools.sealScroll;

    // 6-slot Poker Card Tray
    const tray = document.getElementById("faCardTray");
    if (tray) {
      let html = `<div class="fa-ct-meta"><span>카드</span><b>${collectedCards.length}/6</b></div>`;
      for (let i = 0; i < 6; i++) {
        html += cardHtml(collectedCards[i], !collectedCards[i]);
      }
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
    if (!cv || !floorLab || !currentRoom) return;
    const g = cv.getContext("2d");
    const w = cv.width, h = cv.height;
    g.clearRect(0, 0, w, h);
    g.fillStyle = "rgba(6, 14, 28, 0.92)";
    g.fillRect(0, 0, w, h);

    const rooms = Object.values(floorLab.rooms);
    const cellW = 22, cellH = 18;
    const ox = w / 2 - cellW / 2, oy = h - 24;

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
      const showBoss = r.id === floorLab.bossRoomId && collectedCards.length >= 6;
      if (r.visited || showBoss) {
        const isCur = r.id === currentRoom.id;
        g.fillStyle = isCur ? "#facc15" : r.roomType === "boss" ? "#dc2626" : r.cleared ? "#1e3a5f" : "#334155";
        g.strokeStyle = isCur ? "#fef9c3" : showBoss ? "#fde047" : "#7dd3fc";
        g.lineWidth = isCur || showBoss ? 1.8 : 1;
        g.fillRect(x, y, cellW, cellH); g.strokeRect(x, y, cellW, cellH);
        if (r.roomType === "boss") {
          g.fillStyle = "#fef08a"; g.font = "900 9px sans-serif"; g.textAlign = "center";
          g.fillText("B", x + cellW / 2, y + 12);
        }
      } else if (adj.has(r.id) || r.revealedType) {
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
  function isWalkable(x, y, r = 16) {
    if (!floorLab || !currentRoom) return false;
    const th = floorLab.theme, pad = 54;
    if (x < pad + r || x > th.roomW - pad - r || y < pad + r || y > th.roomH - pad - r) {
      const cx = th.roomW / 2, cy = th.roomH / 2;
      if (currentRoom.doors.N && Math.abs(x - cx) < 58 && y >= 24 && y < pad + r) return true;
      if (currentRoom.doors.S && Math.abs(x - cx) < 58 && y <= th.roomH - 24 && y > th.roomH - pad - r) return true;
      if (currentRoom.doors.W && Math.abs(y - cy) < 58 && x >= 24 && x < pad + r) return true;
      if (currentRoom.doors.E && Math.abs(y - cy) < 58 && x <= th.roomW - 24 && x > th.roomW - pad - r) return true;
      return false;
    }
    for (const p of currentRoom.pillars) if (Math.hypot(x - p.x, y - p.y) < p.r + r) return false;
    return true;
  }

  function tryMoveEntity(ent, dx, dy, r = 16) {
    if (isWalkable(ent.x + dx, ent.y + dy, r)) { ent.x += dx; ent.y += dy; return true; }
    let moved = false;
    if (Math.abs(dx) > 0.01 && isWalkable(ent.x + dx, ent.y, r)) { ent.x += dx; moved = true; }
    if (Math.abs(dy) > 0.01 && isWalkable(ent.x, ent.y + dy, r)) { ent.y += dy; moved = true; }
    return moved;
  }

  function checkDoorwayTransition() {
    if (roomTransitionLock || !currentRoom || !floorLab) return;
    const th = floorLab.theme, cx = th.roomW / 2, cy = th.roomH / 2;
    if (currentRoom.doors.N && Math.abs(towerPos.x - cx) < 62 && towerPos.y < 64) enterRoom(currentRoom.doors.N, "S", true);
    else if (currentRoom.doors.S && Math.abs(towerPos.x - cx) < 62 && towerPos.y > th.roomH - 64) enterRoom(currentRoom.doors.S, "N", true);
    else if (currentRoom.doors.W && Math.abs(towerPos.y - cy) < 62 && towerPos.x < 64) enterRoom(currentRoom.doors.W, "E", true);
    else if (currentRoom.doors.E && Math.abs(towerPos.y - cy) < 62 && towerPos.x > th.roomW - 64) enterRoom(currentRoom.doors.E, "W", true);
  }

  function addFloat(x, y, text, color = "#fde047", big = false) {
    floatNums.push({ x, y, text, color, big, born: performance.now(), ttl: 920 });
  }
  function addVfx(kind, x, y, color, radius = 72, angle = 0) {
    vfxList.push({ kind, x, y, color, radius, angle, born: performance.now(), ttl: kind === "meteor" ? 560 : kind === "slash_arc" ? 280 : 420 });
  }

  function handleMonsterKilled(m) {
    m.dead = true;
    // 핵심 규칙: 골드를 직접 지급하지 않고 층 자금풀(floorPot)에 적립!
    const potMult = currentRoom?.roomType === "danger" ? 2.0 : 1.0;
    const addPot = Math.round(m.potGold * potMult);
    floorPot += addPot;
    try { gainExp?.(m.exp); } catch (_) {}

    addFloat(m.x, m.y - 26, `+${addPot.toLocaleString()}G → 자금풀`, "#fde047", true);
    if (SFX?.drop) SFX.drop();

    // 방 클리어 체크
    const allDead = currentRoom.monsters.every((x) => x.dead);
    if (allDead && !currentRoom.cleared) {
      currentRoom.cleared = true;
      if (currentRoom.roomType === "boss") {
        pendingLoot.iceCrystal += currentFloor === 2 ? 5 : 3;
        pendingLoot.frozenSoul += currentFloor === 2 ? 3 : 1;
        if (currentFloor === 2) pendingLoot.abyssHeart += 1;
        refreshFloorHud();
        setTimeout(() => openBossPokerTable(), 520);
        return;
      }
      if (currentRoom.cardReward) {
        const card = currentRoom.cardReward;
        currentRoom.cardReward = null;
        collectedCards.push(card);
        addFloat(towerPos.x, towerPos.y - 52, `카드 획득! ${card.label}${card.sym} (${collectedCards.length}/6)`, "#e879f9", true);
        if (collectedCards.length >= 6) {
          showBanner(`포커 카드 6장 완성! [심연의 교차로] 북쪽 최종 보스 방 입구가 열렸습니다!`, 5000, "ok");
          if (playTone) playTone(523, 0.3, "triangle", 0.14, 0, 1046);
        } else {
          showBanner(`방 클리어! 포커 카드 [${card.label}${card.sym}] 획득 (${collectedCards.length}/6)`, 3400, "ok");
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
    if (state.player.mp < mpCost) { showBanner(`MP가 부족합니다! (${sk.name}: MP ${mpCost} 필요)`); return true; }

    state.player.mp -= mpCost;
    const braveMult = now < (state.player.braveBuffUntil || 0) ? 0.5 : 1.0;
    state.skillCooldowns[skillId] = now + Math.round(sk.cd * braveMult);

    const perfNow = performance.now();
    if (sk.kind === "heal" || sk.kind === "buff") {
      playerAnim.castUntil = perfNow + 460;
      playerAnim.castColor = sk.color || "#4ade80";
      if (sk.kind === "heal") {
        const healAmt = Math.round(dNow.maxHp * (sk.healPct || 0.3));
        state.player.hp = Math.min(dNow.maxHp, state.player.hp + healAmt);
        addFloat(towerPos.x, towerPos.y - 34, `+${healAmt.toLocaleString()} HP`, "#4ade80", true);
      } else if (sk.buff) {
        state.player.skillBuff = { ...sk.buff, until: now + (sk.buff.ms || 8000) };
        addFloat(towerPos.x, towerPos.y - 34, sk.name, "#fde047", true);
      }
      addVfx("ring", towerPos.x, towerPos.y, sk.color || "#4ade80", 80);
      if (SFX?.heal) SFX.heal();
      updateHUD?.();
      return true;
    }

    const rangePx = Math.max(135, (sk.radiusM || 30) * 5.2);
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
    playerAnim.attackUntil = perfNow + 320;
    playerAnim.attackAngle = ang;
    playerAnim.attackColor = sk.color || "#fde047";
    playerAnim.lungeX = Math.cos(ang) * 18;
    playerAnim.lungeY = Math.sin(ang) * 18;
    if (sk.fx !== "slash") { playerAnim.castUntil = perfNow + 380; playerAnim.castColor = sk.color || "#38bdf8"; }

    const cx = target ? target.x : towerPos.x + Math.cos(ang) * 74;
    const cy = target ? target.y : towerPos.y + Math.sin(ang) * 74;
    addVfx("slash_arc", towerPos.x + Math.cos(ang) * 28, towerPos.y + Math.sin(ang) * 28, sk.color || "#fde047", 54, ang);

    let ssMult = 1.0;
    if (state.player.soulshotEnabled !== false && (state.player.consumables?.soulshot || 0) > 0) {
      state.player.consumables.soulshot -= 1; ssMult = 1.5;
    }
    const buffAtk = (state.player.skillBuff && state.player.skillBuff.until > now && state.player.skillBuff.atk) ? state.player.skillBuff.atk : 1;
    const hitRadius = Math.max(88, (sk.radiusM || 25) * 3.2);
    if (sk.fx !== "slash") addVfx(sk.fx || "ring", cx, cy, sk.color || "#38bdf8", hitRadius);
    if (playTone) playTone(sk.fx === "meteor" ? 130 : 340, 0.13, "sawtooth", 0.1, 0, 95);

    let hitCount = 0;
    for (const m of currentRoom.monsters) {
      if (m.dead) continue;
      if (Math.hypot(m.x - cx, m.y - cy) <= hitRadius + m.r) {
        const isCrit = Math.random() < Math.min(0.45, (dNow.crit || 10) / 100);
        const dmg = Math.max(12, Math.round(dNow.atk * (sk.mult || 1) * ssMult * buffAtk * (isCrit ? 1.65 : 1) * (0.92 + Math.random() * 0.16)));
        m.hp -= dmg; m.hitFlash = perfNow + 150;
        if (sk.freezeMs) m.frozenUntil = now + sk.freezeMs;
        addFloat(m.x + (Math.random() - 0.5) * 20, m.y - 26, isCrit ? `CRIT ${dmg}` : `${dmg}`, isCrit ? "#fde047" : "#f8fafc", isCrit);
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
    if (p.kind === "altar") {
      frostbite = 0;
      const now = Date.now();
      if (now - (p.usedAt || 0) < 12000) { showBanner("얼음 제단의 푸른 불꽃이 한기를 녹였습니다."); return; }
      p.usedAt = now;
      const d = calcStats();
      state.player.mp = Math.min(d.maxMp, state.player.mp + Math.round(d.maxMp * 0.7));
      state.player.hp = Math.min(d.maxHp, state.player.hp + Math.round(d.maxHp * 0.5));
      addVfx("ring", p.x, p.y, "#7dd3fc", 95);
      addFloat(towerPos.x, towerPos.y - 34, "한기 제거 · HP/MP 회복!", "#7dd3fc", true);
      if (SFX?.heal) SFX.heal();
      updateHUD?.(); refreshFloorHud();
      return;
    }
    if (p.kind === "chest" && !p.opened) {
      p.opened = true;
      const r = p.reward || {};
      if (r.potGold) floorPot += r.potGold;
      pendingLoot.iceCrystal += r.iceCrystal || 0;
      pendingLoot.frozenSoul += r.frozenSoul || 0;
      pendingLoot.abyssHeart += r.abyssHeart || 0;
      if (r.bonusTool && tools[r.bonusTool] !== undefined) tools[r.bonusTool] += 1;
      addVfx("ring", p.x, p.y, "#fde047", 95);
      addFloat(p.x, p.y - 28, `자금풀 +${(r.potGold || 0).toLocaleString()}G · 보관함 +${r.iceCrystal || 0} IC`, "#fde047", true);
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
      || currentRoom.props.some((pr) => pr.kind === "altar" && Math.hypot(towerPos.x - pr.x, towerPos.y - pr.y) < 110);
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
    const dangerMult = 1 + (floorLab.dangerLevel - 1) * 0.1;
    for (const m of currentRoom.monsters) {
      if (m.dead || m.frozenUntil > now) continue;
      const dx = towerPos.x - m.x, dy = towerPos.y - m.y, dist = Math.hypot(dx, dy);
      if (dx !== 0) m.facing = dx >= 0 ? 1 : -1;

      if (m.telegraph) {
        if (ts >= m.telegraph.fireAt) {
          const tg = m.telegraph; m.telegraph = null;
          addVfx("ice", tg.x, tg.y, "#38bdf8", tg.r);
          if (Math.hypot(towerPos.x - tg.x, towerPos.y - tg.y) <= tg.r + 14) applyPlayerDamage(Math.round(m.atk * 1.45 * dangerMult), dStats.def, "서리 파동");
        }
        continue;
      }
      if (m.isBoss && dist < 360 && now - m.lastSkillAt > 4600) {
        m.lastSkillAt = now; m.anim = "attack"; m.animUntil = ts + 450;
        if (Math.random() < 0.55) {
          m.telegraph = { x: towerPos.x, y: towerPos.y, r: 105, born: ts, fireAt: ts + 1100 };
          addFloat(m.x, m.y - 44, "서리 파동 시전!", "#7dd3fc", true);
          continue;
        } else {
          const len = Math.max(1, dist);
          projectiles.push({ x: m.x, y: m.y, vx: (dx / len) * 350, vy: (dy / len) * 350, dmg: Math.round(m.atk * 1.2 * dangerMult), born: ts, ttl: 1800 });
        }
      }
      if (dist < 380 && dist > m.r + 24) {
        m.anim = "walk"; tryMoveEntity(m, (dx / dist) * m.speed * dt, (dy / dist) * m.speed * dt, m.r * 0.65);
      } else if (dist <= m.r + 30 && now - m.lastAtkAt > (m.isBoss ? 1200 : 1400)) {
        m.lastAtkAt = now; m.anim = "attack"; m.animUntil = ts + 380;
        applyPlayerDamage(Math.round(m.atk * dangerMult), dStats.def, m.name);
      } else if (ts > m.animUntil) m.anim = "idle";
    }

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i]; pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      if (ts - pr.born > pr.ttl || !isWalkable(pr.x, pr.y, 4)) { projectiles.splice(i, 1); continue; }
      if (Math.hypot(pr.x - towerPos.x, pr.y - towerPos.y) < 22) {
        applyPlayerDamage(pr.dmg, dStats.def, "빙결 창");
        addVfx("ice", pr.x, pr.y, "#7dd3fc", 42); projectiles.splice(i, 1);
      }
    }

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

  function applyPlayerDamage(rawAtk, def, srcName) {
    const buffDef = (state.player.skillBuff && state.player.skillBuff.until > Date.now() && state.player.skillBuff.def) ? state.player.skillBuff.def : 1;
    const dmg = Math.max(8, Math.round(rawAtk - def * buffDef * 0.45));
    state.player.hp = Math.max(0, state.player.hp - dmg);
    playerAnim.hurtUntil = performance.now() + 220;
    addFloat(towerPos.x, towerPos.y - 36, `-${dmg}`, "#fb7185", false);
    if (playTone) playTone(160, 0.09, "square", 0.09, 0, 80);
    updateHUD?.();
    if (state.player.hp <= 0) {
      const d = calcStats();
      state.player.hp = Math.max(100, Math.round(d.maxHp * 0.3));
      const lost = floorPot + carryPot;
      abandonTower(`${srcName}에게 사망! 미확정 자금풀 ${lost.toLocaleString()}G가 프리즌 어비스 잭팟에 적립되었습니다.`);
    }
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
    g.translate(-(towerPos.x - w / 2), -(towerPos.y - h / 2));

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

    // Doorways
    const cx = th.roomW / 2, cy = th.roomH / 2, glow = 0.65 + 0.35 * Math.sin(ts * 0.004);
    const drawDoor = (x, y, dw, dh, nextId, lp) => {
      const isBossDoor = nextId === floorLab.bossRoomId;
      const locked = isBossDoor && collectedCards.length < 6;
      const nextRm = floorLab.rooms[nextId];
      g.save();
      g.fillStyle = isBossDoor ? (locked ? "rgba(244,63,94,0.25)" : `rgba(250,204,21,${0.32 * glow})`) : `rgba(56,189,248,${0.22 * glow})`;
      g.strokeStyle = isBossDoor ? (locked ? "#f43f5e" : "#fde047") : "#7dd3fc";
      g.lineWidth = isBossDoor ? 3.5 : 2.5;
      g.fillRect(x, y, dw, dh); g.strokeRect(x, y, dw, dh);
      g.font = "900 11px 'Noto Sans KR', sans-serif"; g.textAlign = "center";
      g.fillStyle = isBossDoor ? (locked ? "#fda4af" : "#fef08a") : "#bae6fd";
      g.fillText(isBossDoor ? (locked ? `최종 보스 방 (카드 ${collectedCards.length}/6)` : "최종 보스 성소 입장!") : (nextRm?.visited ? nextRm.name : "미탐험 얼음 통로"), lp.x, lp.y);
      g.restore();
    };
    if (currentRoom.doors.N) drawDoor(cx - 58, 22, 116, 34, currentRoom.doors.N, { x: cx, y: 74 });
    if (currentRoom.doors.S) drawDoor(cx - 58, th.roomH - 56, 116, 34, currentRoom.doors.S, { x: cx, y: th.roomH - 64 });
    if (currentRoom.doors.W) drawDoor(22, cy - 58, 34, 116, currentRoom.doors.W, { x: 112, y: cy + 4 });
    if (currentRoom.doors.E) drawDoor(th.roomW - 56, cy - 58, 34, 116, currentRoom.doors.E, { x: th.roomW - 112, y: cy + 4 });

    for (const tr of currentRoom.traps || []) {
      g.save(); g.strokeStyle = "rgba(125,211,252,0.5)"; g.fillStyle = "rgba(56,189,248,0.12)"; g.lineWidth = 1.6;
      g.beginPath(); g.arc(tr.x, tr.y, tr.r, 0, Math.PI * 2); g.fill(); g.stroke(); g.restore();
    }
    for (let i = footsteps.length - 1; i >= 0; i--) {
      const f = footsteps[i], p = (ts - f.born) / f.ttl;
      if (p >= 1) { footsteps.splice(i, 1); continue; }
      g.fillStyle = `rgba(186,230,253,${(1 - p) * 0.35})`;
      g.beginPath(); g.arc(f.x, f.y, 4 + p * 8, 0, Math.PI * 2); g.fill();
    }
    for (const p of currentRoom.props) drawProp(g, p, ts);

    const pulse = 0.85 + 0.15 * Math.sin(ts * 0.004);
    for (const pl of currentRoom.pillars) {
      const rg = g.createRadialGradient(pl.x, pl.y, 6, pl.x, pl.y, 125 * pulse);
      rg.addColorStop(0, "rgba(56,189,248,0.3)"); rg.addColorStop(1, "rgba(56,189,248,0)");
      g.fillStyle = rg; g.beginPath(); g.arc(pl.x, pl.y, 125, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(2,6,18,0.65)"; g.beginPath(); g.ellipse(pl.x, pl.y + 9, pl.r + 4, pl.r * 0.55, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#1e3a5f"; g.strokeStyle = "#7dd3fc"; g.lineWidth = 2;
      g.beginPath(); g.arc(pl.x, pl.y - 6, pl.r * 0.78, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = "#bae6fd"; g.beginPath();
      g.moveTo(pl.x, pl.y - 28); g.lineTo(pl.x + 9, pl.y - 10); g.lineTo(pl.x, pl.y - 2); g.lineTo(pl.x - 9, pl.y - 10);
      g.closePath(); g.fill();
    }

    for (const m of currentRoom.monsters) {
      if (!m.dead && m.telegraph) {
        const tg = m.telegraph, prog = Math.min(1, (ts - tg.born) / Math.max(1, tg.fireAt - tg.born));
        g.fillStyle = `rgba(56,189,248,${0.12 + prog * 0.24})`; g.beginPath(); g.arc(tg.x, tg.y, tg.r, 0, Math.PI * 2); g.fill();
        g.strokeStyle = "#7dd3fc"; g.lineWidth = 2.5; g.beginPath(); g.arc(tg.x, tg.y, tg.r * prog, 0, Math.PI * 2); g.stroke();
      }
    }
    for (const m of currentRoom.monsters) if (!m.dead) drawMonster(g, m, ts);
    for (const pr of projectiles) {
      g.fillStyle = "#e0f2fe"; g.shadowColor = "#38bdf8"; g.shadowBlur = 12;
      g.beginPath(); g.arc(pr.x, pr.y, 7, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0;
    }
    drawPlayer(g, ts);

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
      } else {
        g.strokeStyle = v.color; g.lineWidth = v.kind === "meteor" ? 6 : 3.5;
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
    g.fillStyle = "#e0f2fe";
    for (const pt of particles) { g.globalAlpha = pt.a; g.beginPath(); g.arc(pt.x, pt.y, pt.sz, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1; g.restore();

    const vig = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.26, w / 2, h / 2, Math.max(w, h) * 0.72);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, frostbite >= 75 ? "rgba(14,65,110,0.76)" : "rgba(3,8,18,0.7)");
    g.fillStyle = vig; g.fillRect(0, 0, w, h);
  }

  function drawProp(g, p, ts) {
    g.save();
    if (p.kind === "portal") {
      const ang = ts * 0.003;
      const rg = g.createRadialGradient(p.x, p.y, 6, p.x, p.y, 44);
      rg.addColorStop(0, "rgba(224,242,254,0.92)"); rg.addColorStop(0.55, "rgba(56,189,248,0.5)"); rg.addColorStop(1, "rgba(14,116,144,0)");
      g.fillStyle = rg; g.beginPath(); g.arc(p.x, p.y, 44, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "#7dd3fc"; g.lineWidth = 2.5; g.setLineDash([8, 6]);
      g.beginPath(); g.arc(p.x, p.y, 28, ang, ang + Math.PI * 2); g.stroke(); g.setLineDash([]);
    } else if (p.kind === "altar") {
      g.strokeStyle = "#38bdf8"; g.lineWidth = 1.8; g.beginPath(); g.arc(p.x, p.y, 34, 0, Math.PI * 2); g.stroke();
      g.fillStyle = "#1e3a5f"; g.fillRect(p.x - 18, p.y - 12, 36, 24);
      g.fillStyle = "#bae6fd"; g.beginPath(); g.arc(p.x, p.y - 2, 7, 0, Math.PI * 2); g.fill();
    } else if (p.kind === "chest") {
      g.fillStyle = p.opened ? "#334155" : "#0284c7";
      g.strokeStyle = p.opened ? "#64748b" : "#fde047"; g.lineWidth = 2.2;
      g.fillRect(p.x - 18, p.y - 13, 36, 26); g.strokeRect(p.x - 18, p.y - 13, 36, 26);
      g.fillStyle = p.opened ? "#475569" : "#fde047"; g.fillRect(p.x - 4, p.y - 3, 8, 7);
    }
    g.font = "800 11px 'Noto Sans KR', sans-serif"; g.textAlign = "center"; g.fillStyle = "#e0f2fe";
    g.fillText(p.opened ? `${p.label} (완료)` : p.label, p.x, p.y + p.r + 15);
    g.restore();
  }

  function drawMonster(g, m, ts) {
    const isHit = m.hitFlash > ts, isFrozen = m.frozenUntil > Date.now();
    const spec = MONSTER_SPRITES[m.kind] || MONSTER_SPRITES.yeti;
    const frameIdx = Math.floor(ts / 140) % 6;
    const animKey = m.anim === "attack" ? "attack" : m.anim === "walk" ? "walk" : "idle";
    const img = getCachedImg(`../assets/images/worldmap/monsters/${spec.dir}/${animKey}_00${frameIdx}.png`);
    g.save();
    g.fillStyle = "rgba(0,0,0,0.62)"; g.beginPath(); g.ellipse(m.x, m.y + m.r * 0.72, m.r * 0.95, m.r * 0.36, 0, 0, Math.PI * 2); g.fill();
    if (m.id === targetMobId) { g.strokeStyle = "#fde047"; g.lineWidth = 2; g.beginPath(); g.ellipse(m.x, m.y + m.r * 0.65, m.r + 8, m.r * 0.45 + 4, 0, 0, Math.PI * 2); g.stroke(); }
    if (img && img.complete && img.naturalWidth > 0) {
      g.save(); g.translate(m.x, m.y);
      if (m.facing < 0) g.scale(-1, 1);
      if (isHit) g.filter = "brightness(2.4)";
      else if (isFrozen) g.filter = "hue-rotate(170deg) brightness(1.3)";
      else if (m.isBoss) g.filter = "drop-shadow(0 0 12px rgba(250,204,21,0.85))";
      g.drawImage(img, -spec.size / 2, -spec.size * 0.62, spec.size, spec.size);
      g.restore();
    } else {
      g.fillStyle = isHit ? "#fff" : "#38bdf8"; g.beginPath(); g.arc(m.x, m.y, m.r, 0, Math.PI * 2); g.fill();
    }
    const bw = Math.max(48, m.r * 2.2), bx = m.x - bw / 2, by = m.y - m.r - 22;
    g.fillStyle = "rgba(2,6,18,0.85)"; g.fillRect(bx, by, bw, 5);
    g.fillStyle = m.isBoss ? "#f43f5e" : "#38bdf8"; g.fillRect(bx, by, bw * Math.max(0, m.hp / m.maxHp), 5);
    g.font = m.isBoss ? "900 12px 'Noto Sans KR', sans-serif" : "800 10.5px 'Noto Sans KR', sans-serif";
    g.textAlign = "center"; g.fillStyle = m.isBoss ? "#fde047" : "#e2e8f0";
    g.fillText(m.name, m.x, by - 4);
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
    g.fillText(`${state.player?.charName || "영주"} · LV.${state.player?.level || 1}`, px, py - 44);
    g.restore();
  }

  ensureDom();
  mountWorldLandmark();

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
