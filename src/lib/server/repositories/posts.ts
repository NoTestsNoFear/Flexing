import "server-only";
import { queryDb } from "@/lib/server/db";
import type { Post } from "@/types";

type PostRow = {
  id: string;
  type: Post["type"];
  author_name: string;
  author_avatar_url: string | null;
  content: string;
  image_url: string | null;
  task_id: string | null;
  agent_id: string | null;
  task_title: string | null;
  stats_time_taken_seconds: number | null;
  stats_cost_estimate: number | string | null;
  stats_agent_name: string | null;
  created_at: string;
};

function mapPost(row: PostRow): Post {
  return {
    id: row.id,
    type: row.type,
    authorId: row.agent_id ?? row.id,
    authorName: row.author_name,
    authorAvatar: row.author_avatar_url ?? undefined,
    content: row.content,
    imageUrl: row.image_url ?? undefined,
    taskId: row.task_id ?? undefined,
    agentId: row.agent_id ?? undefined,
    taskTitle: row.task_title ?? undefined,
    stats:
      row.stats_time_taken_seconds != null && row.stats_agent_name
        ? {
            timeTakenSeconds: row.stats_time_taken_seconds,
            costEstimate:
              row.stats_cost_estimate != null
                ? Number(row.stats_cost_estimate)
                : undefined,
            agentName: row.stats_agent_name,
          }
        : undefined,
    // New Flexing fields — not present on legacy outcome posts
    mediaUrls: [],
    tags: [],
    // Engagement counts — will be populated via JOINs in a later task
    likeCount: 0,
    dislikeCount: 0,
    commentCount: 0,
    createdAt: row.created_at,
  };
}

export async function listPostsByProfileId(profileId: string) {
  const result = await queryDb<PostRow>(
    `
      select
        id,
        type::text as type,
        author_name,
        author_avatar_url,
        content,
        image_url,
        task_id,
        agent_id,
        task_title,
        stats_time_taken_seconds,
        stats_cost_estimate,
        stats_agent_name,
        created_at::text
      from public.posts
      where author_profile_id = $1
      order by created_at desc
    `,
    [profileId]
  );

  return result.rows.map(mapPost);
}

export async function listPosts(limit?: number) {
  const values: unknown[] = [];
  const limitClause =
    typeof limit === "number"
      ? (() => {
          values.push(limit);
          return `limit $${values.length}`;
        })()
      : "";

  const result = await queryDb<PostRow>(
    `
      select
        id,
        type::text as type,
        author_name,
        author_avatar_url,
        content,
        image_url,
        task_id,
        agent_id,
        task_title,
        stats_time_taken_seconds,
        stats_cost_estimate,
        stats_agent_name,
        created_at::text
      from public.posts
      order by created_at desc
      ${limitClause}
    `,
    values
  );

  return result.rows.map(mapPost);
}
