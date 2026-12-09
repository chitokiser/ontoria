// ONETORIA 미션 완료 알림 — 모든 페이지(메인 · 게임 · 대회 · 마이페이지)에서 동작
//   - 게임 완료 · 대회 참가 · 마이월드 골드 ↔ GP 전환 직후 미션 상태를 다시 확인
//   - 새로 보상 받을 수 있게 된 미션이 생기면: 화면 알림 카드(바로 '보상 받기') + 브라우저 알림(창이 가려져 있을 때)
//   - 받을 보상이 남아 있으면 화면 구석에 "🎁 받을 보상 N개" 버튼 표시
import { supabase, isConfigured } from "./supabase-init.js";

const TRACKED_RPCS = new Set([
  "finish_onetoria_game_session",
  "join_tournament",
  "submit_tournament_score",
  "myworld_exchange_gold_to_gp",
  "myworld_exchange_gp_to_gold"
]);
const ICONS = { CHECKIN: "📅", PLAY1: "🎮", PLAY3: "🔥", TOURNAMENT: "🏆", EXCHANGE: "🗺️", ALLCLEAR: "👑" };
const POLL_MS = 60000;

let started = false;
let rpcOriginal = null;
let checking = false;
let pending = null;
let disabled = false;
let lastState = null;

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fmt = (n) => Number(n || 0).toLocaleString();
const isSubPage = () => /\/games\//.test(location.pathname);
const rootPath = () => (isSubPage() ? "../" : "./");

function injectStyles() {
  if (document.getElementById("mn-style")) return;
  const st = document.createElement("style");
  st.id = "mn-style";
  st.textContent = `
    .mn-stack{position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:2147483000;display:flex;flex-direction:column;gap:10px;align-items:flex-end;max-width:calc(100vw - 32px);font-family:'Pretendard','Noto Sans KR',sans-serif}
    .mn-card{width:340px;max-width:100%;background:rgba(8,15,32,.97);border:1px solid rgba(245,197,66,.6);border-radius:16px;padding:14px 14px 12px;color:#f1f5f9;box-shadow:0 18px 50px rgba(0,0,0,.6),0 0 28px rgba(245,197,66,.25);transform:translateY(20px);opacity:0;transition:transform .3s cubic-bezier(.2,.9,.3,1.2),opacity .3s}
    .mn-card.show{transform:none;opacity:1}
    .mn-card-top{display:flex;gap:10px;align-items:flex-start}
    .mn-card-icon{font-size:1.6rem;line-height:1}
    .mn-card-title{font-weight:800;font-size:.92rem;color:#ffe07d}
    .mn-card-sub{font-size:.8rem;color:#cbd5e1;margin-top:2px}
    .mn-card-reward{font-family:'JetBrains Mono',monospace;font-size:.78rem;color:#10b981;margin-top:4px}
    .mn-card-x{margin-left:auto;background:none;border:0;color:#64748b;cursor:pointer;font-size:.95rem;padding:0 2px}
    .mn-card-actions{display:flex;gap:8px;margin-top:10px}
    .mn-btn{flex:1;border:0;border-radius:10px;padding:9px 10px;font-weight:800;font-size:.82rem;cursor:pointer;text-align:center;text-decoration:none}
    .mn-btn.gold{background:linear-gradient(135deg,#ffe07d,#f5c542 55%,#c99214);color:#1a1200}
    .mn-btn.ghost{background:rgba(255,255,255,.06);color:#e2e8f0;border:1px solid rgba(255,255,255,.12)}
    .mn-btn:disabled{opacity:.6;cursor:wait}
    .mn-pill{display:inline-flex;align-items:center;gap:6px;padding:9px 14px;border-radius:999px;background:linear-gradient(135deg,#ffe07d,#f5c542 55%,#c99214);color:#1a1200;font-weight:900;font-size:.84rem;text-decoration:none;box-shadow:0 10px 30px rgba(0,0,0,.5),0 0 22px rgba(245,197,66,.4);animation:mnPulse 2.2s ease-in-out infinite}
    @keyframes mnPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.05)}}
    @media (prefers-reduced-motion:reduce){.mn-pill{animation:none}.mn-card{transition:none}}
    @media (max-width:520px){.mn-stack{left:12px;right:12px;align-items:stretch}.mn-card{width:auto}.mn-pill{align-self:flex-end}}
  `;
  document.head.appendChild(st);
}

function stack() {
  let el = document.getElementById("mnStack");
  if (!el) {
    el = document.createElement("div");
    el.id = "mnStack";
    el.className = "mn-stack";
    el.setAttribute("aria-live", "polite");
    document.body.appendChild(el);
  }
  // PWA 설치 배너가 떠 있으면 그 위로 올림
  const fab = document.getElementById("pwaInstallFab");
  el.style.bottom = fab ? `${fab.offsetHeight + 28}px` : "";
  return el;
}

async function getUser() {
  if (!isConfigured || !supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data?.session?.user || null;
}

function notifiedKey(uid, date) {
  return `onetoria_mission_notified:${uid}:${date}`;
}
function loadNotified(uid, date) {
  try { return new Set(JSON.parse(localStorage.getItem(notifiedKey(uid, date)) || "[]")); } catch { return new Set(); }
}
function saveNotified(uid, date, set) {
  try { localStorage.setItem(notifiedKey(uid, date), JSON.stringify([...set])); } catch { /* ignore */ }
}

function readyMissions(state) {
  return (state?.missions || []).filter((m) => m.done && !m.claimed);
}

function missionPanelVisible() {
  const p = document.getElementById("dailyMissionPanel");
  if (!p) return false;
  const r = p.getBoundingClientRect();
  return r.bottom > 0 && r.top < window.innerHeight;
}

/* ---------------- 받을 보상 배지 ---------------- */
function renderPill(state) {
  const ready = state?.enabled ? readyMissions(state) : [];
  let pill = document.getElementById("mnPill");
  if (!ready.length) {
    pill?.remove();
    return;
  }
  if (!pill) {
    pill = document.createElement("a");
    pill.id = "mnPill";
    pill.className = "mn-pill";
    stack().appendChild(pill);
  }
  pill.href = `${rootPath()}mypage.html#dailyMissionCard`;
  pill.textContent = `🎁 받을 보상 ${ready.length}개`;
  pill.title = ready.map((m) => m.title).join(", ");
  // 같은 페이지에 미션 패널이 있으면 그곳으로 스크롤
  pill.onclick = (e) => {
    const panel = document.getElementById("dailyMissionPanel");
    if (panel) {
      e.preventDefault();
      panel.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };
}

/* ---------------- 미션 완료 카드 ---------------- */
function showCard(m) {
  const card = document.createElement("div");
  card.className = "mn-card";
  card.setAttribute("role", "status");
  card.innerHTML = `
    <div class="mn-card-top">
      <span class="mn-card-icon">${ICONS[m.code] || "🎯"}</span>
      <div>
        <div class="mn-card-title">${m.code === "CHECKIN" ? "오늘의 출석 보상이 준비됐어요" : "미션 완료! 보상을 받으세요"}</div>
        <div class="mn-card-sub">${esc(m.title)}</div>
        <div class="mn-card-reward">+${fmt(m.gp)} GP · +${fmt(m.exp)} EXP</div>
      </div>
      <button type="button" class="mn-card-x" aria-label="닫기">✕</button>
    </div>
    <div class="mn-card-actions">
      <button type="button" class="mn-btn gold" data-claim>🎁 보상 받기</button>
      <a class="mn-btn ghost" href="${rootPath()}mypage.html#dailyMissionCard">미션 전체 보기</a>
    </div>`;
  const s = stack();
  s.insertBefore(card, document.getElementById("mnPill"));
  requestAnimationFrame(() => card.classList.add("show"));

  let timer = setTimeout(close, 15000);
  card.addEventListener("mouseenter", () => clearTimeout(timer));
  card.addEventListener("mouseleave", () => { timer = setTimeout(close, 6000); });
  card.querySelector(".mn-card-x").addEventListener("click", close);
  function close() {
    card.classList.remove("show");
    setTimeout(() => card.remove(), 300);
  }

  card.querySelector("[data-claim]").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = "지급 중...";
    const { data, error } = await rpcOriginal("claim_daily_mission", { p_mission_code: m.code });
    clearTimeout(timer);
    if (error || !data?.ok) {
      btn.textContent = data?.error === "ALREADY_CLAIMED" ? "이미 받은 보상" : "지급 실패";
      timer = setTimeout(close, 2500);
    } else {
      card.querySelector(".mn-card-title").textContent = "🎉 보상 지급 완료!";
      card.querySelector(".mn-card-actions").innerHTML =
        `<div class="mn-card-reward" style="margin:0">+${fmt(data.gpReward)} GP · +${fmt(data.expReward)} EXP${data.leveledUp ? ` · 레벨업! Lv.${esc(data.level)}` : ""}</div>`;
      timer = setTimeout(close, 3500);
      applyState(data.state, { source: "notifier" });
      window.dispatchEvent(new CustomEvent("onetoria:missions", { detail: data.state }));
    }
  });
}

/* ---------------- 브라우저(시스템) 알림 ---------------- */
async function showSystemNotification(list) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  if (!document.hidden) return; // 화면을 보고 있으면 화면 카드로 충분
  try {
    const reg = await navigator.serviceWorker?.getRegistration("/");
    const title = list.length === 1 ? `🎯 미션 완료: ${list[0].title}` : `🎯 미션 ${list.length}개 완료!`;
    const body = list.map((m) => `${m.title} +${fmt(m.gp)} GP`).join(" · ") + " — 눌러서 보상 받기";
    const opts = { body, icon: "/assets/icons/icon-192.png", badge: "/assets/icons/badge-96.png", tag: "onetoria-mission-ready", renotify: true, data: { url: "/mypage.html#dailyMissionCard" } };
    if (reg) await reg.showNotification(title, opts);
    else new Notification(title, opts);
  } catch { /* ignore */ }
}

/* ---------------- 상태 반영 ---------------- */
let currentUid = null;
function applyState(state, { source } = {}) {
  lastState = state;
  renderPill(state);
  if (source !== "panel") {
    window.dispatchEvent(new CustomEvent("onetoria:missions-state", { detail: { state, source } }));
  }
}

async function check({ reason = "poll" } = {}) {
  if (disabled || checking) return;
  checking = true;
  try {
    const user = await getUser();
    if (!user) {
      currentUid = null;
      document.getElementById("mnPill")?.remove();
      return;
    }
    currentUid = user.id;
    const { data, error } = await rpcOriginal("get_daily_missions");
    if (error) {
      // 미션 SQL 미적용 등 → 조용히 중지
      if (/get_daily_missions|function|schema cache/i.test(error.message || "")) disabled = true;
      return;
    }
    if (!data?.ok || !data.enabled) {
      document.getElementById("mnPill")?.remove();
      return;
    }

    const notified = loadNotified(user.id, data.date);
    const ready = readyMissions(data);
    const fresh = ready.filter((m) => !notified.has(m.code));
    applyState(data, { source: reason });

    if (fresh.length) {
      fresh.forEach((m) => notified.add(m.code));
      saveNotified(user.id, data.date, notified);
      // 미션 패널을 보고 있으면 카드 대신 패널로 충분 (출석 체크 제외 행동 완료 알림은 항상 표시)
      const onlyCheckin = fresh.every((m) => m.code === "CHECKIN");
      if (!(onlyCheckin && missionPanelVisible())) {
        fresh.slice(0, 3).forEach((m, i) => setTimeout(() => showCard(m), i * 250));
      }
      showSystemNotification(fresh);
    }
  } catch (err) {
    console.warn("[mission-notifier]", err);
  } finally {
    checking = false;
  }
}

function scheduleCheck(delay = 900, reason = "action") {
  clearTimeout(pending);
  pending = setTimeout(() => check({ reason }), delay);
}

export function startMissionNotifier() {
  if (started || !isConfigured || !supabase || typeof document === "undefined") return;
  started = true;
  injectStyles();

  // supabase.rpc 를 감싸서 게임 완료 · 대회 참가 · 교환 직후 미션 재확인
  rpcOriginal = supabase.rpc.bind(supabase);
  supabase.rpc = function (fn, ...args) {
    const res = rpcOriginal(fn, ...args);
    if (TRACKED_RPCS.has(fn)) {
      Promise.resolve(res).then((r) => {
        if (!r?.error && r?.data?.ok !== false) scheduleCheck(900, fn);
      }).catch(() => {});
    }
    return res;
  };

  // 미션 패널에서 보상을 받으면 배지 갱신
  window.addEventListener("onetoria:missions", (e) => { if (e.detail) applyState(e.detail, { source: "panel" }); });

  document.addEventListener("visibilitychange", () => { if (!document.hidden) scheduleCheck(300, "focus"); });
  setInterval(() => { if (!document.hidden) check({ reason: "poll" }); }, POLL_MS);
  supabase.auth.onAuthStateChange((evt) => {
    if (evt === "SIGNED_IN" || evt === "SIGNED_OUT") scheduleCheck(500, "auth");
  });
  scheduleCheck(1500, "load");
}

export function getLastMissionState() {
  return lastState;
}

startMissionNotifier();
