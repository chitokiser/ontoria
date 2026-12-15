// ============================================================
// ⚔️ 전투 연출 HD 엔진 (v0.480)
//  - 고해상도(DPR) 캔버스 + 가산(lighter) 블렌딩 글로우 파티클
//    · 파티클: glow(부드러운 발광) / spark(속도 방향 잔상 스트릭) / shard(회전 결정) /
//      smoke(연기) / plus(힐 십자) / chevron(버프 화살표), 색 램프(백열→주황→적→암적)
//    · 이펙트: 지면 마법진(rune) / 원근 충격파 링 / 그라디언트 초승달 검기 /
//      프랙탈 분기 낙뢰 / 지면 빙결 가시 / 운석 낙하 궤적 / 빛기둥 / 화살 궤적
//  - 지도가 움직여도 이펙트가 월드 위치에 붙어 따라감 (팬 추적)
//  - 캐릭터 시전 모션(fxCastPose): 근접 예비동작→베기, 주문 부양+오라, 메테오 도약→내려찍기
//  - 어택스톱(Hitstop), 피해 숫자, 넉백, 돌진, 피격, 처치 연출 유지 · 유휴 시 rAF 자동 정지
//  - prefers-reduced-motion 사용자는 파티클 수 절반 · 시전 모션 생략
// ============================================================

let _map = null;
let _layer = null;
let _canvas = null;
let _ctx = null;
let _rafId = 0;
let _lastTs = 0;
let _hitstopUntil = 0;
let _dpr = 1;
let _cssW = 0;
let _cssH = 0;
let _refLL = null;
let _refPt = null;
let _swingFlip = 1;

const MAX_LIVE = 140;
let live = 0;

const parts = [];
const effs = [];
const MAX_PARTS = 700;

const TAU = Math.PI * 2;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const rand = (a, b) => a + Math.random() * (b - a);
const ease = {
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  outQuint: (t) => 1 - Math.pow(1 - t, 5),
  inQuad: (t) => t * t,
  inCubic: (t) => t * t * t,
  outBack: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
};

const FIRE_RAMP = ["#fffbe6", "#fde047", "#fb923c", "#ef4444", "#7f1d1d"];
const ICE_RAMP = ["#ffffff", "#e0f2fe", "#67e8f9", "#0ea5e9"];

// ------------------------------------------------------------
// 색상 & 스프라이트 캐시
// ------------------------------------------------------------
const _rgbCache = new Map();
function rgb(c) {
  const key = String(c || "#ffffff");
  let o = _rgbCache.get(key);
  if (o) return o;
  o = { r: 255, g: 255, b: 255 };
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(key.trim());
  if (m) {
    let h = m[1];
    if (h.length === 3) h = h.split("").map((x) => x + x).join("");
    const n = parseInt(h, 16);
    o = { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  _rgbCache.set(key, o);
  return o;
}
function rgba(c, a) {
  const o = rgb(c);
  return `rgba(${o.r},${o.g},${o.b},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}
function lighten(c, t) {
  const o = rgb(c);
  const f = (v) => Math.round(v + (255 - v) * t).toString(16).padStart(2, "0");
  return `#${f(o.r)}${f(o.g)}${f(o.b)}`;
}

const _glowCache = new Map();
function glowSprite(c) {
  let s = _glowCache.get(c);
  if (s) return s;
  s = document.createElement("canvas");
  s.width = s.height = 64;
  const g = s.getContext("2d");
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  const o = rgb(c);
  const core = `rgba(${Math.round(o.r + (255 - o.r) * 0.75)},${Math.round(o.g + (255 - o.g) * 0.75)},${Math.round(o.b + (255 - o.b) * 0.75)},1)`;
  gr.addColorStop(0, core);
  gr.addColorStop(0.16, rgba(c, 0.95));
  gr.addColorStop(0.42, rgba(c, 0.32));
  gr.addColorStop(1, rgba(c, 0));
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  _glowCache.set(c, s);
  return s;
}

let _smokeSprite = null;
function smokeSprite() {
  if (_smokeSprite) return _smokeSprite;
  const s = document.createElement("canvas");
  s.width = s.height = 64;
  const g = s.getContext("2d");
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(64,56,52,0.55)");
  gr.addColorStop(0.5, "rgba(48,42,40,0.25)");
  gr.addColorStop(1, "rgba(30,26,24,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  _smokeSprite = s;
  return s;
}

// ------------------------------------------------------------
// 초기화
// ------------------------------------------------------------
export function initCombatFx(map) {
  _map = map;
  const container = map.getContainer();
  _layer = document.createElement("div");
  _layer.className = "cfx-layer";
  container.appendChild(_layer);

  if (!document.getElementById("cfxMountedAtkStyle")) {
    const st = document.createElement("style");
    st.id = "cfxMountedAtkStyle";
    st.textContent = `
      @keyframes cfxMountSwordR {
        0%   { transform: translate(0, 0) rotate(0deg) scale(1); }
        25%  { transform: translate(-4px, -7px) rotate(-11deg) scale(1.08); }
        55%  { transform: translate(11px, -3px) rotate(13deg) scale(1.13); filter: brightness(1.35) drop-shadow(0 0 10px rgba(250,204,21,0.85)); }
        100% { transform: translate(0, 0) rotate(0deg) scale(1); }
      }
      @keyframes cfxMountSwordL {
        0%   { transform: translate(0, 0) rotate(0deg) scale(1); }
        25%  { transform: translate(4px, -7px) rotate(11deg) scale(1.08); }
        55%  { transform: translate(-11px, -3px) rotate(-13deg) scale(1.13); filter: brightness(1.35) drop-shadow(0 0 10px rgba(250,204,21,0.85)); }
        100% { transform: translate(0, 0) rotate(0deg) scale(1); }
      }
      @keyframes cfxMountBowR {
        0%   { transform: translate(0, 0) rotate(0deg) scale(1); }
        35%  { transform: translate(-7px, -4px) rotate(-8deg) scale(1.06); filter: brightness(1.25) drop-shadow(0 0 9px rgba(103,232,249,0.85)); }
        65%  { transform: translate(5px, -1px) rotate(5deg) scale(1.04); }
        100% { transform: translate(0, 0) rotate(0deg) scale(1); }
      }
      @keyframes cfxMountBowL {
        0%   { transform: translate(0, 0) rotate(0deg) scale(1); }
        35%  { transform: translate(7px, -4px) rotate(8deg) scale(1.06); filter: brightness(1.25) drop-shadow(0 0 9px rgba(103,232,249,0.85)); }
        65%  { transform: translate(-5px, -1px) rotate(-5deg) scale(1.04); }
        100% { transform: translate(0, 0) rotate(0deg) scale(1); }
      }
      @keyframes cfxMountSlashPop {
        0%   { opacity: 0; transform: translate(-50%, -50%) scale(0.45) rotate(-32deg); }
        30%  { opacity: 1; transform: translate(-50%, -50%) scale(1.18) rotate(8deg); }
        100% { opacity: 0; transform: translate(-50%, -50%) scale(1.42) rotate(36deg); }
      }
      .wm-marker.mount-atk-sword-r > img { animation: cfxMountSwordR 0.34s cubic-bezier(0.22, 1, 0.36, 1) !important; }
      .wm-marker.mount-atk-sword-l > img { animation: cfxMountSwordL 0.34s cubic-bezier(0.22, 1, 0.36, 1) !important; }
      .wm-marker.mount-atk-bow-r > img   { animation: cfxMountBowR 0.32s cubic-bezier(0.22, 1, 0.36, 1) !important; }
      .wm-marker.mount-atk-bow-l > img   { animation: cfxMountBowL 0.32s cubic-bezier(0.22, 1, 0.36, 1) !important; }
      .mount-wpn-fx {
        position: absolute; top: 38%; left: 50%; width: 76px; height: 76px;
        pointer-events: none; z-index: 12;
        animation: cfxMountSlashPop 0.32s ease-out forwards;
      }
      .mount-wpn-fx.flip { transform: translate(-50%, -50%) scaleX(-1); }

      /* ✨ 스킬 시전 캐릭터 모션 (v0.480) */
      @keyframes cfxPoseMelee {
        0%   { transform: translate(0,0) scale(1); }
        28%  { transform: translate(calc(var(--pdx) * -3px), 2px) scale(1.07, 0.9); }
        50%  { transform: translate(calc(var(--pdx) * 6px), -4px) scale(0.94, 1.1); filter: brightness(1.55) drop-shadow(0 0 10px var(--pc)); }
        100% { transform: translate(0,0) scale(1); filter: none; }
      }
      @keyframes cfxPoseSpell {
        0%   { transform: translateY(0) scale(1); }
        22%  { transform: translateY(3px) scale(1.05, 0.93); }
        48%  { transform: translateY(-8px) scale(0.97, 1.07); filter: brightness(1.45) drop-shadow(0 0 14px var(--pc)); }
        78%  { transform: translateY(-5px) scale(1.01); filter: brightness(1.2) drop-shadow(0 0 8px var(--pc)); }
        100% { transform: translateY(0) scale(1); filter: none; }
      }
      @keyframes cfxPoseSlam {
        0%   { transform: translateY(0) scale(1); }
        18%  { transform: translateY(3px) scale(1.08, 0.88); }
        46%  { transform: translateY(-20px) scale(0.92, 1.1); filter: brightness(1.3) drop-shadow(0 0 12px var(--pc)); }
        60%  { transform: translateY(3px) scale(1.16, 0.84); filter: brightness(1.8) drop-shadow(0 0 18px var(--pc)); }
        78%  { transform: translateY(-2px) scale(0.98, 1.03); }
        100% { transform: translateY(0) scale(1); filter: none; }
      }
      @keyframes cfxPoseAura {
        0%   { opacity: 0; transform: scale(0.3); }
        25%  { opacity: 0.95; transform: scale(1); }
        100% { opacity: 0; transform: scale(1.6); }
      }
      .wm-marker.cfx-pose-melee { animation: cfxPoseMelee 0.38s cubic-bezier(.3,.7,.25,1) !important; transform-origin: 50% 78%; }
      .wm-marker.cfx-pose-spell { animation: cfxPoseSpell 0.62s cubic-bezier(.3,.7,.3,1) !important; transform-origin: 50% 78%; }
      .wm-marker.cfx-pose-slam  { animation: cfxPoseSlam 0.7s cubic-bezier(.3,.7,.3,1) !important; transform-origin: 50% 78%; }
      .cfx-pose-aura {
        position: absolute; left: 50%; top: 40px; width: 78px; height: 28px; margin: -14px 0 0 -39px;
        border-radius: 50%; pointer-events: none; z-index: -1; mix-blend-mode: screen;
        background: radial-gradient(ellipse, var(--pc) 0%, color-mix(in srgb, var(--pc) 35%, transparent) 45%, transparent 72%);
        animation: cfxPoseAura 0.65s ease-out forwards;
      }
    `;
    document.head.appendChild(st);
  }

  _canvas = document.createElement("canvas");
  _canvas.className = "cfx-pixelfx-canvas";
  _canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:690;";
  container.appendChild(_canvas);
  _ctx = _canvas.getContext("2d");
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);
  try {
    map.on("resize", resizeCanvas);
    // 줌이 바뀌면 화면 좌표가 크게 어긋나므로 진행 중 이펙트를 정리
    map.on("zoomstart", () => { parts.length = 0; effs.length = 0; });
  } catch (_) {}
}

function resizeCanvas() {
  if (!_canvas || !_map) return;
  const c = _map.getContainer();
  _cssW = Math.max(1, c.clientWidth || window.innerWidth);
  _cssH = Math.max(1, c.clientHeight || window.innerHeight);
  _dpr = Math.min(2, window.devicePixelRatio || 1);
  _canvas.width = Math.max(1, Math.floor(_cssW * _dpr));
  _canvas.height = Math.max(1, Math.floor(_cssH * _dpr));
  if (_ctx) {
    _ctx.setTransform(_dpr, 0, 0, _dpr, 0, 0);
    _ctx.imageSmoothingEnabled = true;
  }
}

// ------------------------------------------------------------
// 렌더 루프 (지도 팬 추적 포함)
// ------------------------------------------------------------
function trackPan() {
  if (!_map) return;
  if (!_refLL) {
    _refLL = _map.getCenter();
    _refPt = _map.latLngToContainerPoint(_refLL);
    return;
  }
  const p = _map.latLngToContainerPoint(_refLL);
  const dx = p.x - _refPt.x;
  const dy = p.y - _refPt.y;
  _refPt = p;
  if (!dx && !dy) return;
  if (Math.abs(dx) > 600 || Math.abs(dy) > 600) { parts.length = 0; effs.length = 0; return; }
  for (const q of parts) { q.x += dx; q.y += dy; }
  for (const e of effs) {
    e.x += dx; e.y += dy;
    if (e.tx != null) { e.tx += dx; e.ty += dy; }
    if (e.sx != null) { e.sx += dx; e.sy += dy; }
  }
}

function startLoop() {
  if (_rafId || !_ctx) return;
  _refLL = null;
  trackPan();
  _lastTs = performance.now();
  _rafId = requestAnimationFrame(step);
}

function step(ts) {
  let dt = Math.min(0.05, Math.max(0.001, (ts - _lastTs) / 1000));
  _lastTs = ts;
  trackPan();
  // 어택스톱(Hitstop) 중에는 시간을 멈춰 타격 순간을 강조 (그리기는 유지)
  if (ts < _hitstopUntil) dt = 0;
  render(dt);
  if (parts.length > 0 || effs.length > 0) {
    _rafId = requestAnimationFrame(step);
  } else {
    _rafId = 0;
    if (_ctx) _ctx.clearRect(0, 0, _cssW, _cssH);
  }
}

function render(dt) {
  const ctx = _ctx;
  if (!ctx) return;
  ctx.clearRect(0, 0, _cssW, _cssH);

  for (let i = effs.length - 1; i >= 0; i--) {
    const e = effs[i];
    e.age += dt;
    if (e.age < 0) continue; // 지연 시작
    if (e.age >= e.dur) { effs.splice(i, 1); continue; }
    const p = e.age / e.dur;
    const fn = DRAW[e.type];
    if (fn) {
      ctx.save();
      fn(ctx, e, p, dt);
      ctx.restore();
    }
  }

  for (let i = parts.length - 1; i >= 0; i--) {
    const q = parts[i];
    q.age += dt;
    if (q.age < 0) continue;
    if (q.age >= q.life) { parts.splice(i, 1); continue; }
    const k = Math.pow(q.drag, dt * 60);
    q.vx *= k;
    q.vy = q.vy * k + q.grav * dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.rot += q.vr * dt;
    drawParticle(ctx, q);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

// ------------------------------------------------------------
// 파티클
// ------------------------------------------------------------
function P(o) {
  if (parts.length >= MAX_PARTS) return;
  parts.push({
    x: o.x, y: o.y,
    vx: o.vx || 0, vy: o.vy || 0,
    size: o.size || 4,
    color: o.color || "#ffffff",
    ramp: o.ramp || null,
    life: Math.max(0.05, o.life || 0.5),
    age: -(o.delay || 0),
    grav: o.grav || 0,
    drag: o.drag ?? 0.94,
    kind: o.kind || "glow",
    rot: o.rot ?? Math.random() * TAU,
    vr: o.vr || 0,
    grow: o.grow || 0,
    alpha: o.alpha ?? 1,
    flicker: Boolean(o.flicker),
    stretch: o.stretch || 0.05,
    seed: Math.random() * 100
  });
  startLoop();
}

function drawParticle(ctx, q) {
  const lf = 1 - q.age / q.life; // 1 → 0
  let a = q.alpha * (q.kind === "smoke" ? Math.sin(Math.PI * (1 - lf)) : Math.pow(lf, 0.8));
  if (q.age < 0.04 && q.kind !== "spark") a *= q.age / 0.04;
  if (q.flicker) a *= 0.55 + 0.45 * Math.sin(q.age * 38 + q.seed);
  if (a <= 0.003) return;
  let col = q.color;
  if (q.ramp) col = q.ramp[Math.min(q.ramp.length - 1, Math.floor((1 - lf) * q.ramp.length))];
  const s = Math.max(0.5, q.size * (1 + q.grow * (1 - lf)));
  ctx.globalAlpha = Math.min(1, a);

  switch (q.kind) {
    case "spark": {
      const sp = Math.hypot(q.vx, q.vy);
      const len = Math.max(2, Math.min(70, sp * q.stretch));
      const ux = sp > 0.01 ? q.vx / sp : 1;
      const uy = sp > 0.01 ? q.vy / sp : 0;
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      ctx.strokeStyle = col;
      ctx.lineWidth = s;
      ctx.beginPath();
      ctx.moveTo(q.x - ux * len, q.y - uy * len);
      ctx.lineTo(q.x, q.y);
      ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = Math.max(0.6, s * 0.4);
      ctx.beginPath();
      ctx.moveTo(q.x - ux * len * 0.45, q.y - uy * len * 0.45);
      ctx.lineTo(q.x, q.y);
      ctx.stroke();
      break;
    }
    case "shard": {
      ctx.globalCompositeOperation = "lighter";
      ctx.save();
      ctx.translate(q.x, q.y);
      ctx.rotate(q.rot);
      const w = s * 0.42, h = s * 1.25;
      const g = ctx.createLinearGradient(0, -h, 0, h);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(1, rgba(col, 0.35));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -h); ctx.lineTo(w, 0); ctx.lineTo(0, h); ctx.lineTo(-w, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }
    case "smoke": {
      ctx.globalCompositeOperation = "source-over";
      ctx.drawImage(smokeSprite(), q.x - s, q.y - s, s * 2, s * 2);
      break;
    }
    case "plus": {
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(glowSprite(col), q.x - s * 1.6, q.y - s * 1.6, s * 3.2, s * 3.2);
      ctx.fillStyle = "#ffffff";
      const t = Math.max(1, s * 0.32);
      ctx.fillRect(q.x - s, q.y - t / 2, s * 2, t);
      ctx.fillRect(q.x - t / 2, q.y - s, t, s * 2);
      break;
    }
    case "chevron": {
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(1.5, s * 0.4);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(q.x - s, q.y + s * 0.55);
      ctx.lineTo(q.x, q.y - s * 0.45);
      ctx.lineTo(q.x + s, q.y + s * 0.55);
      ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = Math.max(0.8, s * 0.15);
      ctx.stroke();
      break;
    }
    default: {
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(glowSprite(col), q.x - s, q.y - s, s * 2, s * 2);
    }
  }
}

// ------------------------------------------------------------
// 이펙트 (지오메트리)
// ------------------------------------------------------------
function E(o) {
  effs.push(Object.assign({ age: -(o.delay || 0), seed: Math.random() * 1000, alpha: 1, sq: 0.55 }, o));
  startLoop();
}

function genBoltPath(x0, y0, x1, y1, disp) {
  let pts = [[x0, y0], [x1, y1]];
  let d = disp;
  for (let it = 0; it < 5; it++) {
    const next = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1];
      const [bx, by] = pts[i];
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const nx = -(by - ay) / len, ny = (bx - ax) / len;
      const off = (Math.random() - 0.5) * d;
      next.push([(ax + bx) / 2 + nx * off, (ay + by) / 2 + ny * off]);
      next.push(pts[i]);
    }
    pts = next;
    d *= 0.52;
  }
  return pts;
}

function strokePath(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
}

const DRAW = {
  // 지면 충격파 (원근 타원)
  ring(ctx, e, p) {
    const t = ease.outCubic(p);
    const rx = e.r0 + (e.r - e.r0) * t;
    const a = Math.pow(1 - p, 1.4) * e.alpha;
    ctx.globalCompositeOperation = "lighter";
    ctx.translate(e.x, e.y);
    ctx.scale(1, e.sq);
    if (e.fill) {
      const g = ctx.createRadialGradient(0, 0, rx * 0.2, 0, 0, rx);
      g.addColorStop(0, rgba(e.color, 0));
      g.addColorStop(0.8, rgba(e.color, a * 0.18));
      g.addColorStop(1, rgba(e.color, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = rgba(e.color, a);
    ctx.lineWidth = Math.max(0.6, e.w * (1 - p * 0.8));
    ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba("#ffffff", a * 0.7);
    ctx.lineWidth = Math.max(0.5, e.w * 0.3 * (1 - p));
    ctx.beginPath(); ctx.arc(0, 0, rx * 0.97, 0, TAU); ctx.stroke();
  },

  // 섬광
  flash(ctx, e, p) {
    const s = e.r * (0.55 + 0.6 * ease.outCubic(p));
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = Math.pow(1 - p, 2) * e.alpha;
    ctx.drawImage(glowSprite(e.color), e.x - s, e.y - s, s * 2, s * 2);
  },

  // 지면 마법진: 이중 링 + 회전 눈금 + 역회전 육망성 + 중심광
  rune(ctx, e, p) {
    const intro = clamp01(e.age / 0.2);
    const s = ease.outBack(intro);
    const fade = p > 0.6 ? 1 - (p - 0.6) / 0.4 : 1;
    const a = e.alpha * fade * Math.min(1, intro * 1.6);
    if (a <= 0.01) return;
    const R = e.r * s;
    const rot = (e.spin || 1.6) * e.age;
    const c = e.color;
    ctx.globalCompositeOperation = "lighter";
    ctx.translate(e.x, e.y);
    ctx.scale(1, e.sq);

    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
    g.addColorStop(0, rgba(c, a * 0.32));
    g.addColorStop(0.65, rgba(c, a * 0.08));
    g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();

    ctx.strokeStyle = rgba(c, a * 0.95);
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(lighten(c, 0.5), a * 0.6);
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, R * 0.88, 0, TAU); ctx.stroke();

    ctx.save();
    ctx.rotate(rot);
    ctx.strokeStyle = rgba(c, a * 0.85);
    ctx.lineWidth = 1.4;
    const ticks = 40;
    ctx.beginPath();
    for (let i = 0; i < ticks; i++) {
      const ang = (i / ticks) * TAU;
      const inner = i % 5 === 0 ? 0.8 : 0.85;
      ctx.moveTo(Math.cos(ang) * R * 0.88, Math.sin(ang) * R * 0.88);
      ctx.lineTo(Math.cos(ang) * R * inner, Math.sin(ang) * R * inner);
    }
    ctx.stroke();
    ctx.fillStyle = rgba("#ffffff", a * 0.9);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * TAU + Math.PI / 6;
      const rx = Math.cos(ang) * R * 0.94, ry = Math.sin(ang) * R * 0.94;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(ang + Math.PI / 4);
      ctx.fillRect(-2.2, -2.2, 4.4, 4.4);
      ctx.restore();
    }
    ctx.restore();

    ctx.save();
    ctx.rotate(-rot * 1.4);
    ctx.strokeStyle = rgba(c, a * 0.75);
    ctx.lineWidth = 1.3;
    const r2 = R * 0.66;
    for (let tri = 0; tri < 2; tri++) {
      ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        const ang = tri * Math.PI / 3 + (k / 3) * TAU - Math.PI / 2;
        const px = Math.cos(ang) * r2, py = Math.sin(ang) * r2;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, R * 0.34, 0, TAU); ctx.stroke();
    ctx.restore();
  },

  // 그라디언트 초승달 검기 (머리는 빠르게 뻗고 꼬리가 뒤따라 사라짐)
  crescent(ctx, e, p, dt) {
    const head = ease.outQuint(clamp01(p / 0.5));
    const tail = ease.inCubic(clamp01((p - 0.12) / 0.88));
    if (head - tail <= 0.015) return;
    const span = e.span;
    const a0 = e.ang - e.dir * span / 2;
    const hA = a0 + e.dir * span * head;
    const tA = a0 + e.dir * span * tail;
    const alpha = e.alpha * (1 - ease.inQuad(clamp01((p - 0.45) / 0.55)));
    const N = 26;
    const outer = [], inner = [];
    for (let i = 0; i <= N; i++) {
      const f = i / N;
      const ang = tA + (hA - tA) * f;
      const w = e.thick * Math.pow(f, 1.1) * (1 - Math.pow(f, 10));
      outer.push([Math.cos(ang) * e.r, Math.sin(ang) * e.r]);
      inner.push([Math.cos(ang) * (e.r - w), Math.sin(ang) * (e.r - w)]);
    }
    ctx.globalCompositeOperation = "lighter";
    ctx.translate(e.x, e.y);
    ctx.rotate(e.tilt || 0);
    ctx.scale(1, e.sq);
    const t0 = outer[0], t1 = outer[N];
    const grad = ctx.createLinearGradient(t0[0], t0[1], t1[0], t1[1]);
    grad.addColorStop(0, rgba(e.color, 0));
    grad.addColorStop(0.55, rgba(e.color, alpha * 0.55));
    grad.addColorStop(1, rgba(lighten(e.color, 0.65), alpha));
    // 바깥 번짐
    ctx.strokeStyle = grad;
    ctx.lineWidth = e.thick * 0.9;
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const mx = (outer[i][0] + inner[i][0]) / 2, my = (outer[i][1] + inner[i][1]) / 2;
      if (i === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    // 본체
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(outer[0][0], outer[0][1]);
    for (let i = 1; i <= N; i++) ctx.lineTo(outer[i][0], outer[i][1]);
    for (let i = N; i >= 0; i--) ctx.lineTo(inner[i][0], inner[i][1]);
    ctx.closePath();
    ctx.fill();
    // 백열 칼날 엣지
    const eg = ctx.createLinearGradient(t0[0], t0[1], t1[0], t1[1]);
    eg.addColorStop(0, "rgba(255,255,255,0)");
    eg.addColorStop(1, rgba("#ffffff", alpha));
    ctx.strokeStyle = eg;
    ctx.lineWidth = e.edge || 1.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(outer[0][0], outer[0][1]);
    for (let i = 1; i <= N; i++) ctx.lineTo(outer[i][0], outer[i][1]);
    ctx.stroke();

    // 칼끝 불티
    if (dt > 0 && head < 0.999 && e.sparks) {
      const cs = Math.cos(e.tilt || 0), sn = Math.sin(e.tilt || 0);
      const lx = Math.cos(hA) * e.r, ly = Math.sin(hA) * e.r * e.sq;
      const wx = e.x + lx * cs - ly * sn, wy = e.y + lx * sn + ly * cs;
      const tang = hA + e.dir * Math.PI / 2;
      const tx = Math.cos(tang), ty = Math.sin(tang) * e.sq;
      const tvx = tx * cs - ty * sn, tvy = tx * sn + ty * cs;
      for (let k = 0; k < e.sparks; k++) {
        const sp = rand(120, 320);
        P({ x: wx, y: wy, vx: tvx * sp + rand(-40, 40), vy: tvy * sp + rand(-40, 40), kind: "spark", size: rand(1.2, 2.2), color: e.color, life: rand(0.14, 0.26), drag: 0.86, grav: 260 });
      }
    }
  },

  // 프랙탈 분기 낙뢰 (50ms마다 재생성되어 깜빡임)
  bolt(ctx, e, p) {
    if (!e.paths || e.age - (e.gen || 0) > 0.05) {
      e.gen = e.age;
      const sx = e.x + rand(-e.H * 0.12, e.H * 0.12);
      const sy = e.y - e.H;
      const main = genBoltPath(sx, sy, e.x, e.y, e.H * 0.32);
      const paths = [main];
      const branches = e.branches ?? 2;
      for (let b = 0; b < branches; b++) {
        const idx = Math.floor(rand(0.25, 0.7) * main.length);
        const [bx, by] = main[idx];
        const len = e.H * rand(0.22, 0.4);
        const ang = Math.PI / 2 + rand(-0.9, 0.9);
        paths.push(genBoltPath(bx, by, bx + Math.cos(ang) * len, by + Math.sin(ang) * len, len * 0.4));
      }
      e.paths = paths;
    }
    const fl = p < 0.18 ? 1 : (1 - p) * (0.45 + 0.55 * Math.random());
    const a = e.alpha * fl;
    ctx.globalCompositeOperation = "lighter";
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    e.paths.forEach((pts, i) => {
      const k = i === 0 ? 1 : 0.55;
      ctx.strokeStyle = rgba(e.color, a * 0.2 * k); ctx.lineWidth = 10 * k; strokePath(ctx, pts);
      ctx.strokeStyle = rgba(e.color, a * 0.7 * k); ctx.lineWidth = 3.6 * k; strokePath(ctx, pts);
      ctx.strokeStyle = rgba("#ffffff", a * k); ctx.lineWidth = 1.4 * k; strokePath(ctx, pts);
    });
    // 지면 접지광
    const gs = 26 + 14 * (1 - p);
    ctx.globalAlpha = a * 0.9;
    ctx.drawImage(glowSprite(e.color), e.x - gs, e.y - gs * 0.6, gs * 2, gs * 1.2);
  },

  // 지면에서 솟는 빙결 가시
  spikes(ctx, e, p) {
    ctx.globalCompositeOperation = "lighter";
    const fade = p > 0.62 ? 1 - (p - 0.62) / 0.38 : 1;
    if (!e.shattered && p > 0.62) {
      e.shattered = true;
      for (const s of e.list) {
        const bx = e.x + Math.cos(s.ang) * s.dist, by = e.y + Math.sin(s.ang) * s.dist * e.sq;
        for (let k = 0; k < 3; k++) {
          const a = rand(-Math.PI * 0.95, -Math.PI * 0.05);
          const sp = rand(60, 200);
          P({ x: bx, y: by - s.h * 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, kind: "shard", size: rand(3, 6), color: e.color, life: rand(0.35, 0.6), grav: 520, drag: 0.97, vr: rand(-14, 14) });
        }
      }
    }
    const sorted = e.list;
    for (const s of sorted) {
      const lp = clamp01((e.age - s.delay) / 0.22);
      if (lp <= 0) continue;
      const g = ease.outBack(lp);
      const bx = e.x + Math.cos(s.ang) * s.dist;
      const by = e.y + Math.sin(s.ang) * s.dist * e.sq;
      const h = s.h * g;
      const a = e.alpha * fade;
      const grad = ctx.createLinearGradient(bx, by, bx + s.lean, by - h);
      grad.addColorStop(0, rgba(e.color, a * 0.35));
      grad.addColorStop(0.6, rgba(lighten(e.color, 0.5), a * 0.8));
      grad.addColorStop(1, rgba("#ffffff", a));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(bx - s.w, by);
      ctx.lineTo(bx + s.lean, by - h);
      ctx.lineTo(bx + s.w, by);
      ctx.lineTo(bx + s.lean * 0.3, by - h * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rgba("#ffffff", a * 0.8);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(bx - s.w * 0.2, by - 1);
      ctx.lineTo(bx + s.lean, by - h);
      ctx.stroke();
    }
  },

  // 목표 지점 경고 링 (메테오)
  warn(ctx, e, p) {
    const pulse = 0.6 + 0.4 * Math.sin(e.age * 30);
    const R = e.r * ease.outCubic(Math.min(1, p * 1.4));
    ctx.globalCompositeOperation = "lighter";
    ctx.translate(e.x, e.y);
    ctx.scale(1, e.sq);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
    g.addColorStop(0, rgba(e.color, 0.28 * p));
    g.addColorStop(1, rgba(e.color, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(e.color, 0.9 * pulse);
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -e.age * 60;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
  },

  // 대각선 낙하 운석 (불꽃 꼬리 + 백열 핵)
  meteor(ctx, e, p, dt) {
    const f = ease.inQuad(p);
    const hx = e.sx + (e.x - e.sx) * f;
    const hy = e.sy + (e.y - e.sy) * f;
    const dx = e.x - e.sx, dy = e.y - e.sy;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const tl = Math.min(170, len * f + 20);
    const tx = hx - ux * tl, ty = hy - uy * tl;
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    const g = ctx.createLinearGradient(tx, ty, hx, hy);
    g.addColorStop(0, rgba(e.color, 0));
    g.addColorStop(0.6, rgba("#fb923c", 0.55));
    g.addColorStop(1, rgba("#fde047", 0.95));
    ctx.strokeStyle = g;
    ctx.lineWidth = 16;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke();
    const g2 = ctx.createLinearGradient(tx, ty, hx, hy);
    g2.addColorStop(0, "rgba(255,255,255,0)");
    g2.addColorStop(1, "rgba(255,255,255,1)");
    ctx.strokeStyle = g2;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(hx - ux * tl * 0.6, hy - uy * tl * 0.6); ctx.lineTo(hx, hy); ctx.stroke();
    const hs = 30;
    ctx.drawImage(glowSprite("#fb923c"), hx - hs, hy - hs, hs * 2, hs * 2);
    ctx.drawImage(glowSprite("#fff7d6"), hx - hs * 0.45, hy - hs * 0.45, hs * 0.9, hs * 0.9);
    if (dt > 0) {
      for (let k = 0; k < 3; k++) {
        P({ x: hx + rand(-5, 5), y: hy + rand(-5, 5), vx: -ux * rand(20, 80) + rand(-30, 30), vy: -uy * rand(20, 80) + rand(-30, 30), size: rand(5, 10), ramp: FIRE_RAMP, life: rand(0.25, 0.45), drag: 0.92, grav: -30 });
      }
    }
  },

  // 빛기둥 (힐·버프)
  pillar(ctx, e, p) {
    const grow = ease.outCubic(clamp01(p / 0.3));
    const fade = p > 0.55 ? 1 - (p - 0.55) / 0.45 : 1;
    const h = e.h * grow;
    const w = e.w * (0.6 + 0.4 * fade);
    const a = e.alpha * fade;
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createLinearGradient(0, e.y, 0, e.y - h);
    g.addColorStop(0, rgba(e.color, a * 0.55));
    g.addColorStop(0.7, rgba(e.color, a * 0.18));
    g.addColorStop(1, rgba(e.color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(e.x, e.y, w / 2, w * 0.18, 0, 0, Math.PI);
    ctx.lineTo(e.x - w / 2 * 0.7, e.y - h);
    ctx.lineTo(e.x + w / 2 * 0.7, e.y - h);
    ctx.closePath();
    ctx.fill();
    const g2 = ctx.createLinearGradient(0, e.y, 0, e.y - h * 0.85);
    g2.addColorStop(0, rgba("#ffffff", a * 0.7));
    g2.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g2;
    ctx.fillRect(e.x - w * 0.09, e.y - h * 0.85, w * 0.18, h * 0.85);
  },

  // 화살 궤적
  arrow(ctx, e, p) {
    const hx = e.x + (e.tx - e.x) * p;
    const hy = e.y + (e.ty - e.y) * p;
    const dx = e.tx - e.x, dy = e.ty - e.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const tl = Math.min(e.isCrit ? 70 : 50, len * p + 6);
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    const g = ctx.createLinearGradient(hx - ux * tl, hy - uy * tl, hx, hy);
    g.addColorStop(0, rgba(e.color, 0));
    g.addColorStop(1, rgba(e.color, 0.9));
    ctx.strokeStyle = g;
    ctx.lineWidth = e.isCrit ? 5 : 3.5;
    ctx.beginPath(); ctx.moveTo(hx - ux * tl, hy - uy * tl); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(hx - ux * 12, hy - uy * 12); ctx.lineTo(hx, hy); ctx.stroke();
    const hs = e.isCrit ? 12 : 8;
    ctx.drawImage(glowSprite(e.color), hx - hs, hy - hs, hs * 2, hs * 2);
  }
};

// ------------------------------------------------------------
// 헬퍼
// ------------------------------------------------------------
function pt(lat, lng) {
  if (!_map || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return _map.latLngToContainerPoint([lat, lng]);
}

function add(el, lifeMs) {
  if (!_layer || live >= MAX_LIVE) return null;
  live++;
  _layer.appendChild(el);
  setTimeout(() => { el.remove(); live--; }, lifeMs);
  return el;
}

function div(cls, x, y, style = "") {
  const el = document.createElement("div");
  el.className = cls;
  el.style.cssText = `left:${x}px;top:${y}px;${style}`;
  return el;
}

function reduceMotion() {
  try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (_) { return false; }
}

function quality() { return reduceMotion() ? 0.5 : 1; }

function burstSparks(x, y, n, color, o = {}) {
  for (let i = 0; i < n; i++) {
    const a = o.ang != null ? o.ang + rand(-(o.spread ?? 0.8), o.spread ?? 0.8) : rand(0, TAU);
    const sp = rand(o.min ?? 140, o.max ?? 360);
    P({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * (o.sq ?? 1) - (o.lift ?? 0), kind: "spark", size: rand(1.3, o.big ? 3 : 2.2), color: i % 3 === 0 ? "#ffffff" : color, life: rand(0.16, 0.32), drag: 0.86, grav: o.grav ?? 320 });
  }
}

function spawnBolt(x, y, color, H = 240, dur = 0.32, branches = 2) {
  E({ type: "bolt", x, y, H, color, dur, branches });
  E({ type: "flash", x, y: y - 8, r: 46, color, dur: 0.28 });
  E({ type: "ring", x, y, r0: 4, r: 34, w: 3, color, dur: 0.34 });
  burstSparks(x, y - 4, Math.round(8 * quality()), color, { ang: -Math.PI / 2, spread: 1.4, min: 120, max: 300, grav: 420 });
}

// ------------------------------------------------------------
// 공개 API — 피해 숫자 / 타격 / 넉백 / 돌진 / 피격
// ------------------------------------------------------------
export function fxDamageNumber(lat, lng, value, opts = {}) {
  const p = pt(lat, lng);
  if (!p) return;
  const { crit = false, taken = false, heal = false, label = "" } = opts;
  const dx = (Math.random() - 0.5) * 34;
  const cls = `cfx-dmg${crit ? " crit" : ""}${taken ? " taken" : ""}${heal ? " heal" : ""}`;
  const el = div(cls, p.x, p.y - 26, `--dx:${dx}px;`);
  el.innerHTML = `${crit ? `<span class="cfx-crit-lbl">CRITICAL!</span>` : ""}${label ? `<span class="cfx-src">${label}</span>` : ""}${heal ? "+" : "-"}${Number(value).toLocaleString()}`;
  add(el, crit ? 1150 : 900);
}

// 타격: 발광 섬광 + 지면 링 + 방향 스트릭 스파크
export function fxImpact(lat, lng, color = "#fde68a", big = false) {
  const p = pt(lat, lng);
  if (!p) return;
  const x = p.x, y = p.y - 12;
  const q = quality();
  E({ type: "flash", x, y, r: big ? 62 : 38, color, dur: big ? 0.3 : 0.22 });
  E({ type: "flash", x, y, r: big ? 26 : 16, color: "#ffffff", dur: 0.14 });
  E({ type: "ring", x, y: p.y, r0: 6, r: big ? 48 : 30, w: big ? 4 : 2.6, color, dur: big ? 0.4 : 0.3 });
  burstSparks(x, y, Math.round((big ? 16 : 9) * q), color, { big, min: big ? 180 : 140, max: big ? 440 : 320, lift: 40 });
  for (let i = 0; i < Math.round((big ? 8 : 4) * q); i++) {
    const a = rand(0, TAU);
    P({ x, y, vx: Math.cos(a) * rand(30, 110), vy: Math.sin(a) * rand(30, 110) - 30, size: rand(3, 6), color, life: rand(0.25, 0.45), drag: 0.9, grav: 120 });
  }
}

export function fxKnockback(markerEl, fromLat, fromLng, toLat, toLng, strength = 7) {
  if (!markerEl || reduceMotion()) return;
  const a = pt(fromLat, fromLng), b = pt(toLat, toLng);
  if (!a || !b) return;
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const kx = ((b.x - a.x) / len) * strength, ky = ((b.y - a.y) / len) * strength;
  const inner = markerEl.querySelector(".wm-marker") || markerEl.firstElementChild;
  if (!inner) return;
  inner.style.setProperty("--kx", `${kx}px`);
  inner.style.setProperty("--ky", `${ky}px`);
  inner.classList.remove("cfx-knock");
  void inner.offsetWidth;
  inner.classList.add("cfx-knock");
  setTimeout(() => inner.classList.remove("cfx-knock"), 260);
}

export function fxLunge(markerEl, fromLat, fromLng, toLat, toLng, color = "#ef4444") {
  const a = pt(fromLat, fromLng), b = pt(toLat, toLng);
  if (markerEl && a && b && !reduceMotion()) {
    const inner = markerEl.querySelector(".wm-marker") || markerEl.firstElementChild;
    if (inner) {
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const reach = Math.min(18, len * 0.6);
      inner.style.setProperty("--lx", `${((b.x - a.x) / len) * reach}px`);
      inner.style.setProperty("--ly", `${((b.y - a.y) / len) * reach}px`);
      inner.classList.remove("cfx-lunge");
      void inner.offsetWidth;
      inner.classList.add("cfx-lunge");
      setTimeout(() => inner.classList.remove("cfx-lunge"), 360);
    }
  }
  if (b) {
    const rot = Math.random() * 60 - 30;
    setTimeout(() => add(div("cfx-claw", b.x, b.y - 16, `--rot:${rot}deg;--c:${color};`), 420), 120);
  }
}

export function fxPlayerHurt(playerEl, dmg, maxHp) {
  const ratio = Math.max(0.05, Math.min(1, dmg / Math.max(1, maxHp)));
  const v = document.createElement("div");
  v.className = "cfx-vignette";
  v.style.setProperty("--a", String(Math.min(0.85, 0.3 + ratio * 2.2)));
  document.body.appendChild(v);
  setTimeout(() => v.remove(), 420);
  if (playerEl && !reduceMotion()) {
    const inner = playerEl.querySelector(".wm-marker") || playerEl.firstElementChild;
    if (inner) {
      inner.classList.remove("cfx-hurt");
      void inner.offsetWidth;
      inner.classList.add("cfx-hurt");
      setTimeout(() => inner.classList.remove("cfx-hurt"), 320);
    }
  }
}

// ------------------------------------------------------------
// 스킬 시전
// ------------------------------------------------------------
const SKILL_TINT = {
  slash: "#fde047",
  lightning: "#38bdf8",
  ice: "#67e8f9",
  fire: "#f97316",
  meteor: "#f43f5e",
  heal: "#4ade80",
  buff: "#facc15"
};
const FX_TYPES = Object.keys(SKILL_TINT);

const CAST = {
  slash(x, y, r, c, lvS, q) {
    const R = Math.max(30, r * 0.42);
    E({ type: "rune", x, y, r: R * 1.1, color: c, dur: 0.55, spin: 3, alpha: 0.65 });
    // 수평 이중 회전 베기 (X자 교차)
    E({ type: "crescent", x, y: y - 16, r: R, thick: 15 * lvS, span: Math.PI * 0.95, ang: -0.3, dir: 1, tilt: -0.22, sq: 0.55, color: c, dur: 0.34, sparks: q > 0.6 ? 2 : 1, edge: 2 });
    E({ type: "crescent", x, y: y - 14, r: R * 1.08, thick: 13 * lvS, span: Math.PI * 0.95, ang: Math.PI + 0.3, dir: -1, tilt: 0.22, sq: 0.55, color: lighten(c, 0.25), dur: 0.34, delay: 0.09, sparks: q > 0.6 ? 2 : 1, edge: 2 });
    E({ type: "flash", x, y: y - 16, r: 56, color: c, dur: 0.26 });
    E({ type: "ring", x, y, r0: 10, r: R * 1.35, w: 3, color: c, dur: 0.42, delay: 0.06, fill: true });
    const n = Math.round(16 * q * lvS);
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU);
      const px = x + Math.cos(a) * R, py = y - 15 + Math.sin(a) * R * 0.55;
      const tang = a + Math.PI / 2;
      const sp = rand(140, 300);
      P({ x: px, y: py, vx: Math.cos(tang) * sp, vy: Math.sin(tang) * sp * 0.55 - 40, kind: "spark", size: rand(1.3, 2.4), color: i % 2 ? "#ffffff" : c, life: rand(0.18, 0.32), drag: 0.86, grav: 300, delay: rand(0, 0.12) });
    }
  },

  lightning(x, y, r, c, lvS, q, lv, lat, lng) {
    E({ type: "rune", x, y, r: Math.max(40, r * 0.55), color: c, dur: 0.95, spin: 2.2 });
    // 충전: 주변 전하가 캐릭터로 빨려듦
    for (let i = 0; i < Math.round(16 * q); i++) {
      const a = rand(0, TAU), d = rand(46, 70);
      const sx = x + Math.cos(a) * d, sy = y - 20 + Math.sin(a) * d * 0.7;
      P({ x: sx, y: sy, vx: (x - sx) / 0.18, vy: (y - 20 - sy) / 0.18, size: rand(2.5, 4.5), color: i % 2 ? "#ffffff" : c, life: 0.18, drag: 1, flicker: true });
    }
    setTimeout(() => {
      const p = pt(lat, lng);
      if (!p) return;
      spawnBolt(p.x, p.y - 2, c, 260, 0.36, 3);
      E({ type: "flash", x: p.x, y: p.y - 20, r: 90, color: c, dur: 0.32 });
      E({ type: "ring", x: p.x, y: p.y, r0: 10, r: r * 0.9, w: 4, color: c, dur: 0.5, fill: true });
      const strikes = Math.min(6, 2 + Math.round(lv / 3));
      for (let i = 0; i < strikes; i++) {
        setTimeout(() => {
          const pp = pt(lat, lng);
          if (!pp) return;
          const a = rand(0, TAU), d = rand(0.35, 0.85) * r;
          spawnBolt(pp.x + Math.cos(a) * d, pp.y + Math.sin(a) * d * 0.55, c, rand(200, 280), 0.3, 1);
        }, 70 + i * 85);
      }
    }, 150);
  },

  ice(x, y, r, c, lvS, q, lv) {
    E({ type: "rune", x, y, r: Math.max(44, r * 0.65), color: c, dur: 1.05, spin: -1.6 });
    E({ type: "flash", x, y: y - 14, r: 70, color: "#e0f2fe", dur: 0.3 });
    E({ type: "ring", x, y, r0: 10, r: r, w: 5, color: "#e0f2fe", dur: 0.55, fill: true });
    E({ type: "ring", x, y, r0: 6, r: r * 0.8, w: 3, color: c, dur: 0.65, delay: 0.08 });
    const count = Math.round((8 + lv) * (q > 0.6 ? 1 : 0.6));
    const list = [];
    for (let i = 0; i < count; i++) {
      list.push({ ang: (i / count) * TAU + rand(-0.2, 0.2), dist: rand(0.28, 0.75) * r, h: rand(16, 34) * lvS, w: rand(3.5, 6.5), lean: rand(-5, 5), delay: rand(0.03, 0.22) });
    }
    list.sort((a, b) => Math.sin(a.ang) - Math.sin(b.ang)); // 뒤쪽부터 그려 원근감
    E({ type: "spikes", x, y, list, color: c, dur: 0.95 });
    for (let i = 0; i < Math.round(28 * q); i++) {
      const a = rand(0, TAU), sp = rand(60, 220);
      P({ x, y: y - 10, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.55, kind: "shard", size: rand(3, 6), color: c, life: rand(0.4, 0.7), drag: 0.93, vr: rand(-10, 10) });
    }
    for (let i = 0; i < Math.round(14 * q); i++) {
      const a = rand(0, TAU), sp = rand(20, 70);
      P({ x: x + Math.cos(a) * rand(0, r * 0.5), y: y + Math.sin(a) * rand(0, r * 0.3), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.4 - 8, size: rand(14, 24), color: "#bae6fd", alpha: 0.32, life: rand(0.8, 1.2), drag: 0.97, grow: 0.6, delay: rand(0, 0.15) });
    }
    for (let i = 0; i < Math.round(18 * q); i++) {
      P({ x: x + rand(-r * 0.6, r * 0.6), y: y + rand(-r * 0.3, r * 0.1), vx: rand(-10, 10), vy: rand(-40, -15), size: rand(1.8, 3.2), ramp: ICE_RAMP, life: rand(0.7, 1.1), drag: 0.98, flicker: true, delay: rand(0.1, 0.35) });
    }
  },

  fire(x, y, r, c, lvS, q) {
    E({ type: "rune", x, y, r: Math.max(42, r * 0.55), color: "#f97316", dur: 0.85, spin: 2.6 });
    E({ type: "flash", x, y: y - 14, r: Math.max(70, r * 0.9), color: "#fb923c", dur: 0.36 });
    E({ type: "flash", x, y: y - 10, r: 30, color: "#fff7d6", dur: 0.18 });
    E({ type: "ring", x, y, r0: 12, r, w: 7, color: "#fdba74", dur: 0.5, fill: true });
    E({ type: "ring", x, y, r0: 8, r: r * 0.85, w: 4, color: "#ef4444", dur: 0.62, delay: 0.09 });
    // 화염 기둥
    for (let i = 0; i < Math.round(46 * q * lvS); i++) {
      const a = rand(0, TAU), d = rand(0, r * 0.28);
      P({ x: x + Math.cos(a) * d, y: y - 4 + Math.sin(a) * d * 0.5, vx: rand(-55, 55), vy: rand(-280, -110), size: rand(8, 16), ramp: FIRE_RAMP, life: rand(0.45, 0.8), drag: 0.93, grav: -30, grow: -0.5, delay: rand(0, 0.12) });
    }
    // 지면을 타고 퍼지는 불길
    for (let i = 0; i < Math.round(26 * q); i++) {
      const a = (i / 26) * TAU + rand(-0.1, 0.1), sp = rand(200, 300);
      P({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.55 - 20, size: rand(6, 10), ramp: FIRE_RAMP, life: rand(0.35, 0.5), drag: 0.9, grow: -0.3 });
    }
    // 잔불
    for (let i = 0; i < Math.round(18 * q); i++) {
      P({ x: x + rand(-r * 0.5, r * 0.5), y: y + rand(-10, 6), vx: rand(-25, 25), vy: rand(-90, -35), kind: "spark", size: rand(1, 1.8), color: i % 2 ? "#fde047" : "#fb923c", life: rand(0.8, 1.4), drag: 0.98, flicker: true, stretch: 0.12, delay: rand(0.15, 0.4) });
    }
    for (let i = 0; i < Math.round(8 * q); i++) {
      P({ x: x + rand(-r * 0.3, r * 0.3), y: y - rand(10, 40), vx: rand(-15, 15), vy: rand(-45, -20), kind: "smoke", size: rand(16, 26), life: rand(1, 1.4), drag: 0.98, grow: 1.2, delay: rand(0.25, 0.45) });
    }
  },

  meteor(x, y, r, c, lvS, q, lv, lat, lng) {
    const IMPACT = 0.42;
    E({ type: "rune", x, y, r: Math.max(50, r * 0.7), color: "#f43f5e", dur: 1.3, spin: 1.4 });
    E({ type: "warn", x, y, r: Math.max(40, r * 0.6), color: "#f43f5e", dur: IMPACT });
    E({ type: "meteor", x, y: y - 8, sx: x - Math.max(110, r * 0.9), sy: y - 340, color: "#f43f5e", dur: IMPACT });
    setTimeout(() => {
      const p = pt(lat, lng);
      if (!p) return;
      const X = p.x, Y = p.y;
      E({ type: "flash", x: X, y: Y - 16, r: Math.max(110, r * 1.3), color: "#fb923c", dur: 0.5 });
      E({ type: "flash", x: X, y: Y - 12, r: 60, color: "#ffffff", dur: 0.22 });
      E({ type: "ring", x: X, y: Y, r0: 10, r: r * 0.8, w: 9, color: "#fff7d6", dur: 0.35 });
      E({ type: "ring", x: X, y: Y, r0: 14, r: r * 1.15, w: 6, color: "#fb923c", dur: 0.6, delay: 0.05, fill: true });
      E({ type: "ring", x: X, y: Y, r0: 20, r: r * 1.4, w: 3, color: c || "#f43f5e", dur: 0.9, delay: 0.12 });
      add(div("cfx-crack", X, Y, `--sz:${Math.max(120, r * 1.25)}px;`), 1400);
      for (let i = 0; i < Math.round(40 * q * lvS); i++) {
        const a = rand(-Math.PI, 0), sp = rand(220, 560);
        P({ x: X, y: Y - 6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, kind: "spark", size: rand(1.6, 3.2), ramp: FIRE_RAMP, life: rand(0.35, 0.65), drag: 0.92, grav: 900 });
      }
      for (let i = 0; i < Math.round(34 * q); i++) {
        const a = rand(0, TAU), d = rand(0, r * 0.35);
        P({ x: X + Math.cos(a) * d, y: Y - 4 + Math.sin(a) * d * 0.5, vx: rand(-90, 90), vy: rand(-260, -80), size: rand(9, 18), ramp: FIRE_RAMP, life: rand(0.5, 0.9), drag: 0.92, grav: -20, grow: -0.4 });
      }
      for (let i = 0; i < Math.round(12 * q); i++) {
        const a = rand(0, TAU);
        P({ x: X + Math.cos(a) * rand(0, r * 0.5), y: Y - rand(0, 30), vx: Math.cos(a) * rand(20, 60), vy: rand(-50, -20), kind: "smoke", size: rand(20, 34), life: rand(1.2, 1.7), drag: 0.97, grow: 1.4, delay: rand(0.1, 0.3) });
      }
    }, IMPACT * 1000);
  },

  heal(x, y, r, c, lvS, q) {
    E({ type: "rune", x, y, r: 50, color: c, dur: 1.15, spin: 1.2 });
    E({ type: "pillar", x, y, h: 120, w: 38, color: c, dur: 0.95 });
    E({ type: "ring", x, y, r0: 8, r: 70, w: 3, color: c, dur: 0.7, fill: true });
    E({ type: "flash", x, y: y - 22, r: 52, color: c, dur: 0.45 });
    for (let i = 0; i < Math.round(26 * q); i++) {
      const a = rand(0, TAU), d = rand(8, 34);
      P({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.5, vx: rand(-10, 10), vy: rand(-140, -55), size: rand(2.5, 5), color: i % 3 ? c : "#ffffff", life: rand(0.8, 1.2), drag: 0.97, flicker: true, delay: rand(0, 0.35) });
    }
    for (let i = 0; i < Math.round(7 * q); i++) {
      P({ x: x + rand(-26, 26), y: y - rand(0, 20), vx: rand(-6, 6), vy: rand(-70, -40), kind: "plus", size: rand(3.5, 5.5), color: c, life: rand(0.8, 1.1), drag: 0.98, delay: rand(0.1, 0.4) });
    }
  },

  buff(x, y, r, c, lvS, q) {
    E({ type: "rune", x, y, r: 58, color: c, dur: 1.1, spin: -2.2 });
    E({ type: "pillar", x, y, h: 95, w: 50, color: c, dur: 0.75 });
    E({ type: "ring", x, y, r0: 10, r: 66, w: 4, color: c, dur: 0.55, fill: true });
    E({ type: "ring", x, y, r0: 10, r: 66, w: 2.5, color: lighten(c, 0.4), dur: 0.55, delay: 0.18 });
    E({ type: "flash", x, y: y - 24, r: 58, color: c, dur: 0.4 });
    for (let i = 0; i < Math.round(6 * q); i++) {
      P({ x: x + rand(-22, 22), y: y - rand(0, 12), vx: 0, vy: rand(-120, -80), kind: "chevron", size: rand(5, 7), color: c, life: rand(0.6, 0.8), drag: 0.96, delay: i * 0.07 });
    }
    for (let i = 0; i < Math.round(22 * q); i++) {
      const a = rand(0, TAU), d = rand(10, 36);
      P({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.5, vx: rand(-12, 12), vy: rand(-130, -50), size: rand(2.5, 4.5), color: i % 3 ? c : "#ffffff", life: rand(0.7, 1.1), drag: 0.97, flicker: true, delay: rand(0, 0.3) });
    }
  }
};

// 스킬 시전 (캐릭터 위치): 스킬 레벨에 따라 규모·파티클 스케일 업
export function fxSkillCast(skillId, lat, lng, color, radiusPx = 120, skillLevel = 6) {
  const p = pt(lat, lng);
  if (!p) return;
  const type = FX_TYPES.includes(skillId) ? skillId : "slash";
  const c = color || SKILL_TINT[type] || "#fde68a";
  const lv = Math.max(1, Math.min(12, Number(skillLevel) || 6));
  const lvS = 0.8 + lv * 0.05;
  const r = Math.max(60, Math.min(240, radiusPx * lvS));
  CAST[type](p.x, p.y, r, c, lvS, quality(), lv, lat, lng);
}

// 스킬 피격 (각 대상 위치): 시전 연출보다 가볍게
export function fxSkillHit(skillId, lat, lng, color) {
  const p = pt(lat, lng);
  if (!p) return;
  const type = FX_TYPES.includes(skillId) ? skillId : "slash";
  const c = color || SKILL_TINT[type];
  const x = p.x, y = p.y;
  const q = quality();
  if (type === "slash") {
    const ang = rand(0, TAU);
    E({ type: "crescent", x, y: y - 14, r: 22, thick: 9, span: Math.PI * 0.85, ang, dir: Math.random() < 0.5 ? 1 : -1, tilt: 0, sq: 1, color: c, dur: 0.24, edge: 1.6 });
    E({ type: "flash", x, y: y - 14, r: 30, color: c, dur: 0.2 });
    burstSparks(x, y - 14, Math.round(7 * q), c, { ang: ang + Math.PI / 2, spread: 1 });
  } else if (type === "lightning") {
    setTimeout(() => { const pp = pt(lat, lng); if (pp) spawnBolt(pp.x, pp.y - 4, c, 190, 0.28, 1); }, 150 + Math.random() * 120);
  } else if (type === "ice") {
    const list = [];
    for (let i = 0; i < 5; i++) list.push({ ang: (i / 5) * TAU + rand(-0.3, 0.3), dist: rand(6, 16), h: rand(14, 24), w: rand(3, 4.5), lean: rand(-3, 3), delay: rand(0, 0.1) });
    list.sort((a, b) => Math.sin(a.ang) - Math.sin(b.ang));
    E({ type: "spikes", x, y, list, color: c, dur: 0.7 });
    E({ type: "flash", x, y: y - 10, r: 34, color: "#e0f2fe", dur: 0.25 });
  } else if (type === "fire") {
    E({ type: "flash", x, y: y - 12, r: 40, color: "#fb923c", dur: 0.3 });
    for (let i = 0; i < Math.round(14 * q); i++) {
      P({ x: x + rand(-8, 8), y: y - 6, vx: rand(-45, 45), vy: rand(-190, -70), size: rand(6, 11), ramp: FIRE_RAMP, life: rand(0.35, 0.6), drag: 0.92, grav: -20, grow: -0.5 });
    }
  } else if (type === "meteor") {
    setTimeout(() => {
      const pp = pt(lat, lng);
      if (!pp) return;
      E({ type: "flash", x: pp.x, y: pp.y - 12, r: 46, color: "#fb923c", dur: 0.3 });
      E({ type: "ring", x: pp.x, y: pp.y, r0: 6, r: 36, w: 4, color: "#fdba74", dur: 0.38 });
      burstSparks(pp.x, pp.y - 8, Math.round(10 * q), "#fb923c", { ang: -Math.PI / 2, spread: 1.3, grav: 800, min: 160, max: 380 });
    }, 430);
  }
}

// 기존 DOM 슬래시 아크 대체: 대상 위치의 짧은 검기 + 스파크
export function fxSlashMark(lat, lng, color = "#fde68a") {
  const p = pt(lat, lng);
  if (!p) return;
  _swingFlip = -_swingFlip;
  const ang = -Math.PI / 2 + rand(-0.5, 0.5);
  E({ type: "crescent", x: p.x, y: p.y - 14, r: 24, thick: 9, span: Math.PI * 0.9, ang, dir: _swingFlip, tilt: 0, sq: 0.85, color, dur: 0.24, edge: 1.6 });
  burstSparks(p.x, p.y - 14, Math.round(5 * quality()), color, { min: 100, max: 240 });
}

// 캐릭터 시전 모션: melee(예비동작→베기) / spell(부양+오라) / slam(도약→내려찍기)
export function fxCastPose(markerEl, skillId, color, facingLeft = false) {
  if (!markerEl || reduceMotion()) return;
  const wm = markerEl.querySelector?.(".wm-marker") || markerEl;
  if (!wm?.classList) return;
  const kind = skillId === "slash" ? "melee" : skillId === "meteor" ? "slam" : "spell";
  const c = color || SKILL_TINT[skillId] || "#fde68a";
  const dur = kind === "melee" ? 380 : kind === "slam" ? 700 : 620;
  wm.classList.remove("cfx-pose-melee", "cfx-pose-spell", "cfx-pose-slam", "cfx-lunge", "cfx-hurt");
  wm.style.setProperty("--pc", c);
  wm.style.setProperty("--pdx", facingLeft ? "-1" : "1");
  void wm.offsetWidth;
  wm.classList.add(`cfx-pose-${kind}`);
  clearTimeout(wm._cfxPoseT);
  wm._cfxPoseT = setTimeout(() => wm.classList.remove(`cfx-pose-${kind}`), dur);
  if (kind !== "melee") {
    const prev = wm.querySelector(":scope > .cfx-pose-aura");
    if (prev) prev.remove();
    const aura = document.createElement("div");
    aura.className = "cfx-pose-aura";
    wm.appendChild(aura);
    setTimeout(() => aura.remove(), 680);
  }
}

// 어택스톱 (Hitstop): 짧은 정지 프레임 + 백열 플래시로 묵직한 타격감
export function fxHitstop(durationMs = 52, markerEls = []) {
  if (reduceMotion()) return;
  const dur = Math.max(25, Math.min(95, Number(durationMs) || 52));
  _hitstopUntil = Math.max(_hitstopUntil, performance.now() + dur);
  for (const el of markerEls) {
    if (!el) continue;
    const inner = el.querySelector?.(".wm-marker") || el.firstElementChild || el;
    if (!inner?.style) continue;
    const prevPlay = inner.style.animationPlayState;
    const prevFilter = inner.style.filter;
    inner.style.animationPlayState = "paused";
    inner.style.filter = "brightness(1.75) contrast(1.18)";
    setTimeout(() => {
      inner.style.animationPlayState = prevPlay || "";
      inner.style.filter = prevFilter || "";
    }, dur);
  }
}

// 칼/창 근접 공격: 대상 쪽으로 휘두르는 방향성 초승달 검기 (좌우 번갈아)
export function fxSwordQi(fromLat, fromLng, toLat, toLng, color = "#7dd3fc", isCrit = false) {
  const a = pt(fromLat, fromLng);
  const b = pt(toLat, toLng);
  if (!a || !b) return;
  const c = isCrit ? "#fde047" : (color || "#7dd3fc");
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const R = isCrit ? 34 : 26;
  const reach = Math.min(dist * 0.6, 46);
  const cx = a.x + Math.cos(ang) * Math.max(0, reach - R * 0.5);
  const cy = a.y - 14 + Math.sin(ang) * Math.max(0, reach - R * 0.5);
  _swingFlip = -_swingFlip;
  E({ type: "crescent", x: cx, y: cy, r: R, thick: isCrit ? 14 : 10, span: Math.PI * (isCrit ? 0.95 : 0.8), ang, dir: _swingFlip, tilt: 0, sq: 0.85, color: c, dur: isCrit ? 0.3 : 0.22, edge: isCrit ? 2.2 : 1.6, sparks: isCrit ? 2 : 1 });
  if (isCrit) {
    E({ type: "crescent", x: cx, y: cy, r: R * 1.2, thick: 10, span: Math.PI * 0.95, ang, dir: -_swingFlip, tilt: 0, sq: 0.85, color: lighten(c, 0.35), dur: 0.3, delay: 0.06, edge: 2 });
  }
  const n = Math.round((isCrit ? 18 : 9) * quality());
  burstSparks(b.x, b.y - 12, n, c, { ang, spread: 0.75, min: isCrit ? 200 : 150, max: isCrit ? 460 : 340, big: isCrit, grav: 260 });
}

// 활 원거리 공격: 빛나는 화살 궤적 + 시위 섬광 + 착탄 관통 파편
export function fxBowArrow(fromLat, fromLng, toLat, toLng, color = "#67e8f9", isCrit = false) {
  const a = pt(fromLat, fromLng);
  const b = pt(toLat, toLng);
  if (!a || !b) return;
  const pxDist = Math.hypot(b.x - a.x, b.y - a.y);
  const dur = Math.max(0.1, Math.min(0.24, pxDist / 1600));
  const c = isCrit ? "#fde047" : (color || "#67e8f9");
  E({ type: "flash", x: a.x, y: a.y - 14, r: 20, color: c, dur: 0.16 });
  E({ type: "arrow", x: a.x, y: a.y - 14, tx: b.x, ty: b.y - 14, isCrit, color: c, dur });
  setTimeout(() => {
    const bNow = pt(toLat, toLng) || b;
    const aNow = pt(fromLat, fromLng) || a;
    const ang = Math.atan2(bNow.y - aNow.y, bNow.x - aNow.x);
    E({ type: "flash", x: bNow.x, y: bNow.y - 14, r: isCrit ? 40 : 26, color: c, dur: 0.2 });
    burstSparks(bNow.x, bNow.y - 14, Math.round((isCrit ? 16 : 9) * quality()), c, { ang, spread: 0.6, min: 160, max: 380, big: isCrit, grav: 220 });
  }, Math.round(dur * 1000));
}

// 기마(말 탑승) 공격 모션: 말/기수 도약·베기·활당김 + 무기 이펙트 오버레이
export function fxMountedAttack(markerEl, isBow = false, flipLeft = false, isCrit = false) {
  if (!markerEl || reduceMotion()) return;
  const wm = markerEl.querySelector?.(".wm-marker") || markerEl;
  if (!wm) return;
  const cls = isBow
    ? (flipLeft ? "mount-atk-bow-l" : "mount-atk-bow-r")
    : (flipLeft ? "mount-atk-sword-l" : "mount-atk-sword-r");
  wm.classList.remove("mount-atk-sword-r", "mount-atk-sword-l", "mount-atk-bow-r", "mount-atk-bow-l");
  void wm.offsetWidth;
  wm.classList.add(cls);
  setTimeout(() => wm.classList.remove(cls), 360);

  const prev = wm.querySelector(".mount-wpn-fx");
  if (prev) prev.remove();
  const fx = document.createElement("div");
  fx.className = `mount-wpn-fx${flipLeft ? " flip" : ""}`;
  const mainCol = isCrit ? "#fde047" : (isBow ? "#67e8f9" : "#7dd3fc");
  fx.innerHTML = isBow
    ? `<svg viewBox="0 0 80 80" width="76" height="76" style="filter:drop-shadow(0 0 6px ${mainCol});">
         <path d="M44 12 Q64 40 44 68" fill="none" stroke="${mainCol}" stroke-width="4.5" stroke-linecap="round"/>
         <line x1="44" y1="14" x2="36" y2="40" stroke="#ffffff" stroke-width="2" opacity="0.9"/>
         <line x1="44" y1="66" x2="36" y2="40" stroke="#ffffff" stroke-width="2" opacity="0.9"/>
         <line x1="34" y1="40" x2="74" y2="40" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round"/>
         <polygon points="76,40 65,34 65,46" fill="${mainCol}"/>
       </svg>`
    : `<svg viewBox="0 0 80 80" width="76" height="76" style="filter:drop-shadow(0 0 8px ${mainCol});">
         <path d="M18 14 Q68 24 62 66 Q54 34 18 22 Z" fill="${mainCol}" opacity="0.92"/>
         <path d="M22 17 Q62 26 58 60" fill="none" stroke="#ffffff" stroke-width="3.4" stroke-linecap="round"/>
         <circle cx="58" cy="40" r="${isCrit ? 6 : 4}" fill="#ffffff" opacity="0.9"/>
       </svg>`;
  wm.appendChild(fx);
  setTimeout(() => fx.remove(), 340);
}

// 처치: 큰 타격 + 금화 튐 + 영혼 상승광
export function fxKill(lat, lng, color = "#fde047", coins = 5) {
  const p = pt(lat, lng);
  if (!p) return;
  fxImpact(lat, lng, color, true);
  for (let i = 0; i < coins; i++) {
    const dx = (Math.random() - 0.5) * 70;
    add(div("cfx-coin", p.x, p.y - 14, `--dx:${dx}px;`), 820);
  }
  for (let i = 0; i < Math.round(10 * quality()); i++) {
    P({ x: p.x + rand(-12, 12), y: p.y - rand(4, 20), vx: rand(-10, 10), vy: rand(-110, -50), size: rand(2.5, 4.5), color: i % 2 ? "#e0f2fe" : color, life: rand(0.6, 0.95), drag: 0.97, flicker: true, delay: rand(0.05, 0.2) });
  }
}

// ------------------------------------------------------------
// 💣 범선 대포 (v0.482): 포구 섬광·화염 원뿔 → 포연 → 포물선 포탄(그림자·연기 꼬리) → 착탄 물기둥/폭발
// ------------------------------------------------------------
DRAW.cannonball = function (ctx, e, p, dt) {
  const t = p;
  const gx = e.x + (e.tx - e.x) * t;
  const gy = e.y + (e.ty - e.y) * t;
  const lift = Math.sin(Math.PI * t) * e.arc;
  const bx = gx, by = gy - lift;
  // 지면(수면) 그림자: 높이 뜰수록 작고 옅게
  const sh = 1 - Math.sin(Math.PI * t) * 0.55;
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = `rgba(0,0,0,${0.32 * sh})`;
  ctx.beginPath(); ctx.ellipse(gx, gy + 2, 6 * sh, 2.6 * sh, 0, 0, TAU); ctx.fill();
  // 열기 글로우
  ctx.globalCompositeOperation = "lighter";
  const gs = e.isCrit ? 16 : 12;
  ctx.globalAlpha = 0.85;
  ctx.drawImage(glowSprite(e.color), bx - gs, by - gs, gs * 2, gs * 2);
  // 무쇠 포탄 본체
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  const r = e.isCrit ? 5.2 : 4.4;
  const g = ctx.createRadialGradient(bx - r * 0.35, by - r * 0.35, r * 0.1, bx, by, r);
  g.addColorStop(0, "#9ca3af");
  g.addColorStop(0.45, "#374151");
  g.addColorStop(1, "#0b0f14");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(bx, by, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba(e.color, 0.8);
  ctx.lineWidth = 1;
  ctx.stroke();
  if (dt > 0) {
    P({ x: bx + rand(-1.5, 1.5), y: by + rand(-1.5, 1.5), vx: rand(-10, 10), vy: rand(-18, -4), kind: "smoke", size: rand(5, 8), life: rand(0.45, 0.7), drag: 0.95, grow: 1.1, alpha: 0.75 });
    if (Math.random() < 0.6) P({ x: bx, y: by, vx: rand(-20, 20), vy: rand(-20, 20), size: rand(2, 3.5), ramp: FIRE_RAMP, life: rand(0.15, 0.3), drag: 0.9 });
  }
};

export const CANNON_FLIGHT_MS = 420;

export function fxCannonShot(fromLat, fromLng, toLat, toLng, opts = {}) {
  const a = pt(fromLat, fromLng);
  const b = pt(toLat, toLng);
  if (!a || !b) return;
  const isCrit = Boolean(opts.crit);
  const hostile = Boolean(opts.hostile);
  const color = opts.color || (isCrit ? "#fde047" : hostile ? "#ef4444" : "#fb923c");
  const flight = (opts.flightMs || CANNON_FLIGHT_MS) / 1000;
  const q = quality();
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist, uy = dy / dist;
  const mx = a.x + ux * 16, my = a.y - 10 + uy * 10;

  // 1) 포구 섬광 + 화염 원뿔
  E({ type: "flash", x: mx, y: my, r: isCrit ? 64 : 50, color: "#fde047", dur: 0.18 });
  E({ type: "flash", x: mx, y: my, r: 22, color: "#ffffff", dur: 0.1 });
  E({ type: "ring", x: mx, y: my + 6, r0: 4, r: 30, w: 3, color: "#fed7aa", dur: 0.28, sq: 0.5 });
  for (let i = 0; i < Math.round(16 * q); i++) {
    const ang = Math.atan2(uy, ux) + rand(-0.32, 0.32);
    const sp = rand(260, 620);
    P({ x: mx, y: my, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, kind: "spark", size: rand(1.4, 2.6), ramp: FIRE_RAMP, life: rand(0.12, 0.24), drag: 0.84, grav: 80 });
  }
  for (let i = 0; i < Math.round(8 * q); i++) {
    const ang = Math.atan2(uy, ux) + rand(-0.25, 0.25);
    const sp = rand(150, 320);
    P({ x: mx, y: my, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, size: rand(9, 15), ramp: FIRE_RAMP, life: rand(0.14, 0.24), drag: 0.8, grow: -0.4 });
  }
  // 2) 포연: 앞으로 뿜어졌다가 느려지며 피어오름
  for (let i = 0; i < Math.round(11 * q); i++) {
    const ang = Math.atan2(uy, ux) + rand(-0.6, 0.6);
    const sp = rand(40, 170);
    P({ x: mx, y: my, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - rand(5, 25), kind: "smoke", size: rand(10, 16), life: rand(1.1, 1.8), drag: 0.92, grow: 2.2, alpha: 0.95, delay: rand(0, 0.08) });
  }
  // 3) 포물선 포탄
  E({ type: "cannonball", x: mx, y: my + 10, tx: b.x, ty: b.y - 4, arc: Math.min(90, 20 + dist * 0.3), color, isCrit, dur: flight });

  // 4) 착탄
  setTimeout(() => {
    const p = pt(toLat, toLng);
    if (!p) return;
    const X = p.x, Y = p.y - 4;
    const big = isCrit;
    E({ type: "flash", x: X, y: Y - 8, r: big ? 78 : 56, color, dur: 0.3 });
    E({ type: "flash", x: X, y: Y - 6, r: 24, color: "#ffffff", dur: 0.12 });
    E({ type: "ring", x: X, y: Y + 4, r0: 6, r: big ? 62 : 46, w: big ? 5 : 3.5, color: "#fed7aa", dur: 0.38, sq: 0.5 });
    if (opts.water !== false) {
      // 물기둥 + 물보라 + 파문
      for (let i = 0; i < Math.round((big ? 30 : 22) * q); i++) {
        P({ x: X + rand(-7, 7), y: Y, vx: rand(-70, 70), vy: rand(-460, -220), size: rand(2.5, 5.5), color: i % 3 ? "#e0f2fe" : "#7dd3fc", life: rand(0.55, 0.85), drag: 0.97, grav: 1050, alpha: 0.9 });
      }
      for (let i = 0; i < Math.round(12 * q); i++) {
        const ang = rand(-Math.PI, 0);
        P({ x: X, y: Y, vx: Math.cos(ang) * rand(80, 200), vy: Math.sin(ang) * rand(60, 160), kind: "spark", size: rand(1.2, 2), color: "#f0f9ff", life: rand(0.3, 0.5), drag: 0.9, grav: 700 });
      }
      E({ type: "ring", x: X, y: Y + 6, r0: 8, r: big ? 58 : 44, w: 2.5, color: "#bae6fd", dur: 0.9, sq: 0.42, delay: 0.06 });
      E({ type: "ring", x: X, y: Y + 6, r0: 6, r: big ? 40 : 30, w: 2, color: "#e0f2fe", dur: 0.9, sq: 0.42, delay: 0.26 });
    }
    // 폭발 파편 + 불꽃 + 연기
    for (let i = 0; i < Math.round((big ? 22 : 12) * q); i++) {
      const ang = rand(-Math.PI, 0);
      const sp = rand(160, big ? 460 : 340);
      P({ x: X, y: Y - 6, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, kind: "spark", size: rand(1.4, 2.8), ramp: FIRE_RAMP, life: rand(0.25, 0.5), drag: 0.9, grav: 760 });
    }
    for (let i = 0; i < Math.round((big ? 16 : 9) * q); i++) {
      P({ x: X + rand(-8, 8), y: Y - 6, vx: rand(-60, 60), vy: rand(-160, -60), size: rand(8, 14), ramp: FIRE_RAMP, life: rand(0.3, 0.55), drag: 0.9, grow: -0.4 });
    }
    for (let i = 0; i < Math.round(6 * q); i++) {
      P({ x: X + rand(-10, 10), y: Y - rand(4, 16), vx: rand(-20, 20), vy: rand(-40, -15), kind: "smoke", size: rand(12, 20), life: rand(1.1, 1.6), drag: 0.97, grow: 1.6, delay: rand(0.05, 0.2) });
    }
  }, Math.round(flight * 1000));
}
