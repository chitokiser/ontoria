// 🏙️ 도시형 영지 · 개척형 영지 (v0.554 · 1단계: 판정 + 표시)
//  실제 건물·물·도로·철길(OpenFreeMap 벡터 타일 z14, OpenMapTiles 스키마)을 직접 받아 해석한다.
//  - 도시형 영지(영지 칸 안에 건물 있음): 성 그림 생략 → 성 지점 가까운 큰 건물을 영주 색으로 칠해 "본진",
//    그다음 큰 건물 3채를 같은 색 테두리로 "방어탑" 표시. 성 이름표·HP·깃발은 본진 위로 (화면 표시만)
//  - 개척형 영지(건물 없음): 성 그림 유지. 성 지점이 물·도로·철길 위면 가장 가까운 공터에 그림만 옮겨 표시
//  - 시설(돈나무·금광 등)이 건물·물·도로·철길 위에 있으면 가장 가까운 공터에 그림만 옮겨 표시
//  서버에 저장된 좌표(성·시설)는 건드리지 않음. 데이터 로드 실패 시 기존 표시 그대로.

const DATA_Z = 14; // OpenFreeMap 상세 데이터 최대 줌
const TILEJSON = "https://tiles.openfreemap.org/planet";
const M_LAT = 111320;
const CELL_M = 40; // 공간 격자 한 칸
const TOWER_COUNT = 3;
const KEEP_RADIUS_M = 220; // 본진 후보: 성 지점에서 이 거리 근처의 큰 건물 우선

// ───────────────────────── MVT(벡터 타일) 최소 디코더 ─────────────────────────
function Reader(buf) { this.b = buf; this.p = 0; }
Reader.prototype.varint = function () {
  let r = 0, s = 0, b;
  do { b = this.b[this.p++]; if (s < 28) r |= (b & 0x7f) << s; else r += (b & 0x7f) * Math.pow(2, s); s += 7; } while (b & 0x80);
  return r >>> 0 === r ? r : r;
};
Reader.prototype.skip = function (wt) {
  if (wt === 0) this.varint();
  else if (wt === 1) this.p += 8;
  else if (wt === 2) { const l = this.varint(); this.p += l; }
  else if (wt === 5) this.p += 4;
  else throw new Error("mvt wiretype " + wt);
};
const td = typeof TextDecoder !== "undefined" ? new TextDecoder() : null;
function readStr(r) { const l = r.varint(); const s = td.decode(r.b.subarray(r.p, r.p + l)); r.p += l; return s; }
function readPacked(r) { const l = r.varint(), end = r.p + l, out = []; while (r.p < end) out.push(r.varint()); return out; }
function readValue(r) {
  const end = r.p + r.varint();
  let v = null;
  while (r.p < end) {
    const tag = r.varint(), f = tag >> 3, wt = tag & 7;
    if (f === 1) v = readStr(r);
    else if (f === 2) { v = new DataView(r.b.buffer, r.b.byteOffset + r.p, 4).getFloat32(0, true); r.p += 4; }
    else if (f === 3) { v = new DataView(r.b.buffer, r.b.byteOffset + r.p, 8).getFloat64(0, true); r.p += 8; }
    else if (f === 4 || f === 5) v = r.varint();
    else if (f === 6) { const n = r.varint(); v = (n >>> 1) ^ -(n & 1); }
    else if (f === 7) v = !!r.varint();
    else r.skip(wt);
  }
  return v;
}
// 필요한 레이어만: { name: [{ type, tags:{}, geom:[[x,y]...][] }] , extent }
export function decodeMvt(u8, want) {
  const r = new Reader(u8), out = {};
  while (r.p < u8.length) {
    const tag = r.varint(), f = tag >> 3, wt = tag & 7;
    if (f !== 3 || wt !== 2) { r.skip(wt); continue; }
    const end = r.p + r.varint();
    let name = "", extent = 4096;
    const keys = [], vals = [], featBufs = [];
    while (r.p < end) {
      const t2 = r.varint(), f2 = t2 >> 3, w2 = t2 & 7;
      if (f2 === 1) name = readStr(r);
      else if (f2 === 2) { const l = r.varint(); featBufs.push([r.p, l]); r.p += l; }
      else if (f2 === 3) keys.push(readStr(r));
      else if (f2 === 4) vals.push(readValue(r));
      else if (f2 === 5) extent = r.varint();
      else r.skip(w2);
    }
    if (!want.includes(name)) continue;
    const feats = [];
    for (const [p0, l] of featBufs) {
      const fr = new Reader(u8); fr.p = p0;
      const fend = p0 + l;
      let type = 0, tags = [], geo = [];
      while (fr.p < fend) {
        const t3 = fr.varint(), f3 = t3 >> 3, w3 = t3 & 7;
        if (f3 === 2) tags = readPacked(fr);
        else if (f3 === 3) type = fr.varint();
        else if (f3 === 4) geo = readPacked(fr);
        else fr.skip(w3);
      }
      const props = {};
      for (let i = 0; i + 1 < tags.length; i += 2) props[keys[tags[i]]] = vals[tags[i + 1]];
      // 지오메트리 명령 해석
      const rings = [];
      let cur = null, x = 0, y = 0, i = 0;
      while (i < geo.length) {
        const cmd = geo[i] & 7, cnt = geo[i] >> 3; i++;
        if (cmd === 1 || cmd === 2) {
          for (let k = 0; k < cnt; k++) {
            const dx = geo[i++], dy = geo[i++];
            x += (dx >>> 1) ^ -(dx & 1); y += (dy >>> 1) ^ -(dy & 1);
            if (cmd === 1) { cur = []; rings.push(cur); }
            cur.push([x, y]);
          }
        } else if (cmd === 7) { /* close */ }
      }
      feats.push({ type, props, rings });
    }
    out[name] = { extent, feats };
  }
  return out;
}

// ───────────────────────── 좌표 · 기하 ─────────────────────────
const mLng = (lat) => Math.max(1000, M_LAT * Math.cos((lat * Math.PI) / 180));
function tile2lng(x, z) { return (x / Math.pow(2, z)) * 360 - 180; }
function tile2lat(y, z) { const n = Math.PI - (2 * Math.PI * y) / Math.pow(2, z); return (180 / Math.PI) * Math.atan(Math.sinh(n)); }
function ringAreaSigned(r) { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] * r[i][1]) - (r[i][0] * r[j][1]); return a / 2; }
function inRing(ring, x, y) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
  let t = L2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / L2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}
function roadHalfWidth(cls) {
  cls = String(cls || "");
  if (/rail|transit/.test(cls)) return 9;
  if (/motorway|trunk|primary/.test(cls)) return 11;
  if (/secondary|tertiary/.test(cls)) return 8;
  if (/minor|service|track|raceway|busway/.test(cls)) return 5;
  return 0; // path·ferry 등은 무시
}

// z14 타일 하나 → 미터 좌표(타일 북서 모서리 원점, 동쪽 +x, 남쪽 +y) 인덱스
function buildIndex(dec, tx, ty) {
  const lat0 = tile2lat(ty, DATA_Z), lng0 = tile2lng(tx, DATA_Z);
  const lat1 = tile2lat(ty + 1, DATA_Z), lng1 = tile2lng(tx + 1, DATA_Z);
  const midLat = (lat0 + lat1) / 2, kx = mLng(midLat);
  const Wm = (lng1 - lng0) * kx, Hm = (lat0 - lat1) * M_LAT;
  const toM = (E) => (p) => {
    // 타일 내부 좌표 → 위경도(메르카토르 정확) → 미터
    const lng = lng0 + (p[0] / E) * (lng1 - lng0);
    const lat = tile2lat(ty + p[1] / E, DATA_Z);
    return [(lng - lng0) * kx, (lat0 - lat) * M_LAT];
  };
  const polys = (layer) => {
    const out = [];
    if (!layer) return out;
    const conv = toM(layer.extent);
    for (const f of layer.feats) {
      if (f.type !== 3) continue;
      let cur = null, sign0 = 0;
      for (const rr of f.rings) {
        if (rr.length < 3) continue;
        const ring = rr.map(conv);
        const a = ringAreaSigned(rr);
        if (!cur || Math.sign(a) === sign0) {
          sign0 = sign0 || Math.sign(a);
          cur = { rings: [ring], props: f.props, area: 0 };
          out.push(cur);
        } else cur.rings.push(ring);
      }
    }
    for (const p of out) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, cx = 0, cy = 0;
      for (const [x, y] of p.rings[0]) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; cx += x; cy += y; }
      Object.assign(p, { minX, minY, maxX, maxY });
      p.area = Math.abs(ringAreaSigned(p.rings[0])) - p.rings.slice(1).reduce((s, r) => s + Math.abs(ringAreaSigned(r)), 0);
      p.cx = cx / p.rings[0].length; p.cy = cy / p.rings[0].length;
    }
    return out;
  };
  const buildings = polys(dec.building).filter((p) => p.area >= 25);
  const water = polys(dec.water);
  const segs = [];
  const addLines = (layer, hwOf) => {
    if (!layer) return;
    const conv = toM(layer.extent);
    for (const f of layer.feats) {
      if (f.type !== 2) continue;
      const hw = hwOf(f.props);
      if (!hw) continue;
      if (f.props.brunnel === "tunnel") continue; // 지하 터널은 지상 공터 판정에서 제외
      for (const rr of f.rings) {
        const pts = rr.map(conv);
        for (let i = 1; i < pts.length; i++) segs.push({ ax: pts[i - 1][0], ay: pts[i - 1][1], bx: pts[i][0], by: pts[i][1], hw });
      }
    }
  };
  addLines(dec.transportation, (p) => roadHalfWidth(p.class));
  addLines(dec.waterway, (p) => (/river|canal/.test(String(p.class || "")) ? 12 : 3));

  // 격자 버킷
  const grid = new Map();
  const put = (k, kind, o) => { let c = grid.get(k); if (!c) grid.set(k, (c = { b: [], w: [], s: [] })); c[kind].push(o); };
  const cellsOf = (minX, minY, maxX, maxY, fn) => {
    const x0 = Math.floor(minX / CELL_M), x1 = Math.floor(maxX / CELL_M), y0 = Math.floor(minY / CELL_M), y1 = Math.floor(maxY / CELL_M);
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > 2500) return;
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) fn(x + "," + y);
  };
  buildings.forEach((p) => cellsOf(p.minX, p.minY, p.maxX, p.maxY, (k) => put(k, "b", p)));
  water.forEach((p) => cellsOf(p.minX, p.minY, p.maxX, p.maxY, (k) => put(k, "w", p)));
  segs.forEach((s) => cellsOf(Math.min(s.ax, s.bx) - s.hw, Math.min(s.ay, s.by) - s.hw, Math.max(s.ax, s.bx) + s.hw, Math.max(s.ay, s.by) + s.hw, (k) => put(k, "s", s)));
  // 큰 물(바다·호수)은 격자 상한 때문에 빠질 수 있음 → 별도 목록
  const bigWater = water.filter((p) => (p.maxX - p.minX) * (p.maxY - p.minY) > 2500 * CELL_M * CELL_M);

  const inPolyM = (p, x, y) => {
    if (x < p.minX || x > p.maxX || y < p.minY || y > p.maxY) return false;
    let c = false;
    for (const r of p.rings) if (inRing(r, x, y)) c = !c;
    return c;
  };
  const toLL = (x, y) => [lat0 - y / M_LAT, lng0 + x / kx];
  const fromLL = (lat, lng) => [(lng - lng0) * kx, (lat0 - lat) * M_LAT];
  return {
    tx, ty, lat0, lng0, lat1, lng1, kx, Wm, Hm, buildings,
    toLL, fromLL,
    // 막힌 지점? (건물 안 · 물 · 도로/철길 폭 + margin)
    blockedAt(x, y, margin = 3) {
      const c = grid.get(Math.floor(x / CELL_M) + "," + Math.floor(y / CELL_M));
      if (c) {
        for (const p of c.b) if (inPolyM(p, x, y)) return "building";
        for (const p of c.w) if (inPolyM(p, x, y)) return "water";
        for (const s of c.s) if (segDist(x, y, s.ax, s.ay, s.bx, s.by) < s.hw + margin) return "road";
      }
      for (const p of bigWater) if (inPolyM(p, x, y)) return "water";
      return null;
    },
    buildingsIn(minX, minY, maxX, maxY) {
      return buildings.filter((p) => p.cx >= minX && p.cx < maxX && p.cy >= minY && p.cy < maxY);
    },
    polyToLL(p) { return p.rings.map((r) => r.map(([x, y]) => toLL(x, y))); }
  };
}

// ───────────────────────── 데이터 로더 (z14 타일 캐시) ─────────────────────────
let tileUrlP = null;
async function tileUrl() {
  if (!tileUrlP) {
    tileUrlP = fetch(TILEJSON).then((r) => r.json()).then((j) => j?.tiles?.[0] || null).catch(() => { tileUrlP = null; return null; });
  }
  return tileUrlP;
}
const idxCache = new Map(); // "x:y" -> Promise<index|null>
function getIndex(tx, ty) {
  const k = tx + ":" + ty;
  if (idxCache.has(k)) { const v = idxCache.get(k); idxCache.delete(k); idxCache.set(k, v); return v; }
  const p = (async () => {
    const u = await tileUrl();
    if (!u) return null;
    const res = await fetch(u.replace("{z}", DATA_Z).replace("{x}", tx).replace("{y}", ty));
    if (!res.ok) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    const dec = decodeMvt(buf, ["building", "water", "transportation", "waterway"]);
    return buildIndex(dec, tx, ty);
  })().catch((e) => { console.warn("[city-forms] tile load failed", e); idxCache.delete(k); return null; });
  idxCache.set(k, p);
  while (idxCache.size > 12) idxCache.delete(idxCache.keys().next().value);
  return p;
}
function z14Of(lat, lng) {
  const n = Math.pow(2, DATA_Z), lr = (lat * Math.PI) / 180;
  return [Math.floor(((lng + 180) / 360) * n), Math.floor(((1 - Math.log(Math.tan(lr) + 1 / Math.cos(lr)) / Math.PI) / 2) * n)];
}
// 이미 로드된 인덱스만 동기로 꺼냄
const readyIdx = new Map();
function readyIndexAt(lat, lng) { const [x, y] = z14Of(lat, lng); return readyIdx.get(x + ":" + y) || null; }

// ───────────────────────── 영지 판정 ─────────────────────────
// z15 영지 칸(bounds) + 성 지점 → { kind:"urban"|"open", keep, towers, castleSpot }
function analyzeTerritory(idx, b, castleLat, castleLng) {
  const [x0, y0] = idx.fromLL(b.north, b.west), [x1, y1] = idx.fromLL(b.south, b.east);
  const [cx, cy] = idx.fromLL(castleLat, castleLng);
  const inTile = idx.buildingsIn(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1));
  if (!inTile.length) {
    const spot = idx.blockedAt(cx, cy, 6) ? nearestOpen(idx, cx, cy, 6, 260) : null;
    return { kind: "open", castleSpot: spot ? idx.toLL(spot[0], spot[1]) : null, buildingCount: 0 };
  }
  const score = (p) => p.area / (1 + Math.pow(Math.hypot(p.cx - cx, p.cy - cy) / KEEP_RADIUS_M, 2));
  const ranked = inTile.filter((p) => p.area >= 60).sort((a, b2) => score(b2) - score(a));
  const keep = ranked[0] || inTile.sort((a, b2) => b2.area - a.area)[0];
  const towers = [];
  for (const p of ranked) {
    if (p === keep) continue;
    if (Math.hypot(p.cx - keep.cx, p.cy - keep.cy) < 45) continue;
    if (towers.some((t) => Math.hypot(p.cx - t.cx, p.cy - t.cy) < 45)) continue;
    towers.push(p);
    if (towers.length >= TOWER_COUNT) break;
  }
  const c = labelPoint(keep);
  return {
    kind: "urban", buildingCount: inTile.length,
    keep: { ll: idx.polyToLL(keep), area: keep.area, center: idx.toLL(c[0], c[1]) },
    towers: towers.map((t) => ({ ll: idx.polyToLL(t), area: t.area, center: idx.toLL(...labelPoint(t)) }))
  };
}
// 폴리곤 안쪽의 대표점 (중심이 밖이면 가로 스캔으로 안쪽 점)
function labelPoint(p) {
  if (p.rings && inRing(p.rings[0], p.cx, p.cy)) return [p.cx, p.cy];
  const y = (p.minY + p.maxY) / 2, xs = [];
  const r = p.rings[0];
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > y) !== (yj > y)) xs.push(xi + ((y - yi) * (xj - xi)) / (yj - yi));
  }
  xs.sort((a, b) => a - b);
  let best = [p.cx, p.cy], bw = -1;
  for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > bw) { bw = xs[i + 1] - xs[i]; best = [(xs[i] + xs[i + 1]) / 2, y]; }
  return best;
}
// 나선 탐색으로 가장 가까운 공터
function nearestOpen(idx, x, y, margin = 4, maxR = 150) {
  if (!idx.blockedAt(x, y, margin)) return [x, y];
  for (let r = 4; r <= maxR; r += 4) {
    const n = Math.max(8, Math.round((2 * Math.PI * r) / 5));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (px < 0 || py < 0 || px > idx.Wm || py > idx.Hm) continue;
      if (!idx.blockedAt(px, py, margin)) return [px, py];
    }
  }
  return null;
}

// ───────────────────────── 스타일 ─────────────────────────
let styled = false;
function injectStyle() {
  if (styled) return;
  styled = true;
  const css = document.createElement("style");
  css.textContent = `
    path.cf-keep { filter: drop-shadow(0 0 4px var(--cfc, #facc15)) drop-shadow(0 0 10px var(--cfc, #facc15)); }
    path.cf-tower { filter: drop-shadow(0 0 3px var(--cfc, #facc15)); }
    .leaflet-marker-icon.cf-urban .castle-marker .wm-struct-ground { display: none !important; }
    .leaflet-marker-icon.cf-urban .castle-marker { transform: translateY(34px); }
    .cf-tw { width: 18px; height: 18px; border-radius: 50%; display: grid; place-items: center; font-size: 10px; line-height: 1;
      background: rgba(15,23,42,.85); border: 1.5px solid var(--cfc, #facc15); box-shadow: 0 0 8px var(--cfc, #facc15); pointer-events: none; }
  `;
  document.head.appendChild(css);
}
const COLORS = { mine: "#facc15", capital: "#fde047", ally: "#34d399", rival: "#f43f5e", ai: "#60a5fa" };

// ───────────────────────── 공개 API ─────────────────────────
//  v0.555: 깜빡임 수정 — 본진·방어탑 레이어는 이 모듈이 영지별로 계속 들고 있다가 내용이 바뀔 때만 다시 그림
//          (영지 마커는 수시로 다시 그려지므로 그때마다 지우고 새로 그리면 깜빡였음)
//          화면 근처 영지만 지도 데이터를 받음 (관리자는 전 세계 영지를 그리므로 전부 받으면 캐시가 계속 밀려나며 무한 재그리기)
export function initCityForms({ map, L, onTileReady } = {}) {
  if (!map || !L) return null;
  injectStyle();
  const results = new Map(); // "tileKey|castle" -> analysis
  const pending = new Set();
  const deco = new Map(); // tileKey -> { sig, layers, args }
  let structRefreshT = 0;
  const posMemo = new Map();

  function nearView(lat, lng, pad = 0.6) {
    try { return map.getZoom() >= 13 && map.getBounds().pad(pad).contains([lat, lng]); } catch (_) { return false; }
  }

  function ensure(lat, lng) {
    const [x, y] = z14Of(lat, lng), k = x + ":" + y;
    if (readyIdx.has(k)) return readyIdx.get(k);
    if (pending.has(k)) return null;
    pending.add(k);
    getIndex(x, y).then((idx) => {
      pending.delete(k);
      if (!idx) return;
      readyIdx.set(k, idx);
      while (readyIdx.size > 16) readyIdx.delete(readyIdx.keys().next().value);
      applyAll();
      // 시설 위치 갱신은 묶어서 한 번만
      clearTimeout(structRefreshT);
      structRefreshT = setTimeout(() => { try { onTileReady?.(k); } catch (e) { console.warn(e); } }, 250);
    });
    return null;
  }

  function analysisFor(tileKey, b, castleLat, castleLng) {
    const ck = `${tileKey}|${castleLat.toFixed(6)},${castleLng.toFixed(6)}`;
    if (results.has(ck)) return results.get(ck);
    const idx = ensure(castleLat, castleLng);
    if (!idx) return null;
    const a = analyzeTerritory(idx, b, castleLat, castleLng);
    results.set(ck, a);
    if (results.size > 400) results.delete(results.keys().next().value);
    return a;
  }

  function clearDeco(tileKey) {
    const d = deco.get(tileKey);
    if (!d) return;
    for (const l of d.layers) try { map.removeLayer(l); } catch (_) {}
    d.layers = []; d.sig = "";
  }

  function apply(tileKey) {
    const d = deco.get(tileKey);
    if (!d) return;
    const { bounds, castleLat, castleLng, castleMarker, role } = d.args;
    // 영지 마커가 지도에서 빠졌으면(영지 삭제·바다 정리 등) 장식도 제거
    if (castleMarker && !map.hasLayer(castleMarker)) { clearDeco(tileKey); deco.delete(tileKey); return; }
    if (!nearView(castleLat, castleLng)) return;
    const a = analysisFor(tileKey, bounds, castleLat, castleLng);
    if (!a) return;
    const col = COLORS[role] || COLORS.ai;
    // 성 마커는 매번 새로 만들어지므로 위치·클래스는 항상 적용 (같은 프레임이라 깜빡이지 않음)
    if (castleMarker) {
      if (a.kind === "urban") {
        castleMarker.setLatLng(a.keep.center);
        castleMarker.getElement?.()?.classList.add("cf-urban");
      } else if (a.castleSpot) castleMarker.setLatLng(a.castleSpot);
    }
    const sig = `${a.kind}|${role}|${a.keep ? a.keep.center.join(",") : ""}`;
    if (d.sig === sig) return; // 같은 그림이면 그대로 둠
    clearDeco(tileKey);
    d.sig = sig;
    if (a.kind !== "urban") return;
    const layers = d.layers;
    layers.push(L.polygon(a.keep.ll, { color: col, weight: 2.2, fillColor: col, fillOpacity: 0.4, className: "cf-keep", interactive: false }).addTo(map));
    for (const t of a.towers) {
      layers.push(L.polygon(t.ll, { color: col, weight: 1.8, dashArray: "5 4", fillColor: col, fillOpacity: 0.16, className: "cf-tower", interactive: false }).addTo(map));
      layers.push(L.marker(t.center, { icon: L.divIcon({ className: "", html: `<div class="cf-tw" style="--cfc:${col}">🗼</div>`, iconSize: [18, 18], iconAnchor: [9, 9] }), interactive: false, keyboard: false, zIndexOffset: -300 }).addTo(map));
    }
    for (const l of layers) { const el = l.getElement?.(); if (el) el.style.setProperty("--cfc", col); }
  }
  function applyAll() { for (const k of [...deco.keys()]) apply(k); }
  map.on("moveend zoomend", applyAll);

  // 영지 렌더 직후 호출. 장식은 이 모듈이 관리하므로 빈 배열 반환 (기존 호출부 호환)
  function decorateTerritory({ tileKey, bounds, castleLat, castleLng, castleMarker, role }) {
    if (!tileKey || !bounds || !Number.isFinite(castleLat)) return [];
    let d = deco.get(tileKey);
    if (!d) deco.set(tileKey, (d = { sig: "", layers: [], args: null }));
    const prev = d.args;
    d.args = { bounds, castleLat, castleLng, castleMarker, role };
    if (prev && (prev.castleLat !== castleLat || prev.castleLng !== castleLng)) clearDeco(tileKey);
    apply(tileKey);
    return [];
  }

  // 시설 표시 위치: 건물·물·도로·철길 위면 가장 가까운 공터 (화면 근처만 · 데이터 없으면 원래 좌표)
  function displayPos(lat, lng) {
    if (!nearView(lat, lng, 0.3)) return null;
    const idx = ensure(lat, lng);
    if (!idx) return null;
    const mk = idx.tx + ":" + idx.ty + "|" + lat.toFixed(6) + "," + lng.toFixed(6);
    if (posMemo.has(mk)) return posMemo.get(mk);
    const [x, y] = idx.fromLL(lat, lng);
    const p = idx.blockedAt(x, y, 2) ? nearestOpen(idx, x, y, 2, 120) : null;
    const out = p ? idx.toLL(p[0], p[1]) : null;
    posMemo.set(mk, out);
    if (posMemo.size > 2000) posMemo.delete(posMemo.keys().next().value);
    return out;
  }

  function spotReason(lat, lng) {
    const idx = readyIndexAt(lat, lng);
    if (!idx) return null;
    const [x, y] = idx.fromLL(lat, lng);
    return idx.blockedAt(x, y, 2);
  }

  return { decorateTerritory, displayPos, spotReason, analysisFor };
}
