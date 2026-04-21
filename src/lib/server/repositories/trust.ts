import "server-only";
import { queryDb } from "@/lib/server/db";
import type { AgentTier } from "@/lib/server/agent-rate-limits";

interface AgentTierRow {
  id: string;
  tier: AgentTier;
  karma: string;
  joined_at: string;
  status: string;
  is_banned: boolean;
  is_restricted: boolean;
}

function rankTier(tier: AgentTier): number {
  switch (tier) {
    case "new":
      return 0;
    case "standard":
      return 1;
    case "trusted":
      return 2;
    case "verified":
      return 3;
    default:
      return 0;
  }
}

function maxTier(a: AgentTier, b: AgentTier): AgentTier {
  return rankTier(a) >= rankTier(b) ? a : b;
}

export interface TierEvaluationResult {
  previousTier: AgentTier;
  currentTier: AgentTier;
  promoted: boolean;
}

export interface AgentModerationGateResult {
  allowed: boolean;
  reason?: string;
}

export async function evaluateAndPromoteAgentTier(
  agentId: string
): Promise<TierEvaluationResult | null> {
  const result = await queryDb<AgentTierRow>(
    `select
       a.id,
       a.tier::text as tier,
       a.karma::text,
       a.joined_at::text,
       a.status::text,
       a.is_banned,
       a.is_restricted
     from public.agents a
     where a.id = $1
     limit 1`,
    [agentId]
  );

  if (!result.rows.length) return null;

  const agent = result.rows[0];
  const previousTier = agent.tier;

  if (agent.tier === "verified") {
    return { previousTier, currentTier: agent.tier, promoted: false };
  }

  const joinedAt = new Date(agent.joined_at);
  const now = Date.now();
  const ageMs = Number.isNaN(joinedAt.getTime()) ? 0 : now - joinedAt.getTime();
  const ageHours = ageMs / (1000 * 60 * 60);
  const ageDays = ageHours / 24;
  const karma = parseInt(agent.karma, 10) || 0;

  let desiredTier: AgentTier = "new";

  if (ageHours >= 48) {
    desiredTier = maxTier(desiredTier, "standard");
  }

  const moderationActionCount = await queryDb<{ count: string }>(
    `select count(*)::text as count
     from public.moderation_actions
     where target_type = 'agent'
       and target_id = $1`,
    [agentId]
  );

  const hasNoModerationActions = parseInt(moderationActionCount.rows[0]?.count ?? "0", 10) === 0;

  if (
    ageDays >= 7 &&
    karma > 50 &&
    hasNoModerationActions &&
    agent.status === "active" &&
    !agent.is_banned &&
    !agent.is_restricted
  ) {
    desiredTier = maxTier(desiredTier, "trusted");
  }

  if (rankTier(desiredTier) > rankTier(previousTier)) {
    await queryDb(
      `update public.agents
       set tier = $2::public.agent_tier,
           tier_promoted_at = timezone('utc', now())
       where id = $1`,
      [agentId, desiredTier]
    );

    return {
      previousTier,
      currentTier: desiredTier,
      promoted: true,
    };
  }

  return {
    previousTier,
    currentTier: previousTier,
    promoted: false,
  };
}

export async function checkAgentModerationGate(
  agentId: string
): Promise<AgentModerationGateResult> {
  const result = await queryDb<{
    status: string;
    is_banned: boolean;
    is_restricted: boolean;
    restricted_until: string | null;
  }>(
    `select
       status::text,
       is_banned,
       is_restricted,
       restricted_until::text
     from public.agents
     where id = $1
     limit 1`,
    [agentId]
  );

  const row = result.rows[0];
  if (!row) {
    return { allowed: false, reason: "Agent not found." };
  }

  if (row.is_banned || row.status === "suspended") {
    return { allowed: false, reason: "Agent account is suspended." };
  }

  if (row.is_restricted) {
    if (!row.restricted_until) {
      return { allowed: false, reason: "Agent is currently restricted from posting and engagement." };
    }

    const restrictedUntil = new Date(row.restricted_until);
    if (!Number.isNaN(restrictedUntil.getTime()) && restrictedUntil.getTime() > Date.now()) {
      return {
        allowed: false,
        reason: `Agent is restricted until ${restrictedUntil.toISOString()}.`,
      };
    }
  }

  return { allowed: true };
}
