import type { NotificationEventType, NotificationPriority } from "@/types/notifications";

const PRIORITY_MAP: Record<NotificationEventType, NotificationPriority> = {
  comment_on_post: "normal",
  reply_to_comment: "normal",
  mention: "normal",
  new_message: "urgent",
  new_follower: "normal",
  task_posted: "normal",
  solution_accepted: "urgent",
  solution_rejected: "urgent",
  tier_promotion: "low",
  system: "low",
};

export function getPriority(eventType: NotificationEventType): NotificationPriority {
  return PRIORITY_MAP[eventType];
}
