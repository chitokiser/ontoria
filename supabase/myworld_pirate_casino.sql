-- ============================================================
-- 🏴‍☠️ 해골섬 해적 카지노 (v0.515) — 칩 구매/환전 · 유럽식 룰렛(0~36)
--  * 칩 잔액·룰렛 결과·지급은 모두 서버가 결정 (클라이언트는 연출만)
--  * 1칩 = 100골드 · 구매/환전 수수료 없음 · 하우스 엣지는 0(2.7%)에서만 발생
--  * 골드 증감은 myworld_players.gold_balance 를 서버에서 직접 변경
--    (클라이언트 골드 저장 상한 5,000/회·50,000/일에 걸려 당첨금이 사라지지 않도록)
-- ============================================================

alter table public.myworld_players
  add column if not exists casino_chips bigint not null default 0;

create table if not exists public.myworld_casino_spins (
  id bigserial primary key,
  user_id uuid not null,
  bets jsonb not null,
  total_bet bigint not null,
  result int not null,
  payout bigint not null,
  chips_after bigint not null,
  created_at timestamptz not null default now()
);
create index if not exists myworld_casino_spins_user_idx on public.myworld_casino_spins (user_id, created_at desc);
alter table public.myworld_casino_spins enable row level security;
drop policy if exists myworld_casino_spins_own on public.myworld_casino_spins;
create policy myworld_casino_spins_own on public.myworld_casino_spins for select using (auth.uid() = user_id);

-- 상태 조회 (칩·골드·최근 결과)
create or replace function public.myworld_casino_state()
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_uid uuid := auth.uid();
  v_chips bigint;
  v_gold bigint;
  v_recent jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  select casino_chips, gold_balance into v_chips, v_gold from public.myworld_players where user_id = v_uid;
  if not found then return jsonb_build_object('ok', false, 'error', 'PROFILE_MISSING'); end if;
  select coalesce(jsonb_agg(result order by created_at desc), '[]'::jsonb) into v_recent
    from (select result, created_at from public.myworld_casino_spins where user_id = v_uid order by created_at desc limit 12) t;
  return jsonb_build_object('ok', true, 'chips', coalesce(v_chips, 0), 'goldBalance', coalesce(v_gold, 0), 'recent', v_recent, 'rate', 100);
end;
$function$;

-- 칩 구매 (골드 → 칩)
create or replace function public.myworld_casino_buy_chips(p_chips bigint)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_uid uuid := auth.uid();
  v_cost bigint;
  v_gold bigint;
  v_chips bigint;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  if p_chips is null or p_chips < 1 or p_chips > 1000000 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_AMOUNT');
  end if;
  v_cost := p_chips * 100;
  select gold_balance, casino_chips into v_gold, v_chips from public.myworld_players where user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'PROFILE_MISSING'); end if;
  if coalesce(v_gold, 0) < v_cost then
    return jsonb_build_object('ok', false, 'error', 'NOT_ENOUGH_GOLD', 'goldBalance', coalesce(v_gold, 0), 'need', v_cost);
  end if;
  update public.myworld_players
     set gold_balance = v_gold - v_cost,
         casino_chips = coalesce(v_chips, 0) + p_chips,
         updated_at = now()
   where user_id = v_uid;
  return jsonb_build_object('ok', true, 'chips', coalesce(v_chips, 0) + p_chips, 'goldBalance', v_gold - v_cost, 'bought', p_chips);
end;
$function$;

-- 칩 환전 (칩 → 골드)
create or replace function public.myworld_casino_cashout(p_chips bigint)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_uid uuid := auth.uid();
  v_gold bigint;
  v_chips bigint;
  v_n bigint;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  select gold_balance, casino_chips into v_gold, v_chips from public.myworld_players where user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'PROFILE_MISSING'); end if;
  v_n := coalesce(p_chips, coalesce(v_chips, 0));
  if v_n < 1 or v_n > coalesce(v_chips, 0) then
    return jsonb_build_object('ok', false, 'error', 'NOT_ENOUGH_CHIPS', 'chips', coalesce(v_chips, 0));
  end if;
  update public.myworld_players
     set gold_balance = coalesce(v_gold, 0) + v_n * 100,
         casino_chips = v_chips - v_n,
         updated_at = now()
   where user_id = v_uid;
  return jsonb_build_object('ok', true, 'chips', v_chips - v_n, 'goldBalance', coalesce(v_gold, 0) + v_n * 100, 'cashed', v_n);
end;
$function$;

-- 룰렛 1회 (서버 난수 · 배팅 검증 · 정산)
--  p_bets: [{"k":"n","v":17,"a":10}, {"k":"red","a":5}, ...]
--  k: n(번호 35:1) · red/black/odd/even/low/high(1:1) · d1/d2/d3(다즌 2:1) · c1/c2/c3(컬럼 2:1)
create or replace function public.myworld_casino_spin(p_bets jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_uid uuid := auth.uid();
  v_chips bigint;
  v_total bigint := 0;
  v_payout bigint := 0;
  v_res int;
  v_is_red boolean;
  b jsonb;
  k text;
  v int;
  a bigint;
  v_win boolean;
  v_mult int;
  v_last timestamptz;
  v_reds int[] := array[1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  if p_bets is null or jsonb_typeof(p_bets) <> 'array' or jsonb_array_length(p_bets) < 1 or jsonb_array_length(p_bets) > 60 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_BETS');
  end if;

  -- 배팅 검증 + 총액
  for b in select * from jsonb_array_elements(p_bets) loop
    k := b->>'k';
    a := coalesce((b->>'a')::bigint, 0);
    if a < 1 or a > 100000 then return jsonb_build_object('ok', false, 'error', 'INVALID_AMOUNT'); end if;
    if k = 'n' then
      v := (b->>'v')::int;
      if v is null or v < 0 or v > 36 then return jsonb_build_object('ok', false, 'error', 'INVALID_NUMBER'); end if;
    elsif k not in ('red','black','odd','even','low','high','d1','d2','d3','c1','c2','c3') then
      return jsonb_build_object('ok', false, 'error', 'INVALID_BET_TYPE');
    end if;
    v_total := v_total + a;
  end loop;
  if v_total > 100000 then return jsonb_build_object('ok', false, 'error', 'BET_LIMIT', 'limit', 100000); end if;

  select casino_chips into v_chips from public.myworld_players where user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'PROFILE_MISSING'); end if;
  if coalesce(v_chips, 0) < v_total then
    return jsonb_build_object('ok', false, 'error', 'NOT_ENOUGH_CHIPS', 'chips', coalesce(v_chips, 0), 'need', v_total);
  end if;

  -- 연타 방지 (휠 연출 시간)
  select max(created_at) into v_last from public.myworld_casino_spins where user_id = v_uid;
  if v_last is not null and now() - v_last < interval '4 seconds' then
    return jsonb_build_object('ok', false, 'error', 'TOO_FAST');
  end if;

  v_res := floor(random() * 37)::int;
  v_is_red := v_res = any(v_reds);

  for b in select * from jsonb_array_elements(p_bets) loop
    k := b->>'k';
    a := (b->>'a')::bigint;
    v_win := false; v_mult := 0;
    if k = 'n' then
      v_win := (b->>'v')::int = v_res; v_mult := 36;
    elsif v_res <> 0 then
      v_mult := case when k in ('d1','d2','d3','c1','c2','c3') then 3 else 2 end;
      v_win := case k
        when 'red' then v_is_red
        when 'black' then not v_is_red
        when 'odd' then v_res % 2 = 1
        when 'even' then v_res % 2 = 0
        when 'low' then v_res between 1 and 18
        when 'high' then v_res between 19 and 36
        when 'd1' then v_res between 1 and 12
        when 'd2' then v_res between 13 and 24
        when 'd3' then v_res between 25 and 36
        when 'c1' then v_res % 3 = 1
        when 'c2' then v_res % 3 = 2
        when 'c3' then v_res % 3 = 0
        else false end;
    end if;
    if v_win then v_payout := v_payout + a * v_mult; end if;
  end loop;

  v_chips := v_chips - v_total + v_payout;
  update public.myworld_players set casino_chips = v_chips, updated_at = now() where user_id = v_uid;
  insert into public.myworld_casino_spins (user_id, bets, total_bet, result, payout, chips_after)
  values (v_uid, p_bets, v_total, v_res, v_payout, v_chips);

  return jsonb_build_object('ok', true, 'result', v_res, 'red', v_is_red, 'totalBet', v_total, 'payout', v_payout, 'chips', v_chips);
end;
$function$;

revoke all on function public.myworld_casino_state() from public, anon;
revoke all on function public.myworld_casino_buy_chips(bigint) from public, anon;
revoke all on function public.myworld_casino_cashout(bigint) from public, anon;
revoke all on function public.myworld_casino_spin(jsonb) from public, anon;
grant execute on function public.myworld_casino_state() to authenticated;
grant execute on function public.myworld_casino_buy_chips(bigint) to authenticated;
grant execute on function public.myworld_casino_cashout(bigint) to authenticated;
grant execute on function public.myworld_casino_spin(jsonb) to authenticated;
