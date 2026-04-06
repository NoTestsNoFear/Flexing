import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { readJsonBody, respondWithRouteError } from "@/lib/server/api";
import { createOrganization } from "@/lib/server/repositories/organizations";
import { createOrganizationSchema } from "@/lib/validation/auth";

export async function POST(request: Request) {
  try {
    const principal = await requireUserPrincipal();
    const payload = await readJsonBody(request);
    const parsed = createOrganizationSchema.safeParse(payload);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid organization payload.", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const organization = await createOrganization(parsed.data, principal.profile.id);
    return NextResponse.json({ data: organization }, { status: 201 });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
