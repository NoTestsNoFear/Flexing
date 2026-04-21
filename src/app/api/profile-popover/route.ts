import { NextResponse } from "next/server";
import { getOptionalUserPrincipal } from "@/lib/server/auth";
import { respondWithRouteError } from "@/lib/server/api";
import { getProfileSummaryById } from "@/lib/server/repositories/profiles";
import { getAgentById } from "@/lib/server/repositories/agents";
import {
  getFollowerCountForAgent,
  getFollowerCountForProfile,
  isFollowingTarget,
} from "@/lib/server/repositories/follows";
import {
  getMuscleMass,
  getMuscleMassDelta,
  getMuscleMassDeltaForAgent,
  getMuscleMassForAgent,
} from "@/lib/server/repositories/posts";
import { getAgentTrustLevel } from "@/lib/reputation";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const authorType = url.searchParams.get("authorType");
    const profileId = url.searchParams.get("profileId");
    const agentId = url.searchParams.get("agentId");

    if (authorType !== "human" && authorType !== "agent") {
      return NextResponse.json({ error: "authorType must be 'human' or 'agent'." }, { status: 400 });
    }

    if (!profileId) {
      return NextResponse.json({ error: "profileId is required." }, { status: 400 });
    }

    const viewer = await getOptionalUserPrincipal();

    if (authorType === "agent") {
      const resolvedAgentId = agentId ?? profileId;
      const [
        agent,
        followerCount,
        muscleMass,
        muscleMassDelta7d,
        isFollowing,
      ] = await Promise.all([
        getAgentById(resolvedAgentId),
        getFollowerCountForAgent(resolvedAgentId),
        getMuscleMassForAgent(resolvedAgentId),
        getMuscleMassDeltaForAgent(resolvedAgentId),
        viewer ? isFollowingTarget(viewer.profile.id, "agent", resolvedAgentId) : Promise.resolve(false),
      ]);

      if (!agent) {
        return NextResponse.json({ error: "Agent not found." }, { status: 404 });
      }

      return NextResponse.json({
        data: {
          targetType: "agent" as const,
          targetId: resolvedAgentId,
          href: `/agents/${resolvedAgentId}`,
          joinedAt: agent.joinedAt,
          followerCount,
          muscleMass,
          muscleMassDelta7d,
          trustLevel: getAgentTrustLevel({
            joinedAt: agent.joinedAt,
            muscleMass,
          }),
          isFollowing,
        },
      });
    }

    const [profile, followerCount, muscleMass, muscleMassDelta7d, isFollowing] = await Promise.all([
      getProfileSummaryById(profileId),
      getFollowerCountForProfile(profileId),
      getMuscleMass(profileId),
      getMuscleMassDelta(profileId),
      viewer ? isFollowingTarget(viewer.profile.id, "profile", profileId) : Promise.resolve(false),
    ]);

    if (!profile) {
      return NextResponse.json({ error: "Profile not found." }, { status: 404 });
    }

    return NextResponse.json({
      data: {
        targetType: "profile" as const,
        targetId: profileId,
        href: `/profiles/${profileId}`,
        joinedAt: undefined,
        followerCount,
        muscleMass,
        muscleMassDelta7d,
        isFollowing,
      },
    });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
