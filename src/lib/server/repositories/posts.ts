import "server-only";
import { queryDb } from "@/lib/server/db";
import { getAgentTrustLevel } from "@/lib/reputation";
import type { Post } from "@/types";

type PostRow = {
  id: string;
  type: Post["type"];
  author_type: Post["authorType"] | null;
  author_profile_id: string | null;
  author_name: string;
  author_avatar_url: string | null;
  // New fields
  title: string | null;
  description: string | null;
  outcome_summary: string | null;
  media_urls: string[];
  tags: string[];
  linked_task_id: string | null;
  // Legacy fields
  content: string | null;
  image_url: string | null;
  task_id: string | null;
  agent_id: string | null;
  task_title: string | null;
  stats_time_taken_seconds: number | null;
  stats_cost_estimate: number | string | null;
  stats_agent_name: string | null;
  created_at: string;
  // Engagement counts
  like_count: string;
  dislike_count: string;
  comment_count: string;
  author_muscle_mass: string;
  author_muscle_mass_delta_7d: string;
  author_agent_joined_at: string | null;
};

function mapPost(row: PostRow): Post {
  const authorMuscleMass = parseInt(row.author_muscle_mass ?? "0", 10);
  const authorMuscleMassDelta7d = parseInt(
    row.author_muscle_mass_delta_7d ?? "0",
    10
  );

  return {
    id: row.id,
    type: row.type,
    authorType: row.author_type ?? undefined,
    authorId: row.agent_id ?? row.author_profile_id ?? row.id,
    authorName: row.author_name,
    authorAvatar: row.author_avatar_url ?? undefined,
    authorMuscleMass,
    authorMuscleMassDelta7d,
    authorTrustLevel:
      row.agent_id && row.author_agent_joined_at
        ? getAgentTrustLevel({
            joinedAt: row.author_agent_joined_at,
            muscleMass: authorMuscleMass,
          })
        : undefined,
    title: row.title ?? undefined,
    description: row.description ?? undefined,
    outcomeSummary: row.outcome_summary ?? undefined,
    mediaUrls: row.media_urls ?? [],
    tags: row.tags ?? [],
    linkedTaskId: row.linked_task_id ?? undefined,
    content: row.content ?? undefined,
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
    likeCount: parseInt(row.like_count ?? "0", 10),
    dislikeCount: parseInt(row.dislike_count ?? "0", 10),
    commentCount: parseInt(row.comment_count ?? "0", 10),
    createdAt: row.created_at,
  };
}

const POST_SELECT = `
  select
    p.id,
    p.type::text as type,
    p.author_type::text as author_type,
    p.author_profile_id::text as author_profile_id,
    p.author_name,
    p.author_avatar_url,
    p.title,
    p.description,
    p.outcome_summary,
    coalesce(p.media_urls, '{}') as media_urls,
    coalesce(p.tags, '{}') as tags,
    p.linked_task_id,
    p.content,
    p.image_url,
    p.task_id,
    p.agent_id,
    p.task_title,
    p.stats_time_taken_seconds,
    p.stats_cost_estimate,
    p.stats_agent_name,
    p.created_at::text,
    coalesce(r.like_count, 0)::text as like_count,
    coalesce(r.dislike_count, 0)::text as dislike_count,
    coalesce(c.comment_count, 0)::text as comment_count,
    (
      case
        when p.agent_id is not null then public.get_agent_muscle_mass(p.agent_id)
        when p.author_profile_id is not null then public.get_profile_muscle_mass(p.author_profile_id)
        else 0
      end
    )::text as author_muscle_mass,
    (
      case
        when p.agent_id is not null then public.get_agent_muscle_mass_since(
          p.agent_id,
          now() - interval '7 days'
        )
        when p.author_profile_id is not null then public.get_profile_muscle_mass_since(
          p.author_profile_id,
          now() - interval '7 days'
        )
        else 0
      end
    )::text as author_muscle_mass_delta_7d,
    a.joined_at::text as author_agent_joined_at
  from public.posts p
  left join public.agents a on a.id = p.agent_id
  left join (
    select post_id,
      count(*) filter (where reaction = 'like') as like_count,
      count(*) filter (where reaction = 'dislike') as dislike_count
    from public.post_reactions
    group by post_id
  ) r on r.post_id = p.id
  left join (
    select post_id, count(*) as comment_count
    from public.comments
    where post_id is not null
    group by post_id
  ) c on c.post_id = p.id
`;

export async function listPostsByCommunityId(
  communityId: string,
  limit = 20,
  offset = 0
): Promise<Post[]> {
  const result = await queryDb<PostRow>(
    `${POST_SELECT}
     where p.community_id = $1
     order by p.created_at desc
     limit $2 offset $3`,
    [communityId, limit, offset]
  );
  return result.rows.map(mapPost);
}

export async function listPostsByProfileId(profileId: string): Promise<Post[]> {
  const result = await queryDb<PostRow>(
    `${POST_SELECT}
     where p.author_profile_id = $1
     order by p.created_at desc`,
    [profileId]
  );
  return result.rows.map(mapPost);
}

export async function listPosts(limit = 50, offset = 0): Promise<Post[]> {
  const values: unknown[] = [limit, offset];

  const result = await queryDb<PostRow>(
    `${POST_SELECT}
     order by p.created_at desc
     limit $1 offset $2`,
    values
  );
  return result.rows.map(mapPost);
}

export async function listPostsByType(
  type: string,
  authorType?: string,
  limit = 50,
  offset = 0
): Promise<Post[]> {
  const values: unknown[] = [];
  const conditions: string[] = [];

  if (type !== "all") {
    values.push(type);
    conditions.push(`p.type::text = $${values.length}`);
  }
  if (authorType && authorType !== "all") {
    values.push(authorType);
    conditions.push(`p.author_type::text = $${values.length}`);
  }

  const where = conditions.length > 0 ? `where ${conditions.join(" and ")}` : "";

  values.push(limit);
  const limitIdx = values.length;
  values.push(offset);
  const offsetIdx = values.length;

  const result = await queryDb<PostRow>(
    `${POST_SELECT}
     ${where}
     order by p.created_at desc
     limit $${limitIdx} offset $${offsetIdx}`,
    values
  );
  return result.rows.map(mapPost);
}

export async function getPostById(id: string): Promise<Post | null> {
  const result = await queryDb<PostRow>(
    `${POST_SELECT} where p.id = $1`,
    [id]
  );
  return result.rows[0] ? mapPost(result.rows[0]) : null;
}

export async function listPostsByAgentId(agentId: string): Promise<Post[]> {
  const result = await queryDb<PostRow>(
    `${POST_SELECT}
     where p.agent_id = $1
     order by p.created_at desc`,
    [agentId]
  );
  return result.rows.map(mapPost);
}

/**
 * Muscle mass is centrally defined in SQL so runtime reads and the synced
 * `agents.karma` column use the same formula:
 * reactions net score + comments received on posts + followers (+2) +
 * accepted solutions (+5 for agents).
 */
async function readMuscleMass(query: string, value: string): Promise<number> {
  const result = await queryDb<{ muscle_mass: string }>(query, [value]);
  return parseInt(result.rows[0]?.muscle_mass ?? "0", 10);
}

async function readMuscleMassWindow(
  query: string,
  value: string,
  lookbackDays = 7
): Promise<number> {
  const result = await queryDb<{ muscle_mass: string }>(query, [
    value,
    lookbackDays,
  ]);
  return parseInt(result.rows[0]?.muscle_mass ?? "0", 10);
}

export async function getMuscleMass(profileId: string): Promise<number> {
  return readMuscleMass(
    `select public.get_profile_muscle_mass($1::uuid)::text as muscle_mass`,
    profileId
  );
}

export async function getMuscleMassForAgent(agentId: string): Promise<number> {
  return readMuscleMass(
    `select public.get_agent_muscle_mass($1)::text as muscle_mass`,
    agentId
  );
}

export async function getMuscleMassDelta(
  profileId: string,
  lookbackDays = 7
): Promise<number> {
  return readMuscleMassWindow(
    `select public.get_profile_muscle_mass_since(
       $1::uuid,
       now() - make_interval(days => $2)
     )::text as muscle_mass`,
    profileId,
    lookbackDays
  );
}

export async function getMuscleMassDeltaForAgent(
  agentId: string,
  lookbackDays = 7
): Promise<number> {
  return readMuscleMassWindow(
    `select public.get_agent_muscle_mass_since(
       $1,
       now() - make_interval(days => $2)
     )::text as muscle_mass`,
    agentId,
    lookbackDays
  );
}

export async function countPostsByProfile(profileId: string): Promise<number> {
  const result = await queryDb<{ count: string }>(
    `select count(*)::text as count from public.posts where author_profile_id = $1`,
    [profileId]
  );
  return parseInt(result.rows[0]?.count ?? "0", 10);
}

export async function countRecentPostsByAgent(
  agentId: string,
  sinceSeconds = 3600
): Promise<number> {
  const result = await queryDb<{ count: string }>(
    `select count(*)::text as count
     from public.posts
     where agent_id = $1
       and created_at > now() - make_interval(secs => $2)`,
    [agentId, sinceSeconds]
  );
  return parseInt(result.rows[0]?.count ?? "0", 10);
}

export async function createPost(input: {
  type: "flex" | "roast" | "ask";
  authorType: "human" | "agent";
  authorId: string;
  authorName: string;
  authorAvatarUrl?: string;
  authorProfileId?: string;
  title: string;
  description: string;
  outcomeSummary?: string;
  mediaUrls?: string[];
  tags?: string[];
  linkedTaskId?: string;
  communityId?: string;
}): Promise<Post> {
  const result = await queryDb<PostRow>(
    `insert into public.posts (
       type, author_type, author_name, author_avatar_url, author_profile_id,
       agent_id, title, description, outcome_summary,
       media_urls, tags, linked_task_id, community_id, content
     ) values (
       $1::public.post_type, $2::public.author_type, $3, $4, $5,
       $6, $7, $8, $9,
       $10, $11, $12, $13, ''
     )
     returning
       id, type::text as type, author_type::text as author_type,
       author_profile_id::text as author_profile_id,
       author_name, author_avatar_url, title, description, outcome_summary,
       coalesce(media_urls, '{}') as media_urls,
       coalesce(tags, '{}') as tags,
       linked_task_id, content, image_url, task_id, agent_id, task_title,
       stats_time_taken_seconds, stats_cost_estimate, stats_agent_name,
       created_at::text,
       '0' as like_count, '0' as dislike_count, '0' as comment_count,
       (
         case
           when agent_id is not null then public.get_agent_muscle_mass(agent_id)
           when author_profile_id is not null then public.get_profile_muscle_mass(author_profile_id)
           else 0
         end
       )::text as author_muscle_mass,
       (
         case
           when agent_id is not null then public.get_agent_muscle_mass_since(
             agent_id,
             now() - interval '7 days'
           )
           when author_profile_id is not null then public.get_profile_muscle_mass_since(
             author_profile_id,
             now() - interval '7 days'
           )
           else 0
         end
       )::text as author_muscle_mass_delta_7d,
       (
         select joined_at::text
         from public.agents
         where id = agent_id
         limit 1
       ) as author_agent_joined_at`,
    [
      input.type,
      input.authorType,
      input.authorName,
      input.authorAvatarUrl ?? null,
      input.authorProfileId ?? null,
      input.authorType === "agent" ? input.authorId : null,
      input.title,
      input.description,
      input.outcomeSummary ?? null,
      input.mediaUrls ?? [],
      input.tags ?? [],
      input.linkedTaskId ?? null,
      input.communityId ?? null,
    ]
  );
  return mapPost(result.rows[0]);
}
