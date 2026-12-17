-- ============================================================
-- 🏝️ 영지·섬 통합 거래소 & 🌽 옥수수 농장 시스템 (v0.544)
--  1. myworld_structures.struct_type CHECK에 CORN_FARM 추가
--  2. myworld_territory_market: 일반영지(시설 포함) / 바다 개인섬(마이 아일랜드) 골드 매매
--     - 구매 즉시 소유권 + 모든 설치 시설 이전, 유저당 영지+섬 합산 최대 20개 제한 (관리자 제외)
--  3. myworld_corn_harvest: 옥수수 농장 1개당 1일 500~1,000kg 랜덤 자동 생산 & 누적
-- ============================================================

-- 1) myworld_structures struct_type에 CORN_FARM 허용
alter table public.myworld_structures
  drop constraint if exists myworld_structures_struct_type_check;

alter table public.myworld_structures
  add constraint myworld_structures_struct_type_check
  check (
    struct_type = any (array[
      'TREE'::text, 'MINE'::text, 'HARBOR'::text, 'ARCHER'::text, 'CANNON'::text,
      'GUARD'::text, 'GUARD_AXE'::text, 'GUARD_PALADIN'::text,
      'MOBILE_CANNON'::text, 'CATAPULT'::text, 'CATHEDRAL'::text,
      'STREETLIGHT'::text, 'NIGHTCLUB'::text, 'SHOP'::text, 'CORN_FARM'::text
    ])
  );

-- 2) 영지·섬 거래소 테이블
create table if not exists public.myworld_territory_market (
  id uuid primary key default gen_random_uuid(),
  asset_kind text not null check (asset_kind in ('territory', 'island')),
  tile_key text,
  seller_user_id uuid not null,
  seller_name text not null default '영주',
  title text not null,
  lat double precision not null default 0,
  lng double precision not null default 0,
  summary jsonb not null default '{}'::jsonb,
  price_gp bigint not null check (price_gp >= 100 and price_gp <= 100000000000),
  ad_message text,
  status text not null default 'open' check (status in ('open', 'sold', 'cancelled')),
  buyer_user_id uuid,
  buyer_name text,
  created_at timestamptz not null default now(),
  sold_at timestamptz
);

create index if not exists idx_myworld_terr_mkt_open
  on public.myworld_territory_market (created_at desc)
  where status = 'open';

create index if not exists idx_myworld_terr_mkt_seller
  on public.myworld_territory_market (seller_user_id, status);

alter table public.myworld_territory_market enable row level security;

drop policy if exists myworld_terr_mkt_read on public.myworld_territory_market;
create policy myworld_terr_mkt_read
  on public.myworld_territory_market
  for select
  to authenticated
  using (status = 'open' or seller_user_id = (select auth.uid()) or buyer_user_id = (select auth.uid()));

grant select on public.myworld_territory_market to authenticated;

-- 3) 영지·섬 매물 등록 RPC
create or replace function public.myworld_list_territory_for_sale(
  p_asset_kind text,
  p_tile_key text default null,
  p_price_gp bigint default 10000,
  p_title text default null,
  p_ad_message text default null,
  p_summary jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean := false;
  v_seller_name text := '영주';
  v_terr record;
  v_isl record;
  v_owned_cnt int := 0;
  v_lat double precision := 0;
  v_lng double precision := 0;
  v_title text;
  v_summary jsonb := coalesce(p_summary, '{}'::jsonb);
  v_struct_counts jsonb;
  v_row public.myworld_territory_market%rowtype;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', '로그인이 필요합니다.');
  end if;
  if p_asset_kind not in ('territory', 'island') then
    return jsonb_build_object('ok', false, 'error', '잘못된 매물 유형입니다.');
  end if;
  if p_price_gp is null or p_price_gp < 100 or p_price_gp > 100000000000 then
    return jsonb_build_object('ok', false, 'error', '판매 가격은 100 ~ 1,000억 골드 사이여야 합니다.');
  end if;

  select exists (
    select 1 from auth.users where id = v_uid and lower(email) = 'daguri75@gmail.com'
  ) into v_is_admin;

  select coalesce(nullif(trim(char_name), ''), '영주') into v_seller_name
  from public.myworld_players where user_id = v_uid;
  if v_seller_name is null then v_seller_name := '영주'; end if;

  if p_asset_kind = 'territory' then
    if p_tile_key is null or trim(p_tile_key) = '' then
      return jsonb_build_object('ok', false, 'error', '매각할 영지를 선택해 주세요.');
    end if;

    select * into v_terr
    from public.myworld_territories
    where tile_key = p_tile_key and owner_id = v_uid
    for update;

    if not found then
      return jsonb_build_object('ok', false, 'error', '본인 소유의 영지만 거래소에 등록할 수 있습니다.');
    end if;

    if not v_is_admin then
      select count(*) into v_owned_cnt from public.myworld_territories where owner_id = v_uid;
      if v_terr.is_capital and v_owned_cnt <= 1 then
        return jsonb_build_object('ok', false, 'error', '유일한 수도(본진) 영지는 매각할 수 없습니다. 영지가 2개 이상일 때 등록하세요.');
      end if;
    end if;

    if exists (
      select 1 from public.myworld_territory_market
      where status = 'open' and asset_kind = 'territory' and tile_key = p_tile_key
    ) then
      return jsonb_build_object('ok', false, 'error', '이미 거래소에 등록된 영지입니다.');
    end if;

    -- 해당 영지의 시설 수 집계 (서버 기준)
    select coalesce(jsonb_object_agg(struct_type, cnt), '{}'::jsonb) into v_struct_counts
    from (
      select struct_type, count(*)::int as cnt
      from public.myworld_structures
      where tile_key = p_tile_key and coalesce(is_deleted, false) = false
      group by struct_type
    ) s;

    v_lat := coalesce((v_summary ->> 'lat')::double precision, 0);
    v_lng := coalesce((v_summary ->> 'lng')::double precision, 0);
    v_title := left(coalesce(nullif(trim(p_title), ''), nullif(trim(v_terr.city_name), ''), '영지 ' || p_tile_key), 40);
    v_summary := jsonb_build_object(
      'terrainType', coalesce(v_terr.terrain_type, 'LAND'),
      'castleLevel', coalesce(v_terr.castle_level, 1),
      'tier', coalesce(v_terr.tier, 1),
      'structures', v_struct_counts
    );

    insert into public.myworld_territory_market (
      asset_kind, tile_key, seller_user_id, seller_name, title, lat, lng, summary, price_gp, ad_message
    ) values (
      'territory', p_tile_key, v_uid, left(v_seller_name, 24), v_title, v_lat, v_lng, v_summary,
      p_price_gp, left(nullif(trim(coalesce(p_ad_message, '')), ''), 120)
    ) returning * into v_row;

  else
    -- 바다 개인섬 (마이 아일랜드)
    select * into v_isl
    from public.myworld_islands
    where user_id = v_uid
    for update;

    if not found then
      return jsonb_build_object('ok', false, 'error', '보유 중인 바다 개인섬(마이 아일랜드)이 없습니다.');
    end if;

    if exists (
      select 1 from public.myworld_territory_market
      where status = 'open' and asset_kind = 'island' and seller_user_id = v_uid
    ) then
      return jsonb_build_object('ok', false, 'error', '이미 거래소에 등록된 개인섬입니다.');
    end if;

    v_lat := v_isl.lat;
    v_lng := v_isl.lng;
    v_title := left(coalesce(nullif(trim(p_title), ''), '🏝️ 바다 개인섬 (마이 아일랜드)'), 40);
    v_summary := jsonb_build_object(
      'windmill', v_isl.windmill_built,
      'ranch', v_isl.ranch_built,
      'visitOpen', v_isl.visit_open
    );

    insert into public.myworld_territory_market (
      asset_kind, tile_key, seller_user_id, seller_name, title, lat, lng, summary, price_gp, ad_message
    ) values (
      'island', null, v_uid, left(v_seller_name, 24), v_title, v_lat, v_lng, v_summary,
      p_price_gp, left(nullif(trim(coalesce(p_ad_message, '')), ''), 120)
    ) returning * into v_row;
  end if;

  return jsonb_build_object('ok', true, 'listing', to_jsonb(v_row));
end;
$$;

-- 4) 영지·섬 매물 취소 RPC
create or replace function public.myworld_cancel_territory_listing(p_listing_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.myworld_territory_market%rowtype;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', '로그인이 필요합니다.');
  end if;
  select * into v_row from public.myworld_territory_market where id = p_listing_id for update;
  if not found or v_row.status <> 'open' then
    return jsonb_build_object('ok', false, 'error', '취소할 수 있는 매물이 없습니다.');
  end if;
  if v_row.seller_user_id <> v_uid then
    return jsonb_build_object('ok', false, 'error', '본인이 등록한 매물만 취소할 수 있습니다.');
  end if;
  update public.myworld_territory_market set status = 'cancelled' where id = p_listing_id;
  return jsonb_build_object('ok', true);
end;
$$;

-- 5) 영지·섬 매물 구매 RPC (골드 차감/지급 + 소유권 및 모든 설치 시설 즉시 이전 + 최대 20개 제한)
create or replace function public.myworld_buy_territory_listing(
  p_listing_id uuid,
  p_buyer_name text default '영주'
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean := false;
  v_row public.myworld_territory_market%rowtype;
  v_buyer_gold bigint;
  v_buyer_terr_cnt int := 0;
  v_buyer_isl_cnt int := 0;
  v_buyer_total int := 0;
  v_buyer_label text := left(coalesce(nullif(trim(p_buyer_name), ''), '영주'), 24);
  v_terr record;
  v_isl record;
  v_next_cap text;
  v_transferred_structs int := 0;
  v_target_lat double precision := 0;
  v_target_lng double precision := 0;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', '로그인이 필요합니다.');
  end if;

  select exists (
    select 1 from auth.users where id = v_uid and lower(email) = 'daguri75@gmail.com'
  ) into v_is_admin;

  select * into v_row
  from public.myworld_territory_market
  where id = p_listing_id
  for update;

  if not found or v_row.status <> 'open' then
    return jsonb_build_object('ok', false, 'error', '이미 팔렸거나 취소된 매물입니다.');
  end if;
  if v_row.seller_user_id = v_uid then
    return jsonb_build_object('ok', false, 'error', '본인이 등록한 매물은 구매할 수 없습니다.');
  end if;

  -- 구매자 영지 + 마이 아일랜드 합산 최대 20개 제한 (관리자 제외)
  select count(*) into v_buyer_terr_cnt from public.myworld_territories where owner_id = v_uid;
  select count(*) into v_buyer_isl_cnt from public.myworld_islands where user_id = v_uid;
  v_buyer_total := v_buyer_terr_cnt + v_buyer_isl_cnt;

  if not v_is_admin and v_buyer_total >= 20 then
    return jsonb_build_object('ok', false, 'error', '일반 유저는 마이 아일랜드 포함 최대 20개까지만 영지를 보유할 수 있습니다! (현재 ' || v_buyer_total || '/20개)');
  end if;

  -- 구매자 골드 잔액 잠금 확인
  select coalesce(gold_balance, 0) into v_buyer_gold
  from public.myworld_players
  where user_id = v_uid
  for update;

  if v_buyer_gold is null or v_buyer_gold < v_row.price_gp then
    return jsonb_build_object('ok', false, 'error', '골드가 부족합니다.');
  end if;

  if v_row.asset_kind = 'territory' then
    select * into v_terr
    from public.myworld_territories
    where tile_key = v_row.tile_key and owner_id = v_row.seller_user_id
    for update;

    if not found then
      update public.myworld_territory_market set status = 'cancelled' where id = p_listing_id;
      return jsonb_build_object('ok', false, 'error', '판매자가 더 이상 해당 영지를 소유하고 있지 않아 매물이 자동 취소되었습니다.');
    end if;

    -- 영지 소유권 이전
    update public.myworld_territories
    set owner_id = v_uid,
        owner_name = v_buyer_label,
        is_capital = (v_buyer_terr_cnt = 0),
        conquered_at = now()
    where tile_key = v_row.tile_key;

    -- 해당 영지 내 설치된 모든 시설(돈나무·금광·항구·타워·옥수수 농장 등) 소유권 일괄 이전
    update public.myworld_structures
    set owner_id = v_uid
    where tile_key = v_row.tile_key and coalesce(is_deleted, false) = false;
    get diagnostics v_transferred_structs = row_count;

    -- 판매자의 수도가 팔렸다면 판매자의 남은 영지 중 1개를 자동 새 수도 지정
    if v_terr.is_capital then
      select tile_key into v_next_cap
      from public.myworld_territories
      where owner_id = v_row.seller_user_id
      order by conquered_at asc nulls last
      limit 1;
      if v_next_cap is not null then
        update public.myworld_territories set is_capital = true where tile_key = v_next_cap;
      end if;
    end if;

    v_target_lat := v_row.lat;
    v_target_lng := v_row.lng;

  else
    -- 바다 개인섬 (마이 아일랜드)
    if v_buyer_isl_cnt > 0 then
      return jsonb_build_object('ok', false, 'error', '이미 바다 개인섬(마이 아일랜드)을 보유 중입니다. 기존 섬을 매각한 뒤 구매해 주세요.');
    end if;

    select * into v_isl
    from public.myworld_islands
    where user_id = v_row.seller_user_id
    for update;

    if not found then
      update public.myworld_territory_market set status = 'cancelled' where id = p_listing_id;
      return jsonb_build_object('ok', false, 'error', '판매자의 바다 개인섬이 더 이상 존재하지 않아 매물이 자동 취소되었습니다.');
    end if;

    -- 마이 아일랜드 소유권 + 풍력발전소·바다목장 포함 일괄 이전
    update public.myworld_islands
    set user_id = v_uid,
        resting_since = null,
        updated_at = now()
    where user_id = v_row.seller_user_id;

    v_target_lat := v_isl.lat;
    v_target_lng := v_isl.lng;
  end if;

  -- 골드 원자적 정산
  update public.myworld_players
  set gold_balance = coalesce(gold_balance, 0) - v_row.price_gp,
      updated_at = now()
  where user_id = v_uid;

  update public.myworld_players
  set gold_balance = coalesce(gold_balance, 0) + v_row.price_gp,
      updated_at = now()
  where user_id = v_row.seller_user_id;

  update public.myworld_territory_market
  set status = 'sold',
      buyer_user_id = v_uid,
      buyer_name = v_buyer_label,
      sold_at = now()
  where id = p_listing_id;

  return jsonb_build_object(
    'ok', true,
    'asset_kind', v_row.asset_kind,
    'tile_key', v_row.tile_key,
    'title', v_row.title,
    'lat', v_target_lat,
    'lng', v_target_lng,
    'price_gp', v_row.price_gp,
    'transferred_structures', v_transferred_structs,
    'new_gp_balance', v_buyer_gold - v_row.price_gp
  );
end;
$$;

-- 6) 옥수수 농장 일일 자동 생산·수확 RPC (농장 1개당 1일 500~1,000kg 랜덤 생산)
create or replace function public.myworld_corn_harvest()
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_uid uuid := auth.uid();
  v_farm record;
  v_base timestamptz;
  v_days int;
  v_i int;
  v_harvested bigint := 0;
  v_farm_cnt int := 0;
  v_min_next_sec bigint := null;
  v_rem_sec bigint;
  v_extra jsonb;
  v_cur_corn bigint := 0;
  v_new_corn bigint := 0;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  for v_farm in
    select id, created_at, last_collect_at
    from public.myworld_structures
    where owner_id = v_uid
      and struct_type = 'CORN_FARM'
      and coalesce(is_deleted, false) = false
    for update
  loop
    v_farm_cnt := v_farm_cnt + 1;
    v_base := coalesce(v_farm.last_collect_at, v_farm.created_at, now());
    v_days := least(30, greatest(0, floor(extract(epoch from (now() - v_base)) / 86400.0)::int));

    if v_days > 0 then
      for v_i in 1..v_days loop
        v_harvested := v_harvested + (500 + floor(random() * 501)::int);
      end loop;
      v_base := v_base + make_interval(days => v_days);
      update public.myworld_structures
      set last_collect_at = v_base
      where id = v_farm.id;
    end if;

    v_rem_sec := greatest(0, floor(86400 - extract(epoch from (now() - v_base)))::bigint);
    if v_min_next_sec is null or v_rem_sec < v_min_next_sec then
      v_min_next_sec := v_rem_sec;
    end if;
  end loop;

  select coalesce(extra_state, '{}'::jsonb) into v_extra
  from public.myworld_players
  where user_id = v_uid
  for update;

  if found then
    v_cur_corn := coalesce(nullif(v_extra ->> 'cornKg', '')::bigint, 0);
    v_new_corn := v_cur_corn + v_harvested;
    if v_harvested > 0 then
      update public.myworld_players
      set extra_state = jsonb_set(coalesce(extra_state, '{}'::jsonb), '{cornKg}', to_jsonb(v_new_corn), true),
          updated_at = now()
      where user_id = v_uid;
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'farmCount', v_farm_cnt,
    'harvestedKg', v_harvested,
    'totalCornKg', v_new_corn,
    'nextReadyInSec', coalesce(v_min_next_sec, 0)
  );
end;
$$;
