-- ============================================================
-- ONETORIA Independent Arcade — Daily Progressive Entry Fee & Proportional GP Reward
-- General Play Entry Fee (separate from Tournament Fee):
--   Daily Play #1: 50 GP | #2: 100 GP | #3: 150 GP | #N: 50 * N GP (resets daily 00:00 UTC+7)
--   GP Reward scales proportionally with Entry Fee (up to 3.0x on high score)
--   EXP Reward follows Economy v1.0: entry_fee * (Level / 2000)
-- Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
-- ============================================================

-- 1. Admin-configurable daily arcade settings
insert into public.economy_settings (key, value_num, description) values
  ('daily_entry_fee_step_gp', 50, '일반 게임 일일 입장료 단계 증가액 (1회 50, 2회 100, 3회 150 GP...)'),
  ('daily_reward_max_multiplier', 10.0, '일반 게임 입장료 대비 최대 GP 보상 배수 (하드 상한: 최대 10배)')
on conflict (key) do nothing;

-- 2. Daily Game Sessions Table (prevents duplicate claims & tracks daily count across all games)
create table if not exists public.daily_game_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.onetoria_users(id) on delete cascade,
  game_id text not null,
  play_date date not null default ((now() at time zone 'Asia/Bangkok')::date),
  daily_play_no integer not null check (daily_play_no >= 1),
  entry_fee_gp bigint not null check (entry_fee_gp >= 0),
  score integer not null default 0 check (score >= 0),
  gp_reward bigint not null default 0 check (gp_reward >= 0),
  exp_reward numeric(24,4) not null default 0,
  status text not null default 'STARTED' check (status in ('STARTED', 'COMPLETED', 'CANCELLED')),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists idx_daily_game_sessions_user_date
  on public.daily_game_sessions (user_id, play_date desc, created_at desc);

alter table public.daily_game_sessions enable row level security;

drop policy if exists "Users read own daily game sessions" on public.daily_game_sessions;
create policy "Users read own daily game sessions"
  on public.daily_game_sessions for select
  using (auth.uid() = user_id);

-- 3. RPC: Get Daily Game Status (next entry fee, today play count, balance)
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
  v_max_mult numeric;
  v_today_count integer := 0;
  v_next_play_no integer;
  v_next_fee bigint;
  v_gp bigint := 0;
  v_p bigint := 0;
  v_level integer := 1;
  v_curr_exp numeric := 0;
  v_total_exp numeric := 0;
begin
  select coalesce(value_num::bigint, 50) into v_step
  from public.economy_settings where key = 'daily_entry_fee_step_gp';
  if v_step is null or v_step <= 0 then v_step := 50; end if;

  select coalesce(value_num, 3.0) into v_max_mult
  from public.economy_settings where key = 'daily_reward_max_multiplier';
  if v_max_mult is null or v_max_mult <= 0 then v_max_mult := 3.0; end if;

  if v_uid is null then
    return jsonb_build_object(
      'ok', true,
      'authenticated', false,
      'todayDate', v_today,
      'todayPlayCount', 0,
      'nextPlayNo', 1,
      'feeStepGp', v_step,
      'nextEntryFeeGp', v_step,
      'maxRewardMultiplier', v_max_mult,
      'maxExpectedRewardGp', floor(v_step * v_max_mult)::bigint
    );
  end if;

  -- Ensure account rows exist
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

  select gp_balance, p_balance into v_gp, v_p
  from public.economy_accounts where user_id = v_uid;

  select level, coalesce(current_exp, 0), coalesce(total_exp, 0)
  into v_level, v_curr_exp, v_total_exp
  from public.onetoria_users where id = v_uid;

  v_next_play_no := v_today_count + 1;
  v_next_fee := v_next_play_no * v_step;

  return jsonb_build_object(
    'ok', true,
    'authenticated', true,
    'todayDate', v_today,
    'todayPlayCount', v_today_count,
    'nextPlayNo', v_next_play_no,
    'feeStepGp', v_step,
    'nextEntryFeeGp', v_next_fee,
    'maxRewardMultiplier', v_max_mult,
    'maxExpectedRewardGp', floor(v_next_fee * v_max_mult)::bigint,
    'gpBalance', coalesce(v_gp, 0),
    'pBalance', coalesce(v_p, 0),
    'level', coalesce(v_level, 1),
    'currentExp', coalesce(v_curr_exp, 0),
    'totalExp', coalesce(v_total_exp, 0)
  );
end;
$$;

grant execute on function public.get_daily_game_status() to anon, authenticated;

-- 4. RPC: Start Paid General Game Session (deducts daily progressive entry fee: 50, 100, 150...)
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

  select coalesce(value_num::bigint, 50) into v_step
  from public.economy_settings where key = 'daily_entry_fee_step_gp';
  if v_step is null or v_step <= 0 then v_step := 50; end if;

  select coalesce(value_num, 3.0) into v_max_mult
  from public.economy_settings where key = 'daily_reward_max_multiplier';
  if v_max_mult is null or v_max_mult <= 0 then v_max_mult := 3.0; end if;

  insert into public.onetoria_users (id, nickname)
  values (v_uid, 'Player')
  on conflict (id) do nothing;

  insert into public.economy_accounts (user_id)
  values (v_uid)
  on conflict (user_id) do nothing;

  -- Lock economy account row to prevent concurrent double-starts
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
  v_fee := v_play_no * v_step;

  if v_gp < v_fee then
    return jsonb_build_object(
      'ok', false,
      'error', 'INSUFFICIENT_GP',
      'requiredGp', v_fee,
      'gpBalance', v_gp
    );
  end if;

  -- Deduct entry fee from GP balance
  update public.economy_accounts
  set gp_balance = gp_balance - v_fee,
      updated_at = now()
  where user_id = v_uid
  returning gp_balance into v_gp;

  -- Create session record
  insert into public.daily_game_sessions (user_id, game_id, play_date, daily_play_no, entry_fee_gp, status)
  values (v_uid, trim(p_game_id), v_today, v_play_no, v_fee, 'STARTED')
  returning id into v_session_id;

  -- Record immutable GP ledger entry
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
    'nextEntryFeeGp', (v_play_no + 1) * v_step
  );
end;
$$;

grant execute on function public.start_onetoria_game_session(text) to authenticated;

-- 5. RPC: Finish Paid General Game Session (proportional GP reward + Economy v1.0 EXP)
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

  -- Lock session row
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

  select coalesce(value_num, 3.0) into v_max_mult
  from public.economy_settings where key = 'daily_reward_max_multiplier';
  if v_max_mult is null or v_max_mult <= 0 then v_max_mult := 3.0; end if;

  select coalesce(value_num::bigint, 50) into v_step
  from public.economy_settings where key = 'daily_entry_fee_step_gp';
  if v_step is null or v_step <= 0 then v_step := 50; end if;

  -- Normalized target score per game
  v_target_score := case v_sess.game_id
    when 'tetris' then 4000.0
    when 'game2048' then 4000.0
    when 'memory' then 1800.0
    else 3000.0
  end;

  -- Proportional GP reward based on entry_fee_gp (0.3x participation floor ~ max_mult on target score)
  if p_score > 0 then
    v_ratio := least(1.0, greatest(0.0, p_score::numeric / v_target_score));
    v_mult := least(v_max_mult, 0.30 + (v_ratio * (v_max_mult - 0.30)));
    v_gp_reward := floor(v_sess.entry_fee_gp * v_mult)::bigint;
  else
    v_gp_reward := 0;
  end if;

  -- Economy v1.0 EXP: entry_fee * (Level / 2000)
  select coalesce(level, 1) into v_level
  from public.onetoria_users where id = v_uid;

  v_exp := round((v_sess.entry_fee_gp::numeric * v_level::numeric) / 2000.0, 4);

  -- Credit GP reward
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

  -- Credit EXP via Economy v1.0 helper (handles 2^Level * 10,000 level-ups & carry-over)
  if v_exp > 0 then
    v_exp_res := public.add_onetoria_exp(v_uid, v_exp, 'GAME_PLAY', p_session_id::text);
  end if;

  -- Record game score for leaderboard
  insert into public.onetoria_game_scores (user_id, game_id, score, ugp_earned, exp_earned)
  values (v_uid, v_sess.game_id, p_score, v_gp_reward::integer, floor(v_exp)::integer);

  -- Mark session completed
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
    'expEarned', v_exp,
    'gpBalance', v_gp_balance,
    'level', v_level,
    'nextEntryFeeGp', (v_today_count + 1) * v_step
  );
end;
$$;

grant execute on function public.finish_onetoria_game_session(uuid, integer) to authenticated;

-- 6. Upgrade Public Leaderboard RPC to use economy_accounts (GP) & cumulative game scores (Economy v1.0)
create or replace function public.get_onetoria_leaderboard(p_board text default 'gp')
returns table (
  rank_num bigint,
  nickname text,
  level integer,
  score bigint
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_board in ('gp', 'ugp') then
    return query
      select
        row_number() over (order by a.gp_balance desc, u.total_exp desc) as rank_num,
        u.nickname,
        u.level,
        a.gp_balance as score
      from public.economy_accounts a
      join public.onetoria_users u on u.id = a.user_id
      where a.gp_balance > 0
      order by a.gp_balance desc, u.total_exp desc
      limit 20;
  else
    return query
      select
        row_number() over (order by sum(s.score) desc) as rank_num,
        u.nickname,
        u.level,
        sum(s.score)::bigint as score
      from public.onetoria_game_scores s
      join public.onetoria_users u on u.id = s.user_id
      where s.game_id = p_board
      group by u.id, u.nickname, u.level
      order by sum(s.score) desc
      limit 20;
  end if;
end;
$$;

grant execute on function public.get_onetoria_leaderboard(text) to anon, authenticated;
