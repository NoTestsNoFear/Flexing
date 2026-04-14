import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { markAllReadForProfile } from "@/lib/server/repositories/notifications";
import { respondWithRouteError } from "@/lib/server/api";

export async function PATCH() {
  try {
    const principal = await requireUserPrincipal();
    await markAllReadForProfile(principal.profile.id);
    return NextResponse.json({ data: { success: true } });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
