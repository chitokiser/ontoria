const UPSTREAM_URL = "https://api.gold-api.com/price/XAU";
const CACHE_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "public, max-age=30, stale-while-revalidate=30",
  "Netlify-CDN-Cache-Control": "public, s-maxage=30, stale-while-revalidate=30"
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
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) return json(502, { error: `PRICE_SOURCE_${response.status}` }, { "Cache-Control": "no-store" });

    const quote = await response.json();
    if (quote?.symbol !== "XAU" || quote?.currency !== "USD" ||
        !Number.isFinite(Number(quote.price)) || Number(quote.price) <= 0 ||
        !Number.isFinite(Date.parse(quote.updatedAt))) {
      return json(502, { error: "INVALID_PRICE_DATA" }, { "Cache-Control": "no-store" });
    }
    return json(200, quote);
  } catch (error) {
    console.error("[gold-price] Upstream request failed:", error);
    return json(502, { error: error.name === "TimeoutError" ? "PRICE_SOURCE_TIMEOUT" : "PRICE_SOURCE_UNAVAILABLE" }, { "Cache-Control": "no-store" });
  }
};
