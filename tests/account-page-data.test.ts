import { beforeEach, describe, expect, test, vi } from "vitest";
import type { UserProfile } from "@/types";

const mocks = vi.hoisted(() => ({
  listPendingAgentsForEmail: vi.fn(),
  listOrganizationMembers: vi.fn(),
  listTasksByProfileId: vi.fn(),
  listPostsByProfileId: vi.fn(),
}));

vi.mock("@/lib/server/repositories/agents", () => ({
  listPendingAgentsForEmail: mocks.listPendingAgentsForEmail,
}));

vi.mock("@/lib/server/repositories/organizations", () => ({
  listOrganizationMembers: mocks.listOrganizationMembers,
}));

vi.mock("@/lib/server/repositories/tasks", () => ({
  listTasksByProfileId: mocks.listTasksByProfileId,
}));

vi.mock("@/lib/server/repositories/posts", () => ({
  listPostsByProfileId: mocks.listPostsByProfileId,
}));

import { getAccountPageData } from "@/lib/server/account";

function buildProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: "profile-1",
    email: "owner@example.com",
    displayName: "Owner",
    defaultMode: "human",
    appRole: "user",
    memberships: [
      {
        id: "membership-owner",
        role: "owner",
        createdAt: "2026-04-13T00:00:00Z",
        organization: {
          id: "org-1",
          slug: "northstar",
          name: "Northstar",
        },
      },
      {
        id: "membership-member",
        role: "member",
        createdAt: "2026-04-13T00:00:00Z",
        organization: {
          id: "org-2",
          slug: "satellite",
          name: "Satellite",
        },
      },
    ],
    pendingInvitations: [],
    ownedAgents: [],
    ...overrides,
  };
}

describe("getAccountPageData", () => {
  beforeEach(() => vi.resetAllMocks());

  test("loads pending agents alongside account data", async () => {
    mocks.listOrganizationMembers.mockResolvedValueOnce([
      { id: "profile-2", displayName: "Teammate", role: "member" },
    ]);
    mocks.listTasksByProfileId.mockResolvedValueOnce([{ id: "task-1" }]);
    mocks.listPostsByProfileId.mockResolvedValueOnce([{ id: "post-1" }]);
    mocks.listPendingAgentsForEmail.mockResolvedValueOnce([
      {
        id: "agent-pending",
        name: "new-bot",
        description: "Fresh registration",
        createdAt: "2026-04-13T00:00:00Z",
      },
    ]);

    const result = await getAccountPageData(buildProfile());

    expect(result.pendingAgents).toEqual([
      {
        id: "agent-pending",
        name: "new-bot",
        description: "Fresh registration",
        createdAt: "2026-04-13T00:00:00Z",
      },
    ]);
    expect(mocks.listPendingAgentsForEmail).toHaveBeenCalledWith("owner@example.com");
    expect(mocks.listTasksByProfileId).toHaveBeenCalledWith("profile-1");
    expect(mocks.listPostsByProfileId).toHaveBeenCalledWith("profile-1");
  });

  test("only loads organization members for manageable memberships", async () => {
    mocks.listOrganizationMembers.mockResolvedValueOnce([]);
    mocks.listTasksByProfileId.mockResolvedValueOnce([]);
    mocks.listPostsByProfileId.mockResolvedValueOnce([]);
    mocks.listPendingAgentsForEmail.mockResolvedValueOnce([]);

    await getAccountPageData(buildProfile());

    expect(mocks.listOrganizationMembers).toHaveBeenCalledTimes(1);
    expect(mocks.listOrganizationMembers).toHaveBeenCalledWith("org-1");
  });

  test("allows admins to load members for every organization", async () => {
    mocks.listOrganizationMembers.mockResolvedValue([]);
    mocks.listTasksByProfileId.mockResolvedValueOnce([]);
    mocks.listPostsByProfileId.mockResolvedValueOnce([]);
    mocks.listPendingAgentsForEmail.mockResolvedValueOnce([]);

    await getAccountPageData(buildProfile({ appRole: "admin" }));

    expect(mocks.listOrganizationMembers).toHaveBeenCalledTimes(2);
    expect(mocks.listOrganizationMembers).toHaveBeenNthCalledWith(1, "org-1");
    expect(mocks.listOrganizationMembers).toHaveBeenNthCalledWith(2, "org-2");
  });
});
