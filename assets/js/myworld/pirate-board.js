// 🎲 해골섬 해적놀이터 · 3번 방 "선장의 옥좌실" 해골 보드게임 (v0.522)
//  - 룰렛·바카라와 같은 칩 사용, 진행 상황·주사위·카드·잭팟은 서버(myworld_casino_board_*)가 결정
//  - 여기서는 보드·해적선 이동·주사위·칩 쌓기·카드 딜링·족보 판정 연출만 담당

const SUITS = ["♠", "♥", "♦", "♣"];
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
// v0.539: 1칩 = 10,000골드 — 단위 1칩이 예전 100칩과 같은 골드 가치
const UNITS = [1, 2, 3, 5];
const UNIT_COLORS = { 1: "#64748b", 2: "#dc2626", 3: "#2563eb", 5: "#7c3aed" };
// 칸 정보 (서버 myworld_board_square 와 동일)
const SPECIAL = {
  1: { k: "start", icon: "⚓", name: "출발" },
  7: { k: "box", icon: "📦", name: "보물상자" },
  10: { k: "sword", icon: "⚔️", name: "해적칼" },
  15: { k: "prison", icon: "⛓️", name: "감옥" },
  19: { k: "gold", icon: "🪙", name: "해적금화" },
  23: { k: "compass", icon: "🧭", name: "나침반" },
  27: { k: "octopus", icon: "🐙", name: "문어" },
  31: { k: "skull", icon: "💀", name: "해골" },
  37: { k: "box", icon: "📦", name: "보물상자" }
};
const SQ_SUIT = (() => {
  const out = {}; let n = 0;
  for (let p = 2; p <= 40; p++) { if (SPECIAL[p]) continue; out[p] = ["S", "C", "H", "D"][n % 4]; n++; }
  return out;
})();
const SUIT_CHAR = { S: "♠", C: "♣", H: "♥", D: "♦" };
// 10×6 격자 위 나선형 경로 (1~40) — 1번은 왼쪽 아래 START
const CELL = (() => {
  const c = [null];
  for (let r = 5; r >= 0; r--) c.push([0, r]);          // 1~6   왼쪽 줄 ↑
  for (let x = 1; x <= 9; x++) c.push([x, 0]);          // 7~15  윗줄 →
  for (let r = 1; r <= 5; r++) c.push([9, r]);          // 16~20 오른쪽 줄 ↓
  for (let x = 8; x >= 1; x--) c.push([x, 5]);          // 21~28 아랫줄 ←
  for (let r = 4; r >= 1; r--) c.push([1, r]);          // 29~32 안쪽 왼쪽 ↑
  for (let x = 2; x <= 8; x++) c.push([x, 1]);          // 33~39 안쪽 윗줄 →
  c.push([8, 2]);                                       // 40
  return c;
})();
const GOAL_CELL = [4.5, 3.1]; // 해골 입 (격자 좌표, 칸 중심 기준)

const cardHtml = (c) => `<span class="r">${RANKS[c % 13]}</span><span class="s">${SUITS[Math.floor(c / 13)]}</span><span class="m">${SUITS[Math.floor(c / 13)]}</span>`;
const isRed = (c) => { const s = Math.floor(c / 13); return s === 1 || s === 2; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let styleDone = false;
function injectStyle() {
  if (styleDone) return;
  styleDone = true;
  const css = document.createElement("style");
  css.textContent = `
  #pcRoom3 .pg-tablewrap { position: absolute; left: 50%; bottom: 8%; width: 24%; aspect-ratio: 900 / 1073; transform: translateX(-50%); cursor: pointer; }
  #pcRoom3 .pg-tablewrap img { position: absolute; inset: 0; width: 100%; height: 100%; filter: brightness(0.86) saturate(0.95) drop-shadow(0 8px 14px rgba(0,0,0,0.55)); pointer-events: none; }
  #pcRoom3 .pg-tablewrap:hover img { filter: brightness(0.93) drop-shadow(0 0 14px rgba(250,204,21,0.45)) drop-shadow(0 8px 14px rgba(0,0,0,0.55)); }
  #pcRoom3 .pg-shadow { position: absolute; left: 50%; bottom: 6.5%; width: 28%; height: 6%; transform: translateX(-50%); border-radius: 50%; background: radial-gradient(ellipse, rgba(0,0,0,0.6), rgba(0,0,0,0) 70%); pointer-events: none; }
  #pcRoom3 .pg-jp { position: absolute; left: 50%; top: 9.5%; transform: translateX(-50%); padding: 6px 16px; border-radius: 14px; background: rgba(10,6,2,0.8); border: 2px solid #fde047; color: #fde68a; font: 900 clamp(13px, 1.6vw, 19px) 'Noto Sans KR', sans-serif; text-shadow: 0 2px 4px #000; box-shadow: 0 0 22px rgba(250,204,21,0.35); pointer-events: none; animation: pgJpGlow 2.4s ease-in-out infinite; white-space: nowrap; }
  @keyframes pgJpGlow { 0%,100% { box-shadow: 0 0 14px rgba(250,204,21,0.25); } 50% { box-shadow: 0 0 30px rgba(250,204,21,0.6); } }
  /* ===== 보드 패널 ===== */
  #pgPanel { position: fixed; inset: 0; z-index: 9600; display: none; align-items: center; justify-content: center; background: rgba(3,2,1,0.72); font-family: 'Noto Sans KR', sans-serif; color: #f8fafc; }
  #pgPanel.open { display: flex; }
  .pg-wrap { width: min(1180px, 99vw); max-height: 99vh; overflow: auto; display: grid; grid-template-columns: 150px 1fr 150px; grid-template-rows: auto 1fr; gap: 8px; padding: 8px; border-radius: 18px;
    background: linear-gradient(160deg, #3b2412, #24150a); border: 3px solid #8a5a2b; box-shadow: inset 0 0 40px rgba(0,0,0,0.6), 0 0 50px rgba(0,0,0,0.8); }
  .pg-bar { grid-column: 1 / span 3; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .pg-bar .pg-title { font-weight: 900; color: #fde68a; margin-right: auto; font-size: clamp(13px, 1.5vw, 17px); }
  .pg-side { border-radius: 12px; padding: 6px; background: linear-gradient(160deg, #5b3a1e, #3d2611); border: 1px solid rgba(250,204,21,0.35); display: flex; flex-direction: column; gap: 6px; min-height: 120px; }
  .pg-side h4 { margin: 0; font-size: 12px; text-align: center; color: #fde68a; padding: 3px; border-radius: 6px; background: linear-gradient(135deg, #a16207, #ca8a04); color: #1c1006; }
  .pg-side .pg-hname { min-height: 18px; text-align: center; font-weight: 900; font-size: 12px; color: #fde047; }
  .pg-cards { display: flex; flex-wrap: wrap; gap: 4px; justify-content: center; align-content: flex-start; }
  .pg-card { position: relative; width: 38px; aspect-ratio: 5 / 7; border-radius: 5px; background: linear-gradient(160deg, #fffdf5, #f1e7cc); border: 1px solid #a8a29e; color: #111827; box-shadow: 0 2px 5px rgba(0,0,0,0.5); transition: opacity .4s, transform .4s, box-shadow .3s; animation: pgCardIn .45s cubic-bezier(.2,1.3,.4,1); }
  .pg-card.red { color: #b91c1c; }
  .pg-card .r { position: absolute; left: 3px; top: 2px; font: 900 12px Georgia, serif; line-height: 1; }
  .pg-card .s { position: absolute; left: 3px; top: 14px; font-size: 9px; line-height: 1; }
  .pg-card .m { position: absolute; left: 50%; top: 58%; transform: translate(-50%, -50%); font-size: 17px; }
  .pg-card.best { box-shadow: 0 0 0 2px #fde047, 0 0 12px #fde047; transform: translateY(-3px); }
  .pg-card.dim { opacity: 0.28; }
  .pg-card.gone { opacity: 0; transform: translateY(18px) rotate(25deg) scale(0.6); }
  @keyframes pgCardIn { from { transform: translateY(-40px) rotate(-20deg) scale(0.6); opacity: 0; } to { transform: none; opacity: 1; } }
  /* 보드 */
  .pg-board { position: relative; display: grid; grid-template-columns: repeat(10, 1fr); grid-template-rows: repeat(6, 1fr); gap: 3px; padding: 8px; border-radius: 12px; aspect-ratio: 10 / 6.1;
    background: radial-gradient(ellipse at 50% 55%, #6b4423, #3f2712 75%); border: 2px solid #a16207; box-shadow: inset 0 0 30px rgba(0,0,0,0.65); }
  .pg-tile { position: relative; border-radius: 7px; background: linear-gradient(160deg, #f5ecd7, #d8c7a0); color: #1f2937; display: flex; flex-direction: column; align-items: center; justify-content: center; box-shadow: 0 2px 3px rgba(0,0,0,0.55), inset 0 -2px 0 rgba(0,0,0,0.15); line-height: 1.05; overflow: hidden; }
  .pg-tile .n { position: absolute; left: 3px; top: 2px; font: 900 clamp(8px, 0.9vw, 11px) Georgia, serif; color: #57534e; }
  .pg-tile .i { font-size: clamp(13px, 1.9vw, 23px); font-weight: 900; }
  .pg-tile .t { font-size: clamp(7px, 0.75vw, 10px); font-weight: 900; color: #7c2d12; white-space: nowrap; }
  .pg-tile.red .i { color: #b91c1c; }
  .pg-tile.sp { background: linear-gradient(160deg, #fde68a, #d4a017); }
  .pg-tile.sp.bad { background: linear-gradient(160deg, #e5e7eb, #9ca3af); }
  .pg-tile.sp.jp { background: linear-gradient(160deg, #fef08a, #f59e0b); box-shadow: 0 0 10px rgba(250,204,21,0.7), inset 0 -2px 0 rgba(0,0,0,0.15); }
  .pg-tile.hit { animation: pgHit .7s ease-out 1; }
  @keyframes pgHit { 0% { box-shadow: 0 0 0 3px #fde047, 0 0 20px #fde047; transform: scale(1.12); } 100% { transform: none; } }
  .pg-center { grid-column: 3 / span 6; grid-row: 3 / span 3; position: relative; pointer-events: none; }
  .pg-goal { position: absolute; left: 17%; top: 50%; width: 30%; aspect-ratio: 1; transform: translate(-50%, -50%); display: flex; flex-direction: column; align-items: center; justify-content: center; }
  .pg-goal .sk { font-size: clamp(40px, 6.5vw, 82px); filter: drop-shadow(0 6px 8px rgba(0,0,0,0.7)); line-height: 1; }
  .pg-goal .lb { margin-top: 2px; padding: 1px 8px; border-radius: 6px; background: #a16207; color: #fff7ed; font-weight: 900; font-size: 11px; }
  .pg-pot { position: absolute; left: 52%; top: 58%; transform: translate(-50%, -50%); display: flex; flex-direction: column; align-items: center; gap: 2px; }
  .pg-stack { position: relative; width: 58px; height: 74px; }
  .pg-stack i { position: absolute; left: 50%; width: 44px; height: 12px; margin-left: -22px; border-radius: 50%; border: 2px dashed rgba(255,255,255,0.85); box-shadow: 0 2px 0 rgba(0,0,0,0.45); animation: pgChipDrop .35s cubic-bezier(.3,1.4,.5,1); }
  @keyframes pgChipDrop { from { transform: translateY(-40px); opacity: 0; } to { transform: none; opacity: 1; } }
  .pg-potlbl { padding: 2px 10px; border-radius: 999px; background: rgba(10,6,2,0.85); border: 1px solid #fde047; font-weight: 900; font-size: 12px; color: #fde68a; white-space: nowrap; }
  .pg-dice { position: absolute; right: 3%; top: 50%; transform: translateY(-50%); display: flex; gap: 8px; }
  .pg-die { width: clamp(30px, 3.6vw, 44px); aspect-ratio: 1; border-radius: 8px; background: linear-gradient(145deg, #fffdf7, #e7dfcb); box-shadow: 0 4px 8px rgba(0,0,0,0.6), inset 0 -3px 0 rgba(0,0,0,0.12); display: grid; grid-template: repeat(3, 1fr) / repeat(3, 1fr); padding: 5px; }
  .pg-die b { width: 72%; aspect-ratio: 1; border-radius: 50%; background: #1c1917; place-self: center; visibility: hidden; }
  .pg-die b.on { visibility: visible; }
  .pg-die.red b.on { background: #b91c1c; }
  .pg-die.roll { animation: pgRoll .7s cubic-bezier(.3,.6,.4,1); }
  @keyframes pgRoll { 0% { transform: translateY(-34px) rotate(0deg); } 40% { transform: translateY(4px) rotate(420deg); } 70% { transform: translateY(-8px) rotate(640deg); } 100% { transform: none; } }
  .pg-deck { position: absolute; left: 52%; top: 2%; transform: translateX(-50%); width: 34px; aspect-ratio: 5 / 7; border-radius: 5px; background: repeating-linear-gradient(45deg, #7f1d1d 0 4px, #991b1b 4px 8px); border: 2px solid #fde68a; box-shadow: 2px 2px 0 #5b1212, 4px 4px 0 #3b0b0b, 0 6px 10px rgba(0,0,0,0.6); }
  .pg-deck span { position: absolute; left: 50%; top: 110%; transform: translateX(-50%); font-size: 10px; font-weight: 900; color: #fde68a; white-space: nowrap; }
  .pg-ship { position: absolute; width: 5.2%; aspect-ratio: 1; transform: translate(-50%, -64%); transition: left .16s ease-in-out, top .16s ease-in-out; z-index: 3; pointer-events: none; filter: drop-shadow(0 4px 4px rgba(0,0,0,0.7)); }
  .pg-ship img { width: 100%; height: 100%; object-fit: contain; }
  .pg-ship.hop img { animation: pgHop .16s ease-in-out; }
  @keyframes pgHop { 50% { transform: translateY(-28%); } }
  .pg-toast { position: absolute; left: 50%; top: 44%; transform: translate(-50%, -50%) scale(0.7); opacity: 0; z-index: 5; padding: 10px 18px; border-radius: 14px; background: rgba(10,6,2,0.9); border: 2px solid #fde047; font-weight: 900; text-align: center; font-size: clamp(13px, 1.6vw, 18px); color: #fde68a; transition: transform .3s cubic-bezier(.2,1.4,.4,1), opacity .25s; pointer-events: none; white-space: nowrap; }
  .pg-toast.show { transform: translate(-50%, -50%) scale(1); opacity: 1; }
  .pg-fly { position: fixed; z-index: 9700; width: 18px; height: 18px; border-radius: 50%; border: 2px dashed #fff; pointer-events: none; transition: left .55s cubic-bezier(.3,.7,.4,1), top .55s cubic-bezier(.3,.7,.4,1), opacity .2s .5s; }
  .pg-units { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
  .pg-msg { font-size: 12px; color: #cbd5e1; }
  .pg-rules { grid-column: 1 / span 3; font-size: 11px; line-height: 1.6; color: #e7d7b8; background: rgba(0,0,0,0.25); border-radius: 10px; padding: 6px 10px; }
  @media (max-width: 760px) {
    .pg-wrap { grid-template-columns: 1fr 1fr; }
    .pg-board { grid-column: 1 / span 2; grid-row: 2; }
    .pg-side { grid-row: 3; min-height: 80px; }
    .pg-rules { grid-column: 1 / span 2; }
    .pg-bar { grid-column: 1 / span 2; }
    .pg-card { width: 30px; }
  }
  `;
  document.head.appendChild(css);
}

export function createBoardRoom(api) {
  const { roomEl, IMG_ROOT, fmt, signed, netColor, CHIP_RATE, notifyError, snd } = api;
  injectStyle();
  let game = null;       // 서버 상태
  let jackpot = 0;
  let unit = 1;
  let busy = false;
  let sess = { games: 0, bet: 0, won: 0, best: 0 };
  let lastFinal = null;

  roomEl.innerHTML = `
    <img class="pc-bg" src="${IMG_ROOT}board_bg.webp?v=0.522" alt="" draggable="false" />
    <div class="pc-exit" id="pgExit" style="left:15.5%;top:17%;width:20%;height:42%;" title="바카라방으로 돌아가기"></div>
    <div class="pc-exit" id="pgToBil" style="left:63.5%;top:14%;width:12%;height:30%;" title="옥좌 뒤 비밀 커튼 → 해적 당구장"></div>
    <div class="pg-shadow"></div>
    <div class="pg-tablewrap" id="pgTable" title="해골 보드게임 (클릭해서 시작)">
      <img src="${IMG_ROOT}board_table.webp?v=0.522" alt="해골 보드게임 테이블과 딜러" draggable="false" />
    </div>
    <div class="pg-jp" id="pgJpRoom">💰 공용 잭팟 0칩</div>
    <div class="pc-tag" style="left:24.5%;top:33%;">🚪 바카라방으로 (클릭)</div>
    <div class="pc-tag" style="left:69.5%;top:13.5%;">🎱 옥좌 뒤 커튼 → 해적 당구장</div>
    <div class="pc-tag" style="left:50%;top:41.5%;font-size:clamp(9px,0.95vw,12px);">🎩 딜러 세라</div>
    <div class="pc-tag" style="left:50%;top:96%;">🎲 해골 보드게임 (클릭)</div>
    <div class="pc-vignette"></div>
  `;

  const panel = document.createElement("div");
  panel.id = "pgPanel";
  const tiles = [];
  for (let p = 1; p <= 40; p++) {
    const [x, y] = CELL[p];
    const sp = SPECIAL[p];
    const su = SQ_SUIT[p];
    const cls = sp ? `sp${["prison", "octopus"].includes(sp.k) ? " bad" : ["gold", "skull"].includes(sp.k) ? " jp" : ""}` : (su === "H" || su === "D" ? "red" : "");
    tiles.push(`<div class="pg-tile ${cls}" data-p="${p}" style="grid-column:${x + 1};grid-row:${y + 1};"><span class="n">${p}</span><span class="i">${sp ? sp.icon : SUIT_CHAR[su]}</span>${sp ? `<span class="t">${sp.name}</span>` : ""}</div>`);
  }
  panel.innerHTML = `
    <div class="pg-wrap">
      <div class="pg-bar">
        <span class="pg-title">🎲 해골 보드게임 · 딜러 세라</span>
        <span class="pc-pill">🪙 칩 <b id="pgChips">0</b></span>
        <span class="pc-pill" style="border-color:#fde047;">💰 잭팟 <b id="pgJp">0</b></span>
        <span class="pc-pill">📦 적립금 <b id="pgPotTop">0</b></span>
        <span class="pc-pill" id="pgUnitPill">단위 <b id="pgUnit">-</b></span>
        <span class="pc-pill" title="이번 입장 보드게임 손익">📊 <b id="pgNet">0</b></span>
        <button class="pc-btn green" id="pgRoll" type="button" style="min-width:130px;">🎲 주사위 던지기</button>
        <button class="pc-btn gray" id="pgForfeit" type="button">🏳️ 포기</button>
        <button class="pc-btn gray" id="pgClose" type="button">▼ 닫기</button>
      </div>
      <div class="pg-side" id="pgDealerSide"><h4>🎩 딜러 카드</h4><div class="pg-hname" id="pgDName"></div><div class="pg-cards" id="pgDCards"></div></div>
      <div class="pg-board" id="pgBoard">
        ${tiles.join("")}
        <div class="pg-center">
          <div class="pg-deck" id="pgDeck"><span id="pgDeckN">덱 52장</span></div>
          <div class="pg-goal"><span class="sk">💀</span><span class="lb">GOAL · 해골 입</span></div>
          <div class="pg-pot"><div class="pg-stack" id="pgStack"></div><span class="pg-potlbl" id="pgPot">적립금 0칩</span></div>
          <div class="pg-dice"><div class="pg-die" id="pgDie1"></div><div class="pg-die red" id="pgDie2"></div></div>
        </div>
        <div class="pg-ship" id="pgShip"><img src="${IMG_ROOT}board_pirate_ship.webp?v=0.536" alt="내 해적선" /></div>
        <div class="pg-toast" id="pgToast"></div>
      </div>
      <div class="pg-side" id="pgUserSide"><h4>🏴‍☠️ 내 카드</h4><div class="pg-hname" id="pgUName"></div><div class="pg-cards" id="pgUCards"></div></div>
      <div class="pg-rules" id="pgRules"></div>
    </div>
  `;
  document.body.appendChild(panel);
  const $ = (id) => document.getElementById(id);

  // ---------- 사운드 ----------
  function sfxDice() { for (let i = 0; i < 7; i++) snd.burst(2400 + Math.random() * 1800, 6, 0.03, 0.22, i * 0.075 + Math.random() * 0.03); snd.burst(500, 1.5, 0.12, 0.18, 0.62, "lowpass"); }
  function sfxStep() { snd.burst(900, 4, 0.04, 0.16); snd.ping(260, 0.06, 0.02, "triangle"); }
  function sfxCard() { snd.burst(5200, 0.9, 0.14, 0.2, 0, "highpass"); snd.burst(2600, 2, 0.05, 0.1, 0.1); }
  function sfxBad() { snd.ping(160, 0.5, 0.06, "sawtooth", 0, 80); }
  function sfxGood() { [0, 1, 2, 3].forEach((i) => snd.ping(660 + i * 160, 0.14, 0.05, "triangle", i * 0.08)); }

  // ---------- 렌더 ----------
  function dieFace(el, n) {
    const on = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[n] || [];
    el.innerHTML = Array.from({ length: 9 }, (_, i) => `<b class="${on.includes(i) ? "on" : ""}"></b>`).join("");
  }
  function tileCenter(p) {
    const board = $("pgBoard");
    if (p >= 41) {
      const g = board.querySelector(".pg-goal").getBoundingClientRect(), b = board.getBoundingClientRect();
      return [g.left - b.left + g.width / 2, g.top - b.top + g.height * 0.45];
    }
    const t = board.querySelector(`[data-p="${p}"]`);
    return [t.offsetLeft + t.offsetWidth / 2, t.offsetTop + t.offsetHeight / 2];
  }
  function placeShip(p, hop = false) {
    const [x, y] = tileCenter(Math.max(1, p));
    const s = $("pgShip");
    s.style.left = `${x}px`; s.style.top = `${y}px`;
    if (hop) { s.classList.remove("hop"); void s.offsetWidth; s.classList.add("hop"); }
  }
  function renderStack(pot) {
    const n = pot <= 0 ? 0 : Math.min(22, 2 + Math.round(Math.log2(1 + pot / Math.max(1, unit)) * 2.2));
    const el = $("pgStack");
    const have = el.children.length;
    const colors = ["#dc2626", "#2563eb", "#16a34a", "#111827", "#7c3aed", "#ca8a04"];
    if (n < have) el.innerHTML = "";
    for (let i = el.children.length; i < n; i++) {
      const c = document.createElement("i");
      c.style.bottom = `${i * 3}px`;
      c.style.background = colors[i % colors.length];
      c.style.animationDelay = `${(i - have) * 0.04}s`;
      el.appendChild(c);
    }
    $("pgPot").textContent = `적립금 ${fmt(pot)}칩`;
    $("pgPotTop").textContent = fmt(pot);
  }
  function cardEl(c) {
    const d = document.createElement("div");
    d.className = `pg-card${isRed(c) ? " red" : ""}`;
    d.dataset.c = c;
    d.innerHTML = cardHtml(c);
    return d;
  }
  function renderCards(ucards, dcards) {
    $("pgUCards").innerHTML = ""; $("pgDCards").innerHTML = "";
    (ucards || []).forEach((c) => $("pgUCards").appendChild(cardEl(c)));
    (dcards || []).forEach((c) => $("pgDCards").appendChild(cardEl(c)));
    $("pgUName").textContent = ""; $("pgDName").textContent = "";
  }
  function renderBar() {
    $("pgChips").textContent = fmt(api.getChips());
    $("pgJp").textContent = fmt(jackpot);
    $("pgJpRoom").textContent = `💰 공용 잭팟 ${fmt(jackpot)}칩`;
    const n = sess.won - sess.bet;
    $("pgNet").textContent = `${signed(n)}칩`; $("pgNet").style.color = netColor(n);
    const playing = !!game?.active;
    $("pgUnit").textContent = playing ? `${game.unit}칩` : "-";
    $("pgRoll").disabled = busy;
    $("pgRoll").textContent = playing ? "🎲 주사위 던지기" : "▶ 게임 시작";
    $("pgForfeit").style.display = playing ? "" : "none";
    $("pgDeckN").textContent = `덱 ${game?.deckLeft ?? 52}장`;
    renderRules();
  }
  function renderRules() {
    const playing = !!game?.active;
    // v0.541: 판 진행 중에는 더블이 나왔을 때만 단위 변경 가능
    const canChange = playing && !!game.canChangeUnit && !(game.pos >= 41);
    const units = UNITS.map((u) => `<button type="button" class="pc-csel ${u === unit ? "on" : ""}" data-unit="${u}" style="background:${UNIT_COLORS[u]};${canChange ? "box-shadow:0 0 0 2px #facc15,0 0 12px rgba(250,204,21,0.7);" : ""}" ${(playing && !canChange) || busy ? "disabled" : ""}>${u}</button>`).join("");
    $("pgRules").innerHTML = `
      <div class="pg-units"><b style="color:#fde68a;">배팅 단위</b> ${units}
        <span class="pg-msg">${canChange ? `<b style="color:#facc15;">🎲 더블! 배팅 단위를 바꾸고 한 번 더 던지세요</b> (지금 ${game.unit}칩)` : playing ? `진행 중 · 단위 ${game.unit}칩 · ${game.pos >= 41 ? "골인" : `${game.pos}번 칸`}` : "단위를 고르고 ▶ 게임 시작"}</span></div>
      🎲 주사위 2개 합만큼 전진 · 합×단위 칩을 적립(칩이 없으면 적립 없이 진행) · <b style="color:#facc15;">더블이 나오면 배팅 단위를 바꾸고 한 번 더 던지기</b> ·
      ♠♣♥♦ 칸: 그 무늬 카드 1장(딜러는 랜덤 1장) · 📦⚔️ 딜러가 적립금 대신 냄 · ⛓️ 감옥 적립금 2배 ·
      🪙 잭팟×단위/20(최대 25%) · 💀 잭팟×단위/10(최대 50%) · 🧭 나온 수만큼 후퇴 · 🐙 베스트 4장만 남김 ·
      🏁 골인 시 베스트 5장 족보 비교 → <b style="color:#4ade80;">이기면 적립금 2배 지급</b>(딜러 대납분 포함) · 비기면 반환 · <b style="color:#f87171;">지면 적립금 전부 잭팟으로</b>`;
    $("pgRules").querySelectorAll("[data-unit]").forEach((b) => b.addEventListener("click", () => {
      const u = Number(b.dataset.unit);
      if (canChange) return setUnit(u);
      unit = u; snd.tone(660, 0.05); renderRules();
    }));
  }
  function toast(html, ms = 1300) {
    const t = $("pgToast");
    t.innerHTML = html; t.classList.add("show");
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), ms);
  }
  function flyChips(n, toPot = true) {
    const a = $("pgChips").getBoundingClientRect(), b = $("pgStack").getBoundingClientRect();
    const [from, to] = toPot ? [a, b] : [b, a];
    for (let i = 0; i < Math.min(8, n); i++) {
      const f = document.createElement("div");
      f.className = "pg-fly";
      f.style.background = ["#dc2626", "#2563eb", "#16a34a", "#ca8a04"][i % 4];
      f.style.left = `${from.left + from.width / 2}px`; f.style.top = `${from.top + from.height / 2}px`;
      document.body.appendChild(f);
      setTimeout(() => { f.style.left = `${to.left + to.width / 2 + (Math.random() - 0.5) * 20}px`; f.style.top = `${to.top + to.height / 2 + (Math.random() - 0.5) * 10}px`; f.style.opacity = "0"; }, 20 + i * 45);
      setTimeout(() => f.remove(), 900 + i * 45);
    }
  }
  function syncState(d) {
    if (d.chips != null) api.setChips(Number(d.chips));
    if (d.jackpot != null) jackpot = Number(d.jackpot);
    api.renderTop();
    renderBar();
  }

  // ---------- 서버 ----------
  async function load() {
    const c = api.sb(); if (!c) return;
    const { data, error } = await c.rpc("myworld_casino_board_state");
    if (error || !data?.ok) return notifyError?.(api.rpcErr(error, data));
    game = data.active ? data : null;
    jackpot = Number(data.jackpot || 0);
    if (game) unit = game.unit;
    renderCards(game?.ucards, game?.dcards);
    renderStack(game?.pot || 0);
    syncState(data);
    requestAnimationFrame(() => placeShip(game?.pos || 1));
  }
  async function start() {
    const c = api.sb(); if (!c) return;
    busy = true; renderBar();
    const { data, error } = await c.rpc("myworld_casino_board_start", { p_unit: unit });
    busy = false;
    if (error || !data?.ok) { renderBar(); return notifyError?.(api.rpcErr(error, data)); }
    game = data; lastFinal = null;
    renderCards([], []); renderStack(0); placeShip(1);
    syncState(data);
    snd.say(`배팅 단위 ${unit}칩, 게임을 시작합니다`, true);
    toast(`⚓ 출항! 배팅 단위 ${fmt(unit)}칩`);
  }
  // 더블이 나온 뒤에만: 다음 던지기의 배팅 단위 변경 (서버가 허용 여부 판단)
  async function setUnit(u) {
    if (busy || !game?.active || u === game.unit) return;
    const c = api.sb(); if (!c) return;
    busy = true; renderBar();
    const { data, error } = await c.rpc("myworld_casino_board_set_unit", { p_unit: u });
    busy = false;
    if (error || !data?.ok) { if (data?.error === "UNIT_LOCKED") game = { ...game, canChangeUnit: false }; renderBar(); return notifyError?.(api.rpcErr(error, data)); }
    unit = Number(data.unit);
    game = { ...game, unit, canChangeUnit: true };
    snd.tone(660, 0.05); setTimeout(() => snd.tone(990, 0.06, "triangle", 0.05), 80);
    toast(`🎲 배팅 단위 <b style="color:#fff;">${fmt(unit)}칩</b>으로 변경 — 주사위를 던지세요!`, 1600);
    renderBar();
  }
  async function roll() {
    if (busy) return;
    if (!game?.active) return start();
    const c = api.sb(); if (!c) return;
    busy = true; renderBar();
    const { data, error } = await c.rpc("myworld_casino_board_roll");
    if (error || !data?.ok) { busy = false; renderBar(); return notifyError?.(api.rpcErr(error, data)); }
    try {
      for (let i = 0; i < data.steps.length; i++) await playStep(data.steps[i], i, data.steps.length);
    } catch (e) { console.warn("[pirate-board] step anim", e); }
    game = { ...game, ...data, active: !data.final, canChangeUnit: !data.final && !!data.canChangeUnit };
    if (data.unit != null) unit = Number(data.unit);
    jackpot = Number(data.jackpot || jackpot);
    if (data.final) await playFinal(data.final, data);
    else if (game.canChangeUnit) {
      toast("🎲 더블! 배팅 단위를 바꾸고 한 번 더 던지세요", 2000);
      snd.say("더블! 배팅 단위를 바꿀 수 있어요", true);
    }
    busy = false;
    syncState(data);
  }
  async function playStep(st, idx, total) {
    const [a, b] = st.dice;
    // 주사위
    sfxDice();
    ["pgDie1", "pgDie2"].forEach((id) => { const d = $(id); d.classList.remove("roll"); void d.offsetWidth; d.classList.add("roll"); });
    for (let k = 0; k < 6; k++) { dieFace($("pgDie1"), 1 + Math.floor(Math.random() * 6)); dieFace($("pgDie2"), 1 + Math.floor(Math.random() * 6)); await wait(90); }
    dieFace($("pgDie1"), a); dieFace($("pgDie2"), b);
    await wait(250);
    toast(`🎲 ${a} + ${b} = <b style="color:#fff;">${a + b}칸</b>${a === b ? " · 더블!" : ""}`, 1000);
    // 이동 (나침반이면 23까지 갔다가 후퇴)
    const target = st.mid || st.to;
    for (let p = st.from + 1; p <= Math.min(41, target); p++) { placeShip(p, true); sfxStep(); await wait(170); }
    if (st.mid) {
      $("pgBoard").querySelector(`[data-p="${st.mid}"]`)?.classList.add("hit");
      toast(`🧭 나침반! ${a + b}칸 뒤로 후퇴`, 1300); sfxBad(); await wait(800);
      for (let p = st.mid - 1; p >= st.to; p--) { placeShip(p, true); sfxStep(); await wait(130); }
    }
    const tile = $("pgBoard").querySelector(`[data-p="${st.to}"]`);
    if (tile) { tile.classList.remove("hit"); void tile.offsetWidth; tile.classList.add("hit"); }
    // 적립
    if (st.added > 0) {
      flyChips(Math.ceil(st.added / Math.max(1, game?.unit || unit)), true);
      snd.sfxChip();
      await wait(350);
      renderStack(Number(st.pot));
    }
    api.setChips(Number(st.chips)); api.renderTop(); $("pgChips").textContent = fmt(api.getChips());
    // 칸 효과
    const sq = st.sq;
    if (sq === "box" || sq === "sword") { toast(`${sq === "box" ? "📦 보물상자" : "⚔️ 해적칼"}! 딜러가 적립금 ${fmt(st.added)}칩을 대신 냅니다`, 1600); sfxGood(); snd.say("딜러가 대신 냅니다", true); await wait(900); }
    else if (sq === "prison") { toast(`⛓️ 감옥! 적립금 두 배 (${fmt(st.paid)}칩)`, 1600); sfxBad(); await wait(900); }
    else if (sq === "gold" || sq === "skull") {
      toast(`${sq === "gold" ? "🪙 해적금화" : "💀 해골"} 잭팟! <b style="color:#4ade80;">+${fmt(st.gain)}칩</b>`, 1900);
      if (st.gain > 0) { snd.sfxCoins(Math.min(50, 10 + Math.round(st.gain / Math.max(1, game?.unit || unit))), 1.4); snd.say("잭팟!", true); }
      sess.won += Number(st.gain || 0);
      await wait(1100);
    } else if (sq === "octopus") {
      const rm = st.removed || [];
      if (rm.length) {
        toast(`🐙 문어가 카드 ${rm.length}장을 빼앗아 갑니다!`, 1700); sfxBad();
        rm.forEach((c) => $("pgUCards").querySelector(`[data-c="${c}"]`)?.classList.add("gone"));
        await wait(900);
        rm.forEach((c) => $("pgUCards").querySelector(`[data-c="${c}"]`)?.remove());
      } else { toast("🐙 문어… 하지만 빼앗을 카드가 없습니다", 1400); await wait(700); }
    } else if (sq === "goal") {
      toast("💀 해골 입으로 골인!", 1500); snd.say("골인!", true); await wait(700);
    }
    // 카드
    if (st.ucard != null) { sfxCard(); $("pgUCards").appendChild(cardEl(Number(st.ucard))); await wait(280); }
    if (st.dcard != null) { sfxCard(); $("pgDCards").appendChild(cardEl(Number(st.dcard))); await wait(280); }
    $("pgDeckN").textContent = `덱 ${Math.max(0, (Number($("pgDeckN").textContent.replace(/\D/g, "")) || 52) - (st.ucard != null) - (st.dcard != null))}장`;
    if (a === b && idx < total - 1 && sq !== "goal") { toast("🎲 더블! 한 번 더 던집니다", 1100); snd.say("더블! 한 번 더", true); await wait(900); }
    else await wait(250);
  }
  async function playFinal(f, data) {
    await wait(400);
    const mark = (boxId, hand) => {
      const set = new Set((hand || []).map(Number));
      $(boxId).querySelectorAll(".pg-card").forEach((el) => el.classList.add(set.has(Number(el.dataset.c)) ? "best" : "dim"));
    };
    mark("pgUCards", f.userHand); mark("pgDCards", f.dealerHand);
    $("pgUName").textContent = f.userName; $("pgDName").textContent = f.dealerName;
    snd.say(`플레이어 ${f.userName}, 딜러 ${f.dealerName}`, true);
    await wait(1400);
    const win = f.result === "win", tie = f.result === "tie";
    const net = Number(f.settle) + Number(f.jpWon || 0) - Number(f.paid);
    sess.games += 1; sess.bet += Number(f.paid); sess.won += Number(f.settle); sess.best = Math.max(sess.best, Number(f.settle));
    lastFinal = f;
    if (win) { toast(`🏆 승리! ${f.userName} > ${f.dealerName}<br/><span style="color:#4ade80;">적립금 ${fmt(f.pot)}칩 × 2 = +${fmt(f.settle)}칩</span>`, 4200); snd.sfxCoins(50, 2); sfxGood(); snd.say("축하합니다! 승리입니다", true); flyChips(10, false); renderStack(0); }
    else if (tie) { toast(`🤝 무승부 — 적립금 ${fmt(f.settle)}칩 반환`, 3600); renderStack(0); }
    else { toast(`☠️ 패배… ${f.userName} < ${f.dealerName}<br/><span style="color:#f87171;">적립금 ${fmt(f.pot)}칩 → 공용 잭팟</span>`, 4200); sfxBad(); snd.say("아쉽네요. 적립금은 잭팟으로 갑니다", true); renderStack(0); }
    api.showBanner?.(`🎲 보드게임 결과: ${win ? "승리" : tie ? "무승부" : "패배"} · 낸 칩 ${fmt(f.paid)} · 받은 칩 ${fmt(Number(f.settle) + Number(f.jpWon || 0))} → ${signed(net)}칩`, 5200, net >= 0 ? "ok" : null);
    game = null;
  }
  async function forfeit() {
    if (busy || !game?.active) return;
    if (!window.confirm(`포기하면 적립금 ${fmt(game.pot)}칩이 공용 잭팟으로 넘어갑니다. 포기할까요?`)) return;
    const c = api.sb(); if (!c) return;
    const { data, error } = await c.rpc("myworld_casino_board_forfeit");
    if (error || !data?.ok) return notifyError?.(api.rpcErr(error, data));
    sess.games += 1; sess.bet += Number(game.paid || 0);
    game = null;
    renderCards([], []); renderStack(0); placeShip(1);
    syncState(data);
    toast("🏳️ 포기 — 적립금은 잭팟으로", 1800);
  }

  // ---------- 이벤트 ----------
  const openPanel = async () => { panel.classList.add("open"); renderBar(); requestAnimationFrame(() => placeShip(game?.pos || 1)); };
  $("pgTable").addEventListener("click", openPanel);
  $("pgExit").addEventListener("click", () => api.onExit());
  $("pgToBil").addEventListener("click", () => api.onBilliards?.());
  $("pgRoll").addEventListener("click", roll);
  $("pgForfeit").addEventListener("click", forfeit);
  $("pgClose").addEventListener("click", () => { if (!busy) panel.classList.remove("open"); });
  window.addEventListener("resize", () => { if (panel.classList.contains("open")) placeShip(game?.pos || 1); });
  dieFace($("pgDie1"), 1); dieFace($("pgDie2"), 6);

  return {
    enter: () => load(),
    openPanel,
    hidePanel: () => { if (!busy) panel.classList.remove("open"); },
    isPanelOpen: () => panel.classList.contains("open"),
    isBusy: () => busy,
    getSess: () => ({ ...sess }),
    resetSess: () => { sess = { games: 0, bet: 0, won: 0, best: 0 }; },
    refresh: () => { if (panel.classList.contains("open")) renderBar(); }
  };
}
