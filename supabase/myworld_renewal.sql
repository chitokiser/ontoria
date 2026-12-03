-- ============================================================
-- ONETORIA 마이월드 (My World) — GPS Territory Strategy + OpenMMO RPG
-- Run in Supabase SQL Editor (Project: onetoria)
-- ============================================================

-- 1. Global counter for Money Tree plant order (earlier trees appreciate as more trees are planted)
create sequence if not exists public.myworld_tree_order_seq start 1;

-- 2. Player RPG Profile (OpenMMO-style Character, Stats, Inventory, Enchant)
create table if not exists public.myworld_players (
  user_id uuid primary key references public.onetoria_users(id) on delete cascade,
  char_name text not null default '발키리',
  char_class text not null default 'valkyrie_knight' check (char_class in ('valkyrie_knight', 'valkyrie_ranger', 'valkyrie_mage')),
  level integer not null default 1 check (level >= 1),
  exp bigint not null default 0 check (exp >= 0),
  stat_points integer not null default 0 check (stat_points >= 0),
  stats jsonb not null default '{"str":12,"dex":10,"vit":12,"int":10}'::jsonb,
  hp integer not null default 1200,
  max_hp integer not null default 1200,
  mp integer not null default 600,
  max_mp integer not null default 600,
  gold bigint not null default 1000 check (gold >= 0),
  equipment jsonb not null default '{}'::jsonb,
  inventory jsonb not null default '[]'::jsonb,
  consumables jsonb not null default '{"hpPotion":10,"enchantStone":15,"protectScroll":3}'::jsonb,
  capital_tile_key text,
  last_lat double precision,
  last_lng double precision,
  total_kills integer not null default 0,
  total_conquests integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.myworld_players enable row level security;

drop policy if exists "myworld_players_read_all" on public.myworld_players;
create policy "myworld_players_read_all"
  on public.myworld_players for select using (true);

drop policy if exists "myworld_players_upsert_own" on public.myworld_players;
create policy "myworld_players_upsert_own"
  on public.myworld_players for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. Zoom-15 Territories (1.22km x 1.22km at equator)
create table if not exists public.myworld_territories (
  tile_key text primary key, -- format: "15:x:y"
  z integer not null default 15,
  x integer not null,
  y integer not null,
  owner_id uuid references public.onetoria_users(id) on delete set null,
  owner_name text not null default 'AI 수비군',
  is_capital boolean not null default false,
  terrain_type text not null default 'LAND' check (terrain_type in ('LAND', 'COASTAL', 'RIVER', 'LAKE', 'SEA')),
  tier integer not null default 1 check (tier >= 1 and tier <= 5),
  castle_hp integer not null default 1500,
  castle_max_hp integer not null default 1500,
  castle_level integer not null default 1,
  conquered_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists idx_myworld_territories_owner on public.myworld_territories (owner_id);
create index if not exists idx_myworld_territories_xy on public.myworld_territories (z, x, y);

alter table public.myworld_territories enable row level security;

drop policy if exists "myworld_territories_read_all" on public.myworld_territories;
create policy "myworld_territories_read_all"
  on public.myworld_territories for select using (true);

-- 4. Territory Structures (MAX 50 Trees, MAX 4 Mines per territory + Towers, Guards, Shops, Harbors)
create table if not exists public.myworld_structures (
  id uuid primary key default gen_random_uuid(),
  tile_key text not null references public.myworld_territories(tile_key) on delete cascade,
  owner_id uuid not null references public.onetoria_users(id) on delete cascade,
  struct_type text not null check (struct_type in ('TREE', 'MINE', 'HARBOR', 'ARCHER', 'CANNON', 'GUARD', 'SHOP')),
  lat double precision not null,
  lng double precision not null,
  level integer not null default 1,
  hp integer not null default 100,
  max_hp integer not null default 100,
  plant_order bigint, -- populated for TREE from myworld_tree_order_seq
  reserve_max_gp bigint, -- populated for MINE (5,000 ~ 500,000 GP)
  reserve_remain_gp double precision, -- remaining reserve GP for MINE
  miners integer not null default 1 check (miners >= 1 and miners <= 20),
  last_collect_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_myworld_structures_tile on public.myworld_structures (tile_key);
create index if not exists idx_myworld_structures_owner on public.myworld_structures (owner_id);

alter table public.myworld_structures enable row level security;

drop policy if exists "myworld_structures_read_all" on public.myworld_structures;
create policy "myworld_structures_read_all"
  on public.myworld_structures for select using (true);

-- 5. RPC: Conquer Territory (Transfers all existing structures to the new lord, or seeds 5 Trees + 1 Mine for AI territory)
create or replace function public.myworld_conquer_territory(
  p_tile_key text,
  p_x integer,
  p_y integer,
  p_terrain text default 'LAND',
  p_center_lat double precision default 0,
  p_center_lng double precision default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_nick text;
  v_existing record;
  v_owned_count integer;
  v_is_capital boolean := false;
  v_i integer;
  v_angle double precision;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  select coalesce(char_name, '발키리') into v_nick from public.myworld_players where user_id = v_uid;
  if v_nick is null then v_nick := '발키리'; end if;

  select count(*) into v_owned_count from public.myworld_territories where owner_id = v_uid;
  if v_owned_count = 0 then v_is_capital := true; end if;

  select * into v_existing from public.myworld_territories where tile_key = p_tile_key;

  if v_existing.tile_key is null then
    insert into public.myworld_territories (tile_key, z, x, y, owner_id, owner_name, is_capital, terrain_type, tier, castle_hp, castle_max_hp, conquered_at)
    values (p_tile_key, 15, p_x, p_y, v_uid, v_nick, v_is_capital, coalesce(p_terrain, 'LAND'), greatest(1, least(5, 1 + (v_owned_count / 2))), 2000, 2000, now());

    -- Auto-install starter 5 Money Trees + 1 Gold Mine (점령 지급 나무는 구매 시퀀스를 올리지 않아 기존 나무를 성장시키지 않음)
    for v_i in 1..5 loop
      v_angle := (v_i - 1) * (2 * pi() / 5);
      insert into public.myworld_structures (tile_key, owner_id, struct_type, lat, lng, plant_order)
      values (
        p_tile_key, v_uid, 'TREE',
        p_center_lat + cos(v_angle) * 0.0014,
        p_center_lng + sin(v_angle) * 0.0014,
        coalesce((select last_value from public.myworld_tree_order_seq where is_called), 0)
      );
    end loop;

    insert into public.myworld_structures (tile_key, owner_id, struct_type, lat, lng)
    values (p_tile_key, v_uid, 'MINE', p_center_lat - 0.0012, p_center_lng + 0.0012);
  else
    -- Transfer territory AND all resources/structures inside it to the new lord
    update public.myworld_territories
    set owner_id = v_uid,
        owner_name = v_nick,
        is_capital = case when v_is_capital then true else false end,
        castle_hp = castle_max_hp,
        conquered_at = now(),
        updated_at = now()
    where tile_key = p_tile_key;

    update public.myworld_structures
    set owner_id = v_uid
    where tile_key = p_tile_key;
  end if;

  update public.myworld_players
  set total_conquests = total_conquests + 1,
      capital_tile_key = case when capital_tile_key is null then p_tile_key else capital_tile_key end,
      updated_at = now()
  where user_id = v_uid;

  return jsonb_build_object(
    'ok', true,
    'tileKey', p_tile_key,
    'isCapital', v_is_capital,
    'globalTreeCount', (select last_value from public.myworld_tree_order_seq)
  );
end;
$$;

-- 6. RPC: Build Structure with GP & Per-Territory Cap Enforcement (MAX 50 Trees, MAX 4 Mines)
create or replace function public.myworld_build_structure(
  p_tile_key text,
  p_struct_type text,
  p_lat double precision,
  p_lng double precision
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_territory record;
  v_count integer;
  v_cost bigint;
  v_gp bigint;
  v_order bigint := null;
  v_new_id uuid;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  select * into v_territory from public.myworld_territories where tile_key = p_tile_key and owner_id = v_uid;
  if v_territory.tile_key is null then
    return jsonb_build_object('ok', false, 'error', 'NOT_OWNER');
  end if;

  if p_struct_type = 'HARBOR' and v_territory.terrain_type not in ('COASTAL', 'RIVER', 'LAKE') then
    return jsonb_build_object('ok', false, 'error', 'COASTAL_REQUIRED');
  end if;

  select count(*) into v_count from public.myworld_structures where tile_key = p_tile_key and struct_type = p_struct_type;

  if p_struct_type = 'TREE' and v_count >= 50 then
    return jsonb_build_object('ok', false, 'error', 'MAX_TREES_50');
  elsif p_struct_type = 'MINE' and v_count >= 4 then
    return jsonb_build_object('ok', false, 'error', 'MAX_MINES_4');
  elsif p_struct_type = 'HARBOR' and v_count >= 2 then
    return jsonb_build_object('ok', false, 'error', 'MAX_HARBORS_2');
  elsif p_struct_type = 'SHOP' and v_count >= 1 then
    return jsonb_build_object('ok', false, 'error', 'MAX_SHOPS_1');
  end if;

  v_cost := case p_struct_type
    when 'TREE' then 1000
    when 'MINE' then 500
    when 'HARBOR' then 800
    when 'ARCHER' then 300
    when 'CANNON' then 450
    when 'GUARD' then 350
    when 'SHOP' then 1000
    else 0
  end;

  select gp_balance into v_gp from public.economy_accounts where user_id = v_uid for update;
  if coalesce(v_gp, 0) < v_cost then
    return jsonb_build_object('ok', false, 'error', 'INSUFFICIENT_GP', 'required', v_cost, 'balance', coalesce(v_gp, 0));
  end if;

  update public.economy_accounts set gp_balance = gp_balance - v_cost, updated_at = now() where user_id = v_uid;

  if p_struct_type = 'TREE' then
    v_order := nextval('public.myworld_tree_order_seq');
  end if;

  insert into public.myworld_structures (tile_key, owner_id, struct_type, lat, lng, plant_order)
  values (p_tile_key, v_uid, p_struct_type, p_lat, p_lng, v_order)
  returning id into v_new_id;

  return jsonb_build_object(
    'ok', true,
    'id', v_new_id,
    'plantOrder', v_order,
    'gpBalance', v_gp - v_cost,
    'globalTreeCount', (select last_value from public.myworld_tree_order_seq)
  );
end;
$$;
