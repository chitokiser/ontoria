-- ============================================================
-- ONETORIA GPS Worldmap — Always-On Persistent RPG System
-- Permanent character growth, equipment, inventory, Money Trees, Gold Mines, Harbors
-- Direct GP rewards into economy_accounts (with daily anti-abuse cap)
-- Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
-- ============================================================

insert into public.economy_settings (key, value_num, description) values
  ('worldmap_daily_gp_cap', 5000, 'GPS 월드맵 RPG 일일 최대 획득 가능 GP 한도')
on conflict (key) do nothing;

-- 1. Permanent RPG Player State
create table if not exists public.worldmap_players (
  user_id uuid primary key references public.onetoria_users(id) on delete cascade,
  char_name text not null default 'ONETORIA Hero',
  rpg_level integer not null default 1 check (rpg_level >= 1),
  rpg_exp bigint not null default 0 check (rpg_exp >= 0),
  hp integer not null default 1000,
  max_hp integer not null default 1000,
  mp integer not null default 1000,
  max_mp integer not null default 1000,
  base_atk integer not null default 200,
  base_def integer not null default 15,
  gold bigint not null default 500 check (gold >= 0),
  equipped_weapon text not null default 'iron_bow',
  equipped_armor text not null default 'leather_vest',
  owned_gear jsonb not null default '["iron_bow","leather_vest"]'::jsonb,
  inventory jsonb not null default '{"seeds":5,"mines":2,"harbors":1,"heals":10,"stones":30}'::jsonb,
  last_lat double precision,
  last_lng double precision,
  total_kills integer not null default 0,
  total_chests integer not null default 0,
  daily_gp_date date not null default ((now() at time zone 'Asia/Bangkok')::date),
  daily_gp_earned bigint not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.worldmap_players enable row level security;

drop policy if exists "Users read own worldmap player" on public.worldmap_players;
create policy "Users read own worldmap player"
  on public.worldmap_players for select
  using (auth.uid() = user_id);

-- 2. Permanent Worldmap Structures (Money Trees, Gold Mines, Harbors)
create table if not exists public.worldmap_structures (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.onetoria_users(id) on delete cascade,
  struct_type text not null check (struct_type in ('TREE', 'MINE', 'HARBOR')),
  lat double precision not null,
  lng double precision not null,
  level integer not null default 1,
  last_harvest_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_worldmap_structures_user
  on public.worldmap_structures (user_id, created_at desc);

alter table public.worldmap_structures enable row level security;

drop policy if exists "Public read worldmap structures" on public.worldmap_structures;
create policy "Public read worldmap structures"
  on public.worldmap_structures for select
  using (true);

-- 3. RPC: Load (or Initialize) Permanent Worldmap RPG State + OpenMMO Sync + Structures
create or replace function public.worldmap_load_state()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  v_cap bigint;
  v_p record;
  v_gp bigint := 0;
  v_mmo record;
  v_nick text;
begin
  select coalesce(value_num::bigint, 5000) into v_cap
  from public.economy_settings where key = 'worldmap_daily_gp_cap';
  if v_cap is null or v_cap <= 0 then v_cap := 5000; end if;

  if v_uid is null then
    return jsonb_build_object('ok', true, 'authenticated', false, 'dailyGpCap', v_cap);
  end if;

  insert into public.onetoria_users (id, nickname) values (v_uid, 'Player') on conflict (id) do nothing;
  insert into public.economy_accounts (user_id) values (v_uid) on conflict (user_id) do nothing;

  select nickname into v_nick from public.onetoria_users where id = v_uid;

  insert into public.worldmap_players (user_id, char_name)
  values (v_uid, coalesce(v_nick, 'ONETORIA Hero'))
  on conflict (user_id) do nothing;

  -- Reset daily GP counter if new UTC+7 day
  update public.worldmap_players
  set daily_gp_date = v_today, daily_gp_earned = 0
  where user_id = v_uid and daily_gp_date <> v_today;

  select * into v_p from public.worldmap_players where user_id = v_uid;
  select gp_balance into v_gp from public.economy_accounts where user_id = v_uid;

  select * into v_mmo
  from public.openmmo_characters
  where user_id = v_uid
  order by level desc, xp desc
  limit 1;

  return jsonb_build_object(
    'ok', true,
    'authenticated', true,
    'gpBalance', coalesce(v_gp, 0),
    'dailyGpCap', v_cap,
    'player', row_to_json(v_p),
    'openmmo', case when v_mmo.character_id is not null then jsonb_build_object(
      'linked', true,
      'characterName', v_mmo.character_name,
      'level', v_mmo.level,
      'gold', v_mmo.gold,
      'atkBonus', (v_mmo.level - 1) * 15,
      'hpBonus', (v_mmo.level - 1) * 80
    ) else jsonb_build_object('linked', false) end,
    'structures', (
      select coalesce(jsonb_agg(row_to_json(s)), '[]'::jsonb)
      from (
        select id, user_id, struct_type, lat, lng, level, last_harvest_at, created_at
        from public.worldmap_structures
        where user_id = v_uid
        order by created_at desc
        limit 40
      ) s
    )
  );
end;
$$;

grant execute on function public.worldmap_load_state() to anon, authenticated;

-- 4. RPC: Save Permanent Worldmap RPG State
create or replace function public.worldmap_save_state(p_state jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  update public.worldmap_players
  set char_name       = coalesce(nullif(trim(p_state->>'char_name'), ''), char_name),
      rpg_level       = greatest(1, least(999, coalesce((p_state->>'rpg_level')::integer, rpg_level))),
      rpg_exp         = greatest(0, coalesce((p_state->>'rpg_exp')::bigint, rpg_exp)),
      hp              = greatest(0, coalesce((p_state->>'hp')::integer, hp)),
      max_hp          = greatest(100, coalesce((p_state->>'max_hp')::integer, max_hp)),
      mp              = greatest(0, coalesce((p_state->>'mp')::integer, mp)),
      max_mp          = greatest(100, coalesce((p_state->>'max_mp')::integer, max_mp)),
      base_atk        = greatest(50, coalesce((p_state->>'base_atk')::integer, base_atk)),
      base_def        = greatest(0, coalesce((p_state->>'base_def')::integer, base_def)),
      gold            = greatest(0, coalesce((p_state->>'gold')::bigint, gold)),
      equipped_weapon = coalesce(nullif(p_state->>'equipped_weapon', ''), equipped_weapon),
      equipped_armor  = coalesce(nullif(p_state->>'equipped_armor', ''), equipped_armor),
      owned_gear      = coalesce(p_state->'owned_gear', owned_gear),
      inventory       = coalesce(p_state->'inventory', inventory),
      last_lat        = coalesce((p_state->>'last_lat')::double precision, last_lat),
      last_lng        = coalesce((p_state->>'last_lng')::double precision, last_lng),
      total_kills     = greatest(total_kills, coalesce((p_state->>'total_kills')::integer, total_kills)),
      total_chests    = greatest(total_chests, coalesce((p_state->>'total_chests')::integer, total_chests)),
      updated_at      = now()
  where user_id = v_uid;

  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.worldmap_save_state(jsonb) to authenticated;

-- 5. RPC: Claim Always-On RPG GP Reward (Monsters, Chests, Harvests — with daily cap)
create or replace function public.worldmap_claim_gp(
  p_source text,
  p_gp integer,
  p_memo text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  v_cap bigint;
  v_earned_today bigint;
  v_grant bigint;
  v_new_gp bigint;
  v_level integer := 1;
  v_exp numeric(24,4);
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  if p_gp is null or p_gp <= 0 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_AMOUNT');
  end if;

  select coalesce(value_num::bigint, 5000) into v_cap
  from public.economy_settings where key = 'worldmap_daily_gp_cap';
  if v_cap is null or v_cap <= 0 then v_cap := 5000; end if;

  insert into public.worldmap_players (user_id) values (v_uid) on conflict (user_id) do nothing;
  insert into public.economy_accounts (user_id) values (v_uid) on conflict (user_id) do nothing;

  select case when daily_gp_date = v_today then daily_gp_earned else 0 end
  into v_earned_today
  from public.worldmap_players
  where user_id = v_uid
  for update;

  -- Single claim max 300 GP, daily total max v_cap
  v_grant := least(300, p_gp::bigint, greatest(0, v_cap - v_earned_today));
  if v_grant <= 0 then
    select gp_balance into v_new_gp from public.economy_accounts where user_id = v_uid;
    return jsonb_build_object('ok', true, 'gpGranted', 0, 'dailyCapReached', true, 'gpBalance', v_new_gp, 'dailyGpEarned', v_earned_today, 'dailyGpCap', v_cap);
  end if;

  update public.worldmap_players
  set daily_gp_date = v_today,
      daily_gp_earned = v_earned_today + v_grant,
      updated_at = now()
  where user_id = v_uid;

  update public.economy_accounts
  set gp_balance = gp_balance + v_grant,
      gp_total_earned = gp_total_earned + v_grant,
      updated_at = now()
  where user_id = v_uid
  returning gp_balance into v_new_gp;

  insert into public.economy_transactions (user_id, asset, tx_type, amount, counterparty, reference_id, memo)
  values (v_uid, 'GP', 'WORLDMAP_RPG_REWARD', v_grant, 'WORLDMAP', coalesce(p_source, 'HUNT'), coalesce(nullif(trim(p_memo), ''), 'GPS 월드맵 RPG 보상'));

  select coalesce(level, 1) into v_level from public.onetoria_users where id = v_uid;
  v_exp := round((v_grant::numeric * v_level::numeric) / 2000.0, 4);
  if v_exp > 0 then
    perform public.add_onetoria_exp(v_uid, v_exp, 'WORLDMAP_RPG', coalesce(p_source, 'HUNT'));
  end if;

  return jsonb_build_object(
    'ok', true,
    'gpGranted', v_grant,
    'expGranted', v_exp,
    'gpBalance', v_new_gp,
    'dailyGpEarned', v_earned_today + v_grant,
    'dailyGpCap', v_cap
  );
end;
$$;

grant execute on function public.worldmap_claim_gp(text, integer, text) to authenticated;

-- 6. RPC: Place Permanent Structure (TREE / MINE / HARBOR)
create or replace function public.worldmap_place_structure(
  p_type text,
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
  v_cnt integer;
  v_row record;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  if upper(p_type) not in ('TREE', 'MINE', 'HARBOR') then
    return jsonb_build_object('ok', false, 'error', 'INVALID_TYPE');
  end if;

  select count(*)::integer into v_cnt from public.worldmap_structures where user_id = v_uid;
  if v_cnt >= 30 then
    return jsonb_build_object('ok', false, 'error', '최대 30개까지 설치할 수 있습니다.');
  end if;

  insert into public.worldmap_structures (user_id, struct_type, lat, lng)
  values (v_uid, upper(p_type), p_lat, p_lng)
  returning * into v_row;

  return jsonb_build_object('ok', true, 'structure', row_to_json(v_row));
end;
$$;

grant execute on function public.worldmap_place_structure(text, double precision, double precision) to authenticated;

-- 7. RPC: Harvest Permanent Structure (Cooldown-based Gold + GP)
create or replace function public.worldmap_harvest_structure(p_struct_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_s record;
  v_elapsed_sec numeric;
  v_gold integer;
  v_gp integer;
  v_claim jsonb;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  select * into v_s from public.worldmap_structures
  where id = p_struct_id and user_id = v_uid
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'NOT_FOUND');
  end if;

  v_elapsed_sec := extract(epoch from (now() - v_s.last_harvest_at));
  if v_elapsed_sec < 15 then
    return jsonb_build_object('ok', false, 'error', 'COOLDOWN', 'waitSec', ceil(15 - v_elapsed_sec));
  end if;

  v_gold := case v_s.struct_type
    when 'TREE' then 180
    when 'MINE' then 260
    else 350
  end;
  v_gp := case v_s.struct_type
    when 'TREE' then 20
    when 'MINE' then 30
    else 45
  end;

  update public.worldmap_structures
  set last_harvest_at = now()
  where id = p_struct_id;

  update public.worldmap_players
  set gold = gold + v_gold, updated_at = now()
  where user_id = v_uid;

  v_claim := public.worldmap_claim_gp('HARVEST_' || v_s.struct_type, v_gp, 'GPS 월드맵 ' || v_s.struct_type || ' 수확');

  return jsonb_build_object(
    'ok', true,
    'structType', v_s.struct_type,
    'goldEarned', v_gold,
    'gpGranted', coalesce((v_claim->>'gpGranted')::integer, 0),
    'gpBalance', coalesce((v_claim->>'gpBalance')::bigint, 0)
  );
end;
$$;

grant execute on function public.worldmap_harvest_structure(uuid) to authenticated;
