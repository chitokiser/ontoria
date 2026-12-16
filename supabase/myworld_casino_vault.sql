-- ============================================================
-- 🏦 망자의 보물섬 · 환전상 금고 예치 (v0.531)
--  * 골드 1 ~ 10,000,000 예치 → 원금 ×2 를 365일 동안 매일 나눠 지급
--  * 하루 지급분 = 원금×2 ÷ 365 (누적 방식: 받지 않은 날의 몫은 그대로 이월 → 다음에 한꺼번에 수령)
--  * 날짜 기준: 한국 시간(KST) 자정 · 예치한 다음 날부터 1일차 지급
--  * 진행 중(아직 다 받지 않은) 예치 원금 합계는 계정당 최대 10,000,000골드
--  * 골드 증감은 myworld_players.gold_balance 를 서버에서 직접 변경
-- ============================================================

create table if not exists public.myworld_casino_vault (
  id bigserial primary key,
  user_id uuid not null,
  request_id uuid not null,
  principal bigint not null check (principal between 1 and 10000000),
  total_return bigint not null,
  paid bigint not null default 0,
  start_day date not null,
  created_at timestamptz not null default now(),
  unique (user_id, request_id)
);
create index if not exists myworld_casino_vault_user_idx on public.myworld_casino_vault (user_id, created_at desc);
alter table public.myworld_casino_vault enable row level security;
drop policy if exists myworld_casino_vault_own on public.myworld_casino_vault;
create policy myworld_casino_vault_own on public.myworld_casino_vault for select using (auth.uid() = user_id);

create table if not exists public.myworld_casino_vault_claims (
  id bigserial primary key,
  user_id uuid not null,
  amount bigint not null,
  gold_after bigint not null,
  created_at timestamptz not null default now()
);
create index if not exists myworld_casino_vault_claims_user_idx on public.myworld_casino_vault_claims (user_id, created_at desc);
alter table public.myworld_casino_vault_claims enable row level security;
drop policy if exists myworld_casino_vault_claims_own on public.myworld_casino_vault_claims;
create policy myworld_casino_vault_claims_own on public.myworld_casino_vault_claims for select using (auth.uid() = user_id);

-- 한국 날짜
create or replace function public.myworld_vault_kst_day()
returns date language sql stable set search_path to 'public', 'pg_temp'
as $$ select (now() at time zone 'Asia/Seoul')::date $$;

-- 예치 1건의 오늘까지 받을 수 있는 누적액
create or replace function public.myworld_vault_entitled(p_total bigint, p_start date, p_today date)
returns bigint language sql immutable
as $$ select (p_total * least(365, greatest(0, p_today - p_start))) / 365 $$;

-- 상태 조회
create or replace function public.myworld_vault_state()
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare
  v_uid uuid := auth.uid();
  v_today date := public.myworld_vault_kst_day();
  v_gold bigint;
  v_list jsonb;
  v_claimable bigint;
  v_active bigint;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  select gold_balance into v_gold from public.myworld_players where user_id = v_uid;
  if not found then return jsonb_build_object('ok', false, 'error', 'PROFILE_MISSING'); end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', id, 'principal', principal, 'total', total_return, 'paid', paid,
           'day', least(365, greatest(0, v_today - start_day)),
           'claimable', public.myworld_vault_entitled(total_return, start_day, v_today) - paid,
           'startDay', start_day, 'done', paid >= total_return
         ) order by created_at desc), '[]'::jsonb),
         coalesce(sum(public.myworld_vault_entitled(total_return, start_day, v_today) - paid), 0),
         coalesce(sum(principal) filter (where paid < total_return), 0)
    into v_list, v_claimable, v_active
    from (select * from public.myworld_casino_vault where user_id = v_uid order by created_at desc limit 50) d;
  return jsonb_build_object('ok', true, 'goldBalance', coalesce(v_gold, 0), 'deposits', v_list,
    'claimable', v_claimable, 'activePrincipal', v_active, 'cap', 10000000, 'today', v_today,
    'secToNextDay', greatest(0, extract(epoch from ((v_today + 1)::timestamp - (now() at time zone 'Asia/Seoul')))::int));
end;
$function$;

-- 예치
create or replace function public.myworld_vault_deposit(p_amount bigint, p_request_id uuid)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare
  v_uid uuid := auth.uid();
  v_gold bigint;
  v_active bigint;
  v_today date := public.myworld_vault_kst_day();
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  if p_request_id is null or p_amount is null or p_amount < 1 or p_amount > 10000000 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_AMOUNT');
  end if;
  select gold_balance into v_gold from public.myworld_players where user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'PROFILE_MISSING'); end if;
  if exists (select 1 from public.myworld_casino_vault where user_id = v_uid and request_id = p_request_id) then
    return jsonb_build_object('ok', true, 'replayed', true, 'goldBalance', coalesce(v_gold, 0));
  end if;
  select coalesce(sum(principal), 0) into v_active from public.myworld_casino_vault where user_id = v_uid and paid < total_return;
  if v_active + p_amount > 10000000 then
    return jsonb_build_object('ok', false, 'error', 'VAULT_CAP', 'activePrincipal', v_active, 'remain', greatest(0, 10000000 - v_active));
  end if;
  if coalesce(v_gold, 0) < p_amount then
    return jsonb_build_object('ok', false, 'error', 'NOT_ENOUGH_GOLD', 'goldBalance', coalesce(v_gold, 0), 'need', p_amount);
  end if;
  update public.myworld_players set gold_balance = v_gold - p_amount, updated_at = now() where user_id = v_uid;
  insert into public.myworld_casino_vault (user_id, request_id, principal, total_return, start_day)
  values (v_uid, p_request_id, p_amount, p_amount * 2, v_today);
  return jsonb_build_object('ok', true, 'goldBalance', v_gold - p_amount, 'deposited', p_amount,
    'total', p_amount * 2, 'daily', round(p_amount * 2 / 365.0, 2));
end;
$function$;

-- 지급분 수령 (밀린 날짜분까지 한꺼번에)
create or replace function public.myworld_vault_claim()
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare
  v_uid uuid := auth.uid();
  v_today date := public.myworld_vault_kst_day();
  v_gold bigint;
  v_sum bigint := 0;
  r record;
  v_due bigint;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  select gold_balance into v_gold from public.myworld_players where user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'PROFILE_MISSING'); end if;
  for r in select id, total_return, paid, start_day from public.myworld_casino_vault
            where user_id = v_uid and paid < total_return for update loop
    v_due := public.myworld_vault_entitled(r.total_return, r.start_day, v_today) - r.paid;
    if v_due > 0 then
      update public.myworld_casino_vault set paid = paid + v_due where id = r.id;
      v_sum := v_sum + v_due;
    end if;
  end loop;
  if v_sum <= 0 then
    return jsonb_build_object('ok', false, 'error', 'NOTHING_TO_CLAIM', 'goldBalance', coalesce(v_gold, 0));
  end if;
  update public.myworld_players set gold_balance = coalesce(v_gold, 0) + v_sum, updated_at = now() where user_id = v_uid;
  insert into public.myworld_casino_vault_claims (user_id, amount, gold_after) values (v_uid, v_sum, coalesce(v_gold, 0) + v_sum);
  return jsonb_build_object('ok', true, 'claimed', v_sum, 'goldBalance', coalesce(v_gold, 0) + v_sum);
end;
$function$;

do $$ declare f text; begin
  foreach f in array array['myworld_vault_state()', 'myworld_vault_deposit(bigint, uuid)', 'myworld_vault_claim()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
