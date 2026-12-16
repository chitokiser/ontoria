// 🏝️ 해골 보물섬 랜드마크 (제주도 ↔ 대마도 사이 대한해협) · v0.509
//  - 실제 크기(약 1.9km) 기준으로 지도 줌에 맞춰 섬 크기 스케일
//  - 캔버스 파티클: 파도 포말 링 · 수면 반짝임 · 횃불 불꽃/불씨 · 해골 눈 귀화 · 입 동굴 연기 ·
//    보물 금빛 반짝임 · 갈매기 선회 · 해무 · 떠다니는 황금 반딧불
//  - 화면 밖·저배율·탭 비활성 시 렌더 정지 (모바일 배터리 보호)

export const TREASURE_ISLE = {
  id: "skull_treasure_isle",
  name: "해골섬 · 망자의 보물섬",
  lat: 33.88,
  lng: 127.98,
  widthMeters: 1900,
  img: "../assets/images/worldmap/ocean/treasure_isle.webp?v=0.509",
  aspect: 772 / 1400
};

// 섬 이미지 좌표(fx, fy) ↔ 실제 지도 좌표 (이미지 앵커 = fx 0.5, fy 0.62, 가로 widthMeters)
function isleToLatLng(fx, fy) {
  const T = TREASURE_ISLE, W = T.widthMeters, H = W * T.aspect;
  const dx = (fx - 0.5) * W, dy = -(fy - 0.62) * H;
  return { lat: T.lat + dy / 111320, lng: T.lng + dx / (111320 * Math.cos((T.lat * Math.PI) / 180)) };
}
// 상륙 가능한 섬 땅: 해변·절벽 타원 + 정글·해골바위 타원
const ISLE_LAND = [
  { fx: 0.47, fy: 0.66, rx: 0.40, ry: 0.22 },
  { fx: 0.62, fy: 0.40, rx: 0.25, ry: 0.22 }
];
// 앞쪽 모래사장(난파선 해변) 정밀 다각형 — 모래가 끝나는 물가까지 걸어다닐 수 있음
const ISLE_BEACH = [[0.27, 0.56], [0.40, 0.51], [0.50, 0.51], [0.60, 0.55], [0.66, 0.62], [0.66, 0.72], [0.71, 0.80], [0.64, 0.88],
  [0.55, 0.925], [0.45, 0.905], [0.34, 0.85], [0.25, 0.80], [0.30, 0.70], [0.27, 0.62]];
// 해변을 밝히는 횃불 기둥 (모래사장 가장자리를 따라)
const BEACH_TORCHES = [[0.31, 0.60], [0.41, 0.545], [0.52, 0.55], [0.62, 0.60], [0.645, 0.71], [0.64, 0.83], [0.535, 0.885], [0.42, 0.865], [0.32, 0.78], [0.47, 0.70]];
function inPoly(x, y, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
// 섬 현지 시각 기준 밤 여부 (경도 15°당 1시간)
export function isTreasureIsleNight() {
  const h = (new Date().getUTCHours() + Math.round(TREASURE_ISLE.lng / 15) + 24) % 24;
  return h >= 18 || h < 6;
}
// 날씨 엔진 야간 조명용 광원: 해변 전체 은은한 빛 + 횃불마다 따뜻한 원
export function getTreasureIsleLights() {
  const out = [];
  const c = isleToLatLng(0.48, 0.72);
  out.push({ lat: c.lat, lng: c.lng, radiusM: 430, strength: 0.66, rgb: [255, 196, 120] });
  for (const [fx, fy] of BEACH_TORCHES) {
    const p = isleToLatLng(fx, fy);
    out.push({ lat: p.lat, lng: p.lng, radiusM: 135, strength: 0.6, flicker: true, rgb: [255, 170, 80] });
  }
  for (const [fx, fy] of TORCHES) {
    const p = isleToLatLng(fx, fy);
    out.push({ lat: p.lat, lng: p.lng, radiusM: 95, strength: 0.5, flicker: true, rgb: [255, 160, 70] });
  }
  for (const [fx, fy] of EYES) {
    const p = isleToLatLng(fx, fy);
    out.push({ lat: p.lat, lng: p.lng, radiusM: 80, strength: 0.4, flicker: true, rgb: [74, 222, 128] });
  }
  return out;
}

export function isTreasureIsleLand(lat, lng) {
  const T = TREASURE_ISLE, W = T.widthMeters, H = W * T.aspect;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  const dx = (lng - T.lng) * 111320 * Math.cos((T.lat * Math.PI) / 180);
  const dy = (lat - T.lat) * 111320;
  if (Math.abs(dx) > W || Math.abs(dy) > H) return false;
  const fx = 0.5 + dx / W, fy = 0.62 - dy / H;
  if (inPoly(fx, fy, ISLE_BEACH)) return true;
  return ISLE_LAND.some((e) => ((fx - e.fx) / e.rx) ** 2 + ((fy - e.fy) / e.ry) ** 2 <= 1);
}
// 🕳️ 해적 카지노 입구: 해변 뒤 절벽 아래 횃불 켜진 동굴 (v0.518 — 해골 입 동굴에서 이동)
export function getTreasureIsleCaveLatLng() { return isleToLatLng(0.533, 0.505); }
// 워프 도착 지점: 난파선 옆 모래 해변
export function getTreasureIsleWarpPoint() { return isleToLatLng(0.44, 0.70); }

// 이미지 기준(0~1) 특징점 위치
const TORCHES = [[0.360, 0.360], [0.513, 0.345], [0.381, 0.523], [0.496, 0.485], [0.300, 0.470]];
const EYES = [[0.546, 0.178], [0.604, 0.181]];
const MOUTH = [0.567, 0.327];
const GOLD = [[0.615, 0.575], [0.630, 0.566]];
const FLAGS = [[0.162, 0.300], [0.337, 0.278], [0.524, 0.522]];

let styleInjected = false;
function injectStyle() {
  if (styleInjected) return;
  styleInjected = true;
  const css = document.createElement("style");
  css.textContent = `
    .ti-wrap { background: none !important; border: none !important; }
    .ti-isle { position: relative; width: 100%; height: 100%; pointer-events: none; }
    .ti-isle img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain;
      filter: drop-shadow(0 10px 18px rgba(2,12,30,0.55)); user-select: none; -webkit-user-drag: none;
      animation: tiBob 7s ease-in-out infinite; }
    .ti-isle canvas { position: absolute; left: -12%; top: -14%; width: 124%; height: 128%; pointer-events: none; }
    .ti-isle .ti-under { position: absolute; left: -12%; top: -14%; width: 124%; height: 128%; pointer-events: none; }
    .ti-plate { position: absolute; left: 50%; bottom: -6px; transform: translate(-50%, 100%);
      white-space: nowrap; padding: 3px 10px; border-radius: 999px; font: 900 11px 'Noto Sans KR', sans-serif;
      color: #fde68a; background: rgba(15,23,42,0.82); border: 1px solid rgba(250,204,21,0.65); cursor: pointer;
      box-shadow: 0 0 12px rgba(250,204,21,0.35); text-shadow: 0 1px 2px #000; pointer-events: auto; }
    .ti-plate small { color: #94a3b8; font-weight: 700; margin-left: 4px; }
    @keyframes tiBob { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-0.6%); } }
  `;
  document.head.appendChild(css);
}

export function initTreasureIsle({ map, L, showBanner, distMeters, state } = {}) {
  if (!map || !L) return null;
  injectStyle();

  const T = TREASURE_ISLE;
  let marker = null, canvas = null, under = null, ctx = null, uctx = null;
  let rafId = 0, cssW = 0, cssH = 0, visible = false;
  const parts = { embers: [], smoke: [], glints: [], motes: [], gulls: [], mist: [], foam: [] };
  let lastT = 0;

  function metersPerPixel() {
    const z = map.getZoom();
    return (156543.03392 * Math.cos((T.lat * Math.PI) / 180)) / Math.pow(2, z);
  }
  function islandPx() {
    // v0.523: 상한 1500px → 9000px. 줌 17 이상에서 섬 그림이 실제 크기(1.9km)보다 작게 멈춰
    //         좌표 기준 표식(카지노 입구·환전상·해변 걷기 영역·횃불 빛)이 그림과 어긋나 위로 뜨던 문제 수정
    return Math.max(150, Math.min(9000, T.widthMeters / metersPerPixel()));
  }

  function buildIcon() {
    const w = Math.round(islandPx());
    const h = Math.round(w * T.aspect);
    cssW = w; cssH = h;
    return L.divIcon({
      className: "ti-wrap",
      html: `<div class="ti-isle" title="${T.name}">
        <canvas class="ti-under"></canvas>
        <img src="${T.img}" alt="${T.name}" draggable="false" />
        <canvas class="ti-fx"></canvas>
        <div class="ti-plate">🏴‍☠️ ${T.name}<small>대한해협</small></div>
      </div>`,
      iconSize: [w, h],
      iconAnchor: [w / 2, h * 0.62]
    });
  }

  function bindCanvases() {
    const el = marker?.getElement();
    if (!el) return;
    canvas = el.querySelector("canvas.ti-fx");
    under = el.querySelector("canvas.ti-under");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = cssW * 1.24, ph = cssH * 1.28;
    const scale = Math.min(dpr, 2000 / Math.max(1, pw));
    for (const c of [canvas, under]) {
      if (!c) continue;
      c.width = Math.max(1, Math.round(pw * scale));
      c.height = Math.max(1, Math.round(ph * scale));
    }
    ctx = canvas?.getContext("2d");
    uctx = under?.getContext("2d");
    // 캔버스는 섬 이미지보다 좌우 12%·상하 14% 넓게 깔림 → 섬 이미지 좌상단을 원점으로 맞춤
    for (const g of [ctx, uctx]) g?.setTransform(scale, 0, 0, scale, cssW * 0.12 * scale, cssH * 0.14 * scale);
    seed();
  }

  // 이미지 좌표 → 캔버스 좌표(섬 이미지 원점 기준 px)
  const P = (fx, fy) => [fx * cssW, fy * cssH];

  function seed() {
    for (const k of Object.keys(parts)) parts[k] = [];
    const s = cssW / 700;
    for (let i = 0; i < 26; i++) {
      // 수면 반짝임: 섬 둘레 타원 바깥 바다
      const a = Math.random() * Math.PI * 2, rr = 0.52 + Math.random() * 0.12;
      parts.glints.push({ x: cssW * (0.5 + Math.cos(a) * rr), y: cssH * (0.62 + Math.sin(a) * rr * 0.62), ph: Math.random() * 6.28, sp: 1.5 + Math.random() * 2.5, sz: (1.2 + Math.random() * 2) * s });
    }
    for (let i = 0; i < 14; i++) parts.motes.push({ x: cssW * (0.3 + Math.random() * 0.4), y: cssH * (0.25 + Math.random() * 0.45), vx: (Math.random() - 0.5) * 6, vy: -2 - Math.random() * 4, ph: Math.random() * 6.28, sz: (1 + Math.random() * 1.6) * s });
    for (let i = 0; i < 5; i++) parts.gulls.push({ cx: 0.35 + Math.random() * 0.4, cy: 0.05 + Math.random() * 0.25, r: 0.08 + Math.random() * 0.12, ph: Math.random() * 6.28, sp: 0.18 + Math.random() * 0.2, dir: Math.random() < 0.5 ? 1 : -1, flap: Math.random() * 6.28 });
    for (let i = 0; i < 4; i++) parts.mist.push({ x: Math.random() * cssW, y: cssH * (0.5 + Math.random() * 0.4), w: cssW * (0.12 + Math.random() * 0.08), sp: cssW * (0.006 + Math.random() * 0.008), a: 0.03 + Math.random() * 0.025 });
    for (let i = 0; i < 3; i++) parts.foam.push({ t: i / 3 });
  }

  function step(dt, t) {
    const s = cssW / 700;
    // 횃불 불씨
    for (const [fx, fy] of [...TORCHES, ...BEACH_TORCHES.map(([x, y]) => [x, y - 0.045])]) {
      if (Math.random() < dt * 7) {
        const [x, y] = P(fx, fy);
        parts.embers.push({ x: x + (Math.random() - 0.5) * 3 * s, y, vx: (Math.random() - 0.5) * 10 * s, vy: -(18 + Math.random() * 22) * s, life: 0, ttl: 0.8 + Math.random() * 0.9, sz: (0.8 + Math.random() * 1.3) * s });
      }
    }
    // 해골 입 동굴 연기
    if (Math.random() < dt * 1.6) {
      const [x, y] = P(MOUTH[0], MOUTH[1]);
      parts.smoke.push({ x: x + (Math.random() - 0.5) * 8 * s, y, vx: (4 + Math.random() * 6) * s, vy: -(8 + Math.random() * 7) * s, life: 0, ttl: 3.2 + Math.random() * 1.8, sz: (5 + Math.random() * 5) * s });
    }
    for (const e of parts.embers) { e.life += dt; e.x += (e.vx + Math.sin(t * 3 + e.y) * 6 * s) * dt; e.y += e.vy * dt; e.vy *= 0.985; }
    parts.embers = parts.embers.filter((e) => e.life < e.ttl).slice(-220);
    for (const m of parts.smoke) { m.life += dt; m.x += m.vx * dt; m.y += m.vy * dt; m.sz += 3 * s * dt; }
    parts.smoke = parts.smoke.filter((m) => m.life < m.ttl).slice(-40);
    for (const m of parts.motes) {
      m.x += (m.vx + Math.sin(t * 0.7 + m.ph) * 5) * dt * s; m.y += m.vy * dt * s;
      if (m.y < cssH * 0.08) { m.y = cssH * (0.55 + Math.random() * 0.15); m.x = cssW * (0.3 + Math.random() * 0.4); }
    }
    for (const c of parts.mist) { c.x += c.sp * dt * 6; if (c.x > cssW * 0.98) c.x = cssW * 0.02; }
    for (const f of parts.foam) { f.t += dt * 0.16; if (f.t > 1) f.t -= 1; }
  }

  function drawUnder(t) {
    const g = uctx; if (!g) return;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, under.width, under.height); g.restore();
    const cx = cssW * 0.5, cy = cssH * 0.66;
    // 섬 둘레로 밀려나가는 포말 링
    for (const f of parts.foam) {
      const k = 0.78 + f.t * 0.38;
      g.beginPath(); g.ellipse(cx, cy, cssW * 0.5 * k, cssH * 0.42 * k, 0, 0, Math.PI * 2);
      g.strokeStyle = `rgba(224,242,254,${Math.sin(f.t * Math.PI) * 0.3})`; g.lineWidth = Math.max(0.8, cssW * 0.0035 * (1 - f.t * 0.5));
      g.setLineDash([cssW * 0.008, cssW * 0.014, cssW * 0.02, cssW * 0.01]); g.lineDashOffset = -t * cssW * 0.01; g.stroke();
    }
    g.setLineDash([]);
    // 얕은 산호 바다 그라데이션
    g.save(); g.translate(cx, cy); g.scale(1, (cssH * 0.5) / (cssW * 0.6));
    const rg = g.createRadialGradient(0, 0, cssW * 0.2, 0, 0, cssW * 0.6);
    rg.addColorStop(0, "rgba(45,212,191,0.22)"); rg.addColorStop(0.6, "rgba(14,165,233,0.10)"); rg.addColorStop(1, "rgba(14,165,233,0)");
    g.fillStyle = rg; g.beginPath(); g.arc(0, 0, cssW * 0.6, 0, Math.PI * 2); g.fill();
    g.restore();
    // 수면 반짝임
    for (const gl of parts.glints) {
      const a = Math.max(0, Math.sin(t * gl.sp + gl.ph)); if (a < 0.2) continue;
      g.fillStyle = `rgba(255,255,255,${a * 0.85})`;
      g.fillRect(gl.x - gl.sz * 2.2, gl.y - gl.sz * 0.25, gl.sz * 4.4, gl.sz * 0.5);
      g.fillRect(gl.x - gl.sz * 0.25, gl.y - gl.sz * 1.2, gl.sz * 0.5, gl.sz * 2.4);
    }
  }

  function drawFx(t) {
    const g = ctx; if (!g) return;
    const s = cssW / 700;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); g.restore();

    // 해무
    for (const c of parts.mist) {
      // 캔버스 가장자리에서 잘리지 않도록 좌우 끝으로 갈수록 서서히 사라짐
      const edge = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (c.x + c.w * 0.2) / (cssW * 1.1)))));
      const ca = c.a * edge;
      if (ca < 0.005) continue;
      const mg = g.createRadialGradient(c.x, c.y, 2, c.x, c.y, c.w);
      mg.addColorStop(0, `rgba(226,232,240,${ca})`); mg.addColorStop(1, "rgba(226,232,240,0)");
      g.fillStyle = mg; g.beginPath(); g.ellipse(c.x, c.y, c.w, c.w * 0.32, 0, 0, Math.PI * 2); g.fill();
    }
    // 동굴 연기
    for (const m of parts.smoke) {
      const k = m.life / m.ttl, a = Math.sin(k * Math.PI) * 0.09;
      g.fillStyle = `rgba(148,163,184,${a})`; g.beginPath(); g.arc(m.x, m.y, m.sz, 0, Math.PI * 2); g.fill();
    }

    // 🔥 해변 횃불 기둥 (나무 장대 + 쇠 바구니)
    const night = isTreasureIsleNight();
    for (const [fx, fy] of BEACH_TORCHES) {
      const [x, y] = P(fx, fy);
      const hgt = 0.045 * cssH;
      g.strokeStyle = "rgba(41,24,12,0.95)"; g.lineWidth = Math.max(1.2, 2.2 * s); g.lineCap = "round";
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - hgt); g.stroke();
      g.fillStyle = "rgba(30,20,12,0.95)";
      g.beginPath(); g.ellipse(x, y - hgt, 3.2 * s, 1.8 * s, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(0,0,0,0.28)"; g.beginPath(); g.ellipse(x + 2 * s, y + 1 * s, 4 * s, 1.6 * s, 0, 0, Math.PI * 2); g.fill();
    }

    g.save(); g.globalCompositeOperation = "lighter";
    // 모래사장 횃불 빛 웅덩이 (밤에는 더 넓고 밝게)
    for (let i = 0; i < BEACH_TORCHES.length; i++) {
      const [x, y] = P(BEACH_TORCHES[i][0], BEACH_TORCHES[i][1]);
      const fl = 0.85 + 0.15 * Math.sin(t * 9 + i * 1.9);
      const R = (night ? 0.15 : 0.07) * cssW * fl;
      g.save(); g.translate(x, y); g.scale(1, 0.55);
      const pg = g.createRadialGradient(0, 0, 1, 0, 0, R);
      pg.addColorStop(0, `rgba(255,190,110,${(night ? 0.30 : 0.12) * fl})`);
      pg.addColorStop(0.35, `rgba(251,160,80,${(night ? 0.16 : 0.06) * fl})`);
      pg.addColorStop(0.7, `rgba(251,146,60,${(night ? 0.05 : 0.02) * fl})`);
      pg.addColorStop(1, "rgba(251,146,60,0)");
      g.fillStyle = pg; g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    // 해변 횃불 불꽃
    for (let i = 0; i < BEACH_TORCHES.length; i++) {
      const [x, y0] = P(BEACH_TORCHES[i][0], BEACH_TORCHES[i][1]);
      const y = y0 - 0.045 * cssH - 2 * s;
      const fl = 0.75 + 0.25 * Math.sin(t * 14 + i * 2.7) + 0.1 * Math.sin(t * 31 + i);
      const r = (night ? 14 : 10) * s * fl;
      const tg = g.createRadialGradient(x, y, 0.5, x, y, r);
      tg.addColorStop(0, `rgba(255,245,190,${0.95 * fl})`); tg.addColorStop(0.35, `rgba(251,146,60,${0.6 * fl})`); tg.addColorStop(1, "rgba(234,88,12,0)");
      g.fillStyle = tg; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      // 흔들리는 불꽃 혀
      g.fillStyle = `rgba(255,220,130,${0.85 * fl})`;
      const sway = Math.sin(t * 8 + i) * 1.2 * s;
      g.beginPath(); g.moveTo(x - 2.4 * s, y + 1.5 * s); g.quadraticCurveTo(x + sway, y - 7 * s * fl, x + 2.4 * s, y + 1.5 * s); g.closePath(); g.fill();
    }
    // 해골 눈 귀화 (청록빛 맥동)
    const eyeA = 0.45 + 0.35 * Math.sin(t * 2.2) + 0.15 * Math.sin(t * 7.3);
    for (const [fx, fy] of EYES) {
      const [x, y] = P(fx, fy), r = 26 * s;
      const eg = g.createRadialGradient(x, y, 1, x, y, r);
      eg.addColorStop(0, `rgba(134,239,172,${eyeA})`); eg.addColorStop(0.45, `rgba(34,197,94,${eyeA * 0.45})`); eg.addColorStop(1, "rgba(34,197,94,0)");
      g.fillStyle = eg; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    // 횃불 불꽃
    for (let i = 0; i < TORCHES.length; i++) {
      const [x, y] = P(TORCHES[i][0], TORCHES[i][1]);
      const fl = 0.75 + 0.25 * Math.sin(t * 13 + i * 2.1) + 0.12 * Math.sin(t * 29 + i);
      const r = 15 * s * fl;
      const tg = g.createRadialGradient(x, y - 2 * s, 0.5, x, y - 2 * s, r);
      tg.addColorStop(0, `rgba(255,237,160,${0.95 * fl})`); tg.addColorStop(0.35, `rgba(251,146,60,${0.55 * fl})`); tg.addColorStop(1, "rgba(234,88,12,0)");
      g.fillStyle = tg; g.beginPath(); g.arc(x, y - 2 * s, r, 0, Math.PI * 2); g.fill();
    }
    // 불씨
    for (const e of parts.embers) {
      const k = 1 - e.life / e.ttl;
      g.fillStyle = `rgba(253,186,116,${k})`; g.beginPath(); g.arc(e.x, e.y, e.sz * (0.6 + k * 0.6), 0, Math.PI * 2); g.fill();
    }
    // 보물 금빛 반짝임 (십자 별)
    for (let i = 0; i < GOLD.length; i++) {
      const [x, y] = P(GOLD[i][0], GOLD[i][1]);
      const tw = Math.max(0, Math.sin(t * 3.1 + i * 1.7));
      const gg = g.createRadialGradient(x, y, 0.5, x, y, 16 * s);
      gg.addColorStop(0, `rgba(253,224,71,${0.55 + tw * 0.3})`); gg.addColorStop(1, "rgba(253,224,71,0)");
      g.fillStyle = gg; g.beginPath(); g.arc(x, y, 16 * s, 0, Math.PI * 2); g.fill();
      if (tw > 0.55) {
        const L2 = 11 * s * tw;
        g.strokeStyle = `rgba(255,251,235,${tw})`; g.lineWidth = Math.max(0.8, 1.2 * s);
        g.beginPath(); g.moveTo(x - L2, y); g.lineTo(x + L2, y); g.moveTo(x, y - L2); g.lineTo(x, y + L2); g.stroke();
      }
    }
    // 떠다니는 황금 반딧불
    for (const m of parts.motes) {
      const a = 0.35 + 0.45 * Math.abs(Math.sin(t * 1.7 + m.ph));
      g.fillStyle = `rgba(254,240,138,${a})`; g.beginPath(); g.arc(m.x, m.y, m.sz, 0, Math.PI * 2); g.fill();
    }
    g.restore();

    // 해적 깃발 펄럭임 (작은 흔들리는 리본 하이라이트)
    for (let i = 0; i < FLAGS.length; i++) {
      const [x, y] = P(FLAGS[i][0], FLAGS[i][1]);
      const wv = Math.sin(t * 6 + i * 1.3);
      g.strokeStyle = "rgba(15,23,42,0.55)"; g.lineWidth = Math.max(0.8, 1.1 * s);
      g.beginPath(); g.moveTo(x + 10 * s, y); g.quadraticCurveTo(x + 16 * s, y + wv * 3 * s, x + 22 * s, y + wv * 1.5 * s); g.stroke();
    }
    // 갈매기 선회
    for (const b of parts.gulls) {
      const ang = t * b.sp * b.dir + b.ph;
      const x = cssW * (b.cx + Math.cos(ang) * b.r), y = cssH * (b.cy + Math.sin(ang) * b.r * 0.45);
      const fl = Math.sin(t * 9 + b.flap) * 0.7;
      const w = 7 * s;
      g.strokeStyle = "rgba(248,250,252,0.92)"; g.lineWidth = Math.max(1, 1.4 * s); g.lineCap = "round";
      g.beginPath(); g.moveTo(x - w, y - w * 0.3 * fl); g.quadraticCurveTo(x - w * 0.45, y - w * 0.6, x, y); g.quadraticCurveTo(x + w * 0.45, y - w * 0.6, x + w, y - w * 0.3 * fl); g.stroke();
    }
  }

  function loop(ts) {
    rafId = 0;
    if (!visible || document.hidden) return;
    const t = ts * 0.001;
    const dt = lastT ? Math.min(0.05, t - lastT) : 0.016;
    lastT = t;
    step(dt, t);
    drawUnder(t);
    drawFx(t);
    rafId = requestAnimationFrame(loop);
  }

  function updateVisibility() {
    if (!marker) return;
    const z = map.getZoom();
    const inView = map.getBounds().pad(0.3).contains([T.lat, T.lng]);
    const show = z >= 6 && inView;
    const el = marker.getElement();
    if (el) el.style.display = z >= 6 ? "" : "none";
    if (show && !visible) { visible = true; lastT = 0; if (!rafId) rafId = requestAnimationFrame(loop); }
    else if (!show && visible) { visible = false; if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } }
  }

  function rebuild() {
    if (!marker) return;
    marker.setIcon(buildIcon());
    bindCanvases();
    bindPlate();
    updateVisibility();
  }

  // 섬 그림은 클릭을 막지 않음(모래사장 클릭 = 이동) · 이름표만 클릭하면 설명
  marker = L.marker([T.lat, T.lng], { icon: buildIcon(), zIndexOffset: 650, keyboard: false, riseOnHover: false, interactive: false }).addTo(map);
  bindCanvases();
  function onPlateClick(e) {
    try { L.DomEvent.stop(e); } catch (_) {}
    let distTxt = "";
    try {
      const p = state?.pos;
      if (p && typeof distMeters === "function") {
        const d = distMeters(p.lat, p.lng, T.lat, T.lng);
        distTxt = d >= 1000 ? ` · 현재 위치에서 ${(d / 1000).toFixed(1)}km` : ` · ${Math.round(d)}m`;
      }
    } catch (_) {}
    showBanner?.(`🏴‍☠️ ${T.name} — 제주도와 대마도 사이 대한해협에 숨겨진 해적들의 은신처. 해골 바위 동굴 속에 전설의 보물이 잠들어 있다는 소문이...${distTxt}`, 5200);
  }
  function bindPlate() {
    const plate = marker?.getElement()?.querySelector(".ti-plate");
    if (plate && !plate._tiBound) {
      plate._tiBound = true;
      plate.addEventListener("click", onPlateClick);
      try { L.DomEvent.disableClickPropagation(plate); } catch (_) {}
    }
  }
  bindPlate();
  map.on("zoomend", rebuild);
  map.on("moveend", updateVisibility);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { visible = false; updateVisibility(); } });
  updateVisibility();

  return {
    getMarker: () => marker,
    getLights: getTreasureIsleLights,
    focus: () => map.setView([T.lat, T.lng], Math.max(map.getZoom(), 13))
  };
}
