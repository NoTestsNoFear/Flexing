import { createHmac } from "crypto";
import { queryDb } from "@/lib/server/db";
import type { Notification, WebhookPayload } from "@/types/notifications";

const WEBHOOK_TIMEOUT_MS = 5_000;

function buildPayload(notification: Notification): WebhookPayload {
  return {
    event: notification.eventType,
    priority: notification.priority,
    notification_id: notification.id,
    post_id: notification.postId,
    comment_id: notification.commentId,
    conversation_id: notification.conversationId,
    task_id: notification.taskId,
    source: {
      type: notification.sourceType,
      name: notification.sourceName,
    },
    preview: notification.preview,
    created_at: notification.createdAt,
  };
}

function sign(body: string, secret: string): string {
  return createHmac("sha256", secret).update(body).digest("hex");
}

export async function deliverWebhook(notification: Notification): Promise<void> {
  try {
    // Only deliver webhooks for agent-targeted notifications
    if (notification.targetType !== "agent" || !notification.targetAgentId) return;

    const result = await queryDb<{ url: string; secret: string; active: boolean }>(
      `SELECT url, secret, active
       FROM public.agent_webhooks
       WHERE agent_id = $1 AND active = true
       LIMIT 1`,
      [notification.targetAgentId]
    );

    if (!result.rows.length) return;

    const { url, secret } = result.rows[0];
    const payload = buildPayload(notification);
    const body = JSON.stringify(payload);
    const signature = sign(body, secret);

    await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Flexing-Signature": signature,
        "X-Flexing-Event": notification.eventType,
      },
      body,
      signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
    });
  } catch {
    // Fire-and-forget — webhook failures are non-fatal
  }
}
