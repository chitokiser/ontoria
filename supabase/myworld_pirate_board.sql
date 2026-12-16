-- ============================================================
-- 🎲 해골섬 해적 카지노 3번 방 · "해골 보드게임" (v0.522)
--  * 룰렛·바카라와 같은 칩(myworld_players.casino_chips) 사용
--  * 진행 상황(말 위치·적립금·카드 덱·유저/딜러 카드)은 서버가 보관, 주사위·카드도 서버 난수
--  규칙
--   - 시작 시 배팅 단위(1·5·10·50·100·500) 선택, 52장(♠♣♥♦ 각 13장) 덱을 섞음
--   - 주사위 2개 → 합만큼 해적선 전진, 합 × 단위 만큼 칩을 적립금(pot)에 쌓음
--     (칩이 모자라면 적립 없이 진행) · 같은 숫자(더블)면 한 번 더 던짐(최대 3연속)
--   - 무늬 칸: 그 무늬 카드 1장을 유저가 받고(덱에 없으면 아무 카드), 딜러는 무조건 랜덤 1장
--   - 특수 칸(카드 없음)
--       7·37 보물상자, 10 해적칼 : 이번 적립금을 딜러가 대신 내줌
--       15 감옥 : 이번 적립금을 두 배로 냄
--       19 해적금화 : 공용 잭팟 × 단위 / 2000 획득 (최대 잭팟의 25%)
--       23 나침반 : 나온 숫자만큼 뒤로 후퇴(도착 칸 효과 적용)
--       27 문어 : 내 카드 중 가장 좋은 4장만 남기고 삭제
--       31 해골 : 공용 잭팟 × 단위 / 1000 획득 (최대 잭팟의 50%)
--   - 40칸을 넘으면 해골 입(GOAL) 골인 → 유저·딜러 각각 베스트 5장 포커 족보 비교
--       유저 승: 적립금 2배 지급(딜러 대납분 포함, v0.536)  · 무승부: 적립금 반환 · 유저 패: 적립금 전부 공용 잭팟으로
--       (v0.522 밸런스: 2배 지급 시 유저 기대수익 +55% → 반환 방식으로 약 +7% 수준)
--  카드: 0~51 (rank = c % 13 + 1 → 1=A … 13=K, suit = c / 13 → 0♠ 1♥ 2♦ 3♣)
-- ============================================================

create table if not exists public.myworld_casino_jackpot (
  id smallint primary key default 1,
  amount bigint not null default 0,
  updated_at timestamptz not null default now(),
  constraint myworld_casino_jackpot_one check (id = 1)
);
insert into public.myworld_casino_jackpot (id, amount) values (1, 10000) on conflict (id) do nothing;
alter table public.myworld_casino_jackpot enable row level security;
drop policy if exists myworld_casino_jackpot_read on public.myworld_casino_jackpot;
create policy myworld_casino_jackpot_read on public.myworld_casino_jackpot for select using (true);

create table if not exists public.myworld_casino_board (
  user_id uuid primary key,
  unit int not null,
  pos int not null default 1,
  pot bigint not null default 0,
  paid bigint not null default 0,       -- 유저가 실제로 낸 칩
  jp_won bigint not null default 0,     -- 이번 판 잭팟으로 받은 칩
  deck int[] not null,
  ucards int[] not null default '{}',
  dcards int[] not null default '{}',
  throws int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.myworld_casino_board enable row level security;
drop policy if exists myworld_casino_board_own on public.myworld_casino_board;
create policy myworld_casino_board_own on public.myworld_casino_board for select using (auth.uid() = user_id);

-- 칸 종류: 'S'(♠=0) 'H'(♥=1) 'D'(♦=2) 'C'(♣=3) 또는 특수
create or replace function public.myworld_board_square(p int)
returns text language sql immutable as $$
  select case p
    when 1 then 'start' when 7 then 'box' when 10 then 'sword' when 15 then 'prison'
    when 19 then 'gold' when 23 then 'compass' when 27 then 'octopus' when 31 then 'skull' when 37 then 'box'
    else (array['S','C','H','D'])[1 + ((select count(*) from generate_series(2, p) g
            where g not in (7,10,15,19,23,27,31,37)) - 1) % 4]::text
  end;
$$;

-- 포커 족보 점수 (카드 1~5장) : 족보 × 15^5 + 키커
create or replace function public.myworld_poker_score(c int[])
returns bigint language plpgsql immutable as $$
declare
  n int := coalesce(array_length(c, 1), 0);
  r int[]; s int[]; g int[];
  flush boolean := false; straight boolean := false; hi int := 0;
  cnts int[]; cat int; sc bigint := 0; i int;
begin
  if n = 0 then return 0; end if;
  select array_agg(case when x % 13 = 0 then 14 else x % 13 + 1 end order by 1), array_agg(x / 13)
    into r, s from unnest(c) x;
  -- 같은 숫자 묶음: (개수 desc, 숫자 desc)
  select array_agg(rk order by cn desc, rk desc), array_agg(cn order by cn desc, rk desc) into g, cnts
    from (select v rk, count(*) cn from unnest(r) v group by v) t;
  if n = 5 then
    flush := (select count(distinct v) from unnest(s) v) = 1;
    if array_length(g, 1) = 5 then
      if g[1] - g[5] = 4 then straight := true; hi := g[1];
      elsif g[1] = 14 and g[2] = 5 then straight := true; hi := 5; end if;
    end if;
  end if;
  cat := case
    when straight and flush then 8
    when cnts[1] = 4 then 7
    when cnts[1] = 3 and coalesce(cnts[2], 0) >= 2 then 6
    when flush then 5
    when straight then 4
    when cnts[1] = 3 then 3
    when cnts[1] = 2 and coalesce(cnts[2], 0) = 2 then 2
    when cnts[1] = 2 then 1
    else 0 end;
  sc := cat::bigint * 759375; -- 15^5
  if straight then
    sc := sc + hi * 50625;
  else
    for i in 1 .. least(5, array_length(g, 1)) loop
      sc := sc + g[i]::bigint * (15 ^ (5 - i))::bigint;
    end loop;
  end if;
  return sc;
end; $$;

-- n장 중 k장 베스트 조합 (점수, 카드) — 조합 순회 (n ≤ 20 수준에서 수 ms)
create or replace function public.myworld_poker_best(c int[], k int)
returns table(score bigint, hand int[]) language plpgsql immutable as $$
declare
  n int := coalesce(array_length(c, 1), 0);
  m int; idx int[]; i int; h int[]; sc bigint; best bigint := -1; besth int[];
begin
  if n = 0 then return; end if;
  m := least(k, n);
  idx := array(select generate_series(1, m));
  loop
    h := array(select c[idx[x]] from generate_series(1, m) x);
    sc := public.myworld_poker_score(h);
    if sc > best then best := sc; besth := h; end if;
    -- 다음 조합
    i := m;
    while i >= 1 and idx[i] = n - m + i loop i := i - 1; end loop;
    exit when i < 1;
    idx[i] := idx[i] + 1;
    for x in i + 1 .. m loop idx[x] := idx[x - 1] + 1; end loop;
  end loop;
  score := best; hand := besth; return next;
end; $$;

create or replace function public.myworld_poker_name(p bigint)
returns text language sql immutable as $$
  select case (p / 759375)::int
    when 8 then case when (p % 759375) / 50625 = 14 then '로열 스트레이트 플러시' else '스트레이트 플러시' end
    when 7 then '포카드' when 6 then '풀하우스' when 5 then '플러시' when 4 then '스트레이트'
    when 3 then '트리플' when 2 then '투페어' when 1 then '원페어' else '하이카드' end;
$$;

-- 상태 조회
create or replace function public.myworld_casino_board_state()
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare
  v_uid uuid := auth.uid(); b public.myworld_casino_board%rowtype; v_chips bigint; v_jp bigint;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  select casino_chips into v_chips from public.myworld_players where user_id = v_uid;
  select amount into v_jp from public.myworld_casino_jackpot where id = 1;
  select * into b from public.myworld_casino_board where user_id = v_uid;
  if not found then
    return jsonb_build_object('ok', true, 'active', false, 'chips', coalesce(v_chips, 0), 'jackpot', coalesce(v_jp, 0));
  end if;
  return jsonb_build_object('ok', true, 'active', true, 'chips', coalesce(v_chips, 0), 'jackpot', coalesce(v_jp, 0),
    'unit', b.unit, 'pos', b.pos, 'pot', b.pot, 'paid', b.paid, 'jpWon', b.jp_won, 'ucards', to_jsonb(b.ucards), 'dcards', to_jsonb(b.dcards),
    'deckLeft', coalesce(array_length(b.deck, 1), 0), 'throws', b.throws);
end; $$;

-- 새 게임 시작
create or replace function public.myworld_casino_board_start(p_unit int)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare v_uid uuid := auth.uid(); v_deck int[]; v_chips bigint; v_jp bigint;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  if p_unit is null or p_unit not in (1, 5, 10, 50, 100, 500) then return jsonb_build_object('ok', false, 'error', 'INVALID_AMOUNT'); end if;
  select casino_chips into v_chips from public.myworld_players where user_id = v_uid;
  if not found then return jsonb_build_object('ok', false, 'error', 'PROFILE_MISSING'); end if;
  if exists (select 1 from public.myworld_casino_board where user_id = v_uid) then
    return jsonb_build_object('ok', false, 'error', 'GAME_IN_PROGRESS');
  end if;
  select array_agg(i order by random()) into v_deck from generate_series(0, 51) i;
  insert into public.myworld_casino_board (user_id, unit, deck) values (v_uid, p_unit, v_deck);
  select amount into v_jp from public.myworld_casino_jackpot where id = 1;
  return jsonb_build_object('ok', true, 'active', true, 'unit', p_unit, 'pos', 1, 'pot', 0, 'paid', 0, 'jpWon', 0,
    'ucards', '[]'::jsonb, 'dcards', '[]'::jsonb, 'deckLeft', 52, 'chips', coalesce(v_chips, 0), 'jackpot', coalesce(v_jp, 0));
end; $$;

-- 주사위 던지기 (더블이면 자동으로 한 번 더, 최대 3번) → 이동·적립·카드·특수칸·골인 정산까지
create or replace function public.myworld_casino_board_roll()
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare
  v_uid uuid := auth.uid();
  b public.myworld_casino_board%rowtype;
  v_chips bigint; v_jp bigint;
  steps jsonb := '[]'::jsonb; st jsonb;
  d1 int; d2 int; sm int; n_throw int := 0;
  v_from int; v_to int; sq text; v_mid int;
  stake bigint; pay bigint; add_pot bigint;
  uc int; dc int; suit int; gain bigint; removed int[];
  keep int[]; fin jsonb := null;
  us bigint; ds bigint; uh int[]; dh int[]; v_res int; v_settle bigint := 0;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  select casino_chips into v_chips from public.myworld_players where user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'PROFILE_MISSING'); end if;
  select * into b from public.myworld_casino_board where user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'NO_GAME'); end if;
  if b.throws > 0 and now() - b.updated_at < interval '1.2 seconds' then
    return jsonb_build_object('ok', false, 'error', 'TOO_FAST');
  end if;

  loop
    n_throw := n_throw + 1;
    d1 := 1 + floor(random() * 6)::int; d2 := 1 + floor(random() * 6)::int; sm := d1 + d2;
    v_from := b.pos; v_to := b.pos + sm; v_mid := null;
    stake := sm::bigint * b.unit;
    uc := null; dc := null; gain := 0; removed := null;
    st := jsonb_build_object('dice', jsonb_build_array(d1, d2), 'from', v_from, 'stake', stake);

    if v_to > 40 then
      sq := 'goal'; v_to := 41;
    else
      sq := public.myworld_board_square(v_to);
      if sq = 'compass' then              -- 🧭 나온 숫자만큼 뒤로
        v_mid := v_to; v_to := greatest(1, v_to - sm); sq := public.myworld_board_square(v_to);
      end if;
    end if;

    -- 적립 (특수칸 규칙)
    add_pot := 0; pay := 0;
    if sq in ('box', 'sword') then
      add_pot := stake;                              -- 딜러가 대신 냄
    elsif sq = 'prison' then
      if v_chips >= stake * 2 then pay := stake * 2; elsif v_chips >= stake then pay := stake; end if;
      add_pot := pay;
    else
      if v_chips >= stake then pay := stake; end if; -- 칩이 모자라면 적립 없이 진행
      add_pot := pay;
    end if;
    v_chips := v_chips - pay; b.pot := b.pot + add_pot; b.paid := b.paid + pay;

    -- 카드 (무늬 칸)
    if sq in ('S', 'H', 'D', 'C') then
      suit := case sq when 'S' then 0 when 'H' then 1 when 'D' then 2 else 3 end;
      select x into uc from unnest(b.deck) x where x / 13 = suit order by random() limit 1;
      if uc is null then select x into uc from unnest(b.deck) x order by random() limit 1; end if;
      if uc is not null then b.deck := array_remove(b.deck, uc); b.ucards := b.ucards || uc; end if;
      select x into dc from unnest(b.deck) x order by random() limit 1;
      if dc is not null then b.deck := array_remove(b.deck, dc); b.dcards := b.dcards || dc; end if;
    elsif sq in ('gold', 'skull') then
      select amount into v_jp from public.myworld_casino_jackpot where id = 1 for update;
      gain := case when sq = 'gold' then least(floor(v_jp * b.unit / 2000.0), floor(v_jp * 0.25))
                   else least(floor(v_jp * b.unit / 1000.0), floor(v_jp * 0.5)) end;
      if gain > 0 then
        update public.myworld_casino_jackpot set amount = amount - gain, updated_at = now() where id = 1;
        v_chips := v_chips + gain; b.jp_won := b.jp_won + gain;
      end if;
    elsif sq = 'octopus' and coalesce(array_length(b.ucards, 1), 0) > 4 then
      select hand into keep from public.myworld_poker_best(b.ucards, 4);
      select array_agg(x) into removed from unnest(b.ucards) x where not (x = any(keep));
      b.ucards := keep;
    end if;

    b.pos := v_to; b.throws := b.throws + 1;
    st := st || jsonb_build_object('to', v_to, 'mid', v_mid, 'sq', sq, 'paid', pay, 'added', add_pot, 'pot', b.pot,
      'ucard', uc, 'dcard', dc, 'gain', gain, 'removed', to_jsonb(removed), 'ucards', to_jsonb(b.ucards), 'chips', v_chips);
    steps := steps || st;

    exit when sq = 'goal' or d1 <> d2 or n_throw >= 3;
  end loop;

  if b.pos = 41 then
    -- 🏁 골인: 베스트 5장 족보 비교
    select score, hand into us, uh from public.myworld_poker_best(b.ucards, 5);
    select score, hand into ds, dh from public.myworld_poker_best(b.dcards, 5);
    us := coalesce(us, 0); ds := coalesce(ds, 0);
    if us > ds then v_res := 1; v_settle := b.pot * 2;      -- 승리: 적립금 2배 지급 (v0.536)
    elsif us = ds then v_res := 2; v_settle := b.pot;
    else
      v_res := 0; v_settle := 0;
      update public.myworld_casino_jackpot set amount = amount + b.pot, updated_at = now() where id = 1;
    end if;
    v_chips := v_chips + v_settle;
    update public.myworld_players set casino_chips = v_chips, updated_at = now() where user_id = v_uid;
    insert into public.myworld_casino_spins (user_id, game, bets, total_bet, result, payout, chips_after, detail)
    values (v_uid, 'board', jsonb_build_object('unit', b.unit), b.paid, v_res, v_settle + b.jp_won, v_chips,
      jsonb_build_object('u', to_jsonb(b.ucards), 'd', to_jsonb(b.dcards), 'uh', to_jsonb(uh), 'dh', to_jsonb(dh), 'us', us, 'ds', ds, 'pot', b.pot, 'jp', b.jp_won));
    delete from public.myworld_casino_board where user_id = v_uid;
    fin := jsonb_build_object('result', case v_res when 1 then 'win' when 2 then 'tie' else 'lose' end,
      'userHand', to_jsonb(uh), 'dealerHand', to_jsonb(dh), 'userName', public.myworld_poker_name(us), 'dealerName', public.myworld_poker_name(ds),
      'userScore', us, 'dealerScore', ds, 'pot', b.pot, 'settle', v_settle, 'jpWon', b.jp_won, 'paid', b.paid);
  else
    update public.myworld_players set casino_chips = v_chips, updated_at = now() where user_id = v_uid;
    update public.myworld_casino_board
       set pos = b.pos, pot = b.pot, paid = b.paid, jp_won = b.jp_won, deck = b.deck, ucards = b.ucards, dcards = b.dcards,
           throws = b.throws, updated_at = now()
     where user_id = v_uid;
  end if;

  select amount into v_jp from public.myworld_casino_jackpot where id = 1;
  return jsonb_build_object('ok', true, 'steps', steps, 'pos', b.pos, 'pot', b.pot, 'paid', b.paid, 'jpWon', b.jp_won,
    'ucards', to_jsonb(b.ucards), 'dcards', to_jsonb(b.dcards), 'deckLeft', coalesce(array_length(b.deck, 1), 0),
    'chips', v_chips, 'jackpot', coalesce(v_jp, 0), 'final', fin);
end; $$;

-- 포기: 적립금은 공용 잭팟으로
create or replace function public.myworld_casino_board_forfeit()
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare v_uid uuid := auth.uid(); b public.myworld_casino_board%rowtype; v_chips bigint; v_jp bigint;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'AUTH_REQUIRED'); end if;
  select casino_chips into v_chips from public.myworld_players where user_id = v_uid for update;
  select * into b from public.myworld_casino_board where user_id = v_uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'NO_GAME'); end if;
  update public.myworld_casino_jackpot set amount = amount + b.pot, updated_at = now() where id = 1 returning amount into v_jp;
  insert into public.myworld_casino_spins (user_id, game, bets, total_bet, result, payout, chips_after, detail)
  values (v_uid, 'board', jsonb_build_object('unit', b.unit, 'forfeit', true), b.paid, 0, b.jp_won, coalesce(v_chips, 0),
    jsonb_build_object('u', to_jsonb(b.ucards), 'd', to_jsonb(b.dcards), 'pot', b.pot, 'forfeit', true));
  delete from public.myworld_casino_board where user_id = v_uid;
  return jsonb_build_object('ok', true, 'chips', coalesce(v_chips, 0), 'jackpot', v_jp, 'lost', b.pot);
end; $$;

revoke all on function public.myworld_casino_board_state() from public, anon;
revoke all on function public.myworld_casino_board_start(int) from public, anon;
revoke all on function public.myworld_casino_board_roll() from public, anon;
revoke all on function public.myworld_casino_board_forfeit() from public, anon;
grant execute on function public.myworld_casino_board_state() to authenticated;
grant execute on function public.myworld_casino_board_start(int) to authenticated;
grant execute on function public.myworld_casino_board_roll() to authenticated;
grant execute on function public.myworld_casino_board_forfeit() to authenticated;
