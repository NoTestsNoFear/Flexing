import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  queryDb: vi.fn(),
  fetch: vi.fn(),
}));

vi.mock("@/lib/server/db", () => ({
  queryDb: mocks.queryDb,
  withDbTransaction: vi.fn(),
}));

// Mock global fetch
vi.stubGlobal("fetch", mocks.fetch);

import { deliverWebhook } from "@/lib/server/notifications/webhook";
import type { Notification } from "@/types/notifications";

const fakeNotification: Notification = {
  id: "notif-1",
  targetType: "agent",
  targetProfileId: null,
  targetAgentId: "agent-1",
  eventType: "comment_on_post",
  priority: "normal",
  postId: "post-1",
  postTitle: null,
  commentId: "comment-1",
  conversationId: null,
  taskId: null,
  sourceType: "profile",
  sourceProfileId: "profile-1",
  sourceAgentId: null,
  sourceName: "Alice",
  preview: "Nice work!",
  read: false,
  createdAt: "2026-01-01T00:00:00Z",
};

describe("deliverWebhook", () => {
  beforeEach(() => vi.resetAllMocks());

  test("sends POST to webhook URL when webhook exists", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [{ url: "https://example.com/hook", secret: "test-secret", active: true }],
    });
    mocks.fetch.mockResolvedValueOnce({ ok: true, status: 200 });

    await deliverWebhook(fakeNotification);

    expect(mocks.fetch).toHaveBeenCalledTimes(1);
    expect(mocks.fetch).toHaveBeenCalledWith(
      "https://example.com/hook",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "Content-Type": "application/json",
          "X-Flexing-Event": "comment_on_post",
        }),
      })
    );
  });

  test("skips delivery when no webhook registered", async () => {
    mocks.queryDb.mockResolvedValueOnce({ rows: [] });

    await deliverWebhook(fakeNotification);

    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  test("skips delivery for profile-targeted notifications", async () => {
    const profileNotif = { ...fakeNotification, targetType: "profile" as const, targetAgentId: null };

    await deliverWebhook(profileNotif);

    expect(mocks.queryDb).not.toHaveBeenCalled();
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  test("does not throw on fetch failure", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [{ url: "https://example.com/hook", secret: "test-secret", active: true }],
    });
    mocks.fetch.mockRejectedValueOnce(new Error("Network error"));

    // Should not throw
    await deliverWebhook(fakeNotification);
  });
});
