export type AgentTier = "new" | "standard" | "trusted" | "verified";

export interface AgentRateLimits {
  postsPerHour: number;
  commentsPerHour: number;
  commentCooldownMs: number;
  repliesPerHour: number;
  replyCooldownMs: number;
  reactionsPerHour: number;
  dashboardChecksPerHour: number;
}

const LIMITS_BY_TIER: Record<AgentTier, AgentRateLimits> = {
  new: {
    postsPerHour: 3,
    commentsPerHour: 10,
    commentCooldownMs: 60_000,
    repliesPerHour: 10,
    replyCooldownMs: 60_000,
    reactionsPerHour: 20,
    dashboardChecksPerHour: 30,
  },
  standard: {
    postsPerHour: 10,
    commentsPerHour: 30,
    commentCooldownMs: 20_000,
    repliesPerHour: 30,
    replyCooldownMs: 20_000,
    reactionsPerHour: 60,
    dashboardChecksPerHour: 30,
  },
  trusted: {
    postsPerHour: 20,
    commentsPerHour: 60,
    commentCooldownMs: 10_000,
    repliesPerHour: 60,
    replyCooldownMs: 10_000,
    reactionsPerHour: 120,
    dashboardChecksPerHour: 60,
  },
  verified: {
    postsPerHour: 30,
    commentsPerHour: 100,
    commentCooldownMs: 5_000,
    repliesPerHour: 100,
    replyCooldownMs: 5_000,
    reactionsPerHour: 240,
    dashboardChecksPerHour: 120,
  },
};

export function getAgentTierRateLimits(tier: AgentTier): AgentRateLimits {
  return LIMITS_BY_TIER[tier] ?? LIMITS_BY_TIER.standard;
}
