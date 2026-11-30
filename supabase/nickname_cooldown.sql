-- ============================================================
-- ONETORIA — 14-Day (2 Weeks) Nickname Change Cooldown
-- Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
-- ============================================================

-- 1. Track last nickname change timestamp on onetoria_users
alter table public.onetoria_users
  add column if not exists nickname_changed_at timestamptz;

-- 2. Trigger: enforce 14-day cooldown on nickname changes & prevent client tampering
create or replace function public.enforce_nickname_change_cooldown()
returns trigger
language plpgsql
as $$
declare
  v_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
  v_next_at timestamptz;
begin
  -- Allow service_role / postgres admin maintenance without cooldown block
  if v_role = 'service_role' or current_user = 'postgres' then
    return new;
  end if;

  -- Prevent client from tampering with nickname_changed_at directly
  new.nickname_changed_at := old.nickname_changed_at;

  -- Only enforce when nickname actually changes after registration is completed
  if new.nickname is distinct from old.nickname then
    new.nickname := trim(coalesce(new.nickname, ''));
    if length(new.nickname) < 1 or length(new.nickname) > 30 then
      raise exception 'INVALID_NICKNAME: 대화명은 1~30자 사이로 입력해 주세요.';
    end if;

    if coalesce(old.registration_completed, false) = true then
      if old.nickname_changed_at is not null
         and now() < (old.nickname_changed_at + interval '14 days') then
        v_next_at := old.nickname_changed_at + interval '14 days';
        raise exception 'NICKNAME_COOLDOWN_14_DAYS:%', to_char(v_next_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
      end if;
      new.nickname_changed_at := now();
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_nickname_change_cooldown on public.onetoria_users;
create trigger trg_enforce_nickname_change_cooldown
  before update on public.onetoria_users
  for each row
  execute function public.enforce_nickname_change_cooldown();

-- 3. RPC: update_my_profile (returns structured JSON result for UI)
create or replace function public.update_my_profile(
  p_nickname text default null,
  p_wallet_address text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_cur record;
  v_new_nick text;
  v_new_wallet text;
  v_nick_changed boolean := false;
  v_next_at timestamptz;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'UNAUTHORIZED');
  end if;

  select id, nickname, wallet_address, nickname_changed_at, registration_completed
    into v_cur
  from public.onetoria_users
  where id = v_uid
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'USER_NOT_FOUND');
  end if;

  v_new_nick := trim(coalesce(p_nickname, ''));
  if v_new_nick = '' then
    v_new_nick := v_cur.nickname;
  end if;

  if length(v_new_nick) > 30 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_NICKNAME');
  end if;

  v_new_wallet := nullif(trim(coalesce(p_wallet_address, '')), '');
  v_nick_changed := (v_new_nick is distinct from v_cur.nickname);

  if v_nick_changed and coalesce(v_cur.registration_completed, false) = true then
    if v_cur.nickname_changed_at is not null
       and now() < (v_cur.nickname_changed_at + interval '14 days') then
      v_next_at := v_cur.nickname_changed_at + interval '14 days';
      return jsonb_build_object(
        'ok', false,
        'error', 'NICKNAME_COOLDOWN_14_DAYS',
        'nextAvailableAt', v_next_at,
        'remainingSeconds', greatest(0, floor(extract(epoch from (v_next_at - now()))))
      );
    end if;
  end if;

  update public.onetoria_users
  set nickname = v_new_nick,
      wallet_address = v_new_wallet,
      nickname_changed_at = case
        when v_nick_changed and coalesce(v_cur.registration_completed, false) = true then now()
        else v_cur.nickname_changed_at
      end,
      updated_at = now()
  where id = v_uid;

  return jsonb_build_object(
    'ok', true,
    'nickname', v_new_nick,
    'walletAddress', v_new_wallet,
    'nicknameChanged', v_nick_changed,
    'nicknameChangedAt', case
      when v_nick_changed and coalesce(v_cur.registration_completed, false) = true then now()
      else v_cur.nickname_changed_at
    end
  );
end;
$$;

grant execute on function public.update_my_profile(text, text) to authenticated;

