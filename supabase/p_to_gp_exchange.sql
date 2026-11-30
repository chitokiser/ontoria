-- ============================================================
-- ONETORIA P -> GP 충전 (exchange_p_to_gp) — 레벨 동일 비율 (차익 거래 방지)
--   * GP -> P : P  = ⌊GP × Lv ÷ 2,000⌋
--   * P -> GP : GP = ⌊P × 2,000 ÷ Lv⌋      ← 같은 레벨에서 왕복해도 P가 늘지 않음
--     (Lv.1: 1 P = 2,000 GP · Lv.10: 1 P = 200 GP · Lv.20: 1 P = 100 GP)
--   * 기존 고정 비율(1 P = 2,000 GP)은 Lv.2 이상에서 P→GP→P 반복으로 P가 무한히 불어나는 문제가 있어 교체
-- Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq) — 재실행해도 안전
-- ============================================================

create or replace function public.exchange_p_to_gp(p_p_amount bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_p_bal bigint;
  v_level integer;
  v_gp_divisor numeric(24,8);
  v_gp_out bigint;
  v_new_gp bigint;
  v_new_p bigint;
  v_tx_ref text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;
  if p_p_amount is null or p_p_amount <= 0 then
    return jsonb_build_object('ok', false, 'error', '충전할 P 수량을 입력해 주세요.');
  end if;

  select coalesce(value_num, 2000) into v_gp_divisor
  from public.economy_settings where key = 'gp_to_p_divisor';
  if v_gp_divisor is null or v_gp_divisor <= 0 then v_gp_divisor := 2000; end if;

  select greatest(1, coalesce(level, 1)) into v_level
  from public.onetoria_users where id = v_uid;
  v_level := greatest(1, coalesce(v_level, 1));

  select p_balance into v_p_bal
  from public.economy_accounts
  where user_id = v_uid
  for update;

  if v_p_bal is null or v_p_bal < p_p_amount then
    return jsonb_build_object('ok', false, 'error', '보유 P 잔액이 부족합니다. (보유 ' || coalesce(v_p_bal, 0)::text || ' P)');
  end if;

  v_gp_out := floor(p_p_amount::numeric * v_gp_divisor / v_level)::bigint;
  if v_gp_out <= 0 then
    return jsonb_build_object('ok', false, 'error', '지급될 GP가 1 미만입니다.');
  end if;

  v_tx_ref := 'p2gp:' || v_uid::text || ':' || extract(epoch from clock_timestamp())::text;

  update public.economy_accounts
  set p_balance = p_balance - p_p_amount,
      gp_balance = gp_balance + v_gp_out,
      gp_total_earned = gp_total_earned + v_gp_out,
      updated_at = now()
  where user_id = v_uid
  returning gp_balance, p_balance into v_new_gp, v_new_p;

  insert into public.economy_transactions (user_id, asset, tx_type, amount, counterparty, reference_id, memo)
  values
    (v_uid, 'P', 'EXCHANGE_TO_GP', -p_p_amount, 'GP_EXCHANGE', v_tx_ref,
     'Lv.' || v_level || ' P -> GP 충전 (1 P = ' || floor(v_gp_divisor / v_level)::bigint || ' GP)'),
    (v_uid, 'GP', 'EXCHANGE_FROM_P', v_gp_out, 'P_EXCHANGE', v_tx_ref, 'Lv.' || v_level || ' P -> GP 지급');

  return jsonb_build_object(
    'ok', true,
    'pSpent', p_p_amount,
    'gpEarned', v_gp_out,
    'level', v_level,
    'gpPerP', floor(v_gp_divisor / v_level),
    'gpBalance', v_new_gp,
    'pBalance', v_new_p
  );
end;
$$;

revoke all on function public.exchange_p_to_gp(bigint) from public, anon;
grant execute on function public.exchange_p_to_gp(bigint) to authenticated;

-- PostgREST 스키마 캐시 즉시 갱신 ("Could not find the function ... in the schema cache" 해결)
notify pgrst, 'reload schema';
