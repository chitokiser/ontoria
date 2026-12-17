// 🏴‍☠️ 해골섬 해적놀이터 (v0.515)
//  - 입장: 해골섬 해골 아래 검은 동굴 입구(지도 표식) 클릭 → 220m 이내면 놀이터 방 입장
//  - 환전 NPC: 골드 → 칩 구매 / 칩 → 골드 환전 (1칩 = 10,000골드 · v0.539, 수수료 없음)
//  - 3D 룰렛 테이블(Roulette Table by Dudzy · CC-BY-4.0): 휠 회전 + 공이 서버 결과 칸에 정확히 안착
//  - 칩 잔액·결과·지급은 서버(myworld_casino_*)가 결정 — 브라우저는 연출만 담당

import { createBaccaratRoom } from "./pirate-baccarat.js?v=0.540";
import { createBoardRoom } from "./pirate-board.js?v=0.541";
import { createBilliardsRoom } from "./pirate-billiards.js?v=0.540";
import { initCasinoZoom } from "./casino-zoom.js?v=0.540";
import { initPirateVault } from "./pirate-vault.js?v=0.531";

const IMG_ROOT = "../assets/images/worldmap/casino/";
const ROULETTE_GLB = "/assets/models/myworld/roulette_table/roulette.glb?v=0.515";
const DRACO_DECODER_URL = "https://www.gstatic.com/draco/versioned/decoders/1.5.7/";
const CHIP_RATE = 10000; // 1칩 = 10,000골드 (v0.539, 서버 myworld_casino_* 와 같아야 함)
const MAX_BET = 1000;     // 룰렛·바카라 한 판 최대 1,000칩 = 1천만 골드
const ENTRY_FEE_STONES = 50; // 💎 입장료 (애꾸눈 환전상에게 지불)
// 휠 텍스처의 칸 순서(위에서 볼 때 시계 방향) — 유럽식
const WHEEL_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const POCKET0_DEG = -19.5;          // 0번 칸 중심: -Z(화면 위)에서 시계 방향 각도
const POCKET_STEP = 360 / 37;
const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const CHIP_VALUES = [1, 5, 10, 50, 100, 500];
const BET_LABEL = { red: "빨강", black: "검정", odd: "홀수", even: "짝수", low: "1-18", high: "19-36", d1: "1st 12", d2: "2nd 12", d3: "3rd 12", c1: "2to1", c2: "2to1", c3: "2to1" };

function fmt(n) { return Math.round(Number(n) || 0).toLocaleString(); }
function colorOf(n) { return n === 0 ? "green" : REDS.has(n) ? "red" : "black"; }

let styleDone = false;
function injectStyle() {
  if (styleDone) return;
  styleDone = true;
  const css = document.createElement("style");
  css.textContent = `
  #pcStage { position: fixed; inset: 0; z-index: 9500; background: #050302; display: none; font-family: 'Noto Sans KR', sans-serif; color: #f8fafc; }
  #pcStage.open { display: block; }
  #pcRoom { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(100vw, calc(100vh * 16 / 9)); aspect-ratio: 16 / 9; overflow: hidden; }
  #pcRoom2 { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(100vw, calc(100vh * 16 / 9)); aspect-ratio: 16 / 9; overflow: hidden; display: none; }
  #pcRoom3 { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(100vw, calc(100vh * 16 / 9)); aspect-ratio: 16 / 9; overflow: hidden; display: none; }
  #pcStage.room-baccarat #pcRoom, #pcStage.room-board #pcRoom { display: none; }
  #pcStage.room-baccarat #pcRoom2 { display: block; }
  #pcStage.room-board #pcRoom3 { display: block; }
  #pcRoom3 .pc-bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; filter: saturate(1.05) brightness(0.92); }
  #pcRoom3 .pc-vignette { position: absolute; inset: 0; pointer-events: none; background: radial-gradient(ellipse at 50% 60%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.55) 100%); }
  #pcRoom3 .pc-tag { position: absolute; transform: translate(-50%, -100%); padding: 3px 10px; border-radius: 999px; font-weight: 900; font-size: clamp(10px, 1.1vw, 13px); white-space: nowrap; background: rgba(20,12,4,0.82); border: 1px solid rgba(250,204,21,0.7); color: #fde68a; pointer-events: none; text-shadow: 0 1px 2px #000; }
  #pcRoom2 .pc-bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; filter: saturate(1.05) brightness(0.92); }
  #pcRoom2 .pc-vignette { position: absolute; inset: 0; pointer-events: none; background: radial-gradient(ellipse at 50% 60%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.55) 100%); }
  #pcRoom2 .pc-tag { position: absolute; transform: translate(-50%, -100%); padding: 3px 10px; border-radius: 999px; font-weight: 900; font-size: clamp(10px, 1.1vw, 13px); white-space: nowrap; background: rgba(20,12,4,0.82); border: 1px solid rgba(250,204,21,0.7); color: #fde68a; pointer-events: none; text-shadow: 0 1px 2px #000; }
  /* 🚪 방 사이 출구 (아치 입구 클릭 영역) */
  .pc-exit { position: absolute; z-index: 1; cursor: pointer; border-radius: 46% 46% 10% 10%; background: radial-gradient(ellipse at 50% 60%, rgba(250,204,21,0.10), rgba(250,204,21,0) 70%); transition: background .2s, box-shadow .2s; animation: pcExitGlow 2.6s ease-in-out infinite; }
  .pc-exit:hover { background: radial-gradient(ellipse at 50% 60%, rgba(250,204,21,0.32), rgba(250,204,21,0) 72%); box-shadow: inset 0 0 0 2px rgba(253,224,71,0.55); }
  @keyframes pcExitGlow { 0%,100% { opacity: 0.55; } 50% { opacity: 1; } }
  #pcFade { position: absolute; inset: 0; z-index: 8; background: #000; opacity: 0; pointer-events: none; transition: opacity .45s ease; }
  #pcFade.on { opacity: 1; pointer-events: auto; }
  #pcRoom .pc-bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; filter: saturate(1.05) brightness(0.92); }
  #pcRoom .pc-vignette { position: absolute; inset: 0; pointer-events: none; background: radial-gradient(ellipse at 50% 60%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.55) 100%); }
  /* 🪙 환전소: 배경 칠판 오른쪽 철창 부스(안에 환전상) 클릭 영역 */
  #pcRoom .pc-booth { position: absolute; left: 62.6%; top: 30.6%; width: 15.8%; height: 25.2%; cursor: pointer; z-index: 1; border-radius: 8px;
    background: radial-gradient(ellipse at 50% 45%, rgba(250,204,21,0.14), rgba(250,204,21,0) 65%); animation: pcExitGlow 2.6s ease-in-out infinite; transition: box-shadow .2s, background .2s; }
  #pcRoom .pc-booth:hover { background: radial-gradient(ellipse at 50% 45%, rgba(250,204,21,0.34), rgba(250,204,21,0) 70%); box-shadow: inset 0 0 0 2px rgba(253,224,71,0.6), 0 0 18px rgba(250,204,21,0.35); }
  @keyframes pcBreath { 0%,100% { transform: scaleY(1); } 50% { transform: scaleY(1.012); } }
  #pcRoom .pc-tag { position: absolute; transform: translate(-50%, -100%); padding: 3px 10px; border-radius: 999px; font-weight: 900; font-size: clamp(10px, 1.1vw, 13px); white-space: nowrap; background: rgba(20,12,4,0.82); border: 1px solid rgba(250,204,21,0.7); color: #fde68a; pointer-events: none; text-shadow: 0 1px 2px #000; }
  /* 🎩 딜러: 배경과 3D 테이블 사이 층 — 허리 아래는 테이블 몸체에 가려짐 (원근 비율: 앞쪽 환전상 대비 약 0.8배) */
  #pcRoom .pc-dealer { position: absolute; left: 46.5%; top: 50.9%; height: 16%; /* v0.540: 룰렛 테이블과 비례 맞춤 (21.6%→16%, 발 위치 66.9% 유지) */ transform: translateX(-50%); transform-origin: 50% 100%; filter: brightness(0.86) saturate(0.95) drop-shadow(0 6px 10px rgba(0,0,0,0.6)); pointer-events: none; animation: pcDealerIdle 5s ease-in-out infinite; }
  #pcRoom .pc-dealer.spin { animation: pcDealerSpin 1.3s ease-in-out 1; }
  @keyframes pcDealerIdle { 0%,100% { transform: translateX(-50%) rotate(0deg) scaleY(1); } 50% { transform: translateX(-50%) rotate(-0.6deg) scaleY(1.008); } }
  @keyframes pcDealerSpin { 0% { transform: translateX(-50%) rotate(0deg); } 35% { transform: translateX(-52%) rotate(-3.5deg) translateY(2%); } 100% { transform: translateX(-50%) rotate(0deg); } }
  #pcTable { position: absolute; left: 22%; top: 47%; width: 56%; height: 46%; cursor: pointer; }
  #pcTop { position: absolute; left: 0; right: 0; top: 0; display: flex; gap: 8px; align-items: center; padding: 8px 10px; background: linear-gradient(180deg, rgba(10,6,2,0.85), rgba(10,6,2,0)); z-index: 3; flex-wrap: wrap; }
  #pcTop .pc-title { font-weight: 900; color: #fde68a; font-size: clamp(12px, 1.4vw, 17px); margin-right: auto; text-shadow: 0 2px 4px #000; }
  .pc-pill { padding: 5px 10px; border-radius: 999px; background: rgba(15,23,42,0.85); border: 1px solid rgba(250,204,21,0.45); font-weight: 900; font-size: 12px; white-space: nowrap; }
  .pc-btn { min-height: 38px; padding: 0 12px; border-radius: 10px; border: 1px solid rgba(250,204,21,0.6); background: linear-gradient(135deg, #78350f, #b45309); color: #fff7ed; font-weight: 900; cursor: pointer; font-size: 13px; }
  .pc-btn.gray { background: rgba(30,41,59,0.9); border-color: #475569; color: #e2e8f0; }
  .pc-btn.green { background: linear-gradient(135deg, #065f46, #10b981); border-color: #34d399; }
  .pc-btn:disabled { opacity: 0.45; cursor: default; }
  .pc-modal { position: absolute; inset: 0; z-index: 5; display: none; align-items: center; justify-content: center; background: rgba(0,0,0,0.55); }
  .pc-modal.open { display: flex; }
  .pc-card { width: min(420px, 94vw); max-height: 92vh; overflow: auto; background: linear-gradient(160deg, #1c1208, #0b0f1a); border: 1px solid rgba(250,204,21,0.55); border-radius: 16px; padding: 14px; box-shadow: 0 0 40px rgba(0,0,0,0.7); }
  .pc-card h3 { margin: 0 0 6px; color: #fde68a; font-size: 17px; }
  .pc-row { display: flex; gap: 6px; flex-wrap: wrap; margin: 6px 0; }
  .pc-input { flex: 1; min-width: 90px; min-height: 38px; border-radius: 10px; border: 1px solid #475569; background: #0f172a; color: #fff; padding: 0 10px; font-weight: 800; }
  #pcBet { position: fixed; left: 50%; bottom: 0; transform: translateX(-50%); width: min(980px, 100vw); z-index: 9600; display: none; background: linear-gradient(180deg, rgba(6,40,22,0.96), rgba(3,20,12,0.98)); border: 1px solid rgba(250,204,21,0.55); border-bottom: none; border-radius: 16px 16px 0 0; padding: 8px 8px 10px; box-shadow: 0 -10px 30px rgba(0,0,0,0.6); }
  #pcBet.open { display: block; }
  .pc-board { display: grid; grid-template-columns: 1.1fr repeat(12, 1fr) 1.2fr; grid-template-rows: repeat(3, minmax(30px, 5.2vh)) minmax(28px, 4.6vh) minmax(28px, 4.6vh); gap: 3px; user-select: none; }
  .pc-cell { position: relative; display: flex; align-items: center; justify-content: center; border-radius: 6px; font-weight: 900; font-size: clamp(11px, 1.5vw, 15px); cursor: pointer; border: 1px solid rgba(255,255,255,0.22); color: #fff; text-shadow: 0 1px 2px #000; }
  .pc-cell.red { background: #b91c1c; } .pc-cell.black { background: #111827; } .pc-cell.green { background: #047857; }
  .pc-cell.out { background: rgba(6,78,59,0.9); font-size: clamp(10px, 1.25vw, 13px); }
  .pc-cell:hover { outline: 2px solid #fde68a; }
  .pc-cell.win { box-shadow: 0 0 0 3px #fde047, 0 0 18px #fde047; z-index: 2; }
  .pc-chip { position: absolute; right: -4px; top: -6px; min-width: 22px; height: 22px; padding: 0 4px; border-radius: 999px; background: radial-gradient(circle at 35% 30%, #fde68a, #b45309); border: 2px dashed #fff7ed; color: #1c1917; font-size: 10px; font-weight: 900; display: flex; align-items: center; justify-content: center; text-shadow: none; z-index: 3; }
  .pc-chips-sel { display: flex; gap: 5px; align-items: center; flex-wrap: wrap; }
  .pc-csel { width: 40px; height: 40px; border-radius: 999px; border: 3px dashed rgba(255,255,255,0.85); font-weight: 900; font-size: 12px; cursor: pointer; color: #fff; text-shadow: 0 1px 2px #000; }
  .pc-csel.on { box-shadow: 0 0 0 3px #fde047, 0 0 14px #fde047; transform: translateY(-2px); }
  .pc-hist { display: flex; gap: 3px; flex-wrap: wrap; }
  .pc-hist b { min-width: 24px; height: 24px; border-radius: 6px; display: inline-flex; align-items: center; justify-content: center; font-size: 11px; }
  .pc-result { position: absolute; left: 50%; top: 30%; transform: translate(-50%, -50%) scale(0.6); opacity: 0; z-index: 4; padding: 14px 26px; border-radius: 18px; font-weight: 900; text-align: center; background: rgba(10,6,2,0.85); border: 2px solid #fde047; box-shadow: 0 0 40px rgba(250,204,21,0.5); transition: transform .35s cubic-bezier(.2,1.4,.4,1), opacity .25s; pointer-events: none; }
  .pc-result.show { transform: translate(-50%, -50%) scale(1); opacity: 1; }
  .pc-result .num { font-size: clamp(34px, 6vw, 64px); line-height: 1; }
  #pcGate { position: fixed; inset: 0; z-index: 9700; display: none; align-items: center; justify-content: center; background: rgba(0,0,0,0.55); font-family: 'Noto Sans KR', sans-serif; color: #f8fafc; }
  #pcGate.open { display: flex; }
  .pc-gate-card { display: flex; gap: 12px; align-items: flex-end; width: min(460px, 94vw); background: linear-gradient(160deg, #1c1208, #0b0f1a); border: 1px solid rgba(250,204,21,0.6); border-radius: 16px; padding: 12px 14px 14px; box-shadow: 0 0 40px rgba(0,0,0,0.7); }
  .pc-gate-card img { height: 190px; flex: none; filter: drop-shadow(0 6px 10px rgba(0,0,0,0.7)); margin-bottom: -4px; }
  .pc-gate-card h3 { margin: 0 0 6px; color: #fde68a; font-size: 16px; }
  .pc-gate-say { font-size: 12.5px; line-height: 1.6; color: #e2e8f0; }
  .pc-gate-bal { margin-top: 8px; font-size: 12px; font-weight: 900; color: #67e8f9; }
  @media (max-width: 420px) { .pc-gate-card img { height: 130px; } }
  @media (max-width: 640px) { .pc-board { grid-template-rows: repeat(3, 34px) 30px 30px; } .pc-cell { font-size: 11px; } .pc-csel { width: 34px; height: 34px; font-size: 11px; } }
  `;
  document.head.appendChild(css);
}

export function initPirateCasino(ctx) {
  const { state, map, L, showBanner, notifyError, SFX, playTone } = ctx;
  const sb = () => ctx.getSupabase?.();
  let active = false;
  let chips = 0;
  let recent = [];
  let bets = new Map();      // "n:17" | "red" ... -> chips
  let lastBets = null;
  let chipVal = 10;
  let spinning = false;
  let room = "roulette";     // "roulette" | "baccarat"
  let bac = null;            // 바카라방 (pirate-baccarat.js)
  let brd = null;            // 보드게임방 (pirate-board.js)
  let bil = null;            // 해적 당구장 (pirate-billiards.js · v0.539)
  let switching = false;
  // 손익 통계 (칩 단위) — 이번 입장 / 오늘 / 누적
  let sess = { spins: 0, bet: 0, won: 0, best: 0 };
  let hist = { todayBet: 0, todayWon: 0, allBet: 0, allWon: 0, allSpins: 0 };
  // 3D
  let THREE = null, renderer = null, scene = null, camera = null, wheel = null, ball = null, rafId = 0, three3dReady = false;
  let wheelRot = 0;          // 라디안 (휠 로컬 z = 월드 y 회전)
  let ballLocalDeg = null;   // 휠 기준 공 각도(시계 방향, 도) — 안착 후
  let spinAnim = null;       // { t0, T, phi0, wTot, lamF, B, res, resolve }
  let lastTs = 0;

  injectStyle();
  // 🏦 환전상 금고 예치 (원금×2 · 365일 분할 지급 · v0.531)
  const vault = initPirateVault(ctx);

  // ---------- DOM ----------
  const stage = document.createElement("div");
  stage.id = "pcStage";
  stage.innerHTML = `
    <div id="pcRoom">
      <img class="pc-bg" src="${IMG_ROOT}casino_bg.webp?v=0.515" alt="" draggable="false" />
      <img class="pc-dealer" id="pcDealer" src="${IMG_ROOT}casino_dealer.webp?v=0.519" alt="딜러 루비" draggable="false" />
      <div class="pc-exit" id="pcToBac" style="left:33.4%;top:19%;width:10.2%;height:23.5%;" title="해적 깃발 아래 출구 → 바카라방"></div>
      <canvas id="pcTable" title="룰렛 테이블 (클릭해서 배팅)"></canvas>
      <div class="pc-booth" id="pcNpc" title="환전소 (칩 구매·환전)"></div>
      <div class="pc-tag" style="left:70.5%;top:30.5%;">🪙 환전소 · 칩 구매/환전 (클릭)</div>
      <div class="pc-tag" style="left:37%;top:63%;">🎡 해적 룰렛 (클릭)</div>
      <div class="pc-tag" style="left:38.5%;top:26%;">🚪 바카라방 (클릭)</div>
      <div class="pc-tag" style="left:46.5%;top:51.2%;font-size:clamp(9px,0.95vw,12px);">🎩 딜러 루비</div>
      <div class="pc-vignette"></div>
      <div class="pc-result" id="pcResult"></div>
    </div>
    <div id="pcRoom2"></div>
    <div id="pcRoom3"></div>
    <div id="pcRoom4"></div>
    <div id="pcFade"></div>
    <div id="pcTop">
      <span class="pc-title" id="pcTitle">🏴‍☠️ 해적놀이터 · 망자의 금고</span>
      <span class="pc-pill">🪙 칩 <b id="pcChips">0</b></span>
      <span class="pc-pill">💰 골드 <b id="pcGold">0</b></span>
      <span class="pc-pill" id="pcNetPill" title="이번 입장 손익">📊 이번 입장 <b id="pcNet">0</b></span>
      <button class="pc-btn gray" id="pcMute" type="button" title="소리 켜기/끄기">🔊</button>
      <button class="pc-btn" id="pcOpenEx" type="button">🪙 환전</button>
      <button class="pc-btn green" id="pcOpenBet" type="button">🎡 룰렛</button>
      <button class="pc-btn gray" id="pcSwitch" type="button">🃏 바카라방</button>
      <button class="pc-btn gray" id="pcExit" type="button">🚪 나가기</button>
    </div>
    <div class="pc-modal" id="pcEx">
      <div class="pc-card">
        <h3>🪙 환전소 · 애꾸눈 바르톨로</h3>
        <div style="font-size:11px;color:#a7f3d0;margin-bottom:4px;">🎡 룰렛방 · 🃏 바카라방 모두 같은 칩을 사용합니다.</div>
        <div style="font-size:12px;color:#cbd5e1;line-height:1.6;">(철창 너머에서) "골드를 칩으로 바꿔 주지. <b>1칩 = ${fmt(CHIP_RATE)}골드</b>, 수수료는 없어. 남은 칩은 언제든 다시 골드로 바꿔 가라고."</div>
        <div class="pc-row" style="justify-content:space-between;margin-top:8px;"><span class="pc-pill">💰 골드 <b id="pcExGold">0</b></span><span class="pc-pill">🪙 칩 <b id="pcExChips">0</b></span></div>
        <div style="font-weight:900;color:#fde68a;margin-top:10px;">칩 구매</div>
        <div class="pc-row">${[1, 5, 10, 50, 100, 500].map((n) => `<button class="pc-btn gray" type="button" data-buy="${n}">${fmt(n)}칩</button>`).join("")}</div>
        <div class="pc-row"><input class="pc-input" id="pcBuyN" type="number" min="1" max="10000" placeholder="칩 개수 (최대 10,000)" /><button class="pc-btn" id="pcBuyBtn" type="button">구매</button></div>
        <div style="font-size:11px;color:#94a3b8;" id="pcBuyCost">구매 비용: 0골드</div>
        <div style="font-weight:900;color:#fde68a;margin-top:12px;">칩 → 골드 환전</div>
        <div class="pc-row"><input class="pc-input" id="pcCashN" type="number" min="1" placeholder="칩 개수" /><button class="pc-btn" id="pcCashBtn" type="button">환전</button><button class="pc-btn green" id="pcCashAll" type="button">전부 환전</button></div>
        <div class="pc-row" style="margin-top:10px;"><button class="pc-btn green" id="pcOpenVault" type="button" style="flex:1;">🏦 망자의 금고 · 골드 예치 (원금×2를 365일 매일 지급)</button></div>
        <div id="pcExStats" style="margin-top:10px;font-size:12px;line-height:1.7;background:rgba(15,23,42,0.6);border-radius:10px;padding:8px 10px;"></div>
        <div class="pc-row" style="justify-content:flex-end;"><button class="pc-btn gray" id="pcExClose" type="button">닫기</button></div>
      </div>
    </div>
  `;
  document.body.appendChild(stage);
  // 🔍 방 확대/이동 (모바일 핀치 · 휠 · ＋－⤢ 버튼) (v0.537)
  let zoomFactor = 1;
  const roomZoom = initCasinoZoom(stage, {
    getRoomEl: () => document.getElementById(stage.classList.contains("room-baccarat") ? "pcRoom2" : stage.classList.contains("room-board") ? "pcRoom3" : stage.classList.contains("room-billiards") ? "pcRoom4" : "pcRoom"),
    onZoomChange: (z) => { zoomFactor = z; if (active && room === "roulette") resize(); }
  });

  // ---------- 🚪 입구 문지기: 애꾸눈 환전상 (입장료 💎50) ----------
  const gate = document.createElement("div");
  gate.id = "pcGate";
  gate.innerHTML = `
    <div class="pc-gate-card">
      <img src="${IMG_ROOT}casino_npc.webp?v=0.515" alt="애꾸눈 바르톨로" draggable="false" />
      <div class="pc-gate-body">
        <h3>🏴‍☠️ 애꾸눈 바르톨로</h3>
        <div class="pc-gate-say">"흐흐… 망자의 금고에 들어가려면 <b>통행료 💎 마정석 ${ENTRY_FEE_STONES}개</b>를 내야지. 안에선 룰렛이든 바카라든 마음껏 즐기라고."</div>
        <div class="pc-gate-bal">보유 💎 <b id="pcGateStones">0</b>개</div>
        <div class="pc-row" style="margin-top:10px;">
          <button class="pc-btn" id="pcGatePay" type="button">💎 ${ENTRY_FEE_STONES}개 내고 입장</button>
          <button class="pc-btn gray" id="pcGateNo" type="button">그만두기</button>
        </div>
        <div class="pc-row">
          <button class="pc-btn green" id="pcGateVault" type="button">🏦 금고에 골드 맡기기 (원금×2 · 365일 · 통행료 없음)</button>
        </div>
        <div style="font-size:10.5px;color:#94a3b8;margin-top:6px;">※ 입장할 때마다 통행료가 듭니다. 안에서 룰렛방 ↔ 바카라방 이동은 무료.</div>
      </div>
    </div>`;
  document.body.appendChild(gate);

  const betEl = document.createElement("div");
  betEl.id = "pcBet";
  betEl.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;flex-wrap:wrap;">
      <div class="pc-chips-sel" id="pcChipSel"></div>
      <div class="pc-hist" id="pcHist"></div>
    </div>
    <div class="pc-board" id="pcBoard"></div>
    <div id="pcStats" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;font-size:11.5px;"></div>
    <div style="display:flex;gap:6px;align-items:center;margin-top:7px;flex-wrap:wrap;">
      <span class="pc-pill">총 배팅 🪙 <b id="pcBetTotal">0</b></span>
      <span class="pc-pill">보유 🪙 <b id="pcBetChips">0</b></span>
      <span style="margin-left:auto;"></span>
      <button class="pc-btn gray" id="pcClear" type="button">지우기</button>
      <button class="pc-btn gray" id="pcRebet" type="button">이전 배팅</button>
      <button class="pc-btn gray" id="pcDouble" type="button">2배</button>
      <button class="pc-btn green" id="pcSpin" type="button" style="min-width:110px;">🎡 스핀!</button>
      <button class="pc-btn gray" id="pcBetClose" type="button">▼</button>
    </div>
  `;
  document.body.appendChild(betEl);

  const $ = (id) => document.getElementById(id);

  // ---------- 배팅판 ----------
  function buildBoard() {
    const bd = $("pcBoard");
    let html = `<div class="pc-cell green" data-bet="n:0" style="grid-column:1;grid-row:1 / span 3;">0</div>`;
    for (let col = 0; col < 12; col++) {
      for (let row = 0; row < 3; row++) {
        const n = col * 3 + (3 - row);
        html += `<div class="pc-cell ${colorOf(n)}" data-bet="n:${n}" style="grid-column:${col + 2};grid-row:${row + 1};">${n}</div>`;
      }
    }
    html += `<div class="pc-cell out" data-bet="c3" style="grid-column:14;grid-row:1;">2to1</div>`;
    html += `<div class="pc-cell out" data-bet="c2" style="grid-column:14;grid-row:2;">2to1</div>`;
    html += `<div class="pc-cell out" data-bet="c1" style="grid-column:14;grid-row:3;">2to1</div>`;
    html += `<div class="pc-cell out" data-bet="d1" style="grid-column:2 / span 4;grid-row:4;">1st 12</div>`;
    html += `<div class="pc-cell out" data-bet="d2" style="grid-column:6 / span 4;grid-row:4;">2nd 12</div>`;
    html += `<div class="pc-cell out" data-bet="d3" style="grid-column:10 / span 4;grid-row:4;">3rd 12</div>`;
    const evens = [["low", "1-18"], ["even", "짝수"], ["red", "🔴 빨강"], ["black", "⚫ 검정"], ["odd", "홀수"], ["high", "19-36"]];
    evens.forEach(([k, t], i) => { html += `<div class="pc-cell out" data-bet="${k}" style="grid-column:${2 + i * 2} / span 2;grid-row:5;">${t}</div>`; });
    bd.innerHTML = html;
    bd.querySelectorAll("[data-bet]").forEach((c) => {
      c.addEventListener("click", () => addBet(c.dataset.bet, 1));
      c.addEventListener("contextmenu", (e) => { e.preventDefault(); addBet(c.dataset.bet, -1); });
    });
    const sel = $("pcChipSel");
    const chipColors = { 1: "#64748b", 5: "#dc2626", 10: "#2563eb", 50: "#16a34a", 100: "#111827", 500: "#7c3aed" };
    sel.innerHTML = `<span style="font-size:11px;font-weight:900;color:#fde68a;margin-right:2px;">칩 선택</span>` + CHIP_VALUES.map((v) => `<button type="button" class="pc-csel ${v === chipVal ? "on" : ""}" data-cv="${v}" style="background:${chipColors[v]};">${v}</button>`).join("")
      + `<span style="font-size:10.5px;color:#a7f3d0;margin-left:4px;">클릭: 놓기 · 우클릭: 빼기</span>`;
    sel.querySelectorAll("[data-cv]").forEach((b) => b.addEventListener("click", () => {
      chipVal = Number(b.dataset.cv);
      sel.querySelectorAll(".pc-csel").forEach((x) => x.classList.toggle("on", x === b));
      tone(660, 0.05);
    }));
  }
  function totalBet() { let s = 0; for (const v of bets.values()) s += v; return s; }
  function addBet(key, dir) {
    if (spinning) return;
    const cur = bets.get(key) || 0;
    let next = dir > 0 ? cur + chipVal : Math.max(0, cur - chipVal);
    if (dir > 0 && totalBet() - cur + next > Math.min(chips, MAX_BET)) {
      return notifyError?.(chips <= 0 ? "칩이 없습니다! 환전상에게서 칩을 먼저 구매하세요." : `보유 칩(${fmt(chips)})보다 많이 걸 수 없습니다.`);
    }
    if (next > 0) bets.set(key, next); else bets.delete(key);
    sfxChip(dir < 0);
    renderBets();
  }
  function renderBets() {
    document.querySelectorAll("#pcBoard [data-bet]").forEach((c) => {
      c.querySelector(".pc-chip")?.remove();
      const v = bets.get(c.dataset.bet);
      if (v) { const s = document.createElement("span"); s.className = "pc-chip"; s.textContent = v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v; c.appendChild(s); }
    });
    $("pcBetTotal").textContent = fmt(totalBet());
    $("pcBetChips").textContent = fmt(chips);
    $("pcSpin").disabled = spinning || totalBet() <= 0;
  }
  function renderHist() {
    $("pcHist").innerHTML = recent.slice(0, 12).map((n) => `<b style="background:${n === 0 ? "#047857" : REDS.has(n) ? "#b91c1c" : "#111827"};border:1px solid rgba(255,255,255,0.25);">${n}</b>`).join("");
  }
  const signed = (n) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${fmt(Math.abs(n))}`;
  const netColor = (n) => (n > 0 ? "#4ade80" : n < 0 ? "#f87171" : "#e2e8f0");
  function renderStats() {
    const sNet = sess.won - sess.bet, tNet = hist.todayWon - hist.todayBet, aNet = hist.allWon - hist.allBet;
    const net = $("pcNet");
    const bs = bac?.getSess() || { bet: 0, won: 0 };
    const gs = brd?.getSess() || { bet: 0, won: 0 };
    const ls = bil?.getSess() || { bet: 0, won: 0 };
    const allNet = sNet + bs.won - bs.bet + gs.won - gs.bet + ls.won - ls.bet; // 룰렛 + 바카라 + 보드게임 + 당구 합산
    if (net) { net.textContent = `${signed(allNet)}칩`; net.style.color = netColor(allNet); }
    const row = (label, bet, won) => {
      const n = won - bet;
      return `<span class="pc-pill" style="font-size:11.5px;">${label} 배팅 ${fmt(bet)} · 당첨 ${fmt(won)} · <b style="color:${netColor(n)};">${signed(n)}칩</b> <small style="color:#94a3b8;">(${signed(n * CHIP_RATE)}골드)</small></span>`;
    };
    const st = $("pcStats");
    if (st) st.innerHTML = row("🎲 이번 입장", sess.bet, sess.won) + row("📅 오늘", hist.todayBet, hist.todayWon) + `<span class="pc-pill" style="font-size:11.5px;">🏆 최고 당첨 ${fmt(sess.best)}칩</span>`;
    const ex = $("pcExStats");
    if (ex) ex.innerHTML = `<b style="color:#fde68a;">🎡 나의 룰렛 손익</b><br/>
      이번 입장: ${sess.spins}판 · 배팅 ${fmt(sess.bet)} · 당첨 ${fmt(sess.won)} → <b style="color:${netColor(sNet)};">${signed(sNet)}칩 (${signed(sNet * CHIP_RATE)}골드)</b><br/>
      오늘: 배팅 ${fmt(hist.todayBet)} · 당첨 ${fmt(hist.todayWon)} → <b style="color:${netColor(tNet)};">${signed(tNet)}칩 (${signed(tNet * CHIP_RATE)}골드)</b><br/>
      누적(${fmt(hist.allSpins)}판): 배팅 ${fmt(hist.allBet)} · 당첨 ${fmt(hist.allWon)} → <b style="color:${netColor(aNet)};">${signed(aNet)}칩 (${signed(aNet * CHIP_RATE)}골드)</b>`
      + (bac ? (() => {
        const bs = bac.getSess(), bh = bac.getHist();
        const n1 = bs.won - bs.bet, n2 = bh.todayWon - bh.todayBet, n3 = bh.allWon - bh.allBet;
        return `<br/><b style="color:#fde68a;">🃏 나의 바카라 손익</b><br/>
      이번 입장: ${bs.hands}판 → <b style="color:${netColor(n1)};">${signed(n1)}칩</b> · 오늘 → <b style="color:${netColor(n2)};">${signed(n2)}칩</b> · 누적(${fmt(bh.allHands)}판) → <b style="color:${netColor(n3)};">${signed(n3)}칩 (${signed(n3 * CHIP_RATE)}골드)</b>`;
      })() : "");
  }
  async function loadHistoryStats() {
    const c = sb(); if (!c || !state.authenticated) return;
    try {
      let q = c.from("myworld_casino_spins").select("total_bet,payout,created_at,game").order("created_at", { ascending: false }).limit(5000);
      if (state.userId) q = q.eq("user_id", state.userId);
      const { data, error } = await q;
      if (error || !Array.isArray(data)) return;
      const day = (d) => new Date(new Date(d).getTime() + 7 * 3600 * 1000).toISOString().slice(0, 10); // 서버 기준 UTC+7
      const today = day(Date.now());
      hist = { todayBet: 0, todayWon: 0, allBet: 0, allWon: 0, allSpins: 0 };
      const bh = { todayBet: 0, todayWon: 0, allBet: 0, allWon: 0, allHands: 0 };
      for (const r of data) {
        const b = Number(r.total_bet || 0), w = Number(r.payout || 0);
        const h = r.game === "baccarat" ? bh : hist;
        if (r.game === "baccarat") bh.allHands += 1; else hist.allSpins += 1;
        h.allBet += b; h.allWon += w;
        if (day(r.created_at) === today) { h.todayBet += b; h.todayWon += w; }
      }
      bac?.setHist(bh);
      renderStats();
    } catch (_) {}
  }
  function renderTop() {
    renderStats();
    $("pcChips").textContent = fmt(chips);
    $("pcGold").textContent = fmt(state.gpBalance);
    $("pcExGold").textContent = fmt(state.gpBalance);
    $("pcExChips").textContent = fmt(chips);
    $("pcBetChips").textContent = fmt(chips);
    bac?.refresh();
    brd?.refresh();
    bil?.refresh();
  }

  // ---------- 사운드 (Web Audio 합성 · 외부 파일 없음) ----------
  let actx = null, master = null, noiseBuf = null, ambient = null, roll = null, muted = false;
  try { muted = localStorage.getItem("pc_casino_muted") === "1"; } catch (_) {}
  function ac() {
    if (muted) return null;
    if (!actx) {
      try {
        actx = new (window.AudioContext || window.webkitAudioContext)();
        master = actx.createGain(); master.gain.value = 0.85; master.connect(actx.destination);
        noiseBuf = actx.createBuffer(1, actx.sampleRate * 2, actx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      } catch (_) { actx = null; }
    }
    if (actx && actx.state === "suspended") actx.resume().catch(() => {});
    return actx;
  }
  function burst(freq, q, dur, vol, when = 0, type = "bandpass") {
    const c = ac(); if (!c) return;
    const t = c.currentTime + when;
    const src = c.createBufferSource(); src.buffer = noiseBuf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.03);
  }
  function ping(freq, dur, vol = 0.06, type = "sine", when = 0, glide = null) {
    const c = ac(); if (!c) return;
    const t = c.currentTime + when;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  function tone(f, d, type = "sine", vol = 0.06) { ping(f, d, vol, type); }
  // 점토 칩 '딸깍'
  function sfxChip(remove = false) {
    burst(remove ? 2200 : 3400, 6, 0.022, 0.32);
    burst(remove ? 900 : 1300, 3, 0.05, 0.14, 0.01);
    ping(remove ? 900 : 1500, 0.03, 0.025, "triangle");
  }
  // 동전 쏟아지는 소리
  function sfxCoins(n = 18, spread = 1.1) {
    for (let i = 0; i < n; i++) {
      const w = Math.random() * spread;
      ping(2600 + Math.random() * 2600, 0.05 + Math.random() * 0.06, 0.035, "square", w);
      ping(5200 + Math.random() * 1800, 0.08, 0.018, "sine", w + 0.005);
      burst(6000, 8, 0.02, 0.08, w);
    }
  }
  function sfxBallClick(vol = 0.25) { burst(4200, 10, 0.012, vol); ping(2900 + Math.random() * 500, 0.025, vol * 0.18, "triangle"); }
  function sfxPocket() { burst(1700, 5, 0.06, 0.45); ping(620, 0.08, 0.09, "triangle"); burst(900, 2, 0.12, 0.12, 0.02, "lowpass"); }
  function sfxWhoosh() {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    const src = c.createBufferSource(); src.buffer = noiseBuf;
    const f = c.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 1.2;
    f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(2400, t + 0.5);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    src.connect(f); f.connect(g); g.connect(master); src.start(t); src.stop(t + 0.75);
  }
  // 공 굴러가는 소리 (속도에 따라 음높이·크기 변화)
  function rollStart() {
    const c = ac(); if (!c || roll) return;
    const src = c.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 2.2; f.frequency.value = 1800;
    const f2 = c.createBiquadFilter(); f2.type = "highpass"; f2.frequency.value = 280;
    const g = c.createGain(); g.gain.value = 0.0001;
    const lfo = c.createOscillator(); lfo.frequency.value = 22; const lg = c.createGain(); lg.gain.value = 0.02;
    lfo.connect(lg); lg.connect(g.gain);
    src.connect(f); f.connect(f2); f2.connect(g); g.connect(master);
    src.start(); lfo.start();
    roll = { src, f, g, lfo, lg };
  }
  function rollUpdate(speed01) {
    if (!roll || !actx) return;
    const t = actx.currentTime;
    roll.f.frequency.setTargetAtTime(500 + speed01 * 2600, t, 0.05);
    roll.g.gain.setTargetAtTime(0.012 + speed01 * 0.11, t, 0.05);
    roll.lfo.frequency.setTargetAtTime(6 + speed01 * 34, t, 0.05);
  }
  function rollStop() {
    if (!roll || !actx) { roll = null; return; }
    const r = roll; roll = null;
    const t = actx.currentTime;
    r.g.gain.setTargetAtTime(0.0001, t, 0.08);
    setTimeout(() => { try { r.src.stop(); r.lfo.stop(); } catch (_) {} }, 400);
  }
  // 동굴 술집 배경 소음 (낮은 웅성임 + 가끔 잔·동전 소리)
  function ambientStart() {
    const c = ac(); if (!c || ambient) return;
    const src = c.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 420;
    const f2 = c.createBiquadFilter(); f2.type = "peaking"; f2.frequency.value = 260; f2.gain.value = 6;
    const g = c.createGain(); g.gain.value = 0.035;
    src.connect(f); f.connect(f2); f2.connect(g); g.connect(master); src.start();
    const timer = setInterval(() => {
      if (!active) return;
      const r = Math.random();
      if (r < 0.35) { ping(3200 + Math.random() * 900, 0.18, 0.012, "sine"); ping(4700 + Math.random() * 600, 0.22, 0.008, "sine", 0.01); }
      else if (r < 0.6) sfxCoins(3 + Math.floor(Math.random() * 4), 0.35);
      else if (r < 0.75) burst(300 + Math.random() * 200, 1, 0.5, 0.05, 0, "bandpass");
    }, 2600);
    ambient = { src, g, timer };
  }
  function ambientStop() {
    if (!ambient) return;
    try { ambient.src.stop(); } catch (_) {}
    clearInterval(ambient.timer);
    ambient = null;
  }
  // 딜러 음성 (브라우저 음성 합성 · 한국어)
  function say(text, female = false) {
    if (muted) return;
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "ko-KR"; u.rate = female ? 1.05 : 1.02; u.pitch = female ? 1.12 : 0.82; u.volume = 0.9;
      const vs = window.speechSynthesis.getVoices() || [];
      const v = (female ? vs.find((x) => /ko/i.test(x.lang) && /female|여|heami|sunhi|yuna|sora/i.test(x.name)) : vs.find((x) => /ko/i.test(x.lang) && /(^|[^e])male|남/i.test(x.name))) || vs.find((x) => /ko/i.test(x.lang));
      if (v) u.voice = v;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    } catch (_) {}
  }
  function tick() { sfxBallClick(0.16); }

  // ---------- 서버 ----------
  function rpcErr(error, data) {
    const code = error?.code || "";
    if (code === "PGRST202" || /Could not find the function/i.test(error?.message || "")) return "놀이터 서버 기능이 아직 설치되지 않았습니다. (관리자 서버 설정 필요)";
    const e = data?.error || error?.message || "오류";
    return ({
      AUTH_REQUIRED: "로그인 후 이용할 수 있습니다.", NOT_ENOUGH_GOLD: `골드가 부족합니다. (필요 ${fmt(data?.need)}골드)`,
      NOT_ENOUGH_CHIPS: "칩이 부족합니다.", INVALID_BETS: "배팅이 올바르지 않습니다.", GAME_IN_PROGRESS: "이미 진행 중인 보드게임이 있습니다.", NO_GAME: "진행 중인 보드게임이 없습니다. 먼저 시작하세요.", INVALID_AMOUNT: "수량이 올바르지 않습니다.", BET_LIMIT: `1회 최대 배팅은 ${fmt(MAX_BET)}칩입니다.`,
      TOO_FAST: "아직 진행 중입니다. 잠시 후 다시!", PROFILE_MISSING: "캐릭터 정보가 없습니다.",
      UNIT_LOCKED: "더블이 나왔을 때만 배팅 단위를 바꿀 수 있습니다.",
      RATE_CHANGED: "칩 환율이 바뀌었습니다 (1칩 = 10,000골드). 페이지를 새로고침해 주세요.",
      INVALID_MODE: "당구 모드가 올바르지 않습니다.", ACTIVE_SESSION: "이미 시작된 당구 판이 있습니다. 잠시 후 다시 시도하세요.",
      DAILY_LIMIT: `오늘 당구 순이익 한도(${fmt(data?.cap)}칩)에 도달해 이 판돈으로는 시작할 수 없습니다. (남은 한도 ${fmt(data?.remaining)}칩)`,
      NO_SESSION: "당구 판 정보를 찾을 수 없습니다.", ALREADY_SETTLED: "이미 정산된 판입니다.", EXPIRED: "40분이 지나 판이 만료되었습니다."
    })[e] || e;
  }
  async function syncGoldFromServer(gold) {
    if (!Number.isFinite(Number(gold))) return;
    ctx.onGoldSynced?.(Number(gold));
    renderTop();
  }
  async function loadState() {
    const c = sb();
    if (!c || !state.authenticated) return false;
    const { data, error } = await c.rpc("myworld_casino_state");
    if (error || !data?.ok) { notifyError?.(rpcErr(error, data)); return false; }
    if (Number(data.rate) && Number(data.rate) !== CHIP_RATE) notifyError?.("칩 환율이 바뀌었습니다. 페이지를 새로고침해 주세요.");
    chips = Number(data.chips || 0);
    recent = Array.isArray(data.recent) ? data.recent.map(Number) : [];
    bac?.setRoad(data.bacRecent);
    await syncGoldFromServer(data.goldBalance);
    renderTop(); renderHist(); renderBets();
    return true;
  }
  async function buy(n) {
    n = Math.floor(Number(n));
    if (!(n >= 1)) return notifyError?.("구매할 칩 개수를 입력하세요.");
    if (n * CHIP_RATE > Number(state.gpBalance || 0)) return notifyError?.(`골드가 부족합니다. (필요 ${fmt(n * CHIP_RATE)}골드)`);
    const c = sb(); if (!c) return;
    try { await ctx.flushGpDeltaToDb?.(true); } catch (_) {}
    const { data, error } = await c.rpc("myworld_casino_buy_chips", { p_chips: n, p_rate: CHIP_RATE });
    if (error || !data?.ok) { if (data?.goldBalance != null) syncGoldFromServer(data.goldBalance); return notifyError?.(rpcErr(error, data)); }
    chips = Number(data.chips);
    await syncGoldFromServer(data.goldBalance);
    try { SFX?.coin?.(); } catch (_) {}
    for (let i = 0; i < 5; i++) setTimeout(() => tone(1200 + i * 140, 0.06, "triangle", 0.05), i * 60);
    showBanner?.(`🪙 칩 ${fmt(n)}개 구매! (-${fmt(n * CHIP_RATE)}골드)`, 2600, "ok");
    renderTop(); renderBets();
  }
  async function cashout(n) {
    const c = sb(); if (!c) return;
    const body = n == null ? { p_chips: null } : { p_chips: Math.floor(Number(n)) };
    if (n != null && !(body.p_chips >= 1)) return notifyError?.("환전할 칩 개수를 입력하세요.");
    if (chips <= 0) return notifyError?.("환전할 칩이 없습니다.");
    try { await ctx.flushGpDeltaToDb?.(true); } catch (_) {}
    const { data, error } = await c.rpc("myworld_casino_cashout", body);
    if (error || !data?.ok) return notifyError?.(rpcErr(error, data));
    chips = Number(data.chips);
    await syncGoldFromServer(data.goldBalance);
    try { SFX?.coin?.(); } catch (_) {}
    showBanner?.(`💰 칩 ${fmt(data.cashed)}개 → ${fmt(data.cashed * CHIP_RATE)}골드 환전 완료!`, 3000, "ok");
    renderTop(); renderBets();
  }
  async function spin() {
    if (spinning) return;
    const total = totalBet();
    if (total <= 0) return notifyError?.("배팅판에 칩을 먼저 올리세요.");
    if (total > chips) return notifyError?.("칩이 부족합니다.");
    const c = sb(); if (!c) return;
    const payload = [...bets.entries()].map(([k, a]) => k.startsWith("n:") ? { k: "n", v: Number(k.slice(2)), a } : { k, a });
    spinning = true; renderBets();
    document.querySelectorAll("#pcBoard .pc-cell.win").forEach((x) => x.classList.remove("win"));
    const { data, error } = await c.rpc("myworld_casino_spin", { p_bets: payload });
    if (error || !data?.ok) { spinning = false; renderBets(); return notifyError?.(rpcErr(error, data)); }
    lastBets = new Map(bets);
    chips = Math.max(0, chips - total); renderTop();
    sfxWhoosh();
    say("베팅 마감합니다");
    { const dl = $("pcDealer"); if (dl) { dl.classList.remove("spin"); void dl.offsetWidth; dl.classList.add("spin"); setTimeout(() => dl.classList.remove("spin"), 1400); } }
    const reopenBet = betEl.classList.contains("open");
    betEl.classList.remove("open"); // 휠이 보이도록 배팅판을 잠시 내림
    await animateSpin(Number(data.result));
    // 결과 공개
    const res = Number(data.result);
    recent.unshift(res); recent = recent.slice(0, 12);
    chips = Number(data.chips);
    const won = Number(data.payout || 0);
    sess.spins += 1; sess.bet += total; sess.won += won; sess.best = Math.max(sess.best, won);
    hist.todayBet += total; hist.todayWon += won; hist.allBet += total; hist.allWon += won; hist.allSpins += 1;
    const spinNet = won - total;
    document.querySelectorAll("#pcBoard [data-bet]").forEach((cell) => {
      const k = cell.dataset.bet;
      if (k === `n:${res}` || (res !== 0 && betWins(k, res))) cell.classList.add("win");
    });
    const r = $("pcResult");
    const col = colorOf(res);
    r.innerHTML = `<div class="num" style="color:${col === "red" ? "#f87171" : col === "green" ? "#34d399" : "#e5e7eb"};">${res}</div>
      <div style="font-size:14px;margin-top:4px;">${col === "red" ? "🔴 빨강" : col === "black" ? "⚫ 검정" : "🟢 제로"}${res ? ` · ${res % 2 ? "홀수" : "짝수"}` : ""}</div>
      <div style="font-size:16px;margin-top:6px;color:${won > 0 ? "#fde047" : "#94a3b8"};">${won > 0 ? `🎉 당첨 ${fmt(won)}칩` : `꽝`} <span style="font-size:13px;color:#cbd5e1;">(배팅 ${fmt(total)}칩)</span></div>
      <div style="font-size:15px;margin-top:4px;color:${netColor(spinNet)};">이번 판 ${signed(spinNet)}칩 · 이번 입장 ${signed(sess.won - sess.bet)}칩</div>`;
    r.classList.add("show");
    setTimeout(() => r.classList.remove("show"), 3200);
    const colName = col === "red" ? "레드" : col === "black" ? "블랙" : "제로";
    say(res === 0 ? "제로" : `${colName} ${res}`);
    if (won > 0) {
      sfxCoins(Math.min(60, 14 + Math.round(won / Math.max(1, total)) * 4), Math.min(2.4, 0.8 + won / Math.max(1, total) * 0.08));
      [0, 1, 2, 3, 4, 5].forEach((i) => setTimeout(() => tone(660 + i * 130, 0.12, "triangle", 0.05), 300 + i * 90));
      if (won >= total * 10) setTimeout(() => say("대박! 축하합니다"), 1400);
    } else { ping(140, 0.35, 0.06, "sawtooth", 0, 90); }
    bets = new Map();
    spinning = false;
    renderTop(); renderHist(); renderBets();
    if (reopenBet) setTimeout(() => { if (active && !spinning) betEl.classList.add("open"); }, 2600);
  }
  function betWins(k, res) {
    switch (k) {
      case "red": return REDS.has(res);
      case "black": return !REDS.has(res);
      case "odd": return res % 2 === 1;
      case "even": return res % 2 === 0;
      case "low": return res >= 1 && res <= 18;
      case "high": return res >= 19;
      case "d1": return res <= 12;
      case "d2": return res >= 13 && res <= 24;
      case "d3": return res >= 25;
      case "c1": return res % 3 === 1;
      case "c2": return res % 3 === 2;
      case "c3": return res % 3 === 0;
      default: return false;
    }
  }

  // ---------- 3D 룰렛 ----------
  async function init3d() {
    if (three3dReady || THREE) return;
    try {
      const [three, gltfMod, dracoMod] = await Promise.all([
        import("https://esm.sh/three@0.169.0"),
        import("https://esm.sh/three@0.169.0/examples/jsm/loaders/GLTFLoader.js"),
        import("https://esm.sh/three@0.169.0/examples/jsm/loaders/DRACOLoader.js")
      ]);
      THREE = three;
      const canvas = $("pcTable");
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.8;
      scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xffd9a8, 0x1a1008, 1.25));
      const lamp = new THREE.PointLight(0xffc46b, 260, 90, 1.6); lamp.position.set(4, 26, 6); scene.add(lamp);
      const key = new THREE.DirectionalLight(0xfff1dc, 1.6); key.position.set(-14, 30, 22); scene.add(key);
      camera = new THREE.PerspectiveCamera(30, 1, 0.5, 400);
      const draco = new dracoMod.DRACOLoader(); draco.setDecoderPath(DRACO_DECODER_URL);
      const loader = new gltfMod.GLTFLoader(); loader.setDRACOLoader(draco);
      const gltf = await loader.loadAsync(ROULETTE_GLB);
      const root = gltf.scene;
      root.traverse((o) => {
        if (o.isMesh) {
          o.frustumCulled = false;
          if (o.material?.metalness !== undefined) o.material.metalness = Math.min(0.35, o.material.metalness);
          if (o.material?.name === "lambert2SG" || o.name === "Object_4") wheel = o;
        }
      });
      scene.add(root);
      // 바닥 그림자
      // 부드러운 바닥 그림자(가장자리 흐림) — 테이블이 돌바닥에 놓인 느낌
      const shCv = document.createElement("canvas"); shCv.width = shCv.height = 128;
      const shG = shCv.getContext("2d"); const grd = shG.createRadialGradient(64, 64, 6, 64, 64, 64);
      grd.addColorStop(0, "rgba(0,0,0,0.85)"); grd.addColorStop(0.55, "rgba(0,0,0,0.45)"); grd.addColorStop(1, "rgba(0,0,0,0)");
      shG.fillStyle = grd; shG.fillRect(0, 0, 128, 128);
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shCv), transparent: true, depthWrite: false }));
      sh.rotation.x = -Math.PI / 2; sh.scale.set(27, 17, 1); sh.position.set(12, -7.8, -3.8); scene.add(sh);
      // 공
      ball = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.2, roughness: 0.25, emissive: 0x222222 }));
      scene.add(ball);
      ballLocalDeg = POCKET0_DEG; // 처음엔 0번 칸에
      placeBall(3.1, 1.66, ballLocalDeg - rad2deg(wheelRot));
      // 배경 원형 돌바닥(타원 높이/폭 ≈ 0.41 → 약 25° 앙각)과 같은 시점으로 테이블을 바닥 중앙에 놓음
      const EL = (26 * Math.PI) / 180, DIST = 68;
      camera.position.set(12, -1 + Math.sin(EL) * DIST, -4 + Math.cos(EL) * DIST);
      camera.lookAt(12, -1, -4);
      three3dReady = true;
      resize();
    } catch (e) {
      console.warn("[pirate-casino] 3D 룰렛 로드 실패:", e);
    }
  }
  const rad2deg = (r) => (r * 180) / Math.PI;
  function placeBall(r, y, worldCwDeg) {
    if (!ball) return;
    const a = (worldCwDeg * Math.PI) / 180;
    ball.position.set(r * Math.sin(a), y, -r * Math.cos(a));
  }
  function resize() {
    if (!renderer) return;
    const c = $("pcTable");
    const w = c.clientWidth || 600, h = c.clientHeight || 340;
    // 확대하면 3D 룰렛도 더 높은 해상도로 그려 선명하게 (최대 3배)
    renderer.setPixelRatio(Math.min(3, Math.min(2, window.devicePixelRatio || 1) * Math.max(1, zoomFactor)));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", () => { if (active) resize(); });

  function animateSpin(res) {
    return new Promise((resolve) => {
      const idx = WHEEL_ORDER.indexOf(res);
      const lamF = POCKET0_DEG + idx * POCKET_STEP; // 휠 기준 목표 칸 각도
      spinAnim = { t0: performance.now(), T: 6200, phi0: wheelRot, wTot: Math.PI * 2 * (1.6 + Math.random() * 0.4), lamF, B: 360 * (5 + Math.floor(Math.random() * 2)) + Math.random() * 60, resolve, lastTickDeg: 0 };
      if (!three3dReady) setTimeout(() => { spinAnim = null; resolve(); }, 1500);
    });
  }
  const easeOutCubic = (u) => 1 - Math.pow(1 - u, 3);
  const easeOutQuart = (u) => 1 - Math.pow(1 - u, 4);
  function loop(ts) {
    rafId = requestAnimationFrame(loop);
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    if (!three3dReady || room !== "roulette") return;
    if (spinAnim) {
      const s = spinAnim;
      const u = Math.min(1, (ts - s.t0) / s.T);
      wheelRot = s.phi0 + s.wTot * easeOutCubic(u);
      // 휠 기준 공 각도: 처음엔 반대 방향으로 빠르게 → 목표 칸으로 감속 안착
      const lam = s.lamF - s.B * (1 - easeOutQuart(u));
      const worldDeg = lam - rad2deg(wheelRot);
      // 바깥 트랙 → 칸으로 떨어지며 통통 튐
      let r = 4.02, y = 1.86;
      if (u > 0.68) {
        const k = Math.min(1, (u - 0.68) / 0.22);
        const bounce = u < 0.92 ? Math.abs(Math.sin(k * Math.PI * 3)) * (1 - k) * 0.35 : 0;
        r = 4.02 - (4.02 - 3.1) * k + bounce;
        y = 1.86 - (1.86 - 1.66) * k + bounce * 0.4;
      }
      placeBall(r, y, worldDeg);
      // 🔊 공 속도(바깥 트랙 굴림) → 굴림 소리 음높이·크기
      const prevW = s.prevWorld ?? worldDeg;
      const speed = Math.min(1, Math.abs(worldDeg - prevW) / Math.max(0.001, dt) / 1400);
      s.prevWorld = worldDeg;
      if (!s.rolling) { rollStart(); s.rolling = true; }
      rollUpdate(u < 0.68 ? speed : speed * (1 - (u - 0.68) / 0.32) * 0.6);
      // 바깥 트랙 다이아몬드(디플렉터)에 가끔 부딪히는 소리
      if (u > 0.4 && u < 0.68 && Math.random() < dt * 2.2) sfxBallClick(0.22);
      // 칸 사이로 떨어지며 튕기는 소리 (튕김 정점마다)
      if (u > 0.68 && u < 0.93) {
        const k = (u - 0.68) / 0.22;
        const phase = Math.floor(k * 3 * 2);
        if (phase !== s.bouncePhase) { s.bouncePhase = phase; sfxBallClick(0.4 * (1 - k) + 0.08); }
      }
      // 칸 칸막이를 지날 때 딸깍
      const pocketPass = Math.floor(lam / POCKET_STEP);
      if (u > 0.6 && pocketPass !== s.lastTickDeg && u < 0.95) { s.lastTickDeg = pocketPass; tick(); }
      if (u >= 1) {
        ballLocalDeg = s.lamF;
        spinAnim = null;
        rollStop();
        sfxPocket();
        s.resolve();
      }
    } else {
      wheelRot += dt * 0.25; // 대기 중 천천히 회전
      if (ballLocalDeg != null) placeBall(3.1, 1.66, ballLocalDeg - rad2deg(wheelRot));
    }
    if (wheel) wheel.rotation.z = wheelRot;
    renderer.render(scene, camera);
  }

  // ---------- 열기/닫기 ----------
  async function open() {
    if (active) return;
    if (!state.player?.created) return showBanner?.("캐릭터 생성 후 입장할 수 있습니다.");
    active = true;
    stage.classList.add("open");
    document.body.classList.add("pc-casino-open");
    sess = { spins: 0, bet: 0, won: 0, best: 0 };
    bac?.resetSess();
    brd?.resetSess();
    bil?.resetSess();
    setRoom("roulette", true);
    buildBoard(); renderTop(); renderHist(); renderBets();
    ambientStart();
    ping(196, 0.6, 0.05, "triangle"); ping(294, 0.6, 0.04, "triangle", 0.12);
    loadHistoryStats();
    showBanner?.("🏴‍☠️ 해적놀이터에 입장했습니다! 환전상에게 칩을 사서 룰렛을 즐기세요. 해적 깃발 아래 출구로 가면 바카라방이 있습니다.", 4200, "ok");
    await init3d();
    resize();
    if (!rafId) { lastTs = 0; rafId = requestAnimationFrame(loop); }
    await loadState();
  }
  function close() {
    if (spinning) return notifyError?.("휠이 멈출 때까지 기다리세요!");
    if (bac?.isBusy()) return notifyError?.("카드 딜이 끝날 때까지 기다리세요!");
    if (brd?.isBusy()) return notifyError?.("말이 멈출 때까지 기다리세요!");
    if (bil?.isBusy()) return notifyError?.("당구 판을 먼저 끝내 주세요!");
    active = false;
    bil?.hidePanel();
    brd?.hidePanel();
    stage.classList.remove("open");
    betEl.classList.remove("open");
    bac?.hideBet();
    $("pcEx").classList.remove("open");
    document.body.classList.remove("pc-casino-open");
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    ambientStop(); rollStop();
    try { window.speechSynthesis?.cancel(); } catch (_) {}
    const bs = bac?.getSess() || { hands: 0, bet: 0, won: 0 };
    const gs = brd?.getSess() || { games: 0, bet: 0, won: 0 };
    const ls = bil?.getSess() || { games: 0, bet: 0, won: 0 };
    if (sess.spins > 0 || bs.hands > 0 || gs.games > 0 || gs.won > 0 || ls.games > 0) {
      const tb = sess.bet + bs.bet + gs.bet + ls.bet, tw = sess.won + bs.won + gs.won + ls.won;
      showBanner?.(`📊 이번 입장 결과: 룰렛 ${sess.spins}판 · 바카라 ${bs.hands}판 · 보드게임 ${gs.games}판 · 당구 ${ls.games}판 · 배팅 ${fmt(tb)} · 당첨 ${fmt(tw)} → ${signed(tw - tb)}칩 (${signed((tw - tb) * CHIP_RATE)}골드)`, 5200, tw >= tb ? "ok" : null);
    }
    if (chips > 0) showBanner?.(`🪙 남은 칩 ${fmt(chips)}개는 보관됩니다. 다음에 환전상에게서 골드로 바꿀 수 있어요.`, 3800);
  }

  // ---------- 이벤트 ----------
  const openEx = () => { renderTop(); $("pcEx").classList.add("open"); tone(520, 0.08); };
  $("pcNpc").addEventListener("click", openEx);
  $("pcOpenEx").addEventListener("click", openEx);
  $("pcExClose").addEventListener("click", () => $("pcEx").classList.remove("open"));
  $("pcEx").addEventListener("click", (e) => { if (e.target.id === "pcEx") $("pcEx").classList.remove("open"); });
  stage.querySelectorAll("[data-buy]").forEach((b) => b.addEventListener("click", () => buy(b.dataset.buy)));
  $("pcBuyN").addEventListener("input", () => { $("pcBuyCost").textContent = `구매 비용: ${fmt((Number($("pcBuyN").value) || 0) * CHIP_RATE)}골드`; });
  $("pcBuyBtn").addEventListener("click", () => buy($("pcBuyN").value));
  $("pcCashBtn").addEventListener("click", () => cashout($("pcCashN").value));
  $("pcCashAll").addEventListener("click", () => cashout(null));
  const openBet = () => { betEl.classList.add("open"); renderBets(); };
  $("pcTable").addEventListener("click", openBet);
  $("pcOpenBet").addEventListener("click", () => (room === "baccarat" ? bac?.openBet() : room === "board" ? brd?.openPanel() : room === "billiards" ? bil?.openPanel() : openBet()));
  $("pcToBac").addEventListener("click", () => goRoom("baccarat"));
  $("pcSwitch").addEventListener("click", () => goRoom(room === "roulette" ? "baccarat" : room === "baccarat" ? "board" : room === "board" ? "billiards" : "roulette"));
  $("pcBetClose").addEventListener("click", () => betEl.classList.remove("open"));
  $("pcExit").addEventListener("click", close);
  $("pcClear").addEventListener("click", () => { if (!spinning) { bets = new Map(); renderBets(); } });
  $("pcRebet").addEventListener("click", () => {
    if (spinning || !lastBets) return;
    let t = 0; for (const v of lastBets.values()) t += v;
    if (t > chips) return notifyError?.("칩이 부족해 이전 배팅을 다시 걸 수 없습니다.");
    bets = new Map(lastBets); renderBets();
  });
  $("pcDouble").addEventListener("click", () => {
    if (spinning) return;
    const t = totalBet() * 2;
    if (t > Math.min(chips, MAX_BET)) return notifyError?.("칩이 부족합니다.");
    for (const [k, v] of bets) bets.set(k, v * 2);
    renderBets();
  });
  $("pcSpin").addEventListener("click", spin);
  const syncMute = () => { $("pcMute").textContent = muted ? "🔇" : "🔊"; };
  $("pcMute").addEventListener("click", () => {
    muted = !muted;
    try { localStorage.setItem("pc_casino_muted", muted ? "1" : "0"); } catch (_) {}
    if (muted) { ambientStop(); rollStop(); try { window.speechSynthesis?.cancel(); } catch (_) {} }
    else if (active) ambientStart();
    syncMute();
  });
  syncMute();
  window.addEventListener("keydown", (e) => { if (active && e.key === "Escape") { if ($("pcEx").classList.contains("open")) $("pcEx").classList.remove("open"); else if (bil?.isPanelOpen()) bil.hidePanel(); else if (brd?.isPanelOpen()) brd.hidePanel(); else if (bac?.isBetOpen()) bac.hideBet(); else if (betEl.classList.contains("open")) betEl.classList.remove("open"); else close(); } });

  // ---------- 🃏 2번 방: 바카라 (같은 칩 사용) ----------
  bac = createBaccaratRoom({
    roomEl: $("pcRoom2"), IMG_ROOT, fmt, signed, netColor, CHIP_RATE, MAX_BET, notifyError,
    sb, rpcErr,
    getChips: () => chips,
    setChips: (n) => { chips = Math.max(0, Number(n) || 0); },
    renderTop: () => renderTop(),
    isActive: () => active,
    room: () => room,
    onExit: () => goRoom("roulette"),
    onVault: () => goRoom("board"),
    snd: { burst, ping, tone, sfxChip, sfxCoins, say }
  });
  // ---------- 🎲 3번 방: 해골 보드게임 (같은 칩 사용) ----------
  brd = createBoardRoom({
    roomEl: $("pcRoom3"), IMG_ROOT, fmt, signed, netColor, CHIP_RATE, notifyError, showBanner,
    sb, rpcErr,
    getChips: () => chips,
    setChips: (n) => { chips = Math.max(0, Number(n) || 0); },
    renderTop: () => renderTop(),
    isActive: () => active,
    room: () => room,
    onExit: () => goRoom("baccarat"),
    onBilliards: () => goRoom("billiards"),
    shipUrl: () => ctx.getShipMarkerUrl?.(),
    snd: { burst, ping, tone, sfxChip, sfxCoins, say }
  });
  // ---------- 🎱 4번 방: 해적 당구장 (같은 칩 · 3D 당구 iframe) ----------
  bil = createBilliardsRoom({
    roomEl: $("pcRoom4"), IMG_ROOT, fmt, signed, netColor, CHIP_RATE, notifyError, showBanner,
    sb, rpcErr,
    getChips: () => chips,
    setChips: (n) => { chips = Math.max(0, Number(n) || 0); },
    renderTop: () => renderTop(),
    isActive: () => active,
    room: () => room,
    onExit: () => goRoom("board"),
    getPlayerName: () => state.player?.charName || state.player?.name || "ONETORIA",
    snd: { burst, ping, tone, sfxChip, sfxCoins, say }
  });
  function setRoom(name, instant = false) {
    room = name;
    stage.classList.toggle("room-baccarat", name === "baccarat");
    stage.classList.toggle("room-board", name === "board");
    stage.classList.toggle("room-billiards", name === "billiards");
    $("pcTitle").textContent = name === "baccarat" ? "🏴‍☠️ 해적놀이터 · 선장의 밀실 (바카라)" : name === "board" ? "🏴‍☠️ 해적놀이터 · 선장의 옥좌실 (해골 보드게임)" : name === "billiards" ? "🏴‍☠️ 해적놀이터 · 해적 당구장" : "🏴‍☠️ 해적놀이터 · 망자의 금고";
    $("pcOpenBet").textContent = name === "baccarat" ? "🃏 바카라" : name === "board" ? "🎲 보드게임" : name === "billiards" ? "🎱 당구" : "🎡 룰렛";
    $("pcSwitch").textContent = name === "roulette" ? "🃏 바카라방" : name === "baccarat" ? "🎲 보드게임방" : name === "board" ? "🎱 당구장" : "🎡 룰렛방";
    if (name === "roulette" && !instant) resize();
    requestAnimationFrame(() => roomZoom.reset());
  }
  async function goRoom(name) {
    if (!active || switching || room === name) return;
    if (spinning) return notifyError?.("휠이 멈출 때까지 기다리세요!");
    if (bac?.isBusy()) return notifyError?.("카드 딜이 끝날 때까지 기다리세요!");
    if (brd?.isBusy()) return notifyError?.("말이 멈출 때까지 기다리세요!");
    if (bil?.isBusy()) return notifyError?.("당구 판을 먼저 끝내 주세요!");
    switching = true;
    betEl.classList.remove("open"); bac?.hideBet(); brd?.hidePanel(); bil?.hidePanel(); $("pcEx").classList.remove("open");
    const fade = $("pcFade");
    fade.classList.add("on");
    // 🔊 돌계단 발소리 + 문 삐걱
    [0, 0.22, 0.44, 0.66].forEach((t, i) => burst(180 + i * 15, 1.4, 0.11, 0.22, t, "lowpass"));
    ping(210, 0.5, 0.025, "sawtooth", 0.1, 160);
    await new Promise((r) => setTimeout(r, 480));
    setRoom(name);
    await new Promise((r) => setTimeout(r, 120));
    fade.classList.remove("on");
    switching = false;
    if (name === "board") {
      brd?.enter();
      say("선장의 옥좌실입니다. 해골 보드게임에 도전해 보세요", true);
      showBanner?.("🎲 선장의 옥좌실 — 테이블을 눌러 해골 보드게임을 시작하세요. 공용 잭팟이 걸려 있습니다!", 3800, "ok");
    } else if (name === "billiards") {
      bil?.enter();
      say("해적 당구장입니다. 판돈을 걸고 목표 점수에 도전해 보세요", true);
      showBanner?.("🎱 해적 당구장 — 당구대를 눌러 판돈(10~1,000칩)을 걸고 목표 점수를 넘기면 판돈 ×2!", 3800, "ok");
    } else if (name === "baccarat") {
      say("선장의 밀실에 오신 걸 환영합니다", true);
      showBanner?.("🃏 선장의 밀실 — 바카라 테이블을 눌러 배팅하세요. 룰렛방에서 바꾼 칩을 그대로 씁니다.", 3600, "ok");
    }
  }

  // ---------- 지도: 해골 동굴 입구 + 문지기 애꾸눈 환전상 ----------
  let caveMarker = null;
  let gateBusy = false;
  function nearCave() {
    const p = ctx.getCaveLatLng?.();
    if (!p) return { ok: false, d: Infinity };
    const d = ctx.distMeters?.(state.pos.lat, state.pos.lng, p.lat, p.lng) ?? 0;
    return { ok: state.isAdmin || d <= 700, d };
  }
  function openGate() {
    if (active) return;
    if (!state.player?.created) return showBanner?.("캐릭터 생성 후 입장할 수 있습니다.");
    const n = nearCave();
    if (!n.ok) return showBanner?.(`🕳️ 해적놀이터(해골 동굴)까지 ${Math.round(n.d)}m — 해골섬에 상륙한 뒤 입구의 애꾸눈 바르톨로에게 말을 거세요! (이벤트 메뉴 → 🏴‍☠️ 보물섬 워프)`, 4600);
    $("pcGateStones").textContent = fmt(state.player?.consumables?.magicStone || 0);
    gate.classList.add("open");
    ping(196, 0.3, 0.04, "triangle");
  }
  async function payAndEnter() {
    if (gateBusy) return;
    const have = Number(state.player?.consumables?.magicStone || 0);
    if (have < ENTRY_FEE_STONES) return notifyError?.(`💎 마정석이 부족합니다! (통행료 ${ENTRY_FEE_STONES}개 · 보유 ${fmt(have)}개)`);
    gateBusy = true;
    $("pcGatePay").disabled = true;
    try {
      const r = ctx.spendMagicStone ? await ctx.spendMagicStone(ENTRY_FEE_STONES, "casino_entry") : { ok: false, error: "마정석 차감 기능을 찾을 수 없습니다." };
      if (!r?.ok) { notifyError?.(r?.error || "💎 통행료 결제 실패"); return; }
      gate.classList.remove("open");
      sfxCoins(6, 0.4);
      showBanner?.(`💎 통행료 ${ENTRY_FEE_STONES}개 지불 — 애꾸눈 바르톨로가 철문을 열어 줍니다.`, 2600, "ok");
      await open();
    } finally {
      gateBusy = false;
      $("pcGatePay").disabled = false;
    }
  }
  $("pcGatePay").addEventListener("click", payAndEnter);
  $("pcGateNo").addEventListener("click", () => gate.classList.remove("open"));
  $("pcGateVault").addEventListener("click", () => { gate.classList.remove("open"); vault.open(); });
  $("pcOpenVault").addEventListener("click", () => vault.open());
  gate.addEventListener("click", (e) => { if (e.target.id === "pcGate") gate.classList.remove("open"); });
  window.addEventListener("keydown", (e) => { if (e.key === "Escape" && gate.classList.contains("open")) gate.classList.remove("open"); });

  function mountCave() {
    const p = ctx.getCaveLatLng?.();
    if (!map || !L || !p || caveMarker) return;
    // 동굴 입구(링) 바로 오른쪽에 문지기 환전상 — 기본 캐릭터(발키리 실제 키 약 29px)와 같은 비율(33px), 줌에 따라 캐릭터와 함께 확대/축소
    const icon = L.divIcon({
      className: "pc-cave-wrap",
      html: `<div class="pc-cave">
          <span class="pc-cave-ring"></span>
          <img class="pc-cave-npc" src="${IMG_ROOT}casino_npc.webp?v=0.515" alt="애꾸눈 바르톨로" draggable="false" />
          <span class="pc-cave-plate">🪙 애꾸눈 바르톨로</span>
          <span class="pc-cave-lbl">🏴‍☠️ 해적놀이터 입구 · 💎${ENTRY_FEE_STONES}</span>
        </div>`,
      iconSize: [170, 110], iconAnchor: [85, 66]
    });
    // 섬 그림(화면상 더 아래 앵커)보다 항상 위에 그려지도록 큰 zIndexOffset
    caveMarker = L.marker([p.lat, p.lng], { icon, zIndexOffset: 20000, keyboard: false }).addTo(map);
    caveMarker.on("click", (e) => {
      try { L.DomEvent.stopPropagation(e); } catch (_) {}
      openGate();
    });
    const css = document.createElement("style");
    css.textContent = `
      .pc-cave-wrap { background: none !important; border: none !important; }
      .pc-cave { position: relative; width: 170px; height: 110px; cursor: pointer; }
      .pc-cave-ring { position: absolute; left: 50%; top: 60%; width: 64px; height: 40px; transform: translate(-50%, -50%); border-radius: 50%;
        background: radial-gradient(ellipse, rgba(250,204,21,0.34), rgba(250,204,21,0) 70%); border: 2px solid rgba(253,224,71,0.7); animation: pcCave 1.8s ease-in-out infinite; }
      .pc-cave-npc { position: absolute; left: calc(50% + 20px); bottom: 34px; height: 33px; width: auto; transform-origin: 50% 100%;
        filter: drop-shadow(0 3px 4px rgba(0,0,0,0.75)); animation: pcNpcIdle 3.6s ease-in-out infinite; transition: filter .15s; }
      .pc-cave:hover .pc-cave-npc { filter: drop-shadow(0 0 8px rgba(250,204,21,0.95)) drop-shadow(0 3px 4px rgba(0,0,0,0.75)); }
      .pc-cave-plate { position: absolute; left: calc(50% + 34px); bottom: 18px; transform: translateX(-50%); white-space: nowrap; padding: 1px 6px; border-radius: 6px;
        font: 800 9.5px 'Noto Sans KR', sans-serif; color: #fde68a; background: rgba(15,10,4,0.8); border: 1px solid rgba(250,204,21,0.5); }
      .pc-cave-lbl { position: absolute; left: 50%; top: 0; transform: translateX(-50%); white-space: nowrap; padding: 2px 8px; border-radius: 999px; font: 900 11px 'Noto Sans KR', sans-serif;
        color: #fde68a; background: rgba(15,10,4,0.85); border: 1px solid rgba(250,204,21,0.7); text-shadow: 0 1px 2px #000; }
      @keyframes pcCave { 0%,100% { transform: translate(-50%, -50%) scale(0.9); opacity: 0.75; } 50% { transform: translate(-50%, -50%) scale(1.15); opacity: 1; } }
      @keyframes pcNpcIdle { 0%,100% { transform: scaleY(1) rotate(0deg); } 50% { transform: scaleY(1.02) rotate(-1deg); } }
    `;
    document.head.appendChild(css);
    const vis = () => { const el = caveMarker?.getElement(); if (el) el.style.display = map.getZoom() >= 14 ? "" : "none"; };
    map.on("zoomend", vis); vis();
  }
  mountCave();

  return { open, openGate, close, isActive: () => active };
}
