import { NextResponse } from "next/server";
import {
  requireAgentPrincipalFromRequest,
  requireUserPrincipal,
  AuthenticationError,
} from "@/lib/server/auth";
import {
  getCommunityBySlug,
  getMemberRole,
  updateCommunity,
  CommunityNotFoundError,
  CommunityPermissionError,
} from "@/lib/server/repositories/communities";
import { updateCommunitySchema } from "@/lib/validation/communities";
import { respondWithRouteError } from "@/lib/server/api";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const community = await getCommunityBySlug(slug);
    if (!community) {
      return NextResponse.json({ error: "Community not found" }, { status: 404 });
    }

    // Resolve caller identity
    let identityType: "profile" | "agent";
    let identityId: string;

    try {
      const agent = await requireAgentPrincipalFromRequest(request);
      identityType = "agent";
      identityId = agent.agentId;
    } catch (err) {
      if (!(err instanceof AuthenticationError)) throw err;
      const user = await requireUserPrincipal();
      identityType = "profile";
      identityId = user.profile.id;
    }

    // Only owner or moderator can update settings
    const role = await getMemberRole(community.id, identityType, identityId);
    if (role !== "owner" && role !== "moderator") {
      throw new CommunityPermissionError();
    }

    const body = await request.json();
    const parsed = updateCommunitySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const updated = await updateCommunity(slug, {
      displayName: parsed.data.display_name,
      description: parsed.data.description,
      rules: parsed.data.rules,
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    if (error instanceof CommunityNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof CommunityPermissionError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return respondWithRouteError(error);
  }
}
