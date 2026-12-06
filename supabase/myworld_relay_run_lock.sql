-- ============================================================
-- ONETORIA 마이월드 — 🏟️ 이어달리기: 경기 중 응원 금지 (v0.229 버그 수정) + 📺 정산 중계 결과 조회
-- 적용자: Claude (2026-12-06) · Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
-- 의존: myworld_relay_stone.sql
--
-- 문제: 경기가 진행 중일 때도 다음 경기 응원이 열려 있어, 지금 달리는 경기에 거는 것처럼 보였음.
-- 수정: 직전 경기 출발 후 95초(경기 진행 + 정산) 동안은 응원 거부 → 'race_running'.
--       나머지 규칙(💎 1회 1~1,000 · 경기당 3,000 · 출발 60초 전 마감)은 그대로.
-- ============================================================

create or replace function public.myworld_relay_bet_stone(p_stadium uuid, p_race bigint, p_team smallint, p_amount bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now double precision := extract(epoch from now());
  v_stone bigint;
  v_name text;
  v_mine bigint;
  st record;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  if p_team < 0 or p_team > 3 then return jsonb_build_object('ok', false, 'error', 'bad_team'); end if;
  if p_amount < 1 or p_amount > 1000 then return jsonb_build_object('ok', false, 'error', 'bad_amount'); end if;
  select * into st from myworld_relay_stadiums where id = p_stadium;
  if st is null or not st.active then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if v_now > p_race * 600 - 60 then return jsonb_build_object('ok', false, 'error', 'betting_closed'); end if;
  if p_race * 600 - v_now > 1260 then return jsonb_build_object('ok', false, 'error', 'too_early'); end if;
  -- v0.229: 직전 경기 진행·정산 중(출발 후 95초)에는 응원 금지
  if v_now < (p_race - 1) * 600 + 95 then return jsonb_build_object('ok', false, 'error', 'race_running'); end if;
  select floor(coalesce((consumables ->> 'magicStone')::numeric, 0))::bigint, char_name into v_stone, v_name
    from myworld_players where user_id = v_uid;
  if coalesce(v_stone, 0) < p_amount then return jsonb_build_object('ok', false, 'error', 'stone'); end if;
  select coalesce(sum(amount), 0) into v_mine from myworld_relay_bets where stadium_id = p_stadium and race_no = p_race and user_id = v_uid;
  if v_mine + p_amount > 3000 then return jsonb_build_object('ok', false, 'error', 'limit'); end if;
  insert into myworld_relay_bets as b (stadium_id, race_no, user_id, char_name, team, amount)
  values (p_stadium, p_race, v_uid, coalesce(v_name, ''), p_team, p_amount)
  on conflict (stadium_id, race_no, user_id, team) do update set amount = b.amount + excluded.amount, created_at = now();
  return jsonb_build_object('ok', true, 'currency', 'stone');
end;
$$;
grant execute on function public.myworld_relay_bet_stone(uuid, bigint, smallint, bigint) to authenticated;

-- ============================================================
-- 📺 정산 중계용 결과 조회 (v0.229): 한 경기의 정산 내역을 그대로 풀어서 돌려줌
--  winner · pools(팀별 응원) · pool · tax · lord_name · jackpot_in · seed · prize · paid · winners · carry · mine(내 응원) · my_win(내 보상)
--  계산식은 myworld_relay_settle(seed 버전)과 동일: seed = floor(이월/4), prize = (응원 - 세금) + seed×4, carry = (prize - 지급) + (이월 - seed×4)
-- ============================================================
create or replace function public.myworld_relay_result(p_stadium uuid, p_race bigint)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  r record;
  v_seed bigint;
  v_prize bigint;
  v_pools jsonb;
  v_mine jsonb;
  v_my_win bigint;
  v_lord text;
begin
  select * into r from myworld_relay_results where stadium_id = p_stadium and race_no = p_race;
  if r is null then return jsonb_build_object('ok', false, 'error', 'not_settled'); end if;
  v_seed := floor(r.jackpot_in / 4);
  v_prize := (r.pool - r.tax) + v_seed * 4;
  select coalesce(jsonb_agg(coalesce(b.p, 0) order by t), '[]'::jsonb) into v_pools
    from generate_series(0, 3) t
    left join (select team, sum(amount) p from myworld_relay_bets where stadium_id = p_stadium and race_no = p_race group by team) b on b.team = t;
  select coalesce(jsonb_agg(jsonb_build_object('team', team, 'amount', amount)), '[]'::jsonb) into v_mine
    from myworld_relay_bets where stadium_id = p_stadium and race_no = p_race and user_id = v_uid;
  select coalesce(sum(amount), 0) into v_my_win
    from myworld_relay_payouts where stadium_id = p_stadium and race_no = p_race and user_id = v_uid and kind = 'win';
  select char_name into v_lord from myworld_players where user_id = r.lord_id;
  return jsonb_build_object('ok', true, 'winner', r.winner, 'pools', v_pools, 'pool', r.pool, 'tax', r.tax, 'lord_name', v_lord,
    'jackpot_in', r.jackpot_in, 'seed', v_seed, 'prize', v_prize, 'paid', r.jackpot_out, 'winners', r.winners,
    'carry', greatest(0, v_prize - r.jackpot_out) + (r.jackpot_in - v_seed * 4),
    'mine', v_mine, 'my_win', v_my_win);
end;
$$;
grant execute on function public.myworld_relay_result(uuid, bigint) to anon, authenticated;
