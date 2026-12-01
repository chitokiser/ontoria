-- ============================================================
-- ONETORIA Game Economy & DAO System v1.0 (2026.11.29)
-- GP -> P -> USDT | EXP (2^Level * 10,000) | User Tournaments | Jackpot | Lv.5+ DAO | Admin
-- Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
-- ============================================================

-- 1. Extend onetoria_users: decimal EXP, no level cap, admin flag
alter table public.onetoria_users
  alter column total_exp type numeric(24,4) using total_exp::numeric(24,4);

alter table public.onetoria_users
  drop constraint if exists onetoria_users_level_check;

alter table public.onetoria_users
  add constraint onetoria_users_level_check check (level >= 1);

alter table public.onetoria_users
  add column if not exists current_exp numeric(24,4) not null default 0,
  add column if not exists is_admin boolean not null default false;

-- Grant admin flag to daguri75@gmail.com if already registered
update public.onetoria_users
set is_admin = true
where lower(email) = 'daguri75@gmail.com';

-- 2. Economy Settings (Admin configurable rates & policies)
create table if not exists public.economy_settings (
  key text primary key,
  value_num numeric(24,8) not null,
  description text,
  updated_at timestamptz not null default now()
);

insert into public.economy_settings (key, value_num, description) values
  ('signup_gp_bonus', 5000, '최초 가입 지급 GP'),
  ('min_gp_reserve', 5000, 'GP 교환 후 최소 보유 의무 GP'),
  ('referral_exp_bonus', 5000, '신규 회원 추천 성공 시 지급 EXP'),
  ('referral_gp_bonus', 5000, '신규 회원 추천 성공 시 지급 GP'),
  ('p_to_usdt_divisor', 10000, 'P -> USDT 교환 분모 (USDT = P / divisor)'),
  ('min_p_withdraw', 10000, '최소 USDT 출금 신청 P (기본 10,000 P = 1 USDT)'),
  ('min_tournament_deposit_gp', 1000000, '유저 대회 개설 최소 예치 GP'),
  ('dao_min_level', 5, 'DAO 참여 및 투표 최소 레벨')
on conflict (key) do nothing;

alter table public.economy_settings enable row level security;
drop policy if exists "Public read economy settings" on public.economy_settings;
create policy "Public read economy settings"
  on public.economy_settings for select using (true);

-- 3. Economy Accounts (Separated GP & P Balances)
create table if not exists public.economy_accounts (
  user_id uuid primary key references public.onetoria_users(id) on delete cascade,
  gp_balance bigint not null default 5000 check (gp_balance >= 0),
  gp_total_earned bigint not null default 5000,
  p_balance bigint not null default 0 check (p_balance >= 0),
  p_locked bigint not null default 0 check (p_locked >= 0),
  p_total_earned bigint not null default 0,
  updated_at timestamptz not null default now()
);

-- Backfill economy_accounts from existing users / ugp_accounts
insert into public.economy_accounts (user_id, gp_balance, gp_total_earned)
select u.id, greatest(5000, coalesce(a.available_balance, 5000)), greatest(5000, coalesce(a.total_earned, 5000))
from public.onetoria_users u
left join public.ugp_accounts a on a.user_id = u.id
on conflict (user_id) do nothing;

alter table public.economy_accounts enable row level security;
drop policy if exists "Users read own economy account" on public.economy_accounts;
create policy "Users read own economy account"
  on public.economy_accounts for select using (auth.uid() = user_id);

-- 4. Economy Transactions (Immutable GP & P Ledger)
create table if not exists public.economy_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.onetoria_users(id) on delete cascade,
  asset text not null check (asset in ('GP', 'P', 'USDT')),
  tx_type text not null,
  amount numeric(24,4) not null,
  counterparty text,
  reference_id text,
  memo text,
  idempotency_key text unique,
  created_at timestamptz not null default now()
);

create index if not exists idx_econ_tx_user on public.economy_transactions (user_id, created_at desc);

alter table public.economy_transactions enable row level security;
drop policy if exists "Users read own economy tx" on public.economy_transactions;
create policy "Users read own economy tx"
  on public.economy_transactions for select using (auth.uid() = user_id);

-- 5. EXP Transactions & Level History
create table if not exists public.exp_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.onetoria_users(id) on delete cascade,
  source text not null,
  amount numeric(24,4) not null,
  reference_id text,
  created_at timestamptz not null default now()
);

alter table public.exp_transactions enable row level security;
drop policy if exists "Users read own exp tx" on public.exp_transactions;
create policy "Users read own exp tx"
  on public.exp_transactions for select using (auth.uid() = user_id);

create table if not exists public.level_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.onetoria_users(id) on delete cascade,
  from_level integer not null,
  to_level integer not null,
  created_at timestamptz not null default now()
);

alter table public.level_history enable row level security;
drop policy if exists "Users read own level history" on public.level_history;
create policy "Users read own level history"
  on public.level_history for select using (auth.uid() = user_id);

-- 6. User-Created Tournaments & Entries
create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.onetoria_users(id) on delete cascade,
  game_id text not null,
  title text not null,
  prize_pool_gp bigint not null check (prize_pool_gp >= 1000000),
  entry_fee_gp bigint not null check (entry_fee_gp >= 1),
  creator_revenue_gp bigint not null default 0,
  jackpot_contrib_gp bigint not null default 0,
  participant_count integer not null default 0,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'SETTLED', 'CANCELLED')),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null default (date_trunc('week', now()) + interval '7 days'),
  created_at timestamptz not null default now()
);

alter table public.tournaments enable row level security;
drop policy if exists "Public read tournaments" on public.tournaments;
create policy "Public read tournaments"
  on public.tournaments for select using (true);

create table if not exists public.tournament_entries (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  user_id uuid not null references public.onetoria_users(id) on delete cascade,
  cumulative_score bigint not null default 0,
  play_count integer not null default 1,
  joined_at timestamptz not null default now(),
  unique (tournament_id, user_id)
);

alter table public.tournament_entries enable row level security;
drop policy if exists "Public read tournament entries" on public.tournament_entries;
create policy "Public read tournament entries"
  on public.tournament_entries for select using (true);

-- 7. Jackpot Ledger (Public Transparent Pool)
create table if not exists public.jackpot_ledger (
  id uuid primary key default gen_random_uuid(),
  source_type text not null, -- TOURNAMENT_FEE_30 | WEEKLY_PRIZE_26 | EVENT | DAO_PAYOUT
  amount_gp bigint not null,
  reference_id text,
  memo text,
  created_at timestamptz not null default now()
);

alter table public.jackpot_ledger enable row level security;
drop policy if exists "Public read jackpot ledger" on public.jackpot_ledger;
create policy "Public read jackpot ledger"
  on public.jackpot_ledger for select using (true);

-- 8. Exchange Orders (P -> USDT Withdrawals)
create table if not exists public.exchange_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.onetoria_users(id) on delete cascade,
  p_amount bigint not null check (p_amount > 0),
  divisor numeric(24,8) not null,
  net_usdt numeric(24,6) not null,
  wallet_address text not null,
  network text not null default 'opBNB',
  status text not null default 'PENDING' check (status in ('PENDING', 'APPROVED', 'PAID', 'CANCELLED', 'REJECTED')),
  admin_memo text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.exchange_orders enable row level security;
drop policy if exists "Users read own exchange orders" on public.exchange_orders;
create policy "Users read own exchange orders"
  on public.exchange_orders for select using (auth.uid() = user_id);

-- 9. DAO Votes (Lv.5+ Only)
create table if not exists public.dao_votes (
  id uuid primary key default gen_random_uuid(),
  proposal_id text not null references public.dao_proposals(id) on delete cascade,
  user_id uuid not null references public.onetoria_users(id) on delete cascade,
  choice text not null check (choice in ('YES', 'NO', 'ABSTAIN')),
  voter_level integer not null,
  created_at timestamptz not null default now(),
  unique (proposal_id, user_id)
);

alter table public.dao_votes enable row level security;
drop policy if exists "Public read dao votes" on public.dao_votes;
create policy "Public read dao votes"
  on public.dao_votes for select using (true);

-- 10. Audit Logs (Admin & System Governance Trail)
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.onetoria_users(id) on delete set null,
  action text not null,
  target_id text,
  details jsonb,
  created_at timestamptz not null default now()
);

alter table public.audit_logs enable row level security;
drop policy if exists "Admins read audit logs" on public.audit_logs;
create policy "Admins read audit logs"
  on public.audit_logs for select
  using (exists (select 1 from public.onetoria_users where id = auth.uid() and is_admin = true));

-- ============================================================
-- Helper Function: Add EXP with Carry-over Level-Up (2^level * 10,000)
-- ============================================================
create or replace function public.add_onetoria_exp(
  p_user_id uuid,
  p_exp_gain numeric(24,4),
  p_source text,
  p_ref text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_level integer;
  v_cur_exp numeric(24,4);
  v_total_exp numeric(24,4);
  v_start_level integer;
  v_need numeric(24,4);
begin
  if p_exp_gain is null or p_exp_gain <= 0 then
    return jsonb_build_object('ok', true, 'leveledUp', false);
  end if;

  select level, current_exp, total_exp
  into v_level, v_cur_exp, v_total_exp
  from public.onetoria_users
  where id = p_user_id
  for update;

  if v_level is null then
    return jsonb_build_object('ok', false, 'error', 'USER_NOT_FOUND');
  end if;

  v_start_level := v_level;
  v_cur_exp := v_cur_exp + p_exp_gain;
  v_total_exp := v_total_exp + p_exp_gain;

  -- Multi-level-up loop: required EXP = (2 ^ current_level) * 10,000
  loop
    v_need := power(2::numeric, v_level) * 10000;
    exit when v_cur_exp < v_need;
    v_cur_exp := v_cur_exp - v_need;
    v_level := v_level + 1;
  end loop;

  update public.onetoria_users
  set level = v_level,
      current_exp = v_cur_exp,
      total_exp = v_total_exp,
      updated_at = now()
  where id = p_user_id;

  insert into public.exp_transactions (user_id, source, amount, reference_id)
  values (p_user_id, p_source, p_exp_gain, p_ref);

  if v_level > v_start_level then
    insert into public.level_history (user_id, from_level, to_level)
    values (p_user_id, v_start_level, v_level);
  end if;

  return jsonb_build_object(
    'ok', true,
    'level', v_level,
    'currentExp', v_cur_exp,
    'totalExp', v_total_exp,
    'leveledUp', (v_level > v_start_level)
  );
end;
$$;

-- ============================================================
-- Update Auth Trigger & Registration RPC for v1.0 (5,000 GP signup + 5,000 EXP referral)
-- ============================================================
create or replace function public.handle_new_onetoria_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.onetoria_users (id, email, nickname, referral_code, registration_completed, is_admin)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'nickname', new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1), 'Player'),
    public.generate_onetoria_ref_code(),
    false,
    (lower(coalesce(new.email, '')) = 'daguri75@gmail.com')
  )
  on conflict (id) do nothing;

  insert into public.ugp_accounts (user_id) values (new.id) on conflict (user_id) do nothing;
  insert into public.economy_accounts (user_id, gp_balance, gp_total_earned)
  values (new.id, 5000, 5000)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

create or replace function public.complete_onetoria_registration(
  p_nickname text,
  p_ref_input text default '',
  p_wallet text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_user_email text := '';
  v_default_email text := 'bestwinner167@gmail.com';
  v_clean_ref text := trim(coalesce(p_ref_input, ''));
  v_upper_ref text;
  v_ref_id uuid := null;
  v_ref_code text := null;
  v_already boolean := false;
  v_nick text := trim(coalesce(p_nickname, ''));
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  insert into public.onetoria_users (id, nickname, referral_code)
  values (v_uid, coalesce(nullif(v_nick, ''), 'Player'), public.generate_onetoria_ref_code())
  on conflict (id) do nothing;

  insert into public.economy_accounts (user_id, gp_balance, gp_total_earned)
  values (v_uid, 5000, 5000)
  on conflict (user_id) do nothing;

  select registration_completed, lower(coalesce(email, ''))
  into v_already, v_user_email
  from public.onetoria_users
  where id = v_uid;

  if v_already then
    return jsonb_build_object('ok', true, 'alreadyCompleted', true);
  end if;

  if length(v_clean_ref) = 0 then
    v_clean_ref := case when v_user_email = v_default_email then 'ONETORIA' else v_default_email end;
  end if;
  v_upper_ref := upper(v_clean_ref);

  if v_upper_ref in ('ONETORIA', 'FOUNDER', 'ONT-FOUNDER') then
    v_ref_id := null;
    v_ref_code := 'ONETORIA';
  else
    select id, referral_code into v_ref_id, v_ref_code
    from public.onetoria_users
    where upper(referral_code) = v_upper_ref or lower(email) = lower(v_clean_ref)
    limit 1;

    if v_ref_id is null then
      if lower(v_clean_ref) = v_default_email then
        v_ref_id := null;
        v_ref_code := v_default_email;
      else
        return jsonb_build_object('ok', false, 'error', '유효하지 않은 추천인입니다.');
      end if;
    elsif v_ref_id = v_uid then
      if v_user_email = v_default_email then
        v_ref_id := null;
        v_ref_code := 'ONETORIA';
      else
        return jsonb_build_object('ok', false, 'error', '본인은 추천인으로 등록할 수 없습니다.');
      end if;
    end if;
  end if;

  update public.onetoria_users
  set nickname = coalesce(nullif(v_nick, ''), nickname),
      referred_by = v_ref_id,
      referrer_code_used = v_ref_code,
      wallet_address = coalesce(nullif(trim(p_wallet), ''), wallet_address),
      registration_completed = true,
      updated_at = now()
  where id = v_uid;

  -- Record 5,000 GP signup reserve ledger
  insert into public.economy_transactions (user_id, asset, tx_type, amount, counterparty, reference_id, memo, idempotency_key)
  values (v_uid, 'GP', 'SIGNUP_RESERVE', 5000, 'SYSTEM_MINT', v_ref_code, '최초 가입 기본 준비금 5,000 GP', 'signup_gp:' || v_uid::text)
  on conflict (idempotency_key) do nothing;

  -- Referral mentor reward: +5,000 EXP + 5,000 GP (configurable via economy_settings)
  if v_ref_id is not null then
    perform public.add_onetoria_exp(
      v_ref_id,
      coalesce((select value_num from public.economy_settings where key = 'referral_exp_bonus'), 5000),
      'REFERRAL_REWARD',
      v_uid::text
    );

    insert into public.economy_accounts (user_id)
    values (v_ref_id)
    on conflict (user_id) do nothing;

    insert into public.economy_transactions (user_id, asset, tx_type, amount, counterparty, reference_id, memo, idempotency_key)
    values (
      v_ref_id,
      'GP',
      'REFERRAL_GP_BONUS',
      coalesce((select value_num::bigint from public.economy_settings where key = 'referral_gp_bonus'), 5000),
      'SYSTEM_MINT',
      v_uid::text,
      '신규 회원 추천 성공 보상 GP',
      'ref_gp:' || v_uid::text
    )
    on conflict (idempotency_key) do nothing;

    if found then
      update public.economy_accounts
      set gp_balance = gp_balance + coalesce((select value_num::bigint from public.economy_settings where key = 'referral_gp_bonus'), 5000),
          gp_total_earned = gp_total_earned + coalesce((select value_num::bigint from public.economy_settings where key = 'referral_gp_bonus'), 5000),
          updated_at = now()
      where user_id = v_ref_id;
    end if;

    update public.onetoria_users
    set dao_contribution_score = dao_contribution_score + 10,
        updated_at = now()
    where id = v_ref_id;
  end if;

  return jsonb_build_object('ok', true, 'signupGP', 5000, 'referrerCodeUsed', v_ref_code);
end;
$$;

-- ============================================================
-- RPC: GP -> P Instant Exchange (Keep min 5,000 GP, P = floor(GP * Level / 2000))
-- ============================================================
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
  v_exchangeable bigint;
  v_p_out bigint;
  v_tx_ref text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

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
  v_p_out := floor((p_gp_amount::numeric * v_level) / 2000.0)::bigint;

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
    (v_uid, 'GP', 'EXCHANGE_TO_P', -p_gp_amount, 'P_EXCHANGE', v_tx_ref, 'Lv.' || v_level || ' GP -> P 교환'),
    (v_uid, 'P', 'EXCHANGE_FROM_GP', v_p_out, 'GP_EXCHANGE', v_tx_ref, 'Lv.' || v_level || ' GP -> P 지급');

  return jsonb_build_object('ok', true, 'gpSpent', p_gp_amount, 'pEarned', v_p_out, 'level', v_level);
end;
$$;

grant execute on function public.exchange_gp_to_p(bigint) to authenticated;

-- ============================================================
-- RPC: P -> USDT Withdrawal Request (USDT = P / divisor)
-- ============================================================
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
  v_divisor := coalesce(v_divisor, 10000);
  v_min_p := coalesce(v_min_p, 10000);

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

-- ============================================================
-- RPC: Create User Tournament (Min 1,000,000 GP Escrow, Entry = Prize / 1000)
-- ============================================================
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

  select gp_balance into v_gp_bal
  from public.economy_accounts
  where user_id = v_uid
  for update;

  if v_gp_bal is null or (v_gp_bal - p_prize_pool_gp) < 5000 then
    return jsonb_build_object('ok', false, 'error', '예치 후에도 최소 5,000 GP를 보유해야 합니다.');
  end if;

  v_entry_fee := greatest(1, floor(p_prize_pool_gp / 1000.0)::bigint);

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

-- ============================================================
-- RPC: Join Tournament (Fee -> 70% Creator + 30% Jackpot + Game EXP)
-- ============================================================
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

  -- Deduct entry fee from participant
  update public.economy_accounts
  set gp_balance = gp_balance - v_t.entry_fee_gp, updated_at = now()
  where user_id = v_uid;

  -- Credit 70% to tournament creator
  update public.economy_accounts
  set gp_balance = gp_balance + v_creator_share,
      gp_total_earned = gp_total_earned + v_creator_share,
      updated_at = now()
  where user_id = v_t.creator_id;

  -- Credit 30% to Jackpot
  insert into public.jackpot_ledger (source_type, amount_gp, reference_id, memo)
  values ('TOURNAMENT_FEE_30', v_jackpot_share, p_tournament_id::text, v_t.title || ' 참가비 30% 적립');

  -- Update tournament stats
  update public.tournaments
  set creator_revenue_gp = creator_revenue_gp + v_creator_share,
      jackpot_contrib_gp = jackpot_contrib_gp + v_jackpot_share,
      participant_count = participant_count + 1
  where id = p_tournament_id;

  insert into public.tournament_entries (tournament_id, user_id, play_count)
  values (p_tournament_id, v_uid, 1)
  on conflict (tournament_id, user_id) do update set play_count = tournament_entries.play_count + 1;

  -- Double-entry ledger records
  insert into public.economy_transactions (user_id, asset, tx_type, amount, counterparty, reference_id, memo)
  values
    (v_uid, 'GP', 'TOURNAMENT_ENTRY_FEE', -v_t.entry_fee_gp, 'TOURNAMENT', p_tournament_id::text, v_t.title || ' 참가비'),
    (v_t.creator_id, 'GP', 'TOURNAMENT_CREATOR_70', v_creator_share, 'PARTICIPANT', p_tournament_id::text, v_t.title || ' 개설자 수익 70%');

  -- Game participation EXP = entry_fee * level / 2000
  select level into v_level from public.onetoria_users where id = v_uid;
  v_exp_gain := round((v_t.entry_fee_gp::numeric * greatest(1, coalesce(v_level, 1))) / 2000.0, 4);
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

-- ============================================================
-- RPC: Jackpot Public Summary & Lv.5+ DAO Vote & Admin Controls
-- ============================================================
create or replace function public.get_jackpot_summary()
returns jsonb
language sql
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'totalBalanceGp', coalesce((select sum(amount_gp) from public.jackpot_ledger), 0),
    'fromTournamentFees', coalesce((select sum(amount_gp) from public.jackpot_ledger where source_type = 'TOURNAMENT_FEE_30'), 0),
    'fromWeeklyPrizes', coalesce((select sum(amount_gp) from public.jackpot_ledger where source_type = 'WEEKLY_PRIZE_26'), 0),
    'entryCount', (select count(*) from public.jackpot_ledger)
  );
$$;

grant execute on function public.get_jackpot_summary() to anon, authenticated;

create or replace function public.cast_dao_vote(p_proposal_id text, p_choice text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_level integer;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  select level into v_level from public.onetoria_users where id = v_uid;
  if coalesce(v_level, 1) < 5 then
    return jsonb_build_object('ok', false, 'error', 'DAO 투표는 Lv.5 이상(누적 300,000 EXP) 회원만 참여할 수 있습니다. (현재 Lv.' || coalesce(v_level, 1) || ')');
  end if;

  insert into public.dao_votes (proposal_id, user_id, choice, voter_level)
  values (p_proposal_id, v_uid, upper(p_choice), v_level)
  on conflict (proposal_id, user_id) do update set choice = excluded.choice, voter_level = excluded.voter_level;

  update public.dao_proposals
  set votes = (select count(*) from public.dao_votes where proposal_id = p_proposal_id)
  where id = p_proposal_id;

  update public.onetoria_users
  set dao_contribution_score = dao_contribution_score + 5, updated_at = now()
  where id = v_uid;

  return jsonb_build_object('ok', true, 'proposalId', p_proposal_id, 'choice', upper(p_choice));
end;
$$;

grant execute on function public.cast_dao_vote(text, text) to authenticated;

-- Admin RPC: Update Economy Setting / Adjust User GP or EXP / Approve or Cancel USDT Order
create or replace function public.admin_update_setting(p_key text, p_val numeric(24,8), p_memo text default '')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean;
begin
  select is_admin into v_is_admin from public.onetoria_users where id = v_uid;
  if not coalesce(v_is_admin, false) then
    return jsonb_build_object('ok', false, 'error', 'ADMIN_ONLY');
  end if;

  update public.economy_settings set value_num = p_val, updated_at = now() where key = p_key;
  insert into public.audit_logs (actor_id, action, target_id, details)
  values (v_uid, 'UPDATE_SETTING', p_key, jsonb_build_object('value', p_val, 'memo', p_memo));

  return jsonb_build_object('ok', true, 'key', p_key, 'value', p_val);
end;
$$;

grant execute on function public.admin_update_setting(text, numeric, text) to authenticated;

create or replace function public.admin_process_exchange_order(p_order_id uuid, p_action text, p_memo text default '')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean;
  v_ord record;
begin
  select is_admin into v_is_admin from public.onetoria_users where id = v_uid;
  if not coalesce(v_is_admin, false) then
    return jsonb_build_object('ok', false, 'error', 'ADMIN_ONLY');
  end if;

  select * into v_ord from public.exchange_orders where id = p_order_id for update;
  if v_ord.id is null or v_ord.status <> 'PENDING' then
    return jsonb_build_object('ok', false, 'error', '대기 중인 출금 신청이 아닙니다.');
  end if;

  if upper(p_action) = 'APPROVE' then
    update public.economy_accounts set p_locked = greatest(0, p_locked - v_ord.p_amount), updated_at = now() where user_id = v_ord.user_id;
    update public.exchange_orders set status = 'PAID', admin_memo = p_memo, updated_at = now() where id = p_order_id;
    insert into public.economy_transactions (user_id, asset, tx_type, amount, counterparty, reference_id, memo)
    values (v_ord.user_id, 'USDT', 'USDT_PAYOUT_PAID', v_ord.net_usdt, v_ord.wallet_address, p_order_id::text, '관리자 정산 승인: ' || coalesce(p_memo, ''));
  else
    -- Cancel & restore locked P back to available P
    update public.economy_accounts set p_locked = greatest(0, p_locked - v_ord.p_amount), p_balance = p_balance + v_ord.p_amount, updated_at = now() where user_id = v_ord.user_id;
    update public.exchange_orders set status = 'CANCELLED', admin_memo = p_memo, updated_at = now() where id = p_order_id;
    insert into public.economy_transactions (user_id, asset, tx_type, amount, counterparty, reference_id, memo)
    values (v_ord.user_id, 'P', 'USDT_WITHDRAW_REFUND', v_ord.p_amount, 'USDT_ESCROW', p_order_id::text, '출금 취소 원장 복구: ' || coalesce(p_memo, ''));
  end if;

  insert into public.audit_logs (actor_id, action, target_id, details)
  values (v_uid, 'EXCHANGE_' || upper(p_action), p_order_id::text, jsonb_build_object('pAmount', v_ord.p_amount, 'usdt', v_ord.net_usdt, 'memo', p_memo));

  return jsonb_build_object('ok', true, 'status', case when upper(p_action) = 'APPROVE' then 'PAID' else 'CANCELLED' end);
end;
$$;

grant execute on function public.admin_process_exchange_order(uuid, text, text) to authenticated;

-- Admin Dashboard Overview RPC
create or replace function public.admin_get_overview()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean;
begin
  select is_admin into v_is_admin from public.onetoria_users where id = v_uid;
  if not coalesce(v_is_admin, false) then
    return jsonb_build_object('ok', false, 'error', 'ADMIN_ONLY');
  end if;

  return jsonb_build_object(
    'ok', true,
    'totalUsers', (select count(*) from public.onetoria_users),
    'totalGpCirculation', coalesce((select sum(gp_balance) from public.economy_accounts), 0),
    'totalPCirculation', coalesce((select sum(p_balance + p_locked) from public.economy_accounts), 0),
    'jackpotGp', coalesce((select sum(amount_gp) from public.jackpot_ledger), 0),
    'pendingOrders', (
      select coalesce(jsonb_agg(row_to_json(o)), '[]'::jsonb)
      from (
        select e.*, u.nickname, u.email
        from public.exchange_orders e
        join public.onetoria_users u on u.id = e.user_id
        order by e.created_at desc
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

-- Seed initial Jackpot foundation entry so public dashboard shows live transparency
insert into public.jackpot_ledger (source_type, amount_gp, reference_id, memo)
select 'EVENT', 1000000, 'GENESIS_POOL', 'ONETORIA v1.0 초기 잭팟 생태계 시드 풀'
where not exists (select 1 from public.jackpot_ledger where reference_id = 'GENESIS_POOL');
