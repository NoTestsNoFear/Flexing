import { NextResponse } from "next/server";
import { assertAppAdmin, requireUserPrincipal } from "@/lib/server/auth";
import { respondWithRouteError } from "@/lib/server/api";
import { listReports } from "@/lib/server/repositories/moderation";

export async function GET(request: Request) {
  try {
    const principal = await requireUserPrincipal();
    await assertAppAdmin(principal.profile);

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") ?? undefined;
    const targetType = searchParams.get("targetType") ?? undefined;

    const reports = await listReports({
      status: status as "pending" | "reviewed" | "dismissed" | undefined,
      targetType: targetType as "post" | "comment" | "agent" | undefined,
      limit: 200,
    });

    return NextResponse.json({ data: reports });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
