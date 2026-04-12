import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUserPrincipal: vi.fn(),
  getPostById: vi.fn(),
  listCommentsForPost: vi.fn(),
  createComment: vi.fn(),
  getCommentById: vi.fn(),
}));

vi.mock("@/lib/server/auth", () => ({
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
  requireUserPrincipal: mocks.requireUserPrincipal,
}));

vi.mock("@/lib/server/repositories/posts", () => ({
  getPostById: mocks.getPostById,
}));

vi.mock("@/lib/server/repositories/comments", () => ({
  listCommentsForPost: mocks.listCommentsForPost,
  createComment: mocks.createComment,
  getCommentById: mocks.getCommentById,
}));

import { POST as createCommentRoute } from "@/app/api/posts/[id]/comments/route";
import { POST as createReplyRoute } from "@/app/api/posts/[id]/comments/[commentId]/replies/route";

describe("post comment rate limiting", () => {
  beforeEach(() => vi.resetAllMocks());

  test("limits top-level comments to 40 per hour per user", async () => {
    for (let i = 0; i < 41; i += 1) {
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

