// 마이월드 (My World) — Frozen Abyss (프리즌 어비스) 독립 실내 던전 엔진 v2 (v0.359)
// - 위치: Iceland · Henry5 영주의 프리즌어비스 영지 (tile 15:14728:8489)
// - 워프: 프리즌 어비스 입구(Abyss Gate)까지만 워프 · 입구 반경 100m 이내 이동 제한
// - 던전: 10배 규모 다중 구역 장소전환(Room-to-Room) 빙결 대미궁 (1F 12구역 · 2F 10구역)
// - 몬스터: 설원 예티 · 서리 늑대 · 블리자드 정령 · 빙결 수정 골렘 · 서리 기사단장 · 빙결의 감시자 (실제 3D 애니메이션 스프라이트)
// - 연출: 유저 캐릭터 전투(돌진·베기 궤적·걷기 발자국·마법진) 애니메이션 + 탐험 안개 미니맵 + 혹한 게이지 + 빙결 봉인석 + 얼음 함정

export const FROZEN_ABYSS_LANDMARK = Object.freeze({
  id: "frozen_abyss",
  region: "Iceland",
  ownerName: "Henry5",
  cityName: "프리즌어비스",
  tileKey: "15:14728:8489",
  name: "Frozen Abyss",
  nameKo: "프리즌 어비스",
  entranceName: "Abyss Gate",
  lat: 65.176112,
  lng: -18.187866,
  gateRadiusM: 100,
  maxFloor: 2,
  towerImg: "../assets/images/worldmap/dungeons/frozen_abyss_tower.png"
});

const MONSTER_SPRITES = {
  yeti:       { dir: "q3d/frost_giant",   size: 86, tint: "" },
  yeti_lord:  { dir: "q3d/frost_giant",   size: 118, tint: "yeti-boss" },
  wolf:       { dir: "q3d/dire_wolf",     size: 72, tint: "" },
  wisp:       { dir: "q3d/frost_wisp",    size: 68, tint: "" },
  golem:      { dir: "q3d/crystal_golem", size: 88, tint: "" },
  skeleton:   { dir: "q3d/skeleton",      size: 74, tint: "" },
  knight:     { dir: "q3d/abyss_knight",  size: 94, tint: "" },
  boss:       { dir: "q3d/wraith_knight", size: 124, tint: "boss" }
};

const FLOOR_THEMES = {
  1: {
    floor: 1,
    code: "1F",
    title: "얼어붙은 대미궁",
    subtitle: "청회색 · 차가운 고성 (12구역)",
    bg: "#09121e",
    floorBase: "#162334",
    floorAlt: "#1c2c40",
    wallTop: "#2f4157",
    wallFace: "#1c2a3c",
    wallEdge: "#60a5fa",
    accent: "#60a5fa",
    glow: "#38bdf8",
    roomW: 1080,
    roomH: 740
  },
  2: {
    floor: 2,
    code: "2F",
    title: "빙결의 대성당 심층",
    subtitle: "아이스 블루 · 수정과 빙하의 전초 (10구역)",
    bg: "#071426",
    floorBase: "#12263f",
    floorAlt: "#183354",
    wallTop: "#2a4768",
    wallFace: "#162d48",
    wallEdge: "#7dd3fc",
    accent: "#38bdf8",
    glow: "#7dd3fc",
    roomW: 1120,
    roomH: 760
  }
};

function makeMob(id, name, kind, x, y, baseHp, baseAtk, gold, exp, scale, extra = {}) {
  const maxHp = Math.round(baseHp * scale);
  return {
    id, name, kind, x, y,
    homeX: x, homeY: y,
    hp: maxHp, maxHp,
    atk: Math.round(baseAtk * (0.85 + scale * 0.15)),
    gold, exp,
    r: kind === "boss" || kind === "yeti_lord" ? 36 : kind === "knight" || kind === "golem" ? 28 : 22,
    speed: kind === "wolf" ? 132 : kind === "wisp" ? 116 : kind === "boss" ? 98 : 88,
    facing: 1,
    anim: "idle",
    animUntil: 0,
    dead: false,
    hitFlash: 0,
    frozenUntil: 0,
    lastAtkAt: 0,
    lastSkillAt: 0,
    telegraph: null,
    ...extra
  };
}

function createRoomDef(id, gx, gy, name, doors, opts = {}) {
  return {
    id, gx, gy, name,
    doors, // { N: "roomId", S: ..., E: ..., W: ... }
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
    tag: opts.tag || "" // "start" | "seal" | "stairs" | "boss" | "treasure" | "altar"
  };
}

function buildFloorLabyrinth(floorNum, playerLevel = 1) {
  const s = Math.max(1, 1 + (playerLevel - 1) * 0.12);
  const rooms = {};
  const add = (r) => { rooms[r.id] = r; };

  if (floorNum === 1) {
    // 1F: 12개 구역 다중 미궁 — 2층 계단은 가장 깊은 (1,-3)에 숨겨져 있고 봉인석 2개 해제 필요
    add(createRoomDef("f1_gate", 0, 0, "Abyss Gate 입구 전실", { N: "f1_hall" }, {
      tag: "start",
      props: [
        { id: "f1_exit_portal", kind: "portal", x: 540, y: 615, r: 38, label: "출구 포털 (Abyss Gate)" }
      ],
      monsters: []
    }));

    add(createRoomDef("f1_hall", 0, -1, "얼어붙은 중앙 회랑", { S: "f1_gate", W: "f1_yeti_den", E: "f1_wolf_run", N: "f1_cross" }, {
      traps: [{ x: 420, y: 370, r: 38 }, { x: 660, y: 370, r: 38 }],
      monsters: [
        makeMob("f1_h1", "서리 해골 병사", "skeleton", 420, 290, 920, 56, 120, 85, s),
        makeMob("f1_h2", "설원 서리 늑대", "wolf", 660, 420, 880, 62, 130, 90, s),
        makeMob("f1_h3", "서리 해골 병사", "skeleton", 540, 230, 920, 56, 120, 85, s)
      ]
    }));

    add(createRoomDef("f1_yeti_den", -1, -1, "설원 예티 소굴", { E: "f1_hall", W: "f1_armory", N: "f1_glacier" }, {
      monsters: [
        makeMob("f1_y1", "설원 예티", "yeti", 420, 320, 1550, 78, 220, 145, s, { dropCrystal: 1 }),
        makeMob("f1_y2", "설원 예티", "yeti", 670, 410, 1550, 78, 220, 145, s),
        makeMob("f1_y3", "설원 서리 늑대", "wolf", 540, 220, 900, 64, 130, 95, s)
      ]
    }));

    add(createRoomDef("f1_armory", -2, -1, "버려진 얼음 무기고", { E: "f1_yeti_den" }, {
      tag: "seal",
      props: [
        { id: "f1_seal_1", kind: "seal", x: 320, y: 370, r: 32, activated: false, label: "빙결 봉인석 #1" },
        { id: "f1_chest_1", kind: "chest", x: 190, y: 210, r: 26, opened: false, label: "얼음 보물 상자", reward: { gold: 550, iceCrystal: 2, frozenSoul: 1, abyssHeart: 0 } }
      ],
      monsters: [
        makeMob("f1_a1", "빙결 수정 골렘", "golem", 540, 360, 1950, 84, 280, 180, s, { dropCrystal: 1 }),
        makeMob("f1_a2", "서리 해골 병사", "skeleton", 440, 480, 950, 58, 125, 88, s)
      ]
    }));

    add(createRoomDef("f1_glacier", -1, -2, "깨진 빙하 회랑", { S: "f1_yeti_den", E: "f1_cross", N: "f1_frozen_prison" }, {
      traps: [{ x: 540, y: 370, r: 44 }],
      monsters: [
        makeMob("f1_g1", "블리자드 정령", "wisp", 380, 290, 1180, 76, 175, 120, s),
        makeMob("f1_g2", "블리자드 정령", "wisp", 700, 440, 1180, 76, 175, 120, s),
        makeMob("f1_g3", "설원 예티", "yeti", 540, 210, 1600, 80, 230, 150, s)
      ]
    }));

    add(createRoomDef("f1_frozen_prison", -1, -3, "얼어붙은 감옥 (막다른 길)", { S: "f1_glacier" }, {
      tag: "treasure",
      props: [
        { id: "f1_chest_secret", kind: "chest", x: 540, y: 170, r: 28, opened: false, label: "숨겨진 빙결 보물함", reward: { gold: 900, iceCrystal: 3, frozenSoul: 1, abyssHeart: 0 } }
      ],
      monsters: [
        makeMob("f1_p1", "설원 예티", "yeti", 420, 310, 1650, 82, 240, 155, s),
        makeMob("f1_p2", "블리자드 정령", "wisp", 660, 310, 1220, 78, 180, 125, s)
      ]
    }));

    add(createRoomDef("f1_wolf_run", 1, -1, "서리 늑대 사냥터", { W: "f1_hall", E: "f1_altar_room", N: "f1_crypt" }, {
      monsters: [
        makeMob("f1_w1", "설원 서리 늑대", "wolf", 380, 260, 920, 66, 135, 95, s),
        makeMob("f1_w2", "설원 서리 늑대", "wolf", 690, 280, 920, 66, 135, 95, s),
        makeMob("f1_w3", "설원 서리 늑대", "wolf", 540, 480, 920, 66, 135, 95, s)
      ]
    }));

    add(createRoomDef("f1_altar_room", 2, -1, "고대 빙결 제단실", { W: "f1_wolf_run", N: "f1_vault" }, {
      tag: "altar",
      props: [
        { id: "f1_altar", kind: "altar", x: 540, y: 370, r: 36, usedAt: 0, label: "얼음 제단 (한기 제거 · HP/MP 회복)" }
      ],
      monsters: [
        makeMob("f1_al1", "빙결 수정 골렘", "golem", 740, 370, 1950, 82, 280, 175, s)
      ]
    }));

    add(createRoomDef("f1_vault", 2, -2, "수정 보물고", { S: "f1_altar_room" }, {
      tag: "seal",
      props: [
        { id: "f1_seal_2", kind: "seal", x: 540, y: 240, r: 32, activated: false, label: "빙결 봉인석 #2" },
        { id: "f1_chest_2", kind: "chest", x: 840, y: 210, r: 26, opened: false, label: "얼음 보물 상자", reward: { gold: 650, iceCrystal: 2, frozenSoul: 1, abyssHeart: 0 } }
      ],
      monsters: [
        makeMob("f1_v1", "설원 예티", "yeti", 430, 380, 1650, 82, 240, 155, s, { dropCrystal: 1 }),
        makeMob("f1_v2", "블리자드 정령", "wisp", 670, 380, 1240, 78, 185, 125, s)
      ]
    }));

    add(createRoomDef("f1_crypt", 1, -2, "망령의 서리 묘실", { S: "f1_wolf_run", W: "f1_cross" }, {
      traps: [{ x: 540, y: 290, r: 40 }],
      monsters: [
        makeMob("f1_c1", "서리 해골 병사", "skeleton", 400, 340, 1050, 62, 140, 100, s),
        makeMob("f1_c2", "블리자드 정령", "wisp", 680, 340, 1260, 80, 190, 130, s)
      ]
    }));

    add(createRoomDef("f1_cross", 0, -2, "심연의 교차로", { S: "f1_hall", W: "f1_glacier", E: "f1_crypt", N: "f1_yeti_hall" }, {
      monsters: [
        makeMob("f1_cr1", "설원 예티", "yeti", 440, 340, 1650, 82, 235, 155, s),
        makeMob("f1_cr2", "빙결 수정 골렘", "golem", 660, 340, 2000, 86, 290, 185, s)
      ]
    }));

    add(createRoomDef("f1_yeti_hall", 0, -3, "고대 예티 군주의 전당", { S: "f1_cross", E: "f1_stairs_room" }, {
      monsters: [
        makeMob("f1_yl", "고대 설원 예티 군주", "yeti_lord", 540, 310, 3800, 118, 820, 480, s, { isElite: true, dropCrystal: 3, dropSoul: 1 })
      ]
    }));

    add(createRoomDef("f1_stairs_room", 1, -3, "봉인된 2F 얼음 계단실", { W: "f1_yeti_hall" }, {
      tag: "stairs",
      props: [
        { id: "f1_stairs", kind: "stairs", x: 760, y: 220, r: 46, label: "2F 얼음 계단" }
      ],
      monsters: [
        makeMob("f1_cap", "서리 기사단장", "knight", 560, 380, 3400, 114, 720, 420, s, { isGoal: true, dropCrystal: 2, dropSoul: 1 })
      ]
    }));

    return {
      theme: FLOOR_THEMES[1],
      startRoomId: "f1_gate",
      rooms,
      requiredSeals: 2,
      goalLabel: "1F 미궁 탐험 · 봉인석 2개 해제 & 2F 얼음 계단 탐색"
    };
  }

  // 2F: 10개 구역 빙결 대성당 심층
  add(createRoomDef("f2_landing", 0, 0, "2F 도착 계단실", { N: "f2_nave" }, {
    tag: "start",
    props: [
      { id: "f2_exit_portal", kind: "portal", x: 560, y: 630, r: 38, label: "출구 포털 (Abyss Gate)" }
    ]
  }));

  add(createRoomDef("f2_nave", 0, -1, "수정 기둥 대회랑", { S: "f2_landing", W: "f2_west", E: "f2_east" }, {
    traps: [{ x: 560, y: 380, r: 44 }],
    monsters: [
      makeMob("f2_n1", "빙결 수정 골렘", "golem", 410, 330, 2350, 102, 340, 210, s),
      makeMob("f2_n2", "블리자드 정령", "wisp", 710, 330, 1750, 96, 260, 175, s)
    ]
  }));

  add(createRoomDef("f2_west", -1, -1, "서쪽 빙하 회랑", { E: "f2_nave", W: "f2_relic", N: "f2_frost_hall" }, {
    monsters: [
      makeMob("f2_w1", "설원 예티", "yeti", 420, 340, 2100, 98, 300, 195, s),
      makeMob("f2_w2", "설원 서리 늑대", "wolf", 680, 420, 1450, 88, 210, 140, s)
    ]
  }));

  add(createRoomDef("f2_relic", -2, -1, "동결된 성물실", { E: "f2_west" }, {
    tag: "seal",
    props: [
      { id: "f2_seal_1", kind: "seal", x: 320, y: 380, r: 32, activated: false, label: "심연 봉인석 #1" },
      { id: "f2_chest_1", kind: "chest", x: 200, y: 210, r: 26, opened: false, label: "얼음 보물 상자", reward: { gold: 900, iceCrystal: 3, frozenSoul: 1, abyssHeart: 0 } }
    ],
    monsters: [
      makeMob("f2_r1", "서리 기사단장", "knight", 560, 380, 3200, 118, 520, 310, s, { dropCrystal: 2 })
    ]
  }));

  add(createRoomDef("f2_east", 1, -1, "동쪽 수정 회랑", { W: "f2_nave", E: "f2_statues", N: "f2_altar" }, {
    monsters: [
      makeMob("f2_e1", "빙결 수정 골렘", "golem", 460, 320, 2400, 104, 340, 210, s),
      makeMob("f2_e2", "블리자드 정령", "wisp", 700, 440, 1800, 98, 265, 180, s)
    ]
  }));

  add(createRoomDef("f2_statues", 2, -1, "얼음 조각상 회랑", { W: "f2_east" }, {
    tag: "seal",
    props: [
      { id: "f2_seal_2", kind: "seal", x: 800, y: 380, r: 32, activated: false, label: "심연 봉인석 #2" },
      { id: "f2_chest_2", kind: "chest", x: 920, y: 210, r: 26, opened: false, label: "얼음 보물 상자", reward: { gold: 900, iceCrystal: 3, frozenSoul: 1, abyssHeart: 0 } }
    ],
    monsters: [
      makeMob("f2_st1", "고대 설원 예티", "yeti_lord", 540, 380, 3900, 122, 680, 410, s, { dropCrystal: 2, dropSoul: 1 })
    ]
  }));

  add(createRoomDef("f2_frost_hall", -1, -2, "혹한의 회랑", { S: "f2_west", E: "f2_outpost" }, {
    traps: [{ x: 450, y: 380, r: 42 }, { x: 690, y: 380, r: 42 }],
    monsters: [
      makeMob("f2_fh1", "설원 예티", "yeti", 430, 300, 2200, 102, 310, 200, s),
      makeMob("f2_fh2", "설원 예티", "yeti", 690, 440, 2200, 102, 310, 200, s)
    ]
  }));

  add(createRoomDef("f2_altar", 1, -2, "빙결의 성소 제단", { S: "f2_east", W: "f2_outpost" }, {
    tag: "altar",
    props: [
      { id: "f2_altar_prop", kind: "altar", x: 560, y: 380, r: 36, usedAt: 0, label: "고대 빙결 제단 (완전 회복)" }
    ],
    monsters: [
      makeMob("f2_al1", "블리자드 정령", "wisp", 380, 260, 1850, 100, 270, 185, s)
    ]
  }));

  add(createRoomDef("f2_outpost", 0, -2, "감시자의 전초", { W: "f2_frost_hall", E: "f2_altar", N: "f2_throne" }, {
    monsters: [
      makeMob("f2_op1", "서리 기사단장", "knight", 440, 340, 3300, 120, 560, 340, s),
      makeMob("f2_op2", "서리 기사단장", "knight", 680, 340, 3300, 120, 560, 340, s)
    ]
  }));

  add(createRoomDef("f2_throne", 0, -3, "빙결의 왕좌 (2F 보스)", { S: "f2_outpost" }, {
    tag: "boss",
    props: [
      { id: "f2_boss_chest", kind: "chest", x: 560, y: 155, r: 30, opened: false, locked: true, label: "심연의 보물 상자", reward: { gold: 3200, iceCrystal: 6, frozenSoul: 3, abyssHeart: 1 } }
    ],
    monsters: [
      makeMob("f2_boss", "빙결의 감시자 (2F 보스)", "boss", 560, 310, 8600, 168, 2500, 1400, s, { isBoss: true, isGoal: true, dropCrystal: 4, dropSoul: 2, dropHeart: 1 })
    ]
  }));

  return {
    theme: FLOOR_THEMES[2],
    startRoomId: "f2_landing",
    rooms,
    requiredSeals: 2,
    goalLabel: "2F 대성당 · 심연 봉인석 2개 해제 후 보스 '빙결의 감시자' 처치"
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
    distMeters,
    getPlayerSpriteUrl,
    getPlayerAnimUrl,
    onWarpToGate
  } = ctx;

  let mode = "overworld"; // "overworld" | "tower_interior"
  let currentFloor = 1;
  let floorLabyrinth = null;
  let currentRoom = null;
  let towerPos = { x: 540, y: 520, floor: 1, roomId: "f1_gate", facing: 1, vx: 0, vy: 0 };
  let moveTarget = null;
  let targetMobId = null;
  let rafId = null;
  let lastFrameTs = 0;
  let particles = [];
  let vfxList = [];
  let floatNums = [];
  let projectiles = [];
  let footsteps = [];
  let keysDown = new Set();
  let runSummary = { gold: 0, exp: 0, iceCrystal: 0, frozenSoul: 0, abyssHeart: 0, kills: 0 };

  // Player combat animation & frostbite state
  let playerAnim = {
    attackUntil: 0,
    attackAngle: 0,
    attackColor: "#fde047",
    lungeX: 0,
    lungeY: 0,
    hurtUntil: 0,
    castUntil: 0,
    castColor: "#38bdf8",
    walkCycle: 0,
    lastStepAt: 0
  };
  let frostbite = 0; // 0 ~ 100
  let slowUntil = 0;
  let roomTransitionLock = false;

  // Sprite caches
  const imgCache = new Map();
  function getCachedImg(url) {
    if (!url) return null;
    let img = imgCache.get(url);
    if (!img) {
      img = new Image();
      img.src = url;
      imgCache.set(url, img);
    }
    return img;
  }

  // Outdoor landmark & 100m Gate Perimeter Leash
  let landmarkMarker = null;
  let gateLeashCircle = null;
  let gateLeashActive = false;

  function ensureAbyssBag() {
    if (!state.player) return { iceCrystal: 0, frozenSoul: 0, abyssHeart: 0 };
    if (!state.player.abyssMaterials) {
      state.player.abyssMaterials = { iceCrystal: 0, frozenSoul: 0, abyssHeart: 0 };
    }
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
          radius: FROZEN_ABYSS_LANDMARK.gateRadiusM,
          color: "#38bdf8",
          weight: 2,
          dashArray: "6 6",
          fillColor: "#0ea5e9",
          fillOpacity: 0.08,
          interactive: false
        }).addTo(map);
      }
    } else if (gateLeashCircle) {
      try { map.removeLayer(gateLeashCircle); } catch (_) {}
      gateLeashCircle = null;
    }
  }

  function checkOutdoorMoveAllowed(destLat, destLng) {
    if (!gateLeashActive) return true;
    if (isWithinGateRadius(destLat, destLng)) return true;
    showBanner("프리즌 어비스 입구 반경 100m 이내에서만 이동할 수 있습니다. (이탈하려면 우측 [수도] 워프를 사용하세요)", 3200);
    return false;
  }

  // ---------- 1. Worldmap Giant Landmark (Iceland · Henry5 프리즌어비스 영지) ----------
  function mountWorldLandmark() {
    if (!map || !L || landmarkMarker) return;
    const icon = L.divIcon({
      className: "fa-landmark-wrap",
      html: `
        <div class="fa-landmark" title="Iceland Henry5 영지 · Frozen Abyss (Abyss Gate)">
          <div class="fa-landmark-halo"></div>
          <img class="fa-landmark-img" src="${FROZEN_ABYSS_LANDMARK.towerImg}" alt="Frozen Abyss" />
          <div class="fa-landmark-plate">
            <span class="fa-lp-region">ICELAND · ${FROZEN_ABYSS_LANDMARK.ownerName} 영지</span>
            <strong>Frozen Abyss</strong>
            <small>Abyss Gate · 1~2F 대미궁</small>
          </div>
        </div>
      `,
      iconSize: [154, 210],
      iconAnchor: [77, 182]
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
              <strong id="faFloorTitle">Frozen Abyss · 입구 전실</strong>
              <small id="faFloorGoal">1F 미궁 탐험 · 봉인석 0/2</small>
            </div>
          </div>
          <div class="fa-top-actions">
            <div class="fa-cold-pill" id="faColdPill" title="혹한 게이지 (수정 기둥/제단 근처에서 회복)">
              <span>혹한</span>
              <div class="fa-cold-track"><div class="fa-cold-fill" id="faColdFill"></div></div>
            </div>
            <div class="fa-mat-pills" id="faMatPills"></div>
            <button type="button" class="fa-btn fa-btn-exit" id="faExitBtn">나가기</button>
          </div>
        </div>
        <div class="fa-minimap-box">
          <canvas id="faMinimapCanvas" width="136" height="116"></canvas>
          <div class="fa-minimap-lbl" id="faMinimapLbl">탐험 지도</div>
        </div>
        <div class="fa-boss-bar" id="faBossBar" style="display:none;">
          <div class="fa-boss-head">
            <span id="faBossName">빙결의 감시자</span>
            <span id="faBossHpTxt">0 / 0</span>
          </div>
          <div class="fa-boss-track"><div class="fa-boss-fill" id="faBossFill"></div></div>
        </div>
        <div class="fa-room-banner" id="faRoomBanner"></div>
        <div class="fa-hint-bar" id="faHintBar">얼음 아치 통로로 이동해 2층 계단을 찾으세요 · 바닥 클릭/WASD 이동 · 1~5 스킬 전투</div>
      `;
      document.body.appendChild(stage);
      stage.querySelector("#faExitBtn").addEventListener("click", () => exitTower());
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
              <span class="fa-entry-tag">ICELAND · ${FROZEN_ABYSS_LANDMARK.ownerName} 프리즌어비스 영지</span>
              <h3>Frozen Abyss · Abyss Gate</h3>
              <p>입구 반경 100m 이내에서만 활동 가능하며, 내부는 10배 규모의 장소전환 빙결 대미궁(1F 12구역 · 2F 10구역)으로 구성되어 있습니다.</p>
            </div>
          </div>
          <div class="fa-entry-floors">
            <div class="fa-ef-item"><b>1F 얼어붙은 대미궁 (12구역)</b><small>설원 예티 · 서리 늑대 · 봉인석 2개 해제 → 2F 계단</small></div>
            <div class="fa-ef-item"><b>2F 빙결의 대성당 (10구역)</b><small>수정 골렘 · 블리자드 정령 · 보스 '빙결의 감시자'</small></div>
          </div>
          <div class="fa-entry-rewards" id="faEntryRewards"></div>
          <div class="fa-gate-status" id="faGateStatus"></div>
          <div class="fa-entry-btns">
            <button type="button" class="m-btn gold" id="faWarpGateBtn">Abyss Gate 입구로 워프 (반경 100m 제한)</button>
            <button type="button" class="m-btn gold" id="faEnterBtn" style="display:none;">Abyss Gate 들어가기 (1F 입장)</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
      modal.querySelector("#faModalCloseX").onclick = () => modal.classList.remove("open");
      modal.addEventListener("click", (e) => { if (e.target === modal) modal.classList.remove("open"); });
      modal.querySelector("#faWarpGateBtn").onclick = () => {
        modal.classList.remove("open");
        warpToAbyssGateEntrance();
      };
      modal.querySelector("#faEnterBtn").onclick = () => {
        modal.classList.remove("open");
        enterTower(1);
      };
    }
  }

  function warpToAbyssGateEntrance() {
    if (!state.player?.created) {
      showBanner("캐릭터 생성 후 워프할 수 있습니다.");
      return;
    }
    // 입구 남쪽 약 30m 지점에 배치 + 100m 반경 이동 제한 활성화
    const gateLat = FROZEN_ABYSS_LANDMARK.lat - 0.00026;
    const gateLng = FROZEN_ABYSS_LANDMARK.lng;
    setGateLeash(true);
    if (typeof onWarpToGate === "function") {
      onWarpToGate(gateLat, gateLng, FROZEN_ABYSS_LANDMARK.lat, FROZEN_ABYSS_LANDMARK.lng);
    }
    showBanner("Iceland Henry5 영지 · Abyss Gate 입구에 도착했습니다! (입구 반경 100m 이내 이동 가능 · 타워를 클릭해 입장하세요)", 5200, "ok");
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
    const atGate = isWithinGateRadius(state.pos?.lat, state.pos?.lng);
    const warpBtn = document.getElementById("faWarpGateBtn");
    const enterBtn = document.getElementById("faEnterBtn");
    const statusEl = document.getElementById("faGateStatus");
    if (atGate) {
      if (warpBtn) warpBtn.style.display = "none";
      if (enterBtn) enterBtn.style.display = "block";
      if (statusEl) statusEl.textContent = "현재 Abyss Gate 입구(반경 100m 내)에 위치해 있습니다. 바로 입장할 수 있습니다.";
    } else {
      if (warpBtn) warpBtn.style.display = "block";
      if (enterBtn) enterBtn.style.display = "none";
      if (statusEl) statusEl.textContent = "먼저 Abyss Gate 입구로 워프한 뒤 입장하세요. (워프 후 입구 반경 100m 내에서만 이동 가능)";
    }
    document.getElementById("frozenAbyssModal")?.classList.add("open");
  }

  // ---------- 3. Floor & Room-to-Room Zone Transition ----------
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
    floorLabyrinth = buildFloorLabyrinth(floorNum, state.player?.level || 1);
    frostbite = 0;
    enterRoom(floorLabyrinth.startRoomId, "center", false);
  }

  function enterRoom(roomId, fromDir = "center", withFade = true) {
    if (!floorLabyrinth || !floorLabyrinth.rooms[roomId]) return;
    const apply = () => {
      currentRoom = floorLabyrinth.rooms[roomId];
      currentRoom.visited = true;
      const th = floorLabyrinth.theme;
      const cx = th.roomW / 2;
      const cy = th.roomH / 2;
      let sx = cx, sy = cy;
      if (fromDir === "N") { sx = cx; sy = 118; }
      else if (fromDir === "S") { sx = cx; sy = th.roomH - 118; }
      else if (fromDir === "W") { sx = 128; sy = cy; }
      else if (fromDir === "E") { sx = th.roomW - 128; sy = cy; }
      else { sx = cx; sy = th.roomH - 190; }

      towerPos = { x: sx, y: sy, floor: currentFloor, roomId, facing: 1, vx: 0, vy: 0 };
      moveTarget = null;
      targetMobId = null;
      vfxList = [];
      floatNums = [];
      projectiles = [];
      footsteps = [];
      particles = [];
      for (let i = 0; i < 55; i++) {
        particles.push({
          x: Math.random() * th.roomW,
          y: Math.random() * th.roomH,
          vx: -16 - Math.random() * 24,
          vy: 18 + Math.random() * 28,
          sz: 1.5 + Math.random() * 2.5,
          a: 0.22 + Math.random() * 0.55
        });
      }
      refreshFloorHud();
      drawMinimap();
      flashRoomBanner(`${th.code} · ${currentRoom.name}`);
    };

    if (!withFade) {
      apply();
      return;
    }
    roomTransitionLock = true;
    const stage = document.getElementById("towerStage");
    stage?.classList.add("fa-zone-fade");
    if (playTone) playTone(280, 0.12, "sine", 0.08, 0, 420);
    setTimeout(() => {
      apply();
      setTimeout(() => {
        stage?.classList.remove("fa-zone-fade");
        roomTransitionLock = false;
      }, 150);
    }, 170);
  }

  function countActivatedSeals() {
    if (!floorLabyrinth) return 0;
    let cnt = 0;
    for (const rm of Object.values(floorLabyrinth.rooms)) {
      for (const p of rm.props) {
        if (p.kind === "seal" && p.activated) cnt += 1;
      }
    }
    return cnt;
  }

  function isFloorStairsUnlocked() {
    if (!floorLabyrinth) return false;
    if (countActivatedSeals() < floorLabyrinth.requiredSeals) return false;
    for (const rm of Object.values(floorLabyrinth.rooms)) {
      for (const m of rm.monsters) {
        if (m.isGoal && !m.dead) return false;
      }
    }
    return true;
  }

  function enterTower(startFloor = 1) {
    if (!state.player?.created) {
      showBanner("캐릭터 생성 후 입장할 수 있습니다.");
      return;
    }
    if (!isWithinGateRadius(state.pos?.lat, state.pos?.lng)) {
      showBanner("Abyss Gate 입구 반경 100m 이내에서만 입장할 수 있습니다.");
      return;
    }
    if (state.isDead || state.player.hp <= 0) {
      showBanner("부활 후 입장할 수 있습니다.");
      return;
    }
    ensureDom();
    runSummary = { gold: 0, exp: 0, iceCrystal: 0, frozenSoul: 0, abyssHeart: 0, kills: 0 };
    showLoading("ICELAND · ABYSS GATE", `Frozen Abyss ${startFloor}F 대미궁 진입 중...`, 780, () => {
      mode = "tower_interior";
      document.body.classList.add("tower-interior-mode");
      document.getElementById("towerStage")?.classList.add("open");
      loadFloor(startFloor);
      startLoop();
      if (playTone) playTone(260, 0.22, "sine", 0.12, 0, 520);
      showBanner(`Frozen Abyss ${startFloor}F — 빙결 봉인석 2개를 해제하고 2F 계단을 찾으세요!`, 4200, "ok");
    });
  }

  function ascendToNextFloor() {
    if (mode !== "tower_interior") return;
    if (currentFloor >= FROZEN_ABYSS_LANDMARK.maxFloor) return;
    const seals = countActivatedSeals();
    if (seals < floorLabyrinth.requiredSeals) {
      showBanner(`빙결 봉인석이 잠겨 있습니다! (${seals}/${floorLabyrinth.requiredSeals}) 미궁을 탐험해 봉인석을 모두 해제하세요.`);
      return;
    }
    if (!isFloorStairsUnlocked()) {
      showBanner("서리 기사단장을 처치해야 2F 얼음 계단의 봉인이 열립니다!");
      return;
    }
    const nextF = currentFloor + 1;
    showLoading(`FROZEN ABYSS · ${currentFloor}F → ${nextF}F`, `${nextF}F 빙결의 대성당 심층 진입 중...`, 820, () => {
      loadFloor(nextF);
      if (playTone) playTone(330, 0.25, "triangle", 0.13, 0, 660);
      showBanner(`Frozen Abyss ${nextF}F — 빙결의 대성당 심층에 도달했습니다!`, 4200, "ok");
    });
  }

  function exitTower(reasonMsg = null) {
    if (mode !== "tower_interior") return;
    showLoading("ABYSS GATE · RETURN", "아이슬란드 Abyss Gate 입구로 복귀 중...", 600, () => {
      stopLoop();
      mode = "overworld";
      keysDown.clear();
      document.body.classList.remove("tower-interior-mode");
      document.getElementById("towerStage")?.classList.remove("open");
      try { map?.invalidateSize(); } catch (_) {}
      setGateLeash(true);
      if (typeof onWarpToGate === "function") {
        onWarpToGate(FROZEN_ABYSS_LANDMARK.lat - 0.00026, FROZEN_ABYSS_LANDMARK.lng, FROZEN_ABYSS_LANDMARK.lat, FROZEN_ABYSS_LANDMARK.lng);
      }
      updateHUD?.();
      saveLocal?.();
      const summary = reasonMsg || `Abyss Gate 복귀 · 획득: +${runSummary.gold.toLocaleString()}G, Ice Crystal +${runSummary.iceCrystal}, Frozen Soul +${runSummary.frozenSoul}${runSummary.abyssHeart ? `, Abyss Heart +${runSummary.abyssHeart}` : ""}`;
      showBanner(summary, 5200, "ok");
    });
  }

  function refreshFloorHud() {
    if (!floorLabyrinth || !currentRoom) return;
    const seals = countActivatedSeals();
    const req = floorLabyrinth.requiredSeals;
    const codeEl = document.getElementById("faFloorCode");
    const titleEl = document.getElementById("faFloorTitle");
    const goalEl = document.getElementById("faFloorGoal");
    if (codeEl) codeEl.textContent = floorLabyrinth.theme.code;
    if (titleEl) titleEl.textContent = `${floorLabyrinth.theme.code} · ${currentRoom.name}`;
    if (goalEl) {
      const visitedCnt = Object.values(floorLabyrinth.rooms).filter((r) => r.visited).length;
      const totalCnt = Object.keys(floorLabyrinth.rooms).length;
      goalEl.textContent = `봉인석 ${seals}/${req} · 탐험 ${visitedCnt}/${totalCnt}구역`;
      goalEl.classList.toggle("cleared", isFloorStairsUnlocked());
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
    const coldFill = document.getElementById("faColdFill");
    if (coldFill) {
      coldFill.style.width = `${Math.round(frostbite)}%`;
      coldFill.classList.toggle("warn", frostbite >= 75);
    }
    const boss = currentRoom.monsters.find((m) => (m.isBoss || m.isElite || m.isGoal) && !m.dead);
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

  // ---------- 4. Fog-of-War Dungeon Minimap ----------
  function drawMinimap() {
    const cv = document.getElementById("faMinimapCanvas");
    if (!cv || !floorLabyrinth || !currentRoom) return;
    const g = cv.getContext("2d");
    const w = cv.width, h = cv.height;
    g.clearRect(0, 0, w, h);
    g.fillStyle = "rgba(6, 14, 28, 0.9)";
    g.fillRect(0, 0, w, h);

    const rooms = Object.values(floorLabyrinth.rooms);
    const cellW = 22, cellH = 18;
    const originX = w / 2 - cellW / 2;
    const originY = h - 24;

    // Draw corridors between visited rooms
    g.strokeStyle = "rgba(125, 211, 252, 0.45)";
    g.lineWidth = 2;
    for (const r of rooms) {
      if (!r.visited) continue;
      const rx = originX + r.gx * 26 + cellW / 2;
      const ry = originY + r.gy * 24 + cellH / 2;
      for (const nextId of Object.values(r.doors || {})) {
        const nr = floorLabyrinth.rooms[nextId];
        if (!nr) continue;
        const nx = originX + nr.gx * 26 + cellW / 2;
        const ny = originY + nr.gy * 24 + cellH / 2;
        g.beginPath();
        g.moveTo(rx, ry);
        g.lineTo(nx, ny);
        g.stroke();
      }
    }

    // Draw room cells (visited + "?" for adjacent unexplored)
    const adjacentUnvisited = new Set();
    for (const r of rooms) {
      if (!r.visited) continue;
      for (const nextId of Object.values(r.doors || {})) {
        const nr = floorLabyrinth.rooms[nextId];
        if (nr && !nr.visited) adjacentUnvisited.add(nr.id);
      }
    }

    for (const r of rooms) {
      const x = originX + r.gx * 26;
      const y = originY + r.gy * 24;
      if (r.visited) {
        const isCur = r.id === currentRoom.id;
        g.fillStyle = isCur ? "#facc15" : r.tag === "stairs" || r.tag === "boss" ? "#0284c7" : r.tag === "seal" ? "#7c3aed" : r.tag === "altar" ? "#059669" : "#1e3a5f";
        g.strokeStyle = isCur ? "#fef9c3" : "#7dd3fc";
        g.lineWidth = isCur ? 1.8 : 1;
        g.fillRect(x, y, cellW, cellH);
        g.strokeRect(x, y, cellW, cellH);
      } else if (adjacentUnvisited.has(r.id)) {
        g.fillStyle = "rgba(30, 41, 59, 0.7)";
        g.strokeStyle = "rgba(148, 163, 184, 0.45)";
        g.lineWidth = 1;
        g.fillRect(x, y, cellW, cellH);
        g.strokeRect(x, y, cellW, cellH);
        g.fillStyle = "#94a3b8";
        g.font = "900 10px sans-serif";
        g.textAlign = "center";
        g.fillText("?", x + cellW / 2, y + 13);
      }
    }
  }

  // ---------- 5. Collision & Door Zone Trigger ----------
  function isWalkable(x, y, r = 16) {
    if (!floorLabyrinth || !currentRoom) return false;
    const th = floorLabyrinth.theme;
    const pad = 54;
    if (x < pad + r || x > th.roomW - pad - r || y < pad + r || y > th.roomH - pad - r) {
      // Allow stepping slightly into an open doorway recess
      const cx = th.roomW / 2, cy = th.roomH / 2;
      if (currentRoom.doors.N && Math.abs(x - cx) < 58 && y >= 24 && y < pad + r) return true;
      if (currentRoom.doors.S && Math.abs(x - cx) < 58 && y <= th.roomH - 24 && y > th.roomH - pad - r) return true;
      if (currentRoom.doors.W && Math.abs(y - cy) < 58 && x >= 24 && x < pad + r) return true;
      if (currentRoom.doors.E && Math.abs(y - cy) < 58 && x <= th.roomW - 24 && x > th.roomW - pad - r) return true;
      return false;
    }
    for (const p of currentRoom.pillars) {
      if (Math.hypot(x - p.x, y - p.y) < p.r + r) return false;
    }
    return true;
  }

  function tryMoveEntity(ent, dx, dy, r = 16) {
    if (isWalkable(ent.x + dx, ent.y + dy, r)) {
      ent.x += dx; ent.y += dy; return true;
    }
    let moved = false;
    if (Math.abs(dx) > 0.01 && isWalkable(ent.x + dx, ent.y, r)) { ent.x += dx; moved = true; }
    if (Math.abs(dy) > 0.01 && isWalkable(ent.x, ent.y + dy, r)) { ent.y += dy; moved = true; }
    return moved;
  }

  function checkDoorwayTransition() {
    if (roomTransitionLock || !currentRoom || !floorLabyrinth) return;
    const th = floorLabyrinth.theme;
    const cx = th.roomW / 2, cy = th.roomH / 2;
    if (currentRoom.doors.N && Math.abs(towerPos.x - cx) < 62 && towerPos.y < 64) {
      enterRoom(currentRoom.doors.N, "S", true);
    } else if (currentRoom.doors.S && Math.abs(towerPos.x - cx) < 62 && towerPos.y > th.roomH - 64) {
      enterRoom(currentRoom.doors.S, "N", true);
    } else if (currentRoom.doors.W && Math.abs(towerPos.y - cy) < 62 && towerPos.x < 64) {
      enterRoom(currentRoom.doors.W, "E", true);
    } else if (currentRoom.doors.E && Math.abs(towerPos.y - cy) < 62 && towerPos.x > th.roomW - 64) {
      enterRoom(currentRoom.doors.E, "W", true);
    }
  }

  // ---------- 6. Combat & Player Attack Animations ----------
  function addFloat(x, y, text, color = "#fde047", big = false) {
    floatNums.push({ x, y, text, color, big, born: performance.now(), ttl: 920 });
  }
  function addVfx(kind, x, y, color, radius = 72, angle = 0) {
    vfxList.push({ kind, x, y, color, radius, angle, born: performance.now(), ttl: kind === "meteor" ? 560 : kind === "slash_arc" ? 280 : 420 });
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

    if (m.isBoss && currentRoom) {
      const bc = currentRoom.props.find((p) => p.id === "f2_boss_chest");
      if (bc) bc.locked = false;
      showBanner("2F 보스 '빙결의 감시자' 격파! 심연의 보물 상자가 열렸습니다!", 5000, "ok");
    } else if (m.isGoal && currentFloor === 1) {
      showBanner("서리 기사단장 격파! 봉인석 2개가 모두 해제되었다면 2F 얼음 계단으로 올라갈 수 있습니다.", 4600, "ok");
    }
    updateHUD?.();
    saveLocal?.();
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
    if (state.player.mp < mpCost) {
      showBanner(`MP가 부족합니다! (${sk.name}: MP ${mpCost} 필요)`);
      return true;
    }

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

    // Attack skill — trigger player lunge + weapon slash arc animation!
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
    if (sk.fx !== "slash") {
      playerAnim.castUntil = perfNow + 380;
      playerAnim.castColor = sk.color || "#38bdf8";
    }

    const cx = target ? target.x : towerPos.x + Math.cos(ang) * 74;
    const cy = target ? target.y : towerPos.y + Math.sin(ang) * 74;

    // Weapon slash arc right in front of player
    addVfx("slash_arc", towerPos.x + Math.cos(ang) * 28, towerPos.y + Math.sin(ang) * 28, sk.color || "#fde047", 54, ang);

    let ssMult = 1.0;
    if (state.player.soulshotEnabled !== false && (state.player.consumables?.soulshot || 0) > 0) {
      state.player.consumables.soulshot -= 1;
      ssMult = 1.5;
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
        m.hp -= dmg;
        m.hitFlash = perfNow + 150;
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
    if (p.kind === "portal") { exitTower(); return; }
    if (p.kind === "stairs") { ascendToNextFloor(); return; }
    if (p.kind === "seal") {
      if (p.activated) return;
      p.activated = true;
      addVfx("ring", p.x, p.y, "#c084fc", 105);
      const cnt = countActivatedSeals();
      addFloat(p.x, p.y - 30, `봉인 해제 (${cnt}/${floorLabyrinth.requiredSeals})`, "#e879f9", true);
      showBanner(`${p.label} 해제 완료! (${cnt}/${floorLabyrinth.requiredSeals})`, 3800, "ok");
      if (playTone) playTone(440, 0.25, "triangle", 0.12, 0, 880);
      refreshFloorHud();
      drawMinimap();
      return;
    }
    if (p.kind === "altar") {
      const now = Date.now();
      if (now - (p.usedAt || 0) < 12000) {
        frostbite = 0;
        showBanner("얼음 제단의 푸른 불꽃이 한기를 녹였습니다.");
        return;
      }
      p.usedAt = now;
      frostbite = 0;
      const d = calcStats();
      state.player.mp = Math.min(d.maxMp, state.player.mp + Math.round(d.maxMp * 0.7));
      state.player.hp = Math.min(d.maxHp, state.player.hp + Math.round(d.maxHp * 0.5));
      addVfx("ring", p.x, p.y, "#7dd3fc", 95);
      addFloat(towerPos.x, towerPos.y - 34, "한기 제거 · HP/MP 회복!", "#7dd3fc", true);
      if (SFX?.heal) SFX.heal();
      updateHUD?.();
      refreshFloorHud();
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

  // ---------- 7. Inputs ----------
  function bindCanvasInputs(canvas) {
    canvas.addEventListener("pointerdown", (e) => {
      if (mode !== "tower_interior" || !currentRoom || roomTransitionLock) return;
      const rect = canvas.getBoundingClientRect();
      const camX = towerPos.x - rect.width / 2;
      const camY = towerPos.y - rect.height / 2;
      const wx = e.clientX - rect.left + camX;
      const wy = e.clientY - rect.top + camY;

      for (const m of currentRoom.monsters) {
        if (!m.dead && Math.hypot(wx - m.x, wy - m.y) <= m.r + 26) {
          targetMobId = m.id;
          if (Math.hypot(m.x - towerPos.x, m.y - towerPos.y) <= 155) {
            const firstSkill = (CLASS_SKILLS[state.player?.charClass] || CLASS_SKILLS.valkyrie_knight)[0];
            castSkill(firstSkill);
          } else {
            moveTarget = { x: m.x, y: m.y };
          }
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
        keysDown.add(e.code);
        moveTarget = null;
      }
    });
    window.addEventListener("keyup", (e) => { keysDown.delete(e.code); });
  }

  // ---------- 8. Main 60fps Loop ----------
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
  function stopLoop() { if (rafId) { cancelAnimationFrame(rafId); rafId = null; } }

  function updateSim(dt, ts) {
    if (!currentRoom || !floorLabyrinth || !state.player) return;
    const now = Date.now();
    const greenMult = now < (state.player.greenBuffUntil || 0) ? 1.5 : 1.0;
    const coldMult = frostbite >= 80 ? 0.78 : 1.0;
    const trapMult = now < slowUntil ? 0.55 : 1.0;
    const moveSpeed = 245 * greenMult * coldMult * trapMult;

    // 1. Player movement
    let vx = 0, vy = 0;
    if (keysDown.has("KeyW") || keysDown.has("ArrowUp")) vy -= 1;
    if (keysDown.has("KeyS") || keysDown.has("ArrowDown")) vy += 1;
    if (keysDown.has("KeyA") || keysDown.has("ArrowLeft")) vx -= 1;
    if (keysDown.has("KeyD") || keysDown.has("ArrowRight")) vx += 1;

    let isMoving = false;
    if (vx !== 0 || vy !== 0) {
      const len = Math.hypot(vx, vy);
      vx = (vx / len) * moveSpeed * dt;
      vy = (vy / len) * moveSpeed * dt;
      if (vx !== 0) towerPos.facing = vx >= 0 ? 1 : -1;
      isMoving = tryMoveEntity(towerPos, vx, vy, 16);
    } else if (moveTarget) {
      const dx = moveTarget.x - towerPos.x;
      const dy = moveTarget.y - towerPos.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 12) {
        const pid = moveTarget.interactPropId;
        moveTarget = null;
        if (pid) {
          const p = currentRoom.props.find((x) => x.id === pid);
          if (p) interactProp(p);
        }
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
      if (ts - playerAnim.lastStepAt > 170) {
        playerAnim.lastStepAt = ts;
        footsteps.push({ x: towerPos.x, y: towerPos.y + 14, born: ts, ttl: 550 });
      }
      checkDoorwayTransition();
    }

    // Decay attack lunge smoothly
    playerAnim.lungeX *= Math.pow(0.001, dt);
    playerAnim.lungeY *= Math.pow(0.001, dt);

    // 2. Frostbite gauge (warms up near crystal pillars / altars)
    let nearWarmth = false;
    for (const pl of currentRoom.pillars) {
      if (pl.kind === "crystal" && Math.hypot(towerPos.x - pl.x, towerPos.y - pl.y) < 110) { nearWarmth = true; break; }
    }
    if (!nearWarmth) {
      for (const pr of currentRoom.props) {
        if (pr.kind === "altar" && Math.hypot(towerPos.x - pr.x, towerPos.y - pr.y) < 110) { nearWarmth = true; break; }
      }
    }
    frostbite = nearWarmth ? Math.max(0, frostbite - 24 * dt) : Math.min(100, frostbite + (currentFloor === 2 ? 3.2 : 2.1) * dt);

    // Cracked ice floor traps
    for (const tr of currentRoom.traps || []) {
      if (Math.hypot(towerPos.x - tr.x, towerPos.y - tr.y) < tr.r && now > slowUntil + 800) {
        slowUntil = now + 2200;
        addFloat(towerPos.x, towerPos.y - 30, "서리 함정 · 이동 둔화!", "#7dd3fc", false);
      }
    }

    // Proximity auto-pickup for unlocked chests & seals
    for (const p of currentRoom.props) {
      if ((p.kind === "chest" && !p.opened && !p.locked) || (p.kind === "seal" && !p.activated)) {
        if (Math.hypot(towerPos.x - p.x, towerPos.y - p.y) < p.r + 24) interactProp(p);
      }
    }

    // 3. Monster AI & Boss Patterns
    const dStats = calcStats();
    for (const m of currentRoom.monsters) {
      if (m.dead || m.frozenUntil > now) continue;
      const dx = towerPos.x - m.x;
      const dy = towerPos.y - m.y;
      const dist = Math.hypot(dx, dy);
      if (dx !== 0) m.facing = dx >= 0 ? 1 : -1;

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

      if ((m.isBoss || m.isElite) && dist < 350 && now - m.lastSkillAt > 4800) {
        m.lastSkillAt = now;
        m.anim = "attack";
        m.animUntil = ts + 450;
        if (Math.random() < 0.55) {
          m.telegraph = { x: towerPos.x, y: towerPos.y, r: 105, born: ts, fireAt: ts + 1150 };
          addFloat(m.x, m.y - 44, "서리 파동 시전!", "#7dd3fc", true);
          continue;
        } else {
          const len = Math.max(1, dist);
          projectiles.push({ x: m.x, y: m.y, vx: (dx / len) * 350, vy: (dy / len) * 350, dmg: Math.round(m.atk * 1.2), born: ts, ttl: 1800 });
        }
      }

      if (dist < 380 && dist > m.r + 24) {
        m.anim = "walk";
        tryMoveEntity(m, (dx / dist) * m.speed * dt, (dy / dist) * m.speed * dt, m.r * 0.65);
      } else if (dist <= m.r + 30 && now - m.lastAtkAt > (m.isBoss ? 1200 : 1400)) {
        m.lastAtkAt = now;
        m.anim = "attack";
        m.animUntil = ts + 380;
        applyPlayerDamage(m.atk, dStats.def, m.name);
      } else if (ts > m.animUntil) {
        m.anim = "idle";
      }
    }

    // 4. Projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (ts - pr.born > pr.ttl || !isWalkable(pr.x, pr.y, 4)) { projectiles.splice(i, 1); continue; }
      if (Math.hypot(pr.x - towerPos.x, pr.y - towerPos.y) < 22) {
        applyPlayerDamage(pr.dmg, dStats.def, "빙결 창");
        addVfx("ice", pr.x, pr.y, "#7dd3fc", 42);
        projectiles.splice(i, 1);
      }
    }

    // 5. Passive MP regen + snow particles + skill cooldowns
    const mpRate = nearWarmth ? 0.045 : 0.016;
    if (state.player.mp < dStats.maxMp) {
      state.player.mp = Math.min(dStats.maxMp, state.player.mp + dStats.maxMp * mpRate * dt);
    }
    const th = floorLabyrinth.theme;
    for (const pt of particles) {
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      if (pt.x < 0) pt.x += th.roomW;
      if (pt.y > th.roomH) pt.y -= th.roomH;
    }

    const coldFill = document.getElementById("faColdFill");
    if (coldFill) {
      coldFill.style.width = `${Math.round(frostbite)}%`;
      coldFill.classList.toggle("warn", frostbite >= 75);
    }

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
      exitTower(`${srcName}에게 쓰러져 Abyss Gate 입구로 긴급 철수했습니다. (획득 보상 유지)`);
    }
  }

  // ---------- 9. Renderer ----------
  function renderFrame(ts) {
    const canvas = document.getElementById("towerCanvas");
    if (!canvas || !currentRoom || !floorLabyrinth) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth, h = window.innerHeight;
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr); canvas.height = Math.floor(h * dpr);
    }
    const g = canvas.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    const th = floorLabyrinth.theme;
    g.fillStyle = th.bg;
    g.fillRect(0, 0, w, h);

    const camX = towerPos.x - w / 2;
    const camY = towerPos.y - h / 2;
    g.save();
    g.translate(-camX, -camY);

    // 1. Gothic Stone Outer Walls
    g.fillStyle = th.wallFace;
    g.fillRect(14, 14, th.roomW - 28, th.roomH - 28);
    g.fillStyle = th.wallTop;
    g.fillRect(14, 14, th.roomW - 28, 38);

    // 2. Frozen Stone Floor Tiles
    const pad = 54;
    g.fillStyle = th.floorBase;
    g.fillRect(pad, pad, th.roomW - pad * 2, th.roomH - pad * 2);
    g.fillStyle = th.floorAlt;
    const tile = 48;
    for (let tx = pad; tx < th.roomW - pad; tx += tile) {
      for (let ty = pad; ty < th.roomH - pad; ty += tile) {
        if (((Math.floor(tx / tile) + Math.floor(ty / tile)) & 1) === 0) {
          g.fillRect(tx, ty, Math.min(tile, th.roomW - pad - tx), Math.min(tile, th.roomH - pad - ty));
        }
      }
    }
    g.strokeStyle = "rgba(125, 211, 252, 0.22)";
    g.lineWidth = 2;
    g.strokeRect(pad, pad, th.roomW - pad * 2, th.roomH - pad * 2);

    // 3. Directional Ice Arch Doorways (N / S / E / W)
    drawDoorways(g, th, ts);

    // 4. Cracked Ice Floor Traps
    for (const tr of currentRoom.traps || []) {
      g.save();
      g.strokeStyle = "rgba(125, 211, 252, 0.5)";
      g.fillStyle = "rgba(56, 189, 248, 0.12)";
      g.lineWidth = 1.6;
      g.beginPath(); g.arc(tr.x, tr.y, tr.r, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath();
      g.moveTo(tr.x - 18, tr.y - 10); g.lineTo(tr.x, tr.y); g.lineTo(tr.x + 16, tr.y - 14);
      g.moveTo(tr.x, tr.y); g.lineTo(tr.x + 12, tr.y + 18);
      g.stroke();
      g.restore();
    }

    // 5. Footstep frost puffs
    for (let i = footsteps.length - 1; i >= 0; i--) {
      const f = footsteps[i];
      const p = (ts - f.born) / f.ttl;
      if (p >= 1) { footsteps.splice(i, 1); continue; }
      g.fillStyle = `rgba(186, 230, 253, ${(1 - p) * 0.35})`;
      g.beginPath(); g.arc(f.x, f.y, 4 + p * 8, 0, Math.PI * 2); g.fill();
    }

    // 6. Props (Portal, Altar, Chest, Seal Obelisk, Stairs)
    const stairsReady = isFloorStairsUnlocked();
    for (const p of currentRoom.props) drawProp(g, p, ts, stairsReady);

    // 7. Magic Crystal Pillars (Warmth Lightmaps)
    const pulse = 0.85 + 0.15 * Math.sin(ts * 0.004);
    for (const pl of currentRoom.pillars) {
      const rg = g.createRadialGradient(pl.x, pl.y, 6, pl.x, pl.y, 125 * pulse);
      rg.addColorStop(0, "rgba(56, 189, 248, 0.3)");
      rg.addColorStop(1, "rgba(56, 189, 248, 0)");
      g.fillStyle = rg;
      g.beginPath(); g.arc(pl.x, pl.y, 125, 0, Math.PI * 2); g.fill();

      g.fillStyle = "rgba(2, 6, 18, 0.65)";
      g.beginPath(); g.ellipse(pl.x, pl.y + 9, pl.r + 4, pl.r * 0.55, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#1e3a5f";
      g.strokeStyle = "#7dd3fc";
      g.lineWidth = 2;
      g.beginPath(); g.arc(pl.x, pl.y - 6, pl.r * 0.78, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = "#bae6fd";
      g.beginPath();
      g.moveTo(pl.x, pl.y - 28); g.lineTo(pl.x + 9, pl.y - 10); g.lineTo(pl.x, pl.y - 2); g.lineTo(pl.x - 9, pl.y - 10);
      g.closePath(); g.fill();
    }

    // 8. Boss Telegraphs
    for (const m of currentRoom.monsters) {
      if (!m.dead && m.telegraph) {
        const tg = m.telegraph;
        const prog = Math.min(1, (ts - tg.born) / Math.max(1, tg.fireAt - tg.born));
        g.fillStyle = `rgba(56, 189, 248, ${0.12 + prog * 0.24})`;
        g.beginPath(); g.arc(tg.x, tg.y, tg.r, 0, Math.PI * 2); g.fill();
        g.strokeStyle = "#7dd3fc"; g.lineWidth = 2.5;
        g.beginPath(); g.arc(tg.x, tg.y, tg.r * prog, 0, Math.PI * 2); g.stroke();
      }
    }

    // 9. Monsters (Real 3D animated sprites!)
    for (const m of currentRoom.monsters) if (!m.dead) drawMonster(g, m, ts);

    // 10. Projectiles
    for (const pr of projectiles) {
      g.fillStyle = "#e0f2fe";
      g.shadowColor = "#38bdf8"; g.shadowBlur = 12;
      g.beginPath(); g.arc(pr.x, pr.y, 7, 0, Math.PI * 2); g.fill();
      g.shadowBlur = 0;
    }

    // 11. Player Character with Combat & Walk Animations
    drawPlayer(g, ts);

    // 12. Skill & Weapon Slash VFX
    for (let i = vfxList.length - 1; i >= 0; i--) {
      const v = vfxList[i];
      const p = (ts - v.born) / v.ttl;
      if (p >= 1) { vfxList.splice(i, 1); continue; }
      g.save();
      g.globalAlpha = 1 - p;
      if (v.kind === "slash_arc") {
        g.translate(v.x, v.y);
        g.rotate(v.angle);
        const sweep = -1.1 + p * 2.2;
        g.strokeStyle = v.color;
        g.lineWidth = 7 * (1 - p * 0.5);
        g.lineCap = "round";
        g.shadowColor = v.color;
        g.shadowBlur = 14;
        g.beginPath();
        g.arc(0, 0, v.radius * (0.7 + p * 0.35), sweep - 0.75, sweep + 0.45);
        g.stroke();
        g.strokeStyle = "#ffffff";
        g.lineWidth = 2.5;
        g.beginPath();
        g.arc(0, 0, v.radius * (0.7 + p * 0.35), sweep - 0.45, sweep + 0.35);
        g.stroke();
      } else {
        g.strokeStyle = v.color;
        g.lineWidth = v.kind === "meteor" ? 6 : 3.5;
        g.beginPath(); g.arc(v.x, v.y, v.radius * (0.3 + p * 0.85), 0, Math.PI * 2); g.stroke();
        g.fillStyle = v.color; g.globalAlpha = (1 - p) * 0.22; g.fill();
      }
      g.restore();
    }

    // 13. Floating Numbers
    for (let i = floatNums.length - 1; i >= 0; i--) {
      const fn = floatNums[i];
      const p = (ts - fn.born) / fn.ttl;
      if (p >= 1) { floatNums.splice(i, 1); continue; }
      g.save();
      g.globalAlpha = 1 - p;
      g.font = fn.big ? "900 15px 'Noto Sans KR', sans-serif" : "800 13px 'JetBrains Mono', monospace";
      g.textAlign = "center";
      g.strokeStyle = "rgba(0,0,0,0.88)"; g.lineWidth = 3;
      g.strokeText(fn.text, fn.x, fn.y - p * 36);
      g.fillStyle = fn.color;
      g.fillText(fn.text, fn.x, fn.y - p * 36);
      g.restore();
    }

    // 14. Snow Particles
    g.fillStyle = "#e0f2fe";
    for (const pt of particles) {
      g.globalAlpha = pt.a;
      g.beginPath(); g.arc(pt.x, pt.y, pt.sz, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    g.restore();

    // 15. Dungeon Vignette + Frostbite Edge Frost
    const vig = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.26, w / 2, h / 2, Math.max(w, h) * 0.72);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, frostbite >= 75 ? "rgba(14, 65, 110, 0.76)" : "rgba(3, 8, 18, 0.7)");
    g.fillStyle = vig;
    g.fillRect(0, 0, w, h);
  }

  function drawDoorways(g, th, ts) {
    const cx = th.roomW / 2, cy = th.roomH / 2;
    const glow = 0.65 + 0.35 * Math.sin(ts * 0.004);
    const drawDoor = (x, y, w, h, nextId, labelPos) => {
      const nextRm = floorLabyrinth.rooms[nextId];
      g.save();
      g.fillStyle = `rgba(56, 189, 248, ${0.22 * glow})`;
      g.strokeStyle = "#7dd3fc";
      g.lineWidth = 3;
      g.fillRect(x, y, w, h);
      g.strokeRect(x, y, w, h);
      g.font = "900 11px 'Noto Sans KR', sans-serif";
      g.textAlign = "center";
      g.fillStyle = "#bae6fd";
      g.fillText(nextRm?.visited ? nextRm.name : "미탐험 얼음 통로", labelPos.x, labelPos.y);
      g.restore();
    };
    if (currentRoom.doors.N) drawDoor(cx - 56, 22, 112, 34, currentRoom.doors.N, { x: cx, y: 74 });
    if (currentRoom.doors.S) drawDoor(cx - 56, th.roomH - 56, 112, 34, currentRoom.doors.S, { x: cx, y: th.roomH - 64 });
    if (currentRoom.doors.W) drawDoor(22, cy - 56, 34, 112, currentRoom.doors.W, { x: 112, y: cy + 4 });
    if (currentRoom.doors.E) drawDoor(th.roomW - 56, cy - 56, 34, 112, currentRoom.doors.E, { x: th.roomW - 112, y: cy + 4 });
  }

  function drawProp(g, p, ts, stairsReady) {
    g.save();
    if (p.kind === "portal") {
      const ang = ts * 0.003;
      const rg = g.createRadialGradient(p.x, p.y, 6, p.x, p.y, 44);
      rg.addColorStop(0, "rgba(224,242,254,0.92)"); rg.addColorStop(0.55, "rgba(56,189,248,0.5)"); rg.addColorStop(1, "rgba(14,116,144,0)");
      g.fillStyle = rg; g.beginPath(); g.arc(p.x, p.y, 44, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "#7dd3fc"; g.lineWidth = 2.5; g.setLineDash([8, 6]);
      g.beginPath(); g.arc(p.x, p.y, 28, ang, ang + Math.PI * 2); g.stroke(); g.setLineDash([]);
    } else if (p.kind === "seal") {
      g.fillStyle = p.activated ? "rgba(192,132,252,0.35)" : "rgba(56,189,248,0.18)";
      g.strokeStyle = p.activated ? "#e879f9" : "#7dd3fc";
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(p.x, p.y - 30); g.lineTo(p.x + 18, p.y); g.lineTo(p.x, p.y + 24); g.lineTo(p.x - 18, p.y);
      g.closePath(); g.fill(); g.stroke();
    } else if (p.kind === "stairs") {
      g.fillStyle = stairsReady ? "rgba(56,189,248,0.28)" : "rgba(71,85,105,0.35)";
      g.strokeStyle = stairsReady ? "#7dd3fc" : "#f43f5e";
      g.lineWidth = 2.2;
      g.fillRect(p.x - 44, p.y - 28, 88, 56); g.strokeRect(p.x - 44, p.y - 28, 88, 56);
      for (let i = 0; i < 4; i++) {
        g.fillStyle = stairsReady ? `rgba(186,230,253,${0.25 + i * 0.15})` : "rgba(148,163,184,0.25)";
        g.fillRect(p.x - 36, p.y + 14 - i * 11, 72, 8);
      }
    } else if (p.kind === "altar") {
      g.strokeStyle = "#38bdf8"; g.lineWidth = 1.8;
      g.beginPath(); g.arc(p.x, p.y, 34, 0, Math.PI * 2); g.stroke();
      g.fillStyle = "#1e3a5f"; g.fillRect(p.x - 18, p.y - 12, 36, 24);
      g.fillStyle = "#bae6fd"; g.beginPath(); g.arc(p.x, p.y - 2, 7, 0, Math.PI * 2); g.fill();
    } else if (p.kind === "chest") {
      g.fillStyle = p.opened ? "#334155" : p.locked ? "#1e293b" : "#0284c7";
      g.strokeStyle = p.opened ? "#64748b" : p.locked ? "#f43f5e" : "#fde047";
      g.lineWidth = 2.2;
      g.fillRect(p.x - 18, p.y - 13, 36, 26); g.strokeRect(p.x - 18, p.y - 13, 36, 26);
      g.fillStyle = p.opened ? "#475569" : "#fde047"; g.fillRect(p.x - 4, p.y - 3, 8, 7);
    }
    g.font = "800 11px 'Noto Sans KR', sans-serif";
    g.textAlign = "center";
    g.fillStyle = "#e0f2fe";
    const status = p.opened || p.activated ? " (완료)" : "";
    g.fillText(p.label + status, p.x, p.y + p.r + 15);
    g.restore();
  }

  function drawMonster(g, m, ts) {
    const isHit = m.hitFlash > ts;
    const isFrozen = m.frozenUntil > Date.now();
    const spec = MONSTER_SPRITES[m.kind] || MONSTER_SPRITES.yeti;
    const frameIdx = Math.floor(ts / 140) % 6;
    const animKey = m.anim === "attack" ? "attack" : m.anim === "walk" ? "walk" : "idle";
    const url = `../assets/images/worldmap/monsters/${spec.dir}/${animKey}_00${frameIdx}.png`;
    const img = getCachedImg(url);

    g.save();
    g.fillStyle = "rgba(0,0,0,0.62)";
    g.beginPath(); g.ellipse(m.x, m.y + m.r * 0.72, m.r * 0.95, m.r * 0.36, 0, 0, Math.PI * 2); g.fill();

    if (m.id === targetMobId) {
      g.strokeStyle = "#fde047"; g.lineWidth = 2;
      g.beginPath(); g.ellipse(m.x, m.y + m.r * 0.65, m.r + 8, m.r * 0.45 + 4, 0, 0, Math.PI * 2); g.stroke();
    }

    if (img && img.complete && img.naturalWidth > 0) {
      g.save();
      g.translate(m.x, m.y);
      if (m.facing < 0) g.scale(-1, 1);
      if (isHit) g.filter = "brightness(2.4)";
      else if (isFrozen) g.filter = "hue-rotate(170deg) brightness(1.3)";
      else if (m.isBoss || m.isElite) g.filter = "drop-shadow(0 0 10px rgba(56,189,248,0.85))";
      const sz = spec.size;
      g.drawImage(img, -sz / 2, -sz * 0.62, sz, sz);
      g.restore();
    } else {
      g.fillStyle = isHit ? "#fff" : "#38bdf8";
      g.beginPath(); g.arc(m.x, m.y, m.r, 0, Math.PI * 2); g.fill();
    }

    const bw = Math.max(48, m.r * 2.2);
    const bx = m.x - bw / 2, by = m.y - m.r - 22;
    g.fillStyle = "rgba(2,6,18,0.85)"; g.fillRect(bx, by, bw, 5);
    g.fillStyle = m.isBoss || m.isElite ? "#f43f5e" : "#38bdf8";
    g.fillRect(bx, by, bw * Math.max(0, m.hp / m.maxHp), 5);
    g.font = m.isBoss || m.isElite ? "900 12px 'Noto Sans KR', sans-serif" : "800 10.5px 'Noto Sans KR', sans-serif";
    g.textAlign = "center";
    g.fillStyle = m.isBoss || m.isElite ? "#fde047" : "#e2e8f0";
    g.fillText(m.name, m.x, by - 4);
    g.restore();
  }

  function drawPlayer(g, ts) {
    const isAtk = playerAnim.attackUntil > ts;
    const isHurt = playerAnim.hurtUntil > ts;
    const isCast = playerAnim.castUntil > ts;
    const isWalk = towerPos.vx !== 0;

    const px = towerPos.x + playerAnim.lungeX + (isHurt ? Math.sin(ts * 0.09) * 4 : 0);
    const py = towerPos.y + playerAnim.lungeY;

    g.save();
    // Casting arcane circle under player feet
    if (isCast) {
      g.strokeStyle = playerAnim.castColor;
      g.lineWidth = 2.2;
      g.beginPath(); g.ellipse(px, py + 16, 30, 12, 0, 0, Math.PI * 2); g.stroke();
    }

    g.fillStyle = "rgba(0,0,0,0.62)";
    g.beginPath(); g.ellipse(px, py + 18, 18, 7, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = isHurt ? "#fb7185" : "rgba(250, 204, 21, 0.72)";
    g.lineWidth = 1.6;
    g.beginPath(); g.ellipse(px, py + 17, 21, 8.5, 0, 0, Math.PI * 2); g.stroke();

    // Try animated map frame sprite first, fallback to portrait
    const animState = isAtk ? "attack" : isWalk ? "walk" : "idle";
    const tick = Math.floor(ts / 110);
    let url = null;
    try { url = getPlayerAnimUrl?.(animState, tick) || getPlayerSpriteUrl?.(); } catch (_) {}
    const img = getCachedImg(url);

    if (img && img.complete && img.naturalWidth > 0) {
      g.save();
      g.translate(px, py);
      if (towerPos.facing < 0) g.scale(-1, 1);
      const bob = isWalk ? Math.abs(Math.sin(playerAnim.walkCycle)) * -5 : Math.sin(ts * 0.005) * 1.8;
      const tilt = isAtk ? 0.16 : isWalk ? Math.sin(playerAnim.walkCycle) * 0.05 : 0;
      g.rotate(tilt);
      if (isHurt) g.filter = "brightness(1.8) sepia(1) hue-rotate(-50deg) saturate(4)";
      g.drawImage(img, -30, -40 + bob, 60, 62);
      g.restore();
    } else {
      g.fillStyle = isHurt ? "#fb7185" : "#facc15";
      g.beginPath(); g.arc(px, py, 16, 0, Math.PI * 2); g.fill();
    }

    g.font = "900 11px 'Noto Sans KR', sans-serif";
    g.textAlign = "center";
    g.fillStyle = "#fef08a";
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
    exitTower,
    castSkill
  };
}
