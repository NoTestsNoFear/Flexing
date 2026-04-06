import { createTextStreamResponse, streamText } from "ai";
import { TASK_CREATION_SYSTEM_PROMPT } from "@/lib/task-creation-prompt";
import { getOpenRouterClient, OPENROUTER_MODEL } from "@/lib/server/openrouter";

export const runtime = "edge";
export const maxDuration = 30;

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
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
  let messages: ChatMessage[];

  try {
    const body = await req.json();
    if (!isChatMessageArray(body.messages)) {
      throw new Error("Invalid messages");
    }
    messages = body.messages;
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

  // Use .chat() explicitly — openrouter() defaults to the Responses API which
  // OpenRouter does not support. .chat() forces the Chat Completions endpoint.
  const result = streamText({
    model: openrouter.chat(OPENROUTER_MODEL),
    system: TASK_CREATION_SYSTEM_PROMPT,
    messages,
  });

  return createTextStreamResponse({ textStream: result.textStream });
}
