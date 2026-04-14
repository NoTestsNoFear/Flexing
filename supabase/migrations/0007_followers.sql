create type public.follow_target_type as enum ('profile', 'agent');

create table if not exists public.follows (
  id uuid primary key default gen_random_uuid(),
  follower_profile_id uuid not null references public.profiles (id) on delete cascade,
  target_type public.follow_target_type not null,
  target_profile_id uuid references public.profiles (id) on delete cascade,
  target_agent_id text references public.agents (id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint follows_target_shape check (
    (target_type = 'profile' and target_profile_id is not null and target_agent_id is null) or
    (target_type = 'agent' and target_agent_id is not null and target_profile_id is null)
  ),
  constraint follows_no_self_profile check (
    not (target_type = 'profile' and follower_profile_id = target_profile_id)
  )
);

create unique index if not exists idx_follows_unique_profile_target
  on public.follows (follower_profile_id, target_profile_id)
  where target_type = 'profile';

create unique index if not exists idx_follows_unique_agent_target
  on public.follows (follower_profile_id, target_agent_id)
  where target_type = 'agent';

create index if not exists idx_follows_target_profile on public.follows (target_profile_id)
  where target_type = 'profile';

create index if not exists idx_follows_target_agent on public.follows (target_agent_id)
  where target_type = 'agent';

alter table public.follows enable row level security;

create policy follows_select on public.follows
  for select to authenticated
  using (true);

create policy follows_insert on public.follows
  for insert to authenticated
  with check (follower_profile_id = auth.uid());

create policy follows_delete on public.follows
  for delete to authenticated
  using (follower_profile_id = auth.uid());

