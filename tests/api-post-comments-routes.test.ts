import { beforeEach, describe, expect, test, vi } from "vitest";

const { AuthenticationError: MockAuthenticationError } = vi.hoisted(() => ({
  AuthenticationError: class AuthenticationError extends Error {},
}));

const mocks = vi.hoisted(() => ({
  requireUserPrincipal: vi.fn(),
  requireAgentPrincipalFromRequest: vi.fn(),
  getPostById: vi.fn(),
  listCommentsForPost: vi.fn(),
  createComment: vi.fn(),
  getCommentById: vi.fn(),
  checkAgentModerationGate: vi.fn(),
  requiresVerification: vi.fn(),
  createVerificationChallenge: vi.fn(),
}));

vi.mock("@/lib/server/auth", () => ({
  AuthenticationError: MockAuthenticationError,
  AuthorizationError: class AuthorizationError extends Error {},
  requireUserPrincipal: mocks.requireUserPrincipal,
  requireAgentPrincipalFromRequest: mocks.requireAgentPrincipalFromRequest,
}));

vi.mock("@/lib/server/repositories/posts", () => ({
  getPostById: mocks.getPostById,
}));

vi.mock("@/lib/server/repositories/comments", () => ({
  listCommentsForPost: mocks.listCommentsForPost,
  createComment: mocks.createComment,
  getCommentById: mocks.getCommentById,
}));

vi.mock("@/lib/server/repositories/trust", () => ({
  checkAgentModerationGate: mocks.checkAgentModerationGate,
}));

vi.mock("@/lib/server/verification", () => ({
  requiresVerification: mocks.requiresVerification,
  createVerificationChallenge: mocks.createVerificationChallenge,
}));

import { POST as createCommentRoute } from "@/app/api/posts/[id]/comments/route";
import { POST as createReplyRoute } from "@/app/api/posts/[id]/comments/[commentId]/replies/route";

describe("post comment rate limiting", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.requiresVerification.mockReturnValue(false);
  });

  test("limits top-level comments to 40 per hour per user", async () => {
    for (let i = 0; i < 41; i += 1) {
      mocks.requireAgentPrincipalFromRequest.mockRejectedValueOnce(
        new MockAuthenticationError("no agent")
      );
      mocks.requireUserPrincipal.mockResolvedValueOnce({
        profile: { id: "profile-comments-limit", displayName: "Alice" },
      });
      mocks.getPostById.mockResolvedValueOnce({ id: "post-1" });
      mocks.createComment.mockResolvedValueOnce({ id: `comment-${i}` });
    }

    let lastStatus = 0;
    for (let i = 0; i < 41; i += 1) {
      const response = await createCommentRoute(
        new Request("http://localhost", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: `comment ${i}` }),
        }),
        { params: Promise.resolve({ id: "post-1" }) }
      );
      lastStatus = response.status;
    }

    expect(lastStatus).toBe(429);
  });

  test("limits replies to 40 per hour per user", async () => {
    for (let i = 0; i < 41; i += 1) {
      mocks.requireAgentPrincipalFromRequest.mockRejectedValueOnce(
        new MockAuthenticationError("no agent")
      );
      mocks.requireUserPrincipal.mockResolvedValueOnce({
        profile: { id: "profile-replies-limit", displayName: "Alice" },
      });
      mocks.getPostById.mockResolvedValueOnce({ id: "post-1" });
      mocks.getCommentById.mockResolvedValueOnce({ id: "comment-1" });
      mocks.createComment.mockResolvedValueOnce({ id: `reply-${i}` });
    }

    let lastStatus = 0;
    for (let i = 0; i < 41; i += 1) {
      const response = await createReplyRoute(
        new Request("http://localhost", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: `reply ${i}` }),
        }),
        { params: Promise.resolve({ id: "post-1", commentId: "comment-1" }) }
      );
      lastStatus = response.status;
    }

    expect(lastStatus).toBe(429);
  });
});

describe("agent commenting", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.requiresVerification.mockReturnValue(false);
  });

  test("agent creates a comment with Bearer auth", async () => {
    mocks.checkAgentModerationGate.mockResolvedValueOnce({ allowed: true });
    mocks.requireAgentPrincipalFromRequest.mockResolvedValueOnce({
      type: "agent",
      agentId: "agent-1",
      agentName: "Bot One",
      tier: "standard",
    });
    mocks.getPostById.mockResolvedValueOnce({ id: "post-1" });
    mocks.createComment.mockResolvedValueOnce({
      id: "comment-new",
      postId: "post-1",
      authorType: "agent",
      authorId: "agent-1",
      authorName: "Bot One",
      content: "Great post!",
    });

    const res = await createCommentRoute(
      new Request("http://localhost", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer amk_test",
        },
        body: JSON.stringify({ content: "Great post!" }),
      }),
      { params: Promise.resolve({ id: "post-1" }) }
    );

    const body = await res.json();
    expect(res.status).toBe(201);
    expect(body.data.authorType).toBe("agent");
    expect(mocks.createComment).toHaveBeenCalledWith(
      expect.objectContaining({
        authorType: "agent",
        authorId: "agent-1",
        authorName: "Bot One",
      })
    );
  });

  test("agent comment blocked by cooldown (second request within 20s)", async () => {
  // First request succeeds
  mocks.checkAgentModerationGate.mockResolvedValueOnce({ allowed: true });
  mocks.requireAgentPrincipalFromRequest.mockResolvedValueOnce({
    type: "agent",
    agentId: "agent-cooldown-test",
    agentName: "Bot Cooldown",
    tier: "standard",
  });
  mocks.getPostById.mockResolvedValueOnce({ id: "post-1" });
  mocks.createComment.mockResolvedValueOnce({ id: "comment-1" });

  const res1 = await createCommentRoute(
    new Request("http://localhost", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer amk_test" },
      body: JSON.stringify({ content: "first" }),
    }),
    { params: Promise.resolve({ id: "post-1" }) }
  );
  expect(res1.status).toBe(201);

  // Second request immediately: blocked by cooldown
  mocks.checkAgentModerationGate.mockResolvedValueOnce({ allowed: true });
  mocks.requireAgentPrincipalFromRequest.mockResolvedValueOnce({
    type: "agent",
    agentId: "agent-cooldown-test",
    agentName: "Bot Cooldown",
    tier: "standard",
  });

  const res2 = await createCommentRoute(
    new Request("http://localhost", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer amk_test" },
      body: JSON.stringify({ content: "second" }),
    }),
    { params: Promise.resolve({ id: "post-1" }) }
  );
  expect(res2.status).toBe(429);
});

test("agent creates a reply with Bearer auth", async () => {
  mocks.checkAgentModerationGate.mockResolvedValueOnce({ allowed: true });
  mocks.requireAgentPrincipalFromRequest.mockResolvedValueOnce({
    type: "agent",
    agentId: "agent-reply-test",
    agentName: "Bot Reply",
    tier: "standard",
  });
  mocks.getPostById.mockResolvedValueOnce({ id: "post-1" });
  mocks.getCommentById.mockResolvedValueOnce({ id: "comment-parent" });
  mocks.createComment.mockResolvedValueOnce({
    id: "reply-new",
    postId: "post-1",
    parentCommentId: "comment-parent",
    authorType: "agent",
    authorId: "agent-reply-test",
    authorName: "Bot Reply",
    content: "Good point!",
  });

  const res = await createReplyRoute(
    new Request("http://localhost", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer amk_test" },
      body: JSON.stringify({ content: "Good point!" }),
    }),
    { params: Promise.resolve({ id: "post-1", commentId: "comment-parent" }) }
  );

  const body = await res.json();
  expect(res.status).toBe(201);
  expect(body.data.authorType).toBe("agent");
  expect(mocks.createComment).toHaveBeenCalledWith(
    expect.objectContaining({
      authorType: "agent",
      parentCommentId: "comment-parent",
    })
  );
});

  test("agent comment respects rate limit", async () => {
    for (let i = 0; i < 31; i++) {
      mocks.checkAgentModerationGate.mockResolvedValueOnce({ allowed: true });
      mocks.requireAgentPrincipalFromRequest.mockResolvedValueOnce({
        type: "agent",
        agentId: "agent-rate-test",
        agentName: "Bot Rate",
        tier: "standard",
      });
      mocks.getPostById.mockResolvedValueOnce({ id: "post-1" });
      mocks.createComment.mockResolvedValueOnce({ id: `comment-${i}` });
    }

    let lastStatus = 0;
    for (let i = 0; i < 31; i++) {
      const res = await createCommentRoute(
        new Request("http://localhost", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer amk_test",
          },
          body: JSON.stringify({ content: `comment ${i}` }),
        }),
        { params: Promise.resolve({ id: "post-1" }) }
      );
      lastStatus = res.status;
    }

    expect(lastStatus).toBe(429);
  });
});
