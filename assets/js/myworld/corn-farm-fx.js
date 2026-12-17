// 🌽 옥수수 농장 평화로운 파티클 FX (v0.546)
//  - 옥수수밭 위 반딧불이(황금/연두빛 부드러운 맥동)
//  - 바람에 흩날리는 황금 옥수수 꽃가루 · 성장 반짝임
//  - 밭 위를 천천히 날아다니는 작은 나비 2~3마리
//  - 화면에 보이는 .cf-fx-canvas 요소만 가볍게 렌더링 (성능 최적화)

let started = false;
const states = new WeakMap();

function initFarmParticles(seed) {
  const rng = (i) => {
    const x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  // 1) 반딧불이 18마리 (밭 구획 곳곳에 분포)
  const fireflies = [];
  for (let i = 0; i < 18; i++) {
    fireflies.push({
      bx: 0.14 + rng(i * 5 + 1) * 0.72,
      by: 0.16 + rng(i * 5 + 2) * 0.68,
      rx: 0.03 + rng(i * 5 + 3) * 0.05,
      ry: 0.025 + rng(i * 5 + 4) * 0.04,
      speed: 0.45 + rng(i * 5 + 5) * 0.75,
      phase: rng(i * 7 + 1) * Math.PI * 2,
      blinkSpeed: 1.4 + rng(i * 7 + 2) * 2.1,
      size: 1.7 + rng(i * 7 + 3) * 1.9,
      warm: rng(i * 7 + 4) > 0.35 // 황금빛 vs 연두빛 반딧불
    });
  }
  // 2) 상승하는 황금 꽃가루 · 성장 반짝임 14개
  const pollens = [];
  for (let i = 0; i < 14; i++) {
    pollens.push({
      x: 0.12 + rng(i * 9 + 1) * 0.76,
      y: 0.20 + rng(i * 9 + 2) * 0.66,
      vy: 0.018 + rng(i * 9 + 3) * 0.024,
      vx: 0.008 + rng(i * 9 + 4) * 0.014,
      phase: rng(i * 9 + 5) * Math.PI * 2,
      size: 1.1 + rng(i * 9 + 6) * 1.3
    });
  }
  // 3) 평화롭게 날아다니는 나비 3마리
  const butterflies = [];
  for (let i = 0; i < 3; i++) {
    butterflies.push({
      cx: 0.25 + rng(i * 11 + 1) * 0.5,
      cy: 0.25 + rng(i * 11 + 2) * 0.5,
      rx: 0.12 + rng(i * 11 + 3) * 0.12,
      ry: 0.08 + rng(i * 11 + 4) * 0.10,
      speed: 0.32 + rng(i * 11 + 5) * 0.28,
      phase: rng(i * 11 + 6) * Math.PI * 2,
      color: i === 0 ? "#fde047" : i === 1 ? "#fef9c3" : "#fbbf24"
    });
  }
  return { fireflies, pollens, butterflies, lastT: 0 };
}

function drawCanvas(cv, nowSec) {
  const rect = cv.getBoundingClientRect();
  if (rect.width < 16 || rect.height < 16) return;
  if (rect.right < 0 || rect.bottom < 0 || rect.left > window.innerWidth || rect.top > window.innerHeight) return;

  const w = Math.min(560, Math.max(140, Math.round(rect.width)));
  const h = Math.min(560, Math.max(140, Math.round(rect.height)));
  if (cv.width !== w || cv.height !== h) {
    cv.width = w;
    cv.height = h;
  }
  const ctx = cv.getContext("2d");
  if (!ctx) return;

  let st = states.get(cv);
  if (!st) {
    const seed = Number(cv.dataset.seed || Math.random() * 1000);
    st = initFarmParticles(seed);
    st.lastT = nowSec;
    states.set(cv, st);
  }
  const dt = Math.min(0.1, Math.max(0.001, nowSec - st.lastT));
  st.lastT = nowSec;

  ctx.clearRect(0, 0, w, h);

  // 1) 은은한 황금빛 성장 꽃가루 (위로 천천히 떠오르며 산들바람에 흔들림)
  for (const p of st.pollens) {
    p.y -= p.vy * dt;
    p.x += (p.vx + Math.sin(nowSec * 1.3 + p.phase) * 0.012) * dt;
    if (p.y < 0.08 || p.x > 0.92) {
      p.y = 0.78 + (p.phase % 0.14);
      p.x = 0.14 + ((p.x + 0.37) % 0.72);
    }
    const alpha = 0.25 + 0.45 * Math.sin(nowSec * 2.2 + p.phase) ** 2;
    const px = p.x * w;
    const py = p.y * h;
    ctx.fillStyle = `rgba(254, 240, 138, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(px, py, p.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2) 반딧불이 (부드러운 궤적 + 따뜻한 황금/연두 빛 맥동)
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const f of st.fireflies) {
    const x = (f.bx + Math.sin(nowSec * f.speed + f.phase) * f.rx) * w;
    const y = (f.by + Math.cos(nowSec * f.speed * 0.82 + f.phase * 1.3) * f.ry) * h;
    const pulse = 0.18 + 0.82 * (0.5 + 0.5 * Math.sin(nowSec * f.blinkSpeed + f.phase));

    const grad = ctx.createRadialGradient(x, y, 0, x, y, f.size * 4.2);
    if (f.warm) {
      grad.addColorStop(0, `rgba(254, 249, 195, ${(0.95 * pulse).toFixed(3)})`);
      grad.addColorStop(0.35, `rgba(250, 204, 21, ${(0.55 * pulse).toFixed(3)})`);
      grad.addColorStop(1, "rgba(250, 204, 21, 0)");
    } else {
      grad.addColorStop(0, `rgba(236, 252, 203, ${(0.95 * pulse).toFixed(3)})`);
      grad.addColorStop(0.35, `rgba(163, 230, 53, ${(0.55 * pulse).toFixed(3)})`);
      grad.addColorStop(1, "rgba(163, 230, 53, 0)");
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, f.size * 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 3) 작은 나비 (날갯짓하며 평화롭게 비행)
  for (const b of st.butterflies) {
    const ang = nowSec * b.speed + b.phase;
    const x = (b.cx + Math.sin(ang) * b.rx) * w;
    const y = (b.cy + Math.sin(ang * 2) * b.ry * 0.65) * h;
    const flap = Math.abs(Math.sin(nowSec * 9.5 + b.phase));
    const wingW = 1.6 + flap * 2.8;
    const wingH = 2.1;

    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = b.color;
    ctx.globalAlpha = 0.82;
    ctx.beginPath();
    ctx.ellipse(-wingW * 0.55, 0, wingW * 0.6, wingH, -0.35, 0, Math.PI * 2);
    ctx.ellipse(wingW * 0.55, 0, wingW * 0.6, wingH, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function startCornFarmFx() {
  if (started) return;
  started = true;
  let lastFrame = 0;
  function tick(ts) {
    requestAnimationFrame(tick);
    if (document.hidden) return;
    if (ts - lastFrame < 33) return; // ~30fps로 부드럽고 가볍게
    lastFrame = ts;
    const canvases = document.querySelectorAll("canvas.cf-fx-canvas");
    if (!canvases.length) return;
    const nowSec = ts * 0.001;
    for (let i = 0; i < canvases.length; i++) {
      drawCanvas(canvases[i], nowSec);
    }
  }
  requestAnimationFrame(tick);
}

// 🌬️ 농장 풍차 3D 회전 렌더러 (v0.551 · my-island.js와 동일한 windmill.glb 공유 오프스크린 렌더 → 모든 .farm-wm-canvas에 30fps 복사)
const WINDMILL_GLB = "/assets/models/myworld/windmill/windmill.glb?v=0.524";
const DRACO_DECODER_URL = "https://www.gstatic.com/draco/versioned/decoders/1.5.7/";
const fwm = { loading: false, ready: false, raf: 0, last: 0, canvas: null, renderer: null, scene: null, camera: null, mixer: null };

async function ensureFarmWindmill3d() {
  if (fwm.ready || fwm.loading) return;
  fwm.loading = true;
  try {
    const [THREE, gltfMod, dracoMod] = await Promise.all([
      import("https://esm.sh/three@0.169.0"),
      import("https://esm.sh/three@0.169.0/examples/jsm/loaders/GLTFLoader.js"),
      import("https://esm.sh/three@0.169.0/examples/jsm/loaders/DRACOLoader.js")
    ]);
    fwm.canvas = document.createElement("canvas");
    fwm.canvas.width = 256;
    fwm.canvas.height = 256;
    fwm.renderer = new THREE.WebGLRenderer({ canvas: fwm.canvas, alpha: true, antialias: true });
    fwm.renderer.setClearColor(0x000000, 0);
    fwm.renderer.setPixelRatio(1);
    fwm.renderer.setSize(256, 256, false);
    fwm.renderer.outputColorSpace = THREE.SRGBColorSpace;
    fwm.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    fwm.renderer.toneMappingExposure = 1.9;

    fwm.scene = new THREE.Scene();
    fwm.scene.add(new THREE.HemisphereLight(0xfff4e0, 0x6a8a4a, 2.4));
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
    sun.position.set(-6, 12, 8);
    fwm.scene.add(sun);

    const draco = new dracoMod.DRACOLoader();
    draco.setDecoderPath(DRACO_DECODER_URL);
    const loader = new gltfMod.GLTFLoader();
    loader.setDRACOLoader(draco);
    const gltf = await loader.loadAsync(WINDMILL_GLB);
    const root = gltf.scene;
    let box = new THREE.Box3().setFromObject(root);
    const s0 = 7 / Math.max(1e-6, box.getSize(new THREE.Vector3()).y);
    root.scale.multiplyScalar(s0);
    root.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(root);
    const c = box.getCenter(new THREE.Vector3());
    root.position.x -= c.x;
    root.position.z -= c.z;
    root.position.y -= box.min.y;
    root.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
    fwm.scene.add(root);
    if (gltf.animations?.length) {
      fwm.mixer = new THREE.AnimationMixer(root);
      fwm.mixer.clipAction(gltf.animations[0]).play();
    }

    const yaw = 1.25, el = (30 * Math.PI) / 180, D = 40;
    fwm.camera = new THREE.OrthographicCamera(-4.1, 4.1, 4.6, -3.6, 0.1, 200);
    fwm.camera.position.set(Math.sin(yaw) * Math.cos(el) * D, 3.5 + Math.sin(el) * D, Math.cos(yaw) * Math.cos(el) * D);
    fwm.camera.lookAt(0, 3.5, 0);
    fwm.ready = true;
    if (!fwm.raf) fwm.raf = requestAnimationFrame(farmWmLoop);
  } catch (e) {
    console.warn("[corn-farm-fx] 농장 풍차 3D 로드 실패:", e);
  } finally {
    fwm.loading = false;
  }
}

function farmWmLoop(ts) {
  fwm.raf = requestAnimationFrame(farmWmLoop);
  if (!fwm.ready || document.hidden) { fwm.last = ts; return; }
  if (ts - fwm.last < 33) return; // ~30fps
  const dt = Math.min(0.1, Math.max(0.001, (ts - (fwm.last || ts)) / 1000));
  fwm.last = ts;
  const slots = document.querySelectorAll("canvas.farm-wm-canvas");
  if (!slots.length) return;

  let anyVisible = false;
  for (let i = 0; i < slots.length; i++) {
    const r = slots[i].getBoundingClientRect();
    if (r.width >= 16 && r.right >= 0 && r.bottom >= 0 && r.left <= window.innerWidth && r.top <= window.innerHeight) {
      anyVisible = true;
      break;
    }
  }
  if (!anyVisible) return;

  fwm.mixer?.update(dt);
  fwm.renderer.render(fwm.scene, fwm.camera);

  for (let i = 0; i < slots.length; i++) {
    const cv = slots[i];
    const r = cv.getBoundingClientRect();
    if (r.width < 16 || r.right < 0 || r.bottom < 0 || r.left > window.innerWidth || r.top > window.innerHeight) continue;
    const w = Math.min(256, Math.max(64, Math.round(r.width)));
    const h = Math.min(256, Math.max(64, Math.round(r.height)));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const ctx = cv.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(fwm.canvas, 0, 0, w, h);
    }
  }
}

export function startFarmWindmillFx() {
  ensureFarmWindmill3d();
}
