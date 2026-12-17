-- ============================================================
-- v0.539 해적 카지노: 칩 환율 1칩 = 10,000골드 + 4번 방 해적 당구장
-- (적용자: Claude · 2026-12-17)
--
-- 1) 환율 전환 (1칩=100골드 → 1칩=10,000골드) — 골드 가치 그대로 유지
--    · 진행 중인 해골 보드게임은 취소하고 낸 칩(paid)을 돌려줌
--    · 보유 칩 ÷100 (100칩 미만 나머지는 ×100골드로 돌려줌)
--    · 공용 잭팟 ÷100, 지난 기록(myworld_casino_spins) 금액 ÷100 (통계 단위 맞춤)
--    · 한도: 칩 구매 1회 최대 10,000칩, 룰렛·바카라 한 판 최대 1,000칩(=1천만 골드, 이전과 같은 골드 금액)
--    · 보드게임 단위 1·2·3·5칩, 잭팟 칸 몫은 잭팟×단위/20(최대25%)·/10(최대50%)로 골드 비율 유지
--    · 칩 구매 함수는 환율 인자(p_rate)를 받아 예전 화면(1칩=100골드로 알고 있는 탭)이 구매하지 못하게 막음
--    · 여러 번 실행해도 환산은 한 번만 (myworld_casino_config.chip_rate 표시)
-- 2) 해적 당구장 정산 (myworld_casino_billiards)
--    · 판돈 10~1,000칩, 모드별 목표 점수 달성 시 판돈×2 지급, 미달 시 판돈 잃음
--    · 판 시작 때 서버가 1회용 세션 발급(판돈 선차감), 세션당 정산 1번
--    · 최소 샷 수 + 최소 플레이 시간(샷당 2.5초, 최소 20초) 미달이면 무효(지급 없음)
--    · 하루(한국시간) 당구 순이익 상한 3,000칩 — 이기면 상한을 넘는 판은 시작 자체를 막음
--    · 40분 넘게 정산 안 된 세션은 만료(판돈 잃음)
-- ============================================================

create table if not exists public.myworld_casino_config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.myworld_casino_config enable row level security;

-- ---------- 1) 데이터 환산 (한 번만) ----------
do $conv$
declare
  r record;
begin
  if exists (select 1 from public.myworld_casino_config where key = 'chip_rate' and (value #>> '{}')::int = 10000) then
    raise notice 'chip rate already 10000 — skip conversion';
    return;
  end if;

  -- 진행 중인 보드게임: 낸 칩 돌려주고 판 취소
  for r in select user_id, paid from public.myworld_casino_board loop
    update public.myworld_players set casino_chips = coalesce(casino_chips, 0) + coalesce(r.paid, 0), updated_at = now()
     where user_id = r.user_id;
  end loop;
  delete from public.myworld_casino_board;

  -- 보유 칩 ÷100, 나머지는 골드로
  update public.myworld_players
     set gold_balance = coalesce(gold_balance, 0) + (casino_chips % 100) * 100,
         casino_chips = casino_chips / 100,
         updated_at = now()
   where coalesce(casino_chips, 0) > 0;

  update public.myworld_casino_jackpot set amount = amount / 100, updated_at = now();

  update public.myworld_casino_spins
     set total_bet = round(total_bet / 100.0),
         payout = round(payout / 100.0),
         chips_after = round(chips_after / 100.0);

  insert into public.myworld_casino_config (key, value) values ('chip_rate', '10000'::jsonb)
  on conflict (key) do update set value = excluded.value, updated_at = now();
end
$conv$;

-- ---------- 칩 구매 / 환전 ----------
drop function if exists public.myworld_casino_buy_chips(bigint);
create or replace function public.myworld_casino_buy_chips(p_chips bigint, p_rate integer)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_cost bigint;
  v_gold bigint;
  v_chips bigint;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  if p_rate is distinct from 10000 then return jsonb_build_object('ok', false, 'error', 'RATE_CHANGED', 'rate', 10000); end if;
  if p_chips is null or p_chips < 1 or p_chips > 10000 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_AMOUNT');
  end if;
  v_cost := p_chips * 10000;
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
$$;

create or replace function public.myworld_casino_cashout(p_chips bigint)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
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
     set gold_balance = coalesce(v_gold, 0) + v_n * 10000,
         casino_chips = v_chips - v_n,
         updated_at = now()
   where user_id = v_uid;
  return jsonb_build_object('ok', true, 'chips', v_chips - v_n, 'goldBalance', coalesce(v_gold, 0) + v_n * 10000, 'cashed', v_n);
end;
$$;

-- ---------- 상태 (환율 10000 알림) ----------
create or replace function public.myworld_casino_state()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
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
  return jsonb_build_object('ok', true, 'chips', coalesce(v_chips, 0), 'goldBalance', coalesce(v_gold, 0), 'recent', v_recent, 'bacRecent', v_bac, 'rate', 10000);
end;
$$;

-- ---------- 룰렛·바카라 한도 1,000칩 ----------
do $lim$
declare
  f text;
begin
  -- 룰렛
  f := pg_get_functiondef('public.myworld_casino_spin(jsonb)'::regprocedure);
  if position('if a < 1 or a > 100000 then' in f) > 0 then
    f := replace(f, 'if a < 1 or a > 100000 then', 'if a < 1 or a > 1000 then');
    f := replace(f, 'if v_total > 100000 then return jsonb_build_object(''ok'', false, ''error'', ''BET_LIMIT'', ''limit'', 100000); end if;',
                    'if v_total > 1000 then return jsonb_build_object(''ok'', false, ''error'', ''BET_LIMIT'', ''limit'', 1000); end if;');
    execute f;
  end if;
  -- 바카라
  f := pg_get_functiondef('public.myworld_casino_baccarat(jsonb)'::regprocedure);
  if position('if v_total > 100000 then' in f) > 0 then
    f := replace(f, 'if v_total > 100000 then return jsonb_build_object(''ok'', false, ''error'', ''BET_LIMIT'', ''limit'', 100000); end if;',
                    'if v_total > 1000 then return jsonb_build_object(''ok'', false, ''error'', ''BET_LIMIT'', ''limit'', 1000); end if;');
    execute f;
  end if;
  -- 보드게임 단위 1·2·3·5칩
  f := pg_get_functiondef('public.myworld_casino_board_start(integer)'::regprocedure);
  if position('p_unit not in (1, 5, 10, 50, 100, 500)' in f) > 0 then
    f := replace(f, 'p_unit not in (1, 5, 10, 50, 100, 500)', 'p_unit not in (1, 2, 3, 5)');
    execute f;
  end if;
  -- 보드게임 잭팟 칸 몫 (골드 비율 유지: 단위가 100배 비싸졌으므로 나누는 수 ÷100)
  f := pg_get_functiondef('public.myworld_casino_board_roll()'::regprocedure);
  if position('floor(v_jp * b.unit / 2000.0)' in f) > 0 then
    f := replace(f, 'floor(v_jp * b.unit / 2000.0)', 'floor(v_jp * b.unit / 20.0)');
    f := replace(f, 'floor(v_jp * b.unit / 1000.0)', 'floor(v_jp * b.unit / 10.0)');
    execute f;
  end if;
  -- 남은 검증: 바뀌지 않았으면 실패시켜 전체 롤백
  if position('a > 1000 then' in pg_get_functiondef('public.myworld_casino_spin(jsonb)'::regprocedure)) = 0
     or position('v_total > 1000 then' in pg_get_functiondef('public.myworld_casino_baccarat(jsonb)'::regprocedure)) = 0
     or position('(1, 2, 3, 5)' in pg_get_functiondef('public.myworld_casino_board_start(integer)'::regprocedure)) = 0
     or position('b.unit / 20.0' in pg_get_functiondef('public.myworld_casino_board_roll()'::regprocedure)) = 0 then
    raise exception 'casino limit rewrite failed';
  end if;
end
$lim$;

-- ---------- 2) 해적 당구장 ----------
create table if not exists public.myworld_casino_billiards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mode text not null,
  stake bigint not null check (stake between 10 and 1000),
  target integer not null,
  status text not null default 'active' check (status in ('active', 'win', 'lose', 'invalid', 'expired')),
  score integer,
  shots integer,
  payout bigint not null default 0,
  kst_day date not null default (now() at time zone 'Asia/Seoul')::date,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists myworld_casino_billiards_user_day on public.myworld_casino_billiards (user_id, kst_day);
create unique index if not exists myworld_casino_billiards_one_active on public.myworld_casino_billiards (user_id) where status = 'active';
alter table public.myworld_casino_billiards enable row level security;
drop policy if exists "billiards own select" on public.myworld_casino_billiards;
create policy "billiards own select" on public.myworld_casino_billiards for select to authenticated using (user_id = auth.uid());

-- 모드별 목표 점수 · 최소 샷 수
create or replace function public.myworld_billiards_rules()
returns jsonb language sql immutable as $$
  select jsonb_build_object(
    'threecushion', jsonb_build_object('target', 900,  'minShots', 3),
    'sagu',         jsonb_build_object('target', 1600, 'minShots', 20),
    'libre',        jsonb_build_object('target', 1000, 'minShots', 20),
    'nineball',     jsonb_build_object('target', 600,  'minShots', 1),
    'eightball',    jsonb_build_object('target', 1100, 'minShots', 4),
    'snooker',      jsonb_build_object('target', 1000, 'minShots', 4),
    'reveal',       jsonb_build_object('target', 1000, 'minShots', 5),
    'dailyCap', 3000, 'minStake', 10, 'maxStake', 1000, 'secPerShot', 2.5, 'minSec', 20, 'expireMin', 40
  );
$$;

-- 오래된 세션 만료 처리 (내부용)
create or replace function public.myworld_billiards_expire(p_uid uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update public.myworld_casino_billiards
     set status = 'expired', finished_at = now(), payout = 0
   where user_id = p_uid and status = 'active' and started_at < now() - interval '40 minutes';
end;
$$;
revoke all on function public.myworld_billiards_expire(uuid) from public, anon, authenticated;

-- 오늘(한국시간) 당구 순이익 (칩)
create or replace function public.myworld_billiards_today_net(p_uid uuid)
returns bigint language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(sum(payout - stake), 0)::bigint
    from public.myworld_casino_billiards
   where user_id = p_uid and kst_day = (now() at time zone 'Asia/Seoul')::date and status <> 'active';
$$;
revoke all on function public.myworld_billiards_today_net(uuid) from public, anon, authenticated;

create or replace function public.myworld_billiards_state()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_rules jsonb := public.myworld_billiards_rules();
  v_net bigint;
  v_chips bigint;
  v_act record;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  perform public.myworld_billiards_expire(v_uid);
  select casino_chips into v_chips from public.myworld_players where user_id = v_uid;
  v_net := public.myworld_billiards_today_net(v_uid);
  select id, mode, stake, target, started_at into v_act from public.myworld_casino_billiards where user_id = v_uid and status = 'active';
  return jsonb_build_object('ok', true, 'rules', v_rules, 'todayNet', v_net,
    'remaining', greatest(0, (v_rules->>'dailyCap')::bigint - v_net), 'chips', coalesce(v_chips, 0),
    'active', case when v_act.id is null then null else jsonb_build_object('id', v_act.id, 'mode', v_act.mode, 'stake', v_act.stake, 'target', v_act.target, 'startedAt', v_act.started_at) end);
end;
$$;

create or replace function public.myworld_billiards_start(p_mode text, p_stake bigint)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_rules jsonb := public.myworld_billiards_rules();
  v_rule jsonb;
  v_chips bigint;
  v_net bigint;
  v_cap bigint;
  v_act record;
  v_id uuid;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  v_rule := v_rules -> p_mode;
  if p_mode is null or v_rule is null or jsonb_typeof(v_rule) <> 'object' then return jsonb_build_object('ok', false, 'error', 'INVALID_MODE'); end if;
  if p_stake is null or p_stake < 10 or p_stake > 1000 then return jsonb_build_object('ok', false, 'error', 'INVALID_AMOUNT'); end if;

  select casino_chips into v_chips from public.myworld_players where user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'PROFILE_MISSING'); end if;

  perform public.myworld_billiards_expire(v_uid);
  select id, started_at into v_act from public.myworld_casino_billiards where user_id = v_uid and status = 'active' for update;
  if v_act.id is not null then
    -- 방금 시작한 판(연타·중복 요청)은 그대로 두고 알림, 오래된 판(창을 닫고 떠난 판)은 패배 처리
    if v_act.started_at > now() - interval '15 seconds' then
      return jsonb_build_object('ok', false, 'error', 'ACTIVE_SESSION');
    end if;
    update public.myworld_casino_billiards set status = 'lose', finished_at = now(), payout = 0 where id = v_act.id;
  end if;

  v_cap := (v_rules->>'dailyCap')::bigint;
  v_net := public.myworld_billiards_today_net(v_uid);
  if v_net + p_stake > v_cap then
    return jsonb_build_object('ok', false, 'error', 'DAILY_LIMIT', 'todayNet', v_net, 'cap', v_cap, 'remaining', greatest(0, v_cap - v_net));
  end if;
  if coalesce(v_chips, 0) < p_stake then
    return jsonb_build_object('ok', false, 'error', 'NOT_ENOUGH_CHIPS', 'chips', coalesce(v_chips, 0), 'need', p_stake);
  end if;

  v_chips := v_chips - p_stake;
  update public.myworld_players set casino_chips = v_chips, updated_at = now() where user_id = v_uid;
  insert into public.myworld_casino_billiards (user_id, mode, stake, target)
  values (v_uid, p_mode, p_stake, (v_rule->>'target')::int)
  returning id into v_id;
  return jsonb_build_object('ok', true, 'sessionId', v_id, 'mode', p_mode, 'stake', p_stake,
    'target', (v_rule->>'target')::int, 'minShots', (v_rule->>'minShots')::int, 'chips', v_chips,
    'todayNet', v_net, 'cap', v_cap);
end;
$$;

create or replace function public.myworld_billiards_finish(p_session uuid, p_score integer, p_shots integer)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_rules jsonb := public.myworld_billiards_rules();
  s public.myworld_casino_billiards%rowtype;
  v_rule jsonb;
  v_chips bigint;
  v_elapsed numeric;
  v_need numeric;
  v_status text;
  v_payout bigint := 0;
  v_reason text := null;
  v_score int := greatest(0, least(coalesce(p_score, 0), 100000));
  v_shots int := greatest(0, least(coalesce(p_shots, 0), 500));
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  select casino_chips into v_chips from public.myworld_players where user_id = v_uid for update;
  select * into s from public.myworld_casino_billiards where id = p_session and user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'NO_SESSION'); end if;
  if s.status <> 'active' then return jsonb_build_object('ok', false, 'error', 'ALREADY_SETTLED', 'status', s.status, 'payout', s.payout); end if;
  if s.started_at < now() - interval '40 minutes' then
    update public.myworld_casino_billiards set status = 'expired', finished_at = now() where id = s.id;
    return jsonb_build_object('ok', false, 'error', 'EXPIRED');
  end if;

  v_rule := v_rules -> s.mode;
  v_elapsed := extract(epoch from (now() - s.started_at));
  v_need := greatest((v_rules->>'minSec')::numeric, v_shots * (v_rules->>'secPerShot')::numeric);

  if v_score >= s.target and v_shots < (v_rule->>'minShots')::int then
    v_status := 'invalid'; v_reason := 'TOO_FEW_SHOTS';
  elsif v_score >= s.target and v_elapsed < v_need then
    v_status := 'invalid'; v_reason := 'TOO_FAST';
  elsif v_score >= s.target then
    v_status := 'win'; v_payout := s.stake * 2;
  else
    v_status := 'lose';
  end if;

  v_chips := coalesce(v_chips, 0) + v_payout;
  update public.myworld_players set casino_chips = v_chips, updated_at = now() where user_id = v_uid;
  update public.myworld_casino_billiards
     set status = v_status, score = v_score, shots = v_shots, payout = v_payout, finished_at = now()
   where id = s.id;
  insert into public.myworld_casino_spins (user_id, game, bets, total_bet, result, payout, chips_after, detail)
  values (v_uid, 'billiards', jsonb_build_object('mode', s.mode, 'stake', s.stake), s.stake,
          case v_status when 'win' then 1 else 0 end, v_payout, v_chips,
          jsonb_build_object('session', s.id, 'score', v_score, 'shots', v_shots, 'target', s.target, 'status', v_status, 'sec', round(v_elapsed)));
  return jsonb_build_object('ok', true, 'status', v_status, 'reason', v_reason, 'payout', v_payout, 'stake', s.stake,
    'target', s.target, 'score', v_score, 'chips', v_chips, 'todayNet', public.myworld_billiards_today_net(v_uid),
    'cap', (v_rules->>'dailyCap')::bigint);
end;
$$;

revoke all on function public.myworld_casino_buy_chips(bigint, integer) from public, anon;
revoke all on function public.myworld_billiards_state() from public, anon;
revoke all on function public.myworld_billiards_start(text, bigint) from public, anon;
revoke all on function public.myworld_billiards_finish(uuid, integer, integer) from public, anon;
grant execute on function public.myworld_casino_buy_chips(bigint, integer) to authenticated;
grant execute on function public.myworld_billiards_state() to authenticated;
grant execute on function public.myworld_billiards_start(text, bigint) to authenticated;
grant execute on function public.myworld_billiards_finish(uuid, integer, integer) to authenticated;

-- ---------- 3) 웹 GP 당구 종료 (당구는 마이월드 해적 당구장에서 칩으로만) ----------
-- games/billiards.html 의 GP 보상 판을 서버에서도 막음 (링크를 지워도 함수를 직접 부를 수 있으므로)
do $gp$
declare
  f text := pg_get_functiondef('public.start_onetoria_game_session(text)'::regprocedure);
begin
  if position('GAME_RETIRED' in f) > 0 then return; end if;
  if (select count(*) from regexp_matches(f, '\mbegin\M', 'gi')) <> 1 then
    raise exception 'start_onetoria_game_session: unexpected body shape';
  end if;
  f := regexp_replace(f, '(\mbegin\M)', E'\\1\n  if p_game_id = ''billiards'' then\n    return jsonb_build_object(''ok'', false, ''error'', ''GAME_RETIRED'', ''message'', ''당구는 마이월드 망자의 보물섬 해적 당구장으로 옮겨졌습니다.'');\n  end if;', 'i');
  execute f;
end
$gp$;
