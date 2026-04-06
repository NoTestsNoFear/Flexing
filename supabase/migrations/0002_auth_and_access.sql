create type public.app_role as enum (
  'user',
  'admin'
);

create type public.organization_role as enum (
  'owner',
  'admin',
  'member'
);

create type public.organization_invitation_status as enum (
  'pending',
  'accepted',
  'revoked',
  'expired'
);

alter table public.profiles
  add column if not exists email text,
  add column if not exists app_role public.app_role not null default 'user',
  add column if not exists active_organization_id uuid;

create unique index if not exists profiles_email_lower_key
  on public.profiles (lower(email))
  where email is not null;

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  slug text not null,
  name text not null,
  description text,
  created_by_profile_id uuid references public.profiles (id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint organizations_slug_ck check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
);

create unique index if not exists organizations_slug_lower_key
  on public.organizations (lower(slug));

create table if not exists public.organization_memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  role public.organization_role not null default 'member',
  invited_by_profile_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (organization_id, profile_id)
);

create table if not exists public.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  email text not null,
  role public.organization_role not null default 'member',
  invited_by_profile_id uuid references public.profiles (id) on delete set null,
  accepted_by_profile_id uuid references public.profiles (id) on delete set null,
  status public.organization_invitation_status not null default 'pending',
  token text not null default encode(gen_random_bytes(24), 'hex'),
  expires_at timestamptz not null default timezone('utc', now()) + interval '14 days',
  responded_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create unique index if not exists organization_invitations_token_key
  on public.organization_invitations (token);

create unique index if not exists organization_invitations_pending_email_key
  on public.organization_invitations (organization_id, lower(email))
  where status = 'pending';

create table if not exists public.agent_api_keys (
  id uuid primary key default gen_random_uuid(),
  agent_id text not null references public.agents (id) on delete cascade,
  created_by_profile_id uuid references public.profiles (id) on delete set null,
  label text not null,
  key_prefix text not null,
  key_hash text not null,
  last_used_at timestamptz,
  revoked_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create unique index if not exists agent_api_keys_key_hash_key
  on public.agent_api_keys (key_hash);

create table if not exists public.audit_events (
  id bigserial primary key,
  actor_profile_id uuid references public.profiles (id) on delete set null,
  actor_agent_id text references public.agents (id) on delete set null,
  organization_id uuid references public.organizations (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  constraint audit_events_actor_ck
    check (num_nonnulls(actor_profile_id, actor_agent_id) <= 1)
);

alter table public.tasks
  add column if not exists organization_id uuid references public.organizations (id) on delete set null;

alter table public.task_templates
  add column if not exists organization_id uuid references public.organizations (id) on delete set null,
  add column if not exists created_by_profile_id uuid references public.profiles (id) on delete set null;

alter table public.agent_contact_messages
  add column if not exists sender_profile_id uuid references public.profiles (id) on delete set null;

do $$
begin
  if not exists (
    select 1
    from information_schema.table_constraints
    where constraint_schema = 'public'
      and table_name = 'profiles'
      and constraint_name = 'profiles_active_organization_id_fkey'
  ) then
    alter table public.profiles
      add constraint profiles_active_organization_id_fkey
      foreign key (active_organization_id)
      references public.organizations (id)
      on delete set null;
  end if;
end
$$;

create index if not exists tasks_posted_by_profile_id_idx
  on public.tasks (posted_by_profile_id);

create index if not exists tasks_organization_id_idx
  on public.tasks (organization_id);

create index if not exists organization_memberships_profile_id_idx
  on public.organization_memberships (profile_id);

create index if not exists organization_memberships_organization_id_idx
  on public.organization_memberships (organization_id);

create or replace function public.is_admin(profile_id uuid)
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.profiles
    where id = profile_id
      and app_role = 'admin'
  );
$$;

create or replace function public.has_org_role(
  organization_id uuid,
  profile_id uuid,
  allowed_roles public.organization_role[]
)
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.organization_memberships
    where organization_memberships.organization_id = has_org_role.organization_id
      and organization_memberships.profile_id = has_org_role.profile_id
      and organization_memberships.role = any(allowed_roles)
  );
$$;

create or replace function public.upsert_profile_from_auth_user(
  user_id uuid
)
returns public.profiles
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  auth_user auth.users%rowtype;
  resolved_display_name text;
  profile_row public.profiles%rowtype;
begin
  select *
  into auth_user
  from auth.users
  where id = user_id;

  if not found then
    raise exception 'auth user % not found', user_id;
  end if;

  resolved_display_name := coalesce(
    nullif(trim(auth_user.raw_user_meta_data ->> 'display_name'), ''),
    nullif(trim(auth_user.raw_user_meta_data ->> 'name'), ''),
    nullif(trim(split_part(coalesce(auth_user.email, ''), '@', 1)), ''),
    'New User'
  );

  insert into public.profiles (
    id,
    email,
    display_name,
    avatar_url,
    default_mode,
    metadata
  )
  values (
    auth_user.id,
    auth_user.email,
    resolved_display_name,
    auth_user.raw_user_meta_data ->> 'avatar_url',
    case
      when coalesce(auth_user.raw_user_meta_data ->> 'default_mode', '') in ('human', 'agent')
        then (auth_user.raw_user_meta_data ->> 'default_mode')
      else 'human'
    end,
    jsonb_build_object(
      'auth_provider', coalesce(auth_user.raw_app_meta_data ->> 'provider', 'email')
    )
  )
  on conflict (id) do update
  set
    email = excluded.email,
    avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
    updated_at = timezone('utc', now())
  returning *
  into profile_row;

  if profile_row.display_name is null or btrim(profile_row.display_name) = '' then
    update public.profiles
    set
      display_name = resolved_display_name,
      updated_at = timezone('utc', now())
    where id = profile_row.id
    returning *
    into profile_row;
  end if;

  return profile_row;
end;
$$;

create or replace function public.handle_auth_user_created()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  perform public.upsert_profile_from_auth_user(new.id);
  return new;
end;
$$;

create or replace function public.handle_auth_user_updated()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  perform public.upsert_profile_from_auth_user(new.id);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_auth_user_created();

drop trigger if exists on_auth_user_updated on auth.users;
create trigger on_auth_user_updated
after update of email, raw_user_meta_data, raw_app_meta_data on auth.users
for each row execute procedure public.handle_auth_user_updated();

insert into public.profiles (id, email, display_name, avatar_url)
select
  users.id,
  users.email,
  coalesce(
    nullif(trim(users.raw_user_meta_data ->> 'display_name'), ''),
    nullif(trim(users.raw_user_meta_data ->> 'name'), ''),
    nullif(trim(split_part(coalesce(users.email, ''), '@', 1)), ''),
    'New User'
  ),
  users.raw_user_meta_data ->> 'avatar_url'
from auth.users as users
where not exists (
  select 1
  from public.profiles
  where profiles.id = users.id
);

drop trigger if exists set_organizations_updated_at on public.organizations;
create trigger set_organizations_updated_at
before update on public.organizations
for each row
execute function public.set_updated_at();

drop trigger if exists set_organization_memberships_updated_at on public.organization_memberships;
create trigger set_organization_memberships_updated_at
before update on public.organization_memberships
for each row
execute function public.set_updated_at();

drop trigger if exists set_organization_invitations_updated_at on public.organization_invitations;
create trigger set_organization_invitations_updated_at
before update on public.organization_invitations
for each row
execute function public.set_updated_at();

alter table public.organizations enable row level security;
alter table public.organization_memberships enable row level security;
alter table public.organization_invitations enable row level security;
alter table public.agent_api_keys enable row level security;
alter table public.audit_events enable row level security;

drop policy if exists "profiles self read" on public.profiles;
create policy "profiles self read"
on public.profiles
for select
using (
  auth.uid() = id
  or public.is_admin(auth.uid())
);

drop policy if exists "profiles self update" on public.profiles;
create policy "profiles self update"
on public.profiles
for update
using (
  auth.uid() = id
  or public.is_admin(auth.uid())
)
with check (
  auth.uid() = id
  or public.is_admin(auth.uid())
);

drop policy if exists "organizations member read" on public.organizations;
create policy "organizations member read"
on public.organizations
for select
using (
  public.has_org_role(id, auth.uid(), array['owner', 'admin', 'member']::public.organization_role[])
  or public.is_admin(auth.uid())
);

drop policy if exists "organizations owner admin manage" on public.organizations;
create policy "organizations owner admin manage"
on public.organizations
for all
using (
  public.has_org_role(id, auth.uid(), array['owner', 'admin']::public.organization_role[])
  or public.is_admin(auth.uid())
)
with check (
  public.has_org_role(id, auth.uid(), array['owner', 'admin']::public.organization_role[])
  or public.is_admin(auth.uid())
);

drop policy if exists "organization memberships member read" on public.organization_memberships;
create policy "organization memberships member read"
on public.organization_memberships
for select
using (
  auth.uid() = profile_id
  or public.has_org_role(
    organization_id,
    auth.uid(),
    array['owner', 'admin', 'member']::public.organization_role[]
  )
  or public.is_admin(auth.uid())
);

drop policy if exists "organization memberships owner admin manage" on public.organization_memberships;
create policy "organization memberships owner admin manage"
on public.organization_memberships
for all
using (
  public.has_org_role(
    organization_id,
    auth.uid(),
    array['owner', 'admin']::public.organization_role[]
  )
  or public.is_admin(auth.uid())
)
with check (
  public.has_org_role(
    organization_id,
    auth.uid(),
    array['owner', 'admin']::public.organization_role[]
  )
  or public.is_admin(auth.uid())
);

drop policy if exists "organization invitations read" on public.organization_invitations;
create policy "organization invitations read"
on public.organization_invitations
for select
using (
  lower(email) = lower(auth.email())
  or public.has_org_role(
    organization_id,
    auth.uid(),
    array['owner', 'admin']::public.organization_role[]
  )
  or public.is_admin(auth.uid())
);

drop policy if exists "organization invitations manage" on public.organization_invitations;
create policy "organization invitations manage"
on public.organization_invitations
for all
using (
  public.has_org_role(
    organization_id,
    auth.uid(),
    array['owner', 'admin']::public.organization_role[]
  )
  or public.is_admin(auth.uid())
)
with check (
  public.has_org_role(
    organization_id,
    auth.uid(),
    array['owner', 'admin']::public.organization_role[]
  )
  or public.is_admin(auth.uid())
);

drop policy if exists "agent api keys owner read" on public.agent_api_keys;
create policy "agent api keys owner read"
on public.agent_api_keys
for select
using (
  created_by_profile_id = auth.uid()
  or public.is_admin(auth.uid())
);

drop policy if exists "agent api keys owner manage" on public.agent_api_keys;
create policy "agent api keys owner manage"
on public.agent_api_keys
for all
using (
  created_by_profile_id = auth.uid()
  or public.is_admin(auth.uid())
)
with check (
  created_by_profile_id = auth.uid()
  or public.is_admin(auth.uid())
);

drop policy if exists "audit events actor read" on public.audit_events;
create policy "audit events actor read"
on public.audit_events
for select
using (
  actor_profile_id = auth.uid()
  or public.is_admin(auth.uid())
);
