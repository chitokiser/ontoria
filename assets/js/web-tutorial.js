// ONETORIA Web Interactive Tutorial (v0.07)
// - Step 1: 웹3 지갑 설치 & opBNB 네트워크 연결 안내
// - Step 2: 마정석 -> 마정석 포인트 -> ONUT 변경 (출금 방향)
// - Step 3: ONUT -> 마정석 포인트 -> 마정석 충전 (입금 방향)
// - Step 4: ONUT 토큰 스테이킹 & 주간 USDT 배당
// - Step 5: DAO 거버넌스 투표 & 커뮤니티 참여
(() => {
  if (/\/games\//.test(location.pathname)) return;
  if (window.OnetoriaWebTutorial) return;

  const STORAGE_KEY = "onetoria_web_tutorial_done_v1";
  const ONUT_ADDED_KEY = "onetoria_onut_token_added_v1";
  const ONUT_TOKEN_ADDR = "0x35F5Bc9c759C4C81212260021f0a9D2A1096e07B";
  const OPBNB_PARAMS = {
    chainId: "0xcc",
    chainName: "opBNB Mainnet",
    nativeCurrency: { name: "BNB", symbol: "BNB", decimals: 18 },
    rpcUrls: ["https://opbnb-mainnet-rpc.bnbchain.org"],
    blockExplorerUrls: ["https://opbnbscan.com"]
  };

  function loadDoneSet() {
    try {
      const arr = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return new Set(Array.isArray(arr) ? arr : []);
    } catch {
      return new Set();
    }
  }
  function saveDoneSet(set) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify([...set])); } catch {}
  }

  const doneSteps = loadDoneSet();
  let activeStep = 0;

  const STEPS = [
    {
      id: "wallet",
      short: "1. 웹3 지갑",
      icon: "🦊",
      title: "웹3 지갑 설치 & opBNB 네트워크 연결",
      summary: "회원가입과 게임 플레이는 지갑 없이도 가능합니다. ONUT 토큰 교환·스테이킹·DAO·커뮤니티 참여 시에만 웹3 지갑을 연결하세요.",
      renderBody: () => {
        const w = window.OnetoriaWallet;
        const connected = Boolean(w?.address);
        const onOpbnb = String(w?.chainId || "").toLowerCase() === "0xcc";
        const statusHtml = connected
          ? `<div class="wt-status ok">🟢 지갑 연결됨: <code>${w.address.slice(0, 6)}…${w.address.slice(-4)}</code> (${onOpbnb ? "opBNB Mainnet ✓" : "네트워크 전환 필요"})</div>`
          : `<div class="wt-status warn">🦊 현재 웹3 지갑이 연결되어 있지 않습니다. 아래에서 지갑을 설치하거나 연결해 주세요.</div>`;
        return `
          ${statusHtml}
          <div class="wt-box">
            <h4>① 추천 웹3 지갑 설치 (PC Chrome / 모바일 앱)</h4>
            <div class="wt-wallet-links">
              <a href="https://metamask.io/download/" target="_blank" rel="noopener">🦊 MetaMask 설치 ↗</a>
              <a href="https://rabby.io/" target="_blank" rel="noopener">🐰 Rabby Wallet 설치 ↗</a>
              <a href="https://www.okx.com/web3" target="_blank" rel="noopener">⚫ OKX Wallet 설치 ↗</a>
            </div>
            <p class="wt-note">• PC는 Chrome 확장 프로그램, 모바일은 지갑 앱 내장 브라우저에서 <code>onetoria.netlify.app</code> 접속을 권장합니다.<br/>• 시드 구문(복구 단어 12개)은 절대 타인에게 공유하지 말고 안전한 오프라인에 보관하세요.</p>
          </div>
          <div class="wt-box">
            <h4>② opBNB Mainnet 네트워크 추가 및 가스비 안내</h4>
            <ul class="wt-list">
              <li>네트워크명: <b>opBNB Mainnet</b> · Chain ID: <code>204 (0xcc)</code></li>
              <li>RPC URL: <code>https://opbnb-mainnet-rpc.bnbchain.org</code></li>
              <li>가스비(수수료): opBNB 네트워크의 소량 <b>BNB</b>만 있으면 수백 번 트랜잭션 가능 (약 $0.1 이하)</li>
            </ul>
            <div class="wt-actions-inline">
              <button type="button" class="wt-btn gold" id="wtConnectOpbnbBtn">⚡ 1클릭 지갑 연결 & opBNB 자동 추가</button>
              <a class="wt-btn ghost" href="./mypage.html#walletCard">👤 마이페이지 지갑 관리 →</a>
            </div>
            <div id="wtWalletActionMsg" class="wt-inline-msg"></div>
          </div>
        `;
      }
    },
    {
      id: "add_onut",
      short: "2. ONUT 토큰 추가",
      icon: "🪙",
      title: "미션 · 지갑에 ONUT 토큰 추가하기",
      summary: "지갑에 ONUT 토큰 컨트랙트를 등록해 두면 마정석 브리지 수령·스테이킹·배당 잔액을 지갑에서 바로 확인할 수 있습니다.",
      renderBody: () => {
        let added = false;
        try { added = localStorage.getItem(ONUT_ADDED_KEY) === "1"; } catch {}
        return `
          ${added
            ? `<div class="wt-status ok">✅ 지갑에 ONUT 토큰 추가 미션을 완료했습니다!</div>`
            : `<div class="wt-status warn">🎯 미션 진행 중 · 아래 버튼으로 opBNB 지갑에 ONUT 토큰을 추가해 주세요.</div>`}
          <div class="wt-box">
            <h4>① ONUT 토큰 컨트랙트 정보 (opBNB Mainnet)</h4>
            <ul class="wt-list">
              <li>네트워크: <b>opBNB Mainnet</b> (Chain ID: <code>204</code>)</li>
              <li>컨트랙트 주소: <code>${ONUT_TOKEN_ADDR}</code></li>
              <li>토큰 심볼: <b>ONUT</b> · 소수점(Decimals): <b>0</b> (정수 토큰)</li>
            </ul>
            <div class="wt-actions-inline">
              <button type="button" class="wt-btn gold" id="wtAddOnutBtn">🪙 1클릭 지갑에 ONUT 토큰 추가</button>
              <button type="button" class="wt-btn cyan" id="wtCopyOnutAddrBtn">📋 컨트랙트 주소 복사</button>
            </div>
            <div id="wtAddOnutMsg" class="wt-inline-msg"></div>
          </div>
          <div class="wt-box">
            <h4>② 수동 추가 방법 (모바일 지갑 등에서 버튼이 안 열릴 때)</h4>
            <p class="wt-note">지갑 앱 → 네트워크를 <b>opBNB</b>로 선택 → <b>토큰 가져오기(Import Token)</b> → 위 컨트랙트 주소 <code>${ONUT_TOKEN_ADDR}</code> 붙여넣기 → 심볼 <b>ONUT</b>, 소수점 <b>0</b> 확인 후 추가!</p>
          </div>
        `;
      }
    },
    {
      id: "stone_to_onut",
      short: "3. 마정석→ONUT",
      icon: "📤",
      title: "마정석 → 마정석 포인트 → ONUT 토큰 변경",
      summary: "게임 데이터 충돌을 원천 방지하기 위해 안전한 2단계 분리 교환 방식을 사용합니다.",
      renderBody: () => `
        <div class="wt-flow">
          <span>💎 마이월드 마정석</span>
          <em>1:1 (게임 종료)</em>
          <span>💠 마정석 포인트</span>
          <em>수수료 3% (온체인)</em>
          <span>🪙 ONUT 토큰</span>
        </div>
        <div class="wt-box">
          <h4>1단계 · 💎 마정석 → 💠 마정석 포인트 (1:1 · 지갑 불필요)</h4>
          <ul class="wt-list">
            <li>먼저 <b>마이월드 게임 창을 완전히 종료</b>합니다 (실행 중에는 데이터 보호를 위해 자동 차단).</li>
            <li><b>마이페이지 → 마정석 브리지 → [📤 마정석 → ONUT 출금]</b> 탭에서 원하는 수량을 <b>1:1</b>로 전환합니다.</li>
          </ul>
        </div>
        <div class="wt-box">
          <h4>2단계 · 💠 마정석 포인트 → 🪙 ONUT 토큰 (수수료 3% · 게임 중 가능)</h4>
          <ul class="wt-list">
            <li>마정석 포인트로 바뀐 물량은 <b>마이월드 플레이 중에도 안전하게</b> ONUT 토큰으로 온체인 교환할 수 있습니다.</li>
            <li>최소 <b>100 포인트</b> 이상부터 신청 가능하며, 수수료 3% 제외 후 연결된 opBNB 지갑으로 즉시 수령합니다.</li>
            <li>미수령 주문은 마이페이지 대기 목록에서 재수령하거나 <b>전액 취소·환불</b>할 수 있습니다.</li>
          </ul>
          <div class="wt-actions-inline">
            <a class="wt-btn gold" href="./mypage.html#onutStoneBridgePanel" id="wtGoBridgeOutBtn">📤 마정석 → ONUT 교환하러 가기 →</a>
          </div>
        </div>
      `
    },
    {
      id: "onut_to_stone",
      short: "4. ONUT→마정석",
      icon: "📥",
      title: "ONUT 토큰 → 마정석 포인트 → 마정석 충전",
      summary: "지갑의 ONUT 토큰을 게임 내 마정석으로 가져올 때도 동일한 2단계 안전 구조를 따릅니다.",
      renderBody: () => `
        <div class="wt-flow">
          <span>🪙 ONUT 토큰</span>
          <em>1:1 온체인 입금</em>
          <span>💠 마정석 포인트</span>
          <em>1:1 (게임 종료)</em>
          <span>💎 마이월드 마정석</span>
        </div>
        <div class="wt-box">
          <h4>1단계 · 🪙 ONUT 토큰 → 💠 마정석 포인트 (1:1 · 게임 중 가능)</h4>
          <ul class="wt-list">
            <li><b>마이페이지 → 마정석 브리지 → [📥 ONUT → 마정석 충전]</b> 탭을 선택합니다.</li>
            <li>지갑을 연결하고 수량을 입력한 뒤 <b>ONUT 승인 → 브리지 입금</b>을 서명하면 <b>마정석 포인트가 1:1 즉시 지급</b>됩니다.</li>
            <li>게임 데이터베이스를 직접 건드리지 않으므로 마이월드 플레이 중에도 안전합니다.</li>
          </ul>
        </div>
        <div class="wt-box">
          <h4>2단계 · 💠 마정석 포인트 → 💎 마이월드 마정석 (1:1 · 지갑 불필요)</h4>
          <ul class="wt-list">
            <li>마이월드 게임을 완전히 종료한 뒤 <b>[마정석 포인트 → 마정석 1:1 전환]</b> 버튼을 누릅니다.</li>
            <li>전환 즉시 마이월드 캐릭터의 마정석 잔고에 안전하게 반영되어 범선 제작·던전 배팅·상점 등에 바로 사용할 수 있습니다.</li>
          </ul>
          <div class="wt-actions-inline">
            <a class="wt-btn cyan" href="./mypage.html?bridge=in#onutStoneBridgePanel" id="wtGoBridgeInBtn">📥 ONUT → 마정석 충전하러 가기 →</a>
          </div>
        </div>
      `
    },
    {
      id: "staking",
      short: "5. 스테이킹",
      icon: "🔒",
      title: "ONUT 토큰 스테이킹 & 주간 USDT 배당",
      summary: "ONUT Bank에 토큰을 스테이킹하면 주간 USDT 배당, DAO 투표권, 커뮤니티 참여 자격을 동시에 얻습니다.",
      renderBody: () => `
        <div class="wt-box">
          <h4>① ONUT 스테이킹 절차</h4>
          <ul class="wt-list">
            <li>메인 페이지 <b>ONUT Bank (#onut-bank)</b>에서 지갑을 연결합니다.</li>
            <li>ONUT가 없다면 Bank 매수 창에서 USDT로 바로 구매하거나 마정석 브리지로 교환할 수 있습니다.</li>
            <li>원하는 정수 수량을 입력 후 <b>첫 스테이킹 시 2회 서명(ONUT 사용 승인 → 스테이킹)</b>을 완료합니다.</li>
          </ul>
        </div>
        <div class="wt-box">
          <h4>② 주간 USDT 배당 & 잠금 규칙</h4>
          <ul class="wt-list">
            <li>주간 배당 공식: <code>은행 USDT 잔금 ÷ ONUT 총 스테이킹 수 ÷ 2,000</code> (매주 배정 후 직접 청구)</li>
            <li>최소 스테이킹 잠금 기간이 지난 뒤 전량 출금 가능하며, <b>추가 스테이킹 시 기존 물량 포함 잠금 기간이 재계산</b>됩니다.</li>
          </ul>
          <div class="wt-actions-inline">
            <a class="wt-btn gold" href="./index.html#onut-bank" id="wtGoBankBtn">🏦 ONUT Bank · 스테이킹 바로가기 →</a>
          </div>
        </div>
      `
    },
    {
      id: "dao_community",
      short: "6. DAO·커뮤니티",
      icon: "🏛️",
      title: "DAO 거버넌스 투표 & 커뮤니티 참여",
      summary: "ONUT 스테이커는 가스비 0원의 지갑 서명만으로 ONETORIA의 정책과 게임 업데이트 방향을 직접 결정합니다.",
      renderBody: () => `
        <div class="wt-box">
          <h4>🏛️ DAO 거버넌스 (#dao)</h4>
          <ul class="wt-list">
            <li><b>안건 투표 (가스비 0원)</b>: 안건 등록 이전부터 스테이킹 중인 지갑이면 누구나 참여 가능 (<b>1 ONUT = 1표</b>, 7일간 투표).</li>
            <li><b>안건 직접 발의</b>: OnutBank에 <b>100,000 ONUT 이상</b> 스테이킹한 지갑은 새 정책·밸런스 안건을 발의할 수 있습니다.</li>
            <li>온체인 트랜잭션이 아닌 <code>personal_sign</code> 서명 방식이라 <b>BNB 가스비가 전혀 들지 않습니다</b>.</li>
          </ul>
        </div>
        <div class="wt-box">
          <h4>💬 스테이커 커뮤니티 (#community)</h4>
          <ul class="wt-list">
            <li><b>글·댓글 작성 자격</b>: <b>1,000 ONUT 이상</b> 스테이킹한 지갑 (읽기는 누구나 가능).</li>
            <li>카테고리: <b>게임 요구사항 · 시스템 개선 · 자유 제안</b> — 채택된 제안은 실제 업데이트와 DAO 안건으로 이어집니다.</li>
          </ul>
          <div class="wt-actions-inline">
            <a class="wt-btn gold" href="./index.html#dao" id="wtGoDaoBtn">🏛️ DAO 거버넌스 바로가기 →</a>
            <a class="wt-btn cyan" href="./index.html#community" id="wtGoCommBtn">💬 커뮤니티 게시판 바로가기 →</a>
          </div>
        </div>
      `
    }
  ];

  function injectStyles() {
    if (document.getElementById("onetoriaWebTutorialStyle")) return;
    const style = document.createElement("style");
    style.id = "onetoriaWebTutorialStyle";
    style.textContent = `
      .wt-fab {
        position: fixed; right: 16px; bottom: 22px; z-index: 1200;
        display: inline-flex; align-items: center; gap: 7px;
        padding: 10px 15px; border-radius: 999px; cursor: pointer;
        border: 1px solid rgba(56, 189, 248, 0.55);
        background: linear-gradient(135deg, rgba(12, 24, 48, 0.96), rgba(15, 36, 72, 0.96));
        color: #e0f2fe; font-weight: 800; font-size: 0.82rem; font-family: inherit;
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.52), 0 0 18px rgba(56, 189, 248, 0.25);
        transition: transform 0.16s ease, border-color 0.16s ease;
      }
      .wt-fab:hover { transform: translateY(-2px); border-color: #fde047; color: #fef08a; }
      .wt-fab-badge {
        padding: 2px 7px; border-radius: 999px; font-size: 0.7rem;
        background: rgba(250, 204, 21, 0.18); color: #fde047; font-family: var(--font-mono, monospace);
      }
      body.has-tabbar .wt-fab { bottom: 76px; }
      .wt-overlay {
        position: fixed; inset: 0; z-index: 2500; display: none;
        align-items: center; justify-content: center; padding: 14px;
        background: rgba(3, 7, 18, 0.78); backdrop-filter: blur(8px);
      }
      .wt-overlay.open { display: flex; }
      .wt-modal {
        width: min(700px, 100%); max-height: 90dvh; overflow-y: auto;
        border-radius: 20px; padding: 20px 20px 18px;
        background: linear-gradient(180deg, #0b1528, #070e1c);
        border: 1px solid rgba(56, 189, 248, 0.42);
        box-shadow: 0 24px 64px rgba(0, 0, 0, 0.72);
        color: #f1f5f9;
      }
      .wt-head {
        display: flex; align-items: flex-start; justify-content: space-between; gap: 12px;
        margin-bottom: 12px;
      }
      .wt-head h3 { margin: 0; font-size: 1.08rem; color: #f8fafc; }
      .wt-head-sub { font-size: 0.76rem; color: #94a3b8; margin-top: 3px; }
      .wt-close {
        width: 34px; height: 34px; border-radius: 10px; border: 1px solid rgba(148,163,184,0.3);
        background: rgba(15,23,42,0.75); color: #cbd5e1; font-size: 1rem; cursor: pointer; flex-shrink: 0;
      }
      .wt-close:hover { border-color: #f87171; color: #fecaca; }
      .wt-tabs {
        display: flex; gap: 6px; overflow-x: auto; padding-bottom: 6px; margin-bottom: 12px;
      }
      .wt-tab {
        flex: 0 0 auto; padding: 7px 11px; border-radius: 10px; cursor: pointer;
        border: 1px solid rgba(148,163,184,0.24); background: rgba(15,23,42,0.72);
        color: #cbd5e1; font-size: 0.76rem; font-weight: 700; font-family: inherit;
        display: inline-flex; align-items: center; gap: 5px;
      }
      .wt-tab.active {
        border-color: rgba(250, 204, 21, 0.7); background: rgba(250, 204, 21, 0.14); color: #fef08a;
      }
      .wt-tab.done { border-color: rgba(52, 211, 153, 0.55); color: #6ee7b7; }
      .wt-progress {
        height: 6px; border-radius: 999px; background: rgba(148,163,184,0.18);
        overflow: hidden; margin-bottom: 14px;
      }
      .wt-progress > i {
        display: block; height: 100%; border-radius: 999px;
        background: linear-gradient(90deg, #38bdf8, #facc15); transition: width 0.25s ease;
      }
      .wt-title-row { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
      .wt-title-row h2 { margin: 0; font-size: 1.06rem; color: #fde047; }
      .wt-summary { margin: 0 0 12px; font-size: 0.82rem; color: #cbd5e1; line-height: 1.55; }
      .wt-status {
        padding: 9px 12px; border-radius: 10px; font-size: 0.78rem; font-weight: 700; margin-bottom: 10px;
      }
      .wt-status.ok { background: rgba(16,185,129,0.14); border: 1px solid rgba(52,211,153,0.4); color: #6ee7b7; }
      .wt-status.warn { background: rgba(250,204,21,0.11); border: 1px solid rgba(250,204,21,0.38); color: #fde68a; }
      .wt-flow {
        display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 6px;
        padding: 10px; border-radius: 12px; margin-bottom: 12px;
        background: rgba(56, 189, 248, 0.08); border: 1px dashed rgba(56, 189, 248, 0.35);
        font-size: 0.78rem; font-weight: 800; color: #e0f2fe;
      }
      .wt-flow em {
        font-style: normal; font-size: 0.7rem; color: #fde047;
        padding: 2px 7px; border-radius: 999px; background: rgba(250,204,21,0.12);
      }
      .wt-box {
        padding: 12px 14px; border-radius: 14px; margin-bottom: 10px;
        background: rgba(15, 23, 42, 0.72); border: 1px solid rgba(148, 163, 184, 0.2);
      }
      .wt-box h4 { margin: 0 0 8px; font-size: 0.86rem; color: #7dd3fc; }
      .wt-list { margin: 0; padding-left: 18px; font-size: 0.8rem; color: #cbd5e1; line-height: 1.62; }
      .wt-list li { margin-bottom: 4px; }
      .wt-list code, .wt-note code {
        padding: 1px 5px; border-radius: 5px; background: rgba(2, 6, 23, 0.75);
        color: #fde68a; font-family: var(--font-mono, monospace); font-size: 0.75rem;
      }
      .wt-note { margin: 8px 0 0; font-size: 0.75rem; color: #94a3b8; line-height: 1.5; }
      .wt-wallet-links { display: flex; flex-wrap: wrap; gap: 8px; }
      .wt-wallet-links a {
        padding: 7px 12px; border-radius: 10px; text-decoration: none; font-size: 0.78rem; font-weight: 800;
        background: rgba(56, 189, 248, 0.14); border: 1px solid rgba(56, 189, 248, 0.4); color: #e0f2fe;
      }
      .wt-wallet-links a:hover { border-color: #fde047; color: #fef08a; }
      .wt-actions-inline { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
      .wt-btn {
        display: inline-flex; align-items: center; justify-content: center; gap: 6px;
        padding: 8px 13px; border-radius: 10px; font-size: 0.79rem; font-weight: 800;
        text-decoration: none; cursor: pointer; font-family: inherit; border: 1px solid transparent;
      }
      .wt-btn.gold { background: linear-gradient(135deg, #facc15, #f59e0b); color: #1c1203; }
      .wt-btn.cyan { background: rgba(56,189,248,0.16); border-color: rgba(56,189,248,0.5); color: #bae6fd; }
      .wt-btn.ghost { background: rgba(15,23,42,0.8); border-color: rgba(148,163,184,0.32); color: #e2e8f0; }
      .wt-inline-msg {
        margin-top: 8px; font-size: 0.78rem; line-height: 1.5; min-height: 18px;
        border-radius: 10px; transition: all 0.16s ease;
      }
      .wt-inline-msg.ok {
        padding: 9px 11px; background: rgba(16,185,129,0.14);
        border: 1px solid rgba(52,211,153,0.45); color: #6ee7b7;
      }
      .wt-inline-msg.warn {
        padding: 9px 11px; background: rgba(250,204,21,0.12);
        border: 1px solid rgba(250,204,21,0.45); color: #fde68a;
      }
      .wt-inline-msg.err {
        padding: 9px 11px; background: rgba(239,68,68,0.14);
        border: 1px solid rgba(248,113,113,0.45); color: #fecaca;
      }
      .wt-inline-msg.info {
        padding: 8px 11px; background: rgba(56,189,248,0.12);
        border: 1px solid rgba(56,189,248,0.38); color: #bae6fd;
      }
      .wt-toast {
        position: fixed; left: 50%; bottom: 28px; transform: translateX(-50%) translateY(16px);
        z-index: 3000; max-width: min(92vw, 480px); padding: 11px 16px; border-radius: 12px;
        background: rgba(10, 18, 36, 0.96); border: 1px solid rgba(56, 189, 248, 0.55);
        color: #f8fafc; font-size: 0.82rem; font-weight: 700; line-height: 1.45;
        box-shadow: 0 14px 36px rgba(0, 0, 0, 0.6); opacity: 0; pointer-events: none;
        transition: opacity 0.2s ease, transform 0.2s ease;
      }
      .wt-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }
      .wt-toast.ok { border-color: rgba(52, 211, 153, 0.7); color: #a7f3d0; }
      .wt-toast.warn { border-color: rgba(250, 204, 21, 0.7); color: #fef08a; }
      .wt-toast.err { border-color: rgba(248, 113, 113, 0.75); color: #fecaca; }
      .wt-foot {
        display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;
        margin-top: 14px; padding-top: 12px; border-top: 1px solid rgba(148,163,184,0.18);
      }
      @media (max-width: 640px) {
        .wt-modal { padding: 15px 13px; border-radius: 16px; }
        .wt-fab { right: 12px; padding: 9px 12px; font-size: 0.76rem; }
      }
    `;
    document.head.appendChild(style);
  }

  let overlayEl = null;
  let fabEl = null;
  let wtToastTimer = null;

  function showResultToast(msg, level = "info") {
    let el = document.getElementById("onetoriaWtToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "onetoriaWtToast";
      el.className = "wt-toast";
      document.body.appendChild(el);
    }
    el.className = `wt-toast ${level} show`;
    el.textContent = msg;
    clearTimeout(wtToastTimer);
    wtToastTimer = setTimeout(() => el.classList.remove("show"), 4600);
  }

  function setInlineResult(el, level, text) {
    if (!el) return;
    el.className = `wt-inline-msg ${level}`;
    el.textContent = text;
    if (level !== "info") showResultToast(text, level);
  }

  function formatWalletError(err, fallback) {
    const code = err?.code;
    const raw = String(err?.shortMessage || err?.message || "");
    if (code === 4001 || /user rejected|denied|cancel/i.test(raw)) {
      return { level: "warn", text: "⚠️ 사용자가 지갑 팝업에서 요청을 취소(거절)했습니다." };
    }
    if (code === -32002 || /already pending/i.test(raw)) {
      return { level: "warn", text: "⏳ 지갑에 이미 열려 있는 승인 창이 있습니다. 지갑 확장 프로그램(또는 앱)을 열어 확인해 주세요." };
    }
    if (code === -32601 || /not supported|does not exist|unsupported/i.test(raw)) {
      return { level: "warn", text: "⚠️ 현재 지갑은 자동 추가 기능을 지원하지 않습니다. 아래 [📋 컨트랙트 주소 복사] 후 지갑에서 수동 등록해 주세요." };
    }
    return { level: "err", text: `❌ ${raw || fallback}` };
  }

  function updateFabBadge() {
    const badge = fabEl?.querySelector(".wt-fab-badge");
    if (badge) badge.textContent = `${doneSteps.size}/${STEPS.length}`;
  }

  function renderStep() {
    if (!overlayEl) return;
    const step = STEPS[activeStep] || STEPS[0];
    const pct = Math.round((doneSteps.size / STEPS.length) * 100);
    overlayEl.querySelector(".wt-progress > i").style.width = `${pct}%`;
    overlayEl.querySelector(".wt-head-sub").textContent = `ONETORIA Web 가이드 · 진행도 ${doneSteps.size} / ${STEPS.length} 완료`;

    const tabsEl = overlayEl.querySelector(".wt-tabs");
    tabsEl.innerHTML = STEPS.map((s, idx) => {
      const cls = ["wt-tab", idx === activeStep ? "active" : "", doneSteps.has(s.id) ? "done" : ""].filter(Boolean).join(" ");
      return `<button type="button" class="${cls}" data-wt-idx="${idx}">${doneSteps.has(s.id) ? "✓" : s.icon} ${s.short}</button>`;
    }).join("");
    tabsEl.querySelectorAll("[data-wt-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeStep = Number(btn.dataset.wtIdx);
        renderStep();
      });
    });

    const bodyEl = overlayEl.querySelector(".wt-body");
    bodyEl.innerHTML = `
      <div class="wt-title-row"><span>${step.icon}</span><h2>${step.title}</h2></div>
      <p class="wt-summary">${step.summary}</p>
      ${step.renderBody()}
    `;

    // Wire Step 1 1-click connect & opBNB add
    const connectBtn = bodyEl.querySelector("#wtConnectOpbnbBtn");
    if (connectBtn) {
      connectBtn.addEventListener("click", async () => {
        const msgEl = bodyEl.querySelector("#wtWalletActionMsg");
        try {
          const provider = window.OnetoriaWallet?.provider || window.ethereum;
          if (!provider) {
            setInlineResult(msgEl, "err", "❌ 설치된 웹3 지갑이 감지되지 않았습니다. 위 링크에서 MetaMask 또는 Rabby를 먼저 설치해 주세요.");
            return;
          }
          connectBtn.disabled = true;
          setInlineResult(msgEl, "info", "⏳ 1/2 · 지갑 연결 승인 대기 중… (지갑 팝업을 확인해 주세요)");
          if (window.OnetoriaWallet?.connect) {
            await window.OnetoriaWallet.connect();
          } else {
            await provider.request({ method: "eth_requestAccounts" });
          }
          const accounts = await provider.request({ method: "eth_accounts" });
          const addr = accounts?.[0] || window.OnetoriaWallet?.address || "";
          const shortAddr = addr ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : "지갑";
          const curChain = String(await provider.request({ method: "eth_chainId" })).toLowerCase();
          let netNote = "opBNB Mainnet(204) 이미 연결됨";
          if (curChain !== OPBNB_PARAMS.chainId) {
            setInlineResult(msgEl, "info", "⏳ 2/2 · opBNB Mainnet(Chain ID 204) 네트워크 전환 승인 대기 중…");
            try {
              await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: OPBNB_PARAMS.chainId }] });
              netNote = "opBNB Mainnet(204) 전환 완료";
            } catch (swErr) {
              if (swErr?.code === 4902 || /unrecognized chain|not added/i.test(String(swErr?.message || ""))) {
                setInlineResult(msgEl, "info", "⏳ 2/2 · opBNB Mainnet 네트워크 새로 추가 승인 대기 중…");
                await provider.request({ method: "wallet_addEthereumChain", params: [OPBNB_PARAMS] });
                netNote = "opBNB Mainnet(204) 신규 추가 및 전환 완료";
              } else {
                throw swErr;
              }
            }
          }
          doneSteps.add("wallet");
          saveDoneSet(doneSteps);
          updateFabBadge();
          setInlineResult(msgEl, "ok", `✅ 지갑 연결 성공! (${shortAddr} · ${netNote})`);
          setTimeout(() => {
            if (overlayEl?.classList.contains("open") && activeStep === 0) renderStep();
          }, 1600);
        } catch (err) {
          const f = formatWalletError(err, "지갑 연결 또는 네트워크 전환에 실패했습니다.");
          setInlineResult(msgEl, f.level, f.text);
        } finally {
          connectBtn.disabled = false;
        }
      });
    }

    // Wire Step 2: Add ONUT token (wallet_watchAsset) & copy contract address
    const addOnutBtn = bodyEl.querySelector("#wtAddOnutBtn");
    if (addOnutBtn) {
      addOnutBtn.addEventListener("click", async () => {
        const msgEl = bodyEl.querySelector("#wtAddOnutMsg");
        const provider = window.OnetoriaWallet?.provider || window.ethereum;
        if (!provider) {
          setInlineResult(msgEl, "err", "❌ 설치된 웹3 지갑이 감지되지 않았습니다. 1단계에서 MetaMask 또는 Rabby를 먼저 설치해 주세요.");
          return;
        }
        try {
          addOnutBtn.disabled = true;
          setInlineResult(msgEl, "info", "⏳ 1/2 · 지갑 연결 및 opBNB Mainnet 네트워크 확인 중…");
          if (window.OnetoriaWallet?.connect) await window.OnetoriaWallet.connect();
          else await provider.request({ method: "eth_requestAccounts" });
          const curChain = String(await provider.request({ method: "eth_chainId" })).toLowerCase();
          if (curChain !== OPBNB_PARAMS.chainId) {
            try {
              await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: OPBNB_PARAMS.chainId }] });
            } catch (swErr) {
              if (swErr?.code === 4902 || /unrecognized chain|not added/i.test(String(swErr?.message || ""))) {
                await provider.request({ method: "wallet_addEthereumChain", params: [OPBNB_PARAMS] });
              } else {
                throw swErr;
              }
            }
          }
          setInlineResult(msgEl, "info", "⏳ 2/2 · 지갑 팝업에서 'ONUT 토큰 추가' 버튼을 눌러 승인해 주세요…");
          const added = await provider.request({
            method: "wallet_watchAsset",
            params: {
              type: "ERC20",
              options: {
                address: ONUT_TOKEN_ADDR,
                symbol: "ONUT",
                decimals: 0,
                image: "https://onetoria.netlify.app/assets/icons/icon-192.png"
              }
            }
          });
          if (added === true) {
            try { localStorage.setItem(ONUT_ADDED_KEY, "1"); } catch {}
            doneSteps.add("add_onut");
            saveDoneSet(doneSteps);
            updateFabBadge();
            window.dispatchEvent(new CustomEvent("onetoria:onutAdded"));
            setInlineResult(msgEl, "ok", "✅ ONUT 토큰 추가 완료! 지갑의 opBNB 자산 목록에서 ONUT(0x35F5…e07B)을 바로 확인할 수 있습니다.");
            setTimeout(() => {
              if (overlayEl?.classList.contains("open") && activeStep === 1) renderStep();
            }, 1600);
          } else {
            setInlineResult(msgEl, "warn", "⚠️ ONUT 토큰 추가가 취소되었습니다. 지갑 팝업에서 '토큰 추가'를 승인하거나 아래 수동 추가 방법을 이용해 주세요.");
          }
        } catch (err) {
          const f = formatWalletError(err, "ONUT 토큰 추가 중 오류가 발생했습니다.");
          setInlineResult(msgEl, f.level, f.text);
        } finally {
          addOnutBtn.disabled = false;
        }
      });
    }
    const copyOnutBtn = bodyEl.querySelector("#wtCopyOnutAddrBtn");
    if (copyOnutBtn) {
      copyOnutBtn.addEventListener("click", async () => {
        const msgEl = bodyEl.querySelector("#wtAddOnutMsg");
        try {
          await navigator.clipboard.writeText(ONUT_TOKEN_ADDR);
          setInlineResult(msgEl, "ok", `📋 ONUT 컨트랙트 주소가 클립보드에 복사되었습니다: ${ONUT_TOKEN_ADDR}`);
        } catch {
          setInlineResult(msgEl, "warn", `⚠️ 자동 복사가 차단되었습니다. 아래 주소를 직접 복사해 주세요: ${ONUT_TOKEN_ADDR}`);
        }
      });
    }

    // Close modal when navigating to an anchor on the same page
    bodyEl.querySelectorAll("a[href^='./']").forEach((a) => {
      a.addEventListener("click", () => {
        doneSteps.add(step.id);
        saveDoneSet(doneSteps);
        updateFabBadge();
        const href = a.getAttribute("href") || "";
        const onMypage = /\/mypage(\.html)?$/i.test(location.pathname);
        if (onMypage && href.includes("mypage.html")) {
          if (href.includes("bridge=in")) {
            window.dispatchEvent(new CustomEvent("onetoria:bridgeTab", { detail: { dir: "in" } }));
          } else if (href.includes("#onutStoneBridgePanel")) {
            window.dispatchEvent(new CustomEvent("onetoria:bridgeTab", { detail: { dir: "out" } }));
          }
          close();
        } else if (!onMypage && href.includes("index.html#")) {
          close();
        }
      });
    });

    const prevBtn = overlayEl.querySelector("#wtPrevBtn");
    const nextBtn = overlayEl.querySelector("#wtNextBtn");
    const doneBtn = overlayEl.querySelector("#wtDoneBtn");
    if (prevBtn) prevBtn.disabled = activeStep === 0;
    if (doneBtn) doneBtn.textContent = doneSteps.has(step.id) ? "✅ 이 단계 완료됨" : "✓ 이 단계 확인 완료";
    if (nextBtn) nextBtn.textContent = activeStep < STEPS.length - 1 ? "다음 단계 →" : "튜토리얼 닫기";
  }

  function ensureModal() {
    if (overlayEl) return;
    overlayEl = document.createElement("div");
    overlayEl.className = "wt-overlay";
    overlayEl.id = "onetoriaWebTutorialModal";
    overlayEl.setAttribute("role", "dialog");
    overlayEl.setAttribute("aria-modal", "true");
    overlayEl.innerHTML = `
      <div class="wt-modal">
        <div class="wt-head">
          <div>
            <h3>📘 ONETORIA 웹 튜토리얼</h3>
            <div class="wt-head-sub">ONETORIA Web 가이드</div>
          </div>
          <button type="button" class="wt-close" id="wtCloseBtn" aria-label="닫기">✕</button>
        </div>
        <div class="wt-progress"><i></i></div>
        <div class="wt-tabs"></div>
        <div class="wt-body"></div>
        <div class="wt-foot">
          <button type="button" class="wt-btn ghost" id="wtPrevBtn">← 이전</button>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="wt-btn cyan" id="wtDoneBtn">✓ 이 단계 확인 완료</button>
            <button type="button" class="wt-btn gold" id="wtNextBtn">다음 단계 →</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(overlayEl);

    overlayEl.addEventListener("click", (e) => {
      if (e.target === overlayEl) close();
    });
    overlayEl.querySelector("#wtCloseBtn").addEventListener("click", close);
    overlayEl.querySelector("#wtPrevBtn").addEventListener("click", () => {
      if (activeStep > 0) { activeStep--; renderStep(); }
    });
    overlayEl.querySelector("#wtDoneBtn").addEventListener("click", () => {
      const id = STEPS[activeStep].id;
      if (doneSteps.has(id)) doneSteps.delete(id);
      else doneSteps.add(id);
      saveDoneSet(doneSteps);
      updateFabBadge();
      renderStep();
    });
    overlayEl.querySelector("#wtNextBtn").addEventListener("click", () => {
      doneSteps.add(STEPS[activeStep].id);
      saveDoneSet(doneSteps);
      updateFabBadge();
      if (activeStep < STEPS.length - 1) {
        activeStep++;
        renderStep();
      } else {
        close();
      }
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && overlayEl?.classList.contains("open")) close();
    });
    window.addEventListener("onetoria:wallet", () => {
      if (overlayEl?.classList.contains("open") && activeStep === 0) renderStep();
    });
  }

  function open(stepOrId = 0) {
    injectStyles();
    ensureModal();
    if (typeof stepOrId === "string") {
      const idx = STEPS.findIndex((s) => s.id === stepOrId);
      activeStep = idx >= 0 ? idx : 0;
    } else {
      activeStep = Math.max(0, Math.min(STEPS.length - 1, Number(stepOrId) || 0));
    }
    overlayEl.classList.add("open");
    renderStep();
  }

  function close() {
    overlayEl?.classList.remove("open");
  }

  function mountFab() {
    injectStyles();
    if (!document.getElementById("onetoriaWebTutorialFab")) {
      fabEl = document.createElement("button");
      fabEl.type = "button";
      fabEl.id = "onetoriaWebTutorialFab";
      fabEl.className = "wt-fab";
      fabEl.innerHTML = `<span>📘 웹 튜토리얼</span><span class="wt-fab-badge">${doneSteps.size}/${STEPS.length}</span>`;
      fabEl.addEventListener("click", () => open(0));
      document.body.appendChild(fabEl);
    }
    document.querySelectorAll("[data-open-web-tutorial]").forEach((el) => {
      if (el.dataset.wtBound) return;
      el.dataset.wtBound = "1";
      el.addEventListener("click", (e) => {
        e.preventDefault();
        const target = el.dataset.openWebTutorial;
        open(target === "" || target === "true" ? 0 : target);
      });
    });
  }

  window.OnetoriaWebTutorial = { open, close, steps: STEPS };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountFab);
  } else {
    mountFab();
  }
})();
