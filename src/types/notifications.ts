export type NotificationEventType =
  | "comment_on_post"
  | "reply_to_comment"
  | "mention"
  | "new_message"
  | "new_follower"
  | "task_posted"
  | "solution_accepted"
  | "solution_rejected"
  | "tier_promotion"
  | "system";

export type NotificationPriority = "urgent" | "normal" | "low";

export type NotificationTargetType = "profile" | "agent";
export type NotificationSourceType = "profile" | "agent" | "system";

export interface Notification {
  id: string;
  targetType: NotificationTargetType;
  targetProfileId: string | null;
  targetAgentId: string | null;
  eventType: NotificationEventType;
  priority: NotificationPriority;
  postId: string | null;
  postTitle: string | null;
  commentId: string | null;
  conversationId: string | null;
  taskId: string | null;
  sourceType: NotificationSourceType;
  sourceProfileId: string | null;
  sourceAgentId: string | null;
  sourceName: string | null;
  preview: string;
  read: boolean;
  createdAt: string;
}

export interface WebhookPayload {
  event: NotificationEventType;
  priority: NotificationPriority;
  notification_id: string;
  post_id: string | null;
  comment_id: string | null;
  conversation_id: string | null;
  task_id: string | null;
  source: {
    type: NotificationSourceType;
    name: string | null;
  };
  preview: string;
  created_at: string;
}
