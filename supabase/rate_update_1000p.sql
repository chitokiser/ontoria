-- ============================================================
-- ONETORIA USDT ↔ P 환율 변경 (2026.11.30)
--   * 충전 : 1 USDT 입금  → 1,000 P 지급         (usdt_to_p_rate = 1000)
--   * 출금 : 1,000 P 출금 → 0.95 USDT 수령       (p_to_usdt_divisor = 1000, p_withdraw_fee_bps = 500 → 5% 수수료)
--   * 수수료는 서버(원장)에서 차감한 순수령액(net_usdt)으로 바우처에 서명 → 온체인 컨트랙트 feeBps 는 0 유지
--   * P -> USDT 출금은 Lv.2 이상만 가능 (min_withdraw_level = 2)
--   * 모든 값은 관리자 페이지(설정)에서 조정 가능
--   * 재실행해도 안전 (이미 실행했다면 다시 한 번 실행하면 레벨 제한이 추가됨)
-- Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
-- 선행: economy_v1.sql, economy_balance_v2.sql, onchain_usdt_p_bridge.sql
-- ============================================================

-- 1. 환율 · 수수료 설정
insert into public.economy_settings (key, value_num, description) values
  ('usdt_to_p_rate', 1000, 'USDT 입금 시 P 충전 비율 (1 USDT = 1,000 P)'),
  ('p_to_usdt_divisor', 1000, 'P -> USDT 출금 환산 분모 (1,000 P = 1 USDT, 수수료 차감 전)'),
  ('p_withdraw_fee_bps', 500, 'P -> USDT 출금 수수료 (bps, 500 = 5% → 1,000 P = 0.95 USDT 수령)'),
  ('min_withdraw_level', 2, 'P -> USDT 출금 가능 최소 레벨 (Lv.2 이상)')
on conflict (key) do update
  set value_num = excluded.value_num,
      description = excluded.description,
      updated_at = now();

-- 2. RPC: P -> USDT 출금 신청 (수수료 차감 후 순수령액 기록)
create or replace function public.request_p_to_usdt(p_amount bigint, p_wallet_address text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_p_bal bigint;
  v_divisor numeric(24,8);
  v_fee_bps numeric(24,8);
  v_min_p bigint;
  v_min_level integer;
  v_level integer;
  v_gross numeric(24,6);
  v_fee numeric(24,6);
  v_usdt numeric(24,6);
  v_order_id uuid;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  select value_num into v_divisor from public.economy_settings where key = 'p_to_usdt_divisor';
  select value_num into v_fee_bps from public.economy_settings where key = 'p_withdraw_fee_bps';
  select value_num::bigint into v_min_p from public.economy_settings where key = 'min_p_withdraw';
  v_divisor := coalesce(nullif(v_divisor, 0), 1000);
  v_fee_bps := least(greatest(coalesce(v_fee_bps, 500), 0), 5000);
  v_min_p := coalesce(v_min_p, 500);

  select value_num::integer into v_min_level from public.economy_settings where key = 'min_withdraw_level';
  v_min_level := greatest(coalesce(v_min_level, 2), 1);
  select coalesce(level, 1) into v_level from public.onetoria_users where id = v_uid;
  if coalesce(v_level, 1) < v_min_level then
    return jsonb_build_object(
      'ok', false,
      'error', 'P → USDT 출금은 Lv.' || v_min_level || ' 이상부터 가능합니다. (현재 Lv.' || coalesce(v_level, 1) || ')',
      'code', 'LEVEL_TOO_LOW',
      'minLevel', v_min_level,
      'level', coalesce(v_level, 1)
    );
  end if;

  if p_amount is null or p_amount < v_min_p then
    return jsonb_build_object('ok', false, 'error', '최소 USDT 출금 신청 수량은 ' || v_min_p::text || ' P입니다.');
  end if;

  if length(trim(coalesce(p_wallet_address, ''))) < 10 then
    return jsonb_build_object('ok', false, 'error', '수취할 opBNB/BSC 지갑 주소를 입력해 주세요.');
  end if;

  select p_balance into v_p_bal
  from public.economy_accounts
  where user_id = v_uid
  for update;

  if v_p_bal is null or v_p_bal < p_amount then
    return jsonb_build_object('ok', false, 'error', '보유 P 잔액이 부족합니다.');
  end if;

  v_gross := trunc(p_amount::numeric / v_divisor, 6);
  v_usdt := trunc(p_amount::numeric / v_divisor * (10000 - v_fee_bps) / 10000, 6);
  v_fee := v_gross - v_usdt;

  if v_usdt <= 0 then
    return jsonb_build_object('ok', false, 'error', '출금 수령액이 0 USDT 입니다. 수량을 늘려 주세요.');
  end if;

  update public.economy_accounts
  set p_balance = p_balance - p_amount,
      p_locked = p_locked + p_amount,
      updated_at = now()
  where user_id = v_uid;

  insert into public.exchange_orders (user_id, p_amount, divisor, net_usdt, wallet_address, network, status)
  values (v_uid, p_amount, v_divisor, v_usdt, trim(p_wallet_address), 'opBNB', 'PENDING')
  returning id into v_order_id;

  insert into public.economy_transactions (user_id, asset, tx_type, amount, counterparty, reference_id, memo)
  values (v_uid, 'P', 'USDT_WITHDRAW_LOCK', -p_amount, 'USDT_ESCROW', v_order_id::text,
          'USDT 출금 신청 잠금 (수령 ' || v_usdt::text || ' USDT · 수수료 ' || v_fee::text || ' USDT)');

  return jsonb_build_object(
    'ok', true,
    'orderId', v_order_id,
    'grossUsdt', v_gross,
    'feeUsdt', v_fee,
    'feeBps', v_fee_bps,
    'netUsdt', v_usdt,
    'divisor', v_divisor
  );
end;
$$;

grant execute on function public.request_p_to_usdt(bigint, text) to authenticated;
