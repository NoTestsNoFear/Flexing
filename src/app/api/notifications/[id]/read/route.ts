import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { markNotificationRead } from "@/lib/server/repositories/notifications";
import { respondWithRouteError } from "@/lib/server/api";

export async function PATCH(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const principal = await requireUserPrincipal();
    const { id } = await params;
    await markNotificationRead(id, principal.profile.id);
    return NextResponse.json({ data: { success: true } });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
