-- ============================================================
-- ONETORIA 마이월드 — 🏟️ 이어달리기: 📣 응원 연타 버프 + 우승 결과 비밀값 (v0.218)
-- 적용자: Claude (2026-12-05) · Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
-- 의존: supabase/myworld_relay.sql, myworld_relay_seed.sql
-- 권장 순서: 사이트 v0.218 배포 → 이 SQL 실행 (반대 순서면 몇 분간 화면 결과와 정산 결과가 다를 수 있음)
--
-- 1) 📣 응원 타임 (배팅 마감 ~ 출발 5초 전)
--    · 유저 1명은 경기당 1팀만 응원(첫 연타 때 고정) · 연타로 올린 최고 게이지 0~100을 서버에 기록
--    · 팀 버프 b = min(100, 그 팀 응원 게이지 합)  →  전력 × (1 + b/1000)  = 최대 +10% (화면에는 % 비공개)
--    · 우승 가중치 = 전력² × (1000+b)²  (정수 · 브라우저와 똑같이 계산) · 응원이 없으면 기존 공식과 같은 결과
-- 2) 🔒 우승 결과 비밀값
--    · 지금까지는 우승팀이 경기장 id·경기 번호만으로 정해져, 누구나 배팅 전에 미리 계산할 수 있었음
--    · 이제 추첨값 r을 서버 비밀값으로 만들고, 출발 4초 전(응원 마감)부터만 공개(myworld_relay_reveal)
--    · 적용 시점(cutover) 이전 경기는 기존 공식 그대로 (이미 진행된 경기 결과가 바뀌지 않음)
-- ============================================================

-- 비밀값 (RLS 켜고 정책 없음 → 클라이언트에서 읽을 수 없음)
create table if not exists public.myworld_relay_config (
  id int primary key default 1 check (id = 1),
  secret text not null,
  cutover bigint not null
);
alter table public.myworld_relay_config enable row level security;
revoke all on public.myworld_relay_config from anon, authenticated;
insert into public.myworld_relay_config (id, secret, cutover)
values (1, md5(gen_random_uuid()::text || clock_timestamp()::text || gen_random_uuid()::text), floor(extract(epoch from now()) / 600)::bigint + 2)
on conflict (id) do nothing;

-- 응원 기록 (경기당 1인 1행)
create table if not exists public.myworld_relay_cheers (
  stadium_id uuid not null references public.myworld_relay_stadiums(id) on delete cascade,
  race_no bigint not null,
  user_id uuid not null references public.onetoria_users(id) on delete cascade,
  team smallint not null check (team between 0 and 3),
  power int not null default 0 check (power between 0 and 100),
  updated_at timestamptz not null default now(),
  primary key (stadium_id, race_no, user_id)
);
alter table public.myworld_relay_cheers enable row level security;
revoke all on public.myworld_relay_cheers from anon, authenticated;

-- 추첨값 r (32bit hex) — 내부 전용
create or replace function public.myworld_relay_rhex(p_stadium uuid, p_race bigint)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case when c.id is null or p_race < c.cutover
    then substr(md5(md5(p_stadium::text || ':' || p_race::text) || ':win'), 1, 8)
    else substr(md5(c.secret || ':' || md5(p_stadium::text || ':' || p_race::text) || ':win'), 1, 8) end
  from (select 1) one left join myworld_relay_config c on c.id = 1
$$;
revoke execute on function public.myworld_relay_rhex(uuid, bigint) from public, anon, authenticated;

-- 팀별 응원 버프 0~100 — 내부 전용 (응원 마감 이후 기록만)
create or replace function public.myworld_relay_buff_arr(p_stadium uuid, p_race bigint)
returns int[]
language sql
stable
security definer
set search_path = public
as $$
  select array[
    least(100, coalesce(sum(power) filter (where team = 0), 0))::int,
    least(100, coalesce(sum(power) filter (where team = 1), 0))::int,
    least(100, coalesce(sum(power) filter (where team = 2), 0))::int,
    least(100, coalesce(sum(power) filter (where team = 3), 0))::int
  ]
  from myworld_relay_cheers
  where stadium_id = p_stadium and race_no = p_race and updated_at <= to_timestamp(p_race * 600 - 3)
$$;
revoke execute on function public.myworld_relay_buff_arr(uuid, bigint) from public, anon, authenticated;

-- 우승팀 (응원 버프 + 비밀 추첨값) · 출발 4초 전까지는 null
create or replace function public.myworld_relay_winner(p_stadium uuid, p_race bigint)
returns smallint
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  s int[] := public.myworld_relay_strengths(p_stadium, p_race);
  b int[];
  r double precision;
  w double precision[] := array[0, 0, 0, 0]::double precision[];
  tot double precision := 0;
  acc double precision := 0;
  i int;
begin
  if extract(epoch from now()) < p_race * 600 - 4 then return null; end if;
  b := public.myworld_relay_buff_arr(p_stadium, p_race);
  r := (('x' || public.myworld_relay_rhex(p_stadium, p_race))::bit(32)::bigint)::double precision / 4294967296.0;
  for i in 1..4 loop
    w[i] := (s[i]::bigint * s[i] * (1000 + b[i]) * (1000 + b[i]))::double precision;
    tot := tot + w[i];
  end loop;
  for i in 1..4 loop
    acc := acc + w[i];
    if acc >= r * tot then return (i - 1)::smallint; end if;
  end loop;
  return 3;
end;
$$;
grant execute on function public.myworld_relay_winner(uuid, bigint) to anon, authenticated;

-- 📣 응원 기록 (배팅 마감 ~ 출발 4초 전 · 첫 응원 팀 고정 · 최고 게이지만 유지)
create or replace function public.myworld_relay_cheer(p_stadium uuid, p_race bigint, p_team smallint, p_power int)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now double precision := extract(epoch from now());
  v_team smallint;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'auth'); end if;
  if p_team is null or p_team < 0 or p_team > 3 then return jsonb_build_object('ok', false, 'error', 'bad_team'); end if;
  if v_now < p_race * 600 - 62 or v_now > p_race * 600 - 4 then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if not exists (select 1 from myworld_relay_stadiums where id = p_stadium and active) then
    return jsonb_build_object('ok', false, 'error', 'inactive');
  end if;
  insert into myworld_relay_cheers as c (stadium_id, race_no, user_id, team, power, updated_at)
  values (p_stadium, p_race, v_uid, p_team, least(100, greatest(0, coalesce(p_power, 0))), now())
  on conflict (stadium_id, race_no, user_id) do update
    set power = greatest(c.power, excluded.power), updated_at = now()
    where c.team = excluded.team
  returning team into v_team;
  if v_team is null then
    select team into v_team from myworld_relay_cheers where stadium_id = p_stadium and race_no = p_race and user_id = v_uid;
    return jsonb_build_object('ok', false, 'error', 'team_locked', 'team', v_team);
  end if;
  return jsonb_build_object('ok', true, 'team', v_team);
end;
$$;
grant execute on function public.myworld_relay_cheer(uuid, bigint, smallint, int) to authenticated;

-- 결과 공개 (출발 4초 전부터): 팀별 버프 · 추첨값 · 우승팀 → 브라우저가 같은 경기를 그림
create or replace function public.myworld_relay_reveal(p_stadium uuid, p_race bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if extract(epoch from now()) < p_race * 600 - 4 then
    return jsonb_build_object('ok', false, 'error', 'too_early', 'server_now', extract(epoch from now()));
  end if;
  return jsonb_build_object('ok', true,
    'buffs', to_jsonb(public.myworld_relay_buff_arr(p_stadium, p_race)),
    'r', public.myworld_relay_rhex(p_stadium, p_race),
    'winner', public.myworld_relay_winner(p_stadium, p_race),
    'server_now', extract(epoch from now()));
end;
$$;
grant execute on function public.myworld_relay_reveal(uuid, bigint) to anon, authenticated;
