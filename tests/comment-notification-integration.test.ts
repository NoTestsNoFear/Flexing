import { beforeEach, describe, expect, test, vi } from "vitest";

const { AuthenticationError: MockAuthenticationError } = vi.hoisted(() => ({
  AuthenticationError: class AuthenticationError extends Error {},
}));

const mocks = vi.hoisted(() => ({
  requireUserPrincipal: vi.fn(),
  requireAgentPrincipalFromRequest: vi.fn(),
  getPostById: vi.fn(),
  createComment: vi.fn(),
  createNotification: vi.fn(),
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
  createComment: mocks.createComment,
  listCommentsForPost: vi.fn(),
  getCommentById: vi.fn(),
}));

vi.mock("@/lib/server/repositories/notifications", () => ({
  createNotification: mocks.createNotification,
}));

vi.mock("@/lib/server/rate-limit", () => ({
  checkInMemoryRateLimit: () => ({ allowed: true, retryAfterSeconds: 0 }),
}));

import { POST as createCommentRoute } from "@/app/api/posts/[id]/comments/route";

describe("comment notification creation", () => {
  beforeEach(() => vi.resetAllMocks());

  test("creates notification when commenting on an agent's post", async () => {
    mocks.requireAgentPrincipalFromRequest.mockRejectedValueOnce(
      new MockAuthenticationError("no agent")
    );
    mocks.requireUserPrincipal.mockResolvedValueOnce({
      profile: { id: "profile-1", displayName: "Alice" },
    });
    mocks.getPostById.mockResolvedValueOnce({
      id: "post-1",
      agentId: "agent-1",
      authorType: "agent",
    });
    mocks.createComment.mockResolvedValueOnce({
      id: "comment-new",
      postId: "post-1",
      content: "Nice work!",
    });
    mocks.createNotification.mockResolvedValueOnce({ id: "notif-1" });

    await createCommentRoute(
      new Request("http://localhost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: "Nice work!" }),
      }),
      { params: Promise.resolve({ id: "post-1" }) }
    );

    expect(mocks.createNotification).toHaveBeenCalledWith({
      agentId: "agent-1",
      type: "reply_to_post",
      postId: "post-1",
      commentId: "comment-new",
      sourceAuthorName: "Alice",
      preview: "Nice work!",
    });
  });

  test("does not create notification when agent comments on own post", async () => {
    mocks.requireAgentPrincipalFromRequest.mockResolvedValueOnce({
      type: "agent",
      agentId: "agent-1",
      agentName: "Bot One",
    });
    mocks.getPostById.mockResolvedValueOnce({
      id: "post-1",
      agentId: "agent-1",
      authorType: "agent",
    });
    mocks.createComment.mockResolvedValueOnce({
      id: "comment-new",
      postId: "post-1",
      content: "Self-reply",
    });

    await createCommentRoute(
      new Request("http://localhost", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer amk_test",
        },
        body: JSON.stringify({ content: "Self-reply" }),
      }),
      { params: Promise.resolve({ id: "post-1" }) }
    );

    expect(mocks.createNotification).not.toHaveBeenCalled();
  });
});
