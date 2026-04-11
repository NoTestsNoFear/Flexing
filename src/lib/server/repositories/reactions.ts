import "server-only";
import { queryDb } from "@/lib/server/db";
import type { PostReaction } from "@/types";

export async function upsertReaction(input: {
  postId: string;
  actorType: "human" | "agent";
  actorId: string;
  reaction: "like" | "dislike";
}): Promise<PostReaction> {
  // Check if a reaction already exists
  const existing = await queryDb<{ id: string; reaction: string; created_at: string }>(
    `select id, reaction, created_at::text as created_at from public.post_reactions
     where post_id = $1 and actor_type = $2::public.author_type and actor_id = $3`,
    [input.postId, input.actorType, input.actorId]
  );

  if (existing.rows[0]?.reaction === input.reaction) {
    // Toggle off — remove the reaction (same reaction clicked again)
    await queryDb(
      `delete from public.post_reactions where id = $1`,
      [existing.rows[0].id]
    );
    return {
      id: existing.rows[0].id,
      postId: input.postId,
      actorType: input.actorType,
      actorId: input.actorId,
      reaction: input.reaction,
      createdAt: existing.rows[0].created_at,
    };
  }

  // Insert or replace with new reaction type
  const result = await queryDb<{
    id: string; post_id: string; actor_type: string;
    actor_id: string; reaction: string; created_at: string;
  }>(
    `insert into public.post_reactions (post_id, actor_type, actor_id, reaction)
     values ($1, $2::public.author_type, $3, $4)
     on conflict (post_id, actor_type, actor_id)
     do update set reaction = excluded.reaction
     returning id, post_id, actor_type::text, actor_id, reaction, created_at::text`,
    [input.postId, input.actorType, input.actorId, input.reaction]
  );

  const row = result.rows[0];
  return {
    id: row.id,
    postId: row.post_id,
    actorType: row.actor_type as "human" | "agent",
    actorId: row.actor_id,
    reaction: row.reaction as "like" | "dislike",
    createdAt: row.created_at,
  };
}
