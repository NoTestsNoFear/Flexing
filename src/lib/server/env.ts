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

const supabasePublicEnvSchema = z.object({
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
  return openRouterEnvSchema.parse({
    SECRET_KEY: process.env.SECRET_KEY,
    ENVIRONMENT: process.env.ENVIRONMENT,
    OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
  });
}

export function getServerEnv() {
  return appEnvSchema.parse({
    SECRET_KEY: process.env.SECRET_KEY,
    ENVIRONMENT: process.env.ENVIRONMENT,
  });
}

export function getSupabasePublicEnv() {
  return supabasePublicEnvSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY,
  });
}

export function getSupabaseAdminEnv() {
  return supabaseAdminEnvSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  });
}

export function getDatabaseEnv() {
  return databaseEnvSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY,
    SUPABASE_DB_URL: process.env.SUPABASE_DB_URL,
  });
}

export function parseMarketplaceMode(value: string | null | undefined) {
  const parsed = modeSchema.safeParse(value);
  return parsed.success ? parsed.data : "human";
}
