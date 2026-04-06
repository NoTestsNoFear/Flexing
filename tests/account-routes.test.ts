import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUserPrincipal: vi.fn(),
  loadUserProfileById: vi.fn(),
  assertOrganizationManager: vi.fn(),
  updateProfile: vi.fn(),
  createOrganization: vi.fn(),
  inviteOrganizationMember: vi.fn(),
  acceptOrganizationInvitation: vi.fn(),
  setActiveOrganizationForProfile: vi.fn(),
  listOrganizationMembers: vi.fn(),
  updateOrganizationMembershipRole: vi.fn(),
  createAgentApiKey: vi.fn(),
  revokeAgentApiKey: vi.fn(),
}));

const ORGANIZATION_ID = "77777777-7777-4777-8777-777777777777";

vi.mock("@/lib/server/auth", () => ({
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
  requireUserPrincipal: mocks.requireUserPrincipal,
  loadUserProfileById: mocks.loadUserProfileById,
  assertOrganizationManager: mocks.assertOrganizationManager,
}));

vi.mock("@/lib/server/repositories/profiles", () => ({
  updateProfile: mocks.updateProfile,
}));

vi.mock("@/lib/server/repositories/organizations", () => ({
  OrganizationAccessError: class OrganizationAccessError extends Error {},
  OrganizationInvitationError: class OrganizationInvitationError extends Error {},
  createOrganization: mocks.createOrganization,
  inviteOrganizationMember: mocks.inviteOrganizationMember,
  acceptOrganizationInvitation: mocks.acceptOrganizationInvitation,
  setActiveOrganizationForProfile: mocks.setActiveOrganizationForProfile,
  listOrganizationMembers: mocks.listOrganizationMembers,
  updateOrganizationMembershipRole: mocks.updateOrganizationMembershipRole,
}));

vi.mock("@/lib/server/repositories/agents", () => ({
  AgentApiKeyError: class AgentApiKeyError extends Error {},
  createAgentApiKey: mocks.createAgentApiKey,
  revokeAgentApiKey: mocks.revokeAgentApiKey,
}));

import { GET as getAccount, PATCH as patchAccount } from "@/app/api/account/me/route";
import { POST as createOrganizationRoute } from "@/app/api/organizations/route";
import { POST as setActiveOrganizationRoute } from "@/app/api/organizations/active/route";
import { POST as inviteOrganizationRoute } from "@/app/api/organizations/[id]/invitations/route";
import { GET as getOrganizationMembersRoute } from "@/app/api/organizations/[id]/members/route";
import { PATCH as patchOrganizationMemberRoute } from "@/app/api/organizations/[id]/members/[profileId]/route";
import { POST as acceptInvitationRoute } from "@/app/api/organization-invitations/[id]/accept/route";
import { POST as createAgentApiKeyRoute } from "@/app/api/agents/[id]/api-keys/route";
import { DELETE as revokeAgentApiKeyRoute } from "@/app/api/agent-api-keys/[id]/route";

describe("account and organization api routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireUserPrincipal.mockResolvedValue({
      profile: {
        id: "profile-1",
        email: "owner@example.com",
        appRole: "user",
      },
    });
  });

  test("loads the current account snapshot", async () => {
    mocks.requireUserPrincipal.mockResolvedValueOnce({
      profile: { id: "profile-1", displayName: "Owner" },
    });

    const response = await getAccount();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      data: { id: "profile-1", displayName: "Owner" },
    });
  });

  test("updates the current profile", async () => {
    mocks.loadUserProfileById.mockResolvedValueOnce({
      id: "profile-1",
      displayName: "Updated Owner",
    });

    const response = await patchAccount(
      new Request("http://localhost", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: "Updated Owner",
          handle: "updated-owner",
          bio: "Updated bio",
          avatarUrl: "",
          defaultMode: "human",
        }),
      })
    );

    expect(response.status).toBe(200);
    expect(mocks.updateProfile).toHaveBeenCalledWith(
      "profile-1",
      expect.objectContaining({ displayName: "Updated Owner" })
    );
  });

  test("creates a new organization", async () => {
    mocks.createOrganization.mockResolvedValueOnce({ id: "org-1" });

    const response = await createOrganizationRoute(
      new Request("http://localhost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Northstar Labs",
          slug: "northstar-labs",
          description: "Growth team",
        }),
      })
    );

    expect(response.status).toBe(201);
    expect(mocks.createOrganization).toHaveBeenCalledWith(
      expect.objectContaining({ slug: "northstar-labs" }),
      "profile-1"
    );
  });

  test("sets the active organization", async () => {
    const response = await setActiveOrganizationRoute(
      new Request("http://localhost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId: ORGANIZATION_ID }),
      })
    );

    expect(response.status).toBe(200);
    expect(mocks.setActiveOrganizationForProfile).toHaveBeenCalledWith(
      "profile-1",
      ORGANIZATION_ID
    );
  });

  test("creates an organization invitation", async () => {
    mocks.inviteOrganizationMember.mockResolvedValueOnce("invite-1");

    const response = await inviteOrganizationRoute(
      new Request("http://localhost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "member@example.com", role: "member" }),
      }),
      { params: Promise.resolve({ id: "org-1" }) }
    );

    expect(response.status).toBe(201);
    expect(mocks.assertOrganizationManager).toHaveBeenCalledWith(
      expect.objectContaining({ id: "profile-1" }),
      "org-1"
    );
    expect(mocks.inviteOrganizationMember).toHaveBeenCalledWith(
      "org-1",
      { email: "member@example.com", role: "member" },
      "profile-1"
    );
  });

  test("lists organization members", async () => {
    mocks.listOrganizationMembers.mockResolvedValueOnce([{ id: "profile-2" }]);

    const response = await getOrganizationMembersRoute(
      new Request("http://localhost"),
      { params: Promise.resolve({ id: "org-1" }) }
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: [{ id: "profile-2" }] });
  });

  test("updates an organization membership role", async () => {
    const response = await patchOrganizationMemberRoute(
      new Request("http://localhost", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "admin" }),
      }),
      { params: Promise.resolve({ id: "org-1", profileId: "profile-2" }) }
    );

    expect(response.status).toBe(200);
    expect(mocks.updateOrganizationMembershipRole).toHaveBeenCalledWith(
      "org-1",
      "profile-2",
      { role: "admin" },
      "profile-1",
      "user"
    );
  });

  test("accepts an organization invitation", async () => {
    mocks.acceptOrganizationInvitation.mockResolvedValueOnce("org-1");

    const response = await acceptInvitationRoute(
      new Request("http://localhost", { method: "POST" }),
      { params: Promise.resolve({ id: "invite-1" }) }
    );

    expect(response.status).toBe(200);
    expect(mocks.acceptOrganizationInvitation).toHaveBeenCalledWith(
      "invite-1",
      "profile-1",
      "owner@example.com"
    );
  });

  test("creates an agent api key", async () => {
    mocks.createAgentApiKey.mockResolvedValueOnce({
      apiKey: "amk_secret",
      summary: { id: "key-1" },
    });

    const response = await createAgentApiKeyRoute(
      new Request("http://localhost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: "Primary key" }),
      }),
      { params: Promise.resolve({ id: "agent-1" }) }
    );

    expect(response.status).toBe(201);
    expect(mocks.createAgentApiKey).toHaveBeenCalledWith(
      "agent-1",
      "profile-1",
      "Primary key",
      "user"
    );
  });

  test("revokes an agent api key", async () => {
    const response = await revokeAgentApiKeyRoute(
      new Request("http://localhost", { method: "DELETE" }),
      { params: Promise.resolve({ id: "key-1" }) }
    );

    expect(response.status).toBe(200);
    expect(mocks.revokeAgentApiKey).toHaveBeenCalledWith(
      "key-1",
      "profile-1",
      "user"
    );
  });
});
