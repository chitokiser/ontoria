// ============================================================
// ⚓ 해협 항구 통행세 & 🏴‍☠️ 해적왕 현상수배 vs 🎖️ 해군 사냥꾼 (Ocean PvP & Toll · v0.452)
import { OCEAN_BALANCE, grantOceanMagicStonesCapped, getDynamicOceanTierStats } from "./ocean-balance.js?v=0.502";

const TOLL_RADIUS_M = OCEAN_BALANCE.TOLL_RADIUS_M;
const TOLL_AMOUNT_GP = OCEAN_BALANCE.TOLL_AMOUNT_GP;
const TOLL_COOLDOWN_MS = OCEAN_BALANCE.TOLL_COOLDOWN_MS;
const HOME_REPAIR_RADIUS_M = 400;
const HOME_REPAIR_COOLDOWN_MS = 60 * 1000;

const WANTED_NPC_CAPTAINS = [
  { id: "blackbeard", name: "검은수염 에드워드", tierOffset: 0, hpMult: 1.05, atkMult: 1.05, defMult: 1.05, bountyGold: OCEAN_BALANCE.WANTED_REWARDS.blackbeard.gold, bountyStones: OCEAN_BALANCE.WANTED_REWARDS.blackbeard.stones },
  { id: "red_anne",   name: "붉은 해적왕 앤 보니", tierOffset: 1, hpMult: 1.15, atkMult: 1.15, defMult: 1.15, bountyGold: OCEAN_BALANCE.WANTED_REWARDS.red_anne.gold, bountyStones: OCEAN_BALANCE.WANTED_REWARDS.red_anne.stones },
  { id: "davy_jones", name: "유령선장 데비 존스", tierOffset: 2, hpMult: 1.25, atkMult: 1.25, defMult: 1.25, bountyGold: OCEAN_BALANCE.WANTED_REWARDS.davy_jones.gold, bountyStones: OCEAN_BALANCE.WANTED_REWARDS.davy_jones.stones }
];

export function initOceanPvpAndToll(ctx) {
  const {
    state, map, L, MONSTER_TEMPLATES,
    distMeters, ensureOceanState, calcShipStats,
    oceanVoyageApi, oceanNavApi, isMap3dWaterAt, calcPlayerStats, isGuildAllyOwner,
    creditGp, queueGpDelta, updateHUD, saveLocal, syncProfileToSupabase,
    showBanner, floatText, spawnBurst, SFX
  } = ctx;

  const tollCooldowns = new Map(); // harborId -> timestamp
  let lastHomeRepairAt = 0;
  let lastTollCheckAt = 0;
  let lastWantedSector = "";
  let wantedNpc = null; // { id, tpl, lat, lng, hp, maxHp, lastAtkAt, marker }
  let lastNpcHitAt = 0;
  let modal = null;

  function ensurePvpState() {
    const os = ensureOceanState(state.player);
    if (!os) return null;
    if (typeof os.pirateFlag !== "boolean") os.pirateFlag = false;
    if (!Number.isFinite(os.pirateInfamy)) os.pirateInfamy = 0;
    if (!Number.isFinite(os.pirateBountyGold)) os.pirateBountyGold = 0;
    if (!Number.isFinite(os.navyHonor)) os.navyHonor = 0;
    return os;
  }

  function getTitleBadge(os) {
    if (!os) return "";
    if (os.pirateInfamy >= 300 || os.pirateFlag) return "🏴‍☠️ 해적왕";
    if (os.navyHonor >= 300) return "🎖️ 해군 제독";
    if (os.navyHonor >= 100) return "⚓ 해군 사냥꾼";
    return "⛵ 항해사";
  }

  // ---------- 1. 해협 항구 통행세 & 내 항구 무료 보급 ----------
  function checkHarborTollsAndSupply(now) {
    if (now - lastTollCheckAt < 2500) return;
    lastTollCheckAt = now;
    if (!oceanVoyageApi?.isSailing?.() || !Number.isFinite(state.pos?.lat)) return;

    const os = ensurePvpState();
    const st = calcShipStats(os.shipLevel, null, os);
    const harbors = (state.structures || []).filter((s) => s && s.type === "HARBOR" && Number.isFinite(s.lat) && Number.isFinite(s.lng));

    for (const h of harbors) {
      const d = distMeters(state.pos.lat, state.pos.lng, h.lat, h.lng);
      const isMineOrAlly = h.ownerId === state.userId || (typeof isGuildAllyOwner === "function" && isGuildAllyOwner(h.ownerId));

      if (isMineOrAlly) {
        if (d <= HOME_REPAIR_RADIUS_M && os.shipHp < st.maxHp && now - lastHomeRepairAt > HOME_REPAIR_COOLDOWN_MS) {
          lastHomeRepairAt = now;
          os.shipHp = st.maxHp;
          SFX?.coin?.();
          showBanner?.("⚓ 아군 항구 보급 완료! 범선 선체 HP가 100% 무료 수리되었습니다.", 3400, "ok");
          oceanVoyageApi?.updateOceanHudBar?.();
          saveLocal?.();
        }
        continue;
      }

      // 타 유저 항구 해협 통행세 (3km 이내 통과, 15분 쿨다운)
      if (d <= TOLL_RADIUS_M && h.ownerId && now - (tollCooldowns.get(h.id) || 0) > TOLL_COOLDOWN_MS) {
        tollCooldowns.set(h.id, now);
        if (state.gpBalance >= TOLL_AMOUNT_GP) {
          queueGpDelta?.(-TOLL_AMOUNT_GP, "myworld_harbor_toll", `해협 항구 통행세 (${h.tileKey || h.id})`);
          const heal = Math.round(st.maxHp * 0.25);
          os.shipHp = Math.min(st.maxHp, os.shipHp + heal);
          floatText?.(state.pos.lat, state.pos.lng, `⚓ 통행세 -${TOLL_AMOUNT_GP}G · 선체 +25%`, "#fde047");
          showBanner?.(`⚓ [해협 항구 통행세] 타 영주 해협을 통과하며 ${TOLL_AMOUNT_GP}G를 납부하고 선체 보급(+25% HP)을 받았습니다!`, 4600);
          oceanVoyageApi?.updateOceanHudBar?.();
          updateHUD?.();
          saveLocal?.();
        }
      }
    }
  }

  // ---------- 2. 해역 현상수배 NPC 해적선장 (해군 사냥꾼 타깃) ----------
  function clearWantedNpc() {
    if (wantedNpc?.marker) {
      try { map.removeLayer(wantedNpc.marker); } catch (_) {}
      wantedNpc.marker = null;
    }
    wantedNpc = null;
  }

  function refreshWantedNpcAround(lat, lng) {
    const os = ensurePvpState();
    // 15분 토벌 쿨다운 중에는 새 NPC 현상수배범 스폰 보류 (무한 섹터 파밍 방지)
    if (os?.lastWantedKillAt && Date.now() - os.lastWantedKillAt < OCEAN_BALANCE.WANTED_KILL_COOLDOWN_MS) {
      if (wantedNpc) clearWantedNpc();
      return;
    }
    const secKey = `${Math.floor(lat * 10)}:${Math.floor(lng * 10)}`;
    if (secKey === lastWantedSector && wantedNpc) return;
    lastWantedSector = secKey;
    clearWantedNpc();

    const seed = Math.abs((Math.floor(lat * 10) * 83492791) ^ (Math.floor(lng * 10) * 2971215073)) || 99;
    const rand = (k) => { const x = Math.sin(seed + k * 43.1) * 10000; return x - Math.floor(x); };

    for (let i = 0; i < 12; i++) {
      const ang = rand(i * 2 + 1) * Math.PI * 2;
      const distDeg = 0.018 + rand(i * 2 + 2) * 0.035; // 2~5.5km
      const wLat = lat + Math.sin(ang) * distDeg;
      const wLng = lng + Math.cos(ang) * distDeg;
      if (typeof isMap3dWaterAt === "function" && isMap3dWaterAt(wLat, wLng) === false) continue;

      const rawTpl = WANTED_NPC_CAPTAINS[Math.floor(rand(29) * WANTED_NPC_CAPTAINS.length)];
      const dyn = getDynamicOceanTierStats(MONSTER_TEMPLATES, rawTpl.tierOffset, {
        hpMult: rawTpl.hpMult, atkMult: rawTpl.atkMult, defMult: rawTpl.defMult
      });
      const tpl = { ...rawTpl, tier: dyn.tier, hp: dyn.hp, atk: dyn.atk, def: dyn.def };
      const npc = { id: `wanted_${secKey}`, tpl, lat: wLat, lng: wLng, hp: dyn.hp, maxHp: dyn.hp, lastAtkAt: 0, marker: null };
      const html = `
        <div class="wm-marker" style="cursor:pointer;">
          <div class="wm-hp-bar" style="width:64px;border-color:#ef4444;">
            <div class="wm-hp-fill" id="owNpcHpFill" style="width:100%;background:linear-gradient(90deg,#ef4444,#f97316);"></div>
          </div>
          <div class="ov-pirate-2d-img" style="font-size:32px;line-height:1;opacity:${window.__mwIsPirate3dActive?.() ? "0" : "1"};filter:drop-shadow(0 0 12px #ef4444);">🏴‍☠️</div>
          <div class="wm-name-plate boss" style="border-color:#ef4444;color:#fecaca;font-size:10px;">
            💀 T${dyn.tier} ${tpl.name} (${(tpl.bountyGold / 1000).toFixed(0)}kG)
          </div>
        </div>
      `;
      npc.marker = L.marker([wLat, wLng], {
        icon: L.divIcon({ className: "", html, iconSize: [145, 72], iconAnchor: [72, 46] }),
        zIndexOffset: 765
      }).addTo(map);
      npc.marker.on("click", (ev) => {
        L.DomEvent.stopPropagation(ev);
        const os = ensurePvpState();
        const pStats = typeof calcPlayerStats === "function" ? calcPlayerStats() : null;
        const st = calcShipStats(os.shipLevel, pStats, os);
        const d = distMeters(state.pos.lat, state.pos.lng, npc.lat, npc.lng);
        if (d > st.rangeM + 40) {
          oceanNavApi?.setWaypoint?.({ name: `💀 ${tpl.name}`, icon: "💀", lat: npc.lat, lng: npc.lng, kind: "wanted" });
          state.pos.targetLat = npc.lat;
          state.pos.targetLng = npc.lng;
          showBanner?.(`💀 [현상수배 추적] ${tpl.name}까지 ${(d / 1000).toFixed(2)}km! 사거리(${st.rangeM + 40}m) 안으로 접근해 격침하세요!`, 3600);
          return;
        }
        attackWantedTarget(1.0);
      });
      wantedNpc = npc;
      break;
    }
  }

  function attackWantedTarget(mult = 1.0, skillName = "") {
    if (!wantedNpc || !oceanVoyageApi?.isSailing?.()) return false;
    const now = Date.now();
    if (!skillName && now - lastNpcHitAt < 950) return false;
    const os = ensurePvpState();
    const pStats = typeof calcPlayerStats === "function" ? calcPlayerStats() : null;
    const st = calcShipStats(os.shipLevel, pStats, os);
    const d = distMeters(state.pos.lat, state.pos.lng, wantedNpc.lat, wantedNpc.lng);
    if (d > st.rangeM + 40) return false;

    if (!skillName) lastNpcHitAt = now;
    const pirateBonus = os.pirateFlag ? 1.15 : 1.0;
    const isCrit = Math.random() < 0.22;
    const dmg = Math.max(90, Math.round((st.atk * mult * pirateBonus - wantedNpc.tpl.def * 0.35) * (isCrit ? 1.5 : 1.0) * (0.92 + Math.random() * 0.16)));
    wantedNpc.hp = Math.max(0, wantedNpc.hp - dmg);
    window.__mwTrigger3dCannonFire?.(state.pos.lat, state.pos.lng, wantedNpc.lat, wantedNpc.lng, isCrit ? "#fde047" : "#fb923c", "me");
    floatText?.(wantedNpc.lat, wantedNpc.lng, `${skillName ? `${skillName} ` : ""}-${dmg.toLocaleString()}`, isCrit ? "#fde047" : "#fb7185");

    const el = wantedNpc.marker?.getElement?.();
    const fill = el?.querySelector?.("#owNpcHpFill");
    if (fill) fill.style.width = `${Math.max(0, Math.round((wantedNpc.hp / wantedNpc.maxHp) * 100))}%`;

    if (wantedNpc.hp <= 0) {
      const t = wantedNpc.tpl;
      const goldReward = Math.round(t.bountyGold * (os.pirateFlag ? 1.25 : 1.0));
      creditGp?.(goldReward, "myworld_sea_bounty_kill", `현상수배 해적 토벌 (${t.name})`);
      const wCfg = OCEAN_BALANCE.WANTED_REWARDS?.[t.id];
      const rollStones = (wCfg?.stoneChance == null || Math.random() < wCfg.stoneChance) ? t.bountyStones : 0;
      const stRes = rollStones > 0 ? grantOceanMagicStonesCapped(state.player, rollStones) : { granted: 0, capped: false, dailyTotal: 0, dailyCap: OCEAN_BALANCE.DAILY_OCEAN_STONE_CAP };
      os.lastWantedKillAt = Date.now();
      if (os.pirateFlag) {
        os.pirateInfamy += 100;
        os.pirateBountyGold += 25000;
      } else {
        os.navyHonor += 100;
      }
      SFX?.enchantOk?.();
      spawnBurst?.(wantedNpc.lat, wantedNpc.lng, "#fde047", 140);
      floatText?.(wantedNpc.lat, wantedNpc.lng, `🎖️ 현상금 +${goldReward.toLocaleString()}G${stRes.granted > 0 ? ` · 💎+${stRes.granted}` : ""}`, "#fde047");
      showBanner?.(
        `🎖️ [현상수배 격침!] 💀 ${t.name} 토벌 성공! 🪙+${goldReward.toLocaleString()}G${stRes.granted > 0 ? ` · 💎+${stRes.granted}` : ""} (${os.pirateFlag ? "해적 악명 +100" : "해군 공훈 +100"}${stRes.capped ? ` · 오늘 해양 마정석 한도 ${stRes.dailyTotal}/${stRes.dailyCap}` : ""})`,
        6200,
        "ok"
      );
      clearWantedNpc();
      updateHUD?.();
      saveLocal?.();
      syncProfileToSupabase?.();
    }
    return true;
  }

  // ---------- 3. 해적 깃발 & 현상수배 / 해군 현황 모달 ----------
  function ensureModal() {
    if (modal) return modal;
    modal = document.createElement("div");
    modal.id = "oceanPirateNavyModal";
    modal.className = "modal-bg";
    modal.innerHTML = `
      <div class="modal-card" style="max-width:460px;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
          <h3 style="margin:0;color:#fca5a5;">🏴‍☠️ 해적왕 현상수배 &amp; 🎖️ 해군 사냥</h3>
          <button type="button" class="m-mini" id="opnCloseBtn">✕ 닫기</button>
        </div>
        <div id="opnBody"></div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.onclick = (e) => { if (e.target === modal) modal.classList.remove("open"); };
    modal.querySelector("#opnCloseBtn").onclick = () => modal.classList.remove("open");
    return modal;
  }

  function openModal() {
    ensureModal();
    renderModal();
    modal.classList.add("open");
  }

  function renderModal() {
    const os = ensurePvpState();
    if (!os || !modal) return;
    const body = modal.querySelector("#opnBody");
    const wantedPlayers = (state.otherPlayers || []).filter((op) => op?.ocean_state?.pirateFlag || Number(op?.ocean_state?.pirateBountyGold || 0) > 0);
    const title = getTitleBadge(os);

    body.innerHTML = `
      <div class="info-box" style="border-color:${os.pirateFlag ? "#ef4444" : "#38bdf8"};background:rgba(15,23,42,0.82);margin-bottom:10px;font-size:12px;line-height:1.6;">
        <div>현재 해상 칭호: <strong style="color:#fde047;">${title}</strong></div>
        <div>🏴‍☠️ 해적 악명: <b style="color:#fb7185;">${os.pirateInfamy}</b> (내 현상금: 🪙${os.pirateBountyGold.toLocaleString()}G)</div>
        <div>🎖️ 해군 공훈: <b style="color:#6ee7b7;">${os.navyHonor}</b> (해상 수배범 토벌 시 상승)</div>
        <div style="font-size:11px;color:#94a3b8;margin-top:4px;">
          • <b>🏴‍☠️ 해적 깃발 ON</b>: 해상 공격력 <b>+15%</b> · 전리품 <b>+25%</b>, 단 전 유저 레이더에 붉은 해골(💀)로 현상수배!<br/>
          • <b>⚓ 해협 항구 통행세</b>: 타 영주 항구 3km 통과 시 500G 납부 &amp; 선체 +25% 보급 / 내 항구 400m 귀항 시 무료 100% 수리!
        </div>
        <button type="button" class="m-btn" id="opnTogglePirateBtn" style="margin-top:8px;background:${os.pirateFlag ? "linear-gradient(135deg,#0284c7,#0369a1)" : "linear-gradient(135deg,#b91c1c,#991b1b)"};color:#fff;">
          ${os.pirateFlag ? "🏳️ 해적 깃발 내리기 (해군/중립 전환)" : "🏴‍☠️ 해적 깃발 올리기 (공격력 +15% · 현상수배)"}
        </button>
      </div>

      <div class="info-box" style="border-color:#ef4444;background:rgba(69,10,10,0.28);font-size:11.5px;">
        <div style="font-weight:900;color:#fecaca;margin-bottom:6px;">💀 현재 해역 현상수배 타깃 (레이더 붉은 해골)</div>
        ${wantedNpc ? `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;border-radius:8px;background:rgba(30,41,59,0.8);margin-bottom:5px;">
            <div>
              <b>🏴‍☠️ ${wantedNpc.tpl.name}</b><br/>
              <small style="color:#fde047;">현상금 🪙${wantedNpc.tpl.bountyGold.toLocaleString()}G + 💎${wantedNpc.tpl.bountyStones}</small>
            </div>
            <button type="button" class="m-mini" id="opnTrackNpcBtn" style="border-color:#ef4444;color:#fecaca;">🎯 추적</button>
          </div>` : `<div style="color:#94a3b8;">바다로 출항하면 현상수배 해적선장이 레이더에 포착됩니다.</div>`}
        ${wantedPlayers.map((op) => `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;border-radius:8px;background:rgba(30,41,59,0.8);margin-top:4px;">
            <div><b>💀 [유저 해적] ${op.char_name}</b> <small style="color:#fde047;">현상금 🪙${Number(op.ocean_state?.pirateBountyGold || 25000).toLocaleString()}G</small></div>
            <button type="button" class="m-mini opn-track-player" data-lat="${op.last_lat}" data-lng="${op.last_lng}" data-name="${op.char_name}" style="border-color:#ef4444;color:#fecaca;">🎯 추적</button>
          </div>
        `).join("")}
      </div>
    `;

    body.querySelector("#opnTogglePirateBtn").onclick = () => {
      os.pirateFlag = !os.pirateFlag;
      if (os.pirateFlag && os.pirateBountyGold < 25000) os.pirateBountyGold = 25000;
      SFX?.conquer?.();
      showBanner?.(os.pirateFlag
        ? "🏴‍☠️ 해적 깃발을 올렸습니다! 해상 공격력 +15% · 전리품 +25% (현상수배 등록)"
        : "🏳️ 해적 깃발을 내리고 일반/해군 항해로 전환했습니다.", 4200, os.pirateFlag ? undefined : "ok");
      saveLocal?.();
      syncProfileToSupabase?.();
      renderModal();
    };
    const trackNpc = body.querySelector("#opnTrackNpcBtn");
    if (trackNpc && wantedNpc) {
      trackNpc.onclick = () => {
        oceanNavApi?.setWaypoint?.({ name: `💀 ${wantedNpc.tpl.name}`, icon: "💀", lat: wantedNpc.lat, lng: wantedNpc.lng, kind: "wanted" });
        modal.classList.remove("open");
      };
    }
    body.querySelectorAll(".opn-track-player").forEach((btn) => {
      btn.onclick = () => {
        oceanNavApi?.setWaypoint?.({ name: `💀 ${btn.dataset.name}`, icon: "💀", lat: Number(btn.dataset.lat), lng: Number(btn.dataset.lng), kind: "wanted" });
        modal.classList.remove("open");
      };
    });
  }

  function tick(now) {
    if (!oceanVoyageApi?.isSailing?.()) {
      return;
    }
    checkHarborTollsAndSupply(now);
    if (Number.isFinite(state.pos?.lat)) {
      refreshWantedNpcAround(state.pos.lat, state.pos.lng);
      // 현상수배 NPC 반격 AI (후퇴 보호 중에는 반격 안 함)
      if (wantedNpc && !window.__mwIsShipRetreating?.()) {
        const d = distMeters(state.pos.lat, state.pos.lng, wantedNpc.lat, wantedNpc.lng);
        if (d <= 150 && now - wantedNpc.lastAtkAt > 2500) {
          wantedNpc.lastAtkAt = now;
          const os = ensurePvpState();
          const pStats = typeof calcPlayerStats === "function" ? calcPlayerStats() : null;
          const st = calcShipStats(os.shipLevel, pStats, os);
          const dmg = Math.max(Math.round(wantedNpc.tpl.atk * 0.14), Math.round(wantedNpc.tpl.atk - st.def * 0.85));
          // v0.488: 범선·캐릭터 피해 통합 + 침몰 시 가장 가까운 항구로 예인
          if (typeof window.__mwApplyShipDamage === "function") window.__mwApplyShipDamage(dmg, wantedNpc.tpl.name || "현상수배 해적");
          else os.shipHp = Math.max(1, os.shipHp - dmg);
          window.__mwTrigger3dCannonFire?.(wantedNpc.lat, wantedNpc.lng, state.pos.lat, state.pos.lng, "#ef4444", wantedNpc.id);
          floatText?.(state.pos.lat, state.pos.lng, `🏴‍☠️ -${dmg.toLocaleString()}`, "#fb7185");
          oceanVoyageApi?.updateOceanHudBar?.();
        }
      }
    }
  }

  function getWantedRadarPings() {
    const pings = [];
    if (wantedNpc) {
      pings.push({ id: wantedNpc.id, name: `💀 ${wantedNpc.tpl.name}`, icon: "💀", kind: "wanted", lat: wantedNpc.lat, lng: wantedNpc.lng, color: "#ef4444" });
    }
    (state.otherPlayers || []).forEach((op) => {
      if (op?.ocean_state?.pirateFlag && Number.isFinite(op.last_lat) && Number.isFinite(op.last_lng)) {
        pings.push({ id: `wp_${op.user_id}`, name: `💀 ${op.char_name}`, icon: "💀", kind: "wanted", lat: op.last_lat, lng: op.last_lng, color: "#ef4444" });
      }
    });
    return pings;
  }

  return {
    tick,
    openModal,
    attackWantedTarget,
    getWantedRadarPings,
    getWantedNpcShip: () => wantedNpc ? { id: wantedNpc.id, lat: wantedNpc.lat, lng: wantedNpc.lng } : null
  };
}
