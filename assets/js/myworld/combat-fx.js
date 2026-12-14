// ============================================================
// ⚔️ 전투 연출 강화 + PixelFX 캔버스 스킬 엔진 (v0.415)
//  - 고선명 PixelFX(image-rendering: pixelated) 멀티레이어 파티클 캔버스
//    · slash: 픽셀 초승달 검기 아크 + 백열 코어 + 16-bit 불꽃 스파크
//    · lightning: 다단 꺾임 픽셀 낙뢰 + 지면 전격 링 + 섬광
//    · ice: 16방향 회전 픽셀 빙결 파편 + 서리 노바 링 + 냉기 입자
//    · fire: 소용돌이 픽셀 화염 기둥 + 폭발 화구 + 상승 잔불
//    · meteor: 대각선 낙하 픽셀 운석 + 충격파 + 화염 파편 + 균열 링
//    · heal / buff: 상승하는 픽셀 룬 입자 + 회전 마법진 오라
//  - 기존 피해 숫자·넉백·돌진·피격·처치 연출과 완벽 통합 (유휴 시 rAF 자동 정지)
// ============================================================

let _map = null;
let _layer = null;
let _canvas = null;
let _ctx = null;
let _rafId = 0;
let _lastTs = 0;
let _hitstopUntil = 0;

const MAX_LIVE = 140;
let live = 0;

// PixelFX particles & geometric effects
const pfxParticles = []; // { x, y, vx, vy, sz, color, alpha, life, maxLife, gravity, drag, glow }
const pfxEffects = [];   // { type, x, y, r, color, age, dur, seed, lvScale, ... }
const MAX_PFX_PARTICLES = 420;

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
    `;
    document.head.appendChild(st);
  }

  _canvas = document.createElement("canvas");
  _canvas.className = "cfx-pixelfx-canvas";
  _canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:690;image-rendering:pixelated;";
  container.appendChild(_canvas);
  _ctx = _canvas.getContext("2d");
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);
  try { map.on("resize", resizeCanvas); } catch (_) {}
}

function resizeCanvas() {
  if (!_canvas || !_map) return;
  const c = _map.getContainer();
  const w = Math.max(1, c.clientWidth || window.innerWidth);
  const h = Math.max(1, c.clientHeight || window.innerHeight);
  // 2x pixel-art grid resolution for crisp chunky PixelFX look with high performance
  const scale = 0.5;
  _canvas.width = Math.max(1, Math.floor(w * scale));
  _canvas.height = Math.max(1, Math.floor(h * scale));
  if (_ctx) _ctx.imageSmoothingEnabled = false;
}

function startPfxLoop() {
  if (_rafId || !_ctx) return;
  _lastTs = performance.now();
  const step = (ts) => {
    const dt = Math.min(0.05, Math.max(0.001, (ts - _lastTs) / 1000));
    _lastTs = ts;
    // 어택스톱(Hitstop) 중에는 프레임을 짧게 정지시켜 타격감을 극대화
    if (ts >= _hitstopUntil) {
      renderPixelFx(dt);
    }
    if (pfxParticles.length > 0 || pfxEffects.length > 0) {
      _rafId = requestAnimationFrame(step);
    } else {
      _rafId = 0;
      if (_ctx && _canvas) _ctx.clearRect(0, 0, _canvas.width, _canvas.height);
    }
  };
  _rafId = requestAnimationFrame(step);
}

function spawnPfxParticle(x, y, vx, vy, sz, color, maxLife, opts = {}) {
  if (pfxParticles.length >= MAX_PFX_PARTICLES) return;
  pfxParticles.push({
    x: x * 0.5,
    y: y * 0.5,
    vx: vx * 0.5,
    vy: vy * 0.5,
    sz: Math.max(1.5, sz * 0.5),
    color,
    life: maxLife,
    maxLife,
    gravity: (opts.gravity ?? 0) * 0.5,
    drag: opts.drag ?? 0.96,
    twinkle: Boolean(opts.twinkle)
  });
  startPfxLoop();
}

function spawnPfxEffect(type, x, y, r, color, dur, lvScale = 1) {
  pfxEffects.push({
    type,
    x: x * 0.5,
    y: y * 0.5,
    r: Math.max(24, r * 0.5),
    color,
    age: 0,
    dur,
    seed: Math.random() * 1000,
    lvScale
  });
  startPfxLoop();
}

function drawPixelCircle(ctx, cx, cy, r, stepPx, color, alpha) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.fillStyle = color;
  const count = Math.max(16, Math.min(72, Math.floor((2 * Math.PI * r) / Math.max(2, stepPx))));
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const px = Math.round(cx + Math.cos(a) * r);
    const py = Math.round(cy + Math.sin(a) * r);
    ctx.fillRect(px, py, stepPx, stepPx);
  }
  ctx.restore();
}

function drawPixelBolt(ctx, x0, y0, x1, y1, color, alpha, seed) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  const segs = 9;
  let px = x0, py = y0;
  for (let i = 1; i <= segs; i++) {
    const t = i / segs;
    const jitter = i === segs ? 0 : (Math.sin(seed + i * 19.3) * 14);
    const nx = x0 + (x1 - x0) * t + jitter;
    const ny = y0 + (y1 - y0) * t;
    // Outer glow pixel steps
    const steps = Math.max(4, Math.ceil(Math.hypot(nx - px, ny - py) / 3));
    for (let s = 0; s <= steps; s++) {
      const k = s / steps;
      const gx = Math.round(px + (nx - px) * k);
      const gy = Math.round(py + (ny - py) * k);
      ctx.fillStyle = color;
      ctx.fillRect(gx - 2, gy - 2, 5, 5);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(gx - 1, gy - 1, 2, 2);
    }
    px = nx;
    py = ny;
  }
  ctx.restore();
}

function renderPixelFx(dt) {
  if (!_ctx || !_canvas) return;
  const ctx = _ctx;
  ctx.clearRect(0, 0, _canvas.width, _canvas.height);

  // 1. Render geometric PixelFX effects
  for (let i = pfxEffects.length - 1; i >= 0; i--) {
    const e = pfxEffects[i];
    e.age += dt;
    if (e.age >= e.dur) {
      pfxEffects.splice(i, 1);
      continue;
    }
    const p = e.age / e.dur;
    const inv = 1 - p;

    if (e.type === "slash") {
      // Sweeping 16-bit crescent blade arc
      const startAng = -Math.PI * 0.85 + p * Math.PI * 1.1;
      const sweep = Math.PI * 0.85;
      const rad = e.r * (0.72 + p * 0.35);
      const dots = 28;
      ctx.save();
      for (let d = 0; d <= dots; d++) {
        const f = d / dots;
        const a = startAng + f * sweep;
        const thick = Math.max(2, Math.round((1 - Math.abs(f - 0.5) * 2) * 6 * e.lvScale));
        const px = Math.round(e.x + Math.cos(a) * rad);
        const py = Math.round(e.y + Math.sin(a) * rad * 0.72);
        ctx.globalAlpha = inv * (0.4 + f * 0.6);
        ctx.fillStyle = e.color;
        ctx.fillRect(px - thick, py - thick, thick * 2, thick * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(px - 1, py - 1, 3, 3);
      }
      ctx.restore();
      drawPixelCircle(ctx, e.x, e.y, rad * 0.55, 2, e.color, inv * 0.5);
    } else if (e.type === "lightning") {
      // Multi-bolt pixel thunder strike
      const bolts = Math.min(5, 2 + Math.round(e.lvScale * 1.5));
      for (let b = 0; b < bolts; b++) {
        const ox = Math.sin(e.seed + b * 7.7) * e.r * 0.65;
        const oy = Math.cos(e.seed + b * 5.3) * e.r * 0.35;
        const tx = e.x + ox;
        const ty = e.y + oy;
        if (p < 0.72) {
          drawPixelBolt(ctx, tx + (b - 1) * 14, ty - 115, tx, ty, e.color, inv * 1.2, e.seed + b * 11);
        }
        drawPixelCircle(ctx, tx, ty, 6 + p * e.r * 0.55, 2, "#ffffff", inv * 0.85);
      }
      drawPixelCircle(ctx, e.x, e.y, 10 + p * e.r * 1.05, 3, e.color, inv * 0.8);
    } else if (e.type === "ice") {
      // Hexagonal pixel frost nova + expanding crystal spikes
      const rad = 8 + p * e.r * 1.05;
      drawPixelCircle(ctx, e.x, e.y, rad, 3, "#a5f3fc", inv * 0.9);
      drawPixelCircle(ctx, e.x, e.y, rad * 0.65, 2, "#ffffff", inv * 0.8);
      ctx.save();
      ctx.globalAlpha = inv;
      for (let s = 0; s < 8; s++) {
        const a = (s / 8) * Math.PI * 2 + p * 0.5;
        for (let k = 2; k <= 6; k++) {
          const d = (rad * k) / 6;
          const sx = Math.round(e.x + Math.cos(a) * d);
          const sy = Math.round(e.y + Math.sin(a) * d);
          ctx.fillStyle = k % 2 === 0 ? "#ffffff" : e.color;
          ctx.fillRect(sx - 2, sy - 2, 4, 4);
        }
      }
      ctx.restore();
    } else if (e.type === "fire") {
      // Swirling pixel flame vortex
      const rad = 10 + p * e.r * 1.05;
      drawPixelCircle(ctx, e.x, e.y, rad, 3, "#f97316", inv * 0.85);
      drawPixelCircle(ctx, e.x, e.y, rad * 0.72, 3, "#fde047", inv * 0.8);
      ctx.save();
      for (let arm = 0; arm < 5; arm++) {
        const a = (arm / 5) * Math.PI * 2 + p * Math.PI * 2.4;
        const fx = Math.round(e.x + Math.cos(a) * rad * 0.75);
        const fy = Math.round(e.y + Math.sin(a) * rad * 0.55 - p * 18);
        ctx.globalAlpha = inv;
        ctx.fillStyle = "#ef4444";
        ctx.fillRect(fx - 4, fy - 4, 8, 8);
        ctx.fillStyle = "#fef08a";
        ctx.fillRect(fx - 2, fy - 2, 4, 4);
      }
      ctx.restore();
    } else if (e.type === "meteor") {
      // Phase 1 (0..0.38): diagonal falling pixel meteor; Phase 2 (0.38..1): huge shockwave
      if (p < 0.38) {
        const f = p / 0.38;
        const mx = e.x - (1 - f) * 90;
        const my = e.y - (1 - f) * 120;
        ctx.save();
        for (let t = 0; t < 6; t++) {
          const tx = Math.round(mx - t * 8);
          const ty = Math.round(my - t * 11);
          const sz = Math.max(3, 12 - t * 2);
          ctx.globalAlpha = 1 - t * 0.14;
          ctx.fillStyle = t === 0 ? "#ffffff" : t < 3 ? "#fde047" : "#f97316";
          ctx.fillRect(tx - sz / 2, ty - sz / 2, sz, sz);
        }
        ctx.restore();
        drawPixelCircle(ctx, e.x, e.y, e.r * (0.4 + f * 0.3), 2, "#f43f5e", 0.55);
      } else {
        const f = (p - 0.38) / 0.62;
        const inv2 = 1 - f;
        drawPixelCircle(ctx, e.x, e.y, 8 + f * e.r * 1.25, 4, "#f97316", inv2 * 0.95);
        drawPixelCircle(ctx, e.x, e.y, 4 + f * e.r * 0.85, 3, "#fef08a", inv2 * 0.9);
        drawPixelCircle(ctx, e.x, e.y, e.r * 0.45, 2, "#f43f5e", inv2 * 0.65);
      }
    } else if (e.type === "sword_qi") {
      // 방향성 픽셀 검기(Sword Qi) 초승달 파동 + 잔상 + 십자 섬광
      const ang = e.ang || 0;
      const dist = e.dist || 36;
      const travel = Math.min(1, p * 1.35);
      const cx = e.x + Math.cos(ang) * dist * travel;
      const cy = e.y + Math.sin(ang) * dist * travel;
      const arcR = (e.r || 24) * (0.85 + p * 0.45);
      const span = Math.PI * (e.isCrit ? 0.92 : 0.72);
      const steps = 26;
      ctx.save();
      for (let layer = 0; layer < 2; layer++) {
        const lag = layer * 0.12;
        const lx = cx - Math.cos(ang) * (layer * 8);
        const ly = cy - Math.sin(ang) * (layer * 8);
        for (let s = 0; s <= steps; s++) {
          const f = s / steps;
          const a = ang - span * 0.5 + f * span;
          const taper = Math.sin(f * Math.PI);
          const thick = Math.max(2, Math.round(taper * (e.isCrit ? 7 : 5) * (layer === 0 ? 1 : 0.65)));
          const px = Math.round(lx + Math.cos(a) * arcR);
          const py = Math.round(ly + Math.sin(a) * arcR);
          ctx.globalAlpha = Math.max(0, (inv - lag) * (layer === 0 ? 1 : 0.55));
          ctx.fillStyle = e.color;
          ctx.fillRect(px - thick, py - thick, thick * 2, thick * 2);
          if (layer === 0 && taper > 0.35) {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(px - 1, py - 1, 3, 3);
          }
        }
      }
      // 타격 지점 백열 십자 섬광 (치명타 강조)
      if (p < 0.55) {
        const fxAlpha = (1 - p / 0.55) * (e.isCrit ? 1 : 0.75);
        const crossLen = Math.round((e.isCrit ? 22 : 14) * (1 - p));
        ctx.globalAlpha = fxAlpha;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(Math.round(cx - crossLen), Math.round(cy - 1), crossLen * 2, 3);
        ctx.fillRect(Math.round(cx - 1), Math.round(cy - crossLen), 3, crossLen * 2);
      }
      ctx.restore();
    } else if (e.type === "bow_arrow") {
      // 고속 픽셀 화살 투사체 + 깃털 꼬리 + 궤적 스트릭
      const f = Math.min(1, p);
      const ax = e.x + (e.tx - e.x) * f;
      const ay = e.y + (e.ty - e.y) * f;
      const ang = Math.atan2(e.ty - e.y, e.tx - e.x);
      const cos = Math.cos(ang), sin = Math.sin(ang);
      ctx.save();
      // 빛나는 궤적 꼬리
      const trailLen = Math.min(44, Math.hypot(e.tx - e.x, e.ty - e.y) * f);
      for (let t = 0; t < 12; t++) {
        const k = t / 12;
        const tx = Math.round(ax - cos * trailLen * k);
        const ty = Math.round(ay - sin * trailLen * k);
        const sz = Math.max(1, Math.round((1 - k) * (e.isCrit ? 5 : 3)));
        ctx.globalAlpha = (1 - k) * 0.85;
        ctx.fillStyle = t < 3 ? "#ffffff" : e.color;
        ctx.fillRect(tx - sz / 2, ty - sz / 2, sz, sz);
      }
      // 화살대 & 백열 화살촉
      ctx.globalAlpha = 1;
      for (let s = 0; s < 7; s++) {
        const sx = Math.round(ax - cos * s * 2);
        const sy = Math.round(ay - sin * s * 2);
        ctx.fillStyle = s < 2 ? "#ffffff" : s < 5 ? e.color : "#fde68a";
        ctx.fillRect(sx - 1, sy - 1, s < 2 ? 4 : 3, s < 2 ? 4 : 3);
      }
      ctx.restore();
    } else if (e.type === "heal" || e.type === "buff") {
      const rad = 14 + p * e.r * 0.65;
      drawPixelCircle(ctx, e.x, e.y, rad, 2, e.color, inv * 0.9);
      drawPixelCircle(ctx, e.x, e.y - p * 22, rad * 0.72, 2, "#ffffff", inv * 0.75);
    }
  }

  // 2. Render PixelFX particles
  for (let i = pfxParticles.length - 1; i >= 0; i--) {
    const pt = pfxParticles[i];
    pt.life -= dt;
    if (pt.life <= 0) {
      pfxParticles.splice(i, 1);
      continue;
    }
    pt.vx *= pt.drag;
    pt.vy = pt.vy * pt.drag + pt.gravity * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    let alpha = pt.life / pt.maxLife;
    if (pt.twinkle) alpha *= 0.55 + 0.45 * Math.sin(pt.life * 32);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.fillStyle = pt.color;
    const s = Math.max(1, Math.round(pt.sz));
    ctx.fillRect(Math.round(pt.x - s / 2), Math.round(pt.y - s / 2), s, s);
  }
  ctx.globalAlpha = 1;
}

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

// 피해 숫자 팝업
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

// 타격 스파크 (방사형 선 + 충격파 링 + PixelFX 스파크)
export function fxImpact(lat, lng, color = "#fde68a", big = false) {
  const p = pt(lat, lng);
  if (!p) return;
  const n = big ? 10 : 7;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * 360 + Math.random() * 25;
    const len = (big ? 34 : 22) + Math.random() * 14;
    add(div("cfx-spark", p.x, p.y - 12, `--ang:${ang}deg;--len:${len}px;background:linear-gradient(90deg, #fff, ${color});`), 320);
  }
  add(div("cfx-ring", p.x, p.y - 12, `border-color:${color};${big ? "--sz:96px;" : ""}`), 380);
  const pCount = big ? 16 : 9;
  for (let i = 0; i < pCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = (big ? 95 : 60) + Math.random() * 90;
    spawnPfxParticle(p.x, p.y - 10, Math.cos(a) * spd, Math.sin(a) * spd - 20, big ? 6 : 4, i % 3 === 0 ? "#ffffff" : color, 0.32 + Math.random() * 0.22, { gravity: 180 });
  }
}

// 대상 마커 피격 번쩍임 + 넉백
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

// 몬스터 → 대상 돌진 + 할퀴기 자국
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

// 유저 피격: 붉은 화면 테두리 + 캐릭터 흔들림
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

const SKILL_TINT = {
  slash: "#fde047",
  lightning: "#38bdf8",
  ice: "#67e8f9",
  fire: "#f97316",
  meteor: "#f43f5e",
  heal: "#4ade80",
  buff: "#facc15"
};

// 스킬 시전: PixelFX 멀티레이어 애니메이션 + 화면 번쩍임 + 스킬 레벨별 스케일 업
export function fxSkillCast(skillId, lat, lng, color, radiusPx = 120, skillLevel = 6) {
  const p = pt(lat, lng);
  if (!p) return;
  const c = color || SKILL_TINT[skillId] || "#fde68a";
  const lvScale = 0.78 + Math.max(1, Math.min(12, Number(skillLevel) || 6)) * 0.06;
  const r = Math.max(68, Math.min(260, radiusPx * lvScale));

  add(div("cfx-circle", p.x, p.y, `--c:${c};--sz:${Math.round(r * 1.15)}px;`), 860);
  const fl = document.createElement("div");
  fl.className = "cfx-flash";
  fl.style.setProperty("--c", c);
  document.body.appendChild(fl);
  setTimeout(() => fl.remove(), 340);

  // Trigger PixelFX canvas core animation
  const fxType = ["slash", "lightning", "ice", "fire", "meteor", "heal", "buff"].includes(skillId) ? skillId : "slash";
  const dur = fxType === "meteor" ? 0.92 : fxType === "slash" ? 0.36 : 0.68;
  spawnPfxEffect(fxType, p.x, p.y - 6, r, c, dur, lvScale);

  const count = Math.round((fxType === "slash" ? 18 : 34) * lvScale);
  if (fxType === "lightning") {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 190;
      spawnPfxParticle(p.x + (Math.random() - 0.5) * r * 0.7, p.y - 10, Math.cos(a) * spd, Math.sin(a) * spd - 35, 5, i % 2 === 0 ? "#ffffff" : c, 0.35 + Math.random() * 0.3, { twinkle: true });
    }
    for (let i = 0; i < 3; i++) {
      const ox = (Math.random() - 0.5) * r * 1.1, oy = (Math.random() - 0.5) * r * 0.65;
      setTimeout(() => add(div("cfx-bolt", p.x + ox, p.y + oy, `--h:${170 + Math.random() * 110}px;`), 280), i * 80);
    }
  } else if (fxType === "ice") {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.2;
      const spd = 80 + Math.random() * 150;
      spawnPfxParticle(p.x, p.y - 6, Math.cos(a) * spd, Math.sin(a) * spd, 6, i % 3 === 0 ? "#ffffff" : "#67e8f9", 0.5 + Math.random() * 0.35, { drag: 0.94, twinkle: true });
    }
  } else if (fxType === "fire") {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 55 + Math.random() * 140;
      const col = i % 3 === 0 ? "#fef08a" : i % 3 === 1 ? "#f97316" : "#ef4444";
      spawnPfxParticle(p.x + (Math.random() - 0.5) * 28, p.y - 4, Math.cos(a) * spd, Math.sin(a) * spd - 75, 6 + Math.random() * 3, col, 0.55 + Math.random() * 0.4, { gravity: -60, drag: 0.95 });
    }
  } else if (fxType === "meteor") {
    setTimeout(() => {
      add(div("cfx-crack", p.x, p.y, `--sz:${Math.max(120, r * 1.25)}px;`), 1400);
      for (let i = 0; i < count + 14; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 85 + Math.random() * 220;
        const col = i % 3 === 0 ? "#ffffff" : i % 3 === 1 ? "#fde047" : "#f43f5e";
        spawnPfxParticle(p.x, p.y - 6, Math.cos(a) * spd, Math.sin(a) * spd - 50, 7, col, 0.5 + Math.random() * 0.45, { gravity: 210, drag: 0.95 });
      }
    }, 340);
  } else if (fxType === "heal" || fxType === "buff") {
    for (let i = 0; i < 24; i++) {
      const ox = (Math.random() - 0.5) * 64;
      spawnPfxParticle(p.x + ox, p.y + 8, (Math.random() - 0.5) * 18, -75 - Math.random() * 85, 5, i % 2 === 0 ? "#ffffff" : c, 0.65 + Math.random() * 0.35, { drag: 0.97, twinkle: true });
    }
  } else {
    // slash
    add(div("cfx-sweep", p.x, p.y - 12, `--c:${c};`), 300);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 75 + Math.random() * 140;
      spawnPfxParticle(p.x, p.y - 10, Math.cos(a) * spd, Math.sin(a) * spd, 5, i % 2 === 0 ? "#ffffff" : c, 0.28 + Math.random() * 0.2, { drag: 0.92 });
    }
  }
}

// 어택스톱 (Hitstop): 짧은 타격 정지 프레임 + 백열 플래시로 묵직한 타격감 연출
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

// 칼/창 근접 공격: 방향성 PixelFX 검기(Sword Qi) + 후속 스파크
export function fxSwordQi(fromLat, fromLng, toLat, toLng, color = "#7dd3fc", isCrit = false) {
  const a = pt(fromLat, fromLng);
  const b = pt(toLat, toLng);
  if (!a || !b) return;
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const dist = Math.min(90, Math.max(28, Math.hypot(b.x - a.x, b.y - a.y))) * 0.5;
  pfxEffects.push({
    type: "sword_qi",
    x: a.x * 0.5,
    y: (a.y - 10) * 0.5,
    r: isCrit ? 30 : 21,
    ang,
    dist,
    isCrit,
    color: isCrit ? "#fde047" : (color || "#7dd3fc"),
    age: 0,
    dur: isCrit ? 0.32 : 0.24,
    seed: Math.random() * 1000,
    lvScale: isCrit ? 1.35 : 1.0
  });
  startPfxLoop();
  const n = isCrit ? 22 : 12;
  for (let i = 0; i < n; i++) {
    const spread = ang + (Math.random() - 0.5) * 1.3;
    const spd = (isCrit ? 120 : 80) + Math.random() * 130;
    spawnPfxParticle(
      b.x, b.y - 12,
      Math.cos(spread) * spd, Math.sin(spread) * spd - 15,
      isCrit ? 6 : 4,
      i % 2 === 0 ? "#ffffff" : (isCrit ? "#fde047" : color),
      0.24 + Math.random() * 0.2,
      { drag: 0.91 }
    );
  }
}

// 활 원거리 공격: 고속 PixelFX 화살 투사체 + 시위 스파크 + 착탄 관통 파편
export function fxBowArrow(fromLat, fromLng, toLat, toLng, color = "#67e8f9", isCrit = false) {
  const a = pt(fromLat, fromLng);
  const b = pt(toLat, toLng);
  if (!a || !b) return;
  const pxDist = Math.hypot(b.x - a.x, b.y - a.y);
  const dur = Math.max(0.10, Math.min(0.24, pxDist / 1600));
  const c = isCrit ? "#fde047" : (color || "#67e8f9");
  // 시위 발사 스파크
  for (let i = 0; i < 6; i++) {
    const rad = Math.random() * Math.PI * 2;
    spawnPfxParticle(a.x, a.y - 14, Math.cos(rad) * 45, Math.sin(rad) * 45, 3, "#ffffff", 0.16, { drag: 0.88 });
  }
  pfxEffects.push({
    type: "bow_arrow",
    x: a.x * 0.5,
    y: (a.y - 14) * 0.5,
    tx: b.x * 0.5,
    ty: (b.y - 14) * 0.5,
    isCrit,
    color: c,
    age: 0,
    dur,
    seed: Math.random() * 1000,
    lvScale: 1
  });
  startPfxLoop();
  // 착탄 순간 관통 파편
  setTimeout(() => {
    const bNow = pt(toLat, toLng) || b;
    const ang = Math.atan2(bNow.y - a.y, bNow.x - a.x);
    const n = isCrit ? 18 : 10;
    for (let i = 0; i < n; i++) {
      const spread = ang + (Math.random() - 0.5) * 1.1;
      const spd = 95 + Math.random() * 130;
      spawnPfxParticle(bNow.x, bNow.y - 14, Math.cos(spread) * spd, Math.sin(spread) * spd, isCrit ? 6 : 4, i % 2 === 0 ? "#ffffff" : c, 0.24 + Math.random() * 0.18, { drag: 0.92 });
    }
  }, Math.round(dur * 850));
}

// 기마(말 탑승) 공격 모션 트리거: 말/기수 도약·베기·활당김 애니메이션 + 무기 이펙트 오버레이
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

  // 기수 손 위치에 선명한 검기 베기 / 활 에너지 섬광 오버레이 추가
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

// 처치: 파편 폭발 + 금화 튐 + PixelFX 버스트
export function fxKill(lat, lng, color = "#fde047", coins = 5) {
  const p = pt(lat, lng);
  if (!p) return;
  fxImpact(lat, lng, color, true);
  for (let i = 0; i < coins; i++) {
    const dx = (Math.random() - 0.5) * 70;
    add(div("cfx-coin", p.x, p.y - 14, `--dx:${dx}px;`), 820);
  }
}
