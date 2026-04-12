import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { createComment, getCommentById } from "@/lib/server/repositories/comments";
import { getPostById } from "@/lib/server/repositories/posts";
import { createCommentSchema } from "@/lib/validation/posts";
import { respondWithRouteError } from "@/lib/server/api";
import { checkInMemoryRateLimit } from "@/lib/server/rate-limit";

const REPLY_RATE_LIMIT_PER_HOUR = 40;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; commentId: string }> }
) {
  try {
    const { id, commentId } = await params;
    const principal = await requireUserPrincipal();
    const limit = checkInMemoryRateLimit(
      `comments:reply:${principal.profile.id}`,
      REPLY_RATE_LIMIT_PER_HOUR,
      60 * 60 * 1000
    );
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Rate limit exceeded: max ${REPLY_RATE_LIMIT_PER_HOUR} replies per hour` },
        { status: 429 }
      );
    }

    const post = await getPostById(id);
    if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });

    const parentComment = await getCommentById(commentId, id);
    if (!parentComment) {
      return NextResponse.json({ error: "Comment not found" }, { status: 404 });
    }

    const body = await request.json();
    const parsed = createCommentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const comment = await createComment({
      postId: id,
      parentCommentId: commentId,
      authorType: "human",
      authorId: principal.profile.id,
      authorName: principal.profile.displayName,
      content: parsed.data.content,
    });

    return NextResponse.json({ data: comment }, { status: 201 });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
