-- ============================================================
-- ONETORIA Tournament Default 10 NPC Leaderboard Seeding
-- - Automatically seeds 10 realistic-nickname NPC entries whenever
--   a new user tournament is created (single or recurring weekly).
-- - Stored in a separate table (tournament_npc_entries) so real
--   escrow prize settlement (settle_expired_tournaments) NEVER
--   pays real GP to NPCs.
-- - get_tournament_leaderboard() merges real players + NPCs,
--   ranks by cumulative_score DESC (real users win ties), and
--   returns TOP 10 so real players naturally push NPCs down and
--   out of the rankings as they beat NPC scores.
-- Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
-- ============================================================

-- 1. Separate NPC Entries Table (Safe from real GP payout settlement)
create table if not exists public.tournament_npc_entries (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  nickname text not null,
  level integer not null default 1 check (level >= 1),
  cumulative_score bigint not null default 0 check (cumulative_score >= 0),
  play_count integer not null default 1 check (play_count >= 1),
  created_at timestamptz not null default now()
);

create index if not exists idx_tournament_npc_entries_tid_score
  on public.tournament_npc_entries (tournament_id, cumulative_score desc);

alter table public.tournament_npc_entries enable row level security;

drop policy if exists "Public read tournament npc entries" on public.tournament_npc_entries;
create policy "Public read tournament npc entries"
  on public.tournament_npc_entries for select using (true);

-- 2. Helper Function: Seed 10 realistic NPCs for a tournament
create or replace function public.seed_tournament_npcs(p_tournament_id uuid, p_game_id text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing integer;
  v_nick_pool text[] := array[
    '별빛검사', '네온드래곤', '하늘고래', 'Kairo99', '루나스톰',
    '불꽃기사', '제로윙', 'NovaFox', '블루타이거', '민트폭풍',
    'ShadowK', '아르테미스', '레드팔콘', 'Vortex7', '은하수냥',
    '스카이워커', 'PixelAce', '골드울프', '다크피닉스', 'CyberJin',
    '썬더볼트', '미드나잇', 'AegisPro', '크림슨스타', '윈드러너',
    '코발트킹', 'HyperM', '새벽별빛', '아이언호크', '솔라블레이드'
  ];
  v_base_min integer;
  v_base_max integer;
  v_seed bigint;
  v_idx integer;
  v_nick text;
  v_lv integer;
  v_plays integer;
  v_score bigint;
  i integer;
begin
  select count(*) into v_existing
  from public.tournament_npc_entries
  where tournament_id = p_tournament_id;

  if v_existing >= 10 then
    return 0;
  end if;

  -- Game-calibrated beatable score ranges (so real players can overtake NPCs)
  case coalesce(p_game_id, '')
    when 'memory' then v_base_min := 280; v_base_max := 1850;
    when 'tetris' then v_base_min := 650; v_base_max := 4800;
    when 'game2048' then v_base_min := 700; v_base_max := 5200;
    when 'suika' then v_base_min := 550; v_base_max := 3600;
    when 'bankpanic' then v_base_min := 500; v_base_max := 3400;
    when 'relay' then v_base_min := 450; v_base_max := 3200;
    when 'billiards' then v_base_min := 500; v_base_max := 3500;
    else v_base_min := 800; v_base_max := 6200;
  end case;

  -- Deterministic hash from tournament UUID
  v_seed := abs(('x' || substr(replace(p_tournament_id::text, '-', ''), 1, 8))::bit(32)::bigint);

  for i in 1..10 loop
    v_idx := ((v_seed + i * 7) % array_length(v_nick_pool, 1)) + 1;
    v_nick := v_nick_pool[v_idx];
    v_lv := 1 + ((v_seed + i * 3) % 3); -- Lv.1 ~ Lv.3
    v_plays := 1 + ((v_seed + i * 5) % 5); -- 1 ~ 5 plays
    -- Spread 10 NPC scores evenly from low to moderate-high with slight jitter
    v_score := v_base_min
      + floor(((v_base_max - v_base_min)::numeric * (i::numeric / 10.0)))::bigint
      + (((v_seed + i * 97) % 180) - 90);
    if v_score < 100 then v_score := 100 + i * 50; end if;

    insert into public.tournament_npc_entries (tournament_id, nickname, level, cumulative_score, play_count)
    values (p_tournament_id, v_nick, v_lv, v_score, v_plays);
  end loop;

  return 10;
end;
$$;

-- 3. Trigger: Automatically seed 10 NPCs whenever a new tournament is inserted
create or replace function public.trg_fn_seed_tournament_npcs()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.seed_tournament_npcs(new.id, new.game_id);
  return new;
end;
$$;

drop trigger if exists trg_seed_tournament_npcs on public.tournaments;
create trigger trg_seed_tournament_npcs
  after insert on public.tournaments
  for each row
  execute function public.trg_fn_seed_tournament_npcs();

-- 4. Backfill 10 NPCs for all currently ACTIVE tournaments
do $$
declare
  v_t record;
begin
  for v_t in (select id, game_id from public.tournaments where status = 'ACTIVE') loop
    perform public.seed_tournament_npcs(v_t.id, v_t.game_id);
  end loop;
end $$;

-- 5. Upgrade get_tournament_leaderboard() to merge real players + NPCs (TOP 10)
--    Real players win ties (is_npc = false sorts before true) and push NPCs out as scores rise.
drop function if exists public.get_tournament_leaderboard(uuid);
create or replace function public.get_tournament_leaderboard(p_tournament_id uuid)
returns table (
  rank_num bigint,
  nickname text,
  level integer,
  cumulative_score bigint,
  play_count integer,
  is_npc boolean
)
language sql
security definer
set search_path = public
as $$
  with combined as (
    select
      coalesce(u.nickname, 'Player') as nickname,
      coalesce(u.level, 1) as level,
      e.cumulative_score,
      e.play_count,
      false as is_npc,
      e.joined_at as sort_time
    from public.tournament_entries e
    join public.onetoria_users u on u.id = e.user_id
    where e.tournament_id = p_tournament_id

    union all

    select
      n.nickname,
      n.level,
      n.cumulative_score,
      n.play_count,
      true as is_npc,
      n.created_at as sort_time
    from public.tournament_npc_entries n
    where n.tournament_id = p_tournament_id
  )
  select
    row_number() over (order by c.cumulative_score desc, c.is_npc asc, c.sort_time asc) as rank_num,
    c.nickname,
    c.level,
    c.cumulative_score,
    c.play_count,
    c.is_npc
  from combined c
  order by c.cumulative_score desc, c.is_npc asc, c.sort_time asc
  limit 10;
$$;

grant execute on function public.get_tournament_leaderboard(uuid) to anon, authenticated;

