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

// ---------- 5v5 고퀄리티 패스·드리블·슈팅·다이빙 시뮬레이터 (전반 60s · 휴식 15s · 후반 60s) ----------
const simCache = new Map();
const JERSEY_NUMS = [1, 4, 6, 9, 10];

function buildSoccerSim(stadiumId, matchNo, matchInfo) {
  const key = `${stadiumId}:${matchNo}:${matchInfo.hg}-${matchInfo.ag}`;
  if (simCache.has(key)) return simCache.get(key);
  const R = rng(md5(`${stadiumId}:soccer_sim:${matchNo}`));
  const { home, away, hg, ag } = matchInfo;

  // 골 시점 분배 (전반 8~54초, 후반 83~129초 · 최소 6.5초 간격)
  const goals = [];
  for (let i = 0; i < hg; i++) {
    const inH2 = R() > 0.48;
    const t = inH2 ? (83 + R() * 44) : (8 + R() * 45);
    const pIdx = [3, 4, 2, 4][Math.floor(R() * 4)];
    goals.push({ t, side: 0, pIdx, scorer: `${home.short} #${JERSEY_NUMS[pIdx]}` });
  }
  for (let i = 0; i < ag; i++) {
    const inH2 = R() > 0.48;
    const t = inH2 ? (83 + R() * 44) : (8 + R() * 45);
    const pIdx = [3, 4, 2, 4][Math.floor(R() * 4)];
    goals.push({ t, side: 1, pIdx, scorer: `${away.short} #${JERSEY_NUMS[pIdx]}` });
  }
  goals.sort((a, b) => a.t - b.t);
  for (let i = 1; i < goals.length; i++) {
    if (goals[i].t - goals[i - 1].t < 6.5) {
      goals[i].t = Math.min(goals[i].t < 60 ? 57 : 131, goals[i - 1].t + 6.5);
    }
  }

  // 포메이션 기본 좌표 (flip=1일 때 홈=좌[-1]→우[+1])
  const homeForm = [[-0.89, 0], [-0.52, -0.44], [-0.52, 0.44], [-0.14, -0.32], [-0.08, 0.30]];
  const awayForm = [[0.89, 0], [0.52, -0.44], [0.52, 0.44], [0.14, -0.32], [0.08, 0.30]];

  // 실제 패스·드리블·슈팅 세그먼트 생성
  const plays = [];
  const events = [
    { t: 0.2, kind: "whistle", text: `📢 킥오프! ${home.emoji}${home.name} vs ${away.emoji}${away.name} 전반전 시작!` }
  ];

  function genHalfPlays(startT, endT, halfFlip) {
    let curT = startT;
    let side = halfFlip === 1 ? 0 : 1;
    let carrier = 4;
    let px = 0, py = 0;
    const halfGoals = goals.filter((g) => g.t >= startT && g.t <= endT);
    let gIdx = 0;

    while (curT < endT - 0.5) {
      const nextG = halfGoals[gIdx];
      // 골 시점 직전이면 완벽한 스루패스 → 파워 슈팅 → 골 시퀀스 삽입!
      if (nextG && curT >= nextG.t - 3.6) {
        const atkSide = nextG.side;
        const atkDir = (atkSide === 0 ? 1 : -1) * halfFlip;
        const passer = nextG.pIdx === 4 ? 3 : 4;
        const passX = atkDir * (0.28 + R() * 0.14);
        const passY = (R() - 0.5) * 0.72;
        const shootX = atkDir * (0.64 + R() * 0.12);
        const shootY = (R() - 0.5) * 0.48;
        const goalY = (R() - 0.5) * 0.24;
        const tPass = Math.max(curT, nextG.t - 2.6);
        const tShoot = nextG.t - 0.85;

        // 1) 스루패스
        plays.push({ kind: "pass", side: atkSide, fromIdx: passer, toIdx: nextG.pIdx, t0: curT, t1: tPass, x0: px, y0: py, x1: passX, y1: passY, arc: 5 });
        // 2) 슈팅 돌파 드리블
        plays.push({ kind: "dribble", side: atkSide, fromIdx: nextG.pIdx, toIdx: nextG.pIdx, t0: tPass, t1: tShoot, x0: passX, y0: passY, x1: shootX, y1: shootY, arc: 2 });
        // 3) 파이어 파워 슛 → 골!
        plays.push({ kind: "goal_shot", side: atkSide, fromIdx: nextG.pIdx, toIdx: 0, t0: tShoot, t1: nextG.t, x0: shootX, y0: shootY, x1: atkDir * 0.99, y1: goalY, arc: 14, goal: nextG });
        // 4) 골 세리머니 & 센터 복귀
        const tReset = Math.min(endT, nextG.t + 2.6);
        plays.push({ kind: "celebrate", side: atkSide, fromIdx: nextG.pIdx, toIdx: nextG.pIdx, t0: nextG.t, t1: tReset, x0: atkDir * 0.99, y0: goalY, x1: 0, y1: 0, arc: 0, goal: nextG });

        curT = tReset;
        side = 1 - atkSide;
        carrier = 4;
        px = 0; py = 0;
        gIdx++;
        continue;
      }

      const maxDur = nextG ? Math.min(2.4, Math.max(0.8, nextG.t - 3.6 - curT)) : Math.min(2.4, endT - curT);
      if (maxDur < 0.6) { curT = endT; break; }

      const atkDir = (side === 0 ? 1 : -1) * halfFlip;
      const roll = R();
      if (roll < 0.36) {
        // 드리블 전진
        const dur = Math.min(maxDur, 1.3 + R() * 0.9);
        const nx = Math.max(-0.82, Math.min(0.82, px + atkDir * (0.16 + R() * 0.24)));
        const ny = Math.max(-0.78, Math.min(0.78, py + (R() - 0.5) * 0.45));
        plays.push({ kind: "dribble", side, fromIdx: carrier, toIdx: carrier, t0: curT, t1: curT + dur, x0: px, y0: py, x1: nx, y1: ny, arc: 2 });
        px = nx; py = ny; curT += dur;
      } else if (roll < 0.78) {
        // 패스 연결 (동료에게 정확히 전달)
        const dur = Math.min(maxDur, 0.85 + R() * 0.55);
        const target = [1, 2, 3, 4].filter((x) => x !== carrier)[Math.floor(R() * 3)];
        const baseF = (side === 0 ? homeForm[target] : awayForm[target]);
        const nx = Math.max(-0.80, Math.min(0.80, baseF[0] * halfFlip + atkDir * (0.15 + R() * 0.28)));
        const ny = Math.max(-0.76, Math.min(0.76, baseF[1] + (R() - 0.5) * 0.36));
        plays.push({ kind: "pass", side, fromIdx: carrier, toIdx: target, t0: curT, t1: curT + dur, x0: px, y0: py, x1: nx, y1: ny, arc: R() > 0.6 ? 11 : 3 });
        carrier = target; px = nx; py = ny; curT += dur;
      } else if (roll < 0.91 && px * atkDir > 0.25) {
        // 위협적인 슈팅 + 골키퍼 슈퍼 세이브!
        const dur = Math.min(maxDur, 0.95);
        const targetY = (R() - 0.5) * 0.28;
        plays.push({ kind: "save_shot", side, fromIdx: carrier, toIdx: 0, t0: curT, t1: curT + dur, x0: px, y0: py, x1: atkDir * 0.90, y1: targetY, arc: 12 });
        const tm = side === 0 ? home : away;
        events.push({ t: curT + dur * 0.85, kind: "play", text: `🧤 ${tm.emoji}${tm.short} #${JERSEY_NUMS[carrier]} 강슛! 상대 GK 슈퍼 세이브!!` });
        side = 1 - side; carrier = 1 + Math.floor(R() * 2);
        px = atkDir * 0.84; py = targetY; curT += dur;
      } else {
        // 태클 / 가로채기 (공 소유권 전환)
        const dur = Math.min(maxDur, 0.9);
        const newSide = 1 - side;
        const tackler = 1 + Math.floor(R() * 3);
        const nx = Math.max(-0.75, Math.min(0.75, px + (R() - 0.5) * 0.16));
        const ny = Math.max(-0.74, Math.min(0.74, py + (R() - 0.5) * 0.22));
        plays.push({ kind: "tackle", side: newSide, fromIdx: tackler, toIdx: tackler, t0: curT, t1: curT + dur, x0: px, y0: py, x1: nx, y1: ny, arc: 4 });
        if (R() < 0.35) {
          const tm = newSide === 0 ? home : away;
          events.push({ t: curT + 0.3, kind: "play", text: `💥 ${tm.emoji}${tm.short} #${JERSEY_NUMS[tackler]} 날카로운 태클로 공 탈취!` });
        }
        side = newSide; carrier = tackler; px = nx; py = ny; curT += dur;
      }
    }
  }

  genHalfPlays(0, HALF1_SEC, 1);
  events.push({ t: HALF1_SEC, kind: "ht", text: `⏱️ 전반 종료! 15초간 하프타임 휴식` });
  events.push({ t: HALF1_SEC + HALFTIME_SEC, kind: "whistle", text: `📢 후반전 킥오프! 양 팀 진영을 바꿉니다!` });
  genHalfPlays(HALF1_SEC + HALFTIME_SEC, MATCH_TOTAL_SEC, -1);

  let sh = 0, sa = 0;
  goals.forEach((g) => {
    if (g.side === 0) sh += 1; else sa += 1;
    const tm = g.side === 0 ? home : away;
    events.push({ t: g.t, kind: "goal", side: g.side, text: `⚽ GOOOAL!! ${tm.emoji} ${g.scorer} 환상적인 득점! (${sh} : ${sa})` });
  });
  events.push({
    t: MATCH_TOTAL_SEC,
    kind: "ft",
    text: `🏁 경기 종료! ${home.emoji}${home.short} ${hg} : ${ag} ${away.short}${away.emoji} (${hg > ag ? "홈 승" : hg < ag ? "원정 승" : "무승부"})`
  });
  events.sort((a, b) => a.t - b.t);

  function sample(t) {
    const isHT = t >= HALF1_SEC && t < HALF1_SEC + HALFTIME_SEC;
    const isH2 = t >= HALF1_SEC + HALFTIME_SEC && t < MATCH_TOTAL_SEC;
    const isFT = t >= MATCH_TOTAL_SEC;
    const flip = isH2 ? -1 : 1;

    let curH = 0, curA = 0;
    let recentGoal = null;
    for (const g of goals) {
      if (t >= g.t) { if (g.side === 0) curH++; else curA++; }
      if (t >= g.t && t < g.t + 2.8) recentGoal = g;
    }

    // 현재 재생 중인 플레이 찾기
    let play = null;
    if (!isHT && !isFT && t >= 0) {
      for (let i = 0; i < plays.length; i++) {
        if (t >= plays[i].t0 && t <= plays[i].t1) { play = plays[i]; break; }
      }
    }

    let bx = 0, by = 0, bz = 0, ballPower = 0;
    let activeSide = -1, activeIdx = -1, receiverIdx = -1;
    let gkDiveSide = -1, gkDiveDir = 0;
    let netBulgeSide = 0, netBulgeAmt = 0;
    let shake = 0;

    if (play) {
      const p = Math.max(0, Math.min(1, (t - play.t0) / Math.max(0.05, play.t1 - play.t0)));
      const ease = play.kind === "goal_shot" || play.kind === "save_shot" ? Math.pow(p, 0.85) : (p * (2 - p));
      if (play.kind === "celebrate") {
        bx = p < 0.7 ? play.x0 : 0;
        by = p < 0.7 ? play.y0 * (1 - p * 0.4) : 0;
        bz = 0;
        netBulgeSide = play.x0 > 0 ? 1 : -1;
        netBulgeAmt = Math.max(0, (1 - p * 2.5)) * Math.sin(p * 32) * 10;
        shake = p < 0.25 ? (1 - p * 4) * 6 : 0;
        activeSide = play.side; activeIdx = play.fromIdx;
      } else {
        bx = play.x0 + (play.x1 - play.x0) * ease;
        by = play.y0 + (play.y1 - play.y0) * ease;
        bz = play.kind === "dribble"
          ? Math.abs(Math.sin(t * 14)) * 2.5
          : Math.sin(p * Math.PI) * (play.arc || 6);
        activeSide = play.side;
        activeIdx = p < 0.35 ? play.fromIdx : play.toIdx;
        if (play.kind === "pass") receiverIdx = play.toIdx;
        if (play.kind === "goal_shot" || play.kind === "save_shot") {
          ballPower = 1;
          gkDiveSide = 1 - play.side;
          gkDiveDir = play.y1 >= 0 ? 1 : -1;
          if (play.kind === "save_shot" && p > 0.78) shake = 2.5;
        }
      }
    }

    const players = [];
    for (let s = 0; s < 2; s++) {
      const form = s === 0 ? homeForm : awayForm;
      for (let i = 0; i < 5; i++) {
        let [fx, fy] = form[i];
        fx *= flip;
        let kickP = 0, dive = 0, isCarrier = false;
        if (isHT) {
          fx = (s === 0 ? -0.18 : 0.18) + (s === 0 ? -1 : 1) * i * 0.05;
          fy = -0.86;
        } else if (!isFT && t >= 0) {
          if (i === 0) {
            // 골키퍼
            const targetGkY = Math.max(-0.24, Math.min(0.24, by * 0.42));
            fy = targetGkY;
            if (gkDiveSide === s) {
              dive = gkDiveDir;
              fy = Math.max(-0.30, Math.min(0.30, targetGkY + gkDiveDir * 0.14));
            }
          } else if (play && play.side === s && play.fromIdx === i && (play.kind === "dribble" || play.kind === "tackle")) {
            // 드리블 주자: 공 바로 뒤에서 밀고 나감
            const dirX = Math.sign(play.x1 - play.x0) || (s === 0 ? 1 : -1) * flip;
            fx = bx - dirX * 0.055;
            fy = by;
            isCarrier = true;
          } else if (play && play.side === s && play.fromIdx === i && (play.kind === "pass" || play.kind === "goal_shot" || play.kind === "save_shot")) {
            const p = Math.max(0, Math.min(1, (t - play.t0) / Math.max(0.05, play.t1 - play.t0)));
            fx = play.x0 + (play.x1 - play.x0) * Math.min(0.18, p * 0.28);
            fy = play.y0 + (play.y1 - play.y0) * Math.min(0.18, p * 0.28);
            kickP = p < 0.35 ? (1 - p / 0.35) : 0;
          } else if (play && play.side === s && play.toIdx === i && play.kind === "pass") {
            // 패스 받는 선수: 낙하 지점으로 쇄도
            const p = Math.max(0, Math.min(1, (t - play.t0) / Math.max(0.05, play.t1 - play.t0)));
            fx = fx * (1 - p * 0.85) + play.x1 * (p * 0.85);
            fy = fy * (1 - p * 0.85) + play.y1 * (p * 0.85);
          } else if (play && play.kind === "celebrate" && play.side === s && play.fromIdx === i) {
            // 득점자 세리머니!
            fx = play.x0 * 0.72 + Math.sin(t * 7) * 0.08;
            fy = play.y0 + Math.cos(t * 9) * 0.12;
            isCarrier = true;
          } else {
            // 전술적 위치 이동 (공격 시 전진, 수비 시 압박)
            const isAtk = activeSide === s;
            const shift = isAtk ? 0.42 : 0.36;
            const press = (!isAtk && i === 1 + (Math.floor(t / 4) % 3)) ? 0.68 : shift;
            fx = fx * (1 - press) + bx * press + Math.sin(t * (1.7 + i * 0.25) + s * 3 + i) * 0.06;
            fy = fy * (1 - press) + by * press + Math.cos(t * (1.5 + i * 0.22) + s * 2 + i) * 0.08;
          }
        }
        players.push({
          side: s, idx: i, num: JERSEY_NUMS[i],
          x: Math.max(-0.92, Math.min(0.92, fx)),
          y: Math.max(-0.88, Math.min(0.88, fy)),
          flip: bx < fx, kickP, dive, isCarrier
        });
      }
    }

    const clockStr = t < 0
      ? `킥오프 ${Math.ceil(-t)}초 전`
      : isHT
        ? `하프타임 ${Math.ceil(HALF1_SEC + HALFTIME_SEC - t)}초`
        : isFT
          ? "FT (종료)"
          : isH2
            ? `후반 ${Math.min(90, Math.floor(45 + ((t - 75) / 60) * 45))}'`
            : `전반 ${Math.min(45, Math.floor((t / 60) * 45))}'`;

    return {
      bx, by, bz, ballPower, players, curH, curA, isHT, isH2, isFT, clockStr,
      netBulgeSide, netBulgeAmt, shake, playKind: play?.kind || "",
      goalBanner: recentGoal
    };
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
    participatedMatches.add(`${st.id}:${matchNo}`);
    state.player.consumables.magicStone = Math.max(0, stones - amt);
    ctx.syncProfile?.();
    ctx.SFX.coin();
    const pickLabel = ["🏠 홈 승", "🤝 무승부", "✈️ 원정 승"][pick];
    ctx.showBanner(`⚽ [${pickLabel}] 💎${amt.toLocaleString()}개 응원 완료! 킥오프까지 ${fmtMS(soccerStartSec(matchNo) - nowSec())}`, 4500, "ok");
    ctx.updateHUD();
    ctx.saveLocal();
    bridge.rerenderModal();
  }

  // ---------- 고퀄리티 HiDPI 60fps 브로드캐스트 2D 축구 중계 (v0.253) ----------
  function getClubPlayerUrl(club, pIdx, t, isKicking = false) {
    const prefix = (isKicking && club.kickPrefix) ? club.kickPrefix : club.animPrefix;
    if (prefix && club.animFrames) {
      const spd = isKicking ? 15 : 10;
      const f = Math.floor(Math.max(0, t * spd + pIdx * 1.7)) % club.animFrames;
      return `${prefix}${String(f).padStart(3, "0")}.png`;
    }
    return club.sprite;
  }
  function getClubPlayerImg(club, pIdx, t, isKicking = false) {
    const im = getSpriteImg(getClubPlayerUrl(club, pIdx, t, isKicking));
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
      const ledTxt = `★ ONETORIA SOCCER LEAGUE ★ ${matchInfo.home.emoji} ${matchInfo.home.name} vs ${matchInfo.away.emoji} ${matchInfo.away.name} ★ 💎 ZERO-SUM LIVE ★   `;
      const ledOff = -((t * 42) % 360);
      c.fillText(ledTxt + ledTxt, 28 + ledOff, ledY + ledH / 2);
      c.restore();

      // 3) 고퀄리티 줄무늬 잔디 구장
      const padX = 34, padY = 42, pw = W - padX * 2, ph = H - padY - 22;
      const pCy = padY + ph / 2;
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
        const [px, py] = toPx(p.x, p.y);
        const club = p.side === 0 ? matchInfo.home : matchInfo.away;
        const isKick = p.kickP > 0.05;
        const img = getClubPlayerImg(club, p.idx, t, isKick);
        const moving = !snap.isHT && !snap.isFT && t >= 0;
        const bob = moving ? Math.abs(Math.sin(t * 11 + p.idx * 1.9)) * 3.8 : 0;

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
          c.translate(px, py - bob);
          if (p.dive) c.rotate(p.dive * 0.65);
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
          spawnConfetti(bx, by);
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
        if (canHearSoccer) {
          if (last?.kind === "goal") SoccerAudio.goal();
          else if (last?.kind === "whistle") SoccerAudio.whistle("kickoff");
          else if (last?.kind === "ht") SoccerAudio.whistle("ht");
          else if (last?.kind === "ft") SoccerAudio.whistle("ft");
          else if (last?.kind === "play") SoccerAudio.save();
        }
      }
      if (snap.playKind && snap.playKind !== draw._lastPlay) {
        draw._lastPlay = snap.playKind;
        const canHearSoccer = Boolean(bridge.isNearStadiumForAudio?.(st));
        if (canHearSoccer) {
          if (snap.playKind === "pass") SoccerAudio.kick(false);
          else if (snap.playKind === "goal_shot" || snap.playKind === "save_shot") SoccerAudio.kick(true);
        }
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
            <span>유저 💎${pAmt.toLocaleString()}</span>
            ${seed > 0 ? `<span style="color:#93c5fd;">+🏦${seed.toLocaleString()}</span>` : ""}
            ${myAmt ? `<span class="osp-me">내 응원 💎${myAmt.toLocaleString()}</span>` : ""}
          </div>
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
        <td>💎${poolAmt.toLocaleString()}<br><small>${winCnt > 0 ? `<span class="ht-ok">${winCnt}명 적중</span>` : `<span class="ht-carry">이월</span>`}</small></td>
      </tr>`;
    }).join("");

    body.innerHTML = `
      ${tabBarHtml}
      <div class="relay-top">
        <div><strong>⚽ 마이월드 사커리그</strong><br><small>${esc(st.name)} · 매 1시간 정각 킥오프 · 전반 1분 / 휴식 15초 / 후반 1분 · 영주 세금 10%</small></div>
        <div class="relay-jack">💰 통합 이월 풀<br><b>💎${combinedJackpot.toLocaleString()}</b><small style="display:block;font-size:10px;color:#fde68a;margin-top:1px;">🏃${relayJackpot.toLocaleString()} + ⚽${jackpot.toLocaleString()}</small></div>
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
          <div class="ss-cell"><small>💎 총 풀 (${data?.bettors || 0}명)</small><b>💎${totalPool.toLocaleString()}</b></div>
          <div class="ss-cell"><small>🏆 우승 상금 · 보유💎${stones.toLocaleString()}</small><b style="color:#6ee7b7;">💎${prize.toLocaleString()}</b></div>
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
        placeSoccerBet(st, nxt, pick, amt);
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
              const url = moving ? getClubPlayerUrl(club, p.idx, t, isKick) : club.sprite;
              if (ms.lastFrameSrc[idx] !== url) {
                ms.lastFrameSrc[idx] = url;
                imgEl.src = url;
              }
              const bob = moving ? Math.abs(Math.sin(t * 11 + p.idx * 1.9)) * 3.5 : 0;
              const sc = isKick ? 1.15 : 1;
              const rot = p.dive ? (p.dive * 36) : 0;
              imgEl.style.transform = `translateY(${(-bob).toFixed(1)}px) scaleX(${p.flip ? -1 : 1}) scale(${sc})${rot ? ` rotate(${rot.toFixed(0)}deg)` : ""}`;
            }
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
          if (ms.lastEvCnt >= 0 && evs.length > ms.lastEvCnt) {
            const last = evs[evs.length - 1];
            if (last?.kind === "goal") SoccerAudio.goal();
            else if (last?.kind === "whistle") SoccerAudio.whistle("kickoff");
            else if (last?.kind === "ht") SoccerAudio.whistle("ht");
            else if (last?.kind === "ft") SoccerAudio.whistle("ft");
            else if (last?.kind === "play") SoccerAudio.save();
          }
          ms.lastEvCnt = evs.length;
          if (snap.playKind && snap.playKind !== ms.lastPlay) {
            ms.lastPlay = snap.playKind;
            if (snap.playKind === "pass") SoccerAudio.kick(false);
            else if (snap.playKind === "goal_shot" || snap.playKind === "save_shot") SoccerAudio.kick(true);
          }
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
