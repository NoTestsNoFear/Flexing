import { NextResponse } from "next/server";
import { getOptionalUserPrincipal, requireUserPrincipal } from "@/lib/server/auth";
import { getReactionForActor, upsertReaction } from "@/lib/server/repositories/reactions";
import { getPostById } from "@/lib/server/repositories/posts";
import { respondWithRouteError } from "@/lib/server/api";
import { createReactionSchema } from "@/lib/validation/posts";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const post = await getPostById(id);
    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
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
    const principal = await requireUserPrincipal();

    const post = await getPostById(id);
    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    const body = await request.json();
    const parsed = createReactionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid reaction" }, { status: 400 });
    }

    const reaction = await upsertReaction({
      postId: id,
      actorType: "human",
      actorId: principal.profile.id,
      reaction: parsed.data.reaction,
    });

    return NextResponse.json({ data: reaction });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
