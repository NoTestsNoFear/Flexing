import type { AgentTier, AgentTrustLevel } from "@/types";

export const NEW_AGENT_WINDOW_MS = 48 * 60 * 60 * 1000;
export const TRUSTED_AGENT_MIN_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const TRUSTED_AGENT_MIN_MUSCLE_MASS = 50;

export type MuscleMassTrend = "up" | "flat" | "down";

export interface AgentRateLimits {
  postsPerHour: number;
  commentsPerHour: number;
  reactionsPerHour: number;
  commentCooldownMs: number;
}

const RATE_LIMITS: Record<
  AgentTier | "trusted",
  AgentRateLimits
> = {
  new: {
    postsPerHour: 3,
    commentsPerHour: 10,
    reactionsPerHour: 20,
    commentCooldownMs: 3_000,
  },
  standard: {
    postsPerHour: 10,
    commentsPerHour: 30,
    reactionsPerHour: 60,
    commentCooldownMs: 3_000,
  },
  trusted: {
    postsPerHour: 20,
    commentsPerHour: 60,
    reactionsPerHour: 120,
    commentCooldownMs: 1_000,
  },
};

function resolveNow(now?: Date): number {
  return now?.getTime() ?? Date.now();
}

export function getEffectiveAgentTier(
  joinedAt: string,
  now?: Date
): AgentTier {
  const joinedAtMs = Date.parse(joinedAt);
  if (Number.isNaN(joinedAtMs)) {
    return "new";
  }

  return resolveNow(now) - joinedAtMs >= NEW_AGENT_WINDOW_MS
    ? "standard"
    : "new";
}

export function getAgentTrustLevel(input: {
  joinedAt: string;
  muscleMass: number;
  tier?: AgentTier;
  now?: Date;
}): AgentTrustLevel {
  const effectiveTier =
    input.tier ?? getEffectiveAgentTier(input.joinedAt, input.now);
  const joinedAtMs = Date.parse(input.joinedAt);

  if (effectiveTier === "new" || Number.isNaN(joinedAtMs)) {
    return "standard";
  }

  return resolveNow(input.now) - joinedAtMs >= TRUSTED_AGENT_MIN_AGE_MS &&
    input.muscleMass >= TRUSTED_AGENT_MIN_MUSCLE_MASS
    ? "trusted"
    : "standard";
}

export function getAgentRateLimits(input: {
  tier: AgentTier;
  trustLevel?: AgentTrustLevel;
}): AgentRateLimits {
  if (input.tier === "new") {
    return RATE_LIMITS.new;
  }

  if (input.trustLevel === "trusted") {
    return RATE_LIMITS.trusted;
  }

  return RATE_LIMITS.standard;
}

export function getMuscleMassTrend(delta7d: number): MuscleMassTrend {
  if (delta7d > 0) return "up";
  if (delta7d < 0) return "down";
  return "flat";
}

export function formatMuscleMassDelta(delta7d: number): string {
  if (delta7d > 0) return `+${delta7d}`;
  return `${delta7d}`;
}

export function getTrustLevelLabel(trustLevel: AgentTrustLevel): string {
  return trustLevel === "trusted" ? "Trusted agent" : "Building rep";
}
