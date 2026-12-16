// ============================================================
// ⚽ 마이월드 사커리그 — 캐릭터 축구 응원(배팅) & 5v5 라이브 애니메이션 (v0.235)
//  - 이어달리기 경기장 중앙 잔디 구장을 업그레이드해 함께 사용
//  - 매 1시간 정각 킥오프 · 전반 1분(60초) · 하프타임 휴식 15초 · 후반 1분(60초) = 총 135초
//  - 승(홈) / 무 / 패(원정) 🪙 골드(v0.525~, 단위 1 = 1,000골드) 제로섬 배당 · 영주 세금 10% · 적중자 없으면 이월
//  - 8개 구단 리그 성적 + 홈 어드밴티지 반영 (성적이 좋은 팀이 홈일수록 배당률 낮음)
// ============================================================

const SOCCER_INTERVAL = 3600; // 1시간(3600초)마다 1경기
const HALF1_SEC = 60;         // 전반 1분
const HALFTIME_SEC = 15;      // 휴식 15초
const HALF2_SEC = 60;         // 후반 1분
const MATCH_TOTAL_SEC = HALF1_SEC + HALFTIME_SEC + HALF2_SEC; // 135초
const BET_CLOSE_BEFORE = 60;  // 킥오프 1분 전 응원 마감
// 🪙 v0.525: 응원(배팅)은 골드로 일원화 — 서버 정산 단위 1 = 1,000골드
const GOLD_PER_UNIT = 1000;
const gU = (u) => `${(Math.round(Number(u) || 0) * GOLD_PER_UNIT).toLocaleString()}G`;

export const SOCCER_CLUBS = [
  {
    id: "valkyrie", name: "발키리 FC", short: "발키리", emoji: "⚔️", color: "#f43f5e", bg: "#881337", rating: 92,
    sprite: "../assets/images/worldmap/valkyrie/valkyrie_run_000.png",
    animPrefix: "../assets/images/worldmap/valkyrie/valkyrie_run_",
    kickPrefix: "../assets/images/worldmap/valkyrie/valkyrie_attack_",
    animFrames: 6
  },
  {
    id: "darkage", name: "다크에이지 FC", short: "다크에이지", emoji: "🌑", color: "#8b5cf6", bg: "#4c1d95", rating: 89,
    sprite: "../assets/images/worldmap/monsters/shadow_master/walk_000.png",
    animPrefix: "../assets/images/worldmap/monsters/shadow_master/walk_",
    kickPrefix: "../assets/images/worldmap/monsters/shadow_master/attack_",
    animFrames: 6
  },
  {
    id: "paladin", name: "성기사단 로열스", short: "성기사단", emoji: "🛡️", color: "#3b82f6", bg: "#1e3a8a", rating: 84,
    sprite: "../assets/images/worldmap/knight/_PNG/3_KNIGHT/Knight_03__RUN_000.png",
    animPrefix: "../assets/images/worldmap/knight/_PNG/3_KNIGHT/Knight_03__RUN_",
    kickPrefix: "../assets/images/worldmap/knight/_PNG/3_KNIGHT/Knight_03__ATTACK_",
    animFrames: 6
  },
  {
    id: "golem", name: "골렘 포트리스", short: "골렘", emoji: "🪨", color: "#a8a29e", bg: "#44403c", rating: 80,
    sprite: "../assets/images/worldmap/monsters/q3d/rock_golem/walk_000.png",
    animPrefix: "../assets/images/worldmap/monsters/q3d/rock_golem/walk_",
    kickPrefix: "../assets/images/worldmap/monsters/q3d/rock_golem/attack_",
    animFrames: 6
  },
  {
    id: "ranger", name: "레인저스 유나이티드", short: "레인저스", emoji: "🏹", color: "#10b981", bg: "#064e3b", rating: 77,
    sprite: "../assets/images/worldmap/knight/_PNG/2_KNIGHT/Knight_02__RUN_000.png",
    animPrefix: "../assets/images/worldmap/knight/_PNG/2_KNIGHT/Knight_02__RUN_",
    kickPrefix: "../assets/images/worldmap/knight/_PNG/2_KNIGHT/Knight_02__ATTACK_",
    animFrames: 6
  },
  {
    id: "miner", name: "저주광부 마이너스", short: "저주광부", emoji: "⛏️", color: "#eab308", bg: "#713f12", rating: 72,
    sprite: "../assets/images/worldmap/monsters/q3d/cursed_miner/walk_000.png",
    animPrefix: "../assets/images/worldmap/monsters/q3d/cursed_miner/walk_",
    kickPrefix: "../assets/images/worldmap/monsters/q3d/cursed_miner/attack_",
    animFrames: 6
  },
  {
    id: "goblin", name: "고블린 스트라이커즈", short: "고블린", emoji: "👺", color: "#22c55e", bg: "#14532d", rating: 68,
    sprite: "../assets/images/worldmap/monsters/goblin/walk_000.png",
    animPrefix: "../assets/images/worldmap/monsters/goblin/walk_",
    kickPrefix: "../assets/images/worldmap/monsters/goblin/attack_",
    animFrames: 6
  },
  {
    id: "thief", name: "도적단 크루", short: "도적단", emoji: "🦥", color: "#f97316", bg: "#7c2d12", rating: 64,
    sprite: "../assets/images/worldmap/monsters/q3d/sloth_thief/walk_000.png",
    animPrefix: "../assets/images/worldmap/monsters/q3d/sloth_thief/walk_",
    kickPrefix: "../assets/images/worldmap/monsters/q3d/sloth_thief/attack_",
    animFrames: 6
  }
];
const CLUB_MAP = Object.fromEntries(SOCCER_CLUBS.map((c) => [c.id, c]));

// ---------- 서버 SQL과 동일한 MD5 & 결정적 시뮬레이션 ----------
function md5(str) {
  const utf8 = unescape(encodeURIComponent(str));
  const k = [], s = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  for (let i = 0; i < 64; i++) k[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;
  const n = utf8.length;
  const words = [];
  for (let i = 0; i < n; i++) words[i >> 2] |= utf8.charCodeAt(i) << ((i % 4) * 8);
  words[n >> 2] |= 0x80 << ((n % 4) * 8);
  const total = (((n + 8) >> 6) + 1) * 16;
  for (let i = 0; i < total; i++) words[i] = words[i] | 0;
  words[total - 2] = (n * 8) >>> 0;
  words[total - 1] = Math.floor((n * 8) / 4294967296);
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  for (let off = 0; off < total; off += 16) {
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F, g;
      if (i < 16) { F = (B & C) | (~B & D); g = i; }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      const sh = s[(i >> 4) * 4 + (i % 4)];
      const tmp = D; D = C; C = B;
      const sum = (A + F + k[i] + words[off + g]) | 0;
      B = (B + ((sum << sh) | (sum >>> (32 - sh)))) | 0;
      A = tmp;
    }
    a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
  }
  const hex = (x) => { let o = ""; for (let i = 0; i < 4; i++) o += ((x >>> (i * 8)) & 255).toString(16).padStart(2, "0"); return o; };
  return hex(a0) + hex(b0) + hex(c0) + hex(d0);
}

function rng(seedHex) {
  let a = parseInt(seedHex.substr(0, 8), 16) >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function signedMod32(hex8, m) {
  let v = parseInt(hex8, 16) | 0; // Postgres ('x'||hex)::bit(32)::bigint matches signed 32-bit for bit(32)
  return ((v % m) + m) % m;
}
function signedMod16(hex4, m) {
  let v = parseInt(hex4, 16);
  if (v >= 32768) v -= 65536;
  return ((v % m) + m) % m;
}

export function soccerMatchNo(sec) { return Math.floor(sec / SOCCER_INTERVAL); }
export function soccerNextMatchNo(sec) { return Math.floor(sec / SOCCER_INTERVAL) + 1; }
export function soccerStartSec(matchNo) { return matchNo * SOCCER_INTERVAL; }

// 서버 myworld_soccer_fixture / myworld_soccer_settle과 동일한 대진·승률·스코어 계산
export function computeSoccerMatch(stadiumId, matchNo, teamsMap = null, serverFixture = null) {
  const h = md5(`${stadiumId}:soccer:${matchNo}`);
  let homeId = serverFixture?.home_id;
  let awayId = serverFixture?.away_id;
  if (!homeId || !awayId) {
    const i1 = signedMod32(h.substr(0, 8), 8);
    let i2 = signedMod32(h.substr(8, 8), 7);
    if (i2 >= i1) i2 += 1;
    homeId = SOCCER_CLUBS[i1].id;
    awayId = SOCCER_CLUBS[i2].id;
  }
  const home = CLUB_MAP[homeId] || SOCCER_CLUBS[0];
  const away = CLUB_MAP[awayId] || SOCCER_CLUBS[1];

  let pHome = Number(serverFixture?.p_home);
  let pDraw = Number(serverFixture?.p_draw);
  let pAway = Number(serverFixture?.p_away);
  if (!Number.isFinite(pHome) || pHome <= 0) {
    const th = teamsMap?.[home.id] || { base_rating: home.rating, wins: 5, draws: 2, losses: 3 };
    const ta = teamsMap?.[away.id] || { base_rating: away.rating, wins: 5, draws: 2, losses: 3 };
    const powH = Number(th.base_rating || home.rating) + ((th.wins || 0) * 3 + (th.draws || 0) - (th.losses || 0) * 2) * 0.6 + 7.0;
    const powA = Number(ta.base_rating || away.rating) + ((ta.wins || 0) * 3 + (ta.draws || 0) - (ta.losses || 0) * 2) * 0.6;
    const diff = powH - powA;
    pDraw = Math.max(0.14, Math.min(0.30, 0.27 - Math.abs(diff) * 0.0045));
    pHome = (1 - pDraw) / (1 + Math.exp(-diff / 14.0));
    pAway = Math.max(0.05, 1 - pDraw - pHome);
  }

  // 기준 배당률 (성적·홈 어드밴티지 반영 — 세금 10% 기준)
  const fairOdds = [
    Math.max(1.12, Number((0.9 / Math.max(0.05, pHome)).toFixed(2))),
    Math.max(1.80, Number((0.9 / Math.max(0.08, pDraw)).toFixed(2))),
    Math.max(1.15, Number((0.9 / Math.max(0.05, pAway)).toFixed(2)))
  ];

  // 결정적 경기 결과 (서버 myworld_soccer_settle과 동일)
  const rh = md5(`${stadiumId}:soccer_res:${matchNo}`);
  let rSigned = (parseInt(rh.substr(0, 8), 16) | 0) / 4294967296.0;
  if (rSigned < 0) rSigned += 1.0;
  let outcome, hg, ag;
  if (rSigned < pHome) {
    outcome = 0;
    ag = signedMod16(rh.substr(8, 4), 3);
    hg = ag + 1 + signedMod16(rh.substr(12, 4), 3);
  } else if (rSigned < pHome + pDraw) {
    outcome = 1;
    hg = signedMod16(rh.substr(8, 4), 3);
    ag = hg;
  } else {
    outcome = 2;
    hg = signedMod16(rh.substr(8, 4), 3);
    ag = hg + 1 + signedMod16(rh.substr(12, 4), 3);
  }

  return { home, away, pHome, pDraw, pAway, fairOdds, outcome, hg, ag };
}

// ---------- ⚽ 5v5 감독(디렉터) + 물리 엔진 (v0.297) ----------
//  · 서버가 정한 최종 스코어와 골 시점은 그대로 두고, 그 사이를 "진짜 축구처럼" 채운다.
//  · 선수: 가속·최고속도(구단 레이팅)·충돌 회피가 있는 물리 이동 → 순간이동 없음.
//    공·공수 전환에 따라 대형이 밀고 당기고, 가장 가까운 수비수는 압박, 동료는 빈 공간으로 침투.
//  · 공: 패스는 동료가 "도착할 지점"으로, 드리블은 발밑 터치, 슛은 휘어 들어감(커브·로브).
//  · 장면: 골 6종(개인 돌파·스루패스·크로스 헤더·중거리 대포알·칩슛·리바운드) · 캐치/펀칭→코너킥 ·
//    골대 강타 · 몸 날린 블록 · 슬라이딩 태클 · 파울→옐로카드→프리킥(수비벽) · 스로인 · 골킥 · 개인기(알까기 등) ·
//    골 세리머니(코너 플래그 무릎 슬라이딩 + 동료 몰려듦) · 하프타임 퇴장/입장 · 종료 후 환호.
//  · 0.05초 프레임을 미리 계산 → sample(t)가 보간. 지도·패널이 같은 경기를 그림(완전 결정적).
const simCache = new Map();
const JERSEY_NUMS = [1, 4, 6, 9, 10];
const SIM_DT = 0.05;
const HX = 56, HY = 25;     // 피치 반길이·반폭(m) — 정규화 좌표 = (x/HX, y/HY)
const GOAL_HW = 4.6;        // 골문 반폭(m)

function buildSoccerSim(stadiumId, matchNo, matchInfo) {
  const key = `${stadiumId}:${matchNo}:${matchInfo.hg}-${matchInfo.ag}:v2`;
  if (simCache.has(key)) return simCache.get(key);
  const R = rng(md5(`${stadiumId}:soccer_sim:${matchNo}`));
  const { home, away, hg, ag } = matchInfo;
  const clubs = [home, away];
  const tag = (p) => `${clubs[p.s].emoji}${clubs[p.s].short} #${JERSEY_NUMS[p.i]}`;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  const pick = (arr) => arr[Math.floor(R() * arr.length)];

  // ---- 골 시점 (전반 8~53초, 후반 83~127초 · 최소 6.5초 간격) ----
  const goals = [];
  for (let s = 0; s < 2; s++) {
    const n = s === 0 ? hg : ag;
    for (let k = 0; k < n; k++) {
      const inH2 = R() > 0.48;
      const t = inH2 ? (83 + R() * 44) : (8 + R() * 45);
      goals.push({ t, side: s, pIdx: 4, scorer: "" });
    }
  }
  goals.sort((a, b) => a.t - b.t);
  // 전·후반 안에서 골 간격 보장 (몰리면 고르게 펼침)
  [[8, 54], [83, 128]].forEach(([lo, hi]) => {
    const gs = goals.filter((g) => g.t >= lo - 1 && g.t <= hi + 4);
    const n = gs.length;
    if (!n) return;
    const gap = Math.min(7.5, (hi - lo) / Math.max(1, n - 1));
    for (let k = 0; k < n; k++) gs[k].t = Math.max(gs[k].t, lo + k * gap, k ? gs[k - 1].t + gap : lo);
    for (let k = n - 1; k >= 0; k--) gs[k].t = Math.min(gs[k].t, hi - (n - 1 - k) * gap);
  });
  goals.sort((a, b) => a.t - b.t);

  const H1_END = HALF1_SEC, H2_START = HALF1_SEC + HALFTIME_SEC, END = MATCH_TOTAL_SEC;
  const flipAt = (t) => (t >= H2_START ? -1 : 1);
  const dirOf = (s, t) => (s === 0 ? 1 : -1) * flipAt(t); // 공격 방향(+x/-x)

  // 내 진영 기준 기본 대형 (공격 방향 = +x)
  const FORM = [[-0.90, 0], [-0.56, -0.40], [-0.56, 0.40], [-0.24, -0.26], [-0.10, 0.28]];
  const maxSpdOf = (s, i) => (i === 0 ? 6.2 : 6.7 + ((clubs[s].rating - 60) / 35) * 1.3) * (i === 4 ? 1.05 : 1);

  const P = [];
  for (let s = 0; s < 2; s++) for (let i = 0; i < 5; i++) {
    P.push({ s, i, x: 0, y: 0, vx: 0, vy: 0, face: 1, kick: 0, dive: 0, diveDir: 0, diveAt: -1, slide: 0, fall: 0, cele: 0, card: 0, maxSpd: maxSpdOf(s, i) });
  }
  const pl = (s, i) => P[s * 5 + i];
  const field = (s) => P.filter((p) => p.s === s && p.i > 0);
  const nearest = (list, x, y) => list.reduce((b, p) => (!b || dist(p.x, p.y, x, y) < dist(b.x, b.y, x, y) ? p : b), null);

  function kickoffSpot(p, t, kickingSide) {
    const d = dirOf(p.s, t);
    const f = FORM[p.i];
    let x = Math.min(f[0] * HX, -3), y = f[1] * HY;
    if (p.s === kickingSide && p.i === 4) { x = -0.9; y = 0.4; }
    if (p.s === kickingSide && p.i === 3) { x = -7; y = -5; }
    if (p.s !== kickingSide && p.i > 0) x = Math.min(x, -9.5); // 센터 서클 밖
    return [x * d, y];
  }
  P.forEach((p) => { const k = kickoffSpot(p, 0, 0); p.x = k[0]; p.y = k[1]; p.face = dirOf(p.s, 0); });

  const ball = { x: 0, y: 0, z: 0, power: 0 };
  let seg = null;          // 현재 공 구간 {kind: fly|dribble|steal|hold, t0, t1, ...}
  let owner = null;        // 공 가진 선수
  let phase = "play";      // play | celebrate | reset | setpiece | ht | ft
  let T = 0;
  let setSpots = null;     // 세트피스 위치 Map(p -> [x,y])
  let celeb = null;        // { scorer, side, cx, cy }
  let shake = 0;
  const frames = [];
  const kicks = [];        // { t, power }
  const events = [{ t: 0.2, kind: "whistle", text: `📢 킥오프! ${home.emoji}${home.name} vs ${away.emoji}${away.name} 전반전 시작!` }];
  let lastSayT = -99;
  const say = (kind, text, extra) => { events.push({ t: T, kind, text, ...(extra || {}) }); lastSayT = T; };
  const sayMaybe = (kind, text, gap = 2.4) => { if (T - lastSayT >= gap) say(kind, text); };

  const halfEnd = () => (T < H1_END ? H1_END : END);
  const inHalf = (g) => (T < H1_END ? g.t < H1_END : g.t >= H1_END);
  // 아직 안 들어간 이번 하프의 다음 골 (골 시점은 장면에 맞춰 자연스럽게 몇 초 밀릴 수 있음 → 실제 골 순간으로 기록)
  const nextGoal = () => goals.find((g) => !g.done && inHalf(g)) || null;
  const pendingInHalf = () => goals.filter((g) => !g.done && inHalf(g)).length;
  // 지금 골 장면을 시작해야 하나? (예정 시각 4.5초 전 또는 하프 남은 시간이 빠듯할 때)
  const goalDue = (g) => g && (T >= g.t - 4.5 || halfEnd() - T < 10 + 8.5 * (pendingInHalf() - 1));
  const urgent = () => halfEnd() - T < 3.8 + 8.5 * (pendingInHalf() - 1);
  let forced = false;
  const scoreNow = [0, 0];
  function capEnd(t1) {
    return Math.max(T + 0.15, Math.min(t1, halfEnd() - 0.02));
  }
  function kick(kicker, tx, ty, o = {}) {
    const d0 = dist(ball.x, ball.y, tx, ty);
    let dur = o.dur != null ? o.dur : clamp(d0 / (o.speed || 19), o.min || 0.35, o.max || 2.6);
    const t1 = o.exact ? T + Math.max(0.12, dur) : capEnd(T + dur);
    seg = { kind: "fly", x0: ball.x, y0: ball.y, x1: tx, y1: ty, t0: T, t1, arc: o.arc || 0, curve: o.curve || 0, power: o.power || 0, kicker, to: o.to || null, result: o.result || "recv", meta: o.meta || {} };
    owner = null;
    if (kicker) { kicker.kick = 0.38; kicker.face = Math.sign(tx - kicker.x) || kicker.face; }
    kicks.push({ t: T, power: (o.power || 0) > 0.5 ? 1 : 0 });
    // 내 골문 쪽으로 오는 슛이면 GK 다이빙 예약
    if (o.gkDive) {
      const gk = o.gkDive.gk;
      gk.diveDir = o.gkDive.dir; gk.diveAt = t1 - (o.gkDive.early || 0.3);
    }
  }
  function dribble(c, tx, ty, dur) {
    tx = clamp(tx, -HX + 2, HX - 2); ty = clamp(ty, -HY + 1.5, HY - 1.5);
    seg = { kind: "dribble", carrier: c, tx, ty, t0: T, t1: capEnd(T + dur) };
    owner = c;
  }
  function hold(dur, x, y, holder, after, exact = false) {
    ball.x = x; ball.y = y; ball.z = 0;
    seg = { kind: "hold", holder, x, y, t0: T, t1: exact ? T + dur : capEnd(T + dur), after };
    owner = holder;
  }
  function steal(tackler, dur) {
    seg = { kind: "steal", tackler, t0: T, t1: T + dur };
    owner = null;
  }

  // ---------- 장면 생성 ----------
  function kickoff(side) {
    phase = "play";
    ball.x = 0; ball.y = 0; ball.z = 0;
    const k = pl(side, 4), back = pl(side, 3);
    owner = k;
    kick(k, back.x, back.y, { dur: 0.7, to: back });
  }
  function passBest(o) {
    const d = dirOf(o.s, T);
    const mates = field(o.s).filter((q) => q !== o);
    const opps = P.filter((q) => q.s !== o.s);
    const scored = mates.map((q) => {
      const open = Math.min(...opps.map((r) => dist(r.x, r.y, q.x, q.y)));
      const fwd = (q.x - o.x) * d;
      const far = dist(q.x, q.y, o.x, o.y);
      return { q, sc: fwd * 0.35 + Math.min(open, 10) * 1.2 - Math.max(0, far - 25) * 0.4 + R() * 4 };
    }).sort((a, b) => b.sc - a.sc);
    const q = (R() < 0.7 ? scored[0] : scored[1] || scored[0]).q;
    const dur0 = clamp(dist(q.x, q.y, o.x, o.y) / 19, 0.45, 2.4);
    let tx = clamp(q.x + q.vx * dur0 * 0.6 + d * R() * 4, -HX + 3, HX - 3);
    let ty = clamp(q.y + q.vy * dur0 * 0.6, -HY + 1.5, HY - 1.5);
    const long = dist(tx, ty, o.x, o.y) > 24;
    // 가로채기: 패스 길목에 상대가 있으면
    const mx = (o.x + tx) / 2, my = (o.y + ty) / 2;
    const cut = opps.filter((r) => r.i > 0).find((r) => dist(r.x, r.y, mx, my) < 3.2);
    if (cut && R() < 0.4) {
      kick(o, cut.x + (R() - 0.5) * 2, cut.y + (R() - 0.5) * 2, { arc: long ? 5 : 0.6, to: cut, result: "intercept", meta: { by: cut } });
      return;
    }
    // 빗나간 패스 → 터치라인 밖 (스로인)
    if (Math.abs(ty) > HY * 0.6 && R() < 0.12) {
      kick(o, tx, Math.sign(ty) * (HY + 1.2), { arc: long ? 5 : 0.6, result: "out_side" });
      return;
    }
    kick(o, tx, ty, { arc: long ? 6.5 : 0.7, to: q });
    if (long) sayMaybe("play", `🎯 ${tag(o)} 반대편으로 시원한 롱패스!`, 5);
  }
  function dribbleForward(o) {
    const d = dirOf(o.s, T);
    const tx = o.x + d * (5 + R() * 8), ty = o.y + (R() - 0.5) * 9;
    dribble(o, tx, ty, clamp(dist(tx, ty, o.x, o.y) / (o.maxSpd * 0.82), 0.6, 1.8));
  }
  function challenge(o, opp) {
    const d = dirOf(o.s, T);
    const r = R();
    if (r < 0.28) { // 파울 → 프리킥
      opp.slide = 0.7; o.fall = 1.3;
      const card = R() < 0.4;
      if (card) opp.card = 2.6;
      say("foul", `${card ? "🟨" : "⛔"} ${tag(opp)} 거친 태클! 파울${card ? " — 옐로카드!" : "!"}`);
      shake = Math.max(shake, 2);
      phase = "setpiece";
      const fx = ball.x, fy = ball.y;
      hold(1.6, fx, fy, o, () => freeKick(o, fx, fy));
      // 수비벽: 공과 골문 사이 9m
      const gx = d * HX;
      const ux = (gx - fx) / (dist(gx, 0, fx, fy) || 1), uy = (0 - fy) / (dist(gx, 0, fx, fy) || 1);
      setSpots = new Map();
      field(opp.s).slice(0, 2).forEach((w, k) => setSpots.set(w, [fx + ux * 9 - uy * (k - 0.5) * 1.4, fy + uy * 9 + ux * (k - 0.5) * 1.4]));
      return;
    }
    if (r < 0.62) { // 깔끔한 슬라이딩 태클
      opp.slide = 0.7;
      steal(opp, 0.42);
      sayMaybe("play", `🦵 ${tag(opp)} 깔끔한 슬라이딩 태클로 공을 빼앗습니다!`, 3);
      return;
    }
    // 개인기로 수비 벗겨내기
    opp.fall = 0.8;
    const move = pick(["알까기(넛메그)", "마르세유 턴", "헛다리 짚기", "라보나 페인트", "힐킥 돌파"]);
    sayMaybe("play", `🌀 ${tag(o)} ${move}! 수비를 완전히 벗겨냅니다!`, 3);
    dribble(o, o.x + d * 7, o.y + (R() - 0.5) * 6, 0.9);
  }
  function shootMiss(o) {
    const d = dirOf(o.s, T);
    const gk = pl(1 - o.s, 0);
    const gx = d * HX;
    const dGoal = Math.abs(gx - o.x);
    const r = R();
    sayMaybe("shot", `💥 ${tag(o)} ${dGoal > 22 ? "중거리" : ""} 슈팅!`, 1.5);
    if (r < 0.30) { // 캐치
      const ty = clamp(gk.y + (R() - 0.5) * 4, -GOAL_HW + 0.6, GOAL_HW - 0.6);
      kick(o, gx - d * 1.1, ty, { speed: 28, power: 1, arc: 1.4, result: "save_catch", meta: { atk: o.s }, gkDive: { gk, dir: Math.sign(ty - gk.y) || 1, early: 0.22 } });
    } else if (r < 0.52) { // 펀칭 → 코너
      const ty = (R() < 0.5 ? -1 : 1) * (GOAL_HW - 0.8);
      kick(o, gx - d * 0.8, ty, { speed: 29, power: 1, arc: 2, curve: (R() - 0.5) * 3, result: "save_parry", meta: { atk: o.s, ys: Math.sign(ty) }, gkDive: { gk, dir: Math.sign(ty - gk.y) || 1, early: 0.3 } });
    } else if (r < 0.70) { // 빗나감
      const ty = (R() < 0.5 ? -1 : 1) * (GOAL_HW + 1.5 + R() * 4);
      kick(o, gx + d * 2, ty, { speed: 27, power: 1, arc: 1.5, curve: (R() - 0.5) * 4, result: "wide", meta: { atk: o.s } });
    } else if (r < 0.80) { // 골대!
      const ys = R() < 0.5 ? -1 : 1;
      kick(o, gx, ys * GOAL_HW, { speed: 29, power: 1, arc: 1.8, curve: ys * 1.5, result: "post", meta: { atk: o.s, ys }, gkDive: { gk, dir: ys, early: 0.25 } });
    } else if (r < 0.92) { // 몸 날린 블록
      const blk = nearest(field(1 - o.s), o.x + d * 4, o.y) || gk;
      blk.slide = 0.6;
      kick(o, blk.x, blk.y, { speed: 26, power: 1, arc: 0.8, result: "block", meta: { atk: o.s, by: blk } });
    } else { // 크로스바 위로
      kick(o, gx + d * 3, clamp(o.y * 0.3, -GOAL_HW, GOAL_HW), { speed: 26, power: 1, arc: 7, result: "over", meta: { atk: o.s } });
    }
  }
  function gkDistribute(gk) {
    phase = "play";
    const d = dirOf(gk.s, T);
    if (R() < 0.5) {
      const q = pl(gk.s, R() < 0.5 ? 1 : 2);
      kick(gk, q.x + d * 2, q.y, { arc: 2.5, to: q, dur: 0.9 });
    } else {
      const q = pl(gk.s, R() < 0.6 ? 4 : 3);
      const lx = clamp(q.x + d * 6, -HX + 6, HX - 6), ly = clamp(q.y, -HY + 3, HY - 3);
      kick(gk, lx, ly, { arc: 13, dur: clamp(dist(gk.x, gk.y, lx, ly) / 25, 1.2, 2.6), result: "loose" });
      sayMaybe("play", `🧤 ${tag(gk)} 길게 차 냅니다`, 5);
    }
  }
  function goalKick(defSide) {
    phase = "setpiece";
    const gk = pl(defSide, 0);
    const d = dirOf(defSide, T);
    hold(1.3, -d * (HX - 5), 0, gk, () => gkDistribute(gk));
  }
  function corner(atkSide, ys) {
    phase = "setpiece";
    const d = dirOf(atkSide, T);
    const cx = d * HX, cy = ys * HY;
    const taker = nearest(field(atkSide).filter((p) => p.i <= 3), cx, cy);
    const tgt = pl(atkSide, 4);
    setSpots = new Map();
    setSpots.set(taker, [cx - d * 0.8, cy - ys * 0.8]);
    setSpots.set(tgt, [d * (HX - 8), -ys * 1.5]);
    field(atkSide).filter((p) => p !== taker && p !== tgt).forEach((p, k) => setSpots.set(p, [d * (HX - 11 - k * 4), (k ? 4 : -3)]));
    field(1 - atkSide).forEach((p, k) => setSpots.set(p, [d * (HX - 7 - (k % 2) * 3), (k - 1.5) * 2.8]));
    say("corner", `🚩 ${clubs[atkSide].emoji}${clubs[atkSide].short} 코너킥!`);
    const walk = clamp(dist(taker.x, taker.y, cx, cy) / taker.maxSpd + 0.5, 1.2, 3.2);
    hold(walk, cx, cy, null, () => {
      const hx = d * (HX - 8), hy = -ys * 1.5 + (R() - 0.5) * 2;
      kick(taker, hx, hy, { arc: 9, curve: -ys * 2.5, dur: 1.0, to: tgt, result: "header", meta: { atk: atkSide } });
    });
  }
  function throwIn(side, x, ys) {
    phase = "setpiece";
    const taker = nearest(field(side), x, ys * HY);
    setSpots = new Map([[taker, [x, ys * (HY + 0.6)]]]);
    say("play", `🙌 ${clubs[side].emoji}${clubs[side].short} 스로인`);
    const walk = clamp(dist(taker.x, taker.y, x, ys * HY) / taker.maxSpd + 0.4, 0.8, 2.6);
    hold(walk, x, ys * HY, null, () => {
      const q = nearest(field(side).filter((p) => p !== taker), x, ys * HY * 0.6);
      kick(taker, q.x, q.y, { arc: 3.5, to: q, dur: 0.8 });
    });
  }
  function freeKick(taker, fx, fy) {
    phase = "play";
    const d = dirOf(taker.s, T);
    const gx = d * HX;
    const dGoal = dist(gx, 0, fx, fy);
    setSpots = null;
    if (dGoal < 30) {
      say("shot", `🎯 ${tag(taker)} 프리킥! 수비벽을 넘겨 감아 찹니다!`);
      const gk = pl(1 - taker.s, 0);
      const r = R();
      const ys = fy > 0 ? -1 : 1;
      if (r < 0.4) kick(taker, gx - d * 1, ys * (GOAL_HW - 1.2), { speed: 24, power: 1, arc: 4.5, curve: ys * 4, result: "save_parry", meta: { atk: taker.s, ys }, gkDive: { gk, dir: ys, early: 0.35 } });
      else if (r < 0.65) kick(taker, gx + d * 2, ys * (GOAL_HW + 1.2), { speed: 24, power: 1, arc: 4.5, curve: ys * 4, result: "wide", meta: { atk: taker.s } });
      else if (r < 0.82) kick(taker, gx, ys * GOAL_HW, { speed: 24, power: 1, arc: 4, curve: ys * 4, result: "post", meta: { atk: taker.s, ys }, gkDive: { gk, dir: ys, early: 0.3 } });
      else kick(taker, gx - d * 1, ys * 1.5, { speed: 24, power: 1, arc: 4, curve: ys * 2, result: "save_catch", meta: { atk: taker.s }, gkDive: { gk, dir: ys, early: 0.3 } });
    } else {
      passBest(taker);
    }
  }

  // ---------- 골 시퀀스 (서버가 정한 시점에 정확히 골망을 흔듦) ----------
  function goalSequence(g) {
    forced = true;
    const G = g.side, d = dirOf(G, T);
    if (!owner || owner.s !== G) {
      // 공 가로채기
      const tk = nearest(field(G), ball.x, ball.y);
      if (owner) { owner.fall = 0.7; tk.slide = 0.5; }
      steal(tk, 0.45);
      sayMaybe("play", `💥 ${tag(tk)} 결정적인 볼 탈취!`, 1.2);
      return;
    }
    const c = owner;
    const hurry = urgent();
    if (!g.style) {
      const dGoal = Math.abs(d * HX - c.x);
      g.style = hurry ? (dGoal < 20 ? "solo" : "long") : pick(["solo", "through", "header", "chip", "long", "rebound"]);
    }
    const dG0 = Math.abs(d * HX - c.x);
    if (hurry && dG0 > 38 && halfEnd() - T > 2.0 && !g.rushed) {
      // 시간이 없으면 전력 질주로 치고 올라간 뒤 슛
      g.rushed = true;
      sayMaybe("play", `🏃 ${tag(c)} 전력 질주! 단숨에 치고 올라갑니다!`, 1);
      dribble(c, c.x + d * Math.min(dG0 - 28, c.maxSpd * 1.6), c.y * 0.6, Math.min(1.6, halfEnd() - T - 1.4));
      return;
    }
    if (g.stage === "shoot" || hurry) return shootGoal(c, g);
    const sc = c.i === 4 ? pl(G, 3) : pl(G, 4);
    if (g.style === "header" && !g.crossed && Math.abs(d * HX - c.x) > 36 && !g.winged) {
      // 측면으로 치고 나간 뒤 크로스
      g.winged = true;
      const ws = c.y >= 0 ? 1 : -1;
      dribble(c, d * (HX - 22), ws * HY * 0.72, clamp(dist(c.x, c.y, d * (HX - 22), ws * HY * 0.72) / (c.maxSpd * 0.92), 0.6, 2.6));
      sayMaybe("play", `🏃 ${tag(c)} 측면을 파고듭니다!`, 1.5);
      return;
    }
    if (g.style === "header" && !g.crossed) {
      const tx = d * (HX - 8), ty = (R() - 0.5) * 6;
      g.crossed = true; g.stage = "shoot";
      say("play", `🎯 ${tag(c)} 문전으로 날카로운 크로스!`);
      kick(c, tx, ty, { dur: clamp(dist(c.x, c.y, tx, ty) / 21, 0.8, 2.2), arc: 9, curve: (R() - 0.5) * 4, to: sc });
      return;
    }
    if (g.style === "through" && !g.passed) {
      const pd = clamp(dist(c.x, c.y, sc.x, sc.y) / 20 + 0.25, 0.6, 1.3);
      const tx = clamp(sc.x + d * Math.min(12, sc.maxSpd * pd * 0.9), -HX + 8, HX - 8);
      const ty = clamp(sc.y * 0.7, -HY + 3, HY - 3);
      g.passed = true;
      say("play", `🔑 ${tag(c)} 수비 뒷공간으로 절묘한 스루패스!`);
      kick(c, tx, ty, { dur: pd, arc: 0.6, to: sc });
      return;
    }
    const dGoal = Math.abs(d * HX - c.x);
    if (g.style === "rebound" && !g.rebounded && dGoal < 30) {
      const gk = pl(1 - G, 0);
      const ys = R() < 0.5 ? -1 : 1;
      g.rebounded = true;
      sayMaybe("shot", `💥 ${tag(c)} 슈팅!`, 0.5);
      kick(c, d * (HX - 1), ys * 2.5, { speed: 27, power: 1, arc: 1.4, min: 0.35, max: 1.0, result: "rebound", meta: { g, ys }, gkDive: { gk, dir: ys, early: 0.25 } });
      return;
    }
    // 슈팅 지점까지 드리블 (개인 돌파면 수비수 제침 연출)
    const shootFrom = g.style === "long" ? 26 : g.style === "chip" ? 17 : 11;
    if (dGoal <= shootFrom + 2) return shootGoal(c, g);
    const sx = d * (HX - shootFrom), sy = clamp(c.y * 0.4 + (R() - 0.5) * 6, -9, 9);
    const L0 = dist(sx, sy, c.x, c.y);
    const dd = clamp(L0 / (c.maxSpd * 0.92), 0.6, 2.6);
    if (L0 <= c.maxSpd * 0.92 * 2.6) g.stage = "shoot"; // 슈팅 지점에 닿을 때만 다음에 슛 (멀면 계속 몰고 감)
    if (g.style === "solo") {
      field(1 - G).filter((p) => dist(p.x, p.y, c.x, c.y) < 14).slice(0, 2).forEach((p) => { p.fall = 0.9; });
      say("play", `🌀 ${tag(c)} 수비를 줄줄이 제치는 단독 드리블!`);
    }
    dribble(c, sx, sy, dd);
  }
  function shootGoal(c, g) {
    const G = g.side, d = dirOf(G, T);
    const gk = pl(1 - G, 0);
    const gy = clamp((R() - 0.5) * 2 * (GOAL_HW - 0.9), -GOAL_HW + 0.7, GOAL_HW - 0.7);
    const st = g.style || "solo";
    const tx = d * (HX + 1.6);
    const dGoal = dist(c.x, c.y, tx, gy);
    const dur = st === "chip" ? clamp(dGoal / 18, 0.8, 1.3) : st === "header" ? 0.42 : clamp(dGoal / 27, 0.3, 1.6);
    const arc = st === "chip" ? 8 : st === "header" ? 1.6 : st === "long" ? 3.2 : 1.2;
    const curve = st === "long" || st === "solo" ? (R() - 0.5) * 5 : 0;
    g.shooter = c; g.done = true; g.dist = Math.round(Math.abs(d * HX - c.x));
    g.pIdx = c.i; g.scorer = `${clubs[G].short} #${JERSEY_NUMS[c.i]}`;
    g.t = Math.min(T + dur, halfEnd() - 0.35); // 실제 골 순간으로 기록
    if (st === "header") c.cele = 0.5; // 점프 헤더
    // GK는 반대로 몸을 날리거나 한 박자 늦음
    const wrong = R() < 0.6 ? -Math.sign(gy || 1) : Math.sign(gy || 1);
    kick(c, tx, gy, { dur: g.t - T, exact: true, arc, curve, power: st === "header" ? 0.7 : 1, result: "goal", meta: { g }, gkDive: st === "chip" ? null : { gk, dir: wrong, early: 0.25 } });
    forced = true;
  }
  function scoreGoal(g) {
    const G = g.side;
    const c = g.shooter || pl(G, 4);
    scoreNow[G] += 1;
    const sc = (k) => scoreNow[k];
    const styleTxt = {
      solo: "수비를 줄줄이 제치고 마무리!",
      through: "스루패스를 받아 침착하게 밀어 넣습니다!",
      header: "크로스를 그대로 헤더로 꽂아 넣습니다!",
      long: (g.dist || 25) > 38 ? `하프라인 근처에서 그대로 때린 ${g.dist}m 초장거리 슛!!!` : `무려 ${g.dist || 25}m 중거리 대포알 슛!!`,
      chip: "골키퍼 키를 넘기는 환상적인 칩슛!",
      rebound: "세컨볼을 놓치지 않고 밀어 넣습니다!"
    }[g.style || "solo"];
    g.text = `⚽ GOOOAL!! ${tag(c)} ${styleTxt} (${sc(0)} : ${sc(1)})`;
    shake = 6;
    phase = "celebrate";
    forced = false;
    const d = dirOf(G, T);
    const ys = c.y >= 0 ? 1 : -1;
    celeb = { scorer: c, side: G, cx: d * (HX - 3), cy: ys * (HY - 2.5) };
    const conceding = 1 - G;
    hold(2.6, ball.x, ball.y, null, () => {
      phase = "reset";
      hold(1.3, 0, 0, null, () => { celeb = null; kickoff(conceding); });
    });
  }

  function decide() {
    if (T >= END) return;
    const he = halfEnd();
    if (he - T < 0.45) { hold(he - T, ball.x, ball.y, owner, null, true); return; }
    if (!owner) owner = nearest(P.filter((p) => p.i > 0), ball.x, ball.y);
    const g = nextGoal();
    if (goalDue(g)) return goalSequence(g);
    forced = false;
    phase = "play";
    const o = owner;
    if (o.i === 0) return gkDistribute(o);
    const d = dirOf(o.s, T);
    const dGoal = Math.abs(d * HX - ball.x);
    const opp = nearest(field(1 - o.s), o.x, o.y);
    if (opp && dist(opp.x, opp.y, o.x, o.y) < 2.8 && R() < 0.32) return challenge(o, opp);
    const canShoot = dGoal < 27 && Math.abs(ball.y) < HY * 0.75;
    if (canShoot && R() < (dGoal < 15 ? 0.5 : 0.24)) return shootMiss(o);
    if (R() < 0.38) return dribbleForward(o);
    return passBest(o);
  }
  function onSegEnd() {
    const sg = seg;
    seg = null;
    if (!sg) return;
    if (sg.kind === "fly") {
      ball.x = sg.x1; ball.y = sg.y1; ball.z = 0; ball.power = 0;
      const m = sg.meta || {};
      switch (sg.result) {
        case "recv": owner = sg.to; break;
        case "intercept": owner = m.by; sayMaybe("play", `✂️ ${tag(m.by)} 패스를 끊어냅니다!`, 3); break;
        case "loose": {
          const w = nearest(P.filter((p) => p.i > 0), ball.x, ball.y);
          owner = w;
          break;
        }
        case "goal": scoreGoal(m.g); break;
        case "save_catch": {
          const gk = pl(1 - m.atk, 0);
          say("save", `🧤 ${tag(gk)} 몸을 날려 공을 잡아냅니다! 슈퍼 세이브!`);
          shake = Math.max(shake, 2.5);
          phase = "setpiece";
          hold(1.1, gk.x + dirOf(gk.s, T) * 0.6, gk.y, gk, () => gkDistribute(gk));
          break;
        }
        case "save_parry":
          say("save", `🧤 ${tag(pl(1 - m.atk, 0))} 손끝으로 쳐냅니다!`);
          shake = Math.max(shake, 2.5);
          corner(m.atk, m.ys || 1);
          break;
        case "wide":
          say("play", `😩 ${clubs[m.atk].emoji}${clubs[m.atk].short} 아깝게 골대를 빗나갑니다!`);
          goalKick(1 - m.atk);
          break;
        case "over":
          say("play", `🚀 ${clubs[m.atk].emoji}${clubs[m.atk].short} 크로스바를 넘어갑니다!`);
          goalKick(1 - m.atk);
          break;
        case "post": {
          say("post", `🥅 땅! ${clubs[m.atk].emoji}${clubs[m.atk].short} 골대를 강타합니다!!`);
          shake = Math.max(shake, 3.5);
          const d = Math.sign(sg.x1) || 1;
          kick(null, sg.x1 - d * (8 + R() * 8), (R() - 0.5) * 16, { arc: 3, dur: 0.75, result: "loose" });
          break;
        }
        case "block":
          sayMaybe("play", `🛡️ ${tag(m.by)} 몸을 던져 슈팅을 막아냅니다!`, 1);
          kick(null, ball.x - Math.sign(ball.x || 1) * (5 + R() * 6), ball.y + (R() - 0.5) * 12, { arc: 2.5, dur: 0.6, result: "loose" });
          break;
        case "header": {
          const hd = sg.to;
          if (hd) { hd.cele = 0.5; }
          const atk = m.atk;
          const d = dirOf(atk, T);
          const gk = pl(1 - atk, 0);
          const r = R();
          if (r < 0.3) { // 수비 클리어
            const cl = nearest(field(1 - atk), ball.x, ball.y);
            sayMaybe("play", `🦶 ${tag(cl)} 걷어냅니다!`, 1);
            const cx2 = clamp(ball.x - d * (18 + R() * 10), -HX + 4, HX - 4), cy2 = (R() - 0.5) * 30;
            kick(cl, cx2, cy2, { arc: 10, dur: clamp(dist(ball.x, ball.y, cx2, cy2) / 24, 0.9, 2.0), result: "loose" });
          } else if (r < 0.65) {
            sayMaybe("shot", `🗣️ ${hd ? tag(hd) : ""} 헤더!`, 0.5);
            kick(hd, d * (HX - 1), clamp(gk.y + (R() - 0.5) * 3, -3, 3), { dur: 0.42, power: 0.6, arc: 1.4, result: "save_catch", meta: { atk }, gkDive: { gk, dir: R() < 0.5 ? -1 : 1, early: 0.2 } });
          } else {
            sayMaybe("shot", `🗣️ ${hd ? tag(hd) : ""} 헤더!`, 0.5);
            kick(hd, d * (HX + 2), (R() < 0.5 ? -1 : 1) * (GOAL_HW + 1 + R() * 2), { dur: 0.45, power: 0.6, arc: 2.6, result: "over", meta: { atk } });
          }
          break;
        }
        case "rebound": {
          const g = m.g;
          const G = g.side, d = dirOf(G, T);
          say("save", `🧤 ${tag(pl(1 - G, 0))} 선방! 그런데 세컨볼이…!`);
          const sc = nearest(field(G), d * (HX - 7), 0);
          g.stage = "shoot";
          kick(null, d * (HX - 6), m.ys * -1.5, { dur: 0.35, exact: true, arc: 1.5, to: sc });
          break;
        }
        case "out_side": {
          const ys = Math.sign(sg.y1) || 1;
          const kicker = sg.kicker;
          throwIn(kicker ? 1 - kicker.s : 0, clamp(sg.x1, -HX + 4, HX - 4), ys);
          break;
        }
        default: owner = sg.to;
      }
    } else if (sg.kind === "dribble") {
      owner = sg.carrier;
    } else if (sg.kind === "steal") {
      owner = sg.tackler;
    } else if (sg.kind === "hold") {
      if (sg.after) sg.after();
      else owner = sg.holder || owner;
    }
  }

  // ---------- 프레임 갱신 ----------
  function updateBall() {
    if (!seg) return;
    if (seg.kind === "fly") {
      const p = clamp((T - seg.t0) / Math.max(0.05, seg.t1 - seg.t0), 0, 1);
      const e = seg.power > 0.5 ? 1 - Math.pow(1 - p, 1.2) : (seg.arc > 4 ? p : 1 - Math.pow(1 - p, 1.6));
      const L = dist(seg.x0, seg.y0, seg.x1, seg.y1) || 1;
      const nx = -(seg.y1 - seg.y0) / L, ny = (seg.x1 - seg.x0) / L;
      const off = seg.curve * Math.sin(Math.PI * e);
      ball.x = seg.x0 + (seg.x1 - seg.x0) * e + nx * off;
      ball.y = seg.y0 + (seg.y1 - seg.y0) * e + ny * off;
      ball.z = seg.arc * Math.sin(Math.PI * p);
      ball.power = seg.power;
    } else if (seg.kind === "dribble") {
      const c = seg.carrier;
      const touch = (T * 2.6) % 1;
      const sp = Math.hypot(c.vx, c.vy);
      const fx = sp > 0.3 ? c.vx / sp : c.face, fy = sp > 0.3 ? c.vy / sp : 0;
      ball.x = c.x + fx * (0.7 + touch * 0.9);
      ball.y = c.y + fy * (0.7 + touch * 0.9);
      ball.z = Math.abs(Math.sin(T * 8)) * 0.25;
      ball.power = 0;
    } else if (seg.kind === "hold") {
      const h = seg.holder;
      if (h) { ball.x = h.x + h.face * 0.6; ball.y = h.y; ball.z = h.i === 0 ? 1.1 : 0; }
      else { ball.x = seg.x; ball.y = seg.y; ball.z = 0; }
      ball.power = 0;
    }
  }
  function updatePlayers() {
    const possSide = owner ? owner.s : (seg && seg.kind === "fly" && seg.to ? seg.to.s : seg && seg.kind === "steal" ? seg.tackler.s : -1);
    const defNear = {};
    for (let s = 0; s < 2; s++) {
      if (possSide === 1 - s) {
        const list = field(s).slice().sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
        defNear[s] = list;
      }
    }
    for (const p of P) {
      const d = dirOf(p.s, T);
      let tx = p.x, ty = p.y, desSpd = null, spdMul = 1, ctrl = false;
      if (phase === "ht") {
        const tHT = T - H1_END;
        if (tHT < 7) { tx = (p.s === 0 ? -3 : 3) - (p.s === 0 ? 1 : -1) * p.i * 1.6; ty = -HY - 2.5; spdMul = 0.45; }
        else { const k = kickoffSpot(p, H2_START, 1); tx = k[0]; ty = k[1]; spdMul = 0.75; }
      } else if (phase === "ft") {
        const won = (p.s === 0 && hg > ag) || (p.s === 1 && ag > hg);
        tx = (p.s === 0 ? -2 : 2) + Math.sin(p.i * 1.7) * 6; ty = -4 + p.i * 2; spdMul = 0.4;
        if (won && (T * 2 + p.i) % 2 < 1) p.cele = 0.4;
      } else if (phase === "celebrate" && celeb) {
        if (p === celeb.scorer) { tx = celeb.cx; ty = celeb.cy; spdMul = 1.05; if (dist(p.x, p.y, tx, ty) < 3) p.slide = Math.max(p.slide, 0.3); }
        else if (p.s === celeb.side && p.i > 0) { tx = celeb.scorer.x - d * 1.5 + Math.sin(p.i) * 1.5; ty = celeb.scorer.y + Math.cos(p.i) * 1.5; spdMul = 1; }
        else { const k = kickoffSpot(p, T, 1 - celeb.side); tx = k[0]; ty = k[1]; spdMul = 0.35; }
      } else if (phase === "reset") {
        const k = kickoffSpot(p, T, celeb ? 1 - celeb.side : 0); tx = k[0]; ty = k[1]; spdMul = 1.1;
      } else {
        if (seg && seg.kind === "dribble" && seg.carrier === p) {
          tx = seg.tx; ty = seg.ty; ctrl = true;
          desSpd = Math.min(p.maxSpd * 1.08, dist(p.x, p.y, tx, ty) / Math.max(0.08, seg.t1 - T));
        } else if (seg && seg.kind === "fly" && seg.to === p) {
          tx = seg.x1; ty = seg.y1; ctrl = true;
          desSpd = Math.min(p.maxSpd * 1.15, dist(p.x, p.y, tx, ty) / Math.max(0.08, seg.t1 - T));
        } else if (seg && seg.kind === "steal" && seg.tackler === p) {
          tx = ball.x; ty = ball.y; ctrl = true;
          desSpd = Math.min(p.maxSpd * 1.3, dist(p.x, p.y, tx, ty) / Math.max(0.08, seg.t1 - T));
        } else if (setSpots && setSpots.has(p)) {
          [tx, ty] = setSpots.get(p); spdMul = 0.95;
        } else if (seg && seg.kind === "hold" && seg.holder === p) {
          tx = p.x; ty = p.y;
        } else if (p.i === 0) {
          // 골키퍼: 골라인 위에서 공을 따라 좌우 이동, 공이 가까우면 앞으로 나옴
          const gx = -d * (HX - 1.2);
          const near = clamp((26 - Math.abs(ball.x - gx)) / 26, 0, 1);
          tx = gx + d * near * 4; ty = clamp(ball.y * 0.35, -GOAL_HW + 0.5, GOAL_HW - 0.5);
          if (p.diveAt > 0 && T >= p.diveAt && T < p.diveAt + 0.9) {
            p.dive = p.diveDir; ty = clamp(p.y + p.diveDir * 3, -GOAL_HW - 1, GOAL_HW + 1); desSpd = 9; ctrl = true;
          }
        } else {
          const f = FORM[p.i];
          let bx = f[0] * HX * d, by = f[1] * HY;
          if (possSide === p.s) bx += d * (16 + (p.i >= 3 ? 8 : 0));
          else if (possSide >= 0) bx -= d * 3;
          bx += ball.x * 0.42; by = by * 0.85 + ball.y * 0.32;
          tx = bx + Math.sin(T * (0.8 + p.i * 0.17) + p.s * 2 + p.i) * 2.2;
          ty = by + Math.cos(T * (0.7 + p.i * 0.21) + p.s + p.i * 2) * 2.2;
          // 수비 압박: 가장 가까운 수비수는 공으로, 두 번째는 골문 쪽 길목 차단
          const dn = defNear[p.s];
          if (dn) {
            if (dn[0] === p) { tx = ball.x - d * 1.2; ty = ball.y; spdMul = 0.95; }
            else if (dn[1] === p) { tx = ball.x - d * 8; ty = ball.y * 0.6; spdMul = 0.85; }
          }
          // 공격 침투: 공 가진 팀 공격수는 앞 공간으로
          if (possSide === p.s && p.i === 4 && owner && owner !== p) { tx = clamp(owner.x + d * 14, -HX + 6, HX - 6); ty = clamp(-owner.y * 0.5, -HY + 4, HY - 4); }
          tx = clamp(tx, -HX + 1.5, HX - 1.5); ty = clamp(ty, -HY + 1.2, HY - 1.2);
        }
      }
      if (p.fall > 0) { desSpd = 0; ctrl = true; }
      // 조향 (도착 감속 + 가속 제한 + 충돌 회피)
      const dx = tx - p.x, dy = ty - p.y, dd = Math.hypot(dx, dy);
      const sp = desSpd != null ? desSpd : Math.min(p.maxSpd * spdMul, dd * 1.9);
      let dvx = dd > 0.01 ? (dx / dd) * sp : 0, dvy = dd > 0.01 ? (dy / dd) * sp : 0;
      if (!ctrl) {
        for (const q of P) {
          if (q === p) continue;
          const sx = p.x - q.x, sy = p.y - q.y, sd = Math.hypot(sx, sy);
          if (sd > 0.01 && sd < 2.1) { dvx += (sx / sd) * (2.1 - sd) * 2.6; dvy += (sy / sd) * (2.1 - sd) * 2.6; }
        }
      }
      const A = (ctrl ? 30 : 17) * SIM_DT;
      let ax = dvx - p.vx, ay = dvy - p.vy;
      const am = Math.hypot(ax, ay);
      if (am > A) { ax = (ax / am) * A; ay = (ay / am) * A; }
      p.vx += ax; p.vy += ay;
      p.x = clamp(p.x + p.vx * SIM_DT, -HX - 4, HX + 4);
      p.y = clamp(p.y + p.vy * SIM_DT, -HY - 4, HY + 4);
      const v = Math.hypot(p.vx, p.vy);
      if (v > 0.9) p.face = Math.sign(p.vx) || p.face;
      else if (Math.abs(ball.x - p.x) > 0.5) p.face = Math.sign(ball.x - p.x);
      p.kick = Math.max(0, p.kick - SIM_DT);
      p.slide = Math.max(0, p.slide - SIM_DT);
      p.fall = Math.max(0, p.fall - SIM_DT);
      p.cele = Math.max(0, p.cele - SIM_DT);
      p.card = Math.max(0, p.card - SIM_DT);
      if (!(p.diveAt > 0 && T >= p.diveAt && T < p.diveAt + 0.9)) p.dive = 0;
    }
    // 세리머니: 득점자 무릎 슬라이딩·점프
    if (phase === "celebrate" && celeb) celeb.scorer.cele = Math.max(celeb.scorer.cele, 0.3);
    if (phase !== "setpiece") setSpots = null;
  }

  const N = Math.ceil((END + 8) / SIM_DT) + 1; // 종료 후 8초 환호까지
  for (let f = 0; f < N; f++) {
    T = f * SIM_DT;
    if (T >= H1_END && T < H2_START && phase !== "ht") {
      phase = "ht"; seg = null; owner = null; setSpots = null; celeb = null; ball.x = 0; ball.y = 0; ball.z = 0; ball.power = 0;
      goals.forEach((g) => { if (!g.done && g.t < H1_END) { g.done = true; g.t = Math.min(g.t, H1_END - 0.5); scoreNow[g.side] += 1; } });
    }
    if (T >= H2_START && phase === "ht") { phase = "play"; forced = false; kickoff(1); }
    if (T >= END - 1e-9 && phase !== "ft") { phase = "ft"; seg = null; owner = null; setSpots = null; celeb = null; }
    if (phase !== "ht" && phase !== "ft") {
      let guard = 0;
      while ((!seg || T >= seg.t1) && guard++ < 8) { onSegEnd(); if (!seg) decide(); }
    }
    updateBall();
    updatePlayers();
    shake = Math.max(0, shake - SIM_DT * 9);
    frames.push({
      bx: ball.x / HX, by: ball.y / HY, bz: ball.z, pw: ball.power, sh: shake,
      k: seg ? (seg.kind === "fly" ? (seg.result === "recv" || seg.result === "intercept" || seg.result === "loose" ? (seg.arc > 4 ? "cross" : "pass") : "shot") : seg.kind) : phase,
      ps: P.map((p) => [p.x / HX, p.y / HY, p.face, p.kick, p.dive, (owner === p || (seg && seg.kind === "dribble" && seg.carrier === p)) ? 1 : 0, p.slide, p.fall, p.cele, p.card, Math.hypot(p.vx, p.vy) / p.maxSpd])
    });
  }

  // 골 이벤트 (득점자·스타일 확정 후)
  goals.forEach((g) => {
    if (!g.scorer) { g.scorer = `${clubs[g.side].short} #${JERSEY_NUMS[4]}`; g.text = `⚽ GOOOAL!! ${clubs[g.side].emoji}${g.scorer}`; }
    events.push({ t: g.t, kind: "goal", side: g.side, text: g.text });
  });
  events.push({ t: H1_END, kind: "ht", text: `⏱️ 전반 종료! 15초간 하프타임 휴식` });
  events.push({ t: H2_START, kind: "whistle", text: `📢 후반전 킥오프! 양 팀 진영을 바꿉니다!` });
  events.push({
    t: END, kind: "ft",
    text: `🏁 경기 종료! ${home.emoji}${home.short} ${hg} : ${ag} ${away.short}${away.emoji} (${hg > ag ? "홈 승" : hg < ag ? "원정 승" : "무승부"})`
  });
  events.sort((a, b) => a.t - b.t);
  const kickTimes = kicks.map((k) => k.t);

  function sample(t) {
    const isHT = t >= H1_END && t < H2_START;
    const isH2 = t >= H2_START && t < END;
    const isFT = t >= END;
    let fi = t / SIM_DT;
    if (!(fi >= 0)) fi = 0;
    if (fi > frames.length - 1) fi = frames.length - 1;
    const i0 = Math.floor(fi), i1 = Math.min(frames.length - 1, i0 + 1), a = fi - i0;
    const F0 = frames[i0], F1 = frames[i1];
    const L = (u, v) => u + (v - u) * a;
    let curH = 0, curA = 0, recentGoal = null;
    for (const g of goals) {
      if (t >= g.t) { if (g.side === 0) curH++; else curA++; }
      if (t >= g.t && t < g.t + 2.8) recentGoal = g;
    }
    let netBulgeSide = 0, netBulgeAmt = 0;
    if (recentGoal && t < recentGoal.t + 1.2) {
      const p = (t - recentGoal.t) / 1.2;
      netBulgeSide = Math.sign(dirOf(recentGoal.side, recentGoal.t));
      netBulgeAmt = (1 - p) * Math.sin(p * 26) * 10;
    }
    const players = [];
    for (let k = 0; k < 10; k++) {
      const q0 = F0.ps[k], q1 = F1.ps[k];
      players.push({
        side: k < 5 ? 0 : 1, idx: k % 5, num: JERSEY_NUMS[k % 5],
        x: L(q0[0], q1[0]), y: L(q0[1], q1[1]),
        flip: q0[2] < 0, kickP: q0[3] > 0 ? q0[3] / 0.38 : 0, dive: q0[4],
        isCarrier: Boolean(q0[5]), slide: q0[6], fall: q0[7], cele: q0[8], card: q0[9] > 0, spd: L(q0[10], q1[10])
      });
    }
    // 킥 횟수(사운드용): 이진 탐색
    let lo = 0, hi = kickTimes.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (kickTimes[mid] <= t) lo = mid + 1; else hi = mid; }
    const clockStr = t < 0
      ? `킥오프 ${Math.ceil(-t)}초 전`
      : isHT ? `하프타임 ${Math.ceil(H2_START - t)}초`
        : isFT ? "FT (종료)"
          : isH2 ? `후반 ${Math.min(90, Math.floor(45 + ((t - H2_START) / HALF2_SEC) * 45))}'`
            : `전반 ${Math.min(45, Math.floor((t / HALF1_SEC) * 45))}'`;
    return {
      bx: L(F0.bx, F1.bx), by: L(F0.by, F1.by), bz: L(F0.bz, F1.bz) * 2.3, ballPower: F0.pw,
      players, curH, curA, isHT, isH2, isFT, clockStr,
      netBulgeSide, netBulgeAmt, shake: F0.sh, playKind: t < 0 ? "" : F0.k,
      kickSeq: lo, kickPower: lo > 0 ? kicks[lo - 1].power : 0,
      goalBanner: recentGoal
    };
  }

  const sim = { home, away, hg, ag, goals, events, sample, _frames: frames };
  simCache.set(key, sim);
  if (simCache.size > 16) simCache.delete(simCache.keys().next().value);
  return sim;
}

export { buildSoccerSim };

// ============================================================
// 메인 초기화: initSoccerLeague(ctx, bridge)
// ============================================================
export function initSoccerLeague(ctx, bridge) {
  const { state, map, L } = ctx;
  const sb = () => ctx.getSupabase?.();
  const $ = (id) => document.getElementById(id);
  const M_PER_LAT = 111320;
  const nowSec = () => Date.now() / 1000;
  const fmtMS = (sec) => { sec = Math.max(0, Math.floor(sec)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`; };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // 스프라이트 이미지 프리로드 (캔버스용)
  const imgCache = new Map();
  function getSpriteImg(url) {
    if (imgCache.has(url)) return imgCache.get(url);
    const im = new Image();
    im.src = url;
    imgCache.set(url, im);
    return im;
  }
  SOCCER_CLUBS.forEach((c) => getSpriteImg(c.sprite));

  // ---------- Web Audio 축구 사운드 엔진 (심판 호루라기 · 킥 · 세이브 · 골 함성, v0.247) ----------
  const SoccerAudio = (() => {
    let ac = null;
    const isOn = () => localStorage.getItem("onetoria_myworld_sound") !== "off" && !document.hidden;
    const ctxAudio = () => {
      if (!isOn()) return null;
      try {
        if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
        if (ac.state === "suspended") ac.resume().catch(() => {});
        return ac;
      } catch (_) { return null; }
    };
    function whistleTone(a, t0, dur, vol = 0.14) {
      const o1 = a.createOscillator(), o2 = a.createOscillator(), lfo = a.createOscillator();
      const lfoG = a.createGain(), g = a.createGain();
      o1.type = "sine"; o2.type = "triangle"; lfo.type = "sine";
      o1.frequency.setValueAtTime(2820, t0);
      o2.frequency.setValueAtTime(3090, t0);
      lfo.frequency.setValueAtTime(32, t0);
      lfoG.gain.setValueAtTime(95, t0);
      lfo.connect(lfoG); lfoG.connect(o1.frequency); lfoG.connect(o2.frequency);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.02);
      g.gain.setValueAtTime(vol * 0.9, t0 + Math.max(0.03, dur - 0.04));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o1.connect(g); o2.connect(g); g.connect(a.destination);
      o1.start(t0); o2.start(t0); lfo.start(t0);
      o1.stop(t0 + dur + 0.02); o2.stop(t0 + dur + 0.02); lfo.stop(t0 + dur + 0.02);
    }
    function crowdRoar(a, t0, dur, vol = 0.22) {
      const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.6;
      const src = a.createBufferSource(); src.buffer = buf;
      const bp = a.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.setValueAtTime(750, t0); bp.Q.value = 0.8;
      const g = a.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.18);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(bp); bp.connect(g); g.connect(a.destination);
      src.start(t0); src.stop(t0 + dur + 0.02);
    }
    return {
      whistle(kind = "kickoff") {
        const a = ctxAudio(); if (!a) return;
        const t = a.currentTime + 0.01;
        if (kind === "ft") { whistleTone(a, t, 0.14); whistleTone(a, t + 0.20, 0.14); whistleTone(a, t + 0.42, 0.48, 0.17); }
        else if (kind === "ht") { whistleTone(a, t, 0.16); whistleTone(a, t + 0.24, 0.36); }
        else if (kind === "foul") { whistleTone(a, t, 0.22, 0.12); }
        else { whistleTone(a, t, 0.34, 0.16); }
      },
      kick(power = false) {
        const a = ctxAudio(); if (!a) return;
        const t = a.currentTime + 0.005;
        const o = a.createOscillator(), g = a.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(power ? 175 : 135, t);
        o.frequency.exponentialRampToValueAtTime(42, t + (power ? 0.13 : 0.08));
        g.gain.setValueAtTime(power ? 0.26 : 0.14, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + (power ? 0.14 : 0.09));
        o.connect(g); g.connect(a.destination);
        o.start(t); o.stop(t + 0.16);
      },
      save() {
        const a = ctxAudio(); if (!a) return;
        const t = a.currentTime + 0.01;
        crowdRoar(a, t, 0.65, 0.14);
      },
      // v0.297: 골대 강타 "땡~" + 관중 탄식
      post() {
        const a = ctxAudio(); if (!a) return;
        const t = a.currentTime + 0.005;
        [[1180, 0.16], [1765, 0.09], [2630, 0.05]].forEach(([f, v]) => {
          const o = a.createOscillator(), g = a.createGain();
          o.type = "sine"; o.frequency.setValueAtTime(f, t);
          g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
          o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + 0.95);
        });
        crowdRoar(a, t + 0.08, 1.1, 0.16);
      },
      event(kind) {
        if (kind === "goal") this.goal();
        else if (kind === "whistle") this.whistle("kickoff");
        else if (kind === "ht") this.whistle("ht");
        else if (kind === "ft") this.whistle("ft");
        else if (kind === "foul" || kind === "corner") this.whistle("foul");
        else if (kind === "post") this.post();
        else if (kind === "save") this.save();
      },
      goal() {
        const a = ctxAudio(); if (!a) return;
        const t = a.currentTime + 0.01;
        // 1) 골망 강타 저음 임팩트 붐 (Sub-bass drop)
        const boom = a.createOscillator(), boomG = a.createGain();
        boom.type = "sine";
        boom.frequency.setValueAtTime(165, t);
        boom.frequency.exponentialRampToValueAtTime(36, t + 0.32);
        boomG.gain.setValueAtTime(0.55, t);
        boomG.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
        boom.connect(boomG); boomG.connect(a.destination);
        boom.start(t); boom.stop(t + 0.38);

        // 2) 스타디움 대형 골 혼 (유럽 축구장 에어혼 2연발!)
        const playHorn = (startAt, dur, vol) => {
          const lp = a.createBiquadFilter();
          lp.type = "lowpass"; lp.frequency.setValueAtTime(1450, startAt); lp.Q.value = 1.6;
          const g = a.createGain();
          g.gain.setValueAtTime(0.001, startAt);
          g.gain.linearRampToValueAtTime(vol, startAt + 0.04);
          g.gain.setValueAtTime(vol * 0.92, startAt + Math.max(0.06, dur - 0.12));
          g.gain.exponentialRampToValueAtTime(0.001, startAt + dur);
          lp.connect(g); g.connect(a.destination);
          [233.08, 234.4, 349.23, 466.16].forEach((freq) => {
            const o = a.createOscillator();
            o.type = "sawtooth";
            o.frequency.setValueAtTime(freq, startAt);
            o.connect(lp);
            o.start(startAt); o.stop(startAt + dur + 0.03);
          });
        };
        playHorn(t + 0.03, 0.36, 0.24);
        playHorn(t + 0.44, 0.78, 0.28);

        // 3) 대형 관중석 폭발 함성 (저음 울림 + 고음 환호 2단 레이어)
        crowdRoar(a, t + 0.02, 3.2, 0.42);
        const hiBuf = a.createBuffer(1, Math.floor(a.sampleRate * 2.8), a.sampleRate);
        const hd = hiBuf.getChannelData(0);
        for (let i = 0; i < hd.length; i++) hd[i] = (Math.random() * 2 - 1) * 0.75;
        const hiSrc = a.createBufferSource(); hiSrc.buffer = hiBuf;
        const hiBp = a.createBiquadFilter(); hiBp.type = "bandpass"; hiBp.frequency.setValueAtTime(1450, t); hiBp.Q.value = 0.7;
        const hiG = a.createGain();
        hiG.gain.setValueAtTime(0.001, t + 0.04);
        hiG.gain.linearRampToValueAtTime(0.32, t + 0.22);
        hiG.gain.setValueAtTime(0.28, t + 1.2);
        hiG.gain.exponentialRampToValueAtTime(0.001, t + 2.8);
        hiSrc.connect(hiBp); hiBp.connect(hiG); hiG.connect(a.destination);
        hiSrc.start(t + 0.04); hiSrc.stop(t + 2.85);

        // 4) 심판 골 인정 휘슬 + 승리의 브라스 팡파르
        whistleTone(a, t + 0.08, 0.28, 0.16);
        [
          [523.25, 0.16, 0.24], [659.25, 0.28, 0.24], [783.99, 0.40, 0.28],
          [1046.5, 0.54, 0.45], [783.99, 0.86, 0.22], [1046.5, 1.04, 0.75]
        ].forEach(([freq, off, dur]) => {
          const o = a.createOscillator(), g = a.createGain();
          o.type = "triangle";
          o.frequency.setValueAtTime(freq, t + off);
          g.gain.setValueAtTime(0.001, t + off);
          g.gain.linearRampToValueAtTime(0.20, t + off + 0.025);
          g.gain.exponentialRampToValueAtTime(0.001, t + off + dur);
          o.connect(g); g.connect(a.destination);
          o.start(t + off); o.stop(t + off + dur + 0.03);
        });
      }
    };
  })();

  let cachedState = null;
  let canvasRaf = 0;
  let lastClaimAt = 0;
  let demoState = null; // { stadiumId, startAtSec, matchNo, speed, info } — 시범 경기 미리보기 (v0.237)
  const settledMatches = new Set();
  const soccerAlerted = new Set();
  const participatedMatches = new Set(); // 사커 경기 사운드 참여자(응원자) 전용 가드 (v0.271)

  async function fetchSoccerState(stadiumId, matchNo) {
    const s = sb();
    if (!s) return null;
    try {
      const { data, error } = await s.rpc("myworld_soccer_state", { p_stadium: stadiumId, p_match: matchNo });
      if (error || !data?.ok) return null;
      if (Array.isArray(data.mine) && data.mine.length > 0) {
        participatedMatches.add(`${stadiumId}:${matchNo}`);
      }
      return data;
    } catch (_) {
      return null;
    }
  }

  async function settleAndClaimSoccer(force = false) {
    const s = sb();
    if (!s || !state.authenticated) return;
    if (!force && Date.now() - lastClaimAt < 45000) return;
    lastClaimAt = Date.now();
    try {
      const ns = nowSec();
      const cur = soccerMatchNo(ns);
      const tCur = ns - soccerStartSec(cur);
      const targetMatch = tCur >= MATCH_TOTAL_SEC ? cur : cur - 1;
      for (const st of bridge.getStadiums().filter((x) => x.active)) {
        const k = `${st.id}:${targetMatch}`;
        if (!settledMatches.has(k)) {
          settledMatches.add(k);
          s.rpc("myworld_soccer_settle", { p_stadium: st.id, p_match: targetMatch }).then(null, () => {});
        }
      }
      const { data } = await s.rpc("myworld_soccer_claim");
      if (data?.ok && Number(data.total || 0) > 0) {
        // v0.525: 서버가 골드로 지급 (정산 단위 × 1,000골드)
        const items = data.items || [];
        const g = (x) => Number(x.gold ?? Number(x.amount || 0) * GOLD_PER_UNIT);
        const win = items.filter((i) => i.kind === "win").reduce((a, b) => a + g(b), 0);
        const tax = items.filter((i) => i.kind === "tax").reduce((a, b) => a + g(b), 0);
        if (Number.isFinite(Number(data.goldBalance))) ctx.onGoldSynced?.(Number(data.goldBalance));
        ctx.SFX.enchantOk();
        const parts = [];
        if (win > 0) parts.push(`⚽ 사커 응원 적중 +${win.toLocaleString()}G`);
        if (tax > 0) parts.push(`👑 사커 영주 세금(10%) +${tax.toLocaleString()}G`);
        if (win > 0) ctx.launchEnchantFireworks(`⚽ 사커리그 적중!! +${win.toLocaleString()} 골드`);
        if (parts.length) ctx.showBanner(parts.join(" · "), 6500, "ok");
        ctx.updateHUD();
        ctx.saveLocal();
      }
    } catch (_) {}
  }

  async function placeSoccerBet(st, matchNo, pick, amt, isGoldInput = false) {
    // v0.525: 🪙 골드 응원 (버튼 5만/20만/100만 · 직접 입력은 골드)
    amt = Math.floor(Number(amt || 0));
    if (isGoldInput) amt = Math.floor(amt / GOLD_PER_UNIT);
    if (!amt || amt < 1 || amt > 10000) return ctx.notifyError("🪙 1,000 ~ 10,000,000골드 사이로 응원하세요. (1,000골드 단위)");
    const s = sb();
    if (!s) return ctx.notifyError("로그인이 필요합니다.");
    try { await ctx.flushGpDeltaToDb?.(true); } catch (_) {} // 사냥 등으로 번 골드를 서버에 먼저 반영
    const have = Math.floor(Number(state.gpBalance || 0));
    if (have < amt * GOLD_PER_UNIT) return ctx.notifyError(`골드가 부족합니다 (필요 ${gU(amt)} / 보유 ${have.toLocaleString()}G)`);
    const { data, error } = await s.rpc("myworld_soccer_bet_gold", {
      p_stadium: st.id, p_match: matchNo, p_pick: pick, p_amount: amt
    });
    if (error || !data?.ok) {
      if (Number.isFinite(Number(data?.goldBalance))) ctx.onGoldSynced?.(Number(data.goldBalance));
      return ctx.notifyError(`⚽ 응원 실패: ${data?.error || error?.message || "서버 오류"}`);
    }
    if (Number.isFinite(Number(data.goldBalance))) ctx.onGoldSynced?.(Number(data.goldBalance));
    participatedMatches.add(`${st.id}:${matchNo}`);
    ctx.SFX.coin();
    const pickLabel = ["🏠 홈 승", "🤝 무승부", "✈️ 원정 승"][pick];
    ctx.showBanner(`⚽ [${pickLabel}] 🪙 ${gU(amt)} 응원 완료! 킥오프까지 ${fmtMS(soccerStartSec(matchNo) - nowSec())}`, 4500, "ok");
    ctx.updateHUD();
    ctx.saveLocal();
    bridge.rerenderModal();
  }

  // ---------- 고퀄리티 HiDPI 60fps 브로드캐스트 2D 축구 중계 (v0.253) ----------
  function getClubPlayerUrl(club, pIdx, t, isKicking = false, runSpd = 1) {
    const prefix = (isKicking && club.kickPrefix) ? club.kickPrefix : club.animPrefix;
    if (prefix && club.animFrames) {
      if (!isKicking && runSpd < 0.08) return `${club.animPrefix}000.png`; // 서 있음
      const spd = isKicking ? 15 : 5 + 11 * Math.min(1.2, runSpd); // v0.297: 실제 달리는 속도에 맞춘 발 구름
      const f = Math.floor(Math.max(0, t * spd + pIdx * 1.7)) % club.animFrames;
      return `${prefix}${String(f).padStart(3, "0")}.png`;
    }
    return club.sprite;
  }
  function getClubPlayerImg(club, pIdx, t, isKicking = false, runSpd = 1) {
    const im = getSpriteImg(getClubPlayerUrl(club, pIdx, t, isKicking, runSpd));
    if (im && im.complete && im.naturalWidth > 0) return im;
    return getSpriteImg(club.sprite);
  }

  function startSoccerCanvas(st, matchNo, matchInfo, customStartSec = null, speedMult = 1) {
    cancelAnimationFrame(canvasRaf);
    const cv = $("soccerCanvas");
    if (!cv) return;
    const W = 640, H = 340;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr;
    cv.height = H * dpr;
    const c = cv.getContext("2d");
    const sim = buildSoccerSim(st.id, matchNo, matchInfo);
    const startSec = customStartSec != null ? customStartSec : soccerStartSec(matchNo);

    // 구단 전체 스프라이트 프레임 프리로드 (달리기 + 킥/공격 프레임)
    [matchInfo.home, matchInfo.away].forEach((cl) => {
      if (cl.animPrefix && cl.animFrames) {
        for (let f = 0; f < cl.animFrames; f++) getSpriteImg(`${cl.animPrefix}${String(f).padStart(3, "0")}.png`);
      }
      if (cl.kickPrefix && cl.animFrames) {
        for (let f = 0; f < cl.animFrames; f++) getSpriteImg(`${cl.kickPrefix}${String(f).padStart(3, "0")}.png`);
      }
    });

    // 관중석 관중 도트 160명 생성 (상단 2줄 + 하단 1줄)
    const crowd = [];
    for (let i = 0; i < 160; i++) {
      const top = i < 110;
      const row = top ? (i % 2) : 0;
      crowd.push({
        x: 16 + ((i * 37) % (W - 32)),
        y: top ? (8 + row * 9) : (H - 9),
        col: i % 5 === 0 ? matchInfo.home.color : i % 5 === 1 ? matchInfo.away.color : ["#fde047", "#e2e8f0", "#38bdf8"][i % 3],
        ph: i * 0.7
      });
    }

    const ballTrail = [];
    const particles = [];
    const confetti = [];
    let lastEvCount = -1;
    let lastGoalKey = "";
    let ballAngle = 0;
    let prevBx = 0, prevBy = 0;

    function spawnConfetti(cx, cy) {
      const cols = ["#fde047", "#f43f5e", "#38bdf8", "#4ade80", "#ffffff", "#f97316", "#a855f7"];
      for (let i = 0; i < 64; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.6 + Math.random() * 5.2;
        confetti.push({
          x: cx, y: cy,
          vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 2.2,
          w: 4 + Math.random() * 4, h: 3 + Math.random() * 3,
          rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.35,
          col: cols[i % cols.length], life: 1.0
        });
      }
    }

    const draw = () => {
      if (!$("relayModal")?.classList.contains("open") || !$("soccerCanvas")) {
        cancelAnimationFrame(canvasRaf);
        return;
      }
      const curSpd = (customStartSec != null && demoState) ? (demoState.speed || 1) : speedMult;
      const t = (nowSec() - startSec) * curSpd;
      const snap = sim.sample(t);

      c.save();
      c.scale(dpr, dpr);

      // 카메라 마이크로 셰이크 (골·세이브 순간)
      if (snap.shake > 0.1) {
        c.translate((Math.random() - 0.5) * snap.shake * 2, (Math.random() - 0.5) * snap.shake * 2);
      }

      // 1) 스타디움 야간 관중석 배경 & 관중 물결
      c.fillStyle = "#0f172a";
      c.fillRect(0, 0, W, H);
      c.fillStyle = "#1e293b";
      c.fillRect(0, 0, W, 24);
      c.fillRect(0, H - 16, W, 16);
      const cheerSpeed = snap.goalBanner ? 18 : 5;
      crowd.forEach((cr) => {
        const jump = Math.abs(Math.sin(t * cheerSpeed + cr.ph)) * (snap.goalBanner ? 3.5 : 1.3);
        c.fillStyle = cr.col;
        c.beginPath();
        c.arc(cr.x, cr.y - jump, 2.3, 0, Math.PI * 2);
        c.fill();
      });
      // 관중석 카메라 플래시
      if (snap.goalBanner || snap.ballPower > 0.5 || Math.sin(t * 9) > 0.92) {
        for (let k = 0; k < (snap.goalBanner ? 8 : 2); k++) {
          const fx = ((Math.floor(t * 17 + k * 97) * 53) % (W - 24)) + 12;
          const fy = k % 2 === 0 ? 10 : H - 9;
          c.fillStyle = "rgba(255,255,255,0.9)";
          c.beginPath(); c.arc(fx, fy, 3.2, 0, Math.PI * 2); c.fill();
        }
      }

      // 2) 상단 LED 전광판 광고 보드 (스크롤)
      const ledY = 24, ledH = 13;
      const ledGrad = c.createLinearGradient(0, ledY, W, ledY);
      ledGrad.addColorStop(0, "#1e1b4b");
      ledGrad.addColorStop(0.5, "#1d4ed8");
      ledGrad.addColorStop(1, "#1e1b4b");
      c.fillStyle = ledGrad;
      c.fillRect(28, ledY, W - 56, ledH);
      c.save();
      c.beginPath(); c.rect(28, ledY, W - 56, ledH); c.clip();
      c.fillStyle = "#fef08a";
      c.font = "900 9px sans-serif";
      c.textAlign = "left";
      c.textBaseline = "middle";
      const ledTxt = `★ ONETORIA SOCCER LEAGUE ★ ${matchInfo.home.emoji} ${matchInfo.home.name} vs ${matchInfo.away.emoji} ${matchInfo.away.name} ★ 🪙 ZERO-SUM LIVE ★   `;
      const ledOff = -((t * 42) % 360);
      c.fillText(ledTxt + ledTxt, 28 + ledOff, ledY + ledH / 2);
      c.restore();

      // 3) 고퀄리티 줄무늬 잔디 구장
      const padX = 34, padY = 42, pw = W - padX * 2, ph = H - padY - 22;
      const pCy = padY + ph / 2;
      // v0.297: 골 순간 TV 카메라 줌인 (골문 쪽으로 1.3초 클로즈업)
      let camZ = 1, camX = W / 2, camY = pCy;
      if (snap.goalBanner) {
        const gt = t - snap.goalBanner.t;
        const k = gt < 0.25 ? gt / 0.25 : gt < 1.3 ? 1 : Math.max(0, 1 - (gt - 1.3) / 0.6);
        camZ = 1 + 0.28 * k;
        const gx = snap.netBulgeSide > 0 ? W - padX : snap.netBulgeSide < 0 ? padX : W / 2;
        camX = W / 2 + (gx - W / 2) * 0.55 * k;
        const half = W / (2 * camZ);
        camX = Math.max(half, Math.min(W - half, camX)); // 화면 밖(검은 여백)이 보이지 않게
      }
      c.save();
      c.translate(W / 2, camY); c.scale(camZ, camZ); c.translate(-camX, -camY);
      c.fillStyle = "#14532d";
      c.fillRect(padX - 16, padY - 4, pw + 32, ph + 8);
      const stripes = 12;
      for (let i = 0; i < stripes; i++) {
        c.fillStyle = i % 2 === 0 ? "#16a34a" : "#15803d";
        c.fillRect(padX + i * (pw / stripes), padY, pw / stripes + 0.5, ph);
      }

      // 4) 피치 라인 · 페널티 아크 · 코너 아크 · 센터 서클
      c.strokeStyle = "rgba(255,255,255,0.92)";
      c.lineWidth = 2;
      c.strokeRect(padX, padY, pw, ph);
      c.beginPath(); c.moveTo(W / 2, padY); c.lineTo(W / 2, padY + ph); c.stroke();
      c.beginPath(); c.arc(W / 2, pCy, 38, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(W / 2, pCy, 3.2, 0, Math.PI * 2); c.fillStyle = "#fff"; c.fill();
      // 좌/우 페널티 박스 · 골 에어리어 · 페널티 스폿 · 페널티 아크
      c.strokeRect(padX, pCy - 72, 74, 144);
      c.strokeRect(W - padX - 74, pCy - 72, 74, 144);
      c.strokeRect(padX, pCy - 34, 26, 68);
      c.strokeRect(W - padX - 26, pCy - 34, 26, 68);
      c.beginPath(); c.arc(padX + 52, pCy, 2.5, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(W - padX - 52, pCy, 2.5, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(padX + 52, pCy, 28, -0.68, 0.68); c.stroke();
      c.beginPath(); c.arc(W - padX - 52, pCy, 28, Math.PI - 0.68, Math.PI + 0.68); c.stroke();
      // 코너 아크 4개
      const crR = 9;
      c.beginPath(); c.arc(padX, padY, crR, 0, Math.PI / 2); c.stroke();
      c.beginPath(); c.arc(W - padX, padY, crR, Math.PI / 2, Math.PI); c.stroke();
      c.beginPath(); c.arc(padX, padY + ph, crR, -Math.PI / 2, 0); c.stroke();
      c.beginPath(); c.arc(W - padX, padY + ph, crR, Math.PI, Math.PI * 1.5); c.stroke();

      // 5) 3D 입체 골대 & 출렁이는 그물망
      const drawGoal = (isRight) => {
        const gx = isRight ? W - padX : padX;
        const dir = isRight ? 1 : -1;
        const bulge = (snap.netBulgeSide === dir) ? snap.netBulgeAmt : 0;
        const depth = 16 + Math.abs(bulge);
        const topY = pCy - 28, botY = pCy + 28;
        c.fillStyle = "rgba(241,245,249,0.18)";
        c.beginPath();
        c.moveTo(gx, topY);
        c.quadraticCurveTo(gx + dir * (depth + bulge * 0.4), pCy, gx, botY);
        c.lineTo(gx + dir * depth, botY - 4);
        c.lineTo(gx + dir * depth, topY + 4);
        c.closePath();
        c.fill();
        // 그물 격자선
        c.strokeStyle = "rgba(255,255,255,0.42)";
        c.lineWidth = 1;
        for (let gy = topY + 6; gy < botY; gy += 7) {
          c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx + dir * depth, gy); c.stroke();
        }
        for (let d = 4; d <= depth; d += 4) {
          c.beginPath(); c.moveTo(gx + dir * d, topY + 2); c.lineTo(gx + dir * d, botY - 2); c.stroke();
        }
        // 골포스트 프레임
        c.strokeStyle = "#ffffff";
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(gx, topY); c.lineTo(gx + dir * depth, topY + 3);
        c.lineTo(gx + dir * depth, botY - 3); c.lineTo(gx, botY);
        c.stroke();
      };
      drawGoal(false);
      drawGoal(true);

      const toPx = (nx, ny) => [padX + ((nx + 1) / 2) * pw, padY + ((ny + 1) / 2) * ph];

      // 6) 스프린트 잔디 먼지 & 킥 임팩트 파티클
      const [bx, by] = toPx(snap.bx, snap.by);
      if (!snap.isHT && !snap.isFT && t >= 0) {
        ballTrail.push({ x: bx, y: by - snap.bz, power: snap.ballPower });
        if (ballTrail.length > 14) ballTrail.shift();
      } else {
        ballTrail.length = 0;
      }

      // 공 궤적 트레일 (패스=시안 화이트, 파워슛=황금/화염 혜성!)
      for (let i = 1; i < ballTrail.length; i++) {
        const a = ballTrail[i - 1], b = ballTrail[i];
        const ratio = i / ballTrail.length;
        c.strokeStyle = b.power > 0.5
          ? `rgba(251, 146, 60, ${ratio * 0.85})`
          : `rgba(224, 242, 254, ${ratio * 0.55})`;
        c.lineWidth = b.power > 0.5 ? ratio * 9 : ratio * 4;
        c.lineCap = "round";
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
      }

      // 7) 5v5 캐릭터 스프라이트 렌더 (Y정렬 원근감 · 달리기/킥 모션 · 잔디 먼지)
      const sortedPlayers = snap.players.slice().sort((a, b) => a.y - b.y);
      sortedPlayers.forEach((p) => {
        const [px, py0] = toPx(p.x, p.y);
        const club = p.side === 0 ? matchInfo.home : matchInfo.away;
        const isKick = p.kickP > 0.05;
        const runSpd = p.spd ?? 1;
        const img = getClubPlayerImg(club, p.idx, t, isKick, runSpd);
        const moving = t >= 0 && runSpd > 0.08;
        const bob = moving ? Math.abs(Math.sin(t * (6 + 9 * runSpd) + p.idx * 1.9)) * 3.8 * Math.min(1, runSpd * 1.3) : 0;
        // 세리머니 점프 · 슬라이딩/넘어짐은 몸을 낮춤
        const jump = p.cele > 0 ? Math.abs(Math.sin(t * 9 + p.idx)) * 11 : 0;
        const py = py0 + (p.slide > 0 || p.fall > 0 ? 6 : 0);

        // 스프린트 잔디 먼지 파티클 (볼 소유자·돌파 선수)
        if (moving && (p.isCarrier || isKick) && Math.random() < (isKick ? 0.55 : 0.25)) {
          particles.push({
            x: px + (p.flip ? 8 : -8), y: py + 11,
            vx: (p.flip ? 1 : -1) * (0.6 + Math.random() * 1.2), vy: -0.4 - Math.random() * 0.8,
            r: isKick ? 3.2 : 2.2, col: isKick ? "#fef08a" : "rgba(220,252,231,0.7)", life: 1
          });
        }

        // 킥 충격파 링
        if (p.kickP > 0.1) {
          c.strokeStyle = `rgba(254, 240, 138, ${p.kickP * 0.9})`;
          c.lineWidth = 2.8;
          c.beginPath(); c.arc(px, py + 4, (1 - p.kickP) * 30 + 9, 0, Math.PI * 2); c.stroke();
        }

        // 발밑 접지 그림자 & FIFA 스타일 평면 발밑 링 (볼 소유자는 펄스 황금 링!)
        c.beginPath();
        c.ellipse(px, py + 15, 11.5, 4.2, 0, 0, Math.PI * 2);
        c.fillStyle = "rgba(0,0,0,0.48)";
        c.fill();
        c.beginPath();
        const ringPulse = p.isCarrier ? (1 + Math.sin(t * 10) * 0.1) : 1;
        c.ellipse(px, py + 14.5, 12.5 * ringPulse, 4.8 * ringPulse, 0, 0, Math.PI * 2);
        c.strokeStyle = p.isCarrier ? "#fde047" : club.color;
        c.lineWidth = p.isCarrier ? 2.6 : 1.8;
        c.stroke();

        // 캐릭터 스프라이트 (발밑 링 위에 생동감 있게 서 있는 자세 · 46x46)
        if (img && img.complete && img.naturalWidth > 0) {
          c.save();
          c.translate(px, py - bob - jump);
          if (p.dive) c.rotate(p.dive * 0.9); // GK 다이빙
          else if (p.fall > 0) c.rotate((p.flip ? -1 : 1) * 1.35 * Math.min(1, p.fall * 2)); // 넘어짐
          else if (p.slide > 0) c.rotate((p.flip ? 1 : -1) * 0.95); // 슬라이딩 태클·무릎 슬라이딩
          if (p.flip) c.scale(-1, 1);
          const sc = isKick ? (1 + p.kickP * 0.18) : 1;
          c.scale(sc, sc);
          c.shadowColor = "rgba(0,0,0,0.45)";
          c.shadowBlur = 4;
          c.drawImage(img, -23, -32, 46, 46);
          c.restore();
        } else {
          c.beginPath();
          c.arc(px, py - bob, 11, 0, Math.PI * 2);
          c.fillStyle = club.color;
          c.fill();
        }

        // 등번호 배지
        c.fillStyle = p.idx === 0 ? "#fde047" : club.bg;
        c.strokeStyle = "#fff";
        c.lineWidth = 1;
        c.beginPath();
        c.roundRect(px - 10, py - 36 - bob, 20, 11, 4);
        c.fill();
        c.stroke();
        c.fillStyle = p.idx === 0 ? "#111" : "#fff";
        c.font = "900 8px sans-serif";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(p.idx === 0 ? "GK" : String(p.num), px, py - 30.5 - bob);
        // 옐로카드
        if (p.card) {
          c.fillStyle = "#facc15"; c.strokeStyle = "#111"; c.lineWidth = 1;
          c.save(); c.translate(px + 12, py - 44 - bob); c.rotate(0.2);
          c.fillRect(-4, -6, 8, 12); c.strokeRect(-4, -6, 8, 12); c.restore();
        }
      });

      // 잔디 먼지·스파크 파티클 렌더
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx; pt.y += pt.vy; pt.life -= 0.055;
        if (pt.life <= 0) { particles.splice(i, 1); continue; }
        c.save();
        c.globalAlpha = Math.max(0, pt.life);
        c.fillStyle = pt.col;
        c.beginPath(); c.arc(pt.x, pt.y, pt.r * pt.life, 0, Math.PI * 2); c.fill();
        c.restore();
      }

      // 8) 회전하는 벡터 축구공 (그림자 + 오각형 패턴)
      const bdx = bx - prevBx, bdy = by - prevBy;
      ballAngle += Math.hypot(bdx, bdy) * 0.14;
      prevBx = bx; prevBy = by;

      const ballY = by - snap.bz;
      const shScale = Math.max(0.45, 1 - snap.bz / 28);
      c.beginPath();
      c.ellipse(bx, by + 7, 6.5 * shScale, 3 * shScale, 0, 0, Math.PI * 2);
      c.fillStyle = "rgba(0,0,0,0.48)";
      c.fill();

      c.save();
      c.translate(bx, ballY);
      if (snap.ballPower > 0.5) {
        c.shadowColor = "#f97316";
        c.shadowBlur = 14;
      }
      c.beginPath(); c.arc(0, 0, 6.5, 0, Math.PI * 2);
      c.fillStyle = "#ffffff"; c.fill();
      c.strokeStyle = "#0f172a"; c.lineWidth = 1.2; c.stroke();
      c.rotate(ballAngle);
      c.fillStyle = "#0f172a";
      for (let k = 0; k < 5; k++) {
        const a = (k * Math.PI * 2) / 5;
        c.beginPath(); c.arc(Math.cos(a) * 3.5, Math.sin(a) * 3.5, 1.4, 0, Math.PI * 2); c.fill();
      }
      c.beginPath(); c.arc(0, 0, 1.8, 0, Math.PI * 2); c.fill();
      c.restore();

      c.restore(); // v0.297 카메라 끝 (조명·HUD는 화면 고정)

      // 9) 4코너 야간 조명탑 볼류메트릭 빛줄기
      [[0, 0], [W, 0], [0, H], [W, H]].forEach(([lx, ly]) => {
        const g = c.createRadialGradient(lx, ly, 4, lx, ly, 165);
        g.addColorStop(0, "rgba(254, 249, 195, 0.22)");
        g.addColorStop(1, "rgba(254, 249, 195, 0)");
        c.fillStyle = g;
        c.fillRect(0, 0, W, H);
      });

      // 10) 골 폭죽 컨페티 업데이트 & 렌더
      if (snap.goalBanner) {
        const gk = `${snap.goalBanner.t.toFixed(2)}`;
        if (gk !== lastGoalKey) {
          lastGoalKey = gk;
          spawnConfetti(W / 2 + (bx - camX) * camZ, camY + (by - camY) * camZ);
        }
      }
      for (let i = confetti.length - 1; i >= 0; i--) {
        const cf = confetti[i];
        cf.x += cf.vx; cf.y += cf.vy; cf.vy += 0.08; cf.rot += cf.vr; cf.life -= 0.014;
        if (cf.life <= 0) { confetti.splice(i, 1); continue; }
        c.save();
        c.globalAlpha = Math.max(0, cf.life);
        c.translate(cf.x, cf.y);
        c.rotate(cf.rot);
        c.fillStyle = cf.col;
        c.fillRect(-cf.w / 2, -cf.h / 2, cf.w, cf.h);
        c.restore();
      }

      // 11) TV 브로드캐스트 좌상단 스코어버그 HUD
      c.fillStyle = "rgba(15,23,42,0.88)";
      c.strokeStyle = "rgba(56,189,248,0.65)";
      c.lineWidth = 1.2;
      c.beginPath(); c.roundRect(12, 44, 212, 24, 6); c.fill(); c.stroke();
      c.font = "900 11px sans-serif";
      c.textAlign = "left";
      c.textBaseline = "middle";
      c.fillStyle = "#f8fafc";
      c.fillText(`${matchInfo.home.emoji}${matchInfo.home.short}`, 18, 56);
      c.fillStyle = "#fde047";
      c.textAlign = "center";
      c.fillText(`${snap.curH} - ${snap.curA}`, 108, 56);
      c.fillStyle = "#f8fafc";
      c.textAlign = "right";
      c.fillText(`${matchInfo.away.short}${matchInfo.away.emoji}`, 174, 56);
      c.fillStyle = "#4ade80";
      c.font = "900 10px sans-serif";
      c.fillText(snap.clockStr.replace("전반 ", "1H ").replace("후반 ", "2H ").replace("하프타임 ", "HT "), 218, 56);

      // 11-B) 왼쪽 / 오른쪽 진영 HOME · AWAY 팀명 배지 (후반전 진영 자동 교체, v0.247)
      const leftClub = snap.isH2 ? matchInfo.away : matchInfo.home;
      const rightClub = snap.isH2 ? matchInfo.home : matchInfo.away;
      const leftRole = snap.isH2 ? "✈️ AWAY" : "🏠 HOME";
      const rightRole = snap.isH2 ? "🏠 HOME" : "✈️ AWAY";
      c.save();
      c.font = "900 10px sans-serif";
      c.textBaseline = "middle";
      // 왼쪽 진영 배지
      c.fillStyle = "rgba(15,23,42,0.82)";
      c.strokeStyle = leftClub.color;
      c.lineWidth = 1.6;
      c.beginPath(); c.roundRect(padX + 6, padY + ph - 24, 134, 19, 6); c.fill(); c.stroke();
      c.fillStyle = "#fef08a";
      c.textAlign = "left";
      c.fillText(`${leftRole} · ${leftClub.emoji}${leftClub.short}`, padX + 12, padY + ph - 14.5);
      // 오른쪽 진영 배지
      c.fillStyle = "rgba(15,23,42,0.82)";
      c.strokeStyle = rightClub.color;
      c.beginPath(); c.roundRect(W - padX - 140, padY + ph - 24, 134, 19, 6); c.fill(); c.stroke();
      c.fillStyle = "#fef08a";
      c.textAlign = "right";
      c.fillText(`${rightClub.emoji}${rightClub.short} · ${rightRole}`, W - padX - 12, padY + ph - 14.5);
      c.restore();

      // 12) 골 / 하프타임 TV 중계 배너
      if (snap.goalBanner) {
        const gClub = snap.goalBanner.side === 0 ? matchInfo.home : matchInfo.away;
        c.fillStyle = "rgba(15,23,42,0.88)";
        c.strokeStyle = "#fde047";
        c.lineWidth = 2.5;
        c.beginPath(); c.roundRect(W / 2 - 165, H - 82, 330, 56, 12); c.fill(); c.stroke();
        c.fillStyle = "#fde047";
        c.font = "900 22px sans-serif";
        c.textAlign = "center";
        c.fillText("⚽ GOOOAL!!", W / 2, H - 62);
        c.fillStyle = "#fff";
        c.font = "800 13px sans-serif";
        c.fillText(`${gClub.emoji} ${snap.goalBanner.scorer} · 스코어 ${snap.curH} : ${snap.curA}`, W / 2, H - 39);
      } else if (snap.isHT) {
        c.fillStyle = "rgba(15,23,42,0.82)";
        c.strokeStyle = "#38bdf8";
        c.lineWidth = 2;
        c.beginPath(); c.roundRect(W / 2 - 135, pCy - 24, 270, 48, 12); c.fill(); c.stroke();
        c.fillStyle = "#fde047";
        c.font = "900 15px sans-serif";
        c.textAlign = "center";
        c.fillText(`⏸️ 하프타임 휴식 (${snap.clockStr})`, W / 2, pCy - 4);
        c.fillStyle = "#cbd5e1";
        c.font = "700 11px sans-serif";
        c.fillText("후반전에는 양 팀이 진영을 바꿉니다", W / 2, pCy + 13);
      }

      c.restore();

      const sbEl = $("soccerScoreTxt");
      if (sbEl) sbEl.textContent = `${snap.curH} : ${snap.curA}`;
      const clkEl = $("soccerClockTxt");
      if (clkEl) clkEl.textContent = snap.clockStr;

      // 해설 업데이트
      const evs = sim.events.filter((e) => e.t <= t);
      if (evs.length !== lastEvCount) {
        lastEvCount = evs.length;
        const comm = $("soccerComm");
        if (comm) {
          comm.innerHTML = evs.slice(-5).reverse().map((e) =>
            `<div class="sc-${e.kind}">${e.text}</div>`
          ).join("");
        }
        const last = evs[evs.length - 1];
        const canHearSoccer = Boolean(bridge.isNearStadiumForAudio?.(st));
        if (canHearSoccer && draw._evInit) SoccerAudio.event(last?.kind);
        draw._evInit = true;
      }
      if (snap.kickSeq !== draw._lastKick) {
        const first = draw._lastKick == null;
        draw._lastKick = snap.kickSeq;
        if (!first && Boolean(bridge.isNearStadiumForAudio?.(st))) SoccerAudio.kick(snap.kickPower > 0.5);
      }
      canvasRaf = requestAnimationFrame(draw);
    };
    canvasRaf = requestAnimationFrame(draw);
  }

  // ---------- 사커 모달 HTML 렌더 ----------
  async function renderSoccerModal(st, body, tabBarHtml) {
    cancelAnimationFrame(canvasRaf);
    const ns = nowSec();
    const cur = soccerMatchNo(ns);
    const nxt = soccerNextMatchNo(ns);
    const tCur = ns - soccerStartSec(cur);
    const isLive = st.active && tCur >= 0 && tCur < MATCH_TOTAL_SEC + 8;
    const showMatch = isLive ? cur : nxt;
    const closeIn = soccerStartSec(nxt) - BET_CLOSE_BEFORE - ns;
    const canBet = st.active && !isLive && closeIn > 0;

    const data = await fetchSoccerState(st.id, showMatch);
    cachedState = data;
    const teamsList = data?.teams || SOCCER_CLUBS.map((c) => ({ team_id: c.id, name: c.name, emoji: c.emoji, base_rating: c.rating, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0 }));
    const teamsMap = Object.fromEntries(teamsList.map((t) => [t.team_id, t]));
    const info = computeSoccerMatch(st.id, showMatch, teamsMap, data?.fixture);
    const pools = data?.pools || [{ pick: 0, pool: 0 }, { pick: 1, pool: 0 }, { pick: 2, pool: 0 }];
    const totalPool = pools.reduce((a, p) => a + Number(p.pool || 0), 0);
    const jackpot = Number(data?.stadium?.soccer_jackpot ?? st.soccer_jackpot ?? 0);
    // 이어달리기와 동일한 제로섬 + 시스템 자금풀 균등 시드(3분할) 공식 (v0.250)
    const seed = Math.floor(jackpot / 3);
    const prize = Math.floor(totalPool * 0.9) + seed * 3;
    const mine = data?.mine || [];
    const hist = data?.history || [];
    const stones = Math.floor(state.player?.consumables?.magicStone || 0);

    const homeRec = teamsMap[info.home.id] || { wins: 0, draws: 0, losses: 0 };
    const awayRec = teamsMap[info.away.id] || { wins: 0, draws: 0, losses: 0 };

    const pickCards = [
      { pick: 0, title: `🏠 ${info.home.short} 승`, sub: "홈 어드밴티지", color: info.home.color, prob: info.pHome, fair: info.fairOdds[0] },
      { pick: 1, title: "🤝 무승부",               sub: "승부 무승부",   color: "#f59e0b",        prob: info.pDraw, fair: info.fairOdds[1] },
      { pick: 2, title: `✈️ ${info.away.short} 승`, sub: "원정 승리",     color: info.away.color, prob: info.pAway, fair: info.fairOdds[2] }
    ].map((o) => {
      const pAmt = Number(pools[o.pick]?.pool || 0);
      const myAmt = mine.filter((m) => m.pick === o.pick).reduce((a, b) => a + Number(b.amount || 0), 0);
      const liveOdds = (pAmt + seed) > 0 && prize > 0 ? (prize / (pAmt + seed)) : null;
      const isHigh = (liveOdds ?? o.fair) >= 5.0;
      const sharePct = (totalPool + seed * 3) > 0 ? Math.max(3, Math.round(((pAmt + seed) / (totalPool + seed * 3)) * 100)) : Math.round(o.prob * 100);
      return `
        <div class="soccer-pick-card${isHigh ? " sp-high" : ""}" style="--sc:${o.color}">
          <div class="sp-head">
            <span class="sp-title">${o.title}</span>
            <span class="sp-odds${isHigh ? " high" : ""}">${liveOdds ? `×${liveOdds.toFixed(2)}` : `배당 대기`}${isHigh ? " 🔥" : ""}</span>
          </div>
          <div class="odds-share-bar"><i style="width:${sharePct}%"></i></div>
          <div class="odds-stat-pills">
            <span>승률 ${Math.round(o.prob * 100)}%</span>
            <span>유저 🪙${gU(pAmt)}</span>
            ${seed > 0 ? `<span style="color:#93c5fd;">+🏦${seed.toLocaleString()}</span>` : ""}
            ${myAmt ? `<span class="osp-me">내 응원 🪙${gU(myAmt)}</span>` : ""}
          </div>
          ${canBet ? `<div class="rt-cheer-bar">
            <button class="m-mini soccer-bet-btn" data-pick="${o.pick}" data-amt="50" type="button">🪙5만</button>
            <button class="m-mini soccer-bet-btn" data-pick="${o.pick}" data-amt="200" type="button">🪙20만</button>
            <button class="m-mini soccer-bet-btn" data-pick="${o.pick}" data-amt="1000" type="button">🪙100만</button>
            <input type="number" class="rt-custom-amt" data-samt="${o.pick}" min="1000" max="10000000" step="1000" value="100000" aria-label="골드 직접 입력" />
            <button class="m-mini soccer-bet-btn" data-pick="${o.pick}" data-amt="custom" type="button">응원</button>
          </div>` : ""}
        </div>`;
    }).join("");

    const standingsHtml = teamsList.map((t, idx) => {
      const pts = (t.wins || 0) * 3 + (t.draws || 0);
      const gd = (t.gf || 0) - (t.ga || 0);
      const isPlay = t.team_id === info.home.id || t.team_id === info.away.id;
      return `<tr${isPlay ? ' class="sc-playing"' : ""}><td>${idx + 1}</td><td>${t.emoji} ${esc(t.name)}</td><td>${t.wins}승 ${t.draws}무 ${t.losses}패</td><td>${gd >= 0 ? `+${gd}` : gd}</td><td><b>${pts}</b></td></tr>`;
    }).join("");

    const isAdminUser = Boolean(state.isAdmin);
    const isDemo = Boolean(isAdminUser && demoState && demoState.stadiumId === st.id && !isLive);
    const showCanvas = isLive || isDemo;

    const relayJackpot = Number(st.jackpot || 0);
    const combinedJackpot = relayJackpot + jackpot;
    const soccerHistRows = hist.map((h) => {
      const hc = CLUB_MAP[h.home_team], ac = CLUB_MAP[h.away_team];
      const resBadge = h.outcome === 0
        ? `<span class="ht-home">🏠 홈 승</span>`
        : h.outcome === 1
          ? `<span class="ht-draw">🤝 무승부</span>`
          : `<span class="ht-away">✈️ 원정 승</span>`;
      const winCnt = Number(h.winners_count || 0);
      const poolAmt = Number(h.total_pool || 0);
      return `<tr>
        <td>#${Number(h.match_no) % 10000}</td>
        <td>${hc?.emoji || ""}${esc(hc?.short || h.home_team)} vs ${ac?.emoji || ""}${esc(ac?.short || h.away_team)}</td>
        <td><b>${h.home_goals} : ${h.away_goals}</b></td>
        <td>${resBadge}</td>
        <td>🪙${gU(poolAmt)}<br><small>${winCnt > 0 ? `<span class="ht-ok">${winCnt}명 적중</span>` : `<span class="ht-carry">이월</span>`}</small></td>
      </tr>`;
    }).join("");

    body.innerHTML = `
      ${tabBarHtml}
      <div class="relay-top">
        <div><strong>⚽ 마이월드 사커리그</strong><br><small>${esc(st.name)} · 매 1시간 정각 킥오프 · 전반 1분 / 휴식 15초 / 후반 1분 · 영주 세금 10%</small></div>
        <div class="relay-jack">💰 통합 이월 풀<br><b>🪙${gU(combinedJackpot)}</b><small style="display:block;font-size:10px;color:#fde68a;margin-top:1px;">🏃${gU(relayJackpot)} + ⚽${gU(jackpot)}</small></div>
      </div>

      <div class="soccer-matchup-box">
        <div class="sm-team">
          <img src="${info.home.sprite}" alt="${esc(info.home.name)}" />
          <div class="sm-badge" style="background:${info.home.color};">🏠 HOME</div>
          <strong>${info.home.emoji} ${esc(info.home.name)}</strong>
          <small>${homeRec.wins}승 ${homeRec.draws}무 ${homeRec.losses}패</small>
        </div>
        <div class="sm-center">
          <div class="sm-tag">${isLive ? "🔴 LIVE 생중계" : isDemo ? "🎬 시범 경기 미리보기" : `제 ${showMatch % 10000}라운드`}</div>
          <div class="sm-score" id="soccerScoreTxt">${showCanvas ? "0 : 0" : "VS"}</div>
          <div class="sm-clock" id="soccerClockTxt">${showCanvas ? "진행 중" : `킥오프까지 ${fmtMS(soccerStartSec(nxt) - ns)}`}</div>
        </div>
        <div class="sm-team">
          <img src="${info.away.sprite}" alt="${esc(info.away.name)}" />
          <div class="sm-badge" style="background:${info.away.color};">✈️ AWAY</div>
          <strong>${info.away.emoji} ${esc(info.away.name)}</strong>
          <small>${awayRec.wins}승 ${awayRec.draws}무 ${awayRec.losses}패</small>
        </div>
      </div>

      ${showCanvas ? `
        ${isDemo ? `<div style="display:flex;gap:6px;margin-bottom:6px;flex-wrap:wrap;">
          <button class="m-mini" id="soccerDemoSpeedBtn" type="button" style="flex:1;background:#0284c7;color:#fff;">⏩ 배속 전환 (현재 ${demoState.speed || 1}×)</button>
          <button class="m-mini" id="soccerDemoMapBtn" type="button" style="flex:1;background:#16a34a;color:#fff;">🗺️ 지도 잔디에서 보기</button>
          <button class="m-mini" id="soccerDemoStopBtn" type="button" style="background:#dc2626;color:#fff;">⏹️ 종료</button>
        </div>` : ""}
        <canvas id="soccerCanvas" width="640" height="340"></canvas>
        <div id="soccerComm" class="relay-comm"></div>
      ` : isAdminUser ? `
        <div style="display:flex;gap:6px;margin-bottom:8px;">
          <button class="m-btn gold" id="soccerDemoStartBtn" type="button" style="flex:1;margin:0;">🎬 [관리자] 축구 애니메이션 미리보기 (시범 경기)</button>
        </div>
      ` : ""}
      ${!isLive ? `
        <div class="soccer-summary-bar">
          <div class="ss-cell"><small>${canBet ? "⏰ 응원 마감" : "🔒 상태"}</small><b id="soccerCloseIn" style="color:${canBet ? "#fde047" : "#fca5a5"};">${canBet ? fmtMS(closeIn) : "마감"}</b></div>
          <div class="ss-cell"><small>🪙 총 풀 (${data?.bettors || 0}명)</small><b>🪙${gU(totalPool)}</b></div>
          <div class="ss-cell"><small>🏆 우승 상금 · 보유🪙${Math.floor(Number(state.gpBalance || 0)).toLocaleString()}G</small><b style="color:#6ee7b7;">🪙${gU(prize)}</b></div>
        </div>
      ` : ""}

      <div class="soccer-picks">${pickCards}</div>

      <div class="info-box">
        <strong>🏆 마이월드 사커리그 순위표</strong>
        <table class="soccer-table">
          <thead><tr><th>#</th><th>구단</th><th>전적</th><th>득실</th><th>승점</th></tr></thead>
          <tbody>${standingsHtml}</tbody>
        </table>
      </div>

      ${hist.length ? `<div class="info-box"><strong>📊 최근 사커리그 경기 결과</strong><table class="hist-table"><thead><tr><th>라운드</th><th>매치업</th><th>스코어</th><th>결과</th><th>풀 / 적중</th></tr></thead><tbody>${soccerHistRows}</tbody></table></div>` : `<div class="info-box" style="text-align:center;font-size:11.5px;color:#94a3b8;">아직 종료된 사커리그 경기 기록이 없습니다. 매시 정각 킥오프 후 표에 기록됩니다!</div>`}
    `;

    const demoStartBtn = $("soccerDemoStartBtn");
    if (demoStartBtn) {
      demoStartBtn.onclick = () => {
        // 시범 경기는 박진감 있게 최소 2:1 이상 골이 나오도록 시뮬레이션
        const demoInfo = { ...info, hg: Math.max(2, info.hg || 2), ag: Math.max(1, info.ag || 1) };
        demoState = { stadiumId: st.id, startAtSec: nowSec(), matchNo: showMatch + 99999, speed: 1, info: demoInfo };
        bridge.rerenderModal();
      };
    }
    const demoSpdBtn = $("soccerDemoSpeedBtn");
    if (demoSpdBtn) {
      demoSpdBtn.onclick = () => {
        if (!demoState) return;
        const elapsed = (nowSec() - demoState.startAtSec) * (demoState.speed || 1);
        demoState.speed = demoState.speed === 1 ? 3 : 1;
        demoState.startAtSec = nowSec() - elapsed / demoState.speed;
        demoSpdBtn.textContent = `⏩ 배속 전환 (현재 ${demoState.speed}×)`;
      };
    }
    const demoMapBtn = $("soccerDemoMapBtn");
    if (demoMapBtn) {
      demoMapBtn.onclick = () => {
        $("relayModal")?.classList.remove("open");
        cancelAnimationFrame(canvasRaf);
        try { map.setView([st.lat, st.lng], 17); } catch (_) {}
        ctx.showBanner("⚽ 경기장 중앙 잔디 위에서 5v5 시범 경기가 진행 중입니다! (전반1분 · 휴식15초 · 후반1분)", 5000, "ok");
      };
    }
    const demoStopBtn = $("soccerDemoStopBtn");
    if (demoStopBtn) {
      demoStopBtn.onclick = () => {
        demoState = null;
        cancelAnimationFrame(canvasRaf);
        clearMapSoccer(st.id);
        bridge.rerenderModal();
      };
    }

    body.querySelectorAll(".soccer-bet-btn").forEach((b) => {
      b.onclick = () => {
        const pick = Number(b.dataset.pick);
        const amt = b.dataset.amt === "custom"
          ? Number(body.querySelector(`[data-samt="${pick}"]`)?.value || 0)
          : Number(b.dataset.amt || 0);
        placeSoccerBet(st, nxt, pick, amt, b.dataset.amt === "custom");
      };
    });

    if (canBet) checkSoccerHighOdds(st, nxt, pools, jackpot, info, closeIn);
    if (isLive) startSoccerCanvas(st, cur, info);
    else if (isDemo) startSoccerCanvas(st, demoState.matchNo, demoState.info, demoState.startAtSec, demoState.speed || 1);
  }

  // ---------- 사커 5배↑ 고배당 글로벌 알림 + 바로가기 링크 (v0.241) ----------
  const soccerHighAlerted = new Set();
  function showSoccerHighOddsAlert(st, matchNo, highPicks, closeIn) {
    if (bridge.isStadiumAlertEnabled && !bridge.isStadiumAlertEnabled()) return;
    const box = $("relayAlert");
    if (!box || !highPicks.length) return;
    const activeCnt = bridge.getStadiums().filter((s) => s.active).length;
    const summary = highPicks.map((h) => `${h.label} <b>×${h.odds.toFixed(2)} 🔥</b>`).join(" · ");
    box.classList.add("high-odds");
    box.innerHTML = `<div class="ra-title">🔥 [사커 5배↑ 고배당 찬스!] ${esc(st.name)}</div>
      <div class="ra-sub">⚽ ${summary}<br><span style="color:#fde68a;">⏰ 응원 마감까지 ${fmtMS(closeIn)} · 지금 바로 고배당에 응원하세요!</span></div>
      <div class="ra-btns">
        <button type="button" data-ra="soccer-bet" style="background:#f59e0b;color:#111;font-weight:900;">⚽ 사커 바로 응원하기</button>
        <button type="button" data-ra="warp">📺 경기장 워프</button>
        ${activeCnt > 1 ? `<button type="button" data-ra="list">🏟️ 전체(${activeCnt}곳)</button>` : ""}
        <button type="button" data-ra="mute" title="경기장 글로벌 알림 끄기">🔕</button>
        <button type="button" data-ra="close">✕</button>
      </div>`;
    box.classList.add("show");
    box.querySelector('[data-ra="soccer-bet"]')?.addEventListener("click", () => {
      box.classList.remove("show", "high-odds");
      bridge.openSoccerTab?.(st.id);
    });
    box.querySelector('[data-ra="warp"]')?.addEventListener("click", () => {
      box.classList.remove("high-odds");
      bridge.warpToStadium?.(st);
    });
    box.querySelector('[data-ra="list"]')?.addEventListener("click", () => {
      box.classList.remove("show", "high-odds");
      bridge.openStadiumDirectory?.();
    });
    box.querySelector('[data-ra="mute"]')?.addEventListener("click", () => bridge.setStadiumAlertEnabled?.(false));
    box.querySelector('[data-ra="close"]')?.addEventListener("click", () => box.classList.remove("show", "high-odds"));
    clearTimeout(box._hideT);
    box._hideT = setTimeout(() => box.classList.remove("show", "high-odds"), 18000);
    if (bridge.isNearStadiumForAudio?.(st)) ctx.SFX.alarm?.();
  }

  function checkSoccerHighOdds(st, matchNo, pools, jackpot, info, closeIn) {
    if (!st?.active || closeIn <= 0) return;
    const totalPool = (pools || []).reduce((a, p) => a + Number(p?.pool || 0), 0);
    const seed = Math.floor(Number(jackpot || 0) / 3);
    const prize = Math.floor(totalPool * 0.9) + seed * 3;
    if ((totalPool <= 0 && seed <= 0) || prize <= 0) return;
    const labels = [`🏠 ${info.home.short} 승`, "🤝 무승부", `✈️ ${info.away.short} 승`];
    const highPicks = [0, 1, 2]
      .map((idx) => {
        const pAmt = Number(pools[idx]?.pool || 0);
        const odds = (pAmt + seed) > 0 ? (prize / (pAmt + seed)) : null;
        return { idx, label: labels[idx], odds };
      })
      .filter((x) => x.odds != null && x.odds >= 5.0);
    if (!highPicks.length) return;
    const key = `${st.id}:${matchNo}:${highPicks.map((x) => x.idx).join(",")}`;
    if (soccerHighAlerted.has(key)) return;
    soccerHighAlerted.add(key);
    showSoccerHighOddsAlert(st, matchNo, highPicks, closeIn);
  }

  // 20초 주기 백그라운드 사커 5배↑ 고배당 감시 (모달을 닫고 사냥 중이어도 글로벌 알림 + 바로가기 링크 표시)
  setInterval(() => {
    if (!state.player?.created || !state.authenticated || document.hidden) return;
    const active = bridge.getStadiums().filter((s) => s.active);
    if (!active.length) return;
    const ns = nowSec();
    const cur = soccerMatchNo(ns);
    if (ns - soccerStartSec(cur) < MATCH_TOTAL_SEC) return;
    const nxt = soccerNextMatchNo(ns);
    const closeIn = soccerStartSec(nxt) - BET_CLOSE_BEFORE - ns;
    if (closeIn <= 5) return;
    if (bridge.isStadiumAlertEnabled && !bridge.isStadiumAlertEnabled()) return;
    const st = bridge.pickAlertStadium ? bridge.pickAlertStadium() : active.map((s) => ({ s, d: ctx.distMeters(state.pos.lat, state.pos.lng, s.lat, s.lng) })).sort((a, b) => a.d - b.d)[0].s;
    if (!st) return;
    fetchSoccerState(st.id, nxt).then((data) => {
      if (!data) return;
      const teamsMap = Object.fromEntries((data.teams || []).map((t) => [t.team_id, t]));
      const info = computeSoccerMatch(st.id, nxt, teamsMap, data.fixture);
      const jackpot = Number(data.stadium?.soccer_jackpot ?? st.soccer_jackpot ?? 0);
      checkSoccerHighOdds(st, nxt, data.pools || [], jackpot, info, closeIn);
    }, () => {});
  }, 20000);

  // ---------- 월드맵 경기장 중앙 잔디 위 라이브 5v5 애니메이션 (30fps 부드러운 보간 · 실사 스프라이트, v0.253) ----------
  const mapSoccer = new Map(); // stadiumId -> { matchNo, players[], ball, scoreMarker, leftTag, rightTag, goalMarker, ... }
  function geoOff(st, x, y) {
    const kx = M_PER_LAT * Math.cos((st.lat * Math.PI) / 180);
    return [st.lat + y / M_PER_LAT, st.lng + x / kx];
  }
  function clearMapSoccer(id) {
    const ms = mapSoccer.get(id);
    if (!ms) return;
    ms.players.forEach((m) => map.removeLayer(m));
    if (ms.ball) map.removeLayer(ms.ball);
    if (ms.scoreMarker) map.removeLayer(ms.scoreMarker);
    if (ms.leftTag) map.removeLayer(ms.leftTag);
    if (ms.rightTag) map.removeLayer(ms.rightTag);
    if (ms.goalMarker) map.removeLayer(ms.goalMarker);
    mapSoccer.delete(id);
  }
  function tickMapSoccer() {
    const ns = nowSec();
    const cur = soccerMatchNo(ns);
    const tLive = ns - soccerStartSec(cur);
    const isLive = tLive >= 0 && tLive < MATCH_TOTAL_SEC + 6;
    const demoT = demoState ? (ns - demoState.startAtSec) * (demoState.speed || 1) : -1;
    if (demoState && demoT > MATCH_TOTAL_SEC + 6) demoState = null;

    const activeIds = new Set();
    if ((isLive || demoState) && map.getZoom() >= 15) {
      for (const st of bridge.getStadiums()) {
        const useDemo = !isLive && demoState && demoState.stadiumId === st.id;
        if (!useDemo && !isLive) continue;
        if (!st.active && !useDemo) continue;
        if (!useDemo && ctx.distMeters(state.pos.lat, state.pos.lng, st.lat, st.lng) > 1200) continue;
        activeIds.add(st.id);
        const matchKey = useDemo ? demoState.matchNo : cur;
        const t = useDemo ? demoT : tLive;
        let ms = mapSoccer.get(st.id);
        if (!ms || ms.matchNo !== matchKey) {
          clearMapSoccer(st.id);
          const info = useDemo ? demoState.info : computeSoccerMatch(st.id, cur);
          const sim = buildSoccerSim(st.id, matchKey, info);
          // 2개 구단 모든 애니메이션 프레임 프리로드
          [info.home, info.away].forEach((cl) => {
            if (cl.animPrefix && cl.animFrames) {
              for (let f = 0; f < cl.animFrames; f++) getSpriteImg(`${cl.animPrefix}${String(f).padStart(3, "0")}.png`);
            }
            if (cl.kickPrefix && cl.animFrames) {
              for (let f = 0; f < cl.animFrames; f++) getSpriteImg(`${cl.kickPrefix}${String(f).padStart(3, "0")}.png`);
            }
          });
          const players = [];
          for (let i = 0; i < 10; i++) {
            const club = i < 5 ? info.home : info.away;
            const pIdx = i % 5;
            const numTxt = pIdx === 0 ? "GK" : String(JERSEY_NUMS[pIdx]);
            const m = L.marker([st.lat, st.lng], {
              interactive: false, zIndexOffset: 420 + pIdx,
              icon: L.divIcon({
                className: "",
                html: `<div class="soccer-map-p" style="--sc:${club.color};--sbg:${club.bg}"><span class="smp-ring"></span><img class="smp-img" src="${club.sprite}" alt="" /><em class="smp-num${pIdx === 0 ? " gk" : ""}">${numTxt}</em></div>`,
                iconSize: [46, 48], iconAnchor: [23, 44]
              })
            }).addTo(map);
            players.push(m);
          }
          const ball = L.marker([st.lat, st.lng], {
            interactive: false, zIndexOffset: 450,
            icon: L.divIcon({ className: "", html: `<div class="soccer-map-ball"><span class="smb-sh"></span><i class="smb-orb">⚽</i></div>`, iconSize: [22, 22], iconAnchor: [11, 14] })
          }).addTo(map);
          const scoreMarker = L.marker(geoOff(st, 0, -34), {
            interactive: false, zIndexOffset: 460,
            icon: L.divIcon({ className: "", html: `<div class="soccer-map-score">⚽ 0 : 0</div>`, iconSize: [210, 24], iconAnchor: [105, 12] })
          }).addTo(map);
          const leftTag = L.marker(geoOff(st, -77, 0), {
            interactive: false, zIndexOffset: 462,
            icon: L.divIcon({ className: "", html: `<div class="soccer-side-tag" style="--sc:${info.home.color}"><span>🏠 HOME</span><b>${info.home.emoji} ${esc(info.home.name)}</b></div>`, iconSize: [118, 34], iconAnchor: [59, 17] })
          }).addTo(map);
          const rightTag = L.marker(geoOff(st, 77, 0), {
            interactive: false, zIndexOffset: 462,
            icon: L.divIcon({ className: "", html: `<div class="soccer-side-tag" style="--sc:${info.away.color}"><span>✈️ AWAY</span><b>${info.away.emoji} ${esc(info.away.name)}</b></div>`, iconSize: [118, 34], iconAnchor: [59, 17] })
          }).addTo(map);
          const goalMarker = L.marker(geoOff(st, 0, 4), {
            interactive: false, zIndexOffset: 490,
            icon: L.divIcon({ className: "", html: `<div class="soccer-map-goal-pop"></div>`, iconSize: [240, 56], iconAnchor: [120, 28] })
          }).addTo(map);
          ms = {
            matchNo: matchKey, info, sim, players, ball, scoreMarker, leftTag, rightTag, goalMarker,
            lastHalf: false, lastEvCnt: -1, lastPlay: "", lastGoalKey: "", lastFrameSrc: Array(10).fill(""), ballRot: 0
          };
          mapSoccer.set(st.id, ms);
        }
        const snap = ms.sim.sample(t);
        const moving = !snap.isHT && !snap.isFT && t >= 0;
        snap.players.forEach((p, idx) => {
          const mk = ms.players[idx];
          mk.setLatLng(geoOff(st, p.x * 56, p.y * 25));
          const el = mk.getElement()?.querySelector(".soccer-map-p");
          if (el) {
            const club = p.side === 0 ? ms.info.home : ms.info.away;
            const isKick = p.kickP > 0.05;
            el.classList.toggle("carrier", Boolean(p.isCarrier));
            el.classList.toggle("kicking", isKick);
            const imgEl = el.querySelector(".smp-img");
            if (imgEl) {
              const runSpd = p.spd ?? 1;
              const url = t >= 0 ? getClubPlayerUrl(club, p.idx, t, isKick, runSpd) : club.sprite;
              if (ms.lastFrameSrc[idx] !== url) {
                ms.lastFrameSrc[idx] = url;
                imgEl.src = url;
              }
              const bob = runSpd > 0.08 ? Math.abs(Math.sin(t * (6 + 9 * runSpd) + p.idx * 1.9)) * 3.5 * Math.min(1, runSpd * 1.3) : 0;
              const jump = p.cele > 0 ? Math.abs(Math.sin(t * 9 + p.idx)) * 10 : 0;
              const sc = isKick ? 1.15 : 1;
              const rot = p.dive ? p.dive * 52 : p.fall > 0 ? (p.flip ? -1 : 1) * 78 * Math.min(1, p.fall * 2) : p.slide > 0 ? (p.flip ? 1 : -1) * 55 : 0;
              const low = p.fall > 0 || p.slide > 0 ? 5 : 0;
              imgEl.style.transform = `translateY(${(low - bob - jump).toFixed(1)}px) scaleX(${p.flip ? -1 : 1}) scale(${sc})${rot ? ` rotate(${rot.toFixed(0)}deg)` : ""}`;
            }
            el.classList.toggle("carded", Boolean(p.card));
          }
        });
        ms.ball.setLatLng(geoOff(st, snap.bx * 56, snap.by * 25));
        const bWrap = ms.ball.getElement()?.querySelector(".soccer-map-ball");
        if (bWrap) {
          bWrap.classList.toggle("power", snap.ballPower > 0.5);
          const orb = bWrap.querySelector(".smb-orb");
          if (orb) {
            if (moving) ms.ballRot = (ms.ballRot + (snap.ballPower > 0.5 ? 28 : 14)) % 360;
            orb.style.transform = `translateY(${(-Math.min(18, snap.bz * 0.9)).toFixed(1)}px) rotate(${ms.ballRot}deg)`;
          }
        }
        const scEl = ms.scoreMarker.getElement()?.querySelector(".soccer-map-score");
        if (scEl) scEl.textContent = `${useDemo ? "🎬 " : "⚽ "}${ms.info.home.emoji}${snap.curH} : ${snap.curA}${ms.info.away.emoji} · ${snap.clockStr}`;
        // 월드맵 중앙 골 세리머니 팝업 + 폭발 이펙트
        const gPop = ms.goalMarker.getElement()?.querySelector(".soccer-map-goal-pop");
        if (gPop) {
          if (snap.goalBanner) {
            const gClub = snap.goalBanner.side === 0 ? ms.info.home : ms.info.away;
            const gk = `${snap.goalBanner.t.toFixed(2)}`;
            if (ms.lastGoalKey !== gk) {
              ms.lastGoalKey = gk;
              const [glat, glng] = geoOff(st, snap.bx * 56, snap.by * 25);
              ctx.spawnBurst?.(glat, glng, "#fde047", 130);
              ctx.spawnBurst?.(st.lat, st.lng, gClub.color, 110);
            }
            gPop.classList.add("show");
            gPop.innerHTML = `<div class="smgp-title">⚽ GOOOAL!!</div><div class="smgp-sub">${gClub.emoji} ${esc(snap.goalBanner.scorer)} · <b>${snap.curH} : ${snap.curA}</b></div>`;
          } else {
            gPop.classList.remove("show");
          }
        }
        // 후반전 진영 교체 시 왼쪽/오른쪽 HOME·AWAY 배지 자동 교체
        if (ms.lastHalf !== snap.isH2) {
          ms.lastHalf = snap.isH2;
          const lc = snap.isH2 ? ms.info.away : ms.info.home;
          const rc = snap.isH2 ? ms.info.home : ms.info.away;
          const lr = snap.isH2 ? "✈️ AWAY" : "🏠 HOME";
          const rr = snap.isH2 ? "🏠 HOME" : "✈️ AWAY";
          ms.leftTag.setIcon(L.divIcon({ className: "", html: `<div class="soccer-side-tag" style="--sc:${lc.color}"><span>${lr}</span><b>${lc.emoji} ${esc(lc.name)}</b></div>`, iconSize: [118, 34], iconAnchor: [59, 17] }));
          ms.rightTag.setIcon(L.divIcon({ className: "", html: `<div class="soccer-side-tag" style="--sc:${rc.color}"><span>${rr}</span><b>${rc.emoji} ${esc(rc.name)}</b></div>`, iconSize: [118, 34], iconAnchor: [59, 17] }));
        }
        // 지도 직접 관람 시 축구 사운드는 경기장에 워프했거나 근처(450m 이내)에 있는 유저에게만 재생 (v0.288)
        const canHearMapSoccer = Boolean(bridge.isNearStadiumForAudio?.(st));
        if (canHearMapSoccer && !$("soccerCanvas")) {
          const evs = ms.sim.events.filter((e) => e.t <= t);
          if (ms.lastEvCnt >= 0 && evs.length > ms.lastEvCnt) SoccerAudio.event(evs[evs.length - 1]?.kind);
          ms.lastEvCnt = evs.length;
          if (ms.lastKick != null && snap.kickSeq !== ms.lastKick) SoccerAudio.kick(snap.kickPower > 0.5);
          ms.lastKick = snap.kickSeq;
        }
      }
    }
    for (const id of [...mapSoccer.keys()]) {
      if (!activeIds.has(id)) clearMapSoccer(id);
    }
  }
  // 경기·데모 진행 중에만 30fps 부드러운 보간 루프, 평상시엔 500ms 저전력 감시
  let lastMapTickMs = 0;
  function mapSoccerLoop(ts) {
    const ns = nowSec();
    const tLive = ns - soccerStartSec(soccerMatchNo(ns));
    const activeNow = Boolean(demoState) || (tLive >= 0 && tLive < MATCH_TOTAL_SEC + 6) || mapSoccer.size > 0;
    const interval = activeNow ? 34 : 500;
    if (!document.hidden && ts - lastMapTickMs >= interval) {
      lastMapTickMs = ts;
      try { tickMapSoccer(); } catch (_) {}
    }
    requestAnimationFrame(mapSoccerLoop);
  }
  requestAnimationFrame(mapSoccerLoop);

  // ---------- 1시간 정각 사커 킥오프 글로벌 알림 ----------
  setInterval(() => {
    if (!state.player?.created || !state.authenticated) return;
    const active = bridge.getStadiums().filter((s) => s.active);
    if (!active.length) return;
    const ns = nowSec();
    const cur = soccerMatchNo(ns);
    const tCur = ns - soccerStartSec(cur);
    if (tCur >= 0 && tCur < 8 && !soccerAlerted.has(`${cur}:kickoff`)) {
      soccerAlerted.add(`${cur}:kickoff`);
      if (bridge.isStadiumAlertEnabled && !bridge.isStadiumAlertEnabled()) return;
    const st = bridge.pickAlertStadium ? bridge.pickAlertStadium() : active.map((s) => ({ s, d: ctx.distMeters(state.pos.lat, state.pos.lng, s.lat, s.lng) })).sort((a, b) => a.d - b.d)[0].s;
    if (!st) return;
      const info = computeSoccerMatch(st.id, cur);
      ctx.showBanner(`⚽ 마이월드 사커리그 킥오프! ${info.home.emoji}${info.home.name} vs ${info.away.emoji}${info.away.name} (전반1분·휴식15초·후반1분)`, 6500, "ok");
    }
    // v0.240: 축구 경기 시작·진행 중(135초)에는 경기장 안의 모든 유저를 관중석 바깥으로 강제 이동
    if (tCur >= 0 && tCur < MATCH_TOTAL_SEC) {
      for (const s of active) {
        if (bridge.evictFromStadium?.(s, "⚽ 사커리그 경기")) break;
      }
    }
  }, 1500);

  setTimeout(() => settleAndClaimSoccer(true), 8000);
  setInterval(() => { if (state.authenticated && !document.hidden) settleAndClaimSoccer(false); }, 60000);

  return {
    renderSoccerModal,
    stopCanvas: () => cancelAnimationFrame(canvasRaf),
    settleAndClaimSoccer,
    isSoccerLive: () => {
      const ns = nowSec();
      const t = ns - soccerStartSec(soccerMatchNo(ns));
      return t >= 0 && t < MATCH_TOTAL_SEC;
    },
    isSoccerDemo: (stId = null) => Boolean(demoState && (!stId || demoState.stadiumId === stId)),
    tickTimer: () => {
      const ns = nowSec();
      const nxt = soccerNextMatchNo(ns);
      const ci = $("soccerCloseIn");
      if (ci) ci.textContent = fmtMS(soccerStartSec(nxt) - BET_CLOSE_BEFORE - ns);
      const clk = $("soccerClockTxt");
      if (clk && !$("soccerCanvas")) clk.textContent = `킥오프까지 ${fmtMS(soccerStartSec(nxt) - ns)}`;
    }
  };
}
