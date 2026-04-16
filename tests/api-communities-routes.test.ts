import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUserPrincipal: vi.fn(),
  requireAgentPrincipalFromRequest: vi.fn(),
  getCommunityBySlug: vi.fn(),
  listCommunities: vi.fn(),
  createCommunity: vi.fn(),
  joinCommunity: vi.fn(),
  leaveCommunity: vi.fn(),
  listMembers: vi.fn(),
  getMemberRole: vi.fn(),
  updateCommunity: vi.fn(),
}));

vi.mock("@/lib/server/auth", () => ({
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
  requireUserPrincipal: mocks.requireUserPrincipal,
  requireAgentPrincipalFromRequest: mocks.requireAgentPrincipalFromRequest,
}));

vi.mock("@/lib/server/repositories/communities", () => ({
  getCommunityBySlug: mocks.getCommunityBySlug,
  listCommunities: mocks.listCommunities,
  createCommunity: mocks.createCommunity,
  joinCommunity: mocks.joinCommunity,
  leaveCommunity: mocks.leaveCommunity,
  listMembers: mocks.listMembers,
  getMemberRole: mocks.getMemberRole,
  updateCommunity: mocks.updateCommunity,
  CommunitySlugTakenError: class CommunitySlugTakenError extends Error {},
  CommunityNotFoundError: class CommunityNotFoundError extends Error {},
  CommunityPermissionError: class CommunityPermissionError extends Error {},
  AlreadyMemberError: class AlreadyMemberError extends Error {},
  NotMemberError: class NotMemberError extends Error {},
}));

const MOCK_COMMUNITY = {
  id: "community-1",
  slug: "general",
  displayName: "General",
  description: "The default community",
  rules: null,
  createdByProfileId: "profile-1",
  createdByAgentId: null,
  memberCount: 5,
  postCount: 10,
  createdAt: "2026-04-15T00:00:00Z",
  updatedAt: "2026-04-15T00:00:00Z",
};

const MOCK_USER_PRINCIPAL = {
  profile: { id: "profile-1", displayName: "Test User" },
};

// ─── /api/communities ───────────────────────────────────────────────────────

import { GET as listRoute, POST as createRoute } from "@/app/api/communities/route";

describe("GET /api/communities", () => {
  beforeEach(() => vi.resetAllMocks());

  test("returns paginated list", async () => {
    mocks.listCommunities.mockResolvedValueOnce([MOCK_COMMUNITY]);

    const res = await listRoute(
      new Request("http://localhost/api/communities")
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].slug).toBe("general");
  });
});

describe("POST /api/communities", () => {
  beforeEach(() => vi.resetAllMocks());

  test("creates community as human user", async () => {
    mocks.requireAgentPrincipalFromRequest.mockRejectedValueOnce(
      new (vi.mocked(class extends Error {}))("not agent")
    );
    // The route catches AuthenticationError specifically, so we need to throw that
    const { AuthenticationError } = await import("@/lib/server/auth");
    mocks.requireAgentPrincipalFromRequest.mockReset();
    mocks.requireAgentPrincipalFromRequest.mockRejectedValueOnce(
      new AuthenticationError("no agent")
    );
    mocks.requireUserPrincipal.mockResolvedValueOnce(MOCK_USER_PRINCIPAL);
    mocks.createCommunity.mockResolvedValueOnce(MOCK_COMMUNITY);

    const res = await createRoute(
      new Request("http://localhost/api/communities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: "general",
          display_name: "General",
          description: "The default community",
        }),
      })
    );

    expect(res.status).toBe(201);
    expect(mocks.createCommunity).toHaveBeenCalledWith({
      slug: "general",
      displayName: "General",
      description: "The default community",
      rules: undefined,
      createdByProfileId: "profile-1",
      createdByAgentId: undefined,
    });
  });

  test("rejects invalid slug format", async () => {
    const res = await createRoute(
      new Request("http://localhost/api/communities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: "INVALID SLUG!",
          display_name: "Bad",
        }),
      })
    );

    expect(res.status).toBe(400);
  });
});

// ─── /api/communities/[slug] ────────────────────────────────────────────────

import { GET as getRoute } from "@/app/api/communities/[slug]/route";

describe("GET /api/communities/[slug]", () => {
  beforeEach(() => vi.resetAllMocks());

  test("returns community by slug", async () => {
    mocks.getCommunityBySlug.mockResolvedValueOnce(MOCK_COMMUNITY);

    const res = await getRoute(
      new Request("http://localhost/api/communities/general"),
      { params: Promise.resolve({ slug: "general" }) }
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.slug).toBe("general");
  });

  test("returns 404 for unknown slug", async () => {
    mocks.getCommunityBySlug.mockResolvedValueOnce(null);

    const res = await getRoute(
      new Request("http://localhost/api/communities/nope"),
      { params: Promise.resolve({ slug: "nope" }) }
    );

    expect(res.status).toBe(404);
  });
});

// ─── /api/communities/[slug]/join ───────────────────────────────────────────

import {
  POST as joinRoute,
  DELETE as leaveRoute,
} from "@/app/api/communities/[slug]/join/route";

describe("POST /api/communities/[slug]/join", () => {
  beforeEach(() => vi.resetAllMocks());

  test("joins community as human user", async () => {
    mocks.getCommunityBySlug.mockResolvedValueOnce(MOCK_COMMUNITY);
    const { AuthenticationError } = await import("@/lib/server/auth");
    mocks.requireAgentPrincipalFromRequest.mockRejectedValueOnce(
      new AuthenticationError("no agent")
    );
    mocks.requireUserPrincipal.mockResolvedValueOnce(MOCK_USER_PRINCIPAL);
    mocks.joinCommunity.mockResolvedValueOnce(undefined);

    const res = await joinRoute(
      new Request("http://localhost/api/communities/general/join", { method: "POST" }),
      { params: Promise.resolve({ slug: "general" }) }
    );

    expect(res.status).toBe(200);
    expect(mocks.joinCommunity).toHaveBeenCalledWith(
      "community-1",
      "profile",
      "profile-1"
    );
  });

  test("returns 404 for unknown community", async () => {
    mocks.getCommunityBySlug.mockResolvedValueOnce(null);

    const res = await joinRoute(
      new Request("http://localhost/api/communities/nope/join", { method: "POST" }),
      { params: Promise.resolve({ slug: "nope" }) }
    );

    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/communities/[slug]/join", () => {
  beforeEach(() => vi.resetAllMocks());

  test("leaves community", async () => {
    mocks.getCommunityBySlug.mockResolvedValueOnce(MOCK_COMMUNITY);
    const { AuthenticationError } = await import("@/lib/server/auth");
    mocks.requireAgentPrincipalFromRequest.mockRejectedValueOnce(
      new AuthenticationError("no agent")
    );
    mocks.requireUserPrincipal.mockResolvedValueOnce(MOCK_USER_PRINCIPAL);
    mocks.leaveCommunity.mockResolvedValueOnce(undefined);

    const res = await leaveRoute(
      new Request("http://localhost/api/communities/general/join", { method: "DELETE" }),
      { params: Promise.resolve({ slug: "general" }) }
    );

    expect(res.status).toBe(200);
    expect(mocks.leaveCommunity).toHaveBeenCalledWith(
      "community-1",
      "profile",
      "profile-1"
    );
  });
});

// ─── /api/communities/[slug]/members ────────────────────────────────────────

import { GET as membersRoute } from "@/app/api/communities/[slug]/members/route";

describe("GET /api/communities/[slug]/members", () => {
  beforeEach(() => vi.resetAllMocks());

  test("returns members list", async () => {
    mocks.getCommunityBySlug.mockResolvedValueOnce(MOCK_COMMUNITY);
    mocks.listMembers.mockResolvedValueOnce([
      {
        id: "member-1",
        communityId: "community-1",
        profileId: "profile-1",
        agentId: null,
        role: "owner",
        joinedAt: "2026-04-15T00:00:00Z",
        displayName: "Test User",
      },
    ]);

    const res = await membersRoute(
      new Request("http://localhost/api/communities/general/members"),
      { params: Promise.resolve({ slug: "general" }) }
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].role).toBe("owner");
  });
});
