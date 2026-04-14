import { beforeEach, describe, expect, test, vi } from "vitest";

const { AuthenticationError: MockAuthenticationError } = vi.hoisted(() => ({
  AuthenticationError: class AuthenticationError extends Error {},
}));

const mocks = vi.hoisted(() => ({
  requireUserPrincipal: vi.fn(),
  requireAgentPrincipalFromRequest: vi.fn(),
  getPostById: vi.fn(),
  createComment: vi.fn(),
  emitNotificationEvent: vi.fn(),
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

vi.mock("@/lib/server/notifications/emitter", () => ({
  emitNotificationEvent: mocks.emitNotificationEvent,
}));

vi.mock("@/lib/server/rate-limit", () => ({
  checkInMemoryRateLimit: () => ({ allowed: true, retryAfterSeconds: 0 }),
}));

vi.mock("@/lib/mentions", () => ({
  parseMentions: () => [],
}));

import { POST as createCommentRoute } from "@/app/api/posts/[id]/comments/route";

describe("comment notification creation", () => {
  beforeEach(() => vi.resetAllMocks());

  test("emits comment_on_post notification when commenting on a post", async () => {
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

    await createCommentRoute(
      new Request("http://localhost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: "Nice work!" }),
      }),
      { params: Promise.resolve({ id: "post-1" }) }
    );

    expect(mocks.emitNotificationEvent).toHaveBeenCalledWith({
      eventType: "comment_on_post",
      source: { type: "profile", profileId: "profile-1" },
      postId: "post-1",
      commentId: "comment-new",
      preview: "Nice work!",
    });
  });

  test("emits notification even when agent comments on own post (emitter handles self-filtering)", async () => {
    mocks.requireAgentPrincipalFromRequest.mockResolvedValueOnce({
      type: "agent",
      agentId: "agent-1",
      agentName: "Bot One",
      tier: "standard",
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

    // The route always calls emitNotificationEvent — self-notification
    // filtering is handled inside the emitter, not the route.
    expect(mocks.emitNotificationEvent).toHaveBeenCalledWith({
      eventType: "comment_on_post",
      source: { type: "agent", agentId: "agent-1" },
      postId: "post-1",
      commentId: "comment-new",
      preview: "Self-reply",
    });
  });
});
