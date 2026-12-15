// ============================================================
// 👑 왕의 진상품 수레 레이드 (1일 1회 협동 습격) — 적용자: Claude · v0.310
//  기획서: "왕의 진상품 수레 레이드 기획서" (Claude Doc)
//  서버: supabase/myworld_royal_convoy.sql
//   - 행렬 위치 = 서버 출발 시각 + 경로 + 검문소(20초)·바리케이드(8초) 정차 + 말 사망 시각 (travelAt 은 rc_traveled 와 같은 계산)
//   - 유닛 HP·말 수·성공/실패·정산은 서버가 판정, 브라우저는 연출과 2.5초 묶음 피해 보고만 담당
//  유닛은 state.monsters 에 royalConvoy 플래그로 들어가 기존 평타·스킬·자동 추격 코드를 그대로 씁니다.
// ============================================================

const IMG = "../assets/images/";
const RC_IMG = `${IMG}worldmap/events/royal_convoy/`;
const BASE_SPEED = 8000 / 3600; // 시속 8km (m/s)
const POLL_NEAR_MS = 2500;
const POLL_FAR_MS = 15000;
const POLL_IDLE_MS = 60000;
const FLUSH_MS = 2500;
const JOIN_RADIUS_M = 300;
const NEAR_RADIUS_M = 450;

export const RC_ROLES = {
  assault: { key: "assault", icon: "⚔️", name: "돌격", need: "공격력 3,000 이상", desc: "말·경비병·마차에 주 피해" },
  shield: { key: "shield", icon: "🛡️", name: "방패", need: "방어력 1,200 이상", desc: "경비병 어그로를 끌고 길목을 막음 (받은 피해 ×0.6 기여)" },
  support: { key: "support", icon: "💖", name: "지원", need: "사제·음유시인", desc: "회복·버프, 동료 보조 (회복량 ×0.5 기여)" }
};

// 경비병 16 + 호위대장 1 + 말 6 + 마차 1 (서버 guard_hp 인덱스 순서와 동일)
// v0.339: 혼자서도 끝날 만큼 약해서 체력 전부 ×5 (서버 기본값·호위대장 등장 기준과 함께 변경)
// v0.355: 난이도 ×3 — 전 유닛 체력 ×3 (서버 supabase/myworld_royal_convoy_x3_20261213.sql 과 같은 값) + 공격력 ×3
export const RC_CART_HP = 37500000;
export const RC_CAPTAIN_HP = 12000000;
const GUARD_DEFS = [
  ...[0, 1, 2, 3].map((i) => ({ key: `g${i}`, kind: "lancer", name: "창기병 경비대", badge: "🗡️", hp: 1200000, atk: 3300, def: 400, cd: 1400, engage: 25, gtype: "GUARD", glv: 1, size: 120 })),
  ...[4, 5, 6, 7].map((i) => ({ key: `g${i}`, kind: "axe", name: "광전사", badge: "🪓", hp: 900000, atk: 4800, def: 250, cd: 1450, engage: 20, gtype: "GUARD_AXE", glv: 4, size: 120 })),
  ...[8, 9, 10, 11].map((i) => ({ key: `g${i}`, kind: "archer", name: "마차 궁수", badge: "🏹", hp: 600000, atk: 3600, def: 150, cd: 1800, engage: 60, gtype: "GUARD", glv: 1, size: 72 })),
  ...[12, 13, 14, 15].map((i) => ({ key: `g${i}`, kind: "paladin", name: "성기사 근위대", badge: "🛡️", hp: 2250000, atk: 2700, def: 900, cd: 1350, engage: 25, gtype: "GUARD_PALADIN", glv: 7, size: 132 }))
];
// 대열 오프셋 [앞(+)/뒤(-), 좌(-)/우(+)] — 마차 중심 기준, "화면 픽셀" 단위 (v0.310)
//  스프라이트는 줌과 무관하게 같은 픽셀 크기로 그려지므로, 대열 간격도 현재 줌의 m/px 로 환산해
//  어느 줌에서나 말 6마리가 마차 앞에 붙어 달리고 기사들이 겹치지 않게 함
const SLOT_PX = {
  cart: [0, 0],
  captain: [-48, 114],
  h4: [117, -29], h5: [117, 29], h2: [174, -29], h3: [174, 29], h0: [231, -29], h1: [231, 29],
  g0: [330, -55], g1: [330, 55], g2: [282, -55], g3: [282, 55],     // 선두 창기병
  g4: [144, -132], g5: [30, -132], g6: [144, 132], g7: [30, 132],   // 측면 도끼 광전사 2+2
  g8: [19, -22], g9: [19, 22], g10: [-19, -22], g11: [-19, 22],     // 마차 위 궁수
  g12: [-132, -55], g13: [-132, 55], g14: [-210, -55], g15: [-210, 55] // 후미 성기사
};
// v0.338: 유저 캐릭터(화면 약 40px)와 비례 맞춤 → 전체 0.42배 (스프라이트 + 대열 간격 모두)
//  (v0.337 0.6배도 기사가 유저보다 커서 추가 축소) 기사 인물 키 ≈ 30~33px · 말 폭 55px · 마차 폭 109px
const RC_SCALE = 0.42;
const HORSE_W = Math.round(130 * RC_SCALE);   // 말 스프라이트 폭(px) — 196×180 렌더
const WAGON_W = Math.round(260 * RC_SCALE);  // 마차 스프라이트 폭(px) — 말과 같은 m/px 로 렌더한 392×360 캔버스 (말의 2배 캔버스)

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function fmtMmSs(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
// 내 기기 시간 기준 HH:MM (예: 출발 18:00 → 참가 등록 17:50)
function fmtClock(ms) {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
function fmtNum(n) { return Math.round(Number(n) || 0).toLocaleString(); }
function esc(s) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

// ---------------------------------------------------------------
// 행렬 이동 계산 (서버 rc_traveled 와 같은 규칙)
// ---------------------------------------------------------------
export function travelAt(conv, tMs) {
  const len = Number(conv?.routeLen || 0);
  if (!conv || !(len > 0) || !conv.departAt) return { d: 0, moving: false, stop: "wait" };
  if (conv.endTraveled != null) return { d: Number(conv.endTraveled), moving: false, stop: "end" };
  const vt = (tMs - conv.departAt) / 1000;
  if (vt <= 0) return { d: 0, moving: false, stop: "wait" };
  const stops = [
    ...(conv.checkpoints || []).map((c) => ({ d: Number(c.d), dur: 20, kind: "checkpoint" })),
    ...(conv.barricades || []).map((b) => ({ d: Number(b.d), dur: 8, kind: "barricade", b }))
  ].sort((a, b) => (a.d - b.d) || (a.dur - b.dur));
  const deaths = (conv.horseDeadAt || []).filter((x) => x != null).map((x) => (Number(x) - conv.departAt) / 1000).sort((a, b) => a - b);
  let d = 0, tc = 0, k = 0, si = 0, di = 0;
  for (let guard = 0; guard < 200; guard++) {
    const v = k >= 4 ? 0 : BASE_SPEED * (1 - 0.12 * k);
    if (v <= 0) return { d: Math.min(d, len), moving: false, stop: "halt" };
    const th = di < deaths.length ? deaths[di] : 1e12;
    const hasStop = si < stops.length && stops[si].d < len;
    const reach = tc + Math.max(0, (hasStop ? stops[si].d : len) - d) / v;
    if (th < reach && th < vt) { d += v * Math.max(0, th - tc); tc = Math.max(tc, th); k++; di++; continue; }
    if (reach >= vt) return { d: Math.min(len, d + v * (vt - tc)), moving: true, stop: null, speed: v, horsesDown: k };
    if (!hasStop) return { d: len, moving: false, stop: "arrived" };
    d = Math.max(d, stops[si].d);
    const pauseEnd = reach + stops[si].dur;
    if (pauseEnd >= vt) return { d, moving: false, stop: stops[si].kind, stopInfo: stops[si], stopLeft: pauseEnd - vt };
    tc = pauseEnd;
    si++;
    while (di < deaths.length && deaths[di] <= tc) { k++; di++; }
  }
  return { d: Math.min(d, len), moving: false, stop: "halt" };
}

export function initRoyalConvoy(ctx) {
  const { state, map, L } = ctx;
  const sb = () => ctx.getSupabase?.();
  const $ = (id) => document.getElementById(id);

  let cs = null;                 // 마지막 서버 상태
  let serverOffset = 0;          // 서버시각 - 로컬시각
  let route = null;              // [{lat,lng}]
  let cum = null;                // 누적 거리
  let polling = false;
  let pollTimer = null;
  let routeSubmitAt = 0;
  const units = new Map();       // key -> monster
  const pending = {};            // key -> 미전송 피해
  let pendTaken = 0;
  let pendHeal = 0;
  let flushTimer = null;
  let localDeaths = 0;
  let reviveUsedLocal = false;
  let wasDead = false;
  let lastFrameAt = 0;
  let frame = null;              // 이번 프레임 행렬 위치
  const unitAi = new Map();      // key -> {lastAtkAt, lat, lng}
  let captainAoe = null;         // {lat,lng,fireAt,circle}
  let captainLastAoeAt = 0;
  let layers = { routeLine: null, castle: null, origin: null, checkpoints: [], barricades: [] };
  let lastLayerSig = "";
  let lastRouteDrawAt = 0;
  let barricadeMode = false;
  let lastHooveAt = 0;
  let announcedPrev = {};
  let settleShownFor = "";
  let panelOpen = false;
  const claimedLocal = new Set();
  // 🧪 관리자 전용 테스트 행렬 (서버 미사용 · 내 화면에만 · 보상/정산 없음)
  let testMode = null;           // { startedAt }

  // ---------------- 시간·경로 ----------------
  const nowS = () => Date.now() + serverOffset;
  function annKey(kind) { return `rc_ann_${cs?.date || ""}_${kind}`; }
  function announceOnce(kind, fn) {
    if (!cs?.date) return;
    const k = annKey(kind);
    if (announcedPrev[k]) return;
    announcedPrev[k] = true;
    try { if (localStorage.getItem(k)) return; localStorage.setItem(k, "1"); } catch (_) {}
    fn();
  }

  function setRoute(arr) {
    if (!Array.isArray(arr) || arr.length < 2) return;
    route = arr.map((p) => ({ lat: Number(p[0]), lng: Number(p[1]) }));
    cum = [0];
    for (let i = 1; i < route.length; i++) cum.push(cum[i - 1] + ctx.distMeters(route[i - 1].lat, route[i - 1].lng, route[i].lat, route[i].lng));
  }
  function provisionalLine() {
    // 출발 전에는 경로가 비공개 → 출발지에서 왕성 방향 직선으로 대기 대열 표시
    if (!cs?.origin || !cs?.castle) return null;
    const a = cs.origin, b = cs.castle;
    const L0 = ctx.distMeters(a.lat, a.lng, b.lat, b.lng) || 1;
    return { pts: [{ lat: a.lat, lng: a.lng }, { lat: b.lat, lng: b.lng }], cum: [0, L0] };
  }
  function pathData() {
    if (route && cum) return { pts: route, cum };
    return provisionalLine();
  }
  function pointAt(d) {
    const pd = pathData();
    if (!pd) return null;
    const { pts, cum: cm } = pd;
    if (d <= 0) return { lat: pts[0].lat, lng: pts[0].lng, i: 1 };
    for (let i = 1; i < pts.length; i++) {
      if (cm[i] >= d) {
        const k = cm[i] - cm[i - 1] > 0 ? (d - cm[i - 1]) / (cm[i] - cm[i - 1]) : 0;
        return { lat: pts[i - 1].lat + (pts[i].lat - pts[i - 1].lat) * k, lng: pts[i - 1].lng + (pts[i].lng - pts[i - 1].lng) * k, i };
      }
    }
    const l = pts[pts.length - 1];
    return { lat: l.lat, lng: l.lng, i: pts.length - 1 };
  }
  // d 지점 진행 방향 (동쪽 x, 북쪽 y 단위벡터) — 앞뒤 8m 평균으로 부드럽게
  function headingAt(d) {
    const a = pointAt(Math.max(0, d - 8));
    const b = pointAt(d + 8);
    if (!a || !b) return { x: 1, y: 0 };
    const kx = 111320 * Math.cos((a.lat * Math.PI) / 180);
    let x = (b.lng - a.lng) * kx, y = (b.lat - a.lat) * 111320;
    const n = Math.hypot(x, y);
    if (n < 0.01) return frame?.head || { x: 1, y: 0 };
    return { x: x / n, y: y / n };
  }
  function offsetBy(p, head, along, lateral) {
    // lateral(+) = 진행 방향 오른쪽
    const rx = head.y, ry = -head.x;
    const ex = head.x * along + rx * lateral;
    const ny = head.y * along + ry * lateral;
    return { lat: p.lat + ny / 111320, lng: p.lng + ex / (111320 * Math.cos((p.lat * Math.PI) / 180)) };
  }
  // 8방향: 렌더한 5방향(오른쪽·오른쪽아래·아래·오른쪽위·위) + 왼쪽 계열은 좌우 반전
  function dirOf(head) {
    const a = (Math.atan2(head.y, head.x) * 180) / Math.PI; // 동=0, 북=90
    const sec = ((Math.round(a / 45) % 8) + 8) % 8;
    return [
      { dir: "right", flip: false }, { dir: "upright", flip: false }, { dir: "up", flip: false }, { dir: "upright", flip: true },
      { dir: "right", flip: true }, { dir: "downright", flip: true }, { dir: "down", flip: false }, { dir: "downright", flip: false }
    ][sec];
  }
  // 현재 줌의 m/px (Web Mercator) — 대열 간격을 스프라이트 크기에 맞추기 위함
  function mpp(lat) {
    const z = Math.max(16, Math.min(20, map.getZoom?.() ?? 18));
    return (156543.03392 * Math.cos((lat * Math.PI) / 180)) / Math.pow(2, z);
  }

  function convState() {
    if (!cs) return null;
    return {
      routeLen: cs.routeLen,
      departAt: cs.departAt,
      checkpoints: cs.checkpoints || [],
      barricades: route ? (cs.barricades || []) : [],
      horseDeadAt: cs.horseDeadAt || [],
      endTraveled: cs.endTraveled
    };
  }

  function computeFrame(now) {
    if (!cs || !(cs.status === "scheduled" || cs.status === "running" || cs.status === "success" || cs.status === "failed")) return null;
    const pd = pathData();
    if (!pd) return null;
    const tr = cs.status === "scheduled" ? { d: 0, moving: false, stop: "wait" } : travelAt(convState(), nowS());
    const p = pointAt(tr.d);
    if (!p) return null;
    const head = headingAt(tr.d);
    return { now, tr, d: tr.d, p, head, ...dirOf(head) };
  }
  function ensureFrame(now) {
    if (now !== lastFrameAt) { lastFrameAt = now; frame = computeFrame(now); }
    return frame;
  }

  // ---------------- 참가자·권한 ----------------
  const me = () => cs?.me || null;
  const joined = () => Boolean(cs?.me);
  const running = () => cs?.status === "running";
  const spectator = () => joined() && Math.max(localDeaths, Number(cs?.me?.deaths || 0)) >= 2;
  function myStats() {
    const d = ctx.calcStats();
    return { atk: Math.round(d.atk || 0), def: Math.round(d.def || 0), maxHp: d.maxHp, level: state.player?.level || 1, cls: state.player?.charClass || "" };
  }
  function eligibleRoles() {
    const s = myStats();
    return {
      assault: s.level >= 10 && s.atk >= 3000,
      shield: s.level >= 10 && s.def >= 1200,
      support: s.level >= 10 && (s.cls === "cleric_priest" || s.cls === "bard_minstrel")
    };
  }
  function convoyPos() {
    const f = ensureFrame(Date.now());
    return f ? f.p : (cs?.origin || null);
  }
  function distToConvoy(lat, lng) {
    const p = convoyPos();
    return p ? ctx.distMeters(lat, lng, p.lat, p.lng) : Infinity;
  }

  // ---------------- 유닛 생성·제거 ----------------
  function unitTpl(def) {
    return { name: def.name, tier: 9, size: def.size || 46, hp: def.hp, def: def.def, atk: def.atk || 0, gp: 0, gold: 0, exp: 0, isBoss: false, anims: { idle: { frames: 1, prefix: "" } }, path: "" };
  }
  function unitDefs() {
    const list = [{ key: "cart", kind: "cart", name: "👑 왕의 진상품 마차", hp: RC_CART_HP, def: 600, size: 96 }];
    for (let i = 0; i < 6; i++) list.push({ key: `h${i}`, kind: "horse", idx: i, name: "진상품 마차 말", hp: 750000, def: 200, size: 54 });
    GUARD_DEFS.forEach((g) => list.push(g));
    list.push({ key: "captain", kind: "captain", name: "👑 호위대장", hp: RC_CAPTAIN_HP, atk: 7200, def: 700, cd: 1600, engage: 30, gtype: "GUARD_PALADIN", glv: 7, size: 112 });
    return list;
  }
  function serverHp(key) {
    if (!cs) return 0;
    if (key === "cart") return Number(cs.cartHp || 0);
    if (key === "captain") return cs.captainAt ? Number(cs.captainHp || 0) : RC_CAPTAIN_HP; // 등장 전에는 행렬 옆에서 대기(공격 불가)
    if (key[0] === "h") return Number(cs.horseHp?.[Number(key.slice(1))] ?? 0);
    if (key[0] === "g") return Number(cs.guardHp?.[Number(key.slice(1))] ?? 0);
    return 0;
  }
  function wantUnits() {
    if (!cs) return false;
    if (!(cs.status === "scheduled" || cs.status === "running")) return false;
    if (cs.status === "scheduled" && !cs.origin) return false;
    if (cs.status === "scheduled" && nowS() < cs.departAt - 10 * 60000) return false; // 10분 전부터 대기 대열 등장
    if (!state.player?.created) return false;
    // 근처(1.5km) 유저에게만 유닛을 띄움 (멀리 있는 유저는 상단 바·지도 경로만)
    return distToConvoy(state.pos.lat, state.pos.lng) <= 1500;
  }
  function syncUnits() {
    if (!wantUnits()) { clearUnits(); return; }
    const f = ensureFrame(Date.now());
    if (!f) return;
    unitDefs().forEach((def) => {
      const hp = serverHp(def.key);
      let m = units.get(def.key);
      if (m && (m.dead || !state.monsters.includes(m))) { units.delete(def.key); m = null; } // 다른 코드가 지운 경우 다시 생성
      if (hp <= 0) {
        if (m) removeUnit(m, true);
        return;
      }
      if (!m) {
        const pos = slotFor(def.key, f);
        m = {
          id: `rc_${cs.date}_${def.key}`,
          royalConvoy: true, rcKey: def.key, rcDef: def,
          tileKey: null, tplKey: `royal_${def.kind}`, tpl: unitTpl(def),
          lat: pos.lat, lng: pos.lng, homeLat: pos.lat, homeLng: pos.lng,
          hp, maxHp: def.hp, lastHp: hp, anim: "walk", animUntil: 0, frozenUntil: 0, lastAtkAt: 0,
          aggro: false, siegeAggro: false, dead: false, flip: f.flip
        };
        units.set(def.key, m);
        ctx.addMonster(m);
      }
      m.hp = Math.max(1, hp - (pending[def.key] || 0));
    });
  }
  function removeUnit(m, withFx) {
    units.delete(m.rcKey);
    unitAi.delete(m.rcKey);
    if (withFx) {
      try { ctx.spawnBurst(m.lat, m.lng, m.rcDef.kind === "horse" ? "#f59e0b" : "#fde047", m.rcDef.kind === "cart" ? 160 : 70); } catch (_) {}
      if (m.rcDef.kind === "horse") { sfxNeigh(); ctx.floatText(m.lat, m.lng, "🐴 말이 쓰러졌다! 행렬 속도 -12%", "#fdba74"); }
    }
    ctx.removeMonster(m);
  }
  function clearUnits() {
    [...units.values()].forEach((m) => removeUnit(m, false));
    clearCaptainAoe();
  }

  // ---------------- 렌더 ----------------
  const HORSE8 = `${RC_IMG}horse/`;
  const WAGON8 = `${RC_IMG}wagon/`;
  function unitDir(m, f) {
    return { dir: m.rcDirName || f?.dir || "right", flip: m.rcDirName ? Boolean(m.rcFlip) : Boolean(f?.flip) };
  }
  function horseFrameUrl(m, f) {
    const tick = ctx.getAnimTick();
    const { dir } = unitDir(m, f);
    if (!(f && f.tr.moving)) return `${HORSE8}horse_${dir}_idle.webp`;
    return `${HORSE8}horse_${dir}_run_${(tick + m.rcDef.idx * 3) % 8}.webp`;
  }
  function wagonFrameUrl(m, f) {
    const { dir } = unitDir(m, f);
    const i = f && f.tr.moving ? Math.floor(ctx.getAnimTick() / 1) % 4 : 0;
    return `${WAGON8}wagon_${dir}_${i}.webp`;
  }
  function guardFrameUrl(m) {
    const def = m.rcDef;
    const anim = m.anim === "attack" ? "attack" : m.anim === "hit" ? "hit" : m.anim === "walk" ? "walk" : "idle";
    return ctx.getGuardFrameUrl(def.glv || 1, anim, ctx.getAnimTick() + (Number(String(def.key).replace(/\D/g, "")) || 0), def.kind === "captain" ? "ROYAL_CAPTAIN" : (def.gtype || "GUARD"));
  }
  // 스프라이트 표시 크기 [폭, 높이, 발 위치(이미지 높이 대비)]
  function spriteBox(def) {
    if (def.kind === "horse") return [HORSE_W, Math.round((HORSE_W * 180) / 196), 0.72];
    if (def.kind === "cart") return [WAGON_W, Math.round((WAGON_W * 360) / 392), 0.71];
    const w = Math.round(def.size * 2 * RC_SCALE); // 기사 프레임은 400×222 (인물은 가운데 40%) → 폭 2배로 그려야 인물 키가 size 의 약 60%
    return [w, Math.round((w * 222) / 400), 0.69, 0.59];
  }
  function unitHtml(m) {
    const f = frame || ensureFrame(Date.now());
    const def = m.rcDef;
    const pct = Math.max(0, Math.min(100, (m.hp / m.maxHp) * 100));
    // 체력이 가득 찬 경비병·말은 체력바를 숨겨 대열이 깔끔하게 보이게 (마차·호위대장은 항상 표시)
    const showBar = def.kind === "cart" || def.kind === "captain" || pct < 99.9;
    const [w, h] = spriteBox(def);
    const hpBar = `<div class="wm-hp-bar rc-hp${def.kind === "cart" ? " rc-hp-cart" : ""}${showBar ? "" : " rc-hp-hide"}"><div class="wm-hp-fill" style="width:${Math.max(3, pct)}%"></div></div>`;
    const { flip } = def.kind === "horse" || def.kind === "cart" ? unitDir(m, f) : { flip: Boolean(m.flip) };
    const fl = flip ? "transform:scaleX(-1);" : "";
    if (def.kind === "horse") {
      return `<div class="wm-marker rc-unit rc-horse">${hpBar}<img class="wm-sprite-img rc-img" src="${horseFrameUrl(m, f)}" style="width:${w}px;height:${h}px;${fl}" alt="말" /></div>`;
    }
    if (def.kind === "cart") {
      return `<div class="wm-marker rc-unit rc-cart">${hpBar}<img class="wm-sprite-img rc-img rc-wagon" src="${wagonFrameUrl(m, f)}" style="width:${w}px;height:${h}px;${fl}" alt="진상품 마차" /><div class="wm-name-plate rc-plate">👑 왕의 진상품</div></div>`;
    }
    const isCap = def.kind === "captain";
    const capWait = isCap && !cs?.captainAt;
    const gBar = hpBar.replace('class="wm-hp-bar', `style="transform:translateX(${Math.round(w * 0.09)}px)" class="wm-hp-bar`);
    return `<div class="wm-marker rc-unit rc-guard rc-${def.kind}" style="width:${w}px;">${capWait ? "" : gBar}<span class="rc-badge" style="left:${Math.round(w * 0.66)}px;top:${Math.round(h * 0.12)}px;">${isCap ? "👑" : def.badge}</span><img class="wm-sprite-img rc-img${isCap ? " rc-captain-img" : ""}" src="${guardFrameUrl(m)}" style="width:${w}px;height:${h}px;${fl}" alt="${esc(def.name)}" />${isCap ? `<div class="wm-name-plate rc-plate rc-plate-boss">${capWait ? "👑 호위대장 · 마차 50%↓ 출전" : "👑 호위대장"}</div>` : ""}</div>`;
  }
  function buildIcon(m) {
    const [w, h, foot, cx = 0.5] = spriteBox(m.rcDef);
    const barH = 8;
    const plate = m.rcDef.kind === "cart" || m.rcDef.kind === "captain" ? 18 : 0;
    return L.divIcon({ className: "", html: unitHtml(m), iconSize: [w, barH + h + plate], iconAnchor: [w * cx, barH + h * foot] });
  }
  function updateMarker(m, mk) {
    if (!mk) return;
    const el = mk.getElement();
    if (!el) return mk.setIcon(buildIcon(m));
    const img = el.querySelector("img.rc-img");
    const fill = el.querySelector(".wm-hp-fill");
    if (!img || !fill) return mk.setIcon(buildIcon(m));
    const f = frame;
    const def = m.rcDef;
    let url;
    if (def.kind === "horse") url = horseFrameUrl(m, f);
    else if (def.kind === "cart") url = wagonFrameUrl(m, f);
    else url = guardFrameUrl(m);
    if (img.getAttribute("src") !== url) img.src = url;
    const { flip } = def.kind === "horse" || def.kind === "cart" ? unitDir(m, f) : { flip: Boolean(m.flip) };
    img.style.transform = flip ? "scaleX(-1)" : "";
    img.classList.toggle("hit-flash", m.anim === "hit");
    const pctNow = Math.max(0, Math.min(100, (m.hp / m.maxHp) * 100));
    fill.style.width = `${Math.max(3, pctNow)}%`;
    if (def.kind !== "cart" && def.kind !== "captain") fill.parentElement?.classList.toggle("rc-hp-hide", pctNow >= 99.9);
  }

  // ---------------- 유닛 AI (프레임마다) ----------------
  function stoppedNow(f) { return f && !f.tr.moving; }
  // 대열 자리: 길을 따라 앞뒤로 배치(굽은 도로에서도 말이 도로 위로 달림) + 진행 방향 기준 좌우 간격
  function slotFor(key, f) {
    const k = mpp(f.p.lat);
    let [along, lat] = (SLOT_PX[key] || [0, 0]).map((v) => v * k * RC_SCALE);
    const isGuard = key[0] === "g" || key === "captain";
    if (isGuard && stoppedNow(f) && f.tr.stop !== "wait") {
      // 마차가 멈추면 경비병이 마차 주변으로 모여 방진 (방어 +20%)
      const n = Math.hypot(along, lat);
      if (n > 30) { along = (along / n) * 30; lat = (lat / n) * 30; }
    }
    const len = Number(cs?.routeLen || 0);
    const dd = f.d + along;
    if (route && dd >= 0 && dd <= len) {
      const base = pointAt(dd);
      const h = headingAt(dd);
      const pos = offsetBy(base, h, 0, lat);
      pos.head = h;
      return pos;
    }
    const pos = offsetBy(f.p, f.head, along, lat);
    pos.head = f.head;
    return pos;
  }

  function guardDefBonus() {
    const f = frame;
    let mult = 1;
    if (stoppedNow(f) && f.tr.stop !== "wait") mult += 0.2;
    if ([12, 13, 14, 15].some((i) => Number(cs?.guardHp?.[i] || 0) > 0)) mult += 0.1; // 성기사 주변 방어 +10%
    return mult;
  }
  function aggroTargetOther() {
    const uid = cs?.aggroUid;
    if (!uid || uid === state.userId) return null;
    const op = (state.otherPlayers || []).find((x) => x.user_id === uid);
    if (!op || op.last_lat == null) return null;
    const lat = op.displayLat ?? op.last_lat, lng = op.displayLng ?? op.last_lng;
    if (distToConvoy(lat, lng) > 80) return null;
    return { lat, lng };
  }
  function supportNearby(f) {
    const roles = cs?.roles || {};
    return (state.otherPlayers || []).some((op) => roles[op.user_id] === "support" && op.last_lat != null
      && ctx.distMeters(op.displayLat ?? op.last_lat, op.displayLng ?? op.last_lng, f.p.lat, f.p.lng) <= 60);
  }
  function convoyHurt(raw, label, src, isAoe = false) {
    if (state.isDead || !state.player) return;
    const fixedDef = Number(me()?.def || myStats().def || 0);
    // 레이드 보스와 같은 감쇠: 방어력 65% 차감, 최소 15% 는 들어감 (기획서: 방어 1,200 방패가 창기병 2명을 약 40초 버팀)
    const dmg = Math.max(Math.round(raw * 0.15), Math.round(raw - fixedDef * 0.65));
    const before = state.player.hp;
    ctx.hurtPlayer(dmg, label, { category: "hit", rawDirect: true, lat: src.lat, lng: src.lng });
    const taken = Math.max(0, before - state.player.hp);
    if (taken > 0 && me()?.role === "shield" && running()) { pendTaken += taken; scheduleFlush(); }
    if (isAoe) ctx.shakeMap?.(true);
  }
  function tickUnit(m, mk, now) {
    const f = ensureFrame(now);
    if (!f) return;
    const def = m.rcDef;
    const key = m.rcKey;
    m.tpl.def = Math.round(def.def * (def.kind === "cart" || def.kind === "horse" ? 1 : guardDefBonus()));
    const slot = slotFor(key, f);
    const ai = unitAi.get(key) || { lastAtkAt: 0 };
    unitAi.set(key, ai);
    const canFight = running() && joined() && !spectator() && !state.isDead && state.player?.created;
    const meDist = ctx.distMeters(state.pos.lat, state.pos.lng, slot.lat, slot.lng);

    if (def.kind === "horse" || def.kind === "cart") {
      m.lat = slot.lat; m.lng = slot.lng;
      const dd = dirOf(slot.head || f.head);
      m.rcDirName = dd.dir; m.rcFlip = dd.flip;
      m.anim = f.tr.moving ? "walk" : "idle";
    } else if (def.kind === "archer") {
      m.lat = slot.lat; m.lng = slot.lng;
      m.flip = state.pos.lng < m.lng;
      const dMe = ctx.distMeters(state.pos.lat, state.pos.lng, f.p.lat, f.p.lng);
      const iAmSupport = me()?.role === "support";
      if (canFight && dMe <= 60 && engagers.has(key) && (iAmSupport || !supportNearby(f)) && now - ai.lastAtkAt >= def.cd) {
        ai.lastAtkAt = now + Math.random() * 300;
        m.anim = "attack"; m.animUntil = now + 420;
        ctx.SFX.arrow?.();
        try { ctx.spawnSlashArc(state.pos.lat, state.pos.lng); } catch (_) {}
        convoyHurt(def.atk, "🏹 마차 궁수", m);
      } else if (now > m.animUntil) m.anim = "idle";
    } else {
      // 근접 경비병·호위대장: 슬롯에서 engage 반경 안의 대상을 추격, 4m 안이면 공격
      let target = null;
      const other = def.kind === "captain" ? null : aggroTargetOther();
      const nearHorse = def.kind === "axe" && [0, 1, 2, 3, 4, 5].some((i) => {
        const hm = units.get(`h${i}`);
        return hm && ctx.distMeters(state.pos.lat, state.pos.lng, hm.lat, hm.lng) <= 14;
      });
      const capIdle = def.kind === "captain" && !cs?.captainAt;
      if (!capIdle && canFight && !other && (meDist <= def.engage || nearHorse) && engagers.has(key)) target = { lat: state.pos.lat, lng: state.pos.lng, me: true };
      else if (other && ctx.distMeters(other.lat, other.lng, slot.lat, slot.lng) <= def.engage + 10) target = { ...other, me: false };
      // 바리케이드 정차: 선두 창기병 2명이 앞으로 나가 철거
      if (f.tr.stop === "barricade" && (key === "g0" || key === "g1") && f.tr.stopInfo?.b) {
        target = { lat: Number(f.tr.stopInfo.b.lat), lng: Number(f.tr.stopInfo.b.lng), me: false, barricade: true };
      }
      let goal = slot;
      if (target) {
        const leash = target.barricade ? 80 : def.engage + 6;
        const tDist = ctx.distMeters(slot.lat, slot.lng, target.lat, target.lng);
        if (tDist <= leash) goal = target;
      }
      const dGoal = ctx.distMeters(m.lat, m.lng, goal.lat, goal.lng);
      const stepM = (def.kind === "captain" ? 4.2 : 5.2) * 0.09 + (f.tr.moving ? f.tr.speed * 0.09 : 0);
      if (dGoal > (goal === slot ? 0.6 : 3.2)) {
        const k = Math.min(1, (goal === slot ? Math.max(stepM, dGoal * 0.18) : stepM) / dGoal);
        m.lat += (goal.lat - m.lat) * k;
        m.lng += (goal.lng - m.lng) * k;
        m.flip = goal.lng < m.lng;
        if (now > m.animUntil) m.anim = "walk";
      } else if (target && goal === target) {
        m.flip = target.lng < m.lng;
        if (now - ai.lastAtkAt >= def.cd) {
          ai.lastAtkAt = now;
          m.anim = "attack"; m.animUntil = now + 450;
          if (target.me) {
            try { ctx.spawnSlashArc(state.pos.lat, state.pos.lng); } catch (_) {}
            convoyHurt(def.atk, def.kind === "captain" ? "👑 호위대장" : def.name, m);
            if (def.kind === "lancer") ctx.knockPlayer?.(m.lat, m.lng, 6); // 돌격 넉백
          } else if (target.barricade) {
            try { ctx.spawnBurst(target.lat, target.lng, "#a16207", 40); } catch (_) {}
          }
        }
      } else if (now > m.animUntil) m.anim = "idle";
      if (def.kind === "captain" && canFight && cs?.captainAt) tickCaptainAoe(m, now);
    }
    if (mk) {
      mk.setLatLng([m.lat, m.lng]);
      // 클릭이 겹친 기사에게 빼앗기지 않게: 마차 > 말 > 호위대장 > 경비병 순으로 위에 그림
      const zi = def.kind === "cart" ? 880 : def.kind === "horse" ? 860 : def.kind === "captain" ? 840 : 700; // 내 캐릭터(900)는 항상 위
      if (mk.options.zIndexOffset !== zi) mk.setZIndexOffset(zi);
      updateMarker(m, mk);
    }
  }

  // 호위대장 광역기: 12초마다 2초 예고(빨간 원이 차오름) 후 반경 15m 6,000 피해
  function tickCaptainAoe(m, now) {
    if (captainAoe) {
      if (now >= captainAoe.fireAt) {
        const d = ctx.distMeters(state.pos.lat, state.pos.lng, captainAoe.lat, captainAoe.lng);
        try { ctx.spawnBurst(captainAoe.lat, captainAoe.lng, "#ef4444", 150); } catch (_) {}
        ctx.SFX.cannon?.();
        if (d <= 15 && !state.isDead) convoyHurt(6000, "👑 호위대장 대지 강타", captainAoe, true);
        clearCaptainAoe();
      }
      return;
    }
    if (now - captainLastAoeAt < 12000) return;
    if (ctx.distMeters(state.pos.lat, state.pos.lng, m.lat, m.lng) > 30) return;
    captainLastAoeAt = now;
    const c = L.circle([state.pos.lat, state.pos.lng], { radius: 15, color: "#ef4444", weight: 2, fillColor: "#ef4444", fillOpacity: 0.12, className: "rc-aoe", interactive: false }).addTo(map);
    captainAoe = { lat: state.pos.lat, lng: state.pos.lng, fireAt: now + 2000, circle: c, startAt: now };
    m.anim = "attack"; m.animUntil = now + 2000;
    ctx.floatText(m.lat, m.lng, "⚠️ 대지 강타 준비!", "#fca5a5");
  }
  function clearCaptainAoe() {
    if (captainAoe?.circle) { try { map.removeLayer(captainAoe.circle); } catch (_) {} }
    captainAoe = null;
  }
  function animateAoe(now) {
    if (!captainAoe?.circle) return;
    const k = Math.min(1, (now - captainAoe.startAt) / 2000);
    captainAoe.circle.setStyle({ fillOpacity: 0.12 + k * 0.45 });
  }

  // ---------------- 피해 보고 ----------------
  function canHit(m) {
    if (!running()) {
      ctx.showBanner(cs?.status === "scheduled" ? `⏳ 진상품 행렬은 ${fmtMmSs(cs.departAt - nowS())} 뒤 출발합니다. 지금은 참가 등록·바리케이드 설치만 가능!` : "👑 오늘의 진상품 습격은 끝났습니다.");
      return false;
    }
    if (!joined()) { ctx.showBanner("👑 [참가] 등록한 유저만 진상품 행렬을 공격할 수 있습니다! (상단 진상품 바)"); openPanel(); return false; }
    if (spectator()) { ctx.showBanner("👻 두 번째 사망 이후에는 관전만 할 수 있습니다. (쌓은 기여도는 유지)"); return false; }
    if (m.rcKey === "captain" && !cs.captainAt) { ctx.showBanner("👑 호위대장은 마차 체력이 50% 이하가 되면 전투에 나섭니다. 먼저 말·경비병·마차를 노리세요!", 3500); return false; }
    return true;
  }
  function fixedAtk(fallback) {
    const a = Number(me()?.atk || 0);
    return a > 0 ? a : fallback;
  }
  function onPlayerHit(m, dmg) {
    if (!(dmg > 0) || !running()) return;
    pending[m.rcKey] = (pending[m.rcKey] || 0) + dmg;
    if (m.hp < 1) m.hp = 1;
    if (m.rcKey === "cart") spillCartGold(m);
    scheduleFlush();
  }
  // 🪙 마차를 때리면 황금수레처럼 금화가 길에 흩뿌려짐 (0.9초에 1번 · 1인 하루 40,000 골드 한도)
  const DROP_CAP = 40000;
  let lastSpillAt = 0;
  let spillCount = 0;
  function dropKey() { return `rc_drop_${cs?.date || ""}`; }
  function droppedToday() { try { return Number(localStorage.getItem(dropKey()) || 0); } catch (_) { return 0; } }
  function spillCartGold(m) {
    if (testMode) return; // 테스트 행렬은 금화·보상 없음
    const now = Date.now();
    if (now - lastSpillAt < 900 || !ctx.spawnGroundLoot) return;
    const used = droppedToday();
    if (used >= DROP_CAP) {
      if (spillCount >= 0) { spillCount = -1; ctx.showBanner("🪙 오늘 진상품 마차에서 받을 수 있는 금화(40,000)를 모두 흘렸습니다. 마차를 부숴 💎 마정석을 노리세요!", 5000); }
      return;
    }
    lastSpillAt = now;
    const coins = Math.min(DROP_CAP - used, 40 + Math.floor(Math.random() * 61));
    try { localStorage.setItem(dropKey(), String(used + coins)); } catch (_) {}
    // 마차 스프라이트에 가려지지 않게 바퀴 뒤쪽 길 위(마차 뒤 70~110px 거리)에 2~3무더기로 흩뿌림
    const f = frame || ensureFrame(now);
    const head = f?.head || { x: 1, y: 0 };
    const k = mpp(m.lat);
    const piles = coins >= 70 ? 3 : 2;
    let left = coins;
    for (let i = 0; i < piles; i++) {
      const q = i === piles - 1 ? left : Math.max(1, Math.round(coins / piles));
      left -= q;
      const spot = offsetBy({ lat: m.lat, lng: m.lng }, head, -(70 + Math.random() * 40) * k, (Math.random() - 0.5) * 70 * k);
      ctx.spawnGroundLoot(spot.lat, spot.lng, [{ kind: "gold", key: "gold", qty: q }], { from: "진상품 마차", spreadMinM: 1, spreadMaxM: 4, zIndexOffset: 850 });
    }
    ctx.SFX.coin?.();
    try {
      ctx.floatText(m.lat, m.lng, `🪙 금화 ${coins} 와르르!`, "#fde047");
      ctx.spawnBurst(m.lat, m.lng, "#facc15", 60);
    } catch (_) {}
    if (spillCount === 0) ctx.showBanner("🪙 진상품 마차에서 금화가 길에 쏟아집니다! 행렬을 쫓아가며 F 키(🖐️ 줍기)로 주우세요!", 4500, "ok");
    if (spillCount >= 0) spillCount += 1;
  }
  function onHeal(amount) {
    if (!(amount > 0) || !running() || me()?.role !== "support") return;
    if (distToConvoy(state.pos.lat, state.pos.lng) > 120) return;
    pendHeal += amount;
    scheduleFlush();
  }
  function scheduleFlush() {
    if (!flushTimer) flushTimer = setTimeout(flush, FLUSH_MS);
  }
  async function flush() {
    flushTimer = null;
    if (testMode) { testApplyHits(); return; }
    const client = sb();
    if (!client || !state.authenticated || !joined()) return;
    const hits = {};
    Object.keys(pending).forEach((k) => { const v = Math.round(pending[k]); if (v > 0) hits[k] = v; delete pending[k]; });
    const taken = Math.round(pendTaken), heal = Math.round(pendHeal);
    pendTaken = 0; pendHeal = 0;
    try {
      const { data, error } = await client.rpc("myworld_royal_convoy_hit", {
        p_hits: hits, p_lat: state.pos.lat, p_lng: state.pos.lng,
        p_taken: taken, p_heal: heal, p_deaths: localDeaths, p_revive: reviveUsedLocal
      });
      if (!error && data?.ok) {
        if (data.far && Object.keys(hits).length) ctx.showBanner("📏 행렬 120m 밖에서 준 피해는 인정되지 않습니다. 행렬 가까이 붙으세요!", 3200);
        applyState(data, false);
      }
    } catch (_) {}
  }

  // ---------------- 서버 동기화 ----------------
  async function poll(withRoute = false) {
    if (testMode) { testAdvance(); return; }
    const client = sb();
    if (!client || polling) return;
    polling = true;
    const t0 = Date.now();
    try {
      const { data, error } = await client.rpc("myworld_royal_convoy_state", { p_with_route: withRoute || (!route && cs?.status && cs.status !== "scheduled" && cs.status !== "idle") });
      if (!error && data?.ok) {
        const rtt = Date.now() - t0;
        if (data.serverNow) serverOffset = Number(data.serverNow) - (t0 + rtt / 2);
        applyState(data, true);
      }
    } catch (_) {}
    polling = false;
  }
  function nextPollDelay() {
    if (!cs || cs.status === "idle") return POLL_IDLE_MS;
    const t = nowS();
    if (cs.status === "scheduled" && t < cs.departAt - 11 * 60000) return Math.min(POLL_FAR_MS * 2, Math.max(5000, cs.departAt - 10 * 60000 - t));
    if (cs.status === "cancelled" || (cs.settled && !(joined() && !cs.me?.claimed_at))) return POLL_IDLE_MS;
    const near = joined() || distToConvoy(state.pos.lat, state.pos.lng) <= 1500;
    return near ? POLL_NEAR_MS : POLL_FAR_MS;
  }
  function loopPoll() {
    clearTimeout(pollTimer);
    pollTimer = setTimeout(async () => {
      if (!document.hidden) await poll(false);
      loopPoll();
    }, nextPollDelay());
  }

  function applyState(st, full) {
    const prev = cs;
    if (st.status === "idle") {
      cs = { status: "idle", departAt: Number(st.departAt), nextDepartAt: Number(st.nextDepartAt) };
      route = null; cum = null;
      clearUnits(); clearLayers(); renderHud();
      return;
    }
    const merged = { ...(prev && prev.date === st.date ? prev : {}), ...st };
    if (!full && prev) {
      // 피해 보고 응답에는 경로가 없으므로 이전 값 유지
      merged.route = prev.route;
      merged.nextDepartAt = prev.nextDepartAt;
    }
    if (prev && prev.date !== st.date) { route = null; cum = null; clearUnits(); }
    cs = merged;
    if (Array.isArray(st.route)) setRoute(st.route);
    if (cs.me?.revive_used) reviveUsedLocal = true;
    if (cs.me?.deaths != null) localDeaths = Math.max(localDeaths, Number(cs.me.deaths));
    // 경로 미등록이면 OSRM 도로 경로를 계산해 제출 (먼저 제출된 1개만 채택)
    if (cs.status === "scheduled" && !cs.hasRoute && state.authenticated && Date.now() - routeSubmitAt > 60000) {
      routeSubmitAt = Date.now();
      submitRoute().then(() => poll(false));
    }
    if (cs.status !== "scheduled" && cs.hasRoute && !route) poll(true);
    handleTransitions(prev, cs);
    syncUnits();
    renderLayers();
    renderHud();
    if (panelOpen) renderPanel();
  }

  // v0.320: 행렬 길 고정 — 숭례문 → 세종대로(육조거리) → 광화문 광장 → 경복궁
  const isYukjo = (c) => c?.castle?.tile === "gyeongbokgung";
  const castleName = (c) => (isYukjo(c) ? "경복궁" : c?.castle?.owner ? `${c.castle.owner} 영주의 왕성` : "왕성");
  const originName = (c) => (isYukjo(c) ? "숭례문" : "진상품 출발지");
  function handleTransitions(prev, cur) {
    const t = nowS();
    const castleTxt = isYukjo(cur) ? "경복궁(숭례문 → 육조거리 → 광화문)" : cur.castle?.owner ? `왕성(${cur.castle.owner} 영주의 본진)` : "왕성";
    if (cur.status === "scheduled") {
      if (t < cur.departAt - 10 * 60000) announceOnce("t30", () => {
        ctx.SFX.alarm?.();
        ctx.showBanner(`👑 [왕의 진상품 수레] ${fmtMmSs(cur.departAt - t)} 뒤 출발(한국 시간 20:00)! 6마리 말이 끄는 진상품 마차가 경비병 17명과 ${castleTxt}으로 향합니다.`, 8000, "ok");
        notify("👑 왕의 진상품 수레 30분 전", `오늘 20:00(한국 시간) 출발 · 목적지 ${castleTxt}`);
      });
      if (t >= cur.departAt - 10 * 60000) {
        announceOnce("t10", () => {
          sfxFanfare(0.5);
          ctx.showBanner("🚧 진상품 행렬 10분 전! 검문소 2곳 공개 · 행렬 300m 안에서 [참가] 등록 · 참가자는 경로 위에 🪵바리케이드 1개 설치 가능!", 8000, "ok");
          notify("👑 진상품 수레 10분 전", "참가 등록과 바리케이드 설치가 시작됐습니다");
        });
      }
    }
    if (cur.status === "running" && (!prev || prev.status !== "running")) {
      announceOnce("depart", () => {
        sfxFanfare(1);
        ctx.showBanner(`🎺 왕의 진상품 수레 출발!! 남은 경로는 금색 점선 · 말 4마리를 쓰러뜨리면 마차가 멈춥니다!`, 7000, "ok");
        notify("🎺 진상품 수레 출발!", `행렬이 ${castleName(cur)}으로 이동 중입니다`);
      });
    }
    if (cur.captainAt && !(prev && prev.captainAt)) {
      announceOnce("captain", () => {
        sfxGong();
        ctx.showBanner("👑 호위대장이 마차에서 뛰어내렸습니다! 바닥의 빨간 예고 원(2초)을 피하세요!", 6500);
      });
    }
    if (prev && Array.isArray(prev.horseHp) && Array.isArray(cur.horseHp)) {
      const before = prev.horseHp.filter((h) => Number(h) > 0).length;
      const after = cur.horseHp.filter((h) => Number(h) > 0).length;
      if (after < before && after <= 2 && before > 2) ctx.showBanner("🐴 말 4마리가 쓰러졌다! 진상품 마차가 멈춰 섰습니다 — 총공격!!", 6000, "ok");
    }
    if (cur.status === "success") {
      announceOnce("success", () => {
        const p = convoyPos() || cur.castle;
        sfxCoinBlast();
        try { ctx.spawnBurst(p.lat, p.lng, "#facc15", 220); ctx.spawnBurst(p.lat, p.lng, "#fde047", 160); } catch (_) {}
        for (let i = 0; i < 10; i++) setTimeout(() => { try { ctx.floatText(p.lat + (Math.random() - 0.5) * 0.0003, p.lng + (Math.random() - 0.5) * 0.0004, "🪙", "#fde047"); } catch (_) {} }, i * 90);
        ctx.launchEnchantFireworks?.("👑 진상품 약탈 성공!! 금화가 사방으로 흩어집니다!! 👑");
        ctx.showBanner("👑 진상품 약탈 성공!! 정산 카드에서 보상을 받으세요!", 7000, "ok");
      });
      clearUnits();
    }
    if (cur.status === "failed") {
      announceOnce("failed", () => {
        sfxFanfare(0.6);
        ctx.showBanner("🏰 성문이 열리고… 오늘의 진상품은 왕실에 무사히 도착했습니다.", 7000);
      });
      clearUnits();
    }
    if (cur.status === "cancelled") {
      announceOnce("cancelled", () => ctx.showBanner("🛡️ 참가자가 3명이 되지 않아 \"호위가 너무 강해 습격 포기\" — 진상품 수레는 내일 다시 출발합니다.", 7000));
      clearUnits();
    }
    if (cur.settled && cur.me && !cur.me.claimed_at && settleShownFor !== cur.date) {
      settleShownFor = cur.date;
      setTimeout(openSettleCard, cur.status === "success" ? 2200 : 800);
    }
  }

  // ---------------- 경로 제출 (OSRM) ----------------
  async function submitRoute() {
    if (testMode) return;
    const client = sb();
    if (!client || !cs?.castle) return;
    const c = cs.castle;
    const base = (hashStr(String(cs.date)) % 360) * Math.PI / 180;
    for (let k = 0; k < 8; k++) {
      const ang = base + k * (Math.PI / 4);
      const o = ctx.offsetLatLng(c.lat, c.lng, ang, 1550);
      let pts = null;
      try { pts = await ctx.fetchRoadRoute(o.lat, o.lng, c.lat, c.lng); } catch (_) {}
      if (!pts || pts.length < 2) continue;
      const last = pts[pts.length - 1];
      if (ctx.distMeters(last.lat, last.lng, c.lat, c.lng) > 240) continue;
      if (ctx.distMeters(last.lat, last.lng, c.lat, c.lng) > 3) pts.push({ lat: c.lat, lng: c.lng });
      if (ctx.distMeters(pts[0].lat, pts[0].lng, c.lat, c.lng) < 950) continue;
      const dense = densify(pts, 300);
      let len = 0;
      for (let i = 1; i < dense.length; i++) len += ctx.distMeters(dense[i - 1].lat, dense[i - 1].lng, dense[i].lat, dense[i].lng);
      if (len < 1050 || len > 3150 || dense.length > 2900) continue;
      const { data } = await client.rpc("myworld_royal_convoy_submit_route", { p_route: dense.map((p) => [+p.lat.toFixed(6), +p.lng.toFixed(6)]) });
      if (data?.ok) return;
    }
    // 도로 경로를 못 받으면 직선(20m 간격) 경로
    const o = ctx.offsetLatLng(c.lat, c.lng, base, 1600);
    const straight = densify([o, { lat: c.lat, lng: c.lng }], 20);
    await client.rpc("myworld_royal_convoy_submit_route", { p_route: straight.map((p) => [+p.lat.toFixed(6), +p.lng.toFixed(6)]) });
  }
  function densify(pts, maxSeg) {
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const d = ctx.distMeters(a.lat, a.lng, b.lat, b.lng);
      const n = Math.ceil(d / maxSeg);
      for (let j = 1; j <= n; j++) out.push({ lat: a.lat + (b.lat - a.lat) * (j / n), lng: a.lng + (b.lng - a.lng) * (j / n) });
    }
    return out;
  }

  // ---------------- 지도 레이어 (경로·검문소·바리케이드·왕성) ----------------
  function clearLayers() {
    if (layers.routeLine) { try { map.removeLayer(layers.routeLine); } catch (_) {} }
    if (layers.castle) { try { map.removeLayer(layers.castle); } catch (_) {} }
    if (layers.origin) { try { map.removeLayer(layers.origin); } catch (_) {} }
    layers.checkpoints.forEach((x) => { try { map.removeLayer(x); } catch (_) {} });
    layers.barricades.forEach((x) => { try { map.removeLayer(x); } catch (_) {} });
    layers = { routeLine: null, castle: null, origin: null, checkpoints: [], barricades: [] };
    lastLayerSig = "";
  }
  function renderLayers() {
    if (!cs || !(cs.status === "scheduled" || cs.status === "running")) { clearLayers(); return; }
    const sig = JSON.stringify([cs.date, cs.status, (cs.checkpoints || []).length, (cs.barricades || []).map((b) => b.d), Boolean(route), Boolean(cs.origin)]);
    if (sig !== lastLayerSig) {
      clearLayers();
      lastLayerSig = sig;
      if (cs.castle) {
        layers.castle = L.marker([cs.castle.lat, cs.castle.lng], {
          interactive: false, zIndexOffset: 300,
          icon: L.divIcon({ className: "", html: `<div class="rc-map-pin rc-castle-pin">🏰<span>${isYukjo(cs) ? "경복궁 (목적지)" : `왕성${cs.castle.owner ? ` · ${esc(cs.castle.owner)}` : ""}`}</span></div>`, iconSize: [120, 30], iconAnchor: [60, 30] })
        }).addTo(map);
      }
      if (cs.origin && cs.status === "scheduled") {
        layers.origin = L.marker([cs.origin.lat, cs.origin.lng], {
          interactive: false, zIndexOffset: 300,
          icon: L.divIcon({ className: "", html: `<div class="rc-map-pin rc-origin-pin">🚩<span>${isYukjo(cs) ? "숭례문 (출발지)" : "진상품 출발지"}</span></div>`, iconSize: [120, 30], iconAnchor: [60, 30] })
        }).addTo(map);
      }
      (cs.checkpoints || []).forEach((c, i) => {
        layers.checkpoints.push(L.marker([c.lat, c.lng], {
          interactive: false, zIndexOffset: 280,
          icon: L.divIcon({ className: "", html: `<div class="rc-map-pin rc-check-pin">🚧<span>검문소 ${i + 1} · 20초 정차</span></div>`, iconSize: [140, 30], iconAnchor: [70, 30] })
        }).addTo(map));
      });
      (cs.barricades || []).forEach((b) => {
        layers.barricades.push(L.marker([b.lat, b.lng], {
          interactive: false, zIndexOffset: 290,
          icon: L.divIcon({ className: "", html: `<div class="rc-barricade"><img src="${RC_IMG}barricade.svg" alt="바리케이드" /><span>${esc(b.name || "")}</span></div>`, iconSize: [64, 52], iconAnchor: [32, 40] })
        }).addTo(map));
      });
    }
    drawRemainingRoute(true);
  }
  function drawRemainingRoute(force) {
    if (!route || !cs || cs.status !== "running") {
      if (layers.routeLine) { try { map.removeLayer(layers.routeLine); } catch (_) {} layers.routeLine = null; }
      return;
    }
    const now = Date.now();
    if (!force && now - lastRouteDrawAt < 1000) return;
    lastRouteDrawAt = now;
    const f = ensureFrame(now);
    if (!f) return;
    const pts = [[f.p.lat, f.p.lng]];
    for (let i = f.p.i; i < route.length; i++) pts.push([route[i].lat, route[i].lng]);
    if (!layers.routeLine) {
      layers.routeLine = L.polyline(pts, { color: "#facc15", weight: 4, opacity: 0.85, dashArray: "8 10", interactive: false, className: "rc-route" }).addTo(map);
    } else {
      layers.routeLine.setLatLngs(pts);
    }
  }

  // ---------------- 상단 레이드 바 · 패널 ----------------
  function ensureHudEl() {
    let el = $("rcHud");
    if (!el) {
      el = document.createElement("div");
      el.id = "rcHud";
      el.className = "rc-hud";
      document.body.appendChild(el);
      el.addEventListener("click", (ev) => {
        const b = ev.target.closest("[data-rc]");
        if (!b) return;
        ev.stopPropagation();
        const act = b.dataset.rc;
        if (act === "panel") togglePanel();
        else if (act === "warp") warp();
        else if (act === "join") openPanel();
        else if (act === "barricade") startBarricade();
        else if (act === "settle") openSettleCard();
      });
    }
    return el;
  }
  function hudVisible() {
    if (!cs || cs.status === "idle") return false;
    const t = nowS();
    if (cs.status === "scheduled") return t >= cs.departAt - 30 * 60000;
    if (cs.status === "running") return true;
    if (cs.me && cs.settled && (cs.me.claimed_at || claimedLocal.has(cs.date))) return false; // 보상 받으면 오늘 진상품 종료
    if (cs.me && !cs.me.claimed_at && cs.settled) return true;
    return t <= (cs.endedAt || cs.departAt) + 3 * 60000;
  }
  function renderSpectator() {
    let sp = $("rcSpectator");
    if (!sp) { sp = document.createElement("div"); sp.id = "rcSpectator"; sp.className = "rc-spectator"; document.body.appendChild(sp); }
    const on = running() && spectator() && distToConvoy(state.pos.lat, state.pos.lng) <= 600;
    sp.classList.toggle("open", on);
    if (on) sp.innerHTML = "👻 관전 모드 — 오늘 진상품 습격에서 2번 쓰러졌습니다.<br><small>공격·피격이 멈춥니다. 지금까지 쌓은 기여도는 정산에 그대로 반영됩니다.</small>";
  }
  function renderHud() {
    renderSpectator();
    const el = ensureHudEl();
    if (!hudVisible() || !state.player?.created) { el.classList.remove("open"); return; }
    el.classList.add("open");
    const t = nowS();
    let body = "";
    if (cs.status === "scheduled") {
      const left = cs.departAt - t;
      const open10 = left <= 10 * 60000;
      const myBarr = (cs.barricades || []).some((b) => b.uid === state.userId);
      body = `<div class="rc-hud-title">👑 왕의 진상품 수레 <b>${fmtMmSs(left)}</b> 뒤 출발</div>
        <div class="rc-hud-sub">${isYukjo(cs) ? "🚩숭례문 → 육조거리 → 🏰경복궁 · " : cs.castle?.owner ? `목적지 🏰 ${esc(cs.castle.owner)} 영주의 왕성 · ` : ""}참가 ${cs.count || 0}/30 (최소 3명)</div>
        ${!joined() && !open10 ? `<div class="rc-hud-sub">⏳ 참가 버튼은 <b>${fmtClock(cs.departAt - 10 * 60000)}</b>(출발 10분 전)에 활성화됩니다 · ${fmtMmSs(left - 10 * 60000)} 남음</div>` : ""}
        <div class="rc-hud-btns">
          ${joined() ? `<span class="rc-chip">${RC_ROLES[cs.me.role]?.icon || ""} ${RC_ROLES[cs.me.role]?.name || ""} 등록 완료</span>` : `<button data-rc="join" ${open10 ? "" : "disabled"} title="${open10 ? "참가 등록" : `${fmtClock(cs.departAt - 10 * 60000)}부터 참가 가능`}">🙋 ${open10 ? "참가" : `참가 ${fmtClock(cs.departAt - 10 * 60000)}~`}</button>`}
          <button data-rc="warp" ${cs.origin ? "" : "disabled"}>🌀 ${originName(cs)} 워프</button>
          ${joined() && open10 && !myBarr ? `<button data-rc="barricade">🪵 바리케이드</button>` : ""}
          <button data-rc="panel">📋</button>
        </div>`;
    } else if (cs.status === "running") {
      const f = ensureFrame(Date.now());
      const remain = Math.max(0, Number(cs.routeLen || 0) - (f?.d || 0));
      const speed = f?.tr?.speed || 0;
      const eta = f?.tr?.moving && speed > 0 ? `약 ${fmtMmSs((remain / speed) * 1000)}` : f?.tr?.stop === "halt" ? "멈춤" : f?.tr?.stop ? `정차 중 ${Math.ceil(f.tr.stopLeft || 0)}초` : "-";
      const cartPct = Math.max(0, Math.min(100, (Number(cs.cartHp || 0) / RC_CART_HP) * 100));
      const horses = (cs.horseHp || []).map((h) => `<span class="rc-horse-ico${Number(h) > 0 ? "" : " down"}">🐴</span>`).join("");
      body = `<div class="rc-hud-title">👑 진상품 마차 <b>${fmtNum(cs.cartHp)}</b> / ${fmtNum(RC_CART_HP)}${cs.captainAt ? ` · 👑 호위대장 ${fmtNum(cs.captainHp)}` : ""}</div>
        <div class="rc-cart-bar"><div style="width:${cartPct}%"></div></div>
        <div class="rc-hud-sub">${horses} · ${isYukjo(cs) ? "경복궁" : "왕성"}까지 ${fmtNum(remain)}m · ${eta}</div>
        <div class="rc-hud-btns">
          ${joined() ? `<span class="rc-chip">${RC_ROLES[cs.me.role]?.icon || ""} ${spectator() ? "👻 관전 중" : `기여 ${cs.mine?.pct ?? 0}% · ${cs.mine?.rank ?? "-"}위`}</span>` : `<button data-rc="join">🙋 참가</button>`}
          <button data-rc="warp">🌀 행렬로 워프</button>
          <button data-rc="panel">📋</button>
        </div>`;
    } else {
      const ok = cs.status === "success";
      body = `<div class="rc-hud-title">${ok ? "👑 진상품 약탈 성공!" : cs.status === "cancelled" ? "🛡️ 오늘 습격 포기 (참가 3명 미만)" : "🏰 진상품이 왕실에 도착했습니다"}</div>
        <div class="rc-hud-btns">${cs.me && cs.settled && !cs.me.claimed_at ? `<button data-rc="settle">🎁 정산 카드</button>` : ""}<button data-rc="panel">📋</button></div>`;
    }
    el.innerHTML = body;
  }

  function ensurePanelEl() {
    let el = $("rcPanel");
    if (!el) {
      el = document.createElement("div");
      el.id = "rcPanel";
      el.className = "rc-panel";
      document.body.appendChild(el);
      el.addEventListener("click", async (ev) => {
        const b = ev.target.closest("[data-rcp]");
        if (!b) return;
        ev.stopPropagation();
        const act = b.dataset.rcp;
        if (act === "close") togglePanel(false);
        else if (act === "join") await join(b.dataset.role);
        else if (act === "warp") warp();
        else if (act === "barricade") startBarricade();
        else if (act === "skin") toggleSkin();
      });
    }
    return el;
  }
  function openPanel() { panelOpen = true; renderPanel(); }
  function togglePanel(force) {
    panelOpen = typeof force === "boolean" ? force : !panelOpen;
    if (panelOpen) renderPanel(); else ensurePanelEl().classList.remove("open");
  }
  function renderPanel() {
    const el = ensurePanelEl();
    if (!panelOpen) { el.classList.remove("open"); return; }
    el.classList.add("open");
    const s = myStats();
    const elig = eligibleRoles();
    const t = cs ? nowS() : Date.now();
    const canRegister = cs && (cs.status === "running" || (cs.status === "scheduled" && t >= cs.departAt - 10 * 60000));
    const dist = Math.round(distToConvoy(state.pos.lat, state.pos.lng));
    let html = `<div class="rc-panel-head">👑 왕의 진상품 수레 <button data-rcp="close">✕</button></div>`;
    if (!cs || cs.status === "idle") {
      html += `<p>매일 <b>20:00 한국 시간(KST)</b> 한 번 출발합니다. 다음 출발(내 시간): <b>${cs?.nextDepartAt ? new Date(cs.nextDepartAt).toLocaleString() : "-"}</b></p>`;
    }
    if (joined()) {
      const r = RC_ROLES[cs.me.role];
      html += `<div class="rc-me">${r?.icon || ""} 내 역할 <b>${r?.name || ""}</b> · 등록 공격력 ${fmtNum(cs.me.atk)} · 방어력 ${fmtNum(cs.me.def)}<br>
        기여도 <b>${cs.mine?.pct ?? 0}%</b> · <b>${cs.mine?.rank ?? "-"}위</b> · 즉시 부활 ${canStoneRevive() ? "1회 남음 (💎10)" : "사용함"}${spectator() ? " · 👻 관전 중" : ""}</div>`;
    } else if (cs && cs.status !== "idle" && cs.status !== "cancelled" && !cs.settled) {
      html += `<div class="rc-join">
        <div class="rc-join-sub">Lv.${s.level} · 공격력 ${fmtNum(s.atk)} · 방어력 ${fmtNum(s.def)} · 행렬까지 ${Number.isFinite(dist) ? `${fmtNum(dist)}m` : "-"} (등록은 300m 안)</div>
        ${Object.values(RC_ROLES).map((r) => `<button class="rc-role" data-rcp="join" data-role="${r.key}" ${elig[r.key] && canRegister ? "" : "disabled"}>
          <b>${r.icon} ${r.name}</b> <small>${r.need}</small><br><span>${r.desc}</span></button>`).join("")}
        ${canRegister ? "" : `<div class="rc-join-sub">⏳ 참가 버튼은 <b>${cs.departAt ? fmtClock(cs.departAt - 10 * 60000) : "출발 10분 전"}</b>(출발 10분 전, 내 기기 시간)에 활성화됩니다.</div>`}
        <div class="rc-join-sub">계정당 하루 1회 · 등록하는 순간의 역할·공격력·방어력이 그날 고정됩니다. 사망해도 아이템은 떨어지지 않습니다.</div>
      </div>`;
    }
    if (cs?.top?.length) {
      html += `<div class="rc-top"><b>기여도 상위 5</b>${cs.top.map((x) => `<div class="${x.user_id === state.userId ? "me" : ""}">${x.rank}. ${RC_ROLES[x.role]?.icon || ""} ${esc(x.char_name)} <span>${x.pct}%</span></div>`).join("")}</div>`;
    }
    html += `<div class="rc-help">
      <b>공략 팁</b> 말 4마리를 쓰러뜨리면 마차가 멈춥니다(1마리당 속도 −12%). 검문소 2곳에서 20초, 바리케이드마다 8초 정차합니다.
      마차 체력 50% 이하에서 호위대장이 내려와 2초 예고 광역기(반경 15m)를 씁니다. 궁수는 지원 직업을 먼저 노립니다.
      </div>
      <div class="rc-help"><b>보상</b> 🪙 마차를 때릴 때마다 금화가 길에 쏟아집니다(줍기 · 1인 하루 최대 40,000) · 마차를 부수면 💎 마정석 500개를 기여도(1% 이상) 비율로 분배 · ✨ 1위 3% 확률 ·
      왕실 인장 전원 1개(막타 +1, 7개 모으면 "진상품 약탈자" 칭호 + 6두 마차 탈것 스킨) · EXP 최대 12,000. 실패해도 기여 1% 이상이면 2,000 골드.</div>`;
    const seals = Number(state.player?.consumables?.royalSeal || 0);
    html += `<div class="rc-seal">🔱 왕실 인장 <b>${seals}</b>/7${state.player?.royalRaider ? ` · 👑 진상품 약탈자 <button data-rcp="skin">${state.player?.royalCarriageSkin ? "🐎 마차 스킨 ON" : "🐎 마차 스킨 OFF"}</button>` : ""}</div>`;
    el.innerHTML = html;
  }

  async function join(role) {
    if (testMode) return ctx.showBanner("🧪 테스트 행렬에는 이미 [돌격]으로 자동 참가되어 있습니다.");
    const client = sb();
    if (!client || !state.authenticated) return ctx.notifyError("진상품 습격 참가는 로그인 후 가능합니다!");
    const s = myStats();
    try {
      const { data, error } = await client.rpc("myworld_royal_convoy_join", {
        p_role: role, p_char_name: state.player?.charName || "영주", p_char_class: s.cls, p_level: s.level,
        p_atk: s.atk, p_def: s.def, p_lat: state.pos.lat, p_lng: state.pos.lng
      });
      if (error) return ctx.notifyError("참가 등록에 실패했습니다. 잠시 후 다시 시도하세요.");
      if (!data?.ok) return ctx.notifyError(data?.error || "참가 등록 실패");
      ctx.SFX.conquer?.();
      ctx.showBanner(`👑 진상품 습격대 [${RC_ROLES[role].icon} ${RC_ROLES[role].name}] 등록 완료! 공격력 ${fmtNum(s.atk)} · 방어력 ${fmtNum(s.def)}로 고정됩니다.`, 6000, "ok");
      applyState(data, true);
      poll(false);
    } catch (_) { ctx.notifyError("참가 등록 중 오류가 발생했습니다."); }
  }

  function warp() {
    if (!cs) return;
    if ((state.player?.level || 1) < 10) return ctx.notifyError("👑 진상품 습격은 Lv.10 이상만 참가할 수 있습니다!");
    const p = cs.status === "running" ? convoyPos() : cs.origin;
    if (!p) return ctx.notifyError("아직 출발지가 정해지지 않았습니다.");
    const f = ensureFrame(Date.now());
    const head = f?.head || { x: 1, y: 0 };
    const pt = offsetBy(p, head, cs.status === "running" ? 70 : 10, 26);
    ctx.warpTo(pt.lat, pt.lng, p);
    ctx.showBanner(cs.status === "running" ? "🌀 진상품 행렬 앞쪽에 도착! 매복하세요!" : "🌀 진상품 출발지 도착! [참가] 버튼으로 등록하세요.", 4500, "ok");
    setTimeout(() => { syncUnits(); renderHud(); if (panelOpen) renderPanel(); }, 200);
  }

  function startBarricade() {
    if (testMode) return ctx.showBanner("🧪 테스트 행렬에서는 바리케이드를 설치할 수 없습니다.");
    if (!joined()) return ctx.notifyError("참가 등록한 유저만 바리케이드를 설치할 수 있습니다.");
    if (barricadeMode) return;
    barricadeMode = true;
    ctx.showBanner("🪵 지도에서 행렬이 지나갈 도로 위 지점을 클릭하세요! (경로 30m 이내 · 검문소 앞에 몰면 정차가 길어집니다)", 7000, "ok");
    document.body.classList.add("placing-mode");
    map.once("click", async (ev) => {
      barricadeMode = false;
      document.body.classList.remove("placing-mode");
      const client = sb();
      if (!client) return;
      try {
        const { data } = await client.rpc("myworld_royal_convoy_barricade", { p_lat: ev.latlng.lat, p_lng: ev.latlng.lng });
        if (!data?.ok) return ctx.notifyError(`🪵 ${data?.error || "설치 실패"}${data?.miss ? ` (가장 가까운 경로까지 ${data.miss}m)` : ""}`);
        ctx.SFX.build?.();
        ctx.showBanner(`🪵 바리케이드 설치 완료! 행렬이 이곳에서 8초 멈춥니다. (출발지에서 ${fmtNum(data.d)}m)`, 5000, "ok");
        poll(false);
      } catch (_) { ctx.notifyError("바리케이드 설치 중 오류가 발생했습니다."); }
    });
  }

  // ---------------- 정산 카드 ----------------
  function openSettleCard() {
    if (!cs?.me || !cs.settled) return;
    let el = $("rcSettle");
    if (!el) {
      el = document.createElement("div");
      el.id = "rcSettle";
      el.className = "rc-settle";
      document.body.appendChild(el);
      el.addEventListener("click", async (ev) => {
        ev.stopPropagation();
        const b = ev.target.closest("[data-rcs]");
        // 카드 바깥(어두운 배경)을 눌러도 닫힘
        if (!b) { if (ev.target === el) el.classList.remove("open"); return; }
        if (b.dataset.rcs === "close") el.classList.remove("open");
        if (b.dataset.rcs === "claim") {
          b.disabled = true;
          try { await claim(cs.date); } finally { el.classList.remove("open"); renderHud(); }
        }
      });
      document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") el.classList.remove("open"); });
    }
    const e = cs.me;
    const ok = cs.status === "success";
    el.innerHTML = `<div class="rc-settle-card ${ok ? "win" : "lose"}">
      <div class="rc-settle-title">${ok ? "👑 진상품 약탈 성공!" : "🏰 진상품 호송 실패"}</div>
      <div class="rc-settle-rank">기여도 <b>${Number(e.contribution || 0)}%</b> · <b>${e.rank || "-"}위</b>${e.dup_blocked ? " · 같은 네트워크 다중 계정 보상 제외" : ""}</div>
      <div class="rc-settle-rewards">
        ${Number(e.gold_reward) > 0 ? `<div>💰 골드 <b>${fmtNum(e.gold_reward)}</b></div>` : ""}
        ${Number(e.stone_reward) > 0 ? `<div>💎 마정석 <b>${e.stone_reward}</b></div>` : ""}
        ${Number(e.scroll_reward) > 0 ? `<div>✨ 보호 주문서 <b>${e.scroll_reward}</b></div>` : ""}
        ${ok && Number(e.seal_reward) > 0 ? `<div>🔱 왕실 인장 <b>${e.seal_reward}</b></div>` : ""}
        <div>⭐ EXP <b>${fmtNum(e.exp_reward)}</b></div>
      </div>
      ${e.dup_blocked ? `<div class="rc-settle-note">같은 네트워크(IP)에서 먼저 등록한 계정만 보상을 받습니다. [확인]을 누르면 오늘 진상품이 마무리됩니다.</div>` : ""}
      <div class="rc-settle-btns"><button data-rcs="claim">${e.dup_blocked ? "✔ 확인" : "🎁 보상 받기"}</button><button data-rcs="close">닫기</button></div>
    </div>`;
    el.classList.add("open");
  }
  async function claim(date) {
    const client = sb();
    if (!client) return;
    try {
      const { data, error } = await client.rpc("myworld_royal_convoy_claim", { p_date: date });
      if (!error) claimedLocal.add(date);
      if (error || !data?.ok) { poll(false); return ctx.notifyError(data?.error || "보상 수령에 실패했습니다."); }
      applyRewards(data);
      poll(false);
    } catch (_) { ctx.notifyError("보상 수령 중 오류가 발생했습니다."); }
  }
  function applyRewards(r) {
    const p = state.player;
    if (!p) return;
    p.consumables = p.consumables || {};
    if (r.newGoldBalance != null) state.gpBalance = Number(r.newGoldBalance);
    p.consumables.magicStone = Number(p.consumables.magicStone || 0) + Number(r.stones || 0);
    p.consumables.protectScroll = Number(p.consumables.protectScroll || 0) + Number(r.scroll || 0);
    p.consumables.royalSeal = Number(p.consumables.royalSeal || 0) + Number(r.seals || 0);
    const lvUp = Number(r.exp || 0) > 0 ? ctx.gainExp(Number(r.exp)) : 0;
    const parts = [];
    if (r.gold) parts.push(`💰 +${fmtNum(r.gold)} 골드`);
    if (r.stones) parts.push(`💎 +${r.stones}`);
    if (r.scroll) parts.push(`✨ +${r.scroll}`);
    if (r.seals) parts.push(`🔱 인장 +${r.seals}`);
    if (r.exp) parts.push(`⭐ +${fmtNum(r.exp)} EXP`);
    ctx.SFX.coin?.();
    ctx.showBanner(`👑 진상품 보상 수령! ${parts.join(" · ")}${lvUp > 0 ? ` · 🎉 레벨업 LV.${p.level}` : ""}`, 7000, "ok");
    if (!p.royalRaider && Number(p.consumables.royalSeal || 0) >= 7) {
      p.royalRaider = true;
      p.royalCarriageSkin = true;
      ctx.launchEnchantFireworks?.("🔱 왕실 인장 7개! 칭호 \"진상품 약탈자\" + 6두 마차 탈것 스킨 획득!! 🔱");
    }
    ctx.updateHUD();
    ctx.saveLocal();
    ctx.syncProfileToSupabase?.();
  }
  async function checkUnclaimed() {
    const client = sb();
    if (!client || !state.authenticated) return;
    try {
      const { data } = await client.rpc("myworld_royal_convoy_unclaimed");
      const list = Array.isArray(data) ? data.filter((x) => x.date !== cs?.date) : [];
      for (const x of list) await claim(x.date);
    } catch (_) {}
  }

  // ---------------- 부활·사망 ----------------
  function inRaid() { return joined() && running() && distToConvoy(state.pos.lat, state.pos.lng) <= 300; }
  function canStoneRevive() { return !(reviveUsedLocal || cs?.me?.revive_used); }
  function blocksStoneRevive() { return inRaid() && !canStoneRevive(); }
  function onStoneRevive() {
    if (!inRaid()) return;
    reviveUsedLocal = true;
    scheduleFlush();
  }
  function watchDeath() {
    const dead = Boolean(state.isDead);
    if (dead && !wasDead && inRaid()) {
      localDeaths += 1;
      scheduleFlush();
      if (localDeaths >= 2) ctx.showBanner("👻 진상품 습격 두 번째 사망 — 이제 관전만 할 수 있습니다. 쌓은 기여도는 그대로 정산됩니다.", 6500);
      else ctx.showBanner(`💀 진상품 습격 중 사망! 즉시 부활(💎10)은 오늘 ${canStoneRevive() ? "1번" : "0번"} 남았습니다. 아이템은 떨어지지 않습니다.`, 6000);
    }
    wasDead = dead;
  }

  // ---------------- 탈것 스킨 · 칭호 ----------------
  function toggleSkin() {
    if (!state.player?.royalRaider) return;
    state.player.royalCarriageSkin = !state.player.royalCarriageSkin;
    ctx.saveLocal();
    ctx.refreshPlayerIcon?.();
    renderPanel();
  }
  function mountSkinOn() { return Boolean(state.player?.royalRaider && state.player?.royalCarriageSkin && state.player?.mounted); }
  function buildMountHtml(dir, flip, isMoving, plate) {
    const tick = ctx.getAnimTick();
    const hz = (i) => isMoving ? `${RC_IMG}horse/horse_right_run_${(tick + i * 3) % 8}.webp` : `${RC_IMG}horse/horse_right_idle.webp`;
    const fl = flip || dir === "left";
    const horses = [0, 1, 2, 3, 4, 5].map((i) => `<img class="rc-mh rc-mh${i}" src="${hz(i)}" alt="" />`).join("");
    return `<div class="wm-marker rc-mount${fl ? " flip" : ""}" style="pointer-events:none;">
      <div class="rc-mount-team">${horses}<img class="rc-mount-wagon" src="${RC_IMG}wagon/wagon_right_${isMoving ? tick % 4 : 0}.webp" alt="" /></div>
      <div class="wm-name-plate player">${plate}</div></div>`;
  }
  function titleTag() { return state.player?.royalRaider ? ` <span class="rc-title">👑진상품 약탈자</span>` : ""; }

  // ---------------- 근처 판정 ----------------
  function isNear(lat, lng, r = NEAR_RADIUS_M) {
    if (!cs || !(cs.status === "scheduled" || cs.status === "running")) return false;
    if (cs.status === "scheduled" && nowS() < cs.departAt - 10 * 60000) return false;
    return distToConvoy(lat, lng) <= r;
  }

  // ---------------- 사운드 (WebAudio) ----------------
  function sfxFanfare(vol = 1) {
    const T = ctx.playTone;
    if (!T) return;
    [[523, 0], [659, 0.16], [784, 0.32], [1047, 0.5], [784, 0.74], [1047, 0.9]].forEach(([f, d]) => {
      T(f, 0.22, "sawtooth", 0.07 * vol, d); T(f * 2, 0.2, "triangle", 0.05 * vol, d);
    });
  }
  function sfxNeigh() {
    const T = ctx.playTone;
    if (!T) return;
    T(820, 0.18, "sawtooth", 0.07, 0, 1150); T(1150, 0.22, "sawtooth", 0.06, 0.16, 700); T(700, 0.3, "sawtooth", 0.05, 0.36, 420);
  }
  function sfxGong() {
    const T = ctx.playTone;
    if (!T) return;
    T(98, 2.2, "sine", 0.28); T(196, 1.6, "sine", 0.12); T(293, 1.2, "triangle", 0.06); ctx.playNoiseBurst?.(0.3, 600, 0.8, 0.12);
  }
  function sfxCoinBlast() {
    const T = ctx.playTone;
    if (!T) return;
    ctx.playNoiseBurst?.(0.35, 900, 0.7, 0.25);
    T(90, 0.4, "sine", 0.3, 0, 40);
    for (let i = 0; i < 12; i++) T(1800 + Math.random() * 1600, 0.09, "triangle", 0.06, 0.08 + i * 0.05);
  }
  function sfxHooves(now) {
    const f = frame;
    if (!f || !f.tr.moving || !ctx.playNoiseBurst) return;
    const d = ctx.distMeters(state.pos.lat, state.pos.lng, f.p.lat, f.p.lng);
    if (d > 260 || now - lastHooveAt < 330) return;
    lastHooveAt = now;
    const vol = 0.05 * (1 - d / 260);
    ctx.playNoiseBurst(0.04, 700, 2.5, vol);
    ctx.playNoiseBurst(0.04, 900, 2.5, vol * 0.8, 0.12);
    if (Math.random() < 0.3) ctx.playTone?.(62, 0.28, "sawtooth", vol * 0.5); // 바퀴 굴러가는 소리
  }
  function notify(title, body) {
    try {
      if (typeof Notification !== "undefined" && Notification.permission === "granted" && document.hidden) new Notification(title, { body, icon: `${RC_IMG}wagon/wagon_downright_0.webp` });
    } catch (_) {}
  }

  // ---------------- 메인 루프 ----------------
  // 한 유저에게 동시에 달려드는 경비병 수 제한: 근접 3명(가까운 순) + 궁수 2명 + 호위대장
  //  (경비병 16명이 한꺼번에 때려 순식간에 죽던 문제 — v0.310)
  let engagers = new Set();
  function computeEngagers() {
    const set = new Set(["captain"]);
    const px = state.pos.lat, py = state.pos.lng;
    const melee = [], archers = [];
    units.forEach((m, key) => {
      if (key[0] !== "g") return;
      const d = ctx.distMeters(px, py, m.lat, m.lng);
      (m.rcDef.kind === "archer" ? archers : melee).push([d, key]);
    });
    melee.sort((a, b) => a[0] - b[0]).slice(0, 3).forEach(([, k]) => set.add(k));
    archers.sort((a, b) => a[0] - b[0]).slice(0, 2).forEach(([, k]) => set.add(k));
    engagers = set;
  }
  // ---------------- 🧪 관리자 테스트 행렬 ----------------
  function testHorseAlive() { return (cs?.horseHp || []).filter((h) => Number(h) > 0).length; }
  async function startAdminTest() {
    if (!state.isAdmin) return ctx.notifyError?.("관리자만 사용할 수 있습니다.");
    if (!testMode && cs && (cs.status === "running" || (cs.status === "scheduled" && nowS() >= cs.departAt - 10 * 60000))) {
      return ctx.notifyError?.("실제 진상품 행렬이 진행(또는 대기) 중입니다. 끝난 뒤에 테스트하세요.");
    }
    if (!Number.isFinite(state.pos?.lat)) return;
    ctx.showBanner("🧪 [관리자 테스트] 진상품 행렬 경로를 만드는 중… (내 위치 근처 도로)", 2500);
    const o = { lat: state.pos.lat, lng: state.pos.lng };
    let pts = null;
    const base = Math.random() * Math.PI * 2;
    for (let k = 0; k < 4 && !pts; k++) {
      const c = ctx.offsetLatLng(o.lat, o.lng, base + k * (Math.PI / 2), 1400);
      try {
        const r = await ctx.fetchRoadRoute(o.lat, o.lng, c.lat, c.lng);
        if (r && r.length >= 2) {
          let len = 0;
          for (let i = 1; i < r.length; i++) len += ctx.distMeters(r[i - 1].lat, r[i - 1].lng, r[i].lat, r[i].lng);
          if (len >= 700 && len <= 3200) pts = r;
        }
      } catch (_) {}
    }
    if (!pts) {
      const c = ctx.offsetLatLng(o.lat, o.lng, base, 1400);
      pts = [o, c];
    }
    const dense = densify(pts, 300);
    clearUnits(); clearLayers();
    testMode = { startedAt: Date.now() };
    localDeaths = 0; reviveUsedLocal = false; settleShownFor = "";
    setRoute(dense.map((p) => [p.lat, p.lng]));
    const len = cum[cum.length - 1];
    const last = dense[dense.length - 1];
    const s = myStats();
    cs = {
      status: "running", test: true, date: `admintest_${testMode.startedAt}`,
      departAt: nowS() + 4000, routeLen: len, hasRoute: true,
      checkpoints: [], barricades: [], horseDeadAt: [null, null, null, null, null, null],
      cartHp: RC_CART_HP, captainHp: RC_CAPTAIN_HP, captainAt: null,
      horseHp: [0, 0, 0, 0, 0, 0].map(() => 750000),
      guardHp: GUARD_DEFS.map((g) => g.hp),
      origin: { lat: dense[0].lat, lng: dense[0].lng },
      castle: { lat: last.lat, lng: last.lng, owner: "🧪 관리자 테스트", tile: "admin_test" },
      me: { role: "assault", atk: s.atk, def: s.def, deaths: 0, revive_used: false, claimed_at: null },
      mine: { pct: 100, rank: 1 }, top: [], count: 1, settled: false
    };
    handleTransitions(null, cs);
    syncUnits(); renderLayers(); renderHud();
    try { map.setView([o.lat, o.lng], Math.max(map.getZoom?.() || 17, 17), { animate: true }); } catch (_) {}
    ctx.showBanner("🧪 [관리자 테스트] 진상품 행렬이 4초 뒤 내 위치에서 출발합니다! (내 화면에만 보임 · 보상·정산 없음)", 6000, "ok");
    loopPoll();
  }
  function testApplyHits() {
    if (!testMode || !cs || cs.status !== "running") return;
    const t = nowS();
    Object.keys(pending).forEach((k) => {
      const v = Math.round(pending[k]); delete pending[k];
      if (!(v > 0)) return;
      if (k === "cart") cs.cartHp = Math.max(0, cs.cartHp - v);
      else if (k === "captain") { if (cs.captainAt) cs.captainHp = Math.max(0, cs.captainHp - v); }
      else if (k[0] === "h") {
        const i = Number(k.slice(1));
        if (cs.horseHp[i] > 0) { cs.horseHp[i] = Math.max(0, cs.horseHp[i] - v); if (cs.horseHp[i] <= 0) cs.horseDeadAt[i] = t; }
      } else if (k[0] === "g") { const i = Number(k.slice(1)); cs.guardHp[i] = Math.max(0, (cs.guardHp[i] || 0) - v); }
    });
    pendTaken = 0; pendHeal = 0;
    if (!cs.captainAt && cs.cartHp <= RC_CART_HP * 0.5) cs.captainAt = t;
    testAdvance();
  }
  function testAdvance() {
    if (!testMode || !cs) return;
    const prev = { ...cs, horseHp: [...(cs.horseHp || [])] };
    const t = nowS();
    if (cs.status === "running") {
      const tr = travelAt(convState(), t);
      if (cs.cartHp <= 0) { cs.status = "success"; cs.endTraveled = tr.d; cs.endedAt = t; }
      else if (tr.stop === "arrived" || t >= cs.departAt + 25 * 60000) { cs.status = "failed"; cs.endTraveled = tr.d; cs.endedAt = t; }
      if (cs.status !== "running") {
        cs.settled = true; cs.me.claimed_at = new Date().toISOString(); // 정산 카드·보상 없음
        setTimeout(() => endAdminTest(true), 9000);
      }
    }
    handleTransitions(prev, cs);
    syncUnits(); renderLayers(); renderHud();
    if (panelOpen) renderPanel();
  }
  function endAdminTest(silent = false) {
    if (!testMode) return;
    testMode = null;
    Object.keys(pending).forEach((k) => delete pending[k]);
    clearUnits(); clearLayers();
    cs = null; route = null; cum = null; frame = null; lastLayerSig = "";
    renderHud();
    if (!silent) ctx.showBanner("🧪 관리자 테스트 행렬을 종료했습니다.", 3000);
    poll(true).then(() => loopPoll());
  }

  function gameTick(now) {
    if (!cs) return;
    if (units.size) computeEngagers();
    watchDeath();
    if (units.size) { ensureFrame(now); sfxHooves(now); animateAoe(now); }
    if (cs.status === "running") drawRemainingRoute(false);
  }
  setInterval(() => {
    // 1초마다: 대기 대열 등장/퇴장 판정 + 상단 바 카운트다운
    if (!cs) return;
    if (cs.status === "scheduled" || cs.status === "running") syncUnits();
    renderHud();
  }, 1000);

  setTimeout(() => { poll(true).then(() => { loopPoll(); checkUnclaimed(); }); }, 2500);

  return {
    isUnit: (m) => Boolean(m?.royalConvoy),
    tickUnit,
    buildIcon,
    updateMarker,
    canHit,
    fixedAtk,
    onPlayerHit,
    onHeal,
    isNear,
    blocksStoneRevive,
    onStoneRevive,
    mountSkinOn,
    buildMountHtml,
    titleTag,
    gameTick,
    openPanel,
    refresh: () => poll(true),
    startAdminTest,
    endAdminTest: () => endAdminTest(false),
    isAdminTest: () => Boolean(testMode),
    _debug: () => ({ cs, route, units: [...units.keys()], frame })
  };
}
