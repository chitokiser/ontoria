// ============================================================
// 🌋 던전 3D 몬스터 스프라이트 (v0.491 · v0.542 공격 동작 보강: 몸 전체 예비→타격→회복 + 프로스트베어 창 찌르기)
//  - 필드 3D 레이어와 같은 GLB·애니메이션을 오프스크린 WebGL로 렌더해 2D 던전 캔버스에 그림
//  - 용의 둥지 용암 계열 몬스터(불씨 슬라임·마그마 골렘)를 필드의 「T5 용암 유령」(lava_monster.glb)과 동기화
//  - 모델은 첫 사용 시 한 번만 불러오고, 몬스터마다 독립 애니메이션(대기·이동·공격 가속)
// ============================================================

const THREE_URL = "https://esm.sh/three@0.169.0";
const GLTF_URL = "https://esm.sh/three@0.169.0/examples/jsm/loaders/GLTFLoader.js";
const DRACO_URL = "https://esm.sh/three@0.169.0/examples/jsm/loaders/DRACOLoader.js";
const SKEL_URL = "https://esm.sh/three@0.169.0/examples/jsm/utils/SkeletonUtils.js";
const DRACO_DECODER_URL = "https://www.gstatic.com/draco/versioned/decoders/1.5.7/";

// 던전 q3dKey / kind → 필드 3D 모델
const DUNGEON_3D_MAP = Object.freeze({
  magma_slime: "lava",
  lava_golem: "lava",
  gnoll_knight: "gnoll_knight",
  light_monster: "light_monster",
  ogre_lord: "ogre_lord",
  chimera: "chimera",
  storm_giant: "storm_giant",
  solus_knight: "solus_knight",
  alkonost_claw: "alkonost_claw",
  ice_golem: "ice_golem",
  ice_elemental: "ice_elemental",
  ice_king: "ice_king",
  icy_dragon: "icy_dragon",
  frostbear: "frostbear",
  treasure_chest: "treasure_chest"
});

const MODELS = Object.freeze({
  lava: {
    url: "/assets/models/myworld/lava_monster/lava_monster.glb?v=0.475",
    yaw: 0.95,          // 오른쪽을 향한 3/4 자세 (2D에서 좌우 반전)
    speed: { idle: 0.75, walk: 1.35, attack: 0.9 },
    // 원본 클립은 대기(숨쉬기)뿐 → 공격은 Mixamo 뼈대를 직접 움직여 "두 팔 내리찍기"로 합성
    smash: { rightArm: "mixamorigRightArm", leftArm: "mixamorigLeftArm", spine: "mixamorigSpine1", rSign: -1, lSign: 1 }
  },
  gnoll_knight: {
    url: "/assets/models/myworld/gnoll_knight/gnoll_knight.glb",
    yaw: 0.78,
    speed: { idle: 0.75, walk: 1.35, attack: 1.85 }
  },
  light_monster: {
    url: "/assets/models/myworld/light_monster/light_monster.glb",
    yaw: 0.72,
    speed: { idle: 0.8, walk: 1.3, attack: 1.9 }
  },
  ogre_lord: {
    url: "/assets/models/myworld/ogre_lord/ogre_lord.glb",
    yaw: 0.78,
    speed: { idle: 0.75, walk: 1.25, attack: 1.85 }
  },
  chimera: {
    url: "/assets/models/myworld/chimera/chimera.glb",
    yaw: 0.85,
    fitMax: true,
    targetSize: 1.12,
    speed: { idle: 0.8, walk: 1.35, attack: 1.9 }
  },
  storm_giant: {
    url: "/assets/models/myworld/storm_giant/storm_giant.glb",
    yaw: 0.78,
    speed: { idle: 0.75, walk: 1.25, attack: 1.85 }
  },
  solus_knight: {
    url: "/assets/models/myworld/solus_knight/solus_knight.glb",
    yaw: 0.75,
    speed: { idle: 0.8, walk: 1.35, attack: 1.95 }
  },
  alkonost_claw: {
    url: "/assets/models/myworld/alkonost_claw/alkonost_claw.glb",
    yaw: 0.72,
    fitMax: true,
    targetSize: 1.16,
    speed: { idle: 0.85, walk: 1.35, attack: 1.9 }
  },
  ice_golem: {
    url: "/assets/models/myworld/ice_golem/ice_golem.glb?v=0.496",
    yaw: 0.72,
    targetSize: 1.06,
    speed: { idle: 0.8, walk: 1.3, attack: 1.9 }
  },
  ice_elemental: {
    url: "/assets/models/myworld/ice_elemental/ice_elemental.glb?v=0.495",
    yaw: 0.72,
    targetSize: 1.08,
    speed: { idle: 0.85, walk: 1.35, attack: 2.0 }
  },
  ice_king: {
    url: "/assets/models/myworld/ice_king/ice_king.glb?v=0.497",
    yaw: 0.65,
    targetSize: 1.12,
    speed: { idle: 0.9, walk: 1.35, attack: 1.85 }
  },
  icy_dragon: {
    url: "/assets/models/myworld/icy_dragon/icy_dragon.glb?v=0.499",
    yaw: 0.72,
    fitMax: true,
    targetSize: 1.18,
    speed: { idle: 0.85, walk: 1.35, attack: 1.9 }
  },
  frostbear: {
    url: "/assets/models/myworld/frostbear/frostbear.glb?v=0.498",
    yaw: 0.72,
    targetSize: 1.04,
    // 공격 시 원본 루프를 빠르게 돌리면 타격 순간과 어긋나므로 대기 속도 유지 + 뼈 합성 공격 (v0.542)
    speed: { idle: 0.85, walk: 1.35, attack: 0.85 },
    // v0.542: 원본 클립은 대기(창 흔들기)뿐 → 창을 뒤로 젖혔다가(예비) 앞으로 내지르는 찌르기 합성
    strike: [
      { bone: "Staff_Bn", axis: "y", wind: -0.9, hit: 1.7 },
      { bone: "Spine_Bn", axis: "x", wind: -0.3, hit: 0.28 },
      { bone: "Head_Bn", axis: "x", wind: -0.18, hit: 0.18 }
    ]
  },
  treasure_chest: {
    url: "/assets/models/myworld/treasure_chest/treasure_chest.glb?v=0.493",
    yaw: -0.48,
    fitMax: true,
    targetSize: 0.94,
    isProp: true,
    speed: { idle: 0, walk: 0, attack: 0 }
  }
});

const RT = 256;
const FRAME_H = 1.62;                     // 카메라가 담는 높이 (모델 키 = 1)
const FRAME_CY = FRAME_H / 2 - 0.1;       // 발이 화면 아래쪽 약 6% 지점에 오도록
export const SPRITE_FOOT_FRAC = 0.94;     // 캔버스 위에서부터 발 위치 비율
export const SPRITE_HEIGHT_FRAC = 1 / FRAME_H; // 캔버스 대비 모델 키 비율

export function getDungeon3dKind(q3dKey) {
  return DUNGEON_3D_MAP[q3dKey] || null;
}

export function createDungeon3dSprites(opts = {}) {
  const isIceTheme = opts?.theme === "ice";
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
        scene.add(new THREE.HemisphereLight(isIceTheme ? 0xe0f2fe : 0xffe8d0, isIceTheme ? 0x0c2240 : 0x3a1206, 1.85));
        const key = new THREE.DirectionalLight(isIceTheme ? 0xf8fafc : 0xfff1dc, 2.6);
        key.position.set(-1.2, 2.4, 2.2);
        scene.add(key);
        const rim = new THREE.DirectionalLight(isIceTheme ? 0x38bdf8 : 0xfbbf24, 1.25);
        rim.position.set(1.8, 1.4, -1.6);
        scene.add(rim);
        // 아래에서 올라오는 반사광 (얼음 던전=빙청, 용의 둥지=용암, 보물상자=황금)
        underGlow = new THREE.PointLight(isIceTheme ? 0x38bdf8 : 0xff6a1a, 3.0, 3.4, 1.4);
        underGlow.position.set(0, 0.08, 0.6);
        scene.add(underGlow);
        // 정사영 카메라: 키 1 모델 + 머리 위로 치켜든 팔(+0.4)까지 여유 있게, 발은 아래 6%
        camera = new THREE.OrthographicCamera(-FRAME_H / 2, FRAME_H / 2, FRAME_H / 2, -FRAME_H / 2, 0.05, 20);
        camera.position.set(0, FRAME_CY + 0.75, 4);
        camera.lookAt(0, FRAME_CY, 0);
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
        // 실제 움직이는 자세 기준 크기(스키닝 반영) — 바인드 포즈 기준이면 몸통이 잘림
        const box = new THREE.Box3();
        const clip = (gltf.animations || [])[0];
        const tmpMixer = clip ? new THREE.AnimationMixer(root) : null;
        if (tmpMixer) tmpMixer.clipAction(clip).play();
        for (let k = 0; k < (clip ? 10 : 1); k++) {
          if (tmpMixer) tmpMixer.setTime((clip.duration * k) / 10);
          root.updateMatrixWorld(true);
          root.traverse((o) => {
            if (o.isSkinnedMesh) { o.computeBoundingBox(); box.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld)); }
            else if (o.isMesh) { box.expandByObject(o); }
          });
        }
        if (tmpMixer) { tmpMixer.stopAllAction(); tmpMixer.uncacheRoot(root); }
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const denom = spec.fitMax ? Math.max(size.x, size.y, size.z, 0.001) : (size.y || 1);
        const sc = (spec.targetSize || 1.0) / denom;
        m.root = root;
        m.clips = gltf.animations || [];
        m.scale = sc;
        m.offset = new THREE.Vector3(-center.x * sc, -box.min.y * sc, -center.z * sc);
        m.halfW = Math.max(size.x, size.z) * sc * 0.5;
        m.status = "ready";
      }, undefined, () => { m.status = "failed"; });
    }).catch(() => { m.status = "failed"; });
    return m;
  }

  // 몬스터 한 마리의 현재 3D 프레임(캔버스) — 아직 준비 전이면 null (2D 스프라이트로 대체)
  const easeIO = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  // 공격 진행도(0~1) → 두 팔 내리찍기 포즈 (예비 동작 0~0.42 · 내리찍기 0.42~0.6 · 회복)
  function smashPose(p) {
    let arms = 0, lean = 0;
    if (p < 0.42) { const e = easeIO(p / 0.42); arms = 2.7 * e; lean = -0.22 * e; }
    else if (p < 0.6) { const e = (p - 0.42) / 0.18; arms = 2.7 - 1.95 * e * e; lean = -0.22 + 0.72 * e; }
    else { const e = easeIO((p - 0.6) / 0.4); arms = 0.75 * (1 - e); lean = 0.5 * (1 - e); }
    return { arms, lean };
  }

  // v0.542: 예비(0~0.42) → 타격(0.42~0.6) → 회복 곡선. wind/hit 값 사이를 보간
  function strikeCurve(p, wind, hit) {
    if (p < 0.42) return wind * easeIO(p / 0.42);
    if (p < 0.6) { const e = (p - 0.42) / 0.18; return wind + (hit - wind) * (1 - (1 - e) * (1 - e)); }
    return hit * (1 - easeIO((p - 0.6) / 0.4));
  }

  function frame(monId, kind, anim, now, atkProg = -1) {
    const m = ensureModel(kind);
    if (!m || m.status !== "ready" || !renderer) return null;
    const spec = MODELS[kind];
    let e = ents.get(monId);
    if (!e) {
      const model = SkeletonUtils.clone(m.root);
      model.scale.setScalar(m.scale);
      model.position.copy(m.offset);
      const pivot = new THREE.Group();
      // v0.542: 공격 때 몸 전체를 앞뒤로 기울이고 타격 순간 살짝 찌그러뜨리는 그룹 (발 기준)
      const body = new THREE.Group();
      body.add(model);
      pivot.add(body);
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
      const findBone = (name) => { let f = null; if (name) model.traverse((o) => { if (!f && o.isBone && o.name.replace(/[:_]\d+$/, "").replace(":", "") === name) f = o; }); return f; };
      const sm = spec.smash || {};
      const bones = { ra: findBone(sm.rightArm), la: findBone(sm.leftArm), sp: findBone(sm.spine) };
      (spec.strike || []).forEach((st, i) => { bones[`st${i}`] = findBone(st.bone); });
      const rest = {};
      for (const [k, b] of Object.entries(bones)) if (b) rest[k] = b.rotation.clone();
      e = { kind, pivot, body, mixer, action, canvas, ctx: canvas.getContext("2d"), lastAt: now, bones, rest };
      ents.set(monId, e);
    }
    const dt = Math.min(0.1, Math.max(0, (now - e.lastAt) / 1000));
    e.lastAt = now;
    if (e.action) e.action.timeScale = spec.speed[anim] ?? spec.speed.idle;
    // 애니메이션이 안 건드리는 뼈도 매 프레임 기준 자세로 되돌린 뒤 공격 포즈를 더함 (누적 방지)
    for (const [k, b] of Object.entries(e.bones)) if (b && e.rest[k]) b.rotation.copy(e.rest[k]);
    e.mixer.update(dt);
    const attacking = atkProg >= 0 && atkProg <= 1 && !spec.isProp;
    if (attacking && spec.smash) {
      const { arms, lean } = smashPose(atkProg);
      if (e.bones.ra) e.bones.ra.rotation.z += spec.smash.rSign * arms;
      if (e.bones.la) e.bones.la.rotation.z += spec.smash.lSign * arms;
      if (e.bones.sp) e.bones.sp.rotation.x += lean;
    }
    if (attacking && spec.strike) {
      // 원본 클립이 같은 뼈를 계속 흔들고 있으므로, 공격 동안은 클립 자세 → 고정 공격 자세로 섞어 매번 같은 동작이 되게 함
      const w = atkProg < 0.12 ? easeIO(atkProg / 0.12) : atkProg > 0.8 ? 1 - easeIO((atkProg - 0.8) / 0.2) : 1;
      spec.strike.forEach((st, i) => {
        const b = e.bones[`st${i}`], r0 = e.rest[`st${i}`];
        if (!b || !r0) return;
        for (const ax of ["x", "y", "z"]) {
          const target = r0[ax] + (ax === st.axis ? strikeCurve(atkProg, st.wind, st.hit) : 0);
          b.rotation[ax] = b.rotation[ax] * (1 - w) + target * w;
        }
      });
    }
    // 몸 전체: 예비 동작에 뒤로 젖힘 → 타격 순간 앞으로 숙이며 납작 → 회복 (모든 3D 몬스터 공통)
    if (e.body) {
      if (attacking) {
        const lean = strikeCurve(atkProg, -0.16, 0.24);
        const squash = atkProg > 0.4 && atkProg < 0.75 ? Math.sin(((atkProg - 0.4) / 0.35) * Math.PI) : 0;
        e.body.rotation.x = lean;
        e.body.scale.set(1 + squash * 0.07, 1 - squash * 0.09, 1 + squash * 0.07);
      } else {
        e.body.rotation.x = 0;
        e.body.scale.set(1, 1, 1);
      }
    }
    if (spec.isProp) {
      // 보물상자 3D 연출: 미개봉 시 은은한 황금빛 회전 반짝임, 개봉 시 통통 튀며 살짝 기울어지는 연출
      const pop = atkProg >= 0 && atkProg <= 1 ? Math.sin(atkProg * Math.PI) : 0;
      e.pivot.rotation.y = spec.yaw + Math.sin(now * 0.0018) * 0.14;
      e.pivot.rotation.x = -pop * 0.22;
      e.pivot.position.y = pop * 0.16;
      underGlow.color.setHex(anim === "danger" ? 0xfacc15 : anim === "opened" ? 0x64748b : 0x38bdf8);
      underGlow.intensity = anim === "opened" ? 1.1 : (3.2 + Math.sin(now * 0.005) * 0.8 + pop * 2.5);
    } else {
      underGlow.color.setHex(isIceTheme ? 0x38bdf8 : 0xff6a1a);
      underGlow.intensity = 2.6 + Math.sin(now * 0.004 + monId.length) * 0.6;
    }
    holder.clear();
    holder.add(e.pivot);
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
