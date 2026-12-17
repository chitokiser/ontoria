// ============================================================
// ⛵ 실시간 3D glTF/GLB 해양 에셋 렌더러 (Three.js 3/4 Isometric Overlay · v0.453)
//  - 유저 범선: /assets/models/myworld/ship_t/ship_t.glb (Ship T by gogiart · CC-BY-4.0 · 0.98MB)
//  - 대왕고래: /assets/models/myworld/whale/whale.glb ("whale 3d model" by JUDE_ARTZZ_STUDIO · CC-BY-4.0 · 0.45MB, 혹등고래 유영 리깅 애니메이션)
//  - 해적선 & 황금 유령선: /assets/models/myworld/pirate_ship/pirate_ship.glb (Pirate ship by MatthewBlake · CC-BY-4.0 · 0.57MB)
//    · 돛대 위 해적 로고(Jolly Roger 해골 깃발) 실시간 펄럭임
//    · 유령선 전용 반투명 발광 셰이더 + 3D 상승 영혼/황금 불씨 파티클
//    · 범선·해적선·유령선 포격 시 3D 반동 + 포구 화염·연기 + 포탄 포물선 궤적 + 착탄 폭발 애니메이션!
// ============================================================

const SHIP_GLB_URL = "/assets/models/myworld/ship_t/ship_t.glb?v=0.450";
const PLIOSAUR_GLB_URL = "/assets/models/myworld/whale/whale.glb?v=0.508";
// v0.508: 범선 레벨별 4단계 3D 외형 (yaw = 원본 선수를 +Z로 맞추는 회전)
//  1 목선(Lv.1~4) Nao Victoria · 2 철갑선(Lv.5~9) Ship JJJ · 3 마법 룬 범선(Lv.10~14) Echoes of the Deep galleon · 4 고대 용/빙하 함선(Lv.15+) Ship T
const SHIP_STAGE_MODELS = {
  1: { url: "/assets/models/myworld/ship_stages/nao_victoria.glb?v=0.508", yaw: 0 },
  2: { url: "/assets/models/myworld/ship_stages/ship_jjj.glb?v=0.508", yaw: -Math.PI / 2 },
  3: { url: "/assets/models/myworld/ship_stages/echoes_galleon.glb?v=0.508", yaw: 0 }
};
const SHIP_STAGE_AURA = { 1: null, 2: 0xf59e0b, 3: 0xa855f7, 4: 0x38bdf8 };
function shipStageOfLevel(lv) {
  const l = Math.max(1, Math.floor(Number(lv) || 1));
  return l >= 15 ? 4 : l >= 10 ? 3 : l >= 5 ? 2 : 1;
}
const PIRATE_SHIP_GLB_URL = "/assets/models/myworld/pirate_ship/pirate_ship.glb?v=0.453";
const PISTOSAUR_GLB_URL = "/assets/models/myworld/pistosaur/pistosaur.glb?v=0.462";
const SOLUS_KNIGHT_GLB_URL = "/assets/models/myworld/solus_knight/solus_knight.glb?v=0.459";
const PHOENIX_GLB_URL = "/assets/models/myworld/phoenix_bird/phoenix_bird.glb?v=0.465";
const OGRE_LORD_GLB_URL = "/assets/models/myworld/ogre_lord/ogre_lord.glb?v=0.467";
const CHIMERA_GLB_URL = "/assets/models/myworld/chimera/chimera.glb?v=0.470";
const STORM_GIANT_GLB_URL = "/assets/models/myworld/storm_giant/storm_giant.glb?v=0.471";
const CATAPULT_GLB_URL = "/assets/models/myworld/catapult/catapult.glb?v=0.472";
const CATHEDRAL_GLB_URL = "/assets/models/myworld/cathedral/cathedral.glb?v=0.489";
const BR52_LOCO_GLB_URL = "/assets/models/myworld/br52_loco/br52_loco.glb?v=0.474";
const LAVA_MONSTER_GLB_URL = "/assets/models/myworld/lava_monster/lava_monster.glb?v=0.475";
const LIGHT_MONSTER_GLB_URL = "/assets/models/myworld/light_monster/light_monster.glb?v=0.477";
const ALKONOST_GLB_URL = "/assets/models/myworld/alkonost_claw/alkonost_claw.glb?v=0.484";
const ABYSS_JELLY_GLB_URL = "/assets/models/myworld/abyss_jelly/abyss_jelly.glb?v=0.478";
const GNOLL_KNIGHT_GLB_URL = "/assets/models/myworld/gnoll_knight/gnoll_knight.glb?v=0.479";
// ❄️ 겨울 기후대(|lat| >= 33°) 전용 3D 빙결 몬스터 5종 (온디맨드 lazy 로드)
// 🔍 v0.542 줌 배율 통일: 유저 캐릭터·2D 몬스터와 같은 곡선 (myworld-app updateMapZoomScale 의 --wm-zoom-scale 과 동일)
//   예전 3D 몬스터·배는 1.08^(줌-15)에 상·하한을 걸어 거의 고정 크기 → 확대/축소해도 크기가 안 변하던 문제
export function entityZoomScale(z) {
  return z <= 15 ? Math.max(0.32, Math.pow(2, (z - 15) * 0.85)) : Math.min(1.55, 1 + (z - 15) * 0.18);
}

const ICE_FIELD_3D_SPECS = Object.freeze({
  // v0.556: 새 모델 (Artist · 언월도 여우귀 전사) — 대기·공격 클립 분리, 공격은 진행도로 클립 시간 지정
  frostbear:     { url: "/assets/models/myworld/frostbear/frostbear.glb?v=0.556",         basePx: 50, aura: 0x38bdf8, burst: 0x7dd3fc, atkClip: "attack", poseFit: true, fitExclude: /^wp_/, liftPx: 12 },
  ice_golem:     { url: "/assets/models/myworld/ice_golem/ice_golem.glb?v=0.496",         basePx: 62, aura: 0x67e8f9, burst: 0xbae6fd },
  ice_elemental: { url: "/assets/models/myworld/ice_elemental/ice_elemental.glb?v=0.495", basePx: 66, aura: 0x0ea5e9, burst: 0xe0f2fe },
  icy_dragon:    { url: "/assets/models/myworld/icy_dragon/icy_dragon.glb?v=0.499",       basePx: 74, aura: 0x38bdf8, burst: 0x7dd3fc },
  ice_king:      { url: "/assets/models/myworld/ice_king/ice_king.glb?v=0.497",           basePx: 68, aura: 0xa855f7, burst: 0x38bdf8 }
});
const DRACO_DECODER_URL = "https://www.gstatic.com/draco/versioned/decoders/1.5.7/";

export function initModel3dLayer(ctx) {
  const { state, map, map3dCtrl, oceanVoyageApi, distMeters } = ctx;

  let THREE = null;
  let SkeletonUtils = null;
  let shipProto = null;
  const shipStageProtos = {};   // stage -> normalized proto (4 = ship_t)
  const shipStageLoading = {};
  let pliosaurSourceScene = null;
  let pliosaurNormScale = 1;
  let pliosaurNormOffset = null;
  let pliosaurNormHeight = 0.22;
  let pliosaurRotateY = 0;
  let pliosaurClips = [];
  let pirateProto = null;
  let pistosaurSourceScene = null;
  let pistosaurClips = [];
  let pistosaurNormScale = 1;
  let pistosaurNormOffset = null;
  let pistosaurNormHeight = 0.36;
  let solusSourceScene = null;
  let solusClips = [];
  let solusNormScale = 1;
  let solusNormOffset = null;
  let phoenixSourceScene = null;
  let phoenixClips = [];
  let phoenixNormScale = 1;
  let phoenixNormOffset = null;
  let ogreSourceScene = null;
  let ogreClips = [];
  let ogreNormScale = 1;
  let ogreNormOffset = null;
  let chimeraSourceScene = null;
  let chimeraClips = [];
  let chimeraNormScale = 1;
  let chimeraNormOffset = null;
  let stormSourceScene = null;
  let stormClips = [];
  let stormNormScale = 1;
  let stormNormOffset = null;
  let catapultSourceScene = null;
  let catapultClips = [];
  let catapultNormScale = 1;
  let catapultNormOffset = null;
  let br52SourceScene = null;
  let br52Clips = [];
  let br52NormScale = 1;
  let br52NormOffset = null;
  let br52Chimney = null;           // 굴뚝 위치 (정규화 좌표)
  let br52Headlamp = null;          // 전조등 위치
  let br52MetersPerUnit = 24;       // 정규화 1단위 = 몇 m
  let lavaSourceScene = null;
  let lavaClips = [];
  let lavaNormScale = 1;
  let lavaNormOffset = null;
  let lightSourceScene = null;
  let lightClips = [];
  let lightNormScale = 1;
  let lightNormOffset = null;
  let jellySourceScene = null;
  let jellyClips = [];
  let jellyNormScale = 1;
  let jellyNormHeight = 0.8;
  let jellyNormOffset = null;
  let gnollSourceScene = null;
  let gnollClips = [];
  let gnollNormScale = 1;
  let gnollNormOffset = null;
  let jollyTexNormal = null;
  let jollyTexGhost = null;

  let loadStarted = false;
  let shipReady = false;
  let pliosaurReady = false;
  let pirateReady = false;
  let krakenReady = false;
  let solusReady = false;
  let phoenixReady = false;
  let ogreReady = false;
  let chimeraReady = false;
  let stormReady = false;
  let catapultReady = false;
  let br52Ready = false;
  let lavaReady = false;
  let lightReady = false;
  let jellyReady = false;
  let gnollReady = false;

  let canvas = null;
  let renderer = null;
  let scene = null;
  let camera = null;

  let myShipGroup = null;
  let shipWrapTentacles = null; // 🐙 크라켄이 내 범선을 감싸안는 3D 촉수 링
  let krakenWrapAt = 0;
  let krakenWrapUntil = 0;
  const otherShipGroups = new Map();  // uid -> THREE.Group
  let myShipEvolveUntil = 0;
  const harborShipGroups = new Map(); // harborId -> THREE.Group (항구 정박 3D 범선 · 깃발 흔들림 연출)
  const pliosaurGroups = new Map();   // mobId -> entry
  const pirateGroups = new Map();     // id -> entry
  const krakenGroups = new Map();     // id -> entry
  const solusGroups = new Map();      // monId -> entry (T13 심연 기사단장 · Solus The Knight 골격 애니메이션)
  const phoenixGroups = new Map();    // monId -> entry (T10 홍염 봉황 · Phoenix Bird 골격 애니메이션)
  const ogreGroups = new Map();       // monId -> entry (T8 오우거 군주 · Blades Ogre 골격 애니메이션)
  const chimeraGroups = new Map();    // monId -> entry (T11 키메라 · Scourger Rig 골격 애니메이션)
  const stormGroups = new Map();      // monId -> entry (T10 뇌운 거인 · Skeleton Animated 골격 애니메이션)
  const catapultGroups = new Map();   // structId -> entry (공성 투석기 · drive/shoot 애니메이션)
  const trainCarGroups = new Map();   // carIdx (0=BR52기관차, 1~4=빈티지 객차) -> entry
  const lavaGroups = new Map();       // monId -> entry (T5 용암 유령 · Lava Monster 골격 애니메이션)
  const lightGroups = new Map();      // monId -> entry (T15 광휘의 수호자 · Light Monster 고정형 골격 애니메이션)
  let alkSourceScene = null;
  let alkClips = [];
  let alkNormScale = 1;
  let alkNormOffset = null;
  let alkReady = false;
  const alkGroups = new Map();        // monId -> entry (T14 폭풍발톱 알코노스트 · Alkonost Claw 비행 골격 애니메이션)
  let cathedralSourceScene = null;
  let cathedralNormScale = 1;
  let cathedralNormOffset = null;
  let cathedralReady = false;
  const cathedralGroups = new Map();  // structId -> entry (⛪ 성당 · Stiftskirche St. Gallen 3D)
  const jellyGroups = new Map();      // mobId -> entry (심연 해파리 · Stalked Jellyfish 2/3 이상 수면 아래 잠수)
  const gnollGroups = new Map();      // monId -> entry (T3 놀 추적자 · knight strangled 골격 애니메이션)
  const iceFieldModels = new Map();   // tplKey -> { status, scene, clips, scale, offset }
  const iceFieldGroups = new Map();   // monId -> entry (겨울 기후대 3D 빙결 몬스터 5종)
  let sharedGltfLoader = null;
  const shipRecoils = new Map();      // key ("me" | mobId) -> { at, until }
  const cannonFxList = [];            // active 3D cannonballs & smoke/muzzle/impact particles

  let smoothHeadingRad = Math.PI * 0.25;
  let lastLat = null;
  let lastLng = null;
  let lastRenderPerf = 0;
  let rafId = null;

  function ensureCanvas() {
    if (canvas) return canvas;
    canvas = document.createElement("canvas");
    canvas.id = "mwShip3dOverlayCanvas";
    canvas.style.cssText = `
      position: fixed; inset: 0; width: 100vw; height: 100dvh;
      pointer-events: none; z-index: 445; display: none;
    `;
    document.body.appendChild(canvas);
    return canvas;
  }

  function resizeRenderer() {
    if (!renderer || !camera || !canvas) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.left = -w / 2;
    camera.right = w / 2;
    camera.top = h / 2;
    camera.bottom = -h / 2;
    camera.updateProjectionMatrix();
  }

  // 🏴‍☠️ 돛대 해적 로고 깃발 (Jolly Roger Skull & Crossbones CanvasTexture)
  function createJollyRogerTexture(isGhost = false) {
    const c = document.createElement("canvas");
    c.width = 160;
    c.height = 104;
    const ctx2 = c.getContext("2d");

    // 깃발 배경
    ctx2.fillStyle = isGhost ? "rgba(8, 36, 56, 0.92)" : "#0b0f19";
    ctx2.fillRect(0, 0, c.width, c.height);
    // 테두리
    ctx2.strokeStyle = isGhost ? "#fde047" : "#ef4444";
    ctx2.lineWidth = 5;
    ctx2.strokeRect(3, 3, c.width - 6, c.height - 6);

    // X자 교차 뼈 (Crossbones)
    ctx2.strokeStyle = isGhost ? "#fef08a" : "#f8fafc";
    ctx2.lineWidth = 8;
    ctx2.lineCap = "round";
    ctx2.beginPath();
    ctx2.moveTo(42, 26); ctx2.lineTo(118, 82);
    ctx2.moveTo(118, 26); ctx2.lineTo(42, 82);
    ctx2.stroke();

    // 해골 두개골 (Skull)
    ctx2.fillStyle = isGhost ? "#67e8f9" : "#ffffff";
    ctx2.beginPath();
    ctx2.arc(80, 44, 21, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillRect(67, 56, 26, 15);

    // 눈구멍
    ctx2.fillStyle = isGhost ? "#082f49" : "#090d16";
    ctx2.beginPath();
    ctx2.arc(72, 43, 5.5, 0, Math.PI * 2);
    ctx2.arc(88, 43, 5.5, 0, Math.PI * 2);
    ctx2.fill();

    // 이빨 선
    ctx2.strokeStyle = isGhost ? "#082f49" : "#090d16";
    ctx2.lineWidth = 2.4;
    for (const tx of [73, 80, 87]) {
      ctx2.beginPath();
      ctx2.moveTo(tx, 60); ctx2.lineTo(tx, 71);
      ctx2.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function normalizeModel(root, yBias = 0.25) {
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const normScale = 1 / maxDim;

    const inner = new THREE.Group();
    root.position.set(-center.x, -box.min.y - size.y * yBias, -center.z);
    if (size.x > size.z * 1.15) {
      root.rotation.y = Math.PI / 2;
    }
    inner.add(root);
    inner.scale.setScalar(normScale);

    root.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (m.metalness !== undefined) m.metalness = Math.min(0.28, m.metalness);
          if (m.roughness !== undefined) m.roughness = Math.max(0.45, m.roughness);
        });
      }
    });
    return inner;
  }

  async function ensureThreeAndModels() {
    if (loadStarted) return;
    loadStarted = true;
    try {
      const [threeMod, gltfMod, dracoMod, skelMod] = await Promise.all([
        import("https://esm.sh/three@0.169.0"),
        import("https://esm.sh/three@0.169.0/examples/jsm/loaders/GLTFLoader.js"),
        import("https://esm.sh/three@0.169.0/examples/jsm/loaders/DRACOLoader.js"),
        import("https://esm.sh/three@0.169.0/examples/jsm/utils/SkeletonUtils.js")
      ]);
      THREE = threeMod;
      SkeletonUtils = skelMod;
      const { GLTFLoader } = gltfMod;
      const { DRACOLoader } = dracoMod;

      ensureCanvas();
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.localClippingEnabled = true;
      renderer.setClearColor(0x000000, 0);

      scene = new THREE.Scene();
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, -2000, 2000);
      camera.position.set(0, 0, 1000);
      camera.lookAt(0, 0, 0);
      resizeRenderer();
      window.addEventListener("resize", resizeRenderer);

      scene.add(new THREE.AmbientLight(0xdbeafe, 1.35));
      scene.add(new THREE.HemisphereLight(0xfef9c3, 0x1e3a5f, 1.25));
      const sun = new THREE.DirectionalLight(0xfffbeb, 2.0);
      sun.position.set(220, 320, 420);
      scene.add(sun);
      const rim = new THREE.DirectionalLight(0x38bdf8, 1.2);
      rim.position.set(-280, -140, 240);
      scene.add(rim);

      jollyTexNormal = createJollyRogerTexture(false);
      jollyTexGhost = createJollyRogerTexture(true);

      const draco = new DRACOLoader();
      draco.setDecoderPath(DRACO_DECODER_URL);
      const loader = new GLTFLoader();
      loader.setDRACOLoader(draco);
      sharedGltfLoader = loader;

      // 1) 유저 범선 ship_t.glb
      loader.load(SHIP_GLB_URL, (gltf) => {
        shipProto = normalizeModel(gltf.scene, 0.25);
        shipProto.userData.topY = shipTopY(shipProto);
        shipStageProtos[4] = shipProto;
        shipReady = true;
        startRenderLoop();
      }, undefined, (e) => console.warn("[model-3d-layer] ship_t.glb load failed:", e));

      // 2) 대왕고래 whale.glb (혹등고래 SkinnedMesh + 유영 애니메이션 — SkeletonUtils.clone 필수!)
      loader.load(PLIOSAUR_GLB_URL, (gltf) => {
        const root = gltf.scene;
        root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const sc = 1.25 / maxDim;
        pliosaurNormScale = sc;
        pliosaurNormHeight = Math.max(0.18, size.y * sc);
        pliosaurNormOffset = new THREE.Vector3(-center.x * sc, -box.min.y * sc, -center.z * sc);
        pliosaurRotateY = size.x > size.z * 1.15 ? Math.PI / 2 : 0;
        pliosaurSourceScene = root;
        pliosaurClips = gltf.animations || [];
        pliosaurReady = true;
        document.querySelectorAll(".ov-whale-2d-img").forEach((el) => { el.style.opacity = "0"; });
        startRenderLoop();
      }, undefined, (e) => console.warn("[model-3d-layer] whale.glb load failed:", e));

      // 3) 해적선 & 황금 유령선 pirate_ship.glb
      loader.load(PIRATE_SHIP_GLB_URL, (gltf) => {
        pirateProto = normalizeModel(gltf.scene, 0.22);
        pirateReady = true;
        document.querySelectorAll(".ov-pirate-2d-img").forEach((el) => { el.style.opacity = "0"; });
        startRenderLoop();
      }, undefined, (e) => console.warn("[model-3d-layer] pirate_ship.glb load failed:", e));

      // 4) 🦕 심해 피스토사우루스 & 심연의 대왕 피스토사우루스 pistosaur.glb (CC-BY-4.0 · 0.27MB · SwimmingBiting 골격 애니메이션)
      loader.load(PISTOSAUR_GLB_URL, (gltf) => {
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const sc = 1.15 / maxDim;
        const center = new THREE.Vector3();
        box.getCenter(center);
        pistosaurNormScale = sc;
        pistosaurNormHeight = Math.max(0.24, size.y * sc);
        pistosaurNormOffset = new THREE.Vector3(-center.x * sc, -box.min.y * sc, -center.z * sc);
        pistosaurSourceScene = root;
        pistosaurClips = gltf.animations || [];
        krakenReady = true;
        document.querySelectorAll(".ov-kraken-2d-img").forEach((el) => { el.style.opacity = "0"; });
        startRenderLoop();
      }, undefined, (e) => console.warn("[model-3d-layer] pistosaur.glb load failed:", e));

      // 5) ⚔️ T13 심연 기사단장 (Solus The Knight · CC-BY-4.0 · 0.50MB · 6종 내장 골격 애니메이션)
      loader.load(SOLUS_KNIGHT_GLB_URL, (gltf) => {
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const sc = 1.0 / maxDim;
        const center = new THREE.Vector3();
        box.getCenter(center);
        solusNormScale = sc;
        solusNormOffset = new THREE.Vector3(-center.x * sc, -box.min.y * sc - 0.36, -center.z * sc);
        solusSourceScene = root;
        solusClips = gltf.animations || [];
        solusReady = true;
        document.querySelectorAll(".ov-abyss3d-2d-img").forEach((el) => { el.style.opacity = "0"; });
        startRenderLoop();
      }, undefined, (e) => console.warn("[model-3d-layer] solus_knight.glb load failed:", e));

      // 6) 🔥 T10 홍염 봉황 (Phoenix Bird by NORBERTO-3D · CC-BY-4.0 · 0.44MB · 264채널 날갯짓 골격 애니메이션)
      loader.load(PHOENIX_GLB_URL, (gltf) => {
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const sc = 1.15 / maxDim;
        const center = new THREE.Vector3();
        box.getCenter(center);
        phoenixNormScale = sc;
        phoenixNormOffset = new THREE.Vector3(-center.x * sc, -center.y * sc + 0.10, -center.z * sc);
        phoenixSourceScene = root;
        phoenixClips = gltf.animations || [];
        phoenixReady = true;
        document.querySelectorAll(".ov-phoenix3d-2d-img").forEach((el) => { el.style.opacity = "0"; });
        startRenderLoop();
      }, undefined, (e) => console.warn("[model-3d-layer] phoenix_bird.glb load failed:", e));

      // 7) 👹 T8 오우거 군주 (The Elder Scrolls Blades Ogre by OrangeSauceu · CC-BY-4.0 · 1.18MB · 6종 골격 애니메이션)
      loader.load(OGRE_LORD_GLB_URL, (gltf) => {
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const sc = 1.05 / maxDim;
        const center = new THREE.Vector3();
        box.getCenter(center);
        ogreNormScale = sc;
        ogreNormOffset = new THREE.Vector3(-center.x * sc, -box.min.y * sc - 0.36, -center.z * sc);
        ogreSourceScene = root;
        ogreClips = gltf.animations || [];
        ogreReady = true;
        document.querySelectorAll(".ov-ogre3d-2d-img").forEach((el) => { el.style.opacity = "0"; });
        startRenderLoop();
      }, undefined, (e) => console.warn("[model-3d-layer] ogre_lord.glb load failed:", e));

      // 8) 🦁 T11 키메라 (Scourger Rig by DM-913 · CC-BY-4.0 · 2.14MB · 4종 골격 애니메이션)
      loader.load(CHIMERA_GLB_URL, (gltf) => {
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const sc = 1.08 / maxDim;
        const center = new THREE.Vector3();
        box.getCenter(center);
        chimeraNormScale = sc;
        chimeraNormOffset = new THREE.Vector3(-center.x * sc, -box.min.y * sc - 0.34, -center.z * sc);
        chimeraSourceScene = root;
        chimeraClips = gltf.animations || [];
        chimeraReady = true;
        document.querySelectorAll(".ov-chimera3d-2d-img").forEach((el) => { el.style.opacity = "0"; });
        startRenderLoop();
      }, undefined, (e) => console.warn("[model-3d-layer] chimera.glb load failed:", e));

      // 9) ⚡ T10 뇌운 거인 (Skeleton Animated by One_Boy · CC-BY-4.0 · 1.28MB · 273채널 검/방패 골격 애니메이션)
      loader.load(STORM_GIANT_GLB_URL, (gltf) => {
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const sc = 1.0 / maxDim;
        const center = new THREE.Vector3();
        box.getCenter(center);
        stormNormScale = sc;
        stormNormOffset = new THREE.Vector3(-center.x * sc, -box.min.y * sc - 0.34, -center.z * sc);
        stormSourceScene = root;
        stormClips = gltf.animations || [];
        stormReady = true;
        document.querySelectorAll(".ov-storm3d-2d-img").forEach((el) => { el.style.opacity = "0"; });
        startRenderLoop();
      }, undefined, (e) => console.warn("[model-3d-layer] storm_giant.glb load failed:", e));

      // 10) 🪨 공성 투석기 (Catapult — the roar of ancient power by LadybirdPati · CC-BY-4.0 · 66.8KB · drive/shoot 애니메이션)
      loader.load(CATAPULT_GLB_URL, (gltf) => {
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const sc = 1.05 / maxDim;
        const center = new THREE.Vector3();
        box.getCenter(center);
        catapultNormScale = sc;
        catapultNormOffset = new THREE.Vector3(-center.x * sc, -box.min.y * sc - 0.30, -center.z * sc);
        catapultSourceScene = root;
        catapultClips = gltf.animations || [];
        catapultReady = true;
        if (!document.getElementById("mwCatapult3dHideStyle")) {
          const st = document.createElement("style");
          st.id = "mwCatapult3dHideStyle";
          st.textContent = ".siege-catapult { opacity: 0 !important; }";
          document.head.appendChild(st);
        }
        startRenderLoop();
      }, undefined, (e) => console.warn("[model-3d-layer] catapult.glb load failed:", e));

      // 11) 🚂 월드맵 증기기관차 BR52 (BR52 Steam Locomotive Animation by Ryan.Qin · CC-BY-4.0 · 1.16MB · 바퀴/피스톤 애니메이션)
      //  v0.487: 모델에 딸린 전시용 선로 받침(track_lambert1)을 제거 → 지도 위 갈색 사각판 사라짐 · 크기도 기관차 기준으로 정규화
      loader.load(BR52_LOCO_GLB_URL, (gltf) => {
        const root = gltf.scene;
        const strip = [];
        root.traverse((o) => { if (o.isMesh && /^track_/i.test(o.name || "")) strip.push(o); });
        for (const o of strip) o.parent?.remove(o);
        root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const sc = 1.25 / maxDim;
        const center = new THREE.Vector3();
        box.getCenter(center);
        br52NormScale = sc;
        br52MetersPerUnit = maxDim / 1.25; // 모델 단위 = 미터 (BR52+텐더 ≈ 30m)
        br52NormOffset = new THREE.Vector3(-center.x * sc, -box.min.y * sc - 0.14, -center.z * sc);
        // 굴뚝(보일러 앞쪽 상단)과 전조등(앞면) 위치 — 기관차 앞이 +Z
        br52Chimney = new THREE.Vector3(
          0,
          box.max.y * sc + br52NormOffset.y - 0.01,
          (box.max.z - size.z * 0.11) * sc + br52NormOffset.z
        );
        br52Headlamp = new THREE.Vector3(
          0,
          (box.min.y + size.y * 0.62) * sc + br52NormOffset.y,
          box.max.z * sc + br52NormOffset.z + 0.01
        );
        br52SourceScene = root;
        br52Clips = gltf.animations || [];
        br52Ready = true;
        if (!document.getElementById("mwTrain3dHideStyle")) {
          const st = document.createElement("style");
          st.id = "mwTrain3dHideStyle";
          st.textContent = ".st-loco-img { opacity: 0 !important; } .st-train-wrap .st-steam-cloud, .st-train-wrap .st-rot-box { display: none !important; }";
          document.head.appendChild(st);
        }
        startRenderLoop();
      }, undefined, (e) => console.warn("[model-3d-layer] br52_loco.glb load failed:", e));

      // 12) 🌋 T5 용암 유령 (lava monster by Satwik.Bandi · CC-BY-4.0 · 0.68MB · Mixamo 72채널 골격 애니메이션)
      loader.load(LAVA_MONSTER_GLB_URL, (gltf) => {
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const sc = 1.0 / maxDim;
        const center = new THREE.Vector3();
        box.getCenter(center);
        lavaNormScale = sc;
        lavaNormOffset = new THREE.Vector3(-center.x * sc, -box.min.y * sc - 0.34, -center.z * sc);
        lavaSourceScene = root;
        lavaClips = gltf.animations || [];
        lavaReady = true;
        document.querySelectorAll(".ov-lava3d-2d-img").forEach((el) => { el.style.opacity = "0"; });
        startRenderLoop();
      }, undefined, (e) => console.warn("[model-3d-layer] lava_monster.glb load failed:", e));

      // 13) ✨ T15 광휘의 수호자 (Light Monster by Vasian-Digital3D · CC-BY-4.0 · 2.00MB · 1592채널 고정형 필드 수호자)
      loader.load(LIGHT_MONSTER_GLB_URL, (gltf) => {
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const sc = 1.12 / maxDim;
        const center = new THREE.Vector3();
        box.getCenter(center);
        lightNormScale = sc;
        lightNormOffset = new THREE.Vector3(-center.x * sc, -box.min.y * sc - 0.34, -center.z * sc);
        lightSourceScene = root;
        lightClips = gltf.animations || [];
        lightReady = true;
        document.querySelectorAll(".ov-light3d-2d-img").forEach((el) => { el.style.opacity = "0"; });
        startRenderLoop();
      }, undefined, (e) => console.warn("[model-3d-layer] light_monster.glb load failed:", e));

      // 13b) 🦅 T14 폭풍발톱 알코노스트 (Alkonost Claw by Vasian-Digital3D · CC-BY-4.0 · 398KB · 날갯짓·발톱 강습)
      loader.load(ALKONOST_GLB_URL, (gltf) => {
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const sc = 1.25 / maxDim; // 날개폭 기준 정규화
        const center = new THREE.Vector3();
        box.getCenter(center);
        alkNormScale = sc;
        alkNormOffset = new THREE.Vector3(-center.x * sc, -box.min.y * sc - 0.34, -center.z * sc);
        alkSourceScene = root;
        alkClips = gltf.animations || [];
        alkReady = true;
        document.querySelectorAll(".ov-alkonost3d-2d-img").forEach((el) => { el.style.opacity = "0"; });
        startRenderLoop();
      }, undefined, (e) => console.warn("[model-3d-layer] alkonost_claw.glb load failed:", e));

      // 13c) ⛪ 성당 (Stiftskirche St. Gallen by ishan.bs2015 · CC-BY-4.0 · 264KB · 쌍둥이 탑 바로크 수도원 성당)
      loader.load(CATHEDRAL_GLB_URL, (gltf) => {
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const sc = 1.0 / maxDim;
        const center = new THREE.Vector3();
        box.getCenter(center);
        cathedralNormScale = sc;
        cathedralNormOffset = new THREE.Vector3(-center.x * sc, -box.min.y * sc - 0.3, -center.z * sc);
        cathedralSourceScene = root;
        cathedralReady = true;
        document.querySelectorAll(".ov-cathedral3d-2d-img").forEach((el) => { el.style.opacity = "0"; });
        startRenderLoop();
      }, undefined, (e) => console.warn("[model-3d-layer] cathedral.glb load failed:", e));

      // 14) 🪼 심연 해파리 (Stalked Jellyfish Stauromedusae by n- · CC-BY-4.0 · 244KB · 50채널 유영 + 2/3 이상 수면 잠수)
      loader.load(ABYSS_JELLY_GLB_URL, (gltf) => {
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const sc = 1.15 / maxDim;
        const center = new THREE.Vector3();
        box.getCenter(center);
        jellyNormScale = sc;
        jellyNormHeight = Math.max(0.35, size.y * sc);
        jellyNormOffset = new THREE.Vector3(-center.x * sc, -box.min.y * sc, -center.z * sc);
        jellySourceScene = root;
        jellyClips = gltf.animations || [];
        jellyReady = true;
        startRenderLoop();
      }, undefined, (e) => console.warn("[model-3d-layer] abyss_jelly.glb load failed:", e));

      // 15) ⚔️ T3 놀 추적자 (knight strangled by s0vereignty · CC-BY-4.0 · 611KB · Mixamo 90채널 골격 애니메이션)
      loader.load(GNOLL_KNIGHT_GLB_URL, (gltf) => {
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const sc = 1.0 / maxDim;
        const center = new THREE.Vector3();
        box.getCenter(center);
        gnollNormScale = sc;
        gnollNormOffset = new THREE.Vector3(-center.x * sc, -box.min.y * sc - 0.34, -center.z * sc);
        gnollSourceScene = root;
        gnollClips = gltf.animations || [];
        gnollReady = true;
        document.querySelectorAll(".ov-gnoll3d-2d-img").forEach((el) => { el.style.opacity = "0"; });
        startRenderLoop();
      }, undefined, (e) => console.warn("[model-3d-layer] gnoll_knight.glb load failed:", e));
    } catch (e) {
      console.warn("[model-3d-layer] Three.js init failed:", e);
    }
  }

  // 🚩 유저 캐릭터 깃발(커스텀 이미지 또는 프리셋 문양)을 3D 함선 돛·돛대 깃발 텍스처로 생성
  function createPlayerFlagTexture(flagImage, flagPreset = "🚩", isSail = false) {
    const c = document.createElement("canvas");
    c.width = isSail ? 256 : 192;
    c.height = isSail ? 256 : 128;
    const ctx2 = c.getContext("2d");

    const drawBase = () => {
      ctx2.clearRect(0, 0, c.width, c.height);
      if (isSail) {
        // 아이보리 돛천 + 황금 테두리 문장 배너
        const grad = ctx2.createLinearGradient(0, 0, 0, c.height);
        grad.addColorStop(0, "#fffbeb");
        grad.addColorStop(1, "#e2e8f0");
        ctx2.fillStyle = grad;
        ctx2.fillRect(0, 0, c.width, c.height);
        ctx2.strokeStyle = "#d97706";
        ctx2.lineWidth = 10;
        ctx2.strokeRect(8, 8, c.width - 16, c.height - 16);
        ctx2.strokeStyle = "rgba(30,41,59,0.35)";
        ctx2.lineWidth = 3;
        ctx2.strokeRect(20, 20, c.width - 40, c.height - 40);
      } else {
        // 돛대 꼭대기 왕실 네이비/골드 깃발
        ctx2.fillStyle = "#0f172a";
        ctx2.fillRect(0, 0, c.width, c.height);
        ctx2.strokeStyle = "#facc15";
        ctx2.lineWidth = 6;
        ctx2.strokeRect(4, 4, c.width - 8, c.height - 8);
      }
    };
    drawBase();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;

    if (flagImage && typeof flagImage === "string") {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        drawBase();
        const pad = isSail ? 28 : 14;
        const dw = c.width - pad * 2;
        const dh = c.height - pad * 2;
        ctx2.save();
        ctx2.beginPath();
        ctx2.roundRect ? ctx2.roundRect(pad, pad, dw, dh, 14) : ctx2.rect(pad, pad, dw, dh);
        ctx2.clip();
        ctx2.drawImage(img, pad, pad, dw, dh);
        ctx2.restore();
        tex.needsUpdate = true;
      };
      img.src = flagImage;
    } else {
      ctx2.font = isSail ? "bold 126px 'Segoe UI Emoji', 'Apple Color Emoji', sans-serif" : "bold 72px 'Segoe UI Emoji', 'Apple Color Emoji', sans-serif";
      ctx2.textAlign = "center";
      ctx2.textBaseline = "middle";
      ctx2.fillText(String(flagPreset || "🚩"), c.width / 2, c.height / 2 + 4);
      tex.needsUpdate = true;
    }
    return tex;
  }

  function syncMyShipFlag(group) {
    if (!group || !group.userData?.sailFront) return;
    const os = state.player?.oceanState;
    const enabled = os?.showFlagOnSail !== false;
    const fImg = state.player?.flagImage || "";
    const fPre = state.player?.flagPreset || "🚩";
    const key = enabled ? `${fImg}|${fPre}` : "__OFF__";
    if (group.userData.lastFlagKey === key) return;
    group.userData.lastFlagKey = key;

    const { sailFront, sailBack, mastFlag, mastPole } = group.userData;
    sailFront.visible = enabled;
    sailBack.visible = enabled;
    mastFlag.visible = enabled;
    mastPole.visible = enabled;
    if (!enabled) return;

    const sailTex = createPlayerFlagTexture(fImg, fPre, true);
    const mastTex = createPlayerFlagTexture(fImg, fPre, false);
    if (sailFront.material.map) sailFront.material.map.dispose();
    if (mastFlag.material.map) mastFlag.material.map.dispose();
    sailFront.material.map = sailTex;
    sailFront.material.needsUpdate = true;
    sailBack.material.map = sailTex;
    sailBack.material.needsUpdate = true;
    mastFlag.material.map = mastTex;
    mastFlag.material.needsUpdate = true;
  }

  // 선체 최상단(돛대 끝) 높이 — 깃발·배너 위치를 모델별로 맞추기 위함
  function shipTopY(proto) {
    proto.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(proto);
    return Number.isFinite(b.max.y) ? b.max.y : 0.53;
  }

  // 원본 선수 방향(yaw)을 먼저 맞춘 뒤 길이 1로 정규화 (normalizeModel과 동일한 수면 높이 기준)
  function normalizeShipStageModel(root, yaw, yBias = 0.25) {
    const yawG = new THREE.Group();
    root.rotation.y = yaw;
    yawG.add(root);
    yawG.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(yawG);
    const size = new THREE.Vector3(); const center = new THREE.Vector3();
    box.getSize(size); box.getCenter(center);
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    yawG.position.set(-center.x, -box.min.y - size.y * yBias, -center.z);
    const inner = new THREE.Group();
    inner.add(yawG);
    inner.scale.setScalar(1 / maxDim);
    root.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        obj.frustumCulled = false;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (m.metalness !== undefined) m.metalness = Math.min(0.28, m.metalness);
          if (m.roughness !== undefined) m.roughness = Math.max(0.45, m.roughness);
          if (m.transparent && m.alphaTest < 0.05) m.alphaTest = 0.05;
        });
      }
    });
    inner.userData.topY = shipTopY(inner);
    return inner;
  }

  function ensureShipStageProto(stage) {
    if (shipStageProtos[stage] || shipStageLoading[stage] || !sharedGltfLoader) return;
    const cfg = SHIP_STAGE_MODELS[stage];
    if (!cfg) return;
    shipStageLoading[stage] = true;
    sharedGltfLoader.load(cfg.url, (gltf) => {
      shipStageProtos[stage] = normalizeShipStageModel(gltf.scene, cfg.yaw, 0.25);
      startRenderLoop();
    }, undefined, (e) => console.warn(`[model-3d-layer] ship stage ${stage} load failed:`, e));
  }

  // 원하는 단계 모델이 아직 로딩 중이면 기존 ship_t로 임시 표시 → 로드되면 자동 교체
  function shipStageKey(stage) { return shipStageProtos[stage] ? stage : 0; }

  function makeShipHolder(withPlayerFlag = false, stage = 4) {
    const holder = new THREE.Group();
    const tilt = new THREE.Group();
    tilt.rotation.x = 0.62;
    const spinner = new THREE.Group();
    const stageKey = shipStageKey(stage);
    const proto = shipStageProtos[stageKey] || shipProto;
    spinner.add(proto.clone(true));
    const topK = Math.max(0.55, Math.min(1.6, (proto.userData?.topY || 0.53) / 0.53));

    // ✨ 단계별 선체 오라 (철갑선 주황 · 룬 범선 보라 · 고대 기함 푸른 빙광)
    let auraRing = null;
    const auraCol = SHIP_STAGE_AURA[stageKey || 4];
    if (auraCol && stageKey >= 2) {
      auraRing = new THREE.Mesh(
        new THREE.RingGeometry(0.30, 0.46, 40),
        new THREE.MeshBasicMaterial({ color: auraCol, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
      );
      auraRing.rotation.x = -Math.PI / 2;
      auraRing.position.y = -0.01;
      auraRing.scale.set(0.5, 1.15, 1);
      spinner.add(auraRing); // 선체 길이(+Z) 방향으로 늘린 타원 — 선수 방향과 함께 회전
    }

    let sailFront = null, sailBack = null, mastFlag = null, mastPole = null;
    if (withPlayerFlag) {
      // ⛵ 메인 돛 앞·뒤에 바람에 부푼 캐릭터 깃발 문양 배너 부착!
      const mkBillowGeo = (dirZ) => {
        const g = new THREE.PlaneGeometry(0.32, 0.30, 8, 6);
        const pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const y = pos.getY(i);
          const bulge = (1 - Math.min(1, (x * x) / 0.032)) * (1 - Math.min(1, (y * y) / 0.030)) * 0.055;
          pos.setZ(i, bulge * dirZ);
        }
        pos.needsUpdate = true;
        return g;
      };
      const sailMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, opacity: 0.96 });
      sailFront = new THREE.Mesh(mkBillowGeo(1), sailMat);
      sailFront.position.set(0, 0.14 * topK, 0.145);
      sailBack = new THREE.Mesh(mkBillowGeo(-1), sailMat);
      sailBack.position.set(0, 0.14 * topK, -0.145);
      sailBack.rotation.y = Math.PI;
      spinner.add(sailFront, sailBack);

      // 🚩 돛대 꼭대기 실시간 천 웨이브 깃발
      mastPole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.010, 0.010, 0.24, 6),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.7, roughness: 0.3 })
      );
      mastPole.position.set(0, 0.42 * topK, 0);
      const flagGeo = new THREE.PlaneGeometry(0.32, 0.20, 12, 4);
      flagGeo.translate(0.16, 0, 0);
      const basePos = new Float32Array(flagGeo.attributes.position.array);
      mastFlag = new THREE.Mesh(flagGeo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true }));
      mastFlag.position.set(0, 0.50 * topK, 0);
      mastFlag.userData = { basePos, phase: 0.4 };
      spinner.add(mastPole, mastFlag);
    }

    tilt.add(spinner);
    holder.add(tilt);
    holder.userData = { tilt, spinner, sailFront, sailBack, mastFlag, mastPole, lastFlagKey: "", stage, stageKey, auraRing, evolveUntil: 0 };
    return holder;
  }

  function makePirateEntry(isGhost = false) {
    const holder = new THREE.Group();
    const tilt = new THREE.Group();
    tilt.rotation.x = 0.60;
    const spinner = new THREE.Group();
    const model = pirateProto.clone(true);

    // 👻 유령선 전용: 반투명 시안/황금 영혼 발광 머티리얼로 명확히 구분!
    if (isGhost) {
      model.traverse((obj) => {
        if (obj.isMesh && obj.material) {
          const toGhostMat = (m) => {
            const gm = m.clone();
            gm.transparent = true;
            gm.opacity = 0.74;
            if (gm.color) gm.color.lerp(new THREE.Color(0x67e8f9), 0.45);
            if (gm.emissive) {
              gm.emissive = new THREE.Color(0x38bdf8);
              gm.emissiveIntensity = 0.65;
            }
            return gm;
          };
          obj.material = Array.isArray(obj.material) ? obj.material.map(toGhostMat) : toGhostMat(obj.material);
        }
      });
    }

    spinner.add(model);

    // 🏴‍☠️ 돛대 꼭대기 해적 로고 깃발 (실시간 버텍스 천 웨이브 물리!)
    const poleGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.38, 8);
    const poleMat = new THREE.MeshStandardMaterial({ color: isGhost ? 0xfde047 : 0x3b2f2f, roughness: 0.6 });
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(0, 0.46, 0);
    spinner.add(pole);

    const flagGeo = new THREE.PlaneGeometry(0.36, 0.23, 12, 4);
    flagGeo.translate(0.18, 0, 0); // 깃대 쪽(x=0) 고정 피벗
    const basePos = new Float32Array(flagGeo.attributes.position.array);
    const flagMat = new THREE.MeshBasicMaterial({
      map: isGhost ? jollyTexGhost : jollyTexNormal,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: isGhost ? 0.92 : 1.0
    });
    const flagMesh = new THREE.Mesh(flagGeo, flagMat);
    flagMesh.position.set(0, 0.56, 0);
    flagMesh.userData = { basePos, phase: Math.random() * 6.28 };
    spinner.add(flagMesh);

    // 👻 유령선 전용 3D 상승 영혼/황금 불씨 파티클 (THREE.Points)
    let ghostParticles = null;
    if (isGhost) {
      const count = 42;
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const seeds = new Float32Array(count * 3);
      const cCyan = new THREE.Color(0x67e8f9);
      const cGold = new THREE.Color(0xfde047);
      for (let i = 0; i < count; i++) {
        seeds[i * 3] = (Math.random() - 0.5) * 0.95;     // x spread
        seeds[i * 3 + 1] = Math.random();                // phase 0..1
        seeds[i * 3 + 2] = (Math.random() - 0.5) * 0.95; // z spread
        const col = i % 3 === 0 ? cGold : cCyan;
        colors[i * 3] = col.r;
        colors[i * 3 + 1] = col.g;
        colors[i * 3 + 2] = col.b;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      pGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      const pMat = new THREE.PointsMaterial({
        size: 7.5,
        vertexColors: true,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      ghostParticles = new THREE.Points(pGeo, pMat);
      ghostParticles.userData = { seeds, count };
      spinner.add(ghostParticles);

      // 유령선 수면 오라 링
      const auraGeo = new THREE.RingGeometry(0.42, 0.56, 32);
      const auraMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false
      });
      const aura = new THREE.Mesh(auraGeo, auraMat);
      aura.rotation.x = -Math.PI / 2;
      aura.position.y = -0.14;
      tilt.add(aura);
    }

    tilt.add(spinner);
    holder.add(tilt);
    return { holder, tilt, spinner, flagMesh, ghostParticles, headingRad: Math.PI * 0.35, isGhost };
  }

  function makePliosaurEntry() {
    const holder = new THREE.Group();
    const tilt = new THREE.Group();
    tilt.rotation.x = 0.56;
    const spinner = new THREE.Group();
    const model = new THREE.Group();
    const cloned = SkeletonUtils.clone(pliosaurSourceScene);
    cloned.scale.setScalar(pliosaurNormScale);
    cloned.position.copy(pliosaurNormOffset);
    if (pliosaurRotateY) cloned.rotation.y = pliosaurRotateY;
    model.add(cloned);

    const clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    cloned.traverse((obj) => {
      if (obj.isSkinnedMesh || obj.isMesh) {
        obj.frustumCulled = false;
        if (obj.material) {
          const cloneMat = (m) => {
            const cm = m.clone();
            cm.clippingPlanes = [clipPlane];
            cm.clipShadows = true;
            cm.depthWrite = true;
            if (cm.transparent) cm.alphaTest = Math.max(cm.alphaTest || 0, 0.05);
            if (cm.metalness !== undefined) cm.metalness = Math.min(0.28, cm.metalness);
            if (cm.roughness !== undefined) cm.roughness = Math.max(0.45, cm.roughness);
            return cm;
          };
          obj.material = Array.isArray(obj.material) ? obj.material.map(cloneMat) : cloneMat(obj.material);
        }
      }
    });

    const ringGeo = new THREE.RingGeometry(0.22, 0.34, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd, transparent: true, opacity: 0.48, side: THREE.DoubleSide, depthWrite: false
    });
    const rippleRing = new THREE.Mesh(ringGeo, ringMat);
    rippleRing.rotation.x = -Math.PI / 2;
    rippleRing.position.y = -0.02;

    spinner.add(model);
    tilt.add(spinner);
    tilt.add(rippleRing);
    holder.add(tilt);

    // 🐋 혹등고래 유영(꼬리·가슴지느러미) 골격 애니메이션 — 개체마다 위상 다르게
    let mixer = null, action = null;
    if (pliosaurClips.length) {
      mixer = new THREE.AnimationMixer(cloned);
      action = mixer.clipAction(pliosaurClips[0]);
      action.play();
      action.time = Math.random() * (pliosaurClips[0].duration || 1);
    }

    return { holder, tilt, spinner, model, clipPlane, rippleRing, mixer, action, emerge: 0, headingRad: Math.random() * Math.PI * 2 };
  }

  // 🏴‍☠️ 자연스러운 천 웨이브 깃발 버텍스 애니메이션 (깃대쪽 고정, 끝단으로 갈수록 유려하게 출렁임)
  function animateClothFlag(flagMesh, nowSec) {
    if (!flagMesh?.geometry || !flagMesh.userData?.basePos) return;
    const pos = flagMesh.geometry.attributes.position;
    const base = flagMesh.userData.basePos;
    const phase = flagMesh.userData.phase || 0;
    for (let i = 0; i < pos.count; i++) {
      const bx = base[i * 3];
      const by = base[i * 3 + 1];
      const u = Math.max(0, bx / 0.36); // 0(깃대) ~ 1(깃발 끝)
      const wave1 = Math.sin(u * 5.8 - nowSec * 7.5 + phase) * 0.052 * u;
      const wave2 = Math.sin(u * 10.5 - nowSec * 12.2 + by * 6.0 + phase) * 0.016 * u * u;
      const droop = -0.018 * u * u + Math.sin(nowSec * 3.4 + u * 3.0) * 0.008 * u;
      pos.setXYZ(i, bx, by + droop, wave1 + wave2);
    }
    pos.needsUpdate = true;
  }

  // 🚃 낭만 빈티지 증기열차 연결 객차 생성 (오리엔트 특급 감성: 버건디/에메랄드 차체 + 황금 띠 + 따뜻한 호박빛 창문 조명 + 후미 랜턴)
  // 🚃 v0.487 낭만 오리엔트 특급 객차 (실제 BR52 질감과 어울리는 남색·와인색 칠 + 금 장식선 + 호박색 창 불빛)
  //  - 길이 0.86 단위 = 약 20m (holder 스케일이 실제 미터 기준으로 맞춰짐)
  //  - 차체 측면에만 창문 판을 붙여 "관통 막대"처럼 보이던 문제 해결 · 지붕 채광창 · 연결 통로 · 대차 바퀴(회전)
  let _coachTexCache = null;
  function getCoachTextures() {
    if (_coachTexCache) return _coachTexCache;
    const mk = (w, h, draw) => {
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      draw(c.getContext("2d"), w, h);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    };
    // 측면 창문 띠: 따뜻한 호박빛 창 + 커튼 + 창틀 (emissive map 으로도 사용)
    const windows = mk(512, 64, (g, w, h) => {
      g.fillStyle = "#1a1410";
      g.fillRect(0, 0, w, h);
      const n = 7;
      const cw = w / n;
      for (let i = 0; i < n; i++) {
        const x = i * cw + cw * 0.14, ww = cw * 0.72;
        const gr = g.createLinearGradient(0, 8, 0, h - 8);
        gr.addColorStop(0, "#ffe7a3");
        gr.addColorStop(1, "#f59e0b");
        g.fillStyle = gr;
        g.beginPath();
        g.roundRect(x, 8, ww, h - 16, [10, 10, 3, 3]);
        g.fill();
        // 반쯤 걷힌 와인색 커튼
        g.fillStyle = "rgba(127,29,29,0.85)";
        g.fillRect(x, 8, ww * 0.18, h - 16);
        g.fillRect(x + ww * 0.82, 8, ww * 0.18, h - 16);
        g.fillStyle = "rgba(255,255,255,0.25)";
        g.fillRect(x + ww * 0.22, 12, ww * 0.08, h - 26);
      }
    });
    const glow = mk(64, 64, (g) => {
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, "rgba(255,240,200,1)");
      gr.addColorStop(0.3, "rgba(255,200,110,0.55)");
      gr.addColorStop(1, "rgba(255,180,80,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
    });
    const shadow = mk(64, 64, (g) => {
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, "rgba(0,0,0,0.55)");
      gr.addColorStop(0.6, "rgba(0,0,0,0.25)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
    });
    const smoke = mk(128, 128, (g) => {
      for (let k = 0; k < 7; k++) {
        const x = 64 + (Math.random() - 0.5) * 34, y = 64 + (Math.random() - 0.5) * 34, r = 30 + Math.random() * 24;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, "rgba(236,232,226,0.55)");
        gr.addColorStop(0.6, "rgba(200,196,190,0.22)");
        gr.addColorStop(1, "rgba(180,176,170,0)");
        g.fillStyle = gr;
        g.fillRect(0, 0, 128, 128);
      }
    });
    _coachTexCache = { windows, glow, shadow, smoke };
    return _coachTexCache;
  }

  function createGroundShadow(len, wid) {
    const tex = getCoachTextures().shadow;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(wid, len),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
    );
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = -1;
    return m;
  }

  function createVintageCoachMesh(carIdx, totalCars = 5) {
    const tex = getCoachTextures();
    const g = new THREE.Group();
    const isDining = carIdx === 2;
    const isLast = carIdx === totalCars - 1;
    const bodyColor = isDining ? 0x5b1220 : 0x13213f;
    const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, metalness: 0.25, roughness: 0.38 });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xe9dcc0, metalness: 0.05, roughness: 0.6 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a24c, metalness: 0.85, roughness: 0.28, emissive: 0x5a3a0a, emissiveIntensity: 0.35 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2e, metalness: 0.3, roughness: 0.7 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.6, roughness: 0.55 });
    const winMat = new THREE.MeshStandardMaterial({
      map: tex.windows, emissiveMap: tex.windows, emissive: 0xffffff, emissiveIntensity: 1.15, roughness: 0.3
    });

    const L = 0.9, W = 0.145, H = 0.15, baseY = -0.075;

    // 바닥 그림자
    const sh = createGroundShadow(L * 1.12, W * 2.4);
    sh.position.y = baseY - 0.09;
    g.add(sh);

    // 차체 (하부 남색/와인색 · 상부 크림색 창문 띠)
    const lower = new THREE.Mesh(new THREE.BoxGeometry(W, H * 0.5, L), bodyMat);
    lower.position.y = baseY + H * 0.25;
    const upper = new THREE.Mesh(new THREE.BoxGeometry(W, H * 0.5, L), isDining ? bodyMat : creamMat);
    upper.position.y = baseY + H * 0.75;
    g.add(lower, upper);

    // 측면 창문 판 (양쪽에 얇게 · 관통 없음)
    for (const side of [-1, 1]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.9, H * 0.36), winMat);
      win.position.set(side * (W / 2 + 0.001), baseY + H * 0.72, 0);
      win.rotation.y = side * Math.PI / 2;
      g.add(win);
      // 금 장식선 (창 위·아래)
      for (const yy of [baseY + H * 0.52, baseY + H * 0.93]) {
        const line = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.008, L * 0.96), goldMat);
        line.position.set(side * (W / 2 + 0.003), yy, 0);
        g.add(line);
      }
    }

    // 둥근 지붕 + 채광창(클리어스토리)
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(W * 0.56, W * 0.56, L * 1.01, 16, 1, false, -Math.PI / 2, Math.PI), roofMat);
    roof.rotation.x = Math.PI / 2;
    roof.scale.set(1, 1, 0.42);
    roof.position.y = baseY + H;
    g.add(roof);
    const clere = new THREE.Mesh(new THREE.BoxGeometry(W * 0.42, 0.03, L * 0.78), roofMat);
    clere.position.y = baseY + H + W * 0.21;
    g.add(clere);
    for (const side of [-1, 1]) {
      const cw = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.74, 0.018), new THREE.MeshBasicMaterial({ color: 0xffd58a }));
      cw.position.set(side * (W * 0.21 + 0.001), baseY + H + W * 0.21, 0);
      cw.rotation.y = side * Math.PI / 2;
      g.add(cw);
    }

    // 하부 프레임 · 연결 통로(주름막) · 버퍼
    const frame = new THREE.Mesh(new THREE.BoxGeometry(W * 0.9, 0.035, L * 0.98), ironMat);
    frame.position.y = baseY - 0.02;
    g.add(frame);
    for (const z of [-1, 1]) {
      const bellows = new THREE.Mesh(new THREE.BoxGeometry(W * 0.62, H * 0.9, 0.05), ironMat);
      bellows.position.set(0, baseY + H * 0.48, z * (L / 2 + 0.022));
      g.add(bellows);
    }

    // 대차 2개 × 차축 2개 (바퀴는 주행 시 회전)
    const wheels = [];
    const wheelGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.016, 14);
    for (const bz of [-L * 0.33, L * 0.33]) {
      const bogie = new THREE.Mesh(new THREE.BoxGeometry(W * 0.86, 0.03, 0.2), ironMat);
      bogie.position.set(0, baseY - 0.04, bz);
      g.add(bogie);
      for (const az of [-0.06, 0.06]) {
        for (const side of [-1, 1]) {
          const wh = new THREE.Mesh(wheelGeo, ironMat);
          wh.rotation.z = Math.PI / 2;
          wh.position.set(side * W * 0.44, baseY - 0.05, bz + az);
          g.add(wh);
          wheels.push(wh);
        }
      }
    }

    // 문 옆 놋쇠 랜턴 (따뜻한 불빛)
    for (const z of [-L * 0.47, L * 0.47]) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow, color: 0xffd08a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.scale.set(0.07, 0.07, 1);
      s.position.set(W * 0.55, baseY + H * 0.95, z);
      g.add(s);
    }

    // 마지막 전망 객차: 놋쇠 난간 + 붉은 후미등
    if (isLast) {
      const rail = new THREE.Mesh(new THREE.TorusGeometry(W * 0.42, 0.006, 6, 18, Math.PI), goldMat);
      rail.position.set(0, baseY + H * 0.55, -L / 2 - 0.05);
      g.add(rail);
      const tail = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow, color: 0xff3b3b, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      tail.scale.set(0.1, 0.1, 1);
      tail.position.set(0, baseY + H * 0.4, -L / 2 - 0.06);
      tail.userData.isTailLamp = true;
      g.add(tail);
    }

    g.userData.wheels = wheels;
    g.traverse((o) => { if (o.isMesh || o.isSprite) o.frustumCulled = false; });
    return g;
  }

  // ⚔️ T13 심연 기사단장 전용 3D 심연의 대검 (hand_R_027 손 뼈대 직접 부착 · 추가 에셋 용량 0KB)
  function createAbyssalGreatsword() {
    const sword = new THREE.Group();
    const metalDark = new THREE.MeshStandardMaterial({
      color: 0x1e1b2e, metalness: 0.85, roughness: 0.25, emissive: 0x3b0764, emissiveIntensity: 0.35
    });
    const goldGuard = new THREE.MeshStandardMaterial({
      color: 0xf59e0b, metalness: 0.82, roughness: 0.28, emissive: 0x78350f, emissiveIntensity: 0.25
    });
    const runeGlow = new THREE.MeshStandardMaterial({
      color: 0xe879f9, emissive: 0xc084fc, emissiveIntensity: 1.5, roughness: 0.15, metalness: 0.2
    });
    const gripMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });

    // 손잡이 (y: -0.22 ~ +0.08)
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.022, 0.30, 8), gripMat);
    grip.position.y = -0.07;
    sword.add(grip);

    // 폼멜 보석 (y: -0.24)
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), runeGlow);
    pommel.position.y = -0.24;
    sword.add(pommel);

    // 황금 크로스가드 (y: +0.09)
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.048, 0.056), goldGuard);
    guard.position.y = 0.09;
    sword.add(guard);

    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.040, 0), runeGlow);
    gem.position.set(0, 0.09, 0.025);
    sword.add(gem);

    // 흑요석 대검 검신 (y: +0.11 ~ +1.01)
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.90, 0.022), metalDark);
    blade.position.y = 0.56;
    sword.add(blade);

    // 검신 중앙 보라빛 룬 발광 코어
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.84, 0.028), runeGlow);
    core.position.y = 0.55;
    sword.add(core);

    // 검 끝(팁)
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.22, 4), metalDark);
    tip.rotation.y = Math.PI * 0.25;
    tip.scale.set(1.0, 1.0, 0.35);
    tip.position.y = 1.12;
    sword.add(tip);

    sword.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
    // hand_R_027 로컬 좌표계: 손바닥 중앙 (0, 0.085, -0.025), 엄지-검지 방향(-X)으로 검날 뻗기
    sword.position.set(0, 0.085, -0.025);
    sword.rotation.set(0, 0, Math.PI * 0.5);
    return sword;
  }

  // 🦕 3D 피스토사우루스 개체 생성 (내장 SwimmingBiting 골격 애니메이션 + 수면 잠복/돌진 물기)
  function makeKrakenEntry(isLord = false) {
    const holder = new THREE.Group();
    const tilt = new THREE.Group();
    tilt.rotation.x = 0.55;
    const spinner = new THREE.Group();
    const model = SkeletonUtils.clone(pistosaurSourceScene);
    model.scale.setScalar(pistosaurNormScale);
    model.position.copy(pistosaurNormOffset);

    const clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    model.traverse((obj) => {
      if (obj.isSkinnedMesh || obj.isMesh) {
        obj.frustumCulled = false;
        if (obj.material) {
          const setupMat = (m) => {
            const cm = m.clone();
            cm.clippingPlanes = [clipPlane];
            cm.clipShadows = true;
            if (isLord && cm.emissive) {
              cm.emissive = new THREE.Color(0x9333ea);
              cm.emissiveIntensity = 0.45;
            }
            return cm;
          };
          obj.material = Array.isArray(obj.material) ? obj.material.map(setupMat) : setupMat(obj.material);
        }
      }
    });

    const mixer = new THREE.AnimationMixer(model);
    const swimClip = pistosaurClips[0] || null;
    let action = null;
    if (swimClip) {
      action = mixer.clipAction(swimClip);
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.timeScale = 0.85;
      action.play();
    }

    const ringGeo = new THREE.RingGeometry(0.28, 0.46, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: isLord ? 0xc084fc : 0x38bdf8, transparent: true, opacity: 0.44, side: THREE.DoubleSide, depthWrite: false
    });
    const rippleRing = new THREE.Mesh(ringGeo, ringMat);
    rippleRing.rotation.x = -Math.PI / 2;
    rippleRing.position.y = -0.04;

    spinner.add(model);
    tilt.add(spinner);
    tilt.add(rippleRing);
    holder.add(tilt);
    return { holder, tilt, spinner, model, mixer, action, clipPlane, rippleRing, emerge: 0, headingRad: Math.random() * Math.PI * 2, isLord };
  }

  // 🐙 크라켄이 내 범선 주위를 휘감아 조이는 3D 촉수 6개 링!
  function ensureShipWrapTentacles() {
    if (shipWrapTentacles) return shipWrapTentacles;
    const group = new THREE.Group();
    const tilt = new THREE.Group();
    tilt.rotation.x = 0.62;
    const arms = [];
    const mat = new THREE.MeshStandardMaterial({
      color: 0x581c87, emissive: 0x7e22ce, emissiveIntensity: 0.45, roughness: 0.45
    });
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(ang) * 0.56, -0.35, Math.sin(ang) * 0.56),
        new THREE.Vector3(Math.cos(ang + 0.25) * 0.44, 0.08, Math.sin(ang + 0.25) * 0.44),
        new THREE.Vector3(Math.cos(ang + 0.55) * 0.24, 0.26, Math.sin(ang + 0.55) * 0.24),
        new THREE.Vector3(Math.cos(ang + 0.85) * 0.14, 0.12, Math.sin(ang + 0.85) * 0.14)
      ]);
      const geo = new THREE.TubeGeometry(curve, 14, 0.045, 7, false);
      const mesh = new THREE.Mesh(geo, mat);
      tilt.add(mesh);
      arms.push(mesh);
    }
    group.add(tilt);
    group.visible = false;
    group.userData = { tilt, arms };
    scene.add(group);
    shipWrapTentacles = group;
    return group;
  }

  function triggerKrakenWrap(durationMs = 1350) {
    const now = performance.now();
    krakenWrapAt = now;
    krakenWrapUntil = now + durationMs;
    shipRecoils.set("me", { at: now, until: now + durationMs });
  }

  // 💣 3D 대포 발사 애니메이션 (반동 + 포구 섬광·연기 + 포탄 포물선 + 착탄 폭발!)
  function triggerCannonFire(fromLat, fromLng, toLat, toLng, colorHex = "#fb923c", shooterKey = null, opts = null) {
    if (!THREE || !scene || !map) return;
    const now = performance.now();
    if (shooterKey) {
      shipRecoils.set(shooterKey, { at: now, until: now + 380 });
    }
    // v0.482: 포탄·섬광·연기는 combat-fx HD 포격 연출이 담당 → 3D는 선체 반동만
    if (opts?.recoilOnly) return;
    const p1 = map.latLngToContainerPoint([fromLat, fromLng]);
    const p2 = map.latLngToContainerPoint([toLat, toLng]);
    if (!p1 || !p2) return;

    const w = window.innerWidth;
    const h = window.innerHeight;
    const sx = p1.x - w / 2;
    const sy = h / 2 - p1.y + 10;
    const ex = p2.x - w / 2;
    const ey = h / 2 - p2.y + 10;

    // 1) 포탄 구체 + 발광 코어
    const ballGroup = new THREE.Group();
    const ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(5.2, 10, 10),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(colorHex) })
    );
    const coreMesh = new THREE.Mesh(
      new THREE.SphereGeometry(8.5, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.45 })
    );
    ballGroup.add(ballMesh, coreMesh);
    ballGroup.position.set(sx, sy, 80);
    scene.add(ballGroup);

    // 2) 포구 화염 & 연기 구름 (Muzzle Flash + Smoke)
    const flash = new THREE.Mesh(
      new THREE.SphereGeometry(14, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.95 })
    );
    flash.position.set(sx, sy, 85);
    scene.add(flash);

    const smoke = new THREE.Mesh(
      new THREE.SphereGeometry(12, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.72 })
    );
    smoke.position.set(sx, sy, 75);
    scene.add(smoke);

    // 3) 착탄 폭발 링
    const impactRing = new THREE.Mesh(
      new THREE.RingGeometry(4, 10, 20),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(colorHex), transparent: true, opacity: 0, side: THREE.DoubleSide })
    );
    impactRing.position.set(ex, ey, 85);
    scene.add(impactRing);

    cannonFxList.push({
      startAt: now,
      flightMs: 420,
      endAt: now + 760,
      sx, sy, ex, ey,
      ballGroup, flash, smoke, impactRing
    });
  }

  function updateCannonFx(nowPerf) {
    for (let i = cannonFxList.length - 1; i >= 0; i--) {
      const fx = cannonFxList[i];
      const elapsed = nowPerf - fx.startAt;
      if (nowPerf >= fx.endAt) {
        scene.remove(fx.ballGroup, fx.flash, fx.smoke, fx.impactRing);
        cannonFxList.splice(i, 1);
        continue;
      }
      // 포구 화염 (0~150ms)
      const ft = Math.min(1, elapsed / 150);
      fx.flash.scale.setScalar(1 + ft * 1.4);
      fx.flash.material.opacity = Math.max(0, 0.95 * (1 - ft));

      // 포구 연기 (0~450ms 상승 확산)
      const st = Math.min(1, elapsed / 450);
      fx.smoke.scale.setScalar(1 + st * 2.2);
      fx.smoke.position.set(fx.sx, fx.sy + st * 18, 75);
      fx.smoke.material.opacity = Math.max(0, 0.68 * (1 - st));

      // 포탄 포물선 비행 (0~flightMs)
      if (elapsed <= fx.flightMs) {
        const t = elapsed / fx.flightMs;
        const arc = Math.sin(t * Math.PI) * 44;
        const bx = fx.sx + (fx.ex - fx.sx) * t;
        const by = fx.sy + (fx.ey - fx.sy) * t + arc;
        fx.ballGroup.position.set(bx, by, 85);
        fx.ballGroup.visible = true;
      } else {
        fx.ballGroup.visible = false;
        // 착탄 폭발 링 (flightMs ~ endAt)
        const it = (elapsed - fx.flightMs) / (fx.endAt - fx.startAt - fx.flightMs);
        fx.impactRing.scale.setScalar(1 + it * 3.4);
        fx.impactRing.material.opacity = Math.max(0, 0.9 * (1 - it));
      }
    }
  }

  function getRecoilKick(key, nowPerf) {
    const rec = shipRecoils.get(key);
    if (!rec) return 0;
    if (nowPerf >= rec.until) { shipRecoils.delete(key); return 0; }
    const t = (nowPerf - rec.at) / Math.max(1, rec.until - rec.at);
    return Math.sin(t * Math.PI) * 0.28; // 포격 시 선체가 확 기울며 반동!
  }

  function placeShipAtLatLng(holder, lat, lng, headingRad, pxSize, wavePhase, recoilKick = 0) {
    if (!map || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      holder.visible = false;
      return false;
    }
    const pt = map.latLngToContainerPoint([lat, lng]);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (!pt || pt.x < -140 || pt.y < -140 || pt.x > w + 140 || pt.y > h + 140) {
      holder.visible = false;
      return false;
    }
    holder.visible = true;
    holder.position.set(pt.x - w / 2, h / 2 - pt.y + 8, 0);
    holder.scale.setScalar(pxSize);
    const { tilt, spinner } = holder.userData;
    const nowSec = performance.now() * 0.001 + wavePhase;
    tilt.rotation.x = 0.62 + Math.sin(nowSec * 2.1) * 0.045;
    tilt.rotation.z = Math.cos(nowSec * 1.7) * 0.055 + recoilKick;
    spinner.rotation.y = headingRad;
    const aura = holder.userData.auraRing;
    if (aura) {
      const nowMs2 = Date.now();
      const ev = holder.userData.evolveUntil > nowMs2 ? (holder.userData.evolveUntil - nowMs2) / 1800 : 0;
      const pulse = 1 + Math.sin(nowSec * 2.6) * 0.08;
      aura.scale.set(0.5 * pulse * (1 + ev * 1.6), 1.15 * pulse * (1 + ev * 1.6), 1);
      aura.material.opacity = 0.22 + Math.sin(nowSec * 2.6) * 0.05 + ev * 0.6;
    }
    return true;
  }

  function updateHeading() {
    if (!Number.isFinite(state.pos?.lat) || !Number.isFinite(state.pos?.lng)) return;
    let targetRad = null;
    if (Number.isFinite(state.pos.targetLat) && Number.isFinite(state.pos.targetLng)) {
      const d = distMeters(state.pos.lat, state.pos.lng, state.pos.targetLat, state.pos.targetLng);
      if (d > 3) {
        const dLat = state.pos.targetLat - state.pos.lat;
        const dLng = (state.pos.targetLng - state.pos.lng) * Math.cos((state.pos.lat * Math.PI) / 180);
        targetRad = Math.atan2(dLng, -dLat);
      }
    } else if (lastLat !== null && distMeters(lastLat, lastLng, state.pos.lat, state.pos.lng) > 2) {
      const dLat = state.pos.lat - lastLat;
      const dLng = (state.pos.lng - lastLng) * Math.cos((state.pos.lat * Math.PI) / 180);
      targetRad = Math.atan2(dLng, -dLat);
    }
    lastLat = state.pos.lat;
    lastLng = state.pos.lng;
    if (targetRad !== null) {
      let diff = targetRad - smoothHeadingRad;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      smoothHeadingRad += diff * 0.16;
    }
  }

  function renderFrame() {
    rafId = requestAnimationFrame(renderFrame);
    if (!renderer || !scene || !camera || !canvas) return;

    const nowMs = Date.now();
    const nowPerf = performance.now();
    const dtSec = lastRenderPerf > 0 ? Math.min(0.05, Math.max(0.001, (nowPerf - lastRenderPerf) * 0.001)) : 0.016;
    lastRenderPerf = nowPerf;
    const nowSec = nowPerf * 0.001;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const zoom = map?.getZoom?.() ?? 15;
    // ⛵ 캐릭터(~50px) 비례 대형화: 범선·해적선·유령선·현상수배선·해양 거대 몬스터 스케일 기준 (~1.48x 상향)
    const pxSize = (142 * entityZoomScale(zoom));
    // v0.514: 건물·시설(항구 정박선·성당 등)은 2D 건물과 같이 지도와 완전 동기화 (줌 17 기준 2^(z-17))
    const mapSync = Math.max(0.0625, Math.min(4, Math.pow(2, zoom - 17)));
    const pxSize17 = 142 * entityZoomScale(17);
    let anyVisible = false;

    const shipPt = (Number.isFinite(state.pos?.lat) && Number.isFinite(state.pos?.lng))
      ? map?.latLngToContainerPoint?.([state.pos.lat, state.pos.lng])
      : null;

    // 1) 내 범선 & 타 유저 범선 (ship_t.glb)
    if (shipReady && shipProto) {
      const os = state.player?.oceanState;
      const sailing = Boolean(oceanVoyageApi?.isSailing?.());
      const hasAnchored = Boolean(
        os?.hasShip && !sailing
        && Number.isFinite(Number(os.shipLat)) && Number.isFinite(Number(os.shipLng))
      );
      if (sailing || hasAnchored) {
        const myStage = shipStageOfLevel(os?.shipLevel || 1);
        ensureShipStageProto(myStage);
        if (myShipGroup && shipStageProtos[myStage] && myShipGroup.userData.stageKey !== myStage) {
          // ⬆️ 범선 강화로 외형 단계가 바뀜 → 새 선체 로드 완료 시 교체 + 진화 섬광 (로딩 중엔 기존 선체 유지)
          const evolved = myShipGroup.userData.stageKey > 0 && myStage > myShipGroup.userData.stageKey;
          scene.remove(myShipGroup);
          myShipGroup = null;
          if (evolved) myShipEvolveUntil = Date.now() + 1800;
        }
        if (!myShipGroup) {
          myShipGroup = makeShipHolder(true, myStage);
          myShipGroup.userData.evolveUntil = myShipEvolveUntil;
          scene.add(myShipGroup);
        }
        syncMyShipFlag(myShipGroup);
        if (myShipGroup.userData?.mastFlag?.visible) {
          animateClothFlag(myShipGroup.userData.mastFlag, nowSec);
        }
        const myLat = sailing ? state.pos.lat : Number(os.shipLat);
        const myLng = sailing ? state.pos.lng : Number(os.shipLng);
        if (placeShipAtLatLng(myShipGroup, myLat, myLng, smoothHeadingRad, pxSize, 0, getRecoilKick("me", nowPerf))) {
          anyVisible = true;
        }
      } else if (myShipGroup) {
        myShipGroup.visible = false;
      }

      const activeOthers = new Set();
      let idx = 1;
      for (const op of (state.otherPlayers || [])) {
        const opOs = op?.ocean_state;
        const opLat = op.displayLat ?? op.last_lat;
        const opLng = op.displayLng ?? op.last_lng;
        const opSailing = Boolean(
          opOs?.hasShip && (opOs.sailing || map3dCtrl?.isPointOnWater?.(opLat, opLng) === true)
          && Number(op.hp ?? 1) > 0 && !op.dragon_mounted
        );
        if (!opSailing || !Number.isFinite(opLat) || !Number.isFinite(opLng)) continue;
        activeOthers.add(op.user_id);
        let g = otherShipGroups.get(op.user_id);
        const opStage = shipStageOfLevel(opOs?.shipLevel || 1);
        ensureShipStageProto(opStage);
        if (g && shipStageProtos[opStage] && g.userData.stageKey !== opStage) { scene.remove(g); otherShipGroups.delete(op.user_id); g = null; }
        if (!g) {
          g = makeShipHolder(false, opStage);
          scene.add(g);
          otherShipGroups.set(op.user_id, g);
        }
        const opHeading = op.flip ? -Math.PI * 0.5 : Math.PI * 0.5;
        if (placeShipAtLatLng(g, opLat, opLng, opHeading, pxSize * 0.94, idx * 1.3)) {
          anyVisible = true;
        }
        idx++;
      }
      for (const [uid, g] of otherShipGroups.entries()) {
        if (!activeOthers.has(uid)) { scene.remove(g); otherShipGroups.delete(uid); }
      }

      // 1.5) ⚓ 항구 옆 정박 중인 3D 범선 (이동 없이 잔잔히 정박 + 깃발 바람에 흔들림!)
      const activeHarbors = new Set();
      let hIdx = 1;
      for (const s of (state.structures || [])) {
        if (!s || s.type !== "HARBOR" || !Number.isFinite(s.lat) || !Number.isFinite(s.lng)) continue;
        activeHarbors.add(s.id);
        let g = harborShipGroups.get(s.id);
        const isMineHarborShip = s.ownerId === state.userId || s.ownerId === "local_player";
        const hStage = isMineHarborShip && os?.hasShip ? shipStageOfLevel(os?.shipLevel || 1) : 4;
        if (hStage !== 4) ensureShipStageProto(hStage);
        if (g && shipStageProtos[hStage] && g.userData.stageKey !== hStage) { scene.remove(g); harborShipGroups.delete(s.id); g = null; }
        if (!g) {
          g = makeShipHolder(true, hStage);
          if (g.userData?.mastFlag) g.userData.mastFlag.userData.phase = hIdx * 1.1;
          scene.add(g);
          harborShipGroups.set(s.id, g);
        }
        const isMineHarbor = s.ownerId === state.userId || s.ownerId === "local_player";
        if (isMineHarbor) {
          syncMyShipFlag(g);
        } else if (g.userData?.sailFront && g.userData.lastFlagKey !== "__HARBOR_TRADE__") {
          g.userData.lastFlagKey = "__HARBOR_TRADE__";
          const sailTex = createPlayerFlagTexture("", "⚓", true);
          const mastTex = createPlayerFlagTexture("", "⛵", false);
          g.userData.sailFront.material.map = sailTex; g.userData.sailFront.material.needsUpdate = true;
          g.userData.sailBack.material.map = sailTex; g.userData.sailBack.material.needsUpdate = true;
          g.userData.mastFlag.material.map = mastTex; g.userData.mastFlag.material.needsUpdate = true;
          g.userData.sailFront.visible = true; g.userData.sailBack.visible = true;
          g.userData.mastFlag.visible = true; g.userData.mastPole.visible = true;
        }
        if (g.userData?.mastFlag?.visible) {
          animateClothFlag(g.userData.mastFlag, nowSec);
        }
        // 항구 아이콘과 겹치지 않는 정박 수면 좌표 (waterRoute[0] 우선, 없으면 항구 남동쪽 ~48m 수면)
        let hLat = s.lat - 0.00022;
        let hLng = s.lng + 0.00044 / Math.max(0.25, Math.cos((s.lat * Math.PI) / 180));
        if (Array.isArray(s.waterRoute) && s.waterRoute.length >= 1 && Number.isFinite(s.waterRoute[0]?.lat)) {
          const r0 = s.waterRoute[0];
          const d0 = distMeters ? distMeters(s.lat, s.lng, r0.lat, r0.lng) : 45;
          if (d0 >= 25 && d0 <= 160) { hLat = r0.lat; hLng = r0.lng; }
        }
        if (placeShipAtLatLng(g, hLat, hLng, Math.PI * 0.35, pxSize17 * 0.88 * mapSync, hIdx * 1.7)) {
          anyVisible = true;
        }
        hIdx++;
      }
      for (const [hid, g] of harborShipGroups.entries()) {
        if (!activeHarbors.has(hid)) { scene.remove(g); harborShipGroups.delete(hid); }
      }
    }

    // 2) 🏴‍☠️ 3D 해적선 + 👻 황금 유령선 + 💀 현상수배 해적선장 (pirate_ship.glb + 돛대 해적 로고 + 유령 파티클)
    if (pirateReady && pirateProto && map) {
      const pirateTargets = [];
      const mobs = oceanVoyageApi?.getActiveSeaMobs?.() || [];
      for (const m of mobs) {
        if (m.species === "pirate_ship" && !m.dead) {
          pirateTargets.push({ id: m.id, lat: m.lat, lng: m.lng, isGhost: false, scale: 1.05, aggro: m.aggro });
        }
      }
      const evBoss = window.__mwGetActiveSeaEvent?.();
      if (evBoss && evBoss.id === "ghost_ship" && Number.isFinite(evBoss.lat)) {
        pirateTargets.push({ id: "ev_ghost_ship", lat: evBoss.lat, lng: evBoss.lng, isGhost: true, scale: 1.45, aggro: true });
      }
      const wantedNpc = window.__mwGetWantedNpcShip?.();
      if (wantedNpc && Number.isFinite(wantedNpc.lat)) {
        pirateTargets.push({ id: wantedNpc.id, lat: wantedNpc.lat, lng: wantedNpc.lng, isGhost: false, scale: 1.24, aggro: true });
      }

      const activePirateIds = new Set();
      for (const ptgt of pirateTargets) {
        activePirateIds.add(ptgt.id);
        let ent = pirateGroups.get(ptgt.id);
        if (!ent || ent.isGhost !== ptgt.isGhost) {
          if (ent) scene.remove(ent.holder);
          ent = makePirateEntry(ptgt.isGhost);
          scene.add(ent.holder);
          pirateGroups.set(ptgt.id, ent);
        }
        const pt = map.latLngToContainerPoint([ptgt.lat, ptgt.lng]);
        if (!pt || pt.x < -160 || pt.y < -160 || pt.x > w + 160 || pt.y > h + 160) {
          ent.holder.visible = false;
          continue;
        }
        ent.holder.visible = true;
        anyVisible = true;

        if (shipPt && ptgt.aggro) {
          const targetH = Math.atan2(shipPt.x - pt.x, shipPt.y - pt.y);
          let diff = targetH - ent.headingRad;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          ent.headingRad += diff * 0.10;
        } else {
          ent.headingRad += 0.003;
        }

        const recoil = getRecoilKick(ptgt.id, nowPerf);
        ent.holder.position.set(pt.x - w / 2, h / 2 - pt.y + 8, ptgt.isGhost ? 18 : 12);
        ent.holder.scale.setScalar(pxSize * ptgt.scale);
        ent.tilt.rotation.x = 0.60 + Math.sin(nowSec * 2.0 + 0.5) * 0.05;
        ent.tilt.rotation.z = Math.cos(nowSec * 1.5) * 0.055 + recoil;
        ent.spinner.rotation.y = ent.headingRad;

        // 돛대 해적 로고 깃발 자연스러운 천 웨이브
        if (ent.flagMesh) {
          animateClothFlag(ent.flagMesh, nowSec);
        }

        // 👻 유령선 상승 파티클 업데이트
        if (ent.ghostParticles) {
          const posAttr = ent.ghostParticles.geometry.attributes.position;
          const { seeds, count } = ent.ghostParticles.userData;
          for (let i = 0; i < count; i++) {
            const prog = (seeds[i * 3 + 1] + nowSec * 0.35) % 1;
            const ang = nowSec * 1.4 + i;
            posAttr.setXYZ(
              i,
              seeds[i * 3] + Math.cos(ang) * 0.08,
              -0.15 + prog * 0.95,
              seeds[i * 3 + 2] + Math.sin(ang) * 0.08
            );
          }
          posAttr.needsUpdate = true;
        }
      }
      for (const [id, ent] of pirateGroups.entries()) {
        if (!activePirateIds.has(id)) { scene.remove(ent.holder); pirateGroups.delete(id); }
      }
    }

    // 3) 🐋 3D 플리오사우루스(대왕고래): 평소 상반신·머리 수면 위 노출 → 교전 시 전신 솟아올라 돌진 반격!
    if (pliosaurReady && pliosaurSourceScene && SkeletonUtils && map) {
      const mobs = oceanVoyageApi?.getActiveSeaMobs?.() || [];
      const activeWhaleIds = new Set();
      for (const m of mobs) {
        if (m.species !== "whale" || m.dead) continue;
        activeWhaleIds.add(m.id);
        let ent = pliosaurGroups.get(m.id);
        if (!ent) {
          ent = makePliosaurEntry();
          scene.add(ent.holder);
          pliosaurGroups.set(m.id, ent);
        }
        const pt = map.latLngToContainerPoint([m.lat, m.lng]);
        if (!pt || pt.x < -160 || pt.y < -160 || pt.x > w + 160 || pt.y > h + 160) {
          ent.holder.visible = false;
          continue;
        }
        ent.holder.visible = true;
        anyVisible = true;

        const isFighting = Boolean(m.aggro);
        ent.emerge += ((isFighting ? 1.0 : 0.0) - ent.emerge) * 0.1;

        let dirX = 0, dirY = 0;
        if (shipPt) {
          const dx = shipPt.x - pt.x;
          const dy = shipPt.y - pt.y;
          const len = Math.hypot(dx, dy) || 1;
          dirX = dx / len; dirY = dy / len;
          if (isFighting) {
            const targetH = Math.atan2(dx, dy);
            let diff = targetH - ent.headingRad;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            ent.headingRad += diff * 0.16;
          } else {
            ent.headingRad += 0.004;
          }
        }

        let lungeFrac = 0;
        if (m.lungeUntil && nowMs < m.lungeUntil) {
          const dur = Math.max(200, (m.lungeUntil - (m.lungeAt || (m.lungeUntil - 750))));
          const t = Math.max(0, Math.min(1, (nowMs - (m.lungeAt || (m.lungeUntil - dur))) / dur));
          lungeFrac = Math.sin(t * Math.PI);
        }

        const tierScale = m.tier >= 13 ? 1.38 : m.tier >= 12 ? 1.24 : 1.12;
        const mobPx = pxSize * 1.28 * tierScale;
        const baseX = pt.x - w / 2 + dirX * lungeFrac * 36;
        const baseY = h / 2 - pt.y + 4 - dirY * lungeFrac * 36;

        // 모델 배치: 평소 수면 위로 머리·등이 뚜렷하게 노출, 교전·돌진 시 100% 수면 위로 솟구쳐 범선 덮침!
        const bob = Math.sin(nowSec * 2.2 + (m.tier || 1)) * 3.5;
        const holderY = baseY - mobPx * 0.05 * (1 - ent.emerge) + lungeFrac * 18 + bob;
        ent.holder.position.set(baseX, holderY, 14);
        ent.holder.scale.setScalar(mobPx);

        // 수면 클리핑: 평소(emerge=0)에는 하단 32%만 수면 아래로 가려 머리·등·지느러미가 확실히 보이고, 교전(emerge>0.25) 시 클리핑 완전 해제(전신 노출)!
        const clipCutY = ent.emerge > 0.25 ? (holderY - mobPx * 2.5) : (holderY + mobPx * pliosaurNormHeight * 0.32);
        ent.clipPlane.constant = -clipCutY;

        ent.model.rotation.x = -0.35 * (1 - ent.emerge) + 0.28 * lungeFrac;
        ent.spinner.rotation.y = ent.headingRad;
        ent.mixer?.update(dtSec * (isFighting ? 1.7 : 1) * (1 + lungeFrac * 1.5));

        const ringPulse = 1 + Math.sin(nowSec * (isFighting ? 5.2 : 2.0)) * 0.14 + lungeFrac * 0.45;
        ent.rippleRing.scale.setScalar((0.75 + ent.emerge * 0.55) * ringPulse);
        ent.rippleRing.material.opacity = 0.35 + ent.emerge * 0.25 + lungeFrac * 0.3;
        ent.rippleRing.position.y = 0.02;
      }
      for (const [id, ent] of pliosaurGroups.entries()) {
        if (!activeWhaleIds.has(id)) { ent.mixer?.stopAllAction?.(); scene.remove(ent.holder); pliosaurGroups.delete(id); }
      }
    }

    // 4) 🦕 3D 피스토사우루스 & 심연의 대왕 피스토사우루스: SwimmingBiting 골격 애니메이션 + 돌진 물기 공격!
    if (krakenReady && pistosaurSourceScene && SkeletonUtils && map) {
      const krakenTargets = [];
      const mobs = oceanVoyageApi?.getActiveSeaMobs?.() || [];
      for (const m of mobs) {
        if (m.species === "kraken" && !m.dead) {
          krakenTargets.push({
            id: m.id, lat: m.lat, lng: m.lng, isLord: false, aggro: m.aggro,
            grappleAt: m.grappleAt, grappleUntil: m.grappleUntil, scale: m.tier >= 13 ? 1.38 : 1.24
          });
        }
      }
      const evBoss = window.__mwGetActiveSeaEvent?.();
      if (evBoss && evBoss.id === "kraken_lord" && Number.isFinite(evBoss.lat)) {
        const lordAggro = Boolean((evBoss.hp < evBoss.maxHp) || (nowPerf < krakenWrapUntil));
        krakenTargets.push({
          id: "ev_kraken_lord", lat: evBoss.lat, lng: evBoss.lng, isLord: true, aggro: lordAggro,
          grappleAt: krakenWrapAt, grappleUntil: krakenWrapUntil, scale: 1.72
        });
      }

      const activeKrakenIds = new Set();
      for (const kt of krakenTargets) {
        activeKrakenIds.add(kt.id);
        let ent = krakenGroups.get(kt.id);
        if (!ent || ent.isLord !== kt.isLord) {
          if (ent) {
            ent.mixer?.stopAllAction?.();
            scene.remove(ent.holder);
          }
          ent = makeKrakenEntry(kt.isLord);
          scene.add(ent.holder);
          krakenGroups.set(kt.id, ent);
        }
        const pt = map.latLngToContainerPoint([kt.lat, kt.lng]);
        if (!pt || pt.x < -180 || pt.y < -180 || pt.x > w + 180 || pt.y > h + 180) {
          ent.holder.visible = false;
          continue;
        }
        ent.holder.visible = true;
        anyVisible = true;

        // 비전투(emerge → 0: 수면 낮게 유영) vs 교전(emerge → 1: 수면 위로 솟구쳐 돌진 물기!)
        ent.emerge += ((kt.aggro ? 1.0 : 0.0) - ent.emerge) * 0.1;

        // 돌진 물기(Bite Lunge) 진행도: 0 → 1(범선 향해 돌진 물기) → 0
        let wrapFrac = 0;
        if (kt.grappleUntil && nowMs < kt.grappleUntil) {
          const dur = Math.max(300, kt.grappleUntil - (kt.grappleAt || (kt.grappleUntil - 1350)));
          const t = Math.max(0, Math.min(1, (nowMs - (kt.grappleAt || (kt.grappleUntil - dur))) / dur));
          wrapFrac = Math.sin(t * Math.PI);
        } else if (kt.isLord && nowPerf < krakenWrapUntil) {
          const dur = Math.max(300, krakenWrapUntil - krakenWrapAt);
          wrapFrac = Math.sin(Math.min(1, (nowPerf - krakenWrapAt) / dur) * Math.PI);
        }

        // 내장 SwimmingBiting 골격 애니메이션 속도 연동 (순찰 0.85x → 교전 1.55x → 물기 돌진 2.4x!)
        if (ent.action) {
          ent.action.timeScale = wrapFrac > 0.05 ? 2.4 : (kt.aggro ? 1.55 : 0.85);
        }
        ent.mixer?.update(dtSec);

        // 범선 방향을 향해 머리를 돌리고 돌진 물기
        if (shipPt && (kt.aggro || wrapFrac > 0.02)) {
          const targetH = Math.atan2(shipPt.x - pt.x, shipPt.y - pt.y);
          let diff = targetH - ent.headingRad;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          ent.headingRad += diff * 0.16;
        } else {
          ent.headingRad += 0.004;
        }

        const curX = shipPt ? (pt.x + (shipPt.x - pt.x) * wrapFrac * 0.62) : pt.x;
        const curY = shipPt ? (pt.y + (shipPt.y - pt.y) * wrapFrac * 0.62) : pt.y;
        const mobPx = pxSize * kt.scale * (1 + wrapFrac * 0.18);
        const baseScreenY = h / 2 - curY;

        const bob = Math.sin(nowSec * 2.2) * 3.0;
        const holderZ = 14;
        const tiltX = 0.52 + wrapFrac * 0.22;
        ent.holder.position.set(curX - w / 2, baseScreenY + bob, holderZ);
        ent.holder.scale.setScalar(mobPx);
        ent.spinner.rotation.y = ent.headingRad;
        ent.tilt.rotation.x = tiltX;

        // 🌊 실제 3D 수면(tilt 로컬 y=0) 기준 반잠수:
        //  - 공격 전(emerge=0): 몸통 높이의 52%를 수면 아래로 잠기게 배치 → 정확히 상반신(반)만 수면 위로 노출!
        //  - 교전/돌진(emerge→1): 수면 위로 완전히 솟구쳐 전신 100% 노출!
        ent.spinner.position.y = -pistosaurNormHeight * 0.54 * (1 - ent.emerge) + wrapFrac * 0.22;

        // tilt 수면 평면의 월드 법선 (0, cos(tiltX), sin(tiltX))으로 수면 아래(y<0)를 정확히 클리핑!
        const ny = Math.cos(tiltX);
        const nz = Math.sin(tiltX);
        ent.clipPlane.normal.set(0, ny, nz);
        const waterPlaneOffset = ent.emerge > 0.88 ? -mobPx * 2.0 : 0;
        ent.clipPlane.constant = -(ny * (baseScreenY + bob + waterPlaneOffset) + nz * holderZ);

        const rp = 1 + Math.sin(nowSec * (kt.aggro ? 5.5 : 2.0)) * 0.16 + wrapFrac * 0.45;
        ent.rippleRing.scale.setScalar((0.75 + ent.emerge * 0.55) * rp);
        ent.rippleRing.material.opacity = 0.34 + ent.emerge * 0.26 + wrapFrac * 0.32;
        ent.rippleRing.position.y = 0.0;
      }
      for (const [id, ent] of krakenGroups.entries()) {
        if (!activeKrakenIds.has(id)) {
          ent.mixer?.stopAllAction?.();
          scene.remove(ent.holder);
          krakenGroups.delete(id);
        }
      }
      if (shipWrapTentacles) shipWrapTentacles.visible = false;
    }

    // 4.5) ⚔️ T13 심연 기사단장 (Solus The Knight — 3D 골격 애니메이션: 대기·달리기·강공격 2종·회전 베기·피격)
    if (solusReady && solusSourceScene && SkeletonUtils && map) {
      const activeSolusIds = new Set();
      for (const m of (state.monsters || [])) {
        if (!m || m.dead || m.tplKey !== "abyss_knight") continue;
        activeSolusIds.add(m.id);
        let ent = solusGroups.get(m.id);
        if (!ent) {
          const holder = new THREE.Group();
          const tilt = new THREE.Group();
          tilt.rotation.x = 0.42;
          const spinner = new THREE.Group();

          const model = SkeletonUtils.clone(solusSourceScene);
          model.scale.setScalar(solusNormScale);
          model.position.copy(solusNormOffset);
          model.traverse((obj) => {
            if (obj.isSkinnedMesh || obj.isMesh) {
              obj.frustumCulled = false;
            }
          });
          // ⚔️ 오른손 뼈대(hand_R_027)에 3D 보라빛 심연의 대검 직접 부착!
          const handR = model.getObjectByName("hand_R_027");
          if (handR) {
            handR.add(createAbyssalGreatsword());
          }
          spinner.add(model);

          // 🎬 THREE.AnimationMixer 골격 클립 바인딩
          const mixer = new THREE.AnimationMixer(model);
          const findClip = (kw) => solusClips.find((c) => c.name.includes(kw)) || solusClips[0] || null;
          const mkAct = (kw, loopOnce = false, speed = 1.0) => {
            const clip = findClip(kw);
            if (!clip) return null;
            const act = mixer.clipAction(clip);
            act.timeScale = speed;
            if (loopOnce) {
              act.setLoop(THREE.LoopOnce, 1);
              act.clampWhenFinished = false;
            } else {
              act.setLoop(THREE.LoopRepeat, Infinity);
            }
            return act;
          };
          const actions = {
            idle: mkAct("anim_idle_heavy_weapon", false, 1.0),
            run: mkAct("anim_run_heavy_weapon_in_place", false, 1.35),
            atk: [
              mkAct("anim_heavy_weapon_attack_2", true, 1.65),
              mkAct("anim_heavy_weapon_attack", true, 1.65),
              mkAct("anim_two_weapon_tornado", true, 1.6)
            ].filter(Boolean),
            hurt: mkAct("anim_hurt_front", true, 1.6)
          };
          if (actions.idle) actions.idle.play();

          // 보라빛 심연 기사 오라 링
          const auraGeo = new THREE.RingGeometry(0.28, 0.42, 32);
          const auraMat = new THREE.MeshBasicMaterial({
            color: 0xc084fc, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false
          });
          const aura = new THREE.Mesh(auraGeo, auraMat);
          aura.rotation.x = -Math.PI / 2;
          aura.position.y = -0.36;

          // ⚔️ 검격 연동 보라빛 초승달 검기 아크
          const slashGeo = new THREE.RingGeometry(0.32, 0.62, 24, 1, -Math.PI * 0.45, Math.PI * 0.9);
          const slashMat = new THREE.MeshBasicMaterial({
            color: 0xe879f9, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
          });
          const slashArc = new THREE.Mesh(slashGeo, slashMat);
          slashArc.rotation.x = -Math.PI / 2;
          slashArc.position.set(0, 0.14, 0.22);

          // ✨ 바닥 충격파 플래시 링
          const shockGeo = new THREE.RingGeometry(0.18, 0.34, 28);
          const shockMat = new THREE.MeshBasicMaterial({
            color: 0xfef08a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
          });
          const shockRing = new THREE.Mesh(shockGeo, shockMat);
          shockRing.rotation.x = -Math.PI / 2;
          shockRing.position.y = -0.32;

          spinner.add(slashArc);
          tilt.add(spinner, aura, shockRing);
          holder.add(tilt);
          scene.add(holder);
          ent = {
            holder, tilt, spinner, aura, slashArc, shockRing,
            mixer, actions, activeAction: actions.idle, activeState: "idle",
            headingRad: 0, lastAtkUntil: 0, lastHitUntil: 0, atkStartAt: 0, atkIdx: 0
          };
          solusGroups.set(m.id, ent);
        }

        const pt = map.latLngToContainerPoint([m.lat, m.lng]);
        if (!pt || pt.x < -140 || pt.y < -140 || pt.x > w + 140 || pt.y > h + 140) {
          ent.holder.visible = false;
          continue;
        }
        ent.holder.visible = true;
        anyVisible = true;

        const isAtk = m.anim === "attack" && nowMs < (m.animUntil || 0);
        const isHit = m.anim === "hit" && nowMs < (m.animUntil || 0);
        const isWalk = m.anim === "walk";

        const switchAction = (nextAct, nextState, fadeSec = 0.14, forceRestart = false) => {
          if (!nextAct) return;
          if (ent.activeAction === nextAct && !forceRestart) return;
          const prev = ent.activeAction;
          nextAct.reset().setEffectiveWeight(1).play();
          if (prev && prev !== nextAct) {
            prev.crossFadeTo(nextAct, fadeSec, false);
          }
          ent.activeAction = nextAct;
          ent.activeState = nextState;
        };

        if (isAtk) {
          if (m.animUntil !== ent.lastAtkUntil) {
            ent.lastAtkUntil = m.animUntil;
            ent.atkStartAt = nowMs;
            if (ent.actions.atk.length > 0) {
              const atkAct = ent.actions.atk[ent.atkIdx % ent.actions.atk.length];
              ent.atkIdx++;
              switchAction(atkAct, "attack", 0.10, true);
            }
          }
        } else if (isHit) {
          if (m.animUntil !== ent.lastHitUntil) {
            ent.lastHitUntil = m.animUntil;
            switchAction(ent.actions.hurt, "hit", 0.08, true);
          }
        } else if (isWalk) {
          switchAction(ent.actions.run, "run", 0.14, false);
        } else {
          switchAction(ent.actions.idle, "idle", 0.20, false);
        }

        // 골격 애니메이션 틱 업데이트!
        ent.mixer.update(dtSec);

        // 공격 중 가벼운 전방 스텝 + 검기 아크 & 충격파 싱크
        let atkProg = 0;
        let dashX = 0, dashY = 0;
        if (isAtk) {
          const dur = Math.max(260, (m.animUntil || nowMs + 420) - ent.atkStartAt);
          atkProg = Math.max(0, Math.min(1, (nowMs - ent.atkStartAt) / dur));
          const lunge = Math.sin(atkProg * Math.PI);
          if (shipPt) {
            const dx = shipPt.x - pt.x;
            const dy = shipPt.y - pt.y;
            const len = Math.hypot(dx, dy) || 1;
            dashX = (dx / len) * lunge * 16;
            dashY = -(dy / len) * lunge * 16;
          }
        }

        const hitShake = isHit ? Math.sin(nowSec * 48) * 4 : 0;
        // 일반 필드 몬스터(비보스)는 유저 캐릭터(42~58px) 비율에 맞춰 58px 기준 스케일
        const monPx = (58 * entityZoomScale(zoom));

        if (shipPt && (m.aggro || isAtk)) {
          const targetH = Math.atan2(shipPt.x - pt.x, shipPt.y - pt.y);
          let diff = targetH - ent.headingRad;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          ent.headingRad += diff * 0.22;
        } else {
          ent.headingRad = m.flip ? -Math.PI * 0.35 : Math.PI * 0.35;
        }

        ent.holder.position.set(pt.x - w / 2 + dashX + hitShake, h / 2 - pt.y + 10 + dashY, 16);
        ent.holder.scale.setScalar(monPx * (isAtk ? 1.08 : 1.0));
        ent.spinner.rotation.y = ent.headingRad;
        ent.tilt.rotation.x = isWalk ? 0.46 : 0.42;
        ent.aura.scale.setScalar(1 + Math.sin(nowSec * 4.0) * 0.12 + (isAtk ? 0.28 : 0));

        if (isAtk) {
          const arcFade = Math.sin(atkProg * Math.PI);
          ent.slashArc.material.opacity = arcFade * 0.90;
          ent.slashArc.scale.setScalar(0.85 + atkProg * 1.1);
          ent.slashArc.rotation.z = -atkProg * Math.PI * 1.3;
          ent.shockRing.material.opacity = Math.max(0, 0.85 * (1 - atkProg));
          ent.shockRing.scale.setScalar(1 + atkProg * 1.9);
        } else {
          ent.slashArc.material.opacity = 0;
          ent.shockRing.material.opacity = 0;
        }
      }
      for (const [id, ent] of solusGroups.entries()) {
        if (!activeSolusIds.has(id)) {
          ent.mixer?.stopAllAction?.();
          scene.remove(ent.holder);
          solusGroups.delete(id);
        }
      }
    }

    // 4.6) 🔥 T10 홍염 봉황 (Phoenix Bird — 3D 날갯짓 골격 애니메이션 + 화염 급강하 공격)
    if (phoenixReady && phoenixSourceScene && SkeletonUtils && map) {
      const activePhxIds = new Set();
      for (const m of (state.monsters || [])) {
        if (!m || m.dead || m.tplKey !== "bone_drake") continue;
        activePhxIds.add(m.id);
        let ent = phoenixGroups.get(m.id);
        if (!ent) {
          const holder = new THREE.Group();
          const tilt = new THREE.Group();
          tilt.rotation.x = 0.44;
          const spinner = new THREE.Group();

          const model = SkeletonUtils.clone(phoenixSourceScene);
          model.scale.setScalar(phoenixNormScale);
          model.position.copy(phoenixNormOffset);
          model.traverse((obj) => {
            if (obj.isSkinnedMesh || obj.isMesh) {
              obj.frustumCulled = false;
            }
          });
          spinner.add(model);

          const mixer = new THREE.AnimationMixer(model);
          const flyClip = phoenixClips[0] || null;
          let action = null;
          if (flyClip) {
            action = mixer.clipAction(flyClip);
            action.setLoop(THREE.LoopRepeat, Infinity);
            action.timeScale = 0.85;
            action.play();
          }

          // 황금·주홍 화염 오라 링
          const auraGeo = new THREE.RingGeometry(0.24, 0.38, 28);
          const auraMat = new THREE.MeshBasicMaterial({
            color: 0xf97316, transparent: true, opacity: 0.48, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
          });
          const aura = new THREE.Mesh(auraGeo, auraMat);
          aura.rotation.x = -Math.PI / 2;
          aura.position.y = -0.34;

          // 🔥 급강하 화염 폭발 링
          const burstGeo = new THREE.RingGeometry(0.16, 0.36, 28);
          const burstMat = new THREE.MeshBasicMaterial({
            color: 0xfef08a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
          });
          const burstRing = new THREE.Mesh(burstGeo, burstMat);
          burstRing.rotation.x = -Math.PI / 2;
          burstRing.position.y = -0.28;

          tilt.add(spinner, aura, burstRing);
          holder.add(tilt);
          scene.add(holder);
          ent = { holder, tilt, spinner, aura, burstRing, mixer, action, headingRad: 0, lastAtkUntil: 0, atkStartAt: 0 };
          phoenixGroups.set(m.id, ent);
        }

        const pt = map.latLngToContainerPoint([m.lat, m.lng]);
        if (!pt || pt.x < -140 || pt.y < -140 || pt.x > w + 140 || pt.y > h + 140) {
          ent.holder.visible = false;
          continue;
        }
        ent.holder.visible = true;
        anyVisible = true;

        const isAtk = m.anim === "attack" && nowMs < (m.animUntil || 0);
        const isHit = m.anim === "hit" && nowMs < (m.animUntil || 0);
        const isWalk = m.anim === "walk";
        if (isAtk && m.animUntil !== ent.lastAtkUntil) {
          ent.lastAtkUntil = m.animUntil;
          ent.atkStartAt = nowMs;
        }

        if (ent.action) {
          ent.action.timeScale = isAtk ? 2.1 : (isWalk ? 1.35 : 0.85);
        }
        ent.mixer?.update(dtSec);

        let atkProg = 0;
        let diveX = 0, diveY = 0;
        if (isAtk) {
          const dur = Math.max(260, (m.animUntil || nowMs + 420) - ent.atkStartAt);
          atkProg = Math.max(0, Math.min(1, (nowMs - ent.atkStartAt) / dur));
          const lunge = Math.sin(atkProg * Math.PI);
          if (shipPt) {
            const dx = shipPt.x - pt.x;
            const dy = shipPt.y - pt.y;
            const len = Math.hypot(dx, dy) || 1;
            diveX = (dx / len) * lunge * 22;
            diveY = -(dy / len) * lunge * 22;
          }
        }

        const hoverY = Math.sin(nowSec * 3.4 + (m.lat * 1000)) * 5.0;
        const hitShake = isHit ? Math.sin(nowSec * 48) * 4 : 0;
        // 일반 필드 몬스터(비보스) 비율 준수: 유저 캐릭터(42~58px) 기준 날개폭 포함 62px
        const monPx = (62 * entityZoomScale(zoom));

        if (shipPt && (m.aggro || isAtk)) {
          const targetH = Math.atan2(shipPt.x - pt.x, shipPt.y - pt.y);
          let diff = targetH - ent.headingRad;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          ent.headingRad += diff * 0.18;
        } else {
          ent.headingRad = m.flip ? -Math.PI * 0.35 : Math.PI * 0.35;
        }

        ent.holder.position.set(pt.x - w / 2 + diveX + hitShake, h / 2 - pt.y + 18 + hoverY + diveY, 17);
        ent.holder.scale.setScalar(monPx * (isAtk ? 1.12 : 1.0));
        ent.spinner.rotation.y = ent.headingRad;
        ent.tilt.rotation.x = 0.44 + (isAtk ? Math.sin(atkProg * Math.PI) * 0.32 : (isWalk ? 0.08 : 0));
        ent.aura.scale.setScalar(1 + Math.sin(nowSec * 4.5) * 0.14 + (isAtk ? 0.30 : 0));

        if (isAtk) {
          ent.burstRing.material.opacity = Math.max(0, 0.90 * (1 - atkProg));
          ent.burstRing.scale.setScalar(1 + atkProg * 2.0);
        } else {
          ent.burstRing.material.opacity = 0;
        }
      }
      for (const [id, ent] of phoenixGroups.entries()) {
        if (!activePhxIds.has(id)) {
          ent.mixer?.stopAllAction?.();
          scene.remove(ent.holder);
          phoenixGroups.delete(id);
        }
      }
    }

    // 4.7) 👹 T8 오우거 군주 (Blades Ogre — 3D 골격 애니메이션: 대기·돌진·파워스매시/좌우스윙·피격)
    if (ogreReady && ogreSourceScene && SkeletonUtils && map) {
      const activeOgreIds = new Set();
      for (const m of (state.monsters || [])) {
        if (!m || m.dead || m.tplKey !== "ogre") continue;
        activeOgreIds.add(m.id);
        let ent = ogreGroups.get(m.id);
        if (!ent) {
          const holder = new THREE.Group();
          const tilt = new THREE.Group();
          tilt.rotation.x = 0.42;
          const spinner = new THREE.Group();

          const model = SkeletonUtils.clone(ogreSourceScene);
          model.scale.setScalar(ogreNormScale);
          model.position.copy(ogreNormOffset);
          model.traverse((obj) => {
            if (obj.isSkinnedMesh || obj.isMesh) {
              obj.frustumCulled = false;
            }
          });
          spinner.add(model);

          const mixer = new THREE.AnimationMixer(model);
          const findClip = (kw) => ogreClips.find((c) => c.name === kw || c.name.includes(kw)) || ogreClips[0] || null;
          const mkAct = (kw, loopOnce = false, speed = 1.0) => {
            const clip = findClip(kw);
            if (!clip) return null;
            const act = mixer.clipAction(clip);
            act.timeScale = speed;
            if (loopOnce) {
              act.setLoop(THREE.LoopOnce, 1);
              act.clampWhenFinished = false;
            } else {
              act.setLoop(THREE.LoopRepeat, Infinity);
            }
            return act;
          };
          const actions = {
            idle: mkAct("Ogre_Idle", false, 1.0),
            run: mkAct("Ogre_RunForward", false, 1.25),
            atk: [
              mkAct("Ogre_Attack_PowerAttack", true, 1.55),
              mkAct("Ogre_AttackRight_Damage", true, 1.55),
              mkAct("Ogre_AttackLeft_Damage", true, 1.55)
            ].filter(Boolean),
            hurt: mkAct("Ogre_StaggerBack", true, 1.5)
          };
          if (actions.idle) actions.idle.play();

          const auraGeo = new THREE.RingGeometry(0.26, 0.40, 28);
          const auraMat = new THREE.MeshBasicMaterial({
            color: 0xf59e0b, transparent: true, opacity: 0.44, side: THREE.DoubleSide, depthWrite: false
          });
          const aura = new THREE.Mesh(auraGeo, auraMat);
          aura.rotation.x = -Math.PI / 2;
          aura.position.y = -0.36;

          const slamGeo = new THREE.RingGeometry(0.18, 0.36, 28);
          const slamMat = new THREE.MeshBasicMaterial({
            color: 0xfb923c, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
          });
          const slamRing = new THREE.Mesh(slamGeo, slamMat);
          slamRing.rotation.x = -Math.PI / 2;
          slamRing.position.y = -0.32;

          tilt.add(spinner, aura, slamRing);
          holder.add(tilt);
          scene.add(holder);
          ent = {
            holder, tilt, spinner, aura, slamRing,
            mixer, actions, activeAction: actions.idle,
            headingRad: 0, lastAtkUntil: 0, lastHitUntil: 0, atkStartAt: 0, atkIdx: 0
          };
          ogreGroups.set(m.id, ent);
        }

        const pt = map.latLngToContainerPoint([m.lat, m.lng]);
        if (!pt || pt.x < -140 || pt.y < -140 || pt.x > w + 140 || pt.y > h + 140) {
          ent.holder.visible = false;
          continue;
        }
        ent.holder.visible = true;
        anyVisible = true;

        const isAtk = m.anim === "attack" && nowMs < (m.animUntil || 0);
        const isHit = m.anim === "hit" && nowMs < (m.animUntil || 0);
        const isWalk = m.anim === "walk";

        const switchAction = (nextAct, fadeSec = 0.14, forceRestart = false) => {
          if (!nextAct) return;
          if (ent.activeAction === nextAct && !forceRestart) return;
          const prev = ent.activeAction;
          nextAct.reset().setEffectiveWeight(1).play();
          if (prev && prev !== nextAct) prev.crossFadeTo(nextAct, fadeSec, false);
          ent.activeAction = nextAct;
        };

        if (isAtk) {
          if (m.animUntil !== ent.lastAtkUntil) {
            ent.lastAtkUntil = m.animUntil;
            ent.atkStartAt = nowMs;
            if (ent.actions.atk.length > 0) {
              const atkAct = ent.actions.atk[ent.atkIdx % ent.actions.atk.length];
              ent.atkIdx++;
              switchAction(atkAct, 0.10, true);
            }
          }
        } else if (isHit) {
          if (m.animUntil !== ent.lastHitUntil) {
            ent.lastHitUntil = m.animUntil;
            switchAction(ent.actions.hurt, 0.08, true);
          }
        } else if (isWalk) {
          switchAction(ent.actions.run, 0.14, false);
        } else {
          switchAction(ent.actions.idle, 0.20, false);
        }

        ent.mixer.update(dtSec);

        let atkProg = 0;
        let dashX = 0, dashY = 0;
        if (isAtk) {
          const dur = Math.max(260, (m.animUntil || nowMs + 420) - ent.atkStartAt);
          atkProg = Math.max(0, Math.min(1, (nowMs - ent.atkStartAt) / dur));
          const lunge = Math.sin(atkProg * Math.PI);
          if (shipPt) {
            const dx = shipPt.x - pt.x;
            const dy = shipPt.y - pt.y;
            const len = Math.hypot(dx, dy) || 1;
            dashX = (dx / len) * lunge * 14;
            dashY = -(dy / len) * lunge * 14;
          }
        }

        const hitShake = isHit ? Math.sin(nowSec * 48) * 4 : 0;
        // T10 해골 기사: 유저 캐릭터(도보 42px · 오픈MMO 58px) 비율에 딱 맞춘 48px 기준 스케일
        const monPx = (48 * entityZoomScale(zoom));

        if (shipPt && (m.aggro || isAtk)) {
          const targetH = Math.atan2(shipPt.x - pt.x, shipPt.y - pt.y);
          let diff = targetH - ent.headingRad;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          ent.headingRad += diff * 0.20;
        } else {
          ent.headingRad = m.flip ? -Math.PI * 0.35 : Math.PI * 0.35;
        }

        ent.holder.position.set(pt.x - w / 2 + dashX + hitShake, h / 2 - pt.y + 6 + dashY, 16);
        ent.holder.scale.setScalar(monPx * (isAtk ? 1.08 : 1.0));
        ent.spinner.rotation.y = ent.headingRad;
        ent.tilt.rotation.x = isWalk ? 0.45 : 0.42;
        ent.aura.scale.setScalar(1 + Math.sin(nowSec * 3.6) * 0.10 + (isAtk ? 0.24 : 0));

        if (isAtk) {
          ent.slamRing.material.opacity = Math.max(0, 0.85 * (1 - atkProg));
          ent.slamRing.scale.setScalar(1 + atkProg * 1.85);
        } else {
          ent.slamRing.material.opacity = 0;
        }
      }
      for (const [id, ent] of ogreGroups.entries()) {
        if (!activeOgreIds.has(id)) {
          ent.mixer?.stopAllAction?.();
          scene.remove(ent.holder);
          ogreGroups.delete(id);
        }
      }
    }

    // 4.8) 🦁 T11 키메라 (Scourger Rig — 3D 골격 애니메이션: Idle · Walk · Plunge Attack · Rear Attack)
    if (chimeraReady && chimeraSourceScene && SkeletonUtils && map) {
      const activeChimeraIds = new Set();
      for (const m of (state.monsters || [])) {
        if (!m || m.dead || m.tplKey !== "chimera") continue;
        activeChimeraIds.add(m.id);
        let ent = chimeraGroups.get(m.id);
        if (!ent) {
          const holder = new THREE.Group();
          const tilt = new THREE.Group();
          tilt.rotation.x = 0.42;
          const spinner = new THREE.Group();

          const model = SkeletonUtils.clone(chimeraSourceScene);
          model.scale.setScalar(chimeraNormScale);
          model.position.copy(chimeraNormOffset);
          model.traverse((obj) => {
            if (obj.isSkinnedMesh || obj.isMesh) {
              obj.frustumCulled = false;
            }
          });
          spinner.add(model);

          const mixer = new THREE.AnimationMixer(model);
          const findClip = (kw) => chimeraClips.find((c) => c.name === kw || c.name.includes(kw)) || chimeraClips[0] || null;
          const mkAct = (kw, loopOnce = false, speed = 1.0) => {
            const clip = findClip(kw);
            if (!clip) return null;
            const act = mixer.clipAction(clip);
            act.timeScale = speed;
            if (loopOnce) {
              act.setLoop(THREE.LoopOnce, 1);
              act.clampWhenFinished = false;
            } else {
              act.setLoop(THREE.LoopRepeat, Infinity);
            }
            return act;
          };
          const actions = {
            idle: mkAct("Idle", false, 1.0),
            walk: mkAct("Walk", false, 1.35),
            atk: [
              mkAct("Plunge Attack", true, 1.6),
              mkAct("Rear Attack", true, 1.6)
            ].filter(Boolean)
          };
          if (actions.idle) actions.idle.play();

          const auraGeo = new THREE.RingGeometry(0.26, 0.40, 28);
          const auraMat = new THREE.MeshBasicMaterial({
            color: 0xef4444, transparent: true, opacity: 0.46, side: THREE.DoubleSide, depthWrite: false
          });
          const aura = new THREE.Mesh(auraGeo, auraMat);
          aura.rotation.x = -Math.PI / 2;
          aura.position.y = -0.34;

          const burstGeo = new THREE.RingGeometry(0.18, 0.36, 28);
          const burstMat = new THREE.MeshBasicMaterial({
            color: 0xf43f5e, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
          });
          const burstRing = new THREE.Mesh(burstGeo, burstMat);
          burstRing.rotation.x = -Math.PI / 2;
          burstRing.position.y = -0.30;

          tilt.add(spinner, aura, burstRing);
          holder.add(tilt);
          scene.add(holder);
          ent = {
            holder, tilt, spinner, aura, burstRing,
            mixer, actions, activeAction: actions.idle,
            headingRad: 0, lastAtkUntil: 0, atkStartAt: 0, atkIdx: 0
          };
          chimeraGroups.set(m.id, ent);
        }

        const pt = map.latLngToContainerPoint([m.lat, m.lng]);
        if (!pt || pt.x < -140 || pt.y < -140 || pt.x > w + 140 || pt.y > h + 140) {
          ent.holder.visible = false;
          continue;
        }
        ent.holder.visible = true;
        anyVisible = true;

        const isAtk = m.anim === "attack" && nowMs < (m.animUntil || 0);
        const isHit = m.anim === "hit" && nowMs < (m.animUntil || 0);
        const isWalk = m.anim === "walk";

        const switchAction = (nextAct, fadeSec = 0.14, forceRestart = false) => {
          if (!nextAct) return;
          if (ent.activeAction === nextAct && !forceRestart) return;
          const prev = ent.activeAction;
          nextAct.reset().setEffectiveWeight(1).play();
          if (prev && prev !== nextAct) prev.crossFadeTo(nextAct, fadeSec, false);
          ent.activeAction = nextAct;
        };

        if (isAtk) {
          if (m.animUntil !== ent.lastAtkUntil) {
            ent.lastAtkUntil = m.animUntil;
            ent.atkStartAt = nowMs;
            if (ent.actions.atk.length > 0) {
              const atkAct = ent.actions.atk[ent.atkIdx % ent.actions.atk.length];
              ent.atkIdx++;
              switchAction(atkAct, 0.10, true);
            }
          }
        } else if (isWalk) {
          switchAction(ent.actions.walk, 0.14, false);
        } else {
          switchAction(ent.actions.idle, 0.20, false);
        }

        ent.mixer.update(dtSec);

        let atkProg = 0;
        let dashX = 0, dashY = 0;
        if (isAtk) {
          const dur = Math.max(260, (m.animUntil || nowMs + 420) - ent.atkStartAt);
          atkProg = Math.max(0, Math.min(1, (nowMs - ent.atkStartAt) / dur));
          const lunge = Math.sin(atkProg * Math.PI);
          if (shipPt) {
            const dx = shipPt.x - pt.x;
            const dy = shipPt.y - pt.y;
            const len = Math.hypot(dx, dy) || 1;
            dashX = (dx / len) * lunge * 16;
            dashY = -(dy / len) * lunge * 16;
          }
        }

        const hitShake = isHit ? Math.sin(nowSec * 48) * 4 : 0;
        // 일반 필드 몬스터(비보스) 비율 준수: 유저 캐릭터(42~58px) 기준 60px
        const monPx = (60 * entityZoomScale(zoom));

        if (shipPt && (m.aggro || isAtk)) {
          const targetH = Math.atan2(shipPt.x - pt.x, shipPt.y - pt.y);
          let diff = targetH - ent.headingRad;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          ent.headingRad += diff * 0.20;
        } else {
          ent.headingRad = m.flip ? -Math.PI * 0.35 : Math.PI * 0.35;
        }

        ent.holder.position.set(pt.x - w / 2 + dashX + hitShake, h / 2 - pt.y + 10 + dashY, 16);
        ent.holder.scale.setScalar(monPx * (isAtk ? 1.08 : 1.0));
        ent.spinner.rotation.y = ent.headingRad;
        ent.tilt.rotation.x = isWalk ? 0.45 : 0.42;
        ent.aura.scale.setScalar(1 + Math.sin(nowSec * 3.8) * 0.12 + (isAtk ? 0.26 : 0));

        if (isAtk) {
          ent.burstRing.material.opacity = Math.max(0, 0.88 * (1 - atkProg));
          ent.burstRing.scale.setScalar(1 + atkProg * 1.9);
        } else {
          ent.burstRing.material.opacity = 0;
        }
      }
      for (const [id, ent] of chimeraGroups.entries()) {
        if (!activeChimeraIds.has(id)) {
          ent.mixer?.stopAllAction?.();
          scene.remove(ent.holder);
          chimeraGroups.delete(id);
        }
      }
    }

    // 4.9) ⚡ T10 뇌운 거인 (Skeleton Animated — 273채널 검/방패 골격 애니메이션 + 번개 충격파)
    if (stormReady && stormSourceScene && SkeletonUtils && map) {
      const activeStormIds = new Set();
      for (const m of (state.monsters || [])) {
        if (!m || m.dead || m.tplKey !== "storm_giant") continue;
        activeStormIds.add(m.id);
        let ent = stormGroups.get(m.id);
        if (!ent) {
          const holder = new THREE.Group();
          const tilt = new THREE.Group();
          tilt.rotation.x = 0.42;
          const spinner = new THREE.Group();

          const model = SkeletonUtils.clone(stormSourceScene);
          model.scale.setScalar(stormNormScale);
          model.position.copy(stormNormOffset);
          model.traverse((obj) => {
            if (obj.isSkinnedMesh || obj.isMesh) {
              obj.frustumCulled = false;
            }
          });
          spinner.add(model);

          const mixer = new THREE.AnimationMixer(model);
          const clip = stormClips[0] || null;
          let action = null;
          if (clip) {
            action = mixer.clipAction(clip);
            action.setLoop(THREE.LoopRepeat, Infinity);
            action.timeScale = 0.7;
            action.play();
          }

          const auraGeo = new THREE.RingGeometry(0.26, 0.40, 28);
          const auraMat = new THREE.MeshBasicMaterial({
            color: 0x38bdf8, transparent: true, opacity: 0.48, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
          });
          const aura = new THREE.Mesh(auraGeo, auraMat);
          aura.rotation.x = -Math.PI / 2;
          aura.position.y = -0.34;

          const shockGeo = new THREE.RingGeometry(0.18, 0.36, 28);
          const shockMat = new THREE.MeshBasicMaterial({
            color: 0x7dd3fc, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
          });
          const shockRing = new THREE.Mesh(shockGeo, shockMat);
          shockRing.rotation.x = -Math.PI / 2;
          shockRing.position.y = -0.30;

          tilt.add(spinner, aura, shockRing);
          holder.add(tilt);
          scene.add(holder);
          ent = { holder, tilt, spinner, aura, shockRing, mixer, action, headingRad: 0, lastAtkUntil: 0, atkStartAt: 0 };
          stormGroups.set(m.id, ent);
        }

        const pt = map.latLngToContainerPoint([m.lat, m.lng]);
        if (!pt || pt.x < -140 || pt.y < -140 || pt.x > w + 140 || pt.y > h + 140) {
          ent.holder.visible = false;
          continue;
        }
        ent.holder.visible = true;
        anyVisible = true;

        const isAtk = m.anim === "attack" && nowMs < (m.animUntil || 0);
        const isHit = m.anim === "hit" && nowMs < (m.animUntil || 0);
        const isWalk = m.anim === "walk";
        if (isAtk && m.animUntil !== ent.lastAtkUntil) {
          ent.lastAtkUntil = m.animUntil;
          ent.atkStartAt = nowMs;
        }

        if (ent.action) {
          ent.action.timeScale = isAtk ? 2.1 : (isWalk ? 1.3 : 0.7);
        }
        ent.mixer?.update(dtSec);

        let atkProg = 0;
        let dashX = 0, dashY = 0;
        if (isAtk) {
          const dur = Math.max(260, (m.animUntil || nowMs + 420) - ent.atkStartAt);
          atkProg = Math.max(0, Math.min(1, (nowMs - ent.atkStartAt) / dur));
          const lunge = Math.sin(atkProg * Math.PI);
          if (shipPt) {
            const dx = shipPt.x - pt.x;
            const dy = shipPt.y - pt.y;
            const len = Math.hypot(dx, dy) || 1;
            dashX = (dx / len) * lunge * 16;
            dashY = -(dy / len) * lunge * 16;
          }
        }

        const hitShake = isHit ? Math.sin(nowSec * 48) * 4 : 0;
        // T10 해골 기사: 유저 캐릭터(도보 42px · 오픈MMO 58px) 비율에 딱 맞춘 48px 기준 스케일
        const monPx = (48 * entityZoomScale(zoom));

        if (shipPt && (m.aggro || isAtk)) {
          const targetH = Math.atan2(shipPt.x - pt.x, shipPt.y - pt.y);
          let diff = targetH - ent.headingRad;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          ent.headingRad += diff * 0.20;
        } else {
          ent.headingRad = m.flip ? -Math.PI * 0.35 : Math.PI * 0.35;
        }

        ent.holder.position.set(pt.x - w / 2 + dashX + hitShake, h / 2 - pt.y + 6 + dashY, 16);
        ent.holder.scale.setScalar(monPx * (isAtk ? 1.08 : 1.0));
        ent.spinner.rotation.y = ent.headingRad;
        ent.tilt.rotation.x = isWalk ? 0.45 : 0.42;
        ent.aura.scale.setScalar(1 + Math.sin(nowSec * 4.2) * 0.12 + (isAtk ? 0.28 : 0));

        if (isAtk) {
          ent.shockRing.material.opacity = Math.max(0, 0.88 * (1 - atkProg));
          ent.shockRing.scale.setScalar(1 + atkProg * 1.9);
        } else {
          ent.shockRing.material.opacity = 0;
        }
      }
      for (const [id, ent] of stormGroups.entries()) {
        if (!activeStormIds.has(id)) {
          ent.mixer?.stopAllAction?.();
          scene.remove(ent.holder);
          stormGroups.delete(id);
        }
      }
    }

    // 4.9b) ⛪ 성당 3D (Stiftskirche St. Gallen) — 쌍둥이 탑 정면이 화면을 향하게 고정 · 황금 성소 후광 링 + 떠오르는 빛 입자
    if (cathedralReady && cathedralSourceScene && map) {
      const activeCathIds = new Set();
      const blessOn = Date.now() < Number(state.player?.cathedralBlessingUntil || 0);
      for (const s of (state.structures || [])) {
        if (!s || s.type !== "CATHEDRAL" || !Number.isFinite(s.lat) || !Number.isFinite(s.lng)) continue;
        const sid = s.id || `cath_${s.lat}_${s.lng}`;
        activeCathIds.add(sid);
        let ent = cathedralGroups.get(sid);
        if (!ent) {
          const holder = new THREE.Group();
          const tilt = new THREE.Group();
          tilt.rotation.x = 0.5;
          const spinner = new THREE.Group();
          const model = cathedralSourceScene.clone(true);
          model.scale.setScalar(cathedralNormScale);
          model.position.copy(cathedralNormOffset);
          model.rotation.y = Math.PI; // 쌍둥이 탑 파사드가 화면(남쪽)을 향하도록
          model.traverse((obj) => { if (obj.isMesh) obj.frustumCulled = false; });
          spinner.add(model);

          const halo = new THREE.Mesh(
            new THREE.RingGeometry(0.46, 0.6, 48),
            new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
          );
          halo.rotation.x = -Math.PI / 2;
          halo.position.y = -0.29;

          const moteCount = 16;
          const motePos = new Float32Array(moteCount * 3);
          const moteSeed = new Float32Array(moteCount * 2);
          for (let i = 0; i < moteCount; i++) { moteSeed[i * 2] = Math.random() * Math.PI * 2; moteSeed[i * 2 + 1] = Math.random(); }
          const moteGeo = new THREE.BufferGeometry();
          moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
          const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({ color: 0xfff3c4, size: 2.6, sizeAttenuation: false, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
          motes.userData = { moteSeed, moteCount };
          motes.frustumCulled = false;

          tilt.add(spinner, halo, motes);
          holder.add(tilt);
          scene.add(holder);
          ent = { holder, halo, motes };
          cathedralGroups.set(sid, ent);
        }
        const pt = map.latLngToContainerPoint([s.lat, s.lng]);
        if (!pt || pt.x < -160 || pt.y < -160 || pt.x > w + 160 || pt.y > h + 160) {
          ent.holder.visible = false;
          continue;
        }
        ent.holder.visible = true;
        anyVisible = true;
        const px = 80 * Math.pow(1.1, 2) * mapSync; // 줌 17 크기 기준 지도 동기화
        ent.holder.position.set(pt.x - w / 2, h / 2 - pt.y + 4, 8);
        ent.holder.scale.setScalar(px);
        const pulse = 0.5 + 0.5 * Math.sin(nowSec * 1.6);
        ent.halo.material.opacity = (blessOn ? 0.55 : 0.28) + pulse * 0.18;
        ent.halo.scale.setScalar(1 + pulse * 0.06);
        const { moteSeed, moteCount } = ent.motes.userData;
        const mp = ent.motes.geometry.attributes.position;
        for (let i = 0; i < moteCount; i++) {
          const prog = (moteSeed[i * 2 + 1] + nowSec * 0.12) % 1;
          const a = moteSeed[i * 2] + nowSec * 0.2;
          const r = 0.3 + 0.18 * Math.sin(i * 1.7);
          mp.setXYZ(i, Math.cos(a) * r, -0.25 + prog * 0.95, Math.sin(a) * r);
        }
        mp.needsUpdate = true;
        ent.motes.material.opacity = (blessOn ? 0.95 : 0.6) * (0.7 + 0.3 * pulse);
      }
      for (const [id, ent] of cathedralGroups.entries()) {
        if (!activeCathIds.has(id)) {
          scene.remove(ent.holder);
          cathedralGroups.delete(id);
        }
      }
    }

    // 4.10) 🪨 공성 투석기 (Catapult — drive_animation 바퀴 이동 + shoot_animation 투석 발사!)
    if (catapultReady && catapultSourceScene && map) {
      const activeCatIds = new Set();
      for (const terr of Object.values(state.territories || {})) {
        for (const s of (terr?.structures || [])) {
          if (!s || s.isWreck || s.type !== "CATAPULT") continue;
          if (!Number.isFinite(s.lat) || !Number.isFinite(s.lng)) continue;
          const sid = s.id || `${terr.tileKey}_${s.lat}_${s.lng}`;
          activeCatIds.add(sid);
          let ent = catapultGroups.get(sid);
          if (!ent) {
            const holder = new THREE.Group();
            const tilt = new THREE.Group();
            tilt.rotation.x = 0.50;
            const spinner = new THREE.Group();

            const model = catapultSourceScene.clone(true);
            model.scale.setScalar(catapultNormScale);
            model.position.copy(catapultNormOffset);
            model.traverse((obj) => { if (obj.isMesh) obj.frustumCulled = false; });
            spinner.add(model);

            const mixer = new THREE.AnimationMixer(model);
            const driveClip = catapultClips.find((c) => c.name.includes("drive")) || catapultClips[0] || null;
            const shootClip = catapultClips.find((c) => c.name.includes("shoot")) || catapultClips[1] || null;
            const driveAct = driveClip ? mixer.clipAction(driveClip) : null;
            if (driveAct) {
              driveAct.setLoop(THREE.LoopRepeat, Infinity);
              driveAct.timeScale = 1.6;
            }
            const shootAct = shootClip ? mixer.clipAction(shootClip) : null;
            if (shootAct) {
              shootAct.setLoop(THREE.LoopOnce, 1);
              shootAct.clampWhenFinished = false;
              shootAct.timeScale = 1.5;
            }

            tilt.add(spinner);
            holder.add(tilt);
            scene.add(holder);
            ent = {
              holder, tilt, spinner, mixer, driveAct, shootAct,
              headingRad: 0, lastLat: s.lat, lastLng: s.lng, lastAtkAt: 0, isDriving: false
            };
            catapultGroups.set(sid, ent);
          }

          const pt = map.latLngToContainerPoint([s.lat, s.lng]);
          if (!pt || pt.x < -140 || pt.y < -140 || pt.x > w + 140 || pt.y > h + 140) {
            ent.holder.visible = false;
            continue;
          }
          ent.holder.visible = true;
          anyVisible = true;

          // 이동 감지 → 바퀴 구름 애니메이션(drive) + 진행 방향 회전
          const movedLat = s.lat - ent.lastLat;
          const movedLng = s.lng - ent.lastLng;
          const movedSq = movedLat * movedLat + movedLng * movedLng;
          const moving = movedSq > 1e-11 || s.anim === "walk";
          if (movedSq > 1e-11) {
            const targetH = Math.atan2(movedLng, -movedLat);
            let diff = targetH - ent.headingRad;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            ent.headingRad += diff * 0.25;
          } else if (typeof s.flip === "boolean") {
            const targetH = s.flip ? -Math.PI * 0.5 : Math.PI * 0.5;
            let diff = targetH - ent.headingRad;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            ent.headingRad += diff * 0.12;
          }
          ent.lastLat = s.lat;
          ent.lastLng = s.lng;

          // 발사 감지 → 투석기 팔 발사 애니메이션(shoot)
          const atkStamp = Number(s.lastAtkAt || s.animUntil || 0);
          const isShooting = (s.anim === "attack") || (atkStamp > 0 && atkStamp !== ent.lastAtkAt && (nowMs - atkStamp) < 1200);
          if (isShooting && atkStamp !== ent.lastAtkAt) {
            ent.lastAtkAt = atkStamp;
            if (ent.shootAct) {
              ent.shootAct.reset().setEffectiveWeight(1).play();
            }
          }

          if (ent.driveAct) {
            if (moving && !ent.isDriving) {
              ent.driveAct.reset().play();
              ent.isDriving = true;
            } else if (!moving && ent.isDriving) {
              ent.driveAct.stop();
              ent.isDriving = false;
            }
          }
          ent.mixer.update(dtSec);

          const catPx = (58 * entityZoomScale(zoom));
          ent.holder.position.set(pt.x - w / 2, h / 2 - pt.y + 8, 15);
          ent.holder.scale.setScalar(catPx);
          ent.spinner.rotation.y = ent.headingRad;
        }
      }
      for (const [id, ent] of catapultGroups.entries()) {
        if (!activeCatIds.has(id)) {
          ent.mixer?.stopAllAction?.();
          scene.remove(ent.holder);
          catapultGroups.delete(id);
        }
      }
    }

    // 4.11) 🚂 월드맵 3D BR52 증기기관차 + 오리엔트 특급 객차 편성 (v0.487)
    //  - 실제 미터 기준 크기: 차량 간격(26·22m)과 차체 길이가 맞아 겹치거나 벌어지지 않음 (저줌에서는 최소 크기 보장)
    //  - 굴뚝 증기는 부드러운 연기 뭉치(스프라이트)가 피어올라 진행 반대 방향으로 흩날림 · 정차 중엔 느긋하게 곧게
    //  - 따뜻한 전조등 · 객차 창 불빛 · 바퀴 회전 · 바닥 그림자
    if (br52Ready && br52SourceScene && SkeletonUtils && map) {
      // 메인역 정차 특급열차가 활성화되어 있으면 최우선 표시
      const trState = window.__mwGetMainStationTrainState?.() || window.__mwGetSteamTrainState?.();
      const activeCarIdxs = new Set();
      if (trState && trState.active && Array.isArray(trState.cars)) {
        const fallbackPx = (86 * entityZoomScale(zoom));
        const totalCars = trState.cars.length;
        const moving = !trState.stopped;
        // v0.512: 캐릭터(약 62px)와 비례 맞춘 고정 픽셀 편성 — 줌과 무관하게 기관차 ≈ 캐릭터 3.6배, 객차 ≈ 3배 길이
        //  차량 중심을 선로 위에서 (앞차 절반 + 연결기 틈 + 내 절반) 픽셀만큼 뒤로 놓아 항상 맞붙어 달림
        const TRAIN_CHAR_PX = 62;
        const LOCO_PX = TRAIN_CHAR_PX * 3.6, COACH_PX = TRAIN_CHAR_PX * 3.0, COUPLER_PX = 0;
        const pxLayout = typeof trState.pointAt === "function" && Number.isFinite(trState.leadAlongM);
        let layoutPxPerM = 0, layoutCenterM = trState.leadAlongM, prevHalfPx = 0;
        if (pxLayout) {
          const a0 = trState.pointAt(trState.leadAlongM), a1 = trState.pointAt(trState.leadAlongM - 10);
          const q0 = map.latLngToContainerPoint([a0.lat, a0.lng]), q1 = map.latLngToContainerPoint([a1.lat, a1.lng]);
          layoutPxPerM = q0 && q1 ? Math.hypot(q1.x - q0.x, q1.y - q0.y) / 10 : 0;
        }
        for (const car of trState.cars) {
          if (pxLayout && layoutPxPerM > 0.05) {
            const halfPx = (car.isLoco ? LOCO_PX : COACH_PX) / 2;
            if (car.idx > 0) layoutCenterM -= (prevHalfPx + COUPLER_PX + halfPx) / layoutPxPerM;
            prevHalfPx = halfPx;
            const pc = trState.pointAt(layoutCenterM);
            const pa = trState.pointAt(layoutCenterM + Math.max(0.5, 6 / layoutPxPerM));
            car.lat = pc.lat; car.lng = pc.lng; car.aheadLat = pa.lat; car.aheadLng = pa.lng;
          }
          activeCarIdxs.add(car.idx);
          let ent = trainCarGroups.get(car.idx);
          if (!ent) {
            const holder = new THREE.Group();
            const tilt = new THREE.Group();
            tilt.rotation.x = 0.56;
            const spinner = new THREE.Group();
            // 기울어진 시점에서 남북 방향 차량이 짧아 보이는 원근 축소를 상쇄하는 길이 방향 보정 그룹
            const stretch = new THREE.Group();
            spinner.add(stretch);
            let mixer = null, action = null, puffs = null, coach = null, lampGlow = null, lenUnits = 1;

            if (car.isLoco) {
              const model = SkeletonUtils.clone(br52SourceScene);
              model.scale.setScalar(br52NormScale);
              model.position.copy(br52NormOffset);
              model.traverse((obj) => { if (obj.isSkinnedMesh || obj.isMesh) obj.frustumCulled = false; });
              stretch.add(model);
              try { const bb = new THREE.Box3().setFromObject(model); lenUnits = Math.max(0.2, bb.max.z - bb.min.z); } catch (_) {}

              const sh = createGroundShadow(1.3, 0.3);
              sh.position.y = -0.135;
              stretch.add(sh);

              mixer = new THREE.AnimationMixer(model);
              const clip = br52Clips[0] || null;
              if (clip) {
                action = mixer.clipAction(clip);
                action.setLoop(THREE.LoopRepeat, Infinity);
                action.play();
              }

              // 💨 굴뚝 연기 뭉치 (스프라이트 풀)
              const smokeTex = getCoachTextures().smoke;
              puffs = [];
              for (let i = 0; i < 18; i++) {
                const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0xe7e5e4, transparent: true, opacity: 0, depthWrite: false }));
                sp.frustumCulled = false;
                sp.userData = { age: 99, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s0: 0.1, s1: 0.4, rot: Math.random() * Math.PI };
                spinner.add(sp);
                puffs.push(sp);
              }

              // 🔦 따뜻한 전조등 (발광 + 은은한 빛줄기)
              const glowTex = getCoachTextures().glow;
              lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff1c4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
              lampGlow.scale.set(0.16, 0.16, 1);
              lampGlow.position.copy(br52Headlamp);
              spinner.add(lampGlow);
              const beam = new THREE.Mesh(
                new THREE.ConeGeometry(0.16, 0.6, 16, 1, true),
                new THREE.MeshBasicMaterial({ color: 0xffe9b0, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
              );
              beam.rotation.x = -Math.PI / 2;
              beam.position.set(br52Headlamp.x, br52Headlamp.y - 0.02, br52Headlamp.z + 0.3);
              stretch.add(beam);
            } else {
              coach = createVintageCoachMesh(car.idx, totalCars);
              stretch.add(coach);
              lenUnits = 0.915; // 차체 L(0.9) + 연결 통로 살짝 — 그림자·꼬리등은 제외해 객차끼리 딱 맞붙게
            }

            tilt.add(spinner);
            holder.add(tilt);
            scene.add(holder);
            ent = { holder, tilt, spinner, stretch, lampGlow, lenUnits, k: 1, mixer, action, puffs, coach, isLoco: car.isLoco, emitAcc: 0, headingRad: null };
            trainCarGroups.set(car.idx, ent);
          }

          const pt = map.latLngToContainerPoint([car.lat, car.lng]);
          if (!pt || pt.x < -220 || pt.y < -220 || pt.x > w + 220 || pt.y > h + 220) {
            ent.holder.visible = false;
            continue;
          }
          // v0.553: 거래소 광장 등 대형 오브젝트 그림 안에 들어간 차량은 숨김 (차량별로 하나씩 사라짐)
          if (window.__mwIsOccluded?.(car.lat, car.lng)) { ent.holder.visible = false; continue; }
          ent.holder.visible = true;
          anyVisible = true;

          // 실제 철로 곡선 방향(aheadLat/aheadLng, 4m 앞)으로 차체 정렬 + 미터→픽셀 환산
          const ptAhead = map.latLngToContainerPoint([car.aheadLat, car.aheadLng]);
          let headingRad = 0;
          let pxPerM = 0;
          const aheadPx = ptAhead ? Math.hypot(ptAhead.x - pt.x, ptAhead.y - pt.y) : 0;
          if (aheadPx > 0.2) {
            // v0.515: 기울어진 시점(tilt≈0.56) 보정 — 화면 진행 방향(dx,dy)을 정확히 따르는 3D 회전각
            //  모델 전방 (sin h, cos h) → 화면 (sin h, cos h·sin tilt) 이므로 h = atan2(dx·sin tilt, dy)
            const tiltS = Math.sin(ent.tilt.rotation.x || 0.56);
            headingRad = Math.atan2((ptAhead.x - pt.x) * tiltS, ptAhead.y - pt.y);
            pxPerM = aheadPx / 4;
          } else {
            headingRad = ((90 - (car.angleDeg || 0)) * Math.PI) / 180;
          }
          if (ent.headingRad == null) ent.headingRad = headingRad;
          let dh = headingRad - ent.headingRad;
          while (dh > Math.PI) dh -= Math.PI * 2;
          while (dh < -Math.PI) dh += Math.PI * 2;
          ent.headingRad += dh * Math.min(1, dtSec * 10);

          // 기관차(텐더 포함, 모델 단위=미터) · 객차 ≈ 20.5m — 저줌에서는 최소 크기 보장
          const realScale = pxPerM > 0 ? pxPerM * (car.isLoco ? br52MetersPerUnit : 21 / 0.9) : 0;
          const minScale = fallbackPx * (car.isLoco ? 0.62 : 0.6);
          const fixedScale = (car.isLoco ? LOCO_PX : COACH_PX) / Math.max(0.2, ent.lenUnits || 1);
          ent.holder.position.set(pt.x - w / 2, h / 2 - pt.y + 6, 18 - car.idx * 0.2);
          ent.holder.scale.setScalar(pxLayout && layoutPxPerM > 0.05 ? fixedScale : Math.max(minScale, realScale));
          ent.spinner.rotation.y = ent.headingRad;
          // 원근 축소 보정: 화면에 보이는 차체 길이 = 선로 위 배치 간격 (남북 방향일수록 길이 방향으로 늘림)
          {
            const tiltA = ent.tilt.rotation.x || 0.56;
            const sh = Math.sin(ent.headingRad), ch = Math.cos(ent.headingRad), sa = Math.sin(tiltA);
            const fore = Math.sqrt(sh * sh + ch * ch * sa * sa);
            ent.k = 1 / Math.max(0.35, fore);
            ent.stretch.scale.set(1, 1, ent.k);
            if (ent.lampGlow) ent.lampGlow.position.set(br52Headlamp.x, br52Headlamp.y, br52Headlamp.z * ent.k);
          }

          if (ent.action) ent.action.timeScale = moving ? 1.85 : 0.0;
          ent.mixer?.update(dtSec);

          if (ent.coach && moving) {
            for (const wh of ent.coach.userData.wheels || []) wh.rotation.x += dtSec * 14;
          }
          if (ent.coach) {
            ent.coach.traverse((o) => {
              if (o.userData?.isTailLamp) o.material.opacity = 0.65 + 0.35 * Math.sin(nowSec * 3.2);
            });
          }

          // 💨 연기 뭉치 방출 & 갱신 (진행 중: 빠르게 뿜고 뒤로 흩날림 · 정차: 느긋하게 곧게)
          if (ent.puffs) {
            ent.emitAcc += dtSec * (moving ? 9 : 2.2);
            while (ent.emitAcc >= 1) {
              ent.emitAcc -= 1;
              const p = ent.puffs.find((s) => s.userData.age >= s.userData.life);
              if (!p) break;
              const u = p.userData;
              u.age = 0;
              u.life = moving ? 1.3 + Math.random() * 0.6 : 2.4 + Math.random() * 1.0;
              u.x = br52Chimney.x + (Math.random() - 0.5) * 0.02;
              u.y = br52Chimney.y;
              u.z = br52Chimney.z;
              u.vx = (Math.random() - 0.5) * 0.06;
              u.vy = moving ? 0.32 + Math.random() * 0.12 : 0.16 + Math.random() * 0.06;
              u.vz = moving ? -(0.55 + Math.random() * 0.3) : (Math.random() - 0.5) * 0.03;
              u.s0 = 0.08 + Math.random() * 0.03;
              u.s1 = moving ? 0.42 + Math.random() * 0.2 : 0.3 + Math.random() * 0.12;
              u.rot = Math.random() * Math.PI * 2;
            }
            for (const p of ent.puffs) {
              const u = p.userData;
              if (u.age >= u.life) { p.material.opacity = 0; continue; }
              u.age += dtSec;
              const f = Math.min(1, u.age / u.life);
              u.vy *= Math.pow(0.6, dtSec);
              u.vz *= Math.pow(0.7, dtSec);
              u.x += u.vx * dtSec; u.y += u.vy * dtSec; u.z += u.vz * dtSec;
              p.position.set(u.x, u.y, u.z * (ent.k || 1));
              const s = u.s0 + (u.s1 - u.s0) * (1 - Math.pow(1 - f, 2));
              p.scale.set(s, s, 1);
              p.material.rotation = u.rot + f * 0.8;
              p.material.opacity = Math.min(1, f * 6) * (1 - f) * 0.85;
              p.material.color.setRGB(0.93 - f * 0.12, 0.92 - f * 0.12, 0.9 - f * 0.12);
            }
          }
        }
      }
      for (const [idx, ent] of trainCarGroups.entries()) {
        if (!activeCarIdxs.has(idx)) {
          ent.mixer?.stopAllAction?.();
          scene.remove(ent.holder);
          trainCarGroups.delete(idx);
        }
      }
    }

    // 4.12) 🌋 T5 용암 유령 (Lava Monster — Mixamo 72채널 골격 애니메이션 + 용암 분출 충격파)
    if (lavaReady && lavaSourceScene && SkeletonUtils && map) {
      const activeLavaIds = new Set();
      for (const m of (state.monsters || [])) {
        if (!m || m.dead || m.tplKey !== "bugbear") continue;
        activeLavaIds.add(m.id);
        let ent = lavaGroups.get(m.id);
        if (!ent) {
          const holder = new THREE.Group();
          const tilt = new THREE.Group();
          tilt.rotation.x = 0.42;
          const spinner = new THREE.Group();

          const model = SkeletonUtils.clone(lavaSourceScene);
          model.scale.setScalar(lavaNormScale);
          model.position.copy(lavaNormOffset);
          model.traverse((obj) => {
            if (obj.isSkinnedMesh || obj.isMesh) {
              obj.frustumCulled = false;
            }
          });
          spinner.add(model);

          const mixer = new THREE.AnimationMixer(model);
          const clip = lavaClips[0] || null;
          let action = null;
          if (clip) {
            action = mixer.clipAction(clip);
            action.setLoop(THREE.LoopRepeat, Infinity);
            action.timeScale = 0.75;
            action.play();
          }

          const auraGeo = new THREE.RingGeometry(0.24, 0.38, 28);
          const auraMat = new THREE.MeshBasicMaterial({
            color: 0xf97316, transparent: true, opacity: 0.50, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
          });
          const aura = new THREE.Mesh(auraGeo, auraMat);
          aura.rotation.x = -Math.PI / 2;
          aura.position.y = -0.34;

          const burstGeo = new THREE.RingGeometry(0.16, 0.34, 28);
          const burstMat = new THREE.MeshBasicMaterial({
            color: 0xfef08a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
          });
          const burstRing = new THREE.Mesh(burstGeo, burstMat);
          burstRing.rotation.x = -Math.PI / 2;
          burstRing.position.y = -0.30;

          tilt.add(spinner, aura, burstRing);
          holder.add(tilt);
          scene.add(holder);
          ent = { holder, tilt, spinner, aura, burstRing, mixer, action, headingRad: 0, lastAtkUntil: 0, atkStartAt: 0 };
          lavaGroups.set(m.id, ent);
        }

        const pt = map.latLngToContainerPoint([m.lat, m.lng]);
        if (!pt || pt.x < -140 || pt.y < -140 || pt.x > w + 140 || pt.y > h + 140) {
          ent.holder.visible = false;
          continue;
        }
        ent.holder.visible = true;
        anyVisible = true;

        const isAtk = m.anim === "attack" && nowMs < (m.animUntil || 0);
        const isHit = m.anim === "hit" && nowMs < (m.animUntil || 0);
        const isWalk = m.anim === "walk";
        if (isAtk && m.animUntil !== ent.lastAtkUntil) {
          ent.lastAtkUntil = m.animUntil;
          ent.atkStartAt = nowMs;
        }

        if (ent.action) {
          ent.action.timeScale = isAtk ? 2.1 : (isWalk ? 1.35 : 0.75);
        }
        ent.mixer?.update(dtSec);

        let atkProg = 0;
        let dashX = 0, dashY = 0;
        if (isAtk) {
          const dur = Math.max(260, (m.animUntil || nowMs + 420) - ent.atkStartAt);
          atkProg = Math.max(0, Math.min(1, (nowMs - ent.atkStartAt) / dur));
          const lunge = Math.sin(atkProg * Math.PI);
          if (shipPt) {
            const dx = shipPt.x - pt.x;
            const dy = shipPt.y - pt.y;
            const len = Math.hypot(dx, dy) || 1;
            dashX = (dx / len) * lunge * 14;
            dashY = -(dy / len) * lunge * 14;
          }
        }

        const hitShake = isHit ? Math.sin(nowSec * 48) * 4 : 0;
        // T5 용암 유령: 유저 캐릭터(42~58px) 비율에 맞춘 50px 기준 스케일
        const monPx = (50 * entityZoomScale(zoom));

        if (shipPt && (m.aggro || isAtk)) {
          const targetH = Math.atan2(shipPt.x - pt.x, shipPt.y - pt.y);
          let diff = targetH - ent.headingRad;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          ent.headingRad += diff * 0.20;
        } else {
          ent.headingRad = m.flip ? -Math.PI * 0.35 : Math.PI * 0.35;
        }

        ent.holder.position.set(pt.x - w / 2 + dashX + hitShake, h / 2 - pt.y + 6 + dashY, 16);
        ent.holder.scale.setScalar(monPx * (isAtk ? 1.08 : 1.0));
        ent.spinner.rotation.y = ent.headingRad;
        ent.tilt.rotation.x = isWalk ? 0.45 : 0.42;
        ent.aura.scale.setScalar(1 + Math.sin(nowSec * 4.4) * 0.14 + (isAtk ? 0.28 : 0));

        if (isAtk) {
          ent.burstRing.material.opacity = Math.max(0, 0.90 * (1 - atkProg));
          ent.burstRing.scale.setScalar(1 + atkProg * 1.9);
        } else {
          ent.burstRing.material.opacity = 0;
        }
      }
      for (const [id, ent] of lavaGroups.entries()) {
        if (!activeLavaIds.has(id)) {
          ent.mixer?.stopAllAction?.();
          scene.remove(ent.holder);
          lavaGroups.delete(id);
        }
      }
    }

    // 4.13) ✨ T15 광휘의 수호자 (Light Monster — 제자리 고정형 필드 수호자 · 1592채널 Motion + 성광 충격파)
    if (lightReady && lightSourceScene && SkeletonUtils && map) {
      const activeLightIds = new Set();
      for (const m of (state.monsters || [])) {
        if (!m || m.dead || m.tplKey !== "light_monster") continue;
        activeLightIds.add(m.id);
        let ent = lightGroups.get(m.id);
        if (!ent) {
          const holder = new THREE.Group();
          const tilt = new THREE.Group();
          tilt.rotation.x = 0.42;
          const spinner = new THREE.Group();

          const model = SkeletonUtils.clone(lightSourceScene);
          model.scale.setScalar(lightNormScale);
          model.position.copy(lightNormOffset);
          model.traverse((obj) => {
            if (obj.isSkinnedMesh || obj.isMesh) {
              obj.frustumCulled = false;
            }
          });
          spinner.add(model);

          const mixer = new THREE.AnimationMixer(model);
          const clip = lightClips[0] || null;
          let action = null;
          if (clip) {
            action = mixer.clipAction(clip);
            action.setLoop(THREE.LoopRepeat, Infinity);
            action.timeScale = 0.9;
            action.play();
          }

          // 황금·백광 성스러운 고정 제단 오라 링
          const auraGeo = new THREE.RingGeometry(0.30, 0.46, 36);
          const auraMat = new THREE.MeshBasicMaterial({
            color: 0xfef08a, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
          });
          const aura = new THREE.Mesh(auraGeo, auraMat);
          aura.rotation.x = -Math.PI / 2;
          aura.position.y = -0.34;

          // ✨ 성광 원거리 폭발 링
          const burstGeo = new THREE.RingGeometry(0.20, 0.44, 32);
          const burstMat = new THREE.MeshBasicMaterial({
            color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
          });
          const burstRing = new THREE.Mesh(burstGeo, burstMat);
          burstRing.rotation.x = -Math.PI / 2;
          burstRing.position.y = -0.28;

          tilt.add(spinner, aura, burstRing);
          holder.add(tilt);
          scene.add(holder);
          ent = { holder, tilt, spinner, aura, burstRing, mixer, action, headingRad: 0, lastAtkUntil: 0, atkStartAt: 0 };
          lightGroups.set(m.id, ent);
        }

        const pt = map.latLngToContainerPoint([m.lat, m.lng]);
        if (!pt || pt.x < -160 || pt.y < -160 || pt.x > w + 160 || pt.y > h + 160) {
          ent.holder.visible = false;
          continue;
        }
        ent.holder.visible = true;
        anyVisible = true;

        const isAtk = m.anim === "attack" && nowMs < (m.animUntil || 0);
        const isHit = m.anim === "hit" && nowMs < (m.animUntil || 0);
        if (isAtk && m.animUntil !== ent.lastAtkUntil) {
          ent.lastAtkUntil = m.animUntil;
          ent.atkStartAt = nowMs;
        }

        if (ent.action) {
          ent.action.timeScale = isAtk ? 1.95 : 0.9;
        }
        ent.mixer?.update(dtSec);

        let atkProg = 0;
        if (isAtk) {
          const dur = Math.max(260, (m.animUntil || nowMs + 450) - ent.atkStartAt);
          atkProg = Math.max(0, Math.min(1, (nowMs - ent.atkStartAt) / dur));
        }

        const hoverY = Math.sin(nowSec * 2.4 + (m.lat * 1000)) * 4.0;
        const hitShake = isHit ? Math.sin(nowSec * 48) * 3.5 : 0;
        // T15 고정 수호자: 위엄 있는 66px 기준 스케일 (줌 연동)
        const monPx = (66 * entityZoomScale(zoom));

        if (shipPt && (m.aggro || isAtk)) {
          const targetH = Math.atan2(shipPt.x - pt.x, shipPt.y - pt.y);
          let diff = targetH - ent.headingRad;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          ent.headingRad += diff * 0.16;
        } else {
          ent.headingRad += 0.005;
        }

        ent.holder.position.set(pt.x - w / 2 + hitShake, h / 2 - pt.y + 12 + hoverY, 17);
        ent.holder.scale.setScalar(monPx * (isAtk ? 1.12 : 1.0));
        ent.spinner.rotation.y = ent.headingRad;
        ent.aura.scale.setScalar(1 + Math.sin(nowSec * 3.8) * 0.14 + (isAtk ? 0.35 : 0));

        if (isAtk) {
          ent.burstRing.material.opacity = Math.max(0, 0.95 * (1 - atkProg));
          ent.burstRing.scale.setScalar(1 + atkProg * 2.3);
        } else {
          ent.burstRing.material.opacity = 0;
        }
      }
      for (const [id, ent] of lightGroups.entries()) {
        if (!activeLightIds.has(id)) {
          ent.mixer?.stopAllAction?.();
          scene.remove(ent.holder);
          lightGroups.delete(id);
        }
      }
    }

    // 4.13b) 🦅 T14 폭풍발톱 알코노스트 (Alkonost Claw by Vasian-Digital3D · CC-BY-4.0 · 398KB · 153채널 날갯짓·발톱 강습)
    //  - 공중에 떠서 날갯짓하며 추격, 공격 시 클립을 빠르게 재생하며 급강하 발톱 강습 + 푸른 폭풍 링
    //  - 진행 방향(추격 중엔 플레이어 방향)으로 몸을 돌림 · 지면 그림자로 고도감 표현
    if (alkReady && alkSourceScene && SkeletonUtils && map) {
      const activeAlkIds = new Set();
      for (const m of (state.monsters || [])) {
        if (!m || m.dead || m.tplKey !== "alkonost") continue;
        activeAlkIds.add(m.id);
        let ent = alkGroups.get(m.id);
        if (!ent) {
          const holder = new THREE.Group();
          const tilt = new THREE.Group();
          tilt.rotation.x = 0.42;
          const spinner = new THREE.Group();
          const model = SkeletonUtils.clone(alkSourceScene);
          model.scale.setScalar(alkNormScale);
          model.position.copy(alkNormOffset);
          model.traverse((obj) => {
            if (obj.isSkinnedMesh || obj.isMesh) obj.frustumCulled = false;
          });
          spinner.add(model);

          const mixer = new THREE.AnimationMixer(model);
          const clip = alkClips[0] || null;
          let action = null;
          if (clip) {
            action = mixer.clipAction(clip);
            action.setLoop(THREE.LoopRepeat, Infinity);
            action.timeScale = 0.55;
            action.play();
            action.time = Math.random() * clip.duration;
          }

          const shadow = new THREE.Mesh(
            new THREE.CircleGeometry(0.24, 24),
            new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false })
          );
          shadow.rotation.x = -Math.PI / 2;
          shadow.position.y = -0.36;

          const slashRing = new THREE.Mesh(
            new THREE.RingGeometry(0.18, 0.34, 32),
            new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
          );
          slashRing.rotation.x = -Math.PI / 2;
          slashRing.position.y = -0.34;

          tilt.add(shadow, slashRing, spinner);
          holder.add(tilt);
          scene.add(holder);
          ent = { holder, tilt, spinner, shadow, slashRing, mixer, action, clip, headingRad: 0, lastAtkUntil: 0, atkStartAt: 0, lastPt: null };
          alkGroups.set(m.id, ent);
        }

        const pt = map.latLngToContainerPoint([m.lat, m.lng]);
        if (!pt || pt.x < -160 || pt.y < -160 || pt.x > w + 160 || pt.y > h + 160) {
          ent.holder.visible = false;
          ent.lastPt = null;
          continue;
        }
        ent.holder.visible = true;
        anyVisible = true;

        const isAtk = m.anim === "attack" && nowMs < (m.animUntil || 0);
        const isHit = m.anim === "hit" && nowMs < (m.animUntil || 0);
        if (isAtk && m.animUntil !== ent.lastAtkUntil) {
          ent.lastAtkUntil = m.animUntil;
          ent.atkStartAt = nowMs;
          if (ent.action && ent.clip) ent.action.time = ent.clip.duration * 0.1;
        }
        if (ent.action) ent.action.timeScale = isAtk ? 2.6 : (m.anim === "walk" ? 0.85 : 0.55);
        ent.mixer?.update(dtSec);

        let atkProg = 0;
        if (isAtk) {
          const dur = Math.max(260, (m.animUntil || nowMs + 450) - ent.atkStartAt);
          atkProg = Math.max(0, Math.min(1, (nowMs - ent.atkStartAt) / dur));
        }

        let wantH = null;
        if (shipPt && (m.aggro || isAtk)) {
          wantH = Math.atan2(shipPt.x - pt.x, shipPt.y - pt.y);
        } else if (ent.lastPt) {
          const dx = pt.x - ent.lastPt.x, dy = pt.y - ent.lastPt.y;
          if (dx * dx + dy * dy > 0.25) wantH = Math.atan2(dx, dy);
        }
        ent.lastPt = { x: pt.x, y: pt.y };
        if (wantH != null) {
          let diff = wantH - ent.headingRad;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          ent.headingRad += diff * 0.14;
        }

        const hoverY = 10 + Math.sin(nowSec * 3.1 + (m.lat * 1000)) * 4.5;
        const dive = isAtk ? Math.sin(atkProg * Math.PI) * 8 : 0;
        const alt = hoverY - dive;
        const hitShake = isHit ? Math.sin(nowSec * 48) * 3.5 : 0;
        const monPx = (72 * entityZoomScale(zoom));

        ent.holder.position.set(pt.x - w / 2 + hitShake, h / 2 - pt.y + 12 + alt, 17);
        ent.holder.scale.setScalar(monPx * (isAtk ? 1.08 : 1.0));
        ent.spinner.rotation.y = ent.headingRad;
        ent.shadow.position.y = -0.36 - alt / monPx;
        ent.shadow.scale.setScalar(Math.max(0.55, 1 - alt / 40));
        if (isAtk) {
          ent.slashRing.position.y = -0.34 - alt / monPx;
          ent.slashRing.material.opacity = Math.max(0, 0.9 * Math.sin(atkProg * Math.PI));
          ent.slashRing.scale.setScalar(1 + atkProg * 2.1);
        } else {
          ent.slashRing.material.opacity = 0;
        }
      }
      for (const [id, ent] of alkGroups.entries()) {
        if (!activeAlkIds.has(id)) {
          ent.mixer?.stopAllAction?.();
          scene.remove(ent.holder);
          alkGroups.delete(id);
        }
      }
    }

    // 4.14) 🪼 심연 해파리 (Stalked Jellyfish — 바다에 2/3 이상(72%) 잠긴 채 상단만 일렁이는 3D 수면 클리핑!)
    if (jellyReady && jellySourceScene && SkeletonUtils && map) {
      const mobs = oceanVoyageApi?.getActiveSeaMobs?.() || [];
      const activeJellyIds = new Set();
      for (const m of mobs) {
        if (m.species !== "abyss_jelly" || m.dead) continue;
        activeJellyIds.add(m.id);
        let ent = jellyGroups.get(m.id);
        if (!ent) {
          const holder = new THREE.Group();
          const tilt = new THREE.Group();
          tilt.rotation.x = 0.52;
          const spinner = new THREE.Group();

          const model = SkeletonUtils.clone(jellySourceScene);
          model.scale.setScalar(jellyNormScale);
          model.position.copy(jellyNormOffset);

          const clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
          model.traverse((obj) => {
            if (obj.isSkinnedMesh || obj.isMesh) {
              obj.frustumCulled = false;
              if (obj.material) {
                const setupMat = (mat) => {
                  const cm = mat.clone();
                  cm.clippingPlanes = [clipPlane];
                  cm.clipShadows = true;
                  if (cm.emissive) {
                    cm.emissive = new THREE.Color(0x8b5cf6);
                    cm.emissiveIntensity = 0.32;
                  }
                  return cm;
                };
                obj.material = Array.isArray(obj.material) ? obj.material.map(setupMat) : setupMat(obj.material);
              }
            }
          });
          spinner.add(model);

          const mixer = new THREE.AnimationMixer(model);
          const clip = jellyClips[0] || null;
          let action = null;
          if (clip) {
            action = mixer.clipAction(clip);
            action.setLoop(THREE.LoopRepeat, Infinity);
            action.timeScale = 0.9;
            action.play();
          }

          const ringGeo = new THREE.RingGeometry(0.24, 0.42, 32);
          const ringMat = new THREE.MeshBasicMaterial({
            color: 0xa78bfa, transparent: true, opacity: 0.46, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
          });
          const rippleRing = new THREE.Mesh(ringGeo, ringMat);
          rippleRing.rotation.x = -Math.PI / 2;
          rippleRing.position.y = 0.0;

          tilt.add(spinner, rippleRing);
          holder.add(tilt);
          scene.add(holder);
          ent = { holder, tilt, spinner, clipPlane, rippleRing, mixer, action, emerge: 0, phase: Math.random() * 6.28 };
          jellyGroups.set(m.id, ent);
        }

        const pt = map.latLngToContainerPoint([m.lat, m.lng]);
        if (!pt || pt.x < -160 || pt.y < -160 || pt.x > w + 160 || pt.y > h + 160) {
          ent.holder.visible = false;
          continue;
        }
        ent.holder.visible = true;
        anyVisible = true;

        const isFighting = Boolean(m.aggro);
        ent.emerge += ((isFighting ? 1.0 : 0.0) - ent.emerge) * 0.08;
        if (ent.action) {
          ent.action.timeScale = isFighting ? 1.7 : 0.9;
        }
        ent.mixer?.update(dtSec);

        const mobPx = pxSize * (m.tier >= 13 ? 1.18 : 1.05);
        const baseScreenY = h / 2 - pt.y;
        const bob = Math.sin(nowSec * 2.0 + ent.phase) * 2.5;
        const holderZ = 14;
        const tiltX = 0.52;

        ent.holder.position.set(pt.x - w / 2, baseScreenY + bob, holderZ);
        ent.holder.scale.setScalar(mobPx);
        ent.spinner.rotation.y += isFighting ? 0.018 : 0.006;

        // 🌊 바다에 2/3 이상(72%) 잠수: 상단 갓(약 28%)만 수면 위로 신비롭게 노출, 교전 시에도 절반 이상 잠수 유지!
        ent.spinner.position.y = -jellyNormHeight * (0.72 - ent.emerge * 0.16);

        const ny = Math.cos(tiltX);
        const nz = Math.sin(tiltX);
        ent.clipPlane.normal.set(0, ny, nz);
        ent.clipPlane.constant = -(ny * (baseScreenY + bob) + nz * holderZ);

        const rp = 1 + Math.sin(nowSec * (isFighting ? 4.5 : 2.2) + ent.phase) * 0.16;
        ent.rippleRing.scale.setScalar((0.75 + ent.emerge * 0.25) * rp);
        ent.rippleRing.material.opacity = 0.36 + ent.emerge * 0.24;
      }
      for (const [id, ent] of jellyGroups.entries()) {
        if (!activeJellyIds.has(id)) {
          ent.mixer?.stopAllAction?.();
          scene.remove(ent.holder);
          jellyGroups.delete(id);
        }
      }
    }

    // 4.15) ⚔️ T3 놀 추적자 (knight strangled — Mixamo 90채널 골격 애니메이션)
    if (gnollReady && gnollSourceScene && SkeletonUtils && map) {
      const activeGnollIds = new Set();
      for (const m of (state.monsters || [])) {
        if (!m || m.dead || m.tplKey !== "gnoll") continue;
        activeGnollIds.add(m.id);
        let ent = gnollGroups.get(m.id);
        if (!ent) {
          const holder = new THREE.Group();
          const tilt = new THREE.Group();
          tilt.rotation.x = 0.42;
          const spinner = new THREE.Group();

          const model = SkeletonUtils.clone(gnollSourceScene);
          model.scale.setScalar(gnollNormScale);
          model.position.copy(gnollNormOffset);
          model.traverse((obj) => {
            if (obj.isSkinnedMesh || obj.isMesh) {
              obj.frustumCulled = false;
            }
          });
          spinner.add(model);

          const mixer = new THREE.AnimationMixer(model);
          const clip = gnollClips[0] || null;
          let action = null;
          if (clip) {
            action = mixer.clipAction(clip);
            action.setLoop(THREE.LoopRepeat, Infinity);
            action.timeScale = 0.75;
            action.play();
          }

          const auraGeo = new THREE.RingGeometry(0.22, 0.34, 24);
          const auraMat = new THREE.MeshBasicMaterial({
            color: 0x94a3b8, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false
          });
          const aura = new THREE.Mesh(auraGeo, auraMat);
          aura.rotation.x = -Math.PI / 2;
          aura.position.y = -0.34;

          const burstGeo = new THREE.RingGeometry(0.16, 0.32, 24);
          const burstMat = new THREE.MeshBasicMaterial({
            color: 0xf87171, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
          });
          const burstRing = new THREE.Mesh(burstGeo, burstMat);
          burstRing.rotation.x = -Math.PI / 2;
          burstRing.position.y = -0.30;

          tilt.add(spinner, aura, burstRing);
          holder.add(tilt);
          scene.add(holder);
          ent = { holder, tilt, spinner, aura, burstRing, mixer, action, headingRad: 0, lastAtkUntil: 0, atkStartAt: 0 };
          gnollGroups.set(m.id, ent);
        }

        const pt = map.latLngToContainerPoint([m.lat, m.lng]);
        if (!pt || pt.x < -140 || pt.y < -140 || pt.x > w + 140 || pt.y > h + 140) {
          ent.holder.visible = false;
          continue;
        }
        ent.holder.visible = true;
        anyVisible = true;

        const isAtk = m.anim === "attack" && nowMs < (m.animUntil || 0);
        const isHit = m.anim === "hit" && nowMs < (m.animUntil || 0);
        const isWalk = m.anim === "walk";
        if (isAtk && m.animUntil !== ent.lastAtkUntil) {
          ent.lastAtkUntil = m.animUntil;
          ent.atkStartAt = nowMs;
        }

        if (ent.action) {
          ent.action.timeScale = isAtk ? 2.0 : (isWalk ? 1.35 : 0.75);
        }
        ent.mixer?.update(dtSec);

        let atkProg = 0;
        let dashX = 0, dashY = 0;
        if (isAtk) {
          const dur = Math.max(260, (m.animUntil || nowMs + 420) - ent.atkStartAt);
          atkProg = Math.max(0, Math.min(1, (nowMs - ent.atkStartAt) / dur));
          const lunge = Math.sin(atkProg * Math.PI);
          if (shipPt) {
            const dx = shipPt.x - pt.x;
            const dy = shipPt.y - pt.y;
            const len = Math.hypot(dx, dy) || 1;
            dashX = (dx / len) * lunge * 14;
            dashY = -(dy / len) * lunge * 14;
          }
        }

        const hitShake = isHit ? Math.sin(nowSec * 48) * 4 : 0;
        // T3 놀 추적자: 유저 캐릭터(42~58px) 비율에 맞춘 46px 기준 스케일
        const monPx = (46 * entityZoomScale(zoom));

        if (shipPt && (m.aggro || isAtk)) {
          const targetH = Math.atan2(shipPt.x - pt.x, shipPt.y - pt.y);
          let diff = targetH - ent.headingRad;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          ent.headingRad += diff * 0.20;
        } else {
          ent.headingRad = m.flip ? -Math.PI * 0.35 : Math.PI * 0.35;
        }

        ent.holder.position.set(pt.x - w / 2 + dashX + hitShake, h / 2 - pt.y + 6 + dashY, 16);
        ent.holder.scale.setScalar(monPx * (isAtk ? 1.08 : 1.0));
        ent.spinner.rotation.y = ent.headingRad;
        ent.tilt.rotation.x = isWalk ? 0.45 : 0.42;

        if (isAtk) {
          ent.burstRing.material.opacity = Math.max(0, 0.85 * (1 - atkProg));
          ent.burstRing.scale.setScalar(1 + atkProg * 1.8);
        } else {
          ent.burstRing.material.opacity = 0;
        }
      }
      for (const [id, ent] of gnollGroups.entries()) {
        if (!activeGnollIds.has(id)) {
          ent.mixer?.stopAllAction?.();
          scene.remove(ent.holder);
          gnollGroups.delete(id);
        }
      }
    }

    // 4.16) ❄️ 겨울 기후대(|lat| >= 33°) 3D 빙결 몬스터 5종 (frostbear / ice_golem / ice_elemental / icy_dragon / ice_king)
    if (sharedGltfLoader && SkeletonUtils && map) {
      const activeIceIds = new Set();
      for (const m of (state.monsters || [])) {
        if (!m || m.dead) continue;
        const spec = ICE_FIELD_3D_SPECS[m.tplKey];
        if (!spec) continue;
        activeIceIds.add(m.id);

        let mod = iceFieldModels.get(m.tplKey);
        if (!mod) {
          mod = { status: "loading" };
          iceFieldModels.set(m.tplKey, mod);
          const kKey = m.tplKey;
          sharedGltfLoader.load(spec.url, (gltf) => {
            const root = gltf.scene;
            root.updateMatrixWorld(true);
            let box = new THREE.Box3().setFromObject(root);
            // v0.556: 바인드 포즈가 누워 있는 모델(스케치팹 Z-up 스킨)은 대기 클립 자세(스키닝 반영)로 크기·발 위치 측정
            const fitClip = spec.poseFit ? ((gltf.animations || []).find((c) => c.name === "idle") || (gltf.animations || [])[0]) : null;
            if (fitClip) {
              const tmp = new THREE.AnimationMixer(root);
              tmp.clipAction(fitClip).play();
              tmp.setTime(0);
              root.updateMatrixWorld(true);
              box = new THREE.Box3();
              root.traverse((o) => {
                // v0.557: 몸만 재기 (키보다 높이 세운 무기 제외) → 유저 캐릭터와 같은 키 기준
                if (spec.fitExclude && o.isMesh && spec.fitExclude.test(String(o.material?.name || ""))) return;
                if (o.isSkinnedMesh) { o.computeBoundingBox(); box.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld)); }
                else if (o.isMesh) box.expandByObject(o);
              });
              tmp.stopAllAction(); tmp.uncacheRoot(root);
            }
            const size = new THREE.Vector3();
            const center = new THREE.Vector3();
            box.getSize(size);
            box.getCenter(center);
            const maxDim = spec.poseFit ? Math.max(size.y, 0.001) : Math.max(size.x, size.y, size.z, 0.001);
            const sc = 1.08 / maxDim;
            mod.scene = root;
            mod.clips = gltf.animations || [];
            mod.scale = sc;
            // v0.557: poseFit 모델은 발을 기준점에 (아래로 0.34 내리면 다리·망토가 이름표를 가림)
            mod.offset = new THREE.Vector3(-center.x * sc, -box.min.y * sc - (spec.poseFit ? 0 : 0.34), -center.z * sc);
            mod.status = "ready";
            startRenderLoop();
          }, undefined, (e) => { mod.status = "failed"; console.warn(`[model-3d-layer] ${kKey} load failed:`, e); });
        }
        if (mod.status !== "ready" || !mod.scene) continue;

        let ent = iceFieldGroups.get(m.id);
        if (!ent) {
          const holder = new THREE.Group();
          const tilt = new THREE.Group();
          tilt.rotation.x = 0.42;
          const spinner = new THREE.Group();

          const model = SkeletonUtils.clone(mod.scene);
          model.scale.setScalar(mod.scale);
          model.position.copy(mod.offset);
          model.traverse((obj) => {
            if (obj.isSkinnedMesh || obj.isMesh) obj.frustumCulled = false;
          });
          spinner.add(model);

          const mixer = new THREE.AnimationMixer(model);
          const clip = mod.clips.find((c) => c.name === "idle") || mod.clips[0] || null;
          let action = null, atkAction = null;
          const atkClipObj = spec.atkClip ? mod.clips.find((c) => c.name === spec.atkClip) : null;
          if (atkClipObj) {
            atkAction = mixer.clipAction(atkClipObj);
            atkAction.setLoop(THREE.LoopOnce, 1);
            atkAction.clampWhenFinished = true;
            atkAction.play();
            atkAction.paused = true;
            atkAction.setEffectiveWeight(0);
          }
          if (clip) {
            action = mixer.clipAction(clip);
            action.setLoop(THREE.LoopRepeat, Infinity);
            action.timeScale = 0.85;
            action.play();
          }

          const aura = new THREE.Mesh(
            new THREE.RingGeometry(0.24, 0.38, 24),
            new THREE.MeshBasicMaterial({ color: spec.aura, transparent: true, opacity: 0.48, side: THREE.DoubleSide, depthWrite: false })
          );
          aura.rotation.x = -Math.PI / 2;
          aura.position.y = spec.poseFit ? 0.01 : -0.34;

          const burstRing = new THREE.Mesh(
            new THREE.RingGeometry(0.18, 0.36, 24),
            new THREE.MeshBasicMaterial({ color: spec.burst, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
          );
          burstRing.rotation.x = -Math.PI / 2;
          burstRing.position.y = spec.poseFit ? 0.04 : -0.30;

          tilt.add(spinner, aura, burstRing);
          holder.add(tilt);
          scene.add(holder);
          // 합성 공격용 뼈 (이름 끝 _숫자 무시)
          const strikeBones = (spec.strike || []).map((st) => {
            let b = null;
            model.traverse((o) => { if (!b && o.isBone && o.name.replace(/[:_]\d+$/, "").replace(":", "") === st.bone) b = o; });
            return b ? { st, b, rest: b.rotation.clone() } : null;
          }).filter(Boolean);
          ent = { holder, tilt, spinner, aura, burstRing, mixer, action, atkAction, headingRad: 0, lastAtkUntil: 0, atkStartAt: 0, strikeBones };
          iceFieldGroups.set(m.id, ent);
        }

        const pt = map.latLngToContainerPoint([m.lat, m.lng]);
        if (!pt || pt.x < -160 || pt.y < -160 || pt.x > w + 160 || pt.y > h + 160) {
          ent.holder.visible = false;
          continue;
        }
        ent.holder.visible = true;
        anyVisible = true;

        const isAtk = m.anim === "attack" && nowMs < (m.animUntil || 0);
        const isHit = m.anim === "hit" && nowMs < (m.animUntil || 0);
        const isWalk = m.anim === "walk";
        if (isAtk && m.animUntil !== ent.lastAtkUntil) {
          ent.lastAtkUntil = m.animUntil;
          ent.atkStartAt = nowMs;
        }
        // 합성 공격이 있는 모델은 원본 루프를 빨리 돌리지 않음 (타격 순간과 어긋남)
        if (ent.action) ent.action.timeScale = ent.atkAction ? (isWalk ? 1.25 : 1) : isAtk ? (ent.strikeBones?.length ? 0.85 : 1.95) : (isWalk ? 1.35 : 0.85);
        if (ent.atkAction) {
          // v0.556: 공격 클립을 진행도에 맞춰 직접 재생 (앞 10% 섞여 들어가고 끝 15% 대기로 복귀)
          const ap = isAtk ? Math.max(0, Math.min(1, (nowMs - ent.atkStartAt) / Math.max(260, (m.animUntil || nowMs + 420) - ent.atkStartAt))) : 0;
          const e2 = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
          const aw = !isAtk ? 0 : ap < 0.1 ? e2(ap / 0.1) : ap > 0.85 ? 1 - e2((ap - 0.85) / 0.15) : 1;
          ent.atkAction.time = ap * ent.atkAction.getClip().duration;
          ent.atkAction.setEffectiveWeight(aw);
          if (ent.action) ent.action.setEffectiveWeight(1 - aw);
        }
        ent.mixer?.update(dtSec);

        let atkProg = 0, dashX = 0, dashY = 0;
        if (isAtk) {
          const dur = Math.max(260, (m.animUntil || nowMs + 420) - ent.atkStartAt);
          atkProg = Math.max(0, Math.min(1, (nowMs - ent.atkStartAt) / dur));
          const lunge = Math.sin(atkProg * Math.PI);
          if (shipPt) {
            const dx = shipPt.x - pt.x, dy = shipPt.y - pt.y;
            const len = Math.hypot(dx, dy) || 1;
            dashX = (dx / len) * lunge * 16;
            dashY = -(dy / len) * lunge * 16;
          }
        }

        if (ent.strikeBones?.length) {
          // 공격 동안 클립 자세 → 고정 공격 자세로 섞기: 예비(0~0.42) → 타격(0.42~0.6) → 회복
          const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
          const curve = (p, wd, ht) => p < 0.42 ? wd * ease(p / 0.42)
            : p < 0.6 ? wd + (ht - wd) * (1 - Math.pow(1 - (p - 0.42) / 0.18, 2))
            : ht * (1 - ease((p - 0.6) / 0.4));
          const wgt = !isAtk ? 0 : atkProg < 0.12 ? ease(atkProg / 0.12) : atkProg > 0.8 ? 1 - ease((atkProg - 0.8) / 0.2) : 1;
          if (wgt > 0) {
            for (const { st, b, rest } of ent.strikeBones) {
              for (const ax of ["x", "y", "z"]) {
                const target = rest[ax] + (ax === st.axis ? curve(atkProg, st.wind, st.hit) : 0);
                b.rotation[ax] = b.rotation[ax] * (1 - wgt) + target * wgt;
              }
            }
          }
        }
        const hitShake = isHit ? Math.sin(nowSec * 48) * 4 : 0;
        const icePx = (spec.basePx * entityZoomScale(zoom));
        const hoverY = m.tplKey === "icy_dragon" ? (6 + Math.sin(nowSec * 3.2 + m.id.length) * 4) : 0;
        // v0.557: liftPx — 발을 이름표 위로 올려 3D 모델이 이름표를 가리지 않게
        const liftY = (spec.liftPx || 0) * entityZoomScale(zoom);
        ent.holder.position.set(pt.x - w / 2 + dashX + hitShake, h / 2 - pt.y + 4 + dashY + hoverY + liftY, 16);
        ent.holder.scale.setScalar(icePx);

        const targetH = m.flip ? -Math.PI * 0.45 : Math.PI * 0.45;
        let diff = targetH - ent.headingRad;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        ent.headingRad += diff * 0.16;
        ent.spinner.rotation.y = ent.headingRad;

        ent.aura.rotation.z = nowSec * 0.9;
        if (isAtk) {
          ent.burstRing.material.opacity = Math.sin(atkProg * Math.PI) * 0.72;
          ent.burstRing.scale.setScalar(1 + atkProg * 2.0);
        } else {
          ent.burstRing.material.opacity = 0;
        }
      }
      for (const [id, ent] of iceFieldGroups.entries()) {
        if (!activeIceIds.has(id)) {
          ent.mixer?.stopAllAction?.();
          scene.remove(ent.holder);
          iceFieldGroups.delete(id);
        }
      }
    }

    // 5) 💣 3D 대포 발사·포탄·폭발 이펙트 업데이트
    if (cannonFxList.length > 0) {
      anyVisible = true;
      updateCannonFx(nowPerf);
    }

    canvas.style.display = anyVisible ? "block" : "none";
    if (anyVisible) {
      renderer.render(scene, camera);
    }
  }

  function startRenderLoop() {
    if (rafId !== null) return;
    rafId = requestAnimationFrame(renderFrame);
  }

  function tick() {
    const os = state.player?.oceanState;
    const mobs = oceanVoyageApi?.getActiveSeaMobs?.() || [];
    const hasField3dMob = (state.monsters || []).some((m) => m && !m.dead && (m.tplKey === "abyss_knight" || m.tplKey === "bone_drake" || m.tplKey === "ogre" || m.tplKey === "chimera" || m.tplKey === "storm_giant" || m.tplKey === "bugbear" || m.tplKey === "light_monster" || m.tplKey === "alkonost" || m.tplKey === "gnoll" || Boolean(ICE_FIELD_3D_SPECS[m.tplKey])));
    const hasCatapult = Object.values(state.territories || {}).some((t) => (t?.structures || []).some((s) => s && !s.isWreck && s.type === "CATAPULT"));
    const hasCathedral = (state.structures || []).some((s) => s && s.type === "CATHEDRAL");
    const hasHarbor = (state.structures || []).some((s) => s && s.type === "HARBOR");
    const need3d = Boolean(
      os?.hasShip
      || mobs.length > 0
      || hasField3dMob
      || hasCatapult
      || hasCathedral
      || hasHarbor
      || Boolean(window.__mwGetSteamTrainState?.()?.active || window.__mwGetMainStationTrainState?.()?.active)
      || window.__mwGetActiveSeaEvent?.()
      || window.__mwGetWantedNpcShip?.()
      || (state.otherPlayers || []).some((op) => op?.ocean_state?.hasShip)
    );
    if (need3d && !loadStarted) {
      ensureThreeAndModels();
    }
    if (shipReady) {
      updateHeading();
    }
  }

  return {
    tick,
    triggerCannonFire,
    triggerKrakenWrap,
    isShip3dActive: () => Boolean(shipReady && shipProto && renderer),
    isPliosaur3dActive: () => Boolean(pliosaurReady && pliosaurSourceScene && SkeletonUtils && renderer),
    isPirate3dActive: () => Boolean(pirateReady && pirateProto && renderer),
    isKraken3dActive: () => Boolean(krakenReady && pistosaurSourceScene && renderer),
    isAbyssKnight3dActive: () => Boolean(solusReady && solusSourceScene && renderer),
    isPhoenix3dActive: () => Boolean(phoenixReady && phoenixSourceScene && renderer),
    isOgre3dActive: () => Boolean(ogreReady && ogreSourceScene && renderer),
    isChimera3dActive: () => Boolean(chimeraReady && chimeraSourceScene && renderer),
    isStormGiant3dActive: () => Boolean(stormReady && stormSourceScene && renderer),
    isCatapult3dActive: () => Boolean(catapultReady && catapultSourceScene && renderer),
    isCathedral3dActive: () => Boolean(cathedralReady && cathedralSourceScene && renderer),
    isSteamTrain3dActive: () => Boolean(br52Ready && br52SourceScene && renderer),
    isLavaMonster3dActive: () => Boolean(lavaReady && lavaSourceScene && renderer),
    isLightMonster3dActive: () => Boolean(lightReady && lightSourceScene && renderer),
    isAlkonost3dActive: () => Boolean(alkReady && alkSourceScene && renderer),
    isGnoll3dActive: () => Boolean(gnollReady && gnollSourceScene && renderer)
  };
}
