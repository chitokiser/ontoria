-- Atomic MyWorld magic-stone account opening & conversion for the gold paper-trading account.
-- Applied via Supabase migration & safe to re-run idempotently.

create table if not exists public.myworld_gold_demo_accounts (
  user_id uuid primary key references public.onetoria_users(id) on delete cascade,
  account_no text not null unique,
  opened_with_stones bigint not null check (opened_with_stones > 0),
  total_deposited_stones bigint not null default 0 check (total_deposited_stones >= 0),
  total_credited_points bigint not null default 0 check (total_credited_points >= 0),
  opened_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.myworld_gold_demo_accounts enable row level security;

drop policy if exists "myworld_gold_demo_accounts_read_own" on public.myworld_gold_demo_accounts;
create policy "myworld_gold_demo_accounts_read_own"
  on public.myworld_gold_demo_accounts for select
  using (auth.uid() = user_id);

revoke all on public.myworld_gold_demo_accounts from public, anon, authenticated;
grant select on public.myworld_gold_demo_accounts to authenticated;

create table if not exists public.myworld_gold_demo_deposits (
  user_id uuid not null references public.onetoria_users(id) on delete cascade,
  request_id uuid not null,
  stone_amount bigint not null check (stone_amount > 0),
  usd_points bigint not null check (usd_points = stone_amount),
  stone_balance_after bigint not null check (stone_balance_after >= 0),
  created_at timestamptz not null default now(),
  primary key (user_id, request_id)
);

alter table public.myworld_gold_demo_deposits enable row level security;

drop policy if exists "myworld_gold_demo_deposits_read_own" on public.myworld_gold_demo_deposits;
create policy "myworld_gold_demo_deposits_read_own"
  on public.myworld_gold_demo_deposits for select
  using (auth.uid() = user_id);

revoke all on public.myworld_gold_demo_deposits from public, anon, authenticated;
grant select on public.myworld_gold_demo_deposits to authenticated;

create or replace function public.myworld_gold_demo_status()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_consumables jsonb;
  v_stone_text text;
  v_stones bigint := 0;
  v_acc public.myworld_gold_demo_accounts%rowtype;
  v_has_account boolean := false;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'login');
  end if;

  select consumables into v_consumables
    from public.myworld_players
   where user_id = v_uid;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'profile_missing');
  end if;

  v_stone_text := coalesce(v_consumables ->> 'magicStone', '0');
  if v_stone_text ~ '^[0-9]+$' then
    v_stones := least(v_stone_text::numeric, 9007199254740991)::bigint;
  end if;

  select * into v_acc
    from public.myworld_gold_demo_accounts
   where user_id = v_uid;
  v_has_account := found;

  return jsonb_build_object(
    'ok', true,
    'stoneBalance', v_stones,
    'accountOpened', v_has_account,
    'account', case when v_has_account then jsonb_build_object(
      'accountNo', v_acc.account_no,
      'openedWithStones', v_acc.opened_with_stones,
      'totalDepositedStones', v_acc.total_deposited_stones,
      'totalCreditedPoints', v_acc.total_credited_points,
      'openedAt', v_acc.opened_at
    ) else null end
  );
end;
$$;

create or replace function public.myworld_gold_demo_deposit(
  p_stones bigint,
  p_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_consumables jsonb;
  v_stone_text text;
  v_stones bigint := 0;
  v_remaining bigint;
  v_prior public.myworld_gold_demo_deposits%rowtype;
  v_acc public.myworld_gold_demo_accounts%rowtype;
  v_just_opened boolean := false;
  v_acc_no text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'login');
  end if;
  if p_request_id is null or p_stones is null or p_stones < 1 or p_stones > 9007199254740991 then
    return jsonb_build_object('ok', false, 'error', 'bad_amount');
  end if;

  select * into v_prior
    from public.myworld_gold_demo_deposits
   where user_id = v_uid and request_id = p_request_id;
  if found then
    select * into v_acc from public.myworld_gold_demo_accounts where user_id = v_uid;
    return jsonb_build_object(
      'ok', true,
      'requestId', v_prior.request_id,
      'spentStones', v_prior.stone_amount,
      'creditedPoints', v_prior.usd_points,
      'stoneBalance', v_prior.stone_balance_after,
      'replayed', true,
      'accountOpened', v_acc.user_id is not null,
      'justOpened', false,
      'account', case when v_acc.user_id is not null then jsonb_build_object(
        'accountNo', v_acc.account_no,
        'openedWithStones', v_acc.opened_with_stones,
        'totalDepositedStones', v_acc.total_deposited_stones,
        'totalCreditedPoints', v_acc.total_credited_points,
        'openedAt', v_acc.opened_at
      ) else null end
    );
  end if;

  select consumables into v_consumables
    from public.myworld_players
   where user_id = v_uid
   for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'profile_missing');
  end if;

  select * into v_prior
    from public.myworld_gold_demo_deposits
   where user_id = v_uid and request_id = p_request_id;
  if found then
    select * into v_acc from public.myworld_gold_demo_accounts where user_id = v_uid;
    return jsonb_build_object(
      'ok', true,
      'requestId', v_prior.request_id,
      'spentStones', v_prior.stone_amount,
      'creditedPoints', v_prior.usd_points,
      'stoneBalance', v_prior.stone_balance_after,
      'replayed', true,
      'accountOpened', v_acc.user_id is not null,
      'justOpened', false,
      'account', case when v_acc.user_id is not null then jsonb_build_object(
        'accountNo', v_acc.account_no,
        'openedWithStones', v_acc.opened_with_stones,
        'totalDepositedStones', v_acc.total_deposited_stones,
        'totalCreditedPoints', v_acc.total_credited_points,
        'openedAt', v_acc.opened_at
      ) else null end
    );
  end if;

  v_stone_text := coalesce(v_consumables ->> 'magicStone', '0');
  if v_stone_text ~ '^[0-9]+$' then
    v_stones := least(v_stone_text::numeric, 9007199254740991)::bigint;
  end if;
  if v_stones < p_stones then
    return jsonb_build_object('ok', false, 'error', 'insufficient_stones', 'stoneBalance', v_stones);
  end if;

  v_remaining := v_stones - p_stones;
  update public.myworld_players
     set consumables = jsonb_set(coalesce(consumables, '{}'::jsonb), '{magicStone}', to_jsonb(v_remaining), true),
         updated_at = now()
   where user_id = v_uid;

  insert into public.myworld_gold_demo_deposits (user_id, request_id, stone_amount, usd_points, stone_balance_after)
  values (v_uid, p_request_id, p_stones, p_stones, v_remaining);

  -- Open account automatically on first magic-stone deposit, or increment totals on subsequent deposits
  select * into v_acc from public.myworld_gold_demo_accounts where user_id = v_uid for update;
  if not found then
    v_acc_no := 'OT-XAU-' || upper(substr(replace(v_uid::text, '-', ''), 1, 6));
    insert into public.myworld_gold_demo_accounts (
      user_id, account_no, opened_with_stones, total_deposited_stones, total_credited_points
    )
    values (v_uid, v_acc_no, p_stones, p_stones, p_stones)
    returning * into v_acc;
    v_just_opened := true;
  else
    update public.myworld_gold_demo_accounts
       set total_deposited_stones = total_deposited_stones + p_stones,
           total_credited_points = total_credited_points + p_stones,
           updated_at = now()
     where user_id = v_uid
     returning * into v_acc;
  end if;

  return jsonb_build_object(
    'ok', true,
    'requestId', p_request_id,
    'spentStones', p_stones,
    'creditedPoints', p_stones,
    'stoneBalance', v_remaining,
    'replayed', false,
    'accountOpened', true,
    'justOpened', v_just_opened,
    'account', jsonb_build_object(
      'accountNo', v_acc.account_no,
      'openedWithStones', v_acc.opened_with_stones,
      'totalDepositedStones', v_acc.total_deposited_stones,
      'totalCreditedPoints', v_acc.total_credited_points,
      'openedAt', v_acc.opened_at
    )
  );
end;
$$;

revoke all on function public.myworld_gold_demo_status() from public, anon;
revoke all on function public.myworld_gold_demo_deposit(bigint, uuid) from public, anon;
grant execute on function public.myworld_gold_demo_status() to authenticated;
grant execute on function public.myworld_gold_demo_deposit(bigint, uuid) to authenticated;
