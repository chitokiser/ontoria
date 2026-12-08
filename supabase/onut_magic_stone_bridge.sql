-- ============================================================
-- ONETORIA 1:1 ONUT Token <-> MyWorld Magic Stone (마정석) Bridge
-- Contract: 0x16Ee0f5e258e2CbE79d1A79d2d4EA50F5c63F21A (opBNB Mainnet)
-- Rate: 1 ONUT == 1 💎 마정석 (Exact 1:1 Parity)
-- Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
-- ============================================================

-- 1. Verified ONUT -> Magic Stone Purchase Ledger (Idempotent by tx_hash)
create table if not exists public.onut_magic_stone_purchases (
  id uuid primary key default gen_random_uuid(),
  tx_hash text not null unique,
  user_id uuid not null references public.onetoria_users(id) on delete cascade,
  buyer_wallet text not null,
  onut_amount bigint not null check (onut_amount > 0),
  stone_credited bigint not null check (stone_credited = onut_amount),
  stone_balance_after bigint not null check (stone_balance_after >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_onut_stone_purchases_user
  on public.onut_magic_stone_purchases (user_id, created_at desc);

alter table public.onut_magic_stone_purchases enable row level security;

drop policy if exists "Users read own onut stone purchases" on public.onut_magic_stone_purchases;
create policy "Users read own onut stone purchases"
  on public.onut_magic_stone_purchases for select
  using (auth.uid() = user_id);

-- 2. Magic Stone -> ONUT Exchange Orders (3% fee: onut_amount = floor(stone_amount * 97 / 100))
create table if not exists public.magic_stone_onut_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.onetoria_users(id) on delete cascade,
  stone_amount bigint not null check (stone_amount > 0),
  onut_amount bigint not null check (onut_amount > 0 and onut_amount <= stone_amount),
  fee_amount bigint not null default 0 check (fee_amount >= 0),
  wallet_address text not null,
  status text not null default 'PENDING' check (status in ('PENDING', 'COMPLETED', 'CANCELLED')),
  tx_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Upgrade existing table cleanly if previously created with 1:1 check constraint
alter table public.magic_stone_onut_orders
  add column if not exists fee_amount bigint not null default 0;
alter table public.magic_stone_onut_orders
  drop constraint if exists magic_stone_onut_orders_check;
alter table public.magic_stone_onut_orders
  drop constraint if exists magic_stone_onut_orders_onut_amount_check;
alter table public.magic_stone_onut_orders
  add constraint magic_stone_onut_orders_onut_amount_check check (onut_amount > 0 and onut_amount <= stone_amount);

create index if not exists idx_magic_stone_onut_orders_user
  on public.magic_stone_onut_orders (user_id, created_at desc);

alter table public.magic_stone_onut_orders enable row level security;

drop policy if exists "Users read own magic stone onut orders" on public.magic_stone_onut_orders;
create policy "Users read own magic stone onut orders"
  on public.magic_stone_onut_orders for select
  using (auth.uid() = user_id);

-- 3. Authenticated RPC: Get Current User's Magic Stone Balance & Recent Swap Orders
create or replace function public.get_my_onut_stone_bridge_status()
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
  v_orders jsonb;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  select consumables into v_consumables
    from public.myworld_players
   where user_id = v_uid;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'PROFILE_MISSING');
  end if;

  v_stone_text := coalesce(v_consumables ->> 'magicStone', '0');
  if v_stone_text ~ '^[0-9]+$' then
    v_stones := least(v_stone_text::numeric, 9007199254740991)::bigint;
  end if;

  select coalesce(jsonb_agg(row_to_json(o)), '[]'::jsonb) into v_orders
  from (
    select id, stone_amount, onut_amount, wallet_address, status, tx_hash, created_at
    from public.magic_stone_onut_orders
    where user_id = v_uid
    order by created_at desc
    limit 10
  ) o;

  return jsonb_build_object(
    'ok', true,
    'stoneBalance', v_stones,
    'orders', v_orders
  );
end;
$$;

grant execute on function public.get_my_onut_stone_bridge_status() to authenticated;

-- 4. Service-Only RPC: Credit 1:1 Magic Stone from Verified On-Chain ONUT Purchase
create or replace function public.credit_magic_stone_from_onut(
  p_user_id uuid,
  p_tx_hash text,
  p_amount bigint,
  p_buyer_wallet text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_clean_hash text := lower(trim(coalesce(p_tx_hash, '')));
  v_existing public.onut_magic_stone_purchases%rowtype;
  v_consumables jsonb;
  v_stone_text text;
  v_stones bigint := 0;
  v_new_stones bigint;
begin
  if p_user_id is null or length(v_clean_hash) < 10 or p_amount is null or p_amount <= 0 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_PARAMS');
  end if;

  select * into v_existing from public.onut_magic_stone_purchases where tx_hash = v_clean_hash;
  if found then
    return jsonb_build_object(
      'ok', true,
      'alreadyCredited', true,
      'stoneCredited', v_existing.stone_credited,
      'stoneBalance', v_existing.stone_balance_after
    );
  end if;

  select consumables into v_consumables
    from public.myworld_players
   where user_id = p_user_id
   for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'PROFILE_MISSING');
  end if;

  v_stone_text := coalesce(v_consumables ->> 'magicStone', '0');
  if v_stone_text ~ '^[0-9]+$' then
    v_stones := least(v_stone_text::numeric, 9007199254740991)::bigint;
  end if;

  v_new_stones := v_stones + p_amount;

  update public.myworld_players
     set consumables = jsonb_set(coalesce(consumables, '{}'::jsonb), '{magicStone}', to_jsonb(v_new_stones), true),
         updated_at = now()
   where user_id = p_user_id;

  insert into public.onut_magic_stone_purchases (tx_hash, user_id, buyer_wallet, onut_amount, stone_credited, stone_balance_after)
  values (v_clean_hash, p_user_id, lower(trim(coalesce(p_buyer_wallet, ''))), p_amount, p_amount, v_new_stones);

  return jsonb_build_object(
    'ok', true,
    'alreadyCredited', false,
    'stoneCredited', p_amount,
    'stoneBalance', v_new_stones
  );
end;
$$;

revoke all on function public.credit_magic_stone_from_onut(uuid, text, bigint, text) from public, anon, authenticated;
grant execute on function public.credit_magic_stone_from_onut(uuid, text, bigint, text) to service_role;

-- 5. Authenticated RPC: Deduct Magic Stone & Create ONUT Claim Order (3% Fee)
create or replace function public.request_magic_stone_to_onut(
  p_amount bigint,
  p_wallet_address text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_wallet text := trim(coalesce(p_wallet_address, ''));
  v_consumables jsonb;
  v_stone_text text;
  v_stones bigint := 0;
  v_remaining bigint;
  v_onut_out bigint;
  v_fee bigint;
  v_order_id uuid;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;
  if p_amount is null or p_amount < 100 or p_amount > 100000 then
    return jsonb_build_object('ok', false, 'error', 'ONUT은 정수 토큰이므로 3% 수수료 적용 시 최소 100개 ~ 최대 100,000개의 마정석을 입력해 주세요.');
  end if;
  if v_wallet !~ '^0x[0-9a-fA-F]{40}$' then
    return jsonb_build_object('ok', false, 'error', '유효한 opBNB 지갑 주소를 연결해 주세요.');
  end if;

  v_onut_out := floor((p_amount::numeric * 97.0) / 100.0)::bigint;
  v_fee := p_amount - v_onut_out;
  if v_onut_out < 1 then
    return jsonb_build_object('ok', false, 'error', '수수료 3% 차감 후 수령할 ONUT가 1 미만입니다.');
  end if;

  select consumables into v_consumables
    from public.myworld_players
   where user_id = v_uid
   for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', '마이월드 캐릭터를 먼저 생성해 주세요.');
  end if;

  v_stone_text := coalesce(v_consumables ->> 'magicStone', '0');
  if v_stone_text ~ '^[0-9]+$' then
    v_stones := least(v_stone_text::numeric, 9007199254740991)::bigint;
  end if;

  if v_stones < p_amount then
    return jsonb_build_object('ok', false, 'error', '보유 마정석이 부족합니다. (현재 보유: ' || v_stones::text || '개)');
  end if;

  v_remaining := v_stones - p_amount;

  update public.myworld_players
     set consumables = jsonb_set(coalesce(consumables, '{}'::jsonb), '{magicStone}', to_jsonb(v_remaining), true),
         updated_at = now()
   where user_id = v_uid;

  insert into public.magic_stone_onut_orders (user_id, stone_amount, onut_amount, fee_amount, wallet_address, status)
  values (v_uid, p_amount, v_onut_out, v_fee, v_wallet, 'PENDING')
  returning id into v_order_id;

  return jsonb_build_object(
    'ok', true,
    'orderId', v_order_id,
    'stoneSpent', p_amount,
    'onutAmount', v_onut_out,
    'feeAmount', v_fee,
    'stoneBalance', v_remaining
  );
end;
$$;

grant execute on function public.request_magic_stone_to_onut(bigint, text) to authenticated;

-- 7. Service-Only RPC: Cancel Unclaimed PENDING Order & Refund Magic Stones (Called only after verifying !usedOrders on-chain)
create or replace function public.cancel_unclaimed_magic_stone_order(
  p_order_id uuid,
  p_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ord public.magic_stone_onut_orders%rowtype;
  v_consumables jsonb;
  v_stone_text text;
  v_stones bigint := 0;
  v_new_stones bigint;
begin
  select * into v_ord
    from public.magic_stone_onut_orders
   where id = p_order_id and user_id = p_user_id
   for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'ORDER_NOT_FOUND');
  end if;
  if v_ord.status <> 'PENDING' then
    return jsonb_build_object('ok', false, 'error', '이미 처리되거나 취소된 주문입니다.');
  end if;

  select consumables into v_consumables
    from public.myworld_players
   where user_id = p_user_id
   for update;

  v_stone_text := coalesce(v_consumables ->> 'magicStone', '0');
  if v_stone_text ~ '^[0-9]+$' then
    v_stones := least(v_stone_text::numeric, 9007199254740991)::bigint;
  end if;

  v_new_stones := v_stones + v_ord.stone_amount;

  update public.myworld_players
     set consumables = jsonb_set(coalesce(consumables, '{}'::jsonb), '{magicStone}', to_jsonb(v_new_stones), true),
         updated_at = now()
   where user_id = p_user_id;

  update public.magic_stone_onut_orders
     set status = 'CANCELLED',
         updated_at = now()
   where id = p_order_id;

  return jsonb_build_object(
    'ok', true,
    'refundedStones', v_ord.stone_amount,
    'stoneBalance', v_new_stones
  );
end;
$$;

revoke all on function public.cancel_unclaimed_magic_stone_order(uuid, uuid) from public, anon, authenticated;
grant execute on function public.cancel_unclaimed_magic_stone_order(uuid, uuid) to service_role;

-- 6. Service-Only RPC: Confirm On-Chain ONUT Claim
create or replace function public.confirm_onut_claim_from_magic_stone(
  p_order_id uuid,
  p_tx_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ord public.magic_stone_onut_orders%rowtype;
  v_clean_hash text := lower(trim(coalesce(p_tx_hash, '')));
begin
  select * into v_ord from public.magic_stone_onut_orders where id = p_order_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'ORDER_NOT_FOUND');
  end if;
  if v_ord.status = 'COMPLETED' then
    return jsonb_build_object('ok', true, 'alreadyCompleted', true, 'status', 'COMPLETED');
  end if;

  update public.magic_stone_onut_orders
     set status = 'COMPLETED',
         tx_hash = v_clean_hash,
         updated_at = now()
   where id = p_order_id;

  return jsonb_build_object('ok', true, 'status', 'COMPLETED', 'txHash', v_clean_hash);
end;
$$;

revoke all on function public.confirm_onut_claim_from_magic_stone(uuid, text) from public, anon, authenticated;
grant execute on function public.confirm_onut_claim_from_magic_stone(uuid, text) to service_role;
