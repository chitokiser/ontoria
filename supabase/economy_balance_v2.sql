-- ============================================================
-- ONETORIA Economy Balance v2.0 Migration
-- Balanced Tokenomics Targets:
--   1) Level 1 Regular Player (Diligent Daily Play):
--      * GP -> P : P = floor(GP * Level / 200)  (Lv.1: 200 GP = 1 P, keep 5,000 GP)
--      * P -> USDT : USDT = P / 2,000           (2,000 P = 1 USDT, min 1,000 P = 0.50 USDT)
--      * Combined Lv.1 Rate: 400,000 GP = 2,000 P = 1.00 USDT
--      * Daily Progressive Entry Fee: 100 GP * N (capped at 2,000 GP/game from #20+)
--      * Proportional Reward: 0.3x ~ 5.0x entry fee
--      * Daily Net Profit Cap: 200,000 GP / day (= 0.50 USDT / day at Lv.1)
--      * Diligent Lv.1 Play (15~35 games/day): +40,000 ~ +200,000 GP = 0.10 ~ 0.50 USDT / day
--
--   2) User-Hosted Weekly Tournament (Closed-Loop Zero-Sum):
--      * Minimum Weekly Escrow: 1,000,000 GP
--      * Entry Fee: 0.35% of Prize Pool (35 bps) -> 3,500 GP per entry for 1M GP pool
--      * Fee Split: 70% Host (2,450 GP) / 30% Jackpot (1,050 GP)
--      * At ~100 entries/day (700 entries/week):
--        - Host Gross Revenue: 700 * 2,450 = 1,715,000 GP
--        - Less Escrow Deposit: -1,000,000 GP
--        - Host Weekly Net Profit: +715,000 GP = 3,575 P = 1.79 USDT / week (target 1.5~2.0 USDT)
--        - Jackpot Weekly Inflow: 735,000 (fees) + 260,000 (26% pool) = 995,000 GP
--
-- Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
-- ============================================================

-- 1. Update & Insert Balanced Economy Settings
insert into public.economy_settings (key, value_num, description) values
  ('usdt_to_p_rate',              950,     'USDT 입금 시 P 충전 비율 (1 USDT = 950 P, 5% 안전 스프레드)'),
  ('gp_to_p_divisor',             2000,    'GP -> P 교환 분모 (공식: floor(GP * Level / 2,000), Lv.1 기준 2,000 GP = 1 P)'),
  ('p_to_usdt_divisor',           1000,    'P -> USDT 출금 분모 (1,000 P = 1 USDT)'),
  ('min_p_withdraw',              500,     '최소 USDT 출금 신청 수량 (500 P = 0.50 USDT)'),
  ('daily_entry_fee_step_gp',     100,     '일반 게임 일일 입장료 단계 증가액 (1회 100, 2회 200, ... 최대 2,000 GP)'),
  ('daily_entry_fee_cap_gp',      2000,    '일반 게임 1회 최대 입장료 상한 (20회차 이후 2,000 GP 고정)'),
  ('daily_reward_max_multiplier', 10.0,    '일반 게임 입장료 대비 최대 GP 보상 배수 (0.3x ~ 10.0x)'),
  ('daily_max_net_reward_gp',     200000,  '일일 일반 게임 순수익 상한 GP (Lv.1 기준 200,000 GP = 0.50 USDT/일)'),
  ('tournament_entry_fee_bps',    35,      '대회 참가비 비율 (bps: 35 = 상금의 0.35%, 100만 GP 예치 시 3,500 GP)')
on conflict (key) do update
  set value_num = excluded.value_num,
      description = excluded.description,
      updated_at = now();

-- 2. RPC: GP -> P Instant Exchange (Reads dynamic gp_to_p_divisor = 200)
create or replace function public.exchange_gp_to_p(p_gp_amount bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_gp_bal bigint;
  v_level integer;
  v_min_reserve bigint := 5000;
  v_gp_divisor numeric(24,8);
  v_exchangeable bigint;
  v_p_out bigint;
  v_tx_ref text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  select coalesce(value_num, 2000) into v_gp_divisor
  from public.economy_settings where key = 'gp_to_p_divisor';
  if v_gp_divisor is null or v_gp_divisor <= 0 then v_gp_divisor := 2000; end if;

  select gp_balance into v_gp_bal
  from public.economy_accounts
  where user_id = v_uid
  for update;

  v_exchangeable := greatest(0, coalesce(v_gp_bal, 0) - v_min_reserve);
  if p_gp_amount is null or p_gp_amount <= 0 then
    return jsonb_build_object('ok', false, 'error', '교환할 GP 수량을 입력해 주세요.');
  end if;
  if p_gp_amount > v_exchangeable then
    return jsonb_build_object('ok', false, 'error', '최소 5,000 GP는 반드시 유지해야 합니다. 교환 가능 GP: ' || v_exchangeable::text);
  end if;

  select level into v_level from public.onetoria_users where id = v_uid;
  v_level := greatest(1, coalesce(v_level, 1));
  v_p_out := floor((p_gp_amount::numeric * v_level) / v_gp_divisor)::bigint;

  if v_p_out <= 0 then
    return jsonb_build_object('ok', false, 'error', '지급될 P가 1 미만입니다. 더 많은 GP를 입력해 주세요.');
  end if;

  v_tx_ref := 'gp2p:' || v_uid::text || ':' || extract(epoch from now())::bigint::text;

  update public.economy_accounts
  set gp_balance = gp_balance - p_gp_amount,
      p_balance = p_balance + v_p_out,
      p_total_earned = p_total_earned + v_p_out,
      updated_at = now()
  where user_id = v_uid;

  insert into public.economy_transactions (user_id, asset, tx_type, amount, counterparty, reference_id, memo)
  values
    (v_uid, 'GP', 'EXCHANGE_TO_P', -p_gp_amount, 'P_EXCHANGE', v_tx_ref, 'Lv.' || v_level || ' GP -> P 교환 (1/' || v_gp_divisor::bigint || ')'),
    (v_uid, 'P', 'EXCHANGE_FROM_GP', v_p_out, 'GP_EXCHANGE', v_tx_ref, 'Lv.' || v_level || ' GP -> P 지급');

  return jsonb_build_object(
    'ok', true,
    'gpSpent', p_gp_amount,
    'pEarned', v_p_out,
    'level', v_level,
    'gpDivisor', v_gp_divisor
  );
end;
$$;

grant execute on function public.exchange_gp_to_p(bigint) to authenticated;

-- 3. RPC: P -> USDT Withdrawal Request (Uses dynamic p_to_usdt_divisor = 2000 & min_p_withdraw = 1000)
create or replace function public.request_p_to_usdt(p_amount bigint, p_wallet_address text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_p_bal bigint;
  v_divisor numeric(24,8);
  v_min_p bigint;
  v_usdt numeric(24,6);
  v_order_id uuid;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  select value_num into v_divisor from public.economy_settings where key = 'p_to_usdt_divisor';
  select value_num::bigint into v_min_p from public.economy_settings where key = 'min_p_withdraw';
  v_divisor := coalesce(v_divisor, 2000);
  v_min_p := coalesce(v_min_p, 1000);

  if p_amount is null or p_amount < v_min_p then
    return jsonb_build_object('ok', false, 'error', '최소 USDT 출금 신청 수량은 ' || v_min_p::text || ' P입니다.');
  end if;

  if length(trim(coalesce(p_wallet_address, ''))) < 10 then
    return jsonb_build_object('ok', false, 'error', '수취할 opBNB/BSC 지갑 주소를 입력해 주세요.');
  end if;

  select p_balance into v_p_bal
  from public.economy_accounts
  where user_id = v_uid
  for update;

  if v_p_bal is null or v_p_bal < p_amount then
    return jsonb_build_object('ok', false, 'error', '보유 P 잔액이 부족합니다.');
  end if;

  v_usdt := trunc(p_amount::numeric / v_divisor, 6);

  update public.economy_accounts
  set p_balance = p_balance - p_amount,
      p_locked = p_locked + p_amount,
      updated_at = now()
  where user_id = v_uid;

  insert into public.exchange_orders (user_id, p_amount, divisor, net_usdt, wallet_address, network, status)
  values (v_uid, p_amount, v_divisor, v_usdt, trim(p_wallet_address), 'opBNB', 'PENDING')
  returning id into v_order_id;

  insert into public.economy_transactions (user_id, asset, tx_type, amount, counterparty, reference_id, memo)
  values (v_uid, 'P', 'USDT_WITHDRAW_LOCK', -p_amount, 'USDT_ESCROW', v_order_id::text, 'USDT 출금 신청 잠금 (' || v_usdt::text || ' USDT)');

  return jsonb_build_object('ok', true, 'orderId', v_order_id, 'netUsdt', v_usdt, 'divisor', v_divisor);
end;
$$;

grant execute on function public.request_p_to_usdt(bigint, text) to authenticated;

-- 4. RPC: Get Daily Game Status (100 GP step, 2,000 GP cap, 5.0x max, 200,000 GP daily net cap)
create or replace function public.get_daily_game_status()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  v_step bigint;
  v_fee_cap bigint;
  v_max_mult numeric;
  v_daily_max_net bigint;
  v_today_count integer := 0;
  v_today_net_gp bigint := 0;
  v_next_play_no integer;
  v_next_fee bigint;
  v_gp bigint := 0;
  v_p bigint := 0;
  v_level integer := 1;
  v_curr_exp numeric := 0;
  v_total_exp numeric := 0;
begin
  select coalesce(value_num::bigint, 100) into v_step
  from public.economy_settings where key = 'daily_entry_fee_step_gp';
  if v_step is null or v_step <= 0 then v_step := 100; end if;

  select coalesce(value_num::bigint, 2000) into v_fee_cap
  from public.economy_settings where key = 'daily_entry_fee_cap_gp';
  if v_fee_cap is null or v_fee_cap < v_step then v_fee_cap := 2000; end if;

  select coalesce(value_num, 5.0) into v_max_mult
  from public.economy_settings where key = 'daily_reward_max_multiplier';
  if v_max_mult is null or v_max_mult <= 0 then v_max_mult := 5.0; end if;

  select coalesce(value_num::bigint, 200000) into v_daily_max_net
  from public.economy_settings where key = 'daily_max_net_reward_gp';
  if v_daily_max_net is null or v_daily_max_net <= 0 then v_daily_max_net := 200000; end if;

  if v_uid is null then
    return jsonb_build_object(
      'ok', true,
      'authenticated', false,
      'todayDate', v_today,
      'todayPlayCount', 0,
      'todayNetGp', 0,
      'dailyMaxNetGp', v_daily_max_net,
      'nextPlayNo', 1,
      'feeStepGp', v_step,
      'feeCapGp', v_fee_cap,
      'nextEntryFeeGp', v_step,
      'maxRewardMultiplier', v_max_mult,
      'maxExpectedRewardGp', floor(v_step * v_max_mult)::bigint
    );
  end if;

  insert into public.onetoria_users (id, nickname)
  values (v_uid, 'Player')
  on conflict (id) do nothing;

  insert into public.economy_accounts (user_id)
  values (v_uid)
  on conflict (user_id) do nothing;

  select count(*)::integer into v_today_count
  from public.daily_game_sessions
  where user_id = v_uid
    and play_date = v_today
    and status in ('STARTED', 'COMPLETED');

  select coalesce(sum(greatest(0, gp_reward - entry_fee_gp)), 0)::bigint into v_today_net_gp
  from public.daily_game_sessions
  where user_id = v_uid
    and play_date = v_today
    and status = 'COMPLETED';

  select coalesce(gp_balance, 0), coalesce(p_balance, 0)
  into v_gp, v_p
  from public.economy_accounts
  where user_id = v_uid;

  select coalesce(level, 1), coalesce(current_exp, 0), coalesce(total_exp, 0)
  into v_level, v_curr_exp, v_total_exp
  from public.onetoria_users
  where id = v_uid;

  v_next_play_no := v_today_count + 1;
  v_next_fee := least(v_fee_cap, v_next_play_no * v_step);

  return jsonb_build_object(
    'ok', true,
    'authenticated', true,
    'todayDate', v_today,
    'todayPlayCount', v_today_count,
    'todayNetGp', v_today_net_gp,
    'dailyMaxNetGp', v_daily_max_net,
    'remainingDailyNetGp', greatest(0, v_daily_max_net - v_today_net_gp),
    'nextPlayNo', v_next_play_no,
    'feeStepGp', v_step,
    'feeCapGp', v_fee_cap,
    'nextEntryFeeGp', v_next_fee,
    'maxRewardMultiplier', v_max_mult,
    'maxExpectedRewardGp', floor(v_next_fee * v_max_mult)::bigint,
    'gpBalance', v_gp,
    'pBalance', v_p,
    'level', v_level,
    'currentExp', v_curr_exp,
    'totalExp', v_total_exp
  );
end;
$$;

grant execute on function public.get_daily_game_status() to anon, authenticated;

-- 5. RPC: Start Paid General Game Session (100 GP * N capped at 2,000 GP)
create or replace function public.start_onetoria_game_session(p_game_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  v_step bigint;
  v_fee_cap bigint;
  v_max_mult numeric;
  v_today_count integer;
  v_play_no integer;
  v_fee bigint;
  v_gp bigint;
  v_session_id uuid;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  if p_game_id is null or length(trim(p_game_id)) = 0 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_GAME_ID');
  end if;

  select coalesce(value_num::bigint, 100) into v_step
  from public.economy_settings where key = 'daily_entry_fee_step_gp';
  if v_step is null or v_step <= 0 then v_step := 100; end if;

  select coalesce(value_num::bigint, 2000) into v_fee_cap
  from public.economy_settings where key = 'daily_entry_fee_cap_gp';
  if v_fee_cap is null or v_fee_cap < v_step then v_fee_cap := 2000; end if;

  select coalesce(value_num, 5.0) into v_max_mult
  from public.economy_settings where key = 'daily_reward_max_multiplier';
  if v_max_mult is null or v_max_mult <= 0 then v_max_mult := 5.0; end if;

  insert into public.onetoria_users (id, nickname)
  values (v_uid, 'Player')
  on conflict (id) do nothing;

  insert into public.economy_accounts (user_id)
  values (v_uid)
  on conflict (user_id) do nothing;

  select gp_balance into v_gp
  from public.economy_accounts
  where user_id = v_uid
  for update;

  select count(*)::integer into v_today_count
  from public.daily_game_sessions
  where user_id = v_uid
    and play_date = v_today
    and status in ('STARTED', 'COMPLETED');

  v_play_no := v_today_count + 1;
  v_fee := least(v_fee_cap, v_play_no * v_step);

  if v_gp < v_fee then
    return jsonb_build_object(
      'ok', false,
      'error', 'INSUFFICIENT_GP',
      'requiredGp', v_fee,
      'gpBalance', v_gp
    );
  end if;

  update public.economy_accounts
  set gp_balance = gp_balance - v_fee,
      updated_at = now()
  where user_id = v_uid
  returning gp_balance into v_gp;

  insert into public.daily_game_sessions (user_id, game_id, play_date, daily_play_no, entry_fee_gp, status)
  values (v_uid, trim(p_game_id), v_today, v_play_no, v_fee, 'STARTED')
  returning id into v_session_id;

  insert into public.economy_transactions (user_id, asset, tx_type, amount, reference_id, memo, idempotency_key)
  values (
    v_uid,
    'GP',
    'GAME_ENTRY_FEE',
    -v_fee,
    v_session_id::text,
    trim(p_game_id) || ' 일일 ' || v_play_no || '회차 입장료',
    'game_entry:' || v_session_id::text
  );

  return jsonb_build_object(
    'ok', true,
    'sessionId', v_session_id,
    'gameId', trim(p_game_id),
    'playNo', v_play_no,
    'entryFeeGp', v_fee,
    'maxRewardMultiplier', v_max_mult,
    'maxRewardGp', floor(v_fee * v_max_mult)::bigint,
    'gpBalance', v_gp,
    'nextEntryFeeGp', least(v_fee_cap, (v_play_no + 1) * v_step)
  );
end;
$$;

grant execute on function public.start_onetoria_game_session(text) to authenticated;

-- 6. RPC: Finish Paid General Game Session (0.3x ~ 5.0x reward with 200,000 GP daily net cap)
create or replace function public.finish_onetoria_game_session(
  p_session_id uuid,
  p_score integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_sess record;
  v_max_mult numeric;
  v_step bigint;
  v_fee_cap bigint;
  v_daily_max_net bigint;
  v_today_net_earned bigint := 0;
  v_remaining_net_cap bigint := 0;
  v_cap_applied boolean := false;
  v_target_score numeric;
  v_ratio numeric;
  v_mult numeric;
  v_gp_reward bigint := 0;
  v_level integer := 1;
  v_exp numeric(24,4) := 0;
  v_exp_res jsonb;
  v_gp_balance bigint;
  v_today_count integer;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  if p_score is null or p_score < 0 or p_score > 10000000 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_SCORE');
  end if;

  select * into v_sess
  from public.daily_game_sessions
  where id = p_session_id and user_id = v_uid
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'SESSION_NOT_FOUND');
  end if;

  if v_sess.status <> 'STARTED' then
    return jsonb_build_object('ok', false, 'error', 'SESSION_ALREADY_SETTLED');
  end if;

  select coalesce(value_num, 5.0) into v_max_mult
  from public.economy_settings where key = 'daily_reward_max_multiplier';
  if v_max_mult is null or v_max_mult <= 0 then v_max_mult := 5.0; end if;

  select coalesce(value_num::bigint, 100) into v_step
  from public.economy_settings where key = 'daily_entry_fee_step_gp';
  if v_step is null or v_step <= 0 then v_step := 100; end if;

  select coalesce(value_num::bigint, 2000) into v_fee_cap
  from public.economy_settings where key = 'daily_entry_fee_cap_gp';
  if v_fee_cap is null or v_fee_cap < v_step then v_fee_cap := 2000; end if;

  select coalesce(value_num::bigint, 200000) into v_daily_max_net
  from public.economy_settings where key = 'daily_max_net_reward_gp';
  if v_daily_max_net is null or v_daily_max_net <= 0 then v_daily_max_net := 200000; end if;

  -- Normalized target score per game (matches onetoria-sdk.js)
  v_target_score := case v_sess.game_id
    when 'tetris' then 4000.0
    when 'game2048' then 4000.0
    when 'memory' then 1800.0
    when 'shmup' then 6000.0
    when 'arcade1942' then 6000.0
    when 'bubblebobble' then 6000.0
    when 'wonderboy' then 6000.0
    when 'fps3d' then 6000.0
    when 'fighter' then 6000.0
    when 'hexgl' then 6000.0
    when 'dogfight' then 6000.0
    when 'tanks' then 6000.0
    else 3000.0
  end;

  if p_score > 0 then
    v_ratio := least(1.0, greatest(0.0, p_score::numeric / v_target_score));
    v_mult := least(v_max_mult, 0.30 + (v_ratio * (v_max_mult - 0.30)));
    v_gp_reward := floor(v_sess.entry_fee_gp * v_mult)::bigint;
  else
    v_gp_reward := 0;
  end if;

  -- Enforce Daily Net Profit Cap (default 200,000 GP = 0.50 USDT/day at Lv.1)
  select coalesce(sum(greatest(0, gp_reward - entry_fee_gp)), 0)::bigint into v_today_net_earned
  from public.daily_game_sessions
  where user_id = v_uid
    and play_date = v_sess.play_date
    and status = 'COMPLETED'
    and id <> p_session_id;

  v_remaining_net_cap := greatest(0, v_daily_max_net - v_today_net_earned);
  if v_gp_reward > v_sess.entry_fee_gp and (v_gp_reward - v_sess.entry_fee_gp) > v_remaining_net_cap then
    v_gp_reward := v_sess.entry_fee_gp + v_remaining_net_cap;
    v_cap_applied := true;
  end if;

  select coalesce(level, 1) into v_level
  from public.onetoria_users where id = v_uid;

  v_exp := round((v_sess.entry_fee_gp::numeric * v_level::numeric) / 200.0, 4);

  update public.economy_accounts
  set gp_balance = gp_balance + v_gp_reward,
      gp_total_earned = gp_total_earned + v_gp_reward,
      updated_at = now()
  where user_id = v_uid
  returning gp_balance into v_gp_balance;

  if v_gp_reward > 0 then
    insert into public.economy_transactions (user_id, asset, tx_type, amount, reference_id, memo, idempotency_key)
    values (
      v_uid,
      'GP',
      'GAME_REWARD',
      v_gp_reward,
      p_session_id::text,
      v_sess.game_id || ' 일일 ' || v_sess.daily_play_no || '회차 비례 보상 (입장료 ' || v_sess.entry_fee_gp || ' GP)',
      'game_reward:' || p_session_id::text
    );
  end if;

  if v_exp > 0 then
    v_exp_res := public.add_onetoria_exp(v_uid, v_exp, 'GAME_PLAY', p_session_id::text);
  end if;

  insert into public.onetoria_game_scores (user_id, game_id, score, ugp_earned, exp_earned)
  values (v_uid, v_sess.game_id, p_score, v_gp_reward::integer, floor(v_exp)::integer);

  update public.daily_game_sessions
  set score = p_score,
      gp_reward = v_gp_reward,
      exp_reward = v_exp,
      status = 'COMPLETED',
      completed_at = now()
  where id = p_session_id;

  select count(*)::integer into v_today_count
  from public.daily_game_sessions
  where user_id = v_uid
    and play_date = v_sess.play_date
    and status in ('STARTED', 'COMPLETED');

  select level into v_level from public.onetoria_users where id = v_uid;

  return jsonb_build_object(
    'ok', true,
    'sessionId', p_session_id,
    'playNo', v_sess.daily_play_no,
    'entryFeeGp', v_sess.entry_fee_gp,
    'gpEarned', v_gp_reward,
    'netGp', v_gp_reward - v_sess.entry_fee_gp,
    'dailyNetCapReached', v_cap_applied,
    'todayNetGp', v_today_net_earned + greatest(0, v_gp_reward - v_sess.entry_fee_gp),
    'dailyMaxNetGp', v_daily_max_net,
    'expEarned', v_exp,
    'gpBalance', v_gp_balance,
    'level', v_level,
    'todayPlayCount', v_today_count,
    'nextEntryFeeGp', least(v_fee_cap, (v_today_count + 1) * v_step)
  );
end;
$$;

grant execute on function public.finish_onetoria_game_session(uuid, integer) to authenticated;

-- 7. RPC: Create Single Tournament (Entry Fee = Prize Pool * 0.35% [35 bps] -> 3,500 GP per 1M GP)
create or replace function public.create_tournament(
  p_game_id text,
  p_title text,
  p_prize_pool_gp bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_gp_bal bigint;
  v_fee_bps numeric;
  v_entry_fee bigint;
  v_tid uuid;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;
  if p_game_id is null or p_game_id not in (
    'tetris', 'game2048', 'suika', 'memory', 'bankpanic', 'relay',
    'billiards', 'shmup', 'arcade1942', 'bubblebobble', 'wonderboy',
    'fps3d', 'fighter', 'hexgl', 'dogfight', 'tanks'
  ) then
    return jsonb_build_object('ok', false, 'error', '지원하지 않는 게임입니다. ONETORIA 일반 게임 16종만 대회 개설이 가능합니다.');
  end if;
  if p_prize_pool_gp is null or p_prize_pool_gp < 1000000 then
    return jsonb_build_object('ok', false, 'error', '대회 개설 최소 예치금은 1,000,000 GP입니다.');
  end if;
  if length(trim(coalesce(p_title, ''))) < 2 then
    return jsonb_build_object('ok', false, 'error', '대회 이름을 2자 이상 입력해 주세요.');
  end if;

  select coalesce(value_num, 35) into v_fee_bps
  from public.economy_settings where key = 'tournament_entry_fee_bps';
  if v_fee_bps is null or v_fee_bps <= 0 then v_fee_bps := 35; end if;

  select gp_balance into v_gp_bal
  from public.economy_accounts
  where user_id = v_uid
  for update;

  if v_gp_bal is null or (v_gp_bal - p_prize_pool_gp) < 5000 then
    return jsonb_build_object('ok', false, 'error', '예치 후에도 최소 5,000 GP를 보유해야 합니다.');
  end if;

  v_entry_fee := greatest(1, floor((p_prize_pool_gp::numeric * v_fee_bps) / 10000.0)::bigint);

  update public.economy_accounts
  set gp_balance = gp_balance - p_prize_pool_gp,
      updated_at = now()
  where user_id = v_uid;

  insert into public.tournaments (creator_id, game_id, title, prize_pool_gp, entry_fee_gp)
  values (v_uid, p_game_id, trim(p_title), p_prize_pool_gp, v_entry_fee)
  returning id into v_tid;

  insert into public.economy_transactions (user_id, asset, tx_type, amount, counterparty, reference_id, memo)
  values (v_uid, 'GP', 'TOURNAMENT_ESCROW', -p_prize_pool_gp, 'TOURNAMENT:' || v_tid::text, v_tid::text, '유저 대회 개설 상금 예치');

  return jsonb_build_object('ok', true, 'tournamentId', v_tid, 'entryFeeGp', v_entry_fee);
end;
$$;

grant execute on function public.create_tournament(text, text, bigint) to authenticated;

-- 8. RPC: Create Recurring Weekly Tournament (Synced to 0.35% [35 bps] Entry Fee)
create or replace function public.create_recurring_tournament(
  p_game_id text,
  p_title text,
  p_weekly_prize_pool_gp bigint,
  p_weeks integer default 1
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_weeks integer := coalesce(p_weeks, 1);
  v_clean_title text := trim(coalesce(p_title, ''));
  v_total_deposit bigint;
  v_remaining_escrow bigint;
  v_gp_bal bigint;
  v_fee_bps numeric;
  v_entry_fee bigint;
  v_week_end timestamptz;
  v_schedule_id uuid := null;
  v_tid uuid;
  v_first_title text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  if p_game_id is null or p_game_id not in (
    'tetris', 'game2048', 'suika', 'memory', 'bankpanic', 'relay',
    'billiards', 'shmup', 'arcade1942', 'bubblebobble', 'wonderboy',
    'fps3d', 'fighter', 'hexgl', 'dogfight', 'tanks'
  ) then
    return jsonb_build_object('ok', false, 'error', '지원하지 않는 게임입니다. ONETORIA 일반 게임 16종만 대회 개설이 가능합니다.');
  end if;

  if v_weeks < 1 or v_weeks > 52 then
    return jsonb_build_object('ok', false, 'error', '연속 개설 기간은 1주~52주 사이로 선택해 주세요.');
  end if;

  if p_weekly_prize_pool_gp is null or p_weekly_prize_pool_gp < 1000000 then
    return jsonb_build_object('ok', false, 'error', '주당 최소 예치금은 1,000,000 GP입니다.');
  end if;

  if length(v_clean_title) < 2 then
    return jsonb_build_object('ok', false, 'error', '대회 이름을 2자 이상 입력해 주세요.');
  end if;

  select coalesce(value_num, 35) into v_fee_bps
  from public.economy_settings where key = 'tournament_entry_fee_bps';
  if v_fee_bps is null or v_fee_bps <= 0 then v_fee_bps := 35; end if;

  v_total_deposit := p_weekly_prize_pool_gp * v_weeks;
  v_remaining_escrow := p_weekly_prize_pool_gp * (v_weeks - 1);

  select gp_balance into v_gp_bal
  from public.economy_accounts
  where user_id = v_uid
  for update;

  if v_gp_bal is null or (v_gp_bal - v_total_deposit) < 5000 then
    return jsonb_build_object(
      'ok', false,
      'error', v_weeks || '주 연속 개설에는 총 ' || to_char(v_total_deposit, 'FM999,999,999,999') || ' GP 예치가 필요하며, 예치 후 최소 5,000 GP를 보유해야 합니다.'
    );
  end if;

  v_entry_fee := greatest(1, floor((p_weekly_prize_pool_gp::numeric * v_fee_bps) / 10000.0)::bigint);
  v_week_end := public.onetoria_next_sunday_end(now());

  update public.economy_accounts
  set gp_balance = gp_balance - v_total_deposit,
      updated_at = now()
  where user_id = v_uid;

  if v_weeks > 1 then
    insert into public.tournament_schedules (
      creator_id, game_id, base_title, weekly_prize_pool_gp,
      total_weeks, weeks_launched, total_escrow_gp, remaining_escrow_gp,
      next_launch_at, status
    )
    values (
      v_uid, p_game_id, v_clean_title, p_weekly_prize_pool_gp,
      v_weeks, 1, v_total_deposit, v_remaining_escrow,
      v_week_end, 'ACTIVE'
    )
    returning id into v_schedule_id;

    v_first_title := v_clean_title || ' (1/' || v_weeks || '주차)';
  else
    v_first_title := v_clean_title;
  end if;

  insert into public.tournaments (
    creator_id, game_id, title, prize_pool_gp, entry_fee_gp,
    starts_at, ends_at, schedule_id, week_index, total_weeks
  )
  values (
    v_uid, p_game_id, v_first_title, p_weekly_prize_pool_gp, v_entry_fee,
    now(), v_week_end, v_schedule_id, 1, v_weeks
  )
  returning id into v_tid;

  insert into public.economy_transactions (user_id, asset, tx_type, amount, reference_id, memo)
  values (
    v_uid,
    'GP',
    'TOURNAMENT_DEPOSIT',
    -v_total_deposit,
    coalesce(v_schedule_id, v_tid)::text,
    case
      when v_weeks > 1 then '[' || v_clean_title || '] ' || v_weeks || '주 매주 자동 개설 일괄 예치 (주당 ' || p_weekly_prize_pool_gp || ' GP)'
      else '[' || v_clean_title || '] 대회 상금 예치'
    end
  );

  return jsonb_build_object(
    'ok', true,
    'tournamentId', v_tid,
    'scheduleId', v_schedule_id,
    'weeks', v_weeks,
    'weeklyPrizePoolGp', p_weekly_prize_pool_gp,
    'totalDepositGp', v_total_deposit,
    'entryFeeGp', v_entry_fee,
    'weekEndAt', v_week_end
  );
end;
$$;

grant execute on function public.create_recurring_tournament(text, text, bigint, integer) to authenticated;

-- 9. RPC: Auto-Launcher for Recurring Weekly Tournaments (Synced to 0.35% [35 bps] Entry Fee)
create or replace function public.launch_due_recurring_tournaments()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_s record;
  v_next_week integer;
  v_fee_bps numeric;
  v_entry_fee bigint;
  v_week_start timestamptz;
  v_week_end timestamptz;
  v_launched_count integer := 0;
begin
  select coalesce(value_num, 35) into v_fee_bps
  from public.economy_settings where key = 'tournament_entry_fee_bps';
  if v_fee_bps is null or v_fee_bps <= 0 then v_fee_bps := 35; end if;

  for v_s in (
    select *
    from public.tournament_schedules
    where status = 'ACTIVE'
      and weeks_launched < total_weeks
      and remaining_escrow_gp >= weekly_prize_pool_gp
      and next_launch_at <= now()
    for update skip locked
  ) loop
    v_next_week := v_s.weeks_launched + 1;
    v_entry_fee := greatest(1, floor((v_s.weekly_prize_pool_gp::numeric * v_fee_bps) / 10000.0)::bigint);
    v_week_start := now();
    v_week_end := public.onetoria_next_sunday_end(v_week_start + interval '1 minute');

    insert into public.tournaments (
      creator_id, game_id, title, prize_pool_gp, entry_fee_gp,
      starts_at, ends_at, schedule_id, week_index, total_weeks
    )
    values (
      v_s.creator_id,
      v_s.game_id,
      v_s.base_title || ' (' || v_next_week || '/' || v_s.total_weeks || '주차)',
      v_s.weekly_prize_pool_gp,
      v_entry_fee,
      v_week_start,
      v_week_end,
      v_s.id,
      v_next_week,
      v_s.total_weeks
    );

    update public.tournament_schedules
    set weeks_launched = v_next_week,
        remaining_escrow_gp = greatest(0, remaining_escrow_gp - v_s.weekly_prize_pool_gp),
        next_launch_at = v_week_end,
        status = case when v_next_week >= total_weeks then 'COMPLETED' else 'ACTIVE' end
    where id = v_s.id;

    v_launched_count := v_launched_count + 1;
  end loop;

  return jsonb_build_object(
    'ok', true,
    'launchedTournaments', v_launched_count
  );
end;
$$;

-- 10. RPC: Join Tournament (Uses updated EXP divisor = gp_to_p_divisor)
create or replace function public.join_tournament(p_tournament_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_t record;
  v_gp_bal bigint;
  v_level integer;
  v_creator_share bigint;
  v_jackpot_share bigint;
  v_exp_gain numeric(24,4);
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  select * into v_t from public.tournaments where id = p_tournament_id and status = 'ACTIVE' for update;
  if v_t.id is null then
    return jsonb_build_object('ok', false, 'error', '진행 중인 대회를 찾을 수 없습니다.');
  end if;

  select gp_balance into v_gp_bal from public.economy_accounts where user_id = v_uid for update;
  if v_gp_bal is null or v_gp_bal < v_t.entry_fee_gp then
    return jsonb_build_object('ok', false, 'error', '대회 참가비(' || v_t.entry_fee_gp || ' GP)가 부족합니다.');
  end if;

  v_creator_share := floor(v_t.entry_fee_gp * 0.70)::bigint;
  v_jackpot_share := v_t.entry_fee_gp - v_creator_share;

  update public.economy_accounts
  set gp_balance = gp_balance - v_t.entry_fee_gp, updated_at = now()
  where user_id = v_uid;

  update public.economy_accounts
  set gp_balance = gp_balance + v_creator_share,
      gp_total_earned = gp_total_earned + v_creator_share,
      updated_at = now()
  where user_id = v_t.creator_id;

  insert into public.jackpot_ledger (source_type, amount_gp, reference_id, memo)
  values ('TOURNAMENT_FEE_30', v_jackpot_share, p_tournament_id::text, v_t.title || ' 참가비 30% 적립');

  update public.tournaments
  set creator_revenue_gp = creator_revenue_gp + v_creator_share,
      jackpot_contrib_gp = jackpot_contrib_gp + v_jackpot_share,
      participant_count = participant_count + 1
  where id = p_tournament_id;

  insert into public.tournament_entries (tournament_id, user_id, play_count)
  values (p_tournament_id, v_uid, 1)
  on conflict (tournament_id, user_id) do update set play_count = tournament_entries.play_count + 1;

  insert into public.economy_transactions (user_id, asset, tx_type, amount, counterparty, reference_id, memo)
  values
    (v_uid, 'GP', 'TOURNAMENT_ENTRY_FEE', -v_t.entry_fee_gp, 'TOURNAMENT', p_tournament_id::text, v_t.title || ' 참가비'),
    (v_t.creator_id, 'GP', 'TOURNAMENT_CREATOR_70', v_creator_share, 'PARTICIPANT', p_tournament_id::text, v_t.title || ' 개설자 수익 70%');

  select level into v_level from public.onetoria_users where id = v_uid;
  v_exp_gain := round((v_t.entry_fee_gp::numeric * greatest(1, coalesce(v_level, 1))) / 200.0, 4);
  perform public.add_onetoria_exp(v_uid, v_exp_gain, 'TOURNAMENT_PLAY', p_tournament_id::text);

  return jsonb_build_object(
    'ok', true,
    'feePaid', v_t.entry_fee_gp,
    'creatorShare', v_creator_share,
    'jackpotShare', v_jackpot_share,
    'expEarned', v_exp_gain
  );
end;
$$;

grant execute on function public.join_tournament(uuid) to authenticated;

