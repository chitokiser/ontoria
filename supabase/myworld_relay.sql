-- ============================================================
-- ONETORIA 마이월드 — 🏟️ 몬스터 이어달리기 배팅 경기장 (v0.208)
-- 적용자: Claude (2026-12-05) · Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
--
-- 규칙
--  · 영주가 💎마정석 500개로 자기 영지에 경기장을 개최(1인 1경기장). 활성화하면 10분마다 경기.
--  · 경기 번호 race_no = floor(epoch초 / 600). 경기 시작 = race_no*600초. 배팅 마감 = 시작 60초 전.
--  · 몬스터 4마리 × 4팀. 우승팀은 서버·브라우저가 똑같이 계산하는 결정적 함수(myworld_relay_winner)로 정해짐
--    → 화면의 경기(반칙·역전 연출)는 그 결과로 끝나도록 연출만 함. 조작 불가.
--  · 배당(파리뮤추얼·제로섬): 판돈 합계의 10%는 경기장 영지의 현재 영주 세금, 나머지 90% + 이월 상금을
--    우승팀에 건 사람들이 건 금액 비율대로 나눠 가짐. 우승팀에 건 사람이 없으면 90%가 다음 경기 상금으로 이월.
--  · 골드 처리: 마이월드 골드는 브라우저가 잔액을 저장(myworld_save_gold_balance)하는 구조라,
--    서버는 배팅 기록·정산 금액만 계산하고 실제 차감/지급은 브라우저가 1회성 수령 RPC 결과로 반영(중복 수령 불가).
-- ============================================================

create table if not exists public.myworld_relay_stadiums (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.onetoria_users(id) on delete cascade,
  owner_name text not null default '',
  tile_key text not null,
  lat double precision not null,
  lng double precision not null,
  name text not null default '몬스터 이어달리기 경기장',
  active boolean not null default true,
  jackpot bigint not null default 0 check (jackpot >= 0),
  races_settled integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists uq_myworld_relay_stadium_owner on public.myworld_relay_stadiums (owner_id);

create table if not exists public.myworld_relay_bets (
  id bigserial primary key,
  stadium_id uuid not null references public.myworld_relay_stadiums(id) on delete cascade,
  race_no bigint not null,
  user_id uuid not null references public.onetoria_users(id) on delete cascade,
  char_name text not null default '',
  team smallint not null check (team between 0 and 3),
  amount bigint not null check (amount > 0),
  created_at timestamptz not null default now(),
  unique (stadium_id, race_no, user_id, team)
);
create index if not exists idx_myworld_relay_bets_race on public.myworld_relay_bets (stadium_id, race_no);
create index if not exists idx_myworld_relay_bets_user on public.myworld_relay_bets (user_id, created_at desc);

create table if not exists public.myworld_relay_results (
  stadium_id uuid not null references public.myworld_relay_stadiums(id) on delete cascade,
  race_no bigint not null,
  winner smallint not null,
  pool bigint not null default 0,
  tax bigint not null default 0,
  lord_id uuid,
  jackpot_in bigint not null default 0,
  jackpot_out bigint not null default 0,
  winners integer not null default 0,
  settled_at timestamptz not null default now(),
  primary key (stadium_id, race_no)
);

create table if not exists public.myworld_relay_payouts (
  stadium_id uuid not null,
  race_no bigint not null,
  user_id uuid not null,
  kind text not null default 'win' check (kind in ('win', 'tax', 'refund')),
  amount bigint not null default 0,
  claimed boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (stadium_id, race_no, user_id, kind)
);
create index if not exists idx_myworld_relay_payouts_user on public.myworld_relay_payouts (user_id, claimed);

alter table public.myworld_relay_stadiums enable row level security;
alter table public.myworld_relay_bets enable row level security;
alter table public.myworld_relay_results enable row level security;
alter table public.myworld_relay_payouts enable row level security;
drop policy if exists "relay_stadiums_read" on public.myworld_relay_stadiums;
create policy "relay_stadiums_read" on public.myworld_relay_stadiums for select using (true);
drop policy if exists "relay_bets_read" on public.myworld_relay_bets;
create policy "relay_bets_read" on public.myworld_relay_bets for select using (true);
drop policy if exists "relay_results_read" on public.myworld_relay_results;
create policy "relay_results_read" on public.myworld_relay_results for select using (true);
drop policy if exists "relay_payouts_read_own" on public.myworld_relay_payouts;
create policy "relay_payouts_read_own" on public.myworld_relay_payouts for select using (auth.uid() = user_id);

-- 결정적 우승팀 계산 (브라우저 relay 코드와 같은 공식)
--  h = md5(stadium_id || ':' || race_no)
--  팀 i 전력 s_i = 50 + (h의 i번째 바이트 % 51)   → 50~100
--  r = md5(h || ':win') 앞 8자리(32bit) / 2^32
--  가중치 w_i = s_i^2 , 누적 가중치가 r × 합계 이상이 되는 첫 팀이 우승
create or replace function public.myworld_relay_strengths(p_stadium uuid, p_race bigint)
returns int[]
language sql
immutable
as $$
  select array[
    50 + (('x' || substr(h, 1, 2))::bit(8)::int % 51),
    50 + (('x' || substr(h, 3, 2))::bit(8)::int % 51),
    50 + (('x' || substr(h, 5, 2))::bit(8)::int % 51),
    50 + (('x' || substr(h, 7, 2))::bit(8)::int % 51)
  ]
  from (select md5(p_stadium::text || ':' || p_race::text) as h) t
$$;

create or replace function public.myworld_relay_winner(p_stadium uuid, p_race bigint)
returns smallint
language plpgsql
immutable
as $$
declare
  h text := md5(p_stadium::text || ':' || p_race::text);
  s int[] := public.myworld_relay_strengths(p_stadium, p_race);
  r double precision := (('x' || substr(md5(h || ':win'), 1, 8))::bit(32)::bigint)::double precision / 4294967296.0;
  tot double precision := 0;
  acc double precision := 0;
  i int;
begin
  for i in 1..4 loop tot := tot + (s[i] * s[i])::double precision; end loop;
  for i in 1..4 loop
    acc := acc + (s[i] * s[i])::double precision;
    if acc >= r * tot then return (i - 1)::smallint; end if;
  end loop;
  return 3;
end;
$$;

-- 경기장 개최 (마정석 500개는 브라우저에서 차감 · 내 영지 칸에서만)
create or replace function public.myworld_relay_open(p_tile_key text, p_lat double precision, p_lng double precision, p_name text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_owner uuid;
  v_name text;
  r record;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  select owner_id into v_owner from myworld_territories where tile_key = p_tile_key;
  if v_owner is distinct from v_uid then return jsonb_build_object('ok', false, 'error', 'not_lord'); end if;
  if exists (select 1 from myworld_relay_stadiums where owner_id = v_uid) then
    return jsonb_build_object('ok', false, 'error', 'already');
  end if;
  select char_name into v_name from myworld_players where user_id = v_uid;
  insert into myworld_relay_stadiums (owner_id, owner_name, tile_key, lat, lng, name)
  values (v_uid, coalesce(v_name, ''), p_tile_key, p_lat, p_lng, coalesce(nullif(trim(p_name), ''), coalesce(v_name, '') || '의 몬스터 이어달리기 경기장'))
  returning * into r;
  return jsonb_build_object('ok', true, 'stadium', to_jsonb(r));
end;
$$;

-- 활성화 ON/OFF (주인만)
create or replace function public.myworld_relay_set_active(p_stadium uuid, p_active boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  update myworld_relay_stadiums set active = p_active, updated_at = now()
   where id = p_stadium and owner_id = auth.uid();
  if not found then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  return jsonb_build_object('ok', true, 'active', p_active);
end;
$$;

-- 배팅 (시작 60초 전 마감 · 1회 100~200,000 골드 · 경기당 1인 최대 500,000)
create or replace function public.myworld_relay_bet(p_stadium uuid, p_race bigint, p_team smallint, p_amount bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now double precision := extract(epoch from now());
  v_gold bigint;
  v_name text;
  v_mine bigint;
  st record;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  if p_team < 0 or p_team > 3 then return jsonb_build_object('ok', false, 'error', 'bad_team'); end if;
  if p_amount < 100 or p_amount > 200000 then return jsonb_build_object('ok', false, 'error', 'bad_amount'); end if;
  select * into st from myworld_relay_stadiums where id = p_stadium;
  if st is null or not st.active then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if v_now > p_race * 600 - 60 then return jsonb_build_object('ok', false, 'error', 'betting_closed'); end if;
  if p_race * 600 - v_now > 1260 then return jsonb_build_object('ok', false, 'error', 'too_early'); end if;
  select gold_balance, char_name into v_gold, v_name from myworld_players where user_id = v_uid;
  if coalesce(v_gold, 0) < p_amount then return jsonb_build_object('ok', false, 'error', 'gold'); end if;
  select coalesce(sum(amount), 0) into v_mine from myworld_relay_bets where stadium_id = p_stadium and race_no = p_race and user_id = v_uid;
  if v_mine + p_amount > 500000 then return jsonb_build_object('ok', false, 'error', 'limit'); end if;
  insert into myworld_relay_bets as b (stadium_id, race_no, user_id, char_name, team, amount)
  values (p_stadium, p_race, v_uid, coalesce(v_name, ''), p_team, p_amount)
  on conflict (stadium_id, race_no, user_id, team) do update set amount = b.amount + excluded.amount, created_at = now();
  return jsonb_build_object('ok', true);
end;
$$;

-- 경기 현황 (팀별 판돈 · 이월 상금 · 내 배팅 · 지난 결과)
create or replace function public.myworld_relay_state(p_stadium uuid, p_race bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  st record;
  pools jsonb;
  mine jsonb;
  hist jsonb;
  bettors int;
begin
  select * into st from myworld_relay_stadiums where id = p_stadium;
  if st is null then return jsonb_build_object('ok', false, 'error', 'no_stadium'); end if;
  select coalesce(jsonb_agg(jsonb_build_object('team', t, 'pool', coalesce(p, 0)) order by t), '[]'::jsonb) into pools
    from generate_series(0, 3) t
    left join (select team, sum(amount) p from myworld_relay_bets where stadium_id = p_stadium and race_no = p_race group by team) b on b.team = t;
  select coalesce(jsonb_agg(jsonb_build_object('team', team, 'amount', amount)), '[]'::jsonb) into mine
    from myworld_relay_bets where stadium_id = p_stadium and race_no = p_race and user_id = v_uid;
  select count(distinct user_id) into bettors from myworld_relay_bets where stadium_id = p_stadium and race_no = p_race;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.race_no desc), '[]'::jsonb) into hist
    from (select race_no, winner, pool, tax, jackpot_out, winners from myworld_relay_results where stadium_id = p_stadium order by race_no desc limit 8) x;
  return jsonb_build_object('ok', true, 'stadium', to_jsonb(st), 'pools', pools, 'mine', mine, 'bettors', bettors, 'history', hist,
    'server_now', extract(epoch from now()));
end;
$$;

-- 정산 (누구나 호출 가능 · 경기 시작 90초 후부터 · 한 번만 처리)
create or replace function public.myworld_relay_settle(p_stadium uuid, p_race bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  st record;
  v_now double precision := extract(epoch from now());
  v_winner smallint;
  v_pool bigint;
  v_tax bigint;
  v_prize bigint;
  v_win_pool bigint;
  v_lord uuid;
  v_winners int := 0;
  v_jack_out bigint := 0;
  v_paid bigint := 0;
  b record;
  v_share bigint;
begin
  if v_now < p_race * 600 + 90 then return jsonb_build_object('ok', false, 'error', 'not_finished'); end if;
  select * into st from myworld_relay_stadiums where id = p_stadium for update;
  if st is null then return jsonb_build_object('ok', false, 'error', 'no_stadium'); end if;
  if exists (select 1 from myworld_relay_results where stadium_id = p_stadium and race_no = p_race) then
    return jsonb_build_object('ok', true, 'already', true);
  end if;
  v_winner := myworld_relay_winner(p_stadium, p_race);
  select coalesce(sum(amount), 0) into v_pool from myworld_relay_bets where stadium_id = p_stadium and race_no = p_race;
  select coalesce(sum(amount), 0) into v_win_pool from myworld_relay_bets where stadium_id = p_stadium and race_no = p_race and team = v_winner;
  select owner_id into v_lord from myworld_territories where tile_key = st.tile_key;
  v_tax := floor(v_pool * 0.10);
  v_prize := (v_pool - v_tax) + st.jackpot;
  if v_pool > 0 and v_tax > 0 and v_lord is not null then
    insert into myworld_relay_payouts (stadium_id, race_no, user_id, kind, amount) values (p_stadium, p_race, v_lord, 'tax', v_tax)
    on conflict do nothing;
  end if;
  if v_win_pool > 0 then
    for b in select user_id, sum(amount) amt from myworld_relay_bets where stadium_id = p_stadium and race_no = p_race and team = v_winner group by user_id loop
      v_share := floor(v_prize::numeric * b.amt / v_win_pool);
      v_paid := v_paid + v_share;
      v_winners := v_winners + 1;
      insert into myworld_relay_payouts (stadium_id, race_no, user_id, kind, amount) values (p_stadium, p_race, b.user_id, 'win', v_share)
      on conflict do nothing;
    end loop;
    v_jack_out := v_prize;
    -- 나눗셈 자투리는 다음 경기 상금으로
    update myworld_relay_stadiums set jackpot = greatest(0, v_prize - v_paid), races_settled = races_settled + 1, updated_at = now() where id = p_stadium;
  else
    update myworld_relay_stadiums set jackpot = v_prize, races_settled = races_settled + 1, updated_at = now() where id = p_stadium;
  end if;
  insert into myworld_relay_results (stadium_id, race_no, winner, pool, tax, lord_id, jackpot_in, jackpot_out, winners)
  values (p_stadium, p_race, v_winner, v_pool, v_tax, v_lord, st.jackpot, v_jack_out, v_winners);
  return jsonb_build_object('ok', true, 'winner', v_winner, 'pool', v_pool, 'tax', v_tax, 'winners', v_winners, 'prize', v_prize);
end;
$$;

-- 내 미수령 배당·세금 수령 (1회성 · 브라우저가 받은 금액만큼 골드 지급)
create or replace function public.myworld_relay_claim()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_list jsonb;
  v_total bigint;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  with c as (
    update myworld_relay_payouts set claimed = true
     where user_id = v_uid and claimed = false
     returning stadium_id, race_no, kind, amount
  )
  select coalesce(jsonb_agg(to_jsonb(c)), '[]'::jsonb), coalesce(sum(amount), 0) into v_list, v_total from c;
  return jsonb_build_object('ok', true, 'total', v_total, 'items', v_list);
end;
$$;

-- 내가 배팅했지만 아직 정산 안 된 경기 목록 (브라우저가 정산을 대신 호출)
create or replace function public.myworld_relay_my_pending()
returns jsonb
language sql
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(distinct jsonb_build_object('stadium_id', b.stadium_id, 'race_no', b.race_no)), '[]'::jsonb)
    from myworld_relay_bets b
   where b.user_id = auth.uid()
     and b.created_at > now() - interval '3 days'
     and not exists (select 1 from myworld_relay_results r where r.stadium_id = b.stadium_id and r.race_no = b.race_no)
$$;

grant execute on function public.myworld_relay_strengths(uuid, bigint) to anon, authenticated;
grant execute on function public.myworld_relay_winner(uuid, bigint) to anon, authenticated;
grant execute on function public.myworld_relay_open(text, double precision, double precision, text) to authenticated;
grant execute on function public.myworld_relay_set_active(uuid, boolean) to authenticated;
grant execute on function public.myworld_relay_bet(uuid, bigint, smallint, bigint) to authenticated;
grant execute on function public.myworld_relay_state(uuid, bigint) to anon, authenticated;
grant execute on function public.myworld_relay_settle(uuid, bigint) to authenticated;
grant execute on function public.myworld_relay_claim() to authenticated;
grant execute on function public.myworld_relay_my_pending() to authenticated;
