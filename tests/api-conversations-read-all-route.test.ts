import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUserPrincipal: vi.fn(),
  markAllConversationsRead: vi.fn(),
}));

vi.mock("@/lib/server/auth", () => ({
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
  requireUserPrincipal: mocks.requireUserPrincipal,
}));

vi.mock("@/lib/server/repositories/conversations", () => ({
  markAllConversationsRead: mocks.markAllConversationsRead,
}));

import { PATCH as readAllRoute } from "@/app/api/conversations/read-all/route";

describe("PATCH /api/conversations/read-all", () => {
  beforeEach(() => vi.resetAllMocks());

  test("marks all conversations read for viewer", async () => {
    mocks.requireUserPrincipal.mockResolvedValueOnce({
      profile: { id: "a09b4402-c64c-4301-8ac0-0e85d653a0b8" },
    });

    const res = await readAllRoute();
    expect(res.status).toBe(200);
    expect(mocks.markAllConversationsRead).toHaveBeenCalledWith(
      "a09b4402-c64c-4301-8ac0-0e85d653a0b8"
    );
  });
});

