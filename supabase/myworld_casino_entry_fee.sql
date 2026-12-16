-- ============================================================
-- 🏴‍☠️ 해적 카지노 입장료 (v0.521)
--  해골섬 동굴 입구의 애꾸눈 바르톨로에게 💎 마정석 50개를 내고 입장
--  → myworld_spend_magic_stone 허용 사유에 'casino_entry' 추가 (나머지 동작은 그대로)
-- ============================================================
CREATE OR REPLACE FUNCTION public.myworld_spend_magic_stone(p_amount bigint, p_reason text, p_request_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_consumables jsonb;
  v_stone_text text;
  v_balance bigint := 0;
  v_after bigint;
  v_prior public.myworld_magic_stone_ledger%rowtype;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;
  if p_request_id is null or p_amount is null or p_amount < 1 or p_amount > 1000000
     or p_reason not in (
       'revive', 'dragon_reins', 'rare_item_purchase', 'brave_potion_purchase',
       'structure_build', 'guild_create', 'lord_raid_summon', 'nightclub_entry',
       'stadium_open', 'relay_bet', 'soccer_bet', 'prison_abyss_bet',
       'skill_level_up', 'ship_craft', 'casino_entry'
     ) then
    return jsonb_build_object('ok', false, 'error', 'INVALID_REQUEST');
  end if;

  select consumables into v_consumables
    from public.myworld_players
   where user_id = v_uid
     for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'PROFILE_MISSING');
  end if;

  select * into v_prior
    from public.myworld_magic_stone_ledger
   where user_id = v_uid and request_id = p_request_id;
  if found then
    if v_prior.delta <> -p_amount or v_prior.reason <> p_reason then
      return jsonb_build_object('ok', false, 'error', 'IDEMPOTENCY_CONFLICT');
    end if;
    return jsonb_build_object(
      'ok', true,
      'replayed', true,
      'stoneSpent', p_amount,
      'stoneBalance', v_prior.balance_after
    );
  end if;

  v_stone_text := coalesce(v_consumables ->> 'magicStone', '0');
  if v_stone_text !~ '^[0-9]+$' then
    return jsonb_build_object('ok', false, 'error', 'INVALID_BALANCE');
  end if;
  v_balance := least(v_stone_text::numeric, 9007199254740991)::bigint;
  if v_balance < p_amount then
    return jsonb_build_object('ok', false, 'error', 'INSUFFICIENT_STONES', 'stoneBalance', v_balance);
  end if;

  v_after := v_balance - p_amount;
  perform set_config('onetoria.magic_stone_write', 'authorized', true);
  update public.myworld_players
     set consumables = jsonb_set(coalesce(consumables, '{}'::jsonb), '{magicStone}', to_jsonb(v_after), true),
         updated_at = now()
   where user_id = v_uid;

  insert into public.myworld_magic_stone_ledger (
    user_id, request_id, reason, delta, balance_before, balance_after
  )
  values (v_uid, p_request_id, p_reason, -p_amount, v_balance, v_after);

  return jsonb_build_object(
    'ok', true,
    'replayed', false,
    'stoneSpent', p_amount,
    'stoneBalance', v_after
  );
end;
$function$;
