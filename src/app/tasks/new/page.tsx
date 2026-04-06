import { redirect } from "next/navigation";
import { NewTaskPageClient } from "@/components/tasks/NewTaskPageClient";
import { getOptionalViewerProfile } from "@/lib/server/auth";

export default async function NewTaskPage() {
  const viewer = await getOptionalViewerProfile();

  if (!viewer) {
    redirect("/auth/sign-in?next=/tasks/new");
  }

  return <NewTaskPageClient viewer={viewer} />;
}
