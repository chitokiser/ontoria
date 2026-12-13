// ============================================================
// 🏦 수도 영지 캐슬 창고 시스템 (Capital Castle Warehouse · v0.370)
//  - 자기 수도 영지(isCapital) 캐슬에 장비 및 소모품을 안전하게 보관/인출
//  - 보관 한도: 캐슬 레벨 비례 (기본 Lv.1 = 50칸, Lv.N = 50 × N칸, 최대 Lv.10 = 500칸)
//  - 사망 시 창고 보관 아이템은 절대 드롭되지 않음 (안전 보관)
//  - 💎 마정석은 마이페이지/클라우드 원장과 직접 연동되므로 캐릭터 금고에 자동 유지
// ============================================================

export const WAREHOUSE_BASE_SLOTS = 50;

export const WAREHOUSE_CONSUMABLES = [
  { key: "hpPotion",      name: "빨간 물약",      icon: "❤️",  img: "../assets/images/worldmap/item/hp.png" },
  { key: "mpPotion",      name: "파란 물약",      icon: "💙",  img: "../assets/images/worldmap/item/mp.png" },
  { key: "greenPotion",   name: "초록 물약",      icon: "🧪",  img: "../assets/images/worldmap/item/treebooster.png" },
  { key: "bravePotion",   name: "용기의 물약",    icon: "🔥",  img: "../assets/images/worldmap/item/hp.png" },
  { key: "soulshot",      name: "정령탄",         icon: "⚡",  img: "../assets/images/worldmap/item/gem.png" },
  { key: "arrow",         name: "화살",           icon: "🏹",  img: "../assets/images/worldmap/item/sword.png" },
  { key: "weaponScroll",  name: "무기 마법서",    icon: "📜",  img: "../assets/images/worldmap/item/scroll.png" },
  { key: "armorScroll",   name: "갑옷 마법서",    icon: "🛡️", img: "../assets/images/worldmap/item/scroll.png" },
  { key: "protectScroll", name: "보호 주문서",    icon: "✨",  img: "../assets/images/worldmap/item/scroll.png" }
];

const GRADE_COLOR = {
  common: "#cbd5e1",
  rare: "#38bdf8",
  epic: "#c084fc",
  legend: "#facc15"
};

export function ensureCastleWarehouse(player) {
  if (!player) return { gears: [], consumables: {} };
  if (!player.castleWarehouse || typeof player.castleWarehouse !== "object") {
    player.castleWarehouse = { gears: [], consumables: {} };
  }
  if (!Array.isArray(player.castleWarehouse.gears)) player.castleWarehouse.gears = [];
  if (!player.castleWarehouse.consumables || typeof player.castleWarehouse.consumables !== "object") {
    player.castleWarehouse.consumables = {};
  }
  return player.castleWarehouse;
}

export function getWarehouseCapacity(castleLevel = 1) {
  const lv = Math.max(1, Math.min(10, Math.floor(Number(castleLevel) || 1)));
  return WAREHOUSE_BASE_SLOTS * lv;
}

export function getWarehouseUsedSlots(warehouse) {
  if (!warehouse) return 0;
  const gearCnt = Array.isArray(warehouse.gears) ? warehouse.gears.length : 0;
  const consCnt = Object.values(warehouse.consumables || {}).filter((v) => Number(v) > 0).length;
  return gearCnt + consCnt;
}

export function initCastleWarehouse(ctx) {
  const {
    state,
    ITEM_CATALOG,
    isEquipped,
    getBagLimit,
    latLngToTile,
    TILE_ZOOM,
    updateHUD,
    saveLocal,
    syncProfileToSupabase,
    showBanner,
    notifyError,
    SFX,
    warpToCapital
  } = ctx;

  let activeTab = "deposit"; // "deposit" | "withdraw"

  function getMyCapitalTerritory() {
    const list = Object.values(state.territories || {});
    return list.find((t) => t && t.ownerId === state.userId && t.isCapital)
      || list.find((t) => t && t.ownerId === state.userId)
      || null;
  }

  function isInCapitalTile(cap) {
    if (!cap || !state.pos) return false;
    try {
      const curKey = latLngToTile(state.pos.lat, state.pos.lng, TILE_ZOOM).key;
      return curKey === cap.tileKey;
    } catch (_) {
      return false;
    }
  }

  function ensureModal() {
    let modal = document.getElementById("castleWarehouseModal");
    if (modal) return modal;
    modal = document.createElement("div");
    modal.id = "castleWarehouseModal";
    modal.className = "modal-bg";
    modal.style.zIndex = "2600";
    modal.innerHTML = `
      <div class="modal-card" style="max-width:560px;width:94vw;max-height:86vh;display:flex;flex-direction:column;">
        <button type="button" class="modal-x-btn" id="cwCloseX" aria-label="닫기">✕</button>
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
          <span style="font-size:22px;">🏦</span>
          <div>
            <h3 id="cwTitle" style="margin:0;font-size:16px;color:#fef08a;">수도 캐슬 창고</h3>
            <div id="cwSub" style="font-size:11px;color:#94a3b8;">캐슬 레벨 비례 보관함 · 기본 50칸 (사망 시 안전 보관)</div>
          </div>
        </div>
        <div id="cwCapBar" style="margin:6px 0 8px;padding:8px 10px;border-radius:10px;background:rgba(15,23,42,0.75);border:1px solid rgba(56,189,248,0.35);"></div>
        <div id="cwLocNotice" style="display:none;margin-bottom:8px;padding:8px 10px;border-radius:10px;background:rgba(245,158,11,0.14);border:1px solid rgba(250,204,21,0.5);font-size:11.5px;color:#fef08a;align-items:center;justify-content:space-between;gap:8px;"></div>
        <div style="display:flex;gap:6px;margin-bottom:8px;">
          <button type="button" class="m-mini" id="cwTabDeposit" style="flex:1;min-height:36px;font-weight:800;">📥 창고에 맡기기 (내 가방)</button>
          <button type="button" class="m-mini" id="cwTabWithdraw" style="flex:1;min-height:36px;font-weight:800;">📤 창고에서 꺼내기</button>
        </div>
        <div id="cwBody" style="flex:1;overflow-y:auto;padding-right:2px;display:flex;flex-direction:column;gap:8px;"></div>
        <div style="margin-top:8px;font-size:10.5px;color:#94a3b8;text-align:center;">
          💡 캐슬 레벨을 올릴수록 보관 가능 슬롯이 <b>+50칸씩</b> 늘어납니다 (Lv.1: 50칸 → Lv.10: 500칸) · 💎마정석은 계정 금고에 자동 안전 보관
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector("#cwCloseX").onclick = () => modal.classList.remove("open");
    modal.addEventListener("click", (e) => { if (e.target === modal) modal.classList.remove("open"); });
    modal.querySelector("#cwTabDeposit").onclick = () => { activeTab = "deposit"; render(); };
    modal.querySelector("#cwTabWithdraw").onclick = () => { activeTab = "withdraw"; render(); };
    return modal;
  }

  function depositGear(uid) {
    const p = state.player;
    const cap = getMyCapitalTerritory();
    if (!p || !cap) return;
    if (!isInCapitalTile(cap)) { notifyError?.("수도 영지 안에서만 창고에 맡길 수 있습니다."); return; }
    if (isEquipped?.(p, uid)) { notifyError?.("장착 중인 장비는 해제 후 창고에 맡길 수 있습니다."); return; }
    const wh = ensureCastleWarehouse(p);
    const maxSlots = getWarehouseCapacity(cap.castleLevel || 1);
    if (getWarehouseUsedSlots(wh) >= maxSlots) {
      notifyError?.(`창고가 가득 찼습니다! (${maxSlots}칸) 수도 캐슬을 업그레이드하면 +50칸씩 늘어납니다.`);
      return;
    }
    const idx = (p.inventory || []).findIndex((it) => it && it.uid === uid);
    if (idx < 0) return;
    const [item] = p.inventory.splice(idx, 1);
    wh.gears.push({ uid: item.uid, itemId: item.itemId, enchant: item.enchant || 0 });
    const meta = ITEM_CATALOG?.[item.itemId];
    SFX?.drop?.();
    showBanner?.(`🏦 [${meta?.name || "장비"}${item.enchant ? ` +${item.enchant}` : ""}] 창고에 보관했습니다.`, 2600, "ok");
    persistAndRender();
  }

  function withdrawGear(uid) {
    const p = state.player;
    const cap = getMyCapitalTerritory();
    if (!p || !cap) return;
    if (!isInCapitalTile(cap)) { notifyError?.("수도 영지 안에서만 창고에서 꺼낼 수 있습니다."); return; }
    const bagLimit = typeof getBagLimit === "function" ? getBagLimit() : 24;
    if (!Array.isArray(p.inventory)) p.inventory = [];
    if (p.inventory.length >= bagLimit) {
      notifyError?.(`🎒 내 가방이 가득 찼습니다 (${bagLimit}칸)! 가방을 비운 뒤 꺼내세요.`);
      return;
    }
    const wh = ensureCastleWarehouse(p);
    const idx = wh.gears.findIndex((it) => it && it.uid === uid);
    if (idx < 0) return;
    const [item] = wh.gears.splice(idx, 1);
    const usedUids = new Set([...p.inventory.map((x) => x?.uid), ...Object.values(p.equipment || {})].filter(Boolean));
    const safeUid = item.uid && !usedUids.has(item.uid) ? item.uid : `wh_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    p.inventory.push({ uid: safeUid, itemId: item.itemId, enchant: item.enchant || 0 });
    const meta = ITEM_CATALOG?.[item.itemId];
    SFX?.drop?.();
    showBanner?.(`📤 [${meta?.name || "장비"}${item.enchant ? ` +${item.enchant}` : ""}] 가방으로 꺼냈습니다.`, 2600, "ok");
    persistAndRender();
  }

  function depositConsumable(key, qty) {
    const p = state.player;
    const cap = getMyCapitalTerritory();
    if (!p || !cap) return;
    if (!isInCapitalTile(cap)) { notifyError?.("수도 영지 안에서만 창고에 맡길 수 있습니다."); return; }
    if (!p.consumables) p.consumables = {};
    const have = Math.floor(Number(p.consumables[key] || 0));
    const amt = Math.min(have, Math.max(0, Math.floor(Number(qty) || 0)));
    if (amt <= 0) return;
    const wh = ensureCastleWarehouse(p);
    const alreadyHas = Number(wh.consumables[key] || 0) > 0;
    const maxSlots = getWarehouseCapacity(cap.castleLevel || 1);
    if (!alreadyHas && getWarehouseUsedSlots(wh) >= maxSlots) {
      notifyError?.(`창고가 가득 찼습니다! (${maxSlots}칸) 수도 캐슬을 업그레이드하세요.`);
      return;
    }
    p.consumables[key] = have - amt;
    wh.consumables[key] = (Number(wh.consumables[key] || 0)) + amt;
    const meta = WAREHOUSE_CONSUMABLES.find((c) => c.key === key);
    SFX?.drop?.();
    showBanner?.(`🏦 ${meta?.icon || ""} ${meta?.name || key} ×${amt.toLocaleString()} 창고에 보관했습니다.`, 2400, "ok");
    persistAndRender();
  }

  function withdrawConsumable(key, qty) {
    const p = state.player;
    const cap = getMyCapitalTerritory();
    if (!p || !cap) return;
    if (!isInCapitalTile(cap)) { notifyError?.("수도 영지 안에서만 창고에서 꺼낼 수 있습니다."); return; }
    const wh = ensureCastleWarehouse(p);
    const have = Math.floor(Number(wh.consumables[key] || 0));
    const amt = Math.min(have, Math.max(0, Math.floor(Number(qty) || 0)));
    if (amt <= 0) return;
    wh.consumables[key] = have - amt;
    if (wh.consumables[key] <= 0) delete wh.consumables[key];
    if (!p.consumables) p.consumables = {};
    p.consumables[key] = (Number(p.consumables[key] || 0)) + amt;
    const meta = WAREHOUSE_CONSUMABLES.find((c) => c.key === key);
    SFX?.drop?.();
    showBanner?.(`📤 ${meta?.icon || ""} ${meta?.name || key} ×${amt.toLocaleString()} 가방으로 꺼냈습니다.`, 2400, "ok");
    persistAndRender();
  }

  function persistAndRender() {
    updateHUD?.();
    saveLocal?.();
    try { syncProfileToSupabase?.(); } catch (_) {}
    render();
  }

  function render() {
    const modal = ensureModal();
    const p = state.player;
    const cap = getMyCapitalTerritory();
    if (!p || !cap) return;
    const wh = ensureCastleWarehouse(p);
    const lv = Math.max(1, Math.min(10, Number(cap.castleLevel || 1)));
    const maxSlots = getWarehouseCapacity(lv);
    const usedSlots = getWarehouseUsedSlots(wh);
    const pct = Math.min(100, Math.round((usedSlots / Math.max(1, maxSlots)) * 100));
    const inCap = isInCapitalTile(cap);

    modal.querySelector("#cwTitle").textContent = `🏦 ${cap.cityName || "본진(수도)"} 캐슬 창고 (Lv.${lv})`;
    modal.querySelector("#cwSub").textContent = `수도 캐슬 Lv.${lv} × 50칸 = 최대 ${maxSlots.toLocaleString()}칸 보관 (사망 시 안전 보관)`;
    modal.querySelector("#cwCapBar").innerHTML = `
      <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800;margin-bottom:5px;">
        <span style="color:#bae6fd;">보관 현황</span>
        <span style="color:${usedSlots >= maxSlots ? "#fb7185" : "#fde047"};">${usedSlots} / ${maxSlots} 칸 (${pct}%)</span>
      </div>
      <div style="height:7px;border-radius:999px;background:rgba(148,163,184,0.2);overflow:hidden;">
        <div style="height:100%;width:${pct}%;background:${usedSlots >= maxSlots ? "#f43f5e" : "linear-gradient(90deg,#38bdf8,#facc15)"};transition:width 0.2s;"></div>
      </div>
    `;

    const locEl = modal.querySelector("#cwLocNotice");
    if (!inCap) {
      locEl.style.display = "flex";
      locEl.innerHTML = `
        <span>⚠️ 현재 수도 영지 밖에 있어 <b>열람만 가능</b>합니다. 맡기기/꺼내기는 수도 영지 안에서 가능합니다.</span>
        <button type="button" class="m-mini" id="cwWarpCapBtn" style="white-space:nowrap;border-color:#facc15;color:#fef08a;">⚡ 수도 워프</button>
      `;
      const wb = locEl.querySelector("#cwWarpCapBtn");
      if (wb) wb.onclick = () => { modal.classList.remove("open"); warpToCapital?.(cap); };
    } else {
      locEl.style.display = "none";
    }

    const depBtn = modal.querySelector("#cwTabDeposit");
    const witBtn = modal.querySelector("#cwTabWithdraw");
    depBtn.style.background = activeTab === "deposit" ? "rgba(56,189,248,0.28)" : "rgba(15,23,42,0.7)";
    depBtn.style.borderColor = activeTab === "deposit" ? "#38bdf8" : "rgba(148,163,184,0.35)";
    witBtn.style.background = activeTab === "withdraw" ? "rgba(250,204,21,0.24)" : "rgba(15,23,42,0.7)";
    witBtn.style.borderColor = activeTab === "withdraw" ? "#facc15" : "rgba(148,163,184,0.35)";

    const body = modal.querySelector("#cwBody");
    const disAttr = inCap ? "" : "disabled";

    if (activeTab === "deposit") {
      const looseGears = (p.inventory || []).filter((it) => it && !isEquipped?.(p, it.uid));
      const consList = WAREHOUSE_CONSUMABLES.filter((c) => Math.floor(Number(p.consumables?.[c.key] || 0)) > 0);
      let html = `<div style="font-size:11.5px;font-weight:800;color:#7dd3fc;">⚔️ 내 가방 미장착 장비 (${looseGears.length}개)</div>`;
      if (!looseGears.length) {
        html += `<div style="font-size:11.5px;color:#64748b;padding:8px;background:rgba(15,23,42,0.45);border-radius:8px;">맡길 수 있는 미장착 장비가 없습니다.</div>`;
      } else {
        html += `<div style="display:flex;flex-direction:column;gap:5px;">`;
        for (const it of looseGears) {
          const meta = ITEM_CATALOG?.[it.itemId] || { name: it.itemId, icon: "🎒", grade: "common" };
          const col = GRADE_COLOR[meta.grade] || "#e2e8f0";
          html += `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;border-radius:9px;background:rgba(15,23,42,0.7);border:1px solid rgba(148,163,184,0.22);">
              <div style="font-size:12.5px;font-weight:800;color:${col};">${meta.icon || "🎒"} ${meta.name}${it.enchant ? ` <span style="color:#fde047;">+${it.enchant}</span>` : ""}</div>
              <button type="button" class="m-mini cw-dep-gear" data-uid="${it.uid}" ${disAttr} style="min-height:30px;padding:0 10px;border-color:#38bdf8;color:#bae6fd;">📥 맡기기</button>
            </div>
          `;
        }
        html += `</div>`;
      }

      html += `<div style="font-size:11.5px;font-weight:800;color:#fde047;margin-top:6px;">🧪 내 소모품 / 주문서</div>`;
      if (!consList.length) {
        html += `<div style="font-size:11.5px;color:#64748b;padding:8px;background:rgba(15,23,42,0.45);border-radius:8px;">보유한 소모품이 없습니다.</div>`;
      } else {
        html += `<div style="display:flex;flex-direction:column;gap:5px;">`;
        for (const c of consList) {
          const have = Math.floor(Number(p.consumables?.[c.key] || 0));
          html += `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:7px 10px;border-radius:9px;background:rgba(15,23,42,0.7);border:1px solid rgba(148,163,184,0.22);">
              <div style="font-size:12.5px;font-weight:800;color:#e2e8f0;">${c.icon} ${c.name} <b style="color:#fde047;">×${have.toLocaleString()}</b></div>
              <div style="display:flex;gap:4px;">
                <button type="button" class="m-mini cw-dep-cons" data-key="${c.key}" data-qty="1" ${disAttr} style="min-height:28px;padding:0 8px;">1</button>
                ${have >= 10 ? `<button type="button" class="m-mini cw-dep-cons" data-key="${c.key}" data-qty="10" ${disAttr} style="min-height:28px;padding:0 8px;">10</button>` : ""}
                <button type="button" class="m-mini cw-dep-cons" data-key="${c.key}" data-qty="${have}" ${disAttr} style="min-height:28px;padding:0 8px;border-color:#38bdf8;color:#bae6fd;">전체</button>
              </div>
            </div>
          `;
        }
        html += `</div>`;
      }
      body.innerHTML = html;
      body.querySelectorAll(".cw-dep-gear").forEach((b) => { b.onclick = () => depositGear(b.dataset.uid); });
      body.querySelectorAll(".cw-dep-cons").forEach((b) => { b.onclick = () => depositConsumable(b.dataset.key, Number(b.dataset.qty)); });
    } else {
      const storedGears = wh.gears || [];
      const storedCons = WAREHOUSE_CONSUMABLES.filter((c) => Math.floor(Number(wh.consumables?.[c.key] || 0)) > 0);
      let html = `<div style="font-size:11.5px;font-weight:800;color:#fde047;">⚔️ 창고 보관 장비 (${storedGears.length}개)</div>`;
      if (!storedGears.length) {
        html += `<div style="font-size:11.5px;color:#64748b;padding:8px;background:rgba(15,23,42,0.45);border-radius:8px;">창고에 보관된 장비가 없습니다.</div>`;
      } else {
        html += `<div style="display:flex;flex-direction:column;gap:5px;">`;
        for (const it of storedGears) {
          const meta = ITEM_CATALOG?.[it.itemId] || { name: it.itemId, icon: "🎒", grade: "common" };
          const col = GRADE_COLOR[meta.grade] || "#e2e8f0";
          html += `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;border-radius:9px;background:rgba(15,23,42,0.7);border:1px solid rgba(250,204,21,0.28);">
              <div style="font-size:12.5px;font-weight:800;color:${col};">${meta.icon || "🎒"} ${meta.name}${it.enchant ? ` <span style="color:#fde047;">+${it.enchant}</span>` : ""}</div>
              <button type="button" class="m-mini cw-wit-gear" data-uid="${it.uid}" ${disAttr} style="min-height:30px;padding:0 10px;border-color:#facc15;color:#fef08a;">📤 꺼내기</button>
            </div>
          `;
        }
        html += `</div>`;
      }

      html += `<div style="font-size:11.5px;font-weight:800;color:#7dd3fc;margin-top:6px;">🧪 창고 보관 소모품 / 주문서</div>`;
      if (!storedCons.length) {
        html += `<div style="font-size:11.5px;color:#64748b;padding:8px;background:rgba(15,23,42,0.45);border-radius:8px;">창고에 보관된 소모품이 없습니다.</div>`;
      } else {
        html += `<div style="display:flex;flex-direction:column;gap:5px;">`;
        for (const c of storedCons) {
          const have = Math.floor(Number(wh.consumables?.[c.key] || 0));
          html += `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:7px 10px;border-radius:9px;background:rgba(15,23,42,0.7);border:1px solid rgba(250,204,21,0.28);">
              <div style="font-size:12.5px;font-weight:800;color:#e2e8f0;">${c.icon} ${c.name} <b style="color:#fde047;">×${have.toLocaleString()}</b></div>
              <div style="display:flex;gap:4px;">
                <button type="button" class="m-mini cw-wit-cons" data-key="${c.key}" data-qty="1" ${disAttr} style="min-height:28px;padding:0 8px;">1</button>
                ${have >= 10 ? `<button type="button" class="m-mini cw-wit-cons" data-key="${c.key}" data-qty="10" ${disAttr} style="min-height:28px;padding:0 8px;">10</button>` : ""}
                <button type="button" class="m-mini cw-wit-cons" data-key="${c.key}" data-qty="${have}" ${disAttr} style="min-height:28px;padding:0 8px;border-color:#facc15;color:#fef08a;">전체</button>
              </div>
            </div>
          `;
        }
        html += `</div>`;
      }
      body.innerHTML = html;
      body.querySelectorAll(".cw-wit-gear").forEach((b) => { b.onclick = () => withdrawGear(b.dataset.uid); });
      body.querySelectorAll(".cw-wit-cons").forEach((b) => { b.onclick = () => withdrawConsumable(b.dataset.key, Number(b.dataset.qty)); });
    }
  }

  function open(tab = null) {
    if (!state.player?.created) { showBanner?.("캐릭터 생성 후 이용할 수 있습니다."); return; }
    const cap = getMyCapitalTerritory();
    if (!cap) { showBanner?.("수도 영지를 보유한 뒤 캐슬 창고를 이용할 수 있습니다."); return; }
    if (tab === "deposit" || tab === "withdraw") activeTab = tab;
    const modal = ensureModal();
    render();
    modal.classList.add("open");
  }

  return {
    open,
    render,
    getCapacity: () => {
      const cap = getMyCapitalTerritory();
      return getWarehouseCapacity(cap?.castleLevel || 1);
    },
    getUsedSlots: () => getWarehouseUsedSlots(ensureCastleWarehouse(state.player))
  };
}
