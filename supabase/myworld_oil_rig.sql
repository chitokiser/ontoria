-- ============================================================
-- 🛢️ 두바이유 해상 시추선 (OIL_RIG · v0.545)
--  * 관리자 전용 설치 (바다/해안 영지 허용) · 영지 거래소 매매 시 구매자에게 이전
--  * 시추선 1개당 1일 30,000 ~ 70,000 배럴(bbl) 랜덤 자동 생산
-- ============================================================

alter table public.myworld_structures
  drop constraint if exists myworld_structures_struct_type_check;

alter table public.myworld_structures
  add constraint myworld_structures_struct_type_check
  check (
    struct_type = any (array[
      'TREE'::text, 'MINE'::text, 'HARBOR'::text, 'ARCHER'::text, 'CANNON'::text,
      'GUARD'::text, 'GUARD_AXE'::text, 'GUARD_PALADIN'::text,
      'MOBILE_CANNON'::text, 'CATAPULT'::text, 'CATHEDRAL'::text,
      'STREETLIGHT'::text, 'NIGHTCLUB'::text, 'SHOP'::text, 'CORN_FARM'::text, 'OIL_RIG'::text
    ])
  );

create or replace function public.myworld_oil_harvest()
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_uid uuid := auth.uid();
  v_rig record;
  v_base timestamptz;
  v_days int;
  v_i int;
  v_harvested bigint := 0;
  v_rig_cnt int := 0;
  v_min_next_sec bigint := null;
  v_rem_sec bigint;
  v_extra jsonb;
  v_cur_oil bigint := 0;
  v_new_oil bigint := 0;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  for v_rig in
    select id, created_at, last_collect_at
    from public.myworld_structures
    where owner_id = v_uid
      and struct_type = 'OIL_RIG'
      and coalesce(is_deleted, false) = false
    for update
  loop
    v_rig_cnt := v_rig_cnt + 1;
    v_base := coalesce(v_rig.last_collect_at, v_rig.created_at, now());
    v_days := least(30, greatest(0, floor(extract(epoch from (now() - v_base)) / 86400.0)::int));

    if v_days > 0 then
      for v_i in 1..v_days loop
        v_harvested := v_harvested + (30000 + floor(random() * 40001)::int);
      end loop;
      v_base := v_base + make_interval(days => v_days);
      update public.myworld_structures
      set last_collect_at = v_base
      where id = v_rig.id;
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
    v_cur_oil := coalesce(nullif(v_extra ->> 'dubaiOilBbl', '')::bigint, 0);
    v_new_oil := v_cur_oil + v_harvested;
    if v_harvested > 0 then
      update public.myworld_players
      set extra_state = jsonb_set(coalesce(extra_state, '{}'::jsonb), '{dubaiOilBbl}', to_jsonb(v_new_oil), true),
          updated_at = now()
      where user_id = v_uid;
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'rigCount', v_rig_cnt,
    'harvestedBbl', v_harvested,
    'totalOilBbl', v_new_oil,
    'nextReadyInSec', coalesce(v_min_next_sec, 0)
  );
end;
$$;
