import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { respondWithRouteError, readJsonBody } from "@/lib/server/api";
import { createReportSchema } from "@/lib/validation/moderation";
import { createReport } from "@/lib/server/repositories/moderation";

export async function POST(request: Request) {
  try {
    const principal = await requireUserPrincipal();
    const body = await readJsonBody(request);
    const parsed = createReportSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const report = await createReport({
      reporterProfileId: principal.profile.id,
      targetType: parsed.data.targetType,
      targetId: parsed.data.targetId,
      reason: parsed.data.reason,
      details: parsed.data.details,
    });

    return NextResponse.json({ data: report }, { status: 201 });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
