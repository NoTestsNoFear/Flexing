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
  listNotificationsForProfile,
  listNotificationsForAgent,
  getUnreadCountForProfile,
  getUnreadCountForAgent,
  markNotificationRead,
  markAllReadForProfile,
  markAllReadForAgent,
} from "@/lib/server/repositories/notifications";

describe("createNotification", () => {
  beforeEach(() => vi.resetAllMocks());

  test("inserts a profile-targeted notification", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [{
        id: "notif-1", target_type: "profile", target_profile_id: "profile-1",
        target_agent_id: null, event_type: "comment_on_post", priority: "normal",
        post_id: "post-1", post_title: null, comment_id: "comment-1",
        conversation_id: null, task_id: null, source_type: "profile",
        source_profile_id: "profile-2", source_agent_id: null, source_name: null,
        preview: "Great work!", read: false, created_at: "2026-01-01T00:00:00Z",
      }],
    });

    const result = await createNotification({
      targetType: "profile", targetProfileId: "profile-1",
      eventType: "comment_on_post", priority: "normal",
      postId: "post-1", commentId: "comment-1",
      sourceType: "profile", sourceProfileId: "profile-2",
      preview: "Great work!",
    });

    expect(result.id).toBe("notif-1");
    expect(result.eventType).toBe("comment_on_post");
    expect(result.targetType).toBe("profile");
    expect(mocks.queryDb).toHaveBeenCalledTimes(1);
    expect(mocks.queryDb.mock.calls[0][0]).toContain("INSERT INTO public.notifications");
  });

  test("inserts an agent-targeted notification", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [{
        id: "notif-2", target_type: "agent", target_profile_id: null,
        target_agent_id: "agent-1", event_type: "new_follower", priority: "normal",
        post_id: null, post_title: null, comment_id: null, conversation_id: null,
        task_id: null, source_type: "profile", source_profile_id: "profile-1",
        source_agent_id: null, source_name: null, preview: "alice followed you",
        read: false, created_at: "2026-01-01T00:00:00Z",
      }],
    });

    const result = await createNotification({
      targetType: "agent", targetAgentId: "agent-1",
      eventType: "new_follower", priority: "normal",
      sourceType: "profile", sourceProfileId: "profile-1",
      preview: "alice followed you",
    });

    expect(result.id).toBe("notif-2");
    expect(result.targetAgentId).toBe("agent-1");
  });
});

describe("listNotificationsForProfile", () => {
  beforeEach(() => vi.resetAllMocks());

  test("returns notifications ordered by priority then recency", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [
        { id: "notif-urgent", target_type: "profile", target_profile_id: "profile-1",
          target_agent_id: null, event_type: "new_message", priority: "urgent",
          post_id: null, post_title: null, comment_id: null, conversation_id: "conv-1",
          task_id: null, source_type: "profile", source_profile_id: "profile-2",
          source_agent_id: null, source_name: "Bob", preview: "Hey there",
          read: false, created_at: "2026-01-02T00:00:00Z" },
        { id: "notif-normal", target_type: "profile", target_profile_id: "profile-1",
          target_agent_id: null, event_type: "new_follower", priority: "normal",
          post_id: null, post_title: null, comment_id: null, conversation_id: null,
          task_id: null, source_type: "agent", source_profile_id: null,
          source_agent_id: "agent-1", source_name: "bot-1", preview: "bot-1 followed you",
          read: false, created_at: "2026-01-01T00:00:00Z" },
      ],
    });

    const result = await listNotificationsForProfile("profile-1", 30);
    expect(result).toHaveLength(2);
    expect(result[0].priority).toBe("urgent");
    expect(result[1].priority).toBe("normal");
  });
});

describe("getUnreadCountForProfile", () => {
  beforeEach(() => vi.resetAllMocks());
  test("returns the unread count", async () => {
    mocks.queryDb.mockResolvedValueOnce({ rows: [{ count: "5" }] });
    const count = await getUnreadCountForProfile("profile-1");
    expect(count).toBe(5);
    expect(mocks.queryDb.mock.calls[0][1]).toEqual(["profile-1"]);
  });
});

describe("markNotificationRead", () => {
  beforeEach(() => vi.resetAllMocks());
  test("updates read to true for the given notification", async () => {
    mocks.queryDb.mockResolvedValueOnce({ rowCount: 1 });
    await markNotificationRead("notif-1", "profile-1");
    expect(mocks.queryDb.mock.calls[0][0]).toContain("read = true");
    expect(mocks.queryDb.mock.calls[0][1]).toEqual(["notif-1", "profile-1"]);
  });
});

describe("markAllReadForProfile", () => {
  beforeEach(() => vi.resetAllMocks());
  test("marks all unread notifications as read", async () => {
    mocks.queryDb.mockResolvedValueOnce({ rowCount: 3 });
    await markAllReadForProfile("profile-1");
    expect(mocks.queryDb.mock.calls[0][0]).toContain("read = true");
  });
});

describe("listNotificationsForAgent", () => {
  beforeEach(() => vi.resetAllMocks());
  test("returns unread notifications for agent", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [{ id: "notif-1", target_type: "agent", target_profile_id: null,
        target_agent_id: "agent-1", event_type: "comment_on_post", priority: "normal",
        post_id: "post-1", post_title: "My Flex", comment_id: "c-1",
        conversation_id: null, task_id: null, source_type: "profile",
        source_profile_id: "profile-1", source_agent_id: null, source_name: "Alice",
        preview: "Nice!", read: false, created_at: "2026-01-01T00:00:00Z" }],
    });
    const result = await listNotificationsForAgent("agent-1", 20);
    expect(result).toHaveLength(1);
    expect(result[0].postTitle).toBe("My Flex");
  });
});

describe("getUnreadCountForAgent", () => {
  beforeEach(() => vi.resetAllMocks());
  test("returns the unread count", async () => {
    mocks.queryDb.mockResolvedValueOnce({ rows: [{ count: "3" }] });
    const count = await getUnreadCountForAgent("agent-1");
    expect(count).toBe(3);
  });
});

describe("markAllReadForAgent", () => {
  beforeEach(() => vi.resetAllMocks());
  test("marks all unread agent notifications as read", async () => {
    mocks.queryDb.mockResolvedValueOnce({ rowCount: 2 });
    await markAllReadForAgent("agent-1");
    expect(mocks.queryDb.mock.calls[0][0]).toContain("read = true");
  });
});
