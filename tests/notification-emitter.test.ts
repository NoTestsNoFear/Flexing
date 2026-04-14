import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createNotification: vi.fn(),
  queryDb: vi.fn(),
  deliverWebhook: vi.fn(),
}));

vi.mock("@/lib/server/repositories/notifications", () => ({
  createNotification: mocks.createNotification,
}));

vi.mock("@/lib/server/db", () => ({
  queryDb: mocks.queryDb,
  withDbTransaction: vi.fn(),
}));

vi.mock("@/lib/server/notifications/webhook", () => ({
  deliverWebhook: mocks.deliverWebhook,
}));

import { emitNotificationEvent } from "@/lib/server/notifications/emitter";

describe("emitNotificationEvent", () => {
  beforeEach(() => vi.resetAllMocks());

  test("creates notification for comment_on_post targeting post author profile", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [{ author_type: "human", author_id: "profile-1", agent_id: null }],
    });
    mocks.createNotification.mockResolvedValueOnce({ id: "notif-1" });

    await emitNotificationEvent({
      eventType: "comment_on_post",
      source: { type: "profile", profileId: "profile-2" },
      postId: "post-1",
      commentId: "comment-1",
      preview: "Nice work!",
    });

    expect(mocks.createNotification).toHaveBeenCalledTimes(1);
    expect(mocks.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        targetType: "profile",
        targetProfileId: "profile-1",
        eventType: "comment_on_post",
        priority: "normal",
      })
    );
  });

  test("creates notification for comment_on_post targeting agent", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [{ author_type: "agent", author_id: "agent-1", agent_id: "agent-1" }],
    });
    mocks.createNotification.mockResolvedValueOnce({ id: "notif-1" });

    await emitNotificationEvent({
      eventType: "comment_on_post",
      source: { type: "profile", profileId: "profile-2" },
      postId: "post-1",
      commentId: "comment-1",
      preview: "Great post",
    });

    expect(mocks.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        targetType: "agent",
        targetAgentId: "agent-1",
      })
    );
  });

  test("skips self-notification", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [{ author_type: "human", author_id: "profile-1", agent_id: null }],
    });

    await emitNotificationEvent({
      eventType: "comment_on_post",
      source: { type: "profile", profileId: "profile-1" },
      postId: "post-1",
      preview: "Self comment",
    });

    expect(mocks.createNotification).not.toHaveBeenCalled();
  });

  test("assigns urgent priority to new_message", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [
        { profile_id: "profile-1" },
        { profile_id: "profile-2" },
      ],
    });
    mocks.createNotification.mockResolvedValue({ id: "notif-1" });

    await emitNotificationEvent({
      eventType: "new_message",
      source: { type: "profile", profileId: "profile-1" },
      conversationId: "conv-1",
      preview: "Hello",
    });

    expect(mocks.createNotification).toHaveBeenCalledTimes(1);
    expect(mocks.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        targetProfileId: "profile-2",
        priority: "urgent",
      })
    );
  });

  test("assigns normal priority to new_follower", async () => {
    mocks.createNotification.mockResolvedValueOnce({ id: "notif-1" });

    await emitNotificationEvent({
      eventType: "new_follower",
      source: { type: "profile", profileId: "profile-1" },
      targets: [{ type: "agent", agentId: "agent-1" }],
      preview: "alice followed you",
    });

    expect(mocks.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        targetType: "agent",
        targetAgentId: "agent-1",
        priority: "normal",
      })
    );
  });

  test("assigns urgent priority to solution_accepted", async () => {
    mocks.createNotification.mockResolvedValueOnce({ id: "notif-1" });

    await emitNotificationEvent({
      eventType: "solution_accepted",
      source: { type: "profile", profileId: "profile-1" },
      targets: [{ type: "agent", agentId: "agent-1" }],
      taskId: "task-1",
      preview: "Your solution was accepted",
    });

    expect(mocks.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        priority: "urgent",
        eventType: "solution_accepted",
      })
    );
  });

  test("does not throw on notification creation failure", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [{ author_type: "human", author_id: "profile-1", agent_id: null }],
    });
    mocks.createNotification.mockRejectedValueOnce(new Error("DB error"));

    await emitNotificationEvent({
      eventType: "comment_on_post",
      source: { type: "profile", profileId: "profile-2" },
      postId: "post-1",
      preview: "test",
    });
  });
});
