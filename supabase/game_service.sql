-- ============================================================
-- ONETORIA Game Service — Scores, UGP Reward Engine & Leaderboard
-- Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
-- ============================================================

-- 1. Game Scores Table
create table if not exists public.onetoria_game_scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.onetoria_users(id) on delete cascade,
  game_id text not null,
  score integer not null check (score >= 0),
  ugp_earned integer not null default 0,
  exp_earned integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_onetoria_game_scores_game_score
  on public.onetoria_game_scores (game_id, score desc);

create index if not exists idx_onetoria_game_scores_user
  on public.onetoria_game_scores (user_id, created_at desc);

alter table public.onetoria_game_scores enable row level security;

drop policy if exists "Public read game scores" on public.onetoria_game_scores;
create policy "Public read game scores"
  on public.onetoria_game_scores for select
  using (true);

-- 2. Server-side Reward Engine RPC (records score, credits UGP + EXP, updates level)
create or replace function public.record_onetoria_game_result(
  p_game_id text,
  p_score integer,
  p_session_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_ugp integer;
  v_exp integer;
  v_new_exp bigint;
  v_new_level integer;
  v_new_balance bigint;
  v_idem text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  if p_score is null or p_score < 0 or p_score > 10000000 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_SCORE');
  end if;

  -- Ensure user profile & ugp_accounts exist
  insert into public.onetoria_users (id, nickname)
  values (v_uid, 'Player')
  on conflict (id) do nothing;

  insert into public.ugp_accounts (user_id)
  values (v_uid)
  on conflict (user_id) do nothing;

  -- Reward calculation by game (anti-abuse caps applied)
  if p_game_id = 'game2048' then
    v_ugp := least(300, greatest(5, floor(p_score / 40.0)::integer));
    v_exp := least(80, greatest(10, floor(p_score / 120.0)::integer));
  elsif p_game_id = 'tetris' then
    v_ugp := least(400, greatest(5, floor(p_score / 25.0)::integer));
    v_exp := least(100, greatest(10, floor(p_score / 80.0)::integer));
  elsif p_game_id = 'memory' then
    v_ugp := least(250, greatest(10, floor(p_score / 10.0)::integer));
    v_exp := least(60, greatest(10, floor(p_score / 25.0)::integer));
  else
    v_ugp := least(200, greatest(5, floor(p_score / 50.0)::integer));
    v_exp := 10;
  end if;

  v_idem := coalesce(p_session_key, p_game_id || ':' || v_uid::text || ':' || extract(epoch from now())::text);

  -- Record game score
  insert into public.onetoria_game_scores (user_id, game_id, score, ugp_earned, exp_earned)
  values (v_uid, p_game_id, p_score, v_ugp, v_exp);

  -- Append immutable UGP ledger entry
  insert into public.ugp_ledger (user_id, transaction_type, amount, reference_id, source_game_id, idempotency_key)
  values (v_uid, 'GAME_REWARD', v_ugp, p_game_id, p_game_id, v_idem)
  on conflict (idempotency_key) do nothing;

  -- Credit UGP balance
  update public.ugp_accounts
  set total_earned = total_earned + v_ugp,
      available_balance = available_balance + v_ugp,
      updated_at = now()
  where user_id = v_uid
  returning available_balance into v_new_balance;

  -- Add EXP and recalculate Lv.1~Lv.7
  update public.onetoria_users
  set total_exp = total_exp + v_exp,
      updated_at = now()
  where id = v_uid
  returning total_exp into v_new_exp;

  v_new_level := case
    when v_new_exp >= 250000 then 7
    when v_new_exp >= 100000 then 6
    when v_new_exp >= 40000  then 5
    when v_new_exp >= 15000  then 4
    when v_new_exp >= 5000   then 3
    when v_new_exp >= 1000   then 2
    else 1
  end;

  update public.onetoria_users
  set level = v_new_level
  where id = v_uid;

  return jsonb_build_object(
    'ok', true,
    'ugpEarned', v_ugp,
    'expEarned', v_exp,
    'availableUGP', v_new_balance,
    'totalEXP', v_new_exp,
    'level', v_new_level
  );
end;
$$;

grant execute on function public.record_onetoria_game_result(text, integer, text) to authenticated;

-- 3. Public Leaderboard RPC (UGP Balance or Best Score per Game)
create or replace function public.get_onetoria_leaderboard(p_board text default 'ugp')
returns table (
  rank_num bigint,
  nickname text,
  level integer,
  score bigint
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_board = 'ugp' then
    return query
      select
        row_number() over (order by a.available_balance desc, u.total_exp desc) as rank_num,
        u.nickname,
        u.level,
        a.available_balance as score
      from public.ugp_accounts a
      join public.onetoria_users u on u.id = a.user_id
      where a.available_balance > 0
      order by a.available_balance desc, u.total_exp desc
      limit 20;
  else
    return query
      select
        row_number() over (order by max(s.score) desc) as rank_num,
        u.nickname,
        u.level,
        max(s.score)::bigint as score
      from public.onetoria_game_scores s
      join public.onetoria_users u on u.id = s.user_id
      where s.game_id = p_board
      group by u.id, u.nickname, u.level
      order by max(s.score) desc
      limit 20;
  end if;
end;
$$;

grant execute on function public.get_onetoria_leaderboard(text) to anon, authenticated;
