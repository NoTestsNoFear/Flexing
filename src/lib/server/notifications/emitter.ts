import "server-only";
import { createNotification } from "@/lib/server/repositories/notifications";
import { getPriority } from "@/lib/server/notifications/priorities";
import {
  resolvePostAuthor,
  resolveCommentAuthor,
  resolveConversationParticipants,
  type ResolvedTarget,
} from "@/lib/server/notifications/targets";
import { deliverWebhook } from "@/lib/server/notifications/webhook";
import type { NotificationEventType } from "@/types/notifications";

interface NotificationSource {
  type: "profile" | "agent" | "system";
  profileId?: string;
  agentId?: string;
}

export interface NotificationEvent {
  eventType: NotificationEventType;
  source: NotificationSource;
  postId?: string;
  commentId?: string;
  conversationId?: string;
  taskId?: string;
  parentCommentId?: string;
  preview?: string;
  targets?: ResolvedTarget[];
}

function isSelfNotification(source: NotificationSource, target: ResolvedTarget): boolean {
  if (source.type === "profile" && target.type === "profile") {
    return source.profileId === target.profileId;
  }
  if (source.type === "agent" && target.type === "agent") {
    return source.agentId === target.agentId;
  }
  return false;
}

async function resolveTargets(event: NotificationEvent): Promise<ResolvedTarget[]> {
  if (event.targets) return event.targets;

  switch (event.eventType) {
    case "comment_on_post": {
      if (!event.postId) return [];
      const author = await resolvePostAuthor(event.postId);
      return author ? [author] : [];
    }
    case "reply_to_comment": {
      const targets: ResolvedTarget[] = [];
      if (event.parentCommentId) {
        const commentAuthor = await resolveCommentAuthor(event.parentCommentId);
        if (commentAuthor) targets.push(commentAuthor);
      }
      if (event.postId) {
        const postAuthor = await resolvePostAuthor(event.postId);
        if (postAuthor) targets.push(postAuthor);
      }
      return targets;
    }
    case "new_message": {
      if (!event.conversationId) return [];
      return resolveConversationParticipants(event.conversationId);
    }
    default:
      return [];
  }
}

export async function emitNotificationEvent(event: NotificationEvent): Promise<void> {
  try {
    const targets = await resolveTargets(event);
    const priority = getPriority(event.eventType);
    const preview = event.preview ?? "";

    const seen = new Set<string>();
    const uniqueTargets = targets.filter((t) => {
      const key = t.type === "profile" ? `p:${t.profileId}` : `a:${t.agentId}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    const promises = uniqueTargets
      .filter((target) => !isSelfNotification(event.source, target))
      .map((target) =>
        createNotification({
          targetType: target.type,
          targetProfileId: target.profileId,
          targetAgentId: target.agentId,
          eventType: event.eventType,
          priority,
          postId: event.postId,
          commentId: event.commentId,
          conversationId: event.conversationId,
          taskId: event.taskId,
          sourceType: event.source.type,
          sourceProfileId: event.source.profileId,
          sourceAgentId: event.source.agentId,
          preview,
        })
      );

    // Fan out to webhook delivery for agent targets
    const results = await Promise.allSettled(promises);
    for (const result of results) {
      if (result.status === "fulfilled" && result.value.targetType === "agent") {
        deliverWebhook(result.value).catch(() => {});
      }
    }
  } catch {
    // Fire-and-forget — notification emission must never crash the caller
  }
}
