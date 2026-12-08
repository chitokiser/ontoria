// ONETORIA 1:1 ONUT <-> Magic Stone (마정석) On-Chain Bridge Controller
// Open-Source Contract (opBNB Mainnet): 0x16Ee0f5e258e2CbE79d1A79d2d4EA50F5c63F21A
import { supabase, isConfigured } from "./supabase-init.js";

const BRIDGE_ADDRESS = "0x16Ee0f5e258e2CbE79d1A79d2d4EA50F5c63F21A";
const ONUT_TOKEN = "0x35F5Bc9c759C4C81212260021f0a9D2A1096e07B";
const OPBNB_RPC = "https://opbnb-mainnet-rpc.bnbchain.org";
const OPBNB_CHAIN_ID = "0xcc";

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
let myOnutBalance = 0n;
let vaultOnutBal = 0n;
let pendingOrders = [];
let busy = false;

function setStatus(elId, msg, isError = false, txHash = "") {
  const el = $(elId);
  if (!el) return;
  el.style.color = isError ? "#fda4af" : "#a7f3d0";
  const txHtml = /^0x[0-9a-f]{64}$/i.test(txHash)
    ? ` <a href="https://opbnbscan.com/tx/${txHash}" target="_blank" rel="noopener" style="color:#38bdf8;text-decoration:underline;">opBNBScan ↗</a>`
    : "";
  el.innerHTML = `${msg}${txHtml}`;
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
  if (!providerObj) throw new Error("지갑(Rabby / MetaMask)을 먼저 연결해 주세요.");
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

async function refreshVaultAndBalances() {
  try {
    const ethers = await getEthers();
    const rpc = new ethers.JsonRpcProvider(OPBNB_RPC);
    const bridge = new ethers.Contract(BRIDGE_ADDRESS, BRIDGE_ABI, rpc);
    const onut = new ethers.Contract(ONUT_TOKEN, ERC20_ABI, rpc);

    vaultOnutBal = await bridge.vaultOnutBalance();
    const vaultEl = $("osbVaultBalance");
    if (vaultEl) vaultEl.textContent = `${Number(vaultOnutBal).toLocaleString()} ONUT`;

    const walletAddr = window.OnetoriaWallet?.address || "";
    if (walletAddr && ethers.isAddress(walletAddr)) {
      myOnutBalance = await onut.balanceOf(walletAddr);
      const onutEl = $("osbMyOnut");
      if (onutEl) onutEl.textContent = `${Number(myOnutBalance).toLocaleString()} ONUT`;
    } else {
      const onutEl = $("osbMyOnut");
      if (onutEl) onutEl.textContent = "지갑 연결 필요";
    }
  } catch (e) {
    console.warn("[ONUT-Stone Bridge] 온체인 잔고 조회 실패:", e);
  }

  if (isConfigured && supabase) {
    const { data: sess } = await supabase.auth.getSession();
    currentUser = sess?.session?.user || null;
    if (currentUser) {
      const { data, error } = await supabase.rpc("get_my_onut_stone_bridge_status");
      if (!error && data?.ok) {
        myStoneBalance = Number(data.stoneBalance || 0);
        pendingOrders = Array.isArray(data.orders) ? data.orders.filter((o) => o.status === "PENDING") : [];
        const stEl = $("osbMyStone");
        if (stEl) stEl.textContent = `${myStoneBalance.toLocaleString()} 💎`;
        renderPendingOrders();
      } else {
        const stEl = $("osbMyStone");
        if (stEl) stEl.textContent = data?.error === "PROFILE_MISSING" ? "마이월드 캐릭터 필요" : "SQL 설치 대기";
      }
    } else {
      const stEl = $("osbMyStone");
      if (stEl) stEl.textContent = "로그인 필요";
    }
  }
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
  list.innerHTML = pendingOrders.map((o) => `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:rgba(4,10,24,0.65);border:1px solid rgba(56,189,248,0.28);font-size:0.78rem;">
      <span>💎 <strong>${Number(o.stone_amount).toLocaleString()}</strong> → 🪙 <strong>${Number(o.onut_amount).toLocaleString()} ONUT</strong> (수취지갑: ${String(o.wallet_address).slice(0, 10)}…)</span>
      <span style="display:inline-flex;gap:6px;flex-wrap:wrap;">
        <button type="button" class="btn btn-gold btn-sm js-osb-claim" data-oid="${o.id}" style="padding:4px 10px;font-size:0.72rem;">⚡ 미수령 ONUT 받기</button>
        <button type="button" class="btn btn-ghost btn-sm js-osb-cancel" data-oid="${o.id}" style="padding:4px 9px;font-size:0.72rem;">↩️ 취소·환불</button>
      </span>
    </div>
  `).join("");
  list.querySelectorAll(".js-osb-claim").forEach((btn) => {
    btn.addEventListener("click", () => claimPendingOrder(btn.dataset.oid, btn));
  });
  list.querySelectorAll(".js-osb-cancel").forEach((btn) => {
    btn.addEventListener("click", () => cancelPendingOrder(btn.dataset.oid, btn));
  });
}

async function cancelPendingOrder(orderId, btnEl) {
  if (busy) return;
  if (!window.confirm("아직 지갑으로 수령하지 않은 교환 주문을 취소하고 마정석을 전액 환불받을까요?")) return;
  const jwt = await getJwt();
  if (!jwt) {
    setStatus("osbSwapStatus", "로그인 후 이용해 주세요.", true);
    return;
  }
  busy = true;
  if (btnEl) btnEl.disabled = true;
  try {
    setStatus("osbSwapStatus", "온체인 미수령 여부 확인 및 마정석 환불 처리 중…");
    const res = await fetch("/.netlify/functions/cancel-onut-stone-order", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${jwt}` },
      body: JSON.stringify({ orderId })
    });
    const data = await res.json();
    if (!res.ok || !data?.ok) throw new Error(data?.error || "주문 취소에 실패했습니다.");
    setStatus("osbSwapStatus", `↩️ 주문 취소 완료! 💎 ${Number(data.refundedStones).toLocaleString()} 마정석이 환불되었습니다. 다른 지갑으로 전환 후 다시 신청하실 수 있습니다.`);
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
    el.textContent = "최소 100 마정석 이상 입력해 주세요 (ONUT 정수 · 수수료 3%)";
    return;
  }
  const onutOut = Math.floor((amt * 97) / 100);
  const fee = amt - onutOut;
  el.textContent = `예상 수령: ${onutOut.toLocaleString()} ONUT (수수료 ${fee.toLocaleString()} ONUT · 3%)`;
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

    setStatus("osbBuyStatus", `2/3 · ${amount.toLocaleString()} ONUT → 💎 마정석 구매 서명을 승인해 주세요…`);
    const bridgeWrite = new ethers.Contract(BRIDGE_ADDRESS, BRIDGE_ABI, signer);
    const userHash = ethers.id(currentUser.id);
    const buyTx = await bridgeWrite.buyMagicStone(BigInt(amount), userHash);
    setStatus("osbBuyStatus", "3/3 · opBNB 블록 확정 및 마정석 1:1 지급 검증 중…", false, buyTx.hash);
    const buyRec = await rpcWaitReceipt(buyTx.hash);
    if (buyRec.status === "0x0") throw new Error("온체인 마정석 구매 트랜잭션이 실패했습니다.");

    const verRes = await fetch("/.netlify/functions/verify-onut-stone-buy", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${jwt}` },
      body: JSON.stringify({ txHash: buyTx.hash })
    });
    const verData = await verRes.json();
    if (!verRes.ok || !verData?.ok) {
      throw new Error(verData?.error || "마정석 지급 검증 실패");
    }

    setStatus("osbBuyStatus", `✅ ${amount.toLocaleString()} ONUT → 💎 +${Number(verData.stoneCredited).toLocaleString()} 마정석 지급 완료!`, false, buyTx.hash);
    await refreshVaultAndBalances();
  } catch (err) {
    setStatus("osbBuyStatus", err?.shortMessage || err?.message || "마정석 구매 중 오류가 발생했습니다.", true);
  } finally {
    busy = false;
    if (btn) btn.disabled = false;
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

    setStatus("osbSwapStatus", `✅ 💎 ${Number(v.amount).toLocaleString()} 마정석 → 🪙 ${Number(v.amount).toLocaleString()} ONUT 지갑 수령 완료!`, false, claimTx.hash);
    await refreshVaultAndBalances();
  } catch (err) {
    setStatus("osbSwapStatus", err?.shortMessage || err?.message || "ONUT 수령 중 오류가 발생했습니다.", true);
  } finally {
    busy = false;
    if (btnEl) btnEl.disabled = false;
  }
}

async function handleSwapStoneToOnut() {
  if (busy) return;
  const amount = Math.floor(Number($("osbSwapAmount")?.value || 0));
  if (!Number.isSafeInteger(amount) || amount < 100) {
    setStatus("osbSwapStatus", "ONUT은 정수 토큰이므로 3% 수수료 적용 시 최소 100개 이상의 마정석을 입력해 주세요.", true);
    return;
  }
  const onutOut = Math.floor((amount * 97) / 100);
  const fee = amount - onutOut;
  const jwt = await getJwt();
  if (!jwt || !currentUser?.id) {
    setStatus("osbSwapStatus", "ONETORIA 계정 로그인 후 이용할 수 있습니다.", true);
    return;
  }
  if (BigInt(onutOut) > vaultOnutBal) {
    setStatus("osbSwapStatus", `브리지 금고 ONUT 유동성(${Number(vaultOnutBal).toLocaleString()} ONUT)이 부족합니다.`, true);
    return;
  }

  const btn = $("osbSwapBtn");
  try {
    const { address } = await getWalletSigner();
    if (!window.confirm(`💎 마정석 ${amount.toLocaleString()}개를 차감하고 수수료 3%(${fee.toLocaleString()} ONUT) 제외 후\n현재 연결된 지갑(${address})으로 🪙 ${onutOut.toLocaleString()} ONUT을 수령할까요?`)) {
      return;
    }
    setStatus("osbSwapStatus", "0/3 · 마정석 차감 및 교환 주문 생성 중…");
    const { data, error } = await supabase.rpc("request_magic_stone_to_onut", {
      p_amount: amount,
      p_wallet_address: address
    });
    if (error || !data?.ok) {
      throw new Error(data?.error || error?.message || "마정석 차감에 실패했습니다.");
    }
    await claimPendingOrder(data.orderId, btn);
  } catch (err) {
    setStatus("osbSwapStatus", err?.shortMessage || err?.message || "교환 요청 중 오류가 발생했습니다.", true);
  }
}

function initBridgeUi() {
  if (!$("onutStoneBridgePanel")) return;
  $("osbBuyBtn")?.addEventListener("click", handleBuyMagicStone);
  $("osbSwapBtn")?.addEventListener("click", handleSwapStoneToOnut);
  $("osbRefreshBtn")?.addEventListener("click", refreshVaultAndBalances);

  document.querySelectorAll("[data-osb-buy]").forEach((b) => {
    b.addEventListener("click", () => {
      const v = b.dataset.osbBuy === "MAX" ? Number(myOnutBalance) : Number(b.dataset.osbBuy);
      if ($("osbBuyAmount")) $("osbBuyAmount").value = String(Math.max(0, Math.floor(v)));
    });
  });
  $("osbSwapAmount")?.addEventListener("input", updateSwapPreview);
  document.querySelectorAll("[data-osb-swap]").forEach((b) => {
    b.addEventListener("click", () => {
      const v = b.dataset.osbSwap === "MAX" ? myStoneBalance : Number(b.dataset.osbSwap);
      if ($("osbSwapAmount")) $("osbSwapAmount").value = String(Math.max(0, Math.floor(v)));
      updateSwapPreview();
    });
  });

  window.addEventListener("onetoria:wallet", () => refreshVaultAndBalances());
  updateSwapPreview();
  refreshVaultAndBalances();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initBridgeUi);
} else {
  initBridgeUi();
}
