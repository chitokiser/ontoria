// ============================================================
// 🐟⛵ 물가 생동감 (v0.330 · 2026-12-09 · 적용자: Claude)
//  유저 근처(약 400~700m) 강·운하·호수·바다에
//   - 물고기가 가끔 튀어 올랐다 물보라를 남기고
//   - 작은 배가 물길을 따라 지나간다.
//  게임이 실제 물(OSM 수역 + 수심 판정)을 알고 있다는 걸 눈으로 보여 주는 연출. 순수 장식(판정·보상 없음).
//  물 판정: tile-math 의 캐시된 수역 경로(getCachedWaterPaths) + getDepthAtPoint (육지 위에는 절대 안 나옴)
// ============================================================

const FISH_R = 420;        // 물고기: 유저 반경 (m)
const BOAT_R = 650;        // 배: 생성 반경 (m)
const BOAT_KEEP_R = 900;   // 이보다 멀어지면 배 제거
const MAX_BOATS = 3;
const BOAT_SPEED = 3.2;    // m/s (지도에서 보기 좋은 속도)
const MIN_ZOOM = 15;

export function initAmbientWater(ctx) {
  const { map, L, state, getCachedWaterPaths, latLngToTile, tileZoom, distMeters, getDepthAtPoint, getTerrainType, boatImgRoot } = ctx;
  const boats = [];
  let feats = [];
  let featsAt = 0;
  let featsKey = "";
  let nextFishAt = Date.now() + 2500;
  let nextBoatTry = Date.now() + 1500;
  injectCss();

  // ---------------- 좌표 도우미 ----------------
  const kx = (lat) => 111320 * Math.cos((lat * Math.PI) / 180);
  function offset(p, dxM, dyM) { return { lat: p.lat + dyM / 111320, lng: p.lng + dxM / kx(p.lat) }; }
  function lerp(a, b, t) { return { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t }; }
  function pointInPolygon(lat, lng, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a.lat > lat) !== (b.lat > lat) && lng < ((b.lng - a.lng) * (lat - a.lat)) / (b.lat - a.lat || 1e-12) + a.lng) inside = !inside;
    }
    return inside;
  }
  function inWater(p, allowShallow = true) {
    const d = getDepthAtPoint(p.lat, p.lng);
    return d === "deep" || (allowShallow && d === "shallow");
  }
  function pathLenM(pts) {
    let s = 0;
    for (let i = 1; i < pts.length; i++) s += distMeters(pts[i - 1].lat, pts[i - 1].lng, pts[i].lat, pts[i].lng);
    return s;
  }

  // ---------------- 주변 수역 모으기 (6초마다) ----------------
  function refreshFeatures() {
    const p = state.pos;
    if (!p) return;
    const t = latLngToTile(p.lat, p.lng, tileZoom);
    const key = t.key;
    if (key === featsKey && Date.now() - featsAt < 6000) return;
    featsKey = key; featsAt = Date.now();
    const [z, x, y] = key.split(":").map(Number);
    const out = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const k = `${z}:${x + dx}:${y + dy}`;
      const paths = getCachedWaterPaths(k) || [];
      for (const path of paths) {
        if (!path || path.length < 2) continue;
        const kind = path[0].k || "water";
        const first = path[0], last = path[path.length - 1];
        const closed = path.length >= 4 && distMeters(first.lat, first.lng, last.lat, last.lng) < 40;
        let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180;
        for (const q of path) { minLat = Math.min(minLat, q.lat); maxLat = Math.max(maxLat, q.lat); minLng = Math.min(minLng, q.lng); maxLng = Math.max(maxLng, q.lng); }
        const sizeM = Math.max((maxLat - minLat) * 111320, (maxLng - minLng) * kx(first.lat));
        out.push({ kind, pts: path, closed, box: { minLat, maxLat, minLng, maxLng }, sizeM, len: closed ? 0 : pathLenM(path) });
      }
      if (paths.length === 0 && getTerrainType(k) === "SEA") {
        const n = Math.pow(2, z);
        const lng0 = (x + dx) / n * 360 - 180, lng1 = (x + dx + 1) / n * 360 - 180;
        const lat = (yy) => (180 / Math.PI) * Math.atan(Math.sinh(Math.PI * (1 - 2 * yy / n)));
        out.push({ kind: "sea", pts: null, closed: false, box: { minLat: lat(y + dy + 1), maxLat: lat(y + dy), minLng: lng0, maxLng: lng1 }, sizeM: 1200, len: 0 });
      }
    }
    feats = out;
  }

  // 수역 안 임의의 한 점 (근처 유저 반경 r 안)
  function randomPointIn(f, center, r, allowShallow) {
    for (let tries = 0; tries < 14; tries++) {
      let q = null;
      if (f.kind === "sea" || f.closed) {
        q = { lat: f.box.minLat + Math.random() * (f.box.maxLat - f.box.minLat), lng: f.box.minLng + Math.random() * (f.box.maxLng - f.box.minLng) };
        if (f.closed && !pointInPolygon(q.lat, q.lng, f.pts)) continue;
      } else {
        const i = Math.floor(Math.random() * (f.pts.length - 1));
        q = lerp(f.pts[i], f.pts[i + 1], Math.random());
        if (f.kind === "coast") {
          // OSM 해안선: 진행 방향 오른쪽이 바다 → 오른쪽으로 30~160m
          const a = f.pts[i], b = f.pts[i + 1];
          const dx = (b.lng - a.lng) * kx(a.lat), dy = (b.lat - a.lat) * 111320;
          const len = Math.hypot(dx, dy) || 1;
          const off = 30 + Math.random() * 130;
          q = offset(q, (dy / len) * off, (-dx / len) * off);
        } else {
          const j = (Math.random() - 0.5) * (f.kind === "river" ? 18 : 4);
          q = offset(q, j, j * 0.5);
        }
      }
      if (distMeters(q.lat, q.lng, center.lat, center.lng) > r) continue;
      if (!inWater(q, allowShallow)) continue;
      return q;
    }
    return null;
  }

  // ---------------- 🐟 물고기 점프 ----------------
  function fishJump() {
    const p = state.pos;
    const near = feats.filter((f) => f.kind !== "stream" || Math.random() < 0.35);
    if (!near.length) return;
    for (let k = 0; k < 4; k++) {
      const f = near[Math.floor(Math.random() * near.length)];
      const q = randomPointIn(f, p, FISH_R, true);
      if (!q) continue;
      const flip = Math.random() < 0.5;
      const big = Math.random() < 0.18;
      const html = `<div class="aw-fish-wrap${flip ? " aw-flip" : ""}${big ? " aw-big" : ""}">
          <span class="aw-splash aw-s1"></span><span class="aw-splash aw-s2"></span>
          <span class="aw-drop aw-d1"></span><span class="aw-drop aw-d2"></span><span class="aw-drop aw-d3"></span>
          <span class="aw-fish">${FISH_SVG}</span></div>`;
      const mk = L.marker([q.lat, q.lng], {
        interactive: false, keyboard: false, zIndexOffset: -200,
        icon: L.divIcon({ className: "aw-icon", html, iconSize: [60, 60], iconAnchor: [30, 44] })
      }).addTo(map);
      setTimeout(() => { try { map.removeLayer(mk); } catch (_) {} }, 1900);
      return;
    }
  }

  // ---------------- ⛵ 배 ----------------
  function makeBoatRoute(f, center) {
    if (f.kind === "stream") return null;                 // 개울엔 배 없음
    if (f.closed && f.sizeM < 140) return null;           // 작은 연못 제외
    if (!f.closed && f.kind !== "sea" && f.kind !== "coast" && f.len < 250) return null;
    if (f.kind === "river" || f.kind === "canal") {
      // 강 중심선을 따라 한 방향으로 300~700m
      const start = randomPointIn(f, center, BOAT_R, false) || randomPointIn(f, center, BOAT_R, true);
      if (!start) return null;
      let bi = 0, bd = Infinity;
      for (let i = 0; i < f.pts.length; i++) { const d = distMeters(start.lat, start.lng, f.pts[i].lat, f.pts[i].lng); if (d < bd) { bd = d; bi = i; } }
      const step = Math.random() < 0.5 ? 1 : -1;
      const route = [{ lat: f.pts[bi].lat, lng: f.pts[bi].lng }];
      let acc = 0;
      for (let i = bi + step; i >= 0 && i < f.pts.length && acc < 700; i += step) {
        const a = route[route.length - 1], b = f.pts[i];
        acc += distMeters(a.lat, a.lng, b.lat, b.lng);
        route.push({ lat: b.lat, lng: b.lng });
      }
      return acc >= 120 ? route : null;
    }
    // 호수·바다: 물 위 경유점 3~4개 (선분 중간도 물인지 확인)
    const route = [];
    let cur = randomPointIn(f, center, BOAT_R, false);
    if (!cur) return null;
    route.push(cur);
    for (let n = 0; n < 3; n++) {
      let ok = null;
      for (let t = 0; t < 8 && !ok; t++) {
        const ang = Math.random() * Math.PI * 2, dist = 120 + Math.random() * 220;
        const nx = offset(cur, Math.cos(ang) * dist, Math.sin(ang) * dist);
        if (f.closed && !pointInPolygon(nx.lat, nx.lng, f.pts)) continue;
        if (!inWater(nx, false) || !inWater(lerp(cur, nx, 0.33), false) || !inWater(lerp(cur, nx, 0.66), false)) continue;
        ok = nx;
      }
      if (!ok) break;
      route.push(ok); cur = ok;
    }
    return route.length >= 2 ? route : null;
  }
  function boatView(a, b) {
    const dx = (b.lng - a.lng) * kx(a.lat), dy = (b.lat - a.lat) * 111320;
    const ang = (Math.atan2(dy, dx) * 180) / Math.PI; // 0 = 동, 90 = 북
    const flip = dx < 0;
    const view = ang > 50 && ang < 130 ? "up" : ang < -50 && ang > -130 ? "down" : "right";
    return { view, flip };
  }
  function spawnBoat() {
    const p = state.pos;
    const cands = feats.filter((f) => f.kind !== "stream");
    if (!cands.length) return;
    for (let k = 0; k < 3; k++) {
      const f = cands[Math.floor(Math.random() * cands.length)];
      const route = makeBoatRoute(f, p);
      if (!route) continue;
      const html = `<div class="aw-boat"><img src="${boatImgRoot}ship_right_0.webp" alt="" draggable="false"><span class="aw-wake"></span></div>`;
      const mk = L.marker([route[0].lat, route[0].lng], {
        interactive: false, keyboard: false, zIndexOffset: -150,
        icon: L.divIcon({ className: "aw-icon", html, iconSize: [46, 46], iconAnchor: [23, 34] })
      }).addTo(map);
      boats.push({ mk, route, seg: 0, t: 0, frame: Math.floor(Math.random() * 4), view: "", flip: null, born: Date.now(), fading: false });
      return;
    }
  }
  function removeBoat(b) {
    if (b.fading) return;
    b.fading = true;
    const el = b.mk.getElement();
    if (el) el.classList.add("aw-fade");
    setTimeout(() => { try { map.removeLayer(b.mk); } catch (_) {} }, 900);
    const i = boats.indexOf(b);
    if (i >= 0) boats.splice(i, 1);
  }
  let lastMove = Date.now();
  function moveBoats() {
    const now = Date.now();
    const dt = Math.min(0.5, (now - lastMove) / 1000);
    lastMove = now;
    const p = state.pos;
    for (const b of [...boats]) {
      let left = BOAT_SPEED * dt;
      while (left > 0 && b.seg < b.route.length - 1) {
        const a = b.route[b.seg], c = b.route[b.seg + 1];
        const segLen = Math.max(0.5, distMeters(a.lat, a.lng, c.lat, c.lng));
        const remain = segLen * (1 - b.t);
        if (left >= remain) { left -= remain; b.seg++; b.t = 0; }
        else { b.t += left / segLen; left = 0; }
      }
      if (b.seg >= b.route.length - 1) { removeBoat(b); continue; }
      const a = b.route[b.seg], c = b.route[b.seg + 1];
      const pos = lerp(a, c, b.t);
      b.mk.setLatLng([pos.lat, pos.lng]);
      if (distMeters(pos.lat, pos.lng, p.lat, p.lng) > BOAT_KEEP_R) { removeBoat(b); continue; }
      const v = boatView(a, c);
      const fr = Math.floor(now / 380) % 4;
      const el = b.mk.getElement();
      const img = el?.querySelector("img");
      if (img && (v.view !== b.view || fr !== b.frame)) {
        img.src = `${boatImgRoot}ship_${v.view}_${fr}.webp`;
        b.view = v.view; b.frame = fr;
      }
      if (el && v.flip !== b.flip) { el.querySelector(".aw-boat")?.classList.toggle("aw-flip", v.flip); b.flip = v.flip; }
    }
  }

  function clearAll() {
    for (const b of [...boats]) removeBoat(b);
  }

  // ---------------- 루프 ----------------
  function tick() {
    if (document.hidden || !state.pos) return;
    if (map.getZoom() < MIN_ZOOM) { if (boats.length) clearAll(); return; }
    refreshFeatures();
    const now = Date.now();
    if (feats.length && now >= nextFishAt) {
      fishJump();
      nextFishAt = now + 2600 + Math.random() * 4600;
    }
    if (feats.length && now >= nextBoatTry) {
      nextBoatTry = now + 7000 + Math.random() * 6000;
      if (boats.length < MAX_BOATS) spawnBoat();
    }
  }
  const t1 = setInterval(tick, 700);
  const t2 = setInterval(() => { if (!document.hidden && boats.length) moveBoats(); else lastMove = Date.now(); }, 120);

  return {
    stop() { clearInterval(t1); clearInterval(t2); clearAll(); },
    _debug: () => ({ feats: feats.length, boats: boats.length })
  };
}

const FISH_SVG = `<svg viewBox="0 0 40 20" width="26" height="13" aria-hidden="true"><defs><linearGradient id="awFishG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7dd3fc"/><stop offset=".55" stop-color="#e2e8f0"/><stop offset="1" stop-color="#94a3b8"/></linearGradient></defs><path d="M3 10 C9 2 22 1 30 8 L38 3 L36 10 L38 17 L30 12 C22 19 9 18 3 10 Z" fill="url(#awFishG)" stroke="#0f172a" stroke-opacity=".35" stroke-width=".8"/><circle cx="9" cy="8.6" r="1.3" fill="#0f172a"/><path d="M15 6 C18 8 18 12 15 14" fill="none" stroke="#475569" stroke-width=".8" stroke-opacity=".6"/></svg>`;

function injectCss() {
  if (document.getElementById("awCss")) return;
  const st = document.createElement("style");
  st.id = "awCss";
  st.textContent = `
  .aw-icon { pointer-events: none !important; background: none; border: 0; }
  .aw-fish-wrap { position: relative; width: 60px; height: 60px; }
  .aw-fish { position: absolute; left: 17px; top: 38px; width: 26px; height: 13px; transform-origin: 50% 50%;
    animation: awJump 1.15s cubic-bezier(.25,.6,.4,1) forwards; filter: drop-shadow(0 2px 2px rgba(0,0,0,.35)); }
  .aw-big .aw-fish { transform: scale(1.35); animation-duration: 1.35s; }
  .aw-flip .aw-fish svg { transform: scaleX(-1); }
  @keyframes awJump {
    0%   { transform: translate(-14px, 4px) rotate(-62deg) scale(.7); opacity: 0; }
    10%  { opacity: 1; }
    50%  { transform: translate(0, -30px) rotate(0deg) scale(1); }
    88%  { transform: translate(14px, 2px) rotate(62deg) scale(.85); opacity: 1; }
    100% { transform: translate(16px, 8px) rotate(70deg) scale(.6); opacity: 0; }
  }
  .aw-flip .aw-fish { animation-name: awJumpL; }
  @keyframes awJumpL {
    0%   { transform: translate(14px, 4px) rotate(62deg) scale(.7); opacity: 0; }
    10%  { opacity: 1; }
    50%  { transform: translate(0, -30px) rotate(0deg) scale(1); }
    88%  { transform: translate(-14px, 2px) rotate(-62deg) scale(.85); opacity: 1; }
    100% { transform: translate(-16px, 8px) rotate(-70deg) scale(.6); opacity: 0; }
  }
  .aw-splash { position: absolute; top: 42px; width: 16px; height: 6px; border: 2px solid rgba(255,255,255,.85); border-radius: 50%;
    opacity: 0; transform: scale(.3); }
  .aw-s1 { left: 8px; animation: awRing .9s ease-out .02s forwards; }
  .aw-s2 { left: 36px; animation: awRing 1s ease-out .95s forwards; }
  .aw-flip .aw-s1 { left: 36px; } .aw-flip .aw-s2 { left: 8px; }
  @keyframes awRing { 0% { opacity: .95; transform: scale(.3); } 100% { opacity: 0; transform: scale(2.4); } }
  .aw-drop { position: absolute; top: 40px; width: 3px; height: 3px; border-radius: 50%; background: #e0f2fe; opacity: 0; }
  .aw-d1 { left: 40px; animation: awDrop .7s ease-out 1s forwards; --dx: 8px; }
  .aw-d2 { left: 42px; animation: awDrop .6s ease-out 1.02s forwards; --dx: -4px; }
  .aw-d3 { left: 12px; animation: awDrop .6s ease-out .05s forwards; --dx: -6px; }
  .aw-flip .aw-d1, .aw-flip .aw-d2 { left: 14px; } .aw-flip .aw-d3 { left: 44px; }
  @keyframes awDrop { 0% { opacity: 1; transform: translate(0,0); } 60% { transform: translate(var(--dx), -10px); } 100% { opacity: 0; transform: translate(calc(var(--dx) * 1.4), 2px); } }
  .aw-boat { position: relative; width: 46px; height: 46px; animation: awBob 2.4s ease-in-out infinite; transition: opacity .8s; }
  .aw-boat img { width: 46px; height: 46px; display: block; filter: drop-shadow(0 3px 3px rgba(0,0,0,.4)); }
  .aw-boat.aw-flip img { transform: scaleX(-1); }
  .aw-wake { position: absolute; left: 9px; bottom: 7px; width: 28px; height: 8px; border-radius: 50%;
    background: radial-gradient(ellipse at center, rgba(255,255,255,.55), rgba(255,255,255,0) 70%); z-index: -1; animation: awWake 1.6s ease-in-out infinite; }
  @keyframes awBob { 0%,100% { transform: translateY(0) rotate(-1.5deg); } 50% { transform: translateY(-2px) rotate(1.5deg); } }
  @keyframes awWake { 0%,100% { opacity: .5; transform: scaleX(.85); } 50% { opacity: .9; transform: scaleX(1.15); } }
  .aw-fade .aw-boat { opacity: 0; }
  `;
  document.head.appendChild(st);
}
