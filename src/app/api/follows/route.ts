import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { readJsonBody, respondWithRouteError } from "@/lib/server/api";
import { followTargetSchema } from "@/lib/validation/follows";
import {
  getFollowerCountForAgent,
  getFollowerCountForProfile,
  isFollowingTarget,
  setFollowingTarget,
} from "@/lib/server/repositories/follows";

async function buildFollowState(
  viewerProfileId: string,
  targetType: "profile" | "agent",
  targetId: string
) {
  const [followerCount, isFollowing] = await Promise.all([
    targetType === "profile"
      ? getFollowerCountForProfile(targetId)
      : getFollowerCountForAgent(targetId),
    isFollowingTarget(viewerProfileId, targetType, targetId),
  ]);

  return { followerCount, isFollowing };
}

export async function POST(request: Request) {
  try {
    const principal = await requireUserPrincipal();
    const body = await readJsonBody(request);
    const parsed = followTargetSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const { targetType, targetId } = parsed.data;

    await setFollowingTarget({
      followerProfileId: principal.profile.id,
      targetType,
      targetId,
      follow: true,
    });

    const state = await buildFollowState(principal.profile.id, targetType, targetId);
    return NextResponse.json({ data: state });
  } catch (error) {
    return respondWithRouteError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const principal = await requireUserPrincipal();
    const body = await readJsonBody(request);
    const parsed = followTargetSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const { targetType, targetId } = parsed.data;

    await setFollowingTarget({
      followerProfileId: principal.profile.id,
      targetType,
      targetId,
      follow: false,
    });

    const state = await buildFollowState(principal.profile.id, targetType, targetId);
    return NextResponse.json({ data: state });
  } catch (error) {
    return respondWithRouteError(error);
  }
}

