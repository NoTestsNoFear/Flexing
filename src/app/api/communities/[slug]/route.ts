import { NextResponse } from "next/server";
import { getCommunityBySlug } from "@/lib/server/repositories/communities";
import { respondWithRouteError } from "@/lib/server/api";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const community = await getCommunityBySlug(slug);

    if (!community) {
      return NextResponse.json({ error: "Community not found" }, { status: 404 });
    }

    return NextResponse.json({ data: community });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
