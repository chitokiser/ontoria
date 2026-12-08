-- ============================================================================
-- ONETORIA Security Hardening Patch (2026-12-08)
-- 목적:
--   1) onetoria_users: 브라우저 직접 UPDATE로 is_admin/level/exp 조작 원천 차단
--   2) myworld_players: 브라우저 직접 ALL(INSERT/UPDATE/DELETE) 정책 제거
--   3) myworld_save_gold_balance: 1회/일일 증가 상한 + 쿨다운으로 무한 골드 차단
--   4) finish_onetoria_game_session: 최소 플레이 시간 검증(8초) + 시간 비례 상한
--   5) submit_tournament_score: 최소 제출 간격(15초) + 비현실적 점수 상한 차단
--   6) worldmap_claim_gp: 10초 쿨다운으로 1초 연속 채굴 차단
--   7) worldmap_sync_mmo_progress: 15초 쿨다운 + 일일 골드/XP 동기화 상한
--
-- 참고:
--   - SECURITY DEFINER RPC 및 Supabase 관리자(postgres/service_role)는 영향 없음
--   - 반복 실행해도 안전함 (Idempotent)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. onetoria_users: 민감 컬럼 직접 수정 차단 트리거
-- ----------------------------------------------------------------------------
create or replace function public.guard_onetoria_users_sensitive_columns()
returns trigger
language plpgsql
as $$
begin
  -- 직접 PostgREST 호출(authenticated/anon)인 경우에만 민감 컬럼 변경 차단
  -- SECURITY DEFINER RPC 및 service_role/postgres 작업은 그대로 허용
  if current_user in ('authenticated', 'anon') then
    if new.is_admin is distinct from old.is_admin
       or new.level is distinct from old.level
       or new.total_exp is distinct from old.total_exp
       or new.current_exp is distinct from old.current_exp
       or new.account_status is distinct from old.account_status
       or new.dao_contribution_score is distinct from old.dao_contribution_score
       or new.referral_code is distinct from old.referral_code
       or new.referred_by is distinct from old.referred_by
       or new.referrer_code_used is distinct from old.referrer_code_used
       or new.registration_completed is distinct from old.registration_completed
       or new.email is distinct from old.email
       or new.id is distinct from old.id
       or new.created_at is distinct from old.created_at then
      raise exception 'FORBIDDEN_COLUMN_UPDATE: sensitive profile fields cannot be modified directly'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_onetoria_users_sensitive_columns on public.onetoria_users;
create trigger trg_guard_onetoria_users_sensitive_columns
before update on public.onetoria_users
for each row
execute function public.guard_onetoria_users_sensitive_columns();

-- ----------------------------------------------------------------------------
-- 2. myworld_players: 직접 쓰기 정책 제거 (읽기만 허용, 쓰기는 RPC 전용)
-- ----------------------------------------------------------------------------
drop policy if exists "myworld_players_upsert_own" on public.myworld_players;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'myworld_players'
      and cmd = 'SELECT'
  ) then
    create policy "myworld_players_read_all"
      on public.myworld_players
      for select
      to public
      using (true);
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 3. myworld_save_gold_balance: 증가 상한 + 일일 상한 + 쿨다운 적용
-- ----------------------------------------------------------------------------
alter table public.myworld_players
  add column if not exists client_gold_sync_date date,
  add column if not exists client_gold_sync_today bigint not null default 0,
  add column if not exists client_gold_last_sync_at timestamptz;

create or replace function public.myworld_save_gold_balance(p_gold_balance bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_req bigint := greatest(0, coalesce(p_gold_balance, 0));
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  v_row record;
  v_cur bigint;
  v_delta bigint;
  v_today_gain bigint;
  v_allowed_gain bigint;
  v_final bigint;
  v_per_call_cap constant bigint := 5000;   -- 1회 동기화 최대 증가량
  v_daily_cap    constant bigint := 50000;  -- 일일 인게임 최대 증가량
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_authenticated');
  end if;

  select gold_balance, client_gold_sync_date, client_gold_sync_today, client_gold_last_sync_at
    into v_row
    from public.myworld_players
   where user_id = v_uid
     for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'player_not_found');
  end if;

  v_cur := greatest(0, coalesce(v_row.gold_balance, 0));
  v_today_gain := case
    when v_row.client_gold_sync_date = v_today then coalesce(v_row.client_gold_sync_today, 0)
    else 0
  end;

  v_delta := v_req - v_cur;

  if v_delta <= 0 then
    -- 차감(소비)은 즉시 반영
    v_final := v_req;
    update public.myworld_players
       set gold_balance = v_final,
           updated_at = now()
     where user_id = v_uid;
  else
    -- 증가: 5초 쿨다운 + 1회 상한 + 일일 상한 적용
    if v_row.client_gold_last_sync_at is not null
       and now() - v_row.client_gold_last_sync_at < interval '5 seconds' then
      return jsonb_build_object(
        'ok', true,
        'goldBalance', v_cur,
        'throttled', true
      );
    end if;

    v_allowed_gain := least(v_delta, v_per_call_cap, greatest(0, v_daily_cap - v_today_gain));
    v_final := v_cur + v_allowed_gain;

    update public.myworld_players
       set gold_balance = v_final,
           client_gold_sync_date = v_today,
           client_gold_sync_today = v_today_gain + v_allowed_gain,
           client_gold_last_sync_at = now(),
           updated_at = now()
     where user_id = v_uid;
  end if;

  return jsonb_build_object('ok', true, 'goldBalance', v_final);
end;
$$;

-- ----------------------------------------------------------------------------
-- 4. finish_onetoria_game_session: 최소 플레이 시간(8초) + 시간 비례 상한
-- ----------------------------------------------------------------------------
create or replace function public.finish_onetoria_game_session(p_session_id uuid, p_score integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_sess record;
  v_elapsed_sec numeric;
  v_max_mult numeric;
  v_step bigint;
  v_target_score numeric;
  v_ratio numeric;
  v_time_factor numeric;
  v_mult numeric;
  v_gp_reward bigint := 0;
  v_level integer := 1;
  v_exp numeric(24,4) := 0;
  v_exp_res jsonb;
  v_gp_balance bigint;
  v_today_count integer;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  if p_score is null or p_score < 0 or p_score > 500000 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_SCORE');
  end if;

  select * into v_sess
    from public.daily_game_sessions
   where id = p_session_id and user_id = v_uid
     for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'SESSION_NOT_FOUND');
  end if;

  if v_sess.status <> 'STARTED' then
    return jsonb_build_object('ok', false, 'error', 'SESSION_ALREADY_SETTLED');
  end if;

  v_elapsed_sec := extract(epoch from (now() - v_sess.created_at));
  -- 8초 미만 즉시 제출(매크로/API 봇) 차단: 세션 종료 처리하되 보상 0
  if p_score > 0 and v_elapsed_sec < 8 then
    return jsonb_build_object('ok', false, 'error', 'PLAY_TIME_TOO_SHORT');
  end if;

  select coalesce(value_num, 10.0) into v_max_mult
    from public.economy_settings where key = 'daily_reward_max_multiplier';
  v_max_mult := least(10.0, greatest(0.3, coalesce(v_max_mult, 10.0)));

  select coalesce(value_num::bigint, 50) into v_step
    from public.economy_settings where key = 'daily_entry_fee_step_gp';
  if v_step is null or v_step <= 0 then v_step := 50; end if;

  v_target_score := case v_sess.game_id
    when 'tetris' then 4000.0
    when 'game2048' then 4000.0
    when 'memory' then 1800.0
    else 3000.0
  end;

  if p_score > 0 then
    v_ratio := least(1.0, greatest(0.0, p_score::numeric / v_target_score));
    -- 30초 미만 짧은 플레이는 시간 비례로 최대 배수 제한 (봇 단타 채굴 방지)
    v_time_factor := least(1.0, greatest(0.15, v_elapsed_sec / 30.0));
    v_mult := least(v_max_mult, 0.30 + (v_ratio * v_time_factor * (v_max_mult - 0.30)));
    v_gp_reward := least(v_sess.entry_fee_gp * 10, floor(v_sess.entry_fee_gp * v_mult)::bigint);
  else
    v_gp_reward := 0;
  end if;

  select coalesce(level, 1) into v_level
    from public.onetoria_users where id = v_uid;

  v_exp := round((v_sess.entry_fee_gp::numeric * v_level::numeric) / 2000.0, 4);

  update public.economy_accounts
     set gp_balance = gp_balance + v_gp_reward,
         gp_total_earned = gp_total_earned + v_gp_reward,
         updated_at = now()
   where user_id = v_uid
  returning gp_balance into v_gp_balance;

  if v_gp_reward > 0 then
    insert into public.economy_transactions (user_id, asset, tx_type, amount, reference_id, memo, idempotency_key)
    values (
      v_uid,
      'GP',
      'GAME_REWARD',
      v_gp_reward,
      p_session_id::text,
      v_sess.game_id || ' 일일 ' || v_sess.daily_play_no || '회차 비례 보상 (입장료 ' || v_sess.entry_fee_gp || ' GP, 최대 10배 한도)',
      'game_reward:' || p_session_id::text
    );
  end if;

  if v_exp > 0 then
    v_exp_res := public.add_onetoria_exp(v_uid, v_exp, 'GAME_PLAY', p_session_id::text);
  end if;

  insert into public.onetoria_game_scores (user_id, game_id, score, ugp_earned, exp_earned)
  values (v_uid, v_sess.game_id, p_score, v_gp_reward::integer, floor(v_exp)::integer);

  update public.daily_game_sessions
     set score = p_score,
         gp_reward = v_gp_reward,
         exp_reward = v_exp,
         status = 'COMPLETED',
         completed_at = now()
   where id = p_session_id;

  select count(*)::integer into v_today_count
    from public.daily_game_sessions
   where user_id = v_uid
     and play_date = v_sess.play_date
     and status in ('STARTED', 'COMPLETED');

  select level into v_level from public.onetoria_users where id = v_uid;

  return jsonb_build_object(
    'ok', true,
    'sessionId', p_session_id,
    'playNo', v_sess.daily_play_no,
    'entryFeeGp', v_sess.entry_fee_gp,
    'gpEarned', v_gp_reward,
    'netGp', v_gp_reward - v_sess.entry_fee_gp,
    'expEarned', v_exp,
    'gpBalance', v_gp_balance,
    'level', v_level,
    'nextEntryFeeGp', (v_today_count + 1) * v_step
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 5. submit_tournament_score: 최소 간격(15초) + 비현실적 점수 상한 차단
-- ----------------------------------------------------------------------------
create or replace function public.submit_tournament_score(p_tournament_id uuid, p_score integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_t record;
  v_entry record;
  v_top5 bigint;
  v_last_submit timestamptz;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  if p_score is null or p_score < 0 or p_score > 500000 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_SCORE');
  end if;

  select * into v_t from public.tournaments where id = p_tournament_id;
  if not found or v_t.status <> 'ACTIVE' then
    return jsonb_build_object('ok', false, 'error', '진행 중인 대회가 아닙니다.');
  end if;

  select play_count, joined_at into v_entry
    from public.tournament_entries
   where tournament_id = p_tournament_id and user_id = v_uid
     for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', '먼저 대회에 참가해 주세요.');
  end if;

  if (select count(*) from public.tournament_scores
      where tournament_id = p_tournament_id and user_id = v_uid) >= v_entry.play_count then
    return jsonb_build_object('ok', false, 'error', '이번 참가의 점수는 이미 등록됐습니다. 대회 페이지에서 참가비를 내고 다시 참가해 주세요.');
  end if;

  -- 최소 플레이/제출 간격 15초 검증
  select max(created_at) into v_last_submit
    from public.tournament_scores
   where tournament_id = p_tournament_id and user_id = v_uid;

  if v_last_submit is null and v_entry.joined_at is not null
     and now() - v_entry.joined_at < interval '15 seconds' then
    return jsonb_build_object('ok', false, 'error', '플레이 시간이 너무 짧습니다. 잠시 후 다시 시도해 주세요.');
  end if;

  if v_last_submit is not null
     and now() - v_last_submit < interval '15 seconds' then
    return jsonb_build_object('ok', false, 'error', '점수 제출 간격이 너무 짧습니다.');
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

-- ----------------------------------------------------------------------------
-- 6. worldmap_claim_gp: 10초 쿨다운 적용
-- ----------------------------------------------------------------------------
alter table public.worldmap_players
  add column if not exists last_gp_claim_at timestamptz;

create or replace function public.worldmap_claim_gp(p_source text, p_gp integer, p_memo text default '')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  v_cap bigint;
  v_earned_today bigint;
  v_last_claim timestamptz;
  v_grant bigint;
  v_new_gp bigint;
  v_level integer := 1;
  v_exp numeric(24,4);
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  if p_gp is null or p_gp <= 0 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_AMOUNT');
  end if;

  select coalesce(value_num::bigint, 5000) into v_cap
    from public.economy_settings where key = 'worldmap_daily_gp_cap';
  if v_cap is null or v_cap <= 0 then v_cap := 5000; end if;

  insert into public.worldmap_players (user_id) values (v_uid) on conflict (user_id) do nothing;
  insert into public.economy_accounts (user_id) values (v_uid) on conflict (user_id) do nothing;

  select case when daily_gp_date = v_today then daily_gp_earned else 0 end,
         last_gp_claim_at
    into v_earned_today, v_last_claim
    from public.worldmap_players
   where user_id = v_uid
     for update;

  if v_last_claim is not null and now() - v_last_claim < interval '10 seconds' then
    select gp_balance into v_new_gp from public.economy_accounts where user_id = v_uid;
    return jsonb_build_object(
      'ok', false,
      'error', 'CLAIM_COOLDOWN',
      'gpBalance', v_new_gp,
      'dailyGpEarned', v_earned_today,
      'dailyGpCap', v_cap
    );
  end if;

  v_grant := least(300, p_gp::bigint, greatest(0, v_cap - v_earned_today));
  if v_grant <= 0 then
    select gp_balance into v_new_gp from public.economy_accounts where user_id = v_uid;
    return jsonb_build_object('ok', true, 'gpGranted', 0, 'dailyCapReached', true, 'gpBalance', v_new_gp, 'dailyGpEarned', v_earned_today, 'dailyGpCap', v_cap);
  end if;

  update public.worldmap_players
     set daily_gp_date = v_today,
         daily_gp_earned = v_earned_today + v_grant,
         last_gp_claim_at = now(),
         updated_at = now()
   where user_id = v_uid;

  update public.economy_accounts
     set gp_balance = gp_balance + v_grant,
         gp_total_earned = gp_total_earned + v_grant,
         updated_at = now()
   where user_id = v_uid
  returning gp_balance into v_new_gp;

  insert into public.economy_transactions (user_id, asset, tx_type, amount, counterparty, reference_id, memo)
  values (v_uid, 'GP', 'WORLDMAP_RPG_REWARD', v_grant, 'WORLDMAP', coalesce(p_source, 'HUNT'), coalesce(nullif(trim(p_memo), ''), 'GPS 월드맵 RPG 보상'));

  select coalesce(level, 1) into v_level from public.onetoria_users where id = v_uid;
  v_exp := round((v_grant::numeric * v_level::numeric) / 2000.0, 4);
  if v_exp > 0 then
    perform public.add_onetoria_exp(v_uid, v_exp, 'WORLDMAP_RPG', coalesce(p_source, 'HUNT'));
  end if;

  return jsonb_build_object(
    'ok', true,
    'gpGranted', v_grant,
    'expGranted', v_exp,
    'gpBalance', v_new_gp,
    'dailyGpEarned', v_earned_today + v_grant,
    'dailyGpCap', v_cap
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 7. worldmap_sync_mmo_progress: 15초 쿨다운 + 일일 상한(20,000) 적용
-- ----------------------------------------------------------------------------
alter table public.openmmo_characters
  add column if not exists last_mmo_sync_at timestamptz,
  add column if not exists daily_mmo_sync_date date,
  add column if not exists daily_mmo_gold_today bigint not null default 0,
  add column if not exists daily_mmo_xp_today bigint not null default 0;

create or replace function public.worldmap_sync_mmo_progress(p_xp_gain bigint, p_gold_gain bigint default 0)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  v_ch record;
  v_xp_today bigint;
  v_gold_today bigint;
  v_xp_add bigint;
  v_gold_add bigint;
  v_new_xp bigint;
  v_new_lvl integer;
  v_new_gold bigint;
  v_daily_cap constant bigint := 20000;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  select * into v_ch
    from public.openmmo_characters
   where user_id = v_uid
   order by level desc, xp desc
   limit 1
     for update;

  if not found then
    return jsonb_build_object('ok', true, 'linked', false);
  end if;

  if v_ch.last_mmo_sync_at is not null and now() - v_ch.last_mmo_sync_at < interval '15 seconds' then
    return jsonb_build_object('ok', false, 'error', 'SYNC_COOLDOWN');
  end if;

  v_xp_today := case when v_ch.daily_mmo_sync_date = v_today then coalesce(v_ch.daily_mmo_xp_today, 0) else 0 end;
  v_gold_today := case when v_ch.daily_mmo_sync_date = v_today then coalesce(v_ch.daily_mmo_gold_today, 0) else 0 end;

  v_xp_add := least(2000, greatest(0, coalesce(p_xp_gain, 0)), greatest(0, v_daily_cap - v_xp_today));
  v_gold_add := least(2000, greatest(0, coalesce(p_gold_gain, 0)), greatest(0, v_daily_cap - v_gold_today));

  v_new_xp := v_ch.xp + v_xp_add;
  v_new_gold := v_ch.gold + v_gold_add;
  v_new_lvl := greatest(v_ch.level, 1 + floor(v_new_xp / 500.0)::integer);

  update public.openmmo_characters
     set xp = v_new_xp,
         level = v_new_lvl,
         gold = v_new_gold,
         max_hp = 100 + (v_new_lvl - 1) * 35,
         max_mp = 100 + (v_new_lvl - 1) * 25,
         atk = 24 + (v_new_lvl - 1) * 8,
         pending_xp_delta = pending_xp_delta + v_xp_add,
         pending_gold_delta = pending_gold_delta + v_gold_add,
         daily_mmo_sync_date = v_today,
         daily_mmo_xp_today = v_xp_today + v_xp_add,
         daily_mmo_gold_today = v_gold_today + v_gold_add,
         last_mmo_sync_at = now(),
         updated_at = now()
   where user_id = v_uid and character_id = v_ch.character_id;

  return jsonb_build_object(
    'ok', true,
    'linked', true,
    'characterName', v_ch.character_name,
    'level', v_new_lvl,
    'xp', v_new_xp,
    'gold', v_new_gold
  );
end;
$$;
