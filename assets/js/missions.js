// ONETORIA — 시작 가이드(단계별 할 일) & 오늘의 미션 패널
import { supabase, isConfigured } from "./supabase-init.js";
import { loadEconomyPolicy } from "./economy-policy.js";

const MISSION_ICONS = { CHECKIN: "📅", PLAY1: "🎮", PLAY3: "🔥", TOURNAMENT: "🏆", EXCHANGE: "🔄", ALLCLEAR: "👑" };
const ERRORS = {
  AUTH_REQUIRED: "로그인이 필요합니다.",
  REGISTRATION_REQUIRED: "가입 완료(추천인 확인) 후 이용할 수 있습니다.",
  ALREADY_CLAIMED: "이미 보상을 받은 미션입니다.",
  NOT_COMPLETED: "아직 미션 조건을 달성하지 않았습니다.",
  MISSIONS_DISABLED: "현재 일일 미션 보상이 일시 중지되었습니다.",
  UNKNOWN_MISSION: "알 수 없는 미션입니다."
};

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fmt = (n) => Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 });

function toast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("show"), 3400);
}

function timeLeft(iso) {
  const ms = new Date(iso).getTime() - Date.now();
  if (!(ms > 0)) return "곧 리셋";
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return `${h}시간 ${m}분 후 리셋`;
}

async function getUser() {
  if (!isConfigured || !supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data?.session?.user || null;
}

/* ============================================================
   오늘의 미션 패널
   ============================================================ */
export async function mountDailyMissions(container, { onChange } = {}) {
  // onChange: 보상 수령 직후에만 호출 (잔액 새로고침 용도)
  if (!container) return;
  container.classList.add("dm-panel");

  const render = (state) => {
    if (!state) {
      container.innerHTML = `
        <div class="dm-empty">
          <div style="font-size:2rem;">🎯</div>
          <strong>로그인하면 오늘의 미션 6개가 열립니다</strong>
          <span>출석 · 게임 · 대회 · 교환 미션을 완료하고 매일 GP · EXP 보상을 받으세요.</span>
          <button type="button" class="btn btn-gold btn-sm" data-dm-login>로그인 / 회원가입</button>
        </div>`;
      container.querySelector("[data-dm-login]")?.addEventListener("click", () => {
        const btn = document.getElementById("authOpenBtn");
        if (btn) btn.click();
        else location.href = "./index.html?login=1";
      });
      return;
    }
    if (state.error) {
      container.innerHTML = `<div class="dm-empty"><strong>${esc(state.error)}</strong>${state.hint || ""}</div>`;
      return;
    }

    const missions = state.missions || [];
    const claimed = missions.filter((m) => m.claimed).length;
    const totalGp = missions.reduce((a, m) => a + Number(m.gp || 0), 0);
    const pct = Math.round((claimed / Math.max(1, missions.length)) * 100);
    container.innerHTML = `
      <div class="dm-head">
        <div>
          <div class="dm-progress-label"><strong>${claimed} / ${missions.length}</strong> 완료 · 오늘 최대 <span class="text-gold">${fmt(totalGp)} GP</span> <span class="dm-lv10">(Lv.10 기준 ≈ ${fmt(Math.floor(totalGp * 10 / 2000))} P)</span></div>
          <div class="dm-bar"><div class="dm-bar-fill" style="width:${pct}%"></div></div>
        </div>
        <span class="dm-reset font-mono">⏳ ${timeLeft(state.resetsAt)}</span>
      </div>
      ${state.enabled ? "" : `<div class="dm-note">⚠️ 관리자가 미션 보상을 일시 중지했습니다.</div>`}
      <ul class="dm-list">
        ${missions.map((m) => {
          const status = m.claimed ? "claimed" : m.done ? "ready" : "todo";
          const action = m.claimed
            ? `<span class="dm-badge done">✅ 받음</span>`
            : m.done
              ? `<button type="button" class="btn btn-gold btn-sm dm-claim" data-code="${esc(m.code)}" ${state.enabled ? "" : "disabled"}>보상 받기</button>`
              : m.code === "ALLCLEAR"
                ? `<span class="dm-badge">진행 중</span>`
                : `<a class="btn btn-ghost btn-sm" href="${esc(m.link)}">하러 가기 →</a>`;
          return `
            <li class="dm-item ${status}">
              <span class="dm-icon">${MISSION_ICONS[m.code] || "⭐"}</span>
              <div class="dm-body">
                <div class="dm-title">${esc(m.title)} <span class="dm-count font-mono">${fmt(m.progress)}/${fmt(m.goal)}</span></div>
                <div class="dm-desc">${esc(m.desc)}</div>
                <div class="dm-reward font-mono">+${fmt(m.gp)} GP · +${fmt(m.exp)} EXP</div>
              </div>
              <div class="dm-action">${action}</div>
            </li>`;
        }).join("")}
      </ul>
      <div class="dm-push-row">
        <span>🔔 매일 09:00 · 20:00 미션 알림을 받아 보세요</span>
        <button type="button" class="btn btn-cyan-outline btn-sm" data-push-enable>🔔 미션 알림 켜기</button>
      </div>`;

    container.querySelectorAll(".dm-claim").forEach((btn) => {
      btn.addEventListener("click", async () => {
        btn.disabled = true;
        btn.textContent = "지급 중...";
        const { data, error } = await supabase.rpc("claim_daily_mission", { p_mission_code: btn.dataset.code });
        if (error || !data?.ok) {
          toast(`❌ ${ERRORS[data?.error] || data?.error || error?.message || "보상 지급 실패"}`);
          await load();
          return;
        }
        toast(`🎉 +${fmt(data.gpReward)} GP · +${fmt(data.expReward)} EXP 지급!${data.leveledUp ? ` 레벨업! Lv.${data.level}` : ""}`);
        render(data.state);
        onChange?.(data.state);
        window.dispatchEvent(new CustomEvent("onetoria:missions", { detail: data.state }));
      });
    });
    window.OnetoriaPWA?.sync?.();
  };

  async function load() {
    const user = await getUser();
    if (!user) return render(null);
    container.innerHTML = `<div class="dm-empty"><span>오늘의 미션 불러오는 중...</span></div>`;
    const { data, error } = await supabase.rpc("get_daily_missions");
    if (error) {
      const missingFn = /get_daily_missions|function|schema cache/i.test(error.message || "");
      return render({
        error: missingFn ? "일일 미션 기능 준비 중입니다." : `미션을 불러오지 못했습니다: ${error.message}`,
        hint: missingFn ? `<span>관리자: Supabase 에 <code>supabase/daily_missions_push.sql</code> 을 실행해 주세요.</span>` : ""
      });
    }
    if (!data?.ok) return render({ error: ERRORS[data?.error] || data?.error || "미션 정보를 불러올 수 없습니다." });
    render(data);
  }

  await load();
  supabase?.auth.onAuthStateChange((evt) => {
    if (evt === "SIGNED_IN" || evt === "SIGNED_OUT") load();
  });
  // 미션 알림 모듈이 새 상태를 받으면(게임 완료 · 대회 참가 · 교환 · 알림 카드에서 보상 수령) 패널 즉시 갱신
  window.addEventListener("onetoria:missions-state", (e) => {
    const st = e.detail?.state;
    if (st?.ok && st.missions) {
      render(st);
      if (e.detail.source === "notifier") onChange?.(st);
    }
  });
  return { reload: load };
}

/* ============================================================
   처음 오셨나요? 단계별 시작 가이드
   ============================================================ */
export async function mountStartGuide(container) {
  if (!container) return;
  const pol = await loadEconomyPolicy();

  const ONUT_TOKEN_ADDR = "0x35F5Bc9c759C4C81212260021f0a9D2A1096e07B";
  const ONUT_ADDED_KEY = "onetoria_onut_token_added_v1";
  const OPBNB_PARAMS = {
    chainId: "0xcc",
    chainName: "opBNB Mainnet",
    nativeCurrency: { name: "BNB", symbol: "BNB", decimals: 18 },
    rpcUrls: ["https://opbnb-mainnet-rpc.bnbchain.org"],
    blockExplorerUrls: ["https://opbnbscan.com"]
  };

  const steps = [
    { key: "signup", icon: "👤", title: "회원가입 · 로그인", desc: `구글 또는 이메일로 가입하면 즉시 ${pol.fmt(pol.signup_gp_bonus)} GP 지급`, cta: "로그인 / 가입", action: "login" },
    { key: "referral", icon: "🤝", title: "추천인 확인으로 가입 완료", desc: `추천인 코드 입력(없으면 기본 추천인 자동 연결 · 추천인 +${pol.fmt(pol.referral_exp_bonus)} EXP + ${pol.fmt(pol.referral_gp_bonus)} GP)`, cta: "가입 완료하기", href: "./mypage.html" },
    { key: "app", icon: "📲", title: "앱 설치 & 미션 알림 켜기", desc: "홈 화면에 설치하고 매일 09:00 · 20:00 미션 알림 받기", cta: "앱 설치", action: "install" },
    { key: "addOnut", icon: "🪙", title: "지갑에 ONUT 토큰 추가하기", desc: `opBNB 지갑에 ONUT(${ONUT_TOKEN_ADDR.slice(0, 8)}…${ONUT_TOKEN_ADDR.slice(-6)}) 토큰을 1클릭 등록`, cta: "🪙 토큰 추가", action: "addOnut" },
    { key: "play", icon: "🎮", title: "첫 보상 게임 플레이", desc: "17종 게임 중 하나를 골라 유료 보상 모드로 1판", cta: "게임하러 가기", href: "./games.html" },
    { key: "mission", icon: "🎯", title: "오늘의 미션 보상 받기", desc: "출석 · 게임 · 대회 · 교환 미션으로 매일 GP · EXP 적립", cta: "미션 보기", href: "./mypage.html#dailyMissionCard" },
    { key: "cashout", icon: "🗺️", title: "마이월드 골드 ↔ GP 전환", desc: "마이월드에서 모은 골드를 GP로 1:1 전환 (GP가 더 필요하면 금고에서 USDT로 충전)", cta: "전환하러 가기", href: "./mypage.html#myworldGoldCard" }
  ];

  const done = { signup: false, referral: false, app: false, addOnut: false, play: false, mission: false, cashout: false };

  const render = () => {
    const firstTodo = steps.findIndex((s) => !done[s.key]);
    const count = steps.filter((s) => done[s.key]).length;
    container.innerHTML = `
      <div class="sg-progress">
        <div class="dm-bar"><div class="dm-bar-fill" style="width:${Math.round((count / steps.length) * 100)}%"></div></div>
        <span class="font-mono">${count} / ${steps.length} 단계 완료</span>
      </div>
      <ol class="sg-steps">
        ${steps.map((s, i) => {
          const st = done[s.key] ? "done" : i === firstTodo ? "current" : "todo";
          const btn = done[s.key]
            ? `<span class="dm-badge done">✅ 완료</span>`
            : s.action
              ? `<button type="button" class="btn ${st === "current" ? "btn-gold" : "btn-ghost"} btn-sm" data-sg-action="${s.action}">${s.cta}</button>`
              : `<a class="btn ${st === "current" ? "btn-gold" : "btn-ghost"} btn-sm" href="${s.href}">${s.cta} →</a>`;
          return `
            <li class="sg-step ${st}">
              <span class="sg-num">${done[s.key] ? "✓" : i + 1}</span>
              <div class="sg-body">
                <strong>${s.icon} ${s.title}</strong>
                <span>${s.desc}</span>
              </div>
              <div class="sg-action">${btn}</div>
            </li>`;
        }).join("")}
      </ol>`;

    container.querySelectorAll("[data-sg-action]").forEach((b) => {
      b.addEventListener("click", async () => {
        if (b.dataset.sgAction === "login") {
          const btn = document.getElementById("authOpenBtn");
          if (btn) btn.click();
          else location.href = "./index.html?login=1";
        } else if (b.dataset.sgAction === "install") {
          const pwa = window.OnetoriaPWA;
          if (!pwa) return;
          if (pwa.state.installed) pwa.enablePush();
          else pwa.install();
        } else if (b.dataset.sgAction === "addOnut") {
          const provider = window.OnetoriaWallet?.provider || window.ethereum;
          if (!provider) {
            toast("🦊 웹3 지갑이 감지되지 않았습니다. 지갑 설치 안내를 열어드릴게요.");
            window.OnetoriaWebTutorial?.open?.("add_onut");
            return;
          }
          try {
            if (window.OnetoriaWallet?.connect) await window.OnetoriaWallet.connect();
            else await provider.request({ method: "eth_requestAccounts" });
            try {
              await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: OPBNB_PARAMS.chainId }] });
            } catch (swErr) {
              if (swErr?.code === 4902 || /unrecognized chain|not added/i.test(String(swErr?.message || ""))) {
                await provider.request({ method: "wallet_addEthereumChain", params: [OPBNB_PARAMS] });
              }
            }
            toast("⏳ 지갑 팝업에서 'ONUT 토큰 추가'를 승인해 주세요…");
            const added = await provider.request({
              method: "wallet_watchAsset",
              params: {
                type: "ERC20",
                options: {
                  address: ONUT_TOKEN_ADDR,
                  symbol: "ONUT",
                  decimals: 0,
                  image: "https://onetoria.netlify.app/assets/icons/icon-192.png"
                }
              }
            });
            if (added === true) {
              try { localStorage.setItem(ONUT_ADDED_KEY, "1"); } catch {}
              done.addOnut = true;
              toast("✅ 완료! 지갑의 opBNB 자산 목록에 ONUT 토큰(0x35F5…e07B)이 추가되었습니다.");
              render();
              window.dispatchEvent(new CustomEvent("onetoria:onutAdded"));
            } else {
              toast("⚠️ 지갑 팝업에서 ONUT 토큰 추가를 취소하셨습니다. 다시 시도해 주세요.");
            }
          } catch (err) {
            if (err?.code === 4001 || /user rejected|denied|cancel/i.test(String(err?.message || ""))) {
              toast("⚠️ 사용자가 지갑 팝업에서 요청을 취소했습니다.");
            } else if (err?.code === -32601 || /not supported|unsupported/i.test(String(err?.message || ""))) {
              toast("⚠️ 현재 지갑은 자동 추가를 지원하지 않습니다. 튜토리얼에서 주소를 복사해 수동 등록해 주세요.");
              window.OnetoriaWebTutorial?.open?.("add_onut");
            } else {
              toast(`❌ 실패: ${err?.message || "ONUT 토큰 추가 중 오류가 발생했습니다."}`);
            }
          }
        }
      });
    });
  };

  const refreshPwa = () => {
    const st = window.OnetoriaPWA?.state;
    // 앱 설치 + 알림 둘 다 되면 완료. 설치가 안 되는 환경(PC 일부)에서는 알림만 켜도 완료로 인정
    done.app = !!st && (st.pushSubscribed || (st.installed && st.pushPermission === "granted"));
    const step = steps.find((s) => s.key === "app");
    if (st?.installed && !done.app) { step.cta = "🔔 알림 켜기"; }
    else step.cta = "앱 설치";
  };

  async function load() {
    const user = await getUser();
    done.signup = !!user;
    if (user) {
      const [{ data: profile }, { data: plays }, { data: tx }, missionRes] = await Promise.all([
        supabase.from("onetoria_users").select("registration_completed").eq("id", user.id).maybeSingle(),
        supabase.from("daily_game_sessions").select("id").eq("user_id", user.id).eq("status", "COMPLETED").limit(1),
        supabase.from("economy_transactions").select("tx_type, memo").eq("user_id", user.id).eq("asset", "GP").ilike("tx_type", "%GOLD%").limit(5),
        supabase.rpc("get_daily_missions")
      ]);
      done.referral = !!profile && profile.registration_completed !== false;
      done.play = Array.isArray(plays) && plays.length > 0;
      done.cashout = Array.isArray(tx) && tx.length > 0;
      const m = missionRes?.data;
      done.mission = !!m?.ok && Number(m.claimedCount || 0) > 0;
    } else {
      done.referral = done.play = done.mission = done.cashout = false;
    }
    try { done.addOnut = localStorage.getItem(ONUT_ADDED_KEY) === "1"; } catch { done.addOnut = false; }
    refreshPwa();
    render();
  }

  window.addEventListener("onetoria:pwa", () => { refreshPwa(); render(); });
  window.addEventListener("onetoria:onutAdded", () => { done.addOnut = true; render(); });
  window.addEventListener("onetoria:missions", () => load());
  supabase?.auth.onAuthStateChange((evt) => {
    if (evt === "SIGNED_IN" || evt === "SIGNED_OUT") load();
  });
  await load();
  return { reload: load };
}
