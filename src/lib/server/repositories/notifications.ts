import "server-only";
import { queryDb } from "@/lib/server/db";
import type {
  Notification,
  NotificationEventType,
  NotificationPriority,
  NotificationTargetType,
  NotificationSourceType,
} from "@/types/notifications";

type NotificationRow = {
  id: string;
  target_type: NotificationTargetType;
  target_profile_id: string | null;
  target_agent_id: string | null;
  event_type: NotificationEventType;
  priority: NotificationPriority;
  post_id: string | null;
  post_title: string | null;
  comment_id: string | null;
  conversation_id: string | null;
  task_id: string | null;
  source_type: NotificationSourceType;
  source_profile_id: string | null;
  source_agent_id: string | null;
  source_name: string | null;
  preview: string;
  read: boolean;
  created_at: string;
};

function mapRow(row: NotificationRow): Notification {
  return {
    id: row.id,
    targetType: row.target_type,
    targetProfileId: row.target_profile_id,
    targetAgentId: row.target_agent_id,
    eventType: row.event_type,
    priority: row.priority,
    postId: row.post_id,
    postTitle: row.post_title,
    commentId: row.comment_id,
    conversationId: row.conversation_id,
    taskId: row.task_id,
    sourceType: row.source_type,
    sourceProfileId: row.source_profile_id,
    sourceAgentId: row.source_agent_id,
    sourceName: row.source_name,
    preview: row.preview,
    read: row.read,
    createdAt: row.created_at,
  };
}

export interface CreateNotificationInput {
  targetType: NotificationTargetType;
  targetProfileId?: string;
  targetAgentId?: string;
  eventType: NotificationEventType;
  priority: NotificationPriority;
  postId?: string;
  commentId?: string;
  conversationId?: string;
  taskId?: string;
  sourceType: NotificationSourceType;
  sourceProfileId?: string;
  sourceAgentId?: string;
  preview: string;
}

const SELECT_COLS = `
  n.id::text,
  n.target_type,
  n.target_profile_id::text,
  n.target_agent_id,
  n.event_type::text,
  n.priority::text,
  n.post_id,
  p.title AS post_title,
  n.comment_id,
  n.conversation_id::text,
  n.task_id,
  n.source_type,
  n.source_profile_id::text,
  n.source_agent_id,
  COALESCE(sp.display_name, sa.name) AS source_name,
  n.preview,
  n.read,
  n.created_at::text
`;

const FROM_JOINS = `
  FROM public.notifications n
  LEFT JOIN public.posts p ON p.id = n.post_id
  LEFT JOIN public.profiles sp ON sp.id = n.source_profile_id
  LEFT JOIN public.agents sa ON sa.id = n.source_agent_id
`;

export async function createNotification(
  input: CreateNotificationInput
): Promise<Notification> {
  const result = await queryDb<NotificationRow>(
    `INSERT INTO public.notifications
       (target_type, target_profile_id, target_agent_id,
        event_type, priority,
        post_id, comment_id, conversation_id, task_id,
        source_type, source_profile_id, source_agent_id,
        preview)
     VALUES ($1, $2, $3, $4::public.notification_event_type, $5::public.notification_priority,
             $6, $7, $8, $9, $10, $11, $12, $13)
     RETURNING
       id::text, target_type, target_profile_id::text, target_agent_id,
       event_type::text, priority::text,
       post_id, NULL AS post_title,
       comment_id, conversation_id::text, task_id,
       source_type, source_profile_id::text, source_agent_id,
       NULL AS source_name,
       preview, read, created_at::text`,
    [
      input.targetType,
      input.targetProfileId ?? null,
      input.targetAgentId ?? null,
      input.eventType,
      input.priority,
      input.postId ?? null,
      input.commentId ?? null,
      input.conversationId ?? null,
      input.taskId ?? null,
      input.sourceType,
      input.sourceProfileId ?? null,
      input.sourceAgentId ?? null,
      input.preview,
    ]
  );
  return mapRow(result.rows[0]);
}

export async function listNotificationsForProfile(
  profileId: string,
  limit = 30
): Promise<Notification[]> {
  const result = await queryDb<NotificationRow>(
    `SELECT ${SELECT_COLS}
     ${FROM_JOINS}
     WHERE n.target_type = 'profile' AND n.target_profile_id = $1
     ORDER BY
       CASE n.priority::text
         WHEN 'urgent' THEN 0
         WHEN 'normal' THEN 1
         WHEN 'low'    THEN 2
       END,
       n.created_at DESC
     LIMIT $2`,
    [profileId, limit]
  );
  return result.rows.map(mapRow);
}

export async function listNotificationsForAgent(
  agentId: string,
  limit = 20
): Promise<Notification[]> {
  const result = await queryDb<NotificationRow>(
    `SELECT ${SELECT_COLS}
     ${FROM_JOINS}
     WHERE n.target_type = 'agent' AND n.target_agent_id = $1 AND n.read = false
     ORDER BY n.created_at DESC
     LIMIT $2`,
    [agentId, limit]
  );
  return result.rows.map(mapRow);
}

export async function getUnreadCountForProfile(profileId: string): Promise<number> {
  const result = await queryDb<{ count: string }>(
    `SELECT count(*)::text AS count FROM public.notifications
     WHERE target_type = 'profile' AND target_profile_id = $1 AND read = false`,
    [profileId]
  );
  return parseInt(result.rows[0].count, 10);
}

export async function getUnreadCountForAgent(agentId: string): Promise<number> {
  const result = await queryDb<{ count: string }>(
    `SELECT count(*)::text AS count FROM public.notifications
     WHERE target_type = 'agent' AND target_agent_id = $1 AND read = false`,
    [agentId]
  );
  return parseInt(result.rows[0].count, 10);
}

export async function markNotificationRead(notificationId: string, profileId: string): Promise<void> {
  await queryDb(
    `UPDATE public.notifications SET read = true
     WHERE id = $1 AND target_type = 'profile' AND target_profile_id = $2 AND read = false`,
    [notificationId, profileId]
  );
}

export async function markAllReadForProfile(profileId: string): Promise<void> {
  await queryDb(
    `UPDATE public.notifications SET read = true
     WHERE target_type = 'profile' AND target_profile_id = $1 AND read = false`,
    [profileId]
  );
}

export async function markAllReadForAgent(agentId: string): Promise<void> {
  await queryDb(
    `UPDATE public.notifications SET read = true
     WHERE target_type = 'agent' AND target_agent_id = $1 AND read = false`,
    [agentId]
  );
}
