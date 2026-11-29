-- ============================================================
-- ONETORIA x OpenMMO — Transfer OpenMMO Gold -> ONETORIA GP
-- Atomic deduction on openmmo_characters (with negative pending_gold_delta
-- synced back to OpenMMO SQLite by worker.js) + instant GP ledger credit.
-- Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
-- ============================================================

insert into public.economy_settings (key, value_num, description) values
  ('openmmo_gold_to_gp_rate', 1.0, 'OpenMMO 1 골드당 전환되는 ONETORIA GP 비율 (기본 1:1)')
on conflict (key) do nothing;

create or replace function public.convert_openmmo_gold_to_gp(
  p_gold_amount bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_ch record;
  v_rate numeric := 1.0;
  v_gp_gain bigint;
  v_new_gold bigint;
  v_new_gp bigint;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  if p_gold_amount is null or p_gold_amount < 10 then
    return jsonb_build_object('ok', false, 'error', 'MIN_10_GOLD');
  end if;

  -- Lock the player's primary OpenMMO character row
  select * into v_ch
  from public.openmmo_characters
  where user_id = v_uid
  order by gold desc, level desc
  limit 1
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'NO_LINKED_CHARACTER');
  end if;

  if coalesce(v_ch.gold, 0) < p_gold_amount then
    return jsonb_build_object(
      'ok', false,
      'error', 'INSUFFICIENT_GOLD',
      'availableGold', coalesce(v_ch.gold, 0)
    );
  end if;

  select coalesce(value_num, 1.0) into v_rate
  from public.economy_settings where key = 'openmmo_gold_to_gp_rate';
  if v_rate is null or v_rate <= 0 then v_rate := 1.0; end if;

  v_gp_gain := floor(p_gold_amount * v_rate)::bigint;
  if v_gp_gain <= 0 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_AMOUNT');
  end if;

  v_new_gold := v_ch.gold - p_gold_amount;

  -- Deduct Gold and record negative pending_gold_delta so OpenMMO SQLite syncs the deduction
  update public.openmmo_characters
  set gold = v_new_gold,
      pending_gold_delta = coalesce(pending_gold_delta, 0) - p_gold_amount,
      updated_at = now()
  where user_id = v_uid and character_id = v_ch.character_id;

  -- Ensure economy_accounts row exists & credit GP
  insert into public.economy_accounts (user_id)
  values (v_uid)
  on conflict (user_id) do nothing;

  update public.economy_accounts
  set gp_balance = gp_balance + v_gp_gain,
      gp_total_earned = gp_total_earned + v_gp_gain,
      updated_at = now()
  where user_id = v_uid
  returning gp_balance into v_new_gp;

  -- Ledger audit entry
  insert into public.economy_transactions (
    user_id, asset, tx_type, amount, counterparty, reference_id, memo
  ) values (
    v_uid, 'GP', 'OPENMMO_GOLD_TRANSFER', v_gp_gain, 'OPENMMO',
    v_ch.character_name || ':' || p_gold_amount::text || 'G',
    'OpenMMO 골드 → GP 전환 (' || v_ch.character_name || ' · ' || p_gold_amount::text || ' Gold)'
  );

  return jsonb_build_object(
    'ok', true,
    'characterName', v_ch.character_name,
    'goldSpent', p_gold_amount,
    'gpEarned', v_gp_gain,
    'remainingGold', v_new_gold,
    'gpBalance', coalesce(v_new_gp, 0)
  );
end;
$$;

grant execute on function public.convert_openmmo_gold_to_gp(bigint) to authenticated;
