-- ============================================================
-- 대회 개설 = 상금 GP 예치 + ONUT 소각(OnutBurn, opBNB) 동시 결제
-- Supabase SQL Editor에서 실행 (여러 번 실행해도 안전)
-- 주의: 이전 SQL(economy_*.sql, tournament_recurring_weekly.sql)을 다시 실행하면
--       직접 호출 권한이 되살아나므로 이 파일을 이어서 다시 실행해야 합니다.
-- ============================================================

create table if not exists public.onut_tournament_payments (
  tx_hash text primary key,
  user_id uuid not null references public.onetoria_users(id),
  payer_wallet text not null,
  onut_amount bigint not null check (onut_amount > 0),
  result jsonb,
  created_at timestamptz not null default now()
);

alter table public.onut_tournament_payments enable row level security;
revoke all on public.onut_tournament_payments from anon, authenticated;

-- ONUT 소각 전에 GP 잔고 등을 미리 검사 (변경 없음)
create or replace function public.onut_tournament_preflight(
  p_user_id uuid,
  p_title text,
  p_weekly_prize_pool_gp bigint,
  p_weeks integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_gp bigint;
begin
  if p_weeks is null or p_weeks < 1 or p_weeks > 52 then
    return jsonb_build_object('ok', false, 'error', '연속 개설 기간은 1주~52주 사이로 선택해 주세요.');
  end if;
  if p_weekly_prize_pool_gp is null or p_weekly_prize_pool_gp < 1000000 then
    return jsonb_build_object('ok', false, 'error', '주당 최소 예치금은 1,000,000 GP입니다.');
  end if;
  if length(trim(coalesce(p_title, ''))) < 2 then
    return jsonb_build_object('ok', false, 'error', '대회 이름을 2자 이상 입력해 주세요.');
  end if;

  select gp_balance into v_gp from public.economy_accounts where user_id = p_user_id;
  if v_gp is null or v_gp - p_weekly_prize_pool_gp * p_weeks < 5000 then
    return jsonb_build_object('ok', false, 'error', 'GP가 부족합니다. 총 예치금 외에 5,000 GP가 남아야 합니다.');
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

-- 확인된 소각 결제 1건당 대회 1건 개설 (서버 전용)
create or replace function public.create_tournament_with_onut(
  p_user_id uuid,
  p_tx_hash text,
  p_payer_wallet text,
  p_onut_amount bigint,
  p_game_id text,
  p_title text,
  p_weekly_prize_pool_gp bigint,
  p_weeks integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_result jsonb;
  v_prev public.onut_tournament_payments%rowtype;
begin
  insert into public.onut_tournament_payments (tx_hash, user_id, payer_wallet, onut_amount)
  values (lower(p_tx_hash), p_user_id, p_payer_wallet, p_onut_amount)
  on conflict (tx_hash) do nothing;

  if not found then
    select * into v_prev from public.onut_tournament_payments where tx_hash = lower(p_tx_hash);
    if v_prev.user_id = p_user_id then
      return v_prev.result || jsonb_build_object('alreadyCreated', true);
    end if;
    return jsonb_build_object('ok', false, 'error', '이미 사용된 결제입니다.');
  end if;

  -- 기존 개설 함수가 auth.uid()를 쓰므로 이 트랜잭션 안에서만 해당 유저로 지정
  perform set_config('request.jwt.claim.sub', p_user_id::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', p_user_id, 'role', 'authenticated')::text, true);

  v_result := public.create_recurring_tournament(p_game_id, p_title, p_weekly_prize_pool_gp, p_weeks);

  if coalesce((v_result->>'ok')::boolean, false) then
    update public.onut_tournament_payments set result = v_result where tx_hash = lower(p_tx_hash);
  else
    -- 개설 실패: 결제 기록을 지워 같은 결제로 다시 시도할 수 있게 함
    delete from public.onut_tournament_payments where tx_hash = lower(p_tx_hash);
  end if;

  return v_result;
end;
$$;

revoke all on function public.onut_tournament_preflight(uuid, text, bigint, integer) from public, anon, authenticated;
revoke all on function public.create_tournament_with_onut(uuid, text, text, bigint, text, text, bigint, integer) from public, anon, authenticated;
grant execute on function public.onut_tournament_preflight(uuid, text, bigint, integer) to service_role;
grant execute on function public.create_tournament_with_onut(uuid, text, text, bigint, text, text, bigint, integer) to service_role;

-- ONUT 없이 직접 개설하는 경로 차단
revoke execute on function public.create_recurring_tournament(text, text, bigint, integer) from public, anon, authenticated;
revoke execute on function public.create_tournament(text, text, bigint) from public, anon, authenticated;
