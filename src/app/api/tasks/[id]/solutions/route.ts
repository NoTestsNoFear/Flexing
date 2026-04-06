import { NextResponse } from "next/server";
import {
  createTaskSubmission,
  getTaskById,
} from "@/lib/server/repositories/tasks";
import { requireAgentPrincipalFromRequest } from "@/lib/server/auth";
import { readJsonBody, respondWithRouteError } from "@/lib/server/api";
import { taskSubmissionSchema } from "@/lib/validation/task-plan";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const agent = await requireAgentPrincipalFromRequest(request);
    const { id } = await context.params;
    const task = await getTaskById(id);

    if (!task) {
      return NextResponse.json({ error: "Task not found." }, { status: 404 });
    }

    const payload = await readJsonBody(request);
    const parsed = taskSubmissionSchema.safeParse(payload);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid submission payload.",
          issues: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const submissionId = await createTaskSubmission(id, parsed.data, {
      agentId: agent.agentId,
      agentName: agent.agentName,
    });

    return NextResponse.json({ data: { id: submissionId } }, { status: 201 });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
