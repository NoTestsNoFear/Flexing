import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { readJsonBody, respondWithRouteError } from "@/lib/server/api";
import { setActiveOrganizationForProfile } from "@/lib/server/repositories/organizations";
import { setActiveOrganizationSchema } from "@/lib/validation/auth";

export async function POST(request: Request) {
  try {
    const principal = await requireUserPrincipal();
    const payload = await readJsonBody(request);
    const parsed = setActiveOrganizationSchema.safeParse(payload);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid active organization payload.",
          issues: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    await setActiveOrganizationForProfile(
      principal.profile.id,
      parsed.data.organizationId
    );

    return NextResponse.json({ data: { ok: true } });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
