-- ============================================================
-- ONETORIA — Supabase PostgreSQL Schema & RLS Policies
-- Aligned with ONETORIA System Specification (Part 3, 7, 8)
-- Run this entire script in Supabase Dashboard -> SQL Editor
-- ============================================================

-- 1. Unified User Profiles (linked to auth.users)
create table if not exists public.onetoria_users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  nickname text not null default 'Player',
  wallet_address text,
  total_exp bigint not null default 0,
  level integer not null default 1 check (level between 1 and 7),
  account_status text not null default 'ACTIVE',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. UGP Accounts (Internal Ledger Summary per User)
create table if not exists public.ugp_accounts (
  user_id uuid primary key references public.onetoria_users(id) on delete cascade,
  total_earned bigint not null default 0,
  available_balance bigint not null default 0,
  locked_balance bigint not null default 0,
  spent_balance bigint not null default 0,
  reversed_balance bigint not null default 0,
  updated_at timestamptz not null default now()
);

-- 3. UGP Immutable Double-Entry Ledger
create table if not exists public.ugp_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.onetoria_users(id) on delete cascade,
  transaction_type text not null,
  amount bigint not null,
  reference_id text not null,
  source_game_id text,
  policy_version integer default 1,
  idempotency_key text unique not null,
  created_at timestamptz not null default now()
);

-- 4. Game Hub Catalog
create table if not exists public.onetoria_games (
  id text primary key,
  name text not null,
  category text not null,
  engine text not null,
  icon text default '🎮',
  gradient text,
  summary text,
  daily_pool text,
  exp_bonus text,
  status text not null default 'UPCOMING',
  created_at timestamptz not null default now()
);

-- 5. DAO Governance Proposals
create table if not exists public.dao_proposals (
  id text primary key,
  title text not null,
  summary text not null,
  status text not null default 'VOTING',
  votes integer not null default 0,
  created_at timestamptz not null default now()
);

-- 6. Early Access Waitlist
create table if not exists public.onetoria_waitlist (
  id uuid primary key default gen_random_uuid(),
  nickname text not null,
  email text not null,
  role text not null default 'gamer',
  wallet_address text,
  user_id uuid references auth.users(id) on delete set null,
  source text not null default 'onetoria_landing',
  created_at timestamptz not null default now()
);

-- 7. External Developer SDK Partner Applications
create table if not exists public.onetoria_dev_applications (
  id uuid primary key default gen_random_uuid(),
  studio_name text not null,
  email text not null,
  engine text not null,
  repo_or_desc text,
  user_id uuid references auth.users(id) on delete set null,
  status text not null default 'PENDING_REVIEW',
  created_at timestamptz not null default now()
);

-- ============================================================
-- Auto-create onetoria_users & ugp_accounts on Auth Signup
-- ============================================================
create or replace function public.handle_new_onetoria_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.onetoria_users (id, email, nickname)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'nickname', new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1), 'Player')
  )
  on conflict (id) do nothing;

  insert into public.ugp_accounts (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_onetoria on auth.users;
create trigger on_auth_user_created_onetoria
  after insert on auth.users
  for each row execute procedure public.handle_new_onetoria_user();

-- ============================================================
-- Public Waitlist Count RPC (hides emails, returns count only)
-- ============================================================
create or replace function public.get_onetoria_waitlist_count()
returns bigint
language sql
security definer
set search_path = public
as $$
  select count(*) from public.onetoria_waitlist;
$$;

grant execute on function public.get_onetoria_waitlist_count() to anon, authenticated;

-- ============================================================
-- Row Level Security (RLS)
-- ============================================================
alter table public.onetoria_users enable row level security;
alter table public.ugp_accounts enable row level security;
alter table public.ugp_ledger enable row level security;
alter table public.onetoria_games enable row level security;
alter table public.dao_proposals enable row level security;
alter table public.onetoria_waitlist enable row level security;
alter table public.onetoria_dev_applications enable row level security;

-- Users: read/update own profile only (level/exp protected in production via backend/triggers)
drop policy if exists "Users read own profile" on public.onetoria_users;
create policy "Users read own profile"
  on public.onetoria_users for select
  using (auth.uid() = id);

drop policy if exists "Users update own wallet and nickname" on public.onetoria_users;
create policy "Users update own wallet and nickname"
  on public.onetoria_users for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- UGP Accounts & Ledger: read own only (writes are server/service_role only!)
drop policy if exists "Users read own UGP account" on public.ugp_accounts;
create policy "Users read own UGP account"
  on public.ugp_accounts for select
  using (auth.uid() = user_id);

drop policy if exists "Users read own UGP ledger" on public.ugp_ledger;
create policy "Users read own UGP ledger"
  on public.ugp_ledger for select
  using (auth.uid() = user_id);

-- Public Read: Games & DAO Proposals
drop policy if exists "Public read games" on public.onetoria_games;
create policy "Public read games"
  on public.onetoria_games for select
  using (true);

drop policy if exists "Public read dao proposals" on public.dao_proposals;
create policy "Public read dao proposals"
  on public.dao_proposals for select
  using (true);

-- Public Insert Only: Waitlist & Dev Applications (no public SELECT to protect emails)
drop policy if exists "Public insert waitlist" on public.onetoria_waitlist;
create policy "Public insert waitlist"
  on public.onetoria_waitlist for insert
  with check (length(trim(email)) >= 3 and length(trim(nickname)) >= 1);

drop policy if exists "Public insert dev applications" on public.onetoria_dev_applications;
create policy "Public insert dev applications"
  on public.onetoria_dev_applications for insert
  with check (length(trim(studio_name)) >= 1 and length(trim(email)) >= 3);

-- ============================================================
-- Seed Data: Initial Games & DAO Proposals
-- ============================================================
insert into public.onetoria_games (id, name, category, engine, icon, gradient, summary, daily_pool, exp_bonus, status) values
  ('GAME_RPG_001', 'Dragon Sword: Awakening', 'RPG', 'Godot / WebGL', '⚔️', 'linear-gradient(135deg, #2d1b4e 0%, #5b21b6 55%, #0f172a 100%)', '오픈월드 보스 레이드와 일일 퀘스트를 통해 UGP와 EXP를 획득하는 액션 RPG.', '2,400 UGP / 일', '+20 EXP / 승리', 'UPCOMING'),
  ('GAME_FPS_002', 'Cyber Strike Arena', 'FPS', 'WebGL 2.0', '🎯', 'linear-gradient(135deg, #082f49 0%, #0284c7 55%, #0f172a 100%)', '실시간 5vs5 전술 슈팅. 매치 승리 및 주간 랭킹 토너먼트 보상 지원.', '3,000 UGP / 일', '+50 EXP / 대회', 'UPCOMING'),
  ('GAME_RAC_003', 'Apex Velocity GT', 'RACING', 'Godot 4', '🏎️', 'linear-gradient(135deg, #450a0a 0%, #dc2626 55%, #0f172a 100%)', '네온 시티 서킷 타임어택과 멀티플레이어 드리프트 레이싱.', '1,800 UGP / 일', '+15 EXP / 완주', 'UPCOMING'),
  ('GAME_STR_004', 'Hexarchy Conquest', 'STRATEGY', 'TypeScript / Canvas', '♟️', 'linear-gradient(135deg, #422006 0%, #d97706 55%, #0f172a 100%)', '헥사곤 영토 점령과 자원 경영 기반의 턴제 전략 게임.', '2,100 UGP / 일', '+25 EXP / 점령', 'UPCOMING'),
  ('GAME_CAS_005', 'Sky Island Builder', 'CASUAL', 'HTML5 / WebGL', '🏝️', 'linear-gradient(135deg, #064e3b 0%, #059669 55%, #0f172a 100%)', '가볍게 즐기는 아일랜드 꾸미기와 데일리 미션 클리어 캐주얼 타이틀.', '1,200 UGP / 일', '+10 EXP / 미션', 'UPCOMING'),
  ('GAME_SRV_006', 'Frontier Subsistence', 'SURVIVAL', 'Godot / Dedicated', '🔥', 'linear-gradient(135deg, #1e293b 0%, #475569 55%, #090d16 100%)', '극한 환경에서 기지를 건설하고 협동 생존하는 오픈소스 개조 서바이벌.', '2,600 UGP / 일', '+30 EXP / 생존', 'UPCOMING')
on conflict (id) do nothing;

insert into public.dao_proposals (id, title, summary, status, votes) values
  ('OIP-001', '초기 Lv.1~Lv.7 UGP 환전율 파라미터 승인', 'Lv.1(1,500 UGP) ~ Lv.7(900 UGP, +66.7%) 차등 환전율 및 일일 환전 한도 정책 확정안.', 'VOTING', 342),
  ('OIP-002', '시즌 1 월간 보상 금고 10,000 USDT 배분안', '일반 게임 보상 45%, 랭킹 대회 15%, 신규/장기/개발자/예비금 각 10% 배분 승인.', 'PASSED', 518),
  ('OIP-003', '외부 오픈소스 게임 SDK 온보딩 그랜트 신설', 'Godot·WebGL 오픈소스 게임 개발자 대상 초기 테스트넷 통합 인센티브 풀 배정.', 'ACTIVE', 274)
on conflict (id) do nothing;
