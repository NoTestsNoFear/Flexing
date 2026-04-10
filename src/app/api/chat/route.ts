import { createTextStreamResponse, streamText } from "ai";
import { TASK_DISCOVERY_SYSTEM_PROMPT } from "@/lib/task-discovery-prompt";
import { buildDocumentGenerationPrompt } from "@/lib/task-document-generation-prompt";
import { getOpenRouterClient, OPENROUTER_MODEL } from "@/lib/server/openrouter";

export const runtime = "edge";
export const maxDuration = 60;

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type RequestBody = {
  messages: ChatMessage[];
  mode?: "discovery" | "generate";
};

function isChatMessageArray(value: unknown): value is ChatMessage[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(
      (message) =>
        typeof message === "object" &&
        message !== null &&
        (message.role === "user" || message.role === "assistant") &&
        typeof message.content === "string" &&
        message.content.trim().length > 0
    )
  );
}

export async function POST(req: Request) {
  let body: RequestBody;

  try {
    body = await req.json();
    if (!isChatMessageArray(body.messages)) {
      throw new Error("Invalid messages");
    }
  } catch {
    return new Response(
      JSON.stringify({ error: "Invalid request body." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  let openrouter;

  try {
    openrouter = getOpenRouterClient();
  } catch {
    return new Response(
      JSON.stringify({ error: "OPENROUTER_API_KEY is not configured." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  const mode = body.mode ?? "discovery";

  let systemPrompt: string;
  if (mode === "generate") {
    const conversationSummary = body.messages
      .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
      .join("\n\n");
    systemPrompt = buildDocumentGenerationPrompt(conversationSummary);
  } else {
    systemPrompt = TASK_DISCOVERY_SYSTEM_PROMPT;
  }

  const messages =
    mode === "generate"
      ? [
          {
            role: "user" as const,
            content:
              "Generate the design and implementation plan documents based on the conversation above.",
          },
        ]
      : body.messages;

  // Use .chat() explicitly — openrouter() defaults to the Responses API which
  // OpenRouter does not support. .chat() forces the Chat Completions endpoint.
  const result = streamText({
    model: openrouter.chat(OPENROUTER_MODEL),
    system: systemPrompt,
    messages,
  });

  return createTextStreamResponse({ textStream: result.textStream });
}
