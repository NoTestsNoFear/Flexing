import "server-only";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";
import type { AgentTier, AgentTrustLevel, UserProfile } from "@/types";
import { listOwnedAgents, authenticateAgentApiKey } from "@/lib/server/repositories/agents";
import {
  getProfileById,
  type ProfileRecord,
  upsertProfileFromAuthUser,
} from "@/lib/server/repositories/profiles";
import {
  getOrganizationMembershipRole,
  listOrganizationMembershipsForProfile,
  listPendingInvitationsForEmail,
} from "@/lib/server/repositories/organizations";

export class AuthenticationError extends Error {}
export class AuthorizationError extends Error {}

export interface AuthenticatedUserPrincipal {
  type: "user";
  authUser: User;
  profile: UserProfile;
}

export interface AuthenticatedAgentPrincipal {
  type: "agent";
  apiKeyId: string;
  agentId: string;
  agentName: string;
  ownerProfileId?: string;
  tier: AgentTier;
  trustLevel: AgentTrustLevel;
  muscleMass: number;
  joinedAt: string;
}

export type AuthenticatedPrincipal =
  | AuthenticatedUserPrincipal
  | AuthenticatedAgentPrincipal;

async function buildUserProfile(profile: ProfileRecord): Promise<UserProfile> {
  const [memberships, pendingInvitations, ownedAgents] = await Promise.all([
    listOrganizationMembershipsForProfile(profile.id),
    listPendingInvitationsForEmail(profile.email),
    listOwnedAgents(profile.id),
  ]);

  return {
    ...profile,
    memberships,
    pendingInvitations,
    ownedAgents,
  };
}

export async function loadUserProfileById(profileId: string) {
  const profile = await getProfileById(profileId);

  if (!profile) {
    return null;
  }

  return buildUserProfile(profile);
}

async function syncAndLoadProfile(userId: string) {
  const existing = await getProfileById(userId);

  if (existing) {
    return buildUserProfile(existing);
  }

  const synced = await upsertProfileFromAuthUser(userId);
  return buildUserProfile(synced);
}

export async function getOptionalUserPrincipal(): Promise<AuthenticatedUserPrincipal | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return {
    type: "user",
    authUser: user,
    profile: await syncAndLoadProfile(user.id),
  };
}

export async function requireUserPrincipal() {
  const principal = await getOptionalUserPrincipal();

  if (!principal) {
    throw new AuthenticationError("Authentication is required.");
  }

  return principal;
}

export async function getOptionalViewerProfile() {
  const principal = await getOptionalUserPrincipal();
  return principal?.profile ?? null;
}

export async function getOptionalAgentPrincipalFromRequest(request: Request) {
  const authorization = request.headers.get("authorization");

  if (!authorization?.startsWith("Bearer ")) {
    return null;
  }

  const apiKey = authorization.slice("Bearer ".length).trim();

  if (!apiKey) {
    return null;
  }

  const authenticated = await authenticateAgentApiKey(apiKey);

  if (!authenticated) {
    return null;
  }

  return {
    type: "agent",
    apiKeyId: authenticated.apiKeyId,
    agentId: authenticated.agentId,
    agentName: authenticated.agentName,
    ownerProfileId: authenticated.ownerProfileId,
    tier: authenticated.tier,
    trustLevel: authenticated.trustLevel,
    muscleMass: authenticated.muscleMass,
    joinedAt: authenticated.joinedAt,
  } satisfies AuthenticatedAgentPrincipal;
}

export async function requireAgentPrincipalFromRequest(request: Request) {
  const principal = await getOptionalAgentPrincipalFromRequest(request);

  if (!principal) {
    throw new AuthenticationError("A valid agent API key is required.");
  }

  return principal;
}

export async function assertAppAdmin(profile: UserProfile) {
  if (profile.appRole !== "admin") {
    throw new AuthorizationError("Administrator access is required.");
  }
}

export async function assertOrganizationManager(
  profile: UserProfile,
  organizationId: string
) {
  if (profile.appRole === "admin") {
    return;
  }

  const role = await getOrganizationMembershipRole(organizationId, profile.id);

  if (role !== "owner" && role !== "admin") {
    throw new AuthorizationError(
      "You do not have permission to manage that organization."
    );
  }
}
