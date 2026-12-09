-- ============================================================
-- 🧹 영지 시설 정상화 (v0.331 · 2026-12-09 · 적용자: Claude)
--  원인: 유저 브라우저에 남아 있던 시설이 myworld_sync_structure_state 로 다시 올라오면서
--        (서버에서 못 찾으면 새로 INSERT) 같은 자리 중복·영지 한도 초과(금광 10개 등)가 생김.
--        INSERT 때 영지 소유·한도 검사도 없었음.
--  1) 백업 테이블 myworld_structures_backup_20261209
--  2) 같은 영지·같은 종류가 약 4m 안에 겹친 중복 → 먼저 지은 것만 남기고 is_deleted
--  3) 종류별 영지 한도 초과분 is_deleted (금광은 매장량 많이 남은 것부터 유지, 타워는 아처+캐논 합산 20)
--  4) 영지 밖 좌표 → 영지 안으로, 다른 시설과 6m 안에 겹친 시설 → 나선형으로 빈자리 이동
--  5) myworld_sync_structure_state: 지워진 시설은 다시 만들지 않음(deleted) · 내 영지만 · 한도 검사(LIMIT)
--  6) INSERT 안전장치 트리거: 영지당 한도 초과 INSERT 무시
--  is_deleted 로만 지우므로 백업·되돌리기 가능.
-- ============================================================

create table if not exists public.myworld_structures_backup_20261209 as
  select * from public.myworld_structures;
alter table public.myworld_structures_backup_20261209 enable row level security;
revoke all on public.myworld_structures_backup_20261209 from anon, authenticated;

create or replace function public.myworld_struct_max(p_type text)
returns integer
language sql
immutable
as $$
  select case p_type
    when 'TREE' then 50 when 'MINE' then 4 when 'HARBOR' then 2
    when 'ARCHER' then 20 when 'CANNON' then 20
    when 'GUARD' then 6 when 'GUARD_AXE' then 4 when 'GUARD_PALADIN' then 4
    when 'MOBILE_CANNON' then 4 when 'CATAPULT' then 3
    when 'CATHEDRAL' then 1 when 'STREETLIGHT' then 30 when 'NIGHTCLUB' then 1
    else null end
$$;

-- 2) 중복 (같은 종류 · 약 4m 안)
with s as (select * from public.myworld_structures where coalesce(is_deleted, false) = false),
d as (
  select distinct b.id
    from s a join s b
      on a.tile_key = b.tile_key and a.struct_type = b.struct_type
     and (a.created_at, a.id) < (b.created_at, b.id)
     and abs(a.lat - b.lat) < 0.00004 and abs(a.lng - b.lng) < 0.00004
)
update public.myworld_structures set is_deleted = true where id in (select id from d);

-- 3) 종류별 한도 초과
with s as (select * from public.myworld_structures where coalesce(is_deleted, false) = false),
r as (
  select id, struct_type,
         row_number() over (partition by tile_key, struct_type
                            order by case when struct_type = 'MINE' then -coalesce(reserve_remain_gp, 0) else 0 end, created_at, id) as rn
    from s
),
t as (
  select id, row_number() over (partition by tile_key order by created_at, id) as rn
    from s where struct_type in ('ARCHER', 'CANNON')
)
update public.myworld_structures set is_deleted = true
 where id in (select id from r where public.myworld_struct_max(struct_type) is not null and rn > public.myworld_struct_max(struct_type))
    or id in (select id from t where rn > 20);

-- 4) 영지 밖 → 안으로, 겹침 → 빈자리
do $$
declare
  r record;
  z integer; x integer; y integer; n double precision;
  b_n double precision; b_s double precision; b_w double precision; b_e double precision;
  m_lat double precision; m_lng double precision;
  p_lat double precision; p_lng double precision;
  q_lat double precision; q_lng double precision;
  kx double precision; rad double precision; ang double precision;
  k integer; found_ok boolean; v_moved integer := 0;
begin
  create temp table if not exists _rc_placed (tile_key text, lat double precision, lng double precision) on commit drop;
  delete from _rc_placed;
  for r in select * from public.myworld_structures where coalesce(is_deleted, false) = false order by tile_key, created_at, id loop
    z := split_part(r.tile_key, ':', 1)::int; x := split_part(r.tile_key, ':', 2)::int; y := split_part(r.tile_key, ':', 3)::int;
    n := power(2, z);
    b_w := x / n * 360 - 180; b_e := (x + 1) / n * 360 - 180;
    b_n := degrees(atan(sinh(pi() * (1 - 2 * y / n)))); b_s := degrees(atan(sinh(pi() * (1 - 2 * (y + 1) / n))));
    m_lat := (b_n - b_s) * 0.04; m_lng := (b_e - b_w) * 0.04;
    p_lat := r.lat; p_lng := r.lng;
    if p_lat is null or p_lng is null or p_lat > b_n - m_lat or p_lat < b_s + m_lat or p_lng < b_w + m_lng or p_lng > b_e - m_lng then
      -- 영지 안 임의 위치 (id 해시로 고정)
      p_lat := b_s + (b_n - b_s) * (0.2 + 0.6 * ((abs(hashtext(r.id::text)) % 1000) / 1000.0));
      p_lng := b_w + (b_e - b_w) * (0.2 + 0.6 * ((abs(hashtext(r.id::text || 'x')) % 1000) / 1000.0));
    end if;
    if exists (select 1 from _rc_placed pl where pl.tile_key = r.tile_key
                 and public.rc_dist(pl.lat, pl.lng, p_lat, p_lng) < 6) then
      kx := 111320 * cos(radians(p_lat));
      found_ok := false;
      for k in 1 .. 80 loop
        rad := 8 * ceil(k / 8.0); ang := k * 2.39996;
        q_lat := p_lat + sin(ang) * rad / 111320; q_lng := p_lng + cos(ang) * rad / kx;
        if q_lat < b_n - m_lat and q_lat > b_s + m_lat and q_lng > b_w + m_lng and q_lng < b_e - m_lng
           and not exists (select 1 from _rc_placed pl where pl.tile_key = r.tile_key
                             and public.rc_dist(pl.lat, pl.lng, q_lat, q_lng) < 6) then
          p_lat := q_lat; p_lng := q_lng; found_ok := true; exit;
        end if;
      end loop;
    end if;
    insert into _rc_placed values (r.tile_key, p_lat, p_lng);
    if p_lat is distinct from r.lat or p_lng is distinct from r.lng then
      update public.myworld_structures set lat = p_lat, lng = p_lng where id = r.id;
      v_moved := v_moved + 1;
    end if;
  end loop;
  raise notice 'moved %', v_moved;
end $$;

-- 5) 동기화 RPC: 지워진 시설 부활 금지 · 내 영지만 · 한도 검사
create or replace function public.myworld_sync_structure_state(
  p_tile_key text, p_struct_type text, p_lat double precision, p_lng double precision,
  p_level integer, p_hp integer, p_max_hp integer, p_struct_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_lv integer := greatest(1, least(10, coalesce(p_level, 1)));
  v_max_hp integer := greatest(100, coalesce(p_max_hp, 1200));
  v_hp integer := greatest(0, least(v_max_hp, coalesce(p_hp, v_max_hp)));
  v_id uuid := null;
  v_order bigint := null;
  v_global_trees bigint := 0;
  v_max integer;
  v_cnt integer;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  if p_struct_id is not null and p_struct_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select id, plant_order into v_id, v_order from public.myworld_structures
     where id = p_struct_id::uuid and owner_id = v_uid and is_deleted = false limit 1;
    -- v0.331: 서버에서 정리(삭제)된 시설은 다시 만들지 않는다
    if v_id is null and exists (select 1 from public.myworld_structures where id = p_struct_id::uuid and is_deleted = true) then
      return jsonb_build_object('ok', false, 'deleted', true);
    end if;
  end if;
  if v_id is null then
    select id, plant_order into v_id, v_order from public.myworld_structures
     where tile_key = p_tile_key and owner_id = v_uid and struct_type = p_struct_type and is_deleted = false
       and abs(lat - p_lat) < 0.00008 and abs(lng - p_lng) < 0.00008
     order by created_at desc limit 1;
  end if;
  if v_id is not null then
    if p_struct_type = 'TREE' and v_order is null then v_order := nextval('public.myworld_tree_order_seq'); end if;
    update public.myworld_structures set
      level = greatest(coalesce(level, 1), v_lv), hp = v_hp, max_hp = greatest(coalesce(max_hp, 100), v_max_hp),
      lat = p_lat, lng = p_lng, plant_order = coalesce(plant_order, v_order)
     where id = v_id;
  else
    -- v0.331: 새 시설은 내 영지에만, 영지당 한도 안에서만
    if not exists (select 1 from public.myworld_territories where tile_key = p_tile_key and owner_id = v_uid) then
      return jsonb_build_object('ok', false, 'error', 'NOT_OWNER');
    end if;
    v_max := public.myworld_struct_max(p_struct_type);
    if p_struct_type in ('ARCHER', 'CANNON') then
      select count(*) into v_cnt from public.myworld_structures
       where tile_key = p_tile_key and struct_type in ('ARCHER', 'CANNON') and is_deleted = false;
      v_max := 20;
    else
      select count(*) into v_cnt from public.myworld_structures
       where tile_key = p_tile_key and struct_type = p_struct_type and is_deleted = false;
    end if;
    if v_max is not null and v_cnt >= v_max then
      return jsonb_build_object('ok', false, 'error', 'LIMIT', 'max', v_max);
    end if;
    if p_struct_type = 'TREE' then v_order := nextval('public.myworld_tree_order_seq'); end if;
    insert into public.myworld_structures (tile_key, owner_id, struct_type, lat, lng, level, hp, max_hp, plant_order, is_deleted)
    values (p_tile_key, v_uid, p_struct_type, p_lat, p_lng, v_lv, v_hp, v_max_hp, v_order, false)
    returning id into v_id;
  end if;
  if p_struct_type = 'TREE' then
    select greatest(
      (select count(*) from public.myworld_structures where struct_type = 'TREE'),
      (select case when is_called then last_value else 0 end from public.myworld_tree_order_seq)
    ) into v_global_trees;
  end if;
  return jsonb_build_object('ok', true, 'id', v_id, 'level', v_lv, 'plant_order', v_order, 'global_tree_count', v_global_trees);
end;
$function$;

-- 6) INSERT 안전장치: 어떤 경로든 영지당 한도를 넘는 새 시설은 무시
create or replace function public.myworld_structures_limit_before_insert()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_max integer;
  v_cnt integer;
begin
  if coalesce(new.is_deleted, false) then return new; end if;
  if new.struct_type in ('ARCHER', 'CANNON') then
    select count(*) into v_cnt from public.myworld_structures
     where tile_key = new.tile_key and struct_type in ('ARCHER', 'CANNON') and is_deleted = false;
    v_max := 20;
  else
    v_max := public.myworld_struct_max(new.struct_type);
    if v_max is null then return new; end if;
    select count(*) into v_cnt from public.myworld_structures
     where tile_key = new.tile_key and struct_type = new.struct_type and is_deleted = false;
  end if;
  if v_cnt >= v_max then return null; end if;
  return new;
end;
$$;

drop trigger if exists trg_myworld_structures_limit on public.myworld_structures;
create trigger trg_myworld_structures_limit
before insert on public.myworld_structures
for each row execute function public.myworld_structures_limit_before_insert();

-- 결과 확인
select
  (select count(*) from public.myworld_structures_backup_20261209 where coalesce(is_deleted, false) = false) as before_alive,
  (select count(*) from public.myworld_structures where coalesce(is_deleted, false) = false) as after_alive,
  (select count(*) from public.myworld_structures s join public.myworld_structures_backup_20261209 b on b.id = s.id
     where coalesce(b.is_deleted, false) = false and s.is_deleted = true) as cleaned,
  (select count(*) from public.myworld_structures s join public.myworld_structures_backup_20261209 b on b.id = s.id
     where s.is_deleted = false and (s.lat <> b.lat or s.lng <> b.lng)) as moved;
