-- ============================================================
-- ONETORIA — Mandatory Referral System, MyPage & USDT Exchange
-- Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
-- ============================================================

-- 1. Extend onetoria_users with referral & DAO contribution columns
alter table public.onetoria_users
  add column if not exists referral_code text unique,
  add column if not exists referred_by uuid references public.onetoria_users(id) on delete set null,
  add column if not exists referrer_code_used text,
  add column if not exists dao_contribution_score integer not null default 0,
  add column if not exists registration_completed boolean not null default false;

-- Helper: generate unique ONT-XXXXXX code
create or replace function public.generate_onetoria_ref_code()
returns text
language plpgsql
as $$
declare
  v_code text;
begin
  loop
    v_code := 'ONT-' || upper(substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 6));
    exit when not exists (select 1 from public.onetoria_users where referral_code = v_code);
  end loop;
  return v_code;
end;
$$;

-- Backfill referral_code for any existing users
update public.onetoria_users
set referral_code = public.generate_onetoria_ref_code()
where referral_code is null;

-- Update signup trigger so every new user gets a referral_code automatically
create or replace function public.handle_new_onetoria_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.onetoria_users (id, email, nickname, referral_code, registration_completed)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'nickname', new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1), 'Player'),
    public.generate_onetoria_ref_code(),
    false
  )
  on conflict (id) do nothing;

  insert into public.ugp_accounts (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

-- 2. Exchange Requests Table (per ONETORIA Spec 7.1)
create table if not exists public.exchange_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.onetoria_users(id) on delete cascade,
  ugp_amount bigint not null check (ugp_amount > 0),
  user_level integer not null check (user_level between 1 and 7),
  exchange_rate numeric(24,8) not null,
  net_usdt numeric(24,8) not null,
  wallet_address text not null,
  status text not null default 'PENDING',
  created_at timestamptz not null default now()
);

alter table public.exchange_requests enable row level security;

drop policy if exists "Users read own exchange requests" on public.exchange_requests;
create policy "Users read own exchange requests"
  on public.exchange_requests for select
  using (auth.uid() = user_id);

-- 3. Verify Referrer RPC (empty -> auto default 'bestwinner167@gmail.com')
create or replace function public.verify_onetoria_referrer(p_ref_input text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean text := trim(coalesce(p_ref_input, ''));
  v_upper text;
  v_ref record;
  v_default_email text := 'bestwinner167@gmail.com';
begin
  -- If empty, auto-assign default referrer bestwinner167@gmail.com
  if length(v_clean) = 0 then
    v_clean := v_default_email;
  end if;
  v_upper := upper(v_clean);

  -- Official Genesis / Founder Master Codes
  if v_upper in ('ONETORIA', 'FOUNDER', 'ONT-FOUNDER') then
    return jsonb_build_object(
      'valid', true,
      'isFounder', true,
      'referrerCode', 'ONETORIA',
      'referrerNickname', 'ONETORIA Official'
    );
  end if;

  select id, nickname, referral_code, email
  into v_ref
  from public.onetoria_users
  where upper(referral_code) = v_upper
     or lower(email) = lower(v_clean)
  limit 1;

  if v_ref.id is null then
    -- Allow default referrer email even before that account signs up
    if lower(v_clean) = v_default_email then
      return jsonb_build_object(
        'valid', true,
        'isDefault', true,
        'referrerCode', v_default_email,
        'referrerNickname', 'bestwinner167 (기본 추천인)'
      );
    end if;
    return jsonb_build_object('valid', false, 'error', '존재하지 않는 추천인 코드(또는 이메일)입니다.');
  end if;

  return jsonb_build_object(
    'valid', true,
    'isFounder', false,
    'referrerId', v_ref.id,
    'referrerCode', v_ref.referral_code,
    'referrerNickname', v_ref.nickname
  );
end;
$$;

grant execute on function public.verify_onetoria_referrer(text) to anon, authenticated;

-- 4. Complete Registration RPC (Auto-assign bestwinner167@gmail.com if empty + Welcome & Mentor Bonus)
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

  -- Ensure row exists
  insert into public.onetoria_users (id, nickname, referral_code)
  values (v_uid, coalesce(nullif(v_nick, ''), 'Player'), public.generate_onetoria_ref_code())
  on conflict (id) do nothing;

  insert into public.ugp_accounts (user_id)
  values (v_uid)
  on conflict (user_id) do nothing;

  select registration_completed, lower(coalesce(email, ''))
  into v_already, v_user_email
  from public.onetoria_users
  where id = v_uid;

  if v_already then
    return jsonb_build_object('ok', true, 'alreadyCompleted', true);
  end if;

  -- If referrer is blank, auto-assign bestwinner167@gmail.com (unless self)
  if length(v_clean_ref) = 0 then
    if v_user_email = v_default_email then
      v_clean_ref := 'ONETORIA';
    else
      v_clean_ref := v_default_email;
    end if;
  end if;
  v_upper_ref := upper(v_clean_ref);

  -- Validate referrer
  if v_upper_ref in ('ONETORIA', 'FOUNDER', 'ONT-FOUNDER') then
    v_ref_id := null;
    v_ref_code := 'ONETORIA';
  else
    select id, referral_code into v_ref_id, v_ref_code
    from public.onetoria_users
    where upper(referral_code) = v_upper_ref
       or lower(email) = lower(v_clean_ref)
    limit 1;

    if v_ref_id is null then
      if lower(v_clean_ref) = v_default_email then
        v_ref_id := null;
        v_ref_code := v_default_email;
      else
        return jsonb_build_object('ok', false, 'error', '유효하지 않은 추천인입니다. 추천인 코드(또는 이메일)를 확인해 주세요.');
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

  -- Update user profile as completed
  update public.onetoria_users
  set nickname = coalesce(nullif(v_nick, ''), nickname),
      referred_by = v_ref_id,
      referrer_code_used = v_ref_code,
      wallet_address = coalesce(nullif(trim(p_wallet), ''), wallet_address),
      registration_completed = true,
      total_exp = total_exp + 50,
      updated_at = now()
  where id = v_uid;

  -- Credit welcome bonus (+500 UGP) to new user
  insert into public.ugp_ledger (user_id, transaction_type, amount, reference_id, idempotency_key)
  values (v_uid, 'REFERRAL_WELCOME', 500, v_ref_code, 'welcome:' || v_uid::text)
  on conflict (idempotency_key) do nothing;

  update public.ugp_accounts
  set total_earned = total_earned + 500,
      available_balance = available_balance + 500,
      updated_at = now()
  where user_id = v_uid;

  -- Credit mentor bonus (+1,000 UGP + 1,000 EXP + 10 DAO Contribution) if referred by an existing user
  if v_ref_id is not null then
    insert into public.ugp_ledger (user_id, transaction_type, amount, reference_id, idempotency_key)
    values (v_ref_id, 'REFERRAL_MENTOR_BONUS', 1000, v_uid::text, 'mentor:' || v_ref_id::text || ':' || v_uid::text)
    on conflict (idempotency_key) do nothing;

    update public.ugp_accounts
    set total_earned = total_earned + 1000,
        available_balance = available_balance + 1000,
        updated_at = now()
    where user_id = v_ref_id;

    update public.onetoria_users
    set dao_contribution_score = dao_contribution_score + 10,
        total_exp = total_exp + 1000,
        level = case
          when (total_exp + 1000) >= 250000 then 7
          when (total_exp + 1000) >= 100000 then 6
          when (total_exp + 1000) >= 40000  then 5
          when (total_exp + 1000) >= 15000  then 4
          when (total_exp + 1000) >= 5000   then 3
          when (total_exp + 1000) >= 1000   then 2
          else 1
        end,
        updated_at = now()
    where id = v_ref_id;
  end if;

  return jsonb_build_object(
    'ok', true,
    'welcomeUGP', 500,
    'referrerCodeUsed', v_ref_code
  );
end;
$$;

grant execute on function public.complete_onetoria_registration(text, text, text) to authenticated;

-- 5. Get My Referrals (Mentees) RPC
create or replace function public.get_my_referrals()
returns table (
  nickname text,
  level integer,
  total_exp bigint,
  created_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select u.nickname, u.level, u.total_exp, u.created_at
  from public.onetoria_users u
  where u.referred_by = auth.uid()
  order by u.created_at desc
  limit 50;
$$;

grant execute on function public.get_my_referrals() to authenticated;

-- 6. Request UGP -> USDT Exchange RPC
create or replace function public.request_ugp_exchange(
  p_ugp_amount bigint,
  p_wallet_address text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_avail bigint;
  v_level integer;
  v_rate numeric(24,8);
  v_usdt numeric(24,8);
  v_req_id uuid;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  if p_ugp_amount is null or p_ugp_amount < 1000000 then
    return jsonb_build_object('ok', false, 'error', '최소 환전 신청 수량은 1,000,000 UGP(1,000,000p)입니다.');
  end if;

  if length(trim(coalesce(p_wallet_address, ''))) < 10 then
    return jsonb_build_object('ok', false, 'error', '수취할 BSC(USDT) 지갑 주소를 입력해 주세요.');
  end if;

  select available_balance into v_avail
  from public.ugp_accounts
  where user_id = v_uid
  for update;

  if v_avail is null or v_avail < p_ugp_amount then
    return jsonb_build_object('ok', false, 'error', '보유 가능한 UGP 잔액이 부족합니다.');
  end if;

  select level into v_level
  from public.onetoria_users
  where id = v_uid;

  -- Policy: USDT = (points * level) / 1e7
  v_rate := trunc(10000000.0 / greatest(1, coalesce(v_level, 1)), 4);
  v_usdt := trunc((p_ugp_amount::numeric * greatest(1, coalesce(v_level, 1))) / 10000000.0, 4);

  -- Lock UGP
  update public.ugp_accounts
  set available_balance = available_balance - p_ugp_amount,
      locked_balance = locked_balance + p_ugp_amount,
      updated_at = now()
  where user_id = v_uid;

  -- Create exchange request
  insert into public.exchange_requests (user_id, ugp_amount, user_level, exchange_rate, net_usdt, wallet_address, status)
  values (v_uid, p_ugp_amount, coalesce(v_level, 1), v_rate, v_usdt, trim(p_wallet_address), 'PENDING')
  returning id into v_req_id;

  -- Record ledger debit
  insert into public.ugp_ledger (user_id, transaction_type, amount, reference_id, idempotency_key)
  values (v_uid, 'EXCHANGE_LOCK', -p_ugp_amount, v_req_id::text, 'exlock:' || v_req_id::text);

  return jsonb_build_object(
    'ok', true,
    'requestId', v_req_id,
    'netUsdt', v_usdt,
    'exchangeRate', v_rate
  );
end;
$$;

grant execute on function public.request_ugp_exchange(bigint, text) to authenticated;
