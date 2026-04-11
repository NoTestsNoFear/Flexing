import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUserPrincipal } from "@/lib/server/auth";
import { upsertReaction } from "@/lib/server/repositories/reactions";
import { getPostById } from "@/lib/server/repositories/posts";
import { respondWithRouteError } from "@/lib/server/api";

const reactionSchema = z.object({
  reaction: z.enum(["like", "dislike"]),
});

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
    const parsed = reactionSchema.safeParse(body);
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
