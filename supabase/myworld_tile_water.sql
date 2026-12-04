-- ============================================================
-- MyWorld 수로(물) 데이터 공유 캐시 — 적용자: Claude (v0.141)
--  Overpass API에서 한 번 받아온 타일(z15)의 지형 분류와 물 좌표열을
--  Supabase에 저장해 모든 플레이어가 같이 쓴다.
--   - terrain : LAND / COASTAL / RIVER / LAKE / SEA  (classifyTileTerrain 결과)
--   - paths   : [[{lat,lng,k?},...], ...]              (fetchTileWaterPaths 결과)
--  쓰기 규칙: 먼저 저장된 값을 유지(first-write-wins). 180일이 지난 값만 새 값으로 갱신.
--  테이블 직접 접근은 막고(RLS, 정책 없음) 아래 RPC로만 읽기/쓰기.
-- ============================================================

create table if not exists public.myworld_tile_water (
  tile_key    text primary key,
  terrain     text check (terrain in ('LAND','COASTAL','RIVER','LAKE','SEA')),
  terrain_at  timestamptz,
  paths       jsonb,
  paths_at    timestamptz,
  updated_by  uuid
);

alter table public.myworld_tile_water enable row level security;

-- 여러 타일 한 번에 조회 (최대 40개)
create or replace function public.myworld_tile_water_get(p_keys text[])
returns table (tile_key text, terrain text, paths jsonb)
language sql
stable
security definer
set search_path = public
as $$
  select w.tile_key, w.terrain, w.paths
  from public.myworld_tile_water w
  where w.tile_key = any (p_keys[1:40]);
$$;

-- 한 타일 저장 (terrain, paths 중 받은 것만)
create or replace function public.myworld_tile_water_put(
  p_key text,
  p_terrain text default null,
  p_paths jsonb default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return;
  end if;
  if p_key is null or p_key !~ '^15:[0-9]{1,6}:[0-9]{1,6}$' then
    raise exception 'invalid tile key';
  end if;
  if p_terrain is not null and p_terrain not in ('LAND','COASTAL','RIVER','LAKE','SEA') then
    raise exception 'invalid terrain';
  end if;
  if p_paths is not null then
    if jsonb_typeof(p_paths) <> 'array' or jsonb_array_length(p_paths) > 80 then
      raise exception 'invalid paths';
    end if;
    if pg_column_size(p_paths) > 400000 then
      raise exception 'paths too large';
    end if;
  end if;
  if p_terrain is null and p_paths is null then
    return;
  end if;

  insert into public.myworld_tile_water as w (tile_key, terrain, terrain_at, paths, paths_at, updated_by)
  values (
    p_key,
    p_terrain, case when p_terrain is not null then now() end,
    p_paths,   case when p_paths   is not null then now() end,
    auth.uid()
  )
  on conflict (tile_key) do update set
    terrain    = case when w.terrain is null or w.terrain_at < now() - interval '180 days'
                      then coalesce(excluded.terrain, w.terrain) else w.terrain end,
    terrain_at = case when excluded.terrain is not null and (w.terrain is null or w.terrain_at < now() - interval '180 days')
                      then now() else w.terrain_at end,
    paths      = case when w.paths is null or w.paths_at < now() - interval '180 days'
                      then coalesce(excluded.paths, w.paths) else w.paths end,
    paths_at   = case when excluded.paths is not null and (w.paths is null or w.paths_at < now() - interval '180 days')
                      then now() else w.paths_at end,
    updated_by = auth.uid();
end;
$$;

revoke all on function public.myworld_tile_water_get(text[]) from public;
revoke all on function public.myworld_tile_water_put(text, text, jsonb) from public;
grant execute on function public.myworld_tile_water_get(text[]) to anon, authenticated;
grant execute on function public.myworld_tile_water_put(text, text, jsonb) to authenticated;
