-- ============================================================
-- 2026-12-08 · 적용자: Claude (v0.312)
-- overpass-api.de 차단 응답({"error": "...banned..."})을 "빈 타일"로 오인해
-- 2026-12-08 13:54~14:05 UTC 사이 수도 주변 180개 타일이 SEA(바다)로 공유 캐시에 저장됨.
-- 공유 캐시는 먼저 저장된 값을 180일간 유지(first-write-wins)하므로 잘못된 행을 지워야
-- 다음 접속 때 올바른 지형으로 다시 판정된다. (영지 테이블 terrain_type 은 모두 LAND 로 정상)
-- ============================================================
delete from public.myworld_tile_water
where terrain = 'SEA'
  and (paths is null or jsonb_array_length(paths) = 0)
  and terrain_at >= '2026-12-08 13:50:00+00'
  and terrain_at <  '2026-12-08 14:30:00+00';
