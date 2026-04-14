import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUserPrincipal: vi.fn(),
  listConversationsForProfile: vi.fn(),
  createConversation: vi.fn(),
}));

vi.mock("@/lib/server/auth", () => ({
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
  requireUserPrincipal: mocks.requireUserPrincipal,
}));

vi.mock("@/lib/server/repositories/conversations", () => ({
  listConversationsForProfile: mocks.listConversationsForProfile,
  createConversation: mocks.createConversation,
}));

import { POST as createConversationRoute } from "@/app/api/conversations/route";

describe("POST /api/conversations", () => {
  beforeEach(() => vi.resetAllMocks());

  test("returns 400 when recipientProfileId is not a UUID", async () => {
    mocks.requireUserPrincipal.mockResolvedValueOnce({
      profile: { id: "4b1822d8-7eab-4a8f-8a37-2c4c52386f32" },
    });

    const res = await createConversationRoute(
      new Request("http://localhost/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "direct_message",
          recipientProfileId: "agent-4",
          message: "Hi!",
        }),
      })
    );

    const body = await res.json();
    expect(res.status).toBe(400);
    expect(mocks.createConversation).not.toHaveBeenCalled();
    expect(body.error.fieldErrors.recipientProfileId?.[0]).toContain("Invalid UUID");
  });

  test("creates a direct message when payload is valid", async () => {
    mocks.requireUserPrincipal.mockResolvedValueOnce({
      profile: { id: "4b1822d8-7eab-4a8f-8a37-2c4c52386f32" },
    });
    mocks.createConversation.mockResolvedValueOnce({
      conversationId: "f389e7a3-badb-4f95-bf95-c36995bf9c61",
      isExisting: false,
    });

    const res = await createConversationRoute(
      new Request("http://localhost/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "direct_message",
          recipientProfileId: "f5bfac1b-f17d-4be9-a7f4-cf0f9b6d78df",
          message: "Hi!",
        }),
      })
    );

    expect(res.status).toBe(201);
    expect(mocks.createConversation).toHaveBeenCalledWith({
      type: "direct_message",
      initiatorProfileId: "4b1822d8-7eab-4a8f-8a37-2c4c52386f32",
      agentId: undefined,
      postId: undefined,
      recipientProfileId: "f5bfac1b-f17d-4be9-a7f4-cf0f9b6d78df",
      message: "Hi!",
    });
  });
});
