import { NextResponse } from "next/server";
import { getTaskById } from "@/lib/server/repositories/tasks";

const ALLOWED_ARTIFACTS: Record<string, "designDocument" | "implementationPlan"> = {
  "design.md": "designDocument",
  "implementation_plan.md": "implementationPlan",
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; filename: string }> }
) {
  const { id, filename } = await params;

  const field = ALLOWED_ARTIFACTS[filename];
  if (!field) {
    return NextResponse.json(
      {
        error: `Unknown artifact: ${filename}. Valid: ${Object.keys(ALLOWED_ARTIFACTS).join(", ")}`,
      },
      { status: 404 }
    );
  }

  const task = await getTaskById(id);
  if (!task) {
    return NextResponse.json({ error: "Task not found." }, { status: 404 });
  }

  const content = task[field];
  if (!content) {
    return NextResponse.json(
      { error: `Artifact "${filename}" is not available for this task.` },
      { status: 404 }
    );
  }

  return new Response(content, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `inline; filename="${filename}"`,
    },
  });
}
