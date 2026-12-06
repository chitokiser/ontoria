-- Atomic MyWorld magic-stone conversion for the paper-trading account.
-- Run in the Supabase SQL Editor before enabling deposits.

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
  return jsonb_build_object('ok', true, 'stoneBalance', v_stones);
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
    return jsonb_build_object(
      'ok', true,
      'requestId', v_prior.request_id,
      'spentStones', v_prior.stone_amount,
      'creditedPoints', v_prior.usd_points,
      'stoneBalance', v_prior.stone_balance_after,
      'replayed', true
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
    return jsonb_build_object(
      'ok', true,
      'requestId', v_prior.request_id,
      'spentStones', v_prior.stone_amount,
      'creditedPoints', v_prior.usd_points,
      'stoneBalance', v_prior.stone_balance_after,
      'replayed', true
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

  return jsonb_build_object(
    'ok', true,
    'requestId', p_request_id,
    'spentStones', p_stones,
    'creditedPoints', p_stones,
    'stoneBalance', v_remaining,
    'replayed', false
  );
end;
$$;

revoke all on function public.myworld_gold_demo_status() from public, anon;
revoke all on function public.myworld_gold_demo_deposit(bigint, uuid) from public, anon;
grant execute on function public.myworld_gold_demo_status() to authenticated;
grant execute on function public.myworld_gold_demo_deposit(bigint, uuid) to authenticated;
