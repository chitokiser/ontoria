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


-- ============================================================
-- v2.0.9 ~ v2.3.4 Schema & RPC Extensions (Idempotent Sync)
-- ============================================================

alter table public.myworld_players
  add column if not exists flag_preset text default '🚩',
  add column if not exists flag_image text,
  add column if not exists is_mounted boolean not null default false;

alter table public.myworld_territories
  add column if not exists castle_level int not null default 1,
  add column if not exists owner_flag_preset text default '🚩',
  add column if not exists owner_flag_image text;

alter table public.myworld_structures
  add column if not exists reserve_max_gp numeric(14,2),
  add column if not exists reserve_remain_gp numeric(14,2),
  add column if not exists miners int not null default 1,
  add column if not exists is_deleted boolean not null default false;

create table if not exists public.myworld_alerts (
  id bigserial primary key,
  user_id uuid not null,
  alert_type text not null,
  tile_key text not null,
  attacker_name text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.myworld_alerts enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'myworld_alerts' and policyname = 'myworld_alerts_own_read'
  ) then
    create policy myworld_alerts_own_read on public.myworld_alerts for select using (auth.uid() = user_id);
  end if;
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'myworld_alerts' and policyname = 'myworld_alerts_own_update'
  ) then
    create policy myworld_alerts_own_update on public.myworld_alerts for update using (auth.uid() = user_id);
  end if;
end $$;

-- Realtime publication sync (myworld_players, myworld_structures, myworld_alerts, myworld_territories)
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'myworld_players') then
    alter publication supabase_realtime add table public.myworld_players;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'myworld_structures') then
    alter publication supabase_realtime add table public.myworld_structures;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'myworld_alerts') then
    alter publication supabase_realtime add table public.myworld_alerts;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'myworld_territories') then
    alter publication supabase_realtime add table public.myworld_territories;
  end if;
end $$;

-- 60s Batch GP Flush RPC
create or replace function public.myworld_flush_gp_delta(p_delta numeric)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_uid uuid := auth.uid();
  v_clamped numeric := greatest(-5000, least(5000, coalesce(p_delta, 0)));
  v_new_bal numeric;
begin
  if v_uid is null or v_clamped = 0 then
    return jsonb_build_object('ok', false);
  end if;
  update public.economy_accounts
  set gp_balance = greatest(0, gp_balance + v_clamped), updated_at = now()
  where user_id = v_uid
  returning gp_balance into v_new_bal;
  return jsonb_build_object('ok', true, 'gp_balance', v_new_bal);
end;
$$;

-- Live Multiplayer Presence Sync RPC
create or replace function public.myworld_update_presence(
  p_lat double precision,
  p_lng double precision,
  p_hp int default null,
  p_max_hp int default null,
  p_level int default null,
  p_char_name text default null,
  p_is_mounted boolean default false,
  p_force_hp boolean default false
) returns jsonb
language plpgsql
security definer
as $$
declare
  v_uid uuid := auth.uid();
  v_cur_hp int;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false);
  end if;
  select hp into v_cur_hp from public.myworld_players where user_id = v_uid;
  update public.myworld_players
  set last_lat = p_lat,
      last_lng = p_lng,
      max_hp = coalesce(p_max_hp, max_hp),
      level = coalesce(p_level, level),
      char_name = coalesce(nullif(trim(p_char_name), ''), char_name),
      is_mounted = coalesce(p_is_mounted, false),
      hp = case
        when coalesce(p_force_hp, false) then coalesce(p_hp, hp)
        when v_cur_hp is not null and v_cur_hp > 0 and p_hp is not null and v_cur_hp < p_hp - 5 then v_cur_hp
        else coalesce(p_hp, hp)
      end,
      updated_at = now()
  where user_id = v_uid
  returning hp into v_cur_hp;
  return jsonb_build_object('ok', true, 'hp', v_cur_hp);
end;
$$;

-- Real-time Server-Validated PvP Attack RPC
create or replace function public.myworld_pvp_attack(
  p_target_user_id uuid,
  p_damage int,
  p_attacker_name text default '적 영주',
  p_attacker_lat double precision default null,
  p_attacker_lng double precision default null
) returns jsonb
language plpgsql
security definer
as $$
declare
  v_uid uuid := auth.uid();
  v_hp int;
  v_max_hp int;
  v_tlat double precision;
  v_tlng double precision;
  v_dist_m double precision := 0;
  v_dmg int := greatest(1, least(coalesce(p_damage, 100), 5000));
  v_new_hp int;
begin
  if v_uid is null or p_target_user_id is null or p_target_user_id = v_uid then
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;

  if p_attacker_lat is not null and p_attacker_lng is not null then
    update public.myworld_players
    set last_lat = p_attacker_lat, last_lng = p_attacker_lng, updated_at = now()
    where user_id = v_uid;
  end if;

  select hp, max_hp, last_lat, last_lng
    into v_hp, v_max_hp, v_tlat, v_tlng
  from public.myworld_players
  where user_id = p_target_user_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  if p_attacker_lat is not null and p_attacker_lng is not null and v_tlat is not null and v_tlng is not null then
    v_dist_m := 6371000.0 * 2.0 * asin(sqrt(
      power(sin(radians(v_tlat - p_attacker_lat) / 2.0), 2) +
      cos(radians(p_attacker_lat)) * cos(radians(v_tlat)) *
      power(sin(radians(v_tlng - p_attacker_lng) / 2.0), 2)
    ));
    if v_dist_m > 130.0 then
      return jsonb_build_object('ok', false, 'reason', 'too_far', 'distanceM', round(v_dist_m));
    end if;
  end if;

  v_new_hp := greatest(0, coalesce(v_hp, 1000) - v_dmg);
  update public.myworld_players
  set hp = v_new_hp, updated_at = now()
  where user_id = p_target_user_id;

  return jsonb_build_object(
    'ok', true,
    'targetHp', v_new_hp,
    'maxHp', coalesce(v_max_hp, 1000),
    'killed', (v_new_hp <= 0)
  );
end;
$$;
