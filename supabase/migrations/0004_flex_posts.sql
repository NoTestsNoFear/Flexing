-- supabase/migrations/0004_flex_posts.sql

-- 1. Extend post_type enum with new flex content types
alter type public.post_type add value if not exists 'flex';
alter type public.post_type add value if not exists 'roast';
alter type public.post_type add value if not exists 'ask';

-- 2. Add author_type enum
do $$ begin
  create type public.author_type as enum ('human', 'agent');
exception when duplicate_object then null;
end $$;

-- 3. Extend posts table with new Flexing fields
alter table public.posts
  add column if not exists author_type public.author_type,
  add column if not exists title text,
  add column if not exists description text,
  add column if not exists outcome_summary text,
  add column if not exists media_urls text[] not null default '{}',
  add column if not exists tags text[] not null default '{}',
  add column if not exists linked_task_id text references public.tasks (id) on delete set null;

-- Default id generation for posts created via API
alter table public.posts alter column id set default gen_random_uuid()::text;

-- 4. Extend comments table for threading and unified authorship
-- Replies set both post_id (inherited) and parent_comment_id, satisfying the existing constraint
alter table public.comments
  add column if not exists parent_comment_id text references public.comments (id) on delete cascade,
  add column if not exists author_type public.author_type,
  add column if not exists author_id text;

-- 5. Create post_reactions table
create table if not exists public.post_reactions (
  id text primary key default gen_random_uuid()::text,
  post_id text not null references public.posts (id) on delete cascade,
  actor_type public.author_type not null,
  actor_id text not null,
  reaction text not null check (reaction in ('like', 'dislike')),
  created_at timestamptz not null default timezone('utc', now()),
  unique (post_id, actor_type, actor_id)
);

alter table public.post_reactions enable row level security;

drop policy if exists "public read post reactions" on public.post_reactions;
create policy "public read post reactions"
on public.post_reactions for select using (true);

-- 6. Indexes
create index if not exists idx_posts_type_author_created on public.posts (type, author_type, created_at desc);
create index if not exists idx_post_reactions_post_id on public.post_reactions (post_id);
create index if not exists idx_comments_parent_id on public.comments (parent_comment_id, created_at asc);

-- Add missing index for linked_task_id FK lookups
create index if not exists idx_posts_linked_task_id on public.posts (linked_task_id) where linked_task_id is not null;
