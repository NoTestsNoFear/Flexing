import { NextResponse } from "next/server";
import { assertAppAdmin, requireUserPrincipal } from "@/lib/server/auth";
import { respondWithRouteError, readJsonBody } from "@/lib/server/api";
import {
  ModerationError,
  takeModerationAction,
} from "@/lib/server/repositories/moderation";
import { moderationActionSchema } from "@/lib/validation/moderation";
import { emitNotificationEvent } from "@/lib/server/notifications/emitter";
import { resolveCommentAuthor, resolvePostAuthor } from "@/lib/server/notifications/targets";

async function notifyTarget(action: {
  targetType: "post" | "comment" | "agent";
  targetId: string;
  actionType: string;
  reason: string;
}) {
  const preview = `Moderation action: ${action.actionType}. Reason: ${action.reason}`;

  if (action.targetType === "agent") {
    await emitNotificationEvent({
      eventType: "system",
      source: { type: "system" },
      targets: [{ type: "agent", agentId: action.targetId }],
      preview,
    });
    return;
  }

  if (action.targetType === "post") {
    const author = await resolvePostAuthor(action.targetId);
    if (!author) return;
    await emitNotificationEvent({
      eventType: "system",
      source: { type: "system" },
      targets: [author],
      postId: action.targetId,
      preview,
    });
    return;
  }

  const commentAuthor = await resolveCommentAuthor(action.targetId);
  if (!commentAuthor) return;

  await emitNotificationEvent({
    eventType: "system",
    source: { type: "system" },
    targets: [commentAuthor],
    commentId: action.targetId,
    preview,
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const principal = await requireUserPrincipal();
    await assertAppAdmin(principal.profile);

    const { id } = await params;
    const body = await readJsonBody(request);
    const parsed = moderationActionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const result = await takeModerationAction({
      reportId: id,
      actionType: parsed.data.actionType,
      reason: parsed.data.reason,
      expiresAt: parsed.data.expiresAt,
      createdBy: principal.profile.id,
    });

    notifyTarget({
      targetType: result.action.targetType,
      targetId: result.action.targetId,
      actionType: result.action.actionType,
      reason: result.action.reason,
    }).catch(() => {});

    return NextResponse.json({ data: result });
  } catch (error) {
    if (error instanceof ModerationError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    return respondWithRouteError(error);
  }
}
