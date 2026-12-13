// 마이월드 (My World) — Frozen Abyss (프리즌 어비스) 독립 실내 던전 엔진 (1차: 1F ~ 2F)
// mode: "tower_interior" — 야외 Leaflet/OSM 레이어를 숨기고 별도의 내부 월드(#towerStage)를 구동하며
// 캐릭터(state.player: 스탯·장비·스킬·물약·인벤토리·골드·경험치)만 그대로 연동

export const FROZEN_ABYSS_LANDMARK = Object.freeze({
  id: "frozen_abyss",
  region: "Iceland",
  name: "Frozen Abyss",
  nameKo: "프리즌 어비스",
  entranceName: "Abyss Gate",
  lat: 64.1466,
  lng: -21.9426,
  maxFloor: 2,
  towerImg: "../assets/images/worldmap/dungeons/frozen_abyss_tower.png"
});

const FLOOR_THEMES = {
  1: {
    floor: 1,
    code: "1F",
    title: "얼어붙은 회랑",
    subtitle: "청회색 · 차가운 고성",
    bg: "#0b1320",
    floorBase: "#162233",
    floorAlt: "#1b2a3e",
    wallTop: "#2c3d52",
    wallFace: "#1c2a3b",
    wallEdge: "#5e7a96",
    accent: "#60a5fa",
    glow: "#38bdf8",
    fog: "rgba(14, 28, 46, 0.34)",
    width: 1500,
    height: 1100
  },
  2: {
    floor: 2,
    code: "2F",
    title: "빙결의 대성당",
    subtitle: "청회색·아이스 블루 · 수정과 빙하의 전초",
    bg: "#081426",
    floorBase: "#13263d",
    floorAlt: "#193352",
    wallTop: "#2b4666",
    wallFace: "#182d47",
    wallEdge: "#7dd3fc",
    accent: "#38bdf8",
    glow: "#7dd3fc",
    fog: "rgba(12, 34, 62, 0.32)",
    width: 1700,
    height: 1260
  }
};

function buildFloorData(floorNum, playerLevel = 1) {
  const lvScale = Math.max(1, 1 + (playerLevel - 1) * 0.12);
  if (floorNum === 1) {
    // 1F: 입구 전실(남) → 얼음 아치 → 중앙 회랑(수정 기둥·제단·상자) → 북쪽 성소(서리 기사단장 & 얼음 계단)
    const rooms = [
      { id: "vestibule", x: 560, y: 800, w: 380, h: 240, label: "Abyss Gate 전실" },
      { id: "corridor_s", x: 670, y: 690, w: 160, h: 120 },
      { id: "nave", x: 340, y: 390, w: 820, h: 320, label: "얼어붙은 회랑" },
      { id: "alcove_w", x: 140, y: 460, w: 220, h: 180, label: "얼음 제단" },
      { id: "alcove_e", x: 1140, y: 460, w: 220, h: 180, label: "빙결 보물실" },
      { id: "corridor_n", x: 670, y: 290, w: 160, h: 110 },
      { id: "sanctum", x: 470, y: 80, w: 560, h: 230, label: "서리 성소" }
    ];
    const arches = [
      { x: 750, y: 798, w: 140, orient: "h" },
      { x: 750, y: 702, w: 140, orient: "h" },
      { x: 750, y: 392, w: 140, orient: "h" },
      { x: 750, y: 302, w: 140, orient: "h" },
      { x: 345, y: 550, w: 110, orient: "v" },
      { x: 1155, y: 550, w: 110, orient: "v" }
    ];
    const pillars = [
      { x: 510, y: 465, r: 24, kind: "crystal" },
      { x: 990, y: 465, r: 24, kind: "crystal" },
      { x: 510, y: 635, r: 24, kind: "crystal" },
      { x: 990, y: 635, r: 24, kind: "crystal" },
      { x: 560, y: 185, r: 22, kind: "statue" },
      { x: 940, y: 185, r: 22, kind: "statue" }
    ];
    const props = [
      { id: "f1_portal", kind: "portal", x: 750, y: 965, r: 36, label: "출구 포털 (Abyss Gate)" },
      { id: "f1_altar", kind: "altar", x: 235, y: 550, r: 34, label: "얼음 제단 (MP 회복)", usedAt: 0 },
      { id: "f1_chest1", kind: "chest", x: 1260, y: 550, r: 26, opened: false, label: "얼음 보물 상자", reward: { gold: 450, iceCrystal: 2, frozenSoul: 0, abyssHeart: 0 } },
      { id: "f1_stairs", kind: "stairs", x: 750, y: 132, r: 42, label: "2F 얼음 계단" }
    ];
    const monsters = [
      makeMob("f1_sk1", "서리 해골 병사", "skeleton", 580, 560, 1, 950, 58, 120, 80, lvScale),
      makeMob("f1_sk2", "서리 해골 병사", "skeleton", 920, 560, 1, 950, 58, 120, 80, lvScale),
      makeMob("f1_wr1", "빙결 망령", "wraith", 640, 460, 1, 1200, 72, 160, 110, lvScale),
      makeMob("f1_wr2", "빙결 망령", "wraith", 860, 460, 1, 1200, 72, 160, 110, lvScale),
      makeMob("f1_cap", "서리 기사단장", "elite", 750, 225, 1, 3200, 118, 650, 380, lvScale, { isGoal: true, dropCrystal: 2, dropSoul: 1 })
    ];
    return {
      theme: FLOOR_THEMES[1],
      spawn: { x: 750, y: 890 },
      rooms,
      arches,
      pillars,
      props,
      monsters,
      goalText: "1F 목표: 서리 기사단장 처치 후 2F 얼음 계단 개방"
    };
  }

  // 2F: 도착 홀(남) → 이중 얼음 아치 → 빙결 대성당 본당(6 수정 기둥·조각상·제단·상자 2개) → 보스 왕좌(빙결의 감시자)
  const rooms = [
    { id: "landing", x: 660, y: 980, w: 380, h: 210, label: "2F 도착 계단실" },
    { id: "corridor_s", x: 765, y: 860, w: 170, h: 130 },
    { id: "cathedral", x: 350, y: 450, w: 1000, h: 420, label: "빙결의 대성당" },
    { id: "wing_w", x: 140, y: 540, w: 230, h: 240, label: "서쪽 수정 회랑" },
    { id: "wing_e", x: 1330, y: 540, w: 230, h: 240, label: "동쪽 빙하 회랑" },
    { id: "corridor_n", x: 750, y: 340, w: 200, h: 120 },
    { id: "throne", x: 480, y: 85, w: 740, h: 270, label: "감시자의 성소" }
  ];
  const arches = [
    { x: 850, y: 978, w: 150, orient: "h" },
    { x: 850, y: 868, w: 150, orient: "h" },
    { x: 850, y: 452, w: 170, orient: "h" },
    { x: 850, y: 352, w: 170, orient: "h" },
    { x: 355, y: 660, w: 130, orient: "v" },
    { x: 1345, y: 660, w: 130, orient: "v" }
  ];
  const pillars = [
    { x: 520, y: 535, r: 25, kind: "crystal" },
    { x: 850, y: 535, r: 25, kind: "crystal" },
    { x: 1180, y: 535, r: 25, kind: "crystal" },
    { x: 520, y: 780, r: 25, kind: "crystal" },
    { x: 1180, y: 780, r: 25, kind: "crystal" },
    { x: 600, y: 215, r: 24, kind: "statue" },
    { x: 1100, y: 215, r: 24, kind: "statue" }
  ];
  const props = [
    { id: "f2_portal", kind: "portal", x: 850, y: 1125, r: 36, label: "출구 포털 (Abyss Gate)" },
    { id: "f2_altar", kind: "altar", x: 850, y: 665, r: 36, label: "고대 빙결 제단 (HP·MP 회복)", usedAt: 0 },
    { id: "f2_chest_w", kind: "chest", x: 235, y: 660, r: 26, opened: false, label: "얼음 보물 상자", reward: { gold: 700, iceCrystal: 3, frozenSoul: 1, abyssHeart: 0 } },
    { id: "f2_chest_e", kind: "chest", x: 1465, y: 660, r: 26, opened: false, label: "얼음 보물 상자", reward: { gold: 700, iceCrystal: 3, frozenSoul: 1, abyssHeart: 0 } },
    { id: "f2_boss_chest", kind: "chest", x: 850, y: 135, r: 30, opened: false, locked: true, label: "심연의 보물 상자", reward: { gold: 2500, iceCrystal: 5, frozenSoul: 3, abyssHeart: 1 } }
  ];
  const monsters = [
    makeMob("f2_g1", "빙하 수호병", "sentinel", 620, 690, 2, 1850, 96, 260, 170, lvScale),
    makeMob("f2_g2", "빙하 수호병", "sentinel", 1080, 690, 2, 1850, 96, 260, 170, lvScale),
    makeMob("f2_w1", "고대 서리 사제", "wraith", 650, 560, 2, 1650, 108, 280, 190, lvScale),
    makeMob("f2_w2", "고대 서리 사제", "wraith", 1050, 560, 2, 1650, 108, 280, 190, lvScale),
    makeMob("f2_boss", "빙결의 감시자 (2F 보스)", "boss", 850, 225, 2, 7800, 165, 2200, 1200, lvScale, { isBoss: true, isGoal: true, dropCrystal: 4, dropSoul: 2, dropHeart: 1 })
  ];
  return {
    theme: FLOOR_THEMES[2],
    spawn: { x: 850, y: 1045 },
    rooms,
    arches,
    pillars,
    props,
    monsters,
    goalText: "2F 목표: 층 보스 '빙결의 감시자' 처치 및 심연의 보물 획득"
  };
}

function makeMob(id, name, kind, x, y, floor, baseHp, baseAtk, gold, exp, scale, extra = {}) {
  const maxHp = Math.round(baseHp * scale);
  return {
    id,
    name,
    kind,
    x,
    y,
    homeX: x,
    homeY: y,
    floor,
    hp: maxHp,
    maxHp,
    atk: Math.round(baseAtk * (0.85 + scale * 0.15)),
    gold,
    exp,
    r: kind === "boss" ? 34 : kind === "elite" ? 26 : 20,
    speed: kind === "boss" ? 96 : kind === "wraith" ? 112 : 88,
    dead: false,
    hitFlash: 0,
    frozenUntil: 0,
    lastAtkAt: 0,
    lastSkillAt: 0,
    telegraph: null,
    ...extra
  };
}

export function initFrozenAbyss(ctx) {
  const {
    state,
    map,
    L,
    SKILLS,
    CLASS_SKILLS,
    skillMpCost,
    calcStats,
    gainExp,
    updateHUD,
    saveLocal,
    showBanner,
    SFX,
    playTone,
    getPlayerSpriteUrl,
    onReturnToGate
  } = ctx;

  let mode = "overworld"; // "overworld" | "tower_interior"
  let currentFloor = 1;
  let floorData = null;
  let towerPos = { x: 750, y: 890, floor: 1, facing: 1 };
  let moveTarget = null;
  let targetMobId = null;
  let rafId = null;
  let lastFrameTs = 0;
  let particles = [];
  let vfxList = [];
  let floatNums = [];
  let projectiles = [];
  let keysDown = new Set();
  let runSummary = { gold: 0, exp: 0, iceCrystal: 0, frozenSoul: 0, abyssHeart: 0, kills: 0 };
  let playerImg = null;
  let playerImgUrl = "";
  let landmarkMarker = null;

  // Ensure player material bag exists
  function ensureAbyssBag() {
    if (!state.player) return { iceCrystal: 0, frozenSoul: 0, abyssHeart: 0 };
    if (!state.player.abyssMaterials) {
      state.player.abyssMaterials = { iceCrystal: 0, frozenSoul: 0, abyssHeart: 0 };
    }
    return state.player.abyssMaterials;
  }

  // ---------- 1. Worldmap Giant Landmark (Iceland · Abyss Gate) ----------
  function mountWorldLandmark() {
    if (!map || !L || landmarkMarker) return;
    const icon = L.divIcon({
      className: "fa-landmark-wrap",
      html: `
        <div class="fa-landmark" title="Frozen Abyss · Abyss Gate (클릭하여 입장)">
          <div class="fa-landmark-halo"></div>
          <img class="fa-landmark-img" src="${FROZEN_ABYSS_LANDMARK.towerImg}" alt="Frozen Abyss" />
          <div class="fa-landmark-plate">
            <span class="fa-lp-region">ICELAND</span>
            <strong>Frozen Abyss</strong>
            <small>Abyss Gate · 1~2F</small>
          </div>
        </div>
      `,
      iconSize: [148, 206],
      iconAnchor: [74, 178]
    });
    landmarkMarker = L.marker([FROZEN_ABYSS_LANDMARK.lat, FROZEN_ABYSS_LANDMARK.lng], {
      icon,
      zIndexOffset: 900
    }).addTo(map);
    landmarkMarker.on("click", (e) => {
      try { L.DomEvent.stopPropagation(e); } catch (_) {}
      openEntryModal();
    });
  }

  // ---------- 2. DOM Setup (#towerStage, Entry Modal, Loading Curtain) ----------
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
              <strong id="faFloorTitle">Frozen Abyss · 얼어붙은 회랑</strong>
              <small id="faFloorGoal">1F 목표: 서리 기사단장 처치</small>
            </div>
          </div>
          <div class="fa-top-actions">
            <div class="fa-mat-pills" id="faMatPills"></div>
            <button type="button" class="fa-btn fa-btn-ascend" id="faAscendBtn" style="display:none;">2F 계단 오르기</button>
            <button type="button" class="fa-btn fa-btn-exit" id="faExitBtn">나가기</button>
          </div>
        </div>
        <div class="fa-boss-bar" id="faBossBar" style="display:none;">
          <div class="fa-boss-head">
            <span id="faBossName">빙결의 감시자</span>
            <span id="faBossHpTxt">0 / 0</span>
          </div>
          <div class="fa-boss-track"><div class="fa-boss-fill" id="faBossFill"></div></div>
        </div>
        <div class="fa-hint-bar" id="faHintBar">바닥 클릭 또는 WASD 이동 · 몬스터 클릭/1~5 스킬 전투 · 포털 또는 우상단 [나가기]로 입구 복귀</div>
      `;
      document.body.appendChild(stage);
      stage.querySelector("#faExitBtn").addEventListener("click", () => exitTower());
      stage.querySelector("#faAscendBtn").addEventListener("click", () => ascendToNextFloor());
      bindCanvasInputs(stage.querySelector("#towerCanvas"));
    }

    if (!document.getElementById("faLoadingCurtain")) {
      const curtain = document.createElement("div");
      curtain.id = "faLoadingCurtain";
      curtain.innerHTML = `
        <div class="fa-load-card">
          <div class="fa-load-ring"></div>
          <div class="fa-load-sub" id="faLoadSub">ICELAND · ABYSS GATE</div>
          <div class="fa-load-title" id="faLoadTitle">Frozen Abyss 진입 중...</div>
        </div>
      `;
      document.body.appendChild(curtain);
    }

    if (!document.getElementById("frozenAbyssModal")) {
      const modal = document.createElement("div");
      modal.id = "frozenAbyssModal";
      modal.className = "modal-bg";
      modal.innerHTML = `
        <div class="modal-card fa-entry-card">
          <button type="button" class="modal-x-btn" id="faModalCloseX" aria-label="닫기">✕</button>
          <div class="fa-entry-hero">
            <img src="${FROZEN_ABYSS_LANDMARK.towerImg}" alt="Frozen Abyss" />
            <div class="fa-entry-head">
              <span class="fa-entry-tag">ICELAND · ABYSS GATE</span>
              <h3>Frozen Abyss (프리즌 어비스)</h3>
              <p>야외 월드와 분리된 독립 실내 빙결 던전. 현재 캐릭터의 스탯·장비·스킬·물약을 그대로 유지한 채 1F~2F을 공략합니다.</p>
            </div>
          </div>
          <div class="fa-entry-floors">
            <div class="fa-ef-item"><b>1F 얼어붙은 회랑</b><small>청회색 차가운 고성 · 서리 기사단장</small></div>
            <div class="fa-ef-item"><b>2F 빙결의 대성당</b><small>수정과 빙하 전초 · 층 보스 '빙결의 감시자'</small></div>
          </div>
          <div class="fa-entry-rewards" id="faEntryRewards"></div>
          <div class="fa-entry-btns">
            <button type="button" class="m-btn gold" id="faEnterBtn">Abyss Gate 들어가기 (1F)</button>
            <button type="button" class="m-btn ghost" id="faPanLandmarkBtn">아이슬란드 입구 보기</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
      modal.querySelector("#faModalCloseX").onclick = () => modal.classList.remove("open");
      modal.addEventListener("click", (e) => { if (e.target === modal) modal.classList.remove("open"); });
      modal.querySelector("#faEnterBtn").onclick = () => {
        modal.classList.remove("open");
        enterTower(1);
      };
      modal.querySelector("#faPanLandmarkBtn").onclick = () => {
        modal.classList.remove("open");
        if (map) map.setView([FROZEN_ABYSS_LANDMARK.lat, FROZEN_ABYSS_LANDMARK.lng], 15, { animate: true });
        showBanner("Iceland · Frozen Abyss (Abyss Gate) 위치로 이동했습니다.");
      };
    }
  }

  function openEntryModal() {
    ensureDom();
    const bag = ensureAbyssBag();
    const rewEl = document.getElementById("faEntryRewards");
    if (rewEl) {
      rewEl.innerHTML = `
        <div class="fa-rew-chip"><span>Ice Crystal</span><b>${bag.iceCrystal || 0}</b></div>
        <div class="fa-rew-chip"><span>Frozen Soul</span><b>${bag.frozenSoul || 0}</b></div>
        <div class="fa-rew-chip"><span>Abyss Heart</span><b>${bag.abyssHeart || 0}</b></div>
      `;
    }
    document.getElementById("frozenAbyssModal")?.classList.add("open");
  }

  // ---------- 3. World Transition Flow (Enter / Ascend / Exit) ----------
  function showLoading(sub, title, durationMs, onMid) {
    const c = document.getElementById("faLoadingCurtain");
    if (!c) { onMid?.(); return; }
    document.getElementById("faLoadSub").textContent = sub;
    document.getElementById("faLoadTitle").textContent = title;
    c.classList.add("show");
    setTimeout(() => {
      onMid?.();
      setTimeout(() => c.classList.remove("show"), Math.max(260, durationMs * 0.45));
    }, Math.max(240, durationMs * 0.55));
  }

  function loadFloor(floorNum) {
    currentFloor = floorNum;
    floorData = buildFloorData(floorNum, state.player?.level || 1);
    towerPos = { x: floorData.spawn.x, y: floorData.spawn.y, floor: floorNum, facing: 1 };
    moveTarget = null;
    targetMobId = null;
    vfxList = [];
    floatNums = [];
    projectiles = [];
    particles = [];
    for (let i = 0; i < 65; i++) {
      particles.push({
        x: Math.random() * floorData.theme.width,
        y: Math.random() * floorData.theme.height,
        vx: -14 - Math.random() * 22,
        vy: 18 + Math.random() * 28,
        sz: 1.5 + Math.random() * 2.6,
        a: 0.25 + Math.random() * 0.55
      });
    }
    syncPlayerSprite();
    refreshFloorHud();
  }

  function syncPlayerSprite() {
    try {
      const url = getPlayerSpriteUrl?.();
      if (url && url !== playerImgUrl) {
        playerImgUrl = url;
        const img = new Image();
        img.src = url;
        playerImg = img;
      }
    } catch (_) {}
  }

  function enterTower(startFloor = 1) {
    if (!state.player?.created) {
      showBanner("캐릭터 생성 후 Frozen Abyss에 입장할 수 있습니다.");
      return;
    }
    if (state.isDead || state.player.hp <= 0) {
      showBanner("부활 후 Frozen Abyss에 입장할 수 있습니다.");
      return;
    }
    ensureDom();
    runSummary = { gold: 0, exp: 0, iceCrystal: 0, frozenSoul: 0, abyssHeart: 0, kills: 0 };
    showLoading("ICELAND · ABYSS GATE", `Frozen Abyss ${startFloor}F 진입 중...`, 780, () => {
      mode = "tower_interior";
      document.body.classList.add("tower-interior-mode");
      document.getElementById("towerStage")?.classList.add("open");
      loadFloor(startFloor);
      startLoop();
      if (playTone) playTone(260, 0.22, "sine", 0.12, 0, 520);
      showBanner(`Frozen Abyss ${startFloor}F — ${floorData.theme.title}에 진입했습니다.`, 3500, "ok");
    });
  }

  function ascendToNextFloor() {
    if (mode !== "tower_interior") return;
    if (currentFloor >= FROZEN_ABYSS_LANDMARK.maxFloor) {
      showBanner("현재 1차 업데이트는 2F까지 개방되어 있습니다. 포털이나 [나가기]로 귀환하세요!");
      return;
    }
    if (!isFloorGoalCleared()) {
      showBanner("층 목표를 완료해야 상층 얼음 계단의 봉인이 해제됩니다.");
      return;
    }
    const nextF = currentFloor + 1;
    showLoading(`FROZEN ABYSS · ${currentFloor}F → ${nextF}F`, `${nextF}F 빙결의 대성당으로 등반 중...`, 760, () => {
      loadFloor(nextF);
      if (playTone) playTone(330, 0.25, "triangle", 0.13, 0, 660);
      showBanner(`Frozen Abyss ${nextF}F — ${floorData.theme.title}에 도달했습니다!`, 3800, "ok");
    });
  }

  function exitTower(reasonMsg = null) {
    if (mode !== "tower_interior") return;
    showLoading("ABYSS GATE · RETURN", "아이슬란드 탑 입구로 복귀 중...", 620, () => {
      stopLoop();
      mode = "overworld";
      keysDown.clear();
      document.body.classList.remove("tower-interior-mode");
      document.getElementById("towerStage")?.classList.remove("open");
      try { map?.invalidateSize(); } catch (_) {}
      if (typeof onReturnToGate === "function") {
        onReturnToGate(FROZEN_ABYSS_LANDMARK.lat, FROZEN_ABYSS_LANDMARK.lng);
      }
      updateHUD?.();
      saveLocal?.();
      const summary = reasonMsg || `Abyss Gate 복귀 완료 · 획득: +${runSummary.gold.toLocaleString()}G, Ice Crystal +${runSummary.iceCrystal}, Frozen Soul +${runSummary.frozenSoul}${runSummary.abyssHeart ? `, Abyss Heart +${runSummary.abyssHeart}` : ""}`;
      showBanner(summary, 5200, "ok");
    });
  }

  function isFloorGoalCleared() {
    if (!floorData) return false;
    const goalMobs = floorData.monsters.filter((m) => m.isGoal);
    return goalMobs.length > 0 && goalMobs.every((m) => m.dead);
  }

  function refreshFloorHud() {
    if (!floorData) return;
    const cleared = isFloorGoalCleared();
    const codeEl = document.getElementById("faFloorCode");
    const titleEl = document.getElementById("faFloorTitle");
    const goalEl = document.getElementById("faFloorGoal");
    const ascBtn = document.getElementById("faAscendBtn");
    if (codeEl) codeEl.textContent = floorData.theme.code;
    if (titleEl) titleEl.textContent = `Frozen Abyss · ${floorData.theme.title}`;
    if (goalEl) {
      if (cleared && currentFloor < FROZEN_ABYSS_LANDMARK.maxFloor) {
        goalEl.textContent = "봉인 해제! 북쪽 얼음 계단으로 올라가세요";
        goalEl.classList.add("cleared");
      } else if (cleared) {
        goalEl.textContent = "2F 클리어! 심연의 보물 상자를 열고 포털로 귀환하세요";
        goalEl.classList.add("cleared");
      } else {
        const alive = floorData.monsters.filter((m) => !m.dead).length;
        goalEl.textContent = `${floorData.goalText} (잔여 몬스터 ${alive})`;
        goalEl.classList.remove("cleared");
      }
    }
    if (ascBtn) {
      ascBtn.style.display = cleared && currentFloor < FROZEN_ABYSS_LANDMARK.maxFloor ? "inline-flex" : "none";
    }
    const bag = ensureAbyssBag();
    const pills = document.getElementById("faMatPills");
    if (pills) {
      pills.innerHTML = `
        <span title="Ice Crystal">IC <b>${bag.iceCrystal || 0}</b></span>
        <span title="Frozen Soul">FS <b>${bag.frozenSoul || 0}</b></span>
        <span title="Abyss Heart">AH <b>${bag.abyssHeart || 0}</b></span>
      `;
    }
    // Boss HP Bar
    const boss = floorData.monsters.find((m) => (m.isBoss || m.isGoal) && !m.dead);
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

  // ---------- 4. Collision Detection (Rooms + Pillars) ----------
  function isWalkable(x, y, r = 16) {
    if (!floorData) return false;
    // Must lie inside at least one room rectangle (with slight margin)
    const insideRoom = floorData.rooms.some(
      (rm) => x >= rm.x + r && x <= rm.x + rm.w - r && y >= rm.y + r && y <= rm.y + rm.h - r
    );
    if (!insideRoom) return false;
    // Must not collide with solid crystal pillars / statues
    for (const p of floorData.pillars) {
      if (Math.hypot(x - p.x, y - p.y) < p.r + r) return false;
    }
    return true;
  }

  function tryMoveEntity(ent, dx, dy, r = 16) {
    const nx = ent.x + dx;
    const ny = ent.y + dy;
    if (isWalkable(nx, ny, r)) {
      ent.x = nx;
      ent.y = ny;
      return true;
    }
    // Smooth wall sliding along X or Y axis
    let moved = false;
    if (Math.abs(dx) > 0.01 && isWalkable(ent.x + dx, ent.y, r)) {
      ent.x += dx;
      moved = true;
    }
    if (Math.abs(dy) > 0.01 && isWalkable(ent.x, ent.y + dy, r)) {
      ent.y += dy;
      moved = true;
    }
    return moved;
  }

  // ---------- 5. Player Combat & Class Skill Integration ----------
  function getNearestAliveMob(maxDist = 9999) {
    if (!floorData) return null;
    let best = null;
    let bestD = maxDist;
    for (const m of floorData.monsters) {
      if (m.dead) continue;
      const d = Math.hypot(m.x - towerPos.x, m.y - towerPos.y);
      if (d < bestD) { bestD = d; best = m; }
    }
    return best;
  }

  function addFloat(x, y, text, color = "#fde047", big = false) {
    floatNums.push({ x, y, text, color, big, born: performance.now(), ttl: 900 });
  }

  function addVfx(kind, x, y, color, radius = 70) {
    vfxList.push({ kind, x, y, color, radius, born: performance.now(), ttl: kind === "meteor" ? 560 : 420 });
  }

  function handleMonsterKilled(m) {
    m.dead = true;
    runSummary.kills += 1;
    runSummary.gold += m.gold;
    runSummary.exp += m.exp;
    state.player.gold = (state.player.gold || 0) + m.gold;
    try { gainExp?.(m.exp); } catch (_) {}

    const bag = ensureAbyssBag();
    if (m.dropCrystal) { bag.iceCrystal += m.dropCrystal; runSummary.iceCrystal += m.dropCrystal; }
    if (m.dropSoul) { bag.frozenSoul += m.dropSoul; runSummary.frozenSoul += m.dropSoul; }
    if (m.dropHeart) { bag.abyssHeart += m.dropHeart; runSummary.abyssHeart += m.dropHeart; }

    addFloat(m.x, m.y - 26, `+${m.gold}G  +${m.exp} EXP`, "#fde047", true);
    if (m.dropCrystal || m.dropSoul || m.dropHeart) {
      const parts = [];
      if (m.dropCrystal) parts.push(`Ice Crystal +${m.dropCrystal}`);
      if (m.dropSoul) parts.push(`Frozen Soul +${m.dropSoul}`);
      if (m.dropHeart) parts.push(`Abyss Heart +${m.dropHeart}`);
      addFloat(m.x, m.y - 46, parts.join(" · "), "#7dd3fc", true);
    }
    if (SFX?.drop) SFX.drop();

    // Unlock 2F boss chest if 2F boss killed
    if (m.isBoss && floorData) {
      const bc = floorData.props.find((p) => p.id === "f2_boss_chest");
      if (bc) bc.locked = false;
      showBanner("2F 보스 '빙결의 감시자' 격파! 심연의 보물 상자 봉인이 해제되었습니다!", 5000, "ok");
    } else if (m.isGoal && currentFloor === 1) {
      showBanner("서리 기사단장 격파! 북쪽 2F 얼음 계단의 봉인이 해제되었습니다!", 4500, "ok");
    }
    updateHUD?.();
    saveLocal?.();
    refreshFloorHud();
  }

  function castSkill(skillId) {
    if (mode !== "tower_interior" || !floorData || !state.player?.created) return false;
    const sk = SKILLS[skillId];
    if (!sk || state.player.hp <= 0) return false;
    const allowed = CLASS_SKILLS[state.player.charClass] || CLASS_SKILLS.valkyrie_knight;
    if (!allowed.includes(skillId)) return false;

    const now = Date.now();
    if ((state.skillCooldowns[skillId] || 0) > now) return true;
    const dNow = calcStats();
    const mpCost = skillMpCost(sk, dNow.maxMp);
    if (state.player.mp < mpCost) {
      showBanner(`MP가 부족합니다! (${sk.name}: MP ${mpCost} 필요)`);
      return true;
    }

    state.player.mp -= mpCost;
    const braveMult = now < (state.player.braveBuffUntil || 0) ? 0.5 : 1.0;
    state.skillCooldowns[skillId] = now + Math.round(sk.cd * braveMult);

    // Heal / Buff skills
    if (sk.kind === "heal" || sk.kind === "buff") {
      if (sk.kind === "heal") {
        const healAmt = Math.round(dNow.maxHp * (sk.healPct || 0.3));
        state.player.hp = Math.min(dNow.maxHp, state.player.hp + healAmt);
        addFloat(towerPos.x, towerPos.y - 32, `+${healAmt.toLocaleString()} HP`, "#4ade80", true);
      } else if (sk.buff) {
        state.player.skillBuff = { ...sk.buff, until: now + (sk.buff.ms || 8000) };
        addFloat(towerPos.x, towerPos.y - 32, sk.name, "#fde047", true);
      }
      addVfx("ring", towerPos.x, towerPos.y, sk.color || "#4ade80", 78);
      if (SFX?.heal) SFX.heal();
      updateHUD?.();
      return true;
    }

    // Attack skills
    const rangePx = Math.max(125, (sk.radiusM || 30) * 5.2);
    let target = floorData.monsters.find((m) => m.id === targetMobId && !m.dead);
    if (!target || Math.hypot(target.x - towerPos.x, target.y - towerPos.y) > rangePx + 140) {
      target = getNearestAliveMob(rangePx + 120);
    }

    const cx = target ? target.x : towerPos.x + towerPos.facing * 70;
    const cy = target ? target.y : towerPos.y;
    if (target) towerPos.facing = target.x >= towerPos.x ? 1 : -1;

    // Soulshot bonus
    let ssMult = 1.0;
    if (state.player.soulshotEnabled !== false && (state.player.consumables?.soulshot || 0) > 0) {
      state.player.consumables.soulshot -= 1;
      ssMult = 1.5;
    }
    const buffAtk = (state.player.skillBuff && state.player.skillBuff.until > now && state.player.skillBuff.atk) ? state.player.skillBuff.atk : 1;
    const hitRadius = Math.max(82, (sk.radiusM || 25) * 3.2);
    addVfx(sk.fx || "slash", cx, cy, sk.color || "#fde047", hitRadius);
    if (playTone) playTone(sk.fx === "meteor" ? 130 : 320, 0.14, "sawtooth", 0.1, 0, 90);

    let hitCount = 0;
    for (const m of floorData.monsters) {
      if (m.dead) continue;
      if (Math.hypot(m.x - cx, m.y - cy) <= hitRadius + m.r) {
        const isCrit = Math.random() < Math.min(0.45, (dNow.crit || 10) / 100);
        const dmg = Math.max(12, Math.round(dNow.atk * (sk.mult || 1) * ssMult * buffAtk * (isCrit ? 1.65 : 1) * (0.92 + Math.random() * 0.16)));
        m.hp -= dmg;
        m.hitFlash = performance.now() + 140;
        if (sk.freezeMs) m.frozenUntil = now + sk.freezeMs;
        addFloat(m.x + (Math.random() - 0.5) * 20, m.y - 24, isCrit ? `CRIT ${dmg}` : `${dmg}`, isCrit ? "#fde047" : "#f8fafc", isCrit);
        hitCount += 1;
        if (m.hp <= 0) handleMonsterKilled(m);
      }
    }
    if (hitCount === 0 && target) {
      // Move closer automatically if out of range
      moveTarget = { x: target.x, y: target.y };
    }
    updateHUD?.();
    refreshFloorHud();
    return true;
  }

  // ---------- 6. Prop Interactions (Portal, Altar, Chest, Stairs) ----------
  function interactProp(p) {
    if (!p) return;
    if (p.kind === "portal") {
      exitTower();
      return;
    }
    if (p.kind === "stairs") {
      ascendToNextFloor();
      return;
    }
    if (p.kind === "altar") {
      const now = Date.now();
      if (now - (p.usedAt || 0) < 15000) {
        showBanner("얼음 제단의 마력이 충전 중입니다...");
        return;
      }
      p.usedAt = now;
      const d = calcStats();
      const mpGain = Math.round(d.maxMp * 0.6);
      const hpGain = currentFloor >= 2 ? Math.round(d.maxHp * 0.35) : 0;
      state.player.mp = Math.min(d.maxMp, state.player.mp + mpGain);
      if (hpGain) state.player.hp = Math.min(d.maxHp, state.player.hp + hpGain);
      addVfx("ring", p.x, p.y, "#7dd3fc", 88);
      addFloat(towerPos.x, towerPos.y - 32, hpGain ? `+${hpGain} HP / +${mpGain} MP` : `+${mpGain} MP`, "#7dd3fc", true);
      if (SFX?.heal) SFX.heal();
      updateHUD?.();
      return;
    }
    if (p.kind === "chest") {
      if (p.locked) {
        showBanner("2F 보스 '빙결의 감시자'를 처치해야 심연의 보물 상자가 열립니다!");
        return;
      }
      if (p.opened) return;
      p.opened = true;
      const r = p.reward || {};
      const bag = ensureAbyssBag();
      if (r.gold) { state.player.gold = (state.player.gold || 0) + r.gold; runSummary.gold += r.gold; }
      if (r.iceCrystal) { bag.iceCrystal += r.iceCrystal; runSummary.iceCrystal += r.iceCrystal; }
      if (r.frozenSoul) { bag.frozenSoul += r.frozenSoul; runSummary.frozenSoul += r.frozenSoul; }
      if (r.abyssHeart) { bag.abyssHeart += r.abyssHeart; runSummary.abyssHeart += r.abyssHeart; }
      addVfx("ring", p.x, p.y, "#fde047", 95);
      const parts = [];
      if (r.gold) parts.push(`+${r.gold.toLocaleString()}G`);
      if (r.iceCrystal) parts.push(`Ice Crystal +${r.iceCrystal}`);
      if (r.frozenSoul) parts.push(`Frozen Soul +${r.frozenSoul}`);
      if (r.abyssHeart) parts.push(`Abyss Heart +${r.abyssHeart}`);
      addFloat(p.x, p.y - 28, parts.join(" · "), "#fde047", true);
      showBanner(`보물 상자 개봉: ${parts.join(", ")}`, 4200, "ok");
      if (SFX?.drop) SFX.drop();
      updateHUD?.();
      saveLocal?.();
      refreshFloorHud();
    }
  }

  // ---------- 7. Input Binding (Mouse/Touch + WASD) ----------
  function bindCanvasInputs(canvas) {
    canvas.addEventListener("pointerdown", (e) => {
      if (mode !== "tower_interior" || !floorData) return;
      const rect = canvas.getBoundingClientRect();
      const camX = towerPos.x - rect.width / 2;
      const camY = towerPos.y - rect.height / 2;
      const wx = e.clientX - rect.left + camX;
      const wy = e.clientY - rect.top + camY;

      // 1) Clicked a monster?
      for (const m of floorData.monsters) {
        if (!m.dead && Math.hypot(wx - m.x, wy - m.y) <= m.r + 22) {
          targetMobId = m.id;
          const d = Math.hypot(m.x - towerPos.x, m.y - towerPos.y);
          if (d <= 145) {
            const firstSkill = (CLASS_SKILLS[state.player?.charClass] || CLASS_SKILLS.valkyrie_knight)[0];
            castSkill(firstSkill);
          } else {
            moveTarget = { x: m.x, y: m.y };
          }
          return;
        }
      }
      // 2) Clicked an interactive prop?
      for (const p of floorData.props) {
        if (Math.hypot(wx - p.x, wy - p.y) <= p.r + 20) {
          if (Math.hypot(towerPos.x - p.x, towerPos.y - p.y) <= p.r + 65) {
            interactProp(p);
          } else {
            moveTarget = { x: p.x, y: p.y, interactPropId: p.id };
          }
          return;
        }
      }
      // 3) Move to floor point
      moveTarget = { x: wx, y: wy };
      addVfx("tap", wx, wy, "#7dd3fc", 24);
    });

    window.addEventListener("keydown", (e) => {
      if (mode !== "tower_interior") return;
      const tag = (e.target?.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea") return;
      if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
        keysDown.add(e.code);
        moveTarget = null;
      }
    });
    window.addEventListener("keyup", (e) => { keysDown.delete(e.code); });
  }

  // ---------- 8. Main 60fps Update & Gothic Ice Cathedral Renderer ----------
  function startLoop() {
    stopLoop();
    lastFrameTs = performance.now();
    const tick = (ts) => {
      if (mode !== "tower_interior") return;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastFrameTs) / 1000));
      lastFrameTs = ts;
      updateSim(dt, ts);
      renderFrame(ts);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  }

  function stopLoop() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  }

  function updateSim(dt, ts) {
    if (!floorData || !state.player) return;
    const now = Date.now();
    const greenMult = now < (state.player.greenBuffUntil || 0) ? 1.55 : 1.0;
    const moveSpeed = 235 * greenMult;

    // 1. Player movement (WASD or click-to-move)
    let vx = 0, vy = 0;
    if (keysDown.has("KeyW") || keysDown.has("ArrowUp")) vy -= 1;
    if (keysDown.has("KeyS") || keysDown.has("ArrowDown")) vy += 1;
    if (keysDown.has("KeyA") || keysDown.has("ArrowLeft")) vx -= 1;
    if (keysDown.has("KeyD") || keysDown.has("ArrowRight")) vx += 1;

    if (vx !== 0 || vy !== 0) {
      const len = Math.hypot(vx, vy);
      vx = (vx / len) * moveSpeed * dt;
      vy = (vy / len) * moveSpeed * dt;
      if (vx !== 0) towerPos.facing = vx >= 0 ? 1 : -1;
      tryMoveEntity(towerPos, vx, vy, 16);
    } else if (moveTarget) {
      const dx = moveTarget.x - towerPos.x;
      const dy = moveTarget.y - towerPos.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 12) {
        const pid = moveTarget.interactPropId;
        moveTarget = null;
        if (pid) {
          const p = floorData.props.find((x) => x.id === pid);
          if (p) interactProp(p);
        }
      } else {
        const step = Math.min(dist, moveSpeed * dt);
        const mx = (dx / dist) * step;
        const my = (dy / dist) * step;
        if (mx !== 0) towerPos.facing = mx >= 0 ? 1 : -1;
        const moved = tryMoveEntity(towerPos, mx, my, 16);
        if (!moved) moveTarget = null;
      }
    }

    // Auto-open unlocked chest on proximity
    for (const p of floorData.props) {
      if (p.kind === "chest" && !p.opened && !p.locked && Math.hypot(towerPos.x - p.x, towerPos.y - p.y) < p.r + 24) {
        interactProp(p);
      }
    }

    // 2. Monster AI & Boss Patterns
    const dStats = calcStats();
    for (const m of floorData.monsters) {
      if (m.dead) continue;
      if (m.frozenUntil > now) continue;

      const dx = towerPos.x - m.x;
      const dy = towerPos.y - m.y;
      const dist = Math.hypot(dx, dy);
      const aggroRange = m.isBoss ? 440 : m.isGoal ? 360 : 300;

      // Boss telegraphed Frost Nova & Ice Lance
      if (m.telegraph) {
        if (ts >= m.telegraph.fireAt) {
          const tg = m.telegraph;
          m.telegraph = null;
          addVfx("ice", tg.x, tg.y, "#38bdf8", tg.r);
          if (Math.hypot(towerPos.x - tg.x, towerPos.y - tg.y) <= tg.r + 14) {
            applyPlayerDamage(Math.round(m.atk * 1.45), dStats.def, "서리 파동");
          }
        }
        continue;
      }

      if (m.isBoss && dist < 340 && now - m.lastSkillAt > 5200) {
        m.lastSkillAt = now;
        if (Math.random() < 0.55) {
          m.telegraph = { x: towerPos.x, y: towerPos.y, r: 105, born: ts, fireAt: ts + 1150 };
          addFloat(m.x, m.y - 42, "서리 파동 시전!", "#7dd3fc", true);
          continue;
        } else {
          const len = Math.max(1, dist);
          projectiles.push({
            x: m.x, y: m.y,
            vx: (dx / len) * 340, vy: (dy / len) * 340,
            dmg: Math.round(m.atk * 1.25),
            born: ts, ttl: 1900
          });
        }
      }

      if (dist < aggroRange && dist > m.r + 24) {
        const step = m.speed * dt;
        tryMoveEntity(m, (dx / dist) * step, (dy / dist) * step, m.r * 0.72);
      } else if (dist <= m.r + 28 && now - m.lastAtkAt > (m.isBoss ? 1250 : 1450)) {
        m.lastAtkAt = now;
        applyPlayerDamage(m.atk, dStats.def, m.name);
      }
    }

    // 3. Boss Projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (ts - pr.born > pr.ttl || !isWalkable(pr.x, pr.y, 4)) {
        projectiles.splice(i, 1);
        continue;
      }
      if (Math.hypot(pr.x - towerPos.x, pr.y - towerPos.y) < 22) {
        applyPlayerDamage(pr.dmg, dStats.def, "빙결 창");
        addVfx("ice", pr.x, pr.y, "#7dd3fc", 42);
        projectiles.splice(i, 1);
      }
    }

    // 4. Passive MP regen inside dungeon + snow particles
    if (state.player.mp < dStats.maxMp) {
      state.player.mp = Math.min(dStats.maxMp, state.player.mp + dStats.maxMp * 0.015 * dt);
    }
    for (const pt of particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.x < 0) pt.x += floorData.theme.width;
      if (pt.y > floorData.theme.height) pt.y -= floorData.theme.height;
    }

    // Update skill cooldown badges on bottom dock
    document.querySelectorAll(".skill-dock [data-skill]").forEach((btn) => {
      const id = btn.dataset.skill;
      const rem = Math.max(0, (state.skillCooldowns[id] || 0) - now);
      const cdEl = btn.querySelector(".slot-cd-txt");
      if (rem > 0) {
        btn.classList.add("cd");
        if (cdEl) cdEl.textContent = (rem / 1000).toFixed(1);
      } else {
        btn.classList.remove("cd");
      }
    });
  }

  function applyPlayerDamage(rawAtk, def, srcName) {
    const buffDef = (state.player.skillBuff && state.player.skillBuff.until > Date.now() && state.player.skillBuff.def) ? state.player.skillBuff.def : 1;
    const dmg = Math.max(8, Math.round(rawAtk - (def * buffDef * 0.45)));
    state.player.hp = Math.max(0, state.player.hp - dmg);
    addFloat(towerPos.x, towerPos.y - 34, `-${dmg}`, "#fb7185", false);
    if (playTone) playTone(160, 0.09, "square", 0.09, 0, 80);
    updateHUD?.();
    if (state.player.hp <= 0) {
      // Safe retreat to Abyss Gate with 30% HP so player never gets soft-locked
      const d = calcStats();
      state.player.hp = Math.max(100, Math.round(d.maxHp * 0.3));
      exitTower(`${srcName}에게 쓰러져 Abyss Gate 입구로 긴급 철수했습니다. (획득 보상 유지)`);
    }
  }

  function renderFrame(ts) {
    const canvas = document.getElementById("towerCanvas");
    if (!canvas || !floorData) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    const g = canvas.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    const th = floorData.theme;
    g.fillStyle = th.bg;
    g.fillRect(0, 0, w, h);

    const camX = towerPos.x - w / 2;
    const camY = towerPos.y - h / 2;
    g.save();
    g.translate(-camX, -camY);

    // 1. Gothic Stone Walls (Extruded outer rim behind rooms)
    const wallThick = 24;
    g.fillStyle = th.wallFace;
    for (const rm of floorData.rooms) {
      g.fillRect(rm.x - wallThick, rm.y - wallThick - 14, rm.w + wallThick * 2, rm.h + wallThick * 2 + 14);
    }
    g.fillStyle = th.wallTop;
    for (const rm of floorData.rooms) {
      g.fillRect(rm.x - wallThick, rm.y - wallThick - 14, rm.w + wallThick * 2, 18);
    }

    // 2. Frozen Stone Flagstone Floor + Frost Cracks
    for (const rm of floorData.rooms) {
      g.fillStyle = th.floorBase;
      g.fillRect(rm.x, rm.y, rm.w, rm.h);
      const tile = 48;
      g.fillStyle = th.floorAlt;
      for (let tx = rm.x; tx < rm.x + rm.w; tx += tile) {
        for (let ty = rm.y; ty < rm.y + rm.h; ty += tile) {
          if (((Math.floor(tx / tile) + Math.floor(ty / tile)) & 1) === 0) {
            g.fillRect(tx, ty, Math.min(tile, rm.x + rm.w - tx), Math.min(tile, rm.y + rm.h - ty));
          }
        }
      }
      // Subtle translucent ice sheen & gothic border
      g.strokeStyle = "rgba(125, 211, 252, 0.16)";
      g.lineWidth = 1.5;
      g.strokeRect(rm.x + 1, rm.y + 1, rm.w - 2, rm.h - 2);
      if (rm.label) {
        g.fillStyle = "rgba(186, 230, 253, 0.16)";
        g.font = "900 13px 'Noto Sans KR', sans-serif";
        g.textAlign = "center";
        g.fillText(rm.label, rm.x + rm.w / 2, rm.y + 24);
      }
    }

    // 3. Ice Arches connecting rooms & corridors
    for (const a of floorData.arches) {
      g.save();
      g.strokeStyle = th.wallEdge;
      g.lineWidth = 5;
      if (a.orient === "h") {
        g.beginPath();
        g.moveTo(a.x - a.w / 2, a.y);
        g.quadraticCurveTo(a.x, a.y - 22, a.x + a.w / 2, a.y);
        g.stroke();
      } else {
        g.beginPath();
        g.moveTo(a.x, a.y - a.w / 2);
        g.quadraticCurveTo(a.x - 18, a.y, a.x, a.y + a.w / 2);
        g.stroke();
      }
      g.restore();
    }

    // 4. Interactive Props (Portal, Altar, Chest, Stairs)
    const goalCleared = isFloorGoalCleared();
    for (const p of floorData.props) {
      drawProp(g, p, ts, goalCleared);
    }

    // 5. Magic Crystal Pillars & Ice Statues (with blue flame glow)
    const pulse = 0.8 + 0.2 * Math.sin(ts * 0.004);
    for (const pl of floorData.pillars) {
      // Radial blue crystal lightmap
      const rg = g.createRadialGradient(pl.x, pl.y, 4, pl.x, pl.y, pl.kind === "crystal" ? 135 * pulse : 70);
      rg.addColorStop(0, pl.kind === "crystal" ? "rgba(56, 189, 248, 0.32)" : "rgba(148, 163, 184, 0.18)");
      rg.addColorStop(1, "rgba(56, 189, 248, 0)");
      g.fillStyle = rg;
      g.beginPath();
      g.arc(pl.x, pl.y, pl.kind === "crystal" ? 135 : 70, 0, Math.PI * 2);
      g.fill();

      // Ground shadow
      g.fillStyle = "rgba(2, 6, 18, 0.65)";
      g.beginPath();
      g.ellipse(pl.x, pl.y + 8, pl.r + 4, pl.r * 0.55, 0, 0, Math.PI * 2);
      g.fill();

      // Pillar column
      g.fillStyle = pl.kind === "crystal" ? "#1e3a5f" : "#334155";
      g.strokeStyle = pl.kind === "crystal" ? "#7dd3fc" : "#94a3b8";
      g.lineWidth = 2;
      g.beginPath();
      g.arc(pl.x, pl.y - 6, pl.r * 0.78, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      // Glowing crystal core
      if (pl.kind === "crystal") {
        g.fillStyle = "#bae6fd";
        g.beginPath();
        g.moveTo(pl.x, pl.y - 28);
        g.lineTo(pl.x + 9, pl.y - 10);
        g.lineTo(pl.x, pl.y - 2);
        g.lineTo(pl.x - 9, pl.y - 10);
        g.closePath();
        g.fill();
      }
    }

    // 6. Boss Telegraphs
    for (const m of floorData.monsters) {
      if (!m.dead && m.telegraph) {
        const tg = m.telegraph;
        const prog = Math.min(1, (ts - tg.born) / Math.max(1, tg.fireAt - tg.born));
        g.fillStyle = `rgba(56, 189, 248, ${0.12 + prog * 0.22})`;
        g.beginPath();
        g.arc(tg.x, tg.y, tg.r, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = "#7dd3fc";
        g.lineWidth = 2.5;
        g.beginPath();
        g.arc(tg.x, tg.y, tg.r * prog, 0, Math.PI * 2);
        g.stroke();
      }
    }

    // 7. Monsters
    for (const m of floorData.monsters) {
      if (!m.dead) drawMonster(g, m, ts);
    }

    // 8. Projectiles
    for (const pr of projectiles) {
      g.fillStyle = "#e0f2fe";
      g.shadowColor = "#38bdf8";
      g.shadowBlur = 12;
      g.beginPath();
      g.arc(pr.x, pr.y, 7, 0, Math.PI * 2);
      g.fill();
      g.shadowBlur = 0;
    }

    // 9. Player Character
    drawPlayer(g, ts);

    // 10. Skill VFX
    for (let i = vfxList.length - 1; i >= 0; i--) {
      const v = vfxList[i];
      const p = (ts - v.born) / v.ttl;
      if (p >= 1) { vfxList.splice(i, 1); continue; }
      g.save();
      g.globalAlpha = 1 - p;
      g.strokeStyle = v.color;
      g.lineWidth = v.kind === "meteor" ? 6 : 3.5;
      g.beginPath();
      g.arc(v.x, v.y, v.radius * (0.3 + p * 0.85), 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = v.color;
      g.globalAlpha = (1 - p) * 0.25;
      g.fill();
      g.restore();
    }

    // 11. Floating Damage & Reward Text
    for (let i = floatNums.length - 1; i >= 0; i--) {
      const fn = floatNums[i];
      const p = (ts - fn.born) / fn.ttl;
      if (p >= 1) { floatNums.splice(i, 1); continue; }
      g.save();
      g.globalAlpha = 1 - p;
      g.font = fn.big ? "900 15px 'Noto Sans KR', sans-serif" : "800 13px 'JetBrains Mono', monospace";
      g.textAlign = "center";
      g.strokeStyle = "rgba(0,0,0,0.85)";
      g.lineWidth = 3;
      g.strokeText(fn.text, fn.x, fn.y - p * 36);
      g.fillStyle = fn.color;
      g.fillText(fn.text, fn.x, fn.y - p * 36);
      g.restore();
    }

    // 12. Snow / Ice Crystal Ambient Particles
    g.fillStyle = "#e0f2fe";
    for (const pt of particles) {
      g.globalAlpha = pt.a;
      g.beginPath();
      g.arc(pt.x, pt.y, pt.sz, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    g.restore();

    // 13. Atmospheric Dungeon Vignette & Frost Fog
    const vig = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.72);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(3, 8, 18, 0.72)");
    g.fillStyle = vig;
    g.fillRect(0, 0, w, h);
  }

  function drawProp(g, p, ts, goalCleared) {
    g.save();
    if (p.kind === "portal") {
      const ang = ts * 0.0025;
      const rg = g.createRadialGradient(p.x, p.y, 6, p.x, p.y, 44);
      rg.addColorStop(0, "rgba(224, 242, 254, 0.9)");
      rg.addColorStop(0.55, "rgba(56, 189, 248, 0.5)");
      rg.addColorStop(1, "rgba(14, 116, 144, 0)");
      g.fillStyle = rg;
      g.beginPath();
      g.arc(p.x, p.y, 44, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#7dd3fc";
      g.lineWidth = 2.5;
      g.setLineDash([8, 6]);
      g.beginPath();
      g.arc(p.x, p.y, 28, ang, ang + Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
    } else if (p.kind === "stairs") {
      const unlocked = goalCleared;
      g.fillStyle = unlocked ? "rgba(56, 189, 248, 0.25)" : "rgba(71, 85, 105, 0.35)";
      g.strokeStyle = unlocked ? "#7dd3fc" : "#64748b";
      g.lineWidth = 2;
      g.fillRect(p.x - 42, p.y - 26, 84, 52);
      g.strokeRect(p.x - 42, p.y - 26, 84, 52);
      for (let i = 0; i < 4; i++) {
        g.fillStyle = unlocked ? `rgba(186, 230, 253, ${0.22 + i * 0.14})` : "rgba(148, 163, 184, 0.22)";
        g.fillRect(p.x - 36, p.y + 12 - i * 11, 72, 8);
      }
      if (!unlocked) {
        g.strokeStyle = "#f43f5e";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(p.x - 38, p.y - 22); g.lineTo(p.x + 38, p.y + 22);
        g.moveTo(p.x + 38, p.y - 22); g.lineTo(p.x - 38, p.y + 22);
        g.stroke();
      }
    } else if (p.kind === "altar") {
      g.strokeStyle = "#38bdf8";
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(p.x, p.y, 32, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = "#1e3a5f";
      g.fillRect(p.x - 18, p.y - 12, 36, 24);
      g.fillStyle = "#bae6fd";
      g.beginPath();
      g.arc(p.x, p.y - 2, 7, 0, Math.PI * 2);
      g.fill();
    } else if (p.kind === "chest") {
      g.fillStyle = p.opened ? "#334155" : p.locked ? "#1e293b" : "#0284c7";
      g.strokeStyle = p.opened ? "#64748b" : p.locked ? "#f43f5e" : "#fde047";
      g.lineWidth = 2.2;
      g.fillRect(p.x - 18, p.y - 13, 36, 26);
      g.strokeRect(p.x - 18, p.y - 13, 36, 26);
      g.fillStyle = p.opened ? "#475569" : "#fde047";
      g.fillRect(p.x - 4, p.y - 3, 8, 7);
    }
    g.font = "800 11px 'Noto Sans KR', sans-serif";
    g.textAlign = "center";
    g.fillStyle = "#e0f2fe";
    g.fillText(p.opened ? `${p.label} (완료)` : p.label, p.x, p.y + p.r + 14);
    g.restore();
  }

  function drawMonster(g, m, ts) {
    const isHit = m.hitFlash > ts;
    const isFrozen = m.frozenUntil > Date.now();
    g.save();
    // Contact shadow
    g.fillStyle = "rgba(0,0,0,0.6)";
    g.beginPath();
    g.ellipse(m.x, m.y + m.r * 0.72, m.r * 0.9, m.r * 0.36, 0, 0, Math.PI * 2);
    g.fill();

    // Target ring
    if (m.id === targetMobId) {
      g.strokeStyle = "#fde047";
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(m.x, m.y + m.r * 0.65, m.r + 8, m.r * 0.45 + 4, 0, 0, Math.PI * 2);
      g.stroke();
    }

    // Body silhouette (layered dark-fantasy frost mob)
    const bodyCol = isHit ? "#ffffff" : isFrozen ? "#7dd3fc" : m.kind === "boss" ? "#1d4ed8" : m.kind === "elite" ? "#0369a1" : m.kind === "wraith" ? "#38bdf8" : "#475569";
    g.fillStyle = bodyCol;
    g.strokeStyle = m.kind === "boss" ? "#fde047" : "#bae6fd";
    g.lineWidth = m.kind === "boss" ? 3 : 1.8;
    g.beginPath();
    g.arc(m.x, m.y, m.r, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    // Glowing eyes
    g.fillStyle = m.kind === "boss" ? "#fde047" : "#e0f2fe";
    g.beginPath();
    g.arc(m.x - m.r * 0.28, m.y - 3, 2.8, 0, Math.PI * 2);
    g.arc(m.x + m.r * 0.28, m.y - 3, 2.8, 0, Math.PI * 2);
    g.fill();

    // HP Bar + Nameplate
    const bw = Math.max(44, m.r * 2.2);
    const bx = m.x - bw / 2;
    const by = m.y - m.r - 14;
    g.fillStyle = "rgba(2, 6, 18, 0.85)";
    g.fillRect(bx, by, bw, 5);
    g.fillStyle = m.isBoss ? "#f43f5e" : "#38bdf8";
    g.fillRect(bx, by, bw * Math.max(0, m.hp / m.maxHp), 5);

    g.font = m.isBoss ? "900 12px 'Noto Sans KR', sans-serif" : "800 10.5px 'Noto Sans KR', sans-serif";
    g.textAlign = "center";
    g.fillStyle = m.isBoss ? "#fde047" : "#e2e8f0";
    g.fillText(m.name, m.x, by - 4);
    g.restore();
  }

  function drawPlayer(g, ts) {
    g.save();
    // Aura & shadow
    g.fillStyle = "rgba(0,0,0,0.6)";
    g.beginPath();
    g.ellipse(towerPos.x, towerPos.y + 18, 18, 7, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(250, 204, 21, 0.7)";
    g.lineWidth = 1.6;
    g.beginPath();
    g.ellipse(towerPos.x, towerPos.y + 17, 21, 8.5, 0, 0, Math.PI * 2);
    g.stroke();

    if (playerImg && playerImg.complete && playerImg.naturalWidth > 0) {
      g.save();
      g.translate(towerPos.x, towerPos.y);
      if (towerPos.facing < 0) g.scale(-1, 1);
      const bob = Math.sin(ts * 0.006) * 2;
      g.drawImage(playerImg, -26, -34 + bob, 52, 54);
      g.restore();
    } else {
      g.fillStyle = "#facc15";
      g.beginPath();
      g.arc(towerPos.x, towerPos.y, 16, 0, Math.PI * 2);
      g.fill();
    }

    g.font = "900 11px 'Noto Sans KR', sans-serif";
    g.textAlign = "center";
    g.fillStyle = "#fef08a";
    g.fillText(`${state.player?.charName || "영주"} · LV.${state.player?.level || 1}`, towerPos.x, towerPos.y - 38);
    g.restore();
  }

  ensureDom();
  mountWorldLandmark();

  return {
    isActive: () => mode === "tower_interior",
    getMode: () => mode,
    getTowerPos: () => ({ ...towerPos }),
    openEntryModal,
    enterTower,
    exitTower,
    castSkill
  };
}
