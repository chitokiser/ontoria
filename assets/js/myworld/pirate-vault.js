// 🏦 망자의 보물섬 · 환전상 금고 예치 (v0.531)
//  - 골드 1 ~ 10,000,000 예치 → 원금 ×2 를 365일 동안 매일 나눠 지급 (서버 myworld_vault_* 가 모든 계산)
//  - 받지 않은 날의 몫은 이월 → 다음에 들르면 밀린 만큼 한꺼번에 수령
//  - 날짜 기준: 한국 시간(KST) 자정 · 예치한 다음 날부터 1일차 지급

const CAP = 10000000;
const fmt = (n) => Math.round(Number(n) || 0).toLocaleString();
function uuid() {
  if (crypto?.randomUUID) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === "x" ? r : (r & 0x3) | 0x8).toString(16); });
}
let styleDone = false;
function injectStyle() {
  if (styleDone) return; styleDone = true;
  const css = document.createElement("style");
  css.textContent = `
  #pvModal { position: fixed; inset: 0; z-index: 9800; display: none; align-items: center; justify-content: center; background: rgba(0,0,0,0.62); font-family: 'Noto Sans KR', sans-serif; color: #f8fafc; }
  #pvModal.open { display: flex; }
  #pvModal .pv-card { width: min(460px, 95vw); max-height: 92vh; overflow: auto; background: linear-gradient(160deg, #1c1208, #0b0f1a); border: 1px solid rgba(250,204,21,0.6); border-radius: 16px; padding: 14px; box-shadow: 0 0 40px rgba(0,0,0,0.7); }
  #pvModal h3 { margin: 0 0 6px; color: #fde68a; font-size: 17px; }
  #pvModal .pv-say { font-size: 12.5px; color: #cbd5e1; line-height: 1.6; }
  #pvModal .pv-row { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; margin: 6px 0; }
  #pvModal .pv-pill { padding: 5px 10px; border-radius: 999px; background: rgba(15,23,42,0.85); border: 1px solid rgba(250,204,21,0.45); font-weight: 900; font-size: 12px; white-space: nowrap; }
  #pvModal .pv-btn { min-height: 38px; padding: 0 12px; border-radius: 10px; border: 1px solid rgba(250,204,21,0.6); background: linear-gradient(135deg, #78350f, #b45309); color: #fff7ed; font-weight: 900; cursor: pointer; font-size: 13px; }
  #pvModal .pv-btn.gray { background: rgba(30,41,59,0.9); border-color: #475569; color: #e2e8f0; }
  #pvModal .pv-btn.green { background: linear-gradient(135deg, #065f46, #10b981); border-color: #34d399; }
  #pvModal .pv-btn:disabled { opacity: 0.45; cursor: default; }
  #pvModal .pv-input { flex: 1; min-width: 120px; min-height: 38px; border-radius: 10px; border: 1px solid #475569; background: #0f172a; color: #fff; padding: 0 10px; font-weight: 800; }
  #pvModal .pv-sec { margin-top: 10px; padding: 9px 10px; border-radius: 12px; background: rgba(15,23,42,0.6); border: 1px solid rgba(148,163,184,0.25); font-size: 12px; line-height: 1.6; }
  #pvModal .pv-claim { font-size: 20px; font-weight: 900; color: #4ade80; }
  #pvModal .pv-dep { padding: 7px 8px; border-radius: 10px; background: rgba(30,41,59,0.7); margin-top: 6px; font-size: 11.5px; }
  #pvModal .pv-bar { height: 7px; border-radius: 999px; background: rgba(148,163,184,0.25); overflow: hidden; margin-top: 4px; }
  #pvModal .pv-bar i { display: block; height: 100%; background: linear-gradient(90deg, #facc15, #4ade80); }
  `;
  document.head.appendChild(css);
}

export function initPirateVault(ctx) {
  const { state, showBanner, notifyError } = ctx;
  const sb = () => ctx.getSupabase?.();
  injectStyle();
  let st = null;
  let busy = false;

  const el = document.createElement("div");
  el.id = "pvModal";
  el.innerHTML = `
    <div class="pv-card">
      <h3>🏦 망자의 금고 · 골드 예치</h3>
      <div class="pv-say">(애꾸눈 바르톨로가 금고 열쇠를 흔든다) "골드를 맡겨 봐. <b>맡긴 돈의 두 배</b>를 <b>365일</b>에 걸쳐 매일 조금씩 돌려주지. 하루 못 오면? 걱정 마, 다음에 오면 밀린 것까지 한꺼번에 주마."</div>
      <div class="pv-row" style="justify-content:space-between;margin-top:8px;">
        <span class="pv-pill">💰 보유 <b id="pvGold">0</b></span>
        <span class="pv-pill">🏦 예치 중 <b id="pvActive">0</b> / ${fmt(CAP)}</span>
      </div>
      <div class="pv-sec">
        <div style="font-weight:900;color:#fde68a;">📥 오늘 받을 수 있는 골드</div>
        <div class="pv-row" style="justify-content:space-between;">
          <span class="pv-claim" id="pvClaimable">0</span>
          <button class="pv-btn green" id="pvClaimBtn" type="button">💰 받기</button>
        </div>
        <div style="font-size:11px;color:#94a3b8;" id="pvNext">다음 지급까지 --:--:--</div>
      </div>
      <div class="pv-sec">
        <div style="font-weight:900;color:#fde68a;">📤 골드 맡기기 (1 ~ ${fmt(CAP)}골드)</div>
        <div class="pv-row">${[10000, 100000, 1000000, 5000000].map((n) => `<button class="pv-btn gray" type="button" data-pv="${n}">${n >= 1000000 ? `${n / 1000000}백만` : n >= 10000 ? `${n / 10000}만` : fmt(n)}</button>`).join("")}<button class="pv-btn gray" type="button" data-pv="max">최대</button></div>
        <div class="pv-row"><input class="pv-input" id="pvAmt" type="number" min="1" max="${CAP}" placeholder="맡길 골드" /><button class="pv-btn" id="pvDepBtn" type="button">맡기기</button></div>
        <div style="font-size:11.5px;color:#a7f3d0;" id="pvPreview">돌려받을 총액: 0골드 · 하루 약 0골드 × 365일</div>
        <div style="font-size:10.5px;color:#94a3b8;margin-top:4px;">※ 맡긴 골드는 중도에 찾을 수 없습니다. 지급은 한국 시간 자정 기준, 맡긴 다음 날부터 시작합니다. 진행 중인 예치 원금 합계는 최대 ${fmt(CAP)}골드.</div>
      </div>
      <div class="pv-sec">
        <div style="font-weight:900;color:#fde68a;">📜 예치 내역</div>
        <div id="pvList"><div style="color:#94a3b8;">불러오는 중...</div></div>
      </div>
      <div class="pv-row" style="justify-content:flex-end;"><button class="pv-btn gray" id="pvClose" type="button">닫기</button></div>
    </div>`;
  document.body.appendChild(el);
  const $ = (id) => document.getElementById(id);

  function errText(error, data) {
    if (error?.code === "PGRST202" || /Could not find the function/i.test(error?.message || "")) return "금고 서버 기능이 아직 설치되지 않았습니다.";
    const e = data?.error || error?.message || "오류";
    return ({
      AUTH_REQUIRED: "로그인 후 이용할 수 있습니다.", PROFILE_MISSING: "캐릭터 정보가 없습니다.",
      INVALID_AMOUNT: `1 ~ ${fmt(CAP)}골드 사이로 입력하세요.`,
      NOT_ENOUGH_GOLD: `골드가 부족합니다. (필요 ${fmt(data?.need)}골드)`,
      VAULT_CAP: `예치 한도 초과! 진행 중인 예치 원금 합계는 최대 ${fmt(CAP)}골드입니다. (더 맡길 수 있는 금액: ${fmt(data?.remain)}골드)`,
      NOTHING_TO_CLAIM: "아직 받을 골드가 없습니다. 내일 다시 들러 주세요."
    })[e] || e;
  }
  function syncGold(g) { if (Number.isFinite(Number(g))) ctx.onGoldSynced?.(Number(g)); }

  let nextAt = 0;
  function render() {
    $("pvGold").textContent = fmt(state.gpBalance);
    if (!st) return;
    $("pvActive").textContent = fmt(st.activePrincipal);
    $("pvClaimable").textContent = `+${fmt(st.claimable)} 골드`;
    $("pvClaimBtn").disabled = busy || !(Number(st.claimable) > 0);
    const list = Array.isArray(st.deposits) ? st.deposits : [];
    $("pvList").innerHTML = list.length ? list.map((d) => {
      const pct = Math.min(100, (Number(d.paid) / Math.max(1, Number(d.total))) * 100);
      return `<div class="pv-dep">
        <div style="display:flex;justify-content:space-between;gap:6px;"><b>${d.done ? "✅ 지급 완료" : `📅 ${d.day}/365일차`}</b><span style="color:#94a3b8;">${d.startDay} 예치</span></div>
        <div>원금 ${fmt(d.principal)} → 총 ${fmt(d.total)}골드 · 받은 금액 ${fmt(d.paid)}${Number(d.claimable) > 0 ? ` · <b style="color:#4ade80;">받을 금액 +${fmt(d.claimable)}</b>` : ""}</div>
        <div class="pv-bar"><i style="width:${pct.toFixed(1)}%"></i></div>
      </div>`;
    }).join("") : `<div style="color:#94a3b8;">아직 맡긴 골드가 없습니다.</div>`;
    updatePreview();
  }
  function updatePreview() {
    const a = Math.floor(Number($("pvAmt").value) || 0);
    $("pvPreview").textContent = `돌려받을 총액: ${fmt(a * 2)}골드 · 하루 약 ${(a * 2 / 365).toLocaleString(undefined, { maximumFractionDigits: 2 })}골드 × 365일`;
  }
  function tickNext() {
    if (!el.classList.contains("open")) return;
    const s = Math.max(0, Math.round((nextAt - Date.now()) / 1000));
    const h = String(Math.floor(s / 3600)).padStart(2, "0"), m = String(Math.floor((s % 3600) / 60)).padStart(2, "0"), x = String(s % 60).padStart(2, "0");
    $("pvNext").textContent = `다음 지급(한국 시간 자정)까지 ${h}:${m}:${x}`;
    if (s === 0 && nextAt) { nextAt = 0; load(); }
  }
  setInterval(tickNext, 1000);

  async function load() {
    const c = sb();
    if (!c || !state.authenticated) { $("pvList").innerHTML = `<div style="color:#fca5a5;">로그인 후 이용할 수 있습니다.</div>`; return false; }
    const { data, error } = await c.rpc("myworld_vault_state");
    if (error || !data?.ok) { $("pvList").innerHTML = `<div style="color:#fca5a5;">${errText(error, data)}</div>`; return false; }
    st = data;
    nextAt = Date.now() + Number(data.secToNextDay || 0) * 1000;
    syncGold(data.goldBalance);
    render(); tickNext();
    return true;
  }
  async function deposit(amount) {
    if (busy) return;
    const a = Math.floor(Number(amount) || 0);
    if (!(a >= 1 && a <= CAP)) return notifyError?.(`1 ~ ${fmt(CAP)}골드 사이로 입력하세요.`);
    if (a > Number(state.gpBalance || 0)) return notifyError?.(`골드가 부족합니다. (보유 ${fmt(state.gpBalance)}골드)`);
    if (!window.confirm(`🏦 ${fmt(a)}골드를 맡길까요?\n\n· 365일 동안 매일 나눠서 총 ${fmt(a * 2)}골드를 돌려받습니다.\n· 맡긴 골드는 중도에 찾을 수 없습니다.`)) return;
    const c = sb(); if (!c) return;
    busy = true; render();
    try {
      try { await ctx.flushGpDeltaToDb?.(true); } catch (_) {}
      const { data, error } = await c.rpc("myworld_vault_deposit", { p_amount: a, p_request_id: uuid() });
      if (error || !data?.ok) { if (data?.goldBalance != null) syncGold(data.goldBalance); return notifyError?.(errText(error, data)); }
      syncGold(data.goldBalance);
      $("pvAmt").value = "";
      try { ctx.SFX?.coin?.(); } catch (_) {}
      showBanner?.(`🏦 ${fmt(a)}골드 예치 완료! 내일부터 365일간 매일 나눠서 총 ${fmt(a * 2)}골드를 돌려받습니다.`, 4200, "ok");
    } finally { busy = false; await load(); }
  }
  async function claim() {
    if (busy) return;
    const c = sb(); if (!c) return;
    busy = true; render();
    try {
      try { await ctx.flushGpDeltaToDb?.(true); } catch (_) {}
      const { data, error } = await c.rpc("myworld_vault_claim");
      if (error || !data?.ok) { if (data?.goldBalance != null) syncGold(data.goldBalance); return notifyError?.(errText(error, data)); }
      syncGold(data.goldBalance);
      try { ctx.SFX?.coin?.(); } catch (_) {}
      showBanner?.(`💰 금고 지급분 +${fmt(data.claimed)}골드 수령!`, 3600, "ok");
    } finally { busy = false; await load(); }
  }

  el.addEventListener("click", (e) => { if (e.target === el) close(); });
  $("pvClose").addEventListener("click", () => close());
  $("pvClaimBtn").addEventListener("click", claim);
  $("pvDepBtn").addEventListener("click", () => deposit($("pvAmt").value));
  $("pvAmt").addEventListener("input", updatePreview);
  el.querySelectorAll("[data-pv]").forEach((b) => b.addEventListener("click", () => {
    let v = b.dataset.pv;
    if (v === "max") v = Math.max(0, Math.min(CAP - Number(st?.activePrincipal || 0), Math.floor(Number(state.gpBalance || 0))));
    $("pvAmt").value = v; updatePreview();
  }));

  function open() { el.classList.add("open"); render(); load(); }
  function close() { el.classList.remove("open"); }
  return { open, close, reload: load };
}
