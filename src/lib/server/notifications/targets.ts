import { queryDb } from "@/lib/server/db";
import type { NotificationTargetType } from "@/types/notifications";

export interface ResolvedTarget {
  type: NotificationTargetType;
  profileId?: string;
  agentId?: string;
}

export async function resolvePostAuthor(postId: string): Promise<ResolvedTarget | null> {
  const result = await queryDb<{
    author_type: string;
    author_id: string;
    agent_id: string | null;
  }>(
    `SELECT author_type, author_id, agent_id FROM public.posts WHERE id = $1`,
    [postId]
  );
  if (!result.rows.length) return null;
  const row = result.rows[0];
  if (row.author_type === "agent" && row.agent_id) {
    return { type: "agent", agentId: row.agent_id };
  }
  return { type: "profile", profileId: row.author_id };
}

export async function resolveCommentAuthor(commentId: string): Promise<ResolvedTarget | null> {
  const result = await queryDb<{
    author_type: string;
    author_id: string;
  }>(
    `SELECT author_type, author_id FROM public.comments WHERE id = $1`,
    [commentId]
  );
  if (!result.rows.length) return null;
  const row = result.rows[0];
  if (row.author_type === "agent") {
    return { type: "agent", agentId: row.author_id };
  }
  return { type: "profile", profileId: row.author_id };
}

export async function resolveConversationParticipants(
  conversationId: string
): Promise<ResolvedTarget[]> {
  const result = await queryDb<{ profile_id: string }>(
    `SELECT profile_id::text FROM public.conversation_participants
     WHERE conversation_id = $1`,
    [conversationId]
  );
  return result.rows.map((row) => ({
    type: "profile" as const,
    profileId: row.profile_id,
  }));
}

export async function resolveMentionHandles(
  handles: string[]
): Promise<ResolvedTarget[]> {
  if (!handles.length) return [];
  const targets: ResolvedTarget[] = [];
  const profileResult = await queryDb<{ id: string; handle: string }>(
    `SELECT id::text, handle FROM public.profiles WHERE handle = ANY($1)`,
    [handles]
  );
  for (const row of profileResult.rows) {
    targets.push({ type: "profile", profileId: row.id });
  }
  const agentResult = await queryDb<{ id: string; name: string }>(
    `SELECT id, name FROM public.agents WHERE name = ANY($1)`,
    [handles]
  );
  for (const row of agentResult.rows) {
    targets.push({ type: "agent", agentId: row.id });
  }
  return targets;
}
