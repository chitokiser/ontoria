-- ============================================================
-- ONETORIA On-Chain opBNB Vault <-> Supabase P/GP Bridge
-- Contract: 0x50b15285c20595DF6fE256FBEd55b4634AC3e54A (opBNB Mainnet)
-- Rates (Plan A — 5% Safe Spread, Zero Arbitrage):
--   * USDT -> P Charge  : 1 USDT = 950 P      (usdt_to_p_rate = 950)
--   * P -> USDT Withdraw: 1,000 P = 1 USDT    (p_to_usdt_divisor = 1000, min 500 P = 0.50 USDT)
--   * GP -> P Exchange  : P = floor(GP*Lv/400)(gp_to_p_divisor = 400, Lv.1: 400,000 GP = 1 USDT)
--   * P -> GP Exchange  : 1 P = 400 GP
-- Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
-- ============================================================

-- 0. Sync Plan A Exchange Rates & Deposit EXP Anti-Abuse Settings in economy_settings
insert into public.economy_settings (key, value_num, description) values
  ('usdt_to_p_rate',        950,  'USDT 입금 시 P 충전 비율 (1 USDT = 950 P, 5% 안전 스프레드)'),
  ('p_to_usdt_divisor',     1000, 'P -> USDT 출금 비율 분모 (1,000 P = 1 USDT)'),
  ('gp_to_p_divisor',       2000, 'GP -> P 교환 분모 (floor(GP * Level / 2,000), Lv.1 기준 2,000 GP = 1 P)'),
  ('min_p_withdraw',        500,  '최소 USDT 출금 신청 수량 (500 P = 0.50 USDT)'),
  ('usdt_deposit_exp_rate', 100,  'USDT 충전 시 지급 EXP 비율 (1 USDT = 100 EXP, 순입금 기준)'),
  ('daily_deposit_exp_cap', 2000, '충전 보너스 EXP 일일 상한 (어뷰징 방지: 일 최대 2,000 EXP)')
on conflict (key) do update
  set value_num = excluded.value_num,
      description = excluded.description,
      updated_at = now();

-- Track per-user net deposit high-water mark to block deposit->withdraw->redeposit EXP wash-trading
alter table public.economy_accounts
  add column if not exists deposit_exp_high_water_usdt numeric(24,6) not null default 0;

-- 1. Verified On-Chain USDT Deposits Table (Idempotent by tx_hash)
create table if not exists public.usdt_deposits (
  id uuid primary key default gen_random_uuid(),
  tx_hash text not null unique,
  user_id uuid not null references public.onetoria_users(id) on delete cascade,
  sender_wallet text not null,
  usdt_amount numeric(24,6) not null check (usdt_amount > 0),
  divisor numeric(24,8) not null,
  p_credited bigint not null check (p_credited > 0),
  exp_credited numeric(24,4) not null default 0,
  network text not null default 'opBNB',
  created_at timestamptz not null default now()
);

alter table public.usdt_deposits
  add column if not exists exp_credited numeric(24,4) not null default 0;

create index if not exists idx_usdt_deposits_user
  on public.usdt_deposits (user_id, created_at desc);

alter table public.usdt_deposits enable row level security;

drop policy if exists "Users read own usdt deposits" on public.usdt_deposits;
create policy "Users read own usdt deposits"
  on public.usdt_deposits for select
  using (auth.uid() = user_id);

-- 2. Service-Only RPC: Credit Verified On-Chain USDT Deposit to P
--    (Called exclusively by Netlify Function verify-usdt-deposit using service_role)
create or replace function public.credit_usdt_deposit_to_p(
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
  v_divisor numeric(24,8);
  v_exp_rate numeric(24,8);
  v_daily_exp_cap numeric(24,4);
  v_p_out bigint;
  v_exp_out numeric(24,4) := 0;
  v_exp_note text := 'OK';
  v_recent_withdraw boolean := false;
  v_total_dep numeric(24,6) := 0;
  v_total_wd numeric(24,6) := 0;
  v_high_water numeric(24,6) := 0;
  v_new_net numeric(24,6) := 0;
  v_eligible_usdt numeric(24,6) := 0;
  v_today_dep_exp numeric(24,4) := 0;
  v_existing record;
  v_new_p bigint;
begin
  if p_user_id is null or length(v_clean_hash) < 10 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_PARAMS');
  end if;
  if p_usdt_amount is null or p_usdt_amount <= 0 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_AMOUNT');
  end if;

  -- Idempotency check: if already credited, return existing record safely
  select * into v_existing from public.usdt_deposits where tx_hash = v_clean_hash;
  if found then
    return jsonb_build_object(
      'ok', true,
      'alreadyCredited', true,
      'pCredited', v_existing.p_credited,
      'expCredited', coalesce(v_existing.exp_credited, 0),
      'usdtAmount', v_existing.usdt_amount,
      'divisor', v_existing.divisor
    );
  end if;

  select coalesce(value_num, 950) into v_divisor
  from public.economy_settings where key = 'usdt_to_p_rate';
  if v_divisor is null or v_divisor <= 0 then v_divisor := 950; end if;

  select coalesce(value_num, 100) into v_exp_rate
  from public.economy_settings where key = 'usdt_deposit_exp_rate';
  if v_exp_rate is null or v_exp_rate < 0 then v_exp_rate := 100; end if;

  select coalesce(value_num, 2000) into v_daily_exp_cap
  from public.economy_settings where key = 'daily_deposit_exp_cap';
  if v_daily_exp_cap is null or v_daily_exp_cap < 0 then v_daily_exp_cap := 2000; end if;

  v_p_out := floor(p_usdt_amount * v_divisor)::bigint;
  if v_p_out <= 0 then
    return jsonb_build_object('ok', false, 'error', 'P_AMOUNT_TOO_SMALL');
  end if;

  insert into public.economy_accounts (user_id)
  values (p_user_id)
  on conflict (user_id) do nothing;

  -- Lock account row to prevent concurrent deposit EXP race conditions
  select coalesce(deposit_exp_high_water_usdt, 0) into v_high_water
  from public.economy_accounts
  where user_id = p_user_id
  for update;

  -- 3-Layer Anti-EXP-Abuse Check:
  -- Layer 1: 24h post-withdrawal cooldown (blocks withdraw -> immediate re-deposit EXP farming)
  select exists(
    select 1 from public.exchange_orders
    where user_id = p_user_id
      and status in ('PENDING', 'APPROVED', 'PAID')
      and created_at >= now() - interval '24 hours'
  ) into v_recent_withdraw;

  -- Layer 2: Net Deposit High-Water Mark (EXP only on NEW net capital above prior peak)
  select coalesce(sum(usdt_amount), 0) into v_total_dep
  from public.usdt_deposits
  where user_id = p_user_id;

  select coalesce(sum(net_usdt), 0) into v_total_wd
  from public.exchange_orders
  where user_id = p_user_id
    and status in ('PENDING', 'APPROVED', 'PAID');

  v_new_net := (v_total_dep + p_usdt_amount) - v_total_wd;
  v_eligible_usdt := greatest(0, v_new_net - v_high_water);

  if v_recent_withdraw then
    v_exp_out := 0;
    v_exp_note := 'WITHDRAWAL_COOLDOWN_24H';
  elsif v_eligible_usdt <= 0 then
    v_exp_out := 0;
    v_exp_note := 'WASH_DEPOSIT_BLOCKED';
  else
    -- Layer 3: Daily deposit EXP cap (default 2,000 EXP/day = 20 USDT/day)
    select coalesce(sum(exp_credited), 0) into v_today_dep_exp
    from public.usdt_deposits
    where user_id = p_user_id
      and (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date;

    v_exp_out := least(
      round(v_eligible_usdt * v_exp_rate, 4),
      greatest(0, v_daily_exp_cap - v_today_dep_exp)
    );
    if v_exp_out < round(v_eligible_usdt * v_exp_rate, 4) then
      v_exp_note := 'DAILY_EXP_CAP_APPLIED';
    end if;
  end if;

  insert into public.usdt_deposits (tx_hash, user_id, sender_wallet, usdt_amount, divisor, p_credited, exp_credited)
  values (v_clean_hash, p_user_id, lower(trim(coalesce(p_sender_wallet, ''))), p_usdt_amount, v_divisor, v_p_out, v_exp_out);

  update public.economy_accounts
  set p_balance = p_balance + v_p_out,
      p_total_earned = p_total_earned + v_p_out,
      deposit_exp_high_water_usdt = greatest(deposit_exp_high_water_usdt, v_new_net),
      updated_at = now()
  where user_id = p_user_id
  returning p_balance into v_new_p;

  insert into public.economy_transactions (user_id, asset, tx_type, amount, counterparty, reference_id, memo)
  values (
    p_user_id,
    'P',
    'USDT_DEPOSIT_TO_P',
    v_p_out,
    coalesce(p_sender_wallet, 'opBNB'),
    v_clean_hash,
    'opBNB USDT 입금 P 충전 (' || p_usdt_amount::text || ' USDT × ' || v_divisor::bigint || ', +' || v_exp_out::text || ' EXP)'
  );

  if v_exp_out > 0 then
    perform public.add_onetoria_exp(p_user_id, v_exp_out, 'USDT_DEPOSIT', v_clean_hash);
  end if;

  return jsonb_build_object(
    'ok', true,
    'alreadyCredited', false,
    'pCredited', v_p_out,
    'expCredited', v_exp_out,
    'expNote', v_exp_note,
    'usdtAmount', p_usdt_amount,
    'divisor', v_divisor,
    'pBalance', v_new_p
  );
end;
$$;

revoke all on function public.credit_usdt_deposit_to_p(uuid, text, numeric, text) from public, anon, authenticated;
grant execute on function public.credit_usdt_deposit_to_p(uuid, text, numeric, text) to service_role;

-- 3. Service-Only RPC: Confirm On-Chain USDT Withdrawal Claim
create or replace function public.confirm_onchain_usdt_withdrawal(
  p_order_id uuid,
  p_tx_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ord record;
  v_clean_hash text := lower(trim(coalesce(p_tx_hash, '')));
begin
  select * into v_ord from public.exchange_orders where id = p_order_id for update;
  if v_ord.id is null then
    return jsonb_build_object('ok', false, 'error', 'ORDER_NOT_FOUND');
  end if;
  if v_ord.status = 'PAID' then
    return jsonb_build_object('ok', true, 'alreadyPaid', true, 'status', 'PAID');
  end if;
  if v_ord.status <> 'PENDING' then
    return jsonb_build_object('ok', false, 'error', 'ORDER_NOT_PENDING');
  end if;

  update public.economy_accounts
  set p_locked = greatest(0, p_locked - v_ord.p_amount),
      updated_at = now()
  where user_id = v_ord.user_id;

  update public.exchange_orders
  set status = 'PAID',
      admin_memo = 'opBNB 온체인 클레임 완료: ' || v_clean_hash,
      updated_at = now()
  where id = p_order_id;

  insert into public.economy_transactions (user_id, asset, tx_type, amount, counterparty, reference_id, memo)
  values (
    v_ord.user_id,
    'USDT',
    'USDT_PAYOUT_PAID',
    v_ord.net_usdt,
    v_ord.wallet_address,
    v_clean_hash,
    'opBNB 온체인 USDT 클레임 완료 (' || v_ord.net_usdt::text || ' USDT)'
  );

  return jsonb_build_object('ok', true, 'status', 'PAID', 'txHash', v_clean_hash);
end;
$$;

revoke all on function public.confirm_onchain_usdt_withdrawal(uuid, text) from public, anon, authenticated;
grant execute on function public.confirm_onchain_usdt_withdrawal(uuid, text) to service_role;

-- 4. User RPC: P -> GP Instant Exchange (1 P = gp_to_p_divisor GP = 200 GP, zero-arbitrage parity)
create or replace function public.exchange_p_to_gp(p_p_amount bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_p_bal bigint;
  v_gp_divisor numeric(24,8);
  v_gp_out bigint;
  v_new_gp bigint;
  v_new_p bigint;
  v_tx_ref text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;
  if p_p_amount is null or p_p_amount <= 0 then
    return jsonb_build_object('ok', false, 'error', '교환할 P 수량을 입력해 주세요.');
  end if;

  select coalesce(value_num, 2000) into v_gp_divisor
  from public.economy_settings where key = 'gp_to_p_divisor';
  if v_gp_divisor is null or v_gp_divisor <= 0 then v_gp_divisor := 2000; end if;

  select p_balance into v_p_bal
  from public.economy_accounts
  where user_id = v_uid
  for update;

  if v_p_bal is null or v_p_bal < p_p_amount then
    return jsonb_build_object('ok', false, 'error', '보유 P 잔액이 부족합니다.');
  end if;

  v_gp_out := floor(p_p_amount::numeric * v_gp_divisor)::bigint;
  v_tx_ref := 'p2gp:' || v_uid::text || ':' || extract(epoch from now())::bigint::text;

  update public.economy_accounts
  set p_balance = p_balance - p_p_amount,
      gp_balance = gp_balance + v_gp_out,
      gp_total_earned = gp_total_earned + v_gp_out,
      updated_at = now()
  where user_id = v_uid
  returning gp_balance, p_balance into v_new_gp, v_new_p;

  insert into public.economy_transactions (user_id, asset, tx_type, amount, counterparty, reference_id, memo)
  values
    (v_uid, 'P', 'EXCHANGE_TO_GP', -p_p_amount, 'GP_EXCHANGE', v_tx_ref, 'P -> GP 교환 (1 P = ' || v_gp_divisor::bigint || ' GP)'),
    (v_uid, 'GP', 'EXCHANGE_FROM_P', v_gp_out, 'P_EXCHANGE', v_tx_ref, 'P -> GP 지급');

  return jsonb_build_object(
    'ok', true,
    'pSpent', p_p_amount,
    'gpEarned', v_gp_out,
    'gpBalance', v_new_gp,
    'pBalance', v_new_p
  );
end;
$$;

grant execute on function public.exchange_p_to_gp(bigint) to authenticated;
