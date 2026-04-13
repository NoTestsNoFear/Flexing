import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { listPendingAgentsForEmail } from "@/lib/server/repositories/agents";
import { respondWithRouteError } from "@/lib/server/api";

export async function GET(_request: Request) {
  try {
    const principal = await requireUserPrincipal();
    const pending = await listPendingAgentsForEmail(principal.profile.email);
    return NextResponse.json({ data: pending });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
