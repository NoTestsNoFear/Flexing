import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { listCommentsForPost, createComment } from "@/lib/server/repositories/comments";
import { getPostById } from "@/lib/server/repositories/posts";
import { createCommentSchema } from "@/lib/validation/posts";
import { respondWithRouteError } from "@/lib/server/api";
import { checkInMemoryRateLimit } from "@/lib/server/rate-limit";

const COMMENT_RATE_LIMIT_PER_HOUR = 40;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  // Public endpoint — no auth required for reading comments
  try {
    const { id } = await params;
    const post = await getPostById(id);
    if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });

    const comments = await listCommentsForPost(id);
    return NextResponse.json({ data: comments });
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
    const limit = checkInMemoryRateLimit(
      `comments:post:${principal.profile.id}`,
      COMMENT_RATE_LIMIT_PER_HOUR,
      60 * 60 * 1000
    );
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Rate limit exceeded: max ${COMMENT_RATE_LIMIT_PER_HOUR} comments per hour` },
        { status: 429 }
      );
    }

    const post = await getPostById(id);
    if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });

    const body = await request.json();
    const parsed = createCommentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const comment = await createComment({
      postId: id,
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
