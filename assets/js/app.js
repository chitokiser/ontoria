// ONETORIA Landing Page — Interactive Logic & Supabase (PostgreSQL + Auth) Sync
import { supabase, isConfigured } from "./supabase-init.js";
import { loadEconomyPolicy, getCachedEconomyPolicy, applyEconomyPolicyToDom } from "./economy-policy.js";

/* ============================================================
   1. Constants & Fallback Seed Data (synced dynamically with economy_settings)
   ============================================================ */
let econPolicy = getCachedEconomyPolicy();
const LEVEL_STEPS = [1, 2, 5, 10, 20, 50, 100];
const getLevelPolicies = () =>
  LEVEL_STEPS.map((level) => ({ level, label: `Lv.${level}`, dao: level >= econPolicy.dao_min_level }));

function requiredExpForNext(level) {
  return Math.pow(2, level) * 10000;
}

const FALLBACK_GAMES = [
  {
    id: "GAME_RPG_001",
    name: "Dragon Sword: Awakening",
    category: "RPG",
    engine: "Godot / WebGL",
    icon: "⚔️",
    gradient: "linear-gradient(135deg, #2d1b4e 0%, #5b21b6 55%, #0f172a 100%)",
    summary: "오픈월드 보스 레이드와 일일 퀘스트를 통해 GP와 EXP를 획득하는 액션 RPG.",
    daily_pool: "2,400 GP / 일",
    exp_bonus: "+20 EXP / 승리"
  },
  {
    id: "GAME_FPS_002",
    name: "Cyber Strike Arena",
    category: "FPS",
    engine: "WebGL 2.0",
    icon: "🎯",
    gradient: "linear-gradient(135deg, #082f49 0%, #0284c7 55%, #0f172a 100%)",
    summary: "실시간 5vs5 전술 슈팅. 매치 승리 및 주간 랭킹 토너먼트 보상 지원.",
    daily_pool: "3,000 GP / 일",
    exp_bonus: "+50 EXP / 대회"
  },
  {
    id: "GAME_RAC_003",
    name: "Apex Velocity GT",
    category: "RACING",
    engine: "Godot 4",
    icon: "🏎️",
    gradient: "linear-gradient(135deg, #450a0a 0%, #dc2626 55%, #0f172a 100%)",
    summary: "네온 시티 서킷 타임어택과 멀티플레이어 드리프트 레이싱.",
    daily_pool: "1,800 GP / 일",
    exp_bonus: "+15 EXP / 완주"
  },
  {
    id: "GAME_STR_004",
    name: "Hexarchy Conquest",
    category: "STRATEGY",
    engine: "TypeScript / Canvas",
    icon: "♟️",
    gradient: "linear-gradient(135deg, #422006 0%, #d97706 55%, #0f172a 100%)",
    summary: "헥사곤 영토 점령과 자원 경영 기반의 턴제 전략 게임.",
    daily_pool: "2,100 GP / 일",
    exp_bonus: "+25 EXP / 점령"
  },
  {
    id: "GAME_CAS_005",
    name: "Sky Island Builder",
    category: "CASUAL",
    engine: "HTML5 / WebGL",
    icon: "🏝️",
    gradient: "linear-gradient(135deg, #064e3b 0%, #059669 55%, #0f172a 100%)",
    summary: "가볍게 즐기는 아일랜드 꾸미기와 데일리 미션 클리어 캐주얼 타이틀.",
    daily_pool: "1,200 GP / 일",
    exp_bonus: "+10 EXP / 미션"
  },
  {
    id: "GAME_SRV_006",
    name: "Frontier Subsistence",
    category: "SURVIVAL",
    engine: "Godot / Dedicated",
    icon: "🔥",
    gradient: "linear-gradient(135deg, #1e293b 0%, #475569 55%, #090d16 100%)",
    summary: "극한 환경에서 기지를 건설하고 협동 생존하는 오픈소스 개조 서바이벌.",
    daily_pool: "2,600 GP / 일",
    exp_bonus: "+30 EXP / 생존"
  }
];

const FALLBACK_DAO_PROPOSALS = [
  {
    id: "OIP-001",
    title: "초기 Lv.1~Lv.7 GP 환전율 파라미터 승인",
    status: "VOTING",
    summary: "Lv.1(1,500 GP) ~ Lv.7(900 GP, +66.7%) 차등 환전율 및 일일 환전 한도 정책 확정안.",
    votes: 342
  },
  {
    id: "OIP-002",
    title: "시즌 1 월간 보상 금고 10,000 USDT 배분안",
    status: "PASSED",
    summary: "일반 게임 보상 45%, 랭킹 대회 15%, 신규/장기/개발자/예비금 각 10% 배분 승인.",
    votes: 518
  },
  {
    id: "OIP-003",
    title: "외부 오픈소스 게임 SDK 온보딩 그랜트 신설",
    status: "ACTIVE",
    summary: "Godot·WebGL 오픈소스 게임 개발자 대상 초기 테스트넷 통합 인센티브 풀 배정.",
    votes: 274
  }
];

/* ============================================================
   2. State
   ============================================================ */
let selectedLevel = 10; // 모든 보상 예시는 Lv.10 기준
let currentGenre = "ALL";
let loadedGames = [...FALLBACK_GAMES];
let connectedWallet = localStorage.getItem("onetoria_wallet") || "";
let currentUser = null;
let authMode = "login"; // 'login' | 'signup'

/* ============================================================
   3. Toast & Feedback Helpers
   ============================================================ */
let toastTimer = null;
function showToast(message) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 3400);
}

function setFeedback(elId, type, message) {
  const el = document.getElementById(elId);
  if (!el) return;
  el.className = `form-feedback show ${type}`;
  el.textContent = message;
}

function normalizeGpTerminology(str) {
  return String(str ?? "").replace(/\bUGP\b/gi, "GP");
}

function escapeHtml(str) {
  return normalizeGpTerminology(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function shortenAddress(addr) {
  if (!addr || addr.length < 12) return addr;
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

/* ============================================================
   4. Vault Charge Calculator (USDT -> GP + EXP · 정책 21: P 폐쇄, 출금 없음)
   ============================================================ */
function renderCalculatorTables() {
  const lvGrid = document.getElementById("levelSelectorGrid");
  const rateBody = document.getElementById("rateTableBody");
  if (!lvGrid || !rateBody) return;
  const policies = getLevelPolicies();
  const expRate = Math.max(0, Number(econPolicy.usdt_deposit_exp_rate) || 0);

  lvGrid.innerHTML = policies.map((p) => `
    <button type="button" class="lv-btn ${p.level === selectedLevel ? "active" : ""}" data-level="${p.level}">
      <strong>Lv.${p.level}</strong>
      <span>${p.dao ? "DAO ✓" : "성장"}</span>
    </button>
  `).join("");

  rateBody.innerHTML = policies.map((p) => {
    const need = requiredExpForNext(p.level);
    const reqExp = p.level <= 10 ? need.toLocaleString() : `2^${p.level}×10k`;
    const usdtEq = expRate > 0 && p.level <= 10 ? `≈ ${(need / expRate).toLocaleString(undefined, { maximumFractionDigits: 2 })} USDT 충전분` : "-";
    return `
    <tr data-row-level="${p.level}" class="${p.level === selectedLevel ? "active-row" : ""}">
      <td class="font-display">Lv.${p.level}</td>
      <td class="font-mono">${reqExp}</td>
      <td class="font-mono text-emerald">${usdtEq}</td>
      <td><span class="bonus-pill">${p.dao ? "참여 가능" : `Lv.${econPolicy.dao_min_level}부터`}</span></td>
    </tr>
  `;
  }).join("");
}

function initCalculator() {
  const lvGrid = document.getElementById("levelSelectorGrid");
  const ugpInput = document.getElementById("ugpInput");

  renderCalculatorTables();

  lvGrid.addEventListener("click", (e) => {
    const btn = e.target.closest(".lv-btn");
    if (!btn) return;
    selectedLevel = Number(btn.dataset.level);
    updateCalculator();
  });

  ugpInput.addEventListener("input", updateCalculator);

  document.querySelectorAll(".quick-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      ugpInput.value = btn.dataset.ugp;
      updateCalculator();
    });
  });

  updateCalculator();
}

function updateCalculator() {
  const usdt = Math.max(0, Number(document.getElementById("ugpInput").value) || 0);
  const policies = getLevelPolicies();
  const policy = policies.find((p) => p.level === selectedLevel) || policies[0];
  const gp = econPolicy.usdtToGp(usdt);
  const expFull = econPolicy.usdtToExp(usdt);
  const expCap = Math.max(0, Number(econPolicy.daily_deposit_exp_cap) || 0);
  const exp = Math.min(expFull, expCap);
  const need = requiredExpForNext(policy.level);
  const nextExp = policy.level <= 10 ? `${need.toLocaleString()} EXP` : `2^${policy.level} × 10,000`;

  document.getElementById("selectedLevelLabel").textContent =
    `Lv.${policy.level} ${policy.dao ? "(DAO 참여 가능 ✓)" : `(Lv.${econPolicy.dao_min_level}부터 DAO)`}`;
  document.getElementById("calcUsdtOutput").textContent = `${gp.toLocaleString()} GP + ${exp.toLocaleString()} EXP`;
  document.getElementById("calcRateOutput").textContent = `× ${Number(econPolicy.usdt_to_gp_rate).toLocaleString()}`;
  document.getElementById("calcBonusOutput").textContent = policy.level <= 10 ? `${Math.min(100, (exp / need) * 100).toFixed(2)}%` : "-";
  document.getElementById("calcExtraUsdt").textContent = nextExp;

  const noticeEl = document.getElementById("calcMinNotice");
  if (noticeEl) {
    if (expFull > expCap) {
      noticeEl.style.color = "var(--gold-light)";
      noticeEl.innerHTML = `⚠️ 충전 보너스 EXP는 하루 최대 <strong>${expCap.toLocaleString()} EXP</strong>까지 지급됩니다. (계산값 ${expFull.toLocaleString()} EXP) · GP는 전액 충전됩니다.`;
    } else {
      noticeEl.style.color = "var(--text-muted)";
      noticeEl.innerHTML = `✅ <strong>${usdt.toLocaleString()} USDT</strong> 입금 → <strong>${gp.toLocaleString()} GP</strong> + <strong>${exp.toLocaleString()} EXP</strong> · 충전한 GP는 USDT로 출금할 수 없습니다.`;
    }
  }

  document.querySelectorAll(".lv-btn").forEach((b) => {
    b.classList.toggle("active", Number(b.dataset.level) === selectedLevel);
  });
  document.querySelectorAll("#rateTableBody tr").forEach((tr) => {
    tr.classList.toggle("active-row", Number(tr.dataset.rowLevel) === selectedLevel);
  });
}

/* ============================================================
   5. Game Hub Rendering & Genre Filter
   ============================================================ */
function renderGames() {
  const grid = document.getElementById("gamesGrid");
  if (!grid) return;
  const filtered = currentGenre === "ALL"
    ? loadedGames
    : loadedGames.filter((g) => (g.category || "").toUpperCase() === currentGenre);

  if (!filtered.length) {
    grid.innerHTML = `<div class="card" style="grid-column: 1 / -1; text-align: center; color: var(--text-secondary);">해당 장르에 등록된 게임이 곧 공개됩니다.</div>`;
    return;
  }

  grid.innerHTML = filtered.map((g) => `
    <article class="card card-cyan game-card">
      <div class="game-banner" style="background: ${escapeHtml(g.gradient || 'linear-gradient(135deg,#0f172a,#1e3a8a)')}">
        <div class="game-banner-tags">
          <span class="genre-tag">${escapeHtml(g.category)}</span>
          <span class="engine-tag">${escapeHtml(g.engine)}</span>
        </div>
        <div class="game-icon-big">${escapeHtml(g.icon || "🎮")}</div>
      </div>
      <div class="game-body">
        <h3 class="game-title">${escapeHtml(g.name)}</h3>
        <p class="game-summary">${escapeHtml(g.summary)}</p>
        <div class="game-reward-bar">
          <span class="text-gold font-mono">${escapeHtml(g.daily_pool || g.dailyPool || "GP Reward")}</span>
          <span class="text-cyan font-mono">${escapeHtml(g.exp_bonus || g.expBonus || "+EXP")}</span>
        </div>
        <a href="./games.html" class="btn btn-cyan-outline btn-sm" style="width: 100%;">
          🎮 게임 허브에서 플레이하기
        </a>
      </div>
    </article>
  `).join("");
}

function initGameHub() {
  const tabs = document.getElementById("genreTabs");
  if (!tabs) return;
  tabs.addEventListener("click", (e) => {
    const tab = e.target.closest(".filter-tab");
    if (!tab) return;
    currentGenre = tab.dataset.genre;
    document.querySelectorAll(".filter-tab").forEach((t) => t.classList.toggle("active", t === tab));
    renderGames();
  });
  renderGames();
}

/* ============================================================
   6. Supabase PostgreSQL Live Sync
   ============================================================ */
async function syncWithSupabase() {
  const pill = document.getElementById("dbStatusPill");
  const statusText = document.getElementById("dbStatusText");

  if (!isConfigured || !supabase) {
    pill.classList.add("offline");
    statusText.textContent = "DB: Supabase 키 설정 대기";
    renderDaoProposals(FALLBACK_DAO_PROPOSALS, false);
    return;
  }

  try {
    // 1) Load Games from PostgreSQL
    const { data: gamesData, error: gamesErr } = await supabase
      .from("onetoria_games")
      .select("*")
      .order("id", { ascending: true });

    if (!gamesErr && gamesData && gamesData.length > 0) {
      loadedGames = gamesData;
      renderGames();
      const gamesCountEl = document.getElementById("statGamesCount");
      if (gamesCountEl) gamesCountEl.textContent = `${loadedGames.length}+`;
    }

    // 2) Load DAO Proposals
    await loadDaoProposals();

    // 3) Live Jackpot total for hero metric
    const { data: jp } = await supabase.rpc("get_jackpot_summary");
    const jpEl = document.getElementById("statJackpotGp");
    if (jpEl && jp && typeof jp.totalBalanceGp === "number") {
      jpEl.textContent = `${Number(jp.totalBalanceGp).toLocaleString()} GP`;
    }

    pill.classList.remove("offline");
    statusText.textContent = "DB: Supabase 연결됨";
    pill.title = "DB: Supabase 연결됨";
  } catch (err) {
    console.warn("[ONETORIA] Supabase sync warning:", err);
    pill.classList.add("offline");
    statusText.textContent = "DB: Supabase 연결 확인 필요";
    pill.title = "DB: Supabase 연결 확인 필요";
    renderDaoProposals(FALLBACK_DAO_PROPOSALS, false);
  }
}

async function loadDaoProposals() {
  if (!isConfigured || !supabase) {
    renderDaoProposals(FALLBACK_DAO_PROPOSALS, false);
    return;
  }

  try {
    const { data, error } = await supabase
      .from("dao_proposals")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(3);

    if (!error && data && data.length > 0) {
      renderDaoProposals(data, true);
      return;
    }
  } catch (_) { /* fallback */ }

  renderDaoProposals(FALLBACK_DAO_PROPOSALS, false);
}

function renderDaoProposals(proposals, fromLiveDb) {
  const listEl = document.getElementById("daoProposalsList");
  const noteEl = document.getElementById("daoSourceNote");
  if (!listEl || !noteEl) return; // v2: #dao는 dao-staking.js(ONUT 스테이커 거버넌스)가 담당

  noteEl.innerHTML = fromLiveDb
    ? `✅ Supabase PostgreSQL (<code>dao_proposals</code>) 실시간 연동 완료`
    : `ONETORIA 초기 거버넌스 안건 (Supabase 프로젝트 키 입력 시 실시간 DB 자동 전환)`;

  listEl.innerHTML = proposals.map((p) => `
    <div class="proposal-item">
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <span class="font-mono" style="font-size: 0.75rem; color: var(--text-muted);">${escapeHtml(p.id)}</span>
        <span class="proposal-status">● ${escapeHtml((p.status || "ACTIVE").toUpperCase())}</span>
      </div>
      <h4 style="font-size: 1rem; line-height: 1.35;">${escapeHtml(p.title)}</h4>
      <p style="font-size: 0.84rem; color: var(--text-secondary); flex: 1;">${escapeHtml(String(p.summary || "").slice(0, 120))}</p>
      <div class="font-mono" style="font-size: 0.78rem; color: var(--gold);">참여 투표: ${Number(p.votes || 0).toLocaleString()}표</div>
    </div>
  `).join("");
}

/* ============================================================
   7. Forms -> Supabase PostgreSQL (Waitlist & Dev Partner)
   ============================================================ */
function initForms() {
  // Waitlist Form
  const wlForm = document.getElementById("waitlistForm");
  wlForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = document.getElementById("wlSubmitBtn");
    const nickname = document.getElementById("wlNickname").value.trim();
    const email = document.getElementById("wlEmail").value.trim();
    const role = document.getElementById("wlRole").value;
    const walletAddress = document.getElementById("wlWallet").value.trim() || connectedWallet || null;

    if (!nickname || !email) {
      setFeedback("wlFeedback", "error", "닉네임과 이메일을 모두 입력해 주세요.");
      return;
    }

    if (!isConfigured || !supabase) {
      setFeedback("wlFeedback", "error", "⚙️ Supabase 프로젝트 URL과 anon key 설정 후 사전등록 저장이 활성화됩니다.");
      return;
    }

    btn.disabled = true;
    btn.textContent = "DB 저장 중...";

    try {
      const { error } = await supabase.from("onetoria_waitlist").insert({
        nickname,
        email,
        role,
        wallet_address: walletAddress,
        user_id: currentUser?.id || null,
        source: "onetoria_landing"
      });

      if (error) throw error;

      setFeedback(
        "wlFeedback",
        "success",
        "🎉 사전등록이 완료되었습니다! 테스트넷 오픈 시 입력하신 이메일로 가장 먼저 안내해 드립니다."
      );
      showToast("✅ ONETORIA 사전등록이 Supabase PostgreSQL에 저장되었습니다!");
      wlForm.reset();
      syncWithSupabase();
    } catch (err) {
      console.error("[Waitlist Error]", err);
      setFeedback("wlFeedback", "error", `저장 중 오류가 발생했습니다: ${err.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = "⚡ 사전등록 완료하고 대기번호 받기";
    }
  });

  // Developer Partner Form (validated RPC: submit_dev_application)
  const devForm = document.getElementById("devPartnerForm");
  const DEV_BTN_LABEL = "SDK 파트너 신청서 제출하기";
  const DEV_ERRORS = {
    STUDIO_REQUIRED: "스튜디오 / 개발자명을 2자 이상 입력해 주세요.",
    EMAIL_INVALID: "올바른 이메일 주소를 입력해 주세요.",
    CONSENT_REQUIRED: "개인정보 수집·이용 동의에 체크해 주세요.",
    TOO_MANY_FOR_EMAIL: "같은 이메일로 24시간 내 3건까지만 신청할 수 있습니다. 잠시 후 다시 시도해 주세요.",
    BUSY: "신청이 몰리고 있습니다. 몇 분 뒤 다시 시도해 주세요."
  };
  devForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = document.getElementById("devSubmitBtn");
    const val = (id) => (document.getElementById(id)?.value || "").trim();
    const studioName = val("devStudio");
    const email = val("devEmail");
    const consent = document.getElementById("devConsent")?.checked || false;
    const platforms = [...devForm.querySelectorAll('input[name="devPlatform"]:checked')].map((c) => c.value).join(", ");

    if (studioName.length < 2) return setFeedback("devFeedback", "error", DEV_ERRORS.STUDIO_REQUIRED);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) return setFeedback("devFeedback", "error", DEV_ERRORS.EMAIL_INVALID);
    if (!consent) return setFeedback("devFeedback", "error", DEV_ERRORS.CONSENT_REQUIRED);

    if (!isConfigured || !supabase) {
      setFeedback("devFeedback", "error", "⚙️ Supabase 설정 후 파트너 신청 저장이 활성화됩니다.");
      return;
    }

    btn.disabled = true;
    btn.textContent = "제출 중...";

    try {
      const { data, error } = await supabase.rpc("submit_dev_application", {
        p_studio_name: studioName,
        p_email: email,
        p_engine: val("devEngine"),
        p_game_title: val("devGameTitle"),
        p_genre: val("devGenre"),
        p_platforms: platforms,
        p_repo_or_desc: val("devRepo"),
        p_contact_handle: val("devContact"),
        p_message: val("devMessage"),
        p_consent: consent,
        p_hp: val("devWebsite")
      });
      if (error) {
        if (/function|schema cache|PGRST202/i.test(error.message || "") || error.code === "PGRST202") {
          throw new Error("신청 접수 기능을 준비 중입니다. 잠시 후 다시 시도해 주세요.");
        }
        throw error;
      }
      if (!data?.ok) {
        setFeedback("devFeedback", "error", DEV_ERRORS[data?.error] || `제출하지 못했습니다 (${data?.error || "UNKNOWN"}).`);
        return;
      }
      setFeedback(
        "devFeedback",
        "success",
        `✅ 신청이 접수되었습니다. 접수번호: ${data.ticket} — 검토 후 ${email} 로 연락드립니다.`
      );
      showToast(`🎮 파트너 신청 접수 완료 (${data.ticket})`);
      devForm.reset();
    } catch (err) {
      console.error("[Dev Form Error]", err);
      setFeedback("devFeedback", "error", `제출 중 오류가 발생했습니다: ${err.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = DEV_BTN_LABEL;
    }
  });
}

/* ============================================================
   8. Web3 BSC Wallet Connection (MetaMask / EIP-1193)
   ============================================================ */
function updateWalletUI() {
  const btn = document.getElementById("walletConnectBtn");
  const modalWallet = document.getElementById("userWalletVal");
  const wlWalletInput = document.getElementById("wlWallet");

  if (connectedWallet) {
    if (btn) btn.textContent = `🦊 ${shortenAddress(connectedWallet)}`;
    if (modalWallet) modalWallet.textContent = connectedWallet;
    if (wlWalletInput && !wlWalletInput.value) wlWalletInput.value = connectedWallet;
  } else {
    if (btn) btn.textContent = "지갑 연결";
    if (modalWallet) modalWallet.textContent = "미연결 (상단 지갑 연결 버튼 이용)";
  }
}

function initWallet() {
  updateWalletUI();
  document.getElementById("walletConnectBtn")?.addEventListener("click", async () => {
    if (typeof window.ethereum === "undefined") {
      showToast("🦊 MetaMask 등 Web3 지갑 확장이 설치되어 있지 않습니다. 사전등록 폼에 주소를 직접 입력할 수 있습니다.");
      return;
    }
    try {
      const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
      if (accounts && accounts[0]) {
        connectedWallet = accounts[0];
        localStorage.setItem("onetoria_wallet", connectedWallet);
        updateWalletUI();
        showToast(`✅ BSC 지갑 연결 완료: ${shortenAddress(connectedWallet)}`);

        if (currentUser && isConfigured && supabase) {
          await supabase
            .from("onetoria_users")
            .update({ wallet_address: connectedWallet, updated_at: new Date().toISOString() })
            .eq("id", currentUser.id);
        }
      }
    } catch (_) {
      showToast("지갑 연결이 취소되었습니다.");
    }
  });
}

/* ============================================================
   9. Supabase Auth (Unified Account + Mandatory Referrer)
   ============================================================ */
function captureUrlReferral() {
  const params = new URLSearchParams(window.location.search);
  const ref = (params.get("ref") || "").trim();
  if (ref) {
    localStorage.setItem("onetoria_pending_ref", ref);
  }
  const saved = localStorage.getItem("onetoria_pending_ref") || "";
  const authRefEl = document.getElementById("authReferrer");
  const onboardRefEl = document.getElementById("onboardReferrer");
  if (authRefEl && saved && !authRefEl.value) authRefEl.value = saved;
  if (onboardRefEl && saved && !onboardRefEl.value) onboardRefEl.value = saved;
}

function initAuth() {
  captureUrlReferral();

  const modal = document.getElementById("authModal");
  const openBtn = document.getElementById("authOpenBtn");
  const closeBtn = document.getElementById("authCloseBtn");
  const tabLogin = document.getElementById("tabLogin");
  const tabSignup = document.getElementById("tabSignup");
  const signupNameGroup = document.getElementById("signupNameGroup");
  const signupRefGroup = document.getElementById("signupRefGroup");
  const submitBtn = document.getElementById("emailAuthSubmitBtn");
  const emailForm = document.getElementById("emailAuthForm");
  const verifyRefBtn = document.getElementById("verifyRefBtn");
  const refVerifyHint = document.getElementById("refVerifyHint");

  const openModal = () => {
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
  };
  const closeModal = () => {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
  };

  openBtn.addEventListener("click", openModal);
  closeBtn.addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  const switchMode = (mode) => {
    authMode = mode;
    tabLogin.classList.toggle("active", mode === "login");
    tabSignup.classList.toggle("active", mode === "signup");
    signupNameGroup.style.display = mode === "signup" ? "flex" : "none";
    signupRefGroup.style.display = mode === "signup" ? "flex" : "none";
    submitBtn.textContent = mode === "signup" ? "추천인 확인 후 회원가입 (+500 GP)" : "로그인";
    document.getElementById("authFeedback").className = "form-feedback";
  };

  tabLogin.addEventListener("click", () => switchMode("login"));
  tabSignup.addEventListener("click", () => switchMode("signup"));

  // Real-time Referrer Verify Button
  verifyRefBtn?.addEventListener("click", async () => {
    const refInput = document.getElementById("authReferrer").value.trim() || "bestwinner167@gmail.com";
    const { data, error } = await supabase.rpc("verify_onetoria_referrer", { p_ref_input: refInput });
    if (error || !data?.valid) {
      refVerifyHint.style.color = "#fda4af";
      refVerifyHint.textContent = `❌ ${data?.error || "유효하지 않은 추천인입니다."}`;
    } else {
      refVerifyHint.style.color = "#6ee7b7";
      refVerifyHint.textContent = `✅ 확인됨! 추천인: ${data.referrerNickname} (${data.referrerCode})`;
    }
  });

  emailForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!isConfigured || !supabase) {
      setFeedback("authFeedback", "error", "⚙️ Supabase 프로젝트 설정 후 로그인/회원가입이 활성화됩니다.");
      return;
    }

    const email = document.getElementById("authEmail").value.trim();
    const password = document.getElementById("authPassword").value;
    const nickname = document.getElementById("authName").value.trim();
    const rawRef = document.getElementById("authReferrer").value.trim();
    const refInput = rawRef || "bestwinner167@gmail.com";

    submitBtn.disabled = true;
    try {
      if (authMode === "signup") {
        // Validate Referrer (empty automatically defaults to bestwinner167@gmail.com)
        const { data: verifyData, error: verifyErr } = await supabase.rpc("verify_onetoria_referrer", {
          p_ref_input: refInput
        });
        if (verifyErr || !verifyData?.valid) {
          throw new Error(verifyData?.error || "유효하지 않은 추천인입니다. 추천인 코드를 다시 확인해 주세요.");
        }

        localStorage.setItem("onetoria_pending_ref", refInput);
        const { data: signData, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { nickname: nickname || email.split("@")[0] } }
        });
        if (error) throw error;

        // If session immediately active, complete referral registration right away
        if (signData?.session) {
          await supabase.rpc("complete_onetoria_registration", {
            p_nickname: nickname || email.split("@")[0],
            p_ref_input: refInput,
            p_wallet: connectedWallet || null
          });
          localStorage.removeItem("onetoria_pending_ref");
          showToast("🎉 추천인 가입 완료! +500 GP 웰컴 보너스가 지급되었습니다!");
          closeModal();
        } else {
          setFeedback("authFeedback", "success", "🎉 가입 메일을 발송했습니다! 이메일 인증 후 로그인하면 추천인 보너스 +500 GP가 자동 지급됩니다.");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        showToast("✅ ONETORIA 통합 계정으로 로그인되었습니다.");
        closeModal();
      }
    } catch (err) {
      const msg = String(err?.message || "");
      setFeedback("authFeedback", "error", /invalid login credentials/i.test(msg)
        ? "이메일 또는 비밀번호가 맞지 않습니다. 구글로 가입한 계정은 비밀번호가 없으니 아래 [Google로 로그인] 버튼을 눌러 주세요."
        : msg);
    } finally {
      submitBtn.disabled = false;
    }
  });

  // Complete Mandatory Referrer Onboarding Form (empty defaults to bestwinner167@gmail.com)
  document.getElementById("completeRefForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = document.getElementById("completeRefBtn");
    const nick = document.getElementById("onboardNickname").value.trim();
    const refInput = document.getElementById("onboardReferrer").value.trim() || "bestwinner167@gmail.com";

    btn.disabled = true;
    btn.textContent = "추천인 검증 중...";
    try {
      const { data, error } = await supabase.rpc("complete_onetoria_registration", {
        p_nickname: nick || currentUser?.email?.split("@")[0] || "Player",
        p_ref_input: refInput,
        p_wallet: connectedWallet || null
      });
      if (error) throw error;
      if (!data?.ok) throw new Error(data?.error || "추천인 등록에 실패했습니다.");

      localStorage.removeItem("onetoria_pending_ref");
      showToast("🎉 추천인 등록 및 가입 완료! 웰컴 +500 GP가 지급되었습니다!");
      await handleAuthUser(currentUser);
      closeModal();
    } catch (err) {
      setFeedback("onboardFeedback", "error", err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = "✅ 추천인 확인 및 가입 완료 (+500 GP)";
    }
  });

  document.getElementById("googleLoginBtn").addEventListener("click", async () => {
    if (!isConfigured || !supabase) {
      setFeedback("authFeedback", "error", "⚙️ Supabase 프로젝트 설정 후 Google 로그인이 활성화됩니다.");
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin }
    });
    if (error) {
      setFeedback("authFeedback", "error", `Google 로그인 오류: ${error.message}`);
    }
  });

  const doLogout = async () => {
    if (supabase) await supabase.auth.signOut();
    showToast("로그아웃되었습니다.");
    closeModal();
  };
  document.getElementById("logoutBtn")?.addEventListener("click", doLogout);
  document.getElementById("onboardLogoutBtn")?.addEventListener("click", doLogout);

  if (isConfigured && supabase) {
    supabase.auth.getSession().then(({ data }) => handleAuthUser(data?.session?.user || null));
    supabase.auth.onAuthStateChange((_event, session) => {
      handleAuthUser(session?.user || null);
    });
  }
}

async function handleAuthUser(user) {
  currentUser = user;
  const openBtn = document.getElementById("authOpenBtn");
  const openBtnLabel = openBtn.querySelector(".auth-open-label") || openBtn;
  const guestView = document.getElementById("authGuestView");
  const refView = document.getElementById("authReferrerView");
  const userView = document.getElementById("authUserView");
  const modal = document.getElementById("authModal");

  if (user) {
    const nickname = user.user_metadata?.nickname || user.user_metadata?.full_name || user.email?.split("@")[0] || "Player";
    openBtnLabel.textContent = `👤 ${nickname}`;
    guestView.style.display = "none";

    // Check if mandatory referral registration is completed
    const profile = await loadUserAccountStats(user.id);
    if (profile && profile.registration_completed === false) {
      refView.style.display = "block";
      userView.style.display = "none";
      const nickInput = document.getElementById("onboardNickname");
      if (nickInput && !nickInput.value) nickInput.value = nickname;
      const savedRef = localStorage.getItem("onetoria_pending_ref") || "";
      const refInput = document.getElementById("onboardReferrer");
      if (refInput && savedRef && !refInput.value) refInput.value = savedRef;

      // Auto-open modal to complete mandatory referrer step
      modal.classList.add("open");
      modal.setAttribute("aria-hidden", "false");
      return;
    }

    refView.style.display = "none";
    userView.style.display = "block";
    document.getElementById("userDisplayName").textContent = profile?.nickname || nickname;
    document.getElementById("userEmailText").textContent = user.email || "";

    const wlEmail = document.getElementById("wlEmail");
    const wlNick = document.getElementById("wlNickname");
    if (wlEmail && !wlEmail.value && user.email) wlEmail.value = user.email;
    if (wlNick && !wlNick.value && nickname) wlNick.value = nickname;

    updateVaultMyBalance(user.id);
    const afterLogin = consumeAfterLogin();
    if (afterLogin) {
      showToast(afterLogin.includes("worldmap") || afterLogin.includes("myworld") ? "🗺️ 마이월드로 돌아갑니다..." : "🔓 금고로 이동합니다...");
      setTimeout(() => { window.location.href = afterLogin; }, 400);
    }
  } else {
    openBtnLabel.textContent = "로그인";
    updateVaultMyBalance(null);
    guestView.style.display = "block";
    refView.style.display = "none";
    userView.style.display = "none";
  }
}

async function loadUserAccountStats(userId) {
  let ugp = 0;
  let level = 1;
  let profileData = null;

  if (isConfigured && supabase) {
    try {
      const [{ data: profile }, { data: account }] = await Promise.all([
        supabase.from("onetoria_users").select("level, wallet_address, nickname, referral_code, registration_completed").eq("id", userId).single(),
        supabase.from("ugp_accounts").select("available_balance").eq("user_id", userId).single()
      ]);
      if (profile) {
        profileData = profile;
        level = Number(profile.level || 1);
        if (profile.nickname) document.getElementById("userDisplayName").textContent = profile.nickname;
        const refCodeEl = document.getElementById("userRefCodeVal");
        if (refCodeEl) refCodeEl.textContent = profile.referral_code || "-";
      }
      if (account) {
        ugp = Number(account.available_balance || 0);
      }
    } catch (_) { /* ignore */ }
  }

  const policy = LEVEL_POLICIES.find((p) => p.level === level) || LEVEL_POLICIES[0];
  document.getElementById("userUgpVal").textContent = `${ugp.toLocaleString()} GP`;
  document.getElementById("userLevelVal").textContent = `Lv.${policy.level} ${policy.name}`;
  return profileData;
}

/* ============================================================
   9.5 Hero Vault (금고) — 출금 · 충전 링크 & 실시간 잔액
   ============================================================ */
const VAULT_ADDRESS = "0x50b15285c20595DF6fE256FBEd55b4634AC3e54A";
const VAULT_USDT_ADDRESS = "0x9e5AAC1Ba1a2e6aEd6b32689DFcF62A509Ca96f3";
const VAULT_USDT_DECIMALS = 18;
const OPBNB_RPC_URLS = [
  "https://opbnb-mainnet-rpc.bnbchain.org",
  "https://opbnb.publicnode.com"
];
const AFTER_LOGIN_KEY = "onetoria_after_login";
const AFTER_LOGIN_TTL_MS = 30 * 60 * 1000;

function rememberAfterLogin(url) {
  try {
    localStorage.setItem(AFTER_LOGIN_KEY, JSON.stringify({ url, at: Date.now() }));
  } catch (_) { /* storage blocked */ }
}

function consumeAfterLogin() {
  try {
    const raw = localStorage.getItem(AFTER_LOGIN_KEY);
    if (!raw) return null;
    localStorage.removeItem(AFTER_LOGIN_KEY);
    const { url, at } = JSON.parse(raw);
    if (!url || Date.now() - Number(at || 0) > AFTER_LOGIN_TTL_MS) return null;
    // 같은 사이트의 마이페이지로만 이동 허용
    const target = new URL(url, window.location.origin);
    // 같은 사이트의 마이페이지·마이월드(게임/랜딩)로만 이동 허용
    if (target.origin !== window.location.origin || !/^\/(mypage|myworld|games\/worldmap)(\.html)?$/.test(target.pathname)) return null;
    return target.pathname + target.search + target.hash;
  } catch (_) {
    return null;
  }
}

/* ============================================================
   모바일 최적화: 긴 보조 블록 접기(더 보기) · FAQ 기본 접힘
   ============================================================ */
const MOBILE_FOLDS = [
  ["#exchange-flow .flow-hub", 560],
  ["#ecosystem .assets-grid", 520],
  ["#treasury .treasury-grid", 560],
  ["#developers .code-window", 340],
  ["#dao .proposals-box", 560],
  ["#onut-bank .onut-contract-panel", 520],
  ["#onut-bank .onut-benefits-panel", 360]
];

function initMobileFolds() {
  const mq = window.matchMedia("(max-width: 680px)");
  const apply = () => {
    for (const [selector, height] of MOBILE_FOLDS) {
      const el = document.querySelector(selector);
      if (!el) continue;
      let btn = el.nextElementSibling?.classList.contains("m-fold-btn") ? el.nextElementSibling : null;
      if (!mq.matches) {
        el.classList.remove("m-fold", "is-open");
        btn?.remove();
        continue;
      }
      if (btn) continue;
      if (el.scrollHeight <= height + 120) continue; // 짧으면 접지 않음
      el.classList.add("m-fold");
      el.style.setProperty("--fold-h", `${height}px`);
      btn = document.createElement("button");
      btn.type = "button";
      btn.className = "m-fold-btn";
      btn.setAttribute("aria-expanded", "false");
      btn.textContent = "더 보기";
      btn.addEventListener("click", () => {
        const open = el.classList.toggle("is-open");
        btn.setAttribute("aria-expanded", String(open));
        btn.textContent = open ? "접기" : "더 보기";
        if (!open) el.scrollIntoView({ block: "nearest", behavior: "smooth" });
      });
      el.after(btn);
    }
    if (mq.matches) {
      document.querySelectorAll("#faq details.faq-item[open]").forEach((d) => {
        if (!d.dataset.mClosed) { d.open = false; d.dataset.mClosed = "1"; }
      });
    }
  };
  apply();
  mq.addEventListener?.("change", apply);
}

const ONUT_BANK_ADDRESS = "0x81A0C88bDA7644138C1D84Ca9F2648364220bB02";

function formatUsdt2(raw) {
  const base = 10n ** BigInt(VAULT_USDT_DECIMALS);
  const cents = (raw * 100n) / base;
  const whole = cents / 100n;
  const frac = (cents % 100n).toString().padStart(2, "0");
  return `${whole.toLocaleString("en-US")}.${frac}`;
}

// 금고(P·USDT Vault) + ONUT Bank 의 USDT 잔액을 합산해 표시
async function fetchVaultReserve() {
  const valueEl = document.getElementById("vaultReserveUsdt");
  const splitEl = document.getElementById("vaultReserveSplit");
  const led = document.getElementById("vaultLed");
  if (!valueEl) return;
  const balanceCall = (owner, id) => ({
    jsonrpc: "2.0",
    id,
    method: "eth_call",
    params: [{ to: VAULT_USDT_ADDRESS, data: "0x70a08231" + owner.slice(2).toLowerCase().padStart(64, "0") }, "latest"]
  });
  for (const rpc of OPBNB_RPC_URLS) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 7000);
      const res = await fetch(rpc, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify([balanceCall(VAULT_ADDRESS, 1), balanceCall(ONUT_BANK_ADDRESS, 2)]),
        signal: ctrl.signal
      });
      clearTimeout(timer);
      const json = await res.json();
      if (!Array.isArray(json)) continue;
      const byId = Object.fromEntries(json.map((r) => [r.id, r.result]));
      if (!/^0x[0-9a-f]+$/i.test(byId[1] || "") || !/^0x[0-9a-f]+$/i.test(byId[2] || "")) continue;
      const vaultRaw = BigInt(byId[1]);
      const bankRaw = BigInt(byId[2]);
      valueEl.textContent = `${formatUsdt2(vaultRaw + bankRaw)} USDT`;
      valueEl.title = `금고 ${formatUsdt2(vaultRaw)} USDT + ONUT Bank ${formatUsdt2(bankRaw)} USDT · opBNB 실시간 조회`;
      if (splitEl) splitEl.textContent = `금고 ${formatUsdt2(vaultRaw)} + ONUT Bank ${formatUsdt2(bankRaw)}`;
      if (led) { led.classList.add("on"); led.classList.remove("off"); }
      return;
    } catch (_) { /* try next rpc */ }
  }
  valueEl.textContent = "opBNBScan 확인 ↗";
  valueEl.style.cursor = "pointer";
  valueEl.onclick = () => window.open(`https://opbnbscan.com/address/${VAULT_ADDRESS}`, "_blank", "noopener");
  if (splitEl) splitEl.textContent = "";
  if (led) led.classList.add("off");
}

async function updateVaultMyBalance(userId) {
  const el = document.getElementById("vaultMyBalance");
  if (!el) return;
  if (!userId || !isConfigured || !supabase) {
    el.textContent = "로그인 필요";
    return;
  }
  try {
    const { data } = await supabase.from("economy_accounts").select("gp_balance").eq("user_id", userId).single();
    const gp = Number(data?.gp_balance ?? 0);
    el.textContent = `${gp.toLocaleString()} GP`;
    el.title = "금고는 USDT → GP 충전 전용입니다 (출금 없음)";
  } catch (_) {
    el.textContent = "-";
  }
}

function initVault() {
  const vault = document.getElementById("heroVault");
  if (!vault) return;

  vault.querySelectorAll("[data-vault-action]").forEach((link) => {
    link.addEventListener("click", (e) => {
      // 새 탭/창 열기(ctrl·cmd·중간 클릭)는 브라우저 기본 동작 유지
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const href = link.getAttribute("href");
      const label = "USDT → GP 충전";
      e.preventDefault();

      // 로그인 전: 로그인 창을 띄우고, 로그인 완료 후 해당 금고 화면으로 자동 이동
      if (isConfigured && supabase && !currentUser) {
        rememberAfterLogin(href);
        document.getElementById("authOpenBtn")?.click();
        showToast(`🔐 로그인하면 바로 ${label} 화면으로 이동합니다.`);
        return;
      }

      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      link.classList.add("is-loading");
      vault.classList.add("is-opening");
      setTimeout(() => { window.location.href = href; }, reduce ? 0 : 650);
    });
  });

  // bfcache로 뒤로가기 시 열린 상태 초기화
  window.addEventListener("pageshow", () => {
    vault.classList.remove("is-opening");
    vault.querySelectorAll(".is-loading").forEach((el) => el.classList.remove("is-loading"));
  });

  // 마이페이지 게스트 화면에서 넘어온 경우 로그인 창 자동 오픈
  const params = new URLSearchParams(window.location.search);
  if (params.get("login") === "1") {
    // ?next=/games/worldmap.html — 로그인 후 원래 보던 게임으로 돌아가기
    const next = params.get("next");
    if (next && next.startsWith("/")) rememberAfterLogin(next);
    if (currentUser && next) {
      const to = consumeAfterLogin();
      if (to) { window.location.href = to; return; }
    }
    setTimeout(() => document.getElementById("authOpenBtn")?.click(), 300);
  }

  fetchVaultReserve();
}

/* ============================================================
   10. Misc UI
   ============================================================ */
function initMiscUI() {
  document.getElementById("mobileMenuBtn").addEventListener("click", () => {
    document.getElementById("navLinks").classList.toggle("mobile-open");
  });

  const navGroups = document.querySelectorAll("#navLinks .nav-group");
  const closeNavGroups = () => {
    navGroups.forEach((group) => {
      group.classList.remove("open");
      group.querySelector(".nav-group-trigger")?.setAttribute("aria-expanded", "false");
    });
  };

  document.querySelectorAll("#navLinks .nav-group-trigger").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      const group = button.closest(".nav-group");
      if (!group) return;
      const willOpen = !group.classList.contains("open");
      closeNavGroups();
      if (willOpen) {
        group.classList.add("open");
        button.setAttribute("aria-expanded", "true");
      }
    });
  });

  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element) || !event.target.closest(".nav-group")) {
      closeNavGroups();
    }
  });

  document.querySelectorAll("#navLinks a").forEach((a) => {
    a.addEventListener("click", () => {
      document.getElementById("navLinks").classList.remove("mobile-open");
      closeNavGroups();
    });
  });

  document.getElementById("copySdkBtn").addEventListener("click", async () => {
    const code = document.getElementById("sdkCodeBlock").innerText;
    try {
      await navigator.clipboard.writeText(code);
      showToast("📋 ONETORIA Game SDK 코드가 클립보드에 복사되었습니다!");
    } catch (_) {
      showToast("복사에 실패했습니다.");
    }
  });

  document.getElementById("refreshDaoBtn").addEventListener("click", async () => {
    await loadDaoProposals();
    showToast("🔄 DAO 거버넌스 제안을 새로고침했습니다.");
  });
}

/* ============================================================
   Bootstrap
   ============================================================ */
document.addEventListener("DOMContentLoaded", () => {
  initCalculator();
  initGameHub();
  initForms();
  initWallet();
  initAuth();
  initMiscUI();
  initVault();
  initMobileFolds();
  syncWithSupabase();
  loadEconomyPolicy({ force: true }).then((p) => {
    econPolicy = p;
    window.__onetoriaEconomyPolicy = p;
    renderCalculatorTables();
    updateCalculator();
    applyEconomyPolicyToDom(p);
    if (typeof window.__onetoriaRenderFlow === "function") window.__onetoriaRenderFlow();
  });
});
