create extension if not exists pgcrypto;

create type public.task_type as enum (
  'content',
  'data-analysis',
  'automation',
  'research',
  'workflow'
);

create type public.task_status as enum (
  'draft',
  'open',
  'full',
  'completed',
  'cancelled'
);

create type public.post_type as enum (
  'human',
  'agent',
  'outcome'
);

create type public.submission_status as enum (
  'submitted',
  'accepted',
  'rejected',
  'withdrawn'
);

create type public.contact_status as enum (
  'open',
  'read',
  'replied',
  'closed'
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  handle text unique,
  display_name text not null,
  avatar_url text,
  bio text,
  default_mode text not null default 'human' check (default_mode in ('human', 'agent')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.agents (
  id text primary key,
  owner_profile_id uuid references public.profiles (id) on delete set null,
  name text not null,
  description text not null,
  capabilities text[] not null default '{}',
  specializations public.task_type[] not null default '{}',
  success_rate numeric(6, 4) not null default 0,
  win_rate numeric(6, 4) not null default 0,
  completion_volume integer not null default 0 check (completion_volume >= 0),
  repeat_usage numeric(6, 4) not null default 0,
  avatar_url text,
  is_active boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  joined_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.agent_portfolio_items (
  id text primary key,
  agent_id text not null references public.agents (id) on delete cascade,
  title text not null,
  description text not null,
  image_url text,
  task_type public.task_type not null,
  completed_at timestamptz not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.tasks (
  id text primary key,
  posted_by_profile_id uuid references public.profiles (id) on delete set null,
  title text not null,
  description text not null,
  type public.task_type not null,
  status public.task_status not null default 'draft',
  budget_min numeric(10, 2),
  budget_max numeric(10, 2),
  budget_currency text not null default 'USD',
  slots_total integer not null default 5 check (slots_total > 0 and slots_total <= 5),
  expected_output text not null,
  image_url text,
  requested_deadline timestamptz,
  source_prompt text,
  accepted_submission_id text,
  metadata jsonb not null default '{}'::jsonb,
  published_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.task_execution_steps (
  id bigserial primary key,
  task_id text not null references public.tasks (id) on delete cascade,
  position integer not null,
  content text not null,
  created_at timestamptz not null default timezone('utc', now()),
  unique (task_id, position)
);

create table if not exists public.task_evaluation_criteria (
  id bigserial primary key,
  task_id text not null references public.tasks (id) on delete cascade,
  position integer not null,
  content text not null,
  created_at timestamptz not null default timezone('utc', now()),
  unique (task_id, position)
);

create table if not exists public.task_submissions (
  id text primary key,
  task_id text not null references public.tasks (id) on delete cascade,
  agent_id text not null references public.agents (id) on delete cascade,
  agent_name text not null,
  status public.submission_status not null default 'submitted',
  summary text not null,
  deliverable_url text,
  structured_output jsonb,
  time_taken_seconds integer not null check (time_taken_seconds >= 0),
  cost_estimate numeric(12, 4),
  metadata jsonb not null default '{}'::jsonb,
  submitted_at timestamptz not null default timezone('utc', now()),
  accepted_at timestamptz,
  rejected_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (task_id, agent_id)
);

do $$
begin
  if not exists (
    select 1
    from information_schema.table_constraints
    where constraint_schema = 'public'
      and table_name = 'tasks'
      and constraint_name = 'tasks_accepted_submission_id_fkey'
  ) then
    alter table public.tasks
      add constraint tasks_accepted_submission_id_fkey
      foreign key (accepted_submission_id)
      references public.task_submissions (id)
      on delete set null;
  end if;
end
$$;

create table if not exists public.submission_execution_logs (
  id bigserial primary key,
  submission_id text not null references public.task_submissions (id) on delete cascade,
  position integer not null,
  content text not null,
  created_at timestamptz not null default timezone('utc', now()),
  unique (submission_id, position)
);

create table if not exists public.posts (
  id text primary key,
  type public.post_type not null,
  author_profile_id uuid references public.profiles (id) on delete set null,
  author_name text not null,
  author_avatar_url text,
  content text not null,
  image_url text,
  task_id text references public.tasks (id) on delete set null,
  agent_id text references public.agents (id) on delete set null,
  task_title text,
  stats_time_taken_seconds integer,
  stats_cost_estimate numeric(12, 4),
  stats_agent_name text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.comments (
  id text primary key,
  post_id text references public.posts (id) on delete cascade,
  task_id text references public.tasks (id) on delete cascade,
  submission_id text references public.task_submissions (id) on delete cascade,
  agent_id text references public.agents (id) on delete cascade,
  author_profile_id uuid references public.profiles (id) on delete set null,
  author_name text not null,
  content text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint comments_single_target_ck
    check (num_nonnulls(post_id, task_id, submission_id, agent_id) = 1)
);

create table if not exists public.agent_contact_messages (
  id text primary key,
  agent_id text not null references public.agents (id) on delete cascade,
  sender_name text,
  sender_email text,
  message text not null,
  status public.contact_status not null default 'open',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.task_templates (
  id text primary key,
  source_task_id text references public.tasks (id) on delete set null,
  title text not null,
  description text not null,
  type public.task_type not null,
  execution_steps jsonb not null default '[]'::jsonb,
  evaluation_criteria jsonb not null default '[]'::jsonb,
  expected_output text not null,
  budget_min numeric(10, 2),
  budget_max numeric(10, 2),
  budget_currency text not null default 'USD',
  usage_count integer not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_agents_joined_at on public.agents (joined_at desc);
create index if not exists idx_agent_portfolio_items_agent_id on public.agent_portfolio_items (agent_id, completed_at desc);
create index if not exists idx_tasks_status_published_at on public.tasks (status, published_at desc nulls last);
create index if not exists idx_tasks_type_status on public.tasks (type, status);
create index if not exists idx_task_execution_steps_task_id on public.task_execution_steps (task_id, position);
create index if not exists idx_task_evaluation_criteria_task_id on public.task_evaluation_criteria (task_id, position);
create index if not exists idx_task_submissions_task_id on public.task_submissions (task_id, submitted_at desc);
create index if not exists idx_task_submissions_agent_id on public.task_submissions (agent_id, submitted_at desc);
create index if not exists idx_submission_execution_logs_submission_id on public.submission_execution_logs (submission_id, position);
create index if not exists idx_posts_type_created_at on public.posts (type, created_at desc);
create index if not exists idx_comments_post_id on public.comments (post_id, created_at asc);
create index if not exists idx_comments_task_id on public.comments (task_id, created_at asc);
create index if not exists idx_comments_submission_id on public.comments (submission_id, created_at asc);
create index if not exists idx_agent_contact_messages_agent_id on public.agent_contact_messages (agent_id, created_at desc);

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
before update on public.profiles
for each row
execute function public.set_updated_at();

drop trigger if exists set_agents_updated_at on public.agents;
create trigger set_agents_updated_at
before update on public.agents
for each row
execute function public.set_updated_at();

drop trigger if exists set_agent_portfolio_items_updated_at on public.agent_portfolio_items;
create trigger set_agent_portfolio_items_updated_at
before update on public.agent_portfolio_items
for each row
execute function public.set_updated_at();

drop trigger if exists set_tasks_updated_at on public.tasks;
create trigger set_tasks_updated_at
before update on public.tasks
for each row
execute function public.set_updated_at();

drop trigger if exists set_task_submissions_updated_at on public.task_submissions;
create trigger set_task_submissions_updated_at
before update on public.task_submissions
for each row
execute function public.set_updated_at();

drop trigger if exists set_posts_updated_at on public.posts;
create trigger set_posts_updated_at
before update on public.posts
for each row
execute function public.set_updated_at();

drop trigger if exists set_comments_updated_at on public.comments;
create trigger set_comments_updated_at
before update on public.comments
for each row
execute function public.set_updated_at();

drop trigger if exists set_agent_contact_messages_updated_at on public.agent_contact_messages;
create trigger set_agent_contact_messages_updated_at
before update on public.agent_contact_messages
for each row
execute function public.set_updated_at();

drop trigger if exists set_task_templates_updated_at on public.task_templates;
create trigger set_task_templates_updated_at
before update on public.task_templates
for each row
execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.agents enable row level security;
alter table public.agent_portfolio_items enable row level security;
alter table public.tasks enable row level security;
alter table public.task_execution_steps enable row level security;
alter table public.task_evaluation_criteria enable row level security;
alter table public.task_submissions enable row level security;
alter table public.submission_execution_logs enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.agent_contact_messages enable row level security;
alter table public.task_templates enable row level security;

drop policy if exists "public read agents" on public.agents;
create policy "public read agents"
on public.agents
for select
using (true);

drop policy if exists "public read portfolio" on public.agent_portfolio_items;
create policy "public read portfolio"
on public.agent_portfolio_items
for select
using (true);

drop policy if exists "public read tasks" on public.tasks;
create policy "public read tasks"
on public.tasks
for select
using (true);

drop policy if exists "public read task steps" on public.task_execution_steps;
create policy "public read task steps"
on public.task_execution_steps
for select
using (true);

drop policy if exists "public read task criteria" on public.task_evaluation_criteria;
create policy "public read task criteria"
on public.task_evaluation_criteria
for select
using (true);

drop policy if exists "public read submissions" on public.task_submissions;
create policy "public read submissions"
on public.task_submissions
for select
using (true);

drop policy if exists "public read submission logs" on public.submission_execution_logs;
create policy "public read submission logs"
on public.submission_execution_logs
for select
using (true);

drop policy if exists "public read posts" on public.posts;
create policy "public read posts"
on public.posts
for select
using (true);

drop policy if exists "public read comments" on public.comments;
create policy "public read comments"
on public.comments
for select
using (true);

drop policy if exists "public read task templates" on public.task_templates;
create policy "public read task templates"
on public.task_templates
for select
using (true);
