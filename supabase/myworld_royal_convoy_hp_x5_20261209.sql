-- ============================================================================
-- 왕의 진상품 수레 체력 ×5 (2026-12-09 · v0.339 · 적용자: Claude)
--  혼자서도 행렬을 끝낼 수 있을 만큼 약해서 모든 유닛 체력을 5배로 올림
--   마차       2,500,000 → 12,500,000
--   호위대장     800,000 →  4,000,000  (등장 기준: 마차 50% = 1,250,000 → 6,250,000)
--   말 ×6        50,000 →    250,000
--   창기병 ×4    80,000 →    400,000
--   도끼 광전사×4 60,000 →    300,000
--   마차 궁수 ×4 40,000 →    200,000
--   성기사 ×4   150,000 →    750,000
--  클라이언트(assets/js/myworld/royal-convoy.js)의 GUARD_DEFS·RC_CART_HP·RC_CAPTAIN_HP 와 반드시 같은 값.
--  재실행해도 안전합니다.
-- ============================================================================
begin;

alter table public.myworld_royal_convoys
  alter column cart_hp set default 12500000,
  alter column captain_hp set default 4000000,
  alter column horse_hp set default '[250000,250000,250000,250000,250000,250000]'::jsonb,
  alter column guard_hp set default '[400000,400000,400000,400000,300000,300000,300000,300000,200000,200000,200000,200000,750000,750000,750000,750000]'::jsonb;

-- 호위대장 등장 기준(마차 체력 50%)을 새 체력에 맞춤: 운영 중인 함수 정의에서 그 한 줄만 교체
do $$
declare
  r record;
  d text;
begin
  for r in
    select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'myworld_royal_convoy_hit'
  loop
    d := pg_get_functiondef(r.oid);
    if position('v_cart <= 1250000' in d) > 0 then
      execute replace(d, 'v_cart <= 1250000', 'v_cart <= 6250000');
    elsif position('v_cart <= 6250000' in d) = 0 then
      raise exception 'myworld_royal_convoy_hit: 호위대장 등장 기준 줄을 찾지 못했습니다';
    end if;
  end loop;
end;
$$;

-- 아직 출발 전인 행렬이 있으면 새 체력으로 맞춤 (진행 중·종료된 행렬은 건드리지 않음)
update public.myworld_royal_convoys
   set cart_hp = 12500000,
       captain_hp = 4000000,
       horse_hp = '[250000,250000,250000,250000,250000,250000]'::jsonb,
       guard_hp = '[400000,400000,400000,400000,300000,300000,300000,300000,200000,200000,200000,200000,750000,750000,750000,750000]'::jsonb
 where status = 'scheduled';

commit;
