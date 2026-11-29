-- ============================================================
-- ONETORIA Weekly TOP-5 Ranking & Sunday Midnight Auto-Award System
-- - Players can play unlimited times during the week (Mon 00:00 ~ Sun 23:59:59 UTC+7)
-- - Ranking Score = Sum of player's TOP 5 highest scores in that week per game
-- - Auto-Settlement every Sunday 24:00 (UTC+7) = Sunday 17:00 UTC via pg_cron
-- - Prize Split (Economy v1.0): Top 10 (74%) + Jackpot (26%)
-- Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
-- ============================================================

-- 1. Admin-configurable weekly prize pool per game
insert into public.economy_settings (key, value_num, description) values
  ('weekly_game_prize_pool_gp', 100000, '게임별 주간 TOP5 랭킹 기본 상금 풀 (상위 10명 74% · 잭팟 26%)')
on conflict (key) do nothing;

-- 2. Weekly Ranking Settlements Table (Idempotent per week_start + game_id)
create table if not exists public.weekly_ranking_settlements (
  id uuid primary key default gen_random_uuid(),
  week_start date not null,
  game_id text not null,
  prize_pool_gp bigint not null,
  winners jsonb not null default '[]'::jsonb,
  jackpot_contrib_gp bigint not null default 0,
  settled_at timestamptz not null default now(),
  unique (week_start, game_id)
);

alter table public.weekly_ranking_settlements enable row level security;

drop policy if exists "Public read weekly ranking settlements" on public.weekly_ranking_settlements;
create policy "Public read weekly ranking settlements"
  on public.weekly_ranking_settlements for select
  using (true);

-- 3. Upgrade Public Leaderboard RPC: Current Week TOP-5 Highest Scores Sum (UTC+7)
create or replace function public.get_onetoria_leaderboard(p_board text default 'gp')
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
declare
  v_week_start_local timestamp := date_trunc('week', now() at time zone 'Asia/Bangkok');
  v_start_ts timestamptz := v_week_start_local at time zone 'Asia/Bangkok';
  v_end_ts timestamptz := (v_week_start_local + interval '7 days') at time zone 'Asia/Bangkok';
begin
  if p_board in ('gp', 'ugp') then
    return query
      select
        row_number() over (order by a.gp_balance desc, u.total_exp desc) as rank_num,
        u.nickname,
        u.level,
        a.gp_balance as score
      from public.economy_accounts a
      join public.onetoria_users u on u.id = a.user_id
      where a.gp_balance > 0
      order by a.gp_balance desc, u.total_exp desc
      limit 20;
  else
    return query
      with ranked_plays as (
        select
          s.user_id,
          s.score,
          row_number() over (partition by s.user_id order by s.score desc, s.created_at asc) as rn
        from public.onetoria_game_scores s
        where s.game_id = p_board
          and s.created_at >= v_start_ts
          and s.created_at < v_end_ts
      ),
      top5_totals as (
        select
          rp.user_id,
          sum(rp.score)::bigint as top5_score
        from ranked_plays rp
        where rp.rn <= 5
        group by rp.user_id
      )
      select
        row_number() over (order by t.top5_score desc) as rank_num,
        u.nickname,
        u.level,
        t.top5_score as score
      from top5_totals t
      join public.onetoria_users u on u.id = t.user_id
      where t.top5_score > 0
      order by t.top5_score desc
      limit 20;
  end if;
end;
$$;

grant execute on function public.get_onetoria_leaderboard(text) to anon, authenticated;

-- 4. Auto-Settlement RPC: Settles Top 10 by TOP-5 Sum for Each Game (74% Top 10 + 26% Jackpot)
create or replace function public.settle_weekly_top5_rankings(p_week_start date default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_week_start date := coalesce(
    p_week_start,
    (date_trunc('week', (now() at time zone 'Asia/Bangkok') - interval '1 day'))::date
  );
  v_start_ts timestamptz := (v_week_start::timestamp) at time zone 'Asia/Bangkok';
  v_end_ts timestamptz := ((v_week_start + interval '7 days')::timestamp) at time zone 'Asia/Bangkok';
  v_pool_gp bigint;
  v_games text[] := array['tetris', 'game2048', 'suika', 'memory', 'bankpanic', 'relay', 'billiards', 'worldmap'];
  v_pcts numeric[] := array[0.25, 0.15, 0.10, 0.06, 0.05, 0.04, 0.03, 0.025, 0.02, 0.015];
  v_game text;
  v_rec record;
  v_prize bigint;
  v_winners jsonb;
  v_jackpot_gp bigint;
  v_settled_games integer := 0;
begin
  select coalesce(value_num::bigint, 100000) into v_pool_gp
  from public.economy_settings where key = 'weekly_game_prize_pool_gp';
  if v_pool_gp is null or v_pool_gp <= 0 then v_pool_gp := 100000; end if;

  foreach v_game in array v_games loop
    -- Idempotency check: skip if already settled for this week_start + game_id
    if exists (
      select 1 from public.weekly_ranking_settlements
      where week_start = v_week_start and game_id = v_game
    ) then
      continue;
    end if;

    v_winners := '[]'::jsonb;

    for v_rec in (
      with ranked_plays as (
        select
          s.user_id,
          s.score,
          row_number() over (partition by s.user_id order by s.score desc, s.created_at asc) as rn
        from public.onetoria_game_scores s
        where s.game_id = v_game
          and s.created_at >= v_start_ts
          and s.created_at < v_end_ts
      ),
      top5_totals as (
        select
          rp.user_id,
          sum(rp.score)::bigint as top5_score,
          count(*)::integer as counted_plays
        from ranked_plays rp
        where rp.rn <= 5
        group by rp.user_id
      )
      select
        row_number() over (order by t.top5_score desc) as rnk,
        t.user_id,
        u.nickname,
        t.top5_score,
        t.counted_plays
      from top5_totals t
      join public.onetoria_users u on u.id = t.user_id
      where t.top5_score > 0
      order by t.top5_score desc
      limit 10
    ) loop
      v_prize := floor(v_pool_gp * v_pcts[v_rec.rnk])::bigint;

      insert into public.economy_accounts (user_id)
      values (v_rec.user_id)
      on conflict (user_id) do nothing;

      update public.economy_accounts
      set gp_balance = gp_balance + v_prize,
          gp_total_earned = gp_total_earned + v_prize,
          updated_at = now()
      where user_id = v_rec.user_id;

      insert into public.economy_transactions (user_id, asset, tx_type, amount, reference_id, memo, idempotency_key)
      values (
        v_rec.user_id,
        'GP',
        'WEEKLY_RANKING_PRIZE',
        v_prize,
        v_week_start::text || ':' || v_game,
        v_game || ' 주간 TOP5 랭킹 ' || v_rec.rnk || '위 자동 시상 (' || v_week_start::text || ' 주차)',
        'weekly_top5:' || v_week_start::text || ':' || v_game || ':' || v_rec.user_id::text
      )
      on conflict (idempotency_key) do nothing;

      v_winners := v_winners || jsonb_build_array(
        jsonb_build_object(
          'rank', v_rec.rnk,
          'userId', v_rec.user_id,
          'nickname', v_rec.nickname,
          'top5Score', v_rec.top5_score,
          'countedPlays', v_rec.counted_plays,
          'prizeGp', v_prize
        )
      );
    end loop;

    if jsonb_array_length(v_winners) > 0 then
      v_jackpot_gp := floor(v_pool_gp * 0.26)::bigint;

      insert into public.jackpot_ledger (source_type, amount_gp, reference_id, memo)
      values (
        'WEEKLY_PRIZE_26',
        v_jackpot_gp,
        v_week_start::text || ':' || v_game,
        v_game || ' 주간 TOP5 랭킹 정산 잭팟 26% 적립 (' || v_week_start::text || ' 주차)'
      );

      insert into public.weekly_ranking_settlements (week_start, game_id, prize_pool_gp, winners, jackpot_contrib_gp)
      values (v_week_start, v_game, v_pool_gp, v_winners, v_jackpot_gp);

      v_settled_games := v_settled_games + 1;
    end if;
  end loop;

  return jsonb_build_object(
    'ok', true,
    'weekStart', v_week_start,
    'settledGames', v_settled_games,
    'prizePoolPerGameGp', v_pool_gp
  );
end;
$$;

-- 5. Admin Manual Trigger Wrapper (with Audit Log)
create or replace function public.admin_run_weekly_settlement(p_week_start date default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean;
  v_res jsonb;
begin
  select is_admin into v_is_admin from public.onetoria_users where id = v_uid;
  if not coalesce(v_is_admin, false) then
    return jsonb_build_object('ok', false, 'error', 'ADMIN_ONLY');
  end if;

  v_res := public.settle_weekly_top5_rankings(p_week_start);

  insert into public.audit_logs (actor_id, action, target_id, details)
  values (v_uid, 'WEEKLY_TOP5_SETTLEMENT', coalesce(p_week_start::text, 'AUTO_LAST_WEEK'), v_res);

  return v_res;
end;
$$;

grant execute on function public.admin_run_weekly_settlement(date) to authenticated;

-- 6. Schedule Automatic Settlement via pg_cron: Every Sunday 24:00 (UTC+7) = Sunday 17:00 UTC
create extension if not exists pg_cron;

do $$
begin
  perform cron.unschedule('onetoria-weekly-top5-settlement');
exception when others then
  null;
end $$;

select cron.schedule(
  'onetoria-weekly-top5-settlement',
  '0 17 * * 0',
  $$select public.settle_weekly_top5_rankings();$$
);
