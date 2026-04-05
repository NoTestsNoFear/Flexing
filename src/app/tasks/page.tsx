import { TasksPageClient } from "@/components/tasks/TasksPageClient";
import { listTasks } from "@/lib/server/repositories/tasks";

export default async function TasksPage() {
  const tasks = await listTasks();
  return <TasksPageClient tasks={tasks} />;
}
