-- ============================================================================
-- 왕의 진상품 보상 서버 지급 (2026-12-10 · v0.354 · 적용자: Claude)
--  문제: 수령 함수가 골드만 서버에 지급하고 💎 마정석 · ✨ 보호 주문서 · 🔱 왕실 인장 · ⭐ EXP 는
--        응답으로만 돌려줘 브라우저가 더했음 → 수령(claimed_at 기록) 직후 탭을 닫으면 이 보상이 사라짐.
--  수정: 같은 트랜잭션에서 myworld_players 에 모두 지급.
--        EXP 는 클라이언트 gainExp(rpg-system.js) 와 같은 규칙으로 레벨업까지 처리
--        (필요 EXP = floor(350 × 레벨^1.45), 레벨업마다 스탯 포인트 +5 · ❤️ 빨간 물약 +3).
--  브라우저(v0.354)는 같은 양을 화면에 더한 뒤 즉시 서버 저장 → 서버 값과 일치.
--  Supabase SQL Editor 에서 한 번 실행. 재실행해도 안전합니다.
-- ============================================================================

create or replace function public.myworld_royal_convoy_claim(p_date date default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_date date := coalesce(p_date, public.rc_today());
  c public.myworld_royal_convoys;
  en record;
  pl record;
  v_gold bigint;
  v_seals int;
  v_level int;
  v_exp bigint;
  v_ups int := 0;
  v_cons jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', '로그인이 필요합니다.'); end if;
  if v_date = public.rc_today() then perform public.rc_advance(v_date); end if;
  select * into c from myworld_royal_convoys where convoy_date = v_date;
  if not found or c.settled_at is null then return jsonb_build_object('ok', false, 'error', '아직 정산 전입니다.'); end if;
  select * into en from myworld_royal_convoy_entries where convoy_date = v_date and user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', '참가 기록이 없습니다.'); end if;
  if en.claimed_at is not null then return jsonb_build_object('ok', false, 'error', '이미 수령한 보상입니다.'); end if;
  if en.dup_blocked then
    update myworld_royal_convoy_entries set claimed_at = now() where convoy_date = v_date and user_id = v_uid;
    return jsonb_build_object('ok', false, 'error', '같은 기기·네트워크의 다른 계정이 이미 보상을 받았습니다.');
  end if;

  select level, exp, consumables into pl from myworld_players where user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', '캐릭터가 없습니다.'); end if;

  v_seals := case when c.status = 'success' then coalesce(en.seal_reward, 0) else 0 end;

  -- ⭐ EXP + 레벨업 (rpg-system.js gainExp 와 동일)
  v_level := greatest(1, coalesce(pl.level, 1));
  v_exp := greatest(0, coalesce(pl.exp, 0)) + greatest(0, coalesce(en.exp_reward, 0));
  while v_exp >= floor(350 * power(v_level, 1.45)) loop
    v_exp := v_exp - floor(350 * power(v_level, 1.45))::bigint;
    v_level := v_level + 1;
    v_ups := v_ups + 1;
  end loop;

  v_cons := coalesce(pl.consumables, '{}'::jsonb);
  v_cons := v_cons || jsonb_build_object(
    'magicStone',    floor(coalesce((v_cons ->> 'magicStone')::numeric, 0))    + coalesce(en.stone_reward, 0),
    'protectScroll', floor(coalesce((v_cons ->> 'protectScroll')::numeric, 0)) + coalesce(en.scroll_reward, 0),
    'royalSeal',     floor(coalesce((v_cons ->> 'royalSeal')::numeric, 0))     + v_seals,
    'hpPotion',      floor(coalesce((v_cons ->> 'hpPotion')::numeric, 0))      + 3 * v_ups
  );

  update myworld_royal_convoy_entries set claimed_at = now() where convoy_date = v_date and user_id = v_uid;
  update myworld_players set
    gold_balance = coalesce(gold_balance, 0) + en.gold_reward,
    consumables = v_cons,
    level = v_level,
    exp = v_exp,
    stat_points = coalesce(stat_points, 0) + 5 * v_ups,
    updated_at = now()
   where user_id = v_uid
   returning gold_balance into v_gold;

  return jsonb_build_object('ok', true, 'status', c.status, 'rank', en.rank, 'contribution', en.contribution,
    'gold', en.gold_reward, 'stones', en.stone_reward, 'scroll', en.scroll_reward,
    'seals', v_seals, 'exp', en.exp_reward, 'newGoldBalance', v_gold,
    'serverCredited', true);
end;
$$;

revoke all on function public.myworld_royal_convoy_claim(date) from public, anon;
grant execute on function public.myworld_royal_convoy_claim(date) to authenticated;
