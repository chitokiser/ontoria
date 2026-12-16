// 🃏 해골섬 해적 카지노 · 2번 방 "선장의 밀실" 바카라 (v0.520)
//  - 룰렛방과 같은 칩 잔액을 그대로 사용 (서버 casino_chips)
//  - 카드·승패·지급은 서버(myworld_casino_baccarat)가 결정, 여기서는 딜링 연출만 담당

const SUITS = ["♠", "♥", "♦", "♣"];
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const CHIP_VALUES = [1, 5, 10, 50, 100, 500];
const CHIP_COLORS = { 1: "#64748b", 5: "#dc2626", 10: "#2563eb", 50: "#16a34a", 100: "#111827", 500: "#7c3aed" };
const SPOTS = [
  { k: "pp", label: "P 페어", odds: "11 : 1", cls: "pair p" },
  { k: "p", label: "플레이어", odds: "1 : 1", cls: "main p" },
  { k: "t", label: "타이", odds: "8 : 1", cls: "main t" },
  { k: "b", label: "뱅커", odds: "0.95 : 1", cls: "main b" },
  { k: "bp", label: "B 페어", odds: "11 : 1", cls: "pair b" }
];
// 테이블 그림(1100×817) 기준 카드 자리 (%)
const SLOT = {
  shoe: [72.5, 41.5],
  p: [[41.2, 51.2], [44.4, 51.2], [38.0, 51.2]],
  b: [[54.6, 51.2], [57.8, 51.2], [61.0, 51.2]]
};

const cardVal = (c) => { const r = (c % 13) + 1; return (r < 10 ? r : 10) % 10; };
const isRedSuit = (c) => { const s = Math.floor(c / 13); return s === 1 || s === 2; };
const cardHtml = (c) => `<span class="r">${RANKS[c % 13]}</span><span class="s">${SUITS[Math.floor(c / 13)]}</span><span class="m">${SUITS[Math.floor(c / 13)]}</span>`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let styleDone = false;
function injectStyle() {
  if (styleDone) return;
  styleDone = true;
  const css = document.createElement("style");
  css.textContent = `
  #pcRoom2 .pb-tablewrap { position: absolute; left: 50%; bottom: 14%; width: 36%; aspect-ratio: 1100 / 817; transform: translateX(-50%); cursor: pointer; }
  #pcRoom2 .pb-tablewrap img { position: absolute; inset: 0; width: 100%; height: 100%; filter: brightness(0.86) saturate(0.95) drop-shadow(0 8px 14px rgba(0,0,0,0.55)); pointer-events: none; }
  #pcRoom2 .pb-tablewrap:hover img { filter: brightness(0.92) saturate(1) drop-shadow(0 0 14px rgba(250,204,21,0.45)) drop-shadow(0 8px 14px rgba(0,0,0,0.55)); }
  #pcRoom2 .pb-shadow { position: absolute; left: 50%; bottom: 11.5%; width: 40%; height: 7%; transform: translateX(-50%); border-radius: 50%; background: radial-gradient(ellipse, rgba(0,0,0,0.6), rgba(0,0,0,0) 70%); pointer-events: none; }
  #pcRoom2 .pb-lamp { position: absolute; left: 50%; bottom: 20%; width: 52%; height: 46%; transform: translateX(-50%); background: radial-gradient(ellipse at 50% 55%, rgba(255,196,107,0.16), rgba(255,196,107,0) 65%); pointer-events: none; mix-blend-mode: screen; }
  /* 테이블 위 작은 카드 (바닥에 눕혀 원근 압축) */
  .pb-tcard { position: absolute; width: 2.7%; aspect-ratio: 5 / 7; margin: 0; transform-origin: 50% 50%; border-radius: 2px; background: linear-gradient(135deg, #7f1d1d, #b91c1c); border: 1px solid #fde68a; box-shadow: 0 1px 2px rgba(0,0,0,0.6);
    transition: left .38s cubic-bezier(.2,.8,.3,1), top .38s cubic-bezier(.2,.8,.3,1), transform .38s ease; pointer-events: none; }
  .pb-tcard.face { background: #fffbeb; }
  .pb-tcard.face::after { content: attr(data-r); position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font: 900 clamp(4px, 0.55vw, 8px) sans-serif; color: #111; }
  .pb-tcard.face.red::after { color: #b91c1c; }
  /* 상단 카드 공개판 */
  #pbShow { position: absolute; left: 50%; top: 9.5%; transform: translateX(-50%); width: min(540px, 62%); transition: opacity .35s; display: grid; grid-template-columns: 1fr auto 1fr; gap: 8px; align-items: stretch; z-index: 2; pointer-events: none; }
  #pbShow.idle .pb-side, #pbShow.idle .pb-vs { opacity: 0; }
  #pbShow.idle .pb-msg { margin-top: -6px; }
  .pb-side { border-radius: 14px; padding: 6px 8px 8px; background: rgba(8,6,3,0.72); border: 2px solid rgba(96,165,250,0.6); box-shadow: 0 6px 20px rgba(0,0,0,0.5); transition: box-shadow .3s, border-color .3s; }
  .pb-side.b { border-color: rgba(248,113,113,0.6); }
  .pb-side.win { box-shadow: 0 0 0 3px #fde047, 0 0 26px rgba(250,204,21,0.75); border-color: #fde047; }
  .pb-side h4 { margin: 0 0 4px; display: flex; justify-content: space-between; align-items: center; font: 900 clamp(11px, 1.2vw, 14px) 'Noto Sans KR', sans-serif; color: #93c5fd; }
  .pb-side.b h4 { color: #fca5a5; }
  .pb-score { min-width: 30px; padding: 1px 8px; border-radius: 999px; background: #0f172a; color: #fff; font-size: clamp(13px, 1.6vw, 19px); text-align: center; }
  .pb-hand { display: flex; gap: 5px; justify-content: center; min-height: clamp(52px, 7.6vw, 86px); perspective: 600px; }
  .pb-vs { align-self: center; font: 900 clamp(12px, 1.4vw, 16px) 'Noto Sans KR', sans-serif; color: #fde68a; text-shadow: 0 2px 4px #000; }
  .pb-card { position: relative; width: clamp(38px, 5.4vw, 60px); aspect-ratio: 5 / 7; transform-style: preserve-3d; transition: transform .45s cubic-bezier(.3,1.3,.5,1); transform: rotateY(180deg); }
  .pb-card.up { transform: rotateY(0deg); }
  .pb-card.side { margin-left: 4px; }
  .pb-card.side.up { transform: translateY(5px) rotateY(0deg); }
  .pb-card.side .fr { border: 2px solid #f59e0b; box-shadow: 0 0 10px rgba(245,158,11,0.55), 0 3px 8px rgba(0,0,0,0.5); }
  .pb-card > div { position: absolute; inset: 0; border-radius: 6px; backface-visibility: hidden; }
  .pb-card .fr { background: linear-gradient(160deg, #fffdf5, #f1e7cc); border: 1px solid #a8a29e; color: #111827; box-shadow: 0 3px 8px rgba(0,0,0,0.5); }
  .pb-card .fr.red { color: #b91c1c; }
  .pb-card .fr .r { position: absolute; left: 5px; top: 3px; font: 900 clamp(11px, 1.35vw, 16px) Georgia, serif; line-height: 1; }
  .pb-card .fr .s { position: absolute; left: 5px; top: clamp(15px, 1.9vw, 22px); font-size: clamp(9px, 1vw, 12px); line-height: 1; }
  .pb-card .fr .m { position: absolute; left: 50%; top: 56%; transform: translate(-50%, -50%); font-size: clamp(18px, 2.6vw, 30px); }
  .pb-card .bk { transform: rotateY(180deg); background: repeating-linear-gradient(45deg, #7f1d1d 0 4px, #991b1b 4px 8px); border: 2px solid #fde68a; box-shadow: 0 3px 8px rgba(0,0,0,0.5); }
  .pb-card .bk::after { content: "☠"; position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: #fde68a; font-size: clamp(14px, 2vw, 22px); }
  .pb-msg { grid-column: 1 / span 3; text-align: center; min-height: 20px; font: 900 clamp(12px, 1.35vw, 16px) 'Noto Sans KR', sans-serif; color: #fde68a; text-shadow: 0 2px 4px #000; }
  /* 배팅판 */
  #pbBet { position: fixed; left: 50%; bottom: 0; transform: translateX(-50%); width: min(860px, 100vw); z-index: 9600; display: none; background: linear-gradient(180deg, rgba(6,40,22,0.96), rgba(3,20,12,0.98)); border: 1px solid rgba(250,204,21,0.55); border-bottom: none; border-radius: 16px 16px 0 0; padding: 8px 8px 10px; box-shadow: 0 -10px 30px rgba(0,0,0,0.6); font-family: 'Noto Sans KR', sans-serif; color: #f8fafc; }
  #pbBet.open { display: block; }
  .pb-spots { display: grid; grid-template-columns: 0.8fr 1.3fr 0.9fr 1.3fr 0.8fr; gap: 5px; user-select: none; }
  .pb-spot { position: relative; min-height: clamp(58px, 9vh, 84px); border-radius: 12px; cursor: pointer; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; border: 2px solid rgba(255,255,255,0.25); font-weight: 900; text-shadow: 0 1px 2px #000; transition: transform .12s; }
  .pb-spot:hover { outline: 2px solid #fde68a; }
  .pb-spot:active { transform: scale(0.97); }
  .pb-spot .l { font-size: clamp(12px, 1.6vw, 17px); }
  .pb-spot .o { font-size: 11px; color: #fde68a; opacity: 0.9; }
  .pb-spot.p { background: linear-gradient(160deg, #1e3a8a, #1d4ed8); }
  .pb-spot.b { background: linear-gradient(160deg, #7f1d1d, #dc2626); }
  .pb-spot.t { background: linear-gradient(160deg, #065f46, #059669); }
  .pb-spot.pair { filter: saturate(0.75) brightness(0.9); }
  .pb-spot.win { box-shadow: 0 0 0 3px #fde047, 0 0 18px #fde047; }
  .pb-spot .pc-chip { position: absolute; right: -4px; top: -6px; }
  .pb-road { display: grid; grid-auto-flow: column; grid-template-rows: repeat(6, 14px); grid-auto-columns: 14px; gap: 2px; padding: 4px; border-radius: 8px; background: rgba(255,251,235,0.92); min-height: 98px; overflow: hidden; }
  .pb-road i { width: 14px; height: 14px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font: 900 8px sans-serif; color: #fff; font-style: normal; }
  .pb-road i.P { background: #1d4ed8; } .pb-road i.B { background: #dc2626; } .pb-road i.T { background: #059669; }
  .pb-count { display: flex; gap: 5px; font-size: 11px; font-weight: 900; flex-wrap: wrap; }
  .pb-count span { padding: 2px 7px; border-radius: 999px; background: rgba(15,23,42,0.85); }
  @media (max-width: 640px) { #pbShow { top: 13%; } .pb-road { grid-template-rows: repeat(6, 11px); grid-auto-columns: 11px; min-height: 80px; } .pb-road i { width: 11px; height: 11px; font-size: 7px; } }
  `;
  document.head.appendChild(css);
}

export function createBaccaratRoom(api) {
  const { roomEl, IMG_ROOT, fmt, signed, netColor, CHIP_RATE, MAX_BET, notifyError, snd } = api;
  injectStyle();
  let bets = { p: 0, b: 0, t: 0, pp: 0, bp: 0 };
  let lastBets = null;
  let chipVal = 10;
  let dealing = false;
  let road = [];   // 0=P 1=B 2=T (최신이 앞)
  let sess = { hands: 0, bet: 0, won: 0, best: 0 };
  let hist = { todayBet: 0, todayWon: 0, allBet: 0, allWon: 0, allHands: 0 };

  roomEl.innerHTML = `
    <img class="pc-bg" src="${IMG_ROOT}baccarat_bg.webp?v=0.520" alt="" draggable="false" />
    <div class="pc-exit" id="pbExit" style="left:16%;top:17%;width:20%;height:42%;" title="룰렛방으로 돌아가기"></div>
    <div class="pc-exit" id="pbVault" style="left:64.6%;top:20.5%;width:9%;height:31%;border-radius:6px;" title="금고 철문 → 보드게임방"></div>
    <div class="pb-lamp"></div>
    <div class="pb-shadow"></div>
    <div class="pb-tablewrap" id="pbTable" title="바카라 테이블 (클릭해서 배팅)">
      <img src="${IMG_ROOT}baccarat_table.webp?v=0.520" alt="바카라 테이블과 딜러" draggable="false" />
      <div id="pbTCards"></div>
    </div>
    <div class="pc-tag" style="left:24.5%;top:33%;">🚪 룰렛방으로 (클릭)</div>
    <div class="pc-tag" style="left:69%;top:20.5%;">🔐 금고 철문 · 보드게임방 (클릭)</div>
    <div class="pc-tag" style="left:50%;top:41%;font-size:clamp(9px,0.95vw,12px);">🎩 딜러 마리나</div>
    <div class="pc-tag" style="left:50%;top:94%;">🃏 바카라 테이블 (클릭)</div>
    <div id="pbShow" class="idle">
      <div class="pb-side p" id="pbSideP"><h4><span>👤 플레이어</span><span class="pb-score" id="pbScoreP">-</span></h4><div class="pb-hand" id="pbHandP"></div></div>
      <div class="pb-vs">VS</div>
      <div class="pb-side b" id="pbSideB"><h4><span>🏦 뱅커</span><span class="pb-score" id="pbScoreB">-</span></h4><div class="pb-hand" id="pbHandB"></div></div>
      <div class="pb-msg" id="pbMsg">배팅 후 🃏 딜! 을 누르세요</div>
    </div>
    <div class="pc-vignette"></div>
    <div class="pc-result" id="pbResult"></div>
  `;

  const betEl = document.createElement("div");
  betEl.id = "pbBet";
  betEl.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:6px;flex-wrap:wrap;">
      <div style="display:flex;flex-direction:column;gap:6px;">
        <div class="pc-chips-sel" id="pbChipSel"></div>
        <div class="pb-count" id="pbCount"></div>
      </div>
      <div class="pb-road" id="pbRoad" title="최근 결과 (파랑=플레이어 · 빨강=뱅커 · 초록=타이)"></div>
    </div>
    <div class="pb-spots" id="pbSpots">${SPOTS.map((s) => `<div class="pb-spot ${s.cls}" data-k="${s.k}"><span class="l">${s.label}</span><span class="o">${s.odds}</span></div>`).join("")}</div>
    <div id="pbStats" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;font-size:11.5px;"></div>
    <div style="display:flex;gap:6px;align-items:center;margin-top:7px;flex-wrap:wrap;">
      <span class="pc-pill">총 배팅 🪙 <b id="pbBetTotal">0</b></span>
      <span class="pc-pill">보유 🪙 <b id="pbBetChips">0</b></span>
      <span style="margin-left:auto;"></span>
      <button class="pc-btn gray" id="pbClear" type="button">지우기</button>
      <button class="pc-btn gray" id="pbRebet" type="button">이전 배팅</button>
      <button class="pc-btn gray" id="pbDouble" type="button">2배</button>
      <button class="pc-btn green" id="pbDeal" type="button" style="min-width:110px;">🃏 딜!</button>
      <button class="pc-btn gray" id="pbBetClose" type="button">▼</button>
    </div>
  `;
  document.body.appendChild(betEl);
  const $ = (id) => document.getElementById(id);

  // ---------- 사운드 ----------
  function sfxDeal() { snd.burst(5200, 0.9, 0.16, 0.22, 0, "highpass"); snd.burst(2600, 2, 0.05, 0.12, 0.11); }
  function sfxFlip() { snd.burst(3800, 3, 0.03, 0.35); snd.burst(1200, 1.5, 0.06, 0.12, 0.015); }
  function sfxSqueeze() { snd.burst(1800, 1.2, 0.5, 0.06, 0, "bandpass"); }

  // ---------- 배팅 ----------
  const total = () => bets.p + bets.b + bets.t + bets.pp + bets.bp;
  function addBet(k, dir) {
    if (dealing) return;
    const chips = api.getChips();
    const cur = bets[k];
    const next = dir > 0 ? cur + chipVal : Math.max(0, cur - chipVal);
    if (dir > 0 && total() - cur + next > Math.min(chips, MAX_BET)) {
      return notifyError?.(chips <= 0 ? "칩이 없습니다! 환전상에게서 칩을 먼저 구매하세요." : `보유 칩(${fmt(chips)})보다 많이 걸 수 없습니다.`);
    }
    if (dir > 0 && ((k === "p" && bets.b > 0) || (k === "b" && bets.p > 0))) snd.tone(330, 0.05); // 양방 배팅 허용(알림음만)
    bets[k] = next;
    snd.sfxChip(dir < 0);
    renderBets();
  }
  function renderBets() {
    document.querySelectorAll("#pbSpots [data-k]").forEach((el) => {
      el.querySelector(".pc-chip")?.remove();
      const v = bets[el.dataset.k];
      if (v) { const s = document.createElement("span"); s.className = "pc-chip"; s.textContent = v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v; el.appendChild(s); }
    });
    $("pbBetTotal").textContent = fmt(total());
    $("pbBetChips").textContent = fmt(api.getChips());
    $("pbDeal").disabled = dealing || total() <= 0;
  }
  function buildChips() {
    const sel = $("pbChipSel");
    sel.innerHTML = `<span style="font-size:11px;font-weight:900;color:#fde68a;margin-right:2px;">칩 선택</span>` + CHIP_VALUES.map((v) => `<button type="button" class="pc-csel ${v === chipVal ? "on" : ""}" data-cv="${v}" style="background:${CHIP_COLORS[v]};">${v}</button>`).join("")
      + `<span style="font-size:10.5px;color:#a7f3d0;margin-left:4px;">클릭: 놓기 · 우클릭: 빼기</span>`;
    sel.querySelectorAll("[data-cv]").forEach((b) => b.addEventListener("click", () => {
      chipVal = Number(b.dataset.cv);
      sel.querySelectorAll(".pc-csel").forEach((x) => x.classList.toggle("on", x === b));
      snd.tone(660, 0.05);
    }));
  }
  function renderRoad() {
    const list = road.slice(0, 48).reverse();
    $("pbRoad").innerHTML = list.map((r) => { const c = ["P", "B", "T"][r] || "T"; return `<i class="${c}">${c === "P" ? "P" : c === "B" ? "B" : "T"}</i>`; }).join("");
    const n = [0, 0, 0]; road.slice(0, 48).forEach((r) => { if (n[r] != null) n[r]++; });
    $("pbCount").innerHTML = `<span style="color:#93c5fd;">플레이어 ${n[0]}</span><span style="color:#fca5a5;">뱅커 ${n[1]}</span><span style="color:#6ee7b7;">타이 ${n[2]}</span><span style="color:#cbd5e1;">최근 ${Math.min(48, road.length)}판</span>`;
  }
  function renderStats() {
    const row = (label, bet, won) => {
      const n = won - bet;
      return `<span class="pc-pill" style="font-size:11.5px;">${label} 배팅 ${fmt(bet)} · 당첨 ${fmt(won)} · <b style="color:${netColor(n)};">${signed(n)}칩</b> <small style="color:#94a3b8;">(${signed(n * CHIP_RATE)}골드)</small></span>`;
    };
    const st = $("pbStats");
    if (st) st.innerHTML = row("🃏 이번 입장", sess.bet, sess.won) + row("📅 오늘", hist.todayBet, hist.todayWon) + `<span class="pc-pill" style="font-size:11.5px;">🏆 최고 당첨 ${fmt(sess.best)}칩</span>`;
  }

  // ---------- 카드 연출 ----------
  function clearTable() {
    $("pbShow").classList.remove("idle");
    $("pbTCards").innerHTML = "";
    $("pbHandP").innerHTML = ""; $("pbHandB").innerHTML = "";
    $("pbScoreP").textContent = "-"; $("pbScoreB").textContent = "-";
    $("pbSideP").classList.remove("win"); $("pbSideB").classList.remove("win");
    document.querySelectorAll("#pbSpots .pb-spot.win").forEach((x) => x.classList.remove("win"));
  }
  async function dealOne(side, idx, card) {
    // 1) 슈에서 테이블 자리로 미끄러지는 작은 카드
    const t = document.createElement("div");
    t.className = "pb-tcard";
    t.style.left = `${SLOT.shoe[0]}%`; t.style.top = `${SLOT.shoe[1]}%`;
    t.style.transform = "translate(-50%,-50%) scaleY(0.5) rotate(-20deg)";
    $("pbTCards").appendChild(t);
    sfxDeal();
    await wait(30);
    const [x, y] = SLOT[side][idx];
    t.style.left = `${x}%`; t.style.top = `${y}%`;
    t.style.transform = `translate(-50%,-50%) scaleY(0.5) rotate(${idx === 2 ? 90 : 0}deg)`;
    // 2) 공개판에 큰 카드 (뒷면)
    const big = document.createElement("div");
    big.className = `pb-card${idx === 2 ? " side" : ""}`;
    big.innerHTML = `<div class="fr ${isRedSuit(card) ? "red" : ""}">${cardHtml(card)}</div><div class="bk"></div>`;
    $(side === "p" ? "pbHandP" : "pbHandB").appendChild(big);
    await wait(idx === 2 ? 700 : 420);
    // 3) 뒤집기 (세 번째 카드는 쪼며 천천히)
    if (idx === 2) { sfxSqueeze(); await wait(500); }
    big.classList.add("up");
    t.classList.add("face"); if (isRedSuit(card)) t.classList.add("red");
    t.dataset.r = RANKS[card % 13];
    sfxFlip();
    await wait(260);
  }
  const handTotal = (cards) => cards.reduce((s, c) => s + cardVal(c), 0) % 10;

  async function animateHand(data) {
    const P = data.player.map(Number), B = data.banker.map(Number);
    const msg = $("pbMsg");
    msg.textContent = "🃏 카드를 나눠 드립니다…";
    await dealOne("p", 0, P[0]); $("pbScoreP").textContent = handTotal([P[0]]);
    await dealOne("b", 0, B[0]); $("pbScoreB").textContent = handTotal([B[0]]);
    await dealOne("p", 1, P[1]); $("pbScoreP").textContent = handTotal(P.slice(0, 2));
    await dealOne("b", 1, B[1]); $("pbScoreB").textContent = handTotal(B.slice(0, 2));
    const p2 = handTotal(P.slice(0, 2)), b2 = handTotal(B.slice(0, 2));
    if (p2 >= 8 || b2 >= 8) {
      msg.textContent = `✨ 내추럴 ${Math.max(p2, b2)}!`;
      snd.say(`내추럴 ${Math.max(p2, b2)}`, true);
      await wait(900);
    } else {
      snd.say(`플레이어 ${p2}, 뱅커 ${b2}`, true);
      await wait(900);
    }
    if (P.length > 2) { msg.textContent = "👤 플레이어 세 번째 카드"; await wait(250); await dealOne("p", 2, P[2]); $("pbScoreP").textContent = handTotal(P); }
    if (B.length > 2) { msg.textContent = "🏦 뱅커 세 번째 카드"; await wait(250); await dealOne("b", 2, B[2]); $("pbScoreB").textContent = handTotal(B); }
    await wait(300);
  }

  async function deal() {
    if (dealing) return;
    const tot = total();
    if (tot <= 0) return notifyError?.("배팅 자리에 칩을 먼저 올리세요.");
    if (tot > api.getChips()) return notifyError?.("칩이 부족합니다.");
    const c = api.sb(); if (!c) return;
    dealing = true; renderBets();
    const { data, error } = await c.rpc("myworld_casino_baccarat", { p_bets: { ...bets } });
    if (error || !data?.ok) { dealing = false; renderBets(); return notifyError?.(api.rpcErr(error, data)); }
    lastBets = { ...bets };
    api.setChips(Math.max(0, api.getChips() - tot)); api.renderTop();
    const reopen = betEl.classList.contains("open");
    betEl.classList.remove("open"); // 카드가 잘 보이도록 배팅판을 잠시 내림
    clearTable();
    snd.say("베팅 마감합니다", true);
    await wait(700);
    await animateHand(data);
    // 결과
    const w = data.winner;
    const won = Number(data.payout || 0);
    api.setChips(Number(data.chips));
    road.unshift(w === "P" ? 0 : w === "B" ? 1 : 2); road = road.slice(0, 96);
    sess.hands += 1; sess.bet += tot; sess.won += won; sess.best = Math.max(sess.best, won);
    hist.todayBet += tot; hist.todayWon += won; hist.allBet += tot; hist.allWon += won; hist.allHands += 1;
    if (w !== "T") $(w === "P" ? "pbSideP" : "pbSideB").classList.add("win");
    else { $("pbSideP").classList.add("win"); $("pbSideB").classList.add("win"); }
    document.querySelectorAll("#pbSpots [data-k]").forEach((el) => {
      const k = el.dataset.k;
      if ((k === "p" && w === "P") || (k === "b" && w === "B") || (k === "t" && w === "T") || (k === "pp" && data.pPair) || (k === "bp" && data.bPair)) el.classList.add("win");
    });
    const wName = w === "P" ? "플레이어 승" : w === "B" ? "뱅커 승" : "타이";
    const wCol = w === "P" ? "#60a5fa" : w === "B" ? "#f87171" : "#34d399";
    const pairs = [data.pPair ? "P 페어" : "", data.bPair ? "B 페어" : ""].filter(Boolean).join(" · ");
    $("pbMsg").innerHTML = `<span style="color:${wCol};">${wName}</span> · ${data.pTotal} : ${data.bTotal}${pairs ? ` · 🎴 ${pairs}` : ""}`;
    const net = won - tot;
    const r = $("pbResult");
    r.innerHTML = `<div class="num" style="color:${wCol};font-size:clamp(28px,5vw,52px);">${wName}</div>
      <div style="font-size:15px;margin-top:4px;">👤 ${data.pTotal} : ${data.bTotal} 🏦${pairs ? ` · ${pairs}` : ""}</div>
      <div style="font-size:16px;margin-top:6px;color:${won > 0 ? "#fde047" : "#94a3b8"};">${won > 0 ? `🎉 받은 칩 ${fmt(won)}` : "꽝"} <span style="font-size:13px;color:#cbd5e1;">(배팅 ${fmt(tot)}칩)</span></div>
      <div style="font-size:15px;margin-top:4px;color:${netColor(net)};">이번 판 ${signed(net)}칩 · 이번 입장 ${signed(sess.won - sess.bet)}칩</div>`;
    r.style.top = "62%";
    r.classList.add("show");
    setTimeout(() => r.classList.remove("show"), 3200);
    snd.say(w === "T" ? "타이입니다" : w === "P" ? "플레이어 승리" : "뱅커 승리", true);
    if (net > 0) {
      snd.sfxCoins(Math.min(60, 12 + Math.round(won / Math.max(1, tot)) * 6), Math.min(2.2, 0.7 + won / Math.max(1, tot) * 0.12));
      [0, 1, 2, 3, 4].forEach((i) => setTimeout(() => snd.tone(660 + i * 130, 0.12, "triangle", 0.05), 300 + i * 90));
      if (won >= tot * 8) setTimeout(() => snd.say("대박! 축하합니다", true), 1500);
    } else if (net === 0) { snd.tone(440, 0.15, "triangle", 0.04); }
    else { snd.ping(140, 0.35, 0.06, "sawtooth", 0, 90); }
    bets = { p: 0, b: 0, t: 0, pp: 0, bp: 0 };
    dealing = false;
    api.renderTop(); renderBets(); renderRoad(); renderStats();
    if (reopen) setTimeout(() => { if (api.isActive() && !dealing && api.room() === "baccarat") betEl.classList.add("open"); }, 3300);
  }

  // ---------- 이벤트 ----------
  const openBet = () => { renderBets(); renderRoad(); renderStats(); betEl.classList.add("open"); };
  $("pbTable").addEventListener("click", openBet);
  $("pbExit").addEventListener("click", () => api.onExit());
  $("pbVault").addEventListener("click", () => api.onVault?.());
  $("pbBetClose").addEventListener("click", () => betEl.classList.remove("open"));
  document.querySelectorAll("#pbSpots [data-k]").forEach((el) => {
    el.addEventListener("click", () => addBet(el.dataset.k, 1));
    el.addEventListener("contextmenu", (e) => { e.preventDefault(); addBet(el.dataset.k, -1); });
  });
  $("pbClear").addEventListener("click", () => { if (!dealing) { bets = { p: 0, b: 0, t: 0, pp: 0, bp: 0 }; renderBets(); } });
  $("pbRebet").addEventListener("click", () => {
    if (dealing || !lastBets) return;
    const t = Object.values(lastBets).reduce((a, b) => a + b, 0);
    if (t > api.getChips()) return notifyError?.("칩이 부족해 이전 배팅을 다시 걸 수 없습니다.");
    bets = { ...lastBets }; renderBets();
  });
  $("pbDouble").addEventListener("click", () => {
    if (dealing) return;
    if (total() * 2 > Math.min(api.getChips(), MAX_BET)) return notifyError?.("칩이 부족합니다.");
    for (const k of Object.keys(bets)) bets[k] *= 2;
    renderBets();
  });
  $("pbDeal").addEventListener("click", deal);
  buildChips();

  return {
    openBet,
    hideBet: () => betEl.classList.remove("open"),
    isBetOpen: () => betEl.classList.contains("open"),
    isBusy: () => dealing,
    refresh: () => { renderBets(); renderRoad(); renderStats(); },
    setRoad: (arr) => { road = Array.isArray(arr) ? arr.map(Number) : []; renderRoad(); },
    setHist: (h) => { hist = { ...hist, ...h }; renderStats(); },
    resetSess: () => { sess = { hands: 0, bet: 0, won: 0, best: 0 }; renderStats(); },
    getSess: () => ({ ...sess }),
    getHist: () => ({ ...hist })
  };
}
