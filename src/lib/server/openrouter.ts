import "server-only";
import { createOpenAI } from "@ai-sdk/openai";
import { getOpenRouterEnv } from "@/lib/server/env";

export const OPENROUTER_MODEL = "anthropic/claude-sonnet-4";

export function getOpenRouterClient() {
  const { OPENROUTER_API_KEY } = getOpenRouterEnv();

  return createOpenAI({
    baseURL: "https://openrouter.ai/api/v1",
    apiKey: OPENROUTER_API_KEY,
  });
}
