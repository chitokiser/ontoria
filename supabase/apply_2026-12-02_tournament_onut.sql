-- 2026-12-02 한 번에 적용: 연속 대회개설(미적용분) + ONUT 결제 + 점수 규칙
create extension if not exists pg_cron;

-- ============================================================
-- ONETORIA Recurring Weekly Tournament Auto-Creation
-- - Allows creators to schedule consecutive weekly tournaments (1..52 weeks)
-- - Minimum deposit: 1,000,000 GP PER WEEK (e.g., 4 weeks = min 4,000,000 GP upfront)
-- - Week 1 opens immediately; remaining weeks are held in server escrow and
--   automatically launched every Sunday 24:01 UTC+7 (17:01 UTC) via pg_cron
-- Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
-- ============================================================

-- 1. Recurring Tournament Schedule Table
create table if not exists public.tournament_schedules (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.onetoria_users(id) on delete cascade,
  game_id text not null,
  base_title text not null,
  weekly_prize_pool_gp bigint not null check (weekly_prize_pool_gp >= 1000000),
  total_weeks integer not null check (total_weeks >= 1 and total_weeks <= 52),
  weeks_launched integer not null default 1 check (weeks_launched >= 1),
  total_escrow_gp bigint not null check (total_escrow_gp >= 1000000),
  remaining_escrow_gp bigint not null default 0 check (remaining_escrow_gp >= 0),
  next_launch_at timestamptz not null,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'COMPLETED', 'CANCELLED')),
  created_at timestamptz not null default now()
);

create index if not exists idx_tournament_schedules_due
  on public.tournament_schedules (status, next_launch_at);

create index if not exists idx_tournament_schedules_creator
  on public.tournament_schedules (creator_id, created_at desc);

alter table public.tournament_schedules enable row level security;

drop policy if exists "Public read tournament schedules" on public.tournament_schedules;
create policy "Public read tournament schedules"
  on public.tournament_schedules for select using (true);

-- 2. Link individual weekly tournaments to their parent schedule
alter table public.tournaments
  add column if not exists schedule_id uuid references public.tournament_schedules(id) on delete set null,
  add column if not exists week_index integer not null default 1,
  add column if not exists total_weeks integer not null default 1;

-- 3. Helper: Compute upcoming Sunday 24:00 (Monday 00:00) in UTC+7 (Asia/Bangkok)
create or replace function public.onetoria_next_sunday_end(p_ref timestamptz default now())
returns timestamptz
language sql
immutable
as $$
  select ((date_trunc('week', p_ref at time zone 'Asia/Bangkok') + interval '7 days') at time zone 'Asia/Bangkok');
$$;

-- 4. RPC: Create Single or Recurring Weekly Tournament (1..52 weeks)
--    Requires >= 1,000,000 GP PER WEEK (total deposit = weekly_prize_pool_gp * weeks)
create or replace function public.create_recurring_tournament(
  p_game_id text,
  p_title text,
  p_weekly_prize_pool_gp bigint,
  p_weeks integer default 1
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_weeks integer := coalesce(p_weeks, 1);
  v_clean_title text := trim(coalesce(p_title, ''));
  v_total_deposit bigint;
  v_remaining_escrow bigint;
  v_gp_bal bigint;
  v_entry_fee bigint;
  v_week_end timestamptz;
  v_schedule_id uuid := null;
  v_tid uuid;
  v_first_title text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  if p_game_id is null or p_game_id not in (
    'tetris', 'game2048', 'suika', 'memory', 'bankpanic', 'relay',
    'billiards', 'shmup', 'arcade1942', 'bubblebobble', 'wonderboy',
    'fps3d', 'fighter', 'hexgl', 'dogfight', 'tanks'
  ) then
    return jsonb_build_object('ok', false, 'error', '지원하지 않는 게임입니다. ONETORIA 일반 게임 16종만 대회 개설이 가능합니다.');
  end if;

  if v_weeks < 1 or v_weeks > 52 then
    return jsonb_build_object('ok', false, 'error', '연속 개설 기간은 1주~52주 사이로 선택해 주세요.');
  end if;

  if p_weekly_prize_pool_gp is null or p_weekly_prize_pool_gp < 1000000 then
    return jsonb_build_object('ok', false, 'error', '주당 최소 예치금은 1,000,000 GP입니다.');
  end if;

  if length(v_clean_title) < 2 then
    return jsonb_build_object('ok', false, 'error', '대회 이름을 2자 이상 입력해 주세요.');
  end if;

  v_total_deposit := p_weekly_prize_pool_gp * v_weeks;
  v_remaining_escrow := p_weekly_prize_pool_gp * (v_weeks - 1);

  select gp_balance into v_gp_bal
  from public.economy_accounts
  where user_id = v_uid
  for update;

  if v_gp_bal is null or (v_gp_bal - v_total_deposit) < 5000 then
    return jsonb_build_object(
      'ok', false,
      'error', v_weeks || '주 연속 개설에는 총 ' || to_char(v_total_deposit, 'FM999,999,999,999') || ' GP 예치가 필요하며, 예치 후 최소 5,000 GP를 보유해야 합니다.'
    );
  end if;

  v_entry_fee := greatest(1, floor(p_weekly_prize_pool_gp / 1000.0)::bigint);
  v_week_end := public.onetoria_next_sunday_end(now());

  -- Deduct full multi-week escrow upfront atomically
  update public.economy_accounts
  set gp_balance = gp_balance - v_total_deposit,
      updated_at = now()
  where user_id = v_uid;

  if v_weeks > 1 then
    insert into public.tournament_schedules (
      creator_id, game_id, base_title, weekly_prize_pool_gp,
      total_weeks, weeks_launched, total_escrow_gp, remaining_escrow_gp,
      next_launch_at, status
    )
    values (
      v_uid, p_game_id, v_clean_title, p_weekly_prize_pool_gp,
      v_weeks, 1, v_total_deposit, v_remaining_escrow,
      v_week_end, 'ACTIVE'
    )
    returning id into v_schedule_id;

    v_first_title := v_clean_title || ' (1/' || v_weeks || '주차)';
  else
    v_first_title := v_clean_title;
  end if;

  insert into public.tournaments (
    creator_id, game_id, title, prize_pool_gp, entry_fee_gp,
    starts_at, ends_at, schedule_id, week_index, total_weeks
  )
  values (
    v_uid, p_game_id, v_first_title, p_weekly_prize_pool_gp, v_entry_fee,
    now(), v_week_end, v_schedule_id, 1, v_weeks
  )
  returning id into v_tid;

  insert into public.economy_transactions (user_id, asset, tx_type, amount, reference_id, memo)
  values (
    v_uid,
    'GP',
    'TOURNAMENT_DEPOSIT',
    -v_total_deposit,
    coalesce(v_schedule_id, v_tid)::text,
    case
      when v_weeks > 1 then '[' || v_clean_title || '] ' || v_weeks || '주 매주 자동 개설 일괄 예치 (주당 ' || p_weekly_prize_pool_gp || ' GP)'
      else '[' || v_clean_title || '] 대회 상금 예치'
    end
  );

  return jsonb_build_object(
    'ok', true,
    'tournamentId', v_tid,
    'scheduleId', v_schedule_id,
    'weeks', v_weeks,
    'weeklyPrizePoolGp', p_weekly_prize_pool_gp,
    'totalDepositGp', v_total_deposit,
    'entryFeeGp', v_entry_fee,
    'weekEndAt', v_week_end
  );
end;
$$;

grant execute on function public.create_recurring_tournament(text, text, bigint, integer) to authenticated;

-- 5. Automatic Weekly Launcher (Runs every Sunday 24:01 UTC+7 via pg_cron)
create or replace function public.launch_due_recurring_tournaments()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_s record;
  v_next_week integer;
  v_entry_fee bigint;
  v_week_start timestamptz;
  v_week_end timestamptz;
  v_launched_count integer := 0;
begin
  for v_s in (
    select *
    from public.tournament_schedules
    where status = 'ACTIVE'
      and weeks_launched < total_weeks
      and remaining_escrow_gp >= weekly_prize_pool_gp
      and next_launch_at <= now()
    for update skip locked
  ) loop
    v_next_week := v_s.weeks_launched + 1;
    v_entry_fee := greatest(1, floor(v_s.weekly_prize_pool_gp / 1000.0)::bigint);
    v_week_start := now();
    v_week_end := public.onetoria_next_sunday_end(v_week_start + interval '1 minute');

    insert into public.tournaments (
      creator_id, game_id, title, prize_pool_gp, entry_fee_gp,
      starts_at, ends_at, schedule_id, week_index, total_weeks
    )
    values (
      v_s.creator_id,
      v_s.game_id,
      v_s.base_title || ' (' || v_next_week || '/' || v_s.total_weeks || '주차)',
      v_s.weekly_prize_pool_gp,
      v_entry_fee,
      v_week_start,
      v_week_end,
      v_s.id,
      v_next_week,
      v_s.total_weeks
    );

    update public.tournament_schedules
    set weeks_launched = v_next_week,
        remaining_escrow_gp = greatest(0, remaining_escrow_gp - v_s.weekly_prize_pool_gp),
        next_launch_at = v_week_end,
        status = case when v_next_week >= total_weeks then 'COMPLETED' else 'ACTIVE' end
    where id = v_s.id;

    v_launched_count := v_launched_count + 1;
  end loop;

  return jsonb_build_object(
    'ok', true,
    'launchedTournaments', v_launched_count
  );
end;
$$;

-- 6. Upgrade get_active_tournaments() to expose recurring week_index & total_weeks
drop function if exists public.get_active_tournaments();
create or replace function public.get_active_tournaments()
returns table (
  id uuid,
  creator_id uuid,
  creator_nickname text,
  creator_level integer,
  game_id text,
  title text,
  prize_pool_gp bigint,
  entry_fee_gp bigint,
  participant_count integer,
  status text,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz,
  schedule_id uuid,
  week_index integer,
  total_weeks integer
)
language sql
security definer
set search_path = public
as $$
  select
    t.id,
    t.creator_id,
    coalesce(u.nickname, 'Player') as creator_nickname,
    coalesce(u.level, 1) as creator_level,
    t.game_id,
    t.title,
    t.prize_pool_gp,
    t.entry_fee_gp,
    t.participant_count,
    t.status,
    t.starts_at,
    t.ends_at,
    t.created_at,
    t.schedule_id,
    coalesce(t.week_index, 1) as week_index,
    coalesce(t.total_weeks, 1) as total_weeks
  from public.tournaments t
  left join public.onetoria_users u on u.id = t.creator_id
  where t.status = 'ACTIVE'
    and t.ends_at > now()
  order by t.prize_pool_gp desc, t.created_at desc;
$$;

grant execute on function public.get_active_tournaments() to anon, authenticated;

-- 7. RPC: List Current User's Active Recurring Tournament Schedules
create or replace function public.get_my_tournament_schedules()
returns table (
  id uuid,
  game_id text,
  base_title text,
  weekly_prize_pool_gp bigint,
  total_weeks integer,
  weeks_launched integer,
  remaining_escrow_gp bigint,
  next_launch_at timestamptz,
  status text
)
language sql
security definer
set search_path = public
as $$
  select
    s.id,
    s.game_id,
    s.base_title,
    s.weekly_prize_pool_gp,
    s.total_weeks,
    s.weeks_launched,
    s.remaining_escrow_gp,
    s.next_launch_at,
    s.status
  from public.tournament_schedules s
  where s.creator_id = auth.uid()
    and s.status = 'ACTIVE'
  order by s.next_launch_at asc;
$$;

grant execute on function public.get_my_tournament_schedules() to authenticated;

-- 8. Schedule Automatic Weekly Launch via pg_cron (Every Sunday 24:01 UTC+7 = 17:01 UTC)
do $$
begin
  perform cron.unschedule('onetoria-recurring-tournament-launcher');
exception when others then
  null;
end $$;

select cron.schedule(
  'onetoria-recurring-tournament-launcher',
  '1 17 * * 0',
  $$select public.launch_due_recurring_tournaments();$$
);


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
