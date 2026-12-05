// ============================================================
// 🏟️ 몬스터 이어달리기 배팅 경기장 (적용자: Claude · v0.208)
//  - 영주가 💎마정석 500개로 자기 영지에 경기장 개최 → 활성화 시 10분마다 경기
//  - 몬스터 4마리 × 4팀 이어달리기 (400m · 100m씩 4구간) · 반칙 난무(바나나·다리 걸기·지름길·도핑·깨물기…)
//  - 배팅: 다음 경기 시작 1분 전까지 골드 · 파리뮤추얼(제로섬) 배당 · 영주 세금 10% · 적중자 없으면 상금 이월
//  - 우승팀은 서버 SQL(myworld_relay_winner)과 이 파일의 relayWinner()가 같은 공식으로 계산 → 연출만 브라우저
//  - 서버: supabase/myworld_relay.sql
// ============================================================

// ---------- MD5 (서버 md5()와 같은 결과) ----------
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

// ---------- 서버와 같은 결정적 공식 ----------
export function relayHash(stadiumId, raceNo) { return md5(`${stadiumId}:${raceNo}`); }
export function relayStrengths(stadiumId, raceNo) {
  const h = relayHash(stadiumId, raceNo);
  return [0, 1, 2, 3].map((i) => 50 + (parseInt(h.substr(i * 2, 2), 16) % 51));
}
// v0.218: reveal = 서버가 출발 4초 전에 공개하는 { buffs:[0~100]×4, r:"8자리 hex" } — 없으면 예전 공식(비밀값 적용 전 경기)
export function relayWinner(stadiumId, raceNo, reveal = null) {
  const h = relayHash(stadiumId, raceNo);
  const s = relayStrengths(stadiumId, raceNo);
  const b = [0, 1, 2, 3].map((i) => Math.max(0, Math.min(100, Math.floor(Number(reveal?.buffs?.[i]) || 0))));
  const rHex = reveal?.r && /^[0-9a-f]{8}$/i.test(reveal.r) ? reveal.r : md5(`${h}:win`).substr(0, 8);
  const r = parseInt(rHex, 16) / 4294967296;
  const w = s.map((x, i) => x * x * (1000 + b[i]) * (1000 + b[i]));
  const tot = w.reduce((a, x) => a + x, 0);
  let acc = 0;
  for (let i = 0; i < 4; i++) { acc += w[i]; if (acc >= r * tot) return i; }
  return 3;
}

// ---------- 출전 몬스터 · 팀 ----------
const Q3D = "../assets/images/worldmap/monsters/q3d/";
const ROSTER = [
  ["goblin", "고블린"], ["kobold", "코볼트"], ["orc", "오크"], ["orc2", "해골 오크"], ["orc3", "데몬"], ["pirate", "해골 도적"],
  ["pirate2", "블루 데몬"], ["skeleton", "해골병"], ["thief_king", "닌자"], ["troll", "공룡"], ["troll_warrior", "예티"],
  ["cursed_miner", "저주 광부"], ["forgotten_dead", "해골 마법사"], ["sloth_thief", "나무늘보 도적"], ["rock_golem", "바위 골렘"], ["plague_rat", "역병 쥐"]
];
const TEAM_COLORS = ["#ef4444", "#3b82f6", "#22c55e", "#eab308"];
const TEAM_EMOJI = ["🔴", "🔵", "🟢", "🟡"];
const TEAM_ADJ = ["폭주", "번개", "반칙왕", "막무가내", "꼼수", "야반도주", "새치기", "깡패", "얌체", "광란", "역주행", "비겁"];
const TEAM_NOUN = ["질주단", "레이서즈", "특공대", "패밀리", "원정대", "폭주족", "갱단", "클럽"];

export function relayTeams(stadiumId, raceNo) {
  const h = relayHash(stadiumId, raceNo);
  const str = relayStrengths(stadiumId, raceNo);
  // 16종 몬스터를 경기마다 섞어서 4마리씩 4팀 (중복 없음)
  const R = rng(md5(`${h}:roster`));
  const pool = ROSTER.slice();
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return [0, 1, 2, 3].map((t) => {
    const th = md5(`${h}:team${t}`);
    const runners = pool.slice(t * 4, t * 4 + 4).map(([key, name]) => ({ key, name }));
    const name = `${TEAM_ADJ[parseInt(th.substr(2, 2), 16) % TEAM_ADJ.length]} ${runners[0].name} ${TEAM_NOUN[parseInt(th.substr(4, 2), 16) % TEAM_NOUN.length]}`;
    return { idx: t, name, color: TEAM_COLORS[t], emoji: TEAM_EMOJI[t], strength: str[t], runners };
  });
}
const spriteUrl = (key, anim, f) => `${Q3D}${key}/${anim}_${String(f % (anim === "hit" ? 3 : 6)).padStart(3, "0")}.png`;

// ---------- 경기 시뮬레이션 (결정적 · 우승팀은 relayWinner로 고정) ----------
function rng(seedHex) {
  let a = parseInt(seedHex.substr(0, 8), 16) >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const DT = 0.1;
export const RACE_DIST = 400;
export function simulateRace(stadiumId, raceNo, reveal = null) {
  const teams = relayTeams(stadiumId, raceNo);
  const sw = Number(reveal?.winner);
  const W = reveal && reveal.winner != null && Number.isInteger(sw) && sw >= 0 && sw <= 3 ? sw : relayWinner(stadiumId, raceNo, reveal);
  const cheer = [0, 1, 2, 3].map((i) => 1 + Math.max(0, Math.min(100, Number(reveal?.buffs?.[i]) || 0)) / 1000); // 📣 응원 버프(최대 +10%)
  const R = rng(md5(`${relayHash(stadiumId, raceNo)}:sim`));
  const st = teams.map((t) => ({ dist: 0, leg: 0, stun: 0, slow: 0, slowMul: 1, boost: 0, pass: 0, done: false, finishT: null, legSpd: [0, 1, 2, 3].map(() => 0.93 + R() * 0.14) }));
  const frames = [];
  const events = [];
  const ev = (t, text, team, kind = "foul") => events.push({ t: Math.round(t * 10) / 10, text, team, kind });
  let t = 0;
  let order = 0;
  const holdMsg = new Set();
  // 부정 출발
  st.forEach((s, i) => { if (R() < 0.18) { s.stun = 1.0; ev(0.2, `🤸 ${teams[i].emoji} ${teams[i].runners[0].name}, 부정 출발로 1초 페널티!`, i); } });
  while (t < 150 && st.some((s) => !s.done)) {
    const lead = Math.max(...st.map((s) => s.dist));
    st.forEach((s, i) => {
      if (s.done) return;
      if (s.pass > 0) { s.pass -= DT; return; }
      if (s.stun > 0) { s.stun -= DT; return; }
      const runner = teams[i].runners[s.leg];
      const legProg = (s.dist - s.leg * 100) / 100;
      let spd = (7.2 + ((teams[i].strength - 50) / 50) * 1.6) * cheer[i] * s.legSpd[s.leg] * (1 - 0.12 * legProg * legProg);
      if (s.slow > 0) { s.slow -= DT; spd *= s.slowMul; }
      if (s.boost > 0) { s.boost -= DT; spd *= 1.45; }
      // 🔥 막판 연출: 우승팀이 뒤처지면 스퍼트, 앞선 팀엔 막판 반칙이 쏟아짐
      if (i === W && s.dist < lead - 1 && s.dist > 220) spd *= 1.22;
      s.dist += spd * DT;
      // 반칙·사건 (초당 약 6%)
      if (R() < 0.06 * DT * 10 / 10) {
        const others = st.map((o, j) => ({ o, j })).filter((x) => x.j !== i && !x.o.done);
        const ahead = others.filter((x) => x.o.dist > s.dist).sort((a, b) => a.o.dist - b.o.dist)[0];
        const near = others.filter((x) => Math.abs(x.o.dist - s.dist) < 4)[0];
        const roll = R();
        const me = `${teams[i].emoji} ${runner.name}`;
        if (roll < 0.17 && ahead) { ahead.o.slow = 1.6; ahead.o.slowMul = 0.45; ev(t, `🍌 ${me}의 바나나 투척! ${teams[ahead.j].emoji} 미끄덩~`, i); }
        else if (roll < 0.32 && near) { near.o.stun = 1.2; ev(t, `🦵 ${me}, 옆 레인 ${teams[near.j].emoji} 다리 걸기! 와장창!`, i); }
        else if (roll < 0.46) {
          s.dist += 6; ev(t, `💨 ${me}, 잔디밭 가로질러 지름길!`, i);
          if (R() < 0.5) { s.dist = Math.max(s.leg * 100, s.dist - 12); ev(t + 0.3, `🚩 심판 적발! ${teams[i].emoji} 12m 뒤로!`, i, "ref"); }
        } else if (roll < 0.58) {
          s.boost = 2.0; ev(t, `🧪 ${me}, 수상한 물약 꿀꺽! 폭주!`, i);
          if (R() < 0.3) { s.boost = 0; s.stun = 1.5; ev(t + 0.5, `🚩 도핑 적발! ${teams[i].emoji} 1.5초 정지!`, i, "ref"); }
        } else if (roll < 0.68 && near) { near.o.stun = 1.0; s.stun = 0.5; ev(t, `🦷 ${me}, ${teams[near.j].emoji}를 콱 깨물기! 둘 다 멈칫`, i); }
        else if (roll < 0.78 && ahead) { ahead.o.stun = 0.8; ev(t, `🪨 ${me}의 돌멩이 저격! ${teams[ahead.j].emoji} 비틀`, i); }
        else if (roll < 0.86 && ahead) { ahead.o.slow = 1.5; ahead.o.slowMul = 0.6; ev(t, `🧲 ${me}, ${teams[ahead.j].emoji} 유니폼 잡아당기기!`, i); }
        else if (roll < 0.93) { const v = others[Math.floor(R() * others.length)]; if (v) { v.o.slow = 1.2; v.o.slowMul = 0.5; ev(t, `🐀 관중석에서 쥐 난입! ${teams[v.j].emoji} 화들짝`, v.j, "chaos"); } }
        else { s.slow = 1.0; s.slowMul = 0.6; ev(t, `📣 ${me}, 관중에게 손 흔들다 속도 저하ㅋㅋ`, i, "chaos"); }
      }
      // 우승팀보다 먼저 결승선에 닿으려 하면 막판 사고
      if (i !== W && !st[W].done && s.dist >= RACE_DIST - 1.5) {
        s.dist = RACE_DIST - 1.5;
        if (!holdMsg.has(i)) { holdMsg.add(i); s.stun = 1.4; ev(t, `😱 ${me0(teams, i, s)} 결승선 앞에서 ${pick(R, ["바나나를 밟았다!", "신발이 벗겨졌다!", "관중에게 손 흔들다 넘어졌다!", "바통을 떨어뜨렸다!"])}`, i, "drama"); }
      }
      // 바통 터치
      const legEnd = (s.leg + 1) * 100;
      if (s.dist >= legEnd) {
        if (s.leg >= 3) {
          s.dist = RACE_DIST; s.done = true; s.finishT = t; order += 1; s.rank = order;
          ev(t, order === 1 ? `🏁 ${teams[i].emoji} ${teams[i].name} 1등으로 골인!!!` : `🏁 ${teams[i].emoji} ${order}등 골인`, i, order === 1 ? "win" : "finish");
        } else {
          s.dist = legEnd; s.leg += 1;
          const drop = R() < 0.12;
          s.pass = drop ? 1.8 : 0.5;
          ev(t, drop ? `🤦 ${teams[i].emoji} 바통을 떨어뜨렸다! 줍는 중…` : `🔁 ${teams[i].emoji} ${teams[i].runners[s.leg].name}에게 바통 터치!`, i, drop ? "foul" : "pass");
          if (!drop && R() < 0.12) {
            const v = st.map((o, j) => ({ o, j })).find((x) => x.j !== i && !x.o.done && Math.abs(x.o.dist - s.dist) < 6);
            if (v) { v.o.pass = (v.o.pass || 0) + 0.8; ev(t, `🎽 ${teams[i].emoji} 옆 팀 ${teams[v.j].emoji} 바통을 툭 쳐서 방해!`, i); }
          }
        }
      }
    });
    frames.push(st.map((s) => [Math.round(s.dist * 10) / 10, s.leg, s.stun > 0 || s.pass > 0 ? 1 : 0, s.done ? 1 : 0]));
    t += DT;
  }
  const ranking = st.map((s, i) => ({ i, r: s.rank || 9, ft: s.finishT })).sort((a, b) => a.r - b.r);
  return { teams, winner: W, frames, events, duration: t, ranking };
}
function me0(teams, i, s) { return `${teams[i].emoji} ${teams[i].runners[Math.min(3, s.leg)].name},`; }
function pick(R, arr) { return arr[Math.floor(R() * arr.length)]; }

// ---------- 시간표 ----------
export const RACE_PERIOD = 600;
export function raceStartSec(raceNo) { return raceNo * RACE_PERIOD; }
export function nextRaceNo(nowSec) { return Math.floor(nowSec / RACE_PERIOD) + 1; }
export function currentRaceNo(nowSec) { return Math.floor(nowSec / RACE_PERIOD); }

// ---------- UI ----------
export function initRelayStadium(ctx) {
  const { $, getSupabase, state, map, L } = ctx;
  let serverOffset = 0; // 서버시각 - 로컬시각 (초)
  const nowSec = () => Date.now() / 1000 + serverOffset;
  let stadiums = [];
  const stadiumMarkers = new Map();
  let openStadium = null;
  let modalTimer = null;
  let rafId = 0;
  const simCache = new Map();
  let lastState = null;
  let lastClaimAt = 0;
  const imgCache = new Map();
  const img = (src) => { if (!imgCache.has(src)) { const im = new Image(); im.src = src; imgCache.set(src, im); } return imgCache.get(src); };

  const sb = () => (state.authenticated ? getSupabase() : null);

  async function loadStadiums() {
    const s = sb();
    if (!s) return;
    try {
      const { data, error } = await s.from("myworld_relay_stadiums").select("id, owner_id, owner_name, tile_key, lat, lng, name, active, jackpot, races_settled").limit(300);
      if (error) { stadiums = []; return; }
      stadiums = data || [];
      renderStadiumMarkers();
    } catch (_) {}
  }

  function renderStadiumMarkers() {
    const keep = new Set();
    stadiums.forEach((st) => {
      keep.add(st.id);
      const html = `<div class="wm-marker relay-stadium${st.active ? " on" : ""}"><img class="struct-img" src="../assets/images/worldmap/relay/stadium.png" style="width:66px;height:66px;" alt="경기장" />
        <div class="wm-name-plate ${st.owner_id === state.userId ? "player" : "boss"}">🏟️ ${st.active ? "이어달리기 경기 중" : "경기장 휴업"}${st.jackpot > 0 ? ` · 💰${Number(st.jackpot).toLocaleString()}` : ""}</div></div>`;
      const icon = L.divIcon({ className: "", html, iconSize: [80, 84], iconAnchor: [40, 70] });
      let mk = stadiumMarkers.get(st.id);
      if (!mk) {
        mk = L.marker([st.lat, st.lng], { icon, zIndexOffset: 410 }).addTo(map);
        mk.on("click", (e) => { L.DomEvent.stopPropagation(e); openRelayModal(st.id); });
        stadiumMarkers.set(st.id, mk);
      } else mk.setIcon(icon);
    });
    for (const [id, mk] of stadiumMarkers) if (!keep.has(id)) { try { map.removeLayer(mk); } catch (_) {} stadiumMarkers.delete(id); }
  }

  function nearestActive() {
    const list = stadiums.filter((s) => s.active);
    if (!list.length) return null;
    return list.map((s) => ({ s, d: ctx.distMeters(state.pos.lat, state.pos.lng, s.lat, s.lng) })).sort((a, b) => a.d - b.d)[0].s;
  }

  // 🔒 결과 공개 캐시 (v0.218): 출발 4초 전부터 서버가 팀별 📣응원 버프 + 비밀 추첨값 + 우승팀을 알려 줌
  const reveals = new Map(); // "id:race" -> { reveal, final, busy, nextTry }
  function revealFor(stadiumId, raceNo) {
    const key = `${stadiumId}:${raceNo}`;
    let e = reveals.get(key);
    if (!e) {
      e = { reveal: null, final: false, busy: false, nextTry: 0 };
      reveals.set(key, e);
      if (reveals.size > 40) reveals.delete(reveals.keys().next().value);
    }
    const t = nowSec() - raceStartSec(raceNo);
    if (!e.final && !e.busy && t >= -4 && t < 120 && Date.now() >= e.nextTry) {
      const s = sb();
      if (!s) { if (t > 3) e.final = true; return e; }
      e.busy = true;
      s.rpc("myworld_relay_reveal", { p_stadium: stadiumId, p_race: raceNo }).then(({ data, error }) => {
        e.busy = false;
        if (data?.ok) { e.reveal = { buffs: data.buffs || [0, 0, 0, 0], r: data.r, winner: data.winner }; e.final = true; }
        else if (error && /myworld_relay_reveal|schema cache|does not exist/i.test(String(error.message || ""))) e.final = true; // 서버 SQL 적용 전 → 예전 공식
        else e.nextTry = Date.now() + 1500;
      }, () => { e.busy = false; e.nextTry = Date.now() + 2000; });
    }
    return e;
  }
  function getSim(stadiumId, raceNo) {
    const e = revealFor(stadiumId, raceNo);
    const key = `${stadiumId}:${raceNo}:${e.reveal ? `${e.reveal.r}:${e.reveal.buffs}:${e.reveal.winner}` : "base"}`;
    let sim = simCache.get(key);
    if (!sim) {
      sim = simulateRace(stadiumId, raceNo, e.reveal);
      simCache.set(key, sim);
      if (simCache.size > 8) simCache.delete(simCache.keys().next().value);
    }
    return sim;
  }

  async function fetchState(stadiumId, raceNo) {
    const s = sb();
    if (!s) return null;
    try {
      const { data, error } = await s.rpc("myworld_relay_state", { p_stadium: stadiumId, p_race: raceNo });
      if (error || !data?.ok) return null;
      if (data.server_now) serverOffset = Number(data.server_now) - Date.now() / 1000;
      return data;
    } catch (_) { return null; }
  }

  // 미정산 경기 정산 + 배당·세금 수령 → 골드 지급
  async function settleAndClaim(force = false) {
    const s = sb();
    if (!s || (!force && Date.now() - lastClaimAt < 45000)) return;
    lastClaimAt = Date.now();
    try {
      const { data: pend } = await s.rpc("myworld_relay_my_pending");
      for (const p of (Array.isArray(pend) ? pend : [])) {
        if (nowSec() >= raceStartSec(p.race_no) + 90) { try { await s.rpc("myworld_relay_settle", { p_stadium: p.stadium_id, p_race: p.race_no }); } catch (_) {} }
      }
      // 내 경기장 지난 경기도 정산(세금 발생)
      const mine = stadiums.find((x) => x.owner_id === state.userId);
      if (mine) {
        const cur = currentRaceNo(nowSec());
        const last = nowSec() >= raceStartSec(cur) + 90 ? cur : cur - 1;
        try { await s.rpc("myworld_relay_settle", { p_stadium: mine.id, p_race: last }); } catch (_) {}
      }
      const { data } = await s.rpc("myworld_relay_claim");
      if (data?.ok && Number(data.total) > 0) {
        const items = data.items || [];
        const win = items.filter((x) => x.kind === "win").reduce((a, x) => a + Number(x.amount), 0);
        const tax = items.filter((x) => x.kind === "tax").reduce((a, x) => a + Number(x.amount), 0);
        if (win > 0) ctx.creditGp(win, "myworld_relay_win", "이어달리기 배당 적중");
        if (tax > 0) ctx.creditGp(tax, "myworld_relay_tax", "경기장 영주 세금 10%");
        ctx.flushGpDeltaToDb(true);
        ctx.SFX.enchantOk();
        if (win > 0) ctx.launchEnchantFireworks(`🏟️ 이어달리기 적중!! +${win.toLocaleString()} 골드`);
        ctx.showBanner(`🏟️ ${win > 0 ? `배당 적중 +${win.toLocaleString()} 골드` : ""}${win > 0 && tax > 0 ? " · " : ""}${tax > 0 ? `영주 세금 +${tax.toLocaleString()} 골드` : ""}`, 6000, "ok");
        ctx.updateHUD();
        ctx.saveLocal();
      }
    } catch (_) {}
  }

  function teamCardHtml(team, pools, totalPool, jackpot, mineBets, canBet) {
    const pool = Number(pools?.[team.idx]?.pool || 0);
    // v0.217: 이월 상금을 시스템이 4팀에 균등 배팅(세금 없음) → 배당 = 상금 풀 ÷ (유저 판돈 + 시스템 몫)
    const seed = Math.floor(Number(jackpot || 0) / 4);
    const prize = Math.floor(totalPool * 0.9) + seed * 4;
    const odds = pool + seed > 0 ? prize / (pool + seed) : null;
    const mine = mineBets.filter((b) => b.team === team.idx).reduce((a, b) => a + Number(b.amount), 0);
    const stars = Math.round(((team.strength - 50) / 50) * 4) + 1;
    return `
      <div class="relay-team" style="--tc:${team.color}">
        <div class="rt-head"><strong>${team.emoji} ${team.name}</strong><span class="rt-odds">${odds ? `배당 ×${odds.toFixed(2)}` : "배당 —"}</span></div>
        <div class="rt-runners">${team.runners.map((r, i) => `<div class="rt-r"><img src="${spriteUrl(r.key, "idle", 0)}" alt="" /><small>${i + 1}. ${r.name}</small></div>`).join("")}</div>
        <div class="rt-meta">전력 ${"★".repeat(stars)}${"☆".repeat(5 - stars)} · 판돈 ${pool.toLocaleString()}${seed ? ` <span style="color:#93c5fd">+🏦${seed.toLocaleString()}</span>` : ""}${mine ? ` · <b style="color:#fde047">내 배팅 ${mine.toLocaleString()}</b>` : ""}</div>
        ${canBet ? `<button class="m-mini relay-bet-btn" data-team="${team.idx}" type="button">${team.emoji} 이 팀에 배팅</button>` : ""}
      </div>`;
  }

  function fmtMS(sec) { sec = Math.max(0, Math.floor(sec)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`; }

  async function renderModal() {
    const body = $("relayBody");
    if (!body) return;
    const ns = nowSec();
    const st = stadiums.find((x) => x.id === openStadium) || null;
    const myStadium = stadiums.find((x) => x.owner_id === state.userId) || null;
    if (!st) {
      const terr = state.territories[ctx.latLngToTile(state.pos.lat, state.pos.lng, ctx.TILE_ZOOM).key];
      const canHost = terr && terr.ownerId === state.userId && !myStadium;
      const stones = Math.floor(state.player?.consumables?.magicStone || 0);
      body.innerHTML = `
        <div class="info-box">🏟️ <strong>몬스터 이어달리기</strong> — 몬스터 4마리가 한 팀이 되어 400m를 이어 달립니다. 바나나·다리 걸기·지름길·도핑… <strong>반칙이 난무!</strong><br>
        배팅 마감 뒤 1분은 <strong>📣 응원 타임</strong> — 응원할 팀을 연타하면 그 팀 선수들이 힘을 받습니다!<br>
        경기 시작 1분 전까지 이길 팀에 골드를 걸면, 맞힌 사람들이 판돈(세금 10% 제외)을 건 금액 비율대로 나눠 가집니다. 아무도 못 맞히면 상금이 다음 경기로 쌓입니다.</div>
        ${stadiums.filter((x) => x.active || x.owner_id === state.userId).length ? `<div class="info-box"><strong>경기장</strong>${stadiums.filter((x) => x.active || x.owner_id === state.userId).map((x) => `<div class="gear-row"><div style="flex:1;">🏟️ ${escapeHtml(x.name)}<br><small>영주 ${escapeHtml(x.owner_name)} · 이월 상금 ${Number(x.jackpot).toLocaleString()} · ${Math.round(ctx.distMeters(state.pos.lat, state.pos.lng, x.lat, x.lng)).toLocaleString()}m</small></div><button class="m-mini" data-open-stadium="${x.id}" type="button">${x.owner_id === state.userId ? (x.active ? "👑 관리" : "👑 관리 (휴업 중)") : "입장"}</button></div>`).join("")}</div>` : `<div class="info-box" style="text-align:center;">아직 열린 경기장이 없습니다.</div>`}
        ${myStadium ? "" : `<div class="info-box"><strong>👑 경기장 개최 (영주 전용)</strong><br><small>내 영지 안에서 💎마정석 500개로 경기장을 세웁니다(1인 1개). 경기마다 판돈의 10%가 <b>그 영지 영주</b>에게 세금으로 들어갑니다.</small><br>
          <button class="m-btn gold" id="relayHostBtn" type="button" ${canHost && stones >= 500 ? "" : "disabled"}>🏟️ 여기에 경기장 개최 (💎 ${stones}/500)</button>
          ${canHost ? "" : `<small style="color:#fca5a5;display:block;margin-top:4px;">내 영지 칸 안에 서 있어야 개최할 수 있습니다.</small>`}</div>`}`;
      body.querySelectorAll("[data-open-stadium]").forEach((b) => { b.onclick = () => openRelayModal(b.dataset.openStadium); });
      const hb = $("relayHostBtn");
      if (hb) hb.onclick = hostStadium;
      return;
    }
    const nxt = nextRaceNo(ns);
    const cur = currentRaceNo(ns);
    const curStart = raceStartSec(cur);
    const live = st.active && ns - curStart < 95; // 경기 중계 구간
    const betCloseIn = raceStartSec(nxt) - 60 - ns;
    const canBet = st.active && betCloseIn > 0;
    const data = await fetchState(st.id, nxt);
    lastState = data;
    if (lastState) lastState._race = nxt;
    if (data?.stadium) Object.assign(st, data.stadium);
    const teams = relayTeams(st.id, nxt);
    const pools = data?.pools || [];
    const totalPool = pools.reduce((a, p) => a + Number(p.pool || 0), 0);
    const mine = data?.mine || [];
    const hist = data?.history || [];
    const isOwner = st.owner_id === state.userId;
    body.innerHTML = `
      <div class="relay-top">
        <div><strong>🏟️ ${escapeHtml(st.name)}</strong><br><small>영주 ${escapeHtml(st.owner_name)} · 세금 10% · ${st.active ? "🟢 10분마다 경기" : "⚫ 휴업 중"}</small></div>
        <div class="relay-jack">💰 이월 상금<br><b>${Number(st.jackpot || 0).toLocaleString()}</b></div>
      </div>
      ${isOwner ? `<div class="info-box" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;"><span style="flex:1;min-width:120px;">👑 내 경기장 · 정산 ${st.races_settled || 0}경기</span><button class="m-mini" id="relayMoveBtn" type="button" title="지금 서 있는 내 영지 자리로 경기장을 옮깁니다">📍 여기로 이전</button><button class="m-mini" id="relayToggleBtn" type="button">${st.active ? "⏸️ 휴업" : "▶️ 활성화"}</button></div>` : ""}
      <button class="m-btn ${live ? "gold" : "ghost"}" id="relayWatchBtn" type="button">📺 ${live ? `지금 제 ${cur % 10000}경기 생중계 중 — ` : ""}${ctx.distMeters(state.pos.lat, state.pos.lng, st.lat, st.lng) > 250 ? "경기장으로 워프" : "지도에서 보기"}</button>
      <div class="info-box relay-next">
        <strong>다음 경기 #${nxt % 10000}</strong> · 시작까지 <b id="relayStartIn">${fmtMS(raceStartSec(nxt) - ns)}</b>
        · ${canBet ? `배팅 마감까지 <b id="relayCloseIn" style="color:#fde047;">${fmtMS(betCloseIn)}</b>` : `<b style="color:#fca5a5;">배팅 마감</b>${st.active && raceStartSec(nxt) - ns > 5 ? ` · <b style="color:#fdba74;">📣 응원 타임! 오른쪽 아래 응원판을 연타</b>` : ""}`}
        <br><small>총 판돈 ${totalPool.toLocaleString()} · 참가 ${data?.bettors || 0}명 · 우승 상금 풀 ${(Math.floor(totalPool * 0.9) + Math.floor(Number(st.jackpot || 0) / 4) * 4).toLocaleString()}${Number(st.jackpot) >= 4 ? ` <span style="color:#93c5fd">(🏦 이월 상금 ${Number(st.jackpot).toLocaleString()}을 시스템이 4팀에 ${Math.floor(Number(st.jackpot) / 4).toLocaleString()}씩 균등 배팅)</span>` : ""}</small>
      </div>
      ${data ? "" : `<div class="info-box" style="color:#fca5a5;">⚠️ 서버 경기 정보를 불러오지 못했습니다 (경기장 서버 준비 중일 수 있어요).</div>`}
      ${canBet ? `<div class="relay-amount"><span>배팅 금액</span><input id="relayAmount" type="number" min="100" max="200000" step="100" value="1000" />
        ${[1000, 5000, 20000].map((v) => `<button class="m-mini" data-amt="${v}" type="button">${v.toLocaleString()}</button>`).join("")}</div>` : ""}
      <div class="relay-teams">${teams.map((t) => teamCardHtml(t, pools, totalPool, st.jackpot, mine, canBet)).join("")}</div>
      ${hist.length ? `<div class="info-box"><strong>최근 결과</strong><div class="relay-hist">${hist.map((h) => `<span title="판돈 ${Number(h.pool).toLocaleString()}">#${h.race_no % 10000} ${TEAM_EMOJI[h.winner]}${h.winners ? "" : " (이월)"}</span>`).join("")}</div></div>` : ""}
      <small style="color:#94a3b8;display:block;">※ 우승팀은 팀 전력·📣응원 열기와 서버 비밀 추첨값으로 출발 직전에 결정되고(배팅 마감 전엔 아무도 알 수 없음), 반칙은 연출입니다. 🏦 시스템 배팅은 이월 상금으로만 하며 세금이 없고, 시스템 몫은 다음 경기 상금으로 다시 이월됩니다. 1회 100~200,000 골드 · 경기당 1인 최대 500,000 골드.</small>`;
    body.querySelectorAll("[data-amt]").forEach((b) => { b.onclick = () => { const i = $("relayAmount"); if (i) i.value = b.dataset.amt; }; });
    body.querySelectorAll(".relay-bet-btn").forEach((b) => { b.onclick = () => placeBet(st, nxt, Number(b.dataset.team)); });
    const tg = $("relayToggleBtn");
    if (tg) tg.onclick = async () => {
      const s = sb(); if (!s) return;
      const { data: r } = await s.rpc("myworld_relay_set_active", { p_stadium: st.id, p_active: !st.active });
      if (r?.ok) { st.active = r.active; ctx.showBanner(`🏟️ 경기장 ${r.active ? "활성화 — 10분마다 경기가 열립니다" : "휴업"}`, 3500, "ok"); renderStadiumMarkers(); renderModal(); }
    };
    const mvb = $("relayMoveBtn");
    if (mvb) mvb.onclick = () => moveStadium(st);
    const wb = $("relayWatchBtn");
    if (wb) wb.onclick = () => watchOnMap(st);
  }

  async function placeBet(st, raceNo, team) {
    const amt = Math.floor(Number($("relayAmount")?.value || 0));
    if (!(amt >= 100 && amt <= 200000)) return ctx.notifyError("배팅 금액은 100 ~ 200,000 골드입니다.");
    if ((state.gpBalance || 0) < amt) return ctx.notifyError("골드가 부족합니다.");
    if (raceStartSec(raceNo) - 60 - nowSec() <= 0) return ctx.notifyError("⏰ 배팅이 마감되었습니다.");
    const s = sb();
    if (!s) return ctx.notifyError("로그인이 필요합니다.");
    await ctx.flushGpDeltaToDb(true); // 서버 잔액을 최신으로 맞춘 뒤 배팅
    const { data, error } = await s.rpc("myworld_relay_bet", { p_stadium: st.id, p_race: raceNo, p_team: team, p_amount: amt });
    if (error || !data?.ok) {
      const map2 = { betting_closed: "배팅이 마감되었습니다.", gold: "서버 골드 잔액이 부족합니다.", limit: "경기당 최대 500,000 골드까지 걸 수 있습니다.", closed: "휴업 중인 경기장입니다.", too_early: "아직 배팅을 받지 않는 경기입니다." };
      return ctx.notifyError(`🏟️ 배팅 실패: ${map2[data?.error] || error?.message || data?.error || "서버 오류"}`);
    }
    ctx.state.gpBalance = Math.max(0, (state.gpBalance || 0) - amt);
    ctx.queueGpDelta(-amt, "myworld_relay_bet", `이어달리기 #${raceNo % 10000} ${TEAM_EMOJI[team]} 배팅`);
    ctx.flushGpDeltaToDb(true);
    ctx.SFX.coin();
    ctx.showBanner(`🏟️ ${TEAM_EMOJI[team]} 팀에 ${amt.toLocaleString()} 골드 배팅 완료! 경기는 ${fmtMS(raceStartSec(raceNo) - nowSec())} 뒤 시작`, 4000, "ok");
    ctx.updateHUD();
    ctx.saveLocal();
    renderModal();
  }

  async function hostStadium() {
    const terr = state.territories[ctx.latLngToTile(state.pos.lat, state.pos.lng, ctx.TILE_ZOOM).key];
    if (!terr || terr.ownerId !== state.userId) return ctx.notifyError("내 영지 안에서만 경기장을 개최할 수 있습니다.");
    if ((state.player?.consumables?.magicStone || 0) < 500) return ctx.notifyError("💎 마정석 500개가 필요합니다.");
    if (!window.confirm("💎 마정석 500개로 이 자리에 몬스터 이어달리기 경기장을 개최할까요? (1인 1경기장)")) return;
    const s = sb();
    if (!s) return ctx.notifyError("로그인이 필요합니다.");
    const { data, error } = await s.rpc("myworld_relay_open", { p_tile_key: terr.tileKey || ctx.latLngToTile(state.pos.lat, state.pos.lng, ctx.TILE_ZOOM).key, p_lat: state.pos.lat, p_lng: state.pos.lng, p_name: null });
    if (error || !data?.ok) {
      const m = { not_lord: "이 영지의 영주가 아닙니다(서버 기준).", already: "이미 경기장을 갖고 있습니다." };
      return ctx.notifyError(`🏟️ 개최 실패: ${m[data?.error] || error?.message || "서버 오류"}`);
    }
    state.player.consumables.magicStone -= 500;
    ctx.SFX.enchantOk();
    ctx.launchEnchantFireworks("🏟️ 몬스터 이어달리기 경기장 개최!");
    ctx.showBanner("🏟️ 경기장이 문을 열었습니다! 10분마다 경기가 열리고, 판돈의 10%가 영주 세금으로 들어옵니다.", 6000, "ok");
    ctx.updateHUD();
    ctx.saveLocal();
    await loadStadiums();
    openRelayModal(data.stadium.id);
  }

  // 경기장 이전 (주인 · 내 영지 칸 · 경기 중/출발 1분 전 불가 · 10분에 1번)
  async function moveStadium(st) {
    const key = ctx.latLngToTile(state.pos.lat, state.pos.lng, ctx.TILE_ZOOM).key;
    const terr = state.territories[key];
    if (!terr || terr.ownerId !== state.userId) return ctx.notifyError("📍 내 영지 칸 안에 서 있어야 경기장을 옮길 수 있습니다.");
    const ns = nowSec();
    const tCur = ns - raceStartSec(currentRaceNo(ns));
    const toNext = raceStartSec(nextRaceNo(ns)) - ns;
    if (st.active && (tCur < 95 || toNext < 60)) return ctx.notifyError("🏟️ 경기 중이거나 곧 출발이라 지금은 옮길 수 없습니다. 경기가 끝난 뒤 다시 시도하세요.");
    const d = Math.round(ctx.distMeters(st.lat, st.lng, state.pos.lat, state.pos.lng));
    if (d < 15) return ctx.notifyError("이미 이 자리에 있습니다.");
    if (!window.confirm(`🏟️ 경기장을 지금 내 위치(${d.toLocaleString()}m 이동)로 옮길까요? 이전은 무료 · 10분에 한 번 가능합니다.`)) return;
    const s = sb();
    if (!s) return ctx.notifyError("로그인이 필요합니다.");
    const { data, error } = await s.rpc("myworld_relay_move", { p_stadium: st.id, p_tile_key: key, p_lat: state.pos.lat, p_lng: state.pos.lng });
    if (error || !data?.ok) {
      const m = { not_lord: "이 영지의 영주가 아닙니다(서버 기준).", not_owner: "내 경기장이 아닙니다.", racing: "경기 중에는 옮길 수 없습니다.", cooldown: "10분에 한 번만 옮길 수 있습니다." };
      return ctx.notifyError(`🏟️ 이전 실패: ${m[data?.error] || (String(error?.message || "").includes("myworld_relay_move") ? "서버 준비 중(관리자 SQL 실행 필요)" : error?.message) || "서버 오류"}`);
    }
    clearMapRace(st.id);
    st.lat = state.pos.lat; st.lng = state.pos.lng; st.tile_key = key;
    const mk = stadiumMarkers.get(st.id);
    if (mk) mk.setLatLng([st.lat, st.lng]);
    ctx.SFX.build?.();
    ctx.showBanner(`🏟️ 경기장을 옮겼습니다! (${d.toLocaleString()}m) 다음 경기부터 새 자리에서 열립니다.`, 4500, "ok");
    await loadStadiums();
    renderModal();
  }

  // ---------- 생중계 캔버스 ----------
  function trackPos(d, lane, W, H) {
    // 400m 타원 트랙: 직선 100m × 2 + 곡선 100m × 2
    const cx = W / 2, cy = H / 2 + 4;
    const straight = W * 0.40, r = H * 0.27 + lane * 15;
    const half = straight / 2;
    const perim = [100, 100, 100, 100];
    let x, y, dir = 1;
    const p = ((d % 400) + 400) % 400;
    if (p < perim[0]) { x = cx - half + (p / 100) * straight; y = cy + r; dir = 1; }
    else if (p < 200) { const a = ((p - 100) / 100) * Math.PI; x = cx + half + Math.sin(a) * r; y = cy + Math.cos(a) * r; dir = a < Math.PI / 2 ? 1 : -1; }
    else if (p < 300) { x = cx + half - ((p - 200) / 100) * straight; y = cy - r; dir = -1; }
    else { const a = ((p - 300) / 100) * Math.PI; x = cx - half - Math.sin(a) * r; y = cy - Math.cos(a) * r; dir = a < Math.PI / 2 ? -1 : 1; }
    return { x, y, dir };
  }

  function startLiveAnim(st, raceNo) {
    cancelAnimationFrame(rafId);
    const cv = $("relayCanvas");
    if (!cv || !st.active) return;
    const sim = getSim(st.id, raceNo);
    sim.teams.forEach((t) => t.runners.forEach((r) => ["walk", "idle", "hit"].forEach((a) => { for (let f = 0; f < 6; f++) img(spriteUrl(r.key, a, f)); })));
    const ctx2 = cv.getContext("2d");
    const comm = $("relayCommentary");
    let shownEv = -1;
    const draw = () => {
      if (!$("relayModal")?.classList.contains("open") || !document.body.contains(cv)) return;
      const t = nowSec() - raceStartSec(raceNo);
      const W = cv.width, H = cv.height;
      ctx2.clearRect(0, 0, W, H);
      // 경기장
      ctx2.fillStyle = "#14532d"; ctx2.fillRect(0, 0, W, H);
      for (let lane = 4; lane >= -1; lane--) {
        ctx2.beginPath();
        for (let d = 0; d <= 400; d += 4) { const p = trackPos(d, lane - 0.5, W, H); if (d === 0) ctx2.moveTo(p.x, p.y); else ctx2.lineTo(p.x, p.y); }
        ctx2.closePath();
        ctx2.fillStyle = lane === -1 ? "#166534" : "#b45309";
        ctx2.fill();
        ctx2.strokeStyle = "rgba(255,255,255,0.55)"; ctx2.lineWidth = 1; ctx2.stroke();
      }
      // 바통 구역 · 결승선
      [100, 200, 300, 0].forEach((d, k) => {
        const a = trackPos(d, -0.5, W, H), b = trackPos(d, 3.5, W, H);
        ctx2.strokeStyle = k === 3 ? "#fde047" : "rgba(255,255,255,0.9)"; ctx2.lineWidth = k === 3 ? 4 : 2;
        ctx2.beginPath(); ctx2.moveTo(a.x, a.y); ctx2.lineTo(b.x, b.y); ctx2.stroke();
      });
      ctx2.fillStyle = "#fde047"; ctx2.font = "bold 12px sans-serif"; const fl = trackPos(0, -1.6, W, H); ctx2.fillText("🏁 FINISH", fl.x - 28, fl.y + 4);
      const fi = Math.max(0, Math.min(sim.frames.length - 1, Math.floor(t / DT)));
      const fr = t < 0 ? sim.frames[0].map(() => [0, 0, 0, 0]) : sim.frames[fi];
      const tick = Math.floor(Date.now() / 110);
      // 대기 주자
      sim.teams.forEach((team, i) => {
        const [, leg] = fr[i];
        for (let k = leg + 1; k < 4; k++) {
          const p = trackPos(k * 100 + 2, i, W, H);
          const im = img(spriteUrl(team.runners[k].key, "idle", tick + k));
          if (im.complete && im.naturalWidth) ctx2.drawImage(im, p.x - 17, p.y - 32, 34, 34);
        }
      });
      // 달리는 주자
      sim.teams.forEach((team, i) => {
        const [d, leg, stunned, done] = fr[i];
        const p = trackPos(d, i, W, H);
        const r = team.runners[Math.min(3, leg)];
        const anim = done ? "idle" : stunned ? "hit" : "walk";
        const im = img(spriteUrl(r.key, anim, tick + i));
        ctx2.save();
        ctx2.translate(p.x, p.y);
        if (p.dir < 0) ctx2.scale(-1, 1);
        if (im.complete && im.naturalWidth) ctx2.drawImage(im, -28, -52, 56, 56);
        ctx2.restore();
        ctx2.fillStyle = team.color; ctx2.beginPath(); ctx2.arc(p.x, p.y - 54, 7, 0, Math.PI * 2); ctx2.fill();
        ctx2.fillStyle = "#fff"; ctx2.font = "bold 9px sans-serif"; ctx2.fillText(String(i + 1), p.x - 2.5, p.y - 51);
        if (!done) { ctx2.fillStyle = "#facc15"; ctx2.fillRect(p.x + (p.dir < 0 ? -14 : 8), p.y - 22, 6, 3); } // 바통
      });
      // 순위표
      const order = sim.teams.map((tm, i) => ({ i, d: fr[i][0], done: fr[i][3] })).sort((a, b) => b.d - a.d);
      ctx2.fillStyle = "rgba(0,0,0,0.55)"; ctx2.fillRect(W / 2 - 92, H / 2 - 40, 184, 80);
      ctx2.font = "bold 12px sans-serif";
      order.forEach((o, k) => { ctx2.fillStyle = sim.teams[o.i].color; ctx2.fillText(`${k + 1}위 ${sim.teams[o.i].emoji} ${sim.teams[o.i].name.slice(0, 11)} ${Math.round(o.d)}m`, W / 2 - 86, H / 2 - 22 + k * 18); });
      if (t < 0) { ctx2.fillStyle = "#fff"; ctx2.font = "bold 28px sans-serif"; ctx2.fillText(`${Math.ceil(-t)}`, W / 2 - 8, 40); }
      // 해설
      if (comm) {
        const evs = sim.events.filter((e) => e.t <= t);
        if (evs.length - 1 !== shownEv) {
          shownEv = evs.length - 1;
          comm.innerHTML = evs.slice(-6).reverse().map((e) => `<div class="rc-${e.kind}">${e.t.toFixed(1)}s ${e.text}</div>`).join("");
          const last = evs[evs.length - 1];
          if (last && (last.kind === "foul" || last.kind === "drama")) ctx.SFX.slash?.();
          if (last && last.kind === "win") ctx.SFX.enchantOk();
        }
      }
      const clock = $("relayLiveClock");
      if (clock) clock.textContent = t < 0 ? `출발 ${Math.ceil(-t)}초 전` : t > sim.duration ? "경기 종료" : `${t.toFixed(1)}s`;
      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);
  }

  function escapeHtml(s) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

  async function openRelayModal(stadiumId = null) {
    if (!state.authenticated) return ctx.notifyError("로그인 후 이용할 수 있습니다.");
    await loadStadiums();
    // 내 경기장이 있으면(휴업 중이어도) 내 경기장부터 — 휴업하면 관리 버튼에 못 들어가던 문제 수정 (v0.216)
    const mineSt = stadiums.find((x) => x.owner_id === state.userId);
    openStadium = stadiumId || (mineSt?.id ?? nearestActive()?.id ?? null);
    $("relayModal")?.classList.add("open");
    renderModal();
    clearInterval(modalTimer);
    let lastPhase = "";
    modalTimer = setInterval(() => {
      if (!$("relayModal")?.classList.contains("open")) { clearInterval(modalTimer); cancelAnimationFrame(rafId); return; }
      const ns = nowSec();
      const nxt = nextRaceNo(ns);
      const phase = `${nxt}:${ns - raceStartSec(nxt - 1) < 95 ? "live" : raceStartSec(nxt) - 60 - ns > 0 ? "bet" : "closed"}`;
      if (phase !== lastPhase) { lastPhase = phase; renderModal(); return; }
      const si = $("relayStartIn"); if (si) si.textContent = fmtMS(raceStartSec(nxt) - ns);
      const ci = $("relayCloseIn"); if (ci) ci.textContent = fmtMS(raceStartSec(nxt) - 60 - ns);
    }, 1000);
    settleAndClaim(true);
  }

  // ============================================================
  // 🗺️ 지도 위 실제 경기 (v0.210): 경기장 둘레에 타원 트랙을 깔고 몬스터들이 지도 위를 직접 달림
  //  - 트랙: 직선 80m × 2 + 반지름 26~38m 곡선 (4레인) · 결승선 · 바통 구역
  //  - 출발 30초 전부터 출발선에 대기 → 경기 → 골인 후 8초간 시상
  //  - 반칙·사건은 해당 몬스터 머리 위 말풍선 · 화면 상단 중계 HUD(순위·해설)
  // ============================================================
  const mapRaces = new Map(); // stadiumId -> { layers, runners[], waiters[], raceNo, shown, sim }
  const M_PER_LAT = 111320;
  function geoTrack(st, d, lane) {
    const straight = 170, r = 52 + lane * 8;
    const perim = 2 * straight + 2 * Math.PI * r;
    let p = (((d / RACE_DIST) * perim) % perim + perim) % perim;
    let x, y, dir;
    const half = straight / 2;
    if (p < straight) { x = -half + p; y = -r; dir = 1; }
    else if (p < straight + Math.PI * r) { const a = (p - straight) / r; x = half + Math.sin(a) * r; y = -Math.cos(a) * r; dir = a < Math.PI / 2 ? 1 : -1; }
    else if (p < 2 * straight + Math.PI * r) { x = half - (p - straight - Math.PI * r); y = r; dir = -1; }
    else { const a = (p - 2 * straight - Math.PI * r) / r; x = -half - Math.sin(a) * r; y = Math.cos(a) * r; dir = a < Math.PI / 2 ? -1 : 1; }
    const kx = M_PER_LAT * Math.cos((st.lat * Math.PI) / 180);
    return { lat: st.lat + y / M_PER_LAT, lng: st.lng + x / kx, dir };
  }
  function runnerIcon(team, key, anim, f, flip, size = 56, badge = true) {
    return L.divIcon({
      className: "",
      html: `<div class="relay-runner" style="--tc:${team.color}">${badge ? `<span class="rr-badge">${team.idx + 1}</span>` : ""}<img src="${spriteUrl(key, anim, f)}" style="width:${size}px;height:${size}px;${flip ? "transform:scaleX(-1);" : ""}" alt="" />${badge ? `<span class="rr-baton"></span>` : ""}</div>`,
      iconSize: [size, size + 10],
      iconAnchor: [size / 2, size]
    });
  }
  function buildTrackLayers(st) {
    const layers = [];
    for (let lane = -0.5; lane <= 3.5; lane += 1) {
      const pts = []; for (let d = 0; d <= 400; d += 5) { const g = geoTrack(st, d, lane); pts.push([g.lat, g.lng]); }
      layers.push(L.polyline(pts, { color: lane === -0.5 || lane === 3.5 ? "#fff7ed" : "#ffffff", weight: lane === -0.5 || lane === 3.5 ? 3 : 1.5, opacity: 0.85, interactive: false }).addTo(map));
    }
    // 트랙 바닥(주황 띠)
    const band = []; for (let d = 0; d <= 400; d += 5) { const g = geoTrack(st, d, 1.5); band.push([g.lat, g.lng]); }
    layers.unshift(L.polyline(band, { color: "#c2410c", weight: 34, opacity: 0.55, interactive: false, lineCap: "round" }).addTo(map));
    [0, 100, 200, 300].forEach((d, k) => {
      const a = geoTrack(st, d, -0.6), b = geoTrack(st, d, 3.6);
      layers.push(L.polyline([[a.lat, a.lng], [b.lat, b.lng]], { color: k === 0 ? "#fde047" : "#ffffff", weight: k === 0 ? 5 : 3, opacity: 0.95, dashArray: k === 0 ? null : "4 4", interactive: false }).addTo(map));
    });
    const fl = geoTrack(st, 0, -1.8);
    layers.push(L.marker([fl.lat, fl.lng], { interactive: false, icon: L.divIcon({ className: "", html: `<div class="relay-finish">🏁 FINISH</div>`, iconSize: [70, 18], iconAnchor: [35, 9] }) }).addTo(map));
    return layers;
  }
  function clearMapRace(id) {
    const mr = mapRaces.get(id);
    if (!mr) return;
    [...mr.layers, ...mr.runners, ...mr.waiters].forEach((l) => { try { map.removeLayer(l); } catch (_) {} });
    mapRaces.delete(id);
  }
  function updateRelayHud(mr, st, t) {
    const hud = $("relayHud");
    if (!hud) return;
    if (!mr) { hud.classList.remove("show"); return; }
    const sim = mr.sim;
    const fi = Math.max(0, Math.min(sim.frames.length - 1, Math.floor(t / DT)));
    const fr = t < 0 ? null : sim.frames[fi];
    const rk = (i) => sim.ranking.findIndex((x) => x.i === i);
    const order = sim.teams.map((tm, i) => ({ i, d: fr ? fr[i][0] : 0, done: fr ? fr[i][3] : 0 })).sort((a, b) => (a.done && b.done ? rk(a.i) - rk(b.i) : b.d - a.d));
    const evs = sim.events.filter((e) => e.t <= t).slice(-2).reverse();
    hud.classList.add("show");
    hud.innerHTML = `<div class="rh-title">🏟️ 제 ${mr.raceNo % 10000}경기 ${t < 0 ? `출발 ${Math.ceil(-t)}초 전` : t > sim.duration ? "🏁 경기 종료" : `${t.toFixed(0)}초`}</div>
      <div class="rh-rank">${order.map((o, k) => `<span style="color:${sim.teams[o.i].color}">${k + 1}위 ${sim.teams[o.i].emoji}${fr ? ` ${Math.round(o.d)}m` : ""}</span>`).join("")}</div>
      ${evs.map((e) => `<div class="rh-ev rc-${e.kind}">${e.text}</div>`).join("")}`;
  }
  function tickMapRaces() {
    if (!state.player?.created) return;
    const ns = nowSec();
    const cur = currentRaceNo(ns), nxt = cur + 1;
    let view = null;
    try { view = map.getZoom() >= 14 ? map.getBounds().pad(0.3) : null; } catch (_) {}
    let hudRace = null, hudT = 0, hudDist = Infinity;
    stadiums.forEach((st) => {
      // 경기 중(시작~종료+8초) 또는 다음 경기 출발 30초 전
      let raceNo = null;
      const tCur = ns - raceStartSec(cur);
      if (st.active && tCur >= 0 && tCur < 95) raceNo = cur;
      else if (st.active && raceStartSec(nxt) - ns <= 30) raceNo = nxt;
      const visible = view && view.contains([st.lat, st.lng]);
      if (raceNo == null || !visible) { if (mapRaces.has(st.id) && (!visible || raceNo == null)) clearMapRace(st.id); return; }
      let mr = mapRaces.get(st.id);
      if (mr && mr.raceNo !== raceNo) { clearMapRace(st.id); mr = null; }
      const sim = getSim(st.id, raceNo);
      const t = ns - raceStartSec(raceNo);
      if (t > sim.duration + 8) { clearMapRace(st.id); return; }
      if (mr && mr.sim !== sim) { mr.sim = sim; mr.shown = sim.events.filter((e) => e.t <= t).length; } // 결과 공개로 경기 확정
      if (!mr) {
        mr = { raceNo, sim, layers: buildTrackLayers(st), runners: [], waiters: [], shown: sim.events.filter((e) => e.t <= t).length, lastF: -1 };
        sim.teams.forEach((team, i) => {
          const g = geoTrack(st, 0, i);
          mr.runners.push(L.marker([g.lat, g.lng], { icon: runnerIcon(team, team.runners[0].key, "idle", 0, false), zIndexOffset: 470, interactive: false }).addTo(map));
          const w = geoTrack(st, 100, i);
          mr.waiters.push(L.marker([w.lat, w.lng], { icon: runnerIcon(team, team.runners[1].key, "idle", 0, false, 34, false), zIndexOffset: 465, interactive: false }).addTo(map));
        });
        mapRaces.set(st.id, mr);
      }
      const fi = Math.max(0, Math.min(sim.frames.length - 1, Math.floor(t / DT)));
      const fr = t < 0 ? null : sim.frames[fi];
      const animF = Math.floor(Date.now() / 110);
      sim.teams.forEach((team, i) => {
        const [d, leg, stunned, done] = fr ? fr[i] : [0, 0, 0, 0];
        const g = geoTrack(st, d, i);
        const mk = mr.runners[i];
        mk.setLatLng([g.lat, g.lng]);
        const key = team.runners[Math.min(3, leg)].key;
        const anim = !fr || done ? "idle" : stunned ? "hit" : "walk";
        const el = mk.getElement();
        const im = el?.querySelector("img");
        if (im) {
          const src = spriteUrl(key, anim, animF + i);
          if (!im.src.endsWith(src.replace("../", ""))) im.src = src;
          im.style.transform = g.dir < 0 ? "scaleX(-1)" : "";
        }
        el?.classList.toggle("rr-done", Boolean(done));
        // 다음 주자 대기 위치
        const w = mr.waiters[i];
        if (leg < 3 && !done) {
          const wg = geoTrack(st, (leg + 1) * 100 + 1, i);
          w.setLatLng([wg.lat, wg.lng]);
          const wim = w.getElement()?.querySelector("img");
          const wsrc = spriteUrl(team.runners[leg + 1].key, "idle", animF + i);
          if (wim && !wim.src.endsWith(wsrc.replace("../", ""))) wim.src = wsrc;
          w.setOpacity(1);
        } else w.setOpacity(0);
      });
      // 새 사건 → 그 몬스터 머리 위 말풍선
      const evs = sim.events.filter((e) => e.t <= t);
      if (evs.length > mr.shown) {
        evs.slice(mr.shown).slice(-2).forEach((e) => {
          if (e.kind === "pass") return;
          const [d] = fr ? fr[e.team] : [0];
          const g = geoTrack(st, d, e.team);
          ctx.floatText?.(g.lat, g.lng, e.text.length > 34 ? `${e.text.slice(0, 33)}…` : e.text, e.kind === "ref" ? "#fca5a5" : e.kind === "win" ? "#fde047" : e.kind === "drama" ? "#fdba74" : "#ffffff");
          if (e.kind === "win") { ctx.SFX.enchantOk(); }
          else if (e.kind === "foul" || e.kind === "drama") ctx.SFX.slash?.();
        });
        mr.shown = evs.length;
      }
      const dd = ctx.distMeters(state.pos.lat, state.pos.lng, st.lat, st.lng);
      const center = map.getCenter();
      const dc = ctx.distMeters(center.lat, center.lng, st.lat, st.lng);
      if (Math.min(dd, dc) < hudDist) { hudDist = Math.min(dd, dc); hudRace = { mr, st }; hudT = t; }
    });
    // 화면에 없는 경기장의 경기는 정리
    for (const id of [...mapRaces.keys()]) if (!stadiums.some((s) => s.id === id)) clearMapRace(id);
    updateRelayHud(hudRace?.mr || null, hudRace?.st, hudT);
  }
  function watchOnMap(st) {
    $("relayModal")?.classList.remove("open");
    // 멀리 있으면 경기장 가운데 안전지대로 워프
    if (ctx.distMeters(state.pos.lat, state.pos.lng, st.lat, st.lng) > 250) { warpToStadium(st); return; }
    try { map.setView([st.lat, st.lng], 17); } catch (_) {}
    const ns = nowSec();
    const tCur = ns - raceStartSec(currentRaceNo(ns));
    ctx.showBanner(tCur < 95 ? "📺 경기장 생중계! 몬스터들이 트랙을 달립니다" : `🏟️ 다음 경기는 ${fmtMS(raceStartSec(nextRaceNo(ns)) - ns)} 뒤 — 출발 30초 전부터 선수들이 트랙에 나옵니다`, 4500, "ok");
  }
  setInterval(() => { try { tickMapRaces(); } catch (e) { console.warn("relay map", e); } }, 120);

  // ============================================================
  // 📢 경기 시작 알림 + 경기장 워프 (v0.213)
  //  - 활성 경기장의 경기가 출발하면 접속 중인 모든 유저에게 알림 카드(15초) — 경기 시간표가 모두 같아서 서버 없이도 동시에 뜸
  //  - [📺 경기 보러가기] → 경기장 가운데 잔디밭(안전지대)으로 워프 · 경기장 구역은 사냥 몬스터·PvP 금지
  // ============================================================
  const alerted = new Set();
  function warpToStadium(st) {
    if (state.isDead) return ctx.notifyError("사망 중에는 이동할 수 없습니다.");
    // 트랙 안쪽 잔디밭(가로 ±60m · 세로 ±30m) 중 임의 지점
    const kx = M_PER_LAT * Math.cos((st.lat * Math.PI) / 180);
    const ox = (Math.random() - 0.5) * 90, oy = (Math.random() - 0.5) * 36;
    const lat = st.lat + oy / M_PER_LAT, lng = st.lng + ox / kx;
    $("relayAlert")?.classList.remove("show");
    ctx.teleportPlayerTo(lat, lng, `🏟️ ${st.name}에 도착! 경기장 안은 안전지대(사냥 몬스터·PvP 없음)입니다. 몬스터들의 이어달리기를 즐기세요!`);
    try { map.setView([st.lat, st.lng], 17); } catch (_) {}
  }
  function showRaceAlert(st, raceNo, kind) {
    const box = $("relayAlert");
    if (!box) return;
    const ns = nowSec();
    const near = ctx.distMeters(state.pos.lat, state.pos.lng, st.lat, st.lng) < 250;
    box.innerHTML = `<div class="ra-title">🏟️ ${kind === "start" ? `제 ${raceNo % 10000}경기 출발!` : `제 ${raceNo % 10000}경기 1분 뒤 출발 · 배팅 마감!`}</div>
      <div class="ra-sub">${kind === "start" ? "" : "📣 지금부터 응원 타임! 경기장에서 응원할 팀을 연타하세요 · "}${escapeHtml(st.name)}${Number(st.jackpot) > 0 ? ` · 💰 이월 상금 ${Number(st.jackpot).toLocaleString()}` : ""}</div>
      <div class="ra-btns">${near ? `<button type="button" data-ra="watch">📺 지금 보기</button>` : `<button type="button" data-ra="warp">📺 경기 보러가기 (워프)</button>`}<button type="button" data-ra="bet">🎫 배팅판</button><button type="button" data-ra="close">✕</button></div>`;
    box.classList.add("show");
    box.querySelector('[data-ra="warp"]')?.addEventListener("click", () => warpToStadium(st));
    box.querySelector('[data-ra="watch"]')?.addEventListener("click", () => { box.classList.remove("show"); try { map.setView([st.lat, st.lng], 17); } catch (_) {} });
    box.querySelector('[data-ra="bet"]')?.addEventListener("click", () => { box.classList.remove("show"); openRelayModal(st.id); });
    box.querySelector('[data-ra="close"]')?.addEventListener("click", () => box.classList.remove("show"));
    clearTimeout(box._hideT);
    box._hideT = setTimeout(() => box.classList.remove("show"), kind === "start" ? 20000 : 12000);
    ctx.SFX.alarm?.();
    void ns;
  }
  setInterval(() => {
    if (!state.player?.created || !state.authenticated) return;
    const active = stadiums.filter((s) => s.active);
    if (!active.length) return;
    const ns = nowSec();
    const cur = currentRaceNo(ns);
    const tCur = ns - raceStartSec(cur);
    const toNext = raceStartSec(cur + 1) - ns;
    // 가장 가까운 활성 경기장 하나만 알림
    const st = active.map((s) => ({ s, d: ctx.distMeters(state.pos.lat, state.pos.lng, s.lat, s.lng) })).sort((a, b) => a.d - b.d)[0].s;
    if (tCur >= 0 && tCur < 8 && !alerted.has(`${cur}:start`)) { alerted.add(`${cur}:start`); showRaceAlert(st, cur, "start"); }
    else if (toNext <= 62 && toNext > 56 && !alerted.has(`${cur + 1}:close`)) { alerted.add(`${cur + 1}:close`); showRaceAlert(st, cur + 1, "close"); }
  }, 1000);

  // ============================================================
  // 📣 응원 타임 (v0.218): 배팅 마감(출발 60초 전) ~ 출발 5초 전
  //  - 경기장 근처(400m) 또는 배팅판을 연 유저에게 응원판 표시
  //  - 응원할 팀을 고르면(경기당 1팀 고정) 그 버튼을 연타/탭 → 게이지가 차오르고, 멈추면 식음
  //  - 최고 게이지를 서버에 기록 → 서버가 팀별로 합산해 그 팀 전력에 실제 버프(최대 +10% · 수치 비공개)
  // ============================================================
  const CHEER_SHOUT = ["📣 힘내라!", "📣 달려!!", "🔥 가즈아!", "📣 할 수 있다!", "🎺 빰빠밤!", "👏 와아아!"];
  const ch = { msgUntil: 0, key: "", st: null, raceNo: 0, team: null, g: 0, peak: 0, sent: 0, sending: false, lastTap: 0, lastSendAt: 0, taps: 0, serverOff: false, lastT: 0 };
  function cheerStadium() {
    const act = stadiums.filter((x) => x.active);
    if (!act.length) return null;
    if ($("relayModal")?.classList.contains("open")) { const o = act.find((x) => x.id === openStadium); if (o) return o; }
    const n = act.map((x) => ({ x, d: ctx.distMeters(state.pos.lat, state.pos.lng, x.lat, x.lng) })).sort((a, b) => a.d - b.d)[0];
    return n.d < 400 ? n.x : null;
  }
  function cheerBetTeam(st, raceNo) {
    // 이 경기에 내가 가장 많이 건 팀 (배팅판에서 받아 둔 정보)
    if (!lastState?.mine?.length || lastState?.stadium?.id !== st.id) return null;
    const sum = [0, 0, 0, 0];
    lastState.mine.forEach((b) => { sum[b.team] += Number(b.amount) || 0; });
    const best = sum.indexOf(Math.max(...sum));
    return sum[best] > 0 && lastState._race === raceNo ? best : null;
  }
  function renderCheer(st, raceNo) {
    const box = $("relayCheer");
    if (!box) return;
    const teams = relayTeams(st.id, raceNo);
    const betT = cheerBetTeam(st, raceNo);
    box.innerHTML = `<div class="rc-title">📣 응원 타임! <b id="rcLeft"></b></div>
      <div class="rc-sub" id="rcSub">응원할 팀을 골라 마구 연타하세요!</div>
      <div class="rc-teams">${teams.map((t) => `<button type="button" class="rc-team" data-ct="${t.idx}" style="--tc:${t.color}"><span>${t.emoji}</span><small>${escapeHtml(t.runners[0].name)}${betT === t.idx ? "<br><b>내 배팅</b>" : ""}</small></button>`).join("")}</div>
      <div class="rc-gauge"><i id="rcFill"></i><s id="rcPeak"></s></div>
      <div class="rc-foot" id="rcFoot">${betT != null ? `${TEAM_EMOJI[betT]} 내가 건 팀을 응원해 보세요!` : "버튼을 빠르게 누를수록 게이지가 올라가요"}</div>`;
    box.querySelectorAll(".rc-team").forEach((b) => {
      b.addEventListener("pointerdown", (e) => { e.preventDefault(); cheerTap(Number(b.dataset.ct), b); });
      b.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); cheerTap(Number(b.dataset.ct), b); } });
    });
  }
  function cheerTap(team, btn) {
    const ns = nowSec();
    const toStart = raceStartSec(ch.raceNo) - ns;
    if (!ch.st || toStart <= 5 || toStart > 61) return;
    if (ch.team == null) {
      ch.team = team;
      $("relayCheer")?.querySelectorAll(".rc-team").forEach((b) => b.classList.toggle("picked", Number(b.dataset.ct) === team));
      $("relayCheer")?.querySelectorAll(".rc-team").forEach((b) => b.classList.toggle("off", Number(b.dataset.ct) !== team));
    } else if (team !== ch.team) {
      const f = $("rcFoot"); if (f) f.textContent = `이번 경기는 ${TEAM_EMOJI[ch.team]} 팀만 응원할 수 있어요!`;
      ch.msgUntil = performance.now() + 1800;
      return;
    }
    const now = performance.now();
    if (now - ch.lastTap < 55) return; // 초당 18회 이상은 무시
    ch.lastTap = now;
    ch.g = Math.min(100, ch.g + 8 * (1 - ch.g / 125));
    ch.peak = Math.max(ch.peak, Math.floor(ch.g));
    ch.taps += 1;
    if (btn) { btn.classList.remove("pump"); void btn.offsetWidth; btn.classList.add("pump"); }
    try { navigator.vibrate?.(8); } catch (_) {}
    if (ch.taps % 4 === 0) ctx.SFX.arrow?.();
    if (ch.taps % 7 === 0) {
      const g = geoTrack(ch.st, 0, ch.team);
      ctx.floatText?.(g.lat, g.lng, CHEER_SHOUT[Math.floor(Math.random() * CHEER_SHOUT.length)], "#fdba74");
    }
  }
  function cheerSend(force = false) {
    if (ch.serverOff || ch.sending || ch.team == null || ch.peak <= ch.sent) return;
    if (!force && Date.now() - ch.lastSendAt < 2500) return;
    const s = sb();
    if (!s) return;
    const p = ch.peak;
    ch.sending = true;
    ch.lastSendAt = Date.now();
    s.rpc("myworld_relay_cheer", { p_stadium: ch.st.id, p_race: ch.raceNo, p_team: ch.team, p_power: p }).then(({ data, error }) => {
      ch.sending = false;
      if (data?.ok) ch.sent = Math.max(ch.sent, p);
      else if (data?.error === "team_locked" && data.team != null) { ch.team = Number(data.team); ch.sent = 0; }
      else if (error && /myworld_relay_cheer|schema cache|does not exist/i.test(String(error.message || ""))) ch.serverOff = true;
    }, () => { ch.sending = false; });
  }
  function cheerLoop() {
    const box = $("relayCheer");
    if (!box) return;
    const now = performance.now();
    const dt = ch.lastT ? Math.min(0.3, (now - ch.lastT) / 1000) : 0;
    ch.lastT = now;
    if (!state.authenticated || !state.player?.created) { box.classList.remove("show"); return; }
    const ns = nowSec();
    // 진행 중인 응원(출발 후 7초까지 결과 문구)은 유지, 아니면 다음 경기 기준
    let raceNo = nextRaceNo(ns);
    if (ch.key && ch.raceNo === raceNo - 1 && ns - raceStartSec(ch.raceNo) < 7) raceNo = ch.raceNo;
    const toStart = raceStartSec(raceNo) - ns;
    const st = toStart <= 60 && toStart > -7 ? (ch.raceNo === raceNo && ch.st ? stadiums.find((x) => x.id === ch.st.id && x.active) || null : cheerStadium()) : null;
    if (!st) { box.classList.remove("show"); return; }
    const key = `${st.id}:${raceNo}`;
    if (ch.key !== key) {
      Object.assign(ch, { key, st, raceNo, team: null, g: 0, peak: 0, sent: 0, sending: false, taps: 0, lastSendAt: 0 });
      renderCheer(st, raceNo);
    }
    box.classList.add("show");
    ch.g = Math.max(0, ch.g - 14 * dt); // 멈추면 식음
    const fill = $("rcFill"), pk = $("rcPeak"), left = $("rcLeft"), foot = $("rcFoot"), sub = $("rcSub");
    if (fill) { fill.style.width = `${ch.g.toFixed(1)}%`; fill.classList.toggle("hot", ch.g >= 85); }
    if (pk) { pk.style.left = `${ch.peak}%`; pk.style.display = ch.peak > 0 ? "block" : "none"; }
    if (toStart > 5) {
      if (left) left.textContent = fmtMS(toStart - 5);
      if (ch.team != null && foot && now > ch.msgUntil) foot.textContent = ch.serverOff ? "응원 서버 준비 중 — 응원은 화면에만 표시됩니다" : ch.g >= 90 ? "🔥🔥 경기장이 들썩인다! 최고 열기!" : ch.g >= 60 ? "🔥 열광! 조금만 더!!" : ch.g >= 30 ? "좋아요! 더 빠르게!" : `${TEAM_EMOJI[ch.team]} 계속 연타!`;
      cheerSend(toStart < 7);
    } else {
      box.querySelectorAll(".rc-team").forEach((b) => { b.disabled = true; });
      if (toStart > 0) { cheerSend(true); if (left) left.textContent = ""; if (foot) foot.textContent = ch.peak > 0 ? `${TEAM_EMOJI[ch.team]} 팀 응원 완료!` : ""; if (sub) sub.textContent = "📣 응원 마감 — 응원 열기 집계 중…"; }
      else {
        if (left) left.textContent = "";
        if (sub) sub.textContent = ch.peak > 0 ? `🏁 출발! ${TEAM_EMOJI[ch.team]} 팀에 응원이 전해졌습니다!` : "🏁 출발! 다음 경기엔 응원해 보세요";
        if (foot) foot.textContent = "";
      }
    }
  }
  setInterval(() => { try { cheerLoop(); } catch (e) { console.warn("relay cheer", e); } }, 50);
  if ($("relayHud")) $("relayHud").onclick = () => {
    const nearest = [...mapRaces.keys()][0];
    if (nearest) openRelayModal(nearest);
  };

  if ($("openRelayBtn")) $("openRelayBtn").onclick = () => openRelayModal(null);
  if ($("relayCloseBtn")) $("relayCloseBtn").onclick = () => { $("relayModal")?.classList.remove("open"); cancelAnimationFrame(rafId); };
  // 주기: 경기장 목록 2분 · 배당/세금 수령 1분
  setTimeout(() => { loadStadiums(); settleAndClaim(true); }, 6000);
  setInterval(() => { if (state.authenticated && !document.hidden) loadStadiums(); }, 120000);
  setInterval(() => { if (state.authenticated && !document.hidden) settleAndClaim(false); }, 60000);
  if (typeof window !== "undefined") {
    window.__relaySim = (id = "test", race = null) => simulateRace(id, race ?? nextRaceNo(Date.now() / 1000));
    window.__relayWinner = relayWinner;
    window.__relayOpen = openRelayModal;
  }
  return { openRelayModal, loadStadiums, getStadiums: () => stadiums, warpToStadium };
}
