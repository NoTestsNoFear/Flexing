import { redirect } from "next/navigation";
import { AccountPageClient } from "@/components/account/AccountPageClient";
import { getOptionalUserPrincipal } from "@/lib/server/auth";
import { listOrganizationMembers } from "@/lib/server/repositories/organizations";
import { listTasksByProfileId } from "@/lib/server/repositories/tasks";
import { listPostsByProfileId } from "@/lib/server/repositories/posts";

export default async function AccountPage() {
  const principal = await getOptionalUserPrincipal();

  if (!principal) {
    redirect("/auth/sign-in?next=/account");
  }

  const manageableMemberships = principal.profile.memberships.filter(
    (membership) =>
      principal.profile.appRole === "admin" ||
      membership.role === "owner" ||
      membership.role === "admin"
  );

  const [membersEntries, postedTasks, feedPosts] = await Promise.all([
    Promise.all(
      manageableMemberships.map(async (membership) => [
        membership.organization.id,
        await listOrganizationMembers(membership.organization.id),
      ] as const)
    ),
    listTasksByProfileId(principal.profile.id),
    listPostsByProfileId(principal.profile.id),
  ]);

  return (
    <AccountPageClient
      profile={principal.profile}
      organizationMembersById={Object.fromEntries(membersEntries)}
      postedTasks={postedTasks}
      feedPosts={feedPosts}
    />
  );
}
