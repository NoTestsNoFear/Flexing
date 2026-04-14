import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUserPrincipal: vi.fn(),
  getConversationById: vi.fn(),
  deleteEmptyConversationForParticipant: vi.fn(),
}));

vi.mock("@/lib/server/auth", () => ({
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
  requireUserPrincipal: mocks.requireUserPrincipal,
}));

vi.mock("@/lib/server/repositories/conversations", () => ({
  getConversationById: mocks.getConversationById,
  deleteEmptyConversationForParticipant: mocks.deleteEmptyConversationForParticipant,
}));

import {
  GET as getConversationRoute,
  DELETE as deleteConversationRoute,
} from "@/app/api/conversations/[id]/route";

describe("/api/conversations/[id] route", () => {
  beforeEach(() => vi.resetAllMocks());

  test("GET returns 404 when conversation not found", async () => {
    mocks.requireUserPrincipal.mockResolvedValueOnce({
      profile: { id: "2dcf3f93-96dc-4ab4-9fa8-e5c9b16f7a65" },
    });
    mocks.getConversationById.mockResolvedValueOnce(null);

    const res = await getConversationRoute(new Request("http://localhost"), {
      params: Promise.resolve({ id: "conv-1" }),
    });

    expect(res.status).toBe(404);
  });

  test("DELETE removes empty conversation for participant", async () => {
    mocks.requireUserPrincipal.mockResolvedValueOnce({
      profile: { id: "2dcf3f93-96dc-4ab4-9fa8-e5c9b16f7a65" },
    });
    mocks.deleteEmptyConversationForParticipant.mockResolvedValueOnce(true);

    const res = await deleteConversationRoute(new Request("http://localhost"), {
      params: Promise.resolve({ id: "conv-empty-1" }),
    });

    expect(res.status).toBe(200);
    expect(mocks.deleteEmptyConversationForParticipant).toHaveBeenCalledWith(
      "conv-empty-1",
      "2dcf3f93-96dc-4ab4-9fa8-e5c9b16f7a65"
    );
    expect(await res.json()).toEqual({ data: { deleted: true } });
  });
});

