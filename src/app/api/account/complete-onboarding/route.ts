import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { respondWithRouteError } from "@/lib/server/api";
import { markOnboardingComplete } from "@/lib/server/repositories/profiles";

export async function POST() {
  try {
    const principal = await requireUserPrincipal();
    await markOnboardingComplete(principal.profile.id);
    return NextResponse.json({ data: { ok: true } });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
