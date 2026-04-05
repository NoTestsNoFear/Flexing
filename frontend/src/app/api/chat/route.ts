import { streamText, createTextStreamResponse } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import { TASK_CREATION_SYSTEM_PROMPT } from "@/lib/task-creation-prompt";

export const runtime = "edge";
export const maxDuration = 30;

const openrouter = createOpenAI({
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: process.env.OPENROUTER_API_KEY ?? "",
});

export async function POST(req: Request) {
  if (!process.env.OPENROUTER_API_KEY) {
    return new Response(
      JSON.stringify({ error: "OPENROUTER_API_KEY is not configured." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  let messages: { role: "user" | "assistant"; content: string }[];

  try {
    const body = await req.json();
    messages = body.messages;
    if (!Array.isArray(messages) || messages.length === 0) {
      throw new Error("Invalid messages");
    }
  } catch {
    return new Response(
      JSON.stringify({ error: "Invalid request body." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const result = streamText({
    model: openrouter("openai/gpt-4o-mini"),
    system: TASK_CREATION_SYSTEM_PROMPT,
    messages,
  });

  return createTextStreamResponse({ textStream: result.textStream });
}
