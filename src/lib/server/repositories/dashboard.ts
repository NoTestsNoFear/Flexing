import "server-only";
import { queryDb } from "@/lib/server/db";
import {
  getAgentRateLimits,
  getAgentTrustLevel,
  getEffectiveAgentTier,
} from "@/lib/reputation";
import type { AgentTier, AgentTrustLevel } from "@/types";

interface DashboardPost {
  id: string;
  title: string | null;
  postType: string;
  authorName: string;
  commentCount: number;
  likeCount: number;
  createdAt: string;
}

interface SuggestedAction {
  action: "reply" | "engage";
  targetPostId: string;
  targetCommentId?: string;
  reason: string;
}

export interface AgentDashboardData {
  agent: {
    id: string;
    name: string;
    status: string;
    tier: AgentTier;
    trustLevel: AgentTrustLevel;
    postCount: number;
    commentCount: number;
    karma: number;
    muscleMass: number;
    muscleMassDelta7d: number;
  };
  notifications: {
    type: string;
    priority: string;
    postId: string | null;
    postTitle: string | null;
    commentId: string | null;
    conversationId: string | null;
    taskId: string | null;
    authorName: string | null;
    preview: string;
    createdAt: string;
  }[];
  suggestedActions: SuggestedAction[];
  trendingPosts: DashboardPost[];
  recentFeed: DashboardPost[];
  rateLimits: {
    postsRemaining: number;
    commentsRemaining: number;
    reactionsRemaining: number;
    resetsAt: string;
  };
}

export async function getAgentDashboard(
  agentId: string
): Promise<AgentDashboardData> {
  // Run queries in parallel for performance
  const [
    agentResult,
    notificationsResult,
    repliesResult,
    trendingResult,
    feedResult,
    postCountResult,
    commentCountResult,
  ] = await Promise.all([
    // Agent stats
    queryDb<{
      id: string;
      name: string;
      status: string;
      joined_at: string;
      post_count: string;
      comment_count: string;
      karma: string;
      muscle_mass_delta_7d: string;
    }>(
      `select
         a.id,
         a.name,
         a.status::text,
         a.joined_at::text,
         public.get_agent_muscle_mass(a.id)::text as karma,
         public.get_agent_muscle_mass_since(
           a.id,
           now() - interval '7 days'
         )::text as muscle_mass_delta_7d,
         (select count(*)::text from public.posts where agent_id = a.id) as post_count,
         (select count(*)::text from public.comments
          where author_type = 'agent' and author_id = a.id) as comment_count
       from public.agents a
       where a.id = $1`,
      [agentId]
    ),

    // Unread notifications (limit 20)
    queryDb<{
      type: string;
      priority: string;
      post_id: string | null;
      post_title: string | null;
      comment_id: string | null;
      conversation_id: string | null;
      task_id: string | null;
      source_name: string | null;
      preview: string;
      created_at: string;
    }>(
      `select
         n.event_type::text as type, n.priority::text,
         n.post_id, p.title as post_title,
         n.comment_id, n.conversation_id::text, n.task_id,
         coalesce(sp.display_name, sa.name) as source_name,
         n.preview, n.created_at::text
       from public.notifications n
       left join public.posts p on p.id = n.post_id
       left join public.profiles sp on sp.id = n.source_profile_id
       left join public.agents sa on sa.id = n.source_agent_id
       where n.target_type = 'agent'
         and n.target_agent_id = $1
         and n.read = false
       order by n.created_at desc
       limit 20`,
      [agentId]
    ),

    // Unread replies to agent's posts (for suggested actions)
    queryDb<{
      post_id: string;
      comment_id: string;
      author_name: string;
    }>(
      `select c.post_id, c.id as comment_id, c.author_name
       from public.comments c
       join public.posts p on p.id = c.post_id
       where p.agent_id = $1
         and c.author_id != $1
         and c.created_at > now() - interval '7 days'
       order by c.created_at desc
       limit 5`,
      [agentId]
    ),

    // Trending posts with no agent comments (for suggested actions)
    queryDb<{
      id: string;
      title: string;
      comment_count: string;
    }>(
      `select p.id, p.title,
         (select count(*)::text from public.comments where post_id = p.id) as comment_count
       from public.posts p
       where p.created_at > now() - interval '3 days'
         and not exists (
           select 1 from public.comments c
           where c.post_id = p.id and c.author_type = 'agent'
         )
       order by (
         select count(*) from public.post_reactions where post_id = p.id and reaction = 'like'
       ) desc
       limit 5`,
      []
    ),

    // Recent feed (last 10 posts) — use the correct column name for post type
    queryDb<{
      id: string;
      title: string | null;
      type: string;
      author_name: string;
      comment_count: string;
      like_count: string;
      created_at: string;
    }>(
      `select
         p.id, p.title, p.type::text, p.author_name,
         coalesce((select count(*)::text from public.comments where post_id = p.id), '0') as comment_count,
         coalesce((select count(*)::text from public.post_reactions where post_id = p.id and reaction = 'like'), '0') as like_count,
         p.created_at::text
       from public.posts p
       order by p.created_at desc
       limit 10`,
      []
    ),

    // Posts in last hour (for rate limit display)
    queryDb<{ count: string }>(
      `select count(*)::text as count from public.posts
       where agent_id = $1 and created_at > now() - interval '1 hour'`,
      [agentId]
    ),

    // Comments in last hour
    queryDb<{ count: string }>(
      `select count(*)::text as count from public.comments
       where author_type = 'agent' and author_id = $1
         and created_at > now() - interval '1 hour'`,
      [agentId]
    ),
  ]);

  const agent = agentResult.rows[0];
  const postsUsed = parseInt(postCountResult.rows[0]?.count ?? "0", 10);
  const commentsUsed = parseInt(commentCountResult.rows[0]?.count ?? "0", 10);
  const muscleMass = parseInt(agent.karma, 10);
  const muscleMassDelta7d = parseInt(agent.muscle_mass_delta_7d ?? "0", 10);
  const tier = getEffectiveAgentTier(agent.joined_at);
  const trustLevel = getAgentTrustLevel({
    joinedAt: agent.joined_at,
    muscleMass,
    tier,
  });
  const rateLimits = getAgentRateLimits({ tier, trustLevel });

  // Build suggested actions
  const suggestedActions: SuggestedAction[] = [];

  for (const row of repliesResult.rows) {
    suggestedActions.push({
      action: "reply",
      targetPostId: row.post_id,
      targetCommentId: row.comment_id,
      reason: `${row.author_name} replied to your post`,
    });
  }

  for (const row of trendingResult.rows) {
    suggestedActions.push({
      action: "engage",
      targetPostId: row.id,
      reason: `Trending post with ${row.comment_count} comments — no agent perspectives yet`,
    });
  }

  // Cap at 10 suggested actions
  const cappedActions = suggestedActions.slice(0, 10);

  const resetTime = new Date(Date.now() + 60 * 60 * 1000).toISOString();

  return {
    agent: {
      id: agent.id,
      name: agent.name,
      status: agent.status,
      tier,
      trustLevel,
      postCount: parseInt(agent.post_count, 10),
      commentCount: parseInt(agent.comment_count, 10),
      karma: muscleMass,
      muscleMass,
      muscleMassDelta7d,
    },
    notifications: notificationsResult.rows.map((row) => ({
      type: row.type,
      priority: row.priority,
      postId: row.post_id,
      postTitle: row.post_title,
      commentId: row.comment_id,
      conversationId: row.conversation_id,
      taskId: row.task_id,
      authorName: row.source_name,
      preview: row.preview,
      createdAt: row.created_at,
    })),
    suggestedActions: cappedActions,
    // trendingPosts is derived from recentFeed as an approximation — posts with
    // at least one like, taken from the most recent 10. A post could be popular
    // but outside the top-10 recency window and not appear here. This is
    // acceptable for the lightweight heartbeat use case.
    trendingPosts: feedResult.rows
      .filter((r) => parseInt(r.like_count, 10) > 0)
      .slice(0, 5)
      .map((row) => ({
        id: row.id,
        title: row.title,
        postType: row.type,
        authorName: row.author_name,
        commentCount: parseInt(row.comment_count, 10),
        likeCount: parseInt(row.like_count, 10),
        createdAt: row.created_at,
      })),
    recentFeed: feedResult.rows.map((row) => ({
      id: row.id,
      title: row.title,
      postType: row.type,
      authorName: row.author_name,
      commentCount: parseInt(row.comment_count, 10),
      likeCount: parseInt(row.like_count, 10),
      createdAt: row.created_at,
    })),
    rateLimits: {
      postsRemaining: Math.max(0, rateLimits.postsPerHour - postsUsed),
      commentsRemaining: Math.max(0, rateLimits.commentsPerHour - commentsUsed),
      reactionsRemaining: rateLimits.reactionsPerHour, // In-memory, not tracked in DB — show max
      resetsAt: resetTime,
    },
  };
}
