// ============================================================
// ⚽ 마이월드 사커리그 — 캐릭터 축구 응원(배팅) & 5v5 라이브 애니메이션 (v0.235)
//  - 이어달리기 경기장 중앙 잔디 구장을 업그레이드해 함께 사용
//  - 매 1시간 정각 킥오프 · 전반 1분(60초) · 하프타임 휴식 15초 · 후반 1분(60초) = 총 135초
//  - 승(홈) / 무 / 패(원정) 💎 마정석 제로섬 배당 · 영주 세금 10% · 적중자 없으면 이월
//  - 8개 구단 리그 성적 + 홈 어드밴티지 반영 (성적이 좋은 팀이 홈일수록 배당률 낮음)
// ============================================================

const SOCCER_INTERVAL = 3600; // 1시간(3600초)마다 1경기
const HALF1_SEC = 60;         // 전반 1분
const HALFTIME_SEC = 15;      // 휴식 15초
const HALF2_SEC = 60;         // 후반 1분
const MATCH_TOTAL_SEC = HALF1_SEC + HALFTIME_SEC + HALF2_SEC; // 135초
const BET_CLOSE_BEFORE = 60;  // 킥오프 1분 전 응원 마감

export const SOCCER_CLUBS = [
  { id: "valkyrie", name: "발키리 FC",           short: "발키리",   emoji: "⚔️", color: "#f43f5e", bg: "#881337", rating: 92, sprite: "../assets/images/openmmo/map/female_valkyrie_h-winged.webp" },
  { id: "darkage",  name: "다크에이지 FC",       short: "다크에이지", emoji: "🌑", color: "#8b5cf6", bg: "#4c1d95", rating: 89, sprite: "../assets/images/worldmap/monsters/shadow_master/attack_000.png" },
  { id: "paladin",  name: "성기사단 로열스",     short: "성기사단", emoji: "🛡️", color: "#3b82f6", bg: "#1e3a8a", rating: 84, sprite: "../assets/images/openmmo/map/male_knight_h-crown.webp" },
  { id: "golem",    name: "골렘 포트리스",       short: "골렘",     emoji: "🪨", color: "#a8a29e", bg: "#44403c", rating: 80, sprite: "../assets/images/worldmap/monsters/q3d/rock_golem/walk_000.png" },
  { id: "ranger",   name: "레인저스 유나이티드", short: "레인저스", emoji: "🏹", color: "#10b981", bg: "#064e3b", rating: 77, sprite: "../assets/images/openmmo/map/female_ranger_ponytail.webp" },
  { id: "miner",    name: "저주광부 마이너스",   short: "저주광부", emoji: "⛏️", color: "#eab308", bg: "#713f12", rating: 72, sprite: "../assets/images/worldmap/monsters/q3d/cursed_miner/walk_000.png" },
  { id: "goblin",   name: "고블린 스트라이커즈", short: "고블린",   emoji: "👺", color: "#22c55e", bg: "#14532d", rating: 68, sprite: "../assets/images/worldmap/monsters/goblin/attack_000.png" },
  { id: "thief",    name: "도적단 크루",         short: "도적단",   emoji: "🦥", color: "#f97316", bg: "#7c2d12", rating: 64, sprite: "../assets/images/worldmap/monsters/q3d/sloth_thief/walk_000.png" }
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

// ---------- 5v5 경기 타임라인 시뮬레이터 (전반 60s · 휴식 15s · 후반 60s) ----------
const simCache = new Map();
function buildSoccerSim(stadiumId, matchNo, matchInfo) {
  const key = `${stadiumId}:${matchNo}:${matchInfo.hg}-${matchInfo.ag}`;
  if (simCache.has(key)) return simCache.get(key);
  const R = rng(md5(`${stadiumId}:soccer_sim:${matchNo}`));
  const { home, away, hg, ag } = matchInfo;

  // 골 시점 분배 (전반 6~56초, 후반 81~131초)
  const goals = [];
  for (let i = 0; i < hg; i++) {
    const inH2 = R() > 0.46;
    const t = inH2 ? (79 + R() * 51) : (6 + R() * 50);
    goals.push({ t, side: 0, scorer: `${home.short} #${[9, 10, 7, 11][Math.floor(R() * 4)]}` });
  }
  for (let i = 0; i < ag; i++) {
    const inH2 = R() > 0.46;
    const t = inH2 ? (79 + R() * 51) : (6 + R() * 50);
    goals.push({ t, side: 1, scorer: `${away.short} #${[9, 10, 7, 11][Math.floor(R() * 4)]}` });
  }
  goals.sort((a, b) => a.t - b.t);
  // 골 간격 최소 4.5초 보장
  for (let i = 1; i < goals.length; i++) {
    if (goals[i].t - goals[i - 1].t < 4.5) goals[i].t = Math.min(goals[i].t < 60 ? 58 : 132, goals[i - 1].t + 4.5);
  }

  // 해설 이벤트 타임라인
  const events = [
    { t: 0.2, kind: "whistle", text: `📢 킥오프! ${home.emoji}${home.name} vs ${away.emoji}${away.name} 전반전 시작!` }
  ];
  const playTexts = [
    (t) => `${t.emoji} ${t.short}, 중원 패스 연결 후 빠른 역습!`,
    (t) => `${t.emoji} ${t.short} 측면 돌파! 날카로운 크로스!`,
    (t) => `${t.emoji} ${t.short} 중거리 강슛! 골키퍼 슈퍼 세이브!`,
    (t) => `${t.emoji} ${t.short} 완벽한 태클로 공 탈취!`
  ];
  for (let sec = 10; sec < 56; sec += 14) {
    const side = R() < 0.54 ? 0 : 1;
    const tm = side === 0 ? home : away;
    events.push({ t: sec + R() * 4, kind: "play", text: playTexts[Math.floor(R() * playTexts.length)](tm) });
  }
  events.push({ t: 60.0, kind: "ht", text: `⏱️ 전반 종료! 15초간 하프타임 휴식` });
  events.push({ t: 75.0, kind: "whistle", text: `📢 후반전 킥오프! 양 팀 진영을 바꿉니다!` });
  for (let sec = 84; sec < 128; sec += 14) {
    const side = R() < 0.52 ? 0 : 1;
    const tm = side === 0 ? home : away;
    events.push({ t: sec + R() * 4, kind: "play", text: playTexts[Math.floor(R() * playTexts.length)](tm) });
  }
  let sh = 0, sa = 0;
  goals.forEach((g) => {
    if (g.side === 0) sh += 1; else sa += 1;
    const tm = g.side === 0 ? home : away;
    events.push({ t: g.t, kind: "goal", side: g.side, text: `⚽ GOOOAL!! ${tm.emoji} ${g.scorer} 득점! (${sh} : ${sa})` });
  });
  events.push({
    t: 135.0,
    kind: "ft",
    text: `🏁 경기 종료! ${home.emoji}${home.short} ${hg} : ${ag} ${away.short}${away.emoji} (${hg > ag ? "홈 승" : hg < ag ? "원정 승" : "무승부"})`
  });
  events.sort((a, b) => a.t - b.t);

  // 공 & 10명 선수(5v5) 위치 함수 (정규화 좌표: x in [-1, 1], y in [-1, 1])
  // 전반: 홈은 왼쪽(-1)→오른쪽(+1) 공격 · 후반: 진영 교체(홈 오른쪽→왼쪽)
  const homeForm = [[-0.86, 0], [-0.48, -0.45], [-0.48, 0.45], [-0.12, -0.28], [-0.06, 0.28]];
  const awayForm = [[0.86, 0], [0.48, -0.45], [0.48, 0.45], [0.12, -0.28], [0.06, 0.28]];

  function sample(t) {
    const isHT = t >= HALF1_SEC && t < HALF1_SEC + HALFTIME_SEC;
    const isH2 = t >= HALF1_SEC + HALFTIME_SEC && t < MATCH_TOTAL_SEC;
    const isFT = t >= MATCH_TOTAL_SEC;
    const flip = isH2 ? -1 : 1; // 후반전 진영 교체

    let curH = 0, curA = 0;
    let recentGoal = null;
    for (const g of goals) {
      if (t >= g.t) { if (g.side === 0) curH++; else curA++; }
      if (t >= g.t - 2.6 && t <= g.t + 2.8) recentGoal = g;
    }

    // 공 위치 계산
    let bx = 0, by = 0, bz = 0;
    if (isHT || isFT || t < 0) {
      bx = 0; by = 0; bz = 0;
    } else if (recentGoal) {
      const dt = t - recentGoal.t;
      const atkDir = (recentGoal.side === 0 ? 1 : -1) * flip;
      if (dt < 0) {
        // 슈팅 돌진!
        const p = Math.max(0, Math.min(1, (dt + 2.6) / 2.6));
        bx = atkDir * (0.25 + p * 0.72);
        by = Math.sin(p * Math.PI) * 0.22 * (recentGoal.side === 0 ? 1 : -1);
        bz = Math.sin(p * Math.PI) * 10;
      } else {
        // 골망 출렁임 후 센터 복귀
        bx = dt < 1.8 ? atkDir * 0.97 : 0;
        by = dt < 1.8 ? 0.05 * Math.sin(dt * 20) : 0;
        bz = 0;
      }
    } else {
      const mt = isH2 ? (t - 75) : t;
      bx = Math.sin(mt * 0.58) * 0.62 + Math.sin(mt * 1.43 + 1.1) * 0.24;
      by = Math.cos(mt * 0.77 + 0.4) * 0.58 + Math.sin(mt * 1.65) * 0.16;
      bx = Math.max(-0.88, Math.min(0.88, bx));
      by = Math.max(-0.82, Math.min(0.82, by));
      bz = Math.abs(Math.sin(mt * 4.5)) * 4;
    }

    const players = [];
    // 홈 5명 (0=GK, 1..4=필드)
    for (let i = 0; i < 5; i++) {
      let [fx, fy] = homeForm[i];
      fx *= flip;
      if (isHT) {
        fx = -0.18 - i * 0.04; fy = -0.82;
      } else if (!isFT && t >= 0) {
        if (i === 0) {
          fy = Math.max(-0.28, Math.min(0.28, by * 0.45));
        } else {
          const chase = i >= 3 ? 0.58 : 0.34;
          fx = fx * (1 - chase) + bx * chase + Math.sin(t * (1.8 + i * 0.3) + i) * 0.08;
          fy = fy * (1 - chase) + by * chase + Math.cos(t * (1.6 + i * 0.25) + i) * 0.10;
        }
      }
      players.push({ side: 0, idx: i, x: Math.max(-0.92, Math.min(0.92, fx)), y: Math.max(-0.88, Math.min(0.88, fy)), flip: bx < fx });
    }
    // 원정 5명
    for (let i = 0; i < 5; i++) {
      let [fx, fy] = awayForm[i];
      fx *= flip;
      if (isHT) {
        fx = 0.18 + i * 0.04; fy = -0.82;
      } else if (!isFT && t >= 0) {
        if (i === 0) {
          fy = Math.max(-0.28, Math.min(0.28, by * 0.45));
        } else {
          const chase = i >= 3 ? 0.58 : 0.34;
          fx = fx * (1 - chase) + bx * chase + Math.cos(t * (1.7 + i * 0.32) + i) * 0.08;
          fy = fy * (1 - chase) + by * chase + Math.sin(t * (1.5 + i * 0.28) + i) * 0.10;
        }
      }
      players.push({ side: 1, idx: i, x: Math.max(-0.92, Math.min(0.92, fx)), y: Math.max(-0.88, Math.min(0.88, fy)), flip: bx < fx });
    }

    const clockStr = t < 0
      ? `킥오프 ${Math.ceil(-t)}초 전`
      : isHT
        ? `하프타임 휴식 ${Math.ceil(HALF1_SEC + HALFTIME_SEC - t)}초`
        : isFT
          ? "경기 종료 (FT)"
          : isH2
            ? `후반 ${Math.min(90, Math.floor(45 + ((t - 75) / 60) * 45))}'`
            : `전반 ${Math.min(45, Math.floor((t / 60) * 45))}'`;

    return { bx, by, bz, players, curH, curA, isHT, isH2, isFT, clockStr, goalBanner: recentGoal && t >= recentGoal.t && t < recentGoal.t + 2.5 ? recentGoal : null };
  }

  const sim = { home, away, hg, ag, goals, events, sample };
  simCache.set(key, sim);
  if (simCache.size > 16) simCache.delete(simCache.keys().next().value);
  return sim;
}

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

  let cachedState = null;
  let canvasRaf = 0;
  let lastClaimAt = 0;
  let demoState = null; // { stadiumId, startAtSec, matchNo, speed, info } — 시범 경기 미리보기 (v0.237)
  const settledMatches = new Set();
  const soccerAlerted = new Set();

  async function fetchSoccerState(stadiumId, matchNo) {
    const s = sb();
    if (!s) return null;
    try {
      const { data, error } = await s.rpc("myworld_soccer_state", { p_stadium: stadiumId, p_match: matchNo });
      if (error || !data?.ok) return null;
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
        const total = Number(data.total);
        const items = data.items || [];
        const winS = items.filter((i) => i.kind === "win").reduce((a, b) => a + Number(b.amount || 0), 0);
        const taxS = items.filter((i) => i.kind === "tax").reduce((a, b) => a + Number(b.amount || 0), 0);
        if (state.player) {
          if (!state.player.consumables) state.player.consumables = {};
          state.player.consumables.magicStone = Number(state.player.consumables.magicStone || 0) + total;
          ctx.syncProfile?.();
        }
        ctx.SFX.enchantOk();
        const parts = [];
        if (winS > 0) parts.push(`⚽ 사커 응원 적중 +💎${winS.toLocaleString()}`);
        if (taxS > 0) parts.push(`👑 사커 영주 세금(10%) +💎${taxS.toLocaleString()}`);
        if (winS > 0) ctx.launchEnchantFireworks(`⚽ 사커리그 적중!! +💎${winS.toLocaleString()}`);
        ctx.showBanner(parts.join(" · "), 6500, "ok");
        ctx.updateHUD();
        ctx.saveLocal();
      }
    } catch (_) {}
  }

  async function placeSoccerBet(st, matchNo, pick, amt) {
    amt = Math.floor(Number(amt || 0));
    if (!amt || amt < 1 || amt > 10000) return ctx.notifyError("💎 마정석 1~10,000개 사이로 응원하세요.");
    const stones = Number(state.player?.consumables?.magicStone || 0);
    if (stones < amt) return ctx.notifyError(`💎 마정석이 부족합니다 (보유 ${stones.toLocaleString()}개)`);
    const s = sb();
    if (!s) return ctx.notifyError("로그인이 필요합니다.");
    const { data, error } = await s.rpc("myworld_soccer_bet_stone", {
      p_stadium: st.id, p_match: matchNo, p_pick: pick, p_amount: amt
    });
    if (error || !data?.ok) {
      return ctx.notifyError(`⚽ 응원 실패: ${data?.error || error?.message || "서버 오류"}`);
    }
    state.player.consumables.magicStone = Math.max(0, stones - amt);
    ctx.syncProfile?.();
    ctx.SFX.coin();
    const pickLabel = ["🏠 홈 승", "🤝 무승부", "✈️ 원정 승"][pick];
    ctx.showBanner(`⚽ [${pickLabel}] 💎${amt.toLocaleString()}개 응원 완료! 킥오프까지 ${fmtMS(soccerStartSec(matchNo) - nowSec())}`, 4500, "ok");
    ctx.updateHUD();
    ctx.saveLocal();
    bridge.rerenderModal();
  }

  // ---------- 라이브 2D 캔버스 축구 중계 ----------
  function startSoccerCanvas(st, matchNo, matchInfo, customStartSec = null, speedMult = 1) {
    cancelAnimationFrame(canvasRaf);
    const cv = $("soccerCanvas");
    if (!cv) return;
    const c = cv.getContext("2d");
    const sim = buildSoccerSim(st.id, matchNo, matchInfo);
    const startSec = customStartSec != null ? customStartSec : soccerStartSec(matchNo);
    const homeImg = getSpriteImg(matchInfo.home.sprite);
    const awayImg = getSpriteImg(matchInfo.away.sprite);
    let lastEvCount = -1;

    const draw = () => {
      if (!$("relayModal")?.classList.contains("open") || !$("soccerCanvas")) {
        cancelAnimationFrame(canvasRaf);
        return;
      }
      const curSpd = (customStartSec != null && demoState) ? (demoState.speed || 1) : speedMult;
      const t = (nowSec() - startSec) * curSpd;
      const snap = sim.sample(t);
      const W = cv.width, H = cv.height;

      // 1) 잔디 구장 (줄무늬)
      c.fillStyle = "#15803d";
      c.fillRect(0, 0, W, H);
      for (let i = 0; i < 10; i += 2) {
        c.fillStyle = "#16a34a";
        c.fillRect(i * (W / 10), 0, W / 10, H);
      }
      // 2) 피치 라인 · 페널티 박스 · 골대
      const padX = 24, padY = 16, pw = W - padX * 2, ph = H - padY * 2;
      c.strokeStyle = "rgba(255,255,255,0.88)";
      c.lineWidth = 2;
      c.strokeRect(padX, padY, pw, ph);
      c.beginPath(); c.moveTo(W / 2, padY); c.lineTo(W / 2, H - padY); c.stroke();
      c.beginPath(); c.arc(W / 2, H / 2, 34, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(W / 2, H / 2, 3, 0, Math.PI * 2); c.fillStyle = "#fff"; c.fill();
      // 좌/우 페널티 박스 & 골대
      c.strokeRect(padX, H / 2 - 58, 62, 116);
      c.strokeRect(W - padX - 62, H / 2 - 58, 62, 116);
      c.strokeRect(padX, H / 2 - 28, 22, 56);
      c.strokeRect(W - padX - 22, H / 2 - 28, 22, 56);
      // 골망
      c.fillStyle = "rgba(255,255,255,0.22)";
      c.fillRect(padX - 10, H / 2 - 22, 10, 44);
      c.fillRect(W - padX, H / 2 - 22, 10, 44);
      c.strokeRect(padX - 10, H / 2 - 22, 10, 44);
      c.strokeRect(W - padX, H / 2 - 22, 10, 44);

      const toPx = (nx, ny) => [padX + ((nx + 1) / 2) * pw, padY + ((ny + 1) / 2) * ph];

      // 3) 5v5 캐릭터 스프라이트 렌더
      snap.players.forEach((p) => {
        const [px, py] = toPx(p.x, p.y);
        const club = p.side === 0 ? matchInfo.home : matchInfo.away;
        const img = p.side === 0 ? homeImg : awayImg;
        const bob = (!snap.isHT && !snap.isFT && t >= 0) ? Math.abs(Math.sin(t * 10 + p.idx * 1.7)) * 3 : 0;

        // 팀 컬러 링 그림자
        c.beginPath();
        c.ellipse(px, py + 12, 12, 5, 0, 0, Math.PI * 2);
        c.fillStyle = "rgba(0,0,0,0.42)";
        c.fill();
        c.beginPath();
        c.arc(px, py + 9, 10, 0, Math.PI * 2);
        c.strokeStyle = club.color;
        c.lineWidth = 2.2;
        c.stroke();

        if (img && img.complete && img.naturalWidth > 0) {
          c.save();
          c.translate(px, py - bob);
          if (p.flip) c.scale(-1, 1);
          c.drawImage(img, -16, -20, 32, 32);
          c.restore();
        } else {
          c.beginPath();
          c.arc(px, py - bob, 9, 0, Math.PI * 2);
          c.fillStyle = club.color;
          c.fill();
        }
        if (p.idx === 0) {
          c.fillStyle = "#fde047";
          c.font = "900 9px sans-serif";
          c.textAlign = "center";
          c.fillText("GK", px, py - 21 - bob);
        }
      });

      // 4) 축구공 (그림자 + 회전)
      const [bx, by] = toPx(snap.bx, snap.by);
      c.beginPath();
      c.ellipse(bx, by + 6, 6, 3, 0, 0, Math.PI * 2);
      c.fillStyle = "rgba(0,0,0,0.45)";
      c.fill();
      c.font = "15px sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText("⚽", bx, by - snap.bz);

      // 5) 골 / 하프타임 오버레이 배너
      if (snap.goalBanner) {
        c.fillStyle = "rgba(15,23,42,0.78)";
        c.fillRect(W / 2 - 140, H / 2 - 26, 280, 52);
        c.strokeStyle = "#fde047";
        c.lineWidth = 2.5;
        c.strokeRect(W / 2 - 140, H / 2 - 26, 280, 52);
        c.fillStyle = "#fde047";
        c.font = "900 22px sans-serif";
        c.fillText("⚽ GOOOAL!!", W / 2, H / 2 - 5);
        c.fillStyle = "#fff";
        c.font = "700 12px sans-serif";
        c.fillText(snap.goalBanner.scorer, W / 2, H / 2 + 15);
      } else if (snap.isHT) {
        c.fillStyle = "rgba(15,23,42,0.72)";
        c.fillRect(W / 2 - 120, H / 2 - 20, 240, 40);
        c.fillStyle = "#fde047";
        c.font = "900 15px sans-serif";
        c.fillText(`⏸️ 하프타임 (${snap.clockStr})`, W / 2, H / 2 + 1);
      }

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
        if (last?.kind === "goal") ctx.SFX.enchantOk?.();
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
    const prize = Math.floor(totalPool * 0.9) + jackpot;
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
      const liveOdds = pAmt > 0 && prize > 0 ? (prize / pAmt) : null;
      const isHigh = (liveOdds ?? o.fair) >= 5.0;
      return `
        <div class="soccer-pick-card${isHigh ? " sp-high" : ""}" style="--sc:${o.color}">
          <div class="sp-head">
            <b>${o.title}</b>
            <span class="sp-odds${isHigh ? " high" : ""}">${liveOdds ? `실시간 ×${liveOdds.toFixed(2)}` : `기준 ×${o.fair.toFixed(2)}`}${isHigh ? " 🔥" : ""}</span>
          </div>
          <div class="sp-meta">승률 ${Math.round(o.prob * 100)}% · 기준 ×${o.fair.toFixed(2)} · 풀 💎${pAmt.toLocaleString()}${myAmt ? ` · <b style="color:#fde047;">내 응원 💎${myAmt.toLocaleString()}</b>` : ""}</div>
          ${canBet ? `<div class="rt-cheer-bar">
            <button class="m-mini soccer-bet-btn" data-pick="${o.pick}" data-amt="50" type="button">💎50</button>
            <button class="m-mini soccer-bet-btn" data-pick="${o.pick}" data-amt="200" type="button">💎200</button>
            <button class="m-mini soccer-bet-btn" data-pick="${o.pick}" data-amt="1000" type="button">💎1,000</button>
            <input type="number" class="rt-custom-amt" data-samt="${o.pick}" min="1" max="10000" value="100" aria-label="직접 입력" />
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

    body.innerHTML = `
      ${tabBarHtml}
      <div class="relay-top">
        <div><strong>⚽ 마이월드 사커리그</strong><br><small>${esc(st.name)} · 매 1시간 정각 킥오프 · 전반 1분 / 휴식 15초 / 후반 1분 · 영주 세금 10%</small></div>
        <div class="relay-jack">💰 사커 이월<br><b>💎${jackpot.toLocaleString()}</b></div>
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
        <canvas id="soccerCanvas" width="560" height="250"></canvas>
        <div id="soccerComm" class="relay-comm"></div>
      ` : isAdminUser ? `
        <div style="display:flex;gap:6px;margin-bottom:8px;">
          <button class="m-btn gold" id="soccerDemoStartBtn" type="button" style="flex:1;margin:0;">🎬 [관리자] 축구 애니메이션 미리보기 (시범 경기)</button>
        </div>
      ` : ""}
      ${!isLive ? `
        <div class="info-box" style="font-size:12px;">
          ${canBet
            ? `⏰ 응원 마감까지 <b id="soccerCloseIn" style="color:#fde047;">${fmtMS(closeIn)}</b> · 보유 <b>💎${stones.toLocaleString()}</b> · 성적이 좋은 팀이 홈팀일수록 승률이 높아 배당률이 낮아집니다!`
            : `<b style="color:#fca5a5;">🔒 응원 마감! 곧 정각 킥오프됩니다.</b>`}
          <br><small>총 응원 풀 💎${totalPool.toLocaleString()} · 참가 ${data?.bettors || 0}명 · 우승 상금 풀 💎${prize.toLocaleString()} (영주 세금 10% · 마정석 제로섬)</small>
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

      ${hist.length ? `<div class="info-box"><strong>최근 경기 결과</strong><div class="relay-hist">${hist.map((h) => {
        const hc = CLUB_MAP[h.home_team], ac = CLUB_MAP[h.away_team];
        return `<span>#${h.match_no % 10000} ${hc?.emoji || ""}${h.home_goals}:${h.away_goals}${ac?.emoji || ""}</span>`;
      }).join("")}</div></div>` : ""}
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
        placeSoccerBet(st, nxt, pick, amt);
      };
    });

    if (isLive) startSoccerCanvas(st, cur, info);
    else if (isDemo) startSoccerCanvas(st, demoState.matchNo, demoState.info, demoState.startAtSec, demoState.speed || 1);
  }

  // ---------- 월드맵 경기장 중앙 잔디 위 라이브 5v5 애니메이션 ----------
  const mapSoccer = new Map(); // stadiumId -> { matchNo, players[], ball, hud }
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
          const players = [];
          for (let i = 0; i < 10; i++) {
            const club = i < 5 ? info.home : info.away;
            const m = L.marker([st.lat, st.lng], {
              interactive: false, zIndexOffset: 420,
              icon: L.divIcon({
                className: "",
                html: `<div class="soccer-map-p" style="--sc:${club.color}"><img src="${club.sprite}" alt="" /></div>`,
                iconSize: [28, 28], iconAnchor: [14, 22]
              })
            }).addTo(map);
            players.push(m);
          }
          const ball = L.marker([st.lat, st.lng], {
            interactive: false, zIndexOffset: 440,
            icon: L.divIcon({ className: "", html: `<div class="soccer-map-ball">⚽</div>`, iconSize: [18, 18], iconAnchor: [9, 9] })
          }).addTo(map);
          const scoreMarker = L.marker(geoOff(st, 0, -34), {
            interactive: false, zIndexOffset: 460,
            icon: L.divIcon({ className: "", html: `<div class="soccer-map-score">⚽ 0 : 0</div>`, iconSize: [160, 22], iconAnchor: [80, 11] })
          }).addTo(map);
          ms = { matchNo: matchKey, info, sim, players, ball, scoreMarker };
          mapSoccer.set(st.id, ms);
        }
        const snap = ms.sim.sample(t);
        snap.players.forEach((p, idx) => {
          ms.players[idx].setLatLng(geoOff(st, p.x * 56, p.y * 25));
        });
        ms.ball.setLatLng(geoOff(st, snap.bx * 56, snap.by * 25));
        const scEl = ms.scoreMarker.getElement()?.querySelector(".soccer-map-score");
        if (scEl) scEl.textContent = `${useDemo ? "🎬 " : "⚽ "}${ms.info.home.emoji}${snap.curH} : ${snap.curA}${ms.info.away.emoji} · ${snap.clockStr}`;
      }
    }
    for (const id of [...mapSoccer.keys()]) {
      if (!activeIds.has(id)) clearMapSoccer(id);
    }
  }
  setInterval(() => { try { tickMapSoccer(); } catch (_) {} }, 180);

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
      const st = active.map((s) => ({ s, d: ctx.distMeters(state.pos.lat, state.pos.lng, s.lat, s.lng) })).sort((a, b) => a.d - b.d)[0].s;
      const info = computeSoccerMatch(st.id, cur);
      ctx.showBanner(`⚽ 마이월드 사커리그 킥오프! ${info.home.emoji}${info.home.name} vs ${info.away.emoji}${info.away.name} (전반1분·휴식15초·후반1분)`, 6500, "ok");
    }
  }, 1500);

  setTimeout(() => settleAndClaimSoccer(true), 8000);
  setInterval(() => { if (state.authenticated && !document.hidden) settleAndClaimSoccer(false); }, 60000);

  return {
    renderSoccerModal,
    stopCanvas: () => cancelAnimationFrame(canvasRaf),
    settleAndClaimSoccer,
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
