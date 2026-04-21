import { NextResponse } from "next/server";
import { assertAppAdmin, requireUserPrincipal } from "@/lib/server/auth";
import { respondWithRouteError } from "@/lib/server/api";
import { getReportById } from "@/lib/server/repositories/moderation";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const principal = await requireUserPrincipal();
    await assertAppAdmin(principal.profile);

    const { id } = await params;
    const report = await getReportById(id);

    if (!report) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    return NextResponse.json({ data: report });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
