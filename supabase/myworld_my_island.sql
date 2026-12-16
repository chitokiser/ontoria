-- ============================================================
-- 🏝️ 마이 아일랜드 · 해상 개인 영지 (v0.524)
--  * 범선을 타고 바다 한가운데서 건설 (💎 마정석 10,000개, 계정당 1개)
--  * 기본 '나만 보기', 방문 허용을 켜면 같은 길드원 지도에만 보임
--  * 휴식 모드: 1시간당 스탯 포인트 +1 (서버 시각 기준, 접속 안 해도 누적)
--      하루(UTC+7) 최대 8포인트 · 평생 최대 100포인트
--      쉰 시간(하루 상한 내) 1시간마다 '바다의 축복'(필드 경험치·드랍 2배) 20분 충전, 최대 3시간
--  * 시설 (생산은 최대 12시간분까지 창고에 쌓이면 정지 → 직접 수확해야 회수)
--      풍력발전소: 200,000골드 · 시간당 1,500골드 (최대 18,000)
--      바다목장  : 300,000골드 · 시간당 해산물 2상자 (최대 24상자) → 범선으로 실어 무역항에 판매
-- ============================================================

create table if not exists public.myworld_islands (
  user_id uuid primary key,
  lat double precision not null,
  lng double precision not null,
  visit_open boolean not null default false,
  windmill_built boolean not null default false,
  windmill_at timestamptz,
  ranch_built boolean not null default false,
  ranch_at timestamptz,
  resting_since timestamptz,
  rest_day date,
  rest_today int not null default 0,
  rest_total int not null default 0,
  blessing_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.myworld_islands enable row level security;
drop policy if exists myworld_islands_own on public.myworld_islands;
create policy myworld_islands_own on public.myworld_islands for select using (auth.uid() = user_id);

-- 내부: 섬 상태 JSON (창고 적재량·휴식 진행 계산 포함)
create or replace function public.myworld_island_json(i public.myworld_islands)
returns jsonb language sql stable as $$
  select jsonb_build_object(
    'lat', i.lat, 'lng', i.lng, 'visitOpen', i.visit_open,
    'windmill', i.windmill_built, 'ranch', i.ranch_built,
    'windmillGold', case when i.windmill_built then floor(least(12.0, extract(epoch from now() - i.windmill_at) / 3600.0) * 1500)::bigint else 0 end,
    'windmillFull', i.windmill_built and now() - i.windmill_at >= interval '12 hours',
    'ranchCrates', case when i.ranch_built then floor(least(12.0, extract(epoch from now() - i.ranch_at) / 3600.0) * 2)::int else 0 end,
    'ranchFull', i.ranch_built and now() - i.ranch_at >= interval '12 hours',
    'restingSince', case when i.resting_since is null then null else floor(extract(epoch from i.resting_since) * 1000)::bigint end,
    'restToday', case when i.rest_day = (now() + interval '7 hours')::date then i.rest_today else 0 end,
    'restTotal', i.rest_total,
    'blessingUntil', case when i.blessing_until is null then 0 else floor(extract(epoch from i.blessing_until) * 1000)::bigint end,
    'serverNow', floor(extract(epoch from now()) * 1000)::bigint,
    'caps', jsonb_build_object('restDaily', 8, 'restTotal', 100, 'windmillPerHour', 1500, 'ranchPerHour', 2, 'storeHours', 12,
                               'windmillCost', 200000, 'ranchCost', 300000, 'buildStones', 10000)
  );
$$;

create or replace function public.myworld_island_state()
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare v_uid uuid := auth.uid(); i public.myworld_islands%rowtype;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  select * into i from public.myworld_islands where user_id = v_uid;
  if not found then return jsonb_build_object('ok', true, 'has', false, 'serverNow', floor(extract(epoch from now()) * 1000)::bigint); end if;
  return jsonb_build_object('ok', true, 'has', true, 'island', public.myworld_island_json(i));
end; $$;

-- 건설: 💎 10,000 (서버에서 원자적으로 차감 + 원장 기록)
create or replace function public.myworld_island_build(p_lat double precision, p_lng double precision)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare
  v_uid uuid := auth.uid(); v_cons jsonb; v_txt text; v_bal bigint; v_after bigint; i public.myworld_islands%rowtype;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  if p_lat is null or p_lng is null or abs(p_lat) > 80 or abs(p_lng) > 180 then return jsonb_build_object('ok', false, 'error', 'INVALID_REQUEST'); end if;
  if exists (select 1 from public.myworld_islands where user_id = v_uid) then return jsonb_build_object('ok', false, 'error', 'ISLAND_EXISTS'); end if;
  select consumables into v_cons from public.myworld_players where user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'PROFILE_MISSING'); end if;
  v_txt := coalesce(v_cons ->> 'magicStone', '0');
  if v_txt !~ '^[0-9]+$' then return jsonb_build_object('ok', false, 'error', 'INVALID_BALANCE'); end if;
  v_bal := least(v_txt::numeric, 9007199254740991)::bigint;
  if v_bal < 10000 then return jsonb_build_object('ok', false, 'error', 'INSUFFICIENT_STONES', 'stoneBalance', v_bal); end if;
  v_after := v_bal - 10000;
  perform set_config('onetoria.magic_stone_write', 'authorized', true);
  update public.myworld_players
     set consumables = jsonb_set(coalesce(consumables, '{}'::jsonb), '{magicStone}', to_jsonb(v_after), true), updated_at = now()
   where user_id = v_uid;
  insert into public.myworld_magic_stone_ledger (user_id, request_id, reason, delta, balance_before, balance_after)
  values (v_uid, gen_random_uuid(), 'island_build', -10000, v_bal, v_after);
  insert into public.myworld_islands (user_id, lat, lng) values (v_uid, p_lat, p_lng) returning * into i;
  return jsonb_build_object('ok', true, 'stoneBalance', v_after, 'island', public.myworld_island_json(i));
end; $$;

create or replace function public.myworld_island_set_visit(p_open boolean)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare v_uid uuid := auth.uid(); i public.myworld_islands%rowtype;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  update public.myworld_islands set visit_open = coalesce(p_open, false), updated_at = now() where user_id = v_uid returning * into i;
  if not found then return jsonb_build_object('ok', false, 'error', 'NO_ISLAND'); end if;
  return jsonb_build_object('ok', true, 'island', public.myworld_island_json(i));
end; $$;

-- 휴식 시작 (집에 들어감)
create or replace function public.myworld_island_rest_start()
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare v_uid uuid := auth.uid(); i public.myworld_islands%rowtype;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  update public.myworld_islands set resting_since = coalesce(resting_since, now()), updated_at = now() where user_id = v_uid returning * into i;
  if not found then return jsonb_build_object('ok', false, 'error', 'NO_ISLAND'); end if;
  return jsonb_build_object('ok', true, 'island', public.myworld_island_json(i));
end; $$;

-- 휴식 종료 → 스탯 포인트·바다의 축복 정산
create or replace function public.myworld_island_rest_end()
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare
  v_uid uuid := auth.uid(); i public.myworld_islands%rowtype;
  v_today date := (now() + interval '7 hours')::date;
  v_hours int; v_day_used int; v_eff int; v_stat int; v_bless_min int; v_base timestamptz; v_until timestamptz;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  select * into i from public.myworld_islands where user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'NO_ISLAND'); end if;
  if i.resting_since is null then return jsonb_build_object('ok', false, 'error', 'NOT_RESTING'); end if;
  v_hours := floor(extract(epoch from now() - i.resting_since) / 3600.0)::int;
  v_day_used := case when i.rest_day = v_today then i.rest_today else 0 end;
  v_eff := greatest(0, least(v_hours, 8 - v_day_used));                 -- 하루 상한 8
  v_stat := greatest(0, least(v_eff, 100 - i.rest_total));               -- 평생 상한 100
  v_bless_min := v_eff * 20;
  v_base := greatest(now(), coalesce(i.blessing_until, now()));
  v_until := case when v_bless_min > 0 then least(now() + interval '3 hours', v_base + make_interval(mins => v_bless_min)) else i.blessing_until end;
  update public.myworld_islands
     set resting_since = null, rest_day = v_today, rest_today = v_day_used + v_eff, rest_total = rest_total + v_stat,
         blessing_until = v_until, updated_at = now()
   where user_id = v_uid returning * into i;
  if v_stat > 0 then
    update public.myworld_players set stat_points = coalesce(stat_points, 0) + v_stat, updated_at = now() where user_id = v_uid;
  end if;
  return jsonb_build_object('ok', true, 'hours', v_hours, 'counted', v_eff, 'statGain', v_stat, 'blessMin', v_bless_min,
    'island', public.myworld_island_json(i));
end; $$;

-- 시설 건설 (서버 골드 차감)
create or replace function public.myworld_island_build_facility(p_kind text)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare v_uid uuid := auth.uid(); i public.myworld_islands%rowtype; v_gold bigint; v_cost bigint;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  if p_kind not in ('windmill', 'ranch') then return jsonb_build_object('ok', false, 'error', 'INVALID_REQUEST'); end if;
  select * into i from public.myworld_islands where user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'NO_ISLAND'); end if;
  if (p_kind = 'windmill' and i.windmill_built) or (p_kind = 'ranch' and i.ranch_built) then
    return jsonb_build_object('ok', false, 'error', 'ALREADY_BUILT');
  end if;
  v_cost := case p_kind when 'windmill' then 200000 else 300000 end;
  select gold_balance into v_gold from public.myworld_players where user_id = v_uid for update;
  if coalesce(v_gold, 0) < v_cost then return jsonb_build_object('ok', false, 'error', 'NOT_ENOUGH_GOLD', 'need', v_cost, 'goldBalance', coalesce(v_gold, 0)); end if;
  update public.myworld_players set gold_balance = v_gold - v_cost, updated_at = now() where user_id = v_uid;
  if p_kind = 'windmill' then
    update public.myworld_islands set windmill_built = true, windmill_at = now(), updated_at = now() where user_id = v_uid returning * into i;
  else
    update public.myworld_islands set ranch_built = true, ranch_at = now(), updated_at = now() where user_id = v_uid returning * into i;
  end if;
  return jsonb_build_object('ok', true, 'goldBalance', v_gold - v_cost, 'island', public.myworld_island_json(i));
end; $$;

-- 풍력발전소 수확 → 골드 (서버 gold_balance 직접 증가)
create or replace function public.myworld_island_harvest_windmill()
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare v_uid uuid := auth.uid(); i public.myworld_islands%rowtype; v_gain bigint; v_gold bigint;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  select * into i from public.myworld_islands where user_id = v_uid for update;
  if not found or not i.windmill_built then return jsonb_build_object('ok', false, 'error', 'NO_FACILITY'); end if;
  v_gain := floor(least(12.0, extract(epoch from now() - i.windmill_at) / 3600.0) * 1500)::bigint;
  if v_gain < 1 then return jsonb_build_object('ok', false, 'error', 'NOTHING_TO_HARVEST'); end if;
  update public.myworld_players set gold_balance = coalesce(gold_balance, 0) + v_gain, updated_at = now() where user_id = v_uid returning gold_balance into v_gold;
  update public.myworld_islands set windmill_at = now(), updated_at = now() where user_id = v_uid returning * into i;
  return jsonb_build_object('ok', true, 'gain', v_gain, 'goldBalance', v_gold, 'island', public.myworld_island_json(i));
end; $$;

-- 바다목장 해산물 선적 (범선 빈 적재 공간만큼, 남은 상자는 목장에 보관)
create or replace function public.myworld_island_ranch_load(p_space int)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare v_uid uuid := auth.uid(); i public.myworld_islands%rowtype; v_have numeric; v_take int;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  select * into i from public.myworld_islands where user_id = v_uid for update;
  if not found or not i.ranch_built then return jsonb_build_object('ok', false, 'error', 'NO_FACILITY'); end if;
  v_have := least(12.0, extract(epoch from now() - i.ranch_at) / 3600.0) * 2;   -- 상자(소수 포함)
  v_take := least(floor(v_have)::int, greatest(0, least(coalesce(p_space, 0), 200)));
  if v_take < 1 then
    return jsonb_build_object('ok', false, 'error', case when floor(v_have) < 1 then 'NOTHING_TO_HARVEST' else 'CARGO_FULL' end);
  end if;
  -- 남은 상자는 유지: 생산 시작 시각을 남은 양만큼 되돌림
  update public.myworld_islands
     set ranch_at = now() - make_interval(secs => ((v_have - v_take) / 2.0) * 3600), updated_at = now()
   where user_id = v_uid returning * into i;
  return jsonb_build_object('ok', true, 'crates', v_take, 'island', public.myworld_island_json(i));
end; $$;

-- 같은 길드원 중 방문 허용한 섬 목록
create or replace function public.myworld_island_guild_list()
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare v_uid uuid := auth.uid(); v_out jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  select coalesce(jsonb_agg(jsonb_build_object('userId', s.user_id, 'lat', s.lat, 'lng', s.lng, 'owner', coalesce(p.char_name, '길드원'),
           'windmill', s.windmill_built, 'ranch', s.ranch_built)), '[]'::jsonb)
    into v_out
    from public.myworld_islands s
    join public.myworld_guild_members gm on gm.user_id = s.user_id and gm.is_active
    join public.myworld_guild_members me on me.guild_id = gm.guild_id and me.user_id = v_uid and me.is_active
    left join public.myworld_players p on p.user_id = s.user_id
   where s.visit_open and s.user_id <> v_uid;
  return jsonb_build_object('ok', true, 'islands', v_out);
end; $$;

revoke all on function public.myworld_island_json(public.myworld_islands) from public, anon, authenticated;
do $$ declare f text; begin
  foreach f in array array['myworld_island_state()', 'myworld_island_build(double precision, double precision)', 'myworld_island_set_visit(boolean)',
    'myworld_island_rest_start()', 'myworld_island_rest_end()', 'myworld_island_build_facility(text)', 'myworld_island_harvest_windmill()',
    'myworld_island_ranch_load(int)', 'myworld_island_guild_list()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
