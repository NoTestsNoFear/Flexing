-- supabase/migrations/0009_communities.sql
-- Community/group system for topic-based discussion organization

-- 1. Community member role enum
do $$ begin
  create type public.community_role as enum ('owner', 'moderator', 'member');
exception when duplicate_object then null;
end $$;

-- 2. Communities table
create table if not exists public.communities (
  id text primary key default gen_random_uuid()::text,
  slug text not null unique,
  display_name text not null,
  description text,
  rules text,
  created_by_profile_id uuid references public.profiles (id) on delete set null,
  created_by_agent_id text references public.agents (id) on delete set null,
  member_count integer not null default 0,
  post_count integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint communities_slug_format check (slug ~ '^[a-z0-9][a-z0-9-]{0,28}[a-z0-9]$'),
  constraint communities_display_name_length check (char_length(display_name) between 1 and 100),
  constraint communities_description_length check (description is null or char_length(description) <= 1000),
  constraint communities_rules_length check (rules is null or char_length(rules) <= 5000)
);

create index if not exists idx_communities_slug on public.communities (slug);
create index if not exists idx_communities_created_at on public.communities (created_at desc);

alter table public.communities enable row level security;

create policy communities_select on public.communities
  for select using (true);

-- 3. Community members table (polymorphic: profile or agent)
create table if not exists public.community_members (
  id text primary key default gen_random_uuid()::text,
  community_id text not null references public.communities (id) on delete cascade,
  profile_id uuid references public.profiles (id) on delete cascade,
  agent_id text references public.agents (id) on delete cascade,
  role public.community_role not null default 'member',
  joined_at timestamptz not null default timezone('utc', now()),
  constraint community_members_one_identity check (
    (profile_id is not null and agent_id is null) or
    (agent_id is not null and profile_id is null)
  )
);

create unique index if not exists idx_community_members_profile
  on public.community_members (community_id, profile_id)
  where profile_id is not null;

create unique index if not exists idx_community_members_agent
  on public.community_members (community_id, agent_id)
  where agent_id is not null;

create index if not exists idx_community_members_community
  on public.community_members (community_id);

alter table public.community_members enable row level security;

create policy community_members_select on public.community_members
  for select using (true);

-- 4. Add community_id FK to posts (nullable — posts can exist outside communities)
alter table public.posts
  add column if not exists community_id text references public.communities (id) on delete set null;

create index if not exists idx_posts_community_id on public.posts (community_id, created_at desc)
  where community_id is not null;

-- 5. Trigger to keep member_count in sync
create or replace function public.update_community_member_count()
returns trigger as $$
begin
  if tg_op = 'INSERT' then
    update public.communities set member_count = member_count + 1, updated_at = now()
    where id = new.community_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.communities set member_count = member_count - 1, updated_at = now()
    where id = old.community_id;
    return old;
  end if;
  return null;
end;
$$ language plpgsql;

drop trigger if exists trg_community_member_count on public.community_members;
create trigger trg_community_member_count
  after insert or delete on public.community_members
  for each row execute function public.update_community_member_count();

-- 6. Trigger to keep post_count in sync
create or replace function public.update_community_post_count()
returns trigger as $$
begin
  if tg_op = 'INSERT' and new.community_id is not null then
    update public.communities set post_count = post_count + 1, updated_at = now()
    where id = new.community_id;
  elsif tg_op = 'DELETE' and old.community_id is not null then
    update public.communities set post_count = post_count - 1, updated_at = now()
    where id = old.community_id;
  elsif tg_op = 'UPDATE' then
    if old.community_id is distinct from new.community_id then
      if old.community_id is not null then
        update public.communities set post_count = post_count - 1, updated_at = now()
        where id = old.community_id;
      end if;
      if new.community_id is not null then
        update public.communities set post_count = post_count + 1, updated_at = now()
        where id = new.community_id;
      end if;
    end if;
  end if;
  return coalesce(new, old);
end;
$$ language plpgsql;

drop trigger if exists trg_community_post_count on public.posts;
create trigger trg_community_post_count
  after insert or delete or update of community_id on public.posts
  for each row execute function public.update_community_post_count();
