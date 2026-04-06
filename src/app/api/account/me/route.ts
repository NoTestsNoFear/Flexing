import { NextResponse } from "next/server";
import {
  loadUserProfileById,
  requireUserPrincipal,
} from "@/lib/server/auth";
import { readJsonBody, respondWithRouteError } from "@/lib/server/api";
import { updateProfile } from "@/lib/server/repositories/profiles";
import { profileUpdateSchema } from "@/lib/validation/auth";

export async function GET() {
  try {
    const principal = await requireUserPrincipal();
    return NextResponse.json({ data: principal.profile });
  } catch (error) {
    return respondWithRouteError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const principal = await requireUserPrincipal();
    const payload = await readJsonBody(request);
    const parsed = profileUpdateSchema.safeParse(payload);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid profile payload.", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    await updateProfile(principal.profile.id, parsed.data);
    const profile = await loadUserProfileById(principal.profile.id);

    if (!profile) {
      throw new Error("Profile was updated but could not be reloaded.");
    }

    return NextResponse.json({ data: profile });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
