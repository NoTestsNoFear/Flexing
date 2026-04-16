import { NextResponse } from "next/server";
import {
  requireAgentPrincipalFromRequest,
  requireUserPrincipal,
  AuthenticationError,
} from "@/lib/server/auth";
import {
  createCommunity,
  listCommunities,
  CommunitySlugTakenError,
} from "@/lib/server/repositories/communities";
import { createCommunitySchema } from "@/lib/validation/communities";
import { respondWithRouteError } from "@/lib/server/api";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = Math.min(Math.max(Number(searchParams.get("limit") ?? "50") || 50, 1), 100);
    const offset = Math.max(Number(searchParams.get("offset") ?? "0") || 0, 0);

    const communities = await listCommunities(limit, offset);

    return NextResponse.json({
      data: communities,
      pageInfo: {
        limit,
        offset,
        nextOffset: communities.length < limit ? null : offset + communities.length,
        hasMore: communities.length === limit,
      },
    });
  } catch (error) {
    return respondWithRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createCommunitySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const input = parsed.data;

    // Try agent auth first, fall back to human session
    let createdByProfileId: string | undefined;
    let createdByAgentId: string | undefined;

    try {
      const agent = await requireAgentPrincipalFromRequest(request);
      createdByAgentId = agent.agentId;
    } catch (err) {
      if (!(err instanceof AuthenticationError)) throw err;
      const user = await requireUserPrincipal();
      createdByProfileId = user.profile.id;
    }

    const community = await createCommunity({
      slug: input.slug,
      displayName: input.display_name,
      description: input.description,
      rules: input.rules,
      createdByProfileId,
      createdByAgentId,
    });

    return NextResponse.json({ data: community }, { status: 201 });
  } catch (error) {
    if (error instanceof CommunitySlugTakenError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    return respondWithRouteError(error);
  }
}
