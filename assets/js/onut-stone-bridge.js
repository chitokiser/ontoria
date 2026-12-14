// ONETORIA Safe 2-Step Magic Stone <-> ONUT Point (1:1) <-> ONUT Token (3% fee) Bridge Controller
// Open-Source Contract (opBNB Mainnet): 0x16Ee0f5e258e2CbE79d1A79d2d4EA50F5c63F21A
import { supabase, isConfigured } from "./supabase-init.js";

const BRIDGE_ADDRESS = "0x16Ee0f5e258e2CbE79d1A79d2d4EA50F5c63F21A";
const ONUT_TOKEN = "0x35F5Bc9c759C4C81212260021f0a9D2A1096e07B";
const OPBNB_RPC = "https://opbnb-mainnet-rpc.bnbchain.org";
const OPBNB_CHAIN_ID = "0xcc";
const TAB_LOCK_KEY = "onetoria_myworld_tab_lock_v1";

const ERC20_ABI = [
  "function balanceOf(address owner) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)"
];

const BRIDGE_ABI = [
  "function vaultOnutBalance() view returns (uint256)",
  "function buyMagicStone(uint256 onutAmount, bytes32 onetoriaUserId)",
  "function claimOnutFromMagicStone(bytes32 orderId, uint256 amount, uint256 deadline, bytes signature)"
];

let _ethers = null;
async function getEthers() {
  if (!_ethers) _ethers = await import("https://cdn.jsdelivr.net/npm/ethers@6.13.5/+esm");
  return _ethers;
}

const $ = (id) => document.getElementById(id);
let currentUser = null;
let myStoneBalance = 0;
let myOnutPoints = 0;
let myOnutBalance = 0n;
let vaultOnutBal = 0n;
let serverGameActive = false;
let pendingOrders = [];
let busy = false;

function isLocalMyWorldRunning() {
  try {
    const lock = JSON.parse(localStorage.getItem(TAB_LOCK_KEY) || "null");
    if (lock && lock.tabId && (Date.now() - Number(lock.at || 0)) < 6500) {
      return true;
    }
  } catch (_) {}
  return false;
}

function isGameActiveNow() {
  return serverGameActive || isLocalMyWorldRunning();
}

function makeRequestId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function showBridgeToast(msg, isError = false) {
  const plain = String(msg || "").replace(/<[^>]+>/g, "").trim();
  if (!plain) return;
  const existing = document.getElementById("toast");
  if (existing) {
    existing.textContent = plain;
    existing.classList.add("show");
    clearTimeout(showBridgeToast._t);
    showBridgeToast._t = setTimeout(() => existing.classList.remove("show"), 4600);
    return;
  }
  let el = document.getElementById("osbResultToast");
  if (!el) {
    el = document.createElement("div");
    el.id = "osbResultToast";
    el.style.cssText = "position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:2600;max-width:min(92vw,480px);padding:11px 16px;border-radius:12px;background:rgba(10,18,36,0.96);font-size:0.82rem;font-weight:700;box-shadow:0 14px 36px rgba(0,0,0,0.6);transition:opacity .2s;";
    document.body.appendChild(el);
  }
  el.style.border = isError ? "1px solid rgba(248,113,113,0.75)" : "1px solid rgba(52,211,153,0.75)";
  el.style.color = isError ? "#fecaca" : "#a7f3d0";
  el.style.opacity = "1";
  el.textContent = plain;
  clearTimeout(showBridgeToast._t);
  showBridgeToast._t = setTimeout(() => { el.style.opacity = "0"; }, 4600);
}

function normalizeBridgeError(err, fallback) {
  const code = err?.code;
  const raw = String(err?.shortMessage || err?.message || "");
  if (code === 4001 || /user rejected|action_rejected|denied|cancel/i.test(raw)) {
    return "⚠️ 사용자가 지갑 서명을 취소했습니다. (잔액 변동 없음)";
  }
  if (/insufficient funds for gas|insufficient funds/i.test(raw)) {
    return "❌ opBNB 네트워크 가스비(BNB)가 부족합니다. 지갑에 소량의 opBNB BNB를 충전한 뒤 다시 시도해 주세요.";
  }
  if (/already pending/i.test(raw) || code === -32002) {
    return "⏳ 지갑에 이미 대기 중인 서명 창이 있습니다. 지갑 팝업을 열어 확인해 주세요.";
  }
  return raw ? `❌ ${raw}` : `❌ ${fallback}`;
}

function setStatus(elId, msg, isError = false, txHash = "") {
  const el = $(elId);
  if (!el) return;
  const isSuccess = !isError && (/^[✅↩️]/.test(String(msg || "").trim()));
  el.style.padding = "8px 10px";
  el.style.borderRadius = "9px";
  el.style.lineHeight = "1.48";
  if (isError) {
    el.style.background = "rgba(239,68,68,0.14)";
    el.style.border = "1px solid rgba(248,113,113,0.45)";
    el.style.color = "#fecaca";
  } else if (isSuccess) {
    el.style.background = "rgba(16,185,129,0.14)";
    el.style.border = "1px solid rgba(52,211,153,0.45)";
    el.style.color = "#a7f3d0";
  } else {
    el.style.background = "rgba(56,189,248,0.10)";
    el.style.border = "1px solid rgba(56,189,248,0.34)";
    el.style.color = "#bae6fd";
  }
  const txHtml = /^0x[0-9a-f]{64}$/i.test(txHash)
    ? ` <a href="https://opbnbscan.com/tx/${txHash}" target="_blank" rel="noopener" style="color:#38bdf8;text-decoration:underline;">opBNBScan ↗</a>`
    : "";
  el.innerHTML = `${msg}${txHtml}`;
  if (isError || isSuccess) {
    showBridgeToast(msg, isError);
  }
}

async function rpcWaitReceipt(txHash) {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(OPBNB_RPC, {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_getTransactionReceipt", params: [txHash] })
      });
      const json = await res.json();
      if (json?.result?.blockNumber) return json.result;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 1200));
  }
  throw new Error("블록 확정이 지연되고 있습니다. opBNBScan에서 확인해 주세요.");
}

async function getWalletSigner() {
  const wallet = window.OnetoriaWallet;
  let providerObj = wallet?.provider || window.ethereum;
  if (!providerObj) {
    throw new Error("웹3 지갑(MetaMask / Rabby 등)이 필요합니다. ONUT 토큰 온체인 교환은 지갑 연결 후 이용할 수 있습니다.");
  }
  await providerObj.request({ method: "eth_requestAccounts" });
  const chainId = String(await providerObj.request({ method: "eth_chainId" })).toLowerCase();
  if (chainId !== OPBNB_CHAIN_ID) {
    await providerObj.request({ method: "wallet_switchEthereumChain", params: [{ chainId: OPBNB_CHAIN_ID }] });
  }
  const ethers = await getEthers();
  const browserProvider = new ethers.BrowserProvider(providerObj);
  const signer = await browserProvider.getSigner();
  return { ethers, signer, address: await signer.getAddress() };
}

async function getJwt() {
  if (!isConfigured || !supabase) return "";
  const { data } = await supabase.auth.getSession();
  currentUser = data?.session?.user || null;
  return data?.session?.access_token || "";
}

function updateGameStatusBadge() {
  const badges = [$("osbGameStateBadge"), $("osbGameStateBadgeIn")].filter(Boolean);
  const btns = [$("osbPointConvertBtn"), $("osbPointToStoneBtn")].filter(Boolean);
  const active = isGameActiveNow();
  badges.forEach((badge) => {
    const isIn = badge.id === "osbGameStateBadgeIn";
    if (active) {
      badge.style.background = "rgba(239,68,68,0.16)";
      badge.style.borderColor = "rgba(248,113,113,0.45)";
      badge.style.color = "#fca5a5";
      badge.textContent = isIn
        ? "🔴 마이월드 실행 중 · 게임을 완전히 종료해야 2단계 전환 가능"
        : "🔴 마이월드 실행 중 · 게임을 완전히 종료해야 1단계 전환 가능";
    } else {
      badge.style.background = "rgba(16,185,129,0.14)";
      badge.style.borderColor = "rgba(52,211,153,0.4)";
      badge.style.color = "#6ee7b7";
      badge.textContent = isIn
        ? "🟢 게임 종료 확인됨 · 마정석 포인트 → 마정석 1:1 전환 가능"
        : "🟢 게임 종료 확인됨 · 마정석 → 마정석 포인트 1:1 전환 가능";
    }
  });
  if (!busy) {
    btns.forEach((b) => { b.disabled = active; });
  }
}

async function refreshSupabaseStatus() {
  if (!isConfigured || !supabase) return;
  try {
    const { data: sess } = await supabase.auth.getSession();
    currentUser = sess?.session?.user || null;
    if (currentUser) {
      const { data, error } = await supabase.rpc("get_my_onut_stone_bridge_status");
      if (!error && data?.ok) {
        myStoneBalance = Number(data.stoneBalance || 0);
        myOnutPoints = Number(data.onutPoints || 0);
        serverGameActive = Boolean(data.gameActive);
        pendingOrders = Array.isArray(data.orders)
          ? data.orders.filter((o) => o.status === "APPROVED" || o.status === "PENDING" || o.status === "PENDING_REVIEW")
          : [];
        const stEl = $("osbMyStone");
        if (stEl) stEl.textContent = `${myStoneBalance.toLocaleString()} 💎`;
        const ptEl = $("osbMyOnutPoint");
        if (ptEl) ptEl.textContent = `${myOnutPoints.toLocaleString()} P`;
        updateGameStatusBadge();
        renderPendingOrders();
      } else {
        const stEl = $("osbMyStone");
        if (stEl) stEl.textContent = "조회 대기";
        const ptEl = $("osbMyOnutPoint");
        if (ptEl) ptEl.textContent = "0 P";
      }
    } else {
      const stEl = $("osbMyStone");
      if (stEl) stEl.textContent = "로그인 필요";
      const ptEl = $("osbMyOnutPoint");
      if (ptEl) ptEl.textContent = "로그인 필요";
    }
  } catch (e) {
    console.warn("[ONUT-Stone Bridge] Supabase 잔고 조회 실패:", e);
  }
}

async function refreshOnchainBalances() {
  try {
    const ethers = await getEthers();
    const rpc = new ethers.JsonRpcProvider(OPBNB_RPC);
    const bridge = new ethers.Contract(BRIDGE_ADDRESS, BRIDGE_ABI, rpc);
    const onut = new ethers.Contract(ONUT_TOKEN, ERC20_ABI, rpc);

    vaultOnutBal = await bridge.vaultOnutBalance();
    const vaultEl = $("osbVaultBalance");
    if (vaultEl) vaultEl.textContent = `${Number(vaultOnutBal).toLocaleString()} ONUT`;

    const walletAddr = window.OnetoriaWallet?.address || "";
    const warnEls = [$("osbWalletNeedNotice"), $("osbWalletNeedNoticeIn")].filter(Boolean);
    if (walletAddr && ethers.isAddress(walletAddr)) {
      myOnutBalance = await onut.balanceOf(walletAddr);
      const onutEl = $("osbMyOnut");
      if (onutEl) onutEl.textContent = `${Number(myOnutBalance).toLocaleString()} ONUT`;
      warnEls.forEach((el) => { el.style.display = "none"; });
    } else {
      const onutEl = $("osbMyOnut");
      if (onutEl) onutEl.textContent = "지갑 미연결";
      warnEls.forEach((el) => { el.style.display = "block"; });
    }
  } catch (e) {
    console.warn("[ONUT-Stone Bridge] 온체인 잔고 조회 실패:", e);
  }
}

async function refreshVaultAndBalances() {
  await Promise.all([refreshSupabaseStatus(), refreshOnchainBalances()]);
}

function renderPendingOrders() {
  const wrap = $("osbPendingOrdersWrap");
  const list = $("osbPendingOrdersList");
  if (!wrap || !list) return;
  if (!pendingOrders.length) {
    wrap.hidden = true;
    return;
  }
  wrap.hidden = false;
  list.innerHTML = pendingOrders.map((o) => {
    const isPoint = o.source_asset === "ONUT_POINT";
    const srcIcon = isPoint ? "💠 ONUT 포인트" : "💎 마정석";
    const canClaim = o.status === "APPROVED" || o.status === "PENDING";
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:rgba(4,10,24,0.65);border:1px solid rgba(56,189,248,0.28);font-size:0.78rem;">
        <span>${srcIcon} <strong>${Number(o.stone_amount).toLocaleString()}</strong> → 🪙 <strong>${Number(o.onut_amount).toLocaleString()} ONUT</strong> (수취지갑: ${String(o.wallet_address).slice(0, 10)}…)</span>
        <span style="display:inline-flex;gap:6px;flex-wrap:wrap;">
          ${canClaim ? `<button type="button" class="btn btn-gold btn-sm js-osb-claim" data-oid="${o.id}" style="padding:4px 10px;font-size:0.72rem;">⚡ 미수령 ONUT 받기</button>` : `<span style="color:#fde68a;font-size:0.72rem;">승인 대기 중</span>`}
          <button type="button" class="btn btn-ghost btn-sm js-osb-cancel" data-oid="${o.id}" data-src="${isPoint ? "ONUT_POINT" : "MAGIC_STONE"}" style="padding:4px 9px;font-size:0.72rem;">↩️ 취소·환불</button>
        </span>
      </div>
    `;
  }).join("");
  list.querySelectorAll(".js-osb-claim").forEach((btn) => {
    btn.addEventListener("click", () => claimPendingOrder(btn.dataset.oid, btn));
  });
  list.querySelectorAll(".js-osb-cancel").forEach((btn) => {
    btn.addEventListener("click", () => cancelPendingOrder(btn.dataset.oid, btn, btn.dataset.src));
  });
}

async function cancelPendingOrder(orderId, btnEl, sourceAsset) {
  if (busy) return;
  const targetLabel = sourceAsset === "ONUT_POINT" ? "ONUT 포인트" : "마정석";
  if (!window.confirm(`아직 지갑으로 수령하지 않은 교환 주문을 취소하고 ${targetLabel}를 전액 환불받을까요?`)) return;
  const jwt = await getJwt();
  if (!jwt) {
    setStatus("osbSwapStatus", "로그인 후 이용해 주세요.", true);
    return;
  }
  busy = true;
  if (btnEl) btnEl.disabled = true;
  try {
    setStatus("osbSwapStatus", `온체인 미수령 여부 확인 및 ${targetLabel} 환불 처리 중…`);
    const res = await fetch("/.netlify/functions/cancel-onut-stone-order", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${jwt}` },
      body: JSON.stringify({ orderId })
    });
    const data = await res.json();
    if (!res.ok || !data?.ok) throw new Error(data?.error || "주문 취소에 실패했습니다.");
    const refundedAmt = Number(data.refundedAmount ?? data.refundedStones ?? 0);
    const label = data.refundedAsset === "ONUT_POINT" ? "💠 ONUT 포인트" : "💎 마정석";
    setStatus("osbSwapStatus", `↩️ 주문 취소 완료! ${label} ${refundedAmt.toLocaleString()}가 환불되었습니다.`);
    await refreshVaultAndBalances();
  } catch (err) {
    setStatus("osbSwapStatus", err?.message || "주문 취소 중 오류가 발생했습니다.", true);
  } finally {
    busy = false;
    if (btnEl) btnEl.disabled = false;
  }
}

function updateSwapPreview() {
  const el = $("osbSwapPreview");
  if (!el) return;
  const amt = Math.floor(Number($("osbSwapAmount")?.value || 0));
  if (!Number.isSafeInteger(amt) || amt < 100) {
    el.textContent = "최소 100 ONUT 포인트 이상 입력해 주세요 (ONUT 정수 · 수수료 3%)";
    return;
  }
  const onutOut = Math.floor((amt * 97) / 100);
  const fee = amt - onutOut;
  el.textContent = `예상 수령: ${onutOut.toLocaleString()} ONUT 토큰 (수수료 ${fee.toLocaleString()} · 3%)`;
}

// Step 1: Magic Stone -> ONUT Point (1:1, requires MyWorld game closed, NO Web3 wallet needed)
async function handleConvertStoneToPoint() {
  if (busy) return;
  const amount = Math.floor(Number($("osbPointConvertAmount")?.value || 0));
  if (!Number.isSafeInteger(amount) || amount < 1) {
    setStatus("osbPointConvertStatus", "전환할 마정석 수량을 1 이상 정수로 입력해 주세요.", true);
    return;
  }
  if (isGameActiveNow()) {
    updateGameStatusBadge();
    setStatus("osbPointConvertStatus", "⛔ 마이월드 게임이 실행 중입니다. 게임 창을 완전히 종료한 뒤 전환해 주세요.", true);
    return;
  }
  const jwt = await getJwt();
  if (!jwt || !currentUser?.id) {
    setStatus("osbPointConvertStatus", "ONETORIA 계정 로그인 후 이용할 수 있습니다.", true);
    return;
  }
  if (amount > myStoneBalance) {
    setStatus("osbPointConvertStatus", `보유 마정석(${myStoneBalance.toLocaleString()} 💎)이 부족합니다.`, true);
    return;
  }
  if (!window.confirm(`💎 마정석 ${amount.toLocaleString()}개를 💠 ONUT 포인트 ${amount.toLocaleString()} P로 1:1 전환할까요?\n(전환된 ONUT 포인트는 게임 플레이 중에도 안전하게 ONUT 토큰으로 온체인 교환할 수 있습니다.)`)) {
    return;
  }

  busy = true;
  const btn = $("osbPointConvertBtn");
  if (btn) btn.disabled = true;
  try {
    setStatus("osbPointConvertStatus", "게임 종료 상태 확인 및 1:1 ONUT 포인트 전환 중…");
    const { data, error } = await supabase.rpc("convert_magic_stone_to_onut_point", {
      p_amount: amount,
      p_request_id: makeRequestId()
    });
    if (error || !data?.ok) {
      if (data?.error === "GAME_RUNNING") {
        serverGameActive = true;
        updateGameStatusBadge();
      }
      throw new Error(data?.message || data?.error || error?.message || "마정석 전환에 실패했습니다.");
    }
    setStatus(
      "osbPointConvertStatus",
      `✅ 💎 ${amount.toLocaleString()} 마정석 → 💠 +${amount.toLocaleString()} ONUT 포인트 전환 완료! (보유 ONUT 포인트: ${Number(data.onutPoints).toLocaleString()} P)`
    );
    await refreshVaultAndBalances();
  } catch (err) {
    setStatus("osbPointConvertStatus", err?.message || "마정석 전환 중 오류가 발생했습니다.", true);
  } finally {
    busy = false;
    updateGameStatusBadge();
  }
}

async function handleBuyMagicStone() {
  if (busy) return;
  const amount = Math.floor(Number($("osbBuyAmount")?.value || 0));
  if (!Number.isSafeInteger(amount) || amount < 1) {
    setStatus("osbBuyStatus", "구매할 ONUT 수량을 1 이상 정수로 입력해 주세요.", true);
    return;
  }
  const jwt = await getJwt();
  if (!jwt || !currentUser?.id) {
    setStatus("osbBuyStatus", "ONETORIA 계정 로그인 후 이용할 수 있습니다.", true);
    return;
  }

  busy = true;
  const btn = $("osbBuyBtn");
  if (btn) btn.disabled = true;
  try {
    setStatus("osbBuyStatus", "1/3 · 지갑 연결 및 ONUT 승인 확인 중…");
    const { ethers, signer, address } = await getWalletSigner();
    const rpc = new ethers.JsonRpcProvider(OPBNB_RPC);
    const onutRead = new ethers.Contract(ONUT_TOKEN, ERC20_ABI, rpc);
    const bal = await onutRead.balanceOf(address);
    if (bal < BigInt(amount)) {
      throw new Error(`지갑 ONUT 잔고가 부족합니다. (보유: ${Number(bal).toLocaleString()} ONUT)`);
    }

    const allowance = await onutRead.allowance(address, BRIDGE_ADDRESS);
    if (allowance < BigInt(amount)) {
      setStatus("osbBuyStatus", `1/3 · ${amount.toLocaleString()} ONUT 사용 승인 서명을 진행해 주세요…`);
      const onutWrite = new ethers.Contract(ONUT_TOKEN, ERC20_ABI, signer);
      const appTx = await onutWrite.approve(BRIDGE_ADDRESS, BigInt(amount));
      setStatus("osbBuyStatus", "1/3 · ONUT 승인 블록 확인 중…", false, appTx.hash);
      const appRec = await rpcWaitReceipt(appTx.hash);
      if (appRec.status === "0x0") throw new Error("ONUT 사용 승인이 실패했습니다.");
    }

    setStatus("osbBuyStatus", `2/3 · ${amount.toLocaleString()} ONUT → 💠 마정석 포인트 입금 서명을 승인해 주세요…`);
    const bridgeWrite = new ethers.Contract(BRIDGE_ADDRESS, BRIDGE_ABI, signer);
    const userHash = ethers.id(currentUser.id);
    const buyTx = await bridgeWrite.buyMagicStone(BigInt(amount), userHash);
    setStatus("osbBuyStatus", "3/3 · opBNB 블록 확정 및 마정석 포인트 1:1 지급 검증 중…", false, buyTx.hash);
    const buyRec = await rpcWaitReceipt(buyTx.hash);
    if (buyRec.status === "0x0") throw new Error("온체인 ONUT 입금 트랜잭션이 실패했습니다.");

    const verRes = await fetch("/.netlify/functions/verify-onut-stone-buy", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${jwt}` },
      body: JSON.stringify({ txHash: buyTx.hash })
    });
    const verData = await verRes.json();
    if (!verRes.ok || !verData?.ok) {
      throw new Error(verData?.error || "마정석 포인트 지급 검증 실패");
    }

    const credited = Number(verData.pointCredited ?? verData.stoneCredited ?? amount);
    setStatus("osbBuyStatus", `✅ ${amount.toLocaleString()} ONUT → 💠 +${credited.toLocaleString()} 마정석 포인트 지급 완료! (2단계에서 게임 종료 후 마정석으로 1:1 전환하세요)`, false, buyTx.hash);
    await refreshVaultAndBalances();
  } catch (err) {
    setStatus("osbBuyStatus", normalizeBridgeError(err, "ONUT → 마정석 포인트 입금 중 오류가 발생했습니다."), true);
  } finally {
    busy = false;
    if (btn) btn.disabled = false;
  }
}

// Reverse Step 2: Magic Stone Point (ONUT Point) -> Magic Stone (1:1, requires MyWorld game closed, NO Web3 wallet needed)
async function handleConvertPointToStone() {
  if (busy) return;
  const amount = Math.floor(Number($("osbPointToStoneAmount")?.value || 0));
  if (!Number.isSafeInteger(amount) || amount < 1) {
    setStatus("osbPointToStoneStatus", "전환할 마정석 포인트 수량을 1 이상 정수로 입력해 주세요.", true);
    return;
  }
  if (isGameActiveNow()) {
    updateGameStatusBadge();
    setStatus("osbPointToStoneStatus", "⛔ 마이월드 게임이 실행 중입니다. 게임 창을 완전히 종료한 뒤 전환해 주세요.", true);
    return;
  }
  const jwt = await getJwt();
  if (!jwt || !currentUser?.id) {
    setStatus("osbPointToStoneStatus", "ONETORIA 계정 로그인 후 이용할 수 있습니다.", true);
    return;
  }
  if (amount > myOnutPoints) {
    setStatus("osbPointToStoneStatus", `보유 마정석 포인트(${myOnutPoints.toLocaleString()} P)가 부족합니다.`, true);
    return;
  }
  if (!window.confirm(`💠 마정석 포인트 ${amount.toLocaleString()} P를 마이월드 💎 마정석 ${amount.toLocaleString()}개로 1:1 전환할까요?\n(마이월드 게임이 완전히 종료된 상태여야 안전하게 반영됩니다.)`)) {
    return;
  }

  busy = true;
  const btn = $("osbPointToStoneBtn");
  if (btn) btn.disabled = true;
  try {
    setStatus("osbPointToStoneStatus", "게임 종료 상태 확인 및 1:1 마정석 전환 중…");
    const { data, error } = await supabase.rpc("convert_onut_point_to_magic_stone", {
      p_amount: amount,
      p_request_id: makeRequestId()
    });
    if (error || !data?.ok) {
      if (data?.error === "GAME_RUNNING") {
        serverGameActive = true;
        updateGameStatusBadge();
      }
      throw new Error(data?.message || data?.error || error?.message || "마정석 전환에 실패했습니다.");
    }
    setStatus(
      "osbPointToStoneStatus",
      `✅ 💠 ${amount.toLocaleString()} 마정석 포인트 → 💎 +${amount.toLocaleString()} 마정석 전환 완료! (보유 마정석: ${Number(data.stoneBalance).toLocaleString()} 💎)`
    );
    await refreshVaultAndBalances();
  } catch (err) {
    setStatus("osbPointToStoneStatus", err?.message || "마정석 전환 중 오류가 발생했습니다.", true);
  } finally {
    busy = false;
    updateGameStatusBadge();
  }
}

async function claimPendingOrder(orderId, btnEl) {
  if (busy) return;
  const jwt = await getJwt();
  if (!jwt) {
    setStatus("osbSwapStatus", "로그인 후 이용해 주세요.", true);
    return;
  }

  busy = true;
  if (btnEl) btnEl.disabled = true;
  try {
    setStatus("osbSwapStatus", "1/3 · EIP-712 ONUT 교환 바우처 서명 발급 중…");
    const sigRes = await fetch("/.netlify/functions/sign-onut-stone-voucher", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${jwt}` },
      body: JSON.stringify({ orderId })
    });
    const v = await sigRes.json();
    if (!sigRes.ok || !v?.ok) throw new Error(v?.error || "바우처 발급 실패");

    setStatus("osbSwapStatus", `2/3 · 지갑에서 ${Number(v.amount).toLocaleString()} ONUT 수령 서명을 승인해 주세요…`);
    const { ethers, signer, address } = await getWalletSigner();
    if (address.toLowerCase() !== String(v.recipient).toLowerCase()) {
      throw new Error(`신청한 지갑(${String(v.recipient).slice(0, 10)}…)으로 전환해 주세요.`);
    }

    const bridgeWrite = new ethers.Contract(v.bridgeAddress || BRIDGE_ADDRESS, BRIDGE_ABI, signer);
    const claimTx = await bridgeWrite.claimOnutFromMagicStone(
      v.orderIdBytes32,
      BigInt(v.amount),
      BigInt(v.deadline),
      v.signature
    );
    setStatus("osbSwapStatus", "3/3 · opBNB 블록 확정 및 교환 완료 기록 중…", false, claimTx.hash);
    const rec = await rpcWaitReceipt(claimTx.hash);
    if (rec.status === "0x0") throw new Error("ONUT 수령 트랜잭션이 실패했습니다.");

    const confRes = await fetch("/.netlify/functions/confirm-onut-stone-claim", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${jwt}` },
      body: JSON.stringify({ orderId, txHash: claimTx.hash })
    });
    const confData = await confRes.json();
    if (!confRes.ok || !confData?.ok) throw new Error(confData?.error || "상태 동기화 실패");

    setStatus("osbSwapStatus", `✅ 🪙 ${Number(v.amount).toLocaleString()} ONUT 토큰 지갑 수령 완료!`, false, claimTx.hash);
    await refreshVaultAndBalances();
  } catch (err) {
    setStatus("osbSwapStatus", normalizeBridgeError(err, "ONUT 수령 중 오류가 발생했습니다."), true);
  } finally {
    busy = false;
    if (btnEl) btnEl.disabled = false;
  }
}

// Step 2: ONUT Point -> ONUT Token (3% fee, Web3 wallet required, SAFE even while playing MyWorld!)
async function handleSwapPointToOnut() {
  if (busy) return;
  const amount = Math.floor(Number($("osbSwapAmount")?.value || 0));
  if (!Number.isSafeInteger(amount) || amount < 100) {
    setStatus("osbSwapStatus", "ONUT은 정수 토큰이므로 3% 수수료 적용 시 최소 100 ONUT 포인트 이상 입력해 주세요.", true);
    return;
  }
  const onutOut = Math.floor((amount * 97) / 100);
  const fee = amount - onutOut;
  const jwt = await getJwt();
  if (!jwt || !currentUser?.id) {
    setStatus("osbSwapStatus", "ONETORIA 계정 로그인 후 이용할 수 있습니다.", true);
    return;
  }
  if (amount > myOnutPoints) {
    setStatus("osbSwapStatus", `보유 ONUT 포인트(${myOnutPoints.toLocaleString()} P)가 부족합니다. 먼저 게임을 종료하고 1단계에서 마정석을 ONUT 포인트로 전환해 주세요.`, true);
    return;
  }
  if (BigInt(onutOut) > vaultOnutBal) {
    setStatus("osbSwapStatus", `브리지 금고 ONUT 유동성(${Number(vaultOnutBal).toLocaleString()} ONUT)이 부족합니다.`, true);
    return;
  }

  const btn = $("osbSwapBtn");
  try {
    const { address } = await getWalletSigner();
    if (!window.confirm(`💠 ONUT 포인트 ${amount.toLocaleString()} P를 차감하고 수수료 3%(${fee.toLocaleString()} ONUT) 제외 후\n현재 연결된 웹3 지갑(${address})으로 🪙 ${onutOut.toLocaleString()} ONUT 토큰을 온체인 수령할까요?`)) {
      return;
    }
    setStatus("osbSwapStatus", "0/3 · ONUT 포인트 차감 및 교환 주문 생성 중…");
    const { data, error } = await supabase.rpc("request_onut_point_to_token_order", {
      p_amount: amount,
      p_wallet_address: address,
      p_request_id: makeRequestId()
    });
    if (error || !data?.ok) {
      throw new Error(data?.message || data?.error || error?.message || "ONUT 포인트 차감에 실패했습니다.");
    }
    await claimPendingOrder(data.orderId, btn);
  } catch (err) {
    setStatus("osbSwapStatus", normalizeBridgeError(err, "교환 요청 중 오류가 발생했습니다."), true);
  }
}

function setBridgeTab(dir = "out") {
  const isIn = dir === "in";
  const tabOut = $("osbTabOut");
  const tabIn = $("osbTabIn");
  const paneOut = $("osbPaneOut");
  const paneIn = $("osbPaneIn");
  if (paneOut) paneOut.style.display = isIn ? "none" : "grid";
  if (paneIn) paneIn.style.display = isIn ? "grid" : "none";
  if (tabOut) {
    tabOut.className = isIn ? "btn btn-ghost btn-sm" : "btn btn-gold btn-sm";
  }
  if (tabIn) {
    tabIn.className = isIn ? "btn btn-cyan-outline btn-sm" : "btn btn-ghost btn-sm";
    tabIn.style.background = isIn ? "rgba(56,189,248,0.18)" : "";
  }
}

function initBridgeUi() {
  if (!$("onutStoneBridgePanel")) return;
  $("osbPointConvertBtn")?.addEventListener("click", handleConvertStoneToPoint);
  $("osbBuyBtn")?.addEventListener("click", handleBuyMagicStone);
  $("osbPointToStoneBtn")?.addEventListener("click", handleConvertPointToStone);
  $("osbSwapBtn")?.addEventListener("click", handleSwapPointToOnut);
  $("osbRefreshBtn")?.addEventListener("click", refreshVaultAndBalances);
  $("osbTabOut")?.addEventListener("click", () => setBridgeTab("out"));
  $("osbTabIn")?.addEventListener("click", () => setBridgeTab("in"));

  document.querySelectorAll("[data-osb-point]").forEach((b) => {
    b.addEventListener("click", () => {
      const v = b.dataset.osbPoint === "MAX" ? myStoneBalance : Number(b.dataset.osbPoint);
      if ($("osbPointConvertAmount")) $("osbPointConvertAmount").value = String(Math.max(0, Math.floor(v)));
    });
  });
  document.querySelectorAll("[data-osb-buy]").forEach((b) => {
    b.addEventListener("click", () => {
      const v = b.dataset.osbBuy === "MAX" ? Number(myOnutBalance) : Number(b.dataset.osbBuy);
      if ($("osbBuyAmount")) $("osbBuyAmount").value = String(Math.max(0, Math.floor(v)));
    });
  });
  document.querySelectorAll("[data-osb-p2s]").forEach((b) => {
    b.addEventListener("click", () => {
      const v = b.dataset.osbP2s === "MAX" ? myOnutPoints : Number(b.dataset.osbP2s);
      if ($("osbPointToStoneAmount")) $("osbPointToStoneAmount").value = String(Math.max(0, Math.floor(v)));
    });
  });
  $("osbSwapAmount")?.addEventListener("input", updateSwapPreview);
  document.querySelectorAll("[data-osb-swap]").forEach((b) => {
    b.addEventListener("click", () => {
      const v = b.dataset.osbSwap === "MAX" ? myOnutPoints : Number(b.dataset.osbSwap);
      if ($("osbSwapAmount")) $("osbSwapAmount").value = String(Math.max(0, Math.floor(v)));
      updateSwapPreview();
    });
  });

  window.addEventListener("onetoria:wallet", () => refreshVaultAndBalances());
  window.addEventListener("onetoria:bridgeTab", (e) => {
    setBridgeTab(e?.detail?.dir === "in" ? "in" : "out");
  });
  window.addEventListener("storage", (e) => {
    if (e.key === TAB_LOCK_KEY) updateGameStatusBadge();
  });
  if (isConfigured && supabase) {
    supabase.auth.onAuthStateChange(() => {
      refreshSupabaseStatus();
    });
  }
  setInterval(updateGameStatusBadge, 4000);

  const initialDir = new URLSearchParams(location.search).get("bridge") === "in" ? "in" : "out";
  setBridgeTab(initialDir);
  updateSwapPreview();
  updateGameStatusBadge();
  refreshVaultAndBalances();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initBridgeUi);
} else {
  initBridgeUi();
}
