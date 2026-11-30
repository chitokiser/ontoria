-- ============================================================
-- ONETORIA Daily Missions (일일 미션) + Web Push Subscriptions
--   * 매일 00:00 (UTC+7, Asia/Bangkok 기준 = daily_game_sessions 와 동일) 리셋
--   * 미션 진행도는 기존 원장(daily_game_sessions / economy_transactions)에서 자동 판정
--   * 보상은 미션당 하루 1회만 지급 (unique 제약 + idempotency_key)
--   * 보상 GP / EXP 수치는 economy_settings 에 저장 → 관리자 페이지에서 조정 가능
--   * 웹 푸시 구독은 Netlify Function(서비스 롤)만 읽고 쓸 수 있음
-- Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
-- 선행: schema.sql, economy_v1.sql, daily_game_play.sql, economy_balance_v2.sql
-- ============================================================

-- 1. 관리자 조정 가능한 미션 보상 설정
insert into public.economy_settings (key, value_num, description) values
  ('mission_enabled', 1, '일일 미션 보상 활성화 (1=켜짐, 0=꺼짐)'),
  ('mission_checkin_gp', 100, '일일 미션: 출석 체크 보상 GP'),
  ('mission_checkin_exp', 50, '일일 미션: 출석 체크 보상 EXP'),
  ('mission_play1_gp', 200, '일일 미션: 보상 게임 1판 완료 보상 GP'),
  ('mission_play1_exp', 100, '일일 미션: 보상 게임 1판 완료 보상 EXP'),
  ('mission_play3_gp', 300, '일일 미션: 보상 게임 3판 완료 보상 GP'),
  ('mission_play3_exp', 200, '일일 미션: 보상 게임 3판 완료 보상 EXP'),
  ('mission_tournament_gp', 300, '일일 미션: 유저 대회 참가 보상 GP'),
  ('mission_tournament_exp', 200, '일일 미션: 유저 대회 참가 보상 EXP'),
  ('mission_exchange_gp', 100, '일일 미션: GP → P 교환 1회 보상 GP'),
  ('mission_exchange_exp', 100, '일일 미션: GP → P 교환 1회 보상 EXP'),
  ('mission_allclear_gp', 500, '일일 미션: 5개 모두 완료 보너스 GP'),
  ('mission_allclear_exp', 300, '일일 미션: 5개 모두 완료 보너스 EXP')
on conflict (key) do nothing;

-- 2. 미션 보상 수령 기록 (유저 · 날짜 · 미션당 1회)
create table if not exists public.daily_mission_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.onetoria_users(id) on delete cascade,
  mission_date date not null default ((now() at time zone 'Asia/Bangkok')::date),
  mission_code text not null check (mission_code in ('CHECKIN', 'PLAY1', 'PLAY3', 'TOURNAMENT', 'EXCHANGE', 'ALLCLEAR')),
  gp_reward bigint not null default 0 check (gp_reward >= 0),
  exp_reward numeric(24,4) not null default 0 check (exp_reward >= 0),
  claimed_at timestamptz not null default now(),
  unique (user_id, mission_date, mission_code)
);

create index if not exists idx_daily_mission_claims_user_date
  on public.daily_mission_claims (user_id, mission_date desc);

alter table public.daily_mission_claims enable row level security;
drop policy if exists "Users read own mission claims" on public.daily_mission_claims;
create policy "Users read own mission claims"
  on public.daily_mission_claims for select using (auth.uid() = user_id);

-- 3. 내부 헬퍼: 특정 유저의 오늘 미션 진행 상태 (서비스 롤 / RPC 내부 전용)
create or replace function public._onetoria_mission_state(p_uid uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  v_day_start timestamptz := (v_today::timestamp at time zone 'Asia/Bangkok');
  v_day_end timestamptz := ((v_today + 1)::timestamp at time zone 'Asia/Bangkok');
  v_plays integer := 0;
  v_tour integer := 0;
  v_exch integer := 0;
  v_claimed text[] := '{}';
  v_set jsonb;
  v_missions jsonb;
  v_core_done integer;
begin
  select coalesce(jsonb_object_agg(key, value_num), '{}'::jsonb) into v_set
  from public.economy_settings where key like 'mission\_%';

  select count(*)::integer into v_plays
  from public.daily_game_sessions
  where user_id = p_uid and play_date = v_today and status = 'COMPLETED';

  select count(*)::integer into v_tour
  from public.economy_transactions
  where user_id = p_uid and tx_type = 'TOURNAMENT_ENTRY_FEE'
    and created_at >= v_day_start and created_at < v_day_end;

  select count(*)::integer into v_exch
  from public.economy_transactions
  where user_id = p_uid and tx_type = 'EXCHANGE_TO_P'
    and created_at >= v_day_start and created_at < v_day_end;

  select coalesce(array_agg(mission_code), '{}') into v_claimed
  from public.daily_mission_claims
  where user_id = p_uid and mission_date = v_today;

  v_core_done := (case when 'CHECKIN' = any(v_claimed) then 1 else 0 end)
               + (case when v_plays >= 1 then 1 else 0 end)
               + (case when v_plays >= 3 then 1 else 0 end)
               + (case when v_tour >= 1 then 1 else 0 end)
               + (case when v_exch >= 1 then 1 else 0 end);

  v_missions := jsonb_build_array(
    jsonb_build_object('code', 'CHECKIN', 'title', '출석 체크', 'desc', '사이트에 방문해 출석 보상을 받으세요',
      'progress', case when 'CHECKIN' = any(v_claimed) then 1 else 0 end, 'goal', 1,
      'done', true, 'claimed', 'CHECKIN' = any(v_claimed), 'link', './mypage.html#dailyMissionCard',
      'gp', coalesce((v_set->>'mission_checkin_gp')::numeric, 100), 'exp', coalesce((v_set->>'mission_checkin_exp')::numeric, 50)),
    jsonb_build_object('code', 'PLAY1', 'title', '보상 게임 1판', 'desc', '유료 보상 모드로 게임 1판 완료',
      'progress', least(v_plays, 1), 'goal', 1,
      'done', v_plays >= 1, 'claimed', 'PLAY1' = any(v_claimed), 'link', './games.html',
      'gp', coalesce((v_set->>'mission_play1_gp')::numeric, 200), 'exp', coalesce((v_set->>'mission_play1_exp')::numeric, 100)),
    jsonb_build_object('code', 'PLAY3', 'title', '보상 게임 3판', 'desc', '유료 보상 모드로 게임 3판 완료',
      'progress', least(v_plays, 3), 'goal', 3,
      'done', v_plays >= 3, 'claimed', 'PLAY3' = any(v_claimed), 'link', './games.html',
      'gp', coalesce((v_set->>'mission_play3_gp')::numeric, 300), 'exp', coalesce((v_set->>'mission_play3_exp')::numeric, 200)),
    jsonb_build_object('code', 'TOURNAMENT', 'title', '유저 대회 참가', 'desc', '진행 중인 유저 대회에 1회 참가',
      'progress', least(v_tour, 1), 'goal', 1,
      'done', v_tour >= 1, 'claimed', 'TOURNAMENT' = any(v_claimed), 'link', './tournaments.html',
      'gp', coalesce((v_set->>'mission_tournament_gp')::numeric, 300), 'exp', coalesce((v_set->>'mission_tournament_exp')::numeric, 200)),
    jsonb_build_object('code', 'EXCHANGE', 'title', 'GP → P 교환', 'desc', '마이페이지에서 GP를 P로 1회 교환',
      'progress', least(v_exch, 1), 'goal', 1,
      'done', v_exch >= 1, 'claimed', 'EXCHANGE' = any(v_claimed), 'link', './mypage.html#gpToPForm',
      'gp', coalesce((v_set->>'mission_exchange_gp')::numeric, 100), 'exp', coalesce((v_set->>'mission_exchange_exp')::numeric, 100)),
    jsonb_build_object('code', 'ALLCLEAR', 'title', '올클리어 보너스', 'desc', '위 5개 미션 보상을 모두 받으면 추가 보너스',
      'progress', (select count(*) from unnest(v_claimed) c where c in ('CHECKIN','PLAY1','PLAY3','TOURNAMENT','EXCHANGE')), 'goal', 5,
      'done', (select count(*) from unnest(v_claimed) c where c in ('CHECKIN','PLAY1','PLAY3','TOURNAMENT','EXCHANGE')) >= 5,
      'claimed', 'ALLCLEAR' = any(v_claimed), 'link', './mypage.html#dailyMissionCard',
      'gp', coalesce((v_set->>'mission_allclear_gp')::numeric, 500), 'exp', coalesce((v_set->>'mission_allclear_exp')::numeric, 300))
  );

  return jsonb_build_object(
    'ok', true,
    'enabled', coalesce((v_set->>'mission_enabled')::numeric, 1) > 0,
    'date', v_today,
    'resetsAt', v_day_end,
    'missions', v_missions,
    'claimedCount', coalesce(array_length(v_claimed, 1), 0),
    'coreDone', v_core_done,
    'unclaimedReady', (
      select count(*) from jsonb_array_elements(v_missions) m
      where (m->>'done')::boolean and not (m->>'claimed')::boolean and m->>'code' <> 'CHECKIN'
    ) + (case when 'CHECKIN' = any(v_claimed) then 0 else 1 end),
    'remaining', 6 - coalesce(array_length(v_claimed, 1), 0)
  );
end;
$$;

revoke all on function public._onetoria_mission_state(uuid) from public, anon, authenticated;

-- 4. RPC: 내 오늘의 미션 조회
create or replace function public.get_daily_missions()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;
  if not exists (select 1 from public.onetoria_users where id = v_uid and coalesce(registration_completed, true)) then
    return jsonb_build_object('ok', false, 'error', 'REGISTRATION_REQUIRED');
  end if;
  return public._onetoria_mission_state(v_uid);
end;
$$;

grant execute on function public.get_daily_missions() to authenticated;

-- 5. RPC: 미션 보상 받기 (하루 1회, 조건 충족 시에만)
create or replace function public.claim_daily_mission(p_mission_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  v_code text := upper(trim(coalesce(p_mission_code, '')));
  v_state jsonb;
  v_m jsonb;
  v_gp bigint;
  v_exp numeric(24,4);
  v_gp_balance bigint;
  v_exp_res jsonb;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;
  if not exists (select 1 from public.onetoria_users where id = v_uid and coalesce(registration_completed, true)) then
    return jsonb_build_object('ok', false, 'error', 'REGISTRATION_REQUIRED');
  end if;

  -- 동일 유저의 동시 수령 요청 직렬화
  perform pg_advisory_xact_lock(hashtextextended('mission:' || v_uid::text, 0));

  v_state := public._onetoria_mission_state(v_uid);
  if not (v_state->>'enabled')::boolean then
    return jsonb_build_object('ok', false, 'error', 'MISSIONS_DISABLED');
  end if;

  select m into v_m from jsonb_array_elements(v_state->'missions') m where m->>'code' = v_code;
  if v_m is null then
    return jsonb_build_object('ok', false, 'error', 'UNKNOWN_MISSION');
  end if;
  if (v_m->>'claimed')::boolean then
    return jsonb_build_object('ok', false, 'error', 'ALREADY_CLAIMED');
  end if;
  if not (v_m->>'done')::boolean then
    return jsonb_build_object('ok', false, 'error', 'NOT_COMPLETED');
  end if;

  v_gp := greatest(0, floor((v_m->>'gp')::numeric))::bigint;
  v_exp := greatest(0, (v_m->>'exp')::numeric);

  insert into public.daily_mission_claims (user_id, mission_date, mission_code, gp_reward, exp_reward)
  values (v_uid, v_today, v_code, v_gp, v_exp);

  if v_gp > 0 then
    update public.economy_accounts
    set gp_balance = gp_balance + v_gp,
        gp_total_earned = gp_total_earned + v_gp,
        updated_at = now()
    where user_id = v_uid
    returning gp_balance into v_gp_balance;

    insert into public.economy_transactions (user_id, asset, tx_type, amount, counterparty, reference_id, memo, idempotency_key)
    values (v_uid, 'GP', 'DAILY_MISSION', v_gp, 'MISSION', v_code, '일일 미션 보상: ' || (v_m->>'title'),
            'mission:' || v_uid::text || ':' || v_today::text || ':' || v_code);
  end if;

  if v_exp > 0 then
    v_exp_res := public.add_onetoria_exp(v_uid, v_exp, 'DAILY_MISSION', v_code);
  end if;

  return jsonb_build_object(
    'ok', true,
    'mission', v_code,
    'gpReward', v_gp,
    'expReward', v_exp,
    'gpBalance', v_gp_balance,
    'leveledUp', coalesce((v_exp_res->>'leveledUp')::boolean, false),
    'level', v_exp_res->'level',
    'state', public._onetoria_mission_state(v_uid)
  );
end;
$$;

grant execute on function public.claim_daily_mission(text) to authenticated;

-- 6. 웹 푸시 구독 (Netlify Function = 서비스 롤 전용 접근)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.onetoria_users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_sent_at timestamptz,
  fail_count integer not null default 0
);

create index if not exists idx_push_subscriptions_user on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
-- 정책 없음: anon/authenticated 는 접근 불가, service_role 만 RLS 우회로 접근

drop function if exists public.get_mission_push_targets();

-- 7. 서비스 롤 전용: 푸시 발송 대상 + 각 유저의 남은 미션 수
create or replace function public.get_mission_push_targets()
returns table (
  subscription_id uuid,
  user_id uuid,
  endpoint text,
  p256dh text,
  auth text,
  nickname text,
  remaining integer,
  ready integer,
  checked_in boolean,
  fail_count integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_state jsonb;
begin
  for r in
    select s.id, s.user_id, s.endpoint, s.p256dh, s.auth, s.fail_count, u.nickname
    from public.push_subscriptions s
    join public.onetoria_users u on u.id = s.user_id
    where s.enabled and s.fail_count < 5 and coalesce(u.registration_completed, true)
  loop
    v_state := public._onetoria_mission_state(r.user_id);
    subscription_id := r.id;
    user_id := r.user_id;
    endpoint := r.endpoint;
    p256dh := r.p256dh;
    auth := r.auth;
    nickname := r.nickname;
    fail_count := r.fail_count;
    remaining := (v_state->>'remaining')::integer;
    ready := (v_state->>'unclaimedReady')::integer;
    checked_in := exists (
      select 1 from jsonb_array_elements(v_state->'missions') m
      where m->>'code' = 'CHECKIN' and (m->>'claimed')::boolean
    );
    return next;
  end loop;
end;
$$;

revoke all on function public.get_mission_push_targets() from public, anon, authenticated;
grant execute on function public.get_mission_push_targets() to service_role;
