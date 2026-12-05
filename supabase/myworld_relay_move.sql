-- ============================================================
-- ONETORIA 마이월드 — 🏟️ 이어달리기 경기장 이전 (v0.212)
-- 적용자: Claude (2026-12-05) · Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
-- 주인만 · 옮길 자리는 내 영지 칸 · 경기 중(시작~95초)·출발 1분 전 불가 · 10분에 1번 · 무료
-- 의존: supabase/myworld_relay.sql
-- ============================================================

alter table public.myworld_relay_stadiums add column if not exists moved_at timestamptz;

create or replace function public.myworld_relay_move(p_stadium uuid, p_tile_key text, p_lat double precision, p_lng double precision)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_owner uuid;
  v_now double precision := extract(epoch from now());
  v_in_cycle double precision;
  st record;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  select * into st from myworld_relay_stadiums where id = p_stadium for update;
  if st is null or st.owner_id <> v_uid then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  select owner_id into v_owner from myworld_territories where tile_key = p_tile_key;
  if v_owner is distinct from v_uid then return jsonb_build_object('ok', false, 'error', 'not_lord'); end if;
  v_in_cycle := v_now - floor(v_now / 600) * 600;
  if st.active and (v_in_cycle < 95 or v_in_cycle > 540) then return jsonb_build_object('ok', false, 'error', 'racing'); end if;
  if st.moved_at is not null and st.moved_at > now() - interval '10 minutes' then return jsonb_build_object('ok', false, 'error', 'cooldown'); end if;
  update myworld_relay_stadiums
     set tile_key = p_tile_key, lat = p_lat, lng = p_lng, moved_at = now(), updated_at = now()
   where id = p_stadium;
  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.myworld_relay_move(uuid, text, double precision, double precision) to authenticated;
