-- ============================================================
-- ONETORIA 마이월드 — 🏟️ 이어달리기: 이월 상금을 시스템이 4팀에 균등 배팅 (v0.217)
-- 적용자: Claude (2026-12-05) · Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
-- 의존: supabase/myworld_relay.sql
--
-- 규칙 (운영자 요청)
--  · 정산 시점의 이월 상금 J를 시스템이 4팀에 똑같이 s = floor(J/4)씩 배팅한 것으로 계산 (나머지는 이월 유지)
--  · 시스템 배팅분은 영주 세금 없음 → 세금 = 유저 판돈 P의 10%
--  · 상금 풀 = 유저 판돈 90% + 시스템 배팅 4s
--  · 우승팀에 건 금액(유저 w + 시스템 s) 비율대로 나눔 → 유저는 상금 × 금액/(w+s)
--  · 시스템 몫(상금 × s/(w+s))은 그대로 다음 경기 이월 상금으로 → 시스템은 이익을 가져가지 않고 판돈을 계속 굴림
--  · 우승팀에 건 유저가 없으면 상금 전액이 시스템 몫 = 전액 이월 (기존과 같음)
--  · 정산은 같은 경기장의 이전 미정산 경기(배팅 있는 것)를 먼저 처리해 이월 순서를 지킴
-- ============================================================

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
  v_seed bigint;
  v_rem bigint;
  v_prize bigint;
  v_win_pool bigint;
  v_lord uuid;
  v_winners int := 0;
  v_paid bigint := 0;
  v_sys bigint;
  b record;
  prev record;
  v_share bigint;
begin
  if v_now < p_race * 600 + 90 then return jsonb_build_object('ok', false, 'error', 'not_finished'); end if;
  select * into st from myworld_relay_stadiums where id = p_stadium for update;
  if st is null then return jsonb_build_object('ok', false, 'error', 'no_stadium'); end if;
  if exists (select 1 from myworld_relay_results where stadium_id = p_stadium and race_no = p_race) then
    return jsonb_build_object('ok', true, 'already', true);
  end if;
  -- 이전 미정산 경기부터 (이월 상금 순서 보장)
  for prev in
    select distinct race_no from myworld_relay_bets bb
     where bb.stadium_id = p_stadium and bb.race_no < p_race
       and not exists (select 1 from myworld_relay_results r where r.stadium_id = p_stadium and r.race_no = bb.race_no)
     order by race_no
  loop
    perform public.myworld_relay_settle(p_stadium, prev.race_no);
  end loop;
  select * into st from myworld_relay_stadiums where id = p_stadium;

  v_winner := myworld_relay_winner(p_stadium, p_race);
  select coalesce(sum(amount), 0) into v_pool from myworld_relay_bets where stadium_id = p_stadium and race_no = p_race;
  select coalesce(sum(amount), 0) into v_win_pool from myworld_relay_bets where stadium_id = p_stadium and race_no = p_race and team = v_winner;
  select owner_id into v_lord from myworld_territories where tile_key = st.tile_key;
  v_tax := floor(v_pool * 0.10);
  v_seed := floor(st.jackpot / 4);
  v_rem := st.jackpot - v_seed * 4;
  v_prize := (v_pool - v_tax) + v_seed * 4;
  if v_pool > 0 and v_tax > 0 and v_lord is not null then
    insert into myworld_relay_payouts (stadium_id, race_no, user_id, kind, amount) values (p_stadium, p_race, v_lord, 'tax', v_tax)
    on conflict do nothing;
  end if;
  if v_win_pool > 0 then
    for b in select user_id, sum(amount) amt from myworld_relay_bets where stadium_id = p_stadium and race_no = p_race and team = v_winner group by user_id loop
      v_share := floor(v_prize::numeric * b.amt / (v_win_pool + v_seed));
      v_paid := v_paid + v_share;
      v_winners := v_winners + 1;
      insert into myworld_relay_payouts (stadium_id, race_no, user_id, kind, amount) values (p_stadium, p_race, b.user_id, 'win', v_share)
      on conflict do nothing;
    end loop;
  end if;
  -- 시스템 몫(+나눗셈 자투리 +4로 안 나눠진 나머지) = 다음 경기 이월 상금
  v_sys := greatest(0, v_prize - v_paid) + v_rem;
  update myworld_relay_stadiums set jackpot = v_sys, races_settled = races_settled + 1, updated_at = now() where id = p_stadium;
  insert into myworld_relay_results (stadium_id, race_no, winner, pool, tax, lord_id, jackpot_in, jackpot_out, winners)
  values (p_stadium, p_race, v_winner, v_pool, v_tax, v_lord, st.jackpot, v_paid, v_winners);
  return jsonb_build_object('ok', true, 'winner', v_winner, 'pool', v_pool, 'tax', v_tax, 'seed', v_seed, 'winners', v_winners, 'prize', v_prize, 'paid', v_paid, 'carry', v_sys);
end;
$$;

grant execute on function public.myworld_relay_settle(uuid, bigint) to authenticated;
