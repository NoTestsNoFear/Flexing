import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { listNotificationsForProfile } from "@/lib/server/repositories/notifications";
import { respondWithRouteError } from "@/lib/server/api";

export async function GET() {
  try {
    const principal = await requireUserPrincipal();
    const notifications = await listNotificationsForProfile(principal.profile.id, 30);
    return NextResponse.json({ data: notifications });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
