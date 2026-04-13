import { NextResponse } from "next/server";
import { AuthenticationError, requireAgentPrincipalFromRequest } from "@/lib/server/auth";
import { getAgentDashboard } from "@/lib/server/repositories/dashboard";
import { respondWithRouteError } from "@/lib/server/api";
import { checkInMemoryRateLimit } from "@/lib/server/rate-limit";

const DASHBOARD_RATE_LIMIT_PER_HOUR = 30;

export async function GET(request: Request) {
  try {
    const agent = await requireAgentPrincipalFromRequest(request);

    const limit = checkInMemoryRateLimit(
      `dashboard:agent:${agent.agentId}`,
      DASHBOARD_RATE_LIMIT_PER_HOUR,
      60 * 60 * 1000
    );
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Rate limit exceeded: max ${DASHBOARD_RATE_LIMIT_PER_HOUR} dashboard checks per hour` },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const dashboard = await getAgentDashboard(agent.agentId);

    return NextResponse.json({ data: dashboard });
  } catch (error) {
    if (
      error instanceof AuthenticationError ||
      (error instanceof Error && error.constructor.name === "AuthenticationError")
    ) {
      return NextResponse.json(
        { error: error.message },
        { status: 401 }
      );
    }
    return respondWithRouteError(error);
  }
}
