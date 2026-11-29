-- ============================================================
-- ONETORIA User Tournament Escrow & Server Forfeiture Treasury Vault
-- - Creator deposits prize pool (min 1,000,000 GP) -> held in server escrow until tournament ends
-- - On tournament end (Sunday 24:00 UTC+7):
--     * If 0 eligible winners (cumulative_score > 0): 100% of prize pool is forfeited & stored in server_treasury_ledger
--     * If 1..10 winners exist: winners receive fixed Top-10 % (20/15/10/8/6/5/4/3/2/1%), Jackpot receives 26%,
--       and ANY remaining undistributed GP (unclaimed ranks + rounding remainder) is forfeited & stored in server_treasury_ledger
-- Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
-- ============================================================

-- 1. Server Treasury Ledger (Stores forfeited/remaining tournament GP securely)
create table if not exists public.server_treasury_ledger (
  id uuid primary key default gen_random_uuid(),
  source_type text not null, -- TOURNAMENT_NO_WINNER_FORFEIT | TOURNAMENT_REMAINDER_FORFEIT | ADMIN_ADJUST
  amount_gp bigint not null,
  tournament_id uuid references public.tournaments(id) on delete set null,
  memo text,
  created_at timestamptz not null default now()
);

create index if not exists idx_server_treasury_created
  on public.server_treasury_ledger (created_at desc);

alter table public.server_treasury_ledger enable row level security;

drop policy if exists "Admins read server treasury ledger" on public.server_treasury_ledger;
create policy "Admins read server treasury ledger"
  on public.server_treasury_ledger for select
  using (
    exists (
      select 1 from public.onetoria_users u
      where u.id = auth.uid() and coalesce(u.is_admin, false) = true
    )
  );

-- 2. Settle Ended User Tournaments (Awards Top 10 & Forfeits Unclaimed/No-Winner Remainder to Server Treasury)
create or replace function public.settle_ended_tournaments(p_force_tournament_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_t record;
  v_w record;
  v_pcts numeric[] := array[0.20, 0.15, 0.10, 0.08, 0.06, 0.05, 0.04, 0.03, 0.02, 0.01];
  v_prize bigint;
  v_paid_winners bigint;
  v_winner_count integer;
  v_jackpot_gp bigint;
  v_forfeit_gp bigint;
  v_settled_count integer := 0;
  v_total_forfeited bigint := 0;
begin
  for v_t in (
    select *
    from public.tournaments
    where status = 'ACTIVE'
      and (
        (p_force_tournament_id is not null and id = p_force_tournament_id)
        or (p_force_tournament_id is null and ends_at <= now())
      )
    for update
  ) loop
    v_paid_winners := 0;
    v_winner_count := 0;

    -- Award eligible participants with cumulative_score > 0 (Top 10)
    for v_w in (
      select
        row_number() over (order by e.cumulative_score desc, e.joined_at asc) as rnk,
        e.user_id,
        e.cumulative_score
      from public.tournament_entries e
      where e.tournament_id = v_t.id
        and e.cumulative_score > 0
      order by e.cumulative_score desc, e.joined_at asc
      limit 10
    ) loop
      v_prize := floor(v_t.prize_pool_gp * v_pcts[v_w.rnk])::bigint;
      if v_prize > 0 then
        insert into public.economy_accounts (user_id)
        values (v_w.user_id)
        on conflict (user_id) do nothing;

        update public.economy_accounts
        set gp_balance = gp_balance + v_prize,
            gp_total_earned = gp_total_earned + v_prize,
            updated_at = now()
        where user_id = v_w.user_id;

        insert into public.economy_transactions (user_id, asset, tx_type, amount, reference_id, memo, idempotency_key)
        values (
          v_w.user_id,
          'GP',
          'TOURNAMENT_PRIZE',
          v_prize,
          v_t.id::text,
          '[' || v_t.title || '] ' || v_w.rnk || '위 시상',
          'tourney_prize:' || v_t.id::text || ':' || v_w.user_id::text
        )
        on conflict (idempotency_key) do nothing;

        v_paid_winners := v_paid_winners + v_prize;
        v_winner_count := v_winner_count + 1;
      end if;
    end loop;

    if v_winner_count = 0 then
      -- No eligible winners -> Server forfeits & stores 100% of escrowed prize pool
      v_jackpot_gp := 0;
      v_forfeit_gp := v_t.prize_pool_gp;

      insert into public.server_treasury_ledger (source_type, amount_gp, tournament_id, memo)
      values (
        'TOURNAMENT_NO_WINNER_FORFEIT',
        v_forfeit_gp,
        v_t.id,
        '[' || v_t.title || '] 시상자 없음 — 예치 상금 전액(' || v_forfeit_gp || ' GP) 서버 금고 몰수 저장'
      );
    else
      -- Winners exist -> 26% to Jackpot, any unclaimed rank shares or remainder forfeited to Server Treasury
      v_jackpot_gp := floor(v_t.prize_pool_gp * 0.26)::bigint;
      if v_jackpot_gp > 0 then
        insert into public.jackpot_ledger (source_type, amount_gp, reference_id, memo)
        values (
          'WEEKLY_PRIZE_26',
          v_jackpot_gp,
          v_t.id::text,
          '[' || v_t.title || '] 종료 정산 잭팟 26% 적립'
        );
      end if;

      v_forfeit_gp := greatest(0, v_t.prize_pool_gp - v_paid_winners - v_jackpot_gp);
      if v_forfeit_gp > 0 then
        insert into public.server_treasury_ledger (source_type, amount_gp, tournament_id, memo)
        values (
          'TOURNAMENT_REMAINDER_FORFEIT',
          v_forfeit_gp,
          v_t.id,
          '[' || v_t.title || '] 시상자 ' || v_winner_count || '명 지급 후 잔여 상금(' || v_forfeit_gp || ' GP) 서버 금고 몰수 저장'
        );
      end if;
    end if;

    update public.tournaments
    set status = 'SETTLED'
    where id = v_t.id;

    v_settled_count := v_settled_count + 1;
    v_total_forfeited := v_total_forfeited + v_forfeit_gp;
  end loop;

  return jsonb_build_object(
    'ok', true,
    'settledTournaments', v_settled_count,
    'totalServerForfeitedGp', v_total_forfeited
  );
end;
$$;

-- 3. Admin Trigger Wrapper for Settling Ended Tournaments
create or replace function public.admin_settle_ended_tournaments(p_force_tournament_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean;
  v_res jsonb;
begin
  select is_admin into v_is_admin from public.onetoria_users where id = v_uid;
  if not coalesce(v_is_admin, false) then
    return jsonb_build_object('ok', false, 'error', 'ADMIN_ONLY');
  end if;

  v_res := public.settle_ended_tournaments(p_force_tournament_id);

  insert into public.audit_logs (actor_id, action, target_id, details)
  values (v_uid, 'TOURNAMENT_ESCROW_SETTLEMENT', coalesce(p_force_tournament_id::text, 'ALL_ENDED'), v_res);

  return v_res;
end;
$$;

grant execute on function public.admin_settle_ended_tournaments(uuid) to authenticated;

-- 4. Upgrade admin_get_overview() to include Server Forfeiture Treasury Vault & Active Escrow GP
create or replace function public.admin_get_overview()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean;
begin
  select is_admin into v_is_admin from public.onetoria_users where id = v_uid;
  if not coalesce(v_is_admin, false) then
    return jsonb_build_object('ok', false, 'error', 'ADMIN_ONLY');
  end if;

  return jsonb_build_object(
    'ok', true,
    'totalUsers', (select count(*) from public.onetoria_users),
    'totalGpCirculation', coalesce((select sum(gp_balance) from public.economy_accounts), 0),
    'totalPCirculation', coalesce((select sum(p_balance + p_locked) from public.economy_accounts), 0),
    'jackpotGp', coalesce((select sum(amount_gp) from public.jackpot_ledger), 0),
    'serverTreasuryGp', coalesce((select sum(amount_gp) from public.server_treasury_ledger), 0),
    'escrowLockedGp', coalesce((select sum(prize_pool_gp) from public.tournaments where status = 'ACTIVE'), 0),
    'pendingOrders', (
      select coalesce(jsonb_agg(row_to_json(o)), '[]'::jsonb)
      from (
        select e.*, u.nickname, u.email
        from public.exchange_orders e
        join public.onetoria_users u on u.id = e.user_id
        order by e.created_at desc
        limit 25
      ) o
    ),
    'settings', (select coalesce(jsonb_agg(row_to_json(s)), '[]'::jsonb) from public.economy_settings s),
    'auditLogs', (
      select coalesce(jsonb_agg(row_to_json(a)), '[]'::jsonb)
      from (select * from public.audit_logs order by created_at desc limit 20) a
    )
  );
end;
$$;

grant execute on function public.admin_get_overview() to authenticated;

-- 5. Schedule Automatic Tournament Escrow Settlement via pg_cron (Every Sunday 24:00 UTC+7 = 17:00 UTC)
do $$
begin
  perform cron.unschedule('onetoria-tournament-escrow-settlement');
exception when others then
  null;
end $$;

select cron.schedule(
  'onetoria-tournament-escrow-settlement',
  '0 17 * * 0',
  $$select public.settle_ended_tournaments();$$
);
