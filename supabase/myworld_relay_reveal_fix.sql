-- ============================================================
-- ONETORIA 마이월드 — 🏟️ 이어달리기: 경기 애니메이션 ≠ 정산 결과 버그 수정 (v0.231)
-- 적용자: Claude (2026-12-06) · Run in Supabase SQL Editor (Project: onetoria / uxnrwmaxkatdfpxloirq)
-- 의존: myworld_relay_cheer.sql
--
-- 원인: 함성 마감(출발 4초 전)과 결과 공개(출발 4초 전)가 같은 순간이라,
--   브라우저가 보낸 마지막 함성 저장이 끝나기 전에 결과 공개가 계산되면 그 함성이 빠진 우승팀이 애니메이션에 쓰이고,
--   90초 뒤 정산은 모든 함성을 반영해 → 우승팀이 달라질 수 있었음 (최근 12경기 중 9경기에 함성 버프 있음).
-- 수정:
--   · 함성 반영 기준 = 함성 마감과 같은 출발 4초 전 (그 뒤 저장은 원래 거부됨)
--   · 결과 공개·우승팀 계산은 출발 2초 전부터 (2초 여유 → 마감 직전 저장이 모두 끝난 뒤)
--   · 이미 정산된 경기는 결과표의 우승팀을 그대로 돌려줌 (다시 계산하지 않음)
-- ============================================================

-- 팀별 함성 버프: 출발 4초 전까지 저장된 함성만
create or replace function public.myworld_relay_buff_arr(p_stadium uuid, p_race bigint)
returns int[]
language sql
stable
security definer
set search_path = public
as $$
  select array[
    least(100, coalesce(sum(power) filter (where team = 0), 0))::int,
    least(100, coalesce(sum(power) filter (where team = 1), 0))::int,
    least(100, coalesce(sum(power) filter (where team = 2), 0))::int,
    least(100, coalesce(sum(power) filter (where team = 3), 0))::int
  ]
  from myworld_relay_cheers
  where stadium_id = p_stadium and race_no = p_race and updated_at <= to_timestamp(p_race * 600 - 4)
$$;
revoke execute on function public.myworld_relay_buff_arr(uuid, bigint) from public, anon, authenticated;

-- 우승팀: 정산된 경기는 결과표 그대로 · 아니면 출발 2초 전부터 계산
create or replace function public.myworld_relay_winner(p_stadium uuid, p_race bigint)
returns smallint
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  s int[] := public.myworld_relay_strengths(p_stadium, p_race);
  b int[];
  r double precision;
  w double precision[] := array[0, 0, 0, 0]::double precision[];
  tot double precision := 0;
  acc double precision := 0;
  v_done smallint;
  i int;
begin
  select winner into v_done from myworld_relay_results where stadium_id = p_stadium and race_no = p_race;
  if v_done is not null then return v_done; end if;
  if extract(epoch from now()) < p_race * 600 - 2 then return null; end if;
  b := public.myworld_relay_buff_arr(p_stadium, p_race);
  r := (('x' || public.myworld_relay_rhex(p_stadium, p_race))::bit(32)::bigint)::double precision / 4294967296.0;
  for i in 1..4 loop
    w[i] := (s[i]::bigint * s[i] * (1000 + b[i]) * (1000 + b[i]))::double precision;
    tot := tot + w[i];
  end loop;
  for i in 1..4 loop
    acc := acc + w[i];
    if acc >= r * tot then return (i - 1)::smallint; end if;
  end loop;
  return 3;
end;
$$;
grant execute on function public.myworld_relay_winner(uuid, bigint) to anon, authenticated;

-- 결과 공개: 출발 2초 전부터
create or replace function public.myworld_relay_reveal(p_stadium uuid, p_race bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if extract(epoch from now()) < p_race * 600 - 2 then
    return jsonb_build_object('ok', false, 'error', 'too_early', 'server_now', extract(epoch from now()));
  end if;
  return jsonb_build_object('ok', true,
    'buffs', to_jsonb(public.myworld_relay_buff_arr(p_stadium, p_race)),
    'r', public.myworld_relay_rhex(p_stadium, p_race),
    'winner', public.myworld_relay_winner(p_stadium, p_race),
    'server_now', extract(epoch from now()));
end;
$$;
grant execute on function public.myworld_relay_reveal(uuid, bigint) to anon, authenticated;
