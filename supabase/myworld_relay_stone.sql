-- ============================================================
-- ONETORIA 마이월드 — 🏟️ 이어달리기 응원: 골드 → 💎 마정석 (v0.228)
-- 적용자: Claude (2026-12-06) · Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
-- 의존: myworld_relay.sql, myworld_relay_seed.sql, myworld_relay_cheer.sql
--
-- 전환 절차 (이 파일 한 번 실행으로 끝)
--  1) 보상 기록에 화폐 칸(currency) 추가 — 기존 기록은 'gold'
--  2) 이미 끝난(출발+90초 지난) 경기는 지금 골드로 정산
--  3) 아직 정산할 수 없는 경기(진행 중·예정)에 걸린 골드 응원은 골드로 환불 후 삭제
--  4) 이후 새 보상 기록은 'stone' (마정석)
--  5) 이월 상금(골드)은 100골드 = 💎1개로 환산
--  6) 새 응원 함수 myworld_relay_bet_stone: 1회 1~1,000개 · 경기당 3,000개 · 서버에 저장된 마정석 보유량 확인
--     (예전 myworld_relay_bet(골드)는 막음 — 예전 화면이 골드로 응원하지 못하게)
--  7) 수령 함수가 화폐(currency)를 함께 돌려줌 → 브라우저가 골드/마정석을 구분해 지급
-- ============================================================

-- 1) 화폐 칸
alter table public.myworld_relay_payouts add column if not exists currency text not null default 'gold';

-- 2) 끝난 경기 골드 정산
do $$
declare s record; v_last bigint := floor((extract(epoch from now()) - 90) / 600)::bigint;
begin
  for s in select id from public.myworld_relay_stadiums loop
    perform public.myworld_relay_settle(s.id, v_last);
  end loop;
end $$;

-- 3) 정산 못 한(진행 중·예정) 경기의 골드 응원 → 골드 환불
insert into public.myworld_relay_payouts as p (stadium_id, race_no, user_id, kind, amount, currency)
select b.stadium_id, b.race_no, b.user_id, 'refund', sum(b.amount), 'gold'
  from public.myworld_relay_bets b
 where not exists (select 1 from public.myworld_relay_results r where r.stadium_id = b.stadium_id and r.race_no = b.race_no)
 group by b.stadium_id, b.race_no, b.user_id
on conflict (stadium_id, race_no, user_id, kind) do update set amount = p.amount + excluded.amount;
delete from public.myworld_relay_bets b
 where not exists (select 1 from public.myworld_relay_results r where r.stadium_id = b.stadium_id and r.race_no = b.race_no);

-- 4) 이후 보상은 마정석
alter table public.myworld_relay_payouts alter column currency set default 'stone';

-- 5) 이월 상금 환산 (100 골드 = 💎 1)
update public.myworld_relay_stadiums set jackpot = floor(jackpot / 100);

-- 6) 💎 마정석 응원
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

-- 예전 골드 응원 막기
create or replace function public.myworld_relay_bet(p_stadium uuid, p_race bigint, p_team smallint, p_amount bigint)
returns jsonb
language sql
security definer
set search_path = public
as $$ select jsonb_build_object('ok', false, 'error', 'stone_only') $$;

-- 7) 수령: 화폐 함께 반환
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
     returning stadium_id, race_no, kind, amount, currency
  )
  select coalesce(jsonb_agg(to_jsonb(c)), '[]'::jsonb), coalesce(sum(amount), 0) into v_list, v_total from c;
  return jsonb_build_object('ok', true, 'total', v_total, 'items', v_list);
end;
$$;

-- 확인
select name, active, jackpot as jackpot_stones, races_settled from public.myworld_relay_stadiums;
