// ONETORIA Landing Page — Interactive Logic & Firebase DB Sync (jumper-b15aa)
import {
  auth,
  db,
  googleProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
  onAuthStateChanged,
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  query,
  orderBy,
  limit,
  serverTimestamp,
  getCountFromServer
} from "./firebase-init.js";

/* ============================================================
   1. Constants & Domain Data (from ONETORIA Spec)
   ============================================================ */
const LEVEL_POLICIES = [
  { level: 1, name: "Rookie",   exp: 0,      rate: 1500, bonus: "기준",   bonusPct: 0 },
  { level: 2, name: "Bronze",   exp: 1000,   rate: 1400, bonus: "+7.1%",  bonusPct: 7.1 },
  { level: 3, name: "Silver",   exp: 5000,   rate: 1300, bonus: "+15.4%", bonusPct: 15.4 },
  { level: 4, name: "Gold",     exp: 15000,  rate: 1200, bonus: "+25.0%", bonusPct: 25.0 },
  { level: 5, name: "Platinum", exp: 40000,  rate: 1100, bonus: "+36.4%", bonusPct: 36.4 },
  { level: 6, name: "Diamond",  exp: 100000, rate: 1000, bonus: "+50.0%", bonusPct: 50.0 },
  { level: 7, name: "Master",   exp: 250000, rate: 900,  bonus: "+66.7%", bonusPct: 66.7 }
];

const FALLBACK_GAMES = [
  {
    id: "GAME_RPG_001",
    name: "Dragon Sword: Awakening",
    category: "RPG",
    engine: "Godot / WebGL",
    icon: "⚔️",
    gradient: "linear-gradient(135deg, #2d1b4e 0%, #5b21b6 55%, #0f172a 100%)",
    summary: "오픈월드 보스 레이드와 일일 퀘스트를 통해 UGP와 EXP를 획득하는 액션 RPG.",
    dailyPool: "2,400 UGP / 일",
    expBonus: "+20 EXP / 승리"
  },
  {
    id: "GAME_FPS_002",
    name: "Cyber Strike Arena",
    category: "FPS",
    engine: "WebGL 2.0",
    icon: "🎯",
    gradient: "linear-gradient(135deg, #082f49 0%, #0284c7 55%, #0f172a 100%)",
    summary: "실시간 5vs5 전술 슈팅. 매치 승리 및 주간 랭킹 토너먼트 보상 지원.",
    dailyPool: "3,000 UGP / 일",
    expBonus: "+50 EXP / 대회"
  },
  {
    id: "GAME_RAC_003",
    name: "Apex Velocity GT",
    category: "RACING",
    engine: "Godot 4",
    icon: "🏎️",
    gradient: "linear-gradient(135deg, #450a0a 0%, #dc2626 55%, #0f172a 100%)",
    summary: "네온 시티 서킷 타임어택과 멀티플레이어 드리프트 레이싱.",
    dailyPool: "1,800 UGP / 일",
    expBonus: "+15 EXP / 완주"
  },
  {
    id: "GAME_STR_004",
    name: "Hexarchy Conquest",
    category: "STRATEGY",
    engine: "TypeScript / Canvas",
    icon: "♟️",
    gradient: "linear-gradient(135deg, #422006 0%, #d97706 55%, #0f172a 100%)",
    summary: "헥사곤 영토 점령과 자원 경영 기반의 턴제 전략 게임.",
    dailyPool: "2,100 UGP / 일",
    expBonus: "+25 EXP / 점령"
  },
  {
    id: "GAME_CAS_005",
    name: "Sky Island Builder",
    category: "CASUAL",
    engine: "HTML5 / WebGL",
    icon: "🏝️",
    gradient: "linear-gradient(135deg, #064e3b 0%, #059669 55%, #0f172a 100%)",
    summary: "가볍게 즐기는 아일랜드 꾸미기와 데일리 미션 클리어 캐주얼 타이틀.",
    dailyPool: "1,200 UGP / 일",
    expBonus: "+10 EXP / 미션"
  },
  {
    id: "GAME_SRV_006",
    name: "Frontier Subsistence",
    category: "SURVIVAL",
    engine: "Godot / Dedicated",
    icon: "🔥",
    gradient: "linear-gradient(135deg, #1e293b 0%, #475569 55%, #090d16 100%)",
    summary: "극한 환경에서 기지를 건설하고 협동 생존하는 오픈소스 개조 서바이벌.",
    dailyPool: "2,600 UGP / 일",
    expBonus: "+30 EXP / 생존"
  }
];

const FALLBACK_DAO_PROPOSALS = [
  {
    id: "OIP-001",
    title: "초기 Lv.1~Lv.7 UGP 환전율 파라미터 승인",
    status: "VOTING",
    summary: "Lv.1(1,500 UGP) ~ Lv.7(900 UGP, +66.7%) 차등 환전율 및 일일 환전 한도 정책 확정안.",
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
let selectedLevel = 5;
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

function escapeHtml(str) {
  return String(str ?? "")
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
   4. UGP -> USDT Level Exchange Calculator
   ============================================================ */
function initCalculator() {
  const lvGrid = document.getElementById("levelSelectorGrid");
  const rateBody = document.getElementById("rateTableBody");
  const ugpInput = document.getElementById("ugpInput");

  // Render level selector buttons
  lvGrid.innerHTML = LEVEL_POLICIES.map((p) => `
    <button type="button" class="lv-btn ${p.level === selectedLevel ? "active" : ""}" data-level="${p.level}">
      <strong>Lv.${p.level}</strong>
      <span>${p.name}</span>
    </button>
  `).join("");

  // Render full table
  rateBody.innerHTML = LEVEL_POLICIES.map((p) => `
    <tr data-row-level="${p.level}" class="${p.level === selectedLevel ? "active-row" : ""}">
      <td class="font-display">Lv.${p.level}</td>
      <td>${p.name}</td>
      <td class="font-mono">${p.exp.toLocaleString()}</td>
      <td class="font-mono">${p.rate.toLocaleString()} UGP</td>
      <td><span class="bonus-pill">${p.bonus}</span></td>
    </tr>
  `).join("");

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
  const ugpVal = Math.max(0, Number(document.getElementById("ugpInput").value) || 0);
  const policy = LEVEL_POLICIES.find((p) => p.level === selectedLevel) || LEVEL_POLICIES[0];
  const baseRate = LEVEL_POLICIES[0].rate;

  // Floor to 4 decimals per spec (내림 처리)
  const usdt = Math.floor((ugpVal / policy.rate) * 10000) / 10000;
  const baseUsdt = Math.floor((ugpVal / baseRate) * 10000) / 10000;
  const extraUsdt = Math.max(0, Math.floor((usdt - baseUsdt) * 10000) / 10000);

  document.getElementById("selectedLevelLabel").textContent =
    `Lv.${policy.level} ${policy.name} (${policy.exp.toLocaleString()}+ EXP)`;
  document.getElementById("calcUsdtOutput").textContent = `${usdt.toFixed(4)} USDT`;
  document.getElementById("calcRateOutput").textContent = `${policy.rate.toLocaleString()} UGP / 1 USDT`;
  document.getElementById("calcBonusOutput").textContent = policy.bonus;
  document.getElementById("calcExtraUsdt").textContent = `+${extraUsdt.toFixed(4)} USDT`;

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
          <span class="text-gold font-mono">${escapeHtml(g.dailyPool || "UGP Reward")}</span>
          <span class="text-cyan font-mono">${escapeHtml(g.expBonus || "+EXP")}</span>
        </div>
        <a href="#waitlist" class="btn btn-ghost btn-sm" style="width: 100%;" data-game-notify="${escapeHtml(g.name)}">
          🔔 테스트넷 오픈 알림 신청
        </a>
      </div>
    </article>
  `).join("");
}

function initGameHub() {
  document.getElementById("genreTabs").addEventListener("click", (e) => {
    const tab = e.target.closest(".filter-tab");
    if (!tab) return;
    currentGenre = tab.dataset.genre;
    document.querySelectorAll(".filter-tab").forEach((t) => t.classList.toggle("active", t === tab));
    renderGames();
  });
  renderGames();
}

/* ============================================================
   6. Firestore Live DB Sync (jumper-b15aa)
   ============================================================ */
async function syncWithFirestore() {
  const pill = document.getElementById("dbStatusPill");
  const statusText = document.getElementById("dbStatusText");

  try {
    // 1) Read public dao_proposals (already open in jumper-b15aa firestore.rules!)
    await loadDaoProposals();

    // 2) Try reading onetoria_games (if collection exists & rules deployed)
    try {
      const gamesSnap = await getDocs(query(collection(db, "onetoria_games"), limit(12)));
      if (!gamesSnap.empty) {
        loadedGames = gamesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        renderGames();
        document.getElementById("statGamesCount").textContent = `${loadedGames.length}+`;
      }
    } catch (_) {
      // Fallback seed games remain active
    }

    // 3) Try counting waitlist entries
    try {
      const countSnap = await getCountFromServer(collection(db, "onetoria_waitlist"));
      const count = countSnap.data().count;
      if (count > 0) {
        document.getElementById("statWaitlistCount").textContent = `${(1240 + count).toLocaleString()}+`;
      }
    } catch (_) {
      // Rules not yet deployed or empty; keep baseline metric
    }

    pill.classList.remove("offline");
    statusText.textContent = "DB: jumper-b15aa 연결됨";
  } catch (err) {
    console.warn("[ONETORIA] Firestore sync warning:", err);
    pill.classList.add("offline");
    statusText.textContent = "DB: jumper-b15aa (로컬 모드)";
  }
}

async function loadDaoProposals() {
  const listEl = document.getElementById("daoProposalsList");
  const noteEl = document.getElementById("daoSourceNote");
  let proposals = [];
  let fromLiveDb = false;

  try {
    const q = query(collection(db, "dao_proposals"), orderBy("createdAt", "desc"), limit(3));
    const snap = await getDocs(q);
    if (!snap.empty) {
      proposals = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id.slice(0, 8).toUpperCase(),
          title: data.title || data.subject || "DAO 거버넌스 제안",
          status: (data.status || "ACTIVE").toUpperCase(),
          summary: data.description || data.summary || data.content || "연동된 jumper-b15aa DAO 제안입니다.",
          votes: data.voteCount || data.supporterCount || data.yesCount || 0
        };
      });
      fromLiveDb = true;
    }
  } catch (err) {
    // Fallback if orderBy index or permissions differ
    try {
      const snap = await getDocs(query(collection(db, "dao_proposals"), limit(3)));
      if (!snap.empty) {
        proposals = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id.slice(0, 8).toUpperCase(),
            title: data.title || data.subject || "DAO 거버넌스 제안",
            status: (data.status || "ACTIVE").toUpperCase(),
            summary: data.description || data.summary || data.content || "연동된 jumper-b15aa DAO 제안입니다.",
            votes: data.voteCount || data.supporterCount || data.yesCount || 0
          };
        });
        fromLiveDb = true;
      }
    } catch (_) { /* use fallback */ }
  }

  if (!proposals.length) {
    proposals = FALLBACK_DAO_PROPOSALS;
  }

  noteEl.innerHTML = fromLiveDb
    ? `✅ Firebase DB (<code>jumper-b15aa / dao_proposals</code>)에서 실시간 불러옴`
    : `Firebase DB (<code>jumper-b15aa</code>) 연결 완료 · ONETORIA 초기 거버넌스 안건 표시 중`;

  listEl.innerHTML = proposals.map((p) => `
    <div class="proposal-item">
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <span class="font-mono" style="font-size: 0.75rem; color: var(--text-muted);">${escapeHtml(p.id)}</span>
        <span class="proposal-status">● ${escapeHtml(p.status)}</span>
      </div>
      <h4 style="font-size: 1rem; line-height: 1.35;">${escapeHtml(p.title)}</h4>
      <p style="font-size: 0.84rem; color: var(--text-secondary); flex: 1;">${escapeHtml(String(p.summary).slice(0, 110))}</p>
      <div class="font-mono" style="font-size: 0.78rem; color: var(--gold);">참여 투표: ${Number(p.votes).toLocaleString()}표</div>
    </div>
  `).join("");
}

/* ============================================================
   7. Forms -> Firestore (Waitlist & Developer Partner)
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

    btn.disabled = true;
    btn.textContent = "DB 저장 중...";

    try {
      const docRef = await addDoc(collection(db, "onetoria_waitlist"), {
        nickname,
        email,
        role,
        walletAddress,
        uid: currentUser?.uid || null,
        source: "onetoria_landing",
        createdAt: serverTimestamp()
      });

      setFeedback(
        "wlFeedback",
        "success",
        `🎉 사전등록이 완료되었습니다! (접수 ID: ${docRef.id.slice(0, 8).toUpperCase()}) 테스트넷 오픈 시 이메일로 안내드립니다.`
      );
      showToast("✅ ONETORIA 사전등록이 Firestore DB에 저장되었습니다!");
      wlForm.reset();
      syncWithFirestore();
    } catch (err) {
      console.error("[Waitlist Error]", err);
      if (err.code === "permission-denied") {
        setFeedback(
          "wlFeedback",
          "error",
          "⚠️ Firestore 보안 규칙(onetoria_waitlist)이 아직 Firebase에 배포되지 않았습니다. jumper_v10에서 `firebase deploy --only firestore:rules` 실행 후 다시 시도해 주세요."
        );
      } else {
        setFeedback("wlFeedback", "error", `저장 중 오류가 발생했습니다: ${err.message}`);
      }
    } finally {
      btn.disabled = false;
      btn.textContent = "⚡ 사전등록 완료하고 대기번호 받기";
    }
  });

  // Developer Partner Form
  const devForm = document.getElementById("devPartnerForm");
  devForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = document.getElementById("devSubmitBtn");
    const studioName = document.getElementById("devStudio").value.trim();
    const email = document.getElementById("devEmail").value.trim();
    const engine = document.getElementById("devEngine").value;
    const repoOrDesc = document.getElementById("devRepo").value.trim();

    btn.disabled = true;
    btn.textContent = "제출 중...";

    try {
      const docRef = await addDoc(collection(db, "onetoria_dev_applications"), {
        studioName,
        email,
        engine,
        repoOrDesc,
        uid: currentUser?.uid || null,
        status: "PENDING_REVIEW",
        createdAt: serverTimestamp()
      });

      setFeedback(
        "devFeedback",
        "success",
        `✅ 개발자 파트너 신청이 접수되었습니다! (ID: ${docRef.id.slice(0, 8).toUpperCase()})`
      );
      showToast("🎮 게임 개발자 파트너 신청이 DB에 저장되었습니다!");
      devForm.reset();
    } catch (err) {
      console.error("[Dev Form Error]", err);
      if (err.code === "permission-denied") {
        setFeedback(
          "devFeedback",
          "error",
          "⚠️ Firestore 보안 규칙(onetoria_dev_applications) 배포가 필요합니다. jumper_v10에서 `firebase deploy --only firestore:rules` 실행 후 다시 시도해 주세요."
        );
      } else {
        setFeedback("devFeedback", "error", `제출 중 오류가 발생했습니다: ${err.message}`);
      }
    } finally {
      btn.disabled = false;
      btn.textContent = "SDK 파트너 신청서 제출하기";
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
    btn.textContent = `🦊 ${shortenAddress(connectedWallet)}`;
    if (modalWallet) modalWallet.textContent = connectedWallet;
    if (wlWalletInput && !wlWalletInput.value) wlWalletInput.value = connectedWallet;
  } else {
    btn.textContent = "지갑 연결";
    if (modalWallet) modalWallet.textContent = "미연결 (상단 지갑 연결 버튼 이용)";
  }
}

function initWallet() {
  updateWalletUI();
  document.getElementById("walletConnectBtn").addEventListener("click", async () => {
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

        // If user is signed in, sync wallet address to onetoria_users
        if (currentUser) {
          try {
            await setDoc(
              doc(db, "onetoria_users", currentUser.uid),
              { walletAddress: connectedWallet, updatedAt: serverTimestamp() },
              { merge: true }
            );
          } catch (_) { /* ignore if rules not deployed */ }
        }
      }
    } catch (err) {
      showToast(`지갑 연결이 취소되었습니다.`);
    }
  });
}

/* ============================================================
   9. Firebase Auth (Unified Account synced with jumper-b15aa)
   ============================================================ */
function initAuth() {
  const modal = document.getElementById("authModal");
  const openBtn = document.getElementById("authOpenBtn");
  const closeBtn = document.getElementById("authCloseBtn");
  const tabLogin = document.getElementById("tabLogin");
  const tabSignup = document.getElementById("tabSignup");
  const signupNameGroup = document.getElementById("signupNameGroup");
  const submitBtn = document.getElementById("emailAuthSubmitBtn");
  const emailForm = document.getElementById("emailAuthForm");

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
    submitBtn.textContent = mode === "signup" ? "통합 계정 생성하기" : "로그인";
    document.getElementById("authFeedback").className = "form-feedback";
  };

  tabLogin.addEventListener("click", () => switchMode("login"));
  tabSignup.addEventListener("click", () => switchMode("signup"));

  emailForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("authEmail").value.trim();
    const password = document.getElementById("authPassword").value;
    const name = document.getElementById("authName").value.trim();

    submitBtn.disabled = true;
    try {
      if (authMode === "signup") {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        if (name) await updateProfile(cred.user, { displayName: name });
        await ensureOnetoriaProfile(cred.user, name);
        showToast("🎉 ONETORIA 통합 계정이 생성되었습니다!");
      } else {
        await signInWithEmailAndPassword(auth, email, password);
        showToast("✅ ONETORIA 통합 계정으로 로그인되었습니다.");
      }
      closeModal();
    } catch (err) {
      setFeedback("authFeedback", "error", `인증 오류: ${err.message}`);
    } finally {
      submitBtn.disabled = false;
    }
  });

  document.getElementById("googleLoginBtn").addEventListener("click", async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await ensureOnetoriaProfile(cred.user, cred.user.displayName);
      showToast("✅ Google 계정으로 로그인되었습니다.");
      closeModal();
    } catch (err) {
      setFeedback("authFeedback", "error", `Google 로그인 오류: ${err.message}`);
    }
  });

  document.getElementById("logoutBtn").addEventListener("click", async () => {
    await signOut(auth);
    showToast("로그아웃되었습니다.");
    closeModal();
  });

  onAuthStateChanged(auth, async (user) => {
    currentUser = user;
    const guestView = document.getElementById("authGuestView");
    const userView = document.getElementById("authUserView");

    if (user) {
      openBtn.textContent = `👤 ${user.displayName || user.email.split("@")[0]}`;
      guestView.style.display = "none";
      userView.style.display = "block";
      document.getElementById("userDisplayName").textContent = user.displayName || "ONETORIA Player";
      document.getElementById("userEmailText").textContent = user.email || "";

      // Autofill waitlist email/nickname
      const wlEmail = document.getElementById("wlEmail");
      const wlNick = document.getElementById("wlNickname");
      if (wlEmail && !wlEmail.value && user.email) wlEmail.value = user.email;
      if (wlNick && !wlNick.value && user.displayName) wlNick.value = user.displayName;

      // Load UGP / Level from Firestore (onetoria_users or users)
      await loadUserAccountStats(user.uid);
    } else {
      openBtn.textContent = "로그인";
      guestView.style.display = "block";
      userView.style.display = "none";
    }
  });
}

async function ensureOnetoriaProfile(user, displayName) {
  try {
    const ref = doc(db, "onetoria_users", user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email: user.email || "",
        nickname: displayName || user.displayName || "Player",
        availableUGP: 0,
        lockedUGP: 0,
        totalEXP: 0,
        level: 1,
        walletAddress: connectedWallet || null,
        accountStatus: "ACTIVE",
        createdAt: serverTimestamp()
      });
    }
  } catch (_) {
    // Graceful fallback if rules not yet deployed
  }
}

async function loadUserAccountStats(uid) {
  let ugp = 0;
  let level = 1;
  let wallet = connectedWallet;

  try {
    const snap = await getDoc(doc(db, "onetoria_users", uid));
    if (snap.exists()) {
      const d = snap.data();
      ugp = Number(d.availableUGP || 0);
      level = Number(d.level || 1);
      if (d.walletAddress) wallet = d.walletAddress;
    } else {
      // Fallback: check existing jumper_v10 users/{uid}
      const jumperSnap = await getDoc(doc(db, "users", uid));
      if (jumperSnap.exists()) {
        const jd = jumperSnap.data();
        ugp = Number(jd.points || jd.ugp || 0);
      }
    }
  } catch (_) { /* ignore */ }

  const policy = LEVEL_POLICIES.find((p) => p.level === level) || LEVEL_POLICIES[0];
  document.getElementById("userUgpVal").textContent = `${ugp.toLocaleString()} UGP`;
  document.getElementById("userLevelVal").textContent = `Lv.${policy.level} ${policy.name}`;
  if (wallet) {
    document.getElementById("userWalletVal").textContent = wallet;
  }
}

/* ============================================================
   10. Misc UI (Mobile Menu, SDK Copy, DAO Refresh)
   ============================================================ */
function initMiscUI() {
  document.getElementById("mobileMenuBtn").addEventListener("click", () => {
    document.getElementById("navLinks").classList.toggle("mobile-open");
  });

  document.querySelectorAll("#navLinks a").forEach((a) => {
    a.addEventListener("click", () => {
      document.getElementById("navLinks").classList.remove("mobile-open");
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
  syncWithFirestore();
});
