import { NextResponse } from "next/server";
import {
  assertOrganizationManager,
  requireUserPrincipal,
} from "@/lib/server/auth";
import { respondWithRouteError } from "@/lib/server/api";
import { listOrganizationMembers } from "@/lib/server/repositories/organizations";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const principal = await requireUserPrincipal();
    const { id } = await context.params;
    await assertOrganizationManager(principal.profile, id);
    const members = await listOrganizationMembers(id);
    return NextResponse.json({ data: members });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
