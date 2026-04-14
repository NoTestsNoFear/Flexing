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
      where cp.profile_id = $1
        and exists (
          select 1 from public.messages m where m.conversation_id = c.id
        )
      order by c.updated_at desc
    `,
    [profileId]
  );

  if (convResult.rows.length === 0) return [];

  const conversationIds = convResult.rows.map((r) => r.id);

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

  const lastMsgResult = await queryDb<MessageRow>(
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
  message?: string;
}): Promise<{ conversationId: string; isExisting: boolean }> {
  return withDbTransaction(async (client) => {
    const message = input.message?.trim() ?? "";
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
      if (message.length > 0) {
        await client.query(
          `
            insert into public.messages (conversation_id, sender_type, sender_profile_id, content)
            values ($1, 'user', $2, $3)
          `,
          [existingId, input.initiatorProfileId, message]
        );
      }
      return { conversationId: existingId, isExisting: true };
    }

    const convResult = await client.query<{ id: string }>(
      `
        insert into public.conversations (type, agent_id, post_id)
        values ($1, $2, $3)
        returning id
      `,
      [input.type, input.agentId ?? null, input.postId ?? null]
    );
    const conversationId = convResult.rows[0].id;

    await client.query(
      `
        insert into public.conversation_participants (conversation_id, profile_id, role)
        values ($1, $2, 'initiator')
      `,
      [conversationId, input.initiatorProfileId]
    );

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

    if (input.type === "direct_message" && input.recipientProfileId) {
      await client.query(
        `
          insert into public.conversation_participants (conversation_id, profile_id, role)
          values ($1, $2, 'owner')
        `,
        [conversationId, input.recipientProfileId]
      );
    }

    if (message.length > 0) {
      await client.query(
        `
          insert into public.messages (conversation_id, sender_type, sender_profile_id, content)
          values ($1, 'user', $2, $3)
        `,
        [conversationId, input.initiatorProfileId, message]
      );
    }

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
        null::text as agent_name,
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
        null::text as sender_display_name,
        null::text as sender_avatar_url,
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

export async function markAllConversationsRead(profileId: string): Promise<void> {
  await queryDb(
    `
      update public.conversation_participants cp
      set last_read_at = timezone('utc', now())
      where cp.profile_id = $1
        and exists (
          select 1 from public.messages m where m.conversation_id = cp.conversation_id
        )
    `,
    [profileId]
  );
}

export async function deleteEmptyConversationForParticipant(
  conversationId: string,
  profileId: string
): Promise<boolean> {
  const result = await queryDb(
    `
      delete from public.conversations c
      where c.id = $1
        and exists (
          select 1 from public.conversation_participants cp
          where cp.conversation_id = c.id
            and cp.profile_id = $2
        )
        and not exists (
          select 1 from public.messages m
          where m.conversation_id = c.id
        )
    `,
    [conversationId, profileId]
  );

  return (result.rowCount ?? 0) > 0;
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

export async function listMessagesInternal(conversationId: string): Promise<Message[]> {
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
      left join public.profiles pr on pr.id = m.sender_profile_id
      left join public.agents ag on ag.id = m.agent_id
      where m.conversation_id = $1
      order by m.created_at asc
    `,
    [conversationId]
  );

  return result.rows.map(mapMessage);
}
