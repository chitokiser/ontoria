-- ============================================================
-- ONETORIA P -> GP 충전 (exchange_p_to_gp) — 레벨 동일 비율 (차익 거래 방지)
--   * GP -> P : P  = ⌊GP × Lv ÷ 2,000⌋
--   * P -> GP : GP = ⌊P × 2,000 ÷ Lv⌋      ← 같은 레벨에서 왕복해도 P가 늘지 않음
--     (Lv.1: 1 P = 2,000 GP · Lv.10: 1 P = 200 GP · Lv.20: 1 P = 100 GP)
--   * 기존 고정 비율(1 P = 2,000 GP)은 Lv.2 이상에서 P→GP→P 반복으로 P가 무한히 불어나는 문제가 있어 교체
--   * [레벨업 어뷰징 방지] P에서 충전한 GP는 '충전 GP 풀'에 기록되고, 나중에 GP→P로 되돌릴 때
--     레벨이 올랐더라도 충전 당시 쓴 P 이상은 돌려받지 못함 (현재 레벨 비율과 충전 당시 비율 중 낮은 쪽)
--     - GP→P 교환 시 충전 GP 풀을 먼저 사용 (게임 보상 등으로 번 GP는 그 다음 · 현재 레벨 비율)
--     - 게임 입장료 · 대회 참가비로 실제 소모된 GP만큼 풀이 줄어듦 (대회 예치금은 환불될 수 있어 제외)
-- Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq) — 재실행해도 안전
-- ============================================================


-- 0. 충전 GP 풀 (P에서 전환된 GP와 그때 쓴 P를 기록)
alter table public.economy_accounts
  add column if not exists p2gp_pool_gp bigint not null default 0,
  add column if not exists p2gp_pool_p numeric(24,6) not null default 0;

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
      p2gp_pool_gp = p2gp_pool_gp + v_gp_out,
      p2gp_pool_p = p2gp_pool_p + p_p_amount,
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

-- GP -> P 교환 (충전 GP 풀 반영)
create or replace function public.exchange_gp_to_p(p_gp_amount bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_gp_bal bigint;
  v_pool_gp bigint;
  v_pool_p numeric(24,6);
  v_level integer;
  v_min_reserve bigint := 5000;
  v_gp_divisor numeric(24,8);
  v_exchangeable bigint;
  v_use_pool bigint := 0;
  v_pool_p_used numeric(24,6) := 0;
  v_p_from_pool bigint := 0;
  v_p_from_free bigint := 0;
  v_p_out bigint;
  v_tx_ref text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  select coalesce(value_num, 2000) into v_gp_divisor
  from public.economy_settings where key = 'gp_to_p_divisor';
  if v_gp_divisor is null or v_gp_divisor <= 0 then v_gp_divisor := 2000; end if;

  select gp_balance, coalesce(p2gp_pool_gp, 0), coalesce(p2gp_pool_p, 0)
  into v_gp_bal, v_pool_gp, v_pool_p
  from public.economy_accounts
  where user_id = v_uid
  for update;

  v_exchangeable := greatest(0, coalesce(v_gp_bal, 0) - v_min_reserve);
  if p_gp_amount is null or p_gp_amount <= 0 then
    return jsonb_build_object('ok', false, 'error', '교환할 GP 수량을 입력해 주세요.');
  end if;
  if p_gp_amount > v_exchangeable then
    return jsonb_build_object('ok', false, 'error', '최소 5,000 GP는 반드시 유지해야 합니다. 교환 가능 GP: ' || v_exchangeable::text);
  end if;

  select level into v_level from public.onetoria_users where id = v_uid;
  v_level := greatest(1, coalesce(v_level, 1));

  -- 1) 충전 GP 풀 먼저 사용: 현재 레벨 비율과 충전 당시 비율 중 낮은 쪽 적용 (레벨업 차익 차단)
  if v_pool_gp > 0 then
    v_use_pool := least(p_gp_amount, v_pool_gp);
    v_pool_p_used := round(v_pool_p * v_use_pool / v_pool_gp, 6);
    v_p_from_pool := least(
      floor((v_use_pool::numeric * v_level) / v_gp_divisor),
      floor(v_pool_p_used)
    )::bigint;
  end if;

  -- 2) 나머지(게임 · 대회 · 미션으로 번 GP)는 현재 레벨 비율
  v_p_from_free := floor(((p_gp_amount - v_use_pool)::numeric * v_level) / v_gp_divisor)::bigint;
  v_p_out := v_p_from_pool + v_p_from_free;

  if v_p_out <= 0 then
    return jsonb_build_object('ok', false, 'error', '지급될 P가 1 미만입니다. 더 많은 GP를 입력해 주세요.');
  end if;

  v_tx_ref := 'gp2p:' || v_uid::text || ':' || extract(epoch from clock_timestamp())::text;

  update public.economy_accounts
  set gp_balance = gp_balance - p_gp_amount,
      p_balance = p_balance + v_p_out,
      p_total_earned = p_total_earned + v_p_out,
      p2gp_pool_gp = greatest(0, p2gp_pool_gp - v_use_pool),
      p2gp_pool_p = greatest(0, p2gp_pool_p - v_pool_p_used),
      updated_at = now()
  where user_id = v_uid;

  insert into public.economy_transactions (user_id, asset, tx_type, amount, counterparty, reference_id, memo)
  values
    (v_uid, 'GP', 'EXCHANGE_TO_P', -p_gp_amount, 'P_EXCHANGE', v_tx_ref,
     'Lv.' || v_level || ' GP -> P 교환 (1/' || v_gp_divisor::bigint || ')'
       || case when v_use_pool > 0 then ' · 충전 GP ' || v_use_pool || '는 충전 당시 비율 적용' else '' end),
    (v_uid, 'P', 'EXCHANGE_FROM_GP', v_p_out, 'GP_EXCHANGE', v_tx_ref, 'Lv.' || v_level || ' GP -> P 지급');

  return jsonb_build_object(
    'ok', true,
    'gpSpent', p_gp_amount,
    'pEarned', v_p_out,
    'level', v_level,
    'gpDivisor', v_gp_divisor,
    'poolGpUsed', v_use_pool,
    'pFromPool', v_p_from_pool,
    'pFromFree', v_p_from_free,
    'poolGpLeft', greatest(0, v_pool_gp - v_use_pool)
  );
end;
$$;

grant execute on function public.exchange_gp_to_p(bigint) to authenticated;

-- 게임 입장료 · 대회 참가비로 실제 소모된 GP만큼 충전 GP 풀 차감 (풀 비율 유지)
create or replace function public._p2gp_pool_consume()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_spent bigint := floor(-new.amount)::bigint;
begin
  if new.asset = 'GP' and new.amount < 0 and new.tx_type in ('GAME_ENTRY_FEE', 'TOURNAMENT_ENTRY_FEE') then
    update public.economy_accounts
    set p2gp_pool_p = case when p2gp_pool_gp > 0
                           then greatest(0, p2gp_pool_p - round(p2gp_pool_p * least(v_spent, p2gp_pool_gp) / p2gp_pool_gp, 6))
                           else p2gp_pool_p end,
        p2gp_pool_gp = greatest(0, p2gp_pool_gp - least(v_spent, p2gp_pool_gp))
    where user_id = new.user_id and p2gp_pool_gp > 0;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_p2gp_pool_consume on public.economy_transactions;
create trigger trg_p2gp_pool_consume
  after insert on public.economy_transactions
  for each row execute function public._p2gp_pool_consume();

-- PostgREST 스키마 캐시 즉시 갱신 ("Could not find the function ... in the schema cache" 해결)
notify pgrst, 'reload schema';
