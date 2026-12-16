-- v0.536: 해골 보드게임 승리 시 적립금 2배 지급 (기존: 적립금만 돌려줌)
-- 라이브 함수 정의에서 승리 정산 한 줄만 바꿔 다시 생성 (다른 부분은 그대로 유지)
do $mig$
declare
  f text := pg_get_functiondef('public.myworld_casino_board_roll()'::regprocedure);
  old_line text := 'if us > ds then v_res := 1; v_settle := b.pot;';
  new_line text := 'if us > ds then v_res := 1; v_settle := b.pot * 2;';
begin
  if position(new_line in f) > 0 then
    raise notice 'already x2';
    return;
  end if;
  if (length(f) - length(replace(f, old_line, ''))) / length(old_line) <> 1 then
    raise exception 'win settle line not found exactly once';
  end if;
  execute replace(f, old_line, new_line);
end
$mig$;
