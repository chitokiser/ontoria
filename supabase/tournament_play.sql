-- ============================================================
-- ONETORIA Tournament Play — Submit Score & Live Leaderboard RPCs
-- Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
-- ============================================================

-- 1. Submit score for an active tournament entry (called when finishing a game launched from tournaments.html)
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
  v_new_cum bigint;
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

  if not exists (
    select 1 from public.tournament_entries
    where tournament_id = p_tournament_id and user_id = v_uid
  ) then
    return jsonb_build_object('ok', false, 'error', '먼저 대회에 참가해 주세요.');
  end if;

  update public.tournament_entries
  set cumulative_score = cumulative_score + p_score
  where tournament_id = p_tournament_id and user_id = v_uid
  returning cumulative_score into v_new_cum;

  -- Also log in onetoria_game_scores for weekly TOP5 ranking
  insert into public.onetoria_game_scores (user_id, game_id, score, ugp_earned, exp_earned)
  values (v_uid, v_t.game_id, p_score, 0, 0);

  return jsonb_build_object(
    'ok', true,
    'tournamentId', p_tournament_id,
    'gameId', v_t.game_id,
    'addedScore', p_score,
    'cumulativeScore', v_new_cum
  );
end;
$$;

grant execute on function public.submit_tournament_score(uuid, integer) to authenticated;

-- 2. Public Tournament Leaderboard RPC
create or replace function public.get_tournament_leaderboard(p_tournament_id uuid)
returns table (
  rank_num bigint,
  nickname text,
  level integer,
  cumulative_score bigint,
  play_count integer
)
language sql
security definer
set search_path = public
as $$
  select
    row_number() over (order by e.cumulative_score desc, e.joined_at asc) as rank_num,
    u.nickname,
    u.level,
    e.cumulative_score,
    e.play_count
  from public.tournament_entries e
  join public.onetoria_users u on u.id = e.user_id
  where e.tournament_id = p_tournament_id
  order by e.cumulative_score desc, e.joined_at asc
  limit 10;
$$;

grant execute on function public.get_tournament_leaderboard(uuid) to anon, authenticated;

-- 3. Public Active Tournaments RPC (Safely includes Creator Nickname & Level without exposing private fields)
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
  created_at timestamptz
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
    t.created_at
  from public.tournaments t
  left join public.onetoria_users u on u.id = t.creator_id
  where t.status = 'ACTIVE'
  order by t.prize_pool_gp desc, t.created_at desc
  limit 20;
$$;

grant execute on function public.get_active_tournaments() to anon, authenticated;
