// 마이월드 (My World) — 🏢 3D 건물 충돌 (v0.347)
// 3D 게임 맵(MapLibre fill-extrusion)에 높이로 그려지는 실제 건물 footprint 를 "벽"으로 취급한다.
//  - 시설 건설 · 돈나무 식재: 건물과 겹치면 배치 차단
//  - 내 캐릭터 · 몬스터: 건물을 가로지르거나 건물 위에 서 있을 수 없음 (가장자리를 따라 돌아감)
// 성능: 지도에 이미 내려받은 벡터 타일의 건물 폴리곤만 사용(추가 네트워크 없음),
//       화면 이동이 멈췄을 때만 디바운스로 인덱스를 다시 만들고, 판정은 격자(약 55m) 버킷 + bbox + 짝홀 규칙.

const M_PER_DEG_LAT = 111320;
const CELL_DEG = 0.0005; // 격자 한 칸 ≈ 55m
const MAX_POLYS = 12000; // 모바일 메모리 보호: 이보다 많으면 플레이어에게서 먼 것부터 버림
const REBUILD_DEBOUNCE_MS = 450;

function mPerDegLng(lat) {
  return Math.max(1000, M_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180));
}

// ring: Float64Array [lng0, lat0, lng1, lat1, ...] (닫힘 여부 무관)
function pointInRing(ring, x, y) {
  let inside = false;
  const n = ring.length;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const xi = ring[i], yi = ring[i + 1];
    const xj = ring[j], yj = ring[j + 1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function pointInPoly(poly, x, y) {
  if (x < poly.minX || x > poly.maxX || y < poly.minY || y > poly.maxY) return false;
  // 바깥 링 + 구멍(안뜰) 링 모두 짝홀 규칙으로 합산
  let inside = false;
  for (const r of poly.rings) if (pointInRing(r, x, y)) inside = !inside;
  return inside;
}

/**
 * @param {object} opts
 * @param {() => any} opts.getGlMap   현재 MapLibre 지도(없으면 null)
 * @param {() => boolean} opts.isActive 3D 건물이 실제로 보이는 중인지
 * @param {() => ({lat:number,lng:number}|null)} [opts.getFocus] 인덱스 상한 초과 시 기준점(플레이어)
 */
export function createBuildingCollider({ getGlMap, isActive, getFocus }) {
  let grid = new Map(); // "cx,cy" -> poly[]
  let roadGrid = new Map(); // "cx,cy" -> seg[] (도로·기차길 선분)
  let polyCount = 0;
  let roadSegCount = 0;
  let boundMap = null;
  let rebuildTimer = null;
  let version = 0;

  function cellKey(cx, cy) { return cx + "," + cy; }

  function findExtrusionLayers(glMap) {
    const out = [];
    try {
      for (const l of glMap.getStyle()?.layers || []) {
        if (l.type === "fill-extrusion" && l.source && l["source-layer"]) out.push(l);
      }
    } catch (_) {}
    return out;
  }

  function findTransportLayers(glMap) {
    const out = [];
    const seen = new Set();
    try {
      for (const l of glMap.getStyle()?.layers || []) {
        if (l.type !== "line" || !l.source || !l["source-layer"]) continue;
        const sl = String(l["source-layer"] || "").toLowerCase();
        const lid = String(l.id || "").toLowerCase();
        if (/transport|road|highway|rail|train|track|bridge|tunnel|street|motorway|path/.test(sl) || /road|highway|rail|train|motorway|trunk|primary|secondary|tertiary|street/.test(lid)) {
          const key = `${l.source}|${l["source-layer"]}`;
          if (!seen.has(key)) {
            seen.add(key);
            out.push({ source: l.source, sourceLayer: l["source-layer"] });
          }
        }
      }
    } catch (_) {}
    return out;
  }

  function classifyTransportFeature(props = {}) {
    const cls = String(props.class || props.subclass || props.railway || props.highway || "").toLowerCase();
    if (props.railway || /rail|subway|tram|light_rail|narrow_gauge|monorail|funicular|train/.test(cls)) {
      return { kind: "rail", halfWidthM: 10 };
    }
    if (/motorway|trunk|primary/.test(cls)) return { kind: "road", halfWidthM: 11 };
    if (/secondary|tertiary/.test(cls)) return { kind: "road", halfWidthM: 8.5 };
    if (/residential|unclassified|service|minor|street|road|living_street|track|bridge|tunnel/.test(cls)) return { kind: "road", halfWidthM: 6.5 };
    if (cls && !/ferry|aerialway|footway|pedestrian|steps|cycleway|path/.test(cls)) return { kind: "road", halfWidthM: 6 };
    return null;
  }

  function pointToSegDistM(lat, lng, seg) {
    const kx = mPerDegLng(lat);
    const ax = (seg.x0 - lng) * kx, ay = (seg.y0 - lat) * M_PER_DEG_LAT;
    const bx = (seg.x1 - lng) * kx, by = (seg.y1 - lat) * M_PER_DEG_LAT;
    const dx = bx - ax, dy = by - ay;
    const L2 = dx * dx + dy * dy;
    let t = L2 > 0 ? -(ax * dx + ay * dy) / L2 : 0;
    t = Math.max(0, Math.min(1, t));
    const px = ax + dx * t, py = ay + dy * t;
    return Math.hypot(px, py);
  }

  function rebuild() {
    rebuildTimer = null;
    const glMap = getGlMap();
    if (!glMap || !isActive()) { grid = new Map(); polyCount = 0; version++; return; }
    let layers;
    try { layers = findExtrusionLayers(glMap); } catch (_) { layers = []; }
    if (!layers.length) return;

    const polys = [];
    const seen = new Set();
    for (const layer of layers) {
      let feats = [];
      try {
        feats = glMap.querySourceFeatures(layer.source, {
          sourceLayer: layer["source-layer"],
          filter: layer.filter
        }) || [];
      } catch (_) {
        try { feats = glMap.querySourceFeatures(layer.source, { sourceLayer: layer["source-layer"] }) || []; } catch (_) { feats = []; }
      }
      for (const f of feats) {
        const g = f?.geometry;
        if (!g) continue;
        const polyCoords = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : null;
        if (!polyCoords) continue;
        for (const pc of polyCoords) {
          if (!pc || !pc.length || !pc[0] || pc[0].length < 3) continue;
          let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
          const rings = [];
          for (const ring of pc) {
            if (!ring || ring.length < 3) continue;
            const arr = new Float64Array(ring.length * 2);
            for (let i = 0; i < ring.length; i++) {
              const x = ring[i][0], y = ring[i][1];
              arr[i * 2] = x; arr[i * 2 + 1] = y;
              if (x < minX) minX = x; if (x > maxX) maxX = x;
              if (y < minY) minY = y; if (y > maxY) maxY = y;
            }
            rings.push(arr);
          }
          if (!rings.length || !Number.isFinite(minX)) continue;
          // 타일 경계 중복(같은 건물이 이웃 타일·다른 줌 타일에 동시에 있음) 제거
          const key = `${f.id ?? ""}|${minX.toFixed(6)}|${minY.toFixed(6)}|${maxX.toFixed(6)}|${maxY.toFixed(6)}`;
          if (seen.has(key)) continue;
          seen.add(key);
          polys.push({ rings, minX, minY, maxX, maxY });
        }
      }
    }

    let use = polys;
    if (polys.length > MAX_POLYS) {
      const fc = getFocus?.();
      if (fc && Number.isFinite(fc.lat)) {
        const d = (p) => Math.abs((p.minX + p.maxX) / 2 - fc.lng) + Math.abs((p.minY + p.maxY) / 2 - fc.lat);
        use = polys.sort((a, b) => d(a) - d(b)).slice(0, MAX_POLYS);
      } else {
        use = polys.slice(0, MAX_POLYS);
      }
    }

    const ng = new Map();
    for (const p of use) {
      const cx0 = Math.floor(p.minX / CELL_DEG), cx1 = Math.floor(p.maxX / CELL_DEG);
      const cy0 = Math.floor(p.minY / CELL_DEG), cy1 = Math.floor(p.maxY / CELL_DEG);
      if ((cx1 - cx0 + 1) * (cy1 - cy0 + 1) > 400) continue; // 비정상적으로 큰 폴리곤 무시
      for (let cx = cx0; cx <= cx1; cx++) {
        for (let cy = cy0; cy <= cy1; cy++) {
          const k = cellKey(cx, cy);
          let b = ng.get(k);
          if (!b) { b = []; ng.set(k, b); }
          b.push(p);
        }
      }
    }
    grid = ng;
    polyCount = use.length;

    // 🛣️ 도로 & 🚆 기차길 벡터 선분 색인 (추가 네트워크 없이 이미 로드된 MapLibre 벡터 타일 재활용)
    const rg = new Map();
    let rCount = 0;
    const MAX_ROAD_SEGS = 18000;
    const tLayers = findTransportLayers(glMap);
    const seenSeg = new Set();
    for (const tl of tLayers) {
      if (rCount >= MAX_ROAD_SEGS) break;
      let feats = [];
      try { feats = glMap.querySourceFeatures(tl.source, { sourceLayer: tl.sourceLayer }) || []; } catch (_) { feats = []; }
      for (const f of feats) {
        if (rCount >= MAX_ROAD_SEGS) break;
        const g = f?.geometry;
        if (!g) continue;
        const meta = classifyTransportFeature(f.properties || {});
        if (!meta) continue;
        const lines = g.type === "LineString" ? [g.coordinates] : g.type === "MultiLineString" ? g.coordinates : null;
        if (!lines) continue;
        for (const line of lines) {
          if (!line || line.length < 2) continue;
          for (let i = 0; i < line.length - 1; i++) {
            if (rCount >= MAX_ROAD_SEGS) break;
            const x0 = line[i][0], y0 = line[i][1], x1 = line[i + 1][0], y1 = line[i + 1][1];
            if (!Number.isFinite(x0) || !Number.isFinite(y0) || !Number.isFinite(x1) || !Number.isFinite(y1)) continue;
            const sk = `${meta.kind}|${x0.toFixed(5)},${y0.toFixed(5)}|${x1.toFixed(5)},${y1.toFixed(5)}`;
            if (seenSeg.has(sk)) continue;
            seenSeg.add(sk);
            const seg = { x0, y0, x1, y1, kind: meta.kind, halfWidthM: meta.halfWidthM };
            const cx0 = Math.floor(Math.min(x0, x1) / CELL_DEG), cx1 = Math.floor(Math.max(x0, x1) / CELL_DEG);
            const cy0 = Math.floor(Math.min(y0, y1) / CELL_DEG), cy1 = Math.floor(Math.max(y0, y1) / CELL_DEG);
            if ((cx1 - cx0 + 1) * (cy1 - cy0 + 1) > 120) continue;
            for (let cx = cx0; cx <= cx1; cx++) {
              for (let cy = cy0; cy <= cy1; cy++) {
                const k = cellKey(cx, cy);
                let bucket = rg.get(k);
                if (!bucket) { bucket = []; rg.set(k, bucket); }
                bucket.push(seg);
              }
            }
            rCount++;
          }
        }
      }
    }
    roadGrid = rg;
    roadSegCount = rCount;
    version++;
  }

  function scheduleRebuild(delay = REBUILD_DEBOUNCE_MS) {
    if (rebuildTimer) clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(rebuild, delay);
  }

  // MapLibre 지도가 새로 만들어질 때마다(낮/밤 스타일 전환) 이벤트를 다시 연결
  function ensureBound() {
    const glMap = getGlMap();
    if (glMap === boundMap) return;
    boundMap = glMap;
    grid = new Map(); polyCount = 0; version++;
    if (!glMap?.on) return;
    try {
      // 새 타일이 내려왔을 때만 재색인 (카메라가 플레이어를 따라 조금씩 움직일 때마다 다시 만들지 않음)
      glMap.on("sourcedata", (e) => { if (e?.tile || e?.isSourceLoaded) scheduleRebuild(); });
      glMap.on("idle", () => { if (!polyCount) scheduleRebuild(120); });
    } catch (_) {}
    scheduleRebuild(300);
  }

  function polyAt(lat, lng) {
    if (!polyCount || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    const b = grid.get(cellKey(Math.floor(lng / CELL_DEG), Math.floor(lat / CELL_DEG)));
    if (!b) return null;
    for (const p of b) if (pointInPoly(p, lng, lat)) return p;
    return null;
  }

  function active() {
    ensureBound();
    return polyCount > 0 && isActive();
  }

  /** 이 지점이 3D 건물 안인가? */
  function isBlocked(lat, lng) {
    if (!active()) return false;
    return Boolean(polyAt(lat, lng));
  }

  /** 반경 radiusM 원(중심 + 둘레 8점)이 건물과 겹치는가? — 시설 배치용 */
  function isAreaBlocked(lat, lng, radiusM = 0) {
    if (!active()) return false;
    if (polyAt(lat, lng)) return true;
    if (radiusM <= 0) return false;
    const kx = mPerDegLng(lat);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      if (polyAt(lat + (Math.sin(a) * radiusM) / M_PER_DEG_LAT, lng + (Math.cos(a) * radiusM) / kx)) return true;
    }
    return false;
  }

  /** 이동 선분(from → from+d)이 건물을 통과하는가? (끝점 + 중간점 검사, 한 틱 이동은 수 m 이내) */
  function isMoveBlocked(lat, lng, dLat, dLng) {
    if (!active()) return false;
    const kx = mPerDegLng(lat);
    const lenM = Math.hypot(dLat * M_PER_DEG_LAT, dLng * kx);
    const steps = Math.max(1, Math.ceil(lenM / 1.2));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (polyAt(lat + dLat * t, lng + dLng * t)) return true;
    }
    return false;
  }

  /**
   * 건물 안에 있는 점을 가장 가까운 외벽 바깥(marginM)으로 밀어낸다.
   * @returns {{lat:number,lng:number,pushed:boolean}}
   */
  function pushOut(lat, lng, marginM = 1.5) {
    if (!active()) return { lat, lng, pushed: false };
    let cur = { lat, lng };
    for (let iter = 0; iter < 4; iter++) {
      const p = polyAt(cur.lat, cur.lng);
      if (!p) return { lat: cur.lat, lng: cur.lng, pushed: iter > 0 };
      const kx = mPerDegLng(cur.lat);
      // 로컬 미터 좌표에서 가장 가까운 변 위의 점
      let best = null, bestD2 = Infinity;
      for (const r of p.rings) {
        const n = r.length;
        for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
          const ax = (r[j] - cur.lng) * kx, ay = (r[j + 1] - cur.lat) * M_PER_DEG_LAT;
          const bx = (r[i] - cur.lng) * kx, by = (r[i + 1] - cur.lat) * M_PER_DEG_LAT;
          const ex = bx - ax, ey = by - ay;
          const L2 = ex * ex + ey * ey;
          let t = L2 > 0 ? -(ax * ex + ay * ey) / L2 : 0;
          t = Math.max(0, Math.min(1, t));
          const qx = ax + ex * t, qy = ay + ey * t;
          const d2 = qx * qx + qy * qy;
          if (d2 < bestD2) { bestD2 = d2; best = { qx, qy }; }
        }
      }
      if (!best) return { lat: cur.lat, lng: cur.lng, pushed: false };
      const len = Math.sqrt(bestD2) || 1;
      const ux = best.qx / len, uy = best.qy / len;
      const ox = best.qx + ux * marginM, oy = best.qy + uy * marginM;
      cur = { lat: cur.lat + oy / M_PER_DEG_LAT, lng: cur.lng + ox / kx };
    }
    return { lat: cur.lat, lng: cur.lng, pushed: !polyAt(cur.lat, cur.lng) };
  }

  /**
   * 건물을 피해서 한 걸음 이동할 방향을 정한다 (벽 따라 미끄러지기 + 한쪽으로 돌아가기).
   * memo 는 이동 주체별 객체(돌아가는 방향을 기억해서 건물 모서리에서 좌우로 떨지 않게 함).
   * @returns {{dLat:number,dLng:number,steered:boolean}|null} null = 완전히 막힘
   */
  function steer(lat, lng, dLat, dLng, memo = {}) {
    if (!active() || (!dLat && !dLng)) return { dLat, dLng, steered: false };
    if (polyAt(lat, lng)) return { dLat, dLng, steered: false }; // 이미 안에 갇혔으면 빠져나가는 이동은 허용
    if (!isMoveBlocked(lat, lng, dLat, dLng)) {
      memo.blockedSince = 0;
      return { dLat, dLng, steered: false };
    }
    const now = Date.now();
    if (!memo.blockedSince) memo.blockedSince = now;
    const kx = mPerDegLng(lat);
    const vx = dLng * kx, vy = dLat * M_PER_DEG_LAT;
    const sideFirst = memo.side && now - (memo.sideAt || 0) < 4000 ? memo.side : 0;
    const angles = [25, 50, 75, 90, 115, 140];
    const order = sideFirst ? [sideFirst, -sideFirst] : [1, -1];
    // 방향을 아직 정하지 않았으면 양쪽을 같은 각도씩 번갈아 시도 (더 적게 꺾이는 쪽 선택)
    const tries = [];
    if (sideFirst) {
      for (const s of order) for (const a of angles) tries.push([s, a]);
    } else {
      for (const a of angles) for (const s of order) tries.push([s, a]);
    }
    for (const [s, deg] of tries) {
      const r = (s * deg * Math.PI) / 180;
      const c = Math.cos(r), sn = Math.sin(r);
      const nx = vx * c - vy * sn, ny = vx * sn + vy * c;
      const tLat = ny / M_PER_DEG_LAT, tLng = nx / kx;
      if (!isMoveBlocked(lat, lng, tLat, tLng)) {
        memo.side = s;
        memo.sideAt = now;
        return { dLat: tLat, dLng: tLng, steered: true };
      }
    }
    return null;
  }

  /** 도로 또는 기차길과 겹치는지 판정 ("rail" | "road" | null) */
  function getRoadOrRailHit(lat, lng, extraRadiusM = 0) {
    ensureBound();
    if (!roadSegCount || !isActive() || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    const cx = Math.floor(lng / CELL_DEG);
    const cy = Math.floor(lat / CELL_DEG);
    let roadHit = false;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const bucket = roadGrid.get(cellKey(cx + dx, cy + dy));
        if (!bucket) continue;
        for (const seg of bucket) {
          if (pointToSegDistM(lat, lng, seg) <= seg.halfWidthM + extraRadiusM) {
            if (seg.kind === "rail") return "rail";
            roadHit = true;
          }
        }
      }
    }
    return roadHit ? "road" : null;
  }

  /** 건물·기차길·도로 금지 구역 통합 판정 ("building" | "rail" | "road" | null) */
  function getNoObjectZoneReason(lat, lng, radiusM = 0) {
    if (isAreaBlocked(lat, lng, radiusM)) return "building";
    return getRoadOrRailHit(lat, lng, radiusM);
  }

  return {
    isBlocked,
    isAreaBlocked,
    isMoveBlocked,
    getRoadOrRailHit,
    getNoObjectZoneReason,
    pushOut,
    steer,
    refresh: () => scheduleRebuild(0),
    getStats: () => ({ polygons: polyCount, roadSegs: roadSegCount, cells: grid.size, version }),
    _rebuildNow: rebuild
  };
}
