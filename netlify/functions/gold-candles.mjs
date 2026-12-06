const UPSTREAM_URL = "https://query1.finance.yahoo.com/v8/finance/chart/GC%3DF?range=1mo&interval=1d";
const CACHE_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "public, max-age=300, stale-while-revalidate=600",
  "Netlify-CDN-Cache-Control": "public, s-maxage=1800, stale-while-revalidate=600"
};

const json = (status, body, headers = {}) => {
  const cacheHeaders = status >= 200 && status < 300
    ? CACHE_HEADERS
    : { "Content-Type": CACHE_HEADERS["Content-Type"], "Cache-Control": "no-store", "Netlify-CDN-Cache-Control": "no-store" };
  return new Response(JSON.stringify(body), { status, headers: { ...cacheHeaders, ...headers } });
};

export default async (request) => {
  if (request.method !== "GET") {
    return json(405, { error: "METHOD_NOT_ALLOWED" }, { Allow: "GET", "Cache-Control": "no-store" });
  }

  try {
    const response = await fetch(UPSTREAM_URL, {
      headers: { "User-Agent": "ONETORIA-Paper-Trading/1.0" },
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) return json(502, { error: `CANDLE_SOURCE_${response.status}` }, { "Cache-Control": "no-store" });

    const payload = await response.json();
    const result = payload?.chart?.result?.[0];
    const timestamps = result?.timestamp;
    const quote = result?.indicators?.quote?.[0];
    if (!Array.isArray(timestamps) || !quote) {
      return json(502, { error: payload?.chart?.error?.description || "CANDLE_DATA_UNAVAILABLE" }, { "Cache-Control": "no-store" });
    }

    const candles = timestamps.flatMap((timestamp, index) => {
      const open = Number(quote.open?.[index]);
      const high = Number(quote.high?.[index]);
      const low = Number(quote.low?.[index]);
      const close = Number(quote.close?.[index]);
      if (![timestamp, open, high, low, close].every(Number.isFinite) || Math.min(open, high, low, close) <= 0 ||
          high < Math.max(open, close) || low > Math.min(open, close) || high < low) return [];
      return [{
        time: timestamp * 1000,
        open,
        high,
        low,
        close,
        volume: Number.isFinite(Number(quote.volume?.[index])) ? Number(quote.volume[index]) : null
      }];
    });

    if (candles.length < 2) {
      return json(502, { error: "NOT_ENOUGH_CANDLE_DATA" }, { "Cache-Control": "no-store" });
    }
    return json(200, {
      symbol: "GC=F",
      instrument: "COMEX Gold Futures",
      interval: "1d",
      source: "Yahoo Finance",
      candles
    });
  } catch (error) {
    console.error("[gold-candles] Upstream request failed:", error);
    return json(502, { error: error.name === "TimeoutError" ? "CANDLE_SOURCE_TIMEOUT" : "CANDLE_SOURCE_UNAVAILABLE" }, { "Cache-Control": "no-store" });
  }
};
