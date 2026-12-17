// 마이월드 (My World) — 중세 복고풍 증기 기관차 정기 이벤트 (v0.363)
// - 기차길(OSM railway)이 있는 영지에만 활성화 · 유저 현재 타일에만 표시
// - 선명한 3중 강조 철로 라인 + 실제 OSM 기차역 10초 정차
// - 속도: 135 km/h (말 탑승 + 초록물약 108 km/h보다 빠름)
// - 스탯: T12 바르칸 군주 × 10배 (HP 8,500,000 · ATK 105,000 · DEF 44,000 — 솔로 파괴 불가)
// - 보상: 타격마다 금화(골드) 즉시 드랍 · 파괴 시 마정석 100개 드랍
// - 사운드: 유저 근접 시 거리 비례 증기 기관차 주행음(칙칙폭폭) + 역 정차/출발 기적음

const OVERPASS_URLS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter"
];
const RAIL_CACHE_PREFIX = "onetoria_rail_v3_";
const RAIL_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const RAIL_FAIL_RETRY_MS = 15 * 1000;
const OVERPASS_TIMEOUT_MS = 9000;
const TRAIN_CAR_OFFSETS_M = Object.freeze([0]); // v0.527: 기관차 단독 편성 (객차 연결 없음)

// T12 바르칸 군주(HP 850,000 / ATK 10,500 / DEF 4,400) × 10배
export const TRAIN_STATS = Object.freeze({
  name: "황금 증기 기관차 (T12×10)",
  maxHp: 8500000,
  atk: 105000,
  def: 44000,
  speedMps: 37.5,          // 135 km/h (> 말 3x + 초록물약 1.8x = 108 km/h)
  stationStopMs: 10000,    // 역 10초 정차
  intervalMs: 300000,      // 5분 정기 운행
  destroyMagicStones: 100, // 파괴 시 마정석 100개
  soundRangeM: 280         // 근접 사운드 가청 반경
});

const LOCO_IMG_HTML = `<img class="st-loco-img" src="../assets/images/worldmap/train/steam_locomotive_cc0.png" alt="복고풍 증기 기관차" />`;

export function initSteamTrainEvent(ctx) {
  const {
    state, map, L,
    latLngToTile, tileToBounds, TILE_ZOOM, distMeters,
    calcStats, creditGp, updateHUD, saveLocal, showBanner,
    floatText, spawnBurst, hurtPlayer, isSoundOn, isIndoorActive
  } = ctx;

  const railCache = new Map();
  let activeTileKey = null;
  let trackLayers = [];
  let stationMarkers = [];
  let trainMarker = null;
  let train = null; // { hp, maxHp, pts, segLens, totalLen, distAlong, dir, stations, stoppedUntil, stopStationName, lastRetaliateAt, destroyed }
  let nextSpawnAt = 0;
  let lastChugAt = 0;
  let audioCtx = null;
  let animRaf = null;
  let lastTs = 0;
  let fetchingTile = null;
  let fetchSeq = 0;
  let lastBasicAttackAt = 0;

  function isMainStationExpressActive() {
    return Boolean(window.__mwGetMainStationTrainState?.()?.active);
  }

  // ---------- 1. Web Audio Procedural Steam Train SFX (Proximity) ----------
  function ensureAudio() {
    if (!isSoundOn?.()) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
      try { window.__mwSound?.tagAudioContext?.(audioCtx, "amb"); } catch (_) {}
    }
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function playSteamWhistle(vol = 0.12) {
    const ac = ensureAudio();
    if (!ac || vol < 0.01) return;
    try {
      const t = ac.currentTime;
      [349.2, 440.0, 523.25].forEach((freq, idx) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = idx === 0 ? "sawtooth" : "triangle";
        o.frequency.setValueAtTime(freq, t);
        o.frequency.exponentialRampToValueAtTime(freq * 0.94, t + 0.72);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(vol * (idx === 0 ? 0.5 : 0.35), t + 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.78);
        o.connect(g); g.connect(ac.destination);
        o.start(t); o.stop(t + 0.8);
      });
    } catch (_) {}
  }

  function playSteamChug(vol = 0.1) {
    const ac = ensureAudio();
    if (!ac || vol < 0.008) return;
    try {
      const sr = ac.sampleRate;
      const dur = 0.11;
      const buf = ac.createBuffer(1, Math.floor(sr * dur), sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.sin((i / data.length) * Math.PI);
      }
      const src = ac.createBufferSource();
      src.buffer = buf;
      const flt = ac.createBiquadFilter();
      flt.type = "bandpass";
      flt.frequency.value = 620;
      flt.Q.value = 1.4;
      const g = ac.createGain();
      g.gain.value = vol;
      src.connect(flt); flt.connect(g); g.connect(ac.destination);
      src.start();
    } catch (_) {}
  }

  // ---------- 2. HUD Pill (Visible ONLY in rail tiles) ----------
  function ensureHudPill() {
    let el = document.getElementById("steamTrainHud");
    if (!el) {
      el = document.createElement("div");
      el.id = "steamTrainHud";
      el.className = "st-hud-pill";
      el.style.display = "none";
      document.body.appendChild(el);
    }
    return el;
  }

  function updateHudPill() {
    const el = ensureHudPill();
    if (isIndoorActive?.() || !activeTileKey || isMainStationExpressActive()) {
      el.style.display = "none";
      return;
    }
    const data = railCache.get(activeTileKey);
    if (!data || !data.tracks || data.tracks.length === 0) {
      el.style.display = "none";
      return;
    }
    el.style.display = "inline-flex";
    const now = Date.now();
    if (train && !train.destroyed) {
      const hpPct = Math.max(0, Math.min(100, (train.hp / train.maxHp) * 100)).toFixed(1);
      if (train.stoppedUntil > now) {
        const rem = Math.ceil((train.stoppedUntil - now) / 1000);
        el.innerHTML = `<span class="st-dot live"></span><b>${train.stopStationName || "기차역"} 정차 ${rem}초</b><small>HP ${hpPct}% · 지금 공격!</small>`;
      } else {
        el.innerHTML = `<span class="st-dot live"></span><b>증기 기관차 통과 중</b><small>135km/h · HP ${hpPct}%</small>`;
      }
    } else {
      const remSec = Math.max(0, Math.ceil((nextSpawnAt - now) / 1000));
      const mm = String(Math.floor(remSec / 60)).padStart(2, "0");
      const ss = String(remSec % 60).padStart(2, "0");
      el.innerHTML = `<span class="st-dot"></span><b>철도 영지</b><small>다음 기관차 ${mm}:${ss}</small>`;
    }
  }

  // ---------- 3. OSM Overpass Railway & Station Query (Cached per Tile) ----------
  function stitchConnectedWays(ways) {
    const remaining = ways.map((w) => w.slice()).filter((w) => w.length >= 2);
    const merged = [];
    while (remaining.length > 0) {
      let cur = remaining.shift();
      let extended = true;
      while (extended) {
        extended = false;
        const head = cur[0];
        const tail = cur[cur.length - 1];
        for (let i = 0; i < remaining.length; i++) {
          const cand = remaining[i];
          const cHead = cand[0];
          const cTail = cand[cand.length - 1];
          if (tail === cHead) {
            cur = cur.concat(cand.slice(1));
          } else if (tail === cTail) {
            cur = cur.concat(cand.slice(0, -1).reverse());
          } else if (head === cTail) {
            cur = cand.slice(0, -1).concat(cur);
          } else if (head === cHead) {
            cur = cand.slice(1).reverse().concat(cur);
          } else {
            continue;
          }
          remaining.splice(i, 1);
          extended = true;
          break;
        }
      }
      merged.push(cur);
    }
    return merged;
  }

  async function fetchTileRailways(tileKey) {
    const cached = railCache.get(tileKey);
    if (cached) {
      const ttl = cached.failed ? RAIL_FAIL_RETRY_MS : RAIL_CACHE_TTL_MS;
      if (Date.now() - cached.ts < ttl) return cached;
      railCache.delete(tileKey);
    }
    try {
      const saved = JSON.parse(localStorage.getItem(RAIL_CACHE_PREFIX + tileKey) || "null");
      if (saved && !saved.failed && Date.now() - saved.ts < RAIL_CACHE_TTL_MS) {
        railCache.set(tileKey, saved);
        return saved;
      }
    } catch (_) {}

    const [, xStr, yStr] = tileKey.split(":");
    const b = tileToBounds(Number(xStr), Number(yStr), TILE_ZOOM);
    const padLat = (b.north - b.south) * 0.15;
    const padLng = (b.east - b.west) * 0.15;
    const s = (b.south - padLat).toFixed(5), w = (b.west - padLng).toFixed(5);
    const n = (b.north + padLat).toFixed(5), e = (b.east + padLng).toFixed(5);

    const q = `[out:json][timeout:10];(way["railway"~"^(rail|light_rail|subway|narrow_gauge|tram|monorail)$"](${s},${w},${n},${e});node["railway"~"^(station|halt|tram_stop)$"](${s},${w},${n},${e});way["railway"="station"](${s},${w},${n},${e});node["public_transport"="station"](${s},${w},${n},${e}););out center body;>;out skel qt;`;

    for (const baseUrl of OVERPASS_URLS) {
      const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), OVERPASS_TIMEOUT_MS) : null;
      try {
        const res = await fetch(baseUrl, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8", "Accept": "application/json" },
          body: "data=" + encodeURIComponent(q),
          signal: ctrl ? ctrl.signal : undefined
        });
        if (timer) clearTimeout(timer);
        if (!res.ok) continue;
        const json = await res.json();
        const nodes = new Map();
        const stations = [];
        const ways = [];
        for (const el of json.elements || []) {
          if (el.type === "node") {
            nodes.set(el.id, [el.lat, el.lon]);
            if (
              (el.tags?.railway && ["station", "halt", "tram_stop"].includes(el.tags.railway)) ||
              el.tags?.public_transport === "station"
            ) {
              stations.push({ lat: el.lat, lng: el.lon, name: el.tags.name || el.tags["name:ko"] || "기차역" });
            }
          } else if (el.type === "way") {
            if (el.tags?.railway === "station" && el.center) {
              stations.push({ lat: el.center.lat, lng: el.center.lon, name: el.tags.name || el.tags["name:ko"] || "기차역" });
            } else if (Array.isArray(el.nodes) && el.nodes.length >= 2) {
              ways.push(el.nodes);
            }
          }
        }
        const stitchedWays = stitchConnectedWays(ways);
        const tracks = [];
        for (const wn of stitchedWays) {
          const pts = wn.map((id) => nodes.get(id)).filter(Boolean);
          if (pts.length >= 2) tracks.push(pts);
        }
        tracks.sort((a, b) => polylineLen(b) - polylineLen(a));
        const result = { ts: Date.now(), tracks: tracks.slice(0, 6), stations: stations.slice(0, 8) };
        railCache.set(tileKey, result);
        try { localStorage.setItem(RAIL_CACHE_PREFIX + tileKey, JSON.stringify(result)); } catch (_) {}
        return result;
      } catch (_) {
        if (timer) clearTimeout(timer);
      }
    }
    const empty = { ts: Date.now(), tracks: [], stations: [], failed: true };
    railCache.set(tileKey, empty);
    return empty;
  }

  function polylineLen(pts) {
    let total = 0;
    for (let i = 1; i < pts.length; i++) total += distMeters(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
    return total;
  }

  // ---------- 4. Render Vivid Railway Lines & Stations ONLY for Current Tile ----------
  function clearRailVisuals() {
    for (const l of trackLayers) { try { map.removeLayer(l); } catch (_) {} }
    trackLayers = [];
    for (const mk of stationMarkers) { try { map.removeLayer(mk); } catch (_) {} }
    stationMarkers = [];
    if (trainMarker) { try { map.removeLayer(trainMarker); } catch (_) {} trainMarker = null; }
    train = null;
  }

  function renderTileRailways(data) {
    clearRailVisuals();
    if (!data || !data.tracks || data.tracks.length === 0) return;

    for (const pts of data.tracks) {
      // v0.487 낭만 철로: 자갈 노반 → 나무 침목 → 은빛 레일 2줄 (공사 테이프 같던 노랑·검정 점선 교체)
      const rail = (o) => trackLayers.push(L.polyline(pts, { interactive: false, lineCap: "butt", lineJoin: "round", ...o }).addTo(map));
      rail({ color: "#3b342c", weight: 14, opacity: 0.55 });
      rail({ color: "#6b4a2b", weight: 10, opacity: 0.9, dashArray: "3 7" });
      rail({ color: "#d6d3d1", weight: 5, opacity: 0.92 });
      rail({ color: "#2b2622", weight: 2.2, opacity: 0.92 });
    }

    for (const st of data.stations || []) {
      const icon = L.divIcon({
        className: "st-station-wrap",
        html: `<div class="st-station-pin"><b>${st.name}</b><small>10초 정차</small></div>`,
        iconSize: [110, 32], iconAnchor: [55, 16]
      });
      stationMarkers.push(L.marker([st.lat, st.lng], { icon, interactive: false, zIndexOffset: -600 }).addTo(map)); // v0.553: 캐릭터·몬스터 뒤로
    }
  }

  // ---------- 5. Train Spawning, Station Stops, & Combat ----------
  function spawnTrainOnCurrentTile(data) {
    if (!data || !data.tracks || data.tracks.length === 0) return;
    const pts = data.tracks[0];
    if (pts.length < 2) return;

    const segLens = [];
    let totalLen = 0;
    for (let i = 1; i < pts.length; i++) {
      const d = distMeters(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
      segLens.push(d);
      totalLen += d;
    }
    if (totalLen < 40) return;

    // Project stations onto distance along track & deduplicate stops within 60m
    const rawStops = [];
    for (const st of data.stations || []) {
      let bestD = Infinity, bestAlong = 0, acc = 0;
      for (let i = 0; i < pts.length; i++) {
        const d = distMeters(st.lat, st.lng, pts[i][0], pts[i][1]);
        if (d < bestD) { bestD = d; bestAlong = acc; }
        if (i < segLens.length) acc += segLens[i];
      }
      if (bestD < 140) rawStops.push({ along: bestAlong, name: st.name, visited: false });
    }
    rawStops.sort((a, b) => a.along - b.along);
    const stopPoints = [];
    for (const sp of rawStops) {
      if (stopPoints.length === 0 || Math.abs(sp.along - stopPoints[stopPoints.length - 1].along) >= 60) {
        stopPoints.push(sp);
      }
    }

    train = {
      hp: TRAIN_STATS.maxHp,
      maxHp: TRAIN_STATS.maxHp,
      atk: TRAIN_STATS.atk,
      def: TRAIN_STATS.def,
      pts,
      segLens,
      totalLen,
      distAlong: 0,
      dir: 1,
      stopPoints,
      stoppedUntil: 0,
      stopStationName: "",
      lastRetaliateAt: 0,
      destroyed: false
    };

    const p0 = pointAtDist(train, 0);
    const icon = L.divIcon({
      className: "st-train-wrap",
      html: `
        <div class="st-train-unit">
          <div class="st-hp-bar"><div class="st-hp-fill" style="width:100%"></div></div>
          <div class="st-steam-cloud"><i></i><i></i><i></i></div>
          <div class="st-rot-box">${LOCO_IMG_HTML}</div>
          <div class="st-name-plate">증기 기관차 (T12×10)</div>
        </div>
      `,
      iconSize: [112, 64], iconAnchor: [56, 36]
    });

    trainMarker = L.marker([p0.lat, p0.lng], { icon, zIndexOffset: 880 }).addTo(map);
    trainMarker.on("click", (e) => {
      try { L.DomEvent.stopPropagation(e); } catch (_) {}
      attackTrain(1.0);
    });

    // Whistle on arrival if player is nearby
    const dPlayer = distMeters(state.pos.lat, state.pos.lng, p0.lat, p0.lng);
    if (dPlayer < 450) playSteamWhistle(0.14);
    showBanner("복고풍 황금 증기 기관차가 현재 영지 철로에 진입했습니다! 공격 시 금화 · 파괴 시 마정석 100개!", 4800, "ok");
    updateHudPill();
  }

  function pointAtDist(tr, along) {
    const clamped = Math.max(0, Math.min(tr.totalLen, along));
    let acc = 0;
    for (let i = 0; i < tr.segLens.length; i++) {
      const seg = tr.segLens[i];
      if (acc + seg >= clamped || i === tr.segLens.length - 1) {
        const t = seg > 0 ? Math.max(0, Math.min(1, (clamped - acc) / seg)) : 0;
        const a = tr.pts[i], b = tr.pts[i + 1];
        const lat = a[0] + (b[0] - a[0]) * t;
        const lng = a[1] + (b[1] - a[1]) * t;
        const dx = (b[1] - a[1]) * Math.cos(lat * Math.PI / 180);
        const dy = b[0] - a[0];
        const angleDeg = -Math.atan2(dy, dx) * (180 / Math.PI);
        return { lat, lng, angleDeg };
      }
      acc += seg;
    }
    return { lat: tr.pts[0][0], lng: tr.pts[0][1], angleDeg: 0 };
  }

  function getClosestVisibleCarPoint(tr) {
    if (!tr || !Number.isFinite(state.pos?.lat)) return null;
    let best = null;
    for (let i = 0; i < TRAIN_CAR_OFFSETS_M.length; i++) {
      const d = tr.distAlong - TRAIN_CAR_OFFSETS_M[i];
      if (d < 0 || d > tr.totalLen) continue;
      const p = pointAtDist(tr, d);
      const dist = distMeters(state.pos.lat, state.pos.lng, p.lat, p.lng);
      if (!best || dist < best.dist) {
        best = { lat: p.lat, lng: p.lng, dist };
      }
    }
    return best;
  }

  function attackTrain(skillMult = 1.0, isSkill = false) {
    if (!train || train.destroyed || !trainMarker || isIndoorActive?.() || isMainStationExpressActive() || !state.player?.created || state.isDead) return false;
    const now = Date.now();
    if (!isSkill && now - lastBasicAttackAt < 600) return false;

    const closest = getClosestVisibleCarPoint(train);
    const fallbackPos = trainMarker.getLatLng();
    const pos = closest ? { lat: closest.lat, lng: closest.lng } : fallbackPos;
    const dist = closest ? closest.dist : distMeters(state.pos.lat, state.pos.lng, fallbackPos.lat, fallbackPos.lng);
    if (dist > 65) {
      if (!isSkill) {
        showBanner(`증기 기관차와 너무 멉니다! (${Math.round(dist)}m) 철로 가까이 다가가 공격하세요.`, 2200);
      }
      return false;
    }
    if (!isSkill) lastBasicAttackAt = now;

    const dStats = calcStats();
    // T12×10 방어력(44,000) 적용 — 솔로 유저는 미세 데미지지만 타격마다 금화 드랍!
    const raw = dStats.atk * skillMult * (0.9 + Math.random() * 0.2);
    const dmg = Math.max(150, Math.round(raw * 1000 / (1000 + train.def * 0.12)));
    train.hp = Math.max(0, train.hp - dmg);

    // 타격 시 금화(골드) 즉시 지급!
    const goldDrop = Math.max(25, Math.min(450, Math.round(dmg * 0.18 + 30)));
    if (creditGp) creditGp(goldDrop, "steam_train_hit", "황금 증기 기관차 타격");
    else state.gpBalance = (state.gpBalance || 0) + goldDrop;
    floatText?.(pos.lat, pos.lng, `-${dmg.toLocaleString()} · +${goldDrop}G`, "#fde047");
    spawnBurst?.(pos.lat, pos.lng, "#facc15", 52);

    // 기관차 고압 증기 반격 (T12×10 ATK 기반 — 2.5초 쿨타임)
    if (now - train.lastRetaliateAt > 2500) {
      train.lastRetaliateAt = now;
      const retDmg = Math.max(120, Math.round(train.atk * 0.045 - dStats.def * 0.35));
      hurtPlayer?.(retDmg, "황금 증기 기관차 증기포");
    }

    // Update train HP bar
    const el = trainMarker.getElement();
    const fill = el?.querySelector(".st-hp-fill");
    if (fill) fill.style.width = `${Math.max(0, (train.hp / train.maxHp) * 100)}%`;

    if (train.hp <= 0) {
      train.destroyed = true;
      state.player.consumables = state.player.consumables || {};
      state.player.consumables.magicStone = (state.player.consumables.magicStone || 0) + TRAIN_STATS.destroyMagicStones;
      spawnBurst?.(pos.lat, pos.lng, "#38bdf8", 160);
      floatText?.(pos.lat, pos.lng, `마정석 +${TRAIN_STATS.destroyMagicStones}개!`, "#7dd3fc");
      showBanner(`황금 증기 기관차 파괴! 마정석 ${TRAIN_STATS.destroyMagicStones}개를 획득했습니다!`, 6000, "ok");
      try { map.removeLayer(trainMarker); } catch (_) {}
      trainMarker = null;
      nextSpawnAt = Date.now() + TRAIN_STATS.intervalMs;
      saveLocal?.();
    }
    updateHUD?.();
    updateHudPill();
    return true;
  }

  // ---------- 6. Main Tick Loop ----------
  function tick(ts) {
    const dt = Math.min(0.08, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;

    if (!isIndoorActive?.() && state.player?.created && Number.isFinite(state.pos?.lat)) {
      const mainExpressActive = isMainStationExpressActive();
      const curKey = latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM).key;
      const cachedCur = railCache.get(curKey);
      const retryFailed = Boolean(cachedCur && cachedCur.failed && Date.now() - cachedCur.ts >= RAIL_FAIL_RETRY_MS);
      if ((curKey !== activeTileKey || retryFailed) && fetchingTile !== curKey) {
        activeTileKey = curKey;
        fetchingTile = curKey;
        const mySeq = ++fetchSeq;
        if (!retryFailed) clearRailVisuals();
        updateHudPill();
        fetchTileRailways(curKey).then((data) => {
          if (mySeq !== fetchSeq) return;
          fetchingTile = null;
          if (activeTileKey !== curKey) return;
          if (data.tracks.length > 0) {
            clearRailVisuals();
            renderTileRailways(data);
            // 철도 영지 첫 진입 시 3초 뒤 즉시 기차 출현 (이후 5분 정기 운행)
            nextSpawnAt = Date.now() + 3000;
            updateHudPill();
          }
        });
      }

      if (mainExpressActive) {
        if (trainMarker) { try { map.removeLayer(trainMarker); } catch (_) {} trainMarker = null; }
        train = null;
        updateHudPill();
      } else {
        const data = railCache.get(activeTileKey);
        if (data && data.tracks.length > 0) {
          const now = Date.now();
          if (!train && now >= nextSpawnAt) {
            spawnTrainOnCurrentTile(data);
          } else if (train && !train.destroyed && trainMarker) {
            const stopped = train.stoppedUntil > now;
            if (!stopped) {
              const prevDist = train.distAlong;
              train.distAlong += TRAIN_STATS.speedMps * dt;
              // 역 정차 체크 (10초 정차 — 통과 판정으로 누락 방지)
              for (const sp of train.stopPoints) {
                if (!sp.visited && ((prevDist <= sp.along && train.distAlong >= sp.along) || Math.abs(train.distAlong - sp.along) < 8)) {
                  sp.visited = true;
                  train.distAlong = sp.along;
                  train.stoppedUntil = now + TRAIN_STATS.stationStopMs;
                  train.stopStationName = sp.name;
                  const pNow = pointAtDist(train, train.distAlong);
                  const dp = distMeters(state.pos.lat, state.pos.lng, pNow.lat, pNow.lng);
                  if (dp < TRAIN_STATS.soundRangeM) playSteamWhistle(0.14);
                  showBanner(`${sp.name}에 증기 기관차가 10초간 정차합니다! 지금 공격하세요!`, 3500, "ok");
                  break;
                }
              }
            }

            if (train.distAlong >= train.totalLen + 20) {
              // 기관차가 타일을 완전히 통과 → 다음 정기 운행 대기
              try { map.removeLayer(trainMarker); } catch (_) {}
              trainMarker = null;
              train = null;
              nextSpawnAt = now + TRAIN_STATS.intervalMs;
              updateHudPill();
            } else {
              // 선두 기관차가 타일 끝을 통과한 뒤에는 남은 선두 객차 위치에 마커를 유지 (유령 마커 방지)
              let markerAlong = train.distAlong;
              if (markerAlong > train.totalLen) {
                let found = -1;
                for (let i = 1; i < TRAIN_CAR_OFFSETS_M.length; i++) {
                  const d = train.distAlong - TRAIN_CAR_OFFSETS_M[i];
                  if (d >= 0 && d <= train.totalLen) { found = d; break; }
                }
                markerAlong = found >= 0 ? found : train.totalLen;
              }
              const pt = pointAtDist(train, markerAlong);
              trainMarker.setLatLng([pt.lat, pt.lng]);
              const el = trainMarker.getElement();
              const rot = el?.querySelector(".st-rot-box");
              if (rot) {
                const flipY = pt.angleDeg > 90 || pt.angleDeg < -90 ? " scaleY(-1)" : "";
                rot.style.transform = `rotate(${pt.angleDeg.toFixed(1)}deg)${flipY}`;
              }
              if (el) el.classList.toggle("is-stopped", stopped);
              // v0.553: 거래소 광장 같은 대형 오브젝트 그림 안으로 들어가면 기차 숨김
              if (el) el.classList.toggle("st-occluded", !!window.__mwIsOccluded?.(pt.lat, pt.lng));

              // 근접 사운드 (280m 이내 거리 비례 칙칙폭폭)
              const dPlayer = distMeters(state.pos.lat, state.pos.lng, pt.lat, pt.lng);
              if (!stopped && dPlayer < TRAIN_STATS.soundRangeM && ts - lastChugAt > 210) {
                lastChugAt = ts;
                const prox = Math.pow(Math.max(0, 1 - dPlayer / TRAIN_STATS.soundRangeM), 1.5);
                playSteamChug(0.15 * prox);
              }
            }
            if (Math.floor(ts / 500) !== Math.floor((ts - dt * 1000) / 500)) updateHudPill();
          } else if (Math.floor(ts / 1000) !== Math.floor((ts - dt * 1000) / 1000)) {
            updateHudPill();
          }
        }
      }
    }

    animRaf = requestAnimationFrame(tick);
  }

  function getTrainState() {
    if (!train || train.destroyed || !trainMarker || isIndoorActive?.() || isMainStationExpressActive()) return null;
    const now = Date.now();
    const stopped = train.stoppedUntil > now;
    // 🚂 BR52 증기기관차 단독 편성 (v0.527 · 객차 연결 없음)
    const cars = [];
    for (let i = 0; i < TRAIN_CAR_OFFSETS_M.length; i++) {
      const d = train.distAlong - TRAIN_CAR_OFFSETS_M[i];
      if (d < 0 || d > train.totalLen) continue;
      const p = pointAtDist(train, d);
      const pAhead = pointAtDist(train, Math.min(train.totalLen, d + 4));
      cars.push({
        idx: i,
        isLoco: i === 0,
        lat: p.lat,
        lng: p.lng,
        aheadLat: pAhead.lat,
        aheadLng: pAhead.lng,
        angleDeg: p.angleDeg
      });
    }
    if (!cars.length) return null;
    const tr0 = train;
    return {
      active: true, stopped, cars,
      leadAlongM: tr0.distAlong,
      pointAt: (d) => pointAtDist(tr0, Math.max(0, Math.min(tr0.totalLen, d)))
    };
  }
  window.__mwGetSteamTrainState = getTrainState;

  lastTs = performance.now();
  animRaf = requestAnimationFrame(tick);

  return {
    getTrainState,
    attackIfInRange: (skillMult = 1.0) => {
      if (!train || train.destroyed || !trainMarker || isMainStationExpressActive()) return false;
      const closest = getClosestVisibleCarPoint(train);
      if (closest && closest.dist <= 65) {
        return attackTrain(skillMult, true);
      }
      return false;
    },
    destroy: () => {
      if (animRaf) cancelAnimationFrame(animRaf);
      clearRailVisuals();
    }
  };
}
