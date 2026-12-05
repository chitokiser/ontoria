-- 2026-12-05 · 마이월드 6개 직업 모두 서버 저장 허용 (운영자 승인 후 프로덕션 적용 완료)
-- 증상: 기사(paladin_knight)·사제(cleric_priest)·음유시인(bard_minstrel) 캐릭터가
--       myworld_players_char_class_check 제약 위반으로 저장 거부 → 다른 유저에게 보이지 않음
alter table public.myworld_players drop constraint myworld_players_char_class_check;
alter table public.myworld_players add constraint myworld_players_char_class_check
  check (char_class in ('valkyrie_knight','valkyrie_ranger','valkyrie_mage',
                        'paladin_knight','cleric_priest','bard_minstrel'));
