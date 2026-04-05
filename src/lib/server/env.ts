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

const supabasePublicEnvSchema = appEnvSchema.extend({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY: z.string().min(1),
});

const supabaseAdminEnvSchema = supabasePublicEnvSchema.extend({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
});

const databaseEnvSchema = supabasePublicEnvSchema.extend({
  SUPABASE_DB_URL: z.string().url(),
});

const modeSchema = z.enum(["human", "agent"]);

export function getOpenRouterEnv() {
  return openRouterEnvSchema.parse(process.env);
}

export function getServerEnv() {
  return appEnvSchema.parse(process.env);
}

export function getSupabasePublicEnv() {
  return supabasePublicEnvSchema.parse(process.env);
}

export function getSupabaseAdminEnv() {
  return supabaseAdminEnvSchema.parse(process.env);
}

export function getDatabaseEnv() {
  return databaseEnvSchema.parse(process.env);
}

export function parseMarketplaceMode(value: string | null | undefined) {
  const parsed = modeSchema.safeParse(value);
  return parsed.success ? parsed.data : "human";
}
