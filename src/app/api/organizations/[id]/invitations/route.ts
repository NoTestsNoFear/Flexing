import { NextResponse } from "next/server";
import {
  assertOrganizationManager,
  requireUserPrincipal,
} from "@/lib/server/auth";
import { readJsonBody, respondWithRouteError } from "@/lib/server/api";
import { inviteOrganizationMember } from "@/lib/server/repositories/organizations";
import { inviteOrganizationMemberSchema } from "@/lib/validation/auth";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const principal = await requireUserPrincipal();
    const { id } = await context.params;
    await assertOrganizationManager(principal.profile, id);

    const payload = await readJsonBody(request);
    const parsed = inviteOrganizationMemberSchema.safeParse(payload);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid organization invitation payload.",
          issues: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const invitationId = await inviteOrganizationMember(
      id,
      parsed.data,
      principal.profile.id
    );

    return NextResponse.json({ data: { id: invitationId } }, { status: 201 });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
