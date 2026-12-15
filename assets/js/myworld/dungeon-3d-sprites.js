// ============================================================
// 🌋 던전 3D 몬스터 스프라이트 (v0.491)
//  - 필드 3D 레이어와 같은 GLB·애니메이션을 오프스크린 WebGL로 렌더해 2D 던전 캔버스에 그림
//  - 용의 둥지 용암 계열 몬스터(불씨 슬라임·마그마 골렘)를 필드의 「T5 용암 유령」(lava_monster.glb)과 동기화
//  - 모델은 첫 사용 시 한 번만 불러오고, 몬스터마다 독립 애니메이션(대기·이동·공격 가속)
// ============================================================

const THREE_URL = "https://esm.sh/three@0.169.0";
const GLTF_URL = "https://esm.sh/three@0.169.0/examples/jsm/loaders/GLTFLoader.js";
const DRACO_URL = "https://esm.sh/three@0.169.0/examples/jsm/loaders/DRACOLoader.js";
const SKEL_URL = "https://esm.sh/three@0.169.0/examples/jsm/utils/SkeletonUtils.js";
const DRACO_DECODER_URL = "https://www.gstatic.com/draco/versioned/decoders/1.5.7/";

// 던전 q3dKey → 필드 3D 모델
const DUNGEON_3D_MAP = Object.freeze({
  magma_slime: "lava",
  lava_golem: "lava"
});

const MODELS = Object.freeze({
  lava: {
    url: "/assets/models/myworld/lava_monster/lava_monster.glb?v=0.475",
    yaw: 0.95,          // 오른쪽을 향한 3/4 자세 (2D에서 좌우 반전)
    speed: { idle: 0.75, walk: 1.35, attack: 2.1 },
    glow: 0xff6a1a
  }
});

const RT = 256;

export function getDungeon3dKind(q3dKey) {
  return DUNGEON_3D_MAP[q3dKey] || null;
}

export function createDungeon3dSprites() {
  let THREE = null, SkeletonUtils = null, loader = null;
  let renderer = null, scene = null, camera = null, holder = null, underGlow = null;
  let libPromise = null;
  const models = new Map();   // kind -> { status, root, clips, scale, offset }
  const ents = new Map();     // monId -> { kind, model, mixer, action, canvas, ctx, lastAt }

  function ensureLibs() {
    if (!libPromise) {
      libPromise = Promise.all([import(THREE_URL), import(GLTF_URL), import(DRACO_URL), import(SKEL_URL)]).then(([t, g, d, s]) => {
        THREE = t;
        SkeletonUtils = s;
        const draco = new d.DRACOLoader();
        draco.setDecoderPath(DRACO_DECODER_URL);
        loader = new g.GLTFLoader();
        loader.setDRACOLoader(draco);
        const c = document.createElement("canvas");
        c.width = RT; c.height = RT;
        renderer = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true });
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.setClearColor(0x000000, 0);
        scene = new THREE.Scene();
        scene.add(new THREE.HemisphereLight(0xffe8d0, 0x3a1206, 1.7));
        const key = new THREE.DirectionalLight(0xfff1dc, 2.5);
        key.position.set(-1.2, 2.4, 2.2);
        scene.add(key);
        // 아래에서 올라오는 용암 반사광
        underGlow = new THREE.PointLight(0xff6a1a, 3.2, 3.2, 1.4);
        underGlow.position.set(0, -0.25, 0.4);
        scene.add(underGlow);
        camera = new THREE.PerspectiveCamera(30, 1, 0.05, 20);
        camera.position.set(0, 0.62, 2.55);
        camera.lookAt(0, 0.42, 0);
        holder = new THREE.Group();
        scene.add(holder);
      });
    }
    return libPromise;
  }

  function ensureModel(kind) {
    const spec = MODELS[kind];
    if (!spec) return null;
    let m = models.get(kind);
    if (m) return m;
    m = { status: "loading" };
    models.set(kind, m);
    ensureLibs().then(() => {
      loader.load(spec.url, (gltf) => {
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const sc = 1.0 / (Math.max(size.x, size.y, size.z) || 1);
        m.root = root;
        m.clips = gltf.animations || [];
        m.scale = sc;
        m.offset = new THREE.Vector3(-center.x * sc, -box.min.y * sc, -center.z * sc);
        m.status = "ready";
      }, undefined, () => { m.status = "failed"; });
    }).catch(() => { m.status = "failed"; });
    return m;
  }

  // 몬스터 한 마리의 현재 3D 프레임(캔버스) — 아직 준비 전이면 null (2D 스프라이트로 대체)
  function frame(monId, kind, anim, now) {
    const m = ensureModel(kind);
    if (!m || m.status !== "ready" || !renderer) return null;
    const spec = MODELS[kind];
    let e = ents.get(monId);
    if (!e) {
      const model = SkeletonUtils.clone(m.root);
      model.scale.setScalar(m.scale);
      model.position.copy(m.offset);
      const pivot = new THREE.Group();
      pivot.add(model);
      pivot.rotation.y = spec.yaw;
      model.traverse((o) => { if (o.isMesh || o.isSkinnedMesh) o.frustumCulled = false; });
      const mixer = new THREE.AnimationMixer(model);
      let action = null;
      if (m.clips[0]) {
        action = mixer.clipAction(m.clips[0]);
        action.setLoop(THREE.LoopRepeat, Infinity);
        action.play();
        action.time = Math.random() * m.clips[0].duration;
      }
      const canvas = document.createElement("canvas");
      canvas.width = RT; canvas.height = RT;
      e = { kind, pivot, mixer, action, canvas, ctx: canvas.getContext("2d"), lastAt: now, atkFlag: false };
      ents.set(monId, e);
    }
    const dt = Math.min(0.1, Math.max(0, (now - e.lastAt) / 1000));
    e.lastAt = now;
    if (e.action) e.action.timeScale = spec.speed[anim] ?? spec.speed.idle;
    e.mixer.update(dt);
    holder.clear();
    holder.add(e.pivot);
    underGlow.intensity = 2.6 + Math.sin(now * 0.004 + monId.length) * 0.6;
    renderer.render(scene, camera);
    e.ctx.clearRect(0, 0, RT, RT);
    e.ctx.drawImage(renderer.domElement, 0, 0);
    return e.canvas;
  }

  // 층 이동·몬스터 교체 시 정리
  function prune(aliveIds) {
    for (const id of ents.keys()) if (!aliveIds.has(id)) ents.delete(id);
  }

  function preload(q3dKey) {
    const kind = getDungeon3dKind(q3dKey);
    if (kind) ensureModel(kind);
  }

  return { frame, prune, preload };
}
