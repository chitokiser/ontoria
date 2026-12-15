// ============================================================
// 🚂 글로벌 메인역 황금 특급열차 정차 이벤트 (Main Station Express Event · v0.476)
//  - 매시 30분~35분 (5분간) 전 세계 6대 메인역 순환 정차 (전 유저 동일 시간 동기화)
//  - 3D BR52 증기기관차 + 낭만 빈티지 객차 4량(총 5량) 플랫폼 진입·정차·출발 연출
//  - 정차 3대 콘텐츠:
//    1) ⚔️ 황금 화물칸 합동 공략 (타격당 골드 · 파괴 시 보너스 + 일일 상한 마정석)
//    2) 🧳 특급 객차 한정 상점 (정차당 1회 특가 소모품·마법서)
//    3) 🎫 대륙 횡단 무료 특급 탑승 (다음 세계 메인역으로 낭만 무료 워프!)
//  - 관리자(isAdmin)는 언제든 1클릭으로 5분 테스트 정차 시작 가능
// ============================================================

export const GLOBAL_MAIN_STATIONS = Object.freeze([
  { id: "seoul",  flag: "🇰🇷", name: "서울역",          en: "Seoul Station",  lat: 37.5547, lng: 126.9707, headingDeg: 18,  specialty: "한양 황실 다과" },
  { id: "hanoi",  flag: "🇻🇳", name: "하노이역",        en: "Ga Hà Nội",      lat: 21.0245, lng: 105.8412, headingDeg: 12,  specialty: "하노이 에그커피" },
  { id: "tokyo",  flag: "🇯🇵", name: "도쿄역",          en: "Tokyo Station",  lat: 35.6812, lng: 139.7671, headingDeg: 22,  specialty: "에도 황금 벤토" },
  { id: "london", flag: "🇬🇧", name: "런던 킹스크로스", en: "King's Cross",   lat: 51.5308, lng: -0.1238,  headingDeg: -16, specialty: "왕실 홍차 세트" },
  { id: "paris",  flag: "🇫🇷", name: "파리 북역",       en: "Gare du Nord",   lat: 48.8809, lng: 2.3553,   headingDeg: 28,  specialty: "오리엔트 샴페인" },
  { id: "nyc",    flag: "🇺🇸", name: "뉴욕 그랜드센트럴", en: "Grand Central", lat: 40.7527, lng: -73.9772, headingDeg: 29,  specialty: "브로드웨이 와인" }
]);

const STOP_DURATION_MS = 5 * 60 * 1000; // 5분 정차 (매시 :30 ~ :35)
const CARGO_MAX_HP = 1200000;
const EVENT_GOLD_CAP = 20000;
const DAILY_STATION_STONE_CAP = 3; // 희귀 자원 정책 6.1 준수 (일 최대 3💎)

const EXPRESS_SHOP_ITEMS = Object.freeze([
  { id: "ex_hp",     icon: "❤️", name: "특급 회복 세트 (빨간물약 ×20)",  cost: 1500,  grant: (c) => { c.hpPotion = (c.hpPotion || 0) + 20; } },
  { id: "ex_mp",     icon: "💙", name: "특급 마나 세트 (파란물약 ×15)",  cost: 1500,  grant: (c) => { c.mpPotion = (c.mpPotion || 0) + 15; } },
  { id: "ex_haste",  icon: "🧪", name: "특급 질주 비약 (초록물약 ×5)",   cost: 2200,  grant: (c) => { c.greenPotion = (c.greenPotion || 0) + 5; } },
  { id: "ex_wscroll",icon: "📜", name: "무기 마법서 ×1 (한정)",          cost: 12000, grant: (c) => { c.weaponScroll = (c.weaponScroll || 0) + 1; } },
  { id: "ex_ascroll",icon: "🛡️", name: "갑옷 마법서 ×1 (한정)",          cost: 10000, grant: (c) => { c.armorScroll = (c.armorScroll || 0) + 1; } }
]);

export function initMainStationEvent(ctx) {
  const {
    state, map, L, distMeters,
    calcStats, creditGp, queueGpDelta,
    updateHUD, saveLocal,
    showBanner, floatText, spawnBurst,
    isSoundOn, isIndoorActive, warpPlayerTo
  } = ctx;

  let testOverride = null; // { stationIdx, startMs, endMs, bucketKey }
  let activeBucketKey = null;
  let cargoHp = CARGO_MAX_HP;
  let cargoDestroyed = false;
  let eventGoldEarned = 0;
  let boughtItemIds = new Set();
  let lastAttackAt = 0;
  let modalStatusMsg = "";
  let modalStatusTone = "info";

  let trackLayers = [];
  let stationMarker = null;
  let trainHitMarker = null;
  let renderedStationId = null;
  let audioCtx = null;
  let lastModalActive = null;
  let lastModalStationId = null;
  let lastTickerStationId = null;

  function todayStr() {
    return new Date().toISOString().slice(0, 10);
  }

  function ensureAudio() {
    if (!isSoundOn?.()) return null;
    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        audioCtx = new AC();
      }
      if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
      return audioCtx;
    } catch (_) {
      return null;
    }
  }

  function playWhistle() {
    const ac = ensureAudio();
    if (!ac) return;
    try {
      const t = ac.currentTime;
      [329.6, 415.3, 493.9].forEach((freq, idx) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = idx === 0 ? "sawtooth" : "triangle";
        o.frequency.setValueAtTime(freq, t);
        o.frequency.exponentialRampToValueAtTime(freq * 0.96, t + 0.85);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.07, t + 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
        o.connect(g); g.connect(ac.destination);
        o.start(t); o.stop(t + 0.95);
      });
    } catch (_) {}
  }

  // 현재 활성 정차 상태 계산 (매시 :30 ~ :35 전 세계 동기화, 또는 관리자 테스트 정차)
  function getActiveEventState(now = Date.now()) {
    if (testOverride && now < testOverride.endMs) {
      const st = GLOBAL_MAIN_STATIONS[testOverride.stationIdx % GLOBAL_MAIN_STATIONS.length];
      const nextSt = GLOBAL_MAIN_STATIONS[(testOverride.stationIdx + 1) % GLOBAL_MAIN_STATIONS.length];
      return {
        active: true,
        isTest: true,
        station: st,
        nextStation: nextSt,
        startMs: testOverride.startMs,
        endMs: testOverride.endMs,
        remMs: Math.max(0, testOverride.endMs - now),
        bucketKey: testOverride.bucketKey
      };
    }
    testOverride = null;

    const d = new Date(now);
    const min = d.getUTCMinutes();
    const hourEpoch = Math.floor(now / 3600000);
    const stationIdx = hourEpoch % GLOBAL_MAIN_STATIONS.length;
    const hourStart = hourEpoch * 3600000;
    const stopStart = hourStart + 30 * 60 * 1000;
    const stopEnd = stopStart + STOP_DURATION_MS;

    if (now >= stopStart && now < stopEnd) {
      const st = GLOBAL_MAIN_STATIONS[stationIdx];
      const nextSt = GLOBAL_MAIN_STATIONS[(stationIdx + 1) % GLOBAL_MAIN_STATIONS.length];
      return {
        active: true,
        isTest: false,
        station: st,
        nextStation: nextSt,
        startMs: stopStart,
        endMs: stopEnd,
        remMs: Math.max(0, stopEnd - now),
        bucketKey: `ms_${hourEpoch}_${st.id}`
      };
    }

    // 다음 정차 예정 정보
    const nextStart = min < 30 ? stopStart : (stopStart + 3600000);
    const nextIdx = min < 30 ? stationIdx : ((stationIdx + 1) % GLOBAL_MAIN_STATIONS.length);
    return {
      active: false,
      station: GLOBAL_MAIN_STATIONS[nextIdx],
      nextStation: GLOBAL_MAIN_STATIONS[(nextIdx + 1) % GLOBAL_MAIN_STATIONS.length],
      nextStartMs: nextStart,
      remToNextMs: Math.max(0, nextStart - now)
    };
  }

  function syncBucketToPlayerState() {
    if (!state.player || !activeBucketKey) return;
    const extra = (state.player.stationEventState = state.player.stationEventState || {});
    extra.bucketKey = activeBucketKey;
    extra.cargoHp = cargoHp;
    extra.cargoDestroyed = cargoDestroyed;
    extra.eventGoldEarned = eventGoldEarned;
    extra.boughtIds = Array.from(boughtItemIds);
  }

  function resetBucketIfNeeded(ev) {
    if (!ev.active) return;
    if (activeBucketKey !== ev.bucketKey) {
      activeBucketKey = ev.bucketKey;
      const saved = state.player?.stationEventState;
      if (saved && saved.bucketKey === ev.bucketKey) {
        cargoHp = Number.isFinite(Number(saved.cargoHp)) ? Math.max(0, Math.min(CARGO_MAX_HP, Number(saved.cargoHp))) : CARGO_MAX_HP;
        cargoDestroyed = Boolean(saved.cargoDestroyed || cargoHp <= 0);
        eventGoldEarned = Math.max(0, Math.min(EVENT_GOLD_CAP, Number(saved.eventGoldEarned || 0)));
        boughtItemIds = new Set(Array.isArray(saved.boughtIds) ? saved.boughtIds : []);
      } else {
        cargoHp = CARGO_MAX_HP;
        cargoDestroyed = false;
        eventGoldEarned = 0;
        boughtItemIds = new Set();
        syncBucketToPlayerState();
      }
    }
  }

  // 역 기준 철로 위 오프셋(m) 좌표 계산
  function offsetPointFromStation(st, metersAlong) {
    const rad = ((st.headingDeg || 0) * Math.PI) / 180;
    const dLat = (Math.cos(rad) * metersAlong) / 111320;
    const dLng = (Math.sin(rad) * metersAlong) / (111320 * Math.cos((st.lat * Math.PI) / 180));
    return { lat: st.lat + dLat, lng: st.lng + dLng };
  }

  // 3D BR52 5량 특급열차 렌더러(model-3d-layer.js)에 좌표 공급
  function getMainStationTrainState() {
    if (isIndoorActive?.() || !Number.isFinite(state.pos?.lat)) return null;
    const now = Date.now();
    const ev = getActiveEventState(now);
    if (!ev.active) return null;
    const st = ev.station;
    if (distMeters(state.pos.lat, state.pos.lng, st.lat, st.lng) > 1600) return null;

    // 진입 10초(부드러운 감속 진입) · 정차(중간) · 출발 10초(부드러운 가속 출발)
    const elapsedSec = (now - ev.startMs) / 1000;
    const remSec = (ev.endMs - now) / 1000;
    let leadAlongM = 36; // 정차 시 기관차가 플랫폼 앞쪽에 멋지게 정지
    let stopped = true;
    if (elapsedSec < 10) {
      const t = Math.max(0, Math.min(1, elapsedSec / 10));
      const ease = 1 - Math.pow(1 - t, 3);
      leadAlongM = -110 + (36 - (-110)) * ease;
      stopped = t > 0.96;
    } else if (remSec < 10) {
      const t = Math.max(0, Math.min(1, (10 - remSec) / 10));
      const ease = t * t * t;
      leadAlongM = 36 + 150 * ease;
      stopped = false;
    }

    const offsetsM = [0, 26, 48, 70, 92];
    const cars = offsetsM.map((off, idx) => {
      const p = offsetPointFromStation(st, leadAlongM - off);
      const pAhead = offsetPointFromStation(st, leadAlongM - off + 4);
      return {
        idx,
        isLoco: idx === 0,
        lat: p.lat,
        lng: p.lng,
        aheadLat: pAhead.lat,
        aheadLng: pAhead.lng,
        angleDeg: (st.headingDeg || 0) - 90
      };
    });
    return { active: true, stopped, cars, isMainStation: true, leadAlongM };
  }

  function clearMapVisuals() {
    for (const l of trackLayers) { try { map.removeLayer(l); } catch (_) {} }
    trackLayers = [];
    if (stationMarker) { try { map.removeLayer(stationMarker); } catch (_) {} stationMarker = null; }
    if (trainHitMarker) { try { map.removeLayer(trainHitMarker); } catch (_) {} trainHitMarker = null; }
    renderedStationId = null;
  }

  function ensureStationMapVisuals(ev) {
    if (!ev.active || isIndoorActive?.() || !map) {
      clearMapVisuals();
      return;
    }
    const st = ev.station;
    const near = Number.isFinite(state.pos?.lat) && distMeters(state.pos.lat, state.pos.lng, st.lat, st.lng) < 2500;
    if (!near) {
      clearMapVisuals();
      return;
    }
    if (renderedStationId === st.id && stationMarker) return;

    clearMapVisuals();
    renderedStationId = st.id;

    // 3중 황금 철로 플랫폼 라인 (-140m ~ +140m)
    const pStart = offsetPointFromStation(st, -140);
    const pEnd = offsetPointFromStation(st, 140);
    const pts = [[pStart.lat, pStart.lng], [st.lat, st.lng], [pEnd.lat, pEnd.lng]];
    trackLayers.push(L.polyline(pts, { color: "#f59e0b", weight: 12, opacity: 0.36, interactive: false }).addTo(map));
    trackLayers.push(L.polyline(pts, { color: "#0f172a", weight: 7, opacity: 0.94, interactive: false }).addTo(map));
    trackLayers.push(L.polyline(pts, { color: "#fde047", weight: 3, opacity: 0.96, dashArray: "6 8", interactive: false }).addTo(map));

    // 메인역 플랫폼 배지
    const stIcon = L.divIcon({
      className: "",
      html: `
        <div style="display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;background:rgba(15,23,42,0.92);border:1.5px solid #facc15;color:#fef08a;font-size:12px;font-weight:800;white-space:nowrap;box-shadow:0 6px 20px rgba(0,0,0,0.55);cursor:pointer;">
          <span>🚂 ${st.flag} ${st.name} 메인 플랫폼</span>
          <span style="padding:2px 6px;border-radius:999px;background:#f59e0b;color:#0f172a;font-size:10px;">클릭</span>
        </div>
      `,
      iconSize: [210, 34],
      iconAnchor: [105, 44]
    });
    stationMarker = L.marker([st.lat, st.lng], { icon: stIcon, zIndexOffset: 910 }).addTo(map);
    stationMarker.on("click", (e) => {
      try { L.DomEvent.stopPropagation(e); } catch (_) {}
      openStationModal();
    });

    // 열차 클릭 히트박스 (객차 중앙)
    const pMid = offsetPointFromStation(st, -12);
    const hitIcon = L.divIcon({
      className: "",
      html: `<div style="width:96px;height:64px;border-radius:16px;background:rgba(250,204,21,0.08);border:1.5px dashed rgba(250,204,21,0.55);cursor:pointer;" title="황금 특급열차 상호작용"></div>`,
      iconSize: [96, 64],
      iconAnchor: [48, 32]
    });
    trainHitMarker = L.marker([pMid.lat, pMid.lng], { icon: hitIcon, zIndexOffset: 905 }).addTo(map);
    trainHitMarker.on("click", (e) => {
      try { L.DomEvent.stopPropagation(e); } catch (_) {}
      openStationModal();
    });
  }

  // 상단 공지 티커 배너 (#mainStationTickerBar — top-ticker-rotator.js 자동 순환!)
  function ensureTickerBar() {
    let bar = document.getElementById("mainStationTickerBar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "mainStationTickerBar";
      bar.style.cssText = `
        position: fixed; left: 50%; transform: translateX(-50%);
        top: calc(54px + env(safe-area-inset-top)); z-index: 955;
        display: none; align-items: center; gap: 10px;
        padding: 7px 14px; border-radius: 999px;
        background: linear-gradient(135deg, rgba(120,53,15,0.94), rgba(30,41,59,0.95));
        border: 1.5px solid #facc15; color: #fef9c3;
        font-size: 12px; font-weight: 800; white-space: nowrap;
        box-shadow: 0 8px 24px rgba(0,0,0,0.55); max-width: calc(100vw - 24px);
      `;
      document.body.appendChild(bar);
    }
    return bar;
  }

  function setModalStatus(msg, tone = "info") {
    modalStatusMsg = msg || "";
    modalStatusTone = tone;
  }

  function warpToStation(st, msgPrefix = "🚂") {
    if (!st) return;
    if (isIndoorActive?.()) {
      showBanner("던전 내부에서는 메인역으로 이동할 수 없습니다. 먼저 던전에서 퇴장해 주세요.", 2600);
      return;
    }
    if (!state.player?.created) return;
    const arrival = offsetPointFromStation(st, 0);
    // 플랫폼 바로 옆(16m 측면) 안전 위치로 워프
    const sideRad = (((st.headingDeg || 0) + 90) * Math.PI) / 180;
    const pLat = arrival.lat + (Math.cos(sideRad) * 18) / 111320;
    const pLng = arrival.lng + (Math.sin(sideRad) * 18) / (111320 * Math.cos((arrival.lat * Math.PI) / 180));
    warpPlayerTo?.(pLat, pLng, `${msgPrefix} ${st.flag} ${st.name} 메인 플랫폼에 도착했습니다!`);
    ensureStationMapVisuals(getActiveEventState());
    playWhistle();
  }

  function attackCargo() {
    const now = Date.now();
    const ev = getActiveEventState(now);
    if (!state.player?.created) return;
    if (isIndoorActive?.()) {
      setModalStatus("던전 내부에서는 특급열차를 공격할 수 없습니다.", "warn");
      renderModalContent();
      return showBanner("던전 내부에서는 특급열차를 공격할 수 없습니다.", 2200);
    }
    if (state.isDead) {
      setModalStatus("부활 후 황금 화물칸을 공격할 수 있습니다.", "warn");
      renderModalContent();
      return showBanner("부활 후 황금 화물칸을 공격할 수 있습니다.", 2200);
    }
    if (!ev.active) {
      setModalStatus("현재 정차 중인 특급열차가 없습니다.", "warn");
      renderModalContent();
      return showBanner("현재 정차 중인 특급열차가 없습니다.", 2200);
    }
    resetBucketIfNeeded(ev);
    if (cargoDestroyed) {
      setModalStatus("🏆 이미 황금 화물칸을 완파했습니다! 객차 상점이나 무료 탑승을 이용해 보세요.", "ok");
      renderModalContent();
      return showBanner("🏆 이미 황금 화물칸을 완파했습니다! 객차 상점이나 무료 탑승을 이용해 보세요.", 2600);
    }
    if (now - lastAttackAt < 1100) return;

    const d = distMeters(state.pos.lat, state.pos.lng, ev.station.lat, ev.station.lng);
    if (d > 140) {
      warpToStation(ev.station, "⚡");
    }
    lastAttackAt = now;

    const st = calcStats();
    const dmg = Math.max(800, Math.round(st.atk * (1.1 + Math.random() * 0.3)));
    cargoHp = Math.max(0, cargoHp - dmg);

    const remGoldCap = Math.max(0, EVENT_GOLD_CAP - eventGoldEarned);
    const goldGain = Math.min(remGoldCap, Math.max(200, Math.min(800, Math.round(dmg * 0.08 + 200))));
    if (goldGain > 0) {
      eventGoldEarned += goldGain;
      if (creditGp) creditGp(goldGain, "main_station_cargo", "메인역 황금 화물칸 타격");
      else state.gpBalance = (state.gpBalance || 0) + goldGain;
    }

    spawnBurst?.(ev.station.lat, ev.station.lng, "#facc15", 75);
    floatText?.(ev.station.lat, ev.station.lng, `🚂 -${dmg.toLocaleString()}${goldGain > 0 ? ` · +${goldGain}G` : ""}`, "#fde047");
    setModalStatus(`⚔️ -${dmg.toLocaleString()} 피해!${goldGain > 0 ? ` +${goldGain.toLocaleString()}G 획득` : " (이번 정차 골드 상한 도달)"}`, "ok");

    if (cargoHp <= 0) {
      cargoDestroyed = true;
      const bonusGold = 15000;
      if (creditGp) creditGp(bonusGold, "main_station_clear", "메인역 황금 화물칸 완파");
      else state.gpBalance = (state.gpBalance || 0) + bonusGold;

      // 희귀 자원 정책 6.1 준수: 일 최대 3💎 상한 적용
      const today = todayStr();
      const extra = (state.player.stationEventState = state.player.stationEventState || {});
      if (extra.day !== today) { extra.day = today; extra.stones = 0; }
      const stoneGain = Math.max(0, Math.min(3, DAILY_STATION_STONE_CAP - (extra.stones || 0)));
      if (stoneGain > 0) {
        extra.stones = (extra.stones || 0) + stoneGain;
        state.player.consumables = state.player.consumables || {};
        state.player.consumables.magicStone = (state.player.consumables.magicStone || 0) + stoneGain;
      }
      spawnBurst?.(ev.station.lat, ev.station.lng, "#38bdf8", 140);
      const clearMsg = `🏆 황금 화물칸 완파! +${bonusGold.toLocaleString()}G${stoneGain > 0 ? ` · 💎 마정석 +${stoneGain}` : ""}`;
      setModalStatus(clearMsg, "ok");
      showBanner(clearMsg, 5500, "ok");
    }

    syncBucketToPlayerState();
    saveLocal?.();
    updateHUD?.();
    renderModalContent();
  }

  function buyExpressItem(itemId) {
    if (!state.player?.created) return;
    const ev = getActiveEventState();
    if (!ev.active) return;
    resetBucketIfNeeded(ev);
    if (boughtItemIds.has(itemId)) {
      setModalStatus("이미 이번 정차에서 구매한 한정 상품입니다.", "warn");
      renderModalContent();
      return showBanner("이미 이번 정차에서 구매한 한정 상품입니다.", 2200);
    }
    const item = EXPRESS_SHOP_ITEMS.find((x) => x.id === itemId);
    if (!item) return;
    const curGold = Math.floor(Number(state.gpBalance || 0));
    if (curGold < item.cost) {
      const errMsg = `골드가 부족합니다! (필요: ${item.cost.toLocaleString()}G · 보유: ${curGold.toLocaleString()}G)`;
      setModalStatus(errMsg, "warn");
      renderModalContent();
      return showBanner(errMsg, 2400);
    }
    state.gpBalance = Math.max(0, Number(state.gpBalance || 0) - item.cost);
    queueGpDelta?.(-item.cost, "main_station_shop", item.name);
    state.player.consumables = state.player.consumables || {};
    item.grant(state.player.consumables);
    boughtItemIds.add(itemId);
    syncBucketToPlayerState();
    saveLocal?.();
    updateHUD?.();
    const okMsg = `🧳 ${item.name} 구매 완료! (-${item.cost.toLocaleString()}G)`;
    setModalStatus(okMsg, "ok");
    showBanner(okMsg, 2600, "ok");
    renderModalContent();
  }

  function startAdminTestStop() {
    const now = Date.now();
    // 현재 위치에서 가장 가까운 메인역(또는 하노이역)으로 즉시 5분 테스트 정차 시작
    let bestIdx = 1;
    if (Number.isFinite(state.pos?.lat)) {
      let bestD = Infinity;
      GLOBAL_MAIN_STATIONS.forEach((s, i) => {
        const d = distMeters(state.pos.lat, state.pos.lng, s.lat, s.lng);
        if (d < bestD) { bestD = d; bestIdx = i; }
      });
    }
    testOverride = {
      stationIdx: bestIdx,
      startMs: now,
      endMs: now + STOP_DURATION_MS,
      bucketKey: `ms_test_${now}`
    };
    const ev = getActiveEventState(now);
    resetBucketIfNeeded(ev);
    showBanner(`🚂 [관리자 테스트] ${ev.station.flag} ${ev.station.name}에 3D BR52 5량 황금 특급열차가 5분간 정차합니다!`, 4500, "ok");
    warpToStation(ev.station, "🚂");
    updateTicker(now);
    renderModalContent();
  }

  // ---------- 모달 UI (모바일 안전 규격: 46px 버튼, 배경 터치 닫기) ----------
  function ensureModal() {
    let wrap = document.getElementById("mainStationModal");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "mainStationModal";
      wrap.style.cssText = `
        position: fixed; inset: 0; z-index: 2600; display: none;
        align-items: center; justify-content: center; padding: 14px;
        background: rgba(2, 6, 23, 0.74); backdrop-filter: blur(5px);
      `;
      wrap.innerHTML = `
        <div id="mainStationModalCard" style="width:min(440px,100%);max-height:76dvh;overflow-y:auto;border-radius:18px;background:linear-gradient(160deg,#0f172a,#1e1b4b);border:1.5px solid #facc15;box-shadow:0 20px 50px rgba(0,0,0,0.7);padding:16px;color:#f8fafc;">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
            <div style="font-size:15px;font-weight:900;color:#fde047;">🚂 메인역 황금 특급열차</div>
            <button type="button" id="msCloseBtn" style="min-width:36px;min-height:36px;border-radius:10px;border:1px solid rgba(148,163,184,0.4);background:rgba(15,23,42,0.8);color:#e2e8f0;font-weight:800;cursor:pointer;">✕</button>
          </div>
          <div id="mainStationModalBody"></div>
        </div>
      `;
      wrap.addEventListener("click", (e) => {
        if (e.target === wrap) closeStationModal();
      });
      wrap.querySelector("#msCloseBtn").onclick = closeStationModal;
      document.body.appendChild(wrap);
    }
    return wrap;
  }

  function renderModalContent() {
    const body = document.getElementById("mainStationModalBody");
    if (!body) return;
    const now = Date.now();
    const ev = getActiveEventState(now);
    lastModalActive = Boolean(ev.active);
    lastModalStationId = ev.station?.id || null;

    if (!ev.active) {
      const remSec = Math.ceil(ev.remToNextMs / 1000);
      const mm = String(Math.floor(remSec / 60)).padStart(2, "0");
      const ss = String(remSec % 60).padStart(2, "0");
      body.innerHTML = `
        <div style="padding:12px;border-radius:12px;background:rgba(15,23,42,0.75);border:1px solid rgba(250,204,21,0.35);margin-bottom:12px;">
          <div style="font-size:13px;font-weight:800;color:#fef08a;margin-bottom:4px;">⏳ 다음 정차 예정: ${ev.station.flag} ${ev.station.name}</div>
          <div style="font-size:12px;color:#cbd5e1;">매시 <b>30분~35분 (5분간)</b> 3D BR52 5량 황금 특급열차가 정차합니다.</div>
          <div id="msModalWaitTimer" style="margin-top:8px;font-size:18px;font-weight:900;color:#38bdf8;">남은 시간 ${mm}:${ss}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button type="button" id="msPreWarpBtn" style="min-height:46px;border-radius:12px;border:1px solid #38bdf8;background:rgba(56,189,248,0.2);color:#e0f2fe;font-weight:800;cursor:pointer;">
            📍 ${ev.station.flag} ${ev.station.name} 미리 이동하기
          </button>
          ${state.isAdmin ? `<button type="button" id="msAdminTestBtn" style="min-height:46px;border-radius:12px;border:1px solid #facc15;background:linear-gradient(135deg,#d97706,#f59e0b);color:#0f172a;font-weight:900;cursor:pointer;">🧪 [관리자] 지금 즉시 메인역 정차 테스트 (5분)</button>` : ""}
        </div>
      `;
      body.querySelector("#msPreWarpBtn").onclick = () => { warpToStation(ev.station, "📍"); closeStationModal(); };
      const admBtn = body.querySelector("#msAdminTestBtn");
      if (admBtn) admBtn.onclick = startAdminTestStop;
      return;
    }

    resetBucketIfNeeded(ev);

    const remSec = Math.ceil(ev.remMs / 1000);
    const mm = String(Math.floor(remSec / 60)).padStart(2, "0");
    const ss = String(remSec % 60).padStart(2, "0");
    const hpPct = Math.max(0, Math.min(100, (cargoHp / CARGO_MAX_HP) * 100)).toFixed(1);
    const myGold = Math.floor(Number(state.gpBalance || 0));
    const statusHtml = modalStatusMsg
      ? `<div id="msModalStatus" style="padding:8px 10px;border-radius:10px;margin-bottom:10px;font-size:12px;font-weight:800;border:1px solid ${modalStatusTone === "warn" ? "rgba(248,113,113,0.6)" : "rgba(52,211,153,0.6)"};background:${modalStatusTone === "warn" ? "rgba(127,29,29,0.45)" : "rgba(6,78,59,0.45)"};color:${modalStatusTone === "warn" ? "#fecaca" : "#a7f3d0"};">${modalStatusMsg}</div>`
      : "";

    body.innerHTML = `
      <div style="padding:11px 12px;border-radius:12px;background:rgba(120,53,15,0.32);border:1px solid rgba(250,204,21,0.55);margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:900;color:#fef08a;">
          <span>${ev.station.flag} ${ev.station.name} 정차 중</span>
          <span id="msModalTimer" style="color:#38bdf8;">남은 ${mm}:${ss}</span>
        </div>
        <div style="font-size:11.5px;color:#e2e8f0;margin-top:4px;">3D BR52 증기기관차 + 낭만 객차 4량 · 특산: ${ev.station.specialty}</div>
      </div>
      ${statusHtml}

      <!-- 1. 황금 화물칸 합동 공략 -->
      <div style="padding:10px 12px;border-radius:12px;background:rgba(15,23,42,0.78);border:1px solid rgba(248,113,113,0.4);margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800;color:#fca5a5;margin-bottom:6px;">
          <span>⚔️ 황금 화물칸 공략</span>
          <span>HP ${hpPct}% · 획득 ${eventGoldEarned.toLocaleString()}/${EVENT_GOLD_CAP.toLocaleString()}G</span>
        </div>
        <div style="height:8px;border-radius:999px;background:#1e293b;overflow:hidden;margin-bottom:8px;">
          <div style="width:${hpPct}%;height:100%;background:linear-gradient(90deg,#ef4444,#f59e0b);"></div>
        </div>
        <button type="button" id="msAttackCargoBtn" ${cargoDestroyed ? "disabled" : ""} style="width:100%;min-height:46px;border-radius:12px;border:1px solid #f59e0b;background:${cargoDestroyed ? "#334155" : "linear-gradient(135deg,#dc2626,#ea580c)"};color:#fff;font-weight:900;cursor:pointer;">
          ${cargoDestroyed ? "🏆 황금 화물칸 완파 완료!" : "⚔️ 황금 화물칸 공격 (타격마다 골드 드랍!)"}
        </button>
      </div>

      <!-- 2. 특급 객차 한정 상점 -->
      <div style="padding:10px 12px;border-radius:12px;background:rgba(15,23,42,0.78);border:1px solid rgba(56,189,248,0.35);margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:800;color:#7dd3fc;margin-bottom:6px;">
          <span>🧳 특급 객차 한정 상인 (정차당 1회)</span>
          <span style="color:#fde047;">보유 ${myGold.toLocaleString()}G</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          ${EXPRESS_SHOP_ITEMS.map((it) => {
            const done = boughtItemIds.has(it.id);
            return `
              <button type="button" class="ms-shop-btn" data-id="${it.id}" ${done ? "disabled" : ""} style="display:flex;justify-content:space-between;align-items:center;min-height:44px;padding:0 12px;border-radius:10px;border:1px solid ${done ? "#334155" : "rgba(56,189,248,0.45)"};background:${done ? "rgba(30,41,59,0.5)" : "rgba(30,41,59,0.88)"};color:${done ? "#64748b" : "#f8fafc"};font-size:12px;font-weight:700;cursor:pointer;">
                <span>${it.icon} ${it.name}</span>
                <span style="color:${done ? "#64748b" : "#fde047"};">${done ? "구매완료" : `${it.cost.toLocaleString()}G`}</span>
              </button>
            `;
          }).join("")}
        </div>
      </div>

      <!-- 3. 대륙 횡단 무료 특급 탑승 -->
      <button type="button" id="msBoardNextBtn" style="width:100%;min-height:48px;border-radius:12px;border:1.5px solid #a855f7;background:linear-gradient(135deg,#6d28d9,#9333ea);color:#fff;font-size:13px;font-weight:900;cursor:pointer;">
        🎫 무료 특급 탑승 → ${ev.nextStation.flag} ${ev.nextStation.name} 대륙 횡단!
      </button>
    `;

    const atkBtn = body.querySelector("#msAttackCargoBtn");
    if (atkBtn) atkBtn.onclick = attackCargo;
    body.querySelectorAll(".ms-shop-btn").forEach((b) => {
      b.onclick = () => buyExpressItem(b.dataset.id);
    });
    const boardBtn = body.querySelector("#msBoardNextBtn");
    if (boardBtn) {
      boardBtn.onclick = () => {
        warpToStation(ev.nextStation, "🎫 특급열차 탑승 완료!");
        closeStationModal();
      };
    }
  }

  function openStationModal() {
    modalStatusMsg = "";
    const wrap = ensureModal();
    wrap.style.display = "flex";
    renderModalContent();
  }

  function closeStationModal() {
    const wrap = document.getElementById("mainStationModal");
    if (wrap) wrap.style.display = "none";
  }

  let lastTickerSec = -1;
  function updateTicker(now = Date.now()) {
    const bar = ensureTickerBar();
    const ev = getActiveEventState(now);
    if (isIndoorActive?.() || !ev.active) {
      bar.style.display = "none";
      lastTickerSec = -1;
      lastTickerStationId = null;
      return;
    }
    const sec = Math.max(0, Math.floor(ev.remMs / 1000));
    const mm = String(Math.floor(sec / 60)).padStart(2, "0");
    const ss = String(sec % 60).padStart(2, "0");
    bar.style.display = "inline-flex";

    // 버튼 클릭 유실 방지: 역이 바뀌거나 최초 생성 시에만 DOM을 구성하고 매초 타이머 텍스트만 갱신
    if (lastTickerStationId !== ev.station.id || !bar.querySelector("#msTickerTimer")) {
      lastTickerStationId = ev.station.id;
      bar.innerHTML = `
        <span>🚂 <b>${ev.station.flag} ${ev.station.name}</b> 특급열차 정차 중 (<span id="msTickerTimer">${mm}:${ss}</span>)</span>
        <button type="button" id="msTickerWarpBtn" style="padding:4px 10px;border-radius:999px;border:none;background:#facc15;color:#0f172a;font-size:11px;font-weight:900;cursor:pointer;">⚡ 역 워프</button>
        <button type="button" id="msTickerInfoBtn" style="padding:4px 9px;border-radius:999px;border:1px solid #fde047;background:rgba(15,23,42,0.75);color:#fef08a;font-size:11px;font-weight:800;cursor:pointer;">🎫 열차 메뉴</button>
      `;
      const stForBtn = ev.station;
      bar.querySelector("#msTickerWarpBtn").onclick = () => warpToStation(stForBtn, "🚂");
      bar.querySelector("#msTickerInfoBtn").onclick = openStationModal;
      lastTickerSec = sec;
      return;
    }

    if (sec === lastTickerSec) return;
    lastTickerSec = sec;
    const timerEl = bar.querySelector("#msTickerTimer");
    if (timerEl) timerEl.textContent = `${mm}:${ss}`;
  }

  function isNearMainStation(lat, lng) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
    const ev = getActiveEventState();
    // 현재 정차역 + 다음 대륙 횡단 도착역 모두 자유 이동 허용 (무료 특급 탑승 후 고립 방지)
    if (ev.station && distMeters(lat, lng, ev.station.lat, ev.station.lng) <= 220) return true;
    if (ev.nextStation && distMeters(lat, lng, ev.nextStation.lat, ev.nextStation.lng) <= 220) return true;
    return false;
  }

  function tick() {
    const now = Date.now();
    const ev = getActiveEventState(now);
    if (ev.active) {
      resetBucketIfNeeded(ev);
    }
    updateTicker(now);
    ensureStationMapVisuals(ev);

    // 진입/출발 중 열차 히트박스도 객차 중앙으로 동기화
    if (ev.active && trainHitMarker) {
      const trState = getMainStationTrainState();
      if (trState && Number.isFinite(trState.leadAlongM)) {
        const pMid = offsetPointFromStation(ev.station, trState.leadAlongM - 48);
        trainHitMarker.setLatLng([pMid.lat, pMid.lng]);
      }
    }

    const wrap = document.getElementById("mainStationModal");
    if (wrap && wrap.style.display === "flex") {
      if (lastModalActive !== Boolean(ev.active) || lastModalStationId !== (ev.station?.id || null)) {
        renderModalContent();
      } else if (ev.active) {
        const timerEl = document.getElementById("msModalTimer");
        if (timerEl) {
          const remSec = Math.ceil(ev.remMs / 1000);
          const mm = String(Math.floor(remSec / 60)).padStart(2, "0");
          const ss = String(remSec % 60).padStart(2, "0");
          const txt = `남은 ${mm}:${ss}`;
          if (timerEl.textContent !== txt) timerEl.textContent = txt;
        }
      } else {
        const waitEl = document.getElementById("msModalWaitTimer");
        if (waitEl) {
          const remSec = Math.ceil(ev.remToNextMs / 1000);
          const mm = String(Math.floor(remSec / 60)).padStart(2, "0");
          const ss = String(remSec % 60).padStart(2, "0");
          const txt = `남은 시간 ${mm}:${ss}`;
          if (waitEl.textContent !== txt) waitEl.textContent = txt;
        }
      }
    }
  }

  // 전역 브릿지 (3D 레이어 & 이동 자유 허용 & 관리자 테스트)
  window.__mwGetMainStationTrainState = getMainStationTrainState;
  window.__mwIsNearMainStation = isNearMainStation;
  window.__mwOpenMainStationModal = openStationModal;
  window.__mwTriggerStationEventTest = startAdminTestStop;

  return {
    tick,
    openStationModal,
    startAdminTestStop,
    getActiveEventState,
    getMainStationTrainState,
    isNearMainStation
  };
}
