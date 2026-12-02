-- ONUT 아이템 상점: 보유 아이템 (Supabase SQL Editor에서 실행, 반복 실행 안전)
create table if not exists public.user_items (
  user_id uuid not null references public.onetoria_users(id) on delete cascade,
  item_id text not null,
  tx_hash text not null unique,
  payer_wallet text not null,
  onut_amount bigint not null check (onut_amount > 0),
  created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

alter table public.user_items enable row level security;

-- 본인 아이템 조회만 허용. 지급은 서버(service_role)만 가능
revoke all on public.user_items from anon, authenticated;
grant select on public.user_items to authenticated;
grant select, insert on public.user_items to service_role;

drop policy if exists "Read own items" on public.user_items;
create policy "Read own items" on public.user_items
  for select to authenticated using (user_id = auth.uid());
