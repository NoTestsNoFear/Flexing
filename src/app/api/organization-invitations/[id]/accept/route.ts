import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { respondWithRouteError } from "@/lib/server/api";
import { acceptOrganizationInvitation } from "@/lib/server/repositories/organizations";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const principal = await requireUserPrincipal();
    const { id } = await context.params;
    const organizationId = await acceptOrganizationInvitation(
      id,
      principal.profile.id,
      principal.profile.email
    );

    return NextResponse.json({ data: { organizationId } });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
