// ONETORIA Game SDK v2.1 — Balanced Economy (Daily Fee 100..2,000 GP, 5x Max Reward, 200k GP Daily Net Cap)
import { supabase, isConfigured } from "./supabase-init.js";
import "./mission-notifier.js"; // 게임 완료 직후 미션 보상 알림

const TARGET_SCORES = {
  tetris: 4000,
  game2048: 4000,
  memory: 1800,
  suika: 3000,
  bankpanic: 3000,
  relay: 3000,
  billiards: 3000,
  worldmap: 3000,
  shmup: 6000,
  arcade1942: 6000,
  bubblebobble: 6000,
  wonderboy: 6000,
  fps3d: 6000,
  fighter: 6000,
  hexgl: 6000,
  dogfight: 6000,
  tanks: 6000
};

let _gpReceiptTimer = null;
let _tourneyBannerShown = false;

function ensureReceiptStyles() {
  if (typeof document === "undefined" || document.getElementById("onetoria-gp-receipt-style")) return;
  const st = document.createElement("style");
  st.id = "onetoria-gp-receipt-style";
  st.textContent = `
    #onetoria-gp-receipt {
      position: fixed; top: 16px; left: 50%; transform: translateX(-50%);
      z-index: 2147483640; width: min(92vw, 400px);
      background: linear-gradient(155deg, rgba(10, 18, 38, 0.97), rgba(18, 28, 56, 0.97));
      border: 1.5px solid rgba(245, 197, 66, 0.65);
      border-radius: 16px; padding: 14px 16px;
      box-shadow: 0 16px 40px rgba(0, 0, 0, 0.65), 0 0 24px rgba(245, 197, 66, 0.22);
      color: #f8fafc; font-family: "Noto Sans KR", system-ui, sans-serif;
      backdrop-filter: blur(12px);
      animation: onetoriaReceiptIn 0.25s ease-out;
    }
    #onetoria-gp-receipt.is-charge { border-color: rgba(0, 229, 255, 0.65); box-shadow: 0 16px 40px rgba(0,0,0,0.6), 0 0 22px rgba(0,229,255,0.2); }
    #onetoria-gp-receipt.is-loss { border-color: rgba(244, 63, 94, 0.65); }
    @keyframes onetoriaReceiptIn {
      from { opacity: 0; transform: translate(-50%, -14px) scale(0.96); }
      to   { opacity: 1; transform: translate(-50%, 0) scale(1); }
    }
    .ogr-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; gap: 8px; }
    .ogr-title { font-weight: 800; font-size: 0.96rem; color: #fde68a; display: flex; align-items: center; gap: 6px; }
    #onetoria-gp-receipt.is-charge .ogr-title { color: #67e8f9; }
    .ogr-close { background: rgba(255,255,255,0.1); border: none; color: #cbd5e1; width: 24px; height: 24px; border-radius: 999px; cursor: pointer; font-size: 0.8rem; line-height: 1; }
    .ogr-close:hover { background: rgba(255,255,255,0.2); color: #fff; }
    .ogr-rows { display: flex; flex-direction: column; gap: 6px; font-size: 0.84rem; }
    .ogr-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
    .ogr-row span { color: #94a3b8; }
    .ogr-row strong { font-family: "JetBrains Mono", monospace; font-weight: 700; }
    .ogr-divider { height: 1px; background: rgba(255,255,255,0.1); margin: 4px 0; }
    .ogr-plus { color: #34d399; }
    .ogr-minus { color: #fb7185; }
    .ogr-gold { color: #f5c542; }
    .ogr-cyan { color: #22d3ee; }
    .ogr-action {
      width: 100%; margin-top: 12px; padding: 9px 12px;
      border: 1px solid rgba(245, 197, 66, 0.6); border-radius: 10px;
      background: rgba(245, 197, 66, 0.14); color: #fde68a;
      font: inherit; font-weight: 800; cursor: pointer;
    }
    .ogr-action:disabled { opacity: 0.65; cursor: wait; }
  `;
  document.head.appendChild(st);
}

function showGpReceipt({ variant = "settle", title = "", rows = [], durationMs = 6500, action = null }) {
  if (typeof document === "undefined") return;
  ensureReceiptStyles();
  const prev = document.getElementById("onetoria-gp-receipt");
  if (prev) prev.remove();
  clearTimeout(_gpReceiptTimer);

  const box = document.createElement("div");
  box.id = "onetoria-gp-receipt";
  if (variant === "charge") box.classList.add("is-charge");
  if (variant === "loss") box.classList.add("is-loss");

  const rowsHtml = rows.map((r) => {
    if (r === "---") return `<div class="ogr-divider"></div>`;
    return `<div class="ogr-row"><span>${r.label}</span><strong class="${r.cls || ""}">${r.value}</strong></div>`;
  }).join("");

  box.innerHTML = `
    <div class="ogr-head">
      <div class="ogr-title">${title}</div>
      <button type="button" class="ogr-close" aria-label="닫기">✕</button>
    </div>
    <div class="ogr-rows">${rowsHtml}</div>
  `;
  box.querySelector(".ogr-close").addEventListener("click", () => {
    clearTimeout(_gpReceiptTimer);
    box.remove();
  });

  if (action) {
    const actionButton = document.createElement("button");
    actionButton.type = "button";
    actionButton.className = "ogr-action";
    actionButton.textContent = action.label;
    actionButton.addEventListener("click", async () => {
      actionButton.disabled = true;
      actionButton.textContent = "정산 재시도 중...";
      const result = await action.onClick();
      if (!result?.ok && box.isConnected) {
        actionButton.disabled = false;
        actionButton.textContent = action.label;
      }
    });
    box.appendChild(actionButton);
  }

  const host = document.fullscreenElement || document.body;
  host.appendChild(box);
  if (durationMs > 0) _gpReceiptTimer = setTimeout(() => box.remove(), durationMs);
}

export const ONETORIA = {
  isConfigured,

  async getSessionUser() {
    if (!isConfigured || !supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data?.session?.user || null;
  },

  async getPlayerProfile() {
    const user = await this.getSessionUser();
    if (!user) return null;

    const [{ data: profile }, { data: econ }] = await Promise.all([
      supabase.from("onetoria_users").select("*").eq("id", user.id).single(),
      supabase.from("economy_accounts").select("*").eq("user_id", user.id).single()
    ]);

    const level = Number(profile?.level || 1);
    const gpBalance = Number(econ?.gp_balance ?? 5000);
    return {
      id: user.id,
      email: user.email,
      nickname: profile?.nickname || user.user_metadata?.nickname || user.email?.split("@")[0] || "Player",
      level,
      currentEXP: Number(profile?.current_exp || 0),
      totalEXP: Number(profile?.total_exp || 0),
      gpBalance,
      pBalance: Number(econ?.p_balance || 0),
      // Legacy aliases for compatibility
      availableUGP: gpBalance,
      totalEarnedUGP: Number(econ?.gp_total_earned ?? gpBalance)
    };
  },

  async getDailyGameStatus() {
    if (!isConfigured || !supabase) {
      return {
        ok: false,
        authenticated: false,
        todayPlayCount: 0,
        todayNetGp: 0,
        dailyMaxNetGp: 200000,
        nextPlayNo: 1,
        feeStepGp: 100,
        feeCapGp: 2000,
        nextEntryFeeGp: 100,
        maxRewardMultiplier: 5.0,
        maxExpectedRewardGp: 500,
        gpBalance: 0
      };
    }
    const { data, error } = await supabase.rpc("get_daily_game_status");
    if (error || !data) {
      return {
        ok: false,
        error: error?.message || "STATUS_ERROR",
        todayPlayCount: 0,
        todayNetGp: 0,
        dailyMaxNetGp: 200000,
        nextPlayNo: 1,
        feeStepGp: 100,
        feeCapGp: 2000,
        nextEntryFeeGp: 100,
        maxRewardMultiplier: 5.0,
        maxExpectedRewardGp: 500,
        gpBalance: 0
      };
    }
    return data;
  },

  async startPaidGame(gameId) {
    if (!isConfigured || !supabase) return { ok: false, error: "NOT_CONFIGURED" };
    const user = await this.getSessionUser();
    if (!user) return { ok: false, error: "AUTH_REQUIRED" };

    const { data, error } = await supabase.rpc("start_onetoria_game_session", {
      p_game_id: gameId
    });
    if (error) return { ok: false, error: error.message };
    if (!data) {
      showRetryReceipt();
      return { ok: false, error: "UNKNOWN" };
    }

    if (data.ok) {
      const fee = Number(data.entryFeeGp || 0);
      const bal = Number(data.gpBalance ?? data.newGpBalance ?? 0);
      const maxRew = Number(data.maxRewardGp ?? data.maxExpectedRewardGp ?? fee * 5);
      data.maxRewardGp = maxRew;
      data.maxExpectedRewardGp = maxRew;
      data.gpBalance = bal;
      data.newGpBalance = bal;

      showGpReceipt({
        variant: "charge",
        title: `💳 도전 입장료 지불 완료 (오늘 ${Number(data.playNo || 1)}회차)`,
        rows: [
          { label: "지불 입장료 (실제 차감)", value: `-${fee.toLocaleString()} GP`, cls: "ogr-minus" },
          { label: "최대 획득 가능 보상", value: `최대 +${maxRew.toLocaleString()} GP`, cls: "ogr-cyan" },
          "---",
          { label: "차감 후 보유 GP", value: `${bal.toLocaleString()} GP`, cls: "ogr-gold" }
        ],
        durationMs: 4800
      });
    }
    return data;
  },

  async finishPaidGame(sessionId, score) {
    if (!isConfigured || !supabase) return { ok: false, error: "NOT_CONFIGURED" };
    const cleanScore = Math.max(0, Math.floor(Number(score) || 0));
    const retryAction = {
      label: "같은 점수로 정산 다시 시도",
      onClick: () => this.finishPaidGame(sessionId, cleanScore)
    };
    const showRetryReceipt = () => showGpReceipt({
      variant: "loss",
      title: "⚠️ GP 정산 응답을 확인하지 못했습니다",
      rows: [{ label: "안내", value: "연결 또는 로그인 상태를 확인한 뒤 같은 세션을 다시 정산할 수 있습니다." }],
      durationMs: 0,
      action: retryAction
    });

    let data;
    try {
      const user = await this.getSessionUser();
      if (!user) {
        showRetryReceipt();
        return { ok: false, error: "AUTH_REQUIRED" };
      }

      const response = await supabase.rpc("finish_onetoria_game_session", {
        p_session_id: sessionId,
        p_score: cleanScore
      });
      if (response.error) {
        console.error("[ONETORIA] Game settlement RPC failed:", response.error);
        showRetryReceipt();
        return { ok: false, error: response.error.message };
      }
      data = response.data;
    } catch (error) {
      console.error("[ONETORIA] Game settlement request failed:", error);
      showRetryReceipt();
      return {
        ok: false,
        error: error instanceof Error ? error.message : String(error)
      };
    }
    if (!data) return { ok: false, error: "UNKNOWN" };

    if (data.ok) {
      const fee = Number(data.entryFeeGp || 0);
      const earned = Number(data.gpEarned ?? data.rewardGp ?? 0);
      const net = data.netGp !== undefined ? Number(data.netGp) : (earned - fee);
      const exp = Number(data.expEarned ?? data.rewardExp ?? 0);
      const bal = Number(data.gpBalance ?? data.newGpBalance ?? 0);

      // Normalize all property aliases so every game displays exact numbers
      data.gpEarned = earned;
      data.rewardGp = earned;
      data.netGp = net;
      data.expEarned = exp;
      data.rewardExp = exp;
      data.gpBalance = bal;
      data.newGpBalance = bal;

      const netSign = net >= 0 ? "+" : "";
      showGpReceipt({
        variant: net >= 0 ? "settle" : "loss",
        title: `🧾 게임 결산 완료 (${cleanScore.toLocaleString()}점)`,
        rows: [
          { label: "지불 입장료", value: `-${fee.toLocaleString()} GP`, cls: "ogr-minus" },
          { label: "획득 보상 GP", value: `+${earned.toLocaleString()} GP`, cls: "ogr-plus" },
          { label: "최종 순수익 (GP 가감산)", value: `${netSign}${net.toLocaleString()} GP`, cls: net >= 0 ? "ogr-plus" : "ogr-minus" },
          { label: "획득 경험치", value: `+${exp.toFixed(4)} EXP`, cls: "ogr-cyan" },
          "---",
          { label: "정산 후 실제 보유 GP", value: `${bal.toLocaleString()} GP`, cls: "ogr-gold" }
        ],
        durationMs: 7500
      });
    } else {
      showRetryReceipt();
    }
    return data;
  },

  estimateReward(gameId, score, entryFeeGp, maxMult = 5.0) {
    const s = Math.max(0, Number(score) || 0);
    const fee = Math.max(0, Number(entryFeeGp) || 0);
    if (s <= 0 || fee <= 0) return 0;
    const cappedMult = Math.min(5.0, Math.max(0.3, Number(maxMult) || 5.0));
    const target = TARGET_SCORES[gameId] || 3000;
    const ratio = Math.min(1, s / target);
    const mult = Math.min(cappedMult, 0.3 + ratio * (cappedMult - 0.3));
    return Math.min(fee * 5, Math.floor(fee * mult));
  },

  getTournamentContext() {
    const p = new URLSearchParams(window.location.search);
    const id = p.get("tournament");
    if (!id) return null;
    const ctx = {
      id,
      title: p.get("title") || "유저 주간 대회",
      fee: Number(p.get("fee") || 0)
    };
    if (!_tourneyBannerShown && ctx.fee > 0) {
      _tourneyBannerShown = true;
      showGpReceipt({
        variant: "charge",
        title: `🏆 유저 대회 도전 시작`,
        rows: [
          { label: "대회명", value: ctx.title, cls: "ogr-cyan" },
          { label: "지불 참가비 (실제 차감)", value: `-${ctx.fee.toLocaleString()} GP`, cls: "ogr-minus" }
        ],
        durationMs: 4500
      });
    }
    return ctx;
  },

  async submitTournamentScore(tournamentId, score) {
    if (!isConfigured || !supabase) return { ok: false, error: "NOT_CONFIGURED" };
    const user = await this.getSessionUser();
    if (!user) return { ok: false, error: "AUTH_REQUIRED" };

    const cleanScore = Math.max(0, Math.floor(Number(score) || 0));
    const { data, error } = await supabase.rpc("submit_tournament_score", {
      p_tournament_id: tournamentId,
      p_score: cleanScore
    });
    if (error) return { ok: false, error: error.message };
    if (data?.ok) {
      const p = new URLSearchParams(window.location.search);
      const fee = Number(p.get("fee") || 0);
      showGpReceipt({
        variant: "settle",
        title: `🏆 대회 점수 결산 완료`,
        rows: [
          ...(fee > 0 ? [{ label: "지불 대회 참가비", value: `-${fee.toLocaleString()} GP`, cls: "ogr-minus" }] : []),
          { label: "이번 판 점수", value: `+${cleanScore.toLocaleString()}점`, cls: "ogr-plus" },
          { label: "TOP5 합산 점수", value: `${Number(data.cumulativeScore || cleanScore).toLocaleString()}점`, cls: "ogr-gold" }
        ],
        durationMs: 6500
      });
    }
    if (data && !data.ok && data.error) {
      showGpReceipt({
        variant: "settle",
        title: "⚠️ 대회 점수 미등록",
        rows: [{ label: "사유", value: data.error, cls: "ogr-minus" }],
        durationMs: 8000
      });
    }
    return data || { ok: false, error: "UNKNOWN" };
  },

  async getOpenMMOCharacter() {
    if (!isConfigured || !supabase) return { ok: false, linked: false };
    const user = await this.getSessionUser();
    if (!user) return { ok: false, linked: false };
    const { data, error } = await supabase.rpc("get_my_openmmo_character");
    if (error || !data) return { ok: false, linked: false, error: error?.message };
    return data;
  },

  async getLeaderboard(board = "gp") {
    if (!isConfigured || !supabase) return [];
    const { data, error } = await supabase.rpc("get_onetoria_leaderboard", {
      p_board: board
    });
    if (error || !Array.isArray(data)) return [];
    return data;
  }
};
