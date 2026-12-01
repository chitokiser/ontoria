const ONUT_BANK = "0x81A0C88bDA7644138C1D84Ca9F2648364220bB02";
const OPBNB_RPC = "https://opbnb-mainnet-rpc.bnbchain.org";
const USDT_UNIT = 10n ** 18n;
const SELECTORS = {
  usdtBalance: "0x482edb07",
  basePrice: "0xf86325ed",
  minimumStakingPeriod: "0x7ebed54c",
  dividendPool: "0x30d172d5",
  totalStaked: "0x817b1cd2",
  tradingUsdtLiquidity: "0xffb39093",
  availableOnutForSale: "0x46332cb6",
  stakingInfo: "0x94eecb50"
};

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

function formatUsdt(rawAmount, fractionDigits = 4) {
  const whole = rawAmount / USDT_UNIT;
  const fraction = (rawAmount % USDT_UNIT)
    .toString()
    .padStart(18, "0")
    .slice(0, fractionDigits)
    .replace(/0+$/, "");
  const formattedWhole = whole.toLocaleString("en-US");
  return fraction ? `${formattedWhole}.${fraction}` : formattedWhole;
}

function formatOnut(rawAmount) {
  return `${rawAmount.toLocaleString("en-US")} ONUT`;
}

function setText(id, value) {
  const node = document.getElementById(id);
  if (node) node.textContent = value;
}

function setStatus(message, failed = false) {
  const status = document.getElementById("onutBankStatus");
  if (!status) return;
  status.classList.toggle("is-error", failed);
  status.querySelector("span").textContent = message;
}

async function loadBankMetrics() {
  const refreshButton = document.getElementById("onutRefreshBtn");
  if (refreshButton?.disabled) return;
  if (refreshButton) refreshButton.disabled = true;
  setStatus("온체인 데이터 조회 중…");

  try {
    const [usdtBalanceData, basePriceData, minimumPeriodData, dividendPoolData, totalStakedData, tradingLiquidityData, availableOnutData] = await Promise.all([
      ethCall(SELECTORS.usdtBalance),
      ethCall(SELECTORS.basePrice),
      ethCall(SELECTORS.minimumStakingPeriod),
      ethCall(SELECTORS.dividendPool),
      ethCall(SELECTORS.totalStaked),
      ethCall(SELECTORS.tradingUsdtLiquidity),
      ethCall(SELECTORS.availableOnutForSale)
    ]);

    const usdtBalance = getWord(usdtBalanceData);
    const basePrice = getWord(basePriceData);
    const minimumPeriod = getWord(minimumPeriodData);
    const dividendPool = getWord(dividendPoolData);
    const totalStaked = getWord(totalStakedData);
    const tradingLiquidity = getWord(tradingLiquidityData);
    const availableOnut = getWord(availableOnutData);

    setText("onutReserveUsdt", `$${formatUsdt(usdtBalance, 2)}`);
    setText("onutBasePrice", `${formatUsdt(basePrice, 4)} USDT`);
    setText("onutMinStakePeriod", `${minimumPeriod / 86400n}일`);
    setText(
      "onutDividendEstimate",
      totalStaked > 0n && dividendPool > 0n
        ? `${formatUsdt(dividendPool / totalStaked, 6)} USDT`
        : "산정 대기"
    );
    setText("onutTotalStaked", formatOnut(totalStaked));
    setText("onutAvailableOnut", formatOnut(availableOnut));
    setText("onutTradingLiquidity", `$${formatUsdt(tradingLiquidity, 2)}`);

    const target = 10_000n * USDT_UNIT;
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
  } catch (error) {
    console.error("[ONUT dashboard] 은행 데이터 조회 실패:", error);
    setStatus("온체인 데이터 조회 실패 · 새로고침해 주세요", true);
    for (const id of ["onutReserveUsdt", "onutBasePrice", "onutMinStakePeriod", "onutDividendEstimate", "onutListingBalance", "onutTotalStaked", "onutAvailableOnut", "onutTradingLiquidity"]) {
      setText(id, "조회 실패");
    }
    const listingStatus = document.getElementById("onutListingStatus");
    if (listingStatus) listingStatus.textContent = "RPC 응답을 확인할 수 없어 상장 목표 진행률을 표시하지 못했습니다.";
  } finally {
    if (refreshButton) refreshButton.disabled = false;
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

window.addEventListener("onetoria:wallet", (event) => loadWalletStake(event.detail));
loadBankMetrics();
loadWalletStake(window.OnetoriaWallet ? {
  address: window.OnetoriaWallet.address,
  isOpbnb: window.OnetoriaWallet.isOpbnb
} : null);
window.setInterval(() => {
  if (!document.hidden) loadBankMetrics();
}, 30_000);
