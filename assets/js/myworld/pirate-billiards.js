// ============================================================
// 🎱 해골섬 해적 카지노 · 4번 방 "해적 당구장" (v0.539 · 적용자: Claude)
//  - 해골 보드게임방(옥좌 뒤 커튼)에서 들어옴, 왼쪽 아치로 돌아감
//  - 당구대 클릭 → 모드·판돈(10~1,000칩) 선택 → 서버가 1회용 세션 발급(판돈 선차감)
//  - 3D 당구 엔진(billiards-game, tailuge · GPL-3.0)을 화면 전체 iframe 오버레이로 띄우고,
//    엔진이 샷마다 보내는 postMessage(bestclub-billiards-shot)로 점수 판정
//  - 판이 끝나면 서버(myworld_billiards_finish)가 정산: 목표 점수 달성 시 판돈×2
//    (최소 샷 수·최소 시간·하루 순이익 한도는 서버가 검사 — 브라우저 점수는 믿지 않음)
//  - 게임 중에는 뒤쪽 마이월드 렌더 루프를 멈추고(render-pause.js), 끝나면 iframe을 지우고 재개
// ============================================================

import { pauseMainRender, resumeMainRender } from "./render-pause.js?v=0.539";

const ENGINE_URL = "../billiards-game/index.html";
const MODES = [
  { k: "threecushion", icon: "⚪", name: "3쿠션", desc: "쿠션 3번+ 득점 +300 · 성공하면 기회 +1" },
  { k: "nineball", icon: "9️⃣", name: "9볼", desc: "낮은 번호부터 · 9번 넣으면 클리어" },
  { k: "eightball", icon: "8️⃣", name: "8볼", desc: "내 그룹 정리 후 8번 클리어" },
  { k: "reveal", icon: "🎱", name: "15볼 클리어", desc: "아무 공이나 +40 · 15개 다 넣기" },
  { k: "sagu", icon: "🔴", name: "사구(4구)", desc: "빨간공 2개 맞히기 +80" },
  { k: "libre", icon: "🟡", name: "리브레(3구)", desc: "자유 캐롬 +50" },
  { k: "snooker", icon: "⚫", name: "스누커", desc: "빨강·컬러 교대 · 클리어 +700" }
];
const MODE_BY_KEY = Object.fromEntries(MODES.map((m) => [m.k, m]));
const STAKES = [10, 50, 100, 500, 1000];

// ---------- 점수 판정 (games/billiards.html 과 같은 규칙) ----------
const KIND = { threecushion: "carom3", sagu: "simple", libre: "simple", nineball: "pool", eightball: "pool", snooker: "snooker", reveal: "reveal" };
const SIMPLE = { sagu: { points: 80, cap: 3000 }, libre: { points: 50, cap: 2500 } };
const SNOOKER = { unit: 20, clear: 700, maxEngine: 147 };
const REVEAL = { ball: 40, clear: 400, balls: 15 };
const POOL = { ball: 60, nine: 600, eight: 700, chance: 100 };
const FOUL_OUT_GAME = (g) => KIND[g] === "pool" || KIND[g] === "snooker";
const caromPoints = (s) => !s.success ? 0 : (s.bank ? 600 : 300) + Math.max(0, s.cushions - 3) * 100;

function judge(game, state, d) {
  if (game === "threecushion") {
    const success = !!d.success && d.cushions >= 3;
    return { success, points: caromPoints({ ...d, success }), delta: success ? 1 : -1, cleared: false, endNow: false };
  }
  if (KIND[game] === "simple") {
    const success = !!d.success && !d.foul;
    let points = success ? SIMPLE[game].points : 0, capped = false;
    if (state.score + points >= SIMPLE[game].cap) { points = Math.max(0, SIMPLE[game].cap - state.score); capped = true; }
    return { success, points, delta: success ? 0 : -1, cleared: capped, capped, endNow: capped, foul: d.foul };
  }
  if (KIND[game] === "snooker") {
    const gain = d.foul ? 0 : Math.max(0, Math.min(Number(d.gain) || 0, 20, SNOOKER.maxEngine - (state.engineTotal || 0)));
    state.engineTotal = (state.engineTotal || 0) + gain;
    const success = gain > 0, cleared = success && !!d.cleared, delta = success ? 0 : -1;
    let points = gain * SNOOKER.unit;
    if (cleared) points += SNOOKER.clear + Math.max(0, state.chances + delta) * POOL.chance;
    return { success, points, delta, cleared, endNow: cleared || !!d.engineEnd, foul: d.foul };
  }
  if (KIND[game] === "reveal") {
    const have = new Set(state.potted || []);
    const fresh = [...new Set(d.pots || [])].filter((n) => !have.has(n));
    state.potted = [...(state.potted || []), ...fresh];
    const success = fresh.length > 0, cleared = state.potted.length >= REVEAL.balls, delta = success ? 0 : -1;
    let points = fresh.length * REVEAL.ball;
    if (cleared) points += REVEAL.clear + Math.max(0, state.chances + delta) * POOL.chance;
    return { success, points, delta, cleared, endNow: cleared };
  }
  const already = new Set(state.potted || []);
  const fresh = [...new Set(d.pots || [])].filter((n) => !already.has(n));
  if (!state.group && (d.group === 1 || d.group === 2)) state.group = d.group;
  if (d.foul) {
    state.potted = [...(state.potted || []), ...fresh.filter((n) => !(n === 9 && game === "nineball") && !(n === 8 && game === "eightball"))];
    return { success: false, points: 0, delta: -1, cleared: false, endNow: !!d.engineEnd, foul: d.foul };
  }
  let pts = 0, mine = 0;
  const key = game === "nineball" ? 9 : 8;
  for (const n of fresh) {
    if (n === key) continue;
    const ok = game === "nineball" ? n <= 8 : (!state.group || (state.group === 1 && n <= 7) || (state.group === 2 && n >= 9));
    if (ok) { pts += POOL.ball; mine++; }
  }
  const cleared = fresh.includes(key) && !!d.cleared;
  if (cleared) mine++;
  state.potted = [...(state.potted || []), ...fresh.filter((n) => n !== key || cleared)];
  const delta = mine > 0 ? 0 : -1;
  if (cleared) pts += (game === "nineball" ? POOL.nine : POOL.eight) + Math.max(0, state.chances + delta) * POOL.chance;
  return { success: mine > 0, points: pts, delta, cleared, endNow: cleared || !!d.engineEnd };
}

const FOUL_KO = {
  "Cue ball potted": "수구 빠짐", "No ball hit": "공을 못 맞힘", "Wrong ball hit first": "다른 공을 먼저 맞힘",
  "Wrong group hit first": "상대 그룹 공을 먼저 맞힘", "Must hit 8-ball first": "8번 공을 먼저 맞혀야 함",
  "No cushion after contact": "맞힌 뒤 쿠션 없음", "8-ball pocketed early": "8번 공을 일찍 넣음",
  "Foul: Contacted the opponent's cue ball!": "상대 수구를 맞힘", "Foul: No ball hit": "공을 못 맞힘"
};
const foulKo = (f) => FOUL_KO[f] || "규칙 위반";
function shotLabel(game, d, j) {
  if (game === "threecushion") {
    if (!j.success) return d.ballHits === 2 ? `실패 (쿠션 ${d.cushions}번) · 기회 -1` : "실패 · 기회 -1";
    return `${d.bank ? "빈쿠션 " : ""}${d.cushions}쿠션 성공! +${j.points}점 · 기회 +1`;
  }
  if (j.capped) return `🏁 ${SIMPLE[game]?.cap.toLocaleString()}점 완주!`;
  if (KIND[game] === "simple") {
    if (d.foul) return `파울: ${foulKo(d.foul)} · 기회 -1`;
    return j.success ? `성공! +${j.points}점 · 계속 치세요` : "실패 · 기회 -1";
  }
  if (KIND[game] === "reveal" && !j.success) return d.scratch ? "수구만 빠짐 · 기회 -1" : "못 넣음 · 기회 -1";
  if (j.cleared) return `🏆 클리어! +${j.points}점`;
  if (d.foul) return `파울: ${foulKo(d.foul)} · 기회 -1`;
  if (j.success) return `포켓! +${j.points}점 · 계속 치세요`;
  return "못 넣음 · 기회 -1";
}

let styleDone = false;
function injectStyle() {
  if (styleDone) return;
  styleDone = true;
  const css = document.createElement("style");
  css.textContent = `
  #pcRoom4 { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(100vw, calc(100vh * 16 / 9)); aspect-ratio: 16 / 9; overflow: hidden; display: none; }
  #pcStage.room-billiards #pcRoom { display: none; }
  #pcStage.room-billiards #pcRoom4 { display: block; }
  #pcRoom4 .pc-bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; filter: saturate(1.05) brightness(0.95); }
  #pcRoom4 .pc-vignette { position: absolute; inset: 0; pointer-events: none; background: radial-gradient(ellipse at 50% 60%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.5) 100%); }
  #pcRoom4 .pc-tag { position: absolute; transform: translate(-50%, -100%); padding: 3px 10px; border-radius: 999px; font-weight: 900; font-size: clamp(10px, 1.1vw, 13px); white-space: nowrap; background: rgba(20,12,4,0.82); border: 1px solid rgba(250,204,21,0.7); color: #fde68a; pointer-events: none; text-shadow: 0 1px 2px #000; }
  #pcRoom4 .pbl-table { position: absolute; left: 32.5%; top: 60.5%; width: 35%; height: 30%; cursor: pointer; border-radius: 18px;
    animation: pblTableGlow 2.6s ease-in-out infinite; }
  #pcRoom4 .pbl-table:hover { box-shadow: 0 0 0 2px rgba(250,204,21,0.7), 0 0 36px rgba(56,189,248,0.45); }
  @keyframes pblTableGlow { 0%,100% { box-shadow: 0 0 0 1px rgba(250,204,21,0.15), 0 0 16px rgba(56,189,248,0.12); } 50% { box-shadow: 0 0 0 2px rgba(250,204,21,0.45), 0 0 30px rgba(56,189,248,0.32); } }
  .pbl-panel { position: fixed; inset: 0; z-index: 9600; display: none; align-items: center; justify-content: center; background: rgba(2,4,10,0.6); backdrop-filter: blur(2px); }
  .pbl-panel.open { display: flex; }
  .pbl-card { width: min(560px, 94vw); max-height: 92vh; overflow: auto; background: linear-gradient(160deg, #1c1208, #0b1220); border: 1px solid rgba(250,204,21,0.6); border-radius: 18px; padding: 16px; box-shadow: 0 18px 50px rgba(0,0,0,0.7); color: #f8fafc; }
  .pbl-card h3 { margin: 0 0 8px; font-size: 1.05rem; color: #fde68a; display: flex; justify-content: space-between; align-items: center; }
  .pbl-card h3 button { background: none; border: 0; color: #94a3b8; font-size: 1.2rem; cursor: pointer; }
  .pbl-info { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
  .pbl-info span { font-size: 11.5px; font-weight: 800; padding: 4px 9px; border-radius: 999px; background: rgba(15,23,42,0.8); border: 1px solid rgba(148,163,184,0.35); }
  .pbl-modes { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 6px; margin-bottom: 10px; }
  .pbl-mode { text-align: left; padding: 8px 10px; border-radius: 12px; cursor: pointer; background: rgba(30,41,59,0.75); border: 1px solid rgba(148,163,184,0.3); color: #e2e8f0; font-family: inherit; }
  .pbl-mode b { display: block; font-size: 13px; }
  .pbl-mode small { display: block; font-size: 10.5px; color: #94a3b8; margin-top: 2px; line-height: 1.35; }
  .pbl-mode em { display: block; font-style: normal; font-size: 11px; color: #facc15; font-weight: 900; margin-top: 3px; }
  .pbl-mode.on { border-color: #facc15; background: rgba(120,53,15,0.55); box-shadow: 0 0 14px rgba(250,204,21,0.3); }
  .pbl-stakes { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-bottom: 8px; }
  .pbl-stakes button { padding: 6px 11px; border-radius: 999px; border: 1px solid rgba(250,204,21,0.5); background: rgba(30,41,59,0.8); color: #fde68a; font-weight: 900; cursor: pointer; font-family: inherit; }
  .pbl-stakes button.on { background: #ca8a04; color: #1c1208; }
  .pbl-stakes input { width: 92px; padding: 6px 8px; border-radius: 10px; border: 1px solid rgba(148,163,184,0.5); background: #0f172a; color: #fef08a; font-weight: 900; font-family: inherit; }
  .pbl-sum { font-size: 12.5px; line-height: 1.6; padding: 9px 11px; border-radius: 12px; background: rgba(15,23,42,0.75); border: 1px solid rgba(56,189,248,0.3); margin-bottom: 10px; }
  .pbl-sum b { color: #fde68a; }
  .pbl-rules { font-size: 10.5px; color: #94a3b8; line-height: 1.55; margin-bottom: 10px; }
  .pbl-go { width: 100%; padding: 12px 0; border-radius: 12px; border: 0; font-weight: 900; font-size: 15px; cursor: pointer; color: #fff; background: linear-gradient(135deg, #16a34a, #0d9488); font-family: inherit; }
  .pbl-go:disabled { opacity: 0.5; cursor: default; }
  #pblOverlay { position: fixed; inset: 0; z-index: 99970; background: #020617; display: none; flex-direction: column; font-family: 'Noto Sans KR', sans-serif; color: #f8fafc; }
  #pblOverlay.open { display: flex; }
  #pblHud { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; padding: 6px 8px; background: rgba(15,10,4,0.96); border-bottom: 1px solid rgba(250,204,21,0.45); }
  #pblHud .pill { font-size: 12px; font-weight: 900; padding: 4px 9px; border-radius: 999px; background: rgba(30,41,59,0.85); border: 1px solid rgba(148,163,184,0.35); white-space: nowrap; }
  #pblHud .pill b { color: #fde68a; }
  #pblHud .grow { flex: 1; }
  #pblHud button { padding: 6px 12px; border-radius: 10px; border: 1px solid rgba(248,113,113,0.6); background: rgba(127,29,29,0.85); color: #fff; font-weight: 900; cursor: pointer; font-family: inherit; }
  #pblFrameWrap { position: relative; flex: 1; min-height: 0; }
  #pblFrameWrap iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; background: #000; }
  #pblToast { position: absolute; left: 50%; top: 12px; transform: translateX(-50%); padding: 7px 14px; border-radius: 999px; font-weight: 900; font-size: 13px; background: rgba(2,6,23,0.88); border: 1px solid rgba(148,163,184,0.45); opacity: 0; transition: opacity .2s; pointer-events: none; white-space: nowrap; z-index: 2; }
  #pblToast.show { opacity: 1; }
  #pblToast.ok { border-color: #4ade80; color: #bbf7d0; }
  #pblToast.no { border-color: #f87171; color: #fecaca; }
  #pblResult { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; background: radial-gradient(ellipse at 50% 40%, rgba(30,20,8,0.94), rgba(2,6,23,0.97)); z-index: 3; }
  #pblResult.show { display: flex; }
  #pblResult .box { width: min(420px, 92vw); text-align: center; padding: 18px; border-radius: 18px; border: 1px solid rgba(250,204,21,0.6); background: rgba(15,10,4,0.9); }
  #pblResult .t { font-size: 1.35rem; font-weight: 900; margin-bottom: 6px; }
  #pblResult .s { font-size: 2rem; font-weight: 900; color: #fde68a; }
  #pblResult .m { font-size: 13px; color: #cbd5e1; line-height: 1.6; margin: 8px 0 14px; }
  #pblResult .row { display: flex; gap: 8px; }
  #pblResult .row button { flex: 1; padding: 11px 0; border-radius: 12px; border: 1px solid rgba(250,204,21,0.6); background: rgba(120,53,15,0.85); color: #fff; font-weight: 900; cursor: pointer; font-family: inherit; }
  #pblResult .row button.alt { background: rgba(30,41,59,0.9); border-color: rgba(148,163,184,0.5); }
  `;
  document.head.appendChild(css);
}

export function createBilliardsRoom(api) {
  const { roomEl, IMG_ROOT, fmt, signed, netColor, CHIP_RATE, notifyError, showBanner, sb, rpcErr, snd } = api;
  injectStyle();

  let rules = null;          // 서버 규칙 (목표 점수·최소 샷·하루 한도)
  let todayNet = 0;
  let cap = 3000;
  let mode = "threecushion";
  let stake = 50;
  let busy = false;          // 서버 요청 중
  let game = null;           // { sessionId, mode, stake, target, st, ended, finishing }
  let hasBooster = false;
  let sess = { games: 0, bet: 0, won: 0, best: 0 };

  roomEl.innerHTML = `
    <img class="pc-bg" src="${IMG_ROOT}billiards_bg.webp?v=0.539" alt="" draggable="false" />
    <div class="pc-exit" id="pblExit" style="left:16%;top:17%;width:11.5%;height:31%;" title="해골 보드게임방으로 돌아가기"></div>
    <div class="pbl-table" id="pblTable" title="해적 당구대 (클릭해서 판돈 걸기)"></div>
    <div class="pc-tag" style="left:21.7%;top:16.5%;">🚪 보드게임방으로 (클릭)</div>
    <div class="pc-tag" style="left:47.5%;top:43%;font-size:clamp(9px,0.95vw,12px);">🎩 당구 마스터 마리나</div>
    <div class="pc-tag" style="left:50%;top:97%;">🎱 해적 당구대 (클릭)</div>
    <div class="pc-vignette"></div>
  `;

  const panel = document.createElement("div");
  panel.className = "pbl-panel";
  panel.innerHTML = `
    <div class="pbl-card">
      <h3>🎱 해적 당구장 · 판돈 걸기 <button type="button" id="pblClose" aria-label="닫기">✕</button></h3>
      <div class="pbl-info">
        <span>🪙 칩 <b id="pblChips">0</b></span>
        <span>📅 오늘 당구 손익 <b id="pblToday">0</b></span>
        <span>🛡️ 남은 하루 한도 <b id="pblRemain">-</b></span>
      </div>
      <div class="pbl-modes" id="pblModes"></div>
      <div class="pbl-stakes" id="pblStakes"></div>
      <div class="pbl-sum" id="pblSum"></div>
      <div class="pbl-rules">
        · 기회 5번으로 시작해 목표 점수를 넘기면 <b style="color:#4ade80;">판돈 ×2</b>, 못 넘기면 판돈을 잃습니다.<br/>
        · 판돈은 시작할 때 서버가 먼저 가져가고, 판이 끝나면 서버가 정산합니다. 도중에 창을 닫거나 40분이 지나면 패배 처리됩니다.<br/>
        · 너무 짧은 시간·너무 적은 샷으로 목표를 넘기면 무효(지급 없음). 하루 당구 순이익은 최대 <b id="pblCap">3,000</b>칩입니다.<br/>
        · 3D 물리 엔진: <a href="https://github.com/tailuge/billiards" target="_blank" rel="noopener" style="color:#7dd3fc;">tailuge/billiards</a> (<a href="../billiards-game/LICENSE.txt" target="_blank" rel="noopener" style="color:#7dd3fc;">GPL-3.0</a>)
      </div>
      <button type="button" class="pbl-go" id="pblGo">▶ 판돈 걸고 시작</button>
    </div>
  `;
  document.body.appendChild(panel);

  const overlay = document.createElement("div");
  overlay.id = "pblOverlay";
  overlay.innerHTML = `
    <div id="pblHud">
      <span class="pill" id="pblHudMode">🎱</span>
      <span class="pill">판돈 <b id="pblHudStake">0</b>칩</span>
      <span class="pill">목표 <b id="pblHudTarget">0</b>점</span>
      <span class="pill">점수 <b id="pblHudScore">0</b></span>
      <span class="pill">기회 <b id="pblHudChances">5</b></span>
      <span class="pill">샷 <b id="pblHudShots">0</b></span>
      <span class="grow"></span>
      <button type="button" id="pblQuit">⏹ 그만두고 정산</button>
    </div>
    <div id="pblFrameWrap">
      <div id="pblToast"></div>
      <div id="pblResult"><div class="box">
        <div class="t" id="pblResT">결과</div>
        <div class="s" id="pblResS">0점</div>
        <div class="m" id="pblResM"></div>
        <div class="row"><button type="button" id="pblAgain">🎱 다시 하기</button><button type="button" class="alt" id="pblBack">당구장으로</button></div>
      </div></div>
    </div>
  `;
  document.body.appendChild(overlay);

  const $ = (id) => document.getElementById(id);

  // ---------- 판돈 패널 ----------
  function ruleOf(k) { return rules?.[k] || { target: 0, minShots: 0 }; }
  function remaining() { return Math.max(0, cap - todayNet); }
  function renderPanel() {
    $("pblChips").textContent = fmt(api.getChips());
    const tEl = $("pblToday");
    tEl.textContent = `${signed(todayNet)}칩`;
    tEl.style.color = netColor(todayNet);
    $("pblRemain").textContent = `${fmt(remaining())}칩`;
    $("pblCap").textContent = fmt(cap);
    $("pblModes").innerHTML = MODES.map((m) => `
      <button type="button" class="pbl-mode ${m.k === mode ? "on" : ""}" data-mode="${m.k}">
        <b>${m.icon} ${m.name}</b><small>${m.desc}</small><em>목표 ${fmt(ruleOf(m.k).target)}점</em>
      </button>`).join("");
    $("pblStakes").innerHTML = `<span style="font-size:12px;font-weight:900;color:#fde68a;">판돈</span>` +
      STAKES.map((v) => `<button type="button" data-stake="${v}" class="${v === stake ? "on" : ""}">${fmt(v)}</button>`).join("") +
      `<input type="number" id="pblStakeIn" min="10" max="1000" step="1" value="${stake}" />칩`;
    const r = ruleOf(mode);
    const over = stake > remaining();
    $("pblSum").innerHTML = `${MODE_BY_KEY[mode].icon} <b>${MODE_BY_KEY[mode].name}</b> · 목표 <b>${fmt(r.target)}점</b><br/>
      판돈 <b>${fmt(stake)}칩</b> (${fmt(stake * CHIP_RATE)}골드) → 성공 시 <b style="color:#4ade80;">+${fmt(stake * 2)}칩</b> 받음 (순이익 +${fmt(stake)}칩)
      ${over ? `<br/><span style="color:#fca5a5;">⚠️ 오늘 남은 한도(${fmt(remaining())}칩)보다 판돈이 커서 시작할 수 없습니다.</span>` : ""}`;
    $("pblGo").disabled = busy || over || api.getChips() < stake;
    $("pblGo").textContent = api.getChips() < stake ? "🪙 칩이 부족합니다 (환전소에서 구매)" : `▶ ${fmt(stake)}칩 걸고 시작`;
    panel.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => { mode = b.dataset.mode; snd?.tone?.(660, 0.05); renderPanel(); }));
    panel.querySelectorAll("[data-stake]").forEach((b) => b.addEventListener("click", () => { stake = Number(b.dataset.stake); snd?.sfxChip?.(); renderPanel(); }));
    $("pblStakeIn").addEventListener("change", (e) => {
      stake = Math.max(10, Math.min(1000, Math.floor(Number(e.target.value) || 10)));
      renderPanel();
    });
  }
  async function loadState() {
    const c = sb(); if (!c) return false;
    const { data, error } = await c.rpc("myworld_billiards_state");
    if (error || !data?.ok) { notifyError?.(rpcErr(error, data)); return false; }
    rules = data.rules || rules;
    todayNet = Number(data.todayNet || 0);
    cap = Number(data.rules?.dailyCap || cap);
    if (Number.isFinite(Number(data.chips))) { api.setChips(Number(data.chips)); api.renderTop(); }
    return true;
  }
  async function openPanel() {
    if (!api.isActive() || api.room() !== "billiards" || game) return;
    panel.classList.add("open");
    renderPanel();
    if (await loadState()) renderPanel();
    // 상점 파워 +50% 부스터(이미 산 사람) 유지
    try {
      const c = sb();
      const { data } = await c.from("user_items").select("item_id").eq("item_id", "billiards_power_50").maybeSingle();
      hasBooster = Boolean(data);
    } catch (_) {}
  }
  function hidePanel() { if (!busy) panel.classList.remove("open"); }

  // ---------- 게임 오버레이 ----------
  let toastTimer = 0;
  function toast(text, ok) {
    const t = $("pblToast");
    t.textContent = text;
    t.className = `show ${ok ? "ok" : "no"}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.className = ""; }, 2200);
  }
  function hud() {
    if (!game) return;
    const m = MODE_BY_KEY[game.mode];
    $("pblHudMode").textContent = `${m.icon} ${m.name}`;
    $("pblHudStake").textContent = fmt(game.stake);
    $("pblHudTarget").textContent = fmt(game.target);
    const sc = $("pblHudScore");
    sc.textContent = fmt(game.st.score);
    sc.style.color = game.st.score >= game.target ? "#4ade80" : "";
    $("pblHudChances").textContent = game.st.chances;
    $("pblHudShots").textContent = `${game.st.successes}/${game.st.shots}`;
  }
  function engineUrl(k) {
    const p = new URLSearchParams({ ruletype: k, userName: api.getPlayerName?.() || "ONETORIA", lod: "4", bestclub: "1" });
    if (k === "reveal") p.set("reds", "15");
    if (hasBooster) p.set("boost", "1");
    return `${ENGINE_URL}?${p.toString()}`;
  }
  function removeFrame() {
    const f = $("pblFrame");
    if (!f) return;
    try { f.src = "about:blank"; } catch (_) {}
    f.remove();
  }
  function openOverlay() {
    $("pblResult").classList.remove("show");
    removeFrame();
    const f = document.createElement("iframe");
    f.id = "pblFrame";
    f.allow = "fullscreen";
    f.title = "해적 당구 3D";
    f.src = engineUrl(game.mode);
    $("pblFrameWrap").appendChild(f);
    overlay.classList.add("open");
    pauseMainRender();
    hud();
    setTimeout(() => toast(`목표 ${fmt(game.target)}점을 넘기면 판돈 ×2! 기회 5번`, true), 900);
    if (hasBooster) setTimeout(() => toast("⚡ 파워 +50% 부스터 적용 중", true), 3400);
  }
  function closeOverlay() {
    removeFrame();
    overlay.classList.remove("open");
    $("pblResult").classList.remove("show");
    resumeMainRender();
    game = null;
    api.renderTop();
  }

  async function start() {
    if (busy || game) return;
    if (stake > remaining()) return notifyError?.(`오늘 남은 당구 한도(${fmt(remaining())}칩)보다 판돈이 큽니다.`);
    if (api.getChips() < stake) return notifyError?.("칩이 부족합니다. 환전소에서 칩을 구매하세요.");
    const c = sb(); if (!c) return;
    busy = true; renderPanel();
    try {
      const { data, error } = await c.rpc("myworld_billiards_start", { p_mode: mode, p_stake: stake });
      if (error || !data?.ok) {
        if (data?.todayNet != null) todayNet = Number(data.todayNet);
        notifyError?.(rpcErr(error, data));
        return;
      }
      api.setChips(Number(data.chips)); api.renderTop();
      todayNet = Number(data.todayNet || todayNet);
      snd?.sfxCoins?.(4, 0.3);
      game = {
        sessionId: data.sessionId, mode: data.mode, stake: Number(data.stake), target: Number(data.target),
        st: { chances: 5, score: 0, shots: 0, successes: 0, potted: [], group: 0, engineTotal: 0, fouls: 0 },
        ended: false, finishing: false
      };
      sess.games++; sess.bet += game.stake;
      panel.classList.remove("open");
      openOverlay();
    } finally {
      busy = false;
      if (panel.classList.contains("open")) renderPanel();
    }
  }

  async function finish(title) {
    if (!game || game.finishing || game.ended) return;
    game.finishing = true;
    removeFrame();
    const g = game;
    $("pblResT").textContent = title || "게임 종료";
    $("pblResS").textContent = `${fmt(g.st.score)}점`;
    $("pblResM").textContent = "정산 중...";
    $("pblResult").classList.add("show");
    $("pblQuit").disabled = true;
    const c = sb();
    let msg = "";
    try {
      const { data, error } = await c.rpc("myworld_billiards_finish", { p_session: g.sessionId, p_score: g.st.score, p_shots: g.st.shots });
      if (error || !data?.ok) {
        msg = `⚠️ 정산 오류: ${rpcErr(error, data)}`;
      } else {
        api.setChips(Number(data.chips)); api.renderTop();
        todayNet = Number(data.todayNet || 0);
        const pay = Number(data.payout || 0);
        sess.won += pay;
        sess.best = Math.max(sess.best, pay - g.stake);
        if (data.status === "win") {
          $("pblResT").textContent = "🏆 목표 달성!";
          msg = `목표 ${fmt(g.target)}점 돌파 → <b style="color:#4ade80;">+${fmt(pay)}칩</b> 지급 (순이익 +${fmt(pay - g.stake)}칩 · ${fmt((pay - g.stake) * CHIP_RATE)}골드)`;
          snd?.sfxCoins?.(10, 0.6);
          showBanner?.(`🎱 당구 승리! +${fmt(pay)}칩`, 3200, "ok");
        } else if (data.status === "invalid") {
          $("pblResT").textContent = "⛔ 무효 처리";
          msg = data.reason === "TOO_FAST"
            ? "플레이 시간이 너무 짧아 정상 판으로 인정되지 않았습니다. (지급 없음)"
            : "샷 수가 너무 적어 정상 판으로 인정되지 않았습니다. (지급 없음)";
        } else {
          msg = `목표 ${fmt(g.target)}점에 못 미쳐 판돈 ${fmt(g.stake)}칩을 잃었습니다.`;
        }
        msg += `<br/><span style="color:#94a3b8;">오늘 당구 손익 ${signed(todayNet)}칩 · 남은 한도 ${fmt(remaining())}칩</span>`;
      }
    } catch (e) {
      msg = `⚠️ 정산 오류: ${e?.message || e}`;
    }
    $("pblResM").innerHTML = `성공 ${g.st.successes}번 / 샷 ${g.st.shots}번<br/>${msg}`;
    g.ended = true;
    $("pblQuit").disabled = false;
  }

  // 엔진 → 마이월드: 샷 결과
  window.addEventListener("message", (e) => {
    const f = $("pblFrame");
    if (!f || e.origin !== location.origin || e.source !== f.contentWindow) return;
    const d = e.data;
    if (!d || d.type !== "bestclub-billiards-shot" || !game || game.ended || game.finishing) return;
    if ((d.rule || "threecushion") !== game.mode) return;
    const st = game.st;
    const j = judge(game.mode, st, d);
    if (game.mode === "threecushion" && j.delta > 0 && st.chances >= 10) j.delta = 0;
    if (FOUL_OUT_GAME(game.mode)) {
      st.fouls = d.foul ? (st.fouls || 0) + 1 : 0;
      if (st.fouls >= 3) { j.endNow = true; j.foulOut = true; }
    }
    st.shots++;
    if (j.success) st.successes++;
    st.score += j.points;
    st.chances += j.delta;
    toast(shotLabel(game.mode, d, j), j.success);
    hud();
    if (j.success) snd?.tone?.(880, 0.08, "triangle", 0.05); else snd?.tone?.(220, 0.12, "sine", 0.04);
    if (st.chances <= 0 || j.endNow) {
      const title = j.capped ? "🏁 완주!" : j.cleared ? "🏆 클리어!" : j.foulOut ? "⛔ 연속 파울 3번" : "기회를 모두 썼어요";
      setTimeout(() => finish(title), 1300);
    }
  });

  $("pblTable").addEventListener("click", () => openPanel());
  $("pblExit").addEventListener("click", () => api.onExit());
  $("pblClose").addEventListener("click", hidePanel);
  panel.addEventListener("click", (e) => { if (e.target === panel) hidePanel(); });
  $("pblGo").addEventListener("click", start);
  $("pblQuit").addEventListener("click", () => {
    if (!game) return closeOverlay();
    if (game.ended) return closeOverlay();
    if (!confirm(`지금 그만두면 현재 점수(${fmt(game.st.score)}점)로 정산합니다. 목표 ${fmt(game.target)}점에 못 미치면 판돈을 잃습니다. 그만둘까요?`)) return;
    finish("중도 정산");
  });
  $("pblAgain").addEventListener("click", () => { closeOverlay(); openPanel(); });
  $("pblBack").addEventListener("click", () => closeOverlay());

  return {
    enter: () => loadState(),
    openPanel,
    hidePanel,
    isPanelOpen: () => panel.classList.contains("open"),
    isPlaying: () => Boolean(game),
    isBusy: () => busy || Boolean(game && !game.ended),
    getSess: () => ({ ...sess }),
    resetSess: () => { sess = { games: 0, bet: 0, won: 0, best: 0 }; },
    refresh: () => { if (panel.classList.contains("open")) renderPanel(); }
  };
}
