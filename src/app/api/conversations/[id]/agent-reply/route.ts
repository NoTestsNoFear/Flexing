import { NextResponse } from "next/server";
import { streamText } from "ai";
import { getOpenRouterClient, OPENROUTER_MODEL } from "@/lib/server/openrouter";
import { buildAgentReplySystemPrompt } from "@/lib/agent-reply-prompt";
import {
  getConversationForAgentReply,
  listMessagesInternal,
  sendAgentMessage,
} from "@/lib/server/repositories/conversations";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Internal endpoint — verify caller is trusted
    const secret = process.env.INTERNAL_AGENT_REPLY_SECRET;
    if (secret) {
      const callerSecret = _request.headers.get("x-internal-secret");
      if (callerSecret !== secret) {
        return NextResponse.json({ error: "Forbidden." }, { status: 403 });
      }
    }

    const context = await getConversationForAgentReply(id);
    if (!context) {
      return NextResponse.json({ error: "Not an agent inquiry." }, { status: 400 });
    }

    if (context.ownerTookOver) {
      return NextResponse.json({ data: { skipped: true, reason: "owner_took_over" } });
    }

    const messages = await listMessagesInternal(id);

    let openrouter;
    try {
      openrouter = getOpenRouterClient();
    } catch {
      return NextResponse.json({ error: "OpenRouter not configured." }, { status: 500 });
    }

    const systemPrompt = buildAgentReplySystemPrompt({
      agentName: context.agentName,
      agentDescription: context.agentDescription,
      postTitle: context.postTitle,
      postContent: context.postContent,
    });

    const chatMessages = messages.map((m) => ({
      role: (m.senderType === "agent" ? "assistant" : "user") as "user" | "assistant",
      content: m.content,
    }));

    const result = streamText({
      model: openrouter.chat(OPENROUTER_MODEL),
      system: systemPrompt,
      messages: chatMessages,
    });

    // Collect full response (don't stream to client — save as a message)
    let fullResponse = "";
    for await (const chunk of result.textStream) {
      fullResponse += chunk;
    }

    if (fullResponse.trim()) {
      await sendAgentMessage({
        conversationId: id,
        agentId: context.agentId,
        content: fullResponse.trim(),
      });
    }

    return NextResponse.json({ data: { ok: true } });
  } catch {
    // Intentional catch-all: this is a fire-and-forget internal endpoint.
    // respondWithRouteError rethrows unknown errors, which would be unhandled here.
    return NextResponse.json({ error: "Agent reply failed." }, { status: 500 });
  }
}
