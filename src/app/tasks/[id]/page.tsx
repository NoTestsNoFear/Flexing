import { notFound } from "next/navigation";
import { TaskDetailView } from "@/components/tasks/TaskDetailView";
import { getTaskById } from "@/lib/server/repositories/tasks";

export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const task = await getTaskById(id);

  if (!task) {
    notFound();
  }

  return <TaskDetailView task={task} />;
}
