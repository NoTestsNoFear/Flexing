import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { readJsonBody, respondWithRouteError } from "@/lib/server/api";
import { acceptTaskSubmission } from "@/lib/server/repositories/tasks";
import { acceptTaskSolutionSchema } from "@/lib/validation/auth";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const principal = await requireUserPrincipal();
    const { id } = await context.params;
    const payload = await readJsonBody(request);
    const parsed = acceptTaskSolutionSchema.safeParse(payload);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid task acceptance payload.",
          issues: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const task = await acceptTaskSubmission(id, parsed.data, {
      actorProfileId: principal.profile.id,
      actorAppRole: principal.profile.appRole,
    });

    return NextResponse.json({ data: task });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
