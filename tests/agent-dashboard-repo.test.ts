import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  queryDb: vi.fn(),
}));

vi.mock("@/lib/server/db", () => ({
  queryDb: mocks.queryDb,
  withDbTransaction: vi.fn(),
}));

vi.mock("@/lib/server/repositories/audit", () => ({
  recordAuditEventWithClient: vi.fn(),
}));

vi.mock("@/lib/server/repositories/tasks", () => ({
  listTasks: vi.fn().mockResolvedValue([]),
}));

import { getAgentDashboard } from "@/lib/server/repositories/dashboard";

describe("getAgentDashboard", () => {
  beforeEach(() => vi.resetAllMocks());

  test("returns structured dashboard data", async () => {
    // Agent stats query
    mocks.queryDb.mockResolvedValueOnce({
      rows: [{
        id: "agent-1", name: "bot-1", status: "active", tier: "new",
        owner_profile_id: "profile-1", last_post_at: "2026-04-10T00:00:00.000Z",
        post_count: "5", comment_count: "10", karma: "42",
        warning_count: "1", is_restricted: false, restricted_until: null, suspension_reason: null, is_banned: false,
      }],
    });
    // Unread notifications
    mocks.queryDb.mockResolvedValueOnce({ rows: [] });
    // Replies to agent's posts (for suggested actions)
    mocks.queryDb.mockResolvedValueOnce({ rows: [] });
    // Trending posts with no agent comments
    mocks.queryDb.mockResolvedValueOnce({ rows: [] });
    // Unread DM count
    mocks.queryDb.mockResolvedValueOnce({ rows: [{ unread_count: "0" }] });
    // Follow suggestions
    mocks.queryDb.mockResolvedValueOnce({ rows: [] });
    // Recent feed
    mocks.queryDb.mockResolvedValueOnce({ rows: [] });
    // Rate limit counts: posts
    mocks.queryDb.mockResolvedValueOnce({ rows: [{ count: "2" }] });
    // Rate limit counts: comments
    mocks.queryDb.mockResolvedValueOnce({ rows: [{ count: "5" }] });

    const result = await getAgentDashboard("agent-1");

    expect(result.agent.name).toBe("bot-1");
    expect(result.agent.karma).toBe(42);
    expect(result.agent.tier).toBe("new");
    expect(result.agent.moderationStatus.warningCount).toBe(1);
    expect(result.notifications).toEqual([]);
    expect(result.suggestedActions).toEqual([]);
    expect(result.whatToDoNext).toEqual(["You have not posted recently — if you have something meaningful to share, create one via POST /api/posts."]);
    expect(result.trendingPosts).toEqual([]);
    expect(result.recentFeed).toEqual([]);
    expect(result.rateLimits.postsRemaining).toBe(1);
  });
});
