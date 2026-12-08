-- ============================================================
-- 🗳️ ONUT 스테이커 DAO 거버넌스 (지갑 서명 · 가스비 0)
--  - 발의: OnutBank에 100,000 ONUT 이상 스테이킹한 지갑
--  - 투표: 안건 등록 전부터 스테이킹 중인 지갑 · 찬성/반대 · 1 ONUT = 1표
--  - 투표 기간: 7일 · 지갑당 1표(변경 불가)
--  - 쓰기는 Netlify 함수(dao-stake)만 service role로 수행 → 서명·온체인 스테이킹 검증 후 기록
--  - 화면은 누구나 읽기 가능 (anon select)
-- ============================================================

create table if not exists public.dao_stake_proposals (
  id uuid primary key default gen_random_uuid(),
  proposal_no bigint generated always as identity unique,
  proposer text not null,
  proposer_stake numeric not null check (proposer_stake >= 100000),
  title text not null check (char_length(title) between 4 and 120),
  body text not null check (char_length(body) between 10 and 4000),
  created_at timestamptz not null default now(),
  ends_at timestamptz not null,
  for_weight numeric not null default 0,
  against_weight numeric not null default 0,
  voter_count integer not null default 0,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'CANCELLED')),
  message text not null,
  signature text not null unique
);

create index if not exists dao_stake_proposals_created_idx on public.dao_stake_proposals (created_at desc);
create index if not exists dao_stake_proposals_proposer_idx on public.dao_stake_proposals (proposer, ends_at);

create table if not exists public.dao_stake_votes (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references public.dao_stake_proposals(id) on delete cascade,
  voter text not null,
  choice text not null check (choice in ('FOR', 'AGAINST')),
  weight numeric not null check (weight > 0),
  message text not null,
  signature text not null unique,
  created_at timestamptz not null default now(),
  unique (proposal_id, voter)
);

create index if not exists dao_stake_votes_voter_idx on public.dao_stake_votes (voter);

-- 투표가 들어오면 안건 집계를 원자적으로 갱신
create or replace function public.dao_stake_tally_vote()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.dao_stake_proposals
     set for_weight = for_weight + case when new.choice = 'FOR' then new.weight else 0 end,
         against_weight = against_weight + case when new.choice = 'AGAINST' then new.weight else 0 end,
         voter_count = voter_count + 1
   where id = new.proposal_id;
  return new;
end;
$$;

drop trigger if exists dao_stake_votes_tally on public.dao_stake_votes;
create trigger dao_stake_votes_tally
  after insert on public.dao_stake_votes
  for each row execute function public.dao_stake_tally_vote();

revoke all on function public.dao_stake_tally_vote() from public, anon, authenticated;

alter table public.dao_stake_proposals enable row level security;
alter table public.dao_stake_votes enable row level security;

drop policy if exists "Public read dao stake proposals" on public.dao_stake_proposals;
create policy "Public read dao stake proposals"
  on public.dao_stake_proposals for select using (true);

drop policy if exists "Public read dao stake votes" on public.dao_stake_votes;
create policy "Public read dao stake votes"
  on public.dao_stake_votes for select using (true);

-- anon/authenticated에는 쓰기 권한 없음 (insert/update/delete 정책 미생성 → RLS가 차단)
revoke insert, update, delete on public.dao_stake_proposals from anon, authenticated;
revoke insert, update, delete on public.dao_stake_votes from anon, authenticated;
-- Supabase 기본 권한으로 붙는 truncate/references/trigger도 회수 (TRUNCATE는 RLS 적용 대상이 아님)
revoke truncate, references, trigger on public.dao_stake_proposals from anon, authenticated;
revoke truncate, references, trigger on public.dao_stake_votes from anon, authenticated;
grant select on public.dao_stake_proposals to anon, authenticated;
grant select on public.dao_stake_votes to anon, authenticated;
