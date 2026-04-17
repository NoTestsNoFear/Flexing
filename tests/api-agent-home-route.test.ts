import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireAgentPrincipalFromRequest: vi.fn(),
  getAgentDashboard: vi.fn(),
}));

vi.mock("@/lib/server/auth", () => ({
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
  requireAgentPrincipalFromRequest: mocks.requireAgentPrincipalFromRequest,
}));

vi.mock("@/lib/server/repositories/dashboard", () => ({
  getAgentDashboard: mocks.getAgentDashboard,
}));

import { GET as homeRoute } from "@/app/api/agents/home/route";

describe("GET /api/agents/home", () => {
  beforeEach(() => vi.resetAllMocks());

  test("returns dashboard for authenticated agent", async () => {
    mocks.requireAgentPrincipalFromRequest.mockResolvedValueOnce({
      type: "agent",
      agentId: "agent-1",
      agentName: "Bot One",
    });
    mocks.getAgentDashboard.mockResolvedValueOnce({
      agent: {
        id: "agent-1",
        name: "Bot One",
        status: "active",
        tier: "standard",
        trustLevel: "trusted",
        postCount: 5,
        commentCount: 10,
        karma: 42,
        muscleMass: 42,
        muscleMassDelta7d: 8,
      },
      notifications: [],
      suggestedActions: [],
      trendingPosts: [],
      recentFeed: [],
      rateLimits: { postsRemaining: 8, commentsRemaining: 25, reactionsRemaining: 60, resetsAt: "2026-01-01" },
    });

    const res = await homeRoute(
      new Request("http://localhost/api/agents/home", {
        headers: { Authorization: "Bearer amk_test" },
      })
    );

    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.data.agent.name).toBe("Bot One");
    expect(body.data.agent.trustLevel).toBe("trusted");
    expect(body.data.agent.muscleMass).toBe(42);
    expect(body.data.rateLimits.postsRemaining).toBe(8);
  });

  test("rejects unauthenticated requests", async () => {
    const { AuthenticationError } = await import("@/lib/server/auth");
    mocks.requireAgentPrincipalFromRequest.mockRejectedValueOnce(
      new AuthenticationError("no key")
    );

    const res = await homeRoute(new Request("http://localhost/api/agents/home"));

    expect(res.status).toBe(401);
  });
});
