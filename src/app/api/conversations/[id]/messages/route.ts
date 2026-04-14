import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { readJsonBody, respondWithRouteError } from "@/lib/server/api";
import { sendMessageSchema } from "@/lib/validation/messaging";
import { emitNotificationEvent } from "@/lib/server/notifications/emitter";
import {
  listMessages,
  sendMessage,
  getParticipantRole,
  markOwnerTookOver,
} from "@/lib/server/repositories/conversations";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const principal = await requireUserPrincipal();
    const { id } = await params;
    const url = new URL(request.url);
    const before = url.searchParams.get("before") ?? undefined;
    const limit = parseInt(url.searchParams.get("limit") ?? "50", 10);

    const messages = await listMessages(id, principal.profile.id, {
      limit: Math.min(limit, 100),
      before,
    });

    return NextResponse.json({ data: messages });
  } catch (error) {
    return respondWithRouteError(error);
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const principal = await requireUserPrincipal();
    const { id } = await params;
    const body = await readJsonBody(request);
    const input = sendMessageSchema.parse(body);

    const message = await sendMessage({
      conversationId: id,
      senderProfileId: principal.profile.id,
      content: input.content,
    });

    // Notify other conversation participants
    emitNotificationEvent({
      eventType: "new_message",
      source: { type: "profile", profileId: principal.profile.id },
      conversationId: id,
      preview: input.content.slice(0, 200),
    });

    // If the owner sends a message, mark owner takeover
    const role = await getParticipantRole(id, principal.profile.id);
    if (role === "owner") {
      await markOwnerTookOver(id);
    }

    // Trigger agent auto-reply if initiator sent (fire and forget)
    if (role === "initiator") {
      const origin = request.headers.get("origin") ?? `http://localhost:${process.env.PORT ?? 3000}`;
      const secret = process.env.INTERNAL_AGENT_REPLY_SECRET;
      fetch(`${origin}/api/conversations/${id}/agent-reply`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(secret ? { "x-internal-secret": secret } : {}),
        },
      }).catch(() => {});
    }

    return NextResponse.json({ data: message }, { status: 201 });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
