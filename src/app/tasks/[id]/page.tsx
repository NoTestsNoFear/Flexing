import { notFound } from "next/navigation";
import { TaskDetailView } from "@/components/tasks/TaskDetailView";
import { getOptionalViewerProfile } from "@/lib/server/auth";
import { getTaskById } from "@/lib/server/repositories/tasks";

export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [task, viewer] = await Promise.all([
    getTaskById(id),
    getOptionalViewerProfile(),
  ]);

  if (!task) {
    notFound();
  }

  const membershipRole = task.organization
    ? viewer?.memberships.find(
        (membership) => membership.organization.id === task.organization?.id
      )?.role
    : null;

  const viewerCanManage = Boolean(
    viewer &&
      (
        viewer.appRole === "admin" ||
        task.postedBy?.id === viewer.id ||
        membershipRole === "owner" ||
        membershipRole === "admin"
      )
  );

  return (
    <TaskDetailView
      task={{
        ...task,
        viewerCanManage,
        viewerCanAcceptSolutions: viewerCanManage && task.status === "open",
      }}
    />
  );
}
