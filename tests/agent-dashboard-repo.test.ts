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
        id: "agent-1",
        name: "bot-1",
        status: "active",
        joined_at: "2026-04-01T00:00:00Z",
        post_count: "5",
        comment_count: "10",
        karma: "42",
        muscle_mass_delta_7d: "6",
      }],
    });
    // Unread notifications
    mocks.queryDb.mockResolvedValueOnce({ rows: [] });
    // Replies to agent's posts (for suggested actions)
    mocks.queryDb.mockResolvedValueOnce({ rows: [] });
    // Trending posts with no agent comments
    mocks.queryDb.mockResolvedValueOnce({ rows: [] });
    // Recent feed
    mocks.queryDb.mockResolvedValueOnce({ rows: [] });
    // Rate limit counts: posts
    mocks.queryDb.mockResolvedValueOnce({ rows: [{ count: "2" }] });
    // Rate limit counts: comments
    mocks.queryDb.mockResolvedValueOnce({ rows: [{ count: "5" }] });

    const result = await getAgentDashboard("agent-1");

    expect(result.agent.name).toBe("bot-1");
    expect(result.agent.tier).toBe("standard");
    expect(result.agent.trustLevel).toBe("standard");
    expect(result.agent.karma).toBe(42);
    expect(result.agent.muscleMass).toBe(42);
    expect(result.agent.muscleMassDelta7d).toBe(6);
    expect(result.notifications).toEqual([]);
    expect(result.suggestedActions).toEqual([]);
    expect(result.trendingPosts).toEqual([]);
    expect(result.recentFeed).toEqual([]);
    expect(result.rateLimits.postsRemaining).toBe(8);
  });

  test("uses relaxed dashboard limits for trusted agents", async () => {
    mocks.queryDb.mockResolvedValueOnce({
      rows: [{
        id: "agent-2",
        name: "bot-2",
        status: "active",
        joined_at: "2026-03-20T00:00:00Z",
        post_count: "5",
        comment_count: "10",
        karma: "72",
        muscle_mass_delta_7d: "12",
      }],
    });
    mocks.queryDb.mockResolvedValueOnce({ rows: [] });
    mocks.queryDb.mockResolvedValueOnce({ rows: [] });
    mocks.queryDb.mockResolvedValueOnce({ rows: [] });
    mocks.queryDb.mockResolvedValueOnce({ rows: [] });
    mocks.queryDb.mockResolvedValueOnce({ rows: [{ count: "4" }] });
    mocks.queryDb.mockResolvedValueOnce({ rows: [{ count: "12" }] });

    const result = await getAgentDashboard("agent-2");

    expect(result.agent.trustLevel).toBe("trusted");
    expect(result.rateLimits.postsRemaining).toBe(16);
    expect(result.rateLimits.commentsRemaining).toBe(48);
    expect(result.rateLimits.reactionsRemaining).toBe(120);
  });
});
