-- ============================================================
-- 👑 관리자 전용 골드 서버 직접 지급 (v0.515)
--  원인: myworld_save_gold_balance 는 부정 방지를 위해 1회 +5,000 · 하루 +50,000 까지만 증가를 저장함
--        → 관리자 버튼이 화면에서만 +10,000,000 을 더하고 저장하면 서버엔 5,000만 남고, 다시 불러오면 사라짐
--  해결: 관리자 계정(daguri75@gmail.com)만 서버에서 직접 gold_balance 를 가산 (마정석 관리자 지급과 같은 방식)
-- ============================================================
create or replace function public.myworld_admin_grant_gold(p_amount bigint, p_target_user_id uuid default null, p_reason text default 'admin_grant')
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_target uuid := coalesce(p_target_user_id, v_uid);
  v_before bigint;
  v_after bigint;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;
  select lower(email) into v_email from auth.users where id = v_uid;
  if v_email is distinct from 'daguri75@gmail.com' then
    return jsonb_build_object('ok', false, 'error', 'ADMIN_ONLY');
  end if;
  if p_amount is null or p_amount < 1 or p_amount > 100000000 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_AMOUNT');
  end if;

  select greatest(0, coalesce(gold_balance, 0)) into v_before
    from public.myworld_players
   where user_id = v_target
     for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'PROFILE_MISSING');
  end if;

  v_after := v_before + p_amount;
  update public.myworld_players
     set gold_balance = v_after,
         updated_at = now()
   where user_id = v_target;

  return jsonb_build_object('ok', true, 'goldBalance', v_after, 'granted', p_amount, 'before', v_before,
    'targetUserId', v_target, 'reason', coalesce(nullif(trim(p_reason), ''), 'admin_grant'));
end;
$function$;

revoke all on function public.myworld_admin_grant_gold(bigint, uuid, text) from public, anon;
grant execute on function public.myworld_admin_grant_gold(bigint, uuid, text) to authenticated;
