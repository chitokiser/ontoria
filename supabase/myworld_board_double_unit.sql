-- ============================================================
-- v0.541 해골 보드게임: 더블이 나오면 배팅 단위를 바꾸고 한 번 더 던질 수 있음 (적용자: Claude)
--  · 예전: 더블이면 서버가 같은 요청 안에서 자동으로 최대 3번까지 연달아 던짐 (단위는 판 내내 고정)
--  · 이제: 한 번 던질 때마다 멈춤. 더블(골인 제외)이 나오면 can_change_unit = true
--          → 다음 주사위를 던지기 전까지 myworld_casino_board_set_unit 으로 단위(1·2·3·5칩) 변경 가능
--          → 다음 주사위를 던지면 표시가 꺼짐 (또 더블이면 다시 켜짐)
--  · 라이브 함수 정의에서 필요한 줄만 바꾸고, 바뀌지 않으면 전체 롤백. 여러 번 실행해도 안전.
-- ============================================================

alter table public.myworld_casino_board add column if not exists can_change_unit boolean not null default false;

do $dbl$
declare
  f text := pg_get_functiondef('public.myworld_casino_board_roll()'::regprocedure);
begin
  if position('can_change_unit' in f) = 0 then
    -- 1) 한 번 던질 때마다 멈춤 (자동 연속 던지기 제거)
    if position('exit when sq = ''goal'' or d1 <> d2 or n_throw >= 3;' in f) = 0 then raise exception 'board_roll: loop exit not found'; end if;
    f := replace(f, 'exit when sq = ''goal'' or d1 <> d2 or n_throw >= 3;', 'exit;  -- v0.541: 한 번만 던짐 (더블이면 단위 변경 후 다시 던지기)');
    -- 2) 더블(골인 제외) 표시
    if position('  if b.pos = 41 then' in f) = 0 then raise exception 'board_roll: goal branch not found'; end if;
    f := replace(f, '  if b.pos = 41 then', '  b.can_change_unit := (sq <> ''goal'' and d1 = d2);' || chr(10) || '  if b.pos = 41 then');
    -- 3) 진행 중 저장
    if position('throws = b.throws, updated_at = now()' in f) = 0 then raise exception 'board_roll: update not found'; end if;
    f := replace(f, 'throws = b.throws, updated_at = now()', 'throws = b.throws, can_change_unit = b.can_change_unit, updated_at = now()');
    -- 4) 응답에 표시·단위 포함
    if position('''chips'', v_chips, ''jackpot'', coalesce(v_jp, 0), ''final'', fin);' in f) = 0 then raise exception 'board_roll: return not found'; end if;
    f := replace(f, '''chips'', v_chips, ''jackpot'', coalesce(v_jp, 0), ''final'', fin);',
                    '''chips'', v_chips, ''jackpot'', coalesce(v_jp, 0), ''final'', fin, ''unit'', b.unit, ''canChangeUnit'', (fin is null and b.can_change_unit));');
    execute f;
  end if;

  f := pg_get_functiondef('public.myworld_casino_board_state()'::regprocedure);
  if position('canChangeUnit' in f) = 0 then
    if position('''throws'', b.throws);' in f) = 0 then raise exception 'board_state: return not found'; end if;
    f := replace(f, '''throws'', b.throws);', '''throws'', b.throws, ''canChangeUnit'', b.can_change_unit);');
    execute f;
  end if;
end
$dbl$;

create or replace function public.myworld_casino_board_set_unit(p_unit integer)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  b public.myworld_casino_board%rowtype;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  if p_unit is null or p_unit not in (1, 2, 3, 5) then return jsonb_build_object('ok', false, 'error', 'INVALID_AMOUNT'); end if;
  select * into b from public.myworld_casino_board where user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'NO_GAME'); end if;
  if not b.can_change_unit then return jsonb_build_object('ok', false, 'error', 'UNIT_LOCKED'); end if;
  update public.myworld_casino_board set unit = p_unit where user_id = v_uid;
  return jsonb_build_object('ok', true, 'unit', p_unit, 'canChangeUnit', true);
end;
$$;
revoke all on function public.myworld_casino_board_set_unit(integer) from public, anon;
grant execute on function public.myworld_casino_board_set_unit(integer) to authenticated;
