(() => {
  "use strict";

  const PRICE_API_URL = "https://biquote.io/api/XAUUSD";
  const QUOTE_HUB_URL = "https://biquote.io/hubs/tick";
  const CANDLES_API_URL = "/.netlify/functions/gold-candles";
  const FALLBACK_POLL_INTERVAL = 30000;
  const QUOTE_HEALTH_INTERVAL = 5000;
  const MAX_QUOTE_AGE = 5 * 60 * 1000;
  const STORAGE_KEY = "onetoria.gold-paper-account.v1";
  const ACCOUNT_SCHEMA = 3;
  const STARTING_BALANCE_CENTS = 0;
  const PENDING_DEPOSIT_KEY = "onetoria.gold-paper-pending-deposit.v2-gold"; // v0.525: 골드 충전 (1,000골드 = 1P)
  const GOLD_PER_POINT = 1000;
  const MARGIN_CALL_LEVEL = 100;
  const STOP_OUT_LEVEL = 50;
  const DAY_MS = 24 * 60 * 60 * 1000;
  const MAX_HISTORY_ITEMS = 100;
  const ORDER_TYPES = new Set(["buy-limit", "sell-limit", "buy-stop", "sell-stop"]);
  const DEFAULT_BROKER_SETTINGS = {
    spreadPerOunce: 0.30,
    commissionPerOunce: 0,
    longSwapAnnualPercent: 0,
    shortSwapAnnualPercent: 0
  };
  const CANDLE_INTERVAL_LABELS = { "5m": "5분", "15m": "15분", "30m": "30분", "1h": "1시간", "4h": "4시간", "1d": "1일" };
  const DEFAULT_RANGE_DAYS = { "5m": 1, "15m": 1, "30m": 7, "1h": 7, "4h": 30, "1d": 30 };
  const $ = (id) => document.getElementById(id);
  const money = (value) => `$${Number(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const priceFormat = (value) => Number(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  let quote = null;
  let quoteConnection = null;
  let connectionStarting = false;
  let reconnectTimer = null;
  let fallbackTimer = null;
  let quoteHealthTimer = null;
  let reconnectAttempts = 0;
  let lastQuoteFreshState = null;
  let renderFrame = 0;
  let fetching = false;
  let chartDays = 30;
  let candleInterval = "1d";
  let candleRequestId = 0;
  let marginCallNotified = false;
  let candles = [];
  let supabase = null;
  let user = null;
  let stoneBalance = 0; // v0.525: 서버 골드 잔액(gold_balance) — 마정석 충전은 골드로 일원화
  let goldAccount = null;
  let fundingReady = false;
  let pendingDeposit = null;

  function normalizePrice(value) {
    return Number.isFinite(value) && value > 0 ? value : null;
  }

  function normalizeBrokerSettings(settings) {
    const normalize = (key, minimum, maximum) => {
      const value = Number(settings?.[key]);
      return Number.isFinite(value) ? Math.min(maximum, Math.max(minimum, value)) : DEFAULT_BROKER_SETTINGS[key];
    };
    return {
      spreadPerOunce: normalize("spreadPerOunce", 0, 100),
      commissionPerOunce: normalize("commissionPerOunce", 0, 100),
      longSwapAnnualPercent: normalize("longSwapAnnualPercent", -100, 100),
      shortSwapAnnualPercent: normalize("shortSwapAnnualPercent", -100, 100)
    };
  }

  function createEmptyAccount() {
    return {
      schemaVersion: ACCOUNT_SCHEMA,
      balanceCents: STARTING_BALANCE_CENTS,
      appliedDepositIds: [],
      positions: [],
      pendingOrders: [],
      history: [],
      brokerSettings: { ...DEFAULT_BROKER_SETTINGS }
    };
  }

  function readAccount() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if ((saved?.schemaVersion === 2 || saved?.schemaVersion === ACCOUNT_SCHEMA) && Number.isSafeInteger(saved.balanceCents) &&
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
            openedAt: Number.isFinite(position.openedAt) ? position.openedAt : Date.now(),
            stopLoss: normalizePrice(position.stopLoss),
            takeProfit: normalizePrice(position.takeProfit),
            financingAt: Number.isFinite(position.financingAt) ? position.financingAt : Date.now(),
            openCommissionCents: Number.isSafeInteger(position.openCommissionCents) ? Math.max(0, position.openCommissionCents) : 0,
            swapCents: Number.isSafeInteger(position.swapCents) ? position.swapCents : 0
          })),
          pendingOrders: Array.isArray(saved.pendingOrders) ? saved.pendingOrders.filter((order) =>
            order && ORDER_TYPES.has(order.type) &&
            order.side === (order.type.startsWith("buy-") ? "buy" : "sell") &&
            Number.isFinite(order.quantity) && order.quantity > 0 && Number.isFinite(order.triggerPrice) && order.triggerPrice > 0 &&
            Number.isFinite(order.leverage) && order.leverage >= 1 && order.leverage <= 100
          ).map((order) => ({
            id: String(order.id),
            side: order.side,
            type: order.type,
            quantity: order.quantity,
            triggerPrice: order.triggerPrice,
            leverage: order.leverage,
            stopLoss: normalizePrice(order.stopLoss),
            takeProfit: normalizePrice(order.takeProfit),
            createdAt: Number.isFinite(order.createdAt) ? order.createdAt : Date.now()
          })) : [],
          history: Array.isArray(saved.history) ? saved.history.filter((item) =>
            item && (item.side === "buy" || item.side === "sell") &&
            Number.isFinite(item.quantity) && item.quantity > 0 && Number.isFinite(item.closedAt)
          ).slice(0, MAX_HISTORY_ITEMS).map((item) => ({
            id: String(item.id),
            side: item.side,
            quantity: item.quantity,
            entry: normalizePrice(item.entry),
            exit: normalizePrice(item.exit),
            realizedPnlCents: Number.isSafeInteger(item.realizedPnlCents) ? item.realizedPnlCents : 0,
            feesCents: Number.isSafeInteger(item.feesCents) ? Math.max(0, item.feesCents) : 0,
            swapCents: Number.isSafeInteger(item.swapCents) ? item.swapCents : 0,
            closedAt: item.closedAt,
            reason: typeof item.reason === "string" ? item.reason : "closed"
          })) : [],
          brokerSettings: normalizeBrokerSettings(saved.brokerSettings)
        };
      }
    } catch (error) {
      console.warn("모의 계좌를 불러오지 못했습니다.", error);
    }
    return createEmptyAccount();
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

  function getBid() {
    if (!quote) return 0;
    const additionalSpread = getEffectiveSpread() - (quote.ask - quote.bid);
    return Math.max(0.01, quote.bid - additionalSpread / 2);
  }

  function getAsk() {
    if (!quote) return 0;
    const additionalSpread = getEffectiveSpread() - (quote.ask - quote.bid);
    return quote.ask + additionalSpread / 2;
  }

  function getEffectiveSpread() {
    return quote ? Math.max(account.brokerSettings.spreadPerOunce, quote.ask - quote.bid) : 0;
  }

  function getPositionExitPrice(position) {
    return position.side === "buy" ? getBid() : getAsk();
  }

  function getCommissionCents(quantity) {
    return Math.round(account.brokerSettings.commissionPerOunce * quantity * 100);
  }

  function copyAccount() {
    return JSON.parse(JSON.stringify(account));
  }

  function addHistory(item) {
    account.history.unshift(item);
    account.history = account.history.slice(0, MAX_HISTORY_ITEMS);
  }

  function getMetrics() {
    const floating = quote ? account.positions.reduce((total, position) => total + getPnl(position), 0) : 0;
    const margin = account.positions.reduce((total, position) =>
      total + getPositionExitPrice(position) * position.quantity / position.leverage, 0);
    const reservedMargin = account.pendingOrders.reduce((total, order) =>
      total + order.triggerPrice * order.quantity / order.leverage + getCommissionCents(order.quantity) / 100, 0);
    const equity = account.balanceCents / 100 + floating;
    const usedMargin = margin + reservedMargin;
    return {
      floating,
      margin,
      reservedMargin,
      usedMargin,
      equity,
      marginLevel: margin > 0 ? equity / margin * 100 : null,
      freeMargin: equity - usedMargin
    };
  }

  function getPnl(position) {
    if (!quote) return 0;
    const direction = position.side === "buy" ? 1 : -1;
    return (getPositionExitPrice(position) - position.entry) * position.quantity * direction -
      getCommissionCents(position.quantity) / 100;
  }

  function updateQuoteStatus(text, className) {
    const status = $("quoteStatus");
    status.classList.remove("connected", "error");
    if (className) status.classList.add(className);
    $("quoteStatusText").textContent = text;
  }

  function updateQuoteConnectionStatus() {
    if (quote?.marketState === "closed") {
      updateQuoteStatus("시장 휴장 · 주문 중지", null);
      return;
    }
    if (!isQuoteFresh()) {
      updateQuoteStatus(quote ? "시세 지연 · 주문 중지" : "시세 연결 중", quote ? "error" : null);
      return;
    }
    const streaming = quoteConnection?.state === window.signalR?.HubConnectionState?.Connected;
    updateQuoteStatus(
      streaming ? "Biquote 실시간 틱 연결됨" : "Biquote 시세 연결됨 · 틱 스트림 재연결 중",
      "connected"
    );
  }

  function scheduleRender() {
    if (renderFrame) return;
    renderFrame = window.requestAnimationFrame(() => {
      renderFrame = 0;
      render();
    });
  }

  function acceptQuote(data) {
    const bid = Number(data?.bid);
    const ask = Number(data?.ask);
    const updatedAt = Date.parse(data?.timestamp);
    if (data?.symbol !== "XAUUSD" || !Number.isFinite(bid) || bid <= 0 ||
        !Number.isFinite(ask) || ask < bid || ask - bid > 100 ||
        !Number.isFinite(updatedAt)) {
      throw new Error("Biquote 시세 응답 형식이 올바르지 않습니다.");
    }
    if (quote && updatedAt < quote.updatedAt) return false;

    quote = {
      price: (bid + ask) / 2,
      bid,
      ask,
      updatedAt,
      marketState: String(data.marketState || "open").toLowerCase(),
      stale: data.stale === true,
      source: data.source || "Biquote"
    };
    updateQuoteDisplay();
    lastQuoteFreshState = isQuoteFresh();
    updateQuoteConnectionStatus();
    if (isQuoteFresh()) {
      if (!applyOvernightFinancing()) return true;
      processPendingOrders();
      processPositionStops();
      runMarginRisk();
    }
    scheduleRender();
    return true;
  }

  async function loadQuote() {
    if (fetching) return;
    fetching = true;
    $("refreshQuote").disabled = true;
    try {
      if (quoteConnection?.state === window.signalR?.HubConnectionState?.Connected) {
        const tick = await quoteConnection.invoke("GetLatestTick", "XAUUSD");
        acceptQuote(tick);
        return;
      }
      const response = await fetch(PRICE_API_URL, { signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error(`Biquote 시세 API 응답 오류 (${response.status})`);
      acceptQuote(await response.json());
    } catch (error) {
      updateQuoteConnectionStatus();
      $("quoteUpdated").textContent = error.name === "TimeoutError" ? "시세 응답 시간 초과. 다시 시도해 주세요." : error.message;
      console.error("Biquote 시세 조회 실패", error);
    } finally {
      fetching = false;
      $("refreshQuote").disabled = false;
      scheduleRender();
    }
  }

  function startRestFallback() {
    if (fallbackTimer || document.hidden) return;
    fallbackTimer = window.setInterval(() => {
      if (document.hidden) return;
      if (quoteConnection?.state === window.signalR?.HubConnectionState?.Connected) {
        window.clearInterval(fallbackTimer);
        fallbackTimer = null;
        return;
      }
      loadQuote();
    }, FALLBACK_POLL_INTERVAL);
  }

  function stopRestFallback() {
    if (!fallbackTimer) return;
    window.clearInterval(fallbackTimer);
    fallbackTimer = null;
  }

  function scheduleQuoteReconnect() {
    if (reconnectTimer || document.hidden) return;
    const delay = Math.min(1000 * (2 ** Math.min(reconnectAttempts, 5)), 30000);
    reconnectAttempts += 1;
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = null;
      connectQuoteStream();
    }, delay);
  }

  async function subscribeQuoteStream() {
    await quoteConnection.invoke("Subscribe", ["XAUUSD"]);
    acceptQuote(await quoteConnection.invoke("GetLatestTick", "XAUUSD"));
    reconnectAttempts = 0;
    stopRestFallback();
    updateQuoteConnectionStatus();
  }

  async function connectQuoteStream() {
    if (document.hidden || connectionStarting) return;
    if (!window.signalR) {
      updateQuoteConnectionStatus();
      startRestFallback();
      return;
    }
    const states = window.signalR.HubConnectionState;
    if (quoteConnection && quoteConnection.state !== states.Disconnected) return;

    connectionStarting = true;
    try {
      if (!quoteConnection) {
        quoteConnection = new window.signalR.HubConnectionBuilder()
          .withUrl(QUOTE_HUB_URL, { withCredentials: false })
          .withAutomaticReconnect([0, 2000, 10000, 30000])
          .build();
        quoteConnection.on("ReceiveTick", (tick) => {
          try {
            acceptQuote(tick);
          } catch (error) {
            console.error("Biquote 틱 데이터 처리 실패", error);
          }
        });
        quoteConnection.onreconnecting(() => {
          updateQuoteConnectionStatus();
          startRestFallback();
        });
        quoteConnection.onreconnected(async () => {
          try {
            await subscribeQuoteStream();
          } catch (error) {
            console.error("Biquote 틱 재구독 실패", error);
            startRestFallback();
            quoteConnection.stop().catch((stopError) => console.error("Biquote 연결 종료 실패", stopError));
          }
        });
        quoteConnection.onclose(() => {
          updateQuoteConnectionStatus();
          startRestFallback();
          scheduleQuoteReconnect();
        });
      }
      await quoteConnection.start();
      await subscribeQuoteStream();
    } catch (error) {
      console.error("Biquote 틱 스트림 연결 실패", error);
      updateQuoteConnectionStatus();
      startRestFallback();
      scheduleQuoteReconnect();
    } finally {
      connectionStarting = false;
      scheduleRender();
    }
  }

  function checkQuoteFreshness() {
    const fresh = isQuoteFresh();
    if (fresh === lastQuoteFreshState) return;
    lastQuoteFreshState = fresh;
    updateQuoteConnectionStatus();
    scheduleRender();
  }

  function isQuoteFresh() {
    const age = quote ? Date.now() - quote.updatedAt : Infinity;
    return Boolean(quote && !quote.stale && quote.marketState !== "closed" &&
      age <= MAX_QUOTE_AGE && age >= -MAX_QUOTE_AGE);
  }

  function updateQuoteDisplay() {
    if (!quote) return;
    $("quotePrice").textContent = priceFormat(quote.price);
    $("quoteUpdated").textContent = `${quote.source} · 매수 ${priceFormat(quote.bid)} / 매도 ${priceFormat(quote.ask)} · ${new Date(quote.updatedAt).toLocaleString("ko-KR")}`;
  }

  function render() {
    const metrics = getMetrics();
    $("balanceValue").textContent = `${account.balanceCents.toLocaleString("en-US")}P · ${money(account.balanceCents / 100)}`;
    $("floatingPnl").textContent = money(metrics.floating);
    $("equityValue").textContent = money(metrics.equity);
    $("marginValue").textContent = money(metrics.usedMargin);
    $("freeMarginValue").textContent = money(metrics.freeMargin);
    $("marginLevelValue").textContent = metrics.marginLevel === null ? "—" : `${metrics.marginLevel.toFixed(1)}%`;
    const marginWarning = metrics.marginLevel !== null && metrics.marginLevel <= MARGIN_CALL_LEVEL;
    $("marginLevelValue").classList.toggle("negative", marginWarning);
    $("marginStatus").textContent = metrics.marginLevel === null
      ? `마진콜 ${MARGIN_CALL_LEVEL}% · Stop Out ${STOP_OUT_LEVEL}%`
      : metrics.marginLevel <= STOP_OUT_LEVEL
        ? `Stop Out 기준 ${STOP_OUT_LEVEL}% 도달`
        : marginWarning
          ? `마진콜 ${MARGIN_CALL_LEVEL}% 이하 · 추가 충전 또는 포지션 축소 필요`
          : "정상";
    $("marginStatus").classList.toggle("risk-warning", marginWarning);
    $("floatingPnl").classList.toggle("positive", metrics.floating >= 0);
    $("floatingPnl").classList.toggle("negative", metrics.floating < 0);
    $("equityValue").classList.toggle("negative", metrics.equity < 0);
    renderPositions();
    renderPendingOrders();
    renderHistory();
    updateOrderEstimate();
    updateFundingEstimate();
    drawChart();
    const canTrade = Boolean(isQuoteFresh() && metrics.freeMargin > 0 &&
      (metrics.marginLevel === null || metrics.marginLevel > MARGIN_CALL_LEVEL));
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
      cell.colSpan = 9;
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
        quote ? priceFormat(getPositionExitPrice(position)) : "—",
        `1:${position.leverage}`,
        money(getPnl(position)),
        money((quote ? getPositionExitPrice(position) : position.entry) * position.quantity / position.leverage)
      ];
      for (const value of values.slice(0, 4)) {
        const cell = row.insertCell();
        cell.textContent = value;
      }
      const protectionCell = row.insertCell();
      const protectionInputs = document.createElement("div");
      protectionInputs.className = "protection-inputs";
      for (const [field, label] of [["stopLoss", "SL"], ["takeProfit", "TP"]]) {
        const input = document.createElement("input");
        input.type = "number";
        input.min = "0.01";
        input.step = "0.01";
        input.placeholder = label;
        input.value = position[field] ?? "";
        input.dataset.positionId = position.id;
        input.dataset.protection = field;
        input.setAttribute("aria-label", `${label} 가격 ${position.side === "buy" ? "매수" : "매도"} ${position.quantity.toFixed(2)} oz`);
        protectionInputs.append(input);
      }
      protectionCell.append(protectionInputs);
      for (const value of values.slice(4)) {
        const cell = row.insertCell();
        cell.textContent = value;
      }
      const pnlCell = row.cells[6];
      pnlCell.classList.add(getPnl(position) >= 0 ? "positive" : "negative");
      const actionCell = row.insertCell();
      const closeButton = document.createElement("button");
      closeButton.type = "button";
      closeButton.className = "close-position";
      closeButton.dataset.closePositionId = position.id;
      closeButton.textContent = "청산";
      actionCell.append(closeButton);
    }
  }

  function renderPendingOrders() {
    const body = $("pendingOrdersBody");
    $("pendingOrderCount").textContent = `${account.pendingOrders.length}건`;
    body.replaceChildren();
    if (!account.pendingOrders.length) {
      const row = body.insertRow();
      row.className = "empty-row";
      const cell = row.insertCell();
      cell.colSpan = 7;
      cell.textContent = "예약 주문이 없습니다.";
      return;
    }
    for (const order of account.pendingOrders) {
      const row = body.insertRow();
      const typeCell = row.insertCell();
      const orderTypeLabels = {
        "buy-limit": "매수 지정가",
        "buy-stop": "매수 스탑",
        "sell-limit": "매도 지정가",
        "sell-stop": "매도 스탑"
      };
      typeCell.textContent = orderTypeLabels[order.type] || order.type;
      const values = [
        order.quantity.toFixed(2),
        priceFormat(order.triggerPrice),
        `1:${order.leverage}`,
        `${order.stopLoss ? priceFormat(order.stopLoss) : "—"} / ${order.takeProfit ? priceFormat(order.takeProfit) : "—"}`,
        new Date(order.createdAt).toLocaleString("ko-KR")
      ];
      for (const value of values) {
        const cell = row.insertCell();
        cell.textContent = value;
      }
      const actionCell = row.insertCell();
      const cancelButton = document.createElement("button");
      cancelButton.type = "button";
      cancelButton.className = "close-position";
      cancelButton.dataset.cancelOrderId = order.id;
      cancelButton.textContent = "취소";
      actionCell.append(cancelButton);
    }
  }

  function renderHistory() {
    const body = $("historyBody");
    $("historyCount").textContent = `${account.history.length}건`;
    body.replaceChildren();
    if (!account.history.length) {
      const row = body.insertRow();
      row.className = "empty-row";
      const cell = row.insertCell();
      cell.colSpan = 9;
      cell.textContent = "거래 내역이 없습니다.";
      return;
    }
    const reasonLabels = {
      manual: "수동 청산",
      stop_loss: "손절",
      take_profit: "익절",
      stop_out: "강제 청산",
      pending_cancelled: "예약 취소",
      pending_rejected: "예약 거부"
    };
    for (const item of account.history) {
      const row = body.insertRow();
      const values = [
        new Date(item.closedAt).toLocaleString("ko-KR"),
        item.side === "buy" ? "매수" : "매도",
        item.quantity.toFixed(2),
        item.entry ? priceFormat(item.entry) : "—",
        item.exit ? priceFormat(item.exit) : "—",
        money(item.feesCents / 100),
        money(item.swapCents / 100),
        money(item.realizedPnlCents / 100),
        reasonLabels[item.reason] || item.reason
      ];
      for (const value of values) {
        const cell = row.insertCell();
        cell.textContent = value;
      }
      row.cells[7].classList.add(item.realizedPnlCents >= 0 ? "positive" : "negative");
    }
  }

  function updateOrderEstimate() {
    const quantity = Number($("quantity").value);
    const leverage = Number($("leverage").value);
    if (!Number.isFinite(quantity) || quantity <= 0 || !quote) {
      $("notionalEstimate").textContent = "—";
      $("marginEstimate").textContent = "—";
      $("costEstimate").textContent = "—";
      $("sensitivityEstimate").textContent = "—";
      return;
    }
    const notional = quote.price * quantity;
    $("notionalEstimate").textContent = money(notional);
    $("marginEstimate").textContent = money(notional / leverage);
    $("costEstimate").textContent = money(
      getEffectiveSpread() * quantity +
      2 * account.brokerSettings.commissionPerOunce * quantity
    );
    $("sensitivityEstimate").textContent = money(quantity);
  }

  function renderBrokerSettings() {
    $("spreadSetting").value = account.brokerSettings.spreadPerOunce.toFixed(2);
    $("commissionSetting").value = account.brokerSettings.commissionPerOunce.toFixed(2);
    $("longSwapSetting").value = account.brokerSettings.longSwapAnnualPercent.toFixed(2);
    $("shortSwapSetting").value = account.brokerSettings.shortSwapAnnualPercent.toFixed(2);
  }

  function saveBrokerSettings() {
    const values = {
      spreadPerOunce: Number($("spreadSetting").value),
      commissionPerOunce: Number($("commissionSetting").value),
      longSwapAnnualPercent: Number($("longSwapSetting").value),
      shortSwapAnnualPercent: Number($("shortSwapSetting").value)
    };
    const valid = Number.isFinite(values.spreadPerOunce) && values.spreadPerOunce >= 0 && values.spreadPerOunce <= 100 &&
      Number.isFinite(values.commissionPerOunce) && values.commissionPerOunce >= 0 && values.commissionPerOunce <= 100 &&
      Number.isFinite(values.longSwapAnnualPercent) && Math.abs(values.longSwapAnnualPercent) <= 100 &&
      Number.isFinite(values.shortSwapAnnualPercent) && Math.abs(values.shortSwapAnnualPercent) <= 100;
    if (!valid) {
      $("brokerSettingsStatus").textContent = "입력 범위를 확인해 주세요.";
      return;
    }

    if (!applyOvernightFinancing()) return;
    const previous = copyAccount();
    account.brokerSettings = values;
    for (const position of account.positions) position.financingAt = Date.now();
    if (!saveAccount()) {
      account = previous;
      renderBrokerSettings();
      return;
    }
    $("brokerSettingsStatus").textContent = "거래 조건을 저장했습니다.";
    runMarginRisk();
    render();
  }

  function updateOrderTypeUi() {
    $("pendingPriceField").hidden = $("orderType").value === "market";
  }

  function readOptionalPrice(target) {
    const field = typeof target === "string" ? $(target) : target;
    const value = field.value.trim();
    if (!value) return null;
    const price = Number(value);
    return Number.isFinite(price) && price > 0 ? price : NaN;
  }

  function protectionError(side, stopLoss, takeProfit, bid, ask) {
    if (Number.isNaN(stopLoss) || Number.isNaN(takeProfit)) return "손절가와 익절가는 0보다 큰 가격으로 입력해 주세요.";
    if (stopLoss !== null && (side === "buy" ? stopLoss >= bid : stopLoss <= ask)) {
      return "매수 손절가는 현재 매수호가보다 낮게, 매도 손절가는 현재 매도호가보다 높게 입력해 주세요.";
    }
    if (takeProfit !== null && (side === "buy" ? takeProfit <= ask : takeProfit >= bid)) {
      return "매수 익절가는 현재 매도호가보다 높게, 매도 익절가는 현재 매수호가보다 낮게 입력해 주세요.";
    }
    return "";
  }

  function savePositionProtection(input) {
    const position = account.positions.find((item) => item.id === input.dataset.positionId);
    if (!position || !isQuoteFresh()) return;
    const stopLoss = readOptionalPrice(input.closest("tr").querySelector('[data-protection="stopLoss"]'));
    const takeProfit = readOptionalPrice(input.closest("tr").querySelector('[data-protection="takeProfit"]'));
    const error = protectionError(position.side, stopLoss, takeProfit, getBid(), getAsk());
    if (error) {
      showMessage(error, true);
      renderPositions();
      return;
    }
    const previous = copyAccount();
    position.stopLoss = stopLoss;
    position.takeProfit = takeProfit;
    if (!saveAccount()) account = previous;
    render();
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

  function setStoneBalanceDisplay(value) {
    $("stoneBalanceValue").textContent = value;
  }

  function updateFundingEstimate() {
    const amount = Number($("stoneAmount").value);
    const valid = Number.isSafeInteger(amount) && amount >= GOLD_PER_POINT && amount % GOLD_PER_POINT === 0;
    const pts = valid ? amount / GOLD_PER_POINT : 0;
    const retryingOwnRequest = pendingDeposit?.userId === user?.id;
    const pendingForAnotherUser = Boolean(pendingDeposit?.userId && user && pendingDeposit.userId !== user.id);
    const hasEnoughStones = retryingOwnRequest || amount <= stoneBalance;
    $("fundingPreview").textContent = valid ? `${pts.toLocaleString("en-US")}P · ${money(pts / 100)}` : "1,000골드 단위로 입력해 주세요";
    $("fundingStoneRequirement").textContent = valid ? `골드 ${amount.toLocaleString("en-US")}G 필요` : "필요 골드 (1,000골드 = 1P)";
    const btn = $("fundingButton");
    btn.disabled = !fundingReady || !user || stoneBalance < GOLD_PER_POINT || !valid || !hasEnoughStones || pendingForAnotherUser;
    if (btn.textContent !== "처리 중…") {
      btn.textContent = goldAccount ? "🪙 골드로 추가 충전" : "🪙 골드로 계좌 개설";
    }
    $("stoneAmount").disabled = Boolean(pendingDeposit);
    document.querySelectorAll("[data-funding-stones]").forEach((button) => {
      const presetStones = Number(button.dataset.fundingStones);
      const selected = valid && amount === presetStones;
      button.classList.toggle("active", selected);
      button.setAttribute("aria-pressed", String(selected));
      button.disabled = Boolean(pendingDeposit);
    });
    const maxBtn = $("fundingMaxBtn");
    if (maxBtn) {
      const maxGold = Math.floor(stoneBalance / GOLD_PER_POINT) * GOLD_PER_POINT;
      const isMax = valid && maxGold > 0 && amount === maxGold;
      maxBtn.classList.toggle("active", isMax);
      maxBtn.disabled = Boolean(pendingDeposit) || maxGold < GOLD_PER_POINT;
    }
  }

  async function initializeFunding() {
    try {
      const clientModule = await import("./supabase-init.js");
      supabase = clientModule.supabase;
      if (!clientModule.isConfigured || !supabase) {
        setStoneBalanceDisplay("사용 불가");
        setFundingStatus("계정 서비스를 사용할 수 없습니다. 잠시 후 다시 시도해 주세요.");
        return;
      }

      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      user = sessionData?.session?.user || null;
      if (!user) {
        setStoneBalanceDisplay("로그인 필요");
        setFundingStatus("골드 충전은 로그인 후 이용할 수 있습니다.", "./myworld.html");
        return;
      }

      const { data, error } = await supabase.rpc("myworld_gold_demo_status");
      if (error) {
        if (error.code === "PGRST202" || error.code === "42883") {
          setStoneBalanceDisplay("기능 설치 필요");
          setFundingStatus("골드 충전 기능을 아직 설치하지 않았습니다.");
        } else {
          throw error;
        }
        return;
      }
      if (!data?.ok) {
        setStoneBalanceDisplay(data?.error === "profile_missing" ? "캐릭터 필요" : "조회 실패");
        setFundingStatus(data?.error === "profile_missing"
          ? "마이월드 캐릭터를 먼저 생성해 주세요."
          : data?.error === "login"
            ? "로그인 후 이용해 주세요."
            : `골드 잔액 조회 실패: ${data?.error || "알 수 없는 오류"}`);
        return;
      }

      stoneBalance = Number(data.goldBalance);
      goldAccount = data.accountOpened && data.account ? data.account : null;
      if (!Number.isSafeInteger(stoneBalance) || stoneBalance < 0) throw new Error("골드 잔액 응답이 올바르지 않습니다.");
      if (stoneBalance >= GOLD_PER_POINT && stoneBalance < Number($("stoneAmount").value)) {
        $("stoneAmount").value = String(Math.floor(stoneBalance / GOLD_PER_POINT) * GOLD_PER_POINT);
      }
      try {
        const savedRequest = JSON.parse(localStorage.getItem(PENDING_DEPOSIT_KEY) || "null");
        if (savedRequest && (typeof savedRequest.requestId !== "string" ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(savedRequest.requestId) ||
            typeof savedRequest.userId !== "string" ||
            !Number.isSafeInteger(savedRequest.stones) || savedRequest.stones < GOLD_PER_POINT)) {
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
      console.error("골드 충전 초기화 실패", error);
      setStoneBalanceDisplay("조회 실패");
      setFundingStatus(`계정 연결 실패: ${error.message || "다시 시도해 주세요."}`);
    } finally {
      updateFundingEstimate();
    }
  }

  function renderFundingStatus() {
    setStoneBalanceDisplay(`${stoneBalance.toLocaleString("en-US")}G`);
    const badge = $("goldAccountBadge");
    const titleEl = $("fundingTitle");
    const subEl = $("fundingSubtitle");
    const previewSub = $("fundingPreviewSub");
    if (goldAccount) {
      if (badge) badge.textContent = `✅ ${goldAccount.accountNo}`;
      if (titleEl) titleEl.textContent = `🪙 골드 → USD 포인트 추가 충전 (${goldAccount.accountNo})`;
      if (subEl) subEl.textContent = `개설 완료 · 누적 입금 ${Number(goldAccount.totalDepositedGold ?? Number(goldAccount.totalDepositedStones || 0) * GOLD_PER_POINT).toLocaleString("en-US")}G (${money(Number(goldAccount.totalCreditedPoints || 0) / 100)})`;
      if (previewSub) previewSub.textContent = "추가 충전 후 USD 포인트";
    } else {
      if (badge) badge.textContent = user ? "미개설 (골드 입금 시 개설)" : "로그인 필요";
      if (titleEl) titleEl.textContent = "🪙 내 골드로 금 모의투자 계좌 개설";
      if (subEl) subEl.textContent = "마이월드 골드로 나만의 금 모의투자 계좌를 개설하고 바로 주문할 수 있습니다";
      if (previewSub) previewSub.textContent = "계좌 개설 시 입금될 USD 포인트";
    }

    if (pendingDeposit?.userId === user?.id) {
      $("stoneAmount").value = String(pendingDeposit.stones);
      setFundingStatus(`골드 ${pendingDeposit.stones.toLocaleString("en-US")}G 입금 요청이 확인 대기 중입니다. 같은 요청으로 재시도합니다.`);
    } else if (pendingDeposit?.userId && user && pendingDeposit.userId !== user.id) {
      setFundingStatus("다른 계정의 입금 요청이 대기 중입니다. 해당 계정으로 로그인해 먼저 확인해 주세요.");
    } else if (goldAccount) {
      setFundingStatus(`계좌번호 ${goldAccount.accountNo} 개설됨 · 보유 골드 ${stoneBalance.toLocaleString("en-US")}G`);
    } else if (stoneBalance >= GOLD_PER_POINT) {
      setFundingStatus(`보유 골드 ${stoneBalance.toLocaleString("en-US")}G로 지금 바로 금 모의투자 계좌를 개설할 수 있습니다.`);
    } else {
      setFundingStatus("골드가 부족합니다 (최소 1,000골드). 마이월드에서 골드를 모은 뒤 계좌를 개설해 주세요.", "./myworld.html");
    }
    updateFundingEstimate();
  }

  async function chargeUsdPoints() {
    if (!user || !supabase) {
      setFundingStatus("골드 충전은 로그인 후 이용할 수 있습니다.", "./myworld.html");
      return;
    }
    if (pendingDeposit?.userId && pendingDeposit.userId !== user.id) {
      setFundingStatus("다른 계정의 충전 요청이 대기 중입니다. 해당 계정으로 로그인해 먼저 확인해 주세요.");
      return;
    }
    let request = pendingDeposit?.userId === user.id ? pendingDeposit : null;
    const amount = request ? request.stones : Number($("stoneAmount").value);
    if (!Number.isSafeInteger(amount) || amount < GOLD_PER_POINT || amount % GOLD_PER_POINT !== 0) {
      setFundingStatus("충전 골드는 1,000골드 단위로 입력해 주세요.");
      return;
    }
    if (!request && amount > stoneBalance) {
      setFundingStatus(`골드가 부족합니다. 보유 ${stoneBalance.toLocaleString("en-US")}G`);
      return;
    }
    const actionLabel = goldAccount ? "추가 충전" : "계좌 개설";
    const pts = amount / GOLD_PER_POINT;
    if (!window.confirm(`골드 ${amount.toLocaleString("en-US")}G를 사용해 USD 포인트 ${pts.toLocaleString("en-US")}P ($${(pts / 100).toFixed(2)})로 금 모의투자 ${actionLabel}을 진행할까요? 이 작업은 취소할 수 없습니다.`)) return;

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
    button.textContent = "처리 중…";
    setFundingStatus(goldAccount ? "골드 차감 및 USD 포인트 추가 충전을 확인하고 있습니다…" : "골드 차감 및 금 모의투자 계좌 개설을 처리하고 있습니다…");
    try {
      const { data, error } = await supabase.rpc("myworld_gold_demo_deposit_gold", {
        p_gold: request.stones,
        p_request_id: request.requestId
      });
      if (error) throw error;
      if (!data?.ok) {
        if (data?.error === "insufficient_gold") {
          stoneBalance = Number(data.goldBalance) || 0;
          pendingDeposit = null;
          localStorage.removeItem(PENDING_DEPOSIT_KEY);
          renderFundingStatus();
          setFundingStatus(`골드가 부족합니다. 현재 보유 ${stoneBalance.toLocaleString("en-US")}G`);
          return;
        }
        throw new Error(data?.error === "profile_missing" ? "마이월드 캐릭터가 없습니다." : data?.error || "충전에 실패했습니다.");
      }

      const creditedPoints = Number(data.creditedPoints);
      const newStoneBalance = Number(data.goldBalance);
      if (data.requestId !== request.requestId || creditedPoints !== request.stones / GOLD_PER_POINT ||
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
      if (data.accountOpened && data.account) {
        goldAccount = data.account;
      }
      pendingDeposit = null;
      localStorage.removeItem(PENDING_DEPOSIT_KEY);
      const channel = typeof BroadcastChannel === "function" ? new BroadcastChannel("onetoria_gold_demo_magicstone") : null;
      channel?.postMessage({ type: "gold-debited", userId: user.id, goldBalance: stoneBalance });
      channel?.close();
      render();
      renderFundingStatus();
      showMessage(
        data.justOpened && goldAccount
          ? `🎉 금 모의투자 계좌(${goldAccount.accountNo}) 개설 완료! ${creditedPoints.toLocaleString("en-US")}P ($${(creditedPoints / 100).toFixed(2)}) 입금`
          : `${creditedPoints.toLocaleString("en-US")} USD 포인트 충전 완료 · $${(creditedPoints / 100).toFixed(2)}`,
        false
      );
    } catch (error) {
      console.error("USD 포인트 충전 실패", error);
      setFundingStatus(`충전 확인 실패: ${error.message || "같은 요청으로 다시 시도해 주세요."}`);
    } finally {
      button.textContent = goldAccount ? "🪙 골드로 추가 충전" : "🪙 골드로 계좌 개설";
      updateFundingEstimate();
    }
  }

  function placeOrder(side) {
    if (!isQuoteFresh()) {
      showMessage("유효한 실시간 시세를 받은 뒤 주문할 수 있습니다.", true);
      return;
    }
    const metrics = getMetrics();
    if (account.balanceCents < 1 || metrics.freeMargin <= 0) {
      showMessage("먼저 골드를 USD 포인트로 충전한 뒤 모의 주문할 수 있습니다.", true);
      return;
    }
    if (metrics.marginLevel !== null && metrics.marginLevel <= MARGIN_CALL_LEVEL) {
      showMessage("마진콜 상태에서는 새 주문이 제한됩니다. USD 포인트를 충전하거나 포지션을 줄여 주세요.", true);
      return;
    }
    const quantity = Number($("quantity").value);
    const leverage = Number($("leverage").value);
    if (!Number.isFinite(quantity) || quantity < 0.01 || quantity > 100 ||
        Math.abs(quantity * 100 - Math.round(quantity * 100)) > 1e-8) {
      showMessage("수량은 0.01~100 oz 범위에서 0.01 단위로 입력해 주세요.", true);
      return;
    }
    const type = $("orderType").value;
    const pending = type !== "market";
    if (pending && (type.startsWith("buy-") ? "buy" : "sell") !== side) {
      showMessage("선택한 예약 주문의 매수·매도 방향과 버튼이 다릅니다.", true);
      return;
    }
    const triggerPrice = pending ? Number($("triggerPrice").value) : null;
    if (pending && (!Number.isFinite(triggerPrice) || triggerPrice <= 0)) {
      showMessage("예약 가격은 0보다 큰 값으로 입력해 주세요.", true);
      return;
    }
    const bid = getBid();
    const ask = getAsk();
    if ((type === "buy-limit" && triggerPrice >= ask) ||
        (type === "buy-stop" && triggerPrice <= ask) ||
        (type === "sell-limit" && triggerPrice <= bid) ||
        (type === "sell-stop" && triggerPrice >= bid)) {
      showMessage("예약 유형에 맞는 가격을 현재 시세와 비교해 입력해 주세요.", true);
      return;
    }
    const stopLoss = readOptionalPrice("stopLossPrice");
    const takeProfit = readOptionalPrice("takeProfitPrice");
    const reference = pending ? triggerPrice : side === "buy" ? ask : bid;
    const protectionMessage = protectionError(side, stopLoss, takeProfit, pending ? reference : bid, pending ? reference : ask);
    if (protectionMessage) {
      showMessage(protectionMessage, true);
      return;
    }
    const entryEstimate = pending ? triggerPrice : side === "buy" ? ask : bid;
    const requiredMargin = entryEstimate * quantity / leverage;
    const openingCommission = getCommissionCents(quantity) / 100;
    if (requiredMargin + openingCommission > metrics.freeMargin) {
      showMessage("주문 가능 증거금이 부족합니다. 수량을 줄이거나 포지션을 청산해 주세요.", true);
      return;
    }

    const previous = copyAccount();
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    if (pending) {
      account.pendingOrders.push({
        id, side, type, quantity, triggerPrice, leverage, stopLoss, takeProfit, createdAt: Date.now()
      });
    } else {
      createPosition(side, quantity, leverage, stopLoss, takeProfit, entryEstimate, type);
    }
    if (!saveAccount()) {
      account = previous;
      render();
      return;
    }
    render();
    if (pending) {
      showMessage(`${type} 예약 주문 등록 · ${quantity.toFixed(2)} oz · ${priceFormat(triggerPrice)} USD`, false);
      return;
    }
    runMarginRisk();
    render();
    showMessage(`${side === "buy" ? "매수" : "매도"} ${quantity.toFixed(2)} oz 모의 체결 · ${priceFormat(entryEstimate)} USD`, false);
  }

  function createPosition(side, quantity, leverage, stopLoss, takeProfit, entry, orderType) {
    const openCommissionCents = getCommissionCents(quantity);
    account.balanceCents = Math.max(0, account.balanceCents - openCommissionCents);
    account.positions.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      side,
      quantity,
      entry,
      leverage,
      stopLoss,
      takeProfit,
      openedAt: Date.now(),
      financingAt: Date.now(),
      openCommissionCents,
      swapCents: 0,
      orderType
    });
  }

  function settlePosition(position, exitPrice, reason) {
    const direction = position.side === "buy" ? 1 : -1;
    const grossPnlCents = Math.round((exitPrice - position.entry) * position.quantity * direction * 100);
    const closeCommissionCents = getCommissionCents(position.quantity);
    const balanceAdjustmentCents = grossPnlCents - closeCommissionCents;
    const realizedPnlCents = balanceAdjustmentCents - (position.openCommissionCents || 0);
    account.balanceCents = Math.max(0, account.balanceCents + balanceAdjustmentCents);
    addHistory({
      id: `${position.id}-${Date.now()}`,
      side: position.side,
      quantity: position.quantity,
      entry: position.entry,
      exit: exitPrice,
      realizedPnlCents,
      feesCents: (position.openCommissionCents || 0) + closeCommissionCents,
      swapCents: position.swapCents || 0,
      closedAt: Date.now(),
      reason
    });
    return realizedPnlCents;
  }

  function closePosition(id, reason = "manual") {
    const index = account.positions.findIndex((position) => position.id === id);
    if (index < 0) return;
    if (!isQuoteFresh()) {
      showMessage("유효한 실시간 시세가 없어서 청산할 수 없습니다. 시세를 새로고침해 주세요.", true);
      return;
    }
    const previous = copyAccount();
    const [position] = account.positions.splice(index, 1);
    const exitPrice = getPositionExitPrice(position);
    const realizedPnlCents = settlePosition(position, exitPrice, reason);
    if (!saveAccount()) {
      account = previous;
      render();
      return;
    }
    render();
    runMarginRisk();
    render();
    showMessage(`포지션 청산 완료 · 수수료 반영 실현 손익 ${money(realizedPnlCents / 100)}`, false);
  }

  function applyOvernightFinancing() {
    const previous = copyAccount();
    const now = Date.now();
    const hasDueFinancing = account.positions.some((position) => {
      const lastFinancingAt = Number.isFinite(position.financingAt) ? position.financingAt : position.openedAt;
      return Math.floor((now - lastFinancingAt) / DAY_MS) >= 1;
    });
    if (hasDueFinancing && !isQuoteFresh()) {
      showMessage("오버나이트 정산을 위해 유효한 시세를 먼저 갱신해 주세요.", true);
      return false;
    }
    let totalSwapCents = 0;
    let financingChanged = false;
    for (const position of account.positions) {
      const lastFinancingAt = Number.isFinite(position.financingAt) ? position.financingAt : position.openedAt;
      const days = Math.floor((now - lastFinancingAt) / DAY_MS);
      if (days < 1) continue;
      const annualPercent = position.side === "buy"
        ? account.brokerSettings.longSwapAnnualPercent
        : account.brokerSettings.shortSwapAnnualPercent;
      const dailySwapCents = Math.round(
        getPositionExitPrice(position) * position.quantity * annualPercent / 100 * days / 365 * 100
      );
      position.financingAt = lastFinancingAt + days * DAY_MS;
      position.swapCents = (position.swapCents || 0) + dailySwapCents;
      account.balanceCents = Math.max(0, account.balanceCents + dailySwapCents);
      totalSwapCents += dailySwapCents;
      financingChanged = true;
    }
    if (financingChanged && !saveAccount()) {
      account = previous;
      return false;
    }
    if (totalSwapCents !== 0) showMessage(`오버나이트 스왑 ${money(totalSwapCents / 100)} 적용`, totalSwapCents < 0);
    return true;
  }

  function processPendingOrders() {
    for (const order of [...account.pendingOrders]) {
      const bid = getBid();
      const ask = getAsk();
      const triggered = order.type === "buy-limit" ? ask <= order.triggerPrice
        : order.type === "buy-stop" ? ask >= order.triggerPrice
          : order.type === "sell-limit" ? bid >= order.triggerPrice
            : bid <= order.triggerPrice;
      if (!triggered) continue;
      const previous = copyAccount();
      const orderIndex = account.pendingOrders.findIndex((item) => item.id === order.id);
      if (orderIndex < 0) continue;
      account.pendingOrders.splice(orderIndex, 1);
      const entry = order.side === "buy" ? ask : bid;
      const requiredMargin = entry * order.quantity / order.leverage;
      const openingCommission = getCommissionCents(order.quantity);
      const metrics = getMetrics();
      if ((metrics.marginLevel !== null && metrics.marginLevel <= MARGIN_CALL_LEVEL) ||
          requiredMargin + openingCommission / 100 > metrics.freeMargin) {
        addHistory({
          id: `${order.id}-${Date.now()}`,
          side: order.side,
          quantity: order.quantity,
          entry: null,
          exit: null,
          realizedPnlCents: 0,
          feesCents: 0,
          swapCents: 0,
          closedAt: Date.now(),
          reason: "pending_rejected"
        });
        if (!saveAccount()) {
          account = previous;
          showMessage("예약 주문 처리 결과를 저장하지 못했습니다.", true);
          return;
        }
        showMessage("예약 주문이 마진콜 또는 증거금 부족으로 거부되었습니다.", true);
        render();
        continue;
      }
      createPosition(order.side, order.quantity, order.leverage, order.stopLoss, order.takeProfit, entry, order.type);
      if (!saveAccount()) {
        account = previous;
        showMessage("예약 주문 체결 결과를 저장하지 못했습니다.", true);
        return;
      }
      showMessage(`예약 주문 체결 · ${order.side === "buy" ? "매수" : "매도"} ${order.quantity.toFixed(2)} oz`, false);
      render();
    }
  }

  function cancelPendingOrder(id) {
    const index = account.pendingOrders.findIndex((order) => order.id === id);
    if (index < 0) return;
    const previous = copyAccount();
    const [order] = account.pendingOrders.splice(index, 1);
    addHistory({
      id: `${order.id}-${Date.now()}`,
      side: order.side,
      quantity: order.quantity,
      entry: null,
      exit: null,
      realizedPnlCents: 0,
      feesCents: 0,
      swapCents: 0,
      closedAt: Date.now(),
      reason: "pending_cancelled"
    });
    if (!saveAccount()) {
      account = previous;
      render();
      showMessage("예약 주문 취소 결과를 저장하지 못했습니다.", true);
      return;
    }
    render();
    showMessage("예약 주문을 취소했습니다.", false);
  }

  function processPositionStops() {
    const triggered = account.positions.filter((position) => {
      const price = getPositionExitPrice(position);
      return (position.stopLoss !== null && (position.side === "buy" ? price <= position.stopLoss : price >= position.stopLoss)) ||
        (position.takeProfit !== null && (position.side === "buy" ? price >= position.takeProfit : price <= position.takeProfit));
    });
    if (!triggered.length) return;
    const previous = copyAccount();
    for (const position of triggered) {
      const index = account.positions.findIndex((item) => item.id === position.id);
      if (index < 0) continue;
      const [closed] = account.positions.splice(index, 1);
      const price = getPositionExitPrice(closed);
      const reason = closed.stopLoss !== null &&
        (closed.side === "buy" ? price <= closed.stopLoss : price >= closed.stopLoss)
        ? "stop_loss"
        : "take_profit";
      settlePosition(closed, price, reason);
    }
    if (!saveAccount()) {
      account = previous;
      render();
      showMessage("손절·익절 처리 결과를 저장하지 못했습니다.", true);
      return;
    }
    render();
    showMessage(`${triggered.length}개 포지션의 손절·익절 조건이 실행되었습니다.`, false);
  }

  function runMarginRisk() {
    let metrics = getMetrics();
    if (!account.positions.length || metrics.margin <= 0) {
      marginCallNotified = false;
      return;
    }
    if (metrics.marginLevel <= STOP_OUT_LEVEL) {
      const previous = copyAccount();
      const worstFirst = [...account.positions].sort((a, b) => getPnl(a) - getPnl(b));
      const closedIds = [];
      for (const position of worstFirst) {
        if (metrics.margin <= 0 || metrics.marginLevel > STOP_OUT_LEVEL) break;
        const index = account.positions.findIndex((item) => item.id === position.id);
        if (index < 0) continue;
        const [closed] = account.positions.splice(index, 1);
        settlePosition(closed, getPositionExitPrice(closed), "stop_out");
        closedIds.push(closed.id);
        metrics = getMetrics();
      }
      if (closedIds.length && !saveAccount()) {
        account = previous;
        render();
        showMessage("강제 청산 내역을 저장하지 못했습니다. 시세를 갱신해 다시 확인해 주세요.", true);
        return;
      }
      marginCallNotified = false;
      if (closedIds.length) showMessage(`마진콜 후 Stop Out ${STOP_OUT_LEVEL}% 기준 도달: 손실이 큰 ${closedIds.length}개 포지션을 자동 청산했습니다.`, true);
      return;
    }
    if (metrics.marginLevel <= MARGIN_CALL_LEVEL) {
      if (!marginCallNotified) {
        showMessage(`마진콜: 증거금 비율이 ${MARGIN_CALL_LEVEL}% 이하입니다. 추가 충전 또는 포지션 축소가 필요합니다.`, true);
      }
      marginCallNotified = true;
    } else {
      marginCallNotified = false;
    }
  }

  function updateChartHeading() {
    const intervalLabel = CANDLE_INTERVAL_LABELS[candleInterval];
    $("chartTitle").textContent = `금 선물 ${intervalLabel}봉 · GC=F`;
    $("chartSubtitle").textContent = candleInterval === "4h"
      ? "Yahoo Finance · 최근 1개월 OHLC · 1시간봉 집계"
      : candleInterval === "1d"
        ? "Yahoo Finance · 지표 계산용 3개월 OHLC · 화면 최근 1개월"
      : `Yahoo Finance · 최근 1개월 ${intervalLabel} OHLC`;
    $("priceChart").setAttribute("aria-label", `최근 한 달 금 선물 ${intervalLabel} 캔들 차트`);
  }

  async function loadCandles() {
    const requestId = ++candleRequestId;
    const interval = candleInterval;
    const intervalLabel = CANDLE_INTERVAL_LABELS[interval];
    const refresh = $("refreshCandles");
    refresh.disabled = true;
    $("chartEmpty").classList.remove("hidden");
    $("chartEmpty").textContent = `실제 ${intervalLabel}봉 데이터를 불러오는 중…`;
    try {
      const response = await fetch(`${CANDLES_API_URL}?interval=${encodeURIComponent(interval)}`, {
        signal: AbortSignal.timeout(15000)
      });
      if (!response.ok) throw new Error(`캔들 API 응답 오류 (${response.status})`);
      const data = await response.json();
      if (data.symbol !== "GC=F" || data.interval !== interval || !Array.isArray(data.candles)) {
        throw new Error("캔들 데이터 형식이 올바르지 않습니다.");
      }
      if (requestId !== candleRequestId) return;
      const sourceCandles = data.candles.filter((candle) =>
        candle && Number.isFinite(candle.time) &&
        [candle.open, candle.high, candle.low, candle.close].every((value) => Number.isFinite(value) && value > 0) &&
        candle.high >= Math.max(candle.open, candle.close) &&
        candle.low <= Math.min(candle.open, candle.close) &&
        candle.high >= candle.low
      ).sort((a, b) => a.time - b.time);
      if (sourceCandles.length < 2) throw new Error("표시할 과거 캔들이 충분하지 않습니다.");
      candles = calculateIndicators(sourceCandles);
      const lastCandle = candles[candles.length - 1];
      const monthCandles = candles.filter((candle) => candle.time >= lastCandle.time - 30 * DAY_MS);
      const timestampOptions = interval === "1d"
        ? { year: "numeric", month: "2-digit", day: "2-digit" }
        : { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false };
      const lastUpdated = new Date(lastCandle.time).toLocaleString("ko-KR", {
        timeZone: "Asia/Seoul",
        ...timestampOptions
      });
      $("chartPrice").textContent = `GC=F 최근 ${intervalLabel} 종가 ${priceFormat(lastCandle.close)} · ${lastUpdated} KST`;
      $("sessionHigh").textContent = priceFormat(Math.max(...monthCandles.map((candle) => candle.high)));
      $("sessionLow").textContent = priceFormat(Math.min(...monthCandles.map((candle) => candle.low)));
      drawChart();
    } catch (error) {
      if (requestId !== candleRequestId) return;
      candles = [];
      $("chartPrice").textContent = "캔들 데이터 조회 실패";
      $("chartEmpty").textContent = error.name === "TimeoutError"
        ? `${intervalLabel}봉 데이터 응답 시간 초과. 새로고침해 주세요.`
        : error.message;
      $("chartEmpty").classList.remove("hidden");
      drawChart();
      console.error("금 선물 캔들 조회 실패", error);
    } finally {
      if (requestId === candleRequestId) refresh.disabled = false;
    }
  }

  function calculateEma(values, period) {
    const result = Array(values.length).fill(null);
    const firstIndex = values.findIndex((value) => Number.isFinite(value));
    const seedEnd = firstIndex + period - 1;
    if (firstIndex < 0 || seedEnd >= values.length) return result;
    const seed = values.slice(firstIndex, seedEnd + 1);
    if (!seed.every(Number.isFinite)) return result;
    let previous = seed.reduce((total, value) => total + value, 0) / period;
    result[seedEnd] = previous;
    const smoothing = 2 / (period + 1);
    for (let index = seedEnd + 1; index < values.length; index++) {
      if (!Number.isFinite(values[index])) continue;
      previous = values[index] * smoothing + previous * (1 - smoothing);
      result[index] = previous;
    }
    return result;
  }

  function calculateIndicators(data) {
    const period = 20;
    const closes = data.map((candle) => candle.close);
    const middle = Array(data.length).fill(null);
    const upper = Array(data.length).fill(null);
    const lower = Array(data.length).fill(null);
    let sum = 0;
    let sumSquares = 0;
    for (let index = 0; index < closes.length; index++) {
      sum += closes[index];
      sumSquares += closes[index] * closes[index];
      if (index >= period) {
        sum -= closes[index - period];
        sumSquares -= closes[index - period] * closes[index - period];
      }
      if (index < period - 1) continue;
      const average = sum / period;
      const deviation = Math.sqrt(Math.max(0, sumSquares / period - average * average));
      middle[index] = average;
      upper[index] = average + 2 * deviation;
      lower[index] = average - 2 * deviation;
    }

    const rsi = Array(data.length).fill(null);
    if (data.length > 14) {
      let averageGain = 0;
      let averageLoss = 0;
      for (let index = 1; index <= 14; index++) {
        const change = closes[index] - closes[index - 1];
        averageGain += Math.max(change, 0);
        averageLoss += Math.max(-change, 0);
      }
      averageGain /= 14;
      averageLoss /= 14;
      const rsiValue = () => averageLoss === 0
        ? averageGain === 0 ? 50 : 100
        : 100 - 100 / (1 + averageGain / averageLoss);
      rsi[14] = rsiValue();
      for (let index = 15; index < data.length; index++) {
        const change = closes[index] - closes[index - 1];
        averageGain = (averageGain * 13 + Math.max(change, 0)) / 14;
        averageLoss = (averageLoss * 13 + Math.max(-change, 0)) / 14;
        rsi[index] = rsiValue();
      }
    }

    const fastEma = calculateEma(closes, 12);
    const slowEma = calculateEma(closes, 26);
    const macd = closes.map((_, index) =>
      Number.isFinite(fastEma[index]) && Number.isFinite(slowEma[index])
        ? fastEma[index] - slowEma[index]
        : null
    );
    const signal = calculateEma(macd, 9);
    return data.map((candle, index) => ({
      ...candle,
      bbMiddle: middle[index],
      bbUpper: upper[index],
      bbLower: lower[index],
      rsi: rsi[index],
      macd: macd[index],
      macdSignal: signal[index],
      macdHistogram: Number.isFinite(macd[index]) && Number.isFinite(signal[index])
        ? macd[index] - signal[index]
        : null
    }));
  }

  function compressCandlesForDisplay(data, maxCount) {
    if (data.length <= maxCount) return data;
    const step = Math.ceil(data.length / maxCount);
    const compressed = [];
    for (let index = 0; index < data.length; index += step) {
      const group = data.slice(index, index + step);
      compressed.push({
        time: group[0].time,
        open: group[0].open,
        high: Math.max(...group.map((candle) => candle.high)),
        low: Math.min(...group.map((candle) => candle.low)),
        close: group[group.length - 1].close,
        bbMiddle: group[group.length - 1].bbMiddle,
        bbUpper: group[group.length - 1].bbUpper,
        bbLower: group[group.length - 1].bbLower,
        rsi: group[group.length - 1].rsi,
        macd: group[group.length - 1].macd,
        macdSignal: group[group.length - 1].macdSignal,
        macdHistogram: group[group.length - 1].macdHistogram
      });
    }
    return compressed;
  }

  function formatChartTime(time) {
    const options = chartDays === 1 && candleInterval !== "1d"
      ? { hour: "2-digit", minute: "2-digit", hour12: false }
      : { month: "2-digit", day: "2-digit" };
    return new Date(time).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", ...options });
  }

  function prepareChartCanvas(id) {
    const canvas = $(id);
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    const context = canvas.getContext("2d");
    context.scale(ratio, ratio);
    return { context, width: rect.width, height: rect.height };
  }

  function drawIndicatorSeries(context, data, key, x, y, color, lineWidth, dash = []) {
    let started = false;
    context.beginPath();
    data.forEach((candle, index) => {
      if (!Number.isFinite(candle[key])) {
        started = false;
        return;
      }
      if (started) context.lineTo(x(index), y(candle[key]));
      else {
        context.moveTo(x(index), y(candle[key]));
        started = true;
      }
    });
    context.strokeStyle = color;
    context.lineWidth = lineWidth;
    context.setLineDash(dash);
    context.stroke();
    context.setLineDash([]);
  }

  function drawBollingerBands(context, data, x, y) {
    if (!$("showBollinger").checked) return;
    const first = data.findIndex((candle) =>
      Number.isFinite(candle.bbUpper) && Number.isFinite(candle.bbLower)
    );
    if (first < 0) return;
    context.beginPath();
    for (let index = first; index < data.length; index++) {
      const method = index === first ? "moveTo" : "lineTo";
      context[method](x(index), y(data[index].bbUpper));
    }
    for (let index = data.length - 1; index >= first; index--) {
      context.lineTo(x(index), y(data[index].bbLower));
    }
    context.closePath();
    context.fillStyle = "rgba(167,139,250,.10)";
    context.fill();
    drawIndicatorSeries(context, data, "bbUpper", x, y, "#a78bfa", 1.2);
    drawIndicatorSeries(context, data, "bbMiddle", x, y, "rgba(196,181,253,.8)", 1, [4, 3]);
    drawIndicatorSeries(context, data, "bbLower", x, y, "#a78bfa", 1.2);
  }

  function drawRsiChart(data) {
    const panel = $("rsiPanel");
    panel.hidden = !$("showRsi").checked;
    const latestRsi = data[data.length - 1]?.rsi;
    $("rsiValue").textContent = Number.isFinite(latestRsi) ? `현재 ${latestRsi.toFixed(1)}` : "데이터 부족 (14봉 필요)";
    if (panel.hidden) return;
    const chart = prepareChartCanvas("rsiChart");
    if (!chart) return;
    const { context, width, height } = chart;
    const padding = { top: 8, right: 12, bottom: 8, left: 38 };
    const plotWidth = width - padding.left - padding.right;
    const plotHeight = height - padding.top - padding.bottom;
    const x = (index) => padding.left + (index + 0.5) * plotWidth / Math.max(data.length, 1);
    const y = (value) => padding.top + (100 - value) * plotHeight / 100;
    context.font = "10px 'JetBrains Mono', monospace";
    context.textAlign = "right";
    for (const level of [0, 30, 50, 70, 100]) {
      const lineY = y(level);
      context.beginPath();
      context.moveTo(padding.left, lineY);
      context.lineTo(width - padding.right, lineY);
      context.strokeStyle = level === 30 || level === 70 ? "rgba(251,191,36,.42)" : "rgba(148,163,184,.14)";
      context.setLineDash(level === 30 || level === 70 ? [4, 3] : []);
      context.stroke();
      context.setLineDash([]);
      context.fillStyle = "#8190a6";
      context.fillText(String(level), padding.left - 5, lineY + 3);
    }
    drawIndicatorSeries(context, data, "rsi", x, y, "#38bdf8", 1.6);
  }

  function drawMacdChart(data) {
    const panel = $("macdPanel");
    panel.hidden = !$("showMacd").checked;
    const latest = data[data.length - 1];
    $("macdValue").textContent = Number.isFinite(latest?.macd) && Number.isFinite(latest?.macdSignal)
      ? `MACD ${latest.macd.toFixed(2)} · Signal ${latest.macdSignal.toFixed(2)}`
      : "데이터 부족 (34봉 필요)";
    if (panel.hidden) return;
    const chart = prepareChartCanvas("macdChart");
    if (!chart) return;
    const { context, width, height } = chart;
    const padding = { top: 8, right: 12, bottom: 8, left: 48 };
    const plotWidth = width - padding.left - padding.right;
    const plotHeight = height - padding.top - padding.bottom;
    const values = data.flatMap((candle) => [candle.macd, candle.macdSignal, candle.macdHistogram])
      .filter(Number.isFinite);
    const maxAbs = Math.max(0.01, ...values.map((value) => Math.abs(value))) * 1.12;
    const x = (index) => padding.left + (index + 0.5) * plotWidth / Math.max(data.length, 1);
    const y = (value) => padding.top + (maxAbs - value) * plotHeight / (2 * maxAbs);
    context.font = "10px 'JetBrains Mono', monospace";
    context.textAlign = "right";
    for (const fraction of [-1, 0, 1]) {
      const value = maxAbs * fraction;
      const lineY = y(value);
      context.beginPath();
      context.moveTo(padding.left, lineY);
      context.lineTo(width - padding.right, lineY);
      context.strokeStyle = fraction === 0 ? "rgba(148,163,184,.36)" : "rgba(148,163,184,.14)";
      context.stroke();
      context.fillStyle = "#8190a6";
      context.fillText(value.toFixed(2), padding.left - 5, lineY + 3);
    }
    const barWidth = Math.max(1, plotWidth / Math.max(data.length, 1) * 0.55);
    data.forEach((candle, index) => {
      if (!Number.isFinite(candle.macdHistogram)) return;
      const zero = y(0);
      const valueY = y(candle.macdHistogram);
      context.fillStyle = candle.macdHistogram >= 0 ? "rgba(52,211,153,.65)" : "rgba(251,113,133,.65)";
      context.fillRect(x(index) - barWidth / 2, Math.min(zero, valueY), barWidth, Math.max(1, Math.abs(zero - valueY)));
    });
    drawIndicatorSeries(context, data, "macd", x, y, "#38bdf8", 1.5);
    drawIndicatorSeries(context, data, "macdSignal", x, y, "#fbbf24", 1.2);
  }

  function drawIndicatorPanels(data) {
    drawRsiChart(data);
    drawMacdChart(data);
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
    const latestTime = candles[candles.length - 1]?.time || 0;
    const rangeStart = latestTime - chartDays * 24 * 60 * 60 * 1000;
    const visibleCandles = candles.filter((candle) => candle.time >= rangeStart);
    const empty = $("chartEmpty");
    empty.classList.toggle("hidden", visibleCandles.length > 0);
    if (!visibleCandles.length) {
      drawIndicatorPanels([]);
      return;
    }
    const width = rect.width;
    const height = rect.height;
    const padding = { top: 16, right: 68, bottom: 24, left: 8 };
    const includeBollinger = $("showBollinger").checked;
    const chartValues = visibleCandles.flatMap((candle) =>
      includeBollinger
        ? [candle.low, candle.high, candle.bbLower, candle.bbUpper].filter(Number.isFinite)
        : [candle.low, candle.high]
    );
    const low = Math.min(...chartValues);
    const high = Math.max(...chartValues);
    const spread = Math.max(high - low, high * 0.00015);
    const chartLow = low - spread * 0.08;
    const chartHigh = high + spread * 0.08;
    const plotWidth = width - padding.left - padding.right;
    const plotHeight = height - padding.top - padding.bottom;
    const displayCandles = compressCandlesForDisplay(visibleCandles, Math.max(50, Math.floor(plotWidth / 2)));
    const x = (index) => padding.left + (index + 0.5) * plotWidth / displayCandles.length;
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
    drawBollingerBands(context, displayCandles, x, y);
    const candleWidth = Math.max(1, Math.min(14, plotWidth / displayCandles.length * 0.62));
    displayCandles.forEach((candle, index) => {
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

    const labelCount = Math.min(5, displayCandles.length);
    context.textAlign = "center";
    context.fillStyle = "#8190a6";
    for (let i = 0; i < labelCount; i++) {
      const index = labelCount === 1 ? 0 : Math.round(i * (displayCandles.length - 1) / (labelCount - 1));
      const candle = displayCandles[index];
      context.fillText(formatChartTime(candle.time), x(index), height - 7);
    }
    drawIndicatorPanels(displayCandles);
  }

  $("buyButton").addEventListener("click", () => placeOrder("buy"));
  $("sellButton").addEventListener("click", () => placeOrder("sell"));
  $("fundingButton").addEventListener("click", chargeUsdPoints);
  $("saveBrokerSettings").addEventListener("click", saveBrokerSettings);
  $("orderType").addEventListener("change", updateOrderTypeUi);
  $("stoneAmount").addEventListener("input", updateFundingEstimate);
  document.querySelectorAll("[data-funding-stones]").forEach((button) => {
    button.addEventListener("click", () => {
      const amount = Number(button.dataset.fundingStones);
      if (!Number.isSafeInteger(amount) || amount < GOLD_PER_POINT) return;
      $("stoneAmount").value = String(amount);
      updateFundingEstimate();
    });
  });
  const fundingMaxBtn = $("fundingMaxBtn");
  if (fundingMaxBtn) {
    fundingMaxBtn.addEventListener("click", () => {
      const maxGold = Math.floor(stoneBalance / GOLD_PER_POINT) * GOLD_PER_POINT;
      if (maxGold < GOLD_PER_POINT) return;
      $("stoneAmount").value = String(maxGold);
      updateFundingEstimate();
    });
  }
  $("refreshQuote").addEventListener("click", loadQuote);
  $("refreshCandles").addEventListener("click", loadCandles);
  $("showBollinger").addEventListener("change", drawChart);
  $("showRsi").addEventListener("change", drawChart);
  $("showMacd").addEventListener("change", drawChart);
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
  document.querySelectorAll("[data-interval]").forEach((button) => {
    button.addEventListener("click", () => {
      candleInterval = button.dataset.interval;
      chartDays = DEFAULT_RANGE_DAYS[candleInterval];
      document.querySelectorAll("[data-interval]").forEach((item) => item.classList.toggle("active", item === button));
      document.querySelectorAll("[data-days]").forEach((item) => item.classList.toggle("active", Number(item.dataset.days) === chartDays));
      updateChartHeading();
      loadCandles();
    });
  });
  $("positionsBody").addEventListener("click", (event) => {
    const button = event.target.closest("[data-close-position-id]");
    if (button) closePosition(button.dataset.closePositionId);
  });
  $("positionsBody").addEventListener("change", (event) => {
    const input = event.target.closest("[data-protection]");
    if (input) savePositionProtection(input);
  });
  $("pendingOrdersBody").addEventListener("click", (event) => {
    const button = event.target.closest("[data-cancel-order-id]");
    if (button) cancelPendingOrder(button.dataset.cancelOrderId);
  });
  $("resetAccount").addEventListener("click", () => {
    if (!window.confirm("모의 계좌를 초기화할까요? USD 포인트, 포지션, 예약 주문과 거래 내역이 삭제됩니다. 사용한 골드는 반환되지 않습니다.")) return;
    const previousAccount = account;
    account = createEmptyAccount();
    account.appliedDepositIds = [...previousAccount.appliedDepositIds];
    if (!saveAccount()) {
      account = previousAccount;
      render();
      return;
    }
    marginCallNotified = false;
    renderBrokerSettings();
    render();
    showMessage("모의 계좌를 초기화했습니다.", false);
  });
  window.addEventListener("resize", drawChart);
  new ResizeObserver(drawChart).observe($("priceChart"));

  renderBrokerSettings();
  updateOrderTypeUi();
  updateChartHeading();
  render();
  saveAccount();
  initializeFunding();
  loadCandles();
  loadQuote();
  connectQuoteStream();
  quoteHealthTimer = window.setInterval(checkQuoteFreshness, QUOTE_HEALTH_INTERVAL);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopRestFallback();
      if (reconnectTimer) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (quoteConnection && quoteConnection.state !== window.signalR?.HubConnectionState?.Disconnected) {
        quoteConnection.stop().catch((error) => console.error("Biquote 연결 종료 실패", error));
      }
      return;
    }
    loadQuote();
    connectQuoteStream();
  });
  window.addEventListener("pagehide", () => {
    stopRestFallback();
    if (quoteHealthTimer) window.clearInterval(quoteHealthTimer);
    if (reconnectTimer) window.clearTimeout(reconnectTimer);
    if (quoteConnection) quoteConnection.stop().catch((error) => console.error("Biquote 연결 종료 실패", error));
  }, { once: true });
})();
