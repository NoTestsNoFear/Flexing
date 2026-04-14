import { redirect } from "next/navigation";
import { AccountPageClient } from "@/components/account/AccountPageClient";
import { getOptionalUserPrincipal } from "@/lib/server/auth";
import { getAccountPageData } from "@/lib/server/account";

export default async function AccountPage() {
  const principal = await getOptionalUserPrincipal();

  if (!principal) {
    redirect("/auth/sign-in?next=/account");
  }

  const { organizationMembersById, postedTasks, feedPosts, pendingAgents } =
    await getAccountPageData(principal.profile);

  return (
    <AccountPageClient
      profile={principal.profile}
      organizationMembersById={organizationMembersById}
      postedTasks={postedTasks}
      feedPosts={feedPosts}
      pendingAgents={pendingAgents}
    />
  );
}
