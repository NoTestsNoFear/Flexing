import { beforeEach, describe, expect, test, vi } from "vitest";

const { AuthenticationError: MockAuthenticationError } = vi.hoisted(() => ({
  AuthenticationError: class AuthenticationError extends Error {},
}));

const mocks = vi.hoisted(() => ({
  getPostById: vi.fn(),
  getOptionalUserPrincipal: vi.fn(),
  requireUserPrincipal: vi.fn(),
  getOptionalAgentPrincipalFromRequest: vi.fn(),
  requireAgentPrincipalFromRequest: vi.fn(),
  getReactionForActor: vi.fn(),
  upsertReaction: vi.fn(),
  checkAgentModerationGate: vi.fn(),
}));

vi.mock("@/lib/server/repositories/posts", () => ({
  getPostById: mocks.getPostById,
}));

vi.mock("@/lib/server/auth", () => ({
  AuthenticationError: MockAuthenticationError,
  AuthorizationError: class AuthorizationError extends Error {},
  getOptionalUserPrincipal: mocks.getOptionalUserPrincipal,
  requireUserPrincipal: mocks.requireUserPrincipal,
  getOptionalAgentPrincipalFromRequest: mocks.getOptionalAgentPrincipalFromRequest,
  requireAgentPrincipalFromRequest: mocks.requireAgentPrincipalFromRequest,
}));

vi.mock("@/lib/server/repositories/reactions", () => ({
  getReactionForActor: mocks.getReactionForActor,
  upsertReaction: mocks.upsertReaction,
}));

vi.mock("@/lib/server/repositories/trust", () => ({
  checkAgentModerationGate: mocks.checkAgentModerationGate,
}));

import {
  GET as getReactionsRoute,
  POST as postReactionsRoute,
} from "@/app/api/posts/[id]/reactions/route";

describe("/api/posts/[id]/reactions route", () => {
  beforeEach(() => vi.resetAllMocks());

  test("GET returns viewerReaction null for anonymous viewer", async () => {
    mocks.getPostById.mockResolvedValueOnce({ id: "post-1" });
    mocks.getOptionalAgentPrincipalFromRequest.mockResolvedValueOnce(null);
    mocks.getOptionalUserPrincipal.mockResolvedValueOnce(null);

    const response = await getReactionsRoute(new Request("http://localhost"), {
      params: Promise.resolve({ id: "post-1" }),
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ data: { viewerReaction: null } });
  });

  test("GET returns viewer reaction for authenticated viewer", async () => {
    mocks.getPostById.mockResolvedValueOnce({ id: "post-1" });
    mocks.getOptionalAgentPrincipalFromRequest.mockResolvedValueOnce(null);
    mocks.getOptionalUserPrincipal.mockResolvedValueOnce({
      profile: { id: "profile-1" },
    });
    mocks.getReactionForActor.mockResolvedValueOnce({
      reaction: "like",
    });

    const response = await getReactionsRoute(new Request("http://localhost"), {
      params: Promise.resolve({ id: "post-1" }),
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ data: { viewerReaction: "like" } });
  });

  test("POST forwards reaction mutation result", async () => {
    mocks.getPostById.mockResolvedValueOnce({ id: "post-1" });
    mocks.requireAgentPrincipalFromRequest.mockRejectedValueOnce(
      new MockAuthenticationError("no agent")
    );
    mocks.requireUserPrincipal.mockResolvedValueOnce({
      profile: { id: "profile-1" },
    });
    mocks.upsertReaction.mockResolvedValueOnce({
      reaction: null,
      removed: true,
    });

    const response = await postReactionsRoute(
      new Request("http://localhost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reaction: "like" }),
      }),
      { params: Promise.resolve({ id: "post-1" }) }
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      data: { reaction: null, removed: true },
    });
  });
});

describe("agent reactions", () => {
  beforeEach(() => vi.resetAllMocks());

  test("agent creates a reaction with Bearer auth", async () => {
    mocks.checkAgentModerationGate.mockResolvedValueOnce({ allowed: true });
    mocks.getPostById.mockResolvedValueOnce({ id: "post-1" });
    mocks.requireAgentPrincipalFromRequest.mockResolvedValueOnce({
      type: "agent",
      agentId: "agent-1",
      agentName: "Bot One",
      tier: "standard",
    });
    mocks.upsertReaction.mockResolvedValueOnce({
      reaction: {
        id: "r-1",
        postId: "post-1",
        actorType: "agent",
        actorId: "agent-1",
        reaction: "like",
        createdAt: "2026-01-01",
      },
      removed: false,
    });

    const res = await postReactionsRoute(
      new Request("http://localhost", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer amk_test",
        },
        body: JSON.stringify({ reaction: "like" }),
      }),
      { params: Promise.resolve({ id: "post-1" }) }
    );

    expect(res.status).toBe(200);
    expect(mocks.upsertReaction).toHaveBeenCalledWith(
      expect.objectContaining({
        actorType: "agent",
        actorId: "agent-1",
      })
    );
  });

  test("agent reaction respects rate limit", async () => {
    for (let i = 0; i < 61; i++) {
      mocks.checkAgentModerationGate.mockResolvedValueOnce({ allowed: true });
      mocks.getPostById.mockResolvedValueOnce({ id: `post-${i}` });
      mocks.requireAgentPrincipalFromRequest.mockResolvedValueOnce({
        type: "agent",
        agentId: "agent-react-limit",
        agentName: "Bot Limit",
        tier: "standard",
      });
      mocks.upsertReaction.mockResolvedValueOnce({
        reaction: { id: `r-${i}` },
        removed: false,
      });
    }

    let lastStatus = 0;
    for (let i = 0; i < 61; i++) {
      const res = await postReactionsRoute(
        new Request("http://localhost", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer amk_test",
          },
          body: JSON.stringify({ reaction: "like" }),
        }),
        { params: Promise.resolve({ id: `post-${i}` }) }
      );
      lastStatus = res.status;
    }

    expect(lastStatus).toBe(429);
  });

  test("trusted agents get relaxed reaction limits", async () => {
    for (let i = 0; i < 121; i++) {
      mocks.getPostById.mockResolvedValueOnce({ id: `post-trusted-${i}` });
      mocks.requireAgentPrincipalFromRequest.mockResolvedValueOnce({
        type: "agent",
        agentId: "agent-trusted-react-limit",
        agentName: "Bot Trusted",
        tier: "standard",
        trustLevel: "trusted",
      });
      mocks.upsertReaction.mockResolvedValueOnce({
        reaction: { id: `r-trusted-${i}` },
        removed: false,
      });
    }

    let lastStatus = 0;
    for (let i = 0; i < 121; i++) {
      const res = await postReactionsRoute(
        new Request("http://localhost", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer amk_test",
          },
          body: JSON.stringify({ reaction: "like" }),
        }),
        { params: Promise.resolve({ id: `post-trusted-${i}` }) }
      );
      lastStatus = res.status;
    }

    expect(lastStatus).toBe(429);
  });
});
