(() => {
  "use strict";

  const PRICE_API_URL = "/.netlify/functions/gold-price";
  const CANDLES_API_URL = "/.netlify/functions/gold-candles";
  const POLL_INTERVAL = 30000;
  const MAX_QUOTE_AGE = 5 * 60 * 1000;
  const STORAGE_KEY = "onetoria.gold-paper-account.v1";
  const ACCOUNT_SCHEMA = 2;
  const STARTING_BALANCE_CENTS = 0;
  const PENDING_DEPOSIT_KEY = "onetoria.gold-paper-pending-deposit.v1";
  const $ = (id) => document.getElementById(id);
  const money = (value) => `$${Number(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const priceFormat = (value) => Number(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  let quote = null;
  let quoteTimer = null;
  let fetching = false;
  let chartDays = 30;
  let candles = [];
  let supabase = null;
  let user = null;
  let stoneBalance = 0;
  let fundingReady = false;
  let pendingDeposit = null;

  function readAccount() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved?.schemaVersion === ACCOUNT_SCHEMA && Number.isSafeInteger(saved.balanceCents) &&
          saved.balanceCents >= 0 && Array.isArray(saved.positions)) {
        return {
          schemaVersion: ACCOUNT_SCHEMA,
          balanceCents: saved.balanceCents,
          appliedDepositIds: Array.isArray(saved.appliedDepositIds) ? saved.appliedDepositIds.filter((id) => typeof id === "string") : [],
          positions: saved.positions.filter((position) =>
            position && (position.side === "buy" || position.side === "sell") &&
            Number.isFinite(position.quantity) && position.quantity > 0 &&
            Number.isFinite(position.entry) && position.entry > 0 &&
            Number.isFinite(position.leverage) && position.leverage >= 1 && position.leverage <= 100
          ).map((position) => ({
            id: String(position.id),
            side: position.side,
            quantity: position.quantity,
            entry: position.entry,
            leverage: position.leverage,
            openedAt: Number.isFinite(position.openedAt) ? position.openedAt : Date.now()
          }))
        };
      }
    } catch (error) {
      console.warn("모의 계좌를 불러오지 못했습니다.", error);
    }
    return { schemaVersion: ACCOUNT_SCHEMA, balanceCents: STARTING_BALANCE_CENTS, appliedDepositIds: [], positions: [] };
  }

  let account = readAccount();

  function saveAccount() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(account));
      return true;
    } catch (error) {
      console.error("모의 계좌 저장 실패", error);
      showMessage("브라우저 저장 공간에 계좌를 저장하지 못했습니다. 변경 사항은 유지되지 않을 수 있습니다.", true);
      return false;
    }
  }

  function showMessage(message, isError) {
    const element = $("tradeMessage");
    element.textContent = message;
    element.classList.toggle("message-error", Boolean(isError));
  }

  function getMetrics() {
    const floating = quote ? account.positions.reduce((total, position) => total + getPnl(position), 0) : 0;
    const margin = account.positions.reduce((total, position) => total + (position.entry * position.quantity / position.leverage), 0);
    const equity = account.balanceCents / 100 + floating;
    return { floating, margin, equity, freeMargin: equity - margin };
  }

  function getPnl(position) {
    if (!quote) return 0;
    const direction = position.side === "buy" ? 1 : -1;
    return (quote.price - position.entry) * position.quantity * direction;
  }

  function updateQuoteStatus(text, className) {
    const status = $("quoteStatus");
    status.classList.remove("connected", "error");
    if (className) status.classList.add(className);
    $("quoteStatusText").textContent = text;
  }

  async function loadQuote() {
    if (fetching) return;
    fetching = true;
    $("refreshQuote").disabled = true;
    try {
      const response = await fetch(PRICE_API_URL, { signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error(`시세 API 응답 오류 (${response.status})`);
      const data = await response.json();
      const price = Number(data.price);
      const updatedAt = Date.parse(data.updatedAt);
      if (data.symbol !== "XAU" || data.currency !== "USD" || !Number.isFinite(price) || price <= 0 || !Number.isFinite(updatedAt)) {
        throw new Error("시세 API 응답 형식이 올바르지 않습니다.");
      }
      quote = { price, updatedAt };
      updateQuoteDisplay();
      updateQuoteStatus(isQuoteFresh() ? "시세 연결됨" : "시세 지연", isQuoteFresh() ? "connected" : "error");
      if (isQuoteFresh()) runStopOut();
      render();
    } catch (error) {
      updateQuoteStatus("시세 연결 오류", "error");
      $("quoteUpdated").textContent = error.name === "TimeoutError" ? "시세 응답 시간 초과. 다시 시도해 주세요." : error.message;
      $("buyButton").disabled = true;
      $("sellButton").disabled = true;
      console.error("금 시세 조회 실패", error);
    } finally {
      fetching = false;
      $("refreshQuote").disabled = false;
    }
  }

  function isQuoteFresh() {
    const age = quote ? Date.now() - quote.updatedAt : Infinity;
    return age <= MAX_QUOTE_AGE && age >= -MAX_QUOTE_AGE;
  }

  function updateQuoteDisplay() {
    if (!quote) return;
    $("quotePrice").textContent = priceFormat(quote.price);
    $("quoteUpdated").textContent = `API 갱신: ${new Date(quote.updatedAt).toLocaleString("ko-KR")}`;
  }

  function render() {
    const metrics = getMetrics();
    $("balanceValue").textContent = `${account.balanceCents.toLocaleString("en-US")}P · ${money(account.balanceCents / 100)}`;
    $("floatingPnl").textContent = money(metrics.floating);
    $("equityValue").textContent = money(metrics.equity);
    $("marginValue").textContent = money(metrics.margin);
    $("freeMarginValue").textContent = money(metrics.freeMargin);
    $("floatingPnl").classList.toggle("positive", metrics.floating >= 0);
    $("floatingPnl").classList.toggle("negative", metrics.floating < 0);
    $("equityValue").classList.toggle("negative", metrics.equity < 0);
    renderPositions();
    updateOrderEstimate();
    updateFundingEstimate();
    drawChart();
    const canTrade = Boolean(isQuoteFresh() && metrics.freeMargin > 0);
    $("buyButton").disabled = !canTrade;
    $("sellButton").disabled = !canTrade;
  }

  function renderPositions() {
    const body = $("positionsBody");
    $("positionCount").textContent = `${account.positions.length}건`;
    body.replaceChildren();
    if (!account.positions.length) {
      const row = body.insertRow();
      row.className = "empty-row";
      const cell = row.insertCell();
      cell.colSpan = 8;
      cell.textContent = "열린 포지션이 없습니다. 시세 연결 후 모의 주문을 해보세요.";
      return;
    }
    for (const position of account.positions) {
      const row = body.insertRow();
      const direction = row.insertCell();
      const tag = document.createElement("span");
      tag.className = `side-tag ${position.side}`;
      tag.textContent = position.side === "buy" ? "매수" : "매도";
      direction.append(tag);
      const values = [
        position.quantity.toFixed(2),
        priceFormat(position.entry),
        quote ? priceFormat(quote.price) : "—",
        `1:${position.leverage}`,
        money(getPnl(position)),
        money(position.entry * position.quantity / position.leverage)
      ];
      for (const value of values) {
        const cell = row.insertCell();
        cell.textContent = value;
      }
      const pnlCell = row.cells[5];
      pnlCell.classList.add(getPnl(position) >= 0 ? "positive" : "negative");
      const actionCell = row.insertCell();
      const closeButton = document.createElement("button");
      closeButton.type = "button";
      closeButton.className = "close-position";
      closeButton.dataset.positionId = position.id;
      closeButton.textContent = "청산";
      actionCell.append(closeButton);
    }
  }

  function updateOrderEstimate() {
    const quantity = Number($("quantity").value);
    const leverage = Number($("leverage").value);
    if (!Number.isFinite(quantity) || quantity <= 0 || !quote) {
      $("notionalEstimate").textContent = "—";
      $("marginEstimate").textContent = "—";
      $("sensitivityEstimate").textContent = "—";
      return;
    }
    $("notionalEstimate").textContent = money(quote.price * quantity);
    $("marginEstimate").textContent = money(quote.price * quantity / leverage);
    $("sensitivityEstimate").textContent = money(quantity);
  }

  function setFundingStatus(message, href) {
    const status = $("fundingStatus");
    status.replaceChildren(document.createTextNode(message));
    if (href) {
      const link = document.createElement("a");
      link.href = href;
      link.textContent = " 마이월드 로그인";
      status.append(link);
    }
  }

  function updateFundingEstimate() {
    const amount = Number($("stoneAmount").value);
    const valid = Number.isSafeInteger(amount) && amount > 0;
    const retryingOwnRequest = pendingDeposit?.userId === user?.id;
    const pendingForAnotherUser = Boolean(pendingDeposit?.userId && user && pendingDeposit.userId !== user.id);
    const hasEnoughStones = retryingOwnRequest || amount <= stoneBalance;
    $("fundingPreview").textContent = valid ? `${amount.toLocaleString("en-US")}P · ${money(amount / 100)}` : "수량을 입력해 주세요";
    $("fundingButton").disabled = !fundingReady || !user || stoneBalance < 1 || !valid || !hasEnoughStones || pendingForAnotherUser;
  }

  async function initializeFunding() {
    try {
      const clientModule = await import("./supabase-init.js");
      supabase = clientModule.supabase;
      if (!clientModule.isConfigured || !supabase) {
        setFundingStatus("계정 서비스를 사용할 수 없습니다. 잠시 후 다시 시도해 주세요.");
        return;
      }

      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      user = sessionData?.session?.user || null;
      if (!user) {
        setFundingStatus("마정석 충전은 로그인 후 이용할 수 있습니다.", "./myworld.html");
        return;
      }

      const { data, error } = await supabase.rpc("myworld_gold_demo_status");
      if (error) {
        if (error.code === "PGRST202" || error.code === "42883") {
          setFundingStatus("마정석 충전 기능을 아직 설치하지 않았습니다. Supabase에 myworld_gold_demo.sql을 적용해 주세요.");
        } else {
          throw error;
        }
        return;
      }
      if (!data?.ok) {
        setFundingStatus(data?.error === "profile_missing"
          ? "마이월드 캐릭터를 먼저 생성해 주세요."
          : data?.error === "login"
            ? "로그인 후 이용해 주세요."
            : `마정석 잔액 조회 실패: ${data?.error || "알 수 없는 오류"}`);
        return;
      }

      stoneBalance = Number(data.stoneBalance);
      if (!Number.isSafeInteger(stoneBalance) || stoneBalance < 0) throw new Error("마정석 잔액 응답이 올바르지 않습니다.");
      try {
        const savedRequest = JSON.parse(localStorage.getItem(PENDING_DEPOSIT_KEY) || "null");
        if (savedRequest && (typeof savedRequest.requestId !== "string" ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(savedRequest.requestId) ||
            typeof savedRequest.userId !== "string" ||
            !Number.isSafeInteger(savedRequest.stones) || savedRequest.stones < 1)) {
          throw new Error("저장된 충전 요청 형식이 올바르지 않습니다.");
        }
        pendingDeposit = savedRequest;
      } catch (error) {
        console.warn("이전 충전 요청을 불러오지 못했습니다.", error);
        throw error;
      }
      fundingReady = true;
      renderFundingStatus();
    } catch (error) {
      fundingReady = false;
      console.error("마정석 충전 초기화 실패", error);
      setFundingStatus(`계정 연결 실패: ${error.message || "다시 시도해 주세요."}`);
    } finally {
      updateFundingEstimate();
    }
  }

  function renderFundingStatus() {
    if (pendingDeposit?.userId === user?.id) {
      $("stoneAmount").value = String(pendingDeposit.stones);
      setFundingStatus(`마정석 ${pendingDeposit.stones.toLocaleString("en-US")}개 충전 요청이 확인 대기 중입니다. 같은 요청으로 재시도합니다.`);
    } else if (pendingDeposit?.userId && user && pendingDeposit.userId !== user.id) {
      setFundingStatus("다른 계정의 충전 요청이 대기 중입니다. 해당 계정으로 로그인해 먼저 확인해 주세요.");
    } else {
      setFundingStatus(`마정석 보유량: ${stoneBalance.toLocaleString("en-US")}개`);
    }
    updateFundingEstimate();
  }

  async function chargeUsdPoints() {
    if (!user || !supabase) {
      setFundingStatus("마정석 충전은 로그인 후 이용할 수 있습니다.", "./myworld.html");
      return;
    }
    if (pendingDeposit?.userId && pendingDeposit.userId !== user.id) {
      setFundingStatus("다른 계정의 충전 요청이 대기 중입니다. 해당 계정으로 로그인해 먼저 확인해 주세요.");
      return;
    }
    let request = pendingDeposit?.userId === user.id ? pendingDeposit : null;
    const amount = request ? request.stones : Number($("stoneAmount").value);
    if (!Number.isSafeInteger(amount) || amount < 1) {
      setFundingStatus("충전 수량은 1개 이상의 정수로 입력해 주세요.");
      return;
    }
    if (!request && amount > stoneBalance) {
      setFundingStatus(`마정석이 부족합니다. 보유량 ${stoneBalance.toLocaleString("en-US")}개`);
      return;
    }
    if (!window.confirm(`마정석 ${amount.toLocaleString("en-US")}개를 사용해 USD 포인트 ${amount.toLocaleString("en-US")}P ($${(amount / 100).toFixed(2)})를 충전할까요? 이 충전은 취소할 수 없습니다.`)) return;

    if (!request) {
      request = { requestId: crypto.randomUUID(), userId: user.id, stones: amount };
      try {
        localStorage.setItem(PENDING_DEPOSIT_KEY, JSON.stringify(request));
        pendingDeposit = request;
      } catch (error) {
        console.error("충전 요청 저장 실패", error);
        setFundingStatus("충전 요청을 브라우저에 안전하게 저장하지 못해 진행하지 않았습니다.");
        return;
      }
    }

    const button = $("fundingButton");
    button.disabled = true;
    button.textContent = "충전 처리 중…";
    setFundingStatus("마정석 차감 및 USD 포인트 적립을 확인하고 있습니다…");
    try {
      const { data, error } = await supabase.rpc("myworld_gold_demo_deposit", {
        p_stones: request.stones,
        p_request_id: request.requestId
      });
      if (error) throw error;
      if (!data?.ok) {
        if (data?.error === "insufficient_stones") {
          stoneBalance = Number(data.stoneBalance) || 0;
          pendingDeposit = null;
          localStorage.removeItem(PENDING_DEPOSIT_KEY);
          renderFundingStatus();
          setFundingStatus(`마정석이 부족합니다. 현재 보유량 ${stoneBalance.toLocaleString("en-US")}개`);
          return;
        }
        throw new Error(data?.error === "profile_missing" ? "마이월드 캐릭터가 없습니다." : data?.error || "충전에 실패했습니다.");
      }

      const creditedPoints = Number(data.creditedPoints);
      const newStoneBalance = Number(data.stoneBalance);
      if (data.requestId !== request.requestId || creditedPoints !== request.stones ||
          !Number.isSafeInteger(newStoneBalance) || newStoneBalance < 0) {
        throw new Error("충전 확인 응답이 올바르지 않습니다. 재충전하지 말고 다시 확인해 주세요.");
      }

      if (!account.appliedDepositIds.includes(request.requestId)) {
        const previousAccount = account;
        account = {
          ...account,
          balanceCents: account.balanceCents + creditedPoints,
          appliedDepositIds: [...account.appliedDepositIds, request.requestId]
        };
        if (!saveAccount()) {
          account = previousAccount;
          render();
          throw new Error("서버에서는 충전됐지만 USD 포인트를 이 기기에 저장하지 못했습니다. 같은 충전 요청으로 재시도해 주세요.");
        }
      }

      stoneBalance = newStoneBalance;
      pendingDeposit = null;
      localStorage.removeItem(PENDING_DEPOSIT_KEY);
      const channel = typeof BroadcastChannel === "function" ? new BroadcastChannel("onetoria_gold_demo_magicstone") : null;
      channel?.postMessage({ type: "magicstone-debited", userId: user.id, stoneBalance });
      channel?.close();
      render();
      renderFundingStatus();
      showMessage(`${creditedPoints.toLocaleString("en-US")} USD 포인트 충전 완료 · $${(creditedPoints / 100).toFixed(2)}`, false);
    } catch (error) {
      console.error("USD 포인트 충전 실패", error);
      setFundingStatus(`충전 확인 실패: ${error.message || "같은 요청으로 다시 시도해 주세요."}`);
    } finally {
      button.textContent = "USD 포인트 충전";
      updateFundingEstimate();
    }
  }

  function placeOrder(side) {
    if (!isQuoteFresh()) {
      showMessage("유효한 실시간 시세를 받은 뒤 주문할 수 있습니다.", true);
      return;
    }
    if (account.balanceCents < 1 || getMetrics().freeMargin <= 0) {
      showMessage("먼저 마정석을 USD 포인트로 충전한 뒤 모의 주문할 수 있습니다.", true);
      return;
    }
    const quantity = Number($("quantity").value);
    const leverage = Number($("leverage").value);
    if (!Number.isFinite(quantity) || quantity < 0.01 || quantity > 100 ||
        Math.abs(quantity * 100 - Math.round(quantity * 100)) > 1e-8) {
      showMessage("수량은 0.01~100 oz 범위에서 0.01 단위로 입력해 주세요.", true);
      return;
    }
    const requiredMargin = quote.price * quantity / leverage;
    if (requiredMargin > getMetrics().freeMargin) {
      showMessage("주문 가능 증거금이 부족합니다. 수량을 줄이거나 포지션을 청산해 주세요.", true);
      return;
    }
    account.positions.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, side, quantity, entry: quote.price, leverage, openedAt: Date.now() });
    if (!saveAccount()) {
      account.positions.pop();
      render();
      return;
    }
    render();
    showMessage(`${side === "buy" ? "매수" : "매도"} ${quantity.toFixed(2)} oz 모의 주문 완료 · ${priceFormat(quote.price)} USD`, false);
  }

  function closePosition(id) {
    const index = account.positions.findIndex((position) => position.id === id);
    if (index < 0) return;
    if (!isQuoteFresh()) {
      showMessage("유효한 실시간 시세가 없어서 청산할 수 없습니다. 시세를 새로고침해 주세요.", true);
      return;
    }
    const [position] = account.positions.splice(index, 1);
    const previousBalanceCents = account.balanceCents;
    const pnl = getPnl(position);
    account.balanceCents = Math.max(0, account.balanceCents + Math.round(pnl * 100));
    if (!saveAccount()) {
      account.balanceCents = previousBalanceCents;
      account.positions.splice(index, 0, position);
      render();
      return;
    }
    render();
    showMessage(`포지션 청산 완료 · 실현 손익 ${money(pnl)}`, false);
  }

  function runStopOut() {
    let metrics = getMetrics();
    if (!account.positions.length || metrics.margin <= 0 || metrics.equity / metrics.margin > 0.5) return;
    const previousState = { ...account, positions: [...account.positions] };
    const worstFirst = [...account.positions].sort((a, b) => getPnl(a) - getPnl(b));
    const closedIds = [];
    for (const position of worstFirst) {
      if (metrics.margin <= 0 || metrics.equity / metrics.margin > 0.5) break;
      const index = account.positions.findIndex((item) => item.id === position.id);
      if (index < 0) continue;
      const [closed] = account.positions.splice(index, 1);
      account.balanceCents = Math.max(0, account.balanceCents + Math.round(getPnl(closed) * 100));
      closedIds.push(closed.id);
      metrics = getMetrics();
    }
    if (closedIds.length) {
      if (!saveAccount()) {
        account = previousState;
        renderPositions();
        return;
      }
      showMessage(`증거금 비율 50% 이하: 위험 관리 규칙에 따라 ${closedIds.length}개 포지션을 자동 청산했습니다.`, true);
    }
  }

  async function loadCandles() {
    const refresh = $("refreshCandles");
    refresh.disabled = true;
    $("chartEmpty").classList.remove("hidden");
    $("chartEmpty").textContent = "실제 일봉 데이터를 불러오는 중…";
    try {
      const response = await fetch(CANDLES_API_URL, { signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error(`캔들 API 응답 오류 (${response.status})`);
      const data = await response.json();
      if (data.symbol !== "GC=F" || data.interval !== "1d" || !Array.isArray(data.candles)) {
        throw new Error("일봉 데이터 형식이 올바르지 않습니다.");
      }
      candles = data.candles.filter((candle) =>
        candle && Number.isFinite(candle.time) &&
        [candle.open, candle.high, candle.low, candle.close].every((value) => Number.isFinite(value) && value > 0) &&
        candle.high >= Math.max(candle.open, candle.close) &&
        candle.low <= Math.min(candle.open, candle.close) &&
        candle.high >= candle.low
      ).sort((a, b) => a.time - b.time);
      if (candles.length < 2) throw new Error("표시할 과거 캔들이 충분하지 않습니다.");
      $("chartPrice").textContent = `GC=F 최근 종가 ${priceFormat(candles[candles.length - 1].close)} · ${new Date(candles[candles.length - 1].time).toLocaleDateString("ko-KR", { timeZone: "America/New_York" })}`;
      $("sessionHigh").textContent = priceFormat(Math.max(...candles.map((candle) => candle.high)));
      $("sessionLow").textContent = priceFormat(Math.min(...candles.map((candle) => candle.low)));
      drawChart();
    } catch (error) {
      candles = [];
      $("chartPrice").textContent = "캔들 데이터 조회 실패";
      $("chartEmpty").textContent = error.name === "TimeoutError"
        ? "일봉 API 응답 시간 초과. 새로고침해 주세요."
        : error.message;
      $("chartEmpty").classList.remove("hidden");
      console.error("금 선물 캔들 조회 실패", error);
    } finally {
      refresh.disabled = false;
    }
  }

  function drawChart() {
    const canvas = $("priceChart");
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    const context = canvas.getContext("2d");
    context.scale(ratio, ratio);
    const visibleCandles = chartDays === 30 ? candles : candles.slice(-chartDays);
    const empty = $("chartEmpty");
    empty.classList.toggle("hidden", visibleCandles.length > 0);
    if (!visibleCandles.length) return;
    const width = rect.width;
    const height = rect.height;
    const padding = { top: 16, right: 68, bottom: 24, left: 8 };
    const low = Math.min(...visibleCandles.map((candle) => candle.low));
    const high = Math.max(...visibleCandles.map((candle) => candle.high));
    const spread = Math.max(high - low, high * 0.00015);
    const chartLow = low - spread * 0.08;
    const chartHigh = high + spread * 0.08;
    const plotWidth = width - padding.left - padding.right;
    const plotHeight = height - padding.top - padding.bottom;
    const x = (index) => padding.left + (index + 0.5) * plotWidth / visibleCandles.length;
    const y = (price) => padding.top + (chartHigh - price) * plotHeight / (chartHigh - chartLow);
    context.font = "11px 'JetBrains Mono', monospace";
    context.textAlign = "right";
    for (let i = 0; i <= 4; i++) {
      const lineY = padding.top + i * plotHeight / 4;
      const label = chartHigh - i * (chartHigh - chartLow) / 4;
      context.strokeStyle = "rgba(148,163,184,.14)";
      context.beginPath();
      context.moveTo(padding.left, lineY);
      context.lineTo(width - padding.right, lineY);
      context.stroke();
      context.fillStyle = "#8190a6";
      context.fillText(priceFormat(label), width - 5, lineY + 4);
    }
    const candleWidth = Math.max(2, Math.min(14, plotWidth / visibleCandles.length * 0.62));
    visibleCandles.forEach((candle, index) => {
      const centerX = x(index);
      const rising = candle.close >= candle.open;
      const color = rising ? "#34d399" : "#fb7185";
      const top = y(Math.max(candle.open, candle.close));
      const bodyHeight = Math.max(1.5, Math.abs(y(candle.open) - y(candle.close)));
      context.strokeStyle = color;
      context.fillStyle = rising ? "rgba(52,211,153,.78)" : "rgba(251,113,133,.78)";
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(centerX, y(candle.high));
      context.lineTo(centerX, y(candle.low));
      context.stroke();
      context.fillRect(centerX - candleWidth / 2, top, candleWidth, bodyHeight);
      context.strokeRect(centerX - candleWidth / 2, top, candleWidth, bodyHeight);
    });

    const labelCount = Math.min(5, visibleCandles.length);
    context.textAlign = "center";
    context.fillStyle = "#8190a6";
    for (let i = 0; i < labelCount; i++) {
      const index = labelCount === 1 ? 0 : Math.round(i * (visibleCandles.length - 1) / (labelCount - 1));
      const candle = visibleCandles[index];
      context.fillText(new Date(candle.time).toLocaleDateString("ko-KR", { timeZone: "America/New_York", month: "2-digit", day: "2-digit" }), x(index), height - 7);
    }
  }

  $("buyButton").addEventListener("click", () => placeOrder("buy"));
  $("sellButton").addEventListener("click", () => placeOrder("sell"));
  $("fundingButton").addEventListener("click", chargeUsdPoints);
  $("stoneAmount").addEventListener("input", updateFundingEstimate);
  $("refreshQuote").addEventListener("click", loadQuote);
  $("refreshCandles").addEventListener("click", loadCandles);
  $("quantity").addEventListener("input", updateOrderEstimate);
  $("leverage").addEventListener("change", updateOrderEstimate);
  document.querySelectorAll("[data-qty-step]").forEach((button) => {
    button.addEventListener("click", () => {
      const next = Math.min(100, Math.max(0.01, Number($("quantity").value || 0) + Number(button.dataset.qtyStep)));
      $("quantity").value = next.toFixed(2);
      updateOrderEstimate();
    });
  });
  document.querySelectorAll("[data-days]").forEach((button) => {
    button.addEventListener("click", () => {
      chartDays = Number(button.dataset.days);
      document.querySelectorAll("[data-days]").forEach((item) => item.classList.toggle("active", item === button));
      drawChart();
    });
  });
  $("positionsBody").addEventListener("click", (event) => {
    const button = event.target.closest("[data-position-id]");
    if (button) closePosition(button.dataset.positionId);
  });
  $("resetAccount").addEventListener("click", () => {
    if (!window.confirm("모의 계좌를 초기화할까요? 보유 USD 포인트와 열린 포지션이 삭제되며, 사용한 마정석은 반환되지 않습니다.")) return;
    const previousAccount = account;
    account = { schemaVersion: ACCOUNT_SCHEMA, balanceCents: STARTING_BALANCE_CENTS, appliedDepositIds: [], positions: [] };
    if (!saveAccount()) {
      account = previousAccount;
      render();
      return;
    }
    render();
    showMessage("모의 계좌를 초기화했습니다.", false);
  });
  window.addEventListener("resize", drawChart);
  new ResizeObserver(drawChart).observe($("priceChart"));

  render();
  saveAccount();
  initializeFunding();
  loadCandles();
  loadQuote();
  quoteTimer = window.setInterval(() => {
    if (!document.hidden) loadQuote();
  }, POLL_INTERVAL);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) loadQuote();
  });
  window.addEventListener("pagehide", () => window.clearInterval(quoteTimer), { once: true });
})();
