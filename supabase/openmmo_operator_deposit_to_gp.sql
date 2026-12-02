-- OpenMMO stall purchases confirmed by the ONETORIA operator, then claimed by the buyer.
-- Run in Supabase SQL Editor after economy_v1.sql and admin_members.sql.

drop function if exists public.convert_openmmo_gold_to_gp(bigint);
delete from public.economy_settings where key = 'openmmo_gold_to_gp_rate';

create table if not exists public.openmmo_gold_deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.onetoria_users(id) on delete cascade,
  character_name text not null,
  operator_character text not null default '원토리상인',
  gold_amount bigint not null check (gold_amount > 0),
  gp_amount bigint not null check (gp_amount > 0),
  receipt_reference text not null,
  verification_note text not null,
  status text not null default 'CONFIRMED' check (status in ('CONFIRMED', 'CLAIMED')),
  confirmed_by uuid not null references public.onetoria_users(id),
  confirmed_at timestamptz not null default now(),
  claimed_at timestamptz
);

create unique index if not exists openmmo_gold_deposits_receipt_ref_uq
  on public.openmmo_gold_deposits (lower(trim(receipt_reference)));
create index if not exists openmmo_gold_deposits_user_status_idx
  on public.openmmo_gold_deposits (user_id, status, confirmed_at desc);

alter table public.openmmo_gold_deposits enable row level security;
revoke all on public.openmmo_gold_deposits from public, anon, authenticated;

create or replace function public.admin_confirm_openmmo_gold_deposit(
  p_target_user_id uuid,
  p_character_name text,
  p_gold_amount bigint,
  p_receipt_reference text,
  p_verification_note text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean;
  v_target record;
  v_deposit_id uuid;
  v_gp_amount bigint;
  v_character_name text := trim(coalesce(p_character_name, ''));
  v_receipt_reference text := trim(coalesce(p_receipt_reference, ''));
  v_verification_note text := trim(coalesce(p_verification_note, ''));
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  select is_admin into v_is_admin
  from public.onetoria_users
  where id = v_uid;

  if not coalesce(v_is_admin, false) then
    return jsonb_build_object('ok', false, 'error', 'ADMIN_ONLY');
  end if;

  if p_target_user_id is null then
    return jsonb_build_object('ok', false, 'error', 'TARGET_REQUIRED');
  end if;

  if p_gold_amount is null or p_gold_amount < 1 or p_gold_amount > 900719925474 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_GOLD_AMOUNT');
  end if;

  if length(v_character_name) < 1 or length(v_character_name) > 80 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_CHARACTER_NAME');
  end if;

  if length(v_receipt_reference) < 4 or length(v_receipt_reference) > 100 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_RECEIPT_REFERENCE');
  end if;

  if length(v_verification_note) < 3 or length(v_verification_note) > 500 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_VERIFICATION_NOTE');
  end if;

  select id, email, nickname
  into v_target
  from public.onetoria_users
  where id = p_target_user_id;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'USER_NOT_FOUND');
  end if;

  v_gp_amount := p_gold_amount * 10000;

  insert into public.openmmo_gold_deposits (
    user_id,
    character_name,
    gold_amount,
    gp_amount,
    receipt_reference,
    verification_note,
    confirmed_by
  )
  values (
    p_target_user_id,
    v_character_name,
    p_gold_amount,
    v_gp_amount,
    v_receipt_reference,
    v_verification_note,
    v_uid
  )
  returning id into v_deposit_id;

  insert into public.audit_logs (actor_id, action, target_id, details)
  values (
    v_uid,
    'OPENMMO_GOLD_DEPOSIT_CONFIRMED',
    coalesce(v_target.email, p_target_user_id::text),
    jsonb_build_object(
      'depositId', v_deposit_id,
      'userId', p_target_user_id,
      'nickname', v_target.nickname,
      'characterName', v_character_name,
      'operatorCharacter', '원토리상인',
      'goldAmount', p_gold_amount,
      'gpAmount', v_gp_amount,
      'receiptReference', v_receipt_reference,
      'verificationNote', v_verification_note
    )
  );

  return jsonb_build_object(
    'ok', true,
    'depositId', v_deposit_id,
    'characterName', v_character_name,
    'goldAmount', p_gold_amount,
    'gpAmount', v_gp_amount,
    'status', 'CONFIRMED'
  );
end;
$$;

revoke all on function public.admin_confirm_openmmo_gold_deposit(uuid, text, bigint, text, text)
  from public, anon, authenticated;
grant execute on function public.admin_confirm_openmmo_gold_deposit(uuid, text, bigint, text, text)
  to authenticated;

create or replace function public.admin_list_openmmo_gold_deposits(p_limit integer default 100)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean;
  v_limit integer := least(200, greatest(1, coalesce(p_limit, 100)));
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  select is_admin into v_is_admin
  from public.onetoria_users
  where id = v_uid;

  if not coalesce(v_is_admin, false) then
    return jsonb_build_object('ok', false, 'error', 'ADMIN_ONLY');
  end if;

  return jsonb_build_object(
    'ok', true,
    'deposits', (
      select coalesce(jsonb_agg(to_jsonb(d)), '[]'::jsonb)
      from (
        select
          deposit.id,
          deposit.user_id,
          u.nickname,
          u.email,
          deposit.character_name,
          deposit.operator_character,
          deposit.gold_amount,
          deposit.gp_amount,
          deposit.receipt_reference,
          deposit.verification_note,
          deposit.status,
          deposit.confirmed_at,
          deposit.claimed_at
        from public.openmmo_gold_deposits deposit
        join public.onetoria_users u on u.id = deposit.user_id
        order by deposit.confirmed_at desc
        limit v_limit
      ) d
    )
  );
end;
$$;

revoke all on function public.admin_list_openmmo_gold_deposits(integer)
  from public, anon, authenticated;
grant execute on function public.admin_list_openmmo_gold_deposits(integer)
  to authenticated;

create or replace function public.get_my_openmmo_gold_deposits()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  return jsonb_build_object(
    'ok', true,
    'deposits', (
      select coalesce(jsonb_agg(to_jsonb(d)), '[]'::jsonb)
      from (
        select
          id,
          character_name,
          operator_character,
          gold_amount,
          gp_amount,
          verification_note,
          status,
          confirmed_at,
          claimed_at
        from public.openmmo_gold_deposits
        where user_id = v_uid
        order by confirmed_at desc
        limit 100
      ) d
    )
  );
end;
$$;

revoke all on function public.get_my_openmmo_gold_deposits()
  from public, anon, authenticated;
grant execute on function public.get_my_openmmo_gold_deposits()
  to authenticated;

create or replace function public.claim_openmmo_gold_deposit(p_deposit_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_deposit public.openmmo_gold_deposits%rowtype;
  v_new_gp bigint;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  if p_deposit_id is null then
    return jsonb_build_object('ok', false, 'error', 'DEPOSIT_REQUIRED');
  end if;

  select *
  into v_deposit
  from public.openmmo_gold_deposits
  where id = p_deposit_id
    and user_id = v_uid
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'DEPOSIT_NOT_FOUND');
  end if;

  if v_deposit.status <> 'CONFIRMED' then
    return jsonb_build_object('ok', false, 'error', 'ALREADY_CLAIMED');
  end if;

  update public.openmmo_gold_deposits
  set status = 'CLAIMED',
      claimed_at = now()
  where id = v_deposit.id
    and status = 'CONFIRMED';

  if not found then
    return jsonb_build_object('ok', false, 'error', 'ALREADY_CLAIMED');
  end if;

  insert into public.economy_accounts (user_id)
  values (v_uid)
  on conflict (user_id) do nothing;

  update public.economy_accounts
  set gp_balance = gp_balance + v_deposit.gp_amount,
      gp_total_earned = gp_total_earned + v_deposit.gp_amount,
      updated_at = now()
  where user_id = v_uid
  returning gp_balance into v_new_gp;

  insert into public.economy_transactions (
    user_id,
    asset,
    tx_type,
    amount,
    counterparty,
    reference_id,
    memo,
    idempotency_key
  )
  values (
    v_uid,
    'GP',
    'OPENMMO_GOLD_DEPOSIT_CLAIM',
    v_deposit.gp_amount,
    v_deposit.operator_character,
    v_deposit.id::text,
    'OpenMMO 좌판 결제 확인: ' || v_deposit.character_name || ' · ' ||
      v_deposit.gold_amount::text || 'g × 10,000 GP',
    'openmmo-gold-deposit:' || v_deposit.id::text
  );

  insert into public.audit_logs (actor_id, action, target_id, details)
  values (
    v_uid,
    'OPENMMO_GOLD_DEPOSIT_CLAIMED',
    v_uid::text,
    jsonb_build_object(
      'depositId', v_deposit.id,
      'characterName', v_deposit.character_name,
      'operatorCharacter', v_deposit.operator_character,
      'goldAmount', v_deposit.gold_amount,
      'gpAmount', v_deposit.gp_amount,
      'gpBalance', v_new_gp
    )
  );

  return jsonb_build_object(
    'ok', true,
    'depositId', v_deposit.id,
    'goldAmount', v_deposit.gold_amount,
    'gpAmount', v_deposit.gp_amount,
    'gpBalance', v_new_gp
  );
end;
$$;

revoke all on function public.claim_openmmo_gold_deposit(uuid)
  from public, anon, authenticated;
grant execute on function public.claim_openmmo_gold_deposit(uuid)
  to authenticated;
