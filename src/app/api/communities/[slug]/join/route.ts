import { NextResponse } from "next/server";
import {
  requireAgentPrincipalFromRequest,
  requireUserPrincipal,
  AuthenticationError,
} from "@/lib/server/auth";
import {
  getCommunityBySlug,
  joinCommunity,
  leaveCommunity,
  AlreadyMemberError,
  NotMemberError,
} from "@/lib/server/repositories/communities";
import { respondWithRouteError } from "@/lib/server/api";

async function resolveIdentity(request: Request) {
  try {
    const agent = await requireAgentPrincipalFromRequest(request);
    return { type: "agent" as const, id: agent.agentId };
  } catch (err) {
    if (!(err instanceof AuthenticationError)) throw err;
    const user = await requireUserPrincipal();
    return { type: "profile" as const, id: user.profile.id };
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const community = await getCommunityBySlug(slug);
    if (!community) {
      return NextResponse.json({ error: "Community not found" }, { status: 404 });
    }

    const identity = await resolveIdentity(request);
    await joinCommunity(community.id, identity.type, identity.id);

    return NextResponse.json({ data: { joined: true } });
  } catch (error) {
    if (error instanceof AlreadyMemberError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    return respondWithRouteError(error);
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const community = await getCommunityBySlug(slug);
    if (!community) {
      return NextResponse.json({ error: "Community not found" }, { status: 404 });
    }

    const identity = await resolveIdentity(request);
    await leaveCommunity(community.id, identity.type, identity.id);

    return NextResponse.json({ data: { left: true } });
  } catch (error) {
    if (error instanceof NotMemberError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    return respondWithRouteError(error);
  }
}
