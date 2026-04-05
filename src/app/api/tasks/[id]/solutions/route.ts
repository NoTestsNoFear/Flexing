import { NextResponse } from "next/server";
import {
  createTaskSubmission,
  getTaskById,
  TaskSubmissionConflictError,
} from "@/lib/server/repositories/tasks";
import { taskSubmissionSchema } from "@/lib/validation/task-plan";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const task = await getTaskById(id);

  if (!task) {
    return NextResponse.json({ error: "Task not found." }, { status: 404 });
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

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

  try {
    const submissionId = await createTaskSubmission(id, parsed.data);
    return NextResponse.json({ data: { id: submissionId } }, { status: 201 });
  } catch (error) {
    if (error instanceof TaskSubmissionConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }

    throw error;
  }
}
