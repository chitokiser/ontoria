-- ============================================================
-- ONETORIA 마이월드 — 🏆 주간 시즌 랭킹 & 패권 칭호 (매주 일요일 24:00 UTC+7 결산)
-- 적용자: Claude (2026-12-03)
-- Run in Supabase SQL Editor (Project: onetoria)
--
-- 3개 부문 (주간: 월 00:00 ~ 일 23:59:59, Asia/Bangkok = UTC+7)
--   territories : 최다 영지 제국왕   (결산 시점 보유 영지 수)
--   power       : 최고 레벨 최강자   (결산 시점 레벨 → 경험치 순)
--   boss        : 주간 보스 딜량왕   (그 주에 출현한 월드 보스 누적 딜량 합)
-- 결산: 각 부문 Top 3 → myworld_season_awards 기록 (주·부문·순위당 1행, 멱등)
--   보상: 1위 50,000 골드 + 보호주문서 2 / 2위 30,000 + 1 / 3위 15,000 + 1  (myworld_claim_season_reward 로 수령)
--   칭호: 직전 결산 주의 Top 3 = 이번 주 챔피언 (머리 위 왕관·오라, 성 깃발) — 다음 결산까지 유지
-- 결산은 pg_cron(일 17:00 UTC) + 클라이언트가 보드를 불러올 때(myworld_season_board) 미결산 주를 자동 결산하는 이중 안전장치.
-- 의존: myworld_players(user_id, char_name, level, exp, gold_balance), myworld_territories(owner_id),
--       myworld_world_bosses(id, spawned_at), myworld_boss_damage(boss_id, user_id, char_name, total_damage)
-- ============================================================

create table if not exists public.myworld_season_awards (
  week_start date not null,               -- 결산 대상 주의 월요일 (UTC+7)
  category text not null check (category in ('territories', 'power', 'boss')),
  rank smallint not null check (rank between 1 and 3),
  user_id uuid not null references public.onetoria_users(id) on delete cascade,
  char_name text not null default '',
  score bigint not null default 0,
  gold_reward bigint not null default 0,
  scroll_reward integer not null default 0,
  claimed_at timestamptz,
  settled_at timestamptz not null default now(),
  primary key (week_start, category, rank)
);

create index if not exists idx_myworld_season_awards_user on public.myworld_season_awards (user_id, claimed_at);

alter table public.myworld_season_awards enable row level security;
drop policy if exists "myworld_season_awards_read_all" on public.myworld_season_awards;
create policy "myworld_season_awards_read_all" on public.myworld_season_awards for select using (true);

-- 이번 주 월요일 (UTC+7)
create or replace function public.myworld_season_week_start(p_at timestamptz default now())
returns date
language sql
stable
as $$
  select (date_trunc('week', p_at at time zone 'Asia/Bangkok'))::date
$$;

-- 부문별 순위 (p_week_start 주 기준, 상위 p_limit 명)
create or replace function public.myworld_season_rank(p_category text, p_week_start date, p_limit integer default 10)
returns table (user_id uuid, char_name text, score bigint)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_from timestamptz := (p_week_start::timestamp) at time zone 'Asia/Bangkok';
  v_to   timestamptz := ((p_week_start + 7)::timestamp) at time zone 'Asia/Bangkok';
begin
  if p_category = 'territories' then
    return query
      select t.owner_id, coalesce(max(p.char_name), max(t.owner_name)), count(*)::bigint
        from myworld_territories t
        left join myworld_players p on p.user_id = t.owner_id
       where t.owner_id is not null
       group by t.owner_id
       order by count(*) desc, max(t.conquered_at) asc
       limit p_limit;
  elsif p_category = 'power' then
    return query
      select p.user_id, p.char_name, p.level::bigint
        from myworld_players p
       order by p.level desc, p.exp desc, p.updated_at asc
       limit p_limit;
  elsif p_category = 'boss' then
    return query
      select d.user_id, max(d.char_name), sum(d.total_damage)::bigint
        from myworld_boss_damage d
        join myworld_world_bosses b on b.id = d.boss_id
       where b.spawned_at >= v_from and b.spawned_at < v_to
       group by d.user_id
      having sum(d.total_damage) > 0
       order by sum(d.total_damage) desc
       limit p_limit;
  end if;
end;
$$;

-- 결산 (지난 주, 이미 결산됐으면 아무것도 하지 않음)
create or replace function public.myworld_settle_season(p_week_start date default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_week date := coalesce(p_week_start, public.myworld_season_week_start() - 7);
  v_cat text;
  v_rank integer;
  r record;
  v_gold bigint[] := array[50000, 30000, 15000];
  v_scroll integer[] := array[2, 1, 1];  -- ✨ 보호 주문서는 희귀 자원 (2026-12-04 하향: 5/3/2 → 2/1/1)
  v_count integer := 0;
begin
  -- 아직 끝나지 않은 주는 결산 불가
  if v_week + 7 > public.myworld_season_week_start() then
    return jsonb_build_object('ok', false, 'error', 'week_not_finished');
  end if;
  perform pg_advisory_xact_lock(hashtext('myworld_settle_season'));
  if exists (select 1 from myworld_season_awards where week_start = v_week) then
    return jsonb_build_object('ok', true, 'already', true, 'week_start', v_week);
  end if;
  foreach v_cat in array array['territories', 'power', 'boss'] loop
    v_rank := 0;
    for r in select * from public.myworld_season_rank(v_cat, v_week, 3) loop
      v_rank := v_rank + 1;
      insert into myworld_season_awards (week_start, category, rank, user_id, char_name, score, gold_reward, scroll_reward)
      values (v_week, v_cat, v_rank, r.user_id, coalesce(r.char_name, ''), r.score, v_gold[v_rank], v_scroll[v_rank])
      on conflict do nothing;
      v_count := v_count + 1;
    end loop;
  end loop;
  return jsonb_build_object('ok', true, 'week_start', v_week, 'awards', v_count);
end;
$$;

-- 보드: 이번 주 실시간 Top 10 × 3부문 + 현재 챔피언(직전 결산 주 Top 3) + 내 미수령 보상
create or replace function public.myworld_season_board()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_week date := public.myworld_season_week_start();
  v_last date;
  v_uid uuid := auth.uid();
begin
  perform public.myworld_settle_season(v_week - 7);  -- 미결산 지난 주 자동 결산
  select max(week_start) into v_last from myworld_season_awards;
  return jsonb_build_object(
    'ok', true,
    'week_start', v_week,
    'ends_at', ((v_week + 7)::timestamp) at time zone 'Asia/Bangkok',
    'territories', coalesce((select jsonb_agg(to_jsonb(x)) from public.myworld_season_rank('territories', v_week, 10) x), '[]'::jsonb),
    'power', coalesce((select jsonb_agg(to_jsonb(x)) from public.myworld_season_rank('power', v_week, 10) x), '[]'::jsonb),
    'boss', coalesce((select jsonb_agg(to_jsonb(x)) from public.myworld_season_rank('boss', v_week, 10) x), '[]'::jsonb),
    'champions_week', v_last,
    'champions', coalesce((select jsonb_agg(jsonb_build_object('category', a.category, 'rank', a.rank, 'user_id', a.user_id, 'char_name', a.char_name, 'score', a.score) order by a.category, a.rank)
                             from myworld_season_awards a where a.week_start = v_last), '[]'::jsonb),
    'my_awards', case when v_uid is null then '[]'::jsonb else
      coalesce((select jsonb_agg(jsonb_build_object('week_start', a.week_start, 'category', a.category, 'rank', a.rank, 'score', a.score, 'gold_reward', a.gold_reward, 'scroll_reward', a.scroll_reward) order by a.week_start desc, a.category)
                  from myworld_season_awards a where a.user_id = v_uid and a.claimed_at is null), '[]'::jsonb) end
  );
end;
$$;

-- 보상 수령: 골드는 서버에서 바로 지급, 보호주문서 수량은 돌려주어 클라이언트 소모품에 더함
create or replace function public.myworld_claim_season_reward(p_week_start date, p_category text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  a record;
  v_gold bigint;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', '로그인이 필요합니다.'); end if;
  select * into a from myworld_season_awards
   where week_start = p_week_start and category = p_category and user_id = v_uid
   for update;
  if not found then return jsonb_build_object('ok', false, 'error', '받을 시즌 보상이 없습니다.'); end if;
  if a.claimed_at is not null then return jsonb_build_object('ok', false, 'error', '이미 수령한 보상입니다.'); end if;
  update myworld_season_awards set claimed_at = now()
   where week_start = a.week_start and category = a.category and rank = a.rank;
  update myworld_players set gold_balance = coalesce(gold_balance, 0) + a.gold_reward, updated_at = now()
   where user_id = v_uid
   returning gold_balance into v_gold;
  return jsonb_build_object('ok', true, 'rank', a.rank, 'category', a.category,
    'goldReward', a.gold_reward, 'scrollReward', a.scroll_reward, 'newGoldBalance', v_gold);
end;
$$;

grant execute on function public.myworld_season_board() to anon, authenticated;
grant execute on function public.myworld_claim_season_reward(date, text) to authenticated;
revoke execute on function public.myworld_settle_season(date) from anon, authenticated;

-- 일요일 24:00 (UTC+7) = 일요일 17:00 UTC 자동 결산 (pg_cron 사용 가능 시)
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'myworld_weekly_season_settle';
    perform cron.schedule('myworld_weekly_season_settle', '1 17 * * 0', 'select public.myworld_settle_season();');
  end if;
end $$;
