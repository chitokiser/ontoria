// 마이월드 (My World) — Zoom 15 Web Mercator Tile Math & Water/Terrain Classifier
// 타일 길이 공식: (40,075,016.686 * cos(위도)) / 2^(Zoom Level)

export const TILE_ZOOM = 15;
export const EARTH_CIRCUMFERENCE_M = 40075016.686;

/**
 * 특정 위도와 줌 레벨에서 타일 1개의 한 변 길이(m) 계산
 */
export function getTileLengthMeters(lat, zoom = TILE_ZOOM) {
  const rad = (lat * Math.PI) / 180;
  return (EARTH_CIRCUMFERENCE_M * Math.cos(rad)) / Math.pow(2, zoom);
}

/**
 * 위경도 -> Zoom 15 타일 좌표 { z, x, y, key }
 */
export function latLngToTile(lat, lng, z = TILE_ZOOM) {
  const n = Math.pow(2, z);
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (clampedLat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n
  );
  return { z, x, y, key: `${z}:${x}:${y}` };
}

export function parseTileKey(key) {
  const [z, x, y] = String(key).split(":").map(Number);
  return { z: z || TILE_ZOOM, x, y, key: `${z || TILE_ZOOM}:${x}:${y}` };
}

function tileXToLng(x, z = TILE_ZOOM) {
  return (x / Math.pow(2, z)) * 360 - 180;
}

function tileYToLat(y, z = TILE_ZOOM) {
  const n = Math.PI - (2 * Math.PI * y) / Math.pow(2, z);
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

/**
 * 타일 (x, y, z)의 위경도 바운딩 박스, 중심점, 실제 변 길이(m)
 */
export function tileToBounds(x, y, z = TILE_ZOOM) {
  const north = tileYToLat(y, z);
  const south = tileYToLat(y + 1, z);
  const west = tileXToLng(x, z);
  const east = tileXToLng(x + 1, z);
  const centerLat = (north + south) / 2;
  const centerLng = (west + east) / 2;
  const lengthM = getTileLengthMeters(centerLat, z);
  return {
    z, x, y, key: `${z}:${x}:${y}`,
    north, south, east, west,
    centerLat, centerLng,
    lengthM,
    leafletBounds: [[south, west], [north, east]]
  };
}

/**
 * 두 타일이 8방향으로 인접한지 판정
 */
export function isAdjacentTile(a, b) {
  if (!a || !b) return false;
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  return dx <= 1 && dy <= 1 && !(dx === 0 && dy === 0);
}

/**
 * 지정 타일 주변 8방향(또는 radius 반경) 타일 목록 반환
 */
export function getSurroundingTiles(x, y, radius = 1, z = TILE_ZOOM) {
  const list = [];
  for (let dx = -radius; dx <= radius; dx++) {
    for (let dy = -radius; dy <= radius; dy++) {
      list.push(tileToBounds(x + dx, y + dy, z));
    }
  }
  return list;
}

/**
 * 두 위경도 좌표 사이 거리 (미터)
 */
export function distMeters(lat1, lng1, lat2, lng2) {
  const dLat = (lat2 - lat1) * 111320;
  const dLng = (lng2 - lng1) * 111320 * Math.cos((lat1 * Math.PI) / 180);
  return Math.hypot(dLat, dLng);
}

/**
 * 타일 내부의 안전한 랜덤 좌표 생성 (경계에서 padding만큼 안쪽)
 */
export function randomPointInTile(bounds, paddingRatio = 0.16) {
  const latSpan = bounds.north - bounds.south;
  const lngSpan = bounds.east - bounds.west;
  const lat = bounds.south + latSpan * (paddingRatio + Math.random() * (1 - paddingRatio * 2));
  const lng = bounds.west + lngSpan * (paddingRatio + Math.random() * (1 - paddingRatio * 2));
  return { lat, lng };
}

// ============================================================
// 바다 · 강 · 호수 · 해안 지형 판별 (Overpass API + 로컬 캐시)
// ============================================================

export const TERRAIN_META = {
  LAND:    { id: "LAND",    label: "육지",             icon: "⛰️", color: "#22c55e", canHarbor: false, canTradeShip: false, desc: "내륙 영지 — 돈나무 · 금광 · 방어시설 건설 (항구 불가)" },
  COASTAL: { id: "COASTAL", label: "해안 (바다 인접)", icon: "🏖️", color: "#06b6d4", canHarbor: true,  canTradeShip: true,  desc: "바다 인접 영지 — 항구 건설 · 범선 제작(💎5,000) · 해양 출항 가능!" },
  RIVER:   { id: "RIVER",   label: "강·하천 수변",     icon: "🏞️", color: "#3b82f6", canHarbor: false, canTradeShip: false, desc: "강·하천 인접 — 내륙 수역으로 항구 건설 불가" },
  LAKE:    { id: "LAKE",    label: "호수 수변",        icon: "💧", color: "#38bdf8", canHarbor: false, canTradeShip: false, desc: "호수 수변 — 자원 +10% (항구 건설 불가)" },
  SEA:     { id: "SEA",     label: "바다 (해양 구역)", icon: "🌊", color: "#0284c7", canHarbor: false, canTradeShip: false, desc: "독립 해양 탐험 구역 — 범선 항해 · 해양 몬스터/해적선 전투 전용 (육상 건설 불가)" }
};

// v4 (2026-12-13): 해안 인접 순수 바다 타일이 220m 패딩 때문에 COASTAL로 오판되던 캐시 폐기
const TERRAIN_CACHE_KEY = "onetoria_myworld_terrain_cache_v5";
const WATER_GEOM_CACHE_KEY = "onetoria_myworld_water_geom_v3"; // v2: 수심 판정용 수역 종류(kind) 포함
try {
  localStorage.removeItem("onetoria_myworld_terrain_cache_v2");
  localStorage.removeItem("onetoria_myworld_terrain_cache_v3");
  localStorage.removeItem("onetoria_myworld_water_geom_v2");
} catch (_) {}

// ============================================================
// Overpass 조회 공통 (적용자: Claude, v0.312)
//  - 응답에 elements 배열이 없거나 error/remark 오류가 있으면 "실패"(null) → 판정·저장하지 않음
//    (overpass-api.de 가 차단 시 200 + {"error": "You are permanently banned..."} 를 돌려줘
//     빈 결과로 오인 → 도심 타일이 전부 SEA 로 저장되던 문제)
//  - 서버가 실패하면 다음 미러로, 실패한 서버는 이 세션 동안 건너뜀
// ============================================================
const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter"
];
const overpassDead = new Set();
async function overpassQuery(query, timeoutMs = 9000) {
  for (const ep of OVERPASS_ENDPOINTS) {
    if (overpassDead.has(ep)) continue;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(ep, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: `data=${encodeURIComponent(query)}`,
        signal: ctrl.signal
      });
      clearTimeout(timer);
      if (res.status === 429 || res.status >= 500) continue; // 일시적 과부하: 다음 서버
      if (!res.ok) { overpassDead.add(ep); continue; }
      const text = await res.text();
      let json = null;
      try { json = JSON.parse(text); } catch (_) { json = null; }
      if (!json || json.error || !Array.isArray(json.elements)) {
        // 차단·HTML 오류 페이지 등: 이 서버는 이번 세션에서 제외
        if (!json || /banned/i.test(String(json.error || ""))) overpassDead.add(ep);
        continue;
      }
      if (json.remark && /runtime error|timed out|Too many|out of memory|error/i.test(json.remark)) continue;
      return json;
    } catch (_) {
      clearTimeout(timer);
    }
  }
  return null;
}
const terrainMemCache = new Map();
const waterGeomCache = new Map(); // tileKey -> Array<Array<{lat, lng}>>
try {
  const saved = JSON.parse(localStorage.getItem(TERRAIN_CACHE_KEY) || "{}");
  Object.entries(saved).forEach(([k, v]) => terrainMemCache.set(k, v));
} catch (_) {}
try {
  const savedG = JSON.parse(localStorage.getItem(WATER_GEOM_CACHE_KEY) || "{}");
  Object.entries(savedG).forEach(([k, v]) => waterGeomCache.set(k, v));
} catch (_) {}

function saveTerrainCache() {
  try {
    const obj = {};
    let count = 0;
    for (const [k, v] of terrainMemCache) {
      obj[k] = v;
      if (++count > 300) break;
    }
    localStorage.setItem(TERRAIN_CACHE_KEY, JSON.stringify(obj));
  } catch (_) {}
}

function saveWaterGeomCache() {
  try {
    const obj = {};
    let count = 0;
    for (const [k, v] of waterGeomCache) {
      obj[k] = v;
      if (++count > 40) break;
    }
    localStorage.setItem(WATER_GEOM_CACHE_KEY, JSON.stringify(obj));
  } catch (_) {}
}

// ============================================================
// 수로 데이터 공유 캐시 (Supabase) — 적용자: Claude (v0.141)
//  Overpass에서 한 번 받은 타일의 지형/물 좌표를 Supabase(myworld_tile_water)에 저장해
//  모든 플레이어가 같이 쓴다. 조회 순서: 메모리/localStorage → Supabase → Overpass.
//  store는 myworld-app.js가 setWaterDataStore()로 주입 (미주입 시 기존 동작 그대로).
// ============================================================
let waterStore = null; // { getMany(keys) => Promise<Array<{tile_key, terrain, paths}>>, put(key, {terrain?, paths?}) => Promise }
const remoteRows = new Map();      // tileKey -> { terrain, paths } | null (없음 확인됨)
const remoteWaiters = new Map();   // tileKey -> Array<resolve>
let remoteBatch = new Set();
let remoteTimer = null;
const putSent = new Set();

export function setWaterDataStore(store) {
  waterStore = store && typeof store.getMany === "function" ? store : null;
}

function flushRemoteBatch() {
  remoteTimer = null;
  const keys = [...remoteBatch].slice(0, 40);
  keys.forEach((k) => remoteBatch.delete(k));
  if (remoteBatch.size) remoteTimer = setTimeout(flushRemoteBatch, 30);
  const done = (rows) => {
    const byKey = new Map((rows || []).map((r) => [r.tile_key, r]));
    for (const k of keys) {
      const r = byKey.get(k) || null;
      remoteRows.set(k, r);
      (remoteWaiters.get(k) || []).forEach((fn) => fn(r));
      remoteWaiters.delete(k);
    }
  };
  Promise.resolve()
    .then(() => waterStore.getMany(keys))
    .then(done, () => {
      // 조회 실패: 이번엔 없음으로 처리하되 캐시하지 않음 (다음 기회에 재시도)
      for (const k of keys) {
        (remoteWaiters.get(k) || []).forEach((fn) => fn(null));
        remoteWaiters.delete(k);
      }
    });
}

function getRemoteTileRow(key) {
  if (!waterStore) return Promise.resolve(null);
  if (remoteRows.has(key)) return Promise.resolve(remoteRows.get(key));
  return new Promise((resolve) => {
    if (!remoteWaiters.has(key)) remoteWaiters.set(key, []);
    remoteWaiters.get(key).push(resolve);
    remoteBatch.add(key);
    if (!remoteTimer) remoteTimer = setTimeout(flushRemoteBatch, 40);
  });
}

function putRemoteTile(key, patch) {
  if (!waterStore || typeof waterStore.put !== "function") return;
  const tag = `${key}|${patch.terrain ? "t" : ""}${patch.paths ? "p" : ""}`;
  if (putSent.has(tag)) return;
  putSent.add(tag);
  const prev = remoteRows.get(key) || {};
  remoteRows.set(key, { ...prev, tile_key: key, ...patch });
  Promise.resolve().then(() => waterStore.put(key, patch)).catch(() => {});
}

const waterPathInflight = new Map(); // tileKey -> Promise

/**
 * 타일 내 실제 수로/해안선 폴리라인(좌표열) 조회 (Overpass API `out geom`)
 */
export function fetchTileWaterPaths(bounds) {
  if (waterGeomCache.has(bounds.key)) return Promise.resolve(waterGeomCache.get(bounds.key));
  if (waterPathInflight.has(bounds.key)) return waterPathInflight.get(bounds.key);
  const p = (async () => {
    // 1) 공유 캐시(Supabase)
    const row = await getRemoteTileRow(bounds.key);
    if (row && Array.isArray(row.paths)) {
      waterGeomCache.set(bounds.key, row.paths);
      saveWaterGeomCache();
      return row.paths;
    }
    // 2) Overpass 원본 조회 → 성공 시 공유 캐시에 저장
    const fresh = await fetchTileWaterPathsFromOverpass(bounds);
    if (fresh) {
      putRemoteTile(bounds.key, { paths: fresh });
      return fresh;
    }
    return [];
  })().finally(() => waterPathInflight.delete(bounds.key));
  waterPathInflight.set(bounds.key, p);
  return p;
}

// Overpass 조회 성공 시 paths 배열, 실패(네트워크/오류 응답) 시 null
async function fetchTileWaterPathsFromOverpass(bounds) {
  try {
    const pad = 0.0025;
    const bbox = `${(bounds.south - pad).toFixed(5)},${(bounds.west - pad).toFixed(5)},${(bounds.north + pad).toFixed(5)},${(bounds.east + pad).toFixed(5)}`;
    const query = `[out:json][timeout:10];(way["natural"="coastline"](${bbox});way["waterway"~"river|canal|stream"](${bbox});way["natural"="water"](${bbox}););out geom 35;`;
    const json = await overpassQuery(query, 12000);
    if (!json) return null;
    const paths = [];
    for (const el of json.elements || []) {
      if (Array.isArray(el.geometry) && el.geometry.length >= 2) {
        // 좌표를 간결하게 보존
        const pts = el.geometry.map((pt) => ({ lat: pt.lat, lng: pt.lon }));
        // 수심 판정용 수역 종류 태그를 첫 좌표에 보존 (k: coast | river | canal | stream | water)
        const tg = el.tags || {};
        pts[0].k = tg.natural === "coastline" ? "coast"
          : tg.waterway === "river" ? "river"
          : tg.waterway === "canal" ? "canal"
          : tg.waterway ? "stream"
          : "water";
        paths.push(pts);
      }
    }
    waterGeomCache.set(bounds.key, paths);
    saveWaterGeomCache();
    return paths;
  } catch (_) {
    return null;
  }
}

export function getCachedWaterPaths(tileKey) {
  return waterGeomCache.get(tileKey) || [];
}

/**
 * 클릭 위치 (lat, lng)에서 가장 가까운 실제 물(강/해안/수면) 좌표와
 * 배가 100% 물 위로만 왕복 운항할 수 있는 수로 경로(route) 추출
 */
export function findNearestWaterRoute(paths, lat, lng) {
  let bestDist = Infinity;
  let bestPath = null;
  let bestIdx = 0;

  for (const path of paths || []) {
    for (let i = 0; i < path.length; i++) {
      const d = distMeters(lat, lng, path[i].lat, path[i].lng);
      if (d < bestDist) {
        bestDist = d;
        bestPath = path;
        bestIdx = i;
      }
    }
  }

  if (!bestPath || !isFinite(bestDist)) {
    return { distM: Infinity, nearestPt: null, route: [] };
  }

  // 가장 가까운 수로 지점을 기준으로 앞뒤 약 250m 구간의 실제 물 좌표열 추출
  const start = Math.max(0, bestIdx - 6);
  const end = Math.min(bestPath.length - 1, bestIdx + 6);
  const route = bestPath.slice(start, end + 1);
  return {
    distM: bestDist,
    nearestPt: bestPath[bestIdx],
    route: route.length >= 2 ? route : [bestPath[bestIdx], bestPath[bestIdx]]
  };
}

/**
 * Ray-casting Point-in-Polygon 검사 (닫힌 수면 폴리곤: 한강·호수·저수지 등 판별)
 */
function pointInPolygon(lat, lng, poly) {
  if (!poly || poly.length < 4) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].lng, yi = poly[i].lat;
    const xj = poly[j].lng, yj = poly[j].lat;
    const intersect = ((yi > lat) !== (yj > lat)) && (lng < ((xj - xi) * (lat - yi)) / ((yj - yi) || 1e-12) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * 주어진 좌표가 물(수면 폴리곤 내부 또는 강/수로 중심선 bufferM 이내)인지 판정
 */
export function isPointInWater(paths, lat, lng, bufferM = 60) {
  if (!paths || paths.length === 0) return false;
  for (const path of paths) {
    if (!path || path.length < 2) continue;
    // 1. 닫힌 폴리곤(강 수면/호수/연못) 내부 판정
    const first = path[0], last = path[path.length - 1];
    const isClosed = distMeters(first.lat, first.lng, last.lat, last.lng) < 40;
    if (isClosed && pointInPolygon(lat, lng, path)) return true;

    // 2. 강/운하/해안선 선분과의 최단 거리 검사
    for (let i = 0; i < path.length; i++) {
      if (distMeters(lat, lng, path[i].lat, path[i].lng) <= bufferM) return true;
    }
  }
  return false;
}

/**
 * v0.343: 좌표가 "실제로 물 위"인지 엄격하게 판정 (인공 섬 생성용)
 *  isPointInWater 는 수면 폴리곤의 꼭짓점·강 중심선 꼭짓점에서 bufferM 안이면 물로 보므로
 *  연못·호수 옆 육지(집)에서도 물로 판정돼 수도에 인공 섬이 생기는 일이 있었음.
 *  여기서는 닫힌 수면 폴리곤 내부이거나, 열린 수로(강 중심선)의 선분에서 lineBufferM 안일 때만 물로 본다.
 */
export function isPointOnWaterSurface(paths, lat, lng, lineBufferM = 12) {
  if (!paths || paths.length === 0) return false;
  const kx = 111320 * Math.cos((lat * Math.PI) / 180);
  const ky = 110540;
  for (const path of paths) {
    if (!path || path.length < 2) continue;
    const first = path[0], last = path[path.length - 1];
    const isClosed = distMeters(first.lat, first.lng, last.lat, last.lng) < 40;
    if (isClosed) {
      if (pointInPolygon(lat, lng, path)) return true;
      continue;
    }
    for (let i = 0; i < path.length - 1; i++) {
      const ax = (path[i].lng - lng) * kx, ay = (path[i].lat - lat) * ky;
      const bx = (path[i + 1].lng - lng) * kx, by = (path[i + 1].lat - lat) * ky;
      const dx = bx - ax, dy = by - ay;
      const len2 = dx * dx + dy * dy;
      const t = len2 > 0 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
      const px = ax + dx * t, py = ay + dy * t;
      if (Math.sqrt(px * px + py * py) <= lineBufferM) return true;
    }
  }
  return false;
}

/**
 * 타일 내에서 물이 아닌 안전한 육지 좌표 탐색 (성·타워·몬스터·육상시설용)
 */
export function findSafeLandPoint(bounds, paths, preferLat = null, preferLng = null, bufferM = 65) {
  const lat0 = preferLat ?? bounds.centerLat;
  const lng0 = preferLng ?? bounds.centerLng;
  if (!paths || paths.length === 0 || !isPointInWater(paths, lat0, lng0, bufferM)) {
    return { lat: lat0, lng: lng0 };
  }

  // 타일 내부 7x7 격자에서 선호 지점에 가장 가까운 안전한 육지 좌표 탐색
  let best = null;
  let bestDist = Infinity;
  const latSpan = bounds.north - bounds.south;
  const lngSpan = bounds.east - bounds.west;
  for (let iy = 1; iy <= 7; iy++) {
    for (let ix = 1; ix <= 7; ix++) {
      const cLat = bounds.south + (latSpan * iy) / 8;
      const cLng = bounds.west + (lngSpan * ix) / 8;
      if (!isPointInWater(paths, cLat, cLng, bufferM)) {
        const d = distMeters(lat0, lng0, cLat, cLng);
        if (d < bestDist) {
          bestDist = d;
          best = { lat: cLat, lng: cLng };
        }
      }
    }
  }
  return best || { lat: lat0, lng: lng0 };
}

/**
 * 내륙 고원·화산 등 OSM 도로/건물이 없어 공해(SEA)로 오판되기 쉬운 랜드마크 타일은 항상 육지(LAND)로 고정
 */
export const FORCED_LAND_TILES = new Set([
  "15:14728:8489", // Iceland · Prison Abyss (프리즌어비스)
  "15:26665:17109" // Indonesia · Mount Bromo (용의 둥지)
]);

/**
 * 빠른 결정론적 초기 추정 (Overpass 응답 전 즉시 표시용)
 */
export function hasCachedTerrain(tileKey) {
  return FORCED_LAND_TILES.has(tileKey) || terrainMemCache.has(tileKey);
}

export function getCachedOrDefaultTerrain(tileKey) {
  if (FORCED_LAND_TILES.has(tileKey)) return "LAND";
  if (terrainMemCache.has(tileKey)) return terrainMemCache.get(tileKey);
  return "LAND";
}

let overpassBusy = false;
const overpassQueue = [];

/**
 * OpenStreetMap Overpass API를 사용해 타일 내 바다(coastline/sea), 강(river), 호수(lake)를 구분
 */
export function classifyTileTerrain(bounds, onUpdate) {
  if (FORCED_LAND_TILES.has(bounds.key)) {
    terrainMemCache.set(bounds.key, "LAND");
    if (onUpdate) onUpdate("LAND");
    return Promise.resolve("LAND");
  }
  if (terrainMemCache.has(bounds.key)) {
    const t = terrainMemCache.get(bounds.key);
    if (onUpdate) onUpdate(t);
    return Promise.resolve(t);
  }
  return getRemoteTileRow(bounds.key).then((row) => {
    if (row && TERRAIN_META[row.terrain]) {
      terrainMemCache.set(bounds.key, row.terrain);
      saveTerrainCache();
      if (onUpdate) onUpdate(row.terrain);
      return row.terrain;
    }
    if (terrainMemCache.has(bounds.key)) {
      // 공유 캐시 조회 사이에 다른 경로로 판정이 끝난 경우
      const t = terrainMemCache.get(bounds.key);
      if (onUpdate) onUpdate(t);
      return t;
    }
    return new Promise((resolve) => {
      overpassQueue.push({ bounds, onUpdate, resolve });
      drainOverpassQueue();
    });
  });
}

async function drainOverpassQueue() {
  if (overpassBusy || overpassQueue.length === 0) return;
  overpassBusy = true;
  const job = overpassQueue.shift();
  const { bounds, onUpdate, resolve } = job;

  try {
    const pad = 0.0002;
    const bbox = `${(bounds.south - pad).toFixed(5)},${(bounds.west - pad).toFixed(5)},${(bounds.north + pad).toFixed(5)},${(bounds.east + pad).toFixed(5)}`;
    const query = `[out:json][timeout:10];(way["natural"="coastline"](${bbox});way["waterway"~"river|canal"](${bbox});way["natural"="water"](${bbox});relation["natural"="water"](${bbox});way["highway"](${bbox});way["building"](${bbox});way["landuse"](${bbox});way["natural"~"glacier|wood|scrub|heath|grassland|fell|bare_rock|scree|sand|wetland|volcano|cliff|ridge|rock"](${bbox});relation["natural"~"glacier|wood|scrub|heath|grassland|fell|bare_rock|scree|sand|wetland"](${bbox});node["natural"~"peak|volcano|saddle|spring"](${bbox});node["place"](${bbox});way["railway"](${bbox});way["amenity"](${bbox}););out tags 25;`;

    const json = await overpassQuery(query, 12000);
    if (json) {
      const els = json.elements;
      let hasCoast = false, hasRiver = false, hasLake = false, hasSea = false, hasLandFeature = false;
      for (const el of els) {
        const tags = el.tags || {};
        if (tags.natural === "coastline") hasCoast = true;
        if (tags.water === "sea" || tags.water === "ocean" || tags.place === "sea") hasSea = true;
        if (tags.waterway === "river" || tags.waterway === "canal" || tags.water === "river") hasRiver = true;
        if (tags.natural === "water" && tags.water !== "river" && tags.water !== "sea") hasLake = true;
        if (
          tags.highway || tags.building || tags.landuse || tags.railway || tags.amenity ||
          (tags.place && tags.place !== "sea" && tags.place !== "ocean") ||
          (tags.natural && tags.natural !== "coastline" && tags.natural !== "water" && tags.natural !== "bay" && tags.natural !== "strait")
        ) {
          hasLandFeature = true;
        }
      }

      let detected = "LAND";
      if (hasCoast) detected = "COASTAL";
      else if (hasSea) detected = "SEA";
      else if (hasRiver) detected = "RIVER";
      else if (hasLake) detected = "LAKE";
      else if (!hasLandFeature) detected = "SEA"; // 도로·건물·토지·해안선이 전혀 없는 순수 공해(바다) 타일!

      if (json.remark && /runtime error|timed out|Too many/i.test(json.remark)) {
        // Overpass 부분 실패 응답: 결과를 믿을 수 없으므로 저장하지 않음
        resolve(getCachedOrDefaultTerrain(bounds.key));
        return;
      }
      terrainMemCache.set(bounds.key, detected);
      saveTerrainCache();
      // 정상 200 응답(remark 오류 없음)이면 SEA 포함 모든 지형 판정 결과를 공유 DB에 캐시
      putRemoteTile(bounds.key, { terrain: detected });
      if (onUpdate) onUpdate(detected);
      resolve(detected);
    } else {
      resolve(getCachedOrDefaultTerrain(bounds.key));
    }
  } catch (_) {
    resolve(getCachedOrDefaultTerrain(bounds.key));
  } finally {
    setTimeout(() => {
      overpassBusy = false;
      drainOverpassQueue();
    }, 350);
  }
}

/**
 * 유저/개발자가 해안/강/호수 테스트 시 수동 지형 오버라이드 지원 (캐시 갱신)
 */
export function setTileTerrainOverride(tileKey, terrainType) {
  if (!TERRAIN_META[terrainType]) return;
  terrainMemCache.set(tileKey, terrainType);
  const prevRemote = remoteRows.get(tileKey);
  if (prevRemote) {
    remoteRows.set(tileKey, { ...prevRemote, terrain: terrainType });
  } else {
    remoteRows.set(tileKey, { tile_key: tileKey, terrain: terrainType, paths: null });
  }
  saveTerrainCache();
}


// ============================================================
// 수심(얕은 물 / 깊은 물) 판정 — 적용자: Claude
//  - 얕은 물: 해안선·호숫가·강변에서 SHALLOW_EDGE_M 이내, 개울·운하, 수면 폴리곤 없는 강 중심선 주변
//            → 걸어서(말 포함) 건널 수 있음 (이동 속도 감소)
//  - 깊은 물: 해안선 바다쪽(진행방향 오른쪽) SHALLOW_EDGE_M 초과, 큰 호수·강 수면 폴리곤의 안쪽
//            → 배가 있어야만 진입 가능
//  OSM에는 실제 수심 데이터가 거의 없으므로 "물가로부터의 거리"로 게임식 수심을 정의한다.
// ============================================================
export const WATER_DEPTH = { SHALLOW_EDGE_M: 38, STREAM_M: 9, RIVER_LINE_M: 22, COAST_SCAN_M: 1200 };

function segDistInfo(lat, lng, a, b) {
  // 로컬 평면(m) 근사: 점 P와 선분 AB의 최단거리 + 외적 부호(오른쪽 < 0)
  const kx = 111320 * Math.cos((lat * Math.PI) / 180), ky = 111320;
  const ax = (a.lng - lng) * kx, ay = (a.lat - lat) * ky;
  const bx = (b.lng - lng) * kx, by = (b.lat - lat) * ky;
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1e-9;
  let t = -(ax * dx + ay * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + dx * t, cy = ay + dy * t;
  const cross = dx * (-ay) - dy * (-ax); // (B-A) x (P-A)
  return { d: Math.hypot(cx, cy), cross, t };
}

function pathEdgeDist(lat, lng, path) {
  let best = Infinity;
  for (let i = 0; i < path.length - 1; i++) {
    const r = segDistInfo(lat, lng, path[i], path[i + 1]);
    if (r.d < best) best = r.d;
  }
  return best;
}

/**
 * 좌표의 수심 등급: "land" | "shallow" | "deep"
 * @param {Array} paths   fetchTileWaterPaths 결과
 * @param {string} terrainType  타일 지형 (SEA 타일인데 수로 데이터가 없으면 깊은 바다로 간주)
 */
export function getWaterDepthAt(paths, lat, lng, terrainType = "LAND") {
  const W = WATER_DEPTH;
  let shallow = false;
  let coastBest = { d: Infinity, cross: 0 };
  let hasCoast = false;
  for (const path of paths || []) {
    if (!path || path.length < 2) continue;
    const kind = path[0].k || null;
    const first = path[0], last = path[path.length - 1];
    const closed = distMeters(first.lat, first.lng, last.lat, last.lng) < 40 && path.length >= 4;
    if (kind === "coast") {
      hasCoast = true;
      const coastClosed = distMeters(first.lat, first.lng, last.lat, last.lng) < 1;
      for (let i = 0; i < path.length - 1; i++) {
        const r = segDistInfo(lat, lng, path[i], path[i + 1]);
        if (r.d < coastBest.d) {
          // 잘린 해안선의 끝점 바깥쪽은 바다/육지 방향을 신뢰할 수 없음
          r.openEnd = !coastClosed && ((i === 0 && r.t <= 0) || (i === path.length - 2 && r.t >= 1));
          coastBest = r;
        }
      }
      continue;
    }
    if (closed && (kind === "water" || kind === null)) {
      if (pointInPolygon(lat, lng, path)) {
        const edge = pathEdgeDist(lat, lng, path);
        if (edge > W.SHALLOW_EDGE_M) return "deep";
        shallow = true;
      }
      continue;
    }
    // 열린 선형 수로(강·운하·개울 중심선)
    const lim = kind === "river" ? W.RIVER_LINE_M : W.STREAM_M;
    if (pathEdgeDist(lat, lng, path) <= lim) shallow = true;
  }
  // 해안선: OSM 규칙상 진행 방향 왼쪽이 육지, 오른쪽이 바다
  if (hasCoast && coastBest.d <= W.COAST_SCAN_M) {
    if (coastBest.openEnd) { if (coastBest.d <= W.SHALLOW_EDGE_M) shallow = true; }
    else if (coastBest.cross < 0) return coastBest.d > W.SHALLOW_EDGE_M ? "deep" : "shallow";
    if (coastBest.d <= 6) shallow = true; // 파도가 닿는 백사장
  } else if (!hasCoast && terrainType === "SEA" && !shallow) {
    return "deep";
  }
  return shallow ? "shallow" : "land";
}
