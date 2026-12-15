// 🤖 마이월드 AI 자동 플레이 모드 (v0.344)
// - 자동 사냥: 주변 몬스터 탐색 → 추격 → 공격(스킬 포함) → 체력 낮으면 물약 / 물약 없으면 성(안전지대)으로 후퇴
// - 자동 줍기: 근처 바닥 전리품 자동 회수
// - 자동 성장: 안전 구간 인챈트만(무기 +5 · 방어구 +3 — 장비 파괴 위험 0) · 스탯 포인트 자동 배분
// - 자동 영지 경영: 다 자란 돈나무 수확 · 무역항 배당 수령 · 골드 여유분으로 돈나무/금광/아처타워 배치
// - 오프라인 보상: 자리를 비운 시간(최대 8시간)만큼 사냥한 것으로 계산해 골드·경험치 지급
// - 신규 유저 AI 시범 플레이: 첫 접속 때 AI가 직접 사냥·줍기·강화·건설을 보여주는 60초 튜토리얼
// - 다른 유저 공격(PvP)·성 공격·선전포고는 절대 자동으로 하지 않음 (본인이 직접 결정)
//
// myworld-app.js 가 initAutoPlay(ctx)로 필요한 함수만 넘겨준다 (royal-convoy.js 와 같은 방식).

const TICK_MS = 700;
const MANUAL_PAUSE_MS = 9000;          // 내가 직접 조작하면 이 시간 동안 AI가 손을 뗌
const HUNT_SCAN_M = 260;               // 사냥감 탐색 반경
const POTION_AT = 0.7;                 // v0.486: HP 70% 미만이면 빨간 물약 (항상 70% 이상 유지)
const MP_POTION_AT = 0.7;              // v0.486: MP 70% 미만이면 파란 물약
const POTION_GAP_MS = 1100;            // 물약 연속 사용 간격
const RETREAT_AT = 0.3;                // 물약이 없고 HP 30% 이하면 후퇴
const RESUME_AT = 0.8;                 // 후퇴 후 HP 80% 이상이면 사냥 재개
const LOOT_SCAN_M = 70;                // 이 안의 전리품은 주우러 감
const ENCHANT_EVERY_MS = 6000;
const ECON_EVERY_MS = 15000;
const BUILD_EVERY_MS = 90000;
const WANDER_EVERY_MS = 6000;
const OFFLINE_MIN_MS = 10 * 60 * 1000;   // 10분 이상 비워야 오프라인 보상
const OFFLINE_CAP_MS = 8 * 3600 * 1000;  // 최대 8시간치
const OFFLINE_DAILY_CAP_MS = 16 * 3600 * 1000; // 하루 최대 16시간치까지만 지급
const OFFLINE_KILLS_PER_HOUR = 20;       // 실제 사냥(시간당 100마리+)보다 훨씬 낮게 — 접속해서 하는 게 항상 더 이득
const OFFLINE_AUTO_BONUS = 1.5;          // 자동 모드를 켠 채로 떠났다면 ×1.5
const OFFLINE_EXP_RATE = 0.3;
const SEEN_SAVE_EVERY_MS = 20000;
const ENCHANT_GOLD_KEEP = 200;          // 강화 후에도 최소 이만큼은 남김 (물약값)
// v0.345 자동 구매: [부족 기준, 한 번에 살 양, 최소로라도 살 양] — 상점 가격 그대로(영지 없는 유저는 영주 수수료 포함)
const BUY_HP = { below: 8, qty: 30, minQty: 5 };          // 빨간 물약 개당 50골드 (70% 유지로 소모가 많아 넉넉히)
const BUY_MP = { below: 6, qty: 20, minQty: 3 };          // 파란 물약 개당 50골드
const BUY_ARROW = { below: 30, qty: 200, minQty: 30 };    // 화살 발당 10골드 (활을 들었을 때만)
const BUY_SOULSHOT = { below: 20, qty: 200, minQty: 50 }; // 정령탄 개당 10골드
const GREEN_PACK_COST = 800;                              // 초록 물약 3개 묶음
const GREEN_GOLD_KEEP = 1000;                             // 초록 물약은 사고 나서도 이만큼 남을 때만
const BUY_EVERY_MS = 4000;
const GREEN_USE_DIST_M = 80;                              // 이보다 멀리 갈 때 초록 물약(이동속도 ×1.8)
const MOUNT_DIST_M = 40;                                  // 이보다 멀리 갈 때 말 탑승
const MOUNT_GOLD_MIN = 50;                                // 말 이동비(10m당 1골드)용 최소 골드

// 자동 건설 목표 (수도 영지 기준). 골드가 "남겨둘 골드" 이상 남을 때만 짓는다.
const BUILD_PLAN = [
  { type: "TREE", upTo: 12 },
  { type: "MINE", upTo: 2 },
  { type: "ARCHER", upTo: 3 },
  { type: "TREE", upTo: 20 }
];

const CLASS_STAT_PLAN = {
  valkyrie_knight: ["str", "vit", "str", "vit", "dex"],
  valkyrie_ranger: ["dex", "str", "dex", "vit", "dex"],
  valkyrie_mage: ["int", "int", "vit", "int", "dex"]
};

const DEFAULT_SETTINGS = {
  hunt: true,
  stayInStartTile: true,
  skills: true,
  potion: true,
  loot: true,
  enchant: true,
  stats: true,
  harvest: true,
  build: true,
  revive: true,
  buyHp: true,
  buyArrow: true,
  buyGreen: true,
  buyMp: false,
  buySoulshot: false,
  useGreen: true,
  useMp: true,
  buffs: true,
  mount: true,
  follow: true,
  buildReserve: 3000
};

export function initAutoPlay(ctx) {
  const { state } = ctx;
  let on = false;
  let demo = null;               // 진행 중인 시범 플레이
  let pausedUntil = 0;
  let retreating = false;
  let huntTileKey = null;
  let lastEnchantAt = 0, lastEconAt = 0, lastBuildAt = 0, lastWanderAt = 0, lastSkillAt = 0, lastSeenSaveAt = 0;
  let lastBuyAt = 0, lastMpAt = 0, lastMountAt = 0, lastGreenAt = 0;
  let reviveTimer = null;
  let booted = false;
  let hiddenSince = 0;
  const session = { kills: 0, loots: 0, enchants: 0, builds: 0, harvests: 0, gold: 0, startedAt: 0 };
  let lastKills = null;
  let lastGold = null;

  // ------------------------------------------------------------
  // 저장 상태 (missionState.autoPlay → 로컬 + 서버 extraState.missionState 로 함께 저장됨)
  // ------------------------------------------------------------
  function ap() {
    const ms = ctx.ensureMissionState();
    if (!ms.autoPlay || typeof ms.autoPlay !== "object") ms.autoPlay = {};
    const a = ms.autoPlay;
    a.settings = Object.assign({}, DEFAULT_SETTINGS, a.settings || {});
    a.lastSeenAt = Number(a.lastSeenAt || 0);
    a.offlineDay = a.offlineDay || "";
    a.offlineDayMs = Number(a.offlineDayMs || 0);
    return a;
  }
  const S = () => ap().settings;

  // ------------------------------------------------------------
  // UI
  // ------------------------------------------------------------
  injectStyles();
  const btn = document.createElement("button");
  btn.type = "button";
  btn.id = "autoPlayBtn";
  btn.className = "ap-btn";
  btn.title = "AI 자동 플레이 켜기/끄기 (길게 누르거나 ⚙️로 설정)";
  btn.innerHTML = `<span class="ap-ico">🤖</span><span class="ap-lbl">AUTO</span><span class="ap-gear" title="자동 설정">⚙️</span>`;
  btn.style.display = "none";
  document.body.appendChild(btn);

  const status = document.createElement("div");
  status.id = "autoPlayStatus";
  status.className = "ap-status";
  document.body.appendChild(status);

  const modal = document.createElement("div");
  modal.id = "autoPlayModal";
  modal.className = "ap-modal-bg";
  document.body.appendChild(modal);

  const coach = document.createElement("div");
  coach.id = "autoPlayCoach";
  coach.className = "ap-coach";
  document.body.appendChild(coach);

  let pressTimer = null;
  let longPressed = false;
  btn.addEventListener("pointerdown", () => {
    longPressed = false;
    clearTimeout(pressTimer);
    pressTimer = setTimeout(() => { longPressed = true; openSettings(); }, 600);
  });
  ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => btn.addEventListener(ev, () => clearTimeout(pressTimer)));
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (longPressed) { longPressed = false; return; }
    if (e.target.closest(".ap-gear")) { openSettings(); return; }
    setOn(!on);
  });

  // 지도·마커를 직접 누르거나 키보드로 조작하면 잠시 AI가 손을 뗀다
  const mapEl = ctx.map.getContainer();
  mapEl.addEventListener("pointerdown", (e) => { if (on && e.isTrusted) manualPause(); }, true);
  mapEl.addEventListener("wheel", (e) => { if (on && e.isTrusted) manualPause(); }, { capture: true, passive: true });
  window.addEventListener("keydown", (e) => {
    if (!on || !e.isTrusted) return;
    const tag = (e.target?.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") return;
    manualPause();
  });
  document.querySelectorAll(".skill-dock [data-skill], #slotHeal").forEach((el) =>
    el.addEventListener("pointerdown", (e) => { if (on && e.isTrusted) manualPause(); }));

  function manualPause() {
    if (demo) return; // 시범 중에는 화면을 만져도 계속 보여줌
    pausedUntil = Date.now() + MANUAL_PAUSE_MS;
    renderStatus("✋ 직접 조작 중 — 잠시 후 자동 재개");
  }

  function setOn(next, silent = false) {
    on = Boolean(next);
    btn.classList.toggle("on", on);
    const a = ap();
    a.enabled = on;
    if (on) {
      pausedUntil = 0;
      retreating = false;
      huntTileKey = ctx.getCurrentTileKey?.() || null;
      session.startedAt = Date.now();
      lastKills = Number(state.player?.totalKills || 0);
      lastGold = Number(state.gpBalance || 0);
      if (S().follow) { try { if (ctx.map.getZoom() < 17) ctx.map.setView([state.pos.lat, state.pos.lng], 18, { animate: true }); } catch (_) {} }
      if (!silent) {
        ctx.SFX?.click?.();
        ctx.showBanner("🤖 AI 자동 플레이 시작! 주변 몬스터 사냥 · 전리품 줍기 · 안전 강화 · 영지 관리를 대신합니다. (다른 유저는 공격하지 않아요)", 4200, "ok");
      }
    } else {
      huntTileKey = null;
      if (state.pendingTarget?.auto) state.pendingTarget = null;
      clearTimeout(reviveTimer);
      reviveTimer = null;
      if (!silent) ctx.showBanner(`🤖 자동 플레이 종료 — 이번 자동 사냥: 👹${session.kills}마리 · 🪙+${Math.max(0, Math.round(session.gold)).toLocaleString()}골드`, 4200);
    }
    renderStatus();
    ctx.saveLocal();
  }

  function renderStatus(msg) {
    status.classList.toggle("show", on);
    if (!on) return;
    const txt = msg || (retreating ? "🛡️ 체력 회복을 위해 성으로 후퇴 중" : (pausedUntil > Date.now() ? "✋ 직접 조작 중 — 잠시 후 자동 재개" : "🤖 자동 사냥 중"));
    status.innerHTML = `<b>${txt}</b><span>👹 ${session.kills} · 🪙 +${Math.max(0, Math.round(session.gold)).toLocaleString()} · 🖐️ ${session.loots} · ✨ ${session.enchants} · 🏗️ ${session.builds}</span>`;
  }

  function openSettings() {
    const s = S();
    const row = (key, label, sub) => `
      <label class="ap-row"><input type="checkbox" data-ap-set="${key}" ${s[key] ? "checked" : ""}/>
        <span><b>${label}</b>${sub ? `<small>${sub}</small>` : ""}</span></label>`;
    modal.innerHTML = `
      <div class="ap-card" role="dialog" aria-label="AI 자동 플레이 설정">
        <button type="button" class="ap-x" data-ap-close aria-label="닫기">✕</button>
        <h3>🤖 AI 자동 플레이 설정</h3>
        <p class="ap-note">켜두면 AI가 대신 플레이합니다. 지도를 직접 누르면 ${Math.round(MANUAL_PAUSE_MS / 1000)}초 동안 손을 뗐다가 다시 이어갑니다.</p>
        ${row("hunt", "👹 주변 몬스터 자동 사냥", "내 영지·이동 가능한 영지의 몬스터만 · 약한 몬스터 우선")}
        ${row("stayInStartTile", "🏰 처음 시작한 영지에서만 사냥", "자동사냥을 켠 영지 밖으로 나가지 않음")}
        ${row("skills", "⚡ 공격·회복 스킬 자동 사용", "MP가 넉넉할 때만 · 회복 스킬은 HP 55% 이하")}
        ${row("potion", "❤️ 체력 70% 미만이면 빨간 물약 사용", "항상 70% 이상 채우고 싸움 · 물약이 없으면 자동 구매 · 골드도 없으면 HP 30%에서 성으로 후퇴")}
        ${row("loot", "🖐️ 전리품 자동 줍기", "")}
        ${row("enchant", "✨ 안전 강화만 자동 진행", "무기 +5 · 방어구 +3까지 (100% 성공 구간 — 장비 파괴 없음)")}
        ${row("stats", "📈 스탯 포인트 자동 배분", "직업에 맞게 배분")}
        ${row("harvest", "🌾 다 자란 돈나무 수확 · 무역항 배당 수령", "최대치(10,000골드)까지 자란 돈나무만 수확")}
        ${row("build", "🏗️ 골드 여유분으로 시설 자동 배치", "돈나무 → 금광 → 아처 타워 순 · 수도 영지 안")}
        ${row("follow", "🎥 카메라가 캐릭터 따라가기", "")}
        <label class="ap-row ap-num"><span><b>🏦 건설에 쓰지 않고 남겨둘 골드</b><small>이 금액 아래로는 자동 건설을 하지 않음</small></span>
          <input type="number" min="0" step="500" data-ap-reserve value="${Number(s.buildReserve || 0)}"/></label>
        ${row("revive", "💫 쓰러지면 무료 부활 자동 선택", "마정석은 절대 자동으로 쓰지 않음")}
        <div class="ap-sec">🛒 떨어지면 상점에서 자동 구매</div>
        ${row("buyHp", "❤️ 빨간 물약", `${BUY_HP.below}개 미만이면 ${BUY_HP.qty}개 구매 (개당 50골드)`)}
        ${row("buyArrow", "🏹 화살", `활을 들었을 때 ${BUY_ARROW.below}발 미만이면 ${BUY_ARROW.qty}발 구매 (발당 10골드)`)}
        ${row("buyGreen", "🧪 초록 물약", `다 쓰면 3개 묶음 구매 (800골드 · 사고도 ${GREEN_GOLD_KEEP.toLocaleString()}골드 남을 때만)`)}
        ${row("buyMp", "💙 파란 물약", `${BUY_MP.below}개 미만이면 ${BUY_MP.qty}개 구매 (개당 50골드)`)}
        ${row("buySoulshot", "⚡ 정령탄", `정령탄 사용 중 ${BUY_SOULSHOT.below}개 미만이면 ${BUY_SOULSHOT.qty}개 구매 (개당 10골드)`)}
        <div class="ap-sec">⚡ 스킬 · 물약 · 이동</div>
        ${row("buffs", "📯 버프 스킬도 자동 사용", "전투 중 버프가 꺼져 있으면 사용 (공격 스킬 · 회복 스킬은 위 ⚡ 항목)")}
        ${row("useMp", "💙 MP 70% 미만이면 파란 물약 사용", "항상 70% 이상 채우고 싸움 · 물약이 없으면 자동 구매")}
        ${row("useGreen", "🧪 먼 거리 이동 시 초록 물약 사용", `${GREEN_USE_DIST_M}m 넘게 갈 때 · 60초간 이동속도 ×1.8`)}
        ${row("mount", "🐴 이동할 때 말 자동 탑승", "말고삐가 있을 때 · 10m당 1골드")}
        <div class="ap-safe">🛡️ 다른 유저 공격 · 성 공격 · 선전포고 · 마정석/보호 주문서 사용은 자동으로 하지 않습니다.</div>
        <div class="ap-actions">
          <button type="button" class="ap-b ${on ? "" : "gold"}" data-ap-toggle>${on ? "⏹️ 자동 플레이 끄기" : "▶️ 자동 플레이 켜기"}</button>
          <button type="button" class="ap-b" data-ap-demo>🎬 AI 시범 플레이 다시 보기</button>
        </div>
      </div>`;
    modal.classList.add("open");
    modal.querySelectorAll("[data-ap-set]").forEach((el) => {
      el.onchange = () => { S()[el.dataset.apSet] = el.checked; ctx.saveLocal(); };
    });
    const res = modal.querySelector("[data-ap-reserve]");
    if (res) res.onchange = () => { S().buildReserve = Math.max(0, Math.floor(Number(res.value) || 0)); ctx.saveLocal(); };
    modal.querySelector("[data-ap-close]").onclick = () => modal.classList.remove("open");
    modal.querySelector("[data-ap-toggle]").onclick = () => { setOn(!on); modal.classList.remove("open"); };
    modal.querySelector("[data-ap-demo]").onclick = () => { modal.classList.remove("open"); startDemo(); };
  }
  modal.addEventListener("click", (e) => { if (e.target === modal) modal.classList.remove("open"); });

  // ------------------------------------------------------------
  // 메인 루프
  // ------------------------------------------------------------
  setInterval(() => {
    try { tick(); } catch (e) { console.warn("[autoPlay] tick", e); }
  }, TICK_MS);

  function canAct() {
    if (!ctx.isReady()) return false;
    if (document.hidden) return false;
    return true;
  }

  function tick() {
    if (!ctx.isReady()) return;
    btn.style.display = "";
    const now = Date.now();
    if (!document.hidden && now - lastSeenSaveAt > SEEN_SAVE_EVERY_MS) {
      lastSeenSaveAt = now;
      ap().lastSeenAt = now;
    }
    trackSession();
    if (demo) demoTick(now);
    if (!on || !canAct()) { renderStatus(); return; }

    // 사망: 무료 부활 자동 선택
    if (state.isDead || (state.player && state.player.hp <= 0)) {
      if (S().revive && !reviveTimer) {
        reviveTimer = setTimeout(() => {
          reviveTimer = null;
          if (on && state.isDead) document.getElementById("reviveRetreatBtn")?.click();
        }, 3500);
      }
      renderStatus("💫 쓰러짐 — 잠시 후 무료 부활");
      return;
    }
    if (state.placementMode) { renderStatus("🏗️ 시설 배치 중 — 자동 대기"); return; }
    if (now < pausedUntil) { renderStatus(); return; }
    if (anyBlockingModalOpen()) { renderStatus("📋 창이 열려 있어 자동 대기"); return; }

    const p = state.player;
    const d = ctx.calcStats();
    const hpRatio = d.maxHp > 0 ? p.hp / d.maxHp : 1;

    if (S().stats && (p.statPoints || 0) > 0) autoAllocateStats();
    if (now - lastBuyAt > BUY_EVERY_MS) { lastBuyAt = now; autoBuy(); }
    // 💙 마나 관리 (v0.486): 전투 여부와 관계없이 MP 70% 미만이면 파란 물약 — 0개면 즉시 자동 구매
    const mpRatio = d.maxMp > 0 ? p.mp / d.maxMp : 1;
    if (S().useMp && mpRatio < MP_POTION_AT && now - lastMpAt > POTION_GAP_MS) {
      if ((p.consumables?.mpPotion || 0) <= 0 && S().buyMp) { lastBuyAt = now; autoBuy(); }
      if ((p.consumables?.mpPotion || 0) > 0) {
        lastMpAt = now;
        ctx.useMpPotion();
      }
    }

    if (!huntTileKey) huntTileKey = ctx.getCurrentTileKey?.() || null;

    // ❤️ 체력 관리 — 물약이 0개인데 위험하면 기다리지 않고 바로 자동 구매부터
    if (S().potion && hpRatio < POTION_AT && now - (state._apPotionAt || 0) > POTION_GAP_MS) {
      if ((p.consumables?.hpPotion || 0) <= 0 && S().buyHp) { lastBuyAt = now; autoBuy(); }
      if ((p.consumables?.hpPotion || 0) > 0) {
        state._apPotionAt = now;
        ctx.usePotion();
      }
    }

    const hpAfter = d.maxHp > 0 ? p.hp / d.maxHp : 1;
    if (!retreating && hpAfter <= RETREAT_AT && !((p.consumables?.hpPotion || 0) > 0 && S().potion)) {
      retreating = true;
      ctx.showBanner("🛡️ [자동] 체력이 낮고 물약이 없어 성(안전지대)으로 후퇴합니다.", 3500);
    }
    if (retreating) {
      if (hpAfter >= RESUME_AT) { retreating = false; }
      else { doRetreat(); renderStatus(); return; }
    }

    // 🧪 전투 전 보충 (v0.486): 교전 중이 아니고 물약이 있으면 HP·MP를 70% 이상 채운 뒤에 다음 사냥감으로
    {
      const c = p.consumables || {};
      const mpNow = d.maxMp > 0 ? p.mp / d.maxMp : 1;
      const needHp = S().potion && hpAfter < POTION_AT && (c.hpPotion || 0) > 0;
      const needMp = S().useMp && mpNow < MP_POTION_AT && (c.mpPotion || 0) > 0;
      const inFight = Boolean(state.pendingTarget) || now < (state.inCombatUntil || 0) - 3500;
      if ((needHp || needMp) && !inFight) {
        renderStatus(`🧪 물약으로 ${needHp ? "HP" : ""}${needHp && needMp ? "·" : ""}${needMp ? "MP" : ""} 70% 보충 후 전투`);
        return;
      }
    }

    if (S().follow || demo) followCamera();
    if (S().loot && autoLoot()) { renderStatus(); return; }
    if (S().hunt) autoHunt(now, d);
    autoTravel(now);
    if (S().enchant && now - lastEnchantAt > ENCHANT_EVERY_MS) { lastEnchantAt = now; autoEnchant(); }
    if (S().harvest && now - lastEconAt > ECON_EVERY_MS) { lastEconAt = now; autoHarvest(); }
    if (S().build && now - lastBuildAt > BUILD_EVERY_MS) { lastBuildAt = now; autoBuild(); }
    renderStatus();
  }

  function followCamera() {
    // 캐릭터가 화면 가장자리로 가면 부드럽게 따라간다 (지도를 직접 움직이는 중이면 잠시 쉼)
    try {
      const m = ctx.map;
      const inner = m.getBounds().pad(-0.28);
      if (!inner.contains([state.pos.lat, state.pos.lng])) m.panTo([state.pos.lat, state.pos.lng], { animate: true, duration: 0.6 });
    } catch (_) {}
  }

  function anyBlockingModalOpen() {
    // 부활 창·튜토리얼 창 등 결정이 필요한 창이 떠 있으면 AI가 기다린다 (시범 중엔 무시)
    if (demo) return false;
    return Boolean(document.querySelector(".modal-bg.open"));
  }

  function trackSession() {
    const k = Number(state.player?.totalKills || 0);
    const g = Number(state.gpBalance || 0);
    if (lastKills == null) lastKills = k;
    if (lastGold == null) lastGold = g;
    if (on && k > lastKills) session.kills += k - lastKills;
    if (on && g > lastGold) session.gold += g - lastGold;
    lastKills = k;
    lastGold = g;
  }

  // ---------------- 사냥 ----------------
  function pickTarget() {
    const pos = state.pos;
    let best = null;
    let bestScore = Infinity;
    for (const m of state.monsters || []) {
      if (!m || m.dead || m.royalConvoy) continue;
      if (!Number.isFinite(m.lat) || !Number.isFinite(m.lng)) continue;
      if (S().stayInStartTile && huntTileKey && m.tileKey && m.tileKey !== huntTileKey) continue;
      const dist = ctx.distMeters(pos.lat, pos.lng, m.lat, m.lng);
      if (dist > HUNT_SCAN_M) continue;
      if (!ctx.canHuntMonster(m)) continue;
      const tier = Number(m.tpl?.tier || 1);
      const score = dist + (tier - 1) * 90 + (m.aggro ? -60 : 0);
      if (score < bestScore) { bestScore = score; best = m; }
    }
    return best;
  }

  function autoHunt(now, d) {
    const pt = state.pendingTarget;
    let target = null;
    if (pt?.kind === "monster") {
      target = (state.monsters || []).find((x) => x.id === pt.id && !x.dead) || null;
    } else if (pt) {
      return; // 내가 직접 지정한 다른 대상(성·유저 등)은 건드리지 않음
    }
    if (!target) {
      target = pickTarget();
      if (target) {
        ctx.attackMonster(target);
        if (state.pendingTarget?.kind === "monster") state.pendingTarget.auto = true;
      } else if (now - lastWanderAt > WANDER_EVERY_MS && state.pos.targetLat == null) {
        lastWanderAt = now;
        wander();
      }
    }
    if (target && (S().skills || S().buffs) && now - lastSkillAt > 900) {
      const dist = ctx.distMeters(state.pos.lat, state.pos.lng, target.lat, target.lng);
      const ids = ctx.getClassSkillIds() || [];
      for (const id of ids) {
        const sk = ctx.getSkill(id);
        if (!sk) continue;
        if (sk.kind === "buff") {
          if (!S().buffs || dist > 35) continue;
          if ((state.player._skillBuff?.until || 0) > now) continue; // 이미 버프 중
        } else if (!S().skills) { continue; } else if (sk.kind === "heal") {
          const hpR = state.player.hp / Math.max(1, d.maxHp);
          if (hpR > 0.55) continue;
        } else if (dist > (sk.radiusM || 0) * 0.9) continue;
        if ((state.skillCooldowns?.[id] || 0) > now) continue;
        const cost = ctx.skillMpCost(sk, d.maxMp);
        if (state.player.mp < cost + d.maxMp * 0.15) continue;
        if (sk.kind !== "heal" && sk.kind !== "buff" && ctx.otherPlayerNear(sk.radiusM || 0)) continue; // 광역 스킬로 다른 유저를 때리지 않도록
        lastSkillAt = now;
        ctx.castSkill(id);
        break;
      }
    }
  }

  // ---------------- 자동 구매 (상점 가격 그대로) ----------------
  function buyUpTo(have, rule, unitPrice, buyFn) {
    if (have >= rule.below) return false;
    const affordable = Math.floor(Number(state.gpBalance || 0) / unitPrice);
    const qty = Math.min(rule.qty, affordable);
    if (qty < rule.minQty) {
      if (!state._apBuyWarnAt || Date.now() - state._apBuyWarnAt > 120000) {
        state._apBuyWarnAt = Date.now();
        ctx.showBanner("🤖 [자동 구매] 골드가 부족해 소모품을 사지 못했습니다. 사냥으로 골드를 모으는 중…", 3500);
      }
      return false;
    }
    return buyFn(qty);
  }

  function autoBuy() {
    const c = state.player?.consumables || {};
    const s = S();
    // 생존 필수품부터: 빨간 물약 → 화살 → 파란 물약 → 정령탄 → 초록 물약
    if (s.buyHp && buyUpTo(c.hpPotion || 0, BUY_HP, 50, (q) => ctx.buyPotion("hpPotion", q))) return;
    if (s.buyArrow && ctx.usesBow() && buyUpTo(c.arrow || 0, BUY_ARROW, 10, (q) => ctx.buyAmmo("arrow", q))) return;
    if (s.buyMp && buyUpTo(c.mpPotion || 0, BUY_MP, 50, (q) => ctx.buyPotion("mpPotion", q))) return;
    if (s.buySoulshot && state.player?.soulshotEnabled !== false && buyUpTo(c.soulshot || 0, BUY_SOULSHOT, 10, (q) => ctx.buyAmmo("soulshot", q))) return;
    if (s.buyGreen && (c.greenPotion || 0) < 1 && state.gpBalance - GREEN_PACK_COST >= GREEN_GOLD_KEEP) ctx.buyPotion("greenPotion", 1);
  }

  // ---------------- 이동 보조: 말 탑승 · 초록 물약 ----------------
  function autoTravel(now) {
    if (state.pos.targetLat == null) return;
    const dist = ctx.distMeters(state.pos.lat, state.pos.lng, state.pos.targetLat, state.pos.targetLng);
    const p = state.player;
    if (S().mount && dist > MOUNT_DIST_M && state.gpBalance >= MOUNT_GOLD_MIN && ctx.canMountHorse() && now - lastMountAt > 15000) {
      lastMountAt = now;
      ctx.mountHorse();
    }
    if (S().useGreen && dist > GREEN_USE_DIST_M && (p.greenBuffUntil || 0) < now && (p.consumables?.greenPotion || 0) > 0 && now - lastGreenAt > 5000) {
      lastGreenAt = now;
      ctx.useGreenPotion();
    }
  }

  function wander() {
    // 주변에 사냥감이 없으면 처음 시작한 영지(또는 현재 영지) 안을 돌아다니며 몬스터를 찾는다
    if (ctx.isWalkModeOn()) return;
    const pt = ctx.randomHuntPoint(S().stayInStartTile ? huntTileKey : null);
    if (pt) ctx.moveTo(pt.lat, pt.lng);
  }

  function doRetreat() {
    if (state.pendingTarget?.kind === "monster") state.pendingTarget = null;
    const c = ctx.getCapitalCastle();
    if (!c) return;
    const dist = ctx.distMeters(state.pos.lat, state.pos.lng, c.lat, c.lng);
    if (dist > 60 && state.pos.targetLat == null && !ctx.isWalkModeOn()) ctx.moveTo(c.lat - 0.00035, c.lng);
  }

  // ---------------- 줍기 ----------------
  function autoLoot() {
    const loot = ctx.getGroundLoot() || [];
    if (!loot.length) return false;
    if (ctx.getNearbyLoot().length > 0) {
      const n = ctx.pickupLoot();
      if (n > 0) session.loots += n;
      return false;
    }
    if (state.pendingTarget?.kind === "monster") {
      const tm = state.monsters.find((x) => x.id === state.pendingTarget.id && !x.dead);
      if (tm && tm.aggro) return false; // 싸우는 중이면 마무리부터
    }
    if (ctx.isWalkModeOn() || state.pendingLootPick) return Boolean(state.pendingLootPick);
    let best = null, bd = Infinity;
    for (const g of loot) {
      if (S().stayInStartTile && huntTileKey && ctx.getTileKeyAt && ctx.getTileKeyAt(g.lat, g.lng) !== huntTileKey) continue;
      const dist = ctx.distMeters(state.pos.lat, state.pos.lng, g.lat, g.lng);
      if (dist < bd && dist <= LOOT_SCAN_M) { bd = dist; best = g; }
    }
    if (!best) return false;
    if (state.pendingTarget?.kind === "monster") state.pendingTarget = null;
    state.pendingLootPick = best.id;
    ctx.moveTo(best.lat, best.lng);
    if (state.pos.targetLat == null) { state.pendingLootPick = null; return false; }
    return true;
  }

  // ---------------- 성장 ----------------
  function autoAllocateStats() {
    const p = state.player;
    const plan = CLASS_STAT_PLAN[p.charClass] || CLASS_STAT_PLAN.valkyrie_knight;
    let i = Number(p._apStatIdx || 0);
    let guard = 0;
    while ((p.statPoints || 0) > 0 && guard++ < 200) {
      if (!ctx.allocateStat(plan[i % plan.length])) break;
      i++;
    }
    p._apStatIdx = i % plan.length;
    ctx.updateHUD();
    ctx.saveLocal();
  }

  function autoEnchant() {
    const p = state.player;
    const eq = p.equipment || {};
    const order = ["weapon", "armor", "helmet", "ring"];
    for (const slot of order) {
      const uid = eq[slot];
      if (!uid) continue;
      const item = (p.inventory || []).find((x) => x.uid === uid);
      if (!item) continue;
      const meta = ctx.getItemMeta(item.itemId);
      const realSlot = meta?.slot || slot;
      const info = ctx.getEnchantInfo(item.enchant || 0, realSlot);
      if (!info || info.max || !info.safe || info.rate < 1) continue; // 100% 성공 구간만!
      const scrollKey = realSlot === "weapon" ? "weaponScroll" : "armorScroll";
      if ((p.consumables?.[scrollKey] || 0) < info.stoneCost) continue;
      if (state.gpBalance - info.gpCost < ENCHANT_GOLD_KEEP) continue;
      const r = ctx.enchantSafe(item.uid);
      if (r?.ok && r.success) {
        session.enchants++;
        return r;
      }
    }
    return null;
  }

  // ---------------- 영지 경영 ----------------
  function autoHarvest() {
    let n = 0;
    for (const s of ctx.getMyStructures()) {
      if (s.type === "TREE" && ctx.isTreeFullyGrown(s)) {
        if (ctx.harvestTree(s)) { n++; session.harvests++; }
      } else if (s.type === "HARBOR") {
        ctx.claimHarbor(s);
      }
      if (n >= 3) break; // 한 번에 너무 많이 베지 않기
    }
  }

  async function autoBuild() {
    const cap = ctx.getCapitalTile();
    if (!cap) return false;
    const reserve = Number(S().buildReserve || 0);
    const mine = ctx.getMyStructures().filter((s) => s.tileKey === cap.tileKey);
    const count = (t) => mine.filter((s) => s.type === t).length;
    for (const step of BUILD_PLAN) {
      const spec = ctx.getStructureSpec(step.type);
      if (!spec) continue;
      if (count(step.type) >= Math.min(step.upTo, spec.maxPerTile || step.upTo)) continue;
      if (Number(spec.magicStoneCost || 0) > 0) continue;
      if (state.gpBalance - spec.costGp < reserve) return false; // 순서를 지키기 위해 다음 단계로 건너뛰지 않음
      const pt = ctx.findBuildSpot(cap.tileKey, step.type);
      if (!pt) return false;
      const ok = await ctx.buildAt(step.type, pt.lat, pt.lng);
      if (ok) session.builds++;
      return ok;
    }
    return false;
  }

  // ------------------------------------------------------------
  // 오프라인 보상
  // ------------------------------------------------------------
  function calcOfflineReward(awayMs, wasAuto) {
    const a = ap();
    const today = ctx.todayKey();
    if (a.offlineDay !== today) { a.offlineDay = today; a.offlineDayMs = 0; }
    const allow = Math.max(0, OFFLINE_DAILY_CAP_MS - a.offlineDayMs);
    const ms = Math.min(awayMs, OFFLINE_CAP_MS, allow);
    if (ms < OFFLINE_MIN_MS) return null;
    const tier = Math.max(1, Math.min(9, ctx.getHuntTier()));
    const tpls = ctx.getMonsterTemplatesOfTier(tier);
    const avgGp = tpls.length ? tpls.reduce((s, t) => s + Number(t.gp || 0), 0) / tpls.length : 12;
    const avgExp = tpls.length ? tpls.reduce((s, t) => s + Number(t.exp || 0), 0) / tpls.length : 150;
    const hours = ms / 3600000;
    const kills = Math.floor(hours * OFFLINE_KILLS_PER_HOUR * (wasAuto ? OFFLINE_AUTO_BONUS : 1));
    if (kills <= 0) return null;
    return {
      ms,
      kills,
      tier,
      gold: Math.round(kills * avgGp),
      exp: Math.round(kills * avgExp * OFFLINE_EXP_RATE),
      wasAuto,
      capped: awayMs > ms
    };
  }

  function offerOfflineReward(awayMs) {
    const a = ap();
    const wasAuto = Boolean(a.enabled);
    const r = calcOfflineReward(awayMs, wasAuto);
    if (!r) return;
    const h = Math.floor(r.ms / 3600000);
    const m = Math.floor((r.ms % 3600000) / 60000);
    const timeTxt = `${h > 0 ? `${h}시간 ` : ""}${m}분`;
    // 지급은 창을 띄우는 순간 확정(중복 지급 방지) — 창은 보여주기용
    a.offlineDayMs += r.ms;
    a.lastSeenAt = Date.now();
    const lv = ctx.grantReward(r.gold, r.exp);
    ctx.saveLocal();
    modal.innerHTML = `
      <div class="ap-card ap-offline" role="dialog" aria-label="오프라인 보상">
        <button type="button" class="ap-x" data-ap-close aria-label="닫기">✕</button>
        <div class="ap-big">🤖💤</div>
        <h3>자리를 비운 ${timeTxt} 동안 AI가 사냥했어요!</h3>
        <div class="ap-reward">
          <div><span>👹 처치</span><b>${r.kills.toLocaleString()}마리 (T${r.tier})</b></div>
          <div><span>🪙 골드</span><b>+${r.gold.toLocaleString()}</b></div>
          <div><span>⭐ 경험치</span><b>+${r.exp.toLocaleString()}${lv > 0 ? ` · 🎉 Lv +${lv}` : ""}</b></div>
        </div>
        <p class="ap-note">${r.wasAuto ? "🤖 자동 모드를 켜고 떠나서 보상 ×1.5 적용!" : "💡 다음엔 🤖 AUTO를 켜고 떠나면 보상이 ×1.5!"} · 최대 8시간치까지 쌓입니다${r.capped ? " (이번엔 상한에 도달)" : ""}.</p>
        <div class="ap-actions">
          <button type="button" class="ap-b gold" data-ap-claim>🎁 보상 받고 ${on ? "계속 자동 사냥" : "자동 사냥 켜기"}</button>
          <button type="button" class="ap-b" data-ap-close2>보상만 받기</button>
        </div>
      </div>`;
    modal.classList.add("open");
    ctx.SFX?.enchantOk?.();
    const close = () => modal.classList.remove("open");
    modal.querySelector("[data-ap-close]").onclick = close;
    modal.querySelector("[data-ap-close2]").onclick = close;
    modal.querySelector("[data-ap-claim]").onclick = () => { close(); if (!on) setOn(true); };
  }

  // 백그라운드에서 돌아왔을 때도 오래 비웠으면 보상
  document.addEventListener("visibilitychange", () => {
    if (!booted) return;
    if (document.hidden) {
      hiddenSince = Date.now();
      ap().lastSeenAt = hiddenSince;
      ctx.saveLocal();
    } else if (hiddenSince) {
      const away = Date.now() - Math.max(hiddenSince, ap().lastSeenAt || 0);
      hiddenSince = 0;
      if (away >= OFFLINE_MIN_MS) offerOfflineReward(away);
      ap().lastSeenAt = Date.now();
    }
  });

  // ------------------------------------------------------------
  // 신규 유저 AI 시범 플레이 (튜토리얼)
  // ------------------------------------------------------------
  const DEMO_STEPS = [
    { key: "hunt", icon: "👹", title: "1. 몬스터 사냥", txt: "AI가 가장 가까운 약한 몬스터를 찾아가 공격합니다. 직접 할 땐 몬스터를 누르기만 하면 돼요.", until: (st) => st.kills >= 2, maxMs: 30000 },
    { key: "loot", icon: "🖐️", title: "2. 전리품 줍기", txt: "몬스터가 떨어뜨린 물약·마법서·장비를 줍습니다. 직접 할 땐 F 키나 🖐️ 줍기 버튼!", until: (st) => st.loots >= 1, maxMs: 14000 },
    { key: "enchant", icon: "✨", title: "3. 장비 강화", txt: "무기는 +5, 방어구는 +3까지 100% 성공해요. 자동 모드는 이 안전 구간까지만 강화합니다.", action: "enchant", maxMs: 6000 },
    { key: "estate", icon: "🌳", title: "4. 영지 경영", txt: "내 수도의 돈나무·금광은 자리를 비워도 골드가 쌓여요. 자동 모드는 골드가 남으면 돈나무·금광·타워를 알아서 지어 줍니다.", action: "estate", maxMs: 7000 },
    { key: "offline", icon: "💤", title: "5. 자리 비움 보상", txt: "게임을 꺼도 최대 8시간치 사냥 보상이 쌓여요. 🤖 AUTO를 켜고 떠나면 ×1.5!", maxMs: 6500 }
  ];

  function startDemo() {
    if (!ctx.isReady()) return;
    const base = { kills: Number(state.player?.totalKills || 0), loots: session.loots };
    demo = { idx: 0, stepAt: Date.now(), base, wasOn: on, acted: false };
    if (!on) setOn(true, true);
    pausedUntil = 0;
    ap().demoDone = true;
    ctx.saveLocal();
    renderCoach();
  }

  function demoTick(now) {
    const step = DEMO_STEPS[demo.idx];
    if (!step) return;
    const st = { kills: Number(state.player?.totalKills || 0) - demo.base.kills, loots: session.loots - demo.base.loots };
    if (!demo.acted && step.action) {
      demo.acted = true;
      if (step.action === "enchant") {
        const r = autoEnchant();
        if (r?.ok) demo.note = `→ ${r.msg || "강화 성공!"}`;
        else demo.note = "→ 지금은 마법서나 골드가 부족해 다음에 자동으로 진행합니다.";
      } else if (step.action === "estate") {
        autoHarvest();
        autoBuild().then((ok) => {
          if (!demo) return;
          demo.note = ok ? "→ 골드 여유분으로 시설을 하나 배치했어요!" : "→ 지금은 골드를 모으는 중! 넉넉해지면 자동으로 지어요.";
          renderCoach();
        });
      }
      renderCoach();
    }
    const done = step.until ? step.until(st) : false;
    if (done || now - demo.stepAt > step.maxMs) {
      demo.idx++;
      demo.stepAt = now;
      demo.acted = false;
      demo.note = "";
      if (demo.idx >= DEMO_STEPS.length) { finishDemo(); return; }
      renderCoach();
    } else if (now % 2000 < TICK_MS) renderCoach();
  }

  function renderCoach() {
    if (!demo) { coach.classList.remove("show"); return; }
    if (demo.idx >= DEMO_STEPS.length) return;
    const step = DEMO_STEPS[demo.idx];
    const left = Math.max(0, Math.ceil((step.maxMs - (Date.now() - demo.stepAt)) / 1000));
    coach.innerHTML = `
      <div class="ap-coach-head"><span>🎬 AI 시범 플레이</span><button type="button" data-ap-skip>건너뛰기 ✕</button></div>
      <div class="ap-dots">${DEMO_STEPS.map((s, i) => `<i class="${i < demo.idx ? "done" : i === demo.idx ? "cur" : ""}">${s.icon}</i>`).join("")}</div>
      <b>${step.icon} ${step.title}</b>
      <p>${step.txt}</p>
      ${demo.note ? `<p class="ap-coach-note">${demo.note}</p>` : ""}
      <small>${step.until ? "AI가 직접 보여주는 중…" : `${left}초 후 다음`}</small>`;
    coach.classList.add("show");
    coach.querySelector("[data-ap-skip]").onclick = () => finishDemo(true);
  }

  function finishDemo(skipped = false) {
    const wasOn = demo?.wasOn;
    demo = null;
    coach.classList.remove("show");
    modal.innerHTML = `
      <div class="ap-card" role="dialog" aria-label="시범 플레이 완료">
        <button type="button" class="ap-x" data-ap-close aria-label="닫기">✕</button>
        <div class="ap-big">🤖</div>
        <h3>${skipped ? "시범 플레이를 건너뛰었어요" : "시범 플레이 끝!"}</h3>
        <p>화면 왼쪽 아래 <b>🤖 AUTO</b> 버튼으로 언제든 자동 플레이를 켜고 끌 수 있어요. 길게 누르면 무엇을 자동으로 할지 고를 수 있습니다.</p>
        <p class="ap-note">🛡️ 자동 모드는 다른 유저를 공격하지 않고, 장비가 부서질 수 있는 강화나 마정석 사용도 하지 않아요.</p>
        <div class="ap-actions">
          <button type="button" class="ap-b gold" data-ap-keep>🤖 자동 플레이 계속 켜두기</button>
          <button type="button" class="ap-b" data-ap-manual>✋ 직접 해볼게요</button>
        </div>
      </div>`;
    modal.classList.add("open");
    modal.querySelector("[data-ap-close]").onclick = () => modal.classList.remove("open");
    modal.querySelector("[data-ap-keep]").onclick = () => { modal.classList.remove("open"); if (!on) setOn(true); else ctx.showBanner("🤖 자동 플레이를 계속합니다!", 2500, "ok"); };
    modal.querySelector("[data-ap-manual]").onclick = () => { modal.classList.remove("open"); if (on && !wasOn) setOn(false, true); ctx.showBanner("✋ 직접 플레이! 몬스터를 눌러 사냥해 보세요. 🤖 AUTO는 왼쪽 아래에 있어요.", 4000); };
  }

  function offerDemoWhenClear(tries = 0) {
    // 환영 창 등이 닫힐 때까지 기다렸다가 시범 플레이 제안
    if (!ctx.isReady() || ap().demoDone) return;
    if (document.querySelector(".modal-bg.open") || modal.classList.contains("open")) {
      if (tries < 120) setTimeout(() => offerDemoWhenClear(tries + 1), 1500);
      return;
    }
    modal.innerHTML = `
      <div class="ap-card" role="dialog" aria-label="AI 시범 플레이">
        <div class="ap-big">🤖⚔️</div>
        <h3>AI가 먼저 시범을 보여드릴까요?</h3>
        <p>약 1분 동안 AI가 직접 <b>사냥 → 전리품 줍기 → 장비 강화 → 영지 경영</b>을 보여드려요. 보는 동안 얻은 골드·아이템은 모두 내 것!</p>
        <div class="ap-actions">
          <button type="button" class="ap-b gold" data-ap-go>🎬 시범 보기</button>
          <button type="button" class="ap-b" data-ap-no>괜찮아요, 직접 할게요</button>
        </div>
      </div>`;
    modal.classList.add("open");
    modal.querySelector("[data-ap-go]").onclick = () => { modal.classList.remove("open"); startDemo(); };
    modal.querySelector("[data-ap-no]").onclick = () => {
      modal.classList.remove("open");
      ap().demoDone = true;
      ctx.saveLocal();
      ctx.showBanner("💡 언제든 왼쪽 아래 🤖 AUTO 버튼으로 AI 자동 플레이를 켤 수 있어요!", 4500);
    };
  }

  // ------------------------------------------------------------
  // myworld-app.js 가 월드 시작 직후 호출
  // ------------------------------------------------------------
  function onWorldStarted({ isNewPlayer = false } = {}) {
    // 서버 캐릭터·시설이 들어올 시간을 조금 준다
    setTimeout(() => {
      if (!ctx.isReady()) return;
      booted = true;
      btn.style.display = "";
      const a = ap();
      const now = Date.now();
      const away = a.lastSeenAt > 0 ? now - a.lastSeenAt : 0;
      const resumeAuto = Boolean(a.enabled);
      a.lastSeenAt = now;
      lastSeenSaveAt = now;
      if (!isNewPlayer && away >= OFFLINE_MIN_MS) offerOfflineReward(away);
      if (resumeAuto) setOn(true, true);
      if (isNewPlayer || (!a.demoDone && Number(state.player?.level || 1) <= 3 && Number(state.player?.totalKills || 0) < 15)) {
        setTimeout(() => offerDemoWhenClear(), 2500);
      }
      ctx.saveLocal();
    }, 5000);
  }

  return {
    onWorldStarted,
    isOn: () => on,
    setOn,
    startDemo,
    openSettings,
    // 콘솔 테스트용: __autoPlay.testOffline(3) → 3시간 비운 것으로 계산
    testOffline: (hours = 2) => offerOfflineReward(hours * 3600000)
  };
}

function injectStyles() {
  if (document.getElementById("autoPlayStyles")) return;
  const css = `
  .ap-btn { position: fixed; left: 10px; bottom: calc(78px + env(safe-area-inset-bottom)); z-index: 1150;
    display: inline-flex; align-items: center; gap: 5px; padding: 7px 10px 7px 9px; border-radius: 999px;
    background: rgba(10,15,28,0.92); border: 1px solid rgba(255,255,255,0.22); color: #e2e8f0;
    font: 800 12px/1 system-ui, -apple-system, "Noto Sans KR", sans-serif; letter-spacing: .04em; cursor: pointer;
    box-shadow: 0 6px 20px rgba(0,0,0,.5); -webkit-tap-highlight-color: transparent; user-select: none; }
  .ap-btn .ap-ico { font-size: 17px; filter: grayscale(.6); }
  .ap-btn .ap-gear { font-size: 12px; opacity: .75; padding-left: 4px; border-left: 1px solid rgba(255,255,255,.18); margin-left: 2px; }
  .ap-btn.on { background: linear-gradient(135deg, #0ea5e9, #6366f1); border-color: #a5b4fc; color: #fff;
    box-shadow: 0 0 0 2px rgba(56,189,248,.35), 0 6px 22px rgba(99,102,241,.55); animation: apPulse 1.8s ease-in-out infinite; }
  .ap-btn.on .ap-ico { filter: none; }
  @keyframes apPulse { 50% { box-shadow: 0 0 0 6px rgba(56,189,248,.12), 0 6px 22px rgba(99,102,241,.55); } }
  .ap-status { position: fixed; left: 10px; bottom: calc(118px + env(safe-area-inset-bottom)); z-index: 1149; display: none;
    flex-direction: column; gap: 2px; padding: 6px 10px; border-radius: 10px; background: rgba(15,23,42,.88);
    border: 1px solid rgba(56,189,248,.45); color: #e0f2fe; font: 600 11px/1.35 system-ui, "Noto Sans KR", sans-serif;
    max-width: min(260px, calc(100vw - 20px)); pointer-events: none; }
  .ap-status.show { display: flex; }
  .ap-status b { color: #7dd3fc; font-weight: 800; }
  .ap-status span { color: #cbd5e1; font-size: 10.5px; }
  .ap-modal-bg { position: fixed; inset: 0; z-index: 2600; display: none; align-items: center; justify-content: center;
    background: rgba(2,6,23,.62); backdrop-filter: blur(3px); padding: 14px; }
  .ap-modal-bg.open { display: flex; }
  .ap-card { position: relative; width: min(420px, 100%); max-height: calc(100vh - 28px); overflow-y: auto;
    background: linear-gradient(180deg, #0f172a, #111827); color: #e2e8f0; border: 1px solid rgba(148,163,184,.35);
    border-radius: 16px; padding: 18px 16px 14px; box-shadow: 0 20px 60px rgba(0,0,0,.6);
    font: 500 13px/1.55 system-ui, -apple-system, "Noto Sans KR", sans-serif; }
  .ap-card h3 { margin: 0 0 8px; font-size: 16px; color: #f8fafc; }
  .ap-card p { margin: 0 0 8px; }
  .ap-card .ap-big { font-size: 34px; text-align: center; margin-bottom: 4px; }
  .ap-card .ap-x { position: absolute; top: 8px; right: 8px; width: 30px; height: 30px; border-radius: 8px; border: 1px solid rgba(255,255,255,.18);
    background: rgba(255,255,255,.06); color: #e2e8f0; cursor: pointer; font-size: 14px; }
  .ap-note { color: #94a3b8; font-size: 12px; }
  .ap-row { display: flex; gap: 10px; align-items: flex-start; padding: 7px 4px; border-bottom: 1px solid rgba(255,255,255,.06); cursor: pointer; }
  .ap-row input[type=checkbox] { width: 18px; height: 18px; margin-top: 2px; accent-color: #38bdf8; flex: 0 0 auto; }
  .ap-row span { display: flex; flex-direction: column; }
  .ap-row small { color: #94a3b8; font-size: 11px; }
  .ap-row.ap-num { justify-content: space-between; align-items: center; cursor: default; }
  .ap-row.ap-num input { width: 96px; padding: 6px 8px; border-radius: 8px; border: 1px solid rgba(255,255,255,.2); background: #0b1220; color: #fde047; font-weight: 800; text-align: right; }
  .ap-sec { margin: 12px 0 2px; padding-top: 8px; border-top: 1px solid rgba(255,255,255,.12); color: #7dd3fc; font-weight: 800; font-size: 12.5px; }
  .ap-safe { margin: 10px 0 4px; padding: 8px 10px; border-radius: 10px; background: rgba(34,197,94,.1); border: 1px solid rgba(34,197,94,.35); color: #bbf7d0; font-size: 12px; }
  .ap-actions { display: flex; flex-direction: column; gap: 7px; margin-top: 12px; }
  .ap-b { padding: 10px 12px; border-radius: 11px; border: 1px solid rgba(255,255,255,.18); background: rgba(255,255,255,.07);
    color: #e2e8f0; font-weight: 800; font-size: 13px; cursor: pointer; }
  .ap-b.gold { background: linear-gradient(135deg, #facc15, #f59e0b); color: #1c1203; border-color: #fde68a; }
  .ap-reward { display: grid; gap: 6px; margin: 10px 0; }
  .ap-reward div { display: flex; justify-content: space-between; padding: 8px 10px; border-radius: 10px; background: rgba(250,204,21,.08); border: 1px solid rgba(250,204,21,.3); }
  .ap-reward b { color: #fde047; }
  .ap-coach { position: fixed; top: calc(70px + env(safe-area-inset-top)); left: 50%; transform: translateX(-50%) translateY(-8px); z-index: 1500;
    width: min(360px, calc(100vw - 20px)); padding: 10px 12px; border-radius: 14px; background: rgba(15,23,42,.94);
    border: 1px solid rgba(56,189,248,.55); color: #e2e8f0; box-shadow: 0 12px 34px rgba(0,0,0,.55);
    font: 500 12.5px/1.5 system-ui, "Noto Sans KR", sans-serif; opacity: 0; pointer-events: none; transition: opacity .25s, transform .25s; }
  .ap-coach.show { opacity: 1; transform: translateX(-50%); pointer-events: auto; }
  .ap-coach b { display: block; color: #7dd3fc; font-size: 14px; margin: 4px 0 2px; }
  .ap-coach p { margin: 0 0 4px; }
  .ap-coach small { color: #94a3b8; }
  .ap-coach .ap-coach-note { color: #fde68a; }
  .ap-coach-head { display: flex; justify-content: space-between; align-items: center; font-weight: 800; color: #f8fafc; }
  .ap-coach-head button { border: 0; background: rgba(255,255,255,.08); color: #cbd5e1; border-radius: 8px; padding: 3px 8px; font-size: 11px; cursor: pointer; }
  .ap-dots { display: flex; gap: 4px; margin-top: 6px; }
  .ap-dots i { font-style: normal; font-size: 13px; padding: 2px 5px; border-radius: 7px; background: rgba(255,255,255,.06); opacity: .45; }
  .ap-dots i.done { opacity: .9; background: rgba(34,197,94,.18); }
  .ap-dots i.cur { opacity: 1; background: rgba(56,189,248,.25); outline: 1px solid #38bdf8; }
  @media (max-width: 600px) {
    .ap-btn { bottom: calc(100px + env(safe-area-inset-bottom)); padding: 6px 9px 6px 8px; font-size: 11px; }
    .ap-status { bottom: calc(138px + env(safe-area-inset-bottom)); }
  }
  @media (prefers-reduced-motion: reduce) { .ap-btn.on { animation: none; } }
  `;
  const style = document.createElement("style");
  style.id = "autoPlayStyles";
  style.textContent = css;
  document.head.appendChild(style);
}
