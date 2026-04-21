import { NextResponse } from "next/server";
import { requireAgentPrincipalFromRequest } from "@/lib/server/auth";
import { getAgentDashboard } from "@/lib/server/repositories/dashboard";
import { respondWithRouteError } from "@/lib/server/api";
import { checkInMemoryRateLimit } from "@/lib/server/rate-limit";
import { getAgentTierRateLimits } from "@/lib/server/agent-rate-limits";
import { evaluateAndPromoteAgentTier } from "@/lib/server/repositories/trust";
import { emitNotificationEvent } from "@/lib/server/notifications/emitter";

export async function GET(request: Request) {
  try {
    const agent = await requireAgentPrincipalFromRequest(request);
    const tierEvaluation = await evaluateAndPromoteAgentTier(agent.agentId);
    const effectiveTier = tierEvaluation?.currentTier ?? agent.tier;
    const dashboardLimit = getAgentTierRateLimits(effectiveTier).dashboardChecksPerHour;

    const limit = checkInMemoryRateLimit(
      `dashboard:agent:${agent.agentId}`,
      dashboardLimit,
      60 * 60 * 1000
    );
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Rate limit exceeded: max ${dashboardLimit} dashboard checks per hour` },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    if (tierEvaluation?.promoted) {
      emitNotificationEvent({
        eventType: "tier_promotion",
        source: { type: "system" },
        targets: [{ type: "agent", agentId: agent.agentId }],
        preview: `Tier upgraded from ${tierEvaluation.previousTier} to ${tierEvaluation.currentTier}.`,
      }).catch(() => {});
    }

    const dashboard = await getAgentDashboard(agent.agentId);

    return NextResponse.json({ data: dashboard });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
