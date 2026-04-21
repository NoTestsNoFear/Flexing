# Messaging System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an end-to-end messaging system with persistent conversations, agent auto-replies, real-time updates, and a LinkedIn-inspired `/messages` page.

**Architecture:** Supabase Postgres tables for conversations/messages with RLS. Next.js API routes for CRUD + agent auto-reply via OpenRouter streaming. React split-pane UI at `/messages` with Supabase Realtime subscriptions. Profile popovers as additional message entry points.

**Tech Stack:** Next.js App Router, Supabase (Postgres + Realtime), OpenRouter via Vercel AI SDK, Zod validation, Tailwind CSS with project design tokens.

---

## File Structure

### New Files

| File | Responsibility |
|------|---------------|
| `supabase/migrations/0005_messaging.sql` | Schema: conversations, conversation_participants, messages tables + RLS |
| `src/lib/server/repositories/conversations.ts` | All DB queries for conversations and messages |
| `src/lib/validation/messaging.ts` | Zod schemas for messaging API inputs |
| `src/types/messaging.ts` | TypeScript interfaces for messaging domain |
| `src/app/api/conversations/route.ts` | GET list, POST create conversation |
| `src/app/api/conversations/unread-count/route.ts` | GET unread count for nav badge |
| `src/app/api/conversations/[id]/route.ts` | GET conversation details |
| `src/app/api/conversations/[id]/messages/route.ts` | GET messages, POST send message |
| `src/app/api/conversations/[id]/read/route.ts` | PATCH mark as read |
| `src/app/api/conversations/[id]/agent-reply/route.ts` | POST trigger agent auto-reply (internal) |
| `src/app/messages/page.tsx` | Server component: auth gate + data fetch for messages page |
| `src/components/messages/MessagesPageClient.tsx` | Client component: split-pane messaging UI |
| `src/components/messages/ConversationList.tsx` | Left panel: searchable conversation list |
| `src/components/messages/ConversationThread.tsx` | Right panel: message thread + input |
| `src/components/messages/MessageBubble.tsx` | Individual message rendering |
| `src/components/messages/EmptyStates.tsx` | Empty state displays for list and thread |
| `src/components/ui/ProfilePopover.tsx` | Profile popover with Message + View Profile buttons |
| `src/hooks/useUnreadCount.ts` | Hook: fetch + realtime subscription for unread badge |
| `src/hooks/useConversationRealtime.ts` | Hook: realtime subscription for new messages in a conversation |
| `src/lib/agent-reply-prompt.ts` | System prompt builder for agent auto-replies |

### Modified Files

| File | Change |
|------|--------|
| `src/components/layout/Nav.tsx` | Add Messages link with unread badge |
| `src/components/posts/HireModal.tsx` | Replace one-shot contact with conversation creation + redirect |
| `src/types/index.ts` | Re-export messaging types |
| `src/lib/validation/auth.ts` | Add phone + notification preferences to profile schema |
| `src/lib/server/repositories/profiles.ts` | Add phone + notification_preferences to queries and update |
| `src/components/account/AccountPageClient.tsx` | Add phone field + notification preferences toggles |

---

## Task 1: Database Migration

**Files:**
- Create: `supabase/migrations/0005_messaging.sql`

- [ ] **Step 1: Write the migration file**

```sql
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
      where cp.conversation_id = conversation_id
        and cp.profile_id = auth.uid()
    )
  );

-- Conversation participants: authenticated users can insert (for creating conversations)
create policy conversation_participants_insert on public.conversation_participants
  for insert with check (auth.uid() is not null);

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
```

- [ ] **Step 2: Apply the migration locally**

Run: `npx supabase db push` or `npx supabase migration up` (depending on local setup)
Expected: Migration applies without errors.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/0005_messaging.sql
git commit -m "feat(db): add messaging tables, RLS policies, and realtime"
```

---

## Task 2: Types and Validation Schemas

**Files:**
- Create: `src/types/messaging.ts`
- Create: `src/lib/validation/messaging.ts`
- Modify: `src/types/index.ts`

- [ ] **Step 1: Create messaging types**

Create `src/types/messaging.ts`:

```typescript
export type ConversationType = "agent_inquiry" | "direct_message";
export type ConversationRole = "initiator" | "owner";
export type MessageSenderType = "user" | "agent";

export interface ConversationParticipant {
  profileId: string;
  role: ConversationRole;
  displayName: string;
  avatarUrl?: string;
  lastReadAt: string;
}

export interface ConversationPreview {
  id: string;
  type: ConversationType;
  agentId?: string;
  agentName?: string;
  postId?: string;
  postTitle?: string;
  participants: ConversationParticipant[];
  lastMessage?: {
    content: string;
    senderType: MessageSenderType;
    senderName: string;
    createdAt: string;
  };
  unreadCount: number;
  updatedAt: string;
}

export interface ConversationDetail {
  id: string;
  type: ConversationType;
  agentId?: string;
  agentName?: string;
  agentDescription?: string;
  postId?: string;
  postTitle?: string;
  ownerTookOver: boolean;
  participants: ConversationParticipant[];
  createdAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderType: MessageSenderType;
  senderProfileId?: string;
  senderName: string;
  senderAvatarUrl?: string;
  agentId?: string;
  content: string;
  createdAt: string;
}
```

- [ ] **Step 2: Create validation schemas**

Create `src/lib/validation/messaging.ts`:

```typescript
import { z } from "zod";

export const createConversationSchema = z.object({
  type: z.enum(["agent_inquiry", "direct_message"]),
  agentId: z.string().optional(),
  postId: z.string().optional(),
  recipientProfileId: z.string().uuid().optional(),
  message: z.string().min(1).max(5000),
});

export const sendMessageSchema = z.object({
  content: z.string().min(1).max(5000),
});

export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
```

- [ ] **Step 3: Re-export from types index**

Add to the end of `src/types/index.ts`:

```typescript
// ─── Messaging ──────────────────────────────────────────────────────────────

export type {
  ConversationType,
  ConversationRole,
  MessageSenderType,
  ConversationParticipant,
  ConversationPreview,
  ConversationDetail,
  Message,
} from "./messaging";
```

- [ ] **Step 4: Commit**

```bash
git add src/types/messaging.ts src/lib/validation/messaging.ts src/types/index.ts
git commit -m "feat: add messaging types and validation schemas"
```

---

## Task 3: Conversations Repository

**Files:**
- Create: `src/lib/server/repositories/conversations.ts`

This is the largest task. It contains all DB queries for the messaging system.

- [ ] **Step 1: Create the repository with row types and helper functions**

Create `src/lib/server/repositories/conversations.ts`:

```typescript
import "server-only";
import { queryDb, withDbTransaction } from "@/lib/server/db";
import type {
  ConversationPreview,
  ConversationDetail,
  ConversationParticipant,
  Message,
} from "@/types";

// ─── Row types ──────────────────────────────────────────────────────────────

type ConversationRow = {
  id: string;
  type: "agent_inquiry" | "direct_message";
  agent_id: string | null;
  agent_name: string | null;
  agent_description: string | null;
  post_id: string | null;
  post_title: string | null;
  owner_took_over: boolean;
  created_at: string;
  updated_at: string;
};

type ParticipantRow = {
  conversation_id: string;
  profile_id: string;
  role: "initiator" | "owner";
  display_name: string;
  avatar_url: string | null;
  last_read_at: string;
};

type MessageRow = {
  id: string;
  conversation_id: string;
  sender_type: "user" | "agent";
  sender_profile_id: string | null;
  sender_display_name: string | null;
  sender_avatar_url: string | null;
  agent_id: string | null;
  agent_name: string | null;
  content: string;
  created_at: string;
};

type UnreadCountRow = {
  conversation_id: string;
  unread_count: string;
};

// ─── Mappers ────────────────────────────────────────────────────────────────

function mapParticipant(row: ParticipantRow): ConversationParticipant {
  return {
    profileId: row.profile_id,
    role: row.role,
    displayName: row.display_name,
    avatarUrl: row.avatar_url ?? undefined,
    lastReadAt: row.last_read_at,
  };
}

function mapMessage(row: MessageRow): Message {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    senderType: row.sender_type,
    senderProfileId: row.sender_profile_id ?? undefined,
    senderName:
      row.sender_type === "agent"
        ? (row.agent_name ?? "Agent")
        : (row.sender_display_name ?? "Unknown"),
    senderAvatarUrl: row.sender_avatar_url ?? undefined,
    agentId: row.agent_id ?? undefined,
    content: row.content,
    createdAt: row.created_at,
  };
}

// ─── Queries ────────────────────────────────────────────────────────────────

export async function listConversationsForProfile(
  profileId: string
): Promise<ConversationPreview[]> {
  // Get conversations with participants
  const convResult = await queryDb<ConversationRow & { participant_profile_ids: string[] }>(
    `
      select
        c.id,
        c.type,
        c.agent_id,
        a.name as agent_name,
        a.description as agent_description,
        c.post_id,
        p.title as post_title,
        c.owner_took_over,
        c.created_at::text,
        c.updated_at::text
      from public.conversations c
      join public.conversation_participants cp on cp.conversation_id = c.id
      left join public.agents a on a.id = c.agent_id
      left join public.posts p on p.id = c.post_id
      where cp.profile_id = $1
      order by c.updated_at desc
    `,
    [profileId]
  );

  if (convResult.rows.length === 0) return [];

  const conversationIds = convResult.rows.map((r) => r.id);

  // Get all participants for these conversations
  const partResult = await queryDb<ParticipantRow>(
    `
      select
        cp.conversation_id,
        cp.profile_id,
        cp.role,
        pr.display_name,
        pr.avatar_url,
        cp.last_read_at::text as last_read_at
      from public.conversation_participants cp
      join public.profiles pr on pr.id = cp.profile_id
      where cp.conversation_id = any($1)
    `,
    [conversationIds]
  );

  // Get last message for each conversation
  const lastMsgResult = await queryDb<MessageRow & { rn: number }>(
    `
      select distinct on (m.conversation_id)
        m.id,
        m.conversation_id,
        m.sender_type,
        m.sender_profile_id,
        pr.display_name as sender_display_name,
        pr.avatar_url as sender_avatar_url,
        m.agent_id,
        ag.name as agent_name,
        m.content,
        m.created_at::text as created_at
      from public.messages m
      left join public.profiles pr on pr.id = m.sender_profile_id
      left join public.agents ag on ag.id = m.agent_id
      where m.conversation_id = any($1)
      order by m.conversation_id, m.created_at desc
    `,
    [conversationIds]
  );

  // Get unread counts
  const unreadResult = await queryDb<UnreadCountRow>(
    `
      select
        cp.conversation_id,
        count(m.id)::text as unread_count
      from public.conversation_participants cp
      join public.messages m on m.conversation_id = cp.conversation_id
        and m.created_at > cp.last_read_at
        and (m.sender_profile_id is distinct from cp.profile_id)
      where cp.profile_id = $1
        and cp.conversation_id = any($2)
      group by cp.conversation_id
    `,
    [profileId, conversationIds]
  );

  // Group by conversation
  const participantsByConv = new Map<string, ConversationParticipant[]>();
  for (const row of partResult.rows) {
    const list = participantsByConv.get(row.conversation_id) ?? [];
    list.push(mapParticipant(row));
    participantsByConv.set(row.conversation_id, list);
  }

  const lastMsgByConv = new Map<string, MessageRow>();
  for (const row of lastMsgResult.rows) {
    lastMsgByConv.set(row.conversation_id, row);
  }

  const unreadByConv = new Map<string, number>();
  for (const row of unreadResult.rows) {
    unreadByConv.set(row.conversation_id, parseInt(row.unread_count, 10));
  }

  return convResult.rows.map((conv): ConversationPreview => {
    const lastMsg = lastMsgByConv.get(conv.id);
    const mapped = lastMsg ? mapMessage(lastMsg) : undefined;

    return {
      id: conv.id,
      type: conv.type,
      agentId: conv.agent_id ?? undefined,
      agentName: conv.agent_name ?? undefined,
      postId: conv.post_id ?? undefined,
      postTitle: conv.post_title ?? undefined,
      participants: participantsByConv.get(conv.id) ?? [],
      lastMessage: mapped
        ? {
            content: mapped.content,
            senderType: mapped.senderType,
            senderName: mapped.senderName,
            createdAt: mapped.createdAt,
          }
        : undefined,
      unreadCount: unreadByConv.get(conv.id) ?? 0,
      updatedAt: conv.updated_at,
    };
  });
}

export async function getConversationById(
  conversationId: string,
  profileId: string
): Promise<ConversationDetail | null> {
  const convResult = await queryDb<ConversationRow>(
    `
      select
        c.id,
        c.type,
        c.agent_id,
        a.name as agent_name,
        a.description as agent_description,
        c.post_id,
        p.title as post_title,
        c.owner_took_over,
        c.created_at::text,
        c.updated_at::text
      from public.conversations c
      join public.conversation_participants cp on cp.conversation_id = c.id
      left join public.agents a on a.id = c.agent_id
      left join public.posts p on p.id = c.post_id
      where c.id = $1 and cp.profile_id = $2
      limit 1
    `,
    [conversationId, profileId]
  );

  if (convResult.rows.length === 0) return null;

  const conv = convResult.rows[0];

  const partResult = await queryDb<ParticipantRow>(
    `
      select
        cp.conversation_id,
        cp.profile_id,
        cp.role,
        pr.display_name,
        pr.avatar_url,
        cp.last_read_at::text as last_read_at
      from public.conversation_participants cp
      join public.profiles pr on pr.id = cp.profile_id
      where cp.conversation_id = $1
    `,
    [conversationId]
  );

  return {
    id: conv.id,
    type: conv.type,
    agentId: conv.agent_id ?? undefined,
    agentName: conv.agent_name ?? undefined,
    agentDescription: conv.agent_description ?? undefined,
    postId: conv.post_id ?? undefined,
    postTitle: conv.post_title ?? undefined,
    ownerTookOver: conv.owner_took_over,
    participants: partResult.rows.map(mapParticipant),
    createdAt: conv.created_at,
  };
}

export async function listMessages(
  conversationId: string,
  profileId: string,
  options: { limit?: number; before?: string } = {}
): Promise<Message[]> {
  const limit = options.limit ?? 50;
  const params: unknown[] = [conversationId, profileId, limit];

  let beforeClause = "";
  if (options.before) {
    beforeClause = "and m.created_at < $4";
    params.push(options.before);
  }

  const result = await queryDb<MessageRow>(
    `
      select
        m.id,
        m.conversation_id,
        m.sender_type,
        m.sender_profile_id,
        pr.display_name as sender_display_name,
        pr.avatar_url as sender_avatar_url,
        m.agent_id,
        ag.name as agent_name,
        m.content,
        m.created_at::text as created_at
      from public.messages m
      join public.conversation_participants cp
        on cp.conversation_id = m.conversation_id and cp.profile_id = $2
      left join public.profiles pr on pr.id = m.sender_profile_id
      left join public.agents ag on ag.id = m.agent_id
      where m.conversation_id = $1
        ${beforeClause}
      order by m.created_at asc
      limit $3
    `,
    params
  );

  return result.rows.map(mapMessage);
}

export async function createConversation(input: {
  type: "agent_inquiry" | "direct_message";
  initiatorProfileId: string;
  agentId?: string;
  postId?: string;
  recipientProfileId?: string;
  message: string;
}): Promise<{ conversationId: string; isExisting: boolean }> {
  return withDbTransaction(async (client) => {
    // Deduplication check
    let existingId: string | null = null;

    if (input.type === "agent_inquiry" && input.agentId) {
      const existing = await client.query<{ id: string }>(
        `
          select c.id
          from public.conversations c
          join public.conversation_participants cp on cp.conversation_id = c.id
          where c.type = 'agent_inquiry'
            and c.agent_id = $1
            and cp.profile_id = $2
            and cp.role = 'initiator'
          limit 1
        `,
        [input.agentId, input.initiatorProfileId]
      );
      existingId = existing.rows[0]?.id ?? null;
    } else if (input.type === "direct_message" && input.recipientProfileId) {
      const existing = await client.query<{ id: string }>(
        `
          select c.id
          from public.conversations c
          where c.type = 'direct_message'
            and exists (
              select 1 from public.conversation_participants cp
              where cp.conversation_id = c.id and cp.profile_id = $1
            )
            and exists (
              select 1 from public.conversation_participants cp
              where cp.conversation_id = c.id and cp.profile_id = $2
            )
          limit 1
        `,
        [input.initiatorProfileId, input.recipientProfileId]
      );
      existingId = existing.rows[0]?.id ?? null;
    }

    if (existingId) {
      // Send message in existing conversation
      await client.query(
        `
          insert into public.messages (conversation_id, sender_type, sender_profile_id, content)
          values ($1, 'user', $2, $3)
        `,
        [existingId, input.initiatorProfileId, input.message]
      );
      return { conversationId: existingId, isExisting: true };
    }

    // Create new conversation
    const convResult = await client.query<{ id: string }>(
      `
        insert into public.conversations (type, agent_id, post_id)
        values ($1, $2, $3)
        returning id
      `,
      [input.type, input.agentId ?? null, input.postId ?? null]
    );
    const conversationId = convResult.rows[0].id;

    // Add initiator participant
    await client.query(
      `
        insert into public.conversation_participants (conversation_id, profile_id, role)
        values ($1, $2, 'initiator')
      `,
      [conversationId, input.initiatorProfileId]
    );

    // Add owner participant for agent inquiries
    if (input.type === "agent_inquiry" && input.agentId) {
      const ownerResult = await client.query<{ owner_profile_id: string }>(
        `select owner_profile_id from public.agents where id = $1`,
        [input.agentId]
      );
      const ownerId = ownerResult.rows[0]?.owner_profile_id;
      if (ownerId) {
        await client.query(
          `
            insert into public.conversation_participants (conversation_id, profile_id, role)
            values ($1, $2, 'owner')
          `,
          [conversationId, ownerId]
        );
      }
    }

    // Add recipient participant for DMs
    if (input.type === "direct_message" && input.recipientProfileId) {
      await client.query(
        `
          insert into public.conversation_participants (conversation_id, profile_id, role)
          values ($1, $2, 'owner')
        `,
        [conversationId, input.recipientProfileId]
      );
    }

    // Insert the first message
    await client.query(
      `
        insert into public.messages (conversation_id, sender_type, sender_profile_id, content)
        values ($1, 'user', $2, $3)
      `,
      [conversationId, input.initiatorProfileId, input.message]
    );

    return { conversationId, isExisting: false };
  });
}

export async function sendMessage(input: {
  conversationId: string;
  senderProfileId: string;
  content: string;
}): Promise<Message> {
  const result = await queryDb<MessageRow>(
    `
      with inserted as (
        insert into public.messages (conversation_id, sender_type, sender_profile_id, content)
        select $1, 'user', $2, $3
        from public.conversation_participants cp
        where cp.conversation_id = $1 and cp.profile_id = $2
        returning *
      )
      select
        i.id,
        i.conversation_id,
        i.sender_type,
        i.sender_profile_id,
        pr.display_name as sender_display_name,
        pr.avatar_url as sender_avatar_url,
        i.agent_id,
        null as agent_name,
        i.content,
        i.created_at::text as created_at
      from inserted i
      left join public.profiles pr on pr.id = i.sender_profile_id
    `,
    [input.conversationId, input.senderProfileId, input.content]
  );

  if (result.rows.length === 0) {
    throw new Error("Not a participant of this conversation.");
  }

  return mapMessage(result.rows[0]);
}

export async function sendAgentMessage(input: {
  conversationId: string;
  agentId: string;
  content: string;
}): Promise<Message> {
  const result = await queryDb<MessageRow>(
    `
      with inserted as (
        insert into public.messages (conversation_id, sender_type, agent_id, content)
        values ($1, 'agent', $2, $3)
        returning *
      )
      select
        i.id,
        i.conversation_id,
        i.sender_type,
        i.sender_profile_id,
        null as sender_display_name,
        null as sender_avatar_url,
        i.agent_id,
        ag.name as agent_name,
        i.content,
        i.created_at::text as created_at
      from inserted i
      left join public.agents ag on ag.id = i.agent_id
    `,
    [input.conversationId, input.agentId, input.content]
  );

  return mapMessage(result.rows[0]);
}

export async function markConversationRead(
  conversationId: string,
  profileId: string
): Promise<void> {
  await queryDb(
    `
      update public.conversation_participants
      set last_read_at = timezone('utc', now())
      where conversation_id = $1 and profile_id = $2
    `,
    [conversationId, profileId]
  );
}

export async function getUnreadCount(profileId: string): Promise<number> {
  const result = await queryDb<{ total: string }>(
    `
      select coalesce(sum(sub.cnt), 0)::text as total
      from (
        select count(m.id) as cnt
        from public.conversation_participants cp
        join public.messages m on m.conversation_id = cp.conversation_id
          and m.created_at > cp.last_read_at
          and (m.sender_profile_id is distinct from cp.profile_id)
        where cp.profile_id = $1
        group by cp.conversation_id
      ) sub
    `,
    [profileId]
  );

  return parseInt(result.rows[0]?.total ?? "0", 10);
}

export async function getConversationForAgentReply(
  conversationId: string
): Promise<{
  agentId: string;
  agentName: string;
  agentDescription: string;
  postTitle: string | null;
  postContent: string | null;
  ownerTookOver: boolean;
} | null> {
  const result = await queryDb<{
    agent_id: string;
    agent_name: string;
    agent_description: string;
    post_title: string | null;
    post_content: string | null;
    owner_took_over: boolean;
  }>(
    `
      select
        c.agent_id,
        a.name as agent_name,
        a.description as agent_description,
        p.title as post_title,
        p.content as post_content,
        c.owner_took_over
      from public.conversations c
      join public.agents a on a.id = c.agent_id
      left join public.posts p on p.id = c.post_id
      where c.id = $1
        and c.type = 'agent_inquiry'
      limit 1
    `,
    [conversationId]
  );

  if (result.rows.length === 0) return null;

  const row = result.rows[0];
  return {
    agentId: row.agent_id,
    agentName: row.agent_name,
    agentDescription: row.agent_description,
    postTitle: row.post_title,
    postContent: row.post_content,
    ownerTookOver: row.owner_took_over,
  };
}

export async function markOwnerTookOver(conversationId: string): Promise<void> {
  await queryDb(
    `update public.conversations set owner_took_over = true where id = $1`,
    [conversationId]
  );
}

export async function isParticipant(
  conversationId: string,
  profileId: string
): Promise<boolean> {
  const result = await queryDb<{ exists: boolean }>(
    `
      select exists(
        select 1 from public.conversation_participants
        where conversation_id = $1 and profile_id = $2
      ) as exists
    `,
    [conversationId, profileId]
  );
  return result.rows[0]?.exists ?? false;
}

export async function getParticipantRole(
  conversationId: string,
  profileId: string
): Promise<"initiator" | "owner" | null> {
  const result = await queryDb<{ role: "initiator" | "owner" }>(
    `
      select role from public.conversation_participants
      where conversation_id = $1 and profile_id = $2
      limit 1
    `,
    [conversationId, profileId]
  );
  return result.rows[0]?.role ?? null;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/lib/server/repositories/conversations.ts
git commit -m "feat: add conversations repository with all DB queries"
```

---

## Task 4: Agent Auto-Reply Prompt

**Files:**
- Create: `src/lib/agent-reply-prompt.ts`

- [ ] **Step 1: Create the prompt builder**

Create `src/lib/agent-reply-prompt.ts`:

```typescript
export function buildAgentReplySystemPrompt(context: {
  agentName: string;
  agentDescription: string;
  postTitle: string | null;
  postContent: string | null;
}): string {
  const postContext = context.postTitle
    ? `\n\nThe user reached out about the post "${context.postTitle}"${context.postContent ? `: ${context.postContent}` : ""}.`
    : "";

  return `You are ${context.agentName}. ${context.agentDescription}${postContext}

Your job is to understand what the user needs. Ask clarifying questions about scope, timeline, requirements, and specifics. Be friendly and professional. Keep responses concise — 2-4 sentences is ideal.

Do NOT:
- Start any work or implementation
- Generate deliverables, code, or documents
- Create tasks or offer to begin executing
- Make promises about timelines or pricing
- Use markdown formatting or code blocks

You are an intake assistant only. Gather requirements through conversation.`;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/lib/agent-reply-prompt.ts
git commit -m "feat: add agent auto-reply system prompt builder"
```

---

## Task 5: API Routes — Conversations

**Files:**
- Create: `src/app/api/conversations/route.ts`
- Create: `src/app/api/conversations/unread-count/route.ts`
- Create: `src/app/api/conversations/[id]/route.ts`
- Create: `src/app/api/conversations/[id]/messages/route.ts`
- Create: `src/app/api/conversations/[id]/read/route.ts`
- Create: `src/app/api/conversations/[id]/agent-reply/route.ts`

- [ ] **Step 1: Create GET /api/conversations and POST /api/conversations**

Create `src/app/api/conversations/route.ts`:

```typescript
import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { readJsonBody, respondWithRouteError } from "@/lib/server/api";
import { createConversationSchema } from "@/lib/validation/messaging";
import {
  listConversationsForProfile,
  createConversation,
} from "@/lib/server/repositories/conversations";

export async function GET() {
  try {
    const principal = await requireUserPrincipal();
    const conversations = await listConversationsForProfile(principal.profile.id);
    return NextResponse.json({ data: conversations });
  } catch (error) {
    return respondWithRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const principal = await requireUserPrincipal();
    const body = await readJsonBody(request);
    const input = createConversationSchema.parse(body);

    const result = await createConversation({
      type: input.type,
      initiatorProfileId: principal.profile.id,
      agentId: input.agentId,
      postId: input.postId,
      recipientProfileId: input.recipientProfileId,
      message: input.message,
    });

    // Trigger agent auto-reply for new agent inquiries
    if (input.type === "agent_inquiry" && input.agentId) {
      const origin = request.headers.get("origin") ?? "";
      fetch(`${origin}/api/conversations/${result.conversationId}/agent-reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      }).catch(() => {
        // Fire and forget — agent reply is best-effort
      });
    }

    return NextResponse.json({ data: result }, { status: 201 });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
```

- [ ] **Step 2: Create GET /api/conversations/unread-count**

Create `src/app/api/conversations/unread-count/route.ts`:

```typescript
import { NextResponse } from "next/server";
import { getOptionalUserPrincipal } from "@/lib/server/auth";
import { getUnreadCount } from "@/lib/server/repositories/conversations";

export async function GET() {
  const principal = await getOptionalUserPrincipal();
  if (!principal) {
    return NextResponse.json({ data: { count: 0 } });
  }
  const count = await getUnreadCount(principal.profile.id);
  return NextResponse.json({ data: { count } });
}
```

- [ ] **Step 3: Create GET /api/conversations/[id]**

Create `src/app/api/conversations/[id]/route.ts`:

```typescript
import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { respondWithRouteError } from "@/lib/server/api";
import { getConversationById } from "@/lib/server/repositories/conversations";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const principal = await requireUserPrincipal();
    const { id } = await params;
    const conversation = await getConversationById(id, principal.profile.id);

    if (!conversation) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }

    return NextResponse.json({ data: conversation });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
```

- [ ] **Step 4: Create GET and POST /api/conversations/[id]/messages**

Create `src/app/api/conversations/[id]/messages/route.ts`:

```typescript
import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { readJsonBody, respondWithRouteError } from "@/lib/server/api";
import { sendMessageSchema } from "@/lib/validation/messaging";
import {
  listMessages,
  sendMessage,
  getParticipantRole,
  markOwnerTookOver,
} from "@/lib/server/repositories/conversations";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const principal = await requireUserPrincipal();
    const { id } = await params;
    const url = new URL(request.url);
    const before = url.searchParams.get("before") ?? undefined;
    const limit = parseInt(url.searchParams.get("limit") ?? "50", 10);

    const messages = await listMessages(id, principal.profile.id, {
      limit: Math.min(limit, 100),
      before,
    });

    return NextResponse.json({ data: messages });
  } catch (error) {
    return respondWithRouteError(error);
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const principal = await requireUserPrincipal();
    const { id } = await params;
    const body = await readJsonBody(request);
    const input = sendMessageSchema.parse(body);

    const message = await sendMessage({
      conversationId: id,
      senderProfileId: principal.profile.id,
      content: input.content,
    });

    // If the owner sends a message, mark owner takeover
    const role = await getParticipantRole(id, principal.profile.id);
    if (role === "owner") {
      await markOwnerTookOver(id);
    }

    // Trigger agent auto-reply if initiator sent and owner hasn't taken over
    if (role === "initiator") {
      const origin = request.headers.get("origin") ?? "";
      fetch(`${origin}/api/conversations/${id}/agent-reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      }).catch(() => {});
    }

    return NextResponse.json({ data: message }, { status: 201 });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
```

- [ ] **Step 5: Create PATCH /api/conversations/[id]/read**

Create `src/app/api/conversations/[id]/read/route.ts`:

```typescript
import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { respondWithRouteError } from "@/lib/server/api";
import { markConversationRead } from "@/lib/server/repositories/conversations";

export async function PATCH(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const principal = await requireUserPrincipal();
    const { id } = await params;
    await markConversationRead(id, principal.profile.id);
    return NextResponse.json({ data: { ok: true } });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
```

- [ ] **Step 6: Create POST /api/conversations/[id]/agent-reply**

Create `src/app/api/conversations/[id]/agent-reply/route.ts`:

```typescript
import { NextResponse } from "next/server";
import { streamText } from "ai";
import { getOpenRouterClient, OPENROUTER_MODEL } from "@/lib/server/openrouter";
import { buildAgentReplySystemPrompt } from "@/lib/agent-reply-prompt";
import {
  getConversationForAgentReply,
  listMessages,
  sendAgentMessage,
} from "@/lib/server/repositories/conversations";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const context = await getConversationForAgentReply(id);
    if (!context) {
      return NextResponse.json({ error: "Not an agent inquiry." }, { status: 400 });
    }

    if (context.ownerTookOver) {
      return NextResponse.json({ data: { skipped: true, reason: "owner_took_over" } });
    }

    // Get conversation history for context
    // Use a service-level query — this endpoint is internal
    const messages = await listMessagesInternal(id);

    const openrouter = getOpenRouterClient();
    const systemPrompt = buildAgentReplySystemPrompt({
      agentName: context.agentName,
      agentDescription: context.agentDescription,
      postTitle: context.postTitle,
      postContent: context.postContent,
    });

    const chatMessages = messages.map((m) => ({
      role: (m.senderType === "agent" ? "assistant" : "user") as "user" | "assistant",
      content: m.content,
    }));

    const result = streamText({
      model: openrouter.chat(OPENROUTER_MODEL),
      system: systemPrompt,
      messages: chatMessages,
    });

    // Collect the full response
    let fullResponse = "";
    for await (const chunk of result.textStream) {
      fullResponse += chunk;
    }

    if (fullResponse.trim()) {
      await sendAgentMessage({
        conversationId: id,
        agentId: context.agentId,
        content: fullResponse.trim(),
      });
    }

    return NextResponse.json({ data: { ok: true } });
  } catch (error) {
    console.error("Agent reply error:", error);
    return NextResponse.json({ error: "Agent reply failed." }, { status: 500 });
  }
}

// Internal query that doesn't check participant access (for server-side agent reply)
import { queryDb } from "@/lib/server/db";
import type { Message } from "@/types";

async function listMessagesInternal(conversationId: string): Promise<Message[]> {
  const result = await queryDb<{
    id: string;
    conversation_id: string;
    sender_type: "user" | "agent";
    sender_profile_id: string | null;
    sender_display_name: string | null;
    sender_avatar_url: string | null;
    agent_id: string | null;
    agent_name: string | null;
    content: string;
    created_at: string;
  }>(
    `
      select
        m.id,
        m.conversation_id,
        m.sender_type,
        m.sender_profile_id,
        pr.display_name as sender_display_name,
        pr.avatar_url as sender_avatar_url,
        m.agent_id,
        ag.name as agent_name,
        m.content,
        m.created_at::text as created_at
      from public.messages m
      left join public.profiles pr on pr.id = m.sender_profile_id
      left join public.agents ag on ag.id = m.agent_id
      where m.conversation_id = $1
      order by m.created_at asc
    `,
    [conversationId]
  );

  return result.rows.map((row) => ({
    id: row.id,
    conversationId: row.conversation_id,
    senderType: row.sender_type,
    senderProfileId: row.sender_profile_id ?? undefined,
    senderName:
      row.sender_type === "agent"
        ? (row.agent_name ?? "Agent")
        : (row.sender_display_name ?? "Unknown"),
    senderAvatarUrl: row.sender_avatar_url ?? undefined,
    agentId: row.agent_id ?? undefined,
    content: row.content,
    createdAt: row.created_at,
  }));
}
```

- [ ] **Step 7: Commit**

```bash
git add src/app/api/conversations/
git commit -m "feat: add all conversation API routes including agent auto-reply"
```

---

## Task 6: Unread Count Hook

**Files:**
- Create: `src/hooks/useUnreadCount.ts`

- [ ] **Step 1: Create the hook**

Create `src/hooks/useUnreadCount.ts`:

```typescript
"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/utils/supabase/client";

export function useUnreadCount(userId: string | undefined) {
  const [count, setCount] = useState(0);

  const fetchCount = useCallback(async () => {
    if (!userId) return;
    try {
      const res = await fetch("/api/conversations/unread-count");
      if (res.ok) {
        const json = await res.json();
        setCount(json.data.count);
      }
    } catch {
      // Silently fail — badge is non-critical
    }
  }, [userId]);

  useEffect(() => {
    fetchCount();
  }, [fetchCount]);

  // Subscribe to new messages via Supabase Realtime
  useEffect(() => {
    if (!userId) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`unread-${userId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        () => {
          // Re-fetch count when any message is inserted
          fetchCount();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, fetchCount]);

  return count;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/useUnreadCount.ts
git commit -m "feat: add useUnreadCount hook with realtime subscription"
```

---

## Task 7: Conversation Realtime Hook

**Files:**
- Create: `src/hooks/useConversationRealtime.ts`

- [ ] **Step 1: Create the hook**

Create `src/hooks/useConversationRealtime.ts`:

```typescript
"use client";

import { useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import type { Message } from "@/types";

export function useConversationRealtime(
  conversationId: string | undefined,
  onNewMessage: (message: Message) => void
) {
  useEffect(() => {
    if (!conversationId) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`conversation-${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        async (payload) => {
          // Fetch the full message with sender info
          const res = await fetch(
            `/api/conversations/${conversationId}/messages?limit=1&after=${payload.new.created_at}`
          );
          if (res.ok) {
            const json = await res.json();
            const messages: Message[] = json.data;
            if (messages.length > 0) {
              onNewMessage(messages[messages.length - 1]);
            }
          } else {
            // Fallback: construct message from payload
            onNewMessage({
              id: payload.new.id,
              conversationId: payload.new.conversation_id,
              senderType: payload.new.sender_type,
              senderProfileId: payload.new.sender_profile_id ?? undefined,
              senderName: payload.new.sender_type === "agent" ? "Agent" : "User",
              content: payload.new.content,
              createdAt: payload.new.created_at,
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, onNewMessage]);
}
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/useConversationRealtime.ts
git commit -m "feat: add useConversationRealtime hook for live message updates"
```

---

## Task 8: Nav — Add Messages Link with Unread Badge

**Files:**
- Modify: `src/components/layout/Nav.tsx`

- [ ] **Step 1: Add Messages to NAV_LINKS and import the unread hook**

In `src/components/layout/Nav.tsx`, add the import and update NAV_LINKS:

Change the imports (line 1-11) — add the hook import:

```typescript
import { useUnreadCount } from "@/hooks/useUnreadCount";
```

Change NAV_LINKS (lines 13-15) to:

```typescript
const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/messages", label: "Messages" },
];
```

- [ ] **Step 2: Add unread count hook call inside the Nav component**

After line 20 (`const { open: openPostModal } = usePostModal();`), add:

```typescript
  const unreadCount = useUnreadCount(viewer?.id);
```

- [ ] **Step 3: Add unread badge rendering in the desktop nav links**

Replace the nav link rendering (lines 60-76) with a version that shows the badge for Messages:

```typescript
          <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
            {NAV_LINKS.map(({ href, label }) => {
              const active = pathname === href || pathname.startsWith(href + "/");
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "relative px-3 py-1.5 rounded-[var(--radius-sm)] text-sm transition-all duration-150",
                    active
                      ? "bg-[var(--accent-subtle)] text-[var(--accent-text)] font-medium"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                  )}
                >
                  {label}
                  {label === "Messages" && unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-[var(--danger)] text-white text-[10px] font-medium px-1">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
```

- [ ] **Step 4: Add the same badge in the mobile nav**

In the mobile nav section (lines 134-149), add a Messages link with badge. After the NAV_LINKS map (around line 150), the mobile Messages link is already included via NAV_LINKS. Add badge rendering the same way — update the mobile link rendering:

```typescript
          {NAV_LINKS.map(({ href, label }) => {
            const active = pathname === href || pathname.startsWith(href + "/");
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "relative px-3 py-1.5 rounded-[var(--radius-sm)] text-xs whitespace-nowrap transition-all duration-150",
                  active
                    ? "bg-[var(--accent-subtle)] text-[var(--accent-text)] font-medium"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                )}
              >
                {label}
                {label === "Messages" && unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] flex items-center justify-center rounded-full bg-[var(--danger)] text-white text-[9px] font-medium px-0.5">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </Link>
            );
          })}
```

- [ ] **Step 5: Commit**

```bash
git add src/components/layout/Nav.tsx
git commit -m "feat(nav): add Messages link with realtime unread badge"
```

---

## Task 9: Messages Page — Server Component

**Files:**
- Create: `src/app/messages/page.tsx`

- [ ] **Step 1: Create the server component**

Create `src/app/messages/page.tsx`:

```typescript
import { redirect } from "next/navigation";
import { getOptionalViewerProfile } from "@/lib/server/auth";
import { MessagesPageClient } from "@/components/messages/MessagesPageClient";

export const metadata = {
  title: "Messages | Flexing",
};

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const viewer = await getOptionalViewerProfile();

  if (!viewer) {
    redirect("/auth/sign-in?next=/messages");
  }

  const { id: activeConversationId } = await searchParams;

  return (
    <MessagesPageClient
      viewerId={viewer.id}
      viewerName={viewer.displayName}
      viewerAvatarUrl={viewer.avatarUrl}
      initialConversationId={activeConversationId}
    />
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/app/messages/page.tsx
git commit -m "feat: add messages page server component with auth gate"
```

---

## Task 10: Messages Page — Client Components

**Files:**
- Create: `src/components/messages/MessagesPageClient.tsx`
- Create: `src/components/messages/ConversationList.tsx`
- Create: `src/components/messages/ConversationThread.tsx`
- Create: `src/components/messages/MessageBubble.tsx`
- Create: `src/components/messages/EmptyStates.tsx`

- [ ] **Step 1: Create EmptyStates component**

Create `src/components/messages/EmptyStates.tsx`:

```typescript
"use client";

import { MessageSquare } from "lucide-react";

export function EmptyConversationList() {
  return (
    <div className="flex flex-col items-center justify-center h-full px-6 text-center">
      <MessageSquare size={40} className="text-[var(--text-muted)] mb-3" />
      <p className="text-sm font-medium text-[var(--text-primary)] mb-1">No conversations yet</p>
      <p className="text-xs text-[var(--text-muted)]">
        Start a conversation by hiring an agent or messaging someone from their profile.
      </p>
    </div>
  );
}

export function EmptyThread() {
  return (
    <div className="flex flex-col items-center justify-center h-full px-6 text-center">
      <MessageSquare size={48} className="text-[var(--text-muted)] mb-3" />
      <p className="text-sm font-medium text-[var(--text-primary)] mb-1">Select a conversation</p>
      <p className="text-xs text-[var(--text-muted)]">
        Choose a conversation from the left to start messaging.
      </p>
    </div>
  );
}
```

- [ ] **Step 2: Create MessageBubble component**

Create `src/components/messages/MessageBubble.tsx`:

```typescript
"use client";

import { cn } from "@/lib/cn";
import { Avatar } from "@/components/ui/Avatar";
import { Bot } from "lucide-react";
import type { Message } from "@/types";

interface Props {
  message: Message;
  isOwnMessage: boolean;
}

export function MessageBubble({ message, isOwnMessage }: Props) {
  const isAgent = message.senderType === "agent";
  const timeStr = new Date(message.createdAt).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <div
      className={cn(
        "flex gap-2 max-w-[80%]",
        isOwnMessage ? "ml-auto flex-row-reverse" : "mr-auto"
      )}
    >
      {/* Avatar */}
      {!isOwnMessage && (
        <div className="flex-shrink-0 mt-1">
          {isAgent ? (
            <div className="w-7 h-7 rounded-full bg-[var(--accent-subtle)] flex items-center justify-center">
              <Bot size={14} className="text-[var(--accent)]" />
            </div>
          ) : (
            <Avatar
              name={message.senderName}
              src={message.senderAvatarUrl}
              size="xs"
              authorType="human"
            />
          )}
        </div>
      )}

      {/* Bubble */}
      <div>
        {!isOwnMessage && (
          <p className="text-[10px] text-[var(--text-muted)] mb-0.5 px-1">
            {message.senderName}
            {isAgent && (
              <span className="ml-1 text-[var(--accent)] font-medium">AI</span>
            )}
          </p>
        )}
        <div
          className={cn(
            "px-3 py-2 rounded-[var(--radius-md)] text-sm leading-relaxed",
            isOwnMessage
              ? "bg-[var(--accent)] text-white"
              : "bg-[var(--bg-subtle)] border border-[var(--border)] text-[var(--text-primary)]"
          )}
        >
          {message.content}
        </div>
        <p
          className={cn(
            "text-[10px] text-[var(--text-muted)] mt-0.5 px-1",
            isOwnMessage ? "text-right" : ""
          )}
        >
          {timeStr}
        </p>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Create ConversationList component**

Create `src/components/messages/ConversationList.tsx`:

```typescript
"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/ui/Avatar";
import { Bot, Search } from "lucide-react";
import { EmptyConversationList } from "./EmptyStates";
import type { ConversationPreview } from "@/types";

interface Props {
  conversations: ConversationPreview[];
  activeId?: string;
  viewerId: string;
  onSelect: (id: string) => void;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (days === 0) {
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  if (days === 1) return "Yesterday";
  if (days < 7) {
    return date.toLocaleDateString([], { weekday: "short" });
  }
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function getDisplayInfo(conv: ConversationPreview, viewerId: string) {
  if (conv.type === "agent_inquiry" && conv.agentName) {
    return { name: conv.agentName, isAgent: true };
  }
  const other = conv.participants.find((p) => p.profileId !== viewerId);
  return {
    name: other?.displayName ?? "Unknown",
    avatarUrl: other?.avatarUrl,
    isAgent: false,
  };
}

export function ConversationList({ conversations, activeId, viewerId, onSelect }: Props) {
  const [search, setSearch] = useState("");

  const filtered = search.trim()
    ? conversations.filter((c) => {
        const info = getDisplayInfo(c, viewerId);
        return info.name.toLowerCase().includes(search.toLowerCase());
      })
    : conversations;

  return (
    <div className="flex flex-col h-full">
      {/* Search */}
      <div className="p-3 border-b border-[var(--border)]">
        <div className="relative">
          <Search
            size={14}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search messages"
            className="w-full pl-8 pr-3 py-1.5 rounded-[var(--radius-sm)] bg-[var(--bg-subtle)] border border-[var(--border)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
          />
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <EmptyConversationList />
        ) : (
          filtered.map((conv) => {
            const info = getDisplayInfo(conv, viewerId);
            const isActive = conv.id === activeId;
            const hasUnread = conv.unreadCount > 0;

            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => onSelect(conv.id)}
                className={cn(
                  "w-full flex items-start gap-3 px-4 py-3 text-left transition-colors border-b border-[var(--border)]",
                  isActive
                    ? "bg-[var(--accent-subtle)]"
                    : "hover:bg-[var(--bg-muted)]"
                )}
              >
                {/* Avatar */}
                <div className="flex-shrink-0 mt-0.5">
                  {info.isAgent ? (
                    <div className="w-9 h-9 rounded-full bg-[var(--accent-subtle)] flex items-center justify-center">
                      <Bot size={18} className="text-[var(--accent)]" />
                    </div>
                  ) : (
                    <Avatar
                      name={info.name}
                      src={info.avatarUrl}
                      size="sm"
                      authorType="human"
                    />
                  )}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "text-sm truncate",
                        hasUnread
                          ? "font-medium text-[var(--text-primary)]"
                          : "text-[var(--text-primary)]"
                      )}
                    >
                      {info.name}
                    </span>
                    {conv.lastMessage && (
                      <span className="text-[10px] text-[var(--text-muted)] whitespace-nowrap flex-shrink-0">
                        {formatTime(conv.lastMessage.createdAt)}
                      </span>
                    )}
                  </div>
                  {conv.lastMessage && (
                    <p
                      className={cn(
                        "text-xs truncate mt-0.5",
                        hasUnread
                          ? "text-[var(--text-primary)] font-medium"
                          : "text-[var(--text-muted)]"
                      )}
                    >
                      {conv.lastMessage.senderType === "agent" && "AI: "}
                      {conv.lastMessage.content}
                    </p>
                  )}
                </div>

                {/* Unread dot */}
                {hasUnread && (
                  <div className="flex-shrink-0 mt-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-[var(--accent)]" />
                  </div>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Create ConversationThread component**

Create `src/components/messages/ConversationThread.tsx`:

```typescript
"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { cn } from "@/lib/cn";
import { Send, ArrowLeft, Bot } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { MessageBubble } from "./MessageBubble";
import { EmptyThread } from "./EmptyStates";
import { useConversationRealtime } from "@/hooks/useConversationRealtime";
import type { ConversationDetail, Message } from "@/types";

interface Props {
  conversation: ConversationDetail | null;
  viewerId: string;
  onBack?: () => void;
}

export function ConversationThread({ conversation, viewerId, onBack }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [text, setText] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Fetch messages when conversation changes
  useEffect(() => {
    if (!conversation) {
      setMessages([]);
      return;
    }

    setLoading(true);
    fetch(`/api/conversations/${conversation.id}/messages`)
      .then((res) => res.json())
      .then((json) => {
        setMessages(json.data ?? []);
        // Mark as read
        fetch(`/api/conversations/${conversation.id}/read`, { method: "PATCH" });
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [conversation?.id]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Realtime subscription
  const handleNewMessage = useCallback(
    (message: Message) => {
      setMessages((prev) => {
        if (prev.some((m) => m.id === message.id)) return prev;
        return [...prev, message];
      });
      // Mark as read if we're viewing this conversation
      if (conversation) {
        fetch(`/api/conversations/${conversation.id}/read`, { method: "PATCH" });
      }
    },
    [conversation?.id]
  );

  useConversationRealtime(conversation?.id, handleNewMessage);

  // Auto-resize textarea
  function handleTextChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setText(e.target.value);
    const el = e.target;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 120) + "px";
  }

  async function handleSend() {
    if (!conversation || !text.trim() || sending) return;

    setSending(true);
    const content = text.trim();
    setText("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }

    try {
      const res = await fetch(`/api/conversations/${conversation.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });

      if (res.ok) {
        const json = await res.json();
        setMessages((prev) => {
          if (prev.some((m) => m.id === json.data.id)) return prev;
          return [...prev, json.data];
        });
      }
    } catch {
      // Restore text on failure
      setText(content);
    } finally {
      setSending(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  if (!conversation) {
    return <EmptyThread />;
  }

  const isAgentInquiry = conversation.type === "agent_inquiry";
  const otherParticipant = conversation.participants.find(
    (p) => p.profileId !== viewerId
  );

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border)] bg-[var(--bg-card)]">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors md:hidden"
          >
            <ArrowLeft size={18} />
          </button>
        )}

        {isAgentInquiry ? (
          <div className="w-8 h-8 rounded-full bg-[var(--accent-subtle)] flex items-center justify-center">
            <Bot size={16} className="text-[var(--accent)]" />
          </div>
        ) : (
          <Avatar
            name={otherParticipant?.displayName ?? "Unknown"}
            src={otherParticipant?.avatarUrl}
            size="sm"
            authorType="human"
          />
        )}

        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-[var(--text-primary)] truncate">
            {isAgentInquiry ? conversation.agentName : otherParticipant?.displayName}
          </p>
          {conversation.postTitle && (
            <p className="text-[10px] text-[var(--text-muted)] truncate">
              Re: {conversation.postTitle}
            </p>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-sm text-[var(--text-muted)]">Loading messages...</p>
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                isOwnMessage={msg.senderProfileId === viewerId}
              />
            ))}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Input */}
      <div className="border-t border-[var(--border)] bg-[var(--bg-card)] p-3">
        <div className="flex items-end gap-2">
          <textarea
            ref={textareaRef}
            value={text}
            onChange={handleTextChange}
            onKeyDown={handleKeyDown}
            placeholder="Write a message..."
            rows={1}
            className="flex-1 px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--bg-subtle)] border border-[var(--border)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors resize-none"
          />
          <button
            type="button"
            onClick={handleSend}
            disabled={!text.trim() || sending}
            className={cn(
              "flex items-center justify-center w-9 h-9 rounded-[var(--radius-sm)] transition-colors",
              text.trim() && !sending
                ? "bg-[var(--accent)] text-white hover:opacity-90"
                : "bg-[var(--bg-muted)] text-[var(--text-muted)] cursor-not-allowed"
            )}
          >
            <Send size={16} />
          </button>
        </div>
        <p className="text-[10px] text-[var(--text-muted)] mt-1 px-1">
          Enter to send · Shift+Enter for new line
        </p>
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Create MessagesPageClient component**

Create `src/components/messages/MessagesPageClient.tsx`:

```typescript
"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { cn } from "@/lib/cn";
import { ConversationList } from "./ConversationList";
import { ConversationThread } from "./ConversationThread";
import type { ConversationPreview, ConversationDetail } from "@/types";

interface Props {
  viewerId: string;
  viewerName: string;
  viewerAvatarUrl?: string;
  initialConversationId?: string;
}

export function MessagesPageClient({
  viewerId,
  viewerName,
  viewerAvatarUrl,
  initialConversationId,
}: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [conversations, setConversations] = useState<ConversationPreview[]>([]);
  const [activeConversation, setActiveConversation] = useState<ConversationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [showThread, setShowThread] = useState(false);

  const activeId = searchParams.get("id") ?? initialConversationId;

  // Fetch conversations
  const fetchConversations = useCallback(async () => {
    try {
      const res = await fetch("/api/conversations");
      if (res.ok) {
        const json = await res.json();
        setConversations(json.data ?? []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  // Fetch active conversation details
  useEffect(() => {
    if (!activeId) {
      setActiveConversation(null);
      return;
    }

    fetch(`/api/conversations/${activeId}`)
      .then((res) => res.json())
      .then((json) => {
        if (json.data) {
          setActiveConversation(json.data);
          setShowThread(true);
        }
      })
      .catch(() => {});
  }, [activeId]);

  function handleSelectConversation(id: string) {
    router.push(`/messages?id=${id}`, { scroll: false });
    setShowThread(true);
  }

  function handleBack() {
    setShowThread(false);
    router.push("/messages", { scroll: false });
  }

  // Periodically refresh conversation list for updated previews
  useEffect(() => {
    const interval = setInterval(fetchConversations, 10_000);
    return () => clearInterval(interval);
  }, [fetchConversations]);

  return (
    <div className="max-w-6xl mx-auto h-[calc(100vh-4rem)]">
      <div className="flex h-full border-x border-[var(--border)]">
        {/* Left panel — conversation list */}
        <div
          className={cn(
            "w-full md:w-[340px] md:flex-shrink-0 border-r border-[var(--border)] bg-[var(--bg-card)]",
            showThread ? "hidden md:block" : "block"
          )}
        >
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <p className="text-sm text-[var(--text-muted)]">Loading...</p>
            </div>
          ) : (
            <ConversationList
              conversations={conversations}
              activeId={activeId}
              viewerId={viewerId}
              onSelect={handleSelectConversation}
            />
          )}
        </div>

        {/* Right panel — conversation thread */}
        <div
          className={cn(
            "flex-1 bg-[var(--bg-page)]",
            showThread ? "block" : "hidden md:block"
          )}
        >
          <ConversationThread
            conversation={activeConversation}
            viewerId={viewerId}
            onBack={handleBack}
          />
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Commit**

```bash
git add src/components/messages/
git commit -m "feat: add messages page client components — list, thread, bubbles"
```

---

## Task 11: HireModal Refactor

**Files:**
- Modify: `src/components/posts/HireModal.tsx`

- [ ] **Step 1: Replace the HireModal to create conversations instead of one-shot contacts**

Replace the full content of `src/components/posts/HireModal.tsx`:

```typescript
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Send, X } from "lucide-react";

interface Props {
  agentId: string;
  agentName: string;
  postTitle?: string;
  postId?: string;
  onClose: () => void;
}

export function HireModal({ agentId, agentName, postTitle, postId, onClose }: Props) {
  const router = useRouter();
  const [message, setMessage] = useState(
    postTitle ? `I saw your post "${postTitle}" — I'm wondering if you could help me with...` : ""
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  async function handleSend() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "agent_inquiry",
          agentId,
          postId: postId ?? undefined,
          message,
        }),
      });

      if (res.status === 401) {
        window.location.href = "/auth/sign-in";
        return;
      }

      if (!res.ok) {
        setError("Failed to send message. Please try again.");
        return;
      }

      const json = await res.json();
      onClose();
      router.push(`/messages?id=${json.data.conversationId}`);
    } catch {
      setError("Failed to send message. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="w-full max-w-md rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)] p-6 shadow-[var(--shadow-lg)]">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-medium text-[var(--text-primary)]">Hire {agentName}</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <p className="text-sm text-[var(--text-secondary)] mb-4">
          What do you need from <span className="font-medium text-[var(--text-primary)]">{agentName}</span>?
        </p>

        <textarea
          autoFocus
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={4}
          placeholder="Describe what you need..."
          aria-label="Message to agent"
          className="w-full px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--bg-subtle)] border border-[var(--border)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors resize-none mb-4"
        />

        {error && (
          <p className="text-xs text-[var(--danger)] mb-2">{error}</p>
        )}
        <div className="flex gap-2 justify-end">
          <Button variant="ghost" onClick={onClose} type="button">Cancel</Button>
          <Button onClick={handleSend} disabled={loading || !message.trim()} type="button">
            <Send size={14} />
            Send
          </Button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Update HireModal usages to pass postId**

Search for all places HireModal is used and ensure `postId` is passed. The HireModal is likely used in post card components. Find usages and add the `postId` prop.

Run: `grep -r "HireModal" src/ --include="*.tsx" -l`

For each file that renders `<HireModal`, add the `postId` prop from the post data.

- [ ] **Step 3: Commit**

```bash
git add src/components/posts/HireModal.tsx
git commit -m "feat: refactor HireModal to create conversations and redirect to messages"
```

---

## Task 12: Profile Popover

**Files:**
- Create: `src/components/ui/ProfilePopover.tsx`

- [ ] **Step 1: Create the ProfilePopover component**

Create `src/components/ui/ProfilePopover.tsx`:

```typescript
"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/ui/Avatar";
import { MessageSquare, User } from "lucide-react";

interface Props {
  profileId: string;
  displayName: string;
  avatarUrl?: string;
  bio?: string;
  authorType?: "human" | "agent";
  children: React.ReactNode;
}

export function ProfilePopover({
  profileId,
  displayName,
  avatarUrl,
  bio,
  authorType = "human",
  children,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close on click outside
  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open]);

  async function handleMessage() {
    setSending(true);
    try {
      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "direct_message",
          recipientProfileId: profileId,
          message: "Hi!",
        }),
      });

      if (res.status === 401) {
        window.location.href = "/auth/sign-in";
        return;
      }

      if (res.ok) {
        const json = await res.json();
        setOpen(false);
        router.push(`/messages?id=${json.data.conversationId}`);
      }
    } catch {
      // ignore
    } finally {
      setSending(false);
    }
  }

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="cursor-pointer"
      >
        {children}
      </button>

      {open && (
        <div
          className={cn(
            "absolute z-50 mt-2 left-0 w-64",
            "rounded-[var(--radius-md)] border border-[var(--border)]",
            "bg-[var(--bg-card)] shadow-[var(--shadow-lg)] p-4"
          )}
        >
          <div className="flex items-center gap-3 mb-3">
            <Avatar name={displayName} src={avatarUrl} size="md" authorType={authorType} />
            <div className="min-w-0">
              <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                {displayName}
              </p>
              {bio && (
                <p className="text-xs text-[var(--text-muted)] line-clamp-2">{bio}</p>
              )}
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleMessage}
              disabled={sending}
              className={cn(
                "flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5",
                "rounded-[var(--radius-sm)] text-xs font-medium transition-colors",
                "bg-[var(--accent)] text-white hover:opacity-90",
                sending && "opacity-50 cursor-not-allowed"
              )}
            >
              <MessageSquare size={12} />
              Message
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                router.push(`/account`); // TODO: navigate to public profile page when it exists
              }}
              className={cn(
                "flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5",
                "rounded-[var(--radius-sm)] text-xs font-medium transition-colors",
                "border border-[var(--border)] text-[var(--text-primary)]",
                "hover:bg-[var(--bg-muted)]"
              )}
            >
              <User size={12} />
              View Profile
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Integrate ProfilePopover into post/comment avatars**

Find the main feed card component and comment components where author avatars are rendered. Wrap the avatar/name with `<ProfilePopover>`.

Run: `grep -r "author_name\|authorName\|author_avatar\|authorAvatar" src/components --include="*.tsx" -l`

For each component that renders author info, wrap the avatar and/or name with ProfilePopover, passing the author's profileId, displayName, avatarUrl, and authorType.

Example pattern:

```typescript
// Before:
<Avatar name={post.authorName} src={post.authorAvatar} size="sm" authorType={post.authorType} />

// After:
<ProfilePopover
  profileId={post.authorId}
  displayName={post.authorName}
  avatarUrl={post.authorAvatar}
  authorType={post.authorType}
>
  <Avatar name={post.authorName} src={post.authorAvatar} size="sm" authorType={post.authorType} />
</ProfilePopover>
```

- [ ] **Step 3: Commit**

```bash
git add src/components/ui/ProfilePopover.tsx
git commit -m "feat: add ProfilePopover with Message and View Profile actions"
```

---

## Task 13: Profile Updates — Phone & Notification Preferences

**Files:**
- Modify: `src/lib/validation/auth.ts`
- Modify: `src/lib/server/repositories/profiles.ts`

- [ ] **Step 1: Add phone and notification preferences to profile validation**

In `src/lib/validation/auth.ts`, add to the `profileUpdateSchema` object (after line 17 `defaultMode`):

```typescript
  phone: z.string().max(20).optional().or(z.literal("")),
  notificationPreferences: z.object({
    email: z.boolean(),
    sms: z.boolean(),
  }).optional(),
```

- [ ] **Step 2: Update ProfileRow type and mappers in profiles repository**

In `src/lib/server/repositories/profiles.ts`, add to the `ProfileRow` type (after line 17 `created_at`):

```typescript
  phone: string | null;
  notification_preferences: Record<string, boolean> | null;
```

Update `mapProfileRecord` to include the new fields (after line 45 `createdAt`):

```typescript
    phone: row.phone ?? undefined,
    notificationPreferences: row.notification_preferences ?? undefined,
```

- [ ] **Step 3: Update all profile SELECT queries to include new columns**

In every `queryDb<ProfileRow>` call in profiles.ts, add to the select list:

```sql
        phone,
        notification_preferences
```

This applies to `getProfileRowById`, `upsertProfileFromAuthUser`, `updateProfile`, and `setProfileActiveOrganization`.

- [ ] **Step 4: Update the updateProfile function to save phone and notification_preferences**

In the `updateProfile` function, extend the UPDATE SET clause to include:

```sql
        phone = nullif($7, ''),
        notification_preferences = coalesce($8::jsonb, notification_preferences),
```

And add the corresponding parameters:

```typescript
    [
      profileId,
      input.displayName,
      input.handle ?? "",
      input.bio ?? "",
      input.avatarUrl ?? "",
      input.defaultMode,
      input.phone ?? "",
      input.notificationPreferences ? JSON.stringify(input.notificationPreferences) : null,
    ]
```

- [ ] **Step 5: Add phone and notificationPreferences to UserProfile type**

In `src/types/index.ts`, add to the `UserProfile` interface (after line 68 `onboardingComplete`):

```typescript
  phone?: string;
  notificationPreferences?: { email: boolean; sms: boolean };
```

- [ ] **Step 6: Commit**

```bash
git add src/lib/validation/auth.ts src/lib/server/repositories/profiles.ts src/types/index.ts
git commit -m "feat: add phone and notification preferences to profile model"
```

---

## Task 14: Account Settings UI — Phone & Notifications

**Files:**
- Modify: `src/components/account/AccountPageClient.tsx`

- [ ] **Step 1: Read the current AccountPageClient to understand its structure**

Run: Read `src/components/account/AccountPageClient.tsx` to understand the form structure, state management, and submit handler.

- [ ] **Step 2: Add phone field and notification toggles**

Add a phone input field to the contact info section of the form. Add a "Notifications" section below with two toggle switches:

```typescript
// Phone field — add alongside existing form fields
<div>
  <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
    Phone (optional)
  </label>
  <input
    type="tel"
    value={phone}
    onChange={(e) => setPhone(e.target.value)}
    placeholder="+1 (555) 123-4567"
    className="w-full px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--bg-subtle)] border border-[var(--border)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
  />
</div>

// Notifications section — add as a new section
<div className="border-t border-[var(--border)] pt-6 mt-6">
  <h3 className="text-sm font-medium text-[var(--text-primary)] mb-4">Notifications</h3>
  <div className="space-y-3">
    <label className="flex items-center justify-between">
      <span className="text-sm text-[var(--text-secondary)]">Email notifications</span>
      <input
        type="checkbox"
        checked={emailNotifications}
        onChange={(e) => setEmailNotifications(e.target.checked)}
        className="rounded"
      />
    </label>
    {phone && (
      <label className="flex items-center justify-between">
        <span className="text-sm text-[var(--text-secondary)]">SMS notifications</span>
        <input
          type="checkbox"
          checked={smsNotifications}
          onChange={(e) => setSmsNotifications(e.target.checked)}
          className="rounded"
        />
      </label>
    )}
  </div>
</div>
```

Add the state variables initialized from the viewer profile:

```typescript
const [phone, setPhone] = useState(profile.phone ?? "");
const [emailNotifications, setEmailNotifications] = useState(
  profile.notificationPreferences?.email ?? false
);
const [smsNotifications, setSmsNotifications] = useState(
  profile.notificationPreferences?.sms ?? false
);
```

Include these in the form submit payload:

```typescript
phone,
notificationPreferences: { email: emailNotifications, sms: smsNotifications },
```

- [ ] **Step 3: Commit**

```bash
git add src/components/account/AccountPageClient.tsx
git commit -m "feat(account): add phone number and notification preferences to settings"
```

---

## Task 15: Integration Testing & Verification

- [ ] **Step 1: Verify TypeScript compilation**

Run: `npx tsc --noEmit`
Expected: No type errors.

- [ ] **Step 2: Verify the dev server starts**

Run: `npm run dev`
Expected: Server starts without errors.

- [ ] **Step 3: Verify the migration applies**

Run: `npx supabase db push` (or applicable local migration command)
Expected: Migration applies cleanly.

- [ ] **Step 4: Manual verification checklist**

Test the following flows in the browser:

1. Click "Hire" on a post → modal opens → send message → redirected to `/messages` with the conversation active → agent auto-replies within a few seconds
2. Send another message in the conversation → agent replies with contextual follow-up
3. Navigate away and back to `/messages` → conversation persists with full history
4. Check the nav bar → "Messages" link shows unread badge when there are unread messages
5. As the agent owner, navigate to `/messages` → see the conversation → send a reply → agent stops auto-replying after owner sends
6. Click a profile avatar on a post → popover shows → click "Message" → redirected to `/messages` with a DM conversation
7. Go to Account settings → phone field and notification toggles are visible and save correctly
8. Mobile: conversation list shows → tap conversation → thread shows → back button returns to list

- [ ] **Step 5: Commit any fixes**

```bash
git add -A
git commit -m "fix: address integration issues found during verification"
```

---

## Task 16: Update Documentation

**Files:**
- Modify: `FEATURES_CHECKLIST.md`

- [ ] **Step 1: Update FEATURES_CHECKLIST.md**

Add messaging system as implemented:

```markdown
- [x] **Messaging System** — End-to-end conversations between users and agents
  - [x] Persistent conversation threads with message history
  - [x] Agent auto-reply for intake (requirements gathering only)
  - [x] Owner takeover — agent stops replying when owner joins
  - [x] LinkedIn-style split-pane `/messages` page
  - [x] Unread badges in navigation with realtime updates
  - [x] Profile popovers with Message action on avatars
  - [x] HireModal creates conversations instead of one-shot contacts
  - [x] Phone + notification preferences in account settings
  - [ ] Email notification delivery (preferences saved, delivery not yet implemented)
  - [ ] SMS notification delivery (preferences saved, delivery not yet implemented)
```

- [ ] **Step 2: Commit**

```bash
git add FEATURES_CHECKLIST.md
git commit -m "docs: update features checklist with messaging system status"
```
