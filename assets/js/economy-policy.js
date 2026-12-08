// ONETORIA Shared Economy Policy Loader & DOM Synchronizer
// Reads public.economy_settings (updated via /admin) and syncs website guides & calculators in real time.
import { supabase, isConfigured } from "./supabase-init.js";

export const DEFAULT_ECONOMY_POLICY = Object.freeze({
  signup_gp_bonus: 5000,
  min_gp_reserve: 5000,
  referral_exp_bonus: 5000,
  referral_gp_bonus: 5000,
  gp_to_p_divisor: 1100,
  gp_to_p_fee_bps: 300,
  p_to_usdt_divisor: 1000,
  p_withdraw_fee_bps: 0,
  min_p_withdraw: 5000,
  min_withdraw_level: 1,
  usdt_to_p_rate: 1000,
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
  p.gp_to_p_divisor = Math.max(110, p.gp_to_p_divisor);
  p.gp_to_p_fee_bps = Math.min(5000, Math.max(0, p.gp_to_p_fee_bps));
  p.p_withdraw_fee_bps = Math.min(5000, Math.max(0, p.p_withdraw_fee_bps));
  p.min_withdraw_level = Math.max(1, Math.floor(p.min_withdraw_level));
  p.dao_min_level = Math.max(1, Math.floor(p.dao_min_level));
  p.min_gp_reserve = Math.max(0, Math.floor(p.min_gp_reserve));
  p.min_p_withdraw = Math.max(1, Math.floor(p.min_p_withdraw));
  p.min_tournament_deposit_gp = Math.max(1000, Math.floor(p.min_tournament_deposit_gp));

  const levelDenom = (lv = 1) => Math.max(100, p.gp_to_p_divisor - Math.max(1, Number(lv || 1)) * 10);
  const gpToNetP = (gp, lv = 1) =>
    Math.floor(Math.floor(Math.max(0, Number(gp) || 0) / levelDenom(lv)) * (10000 - p.gp_to_p_fee_bps) / 10000);
  const pToNetUsdt = (pt, lv = 1) =>
    Math.trunc((Math.max(0, Number(pt) || 0) / levelDenom(lv)) * (10000 - p.p_withdraw_fee_bps) / 10000 * 1e6) / 1e6;

  const gpFeePct = () => `${fmtDec(p.gp_to_p_fee_bps / 100, 2)}%`;
  const gpKeepMult = () => fmtDec((10000 - p.gp_to_p_fee_bps) / 10000, 4);
  const gpKeepPct = () => `${fmtDec((10000 - p.gp_to_p_fee_bps) / 100, 2)}%`;
  const pWithdrawFeePct = () => `${fmtDec(p.p_withdraw_fee_bps / 100, 2)}%`;
  const tourneyFeePct = () => `${fmtDec(p.tournament_entry_fee_bps / 100, 2)}%`;

  const daoMinExpTotal = () => {
    let sum = 0;
    for (let lv = 1; lv < p.dao_min_level; lv++) sum += Math.pow(2, lv) * 10000;
    return sum;
  };

  return {
    ...p,
    levelDenom,
    gpToNetP,
    pToNetUsdt,
    gpFeePct,
    gpKeepMult,
    gpKeepPct,
    pWithdrawFeePct,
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
  const lv10Denom = p.levelDenom(10);
  const lv10_1m_p = p.gpToNetP(1000000, 10);
  const lv10_1k_usdt = p.pToNetUsdt(1000, 10);
  const minDeposit = p.min_tournament_deposit_gp;
  const tFee = Math.max(1, Math.floor((minDeposit * p.tournament_entry_fee_bps) / 10000));
  const tHostFee = Math.floor((tFee * 70) / 100);
  const tJpFee = tFee - tHostFee;
  const tNet100Day = tHostFee * 700 - minDeposit;
  const tNet100P = p.gpToNetP(Math.max(0, tNet100Day), 10);
  const tNet100Usdt = p.pToNetUsdt(tNet100P, 10);
  const keepSuffix = p.gp_to_p_fee_bps > 0 ? ` × ${p.gpKeepMult()}` : "";
  const gpFormula = `⌊(GP - ${fmt(p.min_gp_reserve)}) ÷ (${fmt(p.gp_to_p_divisor)} - Lv×10)⌋${keepSuffix}`;
  const pWithdrawFormula = `P ÷ (${fmt(p.gp_to_p_divisor)} - Lv×10)`;
  const pToGpFormula = `1 P = (${fmt(p.gp_to_p_divisor)} - Lv×10) GP`;

  return {
    signup_gp: `${fmt(p.signup_gp_bonus)} GP`,
    min_gp_reserve: `${fmt(p.min_gp_reserve)} GP`,
    referral_exp: `${fmt(p.referral_exp_bonus)} EXP`,
    referral_gp: `${fmt(p.referral_gp_bonus)} GP`,
    referral_combo: `+${fmt(p.referral_exp_bonus)} EXP + ${fmt(p.referral_gp_bonus)} GP`,
    usdt_to_p: `1 USDT = ${fmt(p.usdt_to_p_rate)} P`,
    usdt_to_p_exp: `1 USDT = ${fmt(p.usdt_to_p_rate)} P + ${fmt(p.usdt_deposit_exp_rate)} EXP`,
    usdt_deposit_exp: `1 USDT = ${fmt(p.usdt_deposit_exp_rate)} EXP`,
    daily_deposit_exp_cap: `${fmt(p.daily_deposit_exp_cap)} EXP`,
    gp_to_p_divisor: `${fmt(p.gp_to_p_divisor)}`,
    gp_to_p_fee_pct: p.gpFeePct(),
    gp_to_p_keep_mult: p.gpKeepMult(),
    p_withdraw_fee_pct: p.pWithdrawFeePct(),
    min_withdraw_level: `Lv.${p.min_withdraw_level}`,
    min_p_withdraw: `${fmt(p.min_p_withdraw)} P`,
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
    gp_to_p_formula: gpFormula,
    p_to_usdt_formula: pWithdrawFormula,
    p_to_gp_formula: pToGpFormula,
    guide_gp_to_p_main: `1,000,000 GP ÷ (${fmt(p.gp_to_p_divisor)} - Lv×10)`,
    guide_p_to_usdt_main: `1,000 P ÷ (${fmt(p.gp_to_p_divisor)} - Lv×10)`,
    guide_p_to_usdt_sub: `Lv.${p.min_withdraw_level}부터 · 최소 ${fmt(p.min_p_withdraw)} P · 추가 수수료 ${p.pWithdrawFeePct()} · opBNB 정산`,
    guide_gp_to_p_sub: `항상 ${fmt(p.min_gp_reserve)} GP 유지 · 수수료 ${p.gpFeePct()} · Lv.10 기준 100만 GP = ${fmt(lv10_1m_p)} P`,
    lv10_1m_gp_to_p: `${fmt(lv10_1m_p)} P`,
    lv10_1k_p_to_usdt: `${lv10_1k_usdt.toFixed(4)} USDT`,
    lv10_1p_to_gp: `${fmt(lv10Denom)} GP`,
    lv10_tourney_roi_usdt: `≈ ${tNet100Usdt.toFixed(2)} USDT`,
    lv10_tourney_roi_full: `+${fmt(tNet100Day)} GP (Lv.10 ≈ ${tNet100Usdt.toFixed(2)} USDT/주)`,
    vault_withdraw_sub: `GP → P → USDT · Lv.${p.min_withdraw_level}부터 (최소 ${fmt(p.min_p_withdraw)} P)`,
    vault_deposit_sub: `1 USDT = ${fmt(p.usdt_to_p_rate)} P 자동 적립`,
    vault_formula: `출금 환산: GP→P ${gpFormula} · P→USDT ${pWithdrawFormula} (Lv.${p.min_withdraw_level}부터 · 최소 ${fmt(p.min_p_withdraw)} P · 추가 수수료 ${p.pWithdrawFeePct()})`,
    fn1_sub: `${fmt(p.min_gp_reserve)} GP 초과분 즉시 교환 가능`,
    dao_heading: `외부 정산 & Lv.${p.dao_min_level}+ DAO`,
    gp_card_desc: `가입 시 ${fmt(p.signup_gp_bonus)} GP 지급. 일반 게임 일일 입장료(${fmt(p.daily_entry_fee_step_gp)} GP부터 단계 증가 · 최대 ${fmt(p.daily_reward_max_multiplier)}배 보상)와 유저 대회 개설·참가비(상금의 ${p.tourneyFeePct()})에 공통 사용합니다.`,
    p_card_desc: `보유 GP 중 ${fmt(p.min_gp_reserve)} GP 초과분을 레벨에 비례해 P로 즉시 교환합니다. 레벨이 높을수록 분모(${fmt(p.gp_to_p_divisor)} - Lv×10)가 작아져 더 많은 P를 받습니다.`,
    usdt_card_desc: `교환한 P를 opBNB Chain 기반 USDT로 출금 정산하며, Lv.${p.dao_min_level}(누적 ${fmt(p.daoMinExpTotal())} EXP)부터 잭팟·경제 DAO 투표에 참여합니다.`,
    usdt_card_li1: `P → USDT 출금: ${pWithdrawFormula} (추가 출금 수수료 ${p.pWithdrawFeePct()} · Lv.10 기준 1,000 P = ${lv10_1k_usdt.toFixed(4)} USDT)`,
    usdt_card_li2: `USDT → P 충전: 1 USDT = ${fmt(p.usdt_to_p_rate)} P + ${fmt(p.usdt_deposit_exp_rate)} EXP (수수료 없음)`,
    usdt_card_li3: `Lv.${p.min_withdraw_level} 이상 출금 가능 · 최소 ${fmt(p.min_p_withdraw)} P · opBNB 지갑 즉시 정산`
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
