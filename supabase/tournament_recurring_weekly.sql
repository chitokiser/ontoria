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

