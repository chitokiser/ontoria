-- ONETORIA x OpenMMO 골드 → GP 전환 비율 변경 (2026.11.30)
--   100 Gold = 1,000,000 GP  (1 Gold = 10,000 GP)
--   관리자 페이지 설정(openmmo_gold_to_gp_rate)에서 언제든 조정 가능
insert into public.economy_settings (key, value_num, description) values
  ('openmmo_gold_to_gp_rate', 10000, 'OpenMMO 1 골드당 지급 GP (100 Gold = 1,000,000 GP)')
on conflict (key) do update
  set value_num = excluded.value_num,
      description = excluded.description,
      updated_at = now();
