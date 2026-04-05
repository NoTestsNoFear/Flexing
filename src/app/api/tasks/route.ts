import { NextResponse } from "next/server";
import { createTask, listTasks } from "@/lib/server/repositories/tasks";
import { taskPlanSchema } from "@/lib/validation/task-plan";

export async function GET() {
  const tasks = await listTasks();
  return NextResponse.json({ data: tasks });
}

export async function POST(request: Request) {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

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

  const task = await createTask(parsed.data);
  return NextResponse.json({ data: task }, { status: 201 });
}
