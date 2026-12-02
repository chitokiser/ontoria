// ONETORIA 내 지갑 연결 — 모든 페이지 상단 버튼 · 지갑 선택(Rabby / MetaMask / OKX 등) · opBNB 자동 전환
//   window.OnetoriaWallet = { address, chainId, isOpbnb, provider, connect(), disconnect(), switchToOpbnb(), openMenu() }
//   상태가 바뀌면 window 에 "onetoria:wallet" 이벤트 (detail: { address, chainId, isOpbnb, walletName })
const OPBNB = {
  chainId: "0xcc",
  chainName: "opBNB Mainnet",
  nativeCurrency: { name: "BNB", symbol: "BNB", decimals: 18 },
  rpcUrls: ["https://opbnb-mainnet-rpc.bnbchain.org"],
  blockExplorerUrls: ["https://opbnbscan.com"]
};
const STORE_KEY = "onetoria_wallet_pref"; // { rdns, address }

// WalletConnect(Reown) — 휴대폰 브라우저에서 설치된 지갑 앱과 연결
//   https://dashboard.reown.com 에서 만든 Project ID (웹에 공개되는 값, 비밀키 아님)
//   비어 있으면 WalletConnect 대신 "지갑 앱 안에서 열기" 방식으로 동작
const WALLETCONNECT_PROJECT_ID = "8757efd195422c54e412a5b6d7312b13";
const WC_RDNS = "walletconnect";
const IS_MOBILE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
const providers = new Map(); // rdns -> { info, provider }

const state = { address: "", chainId: "", provider: null, walletName: "", rdns: "" };

const short = (a) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "");
const isSub = () => /\/games\//.test(location.pathname);
const root = () => (isSub() ? "../" : "./");

function toast(msg) {
  const el = document.getElementById("toast");
  if (el) {
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("show"), 3200);
  }
}

function loadPref() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY) || "null"); } catch { return null; }
}
function savePref(p) {
  try { p ? localStorage.setItem(STORE_KEY, JSON.stringify(p)) : localStorage.removeItem(STORE_KEY); } catch { /* ignore */ }
}

/* ---------------- EIP-6963: 설치된 지갑 찾기 ---------------- */
window.addEventListener("eip6963:announceProvider", (e) => {
  const { info, provider } = e.detail || {};
  if (info?.rdns && provider) providers.set(info.rdns, { info, provider });
});
window.dispatchEvent(new Event("eip6963:requestProvider"));

function walletList() {
  const list = [...providers.values()];
  if (!list.length && window.ethereum) {
    const eth = window.ethereum;
    const name = eth.isRabby ? "Rabby Wallet" : eth.isOkxWallet ? "OKX Wallet" : eth.isTrust ? "Trust Wallet" : eth.isMetaMask ? "MetaMask" : "브라우저 지갑";
    list.push({ info: { rdns: "injected", name, icon: "" }, provider: eth });
  }
  return list;
}

/* ---------------- 연결 · 전환 · 해제 ---------------- */
let listening = null;
function bindProvider(provider) {
  if (listening === provider) return;
  if (listening?.removeListener) {
    listening.removeListener("accountsChanged", onAccounts);
    listening.removeListener("chainChanged", onChain);
  }
  listening = provider;
  provider?.on?.("accountsChanged", onAccounts);
  provider?.on?.("chainChanged", onChain);
}
function onAccounts(accs) {
  state.address = accs?.[0] || "";
  if (state.address) savePref({ rdns: state.rdns, address: state.address });
  emit();
}
function onChain(id) {
  state.chainId = String(id || "");
  emit();
}

async function switchToOpbnb(provider = state.provider) {
  if (!provider) throw new Error("지갑이 연결되지 않았습니다.");
  try {
    await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: OPBNB.chainId }] });
  } catch (err) {
    if (err?.code === 4902 || /Unrecognized chain|not added/i.test(err?.message || "")) {
      await provider.request({ method: "wallet_addEthereumChain", params: [OPBNB] });
    } else {
      throw err;
    }
  }
  state.chainId = await provider.request({ method: "eth_chainId" });
  emit();
}

async function connectWith(entry) {
  const provider = entry.provider;
  const accounts = await provider.request({ method: "eth_requestAccounts" });
  if (!accounts?.[0]) throw new Error("지갑 계정을 가져오지 못했습니다.");
  state.provider = provider;
  state.rdns = entry.info.rdns;
  state.walletName = entry.info.name;
  state.address = accounts[0];
  state.chainId = await provider.request({ method: "eth_chainId" });
  bindProvider(provider);
  savePref({ rdns: state.rdns, address: state.address });
  emit();
  if (state.chainId.toLowerCase() !== OPBNB.chainId) {
    try { await switchToOpbnb(provider); } catch { /* 사용자가 거부해도 연결은 유지 */ }
  }
  toast(`✅ ${state.walletName} 연결: ${short(state.address)}`);
  return { ...publicState() };
}

/* ---------------- WalletConnect (Reown AppKit) ---------------- */
let appKitPromise = null;
function wcEnabled() { return Boolean(WALLETCONNECT_PROJECT_ID); }

function getAppKit() {
  if (!wcEnabled()) return Promise.reject(new Error("WalletConnect가 아직 설정되지 않았습니다."));
  if (appKitPromise) return appKitPromise;
  appKitPromise = import(new URL("./vendor/appkit/entry.js", import.meta.url).href).then((m) =>
    m.createAppKit({
      adapters: [new m.EthersAdapter()],
      networks: [m.opBNB],
      defaultNetwork: m.opBNB,
      projectId: WALLETCONNECT_PROJECT_ID,
      metadata: {
        name: "ONETORIA",
        description: "ONETORIA 게임 DAO · opBNB",
        url: location.origin,
        icons: [`${location.origin}/assets/icons/icon-192.png`]
      },
      features: { analytics: false, email: false, socials: false, swaps: false, onramp: false, send: false, history: false },
      enableCoinbase: false,
      themeMode: "dark",
      themeVariables: { "--w3m-accent": "#f5c542", "--w3m-z-index": 900, "--w3m-border-radius-master": "3px" }
    })
  ).catch((err) => { appKitPromise = null; throw err; });
  return appKitPromise;
}

async function adoptAppKit(kit) {
  const provider = kit.getWalletProvider();
  const address = kit.getAddress();
  if (!provider || !address) return false;
  state.provider = provider;
  state.rdns = WC_RDNS;
  state.walletName = kit.getWalletInfo()?.name || "WalletConnect";
  state.address = address;
  try { state.chainId = String(await provider.request({ method: "eth_chainId" })); }
  catch { state.chainId = String(kit.getChainId() || ""); }
  if (/^\d+$/.test(state.chainId)) state.chainId = "0x" + Number(state.chainId).toString(16);
  bindProvider(provider);
  savePref({ rdns: WC_RDNS, address });
  emit();
  return true;
}

// AppKit 창을 열고 연결될 때까지 기다림 (창을 닫으면 CANCELLED)
async function connectWalletConnect() {
  const kit = await getAppKit();
  if (kit.getIsConnectedState() && await adoptAppKit(kit)) return { ...publicState() };
  return new Promise((resolve, reject) => {
    let settled = false;
    let opened = false;
    const unsubs = [];
    const finish = (fn) => {
      if (settled) return;
      settled = true;
      unsubs.forEach((u) => { try { u(); } catch { /* ignore */ } });
      fn();
    };
    const tryAdopt = async () => {
      if (settled || !kit.getAddress() || !kit.getWalletProvider()) return;
      if (await adoptAppKit(kit)) {
        finish(async () => {
          try { await kit.close(); } catch { /* ignore */ }
          if ((state.chainId || "").toLowerCase() !== OPBNB.chainId) {
            try { await switchToOpbnb(state.provider); } catch { /* 사용자가 거부해도 연결은 유지 */ }
          }
          toast(`✅ ${state.walletName} 연결: ${short(state.address)}`);
          resolve({ ...publicState() });
        });
      }
    };
    unsubs.push(kit.subscribeAccount(tryAdopt));
    unsubs.push(kit.subscribeProviders(tryAdopt));
    unsubs.push(kit.subscribeState((st) => {
      if (st.open) opened = true;
      else if (opened) {
        setTimeout(() => { if (!settled && !kit.getAddress()) finish(() => reject(new Error("CANCELLED"))); }, 600);
      }
    }));
    kit.open({ view: "Connect" }).catch((err) => finish(() => reject(err)));
  });
}

async function restoreWalletConnect() {
  const kit = await getAppKit();
  for (let i = 0; i < 20; i += 1) { // 최대 약 4초 세션 복원 대기
    if (kit.getAddress() && kit.getWalletProvider()) return adoptAppKit(kit);
    await new Promise((r) => setTimeout(r, 200));
  }
  return false;
}

async function connect({ silent = false } = {}) {
  const list = walletList();
  if (!list.length) {
    // 휴대폰 일반 브라우저: 설치된 지갑 앱과 WalletConnect로 바로 연결
    if (wcEnabled() && IS_MOBILE && !silent) {
      try { return await connectWalletConnect(); }
      catch (err) {
        if (err?.message === "CANCELLED") throw err;
        console.warn("[wallet] WalletConnect 실패, 앱 열기 안내로 전환", err);
      }
    }
    if (!silent) openNoWalletSheet();
    throw new Error("Web3 지갑이 설치되어 있지 않습니다.");
  }
  const pref = loadPref();
  const preferred = list.find((w) => w.info.rdns === pref?.rdns);
  if (list.length === 1 || preferred) return connectWith(preferred || list[0]);
  return new Promise((resolve, reject) => openPicker(list, resolve, reject));
}

async function disconnect() {
  if (state.rdns === WC_RDNS) {
    try { const kit = await getAppKit(); await kit.disconnect(); } catch { /* ignore */ }
  }
  try {
    await state.provider?.request?.({ method: "wallet_revokePermissions", params: [{ eth_accounts: {} }] });
  } catch { /* 지원하지 않는 지갑은 사이트 쪽 연결만 해제 */ }
  state.address = "";
  state.chainId = "";
  state.provider = null;
  savePref(null);
  emit();
  toast("🔌 지갑 연결을 해제했습니다.");
}

async function restore() {
  const pref = loadPref();
  if (!pref) return emit();
  if (pref.rdns === WC_RDNS) {
    if (wcEnabled()) { try { if (await restoreWalletConnect()) return; } catch { /* ignore */ } }
    return emit();
  }
  // EIP-6963 응답을 잠깐 기다림
  await new Promise((r) => setTimeout(r, 300));
  const entry = walletList().find((w) => w.info.rdns === pref.rdns) || walletList()[0];
  if (!entry) return emit();
  try {
    const accs = await entry.provider.request({ method: "eth_accounts" });
    if (accs?.[0]) {
      state.provider = entry.provider;
      state.rdns = entry.info.rdns;
      state.walletName = entry.info.name;
      state.address = accs[0];
      state.chainId = await entry.provider.request({ method: "eth_chainId" });
      bindProvider(entry.provider);
    }
  } catch { /* ignore */ }
  emit();
}

function publicState() {
  return {
    address: state.address,
    chainId: state.chainId,
    isOpbnb: (state.chainId || "").toLowerCase() === OPBNB.chainId,
    walletName: state.walletName
  };
}

function emit() {
  renderNav();
  window.dispatchEvent(new CustomEvent("onetoria:wallet", { detail: publicState() }));
}

/* ---------------- UI ---------------- */
function injectStyles() {
  if (document.getElementById("owl-style")) return;
  const st = document.createElement("style");
  st.id = "owl-style";
  st.textContent = `
    .owl-btn{display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border-radius:999px;border:1px solid rgba(0,229,255,.45);background:rgba(0,229,255,.08);color:#e2f8ff;font-weight:800;font-size:.8rem;cursor:pointer;white-space:nowrap;font-family:inherit}
    .owl-btn:hover{background:rgba(0,229,255,.16)}
    .owl-btn.on{border-color:rgba(16,185,129,.55);background:rgba(16,185,129,.1)}
    .owl-btn.warn{border-color:rgba(245,197,66,.6);background:rgba(245,197,66,.1);color:#ffe07d}
    .owl-dot{width:8px;height:8px;border-radius:50%;background:#10b981;box-shadow:0 0 8px #10b981}
    .owl-btn.warn .owl-dot{background:#f5c542;box-shadow:0 0 8px #f5c542}
    .owl-wrap{position:relative}
    .owl-menu{position:absolute;right:0;top:calc(100% + 8px);z-index:500;width:290px;padding:12px;border-radius:14px;background:#0a1224;border:1px solid rgba(255,255,255,.12);box-shadow:0 20px 50px rgba(0,0,0,.6);color:#e2e8f0;font-size:.82rem}
    .owl-menu .owl-addr{font-family:'JetBrains Mono',monospace;font-size:.76rem;word-break:break-all;color:#fff;margin:4px 0 8px}
    .owl-menu .owl-net{font-size:.76rem;margin-bottom:10px}
    .owl-menu button,.owl-menu a{display:block;width:100%;text-align:left;padding:8px 10px;margin-top:4px;border-radius:9px;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.04);color:#e2e8f0;font-size:.8rem;cursor:pointer;text-decoration:none;font-family:inherit}
    .owl-menu button:hover,.owl-menu a:hover{border-color:rgba(0,229,255,.5)}
    .owl-menu .danger{color:#fda4af}
    .owl-sheet-bg{position:fixed;inset:0;z-index:600;background:rgba(2,5,12,.72);display:flex;align-items:center;justify-content:center;padding:16px}
    .owl-sheet{width:100%;max-width:380px;background:#0a1224;border:1px solid rgba(0,229,255,.35);border-radius:18px;padding:18px;color:#e2e8f0}
    .owl-sheet h3{margin:0 0 4px;font-size:1rem;color:#fff}
    .owl-sheet p{margin:0 0 12px;font-size:.8rem;color:#94a3b8;line-height:1.5}
    .owl-w{display:flex;align-items:center;gap:10px;width:100%;padding:11px 12px;margin-top:8px;border-radius:12px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);color:#fff;font-weight:700;cursor:pointer;font-family:inherit;font-size:.9rem}
    .owl-w:hover{border-color:#00e5ff}
    .owl-w img{width:28px;height:28px;border-radius:8px}
    .owl-close{margin-top:12px;width:100%;padding:9px;border-radius:10px;border:0;background:rgba(255,255,255,.06);color:#cbd5e1;cursor:pointer;font-family:inherit}
    .owl-w-primary{flex-direction:column;align-items:flex-start;gap:2px;border-color:rgba(245,197,66,.55);background:rgba(245,197,66,.12);color:#ffe07d}
    .owl-w-primary small{font-size:.74rem;font-weight:500;color:#94a3b8}
    .owl-or{margin:14px 0 2px!important;font-size:.76rem!important;text-align:center}
    .owl-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    .owl-grid .owl-w{margin-top:0;min-height:46px;font-size:.84rem}
    a.owl-w{text-decoration:none}
    @media (max-width:520px){.owl-btn .owl-label,.owl-btn .owl-a1{display:none}.owl-btn{padding:7px 10px}.owl-menu{position:fixed;left:12px;right:12px;top:66px;width:auto;max-height:calc(100vh - 80px);overflow:auto}}
  `;
  document.head.appendChild(st);
}

function navMount() {
  let wrap = document.getElementById("owlWrap");
  if (wrap) return wrap;
  const host = document.querySelector(".nav-actions");
  if (!host) return null;
  wrap = document.createElement("div");
  wrap.id = "owlWrap";
  wrap.className = "owl-wrap";
  wrap.innerHTML = `<button type="button" class="owl-btn" id="owlBtn"></button>`;
  host.insertBefore(wrap, host.firstChild);
  wrap.querySelector("#owlBtn").addEventListener("click", (e) => {
    e.stopPropagation();
    if (!state.address) connect().catch(() => {});
    else toggleMenu();
  });
  document.addEventListener("click", (e) => {
    if (!wrap.contains(e.target)) document.getElementById("owlMenu")?.remove();
  });
  return wrap;
}

function renderNav() {
  const wrap = navMount();
  if (!wrap) return;
  const btn = wrap.querySelector("#owlBtn");
  const s = publicState();
  if (!s.address) {
    btn.className = "owl-btn";
    btn.innerHTML = `🦊 <span class="owl-label">지갑 연결</span>`;
    btn.title = "opBNB 지갑 연결";
  } else {
    btn.className = "owl-btn " + (s.isOpbnb ? "on" : "warn");
    btn.innerHTML = `<span class="owl-dot"></span><span class="font-mono"><span class="owl-a1">${s.address.slice(0, 6)}</span>…${s.address.slice(-4)}</span>`;
    btn.title = `${s.walletName || "지갑"} · ${s.address}${s.isOpbnb ? " · opBNB" : " · 네트워크 전환 필요"}`;
  }
  if (document.getElementById("owlMenu")) { document.getElementById("owlMenu").remove(); toggleMenu(); }
}

function toggleMenu() {
  const old = document.getElementById("owlMenu");
  if (old) return old.remove();
  const s = publicState();
  const menu = document.createElement("div");
  menu.id = "owlMenu";
  menu.className = "owl-menu";
  menu.innerHTML = `
    <div style="font-size:.72rem;color:#64748b;">연결된 지갑 · ${s.walletName || "Web3 지갑"}</div>
    <div class="owl-addr">${s.address}</div>
    <div class="owl-net">${s.isOpbnb ? '<span style="color:#10b981;">✅ opBNB Mainnet</span>' : `<span style="color:#ffe07d;">⚠️ 다른 네트워크 (chainId ${parseInt(s.chainId || "0", 16)})</span>`}</div>
    ${s.isOpbnb ? "" : '<button type="button" data-act="switch">🔁 opBNB로 전환</button>'}
    <button type="button" data-act="copy">📋 주소 복사</button>
    <a href="https://opbnbscan.com/address/${s.address}" target="_blank" rel="noopener">🔍 opBNBScan에서 보기 ↗</a>
    <a href="${root()}mypage.html#walletCard">👛 마이페이지 지갑 · 충전 · 출금</a>
    <button type="button" data-act="change">🔄 다른 지갑으로 변경</button>
    <button type="button" data-act="disconnect" class="danger">🔌 연결 해제</button>`;
  document.getElementById("owlWrap").appendChild(menu);
  menu.addEventListener("click", async (e) => {
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (!act) return;
    e.stopPropagation();
    menu.remove();
    if (act === "copy") { try { await navigator.clipboard.writeText(s.address); toast("📋 지갑 주소 복사 완료"); } catch { toast(s.address); } }
    if (act === "switch") switchToOpbnb().catch((err) => toast(err?.message || "네트워크 전환 실패"));
    if (act === "disconnect") disconnect();
    if (act === "change") { savePref(null); const list = walletList(); openPicker(list, () => {}, () => {}); }
  });
}

function openPicker(list, resolve, reject) {
  document.getElementById("owlSheet")?.remove();
  const bg = document.createElement("div");
  bg.id = "owlSheet";
  bg.className = "owl-sheet-bg";
  bg.innerHTML = `
    <div class="owl-sheet" role="dialog" aria-modal="true">
      <h3>🔗 연결할 지갑 선택</h3>
      <p>opBNB 네트워크로 자동 전환됩니다. USDT 충전·출금에 이 지갑을 사용해요.</p>
      ${list.map((w, i) => `<button type="button" class="owl-w" data-i="${i}">${w.info.icon ? `<img src="${w.info.icon}" alt="">` : "🦊"} ${w.info.name}</button>`).join("")}
      ${wcEnabled() ? '<button type="button" class="owl-w" data-wc="1">📱 휴대폰 지갑 앱 (WalletConnect)</button>' : ""}
      <button type="button" class="owl-close">취소</button>
    </div>`;
  document.body.appendChild(bg);
  const close = (err) => { bg.remove(); if (err) reject(err); };
  bg.addEventListener("click", async (e) => {
    if (e.target === bg || e.target.closest(".owl-close")) return close(new Error("CANCELLED"));
    const b = e.target.closest(".owl-w");
    if (!b) return;
    bg.remove();
    try { resolve(b.dataset.wc ? await connectWalletConnect() : await connectWith(list[Number(b.dataset.i)])); }
    catch (err) { toast(err?.code === 4001 ? "지갑 연결을 취소했습니다." : (err?.message || "지갑 연결 실패")); reject(err); }
  });
}

function openNoWalletSheet() {
  document.getElementById("owlSheet")?.remove();
  const bg = document.createElement("div");
  bg.id = "owlSheet";
  bg.className = "owl-sheet-bg";
  const href = location.href;
  const enc = encodeURIComponent(href);
  const bare = href.replace(/^https?:\/\//, "");
  // 지갑 앱 안의 브라우저로 이 페이지 열기 (각 지갑 공식 딥링크)
  const inApp = [
    ["🦊", "MetaMask", `https://link.metamask.io/dapp/${bare}`],
    ["🛡️", "Trust Wallet", `https://link.trustwallet.com/open_url?coin_id=60&url=${enc}`],
    ["⭕", "OKX Wallet", `okx://wallet/dapp/url?dappUrl=${enc}`],
    ["🅱️", "Bitget Wallet", `https://bkcode.vip?action=dapp&url=${enc}`],
    ["🔷", "imToken", `imtokenv2://navigate/DappView?url=${enc}`]
  ];
  const wc = wcEnabled();
  bg.innerHTML = `
    <div class="owl-sheet" role="dialog" aria-modal="true" aria-labelledby="owlSheetTitle">
      <h3 id="owlSheetTitle">${IS_MOBILE ? "📱 지갑 앱과 연결" : "Web3 지갑이 필요해요"}</h3>
      ${IS_MOBILE ? `
        ${wc ? `<button type="button" class="owl-w owl-w-primary" data-wc="1">🔗 설치된 지갑 앱으로 연결<small>MetaMask · Trust · OKX · Bitget 등 · 이 브라우저에서 그대로 사용</small></button>
        <p class="owl-or">또는 지갑 앱 안에서 ONETORIA 열기</p>` : `<p>설치된 지갑 앱을 누르면 그 앱 안에서 ONETORIA가 열리고 바로 연결됩니다.</p>`}
        <div class="owl-grid">${inApp.map(([ic, name, url]) => `<a class="owl-w owl-w-sm" href="${url}">${ic} ${name}</a>`).join("")}</div>`
      : `
        <p>PC 크롬에 Rabby 또는 MetaMask 확장 프로그램을 설치한 뒤 새로고침하세요.${wc ? " 휴대폰 지갑으로 QR을 스캔해 연결할 수도 있어요." : ""}</p>
        ${wc ? '<button type="button" class="owl-w owl-w-primary" data-wc="1">📱 휴대폰 지갑으로 연결 (QR)</button>' : ""}
        <a class="owl-w" href="https://rabby.io/" target="_blank" rel="noopener">🐰 Rabby Wallet 설치</a>
        <a class="owl-w" href="https://metamask.io/download/" target="_blank" rel="noopener">🦊 MetaMask 설치</a>`}
      <button type="button" class="owl-close">닫기</button>
    </div>`;
  document.body.appendChild(bg);
  bg.addEventListener("click", async (e) => {
    if (e.target === bg || e.target.closest(".owl-close")) return bg.remove();
    if (e.target.closest("[data-wc]")) {
      bg.remove();
      try { await connectWalletConnect(); }
      catch (err) { if (err?.message !== "CANCELLED") toast(err?.code === 4001 ? "지갑 연결을 취소했습니다." : (err?.message || "지갑 연결 실패")); }
    }
  });
}

window.OnetoriaWallet = {
  get address() { return state.address; },
  get chainId() { return state.chainId; },
  get isOpbnb() { return publicState().isOpbnb; },
  get provider() { return state.provider; },
  get walletName() { return state.walletName; },
  connect,
  disconnect,
  switchToOpbnb: () => switchToOpbnb(),
  openMenu: toggleMenu,
  hasWallet: () => walletList().length > 0
};

injectStyles();
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", restore);
else restore();
