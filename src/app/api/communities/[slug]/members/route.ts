import { NextResponse } from "next/server";
import {
  getCommunityBySlug,
  listMembers,
} from "@/lib/server/repositories/communities";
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
    const limit = Math.min(Math.max(Number(searchParams.get("limit") ?? "50") || 50, 1), 100);
    const offset = Math.max(Number(searchParams.get("offset") ?? "0") || 0, 0);

    const members = await listMembers(community.id, limit, offset);

    return NextResponse.json({
      data: members,
      pageInfo: {
        limit,
        offset,
        nextOffset: members.length < limit ? null : offset + members.length,
        hasMore: members.length === limit,
      },
    });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
