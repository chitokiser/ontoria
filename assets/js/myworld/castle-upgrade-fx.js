// ============================================================
// 🏰 영주 캐슬 업그레이드 시네마틱 (v0.485)
//  - 업그레이드 순간 전체 화면 3D 무대: 석조 원형 단상 + 황금 룬 마법진 + 떠다니는 불티
//  - 레벨 구간별 실제 3D 성 모델
//      Lv.1~3  성벽 요새   (Modular Castle Kit · SimplePolygon)
//      Lv.4~6  석조 성채   (Medieval Stone Castle · Simon Schulz)
//      Lv.7~9  환상의 성   (Fantastic castle · lepkarepka)
//      Lv.10   황금 왕궁   (castle · SravaniPeethala, 대리석·청색 지붕·금 첨탑으로 채색)
//    (모두 CC-BY-4.0 · assets/models/myworld/castle_upgrade/*/license.txt)
//  - 단계가 바뀌면: 옛 성이 흙먼지와 함께 땅속으로 가라앉고 → 새 성이 황금 스캔 링을 따라
//    아래에서 위로 "지어지며" 솟아오름 (클리핑 평면) → 완공 섬광·충격파·축포 → 레벨 각인
//  - 같은 단계 안의 레벨업이면: 황금 강화 스캔이 성을 훑고 성이 한 단계 커짐
//  - 화면 탭/클릭(또는 Esc)으로 건너뛰기 · prefers-reduced-motion이면 짧은 버전
// ============================================================

const THREE_URL = "https://esm.sh/three@0.169.0";
const GLTF_URL = "https://esm.sh/three@0.169.0/examples/jsm/loaders/GLTFLoader.js";
const DRACO_URL = "https://esm.sh/three@0.169.0/examples/jsm/loaders/DRACOLoader.js";
const MODEL_ROOT = "/assets/models/myworld/castle_upgrade/";
const MODEL_VER = "0.485";

export const CASTLE_TIERS = [
  { min: 1, max: 3, key: "fort", name: "성벽 요새", file: "fort/castle_fort.glb", fit: 2.6, accent: "#a8a29e" },
  { min: 4, max: 6, key: "stone", name: "석조 성채", file: "stone/castle_stone.glb", fit: 2.2, accent: "#d6d3d1" },
  { min: 7, max: 9, key: "fantasy", name: "환상의 성", file: "fantasy/castle_fantasy.glb", fit: 2.2, accent: "#e0f2fe" },
  { min: 10, max: 10, key: "palace", name: "황금 왕궁", file: "palace/castle_palace.glb", fit: 2.3, accent: "#fde047" }
];

export function getCastleTier(level) {
  const lv = Math.max(1, Math.min(10, Math.floor(Number(level) || 1)));
  return CASTLE_TIERS.find((t) => lv >= t.min && lv <= t.max) || CASTLE_TIERS[0];
}

let THREE = null;
let GLTFLoaderCls = null;
let DRACOLoaderCls = null;
let _libPromise = null;
const _modelCache = new Map(); // key -> Promise<{scene}>
let _active = null;

function reduceMotion() {
  try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (_) { return false; }
}

async function loadLibs() {
  if (!_libPromise) {
    _libPromise = Promise.all([import(THREE_URL), import(GLTF_URL), import(DRACO_URL)]).then(([t, g, d]) => {
      THREE = t;
      GLTFLoaderCls = g.GLTFLoader;
      DRACOLoaderCls = d.DRACOLoader;
    });
  }
  return _libPromise;
}

function loadTierModel(tier) {
  if (_modelCache.has(tier.key)) return _modelCache.get(tier.key);
  const p = loadLibs().then(() => new Promise((resolve, reject) => {
    const draco = new DRACOLoaderCls();
    draco.setDecoderPath("https://www.gstatic.com/draco/versioned/decoders/1.5.7/");
    const loader = new GLTFLoaderCls();
    loader.setDRACOLoader(draco);
    loader.load(`${MODEL_ROOT}${tier.file}?v=${MODEL_VER}`, (gltf) => resolve(gltf), undefined, reject);
  }));
  p.catch(() => _modelCache.delete(tier.key));
  _modelCache.set(tier.key, p);
  return p;
}

// 영지 창을 열 때 미리 받아두면 업그레이드 순간 바로 재생됨
export function prefetchCastleUpgradeModels(level) {
  try {
    const cur = getCastleTier(level);
    const next = getCastleTier(Math.min(10, (Number(level) || 1) + 1));
    loadTierModel(cur).catch(() => {});
    if (next.key !== cur.key) loadTierModel(next).catch(() => {});
  } catch (_) {}
}

// ------------------------------------------------------------
// 무대 소품
// ------------------------------------------------------------
function makeRuneTexture(color) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d");
  g.translate(256, 256);
  g.strokeStyle = color;
  g.fillStyle = color;
  g.shadowColor = color;
  g.shadowBlur = 14;
  g.lineWidth = 6;
  g.beginPath(); g.arc(0, 0, 240, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 2.5;
  g.beginPath(); g.arc(0, 0, 214, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(0, 0, 120, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r1 = 214, r2 = i % 4 === 0 ? 186 : 200;
    g.beginPath(); g.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); g.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); g.stroke();
  }
  for (let tri = 0; tri < 2; tri++) {
    g.beginPath();
    for (let k = 0; k < 3; k++) {
      const a = tri * Math.PI / 3 + (k / 3) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * 176, y = Math.sin(a) * 176;
      if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath(); g.stroke();
  }
  g.font = "bold 22px serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  const runes = "ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ";
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    g.save();
    g.rotate(a);
    g.fillText(runes[i % runes.length], 0, -227);
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGlowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.25, "rgba(255,255,255,0.75)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSkyTexture() {
  const c = document.createElement("canvas");
  c.width = 4; c.height = 256;
  const g = c.getContext("2d");
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, "#050816");
  gr.addColorStop(0.55, "#1e1b4b");
  gr.addColorStop(0.8, "#7c2d12");
  gr.addColorStop(1, "#f59e0b");
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 파티클 풀 (먼지·불티·축포·파편) — 단일 Points 버퍼
function makeParticles(glowTex, max = 1400, additive = true) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(max * 3);
  const col = new Float32Array(max * 3);
  const size = new Float32Array(max);
  const alp = new Float32Array(max);
  geo.setAttribute("alpha", new THREE.BufferAttribute(alp, 1));
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.setAttribute("size", new THREE.BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: glowTex }, scale: { value: 1 } },
    vertexShader: `
      attribute float size; attribute float alpha; varying vec3 vColor; varying float vAlpha;
      uniform float scale;
      void main() {
        vColor = color; vAlpha = alpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * scale / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D map; varying vec3 vColor; varying float vAlpha;
      void main() {
        vec4 t = texture2D(map, gl_PointCoord);
        gl_FragColor = vec4(vColor * t.rgb, t.a * vAlpha);
      }`,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  const list = [];
  const tmp = new THREE.Color();
  return {
    points,
    spawn(o) {
      if (list.length >= max) return;
      list.push({
        x: o.x, y: o.y, z: o.z,
        vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0,
        life: o.life || 1, age: -(o.delay || 0),
        size: o.size || 0.06, grow: o.grow || 0,
        grav: o.grav ?? 0, drag: o.drag ?? 0.98,
        c0: new THREE.Color(o.color || "#ffffff"), c1: new THREE.Color(o.color2 || o.color || "#ffffff"),
        alpha: o.alpha ?? 1, flicker: Boolean(o.flicker)
      });
    },
    update(dt) {
      let n = 0;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.age += dt;
        if (p.age >= p.life) { list.splice(i, 1); continue; }
      }
      for (const p of list) {
        if (p.age < 0) continue;
        const k = Math.pow(p.drag, dt * 60);
        p.vx *= k; p.vz *= k;
        p.vy = p.vy * k - p.grav * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.grav > 0 && p.y < 0.01) { p.y = 0.01; p.vy *= -0.25; p.vx *= 0.6; p.vz *= 0.6; }
        const f = p.age / p.life;
        let a = p.alpha * (1 - f) * Math.min(1, p.age / 0.06);
        if (p.flicker) a *= 0.55 + 0.45 * Math.sin(p.age * 35 + p.x * 50);
        tmp.copy(p.c0).lerp(p.c1, f);
        if (additive) tmp.multiplyScalar(a);
        alp[n] = additive ? 1 : a;
        pos[n * 3] = p.x; pos[n * 3 + 1] = p.y; pos[n * 3 + 2] = p.z;
        col[n * 3] = tmp.r; col[n * 3 + 1] = tmp.g; col[n * 3 + 2] = tmp.b;
        size[n] = p.size * (1 + p.grow * f);
        n++;
      }
      geo.setDrawRange(0, n);
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
      geo.attributes.size.needsUpdate = true;
      geo.attributes.alpha.needsUpdate = true;
    },
    count: () => list.length
  };
}

// 성 모델 인스턴스: 크기 정규화 + 클리핑 평면 + 황금 발광 제어
function makeCastleInstance(gltf, tier, level) {
  const root = gltf.scene.clone(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const footprint = Math.max(size.x, size.z) || 1;
  const inTier = Math.max(0, level - tier.min);
  const sc = (tier.fit / footprint) * (1 + inTier * 0.07);
  const holder = new THREE.Group();
  root.scale.setScalar(sc);
  root.position.set(-center.x * sc, -box.min.y * sc, -center.z * sc);
  holder.add(root);
  const height = size.y * sc;
  const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), height + 1);
  const mats = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    const src = Array.isArray(o.material) ? o.material : [o.material];
    const cloned = src.map((m) => {
      const c = m.clone();
      c.clippingPlanes = [plane];
      c.clipShadows = true;
      if (c.metalness !== undefined) c.metalness = Math.min(0.25, c.metalness);
      if (c.emissive) { c.emissive = new THREE.Color("#f59e0b"); c.emissiveIntensity = 0; }
      mats.push(c);
      return c;
    });
    o.material = Array.isArray(o.material) ? cloned : cloned[0];
  });
  return {
    group: holder,
    height,
    radius: tier.fit * 0.5 * (1 + inTier * 0.07),
    plane,
    setClip(h) { plane.constant = h; },
    setGlow(v) { for (const m of mats) if (m.emissive) m.emissiveIntensity = v; },
    dispose() { for (const m of mats) m.dispose(); }
  };
}

// ------------------------------------------------------------
// 시네마틱 재생
// ------------------------------------------------------------
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function buildDom(opts) {
  const wrap = document.createElement("div");
  wrap.className = "cu-cine";
  wrap.innerHTML = `
    <div class="cu-title">
      <div class="cu-kicker">🏰 영주 캐슬 업그레이드</div>
      <div class="cu-name">${escapeHtml(opts.castleName || "나의 캐슬")}</div>
      <div class="cu-lv"><span class="cu-lv-old">Lv.${opts.fromLevel}</span><span class="cu-arrow">➜</span><span class="cu-lv-new">Lv.${opts.toLevel}</span></div>
    </div>
    <div class="cu-status">건설 준비 중…</div>
    <div class="cu-stamp" aria-hidden="true">
      <div class="cu-stamp-lv">Lv.${opts.toLevel}</div>
      <div class="cu-stamp-tier"></div>
      <div class="cu-stamp-hp">${opts.maxHp ? `🛡️ 최대 내구도 ${Number(opts.maxHp).toLocaleString()}` : ""}</div>
    </div>
    <div class="cu-flash"></div>
    <div class="cu-skip">화면을 탭하면 건너뜁니다</div>
  `;
  return wrap;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
}

function ensureStyle() {
  if (document.getElementById("cuCineStyle")) return;
  const st = document.createElement("style");
  st.id = "cuCineStyle";
  st.textContent = `
    .cu-cine { position: fixed; inset: 0; z-index: 3200; background: #04060f; opacity: 0; transition: opacity .45s ease; cursor: pointer; overflow: hidden; font-family: 'Pretendard', system-ui, sans-serif; }
    .cu-cine.on { opacity: 1; }
    .cu-cine.out { opacity: 0; transition: opacity .55s ease; }
    .cu-cine canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
    .cu-cine::after { content: ""; position: absolute; inset: 0; pointer-events: none; background: radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,0.72) 100%); }
    .cu-title { position: absolute; left: 0; right: 0; top: max(5vh, 22px); text-align: center; z-index: 3; color: #fff; text-shadow: 0 2px 12px rgba(0,0,0,.8); opacity: 0; transform: translateY(-14px); transition: opacity .6s ease .15s, transform .6s cubic-bezier(.2,.8,.2,1) .15s; }
    .cu-cine.on .cu-title { opacity: 1; transform: none; }
    .cu-kicker { font-size: 13px; letter-spacing: 4px; color: #fcd34d; font-weight: 800; }
    .cu-name { font-size: clamp(22px, 4.4vw, 38px); font-weight: 900; margin-top: 4px; background: linear-gradient(180deg,#fff7d6,#fbbf24 60%,#b45309); -webkit-background-clip: text; background-clip: text; color: transparent; filter: drop-shadow(0 2px 6px rgba(0,0,0,.6)); }
    .cu-lv { margin-top: 6px; font-size: clamp(15px, 2.6vw, 20px); font-weight: 800; display: flex; gap: 10px; justify-content: center; align-items: center; }
    .cu-lv-old { color: #94a3b8; }
    .cu-arrow { color: #fbbf24; animation: cuArrow 1s ease-in-out infinite; }
    .cu-lv-new { color: #fde047; text-shadow: 0 0 12px rgba(250,204,21,.8); }
    @keyframes cuArrow { 50% { transform: translateX(4px); } }
    .cu-status { position: absolute; left: 0; right: 0; bottom: max(14vh, 90px); text-align: center; z-index: 3; color: #fde68a; font-weight: 800; font-size: 15px; letter-spacing: 1px; text-shadow: 0 2px 8px rgba(0,0,0,.9); transition: opacity .3s; }
    .cu-stamp { position: absolute; left: 50%; bottom: max(5vh, 34px); transform: translate(-50%, 0) scale(2.4); opacity: 0; z-index: 4; text-align: center; pointer-events: none; }
    .cu-stamp.show { animation: cuStamp .62s cubic-bezier(.2,1.5,.35,1) forwards; }
    @keyframes cuStamp { 0% { opacity: 0; transform: translate(-50%,0) scale(2.4) rotate(-8deg); } 60% { opacity: 1; transform: translate(-50%,0) scale(0.92) rotate(2deg); } 100% { opacity: 1; transform: translate(-50%,0) scale(1) rotate(0); } }
    .cu-stamp-lv { font-size: clamp(44px, 9vw, 76px); font-weight: 900; line-height: 1; background: linear-gradient(180deg,#fffbe6,#facc15 55%,#a16207); -webkit-background-clip: text; background-clip: text; color: transparent; filter: drop-shadow(0 0 18px rgba(250,204,21,.75)) drop-shadow(0 3px 0 #451a03); }
    .cu-stamp-tier { margin-top: 4px; font-size: 16px; font-weight: 900; color: #fff; letter-spacing: 2px; text-shadow: 0 0 10px rgba(250,204,21,.9); }
    .cu-stamp-hp { margin-top: 4px; font-size: 13px; font-weight: 700; color: #fde68a; }
    .cu-flash { position: absolute; inset: 0; z-index: 5; pointer-events: none; background: radial-gradient(circle at 50% 55%, #fffbe6 0%, rgba(253,224,71,.85) 25%, rgba(251,146,60,0) 70%); opacity: 0; }
    .cu-flash.go { animation: cuFlash .9s ease-out forwards; }
    @keyframes cuFlash { 0% { opacity: 0; } 8% { opacity: 1; } 100% { opacity: 0; } }
    .cu-skip { position: absolute; right: 16px; bottom: calc(14px + env(safe-area-inset-bottom)); z-index: 6; color: rgba(255,255,255,.55); font-size: 12px; }
    .cu-cine.shake canvas { animation: cuShake .42s linear; }
    @keyframes cuShake { 0%,100% { transform: translate(0,0); } 20% { transform: translate(-6px,3px); } 40% { transform: translate(5px,-4px); } 60% { transform: translate(-4px,-2px); } 80% { transform: translate(3px,3px); } }
    .castle-marker.cu-pop .castle-img { animation: cuPop 1.1s cubic-bezier(.2,1.6,.35,1); filter: drop-shadow(0 0 16px rgba(250,204,21,.95)) brightness(1.25); }
    @keyframes cuPop { 0% { transform: scale(0.4) translateY(20px); opacity: 0.2; } 55% { transform: scale(1.18); opacity: 1; } 100% { transform: scale(1); } }
    .castle-marker.cu-pop::after { content: ""; position: absolute; left: 50%; top: 58%; width: 150px; height: 60px; margin: -30px 0 0 -75px; border-radius: 50%; border: 3px solid #fde047; box-shadow: 0 0 24px #facc15; animation: cuRing 1.1s ease-out forwards; pointer-events: none; }
    @keyframes cuRing { from { transform: scale(0.2); opacity: 1; } to { transform: scale(1.6); opacity: 0; } }
  `;
  document.head.appendChild(st);
}

/**
 * 캐슬 업그레이드 시네마틱 재생
 * @param {{fromLevel:number,toLevel:number,castleName?:string,maxHp?:number,sfx?:object,onDone?:Function}} opts
 */
export async function playCastleUpgradeCinematic(opts = {}) {
  if (_active) { try { _active.finish(); } catch (_) {} }
  ensureStyle();
  const fromLevel = Math.max(1, Number(opts.fromLevel) || 1);
  const toLevel = Math.max(fromLevel + 1, Number(opts.toLevel) || fromLevel + 1);
  const fromTier = getCastleTier(fromLevel);
  const toTier = getCastleTier(toLevel);
  const tierChange = fromTier.key !== toTier.key;
  const sfx = opts.sfx || {};
  const short = reduceMotion();

  const dom = buildDom({ ...opts, fromLevel, toLevel });
  dom.querySelector(".cu-stamp-tier").textContent = `${toTier.name}${tierChange ? " 승급!" : " 강화"}`;
  document.body.appendChild(dom);
  requestAnimationFrame(() => dom.classList.add("on"));
  const statusEl = dom.querySelector(".cu-status");

  let finished = false;
  let raf = 0;
  let renderer = null;
  let cleanup3d = () => {};
  const finish = () => {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(raf);
    window.removeEventListener("keydown", onKey);
    dom.classList.add("out");
    setTimeout(() => {
      try { cleanup3d(); } catch (_) {}
      dom.remove();
      if (_active?.dom === dom) _active = null;
      try { opts.onDone?.(); } catch (_) {}
    }, 560);
  };
  const onKey = (e) => { if (e.key === "Escape" || e.key === " " || e.key === "Enter") finish(); };
  window.addEventListener("keydown", onKey);
  const openedAt = performance.now();
  dom.addEventListener("click", () => { if (performance.now() - openedAt > 500) finish(); });
  _active = { dom, finish };

  try { sfx.start?.(); } catch (_) {}

  let gNew, gOld = null;
  try {
    await loadLibs();
    const loads = [loadTierModel(toTier)];
    if (tierChange) loads.push(loadTierModel(fromTier));
    const res = await Promise.race([
      Promise.all(loads),
      new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 9000))
    ]);
    gNew = res[0];
    gOld = tierChange ? res[1] : res[0];
  } catch (e) {
    // 3D 로드 실패 시: 텍스트·섬광·축포 사운드만으로 축하
    statusEl.textContent = "🏰 업그레이드 완료!";
    setTimeout(() => {
      dom.querySelector(".cu-flash").classList.add("go");
      dom.querySelector(".cu-stamp").classList.add("show");
      try { sfx.complete?.(); } catch (_) {}
    }, 300);
    setTimeout(finish, 2600);
    return;
  }
  if (finished) return;

  // ---------- 3D 무대 구성 ----------
  const canvas = document.createElement("canvas");
  dom.prepend(canvas);
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.localClippingEnabled = true;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  renderer.setPixelRatio(dpr);
  const resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < h ? 52 : 38;
    camera.updateProjectionMatrix();
    const ps = (h * dpr * 0.5) / Math.tan((camera.fov * Math.PI) / 360);
    particles.points.material.uniforms.scale.value = ps;
    dust.points.material.uniforms.scale.value = ps;
  };

  const scene = new THREE.Scene();
  scene.background = makeSkyTexture();
  scene.fog = new THREE.Fog(0x1e1b4b, 9, 22);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 60);

  scene.add(new THREE.HemisphereLight(0xf8fafc, 0x312e81, 1.35));
  const key = new THREE.DirectionalLight(0xfff4e0, 2.2);
  key.position.set(4, 6, 3);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x93c5fd, 1.3);
  rim.position.set(-5, 3, -4);
  scene.add(rim);
  const glowLight = new THREE.PointLight(0xfbbf24, 0, 8, 1.6);
  glowLight.position.set(0, 0.6, 0);
  scene.add(glowLight);

  // 석조 원형 단상 + 바닥
  const ground = new THREE.Mesh(new THREE.CircleGeometry(14, 64), new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.16;
  scene.add(ground);
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.25, 0.16, 64), new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.85 }));
  dais.position.y = -0.08;
  scene.add(dais);
  const daisRim = new THREE.Mesh(new THREE.TorusGeometry(2.08, 0.035, 8, 96), new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.6, roughness: 0.35, emissive: 0x92400e, emissiveIntensity: 0.4 }));
  daisRim.rotation.x = Math.PI / 2;
  daisRim.position.y = 0.005;
  scene.add(daisRim);

  const runeTex = makeRuneTexture("#fbbf24");
  const rune = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), new THREE.MeshBasicMaterial({ map: runeTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  rune.rotation.x = -Math.PI / 2;
  rune.position.y = 0.012;
  scene.add(rune);

  // 황금 스캔 링 (건설 높이 표시)
  const glowTex = makeGlowTexture();
  const scanRing = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.0, 96), new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  scanRing.rotation.x = -Math.PI / 2;
  scene.add(scanRing);
  const scanDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshBasicMaterial({ map: glowTex, color: 0xfbbf24, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  scanDisc.rotation.x = -Math.PI / 2;
  scene.add(scanDisc);

  // 충격파 링
  const shock = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.0, 96), new THREE.MeshBasicMaterial({ color: 0xfff7d6, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  shock.rotation.x = -Math.PI / 2;
  shock.position.y = 0.03;
  scene.add(shock);

  // 하늘에서 내리는 빛기둥
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 1.6, 12, 48, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  beam.position.y = 6;
  scene.add(beam);

  const particles = makeParticles(glowTex, short ? 600 : 1400, true);
  const dust = makeParticles(glowTex, short ? 300 : 700, false);
  scene.add(dust.points);
  scene.add(particles.points);

  const oldC = makeCastleInstance(gOld, fromTier, fromLevel);
  const newC = makeCastleInstance(gNew, toTier, toLevel);
  scene.add(oldC.group);
  oldC.setClip(oldC.height + 1);
  newC.setClip(-0.01);
  if (tierChange) scene.add(newC.group);

  const camR = Math.max(3.6, 1.9 * Math.max(newC.radius, oldC.radius) + 2.4, Math.max(newC.height, oldC.height) * 2.6);
  const camH = Math.max(1.6, Math.max(newC.height, oldC.height) * 0.75 + 1.0);
  resize();
  window.addEventListener("resize", resize);

  cleanup3d = () => {
    window.removeEventListener("resize", resize);
    oldC.dispose(); newC.dispose();
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose?.();
      if (o.material && !Array.isArray(o.material)) { o.material.map?.dispose?.(); o.material.dispose?.(); }
    });
    scene.background?.dispose?.();
    renderer.dispose();
    renderer.forceContextLoss?.();
  };

  // 앰비언트 불티
  for (let i = 0; i < (short ? 40 : 90); i++) {
    const a = Math.random() * Math.PI * 2, r = 1.5 + Math.random() * 5;
    particles.spawn({ x: Math.cos(a) * r, y: Math.random() * 3, z: Math.sin(a) * r, vx: (Math.random() - 0.5) * 0.08, vy: 0.08 + Math.random() * 0.18, vz: (Math.random() - 0.5) * 0.08, life: 3 + Math.random() * 4, size: 0.05 + Math.random() * 0.06, color: "#fbbf24", color2: "#f97316", alpha: 0.7, flicker: true, delay: Math.random() * 1.5 });
  }

  const dustBurst = (radius, n, h = 0.05) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = radius * (0.5 + Math.random() * 0.6);
      dust.spawn({ x: Math.cos(a) * r, y: h + Math.random() * 0.15, z: Math.sin(a) * r, vx: Math.cos(a) * (0.4 + Math.random() * 0.9), vy: 0.15 + Math.random() * 0.5, vz: Math.sin(a) * (0.4 + Math.random() * 0.9), life: 1.2 + Math.random() * 1.2, size: 0.35 + Math.random() * 0.35, grow: 1.8, drag: 0.95, color: "#a8a29e", color2: "#57534e", alpha: 0.45 });
    }
  };
  const fireworks = (n) => {
    const palette = ["#fde047", "#f97316", "#fb7185", "#60a5fa", "#a78bfa", "#34d399"];
    for (let b = 0; b < n; b++) {
      const cx = (Math.random() - 0.5) * 5, cy = newC.height + 1.2 + Math.random() * 1.6, cz = (Math.random() - 0.5) * 3 - 1;
      const col = palette[(Math.random() * palette.length) | 0];
      const delay = b * 0.22 + Math.random() * 0.1;
      for (let i = 0; i < (short ? 40 : 80); i++) {
        const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u), sp = 1.6 + Math.random() * 1.0;
        particles.spawn({ x: cx, y: cy, z: cz, vx: s * Math.cos(th) * sp, vy: u * sp, vz: s * Math.sin(th) * sp, life: 1.1 + Math.random() * 0.6, size: 0.05, grav: 1.4, drag: 0.94, color: "#ffffff", color2: col, flicker: true, delay });
      }
    }
  };

  // ---------- 타임라인 ----------
  const T = short
    ? { intro: 0.3, sinkStart: 0.3, sinkEnd: 0.8, buildStart: 0.8, buildEnd: 1.9, done: 1.9, end: 3.2 }
    : tierChange
      ? { intro: 0.9, sinkStart: 0.9, sinkEnd: 1.8, buildStart: 1.9, buildEnd: 4.0, done: 4.0, end: 6.4 }
      : { intro: 0.9, sinkStart: 0.9, sinkEnd: 0.9, buildStart: 1.0, buildEnd: 2.9, done: 2.9, end: 5.2 };
  let started = performance.now();
  let last = started;
  let phase = "intro";
  let sankDust = false;
  let doneFired = false;
  const growTo = tierChange ? 1 : (newC.radius / Math.max(0.01, oldC.radius));

  statusEl.textContent = tierChange ? `⚒️ ${fromTier.name} 해체 중…` : "⚒️ 성벽 보강 공사 중…";

  const clock = typeof opts.__clock === "function" ? opts.__clock : null; // 테스트용 시간 주입
  const tick = (rafNow) => {
    if (finished) return;
    const now = clock ? started + clock() * 1000 : rafNow;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = (now - started) / 1000;

    // 카메라: 천천히 돌며 다가가고, 완공 순간 살짝 위로
    const orbit = -0.7 + t * 0.16;
    const pull = 1 - 0.18 * easeOut(clamp01(t / T.done));
    const lift = t > T.done ? 0.35 * easeOut(clamp01((t - T.done) / 1.2)) : 0;
    camera.position.set(Math.sin(orbit) * camR * pull, camH * pull + lift, Math.cos(orbit) * camR * pull);
    camera.lookAt(0, Math.max(newC.height, oldC.height) * 0.38, 0);

    // 룬 마법진
    rune.rotation.z += dt * 0.35;
    rune.material.opacity = Math.min(0.85, t / T.intro) * (t > T.done + 1.2 ? Math.max(0.25, 1 - (t - T.done - 1.2)) : 1);

    // 1) 옛 성 해체 (단계 변경 시): 땅속으로 가라앉음 — 지면(y=0) 아래는 잘라냄
    if (tierChange && t >= T.sinkStart && t < T.buildStart + 0.2) {
      const p = clamp01((t - T.sinkStart) / (T.sinkEnd - T.sinkStart));
      const e = easeInOut(p);
      oldC.group.position.y = -oldC.height * e * 1.02;
      oldC.group.position.x = (Math.random() - 0.5) * 0.04 * (1 - p);
      oldC.setGlow(0.25 * (1 - p));
      if (!sankDust) {
        sankDust = true;
        oldC.plane.normal.set(0, 1, 0);
        oldC.plane.constant = 0;
        dustBurst(oldC.radius * 1.1, short ? 50 : 120);
        dom.classList.remove("shake"); void dom.offsetWidth; dom.classList.add("shake");
        try { sfx.rumble?.(); } catch (_) {}
      }
      if (Math.random() < 0.6) dustBurst(oldC.radius, 3);
      if (p >= 1) oldC.group.visible = false;
    }

    // 2) 새 성 건설 (클리핑 평면이 아래에서 위로)
    if (t >= T.buildStart && t <= T.done + 0.05) {
      const p = clamp01((t - T.buildStart) / (T.buildEnd - T.buildStart));
      const e = easeInOut(p);
      if (phase !== "build") {
        phase = "build";
        statusEl.textContent = tierChange ? `🏗️ ${toTier.name} 건설 중…` : "✨ 황금 강화 중…";
        try { sfx.build?.(); } catch (_) {}
      }
      const target = tierChange ? newC : oldC;
      let sc = 1;
      if (!tierChange) {
        sc = 1 + (growTo - 1) * easeOut(p);
        oldC.group.scale.setScalar(sc);
      }
      const h = target.height * sc * e;
      if (tierChange) newC.setClip(h + 0.001);
      target.setGlow(0.32 * Math.sin(Math.PI * p) + 0.04);
      const rr = target.radius * sc * 1.05;
      scanRing.position.y = h + 0.01;
      scanRing.scale.setScalar(rr);
      scanRing.material.opacity = 0.95 * Math.min(1, p * 6) * Math.min(1, (1 - p) * 6 + 0.2);
      scanDisc.position.y = scanRing.position.y;
      scanDisc.scale.setScalar(rr * 1.25);
      scanDisc.material.opacity = 0.42 * scanRing.material.opacity;
      glowLight.position.y = scanRing.position.y;
      glowLight.intensity = 3 * scanRing.material.opacity;
      beam.material.opacity = 0.12 * Math.sin(Math.PI * p);
      // 스캔 링에서 떨어지는 황금 불꽃 & 바닥 먼지
      const n = short ? 2 : 5;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        particles.spawn({ x: Math.cos(a) * rr, y: scanRing.position.y, z: Math.sin(a) * rr, vx: Math.cos(a) * 0.5, vy: 0.3 + Math.random() * 0.4, vz: Math.sin(a) * 0.5, life: 0.6 + Math.random() * 0.4, size: 0.03 + Math.random() * 0.03, grav: 2.4, drag: 0.97, color: "#fffbe6", color2: "#f97316" });
      }
      if (tierChange && Math.random() < 0.35) dustBurst(rr * 0.9, 2);
    }

    // 3) 완공
    if (t >= T.done && !doneFired) {
      doneFired = true;
      phase = "done";
      scanRing.material.opacity = 0;
      scanDisc.material.opacity = 0;
      if (tierChange) newC.setClip(newC.height + 1);
      statusEl.style.opacity = "0";
      dom.querySelector(".cu-flash").classList.add("go");
      dom.querySelector(".cu-stamp").classList.add("show");
      dom.classList.remove("shake"); void dom.offsetWidth; dom.classList.add("shake");
      shock.material.opacity = 1;
      dustBurst((tierChange ? newC : oldC).radius * 1.2, short ? 40 : 90);
      fireworks(short ? 3 : 7);
      try { sfx.complete?.(); } catch (_) {}
    }
    if (doneFired) {
      const p = clamp01((t - T.done) / 1.0);
      shock.scale.setScalar(0.5 + p * 6);
      shock.material.opacity = Math.max(0, 1 - p);
      const g = Math.max(0, 1 - (t - T.done) / 1.4);
      (tierChange ? newC : oldC).setGlow(0.5 * g * g);
      glowLight.intensity = 4 * g;
      glowLight.position.y = 0.8;
      beam.material.opacity = 0.2 * g;
    }

    particles.update(dt);
    dust.update(dt);
    renderer.render(scene, camera);

    if (t >= T.end) { finish(); return; }
    raf = requestAnimationFrame(tick);
  };
  started = performance.now();
  last = started;
  raf = requestAnimationFrame(tick);
}
