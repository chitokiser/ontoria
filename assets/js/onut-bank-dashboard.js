const ONUT_BANK = "0x81A0C88bDA7644138C1D84Ca9F2648364220bB02";
const OPBNB_RPC = "https://opbnb-mainnet-rpc.bnbchain.org";
const SELECTORS = {
  usdtBalance: "0x482edb07",
  basePrice: "0xf86325ed",
  minimumStakingPeriod: "0x7ebed54c",
  dividendPool: "0x30d172d5",
  totalStaked: "0x817b1cd2",
  tradingUsdtLiquidity: "0xffb39093",
  availableOnutForSale: "0x46332cb6",
  onutToken: "0x1a8d3a19",
  usdtToken: "0x2f48ab7d",
  bankOnutBalance: "0x8aacf694",
  totalSupply: "0x18160ddd",
  decimals: "0x313ce567",
  buyEnabled: "0xf582d293",
  sellEnabled: "0x58197a9d",
  sellFeeBps: "0x23cbe1f3",
  stakingInfo: "0x94eecb50",
  admin: "0xf851a440",
  lastDividendDistribution: "0x229a0e5f",
  dividendDistributionEnabled: "0x350f290a",
  outstandingDividends: "0x40182110"
};
const BANK_FN = {
  stake: "0xa694fc3a",
  withdraw: "0x3ccfd60b",
  claimDividend: "0xf0fc6bca",
  fundDividendPool: "0x5688d579",
  distributeWeeklyDividend: "0x3ea57977"
};
const DIVIDEND_INTERVAL = 7n * 86400n;
const ONUT_TOKEN_ADDRESS = "0x35F5Bc9c759C4C81212260021f0a9D2A1096e07B";

const TOKEN_SELECTORS = {
  balanceOf: "0x70a08231",
  allowance: "0xdd62ed3e",
  approve: "0x095ea7b3"
};
const OPBNB_CHAIN_ID = "0xcc";
let bankMetrics = null;
let tradeWallet = { address: "", isOpbnb: false, onutBalance: null, usdtBalance: null };
let tradeBusy = false;
let stakeBusy = false;
let adminDivBusy = false;
let myStake = null; // { amount, stakedAt, elapsed, withdrawableAt, canWithdraw, claimable }

function getWord(data, index = 0) {
  const start = 2 + index * 64;
  const word = data.slice(start, start + 64);
  if (word.length !== 64) throw new Error("온체인 응답 데이터 길이가 올바르지 않습니다.");
  return BigInt(`0x${word}`);
}

async function ethCall(data, to = ONUT_BANK) {
  // opBNB 공식 RPC를 최우선으로 조회해 메타마스크 내장 RPC의 스테이킹/잔고 캐시 지연 방지
  try {
    const response = await fetch(OPBNB_RPC, {
      method: "POST",
      cache: "no-store",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: Date.now(),
        method: "eth_call",
        params: [{ to, data }, "latest"]
      })
    });
    if (response.ok) {
      const payload = await response.json();
      if (!payload.error && typeof payload.result === "string" && payload.result !== "0x") {
        return payload.result;
      }
    }
  } catch (error) {
    console.warn("[ONUT dashboard] 공개 opBNB RPC 조회 실패, 지갑 RPC로 재시도합니다.", error);
  }

  const wallet = window.OnetoriaWallet;
  if (wallet?.isOpbnb && wallet.provider?.request) {
    const res = await wallet.provider.request({
      method: "eth_call",
      params: [{ to, data }, "latest"]
    });
    if (typeof res === "string" && res !== "0x") return res;
  }

  throw new Error("컨트랙트에서 온체인 데이터를 받지 못했습니다.");
}

function formatUnits(rawAmount, decimals, fractionDigits = 4) {
  const unit = 10n ** BigInt(decimals);
  const whole = rawAmount / unit;
  const fraction = (rawAmount % unit)
    .toString()
    .padStart(decimals, "0")
    .slice(0, fractionDigits)
    .replace(/0+$/, "");
  const formattedWhole = whole.toLocaleString("en-US");
  return fraction ? `${formattedWhole}.${fraction}` : formattedWhole;
}

function formatUsdt(rawAmount, fractionDigits = 4) {
  return formatUnits(rawAmount, bankMetrics?.usdtDecimals ?? 18, fractionDigits);
}

function formatOnut(rawAmount) {
  const decimals = bankMetrics?.onutDecimals ?? 0;
  return `${formatUnits(rawAmount, decimals, Math.min(decimals, 4))} ONUT`;
}

function getAddress(data) {
  if (typeof data !== "string" || !/^0x[0-9a-f]{64}$/i.test(data)) {
    throw new Error("컨트랙트 주소 응답이 올바르지 않습니다.");
  }
  return `0x${data.slice(-40)}`;
}

function encodeUint(value) {
  return value.toString(16).padStart(64, "0");
}

function encodeAddress(address) {
  if (!/^0x[0-9a-f]{40}$/i.test(address)) throw new Error("지갑 주소가 올바르지 않습니다.");
  return address.slice(2).toLowerCase().padStart(64, "0");
}

function parseUnits(value, decimals) {
  const input = value.trim();
  if (!/^\d+(?:\.\d*)?$/.test(input)) return null;
  const [whole, inputFraction = ""] = input.split(".");
  const fraction = inputFraction.replace(/0+$/, "");
  if (fraction.length > decimals) return null;
  const unit = 10n ** BigInt(decimals);
  const fractionalAmount = decimals === 0 ? 0n : BigInt(fraction.padEnd(decimals, "0") || "0");
  return BigInt(whole) * unit + fractionalAmount;
}

function setText(id, value) {
  const node = document.getElementById(id);
  if (node) node.textContent = value;
}

function setStatus(message, failed = false) {
  const status = document.getElementById("onutBankStatus");
  if (!status) return;
  status.classList.toggle("is-error", failed);
  const label = status.querySelector("span");
  if (label) label.textContent = message;
}

function setTradeStatus(message, failed = false) {
  const status = document.getElementById("onutTradeStatus");
  if (!status) return;
  status.classList.toggle("is-error", failed);
  status.textContent = message;
}

function setTradeTxStatus(message, failed = false, txHash = "") {
  const status = document.getElementById("onutTradeTxStatus");
  const link = document.getElementById("onutTradeTxLink");
  if (!status || !link) return;
  status.classList.toggle("is-error", failed);
  const label = status.querySelector("span");
  if (label) label.textContent = message;
  const validHash = /^0x[0-9a-f]{64}$/i.test(txHash);
  link.hidden = !validHash;
  if (validHash) link.href = `https://opbnbscan.com/tx/${txHash}`;
}

async function loadBankMetrics(force = false) {
  const refreshButton = document.getElementById("onutRefreshBtn");
  if (refreshButton?.disabled && !force) return false;
  if (refreshButton) refreshButton.disabled = true;
  setStatus("온체인 데이터 조회 중…");

  try {
    const [
      usdtBalanceData, basePriceData, minimumPeriodData, dividendPoolData, totalStakedData,
      tradingLiquidityData, availableOnutData, onutTokenData, usdtTokenData,
      bankOnutBalanceData, buyEnabledData, sellEnabledData, sellFeeData,
      adminData, lastDistData, divEnabledData, outstandingData
    ] = await Promise.all([
      ethCall(SELECTORS.usdtBalance),
      ethCall(SELECTORS.basePrice),
      ethCall(SELECTORS.minimumStakingPeriod),
      ethCall(SELECTORS.dividendPool),
      ethCall(SELECTORS.totalStaked),
      ethCall(SELECTORS.tradingUsdtLiquidity),
      ethCall(SELECTORS.availableOnutForSale),
      ethCall(SELECTORS.onutToken),
      ethCall(SELECTORS.usdtToken),
      ethCall(SELECTORS.bankOnutBalance),
      ethCall(SELECTORS.buyEnabled),
      ethCall(SELECTORS.sellEnabled),
      ethCall(SELECTORS.sellFeeBps),
      ethCall(SELECTORS.admin),
      ethCall(SELECTORS.lastDividendDistribution),
      ethCall(SELECTORS.dividendDistributionEnabled),
      ethCall(SELECTORS.outstandingDividends)
    ]);

    const onutToken = getAddress(onutTokenData);
    const usdtToken = getAddress(usdtTokenData);
    const [totalSupplyData, onutDecimalsData, usdtDecimalsData] = await Promise.all([
      ethCall(SELECTORS.totalSupply, onutToken),
      ethCall(SELECTORS.decimals, onutToken),
      ethCall(SELECTORS.decimals, usdtToken)
    ]);

    const usdtBalance = getWord(usdtBalanceData);
    const basePrice = getWord(basePriceData);
    const minimumPeriod = getWord(minimumPeriodData);
    const dividendPool = getWord(dividendPoolData);
    const totalStaked = getWord(totalStakedData);
    const tradingLiquidity = getWord(tradingLiquidityData);
    const availableOnut = getWord(availableOnutData);
    const bankOnutBalance = getWord(bankOnutBalanceData);
    const totalSupply = getWord(totalSupplyData);
    const onutDecimals = Number(getWord(onutDecimalsData));
    const usdtDecimals = Number(getWord(usdtDecimalsData));
    if (onutDecimals > 18 || usdtDecimals > 18) throw new Error("지원하지 않는 토큰 소수점 설정입니다.");
    bankMetrics = {
      onutToken, usdtToken, onutDecimals, usdtDecimals,
      usdtBalance, basePrice, minimumPeriod, dividendPool, totalStaked,
      tradingLiquidity, availableOnut, bankOnutBalance, totalSupply,
      buyEnabled: getWord(buyEnabledData) !== 0n,
      sellEnabled: getWord(sellEnabledData) !== 0n,
      sellFeeBps: getWord(sellFeeData),
      admin: getAddress(adminData),
      lastDividendDistribution: getWord(lastDistData),
      dividendDistributionEnabled: getWord(divEnabledData) !== 0n,
      outstandingDividends: getWord(outstandingData)
    };
    renderContractParams();
    renderDividendPanel();

    setText("onutReserveUsdt", `$${formatUsdt(usdtBalance, 2)}`);
    setText("onutBasePrice", `${formatUsdt(basePrice, 4)} USDT`);
    setText("onutMinStakePeriod", `${minimumPeriod / 86400n}일`);
    const onutUnit = 10n ** BigInt(onutDecimals);
    const weeklyPerOnut = totalStaked > 0n && usdtBalance > 0n
      ? (usdtBalance * onutUnit) / (totalStaked * 2000n)
      : 0n;
    setText(
      "onutDividendEstimate",
      totalStaked > 0n && usdtBalance > 0n
        ? `${formatUsdt(weeklyPerOnut, 6)} USDT`
        : "산정 대기"
    );
    setText("onutBankBalance", formatOnut(bankOnutBalance));
    setText("onutTotalSupply", formatOnut(totalSupply));
    setText("onutCirculatingEstimate", formatOnut(totalSupply > bankOnutBalance ? totalSupply - bankOnutBalance : 0n));
    setText("onutTotalStaked", formatOnut(totalStaked));
    setText("onutAvailableOnut", formatOnut(availableOnut));
    setText("onutTradingLiquidity", `$${formatUsdt(tradingLiquidity, 2)}`);

    const target = 10_000n * (10n ** BigInt(usdtDecimals));
    const progressBasisPoints = tradingLiquidity * 10_000n / target;
    const progressPercent = Number(progressBasisPoints > 10_000n ? 10_000n : progressBasisPoints) / 100;
    const progress = document.getElementById("onutListingProgress");
    if (progress) {
      progress.setAttribute("aria-valuenow", String(Math.floor(progressPercent)));
      progress.querySelector("span").style.width = `${progressPercent}%`;
    }
    setText("onutListingBalance", `$${formatUsdt(tradingLiquidity, 2)} / $10,000`);

    const listingStatus = document.getElementById("onutListingStatus");
    if (listingStatus) {
      const reached = tradingLiquidity > target;
      listingStatus.classList.toggle("is-ready", reached);
      listingStatus.textContent = reached
        ? "거래 가능 유동성이 준비 목표를 넘었습니다. PancakeSwap 상장에는 별도 유동성 공급과 운영 절차가 필요합니다."
        : `목표까지 $${formatUsdt(target > tradingLiquidity ? target - tradingLiquidity : 0n, 2)} 남았습니다. 이 기준은 상장 준비 신호이며 자동 상장을 실행하지 않습니다.`;
    }

    const updatedAt = new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
    setStatus(`opBNB Mainnet 연결됨 · ${updatedAt} 갱신`);
    renderTradeControls();
    renderStakeControls();
    renderWalletBar();
    return true;
  } catch (error) {
    console.error("[ONUT dashboard] 은행 데이터 조회 실패:", error);
    setStatus("온체인 데이터 조회 실패 · 새로고침해 주세요", true);
    bankMetrics = null;
    for (const id of ["onutReserveUsdt", "onutBasePrice", "onutMinStakePeriod", "onutDividendEstimate", "onutListingBalance", "onutBankBalance", "onutTotalSupply", "onutCirculatingEstimate", "onutTotalStaked", "onutAvailableOnut", "onutTradingLiquidity"]) {
      setText(id, "조회 실패");
    }
    const listingStatus = document.getElementById("onutListingStatus");
    if (listingStatus) listingStatus.textContent = "RPC 응답을 확인할 수 없어 상장 목표 진행률을 표시하지 못했습니다.";
    renderTradeControls();
    return false;
  } finally {
    if (refreshButton) refreshButton.disabled = false;
  }
}

function renderTradeControls() {
  const input = document.getElementById("onutTradeAmount");
  const buyButton = document.getElementById("onutBuyButton");
  const sellButton = document.getElementById("onutSellButton");
  if (!input || !buyButton || !sellButton) return;

  input.disabled = tradeBusy;
  const amount = bankMetrics ? parseUnits(input.value, bankMetrics.onutDecimals) : null;
  const hasAmount = amount !== null && amount > 0n;
  let buyPayment = 0n;
  let sellPayment = 0n;

  if (bankMetrics) {
    const onutUnit = 10n ** BigInt(bankMetrics.onutDecimals);
    setText("onutSellFee", `${formatUnits(bankMetrics.sellFeeBps, 2, 2)}%`);
    if (hasAmount) {
      const grossPayment = amount * bankMetrics.basePrice / onutUnit;
      buyPayment = grossPayment;
      sellPayment = grossPayment - grossPayment * bankMetrics.sellFeeBps / 10_000n;
      setText("onutBuyQuote", `${formatUsdt(buyPayment, 6)} USDT`);
      setText("onutSellQuote", `${formatUsdt(sellPayment, 6)} USDT`);
    } else {
      setText("onutBuyQuote", input.value ? "수량 확인" : "수량 입력");
      setText("onutSellQuote", input.value ? "수량 확인" : "수량 입력");
    }
  } else {
    setText("onutBuyQuote", "조회 실패");
    setText("onutSellQuote", "조회 실패");
    setText("onutSellFee", "조회 실패");
  }

  const connected = Boolean(tradeWallet.address && tradeWallet.isOpbnb);
  const hasBalances = tradeWallet.onutBalance !== null && tradeWallet.usdtBalance !== null;
  setText("onutMyUsdtBalance", hasBalances && bankMetrics
    ? `${formatUsdt(tradeWallet.usdtBalance, 4)} USDT`
    : (tradeWallet.address && tradeWallet.isOpbnb ? "조회 중…" : "지갑 연결 필요"));
  setText("onutMyOnutBalance", hasBalances
    ? formatOnut(tradeWallet.onutBalance)
    : (tradeWallet.address && tradeWallet.isOpbnb ? "조회 중…" : "지갑 연결 필요"));

  const canBuy = Boolean(
    bankMetrics && connected && hasBalances && hasAmount && !tradeBusy &&
    bankMetrics.buyEnabled && amount <= bankMetrics.availableOnut &&
    buyPayment > 0n && buyPayment <= tradeWallet.usdtBalance
  );
  const canSell = Boolean(
    bankMetrics && connected && hasBalances && hasAmount && !tradeBusy &&
    bankMetrics.sellEnabled && sellPayment > 0n &&
    amount <= tradeWallet.onutBalance && sellPayment <= bankMetrics.tradingLiquidity
  );
  buyButton.disabled = !canBuy;
  sellButton.disabled = !canSell;

  let message = "온체인 거래 상태를 확인할 수 없습니다. 새로고침해 주세요.";
  if (bankMetrics) {
    if (!tradeWallet.address) message = "매수·매도하려면 먼저 지갑을 연결하세요.";
    else if (!tradeWallet.isOpbnb) message = "거래하려면 지갑 네트워크를 opBNB Mainnet으로 전환하세요.";
    else if (!hasBalances) message = "지갑 잔고를 조회 중이거나 조회에 실패했습니다.";
    else if (!bankMetrics.sellEnabled) message = "은행 컨트랙트에서 매도가 일시 중지되어 있습니다.";
    else if (bankMetrics.tradingLiquidity === 0n) message = "매도 불가: 은행의 거래 가능 USDT 유동성이 현재 0입니다.";
    else if (!bankMetrics.buyEnabled) message = "은행 컨트랙트에서 매수가 일시 중지되어 있습니다.";
    else if (hasAmount && amount > bankMetrics.availableOnut) message = "매수 수량이 은행의 판매 가능 ONUT 재고보다 많습니다.";
    else if (hasAmount && buyPayment > tradeWallet.usdtBalance) message = "매수 예상 결제액보다 지갑의 USDT 잔고가 부족합니다.";
    else if (hasAmount && amount > tradeWallet.onutBalance) message = "매도 수량보다 지갑의 ONUT 잔고가 부족합니다.";
    else if (hasAmount && sellPayment > bankMetrics.tradingLiquidity) message = "매도 예상 수령액보다 은행의 거래 가능 USDT 유동성이 부족합니다.";
    else message = `기준 가격 ${formatUsdt(bankMetrics.basePrice, 6)} USDT/ONUT · 매도 수수료 ${formatUnits(bankMetrics.sellFeeBps, 2, 2)}%`;
  }
  setTradeStatus(message);
}

async function fetchTradeWalletBalances(address) {
  const encodedAddress = encodeAddress(address);
  const [onutBalanceData, usdtBalanceData] = await Promise.all([
    ethCall(`${TOKEN_SELECTORS.balanceOf}${encodedAddress}`, bankMetrics.onutToken),
    ethCall(`${TOKEN_SELECTORS.balanceOf}${encodedAddress}`, bankMetrics.usdtToken)
  ]);
  return {
    onutBalance: getWord(onutBalanceData),
    usdtBalance: getWord(usdtBalanceData)
  };
}

async function loadTradeWallet(walletState) {
  const address = walletState?.address || "";
  tradeWallet = { address, isOpbnb: Boolean(walletState?.isOpbnb), onutBalance: null, usdtBalance: null };
  renderTradeControls();
  renderStakeControls();
  renderWalletBar();
  if (!address || !tradeWallet.isOpbnb || !bankMetrics) {
    return;
  }

  try {
    const balances = await fetchTradeWalletBalances(address);
    tradeWallet = { ...tradeWallet, ...balances };
    renderTradeControls();
    renderStakeControls();
    renderWalletBar();
  } catch (error) {
    console.error("[ONUT dashboard] 거래 지갑 잔고 조회 실패:", error);
    renderTradeControls();
    setTradeStatus("지갑 토큰 잔고 조회에 실패했습니다. 네트워크 연결을 확인해 주세요.", true);
  }
}

function wait(milliseconds) {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

async function rpcDirect(method, params) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(OPBNB_RPC, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal: controller.signal
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.result ?? null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

async function waitForReceipt(provider, txHash) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    // 1) opBNB 공식 RPC에서 직접 즉시 조회 (메타마스크 내장 RPC 지연/멈춤 우회)
    const directReceipt = await rpcDirect("eth_getTransactionReceipt", [txHash]);
    if (directReceipt && directReceipt.blockNumber) return directReceipt;

    // 2) 보조: 연결된 지갑 provider 조회
    try {
      const walletReceipt = await provider.request({
        method: "eth_getTransactionReceipt",
        params: [txHash]
      });
      if (walletReceipt && walletReceipt.blockNumber) return walletReceipt;
    } catch {
      // ignore provider polling errors
    }
    await wait(1200);
  }
  const error = new Error("트랜잭션 확인이 지연되고 있습니다. opBNBScan에서 상태를 확인해 주세요.");
  error.pendingTx = txHash;
  throw error;
}

async function simulateOnChainCall(from, to, data) {
  const res = await fetch(OPBNB_RPC, {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ from, to, data }, "latest"] })
  }).then((r) => r.json()).catch(() => null);
  if (res?.error) throw res.error;
}

async function ensureAllowance(provider, token, owner, required, label, report = setTradeTxStatus) {
  const allowanceCall = `${TOKEN_SELECTORS.allowance}${encodeAddress(owner)}${encodeAddress(ONUT_BANK)}`;
  const directAllow = await rpcDirect("eth_call", [{ to: token, data: allowanceCall }, "latest"]);
  const allowanceData = directAllow && directAllow !== "0x"
    ? directAllow
    : await ethCall(allowanceCall, token);
  if (getWord(allowanceData) >= required) return;

  const approvalData = `${TOKEN_SELECTORS.approve}${encodeAddress(ONUT_BANK)}${encodeUint(required)}`;
  report(`1/2 · ${label} 사용 승인 서명을 지갑에서 진행해 주세요…`);
  const txHash = await provider.request({
    method: "eth_sendTransaction",
    params: [{ from: owner, to: token, data: approvalData }]
  });
  if (!/^0x[0-9a-f]{64}$/i.test(txHash)) throw new Error("지갑에서 유효한 승인 트랜잭션 해시를 받지 못했습니다.");
  report(`1/2 · ${label} 사용 승인을 전송했습니다. opBNB 블록 확인 중…`, false, txHash);
  const receipt = await waitForReceipt(provider, txHash);
  if (receipt.status === "0x0") throw new Error(`${label} 사용 승인이 실패했습니다.`);

  // opBNB 공식 RPC에 승인 반영 확인
  for (let i = 0; i < 12; i += 1) {
    const checkData = await rpcDirect("eth_call", [{ to: token, data: allowanceCall }, "latest"]);
    if (checkData && checkData !== "0x" && getWord(checkData) >= required) return;
    await wait(600);
  }
}

async function assertWalletContext(provider, address) {
  const [chainId, accounts] = await Promise.all([
    provider.request({ method: "eth_chainId" }),
    provider.request({ method: "eth_accounts" })
  ]);
  if (String(chainId).toLowerCase() !== OPBNB_CHAIN_ID) throw new Error("지갑 네트워크를 opBNB Mainnet으로 전환해 주세요.");
  if (!Array.isArray(accounts) || typeof accounts[0] !== "string" || accounts[0].toLowerCase() !== address.toLowerCase()) {
    throw new Error("연결된 계정이 변경되었습니다. 지갑을 다시 연결해 주세요.");
  }
}

async function executeTrade(type) {
  if (tradeBusy) return;
  tradeBusy = true;
  setTradeTxStatus("지갑과 온체인 거래 조건을 확인 중…");
  renderTradeControls();

  try {
    const wallet = window.OnetoriaWallet;
    const provider = wallet?.provider;
    const address = wallet?.address || "";
    if (!provider?.request || !address) throw new Error("먼저 지갑을 연결해 주세요.");

    await assertWalletContext(provider, address);
    if (!await loadBankMetrics(true)) throw new Error("최신 은행 거래 상태를 조회하지 못했습니다.");

    const amount = parseUnits(document.getElementById("onutTradeAmount")?.value || "", bankMetrics.onutDecimals);
    if (amount === null || amount <= 0n) throw new Error("거래할 ONUT 수량을 정수로 입력해 주세요.");
    const onutUnit = 10n ** BigInt(bankMetrics.onutDecimals);
    const grossPayment = amount * bankMetrics.basePrice / onutUnit;
    const fee = grossPayment * bankMetrics.sellFeeBps / 10_000n;
    const sellPayment = grossPayment - fee;
    const balances = await fetchTradeWalletBalances(address);
    tradeWallet = { address, isOpbnb: true, ...balances };
    renderTradeControls();

    if (type === "buy") {
      if (!bankMetrics.buyEnabled) throw new Error("은행 컨트랙트에서 매수가 일시 중지되어 있습니다.");
      if (amount > bankMetrics.availableOnut) throw new Error("은행의 판매 가능 ONUT 재고가 부족합니다.");
      if (grossPayment <= 0n || grossPayment > tradeWallet.usdtBalance) throw new Error("매수 결제에 필요한 USDT 잔고가 부족합니다.");
      await ensureAllowance(provider, bankMetrics.usdtToken, address, grossPayment, "USDT");
    } else {
      if (!bankMetrics.sellEnabled) throw new Error("은행 컨트랙트에서 매도가 일시 중지되어 있습니다.");
      if (amount > tradeWallet.onutBalance) throw new Error("매도할 ONUT 잔고가 부족합니다.");
      if (sellPayment <= 0n || sellPayment > bankMetrics.tradingLiquidity) {
        throw new Error("은행의 거래 가능 USDT 유동성이 매도 예상 수령액보다 부족합니다.");
      }
      await ensureAllowance(provider, bankMetrics.onutToken, address, amount, "ONUT");
    }

    await assertWalletContext(provider, address);
    const txData = type === "buy"
      ? `0xd6febde8${encodeUint(amount)}${encodeUint(grossPayment)}`
      : `0xd79875eb${encodeUint(amount)}${encodeUint(sellPayment)}`;
    // opBNB 공식 RPC로 사전 검증 (지갑 내장 RPC 캐시 지연 우회)
    await simulateOnChainCall(address, ONUT_BANK, txData);

    setTradeTxStatus(type === "buy" ? "2/2 · ONUT 매수 서명을 지갑에서 승인해 주세요…" : "2/2 · ONUT 매도 서명을 지갑에서 승인해 주세요…");
    const txHash = await provider.request({
      method: "eth_sendTransaction",
      params: [{ from: address, to: ONUT_BANK, data: txData }]
    });
    if (!/^0x[0-9a-f]{64}$/i.test(txHash)) throw new Error("지갑에서 유효한 거래 트랜잭션 해시를 받지 못했습니다.");
    setTradeTxStatus("거래를 전송했습니다. opBNB 네트워크 확인 중…", false, txHash);
    const receipt = await waitForReceipt(provider, txHash);
    if (receipt.status === "0x0") throw new Error("거래가 실패했습니다. 트랜잭션 세부 정보를 확인해 주세요.");

    await loadBankMetrics(true);
    await loadTradeWallet({ address, isOpbnb: true });
    setTradeTxStatus(type === "buy" ? "ONUT 매수가 완료되었습니다." : "ONUT 매도가 완료되었습니다.", false, txHash);
  } catch (error) {
    if (error?.pendingTx) {
      setTradeTxStatus(error.message, false, error.pendingTx);
    } else {
      const rejected = error?.code === 4001 || error?.code === "4001";
      if (!rejected) console.error("[ONUT dashboard] 거래 처리 실패:", error);
      setTradeTxStatus(rejected ? "지갑 요청이 취소되었습니다." : friendlyError(error), true);
    }
  } finally {
    tradeBusy = false;
    renderTradeControls();
  }
}

function formatDuration(seconds) {
  const days = seconds / 86400n;
  if (days > 0n) return `${days}일 경과`;
  const hours = seconds / 3600n;
  return hours > 0n ? `${hours}시간 경과` : "1시간 미만";
}

const STAKE_IDS = ["onutMyStake", "onutMyShare", "onutMyStakeDuration", "onutMyWithdrawStatus", "onutMyUnlockAt", "onutMyClaimable"];
function setStakeFields(value) {
  for (const id of STAKE_IDS) setText(id, value);
}

function formatDate(seconds) {
  if (!seconds) return "—";
  return new Date(Number(seconds) * 1000).toLocaleString("ko-KR", {
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit"
  });
}

function formatRemaining(seconds) {
  if (seconds <= 0n) return "지금 가능";
  const d = seconds / 86400n;
  const h = (seconds % 86400n) / 3600n;
  const m = (seconds % 3600n) / 60n;
  if (d > 0n) return `${d}일 ${h}시간`;
  if (h > 0n) return `${h}시간 ${m}분`;
  return `${m > 0n ? m : 1n}분`;
}

function formatPercent(numerator, denominator) {
  if (!denominator || denominator === 0n) return "—";
  const bps = numerator * 1_000_000n / denominator; // 0.0001% 단위
  const whole = bps / 10_000n;
  const frac = (bps % 10_000n).toString().padStart(4, "0").replace(/0+$/, "");
  return `${whole}${frac ? "." + frac.slice(0, 2) : ""}%`;
}

function renderMyStake() {
  if (!myStake) return;
  const { amount, elapsed, withdrawableAt, canWithdraw, claimable } = myStake;
  const now = BigInt(Math.floor(Date.now() / 1000));
  const remaining = withdrawableAt > now ? withdrawableAt - now : 0n;
  setText("onutMyStake", formatOnut(amount));
  setText("onutMyShare", amount > 0n && bankMetrics?.totalStaked ? formatPercent(amount, bankMetrics.totalStaked) : (amount > 0n ? "—" : "0%"));
  setText("onutMyStakeDuration", amount > 0n ? formatDuration(elapsed) : "스테이킹 없음");
  setText("onutMyWithdrawStatus", amount === 0n ? "출금 대상 없음" : (canWithdraw ? "✅ 출금 가능" : `🔒 ${formatRemaining(remaining)} 남음`));
  setText("onutMyUnlockAt", amount > 0n ? formatDate(withdrawableAt) : "—");
  setText("onutMyClaimable", `${formatUsdt(claimable, 6)} USDT`);
}

async function loadWalletStake(walletState) {
  const address = walletState?.address || "";
  const status = document.getElementById("onutWalletStatus");
  status?.classList.remove("is-error");
  myStake = null;
  if (!address) {
    setText("onutWalletStatus", "지갑을 연결하면 스테이킹·출금·배당 청구를 이곳에서 바로 할 수 있습니다.");
    setStakeFields("—");
    renderStakeControls();
    renderWalletBar();
    return;
  }
  if (!walletState.isOpbnb) {
    setStakeFields("—");
    setText("onutWalletStatus", "지갑을 opBNB Mainnet으로 전환하면 스테이킹 정보를 조회합니다.");
    renderStakeControls();
    renderWalletBar();
    return;
  }

  setStakeFields("조회 중…");
  setText("onutWalletStatus", `${address.slice(0, 6)}…${address.slice(-4)} 지갑의 공개 데이터를 조회 중…`);

  try {
    const data = await ethCall(`${SELECTORS.stakingInfo}${encodeAddress(address)}`);
    if (data.length < 2 + 64 * 6) throw new Error("스테이킹 응답 데이터가 불완전합니다.");
    myStake = {
      amount: getWord(data, 0),
      stakedAt: getWord(data, 1),
      elapsed: getWord(data, 2),
      withdrawableAt: getWord(data, 3),
      canWithdraw: getWord(data, 4) !== 0n,
      claimable: getWord(data, 5)
    };
    renderMyStake();
    setText("onutWalletStatus", `${address.slice(0, 6)}…${address.slice(-4)} · opBNB 온체인 실시간 정보`);
  } catch (error) {
    console.error("[ONUT dashboard] 지갑 스테이킹 조회 실패:", error);
    status?.classList.add("is-error");
    setText("onutWalletStatus", "스테이킹 정보를 조회하지 못했습니다. 네트워크 연결을 확인해 주세요.");
    setStakeFields("조회 실패");
  }
  renderDividendPanel();
  renderStakeControls();
  renderWalletBar();
}

/* ---------------- 배당 패널 · 컨트랙트 파라미터 ---------------- */
function renderContractParams() {
  if (!bankMetrics) return;
  setText("onutParamPrice", `${formatUsdt(bankMetrics.basePrice, 6)} USDT / ONUT`);
  setText("onutParamFee", `${formatUnits(bankMetrics.sellFeeBps, 2, 2)}%`);
  setText("onutParamLock", `${bankMetrics.minimumPeriod / 86400n}일`);
  setText("onutRuleLock", `${bankMetrics.minimumPeriod / 86400n}일`);
  setText("onutParamTrade", `${bankMetrics.buyEnabled ? "매수 ON" : "매수 중지"} · ${bankMetrics.sellEnabled ? "매도 ON" : "매도 중지"}`);
  setText("onutParamDiv", bankMetrics.dividendDistributionEnabled ? "활성" : "일시 중지");
  const admin = bankMetrics.admin;
  setText("onutAdminAddr", admin);
  const copy = document.getElementById("onutAdminCopy");
  if (copy) copy.dataset.copy = admin;
  const scan = document.getElementById("onutAdminScan");
  if (scan) scan.href = `https://opbnbscan.com/address/${admin}`;
}

function renderDividendPanel() {
  if (!bankMetrics) return;
  const m = bankMetrics;
  setText("onutDivPool", `${formatUsdt(m.dividendPool, 4)} USDT`);
  setText("onutDivOutstanding", `${formatUsdt(m.outstandingDividends, 4)} USDT`);
  setText("onutDivTotalStaked", formatOnut(m.totalStaked));
  setText("onutDivLast", m.lastDividendDistribution ? formatDate(m.lastDividendDistribution) : "—");
  const nextAt = m.lastDividendDistribution + DIVIDEND_INTERVAL;
  setText("onutDivNextAt", `${formatDate(nextAt)} 이후 관리자 실행 시 분배`);

  const state = document.getElementById("onutDivState");
  if (state) {
    let label = "분배 활성";
    let cls = "live";
    if (!m.dividendDistributionEnabled) { label = "분배 일시 중지"; cls = "planned"; }
    else if (m.totalStaked === 0n) { label = "스테이커 대기"; cls = "planned"; }
    else if (m.dividendPool === 0n) { label = "배당풀 적립 대기"; cls = "planned"; }
    state.textContent = label;
    state.className = `onut-benefit-state ${cls}`;
  }

  const weeklyTotal = m.usdtBalance / 2000n;
  const onutUnit = 10n ** BigInt(m.onutDecimals);
  const weeklyPerOnut = m.totalStaked > 0n && m.usdtBalance > 0n
    ? (m.usdtBalance * onutUnit) / (m.totalStaked * 2000n)
    : 0n;
  setText("onutWeeklyTotalEstimate", `${formatUsdt(weeklyTotal, 4)} USDT`);
  setText(
    "onutWeeklyPerOnut",
    m.totalStaked > 0n && m.usdtBalance > 0n
      ? `${formatUsdt(weeklyPerOnut, 6)} USDT`
      : "산정 대기"
  );

  if (myStake && myStake.amount > 0n && m.totalStaked > 0n) {
    const est = (m.usdtBalance * myStake.amount) / (m.totalStaked * 2000n);
    setText("onutMyDivEstimate", `${formatUsdt(est, 4)} USDT / 주 (내 지분 ${formatPercent(myStake.amount, m.totalStaked)})`);
  } else if (window.OnetoriaWallet?.address) {
    setText("onutMyDivEstimate", "스테이킹 후 자동 계산");
  } else {
    setText("onutMyDivEstimate", "지갑 연결 시 표시");
  }
  renderAdminDividendControls();
  tickCountdown();
}

function setAdminDivTxStatus(message, failed = false, txHash = "") {
  const status = document.getElementById("onutAdminDivTxStatus");
  const link = document.getElementById("onutAdminDivTxLink");
  if (!status || !link) return;
  status.classList.toggle("is-error", failed);
  const label = status.querySelector("span");
  if (label) label.textContent = message;
  const validHash = /^0x[0-9a-f]{64}$/i.test(txHash);
  link.hidden = !validHash;
  if (validHash) link.href = `https://opbnbscan.com/tx/${txHash}`;
}

function renderAdminDividendControls() {
  const box = document.getElementById("onutAdminDivBox");
  const btn = document.getElementById("onutAdminDistributeBtn");
  const note = document.getElementById("onutAdminDivNote");
  if (!box || !btn || !note || !bankMetrics) return;

  const connected = (window.OnetoriaWallet?.address || "").toLowerCase();
  const isAdmin = Boolean(connected && bankMetrics.admin && connected === bankMetrics.admin.toLowerCase());
  box.hidden = !isAdmin;
  if (!isAdmin) return;

  const m = bankMetrics;
  const weeklyAmount = m.usdtBalance / 2000n;
  const now = BigInt(Math.floor(Date.now() / 1000));
  const nextAt = m.lastDividendDistribution + DIVIDEND_INTERVAL;
  const weekReady = now >= nextAt;
  const shortfall = weeklyAmount > m.dividendPool ? weeklyAmount - m.dividendPool : 0n;

  btn.disabled = adminDivBusy || !window.OnetoriaWallet?.isOpbnb || !m.dividendDistributionEnabled || !weekReady || m.totalStaked === 0n || weeklyAmount === 0n;
  btn.textContent = adminDivBusy
    ? "분배 실행 중…"
    : `⚡ 주간 배당 실행 (${formatUsdt(weeklyAmount, 4)} USDT)`;

  if (!window.OnetoriaWallet?.isOpbnb) {
    note.textContent = "지갑을 opBNB Mainnet으로 전환하면 이번 주 배당을 지급할 수 있습니다.";
  } else if (!weekReady) {
    note.textContent = `다음 배당 예정일(${formatDate(nextAt)}) 이후 실행할 수 있습니다.`;
  } else if (m.totalStaked === 0n) {
    note.textContent = "스테이킹 중인 ONUT가 없어 배당을 지급할 수 없습니다.";
  } else if (shortfall > 0n) {
    note.textContent = `버튼을 누르면 관리자 지갑에서 ${formatUsdt(shortfall, 4)} USDT를 배당풀에 채운 뒤 스테이커에게 즉시 지급합니다. (서명 2~3회)`;
  } else {
    note.textContent = `버튼을 누르면 이번 주 배당액 ${formatUsdt(weeklyAmount, 4)} USDT를 스테이커에게 즉시 지급합니다.`;
  }
}

async function executeAdminWeeklyDividend() {
  if (adminDivBusy || !bankMetrics) return;
  const wallet = window.OnetoriaWallet;
  const provider = wallet?.provider;
  const address = wallet?.address;
  if (!provider || !address) return;
  if (address.toLowerCase() !== bankMetrics.admin.toLowerCase()) {
    setAdminDivTxStatus("관리자 지갑으로 연결해 주세요.", true);
    return;
  }

  const m = bankMetrics;
  const weeklyAmount = m.usdtBalance / 2000n;
  if (weeklyAmount <= 0n || m.totalStaked <= 0n) {
    setAdminDivTxStatus("분배할 주간 배당액 또는 스테이킹 수량이 0입니다.", true);
    return;
  }

  adminDivBusy = true;
  renderAdminDividendControls();
  try {
    await assertWalletContext(provider, address);
    const shortfall = weeklyAmount > m.dividendPool ? weeklyAmount - m.dividendPool : 0n;

    if (shortfall > 0n) {
      setAdminDivTxStatus(`1/2 · 배당풀 부족분 ${formatUsdt(shortfall, 4)} USDT 승인 및 적립(fundDividendPool) 진행 중…`);
      await ensureAllowance(provider, m.usdtToken, address, shortfall, "USDT", setAdminDivTxStatus);
      const fundData = `${BANK_FN.fundDividendPool}${encodeUint(shortfall)}`;
      await simulateOnChainCall(address, ONUT_BANK, fundData);
      const fundTx = await provider.request({ method: "eth_sendTransaction", params: [{ from: address, to: ONUT_BANK, data: fundData }] });
      setAdminDivTxStatus("1/2 · 배당풀 적립 트랜잭션 확인 중…", false, fundTx);
      const fundReceipt = await waitForReceipt(provider, fundTx);
      if (fundReceipt.status === "0x0") throw new Error("배당풀 적립(fundDividendPool) 트랜잭션이 실패했습니다.");
    }

    setAdminDivTxStatus(`2/2 · 주간 배당 ${formatUsdt(weeklyAmount, 4)} USDT 분배(distributeWeeklyDividend) 서명을 승인해 주세요…`);
    const distData = `${BANK_FN.distributeWeeklyDividend}${encodeUint(weeklyAmount)}`;
    await simulateOnChainCall(address, ONUT_BANK, distData);
    const distTx = await provider.request({ method: "eth_sendTransaction", params: [{ from: address, to: ONUT_BANK, data: distData }] });
    setAdminDivTxStatus("2/2 · 주간 배당 분배 트랜잭션 확인 중…", false, distTx);
    const distReceipt = await waitForReceipt(provider, distTx);
    if (distReceipt.status === "0x0") throw new Error("주간 배당 분배(distributeWeeklyDividend) 트랜잭션이 실패했습니다.");

    await loadBankMetrics(true);
    await loadWalletStake(wallet);
    setAdminDivTxStatus(`✅ 주간 배당 ${formatUsdt(weeklyAmount, 4)} USDT 온체인 분배 완료! 이제 스테이커가 바로 청구할 수 있습니다.`, false, distTx);
  } catch (error) {
    const rejected = error?.code === 4001;
    if (!rejected) console.error("[ONUT dashboard] 관리자 주간 배당 실행 실패:", error);
    setAdminDivTxStatus(rejected ? "지갑 서명을 취소했습니다." : friendlyError(error), true);
  } finally {
    adminDivBusy = false;
    renderAdminDividendControls();
  }
}

function tickCountdown() {
  if (!bankMetrics) return;
  const nextAt = bankMetrics.lastDividendDistribution + DIVIDEND_INTERVAL;
  const now = BigInt(Math.floor(Date.now() / 1000));
  setText("onutDivCountdown", nextAt > now ? formatRemaining(nextAt - now) : "분배 가능 (관리자 실행 대기)");
}

/* ---------------- 스테이킹 · 출금 · 배당 청구 ---------------- */
function setStakeTxStatus(message, failed = false, txHash = "") {
  const status = document.getElementById("onutStakeTxStatus");
  const link = document.getElementById("onutStakeTxLink");
  if (!status || !link) return;
  status.classList.toggle("is-error", failed);
  const label = status.querySelector("span");
  if (label) label.textContent = message;
  const validHash = /^0x[0-9a-f]{64}$/i.test(txHash);
  link.hidden = !validHash;
  if (validHash) link.href = `https://opbnbscan.com/tx/${txHash}`;
}

function renderStakeControls() {
  const input = document.getElementById("onutStakeAmount");
  const stakeBtn = document.getElementById("onutStakeButton");
  const withdrawBtn = document.getElementById("onutWithdrawButton");
  const claimBtn = document.getElementById("onutClaimButton");
  const ackRow = document.getElementById("onutLockAckRow");
  const ack = document.getElementById("onutLockAck");
  if (!input || !stakeBtn || !withdrawBtn || !claimBtn) return;

  const connected = Boolean(tradeWallet.address && tradeWallet.isOpbnb);
  const onutBal = tradeWallet.onutBalance;
  setText("onutStakeAvail", connected && onutBal !== null ? formatOnut(onutBal) : "—");
  input.disabled = stakeBusy;

  const amount = bankMetrics ? parseUnits(input.value || "", bankMetrics.onutDecimals) : null;
  const hasAmount = amount !== null && amount > 0n;
  const hasExisting = Boolean(myStake && myStake.amount > 0n);
  if (ackRow) ackRow.hidden = !(hasExisting && hasAmount);

  // 추가 스테이킹 체크박스를 놓쳐 버튼이 먹통처럼 보이는 문제 방지: 클릭 시 확인 창으로 안내
  stakeBtn.disabled = !(connected && bankMetrics && hasAmount && onutBal !== null && amount <= onutBal && !stakeBusy);
  withdrawBtn.disabled = !(connected && myStake && myStake.amount > 0n && myStake.canWithdraw && !stakeBusy);
  claimBtn.disabled = !(connected && myStake && myStake.claimable > 0n && !stakeBusy);
  stakeBtn.textContent = hasExisting ? "🔒 추가 스테이킹" : "🔒 스테이킹";
  withdrawBtn.textContent = myStake && myStake.amount > 0n && !myStake.canWithdraw ? "🔒 출금 잠김" : "전체 출금";
  claimBtn.textContent = myStake && myStake.claimable > 0n ? `💵 ${formatUsdt(myStake.claimable, 4)} USDT 청구` : "💵 배당 청구";
}

async function executeStakeAction(type) {
  if (stakeBusy) return;
  stakeBusy = true;
  renderStakeControls();
  setStakeTxStatus("지갑과 온체인 조건을 확인 중…");
  try {
    const wallet = window.OnetoriaWallet;
    const provider = wallet?.provider;
    const address = wallet?.address || "";
    if (!provider?.request || !address) throw new Error("먼저 지갑을 연결해 주세요.");
    await assertWalletContext(provider, address);
    if (!await loadBankMetrics(true)) throw new Error("최신 은행 상태를 조회하지 못했습니다.");

    let txData;
    if (type === "stake") {
      const amount = parseUnits(document.getElementById("onutStakeAmount")?.value || "", bankMetrics.onutDecimals);
      if (amount === null || amount <= 0n) throw new Error("스테이킹할 ONUT 수량을 정수로 입력해 주세요.");
      const ack = document.getElementById("onutLockAck");
      if (myStake && myStake.amount > 0n && ack && !ack.checked) {
        const ok = window.confirm("추가 스테이킹 시 기존 스테이킹 물량까지 포함해 잠금 기간이 오늘부터 다시 시작됩니다. 계속 진행할까요?");
        if (!ok) {
          setStakeTxStatus("추가 스테이킹이 취소되었습니다.", false);
          return;
        }
        ack.checked = true;
      }
      const balances = await fetchTradeWalletBalances(address);
      tradeWallet = { address, isOpbnb: true, ...balances };
      if (amount > tradeWallet.onutBalance) throw new Error("지갑의 ONUT 잔고가 부족합니다.");
      await ensureAllowance(provider, bankMetrics.onutToken, address, amount, "ONUT", setStakeTxStatus);
      txData = `${BANK_FN.stake}${encodeUint(amount)}`;
    } else if (type === "withdraw") {
      if (!myStake || myStake.amount === 0n) throw new Error("출금할 스테이킹이 없습니다.");
      if (!myStake.canWithdraw) throw new Error("아직 잠금 기간이 끝나지 않았습니다.");
      txData = BANK_FN.withdraw;
    } else {
      if (!myStake || myStake.claimable === 0n) throw new Error("청구할 배당이 없습니다.");
      txData = BANK_FN.claimDividend;
    }

    await assertWalletContext(provider, address);
    setStakeTxStatus(type === "stake" ? "2/2 · 스테이킹 트랜잭션 서명을 지갑에서 승인해 주세요…" : "지갑에서 트랜잭션 서명을 승인해 주세요…");
    // opBNB 공식 RPC로 사전 검증 (지갑 내장 RPC 지연 우회)
    await simulateOnChainCall(address, ONUT_BANK, txData);
    const txHash = await provider.request({ method: "eth_sendTransaction", params: [{ from: address, to: ONUT_BANK, data: txData }] });
    if (!/^0x[0-9a-f]{64}$/i.test(txHash)) throw new Error("지갑에서 유효한 트랜잭션 해시를 받지 못했습니다.");
    setStakeTxStatus("트랜잭션을 전송했습니다. opBNB 네트워크 확인 중…", false, txHash);
    const receipt = await waitForReceipt(provider, txHash);
    if (receipt.status === "0x0") throw new Error("트랜잭션이 실패했습니다. opBNBScan에서 세부 정보를 확인해 주세요.");

    const done = { stake: "✅ 스테이킹이 완료되었습니다.", withdraw: "✅ 스테이킹 전체 출금이 완료되었습니다.", claim: "✅ 배당 USDT를 지갑으로 받았습니다." }[type];
    if (type === "stake") {
      const input = document.getElementById("onutStakeAmount");
      if (input) input.value = "";
      const ack = document.getElementById("onutLockAck");
      if (ack) ack.checked = false;
    }
    await loadBankMetrics(true);
    await Promise.all([loadTradeWallet({ address, isOpbnb: true }), loadWalletStake({ address, isOpbnb: true })]);
    setStakeTxStatus(done, false, txHash);
  } catch (error) {
    if (error?.pendingTx) {
      setStakeTxStatus(error.message, false, error.pendingTx);
    } else {
      const rejected = error?.code === 4001 || error?.code === "4001";
      if (!rejected) console.error("[ONUT dashboard] 스테이킹 처리 실패:", error);
      setStakeTxStatus(rejected ? "지갑 요청이 취소되었습니다." : friendlyError(error), true);
    }
  } finally {
    stakeBusy = false;
    renderStakeControls();
  }
}

function friendlyError(error) {
  const msg = String(error?.data?.message || error?.message || "");
  const map = {
    STAKE_LOCKED: "아직 잠금 기간이 끝나지 않아 출금할 수 없습니다.",
    NO_STAKE: "출금할 스테이킹이 없습니다.",
    NO_DIVIDEND: "청구할 배당이 없습니다.",
    ZERO_AMOUNT: "수량을 입력해 주세요.",
    BUY_PAUSED: "매수가 일시 중지되어 있습니다.",
    SELL_PAUSED: "매도가 일시 중지되어 있습니다.",
    INSUFFICIENT_ONUT_INVENTORY: "은행의 판매 가능 ONUT 재고가 부족합니다.",
    INSUFFICIENT_USDT_LIQUIDITY: "은행의 거래 가능 USDT 유동성이 부족합니다.",
    SLIPPAGE: "가격이 바뀌었습니다. 새로고침 후 다시 시도해 주세요."
  };
  for (const [code, text] of Object.entries(map)) if (msg.includes(code)) return text;
  if (/insufficient funds/i.test(msg)) return "가스비(BNB)가 부족합니다. opBNB 지갑에 소량의 BNB를 넣어 주세요.";
  return msg || "처리에 실패했습니다.";
}

/* ---------------- 지갑 바 ---------------- */
function renderWalletBar() {
  const bar = document.getElementById("onutWalletBar");
  if (!bar) return;
  const w = window.OnetoriaWallet;
  const address = w?.address || "";
  const isOpbnb = Boolean(w?.isOpbnb);
  const show = (id, on) => { const el = document.getElementById(id); if (el) el.hidden = !on; };
  bar.dataset.state = !address ? "none" : (isOpbnb ? "ok" : "wrong");

  if (!address) {
    setText("onutWbAddress", "지갑 미연결");
    setText("onutWbNetwork", w?.hasWallet?.() === false
      ? "Web3 지갑(Rabby·MetaMask 등)이 필요합니다. 버튼을 누르면 설치·앱 열기 안내가 나옵니다."
      : "연결하면 잔고·스테이킹·배당을 바로 관리할 수 있습니다.");
  } else {
    setText("onutWbAddress", `${address.slice(0, 6)}…${address.slice(-4)}${w.walletName ? " · " + w.walletName : ""}`);
    setText("onutWbNetwork", isOpbnb ? "✅ opBNB Mainnet 연결됨" : `⚠ 다른 네트워크(chainId ${parseInt(w.chainId || "0", 16)}) — opBNB로 전환해야 거래할 수 있습니다.`);
  }
  show("onutWbConnect", !address);
  show("onutWbSwitch", Boolean(address) && !isOpbnb);
  show("onutWbAddToken", Boolean(address) && isOpbnb);
  show("onutWbCopy", Boolean(address));
  show("onutWbDisconnect", Boolean(address));

  const ok = Boolean(address && isOpbnb);
  setText("onutWbUsdt", ok && tradeWallet.usdtBalance !== null && bankMetrics ? formatUsdt(tradeWallet.usdtBalance, 2) : "—");
  setText("onutWbOnut", ok && tradeWallet.onutBalance !== null ? formatUnits(tradeWallet.onutBalance, bankMetrics?.onutDecimals ?? 0, 0) : "—");
  setText("onutWbStaked", ok && myStake ? formatUnits(myStake.amount, bankMetrics?.onutDecimals ?? 0, 0) : "—");
  setText("onutWbClaimable", ok && myStake && bankMetrics ? `${formatUsdt(myStake.claimable, 4)} USDT` : "—");

  const connectBtn = document.getElementById("onutConnectWallet");
  if (connectBtn) {
    connectBtn.hidden = ok;
    connectBtn.textContent = address && !isOpbnb ? "opBNB로 전환" : "지갑 연결";
  }
}

async function connectWallet() {
  const wallet = window.OnetoriaWallet;
  if (!wallet?.connect) {
    setText("onutWbNetwork", "지갑 연결 기능을 불러오지 못했습니다. 페이지를 새로고침해 주세요.");
    return;
  }
  try {
    if (wallet.address && !wallet.isOpbnb) await wallet.switchToOpbnb();
    else await wallet.connect();
  } catch (error) {
    if (error?.message !== "CANCELLED" && error?.code !== 4001) {
      console.error("[ONUT dashboard] 지갑 연결 실패:", error);
      setText("onutWbNetwork", "지갑 연결에 실패했습니다. 지갑 앱/확장 프로그램을 확인해 주세요.");
    }
  }
}

function flash(button, text) {
  if (!button) return;
  const original = button.dataset.label || button.textContent;
  button.dataset.label = original;
  button.textContent = text;
  window.setTimeout(() => { button.textContent = original; }, 1600);
}

async function copyText(text, button) {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    try { document.execCommand("copy"); } catch { /* 무시 */ }
    area.remove();
  }
  flash(button, "✓ 복사됨");
}

async function addOnutToWallet(button) {
  const provider = window.OnetoriaWallet?.provider;
  if (!provider?.request) return connectWallet();
  try {
    const added = await provider.request({
      method: "wallet_watchAsset",
      params: { type: "ERC20", options: { address: ONUT_TOKEN_ADDRESS, symbol: "ONUT", decimals: bankMetrics?.onutDecimals ?? 0 } }
    });
    flash(button, added ? "✓ 추가됨" : "취소됨");
  } catch (error) {
    console.warn("[ONUT dashboard] 토큰 추가 실패:", error);
    flash(button, "지갑이 지원하지 않음");
  }
}

async function addOpbnbNetwork(button) {
  const wallet = window.OnetoriaWallet;
  try {
    if (!wallet?.address) { await connectWallet(); return; }
    await wallet.switchToOpbnb();
    flash(button, "✓ opBNB 준비됨");
  } catch (error) {
    if (error?.code !== 4001) console.warn("[ONUT dashboard] 네트워크 추가 실패:", error);
    flash(button, "취소됨");
  }
}

const refreshButton = document.getElementById("onutRefreshBtn");
refreshButton?.addEventListener("click", loadBankMetrics);
document.getElementById("onutTradeAmount")?.addEventListener("input", renderTradeControls);
document.getElementById("onutBuyButton")?.addEventListener("click", () => executeTrade("buy"));
document.getElementById("onutSellButton")?.addEventListener("click", () => executeTrade("sell"));
document.getElementById("onutConnectWallet")?.addEventListener("click", connectWallet);
document.getElementById("onutWbConnect")?.addEventListener("click", connectWallet);
document.getElementById("onutWbSwitch")?.addEventListener("click", connectWallet);
document.getElementById("onutWbDisconnect")?.addEventListener("click", () => window.OnetoriaWallet?.disconnect?.());
document.getElementById("onutWbCopy")?.addEventListener("click", (e) => copyText(window.OnetoriaWallet?.address || "", e.currentTarget));
document.getElementById("onutWbAddToken")?.addEventListener("click", (e) => addOnutToWallet(e.currentTarget));
document.getElementById("onutAddNetwork")?.addEventListener("click", (e) => addOpbnbNetwork(e.currentTarget));
document.querySelectorAll(".onut-copy").forEach((btn) => {
  btn.addEventListener("click", () => copyText(btn.dataset.copy, btn));
});
document.getElementById("onutStakeAmount")?.addEventListener("input", renderStakeControls);
document.getElementById("onutLockAck")?.addEventListener("change", renderStakeControls);
document.getElementById("onutStakeMax")?.addEventListener("click", () => {
  const input = document.getElementById("onutStakeAmount");
  if (input && tradeWallet.onutBalance !== null) {
    input.value = formatUnits(tradeWallet.onutBalance, bankMetrics?.onutDecimals ?? 0, 18).replace(/,/g, "");
    renderStakeControls();
  }
});
document.getElementById("onutStakeButton")?.addEventListener("click", () => executeStakeAction("stake"));
document.getElementById("onutWithdrawButton")?.addEventListener("click", () => executeStakeAction("withdraw"));
document.getElementById("onutClaimButton")?.addEventListener("click", () => executeStakeAction("claim"));
document.getElementById("onutAdminDistributeBtn")?.addEventListener("click", executeAdminWeeklyDividend);
window.setInterval(() => {
  tickCountdown();
  if (myStake) renderMyStake();
}, 30_000);

window.addEventListener("onetoria:wallet", (event) => {
  loadWalletStake(event.detail);
  loadTradeWallet(event.detail);
});
loadBankMetrics().then(() => loadTradeWallet(window.OnetoriaWallet ? {
  address: window.OnetoriaWallet.address,
  isOpbnb: window.OnetoriaWallet.isOpbnb
} : null));
loadWalletStake(window.OnetoriaWallet ? {
  address: window.OnetoriaWallet.address,
  isOpbnb: window.OnetoriaWallet.isOpbnb
} : null);
window.setInterval(() => {
  if (!document.hidden) loadBankMetrics();
}, 30_000);
renderWalletBar();
