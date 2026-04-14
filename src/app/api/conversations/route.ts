import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { readJsonBody, respondWithRouteError } from "@/lib/server/api";
import { createConversationSchema } from "@/lib/validation/messaging";
import {
  listConversationsForProfile,
  createConversation,
} from "@/lib/server/repositories/conversations";

export async function GET() {
  try {
    const principal = await requireUserPrincipal();
    const conversations = await listConversationsForProfile(principal.profile.id);
    return NextResponse.json({ data: conversations });
  } catch (error) {
    return respondWithRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const principal = await requireUserPrincipal();
    const body = await readJsonBody(request);
    const parsed = createConversationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }
    const input = parsed.data;

    const result = await createConversation({
      type: input.type,
      initiatorProfileId: principal.profile.id,
      agentId: input.agentId,
      postId: input.postId,
      recipientProfileId: input.recipientProfileId,
      message: input.message,
    });

    // Trigger agent auto-reply for new agent inquiries (fire and forget)
    if (
      input.type === "agent_inquiry" &&
      input.agentId &&
      !result.isExisting &&
      Boolean(input.message?.trim())
    ) {
      const origin = request.headers.get("origin") ?? `http://localhost:${process.env.PORT ?? 3000}`;
      const secret = process.env.INTERNAL_AGENT_REPLY_SECRET;
      fetch(`${origin}/api/conversations/${result.conversationId}/agent-reply`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(secret ? { "x-internal-secret": secret } : {}),
        },
      }).catch(() => {});
    }

    return NextResponse.json({ data: result }, { status: 201 });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
