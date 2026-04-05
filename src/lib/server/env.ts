import "server-only";
import { z } from "zod";

const appEnvSchema = z.object({
  SECRET_KEY: z.string().min(1).default("changeme"),
  ENVIRONMENT: z
    .enum(["development", "test", "production"])
    .default("development"),
});

const openRouterEnvSchema = appEnvSchema.extend({
  OPENROUTER_API_KEY: z.string().min(1),
});

const supabaseAdminEnvSchema = appEnvSchema.extend({
  SUPABASE_URL: z.string().url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
});

export function getServerEnv() {
  return appEnvSchema.parse(process.env);
}

export function getOpenRouterEnv() {
  return openRouterEnvSchema.parse(process.env);
}

export function getSupabaseAdminEnv() {
  return supabaseAdminEnvSchema.parse(process.env);
}
