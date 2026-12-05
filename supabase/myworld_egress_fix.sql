-- ============================================================
-- ONETORIA 마이월드 — Egress(전송량) 절감 (v0.225)
-- 적용자: Claude (2026-12-05) · Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
--
-- 문제: 무료 플랜 Egress 5GB를 결제 주기 3일 만에 8GB 사용(161%) · 활성 유저 5명.
--   myworld_players가 Realtime 게시(publication)에 들어 있어, 위치 저장(최대 1.5초마다)마다
--   깃발 이미지·인벤토리·장비가 든 전체 행이 모든 접속자에게 전송됨 (Realtime 메시지 25만 건+).
-- 해결: 사이트 v0.225는 이 구독을 더 이상 쓰지 않음. 서버에서도 게시를 빼서,
--   예전 버전이 캐시된 브라우저가 구독해도 전송되지 않게 함. (주변 유저 위치는 기존 조회로 갱신)
-- ============================================================

do $$
begin
  if exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'myworld_players'
  ) then
    alter publication supabase_realtime drop table public.myworld_players;
  end if;
end $$;

-- 확인: 실시간 게시에 남은 마이월드 테이블 목록
select tablename from pg_publication_tables
where pubname = 'supabase_realtime' and schemaname = 'public' and tablename like 'myworld%'
order by tablename;
