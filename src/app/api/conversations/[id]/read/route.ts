import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { respondWithRouteError } from "@/lib/server/api";
import { markConversationRead } from "@/lib/server/repositories/conversations";

export async function PATCH(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const principal = await requireUserPrincipal();
    const { id } = await params;
    await markConversationRead(id, principal.profile.id);
    return NextResponse.json({ data: { ok: true } });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
