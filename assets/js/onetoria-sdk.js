// ONETORIA Game SDK v1.0 — Unified Account, UGP Reward Engine & Leaderboard (Supabase)
import { supabase, isConfigured } from "./supabase-init.js";

const LEVEL_NAMES = ["Rookie", "Bronze", "Silver", "Gold", "Platinum", "Diamond", "Master"];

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

    const [{ data: profile }, { data: account }] = await Promise.all([
      supabase.from("onetoria_users").select("*").eq("id", user.id).single(),
      supabase.from("ugp_accounts").select("*").eq("user_id", user.id).single()
    ]);

    const level = Number(profile?.level || 1);
    return {
      id: user.id,
      email: user.email,
      nickname: profile?.nickname || user.user_metadata?.nickname || user.email?.split("@")[0] || "Player",
      level,
      levelName: LEVEL_NAMES[Math.min(6, Math.max(0, level - 1))],
      totalEXP: Number(profile?.total_exp || 0),
      availableUGP: Number(account?.available_balance || 0),
      totalEarnedUGP: Number(account?.total_earned || 0)
    };
  },

  async submitGameResult(gameId, score) {
    if (!isConfigured || !supabase) {
      return { ok: false, error: "NOT_CONFIGURED" };
    }
    const user = await this.getSessionUser();
    if (!user) {
      return { ok: false, error: "AUTH_REQUIRED" };
    }

    const sessionKey = `${gameId}:${user.id}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;
    const { data, error } = await supabase.rpc("record_onetoria_game_result", {
      p_game_id: gameId,
      p_score: Math.max(0, Math.floor(Number(score) || 0)),
      p_session_key: sessionKey
    });

    if (error) {
      return { ok: false, error: error.message };
    }
    return data || { ok: false, error: "UNKNOWN" };
  },

  async getLeaderboard(board = "ugp") {
    if (!isConfigured || !supabase) return [];
    const { data, error } = await supabase.rpc("get_onetoria_leaderboard", {
      p_board: board
    });
    if (error || !Array.isArray(data)) return [];
    return data;
  }
};
