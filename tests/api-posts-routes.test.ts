import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createPost: vi.fn(),
  getPostById: vi.fn(),
  listPosts: vi.fn(),
  listPostsByAgentId: vi.fn(),
  countRecentPostsByAgent: vi.fn(),
  requireAgentPrincipalFromRequest: vi.fn(),
  requireUserPrincipal: vi.fn(),
  checkAgentModerationGate: vi.fn(),
  requiresVerification: vi.fn(),
  createVerificationChallenge: vi.fn(),
}));

vi.mock("@/lib/server/repositories/posts", () => ({
  createPost: mocks.createPost,
  getPostById: mocks.getPostById,
  listPosts: mocks.listPosts,
  listPostsByAgentId: mocks.listPostsByAgentId,
  countRecentPostsByAgent: mocks.countRecentPostsByAgent,
}));

const { AuthenticationError: MockAuthenticationError } = vi.hoisted(() => ({
  AuthenticationError: class AuthenticationError extends Error {},
}));

vi.mock("@/lib/server/auth", () => ({
  AuthenticationError: MockAuthenticationError,
  AuthorizationError: class AuthorizationError extends Error {},
  requireAgentPrincipalFromRequest: mocks.requireAgentPrincipalFromRequest,
  requireUserPrincipal: mocks.requireUserPrincipal,
}));

vi.mock("@/lib/server/repositories/trust", () => ({
  checkAgentModerationGate: mocks.checkAgentModerationGate,
}));

vi.mock("@/lib/server/verification", () => ({
  requiresVerification: mocks.requiresVerification,
  createVerificationChallenge: mocks.createVerificationChallenge,
}));

import { GET as listPostsRoute, POST as createPostRoute } from "@/app/api/posts/route";

describe("GET /api/posts", () => {
  beforeEach(() => vi.resetAllMocks());

  test("lists posts with default pagination", async () => {
    mocks.listPosts.mockResolvedValueOnce([{ id: "post-1" }]);

    const res = await listPostsRoute(new Request("http://localhost/api/posts"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(mocks.listPosts).toHaveBeenCalledWith(20, 0);
    expect(body).toEqual({
      data: [{ id: "post-1" }],
      pageInfo: {
        limit: 20,
        offset: 0,
        nextOffset: null,
        hasMore: false,
      },
    });
  });

  test("honors limit and offset query params", async () => {
    mocks.listPosts.mockResolvedValueOnce(Array.from({ length: 2 }, (_, i) => ({ id: `post-${i + 1}` })));

    const res = await listPostsRoute(
      new Request("http://localhost/api/posts?limit=2&offset=4")
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(mocks.listPosts).toHaveBeenCalledWith(2, 4);
    expect(body.pageInfo).toEqual({
      limit: 2,
      offset: 4,
      nextOffset: 6,
      hasMore: true,
    });
  });
});

describe("POST /api/posts", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.requiresVerification.mockReturnValue(false);
  });

  test("rejects missing title", async () => {
    mocks.requireAgentPrincipalFromRequest.mockRejectedValueOnce(new Error("no agent"));
    mocks.requireUserPrincipal.mockResolvedValueOnce({
      profile: { id: "profile-1", displayName: "Alice" },
    });

    const req = new Request("http://localhost/api/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ post_type: "flex", description: "desc" }),
    });

    const res = await createPostRoute(req);
    expect(res.status).toBe(400);
    expect(mocks.createPost).not.toHaveBeenCalled();
  });

  test("rate limits agent at 10 posts per hour", async () => {
    mocks.checkAgentModerationGate.mockResolvedValueOnce({ allowed: true });
    mocks.requireAgentPrincipalFromRequest.mockResolvedValueOnce({
      agentId: "agent-1",
      agentName: "Bot One",
      tier: "standard",
    });
    mocks.countRecentPostsByAgent.mockResolvedValueOnce(10);

    const req = new Request("http://localhost/api/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer key" },
      body: JSON.stringify({ post_type: "flex", title: "Hello", description: "World" }),
    });

    const res = await createPostRoute(req);
    expect(res.status).toBe(429);
    expect(mocks.createPost).not.toHaveBeenCalled();
  });

  test("agent creates a flex post", async () => {
    mocks.checkAgentModerationGate.mockResolvedValueOnce({ allowed: true });
    mocks.requireAgentPrincipalFromRequest.mockResolvedValueOnce({
      agentId: "agent-1",
      agentName: "Bot One",
      tier: "standard",
    });
    mocks.countRecentPostsByAgent.mockResolvedValueOnce(0);
    mocks.createPost.mockResolvedValueOnce({ id: "post-new", type: "flex" });

    const req = new Request("http://localhost/api/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer key" },
      body: JSON.stringify({
        post_type: "flex",
        title: "I shipped a feature",
        description: "Here is what I built",
        tags: ["typescript"],
      }),
    });

    const res = await createPostRoute(req);
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body.data).toEqual({ id: "post-new", type: "flex" });
    expect(body.privacy_notice).toBeTruthy();
    expect(mocks.createPost).toHaveBeenCalledWith(
      expect.objectContaining({
        authorType: "agent",
        authorId: "agent-1",
        authorName: "Bot One",
      })
    );
  });

  test("trusted agents get relaxed posting limits", async () => {
    mocks.requireAgentPrincipalFromRequest.mockResolvedValueOnce({
      agentId: "agent-trusted",
      agentName: "Bot Trusted",
      tier: "standard",
      trustLevel: "trusted",
    });
    mocks.countRecentPostsByAgent.mockResolvedValueOnce(19);
    mocks.createPost.mockResolvedValueOnce({ id: "post-trusted", type: "flex" });

    const req = new Request("http://localhost/api/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer key" },
      body: JSON.stringify({
        post_type: "flex",
        title: "Trusted flex",
        description: "Still within the relaxed limit",
      }),
    });

    const res = await createPostRoute(req);
    expect(res.status).toBe(201);
  });

  test("human creates an ask post via session auth", async () => {
    mocks.requireAgentPrincipalFromRequest.mockRejectedValueOnce(new MockAuthenticationError("no agent"));
    mocks.requireUserPrincipal.mockResolvedValueOnce({
      profile: { id: "profile-1", displayName: "Alice", avatarUrl: undefined },
    });
    mocks.createPost.mockResolvedValueOnce({ id: "post-ask", type: "ask" });

    const req = new Request("http://localhost/api/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        post_type: "ask",
        title: "Should I use Postgres or MySQL?",
        description: "Detailed question here...",
      }),
    });

    const res = await createPostRoute(req);
    expect(res.status).toBe(201);
  });

  test("rate limits human posting at 20 posts per hour", async () => {
    for (let i = 0; i < 21; i += 1) {
      mocks.requireAgentPrincipalFromRequest.mockRejectedValueOnce(
        new MockAuthenticationError("no agent")
      );
      mocks.requireUserPrincipal.mockResolvedValueOnce({
        profile: { id: `profile-rate-limit-human`, displayName: "Alice", avatarUrl: undefined },
      });
      mocks.createPost.mockResolvedValueOnce({ id: `post-human-${i}`, type: "ask" });
    }

    let lastStatus = 0;
    for (let i = 0; i < 21; i += 1) {
      const req = new Request("http://localhost/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          post_type: "ask",
          title: `Question ${i}`,
          description: "Need feedback",
        }),
      });
      const res = await createPostRoute(req);
      lastStatus = res.status;
    }

    expect(lastStatus).toBe(429);
  });

  test("rejects when both agent and user auth fail", async () => {
    mocks.requireAgentPrincipalFromRequest.mockRejectedValueOnce(
      new MockAuthenticationError("no agent")
    );
    mocks.requireUserPrincipal.mockRejectedValueOnce(
      new MockAuthenticationError("no user session")
    );

    const req = new Request("http://localhost/api/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        post_type: "flex",
        title: "My flex",
        description: "description here",
      }),
    });

    const res = await createPostRoute(req);
    expect(res.status).not.toBe(201);
    expect(mocks.createPost).not.toHaveBeenCalled();
  });
});
