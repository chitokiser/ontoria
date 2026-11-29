-- ============================================================
-- ONETORIA x OpenMMO — Two-Way Character Sync (Level, XP, Gold, Name)
-- Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
-- ============================================================

alter table public.openmmo_characters
  add column if not exists pending_xp_delta bigint not null default 0,
  add column if not exists pending_gold_delta bigint not null default 0;

-- RPC: Worldmap RPG -> OpenMMO two-way XP & Gold sync
create or replace function public.worldmap_sync_mmo_progress(
  p_xp_gain bigint,
  p_gold_gain bigint default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_ch record;
  v_new_xp bigint;
  v_new_lvl integer;
  v_new_gold bigint;
  v_xp_add bigint := least(5000, greatest(0, coalesce(p_xp_gain, 0)));
  v_gold_add bigint := least(5000, greatest(0, coalesce(p_gold_gain, 0)));
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED');
  end if;

  select * into v_ch
  from public.openmmo_characters
  where user_id = v_uid
  order by level desc, xp desc
  limit 1
  for update;

  if not found then
    return jsonb_build_object('ok', true, 'linked', false);
  end if;

  v_new_xp := v_ch.xp + v_xp_add;
  v_new_gold := v_ch.gold + v_gold_add;
  -- OpenMMO level progression estimate: every 500 XP per level tier
  v_new_lvl := greatest(v_ch.level, 1 + floor(v_new_xp / 500.0)::integer);

  update public.openmmo_characters
  set xp = v_new_xp,
      level = v_new_lvl,
      gold = v_new_gold,
      max_hp = 100 + (v_new_lvl - 1) * 35,
      max_mp = 100 + (v_new_lvl - 1) * 25,
      atk = 24 + (v_new_lvl - 1) * 8,
      pending_xp_delta = pending_xp_delta + v_xp_add,
      pending_gold_delta = pending_gold_delta + v_gold_add,
      updated_at = now()
  where user_id = v_uid and character_id = v_ch.character_id;

  return jsonb_build_object(
    'ok', true,
    'linked', true,
    'characterName', v_ch.character_name,
    'level', v_new_lvl,
    'xp', v_new_xp,
    'gold', v_new_gold
  );
end;
$$;

grant execute on function public.worldmap_sync_mmo_progress(bigint, bigint) to authenticated;
