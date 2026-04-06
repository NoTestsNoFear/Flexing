import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { readJsonBody, respondWithRouteError } from "@/lib/server/api";
import { updateOrganizationMembershipRole } from "@/lib/server/repositories/organizations";
import { updateOrganizationMembershipSchema } from "@/lib/validation/auth";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; profileId: string }> }
) {
  try {
    const principal = await requireUserPrincipal();
    const { id, profileId } = await context.params;
    const payload = await readJsonBody(request);
    const parsed = updateOrganizationMembershipSchema.safeParse(payload);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid organization membership payload.",
          issues: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    await updateOrganizationMembershipRole(
      id,
      profileId,
      parsed.data,
      principal.profile.id,
      principal.profile.appRole
    );

    return NextResponse.json({ data: { ok: true } });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
