-- ============================================================
-- ONETORIA My World Admin: Assign Capital Lord & Open Capital Facilities
--  1) myworld_admin_list_lords(p_search, p_limit)
--  2) myworld_admin_assign_capital(p_target_user_id, p_tile_key, p_city_name, p_terrain_type)
--  3) myworld_admin_open_capital_facility(p_target_user_id, p_facility_type, p_tile_key, p_lat, p_lng, p_name)
-- ============================================================

-- Helper: admin check (is_admin = true OR daguri75@gmail.com)
create or replace function public.myworld_is_caller_admin()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_flag boolean := false;
begin
  if v_uid is null then
    return false;
  end if;
  select lower(email) into v_email from auth.users where id = v_uid;
  if v_email = 'daguri75@gmail.com' then
    return true;
  end if;
  select coalesce(is_admin, false) into v_flag from public.onetoria_users where id = v_uid;
  return coalesce(v_flag, false);
end;
$$;

-- 1. List users with their My World capital & facility status (Admin only)
create or replace function public.myworld_admin_list_lords(
  p_search text default '',
  p_limit integer default 100
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_q text := '%' || lower(trim(coalesce(p_search, ''))) || '%';
  v_lim integer := greatest(1, least(300, coalesce(p_limit, 100)));
  v_rows jsonb;
begin
  if not public.myworld_is_caller_admin() then
    return jsonb_build_object('ok', false, 'error', 'ADMIN_ONLY');
  end if;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) into v_rows
  from (
    select
      u.id as user_id,
      u.email,
      coalesce(nullif(trim(mp.char_name), ''), u.nickname, split_part(u.email, '@', 1)) as display_name,
      u.nickname,
      mp.char_name,
      u.level as web_level,
      cap.tile_key as capital_tile_key,
      cap.city_name as capital_city_name,
      (select count(*)::int from public.myworld_territories mt where mt.owner_id = u.id) as territory_count,
      exists (
        select 1 from public.myworld_relay_stadiums rs
        where rs.active = true and (rs.tile_key = cap.tile_key or rs.owner_id = u.id)
      ) as has_stadium,
      exists (
        select 1 from public.myworld_nightclubs nc
        where nc.tile_key = cap.tile_key
      ) as has_nightclub,
      exists (
        select 1 from public.myworld_structures ms
        where ms.tile_key = cap.tile_key and ms.struct_type = 'CATHEDRAL' and ms.is_deleted = false
      ) as has_cathedral
    from public.onetoria_users u
    left join public.myworld_players mp on mp.user_id = u.id
    left join lateral (
      select tile_key, city_name
      from public.myworld_territories mt
      where mt.owner_id = u.id and mt.is_capital = true
      order by mt.updated_at desc
      limit 1
    ) cap on true
    where (
      v_q = '%%'
      or lower(coalesce(u.email, '')) like v_q
      or lower(coalesce(u.nickname, '')) like v_q
      or lower(coalesce(mp.char_name, '')) like v_q
      or lower(coalesce(cap.tile_key, '')) like v_q
      or lower(coalesce(cap.city_name, '')) like v_q
    )
    order by (cap.tile_key is not null) desc, u.created_at desc
    limit v_lim
  ) t;

  return jsonb_build_object('ok', true, 'lords', v_rows);
end;
$$;

-- 2. Assign a specific territory as a user's Capital (영주 / 수도 영지 자격 부여)
create or replace function public.myworld_admin_assign_capital(
  p_target_user_id uuid,
  p_tile_key text,
  p_city_name text default null,
  p_terrain_type text default 'LAND'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_parts text[];
  v_z integer;
  v_x integer;
  v_y integer;
  v_owner_name text;
  v_terrain text;
  v_city text;
begin
  if not public.myworld_is_caller_admin() then
    return jsonb_build_object('ok', false, 'error', 'ADMIN_ONLY');
  end if;

  if p_target_user_id is null or p_tile_key is null or trim(p_tile_key) = '' then
    return jsonb_build_object('ok', false, 'error', 'INVALID_PARAMS');
  end if;

  v_parts := string_to_array(trim(p_tile_key), ':');
  if array_length(v_parts, 1) <> 3 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_TILE_KEY_FORMAT (예: 15:27920:12695)');
  end if;

  v_z := v_parts[1]::integer;
  v_x := v_parts[2]::integer;
  v_y := v_parts[3]::integer;

  select coalesce(nullif(trim(mp.char_name), ''), nullif(trim(u.nickname), ''), split_part(u.email, '@', 1), '영주')
  into v_owner_name
  from public.onetoria_users u
  left join public.myworld_players mp on mp.user_id = u.id
  where u.id = p_target_user_id;

  if v_owner_name is null then
    return jsonb_build_object('ok', false, 'error', 'USER_NOT_FOUND');
  end if;

  v_terrain := upper(coalesce(nullif(trim(p_terrain_type), ''), 'LAND'));
  if v_terrain not in ('LAND', 'COASTAL', 'RIVER', 'LAKE', 'SEA') then
    v_terrain := 'LAND';
  end if;

  v_city := nullif(trim(coalesce(p_city_name, '')), '');

  -- 기존 수도가 있으면 일반 영지로 전환 (1인 1수도 유지)
  update public.myworld_territories
  set is_capital = false,
      updated_at = now()
  where owner_id = p_target_user_id
    and is_capital = true
    and tile_key <> trim(p_tile_key);

  -- 해당 영지를 대상 유저의 수도 영지로 부여 (없으면 신규 생성)
  insert into public.myworld_territories (
    tile_key, z, x, y,
    owner_id, owner_name, is_capital,
    terrain_type, tier, castle_hp, castle_max_hp, castle_level,
    conquered_at, updated_at, flag_preset, city_name
  ) values (
    trim(p_tile_key), v_z, v_x, v_y,
    p_target_user_id, v_owner_name, true,
    v_terrain, 1, 120000, 120000, 1,
    now(), now(), '👑', coalesce(v_city, v_owner_name || ' 수도')
  )
  on conflict (tile_key) do update set
    owner_id = excluded.owner_id,
    owner_name = excluded.owner_name,
    is_capital = true,
    castle_hp = greatest(public.myworld_territories.castle_hp, 120000),
    castle_max_hp = greatest(public.myworld_territories.castle_max_hp, 120000),
    castle_level = greatest(coalesce(public.myworld_territories.castle_level, 1), 1),
    flag_preset = coalesce(public.myworld_territories.flag_preset, '👑'),
    city_name = coalesce(v_city, public.myworld_territories.city_name, v_owner_name || ' 수도'),
    conquered_at = now(),
    updated_at = now();

  insert into public.audit_logs (actor_id, action, target_id, details)
  values (
    auth.uid(),
    'MYWORLD_ADMIN_ASSIGN_CAPITAL',
    trim(p_tile_key),
    jsonb_build_object('target_user_id', p_target_user_id, 'owner_name', v_owner_name, 'city_name', v_city)
  );

  return jsonb_build_object(
    'ok', true,
    'tile_key', trim(p_tile_key),
    'owner_id', p_target_user_id,
    'owner_name', v_owner_name,
    'is_capital', true
  );
end;
$$;

-- 3. Open Stadium / Nightclub / Cathedral on a user's capital (유저 수도에 경기장·나이트클럽·성당 개설)
create or replace function public.myworld_admin_open_capital_facility(
  p_target_user_id uuid,
  p_facility_type text,
  p_tile_key text default null,
  p_lat double precision default null,
  p_lng double precision default null,
  p_name text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_type text := upper(trim(coalesce(p_facility_type, '')));
  v_tk text;
  v_owner_name text;
  v_parts text[];
  v_z integer;
  v_x integer;
  v_y integer;
  v_n double precision;
  v_a double precision;
  v_clat double precision;
  v_clng double precision;
  v_lat double precision;
  v_lng double precision;
  v_label text;
  v_existing_id uuid;
begin
  if not public.myworld_is_caller_admin() then
    return jsonb_build_object('ok', false, 'error', 'ADMIN_ONLY');
  end if;

  if v_type not in ('STADIUM', 'NIGHTCLUB', 'CATHEDRAL') then
    return jsonb_build_object('ok', false, 'error', 'INVALID_FACILITY_TYPE (STADIUM | NIGHTCLUB | CATHEDRAL)');
  end if;

  -- 대상 영지(수도) 확인
  if p_tile_key is not null and trim(p_tile_key) <> '' then
    select tile_key, owner_name into v_tk, v_owner_name
    from public.myworld_territories
    where tile_key = trim(p_tile_key)
      and (p_target_user_id is null or owner_id = p_target_user_id);
  end if;

  if v_tk is null and p_target_user_id is not null then
    select tile_key, owner_name into v_tk, v_owner_name
    from public.myworld_territories
    where owner_id = p_target_user_id and is_capital = true
    order by updated_at desc
    limit 1;
  end if;

  if v_tk is null then
    return jsonb_build_object('ok', false, 'error', 'CAPITAL_NOT_FOUND (먼저 해당 유저에게 수도 영지를 부여해 주세요)');
  end if;

  if p_target_user_id is null then
    select owner_id, owner_name into p_target_user_id, v_owner_name
    from public.myworld_territories
    where tile_key = v_tk;
  end if;

  if p_target_user_id is null then
    return jsonb_build_object('ok', false, 'error', 'TERRITORY_HAS_NO_LORD');
  end if;

  v_owner_name := coalesce(nullif(trim(v_owner_name), ''), '영주');

  -- 타일 중심 좌표 계산 (Web Mercator)
  v_parts := string_to_array(v_tk, ':');
  v_z := v_parts[1]::integer;
  v_x := v_parts[2]::integer;
  v_y := v_parts[3]::integer;
  v_n := power(2::double precision, v_z);
  v_clng := ((v_x + 0.5) / v_n) * 360.0 - 180.0;
  v_a := pi() * (1.0 - 2.0 * (v_y + 0.5) / v_n);
  v_clat := degrees(atan((exp(v_a) - exp(-v_a)) / 2.0));

  -- 성(중앙)과 서로 겹치지 않도록 시설별 기본 오프셋 적용
  if p_lat is not null and p_lng is not null then
    v_lat := p_lat;
    v_lng := p_lng;
  elsif v_type = 'STADIUM' then
    v_lat := v_clat - 0.0014;
    v_lng := v_clng + 0.0016;
  elsif v_type = 'NIGHTCLUB' then
    v_lat := v_clat + 0.0014;
    v_lng := v_clng - 0.0016;
  else -- CATHEDRAL
    v_lat := v_clat + 0.0011;
    v_lng := v_clng + 0.0014;
  end if;

  if v_type = 'STADIUM' then
    v_label := coalesce(nullif(trim(p_name), ''), v_owner_name || ' 경기장');
    select id into v_existing_id
    from public.myworld_relay_stadiums
    where tile_key = v_tk or owner_id = p_target_user_id
    order by (tile_key = v_tk) desc, updated_at desc
    limit 1;

    if v_existing_id is not null then
      update public.myworld_relay_stadiums
      set owner_id = p_target_user_id,
          owner_name = v_owner_name,
          tile_key = v_tk,
          lat = v_lat,
          lng = v_lng,
          name = v_label,
          active = true,
          updated_at = now()
      where id = v_existing_id;
    else
      insert into public.myworld_relay_stadiums (
        owner_id, owner_name, tile_key, lat, lng, name, active
      ) values (
        p_target_user_id, v_owner_name, v_tk, v_lat, v_lng, v_label, true
      );
    end if;

  elsif v_type = 'NIGHTCLUB' then
    v_label := coalesce(nullif(trim(p_name), ''), v_owner_name || ' 콜로세움 클럽');
    insert into public.myworld_nightclubs (tile_key, owner_id, name, lat, lng)
    values (v_tk, p_target_user_id, v_label, v_lat, v_lng)
    on conflict (tile_key) do update set
      owner_id = excluded.owner_id,
      name = excluded.name,
      lat = excluded.lat,
      lng = excluded.lng;

    select id into v_existing_id
    from public.myworld_structures
    where tile_key = v_tk and struct_type = 'NIGHTCLUB' and is_deleted = false
    limit 1;

    if v_existing_id is not null then
      update public.myworld_structures
      set owner_id = p_target_user_id, lat = v_lat, lng = v_lng, hp = 120000, max_hp = 120000
      where id = v_existing_id;
    else
      insert into public.myworld_structures (
        tile_key, owner_id, struct_type, lat, lng, level, hp, max_hp, is_deleted
      ) values (
        v_tk, p_target_user_id, 'NIGHTCLUB', v_lat, v_lng, 1, 120000, 120000, false
      );
    end if;

  elsif v_type = 'CATHEDRAL' then
    v_label := coalesce(nullif(trim(p_name), ''), v_owner_name || ' 대성당');
    select id into v_existing_id
    from public.myworld_structures
    where tile_key = v_tk and struct_type = 'CATHEDRAL' and is_deleted = false
    limit 1;

    if v_existing_id is not null then
      update public.myworld_structures
      set owner_id = p_target_user_id, lat = v_lat, lng = v_lng, hp = 120000, max_hp = 120000
      where id = v_existing_id;
    else
      insert into public.myworld_structures (
        tile_key, owner_id, struct_type, lat, lng, level, hp, max_hp, is_deleted
      ) values (
        v_tk, p_target_user_id, 'CATHEDRAL', v_lat, v_lng, 1, 120000, 120000, false
      );
    end if;
  end if;

  insert into public.audit_logs (actor_id, action, target_id, details)
  values (
    auth.uid(),
    'MYWORLD_ADMIN_OPEN_FACILITY',
    v_tk,
    jsonb_build_object(
      'target_user_id', p_target_user_id,
      'owner_name', v_owner_name,
      'facility_type', v_type,
      'name', v_label,
      'lat', v_lat,
      'lng', v_lng
    )
  );

  return jsonb_build_object(
    'ok', true,
    'tile_key', v_tk,
    'owner_id', p_target_user_id,
    'owner_name', v_owner_name,
    'facility_type', v_type,
    'name', v_label,
    'lat', v_lat,
    'lng', v_lng
  );
end;
$$;

grant execute on function public.myworld_is_caller_admin() to authenticated;
grant execute on function public.myworld_admin_list_lords(text, integer) to authenticated;
grant execute on function public.myworld_admin_assign_capital(uuid, text, text, text) to authenticated;
grant execute on function public.myworld_admin_open_capital_facility(uuid, text, text, double precision, double precision, text) to authenticated;
