const INTERVALS = {
  "5m": { upstream: "5m", cacheSeconds: 60 },
  "15m": { upstream: "15m", cacheSeconds: 60 },
  "30m": { upstream: "30m", cacheSeconds: 120 },
  "1h": { upstream: "60m", cacheSeconds: 180 },
  "4h": { upstream: "60m", cacheSeconds: 300 },
  "1d": { upstream: "1d", range: "3mo", cacheSeconds: 1800 }
};

const FOUR_HOURS = 4 * 60 * 60 * 1000;

const json = (status, body, cacheSeconds = 1800) => {
  const headers = status >= 200 && status < 300
    ? {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": `public, max-age=${Math.min(cacheSeconds, 300)}, stale-while-revalidate=${cacheSeconds}`,
        "Netlify-CDN-Cache-Control": `public, s-maxage=${cacheSeconds}, stale-while-revalidate=${cacheSeconds}`
      }
    : {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "Netlify-CDN-Cache-Control": "no-store"
      };
  return new Response(JSON.stringify(body), { status, headers });
};

function readCandles(timestamps, quote) {
  return timestamps.flatMap((timestamp, index) => {
    const open = Number(quote.open?.[index]);
    const high = Number(quote.high?.[index]);
    const low = Number(quote.low?.[index]);
    const close = Number(quote.close?.[index]);
    if (![timestamp, open, high, low, close].every(Number.isFinite) || Math.min(open, high, low, close) <= 0 ||
        high < Math.max(open, close) || low > Math.min(open, close) || high < low) return [];
    const rawVolume = Number(quote.volume?.[index]);
    return [{
      time: timestamp * 1000,
      open,
      high,
      low,
      close,
      volume: Number.isFinite(rawVolume) ? rawVolume : null
    }];
  });
}

function aggregateFourHourCandles(candles) {
  const buckets = new Map();
  for (const candle of candles) {
    const time = Math.floor(candle.time / FOUR_HOURS) * FOUR_HOURS;
    const bucket = buckets.get(time);
    if (!bucket) {
      buckets.set(time, { ...candle, time });
      continue;
    }
    bucket.high = Math.max(bucket.high, candle.high);
    bucket.low = Math.min(bucket.low, candle.low);
    bucket.close = candle.close;
    bucket.volume = bucket.volume === null || candle.volume === null ? null : bucket.volume + candle.volume;
  }
  return [...buckets.values()].sort((a, b) => a.time - b.time);
}

export default async (request) => {
  if (request.method !== "GET") return json(405, { error: "METHOD_NOT_ALLOWED" });

  const interval = new URL(request.url).searchParams.get("interval") || "1d";
  const intervalConfig = INTERVALS[interval];
  if (!intervalConfig) return json(400, { error: "INVALID_INTERVAL" });

  try {
    const upstreamUrl = new URL("https://query1.finance.yahoo.com/v8/finance/chart/GC%3DF");
    upstreamUrl.searchParams.set("range", intervalConfig.range || "1mo");
    upstreamUrl.searchParams.set("interval", intervalConfig.upstream);
    const response = await fetch(upstreamUrl, {
      headers: { "User-Agent": "ONETORIA-Paper-Trading/1.0" },
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) return json(502, { error: `CANDLE_SOURCE_${response.status}` });

    const payload = await response.json();
    const result = payload?.chart?.result?.[0];
    const timestamps = result?.timestamp;
    const quote = result?.indicators?.quote?.[0];
    if (!Array.isArray(timestamps) || !quote) {
      return json(502, { error: payload?.chart?.error?.description || "CANDLE_DATA_UNAVAILABLE" });
    }

    let candles = readCandles(timestamps, quote);
    if (interval === "4h") candles = aggregateFourHourCandles(candles);
    if (candles.length < 2) return json(502, { error: "NOT_ENOUGH_CANDLE_DATA" });

    return json(200, {
      symbol: "GC=F",
      instrument: "COMEX Gold Futures",
      interval,
      sourceInterval: intervalConfig.upstream,
      sourceRange: intervalConfig.range || "1mo",
      source: "Yahoo Finance",
      candles
    }, intervalConfig.cacheSeconds);
  } catch (error) {
    console.error("[gold-candles] Upstream request failed:", error);
    return json(502, { error: error.name === "TimeoutError" ? "CANDLE_SOURCE_TIMEOUT" : "CANDLE_SOURCE_UNAVAILABLE" });
  }
};
