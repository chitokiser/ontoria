-- ============================================================
-- 🪙 모든 도박형 배팅 골드 일원화 (v0.525)
--  * 이어달리기 · 사커리그 · 프리즌 어비스 포커 · 금 모의투자 충전 → 마정석 대신 골드
--  * 환산: 기존 마정석 1개 = 1,000골드 (배팅 기록·정산·배당 계산은 기존 '단위'를 그대로 사용,
--          칩을 내고 받는 순간에만 단위 × 1,000골드로 서버 gold_balance 를 증감)
--  * 기존 마정석 배팅 함수는 'use_gold' 오류를 돌려줘 옛 화면에서 마정석이 빠지지 않게 함
--  * 수수료성 지출(경기장 개설·클럽 입장 등)은 배팅이 아니므로 마정석 유지
-- ============================================================

create table if not exists public.myworld_gold_bet_ledger (
  id bigserial primary key,
  user_id uuid not null,
  request_id uuid not null,
  reason text not null,
  delta bigint not null,
  balance_after bigint not null,
  created_at timestamptz not null default now(),
  unique (user_id, request_id)
);
create index if not exists myworld_gold_bet_ledger_user_idx on public.myworld_gold_bet_ledger (user_id, reason, created_at desc);
alter table public.myworld_gold_bet_ledger enable row level security;
drop policy if exists myworld_gold_bet_ledger_own on public.myworld_gold_bet_ledger;
create policy myworld_gold_bet_ledger_own on public.myworld_gold_bet_ledger for select using (auth.uid() = user_id);

-- ---------- 🏃 이어달리기 ----------
create or replace function public.myworld_relay_bet_gold(p_stadium uuid, p_race bigint, p_team smallint, p_amount bigint, p_request_id uuid default gen_random_uuid())
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare
  v_uid uuid := auth.uid();
  v_now double precision := extract(epoch from now());
  v_req_id uuid := coalesce(p_request_id, gen_random_uuid());
  v_gold bigint; v_cost bigint; v_after bigint; v_name text; v_mine bigint;
  v_prior public.myworld_gold_bet_ledger%rowtype;
  st public.myworld_relay_stadiums%rowtype;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  if p_team not between 0 and 3 or p_amount not between 1 and 1000 then return jsonb_build_object('ok', false, 'error', 'bad_amount'); end if;
  v_cost := p_amount * 1000;
  select gold_balance, char_name into v_gold, v_name from public.myworld_players where user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'profile_missing'); end if;
  select * into v_prior from public.myworld_gold_bet_ledger where user_id = v_uid and request_id = v_req_id;
  if found then
    if v_prior.reason <> 'relay_bet' or v_prior.delta <> -v_cost then return jsonb_build_object('ok', false, 'error', 'idempotency_conflict'); end if;
    return jsonb_build_object('ok', true, 'currency', 'gold', 'replayed', true, 'goldBalance', v_prior.balance_after);
  end if;
  select * into st from public.myworld_relay_stadiums where id = p_stadium for update;
  if st.id is null or not st.active then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if v_now > p_race * 600 - 60 then return jsonb_build_object('ok', false, 'error', 'betting_closed'); end if;
  if p_race * 600 - v_now > 1260 then return jsonb_build_object('ok', false, 'error', 'too_early'); end if;
  if v_now < (p_race - 1) * 600 + 95 then return jsonb_build_object('ok', false, 'error', 'race_running'); end if;
  v_gold := coalesce(v_gold, 0);
  if v_gold < v_cost then return jsonb_build_object('ok', false, 'error', 'gold', 'goldBalance', v_gold); end if;
  select coalesce(sum(amount), 0) into v_mine from public.myworld_relay_bets where stadium_id = p_stadium and race_no = p_race and user_id = v_uid;
  if v_mine + p_amount > 3000 then return jsonb_build_object('ok', false, 'error', 'limit', 'goldBalance', v_gold); end if;
  insert into public.myworld_relay_bets as b (stadium_id, race_no, user_id, char_name, team, amount, request_id)
  values (p_stadium, p_race, v_uid, coalesce(v_name, ''), p_team, p_amount, v_req_id)
  on conflict (stadium_id, race_no, user_id, team)
  do update set amount = b.amount + excluded.amount, created_at = now(), request_id = excluded.request_id;
  v_after := v_gold - v_cost;
  update public.myworld_players set gold_balance = v_after, updated_at = now() where user_id = v_uid;
  insert into public.myworld_gold_bet_ledger (user_id, request_id, reason, delta, balance_after) values (v_uid, v_req_id, 'relay_bet', -v_cost, v_after);
  return jsonb_build_object('ok', true, 'currency', 'gold', 'replayed', false, 'goldBalance', v_after, 'spentGold', v_cost);
end; $function$;

create or replace function public.myworld_relay_bet_stone(p_stadium uuid, p_race bigint, p_team smallint, p_amount bigint, p_request_id uuid default gen_random_uuid())
returns jsonb language sql security definer set search_path to 'public', 'pg_temp' as $$
  select jsonb_build_object('ok', false, 'error', 'use_gold', 'message', '응원은 이제 골드로 합니다. 새로고침해 주세요.');
$$;

-- 수령: 마정석 단위 정산분(currency 'stone')은 × 1,000골드, 골드 정산분은 그대로 → 모두 서버 골드로 지급
create or replace function public.myworld_relay_claim()
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare
  v_uid uuid := auth.uid(); v_gold bigint; v_unit_total bigint; v_gold_total bigint; v_pay bigint; v_list jsonb; v_total bigint;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  select gold_balance into v_gold from public.myworld_players where user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'profile_missing'); end if;
  perform 1 from public.myworld_relay_stadiums s
   where exists (select 1 from public.myworld_relay_payouts p where p.stadium_id = s.id and p.user_id = v_uid and p.claimed = false)
   order by s.id for update;
  select coalesce(sum(amount), 0), coalesce(sum(amount) filter (where currency = 'stone'), 0), coalesce(sum(amount) filter (where currency <> 'stone'), 0)
    into v_total, v_unit_total, v_gold_total
    from public.myworld_relay_payouts where user_id = v_uid and claimed = false;
  with claimed as (
    update public.myworld_relay_payouts set claimed = true where user_id = v_uid and claimed = false
    returning stadium_id, race_no, kind, amount, currency,
              case when currency = 'stone' then amount * 1000 else amount end as gold
  )
  select coalesce(jsonb_agg(to_jsonb(claimed)), '[]'::jsonb) into v_list from claimed;
  v_pay := v_unit_total * 1000 + v_gold_total;
  v_gold := coalesce(v_gold, 0) + v_pay;
  if v_pay > 0 then
    update public.myworld_players set gold_balance = v_gold, updated_at = now() where user_id = v_uid;
    insert into public.myworld_gold_bet_ledger (user_id, request_id, reason, delta, balance_after) values (v_uid, gen_random_uuid(), 'relay_reward', v_pay, v_gold);
  end if;
  return jsonb_build_object('ok', true, 'total', v_total, 'goldPaid', v_pay, 'items', v_list, 'goldBalance', v_gold, 'currency', 'gold');
end; $function$;

-- ---------- ⚽ 사커리그 ----------
create or replace function public.myworld_soccer_bet_gold(p_stadium uuid, p_match bigint, p_pick smallint, p_amount bigint)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare
  v_uid uuid := auth.uid(); v_now bigint := floor(extract(epoch from now()))::bigint; v_start bigint := p_match * 3600;
  v_my_sum bigint := 0; v_gold bigint; v_cost bigint; v_after bigint;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', '로그인이 필요합니다.'); end if;
  if p_pick not in (0, 1, 2) then return jsonb_build_object('ok', false, 'error', '잘못된 승무패 선택입니다.'); end if;
  if p_amount is null or p_amount < 1 or p_amount > 10000 then
    return jsonb_build_object('ok', false, 'error', '1회 응원은 1,000 ~ 10,000,000골드입니다.');
  end if;
  if not exists (select 1 from public.myworld_relay_stadiums where id = p_stadium and active = true) then
    return jsonb_build_object('ok', false, 'error', '활성화된 경기장이 아닙니다.');
  end if;
  if v_now >= v_start - 60 then return jsonb_build_object('ok', false, 'error', '경기 시작 1분 전에 응원이 마감되었습니다.'); end if;
  v_cost := p_amount * 1000;
  select gold_balance into v_gold from public.myworld_players where user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', '캐릭터 프로필이 서버에 없습니다.'); end if;
  v_gold := coalesce(v_gold, 0);
  if v_gold < v_cost then
    return jsonb_build_object('ok', false, 'error', '서버에 저장된 골드가 부족합니다. (보유: ' || to_char(v_gold, 'FM999,999,999,999') || '골드)', 'goldBalance', v_gold);
  end if;
  select coalesce(sum(amount), 0) into v_my_sum from public.myworld_soccer_bets where stadium_id = p_stadium and match_no = p_match and user_id = v_uid;
  if v_my_sum + p_amount > 30000 then return jsonb_build_object('ok', false, 'error', '경기당 1인 최대 30,000,000골드까지 응원할 수 있습니다.'); end if;
  insert into public.myworld_soccer_bets (stadium_id, match_no, user_id, pick, amount) values (p_stadium, p_match, v_uid, p_pick, p_amount);
  v_after := v_gold - v_cost;
  update public.myworld_players set gold_balance = v_after, updated_at = now() where user_id = v_uid;
  insert into public.myworld_gold_bet_ledger (user_id, request_id, reason, delta, balance_after) values (v_uid, gen_random_uuid(), 'soccer_bet', -v_cost, v_after);
  return jsonb_build_object('ok', true, 'pick', p_pick, 'amount', p_amount, 'spentGold', v_cost, 'goldBalance', v_after);
end; $function$;

create or replace function public.myworld_soccer_bet_stone(p_stadium uuid, p_match bigint, p_pick smallint, p_amount bigint)
returns jsonb language sql security definer set search_path to 'public', 'pg_temp' as $$
  select jsonb_build_object('ok', false, 'error', '응원은 이제 골드로 합니다. 새로고침해 주세요.');
$$;

create or replace function public.myworld_soccer_claim()
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare v_uid uuid := auth.uid(); v_list jsonb; v_total bigint; v_gold bigint; v_pay bigint;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  select gold_balance into v_gold from public.myworld_players where user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'profile_missing'); end if;
  with c as (
    update public.myworld_soccer_payouts set claimed = true where user_id = v_uid and claimed = false
    returning stadium_id, match_no, kind, amount, amount * 1000 as gold
  )
  select coalesce(jsonb_agg(to_jsonb(c)), '[]'::jsonb), coalesce(sum(amount), 0)::bigint into v_list, v_total from c;
  v_pay := v_total * 1000;
  v_gold := coalesce(v_gold, 0) + v_pay;
  if v_pay > 0 then
    update public.myworld_players set gold_balance = v_gold, updated_at = now() where user_id = v_uid;
    insert into public.myworld_gold_bet_ledger (user_id, request_id, reason, delta, balance_after) values (v_uid, gen_random_uuid(), 'soccer_claim', v_pay, v_gold);
  end if;
  return jsonb_build_object('ok', true, 'total', v_total, 'goldPaid', v_pay, 'items', v_list, 'goldBalance', v_gold);
end; $function$;

-- ---------- ❄️ 프리즌 어비스 포커 배팅 ----------
create or replace function public.myworld_prison_abyss_bet_gold(p_amount bigint, p_request_id uuid)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare v_uid uuid := auth.uid(); v_gold bigint; v_cost bigint; v_after bigint; v_prior public.myworld_gold_bet_ledger%rowtype;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  if p_request_id is null or p_amount is null or p_amount < 1 or p_amount > 1000000 then return jsonb_build_object('ok', false, 'error', 'INVALID_REQUEST'); end if;
  v_cost := p_amount * 1000;
  select gold_balance into v_gold from public.myworld_players where user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'PROFILE_MISSING'); end if;
  select * into v_prior from public.myworld_gold_bet_ledger where user_id = v_uid and request_id = p_request_id;
  if found then return jsonb_build_object('ok', true, 'replayed', true, 'goldBalance', v_prior.balance_after); end if;
  v_gold := coalesce(v_gold, 0);
  if v_gold < v_cost then return jsonb_build_object('ok', false, 'error', 'INSUFFICIENT_GOLD', 'goldBalance', v_gold); end if;
  v_after := v_gold - v_cost;
  update public.myworld_players set gold_balance = v_after, updated_at = now() where user_id = v_uid;
  insert into public.myworld_gold_bet_ledger (user_id, request_id, reason, delta, balance_after) values (v_uid, p_request_id, 'prison_abyss_bet', -v_cost, v_after);
  return jsonb_build_object('ok', true, 'replayed', false, 'spentGold', v_cost, 'goldBalance', v_after);
end; $function$;

create or replace function public.myworld_prison_abyss_bet_payout_gold(p_amount bigint, p_request_id uuid, p_reason text default 'prison_abyss_poker_win')
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare v_uid uuid := auth.uid(); v_gold bigint; v_pay bigint; v_after bigint; v_prior public.myworld_gold_bet_ledger%rowtype; v_bet bigint; v_paid bigint;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  if p_request_id is null or p_amount is null or p_amount < 1 or p_amount > 2000000
     or p_reason not in ('prison_abyss_poker_win', 'prison_abyss_poker_draw') then return jsonb_build_object('ok', false, 'error', 'INVALID_REQUEST'); end if;
  v_pay := p_amount * 1000;
  select gold_balance into v_gold from public.myworld_players where user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'PROFILE_MISSING'); end if;
  select * into v_prior from public.myworld_gold_bet_ledger where user_id = v_uid and request_id = p_request_id;
  if found then return jsonb_build_object('ok', true, 'replayed', true, 'payoutGold', v_pay, 'goldBalance', v_prior.balance_after); end if;
  -- 최근 4시간 실제 배팅 골드의 2배 이내만 지급 (치트 방지)
  select coalesce(sum(-delta), 0) into v_bet from public.myworld_gold_bet_ledger where user_id = v_uid and reason = 'prison_abyss_bet' and created_at >= now() - interval '4 hours';
  select coalesce(sum(delta), 0) into v_paid from public.myworld_gold_bet_ledger where user_id = v_uid and reason in ('prison_abyss_poker_win', 'prison_abyss_poker_draw') and created_at >= now() - interval '4 hours';
  if v_paid + v_pay > v_bet * 2 then return jsonb_build_object('ok', false, 'error', 'PAYOUT_EXCEEDS_BET_LIMIT'); end if;
  v_after := coalesce(v_gold, 0) + v_pay;
  update public.myworld_players set gold_balance = v_after, updated_at = now() where user_id = v_uid;
  insert into public.myworld_gold_bet_ledger (user_id, request_id, reason, delta, balance_after) values (v_uid, p_request_id, p_reason, v_pay, v_after);
  return jsonb_build_object('ok', true, 'replayed', false, 'payoutGold', v_pay, 'goldBalance', v_after);
end; $function$;

-- ---------- 📈 금 모의투자 충전 (1,000골드 = USD 1P = $0.01) ----------
create or replace function public.myworld_gold_demo_status()
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare v_uid uuid := auth.uid(); v_cons jsonb; v_txt text; v_stones bigint := 0; v_gold bigint; v_acc public.myworld_gold_demo_accounts%rowtype; v_has boolean;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  select consumables, gold_balance into v_cons, v_gold from public.myworld_players where user_id = v_uid;
  if not found then return jsonb_build_object('ok', false, 'error', 'profile_missing'); end if;
  v_txt := coalesce(v_cons ->> 'magicStone', '0');
  if v_txt ~ '^[0-9]+$' then v_stones := least(v_txt::numeric, 9007199254740991)::bigint; end if;
  select * into v_acc from public.myworld_gold_demo_accounts where user_id = v_uid;
  v_has := found;
  return jsonb_build_object('ok', true, 'stoneBalance', v_stones, 'goldBalance', coalesce(v_gold, 0), 'goldPerPoint', 1000, 'accountOpened', v_has,
    'account', case when v_has then jsonb_build_object('accountNo', v_acc.account_no, 'openedWithStones', v_acc.opened_with_stones,
      'totalDepositedStones', v_acc.total_deposited_stones, 'totalDepositedGold', v_acc.total_deposited_stones * 1000,
      'totalCreditedPoints', v_acc.total_credited_points, 'openedAt', v_acc.opened_at) else null end);
end; $function$;

create or replace function public.myworld_gold_demo_deposit_gold(p_gold bigint, p_request_id uuid)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare
  v_uid uuid := auth.uid(); v_gold bigint; v_units bigint; v_after bigint; v_prior public.myworld_gold_demo_deposits%rowtype;
  v_acc public.myworld_gold_demo_accounts%rowtype; v_just boolean := false; v_acc_no text;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  if p_request_id is null or p_gold is null or p_gold < 1000 or p_gold % 1000 <> 0 or p_gold > 9000000000000 then
    return jsonb_build_object('ok', false, 'error', 'bad_amount');
  end if;
  v_units := p_gold / 1000;
  select gold_balance into v_gold from public.myworld_players where user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'profile_missing'); end if;
  select * into v_prior from public.myworld_gold_demo_deposits where user_id = v_uid and request_id = p_request_id;
  if found then
    select * into v_acc from public.myworld_gold_demo_accounts where user_id = v_uid;
    return jsonb_build_object('ok', true, 'requestId', v_prior.request_id, 'spentGold', v_prior.stone_amount * 1000, 'creditedPoints', v_prior.usd_points,
      'goldBalance', coalesce(v_gold, 0), 'replayed', true, 'accountOpened', v_acc.user_id is not null, 'justOpened', false,
      'account', case when v_acc.user_id is not null then jsonb_build_object('accountNo', v_acc.account_no, 'totalDepositedGold', v_acc.total_deposited_stones * 1000,
        'totalCreditedPoints', v_acc.total_credited_points, 'openedAt', v_acc.opened_at) else null end);
  end if;
  v_gold := coalesce(v_gold, 0);
  if v_gold < p_gold then return jsonb_build_object('ok', false, 'error', 'insufficient_gold', 'goldBalance', v_gold); end if;
  v_after := v_gold - p_gold;
  update public.myworld_players set gold_balance = v_after, updated_at = now() where user_id = v_uid;
  insert into public.myworld_gold_bet_ledger (user_id, request_id, reason, delta, balance_after) values (v_uid, p_request_id, 'gold_demo_deposit', -p_gold, v_after);
  insert into public.myworld_gold_demo_deposits (user_id, request_id, stone_amount, usd_points, stone_balance_after)
  values (v_uid, p_request_id, v_units, v_units, v_after);
  select * into v_acc from public.myworld_gold_demo_accounts where user_id = v_uid for update;
  if not found then
    v_acc_no := 'OT-XAU-' || upper(substr(replace(v_uid::text, '-', ''), 1, 6));
    insert into public.myworld_gold_demo_accounts (user_id, account_no, opened_with_stones, total_deposited_stones, total_credited_points)
    values (v_uid, v_acc_no, v_units, v_units, v_units) returning * into v_acc;
    v_just := true;
  else
    update public.myworld_gold_demo_accounts
       set total_deposited_stones = total_deposited_stones + v_units, total_credited_points = total_credited_points + v_units, updated_at = now()
     where user_id = v_uid returning * into v_acc;
  end if;
  return jsonb_build_object('ok', true, 'requestId', p_request_id, 'spentGold', p_gold, 'creditedPoints', v_units, 'goldBalance', v_after,
    'replayed', false, 'accountOpened', true, 'justOpened', v_just,
    'account', jsonb_build_object('accountNo', v_acc.account_no, 'totalDepositedGold', v_acc.total_deposited_stones * 1000,
      'totalCreditedPoints', v_acc.total_credited_points, 'openedAt', v_acc.opened_at));
end; $function$;

create or replace function public.myworld_gold_demo_deposit(p_stones bigint, p_request_id uuid)
returns jsonb language sql security definer set search_path to 'public', 'pg_temp' as $$
  select jsonb_build_object('ok', false, 'error', 'use_gold');
$$;

-- 마정석 지출 허용 사유에서 배팅 사유 제거 (relay_bet · soccer_bet · prison_abyss_bet)
create or replace function public.myworld_spend_magic_stone(p_amount bigint, p_reason text, p_request_id uuid)
 returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare
  v_uid uuid := auth.uid(); v_consumables jsonb; v_stone_text text; v_balance bigint := 0; v_after bigint;
  v_prior public.myworld_magic_stone_ledger%rowtype;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  if p_reason in ('relay_bet', 'soccer_bet', 'prison_abyss_bet') then
    return jsonb_build_object('ok', false, 'error', 'USE_GOLD_BET');
  end if;
  if p_request_id is null or p_amount is null or p_amount < 1 or p_amount > 1000000
     or p_reason not in (
       'revive', 'dragon_reins', 'rare_item_purchase', 'brave_potion_purchase',
       'structure_build', 'guild_create', 'lord_raid_summon', 'nightclub_entry',
       'stadium_open', 'skill_level_up', 'ship_craft', 'casino_entry'
     ) then
    return jsonb_build_object('ok', false, 'error', 'INVALID_REQUEST');
  end if;
  select consumables into v_consumables from public.myworld_players where user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'PROFILE_MISSING'); end if;
  select * into v_prior from public.myworld_magic_stone_ledger where user_id = v_uid and request_id = p_request_id;
  if found then
    if v_prior.delta <> -p_amount or v_prior.reason <> p_reason then return jsonb_build_object('ok', false, 'error', 'IDEMPOTENCY_CONFLICT'); end if;
    return jsonb_build_object('ok', true, 'replayed', true, 'stoneSpent', p_amount, 'stoneBalance', v_prior.balance_after);
  end if;
  v_stone_text := coalesce(v_consumables ->> 'magicStone', '0');
  if v_stone_text !~ '^[0-9]+$' then return jsonb_build_object('ok', false, 'error', 'INVALID_BALANCE'); end if;
  v_balance := least(v_stone_text::numeric, 9007199254740991)::bigint;
  if v_balance < p_amount then return jsonb_build_object('ok', false, 'error', 'INSUFFICIENT_STONES', 'stoneBalance', v_balance); end if;
  v_after := v_balance - p_amount;
  perform set_config('onetoria.magic_stone_write', 'authorized', true);
  update public.myworld_players
     set consumables = jsonb_set(coalesce(consumables, '{}'::jsonb), '{magicStone}', to_jsonb(v_after), true), updated_at = now()
   where user_id = v_uid;
  insert into public.myworld_magic_stone_ledger (user_id, request_id, reason, delta, balance_before, balance_after)
  values (v_uid, p_request_id, p_reason, -p_amount, v_balance, v_after);
  return jsonb_build_object('ok', true, 'replayed', false, 'stoneSpent', p_amount, 'stoneBalance', v_after);
end;
$function$;

do $$ declare f text; begin
  foreach f in array array[
    'myworld_relay_bet_gold(uuid, bigint, smallint, bigint, uuid)', 'myworld_relay_bet_stone(uuid, bigint, smallint, bigint, uuid)', 'myworld_relay_claim()',
    'myworld_soccer_bet_gold(uuid, bigint, smallint, bigint)', 'myworld_soccer_bet_stone(uuid, bigint, smallint, bigint)', 'myworld_soccer_claim()',
    'myworld_prison_abyss_bet_gold(bigint, uuid)', 'myworld_prison_abyss_bet_payout_gold(bigint, uuid, text)',
    'myworld_gold_demo_status()', 'myworld_gold_demo_deposit_gold(bigint, uuid)', 'myworld_gold_demo_deposit(bigint, uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
