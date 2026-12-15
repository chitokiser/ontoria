// ============================================================
// 🏆 글로벌 해상 돌발 이벤트: 황금 유령선 & 심연의 대왕 크라켄 (Ocean Events · v0.452)
import { OCEAN_BALANCE, grantOceanMagicStonesCapped, getDynamicOceanTierStats } from "./ocean-balance.js?v=0.502";

const CYCLE_MS = OCEAN_BALANCE.EVENT_CYCLE_MS;   // 60분 주기
const ACTIVE_MS = OCEAN_BALANCE.EVENT_ACTIVE_MS; // 20분 출현, 40분 휴식

const EVENT_TEMPLATES = [
  {
    id: "ghost_ship",
    icon: "👻",
    name: "황금 유령선",
    subtitle: "전설의 보물 유령 함선",
    color: "#facc15",
    tierOffset: 1, // 최고 필드 티어 +1 (현재 T13급 · 티어 확장 시 자동 업그레이드)
    hpMult: 1.40,
    atkMult: 1.25,
    defMult: 1.25,
    rangeM: 160,
    rewardGold: OCEAN_BALANCE.EVENT_REWARDS.ghost_ship.gold,
    rewardStones: OCEAN_BALANCE.EVENT_REWARDS.ghost_ship.stones,
    rewardMats: OCEAN_BALANCE.EVENT_REWARDS.ghost_ship.mats
  },
  {
    id: "kraken_lord",
    icon: "🦕",
    name: "심연의 대왕 피스토사우루스",
    subtitle: "심해 고대 수룡 월드 보스",
    color: "#c084fc",
    tierOffset: 2, // 최고 필드 티어 +2 (현재 T14급 · 티어 확장 시 자동 업그레이드)
    hpMult: 1.80,
    atkMult: 1.38,
    defMult: 1.38,
    rangeM: 150,
    rewardGold: OCEAN_BALANCE.EVENT_REWARDS.kraken_lord.gold,
    rewardStones: OCEAN_BALANCE.EVENT_REWARDS.kraken_lord.stones,
    rewardMats: OCEAN_BALANCE.EVENT_REWARDS.kraken_lord.mats
  }
];

function bearingLabel8(lat1, lng1, lat2, lng2) {
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const dLat = lat2 - lat1;
  const dLng = (lng2 - lng1) * Math.cos(((lat1 + lat2) * 0.5 * Math.PI) / 180);
  const deg = (((Math.atan2(dLng, dLat) * 180) / Math.PI) % 360 + 360) % 360;
  return dirs[Math.round(deg / 45) % 8];
}

function fmtMmSs(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function initOceanEvents(ctx) {
  const {
    state, map, L, MONSTER_TEMPLATES,
    distMeters, ensureOceanState, calcShipStats,
    oceanVoyageApi, oceanNavApi, isMap3dWaterAt, calcPlayerStats,
    creditGp, updateHUD, saveLocal, syncProfileToSupabase,
    showBanner, floatText, spawnBurst, SFX
  } = ctx;

  let activeBoss = null; // { bucket, tpl, lat, lng, hp, maxHp, endsAt, lastAtkAt, marker }
  let tickerEl = null;
  let lastTickerAt = 0;
  let lastCannonHitAt = 0;

  function ensureTickerDom() {
    if (tickerEl) return tickerEl;
    tickerEl = document.createElement("div");
    tickerEl.id = "oceanEventTickerBar";
    tickerEl.style.cssText = `
      position:fixed;top:calc(52px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);
      z-index:995;display:none;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center;
      padding:6px 12px;border-radius:999px;
      background:linear-gradient(90deg,rgba(88,28,135,0.94),rgba(180,83,9,0.94));
      border:1.5px solid #fde047;box-shadow:0 6px 22px rgba(0,0,0,0.65);
      color:#fef9c3;font-size:11.5px;font-weight:800;max-width:92vw;
    `;
    document.body.appendChild(tickerEl);
    return tickerEl;
  }

  function clearBossMarker() {
    if (activeBoss?.marker) {
      try { map.removeLayer(activeBoss.marker); } catch (_) {}
      activeBoss.marker = null;
    }
    activeBoss = null;
    if (tickerEl) tickerEl.style.display = "none";
  }

  function pickOceanBossCoords(anchorLat, anchorLng, bucket) {
    const secLat = Math.floor(anchorLat * 4);
    const secLng = Math.floor(anchorLng * 4);
    const seed = Math.abs((bucket * 2654435761) ^ (secLat * 73856093) ^ (secLng * 19349663)) || 42;
    const rand = (k) => {
      const x = Math.sin(seed + k * 77.3) * 10000;
      return x - Math.floor(x);
    };
    // 5km ~ 16km 반경 내 실제 바다 수면 픽셀 우선 탐색
    for (let attempt = 0; attempt < 18; attempt++) {
      const ang = rand(attempt * 2 + 1) * Math.PI * 2;
      const distDeg = 0.045 + rand(attempt * 2 + 2) * 0.095;
      const lat = anchorLat + Math.sin(ang) * distDeg;
      const lng = anchorLng + Math.cos(ang) * distDeg;
      if (typeof isMap3dWaterAt !== "function" || isMap3dWaterAt(lat, lng) !== false) {
        return { lat, lng };
      }
    }
    return { lat: anchorLat + 0.055, lng: anchorLng + 0.055 };
  }

  function spawnBossForBucket(bucket, endsAt) {
    clearBossMarker();
    const tpl = EVENT_TEMPLATES[bucket % EVENT_TEMPLATES.length];
    const dyn = getDynamicOceanTierStats(MONSTER_TEMPLATES, tpl.tierOffset, {
      hpMult: tpl.hpMult, atkMult: tpl.atkMult, defMult: tpl.defMult
    });
    const anchorLat = Number.isFinite(state.pos?.lat) ? state.pos.lat : 33.45;
    const anchorLng = Number.isFinite(state.pos?.lng) ? state.pos.lng : 126.95;
    const pt = pickOceanBossCoords(anchorLat, anchorLng, bucket);

    const boss = {
      bucket,
      tpl: { ...tpl, tier: dyn.tier, maxHp: dyn.hp, atk: dyn.atk, def: dyn.def },
      lat: pt.lat,
      lng: pt.lng,
      hp: dyn.hp,
      maxHp: dyn.hp,
      endsAt,
      lastAtkAt: 0,
      marker: null
    };

    const html = `
      <div class="wm-marker" style="cursor:pointer;">
        <div class="wm-hp-bar" style="width:74px;height:6px;border-color:${tpl.color};">
          <div class="wm-hp-fill" id="oevBossHpFill" style="width:100%;background:linear-gradient(90deg,#ef4444,${tpl.color});"></div>
        </div>
        <div class="${tpl.id === "ghost_ship" ? "ov-pirate-2d-img" : tpl.id === "kraken_lord" ? "ov-kraken-2d-img" : ""}" style="font-size:44px;line-height:1;opacity:${(tpl.id === "ghost_ship" && window.__mwIsPirate3dActive?.()) || (tpl.id === "kraken_lord" && window.__mwIsKraken3dActive?.()) ? "0" : "1"};filter:drop-shadow(0 0 16px ${tpl.color});">${tpl.icon}</div>
        <div class="wm-name-plate boss" style="border-color:${tpl.color};color:#fef08a;font-size:10.5px;">
          🏆 T${dyn.tier} ${tpl.name} (이벤트 보스)
        </div>
      </div>
    `;
    boss.marker = L.marker([boss.lat, boss.lng], {
      icon: L.divIcon({ className: "", html, iconSize: [148, 86], iconAnchor: [74, 54] }),
      zIndexOffset: 790
    }).addTo(map);

    boss.marker.on("click", (ev) => {
      L.DomEvent.stopPropagation(ev);
      if (!oceanVoyageApi?.isSailing?.()) {
        return showBanner?.("⛵ 범선에 승선해 바다로 출항해야 해상 돌발 보스를 공격할 수 있습니다!", 3200);
      }
      const os = ensureOceanState(state.player);
      const pStats = typeof calcPlayerStats === "function" ? calcPlayerStats() : null;
      const st = calcShipStats(os.shipLevel, pStats, os);
      const d = distMeters(state.pos.lat, state.pos.lng, boss.lat, boss.lng);
      if (d > st.rangeM + 60) {
        oceanNavApi?.setWaypoint?.({ name: boss.tpl.name, icon: boss.tpl.icon, lat: boss.lat, lng: boss.lng, kind: "sea_event" });
        state.pos.targetLat = boss.lat;
        state.pos.targetLng = boss.lng;
        showBanner?.(`🏆 [${boss.tpl.name}]까지 ${(d / 1000).toFixed(2)}km! 사거리(${st.rangeM + 60}m) 안으로 접근해 포격하세요!`, 3600);
        return;
      }
      attackEventBoss(1.0);
    });

    activeBoss = boss;
    showBanner?.(`🏆 [글로벌 해상 돌발 이벤트] ${tpl.icon} ${tpl.name} 출현! 요트 레이더 핑을 따라 추적·격침하세요!`, 6200, "ok");
  }

  function updateBossHpVisual() {
    if (!activeBoss?.marker) return;
    const el = activeBoss.marker.getElement?.();
    const fill = el?.querySelector?.("#oevBossHpFill");
    if (fill) {
      const pct = Math.max(0, Math.min(100, Math.round((activeBoss.hp / activeBoss.maxHp) * 100)));
      fill.style.width = `${pct}%`;
    }
  }

  function defeatEventBoss() {
    if (!activeBoss) return;
    const b = activeBoss;
    const os = ensureOceanState(state.player);
    if (os) os.clearedSeaEventBucket = b.bucket;

    creditGp?.(b.tpl.rewardGold, "myworld_sea_event_boss", `해상 돌발 보스 격침 (${b.tpl.name})`);
    const evCfg = OCEAN_BALANCE.EVENT_REWARDS?.[b.tpl.id];
    const rollStones = (evCfg?.stoneChance == null || Math.random() < evCfg.stoneChance) ? b.tpl.rewardStones : 0;
    const stRes = rollStones > 0 ? grantOceanMagicStonesCapped(state.player, rollStones) : { granted: 0, capped: false, dailyTotal: 0, dailyCap: OCEAN_BALANCE.DAILY_OCEAN_STONE_CAP };
    if (os?.materials) {
      for (const [k, v] of Object.entries(b.tpl.rewardMats || {})) {
        os.materials[k] = (os.materials[k] || 0) + v;
      }
    }

    SFX?.conquer?.();
    SFX?.enchantOk?.();
    spawnBurst?.(b.lat, b.lng, b.tpl.color, 180);
    floatText?.(b.lat, b.lng, `🏆 +${b.tpl.rewardGold.toLocaleString()}G${stRes.granted > 0 ? ` · 💎+${stRes.granted}` : ""}`, "#fde047");
    showBanner?.(
      `🎆 [해상 돌발 보스 격침!] ${b.tpl.icon} ${b.tpl.name} 토벌 성공! 🪙+${b.tpl.rewardGold.toLocaleString()}G${stRes.granted > 0 ? ` · 💎+${stRes.granted}` : ""} · 해양 희귀 재료 획득!${stRes.capped ? ` (오늘 해양 마정석 한도 ${stRes.dailyTotal}/${stRes.dailyCap})` : ""}`,
      7500,
      "ok"
    );

    clearBossMarker();
    updateHUD?.();
    saveLocal?.();
    syncProfileToSupabase?.();
  }

  function attackEventBoss(mult = 1.0, skillName = "") {
    if (!activeBoss || !oceanVoyageApi?.isSailing?.()) return false;
    const now = Date.now();
    if (!skillName && now - lastCannonHitAt < 950) return false;
    const os = ensureOceanState(state.player);
    const pStats = typeof calcPlayerStats === "function" ? calcPlayerStats() : null;
    const st = calcShipStats(os.shipLevel, pStats, os);
    const d = distMeters(state.pos.lat, state.pos.lng, activeBoss.lat, activeBoss.lng);
    if (d > st.rangeM + 60) return false;

    if (!skillName) lastCannonHitAt = now;
    const isCrit = Math.random() < 0.25;
    const rawDmg = Math.max(120, Math.round((st.atk * mult - activeBoss.tpl.def * 0.35) * (isCrit ? 1.55 : 1.0) * (0.92 + Math.random() * 0.16)));
    activeBoss.hp = Math.max(0, activeBoss.hp - rawDmg);
    window.__mwTrigger3dCannonFire?.(state.pos.lat, state.pos.lng, activeBoss.lat, activeBoss.lng, isCrit ? "#fde047" : "#fb923c", "me");
    floatText?.(activeBoss.lat, activeBoss.lng, `${skillName ? `${skillName} ` : ""}${isCrit ? "CRIT! " : ""}-${rawDmg.toLocaleString()}`, isCrit ? "#fde047" : "#fb923c");
    updateBossHpVisual();

    if (activeBoss.hp <= 0) {
      defeatEventBoss();
    }
    return true;
  }

  function renderTicker(now) {
    ensureTickerDom();
    if (!activeBoss || !oceanVoyageApi?.isSailing?.()) {
      tickerEl.style.display = "none";
      return;
    }
    const remMs = Math.max(0, activeBoss.endsAt - now);
    const dM = distMeters(state.pos.lat, state.pos.lng, activeBoss.lat, activeBoss.lng);
    const dir = bearingLabel8(state.pos.lat, state.pos.lng, activeBoss.lat, activeBoss.lng);
    const hpPct = Math.max(1, Math.round((activeBoss.hp / activeBoss.maxHp) * 100));
    const gx = Math.round(activeBoss.lng * 100);
    const gy = Math.round(activeBoss.lat * 100);
    const hasSonar = Number(state.player?.oceanState?.shipLevel || 1) >= 20;

    tickerEl.style.display = "flex";
    tickerEl.innerHTML = `
      <span>🏆 [해상 돌발] <b>${activeBoss.tpl.icon} ${activeBoss.tpl.name}</b> · ❤️${hpPct}% · ⏱️${fmtMmSs(remMs)} · <b>${(dM / 1000).toFixed(1)}km (${dir})</b>${hasSonar ? ` · (${gx}, ${gy})` : ""}</span>
      <button type="button" class="m-mini" id="oevTrackBtn" style="min-height:24px;padding:0 8px;background:#facc15;color:#111827;font-weight:900;border:none;">🎯 항로 추적</button>
      <button type="button" class="m-mini" id="oevShareBtn" style="min-height:24px;padding:0 7px;border-color:#fde047;color:#fef08a;">📍 공유</button>
    `;
    tickerEl.querySelector("#oevTrackBtn").onclick = () => {
      oceanNavApi?.setWaypoint?.({ name: activeBoss.tpl.name, icon: activeBoss.tpl.icon, lat: activeBoss.lat, lng: activeBoss.lng, kind: "sea_event" });
    };
    tickerEl.querySelector("#oevShareBtn").onclick = () => {
      const txt = `🏆 [해상 돌발 보스 집결] ${activeBoss.tpl.icon} ${activeBoss.tpl.name} 좌표 (${gx}, ${gy}) · GPS(${activeBoss.lat.toFixed(4)}, ${activeBoss.lng.toFixed(4)})`;
      try { navigator.clipboard?.writeText?.(txt); } catch (_) {}
      showBanner?.(`📋 보스 집결 좌표 복사 완료! ${txt}`, 4200, "ok");
    };
  }

  function tick(now) {
    const sailing = Boolean(oceanVoyageApi?.isSailing?.());
    if (!sailing) {
      if (tickerEl && tickerEl.style.display !== "none") tickerEl.style.display = "none";
      return;
    }

    const bucket = Math.floor(now / CYCLE_MS);
    const elapsedInCycle = now % CYCLE_MS;
    const isActiveWindow = elapsedInCycle < ACTIVE_MS;
    const os = ensureOceanState(state.player);

    if (!isActiveWindow || os?.clearedSeaEventBucket === bucket) {
      if (activeBoss) clearBossMarker();
      return;
    }

    const endsAt = bucket * CYCLE_MS + ACTIVE_MS;
    if (!activeBoss || activeBoss.bucket !== bucket) {
      spawnBossForBucket(bucket, endsAt);
    }

    // 보스 반격 AI (사거리 내 접근 시 — 후퇴 보호 중에는 반격 안 함)
    if (activeBoss && Number.isFinite(state.pos?.lat) && !window.__mwIsShipRetreating?.()) {
      const d = distMeters(state.pos.lat, state.pos.lng, activeBoss.lat, activeBoss.lng);
      if (d <= activeBoss.tpl.rangeM + 40 && now - activeBoss.lastAtkAt > 2600) {
        activeBoss.lastAtkAt = now;
        const pStats = typeof calcPlayerStats === "function" ? calcPlayerStats() : null;
        const st = calcShipStats(os.shipLevel, pStats, os);
        const dmg = Math.max(Math.round(activeBoss.tpl.atk * 0.14), Math.round(activeBoss.tpl.atk - st.def * 0.85));
        // v0.488: 범선·캐릭터 피해 통합 + 침몰 시 가장 가까운 항구로 예인
        if (typeof window.__mwApplyShipDamage === "function") window.__mwApplyShipDamage(dmg, activeBoss.tpl.name || "해상 보스");
        else os.shipHp = Math.max(1, os.shipHp - dmg);
        if (activeBoss.tpl.id === "ghost_ship") {
          window.__mwTrigger3dCannonFire?.(activeBoss.lat, activeBoss.lng, state.pos.lat, state.pos.lng, "#67e8f9", "ev_ghost_ship");
        } else if (activeBoss.tpl.id === "kraken_lord") {
          window.__mwTriggerKrakenWrap?.(1450);
        }
        spawnBurst?.(state.pos.lat, state.pos.lng, "#ef4444", 65);
        floatText?.(state.pos.lat, state.pos.lng, `${activeBoss.tpl.icon} -${dmg.toLocaleString()}`, "#fb7185");
        oceanVoyageApi?.updateOceanHudBar?.();
      }
    }

    if (now - lastTickerAt > 1000) {
      lastTickerAt = now;
      renderTicker(now);
    }
  }

  return {
    tick,
    attackEventBoss,
    getActiveEvent: () => activeBoss ? {
      id: activeBoss.tpl.id,
      name: activeBoss.tpl.name,
      icon: activeBoss.tpl.icon,
      color: activeBoss.tpl.color,
      lat: activeBoss.lat,
      lng: activeBoss.lng,
      hp: activeBoss.hp,
      maxHp: activeBoss.maxHp
    } : null
  };
}
