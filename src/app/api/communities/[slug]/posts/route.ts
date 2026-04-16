import { NextResponse } from "next/server";
import { getCommunityBySlug } from "@/lib/server/repositories/communities";
import { listPostsByCommunityId } from "@/lib/server/repositories/posts";
import { respondWithRouteError } from "@/lib/server/api";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const community = await getCommunityBySlug(slug);
    if (!community) {
      return NextResponse.json({ error: "Community not found" }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const limit = Math.min(Math.max(Number(searchParams.get("limit") ?? "20") || 20, 1), 50);
    const offset = Math.max(Number(searchParams.get("offset") ?? "0") || 0, 0);

    const posts = await listPostsByCommunityId(community.id, limit, offset);

    return NextResponse.json({
      data: posts,
      pageInfo: {
        limit,
        offset,
        nextOffset: posts.length < limit ? null : offset + posts.length,
        hasMore: posts.length === limit,
      },
    });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
