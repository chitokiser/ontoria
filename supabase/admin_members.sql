-- ============================================================
-- ONETORIA Admin — Member List & GP Charge RPCs
-- Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
-- ============================================================

-- 1. Admin RPC: List Users with Economy Balances & Search
create or replace function public.admin_list_users(
  p_search text default '',
  p_limit integer default 100
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean;
  v_q text := coalesce(trim(p_search), '');
  v_lim integer := least(500, greatest(1, coalesce(p_limit, 100)));
begin
  select is_admin into v_is_admin from public.onetoria_users where id = v_uid;
  if not coalesce(v_is_admin, false) then
    return jsonb_build_object('ok', false, 'error', 'ADMIN_ONLY');
  end if;

  return jsonb_build_object(
    'ok', true,
    'users', (
      select coalesce(jsonb_agg(row_to_json(m)), '[]'::jsonb)
      from (
        select
          u.id,
          u.email,
          u.nickname,
          u.level,
          coalesce(u.current_exp, 0) as current_exp,
          coalesce(u.total_exp, 0) as total_exp,
          coalesce(u.is_admin, false) as is_admin,
          u.created_at,
          coalesce(e.gp_balance, 0) as gp_balance,
          coalesce(e.gp_total_earned, 0) as gp_total_earned,
          coalesce(e.p_balance, 0) as p_balance,
          coalesce(e.p_locked, 0) as p_locked
        from public.onetoria_users u
        left join public.economy_accounts e on e.user_id = u.id
        where v_q = ''
           or lower(coalesce(u.email, '')) like '%' || lower(v_q) || '%'
           or lower(coalesce(u.nickname, '')) like '%' || lower(v_q) || '%'
        order by u.created_at desc
        limit v_lim
      ) m
    )
  );
end;
$$;

grant execute on function public.admin_list_users(text, integer) to authenticated;

-- 2. Admin RPC: Charge (or Adjust) GP for a Specific User (with Ledger + Audit Log)
create or replace function public.admin_charge_user_gp(
  p_target_user_id uuid,
  p_amount_gp bigint,
  p_memo text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean;
  v_target record;
  v_before bigint;
  v_after bigint;
  v_tx_type text;
  v_memo text;
begin
  select is_admin into v_is_admin from public.onetoria_users where id = v_uid;
  if not coalesce(v_is_admin, false) then
    return jsonb_build_object('ok', false, 'error', 'ADMIN_ONLY');
  end if;

  if p_target_user_id is null then
    return jsonb_build_object('ok', false, 'error', 'TARGET_REQUIRED');
  end if;

  if p_amount_gp is null or p_amount_gp = 0 then
    return jsonb_build_object('ok', false, 'error', '충전할 GP 금액을 입력해 주세요.');
  end if;

  select id, email, nickname into v_target
  from public.onetoria_users
  where id = p_target_user_id;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'USER_NOT_FOUND');
  end if;

  -- Ensure economy_accounts row exists
  insert into public.economy_accounts (user_id)
  values (p_target_user_id)
  on conflict (user_id) do nothing;

  select gp_balance into v_before
  from public.economy_accounts
  where user_id = p_target_user_id
  for update;

  v_after := v_before + p_amount_gp;
  if v_after < 0 then
    return jsonb_build_object('ok', false, 'error', '차감 후 잔액이 0 미만이 될 수 없습니다.');
  end if;

  update public.economy_accounts
  set gp_balance = v_after,
      gp_total_earned = gp_total_earned + greatest(0, p_amount_gp),
      updated_at = now()
  where user_id = p_target_user_id;

  v_tx_type := case when p_amount_gp > 0 then 'ADMIN_GP_CHARGE' else 'ADMIN_GP_DEDUCT' end;
  v_memo := coalesce(nullif(trim(p_memo), ''), case when p_amount_gp > 0 then '관리자 GP 충전' else '관리자 GP 차감' end);

  insert into public.economy_transactions (user_id, asset, tx_type, amount, counterparty, reference_id, memo)
  values (p_target_user_id, 'GP', v_tx_type, p_amount_gp, 'ADMIN', v_uid::text, v_memo);

  insert into public.audit_logs (actor_id, action, target_id, details)
  values (
    v_uid,
    v_tx_type,
    coalesce(v_target.email, p_target_user_id::text),
    jsonb_build_object(
      'userId', p_target_user_id,
      'email', v_target.email,
      'nickname', v_target.nickname,
      'amountGp', p_amount_gp,
      'beforeGp', v_before,
      'afterGp', v_after,
      'memo', v_memo
    )
  );

  return jsonb_build_object(
    'ok', true,
    'userId', p_target_user_id,
    'email', v_target.email,
    'nickname', v_target.nickname,
    'amountGp', p_amount_gp,
    'beforeGp', v_before,
    'afterGp', v_after
  );
end;
$$;

grant execute on function public.admin_charge_user_gp(uuid, bigint, text) to authenticated;
