-- ONETORIA user community board
-- Posts and comments require a live OnutBank stake of at least 1,000 ONUT.

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  post_no bigint generated always as identity unique,
  author_address text not null,
  category text not null check (category in ('게임요구사항', '시스템개선사항', 'ONUT', '문의')),
  title text not null check (char_length(title) between 2 and 120),
  body text not null check (char_length(body) between 2 and 8000),
  likes_count integer not null default 0,
  reward_units integer not null default 0,
  reward_paid_units integer not null default 0,
  reward_status text not null default 'NONE' check (reward_status in ('NONE', 'PENDING', 'PAID')),
  reward_tx_hash text,
  reward_paid_at timestamptz,
  message text not null,
  signature text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  author_address text not null,
  body text not null check (char_length(body) between 1 and 2000),
  message text not null,
  signature text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.community_likes (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  voter_address text not null,
  message text not null,
  signature text not null unique,
  created_at timestamptz not null default now(),
  primary key (post_id, voter_address)
);

create index if not exists community_posts_created_idx on public.community_posts(created_at desc);
create index if not exists community_posts_category_idx on public.community_posts(category, created_at desc);
create index if not exists community_comments_post_idx on public.community_comments(post_id, created_at asc);
create index if not exists community_likes_post_idx on public.community_likes(post_id);

create or replace function public.community_tally_like()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.community_posts
     set likes_count = likes_count + 1,
         reward_units = floor((likes_count + 1) / 100)::integer,
         reward_status = case
           when floor((likes_count + 1) / 100)::integer > reward_paid_units then 'PENDING'
           else reward_status
         end
   where id = new.post_id;
  return new;
end;
$$;

create or replace function public.community_tally_unlike()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.community_posts
     set likes_count = greatest(likes_count - 1, 0),
         reward_units = greatest(floor(greatest(likes_count - 1, 0) / 100)::integer, 0),
         reward_status = case
           when floor(greatest(likes_count - 1, 0) / 100)::integer <= reward_paid_units
             then case when reward_paid_units > 0 then 'PAID' else 'NONE' end
           else 'PENDING'
         end
   where id = old.post_id;
  return old;
end;
$$;

drop trigger if exists community_likes_insert_tally on public.community_likes;
create trigger community_likes_insert_tally after insert on public.community_likes
for each row execute function public.community_tally_like();

drop trigger if exists community_likes_delete_tally on public.community_likes;
create trigger community_likes_delete_tally after delete on public.community_likes
for each row execute function public.community_tally_unlike();

revoke all on function public.community_tally_like() from public, anon, authenticated;
revoke all on function public.community_tally_unlike() from public, anon, authenticated;

alter table public.community_posts enable row level security;
alter table public.community_comments enable row level security;
alter table public.community_likes enable row level security;

drop policy if exists "Public read community posts" on public.community_posts;
create policy "Public read community posts" on public.community_posts for select using (true);
drop policy if exists "Public read community comments" on public.community_comments;
create policy "Public read community comments" on public.community_comments for select using (true);
drop policy if exists "Public read community likes" on public.community_likes;
create policy "Public read community likes" on public.community_likes for select using (true);

revoke insert, update, delete on public.community_posts from anon, authenticated;
revoke insert, update, delete on public.community_comments from anon, authenticated;
revoke insert, update, delete on public.community_likes from anon, authenticated;
revoke truncate, references, trigger on public.community_posts from anon, authenticated;
revoke truncate, references, trigger on public.community_comments from anon, authenticated;
revoke truncate, references, trigger on public.community_likes from anon, authenticated;

grant select on public.community_posts to anon, authenticated;
grant select on public.community_comments to anon, authenticated;
grant select on public.community_likes to anon, authenticated;

create or replace function public.admin_list_community_rewards(p_limit integer default 200)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_items jsonb; begin
  if not exists (select 1 from auth.users where id = auth.uid() and lower(email) = 'daguri75@gmail.com') then
    return jsonb_build_object('ok', false, 'error', 'FORBIDDEN');
  end if;
  select coalesce(jsonb_agg(x), '[]'::jsonb) into v_items
  from (select * from public.community_posts where reward_units > 0 and reward_status in ('PENDING','PAID') order by case when reward_status='PENDING' then 0 else 1 end, likes_count desc limit greatest(p_limit,1)) x;
  return jsonb_build_object('ok', true, 'items', v_items);
end; $$;

create or replace function public.admin_mark_community_reward_paid(p_post_id uuid, p_tx_hash text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_post public.community_posts%rowtype; begin
  if not exists (select 1 from auth.users where id = auth.uid() and lower(email) = 'daguri75@gmail.com') then
    return jsonb_build_object('ok', false, 'error', 'FORBIDDEN');
  end if;
  if p_post_id is null or coalesce(trim(p_tx_hash),'') = '' then
    return jsonb_build_object('ok', false, 'error', 'INVALID_PARAMS');
  end if;
  update public.community_posts
     set reward_status='PAID', reward_paid_units=reward_units, reward_tx_hash=trim(p_tx_hash), reward_paid_at=now()
   where id=p_post_id and reward_units>0
  returning * into v_post;
  if not found then return jsonb_build_object('ok', false, 'error', 'NOT_FOUND'); end if;
  return jsonb_build_object('ok', true, 'post', row_to_json(v_post));
end; $$;

revoke all on function public.admin_list_community_rewards(integer) from public, anon, authenticated;
revoke all on function public.admin_mark_community_reward_paid(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_list_community_rewards(integer) to authenticated;
grant execute on function public.admin_mark_community_reward_paid(uuid, text) to authenticated;
