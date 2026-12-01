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
  stakingInfo: "0x94eecb50"
};

const TOKEN_SELECTORS = {
  balanceOf: "0x70a08231",
  allowance: "0xdd62ed3e",
  approve: "0x095ea7b3"
};
const OPBNB_CHAIN_ID = "0xcc";
let bankMetrics = null;
let tradeWallet = { address: "", isOpbnb: false, onutBalance: null, usdtBalance: null };
let tradeBusy = false;

function getWord(data, index = 0) {
  const start = 2 + index * 64;
  const word = data.slice(start, start + 64);
  if (word.length !== 64) throw new Error("온체인 응답 데이터 길이가 올바르지 않습니다.");
  return BigInt(`0x${word}`);
}

async function ethCall(data, to = ONUT_BANK) {
  const wallet = window.OnetoriaWallet;
  if (wallet?.isOpbnb && wallet.provider?.request) {
    try {
      return await wallet.provider.request({
        method: "eth_call",
        params: [{ to, data }, "latest"]
      });
    } catch (error) {
      console.warn("[ONUT dashboard] 지갑 RPC 조회 실패, 공개 opBNB RPC로 재시도합니다.", error);
    }
  }

  const response = await fetch(OPBNB_RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: Date.now(),
      method: "eth_call",
      params: [{ to, data }, "latest"]
    })
  });
  if (!response.ok) throw new Error(`opBNB RPC 응답 오류 (${response.status})`);
  const payload = await response.json();
  if (payload.error) throw new Error(payload.error.message || "opBNB RPC 조회에 실패했습니다.");
  if (typeof payload.result !== "string" || payload.result === "0x") {
    throw new Error("컨트랙트에서 온체인 데이터를 받지 못했습니다.");
  }
  return payload.result;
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
      bankOnutBalanceData, buyEnabledData, sellEnabledData, sellFeeData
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
      ethCall(SELECTORS.sellFeeBps)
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
      sellFeeBps: getWord(sellFeeData)
    };

    setText("onutReserveUsdt", `$${formatUsdt(usdtBalance, 2)}`);
    setText("onutBasePrice", `${formatUsdt(basePrice, 4)} USDT`);
    setText("onutMinStakePeriod", `${minimumPeriod / 86400n}일`);
    setText(
      "onutDividendEstimate",
      totalStaked > 0n && dividendPool > 0n
        ? `${formatUsdt(dividendPool / totalStaked, 6)} USDT`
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
  if (!address || !tradeWallet.isOpbnb || !bankMetrics) {
    return;
  }

  try {
    const balances = await fetchTradeWalletBalances(address);
    tradeWallet = { ...tradeWallet, ...balances };
    renderTradeControls();
  } catch (error) {
    console.error("[ONUT dashboard] 거래 지갑 잔고 조회 실패:", error);
    renderTradeControls();
    setTradeStatus("지갑 토큰 잔고 조회에 실패했습니다. 네트워크 연결을 확인해 주세요.", true);
  }
}

function wait(milliseconds) {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

async function waitForReceipt(provider, txHash) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const receipt = await provider.request({
      method: "eth_getTransactionReceipt",
      params: [txHash]
    });
    if (receipt) return receipt;
    await wait(1500);
  }
  const error = new Error("트랜잭션 확인이 지연되고 있습니다. opBNBScan에서 상태를 확인해 주세요.");
  error.pendingTx = txHash;
  throw error;
}

async function ensureAllowance(provider, token, owner, required, label) {
  const allowanceData = await ethCall(
    `${TOKEN_SELECTORS.allowance}${encodeAddress(owner)}${encodeAddress(ONUT_BANK)}`,
    token
  );
  if (getWord(allowanceData) >= required) return;

  const approvalData = `${TOKEN_SELECTORS.approve}${encodeAddress(ONUT_BANK)}${encodeUint(required)}`;
  await provider.request({
    method: "eth_call",
    params: [{ from: owner, to: token, data: approvalData }, "latest"]
  });
  const txHash = await provider.request({
    method: "eth_sendTransaction",
    params: [{ from: owner, to: token, data: approvalData }]
  });
  if (!/^0x[0-9a-f]{64}$/i.test(txHash)) throw new Error("지갑에서 유효한 승인 트랜잭션 해시를 받지 못했습니다.");
  setTradeTxStatus(`${label} 사용 승인을 전송했습니다. 네트워크 확인 중…`, false, txHash);
  const receipt = await waitForReceipt(provider, txHash);
  if (receipt.status === "0x0") throw new Error(`${label} 사용 승인이 실패했습니다.`);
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
    await provider.request({
      method: "eth_call",
      params: [{ from: address, to: ONUT_BANK, data: txData }, "latest"]
    });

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
      setTradeTxStatus(rejected ? "지갑 요청이 취소되었습니다." : (error?.message || "거래에 실패했습니다."), true);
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

async function loadWalletStake(walletState) {
  const address = walletState?.address || "";
  const status = document.getElementById("onutWalletStatus");
  status?.classList.remove("is-error");
  if (!address) {
    setText("onutWalletStatus", "지갑을 연결하면 공개된 스테이킹 정보를 확인할 수 있습니다.");
    setText("onutMyStake", "—");
    setText("onutMyStakeDuration", "—");
    setText("onutMyWithdrawStatus", "—");
    setText("onutMyClaimable", "—");
    return;
  }
  if (!walletState.isOpbnb) {
    setText("onutMyStake", "—");
    setText("onutMyStakeDuration", "—");
    setText("onutMyWithdrawStatus", "—");
    setText("onutMyClaimable", "—");
    setText("onutWalletStatus", "지갑을 opBNB Mainnet으로 전환하면 스테이킹 정보를 조회합니다.");
    return;
  }

  setText("onutMyStake", "조회 중…");
  setText("onutMyStakeDuration", "조회 중…");
  setText("onutMyWithdrawStatus", "조회 중…");
  setText("onutMyClaimable", "조회 중…");
  setText("onutWalletStatus", `${address.slice(0, 6)}…${address.slice(-4)} 지갑의 공개 데이터를 조회 중…`);

  try {
    const encodedAddress = address.slice(2).toLowerCase().padStart(64, "0");
    const data = await ethCall(`${SELECTORS.stakingInfo}${encodedAddress}`);
    if (data.length < 2 + 64 * 6) throw new Error("스테이킹 응답 데이터가 불완전합니다.");
    const amount = getWord(data, 0);
    const elapsed = getWord(data, 2);
    const withdrawableAt = getWord(data, 3);
    const canWithdraw = getWord(data, 4) !== 0n;
    const claimableDividend = getWord(data, 5);
    const now = BigInt(Math.floor(Date.now() / 1000));
    const remaining = withdrawableAt > now ? withdrawableAt - now : 0n;

    setText("onutMyStake", formatOnut(amount));
    setText("onutMyStakeDuration", amount > 0n ? formatDuration(elapsed) : "스테이킹 없음");
    setText(
      "onutMyWithdrawStatus",
      amount === 0n ? "출금 대상 없음" : (canWithdraw ? "출금 가능" : `잠금 ${remaining / 86400n + (remaining % 86400n ? 1n : 0n)}일 남음`)
    );
    setText("onutMyClaimable", `${formatUsdt(claimableDividend, 6)} USDT`);
    setText("onutWalletStatus", `${address.slice(0, 6)}…${address.slice(-4)} · 공개 온체인 정보`);
  } catch (error) {
    console.error("[ONUT dashboard] 지갑 스테이킹 조회 실패:", error);
    status?.classList.add("is-error");
    setText("onutWalletStatus", "스테이킹 정보를 조회하지 못했습니다. 네트워크 연결을 확인해 주세요.");
    setText("onutMyStake", "조회 실패");
    setText("onutMyStakeDuration", "조회 실패");
    setText("onutMyWithdrawStatus", "조회 실패");
    setText("onutMyClaimable", "조회 실패");
  }
}

const refreshButton = document.getElementById("onutRefreshBtn");
refreshButton?.addEventListener("click", loadBankMetrics);
document.getElementById("onutTradeAmount")?.addEventListener("input", renderTradeControls);
document.getElementById("onutBuyButton")?.addEventListener("click", () => executeTrade("buy"));
document.getElementById("onutSellButton")?.addEventListener("click", () => executeTrade("sell"));
document.getElementById("onutConnectWallet")?.addEventListener("click", async () => {
  const wallet = window.OnetoriaWallet;
  if (!wallet?.connect) {
    setText("onutWalletStatus", "지갑 연결 기능을 불러오지 못했습니다. 페이지를 새로고침해 주세요.");
    return;
  }
  try {
    await wallet.connect();
  } catch (error) {
    if (error?.message !== "CANCELLED") {
      console.error("[ONUT dashboard] 지갑 연결 실패:", error);
      setText("onutWalletStatus", "지갑 연결에 실패했습니다. 상단 지갑 연결 상태를 확인해 주세요.");
    }
  }
});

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
