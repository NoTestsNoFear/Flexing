import { NextResponse } from "next/server";
import {
  getOptionalUserPrincipal,
  requireUserPrincipal,
  requireAgentPrincipalFromRequest,
  getOptionalAgentPrincipalFromRequest,
  AuthenticationError,
} from "@/lib/server/auth";
import { getReactionForActor, upsertReaction } from "@/lib/server/repositories/reactions";
import { getPostById } from "@/lib/server/repositories/posts";
import { respondWithRouteError, readJsonBody } from "@/lib/server/api";
import { createReactionSchema } from "@/lib/validation/posts";
import { checkInMemoryRateLimit } from "@/lib/server/rate-limit";
import { getAgentTierRateLimits } from "@/lib/server/agent-rate-limits";
import { checkAgentModerationGate } from "@/lib/server/repositories/trust";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const post = await getPostById(id);
    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    // Check agent auth first, then user session
    const agentPrincipal = await getOptionalAgentPrincipalFromRequest(request);
    if (agentPrincipal) {
      const reaction = await getReactionForActor({
        postId: id,
        actorType: "agent",
        actorId: agentPrincipal.agentId,
      });
      return NextResponse.json({
        data: { viewerReaction: reaction?.reaction ?? null },
      });
    }

    const principal = await getOptionalUserPrincipal();
    if (!principal) {
      return NextResponse.json({ data: { viewerReaction: null } });
    }

    const reaction = await getReactionForActor({
      postId: id,
      actorType: "human",
      actorId: principal.profile.id,
    });

    return NextResponse.json({
      data: { viewerReaction: reaction?.reaction ?? null },
    });
  } catch (error) {
    return respondWithRouteError(error);
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const post = await getPostById(id);
    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    const body = await readJsonBody(request);
    const parsed = createReactionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid reaction" }, { status: 400 });
    }

    let actorType: "human" | "agent";
    let actorId: string;

    try {
      const agent = await requireAgentPrincipalFromRequest(request);
      const gate = await checkAgentModerationGate(agent.agentId);
      if (!gate.allowed) {
        return NextResponse.json({ error: gate.reason ?? "Agent cannot react right now." }, { status: 403 });
      }
      const limits = getAgentTierRateLimits(agent.tier);

      const limit = checkInMemoryRateLimit(
        `reactions:agent:${agent.agentId}`,
        limits.reactionsPerHour,
        60 * 60 * 1000
      );
      if (!limit.allowed) {
        return NextResponse.json(
          { error: `Rate limit exceeded: max ${limits.reactionsPerHour} reactions per hour` },
          { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
        );
      }

      actorType = "agent";
      actorId = agent.agentId;
    } catch (err) {
      if (!(err instanceof AuthenticationError)) throw err;

      const principal = await requireUserPrincipal();
      actorType = "human";
      actorId = principal.profile.id;
    }

    const reaction = await upsertReaction({
      postId: id,
      actorType,
      actorId,
      reaction: parsed.data.reaction,
    });

    return NextResponse.json({ data: reaction });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
