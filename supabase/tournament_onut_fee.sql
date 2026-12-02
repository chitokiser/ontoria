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

-- ============================================================
-- 대회 점수 = 참가자별 높은 점수 5개 합산 (5판 미만이어도 시상 대상)
-- tournament_play.sql을 다시 실행하면 전체 합산으로 되돌아갑니다.
-- ============================================================

create table if not exists public.tournament_scores (
  id bigint generated always as identity primary key,
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  user_id uuid not null references public.onetoria_users(id) on delete cascade,
  score integer not null check (score >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_tournament_scores_top
  on public.tournament_scores (tournament_id, user_id, score desc);

alter table public.tournament_scores enable row level security;
revoke all on public.tournament_scores from anon, authenticated;

-- cumulative_score에 TOP5 합계를 저장하므로 순위·정산 함수는 그대로 사용
create or replace function public.submit_tournament_score(
  p_tournament_id uuid,
  p_score integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_t record;
  v_top5 bigint;
  v_paid integer;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  if p_score is null or p_score < 0 or p_score > 10000000 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_SCORE');
  end if;

  select * into v_t from public.tournaments where id = p_tournament_id;
  if not found or v_t.status <> 'ACTIVE' then
    return jsonb_build_object('ok', false, 'error', '진행 중인 대회가 아닙니다.');
  end if;

  -- 동시에 제출돼도 합계가 어긋나지 않도록 참가 행을 잠금
  select play_count into v_paid from public.tournament_entries
  where tournament_id = p_tournament_id and user_id = v_uid
  for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', '먼저 대회에 참가해 주세요.');
  end if;

  -- 참가비 1번 = 점수 1개 (play_count = 참가비를 낸 횟수)
  if (select count(*) from public.tournament_scores
      where tournament_id = p_tournament_id and user_id = v_uid) >= v_paid then
    return jsonb_build_object('ok', false, 'error', '이번 참가의 점수는 이미 등록됐습니다. 대회 페이지에서 참가비를 내고 다시 참가해 주세요.');
  end if;

  insert into public.tournament_scores (tournament_id, user_id, score)
  values (p_tournament_id, v_uid, p_score);

  select coalesce(sum(s.score), 0) into v_top5
  from (
    select score from public.tournament_scores
    where tournament_id = p_tournament_id and user_id = v_uid
    order by score desc
    limit 5
  ) s;

  update public.tournament_entries
  set cumulative_score = v_top5
  where tournament_id = p_tournament_id and user_id = v_uid;

  insert into public.onetoria_game_scores (user_id, game_id, score, ugp_earned, exp_earned)
  values (v_uid, v_t.game_id, p_score, 0, 0);

  return jsonb_build_object(
    'ok', true,
    'tournamentId', p_tournament_id,
    'gameId', v_t.game_id,
    'addedScore', p_score,
    'cumulativeScore', v_top5
  );
end;
$$;

grant execute on function public.submit_tournament_score(uuid, integer) to authenticated;
