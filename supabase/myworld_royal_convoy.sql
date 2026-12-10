-- ============================================================
-- 👑 왕의 진상품 수레 레이드 (1일 1회 협동 습격) — 적용자: Claude
--  기획서: "왕의 진상품 수레 레이드 기획서" (Claude Doc)
--  - 매일 20:00 (UTC+7) 출발 · 30분 전 공지 · 10분 전 참가 등록/검문소 공개/바리케이드 설치
--  - 행렬 위치는 서버 기준 시각 + 경로 + 검문소·바리케이드 정차 + 말 사망 시각으로 결정 (모든 유저가 같은 행렬)
--  - 피해 보고는 등록 공격력 기반 초당 상한 · 행렬 120m 밖 피해 무시 · 정산은 행 잠금으로 1회만
--  기본값(기획서 '남은 결정'): 출발 20:00 UTC+7 전 지역 공통 / 입장 공격력 3,000 · 방어력 1,200 /
--   성공 보상: 골드는 마차 피격 시 길에 뿌려지는 금화(브라우저 줍기, 1인 하루 40,000 한도) · 정산 골드 없음 ·
--   마차 파괴 시 💎 마정석 500개를 기여도(1% 이상) 비율로 분배 / 왕성 = 최다 영지 영주의 본진(수도) /
--   경로 영지 통행세 없음 / 실패·취소한 날의 기본 풀은 이월하지 않음 (이전 이월분은 보존) /
--   말 4마리가 쓰러져 멈춘 경우에도 출발 25분 뒤 호위 증원 도착 = 실패
-- 의존: onetoria_users(id), myworld_players(user_id, char_name, level, gold_balance, updated_at),
--       myworld_territories(owner_id, is_capital, z, x, y, tile_key, owner_name)
-- ============================================================

create table if not exists public.myworld_royal_convoys (
  convoy_date date primary key,                 -- UTC+7 기준 날짜
  depart_at timestamptz not null,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'running', 'success', 'failed', 'cancelled')),
  castle_tile text,
  castle_owner text not null default '',
  castle_lat double precision not null,
  castle_lng double precision not null,
  origin_lat double precision,
  origin_lng double precision,
  route jsonb,                                  -- [[lat,lng], ...]
  route_cum jsonb,                              -- 누적 거리(m)
  route_len double precision not null default 0,
  route_by uuid,
  route_at timestamptz,
  checkpoints jsonb not null default '[]'::jsonb,   -- [{d,lat,lng}]
  barricades jsonb not null default '[]'::jsonb,    -- [{uid,name,d,lat,lng}]
  cart_hp bigint not null default 2500000,
  captain_hp bigint not null default 800000,
  captain_at timestamptz,
  horse_hp jsonb not null default '[50000,50000,50000,50000,50000,50000]'::jsonb,
  horse_dead_at jsonb not null default '[null,null,null,null,null,null]'::jsonb,
  -- 0~3 창기병(80,000) · 4~7 도끼 광전사(60,000) · 8~11 궁수(40,000) · 12~15 성기사(150,000)
  guard_hp jsonb not null default '[80000,80000,80000,80000,60000,60000,60000,60000,40000,40000,40000,40000,150000,150000,150000,150000]'::jsonb,
  last_hit_uid uuid,
  ended_at timestamptz,
  end_traveled double precision,
  settled_at timestamptz,
  gold_pool bigint not null default 300000,
  carry_in bigint not null default 0,
  carry_out bigint not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.myworld_royal_convoy_entries (
  convoy_date date not null references public.myworld_royal_convoys(convoy_date) on delete cascade,
  user_id uuid not null references public.onetoria_users(id) on delete cascade,
  char_name text not null default '',
  role text not null check (role in ('assault', 'shield', 'support')),
  char_class text not null default '',
  level integer not null default 1,
  atk integer not null default 0,
  def integer not null default 0,
  ip_hash text not null default '',
  joined_at timestamptz not null default now(),
  dmg_guard bigint not null default 0,
  dmg_horse bigint not null default 0,
  dmg_cart bigint not null default 0,
  tank_taken bigint not null default 0,
  heal bigint not null default 0,
  horse_kills integer not null default 0,
  barricade_s integer not null default 0,
  deaths integer not null default 0,
  revive_used boolean not null default false,
  last_report_at timestamptz,
  aggro_score bigint not null default 0,
  aggro_at timestamptz,
  contribution numeric not null default 0,
  rank integer,
  dup_blocked boolean not null default false,
  gold_reward bigint not null default 0,
  stone_reward integer not null default 0,
  scroll_reward integer not null default 0,
  seal_reward integer not null default 0,
  exp_reward integer not null default 0,
  claimed_at timestamptz,
  primary key (convoy_date, user_id)
);

create index if not exists idx_myworld_royal_convoy_entries_user on public.myworld_royal_convoy_entries (user_id, convoy_date);

create table if not exists public.myworld_royal_convoy_pool (
  id integer primary key default 1 check (id = 1),
  carry bigint not null default 0,
  updated_at timestamptz not null default now()
);
insert into public.myworld_royal_convoy_pool (id, carry) values (1, 0) on conflict (id) do nothing;

-- 테이블은 RPC(security definer)로만 접근
alter table public.myworld_royal_convoys enable row level security;
alter table public.myworld_royal_convoy_entries enable row level security;
alter table public.myworld_royal_convoy_pool enable row level security;
revoke all on public.myworld_royal_convoys from anon, authenticated;
revoke all on public.myworld_royal_convoy_entries from anon, authenticated;
revoke all on public.myworld_royal_convoy_pool from anon, authenticated;

-- ------------------------------------------------------------
-- 수학 도우미
-- ------------------------------------------------------------
create or replace function public.rc_dist(a_lat double precision, a_lng double precision, b_lat double precision, b_lng double precision)
returns double precision
language sql
immutable
as $$
  select sqrt(power((b_lat - a_lat) * 111320.0, 2)
            + power((b_lng - a_lng) * 111320.0 * cos(radians((a_lat + b_lat) / 2.0)), 2))
$$;

create or replace function public.rc_today()
returns date
language sql
stable
as $$
  select (now() at time zone 'Asia/Bangkok')::date
$$;

create or replace function public.rc_depart_at(p_date date)
returns timestamptz
language sql
immutable
as $$
  select ((p_date + time '20:00')::timestamp) at time zone 'Asia/Bangkok'
$$;

-- 경로 위 누적거리 d 지점의 좌표
create or replace function public.rc_point_at(p_route jsonb, p_cum jsonb, p_d double precision)
returns table (lat double precision, lng double precision)
language plpgsql
immutable
as $$
declare
  n integer := coalesce(jsonb_array_length(p_route), 0);
  i integer;
  c0 double precision;
  c1 double precision;
  k double precision;
begin
  if n = 0 then return; end if;
  if p_d <= 0 or n = 1 then
    return query select (p_route->0->>0)::float8, (p_route->0->>1)::float8;
    return;
  end if;
  for i in 1 .. n - 1 loop
    c1 := (p_cum->>i)::float8;
    if c1 >= p_d then
      c0 := (p_cum->>(i - 1))::float8;
      k := case when c1 - c0 > 0 then (p_d - c0) / (c1 - c0) else 0 end;
      return query select
        (p_route->(i - 1)->>0)::float8 + ((p_route->i->>0)::float8 - (p_route->(i - 1)->>0)::float8) * k,
        (p_route->(i - 1)->>1)::float8 + ((p_route->i->>1)::float8 - (p_route->(i - 1)->>1)::float8) * k;
      return;
    end if;
  end loop;
  return query select (p_route->(n - 1)->>0)::float8, (p_route->(n - 1)->>1)::float8;
end;
$$;

-- 출발 후 p_at 시각까지 행렬이 이동한 거리(m) — 브라우저(royal-convoy.js travelAt)와 같은 계산
create or replace function public.rc_traveled(c public.myworld_royal_convoys, p_at timestamptz)
returns double precision
language plpgsql
stable
as $$
declare
  v_len double precision := coalesce(c.route_len, 0);
  v_base double precision := 8000.0 / 3600.0;   -- 시속 8km
  v_t double precision;
  stops double precision[];
  durs double precision[];
  deaths double precision[];
  ns integer;
  nd integer;
  d double precision := 0;
  tc double precision := 0;
  k integer := 0;
  si integer := 1;
  di integer := 1;
  v double precision;
  reach double precision;
  th double precision;
  has_stop boolean;
begin
  if c.depart_at is null or v_len <= 0 or c.route is null then return 0; end if;
  if c.end_traveled is not null then return c.end_traveled; end if;
  v_t := extract(epoch from (p_at - c.depart_at));
  if v_t <= 0 then return 0; end if;

  select array_agg(s.sd order by s.sd, s.dur), array_agg(s.dur order by s.sd, s.dur)
    into stops, durs
    from (
      select (e->>'d')::float8 as sd, 20::float8 as dur from jsonb_array_elements(c.checkpoints) e
      union all
      select (e->>'d')::float8, 8::float8 from jsonb_array_elements(c.barricades) e
    ) s;
  select array_agg(x.t order by x.t) into deaths
    from (
      select extract(epoch from (hd.val::timestamptz - c.depart_at)) as t
        from jsonb_array_elements_text(c.horse_dead_at) as hd(val)
       where hd.val is not null
    ) x;
  ns := coalesce(array_length(stops, 1), 0);
  nd := coalesce(array_length(deaths, 1), 0);

  loop
    v := case when k >= 4 then 0 else v_base * (1 - 0.12 * k) end;
    if v <= 0 then return least(d, v_len); end if;
    th := case when di <= nd then deaths[di] else 1e12 end;
    has_stop := si <= ns and stops[si] < v_len;
    if has_stop then
      reach := tc + greatest(0, stops[si] - d) / v;
    else
      reach := tc + greatest(0, v_len - d) / v;
    end if;
    if th < reach and th < v_t then
      d := d + v * greatest(0, th - tc);
      tc := greatest(tc, th);
      k := k + 1;
      di := di + 1;
      continue;
    end if;
    if reach >= v_t then
      return least(v_len, d + v * (v_t - tc));
    end if;
    if not has_stop then
      return v_len;
    end if;
    d := greatest(d, stops[si]);
    tc := reach + durs[si];
    si := si + 1;
    if tc >= v_t then return d; end if;
    while di <= nd and deaths[di] <= tc loop
      k := k + 1;
      di := di + 1;
    end loop;
  end loop;
end;
$$;

-- 오늘(UTC+7) 행렬 행 생성: 출발 30분 전부터. 왕성 = 최다 영지 영주의 수도(없으면 서울 시청 부근)
create or replace function public.rc_ensure(p_date date)
returns public.myworld_royal_convoys
language plpgsql
security definer
set search_path = public
as $$
declare
  c public.myworld_royal_convoys;
  v_depart timestamptz := public.rc_depart_at(p_date);
  v_owner uuid;
  v_owner_name text := '';
  t record;
  v_lat double precision := 37.5663;
  v_lng double precision := 126.9779;
  v_tile text := null;
  v_n double precision;
  v_carry bigint := 0;
begin
  select * into c from myworld_royal_convoys where convoy_date = p_date;
  if found then return c; end if;
  if now() < v_depart - interval '30 minutes' then return null; end if;

  select owner_id into v_owner
    from myworld_territories
   where owner_id is not null
   group by owner_id
   order by count(*) desc, min(conquered_at) asc nulls last
   limit 1;
  if v_owner is not null then
    select tile_key, z, x, y, owner_name into t
      from myworld_territories
     where owner_id = v_owner
     order by is_capital desc, conquered_at asc nulls last
     limit 1;
    if found then
      v_n := power(2, t.z);
      v_lng := ((t.x + 0.5) / v_n) * 360.0 - 180.0;
      v_lat := degrees(atan(sinh(pi() * (1 - 2 * (t.y + 0.5) / v_n))));
      v_tile := t.tile_key;
      v_owner_name := coalesce(t.owner_name, '');
      select coalesce(char_name, v_owner_name) into v_owner_name from myworld_players where user_id = v_owner;
    end if;
  end if;

  select carry into v_carry from myworld_royal_convoy_pool where id = 1 for update;
  v_carry := coalesce(v_carry, 0);

  insert into myworld_royal_convoys (convoy_date, depart_at, castle_tile, castle_owner, castle_lat, castle_lng, gold_pool, carry_in)
  values (p_date, v_depart, v_tile, coalesce(v_owner_name, ''), v_lat, v_lng, 300000 + v_carry, v_carry)
  on conflict (convoy_date) do nothing;
  if found then
    update myworld_royal_convoy_pool set carry = 0, updated_at = now() where id = 1;
  end if;
  select * into c from myworld_royal_convoys where convoy_date = p_date;
  return c;
end;
$$;

-- ------------------------------------------------------------
-- 정산 (성공·실패·취소 공통, 한 번만)
-- ------------------------------------------------------------
create or replace function public.rc_settle(p_date date)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  c public.myworld_royal_convoys;
  v_success boolean;
  v_total_score numeric;
  v_sum_contrib numeric;
  v_max_contrib numeric;
  v_paid bigint := 0;
  v_pool bigint;
  e record;
  v_gold bigint;
  v_traveled double precision;
begin
  select * into c from myworld_royal_convoys where convoy_date = p_date for update;
  if not found or c.settled_at is not null then return; end if;
  if c.status not in ('success', 'failed', 'cancelled') then return; end if;
  v_success := c.status = 'success';
  v_traveled := coalesce(c.end_traveled, 0);

  if c.status = 'cancelled' then
    -- 기본 풀은 이월하지 않고 이전 이월분만 되돌림
    update myworld_royal_convoy_pool set carry = carry + c.carry_in, updated_at = now() where id = 1;
    update myworld_royal_convoys set settled_at = now() where convoy_date = p_date;
    return;
  end if;

  -- 같은 IP(해시)의 다중 계정: 먼저 등록한 1명만 보상
  update myworld_royal_convoy_entries en set dup_blocked = true
   where en.convoy_date = p_date and en.ip_hash <> ''
     and exists (
       select 1 from myworld_royal_convoy_entries o
        where o.convoy_date = p_date and o.ip_hash = en.ip_hash
          and (o.joined_at < en.joined_at or (o.joined_at = en.joined_at and o.user_id < en.user_id))
     );

  -- 바리케이드 정차 시간 (행렬이 실제로 지나간 바리케이드만 8초)
  update myworld_royal_convoy_entries en set barricade_s = coalesce((
      select count(*) * 8 from jsonb_array_elements(c.barricades) b
       where (b->>'uid')::uuid = en.user_id and (b->>'d')::float8 <= v_traveled
    ), 0)
   where en.convoy_date = p_date;

  select coalesce(sum(dmg_guard * 1.0 + dmg_horse * 1.5 + dmg_cart * 0.8 + tank_taken * 0.6 + heal * 0.5), 0)
    into v_total_score
    from myworld_royal_convoy_entries where convoy_date = p_date and not dup_blocked;

  update myworld_royal_convoy_entries en set contribution = round((
      case when v_total_score > 0
           then (en.dmg_guard * 1.0 + en.dmg_horse * 1.5 + en.dmg_cart * 0.8 + en.tank_taken * 0.6 + en.heal * 0.5) / v_total_score * 100
           else 0 end
      + en.horse_kills * 3 + en.barricade_s * 0.2)::numeric, 3)
   where en.convoy_date = p_date and not en.dup_blocked;

  update myworld_royal_convoy_entries en set rank = r.rk
    from (
      select user_id, row_number() over (order by contribution desc, joined_at asc) as rk
        from myworld_royal_convoy_entries
       where convoy_date = p_date and not dup_blocked
    ) r
   where en.convoy_date = p_date and en.user_id = r.user_id;

  select coalesce(sum(contribution), 0), coalesce(max(contribution), 0)
    into v_sum_contrib, v_max_contrib
    from myworld_royal_convoy_entries where convoy_date = p_date and not dup_blocked;

  if v_success then
    -- 골드는 마차를 때릴 때 길에 흩뿌려지는 금화로 지급 (정산 골드 없음)
    update myworld_royal_convoy_entries set
        gold_reward = 0,
        scroll_reward = case when rank = 1 and random() < 0.03 then 1 else 0 end,
        seal_reward = 1 + case when user_id = c.last_hit_uid then 1 else 0 end,
        exp_reward = case when v_max_contrib > 0 then round(12000 * contribution / v_max_contrib)::int else 0 end,
        stone_reward = 0
     where convoy_date = p_date and not dup_blocked;
    -- 💎 마정석 500개를 기여도 비율로 분배 (기여 1% 이상, 최대잉여법으로 합계 정확히 500)
    with el as (
      select user_id, rank, contribution from myworld_royal_convoy_entries
       where convoy_date = p_date and not dup_blocked and contribution >= 1
    ), sh as (
      select user_id, rank, 500.0 * contribution / nullif(sum(contribution) over (), 0) as share from el
    ), b as (
      select user_id, floor(share)::int as base,
             row_number() over (order by share - floor(share) desc, rank asc) as rn,
             500 - sum(floor(share)::int) over () as leftover
        from sh
    )
    update myworld_royal_convoy_entries en
       set stone_reward = b.base + case when b.rn <= b.leftover then 1 else 0 end
      from b
     where en.convoy_date = p_date and en.user_id = b.user_id;
    -- 이전 이월분은 그대로 보존
    update myworld_royal_convoy_pool set carry = carry + c.carry_in, updated_at = now() where id = 1;
    update myworld_royal_convoys set settled_at = now(), carry_out = c.carry_in where convoy_date = p_date;
  else
    update myworld_royal_convoy_entries set
      gold_reward = case when contribution >= 1 then 2000 else 0 end,
      exp_reward = case when contribution >= 1 and v_max_contrib > 0 then round(3000 * contribution / v_max_contrib)::int else 0 end
     where convoy_date = p_date and not dup_blocked;
    update myworld_royal_convoy_pool set carry = carry + c.carry_in, updated_at = now() where id = 1;
    update myworld_royal_convoys set settled_at = now(), carry_out = c.carry_in where convoy_date = p_date;
  end if;
end;
$$;

-- 상태 전이 (출발·도착·시간 초과) — 상태 조회/피해 보고 때 같이 수행
create or replace function public.rc_advance(p_date date)
returns public.myworld_royal_convoys
language plpgsql
security definer
set search_path = public
as $$
declare
  c public.myworld_royal_convoys;
  v_cnt integer;
  v_tr double precision;
begin
  c := public.rc_ensure(p_date);
  if c.convoy_date is null then return null; end if;
  if c.status = 'scheduled' and now() >= c.depart_at then
    select * into c from myworld_royal_convoys where convoy_date = p_date for update;
    if c.status = 'scheduled' then
      select count(*) into v_cnt from myworld_royal_convoy_entries where convoy_date = p_date;
      if v_cnt < 3 or c.route is null then
        update myworld_royal_convoys set status = 'cancelled', ended_at = depart_at, end_traveled = 0
         where convoy_date = p_date returning * into c;
      else
        update myworld_royal_convoys set status = 'running' where convoy_date = p_date returning * into c;
      end if;
    end if;
  end if;
  if c.status = 'running' then
    v_tr := public.rc_traveled(c, now());
    if v_tr >= c.route_len - 0.5 or now() >= c.depart_at + interval '25 minutes' then
      select * into c from myworld_royal_convoys where convoy_date = p_date for update;
      if c.status = 'running' then
        update myworld_royal_convoys set status = 'failed', ended_at = now(), end_traveled = public.rc_traveled(c, now())
         where convoy_date = p_date returning * into c;
      end if;
    end if;
  end if;
  if c.status in ('success', 'failed', 'cancelled') and c.settled_at is null then
    perform public.rc_settle(p_date);
    select * into c from myworld_royal_convoys where convoy_date = p_date;
  end if;
  return c;
end;
$$;

-- 브라우저에 보낼 상태 JSON
create or replace function public.rc_state_json(c public.myworld_royal_convoys, p_with_route boolean)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_me jsonb := null;
  v_top jsonb;
  v_mine jsonb;
  v_count integer;
  v_aggro uuid;
  v_roles jsonb;
  v_show_route boolean;
  v_reveal boolean;
begin
  v_show_route := c.status <> 'scheduled' or now() >= c.depart_at;
  v_reveal := now() >= c.depart_at - interval '10 minutes';
  select count(*) into v_count from myworld_royal_convoy_entries where convoy_date = c.convoy_date;
  if v_uid is not null then
    select to_jsonb(en) - 'ip_hash' into v_me from myworld_royal_convoy_entries en
     where en.convoy_date = c.convoy_date and en.user_id = v_uid;
  end if;
  with b as (
    select user_id, char_name, role, rank, contribution, joined_at, horse_kills,
           (dmg_guard * 1.0 + dmg_horse * 1.5 + dmg_cart * 0.8 + tank_taken * 0.6 + heal * 0.5) as base
      from myworld_royal_convoy_entries where convoy_date = c.convoy_date
  ), p as (
    select user_id, char_name, role, rank, joined_at,
           case when c.settled_at is not null then contribution
                else round((case when sum(base) over () > 0 then base / sum(base) over () * 100 else 0 end + horse_kills * 3)::numeric, 2) end as pct
      from b
  ), r as (
    select *, row_number() over (order by coalesce(rank, 9999), pct desc, joined_at) as live_rank from p
  )
  select coalesce((select jsonb_agg(jsonb_build_object('user_id', user_id, 'char_name', char_name, 'role', role, 'pct', pct, 'rank', live_rank) order by live_rank)
                     from r where live_rank <= 5), '[]'::jsonb),
         (select jsonb_build_object('pct', pct, 'rank', live_rank) from r where user_id = v_uid)
    into v_top, v_mine;
  select coalesce(jsonb_object_agg(user_id::text, role), '{}'::jsonb) into v_roles
    from myworld_royal_convoy_entries where convoy_date = c.convoy_date;
  select user_id into v_aggro from myworld_royal_convoy_entries
   where convoy_date = c.convoy_date and aggro_at > now() - interval '3 seconds'
   order by aggro_score desc limit 1;

  return jsonb_build_object(
    'ok', true,
    'serverNow', (extract(epoch from now()) * 1000)::bigint,
    'date', c.convoy_date,
    'departAt', (extract(epoch from c.depart_at) * 1000)::bigint,
    'status', c.status,
    'castle', jsonb_build_object('lat', c.castle_lat, 'lng', c.castle_lng, 'owner', c.castle_owner, 'tile', c.castle_tile),
    'origin', case when c.origin_lat is null then null else jsonb_build_object('lat', c.origin_lat, 'lng', c.origin_lng) end,
    'hasRoute', c.route is not null,
    'routeLen', c.route_len,
    'route', case when p_with_route and v_show_route then c.route else null end,
    'checkpoints', case when v_reveal then c.checkpoints else '[]'::jsonb end,
    'barricades', case when v_show_route then c.barricades
                       else coalesce((select jsonb_agg(b) from jsonb_array_elements(c.barricades) b where (b->>'uid')::uuid = v_uid), '[]'::jsonb) end,
    'barricadeCount', jsonb_array_length(c.barricades),
    'cartHp', c.cart_hp,
    'captainHp', c.captain_hp,
    'captainAt', case when c.captain_at is null then null else (extract(epoch from c.captain_at) * 1000)::bigint end,
    'horseHp', c.horse_hp,
    'horseDeadAt', (select jsonb_agg(case when v.val is null then null else to_jsonb((extract(epoch from v.val::timestamptz) * 1000)::bigint) end order by v.ord)
                      from jsonb_array_elements_text(c.horse_dead_at) with ordinality as v(val, ord)),
    'guardHp', c.guard_hp,
    'endedAt', case when c.ended_at is null then null else (extract(epoch from c.ended_at) * 1000)::bigint end,
    'endTraveled', c.end_traveled,
    'settled', c.settled_at is not null,
    'lastHitUid', c.last_hit_uid,
    'count', v_count,
    'roles', v_roles,
    'aggroUid', v_aggro,
    'top', v_top,
    'mine', v_mine,
    'me', v_me
  );
end;
$$;

-- ------------------------------------------------------------
-- 공개 RPC
-- ------------------------------------------------------------
create or replace function public.myworld_royal_convoy_state(p_with_route boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_date date := public.rc_today();
  c public.myworld_royal_convoys;
begin
  c := public.rc_advance(v_date);
  if c.convoy_date is null then
    return jsonb_build_object('ok', true, 'status', 'idle',
      'serverNow', (extract(epoch from now()) * 1000)::bigint,
      'departAt', (extract(epoch from public.rc_depart_at(v_date)) * 1000)::bigint,
      'nextDepartAt', (extract(epoch from (case when now() < public.rc_depart_at(v_date) then public.rc_depart_at(v_date) else public.rc_depart_at(v_date + 1) end)) * 1000)::bigint);
  end if;
  return public.rc_state_json(c, p_with_route)
    || jsonb_build_object('nextDepartAt', (extract(epoch from (case when now() < c.depart_at then c.depart_at else public.rc_depart_at(v_date + 1) end)) * 1000)::bigint);
end;
$$;

-- 경로 등록: 먼저 도착한 유효한 경로 1개만 채택 (OSRM 도로 경로를 받은 브라우저가 제출)
create or replace function public.myworld_royal_convoy_submit_route(p_route jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_date date := public.rc_today();
  c public.myworld_royal_convoys;
  n integer;
  i integer;
  v_cum jsonb := '[0]'::jsonb;
  v_acc double precision := 0;
  v_seg double precision;
  a_lat double precision; a_lng double precision; b_lat double precision; b_lng double precision;
  v_cp jsonb := '[]'::jsonb;
  v_f double precision;
  p record;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', '로그인이 필요합니다.'); end if;
  c := public.rc_ensure(v_date);
  if c.convoy_date is null then return jsonb_build_object('ok', false, 'error', '아직 진상품 행렬 준비 시간이 아닙니다.'); end if;
  if c.route is not null then return jsonb_build_object('ok', true, 'already', true); end if;
  if jsonb_typeof(p_route) <> 'array' then return jsonb_build_object('ok', false, 'error', 'bad route'); end if;
  n := jsonb_array_length(p_route);
  if n < 2 or n > 3000 then return jsonb_build_object('ok', false, 'error', 'bad route size'); end if;
  for i in 1 .. n - 1 loop
    a_lat := (p_route->(i - 1)->>0)::float8; a_lng := (p_route->(i - 1)->>1)::float8;
    b_lat := (p_route->i->>0)::float8;       b_lng := (p_route->i->>1)::float8;
    if b_lat is null or b_lng is null or abs(b_lat) > 85 or abs(b_lng) > 180 then
      return jsonb_build_object('ok', false, 'error', 'bad point');
    end if;
    v_seg := public.rc_dist(a_lat, a_lng, b_lat, b_lng);
    if v_seg > 400 then return jsonb_build_object('ok', false, 'error', 'segment too long'); end if;
    v_acc := v_acc + v_seg;
    v_cum := v_cum || to_jsonb(round(v_acc::numeric, 2));
  end loop;
  if v_acc < 1000 or v_acc > 3200 then return jsonb_build_object('ok', false, 'error', 'route length ' || round(v_acc)); end if;
  if public.rc_dist((p_route->(n - 1)->>0)::float8, (p_route->(n - 1)->>1)::float8, c.castle_lat, c.castle_lng) > 250 then
    return jsonb_build_object('ok', false, 'error', 'route must end at the royal castle');
  end if;
  if public.rc_dist((p_route->0->>0)::float8, (p_route->0->>1)::float8, c.castle_lat, c.castle_lng) < 900 then
    return jsonb_build_object('ok', false, 'error', 'origin too close');
  end if;
  foreach v_f in array array[0.35, 0.70]::float8[] loop
    select * into p from public.rc_point_at(p_route, v_cum, v_acc * v_f);
    v_cp := v_cp || jsonb_build_array(jsonb_build_object('d', round((v_acc * v_f)::numeric, 1), 'lat', p.lat, 'lng', p.lng));
  end loop;
  update myworld_royal_convoys set
    route = p_route, route_cum = v_cum, route_len = v_acc, route_by = v_uid, route_at = now(),
    origin_lat = (p_route->0->>0)::float8, origin_lng = (p_route->0->>1)::float8,
    checkpoints = v_cp
   where convoy_date = v_date and route is null;
  return jsonb_build_object('ok', true, 'len', round(v_acc));
end;
$$;

-- 참가 등록 (계정당 하루 1회, 등록 시점 스탯·역할 고정)
create or replace function public.myworld_royal_convoy_join(
  p_role text, p_char_name text, p_char_class text, p_level integer,
  p_atk integer, p_def integer, p_lat double precision, p_lng double precision)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_date date := public.rc_today();
  c public.myworld_royal_convoys;
  v_level integer;
  v_cnt integer;
  v_pos record;
  v_ip text;
  v_atk integer := greatest(0, least(coalesce(p_atk, 0), 60000));
  v_def integer := greatest(0, least(coalesce(p_def, 0), 30000));
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', '로그인이 필요합니다.'); end if;
  c := public.rc_advance(v_date);
  if c.convoy_date is null or c.route is null then return jsonb_build_object('ok', false, 'error', '아직 진상품 행렬이 준비되지 않았습니다.'); end if;
  if now() < c.depart_at - interval '10 minutes' then return jsonb_build_object('ok', false, 'error', '참가 등록은 출발 10분 전부터 가능합니다.'); end if;
  if c.status not in ('scheduled', 'running') then return jsonb_build_object('ok', false, 'error', '오늘 습격은 이미 끝났습니다.'); end if;

  select level into v_level from myworld_players where user_id = v_uid;
  v_level := least(coalesce(v_level, p_level, 1), greatest(coalesce(p_level, 1), 1));
  if v_level < 10 then return jsonb_build_object('ok', false, 'error', 'Lv.10 이상만 참가할 수 있습니다.'); end if;
  if p_role = 'assault' and v_atk < 3000 then return jsonb_build_object('ok', false, 'error', '돌격 역할은 공격력 3,000 이상이 필요합니다.'); end if;
  if p_role = 'shield' and v_def < 1200 then return jsonb_build_object('ok', false, 'error', '방패 역할은 방어력 1,200 이상이 필요합니다.'); end if;
  if p_role = 'support' and coalesce(p_char_class, '') not in ('cleric_priest', 'bard_minstrel') then
    return jsonb_build_object('ok', false, 'error', '지원 역할은 사제·음유시인만 선택할 수 있습니다.');
  end if;
  if p_role not in ('assault', 'shield', 'support') then return jsonb_build_object('ok', false, 'error', 'bad role'); end if;

  select * into v_pos from public.rc_point_at(c.route, c.route_cum, public.rc_traveled(c, now()));
  if public.rc_dist(p_lat, p_lng, v_pos.lat, v_pos.lng) > 300 then
    return jsonb_build_object('ok', false, 'error', '진상품 행렬 300m 안에서만 참가 등록할 수 있습니다.');
  end if;

  if exists (select 1 from myworld_royal_convoy_entries where convoy_date = v_date and user_id = v_uid) then
    return jsonb_build_object('ok', false, 'error', '오늘은 이미 참가 등록했습니다. (계정당 하루 1회)');
  end if;
  select count(*) into v_cnt from myworld_royal_convoy_entries where convoy_date = v_date;
  if v_cnt >= 30 then return jsonb_build_object('ok', false, 'error', '오늘 습격대 정원(30명)이 가득 찼습니다.'); end if;

  begin
    v_ip := split_part(coalesce(current_setting('request.headers', true)::json->>'x-forwarded-for', ''), ',', 1);
  exception when others then v_ip := '';
  end;

  insert into myworld_royal_convoy_entries (convoy_date, user_id, char_name, role, char_class, level, atk, def, ip_hash)
  values (v_date, v_uid, left(coalesce(nullif(trim(p_char_name), ''), '영주'), 24), p_role, coalesce(p_char_class, ''), v_level, v_atk, v_def,
          case when trim(v_ip) = '' then '' else md5(trim(v_ip) || ':rc') end)
  on conflict do nothing;
  if not found then return jsonb_build_object('ok', false, 'error', '오늘은 이미 참가 등록했습니다.'); end if;
  return public.rc_state_json(c, true);
end;
$$;

-- 바리케이드(통나무) 설치: 참가자 1인 1개, 출발 전에만, 경로 30m 이내 지점에 스냅
create or replace function public.myworld_royal_convoy_barricade(p_lat double precision, p_lng double precision)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_date date := public.rc_today();
  c public.myworld_royal_convoys;
  en record;
  n integer;
  i integer;
  a_lat double precision; a_lng double precision; b_lat double precision; b_lng double precision;
  kx double precision; ax double precision; ay double precision; bx double precision; by_ double precision;
  t double precision; px double precision; py double precision; dd double precision;
  best double precision := 1e12;
  best_d double precision;
  best_lat double precision;
  best_lng double precision;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', '로그인이 필요합니다.'); end if;
  select * into c from myworld_royal_convoys where convoy_date = v_date for update;
  if not found or c.route is null then return jsonb_build_object('ok', false, 'error', '행렬이 아직 준비되지 않았습니다.'); end if;
  if c.status <> 'scheduled' or now() >= c.depart_at then return jsonb_build_object('ok', false, 'error', '바리케이드는 출발 전에만 설치할 수 있습니다.'); end if;
  if now() < c.depart_at - interval '10 minutes' then return jsonb_build_object('ok', false, 'error', '출발 10분 전부터 설치할 수 있습니다.'); end if;
  select * into en from myworld_royal_convoy_entries where convoy_date = v_date and user_id = v_uid;
  if not found then return jsonb_build_object('ok', false, 'error', '참가 등록한 유저만 설치할 수 있습니다.'); end if;
  if exists (select 1 from jsonb_array_elements(c.barricades) b where (b->>'uid')::uuid = v_uid) then
    return jsonb_build_object('ok', false, 'error', '바리케이드는 1인 1개만 설치할 수 있습니다.');
  end if;

  n := jsonb_array_length(c.route);
  kx := 111320.0 * cos(radians(p_lat));
  for i in 1 .. n - 1 loop
    a_lat := (c.route->(i - 1)->>0)::float8; a_lng := (c.route->(i - 1)->>1)::float8;
    b_lat := (c.route->i->>0)::float8;       b_lng := (c.route->i->>1)::float8;
    ax := (a_lng - p_lng) * kx; ay := (a_lat - p_lat) * 111320.0;
    bx := (b_lng - p_lng) * kx; by_ := (b_lat - p_lat) * 111320.0;
    if (bx - ax) * (bx - ax) + (by_ - ay) * (by_ - ay) < 1e-6 then
      t := 0;
    else
      t := greatest(0, least(1, -(ax * (bx - ax) + ay * (by_ - ay)) / ((bx - ax) * (bx - ax) + (by_ - ay) * (by_ - ay))));
    end if;
    px := ax + (bx - ax) * t; py := ay + (by_ - ay) * t;
    dd := sqrt(px * px + py * py);
    if dd < best then
      best := dd;
      best_d := (c.route_cum->>(i - 1))::float8 + ((c.route_cum->>i)::float8 - (c.route_cum->>(i - 1))::float8) * t;
      best_lat := a_lat + (b_lat - a_lat) * t;
      best_lng := a_lng + (b_lng - a_lng) * t;
    end if;
  end loop;
  if best > 30 then
    return jsonb_build_object('ok', false, 'error', '행렬 경로 위가 아닙니다. (경로 30m 이내에만 설치 가능)', 'miss', round(best));
  end if;
  if best_d < 30 or best_d > c.route_len - 60 then
    return jsonb_build_object('ok', false, 'error', '출발지·왕성 바로 앞에는 설치할 수 없습니다.');
  end if;
  update myworld_royal_convoys set barricades = barricades || jsonb_build_array(jsonb_build_object(
    'uid', v_uid, 'name', en.char_name, 'd', round(best_d::numeric, 1), 'lat', best_lat, 'lng', best_lng))
   where convoy_date = v_date;
  return jsonb_build_object('ok', true, 'd', round(best_d), 'lat', best_lat, 'lng', best_lng);
end;
$$;

-- 피해 보고 (2.5초 묶음): p_hits = {"cart":n,"captain":n,"h0".."h5":n,"g0".."g15":n}
create or replace function public.myworld_royal_convoy_hit(
  p_hits jsonb, p_lat double precision, p_lng double precision,
  p_taken integer default 0, p_heal integer default 0, p_deaths integer default 0, p_revive boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_date date := public.rc_today();
  c public.myworld_royal_convoys;
  en record;
  v_elapsed double precision;
  v_pos record;
  v_total double precision := 0;
  v_scale double precision := 1;
  v_key text;
  v_val double precision;
  v_dmg bigint;
  v_idx integer;
  v_hp bigint;
  v_horse_hp jsonb;
  v_horse_dead jsonb;
  v_guard_hp jsonb;
  v_cart bigint;
  v_captain bigint;
  v_captain_at timestamptz;
  g_guard bigint := 0;
  g_horse bigint := 0;
  g_cart bigint := 0;
  v_kills integer := 0;
  v_taken bigint := 0;
  v_heal bigint := 0;
  v_far boolean := false;
  v_status text;
  v_ended timestamptz;
  v_end_tr double precision;
  v_last uuid;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', '로그인이 필요합니다.'); end if;
  c := public.rc_advance(v_date);
  if c.convoy_date is null then return jsonb_build_object('ok', false, 'error', 'no convoy'); end if;
  select * into en from myworld_royal_convoy_entries where convoy_date = v_date and user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', '참가 등록 후 공격할 수 있습니다.'); end if;

  v_elapsed := greatest(0.5, least(6.0, extract(epoch from (now() - coalesce(en.last_report_at, now() - interval '2.5 seconds')))));
  update myworld_royal_convoy_entries set
    last_report_at = now(),
    deaths = greatest(deaths, least(coalesce(p_deaths, 0), 9)),
    revive_used = revive_used or coalesce(p_revive, false)
   where convoy_date = v_date and user_id = v_uid;

  -- 두 번째 사망부터는 관전만 (그때까지 쌓은 기여도는 유지)
  if c.status <> 'running' or greatest(en.deaths, coalesce(p_deaths, 0)) >= 2 then
    return public.rc_state_json(c, false) || jsonb_build_object('ignored', true);
  end if;

  select * into c from myworld_royal_convoys where convoy_date = v_date for update;
  if c.status <> 'running' then return public.rc_state_json(c, false) || jsonb_build_object('ignored', true); end if;

  select * into v_pos from public.rc_point_at(c.route, c.route_cum, public.rc_traveled(c, now()));
  if p_lat is null or p_lng is null or public.rc_dist(p_lat, p_lng, v_pos.lat, v_pos.lng) > 120 then
    v_far := true;
  end if;

  if not v_far and jsonb_typeof(p_hits) = 'object' then
    select coalesce(sum(greatest(0, least((value #>> '{}')::float8, 1e9))), 0) into v_total from jsonb_each(p_hits);
    if v_total > 0 then
      v_scale := least(1.0, (greatest(en.atk, 1) * 8.0 * v_elapsed) / v_total);
    end if;
    v_horse_hp := c.horse_hp; v_horse_dead := c.horse_dead_at; v_guard_hp := c.guard_hp;
    v_cart := c.cart_hp; v_captain := c.captain_hp; v_captain_at := c.captain_at;
    for v_key, v_val in select key, greatest(0, least((value #>> '{}')::float8, 1e9)) from jsonb_each(p_hits) loop
      v_dmg := floor(v_val * v_scale);
      if v_dmg <= 0 then continue; end if;
      if v_key = 'cart' then
        v_dmg := least(v_dmg, v_cart);
        v_cart := v_cart - v_dmg; g_cart := g_cart + v_dmg;
      elsif v_key = 'captain' then
        if v_captain_at is null then continue; end if;
        v_dmg := least(v_dmg, v_captain);
        v_captain := v_captain - v_dmg; g_guard := g_guard + v_dmg;
      elsif v_key ~ '^h[0-5]$' then
        v_idx := substr(v_key, 2)::int;
        v_hp := (v_horse_hp->>v_idx)::bigint;
        v_dmg := least(v_dmg, v_hp);
        if v_dmg <= 0 then continue; end if;
        v_horse_hp := jsonb_set(v_horse_hp, array[v_idx::text], to_jsonb(v_hp - v_dmg));
        g_horse := g_horse + v_dmg;
        if v_hp - v_dmg <= 0 then
          v_horse_dead := jsonb_set(v_horse_dead, array[v_idx::text], to_jsonb(now()));
          v_kills := v_kills + 1;
        end if;
      elsif v_key ~ '^g([0-9]|1[0-5])$' then
        v_idx := substr(v_key, 2)::int;
        v_hp := (v_guard_hp->>v_idx)::bigint;
        v_dmg := least(v_dmg, v_hp);
        if v_dmg <= 0 then continue; end if;
        v_guard_hp := jsonb_set(v_guard_hp, array[v_idx::text], to_jsonb(v_hp - v_dmg));
        g_guard := g_guard + v_dmg;
      end if;
    end loop;
    if v_captain_at is null and v_cart <= 1250000 then v_captain_at := now(); end if;

    v_status := c.status; v_ended := c.ended_at; v_end_tr := c.end_traveled; v_last := c.last_hit_uid;
    if v_cart <= 0 then
      v_status := 'success'; v_ended := now(); v_last := v_uid;
      v_end_tr := public.rc_traveled(c, now());
    end if;
    -- 말 사망 시각이 바뀌면 이동 거리 계산이 달라지므로 같은 트랜잭션에서 갱신
    update myworld_royal_convoys set
      horse_hp = v_horse_hp, horse_dead_at = v_horse_dead, guard_hp = v_guard_hp,
      cart_hp = v_cart, captain_hp = v_captain, captain_at = v_captain_at,
      status = v_status, ended_at = v_ended, end_traveled = v_end_tr, last_hit_uid = v_last
     where convoy_date = v_date;
  end if;

  if en.role = 'shield' then v_taken := greatest(0, least(coalesce(p_taken, 0), floor(9000 * v_elapsed)::int)); end if;
  if en.role = 'support' then v_heal := greatest(0, least(coalesce(p_heal, 0), floor(4000 * v_elapsed)::int)); end if;
  if v_far then v_taken := 0; v_heal := 0; end if;

  update myworld_royal_convoy_entries set
    dmg_guard = dmg_guard + g_guard, dmg_horse = dmg_horse + g_horse, dmg_cart = dmg_cart + g_cart,
    horse_kills = horse_kills + v_kills, tank_taken = tank_taken + v_taken, heal = heal + v_heal,
    aggro_score = floor((g_guard + g_horse + g_cart + v_taken) * case when en.role = 'shield' then 2 else 1 end),
    aggro_at = now()
   where convoy_date = v_date and user_id = v_uid;

  c := public.rc_advance(v_date);
  return public.rc_state_json(c, false) || jsonb_build_object('far', v_far, 'scale', round(v_scale::numeric, 3));
end;
$$;

-- 보상 수령 (정산 잠금 이후 1회): 골드는 서버 잔액에 지급, 나머지는 응답으로 전달
--  ⚠️ v0.354: myworld_royal_convoy_claim_server_20261210.sql 이 이 함수를 대체 (모든 보상을 서버에서 지급)
create or replace function public.myworld_royal_convoy_claim(p_date date default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_date date := coalesce(p_date, public.rc_today());
  c public.myworld_royal_convoys;
  en record;
  v_gold bigint;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', '로그인이 필요합니다.'); end if;
  if v_date = public.rc_today() then perform public.rc_advance(v_date); end if;
  select * into c from myworld_royal_convoys where convoy_date = v_date;
  if not found or c.settled_at is null then return jsonb_build_object('ok', false, 'error', '아직 정산 전입니다.'); end if;
  select * into en from myworld_royal_convoy_entries where convoy_date = v_date and user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', '참가 기록이 없습니다.'); end if;
  if en.claimed_at is not null then return jsonb_build_object('ok', false, 'error', '이미 수령한 보상입니다.'); end if;
  if en.dup_blocked then
    update myworld_royal_convoy_entries set claimed_at = now() where convoy_date = v_date and user_id = v_uid;
    return jsonb_build_object('ok', false, 'error', '같은 기기·네트워크의 다른 계정이 이미 보상을 받았습니다.');
  end if;
  update myworld_royal_convoy_entries set claimed_at = now() where convoy_date = v_date and user_id = v_uid;
  update myworld_players set gold_balance = coalesce(gold_balance, 0) + en.gold_reward, updated_at = now()
   where user_id = v_uid
   returning gold_balance into v_gold;
  return jsonb_build_object('ok', true, 'status', c.status, 'rank', en.rank, 'contribution', en.contribution,
    'gold', en.gold_reward, 'stones', en.stone_reward, 'scroll', en.scroll_reward,
    'seals', case when c.status = 'success' then en.seal_reward else 0 end,
    'exp', en.exp_reward, 'newGoldBalance', v_gold);
end;
$$;

-- 내 미수령 보상 (지난 7일)
create or replace function public.myworld_royal_convoy_unclaimed()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object('date', en.convoy_date, 'status', c.status, 'rank', en.rank,
           'gold', en.gold_reward, 'stones', en.stone_reward, 'exp', en.exp_reward) order by en.convoy_date desc), '[]'::jsonb)
    from myworld_royal_convoy_entries en
    join myworld_royal_convoys c on c.convoy_date = en.convoy_date
   where en.user_id = auth.uid() and en.claimed_at is null and c.settled_at is not null
     and not en.dup_blocked and en.convoy_date >= public.rc_today() - 7
$$;

revoke all on function public.rc_ensure(date) from public, anon, authenticated;
revoke all on function public.rc_settle(date) from public, anon, authenticated;
revoke all on function public.rc_advance(date) from public, anon, authenticated;
revoke all on function public.rc_state_json(public.myworld_royal_convoys, boolean) from public, anon, authenticated;
revoke all on function public.rc_traveled(public.myworld_royal_convoys, timestamptz) from public, anon, authenticated;
grant execute on function public.myworld_royal_convoy_state(boolean) to anon, authenticated;
grant execute on function public.myworld_royal_convoy_submit_route(jsonb) to authenticated;
grant execute on function public.myworld_royal_convoy_join(text, text, text, integer, integer, integer, double precision, double precision) to authenticated;
grant execute on function public.myworld_royal_convoy_barricade(double precision, double precision) to authenticated;
grant execute on function public.myworld_royal_convoy_hit(jsonb, double precision, double precision, integer, integer, integer, boolean) to authenticated;
grant execute on function public.myworld_royal_convoy_claim(date) to authenticated;
grant execute on function public.myworld_royal_convoy_unclaimed() to authenticated;
revoke execute on function public.myworld_royal_convoy_submit_route(jsonb) from public, anon;
revoke execute on function public.myworld_royal_convoy_join(text, text, text, integer, integer, integer, double precision, double precision) from public, anon;
revoke execute on function public.myworld_royal_convoy_barricade(double precision, double precision) from public, anon;
revoke execute on function public.myworld_royal_convoy_hit(jsonb, double precision, double precision, integer, integer, integer, boolean) from public, anon;
revoke execute on function public.myworld_royal_convoy_claim(date) from public, anon;
revoke execute on function public.myworld_royal_convoy_unclaimed() from public, anon;
