-- ============================================================
-- ONETORIA 마이월드 — 💀 현상수배(Bounty) & 복수전 시스템
-- 적용자: Claude (2026-12-03)
-- Run in Supabase SQL Editor (Project: onetoria)
--
-- 악명(infamy): 타 유저 영지 침공(점령) +15 · PvP 처치 +10 → 악명 30 이상이면 지도에 🔴 현상수배 영주로 표시
-- 현상금(bounty_gold): 악명 행위마다 시스템 현상금 자동 적립(침공 3,000 · 처치 2,000 골드) + 유저들이 직접 건 현상금
-- 사냥: 현상금이 걸린 유저를 PvP로 처치하면(서버 hp 0 확인 + 60m 이내) 누적 현상금 전액을 골드로 획득,
--       대상의 악명·현상금은 0으로 초기화
-- 복수: 누구나 악명이 있는 유저에게 자기 골드로 현상금을 추가로 걸 수 있음 (최소 1,000 골드, 서버에서 차감)
-- 의존: myworld_players(user_id, char_name, level, hp, last_lat, last_lng, gold_balance, updated_at)
-- ============================================================

create table if not exists public.myworld_bounties (
  user_id uuid primary key references public.onetoria_users(id) on delete cascade,
  char_name text not null default '',
  infamy integer not null default 0 check (infamy >= 0),
  bounty_gold bigint not null default 0 check (bounty_gold >= 0),
  posted_gold bigint not null default 0 check (posted_gold >= 0),   -- 그중 유저들이 직접 건 금액
  kills integer not null default 0,
  invasions integer not null default 0,
  updated_at timestamptz not null default now()
);
create index if not exists idx_myworld_bounties_rank on public.myworld_bounties (bounty_gold desc, infamy desc);

create table if not exists public.myworld_bounty_log (
  id bigserial primary key,
  target_id uuid not null,
  actor_id uuid,
  actor_name text not null default '',
  kind text not null check (kind in ('pvp_kill', 'invade', 'post', 'claim')),
  amount bigint not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists idx_myworld_bounty_log_target on public.myworld_bounty_log (target_id, created_at desc);

alter table public.myworld_bounties enable row level security;
alter table public.myworld_bounty_log enable row level security;
drop policy if exists "myworld_bounties_read_all" on public.myworld_bounties;
create policy "myworld_bounties_read_all" on public.myworld_bounties for select using (true);
drop policy if exists "myworld_bounty_log_read_all" on public.myworld_bounty_log;
create policy "myworld_bounty_log_read_all" on public.myworld_bounty_log for select using (true);

-- 악명 행위 기록 (자기 자신에게만 악명·현상금이 쌓이므로 조작해도 이득이 없음)
create or replace function public.myworld_bounty_event(p_kind text, p_victim uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_name text;
  v_inf integer;
  v_gold bigint;
  r record;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  if p_victim is null or p_victim = v_uid then return jsonb_build_object('ok', false, 'error', 'no_victim'); end if;
  if p_kind = 'pvp_kill' then v_inf := 10; v_gold := 2000;
  elsif p_kind = 'invade' then v_inf := 15; v_gold := 3000;
  else return jsonb_build_object('ok', false, 'error', 'bad_kind'); end if;
  -- 같은 피해자에게 1분 안에 같은 행위를 반복 기록하지 않음
  if exists (select 1 from myworld_bounty_log where target_id = v_uid and kind = p_kind
               and created_at > now() - interval '1 minute' and amount = v_gold and actor_name = p_victim::text) then
    return jsonb_build_object('ok', true, 'dup', true);
  end if;
  select char_name into v_name from myworld_players where user_id = v_uid;
  insert into myworld_bounties as b (user_id, char_name, infamy, bounty_gold, kills, invasions)
  values (v_uid, coalesce(v_name, ''), v_inf, v_gold, (p_kind = 'pvp_kill')::int, (p_kind = 'invade')::int)
  on conflict (user_id) do update set
    char_name = excluded.char_name,
    infamy = b.infamy + v_inf,
    bounty_gold = b.bounty_gold + v_gold,
    kills = b.kills + (p_kind = 'pvp_kill')::int,
    invasions = b.invasions + (p_kind = 'invade')::int,
    updated_at = now()
  returning * into r;
  insert into myworld_bounty_log (target_id, actor_id, actor_name, kind, amount)
  values (v_uid, v_uid, p_victim::text, p_kind, v_gold);
  return jsonb_build_object('ok', true, 'infamy', r.infamy, 'bounty', r.bounty_gold, 'wanted', r.infamy >= 30);
end;
$$;

-- 현상금 걸기 (복수): 내 골드에서 차감해 대상 현상금에 추가
create or replace function public.myworld_post_bounty(p_target uuid, p_amount bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_name text;
  v_gold bigint;
  r record;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', '로그인이 필요합니다.'); end if;
  if p_target is null or p_target = v_uid then return jsonb_build_object('ok', false, 'error', '자기 자신에게는 현상금을 걸 수 없습니다.'); end if;
  if p_amount is null or p_amount < 1000 then return jsonb_build_object('ok', false, 'error', '현상금은 최소 1,000 골드입니다.'); end if;
  if not exists (select 1 from myworld_bounties where user_id = p_target and infamy > 0) then
    return jsonb_build_object('ok', false, 'error', '악명(침공·PvP 처치 기록)이 있는 유저에게만 현상금을 걸 수 있습니다.');
  end if;
  update myworld_players set gold_balance = gold_balance - p_amount, updated_at = now()
   where user_id = v_uid and coalesce(gold_balance, 0) >= p_amount
   returning gold_balance, char_name into v_gold, v_name;
  if not found then return jsonb_build_object('ok', false, 'error', '골드가 부족합니다.'); end if;
  update myworld_bounties set bounty_gold = bounty_gold + p_amount, posted_gold = posted_gold + p_amount, updated_at = now()
   where user_id = p_target returning * into r;
  insert into myworld_bounty_log (target_id, actor_id, actor_name, kind, amount)
  values (p_target, v_uid, coalesce(v_name, ''), 'post', p_amount);
  return jsonb_build_object('ok', true, 'bounty', r.bounty_gold, 'newGoldBalance', v_gold);
end;
$$;

-- 현상금 수령: 대상이 서버에서 사망(hp<=0) 상태이고 마지막 위치가 60m 이내일 때 전액 획득
create or replace function public.myworld_claim_bounty(p_target uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  me record;
  tg record;
  b record;
  v_dist double precision;
  v_gold bigint;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  if p_target = v_uid then return jsonb_build_object('ok', false, 'error', 'self'); end if;
  select * into b from myworld_bounties where user_id = p_target for update;
  if not found or b.bounty_gold <= 0 then return jsonb_build_object('ok', false, 'error', 'no_bounty'); end if;
  select * into me from myworld_players where user_id = v_uid;
  select * into tg from myworld_players where user_id = p_target;
  if tg is null or coalesce(tg.hp, 1) > 0 then return jsonb_build_object('ok', false, 'error', 'target_alive'); end if;
  if tg.updated_at < now() - interval '5 minutes' then return jsonb_build_object('ok', false, 'error', 'stale'); end if;
  v_dist := sqrt(power((me.last_lat - tg.last_lat) * 111320, 2)
               + power((me.last_lng - tg.last_lng) * 111320 * cos(radians(tg.last_lat)), 2));
  if v_dist is null or v_dist > 60 then return jsonb_build_object('ok', false, 'error', 'too_far', 'distanceM', round(v_dist)); end if;
  update myworld_bounties set bounty_gold = 0, posted_gold = 0, infamy = 0, updated_at = now() where user_id = p_target;
  update myworld_players set gold_balance = coalesce(gold_balance, 0) + b.bounty_gold, updated_at = now()
   where user_id = v_uid returning gold_balance into v_gold;
  insert into myworld_bounty_log (target_id, actor_id, actor_name, kind, amount)
  values (p_target, v_uid, coalesce(me.char_name, ''), 'claim', b.bounty_gold);
  return jsonb_build_object('ok', true, 'reward', b.bounty_gold, 'targetName', b.char_name, 'newGoldBalance', v_gold);
end;
$$;

-- 현상수배 게시판: 악명 있는 유저 상위 50 (현상금 순) + 위치 + 내 상태
create or replace function public.myworld_bounty_board()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'ok', true,
    'threshold', 30,
    'list', coalesce((
      select jsonb_agg(x order by x.bounty_gold desc, x.infamy desc) from (
        select b.user_id, coalesce(p.char_name, b.char_name) as char_name, b.infamy, b.bounty_gold, b.posted_gold,
               b.kills, b.invasions, (b.infamy >= 30) as wanted, p.level, p.last_lat, p.last_lng, p.updated_at as seen_at
          from myworld_bounties b
          left join myworld_players p on p.user_id = b.user_id
         where b.infamy > 0 or b.bounty_gold > 0
         order by b.bounty_gold desc, b.infamy desc
         limit 50) x), '[]'::jsonb),
    'recent', coalesce((
      select jsonb_agg(l order by l.created_at desc) from (
        select l.target_id, coalesce(t.char_name, '') as target_name, l.actor_name, l.kind, l.amount, l.created_at
          from myworld_bounty_log l
          left join myworld_bounties t on t.user_id = l.target_id
         where l.kind in ('post', 'claim')
         order by l.created_at desc
         limit 8) l), '[]'::jsonb)
  )
$$;

grant execute on function public.myworld_bounty_board() to anon, authenticated;
grant execute on function public.myworld_bounty_event(text, uuid) to authenticated;
grant execute on function public.myworld_post_bounty(uuid, bigint) to authenticated;
grant execute on function public.myworld_claim_bounty(uuid) to authenticated;
