-- ============================================================
-- 월드맵 영지 디펜스: 시설 자동 수익 · 몬스터 습격 · 타워 · 수리
-- worldmap_rpg.sql 적용 후 Supabase SQL Editor에서 실행 (반복 실행 안전)
-- 주의: worldmap_rpg.sql을 다시 실행하면 예전 15초 수확이 되살아나므로 이 파일도 다시 실행
-- ============================================================

alter table public.worldmap_structures
  add column if not exists hp integer not null default 100 check (hp between 0 and 100),
  add column if not exists is_gp boolean not null default false,
  add column if not exists towers jsonb not null default '[]'::jsonb,
  add column if not exists stored_gold numeric not null default 0,
  add column if not exists stored_gp numeric not null default 0,
  add column if not exists last_tick_at timestamptz not null default now(),
  add column if not exists next_raid_at timestamptz not null default now() + interval '4 hours';

alter table public.worldmap_players
  add column if not exists client_gold_date date,
  add column if not exists client_gold_today bigint not null default 0,
  add column if not exists legacy_migrated boolean not null default false;

create table if not exists public.worldmap_items (
  user_id uuid not null references public.onetoria_users(id) on delete cascade,
  item text not null check (item in ('TREE','MINE','HARBOR','ARCHER','CANNON','TREE_LEGACY','MINE_LEGACY','HARBOR_LEGACY')),
  qty integer not null default 0 check (qty >= 0),
  primary key (user_id, item)
);
alter table public.worldmap_items enable row level security;
drop policy if exists "Users read own worldmap items" on public.worldmap_items;
create policy "Users read own worldmap items" on public.worldmap_items for select using (auth.uid() = user_id);

insert into public.economy_settings (key, value_num, description) values
  ('worldmap_price_tree', 1000, '월드맵 돈나무 가격 GP'),
  ('worldmap_price_mine', 1500, '월드맵 금광 가격 GP'),
  ('worldmap_price_harbor', 2000, '월드맵 항구 가격 GP'),
  ('worldmap_price_archer', 300, '월드맵 아처 타워 가격 GP'),
  ('worldmap_price_cannon', 300, '월드맵 캐논 타워 가격 GP')
on conflict (key) do nothing;
update public.economy_settings set value_num = 300 where key = 'worldmap_daily_gp_cap';

-- 시간당 생산량을 보관함에 적립 (부서진 시설은 생산 없음, 최대 8시간치)
create or replace function public.worldmap_accrue(p_id uuid, p_until timestamptz)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.worldmap_structures%rowtype;
  v_hours numeric;
  v_gold numeric;
  v_gp numeric;
begin
  select * into s from public.worldmap_structures where id = p_id;
  if p_until <= s.last_tick_at then return; end if;
  v_hours := extract(epoch from (p_until - s.last_tick_at)) / 3600.0;
  v_gold := case s.struct_type when 'TREE' then 1200 when 'MINE' then 1800 else 2400 end;
  v_gp   := case when not s.is_gp then 0 else
              case s.struct_type when 'TREE' then 35 when 'MINE' then 55 else 75 end end; -- 하루치
  update public.worldmap_structures
  set stored_gold = case when hp > 0 then least(v_gold * 8, stored_gold + v_gold * v_hours) else stored_gold end,
      stored_gp   = case when hp > 0 then least(v_gp, stored_gp + v_gp * v_hours / 24) else stored_gp end,
      last_tick_at = p_until
  where id = p_id;
end;
$$;

-- 피해 적용 + 다음 습격 예약. 체력 0이면 부서지고 보관분을 잃음
create or replace function public.worldmap_apply_raid(p_id uuid, p_damage integer, p_from timestamptz)
returns void
language sql
security definer
set search_path = public
as $$
  update public.worldmap_structures
  set hp = greatest(0, hp - p_damage),
      stored_gold = case when hp - p_damage <= 0 then 0 else stored_gold end,
      stored_gp   = case when hp - p_damage <= 0 then 0 else stored_gp end,
      next_raid_at = p_from + (3 + random() * 2) * interval '1 hour'
  where id = p_id;
$$;

-- 접속 중 주기적으로 호출: 놓친 습격 처리 → 수익 적립 → 자동 입금
create or replace function public.worldmap_sync_territory()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  s public.worldmap_structures%rowtype;
  v_raids integer := 0;
  v_broken integer := 0;
  v_gold bigint := 0;
  v_gp bigint := 0;
  v_take_gold bigint;
  v_take_gp bigint;
  i integer;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;

  for s in select * from public.worldmap_structures where user_id = v_uid order by created_at for update loop
    -- 10분 넘게 지난 습격은 타워만으로 방어한 것으로 처리
    i := 0;
    while s.next_raid_at < now() - interval '10 minutes' and i < 500 loop
      i := i + 1;
      if jsonb_array_length(s.towers) >= 3 and s.hp > 0 then
        -- 피해가 없으므로 한 번에 건너뜀 (보관 한도가 있어 결과 동일)
        update public.worldmap_structures set next_raid_at = now() + (3 + random() * 2) * interval '1 hour' where id = s.id;
      elsif s.hp = 0 then
        update public.worldmap_structures set next_raid_at = now() + interval '4 hours' where id = s.id;
      else
        perform public.worldmap_accrue(s.id, s.next_raid_at);
        perform public.worldmap_apply_raid(s.id, case jsonb_array_length(s.towers) when 0 then 50 when 1 then 25 when 2 then 10 else 0 end, s.next_raid_at);
        v_raids := v_raids + 1;
        if (select hp from public.worldmap_structures where id = s.id) = 0 then
          v_broken := v_broken + 1;
        end if;
      end if;
      select * into s from public.worldmap_structures where id = s.id;
    end loop;

    perform public.worldmap_accrue(s.id, now());
    select * into s from public.worldmap_structures where id = s.id;

    v_take_gold := floor(s.stored_gold);
    v_take_gp := floor(s.stored_gp);
    v_gold := v_gold + v_take_gold;
    v_gp := v_gp + v_take_gp;
    update public.worldmap_structures
    set stored_gold = stored_gold - v_take_gold, stored_gp = stored_gp - v_take_gp
    where id = s.id;
  end loop;

  if v_gold > 0 then
    update public.worldmap_players set gold = gold + v_gold, updated_at = now() where user_id = v_uid;
  end if;
  -- 시설 GP는 사냥 한도와 별도
  if v_gp > 0 then
    insert into public.economy_accounts (user_id) values (v_uid) on conflict (user_id) do nothing;
    update public.economy_accounts
    set gp_balance = gp_balance + v_gp, gp_total_earned = gp_total_earned + v_gp, updated_at = now()
    where user_id = v_uid;
    insert into public.economy_transactions (user_id, asset, tx_type, amount, counterparty, reference_id, memo)
    values (v_uid, 'GP', 'WORLDMAP_TERRITORY_INCOME', v_gp, 'WORLDMAP', 'TERRITORY', '영지 시설 자동 수익');
  end if;

  return jsonb_build_object(
    'ok', true,
    'goldEarned', v_gold,
    'gpGranted', v_gp,
    'offlineRaids', v_raids,
    'brokenNow', v_broken,
    'gpBalance', (select gp_balance from public.economy_accounts where user_id = v_uid),
    'structures', (
      select coalesce(jsonb_agg(to_jsonb(x) || jsonb_build_object('raidDue', x.next_raid_at <= now() and x.hp > 0)), '[]'::jsonb)
      from public.worldmap_structures x where x.user_id = v_uid
    )
  );
end;
$$;

-- 접속 중 직접 막은 습격 결과 (피해는 0~50, 타워 없는 자동 처리보다 불리해지지 않음)
create or replace function public.worldmap_resolve_raid(p_struct_id uuid, p_damage integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.worldmap_structures%rowtype;
begin
  select * into s from public.worldmap_structures where id = p_struct_id and user_id = auth.uid() for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'NOT_FOUND'); end if;
  -- 10분 넘게 지난 습격은 부재 처리(sync)만 가능
  if s.next_raid_at > now() or s.next_raid_at < now() - interval '10 minutes' or s.hp = 0 then return jsonb_build_object('ok', false, 'error', 'NO_RAID'); end if;
  perform public.worldmap_accrue(s.id, now());
  perform public.worldmap_apply_raid(s.id, greatest(0, least(50, coalesce(p_damage, 50))), now());
  select * into s from public.worldmap_structures where id = s.id;
  return jsonb_build_object('ok', true, 'structure', to_jsonb(s));
end;
$$;

create or replace function public.worldmap_items_json(p_uid uuid)
returns jsonb
language sql
security definer
set search_path = public
as $$
  select coalesce(jsonb_object_agg(item, qty), '{}'::jsonb) from public.worldmap_items where user_id = p_uid;
$$;

-- GP 구매 (대금 전액 소각). 같은 요청 ID는 한 번만 처리
create or replace function public.worldmap_buy_item(p_item text, p_request_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_item text := upper(p_item);
  v_price numeric;
  v_bal numeric;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  if v_item is null or v_item not in ('TREE','MINE','HARBOR','ARCHER','CANNON') or p_request_id is null then
    return jsonb_build_object('ok', false, 'error', '잘못된 상품입니다.');
  end if;
  select value_num into v_price from public.economy_settings where key = 'worldmap_price_' || lower(v_item);
  if v_price is null or v_price <= 0 then return jsonb_build_object('ok', false, 'error', '판매 중이 아닙니다.'); end if;

  insert into public.economy_accounts (user_id) values (v_uid) on conflict (user_id) do nothing;
  select gp_balance into v_bal from public.economy_accounts where user_id = v_uid for update;

  if not exists (select 1 from public.economy_transactions
                 where user_id = v_uid and tx_type = 'WORLDMAP_SHOP_BUY' and reference_id = p_request_id::text) then
    if v_bal < v_price then return jsonb_build_object('ok', false, 'error', 'GP가 부족합니다.'); end if;
    update public.economy_accounts set gp_balance = gp_balance - v_price, updated_at = now()
    where user_id = v_uid returning gp_balance into v_bal;
    insert into public.economy_transactions (user_id, asset, tx_type, amount, counterparty, reference_id, memo)
    values (v_uid, 'GP', 'WORLDMAP_SHOP_BUY', -v_price, 'BURN', p_request_id::text, '월드맵 상점 구매 ' || v_item);
    insert into public.worldmap_items (user_id, item, qty) values (v_uid, v_item, 1)
    on conflict (user_id, item) do update set qty = worldmap_items.qty + 1;
  end if;

  return jsonb_build_object('ok', true, 'gpBalance', v_bal, 'items', public.worldmap_items_json(v_uid));
end;
$$;

create or replace function public.worldmap_place_gp_structure(p_type text, p_lat double precision, p_lng double precision)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_type text := upper(p_type);
  s public.worldmap_structures%rowtype;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  if v_type is null or v_type not in ('TREE','MINE','HARBOR') or p_lat is null or p_lng is null then
    return jsonb_build_object('ok', false, 'error', '설치할 수 없습니다.');
  end if;
  perform 1 from public.worldmap_players where user_id = v_uid for update; -- 동시 설치 직렬화
  if (select count(*) from public.worldmap_structures where user_id = v_uid) >= 30 then
    return jsonb_build_object('ok', false, 'error', '시설은 최대 30개입니다.');
  end if;
  if (select count(*) from public.worldmap_structures where user_id = v_uid and is_gp) >= 10 then
    return jsonb_build_object('ok', false, 'error', 'GP 시설은 최대 10개입니다.');
  end if;
  update public.worldmap_items set qty = qty - 1 where user_id = v_uid and item = v_type and qty > 0;
  if not found then return jsonb_build_object('ok', false, 'error', '보유한 상품이 없습니다. 상점에서 구매하세요.'); end if;
  insert into public.worldmap_structures (user_id, struct_type, lat, lng, is_gp)
  values (v_uid, v_type, p_lat, p_lng, true) returning * into s;
  return jsonb_build_object('ok', true, 'structure', to_jsonb(s), 'items', public.worldmap_items_json(v_uid));
end;
$$;

create or replace function public.worldmap_install_tower(p_struct_id uuid, p_kind text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_kind text := upper(p_kind);
  s public.worldmap_structures%rowtype;
begin
  select * into s from public.worldmap_structures where id = p_struct_id and user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', '내 시설이 아닙니다.'); end if;
  if v_kind is null or v_kind not in ('ARCHER','CANNON') then return jsonb_build_object('ok', false, 'error', '잘못된 타워입니다.'); end if;
  if jsonb_array_length(s.towers) >= 3 then return jsonb_build_object('ok', false, 'error', '타워는 시설당 3개까지입니다.'); end if;
  update public.worldmap_items set qty = qty - 1 where user_id = v_uid and item = v_kind and qty > 0;
  if not found then return jsonb_build_object('ok', false, 'error', '보유한 타워가 없습니다. 상점에서 구매하세요.'); end if;
  update public.worldmap_structures set towers = towers || to_jsonb(v_kind) where id = s.id returning * into s;
  return jsonb_build_object('ok', true, 'structure', to_jsonb(s), 'items', public.worldmap_items_json(v_uid));
end;
$$;

create or replace function public.worldmap_repair_structure(p_struct_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  s public.worldmap_structures%rowtype;
  v_cost bigint;
begin
  select * into s from public.worldmap_structures where id = p_struct_id and user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', '내 시설이 아닙니다.'); end if;
  if s.hp >= 100 then return jsonb_build_object('ok', false, 'error', '수리할 필요가 없습니다.'); end if;
  v_cost := (100 - s.hp) * 3;
  update public.worldmap_players set gold = gold - v_cost where user_id = v_uid and gold >= v_cost;
  if not found then return jsonb_build_object('ok', false, 'error', '골드가 부족합니다.'); end if;
  perform public.worldmap_accrue(s.id, now());
  update public.worldmap_structures set hp = 100 where id = s.id returning * into s;
  return jsonb_build_object('ok', true, 'cost', v_cost, 'structure', to_jsonb(s));
end;
$$;

-- 기존 보유 설치권을 서버 수량(골드 전용)으로 한 번만 옮김
create or replace function public.worldmap_migrate_legacy(p_uid uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inv jsonb;
begin
  update public.worldmap_players set legacy_migrated = true
  where user_id = p_uid and not legacy_migrated returning inventory into v_inv;
  if not found then return; end if;
  insert into public.worldmap_items (user_id, item, qty)
  select p_uid, k.item, greatest(0, least(30, coalesce((v_inv->>k.key)::numeric, 0)))::integer
  from (values ('TREE_LEGACY','seeds'), ('MINE_LEGACY','mines'), ('HARBOR_LEGACY','harbors')) k(item, key)
  on conflict (user_id, item) do nothing;
end;
$$;

create or replace function public.worldmap_place_legacy_structure(p_type text, p_lat double precision, p_lng double precision)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_type text := upper(p_type);
  s public.worldmap_structures%rowtype;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  if v_type is null or v_type not in ('TREE','MINE','HARBOR') or p_lat is null or p_lng is null then
    return jsonb_build_object('ok', false, 'error', '설치할 수 없습니다.');
  end if;
  perform 1 from public.worldmap_players where user_id = v_uid for update;
  perform public.worldmap_migrate_legacy(v_uid);
  if (select count(*) from public.worldmap_structures where user_id = v_uid) >= 30 then
    return jsonb_build_object('ok', false, 'error', '시설은 최대 30개입니다.');
  end if;
  update public.worldmap_items set qty = qty - 1 where user_id = v_uid and item = v_type || '_LEGACY' and qty > 0;
  if not found then return jsonb_build_object('ok', false, 'error', '설치권이 없습니다. 상점에서 GP 시설을 구매하세요.'); end if;
  insert into public.worldmap_structures (user_id, struct_type, lat, lng)
  values (v_uid, v_type, p_lat, p_lng) returning * into s;
  return jsonb_build_object('ok', true, 'structure', to_jsonb(s), 'items', public.worldmap_items_json(v_uid));
end;
$$;

-- 상태 불러오기·저장 재정의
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

  perform public.worldmap_migrate_legacy(v_uid);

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
    'items', public.worldmap_items_json(v_uid),
    'structures', (
      select coalesce(jsonb_agg(row_to_json(s)), '[]'::jsonb)
      from (
        select *
        from public.worldmap_structures
        where user_id = v_uid
        order by created_at desc
        limit 40
      ) s
    )
  );
end;
$$;

create or replace function public.worldmap_save_state(p_state jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  v_delta bigint := coalesce((p_state->>'gold_delta')::bigint, 0);
  v_used bigint;
  v_gold bigint;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  -- 골드는 증감분만 반영. 증가분은 하루 20,000까지
  select case when client_gold_date = v_today then client_gold_today else 0 end
  into v_used from public.worldmap_players where user_id = v_uid for update;
  if v_delta > 0 then
    v_delta := least(v_delta, greatest(0, 20000 - v_used));
    v_used := v_used + v_delta;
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
      gold            = greatest(0, gold + v_delta),
      client_gold_date  = v_today,
      client_gold_today = v_used,
      equipped_weapon = coalesce(nullif(p_state->>'equipped_weapon', ''), equipped_weapon),
      equipped_armor  = coalesce(nullif(p_state->>'equipped_armor', ''), equipped_armor),
      owned_gear      = coalesce(p_state->'owned_gear', owned_gear),
      inventory       = coalesce(p_state->'inventory', inventory),
      last_lat        = coalesce((p_state->>'last_lat')::double precision, last_lat),
      last_lng        = coalesce((p_state->>'last_lng')::double precision, last_lng),
      total_kills     = greatest(total_kills, coalesce((p_state->>'total_kills')::integer, total_kills)),
      total_chests    = greatest(total_chests, coalesce((p_state->>'total_chests')::integer, total_chests)),
      updated_at      = now()
  where user_id = v_uid
  returning gold into v_gold;

  return jsonb_build_object('ok', true, 'gold', v_gold);
end;
$$;

revoke all on function public.worldmap_accrue(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.worldmap_apply_raid(uuid, integer, timestamptz) from public, anon, authenticated;
revoke all on function public.worldmap_sync_territory() from public, anon;
revoke all on function public.worldmap_resolve_raid(uuid, integer) from public, anon;
revoke all on function public.worldmap_items_json(uuid) from public, anon, authenticated;
revoke all on function public.worldmap_buy_item(text, uuid) from public, anon;
revoke all on function public.worldmap_place_gp_structure(text, double precision, double precision) from public, anon;
revoke all on function public.worldmap_install_tower(uuid, text) from public, anon;
revoke all on function public.worldmap_repair_structure(uuid) from public, anon;
grant execute on function public.worldmap_sync_territory() to authenticated;
grant execute on function public.worldmap_resolve_raid(uuid, integer) to authenticated;
grant execute on function public.worldmap_buy_item(text, uuid) to authenticated;
grant execute on function public.worldmap_place_gp_structure(text, double precision, double precision) to authenticated;
grant execute on function public.worldmap_install_tower(uuid, text) to authenticated;
grant execute on function public.worldmap_repair_structure(uuid) to authenticated;

revoke all on function public.worldmap_migrate_legacy(uuid) from public, anon, authenticated;
revoke all on function public.worldmap_place_legacy_structure(text, double precision, double precision) from public, anon;
grant execute on function public.worldmap_place_legacy_structure(text, double precision, double precision) to authenticated;
-- 보유 수량을 확인하지 않던 예전 설치는 막음
revoke execute on function public.worldmap_place_structure(text, double precision, double precision) from public, anon, authenticated;

-- 예전 15초 수확은 자동 수익으로 대체
revoke execute on function public.worldmap_harvest_structure(uuid) from public, anon, authenticated;
