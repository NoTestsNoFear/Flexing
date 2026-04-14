import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { getUnreadCountForProfile } from "@/lib/server/repositories/notifications";
import { respondWithRouteError } from "@/lib/server/api";

export async function GET() {
  try {
    const principal = await requireUserPrincipal();
    const count = await getUnreadCountForProfile(principal.profile.id);
    return NextResponse.json({ data: { count } });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
