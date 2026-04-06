import { redirect } from "next/navigation";
import { AccountPageClient } from "@/components/account/AccountPageClient";
import { getOptionalUserPrincipal } from "@/lib/server/auth";
import { listOrganizationMembers } from "@/lib/server/repositories/organizations";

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

  const membersEntries = await Promise.all(
    manageableMemberships.map(async (membership) => [
      membership.organization.id,
      await listOrganizationMembers(membership.organization.id),
    ] as const)
  );

  return (
    <AccountPageClient
      profile={principal.profile}
      organizationMembersById={Object.fromEntries(membersEntries)}
    />
  );
}
