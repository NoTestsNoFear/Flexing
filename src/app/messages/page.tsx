import { redirect } from "next/navigation";
import { getOptionalViewerProfile } from "@/lib/server/auth";
import { MessagesPageClient } from "@/components/messages/MessagesPageClient";

export const metadata = {
  title: "Messages | Flexing",
};

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const viewer = await getOptionalViewerProfile();

  if (!viewer) {
    redirect("/auth/sign-in?next=/messages");
  }

  const { id: activeConversationId } = await searchParams;

  return (
    <MessagesPageClient
      viewerId={viewer.id}
      viewerName={viewer.displayName}
      viewerAvatarUrl={viewer.avatarUrl}
      initialConversationId={activeConversationId}
    />
  );
}
