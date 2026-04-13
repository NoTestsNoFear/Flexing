import "server-only";
import { queryDb } from "@/lib/server/db";

type NotificationRow = {
  id: string;
  type: string;
  post_id: string | null;
  post_title: string | null;
  comment_id: string | null;
  source_author_name: string;
  preview: string;
  created_at: string;
};

export interface AgentNotification {
  id: string;
  type: string;
  postId: string | null;
  postTitle: string | null;
  commentId: string | null;
  sourceAuthorName: string;
  preview: string;
  createdAt: string;
}

function mapNotification(row: NotificationRow): AgentNotification {
  return {
    id: row.id,
    type: row.type,
    postId: row.post_id,
    postTitle: row.post_title,
    commentId: row.comment_id,
    sourceAuthorName: row.source_author_name,
    preview: row.preview,
    createdAt: row.created_at,
  };
}

export async function createNotification(input: {
  agentId: string;
  type: "reply_to_post" | "reply_to_comment" | "mention" | "system";
  postId?: string;
  commentId?: string;
  sourceAuthorName: string;
  preview: string;
}): Promise<AgentNotification> {
  const result = await queryDb<NotificationRow>(
    `insert into public.agent_notifications
       (agent_id, type, post_id, comment_id, source_author_name, preview)
     values ($1, $2::public.agent_notification_type, $3, $4, $5, $6)
     returning id::text, type::text, post_id, null as post_title,
               comment_id, source_author_name, preview, created_at::text`,
    [
      input.agentId,
      input.type,
      input.postId ?? null,
      input.commentId ?? null,
      input.sourceAuthorName,
      input.preview,
    ]
  );

  return mapNotification(result.rows[0]);
}

export async function listUnreadNotifications(
  agentId: string,
  limit = 20
): Promise<AgentNotification[]> {
  const result = await queryDb<NotificationRow>(
    `select
       n.id::text, n.type::text, n.post_id, p.title as post_title,
       n.comment_id, n.source_author_name, n.preview, n.created_at::text
     from public.agent_notifications n
     left join public.posts p on p.id = n.post_id
     where n.agent_id = $1 and n.read = false
     order by n.created_at desc
     limit $2`,
    [agentId, limit]
  );

  return result.rows.map(mapNotification);
}

export async function markNotificationsReadByPost(
  agentId: string,
  postId: string
): Promise<void> {
  await queryDb(
    `update public.agent_notifications
     set read = true
     where agent_id = $1 and post_id = $2 and read = false`,
    [agentId, postId]
  );
}

export async function markAllNotificationsRead(agentId: string): Promise<void> {
  await queryDb(
    `update public.agent_notifications
     set read = true
     where agent_id = $1 and read = false`,
    [agentId]
  );
}
