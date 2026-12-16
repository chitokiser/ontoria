// 🚉 기차 해외 진출 거점 선정 (v0.532)
//  - 목적지 역에서 5km 이내 타일 중 "건물이 가장 적은 곳"부터 T1 거점 영지로 공략
//    (역·철길 한가운데에 성이 생겨 다른 유저 통행·열차를 막던 문제 해결)
//  - OSM(Overpass)으로 타일별 건물 수·도로 수(육지 판정)·성 자리(타일 중심 150m) 주변 물·철로 여부를 한 번에 조회
//  - 결과는 역별 14일 캐시 (localStorage) · 조회 실패 시 철로 방향과 수직으로 떨어진 육지 타일 우선 (대체 규칙)

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter"
];
const CACHE_PREFIX = "onetoria_station_density_v1_";
const CACHE_TTL_MS = 14 * 24 * 3600 * 1000;
export const FOOTHOLD_RADIUS_M = 5000;
const MIN_FROM_STATION_M = 700;   // 역 바로 옆(승강장·선로) 타일 제외

async function overpass(query, timeoutMs) {
  for (const ep of OVERPASS_ENDPOINTS) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(ep, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: `data=${encodeURIComponent(query)}`, signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) continue;
      const json = await res.json().catch(() => null);
      if (!json || json.error || !Array.isArray(json.elements)) continue;
      if (json.remark && /runtime error|timed out|Too many|out of memory/i.test(json.remark)) continue;
      return json;
    } catch (_) { clearTimeout(timer); }
  }
  return null;
}

function loadCache(id) {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_PREFIX + id) || "null");
    if (c && Date.now() - c.at < CACHE_TTL_MS && c.tiles) return c.tiles;
  } catch (_) {}
  return null;
}
function saveCache(id, tiles) {
  try { localStorage.setItem(CACHE_PREFIX + id, JSON.stringify({ at: Date.now(), tiles })); } catch (_) {}
}

const f = (n) => Number(n).toFixed(5);
// cands: tileToBounds 결과 [{key, south, west, north, east, centerLat, centerLng}] → { key: {b, r, wr} } | null
export async function fetchTileDensity(stationId, cands) {
  const cached = loadCache(stationId);
  if (cached && cands.every((b) => cached[b.key])) return cached;
  const parts = ["[out:json][timeout:60];"];
  for (const b of cands) {
    const bb = `(${f(b.south)},${f(b.west)},${f(b.north)},${f(b.east)})`;
    const ar = `(around:150,${f(b.centerLat)},${f(b.centerLng)})`;
    parts.push(`way["building"]${bb};out count;`);
    parts.push(`way["highway"]${bb};out count;`);
    parts.push(`(way["natural"="water"]${ar};relation["natural"="water"]${ar};way["waterway"="riverbank"]${ar};way["railway"~"^(rail|subway|light_rail|tram)$"]${ar};);out count;`);
  }
  const json = await overpass(parts.join(""), 45000);
  if (!json) return null;
  const counts = json.elements.filter((e) => e.type === "count").map((e) => Number(e.tags?.total ?? e.tags?.ways ?? 0));
  if (counts.length < cands.length * 3) return null;
  const tiles = { ...(cached || {}) };
  cands.forEach((b, i) => { tiles[b.key] = { b: counts[i * 3], r: counts[i * 3 + 1], wr: counts[i * 3 + 2] }; });
  saveCache(stationId, tiles);
  return tiles;
}

// 역 반경 5km 후보 타일 목록 (가까운 순)
export function stationCandidates(st, { latLngToTile, tileToBounds, distMeters, zoom }) {
  const t = latLngToTile(st.lat, st.lng, zoom);
  const b0 = tileToBounds(t.x, t.y, zoom);
  const tileM = Math.max(200, Number(b0.lengthM) || distMeters(b0.centerLat, b0.west, b0.centerLat, b0.east) || 900);
  const R = Math.ceil(FOOTHOLD_RADIUS_M / tileM) + 1;
  const out = [];
  for (let dx = -R; dx <= R; dx++) {
    for (let dy = -R; dy <= R; dy++) {
      const b = tileToBounds(t.x + dx, t.y + dy, zoom);
      const d = distMeters(st.lat, st.lng, b.centerLat, b.centerLng);
      if (d > FOOTHOLD_RADIUS_M || d < MIN_FROM_STATION_M) continue;
      out.push({ ...b, dist: d });
    }
  }
  return out.sort((a, b) => a.dist - b.dist);
}

// 철로(역 heading) 축에서 수직으로 떨어진 거리(m) — 대체 규칙용
export function perpFromRailM(st, lat, lng) {
  const kx = 111320 * Math.cos((st.lat * Math.PI) / 180);
  const x = (lng - st.lng) * kx, y = (lat - st.lat) * 111320;
  const h = ((st.headingDeg || 0) * Math.PI) / 180;
  const ux = Math.sin(h), uy = Math.cos(h); // 북쪽 기준 시계방향
  return Math.abs(x * uy - y * ux);
}
