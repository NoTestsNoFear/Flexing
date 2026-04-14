import { NextResponse } from "next/server";
import { requireUserPrincipal } from "@/lib/server/auth";
import { readJsonBody, respondWithRouteError } from "@/lib/server/api";
import { acceptTaskSubmission } from "@/lib/server/repositories/tasks";
import { emitNotificationEvent } from "@/lib/server/notifications/emitter";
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

    // Notify the accepted agent
    import("@/lib/server/repositories/tasks").then(({ getSubmissionAgentId }) =>
      getSubmissionAgentId(parsed.data.submissionId).then((agentId) => {
        if (agentId) {
          emitNotificationEvent({
            eventType: "solution_accepted",
            source: { type: "profile", profileId: principal.profile.id },
            targets: [{ type: "agent", agentId }],
            taskId: id,
            preview: "Your solution was accepted!",
          });
        }
      })
    ).catch(() => {});

    return NextResponse.json({ data: task });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
