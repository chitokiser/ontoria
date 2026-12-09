-- ============================================================================
-- ONETORIA 정책 21 — P(교환 포인트) 정책 완전 폐쇄 (2026-12-09)
-- ----------------------------------------------------------------------------
-- 새 경제 구조
--   * GP → P → USDT 환전 경로 전면 폐쇄 (P 자체 삭제)
--   * 금고: USDT → GP 단방향 충전만 허용 (충전 시 EXP는 기존 비율대로 지급)
--           GP → USDT 출금 없음
--   * 마이월드 마정석 ↔ ONUT (기존 onut_magic_stone_bridge 유지)
--   * 마이월드 골드 ↔ GP 1:1 전환 (기존 RPC 유지 · 없으면 아래에서 생성)
--
-- 삭제 대상
--   * 함수: exchange_gp_to_p, exchange_p_to_gp, _p2gp_pool_consume, request_p_to_usdt,
--           credit_usdt_deposit_to_p, confirm_onchain_usdt_withdrawal,
--           admin_process_exchange_order, request_ugp_exchange
--   * 테이블: exchange_orders (P→USDT 출금 신청), exchange_requests (구 UGP→USDT 신청)
--   * 컬럼: economy_accounts.p_balance / p_locked / p_total_earned /
--           p2gp_pool_gp / p2gp_pool_p / deposit_exp_high_water_usdt
--           usdt_deposits.p_credited (→ gp_credited 로 교체, tx_hash 중복 방지용 행은 보존)
--   * 원장: economy_transactions 의 asset = 'P' 행 및 USDT 출금 관련 행
--   * 설정: P 관련 economy_settings 키
--
-- ⚠️ 운영자 확인: 현재 P를 보유한 유저의 P는 모두 소멸합니다 (운영 정책상 보상 없음).
-- 한 트랜잭션으로 실행되므로 중간에 오류가 나면 전체가 롤백됩니다. 재실행해도 안전합니다.
-- Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq) 에서 실행하세요.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 0. 경제 설정: USDT → GP 충전 비율 추가, P 관련 키 삭제
-- ----------------------------------------------------------------------------
insert into public.economy_settings (key, value_num, description) values
  ('usdt_to_gp_rate',       1000000, '금고 USDT 입금 시 GP 충전 비율 (1 USDT = 1,000,000 GP · GP→USDT 출금 없음)'),
  ('usdt_deposit_exp_rate', 100,     'USDT 충전 시 지급 EXP 비율 (1 USDT = 100 EXP)'),
  ('daily_deposit_exp_cap', 2000,    '충전 보너스 EXP 일일 상한 (일 최대 2,000 EXP)')
on conflict (key) do update
  set description = excluded.description,
      updated_at = now();
-- usdt_deposit_exp_rate / daily_deposit_exp_cap 은 기존 값(관리자 조정값)을 그대로 유지합니다.

delete from public.economy_settings
where key in (
  'usdt_to_p_rate',
  'p_to_usdt_divisor',
  'p_withdraw_fee_bps',
  'min_p_withdraw',
  'min_withdraw_level',
  'gp_to_p_divisor',
  'gp_to_p_fee_bps'
);

-- ----------------------------------------------------------------------------
-- 1. P 관련 트리거·함수 삭제 (모든 오버로드)
-- ----------------------------------------------------------------------------
drop trigger if exists trg_p2gp_pool_consume on public.economy_transactions;

do $$
declare
  r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in (
        'exchange_gp_to_p',
        'exchange_p_to_gp',
        '_p2gp_pool_consume',
        'request_p_to_usdt',
        'credit_usdt_deposit_to_p',
        'confirm_onchain_usdt_withdrawal',
        'admin_process_exchange_order',
        'request_ugp_exchange'
      )
  loop
    execute format('drop function if exists %s', r.sig);
  end loop;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. P 원장 / 출금 신청 테이블 삭제
-- ----------------------------------------------------------------------------
drop table if exists public.exchange_orders;
drop table if exists public.exchange_requests;

delete from public.economy_transactions
where asset = 'P'
   or tx_type in (
     'USDT_WITHDRAW_LOCK',
     'USDT_WITHDRAW_REFUND',
     'USDT_PAYOUT_PAID',
     'USDT_DEPOSIT_TO_P'
   );

alter table public.economy_transactions
  drop constraint if exists economy_transactions_asset_check;
alter table public.economy_transactions
  add constraint economy_transactions_asset_check check (asset in ('GP', 'USDT'));

-- ----------------------------------------------------------------------------
-- 3. economy_accounts 에서 P 컬럼 삭제 (보유 P 전량 소멸)
-- ----------------------------------------------------------------------------
alter table public.economy_accounts
  drop column if exists p_balance,
  drop column if exists p_locked,
  drop column if exists p_total_earned,
  drop column if exists p2gp_pool_gp,
  drop column if exists p2gp_pool_p,
  drop column if exists deposit_exp_high_water_usdt;

-- ----------------------------------------------------------------------------
-- 4. usdt_deposits: P 적립 기록 → GP 적립 기록으로 전환
--    (tx_hash 행은 이중 적립 방지를 위해 보존 · 과거 행은 gp_credited = 0)
-- ----------------------------------------------------------------------------
do $$
begin
  if to_regclass('public.usdt_deposits') is not null then
    alter table public.usdt_deposits add column if not exists gp_credited bigint not null default 0;
    alter table public.usdt_deposits add column if not exists credited_asset text not null default 'GP';
    if exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'usdt_deposits' and column_name = 'p_credited'
    ) then
      update public.usdt_deposits set credited_asset = 'LEGACY_P', gp_credited = 0;
      alter table public.usdt_deposits drop column p_credited;
    end if;
  end if;
end;
$$;

create table if not exists public.usdt_deposits (
  id uuid primary key default gen_random_uuid(),
  tx_hash text not null unique,
  user_id uuid not null references public.onetoria_users(id) on delete cascade,
  sender_wallet text not null,
  usdt_amount numeric(24,6) not null check (usdt_amount > 0),
  divisor numeric(24,8) not null,
  gp_credited bigint not null default 0,
  credited_asset text not null default 'GP',
  exp_credited numeric(24,4) not null default 0,
  network text not null default 'opBNB',
  created_at timestamptz not null default now()
);

create index if not exists idx_usdt_deposits_user
  on public.usdt_deposits (user_id, created_at desc);

alter table public.usdt_deposits enable row level security;
drop policy if exists "Users read own usdt deposits" on public.usdt_deposits;
create policy "Users read own usdt deposits"
  on public.usdt_deposits for select
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 5. 금고 충전 RPC (service_role 전용): 온체인 검증된 USDT 입금 → GP + EXP
--    Netlify Function verify-usdt-deposit 에서만 호출합니다.
--    GP → USDT 출금 경로는 존재하지 않습니다.
-- ----------------------------------------------------------------------------
create or replace function public.credit_usdt_deposit_to_gp(
  p_user_id uuid,
  p_tx_hash text,
  p_usdt_amount numeric,
  p_sender_wallet text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean_hash text := lower(trim(coalesce(p_tx_hash, '')));
  v_rate numeric(24,8);
  v_exp_rate numeric(24,8);
  v_daily_exp_cap numeric(24,4);
  v_gp_out bigint;
  v_exp_full numeric(24,4);
  v_exp_out numeric(24,4) := 0;
  v_exp_note text := 'OK';
  v_today_dep_exp numeric(24,4) := 0;
  v_existing record;
  v_new_gp bigint;
begin
  if p_user_id is null or length(v_clean_hash) < 10 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_PARAMS');
  end if;
  if p_usdt_amount is null or p_usdt_amount <= 0 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_AMOUNT');
  end if;

  -- 이중 적립 방지: 이미 처리된 tx_hash 는 기존 기록을 그대로 돌려준다
  select * into v_existing from public.usdt_deposits where tx_hash = v_clean_hash;
  if found then
    return jsonb_build_object(
      'ok', true,
      'alreadyCredited', true,
      'gpCredited', coalesce(v_existing.gp_credited, 0),
      'expCredited', coalesce(v_existing.exp_credited, 0),
      'usdtAmount', v_existing.usdt_amount,
      'rate', v_existing.divisor
    );
  end if;

  select value_num into v_rate from public.economy_settings where key = 'usdt_to_gp_rate';
  if v_rate is null or v_rate <= 0 then v_rate := 1000000; end if;

  select value_num into v_exp_rate from public.economy_settings where key = 'usdt_deposit_exp_rate';
  if v_exp_rate is null or v_exp_rate < 0 then v_exp_rate := 100; end if;

  select value_num into v_daily_exp_cap from public.economy_settings where key = 'daily_deposit_exp_cap';
  if v_daily_exp_cap is null or v_daily_exp_cap < 0 then v_daily_exp_cap := 2000; end if;

  v_gp_out := floor(p_usdt_amount * v_rate)::bigint;
  if v_gp_out <= 0 then
    return jsonb_build_object('ok', false, 'error', 'GP_AMOUNT_TOO_SMALL');
  end if;

  insert into public.economy_accounts (user_id)
  values (p_user_id)
  on conflict (user_id) do nothing;

  -- 동시 입금 경쟁 방지용 행 잠금
  perform 1 from public.economy_accounts where user_id = p_user_id for update;

  -- EXP: 충전 USDT × 비율 (출금이 없으므로 세탁 입금 방지 로직 불필요 · 일일 상한만 적용)
  v_exp_full := round(p_usdt_amount * v_exp_rate, 4);
  select coalesce(sum(exp_credited), 0) into v_today_dep_exp
  from public.usdt_deposits
  where user_id = p_user_id
    and (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date;

  v_exp_out := least(v_exp_full, greatest(0, v_daily_exp_cap - v_today_dep_exp));
  if v_exp_out < v_exp_full then
    v_exp_note := 'DAILY_EXP_CAP_APPLIED';
  end if;

  insert into public.usdt_deposits (tx_hash, user_id, sender_wallet, usdt_amount, divisor, gp_credited, credited_asset, exp_credited)
  values (v_clean_hash, p_user_id, lower(trim(coalesce(p_sender_wallet, ''))), p_usdt_amount, v_rate, v_gp_out, 'GP', v_exp_out);

  update public.economy_accounts
  set gp_balance = gp_balance + v_gp_out,
      gp_total_earned = gp_total_earned + v_gp_out,
      updated_at = now()
  where user_id = p_user_id
  returning gp_balance into v_new_gp;

  insert into public.economy_transactions (user_id, asset, tx_type, amount, counterparty, reference_id, memo)
  values (
    p_user_id,
    'GP',
    'USDT_DEPOSIT_TO_GP',
    v_gp_out,
    coalesce(p_sender_wallet, 'opBNB'),
    v_clean_hash,
    '금고 opBNB USDT 입금 GP 충전 (' || p_usdt_amount::text || ' USDT × ' || v_rate::bigint || ', +' || v_exp_out::text || ' EXP)'
  );

  if v_exp_out > 0 then
    perform public.add_onetoria_exp(p_user_id, v_exp_out, 'USDT_DEPOSIT', v_clean_hash);
  end if;

  return jsonb_build_object(
    'ok', true,
    'alreadyCredited', false,
    'gpCredited', v_gp_out,
    'expCredited', v_exp_out,
    'expNote', v_exp_note,
    'usdtAmount', p_usdt_amount,
    'rate', v_rate,
    'gpBalance', v_new_gp
  );
end;
$$;

revoke all on function public.credit_usdt_deposit_to_gp(uuid, text, numeric, text) from public, anon, authenticated;
grant execute on function public.credit_usdt_deposit_to_gp(uuid, text, numeric, text) to service_role;

-- ----------------------------------------------------------------------------
-- 6. P 컬럼을 읽던 기존 RPC 재정의
-- ----------------------------------------------------------------------------

-- 6-1. 일반 게임 상태 (pBalance 제거)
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

  select coalesce(gp_balance, 0) into v_gp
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
    'level', v_level,
    'currentExp', v_curr_exp,
    'totalExp', v_total_exp
  );
end;
$$;

grant execute on function public.get_daily_game_status() to anon, authenticated;

-- 6-2. 관리자 회원 목록 (P 컬럼 제거)
create or replace function public.admin_list_users(
  p_search text default '',
  p_limit integer default 100
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean;
  v_q text := coalesce(trim(p_search), '');
  v_lim integer := least(500, greatest(1, coalesce(p_limit, 100)));
begin
  select is_admin into v_is_admin from public.onetoria_users where id = v_uid;
  if not coalesce(v_is_admin, false) then
    return jsonb_build_object('ok', false, 'error', 'ADMIN_ONLY');
  end if;

  return jsonb_build_object(
    'ok', true,
    'users', (
      select coalesce(jsonb_agg(row_to_json(m)), '[]'::jsonb)
      from (
        select
          u.id,
          u.email,
          u.nickname,
          u.level,
          coalesce(u.current_exp, 0) as current_exp,
          coalesce(u.total_exp, 0) as total_exp,
          coalesce(u.is_admin, false) as is_admin,
          u.created_at,
          coalesce(e.gp_balance, 0) as gp_balance,
          coalesce(e.gp_total_earned, 0) as gp_total_earned
        from public.onetoria_users u
        left join public.economy_accounts e on e.user_id = u.id
        where v_q = ''
           or lower(coalesce(u.email, '')) like '%' || lower(v_q) || '%'
           or lower(coalesce(u.nickname, '')) like '%' || lower(v_q) || '%'
        order by u.created_at desc
        limit v_lim
      ) m
    )
  );
end;
$$;

grant execute on function public.admin_list_users(text, integer) to authenticated;

-- 6-3. 관리자 대시보드 (P 유통량·출금 신청 → 금고 USDT 충전 내역으로 교체)
create or replace function public.admin_get_overview()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean;
  v_treasury numeric := 0;
  v_escrow numeric := 0;
begin
  select is_admin into v_is_admin from public.onetoria_users where id = v_uid;
  if not coalesce(v_is_admin, false) then
    return jsonb_build_object('ok', false, 'error', 'ADMIN_ONLY');
  end if;

  if to_regclass('public.server_treasury_ledger') is not null then
    execute 'select coalesce(sum(amount_gp), 0) from public.server_treasury_ledger' into v_treasury;
  end if;
  if to_regclass('public.tournaments') is not null then
    execute 'select coalesce(sum(prize_pool_gp), 0) from public.tournaments where status = ''ACTIVE''' into v_escrow;
  end if;

  return jsonb_build_object(
    'ok', true,
    'totalUsers', (select count(*) from public.onetoria_users),
    'totalGpCirculation', coalesce((select sum(gp_balance) from public.economy_accounts), 0),
    'jackpotGp', coalesce((select sum(amount_gp) from public.jackpot_ledger), 0),
    'serverTreasuryGp', v_treasury,
    'escrowLockedGp', v_escrow,
    'totalUsdtDeposited', coalesce((select sum(usdt_amount) from public.usdt_deposits), 0),
    'recentDeposits', (
      select coalesce(jsonb_agg(row_to_json(o)), '[]'::jsonb)
      from (
        select d.id, d.tx_hash, d.usdt_amount, d.gp_credited, d.exp_credited, d.credited_asset,
               d.sender_wallet, d.created_at, u.nickname, u.email
        from public.usdt_deposits d
        join public.onetoria_users u on u.id = d.user_id
        order by d.created_at desc
        limit 25
      ) o
    ),
    'settings', (select coalesce(jsonb_agg(row_to_json(s)), '[]'::jsonb) from public.economy_settings s),
    'auditLogs', (
      select coalesce(jsonb_agg(row_to_json(a)), '[]'::jsonb)
      from (select * from public.audit_logs order by created_at desc limit 20) a
    )
  );
end;
$$;

grant execute on function public.admin_get_overview() to authenticated;

-- ----------------------------------------------------------------------------
-- 7. 마이월드 골드 ↔ GP 1:1 전환 RPC
--    운영 DB에 이미 있으면 건드리지 않고, 없을 때만 생성합니다.
-- ----------------------------------------------------------------------------
do $$
begin
  if to_regprocedure('public.myworld_exchange_gold_to_gp(bigint)') is null
     and not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                     where n.nspname = 'public' and p.proname = 'myworld_exchange_gold_to_gp') then
    execute $fn$
      create function public.myworld_exchange_gold_to_gp(p_amount bigint)
      returns jsonb
      language plpgsql
      security definer
      set search_path = public
      as $body$
      declare
        v_uid uuid := auth.uid();
        v_amt bigint := floor(coalesce(p_amount, 0));
        v_gold bigint;
        v_gp bigint;
      begin
        if v_uid is null then return jsonb_build_object('ok', false, 'error', '로그인이 필요합니다'); end if;
        if v_amt < 1 then return jsonb_build_object('ok', false, 'error', '1 골드 이상 입력하세요'); end if;

        select gold_balance into v_gold from public.myworld_players where user_id = v_uid for update;
        if v_gold is null then return jsonb_build_object('ok', false, 'error', '마이월드 캐릭터가 없습니다'); end if;
        if v_gold < v_amt then return jsonb_build_object('ok', false, 'error', '마이월드 골드가 부족합니다'); end if;

        insert into public.economy_accounts (user_id) values (v_uid) on conflict (user_id) do nothing;

        update public.myworld_players set gold_balance = gold_balance - v_amt, updated_at = now()
        where user_id = v_uid returning gold_balance into v_gold;

        update public.economy_accounts
        set gp_balance = gp_balance + v_amt, gp_total_earned = gp_total_earned + v_amt, updated_at = now()
        where user_id = v_uid returning gp_balance into v_gp;

        insert into public.economy_transactions (user_id, asset, tx_type, amount, counterparty, memo)
        values (v_uid, 'GP', 'MYWORLD_GOLD_TO_GP', v_amt, 'MYWORLD', '마이월드 골드 → GP 1:1 전환');

        return jsonb_build_object('ok', true, 'goldBalance', v_gold, 'gpBalance', v_gp);
      end;
      $body$;
    $fn$;
    execute 'grant execute on function public.myworld_exchange_gold_to_gp(bigint) to authenticated';
  end if;

  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                 where n.nspname = 'public' and p.proname = 'myworld_exchange_gp_to_gold') then
    execute $fn$
      create function public.myworld_exchange_gp_to_gold(p_amount bigint)
      returns jsonb
      language plpgsql
      security definer
      set search_path = public
      as $body$
      declare
        v_uid uuid := auth.uid();
        v_amt bigint := floor(coalesce(p_amount, 0));
        v_gold bigint;
        v_gp bigint;
      begin
        if v_uid is null then return jsonb_build_object('ok', false, 'error', '로그인이 필요합니다'); end if;
        if v_amt < 1 then return jsonb_build_object('ok', false, 'error', '1 GP 이상 입력하세요'); end if;

        select gp_balance into v_gp from public.economy_accounts where user_id = v_uid for update;
        if coalesce(v_gp, 0) < v_amt then return jsonb_build_object('ok', false, 'error', 'GP가 부족합니다'); end if;

        perform 1 from public.myworld_players where user_id = v_uid for update;
        if not found then return jsonb_build_object('ok', false, 'error', '마이월드 캐릭터가 없습니다'); end if;

        update public.economy_accounts set gp_balance = gp_balance - v_amt, updated_at = now()
        where user_id = v_uid returning gp_balance into v_gp;

        update public.myworld_players set gold_balance = gold_balance + v_amt, updated_at = now()
        where user_id = v_uid returning gold_balance into v_gold;

        insert into public.economy_transactions (user_id, asset, tx_type, amount, counterparty, memo)
        values (v_uid, 'GP', 'GP_TO_MYWORLD_GOLD', -v_amt, 'MYWORLD', 'GP → 마이월드 골드 1:1 충전');

        return jsonb_build_object('ok', true, 'goldBalance', v_gold, 'gpBalance', v_gp);
      end;
      $body$;
    $fn$;
    execute 'grant execute on function public.myworld_exchange_gp_to_gold(bigint) to authenticated';
  end if;
end;
$$;


-- ----------------------------------------------------------------------------
-- 8. 일일 미션: "GP → P 교환" → "마이월드 골드 ↔ GP 전환" (미션 코드 EXCHANGE 유지)
-- ----------------------------------------------------------------------------
update public.economy_settings set description = '일일 미션: 마이월드 골드 ↔ GP 전환 1회 보상 GP', updated_at = now()
where key = 'mission_exchange_gp';
update public.economy_settings set description = '일일 미션: 마이월드 골드 ↔ GP 전환 1회 보상 EXP', updated_at = now()
where key = 'mission_exchange_exp';

create or replace function public._onetoria_mission_state(p_uid uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  v_day_start timestamptz := (v_today::timestamp at time zone 'Asia/Bangkok');
  v_day_end timestamptz := ((v_today + 1)::timestamp at time zone 'Asia/Bangkok');
  v_plays integer := 0;
  v_tour integer := 0;
  v_exch integer := 0;
  v_claimed text[] := '{}';
  v_set jsonb;
  v_missions jsonb;
  v_core_done integer;
begin
  select coalesce(jsonb_object_agg(key, value_num), '{}'::jsonb) into v_set
  from public.economy_settings where key like 'mission\_%';

  select count(*)::integer into v_plays
  from public.daily_game_sessions
  where user_id = p_uid and play_date = v_today and status = 'COMPLETED';

  select count(*)::integer into v_tour
  from public.economy_transactions
  where user_id = p_uid and tx_type = 'TOURNAMENT_ENTRY_FEE'
    and created_at >= v_day_start and created_at < v_day_end;

  -- 정책 21: GP → P 교환 미션 → 마이월드 골드 ↔ GP 전환 미션으로 교체 (미션 코드 EXCHANGE 유지)
  select count(*)::integer into v_exch
  from public.economy_transactions
  where user_id = p_uid and asset = 'GP'
    and (tx_type in ('MYWORLD_GOLD_TO_GP', 'GP_TO_MYWORLD_GOLD')
         or tx_type ilike '%gold%'
         or coalesce(memo, '') like '%마이월드 골드%')
    and created_at >= v_day_start and created_at < v_day_end;

  select coalesce(array_agg(mission_code), '{}') into v_claimed
  from public.daily_mission_claims
  where user_id = p_uid and mission_date = v_today;

  v_core_done := (case when 'CHECKIN' = any(v_claimed) then 1 else 0 end)
               + (case when v_plays >= 1 then 1 else 0 end)
               + (case when v_plays >= 3 then 1 else 0 end)
               + (case when v_tour >= 1 then 1 else 0 end)
               + (case when v_exch >= 1 then 1 else 0 end);

  v_missions := jsonb_build_array(
    jsonb_build_object('code', 'CHECKIN', 'title', '출석 체크', 'desc', '사이트에 방문해 출석 보상을 받으세요',
      'progress', case when 'CHECKIN' = any(v_claimed) then 1 else 0 end, 'goal', 1,
      'done', true, 'claimed', 'CHECKIN' = any(v_claimed), 'link', './mypage.html#dailyMissionCard',
      'gp', coalesce((v_set->>'mission_checkin_gp')::numeric, 100), 'exp', coalesce((v_set->>'mission_checkin_exp')::numeric, 50)),
    jsonb_build_object('code', 'PLAY1', 'title', '보상 게임 1판', 'desc', '유료 보상 모드로 게임 1판 완료',
      'progress', least(v_plays, 1), 'goal', 1,
      'done', v_plays >= 1, 'claimed', 'PLAY1' = any(v_claimed), 'link', './games.html',
      'gp', coalesce((v_set->>'mission_play1_gp')::numeric, 200), 'exp', coalesce((v_set->>'mission_play1_exp')::numeric, 100)),
    jsonb_build_object('code', 'PLAY3', 'title', '보상 게임 3판', 'desc', '유료 보상 모드로 게임 3판 완료',
      'progress', least(v_plays, 3), 'goal', 3,
      'done', v_plays >= 3, 'claimed', 'PLAY3' = any(v_claimed), 'link', './games.html',
      'gp', coalesce((v_set->>'mission_play3_gp')::numeric, 300), 'exp', coalesce((v_set->>'mission_play3_exp')::numeric, 200)),
    jsonb_build_object('code', 'TOURNAMENT', 'title', '유저 대회 참가', 'desc', '진행 중인 유저 대회에 1회 참가',
      'progress', least(v_tour, 1), 'goal', 1,
      'done', v_tour >= 1, 'claimed', 'TOURNAMENT' = any(v_claimed), 'link', './tournaments.html',
      'gp', coalesce((v_set->>'mission_tournament_gp')::numeric, 300), 'exp', coalesce((v_set->>'mission_tournament_exp')::numeric, 200)),
    jsonb_build_object('code', 'EXCHANGE', 'title', '골드 ↔ GP 전환', 'desc', '마이페이지에서 마이월드 골드 ↔ GP 1회 전환',
      'progress', least(v_exch, 1), 'goal', 1,
      'done', v_exch >= 1, 'claimed', 'EXCHANGE' = any(v_claimed), 'link', './mypage.html#myworldGoldCard',
      'gp', coalesce((v_set->>'mission_exchange_gp')::numeric, 100), 'exp', coalesce((v_set->>'mission_exchange_exp')::numeric, 100)),
    jsonb_build_object('code', 'ALLCLEAR', 'title', '올클리어 보너스', 'desc', '위 5개 미션 보상을 모두 받으면 추가 보너스',
      'progress', (select count(*) from unnest(v_claimed) c where c in ('CHECKIN','PLAY1','PLAY3','TOURNAMENT','EXCHANGE')), 'goal', 5,
      'done', (select count(*) from unnest(v_claimed) c where c in ('CHECKIN','PLAY1','PLAY3','TOURNAMENT','EXCHANGE')) >= 5,
      'claimed', 'ALLCLEAR' = any(v_claimed), 'link', './mypage.html#dailyMissionCard',
      'gp', coalesce((v_set->>'mission_allclear_gp')::numeric, 500), 'exp', coalesce((v_set->>'mission_allclear_exp')::numeric, 300))
  );

  return jsonb_build_object(
    'ok', true,
    'enabled', coalesce((v_set->>'mission_enabled')::numeric, 1) > 0,
    'date', v_today,
    'resetsAt', v_day_end,
    'missions', v_missions,
    'claimedCount', coalesce(array_length(v_claimed, 1), 0),
    'coreDone', v_core_done,
    'unclaimedReady', (
      select count(*) from jsonb_array_elements(v_missions) m
      where (m->>'done')::boolean and not (m->>'claimed')::boolean and m->>'code' <> 'CHECKIN'
    ) + (case when 'CHECKIN' = any(v_claimed) then 0 else 1 end),
    'remaining', 6 - coalesce(array_length(v_claimed, 1), 0)
  );
end;
$$;

revoke all on function public._onetoria_mission_state(uuid) from public, anon, authenticated;


commit;

-- 적용 확인 (선택): 아래가 모두 0 / false 이면 P 가 완전히 제거된 것입니다.
-- select count(*) from information_schema.columns where table_schema='public' and table_name='economy_accounts' and column_name like 'p\_%' escape '\';
-- select to_regclass('public.exchange_orders') is not null as exchange_orders_exists;
-- select count(*) from pg_proc where proname in ('exchange_gp_to_p','exchange_p_to_gp','request_p_to_usdt','credit_usdt_deposit_to_p');
