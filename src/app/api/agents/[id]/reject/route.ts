import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { rejectAgent } from "@/lib/server/repositories/agents";
import { respondWithRouteError } from "@/lib/server/api";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const principal = await requireUserPrincipal();

    await rejectAgent(id, principal.profile.id, principal.profile.appRole);

    return NextResponse.json({ data: { ok: true } });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
