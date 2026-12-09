-- ============================================================
-- 왕의 진상품 수레 — 행렬 길 고정: 육조거리 (v0.320 · 2026-12-09 · 적용자: Claude)
--  숭례문(출발) → 세종대로(육조거리) → 서울시청 → 광화문 광장 → 광화문 → 흥례문 → 근정문 → 경복궁 근정전(목적지)
--  약 2.1km, 검문소 35%(시청 앞)·70%(광화문 광장). 더 이상 1위 영주의 본진으로 가지 않는다.
--  출발 시각은 매일 20:00 한국 시간(KST).
--  myworld_royal_convoy.sql 실행 뒤에 실행. 오늘 행렬이 아직 출발 전이면 오늘 것도 새 길로 바꾼다.
-- ============================================================

create or replace function public.rc_yukjo_route()
returns jsonb
language sql
immutable
as $$
  select '[[37.55995,126.97535],[37.560107,126.975399],[37.560263,126.975448],[37.56042,126.975497],[37.560576,126.975545],[37.560733,126.975594],[37.560889,126.975643],[37.560976,126.975678],[37.561063,126.975713],[37.561226,126.975774],[37.56139,126.975834],[37.561553,126.975895],[37.561717,126.975955],[37.56188,126.976016],[37.562018,126.976072],[37.562156,126.976128],[37.562293,126.976184],[37.562431,126.97624],[37.56255,126.976281],[37.562716,126.976345],[37.562882,126.976409],[37.563048,126.976473],[37.563214,126.976537],[37.56338,126.976601],[37.563546,126.976665],[37.563692,126.976717],[37.563838,126.976769],[37.563996,126.976829],[37.564153,126.976882],[37.564304,126.976934],[37.564455,126.976985],[37.564549,126.977021],[37.564642,126.977056],[37.564756,126.97707],[37.564924,126.977084],[37.565083,126.977093],[37.565241,126.977102],[37.565407,126.977104],[37.565572,126.977105],[37.565738,126.977107],[37.565903,126.977109],[37.566069,126.977111],[37.566234,126.977112],[37.5664,126.977114],[37.566519,126.977115],[37.566637,126.977117],[37.566753,126.977115],[37.566869,126.977114],[37.567005,126.977112],[37.567142,126.977109],[37.567245,126.977105],[37.567349,126.977101],[37.567525,126.977091],[37.567701,126.977081],[37.567878,126.977071],[37.568054,126.977062],[37.56823,126.977052],[37.568406,126.977042],[37.568568,126.97704],[37.568729,126.977038],[37.568891,126.977037],[37.569052,126.977035],[37.569198,126.977033],[37.569343,126.977032],[37.569488,126.97703],[37.569634,126.977028],[37.569755,126.977037],[37.569876,126.977045],[37.569997,126.977054],[37.570047,126.977058],[37.570137,126.977065],[37.570197,126.97707],[37.570242,126.977073],[37.57028,126.977076],[37.570354,126.977083],[37.570491,126.977037],[37.570627,126.976991],[37.570763,126.976946],[37.5709,126.9769],[37.571025,126.976825],[37.57115,126.97675],[37.571275,126.976675],[37.5714,126.9766],[37.571557,126.976593],[37.571714,126.976586],[37.571871,126.976579],[37.572029,126.976571],[37.572186,126.976564],[37.572343,126.976557],[37.5725,126.97655],[37.572667,126.97655],[37.572833,126.97655],[37.573,126.97655],[37.573167,126.97655],[37.573333,126.97655],[37.5735,126.97655],[37.573667,126.97655],[37.573833,126.97655],[37.574,126.97655],[37.574157,126.976557],[37.574314,126.976564],[37.574471,126.976571],[37.574629,126.976579],[37.574786,126.976586],[37.574943,126.976593],[37.5751,126.9766],[37.575267,126.976667],[37.575433,126.976733],[37.5756,126.9768],[37.575723,126.97683],[37.575847,126.97686],[37.57597,126.97689],[37.576136,126.976898],[37.576302,126.976906],[37.576468,126.976914],[37.576634,126.976922],[37.5768,126.97693],[37.576963,126.97694],[37.577125,126.97695],[37.577287,126.97696],[37.57745,126.97697],[37.5776,126.976976],[37.57775,126.976982],[37.5779,126.976988],[37.57805,126.976994],[37.5782,126.977],[37.57835,126.977005],[37.5785,126.97701]]'::jsonb
$$;

-- 경로를 행렬에 적용 (누적거리·길이·출발지·검문소 계산). 이미 경로가 있으면 그대로 둔다.
create or replace function public.rc_apply_route(p_date date, p_route jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer := jsonb_array_length(p_route);
  i integer;
  v_cum jsonb := '[0]'::jsonb;
  v_acc double precision := 0;
  v_cp jsonb := '[]'::jsonb;
  v_f double precision;
  p record;
begin
  for i in 1 .. n - 1 loop
    v_acc := v_acc + public.rc_dist((p_route->(i - 1)->>0)::float8, (p_route->(i - 1)->>1)::float8,
                                    (p_route->i->>0)::float8, (p_route->i->>1)::float8);
    v_cum := v_cum || to_jsonb(round(v_acc::numeric, 2));
  end loop;
  foreach v_f in array array[0.35, 0.70]::float8[] loop
    select * into p from public.rc_point_at(p_route, v_cum, v_acc * v_f);
    v_cp := v_cp || jsonb_build_array(jsonb_build_object('d', round((v_acc * v_f)::numeric, 1), 'lat', p.lat, 'lng', p.lng));
  end loop;
  update myworld_royal_convoys set
    route = p_route, route_cum = v_cum, route_len = v_acc, route_by = null, route_at = now(),
    origin_lat = (p_route->0->>0)::float8, origin_lng = (p_route->0->>1)::float8,
    checkpoints = v_cp
   where convoy_date = p_date and route is null;
end;
$$;

revoke execute on function public.rc_apply_route(date, jsonb) from public, anon, authenticated;
revoke execute on function public.rc_yukjo_route() from public, anon;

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

  -- v0.320: 진상품 행렬은 매일 같은 길 — 숭례문 → 세종대로(육조거리) → 광화문 광장 → 광화문 → 경복궁 근정전
  v_lat := 37.57850; v_lng := 126.97701;
  v_tile := 'gyeongbokgung';
  v_owner_name := '';

  select carry into v_carry from myworld_royal_convoy_pool where id = 1 for update;
  v_carry := coalesce(v_carry, 0);

  insert into myworld_royal_convoys (convoy_date, depart_at, castle_tile, castle_owner, castle_lat, castle_lng, gold_pool, carry_in)
  values (p_date, v_depart, v_tile, coalesce(v_owner_name, ''), v_lat, v_lng, 300000 + v_carry, v_carry)
  on conflict (convoy_date) do nothing;
  if found then
    update myworld_royal_convoy_pool set carry = 0, updated_at = now() where id = 1;
    perform public.rc_apply_route(p_date, public.rc_yukjo_route());
  end if;
  select * into c from myworld_royal_convoys where convoy_date = p_date;
  return c;
end;
$$;

-- 출발 시각: 매일 20:00 한국 시간(KST, Asia/Seoul) — 예전 20:00 UTC+7(한국 22:00)에서 변경
create or replace function public.rc_today()
returns date
language sql
stable
as $$
  select (now() at time zone 'Asia/Seoul')::date
$$;

create or replace function public.rc_depart_at(p_date date)
returns timestamptz
language sql
immutable
as $$
  select ((p_date + time '20:00')::timestamp) at time zone 'Asia/Seoul'
$$;

-- 오늘 행렬이 아직 출발 전이면 새 길로 교체
update myworld_royal_convoys set
  castle_tile = 'gyeongbokgung', castle_owner = '', castle_lat = 37.57850, castle_lng = 126.97701,
  depart_at = public.rc_depart_at(convoy_date),
  route = null, route_cum = null, route_len = 0, route_by = null, route_at = null,
  origin_lat = null, origin_lng = null, checkpoints = '[]'::jsonb, barricades = '[]'::jsonb
 where convoy_date = public.rc_today() and status = 'scheduled' and now() < depart_at;
select public.rc_apply_route(public.rc_today(), public.rc_yukjo_route())
 where exists (select 1 from myworld_royal_convoys where convoy_date = public.rc_today() and route is null);
