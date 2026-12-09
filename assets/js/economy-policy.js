// ONETORIA Shared Economy Policy Loader & DOM Synchronizer
// Reads public.economy_settings (updated via /admin) and syncs website guides & calculators in real time.
import { supabase, isConfigured } from "./supabase-init.js";

export const DEFAULT_ECONOMY_POLICY = Object.freeze({
  signup_gp_bonus: 5000,
  min_gp_reserve: 5000,
  referral_exp_bonus: 5000,
  referral_gp_bonus: 5000,
  // 정책 21 (2026-12-09): P 폐쇄 · 금고는 USDT → GP 단방향 충전만 (GP → USDT 출금 없음)
  usdt_to_gp_rate: 1000000,
  usdt_deposit_exp_rate: 100,
  daily_deposit_exp_cap: 2000,
  min_tournament_deposit_gp: 1000000,
  tournament_entry_fee_bps: 35,
  dao_min_level: 2,
  daily_entry_fee_step_gp: 50,
  daily_reward_max_multiplier: 10,
  weekly_game_prize_pool_gp: 1000000,
  worldmap_daily_gp_cap: 300
});

const fmt = (n) => Math.round(Number(n) || 0).toLocaleString("en-US");
const fmtDec = (n, digits = 2) => Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: digits });
const fmtMan = (n) => {
  const v = Math.round(Number(n) || 0);
  if (v >= 10000 && v % 10000 === 0) return `${(v / 10000).toLocaleString("en-US")}만`;
  return fmt(v);
};

export function createPolicyHelpers(raw = {}) {
  const p = { ...DEFAULT_ECONOMY_POLICY };
  for (const [k, v] of Object.entries(raw || {})) {
    const num = Number(v);
    if (Number.isFinite(num)) p[k] = num;
  }
  p.usdt_to_gp_rate = Math.max(1, p.usdt_to_gp_rate);
  p.usdt_deposit_exp_rate = Math.max(0, p.usdt_deposit_exp_rate);
  p.dao_min_level = Math.max(1, Math.floor(p.dao_min_level));
  p.min_gp_reserve = Math.max(0, Math.floor(p.min_gp_reserve));
  p.min_tournament_deposit_gp = Math.max(1000, Math.floor(p.min_tournament_deposit_gp));

  const usdtToGp = (usdt) => Math.floor(Math.max(0, Number(usdt) || 0) * p.usdt_to_gp_rate);
  const usdtToExp = (usdt) => Math.floor(Math.max(0, Number(usdt) || 0) * p.usdt_deposit_exp_rate);
  const tourneyFeePct = () => `${fmtDec(p.tournament_entry_fee_bps / 100, 2)}%`;

  const daoMinExpTotal = () => {
    let sum = 0;
    for (let lv = 1; lv < p.dao_min_level; lv++) sum += Math.pow(2, lv) * 10000;
    return sum;
  };

  return {
    ...p,
    usdtToGp,
    usdtToExp,
    tourneyFeePct,
    daoMinExpTotal,
    fmt,
    fmtMan
  };
}

let cachedPromise = null;
let cachedPolicy = createPolicyHelpers();

export function getCachedEconomyPolicy() {
  return cachedPolicy;
}

export async function loadEconomyPolicy({ force = false } = {}) {
  if (!force && cachedPromise) return cachedPromise;
  cachedPromise = (async () => {
    if (!isConfigured || !supabase) {
      cachedPolicy = createPolicyHelpers();
      return cachedPolicy;
    }
    try {
      const { data, error } = await supabase.from("economy_settings").select("key, value_num");
      if (error || !Array.isArray(data)) {
        return cachedPolicy;
      }
      const map = {};
      for (const row of data) {
        if (row && row.key) map[row.key] = Number(row.value_num);
      }
      cachedPolicy = createPolicyHelpers(map);
      return cachedPolicy;
    } catch (_) {
      return cachedPolicy;
    }
  })();
  return cachedPromise;
}

export function buildEconomyTokens(policy) {
  const p = policy || cachedPolicy;
  const minDeposit = p.min_tournament_deposit_gp;
  const tFee = Math.max(1, Math.floor((minDeposit * p.tournament_entry_fee_bps) / 10000));
  const tHostFee = Math.floor((tFee * 70) / 100);
  const tJpFee = tFee - tHostFee;
  const tNet100Day = tHostFee * 700 - minDeposit;
  const usdtToGpExp = `1 USDT = ${fmt(p.usdt_to_gp_rate)} GP + ${fmt(p.usdt_deposit_exp_rate)} EXP`;

  return {
    signup_gp: `${fmt(p.signup_gp_bonus)} GP`,
    min_gp_reserve: `${fmt(p.min_gp_reserve)} GP`,
    referral_exp: `${fmt(p.referral_exp_bonus)} EXP`,
    referral_gp: `${fmt(p.referral_gp_bonus)} GP`,
    referral_combo: `+${fmt(p.referral_exp_bonus)} EXP + ${fmt(p.referral_gp_bonus)} GP`,
    usdt_to_gp: `1 USDT = ${fmt(p.usdt_to_gp_rate)} GP`,
    usdt_to_gp_exp: usdtToGpExp,
    usdt_deposit_exp: `1 USDT = ${fmt(p.usdt_deposit_exp_rate)} EXP`,
    daily_deposit_exp_cap: `${fmt(p.daily_deposit_exp_cap)} EXP`,
    dao_min_level: `Lv.${p.dao_min_level}`,
    dao_min_level_plus: `Lv.${p.dao_min_level}+`,
    dao_min_exp: `${fmt(p.daoMinExpTotal())} EXP`,
    min_tournament_deposit_gp: `${fmt(minDeposit)} GP`,
    min_tournament_deposit_man: `${fmtMan(minDeposit)} GP`,
    min_tournament_4w_gp: `${fmt(minDeposit * 4)} GP`,
    tournament_fee_pct: p.tourneyFeePct(),
    tournament_fee_gp: `${fmt(tFee)} GP`,
    tournament_host_fee_gp: `${fmt(tHostFee)} GP`,
    tournament_jp_fee_gp: `${fmt(tJpFee)} GP`,
    daily_entry_step_gp: `${fmt(p.daily_entry_fee_step_gp)} GP`,
    daily_reward_max_mult: `${fmt(p.daily_reward_max_multiplier)}배`,
    weekly_prize_pool_gp: `${fmt(p.weekly_game_prize_pool_gp)} GP`,
    lv10_tourney_roi_usdt: `+${fmt(tNet100Day)} GP`,
    lv10_tourney_roi_full: `+${fmt(tNet100Day)} GP / 주`,
    vault_deposit_sub: `${usdtToGpExp} 자동 적립`,
    vault_formula: `충전 전용 금고 · ${usdtToGpExp} · GP → USDT 출금 없음`,
    dao_heading: `금고 충전 & ONUT 스테이커 DAO`,
    gp_card_desc: `가입 시 ${fmt(p.signup_gp_bonus)} GP 지급. 일반 게임 일일 입장료(${fmt(p.daily_entry_fee_step_gp)} GP부터 단계 증가 · 최대 ${fmt(p.daily_reward_max_multiplier)}배 보상)와 유저 대회 개설·참가비(상금의 ${p.tourneyFeePct()})에 공통 사용합니다.`,
    usdt_card_desc: `opBNB 금고에 USDT를 입금해 GP를 충전합니다 (충전 전용 · 출금 없음). 잭팟·경제 정책은 ONUT 스테이커 DAO가 정합니다 — 100,000 ONUT 이상 스테이킹하면 안건 발의, 스테이킹한 지갑은 1 ONUT = 1표로 찬반 투표.`,
    usdt_card_li1: `금고 충전: ${usdtToGpExp} (수수료 없음)`,
    usdt_card_li2: `충전 보너스 EXP 일 최대 ${fmt(p.daily_deposit_exp_cap)} EXP`,
    usdt_card_li3: `GP → USDT 출금은 지원하지 않습니다`
  };
}

export function applyEconomyPolicyToDom(policy, root = document) {
  if (!root) return;
  const tokens = buildEconomyTokens(policy);
  root.querySelectorAll("[data-econ]").forEach((el) => {
    const key = el.getAttribute("data-econ");
    if (key && Object.prototype.hasOwnProperty.call(tokens, key)) {
      el.textContent = tokens[key];
    }
  });
}
