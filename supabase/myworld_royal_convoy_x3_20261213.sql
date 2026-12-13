-- ============================================================================
-- 왕의 진상품 수레 난이도 ×3 (2026-12-13 · v0.355 · 적용자: Claude)
--  모든 유닛 체력 ×3 (공격력 ×3 은 클라이언트 royal-convoy.js 에서 적용)
--   마차        12,500,000 → 37,500,000
--   호위대장      4,000,000 → 12,000,000  (등장 기준: 마차 50% = 6,250,000 → 18,750,000)
--   말 ×6          250,000 →    750,000
--   창기병 ×4      400,000 →  1,200,000
--   도끼 광전사×4  300,000 →    900,000
--   마차 궁수 ×4   200,000 →    600,000
--   성기사 ×4      750,000 →  2,250,000
--  클라이언트(assets/js/myworld/royal-convoy.js)의 GUARD_DEFS·RC_CART_HP·RC_CAPTAIN_HP 와 반드시 같은 값.
--  재실행해도 안전합니다.
-- ============================================================================
begin;

alter table public.myworld_royal_convoys
  alter column cart_hp set default 37500000,
  alter column captain_hp set default 12000000,
  alter column horse_hp set default '[750000,750000,750000,750000,750000,750000]'::jsonb,
  alter column guard_hp set default '[1200000,1200000,1200000,1200000,900000,900000,900000,900000,600000,600000,600000,600000,2250000,2250000,2250000,2250000]'::jsonb;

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
    if position('v_cart <= 6250000' in d) > 0 then
      execute replace(d, 'v_cart <= 6250000', 'v_cart <= 18750000');
    elsif position('v_cart <= 18750000' in d) = 0 then
      raise exception 'myworld_royal_convoy_hit: 호위대장 등장 기준 줄을 찾지 못했습니다';
    end if;
  end loop;
end;
$$;

-- 아직 출발 전인 행렬이 있으면 새 체력으로 맞춤 (진행 중·종료된 행렬은 건드리지 않음)
update public.myworld_royal_convoys
   set cart_hp = 37500000,
       captain_hp = 12000000,
       horse_hp = '[750000,750000,750000,750000,750000,750000]'::jsonb,
       guard_hp = '[1200000,1200000,1200000,1200000,900000,900000,900000,900000,600000,600000,600000,600000,2250000,2250000,2250000,2250000]'::jsonb
 where status = 'scheduled';

commit;
