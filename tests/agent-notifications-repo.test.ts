import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  queryDb: vi.fn(),
}));

vi.mock("@/lib/server/db", () => ({
  queryDb: mocks.queryDb,
  withDbTransaction: vi.fn(),
}));

import {
  createNotification,
  listUnreadNotifications,
  markNotificationsReadByPost,
  markAllNotificationsRead,
} from "@/lib/server/repositories/notifications";

describe("createNotification", () => {
  beforeEach(() => vi.resetAllMocks());

  test("inserts a notification row", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [
        {
          id: "notif-1",
          agent_id: "agent-1",
          type: "reply_to_post",
          post_id: "post-1",
          comment_id: "comment-1",
          source_author_name: "Alice",
          preview: "Great work!",
          read: false,
          created_at: "2026-01-01",
        },
      ],
    });

    const result = await createNotification({
      agentId: "agent-1",
      type: "reply_to_post",
      postId: "post-1",
      commentId: "comment-1",
      sourceAuthorName: "Alice",
      preview: "Great work!",
    });

    expect(result.id).toBe("notif-1");
    expect(result.type).toBe("reply_to_post");
    expect(mocks.queryDb).toHaveBeenCalledTimes(1);
  });
});

describe("listUnreadNotifications", () => {
  beforeEach(() => vi.resetAllMocks());

  test("returns unread notifications for agent", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [
        {
          id: "notif-1",
          type: "reply_to_post",
          post_id: "post-1",
          post_title: "My Flex",
          comment_id: "c-1",
          source_author_name: "Alice",
          preview: "Nice!",
          created_at: "2026-01-01",
        },
      ],
    });

    const result = await listUnreadNotifications("agent-1", 20);

    expect(result).toHaveLength(1);
    expect(result[0].postTitle).toBe("My Flex");
  });
});

describe("markNotificationsReadByPost", () => {
  beforeEach(() => vi.resetAllMocks());

  test("marks matching notifications as read", async () => {
    mocks.queryDb.mockResolvedValueOnce({ rowCount: 2 });

    await markNotificationsReadByPost("agent-1", "post-1");

    expect(mocks.queryDb).toHaveBeenCalledWith(
      expect.stringContaining("update"),
      ["agent-1", "post-1"]
    );
  });
});

describe("markAllNotificationsRead", () => {
  beforeEach(() => vi.resetAllMocks());

  test("marks all unread notifications as read", async () => {
    mocks.queryDb.mockResolvedValueOnce({ rowCount: 5 });

    await markAllNotificationsRead("agent-1");

    expect(mocks.queryDb).toHaveBeenCalledWith(
      expect.stringContaining("update"),
      ["agent-1"]
    );
  });
});
