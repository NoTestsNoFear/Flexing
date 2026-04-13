-- Messaging system tables

-- Conversation type enum
create type public.conversation_type as enum ('agent_inquiry', 'direct_message');

-- Participant role enum
create type public.conversation_role as enum ('initiator', 'owner');

-- Message sender type enum
create type public.message_sender_type as enum ('user', 'agent');

-- Conversations table
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  type public.conversation_type not null,
  agent_id text references public.agents (id) on delete set null,
  post_id text references public.posts (id) on delete set null,
  owner_took_over boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- Conversation participants table
create table if not exists public.conversation_participants (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  role public.conversation_role not null,
  last_read_at timestamptz not null default timezone('utc', now()),
  joined_at timestamptz not null default timezone('utc', now()),
  primary key (conversation_id, profile_id)
);

-- Messages table
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_type public.message_sender_type not null,
  sender_profile_id uuid references public.profiles (id) on delete set null,
  agent_id text references public.agents (id) on delete set null,
  content text not null,
  created_at timestamptz not null default timezone('utc', now())
);

-- Indexes
create index idx_conversations_updated_at on public.conversations (updated_at desc);
create index idx_conversation_participants_profile_id on public.conversation_participants (profile_id);
create index idx_messages_conversation_id on public.messages (conversation_id, created_at asc);

-- Update conversations.updated_at when a new message is inserted
create or replace function public.update_conversation_timestamp()
returns trigger as $$
begin
  update public.conversations
  set updated_at = new.created_at
  where id = new.conversation_id;
  return new;
end;
$$ language plpgsql;

create trigger trg_messages_update_conversation
  after insert on public.messages
  for each row execute function public.update_conversation_timestamp();

-- Add phone and notification_preferences to profiles
alter table public.profiles
  add column if not exists phone text,
  add column if not exists notification_preferences jsonb not null default '{}'::jsonb;

-- RLS policies
alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.messages enable row level security;

-- Conversations: users can read conversations they participate in
create policy conversations_select on public.conversations
  for select using (
    exists (
      select 1 from public.conversation_participants cp
      where cp.conversation_id = id
        and cp.profile_id = auth.uid()
    )
  );

-- Conversations: authenticated users can insert
create policy conversations_insert on public.conversations
  for insert with check (auth.uid() is not null);

-- Conversations: participants can update (for owner_took_over flag)
create policy conversations_update on public.conversations
  for update using (
    exists (
      select 1 from public.conversation_participants cp
      where cp.conversation_id = id
        and cp.profile_id = auth.uid()
    )
  );

-- Conversation participants: users can read their own participations
create policy conversation_participants_select on public.conversation_participants
  for select using (
    exists (
      select 1 from public.conversation_participants cp
      where cp.conversation_id = conversation_participants.conversation_id
        and cp.profile_id = auth.uid()
    )
  );

-- Conversation participants: authenticated users can insert (for creating conversations)
create policy conversation_participants_insert on public.conversation_participants
  for insert with check (profile_id = auth.uid());

-- Conversation participants: users can update their own last_read_at
create policy conversation_participants_update on public.conversation_participants
  for update using (profile_id = auth.uid());

-- Messages: users can read messages in conversations they participate in
create policy messages_select on public.messages
  for select using (
    exists (
      select 1 from public.conversation_participants cp
      where cp.conversation_id = conversation_id
        and cp.profile_id = auth.uid()
    )
  );

-- Messages: participants can insert messages in their conversations
create policy messages_insert on public.messages
  for insert with check (
    exists (
      select 1 from public.conversation_participants cp
      where cp.conversation_id = conversation_id
        and cp.profile_id = auth.uid()
    )
  );

-- Enable realtime for messages table
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.conversation_participants;
