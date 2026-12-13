// ============================================================
// 🏟️ 종합 스타디움: 몬스터 이어달리기(10분) + 마이월드 사커리그(1시간) (v0.235)
//  - 영주가 💎마정석 500,000개로 자기 영지에 종합 경기장 개최 (이어달리기 + 사커 공용)
//  - 몬스터 4마리 × 4팀 이어달리기 (400m · 100m씩 4구간) · 반칙 난무(바나나·다리 걸기·지름길·도핑·깨물기…)
//  - 응원: 다음 경기 시작 1분 전까지 💎 마정석(v0.227~, 이전엔 골드) · 파리뮤추얼(제로섬) 배당 · 영주 세금 10% · 적중자 없으면 상금 이월
//  - 우승팀은 서버 SQL(myworld_relay_winner)과 이 파일의 relayWinner()가 같은 공식으로 계산 → 연출만 브라우저
//  - 서버: supabase/myworld_relay.sql
// ============================================================
import { initSoccerLeague } from "./soccer-bet.js?v=0.373";

const STADIUM_HOST_STONE_COST = 500000; // 신규 경기장 개설 비용: 💎 마정석 500,000개 (v0.235)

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


// ============================================================
// 🎺 경기장 사운드 엔진 (v0.220) — 전부 WebAudio 합성 · 게임 🔊/🔇 설정을 따름
//  - 공용 리버브(경기장 울림) + 컴프레서
//  - 금관 팡파르(디튠 톱니파 3겹 + 열리는 필터) · 팀파니 · 큰북/스네어 · 심벌 · 출발 총성 · 심판 호루라기 · 바통 종
//  - 관중 함성: 노이즈 2겹 루프(웅성거림 + 환호) — 경기 흐름에 따라 커졌다 작아짐 · 반칙 땐 "우우~"
// ============================================================
const RA = (() => {
  let ac = null, master = null, verb = null, noise = null, crowd = null;
  const enabled = () => { try { return localStorage.getItem("onetoria_myworld_sound") !== "off"; } catch (_) { return true; } };
  function init() {
    if (ac) return ac;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ac = new AC();
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.25;
      master = ac.createGain(); master.gain.value = 0.6;
      master.connect(comp); comp.connect(ac.destination);
      // 경기장 울림 (지수 감쇠 노이즈 임펄스)
      verb = ac.createConvolver();
      const len = Math.floor(ac.sampleRate * 2.8);
      const ir = ac.createBuffer(2, len, ac.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.4); }
      verb.buffer = ir;
      const vg = ac.createGain(); vg.gain.value = 0.2; verb.connect(vg); vg.connect(master);
      noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    } catch (_) { ac = null; }
    return ac;
  }
  if (typeof document !== "undefined") {
    const wake = () => { if (ac && ac.state === "suspended") ac.resume().catch(() => {}); };
    ["pointerdown", "keydown", "touchstart"].forEach((ev) => document.addEventListener(ev, wake, { passive: true }));
  }
  const ready = () => enabled() && init() && ac.state !== "closed";
  function out(node, wet = 0.4, vol = 1) {
    const g = ac.createGain(); g.gain.value = vol; node.connect(g); g.connect(master);
    if (wet > 0) { const w = ac.createGain(); w.gain.value = wet; node.connect(w); w.connect(verb); }
  }
  function env(g, t0, a, peak, hold, rel) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + a);
    g.gain.setValueAtTime(Math.max(0.0002, peak), t0 + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + hold + rel);
  }
  function noiseSrc(t0, dur) { const n = ac.createBufferSource(); n.buffer = noise; n.loop = true; n.start(t0, Math.random() * 1.5); n.stop(t0 + dur + 0.05); return n; }
  // 금관 한 음 (디튠 3겹 + 필터 스웰)
  function brassNote(f, t0, dur, vol = 0.09) {
    const g = ac.createGain(); const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 1.4;
    lp.frequency.setValueAtTime(380, t0); lp.frequency.exponentialRampToValueAtTime(Math.min(5200, f * 7), t0 + 0.07); lp.frequency.exponentialRampToValueAtTime(Math.min(3000, f * 4), t0 + 0.07 + dur);
    [-8, 0, 7].forEach((dt) => { const o = ac.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = dt; o.connect(lp); o.start(t0); o.stop(t0 + dur + 0.4); });
    const sub = ac.createOscillator(); sub.type = "triangle"; sub.frequency.value = f / 2; const sg = ac.createGain(); sg.gain.value = 0.5; sub.connect(sg); sg.connect(lp); sub.start(t0); sub.stop(t0 + dur + 0.4);
    lp.connect(g); env(g, t0, 0.05, vol, Math.max(0.01, dur - 0.05), 0.32); out(g, 0.55);
  }
  function chord(fs, t0, dur, vol) { fs.forEach((f) => brassNote(f, t0, dur, vol / Math.sqrt(fs.length))); }
  function timpani(f, t0, vol = 0.5) {
    const o = ac.createOscillator(); o.type = "sine"; o.frequency.setValueAtTime(f * 1.06, t0); o.frequency.exponentialRampToValueAtTime(f, t0 + 0.12);
    const g = ac.createGain(); env(g, t0, 0.006, vol, 0.02, 1.3); o.connect(g); o.start(t0); o.stop(t0 + 1.5); out(g, 0.5);
    const o2 = ac.createOscillator(); o2.frequency.value = f * 1.5; const g2 = ac.createGain(); env(g2, t0, 0.006, vol * 0.35, 0.01, 0.6); o2.connect(g2); o2.start(t0); o2.stop(t0 + 0.8); out(g2, 0.4);
  }
  function kick(t0, vol = 0.6) {
    const o = ac.createOscillator(); o.frequency.setValueAtTime(130, t0); o.frequency.exponentialRampToValueAtTime(42, t0 + 0.16);
    const g = ac.createGain(); env(g, t0, 0.004, vol, 0.03, 0.32); o.connect(g); o.start(t0); o.stop(t0 + 0.45); out(g, 0.25);
  }
  function snare(t0, vol = 0.3) {
    const n = noiseSrc(t0, 0.25); const hp = ac.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 1400;
    const g = ac.createGain(); env(g, t0, 0.003, vol, 0.01, 0.17); n.connect(hp); hp.connect(g); out(g, 0.35);
    const o = ac.createOscillator(); o.type = "triangle"; o.frequency.value = 190; const g2 = ac.createGain(); env(g2, t0, 0.003, vol * 0.6, 0, 0.09); o.connect(g2); o.start(t0); o.stop(t0 + 0.15); out(g2, 0.2);
  }
  function crash(t0, vol = 0.35, len = 2.2) {
    const n = noiseSrc(t0, len); const bp = ac.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 6500; bp.Q.value = 0.9;
    const g = ac.createGain(); env(g, t0, 0.01, vol * 0.35, 0.02, len * 0.7); n.connect(bp); bp.connect(g); out(g, 0.3);
  }
  function whistle(t0, vol = 0.12) {
    [0, 0.32].forEach((d) => {
      const o = ac.createOscillator(); o.frequency.value = 2850; const lfo = ac.createOscillator(); lfo.frequency.value = 34; const lg = ac.createGain(); lg.gain.value = 140;
      lfo.connect(lg); lg.connect(o.frequency); const g = ac.createGain(); env(g, t0 + d, 0.01, vol, d ? 0.42 : 0.18, 0.05);
      o.connect(g); o.start(t0 + d); lfo.start(t0 + d); o.stop(t0 + d + 0.7); lfo.stop(t0 + d + 0.7); out(g, 0.3);
    });
  }
  function bell(f, t0, vol = 0.12) {
    [1, 2.76, 5.4].forEach((m, i) => { const o = ac.createOscillator(); o.frequency.value = f * m; const g = ac.createGain(); env(g, t0, 0.003, vol / (i + 1), 0, 1.1 / (i + 1)); o.connect(g); o.start(t0); o.stop(t0 + 1.3); out(g, 0.5); });
  }
  function pistol(t0) {
    const n = noiseSrc(t0, 0.2); const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1800;
    const g = ac.createGain(); env(g, t0, 0.002, 0.45, 0.005, 0.14); n.connect(lp); lp.connect(g); out(g, 0.25);
    kick(t0, 0.8);
  }
  function ooh(t0, vol = 0.18) {
    // 관중 "우우~" (포먼트 걸린 톱니파 여러 겹이 내려감)
    for (let k = 0; k < 6; k++) {
      const o = ac.createOscillator(); o.type = "sawtooth"; const f0 = 190 + Math.random() * 140; const st = t0 + Math.random() * 0.08;
      o.frequency.setValueAtTime(f0 * 1.12, st); o.frequency.exponentialRampToValueAtTime(f0 * 0.82, st + 0.9);
      const bp = ac.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 620; bp.Q.value = 2.2;
      const g = ac.createGain(); env(g, st, 0.12, vol / 3, 0.35, 0.5); o.connect(bp); bp.connect(g); o.start(st); o.stop(st + 1.2); out(g, 0.5);
    }
  }
  // 짧은 관중 환호 (출발·우승 때만 · 저역 위주로 부드럽게)
  function cheerSwell(t0, vol = 0.12, len = 2.2) {
    const n = noiseSrc(t0, len + 0.2); const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900; lp.Q.value = 0.3;
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
    n.connect(lp); lp.connect(g); out(g, 0.15);
  }
  // 관중 함성 (지속 루프)
  function crowdLevel(level, ramp = 0.6) {
    if (!ready()) { if (crowd && ac) crowd.g.gain.setTargetAtTime(0, ac.currentTime, 0.2); return; }
    const now = ac.currentTime;
    if (!crowd && level > 0.001) {
      const g = ac.createGain(); g.gain.value = 0;
      const mk = (freq, q, gain) => { const n = ac.createBufferSource(); n.buffer = noise; n.loop = true; const bp = ac.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = freq; bp.Q.value = q; const gg = ac.createGain(); gg.gain.value = gain; n.connect(bp); bp.connect(gg); gg.connect(g); n.start(); return { n, gg }; };
      const a = mk(700, 0.7, 1.0), b = mk(2300, 1.1, 0.45);
      // 환호 부분은 출렁이게
      const lfo = ac.createOscillator(); lfo.frequency.value = 0.35; const lg = ac.createGain(); lg.gain.value = 0.25; lfo.connect(lg); lg.connect(b.gg.gain); lfo.start();
      out(g, 0.5);
      crowd = { g, srcs: [a.n, b.n, lfo] };
    }
    if (crowd) {
      crowd.g.gain.cancelScheduledValues(now);
      crowd.g.gain.setTargetAtTime(Math.max(0, level) * 0.5, now, ramp / 3);
      if (level <= 0.001) { clearTimeout(crowd.kill); crowd.kill = setTimeout(() => { if (crowd && crowd.g.gain.value < 0.003) { crowd.srcs.forEach((x) => { try { x.stop(); } catch (_) {} }); crowd = null; } }, 4000); }
      else clearTimeout(crowd.kill);
    }
  }
  const N = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, C3: 130.81, G2: 98, C2: 65.41 };
  return {
    ready,
    now: () => (ac ? ac.currentTime : 0),
    crowd: () => {}, // v0.224: 계속 깔리던 노이즈 함성 루프 제거(잡소리)
    countdown(n, vol = 1) { if (!ready()) return; const t = ac.currentTime + 0.01; timpani(N.G2, t, 0.45 * vol); bell(n === 1 ? 1046 : 784, t, 0.1 * vol); },
    start(vol = 1) {
      if (!ready()) return; const t = ac.currentTime + 0.01;
      pistol(t); crash(t + 0.05, 0.3 * vol); cheerSwell(t + 0.1, 0.1 * vol, 2.4);
      // 빠-빠-빠-빰~! 출발 팡파르
      const v = 0.34 * vol;
      chord([N.G4, N.C4], t + 0.15, 0.13, v); chord([N.G4, N.C4], t + 0.32, 0.13, v); chord([N.G4, N.C4], t + 0.49, 0.13, v);
      chord([N.C5, N.E4, N.G4, N.C4], t + 0.68, 1.0, v * 1.25);
      timpani(N.C2 * 2, t + 0.68, 0.55 * vol); kick(t + 0.68, 0.6 * vol);
    },
    beat(when, strong, final, vol = 1) {
      if (!ready()) return; const t = Math.max(ac.currentTime + 0.005, when);
      kick(t, (strong ? 0.34 : 0.2) * vol);
      if (final && strong) timpani(N.C3, t, 0.16 * vol);
    },
    event(kind, vol = 1) {
      if (!ready()) return; const t = ac.currentTime + 0.01;
      if (kind === "ref") whistle(t, 0.06 * vol);
      else if (kind === "pass") bell(1318, t, 0.05 * vol);
      else if (kind === "drama") timpani(N.G2, t, 0.28 * vol);
      else if (kind === "finish") bell(988, t, 0.07 * vol);
    },
    victory(vol = 1) {
      if (!ready()) return; const t = ac.currentTime + 0.02; const v = 0.38 * vol;
      // 팀파니 롤 → 다-다-다 → 빠밤~!!
      for (let i = 0; i < 10; i++) timpani(i % 2 ? N.G2 : N.C2 * 2, t + i * 0.055, 0.16 + i * 0.03);
      crash(t + 0.58, 0.4 * vol, 2.8);
      chord([N.C4, N.E4, N.G4], t + 0.58, 0.32, v);
      chord([N.F4, N.A4, N.C5], t + 0.94, 0.32, v);
      chord([N.G4, N.B4, N.D5], t + 1.30, 0.32, v);
      chord([N.C5, N.E5, N.G5, N.C4], t + 1.68, 1.9, v * 1.3);
      timpani(N.C2 * 2, t + 1.68, 0.7 * vol); kick(t + 1.68, 0.7 * vol); crash(t + 1.68, 0.35 * vol, 3); cheerSwell(t + 0.6, 0.13 * vol, 3.2);
    }
  };
})();

// ---------- 시간표 ----------
export const RACE_PERIOD = 600;
export const HIGH_ODDS_THRESHOLD = 5; // v0.297: 고배당 알림 기준(×5 이상) — v0.233부터 정의 누락으로 ReferenceError
export const RACE_RUN_LOCK = 95; // 경기 진행·정산 구간(초): 이 동안 다음 경기 응원 금지
export function raceStartSec(raceNo) { return raceNo * RACE_PERIOD; }
// v0.244: 매시 정각(:00, raceNo % 6 === 0)은 사커리그 전용 타임 — 이어달리기 1타임 휴식
export function isSoccerHourSlot(raceNo) { return ((raceNo % 6) + 6) % 6 === 0; }
export function nextRaceNo(nowSec) {
  const raw = Math.floor(nowSec / RACE_PERIOD) + 1;
  return isSoccerHourSlot(raw) ? raw + 1 : raw;
}
export function currentRaceNo(nowSec) { return Math.floor(nowSec / RACE_PERIOD); }

// ---------- UI ----------
export function initRelayStadium(ctx) {
  const { $, getSupabase, state, map, L } = ctx;
  let serverOffset = 0; // 서버시각 - 로컬시각 (초)
  const nowSec = () => Date.now() / 1000 + serverOffset;
  let stadiums = [];
  const stadiumMarkers = new Map();
  let openStadium = null;
  let enteredStadiumId = null; // 경기장 워프·입장한 유저 추적 (입장 유저 전용 사운드 · v0.292)
  const STADIUM_ALERT_PREF_KEY = "onetoria_myworld_stadium_alert";
  const isStadiumAlertEnabled = () => {
    try { return localStorage.getItem(STADIUM_ALERT_PREF_KEY) !== "off"; } catch (_) { return true; }
  };
  function setStadiumAlertEnabled(on) {
    try { localStorage.setItem(STADIUM_ALERT_PREF_KEY, on ? "on" : "off"); } catch (_) {}
    if (!on) $("relayAlert")?.classList.remove("show", "high-odds");
    ctx.showBanner?.(on ? "🔔 경기장 글로벌 알림이 켜졌습니다." : "🔕 경기장 글로벌 알림이 꺼졌습니다. (경기장 모달에서 다시 켤 수 있습니다)", 3200, "ok");
  }
  const combinedJackpotOf = (s) => Number(s?.jackpot || 0) + Number(s?.soccer_jackpot || 0);
  // A안: 1순위 내 베팅/입장 경기장 → 2순위 통합 이월 풀 1위 대표 경기장 (동률 시 최인접)
  function pickAlertStadium(raceNo = null) {
    const active = stadiums.filter((s) => s.active);
    if (!active.length) return null;
    if (raceNo != null) {
      const myBetSt = active.find((s) => myBetRaces.has(`${s.id}:${raceNo}`));
      if (myBetSt) return myBetSt;
    }
    const anyBetSt = active.find((s) => {
      for (const k of myBetRaces) { if (k.startsWith(`${s.id}:`)) return true; }
      return false;
    });
    if (anyBetSt) return anyBetSt;
    if (enteredStadiumId) {
      const ent = active.find((s) => s.id === enteredStadiumId);
      if (ent && isNearStadiumForAudio(ent)) return ent;
    }
    const sorted = active.map((s) => ({
      s,
      jp: combinedJackpotOf(s),
      d: ctx.distMeters(state.pos.lat, state.pos.lng, s.lat, s.lng)
    })).sort((a, b) => (b.jp - a.jp) || (a.d - b.d));
    return sorted[0].s;
  }
  function openStadiumDirectory() {
    openRelayModal("__LIST__");
  }
  let activeTab = "relay"; // "relay" | "soccer" (v0.235)
  let soccerApi = null;
  let modalTimer = null;
  let rafId = 0;
  const simCache = new Map();
  let lastState = null;
  let lastClaimAt = 0;
  const imgCache = new Map();
  const img = (src) => { if (!imgCache.has(src)) { const im = new Image(); im.src = src; imgCache.set(src, im); } return imgCache.get(src); };

  const sb = () => (state.authenticated ? getSupabase() : null);

  // v0.221: 경기장 목록은 공개 데이터 → 로그인 완료를 기다리지 않고 읽음.
  //  예전엔 시작 6초 뒤 한 번만(로그인 전이면 빈 목록) 읽고 2분 뒤 재시도라, 그동안 경기장이 안 보이고
  //  안전지대도 꺼져 몬스터에게 맞았음 → 기기 캐시로 즉시 표시 + 실패 시 8초마다 재시도 + 1분마다 갱신
  const STAD_CACHE = "onetoria_relay_stadiums_v1";
  let stadiumsOk = false, lastLoadAt = 0, loading = false, lastLoadPos = null;
  try {
    const c = JSON.parse(localStorage.getItem(STAD_CACHE) || "null");
    if (Array.isArray(c?.list) && Date.now() - (c.at || 0) < 7 * 86400000) stadiums = c.list.filter((x) => x && x.id && Number.isFinite(x.lat) && Number.isFinite(x.lng));
  } catch (_) {}
  async function loadStadiums() {
    let s = null;
    try { s = getSupabase(); } catch (_) {}
    if (!s || loading) return;
    loading = true;
    lastLoadAt = Date.now();
    lastLoadPos = state.pos ? { lat: state.pos.lat, lng: state.pos.lng } : null;
    try {
      const { data, error } = await s.from("myworld_relay_stadiums").select("id, owner_id, owner_name, tile_key, lat, lng, name, active, jackpot, races_settled, soccer_jackpot, soccer_settled").limit(300);
      if (error || !Array.isArray(data)) return; // 실패해도 이전 목록(안전지대)은 유지
      stadiums = data;
      stadiumsOk = true;
      try { localStorage.setItem(STAD_CACHE, JSON.stringify({ at: Date.now(), list: data.map(({ id, owner_id, owner_name, tile_key, lat, lng, name, active, jackpot, soccer_jackpot }) => ({ id, owner_id, owner_name, tile_key, lat, lng, name, active, jackpot, soccer_jackpot })) })); } catch (_) {}
      renderStadiumMarkers();
    } catch (_) {} finally { loading = false; }
  }

  function renderStadiumMarkers() {
    const keep = new Set();
    stadiums.forEach((st) => {
      if (!st.active && String(st.tile_key || "").startsWith("DELETED:")) return;
      keep.add(st.id);
      const totalJackpot = Number(st.jackpot || 0) + Number(st.soccer_jackpot || 0);
      const html = `<div class="wm-marker relay-stadium${st.active ? " on" : ""}"><img class="struct-img" src="../assets/images/worldmap/relay/stadium.png" style="width:66px;height:66px;" alt="경기장" />
        <div class="wm-name-plate ${st.owner_id === state.userId ? "player" : "boss"}">🏟️ ${st.active ? "종합 경기장 운영 중" : "경기장 휴업"}${totalJackpot > 0 ? ` · 💰💎${totalJackpot.toLocaleString()}` : ""}</div></div>`;
      const icon = L.divIcon({ className: "", html, iconSize: [80, 84], iconAnchor: [40, 70] });
      let mk = stadiumMarkers.get(st.id);
      if (!mk) {
        mk = L.marker([st.lat, st.lng], { icon, zIndexOffset: 410 }).addTo(map);
        mk.on("click", (e) => { L.DomEvent.stopPropagation(e); openRelayModal(st.id); });
        stadiumMarkers.set(st.id, mk);
      } else {
        mk.setLatLng([st.lat, st.lng]);
        mk.setIcon(icon);
      }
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
      e = { reveal: null, final: false, busy: false, nextTry: 0, tries: 0, confirmed: false };
      reveals.set(key, e);
      if (reveals.size > 40) reveals.delete(reveals.keys().next().value);
    }
    const t = nowSec() - raceStartSec(raceNo);
    // v0.231: 결과 공개는 출발 2초 전부터 (함성 마감 -4초 뒤 2초 여유 — 마지막 함성 저장이 끝난 뒤 계산)
    //  + 출발 3초 뒤 한 번 더 확인해 서버 결과가 바뀌었으면 애니메이션을 서버 결과로 맞춤
    if (e.final && e.reveal && !e.confirmed && !e.busy && t >= 3 && t < 100) {
      const s0 = sb();
      if (s0) {
        e.busy = true;
        s0.rpc("myworld_relay_reveal", { p_stadium: stadiumId, p_race: raceNo }).then(({ data }) => {
          e.busy = false; e.confirmed = true;
          if (data?.ok && data.winner != null && Number(data.winner) !== Number(e.reveal.winner)) e.reveal = { buffs: data.buffs || [0, 0, 0, 0], r: data.r, winner: data.winner };
        }, () => { e.busy = false; e.confirmed = true; });
      }
    }
    if (!e.final && !e.busy && t >= -2 && t < 100 && Date.now() >= e.nextTry) {
      // v0.225: 재시도는 최대 6번 · 1.5→3→6→12초로 점점 늦게 (서버 호출 폭주 방지)
      if (e.tries >= 6) { e.final = true; return e; }
      e.tries += 1;
      const s = sb();
      if (!s) { if (t > 3) e.final = true; return e; }
      e.busy = true;
      s.rpc("myworld_relay_reveal", { p_stadium: stadiumId, p_race: raceNo }).then(({ data, error }) => {
        e.busy = false;
        if (data?.ok) { e.reveal = { buffs: data.buffs || [0, 0, 0, 0], r: data.r, winner: data.winner }; e.final = true; }
        else if (error && /myworld_relay_reveal|schema cache|does not exist/i.test(String(error.message || ""))) e.final = true; // 서버 SQL 적용 전 → 예전 공식
        else e.nextTry = Date.now() + Math.min(12000, 1500 * 2 ** (e.tries - 1));
      }, () => { e.busy = false; e.nextTry = Date.now() + Math.min(12000, 1500 * 2 ** (e.tries - 1)); });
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
      if (Array.isArray(data.mine) && data.mine.length > 0) myBetRaces.add(`${stadiumId}:${raceNo}`);
      return data;
    } catch (_) { return null; }
  }

  // 미정산 경기 정산 + 배당·세금 수령 → 💎 마정석 지급 (v0.227 · currency 'gold' 기록은 골드로: 전환 전 경기·환불)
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
        const isStone = (x) => x.currency === "stone";
        const sum = (f) => items.filter(f).reduce((a, x) => a + Number(x.amount || 0), 0);
        const winS = sum((x) => x.kind === "win" && isStone(x)), taxS = sum((x) => x.kind === "tax" && isStone(x));
        const winG = sum((x) => x.kind === "win" && !isStone(x)), taxG = sum((x) => x.kind === "tax" && !isStone(x)), refG = sum((x) => x.kind === "refund" && !isStone(x));
        const refS = sum((x) => x.kind === "refund" && isStone(x));
        // 💎 마정석
        const stones = winS + taxS + refS;
        if (stones > 0 && state.player) {
          if (!state.player.consumables) state.player.consumables = {};
          const nextStones = Number.isFinite(Number(data.stoneBalance))
            ? Number(data.stoneBalance)
            : Number(state.player.consumables.magicStone || 0) + stones;
          state.player.consumables.magicStone = nextStones;
          state.cloudMagicStone = nextStones;
          ctx.syncProfile?.();
        }
        // 골드 (마정석 전환 전 경기 정산분 · 전환 때 환불)
        if (winG > 0) ctx.creditGp(winG, "myworld_relay_win", "이어달리기 응원 성공");
        if (taxG > 0) ctx.creditGp(taxG, "myworld_relay_tax", "경기장 영주 세금 10%");
        if (refG > 0) ctx.creditGp(refG, "myworld_relay_refund", "이어달리기 응원 환불(마정석 전환)");
        if (winG + taxG + refG > 0) ctx.flushGpDeltaToDb(true);
        ctx.SFX.enchantOk();
        const parts = [];
        if (winS > 0) parts.push(`응원 성공 +💎${winS.toLocaleString()}`);
        if (taxS > 0) parts.push(`영주 세금 +💎${taxS.toLocaleString()}`);
        if (refS > 0) parts.push(`응원 환불 +💎${refS.toLocaleString()}`);
        if (winG > 0) parts.push(`응원 성공 +${winG.toLocaleString()} 골드`);
        if (taxG > 0) parts.push(`영주 세금 +${taxG.toLocaleString()} 골드`);
        if (refG > 0) parts.push(`골드 응원 환불 +${refG.toLocaleString()} 골드`);
        if (winS > 0 || winG > 0) ctx.launchEnchantFireworks(`🏟️ 이어달리기 응원 성공!! ${winS > 0 ? `+💎${winS.toLocaleString()}` : `+${winG.toLocaleString()} 골드`}`);
        if (parts.length) ctx.showBanner(`🏟️ ${parts.join(" · ")}`, 6000, "ok");
        ctx.updateHUD();
        ctx.saveLocal();
      }
    } catch (_) {}
  }

  // ---------- 실시간 배당률 계산 · 변동 감지 · 5배↑ 고배당 글로벌 알림 (v0.233) ----------
  const prevOddsMap = new Map(); // `${stId}:${raceNo}:${teamIdx}` -> number
  const highOddsAlerted = new Set(); // `${stId}:${raceNo}:${phase}` (중복 알림 방지)

  function computeRelayOdds(pools, jackpot) {
    const totalPool = (pools || []).reduce((a, p) => a + Number(p?.pool || 0), 0);
    const seed = Math.floor(Number(jackpot || 0) / 4);
    const prize = Math.floor(totalPool * 0.9) + seed * 4;
    const byTeam = [0, 1, 2, 3].map((i) => {
      const pool = Number(pools?.[i]?.pool || 0);
      const odds = pool + seed > 0 ? prize / (pool + seed) : null;
      return { pool, seed, odds };
    });
    return { totalPool, seed, prize, byTeam };
  }

  function showHighOddsGlobalAlert(st, raceNo, highTeams, isLocked, betCloseIn) {
    if (!isStadiumAlertEnabled()) return;
    const box = $("relayAlert");
    if (!box || !highTeams.length) return;
    const activeCnt = stadiums.filter((s) => s.active).length;
    const summary = highTeams.map((h) => `${h.team.emoji} ${escapeHtml(h.team.name)} <b>×${h.odds.toFixed(2)}</b>`).join(" · ");
    const timeTxt = isLocked
      ? "🔒 확정 배당률 발표! 지금 바로 생중계를 확인하세요"
      : `⏰ 응원 마감까지 ${fmtMS(betCloseIn)} · 지금 바로 고배당 팀에 응원하세요!`;
    box.classList.add("high-odds");
    box.innerHTML = `<div class="ra-title">🔥 [5배↑ 고배당 찬스!] ${escapeHtml(st.name)} 제 ${raceNo % 10000}경기</div>
      <div class="ra-sub">${summary}<br><span style="color:#fde68a;">${timeTxt}</span></div>
      <div class="ra-btns">
        <button type="button" data-ra="bet" style="background:#f59e0b;color:#111;font-weight:900;">📣 바로 응원하러 가기</button>
        <button type="button" data-ra="warp">📺 경기장 워프</button>
        ${activeCnt > 1 ? `<button type="button" data-ra="list">🏟️ 전체(${activeCnt}곳)</button>` : ""}
        <button type="button" data-ra="mute" title="경기장 글로벌 알림 끄기">🔕</button>
        <button type="button" data-ra="close">✕</button>
      </div>`;
    box.classList.add("show");
    box.querySelector('[data-ra="bet"]')?.addEventListener("click", () => { box.classList.remove("show", "high-odds"); openRelayModal(st.id); });
    box.querySelector('[data-ra="warp"]')?.addEventListener("click", () => { box.classList.remove("high-odds"); warpToStadium(st); });
    box.querySelector('[data-ra="list"]')?.addEventListener("click", () => { box.classList.remove("show", "high-odds"); openStadiumDirectory(); });
    box.querySelector('[data-ra="mute"]')?.addEventListener("click", () => setStadiumAlertEnabled(false));
    box.querySelector('[data-ra="close"]')?.addEventListener("click", () => box.classList.remove("show", "high-odds"));
    clearTimeout(box._hideT);
    box._hideT = setTimeout(() => box.classList.remove("show", "high-odds"), 18000);
    if (isNearStadiumForAudio(st)) ctx.SFX.alarm?.();
  }

  function checkHighOddsAndAlert(st, raceNo, pools, jackpot, isLocked, betCloseIn = 0) {
    if (!st || !st.active) return;
    const { totalPool, byTeam } = computeRelayOdds(pools, jackpot);
    if (totalPool <= 0 && Number(jackpot || 0) <= 0) return;
    const teams = relayTeams(st.id, raceNo);
    const highTeams = teams
      .map((team, idx) => ({ team, odds: byTeam[idx]?.odds }))
      .filter((x) => x.odds != null && x.odds >= 5.0);
    if (!highTeams.length) return;
    const key = `${st.id}:${raceNo}:${isLocked ? "locked" : "pre"}:${highTeams.map((x) => x.team.idx).join(",")}`;
    if (highOddsAlerted.has(key)) return;
    highOddsAlerted.add(key);
    if (highOddsAlerted.size > 60) highOddsAlerted.delete(highOddsAlerted.keys().next().value);
    showHighOddsGlobalAlert(st, raceNo, highTeams, isLocked, betCloseIn);
  }

  function teamCardHtml(team, pools, totalPool, jackpot, mineBets, canBet, isLocked = false, stId = "", raceNo = 0) {
    const pool = Number(pools?.[team.idx]?.pool || 0);
    const seed = Math.floor(Number(jackpot || 0) / 4);
    const prize = Math.floor(totalPool * 0.9) + seed * 4;
    const odds = pool + seed > 0 ? prize / (pool + seed) : null;
    const mine = mineBets.filter((b) => b.team === team.idx).reduce((a, b) => a + Number(b.amount), 0);
    const stars = Math.round(((team.strength - 50) / 50) * 4) + 1;
    const isHigh = odds != null && odds >= 5.0;
    const pKey = `${stId}:${raceNo}:${team.idx}`;
    const prevO = prevOddsMap.get(pKey);
    let deltaHtml = "";
    if (odds != null && prevO != null && Math.abs(odds - prevO) >= 0.01) {
      const up = odds > prevO;
      deltaHtml = ` <span class="rt-odds-delta ${up ? "up" : "dn"}">${up ? "▲" : "▼"}${Math.abs(odds - prevO).toFixed(2)}</span>`;
    }
    if (odds != null && stId) prevOddsMap.set(pKey, odds);
    const oddsLabel = odds
      ? `${isLocked ? "🔒확정 " : "실시간 "}×${odds.toFixed(2)}${isHigh ? " 🔥" : ""}${deltaHtml}`
      : (isLocked ? "🔒확정 —" : "배당 대기");
    return `
      <div class="relay-team${isHigh ? " rt-high" : ""}" data-tcard="${team.idx}" style="--tc:${team.color}">
        <div class="rt-live" data-tlive="${team.idx}"></div>
        <div class="rt-head"><strong>${team.emoji} ${team.name}</strong><span class="rt-odds${isHigh ? " high-odds" : ""}" data-todds="${team.idx}">${oddsLabel}</span></div>
        <div class="rt-runners">${team.runners.map((r, i) => `<div class="rt-r"><img src="${spriteUrl(r.key, "idle", 0)}" alt="" /><small>${i + 1}. ${r.name}</small></div>`).join("")}</div>
        <div class="rt-meta" data-tmeta="${team.idx}">전력 ${"★".repeat(stars)}${"☆".repeat(5 - stars)} · 응원 💎${pool.toLocaleString()}${seed ? ` <span style="color:#93c5fd">+🏦${seed.toLocaleString()}</span>` : ""}${mine ? ` · <b style="color:#fde047">내 응원 💎${mine.toLocaleString()}</b>` : ""}</div>
        ${canBet ? `
          <div class="rt-cheer-bar">
            <button class="m-mini relay-bet-btn" data-team="${team.idx}" data-amt="50" type="button">💎50</button>
            <button class="m-mini relay-bet-btn" data-team="${team.idx}" data-amt="200" type="button">💎200</button>
            <button class="m-mini relay-bet-btn" data-team="${team.idx}" data-amt="1000" type="button">💎1,000</button>
            <input class="rt-custom-amt" data-tamt="${team.idx}" type="number" min="1" max="1000" placeholder="직접" />
            <button class="m-mini relay-bet-btn rt-custom-go" data-team="${team.idx}" data-amt="custom" type="button">응원</button>
          </div>` : ""}
      </div>`;
  }

  // 경기 시작 전/마감 구간에서 모달을 깜빡이지 않고 실시간 배당률·풀만 부드럽게 갱신
  function updateModalOddsInPlace(st, raceNo, data, isLocked, betCloseIn) {
    if (!data || !st) return;
    const pools = data.pools || [];
    const mine = data.mine || [];
    const { totalPool, seed, prize, byTeam } = computeRelayOdds(pools, st.jackpot);
    const teams = relayTeams(st.id, raceNo);
    const poolSummary = $("relayPoolSummary");
    if (poolSummary) {
      poolSummary.innerHTML = `총 응원 💎${totalPool.toLocaleString()} · 참가 ${data.bettors || 0}명 · 우승 상금 풀 💎${prize.toLocaleString()}${Number(st.jackpot) >= 4 ? ` <span style="color:#93c5fd">(🏦 이월 💎${Number(st.jackpot).toLocaleString()} 균등)</span>` : ""}`;
    }
    teams.forEach((team) => {
      const info = byTeam[team.idx];
      const odds = info.odds;
      const isHigh = odds != null && odds >= 5.0;
      const pKey = `${st.id}:${raceNo}:${team.idx}`;
      const prevO = prevOddsMap.get(pKey);
      let deltaHtml = "";
      if (odds != null && prevO != null && Math.abs(odds - prevO) >= 0.01) {
        const up = odds > prevO;
        deltaHtml = ` <span class="rt-odds-delta ${up ? "up" : "dn"}">${up ? "▲" : "▼"}${Math.abs(odds - prevO).toFixed(2)}</span>`;
      }
      if (odds != null) prevOddsMap.set(pKey, odds);
      const oddsEl = document.querySelector(`#relayBody [data-todds="${team.idx}"]`);
      if (oddsEl) {
        oddsEl.classList.toggle("high-odds", isHigh);
        oddsEl.innerHTML = odds
          ? `${isLocked ? "🔒확정 " : "실시간 "}×${odds.toFixed(2)}${isHigh ? " 🔥" : ""}${deltaHtml}`
          : (isLocked ? "🔒확정 —" : "배당 대기");
      }
      const cardEl = document.querySelector(`#relayBody [data-tcard="${team.idx}"]`);
      if (cardEl) cardEl.classList.toggle("rt-high", isHigh);
      const metaEl = document.querySelector(`#relayBody [data-tmeta="${team.idx}"]`);
      if (metaEl) {
        const stars = Math.round(((team.strength - 50) / 50) * 4) + 1;
        const myAmt = mine.filter((b) => b.team === team.idx).reduce((a, b) => a + Number(b.amount), 0);
        metaEl.innerHTML = `전력 ${"★".repeat(stars)}${"☆".repeat(5 - stars)} · 응원 💎${info.pool.toLocaleString()}${seed ? ` <span style="color:#93c5fd">+🏦${seed.toLocaleString()}</span>` : ""}${myAmt ? ` · <b style="color:#fde047">내 응원 💎${myAmt.toLocaleString()}</b>` : ""}`;
      }
    });
    checkHighOddsAndAlert(st, raceNo, pools, st.jackpot, isLocked, betCloseIn);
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
      const alertOn = isStadiumAlertEnabled();
      const sortedStadiums = stadiums
        .filter((x) => x.active || x.owner_id === state.userId)
        .sort((a, b) => combinedJackpotOf(b) - combinedJackpotOf(a));
      body.innerHTML = `
        <div class="info-box" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <span>🔔 <strong>경기장 글로벌 알림</strong> (이월 풀 1위 대표 경기장 · 내 베팅 우선)</span>
          <button class="m-mini" id="stadiumAlertToggleBtn" type="button" style="border-color:${alertOn ? "#34d399" : "#94a3b8"};color:${alertOn ? "#6ee7b7" : "#cbd5e1"};">${alertOn ? "🔔 알림 ON" : "🔕 알림 OFF"}</button>
        </div>
        <div class="info-box">🏟️ <strong>몬스터 이어달리기</strong> — 몬스터 4마리가 한 팀이 되어 400m를 이어 달립니다. 바나나·다리 걸기·지름길·도핑… <strong>반칙이 난무!</strong><br>
        응원 마감 뒤 1분은 <strong>📣 함성 타임</strong> — 응원하는 팀을 연타하면 그 팀 선수들이 힘을 받습니다!<br>
        경기 시작 1분 전까지 이길 팀을 <strong>💎 마정석</strong>으로 응원하면, 맞힌 사람들이 응원 마정석(세금 10% 제외)을 응원한 개수 비율대로 나눠 가집니다. 아무도 못 맞히면 상금이 다음 경기로 쌓입니다.</div>
        ${sortedStadiums.length ? `<div class="info-box"><strong>🏟️ 전체 경기장 (${sortedStadiums.length}곳 · 통합 이월 풀 순)</strong>${sortedStadiums.map((x, idx) => `<div class="gear-row"><div style="flex:1;">${idx === 0 ? "🏆 " : ""}🏟️ ${escapeHtml(x.name)}<br><small>영주 ${escapeHtml(x.owner_name)} · 통합 이월 풀 💎${combinedJackpotOf(x).toLocaleString()} · ${Math.round(ctx.distMeters(state.pos.lat, state.pos.lng, x.lat, x.lng)).toLocaleString()}m</small></div><button class="m-mini" data-open-stadium="${x.id}" type="button">${x.owner_id === state.userId ? (x.active ? "👑 관리" : "👑 관리 (휴업 중)") : "입장"}</button></div>`).join("")}</div>` : `<div class="info-box" style="text-align:center;">아직 열린 경기장이 없습니다.</div>`}
        ${myStadium ? "" : `<div class="info-box"><strong>👑 종합 스타디움 개최 (영주 전용 · 이어달리기 + 사커리그 공용)</strong><br><small>내 영지 안에서 💎마정석 ${STADIUM_HOST_STONE_COST.toLocaleString()}개로 경기장을 세웁니다(1인 1개). 이어달리기(10분)와 사커리그(1시간) 응원 마정석의 10%가 <b>그 영지 영주</b>에게 세금으로 들어갑니다.</small><br>
          <button class="m-btn gold" id="relayHostBtn" type="button" ${canHost && stones >= STADIUM_HOST_STONE_COST ? "" : "disabled"}>🏟️ 여기에 종합 경기장 개최 (💎 ${stones.toLocaleString()}/${STADIUM_HOST_STONE_COST.toLocaleString()})</button>
          ${canHost ? "" : `<small style="color:#fca5a5;display:block;margin-top:4px;">내 영지 칸 안에 서 있어야 개최할 수 있습니다.</small>`}</div>`}`;
      const togBtn = $("stadiumAlertToggleBtn");
      if (togBtn) togBtn.onclick = () => { setStadiumAlertEnabled(!isStadiumAlertEnabled()); renderModal(); };
      body.querySelectorAll("[data-open-stadium]").forEach((b) => { b.onclick = () => openRelayModal(b.dataset.openStadium); });
      const hb = $("relayHostBtn");
      if (hb) hb.onclick = hostStadium;
      return;
    }
    const activeCount = stadiums.filter((x) => x.active || x.owner_id === state.userId).length;
    const alertOnInTab = isStadiumAlertEnabled();
    const tabBarHtml = `<div class="stadium-tabs" style="align-items:center;">
      <button type="button" class="st-tab${activeTab === "relay" ? " on" : ""}" data-st-tab="relay">🏃 이어달리기 (10분)</button>
      <button type="button" class="st-tab${activeTab === "soccer" ? " on" : ""}" data-st-tab="soccer">⚽ 사커리그 (1시간)</button>
      ${activeCount > 1 ? `<button type="button" class="st-tab" data-st-dir="1" style="flex:0 0 auto;padding:6px 9px;" title="전체 경기장 목록">🏟️ ${activeCount}곳</button>` : ""}
      <button type="button" class="st-tab" data-st-alert-tog="1" style="flex:0 0 auto;padding:6px 9px;" title="경기장 글로벌 알림 켜기/끄기">${alertOnInTab ? "🔔" : "🔕"}</button>
    </div>`;
    if (activeTab === "soccer" && soccerApi) {
      await soccerApi.renderSoccerModal(st, body, tabBarHtml);
      body.querySelectorAll("[data-st-tab]").forEach((b) => {
        b.onclick = () => { activeTab = b.dataset.stTab; renderModal(); };
      });
      body.querySelector("[data-st-dir]")?.addEventListener("click", () => openStadiumDirectory());
      body.querySelector("[data-st-alert-tog]")?.addEventListener("click", () => { setStadiumAlertEnabled(!isStadiumAlertEnabled()); renderModal(); });
      return;
    }
    soccerApi?.stopCanvas();
    const nxt = nextRaceNo(ns);
    const cur = currentRaceNo(ns);
    const curStart = raceStartSec(cur);
    const live = st.active && ns - curStart < 95; // 경기 중계 구간
    const betCloseIn = raceStartSec(nxt) - 60 - ns;
    // v0.229 버그 수정: 경기 중(출발~결승·정산, 95초)에는 응원 금지 — 끝난 뒤 다음 경기 응원이 열림
    const raceRunning = ns - curStart < RACE_RUN_LOCK;
    const canBet = st.active && betCloseIn > 0 && !raceRunning;
    // v0.232: 경기 진행 중(출발~95초)에는 "지금 달리는 경기" 선수단·응원·실시간 순위를 보여 줌
    //   (예전엔 출발하자마자 다음 경기 선수단으로 바뀌어, 지금 우승팀과 화면 팀이 달라 헷갈렸음)
    const showLive = st.active && raceRunning;
    const showRace = showLive ? cur : nxt;
    const data = await fetchState(st.id, showRace);
    lastState = data;
    if (lastState) lastState._race = showRace;
    if (data?.mine?.length) wantSettleCard(st, showRace); // 📺 내가 응원한 경기는 정산 중계 받기
    if (data?.stadium) Object.assign(st, data.stadium);
    const teams = relayTeams(st.id, showRace);
    const pools = data?.pools || [];
    const { totalPool, seed, prize, byTeam } = computeRelayOdds(pools, st.jackpot);
    const isOddsLocked = showLive || !canBet;
    const mine = data?.mine || [];
    const hist = data?.history || [];
    const isOwner = st.owner_id === state.userId;
    const confirmedOddsLine = teams.map((t, idx) => {
      const o = byTeam[idx]?.odds;
      return `<span style="color:${t.color};font-weight:900;">${t.emoji} ${o ? `×${o.toFixed(2)}${o >= 5 ? "🔥" : ""}` : "—"}</span>`;
    }).join(" · ");
    const relayJackpot = Number(st.jackpot || 0);
    const soccerJackpot = Number(st.soccer_jackpot || 0);
    const combinedJackpot = relayJackpot + soccerJackpot;
    const relayHistRows = hist.map((h) => {
      const hTeams = relayTeams(st.id, Number(h.race_no));
      const wt = hTeams[Number(h.winner)] || { emoji: TEAM_EMOJI[h.winner] || "🏆", name: `${Number(h.winner) + 1}팀`, color: "#fde047" };
      const poolAmt = Number(h.pool || 0);
      const winCnt = Number(h.winners || 0);
      return `<tr>
        <td>#${Number(h.race_no) % 10000}</td>
        <td style="color:${wt.color};font-weight:800;">${wt.emoji} ${escapeHtml(wt.name)}</td>
        <td>💎${poolAmt.toLocaleString()}</td>
        <td>${winCnt > 0 ? `<span class="ht-ok">${winCnt}명 적중</span>` : `<span class="ht-carry">상금 이월</span>`}</td>
      </tr>`;
    }).join("");
    body.innerHTML = `
      ${tabBarHtml}
      <div class="relay-top">
        <div><strong>🏟️ ${escapeHtml(st.name)}</strong><br><small>영주 ${escapeHtml(st.owner_name)} · 세금 10% · ${st.active ? "🟢 이어달리기(10분) · 사커(1시간)" : "⚫ 휴업 중"}</small></div>
        <div class="relay-jack">💰 통합 이월 풀<br><b>💎${combinedJackpot.toLocaleString()}</b><small style="display:block;font-size:10px;color:#fde68a;margin-top:1px;">🏃${relayJackpot.toLocaleString()} + ⚽${soccerJackpot.toLocaleString()}</small></div>
      </div>
      ${isOwner ? `<div class="info-box" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;"><span style="flex:1;min-width:120px;">👑 내 경기장 · 정산 ${st.races_settled || 0}경기</span><button class="m-mini" id="relayMoveBtn" type="button" title="지금 서 있는 내 영지 자리로 경기장을 옮깁니다">📍 여기로 이전</button><button class="m-mini" id="relayToggleBtn" type="button">${st.active ? "⏸️ 휴업" : "▶️ 활성화"}</button></div>` : ""}
      <button class="m-btn ${live ? "gold" : "ghost"}" id="relayWatchBtn" type="button">📺 ${live ? `지금 제 ${cur % 10000}경기 생중계 중 — ` : ""}${ctx.distMeters(state.pos.lat, state.pos.lng, st.lat, st.lng) > 250 ? "경기장으로 워프" : "지도에서 보기"}</button>
      ${showLive ? `<div class="info-box relay-next relay-live-box">
        <strong>🔴 LIVE 제 ${cur % 10000}경기</strong> · <b id="relayLiveClock"></b>
        <div class="relay-confirmed-odds">🔒 <b>확정 배당률:</b> ${confirmedOddsLine}</div>
        <div id="relayLiveRank" class="relay-live-rank"></div>
        <small id="relayPoolSummary">이 경기 응원 💎${totalPool.toLocaleString()} · 참가 ${data?.bettors || 0}명 · 우승 상금 풀 💎${prize.toLocaleString()}</small>
        <br><small style="color:#fdba74;">⏭️ 다음 경기 #${nxt % 10000} 선수단과 응원은 결승·정산 후 <b id="relayNextOpen">${fmtMS(curStart + RACE_RUN_LOCK - ns)}</b> 뒤 공개</small>
      </div>` : `<div class="info-box relay-next">
        <strong>다음 경기 #${nxt % 10000}</strong> · 시작까지 <b id="relayStartIn">${fmtMS(raceStartSec(nxt) - ns)}</b>
        · ${canBet ? `응원 마감까지 <b id="relayCloseIn" style="color:#fde047;">${fmtMS(betCloseIn)}</b>` : st.active && raceRunning && betCloseIn > 0 ? `<b style="color:#fdba74;">🏁 제 ${cur % 10000}경기 진행 중 — 결승 후 ${fmtMS(curStart + RACE_RUN_LOCK - ns)} 뒤 응원 시작</b>` : `<b style="color:#fca5a5;">응원 마감 · 🔒배당 확정</b>${st.active && raceStartSec(nxt) - ns > 5 ? ` · <b style="color:#fdba74;">📣 함성 타임!</b>` : ""}`}
        ${!canBet ? `<div class="relay-confirmed-odds">🔒 <b>확정 배당률:</b> ${confirmedOddsLine}</div>` : `<div style="font-size:11px;color:#67e8f9;margin-top:3px;">📊 실시간 배당 변동 중 (4초 자동 갱신) · 보유 <b>💎${Math.floor(state.player?.consumables?.magicStone || 0).toLocaleString()}</b> · 각 팀 아래 버튼으로 바로 응원!</div>`}
        <small id="relayPoolSummary">총 응원 💎${totalPool.toLocaleString()} · 참가 ${data?.bettors || 0}명 · 우승 상금 풀 💎${prize.toLocaleString()}${Number(st.jackpot) >= 4 ? ` <span style="color:#93c5fd">(🏦 이월 💎${Number(st.jackpot).toLocaleString()} 균등)</span>` : ""}</small>
      </div>`}
      ${data ? "" : `<div class="info-box" style="color:#fca5a5;">⚠️ 서버 경기 정보를 불러오지 못했습니다 (경기장 서버 준비 중일 수 있어요).</div>`}
      <div class="relay-teams">${teams.map((t) => teamCardHtml(t, pools, totalPool, st.jackpot, mine, canBet, isOddsLocked, st.id, showRace)).join("")}</div>
      ${hist.length ? `<div class="info-box"><strong>📊 최근 이어달리기 경기 결과</strong><table class="hist-table"><thead><tr><th>경기</th><th>우승팀</th><th>총 풀</th><th>정산</th></tr></thead><tbody>${relayHistRows}</tbody></table></div>` : ""}
      <small style="color:#94a3b8;display:block;">※ 우승팀은 팀 전력·📣함성 열기와 서버 비밀 추첨값으로 출발 직전에 결정되고(응원 마감 전엔 아무도 알 수 없음), 반칙은 연출입니다. 🏦 시스템 응원은 이월 상금으로만 하며 세금이 없고, 시스템 몫은 다음 경기 상금으로 다시 이월됩니다. 💎 마정석 1회 1~1,000개 · 경기당 1인 최대 3,000개.</small>`;
    body.querySelectorAll("[data-st-tab]").forEach((b) => {
      b.onclick = () => { activeTab = b.dataset.stTab; renderModal(); };
    });
    body.querySelector("[data-st-dir]")?.addEventListener("click", () => openStadiumDirectory());
    body.querySelector("[data-st-alert-tog]")?.addEventListener("click", () => { setStadiumAlertEnabled(!isStadiumAlertEnabled()); renderModal(); });
    body.querySelectorAll(".relay-bet-btn").forEach((b) => {
      b.onclick = () => {
        const tIdx = Number(b.dataset.team);
        const rawAmt = b.dataset.amt === "custom"
          ? Number(body.querySelector(`[data-tamt="${tIdx}"]`)?.value || 0)
          : Number(b.dataset.amt || 0);
        placeBet(st, nxt, tIdx, rawAmt);
      };
    });
    checkHighOddsAndAlert(st, showRace, pools, st.jackpot, isOddsLocked, betCloseIn);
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
    if (showLive) updateLivePanel(st);
  }
  // 🔴 LIVE 패널 갱신 (1초마다): 지금 경기의 실시간 순위·거리 · 골인/우승 표시 (지도 애니메이션과 같은 시뮬레이션)
  function updateLivePanel(st) {
    const box = $("relayLiveRank");
    if (!box || !st) return;
    const ns = nowSec();
    const cur = currentRaceNo(ns);
    const t = ns - raceStartSec(cur);
    const sim = getSim(st.id, cur);
    const fi = Math.max(0, Math.min(sim.frames.length - 1, Math.floor(t / DT)));
    const fr = sim.frames[fi];
    const winEv = sim.events.find((e) => e.kind === "win" && e.t <= t);
    const rk = (i) => sim.ranking.findIndex((x) => x.i === i);
    const order = sim.teams.map((tm, i) => ({ i, d: fr[i][0], done: fr[i][3] })).sort((a, b) => (a.done && b.done ? rk(a.i) - rk(b.i) : b.d - a.d));
    const clk = $("relayLiveClock");
    if (clk) clk.textContent = winEv ? "🏁 경기 종료" : `${Math.max(0, t).toFixed(0)}초`;
    const no = $("relayNextOpen");
    if (no) no.textContent = fmtMS(raceStartSec(cur) + RACE_RUN_LOCK - ns);
    box.innerHTML = winEv
      ? `<div class="rl-win" style="--tc:${sim.teams[winEv.team].color}">🏆 ${sim.teams[winEv.team].emoji} ${escapeHtml(sim.teams[winEv.team].name)} 우승!</div><small>정산 결과는 출발 90초 뒤 📺 정산 중계 카드로 알려 드려요</small>`
      : order.map((o, k) => `<span style="color:${sim.teams[o.i].color}">${k + 1}위 ${sim.teams[o.i].emoji} ${Math.round(o.d)}m</span>`).join(" · ");
    order.forEach((o, k) => {
      const el = document.querySelector(`#relayBody [data-tlive="${o.i}"]`);
      if (el) el.textContent = winEv ? (o.i === winEv.team ? "🏆 우승" : `${k + 1}위`) : `${k + 1}위 · ${Math.round(o.d)}m`;
      const card = document.querySelector(`#relayBody [data-tcard="${o.i}"]`);
      if (card) { card.classList.toggle("rt-winner", Boolean(winEv && o.i === winEv.team)); card.classList.toggle("rt-lost", Boolean(winEv && o.i !== winEv.team)); }
    });
  }

  async function placeBet(st, raceNo, team, explicitAmt = null) {
    // v0.233: 각 팀 섹션 내 직관적 응원 버튼(💎50 / 💎200 / 💎1,000 / 직접 입력)에서 바로 금액 전달
    const amt = Math.floor(Number(explicitAmt != null ? explicitAmt : ($("relayAmount")?.value || 0)));
    if (!(amt >= 1 && amt <= 1000)) return ctx.notifyError("응원은 💎 마정석 1 ~ 1,000개입니다.");
    const have = Math.floor(Number(state.player?.consumables?.magicStone || 0));
    if (have < amt) return ctx.notifyError(`💎 마정석이 부족합니다. (필요 ${amt}개 / 보유 ${have}개)`);
    if (raceStartSec(raceNo) - 60 - nowSec() <= 0) return ctx.notifyError("⏰ 응원이 마감되었습니다.");
    if (nowSec() - raceStartSec(raceNo - 1) < RACE_RUN_LOCK) return ctx.notifyError("🏁 경기가 진행 중입니다. 결승 후 다음 경기 응원이 열립니다.");
    const s = sb();
    if (!s) return ctx.notifyError("로그인이 필요합니다.");
    try { await ctx.syncProfile?.(); } catch (_) {} // 서버 마정석 보유량을 최신으로 맞춘 뒤 응원
    const reqId = (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function")
      ? crypto.randomUUID()
      : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
          const r = (Math.random() * 16) | 0;
          return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
        });
    const { data, error } = await s.rpc("myworld_relay_bet_stone", { p_stadium: st.id, p_race: raceNo, p_team: team, p_amount: amt, p_request_id: reqId });
    if (error || !data?.ok) {
      const missing = error && /myworld_relay_bet_stone|schema cache|does not exist/i.test(String(error.message || ""));
      const map2 = { betting_closed: "응원이 마감되었습니다.", stone: "서버에 저장된 💎 마정석이 부족합니다. 잠시 후 다시 시도해 주세요.", limit: "경기당 최대 💎 3,000개까지 응원할 수 있습니다.", closed: "휴업 중인 경기장입니다.", too_early: "아직 응원을 받지 않는 경기입니다.", race_running: "경기가 진행 중입니다. 결승 후 다음 경기 응원이 열립니다.", bad_amount: "응원은 💎 1 ~ 1,000개입니다." };
      return ctx.notifyError(`🏟️ 응원 실패: ${missing ? "마정석 응원 서버 준비 중입니다." : (map2[data?.error] || error?.message || data?.error || "서버 오류")}`);
    }
    const nextStones = Number.isFinite(Number(data.stoneBalance))
      ? Number(data.stoneBalance)
      : Math.max(0, Number(state.player.consumables.magicStone || 0) - amt);
    state.player.consumables.magicStone = nextStones;
    state.cloudMagicStone = nextStones;
    myBetRaces.add(`${st.id}:${raceNo}`); wantSettleCard(st, raceNo); // 📺 이 경기 정산 중계 받기
    ctx.syncProfile?.();
    ctx.SFX.coin();
    ctx.showBanner(`🏟️ ${TEAM_EMOJI[team]} 팀에 💎 마정석 ${amt.toLocaleString()}개 응원 완료! 경기는 ${fmtMS(raceStartSec(raceNo) - nowSec())} 뒤 시작`, 4000, "ok");
    ctx.updateHUD();
    ctx.saveLocal();
    renderModal();
  }

  async function hostStadium(targetTileKey = null, targetLat = null, targetLng = null) {
    const useKey = targetTileKey || ctx.latLngToTile(state.pos.lat, state.pos.lng, ctx.TILE_ZOOM).key;
    const terr = state.territories[useKey];
    if (!terr || terr.ownerId !== state.userId) return ctx.notifyError("내 영지 안에서만 경기장을 개최할 수 있습니다.");
    const curStones = Math.floor(Number(state.player?.consumables?.magicStone || 0));
    if (curStones < STADIUM_HOST_STONE_COST) return ctx.notifyError(`💎 마정석 ${STADIUM_HOST_STONE_COST.toLocaleString()}개가 필요합니다. (보유: 💎${curStones.toLocaleString()})`);
    if (!window.confirm(`💎 마정석 ${STADIUM_HOST_STONE_COST.toLocaleString()}개로 이 영지에 종합 스타디움(이어달리기 + 사커리그)을 개설할까요? (1인 1경기장)`)) return;
    const s = sb();
    if (!s) return ctx.notifyError("로그인이 필요합니다.");
    const useLat = Number.isFinite(targetLat) ? targetLat : (useKey === ctx.latLngToTile(state.pos.lat, state.pos.lng, ctx.TILE_ZOOM).key ? state.pos.lat : (terr.bounds?.centerLat ?? state.pos.lat));
    const useLng = Number.isFinite(targetLng) ? targetLng : (useKey === ctx.latLngToTile(state.pos.lat, state.pos.lng, ctx.TILE_ZOOM).key ? state.pos.lng : (terr.bounds?.centerLng ?? state.pos.lng));
    const { data, error } = await s.rpc("myworld_relay_open", { p_tile_key: terr.tileKey || useKey, p_lat: useLat, p_lng: useLng, p_name: null });
    if (error || !data?.ok) {
      const m = { not_lord: "이 영지의 영주가 아닙니다(서버 기준).", already: "이미 경기장을 갖고 있습니다." };
      return ctx.notifyError(`🏟️ 개최 실패: ${m[data?.error] || error?.message || "서버 오류"}`);
    }
    const nextStones = Number.isFinite(Number(data.stoneBalance))
      ? Number(data.stoneBalance)
      : Math.max(0, curStones - STADIUM_HOST_STONE_COST);
    state.player.consumables.magicStone = nextStones;
    state.cloudMagicStone = nextStones;
    ctx.syncProfile?.();
    ctx.SFX.enchantOk();
    ctx.launchEnchantFireworks("🏟️ 종합 스타디움 (이어달리기 · 사커) 개설!");
    ctx.showBanner("🏟️ 종합 스타디움이 문을 열었습니다! 이어달리기(10분)·사커리그(1시간) 응원 💎 마정석의 10%가 영주 세금으로 들어옵니다.", 6000, "ok");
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
          if (myBetRaces.has(`${st.id}:${raceNo}`)) {
            if (last && (last.kind === "foul" || last.kind === "drama")) ctx.SFX.slash?.();
            if (last && last.kind === "win") ctx.SFX.enchantOk();
          }
        }
      }
      const clock = $("relayLiveClock");
      if (clock) clock.textContent = t < 0 ? `출발 ${Math.ceil(-t)}초 전` : t > sim.duration ? "경기 종료" : `${t.toFixed(1)}s`;
      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);
  }

  function escapeHtml(s) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

  async function openRelayModal(stadiumId = null, forceTab = null) {
    if (!state.authenticated) return ctx.notifyError("로그인 후 이용할 수 있습니다.");
    if (forceTab === "relay" || forceTab === "soccer") activeTab = forceTab;
    await loadStadiums();
    if (stadiumId === "__LIST__") {
      openStadium = null;
    } else {
      // 내 경기장이 있으면(휴업 중이어도) 내 경기장부터 — 없으면 통합 이월 풀 1위 대표 경기장
      const mineSt = stadiums.find((x) => x.owner_id === state.userId);
      openStadium = stadiumId || (mineSt?.id ?? pickAlertStadium()?.id ?? nearestActive()?.id ?? null);
      if (openStadium) enteredStadiumId = openStadium;
    }
    $("relayModal")?.classList.add("open");
    renderModal();
    clearInterval(modalTimer);
    let lastPhase = "";
    let oddsTick = 0;
    let oddsFetching = false;
    modalTimer = setInterval(() => {
      if (!$("relayModal")?.classList.contains("open")) { clearInterval(modalTimer); cancelAnimationFrame(rafId); soccerApi?.stopCanvas(); return; }
      if (activeTab === "soccer") {
        soccerApi?.tickTimer();
        return;
      }
      const ns = nowSec();
      const nxt = nextRaceNo(ns);
      const phase = `${nxt}:${ns - raceStartSec(nxt - 1) < RACE_RUN_LOCK ? "live" : raceStartSec(nxt) - 60 - ns > 0 ? "bet" : "closed"}`;
      if (phase !== lastPhase) { lastPhase = phase; oddsTick = 0; renderModal(); return; }
      if (phase.endsWith(":live")) updateLivePanel(stadiums.find((x) => x.id === openStadium));
      const si = $("relayStartIn"); if (si) si.textContent = fmtMS(raceStartSec(nxt) - ns);
      const ci = $("relayCloseIn"); if (ci) ci.textContent = fmtMS(raceStartSec(nxt) - 60 - ns);
      // v0.233: 경기 시작 전 4초마다 실시간 배당률 자동 갱신 (모달 깜빡임 없이 숫자만 반영)
      oddsTick += 1;
      if (!phase.endsWith(":live") && !document.hidden && !oddsFetching && oddsTick % 4 === 0) {
        const st = stadiums.find((x) => x.id === openStadium);
        if (st && st.active) {
          oddsFetching = true;
          fetchState(st.id, nxt).then((fresh) => {
            oddsFetching = false;
            if (!fresh || !$("relayModal")?.classList.contains("open") || openStadium !== st.id) return;
            const ns2 = nowSec();
            const closeIn2 = raceStartSec(nxt) - 60 - ns2;
            const locked2 = !(closeIn2 > 0 && ns2 - raceStartSec(currentRaceNo(ns2)) >= RACE_RUN_LOCK);
            updateModalOddsInPlace(st, nxt, fresh, locked2, closeIn2);
          }, () => { oddsFetching = false; });
        }
      }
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
  // 경기장 기준 미터 좌표(x 동쪽 · y 북쪽) → 위경도
  function geoOff(st, x, y) { const kx = M_PER_LAT * Math.cos((st.lat * Math.PI) / 180); return [st.lat + y / M_PER_LAT, st.lng + x / kx]; }
  const ringPts = (st, lane, step = 4) => { const pts = []; for (let d = 0; d <= 400; d += step) { const g = geoTrack(st, d, lane); pts.push([g.lat, g.lng]); } return pts; };
  // 🏟️ 경기장 (v0.220): 관중석 링(관중 물결) · 붉은 우레탄 트랙 · 줄무늬 잔디 · 체크무늬 결승선 · 바통 구역 · 조명탑 4개 · 깃발 · 전광판
  function buildTrackLayers(st) {
    const layers = [];
    const add = (l) => { layers.push(l.addTo(map)); return l; };
    const P = { interactive: false };
    // 관중석 (콘크리트 링 + 좌석 줄 + 관중 점 물결)
    add(L.polygon([ringPts(st, 6.6, 5), ringPts(st, 3.95, 5)], { ...P, stroke: false, fillColor: "#334155", fillOpacity: 0.92 }));
    [4.35, 4.85, 5.35, 5.85, 6.3].forEach((ln, k) => {
      add(L.polyline(ringPts(st, ln, 5), { ...P, color: k % 2 ? "#475569" : "#1e293b", weight: 5, opacity: 0.9 }));
      add(L.polyline(ringPts(st, ln, 5), { ...P, color: TEAM_COLORS[k % 4], weight: 3.4, opacity: 0.95, dashArray: "1 5", lineCap: "round", className: `relay-crowd rc${k % 3}` }));
    });
    add(L.polyline(ringPts(st, 6.65, 5), { ...P, color: "#fde047", weight: 3, opacity: 0.95 }));
    add(L.polyline(ringPts(st, 3.9, 5), { ...P, color: "#0f172a", weight: 3, opacity: 0.9 }));
    // 트랙 (붉은 우레탄) + 레인
    add(L.polygon([ringPts(st, 3.75), ringPts(st, -0.75)], { ...P, stroke: false, fillColor: "#b4432a", fillOpacity: 0.95 }));
    for (let ln = -0.5; ln <= 3.5; ln += 1) add(L.polyline(ringPts(st, ln), { ...P, color: "#fff", weight: ln === -0.5 || ln === 3.5 ? 2.6 : 1.3, opacity: 0.92 }));
    // 잔디 (줄무늬) + 업그레이드된 정규 축구장 피치 (페널티 박스 · 골 에어리어 · 골대 · 센터 서클) (v0.235)
    add(L.polygon(ringPts(st, -0.8), { ...P, stroke: false, fillColor: "#15803d", fillOpacity: 0.96 }));
    for (let k = -5; k <= 5; k += 2) add(L.polygon([geoOff(st, k * 12 - 6, -38), geoOff(st, k * 12 + 6, -38), geoOff(st, k * 12 + 6, 38), geoOff(st, k * 12 - 6, 38)], { ...P, stroke: false, fillColor: "#22c55e", fillOpacity: 0.52 }));
    // 축구장 외곽 터치라인 & 하프라인 & 센터 서클 + 센터 스폿
    add(L.polygon([geoOff(st, -62, -28), geoOff(st, 62, -28), geoOff(st, 62, 28), geoOff(st, -62, 28)], { ...P, color: "#ffffff", weight: 2.2, opacity: 0.9, fill: false }));
    add(L.polyline([geoOff(st, 0, -28), geoOff(st, 0, 28)], { ...P, color: "#ffffff", weight: 2.0, opacity: 0.88 }));
    add(L.circle([st.lat, st.lng], { ...P, radius: 10, color: "#ffffff", weight: 2.0, opacity: 0.88, fill: false }));
    add(L.circle([st.lat, st.lng], { ...P, radius: 1.4, color: "#ffffff", fillColor: "#ffffff", fillOpacity: 0.95 }));
    // 좌/우 페널티 박스 · 골 에어리어 · 페널티 스폿 · 백색 골대(네트)
    [-1, 1].forEach((side) => {
      const gx = side * 62;
      add(L.polygon([geoOff(st, gx, -17), geoOff(st, gx - side * 16, -17), geoOff(st, gx - side * 16, 17), geoOff(st, gx, 17)], { ...P, color: "#ffffff", weight: 1.8, opacity: 0.85, fill: false }));
      add(L.polygon([geoOff(st, gx, -8), geoOff(st, gx - side * 6, -8), geoOff(st, gx - side * 6, 8), geoOff(st, gx, 8)], { ...P, color: "#ffffff", weight: 1.5, opacity: 0.85, fill: false }));
      add(L.circle(geoOff(st, gx - side * 11, 0), { ...P, radius: 1.1, color: "#ffffff", fillColor: "#ffffff", fillOpacity: 0.9 }));
      add(L.polygon([geoOff(st, gx, -5.5), geoOff(st, gx + side * 4.2, -5.5), geoOff(st, gx + side * 4.2, 5.5), geoOff(st, gx, 5.5)], { ...P, color: "#f8fafc", weight: 2.2, opacity: 0.95, fillColor: "#e2e8f0", fillOpacity: 0.32 }));
    });
    const logoMarker = add(L.marker([st.lat, st.lng], { ...P, icon: L.divIcon({ className: "", html: `<div class="relay-logo">🏟️ ONETORIA<br><small>RELAY · SOCCER</small></div>`, iconSize: [120, 34], iconAnchor: [60, 17] }) }));
    layers.logoMarker = logoMarker;
    // 바통 구역 (노란 띠)
    [100, 200, 300].forEach((d) => {
      const outer = [], inner = [];
      for (let k = d - 4; k <= d + 4; k += 1) { const o = geoTrack(st, k, 3.6), n = geoTrack(st, k, -0.6); outer.push([o.lat, o.lng]); inner.unshift([n.lat, n.lng]); }
      add(L.polygon([...outer, ...inner], { ...P, stroke: false, fillColor: "#facc15", fillOpacity: 0.38 }));
      const a = geoTrack(st, d, -0.6), b = geoTrack(st, d, 3.6);
      add(L.polyline([[a.lat, a.lng], [b.lat, b.lng]], { ...P, color: "#ffffff", weight: 2.4, opacity: 0.95, dashArray: "4 4" }));
    });
    // 체크무늬 결승선 (흑백 2줄 엇갈림)
    [0, 0.55].forEach((d, k) => {
      const a = geoTrack(st, d, -0.7), b = geoTrack(st, d, 3.7);
      add(L.polyline([[a.lat, a.lng], [b.lat, b.lng]], { ...P, color: "#ffffff", weight: 6, opacity: 1 }));
      add(L.polyline([[a.lat, a.lng], [b.lat, b.lng]], { ...P, color: "#0f172a", weight: 6, opacity: 1, dashArray: "6 6", dashOffset: k ? "6" : "0" }));
    });
    // 레인 번호 (출발선 뒤)
    [0, 1, 2, 3].forEach((ln) => { const g = geoTrack(st, 397.6, ln); add(L.marker([g.lat, g.lng], { ...P, icon: L.divIcon({ className: "", html: `<div class="relay-lane-no" style="--tc:${TEAM_COLORS[ln]}">${ln + 1}</div>`, iconSize: [16, 16], iconAnchor: [8, 8] }) })); });
    const fl = geoTrack(st, 0, -1.9);
    add(L.marker([fl.lat, fl.lng], { ...P, icon: L.divIcon({ className: "", html: `<div class="relay-finish">🏁 FINISH</div>`, iconSize: [70, 18], iconAnchor: [35, 9] }) }));
    // 조명탑 4개
    [[-125, 96], [125, 96], [-125, -96], [125, -96]].forEach(([x, y]) => add(L.marker(geoOff(st, x, y), { ...P, zIndexOffset: 300, icon: L.divIcon({ className: "", html: `<div class="relay-light"><i></i><b></b></div>`, iconSize: [34, 60], iconAnchor: [17, 58] }) })));
    // 팀 깃발 (관중석 바깥)
    for (let k = 0; k < 12; k++) { const g = geoTrack(st, 17 + k * 33.3, 6.9); add(L.marker([g.lat, g.lng], { ...P, zIndexOffset: 290, icon: L.divIcon({ className: "", html: `<div class="relay-flag" style="--tc:${TEAM_COLORS[k % 4]};animation-delay:${(k * 0.13).toFixed(2)}s"></div>`, iconSize: [18, 26], iconAnchor: [2, 25] }) })); }
    // 전광판 (북쪽 관중석 위 · 클릭 시 경기장 모달 오픈)
    const board = add(L.marker(geoOff(st, 0, 106), { interactive: true, zIndexOffset: 480, icon: L.divIcon({ className: "", html: `<div class="relay-board" style="pointer-events:auto;cursor:pointer;"><div class="rb-top">🏟️ ONETORIA ARENA</div><div class="rb-main">준비 중</div><div class="rb-sub"></div></div>`, iconSize: [190, 62], iconAnchor: [95, 62] }) }));
    board.on("click", (ev) => { L.DomEvent.stopPropagation(ev); openRelayModal(st.id); });
    layers.board = board;
    return layers;
  }
  // v0.244: 잔디구장·트랙·관중석 레이어 영구 유지 맵 (경기와 무관하게 계속 표시)
  const stadiumFields = new Map(); // stadiumId -> { layers, lat, lng }
  function ensureStadiumField(st) {
    let f = stadiumFields.get(st.id);
    if (f && (Math.abs(f.lat - st.lat) > 1e-6 || Math.abs(f.lng - st.lng) > 1e-6)) {
      f.layers.forEach((l) => { try { map.removeLayer(l); } catch (_) {} });
      stadiumFields.delete(st.id);
      f = null;
    }
    if (!f) {
      f = { layers: buildTrackLayers(st), lat: st.lat, lng: st.lng };
      stadiumFields.set(st.id, f);
    }
    return f.layers;
  }
  function clearStadiumField(id) {
    const f = stadiumFields.get(id);
    if (!f) return;
    f.layers.forEach((l) => { try { map.removeLayer(l); } catch (_) {} });
    stadiumFields.delete(id);
  }
  function clearMapRace(id) {
    const mr = mapRaces.get(id);
    if (!mr) return;
    [...(mr.fxLayers || []), ...mr.runners, ...mr.waiters].forEach((l) => { try { map.removeLayer(l); } catch (_) {} });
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
    const cast = castLine(mr, sim, t, fr, order);
    hud.classList.add("show");
    hud.innerHTML = `<div class="rh-title">🏟️ 제 ${mr.raceNo % 10000}경기 ${t < 0 ? `출발 ${Math.ceil(-t)}초 전` : t > sim.duration ? "🏁 경기 종료" : `${t.toFixed(0)}초`}</div>
      <div class="rh-rank">${order.map((o, k) => `<span style="color:${sim.teams[o.i].color}">${k + 1}위 ${sim.teams[o.i].emoji}${fr ? ` ${Math.round(o.d)}m` : ""}</span>`).join("")}</div>
      ${cast ? `<div class="rh-cast">🎙️ ${cast}</div>` : ""}
      ${evs.map((e) => `<div class="rh-ev rc-${e.kind}">${e.text}</div>`).join("")}`;
  }
  // 🎙️ 캐스터 해설 (v0.229): 지금 무슨 단계인지 한 줄로
  function castLine(mr, sim, t, fr, order) {
    const T = (i) => `${sim.teams[i].emoji} ${escapeHtml(sim.teams[i].name)}`;
    if (t < -5) return `응원 마감! 지금은 <b>📣 함성 타임</b> — 응원하는 팀을 연타해 힘을 보태세요 (${Math.ceil(-t - 5)}초)`;
    if (t < 0) return `선수들 출발선에 섰습니다… <b>${Math.ceil(-t)}</b>!`;
    const winEv = sim.events.find((e) => e.kind === "win");
    if (winEv && t >= winEv.t) {
      if (t >= 90) return `정산 중입니다… 결과 카드에서 상금이 어떻게 나뉘는지 알려 드릴게요`;
      return `${T(winEv.team)} <b>우승!</b> 출발 90초 뒤 정산 결과를 발표합니다 (${Math.max(0, Math.ceil(90 - t))}초)`;
    }
    if (!fr) return "";
    const a = order[0], b = order[1];
    const leg = Math.min(4, fr[a.i][1] + 1);
    const runner = sim.teams[a.i].runners[Math.min(3, fr[a.i][1])]?.name || "";
    const gap = Math.round(a.d - b.d);
    if (a.d >= 300) return `<b>마지막 100m!</b> ${T(a.i)} ${runner} 선두, ${sim.teams[b.i].emoji}이(가) ${gap}m 뒤에서 맹추격!`;
    if (t < 4) return `출발했습니다! 1번 주자들이 일제히 뛰어나갑니다`;
    return `선두는 ${T(a.i)} — ${leg}번 주자 ${runner}, 2위 ${sim.teams[b.i].emoji}와 <b>${gap}m</b> 차이`;
  }

  // ============================================================
  // 📺 정산 중계 카드 (v0.229): 경기 결과 → 세금 → 시스템 응원 → 상금 → 나누기 → 이월 → 내 결과
  //  - 대상: 지도에서 보고 있던 경기 + 내가 응원한 경기 · 출발 90초 뒤 정산 호출 → 서버 결과(myworld_relay_result)로 표시
  // ============================================================
  const myBetRaces = new Set(); // "stadiumId:raceNo"
  const settleCards = new Map(); // key -> { tries, shown }
  function wantSettleCard(st, raceNo) {
    const key = `${st.id}:${raceNo}`;
    if (!settleCards.has(key)) settleCards.set(key, { tries: 0, shown: false, busy: false, next: 0, st, raceNo });
    if (settleCards.size > 20) settleCards.delete(settleCards.keys().next().value);
  }
  async function pumpSettleCards() {
    const ns = nowSec();
    for (const [key, c] of settleCards) {
      if (c.shown || c.busy || c.tries >= 8 || Date.now() < c.next) continue;
      if (ns < raceStartSec(c.raceNo) + 91) continue;
      if (ns > raceStartSec(c.raceNo) + 600) { c.shown = true; continue; }
      const s = sb();
      if (!s) continue;
      c.busy = true; c.tries += 1;
      try {
        let { data, error } = await s.rpc("myworld_relay_result", { p_stadium: c.st.id, p_race: c.raceNo });
        if (error && /myworld_relay_result|schema cache|does not exist/i.test(String(error.message || ""))) { c.shown = true; continue; } // 서버 SQL 전
        if (data && !data.ok && data.error === "not_settled") {
          try { await s.rpc("myworld_relay_settle", { p_stadium: c.st.id, p_race: c.raceNo }); } catch (_) {}
          ({ data } = await s.rpc("myworld_relay_result", { p_stadium: c.st.id, p_race: c.raceNo }));
        }
        if (data?.ok) { c.shown = true; showSettleCard(c.st, c.raceNo, data); settleAndClaim(true); }
        else c.next = Date.now() + 3000;
      } catch (_) { c.next = Date.now() + 3000; } finally { c.busy = false; }
    }
  }
  setInterval(() => { pumpSettleCards(); }, 1500);
  function showSettleCard(st, raceNo, r) {
    const box = $("relaySettle");
    if (!box) return;
    const teams = relayTeams(st.id, raceNo);
    const W = Number(r.winner);
    const wt = teams[W];
    const n = (x) => Number(x || 0).toLocaleString();
    const pools = [0, 1, 2, 3].map((i) => Number(r.pools?.[i] || 0));
    const pool = Number(r.pool || 0), tax = Number(r.tax || 0), seed = Number(r.seed || 0), prize = Number(r.prize || 0);
    const winPool = pools[W], paid = Number(r.paid || 0), carry = Number(r.carry || 0), winners = Number(r.winners || 0);
    const mult = winPool + seed > 0 ? prize / (winPool + seed) : 0;
    const mine = (r.mine || []).filter((b) => Number(b.amount) > 0);
    const myWin = Number(r.my_win || 0);
    const steps = [];
    steps.push(`<li><b>① 응원 모으기</b> — 이번 경기 응원 💎${n(pool)}<br><small>${teams.map((t) => `${t.emoji}${n(pools[t.idx])}`).join(" · ")}</small></li>`);
    steps.push(`<li><b>② 영주 세금 10%</b> — 💎${n(tax)}${r.lord_name ? ` → ${escapeHtml(r.lord_name)} 영주` : ""}<br><small>유저 응원에만 붙고, 시스템 응원에는 세금이 없어요</small></li>`);
    steps.push(`<li><b>③ 시스템 응원</b> — 이월 상금 💎${n(r.jackpot_in)}을 4팀에 💎${n(seed)}씩 똑같이 응원<br><small>배율을 받쳐 주는 돈이라 시스템은 따지도 잃지도 않아요</small></li>`);
    steps.push(`<li><b>④ 우승 상금</b> — 응원 💎${n(pool - tax)} + 시스템 💎${n(seed * 4)} = <b>💎${n(prize)}</b></li>`);
    if (winPool > 0) {
      steps.push(`<li><b>⑤ ${wt.emoji} 팀끼리 나누기</b> — 💎${n(prize)} ÷ (유저 💎${n(winPool)} + 시스템 💎${n(seed)}) = <b>💎1당 ×${mult.toFixed(2)}</b><br><small>맞힌 ${winners}명에게 💎${n(paid)} 지급 · 시스템 몫은 다음 경기로</small></li>`);
    } else {
      steps.push(`<li><b>⑤ ${wt.emoji} 팀에 응원한 사람이 없어요</b><br><small>우승 상금 💎${n(prize)} 전부 다음 경기로 이월!</small></li>`);
    }
    steps.push(`<li><b>⑥ 다음 경기 이월 상금</b> — <b style="color:#fde047">💎${n(carry)}</b></li>`);
    let me = "";
    if (mine.length) {
      const hit = mine.filter((b) => Number(b.team) === W);
      const miss = mine.filter((b) => Number(b.team) !== W);
      me = `<div class="rs-me ${myWin > 0 ? "win" : "lose"}">👤 내 결과: ${hit.map((b) => `${teams[b.team].emoji} 💎${n(b.amount)}`).join(" ")}${hit.length && miss.length ? " · " : ""}${miss.map((b) => `<s>${teams[b.team].emoji} 💎${n(b.amount)}</s>`).join(" ")}
        → ${myWin > 0 ? `<b>💎${n(myWin)} 받음!</b> (자동 지급)` : "아쉽게 놓쳤어요 😢"}</div>`;
    }
    box.innerHTML = `<button type="button" class="rs-x" aria-label="닫기">✕</button>
      <div class="rs-title">📺 제 ${raceNo % 10000}경기 정산 중계</div>
      <div class="rs-win" style="--tc:${wt.color}">🏆 우승 ${wt.emoji} ${escapeHtml(wt.name)}</div>
      ${pool + seed * 4 > 0 ? `<ol class="rs-steps">${steps.join("")}</ol>` : `<div class="rs-empty">이번 경기는 응원이 없었어요. 다음 경기에 응원해 보세요!</div>`}
      ${me}`;
    box.querySelector(".rs-x").onclick = () => box.classList.remove("show");
    box.classList.remove("show"); void box.offsetWidth; box.classList.add("show");
    clearTimeout(box._t);
    box._t = setTimeout(() => box.classList.remove("show"), 45000);
  }
  function updateBoard(mr, st, t) {
    const field = stadiumFields.get(st.id)?.layers;
    const el = field?.board?.getElement();
    if (!el) return;
    const sim = mr.sim;
    let main, sub;
    if (t < 0) { main = `제 ${mr.raceNo % 10000}경기 · 출발 ${Math.ceil(-t)}초 전`; sub = sim.teams.map((tm) => `<span style="color:${tm.color}">${tm.emoji}${escapeHtml(tm.runners[0].name)}</span>`).join(" "); }
    else {
      const fi = Math.max(0, Math.min(sim.frames.length - 1, Math.floor(t / DT)));
      const fr = sim.frames[fi];
      const winEv = sim.events.find((e) => e.kind === "win" && e.t <= t);
      if (winEv) { const w = sim.teams[winEv.team]; main = `🏆 ${w.emoji} ${escapeHtml(w.name)} 우승!`; sub = `🎉 축하합니다!`; }
      else {
        const ord = sim.teams.map((tm, i) => ({ i, d: fr[i][0] })).sort((a, b) => b.d - a.d);
        const ld = sim.teams[ord[0].i];
        main = `1위 ${ld.emoji} ${escapeHtml(ld.runners[Math.min(3, fr[ord[0].i][1])].name)} · ${Math.round(ord[0].d)}m`;
        sub = `${t.toFixed(0)}초 · ` + ord.slice(1).map((o) => `${sim.teams[o.i].emoji}${Math.round(o.d)}`).join(" ");
      }
    }
    const html = `${main}|${sub}`;
    if (mr.boardHtml === html) return;
    mr.boardHtml = html;
    const topEl = el.querySelector(".rb-top");
    if (topEl) topEl.textContent = "🏃 MONSTER RELAY";
    const m = el.querySelector(".rb-main"), s2 = el.querySelector(".rb-sub");
    if (m) m.innerHTML = main;
    if (s2) s2.innerHTML = sub;
    el.querySelector(".relay-board")?.classList.toggle("win", main.startsWith("🏆"));
  }
  function updateBoardStatic(field, topTxt, mainTxt, subTxt) {
    const el = field?.board?.getElement();
    if (!el) return;
    const key = `${topTxt}|${mainTxt}|${subTxt}`;
    if (field._boardKey === key) return;
    field._boardKey = key;
    const topEl = el.querySelector(".rb-top"), m = el.querySelector(".rb-main"), s2 = el.querySelector(".rb-sub");
    if (topEl) topEl.textContent = topTxt;
    if (m) m.textContent = mainTxt;
    if (s2) s2.textContent = subTxt;
    el.querySelector(".relay-board")?.classList.remove("win");
  }
  function tickMapRaces() {
    if (!state.player?.created) return;
    const ns = nowSec();
    const cur = currentRaceNo(ns), nxt = cur + 1;
    let view = null;
    try { view = map.getZoom() >= 14 ? map.getBounds().pad(0.35) : null; } catch (_) {}
    try { map.getContainer().classList.toggle("relay-far", map.getZoom() < 16); } catch (_) {}
    let hudRace = null, hudT = 0, hudDist = Infinity;
    const soccerLiveGlobal = Boolean(soccerApi?.isSoccerLive?.());

    stadiums.forEach((st) => {
      const visible = Boolean(st.active && view && view.contains([st.lat, st.lng]));
      if (!visible) {
        if (mapRaces.has(st.id)) clearMapRace(st.id);
        if (stadiumFields.has(st.id)) clearStadiumField(st.id);
        const stMk = stadiumMarkers.get(st.id);
        if (stMk) { stMk.setOpacity(1); if (stMk.getElement()) stMk.getElement().style.pointerEvents = ""; }
        return;
      }

      // v0.244: 잔디구장·트랙·관중석은 화면에 보이면 경기 여부와 무관하게 계속 표시!
      const field = ensureStadiumField(st);
      const soccerRunning = Boolean(soccerLiveGlobal || soccerApi?.isSoccerDemo?.(st.id));

      // v0.244: 매시 정각(축구 타임)에는 이어달리기 1타임 휴식 — 축구 경기만 중계!
      let raceNo = null;
      const tCur = ns - raceStartSec(cur);
      if (!soccerRunning && !isSoccerHourSlot(cur) && tCur >= 0 && tCur < 95) raceNo = cur;
      else if (!soccerRunning && !isSoccerHourSlot(nxt) && raceStartSec(nxt) - ns <= 30) raceNo = nxt;

      const matchActive = Boolean(soccerRunning || raceNo != null);
      // v0.244: 경기 중(이어달리기 또는 축구)에는 경기장 가운데 아이콘·로고 숨김!
      const stMk = stadiumMarkers.get(st.id);
      if (stMk) {
        stMk.setOpacity(matchActive ? 0 : 1);
        if (stMk.getElement()) stMk.getElement().style.pointerEvents = matchActive ? "none" : "";
      }
      if (field.logoMarker) field.logoMarker.setOpacity(matchActive ? 0 : 1);

      if (raceNo == null) {
        if (mapRaces.has(st.id)) clearMapRace(st.id);
        if (soccerRunning) {
          updateBoardStatic(field, "⚽ MYWORLD SOCCER", "🔴 LIVE 축구 경기 중계 중!", "잔디 구장에서 5v5 진행 중");
        } else {
          const nextR = nextRaceNo(ns);
          updateBoardStatic(field, "🏟️ ONETORIA ARENA", `다음 이어달리기 ${fmtMS(raceStartSec(nextR) - ns)}`, "매시 정각 ⚽ 사커 · 10분마다 🏃 이어달리기");
        }
        return;
      }
      let mr = mapRaces.get(st.id);
      if (mr && mr.raceNo !== raceNo) { clearMapRace(st.id); mr = null; }
      const sim = getSim(st.id, raceNo);
      const t = ns - raceStartSec(raceNo);
      if (t > sim.duration + 8) { clearMapRace(st.id); return; }
      if (mr && mr.sim !== sim) { mr.sim = sim; mr.shown = sim.events.filter((e) => e.t <= t).length; } // 결과 공개로 경기 확정
      if (!mr) {
        mr = { raceNo, sim, layers: field, fxLayers: [], runners: [], waiters: [], shown: sim.events.filter((e) => e.t <= t).length, lastF: -1 };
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
        mr.newEv = (mr.newEv || []).concat(evs.slice(mr.shown).slice(-4).map((e) => e.kind));
        evs.slice(mr.shown).slice(-2).forEach((e) => {
          if (e.kind === "pass") return;
          const [d] = fr ? fr[e.team] : [0];
          const g = geoTrack(st, d, e.team);
          ctx.floatText?.(g.lat, g.lng, e.text.length > 34 ? `${e.text.slice(0, 33)}…` : e.text, e.kind === "ref" ? "#fca5a5" : e.kind === "win" ? "#fde047" : e.kind === "drama" ? "#fdba74" : "#ffffff");
          if (e.kind === "win") {
            const fg = geoTrack(st, 0, 1.5);
            const cf = L.marker([fg.lat, fg.lng], { interactive: false, zIndexOffset: 520, icon: L.divIcon({ className: "", html: `<div class="relay-confetti">${Array.from({ length: 26 }, (_, k) => `<i style="--a:${(k * 360) / 26}deg;--c:${TEAM_COLORS[k % 4]};--d:${(0.6 + (k % 5) * 0.18).toFixed(2)}s"></i>`).join("")}</div>`, iconSize: [10, 10], iconAnchor: [5, 5] }) }).addTo(map);
            mr.fxLayers.push(cf);
          }
        });
        mr.shown = evs.length;
      }
      updateBoard(mr, st, t);
      const dd = ctx.distMeters(state.pos.lat, state.pos.lng, st.lat, st.lng);
      const center = map.getCenter();
      const dc = ctx.distMeters(center.lat, center.lng, st.lat, st.lng);
      if (Math.min(dd, dc) < hudDist) { hudDist = Math.min(dd, dc); hudRace = { mr, st }; hudT = t; }
    });
    // 화면에 없는 경기장의 경기·필드 정리
    for (const id of [...mapRaces.keys()]) if (!stadiums.some((s) => s.id === id)) clearMapRace(id);
    for (const id of [...stadiumFields.keys()]) if (!stadiums.some((s) => s.id === id && s.active)) clearStadiumField(id);
    updateRelayHud(hudRace?.mr || null, hudRace?.st, hudT);
    if (hudRace && hudT >= 30) wantSettleCard(hudRace.st, hudRace.mr.raceNo);
    raceAudio(hudRace?.mr || null, hudT, hudRace?.st || null);
    document.body.classList.toggle("relay-live", Boolean(hudRace && hudT >= 0 && hudT < hudRace.mr.sim.duration + 6));
  }
  // 🎺 경기장 사운드는 경기장에 입장(워프·방문·모달 관람)한 유저에게만 재생 (v0.292)
  const STADIUM_INSIDE_AUDIO_M = 165;
  const STADIUM_WARPED_AUDIO_M = 225;
  function isNearStadiumForAudio(st) {
    if (!st || !Number.isFinite(st.lat) || !Number.isFinite(st.lng)) return false;
    if ($("relayModal")?.classList.contains("open") && openStadium === st.id) return true;
    const lat = state?.pos?.lat, lng = state?.pos?.lng;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
    const d = ctx.distMeters(lat, lng, st.lat, st.lng);
    if (enteredStadiumId === st.id) {
      if (d <= STADIUM_WARPED_AUDIO_M) return true;
      enteredStadiumId = null;
      return false;
    }
    if (d <= STADIUM_INSIDE_AUDIO_M) {
      enteredStadiumId = st.id;
      return true;
    }
    return false;
  }
  function raceAudio(mr, t, st = null) {
    if (!mr || !st || !isNearStadiumForAudio(st)) { RA.crowd(0, 1.5); return; }
    const dist = ctx.distMeters(state.pos.lat, state.pos.lng, st.lat, st.lng);
    const vol = Math.max(0.3, Math.min(1, 1 - Math.max(0, dist - 150) / 350));
    const sim = mr.sim;
    const cue = (k, fn) => { mr.cues = mr.cues || new Set(); if (!mr.cues.has(k)) { mr.cues.add(k); fn(); } };
    // 카운트다운 3·2·1 → 출발 총성 + 팡파르
    if (t >= -3.05 && t < -2.5) cue("c3", () => RA.countdown(3, vol));
    if (t >= -2.05 && t < -1.5) cue("c2", () => RA.countdown(2, vol));
    if (t >= -1.05 && t < -0.5) cue("c1", () => RA.countdown(1, vol));
    if (t >= 0 && t < 1.5) cue("go", () => RA.start(vol));
    const winEv = sim.events.find((e) => e.kind === "win");
    const won = winEv && t >= winEv.t;
    if (won && t < winEv.t + 3) cue("win", () => RA.victory(vol));
    // 관중 함성
    const fi = Math.max(0, Math.min(sim.frames.length - 1, Math.floor(t / DT)));
    const lead = t >= 0 ? Math.max(...sim.frames[fi].map((x) => x[0])) : 0;
    let lvl;
    if (t < 0) lvl = 0.12 + 0.18 * Math.max(0, 1 + t / 30);
    else if (won) lvl = Math.max(0.15, 0.95 - (t - winEv.t) * 0.08);
    else lvl = 0.32 + 0.45 * (lead / 400) + (t < 2 ? 0.3 : 0);
    if (mr.newEv?.length) {
      const pri = ["ref", "drama", "finish", "pass"];
      const k0 = pri.find((k) => mr.newEv.includes(k));
      if (k0 && Date.now() - (mr.lastSfx || 0) > 1500) { mr.lastSfx = Date.now(); RA.event(k0, vol); }
      mr.newEv = [];
    }
    RA.crowd(Math.min(1, lvl) * vol, 0.8);
    // 응원 북 (마지막 100m는 빠르고 크게)
    if (t >= 0.8 && !won && lead >= 300 && RA.ready()) {
      const final = true;
      const step = 0.42;
      if (mr.beatT == null || mr.beatT < t - 1) mr.beatT = Math.ceil(t / step) * step;
      while (mr.beatT < t + 0.25) {
        const n = Math.round(mr.beatT / step);
        RA.beat(RA.now() + (mr.beatT - t), n % 2 === 0, final, vol);
        mr.beatT += step;
      }
    }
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
  let lastEvictAt = 0;

  // v0.240: 경기장 트랙·축구 잔디 구역 내부 판정 (가로 ±174m · 세로 ±92m 타원)
  function isInsideStadiumField(st, lat, lng) {
    if (!st || !Number.isFinite(lat) || !Number.isFinite(lng)) return false;
    const kx = M_PER_LAT * Math.cos((st.lat * Math.PI) / 180);
    const dx = (lng - st.lng) * kx;
    const dy = (lat - st.lat) * M_PER_LAT;
    return (dx * dx) / (174 * 174) + (dy * dy) / (92 * 92) < 1;
  }

  // v0.240: 이어달리기 또는 축구 경기 시작·진행 중 경기장 안 유저를 관중석 바깥 관람 구역으로 강제 이동
  function evictPlayerFromStadium(st, reasonLabel = "🏟️ 경기") {
    if (!st || !state.player?.created || state.isDead) return false;
    if (!isInsideStadiumField(st, state.pos.lat, state.pos.lng)) return false;
    if (Date.now() - lastEvictAt < 1800) return false;
    lastEvictAt = Date.now();
    const kx = M_PER_LAT * Math.cos((st.lat * Math.PI) / 180);
    const dx = (state.pos.lng - st.lng) * kx;
    const dy = (state.pos.lat - st.lat) * M_PER_LAT;
    // 현재 위치 방향(중심이면 남쪽 관람석 앞)으로 관중석 바깥(가로 196m · 세로 118m 타원 외곽) 배치
    const ang = (Math.hypot(dx, dy) < 8) ? (-Math.PI / 2 + (Math.random() - 0.5) * 0.6) : Math.atan2(dy / 92, dx / 174);
    const outX = Math.cos(ang) * 196;
    const outY = Math.sin(ang) * 118;
    const outLat = st.lat + outY / M_PER_LAT;
    const outLng = st.lng + outX / kx;
    state.pos.targetLat = null;
    state.pos.targetLng = null;
    ctx.teleportPlayerTo(outLat, outLng, `${reasonLabel} 시작! 경기장 트랙·잔디 안의 모든 유저가 관중석 바깥 관람 구역으로 이동되었습니다.`);
    try { map.setView([st.lat, st.lng], 16); } catch (_) {}
    return true;
  }

  function warpToStadium(st) {
    if (state.isDead) return ctx.notifyError("사망 중에는 이동할 수 없습니다.");
    const ns = nowSec();
    const cur = currentRaceNo(ns);
    const relayLive = st.active && (ns - raceStartSec(cur) >= 0 && ns - raceStartSec(cur) < RACE_RUN_LOCK);
    const soccerLive = Boolean(st.active && soccerApi?.isSoccerLive?.());
    const kx = M_PER_LAT * Math.cos((st.lat * Math.PI) / 180);
    // 경기 진행 중이면 바로 관중석 바깥 관람 구역으로 워프, 대기 중이면 트랙 안쪽 안전지대
    const ox = (relayLive || soccerLive) ? (Math.random() - 0.5) * 100 : (Math.random() - 0.5) * 90;
    const oy = (relayLive || soccerLive) ? -118 : (Math.random() - 0.5) * 36;
    const lat = st.lat + oy / M_PER_LAT, lng = st.lng + ox / kx;
    enteredStadiumId = st.id;
    $("relayAlert")?.classList.remove("show");
    ctx.teleportPlayerTo(
      lat, lng,
      (relayLive || soccerLive)
        ? `🏟️ ${st.name} 관람 구역 도착! 경기가 진행 중이어서 관중석 바깥에서 관람합니다.`
        : `🏟️ ${st.name}에 도착! 경기장 안은 안전지대(사냥 몬스터·PvP 없음)입니다. 경기 시작 시 자동으로 관중석 밖으로 이동됩니다.`
    );
    try { map.setView([st.lat, st.lng], 16); } catch (_) {}
  }
  function showRaceAlert(st, raceNo, kind) {
    if (!isStadiumAlertEnabled()) return;
    const box = $("relayAlert");
    if (!box) return;
    const ns = nowSec();
    const activeCnt = stadiums.filter((s) => s.active).length;
    const near = ctx.distMeters(state.pos.lat, state.pos.lng, st.lat, st.lng) < 250;
    box.classList.remove("high-odds");
    box.dataset.alertRace = `${st.id}:${raceNo}:${kind}`;
    box.innerHTML = `<div class="ra-title">🏟️ ${kind === "start" ? `제 ${raceNo % 10000}경기 출발!` : `제 ${raceNo % 10000}경기 1분 뒤 출발 · 응원 마감!`}</div>
      <div class="ra-sub">${kind === "start" ? "" : "📣 지금부터 함성 타임! 경기장에서 응원하는 팀을 연타하세요 · "}${escapeHtml(st.name)}${combinedJackpotOf(st) > 0 ? ` · 💰 통합 이월 풀 💎${combinedJackpotOf(st).toLocaleString()}` : ""}</div>
      <div class="ra-odds" id="raConfirmedOdds" style="display:none;"></div>
      <div class="ra-btns">${near ? `<button type="button" data-ra="watch">📺 지금 보기</button>` : `<button type="button" data-ra="warp">📺 경기 보러가기 (워프)</button>`}<button type="button" data-ra="bet">📣 응원판 열기</button>${activeCnt > 1 ? `<button type="button" data-ra="list">🏟️ 전체(${activeCnt}곳)</button>` : ""}<button type="button" data-ra="mute" title="경기장 글로벌 알림 끄기">🔕</button><button type="button" data-ra="close">✕</button></div>`;
    box.classList.add("show");
    box.querySelector('[data-ra="warp"]')?.addEventListener("click", () => warpToStadium(st));
    box.querySelector('[data-ra="watch"]')?.addEventListener("click", () => { box.classList.remove("show"); try { map.setView([st.lat, st.lng], 17); } catch (_) {} });
    box.querySelector('[data-ra="bet"]')?.addEventListener("click", () => { box.classList.remove("show"); openRelayModal(st.id); });
    box.querySelector('[data-ra="list"]')?.addEventListener("click", () => { box.classList.remove("show"); openStadiumDirectory(); });
    box.querySelector('[data-ra="mute"]')?.addEventListener("click", () => setStadiumAlertEnabled(false));
    box.querySelector('[data-ra="close"]')?.addEventListener("click", () => box.classList.remove("show"));
    clearTimeout(box._hideT);
    box._hideT = setTimeout(() => box.classList.remove("show"), kind === "start" ? 20000 : 12000);
    if (isNearStadiumForAudio(st)) ctx.SFX.alarm?.();
    // v0.233: 경기 출발 시 확정 배당률 즉시 발표 (+ 5배 이상 고배당 강조)
    if (kind === "start" || kind === "close") {
      const expectKey = `${st.id}:${raceNo}:${kind}`;
      fetchState(st.id, raceNo).then((data) => {
        if (!data) return;
        const pools = data.pools || [];
        const jackpot = Number(data.stadium?.jackpot ?? st.jackpot) || 0;
        const { byTeam } = computeRelayOdds(pools, jackpot);
        const teams = relayTeams(st.id, raceNo);
        const hasAny = byTeam.some((x) => x.odds != null);
        if (!hasAny) return;
        const hasHigh = byTeam.some((x) => x.odds != null && x.odds >= HIGH_ODDS_THRESHOLD);
        const oddsHtml = teams.map((t, i) => {
          const o = byTeam[i]?.odds;
          return `<span style="color:${t.color};font-weight:900;">${t.emoji} ${o ? `×${o.toFixed(2)}${o >= HIGH_ODDS_THRESHOLD ? "🔥" : ""}` : "—"}</span>`;
        }).join(" · ");
        const oddsTxt = teams.map((t, i) => {
          const o = byTeam[i]?.odds;
          return `${t.emoji}${o ? `×${o.toFixed(2)}${o >= HIGH_ODDS_THRESHOLD ? "🔥" : ""}` : "—"}`;
        }).join(" ");
        const slot = $("raConfirmedOdds");
        if (slot && box.dataset.alertRace === expectKey) {
          slot.style.display = "block";
          slot.innerHTML = `${hasHigh ? "🔥 <b>고배당!</b> " : ""}🔒 <b>확정 배당률:</b> ${oddsHtml}`;
          if (hasHigh) box.classList.add("high-odds");
        }
        if (kind === "start") {
          ctx.showBanner(`🏁 제 ${raceNo % 10000}경기 출발! 🔒 확정 배당률: ${oddsTxt}`, 6000, hasHigh ? "warn" : "ok");
        }
        if (hasHigh) highOddsAlerted.add(`${st.id}:${raceNo}:${kind === "start" ? "lock" : "pre"}`);
      }, () => {});
    }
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
    // A안: 내 베팅/입장 경기장 우선 → 글로벌 통합 이월 풀 1위 대표 경기장 1곳만 알림
    const st = pickAlertStadium(tCur >= 0 && tCur < 8 ? cur : cur + 1);
    if (!st) return;
    if (!isSoccerHourSlot(cur) && tCur >= 0 && tCur < 8 && !alerted.has(`${cur}:start`)) { alerted.add(`${cur}:start`); showRaceAlert(st, cur, "start"); }
    else if (!isSoccerHourSlot(cur + 1) && toNext <= 62 && toNext > 56 && !alerted.has(`${cur + 1}:close`)) { alerted.add(`${cur + 1}:close`); showRaceAlert(st, cur + 1, "close"); }
    // v0.240: 이어달리기 시작·진행 중(95초)에는 경기장 내부 유저를 모두 관중석 밖으로 강제 이동
    if (!isSoccerHourSlot(cur) && tCur >= 0 && tCur < RACE_RUN_LOCK) {
      for (const s of active) {
        if (evictPlayerFromStadium(s, "🏃 이어달리기 경기")) break;
      }
    }
  }, 1000);

  // v0.233: 응원판을 안 열고 있어도 5배 이상 고배당 발생 시 글로벌 알림 + 바로가기 링크 띄우기 (20초 간격)
  setInterval(() => {
    if (!state.player?.created || !state.authenticated || document.hidden) return;
    if ($("relayModal")?.classList.contains("open")) return;
    const active = stadiums.filter((s) => s.active);
    if (!active.length) return;
    const ns = nowSec();
    const cur = currentRaceNo(ns);
    const nxt = nextRaceNo(ns);
    if (ns - raceStartSec(cur) < RACE_RUN_LOCK) return;
    const betCloseIn = raceStartSec(nxt) - 60 - ns;
    if (betCloseIn <= 5) return;
    const st = pickAlertStadium(nxt);
    if (!st || !isStadiumAlertEnabled()) return;
    if (highOddsAlerted.has(`${st.id}:${nxt}:pre`)) return;
    fetchState(st.id, nxt).then((data) => {
      if (!data) return;
      const jackpot = Number(data.stadium?.jackpot ?? st.jackpot) || 0;
      checkHighOddsAndAlert(st, nxt, data.pools || [], jackpot, false, betCloseIn);
    }, () => {});
  }, 20000);

  // ============================================================
  // 📣 함성 타임 (v0.218): 응원 마감(출발 60초 전) ~ 출발 5초 전
  //  - 경기장 근처(400m) 또는 응원판을 연 유저에게 응원판 표시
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
    // 이 경기에 내가 가장 많이 건 팀 (응원판에서 받아 둔 정보)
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
    box.innerHTML = `<div class="rc-title">📣 함성 타임! <b id="rcLeft"></b></div>
      <div class="rc-sub" id="rcSub">함성을 보낼 팀을 골라 마구 연타하세요!</div>
      <div class="rc-teams">${teams.map((t) => `<button type="button" class="rc-team" data-ct="${t.idx}" style="--tc:${t.color}"><span>${t.emoji}</span><small>${escapeHtml(t.runners[0].name)}${betT === t.idx ? "<br><b>내 응원</b>" : ""}</small></button>`).join("")}</div>
      <div class="rc-gauge"><i id="rcFill"></i><s id="rcPeak"></s></div>
      <div class="rc-foot" id="rcFoot">${betT != null ? `${TEAM_EMOJI[betT]} 내가 응원한 팀에 함성을 보내 보세요!` : "버튼을 빠르게 누를수록 게이지가 올라가요"}</div>`;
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
      const f = $("rcFoot"); if (f) f.textContent = `이번 경기는 ${TEAM_EMOJI[ch.team]} 팀에만 함성을 보낼 수 있어요!`;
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
      if (ch.team != null && foot && now > ch.msgUntil) foot.textContent = ch.serverOff ? "함성 서버 준비 중 — 함성은 화면에만 표시됩니다" : ch.g >= 90 ? "🔥🔥 경기장이 들썩인다! 최고 열기!" : ch.g >= 60 ? "🔥 열광! 조금만 더!!" : ch.g >= 30 ? "좋아요! 더 빠르게!" : `${TEAM_EMOJI[ch.team]} 계속 연타!`;
      cheerSend(toStart < 7);
    } else {
      box.querySelectorAll(".rc-team").forEach((b) => { b.disabled = true; });
      if (toStart > 0) { cheerSend(true); if (left) left.textContent = ""; if (foot) foot.textContent = ch.peak > 0 ? `${TEAM_EMOJI[ch.team]} 팀에 함성 완료!` : ""; if (sub) sub.textContent = "📣 함성 마감 — 함성 열기 집계 중…"; }
      else {
        if (left) left.textContent = "";
        if (sub) sub.textContent = ch.peak > 0 ? `🏁 출발! ${TEAM_EMOJI[ch.team]} 팀에 함성이 전해졌습니다!` : "🏁 출발! 다음 경기엔 함성을 보내 보세요";
        if (foot) foot.textContent = "";
      }
    }
  }
  setInterval(() => { try { cheerLoop(); } catch (e) { console.warn("relay cheer", e); } }, 50);
  if ($("relayHud")) $("relayHud").onclick = () => {
    const nearest = [...mapRaces.keys()][0];
    if (nearest) openRelayModal(nearest);
  };

  soccerApi = initSoccerLeague(ctx, {
    getStadiums: () => stadiums,
    rerenderModal: () => renderModal(),
    evictFromStadium: evictPlayerFromStadium,
    openSoccerTab: (stId) => openRelayModal(stId, "soccer"),
    warpToStadium,
    isNearStadiumForAudio,
    pickAlertStadium,
    isStadiumAlertEnabled,
    setStadiumAlertEnabled,
    openStadiumDirectory
  });

  if ($("openRelayBtn")) $("openRelayBtn").onclick = () => openRelayModal(null);
  if ($("relayCloseBtn")) $("relayCloseBtn").onclick = () => { $("relayModal")?.classList.remove("open"); cancelAnimationFrame(rafId); soccerApi?.stopCanvas(); };
  // 주기: 경기장 목록 2분 · 배당/세금 수령 1분
  // 캐시된 경기장 바로 표시 → 서버 목록 읽기 (실패하면 8초마다 · 성공 후 1분마다 · 300m 넘게 이동/워프 시 즉시)
  setTimeout(() => { try { renderStadiumMarkers(); } catch (_) {} loadStadiums(); }, 1500);
  setTimeout(() => settleAndClaim(true), 6000);
  setInterval(() => {
    if (document.hidden) return;
    const age = Date.now() - lastLoadAt;
    const moved = lastLoadPos && state.pos ? ctx.distMeters(lastLoadPos.lat, lastLoadPos.lng, state.pos.lat, state.pos.lng) > 300 : false;
    if ((!stadiumsOk && age > 8000) || age > 60000 || (moved && age > 3000)) loadStadiums();
  }, 2000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - lastLoadAt > 5000) loadStadiums(); });
  setInterval(() => { if (state.authenticated && !document.hidden) settleAndClaim(false); }, 60000);
  if (typeof window !== "undefined") {
    window.__relaySim = (id = "test", race = null) => simulateRace(id, race ?? nextRaceNo(Date.now() / 1000));
    window.__relayWinner = relayWinner;
    window.__relayOpen = openRelayModal;
  }
  return { openRelayModal, loadStadiums, getStadiums: () => stadiums, warpToStadium, hostStadium };
}
