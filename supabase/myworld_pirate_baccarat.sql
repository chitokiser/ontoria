-- ============================================================
-- 🃏 해골섬 해적 카지노 2번 방 · 바카라 (v0.520)
--  * 룰렛방과 같은 칩(myworld_players.casino_chips)을 그대로 사용
--  * 카드·승패·지급은 모두 서버가 결정 (클라이언트는 연출만)
--  * 표준 푼토 방코 규칙 (서드 카드 룰 포함)
--    플레이어 1:1 · 뱅커 0.95:1(커미션 5%) · 타이 8:1 · 플레이어/뱅커 페어 11:1
--    타이가 나오면 플레이어·뱅커 배팅은 돌려줌
--  * 카드: 0~51 (rank = c % 13 + 1 → 1=A … 11=J 12=Q 13=K, suit = c / 13 → 0♠ 1♥ 2♦ 3♣)
-- ============================================================

alter table public.myworld_casino_spins add column if not exists game text not null default 'roulette';
alter table public.myworld_casino_spins add column if not exists detail jsonb;
create index if not exists myworld_casino_spins_user_game_idx on public.myworld_casino_spins (user_id, game, created_at desc);

-- 상태 조회: 룰렛 최근 결과 + 바카라 최근 결과(0=플레이어 1=뱅커 2=타이)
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
  v_bac jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  select casino_chips, gold_balance into v_chips, v_gold from public.myworld_players where user_id = v_uid;
  if not found then return jsonb_build_object('ok', false, 'error', 'PROFILE_MISSING'); end if;
  select coalesce(jsonb_agg(result order by created_at desc), '[]'::jsonb) into v_recent
    from (select result, created_at from public.myworld_casino_spins where user_id = v_uid and game = 'roulette' order by created_at desc limit 12) t;
  select coalesce(jsonb_agg(result order by created_at desc), '[]'::jsonb) into v_bac
    from (select result, created_at from public.myworld_casino_spins where user_id = v_uid and game = 'baccarat' order by created_at desc limit 48) t;
  return jsonb_build_object('ok', true, 'chips', coalesce(v_chips, 0), 'goldBalance', coalesce(v_gold, 0), 'recent', v_recent, 'bacRecent', v_bac, 'rate', 100);
end;
$function$;

-- 룰렛: 연타 방지를 룰렛 기록만 보도록 (바카라 직후 룰렛이 막히지 않게)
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
  select max(created_at) into v_last from public.myworld_casino_spins where user_id = v_uid and game = 'roulette';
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
  insert into public.myworld_casino_spins (user_id, game, bets, total_bet, result, payout, chips_after)
  values (v_uid, 'roulette', p_bets, v_total, v_res, v_payout, v_chips);
  return jsonb_build_object('ok', true, 'result', v_res, 'red', v_is_red, 'totalBet', v_total, 'payout', v_payout, 'chips', v_chips);
end;
$function$;

-- 바카라 1판
--  p_bets: {"p":10,"b":0,"t":5,"pp":0,"bp":1}
create or replace function public.myworld_casino_baccarat(p_bets jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_uid uuid := auth.uid();
  v_chips bigint;
  a_p bigint; a_b bigint; a_t bigint; a_pp bigint; a_bp bigint;
  v_total bigint;
  v_payout bigint := 0;
  v_last timestamptz;
  pc int[]; bc int[];
  pt int; bt int;
  p3 int := null;  -- 플레이어 세 번째 카드 점수
  v_draw boolean;
  v_win text;
  v_ppair boolean; v_bpair boolean;
  v_res int;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  if p_bets is null or jsonb_typeof(p_bets) <> 'object' then return jsonb_build_object('ok', false, 'error', 'INVALID_BETS'); end if;
  a_p := greatest(0, coalesce((p_bets->>'p')::bigint, 0));
  a_b := greatest(0, coalesce((p_bets->>'b')::bigint, 0));
  a_t := greatest(0, coalesce((p_bets->>'t')::bigint, 0));
  a_pp := greatest(0, coalesce((p_bets->>'pp')::bigint, 0));
  a_bp := greatest(0, coalesce((p_bets->>'bp')::bigint, 0));
  v_total := a_p + a_b + a_t + a_pp + a_bp;
  if v_total < 1 then return jsonb_build_object('ok', false, 'error', 'INVALID_AMOUNT'); end if;
  if v_total > 100000 then return jsonb_build_object('ok', false, 'error', 'BET_LIMIT', 'limit', 100000); end if;

  select casino_chips into v_chips from public.myworld_players where user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'PROFILE_MISSING'); end if;
  if coalesce(v_chips, 0) < v_total then
    return jsonb_build_object('ok', false, 'error', 'NOT_ENOUGH_CHIPS', 'chips', coalesce(v_chips, 0), 'need', v_total);
  end if;
  select max(created_at) into v_last from public.myworld_casino_spins where user_id = v_uid and game = 'baccarat';
  if v_last is not null and now() - v_last < interval '4 seconds' then
    return jsonb_build_object('ok', false, 'error', 'TOO_FAST');
  end if;

  -- 딜: P1 B1 P2 B2 (8덱 슈 근사 · 서버 난수)
  pc := array[floor(random() * 52)::int, 0]; bc := array[floor(random() * 52)::int, 0];
  pc[2] := floor(random() * 52)::int; bc[2] := floor(random() * 52)::int;
  pt := (least(10, pc[1] % 13 + 1) % 10 + least(10, pc[2] % 13 + 1) % 10) % 10;
  bt := (least(10, bc[1] % 13 + 1) % 10 + least(10, bc[2] % 13 + 1) % 10) % 10;

  if pt < 8 and bt < 8 then
    -- 플레이어: 0~5 드로우, 6·7 스탠드
    if pt <= 5 then
      pc := pc || floor(random() * 52)::int;
      p3 := least(10, pc[3] % 13 + 1) % 10;
      pt := (pt + p3) % 10;
    end if;
    -- 뱅커
    if p3 is null then
      v_draw := bt <= 5;
    else
      v_draw := case
        when bt <= 2 then true
        when bt = 3 then p3 <> 8
        when bt = 4 then p3 between 2 and 7
        when bt = 5 then p3 between 4 and 7
        when bt = 6 then p3 in (6, 7)
        else false end;
    end if;
    if v_draw then
      bc := bc || floor(random() * 52)::int;
      bt := (bt + least(10, bc[3] % 13 + 1) % 10) % 10;
    end if;
  end if;

  v_win := case when pt > bt then 'P' when bt > pt then 'B' else 'T' end;
  v_res := case v_win when 'P' then 0 when 'B' then 1 else 2 end;
  v_ppair := (pc[1] % 13) = (pc[2] % 13);
  v_bpair := (bc[1] % 13) = (bc[2] % 13);

  if v_win = 'P' then v_payout := v_payout + a_p * 2;
  elsif v_win = 'B' then v_payout := v_payout + a_b + floor(a_b * 0.95)::bigint;
  else v_payout := v_payout + a_p + a_b + a_t * 9;
  end if;
  if v_ppair then v_payout := v_payout + a_pp * 12; end if;
  if v_bpair then v_payout := v_payout + a_bp * 12; end if;

  v_chips := v_chips - v_total + v_payout;
  update public.myworld_players set casino_chips = v_chips, updated_at = now() where user_id = v_uid;
  insert into public.myworld_casino_spins (user_id, game, bets, total_bet, result, payout, chips_after, detail)
  values (v_uid, 'baccarat', p_bets, v_total, v_res, v_payout, v_chips,
          jsonb_build_object('p', to_jsonb(pc), 'b', to_jsonb(bc), 'pt', pt, 'bt', bt, 'pp', v_ppair, 'bp', v_bpair));

  return jsonb_build_object('ok', true, 'player', to_jsonb(pc), 'banker', to_jsonb(bc), 'pTotal', pt, 'bTotal', bt,
    'winner', v_win, 'pPair', v_ppair, 'bPair', v_bpair, 'totalBet', v_total, 'payout', v_payout, 'chips', v_chips);
end;
$function$;

revoke all on function public.myworld_casino_baccarat(jsonb) from public, anon;
grant execute on function public.myworld_casino_baccarat(jsonb) to authenticated;
