import "server-only";
import { createOpenAI } from "@ai-sdk/openai";
import { getOpenRouterEnv } from "@/lib/server/env";

export const OPENROUTER_MODEL = "openai/gpt-4o-mini";

export function getOpenRouterClient() {
  const { OPENROUTER_API_KEY } = getOpenRouterEnv();

  return createOpenAI({
    baseURL: "https://openrouter.ai/api/v1",
    apiKey: OPENROUTER_API_KEY,
  });
}
