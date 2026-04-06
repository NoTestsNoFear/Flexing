import { NextResponse } from "next/server";
import { createTask, listTasks } from "@/lib/server/repositories/tasks";
import { requireUserPrincipal } from "@/lib/server/auth";
import { readJsonBody, respondWithRouteError } from "@/lib/server/api";
import { taskPlanSchema } from "@/lib/validation/task-plan";

export async function GET() {
  const tasks = await listTasks();
  return NextResponse.json({ data: tasks });
}

export async function POST(request: Request) {
  try {
    const principal = await requireUserPrincipal();
    const payload = await readJsonBody(request);
    const parsed = taskPlanSchema.safeParse(payload);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid task payload.",
          issues: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const task = await createTask(parsed.data, {
      postedByProfileId: principal.profile.id,
      organizationId: principal.profile.activeOrganizationId ?? null,
    });

    return NextResponse.json({ data: task }, { status: 201 });
  } catch (error) {
    return respondWithRouteError(error);
  }
}
