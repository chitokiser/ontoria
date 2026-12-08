-- Prevent duplicate non-deleted structures at the exact same coordinates (~2m) on the same tile
create or replace function public.myworld_structures_dedupe_before_insert()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.is_deleted = false and exists (
    select 1
    from public.myworld_structures s
    where s.tile_key = new.tile_key
      and s.struct_type = new.struct_type
      and s.is_deleted = false
      and abs(s.lat - new.lat) < 0.00002
      and abs(s.lng - new.lng) < 0.00002
  ) then
    return null;
  end if;
  return new;
end;
$$;

create or replace trigger trg_myworld_structures_dedupe
before insert on public.myworld_structures
for each row
execute function public.myworld_structures_dedupe_before_insert();
