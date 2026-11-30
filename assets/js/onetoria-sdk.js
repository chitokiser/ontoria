// ONETORIA Game SDK v2.1 — Balanced Economy (Daily Fee 100..2,000 GP, 5x Max Reward, 200k GP Daily Net Cap)
import { supabase, isConfigured } from "./supabase-init.js";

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
    return data || { ok: false, error: "UNKNOWN" };
  },

  async finishPaidGame(sessionId, score) {
    if (!isConfigured || !supabase) return { ok: false, error: "NOT_CONFIGURED" };
    const user = await this.getSessionUser();
    if (!user) return { ok: false, error: "AUTH_REQUIRED" };

    const { data, error } = await supabase.rpc("finish_onetoria_game_session", {
      p_session_id: sessionId,
      p_score: Math.max(0, Math.floor(Number(score) || 0))
    });
    if (error) return { ok: false, error: error.message };
    return data || { ok: false, error: "UNKNOWN" };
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
    return {
      id,
      title: p.get("title") || "유저 주간 대회",
      fee: Number(p.get("fee") || 0)
    };
  },

  async submitTournamentScore(tournamentId, score) {
    if (!isConfigured || !supabase) return { ok: false, error: "NOT_CONFIGURED" };
    const user = await this.getSessionUser();
    if (!user) return { ok: false, error: "AUTH_REQUIRED" };

    const { data, error } = await supabase.rpc("submit_tournament_score", {
      p_tournament_id: tournamentId,
      p_score: Math.max(0, Math.floor(Number(score) || 0))
    });
    if (error) return { ok: false, error: error.message };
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
