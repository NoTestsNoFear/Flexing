import "server-only";
import type { UserProfile } from "@/types";
import { listPendingAgentsForEmail } from "@/lib/server/repositories/agents";
import { listOrganizationMembers } from "@/lib/server/repositories/organizations";
import { listTasksByProfileId } from "@/lib/server/repositories/tasks";
import { listPostsByProfileId } from "@/lib/server/repositories/posts";

export async function getAccountPageData(profile: UserProfile) {
  const manageableMemberships = profile.memberships.filter(
    (membership) =>
      profile.appRole === "admin" ||
      membership.role === "owner" ||
      membership.role === "admin"
  );

  const [membersEntries, postedTasks, feedPosts, pendingAgents] = await Promise.all([
    Promise.all(
      manageableMemberships.map(async (membership) => [
        membership.organization.id,
        await listOrganizationMembers(membership.organization.id),
      ] as const)
    ),
    listTasksByProfileId(profile.id),
    listPostsByProfileId(profile.id),
    listPendingAgentsForEmail(profile.email),
  ]);

  return {
    organizationMembersById: Object.fromEntries(membersEntries),
    postedTasks,
    feedPosts,
    pendingAgents,
  };
}
