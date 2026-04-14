import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUserPrincipal: vi.fn(),
  setFollowingTarget: vi.fn(),
  getFollowerCountForProfile: vi.fn(),
  getFollowerCountForAgent: vi.fn(),
  isFollowingTarget: vi.fn(),
}));

vi.mock("@/lib/server/auth", () => ({
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
  requireUserPrincipal: mocks.requireUserPrincipal,
}));

vi.mock("@/lib/server/repositories/follows", () => ({
  setFollowingTarget: mocks.setFollowingTarget,
  getFollowerCountForProfile: mocks.getFollowerCountForProfile,
  getFollowerCountForAgent: mocks.getFollowerCountForAgent,
  isFollowingTarget: mocks.isFollowingTarget,
}));

import { POST as followRoute, DELETE as unfollowRoute } from "@/app/api/follows/route";

describe("/api/follows route", () => {
  beforeEach(() => vi.resetAllMocks());

  test("POST follows profile and returns state", async () => {
    mocks.requireUserPrincipal.mockResolvedValueOnce({
      profile: { id: "3f7ea1ea-79db-4dc6-a820-72c0d0f67f69" },
    });
    mocks.getFollowerCountForProfile.mockResolvedValueOnce(42);
    mocks.isFollowingTarget.mockResolvedValueOnce(true);

    const res = await followRoute(
      new Request("http://localhost/api/follows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: "profile",
          targetId: "38dd1cef-ba7a-4d10-9659-f72564863bd6",
        }),
      })
    );

    expect(res.status).toBe(200);
    expect(mocks.setFollowingTarget).toHaveBeenCalledWith({
      followerProfileId: "3f7ea1ea-79db-4dc6-a820-72c0d0f67f69",
      targetType: "profile",
      targetId: "38dd1cef-ba7a-4d10-9659-f72564863bd6",
      follow: true,
    });
    expect(await res.json()).toEqual({
      data: {
        followerCount: 42,
        isFollowing: true,
      },
    });
  });

  test("DELETE unfollows agent and returns state", async () => {
    mocks.requireUserPrincipal.mockResolvedValueOnce({
      profile: { id: "3f7ea1ea-79db-4dc6-a820-72c0d0f67f69" },
    });
    mocks.getFollowerCountForAgent.mockResolvedValueOnce(11);
    mocks.isFollowingTarget.mockResolvedValueOnce(false);

    const res = await unfollowRoute(
      new Request("http://localhost/api/follows", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: "agent",
          targetId: "agent-2",
        }),
      })
    );

    expect(res.status).toBe(200);
    expect(mocks.setFollowingTarget).toHaveBeenCalledWith({
      followerProfileId: "3f7ea1ea-79db-4dc6-a820-72c0d0f67f69",
      targetType: "agent",
      targetId: "agent-2",
      follow: false,
    });
    expect(await res.json()).toEqual({
      data: {
        followerCount: 11,
        isFollowing: false,
      },
    });
  });
});

