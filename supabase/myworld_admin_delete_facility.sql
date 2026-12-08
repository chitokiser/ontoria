-- ============================================================
-- ONETORIA My World Admin: Delete Any User's Stadium / Nightclub / Cathedral / Structures
-- ============================================================
create or replace function public.myworld_admin_delete_facility(
  p_facility_type text,
  p_tile_key text default null,
  p_target_user_id uuid default null,
  p_struct_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_type text := upper(trim(coalesce(p_facility_type, '')));
  v_tk text := nullif(trim(coalesce(p_tile_key, '')), '');
  v_deleted integer := 0;
  v_tmp integer := 0;
begin
  if not public.myworld_is_caller_admin() then
    return jsonb_build_object('ok', false, 'error', 'ADMIN_ONLY');
  end if;

  if v_type not in ('STADIUM', 'NIGHTCLUB', 'CATHEDRAL', 'STRUCTURE', 'ALL_STRUCTURES') then
    return jsonb_build_object('ok', false, 'error', 'INVALID_FACILITY_TYPE');
  end if;

  if v_tk is null and p_target_user_id is not null and v_type <> 'STRUCTURE' then
    select tile_key into v_tk
    from public.myworld_territories
    where owner_id = p_target_user_id and is_capital = true
    order by updated_at desc
    limit 1;
  end if;

  if v_type = 'STADIUM' then
    if v_tk is not null and p_target_user_id is not null then
      delete from public.myworld_relay_stadiums
      where tile_key = v_tk or owner_id = p_target_user_id;
    elsif v_tk is not null then
      delete from public.myworld_relay_stadiums where tile_key = v_tk;
    elsif p_target_user_id is not null then
      delete from public.myworld_relay_stadiums where owner_id = p_target_user_id;
    else
      return jsonb_build_object('ok', false, 'error', 'TARGET_REQUIRED');
    end if;
    get diagnostics v_deleted = row_count;

  elsif v_type = 'NIGHTCLUB' then
    if v_tk is not null then
      delete from public.myworld_nightclubs where tile_key = v_tk;
      get diagnostics v_deleted = row_count;
      update public.myworld_structures
      set is_deleted = true
      where tile_key = v_tk and struct_type = 'NIGHTCLUB' and is_deleted = false;
      get diagnostics v_tmp = row_count;
      v_deleted := v_deleted + v_tmp;
    elsif p_target_user_id is not null then
      delete from public.myworld_nightclubs where owner_id = p_target_user_id;
      get diagnostics v_deleted = row_count;
      update public.myworld_structures
      set is_deleted = true
      where owner_id = p_target_user_id and struct_type = 'NIGHTCLUB' and is_deleted = false;
      get diagnostics v_tmp = row_count;
      v_deleted := v_deleted + v_tmp;
    else
      return jsonb_build_object('ok', false, 'error', 'TARGET_REQUIRED');
    end if;

  elsif v_type = 'CATHEDRAL' then
    if v_tk is not null then
      update public.myworld_structures
      set is_deleted = true
      where tile_key = v_tk and struct_type = 'CATHEDRAL' and is_deleted = false;
    elsif p_target_user_id is not null then
      update public.myworld_structures
      set is_deleted = true
      where owner_id = p_target_user_id and struct_type = 'CATHEDRAL' and is_deleted = false;
    else
      return jsonb_build_object('ok', false, 'error', 'TARGET_REQUIRED');
    end if;
    get diagnostics v_deleted = row_count;

  elsif v_type = 'STRUCTURE' then
    if p_struct_id is null then
      return jsonb_build_object('ok', false, 'error', 'STRUCT_ID_REQUIRED');
    end if;
    update public.myworld_structures
    set is_deleted = true
    where id = p_struct_id and is_deleted = false;
    get diagnostics v_deleted = row_count;

  elsif v_type = 'ALL_STRUCTURES' then
    if v_tk is null then
      return jsonb_build_object('ok', false, 'error', 'TILE_KEY_REQUIRED');
    end if;
    delete from public.myworld_relay_stadiums where tile_key = v_tk;
    get diagnostics v_tmp = row_count;
    v_deleted := v_deleted + v_tmp;
    delete from public.myworld_nightclubs where tile_key = v_tk;
    get diagnostics v_tmp = row_count;
    v_deleted := v_deleted + v_tmp;
    update public.myworld_structures
    set is_deleted = true
    where tile_key = v_tk and is_deleted = false;
    get diagnostics v_tmp = row_count;
    v_deleted := v_deleted + v_tmp;
  end if;

  insert into public.audit_logs (actor_id, action, target_id, details)
  values (
    auth.uid(),
    'MYWORLD_ADMIN_DELETE_FACILITY',
    coalesce(v_tk, p_struct_id::text, p_target_user_id::text),
    jsonb_build_object(
      'facility_type', v_type,
      'tile_key', v_tk,
      'target_user_id', p_target_user_id,
      'struct_id', p_struct_id,
      'deleted_count', v_deleted
    )
  );

  return jsonb_build_object(
    'ok', true,
    'facility_type', v_type,
    'tile_key', v_tk,
    'deleted_count', v_deleted
  );
end;
$$;

grant execute on function public.myworld_admin_delete_facility(text, text, uuid, uuid) to authenticated;
